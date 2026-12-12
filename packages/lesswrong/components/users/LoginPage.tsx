"use client";
import React, { useEffect } from 'react';
import { useCurrentUser } from '../common/withUser';
import { useNavigate } from '../../lib/routeUtil';
import { defineStyles, useStyles } from '../hooks/useStyles';
import LoginForm from "./LoginForm";
import LoginLayout from '../osai/LoginLayout';
import { sanitizeLoginReturnTo } from '@/lib/auth/loginNotices';

const styles = defineStyles("LoginPage", (theme: ThemeType) => ({
  root: {
    display: "flex",
    justifyContent: "center",
    alignItems: "flex-start",
    minHeight: "calc(100vh - var(--header-height))",
  },
}));

const LoginPage = ({ returnTo, signup }: { returnTo?: string, signup?: boolean }) => {
  const classes = useStyles(styles);
  const currentUser = useCurrentUser();
  const navigate = useNavigate();

  useEffect(() => {
    // If already logged in, redirect to the front page
    if (currentUser) {
      if (returnTo) {
        navigate(sanitizeLoginReturnTo(returnTo));
      } else {
        navigate({pathname: "/"});
      }
    }
  }, [currentUser, navigate, returnTo]);

  if (currentUser) {
    // If already logged in, leave page body blank. You won't see it for more
    // than a flash anyways because a redirect will have been started by
    // `componentWillMount`.
    return <div />;
  } else {
    return <div className={classes.root}>
      <LoginLayout><LoginForm returnTo={returnTo} startingState={signup ? "signup" : "login"} /></LoginLayout>
    </div>;
  }
}

export default LoginPage;
