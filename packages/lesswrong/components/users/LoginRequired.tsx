import React from 'react';
import { defineStyles, useStyles } from '../hooks/useStyles';
import LoginForm from "./LoginForm";
import LoginLayout from '../osai/LoginLayout';

const styles = defineStyles("LoginRequired", (theme: ThemeType) => ({
  root: {
    display: "flex",
    justifyContent: "center",
    alignItems: "flex-start",
    minHeight: "calc(100vh - var(--header-height))",
  },
}));

/**
 * The full log in page: used by /login and in place of any page that needs a
 * signed-in user. After logging in, the current page reloads unless
 * `returnTo` says where to go.
 */
const LoginRequired = ({ returnTo, startingState = "login" }: {
  returnTo?: string,
  startingState?: "login" | "signup",
}) => {
  const classes = useStyles(styles);
  return <div className={classes.root}>
    <LoginLayout><LoginForm returnTo={returnTo} startingState={startingState} /></LoginLayout>
  </div>;
};

export default LoginRequired;
