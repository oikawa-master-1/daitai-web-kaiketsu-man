# 0008 AWSリソースをIaCで管理する

- 記録日：2026-11-03
- 更新日：2026-11-04（AWS CDK・Pythonの採用）
- 決定状態：AWSリソースはAWS CDK v2をPythonで記述して管理する
- 実装状態：IaCツールと言語を決定。CIサービスは未選定で、インフラコード・AWSリソースは未作成
- 関連：[AWS構成案](../AWS構成案.md) / [残課題](../残課題.md) / [配置](../ファイル配置マップ.md)

## 決定と理由

S3・CloudFront・OAC・バケットポリシー・デプロイ用IAM権限など、公開に必要なAWS構成はIaCで管理します。構成を再現でき、変更理由と差分をGitで確認できるようにするためです。継続運用でコンソール変更だけが正本になる方式は採用しません。

2026-11-03にIaC管理を採用し、2026-11-04にユーザーがAWS CDKをPythonで記述する方式を選択しました。インフラコードはリポジトリ直下のinfrastructure/へ配置する予定ですが、まだ作成していません。

## ツール・言語の選定理由

AWS中心の構成をCloudFormation経由で管理でき、将来S3・CloudFrontからLambda等へ構成が増えた場合もコードで整理しやすいことからCDKを採用します。PythonはCDKの正式対応言語で、将来のバックエンドと使用言語・開発ツールを揃えられる点と、ユーザーの明示選択を採用理由とします。フロントは引き続きTypeScript・React・Next.jsです。Pythonを選ぶことがフロントの言語変更を意味するわけではありません。

Terraform、CloudFormationのYAML直接記述、CDKのTypeScript版も実現可能な比較案でした。今回のAWS構成に対してPython版だけが技術的に必須という理由ではなく、AWS向けの構成管理と使用言語の方針を合わせた選択です。

Pythonで記述してもCDK CLI等にNode.jsが必要です。これは開発・CIで利用するツールであり、本番に常駐Node.jsサーバーを置く決定ではありません。CDKのbootstrap、依存バージョン管理、生成テンプレート・権限・変更差分の確認も実装時に設計します。

アプリのパイプラインは検査・静的ビルド・S3配置・CloudFront反映、インフラのパイプラインは構成差分の確認とAWSリソースの作成・変更を扱う方針です。実行トリガー、環境、承認や権限の範囲、ロールバックは実装時に設計します。GitHub Actionsは推奨候補で、まだ採用確定ではありません。

## 代替案・代償

手動設定だけで始める案より、初期設定とコード・権限の管理が増えます。CDKが利用するCloudFormationのスタックとbootstrapリソース、初回実行権限の準備が必要になるため、構築済みとは扱いません。秘密情報や利用者データをIaCコードへ含めません。

## 検証条件

作成前の差分と権限を確認し、作成後の構成がコードと一致すること、公開用成果物だけが配信されること、環境や権限を切り分けて運用できることを確認します。本記録をAWSリソース作成・デプロイの実施済み報告とは扱いません。

## 公式資料

- [AWS CDKの仕組み](https://docs.aws.amazon.com/cdk/v2/guide/home.html)
- [AWS CDKのPython対応と実行環境](https://docs.aws.amazon.com/cdk/v2/guide/work-with-cdk-python.html)
- [CDKのbootstrap](https://docs.aws.amazon.com/cdk/v2/guide/bootstrapping.html)
