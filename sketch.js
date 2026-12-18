// Agony of Evolution — generative art (p5.js 1.9.4)
// 世界座標は 16:9（約1778×1000）。パネルを除いた範囲に収まるよう拡大縮小する。
// index.html（Play・完成版）、_index.html（Edit・パターンを作る）、arrange.html（Arrange・BGM に並べる）から読み込まれる。
// p5.js のグローバルモードで動く。どの画面かは <body data-mode> で決まる。
// データは patterns/＜作者_名前＞.json（1パターン1ファイル）と timeline.json（BGM のどこでどのパターンにするか）。

const WH = 1000, WW = WH * 16 / 9;   // 16:9。高さ 1000 を基準にし、膜の大きさは元の版と同じ
const BG = [8, 9, 13];

let bubble, S = 1;
let tips = [];
let nextCreak = 0, lastTap = 0;
let agit = 0;          // 動揺。タップで溜まり、ゆっくり引いていく

// 調整できる値。k は名前、min〜max は Edit 画面のスライダーの範囲（取り込むときの確認にも使う）
// mix: true の値（音量）はパターンではなく、timeline.json の mix に入る
const PARAMS = [
  { k: 'hold',   def: 7,    min: 0,   max: 30, step: 0.5,  d: 1, u: ' 秒', label: 'ヒビが消えるまでの時間' },          // ひびが消え始めるまでの秒数
  { k: 'smooth', def: 1,    min: 0,   max: 2,  step: 0.05,            label: 'ヒビのなめらかさ' },              // 大きいほどまっすぐ。1 が元の値
  { k: 'len',    def: 1,    min: 0.1, max: 4,  step: 0.05,       u: ' 倍', label: 'ヒビの長さ' },
  { k: 'branch', def: 0.6,  min: 0,   max: 3,  step: 0.05,       u: ' 倍', label: 'ヒビの分岐の多さ' },          // 1 で元の細かさ
  { k: 'root',   def: 1.75, min: 1,   max: 3,  step: 0.05,       u: ' 倍', label: 'ヒビの根元の太さ' },          // 起点から最初に枝分かれするまでの太さ
  { k: 'grow',   def: 1,    min: 0.1, max: 5,  step: 0.05,       u: ' 倍', label: 'ヒビが伸びるスピード' },      // 1 で 1フレームに3歩
  { k: 'shrink', def: 1,    min: 0.1, max: 10, step: 0.1,        u: ' 倍', label: 'ヒビが縮むスピード' },        // 1 で伸びたときと同じ速さ
  { k: 'vary',   def: 0.6,  min: 0,   max: 1,  step: 0.01,            label: '消えるときのばらつき' },          // 0 で枝ごとの差なし
  { k: 'fade',   def: 0.6,  min: 0,   max: 1,  step: 0.01,            label: '消えながら細く・薄く' },          // 0 で太さも濃さも変わらない
  { k: 'freq',   def: 1,    min: 0.1, max: 5,  step: 0.05,       u: ' 倍', label: '自動でヒビが入る頻度' },      // 2 で間隔が半分
  { k: 'spread', def: 90,   min: 10,  max: 500, step: 5,   d: 0,      label: '◯の縁からの散らばり' },          // 起点の◯の縁からの散らばり（正規分布の標準偏差）。500 で一様分布
  { k: 'gap',    def: 1.5,  min: 0,   max: 6,  step: 0.1,  d: 1, u: ' 秒', label: 'ヒビとヒビの最短間隔' },    // 0 より大きいと、同時に複数のひびは入らない
  { k: 'ring',   def: 0.7,  min: 0,   max: 6,  step: 0.1,             label: '◯の線の太さ' },
  { k: 'wobble', def: 0.5,  min: 0,   max: 2,  step: 0.05,       u: ' 倍', label: '◯の細かな揺らぎ' },          // ビヨビヨ感。1 で元の強さ
  { k: 'jag',    def: 1,    min: 0,   max: 5,  step: 0.05,       u: ' 倍', label: '◯が歪むときのギザギザ度' },
  { k: 'bgm',    def: 0.5,  min: 0,   max: 1,  step: 0.01, mix: true, label: 'BGM の音量' },
  { k: 'se',     def: 1,    min: 0,   max: 1,  step: 0.01, mix: true, label: '効果音（ひびの音）の音量' },
];
const DEFAULTS = Object.fromEntries(PARAMS.map(p => [p.k, p.def]));
const PATTERN_KEYS = PARAMS.filter(p => !p.mix).map(p => p.k);
const P = Object.assign({}, DEFAULTS);
// どの画面か：edit（_index.html）、arrange（arrange.html）、play（index.html、完成版）
const MODE = document.body.dataset.mode || 'play';

const F = (c, a = 255) => fill(c[0], c[1], c[2], a);
const hash = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; };

// 描画画面の右にパネルを置くので、その幅を除いた範囲で正方形の大きさを決める
function canvasSize() {
  const st = document.getElementById('stage');
  if (st && st.dataset.fit !== undefined) {   // Arrange 画面：#stage の枠に収める
    return Math.max(160, Math.min(st.clientWidth, st.clientHeight * 16 / 9));
  }
  const pn = document.getElementById('panel');
  const pw = pn && !pn.classList.contains('hide') ? pn.offsetWidth + 20 : 0;
  // S はキャンバスの幅。高さは S × 9/16
  return Math.max(160, Math.min(windowWidth - pw, windowHeight * 16 / 9));
}

