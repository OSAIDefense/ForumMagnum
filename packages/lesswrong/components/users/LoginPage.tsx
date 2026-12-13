"use client";
import React, { useEffect } from 'react';
import { useCurrentUser } from '../common/withUser';
import { useNavigate } from '../../lib/routeUtil';
import LoginRequired from "./LoginRequired";
import { sanitizeLoginReturnTo } from '@/lib/auth/loginNotices';

const LoginPage = ({ returnTo, signup }: { returnTo?: string, signup?: boolean }) => {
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
    return <LoginRequired returnTo={returnTo} startingState={signup ? "signup" : "login"} />;
  }
}

export default LoginPage;
