import { ARTICLES, TOOLS } from './site-data.ts';

// Only public routes are measurable. Never derive titles from a user's input.
const pageTitles = new Map<string, string>([
  ['/', 'だいたいWebで解決するマン'],
  ['/tools/', 'ツール一覧'], ['/about/', 'このサイトについて'],
  ['/technical-notes/', '技術ノート'], ['/notices/', 'お知らせ'],
  ['/privacy/', 'プライバシーポリシー'], ['/terms/', 'ご利用にあたって'],
  ['/contact/', 'お問い合わせ'],
  ['/self-research/', '自己研究'], ['/self-research/career/', '職務経歴管理'],
  ...TOOLS.map(tool => [`/tools/${tool.slug}/`, tool.name] as [string, string]),
  ...ARTICLES.map(article => [`/articles/${article.slug}/`, article.title] as [string, string]),
]);

export function canMeasure(id: string | undefined, siteUrl: string | undefined, origin: string, production: boolean): boolean {
  if (!production || !/^G-[A-Z0-9]+$/.test(id ?? '') || !siteUrl) return false;
  try {
    const site = new URL(siteUrl);
    return site.protocol === 'https:' && site.origin === origin &&
      !['localhost', '127.0.0.1', '[::1]'].includes(site.hostname);
  } catch { return false; }
}

export function analyticsPage(path: string, origin: string) {
  const pathname = path.split(/[?#]/, 1)[0];
  const title = pageTitles.get(pathname);
  if (!title) return undefined;
  return { page_location: `${origin}${pathname}`, page_path: pathname, page_title: title };
}

// External referrers retain only their origin, not searches, IDs, or credentials.
export function analyticsReferrer(raw: string): string {
  try { const url = new URL(raw); return /^https?:$/.test(url.protocol) ? url.origin + '/' : ''; }
  catch { return ''; }
}