window.setup = function () {
  S = canvasSize();
  pixelDensity(Math.min(2, displayDensity()));
  const cnv = createCanvas(S, S * 9 / 16);
  cnv.parent('stage');
  cnv.elt.addEventListener('pointerdown', onPointerDown);
  cnv.elt.addEventListener('pointerup', unlockAudio);
  cnv.elt.addEventListener('touchend', unlockAudio);
  frameRate(60);

  bubble = new Bubble(WW * 0.5, WH * 0.5);
  for (let i = 0; i < (P.gap > 0 ? 1 : 3); i++) creakAt(...randomOrigin(), false);
  scheduleCreak();
  background(...BG);
};

window.windowResized = function () {
  S = canvasSize();
  resizeCanvas(S, S * 9 / 16);
  background(...BG);
};

window.draw = function () {
  updateTimeline();
  scale(S / WW);
  noStroke();
  F(BG, 70);
  rect(0, 0, WW, WH);

  agit *= 0.9985;
  const breath = sin(frameCount * 0.0105);
  if (frameCount >= nextCreak) {
    const big = random(1) < 0.18 + agit * 0.1;
    creakAt(...randomOrigin(), true, big);
    // 最短間隔が 0 のときだけ、元の版のように同時にもう一つ入ることがある
    if (P.gap <= 0 && random(1) < 0.5 + agit * 0.2) creakAt(...randomOrigin(), false);
    scheduleCreak();
  }

  push();
  translate(WW / 2, WH / 2);
  scale(1 + 0.004 * breath);
  translate(-WW / 2, -WH / 2);

  drawIce();
  bubble.draw(breath);          // 膜はひびの上に浮かぶ
  pop();
};

// タップ／クリック：ポインタイベントで直接受ける（iPhone・iPad でも確実に反応させる）
function onPointerDown(e) {
  e.preventDefault();
  if (e.pointerType === 'mouse') unlockAudio();
  const now = millis();
  if (now - lastTap < 120) return;
  lastTap = now;
  const rect = e.currentTarget.getBoundingClientRect();
  const x = constrain((e.clientX - rect.left) / rect.width * WW, 0, WW);
  const y = constrain((e.clientY - rect.top) / rect.height * WH, 0, WH);
  agit = Math.min(3, agit + 0.35);
  // ひびはクリックした点だけに入れる（ほかの場所に同時に入れたり、自動のひびを早めたりしない）
  creakAt(x, y, true, true, true);
  // 自動のひびは、クリックから「ヒビとヒビの最短間隔」以上あける
  nextCreak = Math.max(nextCreak, frameCount + Math.round(P.gap * 60));
}

// iOS では、指を離した瞬間でないと音を有効にできない
function unlockAudio() {
  if (!actx) setSound(true);
  else if (soundOn && actx.state !== 'running') actx.resume();
}

// ---------------- 割れそうで割れない膜 ----------------

class Bubble {
  constructor(x, y) {
    this.x = x; this.y = y; this.R = 440;
    this.impacts = [];   // ひびから受けた衝撃：その方向の縁が凹み、波打ちながら戻る
  }
  hit(px, py, amp, w, sign = 1) {
    const a = Math.atan2(py - this.y, px - this.x);
    const d = dist(px, py, this.x, this.y);
    const near = constrain(map(Math.abs(d - this.R), 0, 600, 1.4, 0.35), 0.35, 1.4);
    this.impacts.push({ a, amp: amp * near, w, age: 0, ph: random(TWO_PI), sg: sign });
    if (this.impacts.length > 80) this.impacts.shift();
  }
  heartbeat() {
    const p = (frameCount % 70) / 70;
    return Math.exp(-sq((p - 0.08) * 28)) + 0.6 * Math.exp(-sq((p - 0.24) * 28));
  }
  edge(a, R, hb, vi = -1) {
    const g = agit, t = frameCount;
    const n = noise(cos(a) * 1.6 + 10, sin(a) * 1.6 + 10, t * (0.004 + 0.003 * g));
    let r = R * (1 + (0.11 + 0.09 * g) * (n - 0.5) + (0.018 + 0.01 * g) * hb);
    // 限界の震え：波はほとんど回らず、その場でゆっくり脈打つ
    // 細かな揺らぎ（ビヨビヨ感）はまとめて P.wobble 倍する
    const wb = P.wobble;
    const m = noise(cos(a) * 2.2 + 40, sin(a) * 2.2 + 40, t * 0.003) * 2;   // 場所ごとに強弱をつける
    r += wb * R * (0.010 + 0.010 * g) * m * sin(a * 37 + t * 0.035) * sin(t * 0.05);
    r += wb * R * (0.010 + 0.016 * g) * sin(a * 11 - t * 0.02) * sin(t * 0.031 + 1);
    r += wb * R * (0.003 + 0.005 * g) * m * sin(a * 83 + t * 0.05) * sin(t * 0.07 + 2);
    r += wb * R * (0.0008 + 0.004 * g) * (Math.random() - 0.5);
    // 頂点ごとの細かなギザギザ（ゆっくり入れ替わる）
    const jt = vi >= 0 ? hash(vi, floor(t / 8)) : 0;
    r += wb * R * (0.004 + 0.003 * g) * jt;
    // ひびの衝撃
    for (const im of this.impacts) {
      let d = a - im.a;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      const env = Math.exp(-(d * d) / (im.w * im.w));
      const envJ = Math.exp(-(d * d) / (im.w * im.w * 2.2));
      if (envJ < 0.01) continue;
      const decay = Math.exp(-im.age / 150);
      r -= im.sg * R * im.amp * decay * env * (0.6 + 0.4 * Math.cos(im.age * 0.06 + d * 9 + im.ph));
    }
    return r;
  }
  // 歪んだ場所の細かなギザギザ。一瞬鋭く現れ、約0.2秒で滑らかに戻る
  jag(a, R, si) {
    let r = 0;
    for (const im of this.impacts) {
      const fade = Math.exp(-im.age / 4);
      if (fade < 0.02) continue;
      let d = a - im.a;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      const envJ = Math.exp(-(d * d) / (im.w * im.w * 2.2));
      if (envJ < 0.01) continue;
      r += R * im.amp * 0.42 * P.jag * fade * envJ * hash(si, im.ph * 1000 + floor(im.age / 3));
    }
    return r;
  }
  draw(breath) {
    const hb = this.heartbeat(), x = this.x, y = this.y;
    const R = this.R = 440 * (1 + 0.08 * Math.sin(millis() / 4000 * TWO_PI));   // 4秒周期の呼吸
    for (const im of this.impacts) im.age++;
    this.impacts = this.impacts.filter(im => im.age < 700);
    noFill();
    // ひびと同じ太さ・同じ色の線
    // 太さ 0 のときは描かない（canvas は線幅 0 を無視して前の太さのまま描いてしまうため）
    if (P.ring > 0) { stroke(228, 240, 255, 115); strokeWeight(P.ring); } else noStroke();
    // 輪郭は200点の折れ線。その間を細かく分割し、衝撃のギザギザだけを細かい刻みで乗せる
    const N = 200, SUB = 4, base = [];
    for (let i = 0; i <= N; i++) base.push(i < N ? this.edge(TWO_PI * i / N, R, hb, i) : 0);
    base[N] = base[0];
    beginShape();
    for (let i = 0; i < N; i++) {
      for (let s = 0; s < SUB; s++) {
        const u = s / SUB, a = TWO_PI * (i + u) / N;
        const r = base[i] + (base[i + 1] - base[i]) * u + this.jag(a, R, i * SUB + s);
        vertex(x + cos(a) * r, y + sin(a) * r);
      }
    }
    endShape(CLOSE);
  }
}

