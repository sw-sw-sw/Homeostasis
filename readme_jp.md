# Becoming — at the edge of chaos

生命は、壊れながらも、なおそれを維持しようとしている。

丸い輪は、膨張しきった現代の金融バブルを象徴している。金融グローバリズムによって世界は統合され、ひとつの超個体となった。それは中世の西洋に始まり、数百年をかけて、外部を捕食しながら拡張してきた。そして地球の物理的限界によってその外部を失った今、その身体は軋み、崩壊のときを迎えようとしている。世界の局地には、紛争というヒビが生じる。虚飾の投機マネーが、実体を侵食していく。

しかし生命は、崩壊しながらも再生し、膜を維持しようとする。それは、ベルクソンが「エラン・ヴィタール（生の飛躍）」と呼んだ内なる力である。

生命はホメオスタシスによって自らを維持しようとする。しかし、それが過剰になれば変容の可能性は失われ、硬直した死へと向かう。

ユク・ホイが『再帰性と偶然性』で述べたように、進化するためにはノイズ（偶然性）を許容しなければならない。ヒビは崩壊であり、同時に進化の可能性でもある。クリストファー・ラングトンは、硬直とカオスの狭間（カオスの縁）にこそ生命が宿ると言った。

Becoming。  
それは完成された存在（Being）ではなく、絶えず変化し、何者かになりつつある途上である。

preview  
https://sw-sw-sw.github.io/agony_of_evolution/

For parameter adjustment  
https://sw-sw-sw.github.io/agony_of_evolution/_index.html

English: [README.md](README.md)

## 概要

薄氷の上で、今にも割れそうな膜が呼吸を続ける。ひびが走るたびに膜は歪み、ひびはしばらくすると逆再生のように縮んで消えていく。壊れながら自己修復を繰り返す、生成型のアートワークです。

## 動かし方

Mac では `start.command` をダブルクリックすると、完成版（`index.html`）がブラウザで開きます。完成版（Play）は調整パネルのない展示用の版で、起動時に `timeline.json`（BGM のどこでどのパターンにするか）と、そこに出てくる `patterns/` のパターンを読み込んで動きます。画面を一度クリック／タップすると BGM と音が始まります。F キーで全画面になります。p5.js は CDN（cdnjs）から読み込むので、インターネット接続が必要です。

`timeline.json` と `patterns/` を読み込むため、ファイルを直接開くのではなく、付属のサーバー（`serve.py`）経由で開いてください（`start.command` はこれを自動で行います）。

Mac 以外では、次のようにしてサーバーを起動し、ブラウザで開きます。

```sh
cd agony_of_evolution
python3 serve.py
# → http://localhost:8000/index.html を開く（終了は Ctrl+C）
```

## 操作

| 操作 | 反応 |
| --- | --- |
| 画面をタップ／クリック | その場所から大きなひびが走る。膜の揺らぎが強まり、ひびが入る頻度も上がる |
| 最初のタップ | BGM とひびの音が始まる（iPhone・iPad では、指を離した瞬間に有効になる） |
| F キー（完成版） | 全画面の切り替え |
| 右下の「音を出す」（Edit） | 音と BGM のオン／オフ |
| H キー（Edit） | 調整パネルを隠す／出す |
| Space・M・← →・Delete・L・⌘S（Arrange） | 再生／停止・キューを打つ・前後のキュー・削除・選択区間をループ・保存 |

タップをやめると、膜の動揺は10秒ほどかけて落ち着きます。

## 見えるもの

- **膜（円）**：画面中央の大きな円。4秒周期で半径が ±8% 呼吸し、縁はノイズと複数の波でゆっくり脈打つ。ひびの起点の方向や、ひびが縁に触れた場所は大きくへこむ（または突き出す）。その瞬間だけ細かなギザギザが現れ、約0.2秒で滑らかに戻る。凹みそのものは数秒かけて戻る。
- **ひび**：◯の縁の近くから一つずつ入り、ノイズに沿ってうねり、ときどき鋭く折れ、枝分かれしながら伸びる。根元は太い。しばらくすると、枝の先端から根元へ向かって、枝ごとに速さを変えながら、細く薄くなって消えていく。
- **BGM**：Wataru Iwata「Meta-polyphonic remix」。曲の静かな部分と激しい部分に合わせて、`timeline.json` でパターンが切り替わる。
- **ひびの音**：ひびが入るときだけ鳴る。割れた瞬間の「パキッ」と、細かな破断が連なる「パチパチ」を Web Audio で毎回合成している。ひびが縮んで消えるときは無音。

## 作り方の流れ（Edit → Arrange → Play）

画面は3つあり、上のタブで行き来できます。

| 画面 | ファイル | すること |
| --- | --- | --- |
| Edit | `_index.html` | スライダーでパターン（パラメーターの組）を作る |
| Arrange | `arrange.html` | BGM の波形の上にパターンを並べ、`timeline.json` に保存する |
| Play | `index.html` | UI なしで、`timeline.json` どおりに自動再生する（公開するのはこれ） |

### データ

- `patterns/＜作者_名前＞.json`：1パターン1ファイル。ファイル名（id）は半角の英小文字・数字・ハイフンで「作者_名前」。
- `patterns/index.json`：パターンの一覧。`serve.py` が保存のたびに作り直す（GitHub Pages ではフォルダーを一覧できないため）。
- `timeline.json`：`cues` に「`t` 秒から `pattern` にする。`xfade` 秒かけて前のパターンから移る（0 ならパッと切り替わる）」を並べる。BGM と効果音の音量は `mix` に入る。パターンの値はコピーせず id で参照するので、パターンを直せばタイムライン全体に反映される。

