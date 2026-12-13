import React from 'react';
import { useQuery } from "@/lib/crud/useQuery";
import { gql } from "@/lib/generated/gql-codegen";
import { Chip } from '@/components/widgets/Chip';
import Loading from "../vulcan-core/Loading";
import UsersProfileImage from "../users/UsersProfileImage";
import { defineStyles } from '@/components/hooks/defineStyles';
import { useStyles } from '@/components/hooks/useStyles';

const UsersProfileQuery = gql(`
  query SingleUsersItem($documentId: String) {
    user(input: { selector: { documentId: $documentId } }) {
      result {
        ...UsersProfile
      }
    }
  }
`);

const styles = defineStyles('SingleUsersItem', (theme: ThemeType) => ({
  chip: {
    marginLeft: 4,
    marginRight: 4,
    marginBottom: 4,
    maxWidth: '100%',
    height: 'auto',
    backgroundColor: theme.palette.greyAlpha(.05),
    '& .Chip-label': {
      whiteSpace: 'normal',
      overflowWrap: 'anywhere',
      paddingTop: 3,
      paddingBottom: 3,
      paddingLeft: 4,
      gap: 6,
      fontWeight: 600,
    },
  },
  avatar: {
    flexShrink: 0,
  },
  wrapper: {
    display: 'flex',
    flexWrap: 'wrap',
  },
}), { stylePriority: 1 });

const SingleUsersItem = ({userId, removeItem}: {
  userId: string,
  removeItem: (id: string) => void,
}) => {
  const classes = useStyles(styles);
  const { loading, data } = useQuery(UsersProfileQuery, {
    variables: { documentId: userId },
  });
  const document = data?.user?.result;

  if (document && !loading) {
    return <span className="search-results-users-item users-item">
      <Chip
        onDelete={() => removeItem(document._id)}
        className={classes.chip}
        label={<>
          <UsersProfileImage user={document} size={22} className={classes.avatar} />
          {document.displayName}
        </>}
      />
    </span>
  } else {
    return <Loading />
  }
};

export default SingleUsersItem;


