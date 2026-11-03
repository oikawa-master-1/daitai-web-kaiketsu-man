# Gitリポジトリ管理

開発正本はローカルにクローンした次のリポジトリです。Google Drive側は明示依頼がある場合だけ更新する別コピーです。

```text
${PROJECT_ROOT}
```

2026-11-03にアプリ配置を`frontend/`へ改名しました。[実在配置](repository-map.md)と[意思決定](decisions/README.md)を参照してください。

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
- `node frontend/scripts/bundle-app.js` と `node --check frontend/app.js` を通してから `main` へ反映する。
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
node frontend/scripts/bundle-app.js
node --check frontend/app.js

git add .
git commit -m "Add example feature"
git push -u origin feature/example
```

## Git管理対象

GitHubにはアプリ本体・開発用ソース・設計ドキュメントを置く。

主な管理対象:

- `AGENTS.md`
- `README.md`
- `frontend/index.html`
- `frontend/style.css`
- `frontend/app.js`
- `frontend/js/**`
- `frontend/scripts/**`
- `frontend/docs/**`
- `frontend/tools/**`

主な除外対象:

- `frontend/record/**/*.json`
- `frontend/knowledge-base/StudyVault/study-vault.json`
- `frontend/knowledge-base/StudyVault/assets/**`
- `frontend/knowledge-base/**/*.backups/**`
- 個人メモ、カレンダー、支出、学習データ、出力済みレポート

## AWSデプロイ方針

2026-11-03時点の採用方針はS3・CloudFront標準URLでのβ公開です。デプロイ・CI接続は未実施であり、pushだけで公開される設定はまだありません。[構成案](aws-architecture-proposal.md)・[残課題](remaining-tasks.md)を参照してください。

過去資料ではAmplify Hostingとブランチ連動を候補にしていましたが、現在の採用方針ではありません。将来バックエンドを追加する場合の言語はPython、Lambda等の実行基盤は候補です。現時点のβにAPIは不要です。
