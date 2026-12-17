import React, { useCallback, useEffect, useState } from 'react';
import { useForumType } from '@/components/hooks/useForumType';
import { useUpdateCurrentUser } from '@/components/hooks/useUpdateCurrentUser';
import { defineStyles, useStyles } from '@/components/hooks/useStyles';
import { passkeyLoginSetting } from '@/lib/instanceSettings';
import { errorMessage, passkeyRequest, registerPasskey } from './passkeyRequest';

interface PasskeySummary {
  _id: string;
  createdAt: string;
  lastUsedAt: string | null;
}

const styles = defineStyles('PasskeysSection', (theme: ThemeType) => ({
  root: {
    padding: '12px 0',
    fontFamily: theme.typography.fontFamily,
    fontSize: 13,
  },
  row: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '6px 0',
    color: theme.palette.grey[700],
  },
  button: {
    border: `1px solid ${theme.palette.greyAlpha(0.2)}`,
    borderRadius: 6,
    padding: '7px 16px',
    font: 'inherit',
    fontWeight: 500,
    color: theme.palette.grey[700],
    background: 'none',
    cursor: 'pointer',
    '&:hover': {
      borderColor: theme.palette.greyAlpha(0.4),
      color: theme.palette.grey[900],
    },
    '&:disabled': { opacity: 0.6, cursor: 'default' },
  },
  error: {
    paddingTop: 8,
    color: theme.palette.error.main,
  },
}));

function formatDate(date: string): string {
  return new Date(date).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

const PasskeysSection = () => {
  const classes = useStyles(styles);
  const { forumType } = useForumType();
  const enabled = passkeyLoginSetting.get(forumType);
  const [passkeys, setPasskeys] = useState<PasskeySummary[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const updateCurrentUser = useUpdateCurrentUser();

  const reload = useCallback(async () => {
    setPasskeys(await passkeyRequest<PasskeySummary[]>("", "GET"));
  }, []);

  useEffect(() => {
    if (enabled) {
      reload().catch(e => setError(errorMessage(e)));
    }
  }, [enabled, reload]);

  if (!enabled) {
    return null;
  }

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      await reload();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const addPasskey = () => run(async () => {
    await registerPasskey();
    // The server already set the flag. This updates the cached current user, so the home page
    // card doesn't come back after a client-side navigation.
    await updateCurrentUser({ hidePasskeyPoke: true });
  });

  const removePasskey = (passkeyId: string) => run(async () => {
    await passkeyRequest("", "DELETE", { passkeyId });
  });

  return <div className={classes.root}>
    {passkeys.map(passkey => <div key={passkey._id} className={classes.row}>
      <span>
        Passkey added {formatDate(passkey.createdAt)}
        {passkey.lastUsedAt && `, last used ${formatDate(passkey.lastUsedAt)}`}
      </span>
      <button type="button" className={classes.button} onClick={() => removePasskey(passkey._id)} disabled={busy}>
        Remove
      </button>
    </div>)}
    <button type="button" className={classes.button} onClick={addPasskey} disabled={busy}>
      Add a passkey
    </button>
    {error && <div className={classes.error}>{error}</div>}
  </div>;
};

export default PasskeysSection;