// ---------------- 薄氷と緊張の膜 ----------------

// ひびは「出来事（event）」ごとに線分を記録する。
// 走り終えてしばらく経つと、枝の先端から根元へ向かって縮んで消える（無音）。
// 枝（branch）ごとに線分を持ち、子の枝が消えきるまで親の枝は分岐点より先へは縮まない。
// そのため細い枝先から先に消え、太い根元が最後に残る。枝ごとに速さがばらつき、全体は細く薄くなっていく。
// ひびが入ってから縮み始めるまでの時間は P.hold（秒）で決まる。
// 伸び終えてからも最低 20 フレーム（約 0.33 秒）は残すが、P.hold がそれより短ければ P.hold に合わせる（0 なら伸び終えた瞬間から縮む）
const NB = 40;               // 線幅のまとめ数（0.3〜4.2 を 0.1 刻み。根元を太くしても収まるよう広げた）
let events = [];

// 自動で入るひびの起点は、画面中央の正方形（画面の高さ×高さ）の中に限る
const SQ0 = WW / 2 - WH / 2, SQ1 = WW / 2 + WH / 2;
const inSquare = (x, y) => x >= SQ0 && x <= SQ1 && y >= 0 && y <= WH;
function randomOrigin() {
  if (P.spread >= 500) return [random(SQ0, SQ1), random(WH)];   // 最大値では元の版と同じく正方形の中で一様に
  // ◯の縁からの距離が正規分布になるように選ぶ。正方形からはみ出したら選び直す
  for (let n = 0; n < 20; n++) {
    const a = random(TWO_PI), r = Math.abs(bubble.R + randomGaussian(0, P.spread));
    const x = bubble.x + Math.cos(a) * r, y = bubble.y + Math.sin(a) * r;
    if (inSquare(x, y)) return [x, y];
  }
  return [random(SQ0, SQ1), random(WH)];
}

function randomScar() {
  for (let n = 0; n < 6; n++) {
    const e = random(events);
    const br = e && random(e.branches);
    if (br && br.segs.length) {
      const s = random(br.segs);
      if (inSquare(s[2], s[3])) return [s[2], s[3]];   // 正方形の外に伸びた傷からは起こさない
    }
  }
  return null;
}

function creakAt(px, py, withShake, big = false, anchored = false) {
  if (!anchored && events.length > 3 && random(1) < 0.65) {
    const p = randomScar(); if (p) { px = p[0]; py = p[1]; }
  }
  bubble.hit(px, py, big ? 0.07 + agit * 0.015 : 0.025, big ? 0.55 : 0.32);
  const ev = { branches: [], tips: 0, E: null, R0: null, S: frameCount, total: 0, left: 0 };
  events.push(ev);
  const k = floor(random(big ? 5 : 3, big ? 10 : 7));
  for (let i = 0; i < k; i++) {
    const t = new CrackTip(ev, px, py, random(TWO_PI),
      random(big ? 140 : 70, big ? 420 : 260) * P.len, random(big ? 0.9 : 0.55, big ? 1.5 : 1.0));
    t.root = true;
    tips.push(t);
  }
  if (withShake) {
    creakSound(big, px);
  }
}

