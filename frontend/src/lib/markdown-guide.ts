import type { ToolGuideContent } from './tool-guide-content';

export const markdownGuide: ToolGuideContent = {
  features: [
    { icon: 'markdown-editor', title: '編集・プレビュー・分割', description: 'Markdownの原文と仕上がりを切り替え。分割画面は境界をドラッグして幅を調整できます。' },
    { icon: 'memo', title: 'グループで文書を整理', description: 'グループの色・順番や文書の並び順を調整し、タイトルと本文から検索できます。' },
    { icon: 'code', title: '表やコードも読みやすく', description: 'GFMの表・チェックリストと、主要言語のコードハイライトに対応。ツールバーから構文を挿入できます。' },
    { icon: 'json', title: 'MDとJSONで手元に保存', description: '文書ごとのMD書き出し、複数MDの取り込み、全グループ・文書のJSONバックアップに対応しています。' },
  ],
  steps: [
    { title: '文書を作る', description: '「新しい文書」を押してタイトルと本文を入力します。「グループを管理」でグループを作り、編集欄で所属先を選べます。' },
    { title: '書きながら仕上がりを確認', description: '「編集」「プレビュー」「分割」を切り替えます。分割の境界はドラッグや矢印キーで調整できます。スマートフォンでは上下に並びます。' },
    { title: '保存・整理・書き出し', description: '入力が止まってから約0.8秒後に自動保存します。文書の切り替え前にも保存します。「MDを書き出す」で編集中の原文をダウンロードできます。保存エラー時は入力を残すので、書き出して保管してください。' },
    { title: 'バックアップを使う', description: '「JSONを書き出す」は未保存の変更を保存してから全データを書き出します。JSON読み込みは同じIDだけ更新し、他の記録は残します。MD読み込みは同名でも新しい文書として追加します。' },
  ],
  uses: [
    { icon: 'code', title: 'READMEや技術文書', description: '見出し・表・コードを使い、手順や使い方をまとめる。' },
    { icon: 'book', title: '記事や学習の下書き', description: 'note・Zennなどに投稿する前の文章や学習記録を整理する。投稿先によって表示が異なることがあります。' },
    { icon: 'briefcase', title: '設計書や仕様の整理', description: 'プロジェクト別のグループで、設計の考え方や確認事項を書き留める。' },
    { icon: 'memo', title: '日常の備忘録', description: 'チェックリストや引用を使い、あとで見返す情報をまとめる。' },
  ],
  privacy: {
    title: '文書とグループは、このブラウザ内に保存',
    description: 'Markdown原文は専用のIndexedDBへ保存します。本文を保存・変換する外部APIやクラウド同期は使いません。',
    cards: [
      { icon: 'sql', title: 'メモとは別の保存領域', description: 'グループ・文書は専用IndexedDB、表示設定は専用localStorageキーに保存します。既存のメモとは共有しません。' },
      { icon: 'check', title: '登録不要・ブラウザで処理', description: 'MD・JSONの読み込みやプレビューはブラウザ内で処理します。別端末やブラウザへの自動同期はありません。' },
      { icon: 'info', title: '外部画像は許可して表示', description: '画像リンクは初期状態では読み込みません。許可すると画像の配信元へ通信が発生します。リンク先を開く場合も外部サイトへ移動します。' },
      { icon: 'json', title: 'バックアップを手元に保管', description: 'MDやJSONには入力した内容が含まれます。共有端末での閲覧やファイルの保管・共有に注意してください。' },
    ],
    note: 'ブラウザのサイトデータを削除すると文書が消える場合があります。暗号化保存を意味するものではありません。大切な文書は定期的に書き出してください。生HTMLの実行、画像アップロード、Mermaid、数式、クラウド同期には対応していません。',
  },
};
