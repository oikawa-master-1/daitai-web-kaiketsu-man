# だいたいWebで解決するマン

スタンドアロン運用を前提にした個人用Webアプリです。

GitHubリポジトリ:

```text
git@github.com:${GITHUB_OWNER}/daitai-web-kaiketsu-man.git
```

## 起動方法

通常利用は次のHTMLをブラウザで開きます。

```text
standalone-js-app/index.html
```

初回利用時はアプリ左上の「PJ一括接続」から、このプロジェクトルート `standalone-js-app_v1` を選択します。

## 保存方針

- アプリは常駐サーバーを前提にしません。
- File System Access API で、選択済みPJルート配下へJSON/Markdownを保存します。
- メモ、カレンダー、支出管理、StudyVaultなどの実データは個人情報を含み得るため、Git管理から除外します。

## 開発メモ

分割ソースを更新した後は、単一ファイル版を生成します。

```bash
node standalone-js-app/scripts/bundle-app.js
node --check standalone-js-app/app.js
```

詳細な実装ルールは `AGENTS.md` を参照してください。
