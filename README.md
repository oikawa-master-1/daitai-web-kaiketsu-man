# だいたいWebで解決するマン

複数のツールと公開記事を扱うWebアプリです。現行は移行前のHTML・CSS・JavaScript実装を保持しています。

目標構成はフロントエンドにTypeScript・React・Next.jsの静的exportを使い、S3・CloudFrontへ配信する方式です。将来APIが必要になった時点でPythonによるバックエンドを検討します。これらの移行・AWS公開・APIは未実装です。選定理由や構成変更の判断は[意思決定台帳](docs/decisions/技術選定一覧.md)に都度記録し、現行配置は[リポジトリ構成図](docs/ファイル配置マップ.md)で確認します。

GitHubリポジトリ:

```text
git@github.com:${GITHUB_OWNER}/daitai-web-kaiketsu-man.git
```

## 現行実装の起動方法（移行前）

移行前の現行実装は、次のHTMLをブラウザで開いて利用できます。

```text
frontend/index.html
```

初回利用時はアプリ左上の「PJ一括接続」から、このプロジェクトルート `daitai-web-kaiketsu-man` を選択します。

## 保存方針

- 目標の公開構成は静的exportとし、βの基本機能にアプリ用常駐サーバーやAPIを追加しません。将来のAPI導入を禁止するものではありません。
- File System Access API で、選択済みPJルート配下へJSON/Markdownを保存します。
- メモ、カレンダー、支出管理、StudyVaultなどの実データは個人情報を含み得るため、Git管理から除外します。

## 開発メモ

移行前の分割JavaScriptソースを更新した後は、既存の単一ファイル版を生成します。Next.jsのビルドが導入済みという意味ではありません。

```bash
node frontend/scripts/bundle-app.js
node --check frontend/app.js
```

接続するのは `frontend` 自体ではなく、`AGENTS.md` と `frontend/` があるリポジトリルートです。改名後に接続が切れた場合は同じルートへ再接続してください。既存のJSON・Markdownは `frontend/` 配下へそのまま移しており、保存データを初期化する必要はありません。

詳細な実装ルールは `AGENTS.md` を参照してください。

## 設計資料

- [機能設計書](docs/frontend/機能設計書.md)
- [アーキテクチャ設計書](docs/frontend/アーキテクチャ設計書.md)
- [図の一覧・VS Codeでの編集方法](docs/資料一覧.md)

## 初期データ

個人の保存データ・案件資料・記入済み帳票は含めません。PJマップは未設定から開始し、必要なJSONは利用者が選択します。保存先の空プレースホルダと汎用テンプレートのみを管理します。
