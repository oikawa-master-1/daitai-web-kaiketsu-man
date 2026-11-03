# 機能設計書 — だいたいWebで解決するマン

| 項目 | 内容 |
| --- | --- |
| 作成日 | 2026-10-30 |
| 対象 | Gitリポジトリ `daitai-web-kaiketsu-man` / `dev` ブランチの現行実装 |
| 記述範囲 | 既存9タブの機能・操作・保存・入力制約。AWS移行後の仕様は対象外 |
| 関連資料 | [アーキテクチャ設計書](architecture-design.md) / [資料一覧・編集方法](README.md) |

本書はコードを読んで整理した現状設計である。「制約・差分」は実装済みの動作や未解消事項を示す。改善案を実装済み仕様として扱わない。実データの内容は参照・転載していない。

2026-11-03の配置改名を反映。将来のReact・Next.js移行は未実施。現物の位置は[リポジトリマップ](repository-map.md)を参照。

## 1. 目的と利用の前提

日々のメモ、Markdown記事、勤務記録、収支、学習問題を一つの静的Webアプリで扱う。通常利用は `frontend/index.html` をブラウザで開く。常駐サーバーは不要。フォルダを読み書きする機能は File System Access API の対応とユーザーの許可が必要である。

開発対象はGitクローンであり、アプリ利用時の保存対象はユーザーが選択したPJルートである。両者は自動的に同じ場所になるわけではない。運用用コピーやGoogle Drive側は本書作成では変更していない。

## 2. 共通操作・画面

| ID | 機能 | 操作と結果 |
| --- | --- | --- |
| C-01 | タブ切替 | カレンダー、支出管理、メモ、備忘録、技術ブログ、ナレッジ、StudyVault、AGENT、PJマップを単一画面内で切替 |
| C-02 | PJ一括接続 | PJルートを選択・許可すると、対象6機能の既定保存先を読み込む |
| C-03 | 接続復元 | 次回起動時にIndexedDBのハンドルを取得。権限が有効な場合に自動復元。無効時はユーザー操作で再接続 |
| C-04 | レスポンシブメニュー | 幅1550px以下で開閉メニュー。選択・背景クリック・Escapeで閉じる |
| C-05 | 保存表示 | 接続先、未接続、読込中、保存失敗を各機能のボタンや状態表示で示す |

PJルートの判定は `AGENTS.md` と `frontend/record`、`frontend/knowledge-base` の存在で行う。フォルダ名は固定判定せず、UIではPJルートの接続を案内する。機能別保存先のフォルダは自動作成しないため、欠けている場合は利用できない。

各エディターの保存タイミングは統一されていない。PJ再接続は初期化を再実行するため、編集中の内容を保存してから行う。未保存変更を一律に保護する共通機構はない。

![PJ接続シーケンス](diagrams/project-connect-sequence.drawio.svg)

## 3. 機能一覧と現行保存先

以下のファイルパスは、アプリが接続したPJルートを基準とする。

| ID | タブ | 用途 | 現行の永続保存先 |
| --- | --- | --- | --- |
| F-01 | メモ | プレーンテキストメモ・グループ管理 | `frontend/record/memo/memo_<id>.json`、`memo_groups.json` |
| F-02 | 備忘録 | Markdownメモ・プレビュー | localStorage `standAloneApp_markdownNotes` |
| F-03 | 技術ブログ | 1記事1Markdownの編集 | `frontend/knowledge-base/technical-blog/*.md` |
| F-04 | ナレッジ | 取り込み・手動登録した本文の蓄積 | localStorage `standAloneApp_knowledgeItems` |
| F-05 | カレンダー | 勤務・休憩・日次メモ | `frontend/record/calendar/YYYY.json` |
| F-06 | 支出管理 | 月別収支・カテゴリ別支出 | `frontend/record/expense/expenses.json` |
| F-07 | StudyVault | 問題登録・カテゴリ別回答 | `frontend/knowledge-base/StudyVault/study-vault.json` |
| F-08 | AGENT | PJ共通ルール編集 | PJルート直下 `AGENTS.md` |
| F-09 | PJマップ | 外部JSON定義の図示 | JSON読込のみ。図編集・保存機能はない |

