/* =====================================================================
   15층에서 지하 2층까지 (b2-shelter)
   - Phase 1 : 60초 아파트 대피 파밍 (15F 컷어웨이 · 9개 아이템 · 6칸 가방)
   - Phase 2 : B2 지하주차장 벙커 60일 생존 (클립보드 일지 · 돌발 이벤트 · 배급)
   - 외부 요청 0 · Web Audio 절차 합성 SFX · localStorage 세이브/메모
   - MADE BY 강석
   ===================================================================== */
(function () {
'use strict';

/* ---------------------------------------------------------------- utils */
function $(id) { return document.getElementById(id); }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function rnd() { return Math.random(); }
function rint(a, b) { return a + Math.floor(rnd() * (b - a + 1)); }
function pad2(n) { return String(n).padStart(2, '0'); }
function $(id) { return document.getElementById(id); }

/* Korean particle helper — josa('엄마', 'ga') → '엄마가', josa('나', 'ga') → '내가' */
function hasBatchim(word) {
  if (!word) return false;
  var c = String(word).charCodeAt(word.length - 1);
  if (c < 0xAC00 || c > 0xD7A3) return false;
  return ((c - 0xAC00) % 28) !== 0;
}
function hasRieulBatchim(word) {
  if (!word) return false;
  var c = String(word).charCodeAt(word.length - 1);
  if (c < 0xAC00 || c > 0xD7A3) return false;
  return ((c - 0xAC00) % 28) === 8;
}
var JOSA_PAIRS = { ga: ['가', '이'], neun: ['는', '은'], reul: ['를', '을'], wa: ['와', '과'] };
function josa(word, kind) {
  word = String(word == null ? '' : word);
  if (word === '나') {
    if (kind === 'ga') return '내가';
    if (kind === 'neun') return '나는';
    if (kind === 'reul') return '나를';
    if (kind === 'wa') return '나와';
    if (kind === 'ro') return '나로';
    if (kind === 'eui') return '내';
  }
  if (kind === 'eui') return word + '의';
  if (kind === 'do') return word + '도';
  if (kind === 'man') return word + '만';
  if (kind === 'ro') return word + ((hasBatchim(word) && !hasRieulBatchim(word)) ? '으로' : '로');
  var pair = JOSA_PAIRS[kind];
  if (!pair) return word + kind;
  return word + (hasBatchim(word) ? pair[1] : pair[0]);
}

var SAVE_KEY = 'b2_shelter_save_v1';
var MEMO_KEY = 'b2_shelter_memos_v1';
var END_KEY = 'b2_shelter_endings_v1';

function storeGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
function storeSet(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* ignore */ } }
function storeDel(k) { try { window.localStorage.removeItem(k); } catch (e) { /* ignore */ } }

/* ---------------------------------------------------------------- items */
var ITEMS = {
  water:      { name: '생수 6병',     short: '생수',     ico: '💧', desc: '💧 물 +4',        x: 42.8, y: 55.8, pw: 12.4, ph: 8.4 },
  ramen:      { name: '라면 한 박스', short: '라면',     ico: '🍜', desc: '🍜 식량 +4',      x: 50.2, y: 41.4, pw: 10.4, ph: 7.6 },
  radio:      { name: '휴대용 라디오', short: '라디오',   ico: '📻', desc: '구조 신호·예보',   x: 45.2, y: 48.3, pw: 8.6,  ph: 5.2 },
  medkit:     { name: '구급함',       short: '구급함',   ico: '⛑️', desc: '부상·질병 치료',   x: 56.9, y: 35.3, pw: 7.2,  ph: 4.6, lab: 'top' },
  flashlight: { name: '손전등',       short: '손전등',   ico: '🔦', desc: '탐험·침입자 대비', x: 76.6, y: 43.9, pw: 7.6,  ph: 4.4 },
  powerbank:  { name: '보조배터리',   short: '배터리',   ico: '🔋', desc: '라디오·구조 교신', x: 20.2, y: 57.4, pw: 7.0,  ph: 5.2 },
  tape:       { name: '청테이프',     short: '청테이프', ico: '🩹', desc: '환풍기·누수 봉쇄', x: 42.6, y: 35.0, pw: 6.2,  ph: 4.8, lab: 'top' },
  blanket:    { name: '두꺼운 담요',   short: '담요',     ico: '🛌', desc: '저체온 방지·멘탈', x: 30.5, y: 50.4, pw: 9.2,  ph: 5.8, lab: 'top' },
  family:     { name: '가족 챙기기',   short: '가족',     ico: '👪', desc: '엄마·동생 동행',   x: 61.0, y: 50.6, pw: 0,    ph: 0 }
};
var ITEM_ORDER = ['water', 'ramen', 'radio', 'medkit', 'flashlight', 'powerbank', 'tape', 'blanket', 'family'];
var BAG_MAX = 6;

/* ---------------------------------------------------------------- members / endings */
var MEMBERS = {
  mom: { name: '엄마', ico: '👩' },
  me:  { name: '나',   ico: '🧑' },
  sis: { name: '동생', ico: '👧' }
};
var MEMBER_ORDER = ['mom', 'me', 'sis'];

var ENDINGS = {
  rescue: {
    ico: '🚁', sub: '해피 엔딩', cls: '', title: '구조대 구출',
    hint: '라디오 구조 신호 6/6을 채우면 다음 날 아침 구출',
    text: '라디오에서 들린 마지막 좌표. 새벽, 지상에서 헬기 소리가 가까워졌다. 밧줄이 내려오고 엄마가 먼저 동생을 안아 올렸다. 15층에서 시작된 밤이, 마침내 끝났다.'
  },
  day60: {
    ico: '🌅', sub: '생존자', cls: '', title: '60일 완주',
    hint: 'DAY 60 아침까지 살아남기',
    text: 'DAY 60. 지하 2층의 60번째 아침이 밝았다. 세상은 아직 조용하지 않지만, 우리는 살아 있다. 랜턴 불꽃이 어제보다 조금 더 밝아 보인다.'
  },
  community: {
    ico: '🤝', sub: '히든 엔딩', cls: 'hidden-e', title: '아파트 공동체',
    hint: 'DAY 60 + 가족 모두 생존 + 이웃 4명 이상 + 멘탈 70 이상',
    text: '우리는 혼자 살아남지 않았다. 나눈 약, 나눈 물, 나눈 라면. 60일째 아침, 802호와 803호의 문이 나란히 열리고 지하 주차장에 웃음소리가 퍼진다.'
  },
  collapse: {
    ico: '💧', sub: '배드 엔딩', cls: 'bad', title: '갈증 · 식량 고갈',
    hint: '물·식량이 떨어져 가족 모두 쓰러지면',
    text: '물통이 비었고, 라면 상자는 오래전에 바닥을 보였다. 랜턴 불꽃이 흔들리다 꺼졌다. 차가운 콘크리트 위로 마지막 숨소리가 잦아든다.'
  },
  door: {
    ico: '🚪', sub: '배드 엔딩', cls: 'bad', title: '문을 잘못 열었다',
    hint: '소음이 높을 때 손전등 없이 문을 열면',
    text: '문 밖에 있던 건 이웃이 아니었다. 손전등도 없이 열린 철문 틈으로 낯선 그림자가 밀고 들어왔다. 다시는 문이 열리지 않았다.'
  },
  cold: {
    ico: '❄️', sub: '배드 엔딩', cls: 'bad', title: '저체온 · 질병',
    hint: '한기·질병·부상을 방치해 가족 모두 쓰러지면',
    text: '담요도 구급함도 없이 한파와 열을 그냥 지나쳤다. 입김이 하얗게 굳고, 가족의 손이 차갑게 식어간다. 지하 2층은 끝내 봄을 보지 못했다.'
  }
};
var ENDING_ORDER = ['rescue', 'day60', 'community', 'collapse', 'door', 'cold'];

/* ---------------------------------------------------------------- state */
var S = null; // save state
var P = { paused: false, modal: null, evacuating: false, lastSec: undefined, urgent: false, confirmReset: false };

function newScavState() { return { timeLeft: 60, bag: [], picked: [], left: 0, timeout: false }; }
function baseState() {
  return { v: 1, screen: 'title', phase: 0, muted: false, scav: newScavState(), b: null, ending: null };
}
function mkMem() {
  return { hp: 100, thirst: 0, hunger: 0, sick: 0, injured: 0, busy: false, alive: true, down: false, cause: null, diedSeq: 0 };
}

function saveGame() {
  if (!S) return;
  if (S.screen === 'ending') return;
  try { storeSet(SAVE_KEY, JSON.stringify(S)); } catch (e) { /* ignore */ }
}
function loadSave() {
  var raw = storeGet(SAVE_KEY);
  if (!raw) return null;
  try {
    var o = JSON.parse(raw);
    if (!o || o.v !== 1 || !o.phase) return null;
    if (o.phase === 1 && !o.scav) return null;
    if (o.phase === 2 && (!o.b || !o.b.mem)) return null;
    return o;
  } catch (e) { return null; }
}
function clearSave() { storeDel(SAVE_KEY); }

/* ---------------------------------------------------------------- audio (Web Audio procedural) */
var SND = (function () {
  var ctx = null, master = null, noiseBuf = null;
  var siren = { on: false, osc: null, lfo: null };
  var beatTimer = null;
  var crackTimer = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.55;
      master.connect(ctx.destination);
    } catch (e) { ctx = null; }
    return ctx;
  }
  function init() {
    var c = ensure();
    if (c && c.state === 'suspended') { try { c.resume(); } catch (e) { /* ignore */ } }
  }
  function ok() { return !!(ctx && master && S && !S.muted); }
  function setMuted(m) {
    ensure();
    if (!master) return;
    try { master.gain.value = m ? 0 : 0.55; } catch (e) { /* ignore */ }
    if (m) { stopHeart(); stopSiren(); }
  }
  function nbuf() {
    if (noiseBuf) return noiseBuf;
    var len = Math.floor(ctx.sampleRate * 1.0);
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = noiseBuf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return noiseBuf;
  }
  function tone(freq, dur, type, vol, when, slideTo) {
    if (!ok()) return;
    try {
      var t0 = ctx.currentTime + (when || 0);
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t0);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(Math.max(0.0002, vol), t0 + Math.min(0.012, dur * 0.25));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(master);
      o.start(t0); o.stop(t0 + dur + 0.04);
    } catch (e) { /* ignore */ }
  }
  function noise(dur, vol, ftype, freq, q, when) {
    if (!ok()) return;
    try {
      var t0 = ctx.currentTime + (when || 0);
      var src = ctx.createBufferSource(); src.buffer = nbuf(); src.loop = true;
      var f = ctx.createBiquadFilter(); f.type = ftype || 'lowpass'; f.frequency.setValueAtTime(freq || 1200, t0); f.Q.value = q || 0.8;
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(f); f.connect(g); g.connect(master);
      src.start(t0); src.stop(t0 + dur + 0.04);
    } catch (e) { /* ignore */ }
  }

  function startSiren() {
    if (siren.on || !ensure() || !ok()) return;
    try {
      var o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 520;
      var lfo = ctx.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = 0.85;
      var lfoG = ctx.createGain(); lfoG.gain.value = 150;
      lfo.connect(lfoG); lfoG.connect(o.frequency);
      var f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
      var g = ctx.createGain(); g.gain.value = 0.02;
      o.connect(f); f.connect(g); g.connect(master);
      o.start(); lfo.start();
      siren = { on: true, osc: o, lfo: lfo };
    } catch (e) { siren.on = false; }
  }
  function stopSiren() {
    if (!siren.on) return;
    try { siren.osc.stop(); siren.lfo.stop(); } catch (e) { /* ignore */ }
    siren = { on: false, osc: null, lfo: null };
  }
  function beat() {
    if (!ok()) return;
    tone(64, 0.13, 'sine', 0.44, 0, 42);
    tone(54, 0.13, 'sine', 0.32, 0.17, 36);
  }
  function startHeart(fast) {
    if (beatTimer) { if (startHeart.fast === !!fast) return; stopHeart(); }
    if (!ok()) return;
    startHeart.fast = !!fast;
    beat();
    beatTimer = setInterval(beat, fast ? 440 : 660);
  }
  function setHeartFast(fast) {
    if (startHeart.fast === !!fast && beatTimer) return;
    startHeart(fast);
  }
  function stopHeart() { if (beatTimer) { clearInterval(beatTimer); beatTimer = null; } }
  function startCrackle() {
    if (crackTimer) return;
    crackTimer = setInterval(function () {
      if (!ok() || !S || S.screen !== 'bunker' || P.modal === 'pause' || P.modal === 'memo') return;
      noise(0.05 + Math.random() * 0.05, 0.045 + Math.random() * 0.04, 'lowpass', 1400 + Math.random() * 700, 1.2);
      if (Math.random() < 0.45) tone(1400 + Math.random() * 900, 0.02, 'square', 0.012);
    }, 1700);
  }
  function stopCrackle() { if (crackTimer) { clearInterval(crackTimer); crackTimer = null; } }

  var api = {
    init: init, setMuted: setMuted,
    startSiren: startSiren, stopSiren: stopSiren,
    startHeart: startHeart, setHeartFast: setHeartFast, stopHeart: stopHeart,
    startCrackle: startCrackle, stopCrackle: stopCrackle,
    click: function () { tone(880, 0.03, 'square', 0.04); },
    tick: function () { tone(1400, 0.025, 'square', 0.045); },
    grab: function () { tone(620, 0.08, 'triangle', 0.16, 0, 990); tone(1240, 0.07, 'sine', 0.1, 0.055, 1500); },
    drop: function () { tone(440, 0.11, 'triangle', 0.14, 0, 230); },
    deny: function () { tone(190, 0.09, 'square', 0.1); tone(145, 0.11, 'square', 0.1, 0.1); },
    evac: function () { noise(0.5, 0.16, 'bandpass', 700, 0.7); tone(88, 0.5, 'sine', 0.4, 0, 44); },
    door: function () { noise(0.28, 0.42, 'lowpass', 260, 0.9); tone(72, 0.36, 'sine', 0.45, 0, 38); },
    flip: function () { noise(0.13, 0.11, 'bandpass', 2200, 1.2); noise(0.08, 0.07, 'bandpass', 1500, 1.2, 0.09); },
    radio: function () { noise(0.38, 0.1, 'bandpass', 1300, 0.9); noise(0.22, 0.07, 'bandpass', 1900, 1.0, 0.28); },
    knock: function () { [0, 0.24, 0.48].forEach(function (w) { tone(122, 0.09, 'sine', 0.5, w, 55); noise(0.03, 0.18, 'lowpass', 300, 1, w); }); },
    gulp: function () { [0, 0.13, 0.26].forEach(function (w, i) { tone(320 - i * 22, 0.09, 'sine', 0.13, w, 190); }); },
    crunch: function () { [0, 0.07, 0.15].forEach(function (w) { noise(0.05, 0.13, 'highpass', 900, 0.8, w); }); },
    chime: function () { [523, 659, 784, 1047, 1319].forEach(function (f, i) { tone(f, 0.34, 'sine', 0.15, i * 0.11); }); },
    chord: function () { [196, 233, 294, 392, 587].forEach(function (f, i) { tone(f, 1.5, 'sine', 0.1, i * 0.03); }); },
    slosh: function () { noise(0.2, 0.1, 'bandpass', 500, 1.0); }
  };
  return api;
})();

/* ---------------------------------------------------------------- stage fit */
var stageScale = 1;
function fitStage() {
  var stage = $('stage');
  var vw = window.innerWidth, vh = window.innerHeight;
  var sc = Math.min(vw / 390, vh / 844);
  if (!isFinite(sc) || sc <= 0) sc = 1;
  stageScale = sc;
  var wide = (vw / vh) > (390 / 844 + 0.06);
  document.body.classList.toggle('wide', wide);
  document.documentElement.setAttribute('data-wide', wide ? 'true' : 'false');
  var tx = (vw - 390 * sc) / 2, ty = (vh - 844 * sc) / 2;
  var tf = 'translate(' + tx.toFixed(2) + 'px,' + ty.toFixed(2) + 'px) scale(' + sc.toFixed(4) + ')';
  stage.style.setProperty('--stf', tf);
  stage.style.transform = tf;
  var probe = $('safeProbe'), cs = getComputedStyle(probe);
  var sat = (parseFloat(cs.paddingTop) || 0) / sc;
  var sab = (parseFloat(cs.paddingBottom) || 0) / sc;
  stage.style.setProperty('--sat', Math.min(48, Math.max(0, sat)).toFixed(1) + 'px');
  stage.style.setProperty('--sab', Math.min(38, Math.max(0, sab)).toFixed(1) + 'px');
}

/* ---------------------------------------------------------------- toast */
var toastT = null;
function toast(msg, cls) {
  var el = (S && S.screen === 'bunker') ? $('bkToast') : $('scavToast');
  var other = (el === $('bkToast')) ? $('scavToast') : $('bkToast');
  if (other) other.classList.remove('show');
  if (!el) return;
  el.textContent = msg;
  el.className = 'toast show' + (cls ? (' ' + cls) : '');
  clearTimeout(toastT);
  toastT = setTimeout(function () { el.classList.remove('show'); }, 2000);
}

