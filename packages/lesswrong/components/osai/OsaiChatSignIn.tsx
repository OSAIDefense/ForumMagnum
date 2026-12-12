import React from 'react';
import { useForumType } from '@/components/hooks/useForumType';
import { defineStyles, useStyles } from '@/components/hooks/useStyles';
import { useLocation } from '@/lib/routeUtil';
import { osaiChatSignInSetting } from '@/lib/instanceSettings';

// Chat sign-in (OSAI-CHAT-SIGN-IN.md): the OSAI Defense chat owns sign-in,
// sign-up and names, and the forum's own account forms step aside.

/** The chat sign-in sites, or null when the forum uses its own accounts. */
export function useOsaiChatSignIn() {
  const { forumType } = useForumType();
  return osaiChatSignInSetting.get(forumType);
}

type AccountDestination = "signin" | "signup" | "signout" | "account";

/** Forum link that forwards to the chat (app/auth/osai/go) and back to `returnTo`. */
export function osaiAccountHref(to: AccountDestination, returnTo?: string) {
  const params = new URLSearchParams({ to });
  if (returnTo) params.set("return", returnTo);
  return `/auth/osai/go?${params.toString()}`;
}

/**
 * Link props that send the user to the chat and back to this exact page. The
 * server render cannot know the #hash; an inline script in
 * PageBackgroundWrapper refreshes `return` from window.location at click time.
 */
export function osaiAccountLinkProps(to: "signin" | "signup", fallbackReturn: string) {
  return {
    href: osaiAccountHref(to, fallbackReturn),
    "data-osai-account": to,
  };
}

const styles = defineStyles('OsaiChatSignIn', (theme: ThemeType) => ({
  root: {
    padding: 20,
    maxWidth: 320,
    fontFamily: theme.palette.fonts.sansSerifStack,
    color: theme.palette.text.normal,
  },
  intro: {
    fontSize: 15,
    lineHeight: 1.45,
    marginTop: 0,
    marginBottom: 16,
  },
  primary: {
    display: 'block',
    textAlign: 'center',
    background: theme.palette.buttons.alwaysPrimary,
    color: `${theme.palette.text.alwaysWhite} !important`,
    fontWeight: 600,
    fontSize: 15,
    padding: '10px 14px',
    borderRadius: 6,
    marginBottom: 10,
    '&:hover': { opacity: 0.9 },
  },
  secondary: {
    display: 'block',
    textAlign: 'center',
    border: `1px solid ${theme.palette.buttons.alwaysPrimary}`,
    color: `${theme.palette.buttons.alwaysPrimary} !important`,
    fontWeight: 600,
    fontSize: 15,
    padding: '9px 14px',
    borderRadius: 6,
  },
  note: {
    fontSize: 13,
    marginTop: 14,
    color: theme.palette.text.dim,
  },
}));

/** Stands in for the login and sign-up form: both happen at the chat. */
export const OsaiChatSignInPanel = ({ returnTo }: { returnTo?: string }) => {
  const classes = useStyles(styles);
  const { location } = useLocation();
  const back = returnTo ?? `${location.pathname}${location.search}`;
  const linkProps = (to: "signin" | "signup") =>
    returnTo ? { href: osaiAccountHref(to, returnTo) } : osaiAccountLinkProps(to, back);

  return <div className={classes.root}>
    <p className={classes.intro}>
      One OSAI Defense account works on the website, this forum and the chat.
    </p>
    <a className={classes.primary} {...linkProps("signin")}>Sign in</a>
    <a className={classes.secondary} {...linkProps("signup")}>Create account</a>
    <div className={classes.note}>Reading never needs an account.</div>
  </div>;
};

/** Wraps the forum's login form: with chat sign-in on, shows the panel instead. */
export function withOsaiChatSignIn<P extends { returnTo?: string }>(LocalLoginForm: React.ComponentType<P>) {
  return function LoginFormOrChatSignIn(props: P) {
    return useOsaiChatSignIn()
      ? <OsaiChatSignInPanel returnTo={props.returnTo} />
      : <LocalLoginForm {...props} />;
  };
}
