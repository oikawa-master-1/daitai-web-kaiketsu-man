# だいたいWebで解決するマン

日本語の便利ツールと使い方をまとめるWebサイトです。公開用トップをTypeScript・React・Next.jsのstatic exportで実装しています。左メニューからツールへ移動できます。トップは最近のメモ・予定・支出と任意の月予算による状況を示すダッシュボードへ変更しました。一般ガイドとお知らせも引き続き掲載します。本文先頭の「ホーム」「技術ノート」から、記録の画面とnote記事一覧を切り替えます。技術ノートは実URL未登録のため初期0件です。メモ・カレンダー・支出管理・学習ノート・文字数カウント・JSON整形の公開6ツールを実装しています。メモは階層一覧・広い編集領域・手動の並び順を備えます。メモ画面を開いている間は10分ごとに変更を自動保存します（手動保存も継続）。追加4ツールは単体テスト・型検査・静的ビルドとローカルChromeで受入確認済みです。

公開先はS3＋CloudFrontです。β配信基盤のAWS CDK v2（Python）コードは [infrastructure/](infrastructure/) にあります。東京リージョンのCDKToolkitを作成済みです。GitHub Actionsの定義と、[初回デプロイの手順](docs/AWS初回デプロイとCI運用.md)を用意しています。配信スタックの適用とサイト公開はこれからです。ローカル検証手順は[AWS構成案](docs/AWS構成案.md#ローカルでcdkを確認する)、選定理由は[意思決定台帳](docs/decisions/技術選定一覧.md)を参照してください。

## 公開用ビルド

Node.js・npmと開発用キャッシュはこのPJ内で管理します。版の正本は`frontend/.nvmrc`です。次のコマンドを**リポジトリルート**で実行してください。Nodeが未取得ならラッパーが先に公式配布を用意するため、OS側のNodeやHomebrew・nodenv・シェル設定は変更しません。

```bash
./scripts/npm.sh ci
./scripts/npm.sh test
./scripts/npm.sh run typecheck
./scripts/npm.sh run build
```

`npm ci`自体がNodeをインストールするわけではありません。Nodeはラッパーの事前処理、依存ライブラリは`ci`で用意します。対応OSと配置・再取得の詳細は[ローカル開発環境](docs/frontend/ローカル開発環境.md)を参照してください。

`frontend/out/`の**中身だけ**を配信します。`frontend/`全体、設計資料、旧アプリ、個人の保存データはアップロードしません。静的HTMLの出力なので本番常駐Next.jsサーバーは不要です。

公開先のHTTPSオリジンが決まったら、ビルド環境の`NEXT_PUBLIC_SITE_URL`へ設定します。パスや末尾のクエリは含めません。未設定時は仮ドメイン・canonicalを生成せず、noindex・robotsのクロール停止を出力します。設定すると公開ページのcanonical・OGP URL・サイトマップを生成します。6ツールは公開先設定時に検索対象へ含めます。公開元設定時のcanonical・サイトマップ11URLと、未設定時の全体noindexを確認済みです。

CDKでは、CloudFront Functionで `/tools/memo/` などのURLを実際の `index.html` に対応させ、存在しないページにはHTTP 404を返すよう定義しています。公開時の詳細は[URL・SEO方針](docs/公開URLとSEO方針.md)を参照してください。

## 画面の確認（任意）

ビルド後、リポジトリルートで`./scripts/npm.sh run preview`を実行すると静的成果物を確認できます（Python 3が必要）。ソースを変更しながら確認する場合は`./scripts/npm.sh run dev`を使います。これらは開発・確認用で、本番運用の必須サーバーではありません。

## ソースと旧実装

公開用の正本は`frontend/src/`です。`frontend/index.html`・`js/`・`app.js`・`style.css`は移行前の9機能の実装を保持するもので、公開用ビルドから参照していません。新しい公開版の6ツールは`frontend/src/components/tools/`へ別実装しています。旧JavaScriptだけを変更した場合の生成手順は以下です。

```bash
./scripts/npm.sh exec --call="node scripts/bundle-app.js"
./scripts/npm.sh exec --call="node --check app.js"
```

## データと表示設定

公開版の方針は利用者データをIndexedDB、表示設定をlocalStorageへ保存する方式です。左メニュー・トップの支出カードの表示設定はlocalStorage、メモ・カレンダー・収支記録・学習問題をIndexedDBへ保存します（DB version 3、月予算はexpense-settings）。文字数カウント・JSON整形の入力と結果はメモリ上だけで扱い、永続保存・外部送信しません。JSONはツール別version 1で、収支JSONには任意の月予算も含めます。同じID/日付を更新し、ほかの既存記録を残して復元します。旧データの自動移行は行いません。個人・案件データ・記入済み帳票をGitや公開物に含めません。

## 設計資料

- [ローカル開発環境](docs/frontend/ローカル開発環境.md)
- [承認済みデザイン・完成イメージ](docs/frontend/画面デザイン.md)
- [メモとカレンダーの仕様](docs/frontend/メモとカレンダー設計.md)
- [残り4ツールの仕様](docs/frontend/残り4ツール設計.md)
- [プライバシーの設計方針](docs/frontend/プライバシー方針.md)
- [公開技術ノートの登録・運用](docs/frontend/公開技術ノート運用.md)
- [トップダッシュボードの仕様](docs/frontend/トップダッシュボード設計.md)
- [公開トップの実装設計](docs/frontend/トップページ実装設計.md)
- [機能設計書](docs/frontend/機能設計書.md)
- [アーキテクチャ設計書](docs/frontend/アーキテクチャ設計書.md)
- [設計資料一覧](docs/資料一覧.md)