/* ================================================================ SCAVENGE */
function renderHotspots() {
  var layer = $('hotLayer');
  var picked = S.scav.picked || [];
  var full = S.scav.bag.length >= BAG_MAX;
  var html = '';
  ITEM_ORDER.forEach(function (id) {
    var it = ITEMS[id];
    var taken = picked.indexOf(id) !== -1;
    html += '<button class="hot' + (it.lab === 'top' ? ' labTop' : '') + (taken ? ' taken' : (full ? ' bagfull' : '')) + '" data-item="' + id + '" style="--x:' + it.x + '%; --y:' + it.y + '%" aria-label="' + it.name + '">' +
      '<span class="ring"></span><span class="orb">' + it.ico + '</span><span class="lab">' + it.name + '</span><span class="chk">✓</span></button>';
  });
  layer.innerHTML = html;
}
function updateBagFullState() {
  if (!S || !S.scav) return;
  var full = S.scav.bag.length >= BAG_MAX;
  var hots = $('hotLayer').querySelectorAll('.hot');
  for (var i = 0; i < hots.length; i++) {
    var el = hots[i];
    el.classList.toggle('bagfull', full && !el.classList.contains('taken'));
  }
}

function renderPatches() {
  var box = $('scavPatches');
  var html = '';
  (S.scav.picked || []).forEach(function (id) {
    var it = ITEMS[id];
    if (!it.pw) return;
    html += '<div class="takenPatch" data-item="' + id + '" style="--px:' + it.x + '%; --py:' + it.y + '%;">✓ ' + it.short + '</div>';
  });
  box.innerHTML = html;
}

function renderTray(popIndex) {
  var tray = $('tray');
  var bag = S.scav.bag;
  var html = '';
  for (var i = 0; i < BAG_MAX; i++) {
    if (bag[i]) {
      var it = ITEMS[bag[i]];
      html += '<button class="slot filled' + (popIndex === i ? ' pop' : '') + '" data-slot="' + i + '" data-item="' + bag[i] + '" aria-label="' + it.name + ' 버리기"><span class="ico">' + it.ico + '</span><span class="nm">' + it.short + '</span></button>';
    } else {
      html += '<div class="slot"><span class="ico">＋</span><span class="nm">빈 칸</span></div>';
    }
  }
  tray.innerHTML = html;
  $('hudBag').textContent = bag.length + '/' + BAG_MAX;
  $('dockTitle').textContent = '🎒 가방 ' + bag.length + '/' + BAG_MAX;
  $('bagChip').classList.toggle('full', bag.length >= BAG_MAX);
}

function updateScavTimer() {
  var t = Math.max(0, Math.ceil(S.scav.timeLeft));
  var s = pad2(Math.floor(t / 60)) + ':' + pad2(t % 60);
  var el = $('hudTimer');
  if (el.textContent !== s) el.textContent = s;
  var urgent = t <= 15;
  $('timerChip').classList.toggle('urgent', urgent);
  $('sirenVignette').classList.toggle('urgent', urgent);
  $('evacBonus').textContent = '시간 보너스 +' + Math.min(12, Math.round(S.scav.timeLeft / 5));
  if (urgent !== P.urgent) {
    P.urgent = urgent;
    if (urgent && S.screen === 'scav' && !S.muted && !P.paused && !P.modal) SND.startHeart(true);
    if (!urgent) SND.stopHeart();
  }
}

function enterScav(isFresh) {
  hideAllScreens();
  $('scrScav').classList.remove('hidden');
  S.screen = 'scav'; S.phase = 1;
  P.paused = false; P.modal = null; P.evacuating = false; P.urgent = S.scav.timeLeft <= 15; P.lastSec = Math.ceil(S.scav.timeLeft);
  renderHotspots(); renderPatches(); renderTray(-1); updateScavTimer();
  $('scavHint').classList.remove('fade');
  setTimeout(function () { if (S && S.screen === 'scav') $('scavHint').classList.add('fade'); }, 5200);
  syncAudio();
  if (isFresh) saveGame();
}

function pickItem(id) {
  if (!S || S.screen !== 'scav' || P.evacuating) return;
  if (S.scav.picked.indexOf(id) !== -1) return;
  var it = ITEMS[id];
  if (S.scav.bag.length >= BAG_MAX) {
    SND.deny();
    toast('🎒 가방이 가득 찼어요! 아래 슬롯을 탭해 하나 버리세요', 'bad');
    var hot = $('hotLayer').querySelector('[data-item="' + id + '"]');
    if (hot) { hot.classList.remove('shake'); void hot.offsetWidth; hot.classList.add('shake'); }
    return;
  }
  S.scav.bag.push(id);
  S.scav.picked.push(id);
  SND.grab();
  var hotEl = $('hotLayer').querySelector('[data-item="' + id + '"]');
  if (hotEl) { hotEl.classList.add('taken'); hotEl.classList.remove('bagfull'); }
  if (it.pw) {
    var p = document.createElement('div');
    p.className = 'takenPatch'; p.dataset.item = id;
    p.style.setProperty('--px', it.x + '%'); p.style.setProperty('--py', it.y + '%');
    p.textContent = '✓ ' + it.short;
    $('scavPatches').appendChild(p);
  }
  updateBagFullState();
  renderTray(S.scav.bag.length - 1);
  if (id === 'family') toast('👪 엄마·동생 챙김! 셋이 함께 대피한다');
  else toast(it.ico + ' ' + it.name + ' 챙김! ' + it.desc);
  saveGame();
}

function dropItem(id) {
  if (!S || S.screen !== 'scav' || P.evacuating) return;
  var bi = S.scav.bag.indexOf(id);
  if (bi === -1) return;
  S.scav.bag.splice(bi, 1);
  var pi = S.scav.picked.indexOf(id);
  if (pi !== -1) S.scav.picked.splice(pi, 1);
  var hotEl = $('hotLayer').querySelector('[data-item="' + id + '"]');
  if (hotEl) hotEl.classList.remove('taken');
  var patch = $('scavPatches').querySelector('[data-item="' + id + '"]');
  if (patch && patch.parentNode) patch.parentNode.removeChild(patch);
  updateBagFullState();
  SND.drop();
  renderTray(-1);
  toast(ITEMS[id].ico + ' ' + ITEMS[id].name + ' 버림');
  saveGame();
}

function requestEvac() {
  if (!S || S.screen !== 'scav' || P.evacuating) return;
  var bag = S.scav.bag;
  var empty = bag.length === 0;
  var noFam = bag.indexOf('family') === -1;
  if (!empty && !noFam) { evacuate(); return; }
  var lines = [];
  if (empty) lines.push('<b>가방이 비어 있습니다.</b><br>빈손으로 내려가면 식량·물 없이 체력 70으로 시작하고 멘탈이 10 떨어집니다.');
  if (noFam) lines.push('<b>가족을 두고 혼자 내려갑니다.</b><br>엄마·동생을 두고 가면 멘탈이 35 떨어집니다.');
  $('evacMsg').innerHTML = lines.join('<br><br>');
  P.modal = 'evac';
  $('mdEvac').classList.remove('hidden');
  SND.click();
}
function cancelEvac() {
  if (P.modal !== 'evac') return;
  P.modal = null;
  $('mdEvac').classList.add('hidden');
  if (S && S.screen === 'scav') P.lastSec = Math.ceil(S.scav.timeLeft);
  SND.click();
}
function confirmEvac() {
  if (P.modal !== 'evac') return;
  P.modal = null;
  $('mdEvac').classList.add('hidden');
  evacuate();
}

function evacuate() {
  if (!S || S.screen !== 'scav' || P.evacuating) return;
  var left = Math.ceil(S.scav.timeLeft);
  var bonus = Math.min(12, Math.round(left / 5));
  P.evacuating = true;
  SND.stopSiren(); SND.stopHeart(); SND.evac();
  S.scav.left = left; S.scav.timeout = false;
  startBunker(S.scav.bag.slice(), { bonus: bonus, timeout: false, left: left });
  P.evacuating = false;
}

function scavTimeout() {
  if (!S || S.screen !== 'scav' || P.evacuating) return;
  P.evacuating = true;
  SND.stopSiren(); SND.stopHeart(); SND.door();
  var empty = S.scav.bag.length === 0;
  $('sirenVignette').classList.add('urgent');
  toast(empty ? '⏰ 00:00! 빈손으로 뛰어내려왔다…' : '⏰ 00:00! 사이렌이 끊기며 계단으로 뛰어내렸다!', 'bad');
  S.scav.left = 0; S.scav.timeout = true;
  setTimeout(function () {
    if (!S || S.screen !== 'scav') return;
    var bag = S.scav.bag.slice();
    P.evacuating = false;
    startBunker(bag, { bonus: 0, timeout: true, left: 0 });
  }, 950);
}

/* ================================================================ BUNKER CORE */
function membersOf(b) { return b.family ? ['mom', 'me', 'sis'] : ['me']; }
function aliveList(b) { return membersOf(b).filter(function (w) { return b.mem[w].alive && !b.mem[w].down; }); }
function nm(w) { return MEMBERS[w] ? MEMBERS[w].name : w; }
function nameGroup(list) {
  if (!list || !list.length) return '';
  var s = nm(list[0]);
  if (list.length > 1) s += ' 외 ' + (list.length - 1) + '명';
  return s;
}
function weakest(b) {
  var list = aliveList(b);
  if (!list.length) return 'me';
  list.sort(function (a, c) {
    var da = b.mem[a].hp - (a === 'sis' ? 8 : 0);
    var dc = b.mem[c].hp - (c === 'sis' ? 8 : 0);
    return da - dc;
  });
  return list[0];
}
function statusOf(b, w) {
  var m = b.mem[w];
  if (!m.alive || m.down) return { key: 'down', label: '쓰러짐', cls: 'gray' };
  if (m.busy) return { key: 'busy', label: '탐험 중', cls: 'blue' };
  if (m.sick > 0) return { key: 'sick', label: '감기', cls: 'bad' };
  if (m.injured > 0) return { key: 'injured', label: '부상', cls: 'bad' };
  if (m.thirst >= 1) return { key: 'thirst', label: '갈증', cls: 'warn' };
  if (m.hunger >= 1) return { key: 'hunger', label: '허기', cls: 'warn' };
  return { key: 'normal', label: '정상', cls: 'ok' };
}

function collapseMember(w, cause) {
  var b = S.b; var m = b.mem[w];
  if (!m || !m.alive || m.down) return;
  m.down = true; m.alive = true; m.hp = 0; m.busy = false;
  m.cause = cause || 'starve';
  b.deadSeq = (b.deadSeq || 0) + 1;
  m.diedSeq = b.deadSeq;
  b.morale = clamp(b.morale - 25, 0, 100);
  if (!b.eventFallen) b.eventFallen = [];
  if (b.eventFallen.indexOf(w) === -1) b.eventFallen.push(w);
}
function checkPartyCollapse() {
  var b = S.b; if (!b || !b.mem) return null;
  var list = membersOf(b).map(function (w) { return b.mem[w]; });
  if (list.some(function (m) { return m.alive && !m.down; })) return null;
  list.sort(function (a, c) { return (a.diedSeq || 0) - (c.diedSeq || 0); });
  var last = list[list.length - 1];
  if (b.chills > 0 || (last && (last.cause === 'cold' || last.cause === 'sick' || last.cause === 'injury'))) return 'cold';
  return 'collapse';
}

/* H : action helper handed to event choices */
var H = {
  _bonus: null,
  add: function (k, n) {
    if (n === undefined) n = 1;
    var bonus = 0;
    if (n > 0 && S.b.family && (k === 'water' || k === 'food')) {
      bonus = Math.max(1, Math.round(n * 0.5));
      if (H._bonus) H._bonus[k] = (H._bonus[k] || 0) + bonus;
    }
    S.b[k] = clamp(S.b[k] + n + bonus, 0, 999);
    return n + bonus;
  },
  morale: function (n) { S.b.morale = clamp(S.b.morale + n, 0, 100); },
  noise: function (n) { S.b.noise = clamp(S.b.noise + n, 0, 5); },
  radio: function (n) { S.b.radioProg = clamp(S.b.radioProg + n, 0, 6); },
  help: function (n) { S.b.neighbors += (n || 1); },
  chill: function (n) { S.b.chills = clamp(S.b.chills + n, 0, 9); },
  hurt: function (who, n, cause) {
    var b = S.b;
    var list = (who === 'all') ? aliveList(b) : [who];
    list.forEach(function (w) {
      if (who !== 'all') { var wm = b.mem[w]; if (!wm || !wm.alive || wm.down) return; }
      var m = b.mem[w]; if (!m || !m.alive) return;
      m.hp = clamp(m.hp - n, 0, 100);
      if (m.hp <= 0) collapseMember(w, cause || 'hurt');
    });
  },
  heal: function (who, n) {
    var b = S.b; var list = (who === 'all') ? aliveList(b) : [who];
    list.forEach(function (w) { var m = b.mem[w]; if (m && m.alive && !m.down) m.hp = clamp(m.hp + n, 0, 100); });
  },
  sick: function (who, days) { var m = S.b.mem[who]; if (m && m.alive && !m.down) m.sick = Math.max(m.sick, days || 3); },
  injure: function (who, days) { var m = S.b.mem[who]; if (m && m.alive && !m.down) m.injured = Math.max(m.injured, days || 4); },
  cure: function (who) { var m = S.b.mem[who]; if (m && m.alive && !m.down) { m.sick = 0; m.injured = 0; } },
  end: function (key) { S.pendingEndKey = key; }
};

