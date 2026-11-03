# スタンドアロンアプリ設計書

> 履歴資料：2026-11-03にアプリ配置を`frontend/`へ改名しました。本書の旧フォルダ名・当時のパスは履歴として保持します。現在の実在配置は[リポジトリマップ](repository-map.md)、最新の技術選定は[意思決定台帳](decisions/README.md)を参照してください。

> 現行実装の整理（2026-10-30）は [機能設計書](functional-design.md) と [アーキテクチャ設計書](architecture-design.md) を参照してください。本書は過去時点の記録・将来構想を含む既存資料として保持しています。

作成日: 2026-07-20
更新日: 2026-09-03

## 1. 目的

本設計書は、`standalone-js-app` の現在のスタンドアロン版アプリ構成を整理し、今後 AWS の静的Webホスティングへ載せる前提検討に使える状態へまとめる。

現時点の主目的は次の通り。

- メモ、備忘録、カレンダー、ナレッジ、試験勉強などを1つのブラウザアプリで扱う。
- 常駐サーバーを前提にせず、ユーザーが選択したローカルフォルダへ JSON / Markdown を直接保存する。
- 既存データを捨てず、必要に応じて旧 `localStorage` からファイル保存へ移行する。
- 将来的に技術アーカイブサイト化、AWS静的ホスティング化、PDF出力機能のサーバレス切り出しを検討できる構成にする。

### 1.1 サイト名称

AWS公開版を含む本サイトの名称は、次の通りとする。

| 区分 | 名称 | 用途 |
| --- | --- | --- |
| 正式名称 | だいたいWebで解決するマン | サイト全体の正式表記 |
| 短縮表記 | Web解決マン | ナビゲーション、ロゴ、ページタイトルなど文字数が限られる場所 |
| 英字表記 | Web Kaiketsu Man | URL、OGP、英字併記などで使用する表記 |

各機能ページのSEOタイトルでは機能名を先に置き、末尾に短縮表記を付けることを基本とする。

```text
ページ・機能名 | Web解決マン
```

## 2. 前提・制約

### 2.1 スタンドアロン前提

このアプリは、基本的に `index.html`、`style.css`、`app.js` をブラウザで開いて動作する静的アプリである。

ローカル常駐サーバーは前提にしない。保存処理は File System Access API により、ユーザーが明示的に接続したフォルダへ直接書き込む。

### 2.2 対応ブラウザ

フォルダ直接読み書きには `window.showDirectoryPicker` が必要である。

主な想定は Chromium 系ブラウザ。

File System Access API が利用できない環境では、一部機能は保存不可または旧救済用 `localStorage` に制限される。

### 2.3 保存方針

基本保存先はプロジェクト内の実ファイルとする。

`localStorage` は旧データ救済や未移行機能の一時保存などに限定する。

## 3. 全体構成

### 3.1 ディレクトリ構成

```text
standalone-js-app_v1/
├── AGENTS.md
├── image/
│   └── favicon_png.png
└── standalone-js-app/
    ├── index.html
    ├── style.css
    ├── app.js
    ├── js/
    │   ├── config/
    │   ├── dom/
    │   ├── features/
    │   ├── storage/
    │   ├── utils/
    │   ├── main.js
    │   └── state.js
    ├── scripts/
    │   ├── bundle-app.js
    │   └── import-study-vault-udemy-json.js
    ├── tools/
    │   └── udemy-studyvault-extension/
    ├── record/
    │   ├── memo/
    │   └── calendar/
    ├── knowledge-base/
    │   ├── knowledge-md/
    │   ├── notes/
    │   ├── technical-blog/
    │   ├── templates/
    │   └── StudyVault/
    │       ├── study-vault.json
    │       └── assets/udemy/
    ├── report/
    │   └── format/
    └── docs/
        └── standalone-app-design.md
```

### 3.2 実行構成

開発用ソースは `standalone-js-app/js/` 配下に機能別で分割されている。

