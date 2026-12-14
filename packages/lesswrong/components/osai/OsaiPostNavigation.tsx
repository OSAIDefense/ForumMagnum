import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { ArrowUpIcon, ChatBubbleLeftRightIcon } from '@heroicons/react/24/outline';
import type { PostNavigation } from '@/components/layout/SidebarsWrapper';
import { useScrollHighlight } from '@/components/hooks/useScrollHighlight';
import { useNavigate } from '@/lib/routeUtil';
import type { ScrollHighlightLandmark } from '@/lib/scrollUtils';
import { getAnchorY, isRegularClick, jumpToY } from '../posts/TableOfContents/TableOfContentsList';
import TabNavigationMenu from '../common/TabNavigationMenu/TabNavigationMenu';
import styles from './osaiPostNavigation.module.css';

export default function OsaiPostNavigation({ navigation, open, onClose }: {
  navigation: PostNavigation,
  open: boolean,
  onClose: () => void,
}) {
  const navigate = useNavigate();
  const outline = useRef<HTMLOListElement>(null);
  const navigationRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!open) return;
    const wrapper = document.getElementById('wrapper');
    const paper = navigationRef.current?.closest('.Drawer-paper');
    if (!wrapper || !paper) return;
    const viewport = window.visualViewport;

    const updateMask = () => {
      const { bottom, width } = paper.getBoundingClientRect();
      const visibleBottom = viewport ? Math.min(bottom, viewport.offsetTop + viewport.height) : bottom;
      const top = Math.max(0, visibleBottom - wrapper.getBoundingClientRect().top);
      wrapper.style.setProperty('--osai-post-drawer-mask-top', `${top}px`);
      wrapper.style.setProperty('--osai-post-drawer-mask-width', `${width}px`);
    };

    updateMask();
    window.addEventListener('scroll', updateMask, { passive: true });
    window.addEventListener('resize', updateMask);
    viewport?.addEventListener('resize', updateMask);
    viewport?.addEventListener('scroll', updateMask);
    return () => {
      window.removeEventListener('scroll', updateMask);
      window.removeEventListener('resize', updateMask);
      viewport?.removeEventListener('resize', updateMask);
      viewport?.removeEventListener('scroll', updateMask);
      wrapper.style.removeProperty('--osai-post-drawer-mask-top');
      wrapper.style.removeProperty('--osai-post-drawer-mask-width');
    };
  }, [open]);
  const sections = navigation.sections.filter(({ anchor, title, divider, spacer }) =>
    anchor !== 'comments' && title?.trim() && !divider && !spacer
  );
  const landmarks: ScrollHighlightLandmark[] = [
    ...sections.map(({ anchor }): ScrollHighlightLandmark => ({
      landmarkName: anchor, elementId: anchor, position: 'centerOfElement',
    })),
    { landmarkName: 'comments', elementId: 'comments', position: 'topOfElement' },
  ];
  const { landmarkName } = useScrollHighlight(landmarks);
  const inComments = landmarkName === 'comments';
  const position = inComments ? sections.length : sections.findIndex(section => section.anchor === landmarkName) + 1;
  const progress = inComments ? 100 : sections.length ? position / sections.length * 100 : 0;

  useEffect(() => {
    const list = outline.current;
    const active = list?.querySelector('[aria-current="location"]');
    if (!open || !list || !active) return;

    const viewport = list.getBoundingClientRect();
    const row = active.getBoundingClientRect();
    if (row.top < viewport.top || row.bottom > viewport.bottom) {
      list.scrollTop += row.top - viewport.top - (viewport.height - row.height) / 2;
    }
  }, [open, landmarkName]);

  function jump(event: React.MouseEvent<HTMLAnchorElement>, anchor?: string) {
    if (!isRegularClick(event)) return;

    const anchorY = anchor ? getAnchorY(anchor) : null;
    if (anchor && anchorY === null) return;

    event.preventDefault();
    onClose();

    navigate(location => {
      const search = new URLSearchParams(location.search);
      search.delete('commentId');
      return { search: search.toString(), hash: anchor ? `#${anchor}` : '' };
    }, { skipRouter: true });
    jumpToY(anchorY === null ? 0 : anchorY + window.scrollY);
  }

  return <div className={styles.navigation} ref={navigationRef}>
    <div className={styles.context}>
      <div className={styles.eyebrow}>
        <span>This post</span>
        <span className={styles.position}>{inComments ? 'Comments' : position ? `${position} of ${sections.length}` : 'Top'}</span>
      </div>
      <div className={styles.title}>{navigation.title}</div>
      {sections.length > 0 && <div className={styles.track} aria-hidden="true">
        <div className={styles.fill} style={{ width: `${progress}%` }} />
      </div>}
    </div>

    <nav className={styles.jumps} aria-label="Jump within post">
      <ol className={styles.outline} ref={outline}>
        <li className={styles.row} data-passed={position > 0 || inComments}>
          <a className={styles.section} href="#" aria-current={!position && !inComments ? 'location' : undefined} onClick={event => jump(event)}>
            <span className={styles.top} aria-hidden="true"><ArrowUpIcon /></span>
            Top
          </a>
        </li>
        {sections.map(({ anchor, title }, index) => <li className={styles.row} key={anchor} data-passed={inComments || index + 1 < position}>
          <a className={styles.section} href={`#${anchor}`} aria-current={anchor === landmarkName ? 'location' : undefined} onClick={event => jump(event, anchor)}>
            <span className={styles.node} aria-hidden="true" />
            {title}
          </a>
        </li>)}
      </ol>
      <div className={styles.commentsWrap}>
        <a className={styles.comments} href="#comments" aria-current={inComments ? 'location' : undefined} onClick={event => jump(event, 'comments')}>
          <ChatBubbleLeftRightIcon aria-hidden="true" />
          Comments
          {navigation.commentCount !== null && <span className={styles.count}>{navigation.commentCount}</span>}
        </a>
      </div>
    </nav>

    <nav className={styles.forum} aria-label="Forum navigation">
      <div className={styles.eyebrow}>Forum</div>
      <TabNavigationMenu onClickSection={onClose} osaiStyle />
    </nav>
  </div>;
}
