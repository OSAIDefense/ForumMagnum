import type { QueryDslQueryContainer } from "@elastic/elasticsearch/lib/api/types";
import { subtractTime } from "@/lib/utils/dates";
import { htmlToTextDefault } from "@/lib/htmlToText";
import type { SearchIndexCollectionName } from "@/lib/search/searchUtil";
import type { SearchOptions, SearchQuery } from "@/lib/search/NativeSearchClient";
import { getSqlClientOrThrow } from "@/server/sql/sqlClient";
import CommentsRepo from "@/server/repos/CommentsRepo";
import PostsRepo from "@/server/repos/PostsRepo";
import SequencesRepo from "@/server/repos/SequencesRepo";
import TagsRepo from "@/server/repos/TagsRepo";
import UsersRepo from "@/server/repos/UsersRepo";
import { collectionNameToConfig, indexToCollectionName, type IndexConfig } from "../elastic/ElasticConfig";
import { HTML_FIELDS } from "../elastic/ElasticExporter";
import { getSearchOriginDate, type QueryFilter } from "../elastic/ElasticQuery";
import ElasticService from "../elastic/ElasticService";
import { parseQuery, type QueryToken } from "../elastic/parseQuery";
import type { SearchResult } from "../elastic/SearchResult";

/**
 * Site search answered from Postgres, for when Elasticsearch is off. It takes
 * the same requests as ElasticService and returns the same result shape, so
 * the search page, the header search and the tag and user pickers work
 * unchanged.
 *
 * Each index searches the documents its repo builds for the Elasticsearch
 * export (getSearchDocumentQuery), with the same visibility filters
 * (ElasticConfig). Every word of the query has to appear in one of the
 * index's fields, ignoring case; "quoted phrases", -exclusions, user: and
 * tag: work as on Elasticsearch. Relevance is the sum of the field boosts
 * that match. Each query scans the matching tables, which is fine for a forum
 * of a few thousand posts; past that, add Postgres full-text indexes.
 */

const DEFAULT_PRE_TAG = "<em>";
const DEFAULT_POST_TAG = "</em>";
const SNIPPET_CONTEXT_CHARS = 100;

const documentQueries: Record<SearchIndexCollectionName, () => string> = {
  Posts: () => new PostsRepo().getSearchDocumentQuery(),
  Comments: () => new CommentsRepo().getSearchDocumentQuery(),
  Users: () => new UsersRepo().getSearchDocumentQuery(),
  Sequences: () => new SequencesRepo().getSearchDocumentQuery(),
  Tags: () => new TagsRepo().getSearchDocumentQuery(),
};

const columnsByCollection = new Map<SearchIndexCollectionName, Set<string>>();

/** The columns of an index's search documents, read once from the query itself. */
async function getColumns(collectionName: SearchIndexCollectionName): Promise<Set<string>> {
  const cached = columnsByCollection.get(collectionName);
  if (cached) return cached;
  const { fields } = await getSqlClientOrThrow("read").result(
    `SELECT * FROM (${documentQueries[collectionName]()}) d LIMIT 0`,
  );
  const columns = new Set(fields.map(field => field.name));
  columnsByCollection.set(collectionName, columns);
  return columns;
}

/** Builds one SQL statement's positional parameters. */
class Params {
  values: SqlQueryArg[] = [];
  add(value: SqlQueryArg): string {
    this.values.push(value);
    return `$${this.values.length}`;
  }
}

const quoteIdentifier = (name: string) => `"${name.replaceAll('"', '""')}"`;

const escapeLike = (text: string) => text.replace(/[\\%_]/g, (char) => `\\${char}`);

/** A text column as plain text: HTML fields lose their tags first. */
function textColumn(field: string): string {
  const column = `d.${quoteIdentifier(field)}`;
  return HTML_FIELDS.includes(field)
    ? `regexp_replace(COALESCE(${column}, ''), '<[^>]+>', ' ', 'g')`
    : `COALESCE(${column}::text, '')`;
}

/** Fields such as "title^3", as name and boost, keeping only those the documents have. */
function searchFields(config: IndexConfig, columns: Set<string>): Array<{ field: string, boost: number }> {
  return config.fields
    .map(spec => {
      const [field, boost] = spec.split("^");
      return { field, boost: boost ? Number(boost) : 1 };
    })
    .filter(({ field }) => columns.has(field));
}

/** Matches when `text` appears in any of the fields. */
function anyFieldContains(fields: Array<{ field: string }>, text: string, params: Params): string {
  if (!fields.length) return "FALSE";
  const pattern = params.add(`%${escapeLike(text)}%`);
  return `(${fields.map(({ field }) => `${textColumn(field)} ILIKE ${pattern}`).join(" OR ")})`;
}