/* ================================================================ EVENTS (45+) */
var EVENTS = [
  /* ---------- knocks & neighbors ---------- */
  {
    id: 'knock_vent', icon: '🚪', title: '환풍기 너머 노크 소리가 들린다...', w: 0, special: true,
    desc: '세 번, 두 번, 또 세 번. 사람 손이 확실하다.',
    choices: [
      { t: '문 열어주기', run: function () {
          H.add('water', 1); H.help(1); H.morale(4);
          return '803호 아주머니였다. 딸과 함께 피신 중이라며 생수를 나눠 주고 돌아갔다. (💧 +1 · 이웃 +1 · 멘탈 +4)';
        } },
      { t: '조용히 버티기', run: function () {
          H.morale(-2);
          return '노크 소리가 한참 뒤에 멈췄다. 모른 척 넘기기엔 찜찜하다. (멘탈 -2)';
        } }
    ]
  },
  {
    id: 'neighbor_medicine', icon: '🩹', title: '802호 아저씨가 해열제를 찾는다…', w: 6,
    desc: '문틈 사이로 차가운 한기가 느껴진다.',
    cond: function (b) { return b.day >= 3; },
    choices: [
      { t: '구급함에서 나눠주기', run: function () {
          if (S.b.meds > 0) { H.add('meds', -1); H.help(1); H.morale(6); H.add('food', 2); return '아저씨가 고맙다며 라면 두 개를 쥐여줬다. (⛑️ -1 · 🍜 +2 · 이웃 +1 · 멘탈 +6)'; }
          H.morale(-3); return '구급함이 없다. 미안한 마음만 남았다. (멘탈 -3)';
        } },
      { t: '모른 척한다', run: function () { H.morale(-3); return '발소리가 천천히 멀어졌다. (멘탈 -3)'; } }
    ]
  },
  {
    id: 'neighbor_trade', icon: '🔄', title: '805호 가족이 교환을 제안한다', w: 6,
    desc: '라면과 물, 무엇을 바꿀까?',
    cond: function (b) { return b.day >= 2; },
    stack: true,
    choices: [
      { t: '라면 2 ↔ 물 3', run: function () {
          if (S.b.food >= 2) { H.add('food', -2); H.add('water', 3); H.help(1); return '라면 두 개를 주고 생수 세 병을 받았다. (🍜 -2 · 💧 +3 · 이웃 +1)'; }
          return '라면이 모자란다. 어색하게 고개만 끄덕였다. (멘탈 -1)';
        } },
      { t: '물 2 ↔ 라면 3', run: function () {
          if (S.b.water >= 2) { H.add('water', -2); H.add('food', 3); H.help(1); return '생수 두 병을 주고 라면 세 개를 받았다. (💧 -2 · 🍜 +3 · 이웃 +1)'; }
          return '물이 모자라 거래를 못 했다. (멘탈 -1)';
        } },
      { t: '정중히 거절한다', run: function () { return '서로 고개만 끄덕이고 헤어졌다.'; } }
    ]
  },
  {
    id: 'neighbor_baby', icon: '👶', title: '802호에서 아기 울음과 기침이 번갈아 들린다', w: 5,
    desc: '문밖이 조용해지지 않는다.',
    cond: function (b) { return b.day >= 3; },
    choices: [
      { t: '물 1 나눠주기', run: function () {
          if (S.b.water >= 1) { H.add('water', -1); H.help(1); H.morale(5); return '따뜻한 물 한 병을 문 앞에 놓아두었다. (💧 -1 · 이웃 +1 · 멘탈 +5)'; }
          H.morale(-2); return '나눠 줄 물이 없다. 문밖이 다시 조용해졌다. (멘탈 -2)';
        } },
      { t: '문을 닫는다', run: function () { H.morale(-3); return '울음소리가 멀어지는 동안 마음이 무거웠다. (멘탈 -3)'; } }
    ]
  },
  {
    id: 'neighbor_guard', icon: '🛡️', title: '주민 몇 명이 1층 경비실에 모인다더라', w: 4,
    desc: '오늘 밤 배급과 구조 소식이 오간다고 한다.',
    cond: function (b) { return b.day >= 5; },
    choices: [
      { t: '자료를 들고 나가본다', run: function () { H.help(1); H.morale(4); H.noise(1); return '이웃들과 정보를 나눴다. 구조 신호 이야기도 들었다. (이웃 +1 · 멘탈 +4 · 소음 +1)'; } },
      { t: '혼자 지킨다', run: function () { H.morale(-1); return '혼자 있는 게 더 안전하다고 생각했다. (멘탈 -1)'; } }
    ]
  },
  {
    id: 'neighbor_tape', icon: '🔧', title: '803호 아저씨가 약 봉투를 들고 교환을 제안한다', w: 5,
    desc: '환풍기에서 새는 바람을 막아 달란다.',
    cond: function (b) { return b.day >= 6; },
    stack: true,
    choices: [
      { t: '청테이프로 환풍기 막아주기', run: function () {
          if (S.b.tape > 0) { H.add('tape', -1); H.add('meds', 1); H.help(1); H.morale(4); return '아저씨 집 환풍기를 막아주고 약 한 봉지를 받았다. (🩹 -1 · ⛑️ +1 · 이웃 +1 · 멘탈 +4)'; }
          H.morale(-2); return '청테이프가 없다. 아저씨는 실망한 채 돌아섰다. (멘탈 -2)';
        } },
      { t: '물 2로 약 1 교환', run: function () {
          if (S.b.water >= 2) { H.add('water', -2); H.add('meds', 1); H.help(1); return '생수 두 병으로 해열제 한 봉지를 바꿨다. (💧 -2 · ⛑️ +1 · 이웃 +1)'; }
          return '물이 모자란다. 거래가 성사되지 않았다. (멘탈 -1)';
        } },
      { t: '사양한다', run: function () { H.morale(-1); return '아쉬운 표정으로 돌아섰다. (멘탈 -1)'; } }
    ]
  },
  {
    id: 'neighbor_share', icon: '🥫', title: '12층 아주머니가 비상식량을 들고 내려왔다', w: 4,
    desc: '한 보따리 들고 지하까지 내려왔다고 한다.',
    cond: function (b) { return b.day >= 8; },
    choices: [
      { t: '함께 나눈다 (라면 2)', run: function () {
          if (S.b.food >= 2) { H.add('food', -2); H.add('water', 1); H.help(1); H.morale(8); return '라면 두 개를 나누고 생수 한 병을 얻었다. (🍜 -2 · 💧 +1 · 이웃 +1 · 멘탈 +8)'; }
          H.morale(-2); return '나눌 라면이 없다. 미안함이 남았다. (멘탈 -2)';
        } },
      { t: '그냥 받는다', run: function () { H.add('food', 1); H.morale(-4); return '고맙다고만 했다. 뒷맛이 개운치 않다. (🍜 +1 · 멘탈 -4)'; } }
    ]
  },
  {
    id: 'neighbor_kid', icon: '🧒', title: '환풍기 너머 아이 목소리가 구급약을 찾는다', w: 5,
    desc: '“아픈데 약이 없어요…”',
    cond: function (b) { return b.day >= 4; },
    choices: [
      { t: '구급함 일부 나눠주기', run: function () {
          if (S.b.meds > 0) { H.add('meds', -1); H.help(1); H.morale(6); return '약을 반으로 나눠 건넸다. (⛑️ -1 · 이웃 +1 · 멘탈 +6)'; }
          H.morale(-3); return '구급함이 없다. 미안함만 남았다. (멘탈 -3)';
        } },
      { t: '조용히 지낸다', run: function () { H.morale(-2); return '목소리가 점점 작아졌다. (멘탈 -2)'; } }
    ]
  },

  /* ---------- intruders & noise ---------- */
  {
    id: 'bgm_car_alarm', icon: '🚨', title: '옆 차 경보음이 밤새 울린다', w: 5,
    desc: '지하 주차장 전체에 경보가 퍼진다.',
    cond: function (b) { return b.day >= 3; },
    choices: [
      { t: '손전등으로 배터리 뽑기', run: function () {
          if (S.b.gear.flashlight) { H.noise(-1); H.morale(2); return '손전등으로 차 문을 열고 배터리를 뽑았다. 경보가 뚝 끊겼다. (소음 -1 · 멘탈 +2)'; }
          H.noise(2); H.hurt('all', 4); return '어둠 속에서 배터리를 찾지 못했다. 잠을 설쳤다. (소음 +2 · 전원 체력 -4)';
        } },
      { t: '그냥 둔다', run: function () { H.noise(2); return '경보음이 지하 2층을 울린다. (소음 +2)'; } }
    ]
  },
  {
    id: 'intruder_probe', icon: '🔩', title: '쇠지렛대가 철문을 긁는 소리…', w: 6,
    desc: '방금 전 소음이 컸다. 문 밖에 누군가 서 있다.',
    cond: function (b) { return b.day >= 4 && b.noise >= 2; },
    stack: true,
    choices: [
      { t: '문 열어주기', run: function () {
          if (S.b.gear.flashlight) { H.morale(4); H.noise(-1); return '손전등을 얼굴에 비추자 낯선 남자가 놀라 물러섰다. 발소리가 멀어진다. (멘탈 +4 · 소음 -1)'; }
          H.end('door'); return '문이 열리자 낯선 그림자가 밀고 들어왔다…';
        } },
      { t: '숨죽이고 버틴다', run: function () {
          if (S.b.noise >= 4) { H.add('food', -2); H.hurt('all', 15); H.noise(-2); H.morale(-6); return '철문이 밀려 열렸다! 식량을 빼앗기고 다쳤다. (🍜 -2 · 전원 체력 -15 · 멘탈 -6)'; }
          H.morale(-3); H.noise(-1); return '문고리를 잡는 소리… 잠시 후 발소리가 멀어졌다. (멘탈 -3 · 소음 -1)';
        } }
    ]
  },
  {
    id: 'intruder_foot', icon: '👣', title: '철문 앞에서 발소리가 멈췄다', w: 5,
    desc: '문틈으로 그림자가 스쳐 지나간다.',
    cond: function (b) { return b.day >= 5 && b.noise >= 1; },
    choices: [
      { t: '숨을 죽인다', run: function () { H.morale(-3); H.noise(-1); return '문고리를 잡는 소리가 한참 이어지다 멈췄다. (멘탈 -3 · 소음 -1)'; } },
      { t: '문틈으로 손전등 비추기', run: function () {
          if (S.b.gear.flashlight) { H.noise(-1); H.morale(3); return '빛에 놀란 그림자가 뒤뚱거리며 물러났다. (소음 -1 · 멘탈 +3)'; }
          H.noise(1); H.morale(-4); return '어둠에선 아무것도 보이지 않는다. 오히려 소리가 커졌다. (소음 +1 · 멘탈 -4)';
        } }
    ]
  },
  {
    id: 'noise_radio', icon: '📻', title: '누군가 옆 차에서 라디오를 크게 틀었다', w: 3,
    desc: '누가 아직 살아 있었나 보다. 문제는 소리가 크다는 것.',
    cond: function (b) { return b.day >= 5; },
    choices: [
      { t: '항의하러 간다', run: function () { H.noise(-1); H.morale(-2); return '얼굴 붉은 남자가 볼륨을 줄이고 문을 잠갔다. (소음 -1 · 멘탈 -2)'; } },
      { t: '귀를 막는다', run: function () { H.noise(1); return '노랫소리가 지하를 울린다. (소음 +1)'; } }
    ]
  },

  /* ---------- radio / rescue signal ---------- */
  {
    id: 'radio_clear', icon: '📻', title: '라디오 잡음 사이 선명한 목소리…', w: 6, cond: function (b) { return b.gear.radio && b.day - (b.lastRadioDay || -9) >= 5; },
    desc: '“생존자는 안전한 곳에서 구조 신호를 보내세요.” 신호가 아직 살아 있다.',
    choices: [
      { t: '송신 버튼을 누른다', run: function () { H.radio(1); H.noise(1); H.morale(4); return '우리 위치를 반복해 외쳤다. (구조 신호 +1 · 소음 +1 · 멘탈 +4)'; } },
      { t: '주파수만 기억한다', run: function () { H.morale(1); return '조용히 주파수를 메모했다. (멘탈 +1)'; } }
    ]
  },
  {
    id: 'radio_boost', icon: '📡', title: '구조대 주파수가 잡혔다 — 출력이 약하다', w: 8,
    desc: '보조배터리를 연결하면 잡음 너머로 신호가 닿을지도.',
    cond: function (b) { return b.gear.radio && b.batteries > 0 && b.day - (b.lastRadioDay || -9) >= 5; },
    choices: [
      { t: '보조배터리 연결', run: function () {
          if (S.b.batteries > 0) { H.add('batteries', -1); H.radio(2); H.morale(6); SND.radio(); return '신호가 두 배로 선명해졌다. (구조 신호 +2 · 🔋 -1 · 멘탈 +6)'; }
          H.morale(1); return '배터리가 없다… 잡음만 들린다. (멘탈 +1)';
        } },
      { t: '아끼고 듣기만', run: function () { H.morale(2); return '조용히 듣다가 라디오를 껐다. (멘탈 +2)'; } }
    ]
  },
  {
    id: 'radio_army', icon: '📻', title: '“거점 구조 신호 수신 확인 중…”', w: 5,
    desc: '지상에 아직 구조대가 남아 있다.',
    cond: function (b) { return b.gear.radio && b.day - (b.lastRadioDay || -9) >= 5; },
    choices: [
      { t: '좌표를 반복 송신한다', run: function () { H.radio(1); H.noise(1); SND.radio(); return '우리 좌표를 여러 번 읊었다. (구조 신호 +1 · 소음 +1)'; } },
      { t: '조용히 듣는다', run: function () { H.morale(2); return '목소리를 들으니 가슴이 조금 따뜻해졌다. (멘탈 +2)'; } }
    ]
  },
  {
    id: 'radio_morse', icon: '📻', title: '모스부호 소리가 반복된다', w: 4,
    desc: '짧게, 길게, 또 짧게. 누군가 신호를 보내고 있다.',
    cond: function (b) { return b.gear.radio && b.day - (b.lastRadioDay || -9) >= 5; },
    choices: [
      { t: '받아 적어 해독한다', run: function () { H.radio(1); return '규칙적으로 반복되는 구조 좌표였다. (구조 신호 +1)'; } },
      { t: '무시한다', run: function () { return '잡음만 남았다.'; } }
    ]
  },
  {
    id: 'radio_power', icon: '🔋', title: '라디오 배터리가 간당간당하다', w: 4,
    desc: '보조배터리로 충전할 수 있을지도.',
    cond: function (b) { return b.gear.radio && b.gear.powerbank; },
    choices: [
      { t: '보조배터리로 충전', run: function () { H.add('batteries', 1); SND.click(); return '라디오에 배터리 한 칸을 충전했다. (🔋 +1)'; } },
      { t: '라디오를 끈다', run: function () { H.morale(-2); return '전원을 껐다. 정적이 더 무겁게 느껴진다. (멘탈 -2)'; } }
    ]
  },
  {
    id: 'radio_song', icon: '🎵', title: '라디오에서 희미하게 노래가 흐른다', w: 4,
    desc: '오래 전에 듣던 노래가 잡음 섞여 흘러나온다.',
    choices: [
      { t: '가족과 같이 듣는다', run: function () { H.morale(6); return '잠시 모두가 조용히 노래를 들었다. (멘탈 +6)'; } },
      { t: '내일을 위해 끈다', run: function () { return '전원을 껐다. 아쉬움은 작게 남았다.'; } }
    ]
  },
  {
    id: 'roof_antenna', icon: '📡', title: '옥상 안테나를 떠올린다', w: 5,
    desc: '라디오를 들고 올라가면 구조 신호를 직접 쏠 수 있을지도.',
    cond: function (b) { return b.gear.radio && b.day >= 12 && b.day - (b.lastRadioDay || -9) >= 5; },
    stack: true,
    choices: [
      { t: '라디오 들고 옥상에 오른다', run: function () {
          if (S.b.gear.flashlight) { H.radio(2); H.noise(1); H.hurt('all', 5); SND.radio(); return '어두운 계단을 오르고 신호를 쐈다! (구조 신호 +2 · 소음 +1 · 전원 체력 -5)'; }
          H.radio(1); H.noise(2); H.hurt('me', 12); return '어두운 계단에서 발을 헛디뎠다. 그래도 신호는 남겼다. (구조 신호 +1 · 소음 +2 · 나 체력 -12)';
        } },
      { t: '위험하니 참는다', run: function () { H.morale(-1); return '계단은 아직 위험하다. (멘탈 -1)'; } }
    ]
  },
  {
    id: 'army_signal', icon: '🚁', title: '군 구조대 주파수 교신 — “위치를 알려달라”', w: 0, special: true,
    desc: '드디어 구조대의 목소리가 또렷하게 잡혔다!',
    choices: [
      { t: '좌표와 인원을 송신한다', run: function () { H.radio(2); H.noise(1); H.morale(8); SND.radio(); return '구조대가 좌표를 확인했다! (구조 신호 +2 · 소음 +1 · 멘탈 +8)'; } },
      { t: '가족 수를 확인해 천천히 답한다', run: function () { H.radio(1); H.morale(4); SND.radio(); return '또렷한 목소리로 하나씩 답했다. (구조 신호 +1 · 멘탈 +4)'; } }
    ]
  },
  {
    id: 'army_searchlight', icon: '🔦', title: '지상에서 탐조등 불빛이 훑고 지나간다', w: 6,
    desc: '누군가 지하로 들어오는 입구를 비추고 있다.',
    cond: function (b) { return b.day >= 48; },
    choices: [
      { t: '손전등으로 신호를 보낸다', run: function () {
          if (S.b.gear.flashlight) { H.radio(1); H.noise(1); H.morale(4); return '지상에서 빛이 한 번 깜빡였다. 봤다! (구조 신호 +1 · 소음 +1 · 멘탈 +4)'; }
          H.morale(-3); return '신호를 보낼 불빛이 없다. (멘탈 -3)';
        } },
      { t: '불을 끄고 숨는다', run: function () { H.morale(-2); H.noise(-1); return '탐조등이 멀어졌다. (멘탈 -2 · 소음 -1)'; } }
    ]
  },

  /* ---------- expeditions (type: exp) ---------- */
  {
    id: 'exp_store', icon: '🏪', title: '803호 편의점 — 아직 물과 컵라면이 남아 있을지도', w: 7, type: 'exp', stack: true,
    desc: '같은 아파트 8층. 문이 열려 있다면 한 번쯤 가볼 만하다.',
    cond: function (b) { return b.day >= 2; },
    dest: { key: 'store', label: '803호 편의점', to: '으로', base: 0.72, loot: { water: [5, 7], food: [4, 6] }, inj: 0.2 }
  },
  {
    id: 'exp_pharmacy', icon: '💊', title: '1층 약국 — 해열제와 붕대가 있으면…', w: 5, type: 'exp', stack: true,
    desc: '유리문이 깨져 있다. 안에 약이 남았을지도.',
    cond: function (b) { return b.day >= 3; },
    dest: { key: 'pharmacy', label: '1층 약국', to: '으로', base: 0.7, loot: { meds: [1, 2], water: [2, 3], food: [2, 3] }, inj: 0.18 }
  },
  {
    id: 'exp_water', icon: '🚰', title: '지상 소방 급수차 — 물을 받을 수 있다', w: 5, type: 'exp', stack: true,
    desc: '1층 입구에 멈춰 선 급수차. 호스를 돌리면 물이 나올지도.',
    cond: function (b) { return b.day >= 4; },
    dest: { key: 'water', label: '지상 소방 급수차', to: '로', base: 0.66, loot: { water: [8, 11] }, inj: 0.22 }
  },
  {
    id: 'exp_vending', icon: '🥤', title: 'B1 자판기 — 동전만 있으면 음료를 뽑을 수 있다', w: 4, type: 'exp', stack: true,
    desc: '한 층 위. 가깝지만 어둡다.',
    cond: function (b) { return b.day >= 3; },
    dest: { key: 'vending', label: 'B1 자판기', to: '로', base: 0.78, loot: { water: [3, 5], food: [2, 3] }, inj: 0.1 }
  },
  {
    id: 'exp_box', icon: '📦', title: '807호 비상 창고 — 이삿짐 상자가 쌓여 있다', w: 4, type: 'exp', stack: true,
    desc: '주인 없는 이삿짐. 식량과 생활용품이 있을지도.',
    cond: function (b) { return b.day >= 5; },
    dest: { key: 'box', label: '807호 비상 창고', to: '로', base: 0.68, loot: { food: [3, 5], tape: [1, 1], batteries: [1, 1] }, inj: 0.16 }
  },

  /* ---------- ventilation / cold / infrastructure ---------- */
  {
    id: 'vent_smoke', icon: '💨', title: '환풍기 너머 매캐한 연기가 스며든다', w: 6,
    desc: '위층에서 불이 났다. 숨 쉴 틈이 없다.',
    cond: function (b) { return b.day >= 6; },
    stack: true,
    choices: [
      { t: '청테이프로 환풍기 봉쇄', run: function () {
          if (S.b.tape > 0) { H.add('tape', -1); H.morale(3); return '연기가 스며드는 틈을 꼼꼼히 막았다. (🩹 -1 · 멘탈 +3)'; }
          H.hurt('all', 8); return '청테이프가 없다! 연기를 그대로 마셨다. (전원 체력 -8)';
        } },
      { t: '젖은 수건으로 막는다', run: function () {
          if (S.b.water >= 1) { H.add('water', -1); H.hurt('all', 6); return '수건으로 덮었지만 연기가 조금씩 샌다. (💧 -1 · 전원 체력 -6)'; }
          H.hurt('all', 10); return '젖힐 물도 없다. 연기를 마셨다. (전원 체력 -10)';
        } },
      { t: '문을 닫고 버틴다', run: function () { H.hurt('all', 14); return '목이 타들어간다. (전원 체력 -14)'; } }
    ]
  },
  {
    id: 'vent_gas', icon: '🔥', title: '환풍기에서 타는 냄새와 가스 냄새가 난다', w: 4,
    desc: '고개가 어질해진다. 빨리 막아야 한다.',
    cond: function (b) { return b.day >= 10; },
    stack: true,
    choices: [
      { t: '청테이프로 틀어막는다', run: function () {
          if (S.b.tape > 0) { H.add('tape', -1); return '환풍기를 바닥까지 밀봉했다. 냄새가 뚝 끊겼다. (🩹 -1)'; }
          H.hurt('all', 12); return '막을 것이 없다… 머리가 어지럽다. (전원 체력 -12)';
        } },
      { t: '차 안으로 대피한다', run: function () { H.hurt('all', 5); H.morale(-3); H.noise(1); return '차문을 닫고 버텼다. 숨은 쉴 수 있었다. (전원 체력 -5 · 소음 +1 · 멘탈 -3)'; } }
    ]
  },
  {
    id: 'cold_snap', icon: '❄️', title: '주차장 온도가 뚝 떨어졌다', w: 6,
    desc: '입김이 하얗게 보인다. 한기가 뼈를 파고든다.',
    cond: function (b) { return b.day >= 8; },
    stack: true,
    choices: [
      { t: '두꺼운 담요로 모두를 덮는다', run: function () {
          if (S.b.gear.blanket) { H.morale(5); return '담요 하나에 온 가족이 붙어 앉았다. (멘탈 +5 · 한기 없음)'; }
          H.chill(2); H.hurt('all', 5); return '담요가 없다… 옷을 겹쳐 입고 버텼다. (한기 2일 · 전원 체력 -5)';
        } },
      { t: '차 안 히터를 켠다', run: function () { H.noise(1); H.hurt('all', 5); H.chill(1); return '엔진 소리가 지하에 울린다. 따뜻하긴 하다. (소음 +1 · 한기 1일 · 체력 -5)'; } },
      { t: '랜턴 불 옆에서 버틴다', run: function () { H.chill(2); H.hurt('all', 6); return '불기운은 오래가지 않았다. (한기 2일 · 전원 체력 -6)'; } }
    ]
  },
  {
    id: 'water_leak', icon: '💧', title: '천장에서 지하수가 뚝뚝 떨어진다', w: 5,
    desc: '차가운 물이 바닥으로 흘러내린다.',
    cond: function (b) { return b.day >= 4; },
    stack: true,
    choices: [
      { t: '청테이프와 판자로 막는다', run: function () {
          if (S.b.tape > 0) { H.add('tape', -1); H.morale(2); return '누수 틈을 막았다. (🩹 -1 · 멘탈 +2)'; }
          H.hurt('all', 5); H.chill(1); return '막지 못해 바닥이 젖었다. (전원 체력 -5 · 한기 1일)';
        } },
      { t: '양동이로 받아 쓴다', run: function () {
          var w = weakest(S.b);
          H.add('water', 2); H.sick(w, 2);
          return '빗물을 받았지만 마시고 나니 배가 슬슬 아프다. (💧 +2 · ' + nm(w) + ' 감기)';
        } },
      { t: '모른 척한다', run: function () { H.morale(-3); H.hurt('all', 4); return '물웅덩이가 점점 넓어진다. (멘탈 -3 · 전원 체력 -4)'; } }
    ]
  },
  {
    id: 'blackout', icon: '💡', title: '주차장 비상등이 꺼졌다', w: 4,
    desc: '칠흑 같은 어둠. 동생이 울음을 참는다.',
    cond: function (b) { return b.day >= 3; },
    stack: true,
    choices: [
      { t: '손전등으로 주변 확인', run: function () {
          if (S.b.gear.flashlight) { H.morale(4); H.add('batteries', 1); return '손전등 불빛 아래 구석에서 떨어진 배터리를 찾았다. (🔋 +1 · 멘탈 +4)'; }
          H.morale(-5); return '캄캄하다. 아무것도 보이지 않는다. (멘탈 -5)';
        } },
      { t: '라디오 불빛에 기댄다', run: function () {
          if (S.b.gear.radio) { H.morale(-1); return '라디오 작은 불빛만 반짝인다. (멘탈 -1)'; }
          H.morale(-5); return '기댈 불빛조차 없다. (멘탈 -5)';
        } },
      { t: '어둠에 적응한다', run: function () { H.morale(-4); H.noise(-1); return '눈이 어둠에 익었다. 오히려 조용해졌다. (소음 -1 · 멘탈 -4)'; } }
    ]
  },
  {
    id: 'aftershock', icon: '🌊', title: '다시 한 번 땅이 흔들린다', w: 5,
    desc: '천장 먼지가 쏟아지고, 라디오가 바닥으로 떨어졌다.',
    cond: function (b) { return b.day >= 5; },
    choices: [
      { t: '가족을 끌어안고 엎드린다', run: function () { H.hurt('all', 4); H.morale(-3); H.noise(1); return '잠시 후 잠잠해졌다. 심장이 막 뛴다. (전원 체력 -4 · 멘탈 -3 · 소음 +1)'; } },
      { t: '차 밑으로 몸을 피한다', run: function () { H.hurt('all', 2); H.morale(-2); H.add('food', 1); return '차가 삐걱거렸지만 무사하다. 차 밑에서 떨어진 통조림을 찾았다. (🍜 +1 · 체력 -2)'; } }
    ]
  },
  {
    id: 'pillar_crack', icon: '🧱', title: '기둥에 굵은 금이 가기 시작했다', w: 4,
    desc: 'B2 기둥에서 미세한 먼지가 떨어진다.',
    cond: function (b) { return b.day >= 18; },
    choices: [
      { t: '다른 기둥 쪽으로 옮긴다', run: function () { H.hurt('all', 6); H.noise(1); H.morale(-2); return '자리를 옮기느라 모두 지쳤다. (전원 체력 -6 · 소음 +1 · 멘탈 -2)'; } },
      { t: '그대로 있는다', run: function () { H.hurt('all', 10); H.morale(-4); return '밤새 먼지가 떨어졌다. (전원 체력 -10 · 멘탈 -4)'; } }
    ]
  },
  {
    id: 'slip_oil', icon: '🛢️', title: '바닥 기름 웅덩이에 발을 헛디뎠다', w: 4,
    desc: '한 사람이 크게 넘어졌다.',
    cond: function (b) { return b.day >= 6; },
    stack: true,
    choices: [
      { t: '구급함으로 바로 치료', run: function () {
          var w = weakest(S.b);
          if (S.b.meds > 0) { H.add('meds', -1); H.hurt(w, 8); return josa(nm(w), 'eui') + ' 상처를 씻고 붕대로 감았다. (⛑️ -1 · 체력 -8)'; }
          H.injure(w, 4); H.hurt(w, 14, 'injury'); return '구급함이 없다… ' + josa(nm(w), 'ga') + ' 다리를 절뚝인다. (부상 · 체력 -14)';
        } },
      { t: '그냥 참는다', run: function () { var w = weakest(S.b); H.injure(w, 4); H.hurt(w, 12, 'injury'); return josa(nm(w), 'ga') + ' 다리를 절뚝인다. (부상 · 체력 -12)'; } }
    ]
  },
  {
    id: 'rain_in', icon: '🌧️', title: '빗물이 차도처럼 흘러든다', w: 4,
    desc: '주차장 경사로를 타고 물이 밀려온다.',
    cond: function (b) { return b.day >= 5; },
    choices: [
      { t: '식량을 높은 곳으로 옮긴다', run: function () { return '박스를 선반 위로 올렸다. 식량은 무사하다.'; } },
      { t: '그냥 둔다', run: function () { var n = Math.min(2, S.b.food); if (n > 0) { H.add('food', -n); return '상자 밑이 젖었다… 라면 ' + n + '개를 잃었다. (🍜 -' + n + ')'; } return '잃을 식량조차 없다…'; } }
    ]
  },
  {
    id: 'lantern_fuel', icon: '🏮', title: '랜턴 기름이 바닥을 보인다', w: 3,
    desc: '불꽃이 가늘어지고 있다.',
    cond: function (b) { return b.day >= 6; },
    choices: [
      { t: '차 휘발유를 조금 옮긴다', run: function () { H.noise(1); H.morale(2); return '불꽃이 다시 살아났다. (소음 +1 · 멘탈 +2)'; } },
      { t: '랜턴을 아낀다', run: function () { H.morale(-5); H.chill(1); return '어둠 속 저녁이 길다. (멘탈 -5 · 한기 1일)'; } }
    ]
  },

  /* ---------- family & mood ---------- */
  {
    id: 'stray_cat', icon: '🐈', title: '배고픈 길고양이가 차 밑에서 고개를 내민다', w: 4,
    desc: '야윈 고양이가 이쪽을 빤히 본다.',
    cond: function (b) { return b.day >= 3; },
    choices: [
      { t: '식량을 조금 나눠준다', run: function () {
          if (S.b.food >= 1) { H.add('food', -1); H.morale(6); return '고양이가 몸을 부빈다. 마음이 조금 풀린다. (🍜 -1 · 멘탈 +6)'; }
          H.morale(-3); return '줄 것이 없다. 고양이가 떠났다. (멘탈 -3)';
        } },
      { t: '쫓아낸다', run: function () { H.morale(-2); return '동생이 조용히 울었다. (멘탈 -2)'; } }
    ]
  },
  {
    id: 'sister_fever', icon: '🤒', title: '동생이 밤새 기침한다', w: 6,
    desc: '이마가 뜨겁다. 열이 오르고 있다.',
    cond: function (b) { return b.family && b.mem.sis.alive && b.day >= 6; },
    stack: true,
    choices: [
      { t: '구급함에서 해열제 꺼내기', run: function () {
          if (S.b.meds > 0) { H.add('meds', -1); H.cure('sis'); H.heal('sis', 16); H.morale(4); return '열이 조금씩 내렸다. (⛑️ -1 · 동생 체력 +16 · 멘탈 +4)'; }
          H.sick('sis', 3); H.hurt('sis', 12, 'sick'); H.morale(-4); return '구급함이 없다… 열이 더 오른다. (동생 감기 · 체력 -12)';
        } },
      { t: '담요를 덮이고 지켜본다', run: function () {
          if (S.b.gear.blanket) { H.heal('sis', 4); return '담요 속에서 잠이 들었다. 체온이 오른다. (동생 체력 +4)'; }
          H.sick('sis', 3); H.hurt('sis', 10, 'sick'); H.morale(-4); return '얇은 옷으로는 부족했다. (동생 감기 · 체력 -10)';
        } },
      { t: '그냥 둔다', run: function () { H.sick('sis', 4); H.hurt('sis', 14, 'sick'); H.morale(-5); return '기침이 점점 심해진다. (동생 감기 · 체력 -14 · 멘탈 -5)'; } }
    ]
  },
  {
    id: 'mom_back', icon: '🧍', title: '엄마가 허리를 펴지 못한다', w: 4,
    desc: '차가운 바닥에서 자고 난 뒤부터다.',
    cond: function (b) { return b.family && b.mem.mom.alive && b.day >= 7; },
    choices: [
      { t: '내가 가족을 챙긴다', run: function () { H.heal('mom', 8); H.morale(4); return '엄마가 억지로 웃으셨다. (엄마 체력 +8 · 멘탈 +4)'; } },
      { t: '엄마에게 기댄다', run: function () { H.hurt('me', 5); H.morale(3); return '서로의 어깨에 기댔다. (나 체력 -5 · 멘탈 +3)'; } }
    ]
  },
  {
    id: 'me_blue', icon: '🫥', title: '가만히 앉아 있으니 눈물이 핑 돈다', w: 4,
    desc: '15층 우리 집 거실이 자꾸 떠오른다.',
    cond: function (b) { return b.day >= 8; },
    choices: [
      { t: '동생 앞에서 웃어 보인다', run: function () { H.morale(5); H.hurt('me', 3); return '동생이 따라 웃었다. (멘탈 +5 · 나 체력 -3)'; } },
      { t: '가족에게 솔직히 털어놓는다', run: function () { H.morale(4); return '말하고 나니 숨이 쉬어졌다. (멘탈 +4)'; } }
    ]
  },
  {
    id: 'old_photo', icon: '📷', title: '젖은 가족사진 액자가 차 밑에서 나왔다', w: 3,
    desc: '유리 안의 얼굴들이 아직 웃고 있다.',
    cond: function (b) { return b.day >= 4; },
    choices: [
      { t: '가족과 함께 본다', run: function () { H.morale(7); return '오래된 웃음이 사진 속에 남아 있다. (멘탈 +7)'; } },
      { t: '조용히 가방에 넣어둔다', run: function () { H.morale(3); return '소중한 물건이 하나 늘었다. (멘탈 +3)'; } }
    ]
  },
  {
    id: 'sister_bday', icon: '🎂', title: '오늘이 동생 생일이었다는 걸 떠올렸다', w: 3,
    desc: '달력도 없이 지냈는데… 오늘이다.',
    cond: function (b) { return b.family && b.mem.sis.alive && b.day >= 10; },
    choices: [
      { t: '라면 하나로 작은 잔치', run: function () {
          if (S.b.food >= 1) { H.add('food', -1); H.morale(10); return '라면 냄새에 동생이 처음으로 크게 웃었다. (🍜 -1 · 멘탈 +10)'; }
          H.morale(3); return '노래만 불러줬다. 그래도 웃었다. (멘탈 +3)';
        } },
      { t: '조용히 안아준다', run: function () { H.morale(4); return '동생이 어깨에 얼굴을 묻었다. (멘탈 +4)'; } }
    ]
  },

  /* ---------- finds in the garage ---------- */
  {
    id: 'car_trunk', icon: '🚗', title: '옆 은색 세단의 트렁크가 살짝 열려 있다', w: 5,
    desc: '주인은 이미 떠났는지 차 안이 텅 비었다.',
    cond: function (b) { return b.day >= 3; },
    choices: [
      { t: '트렁크를 열어본다', run: function () { H.add('food', 2); H.add('water', 1); H.noise(1); return '캠핑용 간식과 생수를 찾았다! (💧 +1 · 🍜 +2 · 소음 +1)'; } },
      { t: '주인 있을까 봐 닫아둔다', run: function () { H.morale(2); return '괜히 찜찜한 마음이 가셨다. (멘탈 +2)'; } }
    ]
  },
  {
    id: 'coins', icon: '🪙', title: '바닥에서 동전 더미를 주웠다', w: 3,
    desc: '자판기에서 쓸 수 있을지도.',
    cond: function (b) { return b.day >= 4; },
    choices: [
      { t: 'B1 자판기로 달려간다', run: function () { H.add('water', 1); H.add('food', 1); H.hurt('me', 5); H.noise(1); return '콜라와 과자를 뽑았다! 문 두드리는 소리에 놀랐지만. (💧 +1 · 🍜 +1 · 소음 +1 · 나 체력 -5)'; } },
      { t: '아껴 둔다', run: function () { H.morale(1); return '주머니에 동전을 넣어두었다. (멘탈 +1)'; } }
    ]
  },
  {
    id: 'mil_ration', icon: '🥫', title: '떨어진 군용 전투식량 봉투', w: 4,
    desc: '포장이 살짝 찢어져 있다.',
    cond: function (b) { return b.day >= 4; },
    choices: [
      { t: '먹어 본다', run: function () { var w = weakest(S.b); H.add('food', 2); H.hurt(w, 6); return '배는 불렀지만 ' + josa(nm(w), 'eui') + ' 속이 살짝 불편하다. (🍜 +2 · 체력 -6)'; } },
      { t: '보관한다', run: function () { H.add('food', 1); return '찢어진 부분을 덜어내고 보관했다. (🍜 +1)'; } }
    ]
  },
  {
    id: 'rain_barrel', icon: '🛢️', title: '빗물이 고인 드럼통', w: 4,
    desc: '불을 피워 끓이면 마실 수 있을지도.',
    cond: function (b) { return b.day >= 8; },
    choices: [
      { t: '끓여서 마신다', run: function () { H.add('water', 2); H.noise(1); return '장작 냄새가 잠깐 퍼졌다. 맑은 물을 얻었다. (💧 +2 · 소음 +1)'; } },
      { t: '화학약품 냄새가 난다… 버린다', run: function () { return '냄새가 이상하다. 손대지 않았다.'; } }
    ]
  },
  {
    id: 'first_aid_find', icon: '🩹', title: '버려진 차량 트렁크에서 구급 상자를 찾았다', w: 3,
    desc: '붕대와 소독약이 들어 있다.',
    cond: function (b) { return b.day >= 5; },
    choices: [
      { t: '챙긴다', run: function () { H.add('meds', 1); return '붕대와 소독약을 얻었다. (⛑️ +1)'; } },
      { t: '그대로 둔다', run: function () { return '필요한 사람이 있겠지.'; } }
    ]
  }
];
var EVENTS_BY_ID = {};
EVENTS.forEach(function (e) { EVENTS_BY_ID[e.id] = e; });
var EXP_IDS = ['exp_store', 'exp_pharmacy', 'exp_water', 'exp_vending', 'exp_box'];
var RADIO_PROG_IDS = ['radio_clear', 'radio_boost', 'radio_army', 'radio_morse', 'roof_antenna'];

