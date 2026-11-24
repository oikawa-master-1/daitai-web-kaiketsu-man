import Link from 'next/link';
import { CareerHistory } from '@/components/self-research/career-history';
import { ToolGuide } from '@/components/tools/tool-guide';
import { careerGuide } from '@/lib/career-guide';
import { pageMetadata } from '@/lib/metadata';

export const metadata = pageMetadata({
  title: '職務経歴管理',
  description: '勤務先・プロジェクト・使用技術・担当工程・成果や学びをブラウザ内に保存し、時系列で整理できる無料の職務経歴管理。JSONバックアップに対応しています。',
  path: '/self-research/career/',
});

export default function CareerPage() {
  return <article className="tool-page">
    <nav className="breadcrumbs" aria-label="パンくずリスト"><Link href="/">ホーム</Link><span aria-hidden="true"> / </span><Link href="/self-research/">自己研究</Link><span aria-hidden="true"> / </span><span aria-current="page">職務経歴管理</span></nav>
    <header className="tool-page-heading"><h1>職務経歴管理</h1><p>勤務先やプロジェクト、成果や学びを記録して、これまでの経験を整理しましょう。</p></header>
    <CareerHistory />
    <ToolGuide idPrefix="career" featureHeading="職務経歴管理の特徴" content={careerGuide}>
      <section aria-labelledby="career-readings-title">
        <h2 id="career-readings-title">職務経歴を整理するときのヒント</h2>
        <div className="prose">
          <h3>勤務先と案件は、どう分ければいい？</h3>
          <p>勤務先には会社名や屋号などを登録し、その中で担当した仕事をプロジェクト・案件として分けると、所属と経験をまとめて見返せます。勤務先の登録・編集フォーム内の「＋ 案件を追加」から、勤務先を先に保存せずに案件を複数入力できます。案件ごとに折りたため、「保存」でまとめて確定します。以前の記録や勤務先の削除によって独立した案件がある場合も、その記録は残り、編集画面で勤務先を選び直せます。</p>
          <p>開始年月は必須ですが、終了年月は空欄でも保存できます。継続中なら「在籍中」「参画中」にチェックを入れてください。終了年月を入れる場合は、開始年月以降を指定します。複数の案件で期間が重なっていても登録できます。</p>
          <h3>どこまで詳しく入力する必要がある？</h3>
          <p>最初は名前と開始年月だけでもかまいません。「何を担当したか」「どんな工夫をしたか」「何を学んだか」を、思い出せたところから書き足してください。使用技術は「スキルを選択」でカテゴリ別の一覧を検索・複数選択でき、候補にないものはカテゴリを指定して追加できます。担当工程は要件定義・基本設計・詳細設計・実装・テスト・運用保守から複数選べます。</p>
          <p>事業内容欄は入力・改行に合わせて縦に伸縮します。プロジェクト概要・担当業務・実績と振り返りの各入力欄は、「通常」「拡大」（通常の約4倍の高さ）「全文」で表示を切り替えられます。全文では内容に合わせて高さが変わり、欄内をスクロールせず確認できます。案件・項目ごとの表示サイズはこのブラウザに保存し、再読み込み後も引き継ぎます。</p>
          <h3>保存と編集中の内容について</h3>
          <p>登録・編集した内容は「保存」で確定します。編集中の内容を定期的に保存する機能はありません。キャンセルや編集先の切り替えでは未保存の変更を確認します。ブラウザを強制終了した場合など、下書きを復元できないこともあるため、区切りのよいところで保存してください。</p>
          <p>保存済みデータは再読み込みしても残りますが、ブラウザや端末の変更では引き継がれません。別のタブで同じ経歴を変更していた場合は、上書きを避けるためエラーになることがあります。入力内容を確認し、保存済みのJSONも書き出してから整理してください。</p>
          <h3>削除・復元で変わる範囲</h3>
          <ul>
            <li>勤務先を削除しても、配下の案件は「独立した案件」として残ります。</li>
            <li>フォーム内の案件削除は、確認後に「保存」を押すと反映されます。案件詳細からの削除は確認後すぐに保存へ反映されます。画面から元に戻す操作はありません。</li>
            <li>JSONの復元では同じIDの記録を更新します。バックアップ以外の既存記録を一括で消す処理は行いません。</li>
            <li>形式やバージョンが合わないJSONは読み込まず、既存記録を変更しません。</li>
          </ul>
          <p>登録上限は勤務先200件・案件1,000件、経歴データ全体で2MBです。ブラウザの空き容量によっては上限内でも保存できない場合があります。バックアップJSONは4MBまで読み込めます。</p>
          <h3>職務経歴書として出力できる？</h3>
          <p>現在は経歴の管理とJSONバックアップに対応しています。Excel・PDF・Word出力、テンプレート選択、AI分析、性格診断との連携は、まだ利用できません。JSONはバックアップ用のデータであり、そのまま提出用の職務経歴書になるものではありません。</p>
        </div>
      </section>
    </ToolGuide>
  </article>;
}
