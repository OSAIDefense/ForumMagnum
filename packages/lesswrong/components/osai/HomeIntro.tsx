import React from 'react';
import { useForumType } from '@/components/hooks/useForumType';
import { defineStyles, useStyles } from '@/components/hooks/useStyles';
import { useCurrentUser } from '@/components/common/withUser';
import SingleColumnSection from '@/components/common/SingleColumnSection';
import { homeIntroSetting } from '@/lib/instanceSettings';
import { Link } from '@/lib/reactRouterWrapper';

const styles = defineStyles('HomeIntro', (theme: ThemeType) => ({
  root: {
    padding: 24,
    marginTop: 16,
    background: theme.palette.panelBackground.default,
    borderTop: `3px solid ${theme.palette.primary.main}`,
    fontFamily: theme.palette.fonts.sansSerifStack,
    color: theme.palette.text.normal,
  },
  title: {
    margin: 0,
    fontFamily: theme.palette.fonts.headerStack,
    fontSize: 30,
    lineHeight: 1.2,
    fontWeight: 600,
  },
  text: {
    margin: '10px 0 18px',
    fontSize: 16,
    lineHeight: 1.5,
  },
  actions: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '8px 20px',
    fontSize: 15,
    fontWeight: 600,
  },
  button: {
    display: 'inline-flex',
    alignItems: 'center',
    minHeight: 44,
    padding: '0 20px',
    borderRadius: 22,
    background: theme.palette.buttons.alwaysPrimary,
    color: theme.palette.text.alwaysWhite,
    '&:hover': {
      opacity: 0.9,
    },
  },
  link: {
    display: 'inline-flex',
    alignItems: 'center',
    minHeight: 44,
    color: theme.palette.link.color,
  },
}));

/** Tells signed-out visitors what the site is and how to join. */
const HomeIntro = () => {
  const classes = useStyles(styles);
  const { forumType } = useForumType();
  const currentUser = useCurrentUser();
  const intro = homeIntroSetting.get(forumType);
  if (!intro || currentUser) return null;

  return <SingleColumnSection>
    <div className={classes.root}>
      <h1 className={classes.title}>{intro.title}</h1>
      <p className={classes.text}>{intro.text}</p>
      <div className={classes.actions}>
        <Link to="/login?signup=true" className={classes.button}>Create an account</Link>
        <a href={intro.aboutUrl} className={classes.link}>{intro.aboutLabel}</a>
      </div>
    </div>
  </SingleColumnSection>;
};

export default HomeIntro;
