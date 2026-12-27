# MirIS 縦型Web動画の引き継ぎ

[再開用プロンプト](next-session.md) ・ [本編](https://lab-miris-reel-my-first-cube-solve.takatama.workers.dev/lab/reel/) ・ [PR #16](https://github.com/takatama/my-first-cube-solve/pull/16) ・ [実装メモ](../lab/reel/README.md)

## 141秒版の確認

シナリオと１画面１メッセージの方針は合意済み。まず[白十字の種明かしから１組目の完成まで](https://lab-miris-reel-my-first-cube-solve.takatama.workers.dev/lab/reel/?t=27)を再生し、白十字を守りながら角を入れる意味が伝わるか確認する。独立した実演は比較用の旧版に残す。新しい装飾を検討するときは静止画、動きの確認はCloudflare。音ズレの修正、フォントと質感の調整は構成とテンポの確認後。

本編の時刻表は[実装メモ](../lab/reel/README.md)を参照。プレイヤー上の秒数は `story.js` の時刻。旧版で54秒と65秒だった場面転換は70秒と83秒、58.5秒の持ち替えは76.5秒、92秒の角の確認は107.5秒。独立コラムを経ずに観戦の5番目の例（seed 3）を解く。デイジーは×印で重なりを示し、失敗と取り消しを挟まず上段を回す。137秒からのデイジーは回想。

## 比較用の旧版（117.5秒）

以下は `?version=original` の時刻。PR #16 の冒頭の記述はさらに古い初期試作のもの。

| 秒 | 場面 | 画面で追うもの |
| --- | --- | --- |
| [0](https://lab-miris-reel-my-first-cube-solve.takatama.workers.dev/lab/reel/?version=original)〜6.5 | 導入とデイジー | 「6面そろえる？」から1.65秒で名前を表示。5秒で花びらの形が見える |
| [6.5](https://lab-miris-reel-my-first-cube-solve.takatama.workers.dev/lab/reel/?version=original&t=6.5)〜14 | 白十字 | 11秒で完成。白い十字と側面の縦2枚を見る |
| [14](https://lab-miris-reel-my-first-cube-solve.takatama.workers.dev/lab/reel/?version=original&t=14)〜20 | 基本の動き | 背景を変えたコラム。右の4手、左の4手を別盤面で実演。7ステップには数えない |
| [20](https://lab-miris-reel-my-first-cube-solve.takatama.workers.dev/lab/reel/?version=original&t=20)〜54 | 3つのスロット | 白十字の盤面に戻る。下段の色、上段の辺とセンター、ペア、入れる側を見る。37、43.5、51.5秒で各組が完成 |
| [54](https://lab-miris-reel-my-first-cube-solve.takatama.workers.dev/lab/reel/?version=original&t=54)〜65 | 黄色十字 | 黄色と青の辺を円で追い、空けたスロットを使う。62.5秒で完成 |
| [65](https://lab-miris-reel-my-first-cube-solve.takatama.workers.dev/lab/reel/?version=original&t=65)〜81 | 黄色十字の位置 | 縦3枚で赤とオレンジの入れ違いを見つけ、76秒で揃い、反対側も確認 |
| [81](https://lab-miris-reel-my-first-cube-solve.takatama.workers.dev/lab/reel/?version=original&t=81)〜98.5 | さらに3コーナー | 92秒から同一盤面で上、真下、隣の角を順に見る |
| [98.5](https://lab-miris-reel-my-first-cube-solve.takatama.workers.dev/lab/reel/?version=original&t=98.5)〜117.5 | 最後の2コーナー | 107.5秒で黄色が揃う。横に注目し、112秒で下段を半回転し終えて6面完成。裏側も見せる |

## 旧版で人が確認した表現とその理由

- ゴール名と完成形を結びつける。完成時は周囲を暗くして形を見せる。進捗表示は一か所。キューブの大きさと位置を安定させる。
- 手順の表示は「右の４手」「左の４手」に統一。左の動作名に「MirIS」を使わない。繰り返しのまとまりを見せ、右か左を選ぶ全規則まで短時間に詰め込まない。
- スロットは今揃える場所を黄色い枠で示し、センター直下と同じ面の完成済みの組も明るく残す。以前は次の組で前の成果が消えて見えた。注目ごとにカメラを振らず、2組目から3組目は盤面を止めて視点を移す。
- 基本の動きの出入り（14、17、20秒）以外は同じキューブ。54、65秒の境界で盤面を保ち、視点と明暗を滑らかにつなぐ。58.5〜59秒の持ち替えはカメラと同期。過去に約30度の揺り戻しがあり、見かけの角度と円の横位置を検査している。
- [STEP 6の比較](https://lab-miris-reel-my-first-cube-solve.takatama.workers.dev/lab/reel/?stills=faces#C)では角のみのA、完成した面も照らすBを経てCを採用。本編でも確認済み。角が最も明るく、各面のセンターと同色のシールを中間の明るさ、残りを暗くする。8枚揃った面も成果が見える。[91秒から再生](https://lab-miris-reel-my-first-cube-solve.takatama.workers.dev/lab/reel/?version=original&t=91)。最初の角を0.35秒見せ、0.5秒でCへ。視点移動中も保ち、98〜98.5秒に角のみへ戻す。

## 既知の課題と検証

**音ズレは本人が通し再生で指摘。未修正。** 場所、方向、ずれ幅、原因は未特定。構成を固めた後に、頭からの再生と途中からの再生・再開で、着地や完成の時刻と音を照合する。既存の試験合格だけで同期を保証しない。

- `lab/reel/score.js` の `scene` は107.5秒の操作時刻、`playback` は7回の静止時間（合計10秒）込み。後半で時刻を混同しない。`music.js` は後半に前半の音の断片を再利用し、静止時間も挿入する。`player.js` の映像と音の開始・再開も調査対象。`render.js` は描画を担当する。
- [AGENTS.md](../AGENTS.md) と [品質条件](lab-quality.md) に従う。変更前に判定を決め、不具合で失敗する試験を作る。`test/reel.test.js` で各局面と画面幅の検査漏れも防ぐ。構成変更時は時間依存の期待値と盤面、視点、音を一緒に見直す。既存の観戦、手もとでやる、手順カード、Labの条件を保つ。
- 旧版の検証実績は共通18件、教材26件、動画31件、3画面幅で累計2,047画面、実時間試験、41クエスト、MirIS解法1万件。変更後は `npm run check`、`npm run build`、`npm run harness`、`npm run verify:miris` で確認し、エラー・UX警告を0件にする。
- 相談は日本語、コミットとPRは英語。新しい表現は静止画で先に相談。動きは既存PRのCloudflareプレビューで配信HTML・JSをローカルビルドと照合し、対象時刻に直リンクする。確認は一度に一つ。プレビュー目的でマージしない。
- [自力課題の引き継ぎ](handoff.md) は別件。第4問の完成盤面を `cross` に渡す設計と、別のお手本 `white-cross` の区別を維持する。動画の盤面連続性から自力課題の実装済みとは判断しない。