ブラウザ実行用には `scripts/bundle-app.js` で単一の `app.js` に結合する。

```mermaid
flowchart LR
    SRC["js配下の分割ソース"] --> BUNDLE["scripts/bundle-app.js"]
    BUNDLE --> APP["app.js"]
    HTML["index.html"] --> APP
    HTML --> CSS["style.css"]
```

### 3.3 初期化フロー

`js/main.js` の `DOMContentLoaded` で DOM 参照を解決し、各機能を初期化する。

```mermaid
flowchart TD
    A["DOMContentLoaded"] --> B["initDomRefs"]
    B --> C["メモ初期化"]
    C --> D["タブ切替イベント登録"]
    D --> E["ナレッジ / StudyVault / AGENT / カレンダー / 備忘録 / 技術ブログ / PJマップ 初期化"]
```

## 4. 画面・タブ構成

| タブ | 概要 | 主な保存先 |
| --- | --- | --- |
| カレンダー | 日別の作業時間、休憩時間、作業メモを登録し、月の実働時間を集計する | `record/calendar/YYYY.json` |
| メモ | 通常メモを JSON ファイル単位で保存する | `record/memo/*.json` |
| 備忘録 | Markdown メモを編集、プレビュー、グループ管理する | 現状 `localStorage` |
| 技術ブログ | 公開候補の記事をMarkdownで作成・編集する | `knowledge-base/technical-blog/*.md` |
| ナレッジ | ファイルや手動入力から参照用ナレッジを蓄積する | 現状 `localStorage` |
| StudyVault | 4〜6択・複数正解の問題をカテゴリ別に登録し、順番に解く | `knowledge-base/StudyVault/study-vault.json` |
| AGENT | Codex向け暗黙ルール `AGENTS.md` を画面から編集する | PJルート直下 `AGENTS.md` |
| PJマップ | JSON定義からプロジェクト構成図、API、フローを表示する | `data/project-flow-map/*.json` |

### 4.1 レスポンシブレイアウト

- ブラウザ幅が1550px以下の場合、固定サイドバーを隠し、上部のAppMenuバーから開閉式メニューを表示する。
- 開閉式メニューはメニュー選択、背景クリック、またはEscキーで閉じる。
- コンパクト表示ではサイドバー分の余白をなくし、各タブをウィンドウ幅いっぱいまで使用する。
- ブラウザ幅が1700px以上の場合、タブ、メモ、StudyVaultの固定最大幅を解除する。
- 大画面ではメモ一覧、StudyVaultカテゴリ、問題一覧の幅を一定範囲で拡張し、本文領域へ残り幅を割り当てる。

## 5. 保存設計

### 5.1 フォルダハンドル管理

File System Access API のフォルダハンドルは IndexedDB に保存する。

実装ファイル:

- `js/storage/folder-handle-db.js`

使用している IndexedDB:

- DB名: `MemoAppDB`
- Store名: `handles`

主なキー:

| 機能 | IndexedDBキー |
| --- | --- |
| メモ | `directoryHandle` |
| カレンダー | `calendarDirectoryHandle` |
| StudyVault | `studyVaultKnowledgeDirectoryHandle` |
| AGENT | `projectAgentDirectoryHandle` |

初回接続後、ブラウザ再起動時には保存済みハンドルの復元を試みる。権限が失効している場合は「前回のフォルダを再接続」を表示する。

### 5.2 メモ保存

保存先:

```text
standalone-js-app/record/memo/
```

メモ本文は1メモ1JSONで保存する。

例:

```json
{
  "id": "1773390764339",
  "title": "メモタイトル",
  "content": "本文",
  "groupId": "default",
  "orderInGroup": 0
}
```

グループ情報は `memo_groups.json` に保存する。

```json
{
  "groups": [
    {
      "id": "default",
      "name": "未分類",
      "color": "#64748b"
    }
  ]
}
```

主な仕様:

- 10秒間隔の自動保存あり。
- グループ作成、色設定、重複検知、削除に対応。
- グループ内順番は `orderInGroup` で管理する。
- File System Access API が使えない場合は旧救済として `localStorage` 保存へ退避する実装が残っている。

### 5.3 カレンダー保存

保存先:

```text
standalone-js-app/record/calendar/YYYY.json
```

年単位 JSON で管理する。

例:

```json
{
  "2026-07-09": {
    "workTime": "9:15~19:30",
    "breakTime": "1H",
    "memo": "作業メモ"
  }
}
```

主な仕様:

- `workTime` は `9:00~18:00` 形式。
- `breakTime` は `1H` または `0.45` 形式。
- 月合計は `作業時間 - 休憩時間` の実働時間で計算する。
- 日付メモは最大200文字。
- 旧 `localStorage` に残る `standAloneApp_calendarEntries` は、フォルダ接続時に年別JSONへ移行する。

### 5.4 StudyVault保存

保存先:

```text
standalone-js-app/knowledge-base/StudyVault/study-vault.json
```

データ形式:

```json
{
  "v": 6,
  "updatedAt": 1770000000000,
  "categories": [
    {
      "id": "category_1770000000000",
      "name": "AWS SAA",
      "createdAt": 1770000000000
    }
  ],
  "questions": [
    {
      "id": "study_1770000000000_xxxxx",
      "categoryId": "category_1770000000000",
      "prompt": "問題文",
      "choices": ["選択肢1", "選択肢2", "選択肢3", "選択肢4"],
      "explanations": ["選択肢1の説明", "選択肢2の説明", "選択肢3の説明", "選択肢4の説明"],
      "answerIndex": 0,
      "answerIndexes": [0],
      "answerHistory": [
        {
          "answeredAt": 1770000000000,
          "isCorrect": true,
          "selectedIndexes": [0]
        }
      ],
      "overallExplanation": "問題全体の説明",
      "overallExplanationImages": [
        {
          "path": "assets/udemy/7059657/1799112407/q-001-1.png",
          "alt": "",
          "mimeType": "image/png",
          "sourceUrl": "https://img-c.udemycdn.com/example.png"
        }
      ],
      "overallExplanationBlocks": [
        { "type": "text", "text": "アーキテクチャ図の解説" },
        { "type": "image", "path": "assets/udemy/7059657/1799112407/q-001-1.png" },
        { "type": "text", "text": "図の補足説明" }
      ],
      "source": {
        "provider": "udemy",
        "quizId": "7059657",
        "attemptId": "1799112407",
        "sourceNumber": 1
      },
      "createdAt": 1770000000000,
      "updatedAt": 1770000000000
    }
  ]
}
```

主な仕様:

- 問題登録ホームとカテゴリ別の回答画面を分離する。
- カテゴリの追加、選択、名称変更に対応する。
- 問題文、4〜6件の選択肢、各選択肢の補足説明、1件以上の正解を登録する。
- 単一正解と複数正解の両方に対応する。
- 各問題の回答日時、選択した選択肢、正誤を直近10回まで保持する。
- 回答履歴は古い順に保持し、11回目以降は最も古い履歴から削除する。
- 回答後に正誤、全選択肢の説明、問題全体の説明を表示する。
- 問題全体の説明では文章と画像の表示順を `overallExplanationBlocks` で保持する。
- Udemy由来の画像は `assets/udemy/{quizId}/{attemptId}/` 配下へ保存する。
- 問題削除とカテゴリ単位の問題演習に対応する。

### 5.5 AGENT保存

保存先:

```text
AGENTS.md
```

主な仕様:

- PJルートフォルダを接続する。
- 画面上で `AGENTS.md` を読み込み、編集、保存できる。
- Codexが実装時に見るべき暗黙ルールは `AGENTS.md` 1ファイルに統一する。

### 5.6 備忘録保存

現状:

- `standAloneApp_markdownNotes` として `localStorage` に保存。
- 初回生成ナレッジは `standAloneApp_generatedMarkdownNotesImportedV2` で取り込み済み判定を行う。