/* ---------------------------------------------------------------- event scheduler */
function pickExp(b) {
  var cand = EXP_IDS.filter(function (id) { var e = EVENTS_BY_ID[id]; return !e.cond || e.cond(b); });
  if (!cand.length) cand = ['exp_store'];
  var pool = cand.filter(function (id) { return b.recent.indexOf(id) === -1; });
  var use = pool.length ? pool : cand;
  var ws = use.map(function (id) {
    var w = EVENTS_BY_ID[id].w || 5;
    if (b.water <= 3 && id !== 'exp_box') w *= 1.5;
    if (b.food <= 3 && (id !== 'exp_water')) w *= 1.4;
    return w;
  });
  var tot = ws.reduce(function (a, c) { return a + c; }, 0);
  var r = rnd() * tot;
  for (var i = 0; i < use.length; i++) { r -= ws[i]; if (r <= 0) return use[i]; }
  return use[use.length - 1];
}
function pickEvent(b) {
  var id = pickEventInner(b);
  if (RADIO_PROG_IDS.indexOf(id) !== -1) b.lastRadioDay = b.day;
  return id;
}
function pickEventInner(b) {
  if (b.day === 1) return 'knock_vent';
  if (b.day === 2) return 'exp_store';
  if (b.gear.radio && b.radioProg >= 3 && b.day >= 45 && b.recent.indexOf('army_signal') === -1) return 'army_signal';
  var daysSince = b.day - (b.lastExpDay || 0);
  if (daysSince >= 3) return pickExp(b);
  var pool = EVENTS.filter(function (e) { return !e.type && !e.special && (!e.cond || e.cond(b)) && b.recent.indexOf(e.id) === -1; });
  if (!pool.length) pool = EVENTS.filter(function (e) { return !e.type && !e.special && (!e.cond || e.cond(b)); });
  var ws = pool.map(function (e) {
    var w = e.w || 5;
    if (e.id === 'radio_boost' || e.id === 'radio_clear' || e.id === 'radio_army') { if (b.radioProg >= 5) w *= 0.6; }
    if (e.id === 'intruder_probe' && b.noise >= 4) w *= 1.5;
    return w;
  });
  var tot = ws.reduce(function (a, c) { return a + c; }, 0);
  if (tot <= 0) return 'exp_store';
  var r = rnd() * tot;
  for (var i = 0; i < pool.length; i++) { r -= ws[i]; if (r <= 0) return pool[i].id; }
  return pool[pool.length - 1].id;
}
function makeEvent(b, id) {
  var def = EVENTS_BY_ID[id];
  return {
    id: id, resolved: false, result: '', resultCls: '',
    exp: def && def.type === 'exp' ? { who: 'me', gear: { flash: false, med: false, tape: false } } : null
  };
}

