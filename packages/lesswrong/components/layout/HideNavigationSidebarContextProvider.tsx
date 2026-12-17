import React, { createContext, useMemo, useState } from 'react';
import { useCurrentUser } from '../common/withUser';

interface HideNavigationSidebarContextType {
  hideNavigationSidebar: boolean
  navigationSidebarCovered: boolean
  setNavigationSidebarCovered: (covered: boolean) => void
  setHideNavigationSidebar: (v: boolean) => void
}
export const HideNavigationSidebarContext = createContext<HideNavigationSidebarContextType|null>(null);
export const HideNavigationSidebarContextProvider = ({children}: {
  children: React.ReactNode
}) => {
  const currentUser = useCurrentUser();
  const hideNavigationSidebarDefault = currentUser ? !!(currentUser?.hideNavigationSidebar) : false
  const [hideNavigationSidebar,setHideNavigationSidebar] = useState(hideNavigationSidebarDefault);
  const [navigationSidebarCovered, setNavigationSidebarCovered] = useState(false);
  const context: HideNavigationSidebarContextType = useMemo(
    () => ({hideNavigationSidebar, setHideNavigationSidebar, navigationSidebarCovered, setNavigationSidebarCovered}),
    [hideNavigationSidebar, navigationSidebarCovered]
  );

  return <HideNavigationSidebarContext value={context}>
    {children}
  </HideNavigationSidebarContext>
}
