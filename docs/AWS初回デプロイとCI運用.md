# GitHub ActionsからAWSへ初回デプロイする

この手順では、Next.jsの静的サイトをCloudFrontの標準URLで公開する。配信構成はPython CDKで管理し、AWSにリソースを作る処理と、サイトのファイルを更新する処理を分ける。

開発は `dev` にpushし、PRのCIを経て `main` にマージする。AWSに適用・配信するのは `main` の変更だけ。βは初版の公開段階を表す。配信ワークフローはGitHub Actionsの画面から手動で開始する。

## どこまでが初回だけの準備か

| 工程 | 実行場所 | 何が起きるか |
| --- | --- | --- |
| SSOと接続先の確認 | ローカル | AWS CLIが操作するアカウントとリージョンを確認する |
| CDK bootstrap | ローカル・初回のみ | CloudFormationの `CDKToolkit` を用意する |
| GitHubとAWSの信頼設定 | ローカル・初回のみ | AWSが指定したGitHubリポジトリのワークフローを認証できるようにする |
| 配信基盤の差分・適用 | GitHub Actions | CDKから非公開S3、CloudFront、OAC、URL変換、配信用ロールを作成・更新する |
| サイト配信 | GitHub Actions | 静的成果物だけをS3に置き、CloudFront経由で疎通を確認する |

`cdk synth` はCloudFormationテンプレートを生成し、`cdk diff` は変更予定を確認する。配信用のリソースが実際に作られるのは、インフラのワークフローで `cdk deploy` を実行したとき。

## 1. AWS CLIのログインと接続先を確認する

コマンドはクローンのルートで実行する。以下のプロファイル名は例示値。既存の名前は `./scripts/aws-local configure list-profiles` で確認できる。

```sh
AWS_PROFILE_NAME=example-deploy
AWS_TARGET_REGION=ap-northeast-1
./scripts/aws-local sso login --profile "$AWS_PROFILE_NAME"
./scripts/aws-local sts get-caller-identity --profile "$AWS_PROFILE_NAME" --region "$AWS_TARGET_REGION"
./scripts/aws-local configure get region --profile "$AWS_PROFILE_NAME"
```

