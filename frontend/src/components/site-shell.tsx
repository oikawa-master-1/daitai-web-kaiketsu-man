'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { TOOLS } from '@/lib/site-data';
import { SITE_NAME } from '@/lib/site-config';
import { completeSidebarToolOrder, restoreSidebarToolOrder } from '@/lib/sidebar-tool-order';
import { Icon } from '@/components/icons';
import { ContentNavigation } from '@/components/content-navigation';

const SIDEBAR_STORAGE_KEY = 'web-kaiketsu.sidebar-open';
const TOOL_ORDER_STORAGE_KEY = 'web-kaiketsu.sidebar-tool-order';
const DEFAULT_TOOL_ORDER = completeSidebarToolOrder(
  [
    'memo', 'markdown-editor', 'calendar', 'expense', 'work-quest', 'text-format', 'json-format',
    'password-generator', 'file-diff', 'base64', 'uuid-generator', 'jwt-decode',
    'sql-format', 'yaml-format', 'study-vault', 'roulette', 'lunch-court', 'ascii-art',
  ],
  TOOLS.map((tool) => tool.slug),
);
const TOOLS_BY_SLUG = new Map(TOOLS.map((tool) => [tool.slug, tool] as const));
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
  const [toolOrder, setToolOrder] = useState(DEFAULT_TOOL_ORDER);
  const [reordering, setReordering] = useState(false);
  const [draggedTool, setDraggedTool] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const [orderMessage, setOrderMessage] = useState('');
  const sidebarRef = useRef<HTMLElement>(null);
  const mobileButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    try { setExpanded(window.localStorage.getItem(SIDEBAR_STORAGE_KEY) !== 'false'); } catch { /* 初期値の展開状態で利用できます。 */ }
    try {
      setToolOrder(restoreSidebarToolOrder(window.localStorage.getItem(TOOL_ORDER_STORAGE_KEY), DEFAULT_TOOL_ORDER));
    } catch { /* 初期順で利用できます。 */ }
    const media = window.matchMedia('(max-width: 767px)');
    const sync = () => { setIsMobile(media.matches); if (!media.matches) setMobileOpen(false); };
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);

  useEffect(() => { setMobileOpen(false); setReordering(false); }, [pathname]);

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
    setReordering(false);
    try { window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next)); } catch { /* 保存失敗時も開閉状態は画面に反映します。 */ }
  };
  const onNavigate = () => setMobileOpen(false);
  const changeMascot = () => {
    const choice = Math.floor(Math.random() * (MASCOT_POSES.length - 1));
    setMascotIndex(current => choice >= current ? choice + 1 : choice);
  };
  const isCurrent = (href: string) => pathname.replace(/\/$/, '') === href.replace(/\/$/, '');
  const drawerOpen = isMobile && mobileOpen;
  const editingOrder = reordering && (isMobile || expanded);

  const clearDrag = () => {
    setDraggedTool(null);
    setDropTarget(null);
  };
  const moveTool = (from: number, to: number) => {
    if (from < 0 || to < 0 || to >= toolOrder.length || from === to) return;
    const next = [...toolOrder];
    const [slug] = next.splice(from, 1);
    next.splice(to, 0, slug);
    setToolOrder(next);
    const message = `${TOOLS_BY_SLUG.get(slug)?.name}を${to + 1}番目に移動しました。`;
    try {
      window.localStorage.setItem(TOOL_ORDER_STORAGE_KEY, JSON.stringify(next));
      setOrderMessage(message);
    } catch {
      setOrderMessage(`${message}このブラウザには保存できませんでした。`);
    }
  };
  const resetToolOrder = () => {
    setToolOrder(DEFAULT_TOOL_ORDER);
    try {
      window.localStorage.removeItem(TOOL_ORDER_STORAGE_KEY);
      setOrderMessage('初期順に戻しました。');
    } catch {
      setOrderMessage('初期順に戻しましたが、ブラウザの保存設定を更新できませんでした。');
    }
  };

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
            <div className="sidebar-list-heading">
              <Link className={`sidebar-link sidebar-home ${isCurrent('/') ? 'is-current' : ''}`} href="/" aria-current={isCurrent('/') ? 'page' : undefined} title="ホーム" onClick={onNavigate}><Icon name="home" size={25} /><span className="sidebar-link-label">ホーム</span></Link>
              <button
                type="button"
                className="sidebar-order-button"
                aria-expanded={editingOrder}
                aria-controls="sidebar-order-controls"
                onClick={() => { clearDrag(); setOrderMessage(''); setReordering(!editingOrder); }}
              >{editingOrder ? '完了' : '並び替え'}</button>
            </div>
            <div id="sidebar-order-controls" className="sidebar-order-controls" hidden={!editingOrder}>
              <p>ドラッグまたは↑↓で順番を変更できます。</p>
              <button type="button" className="sidebar-order-button" onClick={resetToolOrder}>初期順に戻す</button>
            </div>
            <p className="sr-only" role="status">{editingOrder && orderMessage}</p>
            <ul className="sidebar-tools" role="list" aria-label="機能">
              {toolOrder.map((slug, index) => {
                const tool = TOOLS_BY_SLUG.get(slug)!;
                const href = `/tools/${slug}/`;
                const current = isCurrent(href);
                const label = `${tool.name}${tool.status === 'coming-soon' ? '（準備中）' : ''}`;
                if (!editingOrder) {
                  return <li key={slug}><Link className={`sidebar-link ${current ? 'is-current' : ''}`} href={href} aria-current={current ? 'page' : undefined} title={label} aria-label={label} onClick={onNavigate}><Icon name={tool.icon} size={25} /><span className="sidebar-link-label">{tool.name}</span></Link></li>;
                }
                return (
                  <li
                    key={slug}
                    className="sidebar-sort-row"
                    data-dragging={draggedTool === slug || undefined}
                    data-drop-edge={draggedTool && dropTarget === slug ? (toolOrder.indexOf(draggedTool) < index ? 'after' : 'before') : undefined}
                    onDragOver={(event) => {
                      if (!draggedTool || draggedTool === slug) return;
                      event.preventDefault();
                      event.dataTransfer.dropEffect = 'move';
                      setDropTarget(slug);
                    }}
                    onDragLeave={(event) => {
                      if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return;
                      setDropTarget((target) => target === slug ? null : target);
                    }}
                    onDrop={(event) => {
                      if (!draggedTool) return;
                      event.preventDefault();
                      moveTool(toolOrder.indexOf(draggedTool), index);
                      clearDrag();
                    }}
                  >
                    <div
                      className="sidebar-sort-tool"
                      draggable
                      title={label}
                      onDragStart={(event) => {
                        event.dataTransfer.effectAllowed = 'move';
                        event.dataTransfer.setData('text/plain', slug);
                        setDraggedTool(slug);
                      }}
                      onDragEnd={clearDrag}
                    ><Icon name={tool.icon} size={25} /><span>{label}</span></div>
                    <button type="button" className="sidebar-order-button" aria-label={`${tool.name}を上へ`} aria-disabled={index === 0} onClick={() => moveTool(index, index - 1)}>↑</button>
                    <button type="button" className="sidebar-order-button" aria-label={`${tool.name}を下へ`} aria-disabled={index === toolOrder.length - 1} onClick={() => moveTool(index, index + 1)}>↓</button>
                  </li>
                );
              })}
            </ul>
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
