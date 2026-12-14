import React, { useLayoutEffect, useRef } from 'react';

// Mounted inside Drawer’s lazy portal so the paper is available on first open.
export default function OsaiDrawerMask({open}: {open: boolean}) {
  const maskRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    if (!open) return;
    const wrapper = document.getElementById('wrapper');
    const paper = maskRef.current?.closest('.Drawer-paper');
    if (!wrapper || !paper) return;
    const viewport = window.visualViewport;

    const updateMask = () => {
      const { bottom, width } = paper.getBoundingClientRect();
      const visibleBottom = viewport ? Math.min(bottom, viewport.offsetTop + viewport.height) : bottom;
      const top = Math.max(0, visibleBottom - wrapper.getBoundingClientRect().top);
      wrapper.style.setProperty('--osai-drawer-mask-top', `${top}px`);
      wrapper.style.setProperty('--osai-drawer-mask-width', `${width}px`);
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
      wrapper.style.removeProperty('--osai-drawer-mask-top');
      wrapper.style.removeProperty('--osai-drawer-mask-width');
    };
  }, [open]);

  return <span ref={maskRef} hidden />;
}
