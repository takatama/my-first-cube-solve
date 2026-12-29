# MirIS

301秒（5分1秒）の縦型動画で、デイジーから６面完成までを７ステップで学ぶ。

- `/` はブラウザの言語が日本語なら `/ja/`、それ以外なら `/en/` を開く。
- `/ja/?t=34` は日本語版を34秒で停止する。タップで再生する。
- `/ja/?trial=168&t=91` は別の168操作を使った動画で、最初の左右比較の直前から確認できる。
- `/en/` は英語版の案内。日本語版へのリンクに再生位置を引き継ぐ。
- `/scan/` は実物の６面から自分の手順を再生する。[撮影方法と検証](docs/scan.md)
- `/script/` は[172操作版の台本](docs/script171.md)の読み合わせ用。場面ごとに動きを確認できる。
- `/ja/?trial=171&t=107` は172操作版の１ペア目と左右比較。字幕・音楽・効果音付きの仮尺で、ナレーションは未収録。
- `/script/?play=1` は手元の編集を反映して同じ本編を開く。`/script/?play=46` は黄色十字の直前から。

[制作と引き継ぎ](docs/production.md) ・ [公開版の経緯と残る課題](docs/reel.md#次のセッションへ)

## 開発

Node.js 22.12以上と Chromium を用意し、`npm ci`、`npm run dev` の順に実行する。
変更後は `npm run harness` でテストと本番ビルドを実行する。301秒版を維持する変更では `npm run check:midnight` も実行する（[比較環境](docs/reel.md)）。
Chromium の場所は環境変数 `CHROMIUM` で指定できる。

[映像の構成と編集方法](docs/reel.md) · [開発とプレビューのルール](AGENTS.md)

## 動画の書き出し

Linux で FFmpeg（libx264 と AAC）と Noto Sans CJK JP を用意する。
`npm run export:reel -- /tmp/miris.mp4` で日本語版を1080×1920、30fpsで書き出す。
通常再生と書き出しは Midnight。旧314秒版は `/ja/?trial=main`、書き出しは `--spoken-ending=main`。
従来の129秒版は `/ja/?trial=classic` で再生でき、書き出しには `--classic` を追加する。
`npm run export:reel -- --film=168 --clip=91,96 /tmp/pair.mp4` は別の動画の91秒から96秒までを音声付きで書き出す。`--clip` を省くと全編になる。
保存先には未使用のパスを指定する。
