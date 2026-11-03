# 設計資料

2026-10-30時点のGitクローンの実装をもとに整理し、2026-11-03の`frontend/`への物理改名と技術選定を反映した資料です。現在は素のJavaScriptで、React・Next.js・TypeScriptへの移行とPythonバックエンドの実装は未実施です。

| 資料 | 内容 |
| --- | --- |
| [リポジトリマップ](repository-map.md) | 実パス・実在ファイルのリンク・将来予定の区別 |
| [意思決定台帳](decisions/README.md) | 技術・AWSサービス・配置の選定理由と代替案・状態 |
| [記録テンプレート](decisions/template.md) | 新しい技術判断の記録用 |
| [機能設計書](functional-design.md) | 9タブの機能・入力制約・保存・操作確認観点 |
| [アーキテクチャ設計書](architecture-design.md) | モジュール構成・起動・接続・永続化・依存・改善候補 |
| [既存総合設計書](standalone-app-design.md) | 過去時点の設計・将来構想を含む既存資料 |
| [Git管理](git-repository-management.md) | リポジトリ管理方針 |
| [GitHub初回設定ログ](github-project-setup-log.md) | 初回セットアップの記録 |

## 図の一覧

| 図 | 編集・閲覧用ファイル |
| --- | --- |
| 現行アーキテクチャ | [architecture.drawio.svg](diagrams/architecture.drawio.svg) |
| 起動シーケンス | [startup-sequence.drawio.svg](diagrams/startup-sequence.drawio.svg) |
| PJ接続・再接続 | [project-connect-sequence.drawio.svg](diagrams/project-connect-sequence.drawio.svg) |
| メモ保存 | [memo-save-sequence.drawio.svg](diagrams/memo-save-sequence.drawio.svg) |
| StudyVault回答・判定 | [study-answer-sequence.drawio.svg](diagrams/study-answer-sequence.drawio.svg) |

## VS Codeでの利用

拡張機能 **Draw.io Integration**（ID `hediet.vscode-drawio`）を使います。

1. GitクローンのリポジトリフォルダをVS Codeで開きます。
2. このフォルダの `functional-design.md` または `architecture-design.md` を開き、コマンド「Markdown: Open Preview to the Side」で本文と図をプレビューします。
3. `diagrams/` の `.drawio.svg` を開くと、draw.ioの編集画面を利用できます。通常の画像表示になった場合は「Reopen Editor With…」からDraw.ioのエディターを選択します。
4. 図を編集して保存します。SVGに編集データが内包されているため、Markdown用画像の別書き出しは不要です。
5. 図と設計書を一緒にGitで管理します。別PCでは同じ拡張機能を導入し、Gitから図を取得します。

`.drawio.svg` はSVG画像であり、編集用のmxfile XMLも内包します。画像最適化ツールなどで編集用メタデータを削除しないでください。同じ図を複数人が同時編集するとXML競合を解消しにくいため、担当を分けます。

この図は設計資料です。アプリの「PJマップ」が読み込むJSONとは別形式で、アプリへの組み込みや画面機能の追加は行っていません。

拡張機能の仕様: [公式Marketplace](https://marketplace.visualstudio.com/items?itemName=hediet.vscode-drawio)、[開発元README](https://github.com/hediet/vscode-drawio)。


## AWS公開・フォルダ・SEOの運用案（2026-11-02追加）

2026-11-03にCloudFront標準ドメインでβ公開を進める方針を決定しました。公開・計測の実施や独自ドメイン取得はまだ行っていません。現行のスタンドアロン構成や保存方式は変更していません。

| 資料 | 内容 |
| --- | --- |
| [AWS公開構成案](aws-architecture-proposal.md) | βのS3・CloudFront構成と、将来の独自ドメイン案の区別 |
| [公開に向けた残課題](remaining-tasks.md) | β公開方針・利用状況の観測・将来の独自ドメイン検討と完了条件の正本 |
| [フォルダ構成・運用ルール](folder-operations.md) | 現行配置、正本・生成物、公開用ファイルの分離 |
| [公開URL・SEOの方針](seo-url-policy.md) | ツール説明・記事のURL設計と公開前の確認 |
| [AWS構成図](diagrams/aws-architecture-proposal.drawio.svg) | 将来の独自ドメイン案を含む参考図。Route 53・ACMはβで不要。VS Codeで編集可能 |
