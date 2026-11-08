'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CATEGORIES, TOOLS } from '@/lib/site-data';
import { SITE_NAME } from '@/lib/site-config';
import { Icon } from '@/components/icons';
import { ContentNavigation } from '@/components/content-navigation';

const SIDEBAR_STORAGE_KEY = 'web-kaiketsu.sidebar-open';
const MASCOT_POSES = [
  '01-default', '02-laptop', '03-thumbs-up', '04-repair', '05-checklist',
  '06-coding', '07-swimming', '08-diving', '09-thinking', '10-idea',
  '11-celebrating', '12-floating', '13-searching', '14-building', '15-hero',
];

export function SiteShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() || '/';
  const [expanded, setExpanded] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mascotIndex, setMascotIndex] = useState(0);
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
  const changeMascot = () => {
    const choice = Math.floor(Math.random() * (MASCOT_POSES.length - 1));
    setMascotIndex(current => choice >= current ? choice + 1 : choice);
  };
  const isCurrent = (href: string) => pathname.replace(/\/$/, '') === href.replace(/\/$/, '');
  const drawerOpen = isMobile && mobileOpen;

  return (
    <>
      <a className="skip-link" href="#main-content">本文へスキップ</a>
      <header className="site-header" inert={drawerOpen}>
        <button ref={mobileButtonRef} className="mobile-menu-button icon-button" type="button" aria-label="ツール一覧を開く" aria-expanded={mobileOpen} aria-controls="tool-sidebar" onClick={() => setMobileOpen(true)}><Icon name="menu" /></button>
        <div className="header-brand">
          <Link className="site-brand" href="/" onClick={onNavigate}><Icon name="briefcase" size={33} /><span>だいたいWebで解決するマン</span></Link>
          <button className="brand-mascot" type="button" aria-label="←クリックしてみてね！ ダイブマンのポーズを変える" title="ダイブマンのポーズを変える" onClick={changeMascot}>
            <span className="brand-mascot-picture">
              <Image src={`/mascot/daibuman-${MASCOT_POSES[mascotIndex]}.png`} alt="" fill sizes="(max-width: 767px) 35px, (max-width: 880px) 38px, 48px" loading="eager" />
            </span>
            <span className="brand-mascot-hint">←クリックしてみてね！</span>
          </button>
        </div>
      </header>

      <div className={`app-frame ${expanded ? 'sidebar-expanded' : 'sidebar-collapsed'}`}>
        {drawerOpen && <div className="drawer-backdrop" aria-hidden="true" onClick={() => setMobileOpen(false)} />}
        <aside ref={sidebarRef} id="tool-sidebar" className={`tool-sidebar ${drawerOpen ? 'drawer-open' : ''}`} role={isMobile ? 'dialog' : undefined} aria-modal={drawerOpen ? true : undefined} aria-label="機能一覧" aria-hidden={isMobile && !mobileOpen ? true : undefined} inert={isMobile && !mobileOpen}>
          <div className="sidebar-heading">
            <span className="sidebar-expanded-label">機能一覧</span>
            <button type="button" className="desktop-sidebar-toggle" aria-controls="sidebar-navigation" aria-expanded={expanded} onClick={toggleDesktop} title={expanded ? 'ツール一覧を折りたたむ' : 'ツール一覧を開く'}><Icon name={expanded ? 'chevrons-left' : 'chevrons-right'} size={20} /><span>{expanded ? '折りたたむ' : 'ツール一覧'}</span></button>
            <button type="button" className="mobile-sidebar-close icon-button" onClick={() => setMobileOpen(false)} aria-label="ツール一覧を閉じる"><Icon name="close" /></button>
          </div>
          <Link className={`sidebar-link sidebar-directory ${isCurrent('/tools/') ? 'is-current' : ''}`} href="/tools/" aria-current={isCurrent('/tools/') ? 'page' : undefined} title="すべてのツールを見る" aria-label="すべてのツールを見る" onClick={onNavigate}>
            <Icon name="grid" size={24} /><span className="sidebar-link-label">すべてのツールを見る</span>
          </Link>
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
        </aside>

        <div className="page-column" inert={drawerOpen}>
          <main id="main-content" className="site-main" tabIndex={-1}><ContentNavigation />{children}</main>
          <footer className="site-footer">
            <nav aria-label="フッターメニュー">
              <div>
                <h2>サイト案内</h2>
                <ul>
                  <li><Link href="/">ホーム</Link></li>
                  <li><Link href="/about/">このサイトについて</Link></li>
                  <li><Link href="/technical-notes/">技術ノート</Link></li>
                </ul>
              </div>
              <div>
                <h2>法的情報</h2>
                <ul>
                  <li><Link href="/privacy/">プライバシーポリシー</Link></li>
                  <li><Link href="/terms/">利用規約</Link></li>
                </ul>
              </div>
              <div>
                <h2>サポート</h2>
                <ul>
                  <li><Link href="/contact/">お問い合わせ</Link></li>
                </ul>
              </div>
            </nav>
            <small className="footer-copyright">© 2026 {SITE_NAME}</small>
          </footer>
        </div>
      </div>
    </>
  );
}