SSOセッションが期限切れならブラウザで再ログインする。AWS CLIが利用する `botocore-client-…` が認証画面に表示される場合がある。AWSリソースの作成はCLIから行う。[AWS CLIのSSO認証](https://docs.aws.amazon.com/cli/latest/userguide/cli-configure-sso.html)

```sh
./scripts/aws-local cloudformation describe-stacks --stack-name CDKToolkit \
  --profile "$AWS_PROFILE_NAME" --region "$AWS_TARGET_REGION" \
  --query 'Stacks[0].StackStatus' --output text
```

`CDKToolkit` が既に `CREATE_COMPLETE` または `UPDATE_COMPLETE` なら、同じアカウント・リージョンで毎回bootstrapする必要はない。初回だけ、対象を明示して `cdk bootstrap aws://<ACCOUNT_ID>/<REGION>` を実行する。この環境では作成済み。標準bootstrapのCloudFormation実行ロールには `AdministratorAccess` が設定されたため、インフラワークフローは信頼したブランチに限定する。日常のサイト配信は別ロールに分ける。[CDKのbootstrap](https://docs.aws.amazon.com/cdk/v2/guide/bootstrapping-env.html)

## 2. GitHub側の入口を用意する

1. `dev` から `main` へのPRでワークフローの定義をレビューし、CIの通過後にマージする。手動実行の定義と実行対象は既定ブランチの `main`。
2. 対象リポジトリのOIDC subject形式を確認する。リポジトリ作成時期・設定に応じ、名前ベースまたは不変ID付きの形式を使う。
3. AWS側にGitHub OIDCの信頼設定を用意し、その出力をGitHubの変数に設定する。

[手動実行の条件](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#workflow_dispatch) · [GitHub ActionsからAWSへのOIDC認証](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws)

### OIDCスタックの差分と初回適用

AWSは対象リポジトリの `repo:OWNER/REPO:ref:refs/heads/main` と完全一致するトークンだけを許可する。不変ID付きの場合も末尾は同じ。GitHub Freeの非公開リポジトリで使える構成。AWSの権限はインフラ用とサイト配信用で分ける。どちらのロールも、同じリポジトリの `main` でOIDCトークンを発行できるジョブから引き受けられるため、配信ワークフローへの変更はPRでレビューする。[GitHubのOIDCブランチ条件](https://docs.github.com/en/actions/reference/security/oidc#filtering-for-a-specific-branch)

まず既存のGitHub OIDCプロバイダーの有無を調べる。

```sh
./scripts/aws-local iam list-open-id-connect-providers --profile "$AWS_PROFILE_NAME" \
  --query "OpenIDConnectProviderList[?ends_with(Arn, 'token.actions.githubusercontent.com')].Arn" \
  --output text
```

次は名前ベースのsubjectで、新規プロバイダーを用意する場合の例。CDK CLIにも同じSSO設定とキャッシュを使わせる。括弧内の変数はこの実行範囲だけに適用する。

```sh
GITHUB_TARGET_REPO=example-owner/example-repo
(
  export AWS_PROFILE="$AWS_PROFILE_NAME" AWS_REGION="$AWS_TARGET_REGION"
  export AWS_DEFAULT_REGION="$AWS_TARGET_REGION"
  export AWS_CONFIG_FILE="$PWD/.aws-local/.aws/config"
  export AWS_SHARED_CREDENTIALS_FILE="$PWD/.aws-local/.aws/credentials"
  export HOME="$PWD/.aws-local"
  ./infrastructure/cdk.sh diff DaitaiWebGitHubOidc --method=template \
    --app 'python github_oidc_app.py' -c github_repository="$GITHUB_TARGET_REPO" --no-lookups
)
```

確認後は同じ環境と引数で `diff --method=template` を `deploy` に置き換え、CLIの変更確認を読んで適用する。別のスタックなどが管理するプロバイダーを再利用する場合は `-c github_oidc_existing_provider=true` を追加する。不変ID付きsubjectの場合は `-c github_owner_id=<OWNER_ID> -c github_repository_id=<REPOSITORY_ID>` も追加し、GitHubのリポジトリ変数 `OIDC_IMMUTABLE_SUBJECT` を `true` にする。

GitHubの **Settings → Secrets and variables → Actions → Variables** で、OIDCスタック出力の `InfrastructureRoleArn` を `AWS_INFRA_ROLE_ARN` に設定する。これはロールを特定する値。AWSの認証情報は、ワークフローの実行時にOIDCで取得する。

## 3. インフラの変更を確認して適用する

- `main` を選び、インフラのワークフローを `apply=false` で実行する。CDKの合成と差分を確認する。初回に想定する差分はS3、バケットポリシー、CloudFront、OAC、URL変換用Function、サイト配信用IAMロール。
- 同じref・同じ変更内容で `apply=true` を実行する。実行ログとCloudFormationの完了を確認する。
- 出力の `SitePublishRoleArn` をGitHubの `AWS_SITE_ROLE_ARN` に設定する。CloudFrontのURLとS3のバケット名はサイト配信時にCloudFormationから取得する。

## 4. サイトを配信する

サイト配信用のワークフローを `main` から実行する。スタックの出力にあるCloudFront URLを `NEXT_PUBLIC_SITE_URL` に設定してビルドし、`frontend/out/` の中身を同期する。ハッシュ付きアセットを先に置き、旧ファイルの一括削除は行わない。CloudFrontの既定キャッシュは無効なので、HTMLの更新はオリジンへ反映される。

| 確認 | 期待結果 |
| --- | --- |
| `/` にHTTPSでアクセス | トップがHTTP 200 |
| `/tools/memo/` へ直接アクセス | メモ画面がHTTP 200。CloudFront Functionが `index.html` に書き換える |
| 存在しないパスにアクセス | カスタム404ページがHTTP 404 |
| robots、サイトマップ、canonical | CloudFront標準URLに揃っている |
| S3へ匿名で直接アクセス | S3のバケットは非公開。サイト閲覧はCloudFront経由 |

## 作業記録とnote用の切り口

- AWS CLIで東京リージョンを確認した時点ではSSOセッションが期限切れだった。ブラウザで認証後、CLIから接続先と既存スタックを確認できた。
- `CDKToolkit` を東京リージョンに作成した。ローカルの `cdk diff` で配信リソースの差分を確認し、配信スタックの初回適用をGitHub Actionsに回すことにした。
- OIDC追加前の確認では、配信スタックとGitHub OIDCプロバイダーは存在しなかった。GitHubの既定ブランチは `main`。開発ブランチ `dev` からマージした内容を、`main` から配信する。
- 初回は、OIDCスタックの差分で対象リポジトリの `main` との完全一致を確認してから、東京リージョンへ適用した。出力されたインフラ用ロールのARNをGitHubのリポジトリ変数 `AWS_INFRA_ROLE_ARN` に登録した。ARNはロールの識別子で、AWSのアクセスキーは登録していない。
- 名前だけのsubjectで差分確認を実行すると、AWS STSが `AssumeRoleWithWebIdentity` を拒否した。診断用ブランチでAWSのロールを引き受けずに、GitHubのトークンから `sub` だけを確認したところ、所有者とリポジトリの不変ID付きだった。トークン自体はログに出していない。AWS側の条件を不変ID付きの `main` との完全一致に更新し、GitHub側は `OIDC_IMMUTABLE_SUBJECT=true` を設定した。再実行ではOIDC認証とCDK差分確認が成功し、配信用ロールの信頼設定にも同じ形式が使われることを確認した。診断用ブランチは削除済み。
- `main` のインフラワークフローで、差分だけを確認した後、`apply=true` で配信スタックを適用した。CloudFormationが `CREATE_COMPLETE` になり、非公開S3・CloudFront・配信用ロールなどが作成された。サイト配信用ロールのARNは `AWS_SITE_ROLE_ARN` に登録した。インフラとサイトのワークフローは同じ同時実行グループを使うため、サイト配信はインフラの完了を待ってから始まる。
- `main` のサイト配信ワークフローが成功した。テスト・型検査・静的ビルド・SEOファイル検査の後、ビルド成果物をS3へ同期した。CloudFrontでトップ・メモ・robots.txt・サイトマップがHTTP 200、存在しないパスがHTTP 404。S3のパブリックアクセスブロック4項目は有効で、匿名直接アクセスはHTTP 403だった。
- 記事にする際は「bootstrapで作られるもの」「CDKが配信リソースを作るタイミング」「S3にサイトを置くタイミング」を分ける。SSO認証URL、アカウント番号、IAMロールARN、プロファイル名は例示値に差し替える。
