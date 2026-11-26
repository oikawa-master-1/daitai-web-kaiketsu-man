export type SiteNotice = {
  date: string;
  title: string;
  href?: string;
};

// 日付の降順。同日の項目はこの配列の登録順で表示する。
export const SITE_NOTICES: readonly SiteNotice[] = [
  { date: '2026-11-27', title: 'マークダウンエディタを追加しました。文書をグループで整理しながら、編集・プレビュー・MDファイルの読み書きができます', href: '/tools/markdown-editor/' },
  { date: '2026-11-23', title: '自己研究に職務経歴管理を追加しました。勤務先・案件・使用技術をまとめて整理できます', href: '/self-research/career/' },
  { date: '2026-11-05', title: 'トップページでメモ・予定・支出をまとめて確認できるようになりました', href: '/' },
  { date: '2026-11-05', title: 'メモの自動保存に対応しました。メモ画面を開いている間、編集中の変更を10分ごとに自動保存します', href: '/tools/memo/#tool-guide-title' },
  { date: '2026-11-05', title: 'メモをグループごとに整理しやすくなりました', href: '/tools/memo/' },
  { date: '2026-11-04', title: '便利ツールを4種類追加しました', href: '/tools/' },
  { date: '2026-11-04', title: 'メモ・カレンダー機能を公開しました', href: '/tools/' },
  { date: '2026-11-03', title: '公開に向けて、サイトを準備しています', href: '/about/' },
].sort((a, b) => b.date.localeCompare(a.date));
