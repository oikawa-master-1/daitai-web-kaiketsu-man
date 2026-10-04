# Udemy to StudyVault Chrome拡張（試作版）

Udemyの試験結果ページから、問題文・選択肢・正解・説明・表示画像をStudyVault用JSONとして書き出します。

## Chromeへの追加

1. Chromeで `chrome://extensions` を開く。
2. 右上の「デベロッパーモード」をオンにする。
3. 「パッケージ化されていない拡張機能を読み込む」を押す。
4. この `udemy-studyvault-extension` フォルダを選択する。

## 使い方

1. Udemyへログインし、対象の試験結果ページを開く。
2. 右下の「StudyVault用JSONを出力」を押す。
3. ダウンロードされた `study-vault-udemy-*.json` を確認する。

画像はJSON内の `overallExplanationImages[].dataUrl` に埋め込まれます。解説内の文章と画像の表示順は `overallExplanationBlocks` に保存され、StudyVaultへ取り込んだ後もUdemy上の順番で表示されます。解析できなかった場合は、画面の文字列を含む `study-vault-udemy-debug-*.json` が出力されます。

試作版では、正常出力にも `diagnostics` を含めています。取得できない問題や画像がある場合、この情報を使ってUdemy画面の抽出条件を調整します。

## 現在の範囲

- 出力までは自動です。
- StudyVault本体へのJSON取込は、実際のUdemy画面で出力内容を確認した後に接続します。
- Udemyの画面構造変更により抽出できなくなった場合は、調査用JSONを使って抽出条件を更新します。
