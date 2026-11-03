# 0002 将来のバックエンド言語をPythonとする

- 記録日：2026-11-03
- 決定状態：必要になった場合の言語はPython。実行基盤・フレームワークは未決定
- 実装状態：バックエンド未作成。現在のβにAPIは不要
- 関連：[配置](../repository-map.md) / [過去のPDF構想](../standalone-app-design.md#93-pdf出力の想定構成)

## 目的・選定理由

将来APIや帳票・データ加工が必要になったときの言語をPythonとします。Excelデータ処理などのライブラリを利用でき、フロントと独立した処理責務を持たせやすいことを理由とします。ユーザーのPython習熟度は前提にしません。

既存資料にはExcelテンプレートからPDFを作るAPI構想がありますが、機能の採用・実装方式は未決定です。Lambdaは呼び出しに応じて実行する基盤の候補であり、Python採用と同時にLambda・API Gateway・FastAPI等を導入すると決めたわけではありません。

## 比較した代替案

| 案 | 利点 | 今回の判断 |
| --- | --- | --- |
| TypeScript／Node.js | フロントと開発言語・型検査の知識を共有しやすい | 将来バックエンドはPythonとするユーザー判断を採用 |
| バックエンドなし | 運用・API費用を増やさない | 現時点のβはこの状態。必要が出るまで維持 |

## 代償・制約

フロントと依存管理・テスト・型の扱いが別系統になります。APIを作る場合はスキーマや契約テストで境界を管理します。FastAPI等は規模と要件に応じた候補とし、単機能なら小さなハンドラーも比較します。

Pythonを選ぶだけでExcelを忠実にPDF変換できるわけではありません。openpyxlは数式を評価せず、別の変換エンジン・日本語フォント・印刷範囲・改頁などの検証が必要です。Lambdaを候補にする場合は通常関数の15分、依存物サイズ、一時領域とAPI側の待機制限を別々に確認します。テンプレート次第で非同期処理や別実行基盤も再評価します。

## 未確認事項・見直す条件

必要なAPI、認証や共有の有無、PDFの再現度、実テンプレート・数式・字体、件数・許容待ち時間・費用。バックエンドの配置は将来`backend/`を候補としますが、現在は存在しません。

## 根拠

将来の言語をPythonとする会話でのユーザー判断を2026-11-03に記録。Lambdaと帳票構想は候補です。

- [AWS Lambda Python](https://docs.aws.amazon.com/lambda/latest/dg/lambda-python.html)
- [openpyxlの数式制約](https://openpyxl.readthedocs.io/en/stable/simple_formulae.html)
- [Lambdaの制限](https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html)
