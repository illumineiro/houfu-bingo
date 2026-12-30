# 抱負ビンゴ Web版 v1.0.0

新年の抱負をビンゴカードにして、SNSに投稿できる無料のWebツールです。

Created by 依琉海ネイロ  
BOOTH: https://illumineiro.booth.pm/

## 使い方

1. マス数を選びます（初期設定は3×3、8項目）。
2. 目標を1つずつ入力して「追加」。ランダムな空きマスに入ります。
3. 入力済みのマスをタップするか、登録済みの目標一覧の「編集」で内容を修正できます。
4. 必要ならシャッフルし、FREEマスに好きな画像を登録して範囲を調整します。
5. 「PNG画像を保存」で900×1080pxの画像を保存。「カードをシェア」または「Xで投稿する」から投稿へ進めます。

- タイトルは自動設定（12月は翌年、1〜11月はその年）。
- 半角・全角スペースでマス内の改行位置を指定できます。
- 3×3は1項目40文字以内・改行4箇所まで、5×5は24文字以内・改行3箇所まで。
- FREE画像はPNG・JPEG・WebP（20MB以内）に対応。画像は通信せずブラウザ内で処理します。HEICなどはあらかじめ対応形式に変換してください。
- スマートフォンではヘッダー、マス数選択、カードプレビュー、目標入力、シャッフル・画像選択、保存・共有、登録済みの目標、フッターの順に表示されます。カードと入力欄はスクロール途中から画面上部に追従します。目標がすべて埋まると入力欄が非表示になり、保存・共有ボタンがカードの下に追従します。目標の削除やマス数変更で空きができると入力欄に戻ります。キーボード表示中はカード表示の大きさを調整します。
- マス数を変更しても、入る範囲の目標とFREE画像は保持します。5×5から3×3で9項目以上の場合は、先頭8項目を残す確認が表示されます。3×3の長い目標が5×5の制限を超える場合は、短くしてから変更してください。
- 編集データの保存・ログイン・OBS連携・達成管理・デザイン切り替えはありません。ページを閉じたり再読み込みしたりすると未保存の内容は失われます。

## Xへの投稿と共有

- 対応ブラウザではWeb Share APIでPNGファイルと投稿文を共有先に渡します。OSの共有画面にXがある場合、Xを選択できます。共有先によっては画像のみ渡される場合もあります。
- 非対応のブラウザや共有に失敗した場合、画像を保存してXの投稿画面を開く2ステップの案内を表示します。共有画面にXが出ない場合は「Xに手動で投稿」から同じ案内を開けます。XのWeb Intentでは画像は自動添付されません。保存した画像を手動で添付してください。
- 投稿文の初期値は「○○年の抱負をビンゴカードにしてみました！ #抱負ビンゴ #○○年の抱負 ＋ 公開ページURL」です。
- X APIの認証やアクセストークンは不要です。Web Share APIはHTTPS等のセキュアコンテキストで、ファイル共有に対応している環境に限られます。
- 画像の保存先や共有画面の挙動はブラウザ・OSによって異なります。スマートフォンでは画像がプレビューとして開く場合もあります。

## GitHub Pagesでの公開

このフォルダにはビルド不要の公開用ファイルが入っています。

1. GitHubで新しい公開用リポジトリ（例：houfu-bingo）を作成します。
2. このZIPを解凍し、解凍したフォルダの**中身**をリポジトリのルートにアップロード／コミットします。
3. リポジトリの Settings → Pages に進みます。
4. Build and deployment の Source で Deploy from a branch を選択し、main / (root) を指定して保存します。
5. 公開URL（例：https://YOUR-ACCOUNT.github.io/houfu-bingo/）でアクセスします。

サブディレクトリ公開に対応するよう、HTML・CSS・JS内のアセット参照は相対パスにしています。
Node.js・npm・サーバー側コードは不要です。本サービスは無料の静的Webツールとして公開してください。

### SNSのリンクプレビュー設定（公開URL決定後）

assets/og-card.png（1200×630px）のOGP用画像を同梱しています。
公開先URLの確定後、index.html の head 内に以下のように**実際の公開URL**を入れてください。

    <meta property="og:url" content="https://YOUR-ACCOUNT.github.io/houfu-bingo/">
    <meta property="og:image" content="https://YOUR-ACCOUNT.github.io/houfu-bingo/assets/og-card.png">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta name="twitter:image" content="https://YOUR-ACCOUNT.github.io/houfu-bingo/assets/og-card.png">

OGP画像はサービス紹介用の固定画像（2027年のサンプル）です。翌年以降は必要に応じて差し替えてください。利用者が作成した個別のカード画像はサーバーへアップロードしません。

### ローカル確認

ブラウザで index.html を開くか、フォルダ内で以下のコマンドを実行してください（Python 3を利用する場合）。

    python -m http.server 8000

http://localhost:8000/ で確認できます。ただし、実際のファイル共有、スマートフォンでの保存、Xアプリへの受け渡しは、HTTPSで公開後に対象端末でテストしてください。

## ファイル構成

- index.html: Web版画面
- style.css: スマートフォン対応UI
- js/card-renderer.js: 配信版v1.0.4の描画処理（お正月デザイン）
- js/model.js: Web版のデータ・共有URL処理
- js/app.js: 入力・編集・画像クロップ・PNG出力・共有処理
- js/mobile-layout.js: スマートフォンのプレビュー・入力欄固定と画面サイズ調整
- assets/fonts/: Google Fontsのローカルファイルとライセンス
- assets/favicon.png: サイトアイコン
- assets/og-card.png: SNSリンクプレビュー用画像
- .nojekyll: GitHub Pages向け
- README.md: この説明

## フォント

カードタイトル: Dela Gothic One  
カード本文・Web UI: Zen Maru Gothic

フォントはローカル同梱です。各SIL Open Font Licenseの原文は assets/fonts/ に収録しています。

## 公開前チェックリスト

- スマートフォン（iOS Safari・Android Chromeなど）で目標の入力、タップ編集、画像クロップ、PNG保存が動作すること
- 確定したGitHub Pages URLで、フォント・CSS・JSが404にならないこと
- 対応端末で共有シートから画像を共有できること
- 非対応端末でPNG画像保存とX投稿画面への遷移ができること
- 公開URLとOGPの表示が正しいこと
- BOOTHリンクのリンク先が正しいこと
