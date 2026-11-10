# AWS公開アーキテクチャ案

| 項目 | 内容 |
| --- | --- |
| 作成日 | 2026-11-02 |
| 対象 | `daitai-web-kaiketsu-man` / `dev` |
| 状態 | 2026-11-03：CloudFront標準ドメインでβ公開する方針を決定。CDKでβ配信基盤を実装。AWS公開は未実施 |
| 関連資料 | [現行構成](frontend/アーキテクチャ設計書.md) / [フォルダ運用](フォルダ構成と運用ルール.md) / [URL・SEO](公開URLとSEO方針.md) |

## β公開で採用する範囲（2026-11-03）

まずはS3・CloudFrontとCloudFront標準ドメインのHTTPSでβ公開を進めます。CloudFront Functionで公開パスを静的HTMLのS3キーへ変換します。独自ドメインは未取得であり、β用にRoute 53や独自ドメイン用ACM証明書を追加しません。CloudFront標準ドメインに独自用証明書を用意する必要はありません。AWSへのデプロイは未実施です。

利用状況を見ながら将来の独自ドメイン取得を検討します。判断材料と移行の完了条件は[公開に向けた残課題](残課題.md)を正本とします。

**以下の既存図は将来の独自ドメイン案を含む参考図です。Route 53とACMはβ公開の必須リソースではありません。** 図そのものは変更せず、採用範囲を本節で区別します。

![将来の独自ドメイン案を含む参考構成図](diagrams/AWS構成図.drawio.svg)

目標フロントはTypeScript・React・Next.jsの`output: 'export'`です。静的出力をS3・CloudFrontで配信し、本番の常駐Next.jsサーバーは不要とする方針です。公開トップはNext.jsで実装し、旧9機能の操作は未移行。将来バックエンドの言語はPython、βにAPIは不要、Lambdaは候補です。[選定理由](decisions/技術選定一覧.md)と[実在配置](ファイル配置マップ.md)を参照してください。

AWSリソースはAWS CDK v2をPythonで記述して管理する方針を採用しました。[採用理由と未決定事項](decisions/0008-AWSリソースのIaC管理.md)を参照してください。β配信基盤のコードは [infrastructure/](../infrastructure/) に配置しています。CI/CDにはGitHub Actionsを使います。配信スタックのAWS適用は未実施です。

## 1. 現行と提案の区別

公開トップはNext.jsの静的出力で実装し、旧HTML・CSS・JavaScriptも保持しています。公開版はNext.jsの静的出力を配信し、利用者データをIndexedDB、表示設定をlocalStorageに保存する方針です。保存方式の切替は未実施です。アプリ用バックエンド、DB、ログイン基盤はこの案では追加しません。個人データのクラウド同期も対象外です。

公開版はフォルダ接続を前提にしません。保存の失敗やオリジン変更に備え、JSON書き出し・読み込みを用意する方針です。[保存方式の選定](decisions/0007-ブラウザ内のデータ保存.md)を参照してください。

## 2. AWSサービスの役割

| サービス | 役割 | 運用の要点 |
| --- | --- | --- |
| Route 53 | 将来の独自ドメインの名前解決 | βでは追加しない。将来も既存DNSで代替可能 |
| ACM | 将来の独自ドメイン用HTTPS証明書 | βでは用意しない。将来のCloudFront用はus-east-1で管理 |
| CloudFront | 静的配信・HTTPS・キャッシュ | HTMLとハッシュ付きアセットでキャッシュ方針を分ける |
| CloudFront Function | viewer-requestで公開パスを書き換え | `/tools/memo/` を `/tools/memo/index.html` に対応付ける |
| S3 | 公開用HTML・CSS・JS・画像 | バケットは非公開。CloudFront OAC経由で取得する |

CloudFront FunctionはCloudFrontのviewer-requestイベントに関連付け、リクエストのURIを書き換えます。Function自体がS3へ接続するのではなく、キャッシュミス時にCloudFrontがOACで署名してS3へ取得要求を送ります。OACは常時署名を設定し、CloudFrontとS3の通信もHTTPSにします。