function scheduleCreak() {
  // 時間がたつほど、そして動揺が大きいほど、軋みの間隔は詰まっていく
  const base = Math.max(10, 120 - frameCount / 40) / (1 + agit * 1.5);
  // P.freq 倍の頻度にする（間隔を P.freq で割る）
  nextCreak = frameCount + Math.max(1, floor(Math.max(4, base * random(0.5, 1.5)) / P.freq), Math.round(P.gap * 60));
}

function drawIce() {
  const born = [];
  for (let i = tips.length - 1; i >= 0; i--) {
    if (!tips[i].grow(born)) { tips[i].ev.tips--; tips.splice(i, 1); }
  }
  tips.push(...born);

  const f = frameCount;
  const AB = 8;                                      // 濃さの段階数
  const paths = new Map();                           // 線幅と濃さの組ごとに Path2D をまとめる
  const vary = P.vary;
  for (let i = events.length - 1; i >= 0; i--) {
    const ev = events[i];
    if (ev.E === null && ev.tips <= 0) { ev.E = f; ev.R0 = Math.max(f + Math.min(20, Math.round(P.hold * 60)), ev.S + Math.round(P.hold * 60)); }
    let shrinking = ev.R0 !== null && f > ev.R0;
    if (shrinking) {
      if (!ev.total) { ev.total = 0; for (const br of ev.branches) ev.total += br.segs.length; ev.total = Math.max(1, ev.total); }
      // 子の枝が残っている間は、親の枝はその分岐点より先へは縮まない
      for (const br of ev.branches) br.lim = 0;
      for (const br of ev.branches) if (br.parent && br.segs.length) br.parent.lim = Math.max(br.parent.lim, br.at);
      ev.left = 0;
      for (const br of ev.branches) {
        if (br.segs.length > br.lim) {
          // 速さ：基本は伸びたときと同じ（1フレーム3歩）× P.shrink。枝ごとの差とノイズの揺らぎを vary で強める
          const wob = 1 + 0.9 * vary * (noise(br.seed, f * 0.025) * 2 - 1);
          const k = Math.max(0.08, (1 + 0.8 * vary * br.u) * wob);
          br.acc += 3 * P.shrink * k;
          let n = Math.floor(br.acc); br.acc -= n;
          while (n-- > 0 && br.segs.length > br.lim) br.segs.pop();
        }
        ev.left += br.segs.length;
      }
      if (ev.left === 0) { events.splice(i, 1); continue; }
    }
    // 消え進んだ割合に応じて、細く・薄くする
    const pr = shrinking ? 1 - ev.left / ev.total : 0;
    const wMul = 1 - 0.7 * P.fade * pr;
    const ab = Math.min(AB - 1, Math.floor(P.fade * pr * AB));
    for (const br of ev.branches) {
      for (const sg of br.segs) {
        const wb = wMul < 1 ? Math.max(0, Math.round(((0.3 + sg[5] * 0.1) * wMul - 0.3) / 0.1)) : sg[5];
        const key = wb * AB + ab;
        let p = paths.get(key); if (!p) { p = new Path2D(); paths.set(key, p); }
        p.moveTo(sg[0], sg[1]); p.lineTo(sg[2], sg[3]);
      }
    }
  }
  const ctx = drawingContext;
  ctx.save();
  ctx.lineCap = 'butt';
  for (const [key, p] of paths) {
    const wb = Math.floor(key / AB), ab = key % AB;
    const wMinAlpha = 0.45 * (1 - 0.85 * (ab / (AB - 1)));
    ctx.lineWidth = 0.3 + wb * 0.1;
    ctx.strokeStyle = `rgba(228,240,255,${wMinAlpha.toFixed(3)})`;
    ctx.stroke(p);
  }
  ctx.restore();
}

// 枝：線分の列。parent の at 番目の線分の先から分かれた
function newBranch(ev, parent) {
  const br = { segs: [], parent, at: parent ? parent.segs.length : 0, lim: 0, acc: 0, seed: random(1000), u: random(-1, 1) };
  ev.branches.push(br);
  return br;
}