/** The index's built-in visibility filters, translated from Elasticsearch terms. */
function configFilterSql(filter: QueryDslQueryContainer, columns: Set<string>, params: Params): string {
  if (filter.term) {
    const [[field, value]] = Object.entries(filter.term);
    if (!columns.has(field)) return "FALSE";
    return `d.${quoteIdentifier(field)} = ${params.add(value)}`;
  }
  if (filter.range) {
    const [[field, range]] = Object.entries(filter.range);
    if (!columns.has(field)) return "FALSE";
    const comparisons = Object.entries(range as Record<string, number>).map(([op, value]) => {
      const sqlOp = { gt: ">", gte: ">=", lt: "<", lte: "<=" }[op];
      if (!sqlOp) throw new Error(`Unsupported range operator in search config: ${op}`);
      return `d.${quoteIdentifier(field)} ${sqlOp} ${params.add(value)}`;
    });
    return comparisons.join(" AND ");
  }
  throw new Error(`Unsupported search config filter: ${JSON.stringify(filter)}`);
}

/**
 * One facet, numeric or exists filter from the client. A field the documents
 * don't have matches nothing, as on Elasticsearch. A facet on a list of tags
 * matches an element by _id, slug or name; "tags._id" picks one key.
 */
function clientFilterSql(filter: QueryFilter, columns: Set<string>, params: Params): string {
  const [field, key] = filter.field.split(".");
  if (!columns.has(field)) {
    return filter.type === "facet" && filter.negated ? "TRUE" : "FALSE";
  }
  const column = `d.${quoteIdentifier(field)}`;
  switch (filter.type) {
    case "exists":
      return `${column} IS NOT NULL`;
    case "numeric": {
      const sqlOp = { lt: "<", lte: "<=", gt: ">", gte: ">=", eq: "=" }[filter.op];
      return `${column} ${sqlOp} ${params.add(filter.value)}`;
    }
    case "facet": {
      let match: string;
      if (filter.value === null) {
        match = `${column} IS NULL`;
      } else if (key) {
        match = `EXISTS (SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(to_jsonb(${column})) = 'array' THEN to_jsonb(${column}) ELSE '[]'::jsonb END) e WHERE e->>${params.add(key)} = ${params.add(String(filter.value))})`;
      } else {
        const asJson = params.add(JSON.stringify(filter.value));
        const asText = params.add(String(filter.value));
        match = `(to_jsonb(${column}) = ${asJson}::jsonb OR EXISTS (
          SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(to_jsonb(${column})) = 'array' THEN to_jsonb(${column}) ELSE '[]'::jsonb END) e
          WHERE e = ${asJson}::jsonb OR e->>'_id' = ${asText} OR lower(e->>'slug') = lower(${asText}) OR lower(e->>'name') = lower(${asText})
        ))`;
      }
      return filter.negated ? `NOT COALESCE(${match}, FALSE)` : match;
    }
  }
}

/** user: and tag: tokens, as ElasticQuery.compileFilters reads them. */
function userAndTagSql(tokens: QueryToken[], columns: Set<string>, params: Params): string[] {
  const conditions: string[] = [];
  const users = tokens.filter(({ type }) => type === "user");
  if (users.length) {
    const matches = users.flatMap(({ token }) => {
      const value = params.add(token);
      return ["authorSlug", "authorDisplayName", "userId"]
        .filter(field => columns.has(field))
        .map(field => `d.${quoteIdentifier(field)} = ${value}`);
    });
    conditions.push(matches.length ? `(${matches.join(" OR ")})` : "FALSE");
  }
  const tags = tokens.filter(({ type }) => type === "tag");
  if (tags.length) {
    if (!columns.has("tags")) {
      conditions.push("FALSE");
    } else {
      const matches = tags.map(({ token }) => {
        const value = params.add(token);
        return `EXISTS (SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(to_jsonb(d."tags")) = 'array' THEN to_jsonb(d."tags") ELSE '[]'::jsonb END) e
          WHERE e->>'_id' = ${value} OR lower(e->>'slug') = lower(${value}) OR lower(e->>'name') = lower(${value}))`;
      });
      conditions.push(`(${matches.join(" OR ")})`);
    }
  }
  return conditions;
}

