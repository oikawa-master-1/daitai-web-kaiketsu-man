import type { CSSProperties, ReactNode } from 'react';
import type { IconName } from '@/lib/site-data';

const paths: Record<IconName, ReactNode> = {
  briefcase: <><rect x="3" y="7" width="26" height="21" rx="2"/><path d="M11 7V4h10v3M3 14h26M13 13v5h6v-5"/></>,
  home: <><path d="m3 14 13-11 13 11M7 12v16h7v-8h5v8h7V12"/></>,
  memo: <><rect x="6" y="3" width="21" height="26" rx="3"/><path d="M11 9h11M11 14h11M11 19h7M21 29v-6h6"/></>,
  calendar: <><rect x="3" y="6" width="26" height="23" rx="3"/><path d="M3 13h26M10 3v7M22 3v7M9 18h1M15 18h1M21 18h1M9 23h1M15 23h1M21 23h1"/></>,
  expense: <><ellipse cx="21" cy="7" rx="8" ry="4"/><path d="M13 7v6c0 2.2 3.6 4 8 4s8-1.8 8-4V7M13 13v5c0 2.2 3.6 4 8 4s8-1.8 8-4v-5"/><ellipse cx="10" cy="20" rx="8" ry="4"/><path d="M2 20v6c0 2.2 3.6 4 8 4s8-1.8 8-4v-6M18 26c5.4.7 11-.9 11-3v-5"/></>,
  text: <><path d="M3 6h17M11.5 6v23M7 29h9M3 6v5M20 6v5M22 16h8M22 22h8M22 28h8"/></>,
  json: <><path d="M12 3H9C6 3 6 6 6 9v3c0 3-1 4-4 4 3 0 4 1 4 4v3c0 3 0 6 3 6h3M20 3h3c3 0 3 3 3 6v3c0 3 1 4 4 4-3 0-4 1-4 4v3c0 3 0 6-3 6h-3"/></>,
  book: <><path d="M16 7C11 3 6 3 2 5v23c4-2 9-2 14 2 5-4 10-4 14-2V5c-4-2-9-2-14 2ZM16 7v23"/></>,
  'markdown-editor': <><path d="M5 3h15l7 7v19H5zM20 3v8h7M9 22v-7l4 4 4-4v7m3-5h4m-2-2v7m-2-2 2 2 2-2"/></>,
  search: <><circle cx="13" cy="13" r="9"/><path d="m20 20 9 9"/></>,
  menu: <path d="M4 8h24M4 16h24M4 24h24"/>,
  close: <path d="m7 7 18 18M25 7 7 25"/>,
  expand: <path d="M12 5H5v7m15-7h7v7M5 20v7h7m15-7v7h-7"/>,
  shrink: <path d="M5 12h7V5m15 7h-7V5M5 20h7v7m15-7h-7v7"/>,
  'chevrons-left': <path d="m17 7-9 9 9 9M26 7l-9 9 9 9"/>,
  'chevrons-right': <path d="m6 7 9 9-9 9M15 7l9 9-9 9"/>,
  'arrow-right': <path d="M4 16h24M20 8l8 8-8 8"/>,
  grid: <><rect x="4" y="4" width="9" height="9" rx="1"/><rect x="19" y="4" width="9" height="9" rx="1"/><rect x="4" y="19" width="9" height="9" rx="1"/><rect x="19" y="19" width="9" height="9" rx="1"/></>,
  roulette: <><circle cx="16" cy="17" r="12"/><path d="M16 17l10.4 6M16 17l-10.4 6M16 17V5m-3-3 3 5 3-5"/></>,
  info: <><circle cx="16" cy="16" r="13"/><path d="M16 14v9M16 9h.01"/></>,
  check: <path d="m5 16 7 7L27 8"/>,
  code: <><path d="m10 7-8 9 8 9M22 7l8 9-8 9M19 3l-6 26"/></>,
  'ascii-art': <><rect x="3" y="4" width="26" height="24" rx="2"/><path d="m7 22 5-12 5 12m-8-4h6m5-7h4m-4 5h4m-4 5h4"/></>,
  password: <><circle cx="10" cy="11" r="6"/><path d="m14.5 15.5 12 12m-4-4 3-3m-7-1 3-3"/></>,
  'file-diff': <><rect x="3" y="6" width="11" height="20" rx="2"/><rect x="18" y="6" width="11" height="20" rx="2"/><path d="M6.5 16h4m11 0h4m-2-2v4"/></>,
  base64: <><path d="M4 10h23m-5-5 5 5-5 5M28 22H5m5-5-5 5 5 5M5 5h.1m21.8 22h.1"/></>,
  uuid: <><path d="M4 7h16l8 9-8 9H4zM10 12l-2 8m7-8-2 8m-5-5h8m-9 3h8"/><circle cx="21" cy="16" r="1"/></>,
  jwt: <><path d="M16 3 27 7v8c0 6-4.5 10.5-11 14C9.5 25.5 5 21 5 15V7zM10.5 13h11m-11 4h11m-9 4h7"/></>,
  sql: <><ellipse cx="16" cy="7" rx="11" ry="4"/><path d="M5 7v17c0 2.2 5 4 11 4s11-1.8 11-4V7M5 15c0 2.2 5 4 11 4s11-1.8 11-4"/></>,
  yaml: <><path d="M5 5v22h5m-5-12h5M14 7h13m-13 8h13m-13 12h13"/><circle cx="5" cy="5" r="2"/></>,
  'lunch-court': <path d="M5 27h15M16 14l12 12M6 13l9-9 6 6-9 9zM8 11l6 6m-1-11 6 6"/>,
  'work-quest': <><rect x="6" y="5" width="20" height="24" rx="2"/><rect x="11" y="3" width="10" height="5" rx="1"/><path d="m10 14 2 2 3-3m3 2h4m-12 7 2 2 3-3m3 2h4"/></>,
};

export function Icon({ name, size = 24, className, style }: { name: IconName; size?: number; className?: string; style?: CSSProperties }) {
  return <svg width={size} height={size} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" className={className} style={style}>{paths[name] ?? paths.grid}</svg>;
}
