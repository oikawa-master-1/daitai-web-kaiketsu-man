# 0003 S3・CloudFront標準URLでβ公開する

- 記録日：2026-11-03（既存案と今回の決定をこの日に整理）
- 決定状態：S3・CloudFrontによるβ公開方針を決定。個別設定は構成案
- 実装状態：AWS設定・デプロイ・計測は未実施
- 関連：[構成案](../aws-architecture-proposal.md) / [公開の残課題](../remaining-tasks.md) / [SEO方針](../seo-url-policy.md)

## 目的・選定理由

静的成果物をAWSへ公開し、PV・利用状況を見て継続運用や将来の独自ドメインを判断します。βはCloudFront標準HTTPS URLを使い、独自ドメインの取得・Route 53ホストゾーン・独自証明書は追加しません。

| サービス・設定 | 理由 | 状態 |
| --- | --- | --- |
| S3 | 公開用HTML・CSS・JSをオブジェクトとして保管する | βの配信元として採用方針、未設定 |
| CloudFront | S3の静的物をHTTPSとキャッシュで配信し、標準URLを使う | βに採用方針、未設定 |
| OAC | 通常の非公開S3オリジンをCloudFront経由に制限する | 構成案、未適用。署名・バケットポリシー等の検証が必要 |
| CloudFront Functions | 必要な公開パスを生成HTMLへ書き換える | パス設計上必要なら採用する候補。不要なら導入しない |
| Route 53・独自ドメイン用ACM | 将来の独自名とTLS | βでは追加しない。将来独自DNSを使う場合もRoute 53は必須でない |

## 比較した代替案

| 案 | 利点 | 今回の判断 |
| --- | --- | --- |
| Amplify Hosting | ビルド・配信連携をまとめられる | 過去資料の候補。現在のβ方針はS3・CloudFront |
| S3 website endpointのみ | 静的サイトの入口を単純にできる | 今回は通常の非公開S3オリジン＋CloudFront HTTPS案 |
| 最初から独自ドメイン | 初期からURLを固定できる | βは標準URLで利用状況を見て、取得を将来判断 |

## 代償・制約

公開ビルド・権限・キャッシュ・404・費用と監視を設定する必要があります。無料運用は保証しません。OACはS3への直接アクセスを制限するもので、CloudFrontで公開する内容を秘密にする仕組みではありません。

独自ドメイン移行ではURLとブラウザのオリジンが変わります。リダイレクト、SEO・計測の変更に加え、ローカルファイル権限の再接続と既存データ保全を検証します。固定PV閾値やGA4導入を勝手に決定せず、進捗・完了条件は残課題で管理します。

## 根拠

β標準URLと将来の独自ドメイン検討に関する会話でのユーザー判断を2026-11-03に記録。既存図は将来案を含む参考図で、AWS稼働実績ではありません。

- [CloudFrontのS3オリジン制限・OAC](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-restricting-access-to-s3.html)
- [Next.js静的export](https://nextjs.org/docs/app/guides/static-exports)
