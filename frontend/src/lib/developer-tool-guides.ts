import type { ToolGuideContent } from './tool-guide-content';

export const developerToolGuides = {
  'json-format': {
    features: [
      { icon: 'json', title: 'JSONを読みやすく整形', description: 'ネストを改行と字下げで見やすくします。スペース2文字・4文字・タブを選べます。' },
      { icon: 'text', title: '余分な空白を取り除く', description: '「圧縮する」で、文字列の中身を保ちながら改行や字下げを省けます。' },
      { icon: 'check', title: '構文をチェック', description: '「構文を確認」で、入力がJSONとして正しいかを確認できます。' },
      { icon: 'memo', title: 'JSONファイルの入出力', description: '手元のファイルを読み込み、整形・圧縮結果をコピーまたはダウンロードできます。' },
    ],
    steps: [
      { title: 'JSONを入れる', description: '「JSONの入力」に貼り付けるか、「JSONファイルを読み込む」で手元のファイルを選びます。' },
      { title: '用途に合う処理を選ぶ', description: '読みやすくするなら「字下げ」を選び「整形する」を押します。「圧縮する」「構文を確認」も選べます。' },
      { title: '結果を確認する', description: '整形・圧縮結果は「結果をコピー」または「.jsonをダウンロード」で取り出せます。' },
    ],
    uses: [
      { icon: 'code', title: 'APIレスポンスの確認', description: '一行で返ったJSONを整形して、必要な項目を探します。' },
      { icon: 'check', title: '設定ファイルの構文確認', description: '閉じかっこやカンマの抜けを見つける手掛かりにします。' },
      { icon: 'memo', title: 'テスト用JSONの準備', description: '見やすく整えたデータをファイルにして手元に残します。' },
    ],
    privacy: {
      title: 'JSONはブラウザ内で処理',
      description: '貼り付けたJSONや選んだファイルを、整形・圧縮・構文確認のためにサーバーへ送りません。',
      cards: [
        { icon: 'json', title: '入力と結果は一時表示', description: 'JSONの内容はツールの履歴として保存されません。' },
        { icon: 'memo', title: '必要な結果だけ書き出し', description: '「.jsonをダウンロード」で整形・圧縮結果を手元に置けます。' },
      ],
    },
  },
  'sql-format': {
    features: [
      { icon: 'sql', title: 'SQLを読みやすく整形', description: '句の区切りで改行し、字下げを整え、予約語を大文字にします。' },
      { icon: 'code', title: 'SQLの種類を選べる', description: '標準SQLのほか、PostgreSQL・MySQL・SQLite・SQL Server・BigQueryに対応します。' },
      { icon: 'memo', title: '整形結果をコピー', description: '入力と結果を見比べてから、整形したSQLをコピーできます。' },
    ],
    steps: [
      { title: 'SQLを貼り付ける', description: '「SQLの入力」に整えたい文を貼り付けます。' },
      { title: 'SQLの種類を選ぶ', description: '対象のデータベースに合う「SQLの種類」を選び、「整形する」を押します。' },
      { title: '整形結果を取り出す', description: '「整形結果」を確認し、「結果をコピー」で必要な場所へ移します。' },
    ],
    uses: [
      { icon: 'search', title: 'SQLレビュー', description: '結合条件や絞り込み条件を追いやすい形に整えます。' },
      { icon: 'briefcase', title: 'ログに出たSQLの確認', description: '一行で出力されたクエリを読みやすくします。' },
      { icon: 'book', title: 'SQLの学習', description: 'サブクエリや節のまとまりを字下げで確認します。' },
    ],
    privacy: {
      title: 'SQLをデータベースへ送らず整形',
      description: '整形ライブラリはブラウザ内で動き、入力したSQLをサーバーへ渡しません。',
      cards: [
        { icon: 'sql', title: 'クエリの実行なし', description: 'データベースには接続せず、実行結果や実行可否は確認しません。' },
        { icon: 'memo', title: 'SQLの履歴保存なし', description: '入力と結果は画面内で保持し、再読み込みすると消えます。' },
      ],
    },
  },
  'yaml-format': {
    features: [
      { icon: 'yaml', title: '字下げをそろえる', description: 'スペース2文字または4文字で、YAMLの階層を読みやすく整形します。' },
      { icon: 'check', title: '構文のエラーや警告を確認', description: '構文上の問題を調べ、位置を取得できる場合は行・列も表示します。' },
      { icon: 'book', title: 'コメントや複数文書に対応', description: 'コメントや文書区切りを扱えるため、複数の設定を含むYAMLも確認できます。' },
    ],
    steps: [
      { title: 'YAMLを入れる', description: '「YAMLの入力」に設定ファイルなどの内容を貼り付けます。' },
      { title: '整形か検証を選ぶ', description: '字下げを選んで「整形する」を押します。構文だけを調べるときは「構文を検証」を押します。' },
      { title: '結果を確認する', description: 'エラーや警告があれば入力を見直します。整形した内容は「結果をコピー」で取得できます。' },
    ],
    uses: [
      { icon: 'briefcase', title: 'CI設定の見直し', description: 'ジョブやステップの階層を、字下げをそろえて確認します。' },
      { icon: 'search', title: '設定エラーの調査', description: 'YAMLの構文エラーが示す行や列を手掛かりに修正します。' },
      { icon: 'file-diff', title: '設定レビューの準備', description: '共有前にコメントを含む設定の見た目を整えます。' },
    ],
    privacy: {
      title: 'YAMLの整形・検証はブラウザ内',
      description: '貼り付けた設定をブラウザ内のYAMLライブラリで解析し、サーバーには送りません。',
      cards: [
        { icon: 'memo', title: '設定の履歴保存なし', description: '入力や整形結果はツールに保存されません。必要な結果はコピーできます。' },
        { icon: 'info', title: '検証対象はYAMLの構文', description: '利用サービス固有の項目や値のルールは、そのサービス側で確認してください。' },
      ],
    },
  },
  'file-diff': {
    features: [
      { icon: 'file-diff', title: '変更前と変更後を左右に比較', description: '行番号付きで追加・削除・変更箇所を表示します。' },
      { icon: 'search', title: '行内の違いを強調', description: '変更がある行では、行のどこが変わったかも確認できます。' },
      { icon: 'memo', title: '貼り付けとファイル選択に対応', description: '文章やコードを貼り付けるか、UTF-8のテキストファイルを選択・ドロップできます。' },
      { icon: 'text', title: '空白や改行の違いも比較', description: 'インデントや末尾改行の違いを確認できます。改行コードの比較にはファイル選択が向いています。' },
    ],
    steps: [
      { title: '変更前を入れる', description: '左の「変更前」に文章を貼り付けるか、「変更前のファイルを選択」で読み込みます。' },
      { title: '変更後を入れる', description: '右の「変更後」に比較したい文章やファイルを入れます。' },
      { title: '差分を確認する', description: '「比較する」を押し、「比較結果」で追加・削除・変更の行を確認します。' },
    ],
    uses: [
      { icon: 'memo', title: '原稿の推敲', description: '書き直した部分や、削除した段落を確認します。' },
      { icon: 'code', title: 'ソースコードの確認', description: '変更の前後で書き換わった行を見比べます。' },
      { icon: 'yaml', title: '設定ファイルの比較', description: '値の差や意図しないインデントの変更を探します。' },
    ],
    privacy: {
      title: '文章やファイルはブラウザ内で比較',
      description: 'ファイルを選ぶと、その内容をブラウザが読み込みます。比較用のアップロードは行いません。',
      cards: [
        { icon: 'file-diff', title: '差分の履歴保存なし', description: '両側の入力と比較結果は画面内で保持します。' },
        { icon: 'memo', title: '元ファイルを維持', description: 'ファイルの読み込みと比較で、手元のファイルは書き換わりません。' },
      ],
    },
  },
  'jwt-decode': {
    features: [
      { icon: 'jwt', title: 'JWTの中身を確認', description: 'ピリオドで区切られた3部構成のJWTを読み取ります。' },
      { icon: 'json', title: 'ヘッダーとペイロードを整形', description: 'それぞれを読みやすいJSONで別々に表示します。' },
      { icon: 'memo', title: '必要な部分だけコピー', description: 'ヘッダーとペイロードを個別にコピーできます。' },
    ],
    steps: [
      { title: 'JWTを入力する', description: '「JWTを入力」に、ヘッダー・ペイロード・署名の3部構成のトークンを貼り付けます。' },
      { title: 'デコードする', description: '「デコード」を押し、「ヘッダー」と「ペイロード」のJSONを確認します。' },
      { title: '必要な箇所を取り出す', description: '必要に応じて「ヘッダーをコピー」または「ペイロードをコピー」を押します。' },
    ],
    uses: [
      { icon: 'code', title: '認証開発の切り分け', description: '開発環境のトークンに想定した項目が入っているか確認します。' },
      { icon: 'search', title: 'ヘッダーの項目を確認', description: 'アルゴリズムや鍵IDの記載を読み取ります。' },
      { icon: 'book', title: 'JWTの学習', description: 'サンプルのトークンを使って、各部が持つ情報を確認します。' },
    ],
    privacy: {
      title: 'トークンはブラウザ内で読み取り',
      description: '入力したJWTの中身をブラウザで読み取り、サーバーには送信しません。',
      cards: [
        { icon: 'jwt', title: '署名や有効期限の検証なし', description: '表示された値をトークンの真正性や利用可否の判断には使えません。暗号化されたJWT（JWE）は対象外です。' },
        { icon: 'memo', title: 'トークンを保存しない', description: '入力したJWTと読み取った内容は、ツールの履歴に残りません。' },
      ],
      note: 'トークンやペイロードには認証情報や個人情報が含まれることがあります。コピーした内容の共有先に注意してください。',
    },
  },
  'text-format': {
    features: [
      { icon: 'text', title: '改行と文字幅をそろえる', description: '改行をLFに統一し、全角英数字・全角スペースを半角にできます。' },
      { icon: 'file-diff', title: '空白や重複を整理', description: '文章の前後の空白、空行、重複行を選んで取り除けます。' },
      { icon: 'memo', title: '結果を見比べて取り出す', description: '元の入力を残したまま、結果をコピーしたりTXTで保存したりできます。' },
    ],
    steps: [
      { title: '文章を入れる', description: '「変換前の入力」に整えたい文章を貼り付けます。' },
      { title: '処理を選んで適用する', description: '「変換する内容」で必要な処理にチェックを入れ、「選んだ処理を適用」を押します。' },
      { title: '変換結果を取り出す', description: '「変換結果」を確認し、「結果をコピー」または「.txtをダウンロード」を押します。' },
    ],
    uses: [
      { icon: 'memo', title: '貼り付けた文章の下ごしらえ', description: '空行や前後の空白を取り除き、原稿を読みやすくします。' },
      { icon: 'work-quest', title: '複数リストをまとめる', description: '同じ行が重複しているときは、最初の行を残して整理します。' },
      { icon: 'code', title: '入力データの書式統一', description: '全角英数字を半角にし、改行コードをそろえます。' },
    ],
    privacy: {
      title: '文章の整形はブラウザ内',
      description: '入力した文章はブラウザで変換し、整形のためにサーバーへ送りません。',
      cards: [
        { icon: 'text', title: '入力と結果を自動保存しない', description: '文章や変換結果はツールの履歴に残りません。' },
        { icon: 'memo', title: '変換した文章だけを保存', description: 'TXTをダウンロードすると、選んだ変換の結果を手元に残せます。' },
      ],
    },
  },
  base64: {
    features: [
      { icon: 'base64', title: 'テキストとBase64を相互変換', description: '日本語を含むUTF-8のテキストを変換し、元の文章に戻せます。' },
      { icon: 'code', title: '標準形式とBase64URL', description: '利用先の指定に合わせて2種類の形式を選べます。' },
      { icon: 'check', title: '入力形式の間違いを確認', description: '形式に合わない文字や、UTF-8のテキストに戻せない結果はエラーで知らせます。' },
    ],
    steps: [
      { title: '変換する文字列を入れる', description: '「入力」に元の文章またはBase64文字列を貼り付けます。' },
      { title: '形式と変換方向を選ぶ', description: '「形式」でBase64（標準）かBase64URLを選び、「エンコード」または「デコード」を押します。' },
      { title: '結果を確認する', description: '「変換結果」を確認し、必要なら「結果をコピー」を押します。' },
    ],
    uses: [
      { icon: 'code', title: 'APIのテストデータ作成', description: 'Base64文字列を受け取る処理に渡すサンプルを用意します。' },
      { icon: 'search', title: 'エンコード済みテキストの確認', description: 'UTF-8の元の文章に戻し、内容を確認します。' },
      { icon: 'file-diff', title: '2つの形式を見比べる', description: '標準のBase64とBase64URLで文字の違いを確認します。' },
    ],
    privacy: {
      title: '文字列をブラウザ内で変換',
      description: '元の文字列も変換結果も、エンコード・デコードのためにサーバーへ送りません。',
      cards: [
        { icon: 'memo', title: '入力履歴の保存なし', description: '入力と変換結果は、この画面を開いている間に表示します。' },
        { icon: 'info', title: 'Base64は元に戻せる形式', description: 'Base64の文字列を受け取った人もデコードできます。機密情報の保護には暗号化などが必要です。' },
      ],
    },
  },
  'uuid-generator': {
    features: [
      { icon: 'uuid', title: 'UUID v4を生成', description: 'ブラウザの暗号用乱数機能を使い、ランダムな識別子を生成します。' },
      { icon: 'work-quest', title: '1〜100件を一度に生成', description: '必要な数を指定し、結果を1行ずつ表示します。' },
      { icon: 'memo', title: '生成結果をまとめてコピー', description: '複数の識別子を一括で取り出せます。' },
    ],
    steps: [
      { title: '件数を指定する', description: '「生成する数」に1〜100の範囲で必要な件数を入力します。' },
      { title: 'UUIDを作る', description: '「生成する」を押し、「生成結果」を確認します。' },
      { title: 'まとめて取り出す', description: '「一括コピー」を押して、必要な場所へ貼り付けます。' },
    ],
    uses: [
      { icon: 'code', title: 'APIのテスト用ID', description: 'リクエスト例に入れる識別子を作ります。' },
      { icon: 'sql', title: 'サンプルレコードの作成', description: '複数の試験データに使うIDをまとめて用意します。' },
      { icon: 'memo', title: '開発中の仮データ', description: '動作確認や資料に必要なUUIDを用意します。' },
    ],
    privacy: {
      title: '識別子をブラウザ内で生成',
      description: 'UUID v4はブラウザの機能で生成し、件数や結果を生成用サーバーへ送りません。',
      cards: [
        { icon: 'uuid', title: '生成履歴なし', description: '生成済みのUUIDをツール内に保存する機能はありません。' },
        { icon: 'memo', title: '必要なIDは手元に控える', description: '再読み込みに備えて、使うIDは一括コピーで取り出せます。' },
      ],
    },
  },
  'password-generator': {
    features: [
      { icon: 'password', title: '長さと件数を指定', description: '最小・最大文字数と生成する数を選び、一度に複数の候補を作れます。' },
      { icon: 'text', title: '使う文字や記号を調整', description: '大文字・小文字・数字・記号を選び、使う記号を個別に指定できます。' },
      { icon: 'check', title: '見間違えやすい文字を除く', description: '手入力が必要なときに、似た形の文字を候補から除けます。' },
      { icon: 'memo', title: 'コピー・TXTの書き出し', description: '候補を個別・一括でコピーし、TXTにも書き出せます。' },
    ],
    steps: [
      { title: '使う文字を選ぶ', description: '「パスワードに含む文字」を選びます。使う記号は「詳細設定」で調整できます。' },
      { title: '長さと数を指定する', description: '「最小文字数」「最大文字数」「生成する数」を設定し、「生成する」を押します。' },
      { title: '候補を取り出す', description: '使う候補をコピーします。まとめて取り出す場合は「一括コピー」や「ダウンロード (TXT)」を使います。' },
    ],
    uses: [
      { icon: 'password', title: '新しいサービス用の候補', description: 'サービスが指定する長さや文字種に合わせて候補を作ります。' },
      { icon: 'code', title: '開発・検証用の入力例', description: 'テストで必要な文字数の候補をまとめて作ります。' },
      { icon: 'text', title: '手入力しやすい候補', description: '別の機器へ入力するときに、見分けにくい文字を候補から外せます。' },
    ],
    privacy: {
      title: 'パスワードはブラウザ内で生成',
      description: 'ブラウザの暗号用乱数を使って生成します。条件や生成結果をサーバーへ送信しません。',
      cards: [
        { icon: 'password', title: '生成結果を自動保存しない', description: '候補は画面内で表示され、ツールの履歴には残りません。' },
        { icon: 'memo', title: 'TXTには候補がそのまま入る', description: 'ダウンロードしたファイルは平文です。コピーした内容も扱いに注意してください。' },
      ],
    },
  },
} satisfies Record<string, ToolGuideContent>;
