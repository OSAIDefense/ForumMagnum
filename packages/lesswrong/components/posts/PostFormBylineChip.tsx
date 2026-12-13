import React from 'react';
import { gql } from '@/lib/generated/gql-codegen';
import { useQuery } from '@/lib/crud/useQuery';
import { Link } from '@/lib/reactRouterWrapper';
import { userGetProfileUrlFromSlug } from '@/lib/collections/users/helpers';
import { defineStyles, useStyles } from '@/components/hooks/useStyles';
import UsersProfileImage from '../users/UsersProfileImage';
import LWTooltip from '../common/LWTooltip';

const bylineUserQuery = gql(`
  query PostFormBylineChipUser($documentId: String) {
    user(input: { selector: { documentId: $documentId } }) {
      result {
        _id
        slug
        displayName
        profileImageId
      }
    }
  }
`);

export const bylineChipStyles = defineStyles("PostFormBylineChip", (theme: ThemeType) => ({
  chip: {
    display: "inline-flex",
    alignItems: "center",
    gap: 7,
    height: 30,
    padding: "0 12px 0 3px",
    borderRadius: 15,
    border: theme.palette.border.faint,
    backgroundColor: theme.palette.panelBackground.darken03,
    fontFamily: theme.typography.fontFamily,
    fontSize: 14,
    fontWeight: 600,
    lineHeight: 1,
    color: theme.palette.text.normal,
    whiteSpace: "nowrap",
    verticalAlign: "middle",
  },
  removable: {
    paddingRight: 4,
  },
  name: {
    color: "inherit",
    "&:hover": {
      opacity: 0.75,
    },
  },
  remove: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: 22,
    height: 22,
    marginLeft: -1,
    padding: 0,
    border: "none",
    borderRadius: 11,
    background: "none",
    cursor: "pointer",
    fontSize: 16,
    lineHeight: 1,
    color: theme.palette.text.dim,
    "&:hover": {
      backgroundColor: theme.palette.panelBackground.darken05,
      color: theme.palette.text.normal,
    },
  },
  avatar: {
    flexShrink: 0,
  },
  placeholderName: {
    display: "inline-block",
    width: 70,
    height: 10,
    borderRadius: 5,
    backgroundColor: theme.palette.panelBackground.darken05,
  },
}));

type BylineUser = {
  displayName: string | null,
  slug?: string | null,
  profileImageId?: string | null,
};

/** One author in the post editor's byline: profile picture and name, optionally removable */
export const BylineChip = ({user, onRemove}: {
  user: BylineUser | null | undefined,
  onRemove?: () => void,
}) => {
  const classes = useStyles(bylineChipStyles);
  return <span className={onRemove ? `${classes.chip} ${classes.removable}` : classes.chip}>
    <UsersProfileImage user={user} size={24} className={classes.avatar} />
    {user?.displayName && user.slug
      ? <Link to={userGetProfileUrlFromSlug(user.slug)} className={classes.name}>{user.displayName}</Link>
      : user?.displayName ?? <span className={classes.placeholderName} />}
    {onRemove && <LWTooltip title="Remove co-author">
      <button type="button" className={classes.remove} aria-label={`Remove ${user?.displayName ?? "co-author"}`} onClick={onRemove}>
        &times;
      </button>
    </LWTooltip>}
  </span>;
};

/** A co-author chip, loading the user by id */
const PostFormBylineChip = ({userId, onRemove}: {
  userId: string,
  onRemove?: () => void,
}) => {
  const { data } = useQuery(bylineUserQuery, { variables: { documentId: userId } });
  return <BylineChip user={data?.user?.result} onRemove={onRemove} />;
};

export default PostFormBylineChip;
