import React from 'react';
import UsersProfileImage from "../users/UsersProfileImage";
import { defineStyles } from '@/components/hooks/defineStyles';
import { useStyles } from '@/components/hooks/useStyles';

const styles = defineStyles('UsersAutoCompleteHit', (theme: ThemeType) => ({
  root: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    padding: "7px 12px",
    cursor: "pointer",
    fontFamily: theme.typography.fontFamily,
    minWidth: 0,
  },
  avatar: {
    flexShrink: 0,
  },
  names: {
    display: "flex",
    alignItems: "baseline",
    gap: 6,
    minWidth: 0,
  },
  displayName: {
    fontSize: 14,
    fontWeight: 600,
    color: theme.palette.text.normal,
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  username: {
    fontSize: 13,
    color: theme.palette.text.dim,
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
}));

export type UserHit = {
  displayName: string | null,
  username?: string | null,
  profileImageId?: string | null,
};

const UsersAutoCompleteHit = ({document}: {
  document: UserHit
}) => {
  const classes = useStyles(styles);
  const showUsername = !!document.username && document.username !== document.displayName;

  return <div className={classes.root}>
    <UsersProfileImage user={document} size={24} className={classes.avatar} />
    <div className={classes.names}>
      <span className={classes.displayName}>{document.displayName}</span>
      {showUsername && <span className={classes.username}>@{document.username}</span>}
    </div>
  </div>
};

export default UsersAutoCompleteHit;