/* ================================================================ BUNKER FLOW */
function buildIntroLog(b, opts) {
  var t = [];
  if (b.flags && b.flags.emptyHand) {
    if (opts.timeout) t.push('⏰ 00:00! 사이렌이 끊기자마자 빈손으로 계단을 뛰어내렸다. 비상식량도 두고 왔다. (체력 70 · 멘탈 -10)');
    else t.push('빈 가방으로 지하 2층까지 뛰어내려왔다. 비상식량도 두고 왔다. (체력 70 · 멘탈 -10)');
  } else if (opts.timeout) {
    t.push('⏰ 00:00! 사이렌이 끊기며 계단으로 뛰어내려왔다. 숨이 턱끝까지 차오른다.');
  } else {
    var bonus = opts.bonus || 0;
    t.push('15층 철문을 잠그고 지하 2층까지 내려왔다.' + (bonus > 0 ? ' 침착하게 시간을 벌었다. (멘탈 +' + bonus + ')' : ''));
  }
  if (b.family) t.push('엄마와 동생이 뒤따라왔다. 셋이서 60일을 버텨야 한다.');
  else t.push('엄마와 동생을 두고 왔다… 발이 떨어지지 않는다. (멘탈 -35)');
  return t.join(' ');
}

var FLAV = [
  '천장 파이프에서 물방울 소리가 규칙적으로 떨어진다.',
  '지상의 소음이 어제보다 조용하다. 오히려 더 불안하다.',
  '차가운 콘크리트 바닥에 온기가 조금씩 밴다.',
  '멀리서 보일러실 기계음이 낮게 울린다.',
  '12월의 찬 공기가 주차장 깊숙이 스며들고 있다.',
  '발소리 없는 아침. 가족의 숨소리만 들린다.',
  '비상등이 희미하게 깜빡인다. 오늘도 무사히 지났다면 좋겠다.',
  '경사로 위로 바람이 휘파람처럼 불어 들어온다.'
];
var EXTRA_THIRST = [
  '자꾸 물병을 본다.',
  '입술이 바짝 마른다.',
  '목이 타는지 침을 삼킨다.'
];
var EXTRA_HUNGRY = [
  '배에서 꾸르륵 소리가 난다. 식량이 아슬아슬하다.',
  '누군가 배를 움켜쥐고 있다. 식량이 아슬아슬하다.',
  '라면 냄새만 떠올려도 군침이 돈다. 식량이 아슬아슬하다.'
];
var EXTRA_GAINED = [
  '어젯밤 배급이 잘 맞았다. 컨디션이 조금 올라왔다.',
  '어젯밤 푹 잤다. 몸이 조금 가볍다.',
  '어젯밤 배급 덕에 기운이 좀 돌아왔다.'
];
var EXTRA_CHILL = [
  '숨을 쉴 때마다 입김이 하얗다. 한기가 가시지 않는다.',
  '손끝이 곱아온다. 한기가 아직 남아 있다.'
];
function pickLine(b, key, arr) {
  if (!b.lineRecent) b.lineRecent = {};
  var hist = (b.lineRecent[key] || []).filter(function (i) { return i < arr.length; });
  var pool = [];
  for (var i = 0; i < arr.length; i++) if (hist.indexOf(i) === -1) pool.push(i);
  if (!pool.length) { hist = []; for (var j = 0; j < arr.length; j++) pool.push(j); }
  var idx = pool[Math.floor(rnd() * pool.length)];
  hist.push(idx);
  var keep = Math.min(2, arr.length - 1);
  if (keep < 1) keep = 1;
  while (hist.length > keep) hist.shift();
  b.lineRecent[key] = hist;
  return arr[idx];
}
function makeMorningLog(b, expRes, notes) {
  var parts = [];
  if (expRes) parts.push(expRes.txt);
  else parts.push(pickLine(b, 'flav', FLAV));
  var extra = '';
  if (notes.fallen && notes.fallen.length) {
    extra = '⚠ ' + josa(nameGroup(notes.fallen), 'ga') + ' 끝내 쓰러졌다…';
  } else if (b.chills > 0) {
    extra = pickLine(b, 'chill', EXTRA_CHILL);
  } else {
    var list = aliveList(b);
    var thirsty = list.filter(function (w) { return b.mem[w].thirst >= 1; });
    var hungry = list.filter(function (w) { return b.mem[w].hunger >= 2; });
    if (thirsty.length) extra = josa(nameGroup(thirsty), 'ga') + ' ' + pickLine(b, 'thirst', EXTRA_THIRST);
    else if (hungry.length) extra = pickLine(b, 'hunger', EXTRA_HUNGRY);
    else if (notes.gained) extra = pickLine(b, 'gained', EXTRA_GAINED);
  }
  if (extra) parts.push(extra);
  return parts.join(' ');
}

/* 예약 계산 — 실제 재고는 유지하고, 토글 ON 인원 수만큼만 예약 */
function reserveCount(b, k) {
  var n = 0;
  var party = membersOf(b);
  MEMBER_ORDER.forEach(function (w) {
    if (party.indexOf(w) === -1) return;
    var r = b.rations[w];
    if (r && r[k]) n++;
  });
  return n;
}
function stockOf(b, k) { return k === 'w' ? b.water : (k === 'f' ? b.food : b.meds); }
function availOf(b, k) { return stockOf(b, k) - reserveCount(b, k); }
function canToggle(w, k) {
  var b = S && S.b; var m = b && b.mem && b.mem[w];
  if (!b || !m || !m.alive || m.busy) return false;
  if (k === 'm') return !!(m.down || m.sick > 0 || m.injured > 0);
  return true;
}
function autoRations() {
  var b = S.b;
  MEMBER_ORDER.forEach(function (w) { b.rations[w] = { w: false, f: false, m: false }; });
  var list = membersOf(b).filter(function (w) { return b.mem[w] && b.mem[w].alive && !b.mem[w].busy; });
  // 1) 쓰러진 가족 — 구급함 + 물 + 라면 세트(재고 있을 때만 자동 예약)
  list.forEach(function (w) {
    var m = b.mem[w]; if (!m.down) return;
    if (availOf(b, 'w') > 0) b.rations[w].w = true;
    if (availOf(b, 'f') > 0) b.rations[w].f = true;
    if (availOf(b, 'm') > 0) b.rations[w].m = true;
  });
  // 2) 물 — 갈증 있는 사람에게 자동 ON
  list.slice().sort(function (a, c) {
    return (b.mem[c].thirst - b.mem[a].thirst) || (b.mem[a].hp - b.mem[c].hp);
  }).forEach(function (w) {
    var m = b.mem[w]; if (m.down) return;
    if (availOf(b, 'w') > 0 && m.thirst >= 1) b.rations[w].w = true;
  });
  // 3) 라면 — 허기 2 이상인 사람에게 자동 ON
  list.slice().sort(function (a, c) {
    return (b.mem[c].hunger - b.mem[a].hunger) || (b.mem[a].hp - b.mem[c].hp);
  }).forEach(function (w) {
    var m = b.mem[w]; if (m.down) return;
    if (availOf(b, 'f') > 0 && m.hunger >= 2) b.rations[w].f = true;
  });
  // 4) 구급함 — 부상·질병(감기) 있는 사람에게 자동 ON
  list.forEach(function (w) {
    var m = b.mem[w]; if (m.down) return;
    if ((m.sick > 0 || m.injured > 0) && availOf(b, 'm') > 0) b.rations[w].m = true;
  });
}

function startBunker(bag, opts) {
  opts = opts || {};
  var has = function (k) { return bag.indexOf(k) !== -1; };
  var emptyHand = bag.length === 0;
  SND.stopSiren(); SND.stopHeart();
  var b = {
    day: 1,
    water: 2 + (has('water') ? 4 : 0),
    food: 2 + (has('ramen') ? 4 : 0),
    meds: has('medkit') ? 2 : 0,
    batteries: has('powerbank') ? 2 : 0,
    tape: has('tape') ? 2 : 0,
    gear: { radio: has('radio'), flashlight: has('flashlight'), blanket: has('blanket'), powerbank: has('powerbank'), medkit: has('medkit') },
    family: has('family'),
    mem: { me: mkMem(), mom: mkMem(), sis: mkMem() },
    morale: has('family') ? 70 : 35,
    noise: 0, neighbors: 0, radioProg: 0, chills: 0, deadSeq: 0,
    rations: { me: { w: false, f: false, m: false }, mom: { w: false, f: false, m: false }, sis: { w: false, f: false, m: false } },
    pendingReturn: null, event: null, log: '', summary: '',
    recent: [], lastExpDay: 0, expCount: 0, lastRadioDay: -9, lineRecent: {},
    flags: { timeout: !!opts.timeout, bonus: opts.bonus || 0, left: opts.left || 0, bag: bag.slice(), emptyHand: emptyHand, hadMedkit: has('medkit') },
    startedAt: Date.now()
  };
  // 빈 가방(타이머 만료·조기 대피 모두 동일 규칙): 구호품 없음 · 체력 70 · 멘탈 -10 · 시간 보너스 없음
  if (emptyHand) {
    b.water = 0; b.food = 0; b.morale = Math.max(0, b.morale - 10);
    b.flags.bonus = 0;
    membersOf(b).forEach(function (w) { if (b.mem[w]) { b.mem[w].hp = 70; } });
  } else if (opts.bonus) {
    b.morale = clamp(b.morale + opts.bonus, 0, 100);
  }
  S.b = b; S.phase = 2; S.screen = 'bunker'; S.ending = null; S.pendingEndKey = null;
  b.log = buildIntroLog(b, opts);
  var firstId = (b.day === 1) ? 'knock_vent' : pickEvent(b);
  b.event = makeEvent(b, firstId);
  b.recent.push(firstId);
  autoRations();
  enterBunker();
  if (firstId === 'knock_vent' || firstId === 'intruder_probe' || firstId === 'intruder_foot') SND.knock();
  saveGame();
}

function enterBunker() {
  hideAllScreens();
  $('scrBunker').classList.remove('hidden');
  S.screen = 'bunker'; S.phase = 2;
  P.paused = false; P.modal = null;
  renderBunker();
  syncAudio();
}

function renderBunker() {
  if (!S || !S.b) return;
  var b = S.b;
  updateBunkerHUD();
  updatePills();
  updateGearStrip();
  updateChill();
  renderClipboard();
  updateStackVisibility();
}
function updateStackVisibility() {
  var top = $('clipboard').offsetTop;
  [['stackWater', 51.2], ['stackFood', 56.8]].forEach(function (p) {
    var el = $(p[0]); if (!el) return;
    var cy = 844 * p[1] / 100;
    el.style.display = (cy + 12 > top) ? 'none' : '';
  });
}

function updateBunkerHUD() {
  var b = S.b;
  $('hudDay').textContent = b.day;
  $('barWater').style.width = clamp(b.water / 10 * 100, 0, 100) + '%';
  $('barFood').style.width = clamp(b.food / 10 * 100, 0, 100) + '%';
  $('barHeart').style.width = clamp(b.morale, 0, 100) + '%';
  $('numWater').textContent = b.water;
  $('numFood').textContent = b.food;
  $('numHeart').textContent = Math.round(b.morale);
  var rw = reserveCount(b, 'w'), rf = reserveCount(b, 'f');
  $('prevWater').textContent = rw > 0 ? '→' + Math.max(0, b.water - rw) : '';
  $('prevFood').textContent = rf > 0 ? '→' + Math.max(0, b.food - rf) : '';
  $('stackWater').querySelector('b').textContent = b.water;
  $('stackFood').querySelector('b').textContent = b.food;
  $('stackWater').style.opacity = b.water > 0 ? 1 : 0.5;
  $('stackFood').style.opacity = b.food > 0 ? 1 : 0.5;
  $('clipDay').textContent = 'DAY ' + b.day + ' 일지';
  var nt = $('clipNoise');
  nt.textContent = (b.noise >= 3 ? '🔊' : (b.noise >= 1 ? '🔉' : '🔇')) + ' 소음 ' + b.noise + '/5';
  nt.classList.toggle('loud', b.noise >= 3);
}

