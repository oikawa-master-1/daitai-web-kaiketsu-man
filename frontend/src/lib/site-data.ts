export type IconName = "search" | "menu" | "close" | "chevrons-left" | "chevrons-right" | "expand" | "shrink" | "arrow-right" | "briefcase" | "home" | "grid" | "check" | "info" | "memo" | "calendar" | "expense" | "text" | "json" | "book" | "code" | "roulette" | "ascii-art" | "password" | "file-diff" | "base64" | "uuid" | "jwt" | "sql" | "yaml" | "lunch-court" | "work-quest" | "markdown-editor";
export type CategoryId = (typeof CATEGORIES)[number]["id"];
export type Tool = { slug: string; name: string; description: string; category: CategoryId; directoryOrder: number; icon: IconName; keywords: string[]; intro: string; tips: string[]; status: "available" | "coming-soon"; };
export type Article = { slug: string; title: string; description: string; toolSlugs: [string, ...string[]]; sections: { heading: string; paragraphs: string[]; bullets?: string[] }[]; };

export const CATEGORIES = [
  { id: "daily", label: "生活・タスク管理" },
  { id: "development", label: "開発・プログラミング" },
  { id: "conversion", label: "変換・生成" },
  { id: "learning", label: "学習・勉強" },
  { id: "random", label: "遊び・ランダム" },
  { id: "image", label: "画像・クリエイティブ" },
  { id: "writing", label: "文書作成・テキスト編集" },
] as const;