主な仕様:

- Markdown編集、プレビュー、分割表示。
- グループ作成、色設定、重複検知、削除。
- グループ内順番は `orderInGroup` で管理する。

注意:

備忘録は、メモ・カレンダー・StudyVault と同じファイル保存方式へ寄せる余地がある。AWS移行前またはアーカイブサイト化前に、保存先を `knowledge-base/notes` または `record` 配下へ統一するか判断する。

### 5.7 技術ブログ保存

保存先:

```text
knowledge-base/technical-blog/*.md
```

主な仕様:

- `knowledge-base/technical-blog` フォルダを初回接続する。
- フォルダハンドルを IndexedDB に保存し、ブラウザ再起動後に自動復元を試みる。
- 1記事1Markdownファイルとして、一覧、作成、編集、プレビュー、削除を行う。
- ブラウザ保存への自動退避は行わない。

### 5.8 ナレッジ保存

現状:

- `standAloneApp_knowledgeItems` として `localStorage` に保存。
- ファイル取り込み、手動追加、削除、全削除に対応。

注意:

最終的に技術アーカイブサイトへ展開する場合、ナレッジは Markdown または JSON ファイルとして `knowledge-base` 配下に保存する方が扱いやすい。

## 6. 主要データ一覧

| データ | 形式 | 保存場所 | 備考 |
| --- | --- | --- | --- |
| メモ | JSON | `record/memo/memo_*.json` | 1ファイル1メモ |
| メモグループ | JSON | `record/memo/memo_groups.json` | グループ色・名称 |
| カレンダー | JSON | `record/calendar/YYYY.json` | 年単位 |
| StudyVault | JSON | `knowledge-base/StudyVault/study-vault.json` | 問題集 |
| StudyVault画像 | PNG等 | `knowledge-base/StudyVault/assets/udemy/*` | Udemy解説画像 |
| AGENT指示 | Markdown | `AGENTS.md` | Codex実装ルール |
| Cursor原本 | Markdown | `knowledge-base/knowledge-md/*.md` | 原本扱い |
| 技術ブログ記事 | Markdown | `knowledge-base/technical-blog/*.md` | 1ファイル1記事 |
| ナレッジテンプレート | Markdown | `knowledge-base/templates/knowledge.md` | 技術アーカイブ用候補 |
| 作業報告書テンプレート | Excel | `report/format/作業報告書.xlsx` | PDF出力検討対象 |
| PJマップ | JSON | `data/project-flow-map/*.json` | 構成図表示用 |

## 7. 機能別詳細

### 7.1 メモ

責務:

- 日常メモの作成、編集、削除。
- グループ管理。
- ローカルJSONへの保存。

主な入力:

- タイトル
- 本文
- グループ

主な出力:

- `memo_*.json`
- `memo_groups.json`

### 7.2 備忘録

責務:

- Markdown形式の備忘録編集。
- プレビュー表示。
- GPT出力ナレッジの整理先として利用。

現状の課題:

- 保存がまだ `localStorage` 中心。
- 原本Markdownと整理後Markdownの役割分離をさらに明確化する余地がある。

### 7.3 カレンダー

責務:

- 日別作業時間の登録。
- 休憩時間の登録。
- 日別作業メモの登録。
- 月間実働時間の表示。

計算仕様:

```text
実働時間 = 作業時間の分数 - 休憩時間の分数
月間実働時間 = 表示月の日別実働時間合計
```

不正値は0分として扱い、`NaN時間NaN分` を表示しない。

### 7.4 技術ブログ

責務:

- 公開候補となる技術記事の作成、編集、削除。
- Markdownの編集、プレビュー、分割表示。
- 接続した技術ブログフォルダ内の記事一覧表示。

### 7.5 ナレッジ

責務:

- ファイル取り込み。
- 手動ナレッジ追加。

現状の上限:

- 最大200件まで保持。

