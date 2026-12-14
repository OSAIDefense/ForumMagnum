import React, { useId, useLayoutEffect, useRef } from 'react';
import { Link } from '@/lib/reactRouterWrapper';
import ClearIcon from '@/lib/vendor/@material-ui/icons/src/Clear';
import { PopperPortalProvider } from '../common/LWPopper';
import ForumIcon from '../common/ForumIcon';
import styles from './osaiNotificationsDrawer.module.css';

export default function OsaiNotificationsDrawer({categories, selectedCategory, onSelectCategory, onClose, children}: {
  categories: Array<{ label: string, icon: () => React.ReactNode }>
  selectedCategory: number
  onSelectCategory: (index: number) => void
  onClose: () => void
  children: React.ReactNode
}) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressedBackdrop = useRef(false);

  useLayoutEffect(() => {
    const dialog = dialogRef.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return <dialog
    ref={dialogRef}
    className={styles.drawer}
    aria-labelledby={titleId}
    onCancel={(event) => {
      event.preventDefault();
      onClose();
    }}
    onPointerDown={(event) => {
      pressedBackdrop.current = event.target === event.currentTarget;
    }}
    onClick={(event) => {
      if (pressedBackdrop.current && event.target === event.currentTarget) onClose();
    }}
  >
    <div className={styles.panel}>
      <PopperPortalProvider>
        <div className={styles.heading}>
          <h2 id={titleId}>Notifications</h2>
          <Link className={styles.action} to="/account?tab=settings-notifications"
            aria-label="Notification settings" onClick={onClose}>
            <ForumIcon icon="Settings" />
          </Link>
          <button type="button" className={styles.action} autoFocus aria-label="Close notifications" onClick={onClose}>
            <ClearIcon />
          </button>
        </div>
        <div className={styles.filters} role="group" aria-label="Notification filters">
          {categories.map(({label, icon}, index) =>
            <button type="button" key={label} aria-pressed={selectedCategory === index}
              onClick={() => onSelectCategory(index)}>
              <span className={styles.filterIcon}>{icon()}</span>
              {label}
            </button>
          )}
        </div>
        <div className={styles.feed}>{children}</div>
      </PopperPortalProvider>
    </div>
  </dialog>;
}
