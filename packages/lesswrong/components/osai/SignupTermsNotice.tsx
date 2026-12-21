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

/** Under the signup button: the terms and privacy policy a new member agrees to. */
const SignupTermsNotice = () => {
  const classes = useStyles(styles);
  return <div className={classes.root}>
    By signing up, you agree to the <Link to="/terms">terms</Link> and the <Link to="/privacy">privacy policy</Link>.
  </div>;
};

export default SignupTermsNotice;