function updatePills() {
  var b = S.b;
  MEMBER_ORDER.forEach(function (w) {
    var el = $('pill_' + w);
    if (!el) return;
    if (!b.family && w !== 'me') { el.style.display = 'none'; return; }
    el.style.display = '';
    var st = statusOf(b, w);
    el.className = 'fpill st-' + st.key;
    el.innerHTML = '<i class="dot"></i><b>' + MEMBERS[w].name + '</b><span>' + st.label + '</span>';
    el.title = st.key === 'down' ? '쓰러짐 — 구급함·물·라면을 오늘 밤 모두 배급하면 내일 아침 회복' : '';
  });
}

function updateGearStrip() {
  var b = S.b;
  var html = '';
  if (b.gear.radio) html += '<span class="gChip">📻 라디오</span>';
  if (b.gear.flashlight) html += '<span class="gChip">🔦 손전등</span>';
  if (b.gear.blanket) html += '<span class="gChip">🛌 담요</span>';
  if (b.gear.powerbank) html += '<span class="gChip">🔋 <b>' + b.batteries + '</b></span>';
  if (b.tape > 0) html += '<span class="gChip">🩹 <b>' + b.tape + '</b></span>';
  if (b.meds > 0) html += '<span class="gChip">⛑️ <b>' + b.meds + '</b></span>';
  if (!html) html = '<span class="gChip dim">🎒 장비 없음</span>';
  $('gearStrip').innerHTML = html;
}

function updateChill() {
  var on = S.b.chills > 0;
  $('chillOverlay').classList.toggle('on', on);
  $('chillFrost').classList.toggle('on', on);
}

function renderClipboard() {
  var b = S.b;
  var ms = $('morningSum');
  if (b.summary) { ms.textContent = b.summary; ms.classList.remove('hidden'); }
  else { ms.textContent = ''; ms.classList.add('hidden'); }
  $('morningLog').textContent = b.log || '';
  renderEvent();
  renderRations();
  updateBunkerHUD();
  var nb = $('btnNextDay');
  var res = !!(b.event && b.event.resolved);
  nb.disabled = !res;
  if (!res) nb.textContent = '⚠ 이벤트를 먼저 선택하세요';
  else if (b.radioProg >= 6) nb.textContent = '🚁 구조 신호 완료 · 다음 날 →';
  else if (b.day >= 60) nb.textContent = '🌅 60일째 아침 맞이 →';
  else nb.textContent = '🌙 다음 날 →';
}

function renderEvent() {
  var b = S.b; var ev = b.event; var box = $('evBox');
  if (!ev) { box.innerHTML = ''; return; }
  var def = EVENTS_BY_ID[ev.id];
  if (!def) { box.innerHTML = ''; return; }
  var h = '';
  h += '<div class="evTitle">' + def.icon + ' ' + def.title + '</div>';
  if (def.desc) h += '<div class="evDesc">' + def.desc + '</div>';
  if (ev.resolved) {
    h += '<div class="evResult ' + (ev.resultCls || '') + '">' + (ev.result || '…') + '</div>';
  } else if (def.type === 'exp') {
    var st = ev.exp;
    var mems = membersOf(b).filter(function (w) { return b.mem[w].alive && !b.mem[w].down; });
    if (mems.indexOf(st.who) === -1) st.who = mems[0] || 'me';
    var who = '';
    mems.forEach(function (w) { who += '<button class="chipSel' + (st.who === w ? ' on' : '') + '" data-expwho="' + w + '">' + MEMBERS[w].name + '</button>'; });
    var gear = '';
    if (b.gear.flashlight) gear += '<button class="chipSel g' + (st.gear.flash ? ' on' : '') + '" data-expgear="flash">🔦 손전등</button>';
    if (b.meds > 0) gear += '<button class="chipSel g' + (st.gear.med ? ' on' : '') + '" data-expgear="med">⛑️ 구급함</button>';
    if (b.tape > 0) gear += '<button class="chipSel g' + (st.gear.tape ? ' on' : '') + '" data-expgear="tape">🩹 청테이프</button>';
    h += '<div class="expRow"><span class="expLab">누가 갈까</span>' + who + '</div>';
    h += '<div class="expRow"><span class="expLab">챙길 장비</span>' + (gear || '<span class="expLab" style="margin:0;color:#8a7454;">없음</span>') + '</div>';
    h += '<div class="expBtns"><button class="evChoice sm" data-expgo="1">🏃 파견 보내기</button><button class="evChoice sm" data-expno="1">✋ 오늘은 참는다</button></div>';
  } else {
    var n = def.choices.length;
    h += '<div class="evChoices' + ((n === 1 || def.stack) ? ' one' : '') + '">';
    def.choices.forEach(function (c, i) {
      var len = c.t.replace(/\s/g, '').length;
      h += '<button class="evChoice' + (len > 11 ? ' sm' : '') + '" data-ci="' + i + '">' + c.t + '</button>';
    });
    h += '</div>';
  }
  box.innerHTML = h;
}

function renderRations() {
  var b = S.b;
  $('rWater').textContent = b.water;
  $('rFood').textContent = b.food;
  $('rMed').textContent = b.meds;
  var cards = $('rationCards');
  cards.classList.toggle('solo', !b.family);
  var html = '';
  MEMBER_ORDER.forEach(function (w) {
    if (!b.family && w !== 'me') return;
    var m = b.mem[w]; var st = statusOf(b, w); var r = b.rations[w] || { w: false, f: false, m: false };
    var needMed = !!(m.down || m.sick > 0 || m.injured > 0);
    var dis = (!m.alive || m.busy) ? ' disabled' : '';
    var title = m.down ? ' title="쓰러짐 — 구급함·물·라면을 오늘 밤 모두 배급하면 내일 아침 회복"' : '';
    html += '<div class="pcard' + (m.busy ? ' busy' : '') + (m.down ? ' down' : '') + '" data-who="' + w + '"' + title + '>' +
      '<div class="pTop"><span class="nm">' + MEMBERS[w].name + '</span><span class="st ' + st.cls + '">' + st.label + '</span></div>' +
      '<div class="pBar"><i class="' + (m.hp < 40 ? 'low' : '') + '" style="width:' + m.hp + '%"></i></div>' +
      '<div class="pBtns">' +
        '<button class="rt w' + (r.w ? ' on' : '') + '" data-who="' + w + '" data-k="w" aria-pressed="' + (r.w ? 'true' : 'false') + '" aria-label="' + MEMBERS[w].name + ' 물 오늘 밤 배급"' + dis + '>💧</button>' +
        '<button class="rt f' + (r.f ? ' on' : '') + '" data-who="' + w + '" data-k="f" aria-pressed="' + (r.f ? 'true' : 'false') + '" aria-label="' + MEMBERS[w].name + ' 라면 오늘 밤 배급"' + dis + '>🍜</button>' +
        '<button class="rt med' + (needMed && b.meds > 0 && !r.m ? ' need' : '') + (r.m ? ' on' : '') + '" data-who="' + w + '" data-k="m" aria-pressed="' + (r.m ? 'true' : 'false') + '" aria-label="' + MEMBERS[w].name + ' 구급함 오늘 밤 사용"' + ((!needMed) ? ' disabled' : dis) + '>⛑️</button>' +
      '</div></div>';
  });
  cards.innerHTML = html;
  syncQuickRations();
  updateRationSummaryUI();
}

function syncQuickRations() {
  var b = S.b; if (!b) return;
  [['w', 'btnAllWater'], ['f', 'btnAllFood']].forEach(function (p) {
    var el = $(p[1]); if (!el) return;
    var k = p[0];
    var elig = membersOf(b).filter(function (w) { return canToggle(w, k); });
    var allOn = elig.length > 0 && elig.every(function (w) { return b.rations[w][k]; });
    el.classList.toggle('on', allOn);
    el.setAttribute('aria-pressed', allOn ? 'true' : 'false');
    el.disabled = elig.length === 0;
  });
}
function updateRationSummaryUI() {
  var b = S && S.b; if (!b || !$('rationPreview')) return;
  $('rWater').textContent = b.water;
  $('rFood').textContent = b.food;
  $('rMed').textContent = b.meds;
  var rw = reserveCount(b, 'w'), rf = reserveCount(b, 'f'), rm = reserveCount(b, 'm');
  var bits = [];
  var downs = membersOf(b).filter(function (w) { return b.mem[w].down; });
  if (downs.length) {
    var ready = downs.filter(function (w) { var r = b.rations[w]; return r.w && r.f && r.m; }).length;
    bits.push('🛌 쓰러짐 ' + downs.length + '명 — ⛑️+💧+🍜 배급 시 회복' + (ready ? ' (' + ready + '명 준비)' : ''));
  }
  bits.push('오늘 밤 💧 -' + rw + ' → ' + Math.max(0, b.water - rw) + ' · 🍜 -' + rf + ' → ' + Math.max(0, b.food - rf));
  if (rm) bits.push('⛑️ -' + rm);
  $('rationPreview').textContent = bits.join(' · ');
}
function updateRationUI() {
  var b = S && S.b; if (!b) return;
  var cards = $('rationCards');
  MEMBER_ORDER.forEach(function (w) {
    var card = cards.querySelector('.pcard[data-who="' + w + '"]');
    if (!card) return;
    var m = b.mem[w]; var r = b.rations[w] || { w: false, f: false, m: false };
    ['w', 'f', 'm'].forEach(function (k) {
      var btn = card.querySelector('button.rt[data-k="' + k + '"]');
      if (!btn) return;
      var on = !!r[k];
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      btn.disabled = !canToggle(w, k);
    });
    var med = card.querySelector('button.rt.med');
    if (med) {
      var needMed = !!(m.down || m.sick > 0 || m.injured > 0);
      med.classList.toggle('need', needMed && b.meds > 0 && !r.m);
    }
    card.classList.toggle('down', !!m.down);
    card.classList.toggle('busy', !!m.busy);
    card.title = m.down ? '쓰러짐 — 구급함·물·라면을 오늘 밤 모두 배급하면 내일 아침 회복' : '';
    var stEl = card.querySelector('.pTop .st');
    if (stEl) { var st = statusOf(b, w); stEl.className = 'st ' + st.cls; stEl.textContent = st.label; }
    var bar = card.querySelector('.pBar i');
    if (bar) { bar.style.width = m.hp + '%'; bar.className = m.hp < 40 ? 'low' : ''; }
  });
  syncQuickRations();
  updateRationSummaryUI();
  updateBunkerHUD();
  updatePills();
}

/* ---------------------------------------------------------------- ration actions */
function toggleRation(w, k) {
  var b = S.b; var m = b && b.mem[w];
  if (!b || !m || !m.alive || m.busy) return;
  if (!canToggle(w, k)) { toast('지금은 치료가 필요 없어요'); return; }
  var r = b.rations[w];
  if (r[k]) { r[k] = false; SND.click(); }
  else {
    if (availOf(b, k) <= 0) {
      var icon = k === 'w' ? '💧 물' : (k === 'f' ? '🍜 식량' : '⛑️ 구급함');
      toast(icon + '이 부족해요!', 'bad'); SND.deny(); return;
    }
    r[k] = true;
    if (k === 'w') SND.gulp(); else if (k === 'f') SND.crunch(); else SND.chime();
  }
  updateRationUI(); saveGame();
}
function toggleAll(k) {
  var b = S && S.b; if (!b) return;
  var elig = membersOf(b).filter(function (w) { return canToggle(w, k); });
  if (!elig.length) { SND.deny(); return; }
  var allOn = elig.every(function (w) { return b.rations[w][k]; });
  if (allOn) {
    elig.forEach(function (w) { b.rations[w][k] = false; });
    SND.click();
  } else {
    var missed = 0;
    elig.forEach(function (w) {
      if (b.rations[w][k]) return;
      if (availOf(b, k) > 0) b.rations[w][k] = true; else missed++;
    });
    if (missed > 0) {
      var icon = k === 'w' ? '💧' : '🍜';
      var nn = k === 'w' ? '물' : '라면';
      toast(icon + ' ' + nn + '이 모자라 ' + missed + '명은 배급하지 못했어요', 'bad');
      SND.deny();
    } else SND.click();
  }
  updateRationUI(); saveGame();
}
function useMed(w) { toggleRation(w, 'm'); }

/* ---------------------------------------------------------------- choices / expedition */
function afterResolve() {
  var b = S.b;
  clipReservations(b);
  if (!S.pendingEndKey) {
    var ek = checkPartyCollapse();
    if (ek) S.pendingEndKey = ek;
  }
  if (S.pendingEndKey) {
    var key = S.pendingEndKey;
    renderBunker(); saveGame();
    setTimeout(function () { if (S && S.pendingEndKey === key) finishEnding(key); }, 1300);
  } else {
    renderBunker(); saveGame();
  }
}

function resolveChoice(i) {
  var b = S.b; if (!b || !b.event || b.event.resolved) return;
  var def = EVENTS_BY_ID[b.event.id];
  if (!def || !def.choices || !def.choices[i]) return;
  var ch = def.choices[i];
  SND.click();
  var out = '';
  H._bonus = {};
  try { out = ch.run(H) || ''; } catch (e) { out = '…'; }
  var fb = H._bonus || {}; H._bonus = null;
  var fbits = [];
  if (fb.water) fbits.push('💧 +' + fb.water);
  if (fb.food) fbits.push('🍜 +' + fb.food);
  if (fbits.length) out += ' 👪 가족 동반 보급: ' + fbits.join(' · ');
  b.event.resolved = true;
  b.event.result = out;
  b.event.resultCls = ch.cls || '';
  SND.flip();
  if (def.id === 'knock_vent' || def.id === 'intruder_probe' || def.id === 'intruder_foot') SND.knock();
  if (def.id.indexOf('radio') === 0 || def.id === 'army_signal' || def.id === 'roof_antenna') SND.radio();
  afterResolve();
}

function dispatchExpedition() {
  var b = S.b; var ev = b && b.event; if (!ev || ev.resolved) return;
  var def = EVENTS_BY_ID[ev.id]; if (!def || def.type !== 'exp') return;
  var st = ev.exp; var w = st.who || 'me'; var m = b.mem[w];
  if (!m || !m.alive) { toast('갈 수 있는 가족이 없어요', 'bad'); return; }
  if (m.busy) { toast('이미 탐험 중이에요', 'bad'); return; }
  if (st.gear.flash && !b.gear.flashlight) st.gear.flash = false;
  if (st.gear.med) { if (b.meds <= 0) st.gear.med = false; else b.meds--; }
  if (st.gear.tape) { if (b.tape <= 0) st.gear.tape = false; else b.tape--; }
  clipReservations(b);
  var rr = b.rations[w];
  if (rr) { rr.w = false; rr.f = false; rr.m = false; }
  m.busy = true;
  b.pendingReturn = { who: w, dest: def.dest, gear: { flash: !!st.gear.flash, med: !!st.gear.med, tape: !!st.gear.tape } };
  b.lastExpDay = b.day; b.expCount = (b.expCount || 0) + 1;
  ev.resolved = true;
  var gl = [];
  if (st.gear.flash) gl.push('손전등');
  if (st.gear.med) gl.push('구급함');
  if (st.gear.tape) gl.push('청테이프');
  ev.result = josa(nm(w), 'ga') + ' ' + josa(def.dest.label, 'ro') + ' 향했다.' + (gl.length ? ' (' + gl.join('·') + ' 지참)' : '') + ' 내일 아침 돌아온다.';
  ev.resultCls = 'good';
  SND.flip(); SND.door();
  afterResolve();
}
function declineExpedition() {
  var b = S.b; var ev = b && b.event; if (!ev || ev.resolved) return;
  ev.resolved = true;
  ev.result = '오늘은 문을 잠그고 버텼다. 내일 기회를 노려보자.';
  ev.resultCls = '';
  SND.flip();
  afterResolve();
}

function clipReservations(b) {
  [['w', 'water'], ['f', 'food'], ['m', 'meds']].forEach(function (p) {
    var k = p[0], stock = b[p[1]];
    var party = membersOf(b);
    for (var i = MEMBER_ORDER.length - 1; i >= 0; i--) {
      var w = MEMBER_ORDER[i];
      if (party.indexOf(w) === -1) continue;
      var r = b.rations[w]; if (!r || !r[k]) continue;
      if (reserveCount(b, k) > stock) r[k] = false;
    }
  });
}

function buildNightSummary(n) {
  var use = '물 ' + n.usedW + ' · 라면 ' + n.usedF + (n.usedM ? ' · 구급함 ' + n.usedM : '');
  var ch = [];
  if (n.thirstCured.length) ch.push('갈증 ' + n.thirstCured.length + '명 회복');
  if (n.hungerCured.length) ch.push('허기 ' + n.hungerCured.length + '명 회복');
  if (n.medUsed.length) ch.push('치료 ' + n.medUsed.length + '명');
  if (n.recovered.length) ch.push(nameGroup(n.recovered) + ' 깨어남');
  if (n.stayedDown.length) ch.push('쓰러짐 ' + n.stayedDown.length + '명 지속');
  if (n.newlyThirsty.length) ch.push('갈증 ' + n.newlyThirsty.length + '명');
  if (n.newlyHungry.length) ch.push('허기 ' + n.newlyHungry.length + '명');
  if (!ch.length) ch.push('결핍 변화 없음');
  return '🌅 어젯밤 ' + use + ' 소모 / ' + ch.join(' · ');
}

