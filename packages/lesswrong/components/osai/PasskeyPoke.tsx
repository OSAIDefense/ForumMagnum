import React, { useEffect, useState } from 'react';
import { browserSupportsWebAuthn } from '@simplewebauthn/browser';
import { useFilteredCurrentUser } from '@/components/common/withUser';
import { useForumType } from '@/components/hooks/useForumType';
import { defineStyles, useStyles } from '@/components/hooks/useStyles';
import { useUpdateCurrentUser } from '@/components/hooks/useUpdateCurrentUser';
import SingleColumnSection from '@/components/common/SingleColumnSection';
import ForumIcon from '@/components/common/ForumIcon';
import { passkeyLoginSetting } from '@/lib/instanceSettings';
import { errorMessage, registerPasskey } from './passkeyRequest';

const styles = defineStyles('PasskeyPoke', (theme: ThemeType) => ({
  root: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '8px 16px',
    marginTop: 16,
    padding: '12px 12px 12px 20px',
    border: `1px solid ${theme.palette.greyAlpha(0.15)}`,
    borderRadius: 12,
    fontFamily: theme.palette.fonts.sansSerifStack,
    fontSize: 15,
    color: theme.palette.grey[800],
  },
  text: {
    flex: '1 1 240px',
  },
  button: {
    border: `1px solid ${theme.palette.greyAlpha(0.2)}`,
    borderRadius: 6,
    padding: '7px 16px',
    font: 'inherit',
    fontSize: 14,
    fontWeight: 500,
    color: theme.palette.grey[800],
    background: 'none',
    cursor: 'pointer',
    '&:hover': {
      borderColor: theme.palette.greyAlpha(0.4),
      color: theme.palette.grey[1000],
    },
    '&:disabled': { opacity: 0.6, cursor: 'default' },
  },
  dismiss: {
    display: 'flex',
    padding: 6,
    border: 'none',
    background: 'none',
    color: theme.palette.grey[600],
    cursor: 'pointer',
    '&:hover': { color: theme.palette.grey[900] },
    '& svg': { width: 18, height: 18 },
  },
  error: {
    flexBasis: '100%',
    color: theme.palette.error.main,
  },
}));

/** Asks a signed-in member to add a passkey, until they add one or dismiss this. */
const PasskeyPoke = () => {
  const classes = useStyles(styles);
  const { forumType } = useForumType();
  const memberWithoutPasskey = useFilteredCurrentUser(user => !!user && !user.hidePasskeyPoke);
  const updateCurrentUser = useUpdateCurrentUser();
  // Known only in the browser, so the server render and the first client render both leave it out.
  const [browserSupported, setBrowserSupported] = useState(false);
  const [status, setStatus] = useState<"idle" | "busy" | "added" | "dismissed">("idle");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setBrowserSupported(browserSupportsWebAuthn());
  }, []);

  // Before the checks below: once the cached current user says hidden, the confirmation must still show.
  if (status === "added") {
    return <SingleColumnSection>
      <div className={classes.root}>Passkey added.</div>
    </SingleColumnSection>;
  }

  if (!passkeyLoginSetting.get(forumType) || !memberWithoutPasskey || !browserSupported || status === "dismissed") {
    return null;
  }

  const addPasskey = async () => {
    setStatus("busy");
    setError(null);
    try {
      await registerPasskey();
      setStatus("added");
      // The server already set the flag. This updates the cached current user, so the card
      // doesn't come back after a client-side navigation.
      void updateCurrentUser({ hidePasskeyPoke: true });
    } catch (e) {
      setError(errorMessage(e));
      setStatus("idle");
    }
  };

  const dismiss = () => {
    setStatus("dismissed");
    void updateCurrentUser({ hidePasskeyPoke: true });
  };

  return <SingleColumnSection>
    <div className={classes.root}>
      <span className={classes.text}>Sign in with a passkey instead of a password.</span>
      <button type="button" className={classes.button} onClick={addPasskey} disabled={status === "busy"}>
        Add a passkey
      </button>
      <button type="button" className={classes.dismiss} onClick={dismiss} aria-label="Dismiss">
        <ForumIcon icon="Close" />
      </button>
      {error && <div className={classes.error}>{error}</div>}
    </div>
  </SingleColumnSection>;
};

export default PasskeyPoke;
