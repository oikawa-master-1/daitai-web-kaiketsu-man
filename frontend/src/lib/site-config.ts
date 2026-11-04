export const SITE_NAME = "だいたいWebで解決するマン";
export const SITE_DESCRIPTION = "メモ、カレンダー、テキスト整理、学習など、日々のちょっと面倒な作業を減らす便利ツールと使い方をまとめています。";

function readSiteUrl(): string | undefined {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!raw) return undefined;
  const url = new URL(raw);
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash || url.pathname !== "/") {
    throw new Error("NEXT_PUBLIC_SITE_URLには公開先のHTTPSオリジンを指定してください。パス・認証情報・クエリは含めません。");
  }
  if (["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
    throw new Error("NEXT_PUBLIC_SITE_URLにはローカル環境ではなく公開先を指定してください。");
  }
  return url.origin;
}

// 公開先が未作成の間は仮ドメインを出力せず、検索登録も許可しない。
export const SITE_URL = readSiteUrl();