### 7.6 StudyVault

責務:

- 覚えたい4〜6択問題の登録。
- カテゴリ別の問題管理と演習。
- 単一正解・複数正解の判定。
- 選択肢別説明、問題全体の説明、解説画像の表示。

最小機能:

- 問題登録
- 問題一覧
- 回答
- 正誤表示
- 前後移動
- 削除

#### 7.6.1 Udemy to StudyVault Chrome拡張

現行バージョン: `0.4.3`（Manifest V3）

配置場所:

```text
tools/udemy-studyvault-extension/
```

目的:

- Udemyの演習テスト結果画面から、StudyVaultへ登録する問題データをJSONで出力する。
- 問題文、4〜6件の選択肢、正解、各選択肢の説明、問題全体の説明を取得する。
- 単一正解と複数正解を `answerIndexes` として取得する。
- Udemy CDN上の解説画像をBase64形式でJSONへ埋め込む。
- 解説内の文章と画像の順番を `overallExplanationBlocks` として保持する。

構成:

| ファイル | 責務 |
| --- | --- |
| `manifest.json` | Manifest V3、対象URL、Udemy CDNへのアクセス権限を定義する |
| `content.js` | 結果画面の展開、DOM解析、画像取得要求、JSONダウンロードを行う |
| `parser.js` | 画面テキストを問題、選択肢、正解、説明へ分割する |
| `background.js` | Udemy CDN画像を取得し、Data URLへ変換する |
| `styles.css` | JSON出力ボタンと状態表示を定義する |

処理フロー:

```mermaid
flowchart LR
    U["Udemy試験結果画面"] --> C["Chrome拡張: DOM・テキスト解析"]
    C --> I["Udemy CDN画像取得"]
    C --> J["StudyVault用JSON"]
    I --> J
    J --> V["取込内容を検証"]
    V --> S["study-vault.jsonへ追加・置換"]
    V --> A["assets/udemyへ画像保存"]
```

出力JSON:

- `format` は `study-vault-udemy-export` とする。
- `questions[].overallExplanationImages` に画像本体、MIMEタイプ、元URLを保持する。
- `questions[].overallExplanationBlocks` は `{type: "text"}` と `{type: "image", imageIndex: N}` の配列とする。
- 画像位置をDOMから特定できない場合、「アーキテクチャ図の解説」見出し直下への配置を試みる。
- 最終問題では「結果の概要に戻る」以降のUdemy画面情報を取り込まない。
- 解析警告と調査用の `diagnostics` を出力し、Udemy側のDOM変更を調査できるようにする。

取込処理:

```bash
node scripts/import-study-vault-udemy-json.js <入力JSON> \
  --category="AWS SAA"
```

カテゴリ内の既存問題を検証済みJSONで置き換える場合:

```bash
node scripts/import-study-vault-udemy-json.js <入力JSON> \
  --category="AWS SAA" \
  --replace-category
```

取込時は次を行う。

- JSON形式、問題数、選択肢数、正解番号、画像Data URLを検証する。
- 画像を `assets/udemy/{quizId}/{attemptId}/` へ展開する。
- 画像番号をローカル画像パスへ変換し、文章と画像の表示順を維持する。
- `--replace-category` 使用時は既存の問題IDと作成日時を可能な限り維持する。
- 書き換え前の `study-vault.json` を `.backups/` 配下へ自動バックアップする。

運用手順:

1. `chrome://extensions` でデベロッパーモードを有効にする。
2. `tools/udemy-studyvault-extension` をパッケージ化されていない拡張機能として読み込む。
3. 拡張機能更新後は、拡張機能とUdemy結果画面を再読み込みする。
4. 結果画面右下の「StudyVault用JSONを出力」を押す。
5. 出力件数、画像件数、警告、解説順序を検証してからStudyVaultへ取り込む。

制約:

- Udemyへログイン済みのChrome上で実行する。
- UdemyのDOM変更により抽出条件の調整が必要になる場合がある。
- 取得した問題・画像の利用範囲は、Udemyの利用条件と著作権上の制約を考慮する。

