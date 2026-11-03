# アーキテクチャ設計書 — だいたいWebで解決するマン

| 項目 | 内容 |
| --- | --- |
| 作成日 | 2026-10-30 |
| 対象 | Gitリポジトリ `daitai-web-kaiketsu-man` / `dev` ブランチの現行コード |
| 方式 | HTML・CSS・単一JavaScriptで動くスタンドアロンWebアプリ |
| 関連資料 | [機能設計書](functional-design.md) / [資料一覧・図の編集方法](README.md) |

本書は現行実装の構造を記録する。2026-11-03に配置を`frontend/`へ改名したが、実装言語は引き続き素のJavaScriptである。将来のTypeScript・React・Next.js static export、Pythonの選定理由は[意思決定台帳](decisions/README.md)、現在の実パスは[リポジトリマップ](repository-map.md)を参照する。AWS CLIの設定がリポジトリに存在しても、アプリのバックエンドやAWS公開構成が実装済みであることを意味しない。AWS移行の構成選定・認証・データ同期は本書の対象外である。

## 1. 設計方針と境界

- ユーザーはHTMLをブラウザで開いて利用する。常駐サーバー、アプリ用バックエンド、サーバー側DBを必須としない。
- 対応ブラウザの File System Access API から、ユーザーが許可したPJルート配下のファイルを直接読み書きする。
- フォルダハンドルはIndexedDBに保持する。これは本文のバックアップではなく、次回接続のための参照である。
- 方針上、本文はファイル保存を基本とする。ただし現行の備忘録・ナレッジ・色タグなどはlocalStorageに残っており、完全統一には至っていない。
- 開発ソースは機能別に分割し、配布時には単一の `app.js` に結合する。

![現行アーキテクチャ](diagrams/architecture.drawio.svg)

青はブラウザ内の実行、緑はユーザーが選択したファイル保存、橙はブラウザプロファイル側の保存を示す。Git共有と利用データの共有は別の仕組みである。

## 2. 配置と責務

下記はGitリポジトリルートからの相対配置である。

```text
AGENTS.md                        PJ共通ルール
.codex/                          作業者2名の定義・並行数設定
frontend/
├── index.html                   9タブ・フォーム・外部script参照
├── style.css                    レイアウト・状態表示
├── app.js                       自動生成された実行ファイル
├── js/
│   ├── config/                  保存キー・既定値・初期記事
│   ├── state.js                 共通の可変状態
│   ├── dom/refs.js              DOM参照の収集
│   ├── storage/                 ハンドル永続化・PJ接続
│   ├── features/                機能別のイベント・描画・保存
│   ├── utils/                   HTMLエスケープ・状態表示
│   └── main.js                  初期化・イベント登録の統括
├── scripts/bundle-app.js        分割ソース→単一IIFEの生成
├── record/{memo,calendar,expense}/
├── knowledge-base/{StudyVault,technical-blog,...}/
├── tools/udemy-studyvault-extension/  取り込み補助ツール
└── docs/                        設計資料・編集可能な図
```

| 層／要素 | 責務 | 主な接続先 |
| --- | --- | --- |
| `index.html` / `style.css` | 画面とスタイル、実行scriptの読込 | `app.js`、Mermaid CDN、Google Fonts |
| `main.js` | 起動順、メニュー、PJ再接続後の再初期化 | DOM参照、各機能、PJ接続層 |
| `state.js` | 現在選択・編集データ・接続状態の共有 | 各機能が直接参照・更新 |
| `features/*.js` | 入力検証、描画、操作、機能固有の読込／保存 | state、DOM、ブラウザ保存API |
| `project-root-storage.js` | PJルート検証、復元、接続、既定フォルダ取得 | File System Access API、ハンドルDB |
| `folder-handle-db.js` | ハンドル読込／保存、権限の照会／要求 | IndexedDB、Permission API |
| `config/generated-markdown-notes.js` | 備忘録へマージする初期記事 | 備忘録の初期化 |
| 補助スクリプト・拡張 | 学習問題の取り込みなど | 出力JSON・素材。アプリ常駐処理とは独立 |

機能層には描画と永続化が同居している。共通のリポジトリ層、ルーター、状態管理フレームワークはない。これは現状の構造を示しており、本書作成でリファクタリングは行わない。

## 3. ビルドと実行

`frontend/scripts/bundle-app.js` はNode標準の `fs`・`path` を使う。固定配列の順序でソースを読み、正規表現でimport/exportを取り除き、IIFE内へ結合して `main.js` を末尾に追加する。通常利用時にNodeは不要である。

```bash
# Gitリポジトリルートで実行
node frontend/scripts/bundle-app.js
node --check frontend/app.js
```

