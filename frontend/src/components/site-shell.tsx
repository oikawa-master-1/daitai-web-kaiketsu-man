'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CATEGORIES, TOOLS } from '@/lib/site-data';
import { Icon } from '@/components/icons';
import { ContentNavigation } from '@/components/content-navigation';

const SIDEBAR_STORAGE_KEY = 'web-kaiketsu.sidebar-open';

export function SiteShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() || '/';
  const [expanded, setExpanded] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const sidebarRef = useRef<HTMLElement>(null);
  const mobileButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    try { setExpanded(window.localStorage.getItem(SIDEBAR_STORAGE_KEY) !== 'false'); } catch { /* 初期値の展開状態で利用できます。 */ }
    const media = window.matchMedia('(max-width: 767px)');
    const sync = () => { setIsMobile(media.matches); if (!media.matches) setMobileOpen(false); };
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);

  useEffect(() => { setMobileOpen(false); }, [pathname]);

  useEffect(() => {
    if (!isMobile || !mobileOpen) return;
    const sidebar = sidebarRef.current;
    if (!sidebar) return;
    const previousFocus = mobileButtonRef.current ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusables = () => Array.from(sidebar.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex="0"]')).filter((element) => element.getClientRects().length > 0 && window.getComputedStyle(element).visibility !== 'hidden');
    const focusDrawer = () => {
      if (!sidebar.contains(document.activeElement)) focusables()[0]?.focus({ preventScroll: true });
    };
    const onTransitionEnd = (event: TransitionEvent) => {
      if (event.target === sidebar && event.propertyName === 'transform') focusDrawer();
    };
    sidebar.addEventListener('transitionend', onTransitionEnd);
    let secondFrame = 0;
    const firstFrame = window.requestAnimationFrame(() => {
      secondFrame = window.requestAnimationFrame(focusDrawer);
    });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); setMobileOpen(false); return; }
      if (event.key !== 'Tab') return;
      const items = focusables();
      const first = items[0]; const last = items[items.length - 1];
      if (!first || !last) { event.preventDefault(); return; }
      const outside = !sidebar.contains(document.activeElement);
      if (event.shiftKey && (document.activeElement === first || outside)) { event.preventDefault(); last.focus({ preventScroll: true }); }
      else if (!event.shiftKey && (document.activeElement === last || outside)) { event.preventDefault(); first.focus({ preventScroll: true }); }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(firstFrame);
      window.cancelAnimationFrame(secondFrame);
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
      sidebar.removeEventListener('transitionend', onTransitionEnd);
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, [isMobile, mobileOpen]);

  const toggleDesktop = () => {
    const next = !expanded;
    setExpanded(next);
    try { window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next)); } catch { /* 保存失敗時も開閉状態は画面に反映します。 */ }
  };
  const onNavigate = () => setMobileOpen(false);
  const isCurrent = (href: string) => pathname.replace(/\/$/, '') === href.replace(/\/$/, '');
  const drawerOpen = isMobile && mobileOpen;

  return (
    <>
      <a className="skip-link" href="#main-content">本文へスキップ</a>
      <header className="site-header" inert={drawerOpen}>
        <button ref={mobileButtonRef} className="mobile-menu-button icon-button" type="button" aria-label="ツール一覧を開く" aria-expanded={mobileOpen} aria-controls="tool-sidebar" onClick={() => setMobileOpen(true)}><Icon name="menu" /></button>
        <Link className="site-brand" href="/" onClick={onNavigate}><Icon name="briefcase" size={33} /><span>だいたいWebで解決するマン</span><span className="brand-mascot" aria-hidden="true" title="ダイブマン"><Image src="/mascot/daibuman.webp" alt="" width={175} height={192} loading="eager" /></span></Link>
        <nav className="header-nav" aria-label="サイト内メニュー">
          <Link href="/">ホーム</Link>
          <Link href="/#articles">使い方・記事</Link>
          <Link href="/about/" aria-current={isCurrent('/about/') ? 'page' : undefined}>このサイトについて</Link>
        </nav>
      </header>

      <div className={`app-frame ${expanded ? 'sidebar-expanded' : 'sidebar-collapsed'}`}>
        {drawerOpen && <div className="drawer-backdrop" aria-hidden="true" onClick={() => setMobileOpen(false)} />}
        <aside ref={sidebarRef} id="tool-sidebar" className={`tool-sidebar ${drawerOpen ? 'drawer-open' : ''}`} role={isMobile ? 'dialog' : undefined} aria-modal={drawerOpen ? true : undefined} aria-label="機能一覧" aria-hidden={isMobile && !mobileOpen ? true : undefined} inert={isMobile && !mobileOpen}>
          <div className="sidebar-heading">
            <span className="sidebar-expanded-label">機能一覧</span>
            <button type="button" className="desktop-sidebar-toggle" aria-controls="sidebar-navigation" aria-expanded={expanded} onClick={toggleDesktop} title={expanded ? 'ツール一覧を折りたたむ' : 'ツール一覧を開く'}><Icon name={expanded ? 'chevrons-left' : 'grid'} size={20} /><span>{expanded ? '折りたたむ' : 'ツール一覧'}</span></button>
            <button type="button" className="mobile-sidebar-close icon-button" onClick={() => setMobileOpen(false)} aria-label="ツール一覧を閉じる"><Icon name="close" /></button>
          </div>
          <nav id="sidebar-navigation" className="sidebar-navigation" aria-label="ツール一覧">
            <Link className={`sidebar-link sidebar-home ${isCurrent('/') ? 'is-current' : ''}`} href="/" aria-current={isCurrent('/') ? 'page' : undefined} title="ホーム" onClick={onNavigate}><Icon name="home" size={25} /><span className="sidebar-link-label">ホーム</span></Link>
            {CATEGORIES.filter((category) => category.id !== 'all').map((category) => {
              const tools = TOOLS.filter((tool) => tool.category === category.id);
              if (!tools.length) return null;
              return <div className="sidebar-group" key={category.id}>
                <p className="sidebar-group-title">{category.label}</p>
                <ul>{tools.map((tool) => {
                  const href = `/tools/${tool.slug}/`;
                  const current = isCurrent(href);
                  return <li key={tool.slug}><Link className={`sidebar-link ${current ? 'is-current' : ''}`} href={href} aria-current={current ? 'page' : undefined} title={`${tool.name}${tool.status === 'coming-soon' ? '（準備中）' : ''}`} onClick={onNavigate}><Icon name={tool.icon} size={25} /><span className="sidebar-link-label">{tool.name}</span></Link></li>;
                })}</ul>
              </div>;
            })}
          </nav>
          <Link className={`sidebar-about sidebar-link ${isCurrent('/about/') ? 'is-current' : ''}`} href="/about/" title="このサイトについて" aria-current={isCurrent('/about/') ? 'page' : undefined} onClick={onNavigate}><Icon name="info" size={23} /><span className="sidebar-link-label">このサイトについて</span></Link>
        </aside>

        <div className="page-column" inert={drawerOpen}>
          <main id="main-content" className="site-main" tabIndex={-1}><ContentNavigation />{children}</main>
          <footer className="site-footer">
            <Link className="footer-brand" href="/"><Icon name="briefcase" size={28} /><span>だいたいWebで解決するマン</span></Link>
            <nav aria-label="サイトの情報"><Link href="/terms/">利用規約</Link><Link href="/privacy/">プライバシーポリシー</Link><Link href="/contact/">お問い合わせ</Link></nav>
          </footer>
        </div>
      </div>
    </>
  );
}