### 仲間にパターンを作ってもらう

1. GitHub Pages の Edit 画面（`https://sw-sw-sw.github.io/agony_of_evolution/_index.html`）を開く。git もサーバーも要らない。
2. 作者名（半角英数字）とパターン名を入れ、スライダーで調整する。既存のパターンは「パターンを開く」から読み込んで元にできる。
3. 「JSON を書き出す」でダウンロードしたファイルを送ってもらう。

### 取り込んで並べる（ローカル）

`tune.command`（Edit）か `arrange.command`（Arrange）をダブルクリックすると、`serve.py` が起動してブラウザで開きます。Mac 以外では次のとおりです。

```sh
cd agony_of_evolution
python3 serve.py
# → Play http://localhost:8000/index.html、Edit http://localhost:8000/_index.html、
#   Arrange http://localhost:8000/arrange.html（終了は Ctrl+C）
```

1. Arrange 画面の左下に、届いた JSON をドロップする（または「JSON を取り込む…」）。形式・作者名・値の範囲・同じ id の有無を確かめてから `patterns/` に保存する。同じ id があれば「上書き」か「別名で保存」を選ぶ。
2. 再生中に M でキューを打つか、ライブラリのパターンをタイムラインへドラッグする。キューをクリックすると右側で、パターン・切り替え方（パッと／補間と秒数）・メモを変えられる。キューの線をドラッグすると時刻を動かせる。
3. BGM と効果音の音量を下のスライダーで決める。
4. 「timeline.json に保存」（⌘S）で保存し、確認してから git で push する。

Edit 画面も `serve.py` で開くと「patterns/ に保存」で直接保存できます。git に触るのは取り込む人だけにしておくと、ファイルがぶつかりません。

## ファイル構成

```
agony_of_evolution/
├── index.html         Play：完成版（UI なし）。timeline.json と patterns/ を読み込んで動く
├── _index.html        Edit：右側の調整パネルでパターンを作る
├── arrange.html       Arrange：BGM の波形の上にパターンを並べる（arrange.js）
├── sketch.js          作品本体（描画・ひび・音・データの読み込み・Edit と Play の処理）
├── arrange.js         Arrange 画面の処理
├── serve.py           patterns/ と timeline.json に保存するためのローカルサーバー
├── start.command      serve.py を起動して Play を開く（Mac でダブルクリック）
├── tune.command       serve.py を起動して Edit を開く（Mac でダブルクリック）
├── arrange.command    serve.py を起動して Arrange を開く（Mac でダブルクリック）
├── patterns/          パターン（1パターン1ファイル）と一覧 index.json
├── timeline.json      BGM の再生位置とパターンの対応、音量
├── 4_Wataru_Iwata (Meta-polyphonic remix)_M.wav   BGM
├── class-diagram.md   クラス図と1フレームの処理の流れ（Mermaid。初期の版のもの）
├── README.md          英語版の説明
└── readme_jp.md       このファイル
```

## コードの構成

詳しくは [class-diagram.md](class-diagram.md) を参照してください。

| 部分 | 役割 |
| --- | --- |
| `setup()` / `draw()` | p5.js のグローバルモード。16:9（約1778×1000）の世界座標で描き、画面に合わせて拡大縮小する |
| `Bubble` | 中央の膜。`edge()` が輪郭の半径を、`jag()` が衝撃直後の細かなギザギザを計算する。`hit()` で衝撃を受け取る |
| `CrackTip` | 伸びていくひびの先端。線分を枝（branch）ごとに記録し、ときどき枝分かれする |
| `creakAt()` / `drawIce()` | ひびを「出来事」単位で生み、描き、枝先から根元へ縮めて消す。線は線幅と濃さごとに `Path2D` にまとめて描く |
| `PARAMS` | 調整できる値の一覧（名前・範囲・初期値）。Edit のスライダーと、取り込むときの確認に使う |
| `loadTimelineData()` / `paramsAt()` / `updateTimeline()` | `timeline.json` とパターンを読み込み、BGM の再生位置からその時点の値を決める |
| `initEdit()` | Edit 画面（スライダー・パターンの書き出し／保存／読み込み） |
| `initPlay()` | Play（完成版）の起動処理 |
| `arrange.js` | Arrange 画面（ライブラリ・取り込み・タイムライン・キューの設定・保存） |
| `creakSound()` ほか | Web Audio による氷の割れる音の合成 |
| `onPointerDown()` / `unlockAudio()` | ポインタイベントでタップを受ける。iOS の音声制限に対応 |

## 調整できる主な値

Edit 画面で変えられる値と、その範囲・初期値は `sketch.js` の `PARAMS` にまとまっています。ひびが消えるまでの時間、なめらかさ、長さ、分岐の多さ、根元の太さ、伸びる・縮む速さ、消え方のばらつき、細り・薄れ、自動で入る頻度、◯の縁からの散らばり、ひびとひびの最短間隔、◯の線の太さ、◯の細かな揺らぎ、◯のギザギザ度です。BGM と効果音（ひびの音）の音量は、Arrange で決めて `timeline.json` に保存します。

## 動作環境

- 最近の Chrome、Safari、Firefox、Edge
- iPhone・iPad の Safari（タップはポインタイベントで受けている）
- 音は、ブラウザの仕様上、ユーザーが一度操作するまで鳴らない

## 使用ライブラリ

- [p5.js](https://p5js.org/) 1.9.4（LGPL-2.1）
- Web Audio API（ブラウザ標準）
