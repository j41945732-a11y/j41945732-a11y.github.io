/* ============================================================
   국경 검문소 — 제4초소 (border-check)
   Vertical 9:16 portrait border inspection game · zero external requests
   MADE BY 강석
   ============================================================ */
(function () {
  'use strict';

  /* ---------------- tiny helpers ---------------- */
  function $(id) { return document.getElementById(id); }
  function escapeHtml(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function pad2(n) { n = Math.floor(n); return (n < 10 ? '0' : '') + n; }
  function fmtN(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function fmtW(n) { return (n < 0 ? '-' : '') + '₩' + fmtN(Math.abs(n)); }
  function fmtTime(sec) { sec = Math.max(0, sec); return pad2(Math.floor(sec / 60)) + ':' + pad2(Math.floor(sec % 60)); }
  /* KST(Asia/Seoul = UTC+9) 달력 날짜 — 기기 시간대와 무관하게 한국 날짜를 돌려준다 */
  function kstTodayStr(nowMs) {
    var t = (nowMs == null ? Date.now() : nowMs) + 9 * 3600 * 1000;
    var d = new Date(t);
    return d.getUTCFullYear() + '.' + pad2(d.getUTCMonth() + 1) + '.' + pad2(d.getUTCDate());
  }
  function ymdToUTC(s) { var p = String(s).split('.'); return Date.UTC(+p[0], (+p[1]) - 1, +p[2]); }
  function utcToYmd(ms) { var d = new Date(ms); return d.getUTCFullYear() + '.' + pad2(d.getUTCMonth() + 1) + '.' + pad2(d.getUTCDate()); }
  function addDaysYmd(s, n) { return utcToYmd(ymdToUTC(s) + n * 86400000); }
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  var rng = mulberry32((Date.now() ^ (Math.random() * 0xFFFFFFFF)) >>> 0);
  function rnd() { return rng(); }
  function pick(arr, r) { r = r || rnd; return arr[Math.floor(r() * arr.length) % arr.length]; }
  function shuffle(arr, r) { r = r || rnd; for (var i = arr.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = arr[i]; arr[i] = arr[j]; arr[j] = t; } return arr; }
  function shuffleWith(fn) { return shuffle([], fn); }
  function shade(hex, amt) {
    var c = hex.replace('#', ''); if (c.length === 3) c = c.split('').map(function (x) { return x + x; }).join('');
    var r = parseInt(c.slice(0, 2), 16), g = parseInt(c.slice(2, 4), 16), b = parseInt(c.slice(4, 6), 16);
    if (amt < 0) { r = Math.round(r * (1 + amt)); g = Math.round(g * (1 + amt)); b = Math.round(b * (1 + amt)); }
    else { r = Math.round(r + (255 - r) * amt); g = Math.round(g + (255 - g) * amt); b = Math.round(b + (255 - b) * amt); }
    return '#' + [r, g, b].map(function (x) { return Math.min(255, Math.max(0, x)).toString(16); }).join('').padStart(6, '0');
  }
  function vibrate(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { } }

  /* ---------------- constants ---------------- */
  var TODAY = kstTodayStr();
  var BANNED = ['칼베론', '제피르', '발도라'];
  var SAFE_NATS = ['아르켄', '리도니아', '노르발트', '몬테사', '트로비아', '셀레니아', '오스티아', '벨카르'];
  var CITIES = ['센트라', '노바시티', '포르텐', '아스테르', '크렌', '마린', '오르카', '루멘'];
  var NAMES = ['김민수', '이서준', '박지훈', '최유진', '정하윤', '강도윤', '조은우', '윤서아', '장현우', '임지아', '한예준', '오수빈', '서지호', '신채원', '권민재', '황유나', '안태윤', '송하린', '류건우', '홍세아', '문지환', '배수아', '백승현', '허유림'];
  var SYL_BANK = ['민', '서', '준', '지', '훈', '윤', '우', '하', '은', '현', '예', '수', '빈', '재', '아', '호', '채', '원', '건', '린', '도', '세', '유', '나', '태', '환', '승', '림', '경', '석'];
  var NUM_LETTERS = 'ABCDEFGHJKLMNPRSTVW'.split('');
  var PURPOSES = ['관광', '출장', '유학', '취업', '방문'];
  var PURPOSE_SPEECH = {
    '관광': '관광하러 왔어요.',
    '출장': '출장 왔습니다.',
    '유학': '유학하러 왔어요.',
    '취업': '취업하러 왔습니다.',
    '방문': '가족 만나러 왔어요.'
  };
  /* 만료일도 오늘(KST) 기준으로 생성 — 오늘 이전이면 만료(결격), 오늘 이후면 유효 */
  var EXPIRED_OFFSETS = [1, 7, 22, 39, 55, 86, 103, 120, 150, 200, 260];
  var EXPIRED_DATES = EXPIRED_OFFSETS.map(function (n) { return addDaysYmd(TODAY, -n); });
  var VALID_EXPIRY_MIN = 30, VALID_EXPIRY_SPAN = 1400;
  var FORGED_SEALS = ['stars2', 'stars4', 'colorRed', 'colorPurple', 'broken', 'wrongText'];
  var SEAL_DESC = { valid: '정상', stars2: '별 2개', stars4: '별 4개', colorRed: '붉은 잉크', colorPurple: '보라 잉크', broken: '바깥 링 끊김', wrongText: '국명 오류(고려민국)' };
  var MISMATCH_KINDS = ['glasses', 'hair', 'hairColor', 'beard', 'jaw'];

  var SKINS = ['#f2caa6', '#e7b48c', '#d09a6e', '#b07a52', '#8f6242', '#f7d9bf'];
  var HAIR_COLORS = ['#1b1613', '#2f2117', '#4a2f1c', '#5e3b22', '#26262b', '#7b6a56', '#8d8d92'];
  var JACKET_COLORS = ['#4a5340', '#39445a', '#5c4634', '#3d3d42', '#6e302e', '#2f5550', '#7c6c4c', '#574a6b'];
  var SCARF_COLORS = ['#b23a48', '#3f6c8c', '#b0863a', '#5a6b48', '#7a4b8c', '#c4bca8', '#c0562e'];
  var HAIR_STYLES = ['messy', 'sidepart', 'buzz', 'curly', 'bob', 'long', 'slick'];
  var EYE_SHAPES = ['round', 'almond', 'narrow'];
  var BROW_SHAPES = ['thick', 'thin', 'angled'];
  var MOUTHS = ['neutral', 'smile', 'frown', 'wavy', 'open'];
  var JAWS = ['soft', 'square', 'sharp'];
  var EXPRESSIONS = ['calm', 'nervous', 'sweaty', 'smiling', 'calm', 'nervous'];

  var RULES = {
    expiry: { icon: '📅', name: '여권 만료일 확인', desc: '여권 만료일이 오늘(' + TODAY + ') 이전이면 거부.' },
    name: { icon: '🪪', name: '이름 일치', desc: '신청서 이름이 여권 이름과 다르면 거부.' },
    face: { icon: '🧑', name: '얼굴 대조', desc: '손님 얼굴이 여권 사진과 다르면 거부.' },
    seal: { icon: '🔵', name: '위조 도장 단속', desc: '여권 발급 도장이 공식 도장(쌍테두리·별 3개·바깥 링 온전·파란 잉크·“대한민국”)과 다르면 위조 — 거부.' },
    num: { icon: '🔢', name: '여권 번호 일치', desc: '신청서 여권 번호가 여권과 다르면 거부.' },
    city: { icon: '🏙️', name: '발급 도시 일치', desc: '신청서 여권 발급지가 여권 발급 도시와 다르면 거부.' },
    banned: { icon: '🚫', name: '금지 국가', desc: '금지 국가 국적(칼베론·제피르·발도라)은 즉시 거부.' },
    stay: { icon: '⏳', name: '체류 기간 한도', desc: '관광 15일 / 출장 30일 / 유학·취업·방문 90일을 넘기면 거부.' },
    purpose: { icon: '💬', name: '방문 목적 일치', desc: '손님이 말한 목적과 신청서의 방문 목적이 다르면 거부.' }
  };
  var RULE_ORDER = ['expiry', 'name', 'face', 'seal', 'num', 'city', 'banned', 'stay', 'purpose'];
  var PAIRS = {
    expiry: ['pExpiry', 'ruleDate'],
    name: ['pName', 'qName'],
    face: ['face', 'pPhoto'],
    seal: ['pSeal', 'sealRef'],
    num: ['pNum', 'qNum'],
    city: ['pCity', 'qCity'],
    banned: ['pNat', 'banRef'],
    stay: ['qStay', 'ruleStay'],
    purpose: ['speech', 'qPurpose']
  };
  var DEFECT_LABEL = {
    expiry: '만료일 초과', name: '이름 불일치', face: '얼굴 불일치', seal: '위조 도장',
    num: '여권번호 불일치', city: '발급 도시 불일치', banned: '금지 국가', stay: '체류 기간 초과', purpose: '방문 목적 불일치'
  };
  var PAIR_MAP = {};
  RULE_ORDER.forEach(function (t) { PAIR_MAP[PAIRS[t].slice().sort().join('|')] = t; });

  var DAY_CFG_BASE = {
    1: { time: 120, rent: 8000 },
    2: { time: 115, rent: 10000 },
    3: { time: 110, rent: 12000 }
  };
  function dayCfg(day) {
    var quota = Math.min(13, 6 + day);
    var time = Math.max(105, 125 - day * 5); /* DAY 7+ 하한 90→105초로 완화 */
    var rent = 8000 + (day - 1) * 2000;
    var rules;
    if (day === 1) rules = ['expiry', 'name', 'face'];
    else if (day === 2) rules = ['expiry', 'name', 'face', 'seal', 'num', 'city'];
    else rules = RULE_ORDER.slice();
    var bribeChance = day >= 3 ? Math.min(0.32, 0.16 + 0.03 * (day - 3)) : 0;
    var dualChance = day >= 3 ? Math.min(0.30, 0.18 + 0.04 * (day - 3)) : 0;
    return { quota: quota, time: time, rent: rent, rules: rules, bribeChance: bribeChance, dualChance: dualChance };
  }
  function roman(n) {
    n = Math.max(0, Math.floor(n || 0));
    if (!n) return '';
    var map = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
    var out = '';
    for (var i = 0; i < map.length; i++) { while (n >= map[i][0]) { out += map[i][1]; n -= map[i][0]; } }
    return out;
  }
  function dayName(day) {
    if (day === 1) return '기본 심사';
    if (day === 2) return '위조 단속';
    if (day === 3) return '고위험 경계';
    return '고위험 경계 ' + roman(day - 2);
  }
  function stayLimit(purpose) { return purpose === '관광' ? 15 : purpose === '출장' ? 30 : 90; }

  /* ---------------- storage ---------------- */
  var LS_SAVE = 'border_check_save_v1';
  var LS_MEMO = 'border_check_memos_v1';
  var SAVE_V = 2;

  function freshStats() { return { processed: 0, correct: 0, wrong: 0, flagged: 0, flagBonus: 0, comboBonus: 0, bribes: 0, timeouts: 0 }; }
  function freshSave() {
    return {
      v: SAVE_V, day: 1, cash: 0, warnings: 0, highDay: 1, highCash: 0, stats: freshStats(), soundMuted: false,
      phase: 'idle', shift: null, summary: null
    };
  }
  var save = freshSave();
  var MEMOS = [];
  var scale = 1;
  var forcePlan = null;
  var activeRules = new Set();
  var activeFields = new Set();
  var inspecting = false;

  function loadSave() {
    try {
      var raw = localStorage.getItem(LS_SAVE);
      if (raw) {
        var d = JSON.parse(raw);
        if (d && (d.v === 1 || d.v === 2)) {
          var base = freshSave();
          save = Object.assign(base, d);
          save.v = SAVE_V;
          save.stats = Object.assign(freshStats(), d.stats || {});
          save.day = Math.max(1, parseInt(save.day, 10) || 1);
          save.cash = Number(save.cash) || 0;
          save.warnings = Math.max(0, Math.min(3, parseInt(save.warnings, 10) || 0));
          save.highDay = Math.max(1, parseInt(save.highDay, 10) || 1);
          save.highCash = Math.max(0, Number(save.highCash) || 0);
          save.soundMuted = !!save.soundMuted;
          if (d.v !== SAVE_V) { save.phase = 'idle'; save.shift = null; save.summary = null; }
          if (save.phase !== 'shift' && save.phase !== 'summary') { save.phase = 'idle'; save.shift = null; save.summary = null; }
          if (save.phase === 'shift' && !(save.shift && save.shift.day)) save.phase = 'idle';
          if (save.phase === 'summary' && !(save.summary && save.summary.day)) save.phase = 'idle';
          if (save.phase === 'idle') { save.shift = null; save.summary = null; }
        }
      }
    } catch (e) { }
  }
  function serializeCur(c) {
    if (!c) return null;
    return {
      no: c.no, name: c.name, nat: c.nat, city: c.city, num: c.num, birth: c.birth, issue: c.issue, expiry: c.expiry,
      pName: c.pName, qName: c.qName, qCity: c.qCity, qNum: c.qNum, spPurpose: c.spPurpose, qPurpose: c.qPurpose,
      speech: c.speech, stayDays: c.stayDays, stayLimit: c.stayLimit, sealKind: c.sealKind,
      face: c.face, photoFace: c.photoFace, faceMismatch: c.faceMismatch, defects: c.defects,
      bribe: c.bribe, bribeResolved: c.bribeResolved, bribed: c.bribed,
      decided: c.decided, resolved: !!c.resolved, flags: Array.from(c.flags || [])
    };
  }
  function reviveCur(o) {
    if (!o) return null;
    var c = Object.assign({}, o);
    c.flags = new Set(o.flags || []);
    c.resolved = !!o.resolved;
    return c;
  }
  function snapshotShift() {
    return {
      day: state.day, quota: state.quota, timeMax: state.timeMax, timeLeft: Math.round(state.timeLeft * 10) / 10,
      processed: state.processed, streak: state.streak, bestStreak: state.bestStreak, no: state.no,
      shift: Object.assign(freshShift(), state.shift), cur: serializeCur(state.cur)
    };
  }
  function writeSave() {
    save.day = state.day || 1;
    save.cash = state.cash || 0;
    save.warnings = state.warnings || 0;
    save.highDay = Math.max(save.highDay || 1, state.day || 1);
    save.highCash = Math.max(save.highCash || 0, state.cash || 0);
    if (state.stats) save.stats = state.stats;
    if (state.phase === 'playing' || state.phase === 'citing') {
      save.phase = 'shift';
      save.shift = snapshotShift();
      save.summary = null;
    } else if (state.phase === 'summary' && state.summary) {
      save.phase = 'summary';
      save.shift = null;
      save.summary = Object.assign({}, state.summary);
    } else if (state.phase === 'intro' || state.phase === 'over') {
      save.phase = 'idle';
      save.shift = null;
      save.summary = null;
    }
    /* phase==='title'이면 이어하기용 스냅샷(save.shift/summary)을 그대로 둔다 */
    try { localStorage.setItem(LS_SAVE, JSON.stringify(save)); } catch (e) { }
  }
  function loadMemos() {
    try {
      var raw = localStorage.getItem(LS_MEMO);
      var arr = raw ? JSON.parse(raw) : [];
      MEMOS = Array.isArray(arr) ? arr : [];
    } catch (e) { MEMOS = []; }
  }
  function saveMemos() { try { localStorage.setItem(LS_MEMO, JSON.stringify(MEMOS.slice(-120))); } catch (e) { } }

  /* ---------------- state ---------------- */
  var state = {
    phase: 'title', day: 1, cash: 0, warnings: 0, processed: 0, quota: 7,
    timeLeft: 120, timeMax: 120, streak: 0, bestStreak: 0,
    inspect: false, sel: null, selEl: null, focus: null,
    cur: null, no: 0, shift: freshShift(), busy: false, timeUpPending: false,
    lines: [], stats: freshStats(), summary: null, citationThen: null
  };
  function freshShift() { return { base: 0, combo: 0, flag: 0, bribe: 0, processed: 0, correct: 0, wrong: 0, timeoutPenalty: false }; }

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
      var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 760; bp.Q.value = 0.35;
      var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2300;
      var g = ctx.createGain(); g.gain.value = 0.06;
      src.connect(bp); bp.connect(lp); lp.connect(g); g.connect(master); src.start();
      var lfo = ctx.createOscillator(); lfo.frequency.value = 0.11;
      var lg = ctx.createGain(); lg.gain.value = 0.018; lfo.connect(lg); lg.connect(g.gain); lfo.start();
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
      case 'paper': noise(t, 0.16, 0.16, 'bandpass', 1500, 700, 0.7); noise(t + 0.05, 0.1, 0.07, 'highpass', 2600); break;
      case 'stamp':
        tone(150, t, 0.2, 'sine', 0.75, 42); tone(76, t, 0.24, 'triangle', 0.5, 30);
        noise(t, 0.1, 0.5, 'lowpass', 520, 180); noise(t, 0.02, 0.25, 'highpass', 2500);
        break;
      case 'ding':
        noise(t, 0.03, 0.22, 'highpass', 3200);
        tone(1318.5, t + 0.05, 0.42, 'triangle', 0.22); tone(1975.5, t + 0.11, 0.5, 'triangle', 0.2); tone(1318.5, t + 0.05, 0.42, 'sine', 0.12);
        break;
      case 'buzz':
        tone(174, t, 0.3, 'sawtooth', 0.16); tone(87, t, 0.3, 'square', 0.1); noise(t, 0.3, 0.04, 'bandpass', 400);
        break;
      case 'bell':
        [0, 0.3].forEach(function (dt) {
          [784, 1175, 1568, 2093].forEach(function (f, i) { tone(f, t + dt, 1.2 - i * 0.15, 'sine', 0.16 / (i * 0.6 + 1)); });
        });
        break;
      case 'ok': tone(659, t, 0.12, 'triangle', 0.14); tone(880, t + 0.07, 0.18, 'triangle', 0.14); break;
      case 'cash': [1046, 1318, 1568].forEach(function (f, i) { tone(f, t + i * 0.05, 0.16, 'triangle', 0.11); }); break;
      case 'deny': tone(150, t, 0.09, 'square', 0.08, 110); tone(150, t + 0.11, 0.09, 'square', 0.08, 110); break;
      case 'swoosh': noise(t, 0.28, 0.16, 'bandpass', 500, 1900, 0.9); break;
      case 'tick': tone(1200, t, 0.03, 'square', 0.045); break;
      case 'whoosh': noise(t, 0.14, 0.12, 'bandpass', 1800, 600, 0.8); break;
    }
  }
  function applyMute() {
    AU.muted = !!save.soundMuted;
    if (AU.master) { try { AU.master.gain.value = AU.muted ? 0 : 0.9; } catch (e) { } }
    $('btnSound').textContent = AU.muted ? '🔇' : '🔊';
    $('btnSound').classList.toggle('off', AU.muted);
  }

  /* ============================================================
     SVG ART
     ============================================================ */
  function starPts(cx, cy, ro, ri) {
    var p = [];
    for (var i = 0; i < 10; i++) {
      var a = (-90 + i * 36) * Math.PI / 180, r = (i % 2) ? ri : ro;
      p.push((cx + r * Math.cos(a)).toFixed(1) + ',' + (cy + r * Math.sin(a)).toFixed(1));
    }
    return p.join(' ');
  }
  function sealSVG(kind) {
    kind = kind || 'valid';
    var col = kind === 'colorRed' ? '#a5282c' : kind === 'colorPurple' ? '#5f2b86' : '#1d4d94';
    var stars = kind === 'stars2' ? 2 : kind === 'stars4' ? 4 : 3;
    var center = kind === 'wrongText' ? '고려민국' : '대한민국';
    var rot = kind === 'broken' ? 15 : 0;
    var dash = kind === 'broken' ? ' stroke-dasharray="96 26"' : '';
    var xs = stars === 2 ? [34, 46] : stars === 3 ? [28, 40, 52] : [22, 34, 46, 58];
    var sp = '';
    xs.forEach(function (x) { sp += '<polygon points="' + starPts(x, 25, 4.6, 1.9) + '" fill="' + col + '" stroke="none"/>'; });
    return '<svg viewBox="0 0 80 80" aria-hidden="true"><g transform="rotate(' + rot + ' 40 40)">' +
      '<circle cx="40" cy="40" r="35" fill="none" stroke="' + col + '" stroke-width="3.2"' + dash + '/>' +
      '<circle cx="40" cy="40" r="29.2" fill="none" stroke="' + col + '" stroke-width="1.3" stroke-dasharray="2.3 2.4"/>' +
      sp +
      '<text x="40" y="48" text-anchor="middle" font-size="11.6" font-weight="900" fill="' + col + '" font-family="\'Apple SD Gothic Neo\',\'Noto Sans CJK KR\',sans-serif">' + center + '</text>' +
      '<text x="40" y="59.5" text-anchor="middle" font-size="7" font-weight="800" fill="' + col + '" letter-spacing=".6">출입국관리</text>' +
      '<path d="M23 64.5 Q40 72 57 64.5" fill="none" stroke="' + col + '" stroke-width="1.2"/>' +
      '</g></svg>';
  }

  /* ---------- face art ---------- */
  function makeFaceParams(r) {
    r = r || rnd;
    return {
      skin: pick(SKINS, r), hair: pick(HAIR_STYLES, r), hairColor: pick(HAIR_COLORS, r),
      brow: pick(BROW_SHAPES, r), eye: pick(EYE_SHAPES, r), mouth: pick(MOUTHS, r), jaw: pick(JAWS, r),
      glasses: r() < 0.30, beard: r() < 0.20, scarf: r() < 0.55, scarfColor: pick(SCARF_COLORS, r),
      jacketColor: pick(JACKET_COLORS, r), expression: pick(EXPRESSIONS, r)
    };
  }
  function mutateFace(f, kind) {
    var g = Object.assign({}, f);
    if (kind === 'glasses') g.glasses = !f.glasses;
    else if (kind === 'hair') { var others = HAIR_STYLES.filter(function (h) { return h !== f.hair; }); g.hair = pick(others); }
    else if (kind === 'hairColor') {
      var dark = ['#1b1613', '#2f2117', '#4a2f1c', '#26262b'];
      g.hairColor = dark.indexOf(f.hairColor) >= 0 ? pick(['#8d8d92', '#7b6a56', '#6a2f1e']) : pick(['#1b1613', '#26262b']);
    }
    else if (kind === 'beard') g.beard = !f.beard;
    else if (kind === 'jaw') { var js = JAWS.filter(function (j) { return j !== f.jaw; }); g.jaw = pick(js); }
    return g;
  }

  function faceInner(f) {
    var skin = f.skin, skinD = shade(skin, -0.22), skinL = shade(skin, 0.1);
    var hc = f.hairColor, hcD = shade(hc, -0.35), hcL = shade(hc, 0.4);
    var jc = f.jacketColor, jcD = shade(jc, -0.35), jcL = shade(jc, 0.14);
    var sc = f.scarfColor || '#b23a48', scD = shade(sc, -0.3), scL = shade(sc, 0.35);
    var expr = f.expression || 'calm';
    var s = '';

    /* back hair */
    if (f.hair === 'long') {
      s += '<path d="M52 62 C44 112 44 152 52 180 L78 180 C68 152 66 118 68 92 L132 92 C134 118 132 152 122 180 L148 180 C156 152 156 112 148 62 Z" fill="' + hcD + '"/>';
    } else if (f.hair === 'bob') {
      s += '<path d="M52 92 C46 44 74 16 100 16 C126 16 154 44 148 92 L150 112 C146 120 138 118 136 106 L64 106 C62 118 54 120 50 112 Z" fill="' + hcD + '"/>';
    }

    /* neck */
    s += '<rect x="83" y="112" width="34" height="54" rx="12" fill="' + skinD + '"/>';
    s += '<path d="M83 128 Q100 142 117 128 L117 118 L83 118 Z" fill="' + shade(skin, -0.3) + '" opacity=".45"/>';

    /* torso / jacket */
    s += '<path d="M4 234 C6 194 28 168 66 156 L100 176 L134 156 C172 168 194 194 196 234 Z" fill="' + jc + '" stroke="' + jcD + '" stroke-width="2.5"/>';
    s += '<path d="M79 158 L100 204 L121 158 L112 152 L100 168 L88 152 Z" fill="#d6cfbd"/>';
    s += '<path d="M72 157 L100 200 L82 214 L58 170 Z" fill="' + jcL + '" stroke="' + jcD + '" stroke-width="1.8"/>';
    s += '<path d="M128 157 L100 200 L118 214 L142 170 Z" fill="' + jcL + '" stroke="' + jcD + '" stroke-width="1.8"/>';
    s += '<line x1="100" y1="202" x2="100" y2="234" stroke="' + jcD + '" stroke-width="2.4"/>';
    s += '<path d="M22 200 Q26 214 24 232" stroke="' + jcD + '" stroke-width="2" fill="none" opacity=".6"/>';
    s += '<path d="M178 200 Q174 214 176 232" stroke="' + jcD + '" stroke-width="2" fill="none" opacity=".6"/>';

    /* scarf */
    if (f.scarf) {
      s += '<path d="M64 174 L58 222 L80 224 L82 178 Z" fill="' + sc + '" stroke="' + scD + '" stroke-width="2"/>';
      s += '<path d="M62 196 L81 198 M60 210 L80 212" stroke="' + scL + '" stroke-width="3" opacity=".7"/>';
      s += '<path d="M60 134 C74 150 126 150 140 134 C150 144 148 162 138 172 C118 184 82 184 62 172 C52 162 50 144 60 134 Z" fill="' + sc + '" stroke="' + scD + '" stroke-width="2.2"/>';
      s += '<path d="M66 154 C84 166 116 166 134 154" stroke="' + scL + '" stroke-width="3.2" fill="none" opacity=".75"/>';
    }

    /* ears */
    s += '<ellipse cx="60" cy="86" rx="7.5" ry="12.5" fill="' + skin + '" stroke="' + skinD + '" stroke-width="1.6"/>';
    s += '<ellipse cx="140" cy="86" rx="7.5" ry="12.5" fill="' + skin + '" stroke="' + skinD + '" stroke-width="1.6"/>';
    s += '<path d="M58 82 Q61 86 59 91 M142 82 Q139 86 141 91" stroke="' + skinD + '" stroke-width="1.5" fill="none"/>';

    /* head */
    var headPath = {
      soft: 'M100 28 C127 28 142 50 142 80 C142 106 123 130 100 134 C77 130 58 106 58 80 C58 50 73 28 100 28 Z',
      square: 'M100 28 C128 28 143 48 143 78 C143 102 138 120 124 130 C114 137 106 138 100 138 C94 138 86 137 76 130 C62 120 57 102 57 78 C57 48 72 28 100 28 Z',
      sharp: 'M100 28 C124 28 139 50 139 78 C139 100 126 126 100 140 C74 126 61 100 61 78 C61 50 76 28 100 28 Z'
    }[f.jaw] || 'M100 28 C127 28 142 50 142 80 C142 106 123 130 100 134 C77 130 58 106 58 80 C58 50 73 28 100 28 Z';
    s += '<path d="' + headPath + '" fill="' + skin + '" stroke="' + skinD + '" stroke-width="2.2"/>';
    s += '<path d="M70 66 C76 44 90 34 100 34" stroke="' + skinL + '" stroke-width="4" fill="none" opacity=".45" stroke-linecap="round"/>';

    /* hair front */
    var hair = '';
    switch (f.hair) {
      case 'messy':
        hair = '<path d="M56 84 C50 46 74 18 100 18 C128 18 150 46 144 84 C139 64 128 54 112 58 L104 44 L95 62 L85 44 L77 60 C69 56 63 68 56 84 Z" fill="' + hc + '" stroke="' + hcD + '" stroke-width="2"/>';
        break;
      case 'sidepart':
        hair = '<path d="M56 82 C52 42 80 16 106 18 C132 20 148 44 144 80 C138 58 120 46 104 50 C88 54 68 58 56 82 Z" fill="' + hc + '" stroke="' + hcD + '" stroke-width="2"/>' +
          '<path d="M98 20 C90 32 84 44 78 58" stroke="' + hcD + '" stroke-width="1.6" fill="none" opacity=".7"/>';
        break;
      case 'buzz':
        hair = '<path d="M62 78 C60 44 82 24 100 24 C120 24 140 44 138 78 C132 56 118 44 100 44 C82 44 68 56 62 78 Z" fill="' + hc + '" stroke="' + hcD + '" stroke-width="1.6" opacity=".94"/>';
        break;
      case 'curly':
        hair = '<g fill="' + hc + '" stroke="' + hcD + '" stroke-width="1.6">' +
          '<circle cx="72" cy="48" r="15"/><circle cx="88" cy="32" r="16"/><circle cx="110" cy="31" r="16"/><circle cx="127" cy="45" r="14"/><circle cx="138" cy="64" r="11"/><circle cx="62" cy="64" r="11"/><circle cx="100" cy="44" r="19"/></g>';
        break;
      case 'bob':
        hair = '<path d="M52 102 C46 46 74 16 100 16 C126 16 154 46 148 102 C144 84 140 66 132 58 C118 46 82 46 68 58 C60 66 56 84 52 102 Z" fill="' + hc + '" stroke="' + hcD + '" stroke-width="2"/>';
        break;
      case 'long':
        hair = '<path d="M52 98 C48 44 76 16 100 16 C124 16 152 44 148 98 C144 80 140 62 132 54 C118 42 82 42 68 54 C60 62 56 80 52 98 Z" fill="' + hc + '" stroke="' + hcD + '" stroke-width="2"/>';
        break;
      default: /* slick */
        hair = '<path d="M58 80 C56 42 80 20 100 20 C122 20 144 42 142 80 C136 62 124 52 100 50 C76 52 64 62 58 80 Z" fill="' + hc + '" stroke="' + hcD + '" stroke-width="2"/>' +
          '<path d="M76 36 C86 28 104 26 118 32" stroke="' + hcL + '" stroke-width="2.4" fill="none" opacity=".5" stroke-linecap="round"/>';
    }
    s += hair;

    /* brows */
    var tilt = { calm: 0, nervous: -4.5, sweaty: -2.5, smiling: 1 }[expr] || 0;
    if (f.brow === 'angled') tilt -= 2;
    var bw = f.brow === 'thick' ? 5 : f.brow === 'thin' ? 2.6 : 4.2;
    var browCol = shade(hc, -0.15);
    s += '<path d="M66 74 Q79 69 92 ' + (73 + tilt) + '" stroke="' + browCol + '" stroke-width="' + bw + '" stroke-linecap="round" fill="none"/>';
    s += '<path d="M134 74 Q121 69 108 ' + (73 + tilt) + '" stroke="' + browCol + '" stroke-width="' + bw + '" stroke-linecap="round" fill="none"/>';

    /* eyes */
    var eyeOpen = expr === 'nervous' ? 1 : expr === 'smiling' ? 0.92 : 1;
    function eye(cx) {
      var e = '';
      if (f.eye === 'round') {
        e += '<ellipse cx="' + cx + '" cy="86" rx="6.4" ry="' + (6 * eyeOpen).toFixed(1) + '" fill="#fff" stroke="' + shade(skin, -0.45) + '" stroke-width="1.5"/>';
        e += '<circle cx="' + cx + '" cy="86.5" r="3.4" fill="#3a2a1c"/><circle cx="' + cx + '" cy="86.5" r="1.8" fill="#120c08"/><circle cx="' + (cx - 1.2) + '" cy="85.2" r="1" fill="#fff"/>';
      } else if (f.eye === 'almond') {
        e += '<path d="M' + (cx - 9) + ' 86 Q' + cx + ' 78.5 ' + (cx + 9) + ' 86 Q' + cx + ' 93.5 ' + (cx - 9) + ' 86 Z" fill="#fff" stroke="' + shade(skin, -0.45) + '" stroke-width="1.5"/>';
        e += '<circle cx="' + cx + '" cy="86.2" r="3.2" fill="#3a2a1c"/><circle cx="' + cx + '" cy="86.2" r="1.7" fill="#120c08"/><circle cx="' + (cx - 1.1) + '" cy="85" r="1" fill="#fff"/>';
      } else {
        e += '<path d="M' + (cx - 9) + ' 86 Q' + cx + ' 81 ' + (cx + 9) + ' 86 Q' + cx + ' 90.5 ' + (cx - 9) + ' 86 Z" fill="#fff" stroke="' + shade(skin, -0.45) + '" stroke-width="1.5"/>';
        e += '<circle cx="' + cx + '" cy="86" r="2.9" fill="#3a2a1c"/><circle cx="' + cx + '" cy="86" r="1.5" fill="#120c08"/>';
      }
      return e;
    }
    s += eye(81) + eye(119);

    /* nose */
    s += '<path d="M100 90 C96 99 96 104 100 106 C103 107 106 105 107 103" stroke="' + skinD + '" stroke-width="2" fill="none" stroke-linecap="round"/>';

    /* mouth */
    var mouth = expr === 'smiling' ? 'smile' : expr === 'sweaty' ? 'frown' : expr === 'nervous' ? (f.mouth === 'open' ? 'open' : 'wavy') : f.mouth;
    switch (mouth) {
      case 'smile': s += '<path d="M88 113 Q100 125 112 113" stroke="#7a3a30" stroke-width="2.8" fill="none" stroke-linecap="round"/>'; break;
      case 'frown': s += '<path d="M89 121 Q100 111 111 121" stroke="#7a3a30" stroke-width="2.8" fill="none" stroke-linecap="round"/>'; break;
      case 'wavy': s += '<path d="M87 119 Q92 112 96 117 Q100 122 104 116 Q108 112 113 117" stroke="#7a3a30" stroke-width="2.6" fill="none" stroke-linecap="round"/>'; break;
      case 'open': s += '<ellipse cx="100" cy="118" rx="6.5" ry="4.6" fill="#5b2a22"/><ellipse cx="100" cy="119.8" rx="3.6" ry="2.1" fill="#c4553f"/>'; break;
      default: s += '<path d="M91 117 L109 117" stroke="#7a3a30" stroke-width="2.6" stroke-linecap="round"/>';
    }

    /* beard */
    if (f.beard) {
      var bc = shade(hc, -0.05);
      s += '<path d="M86 108 Q100 102 114 108 Q100 113 86 108 Z" fill="' + bc + '" opacity=".92"/>';
      s += '<path d="M74 120 C82 138 118 138 126 120 C118 131 82 131 74 120 Z" fill="' + bc + '" opacity=".62"/>';
    }

    /* glasses */
    if (f.glasses) {
      if (f.eye === 'round') {
        s += '<g stroke="#232323" stroke-width="2.8" fill="rgba(190,220,240,.14)"><circle cx="81" cy="86" r="11.5"/><circle cx="119" cy="86" r="11.5"/><line x1="92.5" y1="85" x2="107.5" y2="85"/><line x1="69.5" y1="84" x2="60" y2="81"/><line x1="130.5" y1="84" x2="140" y2="81"/></g>';
      } else {
        s += '<g stroke="#232323" stroke-width="2.8" fill="rgba(190,220,240,.14)"><rect x="67" y="76" width="28" height="20" rx="6"/><rect x="105" y="76" width="28" height="20" rx="6"/><line x1="95" y1="85" x2="105" y2="85"/><line x1="67" y1="84" x2="60" y2="81"/><line x1="133" y1="84" x2="140" y2="81"/></g>';
      }
      s += '<path d="M72 80 Q76 78 81 78" stroke="#fff" stroke-width="1.6" fill="none" opacity=".45"/>';
    }

    /* sweat */
    if (expr === 'sweaty') {
      s += '<path d="M141 60 C146 69 148 74 141 78 C134 74 136 69 141 60 Z" fill="#c4e9ff" stroke="#6aa9d0" stroke-width="1.3"/>';
      s += '<path d="M58 68 C61 74 62 77 58 80 C54 77 55 74 58 68 Z" fill="#c4e9ff" stroke="#6aa9d0" stroke-width="1.1" opacity=".85"/>';
    }
    return s;
  }
  function faceSVG(f, viewBox, cls) {
    return '<svg class="' + (cls || '') + '" viewBox="' + (viewBox || '0 0 200 232') + '" preserveAspectRatio="xMidYMax meet" aria-hidden="true">' + faceInner(f) + '</svg>';
  }
  function photoSVG(f) {
    return '<rect x="0" y="0" width="200" height="232" fill="#cdd9e2"/>' +
      '<rect x="0" y="150" width="200" height="90" fill="#b9c7d2"/>' +
      faceInner(f) +
      '<rect x="0" y="0" width="200" height="232" fill="none" stroke="rgba(30,50,70,.35)" stroke-width="2"/>';
  }

  /* ---------- signature scribble ---------- */
  function sigSVG(name) {
    var h = 2166136261 >>> 0;
    for (var i = 0; i < name.length; i++) { h ^= name.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    var r = mulberry32(h);
    var x = 6, d = 'M' + x + ' ' + (15 + r() * 5).toFixed(1);
    for (var k = 0; k < 5; k++) {
      var cx1 = x + 6 + r() * 6, cy1 = 2 + r() * 18, cx2 = x + 14 + r() * 6, cy2 = 4 + r() * 20;
      x = Math.min(108, x + 14 + r() * 8);
      d += ' C' + cx1.toFixed(1) + ' ' + cy1.toFixed(1) + ' ' + cx2.toFixed(1) + ' ' + cy2.toFixed(1) + ' ' + x.toFixed(1) + ' ' + (12 + r() * 8).toFixed(1);
    }
    return '<path d="' + d + '" fill="none" stroke="#22387a" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="M' + (4 + r() * 4).toFixed(1) + ' 23 Q' + (x * 0.5).toFixed(1) + ' 20 ' + (x + 4).toFixed(1) + ' 22" fill="none" stroke="#22387a" stroke-width="1.6" stroke-linecap="round" opacity=".85"/>';
  }

  /* ============================================================
     TRAVELER GENERATION
     ============================================================ */
  function dateStr(y, m, d) { return y + '.' + pad2(m) + '.' + pad2(d); }
  function typoName(name, r) {
    r = r || rnd;
    var arr = name.split('');
    var i = 1 + Math.floor(r() * (arr.length - 1));
    var c, guard = 0;
    do { c = pick(SYL_BANK, r); guard++; } while (c === arr[i] && guard < 30);
    arr[i] = c;
    return arr.join('');
  }
  function typoNum(num, r) {
    r = r || rnd;
    var arr = num.split('');
    var i = 1 + Math.floor(r() * (arr.length - 1));
    if (r() < 0.25 && i >= 1) {
      var idx = 1 + Math.floor(r() * (arr.length - 1));
      var d0 = arr[idx], nd; do { nd = String(Math.floor(r() * 10)); } while (nd === d0);
      arr[idx] = nd;
    } else {
      var d1 = arr[i], nd1; do { nd1 = String(Math.floor(r() * 10)); } while (nd1 === d1);
      arr[i] = nd1;
    }
    return arr.join('');
  }

  function makeTraveler(day, no, plan, force) {
    var cfg = dayCfg(day), rules = cfg.rules;
    var defects = [];
    var hasPlan = plan && Array.isArray(plan.defects);
    if (hasPlan) {
      defects = plan.defects.filter(function (t) { return rules.indexOf(t) >= 0; });
    } else if (!force && state.processed === 0 && no === 1) {
      defects = []; /* first customer of each shift is always clean */
    } else {
      var pGuilty = Math.min(0.72, 0.5 + 0.03 * day);
      if (rng() < pGuilty) {
        var n = (day >= 3 && rng() < cfg.dualChance) ? 2 : 1;
        var pool = shuffle(rules.slice());
        defects = pool.slice(0, n);
        if (defects.length === 2 && defects.indexOf('purpose') >= 0 && defects.indexOf('stay') >= 0) defects = [defects[0]];
      }
    }
    var defSet = new Set(defects);

    /* bribe */
    var bribe = false;
    if (plan && plan.bribe !== undefined) bribe = !!plan.bribe;
    else if (day >= 3 && !force && !(no === 1 && state.processed <= 1)) {
      bribe = rng() < cfg.bribeChance;
      if (bribe && defSet.size === 0 && rng() < 0.65) {
        var bt = pick(shuffle(rules.slice()));
        defects = [bt]; defSet.add(bt);
      }
    }

    /* fields */
    var pName = pick(NAMES);
    var qName = defSet.has('name') ? typoName(pName) : pName;

    var spPurpose = pick(PURPOSES);
    var qPurpose = spPurpose;
    if (defSet.has('purpose')) {
      var others = PURPOSES.filter(function (p) { return p !== spPurpose; });
      qPurpose = pick(others);
    }
    var speech = PURPOSE_SPEECH[spPurpose];
    var lim = stayLimit(qPurpose);
    var stayDays = 2 + Math.floor(rng() * (lim - 1));
    if (defSet.has('stay')) stayDays = lim + 1 + Math.floor(rng() * 22);

    var nat = defSet.has('banned') ? pick(BANNED) : pick(SAFE_NATS);
    var pCity = pick(CITIES);
    var qCity = pCity;
    if (defSet.has('city')) { var cs = CITIES.filter(function (c) { return c !== pCity; }); qCity = pick(cs); }

    var num = pick(NUM_LETTERS) + String(1000000 + Math.floor(rng() * 8999999));
    var qNum = defSet.has('num') ? typoNum(num) : num;

    var birth = dateStr(1972 + Math.floor(rng() * 35), 1 + Math.floor(rng() * 12), 1 + Math.floor(rng() * 28));
    var issue = dateStr(2016 + Math.floor(rng() * 10), 1 + Math.floor(rng() * 12), 1 + Math.floor(rng() * 28));
    var expiry = defSet.has('expiry') ? pick(EXPIRED_DATES) : addDaysYmd(TODAY, VALID_EXPIRY_MIN + Math.floor(rng() * VALID_EXPIRY_SPAN));

    var sealKind = defSet.has('seal') ? pick(FORGED_SEALS) : 'valid';

    var face = makeFaceParams();
    if (plan && plan.expression) face.expression = plan.expression;
    if (bribe && !force) face.expression = 'nervous';
    var photoFace = face, faceMismatch = null;
    if (defSet.has('face')) {
      faceMismatch = (plan && plan.mismatch) || pick(MISMATCH_KINDS);
      if (MISMATCH_KINDS.indexOf(faceMismatch) < 0) faceMismatch = 'glasses';
      photoFace = mutateFace(face, faceMismatch);
    }

    var defObjs = defects.map(function (t) {
      var detail = '';
      if (t === 'expiry') detail = '여권 만료일 초과 (만료 ' + expiry + ')';
      else if (t === 'name') detail = '이름 불일치 (' + pName + ' ≠ ' + qName + ')';
      else if (t === 'face') detail = '얼굴 불일치 (여권 사진과 다른 인상)';
      else if (t === 'seal') detail = '위조 도장 (' + SEAL_DESC[sealKind] + ')';
      else if (t === 'num') detail = '여권번호 불일치 (' + num + ' ≠ ' + qNum + ')';
      else if (t === 'city') detail = '발급 도시 불일치 (' + pCity + ' ≠ ' + qCity + ')';
      else if (t === 'banned') detail = '금지 국가 국적 (' + nat + ')';
      else if (t === 'stay') detail = '체류 기간 초과 (' + stayDays + '일 > ' + qPurpose + ' 최대 ' + lim + '일)';
      else if (t === 'purpose') detail = '방문 목적 불일치 (말: ' + spPurpose + ' ≠ 신청서: ' + qPurpose + ')';
      return { type: t, label: DEFECT_LABEL[t], detail: detail };
    });

    return {
      no: no, name: pName, nat: nat, city: pCity, num: num, birth: birth, issue: issue, expiry: expiry,
      pName: pName, qName: qName, qCity: qCity, qNum: qNum,
      spPurpose: spPurpose, qPurpose: qPurpose, speech: speech, stayDays: stayDays, stayLimit: lim,
      sealKind: sealKind, face: face, photoFace: photoFace, faceMismatch: faceMismatch,
      defects: defObjs, bribe: bribe, bribeResolved: false, bribed: false, decided: null, flags: new Set()
    };
  }

  /* ============================================================
     RENDER
     ============================================================ */
  var stage, linesSvg;

  function renderTraveler(cur) {
    var tr = $('traveler');
    tr.innerHTML = faceSVG(cur.face, '0 0 200 232', 'travSvg');
    tr.classList.remove('enter'); void tr.offsetWidth; tr.classList.add('enter');
    var b = $('speech');
    $('speechTxt').textContent = cur.speech;
    b.className = 'bubble fi fiA mood-' + (cur.face.expression || 'calm');
    b.classList.remove('enter'); void b.offsetWidth; b.classList.add('enter');

    $('photoSvg').innerHTML = photoSVG(cur.photoFace);
    $('vPNat').textContent = cur.nat;
    $('vPName').textContent = cur.pName;
    $('vPBirth').textContent = cur.birth;
    $('vPCity').textContent = cur.city;
    $('vPNum').textContent = cur.num;
    $('vPIssue').textContent = cur.issue;
    $('vPExpiry').textContent = cur.expiry;
    $('ppSealWrap').innerHTML = sealSVG(cur.sealKind);
    var m1 = ('P<WLD ' + cur.pName + '<<<<<<<<<<<<<<<<<<<<').slice(0, 30);
    var m2 = (cur.num + '<WLD' + cur.birth.replace(/\./g, '') + 'M' + cur.expiry.replace(/\./g, '') + '<<<<<<').slice(0, 30);
    $('vMRZ').innerHTML = escapeHtml(m1) + '<br>' + escapeHtml(m2);

    $('vQName').textContent = cur.qName;
    $('vQNum').textContent = cur.qNum;
    $('vQCity').textContent = cur.qCity;
    $('vQPurpose').textContent = cur.qPurpose;
    $('vQQuote').textContent = '(' + cur.speech + ')';
    $('vQStay').textContent = cur.stayDays + '일';
    $('sigSvg').innerHTML = sigSVG(cur.qName);

    document.querySelectorAll('.fi').forEach(function (el) { el.classList.remove('sel1', 'flagged'); });
    clearBadges();
    linesSvg.innerHTML = '';
    state.lines = [];
    state.sel = null; state.selEl = null;
    applyDayRules();
  }

  function applyDayRules() {
    var cfg = dayCfg(state.day);
    activeRules = new Set(cfg.rules);
    activeFields = new Set();
    activeRules.forEach(function (t) { PAIRS[t].forEach(function (f) { activeFields.add(f); }); });
    document.querySelectorAll('.fi').forEach(function (el) {
      el.classList.toggle('fiA', activeFields.has(el.dataset.field));
    });
    $('fBanRef').style.display = cfg.rules.indexOf('banned') >= 0 ? '' : 'none';
    $('noteDate').textContent = TODAY;
    $('noteBan').textContent = BANNED.join('·');
    $('noteSeal').innerHTML = sealSVG('valid');
    /* 아직 적용되지 않은 도장(DAY 2~)·체류(DAY 3~) 규칙은 흐리게 + 적용 DAY 표시 */
    var sealSoon = state.day < 2, staySoon = state.day < 3;
    $('fSealRef').classList.toggle('ruleSoon', sealSoon);
    $('fRuleStay').classList.toggle('ruleSoon', staySoon);
    $('sealHint').textContent = sealSoon ? 'DAY 2~ 적용 · 눌러서 확대' : '이 모양이 정본 · 눌러서 확대';
    $('sealHint').classList.toggle('soon', sealSoon);
    $('staySoon').classList.toggle('hidden', !staySoon);
  }

  function updateHUD() {
    $('hudDay').textContent = state.day;
    $('hudQuota').textContent = state.processed + '/' + state.quota;
    $('hudCash').textContent = fmtW(state.cash);
    $('hudWarn').textContent = state.warnings + '/3';
    var dots = document.querySelectorAll('#chipWarn .dots i');
    dots.forEach(function (d, i) { d.classList.toggle('on', i < state.warnings); });
    var cc = $('comboChip');
    if (state.streak >= 2 && state.phase === 'playing') {
      cc.classList.remove('hidden');
      $('comboN').textContent = state.streak;
    } else cc.classList.add('hidden');
    updateTimerUI();
  }
  function updateTimerUI() {
    var t = Math.max(0, state.timeLeft);
    $('hudTime').textContent = fmtTime(t);
    $('chipTime').classList.toggle('low', t <= 15 && state.phase === 'playing');
  }
  function addCash(n, pop) {
    state.cash += n;
    updateHUD();
    if (pop) {
      var c = $('chipCash'); c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop');
    }
    writeSave();
  }

  /* ---------- toast / floats / verdict ---------- */
  var toastTimer = 0;
  function toast(msg, cls) {
    var t = $('toast');
    t.textContent = msg;
    t.className = 'show' + (cls ? ' ' + cls : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.className = ''; }, 1700);
  }
  function floatAt(text, x, y, cls) {
    var d = document.createElement('div');
    d.className = 'floatTxt' + (cls ? ' ' + cls : '');
    d.textContent = text;
    d.style.left = x + 'px'; d.style.top = y + 'px';
    $('floats').appendChild(d);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 1250);
  }
  /* 플로팅 문구 안전 위치(무대 좌표) — 창문 오른쪽 아래(말풍선·서류 글자·토스트와 겹치지 않음) */
  var FX = 290, FY = 240;
  var verdictTimer = 0;
  function showVerdict(ok, title, sub) {
    var v = $('verdict');
    v.className = '';
    void v.offsetWidth;
    v.innerHTML = escapeHtml(title) + (sub ? '<small>' + escapeHtml(sub) + '</small>' : '');
    v.className = 'show ' + (ok ? 'ok' : 'no');
    clearTimeout(verdictTimer);
    verdictTimer = setTimeout(function () { v.className = ''; }, ok ? 1050 : 600);
  }

  /* ---------- inspect mode & pairing ---------- */
  function addBadge(el) {
    for (var i = 0; i < el.children.length; i++) { if (el.children[i].classList && el.children[i].classList.contains('flagBadge')) return; }
    var b = document.createElement('span'); b.className = 'flagBadge'; b.textContent = '불일치'; el.appendChild(b);
  }
  function clearBadges() { document.querySelectorAll('.flagBadge').forEach(function (b) { if (b.parentNode) b.parentNode.removeChild(b); }); }
  function setInspect(on) {
    state.inspect = !!on && state.phase === 'playing';
    stage.classList.toggle('inspect-on', state.inspect);
    $('btnInspect').classList.toggle('on', state.inspect);
    if (!state.inspect) clearSel();
    if (state.inspect && state.focus) setFocus(null);
  }
  function clearSel() {
    if (state.selEl) state.selEl.classList.remove('sel1');
    state.sel = null; state.selEl = null;
  }
  function drawConnector(elA, elB) {
    var ra = elA.getBoundingClientRect(), rb = elB.getBoundingClientRect();
    var ax = ra.left + ra.width / 2, ay = ra.top + ra.height / 2;
    var bx = rb.left + rb.width / 2, by = rb.top + rb.height / 2;
    var len = Math.hypot(bx - ax, by - ay);
    var NS = 'http://www.w3.org/2000/svg';
    var g = document.createElementNS(NS, 'g');
    g.setAttribute('class', 'lgroup');
    var lg = document.createElementNS(NS, 'line');
    lg.setAttribute('x1', ax); lg.setAttribute('y1', ay); lg.setAttribute('x2', bx); lg.setAttribute('y2', by); lg.setAttribute('class', 'lg');
    var lc = document.createElementNS(NS, 'line');
    lc.setAttribute('x1', ax); lc.setAttribute('y1', ay); lc.setAttribute('x2', bx); lc.setAttribute('y2', by); lc.setAttribute('class', 'lc');
    lc.style.setProperty('--len', len.toFixed(1));
    var c1 = document.createElementNS(NS, 'circle'); c1.setAttribute('cx', ax); c1.setAttribute('cy', ay); c1.setAttribute('r', 5); c1.setAttribute('class', 'lp');
    var c2 = document.createElementNS(NS, 'circle'); c2.setAttribute('cx', bx); c2.setAttribute('cy', by); c2.setAttribute('r', 5); c2.setAttribute('class', 'lp');
    g.appendChild(lg); g.appendChild(lc); g.appendChild(c1); g.appendChild(c2);
    linesSvg.appendChild(g);
  }
  function redrawLines() {
    linesSvg.innerHTML = '';
    state.lines.forEach(function (pair) {
      var ea = document.querySelector('.fi[data-field="' + pair[0] + '"]');
      var eb = document.querySelector('.fi[data-field="' + pair[1] + '"]');
      if (ea && eb) drawConnector(ea, eb);
    });
  }
  function pairTypeOf(a, b) {
    return PAIR_MAP[[a, b].sort().join('|')] || null;
  }
  function onFieldTap(field, el) {
    if (!state.inspect || state.phase !== 'playing' || !state.cur || state.cur.decided || state.busy) return;
    if (!activeFields.has(field)) return;
    if (el.classList.contains('flagged')) { toast('이미 불일치를 찾은 항목이에요', 'amber'); return; }
    if (!state.sel) {
      state.sel = field; state.selEl = el; el.classList.add('sel1');
      sfx('click');
      return;
    }
    if (state.sel === field) { clearSel(); sfx('click'); return; }
    var a = state.sel, b = field, elA = state.selEl;
    clearSel();
    var type = pairTypeOf(a, b);
    if (!type) {
      toast('이 두 항목은 비교 대상이 아니에요', 'bad');
      sfx('deny');
      return;
    }
    var has = state.cur.defects.some(function (d) { return d.type === type; });
    if (has) {
      state.cur.flags.add(type);
      elA.classList.add('flagged'); el.classList.add('flagged');
      addBadge(elA); addBadge(el);
      state.lines.push([a, b]);
      drawConnector(elA, el);
      state.shift.flag += 3000;
      state.stats.flagged++;
      state.stats.flagBonus += 3000;
      addCash(3000, true);
      floatAt('불일치 발견! +₩3,000', FX, FY - (state.cur.flags.size - 1) * 20, 'flag');
      toast('🔍 ' + DEFECT_LABEL[type] + ' 발견! +₩3,000', 'amber');
      sfx('ding');
    } else {
      /* 일치하는 쌍을 지적한 경우: 무제한 훑기 방지용 소액 페널티(시간 -2초) */
      state.timeLeft = Math.max(0.5, state.timeLeft - 2);
      updateTimerUI();
      el.classList.add('shakeX');
      setTimeout(function () { el.classList.remove('shakeX'); }, 320);
      floatAt('-2초', FX, FY + 30, 'bad');
      toast('일치함 — 문제없는 항목 (-2초)', 'bad');
      sfx('deny');
      writeSave();
    }
  }

  /* ---------- paper focus ---------- */
  function setFocus(which) {
    state.focus = (state.focus === which) ? null : which;
    $('passport').classList.toggle('focus', state.focus === 'passport');
    $('permit').classList.toggle('focus', state.focus === 'permit');
    $('focusBack').classList.toggle('hidden', !state.focus);
    if (state.focus) {
      sfx('whoosh');
      toast(state.focus === 'passport' ? '여권 크게 보기 — 다시 탭하면 닫기' : '신청서 크게 보기 — 다시 탭하면 닫기');
    }
    setTimeout(redrawLines, 230);
  }

  /* ============================================================
     FLOW
     ============================================================ */
  function resetProgress() {
    var keep = { highDay: save.highDay, highCash: save.highCash, soundMuted: save.soundMuted };
    save = Object.assign(freshSave(), keep);
    state.day = 1; state.cash = 0; state.warnings = 0; state.processed = 0; state.streak = 0; state.bestStreak = 0;
    state.summary = null; state.shift = freshShift(); state.timeUpPending = false; state.citationPending = false; state.citationThen = null;
    state.stats = save.stats;
    state.cur = null; state.no = 0; state.focus = null;
    $('passport').classList.remove('focus'); $('permit').classList.remove('focus'); $('focusBack').classList.add('hidden');
    writeSave(); updateHUD();
  }

  /* 2회 탭 확인 버튼 (실수로 초기화·이탈하는 것 방지) */
  function armConfirm(btn, confirmText, onConfirm) {
    if (btn.dataset.armed === '1') {
      clearTimeout(btn._armT);
      btn.dataset.armed = '';
      btn.classList.remove('armed');
      if (btn.dataset.label) btn.textContent = btn.dataset.label;
      onConfirm();
      return;
    }
    btn.dataset.label = btn.textContent;
    btn.dataset.armed = '1';
    btn.classList.add('armed');
    btn.textContent = confirmText;
    clearTimeout(btn._armT);
    btn._armT = setTimeout(function () {
      if (btn.dataset.armed !== '1') return;
      btn.dataset.armed = '';
      btn.classList.remove('armed');
      if (btn.dataset.label) btn.textContent = btn.dataset.label;
    }, 2800);
  }
  function disarmConfirm(btn) {
    if (btn.dataset.armed === '1') {
      clearTimeout(btn._armT);
      btn.dataset.armed = '';
      btn.classList.remove('armed');
      if (btn.dataset.label) btn.textContent = btn.dataset.label;
    }
  }

  function updateTitleUI() {
    var progressed = save.day > 1 || save.cash > 0 || save.warnings > 0 || save.stats.processed > 0 || save.phase === 'shift';
    $('btnStart').textContent = progressed ? ('▶ 이어하기 (DAY ' + save.day + ' · ' + fmtW(save.cash) + ')') : '▶ 검문관 출근 (DAY 1)';
    $('btnNewGame').classList.toggle('hidden', !progressed);
    disarmConfirm($('btnNewGame'));
    $('btnNewGame').textContent = '처음부터 다시 시작';
    $('titleBestDay').textContent = '최고 기록 DAY ' + save.highDay;
    $('titleBestCash').textContent = '최고 누적 급여 ' + fmtW(save.highCash);
  }

  function beginDay(day) {
    state.day = day;
    var cfg = dayCfg(day);
    state.quota = cfg.quota; state.timeMax = cfg.time; state.timeLeft = cfg.time;
    state.processed = 0; state.shift = freshShift(); state.streak = 0; state.bestStreak = 0; state.busy = false; state.timeUpPending = false;
    state.summary = null; state.citationPending = false; state.citationThen = null;
    state.phase = 'intro'; state.focus = null;
    $('passport').classList.remove('focus'); $('permit').classList.remove('focus'); $('focusBack').classList.add('hidden');
    $('summaryModal').classList.add('hidden');
    setInspect(false);
    applyDayRules(); updateHUD();
    $('diDay').textContent = 'DAY ' + day;
    $('diName').textContent = dayName(day);
    $('diQuota').textContent = cfg.quota + '명';
    $('diTime').textContent = cfg.time + '초';
    $('diRent').textContent = fmtW(cfg.rent);
    renderDayIntroRules(day);
    $('dayIntro').classList.remove('hidden');
    writeSave();
    sfx('click');
  }

  function updateDayRulesHint() {
    var list = $('diRules'), fade = $('diRulesFade');
    if (!list || !fade) return;
    var overflow = list.scrollHeight > list.clientHeight + 2;
    var atBottom = list.scrollTop + list.clientHeight >= list.scrollHeight - 4;
    fade.classList.toggle('hidden', !(overflow && !atBottom));
  }

  function renderDayIntroRules(day) {
    var box = $('diRules'); box.innerHTML = ''; box.scrollTop = 0;
    var cfg = dayCfg(day), prev = day > 1 ? dayCfg(day - 1).rules : [];
    var list = day === 1 ? cfg.rules.slice() : cfg.rules.filter(function (t) { return prev.indexOf(t) < 0; });
    $('diRuleHead').textContent = day === 1 ? '오늘의 심사 규칙' : (list.length ? '새로 추가된 규칙' : '오늘의 심사 규칙');
    if (!list.length) {
      var d0 = document.createElement('div'); d0.className = 'rbRule';
      d0.innerHTML = '<span class="ri">🔥</span><div><b>추가 규칙 없음 — 난이도 상승</b><span>모든 규칙이 유지됩니다. 손님·시간·생활비 압박이 더 강해졌습니다.</span></div>';
      box.appendChild(d0);
      list = cfg.rules.slice();
    }
    list.forEach(function (t) {
      var R = RULES[t];
      var d = document.createElement('div'); d.className = 'rbRule' + (day > 1 && cfg.rules.indexOf(t) >= 0 && prev.indexOf(t) < 0 ? ' new' : '');
      d.innerHTML = '<span class="ri">' + R.icon + '</span><div><b>' + escapeHtml(R.name) + (day > 1 && prev.indexOf(t) < 0 ? '<span class="rbTag">NEW</span>' : '') + '</b><span>' + escapeHtml(R.desc) + '</span></div>';
      box.appendChild(d);
    });
    if (day >= 3) {
      var d2 = document.createElement('div'); d2.className = 'rbRule' + (day === 3 ? ' new' : '');
      d2.innerHTML = '<span class="ri">💰</span><div><b>뇌물 유혹 주의' + (day === 3 ? '<span class="rbTag">NEW</span>' : '') + '</b><span>손님이 봉투를 내밀면 거절하세요. 받고 결격자를 통과시키면 경고 +1 · 벌금 ₩15,000.</span></div>';
      box.appendChild(d2);
    }
    /* DAY 2·3: 기존 규칙이 계속 적용된다는 안내 한 줄 */
    var kn = $('diKeepNote');
    if (day >= 2) {
      kn.innerHTML = '📌 <b>기존 규칙이 계속 적용됩니다</b>' + (day === 2 || day === 3 ? ' (DAY ' + (day - 1) + '까지의 심사 규칙)' : '');
      kn.classList.remove('hidden');
    } else {
      kn.innerHTML = '';
      kn.classList.add('hidden');
    }
    /* 스크롤 힌트 갱신(레이아웃 후) */
    updateDayRulesHint();
    requestAnimationFrame(updateDayRulesHint);
    setTimeout(updateDayRulesHint, 60);
  }

  function startShift() {
    $('dayIntro').classList.add('hidden');
    state.phase = 'playing';
    state.timeLeft = state.timeMax; state.timeUpPending = false; state.no = 0; state.busy = false;
    state.shift = freshShift(); state.processed = 0; state.streak = 0; state.bestStreak = 0;
    state.summary = null; state.citationPending = false; state.citationThen = null;
    setInspect(false); setFocus(null);
    updateHUD();
    nextTraveler();
  }

  /* 저장된 진행 상태(shift) 시각 복원 — 새로고침 후 이어하기 시 급여 중복 적립 없이 그 지점부터 계속 */
  function restoreFlagVisuals(cur) {
    if (!cur || !cur.flags || !cur.flags.size) return;
    cur.flags.forEach(function (type) {
      var pair = PAIRS[type]; if (!pair) return;
      var ea = document.querySelector('.fi[data-field="' + pair[0] + '"]');
      var eb = document.querySelector('.fi[data-field="' + pair[1] + '"]');
      if (ea) { ea.classList.add('flagged'); addBadge(ea); }
      if (eb) { eb.classList.add('flagged'); addBadge(eb); }
      state.lines.push(pair.slice());
    });
    redrawLines();
  }
  function resumeShift() {
    var sh = save.shift;
    if (!sh || !sh.day) return false;
    var cfg = dayCfg(sh.day);
    state.day = sh.day; state.quota = sh.quota || cfg.quota; state.timeMax = sh.timeMax || cfg.time;
    state.timeLeft = Math.max(0.5, (Number(sh.timeLeft) || cfg.time));
    state.processed = sh.processed || 0; state.streak = sh.streak || 0; state.bestStreak = sh.bestStreak || 0; state.no = sh.no || 0;
    state.shift = Object.assign(freshShift(), sh.shift || {});
    state.phase = 'playing'; state.busy = false; state.timeUpPending = false;
    state.citationPending = false; state.citationThen = null; state.focus = null; state.summary = null;
    $('passport').classList.remove('focus'); $('permit').classList.remove('focus'); $('focusBack').classList.add('hidden');
    $('summaryModal').classList.add('hidden');
    setInspect(false);
    clearTimeout(state.bribeTimer);
    state.cur = reviveCur(sh.cur);
    state.sel = null; state.selEl = null; state.lines = [];
    if (state.cur) {
      renderTraveler(state.cur);
      if (state.cur.decided && state.cur.resolved) {
        /* 판정 계산이 끝난 상태에서 새로고침됐으면 결과만 정리하고 다음으로 */
        state.busy = true;
        updateHUD();
        writeSave();
        advanceAfterDecision();
        return true;
      }
      state.cur.decided = null; state.cur.resolved = false;
      restoreFlagVisuals(state.cur);
      if (state.cur.bribe && !state.cur.bribeResolved) {
        var c = state.cur;
        state.bribeTimer = setTimeout(function () {
          if (state.cur === c && state.phase === 'playing' && !c.decided && !c.bribeResolved) openBribe();
        }, 700);
      }
    } else {
      nextTraveler();
    }
    updateHUD();
    writeSave();
    return true;
  }

  function nextTraveler() {
    if (state.phase !== 'playing') return;
    state.no++;
    var plan = forcePlan; forcePlan = null;
    var cur = makeTraveler(state.day, state.no, plan, false);
    state.cur = cur;
    state.pendingBribe = null;
    state.sel = null; state.selEl = null; state.lines = [];
    linesSvg.innerHTML = '';
    renderTraveler(cur);
    updateHUD();
    sfx('paper');
    writeSave();
    if (cur.bribe) {
      var c = cur;
      clearTimeout(state.bribeTimer);
      state.bribeTimer = setTimeout(function () {
        if (state.cur === c && state.phase === 'playing' && !c.decided && !c.bribeResolved) openBribe();
      }, 950);
    }
  }

  function openBribe() {
    var cur = state.cur;
    if (!cur || cur.decided || cur.bribeResolved) return;
    if (anyModalOpen()) { state.pendingBribe = cur; return; }
    state.pendingBribe = null;
    sfx('swoosh');
    $('bribeModal').classList.remove('hidden');
  }
  function acceptBribe() {
    $('bribeModal').classList.add('hidden');
    var cur = state.cur; if (!cur || cur.decided) return;
    cur.bribeResolved = true; cur.bribed = true;
    state.shift.bribe += 15000; state.stats.bribes++;
    addCash(15000, true);
    floatAt('뒷돈 +₩15,000', FX, FY, '');
    sfx('cash');
    writeSave();
    setTimeout(function () { doStamp('허가', true); }, 260);
  }
  function rejectBribe() {
    $('bribeModal').classList.add('hidden');
    var cur = state.cur; if (!cur) return;
    cur.bribeResolved = true;
    toast('정직한 심사 — 규정대로 판정하세요!', 'good');
    sfx('click');
    writeSave();
  }

  function shakeStage() {
    var st = $('stage');
    st.classList.remove('shakeSM'); void st.offsetWidth; st.classList.add('shakeSM');
    setTimeout(function () { st.classList.remove('shakeSM'); }, 300);
  }

  function doStamp(kind, fromBribe) {
    if (state.phase !== 'playing' || !state.cur || state.cur.decided || state.busy) return;
    if (!fromBribe && anyModalOpen()) return;
    if (fromBribe && !$('bribeModal').classList.contains('hidden')) { $('bribeModal').classList.add('hidden'); }
    state.busy = true;
    var cur = state.cur;
    cur.decided = kind; cur.resolved = false;
    if (state.inspect) setInspect(false);
    clearSel();
    var sm = $('stampMark');
    sm.className = '';
    sm.classList.add(kind === '허가' ? 'allow' : 'reject');
    sm.querySelector('span').textContent = kind;
    void sm.offsetWidth;
    sm.classList.add('slam');
    sfx('stamp');
    shakeStage();
    vibrate(22);
    writeSave();
    setTimeout(function () { sm.className = 'hidden'; }, 700);
    setTimeout(function () { resolveDecision(); }, 560);
  }

  function resolveDecision() {
    var cur = state.cur; if (!cur || cur.resolved) return;
    var kind = cur.decided, sh = state.shift, has = cur.defects.length > 0;
    var correct = (kind === '허가' && !has) || (kind === '거부' && has);
    cur.resolved = true;
    state.processed++; sh.processed++; state.stats.processed++;
    if (correct) {
      var gain = 5000, comboB = 0;
      if (!cur.bribed) {
        state.streak++;
        state.bestStreak = Math.max(state.bestStreak, state.streak);
        comboB = state.streak >= 7 ? 3000 : state.streak >= 5 ? 2000 : state.streak >= 3 ? 1000 : 0;
      }
      gain += comboB;
      sh.base += 5000; sh.combo += comboB; sh.correct++;
      state.stats.correct++;
      if (comboB) state.stats.comboBonus += comboB;
      state.cash += gain;
      updateHUD();
      var cc = $('chipCash'); cc.classList.remove('pop'); void cc.offsetWidth; cc.classList.add('pop');
      floatAt('+₩' + fmtN(gain), FX, FY, '');
      if (cur.flags.size) floatAt('지적 보너스 적립 ₩' + fmtN(cur.flags.size * 3000), FX, FY - 28, 'flag');
      var reasons = cur.defects.map(function (d) { return d.label; }).join(' · ');
      var sub = '';
      if (kind === '거부') sub = '사유: ' + reasons;
      else sub = cur.bribed ? '뒷돈 수수 — 결격 사유 없음' : '결격 사유 없음';
      if (comboB) sub += ' · 콤보 +₩' + fmtN(comboB);
      showVerdict(true, (kind === '허가' ? '✓ 허가 승인' : '✓ 거부 정확'), sub);
      sfx('ok');
      writeSave();
      afterVerdict(950);
    } else {
      state.warnings++; state.stats.wrong++; state.streak = 0; sh.wrong++;
      var body, title = '오판정!';
      if (cur.bribed && has) {
        state.cash -= 15000; sh.bribe -= 15000;
        title = '뇌물 수수 적발!';
        body = '<b>뇌물을 받고 결격자</b>(' + cur.defects.map(function (d) { return escapeHtml(d.label); }).join(' · ') + ')를 통과시켰습니다.<br>벌금 <b>₩15,000</b> 몰수 · 경고 +1';
      } else if (kind === '허가') {
        body = '결격자를 통과시켰습니다.<br><b>미발견: ' + cur.defects.map(function (d) { return escapeHtml(d.label); }).join(' · ') + '</b>';
      } else {
        body = '<b>결격 사유가 없는 손님</b>을 거부했습니다.<br>손님: “' + escapeHtml(cur.speech) + '”';
      }
      updateHUD();
      showCitation(title, body, { then: 'verdict' });
      writeSave();
    }
  }

  function showCitation(title, body, opts) {
    opts = opts || {};
    $('citWarn').textContent = opts.warn || ('경고 ' + state.warnings + '/3');
    $('citTitle').textContent = title;
    $('citBody').innerHTML = body;
    $('citTime').textContent = TODAY;
    $('citationModal').classList.remove('hidden');
    sfx(opts.sfx || 'buzz');
    vibrate([30, 40, 30]);
    state.citationPending = true;
    state.citationThen = opts.then || 'verdict';
  }
  var citTimer = 0;
  function closeCitation(skip) {
    if (!state.citationPending) return;
    state.citationPending = false;
    clearTimeout(citTimer);
    $('citationModal').classList.add('hidden');
    var then = state.citationThen; state.citationThen = null;
    if (then === 'over') { gameOver(); return; }
    if (then === 'timeout') { finishTimeout(); return; }
    if (!skip) afterVerdict(90);
  }
  function afterVerdict(delay) {
    var run = function () { state.busy = false; advanceAfterDecision(); };
    if (delay > 0) setTimeout(run, delay); else run();
  }
  function advanceAfterDecision() {
    state.busy = false;
    updateHUD();
    if (state.warnings >= 3) { gameOver(); return; }
    if (state.processed >= state.quota) { endShift('quota'); return; }
    if (state.timeLeft <= 0 || state.timeUpPending) { applyTimeoutAndEnd(); return; }
    nextTraveler();
  }
  function finishTimeout() {
    if (state.warnings >= 3) { gameOver(); return; }
    endShift('time');
  }
  /* 목표 인원 미달로 시간이 끝나면 경고 +1 — 방치로 무한 통과 방지 */
  function applyTimeoutAndEnd() {
    if (state.phase !== 'playing') return;
    var cfg = dayCfg(state.day);
    if (state.processed >= cfg.quota) { endShift('quota'); return; }
    state.busy = false;
    state.timeUpPending = true;
    setInspect(false); setFocus(null);
    clearTimeout(state.bribeTimer);
    $('bribeModal').classList.add('hidden');
    if (!state.shift.timeoutPenalty) {
      state.shift.timeoutPenalty = true;
      state.warnings = Math.min(3, state.warnings + 1);
      state.stats.timeouts = (state.stats.timeouts || 0) + 1;
    }
    updateHUD();
    if (state.warnings >= 3) {
      state.phase = 'citing';
      writeSave();
      showCitation('⏱ 시간 초과 — 해고', '목표 <b>' + cfg.quota + '명</b> 중 <b>' + state.processed + '명</b>만 심사했습니다.<br>목표 인원 미달로 <b>경고 +1</b> — 경고 3/3 누적.', { warn: '경고 3/3', then: 'over' });
      writeSave();
      return;
    }
    endShift('time');
  }

  function endShift(reason) {
    if (state.phase !== 'playing') return;
    state.phase = 'summary';
    state.busy = false;
    state.pendingBribe = null;
    state.citationPending = false; state.citationThen = null;
    setInspect(false); setFocus(null);
    clearTimeout(state.bribeTimer);
    $('bribeModal').classList.add('hidden');
    $('citationModal').classList.add('hidden');
    var cfg = dayCfg(state.day), sh = state.shift;
    var rent = cfg.rent;
    state.cash -= rent;
    var plus = sh.base + sh.combo + sh.flag + sh.bribe;
    var net = plus - rent;
    var sum = {
      day: state.day, reason: reason, processed: state.processed, quota: cfg.quota,
      correct: sh.correct, wrong: sh.wrong, base: sh.base, flag: sh.flag, combo: sh.combo, bribe: sh.bribe,
      rent: rent, net: net, bestStreak: state.bestStreak, cash: state.cash, warnings: state.warnings,
      timeoutPenalty: !!sh.timeoutPenalty
    };
    state.summary = sum;
    renderSummary(sum);
    $('summaryModal').classList.remove('hidden');
    sfx('bell');
    updateHUD();
    writeSave();
  }

  function renderSummary(sum) {
    $('sumDay').textContent = 'DAY ' + sum.day;
    $('sumDayName').textContent = dayName(sum.day);
    $('sumProcessed').textContent = sum.processed + '명';
    $('sumCorrect').textContent = sum.correct;
    $('sumWarn').textContent = sum.wrong;
    var rows = '';
    rows += '<div class="sumLine plus"><span>기본 급여 (정확 ' + sum.correct + '건 × ₩5,000)</span><b>+' + fmtW(sum.base) + '</b></div>';
    if (sum.flag) rows += '<div class="sumLine plus"><span>불일치 지적 보너스</span><b>+' + fmtW(sum.flag) + '</b></div>';
    if (sum.combo) rows += '<div class="sumLine plus"><span>콤보 보너스 (최고 연속 ' + sum.bestStreak + ')</span><b>+' + fmtW(sum.combo) + '</b></div>';
    if (sum.bribe) rows += '<div class="sumLine plus"><span>뒷돈 수수</span><b>+' + fmtW(sum.bribe) + '</b></div>';
    if (sum.reason === 'time') rows += '<div class="sumLine warnline"><span>⏱ 근무 시간 종료 (' + sum.processed + '/' + sum.quota + '명 심사)' + (sum.timeoutPenalty ? ' · 목표 미달 경고 +1' : '') + '</span><b>—</b></div>';
    rows += '<div class="sumLine minus"><span>생활비 (숙소·식비)</span><b>-' + fmtW(sum.rent) + '</b></div>';
    rows += '<div class="sumLine total"><span>오늘 순이익</span><b>' + (sum.net >= 0 ? '+' : '') + fmtW(sum.net) + '</b></div>';
    $('sumBody').innerHTML = rows;
    $('sumCash').textContent = fmtW(sum.cash);
    $('sumWarnTotal').textContent = sum.warnings + '/3';
    $('sumWarnSum').classList.toggle('hot', sum.warnings >= 2);
    $('btnNextDay').textContent = '다음 날 (DAY ' + (sum.day + 1) + ') →';
  }

  function gameOver() {
    state.phase = 'over';
    state.busy = false;
    state.pendingBribe = null;
    state.summary = null;
    setInspect(false); setFocus(null);
    clearTimeout(state.bribeTimer); clearTimeout(citTimer);
    state.citationPending = false; state.citationThen = null;
    ['bribeModal', 'citationModal', 'summaryModal', 'ruleModal', 'pauseModal', 'dayIntro', 'sealModal'].forEach(function (id) { $(id).classList.add('hidden'); });
    writeSave(); /* records high before reset */
    var reachedDay = state.day, totalCash = state.cash;
    var totalAns = state.stats.correct + state.stats.wrong;
    var acc = totalAns ? Math.round(state.stats.correct * 100 / totalAns) : 0;
    $('overDay').textContent = 'DAY ' + reachedDay;
    $('overProcessed').textContent = state.stats.processed + '명';
    $('overAcc').textContent = acc + '%';
    $('overCash').textContent = fmtW(totalCash);
    $('overHighDay').textContent = save.highDay;
    $('overHighCash').textContent = fmtW(save.highCash);
    /* reset progression, keep records & mute */
    var keep = { highDay: save.highDay, highCash: save.highCash, soundMuted: save.soundMuted };
    save = Object.assign(freshSave(), keep);
    state.day = 1; state.cash = 0; state.warnings = 0; state.processed = 0; state.streak = 0; state.bestStreak = 0; state.stats = save.stats;
    writeSave(); updateHUD();
    $('overModal').classList.remove('hidden');
    sfx('buzz');
    setTimeout(function () { sfx('deny'); }, 380);
  }

  /* ---------- rulebook ---------- */
  function openRulebook() {
    var cfg = dayCfg(state.day);
    $('rbDay').textContent = state.day;
    $('rbDayName').textContent = dayName(state.day) + ' · 유효 날짜 ' + TODAY;
    var box = $('rbRules'); box.innerHTML = '';
    cfg.rules.forEach(function (t) {
      var R = RULES[t];
      var d = document.createElement('div'); d.className = 'rbRule';
      d.innerHTML = '<span class="ri">' + R.icon + '</span><div><b>' + escapeHtml(R.name) + '</b><span>' + escapeHtml(R.desc) + '</span></div>';
      box.appendChild(d);
    });
    if (state.day >= 3) {
      var d2 = document.createElement('div'); d2.className = 'rbRule';
      d2.innerHTML = '<span class="ri">💰</span><div><b>뇌물 수수 금지</b><span>봉투를 받고 결격자를 통과시키면 경고 +1, 벌금 ₩15,000 몰수.</span></div>';
      box.appendChild(d2);
    }
    $('rbSeal').innerHTML = sealSVG('valid');
    var chips = '<span>유효 날짜 ' + TODAY + '</span><span>관광 15일</span><span>출장 30일</span><span>유학·취업·방문 90일</span>';
    if (state.day >= 3) chips += '<span class="ban">금지국 ' + BANNED.join('·') + '</span>';
    $('rbMeta').innerHTML = chips;
    $('ruleModal').classList.remove('hidden');
    sfx('paper');
  }

  function anyModalOpen() {
    var ids = ['ruleModal', 'sealModal', 'pauseModal', 'citationModal', 'summaryModal', 'overModal', 'dayIntro', 'titleScreen', 'bribeModal', 'memoWrap'];
    for (var i = 0; i < ids.length; i++) { if (!$(ids[i]).classList.contains('hidden')) return true; }
    return false;
  }

  /* ---------- 정본 도장 확대 보기 ---------- */
  function buildSealForge() {
    var grid = $('sealForge');
    if (grid.dataset.built === '1') return;
    FORGED_SEALS.forEach(function (k) {
      var d = document.createElement('div'); d.className = 'sf';
      d.innerHTML = sealSVG(k) + '<b>' + escapeHtml(SEAL_DESC[k]) + '</b>';
      grid.appendChild(d);
    });
    grid.dataset.built = '1';
  }
  function openSealModal() {
    $('sealBig').innerHTML = sealSVG('valid');
    buildSealForge();
    $('sealModal').classList.remove('hidden');
    sfx('paper');
  }
  function closeSealModal() {
    if ($('sealModal').classList.contains('hidden')) return;
    $('sealModal').classList.add('hidden');
    sfx('click');
  }

  /* ============================================================
     MEMO (same UX as our other games)
     ============================================================ */
  var MEMO_CATS = ['버그', '규칙', 'UI', '밸런스', '기타'];
  var memoCat = '버그';
  function stampNow() {
    var d = new Date(), p = pad2;
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function memoCtxList() {
    /* 정답·내부 키는 노출하지 않는다(치팅·개발 정보 유출 방지) */
    return [
      'DAY ' + state.day + ' · 손님 #' + (state.no || 0),
      '현금 ' + fmtW(state.cash) + ' · 경고 ' + state.warnings + '/3',
      '진행 ' + state.processed + '/' + state.quota + ' · 남은 ' + fmtTime(state.timeLeft),
      '뷰포트 ' + window.innerWidth + '×' + window.innerHeight + ' · ' + Math.round(scale * 100) + '%'
    ];
  }
  function renderMemoCtx() {
    var box = $('memoCtx'); box.innerHTML = '';
    memoCtxList().forEach(function (t, i) { var s = document.createElement('span'); if (i === 0) s.className = 'ctxMain'; s.textContent = t; box.appendChild(s); });
  }
  function renderMemoCats() {
    var box = $('memoCats'); box.innerHTML = '';
    MEMO_CATS.forEach(function (c) {
      var b = document.createElement('button'); b.className = 'catChip' + (c === memoCat ? ' on' : ''); b.textContent = c; b.dataset.cat = c;
      box.appendChild(b);
    });
  }
  function renderMemoList() {
    var list = $('memoList'); list.innerHTML = '';
    $('memoCount').textContent = MEMOS.length + '건';
    if (!MEMOS.length) { var e = document.createElement('div'); e.className = 'memoEmpty'; e.textContent = '아직 저장한 메모가 없어요.\n불편한 점·버그·아이디어를 적어 주세요!'; list.appendChild(e); return; }
    MEMOS.slice().reverse().forEach(function (m) {
      var d = document.createElement('div'); d.className = 'memoItem';
      d.innerHTML = '<div class="memoHd"><span class="memoCat">' + escapeHtml(m.cat || '기타') + '</span><span class="memoTs">' + escapeHtml(m.stamp || '') + '</span><button class="memoDel" data-del="' + escapeHtml(m.id) + '">삭제</button></div>' +
        '<div class="memoMeta">' + escapeHtml(m.ctx || '') + '</div>' +
        '<div class="memoText">' + escapeHtml(m.text || '') + '</div>';
      list.appendChild(d);
    });
  }
  function updateMemoBadge() {
    var b = $('memoBadge');
    if (MEMOS.length > 0) { b.textContent = MEMOS.length > 99 ? '99+' : String(MEMOS.length); b.classList.remove('hidden'); }
    else b.classList.add('hidden');
  }
  function openMemo() {
    $('memoWrap').classList.remove('hidden');
    renderMemoCtx(); renderMemoCats(); renderMemoList(); updateMemoBadge();
    $('memoHint').textContent = ''; $('memoHint').style.color = '';
    $('memoConfirm').classList.add('hidden');
    $('memoCopyBox').classList.add('hidden'); $('memoCopyBox').value = '';
    $('memoCopyHint').classList.add('hidden');
    sfx('click');
  }
  function closeMemo() {
    $('memoWrap').classList.add('hidden');
    $('memoWrap').classList.remove('typing'); $('memoSheet').classList.remove('typing');
    try { $('memoText').blur(); } catch (e) { }
  }
  function saveMemo() {
    var ta = $('memoText'), text = ta.value.trim(), hintEl = $('memoHint');
    if (!text) { hintEl.textContent = '메모 내용을 먼저 적어 주세요'; hintEl.style.color = ''; ta.classList.remove('shakeX'); void ta.offsetWidth; ta.classList.add('shakeX'); sfx('deny'); return; }
    MEMOS.push({ id: 'm' + Date.now() + Math.floor(Math.random() * 1000), cat: memoCat, text: text, ctx: memoCtxList().join(' · '), stamp: stampNow() });
    saveMemos(); updateMemoBadge(); renderMemoList();
    ta.value = ''; hintEl.textContent = '💾 저장됐어요!'; hintEl.style.color = '#9be29b';
    setTimeout(function () { if (hintEl.textContent === '💾 저장됐어요!') { hintEl.textContent = ''; hintEl.style.color = ''; } }, 1600);
    sfx('click');
  }
  function memoFullText() {
    if (!MEMOS.length) return '';
    var out = '[국경 검문소 메모 ' + MEMOS.length + '건]\n';
    MEMOS.forEach(function (m, i) { out += '\n' + (i + 1) + '. [' + m.stamp + '] (' + m.cat + ') ' + m.text + '\n   ↳ ' + m.ctx + '\n'; });
    return out.trim();
  }
  function copyMemos() {
    var txt = memoFullText(), box = $('memoCopyBox'), ch = $('memoCopyHint');
    if (!txt) { $('memoHint').textContent = '복사할 메모가 없어요'; return; }
    box.value = txt; box.classList.remove('hidden'); ch.classList.remove('hidden');
    ch.textContent = '① 아래 상자를 길게 눌러 전체 선택 → ② 복사 → ③ 붙여넣기 (자동 복사가 안 되면 이 순서로!)';
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(function () {
          ch.textContent = '📋 클립보드에 복사됐어요! (안 되면 상자를 길게 눌러 전체 선택 → 복사)';
        }).catch(function () { fallback(); });
      } else fallback();
    } catch (e) { fallback(); }
    function fallback() { try { box.focus(); box.select(); box.setSelectionRange(0, txt.length); } catch (e) { } }
    setTimeout(fallback, 60);
    sfx('click');
  }
  function updateTypingClass() {
    var vv = window.visualViewport;
    var kb = !!(vv && (window.innerHeight - vv.height > 130));
    $('memoWrap').classList.toggle('typing', kb);
    $('memoSheet').classList.toggle('typing', kb);
  }

  /* ============================================================
     TIMER LOOP
     ============================================================ */
  var lastNow = 0, lastTickSec = -1, lastModalOpen = null, lastSaveSec = -1;
  function loop(now) {
    var dt = lastNow ? Math.min(0.25, (now - lastNow) / 1000) : 0;
    lastNow = now;
    var mo = anyModalOpen();
    if (mo !== lastModalOpen) { lastModalOpen = mo; if (linesSvg) linesSvg.style.display = mo ? 'none' : ''; }
    if (state.pendingBribe && !mo) {
      var pb = state.pendingBribe;
      if (state.phase === 'playing' && state.cur === pb && !pb.decided && !pb.bribeResolved) openBribe();
      else state.pendingBribe = null;
    }
    if (state.phase === 'playing' && !anyModalOpen()) {
      state.timeLeft -= dt;
      if (state.timeLeft <= 0) {
        state.timeLeft = 0;
        updateTimerUI();
        onTimeUp();
      } else {
        updateTimerUI();
        var sec = Math.ceil(state.timeLeft);
        if (state.timeLeft <= 10 && sec !== lastTickSec) { lastTickSec = sec; sfx('tick'); }
        /* 타이머 1초마다 현재 진행 상태 저장(새로고침 시 남은 시간 복원용) */
        if (sec !== lastSaveSec) { lastSaveSec = sec; writeSave(); }
      }
    } else { lastTickSec = -1; lastSaveSec = -1; }
    requestAnimationFrame(loop);
  }
  function onTimeUp() {
    if (state.phase !== 'playing') return;
    state.timeUpPending = true;
    if (state.busy || state.citationPending) return;
    if (state.cur && state.cur.decided && !state.cur.resolved) return; /* 도장 쾅 애니메이션 중 */
    applyTimeoutAndEnd();
  }

  /* ============================================================
     STAGE FIT
     ============================================================ */
  function fitStage() {
    var vw = window.innerWidth, vh = window.innerHeight;
    var DESIGN_W = 390, DESIGN_H = 844, COMPACT_MIN_H = 740;
    var sc = Math.min(vw / DESIGN_W, vh / DESIGN_H);
    var stageH = DESIGN_H;
    /* 작은 휴대폰 세로 화면(360x640·375x667 등)은 전체를 한없이 축소하기보다
       창문 영역을 줄여 글자·터치 크기를 키운다 (9:16 고정 = 넓은 화면은 그대로) */
    if (vw <= 480 && (vh / DESIGN_H) < (vw / DESIGN_W)) {
      var sc2 = Math.min(vw / DESIGN_W, vh / COMPACT_MIN_H);
      if (sc2 > sc) { sc = sc2; stageH = Math.min(DESIGN_H, vh / sc); }
    }
    if (!isFinite(sc) || sc <= 0) sc = 1;
    scale = sc;
    var wide = (vw / vh) > (390 / 844 + 0.06);
    document.body.classList.toggle('wide', wide);
    document.documentElement.setAttribute('data-wide', wide ? 'true' : 'false');
    var tx = (vw - 390 * sc) / 2, ty = (vh - stageH * sc) / 2;
    var tf = 'translate(' + tx.toFixed(2) + 'px,' + ty.toFixed(2) + 'px) scale(' + sc.toFixed(4) + ')';
    stage.style.setProperty('--stf', tf);
    stage.style.transform = tf;
    stage.style.setProperty('--sh', stageH.toFixed(2) + 'px');
    stage.style.height = stageH.toFixed(2) + 'px';
    var probe = $('safeProbe'), cs = getComputedStyle(probe);
    var sat = (parseFloat(cs.paddingTop) || 0) / sc;
    var sab = (parseFloat(cs.paddingBottom) || 0) / sc;
    stage.style.setProperty('--sat', Math.min(48, Math.max(0, sat)).toFixed(1) + 'px');
    stage.style.setProperty('--sab', Math.min(38, Math.max(0, sab)).toFixed(1) + 'px');
  }

  function buildDrops() {
    var box = $('glassDrops'); box.innerHTML = '';
    for (var i = 0; i < 9; i++) {
      var el = document.createElement('i');
      var top = Math.random() * 70, left = 4 + Math.random() * 92, h = 16 + Math.random() * 26;
      el.style.left = left.toFixed(1) + '%';
      el.style.top = top.toFixed(1) + '%';
      el.style.height = h.toFixed(0) + 'px';
      el.style.animationDelay = (Math.random() * 4).toFixed(2) + 's';
      el.style.animationDuration = (3 + Math.random() * 2.5).toFixed(2) + 's';
      el.style.setProperty('--dy', (60 + Math.random() * 90).toFixed(0) + 'px');
      box.appendChild(el);
    }
  }

  /* ============================================================
     EVENT WIRING
     ============================================================ */
  function toggleSound() {
    save.soundMuted = !save.soundMuted;
    applyMute();
    writeSave();
    if (!save.soundMuted) { initAudio(); sfx('click'); }
    toast(save.soundMuted ? '🔇 음소거' : '🔊 소리 켜짐');
  }

  function wire() {
    document.addEventListener('pointerdown', function () { initAudio(); }, { passive: true });

    /* delegated stage clicks */
    stage.addEventListener('click', function (e) {
      var t = e.target;
      var fi = t.closest ? t.closest('.fi') : null;
      if (state.inspect && state.phase === 'playing' && fi && fi.classList.contains('fiA')) {
        onFieldTap(fi.dataset.field, fi);
        return;
      }
      if (t.closest && t.closest('#fSealRef')) { openSealModal(); return; }
      if (t.closest && t.closest('#ruleNote')) { openRulebook(); return; }
      if (t.closest && t.closest('#focusBack')) { setFocus(null); return; }
      if (!state.inspect && !anyModalOpen()) {
        var paper = t.closest ? t.closest('.paper') : null;
        if (paper) { setFocus(paper.dataset.paper); return; }
      }
    });

    /* HUD tools */
    $('btnMemo').addEventListener('click', function () { openMemo(); });
    $('btnSound').addEventListener('click', function () { toggleSound(); });
    $('btnPause').addEventListener('click', function () {
      if (state.phase === 'playing') {
        sfx('click');
        disarmConfirm($('btnPauseTitle'));
        $('btnPauseTitle').textContent = '🏠 처음 화면';
        writeSave();
        $('pauseModal').classList.remove('hidden');
      }
      else openRulebook();
    });
    $('btnResume').addEventListener('click', function () { disarmConfirm($('btnPauseTitle')); $('pauseModal').classList.add('hidden'); sfx('click'); });
    $('btnPauseRules').addEventListener('click', function () { disarmConfirm($('btnPauseTitle')); $('pauseModal').classList.add('hidden'); openRulebook(); });
    $('btnPauseTitle').addEventListener('click', function () {
      armConfirm($('btnPauseTitle'), '⚠ 한 번 더 누르면 처음 화면으로', function () {
        $('pauseModal').classList.add('hidden');
        writeSave();
        state.phase = 'title';
        updateTitleUI();
        $('titleScreen').classList.remove('hidden');
        sfx('click');
      });
    });
    $('rbClose').addEventListener('click', function () { $('ruleModal').classList.add('hidden'); sfx('click'); });
    $('ruleModal').addEventListener('click', function (e) { if (e.target === $('ruleModal')) $('ruleModal').classList.add('hidden'); });
    $('pauseModal').addEventListener('click', function (e) { if (e.target === $('pauseModal')) $('pauseModal').classList.add('hidden'); });
    /* 정본 도장 확대 팝업 */
    $('sealClose').addEventListener('click', closeSealModal);
    $('sealModal').addEventListener('click', function (e) { if (e.target === $('sealModal')) closeSealModal(); });
    $('rbSealBox').addEventListener('click', function () { openSealModal(); });
    /* 근무일지 규칙 목록 스크롤 힌트 */
    $('diRules').addEventListener('scroll', updateDayRulesHint);

    /* dock */
    $('btnInspect').addEventListener('click', function () {
      if (state.phase !== 'playing') { toast('근무 중에만 지적할 수 있어요'); return; }
      if (state.busy || (state.cur && state.cur.decided)) return;
      setInspect(!state.inspect);
      sfx('click');
      if (state.inspect) toast('🔍 지적 모드 — 의심되는 두 항목을 차례로 탭!', 'amber');
      else toast('지적 모드 종료');
      vibrate(10);
    });
    $('btnAllow').addEventListener('click', function () { pressFx(this); doStamp('허가'); });
    $('btnReject').addEventListener('click', function () { pressFx(this); doStamp('거부'); });
    function pressFx(el) { el.classList.add('pressed'); setTimeout(function () { el.classList.remove('pressed'); }, 130); }

    /* citation */
    $('citOk').addEventListener('click', function () { sfx('click'); closeCitation(); });
    $('citationModal').addEventListener('click', function (e) { if (e.target === $('citationModal')) closeCitation(); });

    /* summary → next day */
    $('btnNextDay').addEventListener('click', function () {
      $('summaryModal').classList.add('hidden');
      sfx('click');
      var next = state.day + 1;
      state.summary = null;
      beginDay(next);
    });

    /* game over */
    $('btnRestart').addEventListener('click', function () {
      $('overModal').classList.add('hidden');
      resetProgress();
      beginDay(1);
    });

    /* day intro */
    $('btnGo').addEventListener('click', function () { initAudio(); startShift(); });

    /* title */
    $('btnStart').addEventListener('click', function () {
      initAudio(); applyMute();
      $('titleScreen').classList.add('hidden');
      /* 영업 중 새로고침/일시정지 후 이어하기 → 저장된 진행 그대로 복원(급여 중복 적립 없음) */
      if (save.phase === 'shift' && save.shift && resumeShift()) { sfx('click'); return; }
      var progressed = save.day > 1 || save.cash > 0 || save.warnings > 0 || save.stats.processed > 0;
      if (progressed) { beginDay(save.day); }
      else { resetProgress(); beginDay(1); }
    });
    $('btnNewGame').addEventListener('click', function () {
      initAudio(); applyMute();
      armConfirm($('btnNewGame'), '⚠ 한 번 더 누르면 처음부터 다시 시작', function () {
        $('titleScreen').classList.add('hidden');
        resetProgress();
        beginDay(1);
      });
    });

    /* bribe */
    $('btnBribeAccept').addEventListener('click', function () { acceptBribe(); });
    $('btnBribeReject').addEventListener('click', function () { rejectBribe(); });

    /* memo */
    $('memoClose').addEventListener('click', closeMemo);
    $('memoHeadClose').addEventListener('click', closeMemo);
    $('memoSave').addEventListener('click', saveMemo);
    $('memoCopy').addEventListener('click', copyMemos);
    $('memoClear').addEventListener('click', function () { if (!MEMOS.length) { $('memoHint').textContent = '비울 메모가 없어요'; return; } $('memoConfirm').classList.remove('hidden'); });
    $('memoClearNo').addEventListener('click', function () { $('memoConfirm').classList.add('hidden'); });
    $('memoClearYes').addEventListener('click', function () {
      MEMOS = []; saveMemos(); updateMemoBadge(); renderMemoList(); $('memoConfirm').classList.add('hidden');
      $('memoHint').style.color = ''; $('memoHint').textContent = '메모를 모두 비웠어요';
      $('memoCopyBox').classList.add('hidden'); $('memoCopyHint').classList.add('hidden');
    });
    $('memoList').addEventListener('click', function (e) {
      var b = e.target.closest('[data-del]'); if (!b) return;
      MEMOS = MEMOS.filter(function (m) { return m.id !== b.dataset.del; });
      saveMemos(); updateMemoBadge(); renderMemoList();
    });
    $('memoCats').addEventListener('click', function (e) {
      var b = e.target.closest('.catChip'); if (!b) return;
      memoCat = b.dataset.cat; renderMemoCats(); sfx('click');
    });
    $('memoText').addEventListener('focus', updateTypingClass);
    $('memoText').addEventListener('blur', function () { setTimeout(updateTypingClass, 80); });

    /* keyboard */
    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (!$('memoWrap').classList.contains('hidden')) closeMemo();
        else if (!$('sealModal').classList.contains('hidden')) closeSealModal();
        else if (!$('ruleModal').classList.contains('hidden')) $('ruleModal').classList.add('hidden');
        else if (!$('pauseModal').classList.contains('hidden')) $('pauseModal').classList.add('hidden');
        else if (state.focus) setFocus(null);
        else if (state.inspect) setInspect(false);
      }
      if (!$('memoWrap').classList.contains('hidden') || !$('ruleModal').classList.contains('hidden') || !$('sealModal').classList.contains('hidden')) return;
      if (state.phase === 'playing' && !state.busy) {
        if (e.key === '1' || e.key === 'z' || e.key === 'Z') doStamp('거부');
        if (e.key === '2' || e.key === 'x' || e.key === 'X') doStamp('허가');
        if (e.key === ' ') { e.preventDefault(); if (state.phase === 'playing' && !(state.cur && state.cur.decided)) { setInspect(!state.inspect); sfx('click'); } }
      }
    });

    /* resize */
    var rzT = 0;
    function onRz() { clearTimeout(rzT); rzT = setTimeout(function () { fitStage(); redrawLines(); }, 60); }
    window.addEventListener('resize', onRz);
    window.addEventListener('orientationchange', onRz);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', function () { updateTypingClass(); });
    document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
    document.addEventListener('dblclick', function (e) { e.preventDefault(); }, { passive: false });
  }

  /* ============================================================
     INIT + TEST API
     ============================================================ */
  function init() {
    stage = $('stage'); linesSvg = $('lines');
    loadSave(); loadMemos();
    fitStage();
    buildDrops();
    wire();
    AU.muted = !!save.soundMuted;
    applyMute();
    updateMemoBadge();

    state.day = save.day; state.cash = save.cash; state.warnings = save.warnings; state.stats = save.stats;
    var cfg = dayCfg(state.day);
    state.quota = cfg.quota; state.timeMax = cfg.time; state.timeLeft = cfg.time;

    /* 정산서가 저장돼 있으면 새로고침 후에도 정산서를 바로 복원해 다음 날로 진행 가능 */
    if (save.phase === 'summary' && save.summary) {
      var sm = save.summary;
      state.day = sm.day; state.cash = sm.cash; state.warnings = sm.warnings;
      state.phase = 'summary'; state.summary = sm;
      state.quota = sm.quota || cfg.quota; state.processed = sm.processed || 0; state.timeLeft = 0;
      applyDayRules(); updateHUD();
      var demo0 = makeTraveler(state.day, 1, { defects: [], expression: 'nervous' }, true);
      state.cur = demo0; state.no = 0;
      renderTraveler(demo0);
      renderSummary(sm);
      $('summaryModal').classList.remove('hidden');
      requestAnimationFrame(loop);
      return;
    }

    state.phase = 'title';
    applyDayRules(); updateHUD(); updateTitleUI();
    /* demo traveler behind title */
    var demo = makeTraveler(state.day, 1, { defects: [], expression: 'nervous' }, true);
    state.cur = demo; state.no = 0;
    renderTraveler(demo);
    $('titleScreen').classList.remove('hidden');

    requestAnimationFrame(loop);
  }

  window.__bc = {
    state: function () {
      return {
        phase: state.phase, day: state.day, cash: state.cash, warnings: state.warnings,
        processed: state.processed, quota: state.quota, timeLeft: state.timeLeft, timeMax: state.timeMax,
        streak: state.streak, inspect: state.inspect, sel: state.sel, focus: state.focus, busy: state.busy,
        citationPending: !!state.citationPending, shift: Object.assign({}, state.shift),
        stats: Object.assign({}, state.stats), no: state.no, muted: !!save.soundMuted,
        modalOpen: anyModalOpen(), scale: scale,
        wide: document.body.classList.contains('wide'),
        today: TODAY,
        summary: state.summary ? Object.assign({}, state.summary) : null,
        savedPhase: save.phase
      };
    },
    dayCfg: function (n) { return dayCfg(n); },
    dayName: function (n) { return dayName(n); },
    saved: function () { try { return JSON.parse(localStorage.getItem(LS_SAVE) || 'null'); } catch (e) { return null; } },
    openSealModal: openSealModal,
    resumeShift: resumeShift,
    traveler: function () {
      var c = state.cur; if (!c) return null;
      return {
        no: c.no, pName: c.pName, qName: c.qName, num: c.num, qNum: c.qNum, city: c.city, qCity: c.qCity,
        nat: c.nat, expiry: c.expiry, issue: c.issue, spPurpose: c.spPurpose, qPurpose: c.qPurpose,
        speech: c.speech, stayDays: c.stayDays, stayLimit: c.stayLimit, sealKind: c.sealKind,
        faceMismatch: c.faceMismatch, defects: c.defects.map(function (d) { return d.type; }),
        flags: Array.from(c.flags), bribe: c.bribe, bribed: c.bribed, decided: c.decided
      };
    },
    seed: function (n) { rng = mulberry32(n >>> 0); },
    force: function (opts) {
      if (state.phase !== 'playing' || !state.cur || state.cur.decided || state.busy) return null;
      clearTimeout(state.bribeTimer);
      var cur = makeTraveler(state.day, state.no, Object.assign({}, opts || {}, { defects: (opts && opts.defects) || [] }), true);
      state.cur = cur;
      state.sel = null; state.selEl = null; state.lines = [];
      linesSvg.innerHTML = '';
      document.querySelectorAll('.fi').forEach(function (el) { el.classList.remove('sel1', 'flagged'); });
      clearBadges();
      renderTraveler(cur);
      if (cur.bribe) { setTimeout(function () { if (state.cur === cur && state.phase === 'playing' && !cur.decided && !cur.bribeResolved) openBribe(); }, 300); }
      writeSave();
      return this.traveler();
    },
    setTime: function (s) { state.timeLeft = Math.max(0, s); updateTimerUI(); },
    beginDay: function (n) { beginDay(n); },
    startShift: function () { startShift(); },
    endShift: function () { endShift('time'); },
    closeCitation: function () { closeCitation(); },
    closeOverlay: function (id) { $(id).classList.add('hidden'); },
    openRulebook: function () { openRulebook(); },
    setInspect: function (on) { if (on !== state.inspect) setInspect(on); },
    setFocus: function (w) { setFocus(w); },
    openMemo: openMemo,
    modal: function (id) { return !$(id).classList.contains('hidden'); },
    resetAll: function () { try { localStorage.removeItem(LS_SAVE); localStorage.removeItem(LS_MEMO); } catch (e) { } }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
