# 公開URL・SEOの運用方針案

作成日：2026-11-02。更新日：2026-11-11。対象：`daitai-web-kaiketsu-man`。2026-11-10にCloudFront標準ドメインでβ版を初回配信しました。公開後のSEO監査と記事化の記録は第8節を参照してください。

βでは`https://dxxxxxxxxxxxxx.cloudfront.net/`形式の標準URLを使い、独自ドメインは取得せず、利用状況を見て将来検討します。以下のパス案はβの標準ホスト名にも適用できる設計案です。公開・計測・独自ドメイン移行の課題と完了条件は[公開に向けた残課題](残課題.md)を正本とします。

## 現在の実装範囲（2026-11-05）

`/`、`/tools/`（機能一覧）、`/tools/{slug}/`（17ツール提供）、`/articles/{slug}/`（旧記事URLからの案内4件）、`/about/`、`/technical-notes/`、`/notices/`、法務・連絡案内と404を静的生成する。ツールへは左メニューと機能一覧から移動でき、トップの一覧・検索・カテゴリはダッシュボードへ変更する（2026-11-05、ローカルChromeで受入確認済み）。`/app/`は未実装。17ツールは公開オリジン設定時にindex対象とする。公開先オリジンをNEXT_PUBLIC_SITE_URLに設定するまで全体noindex・robotsクロール停止とし、架空canonicalを出さない。設定後はトップ・About・お知らせ一覧・機能一覧・提供中の17ツールをサイトマップに含め、技術ノート一覧は記事がある場合に掲載する。読みものの本文は関連ツールに掲載し、旧記事URLの案内ページはnoindexとし、サイトマップから除外する。公開先未設定の最終成果物へ戻し、全HTMLのnoindex・空サイトマップ・robotsのクロール停止・仮canonicalなしも確認済み。

技術ノートはnote記事への外部リンク一覧で、初期0件です。0件の一覧はnoindex・サイトマップ除外とし、記事の実URL登録と公開元設定が揃ったビルドで一覧をindex対象へ変更します。noteの外部記事URLをこのサイトのサイトマップへ含めません。登録方法は[公開技術ノート運用](frontend/公開技術ノート運用.md)を参照します。

公開URLはsrc/appのルート配置で決まり、src/componentsや内部資料の階層がSEO順位へ直接作用するわけではない。ソースとURLの対応は[トップ実装設計](frontend/トップページ実装設計.md)を参照する。以下の案には未実装の将来ページも含む。

## 1. SEOとSSOは別

SEOは検索エンジン最適化です。SSOはログインを統一する仕組みです。本資料ではSEOを扱います。内部の資料フォルダを整理するだけでは、公開サイトの検索評価は変わりません。

旧実装は`index.html`内のタブ切り替えを中心に動くアプリで、各タブが独立した公開ページになっているわけではありません。フォルダを増やすだけで、それぞれのツールが検索対象になるとは扱いません。

## 2. 公開URLの案

| URL例 | 内容 | 索引の方針案 |
| --- | --- | --- |
| `/` | サイトの紹介・ツール一覧 | 対象 |
| `/tools/` | 公開ツールの案内一覧 | 独自の説明があれば対象 |
| `/tools/memo/` | メモ機能の用途・使い方・保存方式 | 公開説明を対象にする |
| `/tools/study-vault/` | 学習機能の用途・使い方 | 公開説明を対象にする |
| `/articles/bruno-introduction/` | 公開を選択した技術記事 | 対象 |
| `/app/` | 個人データを扱うアプリの操作画面 | 説明ページと分離しnoindexを基本案とする |

これは将来を含むURL設計案です。現在の実装範囲は冒頭の節を参照します。公開する機能だけを一覧に追加します。URLが増えれば順位が上がるという意味ではありません。

## 3. 検索向けの本文をHTMLに含める

各説明ページは、固有のtitle、description、h1、本文、関連ページへのリンクを含むHTMLとして生成する案です。説明ページからアプリを起動できるようにし、個人データを検索向けの本文として出力しません。

タブの表示をJSで切り替えるだけの画面と、ツールの用途を説明する公開ページを分けます。GoogleがJavaScriptを扱えないという意味ではなく、公開内容と個人データの境界を明確にし、URLごとの内容を運用しやすくするためです。

