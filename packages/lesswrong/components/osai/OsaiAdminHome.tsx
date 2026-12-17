import React from 'react';
import classNames from 'classnames';
import { Link } from '@/lib/reactRouterWrapper';
import { defineStyles, useStyles } from '@/components/hooks/useStyles';
import SingleColumnSection from '@/components/common/SingleColumnSection';
import { breakpoints } from '@/lib/breakpoints';
import { gql } from '@/lib/generated/gql-codegen';
import { useQuery } from '@/lib/crud/useQuery';
import { useCurrentUser } from '@/components/common/withUser';
import { userIsAdminOrMod } from '@/lib/vulcan-users/permissions';
import { osaiAdminSections } from './OsaiAdminFrame';

// The /admin landing page on OSAI Defense: the site's numbers, then the same
// tools as the menu beside it, as cards.

const OsaiAdminCountsQuery = gql(`
  query OsaiAdminCountsQuery {
    osaiAdminCounts {
      members
      newMembers
      posts
      newPosts
      comments
      newComments
      openReports
      passkeys
    }
  }
`);

const styles = defineStyles('OsaiAdminHome', (theme: ThemeType) => ({
  root: {
    fontFamily: theme.palette.fonts.sansSerifStack,
    color: theme.palette.text.normal,
  },
  title: {
    fontFamily: theme.palette.fonts.headerStack,
    fontSize: 36,
    fontWeight: 500,
    margin: '8px 0 24px',
  },
  counts: {
    display: 'grid',
    gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
    gap: 12,
    marginBottom: 24,
    [breakpoints.down('xs')]: {
      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    },
  },
  count: {
    display: 'block',
    padding: '12px 14px',
    background: theme.palette.panelBackground.default,
    border: theme.palette.greyBorder('1px', 0.1),
    borderRadius: 12,
    color: theme.palette.text.normal,
  },
  countLink: {
    '&:hover': {
      borderColor: theme.palette.greyAlpha(0.3),
      opacity: 1,
    },
  },
  number: {
    fontSize: 28,
    fontWeight: 600,
    lineHeight: 1.1,
  },
  label: {
    fontSize: 13,
    color: theme.palette.text.dim,
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    gap: 16,
    [breakpoints.down('xs')]: {
      gridTemplateColumns: '1fr',
    },
  },
  card: {
    padding: '16px 8px 8px',
    background: theme.palette.panelBackground.default,
    border: theme.palette.greyBorder('1px', 0.1),
    borderRadius: 12,
  },
  heading: {
    margin: '0 12px 8px',
    fontSize: 13,
    fontWeight: 600,
    letterSpacing: '0.06em',
    textTransform: 'uppercase',
    color: theme.palette.text.dim,
  },
  link: {
    display: 'block',
    padding: '8px 12px',
    borderRadius: 8,
    fontSize: 15,
    color: theme.palette.text.normal,
    '&:hover': {
      background: theme.palette.greyAlpha(0.06),
      opacity: 1,
    },
  },
}));

type Count = { label: string, value: number, to?: string };

function countsFrom(counts: OsaiAdminCountsQueryQuery["osaiAdminCounts"]): Count[] {
  return [
    { label: `members, ${counts.newMembers} this week`, value: counts.members, to: "/admin/members" },
    { label: `posts, ${counts.newPosts} this week`, value: counts.posts, to: "/allPosts" },
    { label: `comments, ${counts.newComments} this week`, value: counts.comments },
    { label: "open reports", value: counts.openReports, to: "/moderatorInbox" },
    { label: "passkeys", value: counts.passkeys },
  ];
}

const OsaiAdminHome = () => {
  const classes = useStyles(styles);
  const currentUser = useCurrentUser();
  const { data } = useQuery(OsaiAdminCountsQuery, { skip: !userIsAdminOrMod(currentUser) });

  return <SingleColumnSection>
    <div className={classes.root}>
      <h1 className={classes.title}>Admin</h1>
      {data && <div className={classes.counts}>
        {countsFrom(data.osaiAdminCounts).map(count => {
          const content = <>
            <div className={classes.number}>{count.value}</div>
            <div className={classes.label}>{count.label}</div>
          </>;
          return count.to
            ? <Link key={count.label} to={count.to} className={classNames(classes.count, classes.countLink)}>{content}</Link>
            : <div key={count.label} className={classes.count}>{content}</div>;
        })}
      </div>}
      <div className={classes.grid}>
        {osaiAdminSections.map(section => <div key={section.title} className={classes.card}>
          <h2 className={classes.heading}>{section.title}</h2>
          {section.links.map(link => <Link key={link.to} to={link.to} className={classes.link}>{link.title}</Link>)}
        </div>)}
      </div>
    </div>
  </SingleColumnSection>;
};

export default OsaiAdminHome;