S3のwebsite endpointを公開する案ではなく、通常のS3オリジンをOACで保護する案です。S3が非公開でもCloudFrontで配信する内容は公開情報になります。

配信からの読み取り権限とバケット一覧権限をOACに付与します。S3は存在しないキーを404として返し、CloudFrontは `/404.html` をHTTP 404で配信します。403は権限エラーとして区別します。既定のキャッシュは無効にし、ビルドごとにファイル名が変わる `/_next/static/*` に長期キャッシュを適用します。

## ローカルでCDKを確認する

Python 3.11以上を用意し、リポジトリルートで実行します。別のPythonを使う場合は、セットアップ時に `PYTHON` へ実行ファイルのパスを渡します。ローカル検証にはPython 3.12.14を使用しました。

```sh
./infrastructure/cdk.sh setup
./infrastructure/cdk.sh test
./infrastructure/cdk.sh synth --no-lookups
```

Python依存とCDK CLIはリポジトリ内で管理します。synthはCloudFormationテンプレートを生成します。初回のAWS適用は、対象アカウント・リージョン、bootstrapの要否、実行権限を確認した後の工程です。適用時の出力は `SiteUrl`、`SiteBucketName`、`DistributionId` です。配信ファイルのアップロードはCDKと分けて行います。

## 初回デプロイ

GitHub Actionsで配信スタックの差分確認・適用とサイト配信を行います。東京リージョンで `CDKToolkit` を作成済みです。以降の実施状況と、コマンドの順序は[AWS初回デプロイとCI運用](AWS初回デプロイとCI運用.md)を参照してください。

## 3. 配信するもの・しないもの

公開対象は、明示的に生成した配信用フォルダのHTML・CSS・JS・公開画像に限定します。リポジトリ全体をS3へ同期しません。

`record/`、個人の`knowledge-base/`、`AGENTS.md`、`.aws-local/`、`.env`、Gitの内部情報は配信対象に含めません。`.gitignore`だけに依存せず、ビルド成果物の許可リストで公開対象を決める方針です。技術記事も公開を選択した記事だけ別の入力フォルダから生成します。

## 4. 更新・障害時の案

- 更新は公開用成果物を生成して確認し、その成果物だけを配信します。GitHub Actionsのサイト配信ワークフローを使います。
- βではHTMLのCloudFrontキャッシュを無効にし、内容ハッシュ付きJS・CSSを含む `/_next/static/*` だけに最適化されたキャッシュを適用します。
- アップロード順序やキャッシュを考慮し、旧HTMLが参照するアセットをすぐ削除しません。
- ロールバック用に直前の配信成果物とマニフェストを保持する設計を検討します。S3のVersioningだけで公開版全体を原子的に切り替えられるとは扱いません。
- 不明なURLは適切な404を返し、アクセス拒否やオリジン障害を一律200にしません。
- 監視・ログ保存期間・費用上限は公開前に決定します。この案は無料運用を保証しません。

## 5. 残課題

βのドメイン方針は上記のとおり決定済みです。静的exportのビルドとβ配信基盤のCDKコードを実装済みです。AWSへの配信基盤の適用、GitHub側の設定と初回公開、監視・計測と費用上限は今後の作業です。公開と将来移行の進捗・完了条件は[公開に向けた残課題](残課題.md)で管理します。現行の9タブに個別URLやSEO用ページがあるとは扱いません。

## 6. 図の管理

図はAWS公式のサービス・リソース・グループアイコンを使用し、AWS Cloud、東京リージョン、証明書を管理するバージニア北部リージョンの境界を示します。CloudFrontとRoute 53は東京リージョン内へ配置せず、グローバルなサービスとして示しています。VPC・AZ・サブネット・EC2・RDSはこの静的公開案では使用しないため、図には追加していません。`.drawio.svg`に編集データを内包しているため、VS CodeのDraw.io Integrationで編集できます。現行構成図とはファイルを分け、現状と提案を混同しません。

出典：[AWS公式アイコン](https://aws.amazon.com/architecture/icons/) / [S3オリジンへのアクセス制限](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-restricting-access-to-s3.html)