現行の`index.html`のtitleは汎用的なものです。公開するときはサイトとページの内容に合うtitleを設定する対象になります。新サイトでは各ページのtitle・descriptionと静的HTMLを実装し、旧index.htmlは公開ビルドから参照しません。

## 4. URL運用ルール

- 例のような短く説明的なパスを使います。階層を深くするほど有利になるわけではありません。
- 小文字・ハイフン区切りと末尾スラッシュの有無を統一します。記事タイトルの修正だけでslugを変えません。
- canonical、内部リンク、サイトマップは同じ正規URLを参照します。
- 公開説明には親ページと関連ツール・関連記事へのリンクを設けます。
- 旧URLを変更する場合は対応する新URLへ恒久リダイレクトし、循環や多段転送を避けます。
- 未知のURLを200のトップへ一律に戻しません。適切な404を返します。
- 本文が同じ重複ページを、ツール名やURLだけ変えて大量生成しません。

## 5. 個人データ・検証環境

公開ビルドにメモ、カレンダー、支出、StudyVaultの問題、ローカル記事、AGENTS.md、認証情報を含めません。アプリの既存データを説明ページ生成の入力にはしません。

`noindex`やrobots.txtはアクセス制御ではありません。秘密のページや検証環境には必要に応じた到達制御を設けます。noindexを読む必要のあるページをrobots.txtでクロール禁止にする設計にも注意します。`/app/`のnoindexは、端末内データを保護する仕組みの代わりにはなりません。

## 6. 公開前の確認順

1. 公開してよい機能・記事を選び、URLを固定します。
2. 生成HTMLのtitle・description・本文・canonicalを確認します。
3. サイトマップとrobotsの方針を決めます。
4. 200・恒久リダイレクト・404の応答を実配信経路で確認します。
5. 公開成果物に個人データがないことを確認します。
6. HTTPS公開元で公開ルートと、メモ・カレンダー・収支・学習のブラウザ内保存を確認します。
7. 公開後、Search Consoleで取得・登録状況を確認します。

## 7. 一次情報

