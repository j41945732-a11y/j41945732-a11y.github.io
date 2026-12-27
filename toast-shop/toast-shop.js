/* ============================================================
   🥪 골목 철판 토스트 — 1인칭 3D 철판 토스트 가게
   Three.js r149 (local three.min.js) + DOM HUD overlays
   MADE BY 강석
   ============================================================ */
(function () {
  'use strict';

  /* ---------------- utils ---------------- */
  const $ = id => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const fmtW = n => '₩' + Math.round(n).toLocaleString('ko-KR');
  const smooth = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
  const easeOut = t => 1 - Math.pow(1 - t, 3);

  /* ---------------- config & data ---------------- */
  const LS_SAVE = 'toast_shop_save_v1';
  const LS_MEMO = 'toast_shop_memos_v1';
  const CFG = {
    startCash: 5000,
    basePatience: 48,
    breadReady: 0.40,      // 뒤집기 가능 시점 (progress)
    breadDone: 0.94,
    breadTime: 2.2,
    eggReady: 0.62,
    eggSetTime: 1.9,
    eggSide2Time: 1.15,
    hamTime: 1.35,
    cheeseTime: 1.05,
    tipGood: 0.10, tipMid: 0.05,
    flyDur: 0.34,
    burnTime: 20,          // v4: leave food on the griddle this long → burnt warning (dark smoke + tip penalty, no game over)
  };

  const STEP_DEF = {
    butter:  { label: '버터 녹이기',     tool: 'butter',  target: 'griddle',   hint: '철판을 눌러 버터를 녹여요' },
    bread:   { label: '식빵 올리기',     tool: 'none',    target: 'panBread',  hint: '식빵 통을 눌러 빵 2장을 올려요' },
    flip:    { label: '식빵 뒤집기',     tool: 'spatula', target: 'slices',    hint: '빵이 노르스름해지면 뒤집개로 뒤집어요' },
    egg:     { label: '계란 틀 올리기',  tool: 'egg',     target: 'egg',       hint: '계란국자로 철판에 옥수수 계란을 부어요' },
    eggflip: { label: '계란 뒤집기',     tool: 'spatula', target: 'egg',       hint: '계란이 익으면 뒤집개로 틀을 벗기고 뒤집어요' },
    ham:     { label: '햄 굽기',         tool: 'none',    target: 'panHam',    hint: '햄 통을 눌러 철판에 올려요' },
    cheese:  { label: '치즈 올리기',     tool: 'none',    target: 'panCheese', hint: '치즈 통을 눌러 철판에 올려요' },
    cabbage: { label: '양배추 올리기',   tool: 'none',    target: 'panCabbage',hint: '양배추 통을 눌러 토스트에 올려요' },
    pickle:  { label: '피클 올리기',     tool: 'none',    target: 'panPickle', hint: '피클 통을 눌러 토스트에 올려요' },
    sauce:   { label: '달콤 소스 뿌리기', tool: 'sauce',   target: 'board',     hint: '소스통을 들고 토스트를 눌러 소스를 뿌려요' },
    cut:     { label: '반으로 자르기',   tool: 'knife',   target: 'board',     hint: '칼을 들고 토스트를 눌러 반으로 잘라요' },
    wrap:    { label: '포장지로 싸기',   tool: 'wrap',    target: 'board',     hint: '포장지를 들고 토스트를 눌러 포장해요' },
    serve:   { label: '창가로 서빙!',    tool: 'wrap',    target: 'serve',     hint: '포장한 토스트나 손님을 눌러 서빙해요' },
  };

  const MENUS = {
    hamcheese:    { id: 'hamcheese',    name: '햄치즈 토스트',    price: 3500, need: null,
      steps: ['butter', 'bread', 'egg', 'flip', 'eggflip', 'ham', 'cheese', 'sauce', 'cut', 'wrap', 'serve'] },
    hamspecial:   { id: 'hamspecial',   name: '햄스페셜 토스트',  price: 4500, need: null,
      steps: ['butter', 'bread', 'egg', 'flip', 'eggflip', 'ham', 'cheese', 'cabbage', 'pickle', 'sauce', 'cut', 'wrap', 'serve'] },
    baconbest:    { id: 'baconbest',    name: '베이컨 베스트',    price: 5500, need: 'menuBacon',
      steps: ['butter', 'bread', 'egg', 'flip', 'eggflip', 'ham', 'ham', 'cheese', 'cabbage', 'pickle', 'sauce', 'cut', 'wrap', 'serve'] },
    doublecheese: { id: 'doublecheese', name: '더블 치즈 토스트', price: 5000, need: 'menuDouble',
      steps: ['butter', 'bread', 'egg', 'flip', 'eggflip', 'ham', 'cheese', 'cheese', 'sauce', 'cut', 'wrap', 'serve'] },
  };

  const UPG = [
    { key: 'heat',        ico: '🔥', name: '빠른 철판 화력', max: 3, costs: [4000, 9000, 18000],
      prog: lv => lv <= 0 ? '굽는 속도 기본 → 다음 +16%' : (lv >= 3 ? '굽는 속도 +48% · 최대' : '현재 +' + (16 * lv) + '% → 다음 +' + (16 * (lv + 1)) + '%'),
      val: lv => lv === 0 ? '기본 화력' : '굽는 속도 +' + (16 * lv) + '%' },
    { key: 'butter',      ico: '🧈', name: '고급 버터 단가↑', max: 3, costs: [3500, 8000, 16000],
      prog: lv => lv <= 0 ? '주문 단가 기본 → 다음 +₩400' : (lv >= 3 ? '주문 단가 +₩1,200 · 최대' : '현재 +₩' + (400 * lv).toLocaleString('ko-KR') + ' → 다음 +₩' + (400 * (lv + 1)).toLocaleString('ko-KR')),
      val: lv => lv === 0 ? '기본 버터' : '주문 단가 +₩' + (400 * lv) },
    { key: 'bell',        ico: '🔔', name: '자동 서빙 벨', max: 2, costs: [5000, 12000],
      prog: lv => lv <= 0 ? '인내심 기본 → 다음 +10초' : (lv >= 2 ? '인내심 +20초 · 최대' : '현재 +' + (10 * lv) + '초 → 다음 +' + (10 * (lv + 1)) + '초'),
      val: lv => lv === 0 ? '기본 인내심' : '인내심 +' + (10 * lv) + '초' },
    { key: 'menuBacon',   ico: '🥓', name: '새 메뉴 · 베이컨 베스트', max: 1, costs: [12000],
      prog: lv => lv ? '판매 중 · ₩5,500 · 햄2·양배추·피클·치즈' : '잠김 → 구매 시 판매 시작 · ₩5,500',
      val: lv => lv ? '판매 중' : '잠김' },
    { key: 'menuDouble',  ico: '🧀', name: '새 메뉴 · 더블 치즈 토스트', max: 1, costs: [15000],
      prog: lv => lv ? '판매 중 · ₩5,000 · 치즈2·계란·햄' : '잠김 → 구매 시 판매 시작 · ₩5,000',
      val: lv => lv ? '판매 중' : '잠김' },
  ];
  const upgOf = k => UPG.find(u => u.key === k);

  /* ---------------- state ---------------- */
  function freshSave() {
    return { v: 3, cash: CFG.startCash, combo: 0, bestCombo: 0, served: 0, missed: 0, totalSales: 0, tips: 0,
      up: { heat: 0, butter: 0, bell: 0, menuBacon: 0, menuDouble: 0 }, muted: false,
      tutorialDone: false, guideOn: true,
      seenMenus: ['hamcheese', 'hamspecial'] };
  }
  let G = Object.assign(freshSave(), { started: false, paused: false, memoOpen: false, view: 'cook', tool: 'butter', order: null, stepIdx: 0, stepLock: false, menuSeq: [] });
  let SAVE_META = { lastMenu: null, customerIdx: 0 };
  let MEMOS = [];
  let PENDING_SNAP = null, ORDER_UID = 0;

  function loadSave() {
    try {
      const raw = localStorage.getItem(LS_SAVE);
      if (!raw) { PENDING_SNAP = null; return false; }
      const s = JSON.parse(raw);
      if (!s || typeof s !== 'object') return false;
      const d = freshSave();
      d.cash = Math.max(0, Math.round(+s.cash || 0));
      d.combo = Math.max(0, Math.round(+s.combo || 0));
      d.bestCombo = Math.max(0, +s.bestCombo || 0, d.combo);
      d.served = Math.max(0, +s.served || 0); d.missed = Math.max(0, +s.missed || 0);
      d.totalSales = Math.max(0, +s.totalSales || 0); d.tips = Math.max(0, +s.tips || 0);
      d.muted = !!s.muted;
      // v2: tutorial hints stop after the first served order. Old saves with served >= 1 migrate to tutorialDone.
      d.tutorialDone = !!s.tutorialDone || d.served >= 1;
      d.guideOn = (typeof s.guideOn === 'boolean') ? s.guideOn : !d.tutorialDone;
      if (Array.isArray(s.seenMenus)) {
        const sm = s.seenMenus.filter(function (x) { return typeof x === 'string' && !!MENUS[x]; });
        if (sm.length) d.seenMenus = sm;
      }
      for (const u of UPG) d.up[u.key] = clamp(Math.floor(+((s.up || {})[u.key]) || 0), 0, u.max);
      PENDING_SNAP = (s.pending && typeof s.pending === 'object' && MENUS[s.pending.id]) ? s.pending : null;
      const keepOrder = G.order, keepStarted = G.started, keepTool = G.tool, keepView = G.view, keepMemo = G.memoOpen, keepPaused = G.paused;
      G = Object.assign(d, { started: keepStarted, paused: keepPaused, memoOpen: keepMemo, view: keepView, tool: keepTool, order: keepOrder, stepIdx: G.stepIdx, stepLock: G.stepLock, menuSeq: G.menuSeq || [] });
      return true;
    } catch (e) { PENDING_SNAP = null; return false; }
  }
  function save() {
    try {
      localStorage.setItem(LS_SAVE, JSON.stringify({
        v: 3, cash: Math.round(G.cash), combo: G.combo, bestCombo: G.bestCombo, served: G.served, missed: G.missed,
        totalSales: Math.round(G.totalSales), tips: Math.round(G.tips), muted: G.muted, up: G.up,
        tutorialDone: !!G.tutorialDone, guideOn: !!G.guideOn,
        seenMenus: Array.isArray(G.seenMenus) ? G.seenMenus.slice() : [],
        pending: snapshotOrder(), savedAt: Date.now()
      }));
    } catch (e) { }
  }
  function loadMemos() {
    try { const a = JSON.parse(localStorage.getItem(LS_MEMO) || '[]'); MEMOS = Array.isArray(a) ? a : []; } catch (e) { MEMOS = []; }
  }
  function saveMemos() { try { localStorage.setItem(LS_MEMO, JSON.stringify(MEMOS)); } catch (e) { } }

  const heatMul = () => 1 + 0.16 * (G.up.heat || 0);
  const maxPatience = () => CFG.basePatience + 10 * (G.up.bell || 0);
  const orderPrice = m => Math.round(m.price + 400 * (G.up.butter || 0));

  /* ============================================================
     PROCEDURAL WEB AUDIO (sizzle + sfx)
     ============================================================ */
  let AC = null, master = null, noiseBuf = null, sizzleGain = null, sizzleSrc = null, sizzleOn = false;
  function initAudio() {
    if (AC) { if (AC.state === 'suspended') { try { AC.resume(); } catch (e) { } } return; }
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      AC = new Ctx();
      master = AC.createGain();
      master.gain.value = G.muted ? 0 : 0.55;
      master.connect(AC.destination);
      const len = Math.floor(AC.sampleRate * 1.0);
      noiseBuf = AC.createBuffer(1, len, AC.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      /* continuous griddle sizzle: noise -> highpass -> bandpass -> sizzleGain */
      sizzleSrc = AC.createBufferSource(); sizzleSrc.buffer = noiseBuf; sizzleSrc.loop = true;
      const hp = AC.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2200;
      const bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 5200; bp.Q.value = 0.55;
      sizzleGain = AC.createGain(); sizzleGain.gain.value = 0;
      sizzleSrc.connect(hp); hp.connect(bp); bp.connect(sizzleGain); sizzleGain.connect(master);
      sizzleSrc.start();
      if (AC.state === 'suspended') AC.resume();
    } catch (e) { AC = null; }
  }
  function applyMute() {
    if (master) master.gain.value = G.muted ? 0 : 0.55;
    const b = $('btnSound');
    if (b) {
      b.textContent = G.muted ? '🔇' : '🔊';
      b.setAttribute('aria-pressed', G.muted ? 'true' : 'false');   // pressed = muted
      b.classList.toggle('muted', !!G.muted);
      b.setAttribute('aria-label', G.muted ? '소리 꺼짐 (누르면 켜기)' : '소리 켜짐 (누르면 끄기)');
      b.title = G.muted ? '소리 꺼짐' : '소리 켜짐';
      b.dataset.sound = G.muted ? 'off' : 'on';
    }
  }
  function tone(freq, dur, type, vol, delay, slideTo) {
    if (!AC || G.muted) return;
    try {
      const t0 = AC.currentTime + (delay || 0);
      const o = AC.createOscillator(), g = AC.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t0);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol || 0.16), t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(master);
      o.start(t0); o.stop(t0 + dur + 0.03);
    } catch (e) { }
  }
  function noiseSfx(dur, vol, delay, freq, q) {
    if (!AC || G.muted || !noiseBuf) return;
    try {
      const t0 = AC.currentTime + (delay || 0);
      const s = AC.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
      s.playbackRate.value = rnd(0.85, 1.15);
      const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq || 1800; f.Q.value = q == null ? 0.8 : q;
      const g = AC.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol || 0.1), t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      s.connect(f); f.connect(g); g.connect(master);
      s.start(t0); s.stop(t0 + dur + 0.05);
    } catch (e) { }
  }
  function sfx(name) {
    switch (name) {
      case 'click': tone(640, 0.05, 'triangle', 0.06); break;
      case 'butter': noiseSfx(0.35, 0.12, 0, 4200, 0.5); tone(520, 0.08, 'sine', 0.07, 0, 660); break;
      case 'breadDrop': tone(210, 0.07, 'sine', 0.13, 0, 140); noiseSfx(0.06, 0.08, 0, 1400); break;
      case 'flip': noiseSfx(0.12, 0.15, 0, 2600, 0.9); tone(430, 0.08, 'triangle', 0.13, 0.01, 780); tone(170, 0.05, 'sine', 0.1, 0.09, 280); break;
      case 'eggDrop': noiseSfx(0.1, 0.12, 0, 900, 0.7); tone(280, 0.1, 'sine', 0.08, 0, 200); break;
      case 'eggFill': noiseSfx(0.28, 0.14, 0.05, 1700, 0.6); tone(240, 0.22, 'sine', 0.08, 0.04, 470); break;
      case 'ham': noiseSfx(0.26, 0.12, 0, 3800, 0.6); break;
      case 'cheese': tone(480, 0.09, 'sine', 0.08, 0, 640); noiseSfx(0.08, 0.05, 0, 2500); break;
      case 'cabbage': noiseSfx(0.14, 0.11, 0, 4600, 0.6); tone(700, 0.04, 'triangle', 0.05, 0.02); break;
      case 'pickle': noiseSfx(0.14, 0.09, 0, 3300, 0.6); tone(760, 0.05, 'triangle', 0.06, 0.03, 900); break;
      case 'sauce': noiseSfx(0.42, 0.09, 0, 1300, 1.2); tone(360, 0.4, 'sawtooth', 0.035, 0, 520); break;
      case 'cut': noiseSfx(0.2, 0.15, 0, 5200, 0.7); tone(980, 0.18, 'triangle', 0.06, 0.02, 320); break;
      case 'wrap': noiseSfx(0.08, 0.13, 0, 5200, 0.5); noiseSfx(0.1, 0.12, 0.09, 4200, 0.5); noiseSfx(0.09, 0.1, 0.19, 5600, 0.5); break;
      case 'slice': tone(880, 0.05, 'triangle', 0.05); break;
      case 'serve': noiseSfx(0.22, 0.09, 0, 2200, 0.4); tone(1318, 0.1, 'triangle', 0.14, 0.1); tone(1568, 0.12, 'triangle', 0.12, 0.2); tone(2093, 0.2, 'triangle', 0.1, 0.3); break;
      case 'cash': tone(1318, 0.08, 'triangle', 0.14); tone(1760, 0.1, 'triangle', 0.12, 0.07); tone(2637, 0.16, 'triangle', 0.08, 0.15); break;
      case 'happy': tone(659, 0.09, 'sine', 0.1); tone(880, 0.09, 'sine', 0.1, 0.08); tone(1108, 0.14, 'sine', 0.1, 0.16); break;
      case 'bad': tone(190, 0.16, 'square', 0.05, 0, 130); tone(150, 0.2, 'square', 0.04, 0.12); break;
      case 'buy': tone(600, 0.07, 'square', 0.05); tone(900, 0.1, 'square', 0.05, 0.07); tone(1200, 0.12, 'triangle', 0.08, 0.15); break;
      case 'levelup': [660, 880, 1100, 1320].forEach((f, i) => tone(f, 0.12, 'triangle', 0.1, i * 0.07)); break;
      case 'deny': tone(220, 0.1, 'square', 0.05, 0, 170); break;
    }
  }
  function updateSizzle(dt) {
    if (!sizzleGain || !AC) return;
    let items = 0;
    for (const it of V.items) { if (it.sizzling) items += it.type === 'bread' ? 0.6 : 0.8; }
    for (const b of V.butters) { if (b.alive) items += 0.5 * b.life; }
    let target = (G.started && !G.paused && !G.memoOpen) ? Math.min(0.17, items * 0.032) : 0;
    if (G.muted) target = 0;
    try { sizzleGain.gain.setTargetAtTime(target, AC.currentTime, 0.12); } catch (e) { }
  }

  /* ============================================================
     TEXTURES (all procedural canvas — zero external requests)
     ============================================================ */
  const KFONT = '"Noto Sans CJK KR","Apple SD Gothic Neo","Noto Sans KR",sans-serif';

  function canvasTex(w, h, draw, opts) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); draw(g, w, h);
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
    if (opts && opts.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(opts.repeat[0], opts.repeat[1]); }
    return t;
  }

  /* red-and-white checkered ceramic tile */
  function checkerCanvas(g, w, h, cols, rows) {
    const tw = w / cols, th = h / rows;
    g.fillStyle = '#d8cdbc'; g.fillRect(0, 0, w, h);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const red = (i + j) % 2 === 0;
      const x = i * tw + 3, y = j * th + 3, ww = tw - 6, hh = th - 6;
      const gr = g.createLinearGradient(x, y, x + ww, y + hh);
      if (red) {
        const k = ((i * 7 + j * 13) % 5) / 40;
        gr.addColorStop(0, 'rgb(' + Math.round(192 - k * 80) + ',' + Math.round(68 - k * 34) + ',' + Math.round(46 - k * 24) + ')');
        gr.addColorStop(1, 'rgb(' + Math.round(156 - k * 70) + ',' + Math.round(46 - k * 26) + ',' + Math.round(34 - k * 20) + ')');
      } else {
        const k = ((i * 5 + j * 11) % 4) / 30;
        gr.addColorStop(0, 'rgb(' + Math.round(240 - k * 56) + ',' + Math.round(232 - k * 46) + ',' + Math.round(214 - k * 42) + ')');
        gr.addColorStop(1, 'rgb(' + Math.round(212 - k * 56) + ',' + Math.round(200 - k * 46) + ',' + Math.round(180 - k * 42) + ')');
      }
      g.fillStyle = gr;
      g.beginPath();
      const r = 6;
      g.moveTo(x + r, y); g.lineTo(x + ww - r, y); g.quadraticCurveTo(x + ww, y, x + ww, y + r);
      g.lineTo(x + ww, y + hh - r); g.quadraticCurveTo(x + ww, y + hh, x + ww - r, y + hh);
      g.lineTo(x + r, y + hh); g.quadraticCurveTo(x, y + hh, x, y + hh - r);
      g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath(); g.fill();
      // glossy top-left sheen
      const hl = g.createLinearGradient(x, y, x + ww * 0.6, y + hh * 0.6);
      hl.addColorStop(0, 'rgba(255,255,255,0.42)'); hl.addColorStop(0.5, 'rgba(255,255,255,0.06)'); hl.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = hl; g.beginPath(); g.ellipse(x + ww * 0.3, y + hh * 0.24, ww * 0.26, hh * 0.12, -0.4, 0, Math.PI * 2); g.fill();
      // bottom inner shadow
      g.fillStyle = 'rgba(40,20,10,0.13)'; g.fillRect(x + 2, y + hh - 5, ww - 4, 4);
    }
  }
  function checkerTex(cols, rows, rep) {
    return canvasTex(512, 512, (g, w, h) => checkerCanvas(g, w, h, cols, rows), { repeat: rep });
  }

  /* warm vertical wood plank wall */
  function woodWallTex() {
    return canvasTex(512, 512, (g, w, h) => {
      g.fillStyle = '#b47c43'; g.fillRect(0, 0, w, h);
      const planks = 4, pw = w / planks;
      for (let p = 0; p < planks; p++) {
        const x = p * pw;
        const gr = g.createLinearGradient(x, 0, x + pw, 0);
        gr.addColorStop(0, '#a56e39'); gr.addColorStop(0.18, '#c1894e'); gr.addColorStop(0.55, '#b47c43'); gr.addColorStop(0.86, '#a26a37'); gr.addColorStop(1, '#8c5a2c');
        g.fillStyle = gr; g.fillRect(x, 0, pw, h);
        g.globalAlpha = 0.16;
        for (let i = 0; i < 46; i++) {
          const gx = x + rnd(6, pw - 6), gy = rnd(0, h);
          g.strokeStyle = Math.random() < 0.6 ? '#7a4c22' : '#ffe3b0';
          g.lineWidth = rnd(0.8, 1.8);
          g.beginPath(); g.moveTo(gx, gy);
          g.bezierCurveTo(gx + rnd(-5, 5), gy + 40, gx + rnd(-6, 6), gy + 90, gx + rnd(-4, 4), gy + 140);
          g.stroke();
        }
        g.globalAlpha = 0.35 * Math.random();
        g.strokeStyle = '#6e431d'; g.lineWidth = 1.4;
        g.beginPath(); g.ellipse(x + rnd(30, pw - 30), rnd(40, h - 40), rnd(9, 15), rnd(20, 34), 0, 0, Math.PI * 2); g.stroke();
        g.globalAlpha = 1;
        g.fillStyle = 'rgba(70,40,16,0.5)'; g.fillRect(x, 0, 2.5, h);
        g.fillStyle = 'rgba(255,236,200,0.20)'; g.fillRect(x + 2.5, 0, 2, h);
      }
      g.fillStyle = '#8a5a2c'; g.fillRect(0, 0, w, 10); g.fillRect(0, h - 12, w, 12);
    }, { repeat: [1, 1] });
  }
  function woodTex(base, dark, reps, vertical) {
    return canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = base; g.fillRect(0, 0, w, h);
      g.globalAlpha = 0.15;
      for (let i = 0; i < 40; i++) {
        g.strokeStyle = Math.random() < 0.55 ? dark : '#ffe8c0'; g.lineWidth = rnd(0.8, 2);
        g.beginPath();
        if (vertical) { const x = rnd(0, w); g.moveTo(x, 0); g.bezierCurveTo(x + rnd(-6, 6), 80, x + rnd(-6, 6), 180, x + rnd(-4, 4), 256); }
        else { const y = rnd(0, h); g.moveTo(0, y); g.bezierCurveTo(80, y + rnd(-6, 6), 170, y + rnd(-6, 6), 256, y + rnd(-4, 4)); }
        g.stroke();
      }
      g.globalAlpha = 1;
    }, { repeat: reps || [1, 1] });
  }
  /* brushed stainless steel */
  function steelTex(reps, bright) {
    return canvasTex(256, 256, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, w, 0);
      if (bright) { gr.addColorStop(0, '#c9d1d7'); gr.addColorStop(0.35, '#e6ebef'); gr.addColorStop(0.62, '#aab4bb'); gr.addColorStop(0.82, '#d6dce1'); gr.addColorStop(1, '#b4bdc4'); }
      else { gr.addColorStop(0, '#8e979e'); gr.addColorStop(0.4, '#aab3ba'); gr.addColorStop(0.66, '#818b93'); gr.addColorStop(1, '#9ca5ac'); }
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.globalAlpha = 0.2;
      for (let i = 0; i < 120; i++) { g.fillStyle = Math.random() < 0.5 ? '#ffffff' : '#6f7a82'; g.fillRect(0, Math.random() * h, w, rnd(0.5, 1.6)); }
      g.globalAlpha = 1;
    }, { repeat: reps || [1, 1] });
  }
  /* dark flat-top griddle plate with oily sheen patches */
  function griddleTex() {
    return canvasTex(512, 256, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, w, h);
      gr.addColorStop(0, '#4a4b4f'); gr.addColorStop(0.35, '#5c5d61'); gr.addColorStop(0.62, '#45464a'); gr.addColorStop(1, '#56575b');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 26; i++) {
        const x = rnd(0, w), y = rnd(0, h), r = rnd(18, 70);
        const rg = g.createRadialGradient(x, y, 0, x, y, r);
        rg.addColorStop(0, Math.random() < 0.5 ? 'rgba(255,225,180,0.10)' : 'rgba(20,18,16,0.16)');
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2);
      }
      g.globalAlpha = 0.14;
      for (let i = 0; i < 90; i++) { g.strokeStyle = Math.random() < 0.5 ? '#cfd4d8' : '#1c1c1e'; g.lineWidth = rnd(0.5, 1.3); const y = rnd(0, h); g.beginPath(); g.moveTo(rnd(0, w), y); g.lineTo(rnd(0, w), y + rnd(-2, 2)); g.stroke(); }
      g.globalAlpha = 1;
    });
  }
  /* toast bread crumb surface (pores) — multiplied by material color */
  function breadCrumbTex() {
    return canvasTex(128, 128, (g, w, h) => {
      g.fillStyle = '#fff6e2'; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 9; g.strokeRect(4, 4, w - 8, h - 8);
      for (let i = 0; i < 130; i++) {
        const x = rnd(10, w - 10), y = rnd(10, h - 10), r = rnd(0.8, 2.6);
        g.fillStyle = Math.random() < 0.6 ? 'rgba(190,140,70,0.35)' : 'rgba(255,255,255,0.65)';
        g.beginPath(); g.ellipse(x, y, r, r * 0.7, 0, 0, Math.PI * 2); g.fill();
      }
    });
  }
  /* corn-flecked egg surface */
  function eggTex() {
    return canvasTex(128, 128, (g, w, h) => {
      const gr = g.createRadialGradient(w * 0.45, h * 0.42, 8, w * 0.5, h * 0.5, w * 0.66);
      gr.addColorStop(0, '#ffdf5c'); gr.addColorStop(0.6, '#ffc93a'); gr.addColorStop(1, '#eda81e');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 52; i++) {
        const x = rnd(12, w - 12), y = rnd(12, h - 12), r = rnd(3, 5.4);
        g.fillStyle = Math.random() < 0.7 ? '#ff9c10' : '#fff0a0';
        g.beginPath(); g.ellipse(x, y, r, r * 0.82, rnd(0, 3), 0, Math.PI * 2); g.fill();
      }
      for (let i = 0; i < 16; i++) { g.fillStyle = 'rgba(255,255,235,0.55)'; g.beginPath(); g.ellipse(rnd(10, w - 10), rnd(10, h - 10), rnd(2, 6), rnd(1, 3), rnd(0, 3), 0, Math.PI * 2); g.fill(); }
    });
  }
  /* ham marbled slice */
  function hamTex() {
    return canvasTex(128, 96, (g, w, h) => {
      g.fillStyle = '#f19a9c'; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(255,214,214,0.8)'; g.lineWidth = 6; g.strokeRect(4, 4, w - 8, h - 8);
      for (let i = 0; i < 26; i++) { g.strokeStyle = 'rgba(255,225,225,0.55)'; g.lineWidth = rnd(1.2, 2.6); g.beginPath(); const x = rnd(8, w - 8), y = rnd(8, h - 8); g.moveTo(x, y); g.quadraticCurveTo(x + rnd(-12, 12), y + rnd(-8, 8), x + rnd(-20, 20), y + rnd(-12, 12)); g.stroke(); }
      for (let i = 0; i < 14; i++) { g.fillStyle = 'rgba(214,110,116,0.35)'; g.beginPath(); g.arc(rnd(8, w - 8), rnd(8, h - 8), rnd(1.5, 3), 0, 7); g.fill(); }
    });
  }
  /* pickled cucumber slice */
  function pickleTex() {
    return canvasTex(128, 128, (g, w, h) => {
      g.fillStyle = '#7ea23a'; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill();
      g.fillStyle = '#a9c85a'; g.beginPath(); g.arc(64, 64, 52, 0, 7); g.fill();
      g.fillStyle = '#d5e59a'; g.beginPath(); g.arc(64, 64, 38, 0, 7); g.fill();
      g.fillStyle = '#eef5c8'; g.beginPath(); g.ellipse(64, 64, 18, 13, 0.4, 0, 7); g.fill();
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + 0.3; g.fillStyle = '#c3d67e'; g.beginPath(); g.ellipse(64 + Math.cos(a) * 26, 64 + Math.sin(a) * 26, 4, 2, a, 0, 7); g.fill(); }
    });
  }
  /* shredded cabbage pile */
  function cabbageTex() {
    return canvasTex(128, 128, (g, w, h) => {
      g.fillStyle = '#c2d98e'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 150; i++) {
        const x = rnd(0, w), y = rnd(0, h), a = rnd(0, Math.PI);
        g.strokeStyle = Math.random() < 0.35 ? '#f6fae4' : (Math.random() < 0.5 ? '#9cc264' : '#dcecb4');
        g.lineWidth = rnd(1.4, 3.2); g.lineCap = 'round';
        g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * 10 + rnd(-4, 4), y + Math.sin(a) * 10 + rnd(-4, 4), x + Math.cos(a) * 20, y + Math.sin(a) * 20); g.stroke();
      }
    });
  }
  /* paper wrap pouch */
  function wrapTex() {
    return canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#f7edd6'; g.fillRect(0, 0, w, h);
      const gr = g.createLinearGradient(0, 0, w, h);
      gr.addColorStop(0, 'rgba(255,255,255,0.5)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(180,150,100,0.25)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      // red-orange band
      g.fillStyle = '#d9563a'; g.fillRect(0, 96, w, 16);
      g.fillStyle = '#f2a23a'; g.fillRect(0, 114, w, 5);
      // logo circle
      g.fillStyle = '#fffaef'; g.beginPath(); g.arc(128, 52, 40, 0, 7); g.fill();
      g.strokeStyle = '#d9563a'; g.lineWidth = 5; g.beginPath(); g.arc(128, 52, 40, 0, 7); g.stroke();
      g.fillStyle = '#7a3416'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '900 34px ' + KFONT; g.fillText('골목', 128, 48);
      g.font = '800 13px ' + KFONT; g.fillText('TOAST', 128, 74);
      // bottom lines
      g.fillStyle = '#7a3416'; g.font = '800 26px ' + KFONT; g.fillText('철판 토스트', 128, 170);
      g.fillStyle = '#a37a52'; g.font = '700 15px ' + KFONT; g.fillText('HOT · FRESH · MADE BY 강석', 128, 208);
      g.strokeStyle = 'rgba(160,120,70,0.4)'; g.lineWidth = 2;
      for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(rnd(0, w), rnd(130, 240)); g.lineTo(rnd(0, w), rnd(130, 240)); g.stroke(); }
    });
  }

  /* menu board illustration (1024 x 400) */
  function drawToastPic(g, cx, cy, s, layers, name, price) {
    g.save(); g.translate(cx, cy); g.scale(s, s);
    // shadow
    g.fillStyle = 'rgba(90,60,30,0.18)'; g.beginPath(); g.ellipse(0, 74, 74, 12, 0, 0, 7); g.fill();
    function bread(y, top) {
      const gr = g.createLinearGradient(0, y - 28, 0, y + 22);
      gr.addColorStop(0, top ? '#d99a4e' : '#c98a44'); gr.addColorStop(1, top ? '#b87632' : '#a8682a');
      g.fillStyle = gr; g.beginPath();
      const x = -68, ww = 136, hh = 38, r = 14;
      g.moveTo(x + r, y - hh / 2); g.lineTo(x + ww - r, y - hh / 2); g.quadraticCurveTo(x + ww, y - hh / 2, x + ww, y - hh / 2 + r);
      g.lineTo(x + ww, y + hh / 2 - r); g.quadraticCurveTo(x + ww, y + hh / 2, x + ww - r, y + hh / 2);
      g.lineTo(x + r, y + hh / 2); g.quadraticCurveTo(x, y + hh / 2, x, y + hh / 2 - r);
      g.lineTo(x, y - hh / 2 + r); g.quadraticCurveTo(x, y - hh / 2, x + r, y - hh / 2); g.closePath(); g.fill();
      const fg = g.createLinearGradient(0, y - 20, 0, y + 12);
      fg.addColorStop(0, '#fbe6bc'); fg.addColorStop(1, '#f1cf92');
      g.fillStyle = fg; g.beginPath();
      const ix = -60, iw = 120, ih = 26, ir = 10, iy = y - 3;
      g.moveTo(ix + ir, iy - ih / 2); g.lineTo(ix + iw - ir, iy - ih / 2); g.quadraticCurveTo(ix + iw, iy - ih / 2, ix + iw, iy - ih / 2 + ir);
      g.lineTo(ix + iw, iy + ih / 2 - ir); g.quadraticCurveTo(ix + iw, iy + ih / 2, ix + iw - ir, iy + ih / 2);
      g.lineTo(ix + ir, iy + ih / 2); g.quadraticCurveTo(ix, iy + ih / 2, ix, iy + ih / 2 - ir);
      g.lineTo(ix, iy - ih / 2 + ir); g.quadraticCurveTo(ix, iy - ih / 2, ix + ir, iy - ih / 2); g.closePath(); g.fill();
    }
    // fillings
    let y = -14;
    if (layers.indexOf('cabbage') >= 0) { g.fillStyle = '#8cc152'; g.beginPath(); for (let i = 0; i <= 12; i++) { const x = -64 + i * 10.6; g.lineTo(x, y - 4 + Math.sin(i * 1.9) * 5 + (i % 2) * 3); } for (let i = 12; i >= 0; i--) { const x = -64 + i * 10.6; g.lineTo(x, y + 9 + Math.cos(i * 1.6) * 3); } g.closePath(); g.fill(); y += 6; }
    if (layers.indexOf('pickle') >= 0) { for (let i = 0; i < 5; i++) { g.fillStyle = '#7fa53a'; g.beginPath(); g.arc(-46 + i * 23, y + 2 + (i % 2) * 2, 10, 0, 7); g.fill(); g.fillStyle = '#b9d26a'; g.beginPath(); g.arc(-46 + i * 23, y + 2 + (i % 2) * 2, 6, 0, 7); g.fill(); } y += 6; }
    if (layers.indexOf('egg') >= 0) { g.fillStyle = '#ffd24a'; g.beginPath(); g.roundRect ? g.roundRect(-62, y - 6, 124, 16, 6) : g.rect(-62, y - 6, 124, 16); g.fill(); g.fillStyle = '#ffb81f'; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(-48 + i * 12, y + 2, 2.4, 0, 7); g.fill(); } y += 8; }
    if (layers.indexOf('ham') >= 0) { g.fillStyle = '#ef8f92'; g.beginPath(); g.roundRect ? g.roundRect(-64, y - 5, 128, 13, 5) : g.rect(-64, y - 5, 128, 13); g.fill(); y += 6; }
    if (layers.indexOf('ham2') >= 0) { g.fillStyle = '#e87f85'; g.beginPath(); g.roundRect ? g.roundRect(-62, y - 5, 124, 11, 4) : g.rect(-62, y - 5, 124, 11); g.fill(); y += 5; }
    if (layers.indexOf('cheese') >= 0) { g.fillStyle = '#f8c545'; for (let k = 0; k < (layers.indexOf('cheese2') >= 0 ? 2 : 1); k++) { g.beginPath(); g.moveTo(-66, y - 4 + k * 4); g.lineTo(58, y - 4 + k * 4); g.lineTo(66, y + 4 + k * 4); g.lineTo(-58, y + 4 + k * 4); g.closePath(); g.fill(); } y += 7; }
    if (layers.indexOf('sauce') >= 0) { g.strokeStyle = '#f08a2e'; g.lineWidth = 4.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(-52, y + 1); for (let i = 1; i <= 7; i++) g.lineTo(-52 + i * 15, y + 1 + (i % 2 ? -4 : 4)); g.stroke(); }
    bread(30, false); bread(-30, true);
    g.restore();
    // name & price
    g.textAlign = 'center'; g.fillStyle = '#4e2c10';
    g.font = '900 32px ' + KFONT;
    g.fillText(name, cx, cy + 112);
    g.fillStyle = '#b45309'; g.font = '900 27px ' + KFONT;
    g.fillText(price, cx, cy + 146);
  }
  function menuBoardTex() {
    return canvasTex(1024, 400, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#f6ebd3'); gr.addColorStop(1, '#ead7b2');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(150,110,60,0.05)'; g.beginPath(); g.ellipse(rnd(0, w), rnd(0, h), rnd(20, 90), rnd(8, 30), rnd(0, 3), 0, 7); g.fill(); }
      g.strokeStyle = '#9a6a36'; g.lineWidth = 8; g.strokeRect(14, 14, w - 28, h - 28);
      g.strokeStyle = 'rgba(154,106,54,0.4)'; g.lineWidth = 2; g.strokeRect(26, 26, w - 52, h - 52);
      drawToastPic(g, 132, 150, 1.0, ['egg', 'ham', 'cheese', 'sauce'], '햄치즈 토스트', '₩3,500');
      drawToastPic(g, 386, 150, 1.0, ['cabbage', 'pickle', 'egg', 'ham', 'cheese', 'sauce'], '햄스페셜 토스트', '₩4,500');
      drawToastPic(g, 640, 150, 1.0, ['cabbage', 'pickle', 'egg', 'ham', 'ham2', 'cheese', 'sauce'], '베이컨 베스트', '₩5,500');
      drawToastPic(g, 893, 150, 1.0, ['egg', 'ham', 'cheese', 'cheese2', 'sauce'], '더블 치즈 토스트', '₩5,000');
      g.textAlign = 'center'; g.fillStyle = '#8a6a42'; g.font = '800 20px ' + KFONT;
      g.fillText('골목 철판 토스트  ·  HANDMADE STREET TOAST  ·  MADE BY 강석', w / 2, 374);
    });
  }

  function skyTex() {
    return canvasTex(1024, 512, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#7fbde8'); gr.addColorStop(0.45, '#bfe2f3'); gr.addColorStop(0.78, '#ffeccb'); gr.addColorStop(1, '#ffe1ae');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      // soft clouds
      for (let i = 0; i < 9; i++) {
        const cx = rnd(0, w), cy = rnd(40, 230), r = rnd(40, 100);
        for (let k = 0; k < 5; k++) {
          const rg = g.createRadialGradient(cx + (k - 2) * r * 0.5, cy + rnd(-8, 8), 2, cx + (k - 2) * r * 0.5, cy, r * 0.7);
          rg.addColorStop(0, 'rgba(255,255,255,0.55)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
          g.fillStyle = rg; g.beginPath(); g.arc(cx + (k - 2) * r * 0.5, cy, r * 0.7, 0, 7); g.fill();
        }
      }
      const sg = g.createRadialGradient(w * 0.72, 120, 10, w * 0.72, 120, 260);
      sg.addColorStop(0, 'rgba(255,244,210,0.85)'); sg.addColorStop(1, 'rgba(255,244,210,0)');
      g.fillStyle = sg; g.fillRect(0, 0, w, h);
    });
  }

  /* sunny Korean neighborhood building facade */
  function facadeTex(kind, w, h) {
    return canvasTex(512, 512, (g, W, H) => {
      let baseA = '#f0e2c6', baseB = '#e0cba6', winCol = '#9dc4da', frame = '#f8f1e2', awning = null, sign = '', signBg = '#c85a3a';
      if (kind === 'cream') { baseA = '#f3e7cf'; baseB = '#e3d1b0'; }
      else if (kind === 'brick') { baseA = '#dcae86'; baseB = '#c8946a'; awning = '#c84c32'; sign = '골목 분식'; }
      else if (kind === 'mint') { baseA = '#c4e4d6'; baseB = '#a7d0c0'; awning = '#3f9b7c'; sign = '행복 미용실'; }
      else if (kind === 'blue') { baseA = '#cfe0ee'; baseB = '#b3c9dc'; awning = '#3f6ea6'; sign = '동네 문구'; }
      const gr = g.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, baseA); gr.addColorStop(1, baseB);
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      // floor bands
      g.fillStyle = 'rgba(90,60,30,0.10)';
      g.fillRect(0, H * 0.5 - 4, W, 8);
      // windows rows
      const rows = 3, cols = 4;
      for (let r = 0; r < rows; r++) {
        if (r === rows - 1) continue; // ground floor is shopfront
        for (let c = 0; c < cols; c++) {
          const wx = 30 + c * (W - 60) / cols + 12, wy = 34 + r * 100, ww = (W - 60) / cols - 24, wh = 62;
          g.fillStyle = frame; g.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);
          const wg = g.createLinearGradient(wx, wy, wx + ww, wy + wh);
          wg.addColorStop(0, '#bfe0f1'); wg.addColorStop(1, winCol);
          g.fillStyle = wg; g.fillRect(wx, wy, ww, wh);
          g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.moveTo(wx + 6, wy + wh); g.lineTo(wx + 30, wy); g.lineTo(wx + 48, wy); g.lineTo(wx + 24, wy + wh); g.fill();
          g.fillStyle = frame; g.fillRect(wx + ww / 2 - 2, wy, 4, wh); g.fillRect(wx, wy + wh / 2 - 2, ww, 4);
          // flower box
          if (r === 1 && c % 2 === 0) { g.fillStyle = '#6fae4f'; g.fillRect(wx + 6, wy + wh + 2, ww - 12, 8); g.fillStyle = '#f08a9a'; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(wx + 16 + k * (ww - 30) / 3, wy + wh + 2, 3.5, 0, 7); g.fill(); } }
        }
      }
      // ground shopfront
      const gy = H * 0.58;
      g.fillStyle = '#4a3a2c'; g.fillRect(0, gy, W, H - gy);
      // glass
      const gg = g.createLinearGradient(0, gy + 40, 0, H);
      gg.addColorStop(0, '#cfe6ee'); gg.addColorStop(1, '#8fb7c4');
      g.fillStyle = gg; g.fillRect(20, gy + 58, W - 40, H - gy - 84);
      // mullions
      g.fillStyle = '#f2eadc';
      for (let i = 1; i < 4; i++) g.fillRect(20 + i * (W - 40) / 4 - 3, gy + 58, 6, H - gy - 84);
      g.fillRect(20, gy + 58, W - 40, 6);
      // interior silhouettes
      g.fillStyle = 'rgba(60,80,90,0.35)'; g.fillRect(60, H - 80, 70, 26); g.fillRect(330, H - 92, 90, 38);
      // awning
      if (awning) {
        const ah = 46; g.fillStyle = awning;
        g.beginPath(); g.moveTo(0, gy); g.lineTo(W, gy); g.lineTo(W - 10, gy + ah); g.lineTo(10, gy + ah); g.closePath(); g.fill();
        g.fillStyle = 'rgba(255,240,220,0.9)';
        for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(i * W / 8 + 6, gy); g.lineTo(i * W / 8 + W / 16 + 2, gy); g.lineTo(i * W / 8 + W / 16 - 4, gy + ah); g.lineTo(i * W / 8 - 4, gy + ah); g.closePath(); g.fill(); }
        g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(10, gy + ah, W - 20, 6);
      }
      // sign
      g.fillStyle = footSignBg(signBg); g.fillRect(30, gy - 40, 250, 38);
      g.fillStyle = '#fff6e2'; g.font = '900 26px ' + KFONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(sign, 155, gy - 20);
      // roof edge
      g.fillStyle = 'rgba(80,50,30,0.25)'; g.fillRect(0, 0, W, 10);
    });
    function footSignBg(c) { return c; }
  }
  function groundTex() {
    return canvasTex(512, 512, (g, w, h) => {
      g.fillStyle = '#d6cab6'; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(120,100,80,0.25)'; g.lineWidth = 3;
      for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 64); g.lineTo(w, i * 64); g.stroke(); }
      for (let i = 0; i < 60; i++) { g.fillStyle = 'rgba(110,90,70,0.08)'; g.fillRect(rnd(0, w), rnd(0, h), rnd(2, 6), rnd(2, 6)); }
    }, { repeat: [6, 4] });
  }
  function roadTex() {
    return canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#666a70'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 400; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.10)'; g.fillRect(rnd(0, w), rnd(0, h), 2, 2); }
    }, { repeat: [6, 4] });
  }
  function awningTex() {
    return canvasTex(256, 64, (g, w, h) => {
      for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#f6e6cc' : '#d2573a'; g.fillRect(i * 32, 0, 32, h); }
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,0.25)'); gr.addColorStop(1, 'rgba(0,0,0,0.18)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    }, { repeat: [3, 1] });
  }
  function aframeTex() {
    return canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#3a2a1c'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#c99457'; g.lineWidth = 10; g.strokeRect(8, 8, w - 16, h - 16);
      g.fillStyle = '#ffe2ad'; g.textAlign = 'center'; g.font = '900 48px ' + KFONT;
      g.fillText('골목', w / 2, 96); g.fillText('토스트', w / 2, 152);
      g.fillStyle = '#ffb347'; g.font = '800 26px ' + KFONT; g.fillText('치이익~ HOT', w / 2, 204);
    });
  }
  function steamTex() {
    return canvasTex(128, 128, (g, w, h) => {
      const rg = g.createRadialGradient(64, 64, 2, 64, 64, 62);
      rg.addColorStop(0, 'rgba(255,255,255,0.85)'); rg.addColorStop(0.45, 'rgba(255,250,240,0.35)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = rg; g.fillRect(0, 0, w, h);
    });
  }

  /* ============================================================
     THREE.JS SCENE — 골목 철판 토스트 가게
     ============================================================ */
  let renderer, scene, camera, canvas;
  const _v3 = new THREE.Vector3();
  const RAIN = (function(){ let s = 12345; return function(){ s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; })();
  const srnd = (a, b) => a + RAIN() * (b - a);

  const TOP_Y = 1.0;
  const TILT = 0, GRID_PIV_Z = 0.50;   // v2/v3: flat-top teppan — no forward tilt (yOn(z) === TOP_Y everywhere)
  const yOn = z => TOP_Y - (z - GRID_PIV_Z) * Math.tan(TILT);
  /* v3: strictly separated horizontal planes (no coplanar tops → zero Z-fighting) */
  const COUNTER_TOP_Y = 0.970;         // stainless rail counter top (below board)
  const RAIL_FRAME_TOP = 0.982;        // inset ingredient tray frame (+0.012 over counter)
  const PAN_BASE_Y = 0.984;            // ingredient pan group origin (+0.002 over frame)
  const BOARD_BOTTOM_Y = COUNTER_TOP_Y; // wooden board sits solidly on the counter
  const BOARD_TOP_Y = 1.018;           // wooden board top (thick visible board)
  const BOARD = { x: 1.14, y: BOARD_TOP_Y, z: -0.74 };
  const BOARD_LAYER_GAP = 0.002;       // first toast layer clearance above wood
  const LAYER_GAP = 0.003;             // clearance between every assembled layer
  const CONTACT_SHADOW_Y = TOP_Y + 0.001;
  const BUTTER_BASE_Y = TOP_Y + 0.003; // butter puddles +0.003 / +0.005 / +0.007
  const BUTTER_STEP_Y = 0.002;
  const ITEM_BASE_Y = TOP_Y + 0.010;   // bread / ham / cheese / egg ring bottom
  const EGG_FILL_OFFSET = 0.003;       // egg fill bottom sits above ring base
  const SLOT = {
    breadA: [-1.26, 0.40], breadB: [-0.86, 0.42], egg: [-0.30, 0.42],
    ham1: [0.16, 0.24], ham2: [0.16, 0.62], cheese1: [0.56, 0.24], cheese2: [0.56, 0.62],
  };
  const PAN = { cabbage: [1.12, 0.42], pickle: [1.12, -0.06], ham: [1.60, -0.06], cheese: [1.60, 0.42], bread: [2.08, -0.06], bread2: [2.08, 0.42] };
  const WINDOW = { x0: -0.15, x1: 3.50, y0: 1.25, y1: 2.62 };
  const CUST_BASE = { x: 1.06, y: 0.74, z: -2.02 };
  const CUST_SCALE = 1.45;

  const V = {
    items: [], butters: [], steams: [], layers: [], toastGroup: null, halves: [], wrapUid: null,
    wrap: null, wrapLayer: null, customers: [], cust: null, custPhase: 'idle', custT: 0,
    guideT: 0, hairRnd: 1, timers: [], flips: [], shakes: [], flyers: [], pans: {}, heldTop: null,
    panMats: {}, tex: {}, plate: null, board: null, customerHit: null,
  };

  function M(color, o) {
    o = o || {};
    const p = { color: color };
    if (o.map) p.map = o.map;
    if (o.emissive != null) { p.emissive = new THREE.Color(o.emissive); p.emissiveIntensity = o.ei == null ? 1 : o.ei; }
    if (o.transparent) { p.transparent = true; p.opacity = o.opacity == null ? 1 : o.opacity; if (o.depthWrite === false) p.depthWrite = false; }
    if (o.side) p.side = o.side;
    if (o.polygonOffset) { p.polygonOffset = true; p.polygonOffsetFactor = o.polygonOffsetFactor == null ? -1 : o.polygonOffsetFactor; p.polygonOffsetUnits = o.polygonOffsetUnits == null ? -1 : o.polygonOffsetUnits; }
    return new THREE.MeshLambertMaterial(p);
  }
  function MP(color, o) {
    o = o || {};
    const p = { color: color, specular: new THREE.Color(o.specular == null ? 0x9aa4ac : o.specular), shininess: o.shin == null ? 48 : o.shin };
    if (o.map) p.map = o.map;
    if (o.emissive != null) { p.emissive = new THREE.Color(o.emissive); p.emissiveIntensity = o.ei == null ? 0.5 : o.ei; }
    if (o.transparent) { p.transparent = true; p.opacity = o.opacity == null ? 1 : o.opacity; if (o.depthWrite === false) p.depthWrite = false; }
    if (o.side) p.side = o.side;
    if (o.polygonOffset) { p.polygonOffset = true; p.polygonOffsetFactor = o.polygonOffsetFactor == null ? -1 : o.polygonOffsetFactor; p.polygonOffsetUnits = o.polygonOffsetUnits == null ? -1 : o.polygonOffsetUnits; }
    return new THREE.MeshPhongMaterial(p);
  }
  function MB(color, o) {
    o = o || {};
    const p = { color: color };
    if (o.map) p.map = o.map;
    if (o.transparent) { p.transparent = true; p.opacity = o.opacity == null ? 1 : o.opacity; if (o.depthWrite === false) p.depthWrite = false; }
    if (o.side) p.side = o.side;
    if (o.opacity != null && !o.transparent) { p.transparent = true; p.opacity = o.opacity; }
    if (o.polygonOffset) { p.polygonOffset = true; p.polygonOffsetFactor = o.polygonOffsetFactor == null ? -1 : o.polygonOffsetFactor; p.polygonOffsetUnits = o.polygonOffsetUnits == null ? -1 : o.polygonOffsetUnits; }
    return new THREE.MeshBasicMaterial(p);
  }
  function box(w, h, d, m, x, y, z, parent, cast, recv) {
    const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    me.position.set(x, y, z);
    if (cast) me.castShadow = true;
    if (recv) me.receiveShadow = true;
    (parent || scene).add(me);
    return me;
  }
  function cyl(rt, rb, h, m, x, y, z, parent, seg, open) {
    const me = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 18, 1, !!open), m);
    me.position.set(x, y, z);
    (parent || scene).add(me);
    return me;
  }
  function sph(r, m, x, y, z, parent, wseg, hseg) {
    const me = new THREE.Mesh(new THREE.SphereGeometry(r, wseg || 18, hseg || 14), m);
    me.position.set(x, y, z);
    (parent || scene).add(me);
    return me;
  }
  function pln(w, h, m, x, y, z, rx, ry, rz, parent) {
    const me = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    me.position.set(x, y, z);
    me.rotation.set(rx || 0, ry || 0, rz || 0);
    (parent || scene).add(me);
    return me;
  }
  function bar(a, b, r, m, parent, seg) {
    const va = new THREE.Vector3(a[0], a[1], a[2]), vb = new THREE.Vector3(b[0], b[1], b[2]);
    const len = va.distanceTo(vb);
    const me = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.92, len, seg || 10), m);
    me.position.copy(va).add(vb).multiplyScalar(0.5);
    me.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize());
    (parent || scene).add(me);
    return me;
  }
  function addHit(name, w, h, d, x, y, z, parent) {
    const m = box(w, h, d, MB(0xffffff, { transparent: true, opacity: 0, depthWrite: false }), x, y, z, parent || scene);
    m.userData.target = name; m.castShadow = false; m.receiveShadow = false;
    m.renderOrder = -5;
    return m;
  }

  function setCameraView() {
    if (!camera) return;
    const asp = window.innerWidth / Math.max(1, window.innerHeight);
    camera.aspect = asp;
    const baseFov = G.view === 'overview' ? 46 : 42;
    camera.fov = asp > 2.2 ? baseFov + 4 : baseFov;   // very wide phones: slightly wider vertical fov
    camera.updateProjectionMatrix();
  }

  let glLostAt = 0, glContextLost = false, glLostCount = 0, glRenderErrCount = 0, glFail = false, glTexReuploaded = 0, glLoseExt = null;
  const glLossTimes = [];
  function webglAvailable() {
    if (!window.WebGLRenderingContext && !window.WebGL2RenderingContext) return false;
    try {
      const probe = document.createElement('canvas');
      const ctx = probe.getContext('webgl2') || probe.getContext('webgl') || probe.getContext('experimental-webgl');
      return !!ctx;
    } catch (e) { return false; }
  }
  function reuploadAllTextures() {
    const seen = new Set();
    function markTex(t) { if (!t || seen.has(t)) return; try { t.needsUpdate = true; } catch (e) { } seen.add(t); }
    function markMat(m) {
      if (!m) return;
      if (Array.isArray(m)) { m.forEach(markMat); return; }
      ['map', 'alphaMap', 'emissiveMap', 'specularMap', 'bumpMap', 'normalMap', 'roughnessMap', 'metalnessMap'].forEach(function (k) { markTex(m[k]); });
    }
    try { if (scene) scene.traverse(function (o) { if (o.material) markMat(o.material); }); } catch (e) { }
    try { if (V.tex) Object.keys(V.tex).forEach(function (k) { markTex(V.tex[k]); }); } catch (e) { }
    try { if (V.panMats) Object.keys(V.panMats).forEach(function (k) { markMat(V.panMats[k]); }); } catch (e) { }
    try { if (V.sauce && V.sauce.tex) markTex(V.sauce.tex); } catch (e) { }
    try { if (SHADOW_MAT) markMat(SHADOW_MAT); } catch (e) { }
    glTexReuploaded = seen.size;
    return seen.size;
  }

  function buildWorld() {
    canvas = $('scene');
    glContextLost = false; glFail = false; glRenderErrCount = 0; glLostAt = 0;
    if (!webglAvailable()) { glFail = true; renderer = null; return false; }
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' });
    } catch (err) { glFail = true; renderer = null; return false; }
    // cache the extension BEFORE any loss — getExtension() returns null once the context is lost
    try { glLoseExt = renderer.getContext().getExtension('WEBGL_lose_context') || null; } catch (e0) { glLoseExt = null; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.90;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.localClippingEnabled = true;

    canvas.addEventListener('webglcontextlost', function (e) {
      e.preventDefault();
      glContextLost = true; glLostCount++;
      const nowL = Date.now();
      try { save(); } catch (e2) { }   // synchronous snapshot: cash/combo/upgrades + current order & cooking state
      try { showToast('화면 연결이 잠깐 끊겼어요 — 조리 상태는 저장했고 자동 복구 중이에요', 2200); } catch (e2) { }
      glLostAt = nowL;
      // flapping detection: 3 losses within 2.5s → skip restore hammering, go straight to one guarded reload to a fresh context
      glLossTimes.push(nowL);
      while (glLossTimes.length && nowL - glLossTimes[0] > 2500) glLossTimes.shift();
      if (glLossTimes.length >= 3) {
        setTimeout(function () { glTryRecoverReload(); }, 250);
        return;
      }
      // 1) in-place recovery: ask the browser/extension to restore the same context
      setTimeout(function () {
        try {
          if (!renderer) return;
          const ctx = renderer.getContext();
          if (ctx && ctx.isContextLost && ctx.isContextLost()) {
            if (glLoseExt && glLoseExt.restoreContext) glLoseExt.restoreContext();
          }
        } catch (e3) { }
      }, 350);
      // 2) only if still lost after ~1.6s: one guarded reload (8s guard), then resume from the saved snapshot
      setTimeout(function () {
        try {
          if (!renderer) return;
          const ctx = renderer.getContext();
          if (ctx && ctx.isContextLost && ctx.isContextLost()) glTryRecoverReload();
        } catch (e3) { }
      }, 1650);
    }, false);
    canvas.addEventListener('webglcontextrestored', function () {
      glContextLost = false; glRenderErrCount = 0;
      try {
        // Three r149 rebuilds its GL state here; force every CanvasTexture / dynamic texture back up
        reuploadAllTextures();
        if (renderer && renderer.shadowMap) renderer.shadowMap.needsUpdate = true;
        // draw on the next animation frame (avoid a heavy upload spike inside the restore event itself)
        requestAnimationFrame(function () { try { if (renderer && scene && camera && !glContextLost) renderer.render(scene, camera); } catch (e) { } });
        save();
        try { sessionStorage.removeItem('toast_shop_gl_reload'); } catch (e4) { }
        showToast('화면이 복구됐어요! 조리하던 그대로 이어가세요', 1800);
      } catch (e2) {
        glTryRecoverReload();
      }
    }, false);

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1c1510);
    scene.fog = new THREE.Fog(0xffe8c8, 16, 34);

    camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 60);
    camera.position.set(CAM.cook.pos.x, CAM.cook.pos.y, CAM.cook.pos.z);
    camera.lookAt(CAM.cook.look);

    /* lights */
    const hemi = new THREE.HemisphereLight(0xfff1dc, 0x6e5a46, 0.38);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff0d2, 0.84);
    sun.position.set(3.4, 4.6, -5.2);
    sun.target.position.set(0.3, 1.0, -0.1);
    scene.add(sun); scene.add(sun.target);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -4.2; sun.shadow.camera.right = 4.2; sun.shadow.camera.top = 3.6; sun.shadow.camera.bottom = -3.2;
    sun.shadow.camera.near = 0.5; sun.shadow.camera.far = 18; sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.015;
    const fill = new THREE.DirectionalLight(0xffe4c4, 0.24);
    fill.position.set(1.8, 2.6, 4.0);
    scene.add(fill);
    V.sun = sun;

    buildInterior();
    buildWallDecor();
    buildWindowUnit();
    buildGriddle();
    buildRail();
    buildBoardArea();
    buildStreet();
    buildLamps();
    buildCustomers();
    buildSteamPool();

    setCameraView();
    return true;
  }

  function glTryRecoverReload() {
    try {
      const k = 'toast_shop_gl_reload';
      const last = +(sessionStorage.getItem(k) || 0);
      const now = Date.now();
      if (now - last < 8000) {
        try { showToast('화면 복구에 실패했어요. 잠시 후 다시 열어 주세요', 2200); } catch (e0) { }
        return false;
      }
      try { save(); } catch (e1) { }
      sessionStorage.setItem(k, String(now));
      sessionStorage.setItem('toast_shop_gl_resume', '1');
      location.reload();
      return true;
    } catch (e) { return false; }
  }

  /* ---------------- room shell ---------------- */
  function buildInterior() {
    const t = V.tex;
    t.checkerWall = checkerTex(4, 4, [12, 5]);
    t.checkerCounter = checkerTex(4, 4, [5, 1.1]);
    t.woodWall = woodWallTex(); t.woodWall.repeat.set(1.25, 1);
    t.woodWallTop = woodWallTex(); t.woodWallTop.repeat.set(1.3, 0.32);
    t.steelBright = steelTex([1, 1], true);
    t.steelDark = steelTex([1, 1], false);
    t.steelTop = steelTex([2, 1], true);
    t.griddle = griddleTex();
    t.crumb = breadCrumbTex(); t.egg = eggTex(); t.ham = hamTex(); t.pickle = pickleTex();
    t.cabbage = cabbageTex(); t.wrap = wrapTex(); t.menu = menuBoardTex(); t.sky = skyTex();
    t.ground = groundTex(); t.road = roadTex(); t.awning = awningTex(); t.aframe = aframeTex(); t.steam = steamTex();

    // back wall (checkered tile) z = -1.6 — real hole for the serving window!
    const ckA = checkerTex(4, 4, [5.45, 2.0]);
    pln(3.15, 1.25, M(0xf4ece0, { map: ckA }), -1.725, 0.625, -1.6, 0, 0, 0);
    const ckB = checkerTex(4, 4, [6.4, 2.0]);
    pln(3.71, 1.25, M(0xf4ece0, { map: ckB }), 1.705, 0.625, -1.6, 0, 0, 0);
    // wood wall left panel
    pln(3.15, 1.80, M(0xffffff, { map: t.woodWall }), -1.725, 2.15, -1.582, 0, 0, 0);
    // wood strip above window
    pln(3.71, 0.43, M(0xffffff, { map: t.woodWallTop }), 1.705, 2.835, -1.582, 0, 0, 0);
    // wood corner post between wall & window (left of opening)
    box(0.10, 1.80, 0.10, M(0x8a5a2e), -0.15, 2.15, -1.56, null, true, false);
    // baseboard shadow strip along checkered wall
    // ceiling (hidden in ⛶ overview: the camera sits above it and looking through its back face rendered the room black)
    V.ceiling = pln(7.2, 5.2, M(0x4a392b), 0.1, 3.05, 0.75, Math.PI / 2, 0, 0);
    // side walls
    pln(5.2, 3.06, M(0x93785a), -3.3, 1.53, 0.75, 0, Math.PI / 2, 0);
    pln(5.2, 3.06, M(0x8c7354), 3.56, 1.53, 0.75, 0, -Math.PI / 2, 0);
    // floor
    pln(7.2, 5.2, M(0x473628, { map: t.woodWall }), 0.1, 0.0, 0.75, -Math.PI / 2, 0, 0);
  }

  /* ---------------- menu board & hanging utensils ---------------- */
  function buildWallDecor() {
    const t = V.tex;
    // menu board wood frame
    const fx = -1.23, fy = 2.00, fw = 2.10, fh = 0.86;
    box(fw + 0.1, fh + 0.1, 0.05, M(0x5e381b), fx, fy, -1.552, null, false, false);
    box(fw + 0.04, fh + 0.04, 0.06, M(0x8a5b2e), fx, fy, -1.548, null, false, false);
    const boardFace = pln(fw, fh, M(0xffffff, { map: t.menu }), fx, fy, -1.512, 0, 0, 0);
    boardFace.receiveShadow = false;

    // utensil rail
    const railY = 1.505, railZ = -1.495;
    const barMesh = cyl(0.018, 0.018, 2.25, MP(0xbcc5cc, { shin: 80 }), -1.66, railY, railZ, null, 12);
    barMesh.rotation.z = Math.PI / 2;
    box(0.05, 0.09, 0.05, MP(0xb4bdc4, { shin: 70 }), -2.78, railY, railZ, null, false, false);
    box(0.05, 0.09, 0.05, MP(0xb4bdc4, { shin: 70 }), -0.54, railY, railZ, null, false, false);
    const mSteel = MP(0xb9c2c9, { shin: 80, specular: 0xffffff });
    const mSteelD = MP(0x5f686f, { shin: 50 });
    const mWood = M(0x5a3a20);
    function hook(x) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.008, 6, 12), mSteelD); h.position.set(x, railY - 0.045, railZ + 0.01); scene.add(h); }
    // mini pan
    let hx = -2.42; hook(hx);
    box(0.04, 0.26, 0.022, mSteelD, hx, railY - 0.17, railZ + 0.01, null, false, false);
    const panBody = cyl(0.135, 0.115, 0.042, mSteel, hx, railY - 0.40, railZ + 0.05, null, 24); panBody.rotation.x = Math.PI / 2;
    const panIn = cyl(0.118, 0.10, 0.01, MP(0x858e96, { shin: 30 }), hx, railY - 0.40, railZ + 0.074, null, 24); panIn.rotation.x = Math.PI / 2;
    // ladle
    hx = -1.93; hook(hx);
    box(0.032, 0.28, 0.02, mSteelD, hx, railY - 0.18, railZ + 0.01, null, false, false);
    const lad = sph(0.085, mSteel, hx, railY - 0.40, railZ + 0.06, null, 18, 12); lad.scale.set(1, 1.05, 0.6);
    // slotted spatula
    hx = -1.43; hook(hx);
    box(0.038, 0.24, 0.022, mWood, hx, railY - 0.16, railZ + 0.01, null, false, false);
    box(0.17, 0.21, 0.014, mSteel, hx, railY - 0.39, railZ + 0.02, null, false, false);
    for (let i = -1; i <= 1; i++) box(0.026, 0.13, 0.006, MB(0x2c2a28), hx + i * 0.048, railY - 0.39, railZ + 0.03);
  }

  /* ---------------- open serving window ---------------- */
  function buildWindowUnit() {
    const t = V.tex;
    const woodM = M(0x8f5d30), woodD = M(0x6e4420);
    const z = -1.58, cx = (WINDOW.x0 + WINDOW.x1) / 2, cw = WINDOW.x1 - WINDOW.x0;
    // frame beams around opening
    box(cw + 0.24, 0.09, 0.14, woodD, cx, WINDOW.y0 + 0.03, z, null, false, false);      // bottom
    box(cw + 0.24, 0.09, 0.14, woodD, cx, WINDOW.y1 - 0.035, z, null, false, false);     // top
    box(0.10, WINDOW.y1 - WINDOW.y0, 0.14, woodD, WINDOW.x0 - 0.03, (WINDOW.y0 + WINDOW.y1) / 2, z, null, false, false);  // left jamb
    box(0.10, WINDOW.y1 - WINDOW.y0, 0.14, woodD, WINDOW.x1 + 0.035, (WINDOW.y0 + WINDOW.y1) / 2, z, null, false, false); // right jamb
    // inner trim (lighter)
    box(cw, 0.035, 0.06, woodM, cx, WINDOW.y0 + 0.092, z + 0.05, null, false, false);
    box(cw, 0.035, 0.06, woodM, cx, WINDOW.y1 - 0.095, z + 0.05, null, false, false);
    // sill (wood)
    box(3.86, 0.065, 0.5, M(0xa9753f), 1.68, 1.215, -1.44, null, true, true);
    box(3.86, 0.02, 0.5, M(0xb9824a), 1.68, 1.255, -1.44, null, false, true);
    // checkered strip on front face of the sill/counter (as in mockup)
    pln(3.78, 0.30, M(0xf4ece0, { map: checkerTex(4, 4, [16, 1.6]) }), 1.68, 1.09, -1.185, 0, 0, 0);

    // open casement pane (hinged left, swung outward toward street)
    const pane = new THREE.Group();
    pane.position.set(WINDOW.x0 - 0.02, 1.95, -1.62);
    pane.rotation.y = 1.05;
    scene.add(pane);
    const pw = 1.10, ph = 1.22, pt = 0.055;
    const woodP = M(0x86562c);
    box(pw, pt, 0.045, woodP, pw / 2, ph / 2 - 0.02, 0, pane, false, false);
    box(pw, pt, 0.045, woodP, pw / 2, -ph / 2 + 0.02, 0, pane, false, false);
    box(pt, ph, 0.045, woodP, 0.03, 0, 0, pane, false, false);
    box(pt, ph, 0.045, woodP, pw - 0.03, 0, 0, pane, false, false);
    box(pt * 0.7, ph - 0.05, 0.035, woodP, pw * 0.52, 0, 0, pane, false, false);   // middle mullion
    box(pw - 0.1, ph - 0.09, 0.012, MP(0xbfe2f0, { transparent: true, opacity: 0.24, shin: 120, specular: 0xffffff, side: THREE.DoubleSide }), pw / 2, 0, 0, pane, false, false);
    box(0.025, 0.16, 0.05, MP(0xc9a15a, { shin: 60 }), pw - 0.085, 0, 0.04, pane, false, false);

    // tissue box on the sill (right side)
    const tb = new THREE.Group(); tb.position.set(2.82, 1.305, -1.42); scene.add(tb);
    box(0.24, 0.115, 0.14, M(0xb88248), 0, 0, 0, tb);
    box(0.245, 0.02, 0.145, M(0xcd975a), 0, 0.06, 0, tb);
    const tissue = box(0.12, 0.09, 0.02, M(0xfdfaf2), 0, 0.11, 0, tb); tissue.rotation.z = 0.18;
    const tissue2 = box(0.085, 0.08, 0.02, M(0xf6f1e6), 0.04, 0.105, 0.01, tb); tissue2.rotation.z = -0.35;
    // little terracotta plant on the sill left (peeking)
    cyl(0.055, 0.045, 0.09, M(0xc8714a), -0.04, 1.30, -1.4, null, 14);
    sph(0.08, M(0x6fae4f), -0.04, 1.39, -1.4, null, 12, 9).scale.set(1.1, 0.8, 1.1);
  }

  /* ---------------- griddle (teppan) ---------------- */
  function buildGriddle() {
    const t = V.tex;
    const steelM = MP(0x8d979f, { map: t.steelDark, shin: 60 });
    const GX = -0.44, GW = 2.48, GZ = 0.40, GD = 0.90;
    // cabinet — top (0.948) sits strictly below the flat plate's underside (0.955): no coplanar faces
    box(GW + 0.04, 0.948, GD + 0.04, steelM, GX, 0.474, GZ, null, false, false);
    // front face trims
    box(GW + 0.04, 0.050, 0.045, MP(0xa9b2b9, { map: t.steelBright, shin: 65 }), GX, 0.918, GZ + GD / 2 + 0.02, null, false, false);
    box(GW + 0.04, 0.035, 0.03, M(0x6f777d), GX, 0.30, GZ + GD / 2 + 0.012, null, false, false);
    // drawer handles
    cyl(0.014, 0.014, 0.52, MP(0xc4ccd2, { shin: 90 }), GX - 0.58, 0.62, GZ + GD / 2 + 0.035, null, 10).rotation.z = Math.PI / 2;
    cyl(0.014, 0.014, 0.52, MP(0xc4ccd2, { shin: 90 }), GX + 0.58, 0.62, GZ + GD / 2 + 0.035, null, 10).rotation.z = Math.PI / 2;
    // knobs
    const k1 = cyl(0.058, 0.058, 0.045, M(0x2c2c30), GX - 0.84, 0.76, GZ + GD / 2 + 0.03, null, 18); k1.rotation.x = Math.PI / 2;
    const k2 = cyl(0.058, 0.058, 0.045, M(0x2c2c30), GX + 0.24, 0.76, GZ + GD / 2 + 0.03, null, 18); k2.rotation.x = Math.PI / 2;
    box(0.012, 0.05, 0.012, M(0xfff0d0), GX - 0.84, 0.78, GZ + GD / 2 + 0.056);
    box(0.012, 0.05, 0.012, M(0xfff0d0), GX + 0.24, 0.78, GZ + GD / 2 + 0.056);

    // flat, horizontal cook surface (v2: TILT = 0 → plate top is exactly at y = TOP_Y = 1.0)
    const grd = new THREE.Group();
    grd.position.set(GX, TOP_Y, GRID_PIV_Z); grd.rotation.x = -TILT; scene.add(grd);
    V.griddleGroup = grd;
    const plate = box(GW, 0.045, GD, M(0xffffff, { map: t.griddle }), 0, -0.0225, GZ - GRID_PIV_Z, grd, false, true);
    V.plate = plate;
    // back splash & sides & front lip
    box(GW + 0.06, 0.12, 0.05, MP(0xb3bcc3, { map: t.steelBright, shin: 80 }), 0, 0.06, (GZ - GD / 2 - 0.045) - GRID_PIV_Z, grd, false, false);
    box(0.05, 0.085, GD + 0.02, MP(0xb3bcc3, { map: t.steelBright, shin: 80 }), -GW / 2 - 0.02, 0.015, GZ - GRID_PIV_Z, grd, false, false);
    box(0.05, 0.085, GD + 0.02, MP(0xb3bcc3, { map: t.steelBright, shin: 80 }), GW / 2 + 0.02, 0.015, GZ - GRID_PIV_Z, grd, false, false);
    box(GW, 0.038, 0.05, MP(0xa9b2b9, { map: t.steelBright, shin: 80 }), 0, -0.008, (GZ + GD / 2 + 0.015) - GRID_PIV_Z, grd, false, false);
    // little feet/wedges at the front corners for the tilted plate
    // left wooden prep counter (covers far-left corner) — separate top plane at 0.982
    box(1.14, 0.93, 1.1, M(0x8a5e34, { map: t.steelDark }), -2.28, 0.465, 0.50, null, false, true);
    box(1.18, 0.05, 1.14, M(0xc08a52, { map: woodTex('#c08a52', '#8a5a2c', [1, 1], false) }), -2.28, 0.957, 0.50, null, false, true);
    // hit box for the whole cook surface
    addHit('griddle', GW - 0.08, 0.32, GD - 0.04, GX, 1.06, GZ);
  }

  /* ---------------- bread slice mesh ---------------- */
  function makeBreadMesh(sz, thick, crumbMat, crustMat) {
    const geo = new THREE.BoxGeometry(sz, thick, sz);
    const m = new THREE.Mesh(geo, [crustMat, crustMat, crumbMat, crumbMat, crustMat, crustMat]);
    m.castShadow = true; m.receiveShadow = false;
    return m;
  }

  /* ---------------- right stainless rail with ingredient pans ---------------- */
  function buildRail() {
    const t = V.tex;
    V.panMats.crust = M(0xdba15a);
    V.panMats.crumb = M(0xf7e9cf, { map: t.crumb });
    V.panMats.cheese = M(0xf6b93a, { emissive: 0x4a3208, ei: 0.45 });
    V.panMats.ham = M(0xffffff, { map: t.ham });
    V.panMats.pickle = MP(0xffffff, { map: t.pickle, shin: 46, specular: 0xd8e8b0 });
    V.panMats.cabbage = M(0xdce8bc, { map: t.cabbage, emissive: 0x1a2410, ei: 0.25 });

    // counter top — top plane at COUNTER_TOP_Y (0.970), strictly below the wooden board top (1.018)
    const CX = 2.09, CW = 2.38;
    const topM = MP(0x8b959d, { map: t.steelTop, shin: 70 });
    box(CW, 0.05, 2.34, topM, CX, COUNTER_TOP_Y - 0.025, -0.15, null, false, true);
    // front face: checkered tiles + lower cabinet
    pln(CW, 0.40, M(0xf4ece0, { map: checkerTex(4, 4, [13, 2.2]) }), CX, 0.70, 1.02, 0, 0, 0);
    box(CW, 0.52, 0.04, M(0x555a61), CX, 0.25, 1.0, null, false, false);
    box(CW + 0.02, 0.04, 0.06, MP(0xa9b2b9, { map: t.steelBright, shin: 70 }), CX, 0.925, 1.02, null, false, false);
    // left side panel (faces the griddle)
    box(0.04, 0.9, 2.34, M(0x7f878e), 0.895, 0.48, -0.15, null, false, false);

    // inset rail frame around pans — top 0.982 (+0.012 over counter; clearly separate plane)
    box(1.46, 0.03, 1.10, MP(0x98a1a8, { map: t.steelDark, shin: 55 }), 1.60, RAIL_FRAME_TOP - 0.015, 0.18, null, false, true);

    // pans
    const mRim = MP(0xb4bec5, { shin: 95, specular: 0xffffff });
    const mBottom = MP(0x7e868d, { shin: 35 });
    function makePan(kind, cx, cz, target, build) {
      const g = new THREE.Group(); g.position.set(cx, PAN_BASE_Y, cz); scene.add(g);
      const hw = 0.22, iw = 0.19, ph = 0.065, rt = 0.03;
      box(hw * 2, ph, rt, mRim, 0, ph / 2, -hw + rt / 2, g, false, true);
      box(hw * 2, ph, rt, mRim, 0, ph / 2, hw - rt / 2, g, false, true);
      box(rt, ph, iw * 2, mRim, -hw + rt / 2, ph / 2, 0, g, false, true);
      box(rt, ph, iw * 2, mRim, hw - rt / 2, ph / 2, 0, g, false, true);
      // lining: bottom +0.005..+0.019 above pan base (distinct from rim bottom at +0.000)
      box(iw * 2, 0.014, iw * 2, mBottom, 0, 0.012, 0, g, false, true);
      box(0.035, 0.016, 0.06, mRim, -hw - 0.012, ph - 0.014, 0, g);
      box(0.035, 0.016, 0.06, mRim, hw + 0.012, ph - 0.014, 0, g);
      build(g);
      // geometry audit: actual content bounds + distinct tray levels
      const cb = new THREE.Box3();
      for (let ci = 7; ci < g.children.length; ci++) cb.union(new THREE.Box3().setFromObject(g.children[ci]));
      g.userData.panAudit = {
        kind: kind, baseY: +PAN_BASE_Y.toFixed(4), rimBottom: +PAN_BASE_Y.toFixed(4), rimTop: +(PAN_BASE_Y + ph).toFixed(4),
        liningBottom: +(PAN_BASE_Y + 0.005).toFixed(4), liningTop: +(PAN_BASE_Y + 0.019).toFixed(4),
        contentBottom: cb.isEmpty() ? null : +(cb.min.y + PAN_BASE_Y).toFixed(4), contentTop: cb.isEmpty() ? null : +(cb.max.y + PAN_BASE_Y).toFixed(4)
      };
      // slightly smaller than the 0.48 pan pitch so neighboring transparent hit boxes never overlap
      addHit(target, 0.42, 0.16, 0.42, 0, 0.085, 0, g);
      V.pans[kind] = g;
      return g;
    }
    // all pan contents start >= pan base +0.024 (>= lining top 0.019 + 2mm clearance)
    makePan('cabbage', PAN.cabbage[0], PAN.cabbage[1], 'pan:cabbage', g => {
      const m1 = sph(1, V.panMats.cabbage, 0, 0.066, 0, g, 20, 12); m1.scale.set(0.175, 0.045, 0.175); m1.receiveShadow = false;
      const m2 = sph(1, V.panMats.cabbage, 0.05, 0.079, -0.03, g, 16, 10); m2.scale.set(0.115, 0.036, 0.115); m2.rotation.y = 0.7;
      const m3 = sph(1, V.panMats.cabbage, -0.06, 0.074, 0.04, g, 16, 10); m3.scale.set(0.095, 0.033, 0.095); m3.rotation.y = 1.9;
    });
    makePan('pickle', PAN.pickle[0], PAN.pickle[1], 'pan:pickle', g => {
      const pts = [[-0.10, -0.07], [0.01, -0.095], [0.10, -0.04], [-0.065, 0.055], [0.045, 0.065], [0.115, 0.095], [-0.11, 0.10]];
      for (let i = 0; i < pts.length; i++) {
        const c = cyl(0.058, 0.058, 0.014, V.panMats.pickle, pts[i][0], 0.031 + (i % 3) * 0.015, pts[i][1], g, 18);
        c.rotation.y = srnd(0, 3);
      }
    });
    makePan('ham', PAN.ham[0], PAN.ham[1], 'pan:ham', g => {
      for (let i = 0; i < 3; i++) { const s = box(0.27, 0.014, 0.19, V.panMats.ham, srnd(-0.02, 0.02), 0.031 + i * 0.018, srnd(-0.01, 0.01), g, false, false); s.rotation.y = srnd(-0.16, 0.16) + i * 0.08; }
    });
    makePan('cheese', PAN.cheese[0], PAN.cheese[1], 'pan:cheese', g => {
      for (let i = 0; i < 4; i++) { const s = box(0.25, 0.016, 0.25, V.panMats.cheese, srnd(-0.012, 0.012), 0.032 + i * 0.020, srnd(-0.012, 0.012), g, false, false); s.rotation.y = srnd(-0.1, 0.1); }
    });
    makePan('bread', PAN.bread[0], PAN.bread[1], 'pan:bread', g => {
      for (let i = 0; i < 5; i++) {
        const s = makeBreadMesh(0.29, 0.034, V.panMats.crumb, V.panMats.crust);
        s.position.set(srnd(-0.012, 0.012), 0.045 + i * 0.037, srnd(-0.012, 0.012)); s.rotation.y = srnd(-0.09, 0.09);
        g.add(s);
      }
    });
    makePan('bread2', PAN.bread2[0], PAN.bread2[1], 'pan:bread', g => {
      for (let i = 0; i < 2; i++) {
        const s = makeBreadMesh(0.29, 0.034, V.panMats.crumb, V.panMats.crust);
        s.position.set(srnd(-0.02, 0.02), 0.045 + i * 0.037, srnd(-0.02, 0.02)); s.rotation.y = srnd(-0.2, 0.2);
        g.add(s);
      }
    });

    // sauce squeeze bottle behind the pans on the right (base +0.002 over counter)
    const bg = new THREE.Group(); bg.position.set(2.30, COUNTER_TOP_Y + 0.002, -0.58); scene.add(bg);
    cyl(0.062, 0.07, 0.19, MP(0xf0873a, { shin: 70, emissive: 0x5a2408, ei: 0.45 }), 0, 0.095, 0, bg, 20);
    cyl(0.03, 0.062, 0.055, MP(0xf0873a, { shin: 70 }), 0, 0.217, 0, bg, 20);
    cyl(0.045, 0.045, 0.028, MP(0xfff6e6, { shin: 60 }), 0, 0.255, 0, bg, 18);
    cyl(0.012, 0.026, 0.075, MP(0xfff6e6, { shin: 60 }), 0, 0.305, 0, bg, 16);
    cyl(0.0705, 0.072, 0.06, M(0xfff1d8), 0, 0.095, 0, bg, 20);
    box(0.072, 0.012, 0.012, M(0xd9563a), 0, 0.105, 0.004, bg).scale.set(1, 1, 9);
  }

  /* ---------------- assembly board + toast groups + wrap ---------------- */
  function buildBoardArea() {
    const t = V.tex;
    // v3 wooden serving board: thick two-tier board, bottom ON the counter (0.970), top 1.018.
    // Only ONE visible top face at 1.018; the wider lower skirt tops out at 0.990 (28mm below).
    const bdg = new THREE.Group(); scene.add(bdg);
    const woodM = M(0xc28d52, { map: woodTex('#c99558', '#8a5a2c', [1, 1], false) });
    const rimM = M(0xdba869);
    box(0.68, 0.020, 0.54, woodM, BOARD.x, BOARD_BOTTOM_Y + 0.010, BOARD.z, bdg, false, true);            // skirt 0.970..0.990
    box(0.62, 0.028, 0.48, rimM, BOARD.x, BOARD_TOP_Y - 0.014, BOARD.z, bdg, true, true);                   // top slab 0.990..1.018
    box(0.46, 0.014, 0.035, M(0x9a6a3a), BOARD.x + 0.02, 0.995, BOARD.z - 0.265, bdg, false, false);        // handle tab 0.988..1.002
    V.boardMesh = bdg;
    V.boardTopMesh = bdg.children[1];
    addHit('board', 0.72, 0.28, 0.6, BOARD.x, BOARD.y + 0.09, BOARD.z);

    V.toastGroup = new THREE.Group();
    V.toastGroup.position.set(BOARD.x, BOARD_TOP_Y + BOARD_LAYER_GAP, BOARD.z);
    scene.add(V.toastGroup);

    // paper wrap pouch (created once, hidden until wrap step)
    V.wrap = new THREE.Group();
    V.wrap.position.set(BOARD.x, BOARD_TOP_Y + BOARD_LAYER_GAP, BOARD.z);
    V.wrap.visible = false;
    scene.add(V.wrap);
    const paperM = M(0xffffff, { map: t.wrap });
    const paperBack = M(0xf0e2c6);
    // front & back panels (tapered pouch: front lower than back)
    const front = box(0.44, 0.30, 0.016, paperM, 0, 0.16, 0.105, V.wrap, true, false); front.rotation.x = -0.10;
    const back = box(0.44, 0.34, 0.016, paperM, 0, 0.185, -0.095, V.wrap, true, false); back.rotation.x = 0.08;
    const bottom = box(0.44, 0.016, 0.2, paperBack, 0, 0.008, 0.005, V.wrap);
    const sideL = box(0.016, 0.3, 0.19, paperBack, -0.22, 0.16, 0.005, V.wrap); sideL.rotation.z = 0.06;
    const sideR = box(0.016, 0.3, 0.19, paperBack, 0.22, 0.16, 0.005, V.wrap); sideR.rotation.z = -0.06;
    // folded top corners (zigzag)
    const foldL = box(0.11, 0.12, 0.014, paperM, -0.15, 0.345, -0.085, V.wrap); foldL.rotation.z = 0.28; foldL.rotation.x = 0.08;
    const foldR = box(0.11, 0.12, 0.014, paperM, 0.15, 0.345, -0.085, V.wrap); foldR.rotation.z = -0.28; foldR.rotation.x = 0.08;
    // toast sticking out of the top
    const stick = box(0.31, 0.13, 0.05, [V.panMats.crust, V.panMats.crust, V.panMats.crumb, V.panMats.crumb, V.panMats.crust, V.panMats.crust], 0, 0.30, 0.005, V.wrap, true, false);
    stick.rotation.y = 0.06;
    V.wrap.userData.target = 'board';
    V.wrap.traverse(o => { if (o.isMesh) { o.userData.target = 'board'; } });
    // bigger serve hit over wrapped toast
    V.wrapHit = addHit('board', 0.6, 0.5, 0.5, BOARD.x, BOARD.y + 0.2, BOARD.z);
    V.wrapHit.visible = false;
  }

  /* ---------------- sunny Korean street outside ---------------- */
  function makeTree(x, z, s) {
    const g = new THREE.Group(); g.position.set(x, 0.30, z); scene.add(g);
    const trunkM = M(0x6b4a30);
    cyl(0.06 * s, 0.10 * s, 2.3 * s, trunkM, 0, 1.15 * s, 0, g, 10);
    bar([0, 1.7 * s, 0], [-0.45 * s, 2.5 * s, 0.05], 0.045 * s, trunkM, g);
    bar([0, 1.9 * s, 0], [0.42 * s, 2.7 * s, -0.05], 0.04 * s, trunkM, g);
    const cols = [0x7fbf4d, 0x6db243, 0x92d25c, 0x5ea23a, 0x86c955];
    const blobs = [[0, 3.25, 0, 0.78], [-0.62, 2.95, 0.1, 0.56], [0.62, 3.05, -0.05, 0.58], [-0.2, 3.75, -0.1, 0.52], [0.38, 3.62, 0.15, 0.48], [0.05, 2.85, 0.35, 0.46], [-0.45, 3.5, -0.2, 0.44]];
    for (let i = 0; i < blobs.length; i++) {
      const b = blobs[i];
      const m = sph(b[3] * s, M(cols[i % cols.length], { emissive: 0x1e3a10, ei: 0.35 }), b[0] * s, b[1] * s, b[2] * s, g, 12, 9);
      m.scale.set(1, 0.86, 1);
    }
    return g;
  }
  function makeScooter() {
    const g = new THREE.Group(); g.position.set(-0.18, 0.30, -3.05); g.rotation.y = 0.42; g.scale.setScalar(1.0); scene.add(g);
    const white = M(0xf2efe8, { emissive: 0x33302a, ei: 0.25 });
    const dark = M(0x2b2b2e); const red = M(0xd9563a, { emissive: 0x4a1a10, ei: 0.4 });
    function wheel(x) { const w = cyl(0.16, 0.16, 0.07, dark, x, 0.16, 0, g, 16); w.rotation.x = Math.PI / 2; const hub = cyl(0.07, 0.07, 0.075, M(0x9aa1a8), x, 0.16, 0, g, 12); hub.rotation.x = Math.PI / 2; }
    wheel(-0.52); wheel(0.52);
    // body
    box(0.62, 0.16, 0.24, white, -0.12, 0.36, 0, g);
    box(0.34, 0.12, 0.26, white, 0.32, 0.46, 0, g);
    // front shield / column
    const shield = box(0.1, 0.52, 0.28, white, 0.46, 0.55, 0, g); shield.rotation.z = -0.22;
    bar([0.48, 0.62, 0], [0.42, 0.92, 0], 0.022, dark, g);
    box(0.05, 0.04, 0.42, dark, 0.42, 0.93, 0, g); // handlebar
    // seat
    box(0.42, 0.08, 0.24, dark, -0.14, 0.52, 0, g);
    // rear delivery box
    box(0.38, 0.34, 0.36, red, -0.52, 0.72, 0, g);
    box(0.4, 0.03, 0.38, white, -0.52, 0.90, 0, g);
    box(0.2, 0.1, 0.005, M(0xfff1d8), -0.52, 0.72, 0.185, g);
    // headlight
    sph(0.05, MB(0xffe9a8), 0.52, 0.72, 0, g, 10, 8);
    return g;
  }
  function makeBuilding(cx, w, h, z, kind, sideCol) {
    const t = V.tex;
    const side = M(sideCol || 0xd8c8ac);
    const roof = M(0x8a7a66);
    const face = M(0xffffff, { map: facadeTex(kind, w, h), emissive: 0x2a2218, ei: 0.35 });
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 1.2), [side, side, roof, side, face, side]);
    m.position.set(cx, 0.30 + h / 2, z);
    scene.add(m);
    return m;
  }
  function buildStreet() {
    const t = V.tex;
    // sky backdrop
    pln(34, 13, MB(0xffffff, { map: t.sky }), 3, 5.6, -12.5, 0, 0, 0);
    // sidewalk
    box(24, 0.30, 3.2, M(0xe0d4be, { map: t.ground }), 3, 0.15, -3.28, null, false, false);
    // curb
    box(24, 0.07, 0.14, M(0xcabca6), 3, 0.31, -4.90, null, false, false);
    // road
    box(26, 0.28, 8.0, M(0xffffff, { map: t.road }), 3, 0.14, -9.0, null, false, false);
    // lane dash
    for (let i = 0; i < 5; i++) box(1.2, 0.012, 0.12, M(0xf0ead8), -3 + i * 2.6, 0.285, -8.2);
    // crosswalk stripes
    for (let i = 0; i < 7; i++) box(0.2, 0.014, 1.8, M(0xf4efe2), 1.62 + i * 0.36, 0.288, -5.85);
    // buildings
    makeBuilding(-3.0, 2.6, 3.8, -8.6, 'blue', 0xc7d6e2);
    makeBuilding(-0.2, 2.8, 4.7, -8.6, 'cream', 0xe6d8bc);
    makeBuilding(2.25, 2.0, 3.7, -8.5, 'brick', 0xd2a67e);
    makeBuilding(4.95, 3.0, 3.3, -8.5, 'mint', 0xb7d8ca);
    makeBuilding(8.1, 3.0, 4.1, -8.6, 'blue', 0xc7d6e2);
    // trees
    makeTree(-0.45, -4.15, 1.06);
    makeTree(3.70, -4.30, 0.94);
    makeTree(5.75, -4.25, 1.0);
    makeTree(1.95, -7.4, 0.8);
    // scooter + A-frame sign
    makeScooter();
    const af = new THREE.Group(); af.position.set(0.36, 0.30, -2.55); af.rotation.y = -0.3; scene.add(af);
    const a1 = pln(0.36, 0.46, MB(0xffffff, { map: t.aframe }), 0, 0.22, 0.05, -0.22, 0, 0, af);
    const a2 = pln(0.36, 0.46, MB(0xffffff, { map: t.aframe }), 0, 0.22, -0.05, 0.22, Math.PI, 0, af);
    // far pedestrians (tiny capsules)
    function ped(x, z, col, col2) {
      const g = new THREE.Group(); g.position.set(x, 0.30, z); scene.add(g);
      cyl(0.085, 0.11, 0.62, M(col), 0, 0.62, 0, g, 8);
      sph(0.085, M(0xf2c8a2), 0, 1.04, 0, g, 10, 8);
      cyl(0.04, 0.05, 0.32, M(col2 || 0x3a4250), -0.05, 0.16, 0, g, 6);
      cyl(0.04, 0.05, 0.32, M(col2 || 0x3a4250), 0.05, 0.16, 0, g, 6);
    }
    ped(1.95, -6.5, 0x7fa7c9, 0x3a4250); ped(2.2, -6.6, 0xe8b7a0, 0x4a4038); ped(5.9, -6.2, 0x9fc78a, 0x3d3a36);
    // power pole + wires
    cyl(0.06, 0.075, 5.2, M(0x8a8a86), 6.6, 2.9, -5.4, null, 8);
    box(1.1, 0.07, 0.07, M(0x7a7a76), 6.6, 5.2, -5.4);
    // awning above window outside (narrow strip at the very top, like a sunny street shop)
    pln(3.95, 0.44, M(0xffffff, { map: t.awning, side: THREE.DoubleSide, emissive: 0x2a1410, ei: 0.25 }), 1.70, 2.60, -1.94, -1.15, 0, 0);
    box(3.95, 0.10, 0.02, M(0xffffff, { map: t.awning }), 1.70, 2.44, -2.15, null, false, false);
  }

  /* ---------------- pendant lamps ---------------- */
  function buildLamps() {
    function lamp(x, z, power) {
      const g = new THREE.Group(); g.position.set(x, 3.05, z); scene.add(g);
      cyl(0.009, 0.009, 0.60, M(0x222224), 0, -0.30, 0, g, 6);
      const shade = cyl(0.055, 0.24, 0.19, MP(0x28282d, { shin: 70, side: THREE.DoubleSide }), 0, -0.68, 0, g, 28, true);
      const shadeCap = cyl(0.06, 0.07, 0.04, MP(0x1e1e22, { shin: 60 }), 0, -0.585, 0, g, 16);
      const inner = new THREE.Mesh(new THREE.CircleGeometry(0.215, 26), MB(0xffdf9a));
      inner.rotation.x = Math.PI / 2; inner.position.set(0, -0.768, 0); g.add(inner);
      const bulb = sph(0.065, MB(0xfff0c0), 0, -0.80, 0, g, 14, 10);
      const pl = new THREE.PointLight(0xffc27a, power || 0.5, 4.0, 2);
      pl.position.set(x, 2.22, z + 0.05); scene.add(pl);
      V.lampLights = V.lampLights || []; V.lampLights.push(pl);
      return g;
    }
    lamp(0.55, -1.05, 0.5); lamp(2.42, -1.05, 0.46);
  }

  /* ---------------- customers (outside the window) ---------------- */
  function buildCustomers() {
    const variants = [
      { shirt: 0xf1e2c4, hair: 0x5b3a22, bag: true,  collar: 0xe3d2b0 },
      { shirt: 0xa9cfe8, hair: 0x2f2620, bag: false, collar: 0x92b8d2 },
      { shirt: 0xf3b9c3, hair: 0x7a4a26, bag: true,  collar: 0xdfa2ad },
      { shirt: 0xb8dcb1, hair: 0x3b2b1f, bag: false, collar: 0xa2c89b },
    ];
    for (let i = 0; i < variants.length; i++) {
      const c = buildOneCustomer(variants[i]);
      c.g.visible = false;
      c.g.position.set(CUST_BASE.x + (i - 1.5) * 2.6, CUST_BASE.y - 1.5, CUST_BASE.z);
      V.customers.push(c);
    }
    // customer hit sphere (covers the window area where a customer stands)
    V.customerHit = new THREE.Mesh(new THREE.SphereGeometry(0.8, 12, 10), MB(0xffffff, { transparent: true, opacity: 0, depthWrite: false }));
    V.customerHit.position.set(CUST_BASE.x, 2.06, CUST_BASE.z + 0.2);
    V.customerHit.userData.target = 'customer';
    scene.add(V.customerHit);
  }
  function buildOneCustomer(vr) {
    const g = new THREE.Group(); g.position.set(CUST_BASE.x, CUST_BASE.y, CUST_BASE.z); g.scale.setScalar(CUST_SCALE); scene.add(g);
    const SKIN = 0xf8cba4;
    const mSkin = M(SKIN), mShirt = M(vr.shirt), mHair = M(vr.hair), mCollar = M(vr.collar || vr.shirt);
    // torso
    cyl(0.15, 0.205, 0.64, mShirt, 0, 0.42, 0, g, 22);
    const sh = sph(0.205, mShirt, 0, 0.71, 0, g, 22, 14); sh.scale.set(1, 0.5, 0.86);
    cyl(0.065, 0.075, 0.16, mSkin, 0, 0.80, 0.01, g, 12);
    // collar
    const col = cyl(0.11, 0.135, 0.05, mCollar, 0, 0.765, 0.015, g, 18); col.rotation.x = 0.08;
    // backpack straps + pack
    if (vr.bag) {
      const mBag = M(0x6b4a30);
      const s1 = box(0.05, 0.40, 0.022, mBag, -0.105, 0.53, 0.166, g); s1.rotation.x = -0.1;
      const s2 = box(0.05, 0.40, 0.022, mBag, 0.105, 0.53, 0.166, g); s2.rotation.x = -0.1;
      box(0.36, 0.24, 0.12, mBag, 0, 0.58, -0.21, g);
    }
    // arms (leaning on the sill)
    for (const sd of [-1, 1]) {
      bar([sd * 0.215, 0.665, 0.03], [sd * 0.262, 0.415, 0.21], 0.062, mShirt, g);
      bar([sd * 0.262, 0.415, 0.21], [sd * 0.148, 0.368, 0.50], 0.052, mSkin, g);
      const hand = sph(0.063, mSkin, sd * 0.148, 0.364, 0.552, g, 12, 10); hand.scale.set(1, 0.72, 1.06);
      sph(0.062, mShirt, sd * 0.252, 0.43, 0.165, g, 12, 10);
    }
    // head
    const head = new THREE.Group(); head.position.set(0, 0.94, 0.02); g.add(head);
    const skull = sph(0.235, mSkin, 0, 0, 0, head, 30, 22); skull.scale.set(1.0, 0.97, 0.94);
    // ears
    for (const sd of [-1, 1]) { const e = sph(0.05, mSkin, sd * 0.232, -0.015, 0, head, 12, 10); e.scale.set(0.5, 1, 0.8); }
    // hair: cap + wavy fringe
    const cap = sph(0.252, mHair, 0, 0.05, -0.055, head, 26, 20); cap.scale.set(1.04, 0.95, 1.0);
    const capTop = sph(0.16, mHair, -0.04, 0.20, 0.02, head, 18, 12); capTop.scale.set(1.25, 0.72, 1.0);
    const fringe = [[-0.175, 0.095, 0.115, 0.085], [-0.085, 0.135, 0.17, 0.08], [0.01, 0.118, 0.198, 0.075], [0.10, 0.14, 0.165, 0.082], [0.185, 0.09, 0.11, 0.08]];
    for (let i = 0; i < fringe.length; i++) {
      const f = fringe[i]; const m = sph(f[3], mHair, f[0], f[1], f[2], head, 14, 10); m.scale.set(1, 0.8, 0.62);
    }
    const sideHairL = sph(0.09, mHair, -0.205, 0.02, 0.02, head, 12, 10); sideHairL.scale.set(0.6, 1.05, 0.95);
    const sideHairR = sph(0.09, mHair, 0.205, 0.02, 0.02, head, 12, 10); sideHairR.scale.set(0.6, 1.05, 0.95);
    // eyes (open group)
    const eyesOpen = new THREE.Group(); head.add(eyesOpen);
    const mWhite = M(0xffffff, { emissive: 0x333333, ei: 0.4 }); const mIris = M(0x4a2c18); const mGlint = MB(0xffffff);
    for (const sd of [-1, 1]) {
      const w = sph(0.056, mWhite, sd * 0.09, 0.0, 0.183, eyesOpen, 18, 14); w.scale.set(0.82, 1.05, 0.5);
      const ir = sph(0.037, mIris, sd * 0.09, -0.004, 0.212, eyesOpen, 16, 12); ir.scale.set(1, 1.08, 0.5);
      sph(0.013, mGlint, sd * 0.09 + 0.012, 0.012, 0.232, eyesOpen, 8, 6);
      sph(0.006, mGlint, sd * 0.09 - 0.012, -0.018, 0.228, eyesOpen, 8, 6);
    }
    // happy eyes (arcs)
    const eyesHappy = new THREE.Group(); eyesHappy.visible = false; head.add(eyesHappy);
    for (const sd of [-1, 1]) {
      const a = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.013, 8, 16, Math.PI), M(0x3a2414));
      a.position.set(sd * 0.09, 0.0, 0.214); eyesHappy.add(a);
    }
    // eyebrows
    const mBrow = M(vr.hair);
    const browL = box(0.088, 0.016, 0.014, mBrow, -0.09, 0.105, 0.208, head); browL.rotation.z = 0.08;
    const browR = box(0.088, 0.016, 0.014, mBrow, 0.09, 0.105, 0.208, head); browR.rotation.z = -0.08;
    // blush
    for (const sd of [-1, 1]) {
      const b = new THREE.Mesh(new THREE.CircleGeometry(0.042, 16), MB(0xff8f7a, { transparent: true, opacity: 0.5 }));
      b.position.set(sd * 0.152, -0.07, 0.176); b.rotation.y = sd * 0.5; head.add(b);
    }
    // mouths
    const mouthSmile = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 8, 18, Math.PI), M(0x5a2a1a));
    mouthSmile.position.set(0, -0.068, 0.212); mouthSmile.rotation.z = Math.PI; head.add(mouthSmile);
    const mouthOpen = sph(0.052, M(0x802a2a), 0, -0.098, 0.195, head, 14, 10); mouthOpen.scale.set(1.0, 0.82, 0.35); mouthOpen.visible = false;
    const mouthFlat = box(0.08, 0.016, 0.014, M(0x5a2a1a), 0, -0.095, 0.212, head); mouthFlat.visible = false;
    // sweat drop (impatient)
    const sweat = sph(0.032, MP(0x9bdcf5, { shin: 90, emissive: 0x2a4a55, ei: 0.5 }), 0.215, 0.11, 0.10, head, 12, 10);
    sweat.scale.set(0.85, 1.35, 0.7); sweat.visible = false;
    return { g: g, head: head, eyesOpen: eyesOpen, eyesHappy: eyesHappy, browL: browL, browR: browR, mouthSmile: mouthSmile, mouthOpen: mouthOpen, mouthFlat: mouthFlat, sweat: sweat, baseY: CUST_BASE.y };
  }

  /* ---------------- steam sprite pool ---------------- */
  function buildSteamPool() {
    const mat = new THREE.SpriteMaterial({ map: V.tex.steam, transparent: true, opacity: 0, depthWrite: false, color: 0xffffff });
    for (let i = 0; i < 16; i++) {
      const sp = new THREE.Sprite(mat.clone());
      sp.scale.set(0.24, 0.24, 1); sp.visible = false;
      scene.add(sp);
      V.steams.push({ sp: sp, alive: false, t: 0, dur: 1, x: 0, y: 0, z: 0, vy: 0.3, sx: 0.24 });
    }
  }
  function puffSteam(x, y, z, big, tint) {
    for (const s of V.steams) {
      if (s.alive) continue;
      s.alive = true; s.t = 0; s.dur = rnd(0.9, 1.5); s.x = x + rnd(-0.06, 0.06); s.y = y; s.z = z + rnd(-0.04, 0.04);
      s.vy = rnd(0.28, 0.45); s.sx = big ? rnd(0.26, 0.36) : rnd(0.15, 0.22); s.sp.position.set(s.x, s.y, s.z); s.sp.visible = true;
      try { s.sp.material.color.setHex(tint || 0xffffff); } catch (e) { }
      return;
    }
  }

  /* ============================================================
     ITEMS · FLYERS · FLIPS · BUTTER · BOARD LAYERS
     ============================================================ */
  const COL_CREAM = new THREE.Color(0xf8ecd4), COL_GOLD = new THREE.Color(0xb3651c);
  const COL_CRUST_A = new THREE.Color(0xdfa55c), COL_CRUST_B = new THREE.Color(0xa5601c);
  const COL_CHEESE_A = new THREE.Color(0xf8c545), COL_CHEESE_B = new THREE.Color(0xf0a92c);
  const LAYER_PRIO = { breadBottom: 0, egg: 1, ham: 2, cheese: 3, cabbage: 4, pickle: 5, sauce: 6, topBread: 7 };
  const LAYER_H = { breadBottom: 0.046, egg: 0.05, ham: 0.026, cheese: 0.022, cabbage: 0.064, pickle: 0.004, sauce: 0.003, topBread: 0.046 };

  function after(sec, fn) { V.timers.push({ t: sec, fn: fn }); }
  function updateTimers(dt) {
    if (!V.timers.length) return;
    const list = V.timers.slice();
    for (const tm of list) {
      tm.t -= dt;
      if (tm.t <= 0) {
        const i = V.timers.indexOf(tm); if (i >= 0) V.timers.splice(i, 1);
        try { tm.fn(); } catch (e) { console.error(e); }
      }
    }
  }

  /* ---- flyers: quadratic-arc flight in world space ---- */
  function fly(obj, from, to, dur, arc, opts) {
    opts = opts || {};
    V.flyers.push({ obj: obj, from: from.clone(), to: to.clone(), t: 0, dur: dur, arc: arc || 0.2, delay: opts.delay || 0, spinY: opts.spinY || 0, onDone: opts.onDone || null, started: false, baseRot: obj.rotation.clone() });
  }
  function updateFlyers(dt) {
    for (let i = V.flyers.length - 1; i >= 0; i--) {
      const f = V.flyers[i];
      if (f.delay > 0) { f.delay -= dt; continue; }
      f.t += dt;
      const k = clamp(f.t / f.dur, 0, 1), e = smooth(k);
      f.obj.position.set(lerp(f.from.x, f.to.x, e), lerp(f.from.y, f.to.y, e) + Math.sin(k * Math.PI) * f.arc, lerp(f.from.z, f.to.z, e));
      if (f.spinY) f.obj.rotation.y = f.baseRot.y + f.spinY * k;
      if (k >= 1) {
        V.flyers.splice(i, 1);
        if (f.onDone) { try { f.onDone(); } catch (e2) { console.error(e2); } }
      }
    }
  }

  /* ---- contact shadows: soft dark discs on the steel right under each item ---- */
  let SHADOW_MAT = null;
  function contactShadow(it, rx, rz) {
    if (!SHADOW_MAT) SHADOW_MAT = MB(0x140d06, { transparent: true, opacity: 0.30, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const m = new THREE.Mesh(new THREE.CircleGeometry(1, 24), SHADOW_MAT);
    m.rotation.x = -Math.PI / 2; m.scale.set(rx, rz, 1);
    // distinct ascending shadow Y per item (0.0010 .. 0.0021), below butter (+0.003) and food (+0.010)
    const rank = (V._shadowSeq = (V._shadowSeq || 0)) % 7; V._shadowSeq++;
    it.shadowY = CONTACT_SHADOW_Y + rank * 0.00018; it.shadowRank = rank;
    m.position.set(0, it.shadowY, 0); m.visible = false; m.renderOrder = 1;
    m.raycast = function () { };
    scene.add(m); it.shadow = m;
    return m;
  }
  function updateContactShadows() {
    for (const it of V.items) {
      const sh = it.shadow; if (!sh) continue;
      const on = it.landed && !it.sent && it.state !== 'pouring';
      sh.visible = on;
      if (on) sh.position.set(it.group.position.x, it.shadowY, it.group.position.z);
    }
  }

  /* ---- bread ---- */
  function newBread(slotKey, delay) {
    const sl = SLOT[slotKey];
    const grp = new THREE.Group(); scene.add(grp);
    const crumb = M(0xf8ecd4, { map: V.tex.crumb });
    const crust = M(0xdfa55c);
    const mesh = makeBreadMesh(0.36, 0.046, crumb, crust); mesh.position.y = (ITEM_BASE_Y - TOP_Y) + 0.023; grp.add(mesh);   // bottom face = ITEM_BASE_Y (+0.010)
    const it = { type: 'bread', group: grp, mesh: mesh, crumb: crumb, crust: crust, state: 'cooking', prog: 0, flipped: false, sizzling: false, landed: false, sent: false, slotKey: slotKey, ringEl: slotKey === 'breadA' ? $('ringSlice0') : $('ringSlice1'), steamT: 0.2, seed: rnd(0, 9), age: 0, burnt: false };
    mesh.userData.item = it;
    V.items.push(it);
    contactShadow(it, 0.215, 0.205);
    grp.rotation.x = -TILT; grp.rotation.y = rnd(-0.06, 0.06);
    grp.position.set(sl[0] + 0.05, yOn(sl[1]) + 0.42, sl[1] - 0.32);
    fly(grp, grp.position, new THREE.Vector3(sl[0], yOn(sl[1]), sl[1]), 0.26, 0.06, { delay: delay || 0, onDone: function () { it.landed = true; it.sizzling = true; grp.position.set(sl[0], yOn(sl[1]), sl[1]); sfx('breadDrop'); } });
    return it;
  }
  function applyBreadColor(it) {
    const m = smooth(clamp((it.prog - 0.04) / 0.70, 0, 1));
    it.crumb.color.copy(COL_CREAM).lerp(COL_GOLD, m);
    it.crust.color.copy(COL_CRUST_A).lerp(COL_CRUST_B, m);
    if (it.burnt) { it.crumb.color.multiplyScalar(0.42); it.crust.color.multiplyScalar(0.42); }
  }
  function markBurnt(it) {
    if (!it || it.burnt) return;
    it.burnt = true;
    if (G.order && !G.order.served && !G.order.failed) {
      G.order.burnt = true;
      G.order.burntCount = (G.order.burntCount || 0) + 1;
    }
    if (it.type === 'ham') it.mat.color.setHex(0x6a5144);
    if (it.type === 'cheese') it.mat.color.multiplyScalar(0.42);
    if (it.type === 'egg') it.eggTop.color.setRGB(0.46, 0.4, 0.3);
    if (it.type === 'bread') applyBreadColor(it);
    sfx('deny');
    floatWorld('탄 냄새…!', it.group.position.x, TOP_Y + 0.24, it.group.position.z, 'bad');
    showToast('🔥 철판 위 재료가 탔어요! 너무 오래 두면 팁이 줄어요', 1900);
    refreshSuggested(); updateHUD(true);
  }
  function flipSlice(it) {
    if (it.state !== 'cooking' || it.flipped || !it.landed) return false;
    // v3 free order: flip any landed bread independently at any time (no waiting for another item)
    it.flipped = true;
    sfx('flip'); floatWorld('탁!', it.group.position.x, TOP_Y + 0.2, it.group.position.z, 'sfx');
    V.flips.push({ it: it, t: 0, dur: 0.32, baseY: it.group.position.y, pivot: (ITEM_BASE_Y - TOP_Y) + 0.023 });
    refreshSuggested();
    return true;
  }
  function flipHam(it) {
    if (it.type !== 'ham' || it.state !== 'cooking' || it.flipped || !it.landed) return false;
    it.flipped = true;
    sfx('flip'); floatWorld('탁!', it.group.position.x, TOP_Y + 0.2, it.group.position.z, 'sfx');
    V.flips.push({ it: it, t: 0, dur: 0.28, baseY: it.group.position.y, pivot: (ITEM_BASE_Y - TOP_Y) + 0.013 });
    return true;
  }
  function updateFlips(dt) {
    for (let i = V.flips.length - 1; i >= 0; i--) {
      const f = V.flips[i]; f.t += dt; const k = clamp(f.t / f.dur, 0, 1), s = smooth(k);
      f.it.group.rotation.x = -TILT + Math.PI * s;
      // pivot around the food's mid-plane so the flip never dips into the plate
      const pv = f.pivot || 0.023;
      f.it.group.position.y = f.baseY + pv * (1 - Math.cos(Math.PI * s)) + Math.sin(k * Math.PI) * 0.17;
      if (k >= 1) { f.it.group.rotation.x = -TILT; f.it.group.position.y = f.baseY; V.flips.splice(i, 1); }
    }
  }
  function shakeObj(obj) {
    V.shakes.push({ obj: obj, t: 0, x0: obj.position.x, z0: obj.position.z });
  }
  function updateShakes(dt) {
    for (let i = V.shakes.length - 1; i >= 0; i--) {
      const s = V.shakes[i]; s.t += dt; const k = s.t / 0.26;
      if (k >= 1) { s.obj.position.x = s.x0; s.obj.position.z = s.z0; V.shakes.splice(i, 1); continue; }
      s.obj.position.x = s.x0 + Math.sin(k * 26) * 0.02 * (1 - k);
    }
  }
  function sendBreadToBoard(it) {
    if (it.sent) return; it.sent = true; it.sizzling = false;
    fly(it.group, it.group.position, new THREE.Vector3(BOARD.x, boardTopY() + 0.17, BOARD.z), 0.32, 0.2, {
      onDone: function () {
        removeItem(it); sfx('slice');
        if (!V.layers.some(function (l) { return l.type === 'breadBottom'; })) {
          addLayer('breadBottom', makeBreadLayer());
        } else {
          /* second toasted slice rests beside the stack at boardTop + 0.002 (no overlap with stack) */
          const m = makeBreadLayer(); m.position.set(0.45, LAYER_H.breadBottom / 2, 0.10); m.rotation.y = 0.15;
          V.toastGroup.add(m); V.heldTop = m;
        }
        refreshSuggested(); updateHUD(true);
      }
    });
  }

  /* ---- egg (square egg ring + corn omelette) ---- */
  const EGG_BASE = ITEM_BASE_Y - TOP_Y;   // ring bottom at griddleTopY + 0.010; fill bottom +0.003 higher
  function newEgg() {
    const sl = SLOT.egg;
    const grp = new THREE.Group(); grp.position.set(sl[0], yOn(sl[1]) + EGG_BASE + 0.30, sl[1]); grp.rotation.x = -TILT; scene.add(grp);
    const ring = new THREE.Group(); grp.add(ring);
    const mRing = MP(0xdde3e8, { shin: 95, specular: 0xffffff, map: V.tex.steelBright });
    const o = 0.215, t = 0.028, h = 0.064;
    box(o * 2, h, t, mRing, 0, h / 2, -(o - t / 2), ring, true, false);
    box(o * 2, h, t, mRing, 0, h / 2, (o - t / 2), ring, true, false);
    box(t, h, o * 2 - t * 2, mRing, -(o - t / 2), h / 2, 0, ring, true, false);
    box(t, h, o * 2 - t * 2, mRing, (o - t / 2), h / 2, 0, ring, true, false);
    box(0.11, 0.014, 0.034, mRing, o + 0.05, h - 0.006, 0.07, ring, false, false);
    box(0.03, 0.014, 0.11, mRing, o + 0.10, h - 0.006, 0.02, ring, false, false);
    const eggTop = M(0xffffff, { map: V.tex.egg, emissive: 0x4a3608, ei: 0.35 });
    const eggSide = M(0xf2b32a);
    const fill = new THREE.Mesh(new THREE.BoxGeometry(0.365, 0.042, 0.365), [eggSide, eggSide, eggTop, eggTop, eggSide, eggSide]);
    fill.position.y = 0.021 + EGG_FILL_OFFSET; fill.castShadow = true; fill.scale.set(0.5, 1, 0.5);   // bottom face = ring base + 0.003
    grp.add(fill);
    const it = { type: 'egg', group: grp, ring: ring, fill: fill, eggTop: eggTop, eggSide: eggSide, state: 'pouring', t: 0, prog: 0, prog2: 0, flipT: 0, sizzling: false, landed: false, sent: false, ringEl: $('ringEgg'), steamT: 0.1, seed: rnd(0, 9), age: 0, burnt: false };
    fill.userData.item = it; ring.userData.item = it;
    // give ring children the item link for taps
    ring.traverse(x => { x.userData.item = it; });
    V.items.push(it);
    contactShadow(it, 0.245, 0.235);
    return it;
  }
  function sendEggToBoard(it) {
    if (it.sent) return; it.sent = true; it.sizzling = false;
    fly(it.group, it.group.position, new THREE.Vector3(BOARD.x, boardTopY() + 0.21, BOARD.z), 0.34, 0.2, {
      onDone: function () { removeItem(it); addLayer('egg', makeEggLayer()); refreshSuggested(); updateHUD(true); }
    });
  }

  /* ---- ham ---- */
  function newHam(slotKey) {
    const sl = SLOT[slotKey];
    const grp = new THREE.Group(); scene.add(grp);
    const mat = M(0xffffff, { map: V.tex.ham, emissive: 0x2a0e0e, ei: 0.3 });
    const mesh = box(0.37, 0.026, 0.29, mat, 0, (ITEM_BASE_Y - TOP_Y) + 0.013, 0, grp, true, false);   // bottom face = ITEM_BASE_Y (+0.010)
    const it = { type: 'ham', group: grp, mesh: mesh, mat: mat, state: 'cooking', prog: 0, flipped: false, sizzling: false, landed: false, sent: false, slotKey: slotKey, steamT: 0.15, seed: rnd(0, 9), age: 0, burnt: false };
    mesh.userData.item = it;
    V.items.push(it);
    contactShadow(it, 0.21, 0.165);
    grp.position.set(PAN.ham[0], 1.03, PAN.ham[1]);
    grp.rotation.x = -TILT; grp.rotation.y = rnd(-0.3, 0.3);
    fly(grp, grp.position, new THREE.Vector3(sl[0], yOn(sl[1]), sl[1]), 0.3, 0.14, { onDone: function () { grp.position.set(sl[0], yOn(sl[1]), sl[1]); it.landed = true; it.sizzling = true; sfx('ham'); } });
    return it;
  }
  /* ---- cheese ---- */
  function newCheese(slotKey) {
    const sl = SLOT[slotKey];
    const grp = new THREE.Group(); scene.add(grp);
    const mat = M(0xf8c545, { emissive: 0x4a3208, ei: 0.5 });
    const mesh = box(0.34, 0.022, 0.34, mat, 0, (ITEM_BASE_Y - TOP_Y) + 0.011, 0, grp, true, false);   // bottom face = ITEM_BASE_Y (+0.010)
    const it = { type: 'cheese', group: grp, mesh: mesh, mat: mat, state: 'cooking', prog: 0, sizzling: false, landed: false, sent: false, slotKey: slotKey, steamT: 0.2, seed: rnd(0, 9), age: 0, burnt: false };
    mesh.userData.item = it;
    V.items.push(it);
    contactShadow(it, 0.19, 0.19);
    grp.position.set(PAN.cheese[0], 1.03, PAN.cheese[1]);
    grp.rotation.x = -TILT; grp.rotation.y = rnd(-0.3, 0.3);
    fly(grp, grp.position, new THREE.Vector3(sl[0], yOn(sl[1]), sl[1]), 0.3, 0.12, { onDone: function () { grp.position.set(sl[0], yOn(sl[1]), sl[1]); it.landed = true; it.sizzling = true; sfx('cheese'); } });
    return it;
  }
  function sendToppingToBoard(it) {
    if (it.sent) return; it.sent = true; it.sizzling = false;
    const type = it.type;
    fly(it.group, it.group.position, new THREE.Vector3(BOARD.x, boardTopY() + 0.07, BOARD.z), 0.32, 0.2, {
      onDone: function () {
        removeItem(it);
        if (type === 'ham') addLayer('ham', makeHamLayer());
        else if (type === 'cheese') addLayer('cheese', makeCheeseLayer());
        refreshSuggested(); updateHUD(true);
      }
    });
  }
  function removeItem(it) {
    const i = V.items.indexOf(it); if (i >= 0) V.items.splice(i, 1);
    scene.remove(it.group);
    if (it.shadow) scene.remove(it.shadow);
    if (it.ringEl) it.ringEl.style.display = 'none';
  }

  function updateItems(dt) {
    for (const it of V.items) {
      if (!it.landed && !(it.type === 'egg' && it.state === 'pouring')) continue;
      // v4 burn timer: food left sitting on the griddle > 20s chars (dark smoke, small tip penalty, never game over)
      const onSteel = it.landed && !it.sent && it.state !== 'flipping' && !(it.type === 'egg' && it.state === 'pouring');
      if (onSteel) {
        it.age = (it.age || 0) + dt;
        if (!it.burnt && it.age >= CFG.burnTime) markBurnt(it);
      }
      if (it.type === 'bread') {
        if (it.state === 'cooking') {
          it.prog = Math.min(1, it.prog + dt * heatMul() / CFG.breadTime);
          applyBreadColor(it);
          if (it.flipped && it.prog >= CFG.breadDone) sendBreadToBoard(it);
        }
      } else if (it.type === 'egg') {
        if (it.state === 'pouring') {
          it.t += dt;
          const k = clamp(it.t / 0.26, 0, 1);
          it.group.position.y = yOn(SLOT.egg[1]) + EGG_BASE + (1 - k) * (1 - k) * 0.30;
          const g = clamp((it.t - 0.08) / 0.34, 0, 1);
          it.fill.scale.set(lerp(0.45, 1, g), 1, lerp(0.45, 1, g));
          if (k >= 1) {
            it.group.position.y = yOn(SLOT.egg[1]) + EGG_BASE; it.state = 'cooking'; it.t = 0; it.landed = true; it.sizzling = true;
            sfx('eggFill');
          }
        } else if (it.state === 'cooking') {
          it.fill.scale.set(1, 1, 1);
          it.prog = Math.min(1, it.prog + dt * heatMul() / CFG.eggSetTime);
          if (it.burnt) it.eggTop.color.setRGB(0.46, 0.4, 0.3);
        } else if (it.state === 'flipping') {
          it.flipT += dt; const k = clamp(it.flipT / 0.34, 0, 1), s = smooth(k);
          it.fill.rotation.x = Math.PI * s;
          it.fill.position.y = 0.021 + EGG_FILL_OFFSET + Math.sin(k * Math.PI) * 0.14;
          it.ring.position.y = Math.max(0, Math.sin(k * Math.PI) * 0.19 - k * 0.03);
          it.ring.rotation.z = k * 0.95; it.ring.position.x = k * 0.30; it.ring.position.z = k * 0.13;
          if (k >= 1) { it.ring.visible = false; it.state = 'side2'; it.prog2 = 0; }
        } else if (it.state === 'side2') {
          it.prog2 = Math.min(1, it.prog2 + dt * heatMul() / CFG.eggSide2Time);
          const m = smooth(it.prog2);
          it.eggTop.color.setRGB(1, 1 - 0.06 * m, 1 - 0.16 * m);
          if (it.burnt) it.eggTop.color.multiplyScalar(0.46);
          if (it.prog2 >= 1) sendEggToBoard(it);
        }
      } else if (it.type === 'ham') {
        if (it.state === 'cooking') {
          it.prog = Math.min(1, it.prog + dt * heatMul() / CFG.hamTime);
          it.mesh.rotation.z = Math.sin(T * 26 + it.seed) * 0.014;
          if (it.prog >= 1) sendToppingToBoard(it);
        }
      } else if (it.type === 'cheese') {
        if (it.state === 'cooking') {
          it.prog = Math.min(1, it.prog + dt * heatMul() / CFG.cheeseTime);
          const m = smooth(it.prog);
          const sy = lerp(1, 0.62, m);
          it.mesh.scale.y = sy; it.mesh.position.y = (ITEM_BASE_Y - TOP_Y) + 0.011 * sy;   // melting cheese keeps bottom at ITEM_BASE_Y
          it.mesh.rotation.z = Math.sin(T * 5 + it.seed) * 0.03 * m;
          it.mat.color.copy(COL_CHEESE_A).lerp(COL_CHEESE_B, m);
          if (it.burnt) it.mat.color.multiplyScalar(0.42);
          if (it.prog >= 1) sendToppingToBoard(it);
        }
      }
      // steam puffs while sizzling
      if (it.sizzling) {
        it.steamT -= dt;
        if (it.steamT <= 0) {
          it.steamT = it.burnt ? rnd(0.13, 0.22) : rnd(0.2, 0.38);
          const p = it.group.position;
          puffSteam(p.x + rnd(-0.1, 0.1), p.y + 0.1, p.z + rnd(-0.08, 0.08), it.type === 'egg', it.burnt ? 0x3a3a3a : 0xffffff);
        }
      }
    }
    updateFlyers(dt); updateFlips(dt); updateShakes(dt);
    updateButters(dt); updateSteam(dt); updateContactShadows();
    updateSauceAnim(dt); updateTopDrop(dt); updateWrapAnim(dt); updateHalves(dt);
  }

  /* ---- butter puddles ---- */
  function spawnButter(spot, idx) {
    // v3: distinct ascending planes +0.003 / +0.005 / +0.007 with polygonOffset
    const by = yOn(spot[1]) + (BUTTER_BASE_Y - TOP_Y) + idx * BUTTER_STEP_Y;
    const g = new THREE.Group(); g.position.set(spot[0], by, spot[1]); g.rotation.x = -TILT; scene.add(g);
    const mat = MB(0xffd25a, { transparent: true, opacity: 0.93, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const pud = new THREE.Mesh(new THREE.CircleGeometry(0.185, 24), mat); pud.rotation.x = -Math.PI / 2; pud.scale.set(1.05, 0.85, 1); g.add(pud);
    const hl = new THREE.Mesh(new THREE.CircleGeometry(0.055, 14), MB(0xfff4c2, { transparent: true, opacity: 0.8, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); hl.rotation.x = -Math.PI / 2; hl.position.set(-0.04, 0.0004, -0.04); hl.scale.set(1.4, 0.7, 1); g.add(hl);
    const bubbles = [];
    for (let k = 0; k < 5; k++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), MB(0xfff3b0, { transparent: true, opacity: 0.92, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      b.position.set(rnd(-0.11, 0.11), 0.004, rnd(-0.09, 0.09)); g.add(b); bubbles.push(b);
    }
    g.scale.setScalar(0.1);
    V.butters.push({ g: g, mat: mat, hl: hl, bubbles: bubbles, alive: true, life: 1, t: 0, y: +by.toFixed(4) });
  }
  function updateButters(dt) {
    for (let i = V.butters.length - 1; i >= 0; i--) {
      const b = V.butters[i]; b.t += dt;
      const gr = clamp(b.t / 0.32, 0, 1);
      b.g.scale.setScalar(lerp(0.25, 1, easeOut(gr)));
      if (b.t > 7) { b.life = clamp(1 - (b.t - 7) / 2.2, 0, 1); b.mat.opacity = 0.93 * b.life; b.hl.material.opacity = 0.8 * b.life; }
      for (let k = 0; k < b.bubbles.length; k++) {
        const s = b.t < 2.5 ? (0.7 + 0.5 * Math.abs(Math.sin(T * 9 + k * 1.7))) : 0.001;
        b.bubbles[k].scale.setScalar(s * (0.4 + b.life * 0.6));
        b.bubbles[k].visible = b.t < 2.5;
      }
      if (b.t > 9.2) { scene.remove(b.g); b.alive = false; V.butters.splice(i, 1); }
    }
  }

  /* ---- steam ---- */
  function updateSteam(dt) {
    for (const s of V.steams) {
      if (!s.alive) continue;
      s.t += dt; const k = s.t / s.dur;
      if (k >= 1) { s.alive = false; s.sp.visible = false; continue; }
      s.sp.position.set(s.x + Math.sin(k * 5 + s.sx * 20) * 0.05, s.y + s.vy * k * s.dur * 1.1, s.z);
      const sc = s.sx * (0.7 + k * 1.7);
      s.sp.scale.set(sc, sc, 1);
      s.sp.material.opacity = Math.sin(Math.min(1, k) * Math.PI) * 0.58;
    }
  }

  /* ---- board layers ---- */
  function boardTopY() { let y = BOARD_TOP_Y + BOARD_LAYER_GAP; for (let i = 0; i < V.layers.length; i++) y += LAYER_H[V.layers[i].type] + (i < V.layers.length - 1 ? LAYER_GAP : 0); return y; }
  function addLayer(type, mesh) {
    mesh.rotation.x = mesh.rotation.x || 0;
    if (!mesh.userData.rotY) mesh.rotation.y = mesh.rotation.y || 0;
    V.toastGroup.add(mesh);
    V.layers.push({ type: type, mesh: mesh, ty: 0 });
    layoutBoard();
    if (V.wrap.visible) { V.wrap.visible = false; V.wrapHit.visible = false; }
    return mesh;
  }
  function layoutBoard() {
    V.layers.sort((a, b) => LAYER_PRIO[a.type] - LAYER_PRIO[b.type]);
    let y = 0;   // toastGroup origin = boardTop + 0.002 → first layer sits 2mm above the wood
    for (const L of V.layers) {
      const h = LAYER_H[L.type];
      L.ty = y + h / 2;
      if (V.topDrop && L.mesh === V.topDrop.mesh) { y += h + LAYER_GAP; continue; }
      L.mesh.position.set(0, L.ty, 0);
      y += h + LAYER_GAP;   // +3mm clearance between every layer (no coplanar faces)
    }
  }
  function makeBreadLayer() {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.385, 0.046, 0.385), M(0xd6944a, { map: V.tex.crumb }));
    m.castShadow = true; return m;
  }
  function makeEggLayer() {
    const side = M(0xf5c03a); const top = M(0xffffff, { map: V.tex.egg, emissive: 0x4a3608, ei: 0.3 });
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.05, 0.35), [side, side, top, top, side, side]);
    m.castShadow = true; m.rotation.y = 0.07; return m;
  }
  function makeHamLayer() {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.375, 0.026, 0.3), M(0xffffff, { map: V.tex.ham, emissive: 0x2a0e0e, ei: 0.25 }));
    m.castShadow = true; m.rotation.y = rnd(-0.12, 0.12); return m;
  }
  function makeCheeseLayer() {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.022, 0.36), MP(0xf8c545, { shin: 55, emissive: 0x6a4608, ei: 0.5 }));
    m.castShadow = true; m.rotation.y = rnd(-0.14, 0.14); return m;
  }
  function makeCabbageLayer() {
    const g = new THREE.SphereGeometry(1, 18, 12);
    const m = new THREE.Mesh(g, M(0xffffff, { map: V.tex.cabbage, emissive: 0x1a2410, ei: 0.35 }));
    m.scale.set(0.19, LAYER_H.cabbage / 2, 0.165); m.rotation.y = rnd(0, 3); m.castShadow = true; return m;
  }
  function picklePairTex() {
    return canvasTex(256, 128, (g, w, h) => {
      function slice(cx, cy) {
        g.fillStyle = '#6f9330'; g.beginPath(); g.arc(cx, cy, 56, 0, 7); g.fill();
        g.fillStyle = '#a4c356'; g.beginPath(); g.arc(cx, cy, 48, 0, 7); g.fill();
        g.fillStyle = '#d2e294'; g.beginPath(); g.arc(cx, cy, 35, 0, 7); g.fill();
        g.fillStyle = '#eef5c8'; g.beginPath(); g.ellipse(cx, cy, 17, 12, 0.4, 0, 7); g.fill();
        for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + 0.3; g.fillStyle = '#bdd17a'; g.beginPath(); g.ellipse(cx + Math.cos(a) * 25, cy + Math.sin(a) * 25, 4, 2, a, 0, 7); g.fill(); }
        g.strokeStyle = 'rgba(255,255,255,0.4)'; g.lineWidth = 4; g.beginPath(); g.arc(cx, cy, 44, 3.5, 4.6); g.stroke();
      }
      slice(74, 68); slice(176, 58);
    });
  }
  function makePickleLayer() {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.21), MB(0xffffff, { map: picklePairTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    m.userData.ownTex = m.material.map;
    m.rotation.x = -Math.PI / 2; m.rotation.z = rnd(-0.15, 0.15); return m;
  }

  /* ---- sauce (progressive canvas zigzag) ---- */
  function drawSauceProgress(S, p) {
    const ctx = S.ctx, w = 256, h = 256;
    ctx.clearRect(0, 0, w, h);
    if (p <= 0) return;
    const P = [[0.13, 0.16], [0.85, 0.27], [0.15, 0.44], [0.85, 0.57], [0.2, 0.74], [0.80, 0.85]];
    const pts = [];
    for (let i = 0; i < P.length - 1; i++) {
      const a = P[i], b = P[i + 1], n = 14;
      for (let k = (i === 0 ? 0 : 1); k <= n; k++) pts.push([(a[0] + (b[0] - a[0]) * k / n) * w, (a[1] + (b[1] - a[1]) * k / n) * h]);
    }
    const seg = []; let total = 0;
    for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(d); total += d; }
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    function strokeUpTo(width, color, dy) {
      let r = total * p; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1] + (dy || 0));
      for (let i = 1; i < pts.length && r > 0; i++) {
        const d = seg[i - 1];
        if (r >= d) { ctx.lineTo(pts[i][0], pts[i][1] + (dy || 0)); r -= d; }
        else { const t = r / d; ctx.lineTo(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t + (dy || 0)); r = 0; }
      }
      ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
    }
    strokeUpTo(26, 'rgba(130,56,12,0.35)', 4);
    strokeUpTo(23, '#ff9a3c', 0);
    strokeUpTo(7, '#ffe2aa', -4);
  }
  function updateSauceAnim(dt) {
    const S = V.sauce; if (!S || S.done) return;
    S.t += dt; const p = clamp(S.t / S.dur, 0, 1);
    drawSauceProgress(S, p); S.tex.needsUpdate = true;
    if (p >= 1) { S.done = true; addTopBread(); }
  }
  function addTopBread() {
    let mesh = V.heldTop; V.heldTop = null;
    if (!mesh) mesh = makeBreadLayer();
    else if (mesh.parent) mesh.parent.remove(mesh);
    mesh.position.set(0.45, 0.18, 0.10); mesh.rotation.set(0, 0.15, 0);
    V.toastGroup.add(mesh);
    V.layers.push({ type: 'topBread', mesh: mesh, ty: 0 });
    V.topDrop = { mesh: mesh, t: 0, dur: 0.32, from: new THREE.Vector3(0.45, 0.18, 0.10) };
    layoutBoard();
    sfx('breadDrop');
    // v4 (B-5): sauce is done as soon as the top bread drops — switch to the knife right away, no dead window
    if (G.order && !G.order.served && !G.order.failed) {
      G.order.flags.sauceDone = true;
      if (missingRequired().length === 0 && !G.order.flags.cut && !G.order.flags.cutStarted) selectTool('knife');
      refreshSuggested(); updateHUD(true);
    }
  }
  function updateTopDrop(dt) {
    const td = V.topDrop; if (!td) return;
    td.t += dt; const k = clamp(td.t / td.dur, 0, 1), e = smooth(k);
    const L = V.layers.find(l => l.mesh === td.mesh); const ty = L ? L.ty : 0.1;
    td.mesh.position.set(lerp(td.from.x, 0, e), lerp(td.from.y, ty, e) + Math.sin(k * Math.PI) * 0.04, lerp(td.from.z, 0, e));
    if (k >= 1) {
      td.mesh.position.set(0, ty, 0); V.topDrop = null;
      if (G.order && !G.order.served && !G.order.failed) {
        G.order.flags.sauceDone = true;
        if (missingRequired().length === 0 && !G.order.flags.cut && !G.order.flags.cutStarted) selectTool('knife');
        refreshSuggested(); updateHUD(true);
      }
    }
  }
  function finishTopDropInstant() {
    const td = V.topDrop; if (!td) return;
    const L = V.layers.find(l => l.mesh === td.mesh); const ty = L ? L.ty : 0.1;
    td.mesh.position.set(0, ty, 0); V.topDrop = null;
    if (G.order && !G.order.served && !G.order.failed) G.order.flags.sauceDone = true;
    layoutBoard();
  }
  function finishSauceNow() {
    const S = V.sauce;
    if (S && !S.done) {
      S.t = S.dur; drawSauceProgress(S, 1); S.tex.needsUpdate = true; S.done = true;
      if (!V.layers.some(function (l) { return l.type === 'topBread'; })) addTopBread();
    }
    finishTopDropInstant();
    if (G.order && !G.order.served && !G.order.failed) {
      G.order.flags.sauceDone = true;
      if (missingRequired().length === 0 && !G.order.flags.cut && !G.order.flags.cutStarted) selectTool('knife');
      refreshSuggested(); updateHUD(true);
    }
  }

  /* ---- cut halves ---- */
  function clipMat(mat, plane) {
    if (Array.isArray(mat)) return mat.map(m => clipMat(m, plane));
    const c = mat.clone(); c.clippingPlanes = [plane]; c.clipShadows = true; c.side = THREE.DoubleSide; return c;
  }
  function doCutAction() {
    const center = V.toastGroup.position.clone();
    const n = new THREE.Vector3(0.80, 0, 0.60).normalize();
    const p0 = center.clone(); p0.y = center.y + 0.06;
    const d0 = n.dot(p0);
    const planeA = new THREE.Plane(n.clone(), -d0);
    const planeB = new THREE.Plane(n.clone().negate(), d0);
    const baseChildren = V.toastGroup.children.slice();
    V.halves = [];
    const dirs = [[planeA, 1], [planeB, -1]];
    for (const pair of dirs) {
      const g = new THREE.Group(); g.position.copy(center);
      for (const ch of baseChildren) {
        const c = ch.clone(true);
        c.traverse(o => { if (o.isMesh) { o.material = clipMat(o.material, pair[0]); o.castShadow = true; } });
        g.add(c);
      }
      scene.add(g);
      V.halves.push({ g: g, dir: pair[1], t: 0, done: false });
    }
    V.halvesN = n; V.halvesCenter = center;
    V.toastGroup.visible = false;
  }
  function updateHalves(dt) {
    for (const h of V.halves) {
      if (h.done) continue;
      h.t += dt; const k = clamp(h.t / 0.30, 0, 1), e = easeOut(k);
      h.g.position.copy(V.halvesCenter).addScaledVector(V.halvesN, 0.038 * h.dir * e);
      h.g.rotation.y = 0.085 * h.dir * e;
      if (k >= 1) {
        h.done = true;
        if (V.halves.length && V.halves.every(function (x) { return x.done; })) {
          if (G.order && !G.order.served && !G.order.failed) {
            G.order.flags.cut = true;
            selectTool('wrap');
            refreshSuggested(); updateHUD(true);
          }
        }
      }
    }
  }

  /* ---- wrap pouch ---- */
  function updateWrapAnim(dt) {
    const W = V.wrapAnim; if (!W) return;
    W.t += dt; const k = clamp(W.t / W.dur, 0, 1);
    const s = k < 0.7 ? lerp(0.42, 1.09, easeOut(k / 0.7)) : lerp(1.09, 1, (k - 0.7) / 0.3);
    V.wrap.scale.setScalar(s); V.wrap.rotation.y = lerp(-0.6, 0.04, smooth(k));
    if (k >= 1) {
      V.wrap.scale.setScalar(1); V.wrap.rotation.y = 0.04;
      V.wrapAnim = null; V.wrapHit.visible = true;
      if (G.order && !G.order.served && !G.order.failed) {
        G.order.flags.wrap = true;
        refreshSuggested(); updateHUD(true);
      }
    }
  }

  /* ============================================================
     GAME FLOW · ACTIONS · CUSTOMER · UI · MODALS · LOOP
     ============================================================ */
  const raycaster = new THREE.Raycaster();
  const _ndc = new THREE.Vector2();
  const RING = {};

  function projectPoint(x, y, z) {
    _v3.set(x, y, z).project(camera);
    return { x: (_v3.x * 0.5 + 0.5) * window.innerWidth, y: (-_v3.y * 0.5 + 0.5) * window.innerHeight, z: _v3.z };
  }

  /* ---------------- order helpers (v3: free cooking order + suggested tutorial guide) ---------------- */
  function curStep() { if (!G.order || G.order.served || G.order.failed) return null; return G.order.steps[G.order.idx] || null; }
  function orderNeed(id) { return G.order ? G.order.steps.filter(function (s) { return s.id === id; }).length : 0; }
  function placedOf(type) { return (G.order && G.order.placed && G.order.placed[type]) || 0; }
  function flagOf(name) { return !!(G.order && G.order.flags && G.order.flags[name]); }
  function hasBreadBase() { return V.layers.some(function (l) { return l.type === 'breadBottom'; }); }
  function layerCount(type) { return V.layers.filter(function (l) { return l.type === type; }).length; }

  function guidesActive() {
    return !!G.guideOn || !!(G.order && G.order.newGuide && !G.order.served && !G.order.failed);
  }

  /* What the customer's order still needs before it can be sliced/wrapped/served. Butter is optional. */
  function missingRequired() {
    const miss = [];
    if (!G.order) return miss;
    if (!hasBreadBase()) miss.push('토스트 빵');
    else if (V.items.some(function (i) { return i.type === 'bread' && !i.sent; })) miss.push('식빵 마무리');
    if (orderNeed('egg') > 0 && layerCount('egg') < orderNeed('egg')) miss.push('계란');
    if (orderNeed('ham') > 0 && layerCount('ham') < orderNeed('ham')) miss.push('햄');
    if (orderNeed('cheese') > 0 && layerCount('cheese') < orderNeed('cheese')) miss.push('치즈');
    if (orderNeed('cabbage') > 0 && layerCount('cabbage') < orderNeed('cabbage')) miss.push('양배추');
    if (orderNeed('pickle') > 0 && layerCount('pickle') < orderNeed('pickle')) miss.push('피클');
    if (orderNeed('sauce') > 0 && !(flagOf('sauceDone') && layerCount('topBread') > 0)) miss.push('달콤 소스');
    return miss;
  }

  /* Suggested tutorial step: a gentle hint only — never an action lock. */
  function anyPrepStarted() {
    return placedOf('bread') > 0 || placedOf('egg') > 0 || placedOf('ham') > 0 || placedOf('cheese') > 0 || placedOf('cabbage') > 0 || placedOf('pickle') > 0 || flagOf('sauce');
  }
  function suggestedDone(st) {
    if (!G.order) return true;
    const ord = st.ord || 0;
    switch (st.id) {
      // butter is optional: once the player starts any other prep, the suggested guide moves on
      case 'butter': return flagOf('butter') || anyPrepStarted();
      case 'bread': return placedOf('bread') > ord;
      case 'flip': return placedOf('bread') > 0 && !V.items.some(function (i) { return i.type === 'bread' && !i.flipped; });
      case 'egg': return placedOf('egg') > ord;
      case 'eggflip': return placedOf('egg') > 0 && !V.items.some(function (i) { return i.type === 'egg' && (i.state === 'cooking' || i.state === 'pouring'); });
      case 'ham': return placedOf('ham') > ord;
      case 'cheese': return placedOf('cheese') > ord;
      case 'cabbage': return placedOf('cabbage') > ord;
      case 'pickle': return placedOf('pickle') > ord;
      case 'sauce': return flagOf('sauceDone') && layerCount('topBread') > 0;
      case 'cut': return flagOf('cut');
      case 'wrap': return flagOf('wrap');
      case 'serve': return !!G.order.served;
    }
    return false;
  }
  function refreshSuggested() {
    if (!G.order || G.order.served || G.order.failed) return;
    let moved = false;
    while (G.order.idx < G.order.steps.length && suggestedDone(G.order.steps[G.order.idx])) { G.order.idx++; moved = true; }
    G.stepIdx = G.order.idx;
    if (moved) {
      const st = curStep();
      if (guidesActive() && st && st.tool && st.tool !== 'none') selectTool(st.tool);
      updateHUD(true);
    }
  }
  function onStepEnter() {
    const st = curStep();
    if (!st) return;
    if (st.tool && st.tool !== 'none') selectTool(st.tool);
  }
  function selectTool(t) {
    if (!t || t === 'none') return;
    G.tool = t;
    document.querySelectorAll('.toolBtn').forEach(function (b) { b.classList.toggle('active', b.dataset.tool === t); });
  }

  /* ---------------- action implementations ---------------- */
  function doButter() {
    if (!G.order) return;
    if (flagOf('butter')) { hint('버터는 이미 녹았어요'); return; }
    selectTool('butter'); sfx('butter');
    // v4: butter only on the two griddle zones actually used by the recipe (bread zone + egg zone) — no unused 3rd blob
    const spots = [[-1.06, 0.41], [-0.30, 0.42]];
    for (let i = 0; i < spots.length; i++) { spawnButter(spots[i], i); puffSteam(spots[i][0], TOP_Y + 0.06, spots[i][1], false); }
    floatWorld('치이익~', -0.5, TOP_Y + 0.14, 0.45, 'sfx');
    G.order.flags.butter = true;
    refreshSuggested(); updateHUD(true);
  }
  function doBread() {
    if (!G.order) return;
    if (orderNeed('bread') <= 0) { hint('이 주문에는 식빵이 없어요'); return; }
    if (placedOf('bread') >= orderNeed('bread')) { hint('식빵은 이미 다 올렸어요'); return; }
    if (V.items.some(function (i) { return i.type === 'bread'; })) { hint('식빵이 이미 철판 위에 있어요'); return; }
    G.order.placed.bread++;
    sfx('breadDrop');
    newBread('breadA', 0); newBread('breadB', 0.11);
    floatWorld('식빵 2장 쏙!', -1.1, TOP_Y + 0.22, 0.42, 'sfx');
    refreshSuggested(); updateHUD(true);
  }
  function doEggAction() {
    if (!G.order) return;
    if (orderNeed('egg') <= 0) { hint('이 주문에는 계란이 없어요'); return; }
    if (placedOf('egg') >= orderNeed('egg')) { hint('계란은 이미 올라가 있어요!'); return; }
    if (V.items.some(function (i) { return i.type === 'egg'; })) { hint('계란은 이미 철판 위에 있어요!'); return; }
    G.order.placed.egg++;
    selectTool('egg'); sfx('eggDrop');
    newEgg();
    floatWorld('옥수수 계란 콰당!', SLOT.egg[0], TOP_Y + 0.26, SLOT.egg[1], 'sfx');
    refreshSuggested(); updateHUD(true);
  }
  function flipEgg(it) {
    if (it.state === 'pouring') { hint('계란이 철판에 부어지는 중이에요'); return; }
    if (it.state !== 'cooking') { hint('이미 뒤집었어요! 곧 다 익어요'); return; }
    // v3 free order: flip any landed egg independently at any time
    it.state = 'flipping'; it.flipT = 0;
    sfx('flip'); floatWorld('탁!', it.group.position.x, TOP_Y + 0.25, it.group.position.z, 'sfx');
    refreshSuggested();
  }
  function doHamAction() {
    if (!G.order) return;
    if (orderNeed('ham') <= 0) { hint('이 주문에는 햄이 없어요'); return; }
    if (placedOf('ham') >= orderNeed('ham')) { hint('햄은 이미 다 올렸어요'); return; }
    const active = V.items.filter(function (i) { return i.type === 'ham'; });
    if (active.length >= 2) { hint('햄 자리가 가득 찼어요'); return; }
    const used = active.map(function (i) { return i.slotKey; });
    const slot = used.indexOf('ham1') < 0 ? 'ham1' : 'ham2';
    G.order.placed.ham++;
    newHam(slot);
    floatWorld('햄 올려요~', SLOT[slot][0], TOP_Y + 0.16, SLOT[slot][1], 'sfx');
    refreshSuggested(); updateHUD(true);
  }
  function doCheeseAction() {
    if (!G.order) return;
    if (orderNeed('cheese') <= 0) { hint('이 주문에는 치즈가 없어요'); return; }
    if (placedOf('cheese') >= orderNeed('cheese')) { hint('치즈는 이미 다 올렸어요'); return; }
    const active = V.items.filter(function (i) { return i.type === 'cheese'; });
    if (active.length >= 2) { hint('치즈 자리가 가득 찼어요'); return; }
    const used = active.map(function (i) { return i.slotKey; });
    const slot = used.indexOf('cheese1') < 0 ? 'cheese1' : 'cheese2';
    G.order.placed.cheese++;
    newCheese(slot);
    floatWorld('치즈 올려요~', SLOT[slot][0], TOP_Y + 0.16, SLOT[slot][1], 'sfx');
    refreshSuggested(); updateHUD(true);
  }
  function doCabbageAction() {
    if (!G.order) return;
    if (orderNeed('cabbage') <= 0) { hint('이 주문에는 양배추가 없어요'); return; }
    if (placedOf('cabbage') >= orderNeed('cabbage')) { hint('양배추는 이미 올렸어요'); return; }
    if (!hasBreadBase()) { hint('먼저 식빵을 접시에 올려야 토핑을 얹어요'); return; }
    G.order.placed.cabbage++;
    sfx('cabbage');
    const ghost = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), M(0xffffff, { map: V.tex.cabbage }));
    ghost.scale.set(0.17, 0.062, 0.15); ghost.castShadow = true; ghost.userData.ghost = true;
    scene.add(ghost); ghost.position.set(PAN.cabbage[0], 1.02, PAN.cabbage[1]);
    floatWorld('양배추 듬뿍!', PAN.cabbage[0], 1.16, PAN.cabbage[1], 'sfx');
    fly(ghost, ghost.position, new THREE.Vector3(BOARD.x, boardTopY() + 0.07, BOARD.z), 0.3, 0.16, {
      onDone: function () { scene.remove(ghost); addLayer('cabbage', makeCabbageLayer()); sfx('cabbage'); refreshSuggested(); updateHUD(true); }
    });
    refreshSuggested(); updateHUD(true);
  }
  function doPickleAction() {
    if (!G.order) return;
    if (orderNeed('pickle') <= 0) { hint('이 주문에는 피클이 없어요'); return; }
    if (placedOf('pickle') >= orderNeed('pickle')) { hint('피클은 이미 올렸어요'); return; }
    if (!hasBreadBase()) { hint('먼저 식빵을 접시에 올려야 토핑을 얹어요'); return; }
    G.order.placed.pickle++;
    sfx('pickle');
    const g = new THREE.Group(); g.userData.ghost = true; scene.add(g);
    const mP = MP(0xffffff, { map: V.tex.pickle, shin: 46 });
    for (const dx of [-0.085, 0.085]) { const c = cyl(0.075, 0.075, 0.014, mP, dx, 0, 0, g, 18); c.castShadow = true; }
    g.position.set(PAN.pickle[0], 1.02, PAN.pickle[1]);
    floatWorld('피클 톡톡!', PAN.pickle[0], 1.16, PAN.pickle[1], 'sfx');
    fly(g, g.position, new THREE.Vector3(BOARD.x, boardTopY() + 0.06, BOARD.z), 0.3, 0.16, {
      onDone: function () { scene.remove(g); addLayer('pickle', makePickleLayer()); sfx('pickle'); refreshSuggested(); updateHUD(true); }
    });
    refreshSuggested(); updateHUD(true);
  }
  function doSauceAction() {
    if (!G.order) return;
    if (flagOf('cut') || flagOf('cutStarted')) {
      if (flagOf('cut')) doWrapAction(); else hint('이미 자르는 중이에요');
      return;
    }
    const already = flagOf('sauce') || flagOf('sauceDone') || V.layers.some(function (l) { return l.type === 'sauce'; }) || !!V.sauce;
    if (already) {
      // v4 (B-5): no dead "소스는 이미 뿌렸어요" window — finish the pour/drop instantly and chain into the next step
      finishSauceNow();
      const miss = missingRequired();
      if (!miss.length) { doCutActionStart(); return; }
      hint('빠진 재료: ' + miss.join(', '));
      return;
    }
    if (orderNeed('sauce') <= 0) { hint('이 주문에는 소스가 없어요'); return; }
    if (!hasBreadBase()) { hint('먼저 식빵을 접시에 올려야 소스를 뿌려요'); return; }
    G.order.flags.sauce = true;
    selectTool('sauce'); sfx('sauce');
    floatWorld('달콤 소스 쭉-', BOARD.x, BOARD.y + 0.3, BOARD.z, 'sfx');
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256;
    const ctx = cv.getContext('2d');
    const tex = new THREE.CanvasTexture(cv); tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 4;
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.98, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.43, 0.43), mat); mesh.rotation.x = -Math.PI / 2;
    V.sauce = { ctx: ctx, tex: tex, mesh: mesh, t: 0, dur: 0.55, done: false };
    addLayer('sauce', mesh);
  }
  function doCutActionStart() {
    if (!G.order) return;
    if (flagOf('cut') || flagOf('cutStarted')) { hint('이미 잘랐어요'); return; }
    // v4 (B-5): if sauce / top-bread drop is still animating, snap it to done so an immediate knife tap works
    if (V.sauce && !V.sauce.done) finishSauceNow();
    if (V.topDrop) finishTopDropInstant();
    const miss = missingRequired();
    if (miss.length) { sfx('deny'); hint('빠진 재료: ' + miss.join(', ')); return; }
    G.order.flags.cutStarted = true;
    selectTool('knife'); sfx('cut');
    floatWorld('슥-', BOARD.x, BOARD.y + 0.3, BOARD.z, 'sfx');
    doCutAction();
  }
  function doWrapAction() {
    if (!G.order) return;
    if (flagOf('wrapStarted')) {
      if (V.wrapAnim) hint('포장 중이에요! 바로 서빙할 수 있어요');
      else if (V.wrap.visible) hint('이미 포장했어요 — 바로 서빙해요');
      return;
    }
    const miss = missingRequired();
    if (miss.length) { sfx('deny'); hint('빠진 재료: ' + miss.join(', ')); return; }
    if (!flagOf('cut')) { hint('먼저 칼로 반으로 잘라요'); return; }
    G.order.flags.wrapStarted = true;
    G.order.flags.wrap = true;      // v4 (B-3): toast says "예쁘게 포장 완료!" now, so serving must work from this instant
    V.wrapUid = G.order.uid;
    selectTool('wrap'); sfx('wrap');
    for (const h of V.halves) { scene.remove(h.g); disposeObject3D(h.g, false); }
    V.halves = []; V.toastGroup.visible = false;
    floatWorld('예쁘게 포장 완료!', BOARD.x, BOARD.y + 0.34, BOARD.z, 'sfx');
    V.wrap.position.set(BOARD.x, BOARD_TOP_Y + BOARD_LAYER_GAP, BOARD.z);
    V.wrap.visible = true; V.wrap.scale.setScalar(0.42); V.wrap.rotation.set(0, -0.6, 0);
    V.wrapAnim = { t: 0, dur: 0.42 };
    refreshSuggested(); updateHUD(true);
  }
  function finishWrapInstant() {
    const W = V.wrapAnim; if (!W) return;
    V.wrapAnim = null;
    V.wrap.scale.setScalar(1); V.wrap.rotation.set(0, 0.04, 0); V.wrapHit.visible = true;
    if (G.order && !G.order.served && !G.order.failed) G.order.flags.wrap = true;
    refreshSuggested(); updateHUD(true);
  }
  function doServeAction() {
    if (!G.order || G.order.served || G.order.failed) return;
    if (flagOf('serve')) return;
    if (V.wrapAnim) finishWrapInstant();   // v4 (B-3): accept the serve tap immediately while the wrap pop is still animating
    if (!flagOf('wrap') || !V.wrap.visible) { hint('먼저 포장지로 싸요'); return; }
    // v4 (B-2): only the wrapped toast made for the customer currently at the window can be served
    if (V.wrapUid !== G.order.uid) { hint('이전 손님의 토스트예요 — 새 주문을 만들어 주세요'); return; }
    G.order.flags.serve = true;
    G.order.idx = G.order.steps.length; G.stepIdx = G.order.idx;
    sfx('serve');
    floatWorld('창가로 슝~', BOARD.x, BOARD.y + 0.34, BOARD.z, 'sfx');
    updateHUD(true);
    const wrapped = V.wrap;
    fly(wrapped, new THREE.Vector3(BOARD.x, BOARD_TOP_Y + BOARD_LAYER_GAP, BOARD.z), new THREE.Vector3(CUST_BASE.x + 0.12, 1.36, -1.42), 0.5, 0.36, {
      spinY: 0.45,
      onDone: function () {
        wrapped.visible = false; V.wrapHit.visible = false; V.wrapUid = null;
        serveReward();
        if (V.cust) { setFace('happy'); V.custPhase = 'happy'; V.custT = 0; heartsAt(); }
        after(1.95, function () { if (V.cust) { V.custPhase = 'leave'; V.custT = 0; } });
        after(2.4, function () { clearGriddle(); clearBoard(); G.order = null; updateHUD(true); });
        after(3.0, function () { if (G.started && !G.paused) startOrder(); });
      }
    });
  }

  /* ---------------- tap handling ---------------- */
  function handleTap(cx, cy) {
    if (!G.started || G.paused || G.memoOpen || !camera) return;
    _ndc.x = (cx / window.innerWidth) * 2 - 1;
    _ndc.y = -(cy / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(_ndc, camera);
    let hits;
    try { hits = raycaster.intersectObjects(scene.children, true); } catch (e) { hits = []; }
    let item = null; const named = [];
    for (let i = 0; i < hits.length; i++) {
      const h = hits[i];
      if (h.distance > 5.2) break;
      let o = h.object, isItem = null, nm = null;
      while (o) { if (!isItem && o.userData.item) isItem = o.userData.item; if (!nm && o.userData.target) nm = o.userData.target; o = o.parent; }
      if (isItem && !item) item = isItem;
      if (nm && named.indexOf(nm) < 0) named.push(nm);
    }
    if (item && V.items.indexOf(item) < 0) item = null;
    dispatch(item, named);
  }
  function dispatch(item, named) {
    if (!G.order || G.order.served || G.order.failed) { if (!G.order) hint('다음 손님을 기다리는 중…'); return; }
    const has = n => named.indexOf(n) >= 0;

    // ingredient pans are ALWAYS live — place bread / egg / ham / cheese / toppings in any order
    // use the nearest ray hit order so adjacent pans never steal each other's taps
    for (const n of named) {
      if (n === 'pan:bread') { doBread(); return; }
      if (n === 'pan:ham') { doHamAction(); return; }
      if (n === 'pan:cheese') { doCheeseAction(); return; }
      if (n === 'pan:cabbage') { doCabbageAction(); return; }
      if (n === 'pan:pickle') { doPickleAction(); return; }
    }

    // wrapped toast or the waiting customer → serve
    if (has('customer')) { if (V.wrap.visible || flagOf('wrap')) doServeAction(); else hint('포장이 끝나면 손님에게 서빙해요'); return; }
    if (V.wrap.visible && has('board')) { doServeAction(); return; }

    // item under the finger → flip bread / egg / ham independently at any time with the spatula
    if (item) {
      if (item.type === 'bread') { if (!flipSlice(item)) hint(item.flipped ? '이미 뒤집었어요! 뒷면을 굽는 중이에요' : '아직 뒤집을 수 없어요'); return; }
      if (item.type === 'egg') { flipEgg(item); return; }
      if (item.type === 'ham') { if (!flipHam(item) && item.state === 'cooking') hint(item.flipped ? '이미 뒤집었어요!' : '햄은 아직 뒤집을 수 없어요'); return; }
      if (item.type === 'cheese') { hint('치즈는 철판에서 알아서 녹아요'); return; }
    }

    // flat griddle: selected tool decides butter / egg pour / spatula flips
    if (has('griddle')) {
      if (G.tool === 'egg') { doEggAction(); return; }
      if (G.tool === 'butter') { doButter(); return; }
      if (G.tool === 'spatula') {
        let any = false;
        for (const it of V.items) {
          if (!it.landed || it.sent) continue;
          if (it.type === 'bread' && !it.flipped && it.state === 'cooking') { flipSlice(it); any = true; }
          else if (it.type === 'egg' && !it.flipped && it.state === 'cooking') { flipEgg(it); any = true; }
          else if (it.type === 'ham' && !it.flipped && it.state === 'cooking') { flipHam(it); any = true; }
        }
        if (!any) hint('뒤집을 재료가 아직 없어요');
        return;
      }
      hint('철판에서는 버터·계란국자·뒤집개 도구를 선택해 주세요');
      return;
    }

    // wooden assembly board: sauce → knife slice → wrap → serve (each gated only by real requirements)
    if (has('board')) {
      if (V.wrap.visible) { doServeAction(); return; }
      if (flagOf('cut') || flagOf('cutStarted') || V.halves.length) {
        if (flagOf('cut')) {
          if (G.tool === 'wrap' || G.tool === 'knife') doWrapAction();
          else hint('포장지 도구를 선택해 주세요');
        } else hint('자르는 중이에요');
        return;
      }
      if (!hasBreadBase()) {
        if (G.tool === 'knife' || G.tool === 'wrap') hint('빠진 재료: ' + missingRequired().join(', '));
        else if (G.tool === 'sauce') hint('먼저 식빵을 접시에 올려야 소스를 뿌려요');
        else hint('먼저 식빵을 통에서 꺼내 접시에 올려 주세요');
        return;
      }
      if (G.tool === 'sauce') { doSauceAction(); return; }
      if (G.tool === 'knife') { doCutActionStart(); return; }
      if (G.tool === 'wrap') { doWrapAction(); return; }
      const needSauce = orderNeed('sauce') > 0 && !(flagOf('sauce') || flagOf('sauceDone')) && !V.layers.some(function (l) { return l.type === 'sauce'; });
      hint(needSauce ? '소스통 도구를 선택해 주세요' : '칼 도구를 선택해 주세요');
      return;
    }
  }

  /* ---------------- orders ---------------- */
  function disposeObject3D(obj, ownTexOnly) {
    if (!obj) return;
    obj.traverse(function (o) {
      if (o.geometry) { try { o.geometry.dispose(); } catch (e) { } }
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach(function (m) {
          if (!m) return;
          try { if (ownTexOnly && o.userData && o.userData.ownTex && o.userData.ownTex === m.map) m.map.dispose(); } catch (e) { }
          try { m.dispose(); } catch (e) { }
        });
      }
    });
  }
  function clearGriddle() {
    for (const it of V.items) {
      scene.remove(it.group); disposeObject3D(it.group, false);
      if (it.shadow) { scene.remove(it.shadow); try { it.shadow.geometry.dispose(); } catch (e) { } }
      if (it.ringEl) it.ringEl.style.display = 'none';
    }
    for (const f of V.flyers) { if (f.obj && f.obj !== V.wrap && f.obj.userData && f.obj.userData.ghost) { scene.remove(f.obj); disposeObject3D(f.obj, true); } }
    V.flyers = []; V.flips = []; V.shakes = []; V.items = [];
    V._shadowSeq = 0;
    for (const b of V.butters) { scene.remove(b.g); disposeObject3D(b.g, false); }
    V.butters = [];
  }
  function clearBoard() {
    while (V.toastGroup.children.length) { const ch = V.toastGroup.children[0]; V.toastGroup.remove(ch); disposeObject3D(ch, true); }
    V.toastGroup.visible = true;
    for (const h of V.halves) { scene.remove(h.g); disposeObject3D(h.g, true); }
    V.halves = []; V.layers = [];
    V.wrap.visible = false; V.wrapHit.visible = false; V.wrap.scale.setScalar(1); V.wrap.rotation.set(0, 0, 0);
    V.wrapUid = null;
    if (V.sauce) {
      try { if (V.sauce.tex) V.sauce.tex.dispose(); } catch (e) { }
      try { if (V.sauce.mesh) { V.sauce.mesh.geometry.dispose(); (Array.isArray(V.sauce.mesh.material) ? V.sauce.mesh.material : [V.sauce.mesh.material]).forEach(function (m) { if (m) m.dispose(); }); } } catch (e) { }
    }
    V.sauce = null; V.topDrop = null; V.wrapAnim = null; V.heldTop = null;
  }
  function startOrder(forceMenuId) {
    clearGriddle(); clearBoard(); V.topDrop = null;
    G.stepLock = false;
    const avail = Object.keys(MENUS).map(k => MENUS[k]).filter(m => !m.need || G.up[m.need] > 0);
    let pool = avail.slice();
    if (!forceMenuId && G.lastMenuId && pool.length > 1) pool = pool.filter(m => m.id !== G.lastMenuId);
    let menu;
    if (forceMenuId) menu = avail.filter(function (m) { return m.id === forceMenuId; })[0];
    if (!menu) {
      const sig = pool.filter(m => m.id === 'hamspecial')[0];
      if (sig && Math.random() < 0.42) menu = sig; else menu = pool[Math.floor(Math.random() * pool.length)];
    }
    G.lastMenuId = menu.id;
    const occ = {};
    const steps = menu.steps.map(function (id) { const o = occ[id] || 0; occ[id] = o + 1; return Object.assign({ id: id, ord: o }, STEP_DEF[id]); });
    const need = { butter: occ.butter || 0, bread: occ.bread || 0, egg: occ.egg || 0, ham: occ.ham || 0, cheese: occ.cheese || 0, cabbage: occ.cabbage || 0, pickle: occ.pickle || 0, sauce: occ.sauce || 0, cut: occ.cut || 0, wrap: occ.wrap || 0, serve: occ.serve || 0 };
    const placed = { bread: 0, egg: 0, ham: 0, cheese: 0, cabbage: 0, pickle: 0 };
    const flags = { butter: false, sauce: false, sauceDone: false, cutStarted: false, cut: false, wrapStarted: false, wrap: false, serve: false };
    // v4: first appearance of a newly unlocked recipe → one-time guide for that recipe only
    let newGuide = false;
    if (!Array.isArray(G.seenMenus)) G.seenMenus = ['hamcheese', 'hamspecial'];
    if (G.seenMenus.indexOf(menu.id) < 0) {
      G.seenMenus.push(menu.id);
      newGuide = true;
      save();
      if (G.started && !G.paused) showToast('✨ 새 메뉴 「' + menu.name + '」 첫 등장! 이번 주문만 가이드로 순서를 보여드려요', 2400);
    }
    V.wrapUid = null;
    PENDING_SNAP = null;
    G.order = { uid: ++ORDER_UID, menu: menu, steps: steps, idx: 0, patience: maxPatience(), maxPatience: maxPatience(), served: false, failed: false, need: need, placed: placed, flags: flags, burnt: false, burntCount: 0, newGuide: newGuide, restored: false };
    G.stepIdx = 0;
    G.custIdx = (G.custIdx == null) ? 0 : (G.custIdx + 1) % V.customers.length;
    V.customers.forEach(function (c, i) {
      c.g.visible = (i === G.custIdx);
      if (i === G.custIdx) {
        V.cust = c;
        c.g.position.set(CUST_BASE.x + 0.75, CUST_BASE.y - 1.45, CUST_BASE.z);
        c.g.rotation.set(0, -0.4, 0);
        c.g.scale.setScalar(1);
        c.head.rotation.set(0, 0, 0);
      }
    });
    if (!V.cust) V.cust = V.customers[G.custIdx];
    setFace('idle'); V._face = 'idle';
    V.custPhase = 'enter'; V.custT = 0;
    G.tool = 'butter'; selectTool('butter');
    onStepEnter();
    pulseEl('orderPill', 'pop');
    closeRecipe();
    updateHUD(true);
    save();
  }

  /* v4: order & cooking snapshot for WebGL context-loss recovery / reload resume */
  function snapshotOrder() {
    if (!G.order || G.order.served || G.order.failed || G.order.flags.serve) return null;
    try {
      return {
        id: G.order.menu.id,
        patience: Math.max(1, Math.round(G.order.patience * 10) / 10),
        idx: G.order.idx,
        placed: Object.assign({}, G.order.placed),
        flags: Object.assign({}, G.order.flags),
        burnt: !!G.order.burnt,
        custIdx: (G.custIdx == null ? 0 : G.custIdx),
        items: V.items.filter(function (it) { return !it.sent; }).map(function (it) {
          return { type: it.type, slotKey: it.slotKey || null, prog: Math.round(it.prog * 1000) / 1000, prog2: Math.round((it.prog2 || 0) * 1000) / 1000,
            flipped: !!it.flipped, state: it.state, age: Math.round((it.age || 0) * 100) / 100, burnt: !!it.burnt };
        }),
        layers: V.layers.map(function (l) { return l.type; }),
        cut: !!flagOf('cut'),
        wrapped: !!(V.wrap.visible && V.wrapUid === G.order.uid && !V.wrapAnim),
        wrapAnim: !!(V.wrap.visible && V.wrapUid === G.order.uid && V.wrapAnim),
        saucePartial: (V.sauce && !V.sauce.done) ? clamp(V.sauce.t / V.sauce.dur, 0, 1) : null,
        savedAt: Date.now()
      };
    } catch (e) { return null; }
  }
  function cancelFlyFor(obj) {
    for (let i = V.flyers.length - 1; i >= 0; i--) if (V.flyers[i].obj === obj) V.flyers.splice(i, 1);
  }
  function makeLayerForRestore(type) {
    if (type === 'breadBottom' || type === 'topBread') return makeBreadLayer();
    if (type === 'egg') return makeEggLayer();
    if (type === 'ham') return makeHamLayer();
    if (type === 'cheese') return makeCheeseLayer();
    if (type === 'cabbage') return makeCabbageLayer();
    if (type === 'pickle') return makePickleLayer();
    return null;
  }
  function restoreOrderFromSnap(snap) {
    if (!snap || !MENUS[snap.id]) return false;
    try {
      const menu = MENUS[snap.id];
      clearGriddle(); clearBoard();
      for (const s of V.steams) { s.alive = false; s.sp.visible = false; }
      G.stepLock = false;
      G.lastMenuId = menu.id;
      const occ = {};
      const steps = menu.steps.map(function (id) { const o = occ[id] || 0; occ[id] = o + 1; return Object.assign({ id: id, ord: o }, STEP_DEF[id]); });
      const need = { butter: occ.butter || 0, bread: occ.bread || 0, egg: occ.egg || 0, ham: occ.ham || 0, cheese: occ.cheese || 0, cabbage: occ.cabbage || 0, pickle: occ.pickle || 0, sauce: occ.sauce || 0, cut: occ.cut || 0, wrap: occ.wrap || 0, serve: occ.serve || 0 };
      const placed = Object.assign({ bread: 0, egg: 0, ham: 0, cheese: 0, cabbage: 0, pickle: 0 }, snap.placed || {});
      const flags = Object.assign({ butter: false, sauce: false, sauceDone: false, cutStarted: false, cut: false, wrapStarted: false, wrap: false, serve: false }, snap.flags || {});
      flags.serve = false;
      const maxP = maxPatience();
      const uid = ++ORDER_UID;
      const pat = clamp(+snap.patience || maxP, 1, maxP);
      G.order = { uid: uid, menu: menu, steps: steps, idx: clamp(snap.idx | 0, 0, steps.length), patience: pat, maxPatience: maxP,
        served: false, failed: false, need: need, placed: placed, flags: flags,
        burnt: !!snap.burnt, burntCount: snap.burnt ? 1 : 0, newGuide: false, restored: true };
      // customer standing at the window (no enter animation)
      G.custIdx = clamp(typeof snap.custIdx === 'number' ? snap.custIdx : 0, 0, Math.max(0, V.customers.length - 1));
      V.customers.forEach(function (c, i) {
        const on = (i === G.custIdx);
        c.g.visible = on;
        if (on) { c.g.position.set(CUST_BASE.x, CUST_BASE.y, CUST_BASE.z); c.g.rotation.set(0, 0, 0); c.g.scale.setScalar(1); c.head.rotation.set(0, 0, 0); }
      });
      V.cust = V.customers[G.custIdx] || null;
      setFace('idle'); V._face = 'idle';
      V.custPhase = 'idle'; V.custT = 0;
      if (flags.butter) { const spots = [[-1.06, 0.41], [-0.30, 0.42]]; for (let i = 0; i < spots.length; i++) spawnButter(spots[i], i); }
      // board layers (rebuilt in stored order; sauce restored with its progress)
      const layerTypes = Array.isArray(snap.layers) ? snap.layers : [];
      for (const type of layerTypes) {
        if (type === 'sauce') {
          const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256;
          const ctx = cv.getContext('2d');
          const tex = new THREE.CanvasTexture(cv); tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 4;
          const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.98, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
          const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.43, 0.43), mat); mesh.rotation.x = -Math.PI / 2;
          const sp = (snap.saucePartial != null && !flags.sauceDone) ? clamp(+snap.saucePartial || 0.5, 0.05, 1) : 1;
          const S = { ctx: ctx, tex: tex, mesh: mesh, t: 0.55 * sp, dur: 0.55, done: sp >= 1 };
          drawSauceProgress(S, sp); tex.needsUpdate = true;
          V.sauce = S;
          addLayer('sauce', mesh);
        } else {
          const mesh = makeLayerForRestore(type);
          if (mesh) addLayer(type, mesh);
        }
      }
      if (placed.bread >= 1 && layerTypes.indexOf('breadBottom') >= 0 && layerTypes.indexOf('topBread') < 0 && !V.heldTop) {
        const m = makeBreadLayer(); m.position.set(0.45, LAYER_H.breadBottom / 2, 0.10); m.rotation.y = 0.15;
        V.toastGroup.add(m); V.heldTop = m;
      }
      if (flags.sauceDone && layerTypes.indexOf('topBread') < 0 && layerTypes.indexOf('sauce') >= 0) {
        const mesh = makeBreadLayer(); addLayer('topBread', mesh);
      }
      if (snap.cut || flags.cut) {
        flags.cut = true;
        if (V.toastGroup.children.length && !V.halves.length) {
          doCutAction();
          for (const h of V.halves) {
            h.t = 0.30; h.done = true;
            h.g.position.copy(V.halvesCenter).addScaledVector(V.halvesN, 0.038 * h.dir);
            h.g.rotation.y = 0.085 * h.dir;
          }
        }
      }
      if (snap.wrapped || snap.wrapAnim || flags.wrap) {
        flags.wrap = true; flags.wrapStarted = true;
        for (const h of V.halves) { scene.remove(h.g); disposeObject3D(h.g, false); }
        V.halves = []; V.toastGroup.visible = false;
        V.wrap.position.set(BOARD.x, BOARD_TOP_Y + BOARD_LAYER_GAP, BOARD.z);
        V.wrap.visible = true; V.wrap.scale.setScalar(1); V.wrap.rotation.set(0, 0.04, 0); V.wrapHit.visible = true;
        V.wrapUid = uid; V.wrapAnim = null;
      }
      // items still on the griddle
      const snapItems = Array.isArray(snap.items) ? snap.items : [];
      for (const si of snapItems) {
        let it = null;
        if (si.type === 'bread') {
          const key = si.slotKey === 'breadB' ? 'breadB' : 'breadA';
          it = newBread(key, 0); cancelFlyFor(it.group);
          it.landed = true; it.state = 'cooking'; it.prog = clamp(+si.prog || 0, 0, 1); it.flipped = !!si.flipped;
          it.group.position.set(SLOT[key][0], yOn(SLOT[key][1]), SLOT[key][1]); it.group.rotation.x = -TILT;
          applyBreadColor(it);
        } else if (si.type === 'egg') {
          it = newEgg(); cancelFlyFor(it.group);
          it.landed = true; it.prog = clamp(+si.prog || 0, 0, 1); it.prog2 = clamp(+si.prog2 || 0, 0, 1);
          it.state = (si.state === 'flipping') ? 'side2' : (si.state === 'pouring' ? 'cooking' : si.state);
          if (it.state !== 'cooking' && it.state !== 'side2') it.state = 'cooking';
          it.flipped = it.state === 'side2' ? true : !!si.flipped;
          it.group.position.set(SLOT.egg[0], yOn(SLOT.egg[1]) + EGG_BASE, SLOT.egg[1]);
          it.fill.scale.set(1, 1, 1);
          if (it.state === 'side2') { it.ring.visible = false; it.eggTop.color.setRGB(1, 1 - 0.06 * smooth(it.prog2), 1 - 0.16 * smooth(it.prog2)); }
        } else if (si.type === 'ham') {
          const key = si.slotKey === 'ham2' ? 'ham2' : 'ham1';
          it = newHam(key); cancelFlyFor(it.group);
          it.landed = true; it.prog = clamp(+si.prog || 0, 0, 1); it.flipped = !!si.flipped;
          it.group.position.set(SLOT[key][0], yOn(SLOT[key][1]), SLOT[key][1]); it.group.rotation.x = -TILT;
        } else if (si.type === 'cheese') {
          const key = si.slotKey === 'cheese2' ? 'cheese2' : 'cheese1';
          it = newCheese(key); cancelFlyFor(it.group);
          it.landed = true; it.prog = clamp(+si.prog || 0, 0, 1);
          it.group.position.set(SLOT[key][0], yOn(SLOT[key][1]), SLOT[key][1]); it.group.rotation.x = -TILT;
        }
        if (it) {
          it.age = Math.max(0, +si.age || 0);
          if (si.burnt || it.age >= CFG.burnTime) {
            it.burnt = true;
            if (it.type === 'ham') it.mat.color.setHex(0x6a5144);
            if (it.type === 'egg') it.eggTop.color.setRGB(0.46, 0.4, 0.3);
            if (it.type === 'bread') applyBreadColor(it);
            if (it.type === 'cheese') { it.mat.color.copy(COL_CHEESE_B).multiplyScalar(0.42); }
          }
        }
      }
      G.stepIdx = G.order.idx;
      const st0 = curStep();
      selectTool(st0 && st0.tool && st0.tool !== 'none' ? st0.tool : 'butter');
      PENDING_SNAP = null;
      updateHUD(true); updateGuide(); updateRecipePop();
      return true;
    } catch (err) {
      return false;
    }
  }

  function orderTimeout() {
    if (!G.order || G.order.failed || G.order.served || G.order.flags.serve) return;
    G.order.failed = true; G.stepLock = true;
    sfx('bad'); G.combo = 0; G.missed++;
    showToast('⏰ ' + G.order.menu.name + ' 시간 초과! 손님이 돌아갔어요', 2000);
    const p = projectPoint(CUST_BASE.x, 1.92, -1.84); floatAt('시간 초과 😥', p.x, p.y, 'bad');
    if (V.cust) { setFace('sad'); V.custPhase = 'sad'; V.custT = 0; }
    // v4 (B-2): wipe wrapped toast / halves / board layers / on-griddle food IMMEDIATELY so nothing stale can be served to the next customer
    clearGriddle(); clearBoard();
    updateHUD(true); updateRecipePop();
    save();
    after(0.85, function () { if (V.cust) { V.custPhase = 'leave'; V.custT = 0; } });
    after(1.05, function () { G.order = null; G.stepLock = false; updateHUD(true); });
    after(1.55, function () { if (G.started && !G.paused && !G.order) startOrder(); });
  }
  function serveReward() {
    if (!G.order) return;
    const m = G.order.menu;
    const base = orderPrice(m);
    const comboBefore = G.combo;
    const comboMul = 1 + Math.min(comboBefore, 10) * 0.04;
    const frac = G.order.patience / G.order.maxPatience;
    let tip = frac > 0.5 ? Math.round(base * CFG.tipGood) : (frac > 0.25 ? Math.round(base * CFG.tipMid) : 0);
    const burnt = !!(G.order.burnt || G.order.burntCount);
    if (burnt && tip > 0) tip = Math.max(1, Math.round(tip * 0.5));   // v4: burnt food → small tip cut, still served (no game over)
    const earn = Math.round(base * comboMul) + tip;
    G.combo = comboBefore + 1;
    G.bestCombo = Math.max(G.bestCombo, G.combo);
    G.served++; G.totalSales += earn; G.tips += tip; G.cash += earn;
    G.order.served = true;
    // v2: tutorial (yellow guide ring / tool pulse / label pills) only for the first order
    let guideAutoOff = false;
    if (!G.tutorialDone) { G.tutorialDone = true; if (!G.guideTouched) { G.guideOn = false; guideAutoOff = true; } }
    sfx('cash');
    const p = projectPoint(CUST_BASE.x, 1.32, -1.82);
    floatAt('+' + fmtW(earn), p.x + 88, p.y + 2, 'gold');
    if (tip > 0) floatAt('팁 +' + fmtW(tip) + (frac > 0.5 ? ' ✨빠른 서빙' : ''), p.x + 30, p.y - 26, 'tip');
    if (burnt) floatAt('살짝 탄 맛… 팁 -50%', p.x - 74, p.y - 48, 'bad');
    if (guideAutoOff) setTimeout(function () { if (G.started && !G.memoOpen) showToast('💡 가이드 힌트가 꺼졌어요 — ⏸ 상점 맨 위에서 언제든 다시 켤 수 있어요', 2400); }, 1500);
    pulseEl('cashPill', 'pop'); pulseEl('comboPill', 'pop');
    updateHUD(true);
    save();
  }

  /* ---------------- customer ---------------- */
  function setFace(mode) {
    const c = V.cust; if (!c) return;
    if (mode === 'happy') {
      c.eyesOpen.visible = false; c.eyesHappy.visible = true;
      c.mouthSmile.visible = false; c.mouthOpen.visible = true; c.mouthFlat.visible = false; c.sweat.visible = false;
      c.browL.rotation.z = 0.2; c.browR.rotation.z = -0.2;
    } else if (mode === 'impatient') {
      c.eyesOpen.visible = true; c.eyesHappy.visible = false;
      c.mouthSmile.visible = false; c.mouthOpen.visible = false; c.mouthFlat.visible = true; c.sweat.visible = true;
      c.browL.rotation.z = -0.34; c.browR.rotation.z = 0.34;
    } else if (mode === 'sad') {
      c.eyesOpen.visible = true; c.eyesHappy.visible = false;
      c.mouthSmile.visible = false; c.mouthOpen.visible = false; c.mouthFlat.visible = true; c.sweat.visible = false;
      c.browL.rotation.z = 0.34; c.browR.rotation.z = -0.34;
    } else {
      c.eyesOpen.visible = true; c.eyesHappy.visible = false;
      c.mouthSmile.visible = true; c.mouthOpen.visible = false; c.mouthFlat.visible = false; c.sweat.visible = false;
      c.browL.rotation.z = 0.08; c.browR.rotation.z = -0.08;
    }
    V._face = mode;
  }
  function updateCustomer(dtRaw) {
    const c = V.cust; if (!c) return;
    V.custT += dtRaw;
    const base = c.baseY;
    if (V.custPhase === 'enter') {
      const k = clamp(V.custT / 0.45, 0, 1), e = easeOut(k);
      c.g.position.x = lerp(CUST_BASE.x + 0.75, CUST_BASE.x, e);
      c.g.position.y = lerp(base - 1.45, base, e);
      c.g.rotation.y = lerp(-0.4, 0, e);
      if (k >= 1) { V.custPhase = 'idle'; V.custT = 0; c.g.position.set(CUST_BASE.x, base, CUST_BASE.z); c.g.rotation.y = 0; setFace('idle'); }
    } else if (V.custPhase === 'idle') {
      const st = curStep();
      const frac = (G.order && !G.order.served && !G.order.failed) ? G.order.patience / G.order.maxPatience : 1;
      const imp = frac < 0.28 && !!st;
      if (imp && V._face !== 'impatient') setFace('impatient');
      if (!imp && V._face !== 'idle') setFace('idle');
      const sp = imp ? 6.6 : 2.2;
      c.g.position.x = CUST_BASE.x; c.g.rotation.y = 0;
      c.g.position.y = base + Math.sin(T * sp) * (imp ? 0.016 : 0.011);
      c.head.rotation.z = Math.sin(T * (imp ? 3.2 : 1.1)) * (imp ? 0.05 : 0.03);
      c.head.rotation.y = Math.sin(T * 0.62) * 0.045;
      if (c.blinkT == null) c.blinkT = rnd(1.5, 3.5);
      c.blinkT -= dtRaw;
      if (c.blinkT <= 0) { c.blinkT = rnd(2.2, 4.6); c.blinkPhase = 0.13; }
      if (c.blinkPhase > 0) { c.blinkPhase -= dtRaw; c.eyesOpen.scale.y = c.blinkPhase > 0.065 ? 0.15 : 0.6; if (c.blinkPhase <= 0) c.eyesOpen.scale.y = 1; }
      else c.eyesOpen.scale.y = 1;
      if (c.sweat.visible) c.sweat.position.y = 0.12 - ((T * 0.55) % 1) * 0.07;
    } else if (V.custPhase === 'happy') {
      const k = clamp(V.custT / 1.8, 0, 1);
      c.g.position.x = CUST_BASE.x;
      c.g.position.y = base + Math.abs(Math.sin(k * Math.PI * 3)) * 0.09 * (1 - k * 0.35);
      c.head.rotation.z = Math.sin(k * Math.PI * 4) * 0.08;
      c.head.rotation.y = 0;
      if (k >= 1) { c.g.position.y = base; c.head.rotation.z = 0; V.custPhase = 'idle'; V.custT = 0; }
    } else if (V.custPhase === 'sad') {
      c.g.position.y = base; c.g.position.x = CUST_BASE.x;
      c.head.rotation.z = Math.sin(T * 14) * 0.04;
    } else if (V.custPhase === 'leave') {
      const k = clamp(V.custT / 0.42, 0, 1), e = smooth(k);
      c.g.position.y = base - e * 1.55; c.g.position.x = CUST_BASE.x + e * 0.45; c.g.rotation.y = e * 0.35;
      if (k >= 1) { c.g.visible = false; V.custPhase = 'hidden'; if (V.cust === c) V.cust = null; }
    }
  }

  /* ---------------- floats · toast ---------------- */
  let toastTimer = null;
  function showToast(msg, ms) {
    const el = $('toast'); if (!el) return;
    el.textContent = msg; el.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('on'); }, ms || 1500);
  }
  function hint(msg) { showToast(msg); }
  function floatAt(text, x, y, cls) {
    const el = document.createElement('div'); el.className = 'floatTxt ' + (cls || '');
    el.textContent = text; el.style.left = x.toFixed(1) + 'px'; el.style.top = y.toFixed(1) + 'px';
    $('floats').appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 2150);
  }
  function floatWorld(text, wx, wy, wz, cls) { const p = projectPoint(wx, wy, wz); floatAt(text, p.x, p.y, cls); }
  function heartsAt() {
    const p = projectPoint(CUST_BASE.x, 1.52, -1.8);
    const offs = [-96, -62, 64, 100];
    for (let i = 0; i < 4; i++) {
      (function (i) {
        setTimeout(function () { floatAt(i % 2 ? '💛' : '❤️', p.x + offs[i] + rnd(-10, 10), p.y - 6 + rnd(-8, 8), 'heart'); }, i * 130);
      })(i);
    }
  }
  function pulseEl(id, cls) {
    const el = $(id); if (!el) return;
    el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
    setTimeout(function () { el.classList.remove(cls); }, 360);
  }

  /* ---------------- HUD · guide rings ---------------- */
  function updateHUD(force) {
    const cashStr = fmtW(G.cash);
    if (force || V._cashStr !== cashStr) { V._cashStr = cashStr; $('cashTxt').textContent = cashStr; }
    const comboS = 'x' + G.combo;
    if (force || V._comboStr !== comboS) { V._comboStr = comboS; $('comboTxt').textContent = comboS; $('comboPill').classList.toggle('hot', G.combo >= 3); }
    let nm, waiting = true, frac = 1;
    if (G.order && !G.order.served && !G.order.failed) { nm = G.order.menu.name; waiting = false; frac = clamp(G.order.patience / G.order.maxPatience, 0, 1); }
    else if (G.order && G.order.served) { nm = G.order.menu.name + '  ✓ 서빙!'; waiting = true; frac = 0; }
    else nm = G.started ? '다음 손님 준비 중…' : '🥪 골목 철판 토스트';
    if (force || V._orderName !== nm) { V._orderName = nm; $('orderName').textContent = nm; $('orderPill').classList.toggle('waiting', waiting); }
    const fill = $('patFill');
    fill.style.width = (waiting ? 0 : frac * 100).toFixed(1) + '%';
    fill.classList.toggle('warn', !waiting && frac <= 0.5 && frac > 0.25);
    fill.classList.toggle('low', !waiting && frac <= 0.25);
    if (recipeOpen) updateRecipePop();
  }
  function guideTarget() {
    const st = curStep(); if (!st || !G.started) return null;
    switch (st.target) {
      case 'griddle': return { pos: [-0.84, yOn(0.42) + 0.02, 0.42], label: st.label, s: 1.05 };
      case 'panBread': return { pos: [2.08, 1.1, 0.18], label: '식빵 꺼내기', s: 0.86 };
      case 'slices': {
        const it = V.items.filter(i => i.type === 'bread' && !i.flipped && i.landed)[0];
        if (it) return { pos: [it.group.position.x, it.group.position.y + 0.03, it.group.position.z], label: st.label, s: 0.9 };
        return { pos: [-1.06, yOn(0.42) + 0.03, 0.42], label: st.label, s: 0.9 };
      }
      case 'egg': return { pos: [SLOT.egg[0], yOn(SLOT.egg[1]) + 0.03, SLOT.egg[1]], label: st.id === 'eggflip' ? '계란 뒤집기' : '계란 붓기', s: 0.95 };
      case 'panHam': return { pos: [PAN.ham[0], 1.1, PAN.ham[1]], label: '햄 꺼내기', s: 0.82 };
      case 'panCheese': return { pos: [PAN.cheese[0], 1.1, PAN.cheese[1]], label: '치즈 꺼내기', s: 0.82 };
      case 'panCabbage': return { pos: [PAN.cabbage[0], 1.1, PAN.cabbage[1]], label: '양배추 꺼내기', s: 0.82 };
      case 'panPickle': return { pos: [PAN.pickle[0], 1.1, PAN.pickle[1]], label: '피클 꺼내기', s: 0.82 };
      case 'board': return { pos: [BOARD.x, 1.08, BOARD.z], label: st.label, s: 1.0 };
      case 'serve': return { pos: [BOARD.x, 1.16, BOARD.z], label: '창가로 서빙!', s: 1.05 };
    }
    return null;
  }
  function rootRem() {
    const v = parseFloat(getComputedStyle(document.documentElement).fontSize);
    return isFinite(v) && v > 0 ? v : 16;
  }
  function dockTopY() {
    const d = $('dock');
    if (!d) return window.innerHeight - 60;
    const r = d.getBoundingClientRect();
    return r.top > 0 ? r.top : window.innerHeight - 60;
  }
  function placeCookRing(el, wx, wy, wz, prog, label, mode, burnt) {
    const p = projectPoint(wx, wy, wz);
    const rem = rootRem();
    const isTop = el.classList.contains('topRing');
    const ringHalf = (isTop ? 1.8 : 2.35) * rem;
    const y = Math.max(40, p.y);   // the ring stays on the food
    el.style.display = 'block';
    el.style.transform = 'translate(' + p.x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
    el.dataset.anchorY = p.y.toFixed(1);
    el.dataset.clamped = '0';
    el.style.setProperty('--p', clamp(prog, 0, 1).toFixed(3));
    el.style.setProperty('--rc', mode === 'ready' ? '#79e08a' : (mode === 'wait' ? '#9aa0a6' : '#ffd27a'));
    el.classList.toggle('ready', mode === 'ready');
    el.classList.toggle('wait', mode === 'wait');
    el.classList.toggle('burnt', !!burnt);
    const lbl = el.querySelector('.crLbl');
    if (lbl.textContent !== label) lbl.textContent = label;
    // v4: clamp only the label badge's screen-y so it always stays above the bottom tool dock (ring keeps tracking the food)
    const lblH = (isTop ? 0.72 : 0.85) * rem;
    const naturalTop = y + (isTop ? 1.35 : 1.9) * rem;          // CSS .crLbl top: calc(100% - .45rem)
    const dockSafe = dockTopY() - 6;
    if (naturalTop + lblH > dockSafe) {
      lbl.style.top = (dockSafe - lblH - (y - ringHalf)).toFixed(1) + 'px';
      el.dataset.clamped = '1';
    } else {
      lbl.style.top = '';
    }
  }
  function resolveHintOverlaps(gtShown) {
    const gLbl = $('guideLbl');
    if (gLbl) gLbl.style.visibility = '';
    if (!camera) return;
    const entries = [];
    if (gtShown && gLbl && gLbl.textContent) entries.push({ el: gLbl, prio: 1, type: 'guide' });
    const rings = [RING.s0, RING.s1, RING.egg].concat(RING.toppings || []);
    for (const el of rings) {
      if (!el || el.style.display === 'none') continue;
      const lbl = el.querySelector('.crLbl'); if (!lbl) continue;
      lbl.style.marginTop = '0px';
      lbl.style.visibility = '';
      entries.push({ el: lbl, prio: el.classList.contains('ready') ? 3 : 2, type: 'cook' });
    }
    if (!entries.length) return;
    for (const e of entries) e.rect = e.el.getBoundingClientRect();
    entries.sort(function (a, b) { return b.prio - a.prio || (a.type === 'guide' ? 1 : -1); });
    const accepted = [];
    function hits(r, a) { return !(r.right + 4 <= a.left || r.left >= a.right + 4 || r.bottom + 4 <= a.top || r.top >= a.bottom + 4); }
    for (const e of entries) {
      let r = e.rect, hit = null;
      for (const a of accepted) { if (hits(r, a.rect)) { hit = a; break; } }
      if (hit) {
        if (e.type === 'guide') { e.el.style.visibility = 'hidden'; continue; }   // unify duplicate hints: keep the on-food badge, hide the guide label
        let tries = 0;
        while (hit && tries < 5) {
          const shift = Math.ceil((r.bottom - hit.rect.top) + 6);
          const cur = parseFloat(e.el.style.marginTop) || 0;
          e.el.style.marginTop = (cur - shift) + 'px';
          r = e.el.getBoundingClientRect(); e.rect = r; tries++;
          hit = null;
          for (const a of accepted) { if (hits(r, a.rect)) { hit = a; break; } }
        }
        if (hit) { e.el.style.visibility = 'hidden'; continue; }
      }
      accepted.push(e);
    }
  }
  function updateGuide() {
    if (!RING.g) { RING.g = $('guideRing'); RING.gl = $('guideLbl'); RING.s0 = $('ringSlice0'); RING.s1 = $('ringSlice1'); RING.egg = $('ringEgg'); }
    if (!camera) return;
    const st = curStep();
    const guides = guidesActive();   // tutorial hints or one-time guide for a newly unlocked recipe; toggleable in Pause/Shop
    const busy = G.started && !G.paused && !G.memoOpen && !G.stepLock;
    const nextTool = (st && st.tool && st.tool !== 'none') ? st.tool : '';
    // dock classes (cached)
    const key = (G.tool || '') + '|' + nextTool + '|' + (G.stepLock ? 1 : 0) + '|' + (G.started ? 1 : 0) + '|' + (G.paused ? 1 : 0) + '|' + (guides ? 1 : 0) + '|' + (G.memoOpen ? 1 : 0);
    if (V._dockKey !== key) {
      V._dockKey = key;
      const glowTool = (guides && busy && nextTool) ? nextTool : '';
      const suggestTool = (!guides && busy && nextTool && nextTool !== G.tool) ? nextTool : '';
      document.querySelectorAll('.toolBtn').forEach(function (b) {
        b.classList.toggle('active', b.dataset.tool === G.tool);
        b.classList.toggle('glow', b.dataset.tool === glowTool);
        b.classList.toggle('suggest', b.dataset.tool === suggestTool);
      });
    }
    // guide ring + label pill (tutorial / new-recipe guide only)
    const gt = (guides && G.started && !G.paused && !G.memoOpen) ? guideTarget() : null;
    if (gt) {
      const p = projectPoint(gt.pos[0], gt.pos[1], gt.pos[2]);
      const rem = rootRem();
      const maxY = dockTopY() - 8 - (2.6 + 1.15) * rem * gt.s;
      const gy = Math.max(40, Math.min(p.y, maxY));
      RING.g.style.display = 'block';
      RING.g.style.transform = 'translate(' + p.x.toFixed(1) + 'px,' + gy.toFixed(1) + 'px) scale(' + gt.s + ')';
      if (RING.g.getAttribute('data-label') !== gt.label) { RING.g.setAttribute('data-label', gt.label); if (RING.gl) RING.gl.textContent = gt.label; }
    } else {
      RING.g.style.display = 'none';
      if (RING.g.getAttribute('data-label')) RING.g.removeAttribute('data-label');
      if (RING.gl) RING.gl.textContent = '';
    }

    // cook rings (bread slices)
    let shown0 = false, shown1 = false, shownE = false;
    for (const it of V.items) {
      if (it.type === 'bread' && it.landed && !it.sent && it.state === 'cooking') {
        const el = it.slotKey === 'breadA' ? RING.s0 : RING.s1;
        let label, mode;
        if (it.burnt) { label = '살짝 탔어요!'; mode = 'wait'; }
        else if (!it.flipped) {
          if (it.prog >= CFG.breadReady) { label = '뒤집기!'; mode = 'ready'; }
          else { label = '굽는 중'; mode = 'wait'; }
        } else { label = '뒷면 굽는 중'; mode = 'wait'; }
        placeCookRing(el, it.group.position.x, it.group.position.y + 0.07, it.group.position.z, it.prog, label, mode, it.burnt);
        if (el === RING.s0) shown0 = true; else shown1 = true;
      } else if (it.type === 'egg' && it.landed && !it.sent) {
        let prog = it.prog, label = '익는 중', mode = 'wait';
        if (it.state === 'cooking') { prog = it.prog; if (it.prog >= CFG.eggReady) { label = '뒤집기!'; mode = 'ready'; } }
        else if (it.state === 'flipping') { prog = 1; label = '뒤집는 중!'; mode = 'wait'; }
        else if (it.state === 'side2') { prog = it.prog2; label = '부치는 중'; mode = 'wait'; }
        if (it.burnt) { label = '살짝 탔어요!'; mode = 'wait'; }
        placeCookRing(RING.egg, it.group.position.x, it.group.position.y + 0.08, it.group.position.z, prog, label, mode, it.burnt);
        shownE = true;
      }
    }
    if (!shown0) RING.s0.style.display = 'none';
    if (!shown1) RING.s1.style.display = 'none';
    if (!shownE) RING.egg.style.display = 'none';

    // compact sizzle rings for ham / cheese (essential doneness feedback — shown even with tutorial guides off)
    let extra = 0;
    for (const it of V.items) {
      if ((it.type === 'ham' || it.type === 'cheese') && it.landed && !it.sent && it.state === 'cooking') {
        const el = toppingRing(extra++);
        placeCookRing(el, it.group.position.x, it.group.position.y + 0.05, it.group.position.z, it.prog, it.burnt ? '살짝 탔어요!' : (it.type === 'ham' ? '햄 굽는 중' : '치즈 녹는 중'), 'wait', it.burnt);
      }
    }
    if (RING.toppings) for (let k = extra; k < RING.toppings.length; k++) RING.toppings[k].style.display = 'none';
    // v4 (B-4): no two hint badges may overlap — unify duplicates / shift cook labels apart
    resolveHintOverlaps(!!gt);
  }
  function toppingRing(i) {
    if (!RING.toppings) {
      RING.toppings = [];
      for (let k = 0; k < 3; k++) {
        const el = document.createElement('div'); el.className = 'cookRing topRing';
        el.innerHTML = '<i class="crBg"></i><span class="crLbl"></span>';
        $('hud').insertBefore(el, $('floats'));
        RING.toppings.push(el);
      }
    }
    return RING.toppings[i];
  }

  /* ---------------- camera ---------------- */
  const CAM = {
    // v2: higher & steeper pitch → flat griddle surface, rail pans, board and window/customer all in frame on 852×393
    cook: { pos: new THREE.Vector3(0.36, 2.72, 2.60), look: new THREE.Vector3(0.46, 1.31, -0.55), fov: 46 },
    overview: { pos: new THREE.Vector3(0.06, 3.30, 4.10), look: new THREE.Vector3(0.30, 1.02, -0.92), fov: 46 },
  };
  const camState = { look: CAM.cook.look.clone() };
  function viewFov(t, asp) { return t.fov + (asp > 2.05 ? 4 : 0); }
  function setView(v) {
    G.view = v === 'overview' ? 'overview' : 'cook';
    const b = $('btnView');
    b.classList.toggle('on', G.view === 'overview');
    b.setAttribute('aria-pressed', G.view === 'overview' ? 'true' : 'false');
    if (V.hood) V.hood.visible = true;
    if (V.ceiling) V.ceiling.visible = (G.view !== 'overview');
  }
  function updateCamera(dtRaw) {
    const t = G.view === 'overview' ? CAM.overview : CAM.cook;
    const k = 1 - Math.exp(-dtRaw * 5.5);
    const sway = G.view === 'cook' ? 1 : 0.4;
    camera.position.x = lerp(camera.position.x, t.pos.x + Math.sin(T * 0.4) * 0.012 * sway, k);
    camera.position.y = lerp(camera.position.y, t.pos.y + Math.sin(T * 0.31) * 0.008 * sway, k);
    camera.position.z = lerp(camera.position.z, t.pos.z, k);
    camState.look.x = lerp(camState.look.x, t.look.x, k);
    camState.look.y = lerp(camState.look.y, t.look.y, k);
    camState.look.z = lerp(camState.look.z, t.look.z, k);
    camera.lookAt(camState.look);
    const asp = window.innerWidth / Math.max(1, window.innerHeight);
    const fovT = viewFov(t, asp);
    if (Math.abs(camera.fov - fovT) > 0.02) { camera.fov = lerp(camera.fov, fovT, k); camera.updateProjectionMatrix(); }
  }

  /* ---------------- SHOP (pause) modal ---------------- */
  let wipeArmed = false, wipeTimer = null, wipeTick = null;
  function disarmWipe() {
    wipeArmed = false; clearTimeout(wipeTimer); clearInterval(wipeTick); wipeTimer = null; wipeTick = null;
    const b = $('btnWipe'); if (b) { b.textContent = '🔄 처음부터'; b.classList.remove('armed'); b.removeAttribute('data-armed'); }
  }
  function updateShopScroll() {
    const body = $('shopBody'), wrap = $('shopBodyWrap');
    if (!body || !wrap) return;
    wrap.classList.toggle('can-down', (body.scrollHeight - body.scrollTop - body.clientHeight) > 4);
  }
  function renderShop() {
    $('shopCash').textContent = fmtW(G.cash);
    const list = $('shopList'); list.innerHTML = '';
    for (const u of UPG) {
      const lv = G.up[u.key] || 0;
      const row = document.createElement('div');
      row.className = 'uRow' + (lv >= u.max ? ' maxed' : '');
      let dots = ''; for (let i = 0; i < u.max; i++) dots += '<i class="' + (i < lv ? 'on' : '') + '"></i>';
      const cost = lv < u.max ? u.costs[lv] : 0;
      const afford = G.cash >= cost;
      const descTxt = u.prog(lv);   // v4: "현재 +16% → 다음 +32%" / "최대" — no duplicated "굵는 속도 +16% · 굵는 속도 +16%"
      row.innerHTML = '<div class="uIco">' + u.ico + '</div>' +
        '<div class="uInfo"><div class="uName">' + u.name + '<span class="uLv">' + dots + '</span></div>' +
        '<div class="uDesc" title="' + descTxt + '">' + descTxt + '</div></div>' +
        (lv >= u.max ? '<span class="maxedTag">✓ 최고</span>' :
          '<button class="buyBtn' + (afford ? '' : ' no') + '" data-up="' + u.key + '"><span>' + (u.max === 1 ? '구매' : '업그레이드') + '</span><em>' + fmtW(cost) + '</em></button>');
      list.appendChild(row);
    }
    // 가이드 힌트 ON/OFF 토글 (상점 맨 위 — 스크롤 없이 항상 노출)
    const gb = $('btnGuide');
    if (gb) {
      $('guideState').textContent = G.guideOn ? 'ON' : 'OFF';
      gb.classList.toggle('off', !G.guideOn);
      gb.setAttribute('aria-pressed', G.guideOn ? 'true' : 'false');
    }
    requestAnimationFrame(updateShopScroll);
  }
  function buyUpgrade(key) {
    const u = upgOf(key); if (!u) return;
    const lv = G.up[key] || 0;
    if (lv >= u.max) return;
    const cost = u.costs[lv];
    if (G.cash < cost) {
      sfx('deny');
      showToast('현금이 부족해요! ' + fmtW(cost - G.cash) + ' 더 필요해요');
      const btn = document.querySelector('#shopList .buyBtn[data-up="' + key + '"]');
      if (btn) { btn.classList.remove('shake'); void btn.offsetWidth; btn.classList.add('shake'); setTimeout(function () { btn.classList.remove('shake'); }, 320); }
      return;
    }
    G.cash -= cost; G.up[key] = lv + 1;
    sfx('buy'); if (lv + 1 >= u.max) sfx('levelup');
    save(); renderShop(); updateHUD(true);
    showToast('✨ ' + u.name + ' → ' + u.val(lv + 1), 1800);
  }
  function openPause() {
    if (!G.started) return;
    G.paused = true;
    closeRecipe();
    disarmWipe();
    renderShop();
    $('pauseModal').classList.remove('hidden');
    requestAnimationFrame(updateShopScroll);
    sfx('click');
  }
  function closePause() {
    G.paused = false;
    disarmWipe();
    $('pauseModal').classList.add('hidden');
  }

  /* ---------------- MEMO modal ---------------- */
  const MEMO_CATS = ['버그', '불편', '아이디어', '기타'];
  let memoCat = '불편';
  function stampNow() {
    const d = new Date();
    const p = n => (n < 10 ? '0' : '') + n;
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function memoCtxList() {
    const st = curStep();
    return [
      '손님: ' + (G.order && !G.order.served ? G.order.menu.name + ' / ' + (st ? st.label : '완료') : (G.started ? '없음' : '대기')),
      '현금 ' + fmtW(G.cash) + ' · 콤보 x' + G.combo,
      '화면 ' + window.innerWidth + '×' + window.innerHeight + (G.view === 'overview' ? ' · 전체보기' : ''),
      '서빙 ' + G.served + ' · 놓침 ' + G.missed
    ];
  }
  function renderMemoCtx() {
    const box = $('memoCtx'); box.innerHTML = '';
    memoCtxList().forEach(function (t, i) { const s = document.createElement('span'); if (i === 0) s.className = 'ctxMain'; s.textContent = t; box.appendChild(s); });
  }
  function renderMemoCats() {
    const box = $('memoCats'); box.innerHTML = '';
    MEMO_CATS.forEach(function (c) {
      const b = document.createElement('button'); b.className = 'catChip' + (c === memoCat ? ' on' : ''); b.textContent = c; b.dataset.cat = c;
      box.appendChild(b);
    });
  }
  function renderMemoList() {
    const list = $('memoList'); list.innerHTML = '';
    $('memoCount').textContent = MEMOS.length + '건';
    if (!MEMOS.length) { const e = document.createElement('div'); e.className = 'memoEmpty'; e.textContent = '아직 저장한 메모가 없어요.\n불편한 점·버그·아이디어를 적어 주세요!'; list.appendChild(e); return; }
    MEMOS.slice().reverse().forEach(function (m) {
      const d = document.createElement('div'); d.className = 'memoItem';
      d.innerHTML = '<div class="memoHd"><span class="memoCat">' + escapeHtml(m.cat || '기타') + '</span><span class="memoTs">' + escapeHtml(m.stamp || '') + '</span><button class="memoDel" data-del="' + m.id + '">삭제</button></div>' +
        '<div class="memoMeta">' + escapeHtml(m.ctx || '') + '</div>' +
        '<div class="memoText">' + escapeHtml(m.text || '') + '</div>';
      list.appendChild(d);
    });
  }
  function escapeHtml(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function updateMemoBadge() {
    const b = $('memoBadge');
    if (MEMOS.length > 0) { b.textContent = MEMOS.length > 99 ? '99+' : String(MEMOS.length); b.classList.remove('hidden'); }
    else b.classList.add('hidden');
  }
  function openMemo() {
    G.memoOpen = true;
    $('memoWrap').classList.remove('hidden');
    renderMemoCtx(); renderMemoCats(); renderMemoList(); updateMemoBadge();
    $('memoHint').textContent = '';
    $('memoConfirm').classList.add('hidden');
    $('memoCopyBox').classList.add('hidden'); $('memoCopyBox').value = '';
    $('memoCopyHint').classList.add('hidden');
    sfx('click');
  }
  function closeMemo() {
    G.memoOpen = false;
    $('memoWrap').classList.add('hidden');
    $('memoWrap').classList.remove('typing'); $('memoSheet').classList.remove('typing');
    try { $('memoText').blur(); } catch (e) { }
  }
  function saveMemo() {
    const ta = $('memoText');
    const text = ta.value.trim();
    const hintEl = $('memoHint');
    if (!text) { hintEl.textContent = '메모 내용을 먼저 적어 주세요'; ta.classList.remove('shake'); void ta.offsetWidth; ta.classList.add('shake'); sfx('deny'); return; }
    MEMOS.push({ id: 'm' + Date.now() + Math.floor(Math.random() * 1000), cat: memoCat, text: text, ctx: memoCtxList().join(' · '), stamp: stampNow() });
    saveMemos(); updateMemoBadge(); renderMemoList();
    ta.value = ''; hintEl.textContent = '💾 저장됐어요!'; hintEl.style.color = '#9be29b';
    setTimeout(function () { if (hintEl.textContent === '💾 저장됐어요!') hintEl.textContent = ''; hintEl.style.color = ''; }, 1600);
    sfx('click');
  }
  function memoFullText() {
    if (!MEMOS.length) return '';
    let out = '[골목 철판 토스트 메모 ' + MEMOS.length + '건]\n';
    MEMOS.forEach(function (m, i) {
      out += '\n' + (i + 1) + '. [' + m.stamp + '] (' + m.cat + ') ' + m.text + '\n   ↳ ' + m.ctx + '\n';
    });
    return out.trim();
  }
  function copyMemos() {
    const txt = memoFullText();
    const box = $('memoCopyBox'), ch = $('memoCopyHint');
    if (!txt) { $('memoHint').textContent = '복사할 메모가 없어요'; return; }
    box.value = txt; box.classList.remove('hidden'); ch.classList.remove('hidden');
    ch.textContent = '① 아래 상자를 길게 눌러 전체 선택 → ② 복사 → ③ 붙여넣기 (자동 복사가 안 되면 이 순서로!)';
    let done = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(function () {
          ch.textContent = '📋 클립보드에 복사됐어요! (안 되면 상자를 길게 눌러 전체 선택 → 복사)';
        }).catch(function () { fallback(); });
        done = true;
      }
    } catch (e) { done = false; }
    function fallback() { try { box.focus(); box.select(); box.setSelectionRange(0, txt.length); } catch (e) { } }
    setTimeout(function () { if (document.body.contains(box)) fallback(); }, 60);
    sfx('click');
  }

  /* ---------------- ORDER RECIPE POPOVER (v4) ---------------- */
  let recipeOpen = false, recipeSig = '';
  function recipeData() {
    if (!G.order || G.order.served || G.order.failed) return null;
    const o = G.order;
    const rows = [];
    const add = function (key, label, qty, done, opt) { rows.push({ key: key, label: label, qty: qty, done: !!done, opt: !!opt }); };
    add('bread', '식빵', '2장', placedOf('bread') >= 1 || hasBreadBase(), false);
    if (o.need.butter) add('butter', '버터', '선택', flagOf('butter'), true);
    if (o.need.egg) add('egg', '계란', o.need.egg + '개', placedOf('egg') >= o.need.egg, false);
    if (o.need.ham) add('ham', '햄', o.need.ham + '장', placedOf('ham') >= o.need.ham, false);
    if (o.need.cheese) add('cheese', '치즈', o.need.cheese + '장', placedOf('cheese') >= o.need.cheese, false);
    if (o.need.cabbage) add('cabbage', '양배추', '듬뿍', placedOf('cabbage') >= o.need.cabbage, false);
    if (o.need.pickle) add('pickle', '피클', o.need.pickle + '개', placedOf('pickle') >= o.need.pickle, false);
    if (o.need.sauce) add('sauce', '달콤 소스', '쭉-', flagOf('sauce') || flagOf('sauceDone'), false);
    const miss = missingRequired();
    const stepsLeft = [];
    if (flagOf('sauce') && !flagOf('sauceDone')) stepsLeft.push('소스 마무리');
    if (!flagOf('cut')) stepsLeft.push('칼로 자르기');
    if (!flagOf('wrap')) stepsLeft.push('포장지로 싸기');
    if (!flagOf('serve')) stepsLeft.push('창가로 서빙');
    return { id: o.menu.id, uid: o.uid, name: o.menu.name, price: orderPrice(o.menu), rows: rows, miss: miss, stepsLeft: stepsLeft };
  }
  function updateRecipePop() {
    const el = $('recipePop'); if (!el) return;
    if (!recipeOpen) { if (!el.classList.contains('hidden')) el.classList.add('hidden'); return; }
    const d = recipeData();
    if (!d) { closeRecipe(); return; }
    const sig = d.uid + '|' + d.rows.map(function (r) { return r.key + (r.done ? '1' : '0'); }).join(',') + '|' + d.miss.join(',') + '|' + d.stepsLeft.join(',') + '|' + d.price;
    if (sig === recipeSig) return;
    recipeSig = sig;
    let h = '<div class="rpTitle"><span>' + escapeHtml(d.name) + '</span><em>' + fmtW(d.price) + '</em></div>';
    for (const r of d.rows) {
      h += '<div class="rpRow' + (r.done ? ' done' : '') + (r.opt ? ' opt' : '') + '" data-ing="' + r.key + '">' +
        '<span class="rpCheck">' + (r.done ? '✓' : '') + '</span>' +
        '<span class="rpTxt">' + escapeHtml(r.label) + '</span>' +
        '<span class="rpQty">' + escapeHtml(r.qty) + (r.done ? ' ✓' : '') + '</span></div>';
    }
    if (d.miss.length) h += '<div class="rpNote">빠진 재료: ' + escapeHtml(d.miss.join(', ')) + '</div>';
    else h += '<div class="rpNote ok">재료 준비 완료! ' + escapeHtml(d.stepsLeft.length ? d.stepsLeft.join(' → ') : '바로 서빙!') + '</div>';
    h += '<div class="rpTip">식빵 2장 + 재료가 다 모이면 칼 → 포장지 → 창가 서빙! 버터는 선택이에요.</div>';
    el.innerHTML = h;
  }
  function openRecipe() {
    if (!G.order || G.order.served || G.order.failed) { showToast('아직 받은 주문이 없어요'); return; }
    recipeOpen = true; recipeSig = '';
    $('recipePop').classList.remove('hidden');
    $('orderPill').setAttribute('aria-expanded', 'true');
    updateRecipePop();
    sfx('click');
  }
  function closeRecipe() {
    const el = $('recipePop'), op = $('orderPill');
    recipeOpen = false; recipeSig = '';
    if (el) el.classList.add('hidden');
    if (op) op.setAttribute('aria-expanded', 'false');
  }
  function toggleRecipe() { if (recipeOpen) closeRecipe(); else openRecipe(); }

  /* ---------------- bind UI ---------------- */
  function updateTypingClass() {
    /* compact memo layout only when the on-screen keyboard actually shrinks the viewport */
    const vv = window.visualViewport;
    const kb = !!(vv && (window.innerHeight - vv.height > 130));
    $('memoWrap').classList.toggle('typing', kb);
    $('memoSheet').classList.toggle('typing', kb);
  }
  function bindUI() {
    $('btnStart').addEventListener('click', function () {
      if (!renderer) {
        // WebGL unavailable: never throw / never wipe the saved cash — one guarded reload attempt at most
        showToast('3D 화면을 불러오지 못했어요. 잠시 후 다시 시도해 주세요', 2200);
        glTryRecoverReload();
        return;
      }
      initAudio(); sfx('click');
      G.started = true;
      $('titleScreen').classList.add('hidden');
      const restored = PENDING_SNAP ? restoreOrderFromSnap(PENDING_SNAP) : false;
      if (!restored) startOrder();
      else showToast('저장된 주문을 이어서 시작했어요!', 1500);
      applyMute();
    });
    $('btnReset').addEventListener('click', function () {
      try { localStorage.removeItem(LS_SAVE); } catch (e) { }
      const d = freshSave();
      Object.assign(G, d, { started: false, paused: false, memoOpen: false, view: 'cook', tool: 'butter', order: null, stepIdx: 0, stepLock: false, lastMenuId: null, custIdx: null, guideTouched: false });
      PENDING_SNAP = null; closeRecipe();
      V.cust = null; V.custPhase = 'hidden';
      clearGriddle(); clearBoard();
      if (V.customers) V.customers.forEach(function (c) { c.g.visible = false; });
      function resetHud() { V._cashStr = null; V._comboStr = null; V._orderName = null; V._dockKey = null; updateHUD(true); }
      resetHud(); applyMute(); updateTitleMeta();
    });
    $('btnPause').addEventListener('click', function () { if (G.paused) closePause(); else openPause(); });
    $('shopClose').addEventListener('click', closePause);
    $('btnResume').addEventListener('click', closePause);
    $('shopList').addEventListener('click', function (e) { const b = e.target.closest('[data-up]'); if (b) buyUpgrade(b.dataset.up); });
    const sb = $('shopBody'); if (sb) sb.addEventListener('scroll', updateShopScroll);
    $('btnGuide').addEventListener('click', function () {
      G.guideOn = !G.guideOn; G.guideTouched = true;
      save(); renderShop(); updateGuide(); sfx('click');
    });
    $('btnWipe').addEventListener('click', function () {
      if (!wipeArmed) {
        wipeArmed = true;
        let left = 3;
        const b = $('btnWipe');
        b.classList.add('armed'); b.dataset.armed = '1';
        b.textContent = '⚠ 한 번 더 누르면 초기화 (' + left + '초)';
        clearTimeout(wipeTimer); clearInterval(wipeTick);
        wipeTick = setInterval(function () {
          left--;
          if (left <= 0) { disarmWipe(); return; }
          b.textContent = '⚠ 한 번 더 누르면 초기화 (' + left + '초)';
        }, 1000);
        wipeTimer = setTimeout(function () { disarmWipe(); }, 3400);
        return;
      }
      disarmWipe();
      try { localStorage.removeItem(LS_SAVE); } catch (e) { }
      Object.assign(G, freshSave(), { started: G.started, paused: true, memoOpen: false, view: G.view, tool: 'butter', order: null, stepIdx: 0, stepLock: false, lastMenuId: null, custIdx: null, guideTouched: false });
      PENDING_SNAP = null; closeRecipe();
      V.cust = null; V.custPhase = 'hidden';
      clearGriddle(); clearBoard();
      if (V.customers) V.customers.forEach(function (c) { c.g.visible = false; });
      V._cashStr = null; V._comboStr = null; V._orderName = null; updateHUD(true); renderShop(); applyMute();
      showToast('처음부터 다시 시작해요! (계속 영업을 누르면 새 손님이 와요)');
    });
    $('btnView').addEventListener('click', function () { setView(G.view === 'overview' ? 'cook' : 'overview'); sfx('click'); });
    $('btnSound').addEventListener('click', function () { G.muted = !G.muted; applyMute(); save(); sfx('click'); });
    $('btnMemo').addEventListener('click', function () { if (G.memoOpen) closeMemo(); else openMemo(); });
    $('memoClose').addEventListener('click', closeMemo);
    $('memoHeadClose').addEventListener('click', closeMemo);
    $('memoSave').addEventListener('click', saveMemo);
    $('memoCopy').addEventListener('click', copyMemos);
    $('memoClear').addEventListener('click', function () { if (!MEMOS.length) { $('memoHint').textContent = '비울 메모가 없어요'; return; } $('memoConfirm').classList.remove('hidden'); });
    $('memoClearNo').addEventListener('click', function () { $('memoConfirm').classList.add('hidden'); });
    $('memoClearYes').addEventListener('click', function () {
      MEMOS = []; saveMemos(); updateMemoBadge(); renderMemoList(); $('memoConfirm').classList.add('hidden');
      $('memoHint').textContent = '메모를 모두 비웠어요'; $('memoCopyBox').classList.add('hidden'); $('memoCopyHint').classList.add('hidden');
    });
    $('memoList').addEventListener('click', function (e) {
      const b = e.target.closest('[data-del]'); if (!b) return;
      const id = b.dataset.del;
      MEMOS = MEMOS.filter(function (m) { return m.id !== id; });
      saveMemos(); updateMemoBadge(); renderMemoList();
    });
    $('memoCats').addEventListener('click', function (e) {
      const b = e.target.closest('[data-cat]'); if (!b) return;
      memoCat = b.dataset.cat; renderMemoCats();
    });
    $('memoText').addEventListener('focus', updateTypingClass);
    $('memoText').addEventListener('blur', function () { setTimeout(updateTypingClass, 80); });
    if (window.visualViewport) window.visualViewport.addEventListener('resize', updateTypingClass);
    $('orderPill').addEventListener('click', function (e) { e.stopPropagation(); toggleRecipe(); });
    $('orderPill').addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleRecipe(); } });
    $('recipePop').addEventListener('click', function (e) { e.stopPropagation(); });
    $('dock').addEventListener('click', function (e) {
      const b = e.target.closest('.toolBtn'); if (!b) return;
      initAudio();
      if (recipeOpen) closeRecipe();
      selectTool(b.dataset.tool);
      sfx('click');
      const st = curStep();
      if (G.order && !G.order.served && !G.order.failed && (b.dataset.tool === 'knife' || b.dataset.tool === 'wrap')) {
        const miss = missingRequired();
        if (miss.length) { showToast('빠진 재료: ' + miss.join(', '), 1500); return; }
      }
      if (G.started && guidesActive() && st && st.tool !== b.dataset.tool) showToast('💡 가이드: 「' + st.label + '」 순서를 추천해요 (자유롭게 해도 돼요!)', 1400);
    });
    canvas.addEventListener('pointerdown', function (e) {
      if (e.isPrimary === false) return;
      e.preventDefault();
      initAudio();
      if (!G.started) return;
      if (recipeOpen) { closeRecipe(); return; }   // first outside tap just closes the checklist
      handleTap(e.clientX, e.clientY);
    }, { passive: false });
    // prevent double-tap zoom / gesture on iOS
    document.addEventListener('gesturestart', function (e) { e.preventDefault(); }, { passive: false });
    document.addEventListener('dblclick', function (e) { e.preventDefault(); }, { passive: false });
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', function () { setTimeout(onResize, 120); });
    document.addEventListener('visibilitychange', function () { if (document.hidden) { try { save(); } catch (e) { } } });
    window.addEventListener('pagehide', function () { try { save(); } catch (e) { } });
    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (recipeOpen) closeRecipe();
        else if (G.memoOpen) closeMemo();
        else if (G.paused) closePause();
        else if (G.started && !$('titleScreen').classList.contains('hidden') === false) openPause();
      }
    });
  }

  function applyRootFont() {
    document.documentElement.style.fontSize = Math.max(12.5, Math.min(21, window.innerHeight / 24.5)).toFixed(2) + 'px';
  }
  function onResize() {
    applyRootFont();
    document.body.classList.toggle('portrait', window.innerHeight > window.innerWidth);
    if (!renderer || !camera) return;
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix();
  }
  function updateTitleMeta() {
    const hasProgress = G.served > 0 || G.totalSales > 0 || G.bestCombo > 0;
    const pend = !!PENDING_SNAP;
    if (glFail) {
      $('startMeta').textContent = '⚠ 3D 화면을 불러오지 못했어요. 잠시 후 다시 시도해 주세요';
      $('btnReset').classList.toggle('hidden', !hasProgress && !pend);
      $('btnStart').textContent = '▶ 다시 시도';
      return;
    }
    $('startMeta').textContent = (hasProgress || pend) ? ('누적 매출 ' + fmtW(G.totalSales) + ' · 단골 ' + G.served + '명 · ' + (pend ? '진행 중 주문까지 그대로 이어서!' : '업그레이드 그대로 이어서!')) : '';
    $('btnReset').classList.toggle('hidden', !hasProgress && !pend);
    $('btnStart').textContent = (hasProgress || pend) ? '▶ 이어서 영업' : '▶ 영업 시작';
  }

  /* ---------------- main loop ---------------- */
  let T = 0, lastNow = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (!lastNow) lastNow = now;
    const dtRaw = Math.min(0.25, Math.max(0, (now - lastNow) / 1000)); lastNow = now;
    if (!renderer || !camera) { T += dtRaw; try { updateHUD(false); } catch (e) { } return; }
    const running = G.started && !G.paused && !G.memoOpen && !document.hidden;
    const dt = running ? dtRaw : 0;
    T += dtRaw;
    updateCamera(dtRaw);
    if (running) {
      updateTimers(dt);
      updateItems(dt);
      if (G.order && !G.order.served && !G.order.failed && !G.order.flags.serve && curStep()) {
        G.order.patience -= dt;
        if (G.order.patience <= 0) { G.order.patience = 0; orderTimeout(); }
      }
    }
    updateCustomer(dtRaw);
    updateGuide();
    updateHUD(false);
    updateSizzle(dtRaw);
    if (!glContextLost) {
      try { renderer.render(scene, camera); glRenderErrCount = 0; }
      catch (e) {
        glRenderErrCount++;
        if (glRenderErrCount >= 3) {
          glRenderErrCount = 0;
          try { if (renderer.getContext && renderer.getContext().isContextLost && renderer.getContext().isContextLost()) glTryRecoverReload(); } catch (e2) { }
        }
      }
    }
  }

  /* ---------------- QA API ---------------- */
  window.__ts = {
    version: 4,
    state: function () {
      const st = curStep();
      return {
        started: G.started, paused: G.paused, memoOpen: G.memoOpen, view: G.view, tool: G.tool,
        cash: Math.round(G.cash), combo: G.combo, bestCombo: G.bestCombo, served: G.served, missed: G.missed,
        totalSales: Math.round(G.totalSales), tips: Math.round(G.tips), up: Object.assign({}, G.up),
        stepLock: G.stepLock, startedFlag: G.started,
        order: (G.order && !G.order.served && !G.order.failed) ? {
          id: G.order.menu.id, name: G.order.menu.name, price: orderPrice(G.order.menu), idx: G.order.idx, total: G.order.steps.length,
          uid: G.order.uid, newGuide: !!G.order.newGuide, burnt: !!G.order.burnt, restored: !!G.order.restored,
          step: st ? st.id : null, stepLabel: st ? st.label : null, stepTool: st ? st.tool : null, target: st ? st.target : null,
          patience: Math.round(G.order.patience * 10) / 10, maxPatience: G.order.maxPatience,
          need: Object.assign({}, G.order.need), placed: Object.assign({}, G.order.placed), flags: Object.assign({}, G.order.flags),
          missing: missingRequired(), reqDone: missingRequired().length === 0,
          steps: G.order.steps.map(function (x) { return x.id; })
        } : null,
        justServed: (G.order && G.order.served) ? G.order.menu.id : null,
        items: V.items.map(function (i) { return { type: i.type, state: i.state, prog: Math.round(i.prog * 100) / 100, prog2: Math.round((i.prog2 || 0) * 100) / 100, flipped: !!i.flipped, landed: !!i.landed, slot: i.slotKey || null, burnt: !!i.burnt, age: Math.round((i.age || 0) * 10) / 10 }; }),
        layers: V.layers.map(function (l) { return l.type; }),
        cut: V.halves.length > 0, wrapped: !!(V.wrap && V.wrap.visible), wrapAnim: !!(V.wrap && V.wrapAnim), wrapUid: V.wrapUid || null,
        memos: MEMOS.length, portrait: document.body.classList.contains('portrait'),
        modals: {
          title: !$('titleScreen').classList.contains('hidden'), pause: !$('pauseModal').classList.contains('hidden'),
          memo: !$('memoWrap').classList.contains('hidden'), rotate: getComputedStyle($('rotateOverlay')).display !== 'none'
        },
        fov: camera ? Math.round(camera.fov * 10) / 10 : 0,
        cam: camera ? { x: +camera.position.x.toFixed(2), y: +camera.position.y.toFixed(2), z: +camera.position.z.toFixed(2) } : null,
        guide: $('guideRing').style.display !== 'none', guideLabel: $('guideRing').getAttribute('data-label'),
        tutorialDone: !!G.tutorialDone, guideOn: !!G.guideOn, seenMenus: (G.seenMenus || []).slice(),
        glowTools: document.querySelectorAll('#dock .toolBtn.glow').length,
        suggestTools: document.querySelectorAll('#dock .toolBtn.suggest').length,
        suggestTool: (function () { const b = document.querySelector('#dock .toolBtn.suggest'); return b ? b.dataset.tool : null; })(),
        recipeOpen: recipeOpen,
        soundMuted: !!G.muted,
        soundPressed: $('btnSound').getAttribute('aria-pressed'),
        soundClass: $('btnSound').className,
        glLost: glContextLost, glLostCount: glLostCount, glFail: !!glFail, glTexReuploaded: glTexReuploaded,
        lastToast: $('toast').textContent
      };
    },
    world: function () {
      const pb = new THREE.Box3().setFromObject(V.plate);
      const bb = new THREE.Box3().setFromObject(V.boardMesh);
      return {
        topY: TOP_Y, tilt: TILT, plateRotX: +V.griddleGroup.rotation.x.toFixed(4),
        plateMinY: +pb.min.y.toFixed(4), plateMaxY: +pb.max.y.toFixed(4),
        plateMinX: +pb.min.x.toFixed(3), plateMaxX: +pb.max.x.toFixed(3), plateMinZ: +pb.min.z.toFixed(3), plateMaxZ: +pb.max.z.toFixed(3),
        boardMinY: +bb.min.y.toFixed(4), boardMaxY: +bb.max.y.toFixed(4),
        boardMinX: +bb.min.x.toFixed(3), boardMaxX: +bb.max.x.toFixed(3), boardMinZ: +bb.min.z.toFixed(3), boardMaxZ: +bb.max.z.toFixed(3),
        cam: { x: +camera.position.x.toFixed(3), y: +camera.position.y.toFixed(3), z: +camera.position.z.toFixed(3) },
        look: { x: +camState.look.x.toFixed(3), y: +camState.look.y.toFixed(3), z: +camState.look.z.toFixed(3) }, fov: camera.fov,
        ceilingVisible: !!(V.ceiling && V.ceiling.visible)
      };
    },
    geometryAudit: function () {
      function bx(o) { const b = new THREE.Box3().setFromObject(o); return { minY: +b.min.y.toFixed(4), maxY: +b.max.y.toFixed(4), minX: +b.min.x.toFixed(3), maxX: +b.max.x.toFixed(3), minZ: +b.min.z.toFixed(3), maxZ: +b.max.z.toFixed(3) }; }
      const pieces = (V.boardMesh && V.boardMesh.children ? V.boardMesh.children : []).map(function (c, i) { return Object.assign({ piece: i === 0 ? 'skirt' : (i === 1 ? 'topSlab' : 'handle') }, bx(c)); });
      const pans = Object.keys(V.pans).map(function (k) { return Object.assign({}, V.pans[k].userData.panAudit || {}); });
      const layers = [];
      for (const L of V.layers) {
        const b = new THREE.Box3().setFromObject(L.mesh);
        layers.push({ type: L.type, bottom: +b.min.y.toFixed(4), top: +b.max.y.toFixed(4) });
      }
      layers.sort(function (a, b) { return a.bottom - b.bottom; });
      let prev = null; const layerGaps = [];
      for (const it of layers) { layerGaps.push(Object.assign({}, it, { gap: prev == null ? null : +(it.bottom - prev).toFixed(4) })); prev = it.top; }
      return {
        surfaces: {
          griddleTopY: TOP_Y, griddlePlateBottom: +(TOP_Y - 0.045).toFixed(4), griddleCabinetTop: 0.948,
          leftPrepCounterTop: 0.982, counterTopY: COUNTER_TOP_Y, railFrameTop: RAIL_FRAME_TOP, panBaseY: PAN_BASE_Y,
          panRimTop: +(PAN_BASE_Y + 0.065).toFixed(4), panLiningBottom: +(PAN_BASE_Y + 0.005).toFixed(4), panLiningTop: +(PAN_BASE_Y + 0.019).toFixed(4),
          boardBottomY: BOARD_BOTTOM_Y, boardSkirtTop: 0.990, boardHandleTop: 1.002, boardTopY: BOARD_TOP_Y,
          toastOriginY: +(BOARD_TOP_Y + BOARD_LAYER_GAP).toFixed(4), wrapOriginY: +V.wrap.position.y.toFixed(4),
          contactShadowY: CONTACT_SHADOW_Y, butterBaseY: BUTTER_BASE_Y, butterStepY: BUTTER_STEP_Y, itemBaseY: ITEM_BASE_Y,
          boardLayerGap: BOARD_LAYER_GAP, layerGap: LAYER_GAP
        },
        boardPieces: pieces,
        boardTopSlab: V.boardTopMesh ? bx(V.boardTopMesh) : null,
        plate: bx(V.plate), boardWhole: bx(V.boardMesh),
        pans: pans,
        shadows: V.items.filter(function (it) { return it.shadow; }).map(function (it) { return { type: it.type, slot: it.slotKey || null, shadowY: +it.shadowY.toFixed(4), rank: it.shadowRank }; }),
        butters: V.butters.map(function (b) { return { y: +b.y.toFixed(4), delta: +(b.y - TOP_Y).toFixed(4) }; }),
        layers: layerGaps
      };
    },
    contact: function () {
      const out = [];
      for (const it of V.items) {
        if (!it.landed || it.sent) continue;
        const b = new THREE.Box3().setFromObject(it.group);
        out.push({ type: it.type, slot: it.slotKey || null, state: it.state, bottomY: +b.min.y.toFixed(4), topY: +b.max.y.toFixed(4), delta: +(b.min.y - TOP_Y).toFixed(4), shadow: !!(it.shadow && it.shadow.visible), shadowY: it.shadowY != null ? +it.shadowY.toFixed(4) : null });
      }
      return out;
    },
    butters: function () {
      // measure the puddle disc itself (bubbles are half-sunk domes around it)
      return V.butters.map(function (b) { const bb = new THREE.Box3().setFromObject(b.g.children[0]); return { bottomY: +bb.min.y.toFixed(4), delta: +(bb.min.y - TOP_Y).toFixed(4) }; });
    },
    layerBoxes: function () {
      const arr = [];
      for (const L of V.layers) {
        const b = new THREE.Box3().setFromObject(L.mesh);
        arr.push({ type: L.type, bottom: +b.min.y.toFixed(4), top: +b.max.y.toFixed(4) });
      }
      arr.sort(function (a, b) { return a.bottom - b.bottom; });
      let prev = null;
      const out = [];
      for (const it of arr) { out.push({ type: it.type, bottom: it.bottom, top: it.top, gap: prev == null ? null : +(it.bottom - prev).toFixed(4) }); prev = it.top; }
      return out;
    },
    project: function (x, y, z) { const p = projectPoint(x, y, z); return { x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10, z: +(p.z * 0.5 + 0.5).toFixed(3) }; },
    point: function (name) {
      const P = {
        griddle: [-1.52, yOn(0.62) + 0.03, 0.62], egg: [SLOT.egg[0], yOn(SLOT.egg[1]) + 0.03, SLOT.egg[1]], board: [BOARD.x, 1.05, BOARD.z], wrapped: [BOARD.x, 1.14, BOARD.z],
        panCabbage: [PAN.cabbage[0], 1.0, PAN.cabbage[1]], panPickle: [PAN.pickle[0], 1.0, PAN.pickle[1]],
        panHam: [PAN.ham[0], 1.0, PAN.ham[1]], panCheese: [PAN.cheese[0], 1.0, PAN.cheese[1]],
        panBread: [PAN.bread[0], 1.0, PAN.bread[1]], panBread2: [PAN.bread2[0], 1.0, PAN.bread2[1]],
        customer: [CUST_BASE.x, 2.05, CUST_BASE.z + 0.10]
      };
      if (name === 'slice0' || name === 'slice1') {
        const key = name === 'slice0' ? 'breadA' : 'breadB';
        const it = V.items.filter(function (i) { return i.type === 'bread' && i.slotKey === key; })[0];
        const x = it ? it.group.position.x : SLOT[key][0], y = it ? it.group.position.y + 0.05 : yOn(SLOT[key][1]) + 0.04, z = it ? it.group.position.z : SLOT[key][1];
        const p = projectPoint(x, y, z); return { x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 };
      }
      if (name === 'eggItem') { const p = projectPoint(SLOT.egg[0], yOn(SLOT.egg[1]) + 0.06, SLOT.egg[1]); return { x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 }; }
      const q = P[name]; if (!q) return null;
      const p = projectPoint(q[0], q[1], q[2]); return { x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 };
    },
    anchorRect: function (sel) {
      const el = document.querySelector(sel); if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.left, y: r.top, w: r.width, h: r.height, cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
    },
    memos: function () { return MEMOS.slice(); },
    save: save,
    _setPaused: function (v) { G.paused = !!v; },   // QA capture helper: freeze gameplay without opening the pause modal
    _startOrder: function (menuId) { if (!G.started) return false; startOrder(menuId || null); return true; },   // QA helper: deterministic menu for free-order test
    _loseContext: function () { try { if (!glLoseExt) glLoseExt = renderer.getContext().getExtension('WEBGL_lose_context'); if (glLoseExt) { glLoseExt.loseContext(); return true; } } catch (e) { } return false; },
    _restoreContext: function () { try { if (!glLoseExt) glLoseExt = renderer.getContext().getExtension('WEBGL_lose_context'); if (glLoseExt) { glLoseExt.restoreContext(); return true; } } catch (e) { } return false; },
    _ageItems: function (sec) {
      let n = 0;
      for (const it of V.items) {
        if (!it.landed || it.sent) continue;
        it.age = (it.age || 0) + (sec == null ? CFG.burnTime + 1 : +sec);
        if (!it.burnt && it.age >= CFG.burnTime) markBurnt(it);
        n++;
      }
      return n;
    },
    _setPatience: function (v) { if (G.order) G.order.patience = Math.max(0, +v); },
    _snapshot: function () { return snapshotOrder(); },
    _pendingSnap: function () { return PENDING_SNAP; },
    _restoreSnap: function (s) { return restoreOrderFromSnap(s); },
    labelRects: function () {
      const out = [];
      const g = $('guideLbl');
      if (g && $('guideRing').style.display !== 'none' && $('guideRing').getAttribute('data-label') && getComputedStyle(g).visibility !== 'hidden' && getComputedStyle(g).display !== 'none') {
        const r = g.getBoundingClientRect(); if (r.width > 0) out.push({ kind: 'guide', text: g.textContent, x: r.left, y: r.top, w: r.width, h: r.height, bottom: r.bottom, right: r.right });
      }
      const rings = [RING.s0, RING.s1, RING.egg].concat(RING.toppings || []);
      for (const el of rings) {
        if (!el || el.style.display === 'none') continue;
        const l = el.querySelector('.crLbl'); if (!l || getComputedStyle(l).visibility === 'hidden') continue;
        const r = l.getBoundingClientRect(); if (r.width > 0) out.push({ kind: 'cook', text: l.textContent, x: r.left, y: r.top, w: r.width, h: r.height, bottom: r.bottom, right: r.right, ring: el.id || 'top', clamped: el.dataset.clamped === '1' });
      }
      return out;
    },
    dockRect: function () { const r = $('dock').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, top: r.top, bottom: r.bottom }; },
    shopAudit: function () {
      const card = document.querySelector('#pauseModal .shopCard');
      const body = $('shopBody');
      const cred = function (el) { if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, bottom: r.bottom, right: r.right }; };
      const rows = Array.from(document.querySelectorAll('#shopList .uRow')).map(function (el) { const r = cred(el); return Object.assign(r, { name: el.querySelector('.uName').textContent }); });
      const foot = document.querySelector('#pauseModal .sBtns');
      return {
        card: cred(card), rows: rows, rowCount: rows.length,
        guide: cred($('btnGuide')), guideText: $('btnGuide').textContent,
        note: cred(document.querySelector('#pauseModal .uNote')),
        footer: cred(foot),
        body: { scrollH: body.scrollHeight, clientH: body.clientHeight, scrollTop: body.scrollTop, canDown: $('shopBodyWrap').classList.contains('can-down') },
        descs: Array.from(document.querySelectorAll('#shopList .uDesc')).map(function (e) { return e.textContent; }),
        wipeLabel: $('btnWipe').textContent,
        vh: window.innerHeight, vw: window.innerWidth
      };
    }
  };

  /* ---------------- boot ---------------- */
  function boot() {
    loadMemos(); loadSave();
    let autoResume = false;
    try {
      autoResume = sessionStorage.getItem('toast_shop_gl_resume') === '1';
      if (autoResume) sessionStorage.removeItem('toast_shop_gl_resume');
    } catch (e) { autoResume = false; }
    let ok = false;
    try { ok = buildWorld(); } catch (err) { glFail = true; renderer = null; ok = false; }
    bindUI();
    onResize();
    applyMute(); updateMemoBadge(); updateTitleMeta(); updateHUD(true); updateGuide();
    if (!ok) {
      // WebGL context creation failed (e.g. "Error creating WebGL context.") — keep saved cash/HUD, never throw
      let rl = false;
      try { rl = glTryRecoverReload(); } catch (e) { }   // at most one guarded reload per 8s, then stays alive with saved data
      if (!rl) { try { showToast('3D 화면을 불러오지 못했어요. 잠시 후 다시 시도해 주세요', 2400); } catch (e) { } }
    } else if (autoResume && PENDING_SNAP) {
      // came back from a context-loss reload: resume the exact order / cooking state immediately
      G.started = true;
      $('titleScreen').classList.add('hidden');
      if (restoreOrderFromSnap(PENDING_SNAP)) showToast('화면을 복구했어요! 조리하던 주문을 그대로 이어가세요', 2200);
      else startOrder();
      applyMute();
    }
    requestAnimationFrame(frame);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
