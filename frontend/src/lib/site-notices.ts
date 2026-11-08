export type SiteNotice = {
  date: string;
  title: string;
  href: string;
};

// 新しいお知らせを先頭に追加する。
export const SITE_NOTICES: readonly SiteNotice[] = [
  { date: '2026-11-05', title: 'トップで最近のメモ・予定・支出を確認できるようにしました', href: '/#workspace' },
  { date: '2026-11-05', title: 'メモの10分ごとの自動保存に対応しました', href: '/tools/memo/#tool-guide-title' },
  { date: '2026-11-05', title: 'メモのグループ表示と並び替えを改善しました', href: '/tools/memo/' },
  { date: '2026-11-04', title: '支出管理・学習ノート・テキスト整形・JSON整形を追加しました', href: '/about/' },
  { date: '2026-11-04', title: 'メモとカレンダーを追加しました', href: '/tools/calendar/' },
  { date: '2026-11-03', title: '公開に向けて、サイトを準備しています', href: '/about/' },
];