新しい機能ファイルを追加しただけでは実行対象にならない。bundleの配列と `main.js` の呼び出し、必要なDOM参照・タブ登録まで反映する。`app.js` を直接編集すると再生成で失われる。一般的な依存解決・構文変換・圧縮を行うバンドラーではない。

実行時は `index.html` が通常scriptとしてMermaid、次に `app.js` を読む。ページの実体をGit側から開いているか、別の運用用コピーから開いているかも確認が必要である。

## 4. 起動シーケンス

![起動シーケンス](diagrams/startup-sequence.drawio.svg)

`DOMContentLoaded` の処理順は次の通り。

1. DOM参照とレスポンシブメニューを登録。
2. `initializeProjectRootStorage()` でPJハンドルを復元。ここは個別のtry/catchで失敗を捕捉する。
3. 色タグをlocalStorageから読み込む。失敗時は既定値を使用。
4. メモのイベント登録と `bootstrapMemoFolderAndFirstNote()`。ここも個別のtry/catchを持つ。
5. メニュー切替イベントを登録。
6. 共通try内でナレッジ → StudyVault → AGENT → カレンダー → 支出管理 → 備忘録 → 技術ブログを順に初期化・イベント登録。
7. PJ再接続のコールバックを登録。
8. PJマップの読込をawaitせず開始し、手動JSON選択イベントを登録。

6以降は一つのtry/catch内にあるため、外に伝わる例外が出ると後続機能の初期化やPJ接続イベント登録までスキップされ得る。

初期化は読込専用ではない。AGENT・StudyVaultの空ファイル初期化、カレンダーの旧データ移行、備忘録の生成記事マージ後の保存など、書込を伴う場合がある。

## 5. PJ接続・権限設計

![PJ接続シーケンス](diagrams/project-connect-sequence.drawio.svg)

### 5.1 自動復元

IndexedDB `MemoAppDB`（version 1）の `handles` ストアから `projectRootDirectoryHandle` を取得する。`queryPermission({mode:'readwrite'})` が `granted` で、PJ構造を検証できたときだけ接続を有効にする。起動時に `requestPermission()` は実行しない。

復元できないときは未接続／再接続が必要な状態を表示する。ブラウザデータを削除した場合や、別ブラウザ・別プロファイル・別PCで開いた場合、同じハンドルが自動的に共有される前提を置かない。

### 5.2 ユーザー操作による接続

既存ハンドルがあれば権限の照会・必要時の要求と構造検証を行い、使えれば再利用する。使えない場合は `showDirectoryPicker()` を開き、権限と構造を検証してからstateを有効化し、ハンドルをIndexedDBへ保存する。

PJ構造として必要なのはルートの `AGENTS.md` と、`frontend/record`・`frontend/knowledge-base`。機能別サブフォルダの存在は各機能の取得時に必要となる。`getProjectDirectoryHandle()` は `create:true` を使わない。

接続後はメモ → StudyVault → AGENT → カレンダー → 支出管理 → 技術ブログを再初期化する。各機能のイベントを重複登録せず、備忘録・ナレッジは再初期化対象外である。

ハンドル保存関数は失敗をログへ出して吸収するため、今回の接続が成功表示でも次回自動復元用の保存には失敗している可能性がある。

### 5.3 残存する旧接続経路

メモ・カレンダー・StudyVault・AGENT・技術ブログには、旧個別ハンドルの復元や個別pickerが残る。PJ一括接続が優先だが、「機能別フォルダ選択が一切存在しない」とは言えない。AGENTの個別pickerは任意フォルダへ `AGENTS.md` を作り得るため、一括接続を通常経路として扱う。

## 6. 永続化・データ整合性

| 機能 | 読込・保存の単位 | 現行の整合性対策・注意 |
| --- | --- | --- |
| メモ | `memo_<id>.json`、`memo_groups.json` | 10秒自動保存、グループ変更のバックアップ。API非対応等ではブラウザ保存経路あり |
| カレンダー | `YYYY.json`、日付辞書 | 旧データと年別JSONをマージ。同日ファイル優先、全移行成功後に旧キー削除 |
| StudyVault | `study-vault.json` 全体 | 保存前再読込、ID／問題文でマージ、更新時刻比較。排他ロックではない |
| 支出管理 | `expenses.json` 全体 | 接続必須。読込失敗→空データとして継続する挙動に注意 |
| 技術ブログ | 1記事1Markdown | 改名時は新規書込完了後に旧削除。複数ファイル操作は非トランザクション |
| AGENT | `AGENTS.md` 全文 | 空ファイルは既定内容を保存。手動保存 |
| 備忘録 | localStorageオブジェクト全体 | 生成記事マージあり。技術ブログファイルと独立 |
| ナレッジ | localStorage配列全体 | 200件で切り捨て。ファイル保存・無制限蓄積ではない |

典型的なファイル保存は `getFileHandle(...,{create:true})` → `createWritable()` → `write()` → `close()`。本文のファイル保存とIndexedDBへのハンドル保存は別の処理である。

