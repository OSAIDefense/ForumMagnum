import React, { useState } from 'react';
import { startAuthentication, type PublicKeyCredentialRequestOptionsJSON } from '@simplewebauthn/browser';
import { useForumType } from '@/components/hooks/useForumType';
import { defineStyles, useStyles } from '@/components/hooks/useStyles';
import { passkeyLoginSetting } from '@/lib/instanceSettings';
import { errorMessage, passkeyRequest } from './passkeyRequest';

const styles = defineStyles('PasskeyLoginButton', (theme: ThemeType) => ({
  root: {
    textAlign: 'center',
    marginTop: 8,
  },
  button: {
    font: 'inherit',
    fontSize: '0.9em',
    textTransform: 'uppercase',
    color: theme.palette.text.slightlyDim2,
    background: 'none',
    border: 'none',
    padding: 6,
    cursor: 'pointer',
    '&:disabled': { opacity: 0.6, cursor: 'default' },
  },
  error: {
    padding: 8,
    color: theme.palette.error.main,
  },
}));

const PasskeyLoginButton = ({ onSuccess }: { onSuccess: () => void }) => {
  const classes = useStyles(styles);
  const { forumType } = useForumType();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!passkeyLoginSetting.get(forumType)) {
    return null;
  }

  const signIn = async () => {
    setBusy(true);
    setError(null);
    try {
      const optionsJSON = await passkeyRequest<PublicKeyCredentialRequestOptionsJSON>("/login/options");
      const response = await startAuthentication({ optionsJSON });
      await passkeyRequest("/login/verify", "POST", response);
      onSuccess();
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  return <div className={classes.root}>
    <button type="button" className={classes.button} onClick={signIn} disabled={busy}>
      Sign in with a passkey
    </button>
    {error && <div className={classes.error}>{error}</div>}
  </div>;
};

export default PasskeyLoginButton;
