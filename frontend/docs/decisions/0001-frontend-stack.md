# 0001 フロントエンドをTypeScript・React・Next.jsへ移行する

- 記録日：2026-11-03
- 決定状態：目標技術として決定
- 実装状態：未移行。現行はHTML・CSS・素のJavaScript
- 関連：[現行構成](../architecture-design.md) / [配置](../repository-map.md) / [公開方針](0003-static-hosting.md)

## 目的・選定理由

ツールを増やしながら画面を保守し、ツール説明や記事をURLごとの公開ページにします。将来のフロントはTypeScript・React・Next.jsを採用し、`output: 'export'`で静的HTML・CSS・JavaScriptを生成してS3・CloudFrontから配信します。

TypeScriptは画面・状態・入出力データの型を明示し変更時の取り違えを見つけやすくするため、Reactは画面を部品化して状態と表示を管理するために選びます。Next.jsはルート、共通レイアウト、ページ情報と静的生成を一つの枠組みで扱うためです。利用者の習熟度や順位上昇を選定根拠として推測しません。

静的exportなら本番配信に常駐Next.jsサーバーは不要です。開発・ビルド時のNode.jsや開発サーバーの利用とは区別します。既存のローカル起動方式は将来選定を禁止する条件にしません。

## 比較した代替案

| 案 | 利点 | 今回の判断 |
| --- | --- | --- |
| 素のJavaScriptを継続 | 移行が不要で現在の動作を保ちやすい | 現行として維持するが、目標は型・部品・ページ単位の構成へ移す |
| React＋Vite | UIを部品化し軽い構成を選べる | 公開ページ・ルート・静的生成を一体で扱うNext.jsを選定 |
| 常駐Next.jsサーバー | リクエストごとのサーバー処理を使える | 現在の公開要件に不要。静的exportを選ぶ |

## 代償・制約

- 新たなビルド・依存更新・型検査・Reactへの書き換えが必要です。フォルダを改名しただけでは移行済みになりません。
- 静的exportではSSR、Server Actions、実行時のCookie参照などサーバーが必要な機能をそのまま利用できません。動的ルートもビルド時に生成可能な範囲を設計します。
- File System Access APIやIndexedDBはブラウザ側で扱います。ビルド時にユーザーのファイルへアクセスしません。
- TypeScriptの型は実行時のJSON検証の代わりにはなりません。入力検証と既存データ互換性は別途実装します。

## 検証・見直す条件

移行単位、既存データの読み書き・権限復元、公開HTMLの生成、S3/CloudFrontのURL・404対応を確認します。個人データをビルド入力や公開物へ混ぜません。サーバー処理が必要になればPythonバックエンドとの境界を再評価します。

## 根拠

会話でのユーザー判断を2026-11-03に記録。実装は今後の作業です。

- [Next.js static export](https://nextjs.org/docs/app/guides/static-exports)
- [TypeScript Handbook](https://www.typescriptlang.org/docs/handbook/intro.html)
- [Reactのコンポーネント](https://react.dev/learn)