/** ORDER BY, following ElasticQuery.compileSort. */
function orderBySql(config: IndexConfig, sorting: string | undefined, columns: Set<string>): string {
  const sortColumn = (field: string, order: "asc" | "desc") => {
    if (!columns.has(field)) throw new Error(`Invalid sorting field: ${field}`);
    return `d.${quoteIdentifier(field)} ${order.toUpperCase()} NULLS LAST`;
  };
  const tiebreaker = sortColumn(config.tiebreaker, "desc");
  if (sorting && sorting.indexOf(":") > 0) {
    const [field, order] = sorting.split(":");
    if (order !== "asc" && order !== "desc") throw new Error("Invalid sorting order");
    return `${sortColumn(field, order)}, ${tiebreaker}`;
  }
  const byScore = `"_score" DESC, ${tiebreaker}`;
  switch (sorting) {
    case undefined:
    case "relevance":
      return byScore;
    case "karma":
      return `${sortColumn(config.karmaField ?? "baseScore", "desc")}, ${byScore}`;
    case "newest_first":
      return `${sortColumn("publicDateMs", "desc")}, ${byScore}`;
    case "oldest_first":
      return `${sortColumn("publicDateMs", "asc")}, ${byScore}`;
    default:
      throw new Error("Invalid sorting: " + sorting);
  }
}