export const TOOLS: Tool[] = [
  {
    "slug": "memo",
    "name": "メモ",
    "description": "思いついたことを、すぐ書き留める",
    "category": "daily",
    "directoryOrder": 1,
    "icon": "memo",
    "keywords": [
      "メモ",
      "ノート",
      "記録",
      "文章"
    ],
    "intro": "アイデアや、あとで見返したいことを書き留めるメモです。タイトルと本文を保存し、グループと並び順で整理できます。",
    "tips": [
      "メモ一覧の「新しいメモ」を押します。",
      "タイトルと本文を入力し、必要に応じてグループを選びます。",
      "メモは10分ごと、またはサイト内のリンクで別ページへ移動するときに保存します。すぐに残したいときは「メモを保存」を押します。"
    ],
    "status": "available"
  },
  {
    slug: 'markdown-editor', name: 'マークダウンエディタ', description: 'Markdown文書を作成・プレビューし、グループで管理。登録不要・無料でMDファイルの読み込み・書き出しに対応。',
    category: 'writing', directoryOrder: 1, icon: 'markdown-editor', keywords: ['Markdown', 'マークダウン', 'MD', '文書', 'エディタ', 'プレビュー'],
    intro: '技術文書や記事の下書きをMarkdownで編集し、文書とグループをブラウザ内で管理できます。',
    tips: ['「新しい文書」で作成します。', '編集・プレビュー・分割を切り替えられます。', '文書は自動保存。大切な記録はMDやJSONで書き出してください。'], status: 'available',
  },
  {
    "slug": "calendar",
    "name": "カレンダー",
    "description": "予定と作業時間をまとめて管理",
    "category": "daily",
    "directoryOrder": 2,
    "icon": "calendar",
    "keywords": [
      "カレンダー",
      "予定",
      "日付",
      "勤務",
      "時間",
      "スケジュール"
    ],
    "intro": "日ごとの予定や作業時間を記録するカレンダーです。休憩を差し引いた実働時間と月合計を確認できます。",
    "tips": [
      "カレンダーで記録したい日を選びます。",
      "予定名やメモを入力します。作業時間を記録するなら、開始・終了と休憩時間も入力します。ステッカーは1日3つまで貼れます。",
      "「この日を保存」または「変更を保存」を押します。有効な変更は「閉じる」でも保存できます。"
    ],
    "status": "available"
  },
  {
    "slug": "expense",
    "name": "支出管理",
    "description": "日々の支出をシンプルに記録",
    "category": "daily",
    "directoryOrder": 3,
    "icon": "expense",
    "keywords": [
      "支出",
      "家計",
      "お金",
      "収支",
      "金額",
      "計算"
    ],
    "intro": "収入と支出を円単位で記録し、月の合計やカテゴリ別の支出を確認できます。",
    "tips": [
      "「明細追加」で日付、カテゴリ、金額、区分を指定します。メモは必要なときに入力します。",
      "「追加」を押して登録します。登録した明細をクリックすると編集できます。",
      "画面上部で確認したい月を選び、明細の下にある「収支グラフ」で月の合計やカテゴリ別の支出を確認します。"
    ],
    "status": "available"
  },
  {
    "slug": "text-format",
    "name": "テキスト整形",
    "description": "文章の整形や文字数の確認に",
    "category": "conversion",
    "directoryOrder": 1,
    "icon": "text",
    "keywords": [
      "テキスト",
      "文章",
      "文字数",
      "改行",
      "空白",
      "整形",
      "変換"
    ],
    "intro": "文字数を確かめたり、空白・改行・重複行を整えたりできます。入力と結果を見比べ、コピーやファイルで取り出せます。",
    "tips": [
      "「変換前の入力」に文章を貼り付けます。文字数と行数は入力すると表示されます。",
      "空行の削除など、必要な項目を選んで「選んだ処理を適用」を押します。",
      "変換結果を確認し、「結果をコピー」または「.txtをダウンロード」で取り出します。"
    ],
    "status": "available"
  },
  {
    "slug": "json-format",
    "name": "JSON整形",
    "description": "JSONを読みやすく整える",
    "category": "development",
    "directoryOrder": 1,
    "icon": "json",
    "keywords": [
      "JSON",
      "ジェイソン",
      "整形",
      "開発",
      "データ",
      "検証"
    ],
    "intro": "JSONの構文を確認して、字下げや圧縮を行います。数値の表記や重複キーを保持し、ブラウザ内で処理します。",
    "tips": [
      "「JSONの入力」に貼り付けるか、「JSONファイルを読み込む」を押します。",
      "字下げを選んで「整形する」を押します。用途に応じて「圧縮する」や「構文を確認」も使えます。",
      "整形・圧縮した結果は「結果をコピー」または「.jsonをダウンロード」で取り出せます。"
    ],
    "status": "available"
  },
  {
    "slug": "study-vault",
    "name": "学習ノート",
    "description": "問題をまとめて、くり返し学ぶ",
    "category": "learning",
    "directoryOrder": 1,
    "icon": "book",
    "keywords": [
      "学習",
      "ノート",
      "問題",
      "勉強",
      "StudyVault",
      "試験",
      "復習"
    ],
    "intro": "覚えたいことを問題にして、カテゴリごとに回答できます。複数正解にも対応し、回答確定後に全選択肢と問題の解説を確認できます。",
    "tips": [
      "カテゴリを選び、「問題を管理」の「問題を追加」から問題文と選択肢を入力します。",
      "正解にチェックを入れ、必要に応じて解説を書いて「問題を保存」を押します。",
      "カテゴリを選び、「問題を解く」から演習を始めます。「回答を確定」で判定と解説を確認できます。"
    ],
    "status": "available"
  },
  {
    "slug": "roulette",
    "name": "ルーレット",
    "description": "入力した候補から1件をランダムに選ぶ",
    "category": "random",
    "directoryOrder": 1,
    "icon": "roulette",
    "keywords": ["ルーレット", "抽選", "ランダム"],
    "intro": "ランチの候補や作業の順番を決めるときに使えます。入力と結果はこの画面の中だけで扱います。",
    "tips": [
      "候補1から順に、異なる名前を2件以上入力します。「候補欄を追加」や「削除」で枠の数を調整できます。",
      "「回す」か、長めに回る「じっくり回す」を押します。どちらも候補ごとの当たりやすさは同じです。",
      "回転が止まると結果が表示されます。同じ候補でもう一度回せます。"
    ],
    "status": "available"
  },
  {
    "slug": "ascii-art",
    "name": "アスキーアート(AA)作成",
    "description": "画像の濃淡を文字に置き換えてアスキーアートを作る",
    "category": "image",
    "directoryOrder": 1,
    "icon": "ascii-art",
    "keywords": ["AA", "アスキーアート", "画像", "文字絵"],
    "intro": "画像の輪郭や濃淡を、等幅の文字で描きます。選んだ画像はブラウザ内で変換します。",
    "tips": [
      "画像を選ぶか、「ダイブマンで試す」を押します。",
      "「細かさ（横幅）」で使う文字数を変えます。濃淡の差は「コントラスト」で調整します。",
      "Markdown対応のチャットやメモには「Markdownでコピー」を使うと、コードブロックとして貼り付けられます。「AAをコピー」では、書式付きの貼り付けに対応するアプリへ等幅フォントと行間も渡します。",
      "文字の配置や行間を保ったまま共有したいときは、「PNGで保存」で画像にします。"
    ],
    "status": "available"
  },
  {
    "slug": "password-generator",
    "name": "パスワード生成",
    "description": "文字数・文字種・記号を選んでパスワードを生成",
    "category": "conversion",
    "directoryOrder": 4,
    "icon": "password",
    "keywords": ["パスワード", "生成", "ランダム"],
    "intro": "文字数と使う文字の種類を指定して、ブラウザ内でパスワードを作れます。",
    "tips": [
      "最小・最大文字数と生成する数を指定します。初期設定は24文字で1件です。",
      "パスワードに含める文字種にチェックを入れます。記号は「詳細設定」で個別に選べます。手入力する場合は「間違えやすい文字を含めない」も使えます。",
      "「生成する」を押します。結果は個別・一括でコピーでき、1件ずつ改行したTXTとしても保存できます。"
    ],
    "status": "available"
  },
  {
    "slug": "file-diff",
    "name": "ファイルDiff",
    "description": "文章・コードを貼り付けるかファイルを読み込んで、追加・削除・変更箇所を比較",
    "category": "development",
    "directoryOrder": 4,
    "icon": "file-diff",
    "keywords": ["差分比較", "テキスト比較", "コード比較", "Diff"],
    "intro": "文章、ソースコード、設定ファイルなどを左右に並べて比較します。入力と結果はブラウザ内だけで扱います。",
    "tips": [
      "左に変更前、右に変更後を貼り付けます。UTF-8のテキストファイルを選択するか、左右の枠へドロップすることもできます。",
      "「比較する」を押すと、行番号付きで追加・削除・変更を表示します。変更した行は、行内で違う文字も強調します。",
      "空白やインデントも比較します。ファイルをそのまま読み込むと、改行コードや末尾改行の違いも確認できます。"
    ],
    "status": "available"
  },
  {
    "slug": "base64",
    "name": "Base64変換",
    "description": "UTF-8のテキストをBase64へ変換し、Base64からテキストに戻す",
    "category": "conversion",
    "directoryOrder": 2,
    "icon": "base64",
    "keywords": ["Base64", "Base64URL", "エンコード", "デコード"],
    "intro": "日本語を含むテキストをBase64に変換したり、元に戻したりできます。",
    "tips": [
      "エンコードかデコードを選び、入力欄に内容を貼り付けます。",
      "標準のBase64かBase64URLを選び、変換結果を確認します。"
    ],
    "status": "available"
  },
  {
    "slug": "uuid-generator",
    "name": "UUID生成",
    "description": "UUID v4を1〜100件まとめて生成",
    "category": "conversion",
    "directoryOrder": 3,
    "icon": "uuid",
    "keywords": ["UUID", "GUID", "ランダム", "識別子"],
    "intro": "テストデータなどに使うUUID v4をブラウザ内で生成します。",
    "tips": [
      "生成する数を1〜100件で指定して「生成する」を押します。",
      "結果は1行に1件表示します。「一括コピー」でまとめてコピーできます。"
    ],
    "status": "available"
  },
  {
    "slug": "jwt-decode",
    "name": "JWTデコード",
    "description": "JWTのヘッダーとペイロードをJSONで読み取る",
    "category": "development",
    "directoryOrder": 5,
    "icon": "jwt",
    "keywords": ["JWT", "JWS", "Base64URL", "認証"],
    "intro": "JWTのヘッダーとペイロードを確認できます。署名やトークンの有効性の検証は行いません。",
    "tips": [
      "3つの部分に分かれたJWTを入力欄に貼り付けます。",
      "デコードしてヘッダーとペイロードを確認します。暗号化されたJWEは対象外です。"
    ],
    "status": "available"
  },
  {
    "slug": "sql-format",
    "name": "SQL整形",
    "description": "SQLを方言に合わせて改行・インデントで読みやすく整形",
    "category": "development",
    "directoryOrder": 2,
    "icon": "sql",
    "keywords": ["SQL", "整形", "PostgreSQL", "MySQL"],
    "intro": "SQLをブラウザ内で整形して読みやすくします。",
    "tips": [
      "SQLを貼り付け、利用しているデータベースに合わせて方言を選びます。",
      "整形結果を確認します。クエリは実行しません。"
    ],
    "status": "available"
  },
  {
    "slug": "yaml-format",
    "name": "YAML整形・検証",
    "description": "YAMLの構文を確認し、インデントなどの書式を整える",
    "category": "development",
    "directoryOrder": 3,
    "icon": "yaml",
    "keywords": ["YAML", "整形", "検証", "インデント"],
    "intro": "設定ファイルなどのYAMLを整形し、構文上の問題を確認できます。",
    "tips": [
      "YAMLを入力欄へ貼り付けます。",
      "整形または構文検証を行います。製品固有の設定ルールは各製品で確認してください。"
    ],
    "status": "available"
  },
  {
    "slug": "lunch-court",
    "name": "昼メシ裁判",
    "description": "昼ごはんの候補と推しポイントを並べて、ダイブマン裁判長に決めてもらう",
    "category": "random",
    "directoryOrder": 2,
    "icon": "lunch-court",
    "keywords": ["昼メシ", "ランチ", "抽選", "ダイブマン"],
    "intro": "昼ごはんが決まらないとき、候補を並べてダイブマン裁判長に判決を出してもらえます。",
    "tips": [
      "昼ごはんの候補を2つ以上入力します。「候補を追加」で最大5つまで並べられます。",
      "推しポイントは自由に書けます。「判決を出す」を押すと、演出のあとに今日の一皿が発表されます。"
    ],
    "status": "available"
  },
  {
    "slug": "work-quest",
    "name": "今日の作業クエスト",
    "description": "今日の作業をRPG風の依頼書にして、終わった作業にチェックを付ける",
    "category": "daily",
    "directoryOrder": 4,
    "icon": "work-quest",
    "keywords": ["クエスト", "タスク", "ToDo", "作業"],
    "intro": "今日の作業を最大20件、RPG風の依頼書にまとめて進捗を確認できます。",
    "tips": [
      "今日取り組む作業を入力し、「依頼書を作る」を押します。",
      "完了した作業にチェックを付けます。依頼書を作った後も作業の追加・編集・削除ができます。",
      "依頼書と進捗はブラウザ内に自動保存します。"
    ],
    "status": "available"
  },
];