class CrackTip {
  constructor(ev, x, y, a, maxLen, w, parentBr = null) {
    Object.assign(this, { ev, x, y, a, maxLen, w });
    this.br = newBranch(ev, parentBr);
    this.len = 0; this.seed = random(1000); this.cool = 0; this.acc = 0;
    this.root = false;   // 起点から伸びる最初の先端だけ true。最初に枝分かれしたら false になる
    ev.tips++;
  }
  grow(born) {
    // 1フレームに進む歩数は 3 × P.grow。端数は次のフレームに持ち越す
    this.acc += 3 * P.grow;
    const steps = Math.floor(this.acc);
    this.acc -= steps;
    for (let k = 0; k < steps; k++) {
      const step = random(2.2, 4.8);
      const rough = Math.max(0, 2 - P.smooth);                           // なめらかさ 1 で元の曲がり方、2 でまっすぐ
      this.a += ((noise(this.x * 0.01, this.y * 0.01, this.seed) - 0.5) * 0.28 + random(-0.26, 0.26)) * rough;
      if (random(1) < 0.06 * Math.min(1, rough)) this.a += random(-0.5, 0.5) * rough;   // ときどき鋭く折れる
      const zig = random(-1.1, 1.1) * rough;                               // 進路は保ったまま、横にわずかにぶれる
      const nx = this.x + cos(this.a) * step - sin(this.a) * zig;
      const ny = this.y + sin(this.a) * step + cos(this.a) * zig;
      const taper = 1 - (this.len / this.maxLen) * 0.65;
      const lw = Math.max(0.3, this.w * taper) * (this.root ? P.root : 1);   // 根元は P.root 倍の太さ
      const wb = constrain(Math.round((lw - 0.3) / 0.1), 0, NB - 1);
      this.br.segs.push([this.x, this.y, nx, ny, frameCount, wb]);
      this.x = nx; this.y = ny; this.len += step;
      // 膜に触れたひびは、その場所を大きく歪ませる（押し込むか、引き裂くように突き出す）
      if (this.cool > 0) this.cool--;
      else if (Math.abs(dist(nx, ny, bubble.x, bubble.y) - bubble.R) < 7) {
        bubble.hit(nx, ny, random(0.05, 0.09) * (0.6 + this.w * 0.5), random(0.16, 0.3), random(1) < 0.7 ? 1 : -1);
        this.cool = 25;
      }
      if (random(1) < 0.045 * P.branch && this.w > 0.3 && tips.length + born.length < 420) {
        this.root = false;   // 最初の枝分かれから先は元の太さに戻す
        born.push(new CrackTip(this.ev, nx, ny, this.a + random(0.5, 1.3) * (random(1) < 0.5 ? 1 : -1),
          (this.maxLen - this.len) * random(0.4, 0.8), this.w * 0.72, this.br));
      }
      if (this.len >= this.maxLen || nx < -10 || nx > WW + 10 || ny < -10 || ny > WH + 10) return false;
    }
    return true;
  }
}

// ---------------- 音（Web Audio で合成） ----------------

let actx = null, master = null, verb = null, soundOn = false, lastSound = 0;

function makeImpulse(sec) {
  const sr = actx.sampleRate, n = Math.floor(sr * sec);
  const buf = actx.createBuffer(2, n, sr);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
  }
  return buf;
}

function initAudio() {
  if (actx) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  actx = new AC();
  const comp = actx.createDynamicsCompressor();
  master = actx.createGain();
  master.gain.value = 0;
  master.connect(comp); comp.connect(actx.destination);
  verb = actx.createConvolver();
  verb.buffer = makeImpulse(2.4);
  const vg = actx.createGain(); vg.gain.value = 0.55;
  verb.connect(vg); vg.connect(master);
}

function out(node, px, wet = 0.3) {
  let n = node;
  if (actx.createStereoPanner) {
    const p = actx.createStereoPanner();
    p.pan.value = constrain((px / WW) * 2 - 1, -0.9, 0.9);
    node.connect(p); n = p;
  }
  n.connect(master);
  const s = actx.createGain(); s.gain.value = wet;
  n.connect(s); s.connect(verb);
}

// 氷が割れる音：鋭い破断音 → 微小な破断が連なるパチパチ音
function creakSound(big, px = WW / 2) {
  if (!soundOn || !actx) return;
  const now = actx.currentTime;
  if (now - lastSound < 0.07) return;
  lastSound = now;
  const sr = actx.sampleRate;
  const dur = big ? random(1.4, 2.2) : random(0.35, 0.9);
  const n = Math.floor(sr * dur);
  const buf = actx.createBuffer(1, n, sr), d = buf.getChannelData(0);
  const rnd = () => Math.random() * 2 - 1;
  const click = (t0, amp, tauSec) => {
    const tau = Math.max(1, sr * tauSec), len = Math.floor(tau * 6);
    for (let i = 0; i < len && t0 + i < n; i++) d[t0 + i] += amp * rnd() * Math.exp(-i / tau);
  };

  // 1) 破断の瞬間：密集した数発のクリック
  const snaps = big ? 5 + floor(random(5)) : 2 + floor(random(3));
  for (let k = 0; k < snaps; k++) {
    click(Math.floor(sr * random(0, big ? 0.03 : 0.015)), random(0.6, 1.0) * (k === 0 ? 1.3 : 1), random(0.0002, 0.0012));
  }

  // 2) 微小破断の連鎖：最初は密に、だんだんまばらに。大半は小さく、たまに大きい
  const rate0 = big ? random(500, 900) : random(250, 550);
  const tauRate = big ? random(0.25, 0.5) : random(0.08, 0.2);
  let t = sr * 0.005;
  while (t < n) {
    const sec = t / sr;
    const rate = rate0 * Math.exp(-sec / tauRate) + (big ? 12 : 4);
    t += sr * (-Math.log(1 - Math.random()) / rate);
    const amp = Math.pow(Math.random(), 3) * 0.7 * Math.exp(-sec / (tauRate * 3));
    click(Math.floor(t), amp, random(0.00005, 0.0004));
  }

  // 正規化して、端を軽くフェード
  let peak = 0;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(d[i]));
  const k = peak > 0 ? 0.95 / peak : 1;
  const fade = Math.floor(sr * 0.05);
  for (let i = 0; i < n; i++) d[i] *= k * (i > n - fade ? (n - i) / fade : 1);

  const src = actx.createBufferSource(); src.buffer = buf;
  const hp = actx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = big ? 180 : 260;
  const pk = actx.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = random(1800, 3200); pk.Q.value = 1.2; pk.gain.value = 4;
  const g = actx.createGain(); g.gain.value = (big ? 0.85 : 0.45) * random(0.75, 1);
  src.connect(hp); hp.connect(pk); pk.connect(g);
  out(g, px, big ? 0.22 : 0.14);
  src.start(now);
}

