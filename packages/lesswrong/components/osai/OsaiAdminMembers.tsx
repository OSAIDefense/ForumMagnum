"use client";
import React, { useState } from 'react';
import { gql } from '@/lib/generated/gql-codegen';
import { useQuery } from '@/lib/crud/useQuery';
import { defineStyles, useStyles } from '@/components/hooks/useStyles';
import { useCurrentUser } from '@/components/common/withUser';
import { userIsAdminOrMod } from '@/lib/vulcan-users/permissions';
import { Link } from '@/lib/reactRouterWrapper';
import Error404 from '@/components/common/Error404';
import Loading from '@/components/vulcan-core/Loading';

// Every account in one request: search, filter and sort run in the browser.
// Fine to a few thousand accounts; past that, search on the server.
const OsaiAdminMembersQuery = gql(`
  query OsaiAdminMembersQuery {
    users(selector: { LWUsersAdmin: {} }, limit: 10000) {
      results {
        ...UsersAdminList
      }
    }
  }
`);

type StatusFilter = "all" | "needsReview" | "banned" | "deleted";
type SortKey = "name" | "createdAt" | "karma" | "postCount" | "commentCount";

const statusFilters: Array<{ value: StatusFilter, label: string }> = [
  { value: "all", label: "All" },
  { value: "needsReview", label: "Needs review" },
  { value: "banned", label: "Banned" },
  { value: "deleted", label: "Deleted" },
];

// The sortable date and number columns. Name sorts too, from its own header.
const columns: Array<{ key: Exclude<SortKey, "name">, label: string, numeric?: boolean }> = [
  { key: "createdAt", label: "Joined" },
  { key: "karma", label: "Karma", numeric: true },
  { key: "postCount", label: "Posts", numeric: true },
  { key: "commentCount", label: "Comments", numeric: true },
];

const styles = defineStyles('OsaiAdminMembers', (theme: ThemeType) => ({
  root: {
    padding: '24px 24px 48px',
    fontFamily: theme.palette.fonts.sansSerifStack,
    fontSize: 14,
    color: theme.palette.text.normal,
  },
  title: {
    fontFamily: theme.palette.fonts.headerStack,
    fontSize: 32,
    fontWeight: 500,
    margin: '0 0 16px',
  },
  controls: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  search: {
    flex: '1 1 260px',
    maxWidth: 420,
    padding: '8px 12px',
    font: 'inherit',
    border: theme.palette.greyBorder('1px', 0.2),
    borderRadius: 6,
    background: 'none',
    color: theme.palette.text.normal,
  },
  select: {
    padding: '8px 10px',
    font: 'inherit',
    border: theme.palette.greyBorder('1px', 0.2),
    borderRadius: 6,
    background: 'none',
    color: theme.palette.text.normal,
  },
  count: {
    color: theme.palette.text.dim,
  },
  tableWrap: {
    overflowX: 'auto',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    '& th, & td': {
      padding: '8px 10px',
      textAlign: 'left',
      whiteSpace: 'nowrap',
      borderBottom: theme.palette.greyBorder('1px', 0.08),
    },
  },
  numeric: {
    textAlign: 'right !important',
  },
  sortButton: {
    padding: 0,
    border: 'none',
    background: 'none',
    font: 'inherit',
    fontWeight: 600,
    color: theme.palette.text.normal,
    cursor: 'pointer',
  },
  username: {
    marginLeft: 6,
    color: theme.palette.text.dim,
  },
  dim: {
    color: theme.palette.text.dim,
  },
}));

function isBanned(member: UsersAdminList, now: Date): boolean {
  return !!member.banned && new Date(member.banned) > now;
}

function matchesSearch(member: UsersAdminList, needle: string): boolean {
  return [member.username, member.displayName, member.email]
    .some(value => !!value && value.toLowerCase().includes(needle));
}

function matchesStatus(member: UsersAdminList, status: StatusFilter, now: Date): boolean {
  switch (status) {
    case "all": return true;
    case "needsReview": return !!member.needsReview;
    case "banned": return isBanned(member, now);
    case "deleted": return member.deleted;
  }
}