- [Google：URL構造](https://developers.google.com/search/docs/crawling-indexing/url-structure)
- [Google：クロールとインデックス](https://developers.google.com/search/docs/crawling-indexing)
- [AWS公開構成案](AWS構成案.md)
- [フォルダ構成・運用ルール](フォルダ構成と運用ルール.md)

## 8. note記事用の記録：個人開発サイトのSEOを確認する

仮題は「Next.jsで作った個人開発サイトのSEO、公開後に何を確認したか」。初心者向けの備忘録として、用語を確認してから、だいたいWebで解決するマンのコード・生成HTML・公開URLで確かめたことを順に紹介する。2026-11-11の監査は読み取りのみ。以下の改善候補は、この監査時点では未実施。

### SEOとは何か、どこを評価するか

SEO（Search Engine Optimization）は、検索エンジンがページを見つけて理解し、検索する人が結果から自分の目的に合うページを選びやすくする取り組み。記事では次の違いを、たとえば「画像からAAを作る」という検索と `/tools/ascii-art/` の対応で説明する。

| 観点 | 記事で説明する内容 | このPJでの確認方法 |
| --- | --- | --- |
| 発見・クロール | クローラーがリンクやサイトマップからURLを知り、ページを取得する。検索候補にするには、Googlebotがアクセスでき、HTTP 200で登録対象の内容が取得できることが基本 | トップのHTMLからツールへリンクできるか、robots.txtで許可されているか、配信先から200が返るかを確認 |
| インデックス・正規URL | インデックスは検索用の登録。canonicalは同じ内容のURLが複数あるときに優先したいURLを伝える。サイトマップは発見と正規URLの手がかり。最終的にGoogleが選んだURLと登録状況はSearch Consoleで確認する | HTMLのcanonicalとサイトマップを比較し、Google側の結果は別途URL検査で確認する |
| 検索語との関連性と内容の質 | 何ができるページか、目的を果たすのに十分か、説明が正確で信頼できるかを考える。Googleは複数の仕組みやシグナルを使う。固定の配点表や、全ページに当てはまる文字数目標は公開されていない | 「画像からAAを作成」「作業時間から休憩を引いて集計」など、実際の機能と検索する人の目的がタイトル・本文から伝わるか確認 |
| 検索結果の表示・利用体験 | titleは検索結果のタイトルの候補、descriptionは説明文の候補。検索語によってGoogleが本文などから選び直すこともある。HTTPS、モバイル表示、実際の読み込みや操作の快適さも確認する | 今回はHTMLとHTTPS応答を確認。Core Web Vitalsの実測は未実施。JSON-LDは検索結果の表示形式を補う施策として扱う |
| 結果の計測 | Search Consoleの表示回数、クリック数、CTR（クリック数÷表示回数）、平均掲載順位をページ・検索語別に追う。これらは観測指標。CloudFrontのリクエスト数やPVとは集計対象が異なる | 変更日・対象URL・検索語・観測期間を記録し、比較する。今回の監査で順位や流入の増加は測定していない |

### このPJで実装していたことと、今回確認した結果

- **画面をURLに分けた。** 旧版は1枚のHTMLをタブで切り替えていた。公開版ではNext.jsの静的出力と `generateStaticParams` を使い、17ツールに個別URLを持たせた。各ページの使い方や関連する読みものは初期HTMLに入り、利用者が入力したメモや予定はブラウザ内に保存する。記事では「SEOのためにフォルダ名を決める」と「公開URLと本文を設計する」の違いを説明する。[Next.js設定](../frontend/next.config.ts) · [ツール共通ページ](../frontend/src/app/tools/%5Bslug%5D/page.tsx)
- **公開用のMetadataを出した。** GitHub ActionsでCloudFrontのHTTPSオリジンを `NEXT_PUBLIC_SITE_URL` に渡してビルドする。公開サイトと一時フォルダの公開用ビルドを照合し、トップ・機能一覧・全17ツール・技術ノート・旧読みもの4ページの計24ページで、タイトル・説明・H1などの出力が一致した。トップと全17ツールはHTTP 200、ツールごとに固有のtitle・descriptionとH1が1つある。トップの初期HTMLから全17ツールへのリンクを確認した。[Metadata](../frontend/src/lib/metadata.ts) · [配信ワークフロー](../.github/workflows/beta-site.yml)
- **検索対象とURLを揃えた。** 公開のrobots.txtとsitemap.xmlはHTTP 200。サイトマップの全21 URLがHTTP 200を返し、それぞれのcanonicalと一致した。未知のURLでは404が返った。公開URLを渡さないビルドはクロール停止・空のサイトマップ・仮canonicalなし。CloudFrontを意図的に停止していた間はDNSでアドレスを取得できず、再公開の反映後に200を確認した。[robots.txtの生成](../frontend/src/app/robots.ts) · [サイトマップの生成](../frontend/src/app/sitemap.ts)
- **検索対象にしないページを決めた。** 技術ノートは当時0件だったため、公開HTMLは `noindex, follow` でサイトマップの対象外。note記事を登録すると、一覧が検索対象となる設計。旧読みもの4件は本文を関連ツール内に移したため、旧URLは案内ページとして残し、検索対象から外している。[技術ノートの定義](../frontend/src/lib/technical-notes.ts) · [旧読みものページ](../frontend/src/app/articles/%5Bslug%5D/page.tsx)
- **残った課題を確かめた。** 「メモ」「カレンダー」など一部の検索向けタイトルが短く、グループ整理や実働時間集計などの特徴が本文にしかない。CloudFrontでは `/tools/memo` と `/tools/memo/index.html` も200を返すが、いずれもcanonicalは `/tools/memo/`。公開HTMLにJSON-LDは未実装。これらを区別し、クロール不能といった問題と同じ優先度にしない。[ツールの文言](../frontend/src/lib/site-data.ts) · [CloudFrontのURL処理](../infrastructure/viewer-request.js)

### 次の作業を記事に反映する方法

改善を実施したら、日付、対象URL、変更前後の表示またはHTTP応答、確認方法、公開したコミット、Search Consoleの観測結果を追記する。実施前の候補と適用済みの変更を区別する。改善前後のデータが揃うまでは、流入が増えたという結論は出さない。

1. 再公開したURLをSearch Consoleで検査し、サイトマップの提出と登録状況を記録する。
2. 代表ツールのtitle・descriptionを具体化し、変更前後のHTMLを保存する。画面の短いツール名との使い分けも記事の題材にする。
3. 技術ノートへ公開済み記事と自サイト向けの要約を追加し、該当するツールへリンクする。
4. 配信後の自動確認を全ツールに広げ、URL別表記の恒久転送は正規URLの選ばれ方を見て判断する。構造化データは必要性とGoogleの対応条件を確認してから検討する。

記事の順番は、公開時の疑問 → SEOと検索の仕組み → 静的サイトで用意したもの → 実際に使った確認方法と結果 → 優先して直す点 → Search Consoleで経過を追う、を想定する。初回は確認した時点の備忘録として成立させ、流入の比較ができたら続編につなげる。

- [Google Search Central：SEOスターターガイド](https://developers.google.com/search/docs/fundamentals/seo-starter-guide)
- [Google Search Central：検索登録の技術要件](https://developers.google.com/search/docs/essentials/technical)
- [Google Search Central：ユーザーに役立つコンテンツの自己評価](https://developers.google.com/search/docs/fundamentals/creating-helpful-content)
- [Google Search Central：タイトルリンク](https://developers.google.com/search/docs/appearance/title-link) · [スニペット](https://developers.google.com/search/docs/appearance/snippet)
- [Google Search Central：正規URLの指定](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls) · [ページの利用体験](https://developers.google.com/search/docs/appearance/page-experience)
- [Search Console：URL検査](https://support.google.com/webmasters/answer/9012289) · [検索パフォーマンス](https://support.google.com/webmasters/answer/7576553)

### 実施記録：トップページの検索向け文言と見出し（2026-11-11）

- 変更前のtitleは「だいたいWebで解決するマン｜日々の作業を楽にする便利ツール」。変更後は「だいたいWebで解決するマン｜登録不要・無料の便利ツール集」。トップだけでtitleを上書きし、共通のタイトルテンプレートは各ページで引き続き使う。[トップのMetadata](../frontend/src/app/page.tsx)
- meta descriptionには、メモ・カレンダーに加え、JSON整形・ファイル比較・画像ツールを具体例として記載した。H1は「日々の作業を、ちょっと楽に。」から「日々の作業を、Webでもっと手軽に。」へ変更し、直下の説明で登録不要・無料で使えることを伝える。[トップの表示](../frontend/src/components/home-content.tsx)
- 公開URLを設定した静的ビルドを変更前と照合し、トップのtitle・description・H1を確認した。canonical・OGP・robots・サイトマップ・17ツールのMetadataは一致した。PC幅とスマホ幅で表示とナビゲーションを確認し、ローカルでメモ・予定・支出の保存結果がトップに出ることも確認した。
- ローカル検証済み。公開適用日とSearch Consoleの結果は公開後に記録する。

### 実施記録：トップから代表ツールへの内部リンク（2026-11-11）

- キャッチコピーと記録カードの間に、メモ・カレンダー・昼メシ裁判・SQL整形への固定リンクを追加した。既存のサイドバーは全ツールの入口として使い、おすすめの下からは機能一覧へ移動できる。[トップの表示](../frontend/src/components/home-content.tsx)
- 公開用の静的HTMLに5つの通常リンクが出力されることと、トップのH1・Metadata・robots.txt・サイトマップが変更前と一致することを確認した。ローカルのPC幅・スマホ幅でリンクの動作と配置を確認済み。公開適用と検索流入の比較は未実施。

## Search Consoleの所有権確認（2026-11-20）

CloudFront標準URLはURLプレフィックスで登録し、HTMLタグ方式を使用する。確認タグは`frontend/src/app/layout.tsx`のMetadata `verification.google`で出力する。計測タグとは別の設定で、確認後も所有権を維持するため削除しない。

公開トップのheadに`google-site-verification`が出力された後、Search Consoleで「確認」を実行する。その後`sitemap.xml`を送信し、URL検査でインデックス登録状況を確認する。タグの公開だけでは所有権確認やインデックス登録が完了したとは扱わない。
