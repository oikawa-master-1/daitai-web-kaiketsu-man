import Link from "next/link";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({ title: "ご利用にあたって", description: "公開情報の読み方と、ツールの提供状況についてまとめています。", path: "/terms/", indexable: false });

export default function Page() {
  return (
    <article className="reading-page">
      <nav className="breadcrumbs" aria-label="パンくずリスト"><Link href="/">ホーム</Link><span aria-hidden="true"> / </span><span>ご利用にあたって</span></nav>
      <p className="page-eyebrow">サイトのご案内</p>
      <h1>ご利用にあたって</h1>
      <p className="page-lead">公開情報の読み方と、ツールの提供状況についてまとめています。</p>
      <div className="prose">
<h2>提供状況</h2>
<p>メモ・カレンダー・支出管理・テキスト整形・JSON整形・学習ノートと、サイトの案内・一般的なガイドを提供しています。</p>
<h2>情報の確認</h2>
<p>記事は一般的な説明を目的としています。ソフトウェアの仕様や利用条件は変わることがあるため、作業前に対象サービスの公式情報も確認してください。</p>
<h2>データの取り扱い</h2>
<p>メモ・カレンダー・支出管理・学習ノートの記録はこの端末・ブラウザ内に保存され、自動同期はありません。重要なデータは各ツールのJSON書き出しを使って別の場所にも保管してください。編集中の内容は、保存するまでバックアップに含まれません。整形ツールの入力は永続保存されません。保存方法や入力制限は各ツールで確認できます。</p>
<h2>料金について</h2>
<p>現在、このサイトには決済や有料プランの申し込み機能はありません。将来のサービス変更は、提供内容と利用条件を明記して案内します。</p>
<p><Link href="/privacy/">プライバシーについて確認する</Link></p>
      </div>
    </article>
  );
}