備忘録・ナレッジのブラウザ保存は、PJ共通ルールの「ファイルを基本保存先とする」方針との現行差分である。フォルダを接続しても、この2機能はファイル保存に切り替わらない。

## 4. 各機能の仕様

### F-01 メモ

- 新規作成、選択、タイトル・本文編集、手動保存、削除。空タイトルは「無題のメモ」。本文はプレーンテキストで、旧HTML本文を読み込む際はテキストへ正規化する。
- 保存ボタンと Ctrl/Cmd+S を利用できる。フォルダ接続完了後に10秒間隔の自動保存を開始し、別メモ選択前にも保存する。
- グループの作成・改名・色設定・削除、メモのグループ内上下移動を備える。表示順は `orderInGroup` に保持し、選択操作のたびに採番しない。
- グループ削除では所属メモを「未分類」へ移す。「未分類」自体は削除不可。
- 1メモ1JSON。グループ変更時は既存グループファイルを `.backups/memo_groups_<timestamp>.json` へ退避する。
- API非対応または非secure contextでは、旧互換のブラウザ保存モードに切り替わる実装が残る。通常のフォルダ保存と区別して扱う。

![メモ保存シーケンス](diagrams/memo-save-sequence.drawio.svg)

### F-02 備忘録

- Markdownの作成・編集・削除、編集／プレビュー／分割表示。タイトルに `.md` を補完するが、実ファイルを作る意味ではない。
- 保存ボタン、Ctrl/Cmd+S、別項目選択時に本文を保存する。入力イベントだけでは永続保存せず、プレビューを更新する。
- グループの名前・色・削除、項目の上下移動に対応。localStorageには `{v:2, groups, notes}` を保存する。
- グループ削除では所属項目を「未分類」へ移す。「未分類」自体は削除不可。
- 「AI整理」の初期記事は `js/config/generated-markdown-notes.js` がデータ源。初期化時にIDを比較して未登録を追加し、`generatedRevision` が進んだ記事は生成内容で更新する。
- 取り込み済みフラグを書いているが、その値でマージを止める処理はない。生成記事を画面で削除しても次回初期化で再追加され得る。技術ブログのMarkdownファイルとは別管理である。

### F-03 技術ブログ

- 接続フォルダ直下の `.md` を列挙し、更新日時降順に表示する。新規・本文編集・プレビュー／分割表示・保存・削除に対応する。
- ファイル名を検証し、大文字小文字を無視した同名記事の重複を拒否する。
- 改名では新ファイルへの保存後に旧ファイルを削除する。旧ファイル削除に失敗した場合は両方が残り得る。
- 削除時に確認を行う。記事選択時にエディター内容を置き換えるため、未保存の内容を保存してから切り替える。
- ブラウザ内データへの保存フォールバックはない。

### F-04 ナレッジ

- 本文の手動追加、複数のテキストファイルの読み込み、一覧表示、個別削除、全削除に対応する。
- 入力ファイル指定は `.txt,.md,.csv,.json,.log,.yaml,.yml`。内容をテキストとして取り込む。元ファイルへの書き戻しは行わない。
- タイトル省略時は日時入りの自動名を使い、新しい項目を先頭へ追加する。
- **200件を超えると古い項目を切り捨てて保存する。** これは既存データを捨てない方針との重要な差分で、現状の挙動である。

### F-05 カレンダー

