# Gitリポジトリ管理

このプロジェクトは、Google Drive上の次のフォルダを正としてGit管理する。

```text
${PROJECT_ROOT}
```

GitHubリポジトリ:

```text
git@github.com:${GITHUB_OWNER}/daitai-web-kaiketsu-man.git
```

## ブランチ方針

### main

本番相当の安定ブランチ。

- 動作確認済みの状態だけを置く。
- AWSへ本番デプロイする場合は `main` を接続する。
- 直接作業せず、基本は `dev` からマージする。

### dev

次回リリース候補の統合ブランチ。

- 複数の作業ブランチをまとめる場所。
- `node standalone-js-app/scripts/bundle-app.js` と `node --check standalone-js-app/app.js` を通してから `main` へ反映する。
- AWSで検証環境を作る場合は `dev` を接続する。

### feature/*

機能追加・修正の作業ブランチ。

命名例:

```text
feature/expense-export
feature/aws-news-import
fix/calendar-display
docs/git-setup
```

作業の流れ:

```bash
git switch dev
git pull
git switch -c feature/example

# 編集
node standalone-js-app/scripts/bundle-app.js
node --check standalone-js-app/app.js

git add .
git commit -m "Add example feature"
git push -u origin feature/example
```

## Git管理対象

GitHubにはアプリ本体・開発用ソース・設計ドキュメントを置く。

主な管理対象:

- `AGENTS.md`
- `README.md`
- `standalone-js-app/index.html`
- `standalone-js-app/style.css`
- `standalone-js-app/app.js`
- `standalone-js-app/js/**`
- `standalone-js-app/scripts/**`
- `standalone-js-app/docs/**`
- `standalone-js-app/tools/**`

主な除外対象:

- `standalone-js-app/record/**/*.json`
- `standalone-js-app/knowledge-base/StudyVault/study-vault.json`
- `standalone-js-app/knowledge-base/StudyVault/assets/**`
- `standalone-js-app/knowledge-base/**/*.backups/**`
- 個人メモ、カレンダー、支出、学習データ、出力済みレポート

## AWSデプロイ方針

このアプリは静的HTML/CSS/JSなので、最初のAWSデプロイ先は AWS Amplify Hosting が扱いやすい。

想定構成:

```text
GitHub
  main  -> Amplify 本番環境
  dev   -> Amplify 検証環境
```

GitHubへpushするとAmplifyが自動で取得し、ビルド・デプロイする。

このプロジェクトでは常駐サーバーを前提にしないため、まずは静的ホスティングとして公開する。将来バックエンドが必要になった場合だけ、API Gateway + Lambda、S3 + CloudFront、Cognitoなどを追加検討する。
