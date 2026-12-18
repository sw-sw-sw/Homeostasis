// Arrange（arrange.html）：BGM の波形の上にパターンを並べ、timeline.json に保存する。
// sketch.js のあとに読み込む（PARAMS・patterns・tl・paramsAt などを使う）。
// プレビューは tlOn = true にして、BGM の再生位置どおりに動かす（Play と同じ見え方）。

(() => {
  const $ = id => document.getElementById(id);
  const bgm = $('bgm');
  const PALETTE = ['#4F6FA8', '#F0A36A', '#6FA88A', '#C07AB8', '#C9B458', '#5FA3B8', '#D9786E', '#8F86D1'];
  const INK = ['#FFFFFF', '#14100C', '#0B0C10', '#0B0C10', '#14100C', '#0B0C10', '#14100C', '#0B0C10'];
  const LABEL = Object.fromEntries(PARAMS.map(p => [p.k, p.label]));

  let lib = [];            // patterns/index.json の一覧
  let libSel = null;       // ライブラリで選んだパターンの id
  let filter = 'all';
  let sel = null;          // 選んでいるキュー（tl.cues の要素そのもの）
  let dirty = false;
  let loop = false;
  let peaks = null;        // 波形（バケットごとの最大振幅 0〜1）
  const say = t => { $('status').textContent = t; };
  const dur = () => (isFinite(bgm.duration) && bgm.duration > 0 ? bgm.duration : (tl && tl.bgm && tl.bgm.duration) || 262);
  const fmt = (t, d = 1) => { const s = t % 60, q = Math.pow(10, d); return `${Math.floor(t / 60)}:${(Math.floor(s * q) / q).toFixed(d).padStart(d ? 3 + d : 2, '0')}`; };
  const parseTime = s => {
    const m = String(s).trim().match(/^(?:(\d+):)?(\d+(?:\.\d+)?)$/);
    return m ? (m[1] ? +m[1] * 60 : 0) + +m[2] : null;
  };
  const colorOf = id => { let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % PALETTE.length; };
  const pname = id => (patterns[id] ? patterns[id].name || id : `${id}（見つかりません）`);
  const usage = () => { const u = {}; for (const c of tl.cues) u[c.pattern] = (u[c.pattern] || 0) + 1; return u; };
  const typing = e => e.target.matches('input:not([type=range]), select, textarea');

  function setDirty(v = true) {
    dirty = v; $('dirty').hidden = !v;
  }
  window.addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

  function sortCues() { tl.cues.sort((a, b) => a.t - b.t); }
  function changed() { sortCues(); setDirty(); renderAll(); }

  // ---------------- 読み込み ----------------
  async function init() {
    await checkServer();
    try { await loadTimelineData(); }
    catch (e) {
      console.warn(e);
      tl = { app: APP, version: 2, bgm: { file: decodeURIComponent(bgm.getAttribute('src')), duration: 0 }, mix: { bgm: DEFAULTS.bgm, se: DEFAULTS.se }, cues: [] };
      say('timeline.json がないので、新しく作ります');
    }
    P.bgm = num(tl.mix.bgm, P.bgm); P.se = num(tl.mix.se, P.se);
    applyMix();
    tlOn = true;
    await reloadLibrary();
    if (tl.cues.length) sel = tl.cues[0];
    if (!serverMode) {
      say('serve.py で開いていないので保存できません。保存は timeline.json のダウンロードになります');
      $('importBtn').disabled = true;
    }
    renderAll();
    loadWave();
  }

  async function reloadLibrary() {
    lib = await loadPatternIndex();
    // 一覧にないが timeline.json で使っているパターンも並べる
    for (const id of new Set(tl.cues.map(c => c.pattern))) if (!lib.some(x => x.id === id) && patterns[id]) lib.push({ id, name: patterns[id].name, author: patterns[id].author });
    await Promise.all(lib.map(x => loadPattern(x.id)));
    const authors = [...new Set(lib.map(x => x.author))].sort();
    const a = $('author'), keep = a.value;
    a.innerHTML = '<option value="">作者：すべて</option>';
    for (const name of authors) { const o = document.createElement('option'); o.value = name; o.textContent = name; a.appendChild(o); }
    a.value = authors.includes(keep) ? keep : '';
  }

  // BGM の波形：ファイルを読んで、横幅ぶんのバケットごとの最大振幅を出す
  async function loadWave() {
    try {
      const buf = await (await fetch(bgm.getAttribute('src'))).arrayBuffer();
      const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      const ab = await new OAC(1, 44100, 44100).decodeAudioData(buf);
      const N = 3000, len = ab.length, out = new Float32Array(N);
      for (let ch = 0; ch < ab.numberOfChannels; ch++) {
        const d = ab.getChannelData(ch);
        for (let i = 0; i < N; i++) {
          const a = Math.floor(i * len / N), b = Math.floor((i + 1) * len / N);
          let m = out[i];
          for (let j = a; j < b; j += 4) { const v = Math.abs(d[j]); if (v > m) m = v; }
          out[i] = m;
        }
      }
      let top = 0; for (const v of out) top = Math.max(top, v);
      peaks = out.map(v => v / (top || 1));
      if (!tl.bgm.duration) tl.bgm.duration = +ab.duration.toFixed(1);
    } catch (e) { console.warn('波形を読めませんでした', e); }
    drawTimeline();
  }

  // ---------------- ライブラリ ----------------
  function thumb(cv, p) {
    const g = cv.getContext('2d'), s = 2;
    cv.width = cv.height = 44 * s;
    g.scale(s, s); g.translate(22, 22);
    g.strokeStyle = 'rgba(223,230,242,.9)';
    const ps = p ? p.params : DEFAULTS;
    g.lineWidth = Math.max(0.4, Math.min(3, num(ps.ring, 0.7) * 1.4));
    g.beginPath(); g.arc(0, 0, 13, 0, Math.PI * 2); g.stroke();
    // ひびの数は頻度、長さは長さ、枝は分岐の多さから
    const k = Math.max(1, Math.min(6, Math.round(num(ps.freq, 1) * 2) + 1));
    const L = Math.min(9, 2 + num(ps.len, 1) * 2.2);
    g.lineWidth = 0.8;
    let seed = 0; for (const c of (p ? p.id : 'x')) seed = (seed * 31 + c.charCodeAt(0)) % 997;
    for (let j = 0; j < k; j++) {
      const a = seed * 0.37 + j * 2.4, dir = j % 2 ? -1 : 1;
      const x0 = Math.cos(a) * 13, y0 = Math.sin(a) * 13, x1 = Math.cos(a + 0.12) * (13 + L * dir), y1 = Math.sin(a + 0.12) * (13 + L * dir);
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1);
      if (num(ps.branch, 0.6) > 1) { g.moveTo((x0 + x1) / 2, (y0 + y1) / 2); g.lineTo((x0 + x1) / 2 + Math.cos(a + 1) * L * 0.5, (y0 + y1) / 2 + Math.sin(a + 1) * L * 0.5); }
      g.stroke();
    }
  }

  function renderLib() {
    const u = usage(), au = $('author').value, ul = $('libList');
    ul.innerHTML = '';
    const items = lib.filter(x => (filter === 'all' || (filter === 'used') === !!u[x.id]) && (!au || x.author === au));
    $('libCount').textContent = `patterns/ ${lib.length}件`;
    for (const x of items) {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'item'; b.draggable = true;
      b.setAttribute('role', 'option'); b.setAttribute('aria-selected', String(x.id === libSel));
      b.innerHTML = '<canvas aria-hidden="true"></canvas><span class="nm"><b></b><span></span></span><span class="badge"></span>';
      thumb(b.querySelector('canvas'), patterns[x.id]);
      const sw = document.createElement('span'); sw.className = 'sw'; sw.style.background = PALETTE[colorOf(x.id)];
      b.querySelector('b').append(sw, ' ', x.name || x.id);
      b.querySelector('.nm span').textContent = x.id;
      const badge = b.querySelector('.badge');
      badge.textContent = u[x.id] ? `使用 ${u[x.id]}` : '未使用';
      if (u[x.id]) badge.classList.add('on');
      b.addEventListener('click', () => { libSel = x.id; renderLib(); });
      b.addEventListener('dblclick', () => { libSel = x.id; applyLibToCue(); });
      b.addEventListener('dragstart', e => { libSel = x.id; e.dataTransfer.setData('text/x-pattern', x.id); e.dataTransfer.effectAllowed = 'copy'; });
      li.appendChild(b); ul.appendChild(li);
    }
    if (!items.length) { const li = document.createElement('li'); li.style.cssText = 'padding:12px;color:var(--muted);font-size:12px'; li.textContent = 'パターンがありません'; ul.appendChild(li); }
  }
  document.querySelectorAll('.chip[data-f]').forEach(b => b.addEventListener('click', () => {
    filter = b.dataset.f;
    document.querySelectorAll('.chip[data-f]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    renderLib();
  }));
  $('author').addEventListener('change', renderLib);

  function applyLibToCue() {
    if (!sel || !libSel) { say(sel ? 'ライブラリでパターンを選んでください' : 'キューを選んでください'); return; }
    sel.pattern = libSel; changed();
  }

  // ---------------- キューの設定 ----------------
  function renderInsp() {
    $('empty').hidden = !!sel; $('cueBox').hidden = !sel;
    if (!sel) return;
    const i = tl.cues.indexOf(sel);
    $('cueNum').textContent = `キュー ${i + 1} / ${tl.cues.length}`;
    if (document.activeElement !== $('cueTime')) $('cueTime').value = fmt(sel.t);
    const s = $('cuePat');
    s.innerHTML = '';
    const ids = lib.map(x => x.id);
    if (!ids.includes(sel.pattern)) ids.unshift(sel.pattern);
    for (const id of ids) { const o = document.createElement('option'); o.value = id; o.textContent = `${pname(id)}（${id}）`; s.appendChild(o); }
    s.value = sel.pattern;
    const xf = +sel.xfade || 0;
    $('cut').setAttribute('aria-pressed', String(!xf)); $('fade').setAttribute('aria-pressed', String(!!xf));
    $('xfRow').hidden = !xf;
    if (xf) { $('xf').value = xf; $('xfOut').textContent = `${xf.toFixed(1)} 秒`; }
    if (document.activeElement !== $('memo')) $('memo').value = sel.memo || '';
    // 前のパターンとの違い
    const box = $('diff'); box.innerHTML = '';
    const prev = i > 0 ? patterns[tl.cues[i - 1].pattern] : null, cur = patterns[sel.pattern];
    const add = (a, b, cls) => { const d = document.createElement('div'); const x = document.createElement('span'); x.textContent = a; d.appendChild(x); if (b !== undefined) { const y = document.createElement('span'); y.className = 'mono'; y.textContent = b; d.appendChild(y); } box.appendChild(d); };
    if (!cur) add('パターンのファイルが見つかりません');
    else if (!prev) add('最初のキュー：曲の頭からこの値で始まる');
    else {
      let n = 0;
      for (const k of PATTERN_KEYS) {
        const a = num(prev.params[k], DEFAULTS[k]), b = num(cur.params[k], DEFAULTS[k]);
        if (a !== b) { add(LABEL[k], `${a} → ${b}`); n++; }
      }
      add(n ? `ほかの ${PATTERN_KEYS.length - n} 項目は同じ値` : '前と同じ値です');
    }
  }
  $('cueTime').addEventListener('change', () => {
    const t = parseTime($('cueTime').value);
    if (t === null || t < 0) { say('時刻は 1:23.4 か 83.4 の形で入れてください'); renderInsp(); return; }
    sel.t = +Math.min(t, dur()).toFixed(2); changed();
  });
  $('cuePat').addEventListener('change', () => { sel.pattern = $('cuePat').value; changed(); });
  $('cut').addEventListener('click', () => { sel.xfade = 0; changed(); });
  $('fade').addEventListener('click', () => { if (!sel.xfade) { sel.xfade = 3; changed(); } });
  $('xf').addEventListener('input', () => { sel.xfade = +$('xf').value; setDirty(); $('xfOut').textContent = `${sel.xfade.toFixed(1)} 秒`; drawTimeline(); });
  $('memo').addEventListener('input', () => { sel.memo = $('memo').value; if (!sel.memo) delete sel.memo; setDirty(); drawTimeline(); });
  $('playFrom').addEventListener('click', () => { seek(sel.t); play(true); });
  $('delCue').addEventListener('click', deleteCue);

  function deleteCue() {
    if (!sel) return;
    const i = tl.cues.indexOf(sel);
    tl.cues.splice(i, 1);
    sel = tl.cues[Math.min(i, tl.cues.length - 1)] || null;
    changed();
  }
  function addCue(t = bgm.currentTime, id) {
    t = +Math.max(0, Math.min(t, dur())).toFixed(2);
    const i = tl.cues.length ? cueIndexAt(t) : -1;
    const pattern = id || libSel || (i >= 0 ? tl.cues[i].pattern : lib[0] && lib[0].id);
    if (!pattern) { say('先にパターンを用意してください'); return; }
    const c = { t, pattern, xfade: tl.cues.length ? 3 : 0 };
    tl.cues.push(c); sel = c; changed();
    say(`${fmt(t)} にキューを打ちました`);
  }
  $('addCue').addEventListener('click', () => addCue());

  // ---------------- 再生 ----------------
  function play(on) {
    if (on) {
      setSound(true);   // ひびの音を有効にする（Arrange では BGM は別に動かす）
      applyMix();
      const pr = bgm.play(); if (pr) pr.catch(() => {});
    } else { bgm.pause(); setSound(false); }
  }
  function seek(t) { bgm.currentTime = Math.max(0, Math.min(t, dur() - 0.05)); }
  $('play').addEventListener('click', () => play(bgm.paused));
  bgm.addEventListener('play', () => { $('playIcon').setAttribute('d', 'M3 1.5 H6 V12.5 H3 Z M8 1.5 H11 V12.5 H8 Z'); $('play').setAttribute('aria-label', '一時停止'); });
  bgm.addEventListener('pause', () => { $('playIcon').setAttribute('d', 'M3 1.5 L12 7 L3 12.5 Z'); $('play').setAttribute('aria-label', '再生'); });
  bgm.addEventListener('ended', () => play(false));
  bgm.addEventListener('loadedmetadata', drawTimeline);

  $('loop').addEventListener('click', toggleLoop);
  function toggleLoop() { loop = !loop; $('loop').setAttribute('aria-pressed', String(loop)); drawTimeline(); }
  const loopRange = () => {
    if (!loop || !sel) return null;
    const i = tl.cues.indexOf(sel), next = tl.cues[i + 1];
    return [sel.t, next ? next.t : dur()];
  };

  // 音量
  const mixUI = () => {
    $('mixBgm').value = P.bgm; $('mixBgmOut').textContent = (+P.bgm).toFixed(2);
    $('mixSe').value = P.se; $('mixSeOut').textContent = (+P.se).toFixed(2);
  };
  $('mixBgm').addEventListener('input', () => { P.bgm = tl.mix.bgm = +$('mixBgm').value; applyMix(); mixUI(); setDirty(); });
  $('mixSe').addEventListener('input', () => { P.se = tl.mix.se = +$('mixSe').value; applyMix(); mixUI(); setDirty(); });

  // ---------------- 保存 ----------------
  async function save() {
    sortCues();
    const data = { app: APP, version: 2, bgm: tl.bgm, mix: { bgm: +(+tl.mix.bgm).toFixed(2), se: +(+tl.mix.se).toFixed(2) }, cues: tl.cues.map(c => Object.assign({ t: c.t, pattern: c.pattern, xfade: +c.xfade || 0 }, c.memo ? { memo: c.memo } : {})) };
    if (!serverMode) {
      downloadText('timeline.json', JSON.stringify(data, null, 2) + '\n');
      say('timeline.json をダウンロードしました（serve.py で開くとフォルダーに直接保存できます）');
      setDirty(false); return;
    }
    const r = await postJSON('api/timeline', data);
    if (r.ok) { setDirty(false); say('timeline.json に保存しました'); }
    else say(`保存できませんでした：${r.data.error || r.status}`);
  }
  $('save').addEventListener('click', save);

  // ---------------- 取り込み（仲間から届いた JSON） ----------------
  const dlg = $('imp');
  let queue = [];
  async function importFiles(files) {
    if (!serverMode) { say('取り込みは serve.py（tune.command）で開いたときだけ使えます'); return; }
    queue = [...files].filter(f => /\.json$/i.test(f.name));
    nextImport();
  }
  async function nextImport() {
    const f = queue.shift();
    if (!f) return;
    let p = null, checks;
    try { p = JSON.parse(await f.text()); checks = checkPattern(p); }
    catch (e) { checks = [{ level: 'error', text: 'JSON として読めません' }]; }
    const ok = !checks.some(c => c.level === 'error');
    const exists = ok && lib.some(x => x.id === p.id);
    let id = ok ? p.id : '';
    if (exists) {
      checks.push({ level: 'warn', text: '同じ id のファイルがすでにあります。上書きするか、別名で保存してください' });
      for (let n = 2; lib.some(x => x.id === id); n++) id = `${p.id}-${n}`;
    }
    $('impFile').textContent = f.name + (p && p.name ? `（${p.name}）` : '');
    const ul = $('checks'); ul.innerHTML = '';
    for (const c of checks) { const li = document.createElement('li'); li.className = c.level; const s = document.createElement('span'); s.textContent = c.text; li.appendChild(s); ul.appendChild(li); }
    $('impTo').textContent = ok ? `保存先：patterns/${id}.json` : '取り込めません。送ってくれた人に Edit 画面で書き出し直してもらってください';
    $('impOver').hidden = !exists;
    $('impOk').textContent = exists ? '別名で保存' : '保存';
    $('impOk').disabled = !ok;
    const finish = async (overwrite, saveId) => {
      dlg.close();
      if (saveId) {
        const q = normalizePattern(Object.assign({}, p, { id: saveId }));
        const r = await postJSON('api/patterns', { pattern: q, overwrite });
        if (r.ok) { patterns[q.id] = q; say(`patterns/${q.id}.json に保存しました`); await reloadLibrary(); libSel = q.id; renderAll(); }
        else say(`保存できませんでした：${r.data.error || r.status}`);
      }
      nextImport();
    };
    $('impCancel').onclick = () => finish(false, null);
    $('impOver').onclick = () => finish(true, p.id);
    $('impOk').onclick = () => finish(false, id);
    dlg.showModal();
  }
  $('importBtn').addEventListener('click', () => $('importFile').click());
  $('importFile').addEventListener('change', () => { importFiles($('importFile').files); $('importFile').value = ''; });
  const drop = $('drop'), libEl = $('lib');
  libEl.addEventListener('dragover', e => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); drop.classList.add('over'); } });
  libEl.addEventListener('dragleave', e => { if (!libEl.contains(e.relatedTarget)) drop.classList.remove('over'); });
  libEl.addEventListener('drop', e => { if (!e.dataTransfer.files.length) return; e.preventDefault(); drop.classList.remove('over'); importFiles(e.dataTransfer.files); });

  // ---------------- タイムライン（キャンバスに描く） ----------------
  const cv = $('tlc'), RULER = 20, LEFT = 84;
  const lanes = () => { const h = cv.clientHeight; const wave = Math.max(40, (h - RULER) * 0.42), pat = Math.max(36, (h - RULER) * 0.34); return { wave: [RULER + 4, wave], pat: [RULER + 8 + wave, pat], memo: [RULER + 12 + wave + pat, Math.max(20, h - (RULER + 14 + wave + pat))] }; };
  const W = () => cv.clientWidth - LEFT - 4;
  const xOf = t => LEFT + t / dur() * W();
  const tOf = x => Math.max(0, Math.min(dur(), (x - LEFT) / W() * dur()));

  function drawTimeline() {
    const dpr = window.devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    if (!tl) return;
    const L = lanes(), D = dur();
    g.font = '12px system-ui, -apple-system, "Hiragino Sans", sans-serif'; g.textBaseline = 'middle';
    // 段の名前
    g.fillStyle = '#A9B1BF';
    g.fillText('BGM 波形', 0, L.wave[0] + L.wave[1] / 2);
    g.fillText('パターン', 0, L.pat[0] + L.pat[1] / 2);
    g.fillText('メモ', 0, L.memo[0] + L.memo[1] / 2);
    // 目盛り
    g.font = '11px ui-monospace, Menlo, monospace';
    const step = D > 600 ? 60 : D > 120 ? 30 : 10;
    for (let t = 0; t <= D; t += step) {
      const x = xOf(t);
      g.fillStyle = '#3A4150'; g.fillRect(x, 0, 1, RULER);
      g.fillStyle = '#8A93A3'; g.fillText(fmt(t, 0), x + 4, RULER / 2);
    }
    g.fillStyle = '#262A33'; g.fillRect(LEFT, RULER, W(), 1);
    // ループ範囲
    const lr = loopRange();
    if (lr) { g.fillStyle = 'rgba(150,170,210,.12)'; g.fillRect(xOf(lr[0]), RULER, xOf(lr[1]) - xOf(lr[0]), h - RULER); }
    // 波形
    const [wy, wh] = L.wave, mid = wy + wh / 2;
    if (peaks) {
      g.fillStyle = '#6B778C';
      const n = Math.floor(W() / 2);
      for (let i = 0; i < n; i++) {
        const a = Math.floor(i / n * peaks.length), b = Math.max(a + 1, Math.floor((i + 1) / n * peaks.length));
        let m = 0; for (let j = a; j < b; j++) m = Math.max(m, peaks[j]);
        const hh = Math.max(1, m * wh * 0.95);
        g.fillRect(LEFT + i * 2, mid - hh / 2, 1.4, hh);
      }
    } else { g.fillStyle = '#8A93A3'; g.fillText('波形を読み込み中…', LEFT + 8, mid); }
    // パターンの区間
    const [py, ph] = L.pat, [my, mh] = L.memo;
    g.font = '12px system-ui, -apple-system, "Hiragino Sans", sans-serif';
    tl.cues.forEach((c, i) => {
      const next = tl.cues[i + 1], x0 = xOf(c.t), x1 = xOf(next ? next.t : D), ci = colorOf(c.pattern);
      const prev = i > 0 ? tl.cues[i - 1] : null;
      g.fillStyle = PALETTE[ci]; g.fillRect(x0, py, Math.max(1, x1 - x0 - 2), ph);
      if (prev && c.xfade > 0) {   // 補間の間は前の色からのグラデーション
        const xr = Math.min(x1 - 2, xOf(c.t + +c.xfade));
        const gr = g.createLinearGradient(x0, 0, xr, 0);
        gr.addColorStop(0, PALETTE[colorOf(prev.pattern)]); gr.addColorStop(1, PALETTE[ci]);
        g.fillStyle = gr; g.fillRect(x0, py, Math.max(0, xr - x0), ph);
      }
      g.save(); g.beginPath(); g.rect(x0 + 6, py, Math.max(0, x1 - x0 - 12), ph); g.clip();
      g.fillStyle = INK[ci];
      g.fillText(`${pname(c.pattern)}　${c.xfade > 0 && prev ? `補間 ${(+c.xfade).toFixed(1)}s` : 'パッと'}`, x0 + 8, py + ph / 2);
      g.restore();
      if (c.memo) {
        g.save(); g.beginPath(); g.rect(x0 + 2, my, Math.max(0, x1 - x0 - 6), mh); g.clip();
        g.strokeStyle = '#3A4150'; g.setLineDash([3, 3]); g.strokeRect(x0 + 1.5, my + 1.5, x1 - x0 - 6, mh - 3); g.setLineDash([]);
        g.fillStyle = '#A9B1BF'; g.fillText(c.memo, x0 + 8, my + mh / 2);
        g.restore();
      }
      // キューの線
      const on = c === sel;
      g.fillStyle = on ? '#FFFFFF' : 'rgba(223,230,242,.45)';
      g.fillRect(x0 - (on ? 1 : 0), RULER, on ? 2 : 1, py + ph - RULER);
      if (on) { g.strokeStyle = '#FFFFFF'; g.lineWidth = 2; g.strokeRect(x0 + 1, py + 1, Math.max(0, x1 - x0 - 4), ph - 2); }
    });
    if (!tl.cues.length) { g.fillStyle = '#8A93A3'; g.fillText('キューがありません。再生中に M を押すか、ライブラリからパターンをドラッグしてください', LEFT + 8, py + ph / 2); }
    else if (tl.cues[0].t > 0) {   // 最初のキューより前は、最初のパターンになる
      g.fillStyle = 'rgba(223,230,242,.08)'; g.fillRect(LEFT, py, xOf(tl.cues[0].t) - LEFT - 2, ph);
    }
    // 再生位置
    const xp = xOf(bgm.currentTime);
    g.fillStyle = '#FFFFFF'; g.fillRect(xp - 1, 0, 2, h);
    g.beginPath(); g.moveTo(xp - 6, 0); g.lineTo(xp + 6, 0); g.lineTo(xp, 8); g.fill();
  }

  // クリック：キューの区間なら選ぶ。キューの線の近くをドラッグすると時刻を動かす。それ以外はその位置へ移動
  let drag = null;
  const hitCue = (x, y) => {
    const L = lanes();
    for (const c of tl.cues) if (Math.abs(xOf(c.t) - x) < 6 && y > RULER) return { c, edge: true };
    if (y >= L.pat[0] && y <= L.pat[0] + L.pat[1] && tl.cues.length && x >= LEFT) {
      const t = tOf(x);
      return { c: tl.cues[cueIndexAt(t)], edge: false };
    }
    return null;
  };
  cv.addEventListener('pointerdown', e => {
    const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (x < LEFT - 4) return;
    const hit = hitCue(x, y);
    if (hit) {
      sel = hit.c;
      if (hit.edge) { drag = { c: hit.c, moved: false }; cv.setPointerCapture(e.pointerId); }
      renderAll();
    } else { seek(tOf(x)); drawTimeline(); }
  });
  cv.addEventListener('pointermove', e => {
    const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (drag) {
      drag.c.t = +tOf(x).toFixed(1); drag.moved = true; sortCues(); setDirty(); drawTimeline(); renderInsp();
      return;
    }
    const hit = tl && hitCue(x, y);
    cv.style.cursor = hit && hit.edge ? 'ew-resize' : 'pointer';
  });
  cv.addEventListener('pointerup', () => { if (drag && drag.moved) changed(); drag = null; });
  cv.addEventListener('dblclick', e => { const r = cv.getBoundingClientRect(); seek(tOf(e.clientX - r.left)); });
  // ライブラリからドラッグして落とした位置にキューを打つ
  cv.addEventListener('dragover', e => { if (e.dataTransfer.types.includes('text/x-pattern')) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } });
  cv.addEventListener('drop', e => {
    const id = e.dataTransfer.getData('text/x-pattern');
    if (!id) return;
    e.preventDefault();
    const r = cv.getBoundingClientRect();
    addCue(tOf(e.clientX - r.left), id);
  });

  // ---------------- キーボード ----------------
  window.addEventListener('keydown', e => {
    if ((e.metaKey || e.ctrlKey) && e.key === 's') { e.preventDefault(); save(); return; }
    if (typing(e) || dlg.open || e.metaKey || e.ctrlKey || e.altKey) return;
    const i = sel ? tl.cues.indexOf(sel) : -1;
    if (e.key === ' ') { e.preventDefault(); play(bgm.paused); }
    else if (e.key === 'm' || e.key === 'M') addCue();
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      const j = Math.max(0, Math.min(tl.cues.length - 1, i + (e.key === 'ArrowLeft' ? -1 : 1)));
      if (tl.cues[j]) { sel = tl.cues[j]; seek(sel.t); renderAll(); }
    }
    else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); deleteCue(); }
    else if (e.key === 'Enter') applyLibToCue();
    else if (e.key === 'l' || e.key === 'L') toggleLoop();
  });

  // ---------------- 毎フレーム ----------------
  let lastInfo = '';
  function tick() {
    const lr = loopRange();
    if (lr && !bgm.paused && bgm.currentTime >= lr[1]) bgm.currentTime = lr[0];
    if (tl) {
      $('time').innerHTML = `${fmt(bgm.currentTime)} <span>/ ${fmt(dur(), 0)}</span>`;
      if (tl.cues.length) {
        const i = cueIndexAt(bgm.currentTime), c = tl.cues[i], next = tl.cues[i + 1];
        const info = `♪ ${fmt(bgm.currentTime, 0)}　${pname(c.pattern)}` + (next ? `　→ 次は ${fmt(next.t, 0)} から ${pname(next.pattern)}（${next.xfade > 0 ? `${(+next.xfade).toFixed(1)} 秒で補間` : 'パッと切替'}）` : '');
        if (info !== lastInfo) { $('now').textContent = lastInfo = info; }
      }
      drawTimeline();
    }
    requestAnimationFrame(tick);
  }

  function renderAll() { renderLib(); renderInsp(); mixUI(); drawTimeline(); }
  new ResizeObserver(() => { drawTimeline(); if (bubble) windowResized(); }).observe($('stage'));
  new ResizeObserver(drawTimeline).observe(cv);
  init().then(() => requestAnimationFrame(tick));
})();