### 7.7 AGENT

責務:

- Codexに常に見てほしい実装ルールを編集する。
- ユーザーが過去にやり直しを求めた点や、根底ルールを保存する。

### 7.8 PJマップ

責務:

- JSON定義から構成図やノード一覧を表示する。
- Mermaidやグラフ定義を確認する。

現状:

- `data/project-flow-map/project-flow-map.json` などを利用する。
- `fetch` でJSONを読み込むため、`file://` 環境で制約が出る場合はファイル選択によるフォールバックを使う。

## 8. 外部依存

### 8.1 ブラウザAPI

- File System Access API
- IndexedDB
- localStorage
- FileReader
- Fetch API

### 8.2 ブラウザ拡張

- Chrome Extension Manifest V3
- Chrome Runtime Messaging
- Udemy結果画面およびUdemy CDNへのホスト権限

### 8.3 将来検討中の外部処理

- ExcelテンプレートからPDF出力するサーバレスAPI
- 静的Webホスティング
- 技術アーカイブサイト生成

## 9. AWS移行前の整理ポイント

### 9.1 静的ホスティングでそのまま載せやすい部分

- 画面UI
- カレンダー表示・計算
- メモ編集UI
- StudyVault UI
- PJマップ表示

### 9.2 静的ホスティング時に再設計が必要な部分

| 項目 | 理由 | 方針候補 |
| --- | --- | --- |
| ローカルファイル保存 | AWS上のWebアプリはプロジェクト内ファイルへ直接保存できない | File System Access API継続、またはS3/DynamoDB保存へ移行 |
| ExcelからPDF出力 | ブラウザだけでExcelテンプレート再現PDFは難しい | Lambda等に切り出す |
| 備忘録・ナレッジの `localStorage` | 端末依存でアーカイブ化しにくい | Markdown/JSONファイル化、またはクラウドDB化 |

### 9.3 PDF出力の想定構成

ExcelテンプレートからPDFを生成する場合、静的ホスティングのみでは難しい。

候補構成:

```mermaid
flowchart LR
    Browser["静的Webアプリ"] --> API["API Gateway"]
    API --> Lambda["Lambda: Excel反映・PDF生成"]
    Lambda --> Template["テンプレート取得"]
    Lambda --> PDF["PDF生成"]
    PDF --> Browser
```

この場合も、メモやカレンダーの基本保存方式をどうするかは別判断とする。

## 10. 現状の課題・改善候補

優先度高:

- 備忘録をファイル保存方式へ寄せる。
- ナレッジを `knowledge-base` 配下の Markdown / JSON として永続化する。
- ExcelテンプレートPDF出力を静的内処理にするか、Lambdaに切り出すか決める。

優先度中:

- カレンダーJSONから作業報告書用データを抽出する共通関数を作る。
- StudyVaultに正答率、間違えた問題、覚えたい問題フラグを追加する。
- Cursorチャット原本Markdownと整理済みナレッジの対応関係をメタ情報で残す。

優先度低:

- PJマップの読み込み方式を `file://` とホスティング両対応で整理する。
- 色タグ設定をファイル保存へ移行する。

## 11. ビルド・確認手順

JavaScriptを変更した場合は、次を実行する。

```bash
node standalone-js-app/scripts/bundle-app.js
node --check standalone-js-app/app.js
```

本設計書のみを変更した場合、`app.js` の再生成は不要。

## 12. 今後の設計書分割案

AWS移行検討を進める場合、次の設計書へ分割する。

- `standalone-app-design.md`: 現行スタンドアロン版設計
- `aws-migration-design.md`: AWS移行後の構成設計
- `storage-migration-design.md`: ローカルファイル保存からクラウド保存への移行設計
- `report-pdf-design.md`: 作業報告書PDF出力設計
- `knowledge-archive-design.md`: 技術アーカイブサイト設計
