# フォルダ構成・運用ルール案

作成日：2026-11-02。対象：`daitai-web-kaiketsu-man`。更新日：2026-11-03。アプリ配置を`frontend/`へ物理改名しました。現行は素のJavaScriptで、将来のReact・Next.js移行は未実施です。実パス・存在確認は[リポジトリマップ](repository-map.md)、選定理由は[意思決定台帳](decisions/README.md)を参照してください。

## 1. 現在の配置

```text
リポジトリルート/
├── AGENTS.md                         # 共通ルールの正本
├── README.md                         # 起動・資料の入口
├── .codex/                           # 作業者の役割定義
├── scripts/                          # リポジトリ全体の補助処理
└── frontend/
    ├── index.html                    # 現行アプリの入口
    ├── style.css
    ├── app.js                        # 生成物。直接編集しない
    ├── js/                           # 機能別ソースの正本
    │   ├── features/
    │   ├── storage/
    │   ├── config/
    │   └── main.js
    ├── scripts/bundle-app.js
    ├── record/                       # 個人データ。Git管理・配信から除外
    ├── knowledge-base/               # 個人データと公開用素材を混同しない
    └── docs/                         # 設計・運用資料
        ├── README.md                 # 資料索引
        ├── repository-map.md         # 実在配置と将来予定
        ├── decisions/                # 選定理由・代替案・状態の記録
        ├── remaining-tasks.md        # 公開・移行の進捗
        ├── functional-design.md      # 機能仕様
        ├── architecture-design.md    # 現行構成
        ├── aws-architecture-proposal.md  # AWS公開案
        ├── folder-operations.md      # この運用ルール
        ├── seo-url-policy.md         # 公開URLとSEOの方針案
        └── diagrams/                 # 編集情報を含む.drawio.svg
```

`js/`はコード、`docs/`は設計、`record/`などは利用データです。今回の物理改名に合わせて参照を更新し、利用データを保持します。将来の保存先変更も、フォルダ接続・旧データ互換性を確認して行います。

## 2. 正本と生成物

| 内容 | 正本 | 更新先・注意 |
| --- | --- | --- |
| 実装 | `js/`の分割ソース | bundle処理で`app.js`を更新 |
| 共通ルール | ルート`AGENTS.md` | 別ファイルへ同じ規約を複製しない |
| 図 | `docs/diagrams/*.drawio.svg` | 図と編集情報を同じファイルで管理 |
| 現行設計 | 現行の機能・構成資料 | 過去の総合設計書と対象時点を区別 |
| 選定理由 | `docs/decisions/` | 候補・決定と未実装・実装済みを区別 |
| AWS・SEO計画 | `*-proposal.md`とSEO方針 | 実装済みの説明へ混ぜない |
| 利用データ | 既定保存先のJSON・Markdown | Gitコミットや公開成果物に含めない |

## 3. 将来の公開用配置

目標技術はTypeScript・React・Next.js static exportです。`frontend/`の下にページ・共通UI・公開原稿の配置を設計し、`output: 'export'`で生成した`frontend/out/`だけを公開成果物にする予定です。現在はNext.js設定・ページディレクトリ・出力物は存在しません。

以前の`site/`・`dist/`案は未採用です。現行ファイルを追加コピーして正本を増やしません。将来の`backend/`（Python）や`infrastructure/`（IaC候補）も未作成です。予定と実在の一覧は[配置マップ](repository-map.md)で管理します。

SEO用のURLとソースの階層は別です。公開説明・記事を選んで生成し、個人の技術ブログや`record/`を自動で公開入力にしません。

## 4. 変更時の運用

1. VS CodeでGitクローンのルートとブランチを確認します。別のコピーでは作業しません。
2. ソース・個人データ・生成物のどれを変更するのか確認します。
3. 機能追加では該当する分割ソースを変更し、必要なDOM参照とタブ登録を合わせます。
4. コード変更時は既存のbundle・構文確認を行います。資料のみの変更ではアプリを再生成しません。
5. 仕様・保存先・構成が変わったら、該当資料と図を同じ変更単位で更新します。
6. 新規資料は`docs/README.md`の索引へ追加します。技術・サービス選定時は`docs/decisions/`へ理由・代替案・代償・決定/実装状態を記録し、配置を変えたらリポジトリマップを更新します。
7. Gitの変更一覧で、個人データ・秘密値・意図しない生成物が入っていないか確認します。コミット・pushは依頼された範囲で行います。

## 5. 見やすさと保守

- ファイル名は小文字の英数字とハイフンを基本にします。
- 現行と将来案をファイル名・冒頭の状態で区別します。
- 図は目的別に分割します。現行全体図、AWS公開案、保存処理を一枚へ詰め込みません。
- 資料の入口はREADMEに集約し、同じ説明を複数の設計書へ長くコピーしません。
- `final-v2-new`のような正本の複製を増やさず、差分はGitで追います。
- ユーザー操作で変わる個人データのバックアップと、ソースのGit管理を分けます。
