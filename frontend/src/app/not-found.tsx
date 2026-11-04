import Link from "next/link";

export default function NotFound() {
  return (
    <section className="reading-page">
      <p className="page-eyebrow">404</p>
      <h1>ページが見つかりませんでした</h1>
      <p className="page-lead">URLが変更されたか、このページはまだ公開されていません。</p>
      <p>ホームからツールの案内や読みものを探せます。</p>
      <Link className="button-link" href="/">ホームに戻る</Link>
    </section>
  );
}
