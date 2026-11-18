import Link from "next/link";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({ title: "このサイトについて", description: "日々の小さな作業を、少しわかりやすく。便利なツールと使い方のガイドをまとめるサイトです。", path: "/about/", indexable: true });

export default function Page() {
  return (
    <article className="reading-page">
      <nav className="breadcrumbs" aria-label="パンくずリスト"><Link href="/">ホーム</Link><span aria-hidden="true"> / </span><span>このサイトについて</span></nav>
      <p className="page-eyebrow">サイトのご案内</p>
      <h1>このサイトについて</h1>
      <p className="page-lead">日々の作業を、Webでもっと手軽に。</p>
      <div className="prose">
        <p>「だいたいWebで解決するマン」は、メモや学習、記録、文章の整形など、日常のちょっとした作業に役立つ無料のWebツールをまとめたサイトです。</p>
        <h2>どんなことができる？</h2>
        <p>メモの管理、予定の確認、支出の記録、学習問題の作成・演習、テキストやJSONの整形など、さまざまな用途のツールを公開しています。</p>
        <p>面倒な作業を少しでも簡単に、必要なときにすぐ使えることを目指しています。</p>
        <h2>ご利用について</h2>
        <p>各ツールは会員登録不要・無料で利用できます。</p>
        <p>入力したデータの保存方法はツールによって異なります。ブラウザ内に保存するツールでは、端末やブラウザを変更してもデータは自動同期されません。</p>
        <p>バックアップに対応しているツールでは、必要に応じてデータをエクスポートして保管してください。</p>
        <h2>今後について</h2>
        <p>新しいツールの追加や、既存ツールの使いやすさの改善を続けていきます。</p>
        <p>日々のちょっとした不便を、Webで手軽に解決できるサイトを目指しています。</p>
      </div>
    </article>
  );
}