/** Plain text with every match wrapped in the highlight tags. */
function highlight(text: string, terms: string[], preTag: string, postTag: string): string {
  if (!terms.length) return text;
  const pattern = new RegExp(terms.map(term => term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "gi");
  return text.replace(pattern, (match) => `${preTag}${match}${postTag}`);
}

/** A window of `text` around the first match, highlighted. */
function snippet(text: string, terms: string[], preTag: string, postTag: string): string {
  const lower = text.toLowerCase();
  const first = terms
    .map(term => lower.indexOf(term.toLowerCase()))
    .filter(index => index >= 0)
    .sort((a, b) => a - b)[0];
  if (first === undefined) {
    return text.slice(0, SNIPPET_CONTEXT_CHARS * 2);
  }
  const start = Math.max(0, first - SNIPPET_CONTEXT_CHARS);
  const end = Math.min(text.length, first + SNIPPET_CONTEXT_CHARS);
  const window = `${start > 0 ? "…" : ""}${text.slice(start, end)}${end < text.length ? "…" : ""}`;
  return highlight(window, terms, preTag, postTag);
}

type IndexSearch = {
  collectionName: SearchIndexCollectionName,
  tokens: QueryToken[],
  filters: QueryFilter[],
  sorting?: string,
  limit: number,
  offset: number,
};

type ScoredDocument = SearchDocument & { _score: number };

async function searchIndex(search: IndexSearch): Promise<{ documents: ScoredDocument[], total: number }> {
  const { collectionName, tokens, filters, sorting, limit, offset } = search;
  const config = collectionNameToConfig(collectionName);
  const columns = await getColumns(collectionName);
  const fields = searchFields(config, columns);
  const params = new Params();

  const conditions = [
    ...(config.filters ?? []).map(filter => configFilterSql(filter, columns, params)),
    ...filters.map(filter => clientFilterSql(filter, columns, params)),
    ...userAndTagSql(tokens, columns, params),
  ];
  const scoreParts: string[] = [];
  for (const { type, token } of tokens) {
    if (!token.trim()) continue;
    if (type === "should" || type === "must") {
      conditions.push(anyFieldContains(fields, token, params));
      const pattern = params.add(`%${escapeLike(token)}%`);
      scoreParts.push(...fields.map(({ field, boost }) => `(CASE WHEN ${textColumn(field)} ILIKE ${pattern} THEN ${boost} ELSE 0 END)`));
    } else if (type === "not") {
      conditions.push(`NOT ${anyFieldContains(fields, token, params)}`);
    }
  }

  const score = scoreParts.length ? scoreParts.join(" + ") : "0";
  const rows = await getSqlClientOrThrow("read").any(`
    -- PostgresSearchService.searchIndex
    SELECT d.*, ${score} AS "_score", COUNT(*) OVER () AS "_total"
    FROM (${documentQueries[collectionName]()}) d
    ${conditions.length ? `WHERE ${conditions.join(" AND ")}` : ""}
    ORDER BY ${orderBySql(config, sorting, columns)}
    LIMIT ${params.add(limit)} OFFSET ${params.add(offset)}
  `, params.values);

  const total = rows.length ? Number(rows[0]._total) : 0;
  const documents = rows.map(({ _total, ...row }) => {
    const document: ScoredDocument = { ...row, _id: row._id, _score: Number(row._score) };
    document.publicDateMs = Number(document.publicDateMs);
    for (const field of HTML_FIELDS) {
      if (field in document) document[field] = htmlToTextDefault(document[field] ?? "");
    }
    for (const field of ["exportedAt", ...config.privateFields]) {
      delete document[field];
    }
    return document;
  });
  return { documents, total };
}

class PostgresSearchService {
  async runQuery(query: SearchQuery, options: SearchOptions): Promise<SearchResult> {
    const startedAt = Date.now();
    const { indexName, params } = query;
    if (params.aroundLatLng) {
      throw new Error("Location search needs Elasticsearch");
    }
    const { index, sorting } = ElasticService.sanitizeIndexName(indexName);
    const indexes = Array.isArray(index) ? index : [index];
    const search = params.query ?? "";
    const hitsPerPage = params.hitsPerPage ?? 10;
    const page = params.page ?? 0;
    const preTag = params.highlightPreTag ?? DEFAULT_PRE_TAG;
    const postTag = params.highlightPostTag ?? DEFAULT_POST_TAG;
    const { tokens } = parseQuery(search);
    const terms = tokens
      .filter(({ type, token }) => (type === "should" || type === "must") && token.trim())
      .map(({ token }) => token);
    const filters = ElasticService.parseFilters(params.facetFilters, params.numericFilters, params.existsFilters);
    const skipSearch = search === "" && options.emptyStringSearchResults === "empty";

    let hits: SearchDocument[] = [];
    let nbHits = 0;
    if (!skipSearch && indexes.length === 1) {
      const collectionName = indexToCollectionName(indexes[0]);
      const config = collectionNameToConfig(collectionName);
      const { documents, total } = await searchIndex({
        collectionName, tokens, filters, sorting,
        limit: hitsPerPage, offset: page * hitsPerPage,
      });
      nbHits = total;
      hits = documents.map(({ _score, ...document }) => ({
        ...document,
        _index: indexes[0],
        _snippetResult: {
          [config.snippet]: namedHighlight(snippet(String(document[config.snippet] ?? ""), terms, preTag, postTag), terms),
        },
        ...(config.highlight && {
          _highlightResult: {
            [config.highlight]: namedHighlight(highlight(String(document[config.highlight] ?? ""), terms, preTag, postTag), terms),
          },
        }),
      }));
    } else if (!skipSearch) {
      // Several indexes at once: the best of each, merged by score, as ElasticService's multiSearch.
      const perIndex = await Promise.all(indexes.map(async (index) => {
        const { documents, total } = await searchIndex({
          collectionName: indexToCollectionName(index), tokens, filters,
          limit: (page + 1) * hitsPerPage, offset: 0,
        });
        return { index, documents, total };
      }));
      nbHits = perIndex.reduce((sum, { total }) => sum + total, 0);
      hits = perIndex
        .flatMap(({ index, documents }) => documents.map((document): ScoredDocument => ({ ...document, _index: index })))
        .sort((a, b) => b._score - a._score || (b.publicDateMs ?? 0) - (a.publicDateMs ?? 0))
        .slice(page * hitsPerPage, (page + 1) * hitsPerPage)
        .map(({ _score, ...document }) => document);
    }

    const timeMS = Date.now() - startedAt;
    // The same envelope as ElasticService.runQuery, including its placeholder
    // facet counts, which turn on the search page's date controls.
    return {
      hits,
      nbHits,
      page,
      nbPages: Math.ceil(nbHits / hitsPerPage),
      hitsPerPage,
      exhaustiveNbHits: true,
      exhaustiveType: true,
      exhaustive: { nbHits: true, typo: true },
      query: search,
      params: encodeURIComponent(Object.entries(params).map(([key, value]) => `${key}=${value}`).join("&")),
      index: indexName,
      processingTimeMS: timeMS,
      processingTimingsMS: { request: { roundTrip: timeMS } },
      serverTimeMS: timeMS,
      facets: {
        publicDateMs: {
          [subtractTime(new Date(), 24, "hours").getTime()]: 1,
          [subtractTime(new Date(), 7, "days").getTime()]: 1,
          [subtractTime(new Date(), 1, "months").getTime()]: 1,
          [subtractTime(new Date(), 1, "years").getTime()]: 1,
        },
      },
      facets_stats: {
        publicDateMs: { min: getSearchOriginDate().getTime(), max: new Date().getTime() },
      },
    };
  }
}

function namedHighlight(value: string, terms: string[]) {
  const matched = terms.some(term => value.toLowerCase().includes(term.toLowerCase()));
  return { value, matchLevel: matched ? "full" as const : "none" as const };
}

export default PostgresSearchService;
