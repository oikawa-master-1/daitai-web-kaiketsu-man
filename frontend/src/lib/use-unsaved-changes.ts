'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';

export function useUnsavedChanges(dirty: boolean, saveBeforeNavigate?: () => Promise<boolean>) {
  const router = useRouter();
  const navigating = useRef(false);
  useEffect(() => {
    if (!dirty) return;
    const onUnload = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    const onLink = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null;
      if (!link || link.target === '_blank' || link.hasAttribute('download')) return;
      const target = new URL(link.href, window.location.href);
      if (target.origin !== window.location.origin || (target.pathname === window.location.pathname && target.search === window.location.search)) return;
      if (saveBeforeNavigate) {
        event.preventDefault();
        if (navigating.current) return;
        navigating.current = true;
        void (async () => {
          try {
            if (await saveBeforeNavigate()) router.push(target.href);
          } finally { navigating.current = false; }
        })();
        return;
      }
      if (!window.confirm('保存していない変更があります。変更を破棄してページを移動しますか？')) { event.preventDefault(); event.stopPropagation(); }
    };
    window.addEventListener('beforeunload', onUnload);
    document.addEventListener('click', onLink, true);
    return () => { window.removeEventListener('beforeunload', onUnload); document.removeEventListener('click', onLink, true); };
  }, [dirty, router, saveBeforeNavigate]);
}
