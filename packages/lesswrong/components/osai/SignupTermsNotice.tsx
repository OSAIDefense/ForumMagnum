import React from 'react';
import { Link } from '@/lib/reactRouterWrapper';
import { defineStyles, useStyles } from '@/components/hooks/useStyles';

const styles = defineStyles('SignupTermsNotice', (theme: ThemeType) => ({
  root: {
    marginTop: 10,
    textAlign: 'center',
    fontSize: 13,
    color: theme.palette.text.dim,
  },
}));

/**
 * Below everything on the login form that creates an account: the signup
 * button and the Google/GitHub links, which sign up new members from any view.
 */
const SignupTermsNotice = () => {
  const classes = useStyles(styles);
  return <div className={classes.root}>
    By creating an account, you agree to the <Link to="/terms">terms</Link> and the <Link to="/privacy">privacy policy</Link>.
  </div>;
};

export default SignupTermsNotice;