function setSound(on) {
  if (on) {
    initAudio();
    if (actx) {
      if (actx.state !== 'running') actx.resume();
      const b = actx.createBufferSource(); b.buffer = actx.createBuffer(1, 1, 22050);   // iOS の音声ロック解除
      b.connect(actx.destination); b.start(0);
    }
  }
  soundOn = on && !!actx;
  if (actx) master.gain.setTargetAtTime(soundOn ? 0.9 * P.se : 0, actx.currentTime, 0.25);
  // BGM はひびの音と一緒にオン／オフする（Arrange 画面では再生ボタンで別に動かす）
  const bgm = document.getElementById('bgm');
  if (bgm && MODE !== 'arrange') {
    bgm.volume = P.bgm;
    if (soundOn) { const pr = bgm.play(); if (pr) pr.catch(() => {}); }
    else bgm.pause();
  }
  const snd = document.getElementById('snd');
  if (snd) snd.textContent = soundOn ? '音を消す' : '音を出す';
}
{ const snd = document.getElementById('snd'); if (snd) snd.addEventListener('click', e => { e.stopPropagation(); setSound(!soundOn); }); }

// ---------------- データ（patterns/*.json と timeline.json） ----------------
// パターン：{ app, version: 2, id: "作者_名前", name, author, note, savedAt, params: { hold, smooth, … } }
// タイムライン：{ app, version: 2, bgm: { file, duration }, mix: { bgm, se }, cues: [{ t, pattern, xfade, memo }] }
//   t 秒からそのパターンになる。xfade 秒かけて前のパターンから移る（0 ならパッと切り替わる）。

const APP = 'Agony of Evolution';
const ID_RE = /^[a-z0-9][a-z0-9-]{0,39}_[a-z0-9][a-z0-9-]{0,59}$/;
const patterns = {};   // id → パターン
let tl = null;         // timeline.json の中身
let tlOn = false;      // タイムラインで P を動かすとき true
let serverMode = false;   // serve.py で開いていて、保存できるとき true

async function fetchJSON(url) {
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error(`${url} を読めません（${r.status}）`);
  return r.json();
}

async function checkServer() {
  try { serverMode = (await fetch('api/ping', { cache: 'no-store' })).ok; } catch (e) { serverMode = false; }
  return serverMode;
}

async function loadPattern(id, fresh = false) {
  if (patterns[id] && !fresh) return patterns[id];
  try { return (patterns[id] = await fetchJSON(`patterns/${encodeURIComponent(id)}.json`)); }
  catch (e) { console.warn(e); return null; }
}

// patterns/index.json：serve.py が保存のたびに作り直す一覧
async function loadPatternIndex() {
  try { const v = await fetchJSON('patterns/index.json'); return Array.isArray(v.patterns) ? v.patterns : []; }
  catch (e) { return []; }
}

async function loadTimelineData() {
  const v = await fetchJSON('timeline.json');
  if (!v || !Array.isArray(v.cues)) throw new Error('timeline.json に cues がありません');
  v.cues.sort((a, b) => a.t - b.t);
  v.mix = Object.assign({ bgm: DEFAULTS.bgm, se: DEFAULTS.se }, v.mix);
  tl = v;
  await Promise.all([...new Set(v.cues.map(c => c.pattern))].map(id => loadPattern(id)));
  return v;
}

// 音量を反映する
function applyMix() {
  const bgm = document.getElementById('bgm');
  if (bgm) bgm.volume = Math.max(0, Math.min(1, P.bgm));
  if (actx && master) master.gain.setTargetAtTime(soundOn ? 0.9 * P.se : 0, actx.currentTime, 0.05);
}

// 再生位置 t 秒でのパターンの値。xfade の間は前のパターンからなめらかに移る
function cueIndexAt(t) {
  let i = 0;
  for (let k = 0; k < tl.cues.length; k++) if (tl.cues[k].t <= t) i = k;
  return i;
}
function paramsAt(t) {
  if (!tl || !tl.cues.length) return null;
  const i = cueIndexAt(t), c = tl.cues[i];
  const cur = patterns[c.pattern];
  if (!cur) return null;
  const prev = i > 0 && patterns[tl.cues[i - 1].pattern];
  const xf = +c.xfade || 0;
  if (!prev || xf <= 0 || t >= c.t + xf || t < c.t) return cur.params;
  const u = (t - c.t) / xf, e = u * u * (3 - 2 * u);   // なめらかに加速・減速する
  const out = {};
  for (const k of PATTERN_KEYS) {
    const a = num(prev.params[k], DEFAULTS[k]), b = num(cur.params[k], DEFAULTS[k]);
    out[k] = a + (b - a) * e;
  }
  return out;
}
const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);

// 毎フレーム、BGM の再生位置からパターンの値を決める。早送り・巻き戻し・ループしても追従する
function updateTimeline() {
  if (!tlOn || !tl) return;
  const bgm = document.getElementById('bgm');
  const v = paramsAt(bgm ? bgm.currentTime : 0);
  if (!v) return;
  const f0 = P.freq;
  for (const k of PATTERN_KEYS) P[k] = num(v[k], DEFAULTS[k]);
  if (Math.abs(P.freq - f0) > 0.2 && typeof frameCount === 'number') scheduleCreak();   // 頻度が大きく変わったら次のひびの時刻を決め直す
}

