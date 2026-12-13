import { use, useCallback } from 'react';
import { gql } from '@/lib/generated/gql-codegen';
import { useMutationNoCache } from '@/lib/crud/useMutationNoCache';
import { useCurrentUserId } from '../common/withUser';
import { HideNavigationSidebarContext } from './HideNavigationSidebarContextProvider';

const UsersCurrentUpdateMutation = gql(`
  mutation updateUserLayout($selector: SelectorInput!, $data: UpdateUserDataInput!) {
    updateUser(selector: $selector, data: $data) {
      data {
        ...UsersCurrent
      }
    }
  }
`);

/** Shows or hides the left navigation sidebar, and saves the choice for a signed-in user. */
export const useToggleNavigationSidebar = () => {
  const currentUserId = useCurrentUserId();
  const { hideNavigationSidebar, setHideNavigationSidebar } = use(HideNavigationSidebarContext)!;
  const [updateUserNoCache] = useMutationNoCache(UsersCurrentUpdateMutation);
  return useCallback(() => {
    if (currentUserId) {
      void updateUserNoCache({
        variables: {
          selector: { _id: currentUserId },
          data: {
            hideNavigationSidebar: !hideNavigationSidebar
          }
        }
      })
    }
    setHideNavigationSidebar(!hideNavigationSidebar);
  }, [updateUserNoCache, currentUserId, setHideNavigationSidebar, hideNavigationSidebar]);
};
