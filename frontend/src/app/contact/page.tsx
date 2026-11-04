import Link from "next/link";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({ title: "お問い合わせについて", description: "連絡先の公開状況をご案内します。", path: "/contact/", indexable: false });

export default function Page() {
  return (
    <article className="reading-page">
      <nav className="breadcrumbs" aria-label="パンくずリスト"><Link href="/">ホーム</Link><span aria-hidden="true"> / </span><span>お問い合わせについて</span></nav>
      <p className="page-eyebrow">サイトのご案内</p>
      <h1>お問い合わせについて</h1>
      <p className="page-lead">連絡先の公開状況をご案内します。</p>
      <div className="prose">
<h2>現在の受付状況</h2>
<p>お問い合わせ先は現在準備中です。メールアドレスや送信フォームはまだ公開していません。このページからメッセージを送信することはできません。</p>
<p>連絡先を用意した際は、このページに受付方法を掲載します。</p>
<h2>サイトについて</h2>
<p>ツールの公開状況は各説明ページに記載しています。まだ使えない機能は「準備中」として案内しています。</p>
<p><Link href="/about/">このサイトについて読む</Link></p>
      </div>
    </article>
  );
}
