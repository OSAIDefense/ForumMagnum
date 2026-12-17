import { useForumType } from '@/components/hooks/useForumType';
import { siteThemeSetting } from '@/lib/instanceSettings';
import { useCurrentUserId } from '../common/withUser';
import { usePrerenderablePathname } from '../next/usePrerenderablePathname';

export const OSAI_RAIL_MIN_WIDTH = 1280;

export function useOsaiNavigation() {
  const { forumType } = useForumType();
  const currentUserId = useCurrentUserId();

  return !!currentUserId && siteThemeSetting.get(forumType) === 'osai';
}

export function useOsaiHomeRail() {
  const pathname = usePrerenderablePathname();
  const osaiNavigation = useOsaiNavigation();
  return pathname === '/' && osaiNavigation;
}
