# 次のセッションに貼るプロンプト

[動画の引き継ぎ](reel-handoff.md) ・ [別件の白十字教材に戻る場合](white-cross-prompt.md)

```text
MirISの縦型Web動画 /lab/reel/ を引き継いでください。相談は日本語、コミットとPRは英語です。
takatama/my-first-cube-solve の作業ツリーとPR #16の最新状態を確認し、開いていれば lab/miris-reel を継続してください。
AGENTS.md、docs/reel-handoff.md、lab/reel/README.md、docs/lab-quality.md を読み、
lab/reel/{story,score,render,player,music}.js と test/reel.test.js、現行のWeb再生を確認してください。

141秒の構成を実装しました。比較用の旧版は /lab/reel/?version=original です。
まず本編を確認し、これまでに寄せた感想を踏まえて構成とテンポを相談してください。
目標は初見の人が小さなゴールを覚え、最初のデイジーを自分でも作ってみたくなることです。
１画面１メッセージを基本に、右と左の４手はそれぞれ最初の実演の0.75秒前に技名を出し、回転に合わせて数字を表示します。
本編は４手の残り回数を表示し、着地音と画面を音声時計に合わせています。仕上げはB案（直立の文字、丸みと光沢）を採用済みです。新しい表現は静止画で確認してから進めます。
確認は一度に一つ。新しい表現は静止画から、動きはCloudflareで確認します。MP4は不要です。
```
