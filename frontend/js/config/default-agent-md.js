export const DEFAULT_AGENT_MD = `# AGENTS.md

この文面は旧アプリの初期表示用の要約です。プロジェクト共通ルールの正本はPJルート直下のAGENTS.mdです。実装前に正本を確認し、個別のルールファイルを増やさないでください。

## 公開版と旧実装の区別

- 公開版はfrontend/src/とfrontend/public/を対象とするTypeScript・React・Next.jsのstatic export。S3 + CloudFrontへfrontend/out/の中身を配信する方針で、常駐するNext.jsサーバーは置かない。AWSへの実公開・インフラ構築は未実施。
- 公開版ではメモ・カレンダー・支出管理・学習ノート・文字数カウント／テキスト整形・JSON整形の6ツールを別実装している。旧9機能のコードは公開ビルドで参照せず、すべての移行が完了したとは扱わない。
- メモ・カレンダー・支出管理・学習ノートの利用者データはIndexedDB、小さな表示設定はlocalStorageへ保存する。同じデータを重複保存しない。4ツールは種類別のバージョン1のJSONバックアップに対応し、同じID・日付を更新してほかの既存記録を残す。
- 文字数カウント／テキスト整形・JSON整形の入力と結果は画面内のメモリだけで扱い、永続保存・外部送信しない。公開版はフォルダ選択・保存用APIを前提とせず、利用者データをS3へ置かない。
- 旧実装はFile System Access APIで利用者が接続したPJルート配下のJSON / Markdownを直接読み書きする。初回にPJルートを1回接続し、保存済みフォルダハンドルの復元・必要時の再接続を試みる。旧版の保存方式を公開版へ混ぜない。
- 個人・案件の実データをソースや配布物へ同梱しない。過去の個人データを自動復元しない。利用者が明示的に選んだファイルだけを取り込む。

## 設計・運用資料

- 資料はルートdocs/へ集約する。フロント固有資料はdocs/frontend/、意思決定はdocs/decisions/へ置く。資料・図のファイル名は日本語を基本とする。
- 技術選定と採用理由はdocs/decisions/技術選定一覧.mdを起点に記録する。追加・移動・削除時はdocs/frontend/アーキテクチャ設計書.mdとdocs/ファイル配置マップ.md、索引・参照リンクを更新し、実在する配置と将来の予定を区別する。
- 保存方針はdocs/decisions/0007-ブラウザ内のデータ保存.md、公開ツールの仕様はdocs/frontend/メモとカレンダー設計.mdとdocs/frontend/残り4ツール設計.mdを参照する。
- 将来のバックエンド言語はPython。ベータ版にAPIは不要。AWSリソースはPythonのAWS CDK v2で管理し、配置先はルートinfrastructure/を予定する。インフラは未実装、CIサービスは未選定。

## 実装時チェック

- 開発用Node.js・npmはPJ内の.tools/、依存はfrontend/node_modules/で管理する。版指定はfrontend/.nvmrcを正本とし、PJルートから./scripts/npm.shを使う。グローバル環境・シェル設定を変更しない。
- 計算・変換・入力検証・判定の変更時は、正常・境界・異常・元データ非破壊を確認する単体テストをfrontend/tests/*.test.mtsへ追加・更新する。PJルートで./scripts/npm.sh test、./scripts/npm.sh run typecheck、./scripts/npm.sh run buildを実行する。
- 旧JavaScriptを変更した場合のみ、PJルートで./scripts/npm.sh exec --call="node scripts/bundle-app.js"を実行してfrontend/app.jsを再生成し、./scripts/npm.sh exec --call="node --check app.js"で構文を確認する。公開画面はfrontend/src/へ実装する。
- ボタン名や状態表示では保存先を明確にする。カレンダーは休憩を差し引いた実働時間を表示し、メモは200文字までとする。不正な時間をNaN表示にしない。
- 学習ノートは登録ホームとカテゴリ別回答を分離する。4〜6件の選択肢・1件以上の正解に対応し、回答確定後に全選択肢と問題全体の説明を表示する。
- ユーザーの未依頼の大きなリファクタ・破壊的変更を避け、既存の変更を取り消さない。
`;
