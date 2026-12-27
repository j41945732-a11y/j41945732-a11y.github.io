/* ============================================================
   야간 프런트 24시 (night-front)
   Vertical 9:16 portrait night-shift motel front desk & room game
   Zero external requests · Web Audio procedural SFX · localStorage save
   MADE BY 강석
   ============================================================ */
(function () {
  'use strict';

  /* ---------------- helpers ---------------- */
  function $(id) { return document.getElementById(id); }
  function escapeHtml(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function pad2(n) { n = Math.floor(n); return (n < 10 ? '0' : '') + n; }
  function fmtN(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function fmtW(n) { return (n < 0 ? '-' : '') + '₩' + fmtN(Math.abs(n)); }
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  var rng = mulberry32((Date.now() ^ (Math.random() * 0xFFFFFFFF)) >>> 0);
  function pick(arr, r) { r = r || rng; return arr[Math.floor(r() * arr.length) % arr.length]; }
  function shuffle(arr, r) { r = r || rng; for (var i = arr.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = arr[i]; arr[i] = arr[j]; arr[j] = t; } return arr; }
  function randInt(a, b) { return a + Math.floor(rng() * (b - a + 1)); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function shade(hex, amt) {
    var c = hex.replace('#', ''); if (c.length === 3) c = c.split('').map(function (x) { return x + x; }).join('');
    var r = parseInt(c.slice(0, 2), 16), g = parseInt(c.slice(2, 4), 16), b = parseInt(c.slice(4, 6), 16);
    if (amt < 0) { r = Math.round(r * (1 + amt)); g = Math.round(g * (1 + amt)); b = Math.round(b * (1 + amt)); }
    else { r = Math.round(r + (255 - r) * amt); g = Math.round(g + (255 - g) * amt); b = Math.round(b + (255 - b) * amt); }
    return '#' + [r, g, b].map(function (x) { var v = Math.min(255, Math.max(0, Math.round(x))).toString(16); return v.length < 2 ? '0' + v : v; }).join('');
  }
  function vibrate(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { } }

  /* ---------------- constants ---------------- */
  /* ---------------- KST date ---------------- */
  function kstDate(ts) {
    var d = new Date((ts == null ? Date.now() : ts) + 9 * 3600 * 1000);
    return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() };
  }
  var TODAY = kstDate();
  function todayStr() { return TODAY.y + '.' + pad2(TODAY.m) + '.' + pad2(TODAY.d); }
  function refreshToday() {
    TODAY = kstDate();
    var s = todayStr();
    ['idTodayRef', 'ruleToday1', 'ruleToday3'].forEach(function (id) { var el = $(id); if (el) el.textContent = s; });
  }
  var SEAL_CITY = '가상특별시장';
  var HINT_FREE_PER_DAY = 2, HINT_COST = 3000;
  var ROOM_RATE = 45000, DAEL_RATE = 30000, TIP_RATE = 10000, BOILER_COST = 5000;
  var START_CASH = 20000, START_REP = 4.3, MAX_WARN = 3;
  var NIGHT_LEN = 150;      // real seconds: 18:00 → 02:00
  var MORNING_LEN = 110;    // real seconds: 10:00 → 13:00
  var ALL_ROOMS = ['201', '202', '203', '301', '302', '303', '304', '305', '306'];
  var BASE_ROOMS = 6;
  // key hooks on the counter background (x%, y%)
  var HOOKS = [
    [85.71, 31.85], [91.01, 31.32], [96.30, 30.80],
    [85.71, 40.77], [91.01, 40.77], [96.30, 40.55],
    [85.71, 44.9], [91.01, 44.9], [96.30, 44.9]
  ];
  var NAME_A = ['김', '이', '박', '최', '정', '강', '조', '윤', '장', '임', '한', '오', '서', '신', '권', '황', '안', '송', '류', '홍'];
  var NAME_B = ['도윤', '서연', '준호', '지우', '하늘', '민재', '서아', '현우', '소희', '지훈', '유나', '성민', '채원', '태양', '하준', '나연', '은우', '수빈', '건우', '예린'];
  var ADDRS = ['경상북도 가상시 모텔대로 24', '가상특별시 야간구 프런트로 7', '경상북도 가상시 24시길 501호', '가상특별시 모텔구 번화가길 88', '경상북도 가상시 달빛로 12-3'];
  var SKINS = ['#f2caa6', '#e8bd98', '#d8a67c', '#c08f66', '#ecc8ac'];
  var HAIR_COLORS = ['#1e1813', '#2b2119', '#3d2a1a', '#4e3521', '#26262b'];
  var TOPS = ['#3f5a3c', '#39445a', '#5c4634', '#3d3d42', '#6e3a36', '#2f5550', '#6b5f8a', '#7c6c4c', '#4a5340', '#556070'];
  var LOST_META = {
    earbud: { name: '무선 이어폰', emoji: '🎧' },
    wallet: { name: '가죽 지갑', emoji: '👛' },
    charger: { name: '휴대폰 충전기', emoji: '🔌' }
  };
  var MISMATCH_LABEL = { glasses: '안경', beard: '수염', hair: '머리 길이', hairColor: '머리색' };
  var REASON = { minor: '미성년자', mismatch: '신분증 도용(사진 불일치)', expired: '만료된 신분증', forged: '위조 도장', drunk: '만취 손님' };
  var SPEECH = {
    normal: ['잠깐 쉬다 갈 건데요?', '예약하고 왔어요.', '하룻밤 묵으려고요.', '방 있나요? 한 박만요.'],
    minor: ['친구 생일이라 잠깐만요!', '신분증 여기 있어요.', '저 성인 맞아요, 진짜예요!'],
    mismatch: ['본인 맞아요, 빨리 해주세요.', '여기 신분증이요.', '어… 그냥 좀 묵고 갈게요.'],
    expired: ['여기 신분증이요.', '어… 갱신을 못 했는데 괜찮죠?'],
    forged: ['오늘 발급받은 거예요.', '새로 만든 신분증입니다.'],
    drunk: ['한 잔 더! 하하… 방 하나 주세요!', '어이~ 사장님! 한 방 주쇼!'],
    regular: ['저 단골인데요, 10% 빼주세요~', '또 왔어요~ 단골 할인 되죠?'],
    restime: ['어? 8시에 예약했는데… 지금 11시네요. 대실 되나요?', '예약이 8시였는데 늦었네요. 대실로 될까요?']
  };
  var REJECT_LINE = ['아… 알겠습니다.', '네? 왜 안 되는데요…', '그럼 다른 데 알아볼게요…'];
  var FULL_LINE = ['아, 만실이군요… 감사합니다.', '네, 알겠습니다. 다음에 올게요.'];
  var ACCEPT_LINE = ['감사합니다!', '잘 쉬다 갈게요!', '좋은 밤 되세요~'];
  var ROOM_STATE_LABEL = {
    occupied: ['👤', '입실중'], dirty: ['🧹', '청소필요'], clean: ['🔑', '빈방'], noise: ['📢', '소음경고'], boiler: ['🔧', '보일러고장']
  };
  var SUPPLIES = {
    towel: { name: '수건', emoji: '🧺', price: 10000, qty: 5, desc: '객실 청소·수건 요청에 사용 · 5개 묶음' },
    water: { name: '생수', emoji: '💧', price: 6000, qty: 6, desc: '체크인 시 1병 제공 · 6병 묶음' },
    amenity: { name: '어메니티', emoji: '🧴', price: 9000, qty: 5, desc: '샴푸·칫솔 세트 · 5세트 묶음' }
  };
  var SUPPLY_ORDER = ['towel', 'water', 'amenity'];
  var UPGRADES = [
    { id: 'cleaner', name: '청소 알바 고용', emoji: '🧹', price: 120000, desc: '매일 오전, 알바가 더러운 객실을 조금씩 자동으로 청소합니다.' },
    { id: 'scanner', name: '신분증 스캐너', emoji: '🔎', price: 80000, desc: '신분증 확인 시 만료·위조 도장을 자동으로 판별해 표시합니다.' },
    { id: 'cctv', name: 'CCTV 고화질', emoji: '📹', price: 60000, desc: 'CCTV 감지 시 4초 뒤 자동으로 경고 방송합니다 (평판 +0.08).' },
    { id: 'expand', name: '객실 확장 +1', emoji: '🚪', price: 150000, desc: '빈 객실 1실을 추가합니다 (최대 9실).', max: 3 },
    { id: 'boilerCheck', name: '보일러 정기 점검', emoji: '🛠', price: 70000, desc: '앞으로 아침 보일러 고장이 나지 않고, 현재 고장도 무료로 수리합니다.' }
  ];

  /* ---------------- storage ---------------- */
  var LS_SAVE = 'night_front_save_v1';
  var LS_MEMO = 'night_front_memos_v1';
  var LS_MUTE = 'night_front_muted_v1';
  function readMutePref() { try { var v = localStorage.getItem(LS_MUTE); return v === '1' || v === 'true'; } catch (e) { return false; } }
  function writeMutePref(v) { try { localStorage.setItem(LS_MUTE, v ? '1' : '0'); } catch (e) { } }
  var MEMOS = [];
  var memoCat = '불편';
  var MEMO_CATS = ['불편', '버그', '개선', '기타'];

  var stage = null, scale = 1, lastNow = 0;
  var savedRaw = null, savedExists = false;
  var curtainCb = null, curtainTimer = null, curtainHideTimer = null, curtainActive = false;
  var rulesFromPause = false;
  var toastTimer = null, saveAcc = 0, liveAcc = 0, uidSeq = 0, ringAcc = 0, lastClockShown = -1;
  var S = null;
  var cache = { counterBg: null, roomBg: null };

  function freshToday() {
    return { lodging: 0, dael: 0, tips: 0, repair: 0, refund: 0, supplies: 0, staff: 0, upgrade: 0, hint: 0, hintPaid: 0, hints: 0, repLog: [], cashRev: 0, cardRev: 0, checkins: 0, daelCount: 0, cleaned: 0, correct: 0, wrong: 0, missed: 0 };
  }
  function freshStats() { return { checkins: 0, cleaned: 0, correct: 0, wrong: 0, missed: 0, cctv: 0, days: 0 }; }
  function freshState(day) {
    return {
      phase: 'title', scene: 'counter', day: day || 1,
      clockMin: 600, phaseLeft: 0, elapsed: 0,
      cash: START_CASH, rep: START_REP, repDayStart: START_REP, warnings: 0,
      rooms: [], stock: { towel: 6, water: 8, amenity: 6 },
      staff: { cleaner: false }, upgrades: { scanner: false, cctv: false, expand: 0, boilerCheck: false },
      lostItems: [], today: freshToday(),
      plan: [], planIdx: 0, nextAt: 2.2, phoneAt: [], cctvAt: [], cleanTimer: 0,
      cur: null, awaitingRoom: false, phone: null, cctv: null,
      roomNo: null, roomFrom: 'counter', monPanel: null,
      hint: false, paused: false, raid: false, nudged: false,
      missedTonight: 0, overPending: 0, lastClockMin: -1, firstComplaintDone: false,
      stats: freshStats(), muted: false
    };
  }
  function snapshot() {
    return {
      v: 1, saved: true, at: Date.now(),
      phase: S.phase, day: S.day, clockMin: S.clockMin, phaseLeft: S.phaseLeft, elapsed: S.elapsed,
      cash: S.cash, rep: S.rep, repDayStart: S.repDayStart, warnings: S.warnings,
      rooms: S.rooms, stock: S.stock, staff: S.staff, upgrades: S.upgrades, lostItems: S.lostItems,
      today: S.today, plan: S.plan, planIdx: S.planIdx, nextAt: S.nextAt, phoneAt: S.phoneAt, cctvAt: S.cctvAt, cleanTimer: S.cleanTimer,
      cur: S.cur, awaitingRoom: S.awaitingRoom, phone: S.phone, cctv: S.cctv, raid: S.raid,
      missedTonight: S.missedTonight, firstComplaintDone: S.firstComplaintDone, stats: S.stats, muted: S.muted
    };
  }
  function writeSave() {
    if (!S) return;
    try {
      var p = S.phase;
      if (p === 'title' || p === 'over') return; // do not overwrite a live run with a dead/title state
      localStorage.setItem(LS_SAVE, JSON.stringify(snapshot()));
      savedExists = true;
    } catch (e) { }
  }
  function loadSavedRaw() {
    try {
      var raw = localStorage.getItem(LS_SAVE);
      if (!raw) return null;
      var d = JSON.parse(raw);
      if (!d || d.v !== 1 || !d.saved) return null;
      return d;
    } catch (e) { return null; }
  }
  function applySaved(d) {
    var st = freshState(1);
    st.phase = d.phase || 'morning';
    st.day = Math.max(1, parseInt(d.day, 10) || 1);
    st.clockMin = Number(d.clockMin) || 600;
    st.phaseLeft = Number(d.phaseLeft) || 0;
    st.elapsed = Number(d.elapsed) || 0;
    st.cash = Number(d.cash) || 0;
    st.rep = Number(d.rep) || START_REP;
    st.repDayStart = Number(d.repDayStart) || st.rep;
    st.warnings = clamp(parseInt(d.warnings, 10) || 0, 0, MAX_WARN);
    st.rooms = Array.isArray(d.rooms) && d.rooms.length ? d.rooms : [];
    st.stock = Object.assign({ towel: 6, water: 8, amenity: 6 }, d.stock || {});
    st.staff = Object.assign({ cleaner: false }, d.staff || {});
    st.upgrades = Object.assign({ scanner: false, cctv: false, expand: 0, boilerCheck: false }, d.upgrades || {});
    st.lostItems = Array.isArray(d.lostItems) ? d.lostItems : [];
    st.today = Object.assign(freshToday(), d.today || {});
    if (!Array.isArray(st.today.repLog)) st.today.repLog = [];
    st.plan = Array.isArray(d.plan) ? d.plan : [];
    st.planIdx = Number(d.planIdx) || 0;
    st.nextAt = Number(d.nextAt) || 2.2;
    st.phoneAt = Array.isArray(d.phoneAt) ? d.phoneAt : [];
    st.cctvAt = Array.isArray(d.cctvAt) ? d.cctvAt : [];
    st.cleanTimer = Number(d.cleanTimer) || 0;
    st.cur = d.cur || null;
    st.awaitingRoom = !!d.awaitingRoom;
    st.phone = d.phone || null;
    st.cctv = d.cctv || null;
    st.raid = !!d.raid;
    st.missedTonight = Number(d.missedTonight) || 0;
    st.firstComplaintDone = !!d.firstComplaintDone;
    st.stats = Object.assign(freshStats(), d.stats || {});
    st.muted = (function () { try { var mp = localStorage.getItem(LS_MUTE); return mp === null ? !!d.muted : (mp === '1' || mp === 'true'); } catch (e) { return !!d.muted; } })();
    if (st.phase === 'checkout') { st.phase = 'morning'; st.phaseLeft = MORNING_LEN; st.clockMin = 600; }
    if (st.phase === 'title' || st.phase === 'over') st.phase = 'morning';
    if (!st.rooms.length) { st.rooms = []; for (var i = 0; i < BASE_ROOMS; i++) st.rooms.push(makeRoom(ALL_ROOMS[i], 'dirty')); }
    if (st.phase === 'night' && st.phaseLeft <= 0) st.phaseLeft = 60;
    return st;
  }
  function loadMemos() {
    try { var raw = localStorage.getItem(LS_MEMO); var arr = raw ? JSON.parse(raw) : []; MEMOS = Array.isArray(arr) ? arr : []; } catch (e) { MEMOS = []; }
  }
  function saveMemos() { try { localStorage.setItem(LS_MEMO, JSON.stringify(MEMOS.slice(-120))); } catch (e) { } }

  /* ---------------- audio ---------------- */
  var AU = { ctx: null, master: null, rain: null, muted: false };
  function initAudio() {
    if (AU.ctx) { try { if (AU.ctx.state === 'suspended') AU.ctx.resume(); } catch (e) { } return; }
    var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try {
      var ctx = new AC();
      var master = ctx.createGain(); master.gain.value = AU.muted ? 0 : 0.9; master.connect(ctx.destination);
      AU.ctx = ctx; AU.master = master;
      var sr = ctx.sampleRate, len = sr * 2;
      var buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * 0.5;
      var src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 820; bp.Q.value = 0.32;
      var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400;
      var g = ctx.createGain(); g.gain.value = 0.055;
      src.connect(bp); bp.connect(lp); lp.connect(g); g.connect(master); src.start();
      var lfo = ctx.createOscillator(); lfo.frequency.value = 0.1;
      var lg = ctx.createGain(); lg.gain.value = 0.02; lfo.connect(lg); lg.connect(g.gain); lfo.start();
      AU.rain = g;
    } catch (e) { AU.ctx = null; }
  }
  function tone(freq, t0, dur, type, vol, freqEnd) {
    var ctx = AU.ctx; if (!ctx) return;
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
    if (freqEnd) o.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(AU.master); o.start(t0); o.stop(t0 + dur + 0.04);
  }
  function noise(t0, dur, vol, type, f0, f1, q) {
    var ctx = AU.ctx; if (!ctx) return;
    var n = Math.max(1, Math.floor(ctx.sampleRate * dur));
    var b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    var s = ctx.createBufferSource(); s.buffer = b;
    var f = ctx.createBiquadFilter(); f.type = type || 'bandpass'; f.frequency.setValueAtTime(f0, t0);
    if (f1) f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t0 + dur); f.Q.value = q || 0.8;
    var g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(AU.master); s.start(t0); s.stop(t0 + dur + 0.03);
  }
  function sfx(name) {
    if (!AU.ctx || AU.muted) return;
    try { if (AU.ctx.state === 'suspended') AU.ctx.resume(); } catch (e) { }
    var t = AU.ctx.currentTime + 0.005;
    switch (name) {
      case 'click': tone(1050, t, 0.035, 'triangle', 0.05, 820); break;
      case 'paper': noise(t, 0.16, 0.15, 'bandpass', 1500, 700, 0.7); noise(t + 0.05, 0.1, 0.07, 'highpass', 2600); break;
      case 'stamp':
        tone(150, t, 0.2, 'sine', 0.7, 42); tone(76, t, 0.24, 'triangle', 0.46, 30);
        noise(t, 0.1, 0.45, 'lowpass', 520, 180); noise(t, 0.02, 0.22, 'highpass', 2500); break;
      case 'ding':
        noise(t, 0.03, 0.2, 'highpass', 3200);
        tone(1318.5, t + 0.05, 0.42, 'triangle', 0.2); tone(1975.5, t + 0.11, 0.5, 'triangle', 0.18); break;
      case 'chime':
        [659, 880, 1046, 1318].forEach(function (f, i) { tone(f, t + i * 0.07, 0.5, 'sine', 0.16 - i * 0.02); }); break;
      case 'buzz': tone(174, t, 0.3, 'sawtooth', 0.15); tone(87, t, 0.3, 'square', 0.1); noise(t, 0.3, 0.04, 'bandpass', 400); break;
      case 'bell':
        [0, 0.3].forEach(function (dt) { [784, 1175, 1568, 2093].forEach(function (f, i) { tone(f, t + dt, 1.1 - i * 0.14, 'sine', 0.15 / (i * 0.6 + 1)); }); }); break;
      case 'ok': tone(659, t, 0.12, 'triangle', 0.14); tone(880, t + 0.07, 0.18, 'triangle', 0.14); break;
      case 'cash':
        [1046, 1318, 1568, 2093].forEach(function (f, i) { tone(f, t + i * 0.055, 0.2, 'triangle', 0.12); });
        noise(t + 0.02, 0.16, 0.06, 'highpass', 5200); break;
      case 'deny': tone(150, t, 0.09, 'square', 0.09, 110); tone(150, t + 0.12, 0.09, 'square', 0.09, 110); break;
      case 'swoosh': noise(t, 0.28, 0.16, 'bandpass', 500, 1900, 0.9); break;
      case 'whoosh': noise(t, 0.2, 0.15, 'bandpass', 1900, 500, 0.9); break;
      case 'tick': tone(1200, t, 0.03, 'square', 0.045); break;
      case 'pop': tone(520, t, 0.09, 'triangle', 0.17, 1150); tone(880, t + 0.06, 0.1, 'sine', 0.1, 1320); break;
      case 'sweep': noise(t, 0.3, 0.2, 'bandpass', 420, 2300, 1.2); noise(t + 0.18, 0.14, 0.1, 'highpass', 3000); break;
      case 'clank': tone(240, t, 0.08, 'square', 0.13, 130); noise(t, 0.06, 0.22, 'bandpass', 1900, 1200, 1.5); tone(520, t + 0.1, 0.12, 'triangle', 0.12); break;
      case 'ring':
        [0, 0.16, 0.32].forEach(function (dt) {
          tone(1320, t + dt, 0.09, 'square', 0.055); tone(990, t + dt + 0.045, 0.1, 'square', 0.06);
        }); noise(t, 0.42, 0.03, 'bandpass', 2600, 2600, 2); break;
    }
  }
  function applyMute() {
    AU.muted = !!(S && S.muted);
    if (AU.master) { try { AU.master.gain.value = AU.muted ? 0 : 0.9; } catch (e) { } }
    var b = $('btnSound'); if (b) { b.textContent = AU.muted ? '🔇' : '🔊'; b.classList.toggle('off', AU.muted); }
  }

  /* ============================================================
     SVG ART
     ============================================================ */
  function starPts(cx, cy, ro, ri, n) {
    var pts = [];
    for (var i = 0; i < n * 2; i++) {
      var a = -Math.PI / 2 + i * Math.PI / n;
      var r = (i % 2 === 0) ? ro : ri;
      pts.push((cx + Math.cos(a) * r).toFixed(2) + ',' + (cy + Math.sin(a) * r).toFixed(2));
    }
    return pts.join(' ');
  }
  function sealSVG(c) {
    var col = '#c22a1e', uid = 'sa' + (++uidSeq);
    var n = c.sealStar || 5;
    var broken = c.sealRing === 'broken';
    var ring = broken
      ? '<circle class="sealRing" cx="30" cy="30" r="26" fill="none" stroke="' + col + '" stroke-width="2.6" stroke-dasharray="28 10 16 12 20 9" transform="rotate(-24 30 30)"/>' +
        '<circle class="sealRing" cx="30" cy="30" r="21" fill="none" stroke="' + col + '" stroke-width="1.2" stroke-dasharray="15 11 22 8" transform="rotate(18 30 30)"/>'
      : '<circle class="sealRing" cx="30" cy="30" r="26" fill="none" stroke="' + col + '" stroke-width="2.4"/><circle class="sealRing" cx="30" cy="30" r="21.4" fill="none" stroke="' + col + '" stroke-width="1.1"/>';
    var stars = '', gap = 8.2, x0 = 30 - (n - 1) * gap / 2;
    for (var i = 0; i < n; i++) {
      stars += '<polygon class="sealStar" points="' + starPts(x0 + i * gap, 36.6, 3.4, 1.4, 5) + '" fill="' + col + '"/>';
    }
    return '<svg viewBox="0 0 60 60" data-stars="' + n + '" data-ring="' + (broken ? 'broken' : 'solid') + '"><defs><path id="' + uid + '" d="M 13.5 27.5 A 16.5 16.5 0 1 1 46.5 27.5"/></defs>'
      + ring + stars
      + '<text font-size="6.2" font-weight="900" fill="' + col + '" font-family="Apple SD Gothic Neo,Pretendard,sans-serif"><textPath href="#' + uid + '" startOffset="50%" text-anchor="middle">' + escapeHtml(c.sealCity || '') + '</textPath></text>'
      + '</svg>';
  }

  function personBody(look) {
    var l = look || {};
    var skin = l.skin || '#e8c3a2', skinSh = shade(skin, -0.16), skinOut = shade(skin, -0.46);
    var hair = l.hairColor || '#2b2119', hairLt = shade(hair, 0.18), hairOut = shade(hair, -0.5);
    var top = l.top || '#3f5a3c', topSh = shade(top, -0.24), topOut = shade(top, -0.55);
    var hs = l.hair || 'short';
    var s = '';
    /* back hair */
    if (hs === 'long') s += '<path d="M58,112 C44,170 48,236 62,252 L158,252 C172,236 176,170 162,112 Z" fill="' + hair + '" stroke="' + hairOut + '" stroke-width="3"/>';
    if (hs === 'bob') s += '<path d="M60,108 C46,150 50,190 66,202 L84,200 L78,140 Z M160,108 C174,150 170,190 154,202 L136,200 L142,140 Z" fill="' + hair + '" stroke="' + hairOut + '" stroke-width="3"/>';
    /* torso */
    s += '<path d="M12,300 C14,258 32,232 74,222 L96,214 L124,214 L146,222 C188,232 204,258 206,300 Z" fill="' + top + '" stroke="' + topOut + '" stroke-width="3.2" stroke-linejoin="round"/>';
    s += '<path d="M90,216 C98,238 122,238 130,216 L122,212 L98,212 Z" fill="' + topSh + '"/>';
    s += '<path d="M106,232 L110,262 L114,232" fill="none" stroke="' + topOut + '" stroke-width="2.4" stroke-linecap="round"/>';
    if (l.backpack) {
      s += '<path d="M72,232 L86,230 L78,300 L62,300 Z" fill="#2b2926" stroke="#151311" stroke-width="2"/><path d="M148,232 L134,230 L142,300 L158,300 Z" fill="#2b2926" stroke="#151311" stroke-width="2"/>';
    }
    /* neck */
    s += '<path d="M95,182 L95,216 C104,226 116,226 125,216 L125,182 Z" fill="' + skinSh + '"/>';
    /* ears */
    s += '<ellipse cx="62" cy="134" rx="9" ry="13" fill="' + skin + '" stroke="' + skinOut + '" stroke-width="2.4"/><ellipse cx="158" cy="134" rx="9" ry="13" fill="' + skin + '" stroke="' + skinOut + '" stroke-width="2.4"/>';
    /* head */
    s += '<ellipse cx="110" cy="132" rx="47" ry="54" fill="' + skin + '" stroke="' + skinOut + '" stroke-width="3"/>';
    /* blush */
    if (l.blush || l.expression === 'drunk') s += '<ellipse cx="80" cy="154" rx="11" ry="6.5" fill="#f08a7a" opacity=".5"/><ellipse cx="140" cy="154" rx="11" ry="6.5" fill="#f08a7a" opacity=".5"/>';
    /* eyes */
    var ex = l.expression || 'calm';
    if (ex === 'drunk') {
      s += '<path d="M79,133 Q90,126 101,133" fill="none" stroke="#2a1f17" stroke-width="3.4" stroke-linecap="round"/><path d="M119,133 Q130,126 141,133" fill="none" stroke="#2a1f17" stroke-width="3.4" stroke-linecap="round"/>';
      s += '<path d="M80,120 Q90,113 100,119" fill="none" stroke="' + hairOut + '" stroke-width="4" stroke-linecap="round"/><path d="M120,119 Q130,113 140,120" fill="none" stroke="' + hairOut + '" stroke-width="4" stroke-linecap="round"/>';
    } else {
      var look2 = ex === 'angry' ? 'down' : ex === 'nervous' ? 'up' : 'fwd';
      var py = look2 === 'down' ? 136 : look2 === 'up' ? 130 : 133;
      s += '<ellipse cx="90" cy="133" rx="10" ry="7.6" fill="#fff"/><ellipse cx="130" cy="133" rx="10" ry="7.6" fill="#fff"/>';
      s += '<circle cx="' + (91 + (look2 === 'fwd' ? 1 : 0)) + '" cy="' + py + '" r="4.4" fill="#2a2018"/><circle cx="' + (129 + (look2 === 'fwd' ? 1 : 0)) + '" cy="' + py + '" r="4.4" fill="#2a2018"/>';
      s += '<circle cx="92.5" cy="' + (py - 1.6) + '" r="1.3" fill="#fff" opacity=".9"/><circle cx="130.5" cy="' + (py - 1.6) + '" r="1.3" fill="#fff" opacity=".9"/>';
      if (ex === 'angry') s += '<path d="M77,115 L102,122" stroke="' + hairOut + '" stroke-width="5" stroke-linecap="round"/><path d="M143,115 L118,122" stroke="' + hairOut + '" stroke-width="5" stroke-linecap="round"/>';
      else if (ex === 'nervous') s += '<path d="M77,116 L101,111" stroke="' + hairOut + '" stroke-width="4.4" stroke-linecap="round"/><path d="M143,116 L119,111" stroke="' + hairOut + '" stroke-width="4.4" stroke-linecap="round"/>';
      else s += '<path d="M77,117 Q90,111 102,116" fill="none" stroke="' + hairOut + '" stroke-width="4.2" stroke-linecap="round"/><path d="M143,117 Q130,111 118,116" fill="none" stroke="' + hairOut + '" stroke-width="4.2" stroke-linecap="round"/>';
    }
    /* nose */
    s += '<path d="M110,140 Q106,150 112,151" fill="none" stroke="' + skinOut + '" stroke-width="2.4" stroke-linecap="round"/>';
    /* mouth */
    if (ex === 'drunk') s += '<path d="M95,165 Q110,186 125,165 Z" fill="#7a2a20" stroke="#3a120d" stroke-width="2.4" stroke-linejoin="round"/><path d="M102,188 Q110,192 118,188" fill="none" stroke="#8a3a2c" stroke-width="2.2" stroke-linecap="round"/>';
    else if (ex === 'smile') s += '<path d="M96,162 Q110,177 124,162" fill="none" stroke="#4a2a1e" stroke-width="3.2" stroke-linecap="round"/>';
    else if (ex === 'angry') s += '<path d="M97,173 Q110,163 123,173" fill="none" stroke="#4a2a1e" stroke-width="3.4" stroke-linecap="round"/>';
    else if (ex === 'nervous') s += '<path d="M100,168 q4,-4 8,0 q4,4 8,0 q4,-4 8,0" fill="none" stroke="#4a2a1e" stroke-width="3" stroke-linecap="round"/>';
    else if (ex === 'sad') s += '<path d="M98,172 Q110,163 122,172" fill="none" stroke="#4a2a1e" stroke-width="3.2" stroke-linecap="round"/>';
    else s += '<path d="M99,166 Q110,172 121,166" fill="none" stroke="#4a2a1e" stroke-width="3.2" stroke-linecap="round"/>';
    /* beard */
    if (l.beard) s += '<path d="M70,138 C72,178 90,194 110,194 C130,194 148,178 150,138 C142,168 128,180 110,180 C92,180 78,168 70,138 Z" fill="' + hair + '" opacity=".92"/><path d="M96,158 Q110,150 124,158 Q110,163 96,158 Z" fill="' + hair + '" opacity=".95"/>';
    /* glasses */
    if (l.glasses) {
      s += '<g fill="rgba(190,225,255,.16)" stroke="#2a241d" stroke-width="3.4"><circle cx="90" cy="133" r="15"/><circle cx="130" cy="133" r="15"/></g>'
        + '<path d="M105,131 L115,131 M75,131 L64,128 M145,131 L156,128" stroke="#2a241d" stroke-width="3.4" stroke-linecap="round"/>';
    }
    /* front hair */
    if (hs === 'short') s += '<path d="M62,124 C57,70 84,50 110,50 C138,50 163,70 158,124 C150,98 134,86 110,86 C86,86 70,98 62,124 Z" fill="' + hair + '" stroke="' + hairOut + '" stroke-width="3"/>';
    else if (hs === 'messy') s += '<path d="M61,126 C52,72 82,48 110,48 C140,48 167,70 159,126 C155,104 144,98 138,106 C134,88 124,94 118,82 C110,96 98,84 90,98 C82,92 72,106 61,126 Z" fill="' + hair + '" stroke="' + hairOut + '" stroke-width="3"/>';
    else if (hs === 'buzz') s += '<path d="M66,120 C63,74 88,58 110,58 C136,58 159,74 156,120 C148,96 132,88 110,88 C86,88 72,96 66,120 Z" fill="' + hair + '" stroke="' + hairOut + '" stroke-width="3"/>';
    else if (hs === 'bob') s += '<path d="M62,124 C58,66 84,48 110,48 C138,48 162,66 158,124 C152,96 138,86 110,86 C86,86 70,96 62,124 Z" fill="' + hair + '" stroke="' + hairOut + '" stroke-width="3"/>';
    else if (hs === 'long') s += '<path d="M62,122 C58,66 84,48 110,48 C138,48 162,66 158,122 C150,94 140,88 110,88 C82,88 70,96 62,122 Z" fill="' + hair + '" stroke="' + hairOut + '" stroke-width="3"/>';
    else if (hs === 'cap') {
      s += '<path d="M64,106 C78,96 94,92 110,92 C128,92 146,96 156,106 C150,92 132,84 110,84 C88,84 72,92 64,106 Z" fill="' + hair + '"/>';
      s += '<path d="M62,104 C62,58 88,42 110,42 C134,42 158,58 158,104 Z" fill="' + top + '" stroke="' + topOut + '" stroke-width="3"/>';
      s += '<path d="M56,102 C86,90 134,90 166,102 C170,110 160,114 150,111 C124,102 96,102 70,113 C62,115 54,110 56,102 Z" fill="' + shade(top, -0.2) + '" stroke="' + topOut + '" stroke-width="2.8"/>';
      s += '<circle cx="110" cy="46" r="4.2" fill="' + shade(top, 0.25) + '"/>';
    } else if (hs === 'hood') {
      s += '<path d="M44,226 C42,146 58,62 110,54 C162,62 178,146 176,226 L148,232 C148,168 138,116 110,108 C82,116 72,168 72,232 Z" fill="' + top + '" stroke="' + topOut + '" stroke-width="3.2" stroke-linejoin="round"/>';
      s += '<path d="M62,122 C58,72 84,54 110,54 C138,54 162,72 158,122 C150,98 134,88 110,88 C86,88 70,98 62,122 Z" fill="' + hair + '" stroke="' + hairOut + '" stroke-width="3"/>';
    }
    return '<g>' + s + '</g>';
  }
  function personSVG(look, mode) {
    var inner = personBody(look || {});
    if (mode === 'photo') {
      return '<svg viewBox="44 58 132 176" preserveAspectRatio="xMidYMid slice"><rect x="44" y="58" width="132" height="176" fill="#bccdd9"/><rect x="44" y="58" width="132" height="46" fill="#d3e1ea" opacity=".8"/>' + inner + '</svg>';
    }
    return '<svg viewBox="0 0 220 300" preserveAspectRatio="xMidYMax meet">' + inner + '</svg>';
  }

  function idCardHTML(c) {
    return '<div class="idCard">'
      + '<div class="idcTop"><b>가상 신분증</b><span>MOTEL CHECK · ' + escapeHtml(c.idNo || '') + '</span></div>'
      + '<div class="idcBody">'
      + '<div class="idcPhoto" data-f="photo">' + personSVG(c.photoLook, 'photo') + '</div>'
      + '<div class="idcFields">'
      + '<div class="idcF" data-f="name"><label>이름</label><b>' + escapeHtml(c.name) + '</b></div>'
      + '<div class="idcF" data-f="birth"><label>생년월일</label><b>' + c.birthY + '.' + pad2(c.birthM) + '.' + pad2(c.birthD) + '생</b></div>'
      + '<div class="idcF" data-f="addr"><label>주소</label><b class="sm">' + escapeHtml(c.addr) + '</b></div>'
      + '<div class="idcF" data-f="expiry"><label>유효기간</label><b>' + c.expiryY + '.' + pad2(c.expiryM) + '.' + pad2(c.expiryD) + '</b></div>'
      + '</div>'
      + '<div class="idcSeal" data-f="seal">' + sealSVG(c) + '</div>'
      + '</div>'
      + '<div class="idcFoot">게임용 가상 신분증 · 실제 신분증과 무관</div>'
      + '</div>';
  }

  function cctvSVG() {
    return '<svg viewBox="0 0 220 120" preserveAspectRatio="xMidYMid slice">'
      + '<defs><radialGradient id="cg" cx="50%" cy="48%" r="72%"><stop offset="0%" stop-color="#66746c"/><stop offset="62%" stop-color="#333d38"/><stop offset="100%" stop-color="#101412"/></radialGradient></defs>'
      + '<rect width="220" height="120" fill="url(#cg)"/>'
      + '<polygon points="0,120 68,74 152,74 220,120" fill="#3d4741"/>'
      + '<polygon points="0,0 68,44 152,44 220,0" fill="#2b332f"/>'
      + '<polygon points="0,0 68,44 68,74 0,120" fill="#4e5953"/>'
      + '<polygon points="220,0 152,44 152,74 220,120" fill="#434e48"/>'
      + '<rect x="92" y="50" width="36" height="46" fill="#1a201d" stroke="#7d8b82" stroke-width="1.6"/>'
      + '<rect x="123" y="64" width="3" height="9" fill="#9aaba0"/>'
      + '<polygon points="12,22 42,44 42,96 12,118" fill="#232a27" stroke="#84928a" stroke-width="1.5"/>'
      + '<polygon points="208,22 178,44 178,96 208,118" fill="#202724" stroke="#84928a" stroke-width="1.5"/>'
      + '<rect x="50" y="52" width="9" height="4" fill="#98a89d" opacity=".7"/><rect x="160" y="58" width="9" height="4" fill="#98a89d" opacity=".7"/>'
      + '<ellipse cx="110" cy="19" rx="17" ry="4.8" fill="#eef6ea" opacity=".92"/><ellipse cx="110" cy="19" rx="28" ry="9" fill="#dcebdb" opacity=".18"/>'
      + '<ellipse cx="110" cy="43" rx="8" ry="2.6" fill="#eef6ea" opacity=".7"/>'
      + '<path d="M0,120 L68,74 M36,120 L80,74 M76,120 L96,74 M110,120 L110,74 M146,120 L126,74 M184,120 L142,74 M220,120 L152,74" stroke="#232b27" stroke-width="1" opacity=".55"/>'
      + '<path d="M68,44 L68,74 M152,44 L152,74" stroke="#1b211e" stroke-width="1.4" opacity=".7"/>'
      + '</svg>';
  }

  function bedCleanSVG() {
    return '<svg viewBox="0 0 440 420" preserveAspectRatio="none">'
      + '<defs><linearGradient id="duvG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#f2f1ed"/><stop offset="1" stop-color="#d3d9e0"/></linearGradient></defs>'
      + '<path d="M0,146 C50,142 120,150 190,148 C250,144 310,148 372,164 C392,172 404,182 408,196 C412,220 410,246 406,266 C380,284 350,296 322,308 C298,328 272,350 240,360 C212,354 186,346 160,350 C110,354 54,362 0,370 Z" fill="url(#duvG)" stroke="#4a3f34" stroke-width="3.6" stroke-linejoin="round"/>'
      + '<path d="M62,154 C98,194 128,240 138,332" fill="none" stroke="#b6bfc9" stroke-width="3" opacity=".85"/>'
      + '<path d="M190,152 C214,204 236,272 252,344" fill="none" stroke="#b6bfc9" stroke-width="3" opacity=".8"/>'
      + '<path d="M318,172 C332,212 344,262 362,282" fill="none" stroke="#a9b3bf" stroke-width="3" opacity=".75"/>'
      + '<path d="M28,162 C60,178 98,184 152,178" fill="none" stroke="#c7cdd6" stroke-width="2.6" opacity=".85"/>'
      + '<path d="M250,170 C290,178 330,188 374,206" fill="none" stroke="#c7cdd6" stroke-width="2.6" opacity=".85"/>'
      + '<path d="M0,342 C60,338 120,332 180,326 C240,320 300,298 362,270" fill="none" stroke="#96a0ac" stroke-width="2.2" opacity=".55"/>'
      + '<path d="M10,356 C70,350 130,344 190,338" fill="none" stroke="#ffffff" stroke-width="5" opacity=".55"/>'
      + '<path d="M8,364 C70,357 130,351 190,345" fill="none" stroke="#8d97a4" stroke-width="8" opacity=".32"/>'
      + '<path d="M252,346 C300,322 350,297 400,270" fill="none" stroke="#8d97a4" stroke-width="8" opacity=".28"/>'
      + '<path d="M0,152 C50,148 120,156 190,154 C250,150 310,154 372,170" fill="none" stroke="#b3bcc7" stroke-width="5" opacity=".45"/>'
      + '<path d="M124,152 C152,204 172,264 182,342" fill="none" stroke="#b6bfc9" stroke-width="2.6" opacity=".7"/>'
      + '<path d="M292,168 C302,208 312,250 320,304" fill="none" stroke="#b6bfc9" stroke-width="2.6" opacity=".7"/>'
      + '</svg>';
  }
  function towelCleanSVG() {
    return '<svg viewBox="0 0 160 170" preserveAspectRatio="none">'
      + '<defs><linearGradient id="twG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#f5f5f2"/><stop offset="1" stop-color="#d7dde4"/></linearGradient></defs>'
      + '<path d="M58,10 C82,2 112,2 134,16 C150,30 160,56 158,92 L160,122 C142,136 122,150 96,164 L82,170 C58,160 32,152 4,142 C8,120 22,104 34,88 C44,66 48,36 58,10 Z" fill="url(#twG)" stroke="#4a4038" stroke-width="3.4" stroke-linejoin="round"/>'
      + '<path d="M12,132 C40,140 66,148 92,160" fill="none" stroke="#9fb7cf" stroke-width="4" opacity=".85"/>'
      + '<path d="M16,123 C44,131 70,139 96,151" fill="none" stroke="#c9d6e4" stroke-width="2.2" opacity=".9"/>'
      + '<path d="M72,16 C78,54 82,100 84,160" fill="none" stroke="#b9c1cb" stroke-width="3" opacity=".8"/>'
      + '<path d="M112,18 C120,50 128,86 136,124" fill="none" stroke="#b9c1cb" stroke-width="3" opacity=".75"/>'
      + '<path d="M40,60 C36,86 30,110 26,128" fill="none" stroke="#c4ccd5" stroke-width="2.6" opacity=".8"/>'
      + '</svg>';
  }

  /* ============================================================
     STATE HELPERS
     ============================================================ */
  function getRoom(no) { for (var i = 0; i < S.rooms.length; i++) if (S.rooms[i].no === no) return S.rooms[i]; return null; }
  function makeRoom(no, state) {
    var r = { no: no, state: state || 'dirty', tasks: { bed: false, trash: false, towel: false, lost: false, boiler: false }, hasLost: false, hasBoiler: false, lostKind: null, boilerFault: false };
    if (r.state === 'clean') { r.tasks = { bed: true, trash: true, towel: true, lost: true, boiler: true }; }
    if (r.state === 'occupied') { r.tasks = { bed: true, trash: true, towel: true, lost: true, boiler: true }; }
    return r;
  }
  function roomAllDone(r) {
    return !!(r.tasks.bed && r.tasks.trash && r.tasks.towel && (!r.hasLost || r.tasks.lost) && (!r.hasBoiler || r.tasks.boiler));
  }
  function roomTotal(r) {
    if (r.state === 'clean' || r.state === 'occupied') return 5;
    return 3 + (r.hasLost ? 1 : 0) + (r.hasBoiler ? 1 : 0);
  }
  function roomDone(r) {
    if (r.state === 'clean' || r.state === 'occupied') return 5;
    return (r.tasks.bed ? 1 : 0) + (r.tasks.trash ? 1 : 0) + (r.tasks.towel ? 1 : 0) + ((r.hasLost && r.tasks.lost) ? 1 : 0) + ((r.hasBoiler && r.tasks.boiler) ? 1 : 0);
  }
  function displayState(r) { return (r.state === 'dirty' && r.boilerFault) ? 'boiler' : r.state; }
  function cleanRooms() { return S.rooms.filter(function (r) { return r.state === 'clean'; }); }
  function dirtyRooms() { return S.rooms.filter(function (r) { return r.state === 'dirty'; }); }
  function addRep(d, label) {
    d = Math.round(d * 100) / 100;
    var before = S.rep;
    S.rep = clamp(Math.round((S.rep + d) * 100) / 100, 0, 5);
    var actual = Math.round((S.rep - before) * 100) / 100;
    if (S.today && label && actual !== 0) {
      if (!Array.isArray(S.today.repLog)) S.today.repLog = [];
      S.today.repLog.push({ l: label, d: actual });
    }
    updateHUD();
    if (Math.abs(actual) >= 0.04) floatAt((actual > 0 ? '+' : '−') + Math.abs(actual).toFixed(2) + ' ⭐', 86, 7.8, actual > 0 ? 'good' : 'bad');
  }
  function addMoney(n, card, isTip) {
    S.cash += n;
    if (isTip) S.today.cashRev += n;
    else if (card) S.today.cardRev += n; else S.today.cashRev += n;
    updateHUD();
    var chip = $('chipCash'); chip.classList.remove('pop'); void chip.offsetWidth; chip.classList.add('pop');
  }
  function spend(n, bucket) {
    S.cash -= n;
    if (bucket && S.today[bucket] != null) S.today[bucket] += n;
    updateHUD();
  }
  function ageOf(c) {
    var a = TODAY.y - c.birthY;
    if (TODAY.m < c.birthM || (TODAY.m === c.birthM && TODAY.d < c.birthD)) a--;
    return a;
  }
  function ampmText(m, phase) {
    if (phase === 'morning' || phase === 'checkout') return (Math.floor(m / 60) >= 12) ? '오후' : '오전';
    return '밤';
  }
  function clockText() {
    var m = ((Math.floor(S.clockMin) % 1440) + 1440) % 1440;
    return pad2(Math.floor(m / 60)) + ':' + pad2(m % 60) + ' ' + ampmText(m, S.phase);
  }
  function hintRemaining() { return Math.max(0, HINT_FREE_PER_DAY - (S.today.hints || 0)); }
  function modalOpen(id) { return !$(id).classList.contains('hidden'); }
  function anyBlockingModal() { return modalOpen('idModal') || modalOpen('phoneModal') || modalOpen('pauseModal') || modalOpen('rulesModal') || modalOpen('memoWrap') || modalOpen('summaryModal') || modalOpen('overModal'); }
  function screenName() {
    if (modalOpen('idModal')) return '신분증 확인';
    if (modalOpen('phoneModal')) return '전화 민원';
    if (modalOpen('summaryModal')) return '마감 정산';
    if (modalOpen('overModal')) return '영업정지';
    if (modalOpen('rulesModal')) return '근무 수칙';
    if (modalOpen('pauseModal')) return '일시정지';
    if (modalOpen('titleScreen')) return '타이틀';
    if (S.scene === 'room') return '객실 ' + S.roomNo + '호';
    if (S.scene === 'monitor') return '모니터' + (S.monPanel ? ' / ' + S.monPanel : '');
    return '카운터';
  }

  /* ============================================================
     UI: HUD / toast / floats / curtain
     ============================================================ */
  function toast(msg, cls) {
    var el = $('toast'); el.textContent = msg; el.className = 'show ' + (cls || '');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2100);
  }
  function floatAt(text, xPct, yPct, cls) {
    var el = document.createElement('div');
    el.className = 'floatTxt ' + (cls || '');
    el.style.left = (xPct / 100 * 390) + 'px';
    el.style.top = (yPct / 100 * 844) + 'px';
    el.textContent = text;
    $('floats').appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 1300);
  }
  function sparkleAt(xPct, yPct, n) {
    var box = $('roomSparkles');
    for (var i = 0; i < (n || 6); i++) {
      var sp = document.createElement('span');
      sp.className = 'spark';
      sp.textContent = pick(['✦', '✨', '✧', '⋆']);
      sp.style.left = (xPct + (rng() * 12 - 6)) + '%';
      sp.style.top = (yPct + (rng() * 8 - 4)) + '%';
      sp.style.animationDelay = (i * 0.05).toFixed(2) + 's';
      sp.style.fontSize = (14 + rng() * 10).toFixed(0) + 'px';
      box.appendChild(sp);
      (function (e) { setTimeout(function () { if (e.parentNode) e.parentNode.removeChild(e); }, 1100); })(sp);
    }
  }
  function shakeStage() {
    stage.classList.remove('shakeSM'); void stage.offsetWidth; stage.classList.add('shakeSM');
    setTimeout(function () { stage.classList.remove('shakeSM'); }, 340);
  }
  function updateHUD() {
    if (!S) return;
    $('hudDay').textContent = 'DAY ' + S.day;
    var m = ((Math.floor(S.clockMin) % 1440) + 1440) % 1440;
    $('hudClock').textContent = pad2(Math.floor(m / 60)) + ':' + pad2(m % 60);
    $('hudAmpm').textContent = ampmText(m, S.phase);
    $('hudRaid').classList.toggle('hidden', !(S.phase === 'night' && S.raid));
    var cashEl = $('hudCash'); cashEl.textContent = fmtW(S.cash);
    cashEl.classList.toggle('sm', cashEl.textContent.length > 7);
    $('hudRep').textContent = S.rep.toFixed(2);
    $('hudWarn').textContent = S.warnings + '/' + MAX_WARN;
    $('chipWarn').classList.toggle('hot', S.warnings >= 2);
    var mb = $('morningBar');
    mb.classList.toggle('hidden', !(S.phase === 'morning' && S.scene === 'counter'));
    var nb = $('btnNightStart');
    if (nb) { var canStart = (S.phase === 'morning' && S.scene === 'counter'); nb.disabled = !canStart; nb.setAttribute('aria-disabled', canStart ? 'false' : 'true'); }
    var noHud = (S.scene !== 'counter');
    $('hud').classList.toggle('hidden', noHud);
    if (stage) {
      stage.classList.toggle('nohud', noHud);
      stage.classList.toggle('in-monitor', S.scene === 'monitor');
    }
    updateIdAlerts();
  }
  function updateIdAlerts() {
    var box = $('idAlerts'); if (!box) return;
    if (!S || !modalOpen('idModal')) {
      if (!box.classList.contains('hidden')) box.classList.add('hidden');
      if (box.innerHTML) box.innerHTML = '';
      return;
    }
    var ringing = !!(S.phone && S.phone.source === 'phone');
    var cc = !!S.cctv;
    if (!ringing && !cc) {
      if (!box.classList.contains('hidden')) box.classList.add('hidden');
      if (box.innerHTML) box.innerHTML = '';
      return;
    }
    var html = '';
    if (ringing) html += '<button class="idAlertBtn phone" id="idAlertPhone" type="button">☎️ 전화가 울립니다 — 10초 안에 응대 <b>탭해서 받기 ›</b></button>';
    if (cc) html += '<button class="idAlertBtn cctv" id="idAlertCctv" type="button">📺 CCTV 감지! ' + (S.cctv.kind === 'smoke' ? '2층 복도 흡연' : '2층 복도 소음') + ' <b>탭해서 모니터로 ›</b></button>';
    box.innerHTML = html;
    box.classList.remove('hidden');
    var bp = $('idAlertPhone');
    if (bp) bp.addEventListener('click', function () { closeId(); sfx('click'); answerPhone(); });
    var bc = $('idAlertCctv');
    if (bc) bc.addEventListener('click', function () { closeId(); sfx('click'); if (!openMonitor()) { /* already in monitor? */ } });
  }
  function showCurtain(txt, sub, ms, cb) {
    var el = $('curtain');
    $('curTxt').textContent = txt; $('curSub').textContent = sub || '';
    el.classList.remove('hidden'); void el.offsetWidth; el.classList.add('show');
    curtainCb = cb; curtainActive = true;
    if (curtainTimer) clearTimeout(curtainTimer);
    if (curtainHideTimer) clearTimeout(curtainHideTimer);
    curtainTimer = setTimeout(function () {
      el.classList.remove('show');
      curtainHideTimer = setTimeout(function () {
        el.classList.add('hidden');
        var f = curtainCb; curtainCb = null; curtainActive = false;
        if (f) f();
      }, 320);
    }, ms);
  }
  function skipCurtain() {
    if (!curtainActive) { if (curtainCb) { var f0 = curtainCb; curtainCb = null; curtainActive = false; f0(); } return; }
    if (curtainTimer) clearTimeout(curtainTimer);
    if (curtainHideTimer) clearTimeout(curtainHideTimer);
    var el = $('curtain'); el.classList.remove('show'); el.classList.add('hidden');
    var f = curtainCb; curtainCb = null; curtainActive = false;
    if (f) f();
  }

  /* ============================================================
     KEY RACK + MORNING BAR
     ============================================================ */
  function renderKeyRack() {
    var html = '';
    S.rooms.forEach(function (r, i) {
      var pos = HOOKS[i]; if (!pos) return;
      var st = displayState(r);
      var ico = st === 'dirty' ? '🧹' : st === 'boiler' ? '🔧' : st === 'noise' ? '📢' : '';
      var picking = (S.awaitingRoom && r.state === 'clean');
      html += '<button class="roomKey st-' + st + (i >= 6 ? ' small' : '') + (picking ? ' picking' : '') + '" id="key_' + r.no + '" data-no="' + r.no + '" style="left:' + pos[0] + '%;top:' + pos[1] + '%" aria-label="' + r.no + '호 열쇠">'
        + '<span class="kRing"></span><span class="kTag"><b>' + r.no + '</b><i class="kDot"></i>' + (ico ? '<em class="kIco">' + ico + '</em>' : '') + '</span></button>';
    });
    $('keyRack').innerHTML = html;
  }
  function renderMorningBar() {
    var box = $('mbChips'); if (!box) return;
    var html = '', dirty = 0;
    S.rooms.forEach(function (r) {
      var ds = displayState(r);
      if (r.state === 'dirty') dirty++;
      var cls = r.state === 'clean' ? 'st-clean' : r.state === 'dirty' ? (r.boilerFault ? 'st-boiler' : '') : '';
      var tag = r.state === 'clean' ? '✨' : (r.boilerFault ? '🔧' : '🧹');
      var now = (S.roomNo === r.no) ? ' now' : '';
      html += '<button class="mbChip ' + cls + now + '" data-no="' + r.no + '">' + r.no + ' ' + tag + '</button>';
    });
    box.innerHTML = html;
    $('mbRemain').textContent = dirty > 0 ? ('남은 청소 ' + dirty + '실') : '모든 객실 준비 완료';
  }

  /* ============================================================
     CUSTOMERS
     ============================================================ */
  function makeLook(young) {
    var hairList = young ? ['short', 'bob', 'long', 'messy', 'bob', 'short'] : ['short', 'bob', 'long', 'buzz', 'messy', 'cap', 'hood', 'short', 'bob'];
    return {
      skin: pick(SKINS), hair: pick(hairList), hairColor: pick(HAIR_COLORS), top: pick(TOPS),
      glasses: rng() < 0.28, beard: young ? false : rng() < 0.24, backpack: rng() < 0.4,
      expression: 'calm', blush: false
    };
  }
  function setBirth(c, y) { c.birthY = y; c.birthM = randInt(1, 12); c.birthD = randInt(1, 28); }
  function setExpiry(c, y) {
    c.expiryY = y;
    if (y === 2026) { c.expiryM = randInt(1, 11); c.expiryD = randInt(1, 28); }
    else { c.expiryM = randInt(1, 12); c.expiryD = randInt(1, 28); }
    c.expired = (y < TODAY.y) || (y === TODAY.y && (c.expiryM < TODAY.m || (c.expiryM === TODAY.m && c.expiryD < TODAY.d)));
  }
  function makeMismatch(look) {
    var photo = clone(look);
    var f = pick(['glasses', 'beard', 'hair', 'hairColor']);
    if (f === 'glasses') photo.glasses = !look.glasses;
    else if (f === 'beard') photo.beard = !look.beard;
    else if (f === 'hair') photo.hair = (look.hair === 'long' || look.hair === 'bob') ? 'short' : 'long';
    else photo.hairColor = (look.hairColor === '#c9a36a') ? '#2b2119' : '#c9a36a';
    return { photo: photo, field: f };
  }
  function makeCustomer(type) {
    var c = {
      type: type, name: pick(NAME_A) + pick(NAME_B), addr: pick(ADDRS), idNo: 'NF-2026-' + randInt(1000, 9999),
      look: null, photoLook: null, mismatch: null, request: null, discount: false,
      decided: false, leaving: false, leaveAt: 0, idOnTray: true, trayAt: 0.4, trayShown: false,
      waitLeft: 0, wantKind: null, wantId: null, speech: '',
      birthY: 0, birthM: 0, birthD: 0, expiryY: 0, expiryM: 0, expiryD: 0, expired: false,
      sealCity: SEAL_CITY, sealStar: 5, sealRing: 'solid', sealOk: true
    };
    var young = (type === 'minor');
    c.look = makeLook(young);
    c.photoLook = c.look;
    c.speech = pick(SPEECH[type] || SPEECH.normal);
    if (type === 'minor') {
      setBirth(c, pick([2008, 2009, 2010])); setExpiry(c, pick([2029, 2030, 2031]));
      c.look.backpack = true;
    } else if (type === 'mismatch') {
      setBirth(c, randInt(1995, 2003)); setExpiry(c, pick([2029, 2030, 2031]));
      var mm = makeMismatch(c.look); c.mismatch = mm.field; c.photoLook = mm.photo;
    } else if (type === 'expired') {
      setBirth(c, randInt(1994, 2003)); setExpiry(c, pick([2025, 2025, 2026]));
    } else if (type === 'forged') {
      setBirth(c, randInt(1994, 2003)); setExpiry(c, pick([2029, 2030, 2031]));
      var variants = [{ city: '가상구청장', star: 5, ring: 'solid' }, { city: SEAL_CITY, star: 4, ring: 'solid' }, { city: SEAL_CITY, star: 5, ring: 'broken' }, { city: '가상구청장', star: 4, ring: 'broken' }];
      var v = pick(variants); c.sealCity = v.city; c.sealStar = v.star; c.sealRing = v.ring; c.sealOk = false;
    } else if (type === 'drunk') {
      setBirth(c, randInt(1992, 2003)); setExpiry(c, pick([2029, 2030, 2031]));
      c.look.expression = 'drunk'; c.look.blush = true; c.look.hair = 'messy';
    } else if (type === 'regular') {
      setBirth(c, randInt(1990, 2000)); setExpiry(c, pick([2029, 2030, 2031])); c.request = 'regular';
    } else if (type === 'restime') {
      setBirth(c, randInt(1994, 2003)); setExpiry(c, pick([2029, 2030, 2031])); c.request = 'restime';
    } else { // normal
      setBirth(c, randInt(1995, 2003)); setExpiry(c, pick([2029, 2030, 2031]));
    }
    return c;
  }
  function makeLostVisitor() {
    var items = S.lostItems.filter(function (i) { return !i.returned; });
    if (!items.length) return null;
    var it = pick(items);
    var l = makeLook(false); l.expression = 'smile';
    return {
      type: 'lost', name: pick(NAME_A) + pick(NAME_B), addr: '', idNo: '', look: l, photoLook: l, mismatch: null,
      request: 'lost', discount: false, decided: false, leaving: false, leaveAt: 0, idOnTray: false, trayAt: 0, trayShown: false,
      waitLeft: 30, wantKind: it.kind, wantId: it.id,
      birthY: 0, birthM: 0, birthD: 0, expiryY: 0, expiryM: 0, expiryD: 0, expired: false,
      sealCity: '', sealStar: 5, sealRing: 'solid', sealOk: true,
      speech: '여기서 ' + it.name + ' 주웠다던데요?'
    };
  }

  function renderCustomer(c) {
    $('customerSvg').innerHTML = personSVG(c.look, 'bust');
    var w = $('customerWrap'); w.classList.remove('hidden'); void w.offsetWidth; w.classList.add('show');
    showBubble(c.speech, '');
    if (c.type !== 'lost') {
      $('trayIdInner').innerHTML = idCardHTML(c);
      if (c.trayShown && !S.awaitingRoom && !c.decided) $('trayId').classList.remove('hidden'); else $('trayId').classList.add('hidden');
    } else $('trayId').classList.add('hidden');
  }
  function showBubble(text, cls) {
    var b = $('bubble');
    $('bubbleTxt').textContent = text || '';
    b.className = ''; if (cls) b.className = cls;
    b.classList.remove('hidden'); void b.offsetWidth; b.classList.add('show');
  }
  function hideCustomerUI() {
    var w = $('customerWrap'); w.classList.remove('show');
    setTimeout(function () { if (!S.cur) w.classList.add('hidden'); }, 280);
    var b = $('bubble'); b.classList.remove('show');
    setTimeout(function () { if (!S.cur) b.classList.add('hidden'); }, 260);
    $('trayId').classList.add('hidden');
    $('counterBanner').classList.add('hidden');
  }
  function syncCounterUI() {
    if (S.cur && !S.cur.leaving) {
      var w = $('customerWrap'); w.classList.remove('hidden'); void w.offsetWidth; w.classList.add('show');
      showBubble(S.cur.decided ? '…' : S.cur.speech, S.cur.decided ? 'good' : '');
      if (S.cur.idOnTray && S.cur.trayShown && !S.awaitingRoom && !S.cur.decided) $('trayId').classList.remove('hidden');
      else $('trayId').classList.add('hidden');
    }
  }
  function spawnCustomer(type) {
    if (S.cur) return null;
    var c = (type === 'lost') ? makeLostVisitor() : makeCustomer(type);
    if (!c) return null;
    S.cur = c; S.awaitingRoom = false;
    renderCustomer(c);
    sfx('paper');
    if (S.scene === 'monitor') updateMonitorLive();
    writeSave();
    return c;
  }
  function spawnNext() {
    if (S.planIdx >= S.plan.length) return false;
    var type = S.plan[S.planIdx++];
    if (type === 'lost') {
      if (!S.lostItems.some(function (i) { return !i.returned; })) return spawnNext();
      spawnCustomer('lost');
      return true;
    }
    spawnCustomer(type);
    return true;
  }
  function resolveCur() {
    S.cur = null; S.awaitingRoom = false;
    hideCustomerUI(); renderKeyRack();
    if (S.phase === 'night') S.nextAt = S.elapsed + 3.0;
    updateMonBadge();
    writeSave();
  }
  function updateMonBadge() {
    var b = $('monBadge'); if (!b) return;
    var show = false;
    if (S.phase === 'night' || S.phase === 'morning') {
      if (S.cur && S.cur.type === 'lost' && !S.cur.decided) show = true;
      if (S.cctv) show = true;
      if (S.lostItems.some(function (i) { return !i.returned && i.day === S.day; })) show = true;
      if (S.rooms.some(function (r) { return r.state === 'noise'; })) show = true;
    }
    b.classList.toggle('hidden', !show);
  }

  /* ============================================================
     ID MODAL
     ============================================================ */
  function computeChecks(c) {
    var age = ageOf(c);
    var checks = [];
    checks.push({ key: 'birth', bad: age < 19, txt: '생년월일 ' + c.birthY + '.' + pad2(c.birthM) + '.' + pad2(c.birthD) + ' → 만 ' + age + '세' + (age < 19 ? ' · 미성년(입실 불가)' : ' · 성인') });
    checks.push({ key: 'photo', bad: !!c.mismatch, txt: c.mismatch ? '사진 ↔ 손님 얼굴 불일치 (' + MISMATCH_LABEL[c.mismatch] + ')' : '사진 ↔ 손님 얼굴 일치' });
    var exp = c.expiryY + '.' + pad2(c.expiryM) + '.' + pad2(c.expiryD);
    checks.push({ key: 'expiry', bad: !!c.expired, txt: '유효기간 ' + exp + (c.expired ? ' — 만료됨!' : ' — 유효') });
    checks.push({ key: 'seal', bad: !c.sealOk, txt: c.sealOk ? '발급 도장 정상 (가상특별시장 · 별 5개 · 쌍테두리)' : '위조 도장 — ' + sealDesc(c) });
    if (c.type === 'drunk') checks.push({ key: 'state', bad: true, txt: '손님 상태: 만취 — 입실 거부' });
    return checks;
  }
  function sealDesc(c) {
    if (c.sealCity !== SEAL_CITY) return "문구 '" + c.sealCity + "' (공식: 가상특별시장)";
    if (c.sealStar !== 5) return '별 ' + c.sealStar + '개 (공식: 5개)';
    if (c.sealRing !== 'solid') return '깨진 테두리 (공식: 쌍테두리)';
    return '정상';
  }
  function openId() {
    if (!S.cur || S.cur.type === 'lost' || S.cur.decided || S.awaitingRoom || S.cur.leaving) return false;
    refreshToday();
    S.hint = false;
    renderIdModal();
    $('idModal').classList.remove('hidden');
    updateIdAlerts();
    sfx('paper');
    return true;
  }
  function closeId() { $('idModal').classList.add('hidden'); updateIdAlerts(); }
  function toggleHint() {
    var c = S.cur; if (!c) return false;
    if (!S.hint) {
      if (!c.hintUsed) {
        if ((S.today.hints || 0) < HINT_FREE_PER_DAY) {
          S.today.hints = (S.today.hints || 0) + 1; c.hintUsed = true;
          sfx('click'); vibrate(8);
        } else if (S.cash >= HINT_COST) {
          spend(HINT_COST, 'hint'); S.today.hints = (S.today.hints || 0) + 1; S.today.hintPaid = (S.today.hintPaid || 0) + 1; c.hintUsed = true;
          toast('🔍 지적 힌트 사용 −₩3,000', 'amber'); sfx('cash');
        } else {
          toast('현금 부족 — 지적 힌트 1회 ₩3,000', 'bad'); sfx('deny'); return false;
        }
      } else { sfx('click'); vibrate(8); }
      S.hint = true;
    } else {
      S.hint = false; sfx('click'); vibrate(8);
    }
    renderIdModal(); writeSave();
    return true;
  }
  function toggleDiscount() {
    var c = S.cur; if (!c || c.request !== 'regular' || c.decided) return;
    c.discount = !c.discount; renderIdModal(); sfx('click');
  }
  function hintLabel() {
    if (S.hint) return '🔍 지적 ON';
    var fl = hintRemaining();
    if (fl > 0) return '🔍 지적 (무료 ' + fl + '/' + HINT_FREE_PER_DAY + ')';
    return '🔍 지적 · ₩' + fmtN(HINT_COST);
  }
  function renderIdModal() {
    var c = S.cur; if (!c) return;
    refreshToday();
    $('idCardBig').innerHTML = idCardHTML(c);
    $('idCustFace').innerHTML = personSVG(c.look, 'photo');
    var hb = $('idHintBtn');
    hb.classList.toggle('on', !!S.hint);
    hb.textContent = hintLabel();
    var freeLeft = hintRemaining();
    var canHint = S.hint || freeLeft > 0 || S.cash >= HINT_COST;
    hb.disabled = !canHint;
    var scannerNote = S.upgrades.scanner ? ' · 🔎 스캐너가 만료·도장 자동 판별' : '';
    if (S.hint) $('idHintNote').textContent = '불일치 항목에 빨간 표시가 붙었어요';
    else if (freeLeft > 0) $('idHintNote').textContent = '오늘 무료 지적 ' + freeLeft + '회 남음 · 초과 시 1회 ₩3,000' + scannerNote;
    else if (S.cash >= HINT_COST) $('idHintNote').textContent = '오늘 무료 지적 소진 — 이번 지적은 ₩3,000 차감' + scannerNote;
    else $('idHintNote').textContent = '오늘 무료 지적 소진 · 현금 부족 (1회 ₩3,000)' + scannerNote;
    /* marks */
    var checks = computeChecks(c), html = '', any = false;
    var flagKeys = {};
    checks.forEach(function (ck) {
      var rev = S.hint || (S.upgrades.scanner && (ck.key === 'expiry' || ck.key === 'seal'));
      if (!rev) return;
      any = true;
      html += '<div class="mark ' + (ck.bad ? 'bad' : 'ok') + '"><i>' + (ck.bad ? '✗' : '✓') + '</i><span>' + escapeHtml(ck.txt) + '</span></div>';
      if (ck.bad && ck.key !== 'state') flagKeys[ck.key] = 1;
    });
    if (S.upgrades.scanner && !S.hint) html += '<div class="mark info"><i>i</i><span>🔎 스캐너: 유효기간 · 도장 자동 판별 — 생년월일·사진은 직접 확인</span></div>';
    if (!any && !S.upgrades.scanner) html = '<div class="mark info"><i>i</i><span>지적 힌트를 켜면 불일치 항목을 짚어 드립니다</span></div>';
    $('idMarks').innerHTML = html;
    var card = $('idCardBig');
    Object.keys(flagKeys).forEach(function (k) { var el = card.querySelector('[data-f="' + k + '"]'); if (el) el.classList.add('flag'); });
    /* request block */
    var req = $('idRequest'); req.classList.remove('hidden');
    if (c.request === 'regular') {
      req.innerHTML = '<button class="reqBtn' + (c.discount ? ' on' : '') + '" id="reqDiscount">'
        + '<span class="rbTxt">🏷 단골 10% 할인 적용<small>₩45,000 → ₩40,500 · 평판 +0.12 (안 하면 −0.03)</small></span><span class="sw"></span></button>';
      var rb = $('reqDiscount'); if (rb) rb.addEventListener('click', toggleDiscount);
    } else if (c.request === 'restime') {
      req.innerHTML = '<div class="reqNote">🕒 예약 시간(20:00)이 지났어요 — <b>대실 3시간 ₩30,000</b>으로 안내하거나 거부할 수 있어요.</div>';
    } else if (c.type === 'drunk') {
      req.innerHTML = '<div class="reqNote" style="background:rgba(255,120,90,.14); border-color:rgba(255,140,110,.55); color:#ffd0c4">🍺 손님이 만취 상태예요 — 정중히 입실을 거부하세요.</div>';
    } else req.classList.add('hidden');
    /* buttons: 만실(빈방 0) → 체크인 허가 대신 무페널티 '만실 안내' */
    var noRoom = cleanRooms().length === 0;
    var full = $('idFull'); if (full) full.classList.toggle('hidden', !noRoom);
    var allow = $('idAllow');
    if (c.request === 'restime') allow.textContent = '대실 안내 ₩30,000';
    else if (c.request === 'regular' && c.discount) allow.textContent = '체크인 허가 (−10%)';
    else allow.textContent = '체크인 허가';
    if (noRoom) allow.textContent = '빈방 없음 · 체크인 불가';
    allow.disabled = noRoom;
    updateIdAlerts();
  }

  /* ============================================================
     DECISION / CHECK-IN
     ============================================================ */
  function decide(kind) {
    var c = S.cur; if (!c || c.decided || S.awaitingRoom || c.leaving || c.type === 'lost') return false;
    if (kind !== 'reject' && kind !== 'full') kind = 'allow';
    var noRoom = !cleanRooms().length;
    if (kind === 'full' && !noRoom) { toast('빈방이 있어요 — 만실 안내는 빈방이 없을 때만 사용할 수 있습니다'); sfx('deny'); return false; }
    if (kind === 'allow' && noRoom) {
      toast('빈방이 없습니다 — 만실 안내로 돌려보내거나 청소 후 체크인하세요', 'bad'); sfx('deny'); return false;
    }
    var t = c.type, res;
    if (kind === 'full') {
      res = { correct: false, neutral: true, rep: 0, warn: 0, repLabel: null, title: '🏚 만실 안내', sub: '빈방이 없어 정중히 돌려보냈어요 (페널티 없음)' };
    } else if (kind === 'reject') {
      if (t === 'restime') res = { correct: true, neutral: true, rep: 0, warn: 0, repLabel: null, title: '안내 후 귀가', sub: '대실 안내를 거절했어요 (페널티 없음)' };
      else if (t === 'normal' || t === 'regular') res = { correct: false, rep: -0.3, warn: 0, repLabel: '오판', title: '정상 손님을 거절했어요', sub: '평판 −0.30' };
      else res = { correct: true, rep: 0.06, warn: 0, repLabel: '정확 판정', title: '✓ 입실 거부 — ' + REASON[t], sub: '평판 +0.06' };
    } else {
      if (t === 'normal') res = { correct: true, rep: 0.06, warn: 0, repLabel: '정확 판정', title: '✓ 정상 체크인', sub: '평판 +0.06' };
      else if (t === 'regular') res = c.discount
        ? { correct: true, rep: 0.12, warn: 0, repLabel: '단골', title: '✓ 단골 10% 할인 체크인', sub: '평판 +0.12' }
        : { correct: true, rep: -0.03, warn: 0, repLabel: '단골', title: '체크인 — 단골 할인은 거절', sub: '평판 −0.03' };
      else if (t === 'restime') res = { correct: true, rep: 0.05, warn: 0, repLabel: '정확 판정', title: '✓ 대실(3시간) 안내', sub: '평판 +0.05' };
      else if (t === 'minor') res = S.raid
        ? { correct: false, rep: -0.5, warn: 2, repLabel: '오판', title: '🚨 단속 적발! 미성년자 입실', sub: '경고 +2 · 평판 −0.50' }
        : { correct: false, rep: -0.3, warn: 1, repLabel: '오판', title: '미성년자 입실 — 경고 +1', sub: '평판 −0.30' };
      else if (t === 'mismatch') res = { correct: false, rep: -0.3, warn: 1, repLabel: '오판', title: '타인 신분증 도용 — 경고 +1', sub: '평판 −0.30' };
      else if (t === 'expired') res = { correct: false, rep: -0.3, warn: 1, repLabel: '오판', title: '만료 신분증 입실 — 경고 +1', sub: '평판 −0.30' };
      else if (t === 'forged') res = { correct: false, rep: -0.3, warn: 1, repLabel: '오판', title: '위조 도장 입실 — 경고 +1', sub: '평판 −0.30' };
      else if (t === 'drunk') res = { correct: false, rep: -0.3, warn: 1, repLabel: '오판', title: '만취 손님 입실 — 경고 +1', sub: '평판 −0.30' };
      else res = { correct: true, rep: 0.05, warn: 0, repLabel: '정확 판정', title: '체크인', sub: '' };
    }
    c.decided = true; c.decision = kind; c.decisionCorrect = res.correct;
    if (res.correct) { S.today.correct++; S.stats.correct++; }
    else if (!res.neutral) {
      S.today.wrong++; S.stats.wrong++;
      if (res.warn > 0) S.lastWrongReason = res.title + ' (' + res.sub + ')';
    }
    closeId();
    if (res.rep) addRep(res.rep, res.repLabel);
    if (res.warn) { applyWarning(res.warn); shakeStage(); }
    toast(res.title + ' · ' + res.sub, res.correct ? 'good' : (res.neutral ? 'amber' : 'bad'));
    if (kind === 'reject' || kind === 'full') {
      sfx(res.correct || kind === 'full' ? 'ok' : 'deny'); if (!res.correct && kind === 'reject') vibrate(40);
      showBubble(kind === 'full' ? pick(FULL_LINE) : pick(REJECT_LINE), kind === 'full' ? '' : (res.correct ? '' : 'warn'));
      c.leaving = true; c.leaveAt = 0.95;
    } else {
      sfx('stamp');
      S.awaitingRoom = true;
      $('trayId').classList.add('hidden');
      showBubble(pick(ACCEPT_LINE), 'good');
      $('counterBanner').textContent = '🔑 빈방 열쇠를 고르세요'; $('counterBanner').classList.remove('hidden');
      renderKeyRack();
    }
    updateHUD(); writeSave();
    return true;
  }
  function applyWarning(n) {
    S.warnings = Math.min(MAX_WARN, S.warnings + n);
    updateHUD(); sfx('buzz'); vibrate(70);
    if (S.warnings >= MAX_WARN && S.overPending <= 0) S.overPending = 1.15;
  }
  function pickRoom(no) {
    if (!S.awaitingRoom || !S.cur) return false;
    var r = getRoom(no);
    if (!r || r.state !== 'clean') { toast(no + '호는 빈방이 아닙니다', 'bad'); sfx('deny'); return false; }
    var c = S.cur, t = c.type;
    var price = (t === 'restime') ? DAEL_RATE : ROOM_RATE;
    if (t === 'regular' && c.discount) price = Math.round(ROOM_RATE * 0.9);
    var card = rng() < 0.62;
    addMoney(price, card, false);
    if (t === 'restime') { S.today.dael += price; S.today.daelCount++; } else S.today.lodging += price;
    S.today.checkins++; S.stats.checkins++;
    r.state = 'occupied';
    r.tasks = { bed: true, trash: true, towel: true, lost: true, boiler: true };
    r.hasLost = false; r.hasBoiler = false; r.boilerFault = false;
    if (S.stock.water > 0) S.stock.water--;
    else { addRep(-0.05, '생수'); toast('💧 생수 재고 없음 — 평판 −0.05', 'bad'); }
    S.awaitingRoom = false;
    $('counterBanner').classList.add('hidden');
    $('trayId').classList.add('hidden');
    var keyEl = $('key_' + no); var fx = 86, fy = 44;
    if (keyEl) { var sr = stage.getBoundingClientRect(), kr = keyEl.getBoundingClientRect(); fx = (((kr.left + kr.width / 2) - sr.left) / scale) / 390 * 100; fy = (((kr.top + kr.height / 2) - sr.top) / scale) / 844 * 100; }
    floatAt('+' + fmtW(price), fx, fy - 4, 'good');
    toast((card ? '💳 카드' : '💵 현금') + ' ' + no + '호 체크인 · ' + fmtW(price), 'good');
    sfx('cash'); vibrate(15);
    showBubble(pick(ACCEPT_LINE), 'good');
    c.leaving = true; c.leaveAt = 0.9;
    renderKeyRack(); updateHUD(); updateMonBadge(); writeSave();
    return true;
  }
  function lostVisitorLeft() {
    var c = S.cur; if (!c || c.type !== 'lost' || c.decided) return;
    c.decided = true; c.decisionCorrect = false;
    addRep(-0.1, '방치'); toast('분실물 손님이 그냥 돌아갔어요 — 평판 −0.10', 'bad'); sfx('deny');
    c.leaving = true; c.leaveAt = 0.8;
  }

  /* ============================================================
     ROOM SCENE
     ============================================================ */
  function enterRoom(no) {
    var r = getRoom(no); if (!r) return false;
    if (S.phase !== 'morning' && S.phase !== 'night') { toast('지금은 객실에 들어갈 수 없습니다'); return false; }
    if (r.state === 'clean') { toast(no + '호는 이미 빈방입니다'); sfx('deny'); return false; }
    if (r.state === 'occupied' || r.state === 'noise') { toast(no + '호는 입실 중입니다'); sfx('deny'); return false; }
    S.roomFrom = (S.scene === 'monitor') ? 'monitor' : 'counter';
    if (S.roomFrom === 'monitor') { $('sceneMonitor').classList.add('hidden'); $('sceneMonitor').style.transform = ''; $('sceneMonitor').style.opacity = ''; }
    S.roomNo = no; S.scene = 'room'; S.monPanel = null;
    $('panelSub').classList.add('hidden');
    $('sceneRoom').classList.remove('hidden');
    $('toast').classList.remove('show');
    refreshRoomUI(true);
    updateHUD();
    if (S.scene !== 'counter') $('morningBar').classList.add('hidden');
    sfx('swoosh');
    return true;
  }
  function refreshRoomUI(entering) {
    var r = getRoom(S.roomNo); if (!r) return;
    $('roomTitle').textContent = r.no + '호 청소';
    $('roomClock').textContent = clockText();
    var total = roomTotal(r), done = roomDone(r);
    $('roomDone').textContent = '완료 ' + done + '/' + total;
    $('roomProgBar').style.width = (total ? Math.round(done / total * 100) : 100) + '%';
    var show = function (el, on) { el.classList.toggle('hidden', !on); };
    show($('hsBed'), !r.tasks.bed);
    show($('hsTrash1'), !r.tasks.trash);
    show($('hsTowel'), !r.tasks.towel);
    show($('hsLost'), r.state === 'dirty' && r.hasLost && !r.tasks.lost);
    show($('hsBoiler'), r.state === 'dirty' && r.hasBoiler && !r.tasks.boiler);
    $('bedClean').classList.toggle('show', !!r.tasks.bed);
    $('towelClean').classList.toggle('show', !!r.tasks.towel);
    $('roomPatchTrash').style.opacity = r.tasks.trash ? 1 : 0;
    $('roomPatchEarbud').style.opacity = (r.hasLost && r.tasks.lost && r.lostKind === 'earbud') ? 1 : 0;
    $('boilerLed').classList.toggle('show', r.hasBoiler && r.tasks.boiler);
    /* lost item art for wallet / charger (earbud is painted in background) */
    var art = $('lostArt');
    if (art) {
      var showArt = (r.state === 'dirty' && r.hasLost && !r.tasks.lost && r.lostKind && r.lostKind !== 'earbud');
      art.classList.toggle('hidden', !showArt);
      if (showArt) art.innerHTML = '<span>' + LOST_META[r.lostKind].emoji + '</span>';
      var act = r.hasLost && r.tasks.lost && r.lostKind && r.lostKind !== 'earbud';
      if (act) { art.classList.remove('hidden'); art.style.opacity = '0'; } else art.style.opacity = '';
    }
    if (entering) $('roomDoneBanner').classList.add('hidden');
    renderMorningBar();
  }
  function leaveRoom() {
    if (S.scene !== 'room') return;
    var from = S.roomFrom || 'counter';
    S.roomNo = null;
    $('sceneRoom').classList.add('hidden');
    $('roomDoneBanner').classList.add('hidden');
    if (from === 'monitor') { showMonitorInstant(); }
    else { S.scene = 'counter'; updateHUD(); renderKeyRack(); renderMorningBar(); }
    sfx('click'); writeSave();
  }
  function doTask(name) {
    var r = getRoom(S.roomNo); if (!r || S.scene !== 'room' || r.state !== 'dirty') return false;
    if (name === 'bed') { if (r.tasks.bed) return false; r.tasks.bed = true; sfx('pop'); sparkleAt(30, 62, 7); }
    else if (name === 'trash') { if (r.tasks.trash) return false; r.tasks.trash = true; sfx('sweep'); sparkleAt(66, 76, 6); sparkleAt(46, 88, 6); }
    else if (name === 'towel') {
      if (r.tasks.towel) return false; r.tasks.towel = true;
      if (S.stock.towel > 0) S.stock.towel--; else toast('수건 재고 없음 — 남은 수건으로 교체했어요', 'amber');
      sfx('pop'); sparkleAt(83, 69, 6);
    }
    else if (name === 'lost') {
      if (!r.hasLost || r.tasks.lost) return false; r.tasks.lost = true;
      addLostItem(r); sfx('ding'); sparkleAt(49, 58, 7);
    }
    else if (name === 'boiler') {
      if (!r.hasBoiler || r.tasks.boiler) return false; r.tasks.boiler = true; r.boilerFault = false;
      spend(BOILER_COST, 'repair'); floatAt('−' + fmtW(BOILER_COST), 80, 42, 'bad');
      toast('-₩5,000 보일러 수리 완료', 'amber');
      sfx('clank'); sparkleAt(80, 42, 6);
    }
    else return false;
    refreshRoomUI(false); renderKeyRack(); updateHUD(); updateMonBadge(); writeSave();
    if (roomAllDone(r)) completeRoom(r, false);
    return true;
  }
  function addLostItem(r) {
    var meta = LOST_META[r.lostKind] || LOST_META.earbud;
    var it = { id: 'L' + S.day + '_' + r.no + '_' + (1000 + Math.floor(rng() * 9000)), kind: r.lostKind, name: meta.name, emoji: meta.emoji, room: r.no, day: S.day, returned: false };
    S.lostItems.push(it);
    toast(meta.emoji + ' ' + meta.name + ' 습득 → 분실물 대장에 기록!', 'good');
    return it;
  }
  function completeRoom(r, silent) {
    r.state = 'clean'; r.boilerFault = false; r.tasks.boiler = true; r.tasks.lost = true;
    S.today.cleaned++; S.stats.cleaned++;
    if (!silent) {
      addRep(0.05, '청소'); sfx('chime'); vibrate(20);
      var bn = $('roomDoneBanner');
      bn.innerHTML = '✨ 청소 완료! ' + r.no + '호 빈방 ✨<small>평판 +0.05 · 곧 카운터로 돌아갑니다</small>';
      bn.classList.remove('hidden');
      sparkleAt(50, 50, 8); sparkleAt(25, 40, 6); sparkleAt(75, 60, 6);
      var roomNo = r.no;
      setTimeout(function () {
        if (S.scene === 'room' && S.roomNo === roomNo) leaveRoom();
      }, 1350);
    } else {
      addRep(0.03, '청소'); sfx('ding');
      toast('🧹 알바가 ' + r.no + '호 청소 완료!', 'good');
    }
    afterCleanUI();
  }
  function afterCleanUI() {
    renderKeyRack(); renderMorningBar(); updateHUD(); updateMonBadge();
    if (S.scene === 'room') refreshRoomUI(false);
    if (S.scene === 'monitor') { renderMonitor(); }
    writeSave();
  }
  function cleanerStep() {
    if (!S.staff.cleaner || S.phase !== 'morning') return false;
    var list = dirtyRooms();
    for (var k = 0; k < list.length; k++) {
      var r = list[k];
      if (!r.tasks.bed) { r.tasks.bed = true; }
      else if (!r.tasks.trash) { r.tasks.trash = true; }
      else if (!r.tasks.towel) { r.tasks.towel = true; if (S.stock.towel > 0) S.stock.towel--; }
      else if (r.hasLost && !r.tasks.lost) { r.tasks.lost = true; var it = addLostItem(r); }
      else continue; // only boiler left → cleaner can't repair
      if (roomAllDone(r)) completeRoom(r, true);
      else afterCleanUI();
      return true;
    }
    return false;
  }

  /* ============================================================
     MONITOR SCENE
     ============================================================ */
  function openMonitor() {
    if (S.scene === 'monitor') return false;
    if (S.phase !== 'night' && S.phase !== 'morning') { toast('지금은 모니터를 켤 수 없습니다'); return false; }
    if (S.scene === 'room') return false;
    S.scene = 'monitor'; S.monPanel = null;
    var el = $('sceneMonitor');
    el.classList.remove('hidden');
    el.style.transition = 'none';
    el.style.transform = 'translate(286px, 500px) scale(0.2, 0.126)';
    el.style.opacity = '0.25';
    void el.offsetWidth;
    el.style.transition = 'transform .34s cubic-bezier(.2,.85,.25,1), opacity .26s ease';
    el.style.transform = 'translate(0px, 0px) scale(1, 1)';
    el.style.opacity = '1';
    $('panelSub').classList.add('hidden');
    renderMonitor();
    updateHUD();
    sfx('whoosh');
    return true;
  }
  function closeMonitor() {
    if (S.scene !== 'monitor') return;
    S.monPanel = null;
    $('panelSub').classList.add('hidden');
    S.scene = 'counter';
    var el = $('sceneMonitor');
    el.style.transition = 'transform .3s cubic-bezier(.3,.1,.3,1), opacity .26s ease';
    el.style.transform = 'translate(286px, 500px) scale(0.2, 0.126)';
    el.style.opacity = '0';
    setTimeout(function () {
      if (S.scene !== 'monitor') { el.classList.add('hidden'); el.style.transform = ''; el.style.opacity = ''; el.style.transition = ''; }
    }, 320);
    updateHUD(); renderKeyRack(); syncCounterUI(); syncPhoneUI();
    sfx('whoosh');
    writeSave();
  }
  function showMonitorInstant() {
    S.scene = 'monitor';
    var el = $('sceneMonitor');
    el.classList.remove('hidden');
    el.style.transition = 'none';
    el.style.transform = 'translate(0px, 0px) scale(1, 1)';
    el.style.opacity = '1';
    renderMonitor(); updateHUD();
  }
  function forceCounter() {
    $('sceneRoom').classList.add('hidden');
    var el = $('sceneMonitor'); el.classList.add('hidden'); el.style.transform = ''; el.style.opacity = ''; el.style.transition = '';
    $('panelSub').classList.add('hidden');
    $('roomDoneBanner').classList.add('hidden');
    $('counterBanner').classList.add('hidden');
    S.monPanel = null; S.roomNo = null; S.scene = 'counter';
    updateHUD();
  }
  function updateMonTip() {
    var el = $('monTip'); if (!el) return;
    var msg;
    if (S.phone && S.phone.source === 'phone') msg = '☎️ 전화가 울립니다 — X로 닫고 수화기를 누르세요';
    else if (S.cur && S.cur.type === 'lost' && !S.cur.decided) msg = '🎒 분실물 대장에서 손님이 찾는 물건을 전달하세요 (팁 ₩10,000)';
    else if (S.rooms.some(function (r) { return r.state === 'noise'; })) msg = '📢 소음경고 객실을 누르면 바로 응대할 수 있어요';
    else if (S.cctv) msg = '📺 CCTV 감지 — 화면을 눌러 경고 방송!';
    else if (S.phase === 'morning' && dirtyRooms().length) msg = '🧹 청소필요 객실을 누르면 바로 청소할 수 있어요';
    else {
      var tips = ['💡 방 이동 민원은 빈방이 있어야 처리됩니다', '💡 미성년자(2008년생 이후)는 입실 거부!', '💡 CCTV 경고는 즉시 방송하면 평판이 올라요', '💡 생수가 떨어지면 체크인 시 평판이 떨어져요'];
      msg = tips[Math.floor(Date.now() / 6000) % tips.length];
    }
    el.textContent = msg;
  }
  function renderMonitor() {
    if (!S || !$('roomGrid')) return;
    /* room grid */
    var html = '';
    S.rooms.forEach(function (r) {
      var ds = displayState(r);
      var lb = ROOM_STATE_LABEL[ds] || ROOM_STATE_LABEL.dirty;
      var em = '';
      if (r.state === 'dirty' && roomDone(r) > 0) em = '<em>' + roomDone(r) + '/' + roomTotal(r) + '</em>';
      html += '<button class="rtile ' + ds + '" data-no="' + r.no + '"><b>' + r.no + '</b><span>' + lb[0] + ' ' + lb[1] + '</span>' + em + '</button>';
    });
    $('roomGrid').innerHTML = html;
    var rev = S.today.cashRev + S.today.cardRev;
    $('mmVal').textContent = fmtW(rev);
    $('mmSub').textContent = '현금 ' + fmtN(S.today.cashRev) + ' | 카드 ' + fmtN(S.today.cardRev);
    var unret = S.lostItems.filter(function (i) { return !i.returned; }).length;
    var lb = $('lostBadge'); lb.textContent = String(unret); lb.classList.toggle('hidden', unret === 0);
    updateCctvUI(); updateMonitorLive(); updateMonTip();
    if (S.monPanel) renderMonPanel();
  }
  function updateMonitorLive() {
    if (!S) return;
    var el = $('monClock'); if (!el) return;
    var m = ((Math.floor(S.clockMin) % 1440) + 1440) % 1440;
    var base = pad2(Math.floor(m / 60)) + ':' + pad2(m % 60) + ' | ' + (S.phase === 'morning' ? '오전 근무' : '야간 근무') + ' (강석)';
    if (S.phone && S.phone.source === 'phone') { el.textContent = '☎️ 전화가 울립니다 — 닫고 받으세요!'; el.style.color = '#ffb347'; }
    else if (S.cur && S.cur.type === 'lost' && !S.cur.decided) { el.textContent = '👤 분실물 손님이 기다립니다!'; el.style.color = '#9fe0ff'; }
    else if (S.cur && !S.cur.decided && !S.cur.leaving) { el.textContent = '👤 창구에 손님이 왔습니다!'; el.style.color = '#ffd98a'; }
    else { el.textContent = base; el.style.color = ''; }
    var ct = $('cctvTime');
    if (ct) { var d = new Date(); ct.textContent = pad2(Math.floor(m / 60)) + ':' + pad2(m % 60) + ':' + pad2(d.getSeconds()); }
  }
  function openMonPanel(name) {
    S.monPanel = name;
    renderMonPanel();
    $('panelSub').classList.remove('hidden');
    sfx('click');
  }
  function closeMonPanel() {
    S.monPanel = null;
    $('panelSub').classList.add('hidden');
    sfx('click');
  }
  function renderMonPanel() {
    var name = S.monPanel; if (!name) return;
    var titles = { supplies: '비품 발주', manage: '알바 · 시설 관리', lost: '분실물 대장' };
    $('panelTitle').textContent = titles[name] || '';
    $('panelInfo').textContent = '보유 ' + fmtW(S.cash);
    var body = $('panelBody'), html = '';
    if (name === 'supplies') {
      SUPPLY_ORDER.forEach(function (k) {
        var it = SUPPLIES[k];
        html += '<div class="pRow"><div class="pIco">' + it.emoji + '</div><div class="pMain"><span class="pName">' + it.name + '</span><span class="pSub">' + it.desc + '</span></div>'
          + '<span class="pCount">재고 ' + S.stock[k] + '</span>'
          + '<button class="pBtn" data-order="' + k + '"' + (S.cash < it.price ? ' disabled' : '') + '>+' + it.qty + ' · ' + fmtW(it.price) + '</button></div>';
      });
      html += '<div class="pNote">비품 비용은 오늘 정산의 ‘비품 발주’에 합산됩니다. 체크인 때 생수 1병, 청소 때 수건 1장이 소모됩니다.</div>';
    } else if (name === 'manage') {
      UPGRADES.forEach(function (u) {
        var owned = false, cnt = 0;
        if (u.id === 'cleaner') owned = !!S.staff.cleaner;
        else if (u.id === 'expand') { cnt = S.upgrades.expand; owned = cnt >= u.max; }
        else owned = !!S.upgrades[u.id];
        var btn;
        if (u.id === 'expand' && !owned) btn = '<button class="pBtn" data-buy="expand"' + (S.cash < u.price ? ' disabled' : '') + '>' + fmtW(u.price) + '</button>';
        else if (owned) btn = '<button class="pBtn owned">' + (u.id === 'expand' ? '확장 ' + cnt + '/' + u.max : '보유중') + '</button>';
        else btn = '<button class="pBtn" data-buy="' + u.id + '"' + (S.cash < u.price ? ' disabled' : '') + '>' + fmtW(u.price) + '</button>';
        html += '<div class="pRow"><div class="pIco">' + u.emoji + '</div><div class="pMain"><span class="pName">' + u.name + '</span><span class="pSub">' + u.desc + '</span></div>' + btn + '</div>';
      });
      html += '<div class="pNote">시설 투자와 알바 고용비는 오늘 정산에 지출로 반영됩니다.</div>';
    } else if (name === 'lost') {
      if (!S.lostItems.length) html = '<div class="pEmpty">아직 습득한 분실물이 없습니다.<br>오전에 객실을 청소하며 바닥의 분실물을 찾아보세요.</div>';
      else {
        S.lostItems.slice().reverse().forEach(function (it) {
          var want = (S.cur && S.cur.type === 'lost' && !S.cur.decided && S.cur.wantId === it.id);
          var right = '';
          if (it.returned) right = '<span class="pCount">전달됨</span>';
          else if (want) right = '<button class="pBtn green" data-return="' + it.id + '">전달하기</button>';
          else right = '<span class="pCount">보관중</span>';
          html += '<div class="pRow"><div class="pIco">' + it.emoji + '</div><div class="pMain"><span class="pName">' + escapeHtml(it.name) + ' · ' + it.room + '호</span><span class="pSub">DAY ' + it.day + ' 습득 · ' + (it.returned ? '전달 완료' : '보관중') + '</span></div>' + right + '</div>';
        });
        html += '<div class="pNote">손님이 찾으러 오면 ‘전달하기’를 눌러 주세요 — 팁 ₩10,000 · 평판 +0.3</div>';
      }
    }
    body.innerHTML = html;
  }
  function orderSupplies(k) {
    var it = SUPPLIES[k]; if (!it) return false;
    if (S.cash < it.price) { toast('현금이 부족합니다', 'bad'); sfx('deny'); return false; }
    spend(it.price, 'supplies'); S.stock[k] += it.qty;
    toast('📦 ' + it.name + ' ' + it.qty + '개 입고 (' + fmtW(it.price) + ')', 'good'); sfx('cash');
    renderMonPanel(); renderMonitor(); writeSave(); return true;
  }
  function buyUpgrade(id) {
    var u = null; for (var i = 0; i < UPGRADES.length; i++) if (UPGRADES[i].id === id) u = UPGRADES[i];
    if (!u) return false;
    var owned = false, cnt = 0;
    if (id === 'cleaner') owned = !!S.staff.cleaner;
    else if (id === 'expand') { cnt = S.upgrades.expand; owned = cnt >= u.max; }
    else owned = !!S.upgrades[id];
    if (owned) return false;
    if (S.cash < u.price) { toast('현금이 부족합니다', 'bad'); sfx('deny'); return false; }
    spend(u.price, id === 'cleaner' ? 'staff' : 'upgrade');
    if (id === 'cleaner') { S.staff.cleaner = true; S.cleanTimer = 1.5; }
    else if (id === 'scanner') S.upgrades.scanner = true;
    else if (id === 'cctv') S.upgrades.cctv = true;
    else if (id === 'boilerCheck') {
      S.upgrades.boilerCheck = true;
      S.rooms.forEach(function (r) {
        if (r.boilerFault) { r.boilerFault = false; r.tasks.boiler = true; if (r.state === 'dirty' && roomAllDone(r)) { r.state = 'clean'; S.today.cleaned++; } }
      });
    } else if (id === 'expand') {
      S.upgrades.expand++;
      var no = ALL_ROOMS[BASE_ROOMS + S.upgrades.expand - 1];
      if (no && !getRoom(no)) S.rooms.push(makeRoom(no, 'clean'));
    }
    toast('✅ ' + u.name + ' 완료', 'good'); sfx('cash'); vibrate(20);
    renderMonPanel(); renderMonitor(); renderKeyRack(); renderMorningBar(); updateHUD();
    if (S.scene === 'room') refreshRoomUI(false);
    writeSave();
    return true;
  }
  function returnLost(id) {
    var it = null; for (var i = 0; i < S.lostItems.length; i++) if (S.lostItems[i].id === id) it = S.lostItems[i];
    if (!it || it.returned) return false;
    if (!S.cur || S.cur.type !== 'lost' || S.cur.decided) { toast('지금은 분실물을 찾는 손님이 없습니다', 'amber'); return false; }
    if (S.cur.wantId !== it.id) { toast('손님이 찾는 물건이 아니에요', 'amber'); sfx('deny'); return false; }
    it.returned = true; S.cur.decided = true; S.cur.decisionCorrect = true;
    S.today.tips += TIP_RATE; S.today.correct++; S.stats.correct++;
    addMoney(TIP_RATE, false, true); addRep(0.3, '분실물');
    toast('🎁 분실물 전달 완료 · 팁 ₩10,000 · 평판 +0.30', 'good'); sfx('ding'); vibrate(20);
    floatAt('+' + fmtW(TIP_RATE), 50, 42, 'good');
    S.cur.leaving = true; S.cur.leaveAt = 0.9;
    renderMonPanel(); renderMonitor(); updateHUD(); writeSave();
    return true;
  }

  /* ============================================================
     PHONE / CCTV
     ============================================================ */
  function syncPhoneUI() {
    var ring = $('phoneRing'); var ph = $('deskPhone');
    var ringing = S.phone && S.phone.source === 'phone';
    ring.classList.toggle('hidden', !ringing);
    ph.classList.toggle('attn', !!ringing);
    updateIdAlerts();
  }
  function triggerPhone(kind, roomNo, source) {
    var room = getRoom(roomNo);
    if (!room && kind !== 'fault') return false;
    S.phone = { kind: kind, room: roomNo, source: source || 'phone', left: (source === 'monitor') ? 999 : 10 };
    ringAcc = 0;
    if (kind === 'noise' && room && room.state === 'occupied') room.state = 'noise';
    syncPhoneUI(); updateMonBadge();
    if (S.scene === 'monitor') { renderMonitor(); }
    if (S.scene === 'counter' && !modalOpen('idModal') && !modalOpen('pauseModal')) toast('☎️ 전화가 울립니다! 수화기를 누르세요', 'amber');
    updateIdAlerts();
    writeSave();
    return true;
  }
  function triggerPhoneComplaint() {
    if (S.phone) return false;
    var occ = S.rooms.filter(function (r) { return r.state === 'occupied' || r.state === 'noise'; });
    var openOcc = S.rooms.filter(function (r) { return r.state === 'occupied'; });
    var faultRooms = S.rooms.filter(function (r) { return r.boilerFault && r.state === 'dirty'; });
    var kinds = [];
    if (openOcc.length) kinds.push('noise');
    if (occ.length) { kinds.push('boiler'); kinds.push('towel'); }
    if (faultRooms.length) kinds.push('fault');
    if (!kinds.length) return false;
    var kind = pick(kinds);
    if (!S.firstComplaintDone) { S.firstComplaintDone = true; kind = openOcc.length ? 'noise' : (occ.length ? 'towel' : 'fault'); }
    if (kind === 'fault') return triggerPhone('fault', pick(faultRooms).no);
    var room = (kind === 'noise') ? pick(openOcc) : pick(occ);
    return triggerPhone(kind, room.no);
  }
  function triggerCctv(kind, roomNo) {
    if (S.cctv) return false;
    var occ = S.rooms.filter(function (r) { return r.state === 'occupied' || r.state === 'noise' || (r.state === 'clean' && S.phase === 'night'); });
    var rn = roomNo || (occ.length ? pick(occ).no : (S.rooms.length ? pick(S.rooms).no : null));
    S.cctv = { kind: kind || pick(['smoke', 'noise']), room: rn, left: 12, autoAt: 8 }; // autoAt: auto-방송 triggers when left <= 8 (4s elapsed)
    updateCctvUI(); updateMonBadge(); updateIdAlerts(); sfx('tick');
    if (S.scene !== 'monitor') toast('📺 CCTV 감지! 모니터에서 확인하세요', 'amber');
    writeSave();
    return true;
  }
  function updateCctvUI() {
    var al = $('cctvAlert');
    if (!al) return;
    if (!S.cctv) { al.classList.add('hidden'); updateIdAlerts(); return; }
    al.classList.remove('hidden');
    var txt = S.cctv.kind === 'smoke' ? '⚠ 2층 복도 흡연 감지' : '⚠ 2층 복도 소음 감지';
    if (S.cctv.room) txt += ' · ' + S.cctv.room + '호 인근';
    $('cctvAlertTxt').textContent = txt;
    var b = al.querySelector('b');
    if (b) b.textContent = S.upgrades.cctv ? '📹 자동 방송 중…' : '📢 경고 방송';
    updateIdAlerts();
  }
  function handleCctv(auto) {
    if (!S.cctv) return false;
    var up = !!S.upgrades.cctv;
    var gain = (auto || up) ? 0.08 : 0.10;
    S.cctv = null; S.stats.cctv++;
    addRep(gain, 'CCTV');
    toast((auto || up ? '📢 자동 경고 방송 완료' : '📢 경고 방송 완료') + ' · 평판 +' + gain.toFixed(2), 'good');
    if (!auto) { sfx('ok'); vibrate(12); } else sfx('ding');
    updateCctvUI(); updateMonBadge(); if (S.scene === 'monitor') updateMonitorLive();
    writeSave();
    return true;
  }
  function cctvMissed() {
    if (!S.cctv) return;
    S.cctv = null; addRep(-0.15, '방치');
    toast('📺 CCTV 감지 방치 — 평판 −0.15', 'bad'); sfx('deny');
    updateCctvUI(); updateMonBadge(); writeSave();
  }
  function answerPhone() {
    if (!S.phone) { toast('지금은 전화가 울리지 않습니다'); return false; }
    if (modalOpen('phoneModal')) return false;
    openPhoneModal();
    return true;
  }
  function phoneInfo(ph) {
    var room = getRoom(ph.room);
    var live = (ph.source === 'phone');
    if (ph.kind === 'noise') return { from: ph.room + '호 신고', quote: '"옆방이 너무 시끄러워요! 당장 조치해 주세요!"', desc: ph.room + '호 인근에서 소음 신고가 들어왔습니다. ' + (live ? '10초 안에 응대하지 않으면 민원이 방치됩니다.' : '모니터에서 확인한 소음경고입니다 — 바로 응대해 주세요.') };
    if (ph.kind === 'boiler') return { from: ph.room + '호', quote: '"온수가 안 나와요! 샤워를 못 하겠어요."', desc: ph.room + '호 손님이 온수 민원을 제기했습니다. 빈방으로 옮겨 드리거나 부분 환불해 주세요.' + (live ? ' (10초 안에 응대)' : '') };
    if (ph.kind === 'towel') return { from: ph.room + '호', quote: '"수건이 부족해요. 하나만 더 갖다 주세요."', desc: ph.room + '호 손님이 수건을 추가로 요청했습니다. (수건 재고 ' + S.stock.towel + '장' + (S.stock.towel <= 0 ? ' — 재고 부족, 발주 필요' : '') + ')' + (live ? ' · 10초 안에 응대' : '') };
    return { from: ph.room + '호 빈방', quote: '삐- 삐- … (보일러 경고음)', desc: ph.room + '호 보일러에서 경고음이 계속 납니다. 지금 점검하면 ' + fmtW(BOILER_COST) + ', 무시하면 평판이 떨어집니다.' };
  }
  function phoneChoices(ph) {
    if (ph.kind === 'noise') return [
      { label: '📞 전화 경고', sub: '무료 · 평판 +0.08', act: 'warn_call', ok: true },
      { label: '🚪 직접 주의', sub: '무료 · 평판 +0.18', act: 'direct', ok: true }
    ];
    if (ph.kind === 'boiler') return [
      { label: '🚪 방 이동', sub: '빈방으로 옮겨 드려요 · 평판 +0.12', act: 'move', ok: true, needClean: true },
      { label: '💸 부분 환불 −₩10,000', sub: '평판 +0.12', act: 'refund', ok: true }
    ];
    if (ph.kind === 'towel') return [
      { label: '🧺 수건 전달', sub: '수건 재고 −1 · 평판 +0.10', act: 'towel', ok: true, needTowel: true },
      { label: '💸 소액 환불 −₩3,000', sub: '평판 +0.02', act: 'refund3', ok: true }
    ];
    return [
      { label: '🛠 지금 점검 −' + fmtW(BOILER_COST), sub: '보일러 고장 해소 · 평판 +0.05', act: 'fix', ok: true },
      { label: '🙈 무시', sub: '평판 −0.2', act: 'ignore', ok: true }
    ];
  }
  function updatePhoneTimerUI() {
    var el = $('phLeft'); if (!el) return;
    if (!S || !S.phone || !modalOpen('phoneModal') || S.phone.source !== 'phone') { el.classList.add('hidden'); return; }
    el.classList.remove('hidden');
    el.textContent = '⏱ ' + Math.max(0, S.phone.left).toFixed(1) + '초';
  }
  function openPhoneModal() {
    var ph = S.phone; if (!ph) return false;
    var info = phoneInfo(ph);
    $('phFrom').textContent = info.from;
    $('phQuote').textContent = info.quote;
    $('phDesc').textContent = info.desc;
    var choices = phoneChoices(ph), html = '', note = '';
    choices.forEach(function (ch, i) {
      var dis = false, extra = '';
      if (ch.needClean && !cleanRooms().length) { dis = true; extra = ' · 빈방 없음 — 청소 필요'; }
      if (ch.needTowel && S.stock.towel <= 0) { dis = true; extra = ' · 재고 부족 — 발주 필요'; }
      if (dis && ch.needTowel) note = '🧺 수건 재고가 없어요 — 모니터 → 비품 발주에서 수건을 주문하거나, 아래 소액 환불로 응대하세요.';
      if (dis && ch.needClean) note = '🛏 지금은 빈방이 없어요 — 아래 부분 환불로 응대하세요.';
      html += '<button class="phChoice' + (dis ? '' : ' gold') + '" data-choice="' + i + '"' + (dis ? ' disabled aria-disabled="true"' : '') + '><b>' + ch.label + (dis ? ' (사용 불가)' : '') + '</b><small>' + ch.sub + extra + '</small></button>';
    });
    html += '<button class="phChoice" data-choice="close" style="text-align:center"><b style="font-size:12px; color:#cfc6b0">나중에 받기 (계속 울림)</b></button>';
    $('phChoices').innerHTML = html;
    var nt = $('phNote'); if (nt) { nt.textContent = note; nt.classList.toggle('hidden', !note); }
    $('phoneModal').classList.remove('hidden');
    updatePhoneTimerUI();
    sfx('click');
    return true;
  }
  function closePhoneModal() { $('phoneModal').classList.add('hidden'); updatePhoneTimerUI(); }
  function phoneChoose(idx) {
    var ph = S.phone; if (!ph) { closePhoneModal(); return false; }
    if (idx === 'close') { closePhoneModal(); return false; }
    var choices = phoneChoices(ph); var ch = choices[Number(idx)]; if (!ch) return false;
    if (ch.needTowel && S.stock.towel <= 0) { toast('수건 재고 부족 — 발주 필요', 'bad'); sfx('deny'); return false; }
    if (ch.needClean && !cleanRooms().length) { toast('빈방이 없습니다', 'bad'); sfx('deny'); return false; }
    var room = getRoom(ph.room);
    var result = '';
    if (ch.act === 'warn_call') {
      if (room && room.noise !== false) { if (room.state === 'noise') room.state = 'occupied'; }
      addRep(0.08, '민원 응대'); result = '📞 전화 경고 완료 · 평판 +0.08';
    } else if (ch.act === 'direct') {
      if (room && room.state === 'noise') room.state = 'occupied';
      addRep(0.18, '민원 응대'); result = '🚪 직접 주의 완료 · 평판 +0.18';
    } else if (ch.act === 'move') {
      var cr = cleanRooms();
      if (!cr.length) { toast('빈방이 없습니다', 'bad'); sfx('deny'); return false; }
      var dest = cr[0];
      var old = getRoom(ph.room);
      if (old) { old.state = 'dirty'; old.hasLost = false; old.hasBoiler = false; old.lostKind = null; old.boilerFault = false; old.tasks = { bed: false, trash: false, towel: false, lost: true, boiler: true }; }
      dest.state = 'occupied'; dest.tasks = { bed: true, trash: true, towel: true, lost: true, boiler: true };
      addRep(0.12, '민원 응대'); result = '🚪 ' + ph.room + '호 손님 → ' + dest.no + '호 이동 · 평판 +0.12';
      toast('🛏 ' + ph.room + '호는 청소가 필요해졌습니다', 'amber');
    } else if (ch.act === 'refund') {
      spend(10000, 'refund'); addRep(0.12, '민원 응대'); result = '💸 부분 환불 −₩10,000 · 평판 +0.12';
    } else if (ch.act === 'towel') {
      if (S.stock.towel <= 0) { toast('수건 재고가 없습니다', 'bad'); sfx('deny'); return false; }
      S.stock.towel--; if (room && room.state === 'noise') room.state = 'occupied';
      addRep(0.10, '민원 응대'); result = '🧺 수건 전달 완료 · 평판 +0.10';
    } else if (ch.act === 'refund3') {
      spend(3000, 'refund'); addRep(0.02, '민원 응대'); result = '💸 소액 환불 −₩3,000 · 평판 +0.02';
    } else if (ch.act === 'fix') {
      var fr = getRoom(ph.room);
      if (fr) { fr.boilerFault = false; fr.tasks.boiler = true; if (fr.state === 'dirty' && roomAllDone(fr)) { fr.state = 'clean'; S.today.cleaned++; } }
      spend(BOILER_COST, 'repair'); addRep(0.05, '민원 응대'); result = '🛠 보일러 점검 완료 −' + fmtW(BOILER_COST) + ' · 평판 +0.05';
    } else if (ch.act === 'ignore') {
      addRep(-0.2, '방치'); result = '🙈 보일러 경고 무시 — 평판 −0.20';
    }
    S.phone = null;
    closePhoneModal(); syncPhoneUI();
    toast(result, ch.act === 'ignore' ? 'bad' : 'good');
    sfx(ch.act === 'ignore' ? 'deny' : 'ok'); vibrate(15);
    afterCleanUI();
    return true;
  }
  function phoneMissed() {
    var ph = S.phone; if (!ph) return;
    S.phone = null; S.today.missed++; S.stats.missed++;
    closePhoneModal();
    syncPhoneUI(); addRep(-0.3, '방치');
    /* 방치 페널티 후 같은 방의 소음경고 타일이 남아 +(0.08) 회수가 되던 버그 수정: 방치된 소음 민원은 상태도 정리 */
    var pr = getRoom(ph.room);
    if (ph.kind === 'noise' && pr && pr.state === 'noise') pr.state = 'occupied';
    toast('☎️ 민원 방치 — 평판 −0.30', 'bad'); sfx('buzz');
    S.missedTonight++;
    if (S.missedTonight >= 2) { S.missedTonight = 0; applyWarning(1); toast('민원 2회 방치 — 경고 +1', 'bad'); }
    updateMonBadge(); renderKeyRack(); if (S.scene === 'monitor') renderMonitor();
    updateIdAlerts();
    writeSave();
  }

  /* ============================================================
     FLOW: morning → night → summary → next day
     ============================================================ */
  function initRooms() {
    S.rooms = [];
    for (var i = 0; i < BASE_ROOMS; i++) S.rooms.push(makeRoom(ALL_ROOMS[i], 'dirty'));
  }
  function rollMorningTasks(day, firstDay) {
    var dirty = S.rooms.filter(function (r) { return r.state === 'dirty'; });
    if (!dirty.length) return;
    if (firstDay) {
      dirty.forEach(function (r) {
        r.hasLost = false; r.lostKind = null; r.tasks.lost = true;
        r.hasBoiler = false; r.boilerFault = false; r.tasks.boiler = true;
        if (r.no === '202') { r.hasLost = true; r.lostKind = 'earbud'; r.tasks.lost = false; }
        else if (r.no === '203') { r.hasLost = true; r.lostKind = 'wallet'; r.tasks.lost = false; }
        else if (rng() < 0.5) { r.hasLost = true; r.lostKind = pick(['charger', 'earbud']); r.tasks.lost = false; }
      });
      var r202 = getRoom('202');
      if (r202 && r202.state === 'dirty' && !S.upgrades.boilerCheck) { r202.hasBoiler = true; r202.boilerFault = true; r202.tasks.boiler = false; }
      return;
    }
    dirty.forEach(function (r) {
      if (!r.hasLost && !r.rolledLost) { if (rng() < 0.6) { r.hasLost = true; r.lostKind = pick(['earbud', 'wallet', 'charger', 'earbud']); r.tasks.lost = false; } }
    });
    if (!S.upgrades.boilerCheck) {
      var cand = dirty.filter(function (r) { return !r.hasBoiler; });
      shuffle(cand, rng);
      var count = 1 + ((day >= 3 && rng() < 0.5) ? 1 : 0);
      for (var i = 0; i < count && i < cand.length; i++) { cand[i].hasBoiler = true; cand[i].boilerFault = true; cand[i].tasks.boiler = false; }
    }
  }
  function resetRunState() {
    var muted = readMutePref();
    S = freshState(1); S.muted = muted;
    initRooms(); rollMorningTasks(1, true);
    $('overModal').classList.add('hidden');
    $('summaryModal').classList.add('hidden');
    $('idModal').classList.add('hidden');
    $('phoneModal').classList.add('hidden');
    $('pauseModal').classList.add('hidden');
    $('rulesModal').classList.add('hidden');
    $('newConfirmModal').classList.add('hidden');
    $('morningBar').classList.add('hidden');
    forceCounter();
    hideCustomerUI();
  }
  function newGame() {
    refreshToday();
    $('titleScreen').classList.add('hidden');
    resetRunState();
    S.phase = 'checkout';
    beginCheckout();
    sfx('bell');
  }
  function beginCheckout() {
    S.phase = 'checkout'; S.clockMin = 600; S.phaseLeft = MORNING_LEN; S.nudged = false; S.cleanTimer = 3;
    updateHUD(); renderKeyRack(); renderMorningBar();
    $('morningBar').classList.add('hidden');
    var dirty = dirtyRooms();
    var names = dirty.map(function (r) { return r.no + (r.boilerFault ? '🔧' : ''); });
    showCurtain('☀️ 오전 10:00\n체크아웃 완료', names.length ? ('청소할 객실: ' + names.join('  ')) : '청소할 객실이 없습니다 — 바로 야간 준비!', 1700, finishCheckout);
    writeSave();
  }
  function finishCheckout() {
    S.phase = 'morning'; S.clockMin = 600; S.phaseLeft = MORNING_LEN; S.cleanTimer = 3; S.nudged = false;
    updateHUD(); renderKeyRack(); renderMorningBar();
    toast('🧹 객실 열쇠를 눌러 청소를 시작하세요', 'amber');
    writeSave();
  }
  function buildNightPlan() {
    var d = S.day, plan;
    if (d === 1) plan = ['normal', 'minor', 'normal', 'mismatch', 'normal'];
    else if (d === 2) plan = ['normal', 'expired', 'normal', 'minor', 'drunk', 'normal'];
    else if (d === 3) plan = ['normal', 'forged', 'minor', 'normal', 'regular', 'mismatch', 'normal'];
    else if (d === 4) plan = ['normal', 'restime', 'minor', 'expired', 'normal', 'forged', 'drunk', 'normal'];
    else {
      plan = shuffle(['normal', 'normal', 'normal', 'minor', 'mismatch', 'expired', 'forged', 'drunk']);
      if (plan[0] !== 'normal') { for (var i = 1; i < plan.length; i++) if (plan[i] === 'normal') { plan[i] = plan[0]; plan[0] = 'normal'; break; } }
    }
    var hasLost = S.lostItems.some(function (it) { return !it.returned; });
    if (hasLost && rng() < 0.9 && plan.length > 1) {
      var pos = 1 + Math.floor(rng() * (plan.length - 1));
      plan.splice(pos, 0, 'lost');
    }
    S.plan = plan; S.planIdx = 0;
  }
  function scheduleEvents() {
    var N = NIGHT_LEN;
    var pCount = S.day === 1 ? 1 : (S.day <= 3 ? 2 : 3);
    S.phoneAt = []; S.cctvAt = [];
    for (var i = 0; i < pCount; i++) S.phoneAt.push(Math.round(18 + (i + 0.5) * ((N - 55) / pCount) + (rng() * 10 - 5)));
    S.phoneAt.sort(function (a, b) { return a - b; });
    var cCount = S.day === 1 ? 1 : 2;
    for (var j = 0; j < cCount; j++) S.cctvAt.push(Math.round(32 + (j + 0.5) * ((N - 64) / cCount) + (rng() * 8 - 4)));
    S.cctvAt.sort(function (a, b) { return a - b; });
  }
  function startNight() {
    if (S.phase !== 'morning') return false;
    if (S.scene === 'room') leaveRoom();
    if (S.scene === 'monitor') closeMonitor();
    closePhoneModal(); closeId();
    S.phase = 'night'; S.elapsed = 0; S.phaseLeft = NIGHT_LEN; S.clockMin = 1080; S.nudged = false;
    refreshToday();
    S.raid = (S.day % 2 === 0);
    S.today.missed = S.today.missed || 0;
    S.missedTonight = 0;
    buildNightPlan(); scheduleEvents();
    S.nextAt = 2.2; S.cleanTimer = 0;
    $('morningBar').classList.add('hidden');
    updateHUD(); renderKeyRack(); updateMonBadge();
    var leftDirty = dirtyRooms().length;
    var sub = S.raid ? '🚨 오늘 밤 단속 점검! 미성년자 입실 시 경고 +2' : '손님이 오면 트레이의 신분증을 확인하세요';
    if (leftDirty) sub += '\n청소 못 한 객실 ' + leftDirty + '실은 오늘 밤 사용할 수 없어요';
    showCurtain('🌙 오후 6:00\n야간 근무 시작', sub, 1500, function () {
      if (S.phase === 'night') {
        if (S.raid) toast('🚨 오늘 밤 단속 점검 — 미성년자 입실 시 경고 +2', 'bad');
        else toast('🌙 손님이 오면 신분증을 확인하세요', 'amber');
        updateHUD(); writeSave();
      }
    });
    sfx('bell');
    writeSave();
    return true;
  }
  function endNight() {
    if (S.phase !== 'night') return;
    S.phase = 'closing'; S.phaseLeft = 0; S.clockMin = 1560;
    S.cur = null; S.awaitingRoom = false; S.phone = null; S.cctv = null;
    hideCustomerUI(); syncPhoneUI(); updateCctvUI();
    $('counterBanner').classList.add('hidden');
    S.stats.days = Math.max(S.stats.days || 0, S.day);
    forceCounter();
    renderSummary();
    $('summaryModal').classList.remove('hidden');
    sfx('bell');
    writeSave();
  }
  function renderSummary() {
    var t = S.today;
    var expense = t.repair + t.refund + t.supplies + t.staff + t.upgrade + (t.hint || 0);
    var gross = t.lodging + t.dael + t.tips;
    var net = gross - expense;
    $('sumDayNum').textContent = S.day; $('sumDayNum2').textContent = S.day;
    $('sumRaidTag').textContent = S.raid ? '단속 점검의 밤 · 영업 종료' : '영업 종료 · 02:00';
    $('sumCheckins').textContent = t.checkins; $('sumCleaned').textContent = t.cleaned;
    $('sumCorrect').textContent = t.correct; $('sumWrong').textContent = t.wrong;
    var L = [];
    L.push('<div class="sumLine plus"><span>숙박 매출<small>' + (t.checkins - t.daelCount) + '건</small></span><b>+' + fmtW(t.lodging) + '</b></div>');
    L.push('<div class="sumLine plus"><span>대실 매출<small>' + t.daelCount + '건</small></span><b>+' + fmtW(t.dael) + '</b></div>');
    L.push('<div class="sumLine plus"><span>분실물 팁</span><b>+' + fmtW(t.tips) + '</b></div>');
    if (t.repair) L.push('<div class="sumLine minus"><span>보일러 수리비</span><b>−' + fmtW(t.repair) + '</b></div>');
    if (t.refund) L.push('<div class="sumLine minus"><span>고객 환불</span><b>−' + fmtW(t.refund) + '</b></div>');
    if (t.supplies) L.push('<div class="sumLine minus"><span>비품 발주</span><b>−' + fmtW(t.supplies) + '</b></div>');
    if (t.staff) L.push('<div class="sumLine minus"><span>알바 고용</span><b>−' + fmtW(t.staff) + '</b></div>');
    if (t.upgrade) L.push('<div class="sumLine minus"><span>시설 투자</span><b>−' + fmtW(t.upgrade) + '</b></div>');
    if (t.hint) L.push('<div class="sumLine minus"><span>지적 힌트<small>' + (t.hintPaid || 0) + '회</small></span><b>−' + fmtW(t.hint) + '</b></div>');
    L.push('<div class="sumLine total"><span>순이익</span><b>' + (net >= 0 ? '+' : '−') + fmtW(Math.abs(net)) + '</b></div>');
    $('sumLines').innerHTML = L.join('');
    var dro = Math.round((S.rep - S.repDayStart) * 100) / 100;
    $('sumRep').innerHTML = '평판 <b>' + S.repDayStart.toFixed(2) + ' → ' + S.rep.toFixed(2) + '</b> (' + (dro >= 0 ? '+' : '−') + Math.abs(dro).toFixed(2) + ') · 경고 <b>' + S.warnings + '/' + MAX_WARN + '</b>' + (t.missed ? ' · 놓친 민원 ' + t.missed : '');
    $('sumRepLog').innerHTML = renderRepLog(t);
    $('sumCash').innerHTML = '보유 현금 <b>' + fmtW(S.cash) + '</b>';
    $('sumNextDay').textContent = S.day + 1;
  }
  function renderRepLog(t) {
    if (!t || !t.repLog || !t.repLog.length) return '평판 변동 내역 없음';
    var order = ['청소', '정확 판정', '단골', '오판', '민원 응대', '방치', 'CCTV', '분실물', '생수'];
    var agg = {};
    t.repLog.forEach(function (r) { agg[r.l] = Math.round(((agg[r.l] || 0) + r.d) * 100) / 100; });
    var keys = Object.keys(agg).filter(function (k) { return Math.abs(agg[k]) >= 0.005; });
    keys.sort(function (a, b) { var ia = order.indexOf(a), ib = order.indexOf(b); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); });
    if (!keys.length) return '평판 변동 내역 없음';
    var html = '평판 내역: ';
    keys.forEach(function (k) {
      var v = agg[k];
      html += '<span class="' + (v > 0 ? 'up' : 'down') + '">' + escapeHtml(k) + ' ' + (v > 0 ? '+' : '−') + Math.abs(v).toFixed(2) + '</span>';
    });
    return html;
  }
  function nextDay() {
    if (S.phase !== 'closing') return false;
    refreshToday();
    $('summaryModal').classList.add('hidden');
    S.day++; S.today = freshToday(); S.repDayStart = S.rep;
    S.elapsed = 0; S.plan = []; S.planIdx = 0; S.phoneAt = []; S.cctvAt = [];
    S.phone = null; S.cctv = null; S.cur = null; S.awaitingRoom = false; S.missedTonight = 0; S.firstComplaintDone = false;
    S.raid = false;
    S.rooms.forEach(function (r) {
      if (r.state === 'occupied' || r.state === 'noise') {
        r.state = 'dirty'; r.hasLost = false; r.hasBoiler = false; r.lostKind = null; r.boilerFault = false; r.rolledLost = false;
        r.tasks = { bed: false, trash: false, towel: false, lost: true, boiler: true };
      }
    });
    rollMorningTasks(S.day, false);
    S.rep = Math.round(S.rep * 100) / 100;
    beginCheckout();
    return true;
  }
  function gameOver() {
    if (S.phase === 'over') return;
    S.phase = 'over'; S.overPending = 0;
    S.cur = null; S.awaitingRoom = false; S.phone = null; S.cctv = null;
    closePhoneModal(); closeId(); $('pauseModal').classList.add('hidden'); $('rulesModal').classList.add('hidden');
    hideCustomerUI(); syncPhoneUI(); updateCctvUI();
    forceCounter();
    $('overDay').textContent = 'DAY ' + S.day;
    $('overCash').textContent = fmtW(S.cash);
    $('overCheckins').textContent = S.stats.checkins;
    $('overRep').textContent = S.rep.toFixed(2);
    $('overReason').textContent = (S.lastWrongReason || '불량 손님 입실 · 민원 방치') + ' — 경고 3회가 누적되어 영업정지 처분을 받았습니다.';
    $('overModal').classList.remove('hidden');
    sfx('buzz'); shakeStage();
    try { localStorage.removeItem(LS_SAVE); savedExists = false; } catch (e) { }
  }
  function restart() {
    $('overModal').classList.add('hidden');
    newGame();
  }

  /* ============================================================
     PAUSE / RULES / TITLE
     ============================================================ */
  function openPause() {
    if (S.phase !== 'morning' && S.phase !== 'night') { toast('근무 중에만 일시정지할 수 있어요'); return; }
    if (anyBlockingModal()) return;
    S.paused = true;
    $('pauseInfo').textContent = 'DAY ' + S.day + ' · ' + clockText() + ' · ' + fmtW(S.cash) + ' · 평판 ' + S.rep.toFixed(2);
    $('btnPauseSound').textContent = S.muted ? '🔇 소리 꺼짐' : '🔊 소리 켜짐';
    $('pauseModal').classList.remove('hidden');
    sfx('click');
  }
  function closePause() { $('pauseModal').classList.add('hidden'); S.paused = false; sfx('click'); writeSave(); }
  function openRules() { refreshToday(); $('rulesModal').classList.remove('hidden'); sfx('paper'); }
  function closeRules() { $('rulesModal').classList.add('hidden'); sfx('click'); }
  function finishRules() {
    closeRules();
    if (rulesFromPause) {
      rulesFromPause = false;
      if ((S.phase === 'morning' || S.phase === 'night') && S.paused) $('pauseModal').classList.remove('hidden');
    }
  }
  function toggleSound() {
    S.muted = !S.muted; writeMutePref(S.muted); applyMute(); writeSave();
    if (!S.muted) { initAudio(); sfx('click'); }
    toast(S.muted ? '🔇 음소거' : '🔊 소리 켜짐');
    var b = $('btnPauseSound'); if (b) b.textContent = S.muted ? '🔇 소리 꺼짐' : '🔊 소리 켜짐';
  }
  function liveSaveInfo() {
    var sv = loadSavedRaw();
    if (!sv) return null;
    if (!(sv.phase === 'morning' || sv.phase === 'night' || sv.phase === 'closing' || sv.phase === 'checkout')) return null;
    return sv;
  }
  function askNewGame() {
    var sv = liveSaveInfo();
    if (!sv) { newGame(); return; }
    $('newConfirmTxt').innerHTML = '저장된 게임이 있어요.<br><b>DAY ' + (sv.day || 1) + ' · ' + fmtW(sv.cash || 0) + ' · 평판 ' + (Number(sv.rep) || 0).toFixed(2) + '</b><br>새로 시작하면 기존 저장이 지워집니다.';
    $('newConfirmModal').classList.remove('hidden');
    sfx('click');
  }
  function closeNewConfirm() { $('newConfirmModal').classList.add('hidden'); }
  function updateTitleUI() {
    var canContinue = savedExists && !!savedRaw && savedRaw.saved && (savedRaw.phase === 'morning' || savedRaw.phase === 'night' || savedRaw.phase === 'closing' || savedRaw.phase === 'checkout');
    $('btnContinue').classList.toggle('hidden', !canContinue);
    if (canContinue) $('btnContinueSub').textContent = 'DAY ' + savedRaw.day + ' · ' + fmtW(savedRaw.cash || 0);
  }
  function continueGame() {
    if (!savedRaw) return false;
    refreshToday();
    $('titleScreen').classList.add('hidden');
    S = applySaved(savedRaw);
    S.paused = false; S.hint = false; S.overPending = 0;
    applyMute();
    forceCounter(); hideCustomerUI(); syncPhoneUI(); updateCctvUI();
    updateHUD(); renderKeyRack(); renderMorningBar(); updateMonBadge();
    if (S.phase === 'closing') {
      renderSummary(); $('summaryModal').classList.remove('hidden');
    } else if (S.phase === 'morning') {
      renderMorningBar();
      if (savedRaw.phase === 'checkout') { /* was mid-checkout → resume as morning */ S.phase = 'morning'; S.phaseLeft = MORNING_LEN; S.clockMin = 600; }
      updateHUD();
    } else if (S.phase === 'night') {
      if (S.cur) { renderCustomer(S.cur); if (S.cur.idOnTray && !S.cur.trayShown) { S.cur.trayShown = true; $('trayId').classList.remove('hidden'); } }
      if (S.phone) syncPhoneUI();
      updateHUD();
    }
    writeSave();
    return true;
  }
  function backToTitle() {
    closePause();
    writeSave();
    savedRaw = loadSavedRaw();
    if (S.phase !== 'over') { S.phase = 'title'; }
    forceCounter(); hideCustomerUI();
    updateTitleUI();
    $('titleScreen').classList.remove('hidden');
  }

  /* ============================================================
     MAIN CLOCK LOOP
     ============================================================ */
  function tickMorning(dt) {
    S.phaseLeft -= dt;
    S.clockMin = 600 + (1 - clamp(S.phaseLeft, 0, MORNING_LEN) / MORNING_LEN) * 180;
    if (S.phaseLeft <= 12 && !S.nudged) { S.nudged = true; toast('⏰ 13:00 — 곧 야간 근무 시작!', 'amber'); }
    if (S.staff.cleaner && S.phaseLeft > 2) {
      S.cleanTimer -= dt;
      if (S.cleanTimer <= 0) { S.cleanTimer = 6; cleanerStep(); }
    }
    if (S.phaseLeft <= 0) { S.phaseLeft = 0; S.clockMin = 780; startNight(); return; }
  }
  function tickNight(dt) {
    var idOpen = modalOpen('idModal'), rulesOpen = modalOpen('rulesModal'), memoOpen = modalOpen('memoWrap'), pauseOpen = modalOpen('pauseModal');
    var phoneOpen = modalOpen('phoneModal');
    /* ID 모달·수칙·메모·일시정지를 보는 동안은 밤 전체 정지 */
    if (idOpen || rulesOpen || memoOpen || pauseOpen) return;
    var monOpen = (S.scene === 'monitor');
    /* 모니터 열람·전화 응답 모달 중에는 밤 시계·손님·도착 스케줄을 멈춤 (전화 응답 모달에선 10초 제한만 계속 흔름) */
    var flowFrozen = monOpen || phoneOpen;
    if (!flowFrozen) {
      S.phaseLeft -= dt; S.elapsed += dt;
      S.clockMin = 1080 + (1 - clamp(S.phaseLeft, 0, NIGHT_LEN) / NIGHT_LEN) * 480;
      /* active customer */
      var c = S.cur;
      if (c) {
        if (c.trayAt > 0) { c.trayAt -= dt; if (c.trayAt <= 0 && c.idOnTray && !c.trayShown) { c.trayShown = true; if (S.scene === 'counter' && !S.awaitingRoom && !c.decided) { $('trayId').classList.remove('hidden'); sfx('paper'); } } }
        if (c.leaving) { c.leaveAt -= dt; if (c.leaveAt <= 0) resolveCur(); }
        else if (c.type === 'lost' && !c.decided) { c.waitLeft -= dt; if (c.waitLeft <= 0) lostVisitorLeft(); }
      }
      /* spawn next customer */
      if (!S.cur && S.planIdx < S.plan.length && S.elapsed >= S.nextAt && S.phaseLeft > 9 && S.autoOn !== false) {
        spawnNext();
      }
    }
    /* ringing phone: 울린 뒤 10초 안에 응대하지 않으면 방치 — 모달을 열어도 제한 시간은 계속 흔다 */
    if (S.phone && S.phone.source === 'phone' && !monOpen) {
      S.phone.left -= dt;
      ringAcc -= dt;
      if (ringAcc <= 0) { sfx('ring'); ringAcc = 1.05; }
      if (S.phone.left <= 0) { phoneMissed(); }
    }
    /* cctv: 모니터에서는 계속 흐르고(자동 방송·방치 판정), 전화 모달 중에는 잠시 멉춤 */
    if (S.cctv && !phoneOpen) {
      S.cctv.left -= dt;
      if (S.upgrades.cctv && S.cctv.left <= S.cctv.autoAt) { handleCctv(true); }
      else if (S.cctv.left <= 0) { cctvMissed(); }
    }
    /* scheduled complaints / cctv */
    if (!flowFrozen && S.autoOn !== false) {
      if (S.phoneAt.length && S.elapsed >= S.phoneAt[0] && !S.phone) {
        var pt = S.phoneAt.shift();
        if (!triggerPhoneComplaint()) S.phoneAt.unshift(S.elapsed + 7);
      }
      if (S.cctvAt.length && S.elapsed >= S.cctvAt[0] && !S.cctv) {
        S.cctvAt.shift(); triggerCctv();
      }
    }
    if (!flowFrozen && S.phaseLeft <= 0) { S.phaseLeft = 0; S.clockMin = 1560; endNight(); return; }
  }
  function loop(now) {
    var dt = lastNow ? Math.min(0.25, (now - lastNow) / 1000) : 0;
    lastNow = now;
    if (S && !S.paused) {
      if (S.phase === 'morning') tickMorning(dt);
      else if (S.phase === 'night') tickNight(dt);
      if (S.overPending > 0 && S.phase !== 'over' && S.phase !== 'title') {
        S.overPending -= dt;
        if (S.overPending <= 0) { S.overPending = 0; if (S.warnings >= MAX_WARN) gameOver(); }
      }
      if (S.phase === 'morning' || S.phase === 'night' || S.phase === 'closing') {
        var m = Math.floor(S.clockMin);
        if (m !== lastClockShown) {
          lastClockShown = m;
          updateHUD();
          if (S.scene === 'room') $('roomClock').textContent = clockText();
          if (S.scene === 'monitor') updateMonitorLive();
        }
        liveAcc += dt;
        if (liveAcc >= 0.3) {
          liveAcc = 0;
          if (S.scene === 'monitor') updateMonitorLive();
          if (S.phone && S.phone.source === 'phone') { if (S.scene === 'monitor') updateMonitorLive(); updatePhoneTimerUI(); }
          updateIdAlerts();
        }
        saveAcc += dt;
        if (saveAcc >= 5) { saveAcc = 0; writeSave(); }
      }
    }
    requestAnimationFrame(loop);
  }

  /* ============================================================
     MEMO MODAL
     ============================================================ */
  function memoCtxList() {
    return [
      { k: 'DAY', v: String(S.day) },
      { k: '시간', v: clockText() },
      { k: '현금', v: fmtW(S.cash) },
      { k: '평판', v: S.rep.toFixed(2) },
      { k: '경고', v: S.warnings + '/' + MAX_WARN },
      { k: '화면', v: screenName() },
      { k: '뷰포트', v: window.innerWidth + '×' + window.innerHeight }
    ];
  }
  function memoCtxStr() { return memoCtxList().map(function (c) { return c.k + ' ' + c.v; }).join(' · '); }
  function renderMemoCtx() {
    var box = $('memoCtx'); if (!box) return;
    box.innerHTML = memoCtxList().map(function (c) { return '<span class="memoCtxChip">' + escapeHtml(c.k + ' ' + c.v) + '</span>'; }).join('');
  }
  function renderMemoCats() {
    $('memoCats').innerHTML = MEMO_CATS.map(function (c) { return '<button class="catChip' + (c === memoCat ? ' on' : '') + '" data-cat="' + c + '">' + c + '</button>'; }).join('');
  }
  function renderMemoList() {
    var box = $('memoList');
    $('memoCount').textContent = MEMOS.length + '건';
    if (!MEMOS.length) { box.innerHTML = '<div class="memoHint">아직 저장한 메모가 없어요</div>'; return; }
    var html = '';
    MEMOS.slice().reverse().forEach(function (m) {
      html += '<div class="memoItem"><div class="mTop"><span class="mCat">' + escapeHtml(m.cat || '불편') + '</span><span>' + escapeHtml(m.time || '') + '</span><button class="mDel" data-del="' + m.id + '">삭제</button></div>'
        + '<div class="mCtx">' + escapeHtml(m.ctx || '') + '</div><div class="mTxt">' + escapeHtml(m.text) + '</div></div>';
    });
    box.innerHTML = html;
  }
  function updateMemoBadge() {
    var b = $('memoBadge'); if (!b) return;
    b.textContent = MEMOS.length > 99 ? '99+' : String(MEMOS.length);
    b.classList.toggle('hidden', MEMOS.length === 0);
  }
  function openMemo() {
    $('memoWrap').classList.remove('hidden');
    $('memoWrap').classList.remove('typing'); $('memoSheet').classList.remove('typing');
    renderMemoCtx(); renderMemoCats(); renderMemoList();
    $('memoHint').textContent = ''; $('memoCopyBox').classList.add('hidden'); $('memoCopyHint').classList.add('hidden'); $('memoConfirm').classList.add('hidden');
    sfx('click');
  }
  function closeMemo() {
    $('memoWrap').classList.add('hidden');
    $('memoText').blur();
  }
  function saveMemo() {
    var ta = $('memoText'); var txt = (ta.value || '').trim();
    if (!txt) { $('memoHint').textContent = '내용을 입력해 주세요'; $('memoHint').style.color = '#ffb0a2'; return; }
    var d = new Date();
    var m = { id: 'm' + Date.now() + Math.floor(Math.random() * 1000), cat: memoCat, text: txt, ctx: memoCtxStr(), time: pad2(d.getMonth() + 1) + '.' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) };
    MEMOS.push(m); saveMemos(); updateMemoBadge(); renderMemoList();
    ta.value = ''; $('memoHint').style.color = '#a9edb8'; $('memoHint').textContent = '💾 저장했어요 (' + MEMOS.length + '건)';
    sfx('ok');
  }
  function memoFullText() {
    return MEMOS.map(function (m, i) {
      return '#' + (i + 1) + ' [' + (m.cat || '') + '] ' + (m.time || '') + '\n[' + (m.ctx || '') + ']\n' + m.text;
    }).join('\n\n');
  }
  function copyMemos() {
    if (!MEMOS.length) { $('memoHint').textContent = '복사할 메모가 없어요'; return; }
    var txt = memoFullText();
    var box = $('memoCopyBox'); box.value = txt; box.classList.remove('hidden'); $('memoCopyHint').classList.remove('hidden');
    box.focus(); box.select();
    var done = false;
    try {
      if (navigator.clipboard && window.isSecureContext) { navigator.clipboard.writeText(txt).then(function () { $('memoCopyHint').textContent = '📋 클립보드에 복사했어요'; }).catch(function () { }); done = true; }
    } catch (e) { }
    if (done) $('memoCopyHint').textContent = '📋 복사됨 — 아래 텍스트를 길게 눌러 복사할 수도 있어요';
  }
  function updateTypingClass() {
    var focused = document.activeElement === $('memoText');
    $('memoWrap').classList.toggle('typing', focused);
    $('memoSheet').classList.toggle('typing', focused);
  }

  /* ============================================================
     STAGE FIT / DROPS / WIRE / INIT
     ============================================================ */
  function fitStage() {
    var vw = window.innerWidth, vh = window.innerHeight;
    var sc = Math.min(vw / 390, vh / 844);
    if (!isFinite(sc) || sc <= 0) sc = 1;
    scale = sc;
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
  function buildDrops() {
    var box = $('glassDrops'); if (!box) return; box.innerHTML = '';
    for (var i = 0; i < 9; i++) {
      var el = document.createElement('i');
      el.style.left = (4 + Math.random() * 92).toFixed(1) + '%';
      el.style.top = (Math.random() * 70).toFixed(1) + '%';
      el.style.height = (14 + Math.random() * 24).toFixed(0) + 'px';
      el.style.animationDelay = (Math.random() * 4).toFixed(2) + 's';
      el.style.animationDuration = (3.2 + Math.random() * 2.4).toFixed(2) + 's';
      el.style.setProperty('--dy', (50 + Math.random() * 90).toFixed(0) + 'px');
      box.appendChild(el);
    }
  }
  function wire() {
    document.addEventListener('pointerdown', function () { initAudio(); }, { passive: true });

    /* key rack */
    $('keyRack').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.roomKey') : null; if (!b) return;
      /* 열쇠 터치 영역을 넓힘에 따라 겹침은 탭 지점에서 가장 가까운 열쇠로 판정 */
      if (e.clientX || e.clientY) {
        var keys = $('keyRack').querySelectorAll('.roomKey');
        var bd = Infinity, best = b;
        for (var ki = 0; ki < keys.length; ki++) {
          var kr = keys[ki].getBoundingClientRect();
          var ddx = e.clientX - (kr.left + kr.width / 2), ddy = e.clientY - (kr.top + kr.height * 0.62);
          var dd = ddx * ddx + ddy * ddy;
          if (dd < bd) { bd = dd; best = keys[ki]; }
        }
        b = best;
      }
      var no = b.dataset.no, r = getRoom(no); if (!r) return;
      if (S.awaitingRoom && S.cur) { pickRoom(no); return; }
      if (S.phase === 'morning' || (S.phase === 'night' && S.scene === 'counter')) {
        if (r.state === 'dirty') { enterRoom(no); }
        else if (r.state === 'clean') { if (S.phase === 'night') toast(no + '호 빈방 — 손님 체크인 때 선택하세요'); else toast(no + '호는 이미 청소 완료된 빈방입니다'); }
        else if (r.state === 'noise') {
          if (S.phone) { toast('☎️ 전화가 울립니다 — 먼저 수화기를 받으세요', 'amber'); sfx('click'); }
          else { S.phone = { kind: 'noise', room: no, source: 'monitor', left: 999 }; syncPhoneUI(); openPhoneModal(); if (S.scene === 'monitor') renderMonitor(); }
        }
        else if (r.state === 'occupied') toast(no + '호는 입실 중입니다');
        else toast(no + '호 상태를 확인하세요');
      }
    });

    /* morning bar */
    $('mbChips').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.mbChip') : null; if (!b) return;
      var r = getRoom(b.dataset.no); if (!r) return;
      if (r.state === 'dirty') enterRoom(r.no);
      else toast(r.no + '호는 빈방입니다 ✨');
    });
    $('btnNightStart').addEventListener('click', function () { startNight(); });

    /* counter hotspots */
    $('trayId').addEventListener('click', function () { openId(); });
    $('deskPhone').addEventListener('click', function () { answerPhone(); });
    $('deskMonitor').addEventListener('click', function () { openMonitor(); });
    $('deskNotes').addEventListener('click', function () { rulesFromPause = false; openRules(); });

    /* room */
    $('roomBack').addEventListener('click', function () { leaveRoom(); });
    $('hsBed').addEventListener('click', function () { doTask('bed'); });
    $('hsTrash1').addEventListener('click', function () { doTask('trash'); });
    $('hsTowel').addEventListener('click', function () { doTask('towel'); });
    $('hsLost').addEventListener('click', function () { doTask('lost'); });
    $('hsBoiler').addEventListener('click', function () { doTask('boiler'); });

    /* monitor */
    $('monClose').addEventListener('click', function () { closeMonitor(); });
    $('panelBack').addEventListener('click', function () { closeMonPanel(); });
    $('tileSupplies').addEventListener('click', function () { openMonPanel('supplies'); });
    $('tileManage').addEventListener('click', function () { openMonPanel('manage'); });
    $('tileLost').addEventListener('click', function () { openMonPanel('lost'); });
    $('cctvTile').addEventListener('click', function () {
      if (S.cctv) handleCctv(false);
      else toast('📺 CCTV 정상 — 이상 없음');
    });
    $('roomGrid').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.rtile') : null; if (!b) return;
      var no = b.dataset.no, r = getRoom(no); if (!r) return;
      if (r.state === 'dirty') { enterRoom(no); }
      else if (r.state === 'noise') { S.phone = { kind: 'noise', room: no, source: 'monitor', left: 999 }; openPhoneModal(); }
      else if (r.state === 'occupied') { toast(no + '호 입실중 — 체크인 완료'); sfx('click'); }
      else { toast(no + '호 빈방 — 손님이 오면 열쇠를 선택하세요'); sfx('click'); }
    });
    $('panelBody').addEventListener('click', function (e) {
      var t = e.target;
      var o = t.closest ? t.closest('[data-order]') : null; if (o) { orderSupplies(o.dataset.order); return; }
      var b2 = t.closest ? t.closest('[data-buy]') : null; if (b2) { buyUpgrade(b2.dataset.buy); return; }
      var r2 = t.closest ? t.closest('[data-return]') : null; if (r2) { returnLost(r2.dataset.return); return; }
    });

    /* id modal */
    $('idClose').addEventListener('click', function () { closeId(); sfx('click'); });
    $('idHintBtn').addEventListener('click', toggleHint);
    $('idReject').addEventListener('click', function () { decide('reject'); });
    $('idAllow').addEventListener('click', function () { decide('allow'); });
    $('idFull').addEventListener('click', function () { decide('full'); });
    $('idModal').addEventListener('click', function (e) { if (e.target === $('idModal')) closeId(); });

    /* phone modal */
    $('phChoices').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.phChoice') : null; if (!b || b.disabled) return;
      var v = b.dataset.choice; phoneChoose(v === 'close' ? 'close' : Number(v));
    });
    $('phoneModal').addEventListener('click', function (e) { if (e.target === $('phoneModal')) closePhoneModal(); });

    /* summary / over */
    $('btnNextDay').addEventListener('click', function () { nextDay(); });
    $('btnRestart').addEventListener('click', function () { restart(); });

    /* pause / rules */
    $('btnPause').addEventListener('click', openPause);
    $('btnResume').addEventListener('click', closePause);
    $('btnPauseRules').addEventListener('click', function () { $('pauseModal').classList.add('hidden'); rulesFromPause = true; openRules(); });
    $('btnPauseSound').addEventListener('click', toggleSound);
    $('btnPauseTitle').addEventListener('click', backToTitle);
    $('pauseModal').addEventListener('click', function (e) { if (e.target === $('pauseModal')) closePause(); });
    $('rulesClose').addEventListener('click', finishRules);
    $('rulesModal').addEventListener('click', function (e) { if (e.target === $('rulesModal')) finishRules(); });

    /* title */
    $('btnNewGame').addEventListener('click', function () { initAudio(); applyMute(); askNewGame(); });
    $('btnNewConfirm').addEventListener('click', function () { closeNewConfirm(); newGame(); });
    $('btnNewCancel').addEventListener('click', function () { closeNewConfirm(); sfx('click'); });
    $('newConfirmModal').addEventListener('click', function (e) { if (e.target === $('newConfirmModal')) closeNewConfirm(); });
    $('btnContinue').addEventListener('click', function () { initAudio(); applyMute(); continueGame(); });

    /* HUD tools */
    $('btnMemo').addEventListener('click', function () { openMemo(); });
    $('btnSound').addEventListener('click', toggleSound);

    /* memo */
    $('memoClose').addEventListener('click', closeMemo);
    $('memoHeadClose').addEventListener('click', closeMemo);
    $('memoSave').addEventListener('click', saveMemo);
    $('memoCopy').addEventListener('click', copyMemos);
    $('memoClear').addEventListener('click', function () { if (!MEMOS.length) { $('memoHint').textContent = '비울 메모가 없어요'; $('memoHint').style.color = ''; return; } $('memoConfirm').classList.remove('hidden'); });
    $('memoClearNo').addEventListener('click', function () { $('memoConfirm').classList.add('hidden'); });
    $('memoClearYes').addEventListener('click', function () {
      MEMOS = []; saveMemos(); updateMemoBadge(); renderMemoList(); $('memoConfirm').classList.add('hidden');
      $('memoHint').style.color = ''; $('memoHint').textContent = '메모를 모두 비웠어요';
      $('memoCopyBox').classList.add('hidden'); $('memoCopyHint').classList.add('hidden');
    });
    $('memoList').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-del]') : null; if (!b) return;
      MEMOS = MEMOS.filter(function (m) { return m.id !== b.dataset.del; });
      saveMemos(); updateMemoBadge(); renderMemoList();
    });
    $('memoCats').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.catChip') : null; if (!b) return;
      memoCat = b.dataset.cat; renderMemoCats(); sfx('click');
    });
    $('memoText').addEventListener('focus', updateTypingClass);
    $('memoText').addEventListener('blur', function () { setTimeout(updateTypingClass, 90); });

    /* keyboard */
    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (modalOpen('newConfirmModal')) closeNewConfirm();
        else if (modalOpen('memoWrap')) closeMemo();
        else if (modalOpen('rulesModal')) finishRules();
        else if (modalOpen('pauseModal')) closePause();
        else if (modalOpen('idModal')) closeId();
        else if (modalOpen('phoneModal')) closePhoneModal();
        else if (S.scene === 'monitor' && S.monPanel) closeMonPanel();
        else if (S.scene === 'monitor') closeMonitor();
        else if (S.scene === 'room') leaveRoom();
        return;
      }
      if (modalOpen('idModal') && !modalOpen('memoWrap')) {
        if (e.key === '1' || e.key === 'z' || e.key === 'Z') decide('reject');
        if (e.key === '2' || e.key === 'x' || e.key === 'X') decide('allow');
        if (e.key === 'h' || e.key === 'H' || e.key === ' ') { e.preventDefault(); toggleHint(); }
      }
    });

    /* resize */
    var rzT = 0;
    function onRz() { clearTimeout(rzT); rzT = setTimeout(function () { fitStage(); }, 60); }
    window.addEventListener('resize', onRz);
    window.addEventListener('orientationchange', onRz);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', function () { updateTypingClass(); });
    document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
    document.addEventListener('dblclick', function (e) { e.preventDefault(); }, { passive: false });
    document.addEventListener('visibilitychange', function () { if (document.hidden) writeSave(); });
    window.addEventListener('pagehide', function () { writeSave(); });
  }

  function init() {
    stage = $('stage');
    loadMemos(); loadSavedRaw();
    savedRaw = loadSavedRaw(); savedExists = !!savedRaw;
    if (savedRaw) S = applySaved(savedRaw); else { S = freshState(1); S.muted = readMutePref(); initRooms(); rollMorningTasks(1, true); }
    S.paused = false; S.hint = false; S.overPending = 0;
    if (savedRaw) S.phase = 'title';
    refreshToday();
    fitStage(); buildDrops(); wire();
    /* static art */
    $('bedClean').innerHTML = bedCleanSVG();
    $('towelClean').innerHTML = towelCleanSVG();
    $('cctvSvgWrap').innerHTML = cctvSVG();
    /* static lost item art container */
    if (!$('lostArt')) {
      var la = document.createElement('div'); la.id = 'lostArt'; la.className = 'hidden';
      la.style.cssText = 'position:absolute;left:45.2%;top:55.6%;width:8.5%;height:5.2%;z-index:9;pointer-events:none;display:flex;align-items:center;justify-content:center;font-size:20px;filter:drop-shadow(0 2px 3px rgba(0,0,0,.55));transition:opacity .4s;';
      $('roomSparkles').parentNode.insertBefore(la, $('roomSparkles'));
    }
    forceCounter(); hideCustomerUI(); syncPhoneUI(); updateCctvUI();
    updateHUD(); renderKeyRack(); renderMorningBar(); applyMute(); updateMemoBadge(); updateTitleUI();
    $('titleScreen').classList.remove('hidden');
    $('morningBar').classList.add('hidden');
    requestAnimationFrame(loop);
  }

  /* ============================================================
     TEST API
     ============================================================ */
  window.__nf = {
    state: function () {
      return {
        phase: S.phase, scene: S.scene, day: S.day, clockMin: Math.round(S.clockMin), clockStr: clockText(),
        phaseLeft: Math.round(S.phaseLeft * 10) / 10, elapsed: Math.round(S.elapsed * 10) / 10,
        cash: S.cash, rep: S.rep, warnings: S.warnings, muted: !!S.muted, paused: !!S.paused, raid: !!S.raid,
        rooms: S.rooms.map(function (r) { return { no: r.no, state: r.state, dstate: displayState(r), tasks: Object.assign({}, r.tasks), hasLost: r.hasLost, hasBoiler: r.hasBoiler, lostKind: r.lostKind, boilerFault: r.boilerFault, done: roomDone(r), total: roomTotal(r) }; }),
        stock: Object.assign({}, S.stock), staff: Object.assign({}, S.staff), upgrades: Object.assign({}, S.upgrades),
        lostItems: clone(S.lostItems), today: Object.assign({}, S.today), stats: Object.assign({}, S.stats),
        cur: S.cur ? { type: S.cur.type, name: S.cur.name, decided: S.cur.decided, decision: S.cur.decision || null, correct: S.cur.decisionCorrect, leaving: !!S.cur.leaving, trayShown: !!S.cur.trayShown, discount: !!S.cur.discount, request: S.cur.request, mismatch: S.cur.mismatch, expired: !!S.cur.expired, sealOk: !!S.cur.sealOk, sealCity: S.cur.sealCity, sealStar: S.cur.sealStar, sealRing: S.cur.sealRing, birthY: S.cur.birthY, age: S.cur.type === 'lost' ? 0 : ageOf(S.cur), wantKind: S.cur.wantKind, wantId: S.cur.wantId, speech: S.cur.speech } : null,
        awaitingRoom: S.awaitingRoom, phone: S.phone ? Object.assign({}, S.phone) : null, cctv: S.cctv ? Object.assign({}, S.cctv) : null,
        roomNo: S.roomNo, monPanel: S.monPanel, hint: S.hint, plan: S.plan.slice(), planIdx: S.planIdx,
        modals: { id: modalOpen('idModal'), phone: modalOpen('phoneModal'), summary: modalOpen('summaryModal'), over: modalOpen('overModal'), pause: modalOpen('pauseModal'), rules: modalOpen('rulesModal'), memo: modalOpen('memoWrap'), title: modalOpen('titleScreen') },
        wide: document.body.classList.contains('wide'), dataWide: document.documentElement.getAttribute('data-wide'), scale: scale,
        hasSave: !!loadSavedRaw(), memos: MEMOS.length,
        todayStr: todayStr(), hintLeft: hintRemaining(), mutedPref: readMutePref()
      };
    },
    seed: function (n) { rng = mulberry32(n >>> 0); },
    skipCurtain: skipCurtain,
    newGame: newGame,
    continueGame: continueGame,
    finishCheckout: function () { skipCurtain(); try { if (S.phase === 'checkout') finishCheckout(); } catch (e) { } },
    enterRoom: enterRoom,
    task: doTask,
    leaveRoom: leaveRoom,
    startNight: function () { if (S.phase === 'checkout') skipCurtain(); return startNight(); },
    skipNightStartCurtain: skipCurtain,
    spawn: function (type) { return spawnCustomer(type); },
    openId: openId, closeId: closeId, hint: function (on) { if (on === undefined) toggleHint(); else if (!!on !== !!S.hint) toggleHint(); },
    discount: function (on) { if (!S.cur) return; var want = (on === undefined) ? !S.cur.discount : !!on; if (!!S.cur.discount !== want) toggleDiscount(); },
    decide: decide, pickRoom: pickRoom,
    openMonitor: openMonitor, closeMonitor: closeMonitor, closeMonitorInstant: function () { S.scene = 'counter'; $('sceneMonitor').classList.add('hidden'); $('sceneMonitor').style.transform = ''; $('sceneMonitor').style.opacity = ''; S.monPanel = null; $('panelSub').classList.add('hidden'); updateHUD(); syncCounterUI(); syncPhoneUI(); },
    monPanel: function (name) { if (name) openMonPanel(name); else closeMonPanel(); },
    order: orderSupplies, buy: buyUpgrade, returnLost: returnLost,
    handleCctv: function () { return handleCctv(false); },
    triggerPhone: function (kind, roomNo, source) { return triggerPhone(kind, roomNo, source); },
    answerPhone: answerPhone, phoneChoose: phoneChoose, closePhoneModal: closePhoneModal,
    triggerCctv: function (kind, roomNo) { return triggerCctv(kind, roomNo); },
    setNightLeft: function (sec) { S.phaseLeft = Math.max(0, sec); updateHUD(); },
    setMorningLeft: function (sec) { S.phaseLeft = Math.max(0, sec); updateHUD(); },
    setPhoneLeft: function (sec) { if (S.phone) S.phone.left = Math.max(0, sec); },
    auto: function (on) { S.autoOn = !!on; },
    endNight: endNight, nextDay: nextDay, restart: restart,
    openPause: openPause, closePause: closePause, openRules: openRules, closeRules: closeRules,
    toggleSound: toggleSound, openMemo: openMemo, closeMemo: closeMemo, saveMemo: saveMemo,
    setRep: function (v) { S.rep = clamp(v, 0, 5); updateHUD(); },
    setCash: function (v) { S.cash = v; updateHUD(); },
    setStock: function (k, v) { if (S.stock[k] != null) S.stock[k] = Math.max(0, Number(v) || 0); },
    todayObj: function () { return Object.assign({}, TODAY); },
    setToday: function (y, m, d) { TODAY = { y: y, m: m, d: d }; refreshToday(); },
    askNewGame: askNewGame, closeNewConfirm: closeNewConfirm,
    setWarnings: function (v) { S.warnings = clamp(v, 0, MAX_WARN); updateHUD(); },
    addLost: function (kind) { S.lostItems.push({ id: 'LX' + Date.now(), kind: kind || 'earbud', name: LOST_META[kind || 'earbud'].name, emoji: LOST_META[kind || 'earbud'].emoji, room: '202', day: S.day, returned: false }); },
    resetAll: function () { try { localStorage.removeItem(LS_SAVE); localStorage.removeItem(LS_MEMO); localStorage.removeItem(LS_MUTE); } catch (e) { } savedExists = false; savedRaw = null; MEMOS = []; updateMemoBadge(); if (S) { S.muted = false; applyMute(); } },
    writeSave: writeSave,
    clockText: clockText
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
