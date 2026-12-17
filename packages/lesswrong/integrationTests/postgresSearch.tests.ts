import "./integrationTestSetup";
import { createDummyPost, createDummyTag, createDummyUser } from "./utils";
import { randomId } from "../lib/random";
import Posts from "../server/collections/posts/collection";
import PostgresSearchService from "../server/search/postgres/PostgresSearchService";
import type { SearchOptions, SearchQuery } from "../lib/search/NativeSearchClient";

// With Elasticsearch off, as on OSAI, /api/search answered every query with
// "Elasticsearch is not enabled" (#137). Postgres answers it now.

const options: SearchOptions = { emptyStringSearchResults: "empty" };

const search = (indexName: string, params: SearchQuery["params"]) =>
  new PostgresSearchService().runQuery({ indexName, params }, options);

describe("PostgresSearchService", () => {
  it("finds a published post by a word in its title and highlights it, but not drafts or posts by unreviewed authors", async () => {
    const word = `zq${randomId().toLowerCase()}`;
    const author = await createDummyUser();
    const published = await createDummyPost(author, { title: `Open weights and ${word}` });
    await createDummyPost(author, { title: `A draft about ${word}`, draft: true });
    const newcomer = await createDummyUser({ reviewedByUserId: null });
    const unreviewed = await createDummyPost(newcomer, { title: `Unreviewed ${word}` });
    expect(unreviewed.authorIsUnreviewed).toBe(true);

    const result = await search("posts", { query: word, highlightPreTag: "<b>", highlightPostTag: "</b>" });

    expect(result.hits.map(hit => hit._id)).toEqual([published._id]);
    expect(result.nbHits).toBe(1);
    expect(result.hits[0]._highlightResult.title.value).toBe(`Open weights and <b>${word}</b>`);
  });

  it("finds tags for the tag picker, skipping wiki-only pages", async () => {
    const word = `zq${randomId().toLowerCase()}`;
    const user = await createDummyUser({ isAdmin: true });
    const tag = await createDummyTag(user, { name: `Export controls ${word}` });
    await createDummyTag(user, { name: `Wiki page ${word}`, wikiOnly: true });

    const result = await search("tags", { query: word.slice(0, 8), facetFilters: [["wikiOnly:false"]] });

    expect(result.hits.map(hit => hit._id)).toEqual([tag._id]);
  });

  it("leaves out posts that already have a tag, for adding posts to it", async () => {
    const word = `zq${randomId().toLowerCase()}`;
    const user = await createDummyUser({ isAdmin: true });
    const tag = await createDummyTag(user, { name: `Tag ${word}` });
    const tagged = await createDummyPost(user, { title: `Tagged ${word}` });
    await Posts.rawUpdateOne({ _id: tagged._id }, { $set: { tagRelevance: { [tag._id]: 1 } } });
    const untagged = await createDummyPost(user, { title: `Untagged ${word}` });

    const result = await search("posts", { query: word, facetFilters: [[`tags:-${tag._id}`]] });

    expect(result.hits.map(hit => hit._id)).toEqual([untagged._id]);
  });
});