// パターンの中身を確かめる。[{ level: 'ok' | 'warn' | 'error', text }] を返す
function checkPattern(p) {
  const out = [], add = (level, text) => out.push({ level, text });
  if (!p || typeof p !== 'object') { add('error', 'JSON のオブジェクトではありません'); return out; }
  add(p.app === APP && p.version === 2 ? 'ok' : 'warn', p.app === APP && p.version === 2 ? '形式（app・version）が正しい' : '形式（app・version）が違います。中身が合っていれば取り込めます');
  add(typeof p.id === 'string' && ID_RE.test(p.id) ? 'ok' : 'error', typeof p.id === 'string' && ID_RE.test(p.id) ? `id：${p.id}` : 'id が「作者_名前」（半角の英小文字・数字・ハイフン）の形ではありません');
  add(typeof p.author === 'string' && p.author.trim() ? 'ok' : 'error', typeof p.author === 'string' && p.author.trim() ? `作者：${p.author}` : '作者名がありません');
  const ps = p.params;
  if (!ps || typeof ps !== 'object') { add('error', 'params がありません'); return out; }
  const unknown = Object.keys(ps).filter(k => !PATTERN_KEYS.includes(k));
  if (unknown.length) add('error', `知らない項目があります：${unknown.join(', ')}`);
  const bad = [], missing = [];
  for (const d of PARAMS) {
    if (d.mix) continue;
    const v = ps[d.k];
    if (v === undefined) missing.push(d.label);
    else if (typeof v !== 'number' || !isFinite(v) || v < d.min || v > d.max) bad.push(`${d.label}（${v}、範囲は ${d.min}〜${d.max}）`);
  }
  if (bad.length) add('error', `スライダーの範囲外の値があります：${bad.join('、')}`);
  else if (!unknown.length) add('ok', `${PATTERN_KEYS.length - missing.length} 項目すべてスライダーの範囲内`);
  if (missing.length) add('warn', `足りない項目は初期値で補います：${missing.join('、')}`);
  return out;
}
// 足りない項目を初期値で補い、余計な項目を落とす
function normalizePattern(p) {
  const params = {};
  for (const k of PATTERN_KEYS) params[k] = num(p.params[k], DEFAULTS[k]);
  return { app: APP, version: 2, id: p.id, name: p.name || p.id, author: p.author, note: p.note || '', savedAt: p.savedAt || new Date().toISOString(), params };
}

async function postJSON(url, body) {
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify(body) });
  let v = {};
  try { v = await r.json(); } catch (e) {}
  return { ok: r.ok, status: r.status, data: v };
}

function downloadText(name, text) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ---------------- Edit（_index.html）：スライダーでパターンを作る ----------------
// GitHub Pages でも動く。仲間は「JSON を書き出す」でダウンロードしたファイルを送るだけ。
// serve.py で開いたときは「patterns/ に保存」で直接保存できる。

const WORK_KEY = 'agony-of-evolution-work';     // 作業中の値（ブラウザに残す）
const AUTHOR_KEY = 'agony-of-evolution-author';  // 作者名
let syncPanel = () => {};

const slug = s => (s || '').normalize('NFKC').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

