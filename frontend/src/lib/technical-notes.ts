export type TechnicalNote = {
  title: string;
  description: string;
  url: `https://note.com/${string}`;
  publishedAt: string;
  category: string;
};

// 公開済み記事だけを新しい順に登録する。本文・下書き・旧個人ファイルは取り込まない。
// URLが未提供のため、現在は空。運用はdocs/frontend/公開技術ノート運用.mdを参照。
export const TECHNICAL_NOTES: TechnicalNote[] = [];
