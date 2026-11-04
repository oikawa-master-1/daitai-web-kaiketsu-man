export type IconName = "search" | "menu" | "close" | "chevrons-left" | "chevrons-right" | "arrow-right" | "briefcase" | "home" | "grid" | "check" | "info" | "memo" | "calendar" | "expense" | "text" | "json" | "book" | "code";
export type CategoryId = "all" | "daily" | "text" | "development" | "learning";
export type Tool = { slug: string; name: string; description: string; category: Exclude<CategoryId, "all">; icon: IconName; keywords: string[]; intro: string; tips: string[]; status: "available" | "coming-soon"; };
export type Article = { slug: string; title: string; description: string; category: string; illustration: IconName; sections: { heading: string; paragraphs: string[]; bullets?: string[] }[]; };

export const CATEGORIES: {id: CategoryId; label: string}[] = [
  {
    "id": "all",
    "label": "すべて"
  },
  {
    "id": "daily",
    "label": "仕事・日常"
  },
  {
    "id": "text",
    "label": "テキスト・データ"
  },
  {
    "id": "development",
    "label": "開発"
  },
  {
    "id": "learning",
    "label": "学習"
  }
];

export const TOOLS: Tool[] = [
  {
    "slug": "memo",
    "name": "メモ",
    "description": "思いついたことを、すぐ書き留める",
    "category": "daily",
    "icon": "memo",
    "keywords": [
      "メモ",
      "ノート",
      "記録",
      "文章"
    ],
    "intro": "アイデアや、あとで見返したいことを書き留めるメモです。タイトルと本文を保存し、グループや検索で整理できます。",
    "tips": [
      "短い言葉で書き留める",
      "見つけやすいタイトルを付ける",
      "大切なメモは別の場所にも残す"
    ],
    "status": "available"
  },
  {
    "slug": "calendar",
    "name": "カレンダー",
    "description": "予定と作業時間をまとめて管理",
    "category": "daily",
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
      "予定と実際の時間を分ける",
      "休憩時間も記録する",
      "その日に行ったことを一言添える"
    ],
    "status": "available"
  },
  {
    "slug": "expense",
    "name": "支出管理",
    "description": "日々の支出をシンプルに記録",
    "category": "daily",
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
      "まず日付と金額を記録する",
      "分類を増やしすぎない",
      "月の終わりに振り返る"
    ],
    "status": "available"
  },
  {
    "slug": "text-format",
    "name": "テキスト整形",
    "description": "文章の整形や文字数の確認に",
    "category": "text",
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
      "元の文章を手元に残す",
      "空白や改行の扱いを確認する",
      "変換後に読み返す"
    ],
    "status": "available"
  },
  {
    "slug": "json-format",
    "name": "JSON整形",
    "description": "JSONを読みやすく整える",
    "category": "development",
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
      "元のデータを残す",
      "構文の誤りと内容の誤りを区別する",
      "秘密情報を不用意に貼り付けない"
    ],
    "status": "available"
  },
  {
    "slug": "study-vault",
    "name": "学習ノート",
    "description": "問題をまとめて、くり返し学ぶ",
    "category": "learning",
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
      "確かめる内容を一つに絞る",
      "正解の理由も書く",
      "時間を置いて見直す"
    ],
    "status": "available"
  }
];

export const ARTICLES: Article[] = [
  {
    "slug": "browser-storage-backup",
    "title": "メモの保存先とバックアップ",
    "description": "ブラウザ内の保存と、手元に残すバックアップの違いを知っておきましょう。",
    "category": "仕事・日常",
    "illustration": "memo",
    "sections": [
      {
        "heading": "ブラウザに残るデータとは",
        "paragraphs": [
          "ブラウザを閉じても前のメモが残るのは、端末内にデータを保存する仕組みがあるためです。画面を表示している間だけ使うメモリとは違い、再び開いたときにも読み出せます。",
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
          "このサイトの各ツールは順次準備しています。使う際は、それぞれの画面の保存方法と案内を確認してください。"
        ]
      }
    ]
  },
  {
    "slug": "json-format-basics",
    "title": "JSON整形でできること",
    "description": "読みやすくする整形と、データの内容を確認する検証の違いを整理します。",
    "category": "テキスト・データ",
    "illustration": "json",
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
    "category": "仕事・日常",
    "illustration": "calendar",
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
  }
];