function initEdit() {
  const box = document.getElementById('sliders'), mixBox = document.getElementById('mix');
  for (const d of PARAMS) {
    const lab = document.createElement('label');
    lab.innerHTML = '<span class="row"><span></span><output></output></span><input type="range">';
    lab.querySelector('.row span').textContent = d.label;
    const el = lab.querySelector('input');
    Object.assign(el, { min: d.min, max: d.max, step: d.step });
    el.dataset.k = d.k;
    (d.mix ? mixBox : box).appendChild(lab);
  }
  const inputs = document.querySelectorAll('#panel input[type=range]');
  const fmt = (k, v) => { const d = PARAMS.find(p => p.k === k); return (+v).toFixed(d.d !== undefined ? d.d : 2) + (d.u || ''); };
  const show = el => { el.parentElement.querySelector('output').textContent = fmt(el.dataset.k, el.value); };
  const keep = () => { try { localStorage.setItem(WORK_KEY, JSON.stringify(P)); } catch (e) {} };
  try { const v = JSON.parse(localStorage.getItem(WORK_KEY)); if (v) for (const k in DEFAULTS) P[k] = num(v[k], P[k]); } catch (e) {}
  syncPanel = () => inputs.forEach(el => { el.value = P[el.dataset.k]; show(el); });
  syncPanel();
  inputs.forEach(el => el.addEventListener('input', () => {
    P[el.dataset.k] = +el.value; show(el); keep();
    if (el.dataset.k === 'bgm' || el.dataset.k === 'se') applyMix();
    if (el.dataset.k === 'freq') scheduleCreak();   // 頻度を変えたらすぐ次のひびの時刻を決め直す
  }));
  const apply = vals => {
    for (const k of PATTERN_KEYS) P[k] = num(vals[k], DEFAULTS[k]);
    syncPanel(); keep(); scheduleCreak();
  };
  document.getElementById('reset').addEventListener('click', () => apply(DEFAULTS));

  // ---- パターンの書き出し・保存・読み込み ----
  const author = document.getElementById('pauthor'), pname = document.getElementById('pname');
  const idOut = document.getElementById('pid'), status = document.getElementById('pstatus');
  const say = t => { status.textContent = t; };
  author.value = localStorage.getItem(AUTHOR_KEY) || '';
  const stamp = () => { const d = new Date(), z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}`; };
  let fallbackName = stamp();
  const currentId = () => slug(author.value) ? `${slug(author.value)}_${slug(pname.value) || fallbackName}` : '';
  const showId = () => { const id = currentId(); idOut.textContent = id ? `ファイル名：${id}.json` : '作者名（半角英数字）を入れてください'; };
  author.addEventListener('input', () => { localStorage.setItem(AUTHOR_KEY, author.value); showId(); });
  pname.addEventListener('input', showId);
  showId();
  const build = () => {
    const id = currentId();
    if (!id) { say('作者名を半角の英数字で入れてください（ファイル名に使います）'); author.focus(); return null; }
    const params = {};
    for (const k of PATTERN_KEYS) params[k] = +(+P[k]).toFixed(4);
    return { app: APP, version: 2, id, name: pname.value.trim() || id, author: author.value.trim(), note: document.getElementById('pnote').value.trim(), savedAt: new Date().toISOString(), params };
  };

  document.getElementById('pdownload').addEventListener('click', () => {
    const p = build(); if (!p) return;
    downloadText(`${p.id}.json`, JSON.stringify(p, null, 2) + '\n');
    say(`${p.id}.json をダウンロードしました。このファイルを送ってください`);
  });

  const save = document.getElementById('psave');
  save.addEventListener('click', async () => {
    const p = build(); if (!p) return;
    let r = await postJSON('api/patterns', { pattern: p, overwrite: false });
    if (r.status === 409) {
      if (!confirm(`patterns/${p.id}.json はすでにあります。上書きしますか？`)) { say('保存をやめました'); return; }
      r = await postJSON('api/patterns', { pattern: p, overwrite: true });
    }
    say(r.ok ? `patterns/${p.id}.json に保存しました` : `保存できませんでした：${r.data.error || r.status}`);
    if (r.ok) { patterns[p.id] = p; refreshList(p.id); }
  });

  // 一覧から開く（GitHub Pages でも patterns/index.json があれば開ける）
  const list = document.getElementById('plist');
  const openPattern = p => {
    apply(p.params);
    pname.value = p.name || ''; document.getElementById('pnote').value = p.note || '';
    // 自分のパターンを開いたら、同じ名前で保存すると上書きになる
    if (p.author && slug(p.author) === p.id.split('_')[0]) { author.value = p.author; localStorage.setItem(AUTHOR_KEY, p.author); }
    // 名前が日本語などでファイル名にできないときは、開いたファイルの名前の部分をそのまま使う
    fallbackName = p.id.split('_').slice(1).join('_');
    showId();
  };
  async function refreshList(sel) {
    const items = await loadPatternIndex();
    list.innerHTML = '<option value="">パターンを開く…</option>';
    for (const it of items) {
      const o = document.createElement('option');
      o.value = it.id; o.textContent = `${it.name}（${it.id}）`;
      list.appendChild(o);
    }
    if (sel) list.value = sel;
  }
  list.addEventListener('change', async () => {
    if (!list.value) return;
    const p = await loadPattern(list.value, true);
    if (p) { openPattern(p); say(`${p.id} を開きました`); } else say('開けませんでした');
  });
  refreshList();

  const fin = document.getElementById('pfile');
  document.getElementById('popen').addEventListener('click', () => fin.click());
  fin.addEventListener('change', async () => {
    const f = fin.files[0]; fin.value = '';
    if (!f) return;
    try {
      const p = JSON.parse(await f.text());
      const errs = checkPattern(p).filter(c => c.level === 'error');
      if (errs.length) { say(`開けませんでした：${errs[0].text}`); return; }
      openPattern(normalizePattern(p)); say(`${f.name} を開きました`);
    } catch (e) { say('開けませんでした（JSON として読めません）'); }
  });

  checkServer().then(ok => {
    save.hidden = !ok;
    if (!ok) say('GitHub Pages などで開いています。作ったパターンは「JSON を書き出す」で保存して送ってください');
  });

  // H キーでパネルを隠す／出す
  window.addEventListener('keydown', e => {
    if (e.target.matches('input[type=text], textarea')) return;
    if (e.key === 'h' || e.key === 'H') { document.getElementById('panel').classList.toggle('hide'); windowResized(); }
  });
}

// ---------------- Play（index.html、完成版・UI なし） ----------------
// 起動時に timeline.json と、そこに出てくるパターンを読み込み、BGM の再生位置に合わせて動く。
// 音はブラウザの決まりで、画面を一度クリック／タップしたときに BGM と一緒に始まる。F キーで全画面。

async function initPlay() {
  try {
    await loadTimelineData();
    P.bgm = num(tl.mix.bgm, P.bgm); P.se = num(tl.mix.se, P.se);
    const v = paramsAt(0);
    if (v) for (const k of PATTERN_KEYS) P[k] = num(v[k], P[k]);
    tlOn = true;
  } catch (e) { console.warn('timeline.json を読めませんでした。serve.py（start.command）か GitHub Pages で開いてください', e); }
  applyMix();
  if (typeof frameCount === 'number') scheduleCreak();   // p5 の準備がまだなら、setup() で決まる
  window.addEventListener('keydown', e => {
    if (e.key === 'f' || e.key === 'F') {
      if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {});
    }
  });
}

if (MODE === 'edit') initEdit();
else if (MODE === 'play') initPlay();
// arrange は arrange.js が動かす
