# だいたいWebで解決するマン

日常の記録や開発作業に使える、登録不要・無料のWebツール集です。自分用のスタンドアロンツールを出発点に、Webサービスの設計・公開・運用を経験するために開発しています。

**公開サイト：<https://d25k9wkwlac715.cloudfront.net/>**

18種類のツールと、職務経歴を整理する「自己研究」を提供しています。フロントエンドはNext.jsの静的エクスポート、配信は非公開のS3とCloudFrontを利用しています。アプリケーション用のバックエンドやユーザー登録はありません。

## 提供している機能

| カテゴリー | ツール |
| --- | --- |
| 生活・タスク管理 | メモ、カレンダー、支出管理、今日の作業クエスト |
| 開発・プログラミング | JSON整形、SQL整形、YAML整形・検証、ファイルDiff、JWTデコード |
| 変換・生成 | テキスト整形、Base64変換、UUID生成、パスワード生成 |
| 学習・勉強 | 学習ノート |
| 遊び・ランダム | ルーレット、昼メシ裁判 |
| 画像・クリエイティブ | アスキーアート（AA）作成 |
| 文書作成・テキスト編集 | マークダウンエディタ |

[ツール一覧](https://d25k9wkwlac715.cloudfront.net/tools/)から各機能を利用できます。

- メモ・Markdown文書はグループで整理でき、編集・プレビュー・バックアップなどに対応しています。
- カレンダーは予定と実働時間、支出管理は収支明細・月予算・グラフを扱います。
- 学習ノートはカテゴリ別の問題登録・演習、複数正解の判定と解説表示に対応しています。
- トップページには保存済みのメモ・予定・支出の一部を表示し、作業を再開できます。
- サイドバーのツールは並び替えでき、表示順をブラウザ内に保存します。

別セクションの[職務経歴管理](https://d25k9wkwlac715.cloudfront.net/self-research/career/)では、勤務先と複数の案件、担当工程・使用技術・実績などを登録し、時系列で確認できます。JSONバックアップに対応しています。Excel・PDF・Wordへの出力、AI分析、性格診断との連携は未実装です。

## 技術構成

| 領域 | 採用技術・方式 |
| --- | --- |
| フロントエンド | TypeScript、React、Next.js App Router |
| スタイル | CSS・CSS Modules |
| 配信成果物 | `output: 'export'` による静的HTML・JavaScript・画像 |
| データ保存 | IndexedDB、localStorage（機能別の保存先は下記） |
| AWS配信基盤 | S3、CloudFront、Origin Access Control、CloudFront Functions |
| インフラ定義 | AWS CDK v2（Python） |
| CI/CD | GitHub Actions、GitHub OIDCによるAWS一時認証 |
| 検証 | Node.js標準のテストランナー、TypeScript型チェック、Next.jsビルド、Pythonのインフラテスト |
| アクセス解析 | Google Analytics 4 |

```mermaid
flowchart LR
    Dev[devで開発] --> PR[PR・CIで検証]
    PR --> Main[mainへマージ]
    Main --> Actions[GitHub Actionsから手動配信]
    Actions -->|OIDC認証| S3[非公開S3]
    Browser[ブラウザ] --> CF[CloudFront / HTTPS]
    CF -->|OAC| S3
    Browser --> Storage[IndexedDB / localStorage]
```

本番で常駐するNext.jsサーバーや、利用者データを保存するサーバーDBは設けていません。PythonはAWS CDKによるインフラ定義・検証に使用しており、アプリのAPI実装には使用していません。

## データの扱い

| 保存先 | 対象 |
| --- | --- |
| IndexedDB | メモ、カレンダー、支出管理、学習ノート、マークダウンエディタのデータ |
| localStorage | サイドバーなどの表示設定、今日の作業クエスト、職務経歴管理のデータ |
| 画面を開いている間のメモリ | 整形・変換・生成ツール、ファイルDiff、ルーレット、昼メシ裁判、AA作成の入力・結果 |

利用者が入力した記録を、サイトのサーバーへ保存・同期する機能はありません。メモ・カレンダー・支出管理・学習ノート・マークダウンエディタ・職務経歴管理はJSONバックアップに対応し、マークダウンエディタはMDファイルの読み込み・書き出しもできます。

ブラウザ内の保存データは端末・ブラウザ・サイトのオリジンに依存し、別環境へ自動同期されません。サイトデータの削除などで失われるため、大切な記録はバックアップが必要です。ブラウザ保存は暗号化保存を意味せず、共有端末での利用にも注意が必要です。

アクセス状況の分析にはGA4を使用していますが、ツールの入力文章・ファイル内容・保存済み記録を解析イベントに含める設計ではありません。Markdownの外部画像を利用者が許可して表示する場合など、機能によって外部への通信が発生するため、サイト全体について「通信が一切ない」とは扱っていません。詳細は[公開プライバシーポリシー](https://d25k9wkwlac715.cloudfront.net/privacy/)と[プライバシー設計方針](docs/frontend/プライバシー方針.md)を参照してください。

このリポジトリには、利用者の保存データ、個人の職務経歴、記入済み帳票、認証情報を含めない方針です。

## ローカル開発

以下のコマンドはリポジトリルートで実行します。

```bash
./scripts/npm.sh ci
./scripts/npm.sh run dev
```

開発サーバーは `http://localhost:3000/` で確認できます。

Node.jsのバージョンは `frontend/.nvmrc` を正本とし、`scripts/npm.sh` がプロジェクト内の `.tools/` に公式配布を取得してSHA-256を検証します。依存パッケージは `frontend/node_modules/` に配置します。OS全体のNode.jsやシェル設定は変更しません。初回はダウンロードのためネットワーク接続が必要です。

対応環境や再取得の手順は[ローカル開発環境](docs/frontend/ローカル開発環境.md)を参照してください。

### テスト・型チェック・静的ビルド

```bash
./scripts/npm.sh test
./scripts/npm.sh run typecheck
./scripts/npm.sh run build
```

ビルド成果物は `frontend/out/` に生成されます。静的成果物をローカルで確認する場合は、Python 3を用意して以下を実行します。

```bash
./scripts/npm.sh run preview
```

プレビューURLは `http://127.0.0.1:4173/` です。開発サーバーとプレビューサーバーは確認用であり、本番の実行基盤には使用しません。

### 公開用の環境変数

| 変数 | 用途 |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | HTTPSオリジン。canonical・OGP・robots・sitemapの生成に利用 |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | GA4の測定ID。未設定でもサイトは動作 |

例：

```bash
NEXT_PUBLIC_SITE_URL=https://d25k9wkwlac715.cloudfront.net ./scripts/npm.sh run build
```

`NEXT_PUBLIC_SITE_URL` 未設定時は、仮のcanonicalを出さず、noindex・クロール停止のrobots・空のサイトマップを生成します。公開用ビルドでは実際の配信オリジンを設定します。環境変数はビルド時に反映されるため、変更時は再ビルドが必要です。GA4は開発環境やlocalhostから原則送信しない構成です。

## AWSとCI/CDの運用

- 開発は `dev` で行い、PRで `main` にマージします。CIでテスト・型チェック・ビルドなどを実行します。
- サイト配信は [Beta site](.github/workflows/beta-site.yml) ワークフローの手動実行です。`main` にマージしただけでは配信せず、ワークフロー側・AWS側のOIDC信頼条件で `main` からの配信を制限します。
- AWS認証にはOIDCで取得する一時認証情報を使い、長期アクセスキーをGitHubへ登録する方式は採用していません。
- 配信対象は `frontend/out/` の中身だけです。ハッシュ付きアセットを先にアップロードし、その後にページなどをアップロードします。
- インフラの差分確認・適用は [Beta infrastructure](.github/workflows/beta-infrastructure.yml) に分離しています。日常のサイト更新とCDKによるリソース変更を区別しています。
- S3への直接公開を遮断し、CloudFrontからOAC経由で読み取ります。CloudFront FunctionsでディレクトリURLを `index.html` に対応させ、存在しないページには404を返します。
- AWS Budgetsで月額予算の通知を設定しています。通知は利用料金の上限設定や自動停止ではありません。

設定方法や検証手順は[AWS初回デプロイとCI運用](docs/AWS初回デプロイとCI運用.md)、[AWS料金監視](docs/AWS料金監視.md)、[公開URLとSEO方針](docs/公開URLとSEO方針.md)にまとめています。

## ディレクトリ構成

```text
frontend/
  src/app/                 ページ・ルーティング・Metadata
  src/components/          ツール画面・共通UI・自己研究
  src/lib/                 データモデル・保存・変換や判定のロジック
  tests/                   フロントエンドの単体テスト
  public/                  画像などの公開アセット
infrastructure/            PythonによるAWS CDK・インフラテスト
.github/workflows/         CI・サイト配信・インフラ適用
scripts/                   プロジェクト内Node.js・npmの実行ラッパーなど
docs/                      設計・技術選定・運用資料
```

公開アプリの正本は `frontend/src/` です。`frontend/index.html`・`frontend/js/`・`frontend/app.js` などは移行前のスタンドアロン実装で、Next.jsの公開用ビルドから参照していません。

## 開発の進め方と今後

生成AIを実装・調査・レビューの支援に活用しています。要件や優先順位の整理、技術構成の選択、受入確認、公開後の改善は開発者が判断しながら進めています。AIの生成結果をそのまま成果や性能の保証とはせず、コード・テスト・画面で確認する方針です。

今後の候補には、職務経歴書のExcel出力、自己分析、作業用デジタル時計、意見BOXなどがあります。これらは実装済み機能と区別して検討しており、ログイン・クラウド同期も現時点では提供していません。技術ノートのコンテンツも準備中です。

## 設計資料

- [資料一覧](docs/資料一覧.md) / [技術選定と意思決定](docs/decisions/技術選定一覧.md)
- [アーキテクチャ設計書](docs/frontend/アーキテクチャ設計書.md)
- [メモとカレンダー](docs/frontend/メモとカレンダー設計.md) / [支出管理・学習ノートなど](docs/frontend/残り4ツール設計.md)
- [マークダウンエディタ](docs/frontend/マークダウンエディタ設計.md) / [職務経歴管理](docs/frontend/職務経歴管理設計.md)
- [トップダッシュボード](docs/frontend/トップダッシュボード設計.md)
- [GA4アクセス解析](docs/frontend/GA4アクセス解析.md)

資料には各段階の設計判断・適用状況の記録を含みます。現在の動作は実装コードと各資料の更新内容を合わせて確認してください。