export const ARTICLES: Article[] = [
  {
    "slug": "browser-storage-backup",
    "title": "ブラウザ内の保存先とバックアップ",
    "description": "ブラウザ内の保存と、手元に残すバックアップの違いを知っておきましょう。",
    "toolSlugs": ["memo", "calendar", "expense", "study-vault"],
    "sections": [
      {
        "heading": "ブラウザに残るデータとは",
        "paragraphs": [
          "ブラウザを閉じてもメモなどの記録が残るのは、端末内にデータを保存する仕組みがあるためです。画面を表示している間だけ使うメモリとは違い、再び開いたときにも読み出せます。",
          "同じ端末でも、別のブラウザや別のプロフィールでは保存先が分かれます。ほかのパソコンへ自動で同じ内容が表示されるとは限りません。"
        ]
      },
      {
        "heading": "保存とバックアップを分ける",
        "paragraphs": [
          "端末内の保存は便利ですが、それだけで大切な記録の予備ができるわけではありません。サイトデータの削除や端末の故障に備え、必要な内容は別の場所にも残しましょう。"
        ],
        "bullets": [
          "使うサービスの保存先と同期の有無を確認する",
          "書き出し機能があれば定期的に手元へ保存する",
          "読み込み方法も確認し、バックアップが開けることを確かめる"
        ]
      },
      {
        "heading": "保存先が変わるとき",
        "paragraphs": [
          "機種変更やブラウザの変更、サイトのドメイン変更では、以前の内容をそのまま読み出せない場合があります。移行前に書き出し、移行先で内容を確認すると、記録を見失いにくくなります。",
          "このサイトでは、ツール画面の「バックアップ・JSONの読み込み」から、保存済みの記録を書き出したり読み込んだりできます。"
        ]
      }
    ]
  },
  {
    "slug": "json-format-basics",
    "title": "JSON整形でできること",
    "description": "読みやすくする整形と、データの内容を確認する検証の違いを整理します。",
    "toolSlugs": ["json-format"],
    "sections": [
      {
        "heading": "字下げで構造を読みやすくする",
        "paragraphs": [
          "JSONは、名前と値の組み合わせや配列を使ってデータを表す形式です。一行に詰められたデータも、改行と字下げを整えると、どこからどこまでが一つのまとまりなのかを追いやすくなります。",
          "整形は見た目を読みやすくする操作です。元の情報を変えないことが基本なので、結果を確認するときは値や項目が残っているかも見比べましょう。"
        ]
      },
      {
        "heading": "構文と内容の正しさは別",
        "paragraphs": [
          "括弧の閉じ忘れや余分なカンマがあれば、JSONとして読み取れないことがあります。一方、JSONとして正しくても、日付や金額などの値が意図と違う場合はあります。",
          "整形できたことだけで業務上の正しさまで確認できたとは考えず、必要な項目や値の条件は別に確認します。"
        ]
      },
      {
        "heading": "貼り付ける前に確認する",
        "paragraphs": [
          "どのサービスを使う場合も、データの送信先や保存方法を確認してから扱いましょう。実案件のデータや認証情報は、共有してよいかの確認が必要です。"
        ],
        "bullets": [
          "元のデータを別に残す",
          "秘密情報や個人情報がないか確認する",
          "構文の確認と内容の確認を分ける"
        ]
      }
    ]
  },
  {
    "slug": "work-time-records",
    "title": "作業時間の記録を続けるコツ",
    "description": "開始・終了・休憩を無理なく残し、あとから振り返りやすくするために。",
    "toolSlugs": ["calendar"],
    "sections": [
      {
        "heading": "最初は少ない項目から",
        "paragraphs": [
          "細かく記録しようとして手間が増えると、忙しい日に続けにくくなります。まずは日付、開始、終了、休憩時間と、その日に取り組んだことを一言残すところから始めてみましょう。",
          "予定していた時間と実際の作業時間は分けて考えると、振り返るときに役立ちます。後からまとめて思い出すより、区切りのよいタイミングで記録する方が扱いやすくなります。"
        ]
      },
      {
        "heading": "休憩時間を忘れずに",
        "paragraphs": [
          "開始から終了までには、休憩や中断が含まれることがあります。実際に作業した時間を知りたい場合は、記録の目的に合わせて区別します。",
          "日をまたぐ作業や途中で再開した作業は、区切って記録すると確認しやすくなります。後から修正したときも、自分が読み返して分かる形を心がけましょう。"
        ]
      },
      {
        "heading": "週に一度だけ振り返る",
        "paragraphs": [
          "毎日の記録を評価するより、週に一度、何に時間を使ったかを眺めるだけでも次の予定を立てる材料になります。無理のない働き方を見つける手がかりとして使いましょう。"
        ],
        "bullets": [
          "記録するタイミングを決める",
          "分類を増やしすぎない",
          "記録が抜けても次の日から再開する"
        ]
      }
    ]
  },
  {
    "slug": "monthly-budget-guide",
    "title": "今月のお金のようす・判定の見方",
    "description": "月予算の設定と、トップに表示される6段階のメッセージについて。",
    "toolSlugs": ["expense"],
    "sections": [
      {
        "heading": "予算を設定すると表示が変わります",
        "paragraphs": [
          "トップの「今月のお金のようす」で「月予算を設定する」を押し、1〜999,999,999円の整数を入力して保存します。予算は毎月共通で使います。設定後は、案内文が登録済みの支出に応じたメッセージへ切り替わります。今月の支出がまだない場合は、未記録であることを表示します。",
          "金額は予算の編集中だけ表示し、保存後のトップには表示しません。最近の支出も日付とカテゴリだけです。詳しい記録は支出管理から確認できます。"
        ]
      },
      {
        "heading": "6段階の判定方法",
        "paragraphs": [
          "まず今月の登録済み支出を合計します。収入や別の月の支出は含みません。予算を超えていれば6段階目、予算の80%以上で予算以内なら5段階目です。予算ちょうども5段階目になります。",
          "残る4段階では、日割りの予算に対する支出ペースを使います。日割りの予算は「月予算 × 今日の日にち ÷ 今月の日数」です。例えば30日ある月の15日なら、月予算の半分と比較します。"
        ],
        "bullets": [
          "日割り予算の50%以下：今のところ、ゆとりのあるペースです",
          "50%超〜85%以下：落ち着いたペースで使えています",
          "85%超〜115%以下：おおむね予定どおりのペースです",
          "115%超（ただし月予算の80%未満）：少しペースを落としてもよさそうです",
          "月予算の80%以上〜100%以下：今月の予算に近づいています",
          "月予算の100%超：今月の予算を超えています"
        ]
      },
      {
        "heading": "判定は登録した支出の目安です",
        "paragraphs": [
          "この表示は実際の銀行残高を示すものではありません。支出の記録漏れや、月初のまとめ買い・大きな支払いでも結果が変わります。自分の記録を振り返るための目安として使ってください。",
          "月予算はこの端末・ブラウザ内に保存され、支出管理のJSONバックアップにも含まれます。予算を解除しても収支記録は残ります。"
        ]
      }
    ]
  }
];
