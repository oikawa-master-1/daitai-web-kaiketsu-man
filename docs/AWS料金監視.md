# AWS料金監視

月額予算は5 USD。AWS Budgetsの実績50%・80%・100%と、予測100%の超過をメールで通知する。

## 対象と費用の見方

監視対象は配信先AWSアカウントの全サービス・全リージョン。CloudFrontやS3に加え、同じアカウントで利用するほかのサービスも含む。税・サポート・継続課金を含め、クレジットや返金も反映する。

| 通知 | 基準 |
| --- | --- |
| 実績50%超過 | 2.50 USD |
| 実績80%超過 | 4.00 USD |
| 実績100%超過 | 5.00 USD |
| 月末予測100%超過 | 月末に5.00 USDを超える予測 |

予算は毎月更新する。予算の監視・通知は無料。金額の集計と通知には遅れがあり、予算額に到達してもサービスは自動停止しない。為替により円換算の請求額は変わる。[AWS Budgets料金](https://aws.amazon.com/aws-cost-management/aws-budgets/pricing/)、[AWS Budgetsの動作と更新間隔](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html)

## CDKと適用

[Python CDK定義](../infrastructure/budget_stack.py)と[実行入口](../infrastructure/budget_app.py)で管理する。スタック名は `DaitaiWebCostMonitoring`、予算名は `daibuman-monthly-account-cost`。サイト配信スタックとは独立させ、料金監視の更新を単独で確認・適用できるようにする。

`MonthlyBudgetUsd` は金額、`AlertEmail` は通知先のCloudFormationパラメータ。メールアドレスはソースやこの資料に保存しない。パラメータはNoEchoとし、確認時の表示を抑える。

PJルートで実行する。

```sh
./infrastructure/cdk.sh test
./infrastructure/cdk.sh synth DaitaiWebCostMonitoring \
  --app 'python budget_app.py' --no-lookups --quiet \
  --output ../.tools/cdk/budget-out
```

生成した `.tools/cdk/budget-out/DaitaiWebCostMonitoring.template.json` をCloudFormationへ適用する。変更セットを確認し、予算リソースだけの変更であることを確認してから実行する。

更新時は同じスタックへテンプレートを適用し、通知先と予算額はCloudFormationパラメータとして渡す。既存のサイト配信ワークフローはこのスタックを更新しない。

## メール通知の確認

新しい宛先には確認メールが送られる場合がある。メール内のリンクからAWSアカウントにログインして確認し、Budgetsの宛先がActiveになっていることを確認する。[通知先メールの確認手順](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-email-recipients.html)

通知を受けたらAWS Billingで当月の費用・サービス・日付別の内訳を確認する。想定外の費用があれば、対象のサービスやトラフィックを確認する。

## 適用状況

2026-11-18にCDKテンプレートをCloudFormationの変更セットで確認し、AWSへ適用した。変更はAWS Budgetsの予算1件の追加。スタックはCREATE_COMPLETE、予算はHEALTHY。実績50%・80%・100%、予測100%の4通知と、各1件のメール宛先をAPIで確認した。

通知先への確認メール送信後、利用者がメールを確認し、APIで宛先の状態がactiveであることを確認した。月5 USDの予算と4種類のメール通知の設定は完了。しきい値到達による実際の通知配信は、今後の評価タイミングで行われる。確認メールが迷惑メールへ入ったため、通知も受信できるようメール側の振り分けを確認する。

最初の予算作成に伴ってCost Explorerが有効になり、AWSがDefault-Services-Monitorというコスト異常検知モニターを自動作成した。このモニターはAWS側の自動設定で、今回のCDKで作成した月5 USDの予算とは別に存在する。ユーザーが受信した案内の既定条件は、異常額100 USD超・想定支出の40%超。月5 USDの通知先確認は別に行う。