function resolveExpedition(b) {
  var r = b.pendingReturn; b.pendingReturn = null;
  if (!r) return null;
  var who = r.who, m = b.mem[who], d = r.dest;
  m.busy = false;
  if (!m.alive || m.down) return null;
  var chance = d.base;
  if (r.gear.flash) chance += 0.22;
  if (r.gear.tape) chance += 0.08;
  if (m.hp < 45) chance -= 0.18;
  if (m.sick > 0) chance -= 0.10;
  if (m.injured > 0) chance -= 0.10;
  if (who === 'sis') chance -= 0.08;
  if (who === 'me') chance += 0.04;
  chance = clamp(chance, 0.15, 0.95);
  var ok = rnd() < chance;
  var got = {}, txt = '';
  var lootMult = b.family ? 1.7 : 1; // 3인 가족 동반 탐험 수확 보정
  if (ok) {
    Object.keys(d.loot).forEach(function (k) {
      var rng = d.loot[k];
      var n = Math.round(rint(rng[0], rng[1]) * lootMult);
      if (rng[0] > 0 && n < 1) n = 1;
      if (n > 0) { got[k] = n; b[k] = clamp(b[k] + n, 0, 999); }
    });
  }
  var inj = false;
  if (!r.gear.med) {
    var p = r.gear.tape ? 0.08 : (d.inj || 0.2);
    if (rnd() < p) inj = true;
  }
  var names = { water: '생수', food: '라면', meds: '구급약', batteries: '배터리', tape: '청테이프' };
  if (ok) {
    txt = josa(nm(who), 'ga') + ' ' + d.label + '에서 돌아왔다! ' + Object.keys(got).map(function (k) { return names[k] + ' ' + got[k]; }).join('·') + ' 확보.';
  } else {
    txt = josa(nm(who), 'ga') + ' ' + d.label + '에서 빈손으로 돌아왔다.';
  }
  if (inj) {
    if (m.injured > 0) m.hp = clamp(m.hp - 10, 0, 100);
    else { m.injured = 4; m.hp = clamp(m.hp - 15, 0, 100); }
    txt += ' ' + (r.gear.med ? '' : '발을 다쳐 절뚝인다. (부상)');
    if (m.hp <= 0) collapseMember(who, 'injury');
  }
  return { ok: ok, txt: txt, got: got, inj: inj, who: who };
}

/* ---------------------------------------------------------------- day advance */
function advanceDay() {
  var b = S.b; if (!b) return;
  if (S.pendingEndKey) { finishEnding(S.pendingEndKey); return; }
  if (!b.event || !b.event.resolved) return;
  var curDay = b.day;
  var hadChills = b.chills > 0;
  var aliveBefore = aliveList(b);
  clipReservations(b);
  SND.flip();

  var n = { usedW: 0, usedF: 0, usedM: 0, thirstCured: [], hungerCured: [], medUsed: [], recovered: [], stayedDown: [], newlyThirsty: [], newlyHungry: [] };

  // 1) 밤 배급 — 단일 규칙: ON = 정확히 1 소모 + 결핍 완전 해소 / OFF = 소모 없음 + 결핍 진행
  membersOf(b).forEach(function (w) {
    var m = b.mem[w]; if (!m || !m.alive) return;
    var r = b.rations[w] || { w: false, f: false, m: false };
    if (m.down) {
      // 쓰러짐 회복: 구급함 + 물 + 라면을 모두 배급하면 다음 날 아침 깨어난다
      if (r.w && r.f && r.m && b.water > 0 && b.food > 0 && b.meds > 0) {
        b.water--; b.food--; b.meds--;
        n.usedW++; n.usedF++; n.usedM++;
        m.down = false; m.hp = 45; m.sick = 0; m.injured = 0; m.cause = null;
        m.thirst = 0; m.hunger = 0;
        n.recovered.push(w);
      } else {
        n.stayedDown.push(w);
      }
      return;
    }
    if (m.busy) {
      m.thirst = Math.min(3, m.thirst + 1); m.hunger = Math.min(4, m.hunger + 1);
      if (m.thirst >= 1) n.newlyThirsty.push(w);
      if (m.hunger >= 1) n.newlyHungry.push(w);
      return;
    }
    var d = 0;
    if (r.w && b.water > 0) {
      b.water--; n.usedW++;
      if (m.thirst >= 1) n.thirstCured.push(w);
      m.thirst = 0; d += 4;
    } else {
      m.thirst = Math.min(3, m.thirst + 1);
      if (m.thirst >= 3) d -= 13; else if (m.thirst >= 2) d -= 8;
      n.newlyThirsty.push(w);
    }
    if (r.f && b.food > 0) {
      b.food--; n.usedF++;
      if (m.hunger >= 1) n.hungerCured.push(w);
      m.hunger = 0; d += 3;
    } else {
      m.hunger = Math.min(4, m.hunger + 1);
      if (m.hunger >= 4) d -= 11; else if (m.hunger >= 3) d -= 6; else if (m.hunger >= 2) d -= 4;
      n.newlyHungry.push(w);
    }
    if (r.m && b.meds > 0 && (m.sick > 0 || m.injured > 0)) {
      b.meds--; n.usedM++; n.medUsed.push(w);
      m.sick = 0; m.injured = 0; d += 18;
    }
    if (r.w && r.f) d += 4;
    if (hadChills) d -= 10;
    if (m.sick > 0) d -= 6;
    if (m.injured > 0) d -= 5;
    if (b.morale <= 15) d -= 4;
    if (d !== 0) m.hp = clamp(m.hp + d, 0, 100);
  });
  if (b.chills > 0) b.chills--;

  // 2) expedition returns
  var expRes = resolveExpedition(b);

  // 3) collapse detection — HP 0 → 쓰러짐(회복 가능 상태)
  membersOf(b).forEach(function (w) {
    var m = b.mem[w];
    if (m.alive && !m.down && m.hp <= 0) {
      var cause = hadChills ? 'cold' : (m.sick > 0 ? 'sick' : (m.injured > 0 ? 'injury' : 'starve'));
      collapseMember(w, cause);
    }
  });
  MEMBER_ORDER.forEach(function (w) { b.rations[w] = { w: false, f: false, m: false }; });
  b.summary = buildNightSummary(n);

  if (S.pendingEndKey) { updateBunkerHUD(); updatePills(); saveGame(); finishEnding(S.pendingEndKey); return; }
  var ek = checkPartyCollapse();
  if (ek) { S.pendingEndKey = ek; updateBunkerHUD(); updatePills(); finishEnding(ek); return; }

  // 4) rescue signal complete at dawn
  if (b.radioProg >= 6) { b.day = Math.min(60, curDay + 1); updateBunkerHUD(); finishEnding('rescue'); return; }

  // 5) day 60 complete
  if (curDay >= 60) {
    var allCapable = membersOf(b).every(function (w) { return b.mem[w].alive && !b.mem[w].down; });
    var hidden = b.family && allCapable && b.neighbors >= 4 && b.morale >= 70;
    finishEnding(hidden ? 'community' : 'day60');
    return;
  }

  // 6) next morning — 소음은 이벤트/선택으로만 변한다(자동 감소 없음 → 누적 유지)
  b.day = curDay + 1;
  var notes = { gained: (n.thirstCured.length > 0 || n.hungerCured.length > 0 || n.recovered.length > 0) };
  notes.fallen = aliveBefore.filter(function (w) { return !b.mem[w].alive || b.mem[w].down; });
  if (b.eventFallen && b.eventFallen.length) {
    b.eventFallen.forEach(function (w) { if (notes.fallen.indexOf(w) === -1) notes.fallen.push(w); });
  }
  b.eventFallen = [];
  b.log = makeMorningLog(b, expRes, notes);
  var eid = pickEvent(b);
  b.event = makeEvent(b, eid);
  b.recent.push(eid); if (b.recent.length > 10) b.recent.shift();
  autoRations();
  renderBunker(); saveGame();

  var def = EVENTS_BY_ID[eid];
  if (def.type === 'exp') SND.flip();
  else if (eid === 'knock_vent' || eid === 'intruder_probe' || eid === 'intruder_foot' || eid === 'neighbor_kid') SND.knock();
  else if (eid.indexOf('radio') === 0 || eid === 'army_signal') SND.radio();
  else SND.flip();
  if (b.chills > 0) toast('🥶 한기가 남아 있다 — 다음 날 몸이 얼어붙어요!', 'bad');
  else if (b.noise >= 3) toast('🔊 소음이 위험 수위! 침입자가 올 수 있어요', 'bad');
}

