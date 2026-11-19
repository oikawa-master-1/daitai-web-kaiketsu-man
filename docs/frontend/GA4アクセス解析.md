# GA4アクセス解析

更新日：2026-11-19。実装済み・本番未反映。Google管理画面で対象ストリームの拡張計測OFF・接続済みタグ0件を確認。実データ受信は公開後に確認する。

## 計測対象と方式

- サイト・ストリーム名：だいたいWebで解決するマン
- ストリームID：16371134211（実装には使用しない）
- 測定ID：`G-L0BGP0NKP3`
- 公開先：`https://d25k9wkwlac715.cloudfront.net`

ルートレイアウトの`SiteAnalytics`がNext Scriptの`afterInteractive`でGoogleタグを1回だけ読み込む。初回表示と`usePathname()`の変更ごとに手動で`page_view`を1回送る。戻る・進むも対象とし、同じパスのクエリ・ハッシュ変更は数えない。Next.js標準のレイアウトの維持と直前URLの記録で再レンダー・Strict Modeの重複を避ける。

トップ、17ツール、案内・お知らせ・技術ノートなど登録済みの公開ページが対象。ツール一覧は既存`TOOLS`、読みもの案内は`ARTICLES`を再利用する。新しい固定ルートを追加する場合は`analytics.ts`の公開ルートにも登録する。404や未知のパスは送信しない。

明示パラメーターは公開URL・公開ページ名・安全な参照元・測定IDのみ。URLのquery/hash、入力内容、IndexedDB/localStorage、ファイル、クリップボード、出力結果は読み出さない。初回参照元はオリジンのみ、サイト内移動時は直前の安全な公開URLを使用する。Googleタグ自体はCookieやブラウザ・端末などの情報も扱う。

## 環境変数

ビルド時に以下を設定する。IDは公開情報でありシークレットではない。

```text
NEXT_PUBLIC_SITE_URL=https://d25k9wkwlac715.cloudfront.net
NEXT_PUBLIC_GA_MEASUREMENT_ID=G-L0BGP0NKP3
```

既存の`.github/workflows/beta-site.yml`の本番ビルドに設定した。`NEXT_PUBLIC_SITE_URL`は従来どおりCloudFormation出力から取得する。static exportなので配信後に環境変数だけを変えても反映されず、再ビルドが必要。

測定ID未設定・不正値・production以外・ブラウザのオリジンが公開先と不一致の場合はタグを読み込まない。したがって本番用成果物をlocalhostでプレビューしても計測しない。開発者が公開URLを開けば通常の利用として計測される。

## 公開前に必須のGoogle管理画面設定

1. 対象プロパティの管理 → データストリーム → 対象のウェブストリームを開き、ストリームID・測定IDを照合する。
2. **拡張計測機能をOFF**にして保存する。履歴イベントによるページビュー、フォーム操作、サイト内検索、外部リンク、ファイルダウンロード等の自動計測を使わない。
3. Googleタグ側で追加のイベント・ユーザー提供データ収集・別のタグを設定していないことを確認する。Google Tag Managerや別のGAタグを重ねて設置しない。
4. プライバシーポリシーとタグを同じ配信で公開する。

コードで`send_page_view: false`を指定しても、拡張計測の履歴イベントは独立して送信される。上記OFFを確認してから配信すること。コードだけでGoogle側の設定完了を保証しない。拡張計測を今後有効にする場合は二重計測と入力関連情報の混入を再監査する。

## 検証

```sh
./scripts/npm.sh test
./scripts/npm.sh run typecheck
./scripts/npm.sh run build
```

本番設定ビルドのブラウザ検証では、Google配信をスタブに置き換え、初回・ツール遷移・戻るで1回ずつ送信キューに追加されること、タグ1回、config1回、query/hash/メモ入力が含まれないこと、localhostではタグがないことを確認する。この検証はGoogleの受信確認とは区別する。

デプロイ後は開発者ツールのNetworkで`gtag/js?id=G-L0BGP0NKP3`が1つ、`g/collect`の`en=page_view`が初回と各パス移動で1つずつになり、`dl`等にquery/hash・入力内容がないことを確認する。拡張計測のOFF設定、リアルタイムレポートでのトップ・ツール別の受信も確認する。広告ブロッカー等により計測されない場合があり、PVは全アクセスと同数とは限らない。

## 今回の検証結果（2026-11-19）

- 単体テスト105件、型チェック、本番URL・測定IDを指定した静的ビルドが成功。
- 隔離Chromeでトップ→メモ→カレンダー→戻るを検証し、page_view 4件、タグ1回、config1回を確認。send_page_viewはfalse。
- query/hash・入力したメモのタイトル/本文が送信キューに含まれないこと、localhostでタグ読込0回・dataLayer未作成、ブラウザエラー0件を確認。
- 測定ID未設定の通常ビルドも成功し、公開オリジンを模したChromeでサイト操作可能・タグ/dataLayerなしを確認。
- Google配信部分はスタブ。2026-11-19に対象ストリームの拡張計測OFFを管理画面で設定・確認した。実際の受信は公開後に確認する。

## 公式情報

- [Next.jsのGoogle Analyticsとオプション](https://nextjs.org/docs/app/guides/third-party-libraries#google-analytics)：標準コンポーネント、履歴計測と手動計測の注意。
- [GA4ページビュー](https://developers.google.com/analytics/devguides/collection/ga4/views?hl=ja)：send_page_viewとGoogle管理画面の履歴変更計測OFF。
- [GA4拡張計測](https://support.google.com/analytics/answer/9216061?hl=ja)：自動収集イベント。
- [Googleプライバシーポリシー](https://policies.google.com/privacy)

選定理由は[0017](../decisions/0017-GA4アクセス解析.md)を参照。

## 変更ファイル一覧

2026-11-19の実タグ検証で初回の自動ページビュー重複を検出したため、configに加えて、Googleタグ初期化前のグローバルsetでも`send_page_view`をfalseにする修正を追加した。修正後の成果物と実Googleタグでは、トップ・メモ・カレンダー各1件（計3件）、タグ1回、GoogleのHTTP 204応答を確認。Google管理画面の対象ストリームは拡張計測OFFに設定済み。GA4レポートへの反映は別途確認する。

- `.github/workflows/beta-site.yml`
- `frontend/src/app/layout.tsx`
- `frontend/src/app/privacy/page.tsx`
- `frontend/src/components/site-analytics.tsx`
- `frontend/src/components/tools/tool-guide.tsx`
- `frontend/src/lib/analytics.ts`
- `frontend/tests/analytics.test.mts`
- `docs/decisions/0017-GA4アクセス解析.md`
- `docs/decisions/技術選定一覧.md`
- `docs/frontend/GA4アクセス解析.md`
- `docs/frontend/アーキテクチャ設計書.md`
- `docs/frontend/プライバシー方針.md`
- `docs/frontend/公開技術ノート運用.md`
- `docs/ファイル配置マップ.md`
- `docs/残課題.md`
- `docs/資料一覧.md`
