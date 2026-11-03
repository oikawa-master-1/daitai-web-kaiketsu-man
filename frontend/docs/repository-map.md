# リポジトリマップ

確認日：2026-11-03。開発正本は次のローカルクローンです。

```text
${PROJECT_ROOT}
```

旧`standalone-js-app/`は`frontend/`へ物理改名しました。現在のフロントは素のJavaScriptです。Next.js・React・TypeScriptへの移行とPythonバックエンドの実装は未実施です。[意思決定台帳](decisions/README.md)に選定理由を記録しています。

## 実在する配置

リンクはこの資料から現物を開くための相対パスです。個人データのファイル名や内容は列挙しません。

| 実在するファイル・フォルダ | 役割・編集先 |
| --- | --- |
| [リポジトリルート](../../) / [README](../../README.md) | 開発するクローンと入口 |
| [AGENTS.md](../../AGENTS.md) / [作業者定義](../../.codex/agents/) | 共通作業ルールと役割 |
| [frontend](../) / [index.html](../index.html) / [style.css](../style.css) | 現行アプリの画面とCSS |
| [分割ソースjs](../js/) / [main.js](../js/main.js) | 現行ロジックの正本 |
| [features](../js/features/) / [storage](../js/storage/) / [config](../js/config/) | 機能・ファイル接続・設定 |
| [app.js](../app.js) / [bundle-app.js](../scripts/bundle-app.js) | 生成済み実行物と生成スクリプト。app.jsは直接編集しない |
| [record](../record/) | メモ・カレンダー・支出など。利用データはGit・公開成果物へ含めない |
| [knowledge-base](../knowledge-base/) | 学習問題・個人記事等。公開用コンテンツと混同しない |
| [data](../data/) / [report/format](../report/format/) | 補助データ・既存帳票素材。存在しても全体を公開してよいとは扱わない |
| [補助ツール](../tools/) / [リポジトリscripts](../../scripts/) | 取り込み等の開発補助 |
| [docs索引](README.md) / [diagrams](diagrams/) | 現行設計・将来案・編集可能な図 |
| [意思決定](decisions/README.md) / [残課題](remaining-tasks.md) | 判断理由と実装進捗を分離 |

現在のビルド確認はリポジトリルートから`node frontend/scripts/bundle-app.js`、`node --check frontend/app.js`です。

## 将来予定・未作成

以下は現物へのリンクではありません。実装時に配置を確定し、この資料を更新します。

| 予定パス・要素 | 状態 |
| --- | --- |
| `frontend/package.json`、`next.config.*` | Next.js移行で用意する予定。現在は未作成 |
| `frontend/app/`または`frontend/src/app/` | ページ・共通レイアウトの候補。具体配置は未決定 |
| `frontend/out/` | `output: 'export'`採用後の静的出力先。現在は未生成 |
| `backend/` | 将来Python処理を置く候補。βにAPIは不要、現在は未作成 |
| `infrastructure/` | IaCを採用する場合の候補。ツール・実装は未決定 |

`standalone-app-design.md`と`github-project-setup-log.md`には当時の名前・Google Drive側パスを履歴として残しています。現在の開発先や起動パスには使用しません。