/* ---------------------------------------------------------------- endings */
function recordEnding(key) {
  var arr = [];
  try { arr = JSON.parse(storeGet(END_KEY) || '[]'); } catch (e) { arr = []; }
  if (!Array.isArray(arr)) arr = [];
  if (arr.indexOf(key) === -1) arr.push(key);
  storeSet(END_KEY, JSON.stringify(arr));
  return arr;
}
function getEndings() {
  try { var a = JSON.parse(storeGet(END_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
}
function endingText(key, b) {
  if (key === 'cold') {
    var blanket = !!(b.gear && b.gear.blanket);
    var med = !!(b.gear && b.gear.medkit) || (b.meds > 0) || !!(b.flags && b.flags.hadMedkit);
    if (!blanket && !med) return ENDINGS.cold.text;
    if (blanket && med) return '담요와 구급함을 챙겼지만, 한파와 열을 끝내 이겨내지 못했다. 입김이 하얗게 굳고, 가족의 손이 차갑게 식어간다. 지하 2층은 끝내 봄을 보지 못했다.';
    if (blanket) return '담요는 있었지만 구급함 없이 한파와 열을 그냥 지나쳤다. 입김이 하얗게 굳고, 가족의 손이 차갑게 식어간다. 지하 2층은 끝내 봄을 보지 못했다.';
    return '구급함은 있었지만 담요 없이 한파를 그냥 지나쳤다. 약으로 버텨 봤지만 입김이 하얗게 굳고, 가족의 손이 차갑게 식어간다. 지하 2층은 끝내 봄을 보지 못했다.';
  }
  if (key === 'rescue' && b && !b.family) {
    return '라디오에서 들린 마지막 좌표. 새벽, 지상에서 헬기 소리가 가까워졌다. 밧줄이 내려왔다. 혼자였지만 끝까지 버텼다. 15층에서 시작된 밤이, 마침내 끝났다.';
  }
  return ENDINGS[key] ? ENDINGS[key].text : (ENDINGS.day60.text);
}
function finishEnding(key) {
  if (!S || !S.b) return;
  var b = S.b;
  S.pendingEndKey = null;
  var def = ENDINGS[key] || ENDINGS.day60;
  var total = membersOf(b).length;
  var alive = aliveList(b).length;
  updateBunkerHUD(); updatePills();
  var stats = {
    day: clamp(b.day, 1, 60), neighbors: b.neighbors, radio: b.radioProg,
    alive: alive, total: total, morale: Math.round(b.morale), exp: b.expCount || 0
  };
  var badges = [];
  if (b.gear.flashlight) badges.push('🔦 어둠을 밝힌 자');
  if (b.gear.blanket) badges.push('🛌 담요 지킴이');
  if (key === 'rescue' || b.radioProg >= 6) badges.push('📻 구조 신호 성공');
  if (b.neighbors >= 3) badges.push('🤝 이웃의 친구');
  if ((b.expCount || 0) >= 3) badges.push('🏃 탐험대장');
  if (alive === total && total > 1) badges.push('👪 가족 모두 생존');
  if (b.radioProg === 0) badges.push('📴 무전 없는 생존');
  if (!badges.length) badges.push('🌱 끝까지 버텼다');
  S.ending = { key: key, day: stats.day, stats: stats, badges: badges, text: endingText(key, b) };
  S.screen = 'ending'; S.phase = 2;
  P.modal = null; P.paused = true;
  clearSave();
  recordEnding(key);
  renderEnding();
  $('mdEnding').classList.remove('hidden');
  SND.stopSiren(); SND.stopHeart(); SND.stopCrackle();
  if (key === 'rescue' || key === 'day60' || key === 'community') SND.chime(); else SND.chord();
}

function renderEnding() {
  if (!S || !S.ending) return;
  var e = S.ending; var def = ENDINGS[e.key] || ENDINGS.day60;
  var st = e.stats;
  $('endBadge').textContent = def.ico;
  var sub = $('endSub'); sub.textContent = def.sub; sub.className = 'endSub' + (def.cls ? (' ' + def.cls) : '');
  $('endTitle').textContent = def.title;
  $('endText').textContent = e.text || def.text;
  var cells = [
    ['DAY ' + st.day, '생존 일수'],
    [st.neighbors + '명', '도운 이웃'],
    [st.radio + '/6', '구조 신호'],
    [st.alive + '/' + st.total, '살아있는 가족'],
    [st.morale, '멘탈'],
    [st.exp + '회', '탐험 파견']
  ];
  $('endStats').innerHTML = cells.map(function (c) { return '<div class="es"><b>' + c[0] + '</b><span>' + c[1] + '</span></div>'; }).join('');
  $('endBadges').innerHTML = e.badges.map(function (x) { return '<span class="eb">' + x + '</span>'; }).join('');
  var got = getEndings();
  $('endGallery').innerHTML = ENDING_ORDER.map(function (k) {
    var d = ENDINGS[k];
    var cls = 'eg' + (got.indexOf(k) !== -1 ? ' got' : '') + (k === e.key ? ' cur' : '');
    return '<button class="' + cls + '" data-eg="' + k + '" aria-label="' + d.title + '">' + d.ico + '</button>';
  }).join('');
}

function renderGallery() {
  if (!$('galList')) return;
  var got = getEndings();
  $('galCount').textContent = got.length + '/' + ENDING_ORDER.length;
  $('galList').innerHTML = ENDING_ORDER.map(function (k) {
    var d = ENDINGS[k];
    if (got.indexOf(k) !== -1) {
      return '<div class="galItem got"><span class="gi">' + d.ico + '</span><div class="gTxt"><b>' + d.title + '</b><em>' + d.sub + ' · 해금</em><p>' + d.text + '</p></div></div>';
    }
    return '<div class="galItem locked"><span class="gi">🔒</span><div class="gTxt"><b>???</b><em>미해금</em><p>힌트: ' + (d.hint || '') + '</p></div></div>';
  }).join('');
}
function openGallery() {
  if (!S) S = baseState();
  renderGallery();
  $('mdGallery').classList.remove('hidden');
  SND.click();
}
function closeGallery() {
  $('mdGallery').classList.add('hidden');
  SND.click();
}

/* ================================================================ SCREENS / MODALS */
function hideAllScreens() {
  ['scrTitle', 'scrScav', 'scrBunker'].forEach(function (id) { $(id).classList.add('hidden'); });
}
function goTitle() {
  hideAllScreens();
  $('mdEnding').classList.add('hidden'); $('mdPause').classList.add('hidden'); $('mdMemo').classList.add('hidden');
  $('mdGallery').classList.add('hidden'); $('mdEvac').classList.add('hidden');
  $('scrTitle').classList.remove('hidden');
  S.screen = 'title'; S.phase = 0; S.ending = null;
  P.paused = false; P.modal = null; P.confirmReset = false;
  refreshContinue();
  var gl = getEndings().length;
  if ($('galInfo')) $('galInfo').textContent = gl + '/' + ENDING_ORDER.length + ' 해금';
  updateMuteUI(); syncAudio();
}

function refreshContinue() {
  var sv = loadSave();
  var btn = $('btnContinue');
  if (sv && sv.phase) {
    btn.classList.remove('hidden');
    var info = '';
    if (sv.phase === 1) info = '60초 대피 파밍 · ' + Math.max(0, Math.ceil(sv.scav.timeLeft)) + '초 남음';
    else info = 'DAY ' + sv.b.day + ' · 지하 2층 생존 중';
    $('contInfo').textContent = info;
  } else {
    btn.classList.add('hidden');
  }
}

function startNewGame() {
  var muted = S ? S.muted : false;
  S = baseState();
  S.muted = muted;
  S.screen = 'scav'; S.phase = 1;
  hideAllScreens();
  $('mdEnding').classList.add('hidden'); $('mdPause').classList.add('hidden'); $('mdMemo').classList.add('hidden');
  $('mdGallery').classList.add('hidden'); $('mdEvac').classList.add('hidden');
  enterScav(true);
  SND.init(); SND.click();
}

function migrateSave(s) {
  if (!s || !s.b || !s.b.mem) return;
  var b = s.b;
  MEMBER_ORDER.forEach(function (w) {
    var m = b.mem[w]; if (!m) return;
    if (typeof m.down !== 'boolean') { m.down = (m.alive === false); m.alive = true; }
    if (m.down) { m.alive = true; m.busy = false; }
  });
  if (!b.rations) b.rations = {};
  MEMBER_ORDER.forEach(function (w) {
    if (!b.rations[w]) b.rations[w] = { w: false, f: false, m: false };
    if (typeof b.rations[w].w !== 'boolean') b.rations[w].w = false;
    if (typeof b.rations[w].f !== 'boolean') b.rations[w].f = false;
    if (typeof b.rations[w].m !== 'boolean') b.rations[w].m = false;
  });
  if (!b.gear) b.gear = {};
  if (!b.flags) b.flags = {};
  if (typeof b.gear.medkit !== 'boolean') b.gear.medkit = !!b.flags.hadMedkit || (b.meds > 0);
  if (typeof b.flags.hadMedkit !== 'boolean') b.flags.hadMedkit = !!b.gear.medkit;
  if (typeof b.summary !== 'string') b.summary = '';
  if (!b.lineRecent) b.lineRecent = {};
}

function continueGame() {
  var sv = loadSave();
  if (!sv) return;
  S = sv;
  migrateSave(S);
  if (typeof S.muted !== 'boolean') S.muted = false;
  S.pendingEndKey = null;
  hideAllScreens();
  $('mdEnding').classList.add('hidden'); $('mdPause').classList.add('hidden'); $('mdMemo').classList.add('hidden');
  $('mdGallery').classList.add('hidden'); $('mdEvac').classList.add('hidden');
  if (S.phase === 2 && S.b) enterBunker();
  else enterScav(false);
  SND.init();
}

/* ---------------------------------------------------------------- mute / pause / memo */
function updateMuteUI() {
  var m = !!(S && S.muted);
  var ico = m ? '🔇' : '🔊';
  ['btnTitleMute', 'btnScavMute', 'btnBkMute'].forEach(function (id) { var el = $(id); if (el) el.textContent = ico; });
  var pm = $('btnPauseMute'); if (pm) pm.textContent = m ? '🔇 소리 꺼짐' : '🔊 소리 켜짐';
  $('btnScavMute').classList.toggle('off', m);
  $('btnBkMute').classList.toggle('off', m);
}
function toggleMute() {
  if (!S) return;
  S.muted = !S.muted;
  SND.init(); SND.setMuted(S.muted);
  updateMuteUI(); syncAudio(); saveGame(); SND.click();
}
function syncAudio() {
  if (!S) return;
  if (S.muted || P.paused || P.modal || S.screen === 'title' || S.screen === 'ending') {
    SND.stopSiren(); SND.stopHeart(); SND.stopCrackle();
    return;
  }
  if (S.screen === 'scav') {
    SND.startSiren();
    if (S.scav.timeLeft <= 15) SND.startHeart(true); else SND.stopHeart();
    SND.stopCrackle();
  } else if (S.screen === 'bunker') {
    SND.stopSiren(); SND.stopHeart();
    SND.startCrackle();
  } else {
    SND.stopSiren(); SND.stopHeart(); SND.stopCrackle();
  }
}

function openPause() {
  if (!S || S.screen === 'title' || S.screen === 'ending') return;
  H; // noop
  P.evacTimer = P.evacTimer || null;
  P.modal = 'pause'; P.paused = true; P.confirmReset = false;
  resetPauseUI();
  $('mdPause').classList.remove('hidden');
  SND.stopSiren(); SND.stopHeart(); SND.stopCrackle();
  SND.click();
}
function closePause() {
  P.modal = null; P.paused = false; P.confirmReset = false;
  $('mdPause').classList.add('hidden');
  resetPauseUI();
  if (S.screen === 'scav') P.lastSec = Math.ceil(S.scav.timeLeft);
  syncAudio();
}
function resetPauseUI() {
  $('pauseSub').innerHTML = '잠시 숨을 고르는 중…<br>진행 상황은 자동 저장됩니다.';
  $('btnPauseRestart').textContent = '🔄 처음부터 (저장 삭제)';
  $('btnPauseRestart').classList.remove('armed');
}
function pauseRestartTap() {
  if (!P.confirmReset) {
    P.confirmReset = true;
    $('btnPauseRestart').textContent = '⚠ 한 번 더 누르면 모두 사라집니다';
    $('pauseSub').innerHTML = '처음부터 다시 시작합니다.<br>15층 파밍부터 다시!';
    SND.deny();
    return;
  }
  var wasMuted = !!S.muted;
  P.confirmReset = false; P.modal = null; P.paused = false;
  $('mdPause').classList.add('hidden');
  clearSave();
  S = baseState(); S.muted = wasMuted;
  goTitle();
}

function toggleMemoPause(open) {
  if (open) { P.modal = 'memo'; P.paused = true; }
  else { P.modal = null; P.paused = false; if (S.screen === 'scav') P.lastSec = Math.ceil(S.scav.timeLeft); }
}

/* ---------------------------------------------------------------- memo CRUD */
function readMemos() {
  try { var a = JSON.parse(storeGet(MEMO_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
}
function writeMemos(a) { storeSet(MEMO_KEY, JSON.stringify(a)); }
function updateMemoBadges() {
  var n = readMemos().length;
  [['memoBadge1', 'btnScavMemo'], ['memoBadge2', 'btnBkMemo']].forEach(function (p) {
    var b = $(p[0]); if (!b) return;
    b.textContent = n;
    b.classList.toggle('hidden', n === 0);
    $(p[1]).classList.toggle('off', n > 0 && false);
  });
}
function memoContext() {
  if (!S) return '';
  var vw = window.innerWidth, vh = window.innerHeight;
  if (S.screen === 'scav') {
    return '15층 대피 중 · 남은 시간 ' + Math.ceil(S.scav.timeLeft) + '초 · 가방 ' + S.scav.bag.length + '/6 · 뷰포트 ' + vw + '×' + vh;
  }
  if (S.screen === 'bunker') {
    var b = S.b;
    return 'DAY ' + b.day + ' · 지하 2층 · 물 ' + b.water + ' · 식량 ' + b.food + ' · 멘탈 ' + Math.round(b.morale) + ' · 소음 ' + b.noise + '/5 · 뷰포트 ' + vw + '×' + vh;
  }
  return '화면 ' + S.screen + ' · 뷰포트 ' + vw + '×' + vh;
}
function openMemo() {
  if (!S || S.screen === 'title' || S.screen === 'ending') return;
  if (P.modal !== 'memo') { P.prevPaused = P.paused; }
  toggleMemoPause(true);
  renderMemoUI();
  $('mdMemo').classList.remove('hidden');
  SND.stopSiren(); SND.stopHeart();
  SND.click();
}
function closeMemo() {
  $('mdMemo').classList.add('hidden');
  $('memoInput').value = '';
  toggleMemoPause(false);
  if (S.screen === 'scav') P.lastSec = Math.ceil(S.scav.timeLeft);
  syncAudio();
}
function renderMemoUI() {
  $('memoCtx').textContent = '📍 ' + memoContext();
  var list = readMemos();
  var box = $('memoList');
  if (!list.length) { box.innerHTML = '<div class="memoEmpty">아직 메모가 없어요. 첫 메모를 남겨보세요!</div>'; return; }
  box.innerHTML = list.slice().reverse().map(function (m) {
    return '<div class="memoItem" data-id="' + m.id + '">' +
      '<div class="mTxt">' + escapeHtml(m.txt) + '</div>' +
      '<div class="mMeta">' + escapeHtml(m.at) + ' · ' + escapeHtml(m.ctx) + '</div>' +
      '<div class="mBtns"><button data-act="copy" data-id="' + m.id + '">📋 복사</button><button class="del" data-act="del" data-id="' + m.id + '">🗑 삭제</button></div>' +
      '</div>';
  }).join('');
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
}
function fmtNow() {
  var d = new Date();
  return d.getFullYear() + '.' + pad2(d.getMonth() + 1) + '.' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
}
function addMemo() {
  var inp = $('memoInput');
  var txt = (inp.value || '').trim();
  if (!txt) { toast('메모 내용을 적어 주세요'); SND.deny(); return; }
  var list = readMemos();
  list.push({ id: 'm' + Date.now() + Math.floor(Math.random() * 1000), txt: txt, ctx: memoContext(), at: fmtNow(), ts: Date.now() });
  writeMemos(list);
  inp.value = '';
  updateMemoBadges(); renderMemoUI();
  SND.click();
  var sheet = $('memoSheet');
  if (sheet) sheet.scrollTop = 0;
}
function deleteMemo(id) {
  var list = readMemos().filter(function (m) { return m.id !== id; });
  writeMemos(list); updateMemoBadges(); renderMemoUI(); SND.drop();
}
function copyText(txt) {
  function fallback() {
    try {
      var ta = document.createElement('textarea');
      ta.value = txt; ta.style.position = 'fixed'; ta.style.left = '-9999px';
      document.body.appendChild(ta); ta.focus(); ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }
  return new Promise(function (resolve) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(function () { resolve(true); }, function () { resolve(fallback()); });
      } else resolve(fallback());
    } catch (e) { resolve(fallback()); }
  });
}
function copyAllMemos() {
  var list = readMemos();
  if (!list.length) { toast('복사할 메모가 없어요'); return; }
  var txt = list.map(function (m, i) { return '[' + (i + 1) + '] ' + m.txt + ' (' + m.at + ' | ' + m.ctx + ')'; }).join('\n');
  copyText(txt).then(function (ok) { toast(ok ? '📋 메모 ' + list.length + '개를 복사했어요' : '복사에 실패했어요 — 길게 눌러 복사하세요', ok ? '' : 'bad'); });
}
function copyOneMemo(id) {
  var m = readMemos().filter(function (x) { return x.id === id; })[0];
  if (!m) return;
  copyText(m.txt + ' (' + m.at + ' | ' + m.ctx + ')').then(function (ok) { toast(ok ? '📋 메모를 복사했어요' : '복사에 실패했어요', ok ? '' : 'bad'); });
}

/* ================================================================ TICK LOOP */
var lastT = 0, saveAcc = 0;
function tickLoop() {
  var now = performance.now();
  var dt = (now - lastT) / 1000; lastT = now;
  if (dt > 0.4) dt = 0.4; if (dt < 0) dt = 0;
  if (!S) return;
  if (S.screen === 'scav' && !P.paused && !P.modal && !P.evacuating) {
    S.scav.timeLeft = Math.max(0, S.scav.timeLeft - dt);
    updateScavTimer();
    var tSec = Math.ceil(S.scav.timeLeft);
    if (tSec !== P.lastSec) { P.lastSec = tSec; if (tSec <= 15 && tSec > 0 && !S.muted) SND.tick(); }
    saveAcc += dt; if (saveAcc > 1) { saveAcc = 0; saveGame(); }
    if (S.scav.timeLeft <= 0) scavTimeout();
  }
}

/* ================================================================ WIRE */
function bindTap(id, fn) { var el = $(id); if (el) el.addEventListener('click', fn); }
function wire() {
  document.addEventListener('pointerdown', function () { SND.init(); }, { passive: true });
  document.addEventListener('dblclick', function (e) { e.preventDefault(); }, { passive: false });
  document.addEventListener('gesturestart', function (e) { e.preventDefault(); }, { passive: false });
  document.addEventListener('contextmenu', function (e) { if (e.target && e.target.tagName !== 'TEXTAREA') e.preventDefault(); });

  // title
  bindTap('btnNew', startNewGame);
  bindTap('btnContinue', continueGame);
  bindTap('btnTitleMute', toggleMute);
  bindTap('btnGallery', openGallery);
  bindTap('btnGalClose', closeGallery);
  bindTap('btnGalClose2', closeGallery);

  // scav hud
  bindTap('btnScavMute', toggleMute);
  bindTap('btnScavPause', openPause);
  bindTap('btnScavMemo', openMemo);
  bindTap('btnBkMute', toggleMute);
  bindTap('btnBkPause', openPause);
  bindTap('btnBkMemo', openMemo);

  // scav hotspots & tray
  $('hotLayer').addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('.hot') : null;
    if (t && t.dataset.item) pickItem(t.dataset.item);
  });
  $('tray').addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('.slot.filled') : null;
    if (t && t.dataset.item) dropItem(t.dataset.item);
  });
  bindTap('btnEvac', requestEvac);
  bindTap('btnEvacConfirm', confirmEvac);
  bindTap('btnEvacCancel', cancelEvac);
  bindTap('btnAllWater', function () { toggleAll('w'); });
  bindTap('btnAllFood', function () { toggleAll('f'); });

  // bunker event box
  $('evBox').addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('button') : null;
    if (!t || !S || S.screen !== 'bunker') return;
    var ev = S.b.event; if (!ev) return;
    if (t.dataset.ci !== undefined && !ev.resolved) { resolveChoice(+t.dataset.ci); return; }
    if (t.dataset.expwho && !ev.resolved) {
      var w = t.dataset.expwho;
      if (S.b.mem[w] && S.b.mem[w].alive && !S.b.mem[w].down) { ev.exp.who = w; SND.click(); renderEvent(); }
      return;
    }
    if (t.dataset.expgear && !ev.resolved) {
      var g = t.dataset.expgear;
      ev.exp.gear[g] = !ev.exp.gear[g];
      SND.click(); renderEvent();
      return;
    }
    if (t.dataset.expgo && !ev.resolved) { dispatchExpedition(); return; }
    if (t.dataset.expno && !ev.resolved) { declineExpedition(); return; }
  });
  $('rationCards').addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('button.rt') : null;
    if (!t || t.disabled) return;
    toggleRation(t.dataset.who, t.dataset.k);
  });
  $('endGallery').addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('button.eg') : null;
    if (t) openGallery();
  });
  bindTap('btnNextDay', function () { advanceDay(); });

  // ending modal
  bindTap('btnEndRetry', function () {
    $('mdEnding').classList.add('hidden');
    P.paused = false; P.modal = null;
    startNewGame();
  });
  bindTap('btnEndTitle', function () {
    $('mdEnding').classList.add('hidden');
    P.paused = false; P.modal = null;
    if (!S) S = baseState();
    goTitle();
  });

  // pause modal
  bindTap('btnPauseResume', closePause);
  bindTap('btnPauseMute', toggleMute);
  bindTap('btnPauseRestart', pauseRestartTap);

  // memo modal
  bindTap('btnMemoClose', closeMemo);
  bindTap('btnMemoAdd', addMemo);
  bindTap('btnMemoCopyAll', copyAllMemos);
  $('memoList').addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('button') : null;
    if (!t) return;
    if (t.dataset.act === 'del') deleteMemo(t.dataset.id);
    else if (t.dataset.act === 'copy') copyOneMemo(t.dataset.id);
  });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden && S && S.screen === 'scav' && !P.paused && !P.modal && !P.evacuating) openPause();
  });

  window.addEventListener('resize', fitStage);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', fitStage);
}

/* ================================================================ DEBUG API */
window.__b2 = {
  state: function () { return S; },
  newGame: startNewGame,
  title: goTitle,
  continueGame: continueGame,
  scav: function () { return { timeLeft: S.scav.timeLeft, bag: S.scav.bag.slice(), picked: S.scav.picked.slice(), urgent: $('timerChip').classList.contains('urgent'), screen: S.screen }; },
  setTime: function (t) { if (S && S.scav) { S.scav.timeLeft = t; updateScavTimer(); } },
  pick: pickItem, drop: dropItem, evac: evacuate,
  forceEvent: function (id) { var b = S.b; b.event = makeEvent(b, id); renderBunker(); saveGame(); },
  choice: resolveChoice,
  toggle: toggleRation, useMed: useMed,
  expWho: function (w) { S.b.event.exp.who = w; renderEvent(); },
  expGear: function (g, on) { S.b.event.exp.gear[g] = !!on; renderEvent(); },
  expGo: dispatchExpedition, expNo: declineExpedition,
  nextDay: advanceDay,
  patch: function (p) { Object.assign(S.b, p); renderBunker(); saveGame(); },
  patchMem: function (w, p) { Object.assign(S.b.mem[w], p); renderBunker(); saveGame(); },
  patchGear: function (w, p) { Object.assign(S.b.mem[w], p); renderBunker(); saveGame(); },
  finish: finishEnding,
  setDay: function (n) { S.b.day = n; renderBunker(); saveGame(); },
  events: function () { return EVENTS.map(function (e) { return { id: e.id, title: e.title, type: e.type || 'choice', n: e.choices ? e.choices.length : 0 }; }); },
  memos: readMemos,
  openMemo: openMemo, openPause: openPause,
  advance: advanceDay,
  toggleAll: toggleAll,
  requestEvac: requestEvac, confirmEvac: confirmEvac, cancelEvac: cancelEvac,
  gallery: renderGallery, openGallery: openGallery, closeGallery: closeGallery,
  josa: josa,
  rerender: renderBunker
};

/* ================================================================ BOOT */
function boot() {
  S = baseState();
  var sv = loadSave();
  if (sv && typeof sv.muted === 'boolean') S.muted = sv.muted;
  wire();
  fitStage();
  SND.setMuted(S.muted);
  updateMuteUI();
  updateMemoBadges();
  goTitle();
  lastT = performance.now();
  setInterval(tickLoop, 100);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();

})();