function sortValue(member: UsersAdminList, key: SortKey): string | number {
  switch (key) {
    case "name": return (member.displayName || member.username || "").toLowerCase();
    case "createdAt": return new Date(member.createdAt).getTime();
    case "karma": return member.karma;
    case "postCount": return member.postCount;
    case "commentCount": return member.commentCount;
  }
}

function compareMembers(a: UsersAdminList, b: UsersAdminList, key: SortKey, descending: boolean): number {
  const left = sortValue(a, key);
  const right = sortValue(b, key);
  const order = left < right ? -1 : left > right ? 1 : 0;
  return descending ? -order : order;
}

/** A date as YYYY-MM-DD in UTC, so the server render and the browser agree. */
function formatDate(date: string | Date): string {
  return new Date(date).toISOString().slice(0, 10);
}

function statusText(member: UsersAdminList, now: Date): string {
  const parts: string[] = [];
  if (member.deleted) parts.push("Deleted");
  if (member.banned && isBanned(member, now)) parts.push(`Banned until ${formatDate(member.banned)}`);
  if (member.needsReview) parts.push("Needs review");
  return parts.join(", ");
}

const OsaiAdminMembers = () => {
  const classes = useStyles(styles);
  const currentUser = useCurrentUser();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [sort, setSort] = useState<{ key: SortKey, descending: boolean }>({ key: "createdAt", descending: true });
  const canSee = userIsAdminOrMod(currentUser);
  const { data, loading } = useQuery(OsaiAdminMembersQuery, { skip: !canSee });

  if (!canSee) return <Error404 />;

  const members = data?.users?.results ?? [];
  const now = new Date();
  const needle = search.trim().toLowerCase();
  const shown = members
    .filter(member => matchesSearch(member, needle) && matchesStatus(member, status, now))
    .sort((a, b) => compareMembers(a, b, sort.key, sort.descending));

  // A new column sorts names A to Z and everything else largest or newest first.
  const sortBy = (key: SortKey) => setSort(current => ({
    key,
    descending: current.key === key ? !current.descending : key !== "name",
  }));

  const ariaSort = (key: SortKey) => sort.key === key ? (sort.descending ? "descending" : "ascending") : undefined;

  return <div className={classes.root}>
    <h1 className={classes.title}>Members</h1>
    <div className={classes.controls}>
      <input
        type="search"
        className={classes.search}
        placeholder="Username, display name or email"
        aria-label="Search members"
        value={search}
        onChange={event => setSearch(event.target.value)}
      />
      <select
        className={classes.select}
        aria-label="Status"
        value={status}
        onChange={event => {
          const chosen = statusFilters.find(filter => filter.value === event.target.value);
          if (chosen) setStatus(chosen.value);
        }}
      >
        {statusFilters.map(filter => <option key={filter.value} value={filter.value}>{filter.label}</option>)}
      </select>
      {!loading && <span className={classes.count}>{shown.length} of {members.length}</span>}
    </div>
    {loading ? <Loading /> : <div className={classes.tableWrap}>
      <table className={classes.table}>
        <thead>
          <tr>
            <th aria-sort={ariaSort("name")}>
              <button type="button" className={classes.sortButton} onClick={() => sortBy("name")}>Name</button>
            </th>
            <th>Email</th>
            {columns.map(column => <th
              key={column.key}
              className={column.numeric ? classes.numeric : undefined}
              aria-sort={ariaSort(column.key)}
            >
              <button type="button" className={classes.sortButton} onClick={() => sortBy(column.key)}>{column.label}</button>
            </th>)}
            <th>Status</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {shown.map(member => <tr key={member._id}>
            <td>
              <Link to={`/users/${member.slug}`}>{member.displayName || member.username}</Link>
              {member.username && member.username !== member.displayName && <span className={classes.username}>{member.username}</span>}
            </td>
            <td className={member.email ? undefined : classes.dim}>{member.email ?? "none"}</td>
            <td>{formatDate(member.createdAt)}</td>
            <td className={classes.numeric}>{member.karma}</td>
            <td className={classes.numeric}>{member.postCount}</td>
            <td className={classes.numeric}>{member.commentCount}</td>
            <td>{statusText(member, now)}</td>
            <td><Link to={`/users/${member.slug}/edit?tab=settings-admin`}>Admin</Link></td>
          </tr>)}
        </tbody>
      </table>
    </div>}
  </div>;
};

export default OsaiAdminMembers;
