# 0018 Markdown編集とブラウザ内保存

日付：2026-11-27。状態：採用・公開反映済み（2026-11-27、PR #8／Beta site #8）。

## 背景と選択

複数Markdown文書をメモと同じグループ操作で継続管理し、静的ホスティングのまま編集・プレビュー・分割とMD／JSON入出力を提供する。

- `textarea`＋Reactを採用。CodeMirrorは拡張性があるが、今回のIME・基本編集・構文補助には必須でなく、依存と操作差を抑える。
- `react-markdown`（MIT）はReact要素で描画でき、生HTMLを無効化できる。HTML文字列を直接挿入する自作方式は採用しない。
- `remark-gfm`（MIT）でテーブル・チェックリスト・取消線等を処理する。
- `rehype-highlight`（MIT）で主要言語のコードブロックを装飾する。未知言語は原文表示。コードの実行は行わない。
- parserとhighlightはプレビュー表示時に遅延読み込み。本文の解析・描画はブラウザ内。外部画像は明示許可方式で、不意の通信を防ぐ。
- 文書は既存メモと独立したIndexedDB、表示設定だけlocalStorage。revision比較と原子的更新により、別タブの変更を意図せず上書きしない。

## 制約・代償

textareaに行番号・高度な補完はない。Undo履歴はタブ内メモリで文書切替時にリセット。ブラウザ保存には容量制限があり別端末へ自動同期されない。Markdown表示は投稿先と完全には一致しない。安全性を優先して生HTML、数式、Mermaidは対象外。画像URL表示を許可すると配信元への通信が発生する。

## 根拠

- [react-markdownのセキュリティとライセンス](https://github.com/remarkjs/react-markdown#security)
- [remark-gfm](https://github.com/remarkjs/remark-gfm)
- [rehype-highlight](https://github.com/rehypejs/rehype-highlight)

実装配置・保存形式は[マークダウンエディタ設計](../frontend/マークダウンエディタ設計.md)。