- 6週42セルの月表示。前月・翌月・今日へ移動し、日付を選択して作業時間・休憩・メモを保存またはクリアする。
- 作業時間は `9:00~18:00`。`-`・`〜`も正規化する。日跨ぎを扱い、不正時間は0分として計算する。
- 休憩 `1H` は1時間、`0.45` は45分を表す。小数時間の0.45時間とは異なる。
- 実働は `max(0, 作業分数 − 休憩分数)`、月合計は表示月の実働分数の和とする。例：9:00〜18:00、休憩1Hなら8時間。
- メモは最大200文字。月セルでは省略表示し、フォームで本文を扱う。
- 年JSONは日付キーを持つ辞書で、値は `{workTime, breakTime, memo}`。
- 旧localStorageは表示救済と移行に使用する。接続時は年別JSONへ移行し、同日衝突ではファイル側を優先する。全移行成功後だけ旧キーを削除する。未接続時の新規ブラウザ保存は行わない。

### F-06 支出管理

- 月指定、前月・翌月・今月への移動。収入／支出の明細追加・削除、カテゴリ追加・削除を行う。既存明細の編集UIはない。
- 金額は正数、円単位へ四捨五入。メモ最大80文字、カテゴリ名最大30文字。カテゴリ名は大文字小文字を無視して重複を拒否する。
- 「未分類」と使用中カテゴリは削除不可。未接続では追加・削除を拒否する。
- 月の収入・支出・差額を表示し、カテゴリ別支出の棒グラフを描画する。差額はその月の収入−支出であり、前月からの繰越残高ではない。明細は日付降順に表示する。
- JSON全体を `{version:1, categories, entries}` として保存する。
- 読込エラー時は既定の空データを返す。接続は有効のままなので、その後の保存で元データを空基準に上書きする余地がある。明細削除の確認ダイアログはない。

### F-07 StudyVault

- 問題登録ホームとカテゴリ別回答画面を分離する。カテゴリ追加・改名、問題追加・削除、一覧選択・前後移動・番号指定を備える。
- 手動登録は問題文、4〜6選択肢、各選択肢の補足、1件以上の正解、問題全体の説明を扱う。既存問題の編集UIはない。
- 取り込み済みJSONの正規化は2択以上を許容し、選択肢数の最大上限を設けない。手動フォームの制約とは異なる。
- 正解数に応じて単一／複数選択する。回答集合が正解集合と完全一致したとき正解。回答確定後は選択を変更できず、色分け判定、全選択肢の補足、全体説明、画像、回答履歴を表示する。
- 問題移動で選択・確定状態をリセットする。履歴は問題ごとの最新10回を保持する。
- 保存ペイロードは `v:6`。保存前にディスクのJSONを読み直し、IDまたは問題文をキーにマージする。競合ではより新しい `updatedAt` を優先するが、排他制御ではない。
- タブ選択時にも保存先を再読込する。画像パスは `assets/` 配下かつ `..` を含まないものに限定する。
- 任意JSONを直接取り込むUIボタンはない。外部取り込みスクリプトや補助拡張が出力したJSONを用いる。ツールの詳細は既存設計書・各ツールREADMEを参照する。

![StudyVault回答シーケンス](diagrams/study-answer-sequence.drawio.svg)

### F-08 AGENT

- PJ共通ルールの編集・保存・再読込。入力はstate更新のみで、保存ボタンでファイルへ書き込む。
- PJルート直下の `AGENTS.md` を使用する。読込時にファイルが空なら既定本文で初期化する。
- 未接続では既定本文を表示するが、ファイル保存はできない。旧個別フォルダ接続の互換経路も残る。
- このタブはルール文書の編集機能であり、Codexサブエージェントを実行する機能ではない。

### F-09 PJマップ

- JSON定義をビジュアル図・グラフ図・旧形式として読み込む。ビュー切替、凡例、ノード・エッジ・参照元、図の拡大縮小を表示する。
- `file:` では自動fetchを行わず、手動JSON選択を表示する。HTTP等では `data/project-flow-map/removed-project-pj.json` → `project-flow-map.json` の順に取得を試み、失敗時も手動選択へ移る。
- 読込ファイルの編集・永続保存UIはない。テンプレートのダウンロード操作を備える。
- Mermaid CDNを利用する表示経路があり、ライブラリが取得できない場合は図を描画せず案内を表示する。
- 本書に添付するdraw.io図は開発資料であり、PJマップのJSON形式と同じではない。