複数タブ・複数アプリ・複数PCからの同時編集に対する共通のロックや世代チェックはない。StudyVaultのマージも同時書込の競合を完全には防げない。Google Drive等によるファイル同期はアプリ内の競合解決機構ではない。

## 7. 外部依存とオフライン時の動作

| 依存 | 用途 | 通信できない場合／境界 |
| --- | --- | --- |
| File System Access API | ユーザー選択フォルダへの直接I/O | 非対応環境ではファイル機能を利用できない。メモの旧ブラウザ保存は別経路 |
| IndexedDB | ハンドル永続化 | 消去・保存失敗で次回再接続が必要になり得る |
| localStorage | 備忘録・ナレッジ・色タグ・旧データ救済 | ブラウザプロファイル内。ファイルやGitのバックアップには含まれない |
| Google Fonts / Inter | 表示フォント | 取得不能時はCSSの代替フォントへ |
| Mermaid@10 / jsDelivr | PJマップの一部描画 | 未取得時は図を描画できず案内を表示 |
| PJマップJSON | マップ定義 | `file:` は自動fetchせず、ユーザー選択によるJSON読込へ |
| Draw.io Integration | 開発時の設計図編集 | アプリ実行には不要。設計図はSVGとして閲覧可能 |

常駐サーバーが不要であることと、すべての表示がネットワークなしで成立することは別である。Mermaid・フォントは現状外部参照を持つ。

## 8. 保護・エラー処理の現状

- PJフォルダへのアクセスにはユーザーの許可を利用する。アプリ独自のユーザー認証、権限ロール、サーバー側のアクセス制御は持たない。
- `escape-html.js` は動的HTML生成を補助するが、本書では全描画経路のセキュリティ監査を行っていない。
- 読込JSONの正規化や表示ステータスは機能別実装であり、共通の障害回復レイヤーはない。
- 特に支出JSONの読込失敗から空データで保存へ進む経路は、元データ保護の改善対象である。
- 技術ブログの記事切替やPJ再接続の際に、未保存編集を一律に確認・退避する仕組みはない。
- 実データや認証キャッシュを設計図・Gitへ含めない。本書はコード上の構造だけを記述する。

## 9. 現行方針との差分と改善候補

以下は未実装の提案であり、今回の設計資料作成では機能を変更しない。

| 優先度 | 現行の差分・懸念 | 改善の方向 |
| --- | --- | --- |
| 高 | 備忘録・ナレッジがlocalStorage中心 | 旧データを保持したファイル移行導線を設計する。保存先は別途決定 |
| 高 | ナレッジ200件超過で既存項目を切捨て | 削除せず、上限通知・ページ分割などへ変更を検討 |
| 高 | 不正な支出JSONを空データ扱い | 読込失敗時の保存禁止とバックアップ／復旧導線を検討 |
| 中 | 初期化の共通tryで後続が停止し得る | 機能ごとの失敗分離と再試行を検討 |
| 中 | PJ再接続・記事選択時の未保存保護 | dirty状態と保存／破棄確認を検討 |
| 中 | 個別picker・旧ハンドルの残存 | 既存データを救済しつつPJ一括接続へ統一 |
| 中 | 同時書込の競合防止がない | 更新世代比較・競合通知を検討 |
| 低 | Mermaid・フォントが外部依存 | 完全オフラインが必要ならローカル同梱を検討 |

## 10. Gitと設計資料の運用

- 開発はクローンした本リポジトリで行う。着手時にGitルートとブランチを確認する。
- `.gitignore` は `record/**/*.json`、StudyVault本体・素材、技術ブログの記事など利用データを除外する。ソースをpushしても利用データが他PCへ共有されるとは限らない。
- 設計書はこの `docs/`、図は `docs/diagrams/*.drawio.svg` に保存する。図には編集用XMLを内包し、画像と編集元を同一ファイルで管理する。
- 仕様・保存先・起動順の変更時はコードと同じ変更単位で設計書と図を更新する。1つの図の編集は1名が担当する。
- 作業者2名へ調査・実装を分担し、親が変更の統合、bundle再生成、構文チェック、資料整合性の最終確認を担当する。

## 11. 実装根拠

- [起動処理](../js/main.js)、[共有状態](../js/state.js)、[DOM参照](../js/dom/refs.js)
- [PJ接続](../js/storage/project-root-storage.js)、[IndexedDB・権限処理](../js/storage/folder-handle-db.js)
- [ビルド処理](../scripts/bundle-app.js)、[HTMLエントリー](../index.html)
- [機能別ソース一覧](../js/features/)、[保存キー](../js/config/storage-keys.js)
- [既存総合設計書](standalone-app-design.md)（過去時点の記録を含む。現在の起動・保存構造は本書を参照）
