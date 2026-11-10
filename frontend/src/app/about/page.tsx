import Link from "next/link";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({ title: "このサイトについて", description: "日々の小さな作業を、少しわかりやすく。便利なツールと使い方のガイドをまとめるサイトです。", path: "/about/", indexable: true });

export default function Page() {
  return (
    <article className="reading-page">
      <nav className="breadcrumbs" aria-label="パンくずリスト"><Link href="/">ホーム</Link><span aria-hidden="true"> / </span><span>このサイトについて</span></nav>
      <p className="page-eyebrow">サイトのご案内</p>
      <h1>このサイトについて</h1>
      <p className="page-lead">日々の小さな作業を、少しわかりやすく。便利なツールと使い方のガイドをまとめるサイトです。</p>
      <div className="prose">
<h2>だいたいWebで解決するマン</h2>
<p>メモ、学習、記録など、日々の作業を少し楽にするためのツールと読みものをまとめています。用途から必要なものを見つけ、使い方や注意点まで確認できる場所を目指しています。</p>
<h2>いま公開しているもの</h2>
<p>メモ、カレンダー、支出管理、テキスト整形、JSON整形、学習ノート、ルーレット、アスキーアート(AA)作成を利用できます。記録を残すツールはブラウザ内保存とJSONバックアップに対応し、整形・抽選・画像変換は保存せずにその場で処理します。サイトの案内や使い方のガイドも読めます。</p>
<h2>これから整えていくこと</h2>
<p>日常で使いやすい操作やガイドを整えていきます。利用者データの端末間での自動同期はありません。保存範囲やバックアップ方法は各ツールで確認できます。</p>
<p><Link href="/">ホームでツールと記事を見る</Link></p>
      </div>
    </article>
  );
}