## 5. データモデル概要

全フィールド定義は正規化・保存関数を正とする。下表は意味を把握するための主要項目である。

| データ | 主な項目／意味 | 保存単位 |
| --- | --- | --- |
| メモ | `id,title,content,groupId,orderInGroup` | メモごとJSON |
| メモグループ | `groups`（ID・名前・色） | 専用JSON |
| 備忘録 | `v:2,groups,notes`（本文・グループ・順序・更新時刻） | localStorage全体 |
| 勤務記録 | `YYYY-MM-DD` → `workTime,breakTime,memo` | 年ごとJSON |
| 収支 | `version:1,categories,entries`（日付・種別・金額・分類・メモ） | 全体JSON |
| 学習問題 | `v:6`、カテゴリ・問題・選択肢・正解集合・解説・履歴 | 全体JSON |
| ナレッジ | ID・タイトル・本文・取り込み元・作成時刻 | 配列全体 |
| 技術ブログ／AGENT | Markdown本文 | ファイルごと |

## 6. 操作確認の観点

本書作成時はコード調査と図・文書の検証を実施した。以下は機能変更時に行う確認項目であり、今回アプリ画面で実施済みとするものではない。

| 対象 | 確認条件と期待結果 |
| --- | --- |
| PJ接続 | 初回選択、権限有効な再起動、権限失効、選択キャンセル、不正フォルダを区別できる |
| メモ | 手動／10秒保存後の再読込で本文・グループ・順序が維持される。選択だけで順序が変わらない |
| カレンダー | 9:00〜18:00・休憩1H→8時間。不正時間→0。200文字上限。移行で同日ファイル値を保持 |
| 支出 | 月を切り替えた集計、円単位処理、使用中カテゴリ削除拒否。壊れたJSONで上書きしない運用を確認 |
| StudyVault | 複数正解の一部だけでは不正解。全正解で正解。確定後の説明・履歴、移動時リセット |
| Markdown系 | 備忘録の保存と技術ブログの保存を混同しない。記事切替・PJ再接続前に未保存内容を確認 |
| 外部参照 | ネットワークなしの基本操作、PJマップの手動JSON選択、Mermaid未取得時の案内 |

## 7. 実装根拠

| 範囲 | ソース／主な関数 |
| --- | --- |
| 共通 | [main.js](../js/main.js) `DOMContentLoaded`、[tabs.js](../js/features/tabs.js) `setActiveTab` |
| PJ接続 | [project-root-storage.js](../js/storage/project-root-storage.js) `initializeProjectRootStorage`, `connectProjectRootStorage` |
| メモ | [memo.js](../js/features/memo.js) `saveNotes`, `finishFolderConnection`, `moveNoteInGroup` |
| 備忘録 | [markdown-notes.js](../js/features/markdown-notes.js) `saveMarkdownNotes`, `mergeGeneratedMarkdownNotes` |
| 技術ブログ | [technical-blog.js](../js/features/technical-blog.js) `saveTechnicalBlogArticle`, `selectTechnicalBlogArticle` |
| ナレッジ | [knowledge.js](../js/features/knowledge.js) `addKnowledgeItem`, `saveKnowledgeItems` |
| カレンダー | [calendar.js](../js/features/calendar.js) `getNetWorkMinutes`, `migrateLocalCalendarEntriesToFolder` |
| 支出 | [expense.js](../js/features/expense.js) `readExpenseDataFromFolder`, `calculateSummary` |
| StudyVault | [study-vault.js](../js/features/study-vault.js) `normalizeQuestion`, `saveStudyVault`, `registerStudyVaultListeners` |
| AGENT | [agent.js](../js/features/agent.js) `initializeAgent`, `writeAgentToFolder` |
| PJマップ | [project-map.js](../js/features/project-map.js) `loadProjectFlowMap`, `normalizeProjectMapData` |
