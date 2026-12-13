import React from 'react';
import TabNavigationMenu from '../common/TabNavigationMenu/TabNavigationMenu';
import ForumIcon from '../common/ForumIcon';
import { useToggleNavigationSidebar } from '../layout/useToggleNavigationSidebar';
import HomeSidebar, { HomeTakeAction } from './HomeSidebar';
import { OsaiBrandLink } from './OsaiHeader';
import styles from './osaiHomeRail.module.css';

export default function OsaiHomeRail({ sidebarHidden, moderationSidebar, children }: {
  sidebarHidden: boolean,
  moderationSidebar: React.ReactNode,
  children: React.ReactNode,
}) {
  const toggleNavigationSidebar = useToggleNavigationSidebar();
  return <div className={styles.shell} data-sidebar-hidden={sidebarHidden || undefined}>
    {!sidebarHidden && <aside className={styles.rail}>
      {/* The rail's own top: the header bar starts to its right and scrolls away alone. */}
      <div className={styles.railTop}>
        <button type="button" className={styles.railMenuButton} aria-label="Hide navigation" onClick={toggleNavigationSidebar}>
          <ForumIcon icon="Menu" />
        </button>
        <OsaiBrandLink />
      </div>
      <nav aria-label="Forum navigation">
        <TabNavigationMenu osaiStyle />
      </nav>
      <HomeTakeAction />
    </aside>}
    <div className={styles.content}>
      <div className={styles.feed}>{children}</div>
      <aside className={styles.sidebar}>
        {sidebarHidden && <div className={styles.bills}><HomeTakeAction /></div>}
        <div className={styles.bills}><HomeSidebar billsOnly /></div>
        {moderationSidebar}
      </aside>
    </div>
  </div>;
}
