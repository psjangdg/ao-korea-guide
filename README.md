# アオの韓国旅行ナビ（ao-korea-guide）

韓国旅行の「困った」を日本語1ページで解決する、スマホ最優先のミニサイトです。

公開URL: https://psjangdg.github.io/ao-korea-guide/

## 主な機能（9つ）
1. 🍽️ 指さし注文＆看板事典（韓国語音声・大きく見せるモーダル）
2. 💴 ウォン↔円 即時計算機＆「0が1つ多い」チェック
3. 💳 WOWPASS・T-money・気候同行カード（短期券）チェックリスト
4. 🧴 オリーブヤング・韓国薬局・免税（症状別フレーズ）
5. 🚕 タクシー・道案内・待ち時間・デリバリー
6. 🚨 緊急時ワンタッチ（1330・112・119・LOST112・大使館）
7. 🚇 ソウル主要8駅の出口・乗換ロードマップ（WOWPASS位置）
8. 📱 必須アプリ8選＋公式ストアリンク
9. 🤝 リアルタイム掲示板（Supabase / 投稿・通報）

## しくみ
- 静的サイト（HTML/CSS/JS）。GitHub Pagesで配信。
- 音声：`audio/*.mp3`（133本、edge-tts `ko-KR-SunHiNeural`）。
- データ：`assets/data.js`（フレーズ・駅・アプリ・チェックリスト）。
- メインJS：`assets/app-20261221b.js`（`index.html` から読み込み。旧 `assets/app.js` は Pages CDN キャッシュ回避のため別名にしたもの）。
- 掲示板：Supabase（`posts` テーブル、RLSで公開SELECT/INSERTのみ、`report_post` RPCで通報数加算、トリガーでリンク・金銭ワード・長さ検証）。
- リクエスト：Googleフォーム（entry.91461991 / entry.1065852666）へ非表示iframeで送信。
- アクセス解析：Google Analytics 4（G-G4EH8DQD9S）。広告：Google AdSense（ca-pub-7383660614927132）。

## ページ
- `index.html` — メイン（9機能＋ガイド＋リクエスト）
- `guide-subway.html` / `guide-payment.html` / `guide-ordering.html` / `guide-shopping.html` — 独立ガイド
- `faq.html` / `privacy.html`

## 注意
情報確認日：2026-12-21。価格・営業時間・出口・運賃は変更されることがあります。
