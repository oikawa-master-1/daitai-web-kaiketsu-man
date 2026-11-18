import type { IconName } from './site-data';

type GuideText = { title: string; description: string };
type GuideCard = GuideText & { icon: IconName };

export type ToolGuideContent = {
  features: GuideCard[];
  steps: GuideText[];
  uses: GuideCard[];
  privacy: GuideText & { cards: GuideCard[]; note?: string };
};

export const everydayToolGuides = {
  calendar: {
    features: [
      { icon: 'calendar', title: '月ごとに予定を確認', description: '日付ごとに予定名やメモを記録し、月表示で見渡せます。' },
      { icon: 'check', title: '日別・月別の実働を集計', description: '開始から終了までの時間から休憩を差し引き、日別の実働と月の合計を表示します。' },
      { icon: 'grid', title: 'ステッカーで分類', description: '出社・在宅・休みなどのステッカーを1日につき最大3枚付けられます。' },
      { icon: 'json', title: 'JSONバックアップ', description: '保存済みの日別記録を書き出し、JSONから読み込めます。' },
    ],
    steps: [
      { title: '日付を選ぶ', description: '月表示で記録したい日を押し、編集画面を開きます。' },
      { title: '予定と時間を入力', description: '「予定名」や「メモ」を入力し、必要に応じて「開始」「終了」「休憩（分）」を設定します。' },
      { title: 'ステッカーを選ぶ', description: '出社・在宅・休みなど、当てはまるステッカーを選びます。' },
      { title: '日別記録を保存', description: '新規なら「この日を保存」、登録済みの日なら「変更を保存」を押します。画面を開いている間は、保存できる変更を10分ごとに自動保存します。' },
    ],
    uses: [
      { icon: 'briefcase', title: '仕事や予定を管理', description: '打ち合わせや締切を日付ごとに記録。' },
      { icon: 'home', title: '出社・在宅日を振り返る', description: '勤務形態をステッカーで見分ける。' },
      { icon: 'check', title: '稼働時間を集計', description: '休憩を引いた実働を月末に確認。' },
      { icon: 'book', title: '学習や運動を記録', description: '取り組んだ日と内容を残す。' },
    ],
    privacy: {
      title: '予定はブラウザ内に保存',
      description: '日別記録をこのブラウザに保存します。アカウント登録は不要です。',
      cards: [
        { icon: 'sql', title: '日別記録の保存先', description: '予定、時間、メモ、ステッカーをIndexedDBに保存します。記録の保存に外部APIは使いません。' },
        { icon: 'json', title: '端末を変えるときはJSONで移行', description: '端末間の自動同期はありません。読み込み時は同じ日付の記録が更新されます。' },
      ],
      note: 'サイトデータを削除すると予定も消えます。大切な記録は定期的に書き出してください。',
    },
  },
  expense: {
    features: [
      { icon: 'expense', title: '収入・支出を記録', description: '日付、カテゴリ、メモ、金額、区分を入力して明細を追加できます。' },
      { icon: 'calendar', title: '月ごとの収支を確認', description: '収入合計、支出合計、収支差額を月単位で確認できます。' },
      { icon: 'grid', title: 'カテゴリ別の支出を把握', description: '明細の下に収支グラフとカテゴリ別支出を表示します。' },
    ],
    steps: [
      { title: '明細を入力', description: '「明細追加」で日付・カテゴリ・金額を入力し、「区分」で支出か収入を選びます。' },
      { title: '登録・修正', description: '「追加」で登録します。修正は対象の明細を押して「変更を保存」を選びます。' },
      { title: '月ごとの収支を見る', description: '「前月」「今月」「翌月」で対象月を選び、合計と「収支グラフ」を確認します。' },
    ],
    uses: [
      { icon: 'home', title: '毎月の固定費の確認', description: '家賃やサブスクリプションを月ごとに記録。' },
      { icon: 'briefcase', title: '仕事の出費の控え', description: '交通費や備品代をカテゴリとメモで見分ける。' },
      { icon: 'calendar', title: '月末の振り返り', description: '収支差額や支出の内訳から使い方を見直す。' },
    ],
    privacy: {
      title: '明細と月予算はブラウザ内に保存',
      description: '金額やメモはIndexedDBに保存し、記録のために外部サーバーへ送りません。',
      cards: [
        { icon: 'expense', title: '入力した明細から集計', description: '銀行やカード会社に接続せず、登録した明細を使って計算します。' },
        { icon: 'json', title: '明細と月予算をバックアップ', description: '保存済みの明細と月予算をJSONで持ち出せます。別端末への自動同期はありません。' },
      ],
      note: 'サイトデータを削除すると記録が消えます。金額や取引のメモを含むJSONは保管先に注意してください。',
    },
  },
  'study-vault': {
    features: [
      { icon: 'book', title: '自分で問題を登録', description: '2〜10件の選択肢と任意の解説を設定できます。新規登録は正解1件、既存の複数正解問題も使えます。' },
      { icon: 'grid', title: 'カテゴリ別に演習', description: '「問題を解く」と「問題を管理」を切り替え、問題の検索・複製・一括登録ができます。' },
      { icon: 'check', title: '回答と解説を確認', description: '回答後に判定と解説を確認できます。間違えた問題を復習し、結果画面で正答率を確認できます。' },
    ],
    steps: [
      { title: '問題を登録', description: 'カテゴリを追加・選択し、「問題を管理」の「問題を追加」から入力します。「次の問題を追加」で複数問をまとめて保存できます。' },
      { title: 'カテゴリから回答する', description: '「問題を解く」で出題数と順番を選び、「学習を開始」を押します。回答を選び「回答を確定」を押します。' },
      { title: '判定と解説を読む', description: '「次の問題へ」で続け、最後に「結果を見る」を押します。「間違えた問題だけ復習する」で再挑戦できます。' },
    ],
    uses: [
      { icon: 'book', title: '資格試験の復習', description: '間違えた分野をカテゴリにまとめる。' },
      { icon: 'code', title: 'プログラミングの確認問題', description: '似た用語や挙動の違いを選択式で確認する。' },
      { icon: 'memo', title: '間違いやすい理由の整理', description: '各選択肢に補足を残し、答え合わせで読む。' },
    ],
    privacy: {
      title: '登録した問題はこのブラウザに保存',
      description: '問題、選択肢、解説、カテゴリと復習対象をIndexedDBに保存します。登録や解答に外部APIは使いません。',
      cards: [
        { icon: 'check', title: '回答は画面上で確認', description: '回答をブラウザ内で判定します。不正解の問題IDを保存し、復習モードで正解すると復習対象から外します。' },
        { icon: 'json', title: '問題集をJSONで移す', description: '問題・カテゴリ・復習対象をJSONで書き出し・読み込みできます。端末間の自動同期はありません。' },
      ],
      note: 'サイトデータの削除に備えて、残したい問題集はJSONで保管してください。',
    },
  },
  'work-quest': {
    features: [
      { icon: 'work-quest', title: '最大20件のギルド依頼書', description: '作業を追加・削除でき、改行した内容もそのまま依頼書に表示します。' },
      { icon: 'memo', title: '作成後もその場で編集', description: '依頼書を作り直さずに作業を編集でき、完了チェックも引き継ぎます。' },
      { icon: 'check', title: '進捗バーとクエストクリア', description: '完了件数と達成率を表示し、すべて完了すると依頼書にスタンプが付きます。' },
      { icon: 'sql', title: '翌日も続きから', description: '入力と進捗はブラウザ内に自動保存され、日付が変わっても残ります。' },
    ],
    steps: [
      { title: '作業を入力', description: '最初は3欄あります。「＋ 作業を追加」や「削除」で欄を調整し、必要ならEnterで改行します。' },
      { title: '依頼書を作る', description: '「依頼書を作る」を押すと、空欄を除いた作業が「本日の依頼書」に並びます。' },
      { title: '進捗を更新', description: '終わった作業にチェックを付けます。依頼書の「編集」を押すと、対応する入力欄へ移動します。' },
    ],
    uses: [
      { icon: 'briefcase', title: '仕事と確認事項を整理', description: '作業名の下に条件や確認する項目を書き添える。' },
      { icon: 'book', title: '学習範囲を区切る', description: '読む章と解く問題を分け、進み具合を確認する。' },
      { icon: 'home', title: 'やり残した作業を引き継ぐ', description: '翌日も同じ依頼書を開いて、未完了の家事や用事を続ける。' },
    ],
    privacy: {
      title: '依頼書と進捗はこのブラウザに自動保存',
      description: '作業の内容・順番・完了状態・作成日時と、依頼書の作成状態をブラウザのlocalStorageに保存します。',
      cards: [
        { icon: 'work-quest', title: 'ブラウザ内で処理', description: '作業内容やチェック状態を外部サーバーへ送信せず、登録なしで使えます。' },
        { icon: 'memo', title: 'このブラウザで続きを開く', description: '再読み込み後も復元できます。端末間の自動同期やファイルへの書き出しはありません。' },
      ],
      note: 'サイトデータを削除すると依頼書も消えます。ブラウザの設定によっては自動保存できない場合があります。',
    },
  },
  roulette: {
    features: [
      { icon: 'roulette', title: '2〜12件から抽選', description: '最初の入力欄は4件。候補に合わせて欄を増減できます。' },
      { icon: 'check', title: '空欄と重複を確認', description: '途中に空欄があるときや、同名の候補があるときはメッセージを表示します。' },
      { icon: 'arrow-right', title: '2つの回し方', description: 'すぐに決めたいときと、少し長く演出を楽しみたいときで選べます。' },
    ],
    steps: [
      { title: '候補を入力', description: '候補1から順に、異なる候補を2件以上入力します。' },
      { title: '候補欄を調整', description: '必要なら「候補欄を追加」や各欄の「削除」で枠を調整します。' },
      { title: 'ルーレットを回す', description: '「回す」または「じっくり回す」を押し、停止後の結果を確認します。' },
    ],
    uses: [
      { icon: 'book', title: '発表順の最初の人を決める', description: '参加者名を入れ、最初の担当者を抽選。' },
      { icon: 'home', title: '休日の行き先を選ぶ', description: '近場の候補を並べて迷いを解消。' },
      { icon: 'grid', title: '複数の企画から選ぶ', description: '試したい案のうち、今回の1件を決める。' },
    ],
    privacy: {
      title: '候補の抽選はブラウザ内で実行',
      description: '候補名を外部の抽選サービスに送らず、画面内で抽選します。',
      cards: [
        { icon: 'memo', title: '候補欄は画面内だけ', description: '入力した候補は永続保存されません。' },
        { icon: 'roulette', title: '結果の履歴は保存しない', description: '再読み込みすると、候補と抽選結果は初期状態に戻ります。' },
      ],
    },
  },
  'lunch-court': {
    features: [
      { icon: 'lunch-court', title: '昼食候補を2〜5件並べる', description: '食べたいメニューやお店を異なる候補名で登録できます。' },
      { icon: 'memo', title: '推しポイントを入力', description: '食べたい理由を候補ごとに任意で入力できます。' },
      { icon: 'roulette', title: '裁判長の演出で決定', description: 'ダイブマンの判決演出の後、選ばれた候補名を表示します。' },
    ],
    steps: [
      { title: '候補名を入力', description: '「候補名」にメニューや店名を入力し、必要なら「候補を追加」を押します。' },
      { title: '推しポイントを入力', description: '候補の魅力を書き添えられます。空欄でも判決できます。' },
      { title: '判決を確認', description: '「判決を出す」を押し、演出の後に表示される昼食候補を確認します。' },
    ],
    uses: [
      { icon: 'lunch-court', title: '外食先に迷ったとき', description: '近くの店を候補にして昼休みの行き先を決める。' },
      { icon: 'home', title: '家で食べる献立決め', description: '手元の食材で作れるメニューを並べる。' },
      { icon: 'briefcase', title: '同僚との昼食選び', description: 'それぞれの一押しを候補に入れて決める。' },
    ],
    privacy: {
      title: '候補と推しポイントは画面内で処理',
      description: '入力した店名や理由を外部サービスに送らず、ブラウザ内で候補を選びます。',
      cards: [
        { icon: 'memo', title: '入力・結果を保存しない', description: '候補、推しポイント、判決の履歴は永続保存されません。' },
        { icon: 'ascii-art', title: '演出はサイトの画像素材', description: '判決時にサイトの演出画像を読み込みます。画像の取得に候補名や理由は含めません。' },
      ],
      note: '推しポイントの文章による採点は行いません。',
    },
  },
  'ascii-art': {
    features: [
      { icon: 'ascii-art', title: '画像を文字に変換', description: 'PNG・JPEG・WebPを読み込み、画像の濃淡を文字で表現します。' },
      { icon: 'grid', title: '見え方を調整', description: '細かさとコントラストを変えながら、AAプレビューを確認できます。' },
      { icon: 'memo', title: 'コピーとPNG出力', description: 'AAをコピーしたり、Markdown向けにコピーしたり、PNG画像として保存できます。' },
    ],
    steps: [
      { title: '画像を選ぶ', description: '「画像を選ぶ」でファイルを指定するか、「ダイブマンで試す」を押します。' },
      { title: 'AAプレビューを調整', description: '「細かさ（横幅）」と「コントラスト」を動かして見え方を調整します。' },
      { title: '形式を選んで取り出す', description: '「AAをコピー」「Markdownでコピー」「PNGで保存」から用途に合う操作を選びます。' },
    ],
    uses: [
      { icon: 'code', title: 'READMEに文字絵を載せる', description: 'Markdownのコードブロックに貼り付ける。' },
      { icon: 'memo', title: '等幅表示のチャットに貼る', description: '文字のまま貼れるイラストを作る。' },
      { icon: 'ascii-art', title: '形を保って共有', description: 'アプリによるフォントの差を避けたいときはPNGを使う。' },
    ],
    privacy: {
      title: '選んだ画像はブラウザ内で変換',
      description: '画像を端末から読み込み、Canvasで変換します。選んだ画像をサーバーにアップロードしません。',
      cards: [
        { icon: 'ascii-art', title: 'サンプル画像はサイトから取得', description: '「ダイブマンで試す」はサイト内にあるサンプル画像を読み込みます。' },
        { icon: 'memo', title: '出力は必要な時だけ取り出す', description: '入力画像とAAはツール内に永続保存されません。コピーやPNG保存は操作した時に行います。' },
      ],
    },
  },
} satisfies Record<string, ToolGuideContent>;
