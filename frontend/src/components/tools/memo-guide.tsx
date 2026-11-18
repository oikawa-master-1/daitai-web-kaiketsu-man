import { ToolGuide } from './tool-guide';
import type { IconName } from '@/lib/site-data';
import styles from './tool-guide.module.css';

const features: { icon: IconName; title: string; description: string }[] = [
  { icon: 'grid', title: 'グループで整理', description: 'メモをグループに分け、色で見分けられます。' },
  { icon: 'base64', title: '自由に並び替え', description: 'グループと、同じグループ内のメモを上下ボタンで並べ替えられます。' },
  { icon: 'check', title: '手動保存・自動保存', description: '「メモを保存」ですぐに保存できます。メモ画面を開いている間は、入力条件を満たす未保存の変更を10分ごとに自動保存します。' },
  { icon: 'json', title: 'JSONバックアップ', description: '保存したメモとグループを書き出し、JSONファイルから読み込めます。' },
];

const steps = [
  { title: 'メモを作成', description: '「新しいメモ」を押します。' },
  { title: '内容を入力', description: 'タイトルや本文を入力します。必要に応じてグループを選べます。' },
  { title: '保存・整理', description: '「メモを保存」を押します。保存したメモは、同じグループ内で上下に移動できます。' },
];

const uses: { icon: IconName; title: string; description: string }[] = [
  { icon: 'memo', title: 'アイデア', description: 'ふと思いついたことをその場でメモ。' },
  { icon: 'briefcase', title: '仕事', description: '今日のタスクや作業の引き継ぎを記録。' },
  { icon: 'work-quest', title: '日常', description: '買い物リストや忘れたくない用事を整理。' },
  { icon: 'book', title: '趣味・個人プロジェクト', description: '調べたことや次に試したいことをひとまとめに。' },
];

const privacyDetails: { icon: IconName; title: string; description: string }[] = [
  { icon: 'sql', title: 'ブラウザ内に保存', description: 'メモとグループは、このブラウザの保存領域（IndexedDB）に保存します。保存時に内容を外部サーバーへ送りません。' },
  { icon: 'password', title: 'アカウント登録不要', description: 'ログインやユーザー登録なしで使えます。' },
  { icon: 'file-diff', title: '自動同期なし', description: '別の端末やブラウザへ移すときは、JSONを書き出して読み込みます。' },
  { icon: 'json', title: 'バックアップ対応', description: '保存済みのメモとグループをJSONファイルで手元に保管できます。' },
];

export function MemoGuide() {
  return (
    <ToolGuide
      idPrefix="memo"
      featureHeading="メモ機能の特徴"
      content={{ features, steps, uses, privacy: {
        title: 'ブラウザ内に保存',
        description: 'メモはお使いのブラウザに保存され、ほかの端末へ自動同期されません。',
        cards: privacyDetails,
        note: 'サイトデータを削除するとメモが消えます。共有端末では、同じブラウザのプロファイルを使う人が内容を見られる場合があります。大切なメモは定期的にバックアップしてください。',
      } }}
    >
      <section id="browser-storage-backup" aria-labelledby="tool-readings-title">
        <h2 id="tool-readings-title">ブラウザ内の保存先とバックアップ</h2>
        <h3>自動保存が実行される条件</h3>
        <p>タイトルと本文が両方空、変更がない、保存先を利用できない、別のタブの変更と競合している場合は保存しません。処理中やグループ設定を開いている間も、その回の自動保存を見送ります。</p>
        <p>端末のスリープなどで自動保存が遅れることがあります。サイト内の別ページへのリンクを押すと、保存できる変更を保存してから移動します。再読み込みやタブを閉じる前には「メモを保存」を押してください。</p>
        <h3>端末やブラウザを変えるとき</h3>
        <ul className={styles.backupSteps}>
          <li>移行前にメモを保存し、「JSONを書き出す」を押します。保存済みのメモとグループが入ったファイルを、端末の故障に備えて別の場所にも保管します。</li>
          <li>新しい端末やブラウザ、別のプロファイルやサイトURLでは「JSONを読み込む」でファイルを選び、内容を確認します。</li>
        </ul>
        <p>読み込みでは同じIDのメモを更新し、ほかのメモを残します。同名のグループはまとめられます。</p>
        <p>メモやバックアップを共有する前に、個人情報や認証情報が含まれていないか確認してください。</p>
      </section>
    </ToolGuide>
  );
}
