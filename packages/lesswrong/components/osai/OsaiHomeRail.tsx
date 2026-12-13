import React from 'react';
import TabNavigationMenu from '../common/TabNavigationMenu/TabNavigationMenu';
import HomeSidebar, { HomeTakeAction } from './HomeSidebar';
import { OsaiBrandLink } from './OsaiHeader';
import styles from './osaiHomeRail.module.css';

export default function OsaiHomeRail({ sidebarHidden, moderationSidebar, children }: {
  sidebarHidden: boolean,
  moderationSidebar: React.ReactNode,
  children: React.ReactNode,
}) {
  return <div className={styles.shell} data-sidebar-hidden={sidebarHidden || undefined}>
    {!sidebarHidden && <aside className={styles.rail}>
      {/* Hidden behind the header's own logo until the header scrolls away. */}
      <div className={styles.railBrand}><OsaiBrandLink duplicate /></div>
      <nav aria-label="Forum navigation">
        <TabNavigationMenu />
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
