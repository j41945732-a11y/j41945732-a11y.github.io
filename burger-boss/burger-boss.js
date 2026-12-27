/* ============================================================
   🍔 수제버거 사장님 — 1인칭 3D 수제버거 · 감튀 가게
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
  const fmtSigned = n => (n < 0 ? '-' : '+') + fmtW(Math.abs(n));
  const fsNow = () => parseFloat(document.documentElement.style.fontSize) || 16;
  /* v6: 한국어 조사 자동 선택 (받침 유무) — "클래식 버거를", "감자튀김을", "베이컨은" */
  function hasBatchim(word) {
    const s = String(word == null ? '' : word).trim();
    if (!s) return false;
    const ch = s.charCodeAt(s.length - 1);
    if (ch >= 0xAC00 && ch <= 0xD7A3) return (ch - 0xAC00) % 28 > 0; // 한글 음절
    if (ch >= 0x3131 && ch <= 0x318E) return (ch - 0x3131) % 28 > 0; // 호환 자모
    return false;
  }
  function josa(word, withBat, withoutBat) { return String(word) + (hasBatchim(word) ? withBat : withoutBat); }

  /* ---------------- config & data ---------------- */
  const CFG = {
    dayLen: 80,
    dayStartH: 10, dayHours: 8,
    cookSide: 3.1, grillSpeedMul: [1, 0.85, 0.72],
    flipMin: 0.2, flipWin: [0.62, 0.90],
    plateMin: 0.45, plateWin: [0.62, 0.90],
    burnAt: 1.18,
    fryTime: 2.5, frySpeedMul: [1, 0.85, 0.72],
    fryMin: 0.45, fryWin: [0.62, 0.92], fryBurnAt: 1.22,
    colaTime: 1.4,
    maxQueue: 3, maxPlate: 4,
    serveDelay: 0.5,
    maxStaffLv: 5,
  };

  const INGS = {
    bun: { name: '참깨번', emoji: '🍞' },
    patty: { name: '패티', emoji: '🥩' },
    cheese: { name: '치즈', emoji: '🧀' },
    lettuce: { name: '양상추', emoji: '🥬' },
    bacon: { name: '베이컨', emoji: '🥓' },
    pickle: { name: '피클', emoji: '🥒' },
    tomato: { name: '토마토', emoji: '🍅' },
    sauce: { name: '소스', emoji: '🥫' },
  };

  /* v5: 재료를 쓸 때마다 나가는 재료비 (패티는 그릴에 올릴 때, 감튀는 튀기기 시작할 때, 콜라는 따를 때) */
  const ING_COST = { bun: 200, patty: 600, cheese: 250, lettuce: 150, bacon: 400, pickle: 150, tomato: 200, sauce: 100, fries: 450, cola: 250 };

  const MENUS = {
    classic: { name: '클래식 버거', price: 5500, emoji: '🍔', recipe: ['bun', 'patty', 'cheese', 'lettuce', 'tomato', 'sauce', 'bun'], unlock: null },
    bacon: { name: '베이컨 버거', price: 7800, emoji: '🥓', recipe: ['bun', 'patty', 'cheese', 'bacon', 'lettuce', 'tomato', 'sauce', 'bun'], unlock: 'menuBacon' },
    double: { name: '더블 패티 버거', price: 10500, emoji: '🍔', recipe: ['bun', 'patty', 'cheese', 'patty', 'cheese', 'pickle', 'lettuce', 'sauce', 'bun'], unlock: 'menuDouble' },
  };
  const FRIES = { name: '감튀', price: 2500, emoji: '🍟' };
  const COLA = { name: '콜라', price: 1800, emoji: '🥤' };

  const STAFF_ORDER = ['grill', 'fry', 'assemble', 'counter'];
  /* v5: 알바 고용·승급 단가 대폭 상향 (v4 대비 약 2.7~2.8배, 승급 스케일은 더 가파르게) */
  const STAFF = {
    grill: { name: '그릴 알바', role: '패티 굽기', emoji: '🔥', color: '#e0673a', hire: 32000, wage: 5500, upBase: 18000, desc: '패티를 알아서 굽고 뒤집어 접시에 올려요 (안 태워요!)' },
    fry: { name: '튀김 알바', role: '감튀 튀기기', emoji: '🍟', color: '#d99a16', hire: 32000, wage: 5500, upBase: 16000, desc: '감튀를 알아서 튀겨 트레이에 담아요' },
    assemble: { name: '조립 알바', role: '버거 조립', emoji: '🍔', color: '#4a9d4f', hire: 64000, wage: 11000, upBase: 32000, desc: '주문 레시피 그대로 버거를 척척 쌓아요' },
    counter: { name: '카운터 알바', role: '서빙·계산', emoji: '🧾', color: '#3d7fd1', hire: 56000, wage: 9000, upBase: 26000, desc: '완성된 트레이를 손님께 서빙하고 콜라도 따라요' },
  };
  const wageOf = (role, lv) => Math.round(STAFF[role].wage * (1 + 0.25 * (lv - 1)));
  const upCostOf = (role, lv) => Math.round(STAFF[role].upBase * Math.pow(lv, 1.65));
  const UPS = {
    grillSpeed: { name: '그릴 화력', emoji: '🔥', max: 2, costs: [15000, 32000], val: lv => lv === 0 ? '굽는 속도 기본' : (lv === 1 ? '굽는 속도 +15%' : '굽는 속도 +28%') },
    grillSlots: { name: '그릴 칸 확장', emoji: '🍳', max: 1, costs: [30000], val: lv => lv === 0 ? '그릴 칸 2개' : '그릴 칸 4개' },
    frySpeed: { name: '튀김 화력', emoji: '♨️', max: 2, costs: [12000, 28000], val: lv => lv === 0 ? '튀기는 속도 기본' : (lv === 1 ? '튀기는 속도 +15%' : '튀기는 속도 +28%') },
    frySlots: { name: '튀김 바구니 확장', emoji: '🧺', max: 1, costs: [24000], val: lv => lv === 0 ? '바구니 1개' : '바구니 2개' },
    menuBacon: { name: '메뉴 · 베이컨 버거', emoji: '🥓', max: 1, costs: [18000], val: lv => lv === 0 ? '잠김' : '판매 중 · ₩7,800' },
    menuDouble: { name: '메뉴 · 더블 패티 버거', emoji: '🍔', max: 1, costs: [40000], val: lv => lv === 0 ? '잠김' : '판매 중 · ₩10,500' },
    menuCola: { name: '메뉴 · 콜라 판매', emoji: '🥤', max: 1, costs: [22000], val: lv => lv === 0 ? '잠김' : '판매 중 · ₩1,800' },
  };
  const UP_KEYS = Object.keys(UPS);

  /* ---------------- v5: 🛵 배달 주문 · 🎯 미션 · 🏪 2호점 확장 ---------------- */
  const BRANCH2_FEE = 50000;
  const BRANCH2_MIN_MISSIONS = 3;
  const DELIV = { bonusPct: [0.35, 0.40, 0.45, 0.50], storeTip: 0.20, window: 50, pop: 0.10, dip: 0.20, minRating: 3.0, maxRating: 5.0 };
  const round1 = n => Math.round(n * 10) / 10;

  /* ---------------- v7: 🏪 매장(1호점 본점 / 2호점 드라이브스루) 분리 운영 ---------------- */
  /* 활성 매장이 2호점이면 메뉴 가격 +25% (1호점은 기본 가격) */
  const isBranch2 = () => G.activeStore === 1;
  const priceAt = n => isBranch2() ? Math.round(n * 1.25 / 100) * 100 : n;
  const STORE_NAME = ['1호점', '2호점'];
  const STORE_ICON = ['🏠', '🏪'];
  /* 무인 매장 자동 매출: 알바 일당 합계 × grossMul (재료비 추정 ingEst 차감) = 하루 자동 순매출, 일당을 빼고도 플러스가 남도록.
     무인 매장은 일당을 빼면 손해가 나면 안 되므로 grossMul(1 - ingEst) ≈ 1.5 → 일당의 약 1.5배(2호점은 +25%)가 자동 매출로 들어옵니다. */
  const PASSIVE = { grossMul: 2.3, ingEst: 0.35, store2Bonus: 0.25 };
  function freshStaff() { return { grill: { hired: false, lv: 1 }, fry: { hired: false, lv: 1 }, assemble: { hired: false, lv: 1 }, counter: { hired: false, lv: 1 } }; }
  function freshUp() { return { grillSpeed: 0, grillSlots: 0, frySpeed: 0, frySlots: 0, menuBacon: 0, menuDouble: 0, menuCola: 0 }; }
  function emptyStats() { return { served: 0, missed: 0, rev: 0, tip: 0, deliver: 0, delivMissed: 0, delivPay: 0, ingCost: 0, passive: 0 }; }
  function makeStore() { return { staff: freshStaff(), up: freshUp(), live: null, statsDay: emptyStats() }; }
  function storeStaffCount(s) { return s ? STAFF_ORDER.filter(r => s.staff[r].hired).length : 0; }
  /* 무인 매장 자동 매출 (원/초) — 알바가 1명 이상 있을 때만, 절대 음수 없음 */
  function passiveDaily(s, idx) {
    if (!s) return 0;
    let w = 0;
    for (const role of STAFF_ORDER) if (s.staff[role].hired) w += wageOf(role, s.staff[role].lv);
    if (w <= 0) return 0;
    const net = w * PASSIVE.grossMul * (1 - PASSIVE.ingEst) * (idx === 1 ? (1 + PASSIVE.store2Bonus) : 1);
    return Math.max(0, net);
  }
  function passiveRate(s, idx) { return passiveDaily(s, idx) / CFG.dayLen; }
  const MISSIONS = [
    { id: 'sales30k', ico: '💰', name: '누적 매출 ₩30,000', short: '누적 매출 ₩30,000', target: 30000, reward: 5000, prog: () => G.totalSales, fmt: v => fmtW(v) },
    { id: 'deliver3', ico: '🛵', name: '배달 주문 3건 완료', short: '배달 주문 3건 완료', target: 3, reward: 8000, prog: () => G.deliveryCount, fmt: v => v + '건' },
    { id: 'combo5', ico: '⭐', name: '콤보 x5 달성', short: '콤보 x5 달성', target: 5, reward: 4000, prog: () => Math.max(G.bestCombo, G.combo), fmt: v => 'x' + v },
    { id: 'hire3', ico: '🧑‍🍳', name: '알바 3명 고용', short: '알바 3명 고용', target: 3, reward: 6000, prog: () => totalStaffCount(), fmt: v => v + '명' },
    { id: 'serve20', ico: '🍔', name: '손님 20명 서빙', short: '손님 20명 서빙', target: 20, reward: 5000, prog: () => G.totalServed, fmt: v => v + '명' },
    { id: 'sales100k', ico: '🏆', name: '누적 매출 ₩100,000', short: '누적 매출 ₩100,000', target: 100000, reward: 12000, prog: () => G.totalSales, fmt: v => fmtW(v) },
  ];
  const missionById = id => MISSIONS.find(m => m.id === id) || null;
  const missionProg = m => Math.min(m.target, Math.max(0, m.prog()));
  const missionDone = m => G.missionsClaimed.indexOf(m.id) >= 0;
  const missionReady = m => !missionDone(m) && m.prog() >= m.target;

  /* ---------------- layout constants (world units) ---------------- */
  const K = {
    counterTopY: 0.90,
    grillX: [-1.49, -1.265, -1.04, -0.815], grillZ: 0.12,
    plateX: -0.70, plateZ: 0.58,
    boardX: -0.20, boardZ: 0.25, boardTop: 0.952,
    fryX: [0.92, 1.26], fryZ: 0.31,
    warmerX: [1.50, 1.65, 1.80], warmerZ: 0.31, warmerPadY: 0.981, warmerTop: 0.987,
    colaX: 1.42, colaZ: -0.90,
    trayX: 0.72, trayZ: -0.95, trayTop: 0.995,
    trayBurger: [0.65, -0.95], trayFries: [0.86, -1.02], trayCola: [0.86, -0.86],
    custPos: [[-0.60, -1.42], [0.10, -1.66], [0.92, -1.90]],
    staffPos: { grill: [-1.62, -0.60], assemble: [-0.90, -0.62], fry: [1.48, -0.60], counter: [1.94, -0.64] },
    bins: [
      { ing: 'bun', x: -0.60, z: -0.11, label: '번', emoji: '🍞' },
      { ing: 'cheese', x: -0.30, z: -0.11, label: '치즈', emoji: '🧀' },
      { ing: 'lettuce', x: 0.00, z: -0.11, label: '양상추', emoji: '🥬' },
      { ing: 'bacon', x: 0.30, z: -0.11, label: '베이컨', emoji: '🥓', lock: 'menuBacon' },
      { ing: 'pickle', x: 0.60, z: 0.10, label: '피클', emoji: '🥒' },
      { ing: 'tomato', x: 0.60, z: 0.52, label: '토마토', emoji: '🍅' },
      { ing: 'sauce', x: 0.24, z: 0.56, label: '소스', emoji: '🥫' },
    ],
  };

  /* ---------------- save ---------------- */
  const SAVE_KEY = 'burger_boss_save_v1';
  const STARTER_CASH = 5000; // v6: 새 게임 시드머니 ₩5,000 (첫 패티부터 잔고 부족 경고가 뜨지 않게)
  const GL_RELOAD_KEY = 'burger_boss_gl_reload_ts'; // WebGL 복구 새로고침 무한 루프 방지용 타임스탬프
  const GL_RELOAD_GUARD_MS = 8000;
  function defaultSave() {
    return {
      v: 1, day: 1, cash: STARTER_CASH, bestCombo: 0, bestDayRev: 0, totalServed: 0,
      up: freshUp(),
      staff: freshStaff(),
      muted: false,
      /* v5 (기존 v1 저장에는 없어도 기본값으로 안전하게 로드) */
      totalSales: 0, deliveryCount: 0, rating: 4.5, storeLevel: 1, missionsClaimed: [],
      /* v7: 활성 매장 인덱스 (0 = 1호점 본점, 1 = 2호점 드라이브스루) — 매장별 상태는 G.stores[] */
      activeStore: 0,
    };
  }

  /* ---------------- runtime state ---------------- */
  const G = Object.assign(defaultSave(), {
    started: false, running: false, paused: false,
    phase: 'title', // v6: 'title' | 'playing' | 'closing' | 'settlement'
    shopOpen: false, settleOpen: false, memoOpen: false, shopFromSettle: false,
    dayClock: 0, combo: 0, orderSeq: 0,
    queue: [], tray: { burger: null, fries: 0, cola: 0, fryPerfect: false },
    warmer: [null, null, null],
    board: { stack: [], for: null }, plate: [],
    grill: { slots: [0, 1, 2, 3].map(() => ({ patty: null })) },
    fry: { baskets: [0, 1].map(() => ({ st: 'empty', p: 0, by: 'player', perf: false })) },
    cola: { pouring: false, p: 0, by: 'player', time: 1 },
    statsDay: emptyStats(),
    staffT: { assemble: 0, serve: 0 },
    spawnT: 1.2,
    isClosing: false, closeGrace: 0,
    settle: null,
    /* v5: 배달 주문 런타임 */
    delivery: null, delivOpen: false, delivT: 6, delivSeq: 0,
    /* v7: 매장별 상태 — G.stores[0] = 1호점 본점, G.stores[1] = 2호점 드라이브스루(개점 전 null) */
    /* 스토어 객체: { staff, up, live(다른 매장에 있을 때의 작업 스냅샷), statsDay } */
    stores: null,
    lastStation: 'grill',
  });
  /* 지금 플레이 중인 매장의 staff / up / statsDay 는 G.staff / G.up / G.statsDay 와 같은 객체를 공유한다 */
  G.stores = [{ staff: G.staff, up: G.up, live: null, statsDay: G.statsDay }, null];
  function setStatsDay(o) {
    G.statsDay = o;
    const s = G.stores && G.stores[G.activeStore];
    if (s) s.statsDay = o;
  }
  function activeStoreObj() { return G.stores ? G.stores[G.activeStore] : null; }
  let hasSave = false;
  let loadedPhase = null, loadedSnap = null; // v6: 저장된 진행 스냅샷(영업·마감·정산)
  let lastSaveAt = 0, saveCount = 0, glLostAt = 0;

  function currentPhase() {
    if (!G.started) return 'title';
    if (G.phase === 'settlement' || G.phase === 'closing' || G.phase === 'playing') return G.phase;
    if (G.settle && !G.running) return 'settlement';
    if (G.isClosing) return 'closing';
    return 'playing';
  }
  /* v6: 진행 중이던 하루(시계·통계·손님·트레이·그릴·튀김기·배달·정산서)를 통째로 스냅샷 */
  function snapForSave() {
    return {
      dayClock: +G.dayClock.toFixed(2), combo: G.combo, orderSeq: G.orderSeq,
      spawnT: +(+G.spawnT).toFixed(2), isClosing: !!G.isClosing, closeGrace: +(+G.closeGrace).toFixed(2),
      focus: camFocus, lastStation: lastStation, activeStore: G.activeStore,
      staffT: { assemble: +(+G.staffT.assemble).toFixed(2), serve: +(+G.staffT.serve).toFixed(2) },
      statsDay: Object.assign(emptyStats(), G.statsDay),
      queue: G.queue.map(o => ({ id: o.id, menu: o.menu, fries: !!o.fries, cola: !!o.cola, total: o.total, pat: +(+o.pat).toFixed(2), maxPat: o.maxPat, state: 'wait', face: o.face || null })),
      tray: { burger: G.tray.burger ? Object.assign({}, G.tray.burger) : null, fries: G.tray.fries | 0, cola: G.tray.cola | 0, fryPerfect: !!G.tray.fryPerfect },
      warmer: G.warmer.map(w => w ? { perfect: !!w.perfect } : null),
      board: { stack: G.board.stack.map(s => ({ ing: s.ing, q: s.q })), for: G.board.for || null },
      plate: G.plate.map(p => ({ quality: p.quality })),
      grill: G.grill.slots.map(s => s.patty ? { phase: s.patty.phase, p: +(+s.patty.p).toFixed(3), perfA: !!s.patty.perfA, by: s.patty.by || 'player' } : null),
      fry: G.fry.baskets.map(b => ({ st: b.st || 'empty', p: +(+b.p).toFixed(3), by: b.by || 'player', perf: !!b.perf })),
      cola: { pouring: !!G.cola.pouring, p: +(+G.cola.p).toFixed(3), by: G.cola.by || 'player', time: +(+G.cola.time) || CFG.colaTime },
      delivery: G.delivery ? JSON.parse(JSON.stringify(G.delivery)) : null,
      delivT: +(+G.delivT).toFixed(2), delivSeq: G.delivSeq | 0,
      settle: G.settle ? JSON.parse(JSON.stringify(G.settle)) : null,
    };
  }
  function save() {
    try {
      const phase = currentPhase();
      /* v7: 매장별 상태 저장 — 활성 매장의 작업 스냅샷은 위 snap에, 비활성 매장의 작업 스냅샷은 live에 담긴다 */
      const storesOut = G.stores.map((s, i) => {
        if (!s) return null;
        const act = i === G.activeStore;
        return {
          staff: act ? G.staff : s.staff, up: act ? G.up : s.up,
          statsDay: act ? G.statsDay : s.statsDay,
          live: act ? null : (s.live || null),
        };
      });
      const d = {
        v: 1, day: G.day, cash: Math.round(G.cash), bestCombo: G.bestCombo, bestDayRev: G.bestDayRev,
        totalServed: G.totalServed, up: G.up, staff: G.staff, muted: G.muted,
        totalSales: Math.round(G.totalSales), deliveryCount: G.deliveryCount, rating: round1(G.rating),
        storeLevel: G.storeLevel === 2 ? 2 : 1, missionsClaimed: G.missionsClaimed.slice(),
        activeStore: G.activeStore === 1 ? 1 : 0,
        stores: storesOut,
        /* v6: 진행 중(영업·마감·정산) 스냅샷 — 새로고침/WebGL 복구 후에도 그대로 이어서 */
        phase: phase,
        shopUnlocked: phase === 'settlement',
        snap: (G.started && phase !== 'title') ? snapForSave() : null,
        savedAt: Date.now(),
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(d));
      lastSaveAt = Date.now();
      saveCount++;
      return true;
    } catch (e) { return false; }
  }
  function saveThrottled(minGap) {
    if (Date.now() - lastSaveAt >= (minGap == null ? 1500 : minGap)) save();
  }
  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const d = JSON.parse(raw);
      if (!d || d.v !== 1) return null;
      return d;
    } catch (e) { return null; }
  }
  function readStoreStaff(src, dst) {
    if (!src) return;
    for (const r of STAFF_ORDER) {
      if (src[r]) { dst[r].hired = !!src[r].hired; dst[r].lv = clamp(src[r].lv | 0 || 1, 1, CFG.maxStaffLv); }
    }
  }
  function readStoreUp(src) {
    const up = Object.assign(freshUp(), src || {});
    for (const k of UP_KEYS) up[k] = clamp(Math.round(+up[k] || 0), 0, UPS[k].max);
    return up;
  }
  function readStatsDay(src) {
    const d = Object.assign(emptyStats(), src || {});
    d.served = d.served | 0; d.missed = d.missed | 0; d.deliver = d.deliver | 0; d.delivMissed = d.delivMissed | 0;
    d.rev = +d.rev || 0; d.tip = +d.tip || 0; d.delivPay = +d.delivPay || 0; d.ingCost = +d.ingCost || 0; d.passive = +d.passive || 0;
    return d;
  }
  function applyLoadedSave() {
    const sv = loadSave();
    if (!sv) return;
    G.day = Math.max(1, sv.day | 0 || 1);
    G.cash = isFinite(+sv.cash) ? Math.max(-50000, Math.round(+sv.cash)) : STARTER_CASH; // v5: 재료비로 마이너스 잔고 허용
    G.bestCombo = +sv.bestCombo || 0;
    G.bestDayRev = +sv.bestDayRev || 0;
    G.totalServed = +sv.totalServed || 0;
    G.muted = !!sv.muted;
    /* v5 필드: 구버전 세이브에는 없으므로 기본값으로 매끄럽게 이어짐 */
    G.totalSales = Math.max(0, +sv.totalSales || 0);
    G.deliveryCount = Math.max(0, sv.deliveryCount | 0 || 0);
    G.rating = clamp(isFinite(+sv.rating) && +sv.rating > 0 ? +sv.rating : 4.5, DELIV.minRating, DELIV.maxRating);
    G.storeLevel = sv.storeLevel === 2 ? 2 : 1;
    G.missionsClaimed = Array.isArray(sv.missionsClaimed) ? sv.missionsClaimed.filter(id => !!missionById(id)) : [];
    /* v7: 매장별 상태 로드 — v7 저장이면 stores[], v5/v6 저장이면 최상위 staff/up을 1호점(본점)으로 이관(진행 손실 0) */
    if (Array.isArray(sv.stores) && sv.stores[0]) {
      const s0 = makeStore(); readStoreStaff(sv.stores[0].staff, s0.staff); s0.up = readStoreUp(sv.stores[0].up); s0.statsDay = readStatsDay(sv.stores[0].statsDay);
      s0.live = (sv.stores[0].live && typeof sv.stores[0].live === 'object') ? sv.stores[0].live : null;
      let s1 = null;
      if (G.storeLevel >= 2) {
        s1 = makeStore();
        if (sv.stores[1]) {
          readStoreStaff(sv.stores[1].staff, s1.staff); s1.up = readStoreUp(sv.stores[1].up); s1.statsDay = readStatsDay(sv.stores[1].statsDay);
          s1.live = (sv.stores[1].live && typeof sv.stores[1].live === 'object') ? sv.stores[1].live : null;
        }
      }
      G.stores = [s0, s1];
    } else {
      /* v5/v6 → v7 이관: 기존 알바·장비·메뉴는 1호점에 그대로, 2호점은 Lv.0 새 매장으로 시작 */
      const s0 = makeStore(); readStoreStaff(sv.staff, s0.staff); s0.up = readStoreUp(sv.up);
      G.stores = [s0, G.storeLevel >= 2 ? makeStore() : null];
    }
    G.activeStore = (sv.activeStore === 1 && G.storeLevel >= 2 && G.stores[1]) ? 1 : 0;
    G.staff = G.stores[G.activeStore].staff;
    G.up = G.stores[G.activeStore].up;
    /* v6: 진행 중 스냅샷이 있으면 로드 직후 그대로 이어서 복원 */
    loadedPhase = null; loadedSnap = null;
    const snap = sv.snap && typeof sv.snap === 'object' ? sv.snap : null;
    if (snap && (sv.phase === 'playing' || sv.phase === 'closing' || sv.phase === 'settlement')) {
      loadedPhase = sv.phase; loadedSnap = snap;
    }
    const legacyProgress = G.totalServed > 0 || G.day > 1 || G.cash !== STARTER_CASH || Object.values(G.stores[0].up).some(v => v > 0) || STAFF_ORDER.some(r => G.stores[0].staff[r].hired)
      || (G.stores[1] && STAFF_ORDER.some(r => G.stores[1].staff[r].hired))
      || G.totalSales > 0 || G.deliveryCount > 0 || G.storeLevel === 2 || G.missionsClaimed.length > 0;
    hasSave = !!loadedPhase || legacyProgress;
  }
  /* v6: WebGL 컨텍스트 손실 복구 — 저장은 호출 전에 이미 동기 저장됨. 8초 안의 반복 손실은 새로고침하지 않아 무한 루프 방지 */
  function glTryRecoverReload() {
    try {
      const last = +(sessionStorage.getItem(GL_RELOAD_KEY) || 0);
      if (last && Date.now() - last < GL_RELOAD_GUARD_MS) {
        try {
          const gl = (renderer && renderer.getContext) ? renderer.getContext() : null;
          if (gl && gl.isContextLost() && renderer.forceContextRestore) renderer.forceContextRestore();
        } catch (e0) { }
        return 'guarded';
      }
      sessionStorage.setItem(GL_RELOAD_KEY, String(Date.now()));
      if (G.started) save();
      location.reload();
      return 'reload';
    } catch (e) { return 'error'; }
  }

  /* v6: 저장된 스냅샷으로 진행 중이던 하루를 그대로 복원 (새로고침·WebGL 복구에도 진행 손실 0) */
  function makeTrayBurgerGroup(menu, quality) {
    const rec = (MENUS[menu] && MENUS[menu].recipe) || MENUS.classic.recipe;
    const g = new THREE.Group();
    let y = 0;
    for (let i = 0; i < rec.length; i++) {
      const ing = rec[i], top = isTopBun(ing, i);
      const lay = makeLayer(ing, top, ing === 'patty' ? (quality || 'good') : undefined);
      lay.position.set(0, y, 0);
      g.add(lay);
      y += layerH(ing, top);
    }
    return g;
  }
  function restoreSnapshot(snap, phase, keepDayState) {
    snap = snap || {};
    const sd = snap.statsDay || {};
    if (!keepDayState) {
      G.dayClock = clamp(+snap.dayClock || 0, 0, CFG.dayLen);
      G.isClosing = !!snap.isClosing || phase === 'closing';
      G.closeGrace = (snap.closeGrace != null && isFinite(+snap.closeGrace)) ? +snap.closeGrace : 0.6;
      if (G.isClosing && G.closeGrace <= 0) G.closeGrace = 0.6;
    }
    G.combo = Math.max(0, snap.combo | 0);
    G.orderSeq = Math.max(G.orderSeq | 0, snap.orderSeq | 0);
    G.spawnT = (snap.spawnT != null && isFinite(+snap.spawnT)) ? +snap.spawnT : 1.2;
    G.staffT = { assemble: +((snap.staffT && snap.staffT.assemble) || 0), serve: +((snap.staffT && snap.staffT.serve) || 0) };
    setStatsDay(readStatsDay(sd));

    /* 손님 줄 + 3D 손님 다시 세우기 */
    for (const old of G.queue) { const c = custObjs.get(old.id); if (c) removeObjFromScene(c.group); }
    custObjs.clear(); G.queue = [];
    const savedQueue = Array.isArray(snap.queue) ? snap.queue.slice(0, CFG.maxQueue) : [];
    for (let idx = 0; idx < savedQueue.length; idx++) {
      const q = savedQueue[idx];
      if (!q || !MENUS[q.menu]) continue;
      const o = {
        id: (q.id | 0) || (++G.orderSeq), menu: q.menu, fries: !!q.fries, cola: !!q.cola,
        total: +q.total || MENUS[q.menu].price, pat: (+q.pat > 0 ? +q.pat : 30), maxPat: +q.maxPat || 48,
        state: 'wait', face: q.face || randomLook(), obj: null,
      };
      if (o.id > G.orderSeq) G.orderSeq = o.id;
      const g = makePerson(o.face);
      g.position.set(K.custPos[idx][0], 0, K.custPos[idx][1]);
      g.scale.setScalar(1);
      scene.add(g);
      const c = { order: o, group: g, state: 'wait', t: Math.random() * 3, anim: 0, seed: Math.random() * 6, leaveT: 0 };
      o.obj = c; custObjs.set(o.id, c); G.queue.push(o);
    }

    /* 트레이·보관대·보드·접시·그릴·튀김기·콜라 */
    const tr = snap.tray || {};
    let burger = (tr.burger && MENUS[tr.burger.menu]) ? { menu: tr.burger.menu, quality: tr.burger.quality === 'perfect' ? 'perfect' : 'good' } : null;
    if (burger && tr.burger.deliv) burger.deliv = true;
    G.tray = { burger: burger, fries: clamp(tr.fries | 0, 0, 2), cola: clamp(tr.cola | 0, 0, 2), fryPerfect: !!tr.fryPerfect };
    const bd = snap.board || {};
    G.board = {
      stack: (Array.isArray(bd.stack) ? bd.stack : []).filter(s => s && INGS[s.ing]).map(s => ({ ing: s.ing, q: s.q })),
      for: bd.for === 'delivery' ? 'delivery' : (bd.for === 'dine' ? 'dine' : null),
    };
    if (!G.board.stack.length) G.board.for = null;
    G.plate = (Array.isArray(snap.plate) ? snap.plate : []).slice(0, CFG.maxPlate).map(p => ({ quality: p && p.quality === 'perfect' ? 'perfect' : 'good' }));
    const gv = Array.isArray(snap.grill) ? snap.grill : [];
    G.grill = { slots: [0, 1, 2, 3].map(i => ({ patty: (gv[i] && (gv[i].phase === 'A' || gv[i].phase === 'B' || gv[i].phase === 'burnt')) ? { phase: gv[i].phase, p: clamp(+gv[i].p || 0, 0, 1.5), perfA: !!gv[i].perfA, by: gv[i].by === 'staff' ? 'staff' : 'player', burnt: gv[i].phase === 'burnt' } : null })) };
    const fv = Array.isArray(snap.fry) ? snap.fry : [];
    G.fry = { baskets: [0, 1].map(i => { const b = fv[i] || {}; const st = (b.st === 'frying' || b.st === 'burnt') ? b.st : 'empty'; return { st: st, p: clamp(+b.p || 0, 0, 1.5), by: b.by === 'staff' ? 'staff' : 'player', perf: !!b.perf }; }) };
    const cv = snap.cola || {};
    G.cola = { pouring: !!cv.pouring, p: clamp(+cv.p || 0, 0, 1), by: cv.by === 'staff' ? 'staff' : 'player', time: +cv.time || CFG.colaTime };
    G.delivery = null;
    if (snap.delivery && MENUS[snap.delivery.menu]) {
      const d = JSON.parse(JSON.stringify(snap.delivery));
      if (!d.bag) d.bag = { burger: false, fries: 0, cola: 0 };
      d.bag = { burger: !!d.bag.burger, fries: +d.bag.fries || 0, cola: +d.bag.cola || 0 };
      d.timeLeft = +d.timeLeft > 0 ? +d.timeLeft : 0.1;
      d.maxTime = +d.maxTime || DELIV.window;
      d.prep = !!d.prep;
      G.delivery = d;
      if ((d.id | 0) > G.delivSeq) G.delivSeq = d.id | 0;
    }
    G.delivOpen = false;
    G.delivT = (snap.delivT != null && isFinite(+snap.delivT)) ? +snap.delivT : 8;
    G.delivSeq = Math.max(G.delivSeq | 0, snap.delivSeq | 0, G.delivery ? G.delivery.id | 0 : 0);

    /* 3D 비주얼 재구성 */
    clearTrayVisualsNow();
    clearWarmer(); // G.warmer 를 비우므로 스냅샷에서 다시 채운다
    G.warmer = [0, 1, 2].map(s => (Array.isArray(snap.warmer) && snap.warmer[s]) ? { perfect: !!snap.warmer[s].perfect } : null);
    rebuildBoardVisual();
    for (let i = 0; i < G.tray.fries; i++) {
      const cg = makeCarton();
      cg.position.set(K.trayFries[0], K.trayTop, K.trayFries[1] - i * 0.07);
      cg.scale.setScalar(1);
      scene.add(cg); V.cartons.push(cg);
    }
    if (G.tray.cola) {
      const cg2 = makeTrayCola();
      cg2.position.set(K.trayCola[0], K.trayTop, K.trayCola[1]);
      cg2.scale.setScalar(1);
      scene.add(cg2); V.trayCola = cg2;
    }
    if (G.tray.burger) {
      const bg = makeTrayBurgerGroup(G.tray.burger.menu, G.tray.burger.quality);
      bg.position.set(K.trayBurger[0], K.trayTop, K.trayBurger[1]);
      bg.scale.setScalar(0.86);
      scene.add(bg); V.trayBurger = bg;
    }
    for (let s = 0; s < 3; s++) if (G.warmer[s]) {
      const wg = makeCarton();
      wg.position.set(K.warmerX[s], K.warmerTop, K.warmerZ);
      wg.scale.setScalar(0.95);
      scene.add(wg); V.warmerMeshes[s] = wg;
    }
    applyUnlocksVisual();
    applyStoreLevelVisual();
    refreshBubbles();
    updateRecipeStrip(true);
  }
  function resumeFromSave() {
    const phase = loadedPhase, snap = loadedSnap;
    if (!phase || !snap) return false;
    EL.titleScreen.classList.add('hidden');
    G.started = true;
    const f = (snap.focus && CAM[snap.focus]) ? snap.focus : 'grill';
    lastStation = (snap.lastStation && CAM[snap.lastStation] && snap.lastStation !== 'overview') ? snap.lastStation : (f !== 'overview' ? f : 'grill');
    G.lastStation = lastStation;
    setFocus(f, true);
    applyMute();
    for (const role of STAFF_ORDER) if (G.staff[role].hired) { spawnStaffModel(role); if (V.staff[role]) V.staff[role].pop = 1; }
    restoreSnapshot(snap, phase);
    if (phase === 'settlement') {
      G.running = false; G.isClosing = false; G.closeGrace = 0;
      G.phase = 'settlement';
      G.paused = false; G.shopOpen = false; G.shopFromSettle = false;
      EL.pauseOverlay.classList.add('hidden');
      const s = (snap.settle && typeof snap.settle === 'object') ? snap.settle : null;
      if (s) {
        G.settle = {
          day: (s.day | 0) || G.day, served: s.served | 0, missed: s.missed | 0, deliver: s.deliver | 0, delivMissed: s.delivMissed | 0,
          rev: +s.rev || 0, tip: +s.tip || 0, delivPay: +s.delivPay || 0, ingCost: +s.ingCost || 0, passive: +s.passive || 0,
          wage: +s.wage || 0, wageList: Array.isArray(s.wageList) ? s.wageList : [], net: +s.net || 0,
          cash: Math.round(+s.cash || G.cash), short: !!s.short, rating: +s.rating || G.rating,
          byStore: Array.isArray(s.byStore) ? s.byStore : null,
        };
      } else {
        const sd = G.statsDay;
        G.settle = {
          day: G.day, served: sd.served, missed: sd.missed, deliver: sd.deliver, delivMissed: sd.delivMissed,
          rev: sd.rev, tip: sd.tip, delivPay: sd.delivPay, ingCost: sd.ingCost, passive: sd.passive || 0, wage: 0, wageList: [],
          net: sd.rev + sd.tip + sd.delivPay + (sd.passive || 0) - sd.ingCost, cash: Math.round(G.cash), short: false, rating: G.rating,
          byStore: null,
        };
      }
      G.settleOpen = false;
      showSettle();
      return true;
    }
    G.settle = null; G.settleOpen = false; G.shopOpen = false; G.shopFromSettle = false;
    G.phase = (phase === 'closing' || G.isClosing) ? 'closing' : 'playing';
    G.isClosing = G.phase === 'closing';
    G.running = true;
    G.paused = false;
    EL.pauseOverlay.classList.add('hidden');
    save();
    toast('DAY ' + G.day + ' · ' + clockStr() + ' 이어서 영업! 🍔');
    return true;
  }

  /* ---------------- DOM refs ---------------- */
  const EL = {};
  ['dayTxt', 'cashTxt', 'comboTxt', 'pillCombo', 'pillDay', 'pillCash', 'dayFill', 'pillClosing', 'closingTxt', 'btnShop', 'btnMemo', 'btnSound', 'btnPause', 'btnFull', 'memoBadge', 'shopDot',
    'pillRating', 'ratingTxt', 'storeSwitch', 'btnStore1', 'btnStore2', 'leftSub', 'btnDeliv', 'delivSec', 'delivBar', 'delivDrawer',
    'anchors', 'bub0', 'chipGrill', 'chipFry', 'chipAssemble', 'chipCounter', 'floats', 'recipeStrip', 'rsWho', 'rsChips', 'rsNext',
    'btnTrayTrash', 'tabs', 'toast', 'titleScreen', 'btnStart', 'startMeta', 'btnReset', 'pauseOverlay',
    'shopModal', 'shopCash', 'shopClose', 'shopTabStaff', 'shopTabGear', 'shopTabMission', 'shopBody', 'shopBodyWrap', 'shopScrollCue', 'shopStore',
    'settleModal', 'stDay', 'stServed', 'stMissed', 'stDeliv', 'stRev', 'stTip', 'stDelivPay', 'stIng', 'stWage', 'stWageList', 'stNet', 'stCash', 'stShort', 'settleShop', 'settleNext',
    'stBranch', 'stRev1', 'stRev2', 'stPassiveRow', 'stPassive',
    'memoWrap', 'memoSheet', 'memoHead', 'memoCount', 'memoHeadClose', 'memoBody', 'memoCtx', 'memoCats', 'memoText', 'memoSave', 'memoHint', 'memoList', 'memoCopyBox',
    'memoConfirm', 'memoFoot', 'memoClearYes', 'memoClearNo', 'memoCopy', 'memoClear', 'memoClose', 'btnCola', 'btnServe', 'btnUndo', 'btnBoardClear', 'plateCnt', 'fryHeldBadge'
  ].forEach(id => { EL[id] = $(id); });

  /* ============================================================
     AUDIO (WebAudio synth — zero files)
     ============================================================ */
  let AC = null, master = null, noiseBuf = null;
  let bgmStep = 0, bgmT = 1.2;
  const BGM_CHORDS = [[261.63, 329.63, 392.0], [220.0, 261.63, 329.63], [174.61, 220.0, 261.63], [196.0, 246.94, 293.66]];
  const BGM_PATTERN = [0, 1, 2, 1, 0, 2, 1, 2];

  function initAudio() {
    if (AC) { if (AC.state === 'suspended') { try { AC.resume(); } catch (e) { } } return; }
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      AC = new Ctx();
      master = AC.createGain();
      master.gain.value = G.muted ? 0 : 0.5;
      master.connect(AC.destination);
      const len = Math.floor(AC.sampleRate * 0.6);
      noiseBuf = AC.createBuffer(1, len, AC.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      if (AC.state === 'suspended') AC.resume();
    } catch (e) { AC = null; }
  }
  function applyMute() {
    if (master) master.gain.value = G.muted ? 0 : 0.5;
    EL.btnSound.textContent = G.muted ? '🔇' : '🔊';
    /* v6: 소리 버튼 aria-pressed를 음소거 상태와 항상 동기화 */
    if (EL.btnSound) EL.btnSound.setAttribute('aria-pressed', G.muted ? 'true' : 'false');
  }
  function tone(freq, dur, type, vol, delay, slideTo) {
    if (!AC || G.muted) return;
    try {
      const t0 = AC.currentTime + (delay || 0);
      const o = AC.createOscillator(), g = AC.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t0);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol || 0.16), t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(master);
      o.start(t0); o.stop(t0 + dur + 0.03);
    } catch (e) { }
  }
  function noiseSfx(dur, vol, delay, freq) {
    if (!AC || G.muted || !noiseBuf) return;
    try {
      const t0 = AC.currentTime + (delay || 0);
      const s = AC.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
      const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq || 1800; f.Q.value = 0.8;
      const g = AC.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol || 0.1, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      s.connect(f); f.connect(g); g.connect(master);
      s.start(t0); s.stop(t0 + dur + 0.05);
    } catch (e) { }
  }
  function sfx(name) {
    switch (name) {
      case 'click': tone(620, 0.05, 'square', 0.05); break;
      case 'stack': tone(300, 0.07, 'sine', 0.16, 0, 420); break;
      case 'flip': noiseSfx(0.14, 0.13, 0, 2400); tone(520, 0.07, 'sine', 0.11, 0.02, 700); break;
      case 'perfect': tone(880, 0.1, 'triangle', 0.15); tone(1320, 0.14, 'triangle', 0.13, 0.07); break;
      case 'plate': tone(500, 0.08, 'sine', 0.12, 0, 660); break;
      case 'frystart': noiseSfx(0.3, 0.09, 0, 2800); break;
      case 'frylift': tone(660, 0.09, 'triangle', 0.12); tone(990, 0.1, 'triangle', 0.1, 0.06); break;
      case 'fizz': tone(300, 0.05, 'sine', 0.08, 0, 500); tone(340, 0.05, 'sine', 0.08, 0.07, 560); tone(420, 0.06, 'sine', 0.08, 0.14, 620); break;
      case 'cash': tone(1318, 0.09, 'triangle', 0.15); tone(1568, 0.12, 'triangle', 0.13, 0.08); tone(2093, 0.16, 'triangle', 0.09, 0.16); break;
      case 'bell': tone(784, 0.14, 'sine', 0.07); tone(1046, 0.18, 'sine', 0.06, 0.12); break;
      case 'bad': tone(190, 0.13, 'square', 0.06, 0, 150); break;
      case 'burn': noiseSfx(0.2, 0.13, 0, 900); tone(140, 0.2, 'sawtooth', 0.05); break;
      case 'trash': noiseSfx(0.12, 0.07, 0, 700); break;
      case 'complete': tone(523, 0.1, 'triangle', 0.13); tone(659, 0.1, 'triangle', 0.12, 0.08); tone(784, 0.16, 'triangle', 0.12, 0.16); break;
      case 'buy': tone(600, 0.07, 'square', 0.06); tone(900, 0.1, 'square', 0.05, 0.07); break;
      case 'levelup': [660, 880, 1100].forEach((f, i) => tone(f, 0.12, 'triangle', 0.12, i * 0.07)); break;
      case 'dayend': [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.18, 'triangle', 0.12, i * 0.11)); break;
      case 'deliv': tone(1046, 0.12, 'triangle', 0.12); tone(1318, 0.12, 'triangle', 0.11, 0.11); tone(1568, 0.2, 'triangle', 0.1, 0.22); break;
      case 'rider': noiseSfx(0.24, 0.07, 0, 1200); tone(220, 0.22, 'sawtooth', 0.05, 0, 440); break;
      case 'coin': tone(1180, 0.05, 'square', 0.05); break;
    }
  }
  function bgmTick(dt, paused) {
    if (!AC || G.muted || !G.started) return;
    bgmT -= dt;
    if (bgmT > 0) return;
    bgmT = 0.27;
    if (paused || document.hidden) return;
    const bar = Math.floor(bgmStep / 8) % BGM_CHORDS.length;
    const chord = BGM_CHORDS[bar];
    const idx = BGM_PATTERN[bgmStep % 8];
    tone(chord[idx], 0.22, 'triangle', 0.026);
    if (bgmStep % 8 === 0) tone(chord[0] / 2, 0.44, 'sine', 0.032);
    bgmStep++;
  }

  /* ============================================================
     THREE.JS SCENE
     ============================================================ */
  let renderer, scene, camera, clockT = 0;
  const V = {
    pattyMeshes: [], plateMeshes: [], baskets: [], basketFries: [], smokePool: [], smokes: [], flyers: [],
    cartons: [], trayBurger: null, trayCola: null, colaGrp: null, colaPourCup: null, baconLid: null,
    warmerMeshes: [null, null, null],
    staff: {}, boardGroup: null, plateBtnEl: null,
  };
  let boardGroup = null;

  function M(color, o) {
    o = o || {};
    const params = { color: color };
    if (o.map) params.map = o.map;
    if (o.emissive != null) { params.emissive = new THREE.Color(o.emissive); params.emissiveIntensity = o.ei == null ? 0.6 : o.ei; }
    if (o.transparent) { params.transparent = true; params.opacity = o.opacity == null ? 1 : o.opacity; }
    if (o.po) { params.polygonOffset = true; params.polygonOffsetFactor = -o.po; params.polygonOffsetUnits = -o.po; }
    if (o.m) return new THREE.MeshPhongMaterial(Object.assign(params, { specular: 0x8f9aa2, shininess: 42 }));
    return new THREE.MeshLambertMaterial(params);
  }
  function box(w, h, d, m, x, y, z, parent, cast, recv) {
    const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    me.position.set(x, y, z);
    if (cast) me.castShadow = true;
    if (recv) me.receiveShadow = true;
    (parent || scene).add(me);
    return me;
  }
  function cyl(rt, rb, h, m, x, y, z, parent, seg) {
    const me = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 16), m);
    me.position.set(x, y, z);
    (parent || scene).add(me);
    return me;
  }
  function sph(r, m, x, y, z, parent, wseg, hseg) {
    const me = new THREE.Mesh(new THREE.SphereGeometry(r, wseg || 16, hseg || 12), m);
    me.position.set(x, y, z);
    (parent || scene).add(me);
    return me;
  }

  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); draw(g, w, h);
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    t.anisotropy = 4;
    return t;
  }
  function tileTex(colA, grout, reps) {
    const t = canvasTex(256, 256, (g) => {
      g.fillStyle = grout; g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
        const x = i * 128 + 5, y = j * 128 + 5;
        g.fillStyle = colA; g.fillRect(x, y, 118, 118);
        g.fillStyle = 'rgba(255,255,255,0.32)'; g.fillRect(x + 5, y + 5, 108, 16);
        g.fillStyle = 'rgba(120,80,40,0.08)'; g.fillRect(x + 5, y + 98, 108, 15);
      }
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(reps[0], reps[1]);
    return t;
  }
  function woodTex(base, dark, reps) {
    const t = canvasTex(256, 256, (g) => {
      g.fillStyle = base; g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(60,35,10,0.16)'; g.fillRect(0, i * 64 + 61, 256, 3); }
      g.globalAlpha = 0.13;
      for (let i = 0; i < 70; i++) {
        g.strokeStyle = Math.random() < 0.5 ? dark : '#fff3d6';
        g.lineWidth = 1;
        const y = Math.random() * 256;
        g.beginPath(); g.moveTo(0, y);
        g.bezierCurveTo(80, y + rnd(-5, 5), 170, y + rnd(-5, 5), 256, y + rnd(-4, 4));
        g.stroke();
      }
      g.globalAlpha = 1;
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(reps[0], reps[1]);
    return t;
  }
  function steelTex(reps) {
    const t = canvasTex(128, 128, (g) => {
      const gr = g.createLinearGradient(0, 0, 128, 0);
      gr.addColorStop(0, '#e4e9ec'); gr.addColorStop(0.45, '#f8fafb'); gr.addColorStop(0.72, '#ccd4d9'); gr.addColorStop(1, '#e1e6e9');
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
      g.globalAlpha = 0.16;
      for (let i = 0; i < 40; i++) { g.fillStyle = Math.random() < 0.5 ? '#ffffff' : '#8b959c'; g.fillRect(Math.random() * 128, 0, 1, 128); }
      g.globalAlpha = 1;
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(reps[0], reps[1]);
    return t;
  }
  function signTex() {
    return canvasTex(640, 360, (g) => {
      g.fillStyle = '#3a2716'; g.fillRect(0, 0, 640, 360);
      g.strokeStyle = '#9a7040'; g.lineWidth = 16; g.strokeRect(12, 12, 616, 336);
      g.fillStyle = '#ffe7b3'; g.textAlign = 'center';
      g.font = '900 118px Jua, "Noto Sans CJK KR", sans-serif';
      g.fillText('수제버거', 320, 158);
      g.fillStyle = '#f2b63c'; g.fillRect(130, 192, 380, 8);
      g.fillStyle = '#ffe7b3'; g.font = '700 44px Jua, "Noto Sans CJK KR", sans-serif';
      g.fillText('CLASSIC · BACON · DOUBLE', 320, 260);
      g.fillStyle = '#e8c78a'; g.font = '700 36px Jua, "Noto Sans CJK KR", sans-serif';
      g.fillText('HANDMADE BURGER & FRIES', 320, 314);
    });
  }

  function signTex2() {
    /* v5: 2호점 (드라이브스루) 업그레이드 간판 — 에메랄드 + 골드 */
    return canvasTex(640, 360, (g) => {
      const gr = g.createLinearGradient(0, 0, 640, 360);
      gr.addColorStop(0, '#0f5132'); gr.addColorStop(0.55, '#146c43'); gr.addColorStop(1, '#0b3d26');
      g.fillStyle = gr; g.fillRect(0, 0, 640, 360);
      g.strokeStyle = '#ffd166'; g.lineWidth = 18; g.strokeRect(13, 13, 614, 334);
      g.textAlign = 'center';
      g.fillStyle = '#ffd166'; g.font = '900 38px Jua, "Noto Sans CJK KR", sans-serif';
      g.fillText('★ 2호점 ★', 320, 88);
      g.fillStyle = '#fff6d8'; g.font = '900 104px Jua, "Noto Sans CJK KR", sans-serif';
      g.fillText('수제버거 2호점', 320, 198);
      g.fillStyle = '#ffd166'; g.fillRect(90, 222, 460, 8);
      g.fillStyle = '#eafff2'; g.font = '700 44px Jua, "Noto Sans CJK KR", sans-serif';
      g.fillText('🚗 드라이브스루 · DRIVE-THRU', 320, 290);
    });
  }

  function buildScene() {
    const canvas = $('scene');
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.03;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    // v6: graceful WebGL context loss handling (backgrounded phone / GPU reset)
    // 1) 이벤트가 오는 즉시 진행 상황을 동기 저장 → 2) 복구 새로고침(무한 루프 방지 가드) → 3) 로드 후 스냅샷으로 그대로 이어서
    canvas.addEventListener('webglcontextlost', function (e) {
      e.preventDefault();
      try { if (G.started) save(); } catch (e2) { }
      try { toast('화면을 다시 불러오는 중이에요…'); } catch (e2) { }
      const now = Date.now();
      if (now - glLostAt < 3000) return;
      glLostAt = now;
      setTimeout(function () {
        try {
          if (renderer && renderer.getContext().isContextLost()) glTryRecoverReload();
        } catch (e3) { }
      }, 1600);
    }, false);
    canvas.addEventListener('webglcontextrestored', function () {
      // three.js re-inits on restore, but some GPUs present a black frame afterwards — reload cleanly (progress is saved)
      try { if (G.started) save(); } catch (e2) { }
      const now = Date.now();
      if (now - glLostAt < 3000) return;
      glLostAt = now;
      setTimeout(function () { glTryRecoverReload(); }, 350);
    }, false);

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf1e2c6);
    scene.fog = new THREE.Fog(0xf1e2c6, 8, 20);
    camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.05, 40);
    camera.position.set(0, 1.95, 1.92);
    camera.lookAt(0, 1.41, 0.05);

    /* lights */
    const hemi = new THREE.HemisphereLight(0xfff0d2, 0x8a6a48, 0.21);
    scene.add(hemi);
    V.hemiLight = hemi;
    const dl = new THREE.DirectionalLight(0xffe4bc, 0.46);
    dl.position.set(2.8, 3.8, 2.1);
    dl.target.position.set(-0.2, 0.8, -0.3);
    dl.castShadow = true;
    dl.shadow.mapSize.set(512, 512);
    const sc = dl.shadow.camera;
    sc.left = -3.0; sc.right = 3.0; sc.top = 3.0; sc.bottom = -1.6; sc.near = 0.3; sc.far = 12;
    sc.updateProjectionMatrix();
    dl.shadow.bias = -0.0008;
    scene.add(dl); scene.add(dl.target);
    const roomL = new THREE.PointLight(0xffc98c, 0.17, 6, 2);
    roomL.position.set(0.2, 1.7, -2.4);
    scene.add(roomL);
    V.themeLight = roomL;

    /* materials */
    const wallM = M(0xe6cb9f, { r: 0.95 });
    const wall2M = M(0xc08a5a, { r: 0.95 });
    const ceilingM = M(0xe9dcc2, { r: 0.95 });
    const floorM = new THREE.MeshLambertMaterial({ map: woodTex('#a9733f', '#6e4419', [3, 3]) });
    const diningFloorM = new THREE.MeshLambertMaterial({ map: woodTex('#b17b45', '#7a4d22', [3, 2]) });
    const woodM = new THREE.MeshLambertMaterial({ map: woodTex('#b6712e', '#6a4014', [2, 1]) });
    const woodDarkM = M(0x84562d, { r: 0.86 });
    const boardM = new THREE.MeshLambertMaterial({ map: woodTex('#b87d45', '#7d4e22', [1, 1]) });
    const steelM = new THREE.MeshPhongMaterial({ map: steelTex([1, 1]), color: 0xa7b3bb, specular: 0x7a858c, shininess: 55 });
    const steelDarkM = new THREE.MeshPhongMaterial({ map: steelTex([1, 1]), color: 0x85929b, specular: 0x6a757c, shininess: 45 });
    const tileWallM = new THREE.MeshLambertMaterial({ map: tileTex('#f6e4c4', '#c9a97c', [10, 1.4]) });
    const tilePinkM = new THREE.MeshLambertMaterial({ map: tileTex('#ecaa7c', '#c07e55', [3.4, 0.85]) });
    const darkM = M(0x26292b, { r: 0.6 });
    const grillM = M(0x26292c, { r: 0.45, m: 0.3 });
    const sunM = new THREE.MeshBasicMaterial({ color: 0xffe9b0 });

    /* room shell */
    box(7.4, 0.08, 6.6, floorM, 0, -0.04, -0.2, null, false, true);
    box(7.4, 0.08, 6.6, ceilingM, 0, 2.66, -0.2);
    box(0.12, 2.6, 6.6, wallM, -3.5, 1.3, -0.2, null, false, true);
    box(0.12, 2.6, 6.6, wallM, 3.5, 1.3, -0.2, null, false, true);

    /* back kitchen wall with pickup window (x -1.15..1.15, y 0.93..1.85) */
    box(2.35, 2.6, 0.14, wallM, -2.325, 1.3, -1.10, null, false, true);
    box(2.35, 2.6, 0.14, wallM, 2.325, 1.3, -1.10, null, false, true);
    box(2.3, 0.93, 0.14, wallM, 0, 0.465, -1.10, null, false, true);
    box(2.3, 0.75, 0.14, wallM, 0, 2.225, -1.10, null, false, true);
    // tile wainscot + pink band
    box(7.0, 0.93, 0.025, tileWallM, 0, 0.465, -1.02);
    box(2.35, 0.6, 0.025, tilePinkM, -2.325, 1.23, -1.02);
    box(2.35, 0.6, 0.025, tilePinkM, 2.325, 1.23, -1.02);
    box(2.35, 0.05, 0.045, woodM, -2.325, 0.93, -1.0);
    box(2.35, 0.05, 0.045, woodM, 2.325, 0.93, -1.0);
    // window frame & pickup ledge
    box(0.09, 1.02, 0.18, woodDarkM, -1.19, 1.4, -1.08);
    box(0.09, 1.02, 0.18, woodDarkM, 1.19, 1.4, -1.08);
    box(2.56, 0.11, 0.2, woodDarkM, 0, 1.9, -1.08);
    box(2.95, 0.07, 0.34, woodM, 0, 0.895, -0.95, null, true, true); // top 0.93
    box(2.95, 0.035, 0.04, woodDarkM, 0, 0.875, -0.765);

    /* dining room behind window */
    box(6.9, 0.05, 2.3, diningFloorM, 0, -0.02, -2.25, null, false, true);
    box(7.0, 2.6, 0.12, wall2M, 0, 1.3, -3.36);
    // sunny window on far dining wall (left, visible through pickup window)
    box(0.86, 0.62, 0.04, sunM, -1.16, 1.06, -3.29);
    box(1.0, 0.07, 0.08, woodDarkM, -1.16, 1.4, -3.27);
    box(1.0, 0.07, 0.08, woodDarkM, -1.16, 0.72, -3.27);
    box(0.06, 0.72, 0.08, woodDarkM, -1.65, 1.06, -3.27);
    box(0.06, 0.72, 0.08, woodDarkM, -0.67, 1.06, -3.27);
    box(0.04, 0.64, 0.06, woodDarkM, -1.16, 1.06, -3.27);
    // dining wainscot + shelf with jars on the right
    box(7.0, 0.5, 0.03, M(0xa87246, { r: 0.85 }), 0, 0.26, -3.3);
    box(1.25, 0.05, 0.2, woodM, 1.25, 0.92, -3.2);
    box(1.25, 0.05, 0.2, woodM, 1.25, 1.35, -3.2);
    for (const jx of [0.85, 1.1, 1.35, 1.6]) { cyl(0.05, 0.055, 0.17, M(jx === 1.1 || jx === 1.6 ? 0xc9503a : 0x4f8f6a, { r: 0.5 }), jx, 1.06, -3.2, null, 8); }
    for (const jx of [0.95, 1.25, 1.55]) { cyl(0.045, 0.05, 0.15, M(jx === 1.25 ? 0xd9a02c : 0x8a6cc2, { r: 0.5 }), jx, 1.48, -3.2, null, 8); }
    // menu chalkboard on right
    box(0.7, 0.5, 0.04, M(0x2f3a33, { r: 0.9 }), 1.25, 1.95, -3.28);
    box(0.78, 0.06, 0.06, woodDarkM, 1.25, 2.22, -3.27);
    box(0.78, 0.06, 0.06, woodDarkM, 1.25, 1.68, -3.27);
    box(0.5, 0.05, 0.02, M(0xfff0c8, { r: 0.8 }), 1.25, 2.05, -3.25);
    box(0.4, 0.05, 0.02, M(0xfff0c8, { r: 0.8 }), 1.2, 1.92, -3.25);
    box(0.46, 0.05, 0.02, M(0xffd98a, { r: 0.8 }), 1.25, 1.8, -3.25);
    // hanging signboard in dining room (visible through window, left)
    const signMats = [woodDarkM, woodDarkM, woodDarkM, woodDarkM, new THREE.MeshLambertMaterial({ map: signTex() }), woodDarkM];
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.42, 0.05), signMats);
    sign.position.set(-1.06, 1.62, -3.2);
    scene.add(sign);
    V.signMesh = sign; V.signFaceMat = signMats[4]; V.signTex1 = signMats[4].map; V.signTex2 = signTex2();
    box(0.02, 0.28, 0.02, darkM, -1.32, 1.97, -3.2);
    box(0.02, 0.28, 0.02, darkM, -0.80, 1.97, -3.2);

    /* ---- v5: 🏪 2호점 (드라이브스루) 확장 장식 — storeLevel 2일 때만 보임 ---- */
    const b2 = new THREE.Group();
    b2.visible = false;
    scene.add(b2);
    V.branch2Grp = b2;
    const b2Tex = canvasTex(768, 200, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, w, 0);
      gr.addColorStop(0, '#0f5132'); gr.addColorStop(0.5, '#17794a'); gr.addColorStop(1, '#0f5132');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#ffd166'; g.lineWidth = 10; g.strokeRect(8, 8, w - 16, h - 16);
      g.fillStyle = '#ffd166'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '900 72px Jua, "Noto Sans CJK KR", sans-serif';
      g.fillText('2호점 · 드라이브스루', w / 2, 76);
      g.fillStyle = '#eafff2'; g.font = '700 36px Jua, "Noto Sans CJK KR", sans-serif';
      g.fillText('DOUBLE STORE · DRIVE-THRU OPEN', w / 2, 152);
    });
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.46, 0.38), new THREE.MeshBasicMaterial({ map: b2Tex }));
    banner.position.set(0.12, 1.55, -3.295);
    b2.add(banner);
    // 골드 · 에메랄드 네온 띠 (픽업 창 프레임 + 카운터 앞)
    const neonG = M(0x2ecc8f, { r: 0.4, emissive: 0x1fbf7a, ei: 1.15 });
    const neonY = M(0xffd166, { r: 0.4, emissive: 0xffc233, ei: 1.05 });
    box(2.42, 0.04, 0.04, neonG, 0, 1.962, -0.975, b2);
    box(2.42, 0.032, 0.04, neonY, 0, 0.958, -0.772, b2);
    box(0.04, 0.94, 0.04, neonG, -1.218, 1.45, -0.975, b2);
    box(0.04, 0.94, 0.04, neonG, 1.218, 1.45, -0.975, b2);
    box(5.24, 0.032, 0.03, neonY, 0, 0.335, 0.708, b2);
    /* v7: 2호점 전용 에메랄드·골드 인테리어 — 에이웍·백월 패널·카운터 패널·러너 카페트·드라이브스루 사인 */
    const emPanelM = M(0x146c43, { r: 0.82 });
    const emDarkM = M(0x0c4a2d, { r: 0.82 });
    const goldM = M(0xffd166, { r: 0.5, emissive: 0xc9961f, ei: 0.45 });
    // 1) 픽업 창 위 에메랄드·골드 줄무늬 에이웍
    for (let k = 0; k < 9; k++) {
      const aw = box(0.28, 0.045, 0.34, k % 2 ? goldM : emPanelM, -1.12 + k * 0.28, 2.045, -0.70, b2);
      aw.rotation.x = 0.42;
    }
    box(2.56, 0.05, 0.035, goldM, 0, 2.075, -0.845, b2);
    // 2) 좌우 주방 벽 에메랄드 패널 + 골드 트림 (핑크 타일 밴드 자리)
    for (const sx of [-2.33, 2.33]) {
      box(2.14, 0.56, 0.022, emPanelM, sx, 1.23, -0.994, b2);
      box(2.14, 0.035, 0.028, goldM, sx, 1.515, -0.992, b2);
      box(2.14, 0.035, 0.028, goldM, sx, 0.945, -0.992, b2);
    }
    // 3) 카운터 앞면 에메랄드 패널 + 골드 띠
    box(5.22, 0.20, 0.018, emDarkM, 0, 0.46, 0.716, b2);
    box(5.22, 0.026, 0.024, goldM, 0, 0.568, 0.717, b2);
    box(5.22, 0.026, 0.024, goldM, 0, 0.352, 0.717, b2);
    // 4) 카운터 앞 바닥 러너 카페트 (에메랄드 + 골드 테두리) — 전체 보기 카메라에 보이는 바닥 구간
    const carpetM = M(0x0f5a37, { r: 0.95 });
    box(3.4, 0.012, 0.58, carpetM, 0, 0.008, 1.12, b2, false, true);
    box(3.4, 0.014, 0.045, goldM, 0, 0.009, 1.40, b2); box(3.4, 0.014, 0.045, goldM, 0, 0.009, 0.85, b2);
    box(0.045, 0.014, 0.58, goldM, -1.68, 0.009, 1.12, b2); box(0.045, 0.014, 0.58, goldM, 1.68, 0.009, 1.12, b2);
    // 5) 드라이브스루 사인 (오른쪽 패널) + 2호점 별 배지 (왼쪽 패널)
    const dtTex = canvasTex(512, 192, (g, w, h) => {
      g.fillStyle = '#0b3d26'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#ffd166'; g.lineWidth = 12; g.strokeRect(8, 8, w - 16, h - 16);
      g.fillStyle = '#ffe066'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '900 58px Jua, "Noto Sans CJK KR", sans-serif';
      g.fillText('DRIVE-THRU →', w / 2, h / 2 + 4);
    });
    const dtSign = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.36), new THREE.MeshBasicMaterial({ map: dtTex }));
    dtSign.position.set(2.33, 1.23, -0.98); b2.add(dtSign);
    const s2Tex = canvasTex(512, 192, (g, w, h) => {
      g.fillStyle = '#0b3d26'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#ffd166'; g.lineWidth = 12; g.strokeRect(8, 8, w - 16, h - 16);
      g.fillStyle = '#ffe066'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '900 62px Jua, "Noto Sans CJK KR", sans-serif';
      g.fillText('★ 2호점 ★', w / 2, 68);
      g.fillStyle = '#eafff2'; g.font = '700 30px Jua, "Noto Sans CJK KR", sans-serif';
      g.fillText('BURGER & FRIES', w / 2, 142);
    });
    const s2Sign = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.36), new THREE.MeshBasicMaterial({ map: s2Tex }));
    s2Sign.position.set(-2.33, 1.23, -0.98); b2.add(s2Sign);
    // 에메랄드 · 골드 분위기 조명
    const gl = new THREE.PointLight(0x2ecc8f, 0.26, 6, 2); gl.position.set(-0.9, 1.6, -1.8); b2.add(gl);
    const yl = new THREE.PointLight(0xffc94a, 0.24, 6, 2); yl.position.set(0.9, 1.45, -1.9); b2.add(yl);
    // tables & chairs
    const tableTopM = M(0xe8c48c, { r: 0.75 });
    const chairM = M(0xcf9a5c, { r: 0.85 });
    function table(x, z, rot) {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot;
      cyl(0.34, 0.34, 0.04, tableTopM, 0, 0.72, 0, g, 12);
      cyl(0.035, 0.04, 0.7, darkM, 0, 0.36, 0, g, 8);
      cyl(0.18, 0.2, 0.03, darkM, 0, 0.015, 0, g, 12);
      for (const s of [-1, 1]) {
        box(0.28, 0.04, 0.28, chairM, 0, 0.44, s * 0.55, g);
        box(0.28, 0.3, 0.045, chairM, 0, 0.63, s * 0.68, g);
        cyl(0.025, 0.025, 0.42, darkM, 0, 0.22, s * 0.55, g, 6);
      }
      scene.add(g);
    }
    table(-0.42, -2.6, 0.35);
    table(0.98, -2.85, -0.3);
    // pendant lamps
    const shadeM = M(0xe8b25c, { r: 0.6, emissive: 0xffb24a, ei: 0.4 });
    const bulbM = M(0xfff3c8, { r: 0.3, emissive: 0xffe9a8, ei: 1.4 });
    cyl(0.01, 0.01, 0.35, darkM, 0.48, 2.28, -2.55, null, 6);
    cyl(0.06, 0.2, 0.15, shadeM, 0.48, 2.06, -2.55, null, 14);
    sph(0.055, bulbM, 0.48, 1.99, -2.55, null, 10, 8);

    /* counter: top y=0.90, z -0.29..0.79, front face z~0.72 (y 0.28..0.87), dark recess below */
    box(5.3, 0.60, 0.94, steelDarkM, 0, 0.58, 0.24, null, true, true);   // y 0.28..0.88, z -0.23..0.71
    box(5.2, 0.32, 0.9, M(0x3b342c, { r: 0.9 }), 0, 0.14, 0.22);          // dark kick space
    box(5.3, 0.07, 1.08, woodM, 0, 0.865, 0.25, null, true, true);      // top y=0.90, z -0.29..0.79
    // seams / handles / knobs
    for (const sx of [-0.62, 0.66, 1.92]) box(0.02, 0.56, 0.012, darkM, sx, 0.58, 0.715);
    for (const hx of [-1.34, -0.02, 1.30]) box(0.34, 0.042, 0.04, steelM, hx, 0.675, 0.735);
    for (const kx of [-1.76, -1.50, -1.24]) {
      const kn = cyl(0.036, 0.036, 0.055, darkM, kx, 0.74, 0.735, null, 12); kn.rotation.x = Math.PI / 2;
    }
    box(0.055, 0.055, 0.03, M(0xe04a3a, { r: 0.4, emissive: 0xd93a2a, ei: 0.9 }), -0.94, 0.74, 0.73);

    /* grill unit: box x -1.66..-0.68 (center -1.17), z -0.12..0.36 */
    box(0.98, 0.06, 0.48, steelDarkM, -1.17, 0.925, 0.12, null, true, true); // top 0.955
    box(0.98, 0.028, 0.03, darkM, -1.17, 0.90, 0.365);
    box(0.92, 0.018, 0.40, grillM, -1.17, 0.964, 0.12, null, false, true); // top 0.973
    box(0.92, 0.022, 0.02, M(0xe07a1c, { r: 0.4, emissive: 0xe06a10, ei: 0.9 }), -1.17, 0.962, 0.325);
    box(0.98, 0.036, 0.03, darkM, -1.17, 0.938, 0.365);
    for (let i = 0; i < 4; i++) { const br = cyl(0.062, 0.062, 0.006, M(0x15171a, { r: 0.5 }), K.grillX[i], 0.975, K.grillZ, null, 16); }
    box(0.98, 0.17, 0.045, steelM, -1.17, 1.03, -0.115);
    for (let i = 0; i < 5; i++) box(0.1, 0.04, 0.012, darkM, -1.52 + i * 0.175, 1.05, -0.09);

    /* warm plate */
    box(0.20, 0.018, 0.2, steelM, K.plateX, 0.918, K.plateZ);
    box(0.16, 0.012, 0.16, M(0xdde3e6, { r: 0.5 }), K.plateX, 0.93, K.plateZ);
    const plateSpots = [[-0.04, -0.04], [0.04, -0.04], [-0.04, 0.04], [0.04, 0.04]];
    for (let i = 0; i < 4; i++) {
      const pm = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.022, 12), M(0x8a4a26, { r: 0.85 }));
      pm.position.set(K.plateX + plateSpots[i][0], 0.948, K.plateZ + plateSpots[i][1]);
      pm.visible = false;
      scene.add(pm);
      V.plateMeshes.push(pm);
    }

    /* cutting board: x -0.51..0.11, z 0.07..0.43 */
    box(0.62, 0.05, 0.36, boardM, K.boardX, 0.925, K.boardZ, null, true, true); // top 0.95
    box(0.07, 0.045, 0.09, boardM, K.boardX - 0.31, 0.922, K.boardZ - 0.2);

    /* ingredient bins */
    const binTopM = M(0xcfd6da, { r: 0.45, m: 0.4 });
    for (const b of K.bins) {
      box(0.30, 0.095, 0.24, steelM, b.x, 0.9475, b.z, null, false, true);
      box(0.25, 0.012, 0.19, binTopM, b.x, 0.996, b.z);
      if (b.ing === 'bun') {
        for (const sx of [-0.06, 0.06]) {
          const bb = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), M(0xe2a55c, { r: 0.8 }));
          bb.position.set(b.x + sx, 1.0, b.z); bb.scale.y = 0.72; scene.add(bb);
        }
      } else if (b.ing === 'cheese') {
        for (let i = 0; i < 3; i++) box(0.16, 0.014, 0.12, M(0xffab12, { r: 0.5 }), b.x, 1.006 + i * 0.016, b.z).rotation.y = 0.1 * i;
      } else if (b.ing === 'lettuce') {
        for (let i = 0; i < 3; i++) sph(0.055, M(0x7cc24a, { r: 0.85 }), b.x - 0.055 + i * 0.055, 1.01, b.z + (i % 2 ? 0.02 : -0.012), null, 10, 8).scale.y = 0.55;
      } else if (b.ing === 'bacon') {
        for (let i = 0; i < 3; i++) box(0.18, 0.012, 0.036, M(0xc25a33, { r: 0.7 }), b.x, 1.008 + i * 0.013, b.z - 0.035 + i * 0.035).rotation.y = 0.12 * (i - 1);
        V.baconLid = box(0.32, 0.025, 0.26, steelDarkM, b.x, 1.03, b.z);
      } else if (b.ing === 'pickle') {
        for (let i = 0; i < 4; i++) cyl(0.032, 0.032, 0.016, M(0x7a9c33, { r: 0.55 }), b.x - 0.06 + (i % 2) * 0.11, 1.006, b.z - 0.035 + Math.floor(i / 2) * 0.07, null, 10);
      } else if (b.ing === 'tomato') {
        for (let i = 0; i < 4; i++) cyl(0.042, 0.042, 0.016, M(0xd9342a, { r: 0.6 }), b.x - 0.06 + (i % 2) * 0.11, 1.006, b.z - 0.035 + Math.floor(i / 2) * 0.07, null, 12);
      } else if (b.ing === 'sauce') {
        for (const sc2 of [[-0.06, 0xd93a2b], [0.06, 0xf0b41e]]) {
          cyl(0.034, 0.038, 0.14, M(sc2[1], { r: 0.45 }), b.x + sc2[0], 1.065, b.z, null, 12);
          cyl(0.012, 0.022, 0.05, M(sc2[1], { r: 0.45 }), b.x + sc2[0], 1.16, b.z, null, 10);
        }
      }
    }

    /* fryer: x 0.76..1.42 (center 1.09), z 0.06..0.56 */
    box(0.66, 0.10, 0.50, steelDarkM, 1.09, 0.95, 0.31, null, true, true); // top 1.0
    box(0.56, 0.026, 0.40, darkM, 1.09, 0.996, 0.31);
    box(0.50, 0.016, 0.34, M(0xd09a1c, { r: 0.2, m: 0.1, emissive: 0x8a5c08, ei: 0.5 }), 1.09, 1.011, 0.31);
    box(0.66, 0.13, 0.05, steelDarkM, 1.09, 1.05, 0.085);
    box(0.04, 0.028, 0.016, M(0x3fae58, { r: 0.4, emissive: 0x2a9a42, ei: 0.8 }), 0.95, 1.065, 0.114);
    box(0.04, 0.028, 0.016, M(0xe04a3a, { r: 0.4, emissive: 0xd93a2a, ei: 0.8 }), 1.05, 1.065, 0.114);
    const wireM = M(0xb9c2c8, { r: 0.35, m: 0.6 });
    for (let i = 0; i < 2; i++) {
      const bg = new THREE.Group(); bg.position.set(K.fryX[i], 1.01, K.fryZ);
      box(0.22, 0.012, 0.18, wireM, 0, 0.006, 0, bg);
      box(0.22, 0.07, 0.012, wireM, 0, 0.042, -0.09, bg);
      box(0.22, 0.07, 0.012, wireM, 0, 0.042, 0.09, bg);
      box(0.012, 0.07, 0.18, wireM, -0.11, 0.042, 0, bg);
      box(0.012, 0.07, 0.18, wireM, 0.11, 0.042, 0, bg);
      const hd = cyl(0.013, 0.013, 0.2, darkM, 0, 0.12, 0.135, bg, 8); hd.rotation.x = -0.95;
      const fg = new THREE.Group(); bg.add(fg);
      for (let k = 0; k < 12; k++) {
        const f = box(0.02, 0.022, 0.1, M(0xf6e7b0, { r: 0.7 }), rnd(-0.07, 0.07), 0.032 + rnd(0, 0.018), rnd(-0.05, 0.05), fg);
        f.rotation.y = rnd(0, 3.1); f.rotation.z = rnd(-0.3, 0.3);
      }
      fg.visible = false;
      scene.add(bg);
      V.baskets.push(bg);
      V.basketFries.push(fg);
    }

    /* cola machine on the pickup ledge (unlocked later) */
    const cg = new THREE.Group(); cg.position.set(K.colaX, 0.93, K.colaZ);
    box(0.28, 0.42, 0.26, M(0xc9432f, { r: 0.45, m: 0.15 }), 0, 0.21, 0, cg, true);
    box(0.2, 0.15, 0.02, M(0xfff5e0, { r: 0.7 }), 0, 0.3, 0.135, cg);
    box(0.06, 0.035, 0.025, M(0x3a2a1c, { r: 0.6 }), 0, 0.19, 0.14, cg);
    cyl(0.016, 0.016, 0.05, steelM, 0, 0.155, 0.1, cg, 8);
    box(0.12, 0.014, 0.08, steelM, 0, 0.012, 0.09, cg);
    cg.visible = false;
    scene.add(cg);
    V.colaGrp = cg;
    const pourCup = new THREE.Group();
    cyl(0.038, 0.028, 0.095, M(0xfff6e6, { r: 0.6 }), 0, 0.048, 0, pourCup, 10);
    cyl(0.039, 0.035, 0.032, M(0xc9432f, { r: 0.6 }), 0, 0.057, 0, pourCup, 10);
    pourCup.position.set(K.colaX, 0.955, K.colaZ + 0.10);
    pourCup.visible = false;
    scene.add(pourCup);
    V.colaPourCup = pourCup;

    /* serving tray on the pickup ledge — layered with clear Y gaps + polygonOffset (no Z-fighting) */
    const trayG = new THREE.Group(); trayG.position.set(K.trayX, 0.955, K.trayZ);
    const trayBaseM = M(0xa5642c, { r: 0.82 });
    const trayRimM = M(0x6b4020, { r: 0.72 });
    const trayPaperM = M(0xf3dfb4, { r: 0.9, po: 2 });
    box(0.48, 0.03, 0.32, trayBaseM, 0, 0.015, 0, trayG, true, true);        // y 0.955..0.985 (0.025 above ledge top 0.93)
    box(0.02, 0.022, 0.32, trayRimM, -0.23, 0.041, 0, trayG);               // rim y 0.985..1.007
    box(0.02, 0.022, 0.32, trayRimM, 0.23, 0.041, 0, trayG);
    box(0.44, 0.022, 0.02, trayRimM, 0, 0.041, -0.15, trayG);
    box(0.44, 0.022, 0.02, trayRimM, 0, 0.041, 0.15, trayG);
    box(0.42, 0.006, 0.26, trayPaperM, 0, 0.037, 0, trayG, false, true);     // paper y 0.989..0.995, 0.004 clear of base
    scene.add(trayG);

    /* 감튀 보관대 (fries warmer rack) right next to the fryer: x 1.43..1.97, z 0.13..0.49 */
    const warmBaseM = new THREE.MeshLambertMaterial({ map: woodTex('#8a5326', '#5c3312', [1, 1]) });
    const warmRimM = M(0x6b3f1c, { r: 0.7 });
    const warmPadM = M(0xf2b63c, { r: 0.45, emissive: 0xff9c1e, ei: 0.36 });
    box(0.48, 0.07, 0.36, warmBaseM, 1.67, 0.935, 0.31, null, true, true);   // y 0.90..0.97
    box(0.50, 0.014, 0.38, warmRimM, 1.67, 0.975, 0.31);                    // lip
    for (let s = 0; s < 3; s++) {
      const wx = K.warmerX[s];
      const pad = cyl(0.066, 0.066, 0.012, warmPadM, wx, 0.981, K.warmerZ, null, 20);
      pad.receiveShadow = true;
      const pr = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.007, 8, 22), warmRimM);
      pr.rotation.x = Math.PI / 2; pr.position.set(wx, 0.986, K.warmerZ); scene.add(pr);
    }
    const warmSignTex = canvasTex(384, 64, (g, w, h) => {
      g.fillStyle = '#3a2716'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#c98f2b'; g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4);
      g.fillStyle = '#ffe7b3'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '900 40px Jua, "Noto Sans CJK KR", sans-serif';
      g.fillText('감튀 보관대', w / 2, h / 2 + 2);
    });
    const warmSign = new THREE.Mesh(new THREE.PlaneGeometry(0.40, 0.056), new THREE.MeshBasicMaterial({ map: warmSignTex }));
    warmSign.position.set(1.67, 0.938, 0.4925);
    scene.add(warmSign);

    /* patty meshes on the grill */
    for (let i = 0; i < 4; i++) {
      const pm = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.042, 14), M(0xd98f7b, { r: 0.8 }));
      pm.position.set(K.grillX[i], 0.99, K.grillZ);
      pm.visible = false;
      scene.add(pm);
      V.pattyMeshes.push(pm);
    }

    /* board group */
    resetBoardGroup();

    /* smoke sprites */
    V.smokeTex = canvasTex(64, 64, (g) => {
      const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30);
      gr.addColorStop(0, 'rgba(255,255,255,0.92)');
      gr.addColorStop(0.55, 'rgba(255,255,255,0.38)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    });
    for (let i = 0; i < 16; i++) {
      const m = new THREE.SpriteMaterial({ map: V.smokeTex, transparent: true, depthWrite: false, opacity: 0.5, color: 0xfff7e8 });
      const s = new THREE.Sprite(m); s.visible = false; scene.add(s); V.smokePool.push(s);
    }
  }

  function resetBoardGroup() {
    if (boardGroup) { scene.remove(boardGroup); }
    boardGroup = new THREE.Group();
    boardGroup.position.set(K.boardX, K.boardTop, K.boardZ);
    scene.add(boardGroup);
    V.boardGroup = boardGroup;
  }

  /* ---------------- burger layer builders ---------------- */
  function makeLayer(ing, isTop, quality) {
    const g = new THREE.Group();
    if (ing === 'bun') {
      if (isTop) {
        const dome = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), M(0xd88f3a, { r: 0.78 }));
        dome.scale.y = 0.62; g.add(dome);
        for (let i = 0; i < 9; i++) {
          const s = new THREE.Mesh(new THREE.SphereGeometry(0.0095, 6, 5), M(0xfff0d0, { r: 0.6 }));
          const a = i * 2.1, rr = 0.035 + (i % 3) * 0.026;
          s.position.set(Math.cos(a) * rr, 0.069 - rr * 0.42, Math.sin(a) * rr);
          s.scale.y = 0.55; g.add(s);
        }
      } else {
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.116, 0.05, 16), M(0xd88f3a, { r: 0.78 })); base.position.y = 0.025; g.add(base);
        const face = new THREE.Mesh(new THREE.CylinderGeometry(0.123, 0.123, 0.006, 16), M(0xf8dfb2, { r: 0.9 })); face.position.y = 0.05; g.add(face);
      }
    } else if (ing === 'patty') {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.118, 0.036, 16), M(quality === 'perfect' ? 0x8f4d26 : 0x7a421f, { r: 0.86 }));
      m.position.y = 0.02; g.add(m);
      for (let i = -1; i <= 1; i++) { const mk = box(0.19, 0.005, 0.016, M(0x472310, { r: 0.9 }), 0, 0.04, i * 0.052, g); mk.rotation.y = 0.7; }
    } else if (ing === 'cheese') {
      const m = box(0.24, 0.016, 0.24, M(0xffab12, { r: 0.5 }), 0, 0.01, 0, g); m.rotation.y = Math.PI / 4;
    } else if (ing === 'lettuce') {
      for (let k = 0; k < 3; k++) {
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.137 - k * 0.008, 0.14, 0.009, 10 + k * 2), M(k === 1 ? 0x7cc63f : 0x5fae31, { r: 0.85 }));
        disc.position.y = 0.006 + k * 0.008; disc.rotation.y = k * 0.9; disc.scale.x = 1 + (k === 0 ? 0.06 : 0); g.add(disc);
      }
    } else if (ing === 'tomato') {
      for (let k = 0; k < 2; k++) {
        const t = new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.108, 0.016, 12), M(0xd9342a, { r: 0.6 }));
        t.position.set(k ? 0.032 : -0.02, 0.011 + k * 0.012, k ? -0.02 : 0.014); g.add(t);
      }
    } else if (ing === 'pickle') {
      for (let k = 0; k < 3; k++) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.016, 8), M(0x7a9c33, { r: 0.55 }));
        p.position.set(-0.085 + k * 0.085, 0.01, (k - 1) * 0.036); p.rotation.y = k; g.add(p);
      }
    } else if (ing === 'bacon') {
      for (let k = 0; k < 2; k++) { const b = box(0.21, 0.018, 0.052, M(k ? 0xb84f2c : 0xc25a33, { r: 0.7 }), 0, 0.011, k ? 0.035 : -0.032, g); b.rotation.y = k ? 0.18 : -0.12; }
    } else if (ing === 'sauce') {
      const s = new THREE.Mesh(new THREE.CylinderGeometry(0.121, 0.121, 0.01, 16), M(0xd93c1c, { r: 0.35 })); s.position.y = 0.007; g.add(s);
    }
    return g;
  }
  function layerH(ing, isTop) {
    switch (ing) {
      case 'bun': return isTop ? 0.082 : 0.057;
      case 'patty': return 0.045;
      case 'cheese': return 0.024;
      case 'lettuce': return 0.03;
      case 'tomato': return 0.03;
      case 'pickle': return 0.024;
      case 'bacon': return 0.028;
      case 'sauce': return 0.014;
    }
    return 0.03;
  }
  function isTopBun(ing, idx) { return ing === 'bun' && idx > 0; }
  function stackHeight(stack, upto) {
    let h = 0;
    for (let i = 0; i < upto; i++) h += layerH(stack[i].ing, isTopBun(stack[i].ing, i));
    return h;
  }
  function rebuildBoardVisual() {
    resetBoardGroup();
    let y = 0;
    const st = G.board.stack;
    for (let i = 0; i < st.length; i++) {
      const top = isTopBun(st[i].ing, i);
      const lay = makeLayer(st[i].ing, top, st[i].q);
      lay.position.set(0, y, 0);
      boardGroup.add(lay);
      y += layerH(st[i].ing, top);
    }
  }
  function addLayerVisual(ing, idx, quality) {
    const st = G.board.stack;
    const top = isTopBun(ing, idx);
    const y = stackHeight(st, idx);
    const lay = makeLayer(ing, top, quality);
    lay.position.set(0, y, 0);
    lay.userData.pop = 0;
    boardGroup.add(lay);
  }

  function makeCarton() {
    const g = new THREE.Group();
    box(0.12, 0.135, 0.06, M(0xd93a30, { r: 0.65 }), 0, 0.068, 0, g);
    box(0.122, 0.032, 0.062, M(0xfff3dc, { r: 0.8 }), 0, 0.08, 0, g);
    for (let i = 0; i < 6; i++) {
      const f = box(0.016, 0.085, 0.016, M(0xf5c23c, { r: 0.7 }), -0.04 + i * 0.016, 0.16, (i % 2 ? 0.01 : -0.01), g);
      f.rotation.z = (i - 2.5) * 0.07;
    }
    return g;
  }
  function makeTrayCola() {
    const g = new THREE.Group();
    cyl(0.044, 0.034, 0.11, M(0xfff6e6, { r: 0.55 }), 0, 0.055, 0, g, 14);
    cyl(0.045, 0.04, 0.036, M(0xd8483a, { r: 0.55 }), 0, 0.068, 0, g, 14);
    cyl(0.006, 0.006, 0.1, M(0xe04a3a, { r: 0.5 }), 0.016, 0.15, 0, g, 6).rotation.z = -0.2;
    return g;
  }

  /* ---------------- people ---------------- */
  const SKINS = [0xf7cfa8, 0xf1bb8f, 0xe3a474, 0xffd9b8];
  const HAIRS = [0x2f221a, 0x4a3222, 0x1f1a17, 0x6b4526, 0x8a5e34];
  const CLOTHS = [0x6aa84f, 0x4a86c8, 0xd96a4a, 0xe0b23c, 0x8a6cc2, 0x4fa8a0, 0xd9739a, 0x6f7a86];
  const HATS = [0xf2c230, 0xe2554a, 0x4a86c8, 0x5aab5a, 0xe08a2c, 0x8a6cc2, 0x2f3a4a, 0xf0ead8];
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function randomLook() {
    const beanie = Math.random() < 0.45;
    return { skin: pick(SKINS), cloth: pick(CLOTHS), hat: beanie ? pick(HATS) : pick(HAIRS), accent: pick(HATS), hatStyle: beanie ? 'beanie' : 'hair' };
  }
  const STAFF_LOOK = {
    grill: { skin: 0xf1bb8f, cloth: 0xf4f0e6, hat: 0xe0673a, apron: 0xe0673a, hatStyle: 'chef' },
    fry: { skin: 0xe3a474, cloth: 0xf4f0e6, hat: 0xd99a16, apron: 0xd99a16, hatStyle: 'chef' },
    assemble: { skin: 0xf7cfa8, cloth: 0xf4f0e6, hat: 0x4a9d4f, apron: 0x4a9d4f, hatStyle: 'chef' },
    counter: { skin: 0xf1bb8f, cloth: 0xf4f0e6, hat: 0x3d7fd1, apron: 0x3d7fd1, hatStyle: 'chef' },
  };
  function makePerson(look) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.3, 3, 10), M(look.cloth, { r: 0.9 }));
    body.position.y = 1.22; body.castShadow = true; g.add(body);
    if (look.apron) box(0.3, 0.34, 0.03, M(look.apron, { r: 0.9 }), 0, 1.2, 0.16, g);
    else {
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.028, 8, 20), M(look.accent == null ? 0xfff3dc : look.accent, { r: 0.85 }));
      collar.rotation.x = Math.PI / 2; collar.position.y = 1.44; g.add(collar);
      box(0.30, 0.035, 0.02, M(0x5a4632, { r: 0.8 }), 0, 1.06, 0.165, g);
    }
    const arms = [];
    for (const s of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.22, 2, 6), M(look.cloth, { r: 0.9 }));
      arm.position.set(s * 0.225, 1.24, 0.02); arm.rotation.z = s * -0.18; g.add(arm); arms.push(arm);
    }
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 12), M(look.skin, { r: 0.72 }));
    head.position.y = 1.62; head.castShadow = true; g.add(head);
    if (look.hatStyle === 'chef') {
      const hb = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.17, 0.11, 16), M(0xffffff, { r: 0.9 })); hb.position.y = 1.85; g.add(hb);
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), M(0xffffff, { r: 0.95 })); puff.position.y = 1.96; puff.scale.y = 0.72; g.add(puff);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.178, 0.174, 0.045, 16), M(look.hat, { r: 0.7 })); band.position.y = 1.82; g.add(band);
    } else if (look.hatStyle === 'beanie') {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.202, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), M(look.hat, { r: 0.92 })); cap.position.y = 1.675; g.add(cap);
      const brim = new THREE.Mesh(new THREE.TorusGeometry(0.188, 0.028, 6, 16), M(look.hat, { r: 0.92 })); brim.rotation.x = Math.PI / 2; brim.position.y = 1.71; g.add(brim);
    } else {
      const hair = new THREE.Mesh(new THREE.SphereGeometry(0.205, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.52), M(look.hat, { r: 0.95 })); hair.position.y = 1.665; g.add(hair);
      const bang = box(0.26, 0.055, 0.05, M(look.hat, { r: 0.95 }), 0, 1.765, 0.15, g); bang.rotation.x = 0.3;
    }
    const dark = M(0x2a1c12, { r: 0.4 });
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), dark); e.position.set(s * 0.068, 1.615, 0.172); e.scale.z = 0.6; g.add(e);
      const hl = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 5), new THREE.MeshBasicMaterial({ color: 0xffffff })); hl.position.set(s * 0.068 + 0.01, 1.626, 0.186); g.add(hl);
      const bl = new THREE.Mesh(new THREE.CircleGeometry(0.03, 12), new THREE.MeshBasicMaterial({ color: 0xff9b8f, transparent: true, opacity: 0.6 }));
      bl.position.set(s * 0.115, 1.558, 0.15); bl.rotation.y = s * 0.55; g.add(bl);
    }
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.012, 6, 14, Math.PI), dark);
    smile.position.set(0, 1.556, 0.172); smile.rotation.z = Math.PI; g.add(smile);
    g.userData.arms = arms;
    return g;
  }

  /* ---------------- smoke & flyers ---------------- */
  function spawnSmoke(x, y, z, scale) {
    let s = V.smokePool.pop();
    if (!s) return;
    s.visible = true;
    s.position.set(x + rnd(-0.03, 0.03), y, z + rnd(-0.03, 0.03));
    const sc = scale || rnd(0.16, 0.24);
    s.scale.set(sc, sc, 1);
    s.material.opacity = 0.34;
    s.userData.life = 0; s.userData.max = rnd(0.7, 1.1); s.userData.vy = rnd(0.42, 0.62); s.userData.vx = rnd(-0.06, 0.06); s.userData.s0 = sc;
    V.smokes.push(s);
  }
  function updateSmoke(dt, active) {
    for (let i = V.smokes.length - 1; i >= 0; i--) {
      const s = V.smokes[i], u = s.userData;
      u.life += dt;
      const k = u.life / u.max;
      if (k >= 1) { s.visible = false; V.smokes.splice(i, 1); V.smokePool.push(s); continue; }
      s.position.y += u.vy * dt; s.position.x += u.vx * dt;
      const sc = u.s0 * (1 + k * 1.5);
      s.scale.set(sc, sc, 1);
      s.material.opacity = 0.34 * (1 - k);
    }
  }
  function flyTo(obj, to, dur, cb, scaleTo) {
    V.flyers.push({ obj: obj, from: obj.position.clone(), to: to.clone(), t: 0, dur: dur, cb: cb, s0: obj.scale.x, s1: scaleTo == null ? obj.scale.x : scaleTo });
  }
  function updateFlyers(dt) {
    for (let i = V.flyers.length - 1; i >= 0; i--) {
      const f = V.flyers[i];
      f.t += dt;
      const k = clamp(f.t / f.dur, 0, 1), e = k * k * (3 - 2 * k);
      f.obj.position.lerpVectors(f.from, f.to, e);
      f.obj.position.y += Math.sin(k * Math.PI) * 0.14;
      const s = lerp(f.s0, f.s1, e);
      f.obj.scale.setScalar(Math.max(0.001, s));
      if (k >= 1) { V.flyers.splice(i, 1); if (f.cb) f.cb(); }
    }
  }

  /* ============================================================
     CAMERA
     ============================================================ */
  /* v7: overview = 매장 전체 보기 카메라 — 천장 가까이 높이·뒤로 빼서 매장 전체(그릴·조립·튀김·보관대·콜라·카운터·알바·손님)를 한 화면에 내려다본다 */
  const CAM = {
    overview: { p: new THREE.Vector3(0, 2.42, 3.15), l: new THREE.Vector3(0, 0.80, -0.55) },
    grill: { p: new THREE.Vector3(-0.76, 1.42, 0.98), l: new THREE.Vector3(-1.10, 0.99, 0.14) },
    assemble: { p: new THREE.Vector3(-0.15, 1.70, 1.45), l: new THREE.Vector3(-0.15, 0.98, 0.22) },
    fry: { p: new THREE.Vector3(1.12, 1.38, 1.05), l: new THREE.Vector3(1.12, 0.99, 0.25) },
    serve: { p: new THREE.Vector3(0.32, 1.36, 0.32), l: new THREE.Vector3(0.30, 1.02, -1.2) },
  };
  const FOV = { overview: 60, station: 56 };
  let camFocus = 'overview';
  let lastStation = 'grill';
  const camCur = { p: CAM.overview.p.clone(), l: CAM.overview.l.clone() };
  function setFocus(name, silent) {
    if (!CAM[name]) return;
    if (name !== 'overview') lastStation = name;
    G.lastStation = lastStation;
    camFocus = name;
    document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t.dataset.f === camFocus));
    const ov = camFocus === 'overview';
    if (EL.btnFull) {
      EL.btnFull.classList.toggle('on', ov);
      EL.btnFull.setAttribute('aria-pressed', ov ? 'true' : 'false');
      EL.btnFull.setAttribute('aria-label', ov ? '매장 전체 보기 끄기' : '매장 전체 보기');
      EL.btnFull.title = ov ? '매장 전체 보기 끄기' : '매장 전체 보기';
    }
    document.body.classList.toggle('overview', ov);
    if (!silent) sfx('click');
    updateRecipeStrip(true);
    updateHUD();
    updateAnchors();
  }
  /* v7: 오른쪽 위 ⛶ 버튼 = 매장 전체 보기(overview) 토글 (브라우저 전체화면 아님) */
  function toggleOverview() {
    if (!G.started) return;
    if (camFocus === 'overview') setFocus(lastStation || 'grill');
    else setFocus('overview');
  }
  function updateCamera(dt) {
    const tgt = CAM[camFocus] || CAM.overview;
    const k = 1 - Math.exp(-dt * 6);
    camCur.p.lerp(tgt.p, k); camCur.l.lerp(tgt.l, k);
    camera.position.set(camCur.p.x + Math.sin(clockT * 0.8) * 0.01, camCur.p.y + Math.sin(clockT * 1.25) * 0.006, camCur.p.z);
    camera.lookAt(camCur.l.x, camCur.l.y, camCur.l.z);
    const wantFov = camFocus === 'overview' ? FOV.overview : FOV.station;
    if (Math.abs(camera.fov - wantFov) > 0.01) {
      camera.fov += (wantFov - camera.fov) * k;
      if (Math.abs(camera.fov - wantFov) < 0.05) camera.fov = wantFov;
      camera.updateProjectionMatrix();
    }
  }

  /* ============================================================
     ANCHORS / BUBBLES / CHIPS
     ============================================================ */
  const ANCHORS = [];
  const _v3 = new THREE.Vector3();
  function addAnchor(el, x, y, z, show, top, safe) {
    ANCHORS.push({ el: el, pos: new THREE.Vector3(x, y, z), show: show, top: !!top, safe: !!safe });
  }
  function addDynAnchor(el, getPos, show, top, ref) {
    ANCHORS.push({ el: el, getPos: getPos, show: show, top: !!top, ref: ref || null });
  }
  /* 하단 탭(아이폰 safe-area 포함)의 실제 윗선을 재서 — 버튼·말풍선·칩이 탭에 가리지 않는 기준선으로 사용 */
  function tabsTopNow() {
    const h = window.innerHeight, fs = fsNow();
    const r = EL.tabs ? EL.tabs.getBoundingClientRect() : null;
    return (r && r.height > 0 && r.top < h) ? r.top : h - fs * 3.3;
  }
  function dockBottomPad() {
    const fs = fsNow();
    return Math.max(fs * 2.4, window.innerHeight - tabsTopNow() + fs * 0.32);
  }
  function updateAnchors() {
    const w = window.innerWidth, h = window.innerHeight;
    const fs = parseFloat(document.documentElement.style.fontSize) || 16;
    const tabTop = tabsTopNow();
    for (const a of ANCHORS) {
      let show = true;
      if (a.show) { try { show = !!a.show(); } catch (e) { show = false; } }
      if (!show) { if (a.el.style.display !== 'none') a.el.style.display = 'none'; continue; }
      let p;
      if (a.getPos) { try { p = a.getPos(); } catch (e) { p = null; } if (!p) { a.el.style.display = 'none'; continue; } }
      else p = a.pos;
      if (p.screen) {
        // 화면 고정 도킹 (알림·서빙 버튼이 다른 UI를 가리지 않는 자리)
        const ew = a.el.offsetWidth || 0, eh = a.el.offsetHeight || 0;
        let sx = p.left != null ? p.left : (p.right != null ? w - p.right - ew : (p.cx != null ? p.cx - ew / 2 : 0));
        let sy = p.top != null ? p.top : (p.bottom != null ? h - p.bottom - eh : (p.cy != null ? p.cy - eh / 2 : 0));
        if (a.el.style.display === 'none') a.el.style.display = '';
        a.el.style.transform = 'translate(' + sx.toFixed(1) + 'px,' + sy.toFixed(1) + 'px)';
        continue;
      }
      _v3.set(p.x, p.y, p.z).project(camera);
      if (_v3.z > 1 || _v3.z < -1) { a.el.style.display = 'none'; continue; }
      if (a.el.style.display === 'none') a.el.style.display = '';
      let x = (_v3.x * 0.5 + 0.5) * w, y = (-_v3.y * 0.5 + 0.5) * h;
      if (a.ref && a.ref.w) {
        const hw = a.ref.w / 2 + 4, hh = a.ref.h / 2 + 2;
        const topY = fs * (a.ref.top || 5.1), botY = tabTop - 3;
        x = clamp(x, hw + 4, w - hw - 4);
        y = clamp(y, topY + hh, Math.max(topY + hh, botY - hh));
      } else if (a.safe) {
        const hw = fs * 1.3 + 4, hh = fs * 1.3;
        const topY = fs * 5.1, botY = tabTop - 3;
        x = clamp(x, hw + 2, w - hw - 2);
        y = clamp(y, topY + hh, Math.max(topY + hh, botY - hh));
      }
      a.el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) translate(-50%,' + (a.top ? '-100%' : '-50%') + ')';
    }
  }

  let RING_GRILL = [], RING_FRY = [], BIN_EL = {}, TAB_EL = {};
  let WSLOT_EL = [];
  let BUB = [];

  function buildAnchors() {
    RING_GRILL = Array.from(document.querySelectorAll('.gslot'));
    RING_FRY = Array.from(document.querySelectorAll('.fbask'));
    WSLOT_EL = Array.from(document.querySelectorAll('.wslot'));
    document.querySelectorAll('.bin').forEach(b => { BIN_EL[b.dataset.ing] = b; });
    TAB_EL = {};
    document.querySelectorAll('.tab').forEach(t => { TAB_EL[t.dataset.f] = t; });
    BUB = [EL.bub0].map(el => ({ el: el, key: null, bar: null }));

    // Station-scoped buttons: only the active bottom tab's controls are shown.
    const atGrill = () => G.started && camFocus === 'grill';
    const atAssemble = () => G.started && camFocus === 'assemble';
    const atFry = () => G.started && camFocus === 'fry';
    for (let i = 0; i < 4; i++) addAnchor(RING_GRILL[i], K.grillX[i], 0.992, K.grillZ, atGrill);
    for (let i = 0; i < 2; i++) addAnchor(RING_FRY[i], K.fryX[i], 1.06, K.fryZ, atFry);
    for (const b of K.bins) addAnchor(BIN_EL[b.ing], b.x, 1.14, b.z + 0.035, atAssemble);
    addAnchor(EL.btnCola, K.colaX, 1.40, K.colaZ, () => G.started && camFocus === 'serve' && !!G.up.menuCola, false, true);
    // 서빙 버튼은 하단 탭 바로 위 화면 중앙에 고정 — iPhone safe-area에서도 탭에 절대 가리지 않음
    addDynAnchor(EL.btnServe, () => {
      if (!G.started || camFocus !== 'serve') return null;
      return { screen: true, cx: window.innerWidth / 2, bottom: dockBottomPad() };
    }, () => G.started && camFocus === 'serve');
    // 감튀 보관대 슬롯: 튀김 탭에서는 보관대 위에, 서빙 탭에서는 담긴 감튀만 서빙 버튼 옆에 표시
    for (let s = 0; s < 3; s++) {
      addDynAnchor(WSLOT_EL[s], () => {
        if (camFocus === 'fry') return { x: K.warmerX[s], y: K.warmerPadY, z: K.warmerZ };
        if (camFocus === 'serve' && G.warmer[s]) {
          const fs = fsNow(), w = window.innerWidth;
          const bw = EL.btnServe.offsetWidth || fs * 5.2;
          const cx = w / 2 - bw / 2 - fs * 0.55 - fs * 1.25 - (2 - s) * fs * 2.62;
          return { screen: true, cx: cx, bottom: dockBottomPad() };
        }
        return null;
      }, () => G.started && (camFocus === 'fry' || (camFocus === 'serve' && !!G.warmer[s])));
    }
    V.plateBtnEl = document.querySelector('.bin[data-ing="patty"]');
    addAnchor(V.plateBtnEl, K.plateX, 1.06, K.plateZ + 0.035, () => G.started && (camFocus === 'assemble' || camFocus === 'grill'), false, true);

    // 주문 말풍선은 탭별로 비어 있는 자리에 고정 (튀김·서빙·전체 보기=왼쪽 아래, 그릴=오른쪽 위)
    addDynAnchor(BUB[0].el, () => {
      const o = G.queue[0]; if (!o || !o.obj) return null;
      const fs = fsNow();
      if (camFocus === 'fry' || camFocus === 'serve' || camFocus === 'overview') return { screen: true, left: 8, bottom: dockBottomPad() };
      return { screen: true, right: 6, top: fs * 3.2 };
    }, () => G.started && camFocus !== 'assemble' && !!G.queue[0] && !!G.queue[0].obj);
    const chipEls = { grill: EL.chipGrill, fry: EL.chipFry, assemble: EL.chipAssemble, counter: EL.chipCounter };
    // per-role offsets so the right-side 튀김 / 카운터 chips don't sit on top of each other
    const chipOff = { grill: [0.30, 1.36], assemble: [0.30, 1.36], fry: [0.20, 1.52], counter: [0.30, 1.18] };
    // each staff chip belongs to its own station tab (serve tab = counter staff)
    const chipStation = { grill: 'grill', assemble: 'assemble', fry: 'fry', counter: 'serve' };
    for (const role of STAFF_ORDER) {
      const chip = chipEls[role];
      const off = chipOff[role] || [0.30, 1.36];
      chip._ref = { w: 0, h: 0, top: 5.6 };
      addDynAnchor(chip, () => {
        const c = V.staff[role]; if (!c) return null;
        const p = c.group.position;
        return { x: p.x + off[0], y: off[1], z: p.z + 0.04 };
      }, () => G.started && !!V.staff[role] && camFocus === chipStation[role], false, chip._ref);
    }
  }

  /* v6: 주문 카드 단품/세트 태그 — 클래식 버거 ₩5,500 과 ₩8,000 이 한눈에 구분되게 */
  function orderTagHTML(o) {
    if (o.fries && o.cola) return '<span class="btag full">풀 세트</span>';
    if (o.fries) return '<span class="btag set">감튀 세트</span>';
    if (o.cola) return '<span class="btag set">콜라 세트</span>';
    return '<span class="btag solo">단품</span>';
  }
  function bubbleHTML(o) {
    const m = MENUS[o.menu];
    let html = '<div class="frow"><span class="bname">' + m.name + '</span><span class="bprice">' + fmtW(o.total) + '</span></div>' +
      '<div class="btagRow">' + orderTagHTML(o) + '</div>' +
      '<div class="bicons"><span class="bic">' + m.emoji + '</span>' + (o.fries ? '<span class="bic">🍟</span>' : '') + (o.cola ? '<span class="bic">🥤</span>' : '') + '</div>' +
      '<div class="bpat"><i></i></div>';
    if (G.queue.length > 1) {
      const nexts = G.queue.slice(1).map(q => MENUS[q.menu].emoji + (q.fries ? '🍟' : '') + (q.cola ? '🥤' : '')).join(' · ');
      html += '<div class="bnext">다음 손님: ' + nexts + '</div>';
    }
    return html;
  }
  function queueSig() {
    return G.queue.map(q => q.id + (q.fries ? 'f' : '') + (q.cola ? 'c' : '')).join(',');
  }
  function refreshBubbles() {
    const b = BUB[0];
    const o = G.queue[0];
    if (!o) { b.key = null; b.bar = null; if (b.el) { if (b.el.style.display !== 'none') b.el.style.display = 'none'; } return; }
    const key = o.id + '|' + queueSig();
    if (b.key !== key) {
      b.key = key;
      b.el.style.display = '';
      b.el.innerHTML = bubbleHTML(o);
      b.bar = b.el.querySelector('.bpat i');
      b.w = b.el.offsetWidth; b.h = b.el.offsetHeight;
    }
  }

  /* ============================================================
     GAME LOGIC
     ============================================================ */
  const custObjs = new Map();

  function activeOrder() { return G.queue[0] || null; }
  function recipeOf(o) { return MENUS[o.menu].recipe; }
  function grillActiveCount() { return 2 + (G.up.grillSlots ? 2 : 0); }
  function fryActiveCount() { return 1 + (G.up.frySlots ? 1 : 0); }

  function genOrder() {
    const pool = ['classic'];
    if (G.up.menuBacon) pool.push('bacon');
    if (G.up.menuDouble) pool.push('double');
    let menu = 'classic';
    if (pool.length > 1) {
      const premP = isBranch2() ? 0.66 : 0.5; // 2호점: 고가 메뉴 주문이 더 자주 들어옴
      if (Math.random() < premP) menu = pool[1 + Math.floor(Math.random() * (pool.length - 1))];
    }
    const bias = Math.min(0.22, (G.day - 1) * 0.04) + (isBranch2() ? 0.12 : 0);
    const wantFries = Math.random() < 0.58 + bias;
    const wantCola = G.up.menuCola ? Math.random() < 0.46 + bias : false;
    const total = priceAt(MENUS[menu].price) + (wantFries ? priceAt(FRIES.price) : 0) + (wantCola ? priceAt(COLA.price) : 0);
    const maxPat = Math.max(30, 48 - (G.day - 1) * 2);
    return { id: ++G.orderSeq, menu: menu, fries: wantFries, cola: wantCola, total: total, pat: maxPat, maxPat: maxPat, state: 'wait', face: randomLook(), obj: null };
  }

  function spawnCustomer() {
    if (G.queue.length >= CFG.maxQueue) return;
    const o = genOrder();
    const idx = G.queue.length;
    const g = makePerson(o.face);
    const px = K.custPos[idx][0] + 1.6, pz = K.custPos[idx][1] - 0.5;
    g.position.set(px, 0, pz);
    g.scale.setScalar(0.01);
    scene.add(g);
    const c = { order: o, group: g, state: 'wait', t: 0, anim: 0, seed: Math.random() * 6, leaveT: 0 };
    o.obj = c;
    custObjs.set(o.id, c);
    G.queue.push(o);
    refreshBubbles();
    sfx('bell');
    saveThrottled(900);
  }

  function timeoutCustomer(idx) {
    const o = G.queue[idx]; if (!o) return;
    G.queue.splice(idx, 1);
    G.combo = 0;
    G.statsDay.missed++;
    const c = custObjs.get(o.id);
    if (c) { c.state = 'angry'; c.anim = 0; c.leaveT = 0.9; floatTextWorld(c.group.position.x, 2.0, c.group.position.z, '😡 놓쳤다!', 'bad'); }
    sfx('bad');
    toast('손님이 화나서 가버렸어요… COMBO 초기화!');
    refreshBubbles();
    if (idx === 0) onFrontChanged();
    saveThrottled(300);
  }

  function onFrontChanged() {
    G.staffT.assemble = 0;
    G.staffT.serve = 0;
    if (G.cola.pouring) G.cola.pouring = false;
    if (G.board.stack.length && G.board.for !== 'delivery') {
      clearBoard(false);
      toast('주문이 바뀌어 보드를 비웠어요 🧽');
    }
    const o = activeOrder();
    if (o && G.tray.burger && G.tray.burger.menu !== o.menu && !G.tray.burger.deliv) {
      toast('트레이 버거가 새 주문과 달라요 — 🧹로 비우세요');
    }
    refreshBubbles();
    updateRecipeStrip();
  }

  /* v5: 재료비 — 재료를 쓸 때마다 잔고에서 차감 (잔고가 모자라도 조리는 계속 가능: 마이너스 허용) */
  function chargeIng(kind) {
    const cost = ING_COST[kind] || 0;
    if (!cost) return 0;
    G.cash -= cost;
    G.statsDay.ingCost = (G.statsDay.ingCost || 0) + cost;
    saveThrottled(300); // v6: 재료를 쓸 때마다 진행 스냅샷 저장
    return cost;
  }

  /* ---------- patty / grill ---------- */
  function tickPatty(slot, i, dt) {
    const p = slot.patty; if (!p || p.phase === 'burnt') return;
    const byStaff = p.by === 'staff' && G.staff.grill.hired;
    if (byStaff) {
      const lv = G.staff.grill.lv;
      const sideTime = 2.65 - 0.3 * (lv - 1);
      p.p += dt / sideTime;
      if (p.phase === 'A') {
        if (p.p >= 0.72) { p.phase = 'B'; p.perfA = true; p.p = 0; bounceStaff('grill'); }
      } else if (p.phase === 'B') {
        if (p.p >= 0.72) {
          if (G.plate.length < CFG.maxPlate) {
            G.plate.push({ quality: 'perfect' });
            slot.patty = null;
            bounceStaff('grill');
            flashFloat(K.grillX[i], 1.15, K.grillZ, '+패티', 'perfect');
          } else p.p = 0.72;
        }
      }
    } else {
      const sideTime = CFG.cookSide * CFG.grillSpeedMul[G.up.grillSpeed];
      p.p += dt / sideTime;
      if (p.p >= CFG.burnAt) {
        p.phase = 'burnt'; p.p = 1; p.burnt = true;
        sfx('burn');
        toast('탄 패티가 생겼어요! 탭해서 버리세요 🔥');
      }
    }
  }

  function tapGrill(i) {
    if (isPaused()) return;
    if (i >= grillActiveCount()) { toast('잠긴 칸이에요 — 상점에서 그릴 칸을 확장하세요!'); sfx('bad'); return; }
    const slot = G.grill.slots[i], p = slot.patty;
    if (!p) {
      slot.patty = { phase: 'A', p: 0, perfA: false, by: 'player' };
      chargeIng('patty');
      sfx('frystart');
      spawnSmoke(K.grillX[i], 1.14, K.grillZ, 0.09);
      return;
    }
    if (p.phase === 'burnt') {
      slot.patty = null;
      sfx('trash');
      for (let k = 0; k < 3; k++) spawnSmoke(K.grillX[i], 1.1 + k * 0.08, K.grillZ, 0.11);
      toast('탄 패티를 버렸어요 🗑');
      return;
    }
    if (p.phase === 'A') {
      if (p.p < CFG.flipMin) { toast('아직 앞면이 안 익었어요! 조금만 더 🔥'); sfx('bad'); return; }
      const perfect = p.p >= CFG.flipWin[0] && p.p <= CFG.flipWin[1];
      p.phase = 'B'; p.p = 0; p.perfA = perfect; p.by = 'player';
      if (perfect) { sfx('perfect'); flashFloat(K.grillX[i], 1.15, K.grillZ, '완벽 뒤집기!', 'perfect'); }
      else { sfx('flip'); }
      spawnSmoke(K.grillX[i], 1.14, K.grillZ, 0.09);
      return;
    }
    if (p.phase === 'B') {
      if (p.p < CFG.plateMin) { toast('아직 뒷면이 덜 익었어요! 조금만 더 🔥'); sfx('bad'); return; }
      if (G.plate.length >= CFG.maxPlate) { toast('웜 플레이트가 가득 찼어요!'); sfx('bad'); return; }
      const perfect = p.perfA && p.p >= CFG.plateWin[0] && p.p <= CFG.plateWin[1];
      G.plate.push({ quality: perfect ? 'perfect' : 'good' });
      slot.patty = null;
      if (perfect) { sfx('perfect'); flashFloat(K.grillX[i], 1.15, K.grillZ, '완벽 패티!', 'perfect'); }
      else { sfx('plate'); flashFloat(K.grillX[i], 1.15, K.grillZ, '+패티', ''); }
      spawnSmoke(K.grillX[i], 1.14, K.grillZ, 0.09);
    }
  }

  /* ---------- fryer ---------- */
  function tickBasket(bk, i, dt) {
    if (bk.st !== 'frying') return;
    const byStaff = bk.by === 'staff' && G.staff.fry.hired;
    if (byStaff) {
      const lv = G.staff.fry.lv;
      bk.p += dt / (2.35 - 0.25 * (lv - 1));
      if (bk.p >= 0.8) {
        if (G.tray.fries < 2) { addTrayFries(true); bk.st = 'empty'; bk.p = 0; bounceStaff('fry'); }
        else bk.p = 0.8;
      }
    } else {
      bk.p += dt / (CFG.fryTime * CFG.frySpeedMul[G.up.frySpeed]);
      if (bk.p >= CFG.fryBurnAt) {
        bk.st = 'burnt'; bk.p = 1;
        sfx('burn');
        toast('탄 감튀가 생겼어요! 탭해서 버리세요 🔥');
      }
    }
  }

  function tapFry(i) {
    if (isPaused()) return;
    if (i >= fryActiveCount()) { toast('잠긴 바구니예요 — 상점에서 바구니를 확장하세요!'); sfx('bad'); return; }
    const bk = G.fry.baskets[i];
    if (bk.st === 'empty') {
      bk.st = 'frying'; bk.p = 0; bk.by = 'player'; bk.perf = false;
      chargeIng('fries');
      sfx('frystart');
      return;
    }
    if (bk.st === 'burnt') {
      bk.st = 'empty'; bk.p = 0;
      sfx('trash');
      for (let k = 0; k < 3; k++) spawnSmoke(K.fryX[i], 1.12 + k * 0.08, K.fryZ, 0.11);
      toast('탄 감튀를 버렸어요 🗑');
      return;
    }
    if (bk.st === 'frying') {
      if (bk.p < CFG.fryMin) { toast('아직 덜 튀겨졌어요! 조금만 더 ♨️'); sfx('bad'); return; }
      const perfect = bk.p >= CFG.fryWin[0] && bk.p <= CFG.fryWin[1];
      const placed = placeCookedFries(perfect);
      if (!placed) { toast('트레이도 보관대도 가득 찼어요!'); sfx('bad'); return; }
      bk.st = 'empty'; bk.p = 0;
      if (placed === 'warmer') { toast('🍟 트레이에 감튀가 있어서 보관대에 담았어요'); sfx('frylift'); }
      else if (perfect) { sfx('perfect'); flashFloat(K.fryX[i], 1.2, K.fryZ, '바삭 완벽!', 'perfect'); }
      else sfx('frylift');
    }
  }
  /* 튀긴 감튀 놓기: 트레이가 비어 있으면 트레이로, 이미 감튀가 있으면 보관대로 */
  function placeCookedFries(perfect) {
    if (G.tray.fries === 0) { addTrayFries(perfect); return 'tray'; }
    const slot = G.warmer.indexOf(null);
    if (slot >= 0) { addWarmerFries(slot, perfect); return 'warmer'; }
    if (G.tray.fries < 2) { addTrayFries(perfect); return 'tray'; }
    return null;
  }
  function addTrayFries(perfect) {
    G.tray.fries++;
    if (perfect) G.tray.fryPerfect = true;
    const g = makeCarton();
    const i = V.cartons.length;
    const tx = K.trayFries[0], tz = K.trayFries[1] - i * 0.07;
    g.position.set(tx, K.trayTop, tz);
    g.scale.setScalar(0.01);
    scene.add(g);
    V.cartons.push(g);
    flyTo(g, new THREE.Vector3(tx, K.trayTop, tz), 0.3, null, 1);
  }
  function addWarmerFries(slot, perfect) {
    G.warmer[slot] = { perfect: !!perfect };
    const g = makeCarton();
    const wx = K.warmerX[slot], wz = K.warmerZ;
    g.position.set(wx, K.warmerTop, wz);
    g.scale.setScalar(0.01);
    scene.add(g);
    V.warmerMeshes[slot] = g;
    flyTo(g, new THREE.Vector3(wx, K.warmerTop, wz), 0.26, null, 0.95);
  }
  function clearWarmer() {
    for (let s = 0; s < 3; s++) {
      if (V.warmerMeshes[s]) { removeObjFromScene(V.warmerMeshes[s]); V.warmerMeshes[s] = null; }
    }
    G.warmer = [null, null, null];
  }
  function tapWarmer(slot) {
    if (isPaused()) return;
    const held = G.warmer[slot];
    if (!held) { toast('빈 보관 칸이에요 — 남는 감튀는 여기에 담겨요'); sfx('bad'); return; }
    if (G.tray.fries >= 2) { toast('트레이가 가득 차서 옮길 수 없어요!'); sfx('bad'); shakeEl(WSLOT_EL[slot]); return; }
    G.warmer[slot] = null;
    if (V.warmerMeshes[slot]) { removeObjFromScene(V.warmerMeshes[slot]); V.warmerMeshes[slot] = null; }
    addTrayFries(held.perfect);
    sfx('frylift');
    toast('🍟 보관대 → 트레이로 옮겼어요');
    saveThrottled(300);
  }

  /* ---------- cola ---------- */
  function tapCola() {
    if (isPaused()) return;
    if (!G.up.menuCola) { toast('상점에서 콜라 판매를 해금하세요!'); sfx('bad'); return; }
    const o = cookTarget();
    if (!o) { toast(G.delivery ? '🛵 배달 주문을 열고 배달 조리를 시작하면 콜라도 따를 수 있어요' : '기다리는 손님이 없어요'); sfx('bad'); return; }
    if (!o.cola) { toast(isDelivOrder(o) ? '이번 배달 주문에는 콜라가 없어요' : '이번 주문에는 콜라가 없어요'); sfx('bad'); return; }
    if (isDelivOrder(o) && G.delivery.bag.cola >= 1) { toast('콜라가 이미 포장됐어요'); sfx('bad'); return; }
    if (G.tray.cola >= 1) { toast('콜라가 이미 트레이에 있어요'); sfx('bad'); return; }
    if (G.cola.pouring) return;
    G.cola.pouring = true; G.cola.p = 0; G.cola.by = 'player'; G.cola.time = CFG.colaTime;
    chargeIng('cola');
    sfx('fizz');
  }
  function startColaByStaff() {
    G.cola.pouring = true; G.cola.p = 0; G.cola.by = 'staff';
    G.cola.time = Math.max(0.55, CFG.colaTime * (1 - 0.09 * (G.staff.counter.lv - 1)));
    chargeIng('cola');
  }
  function finishCola() {
    G.cola.pouring = false; G.cola.p = 0;
    if (G.tray.cola < 2) {
      G.tray.cola++;
      const g = makeTrayCola();
      g.position.set(K.trayCola[0], K.trayTop, K.trayCola[1]);
      g.scale.setScalar(0.01);
      scene.add(g);
      V.trayCola = g;
      flyTo(g, new THREE.Vector3(K.trayCola[0], K.trayTop, K.trayCola[1]), 0.28, null, 1);
    }
    sfx('fizz');
    bounceStaff('counter');
  }

  /* ---------- assembly ---------- */
  /* v5: 지금 조리 중인 주문 — 배달 조리(prep) 중이거나 배달 보드를 쌓는 중이면 배달 주문, 아니면 앞손님 주문 */
  function isDelivOrder(o) { return !!(o && G.delivery && o === G.delivery); }
  function cookTarget() {
    const d = G.delivery;
    if (d) {
      if (G.board.for === 'delivery' && G.board.stack.length > 0) return d;
      if (G.board.for === 'dine' && G.board.stack.length > 0) return activeOrder();
      if (d.prep && !d.bag.burger) return d;
    }
    return activeOrder();
  }
  function placeIng(ing, by) {
    const o = cookTarget();
    if (!o) {
      if (by === 'player') {
        if (G.board.stack.length > 0 && G.board.for === 'delivery' && !G.delivery) { clearBoard(false); return false; }
        toast(G.delivery ? '🛵 배달 주문을 열고 [포장 담기]를 누르면 배달 조리가 시작돼요' : '기다리는 손님이 없어요'); sfx('bad');
      }
      return false;
    }
    if (G.tray.burger) {
      if (by === 'player') {
        if (G.tray.burger.deliv) toast('트레이에 배달 버거가 있어요 — 🍱 포장 담기로 담으세요!');
        else if (G.delivery && G.tray.burger.menu === G.delivery.menu) toast('트레이 버거를 배달로 바로 담을 수도 있어요 🍱');
        else toast('트레이에 버거가 이미 있어요! 서빙하거나 🧹로 비우세요');
        sfx('bad');
      }
      return false;
    }
    const rec = recipeOf(o);
    const stack = G.board.stack;
    if (stack.length >= rec.length) return false;
    const expected = rec[stack.length];
    const bdef = K.bins.find(b => b.ing === ing);
    if (bdef && bdef.lock && !G.up[bdef.lock]) {
      if (by === 'player') { toast(josa(INGS[ing].name, '은', '는') + ' 상점에서 메뉴를 해금해야 써요!'); sfx('bad'); shakeEl(BIN_EL[ing]); }
      return false;
    }
    if (ing !== expected) {
      if (by === 'player') {
        toast('레시피와 달라요! 다음은 ' + INGS[expected].emoji + ' ' + INGS[expected].name);
        sfx('bad'); shakeEl(BIN_EL[ing]);
      }
      return false;
    }
    if (G.board.stack.length === 0) G.board.for = isDelivOrder(o) ? 'delivery' : 'dine';
    if (ing === 'patty') {
      if (!G.plate.length) {
        if (by === 'player') { toast('웜 플레이트에 구운 패티가 없어요! 그릴에서 구워 주세요 🔥'); sfx('bad'); pulseTab('grill'); }
        return false;
      }
      const pt = G.plate.shift();
      stack.push({ ing: 'patty', q: pt.quality });
    } else {
      stack.push({ ing: ing });
      chargeIng(ing); // v5: 재료비 (패티는 그릴에 올릴 때 이미 차감)
    }
    const idx = stack.length - 1;
    addLayerVisual(ing, idx, stack[idx].q);
    sfx('stack');
    if (stack.length === rec.length) completeBurger(o);
    updateRecipeStrip();
    return true;
  }

  function completeBurger(o) {
    const anyPerfect = G.board.stack.some(s => s.ing === 'patty' && s.q === 'perfect');
    const deliv = isDelivOrder(o);
    G.tray.burger = { menu: o.menu, quality: anyPerfect ? 'perfect' : 'good' };
    if (deliv) G.tray.burger.deliv = true;
    G.board.stack = [];
    G.board.for = null;
    const g = boardGroup;
    resetBoardGroup();
    scene.add(g); // keep the finished burger in the scene so it can fly to (and show on) the tray
    const to = new THREE.Vector3(K.trayBurger[0], K.trayTop, K.trayBurger[1]);
    flyTo(g, to, 0.34, () => { g.scale.setScalar(0.86); V.trayBurger = g; }, 0.86);
    sfx('complete');
    if (deliv && G.delivery) {
      G.delivery.prep = false;
      toast('🛵 배달 버거 완성! 🍱 포장 담기로 담으세요');
    } else {
      toast('🍔 ' + MENUS[o.menu].name + ' 완성! 트레이로 갑니다');
    }
    updateRecipeStrip();
    saveThrottled(300);
  }

  function undoBoard() {
    if (isPaused()) return;
    const st = G.board.stack;
    if (!st.length) { toast('되돌릴 재료가 없어요'); return; }
    const last = st.pop();
    if (last.ing === 'patty' && G.plate.length < CFG.maxPlate) G.plate.unshift({ quality: last.q });
    if (!st.length) G.board.for = null;
    rebuildBoardVisual();
    sfx('click');
    updateRecipeStrip();
    saveThrottled(300);
  }
  function clearBoard(byPlayer) {
    if (!G.board.stack.length) { if (byPlayer) toast('보드가 이미 비어 있어요'); return; }
    let back = 0;
    for (const s of G.board.stack) {
      if (s.ing === 'patty' && G.plate.length < CFG.maxPlate) { G.plate.push({ quality: s.q }); back++; }
    }
    G.board.stack = [];
    G.board.for = null;
    rebuildBoardVisual();
    if (byPlayer) { toast(back ? '🧽 보드를 비웠어요 (패티는 접시로)' : '🧽 보드를 비웠어요'); sfx('trash'); }
    updateRecipeStrip();
    saveThrottled(300);
  }

  /* ---------- tray & serving ---------- */
  function canServeOrder(o) {
    const t = G.tray;
    if (!t.burger) return false;
    if (t.burger.menu !== o.menu) return false;
    if (o.fries && t.fries < 1) return false;
    if (o.cola && t.cola < 1) return false;
    return true;
  }
  function trayEmpty() { const t = G.tray; return !t.burger && !t.fries && !t.cola; }

  function removeObjFromScene(obj) { if (obj && obj.parent) obj.parent.remove(obj); }
  function clearTrayVisualsNow() {
    if (V.trayBurger) { removeObjFromScene(V.trayBurger); V.trayBurger = null; }
    for (const c of V.cartons) removeObjFromScene(c);
    V.cartons = [];
    if (V.trayCola) { removeObjFromScene(V.trayCola); V.trayCola = null; }
  }
  function flyTrayAwayTo(tp, cb) {
    const items = [];
    if (V.trayBurger) { items.push(V.trayBurger); V.trayBurger = null; }
    for (const c of V.cartons) items.push(c);
    V.cartons = [];
    if (V.trayCola) { items.push(V.trayCola); V.trayCola = null; }
    for (const it of items) {
      flyTo(it, new THREE.Vector3(tp.x, tp.y + 0.1, tp.z), 0.34, () => { removeObjFromScene(it); if (cb) cb(); }, 0.2);
    }
  }
  function trashTray() {
    if (isPaused()) return;
    if (trayEmpty()) { toast('트레이가 이미 비어 있어요'); return; }
    const hadDeliv = !!(G.tray.burger && G.tray.burger.deliv);
    G.tray = { burger: null, fries: 0, cola: 0, fryPerfect: false };
    const up = new THREE.Vector3(K.trayX, 1.6, K.trayZ);
    flyTrayAwayTo(up, null);
    sfx('trash');
    toast(hadDeliv ? '🧹 배달 버거를 버렸어요 (재료비는 이미 나갔어요)' : '🧹 트레이를 비웠어요');
    saveThrottled(300);
  }

  function doServe(by) {
    const o = G.queue[0];
    if (!o) { if (by === 'player') { toast('기다리는 손님이 없어요'); sfx('bad'); } return false; }
    const t = G.tray;
    if (!t.burger) { if (by === 'player') { toast('트레이에 버거가 없어요! 🍔'); sfx('bad'); } return false; }
    if (t.burger.menu !== o.menu) {
      if (by === 'player') { toast('주문과 다른 버거예요! (' + MENUS[o.menu].name + ' 주문)'); sfx('bad'); }
      return false;
    }
    if (o.fries && t.fries < 1) { if (by === 'player') { toast('감튀가 빠졌어요! 🍟'); sfx('bad'); } return false; }
    if (o.cola && t.cola < 1) { if (by === 'player') { toast('콜라가 빠졌어요! 🥤'); sfx('bad'); } return false; }

    // reward
    const base = o.total;
    const mult = 1 + Math.min(G.combo, 20) * 0.04;
    let tip = Math.round(base * 0.05 * mult);
    const perfectBurger = t.burger.quality === 'perfect';
    if (perfectBurger) tip += 400;
    if (t.fryPerfect) tip += 200;
    const fast = o.pat > o.maxPat * 0.5;
    if (fast) tip += 200;
    G.combo++;
    if (G.combo > G.bestCombo) G.bestCombo = G.combo;
    G.cash += base + tip;
    G.statsDay.served++; G.statsDay.rev += base; G.statsDay.tip += tip;
    G.totalServed++;
    G.totalSales += base; // v5: 누적 매출(미션·확장용)

    const c = custObjs.get(o.id);
    const cp = c ? c.group.position : new THREE.Vector3(0.35, 0, -2.05);
    flyTrayAwayTo(cp, null);
    G.tray = { burger: null, fries: 0, cola: 0, fryPerfect: false };
    G.queue.shift();
    if (c) { c.state = 'happy'; c.anim = 0; c.leaveT = 1.0; }
    floatTextWorld(cp.x, 1.62, cp.z, '+' + fmtW(base + tip), 'gold');
    floatTextWorld(cp.x, 1.44, cp.z, '팁 +' + fmtW(tip) + (perfectBurger ? ' · 완벽버거' : ''), 'tip');
    sfx('cash');
    if (by === 'player') { const p = EL.pillCombo; p.classList.add('pop'); setTimeout(() => p.classList.remove('pop'), 160); }
    refreshBubbles();
    onFrontChanged();
    save();
    return true;
  }

  /* ---------- staff ---------- */
  function bounceStaff(role) { const c = V.staff[role]; if (c) c.workT = 0.35; }
  function staffCount() { return STAFF_ORDER.filter(r => G.staff[r].hired).length; }
  /* v7: 두 매장 알바 합계 (미션용) */
  function totalStaffCount() { return G.stores.reduce((n, s) => n + (s ? storeStaffCount(s) : 0), 0); }
  /* 알바가 지금 실제로 일하고 있는 중인지 (빨간 알림 대신 작은 '조리 중' 표시용) */
  function staffBusy(role) {
    if (!G.staff[role] || !G.staff[role].hired || !G.started || !G.running) return false;
    if (role === 'grill') {
      const nG = grillActiveCount();
      for (let i = 0; i < nG; i++) {
        const p = G.grill.slots[i].patty;
        if (p && p.by === 'staff' && p.phase !== 'burnt') return true;
      }
      return false;
    }
    if (role === 'fry') {
      const nF = fryActiveCount();
      for (let i = 0; i < nF; i++) {
        const b = G.fry.baskets[i];
        if (b.st === 'frying' && b.by === 'staff') return true;
      }
      return false;
    }
    if (role === 'assemble') {
      const o = cookTarget();
      if (!o || G.tray.burger) return false;
      const rec = recipeOf(o);
      if (G.board.stack.length >= rec.length) return false;
      const next = rec[G.board.stack.length];
      if (next === 'patty' && G.plate.length === 0) return false; // 패티 기다리는 중
      return true;
    }
    if (role === 'counter') {
      const o = activeOrder();
      if (!o) return false;
      if (G.cola.pouring && G.cola.by === 'staff') return true;
      if (canServeOrder(o)) return true;
      if (G.up.menuCola && o.cola && G.tray.cola === 0 && G.tray.burger) return true;
      return false;
    }
    return false;
  }
  function pattiesNeededForFront() {
    const o = cookTarget(); if (!o) return 0;
    if (G.tray.burger) return 0;
    const rec = recipeOf(o);
    const total = rec.filter(x => x === 'patty').length;
    const stacked = G.board.stack.filter(s => s.ing === 'patty').length;
    return Math.max(0, total - stacked);
  }
  function staffTick(dt) {
    /* grill staff: drop patties */
    if (G.staff.grill.hired) {
      const nG = grillActiveCount();
      let cooking = 0;
      for (let i = 0; i < nG; i++) if (G.grill.slots[i].patty) cooking++;
      const need = pattiesNeededForFront();
      const wantTotal = Math.min(3, need + 1);
      if (need > 0 && G.plate.length + cooking < wantTotal) {
        for (let i = 0; i < nG; i++) {
          if (!G.grill.slots[i].patty) {
            G.grill.slots[i].patty = { phase: 'A', p: 0, perfA: false, by: 'staff' };
            chargeIng('patty');
            bounceStaff('grill');
            break;
          }
        }
      }
    }
    /* fry staff */
    if (G.staff.fry.hired) {
      const o = cookTarget();
      const wantFries = o && o.fries && G.tray.fries === 0 && !(isDelivOrder(o) && G.delivery.bag.fries >= 1);
      if (wantFries) {
        const nF = fryActiveCount();
        let anyFrying = false;
        for (let i = 0; i < nF; i++) if (G.fry.baskets[i].st === 'frying') anyFrying = true;
        if (!anyFrying) {
          for (let i = 0; i < nF; i++) {
            if (G.fry.baskets[i].st === 'empty') { G.fry.baskets[i] = { st: 'frying', p: 0, by: 'staff', perf: false }; chargeIng('fries'); bounceStaff('fry'); break; }
          }
        }
      }
    }
    /* assemble staff */
    if (G.staff.assemble.hired) {
      const o = cookTarget();
      if (o && !G.tray.burger) {
        const rec = recipeOf(o);
        const stack = G.board.stack;
        if (stack.length < rec.length) {
          const next = rec[stack.length];
          const blocked = (next === 'patty' && G.plate.length === 0);
          if (!blocked) {
            const step = 0.72 - 0.075 * (G.staff.assemble.lv - 1);
            G.staffT.assemble += dt;
            if (G.staffT.assemble >= step) {
              G.staffT.assemble = 0;
              if (placeIng(next, 'staff')) bounceStaff('assemble');
            }
          }
        }
      }
    }
    /* counter staff: cola + serve */
    if (G.staff.counter.hired) {
      const o = activeOrder();
      if (o) {
        if (G.up.menuCola && o.cola && G.tray.cola === 0 && !G.cola.pouring && G.tray.burger) {
          startColaByStaff(); bounceStaff('counter');
        }
        if (canServeOrder(o)) {
          G.staffT.serve += dt;
          const delay = 0.55 - 0.06 * (G.staff.counter.lv - 1);
          if (G.staffT.serve >= delay) { G.staffT.serve = 0; if (doServe('staff')) bounceStaff('counter'); }
        } else G.staffT.serve = 0;
      }
    }
  }

  function spawnStaffModel(role) {
    if (V.staff[role]) return;
    const g = makePerson(STAFF_LOOK[role]);
    const pos = K.staffPos[role];
    g.position.set(pos[0], 0, pos[1]);
    g.rotation.y = 0;
    g.scale.setScalar(0.01);
    scene.add(g);
    const c = { group: g, t: Math.random() * 5, workT: 0, pop: 0 };
    V.staff[role] = c;
  }
  function updateStaffVisual(dt) {
    const chipEls = { grill: EL.chipGrill, fry: EL.chipFry, assemble: EL.chipAssemble, counter: EL.chipCounter };
    for (const role of STAFF_ORDER) {
      const c = V.staff[role];
      const chip = chipEls[role];
      const hired = G.staff[role].hired;
      if (!c) { if (chip) { chip.classList.add('hidden'); chip._show = false; } continue; }
      c.t += dt; c.workT = Math.max(0, c.workT - dt);
      c.pop = Math.min(1, c.pop + dt * 4.5);
      const s = 0.9 * (0.01 + 0.99 * c.pop);
      c.group.scale.setScalar(s);
      const idle = Math.sin(c.t * 2.2) * 0.012;
      const work = c.workT > 0 ? Math.abs(Math.sin(c.t * 14)) * 0.045 : 0;
      c.group.position.y = idle + work;
      c.group.rotation.y = Math.sin(c.t * 1.1) * 0.05;
      if (chip) {
        const showChip = !!(hired && G.started);
        if (chip._show !== showChip) { chip._show = showChip; chip.classList.toggle('hidden', !showChip); }
        if (showChip) {
          const txt = STAFF[role].name.replace(' 알바', '') + ' Lv.' + G.staff[role].lv;
          let changed = false;
          if (chip._t !== txt) { chip._t = txt; chip.querySelector('span').textContent = txt; changed = true; }
          const busy = staffBusy(role);
          if (chip._busy !== busy) {
            chip._busy = busy;
            chip.classList.toggle('busy', busy);
            const ck = chip.querySelector('.cook');
            if (ck) ck.classList.toggle('hidden', !busy);
            changed = true;
          }
          if (changed || !chip._ref.w) { chip._ref.w = chip.offsetWidth; chip._ref.h = chip.offsetHeight; }
        }
      }
    }
  }

  /* ============================================================
     v5: 🛵 배달 주문 · 🎯 미션 · 🏪 2호점 확장
     ============================================================ */
  /* v5: 영업 중에는 구매·강화 불가 — 하루 마감(정산) 후 상점에서만 가능 */
  function canShopBuy() { return !G.running; }

  function deliveryEligible() {
    return !!(G.started && G.running && !G.isClosing && !G.delivery && (G.day >= 2 || staffCount() >= 1));
  }
  function delivNextT() { return rnd(26, 38) * (isBranch2() ? 0.8 : 1); }

  function makeDeliveryOrder(opts) {
    opts = opts || {};
    const pool = ['classic'];
    if (G.up.menuBacon) pool.push('bacon');
    if (G.up.menuDouble) pool.push('double');
    let menu = opts.menu || 'classic';
    if (!opts.menu && pool.length > 1) {
      const premP = isBranch2() ? 0.72 : 0.5;
      if (Math.random() < premP) menu = pool[1 + Math.floor(Math.random() * (pool.length - 1))];
    }
    const fries = opts.fries !== undefined ? !!opts.fries : true;
    const cola = opts.cola !== undefined ? !!opts.cola : !!(G.up.menuCola && Math.random() < (isBranch2() ? 0.7 : 0.55));
    const orderTotal = priceAt(MENUS[menu].price) + (fries ? priceAt(FRIES.price) : 0) + (cola ? priceAt(COLA.price) : 0);
    const bonusPct = opts.bonusPct != null ? opts.bonusPct : pick(DELIV.bonusPct);
    const tipPct = isBranch2() ? DELIV.storeTip : 0;
    const payout = Math.round(orderTotal * (1 + bonusPct + tipPct) / 100) * 100;
    const win = opts.window != null ? opts.window : (menu === 'double' ? 55 : DELIV.window);
    const d = {
      _deliv: true, id: ++G.delivSeq, menu: menu, fries: fries, cola: cola,
      orderTotal: orderTotal, bonusPct: bonusPct, tipPct: tipPct, payout: payout,
      timeLeft: win, maxTime: win, bag: { burger: false, fries: 0, cola: 0 }, quality: null, prep: false,
    };
    return d;
  }
  function spawnDelivery(opts) {
    if (G.delivery || !G.started) return false;
    G.delivery = makeDeliveryOrder(opts);
    sfx('deliv');
    toast('띠링! 🛵 배달 주문이 들어왔어요!');
    ui.dPop = Date.now();
    return true;
  }
  function delivPackStatus(d) {
    d = d || G.delivery; if (!d) return null;
    const b = d.bag;
    const burger = !!b.burger, fries = d.fries ? b.fries >= 1 : true, cola = d.cola ? b.cola >= 1 : true;
    return { burger: burger, fries: fries, cola: cola, complete: burger && fries && cola };
  }
  function delivTrayAvail(d) {
    d = d || G.delivery; if (!d) return { burger: false, fries: false, cola: false };
    const t = G.tray;
    return {
      burger: !!(t.burger && t.burger.menu === d.menu),
      fries: t.fries >= 1 || G.warmer.some(w => !!w),
      cola: t.cola >= 1,
    };
  }
  function startDeliveryPrep(silent) {
    const d = G.delivery; if (!d || d.bag.burger) return false;
    if (G.board.for === 'dine' && G.board.stack.length) clearBoard(false);
    if (G.tray.burger && G.tray.burger.menu !== d.menu) {
      if (!silent) { toast('트레이에 다른 버거가 있어요 — 🧹로 비우거나 서빙한 뒤 다시 눌러 주세요'); sfx('bad'); }
      return false;
    }
    d.prep = true;
    if (!silent) { sfx('click'); toast('🍔 배달 조리 시작! 그릴·조립 탭에서 ' + josa(MENUS[d.menu].name, '을', '를') + ' 만들어요'); }
    saveThrottled(300);
    return true;
  }
  function cancelDeliveryPrep() {
    const d = G.delivery; if (!d || !d.prep) return;
    if (G.board.for === 'delivery' && G.board.stack.length) clearBoard(false);
    d.prep = false;
    sfx('click');
    toast('⏹ 배달 조리를 취소했어요');
    saveThrottled(300);
  }
  function packDelivery() {
    const d = G.delivery; if (!d) return false;
    const t = G.tray;
    const got = [];
    if (!d.bag.burger && t.burger && t.burger.menu === d.menu) {
      d.bag.burger = true; d.quality = t.burger.quality || 'good';
      if (V.trayBurger) { removeObjFromScene(V.trayBurger); V.trayBurger = null; }
      t.burger = null; got.push('버거');
    }
    if (d.fries && d.bag.fries < 1) {
      if (t.fries >= 1) {
        t.fries--;
        const c = V.cartons.pop(); if (c) removeObjFromScene(c);
        d.bag.fries = 1; got.push('감튀');
      } else {
        const s = G.warmer.findIndex(w => !!w);
        if (s >= 0) {
          G.warmer[s] = null;
          if (V.warmerMeshes[s]) { removeObjFromScene(V.warmerMeshes[s]); V.warmerMeshes[s] = null; }
          d.bag.fries = 1; got.push('감튀');
        }
      }
    }
    if (d.cola && d.bag.cola < 1 && t.cola >= 1) {
      t.cola--;
      if (V.trayCola) { removeObjFromScene(V.trayCola); V.trayCola = null; }
      d.bag.cola = 1; got.push('콜라');
    }
    if (t.fries === 0) t.fryPerfect = false;
    const st = delivPackStatus(d);
    if (st.complete) {
      d.prep = false;
      if (G.board.for === 'delivery' && G.board.stack.length) clearBoard(false);
      sfx('stack');
      toast('🍱 포장 완료! 🛵 라이더 호출을 누르세요!');
      return true;
    }
    if (got.length) sfx('stack');
    if (!d.bag.burger) {
      if (t.burger && t.burger.menu !== d.menu) {
        if (!got.length) { toast('트레이에 다른 버거가 있어요 — 🧹로 비우거나 서빙한 뒤 배달 버거를 만드세요!'); sfx('bad'); }
        return got.length > 0;
      }
      const wasPrep = d.prep;
      const ok = startDeliveryPrep(true);
      if (ok && !wasPrep) {
        sfx('click');
        toast(got.length ? ('🍱 ' + got.join('·') + ' 담았어요! 이제 🍔 ' + josa(MENUS[d.menu].name, '을', '를') + ' 만들어요') : ('🍔 배달 조리 시작! 그릴·조립 탭에서 ' + josa(MENUS[d.menu].name, '을', '를') + ' 만들어요'));
      } else if (!got.length) {
        sfx('bad');
        toast(G.delivery.prep ? '아직 담을 게 없어요 — 그릴·조립 탭에서 배달 버거를 만들어 주세요' : '아직 담을 게 없어요 — 배달 버거를 먼저 만들어 주세요');
      }
    } else if (!got.length) {
      const miss = [];
      if (d.fries && d.bag.fries < 1) miss.push('🍟 ' + FRIES.name);
      if (d.cola && d.bag.cola < 1) miss.push('🥤 ' + COLA.name);
      if (miss.length === 1) toast('아직 ' + josa(miss[0], '이', '가') + ' 필요해요!');
      else toast('아직 ' + miss.join('·') + '가 필요해요!');
      sfx('bad');
    }
    saveThrottled(300);
    return got.length > 0;
  }
  function dispatchDelivery() {
    const d = G.delivery; if (!d) return false;
    const st = delivPackStatus(d);
    if (!st.complete) {
      const miss = [];
      if (!st.burger) miss.push('버거');
      if (!st.fries) miss.push('감튀');
      if (!st.cola) miss.push('콜라');
      toast('아직 포장이 덜 됐어요 — ' + miss.join('·') + ' 빠짐! 🍱');
      sfx('bad');
      return false;
    }
    const pay = d.payout;
    G.cash += pay;
    G.statsDay.deliver = (G.statsDay.deliver || 0) + 1;
    G.statsDay.delivPay = (G.statsDay.delivPay || 0) + pay;
    G.totalSales += pay;
    G.deliveryCount++;
    G.rating = clamp(round1(G.rating + DELIV.pop), DELIV.minRating, DELIV.maxRating);
    G.delivery = null; G.delivOpen = false; G.delivT = delivNextT();
    sfx('cash'); sfx('rider');
    toast('🛵 배달 완료! +' + fmtW(pay) + ' · ★' + G.rating.toFixed(1));
    floatTextScreen(window.innerWidth / 2, window.innerHeight * 0.36, '+' + fmtW(pay) + ' 배달!', 'gold');
    floatTextScreen(window.innerWidth / 2, window.innerHeight * 0.36 + fsNow() * 1.9, '★ ' + G.rating.toFixed(1) + ' 상승', 'perfect');
    save();
    return true;
  }
  function expireDelivery() {
    const d = G.delivery; if (!d) return;
    G.rating = clamp(round1(G.rating - DELIV.dip), DELIV.minRating, DELIV.maxRating);
    G.statsDay.delivMissed = (G.statsDay.delivMissed || 0) + 1;
    if (G.board.for === 'delivery' && G.board.stack.length) clearBoard(false);
    if (G.tray.burger && G.tray.burger.deliv) {
      if (V.trayBurger) { removeObjFromScene(V.trayBurger); V.trayBurger = null; }
      G.tray.burger = null;
    }
    G.delivery = null; G.delivOpen = false; G.delivT = delivNextT();
    sfx('bad');
    toast('⏰ 배달 시간 초과… 손님이 아쉬워해요 (★' + G.rating.toFixed(1) + ')');
    save();
  }
  function cancelDeliveryOnClose() {
    const d = G.delivery; if (!d) return;
    if (G.board.for === 'delivery' && G.board.stack.length) clearBoard(false);
    if (G.tray.burger && G.tray.burger.deliv) {
      if (V.trayBurger) { removeObjFromScene(V.trayBurger); V.trayBurger = null; }
      G.tray.burger = null;
    }
    G.delivery = null; G.delivOpen = false;
  }

  function drawerHTML(d) {
    const st = delivPackStatus(d);
    const left = Math.max(0, Math.ceil(d.timeLeft));
    const pct = clamp(d.timeLeft / d.maxTime, 0, 1) * 100;
    const m = MENUS[d.menu];
    const av = delivTrayAvail(d);
    const bCls = st.burger ? 'ok' : (av.burger ? 'rdy' : '');
    const fCls = (st.fries ? 'ok' : (av.fries ? 'rdy' : ''));
    const cCls = (st.cola ? 'ok' : (av.cola ? 'rdy' : ''));
    const shortName = m.name.replace(' 버거', '');
    let html = '<div class="ddHead"><span class="ddTitle">🛵 배달 주문</span><span class="ddTime"><b>' + left + '</b>초</span><button class="ddX" data-act="close" aria-label="닫기">✕</button></div>';
    html += '<div class="ddItems">' +
      '<span class="ddItem ' + bCls + '">' + m.emoji + ' ' + shortName + '<b>' + (st.burger ? '✓' : '') + '</b></span>' +
      (d.fries ? '<span class="ddItem ' + fCls + '">🍟 감튀<b>' + (st.fries ? '✓' : '') + '</b></span>' : '') +
      (d.cola ? '<span class="ddItem ' + cCls + '">🥤 콜라<b>' + (st.cola ? '✓' : '') + '</b></span>' : '') +
      '</div>';
    html += '<div class="ddTimer' + (pct < 25 ? ' low' : '') + '"><i><b id="ddBar" style="width:' + pct.toFixed(1) + '%"></b></i></div>';
    const bonusTxt = '배달 보너스 +' + Math.round(d.bonusPct * 100) + '%' + (d.tipPct ? ' · 2호점 팁 +' + Math.round(d.tipPct * 100) + '%' : '') + ' · ★+' + DELIV.pop.toFixed(1);
    html += '<div class="ddPay"><b>' + fmtW(d.payout) + '</b><em>' + bonusTxt + '</em></div>';
    if (d.prep) {
      html += '<div class="ddPrep on"><span>🍔 <b>배달 조리 중</b> — 그릴·조립 탭에서 ' + josa(m.name, '을', '를') + ' 만들어요</span><button data-act="cancelprep">취소</button></div>';
    } else if (!st.complete) {
      const need = !st.burger ? '🍔 버거 먼저' : ((!st.fries ? '🍟 감튀' : '') + (!st.cola ? '🥤 콜라' : ''));
      html += '<div class="ddPrep"><span>[🍱 포장 담기]를 누르면 트레이에서 바로 담고, 없는 메뉴는 조리를 안내해요</span></div>';
    }
    html += '<div class="ddBtns">' +
      '<button class="ddBtn pack' + (st.complete ? ' dim' : '') + '" data-act="pack">🍱 포장 담기</button>' +
      '<button class="ddBtn ride' + (st.complete ? ' glow' : ' dim') + '" data-act="dispatch">🛵 라이더 호출!</button>' +
      '</div>';
    return html;
  }

  function updateDeliveryUI() {
    const d = G.delivery;
    const on = !!(d && G.started && G.running);
    if (ui.dBadge !== on) { ui.dBadge = on; EL.btnDeliv.classList.toggle('hidden', !on); }
    if (on) {
      const left = Math.max(0, Math.ceil(d.timeLeft));
      if (ui.dSec !== left) { ui.dSec = left; EL.delivSec.textContent = left + 's'; }
      const pct = clamp(d.timeLeft / d.maxTime, 0, 1);
      if (ui.dPct !== pct.toFixed(2)) { ui.dPct = pct.toFixed(2); EL.delivBar.style.width = (pct * 100).toFixed(1) + '%'; }
      const low = pct < 0.25, ready = delivPackStatus(d).complete;
      if (ui.dLow !== low) { ui.dLow = low; EL.btnDeliv.classList.toggle('low', low); }
      if (ui.dReady !== ready) { ui.dReady = ready; EL.btnDeliv.classList.toggle('ready', ready); }
      const pop = Date.now() - (ui.dPop || 0) < 1400;
      if (ui.dPopOn !== pop) { ui.dPopOn = pop; EL.btnDeliv.classList.toggle('pop', pop); }
    }
    const open = !!(on && G.delivOpen);
    /* 드로어·배지를 항상 하단 탭 바로 위에 도킹 (safe-area·키보드·화면 높이에 자동 대응) */
    const fs = fsNow();
    const dockBottom = Math.max(Math.round(fs * 3.2), Math.round(window.innerHeight - tabsTopNow() + fs * 0.45));
    if (ui.dDock !== dockBottom || ui.dBtnBottom !== (open ? dockBottom : 0)) {
      ui.dDock = dockBottom; ui.dBtnBottom = open ? dockBottom : 0;
      EL.delivDrawer.style.bottom = dockBottom + 'px';
      EL.btnDeliv.style.bottom = open ? dockBottom + 'px' : '';
    }
    if (ui.dOpen !== open) {
      ui.dOpen = open;
      EL.delivDrawer.classList.toggle('hidden', !open);
      document.body.classList.toggle('deliv-open', open);
      ui.dKey = null;
    }
    if (open) {
      const st = delivPackStatus(d), av = delivTrayAvail(d);
      const key = [d.id, Math.ceil(d.timeLeft), d.prep ? 1 : 0, st.burger ? 1 : 0, st.fries ? 1 : 0, st.cola ? 1 : 0, st.complete ? 1 : 0,
        av.burger ? 1 : 0, av.fries ? 1 : 0, av.cola ? 1 : 0].join('|');
      if (ui.dKey !== key) {
        ui.dKey = key;
        EL.delivDrawer.innerHTML = drawerHTML(d);
        EL.ddBar = EL.delivDrawer.querySelector('#ddBar');
      }
      const pct = clamp(d.timeLeft / d.maxTime, 0, 1);
      const bar = EL.ddBar || (EL.ddBar = EL.delivDrawer.querySelector('#ddBar'));
      if (bar) bar.style.width = (pct * 100).toFixed(1) + '%';
      const dt = EL.delivDrawer.querySelector('.ddTimer');
      if (dt) dt.classList.toggle('low', pct < 0.25);
    }
  }

  /* 🏪 v7: 매장 테마 — 1호점 = 따뜻한 원목 클래식 / 2호점 = 에메랄드·골드 드라이브스루 (간판·네온·배너·조명) */
  function applyStoreLevelVisual() {
    const on = G.activeStore === 1;
    if (V.branch2Grp) V.branch2Grp.visible = on;
    if (V.signFaceMat && V.signTex2 && V.signTex1) {
      const want = on ? V.signTex2 : V.signTex1;
      if (V.signFaceMat.map !== want) { V.signFaceMat.map = want; V.signFaceMat.needsUpdate = true; }
    }
    if (scene) {
      scene.background.setHex(on ? 0x123b2a : 0xf1e2c6);
      if (scene.fog) scene.fog.color.setHex(on ? 0x123b2a : 0xf1e2c6);
    }
    if (V.themeLight) { V.themeLight.color.setHex(on ? 0x64e6b4 : 0xffc98c); V.themeLight.intensity = on ? 0.24 : 0.17; }
    if (V.hemiLight) { V.hemiLight.color.setHex(on ? 0xd6ffe9 : 0xfff0d2); V.hemiLight.intensity = on ? 0.23 : 0.21; }
  }
  function unlockBranch2() {
    if (G.storeLevel >= 2) return false;
    G.storeLevel = 2;
    if (!G.stores[1]) G.stores[1] = makeStore(); // 2호점은 Lv.0 새 매장으로 시작 (알바 0 · 기본 장비 · 기본 메뉴)
    applyStoreLevelVisual();
    save();
    return true;
  }

  /* ---------- v7: 매장 전환(1호점 ↔ 2호점) · 무인 매장 자동 매출 ---------- */
  function saveActiveToStore() {
    const s = activeStoreObj(); if (!s) return;
    s.staff = G.staff; s.up = G.up; s.statsDay = G.statsDay;
    s.live = snapForSave();
  }
  /* 지금 매장의 작업 공간(손님·트레이·보드·그릴·튀김기·배달·오늘 통계)을 비운다 — 하루 시작 / 새 매장 첫 입장 */
  function resetWorkspaceState() {
    for (const o of G.queue) { const c = custObjs.get(o.id); if (c) removeObjFromScene(c.group); }
    custObjs.clear(); G.queue = [];
    G.tray = { burger: null, fries: 0, cola: 0, fryPerfect: false };
    G.board = { stack: [], for: null };
    G.grill = { slots: [0, 1, 2, 3].map(() => ({ patty: null })) };
    G.plate = [];
    G.fry = { baskets: [0, 1].map(() => ({ st: 'empty', p: 0, by: 'player', perf: false })) };
    G.cola = { pouring: false, p: 0, by: 'player', time: 1 };
    G.staffT = { assemble: 0, serve: 0 };
    setStatsDay(emptyStats());
    G.delivery = null; G.delivOpen = false; G.delivT = 6 + rnd(0, 3);
    G.spawnT = 1.3; G.combo = 0;
    clearWarmer();
    clearTrayVisualsNow();
    rebuildBoardVisual();
    refreshBubbles();
    updateRecipeStrip(true);
  }
  /* 1호점 ↔ 2호점 이동: 지금 매장의 알바·장비·메뉴·진행 중 작업을 통째로 보관하고, 이동한 매장의 것을 그대로 복원 */
  function switchStore(idx) {
    idx = idx === 1 ? 1 : 0;
    if (!G.started || !G.running) return false;
    if (idx === G.activeStore) return false;
    if (idx === 1 && !(G.storeLevel >= 2 && G.stores[1])) return false;
    if (G.isClosing) { toast('🌙 마감 중에는 다른 매장으로 이동할 수 없어요'); sfx('bad'); return false; }
    saveActiveToStore();
    for (const role of STAFF_ORDER) { const c = V.staff[role]; if (c) { removeObjFromScene(c.group); delete V.staff[role]; } }
    const tgt = G.stores[idx];
    G.activeStore = idx;
    G.staff = tgt.staff; G.up = tgt.up;
    if (tgt.live) {
      restoreSnapshot(tgt.live, G.phase, true);
      tgt.live = null;
    } else {
      resetWorkspaceState();
    }
    G.stores[idx].statsDay = G.statsDay;
    for (const role of STAFF_ORDER) if (G.staff[role].hired) { spawnStaffModel(role); if (V.staff[role]) V.staff[role].pop = 1; }
    applyUnlocksVisual();
    applyStoreLevelVisual();
    ui.dKey = null; ui.dOpen = null; ui.heldN = -1; ui.stripKey = null; ui.alert = {}; ui.busy = {};
    refreshBubbles(); updateRecipeStrip(true); updateHUD(); updateAnchors();
    toast(idx === 1 ? '🏪 2호점(드라이브스루)으로 이동했어요!' : '🏠 1호점(본점)으로 이동했어요!');
    sfx('click');
    save();
    return true;
  }
  /* 무인 매장 자동 매출: 지금 플레이 중인 매장의 반대쪽 매장이 알바를 1명 이상 두고 있으면 초당 매출이 들어온다 (2호점은 +25%) */
  function passiveAccrue(dt) {
    if (!(G.storeLevel >= 2 && G.stores[1])) return;
    const bg = 1 - G.activeStore;
    const s = G.stores[bg]; if (!s) return;
    const rate = passiveRate(s, bg);
    if (!(rate > 0)) return;
    const add = rate * dt;
    if (!s.statsDay) s.statsDay = emptyStats();
    s.statsDay.passive = (s.statsDay.passive || 0) + add;
    G.cash += add;
    G.totalSales += add;
  }

  /* ---------- day cycle ---------- */
  function resetDayState() {
    G.dayClock = 0; G.combo = 0; G.spawnT = 1.3;
    G.isClosing = false; G.closeGrace = 0;
    /* 새 하루: 다른 매장의 어제 작업·통계도 비운다 (알바·장비·메뉴는 그대로) */
    for (let i = 0; i < G.stores.length; i++) {
      const s = G.stores[i]; if (!s || i === G.activeStore) continue;
      s.statsDay = emptyStats(); s.live = null;
    }
    resetWorkspaceState();
  }

  function beginDay() {
    resetDayState();
    G.settle = null; G.settleOpen = false; G.shopOpen = false; G.shopFromSettle = false;
    G.running = true;
    G.phase = 'playing';
    G.paused = false;
    EL.pauseOverlay.classList.add('hidden');
    applyUnlocksVisual();
    save();
    toast('DAY ' + G.day + ' 영업 시작! 🍔');
    sfx('bell');
  }

  function enterClosing() {
    if (G.isClosing) return;
    G.isClosing = true;
    G.phase = 'closing';
    G.closeGrace = 0.6;
    if (G.delivery) cancelDeliveryOnClose(); // 마감 시간에는 배달 주문을 더 받지 않아요 (별점 불이익 없음)
    /* v6: 마감 직전에 막 들어온 앞손님이 금방 쫓겨나지 않도록 마감 시작 시 최소 25초의 여유를 줌 */
    for (const o of G.queue) { if (o.state === 'wait') o.pat = Math.max(o.pat, Math.min(o.maxPat, 25)); }
    const n = G.queue.length;
    toast(n > 0 ? ('🌙 마감 시간! 기다리는 손님 ' + n + '명만 받고 끝내요') : '🌙 마감 시간! 오늘 영업 끝!');
    sfx('bell');
    save();
  }

  function endDay(manual) {
    if (!G.running) return;
    G.running = false;
    G.phase = 'settlement';
    G.isClosing = false; G.closeGrace = 0;
    /* v7: 활성 매장 통계 확정 + 하루 끝이라 모든 매장의 작업 스냅샷 정리 (알바·장비·메뉴·통계는 유지) */
    saveActiveToStore();
    for (let i = 0; i < G.stores.length; i++) { const s = G.stores[i]; if (s) s.live = null; }
    for (const o of G.queue) { const c = custObjs.get(o.id); if (c) removeObjFromScene(c.group); }
    custObjs.clear(); G.queue = [];
    G.grill = { slots: [0, 1, 2, 3].map(() => ({ patty: null })) };
    G.fry = { baskets: [0, 1].map(() => ({ st: 'empty', p: 0, by: 'player', perf: false })) };
    G.plate = [];
    G.cola.pouring = false;
    clearWarmer();
    clearTrayVisualsNow();
    G.tray = { burger: null, fries: 0, cola: 0, fryPerfect: false };
    G.board.stack = [];
    G.board.for = null;
    G.delivery = null; G.delivOpen = false;
    rebuildBoardVisual();
    refreshBubbles();
    updateRecipeStrip(true);

    /* v7: 알바 일당은 두 매장 모두 합산 (2호점 알바 포함) */
    const multi = !!(G.storeLevel >= 2 && G.stores[1]);
    const wageList = []; let wage = 0;
    for (let si = 0; si < G.stores.length; si++) {
      const s = G.stores[si]; if (!s) continue;
      for (const role of STAFF_ORDER) {
        const st = s.staff[role];
        if (st.hired) { const w = wageOf(role, st.lv); wageList.push({ role: role, name: STAFF[role].name, lv: st.lv, wage: w, store: si }); wage += w; }
      }
    }
    /* v7: 정산 합계는 두 매장 오늘 실적 + 무인 매장 자동 매출 합산 */
    let rev = 0, tip = 0, delivPay = 0, ingCost = 0, passive = 0, served = 0, missed = 0, deliver = 0, delivMissed = 0;
    const byStore = [];
    for (let si = 0; si < G.stores.length; si++) {
      const s = G.stores[si]; if (!s) continue;
      const d = readStatsDay(si === G.activeStore ? G.statsDay : s.statsDay);
      const bs = { store: si, rev: d.rev, tip: d.tip, delivPay: d.delivPay, ingCost: d.ingCost, passive: d.passive, served: d.served, missed: d.missed, deliver: d.deliver };
      bs.total = bs.rev + bs.delivPay + bs.passive;
      byStore.push(bs);
      rev += bs.rev; tip += bs.tip; delivPay += bs.delivPay; ingCost += bs.ingCost; passive += bs.passive;
      served += bs.served; missed += bs.missed; deliver += bs.deliver; delivMissed += d.delivMissed;
    }
    const before = G.cash;
    const short = wage > 0 && before < wage;
    G.cash = short ? Math.min(0, before) : (before - wage); // v5: 재료비로 마이너스 잔고 허용 (마감 후에도 회복 가능)
    if (rev + delivPay + passive > G.bestDayRev) G.bestDayRev = rev + delivPay + passive;
    G.settle = { day: G.day, served: served, missed: missed, deliver: deliver, delivMissed: delivMissed,
      rev: rev, tip: tip, delivPay: delivPay, ingCost: ingCost, passive: passive, wage: wage, wageList: wageList,
      net: rev + tip + delivPay + passive - ingCost - wage, cash: Math.round(G.cash), short: short, rating: G.rating,
      byStore: multi ? byStore : null };
    G.settleOpen = false;
    save(); // v6: 정산서 진입 즉시 phase='settlement' + 정산 데이터를 저장 (새로고침해도 DAY 1 로 돌아가지 않음)
    sfx('dayend');
    showSettle();
  }

  function showSettle() {
    const s = G.settle; if (!s) return;
    EL.stDay.textContent = s.day;
    EL.stServed.textContent = s.served + '명';
    EL.stMissed.textContent = s.missed + '명';
    if (EL.stDeliv) EL.stDeliv.textContent = s.deliver ? (s.deliver + '건 · ★' + (s.rating || G.rating).toFixed(1)) : '0건';
    EL.stRev.textContent = fmtW(s.rev);
    EL.stTip.textContent = '+' + fmtW(s.tip);
    if (EL.stDelivPay) EL.stDelivPay.textContent = s.delivPay ? '+' + fmtW(s.delivPay) : '₩0';
    if (EL.stIng) EL.stIng.textContent = s.ingCost ? '-' + fmtW(s.ingCost) : '₩0';
    EL.stWage.textContent = s.wage ? '-' + fmtW(s.wage) : '₩0';
    /* v7: 알바 일당 목록 — 2호점이 있으면 어느 매장 알바인지 표시 */
    const multi = !!(s.byStore && s.byStore.length > 1);
    EL.stWageList.innerHTML = s.wageList.length ? s.wageList.map(w => (multi ? ((w.store === 1 ? '🏪 ' : '🏠 ') + STORE_NAME[w.store === 1 ? 1 : 0] + ' ' + w.name.replace(' 알바', '') + ' Lv.' + w.lv + ' ' + fmtW(w.wage)) : (w.name + ' Lv.' + w.lv + ' · ' + fmtW(w.wage)))).join(' &nbsp;·&nbsp; ') : '알바 없음 — 혼자 다 뛰었어요! 💪';
    /* v7: 무인 매장 자동 매출 + 2호점 오픈 시 매장별 매출 2줄 내역 */
    const pv = +s.passive || 0;
    if (EL.stPassiveRow) { EL.stPassiveRow.classList.toggle('hidden', !(pv > 0)); if (pv > 0 && EL.stPassive) EL.stPassive.textContent = '+' + fmtW(pv); }
    if (EL.stBranch) EL.stBranch.classList.toggle('hidden', !multi);
    if (multi) {
      const b1 = s.byStore[0] || { total: 0 }, b2 = s.byStore[1] || { total: 0 };
      if (EL.stRev1) EL.stRev1.textContent = fmtW(b1.total);
      if (EL.stRev2) EL.stRev2.textContent = fmtW(b2.total);
    }
    EL.stNet.textContent = fmtSigned(s.net);
    EL.stNet.style.color = s.net < 0 ? '#a8341f' : '#1f7a33';
    EL.stCash.textContent = fmtW(G.cash);
    EL.stShort.classList.toggle('hidden', !s.short);
    EL.settleModal.classList.remove('hidden');
    G.settleOpen = true;
  }

  function updateRecipeStrip(force) {
    const o = cookTarget();
    const deliv = isDelivOrder(o);
    /* 조립 탭에서는 항상, 배달 조리 중에는 다른 탭에서도 레시피를 보여줘요 */
    const show = !!(o && G.started && camFocus !== 'overview' && (camFocus === 'assemble' || deliv));
    if (!show) {
      if (force || ui.stripKey !== 'none') { ui.stripKey = 'none'; EL.recipeStrip.classList.add('hidden'); }
      return;
    }
    const rec = recipeOf(o);
    const burgerDone = !!(G.tray.burger && G.tray.burger.menu === o.menu && (deliv ? G.tray.burger.deliv : true));
    const done = burgerDone ? rec.length : G.board.stack.length;
    const key = (deliv ? 'd' : 'o') + o.id + '|' + done + '|' + rec.length + '|' + (burgerDone ? 'D' : 'B') + '|' + (deliv ? 'V' : 'H');
    if (!force && ui.stripKey === key) return;
    ui.stripKey = key;
    EL.recipeStrip.classList.remove('hidden');
    let chips = '';
    for (let i = 0; i < rec.length; i++) {
      const ing = rec[i];
      const state = i < done ? 'done' : (i === done ? 'next' : 'todo');
      let label = INGS[ing].emoji;
      let extra = '';
      if (state === 'done') label = '✓';
      else if (state === 'next') extra = '<em>' + INGS[ing].name + '</em>';
      chips += '<span class="rchip ' + state + '">' + label + extra + '</span>';
    }
    EL.rsWho.textContent = (deliv ? '🛵 배달 · ' : '🙋 ') + MENUS[o.menu].name;
    EL.rsChips.innerHTML = chips;
    EL.rsNext.textContent = burgerDone ? (deliv ? '🍱 포장 담기!' : '✅ 버거 완성!') : (done < rec.length ? '다음: ' + INGS[rec[done]].name : '완성!');
  }

  /* ============================================================
     HUD UPDATES
     ============================================================ */
  const ui = { day: null, cash: null, combo: null, stripKey: null, toastT: 0, alert: {}, busy: {}, closing: false, closingTxt: null, heldN: -1 };
  function clockStr() {
    const totalMin = CFG.dayStartH * 60 + Math.floor(G.dayClock / CFG.dayLen * CFG.dayHours * 60);
    const hh = Math.floor(totalMin / 60), mm = totalMin % 60;
    return hh + ':' + String(mm).padStart(2, '0');
  }

  let toastTimer = 0;
  function toast(msg) {
    EL.toast.textContent = msg;
    EL.toast.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => EL.toast.classList.remove('on'), 1500);
  }
  function shakeEl(el) {
    if (!el) return;
    el.classList.remove('deny'); void el.offsetWidth; el.classList.add('deny');
    setTimeout(() => el.classList.remove('deny'), 320);
  }
  function pulseTab(f) {
    const t = TAB_EL[f]; if (!t) return;
    t.classList.add('alert');
    setTimeout(() => { t.classList.remove('alert'); }, 900);
  }
  function floatTextScreen(x, y, text, cls) {
    const fs = fsNow();
    x = clamp(x, fs * 4.5, innerWidth - fs * 4.5);
    y = clamp(y, fs * 5.6, innerHeight - fs * 4.8);
    const d = document.createElement('div');
    d.className = 'floatTxt ' + (cls || '');
    d.textContent = text;
    d.style.left = x.toFixed(1) + 'px'; d.style.top = y.toFixed(1) + 'px';
    EL.floats.appendChild(d);
    setTimeout(() => { if (d.parentNode) d.parentNode.removeChild(d); }, 1550);
  }
  function floatTextWorld(x, y, z, text, cls) {
    _v3.set(x, y, z).project(camera);
    if (_v3.z > 1) return;
    floatTextScreen((_v3.x * 0.5 + 0.5) * innerWidth, (-_v3.y * 0.5 + 0.5) * innerHeight, text, cls);
  }
  function flashFloat(x, y, z, text, cls) { floatTextWorld(x, y, z, text, cls); }

  /* v6: 버거가 완성됐는데 사이드(감튀·콜라)가 아직 없으면 튀김/서빙 탭 알림 점을 계속 켜 둔다 */
  function sideNeeds(o) {
    const res = { burgerDone: false, fries: false, cola: false };
    if (!o) return res;
    const deliv = isDelivOrder(o);
    const t = G.tray, bag = (deliv && G.delivery) ? G.delivery.bag : null;
    const onTray = !!(t.burger && t.burger.menu === o.menu && (deliv ? !!t.burger.deliv : !t.burger.deliv));
    const done = deliv ? (!!(bag && bag.burger) || onTray) : onTray;
    res.burgerDone = done;
    if (!done) return res;
    const haveFries = deliv ? (bag.fries >= 1 || t.fries >= 1 || G.warmer.some(w => !!w)) : t.fries >= 1;
    const haveCola = deliv ? (bag.cola >= 1 || t.cola >= 1) : t.cola >= 1;
    res.fries = !!(o.fries && !haveFries);
    res.cola = !!(o.cola && !haveCola);
    return res;
  }
  function deliverySideNeeds() {
    const res = { fries: false, cola: false };
    const d = G.delivery; if (!d) return res;
    const t = G.tray;
    const gotBurger = !!d.bag.burger || !!(t.burger && t.burger.menu === d.menu && t.burger.deliv);
    if (!gotBurger) return res;
    res.fries = !!(d.fries && !(d.bag.fries >= 1 || t.fries >= 1 || G.warmer.some(w => !!w)));
    res.cola = !!(d.cola && !(d.bag.cola >= 1 || t.cola >= 1));
    return res;
  }

  function updateHUD() {
    // clock / day
    const ds = 'DAY ' + G.day + ' · ' + clockStr();
    if (ui.day !== ds) { ui.day = ds; EL.dayTxt.textContent = ds; }
    EL.dayFill.style.width = clamp(G.dayClock / CFG.dayLen * 100, 0, 100).toFixed(1) + '%';
    // closing badge (마감 · 남은 N명)
    const closingOn = !!G.isClosing;
    if (ui.closing !== closingOn) {
      ui.closing = closingOn;
      EL.pillClosing.classList.toggle('hidden', !closingOn);
      EL.pillDay.classList.toggle('closing', closingOn);
      if (!closingOn) ui.closingTxt = null;
    }
    if (closingOn) {
      const ct = '마감 · 남은 ' + G.queue.length + '명';
      if (ui.closingTxt !== ct) { ui.closingTxt = ct; EL.closingTxt.textContent = ct; }
    }
    // cash
    const cs = fmtW(G.cash);
    if (ui.cash !== cs) {
      ui.cash = cs; EL.cashTxt.textContent = cs;
      EL.pillCash.classList.toggle('neg', G.cash < 0);
      const neg = G.cash < 0;
      if (neg && !ui.cashNeg) { ui.cashNeg = true; toast('💸 재료비로 잔고가 부족해요 — 주문을 완성해 회복하세요!'); }
      if (!neg) ui.cashNeg = false;
    }
    // v5: 별점 · 2호점 배지(왼쪽 보조 줄) · 상점 알림 점
    const rs = G.rating.toFixed(1);
    if (ui.rating !== rs) { ui.rating = rs; EL.ratingTxt.textContent = rs; EL.pillRating.classList.toggle('top', G.rating >= 4.9); }
    /* v7: 매장 전환 토글 [1호점] [2호점] — 2호점 오픈 후에만 표시, 지금 매장이 강조되고 무인 매장은 알바가 있으면 '₩' 표시 */
    const swOn = !!(G.storeLevel >= 2 && G.stores[1]);
    if (ui.swOn !== swOn) { ui.swOn = swOn; EL.storeSwitch.classList.toggle('hidden', !swOn); }
    if (swOn) {
      if (ui.activeStoreBtn !== G.activeStore) {
        ui.activeStoreBtn = G.activeStore;
        EL.btnStore1.classList.toggle('on', G.activeStore === 0); EL.btnStore2.classList.toggle('on', G.activeStore === 1);
        EL.btnStore1.setAttribute('aria-pressed', G.activeStore === 0 ? 'true' : 'false');
        EL.btnStore2.setAttribute('aria-pressed', G.activeStore === 1 ? 'true' : 'false');
      }
      const earn0 = G.activeStore !== 0 && passiveRate(G.stores[0], 0) > 0;
      const earn1 = G.stores[1] && G.activeStore !== 1 && passiveRate(G.stores[1], 1) > 0;
      if (ui.earn0 !== earn0) { ui.earn0 = earn0; EL.btnStore1.classList.toggle('earn', earn0); EL.btnStore1.title = earn0 ? '무인 매장 — 자동 매출 올리는 중' : ''; }
      if (ui.earn1 !== earn1) { ui.earn1 = earn1; EL.btnStore2.classList.toggle('earn', earn1); EL.btnStore2.title = earn1 ? '무인 매장 — 자동 매출 올리는 중' : ''; }
    }
    const subHide = !G.started || G.isClosing;
    if (ui.subHide !== subHide) { ui.subHide = subHide; EL.leftSub.classList.toggle('hidden', subHide); }
    const shopNudge = !!(G.started && (MISSIONS.some(missionReady) || (canShopBuy() && G.storeLevel < 2 && G.missionsClaimed.length >= BRANCH2_MIN_MISSIONS && G.cash >= BRANCH2_FEE)));
    if (ui.shopNudge !== shopNudge) { ui.shopNudge = shopNudge; EL.shopDot.classList.toggle('hidden', !shopNudge); }
    // combo
    if (ui.combo !== G.combo) {
      ui.combo = G.combo;
      EL.comboTxt.textContent = 'COMBO x' + G.combo;
      EL.pillCombo.classList.toggle('hot', G.combo >= 2);
    }
    // bubbles patience
    for (let i = 0; i < BUB.length; i++) {
      const o = G.queue[i], b = BUB[i];
      if (o && b.bar) {
        const f = clamp(o.pat / o.maxPat, 0, 1);
        b.bar.style.width = (f * 100).toFixed(0) + '%';
        b.bar.style.background = f > 0.5 ? '#3fae58' : (f > 0.25 ? '#f2a13c' : '#e04a3a');
      }
    }
    // recipe strip (cheap key check)
    updateRecipeStrip(false);
    // serve/tray trash/cola visuals
    const o = activeOrder();
    const co = cookTarget();
    const ready = !!(o && canServeOrder(o));
    EL.btnServe.classList.toggle('ready', ready);
    EL.btnServe.classList.toggle('empty', !ready);
    EL.btnTrayTrash.classList.toggle('hidden', !(G.started && camFocus === 'serve' && !trayEmpty()));
    const colaBtn = EL.btnCola;
    const colaShow = !!(G.started && G.up.menuCola);
    if (ui.colaShow !== colaShow) { ui.colaShow = colaShow; colaBtn.classList.toggle('hidden', !colaShow); }
    if (colaShow) {
      colaBtn.classList.toggle('pouring', G.cola.pouring);
      colaBtn.style.setProperty('--p', (G.cola.pouring ? G.cola.p * 100 : 0).toFixed(0) + '%');
    }
    // warm-plate patty button
    const plateBtn = V.plateBtnEl;
    if (plateBtn) {
      const n = G.plate.length;
      if (EL.plateCnt._n !== n) { EL.plateCnt._n = n; EL.plateCnt.textContent = String(n); EL.plateCnt.style.display = n > 0 ? '' : 'none'; }
      const wantPatty = !!(co && !G.tray.burger && G.board.stack.length < recipeOf(co).length && recipeOf(co)[G.board.stack.length] === 'patty');
      plateBtn.classList.toggle('dim', n === 0);
      plateBtn.classList.toggle('pulse', wantPatty && n > 0);
      plateBtn.classList.toggle('deny', false);
    }
    // strip undo/clear
    if (EL.btnUndo) {
      const hasStack = G.board.stack.length > 0;
      if (ui.hasStack !== hasStack) { ui.hasStack = hasStack; EL.btnUndo.classList.toggle('hidden', !hasStack); EL.btnBoardClear.classList.toggle('hidden', !hasStack); }
    }
    // bin lock visuals
    for (const b of K.bins) {
      if (b.lock) { const el = BIN_EL[b.ing]; const locked = !G.up[b.lock]; if (el && el._locked !== locked) { el._locked = locked; el.classList.toggle('locked', locked); el.querySelector('.bEmo').textContent = locked ? '🔒' : b.emoji; } }
    }
    // tab alerts — 알바가 맡아서 조리 중인 일은 빨간 점을 끄고, 탭에 작은 '조리 중' 표시
    const gHired = G.staff.grill.hired, fHired = G.staff.fry.hired;
    let aGrill = false, aFry = false, aAssemble = false, aServe = false;
    const nG = grillActiveCount(), nF = fryActiveCount();
    for (let i = 0; i < nG; i++) {
      const p = G.grill.slots[i].patty; if (!p) continue;
      if (p.by === 'staff' && gHired) continue; // 알바가 굽는 중
      if (p.phase === 'burnt') aGrill = true;
      else if (p.phase === 'A' && p.p >= CFG.flipWin[0] && p.p <= CFG.flipWin[1]) aGrill = true;
      else if (p.phase === 'B' && p.p >= CFG.plateWin[0] && p.p <= CFG.plateWin[1]) aGrill = true;
    }
    for (let i = 0; i < nF; i++) {
      const b = G.fry.baskets[i]; if (!b) continue;
      if (b.by === 'staff' && fHired) continue; // 알바가 튀기는 중
      if (b.st === 'burnt') aFry = true;
      else if (b.st === 'frying' && b.p >= CFG.fryWin[0] && b.p <= CFG.fryWin[1]) aFry = true;
    }
    if (co && !G.tray.burger && G.board.stack.length < recipeOf(co).length) {
      const next = recipeOf(co)[G.board.stack.length];
      if (!G.staff.assemble.hired && (next !== 'patty' || G.plate.length > 0)) aAssemble = true;
    }
    /* v6: 버거 완성 후 남은 감튀/콜라 — 튀김/서빙 탭 알림 점 유지 (사장이 직접 해야 할 때) */
    const sd = sideNeeds(co);
    const ddSide = (G.delivery && G.delivery !== co) ? deliverySideNeeds() : { fries: false, cola: false };
    if ((sd.fries || ddSide.fries) && !fHired) aFry = true;
    if ((sd.cola || ddSide.cola) && !G.staff.counter.hired) aServe = true;
    aServe = (ready && !G.staff.counter.hired) || aServe; // 카운터 알바가 서빙하면 사장이 누를 필요 없음
    setTabAlert('grill', aGrill); setTabAlert('fry', aFry); setTabAlert('assemble', aAssemble); setTabAlert('serve', aServe);
    setTabBusy('grill', staffBusy('grill')); setTabBusy('fry', staffBusy('fry'));
    setTabBusy('assemble', staffBusy('assemble')); setTabBusy('serve', staffBusy('counter'));
    updateWarmerUI();
    updateDeliveryUI();
  }
  function updateWarmerUI() {
    for (let s = 0; s < 3; s++) {
      const el = WSLOT_EL[s]; if (!el) continue;
      const held = G.warmer[s];
      const cls = 'wslot ' + (held ? 'full' : 'empty');
      if (el._cls !== cls) { el.className = cls; el._cls = cls; }
      const lbl = held ? '트레이로' : '빈 칸';
      if (el._lbl !== lbl) { el.querySelector('.wlbl').textContent = lbl; el._lbl = lbl; }
      const emo = held ? '' : '＋';
      if (el._emo !== emo) { el.querySelector('.wemo').textContent = emo; el._emo = emo; }
    }
    /* v6: 감튀 보관대에 담긴 개수 배지를 튀김 탭에 표시 */
    const heldN = G.warmer.filter(w => !!w).length;
    if (ui.heldN !== heldN && EL.fryHeldBadge) {
      ui.heldN = heldN;
      EL.fryHeldBadge.textContent = String(heldN);
      EL.fryHeldBadge.classList.toggle('hidden', heldN <= 0);
    }
  }
  function setTabAlert(f, on) {
    if (ui.alert[f] === on) return;
    ui.alert[f] = on;
    const t = TAB_EL[f]; if (t) t.classList.toggle('alert', !!on);
  }
  function setTabBusy(f, on) {
    if (ui.busy[f] === on) return;
    ui.busy[f] = on;
    const t = TAB_EL[f]; if (t) t.classList.toggle('busy', !!on);
  }

  function updateRingButtons() {
    const nG = grillActiveCount(), nF = fryActiveCount();
    for (let i = 0; i < 4; i++) {
      const el = RING_GRILL[i], s = G.grill.slots[i], p = s.patty;
      let cls = 'gslot ringbtn', lbl = '패티 굽기', prog = 0, rc = 'rgba(255,255,255,.55)';
      if (i >= nG) { cls += ' locked'; lbl = '잠김'; }
      else if (!p) { cls += ' empty'; }
      else if (p.phase === 'burnt') { cls += ' burnt'; lbl = '버리기!'; prog = 1; rc = '#e04a3a'; }
      else if (p.by === 'staff' && G.staff.grill.hired) { cls += ' staffcook'; lbl = '조리 중'; prog = clamp(p.p, 0, 1); rc = '#9fa8b0'; }
      else if (p.phase === 'A') {
        prog = clamp(p.p, 0, 1);
        if (p.p >= CFG.flipWin[0] && p.p <= CFG.flipWin[1]) { cls += ' perfect'; lbl = '뒤집기!'; rc = '#4ad06a'; }
        else { lbl = '굽는 중'; rc = p.p > 1 ? '#e04a3a' : '#f2b63c'; }
      } else {
        prog = clamp(p.p, 0, 1);
        if (p.p >= CFG.plateWin[0] && p.p <= CFG.plateWin[1]) { cls += ' perfect'; lbl = '접시로!'; rc = '#4ad06a'; }
        else { lbl = p.p < CFG.plateMin ? '뒤집음' : '굽는 중'; rc = p.p > 1 ? '#e04a3a' : '#f2b63c'; }
      }
      if (el._cls !== cls) { el.className = cls; el._cls = cls; }
      if (el._lbl !== lbl) { el.querySelector('.rlbl').textContent = lbl; el._lbl = lbl; }
      el.style.setProperty('--p', prog.toFixed(3)); el.style.setProperty('--rc', rc);
    }
    for (let i = 0; i < 2; i++) {
      const el = RING_FRY[i], bk = G.fry.baskets[i];
      let cls = 'fbask ringbtn', lbl = '감튀 튀기기', prog = 0, rc = 'rgba(255,255,255,.55)';
      if (i >= nF) { cls += ' locked'; lbl = '잠김'; }
      else if (bk.st === 'empty') { cls += ' empty'; }
      else if (bk.st === 'burnt') { cls += ' burnt'; lbl = '버리기!'; prog = 1; rc = '#e04a3a'; }
      else if (bk.by === 'staff' && G.staff.fry.hired) { cls += ' staffcook'; lbl = '조리 중'; prog = clamp(bk.p, 0, 1); rc = '#9fa8b0'; }
      else {
        prog = clamp(bk.p, 0, 1);
        if (bk.p >= CFG.fryWin[0] && bk.p <= CFG.fryWin[1]) { cls += ' perfect'; lbl = '꺼내기!'; rc = '#4ad06a'; }
        else { lbl = '튀기는 중'; rc = bk.p > 1 ? '#e04a3a' : '#f2b63c'; }
      }
      if (el._cls !== cls) { el.className = cls; el._cls = cls; }
      if (el._lbl !== lbl) { el.querySelector('.rlbl').textContent = lbl; el._lbl = lbl; }
      el.style.setProperty('--p', prog.toFixed(3)); el.style.setProperty('--rc', rc);
    }
  }

  /* ============================================================
     VISUAL SYNC (state → three)
     ============================================================ */
  const C_RAW = new THREE.Color(0xc96a55), C_MID = new THREE.Color(0x7a3e1c), C_DONE = new THREE.Color(0x5c2c12), C_BURNT = new THREE.Color(0x1a0f09);
  const _col = new THREE.Color();
  let smokeAcc = 0;

  function applyUnlocksVisual() {
    if (V.colaGrp) V.colaGrp.visible = !!G.up.menuCola;
    if (V.baconLid) V.baconLid.visible = !G.up.menuBacon;
    for (let i = 0; i < 2; i++) { if (V.baskets[i]) V.baskets[i].visible = i < fryActiveCount(); }
  }

  function updateVisuals(dt, paused) {
    const gdt = paused ? 0 : dt;
    smokeAcc -= gdt;

    /* patties on the grill */
    for (let i = 0; i < 4; i++) {
      const mesh = V.pattyMeshes[i], p = G.grill.slots[i].patty;
      if (i >= grillActiveCount() || !p) { mesh.visible = false; continue; }
      mesh.visible = true;
      if (p.phase === 'burnt') _col.copy(C_BURNT);
      else if (p.p < 0.5) _col.copy(C_RAW).lerp(C_MID, p.p / 0.5);
      else _col.copy(C_MID).lerp(C_DONE, clamp((p.p - 0.5) / 0.5, 0, 1));
      mesh.material.color.copy(_col);
      mesh.position.set(K.grillX[i], 0.992, K.grillZ);
      const s = 1 + Math.sin(clockT * 8 + i) * 0.012;
      mesh.scale.set(s, 1 - clamp(p.p, 0, 1) * 0.14, s);
      if (!paused && p.phase !== 'burnt' && smokeAcc <= 0 && Math.random() < 0.3) spawnSmoke(K.grillX[i], 1.17, K.grillZ, rnd(0.055, 0.085));
    }

    /* cooked patties on warm plate */
    for (let i = 0; i < 4; i++) {
      const pm = V.plateMeshes[i];
      pm.visible = i < G.plate.length;
      if (pm.visible) pm.material.color.set(G.plate[i].quality === 'perfect' ? 0x9a5328 : 0x80441f);
    }

    /* fry baskets */
    for (let i = 0; i < 2; i++) {
      const bg = V.baskets[i], fg = V.basketFries[i], bk = G.fry.baskets[i];
      const on = i < fryActiveCount();
      bg.visible = on;
      if (!on) continue;
      fg.visible = bk.st !== 'empty';
      if (fg.visible) {
        let c = 0xf6e7b0;
        if (bk.st === 'burnt') c = 0x4a301c;
        else if (bk.p >= 0.5) c = new THREE.Color(0xf6e7b0).lerp(new THREE.Color(0xf2b63c), clamp((bk.p - 0.5) / 0.5, 0, 1)).getHex();
        else c = new THREE.Color(0xf6e7b0).lerp(new THREE.Color(0xf5d372), bk.p / 0.5).getHex();
        for (const f of fg.children) f.material.color.setHex(c);
        bg.position.y = 1.012 + (bk.st === 'frying' ? Math.sin(clockT * 22 + i) * 0.008 : 0);
        if (!paused && bk.st === 'frying' && smokeAcc <= 0 && Math.random() < 0.25) spawnSmoke(K.fryX[i], 1.14, K.fryZ, rnd(0.055, 0.085));
      } else bg.position.y = 1.012;
    }

    /* cola */
    if (V.colaPourCup) {
      V.colaPourCup.visible = G.cola.pouring;
      if (G.cola.pouring) V.colaPourCup.scale.y = 1;
    }

    /* board pop-in */
    if (boardGroup) {
      for (const ch of boardGroup.children) {
        if (ch.userData.pop !== undefined && ch.userData.pop < 1) {
          ch.userData.pop = Math.min(1, ch.userData.pop + gdt * 8 + (gdt === 0 ? 0 : 0.001));
          const k = ch.userData.pop;
          const sc = 1 + (1 - k) * 0.3;
          ch.scale.set(sc, 1 + (1 - k) * 0.5, sc);
        }
      }
    }

    updateSmoke(dt, !paused);
    updateCustomersVisual(dt);
  }

  function updateCustomersVisual(dt) {
    for (const entry of Array.from(custObjs.entries())) {
      const id = entry[0], c = entry[1];
      const grp = c.group;
      c.t += dt;
      if (c.state === 'wait') {
        const idx = G.queue.indexOf(c.order);
        if (idx >= 0) {
          const tx = K.custPos[idx][0], tz = K.custPos[idx][1];
          const k = 1 - Math.exp(-dt * 6);
          grp.position.x += (tx - grp.position.x) * k;
          grp.position.z += (tz - grp.position.z) * k;
          grp.position.y = Math.sin(c.t * 2.6 + c.seed) * 0.012;
          grp.rotation.y = Math.sin(c.t * 1.2 + c.seed) * 0.06;
          grp.rotation.z = 0;
        }
        if (grp.scale.x < 1) { const s = Math.min(1, grp.scale.x + dt * 4.2); grp.scale.setScalar(Math.max(0.01, s)); }
      } else if (c.state === 'happy') {
        c.anim += dt;
        grp.position.x -= dt * 3.0; // 순서가 바뀌자마자 옆으로 빠져 다음 손님과 겹치지 않게
        grp.position.y = Math.abs(Math.sin(c.anim * 9)) * 0.16 * Math.max(0, 1 - c.anim * 1.05);
        grp.rotation.z = Math.sin(c.anim * 18) * 0.04;
        if (c.anim >= 0.95) { c.state = 'leaving'; c.leaveT = 0; }
      } else if (c.state === 'angry') {
        c.anim += dt;
        grp.position.x -= dt * 3.0;
        grp.rotation.z = Math.sin(c.anim * 28) * 0.07;
        if (c.anim >= 0.85) { c.state = 'leaving'; c.leaveT = 0; }
      } else if (c.state === 'leaving') {
        c.leaveT += dt;
        grp.position.x -= dt * 2.6;
        grp.rotation.z = 0;
        const s = Math.max(0.001, 1 - c.leaveT * 2.1);
        grp.scale.setScalar(s);
        if (c.leaveT >= 0.5 || grp.position.x < -2.8) { removeObjFromScene(grp); custObjs.delete(id); }
      }
    }
  }

  /* ============================================================
     SHOP UI
     ============================================================ */
  let shopTab = 'staff';
  function openShop(fromSettle) {
    G.shopOpen = true;
    G.shopFromSettle = !!fromSettle;
    if (!fromSettle) { EL.settleModal.classList.add('hidden'); G.settleOpen = false; }
    else EL.settleModal.classList.add('hidden');
    EL.shopModal.classList.remove('hidden');
    renderShop();
    sfx('click');
  }
  function closeShop() {
    EL.shopModal.classList.add('hidden');
    G.shopOpen = false;
    sfx('click');
    if (G.shopFromSettle) {
      G.shopFromSettle = false;
      EL.stCash.textContent = fmtW(G.cash);
      EL.settleModal.classList.remove('hidden');
      G.settleOpen = true;
      renderShop();
    }
  }
  function missionHTML() {
    const canBuy = canShopBuy();
    const doneN = G.missionsClaimed.length;
    const claimable = MISSIONS.filter(missionReady).length;
    let html = '<div class="mTop">' +
      '<span class="mStat"><b>★ ' + G.rating.toFixed(1) + '</b> 별점</span>' +
      '<span class="mStat">누적 매출 <b>' + fmtW(G.totalSales) + '</b></span>' +
      '<span class="mStat">🛵 배달 <b>' + G.deliveryCount + '건</b></span>' +
      '<span class="mStat">미션 보상 <b>' + doneN + '/' + MISSIONS.length + '</b></span>' +
      (claimable ? '<span class="mNudge">🎁 받을 보상 ' + claimable + '개!</span>' : '') +
      (G.storeLevel >= 2 ? '<span class="mNudge">🏪 2호점 OPEN · 상단 [1호점]/[2호점] 전환</span>' : '') +
      '</div>';
    if (!canBuy) html += '<div class="lockNote soft">🔒 2호점 확장은 <b>하루 마감 정산 후</b>에 열 수 있어요 · 🎁 미션 보상은 지금 받아도 돼요!</div>';
    html += '<div class="mGrid">';
    for (const m of MISSIONS) {
      const done = missionDone(m), ready = missionReady(m);
      const p = missionProg(m), pct = clamp(p / m.target, 0, 1) * 100;
      let act;
      if (done) act = '<span class="maxed">✓ 완료</span>';
      else if (ready) act = '<button class="buyBtn" data-kind="mission" data-id="' + m.id + '">보상 받기<em>+' + fmtW(m.reward) + '</em></button>';
      else act = '<span class="msnWait">진행 중</span>';
      html += '<div class="msn' + (done ? ' done' : (ready ? ' ready' : '')) + '">' +
        '<div class="msnIco">' + m.ico + '</div>' +
        '<div class="msnInfo"><div class="msnName">' + m.short + '</div>' +
        '<div class="msnBar"><i style="width:' + pct.toFixed(0) + '%"></i></div>' +
        '<div class="msnProg">' + m.fmt(p) + ' / ' + m.fmt(m.target) + ' · 보상 +' + fmtW(m.reward) + '</div></div>' +
        '<div class="msnAct">' + act + '</div></div>';
    }
    const lv2 = G.storeLevel >= 2;
    const msOk = doneN >= BRANCH2_MIN_MISSIONS;
    const cashOk = G.cash >= BRANCH2_FEE;
    const can = !lv2 && canBuy && msOk && cashOk;
    let brAct;
    if (lv2) brAct = '<span class="maxed">2호점 OPEN</span>';
    else if (!canBuy) brAct = '<button class="buyBtn lock brBuy" data-kind="locked">마감 후 구매<em>' + fmtW(BRANCH2_FEE) + '</em></button>';
    else brAct = '<button class="buyBtn brBuy' + (can ? '' : ' no') + '" data-kind="branch2">' + (msOk ? '2호점 열기' : '미션 ' + (BRANCH2_MIN_MISSIONS - doneN) + '개 더') + '<em>' + fmtW(BRANCH2_FEE) + '</em></button>';
    html += '<div class="brCard' + (lv2 ? ' open' : '') + '">' +
      '<div class="brIco">' + (lv2 ? '🏪' : '🚗') + '</div>' +
      '<div class="brInfo"><div class="brName">' + (lv2 ? '2호점 · 드라이브스루 <span>영업 중!</span>' : '2호점 · 드라이브스루 확장 <span>확장비 ' + fmtW(BRANCH2_FEE) + '</span>') + '</div>' +
      '<div class="brDesc">' + (lv2 ? 'Lv.0 새 매장부터 따로 키우기 · 메뉴 +25% · 손님·배달 팁 +20% · 무인 매장 자동 매출' : '메뉴 가격 +25% · 손님 방문·고가 주문 증가 · 배달 팁 +20% · 2호점은 Lv.0부터 따로 키우기') + '</div>' +
      (lv2 ? '' : '<div class="brReq"><span class="' + (msOk ? 'ok' : '') + '">미션 보상 ' + doneN + '/' + BRANCH2_MIN_MISSIONS + '</span><span class="' + (cashOk ? 'ok' : '') + '">확장비 ' + (cashOk ? '준비 OK' : fmtW(Math.max(0, G.cash)) + ' / ' + fmtW(BRANCH2_FEE)) + '</span></div>') +
      '</div>' +
      '<div class="brAct">' + brAct + '</div>' +
      '</div>';
    html += '</div>';
    return html;
  }
  function renderShop() {
    EL.shopCash.textContent = fmtW(G.cash);
    /* v7: 어느 매장을 관리 중인지 헤더 배지로 표시 */
    if (EL.shopStore) {
      EL.shopStore.textContent = (G.activeStore === 1 ? '🏪 2호점 관리 중' : '🏠 1호점 관리 중');
      EL.shopStore.classList.toggle('s2', G.activeStore === 1);
    }
    EL.shopTabStaff.classList.toggle('on', shopTab === 'staff');
    EL.shopTabGear.classList.toggle('on', shopTab === 'gear');
    EL.shopTabMission.classList.toggle('on', shopTab === 'mission');
    const body = EL.shopBody;
    const canBuy = canShopBuy();
    const lockNote = '<div class="lockNote">🔒 영업 중 — 알바 고용·승급·장비·메뉴는 <b>하루 마감 정산 후</b> 이 상점에서 살 수 있어요!</div>';
    if (shopTab === 'staff') {
      let wageSum = 0;
      for (const r of STAFF_ORDER) if (G.staff[r].hired) wageSum += wageOf(r, G.staff[r].lv);
      let html = (canBuy ? '' : lockNote) + '<div class="wageNote"><span>오늘 알바 일당 합계 (하루 마감 때 빠져요)</span><b>' + (wageSum ? '-' + fmtW(wageSum) : '₩0') + '</b></div><div class="sGrid">';
      for (const role of STAFF_ORDER) {
        const def = STAFF[role], st = G.staff[role];
        const hired = st.hired, lv = st.lv;
        const nextCost = hired ? upCostOf(role, lv) : def.hire;
        const can = canBuy && G.cash >= nextCost;
        let actHtml;
        if (hired && lv >= CFG.maxStaffLv) actHtml = '<span class="maxed">MAX</span>';
        else if (!canBuy) actHtml = '<button class="buyBtn lock" data-kind="locked">마감 후 구매<em>' + fmtW(nextCost) + '</em></button>';
        else if (hired) actHtml = '<button class="buyBtn' + (can ? '' : ' no') + '" data-kind="staffUp" data-role="' + role + '">Lv.' + (lv + 1) + '<em>' + fmtW(nextCost) + '</em></button>';
        else actHtml = '<button class="buyBtn' + (can ? '' : ' no') + '" data-kind="staffHire" data-role="' + role + '">고용<em>' + fmtW(def.hire) + '</em></button>';
        html += '<div class="sCard' + (hired ? ' hired' : '') + '" data-role="' + role + '">' +
          '<div class="sAva" style="--c:' + def.color + '">' + def.emoji + '</div>' +
          '<div class="sInfo"><div class="sName">' + def.name + (hired ? ' <span class="lv">Lv.' + lv + '</span>' : '') + '</div>' +
          '<div class="sDesc">' + def.desc + '</div>' +
          '<div class="sMeta">' + (hired ? ('일당 ' + fmtW(wageOf(role, lv)) + ' · ' + (lv >= CFG.maxStaffLv ? '최고 레벨!' : '속도 ' + Math.round(100 / (1 - 0.09 * (lv - 1))) + '%')) : ('고용 ' + fmtW(def.hire) + ' · 일당 ' + fmtW(def.wage))) + '</div></div>' +
          '<div class="sAct">' + actHtml + '</div></div>';
      }
      html += '</div>';
      body.innerHTML = html;
    } else if (shopTab === 'gear') {
      let html = (canBuy ? '' : lockNote) + '<div class="uList">';
      for (const key of UP_KEYS) {
        const def = UPS[key], lv = G.up[key] || 0, max = def.max;
        const maxed = lv >= max;
        const cost = maxed ? 0 : def.costs[lv];
        const can = !maxed && canBuy && G.cash >= cost;
        let actHtml;
        if (maxed) actHtml = '<span class="maxed">완료</span>';
        else if (!canBuy) actHtml = '<button class="buyBtn lock" data-kind="locked">마감 후 구매<em>' + fmtW(cost) + '</em></button>';
        else actHtml = '<button class="buyBtn' + (can ? '' : ' no') + '" data-kind="up" data-up="' + key + '">' + (key.indexOf('menu') === 0 ? '해금' : '강화') + '<em>' + fmtW(cost) + '</em></button>';
        html += '<div class="uRow' + (maxed ? ' done' : '') + '" data-up="' + key + '">' +
          '<div class="uIco">' + def.emoji + '</div>' +
          '<div class="uInfo"><div class="uName">' + def.name + ' <span>' + def.val(lv) + '</span></div><div class="uDesc">' + (maxed ? '최대 단계 완료!' : (lv + ' / ' + max + ' 단계')) + '</div></div>' +
          '<div>' + actHtml + '</div></div>';
      }
      html += '</div>';
      body.innerHTML = html;
    } else {
      body.innerHTML = missionHTML();
    }
    /* v6: 스크롤 힌트 — 더 있는데 잘려 보이면 아래 페이드 + '↓ 스크롤' 표시 (끝까지 내리면 사라짐) */
    body.scrollTop = 0;
    updateShopScrollCue();
    requestAnimationFrame(updateShopScrollCue);
  }
  function updateShopScrollCue() {
    const body = EL.shopBody, wrap = EL.shopBodyWrap, cue = EL.shopScrollCue;
    if (!body || !wrap) return;
    const can = body.scrollHeight - body.scrollTop - body.clientHeight > 6;
    wrap.classList.toggle('can-scroll', can);
    if (cue) cue.classList.toggle('hidden', !can);
  }
  function buyAction(kind, role, up, id) {
    if (kind === 'locked') {
      sfx('bad');
      toast('🔒 영업 중에는 구매·강화할 수 없어요 — 하루 마감 정산 후 상점에서 구매하세요!');
      return;
    }
    if (!canShopBuy() && kind !== 'mission') {
      sfx('bad');
      toast('🔒 영업 중에는 구매·강화·2호점 확장은 하루 마감 정산 후에만 가능해요!');
      return;
    }
    let cost = 0, ok = false, label = '';
    if (kind === 'staffHire') {
      cost = STAFF[role].hire;
      if (G.staff[role].hired) return;
      if (G.cash < cost) { sfx('bad'); toast('돈이 부족해요! 손님을 더 서빙해 보세요 💪'); return; }
      G.cash -= cost; G.staff[role].hired = true; G.staff[role].lv = 1;
      ok = true; label = STAFF[role].name + ' 고용 완료!';
    } else if (kind === 'staffUp') {
      const st = G.staff[role];
      if (!st.hired || st.lv >= CFG.maxStaffLv) return;
      cost = upCostOf(role, st.lv);
      if (G.cash < cost) { sfx('bad'); toast('돈이 부족해요!'); return; }
      G.cash -= cost; st.lv++;
      ok = true; label = STAFF[role].name + ' Lv.' + st.lv + ' 승급!';
    } else if (kind === 'up') {
      const def = UPS[up], lv = G.up[up] || 0;
      if (lv >= def.max) return;
      cost = def.costs[lv];
      if (G.cash < cost) { sfx('bad'); toast('돈이 부족해요!'); return; }
      G.cash -= cost; G.up[up] = lv + 1;
      ok = true; label = def.name + ' 완료!';
    } else if (kind === 'mission') {
      const m = missionById(id);
      if (!m || missionDone(m)) return;
      if (!missionReady(m)) { sfx('bad'); toast('아직 미션을 달성하지 못했어요!'); return; }
      G.missionsClaimed.push(m.id);
      G.cash += m.reward;
      ok = true; label = '🎯 ' + m.short + ' 완료! 보상 +' + fmtW(m.reward);
    } else if (kind === 'branch2') {
      if (G.storeLevel >= 2) return;
      if (G.missionsClaimed.length < BRANCH2_MIN_MISSIONS) { sfx('bad'); toast('🎯 미션 보상을 ' + BRANCH2_MIN_MISSIONS + '개 먼저 완료하세요!'); return; }
      if (G.cash < BRANCH2_FEE) { sfx('bad'); toast('확장비가 ' + fmtW(BRANCH2_FEE - Math.max(0, G.cash)) + ' 부족해요!'); return; }
      G.cash -= BRANCH2_FEE;
      unlockBranch2(); // v7: storeLevel=2 + 2호점(Lv.0) 생성
      ok = true; label = '🏪 2호점 · 드라이브스루 오픈! 이제 상단 [1호점]/[2호점]으로 오가요';
    }
    if (!ok) return;
    if (kind === 'staffHire') spawnStaffModel(role);
    applyUnlocksVisual();
    applyStoreLevelVisual();
    if (G.settle) G.settle.cash = Math.round(G.cash); // v6: 정산 중 구매 즉시 정산 스냅샷에도 반영
    save(); // v6: 정산 중 구매·강화·미션 수령도 즉시 저장
    sfx(kind === 'staffUp' || kind === 'mission' || kind === 'branch2' ? 'levelup' : 'buy');
    toast('✅ ' + label);
    renderShop();
    updateHUD();
  }

  /* ============================================================
     MEMO (불편·버그 메모)
     ============================================================ */
  const MEMO_KEY = 'burger_boss_memos_v1';
  const MEMO_CATS = ['🎮 조작/UI', '🍔 조리/레시피', '🧑‍🍳 알바', '💰 상점/밸런스', '🐞 버그', '💡 아이디어'];
  const MEMO = { open: false, cat: '🐞 버그', list: [], confirmClear: false };
  let memoConfirmT = 0;
  function memoLoad() {
    try { const raw = localStorage.getItem(MEMO_KEY); const arr = raw ? JSON.parse(raw) : []; MEMO.list = Array.isArray(arr) ? arr.filter(x => x && typeof x.t === 'string') : []; }
    catch (e) { MEMO.list = []; }
  }
  function memoSave() { try { localStorage.setItem(MEMO_KEY, JSON.stringify(MEMO.list)); } catch (e) { } }
  function fmtStamp(ts) {
    const d = new Date(ts), p = n => String(n).padStart(2, '0');
    return p(d.getMonth() + 1) + '/' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function memoContext() {
    const stationNames = { overview: '전체 화면', grill: '그릴', assemble: '조립', fry: '튀김', serve: '서빙' };
    const hired = STAFF_ORDER.filter(r => G.staff[r].hired).map(r => STAFF[r].name.replace(' 알바', '') + ' Lv.' + G.staff[r].lv);
    return {
      stamp: 'DAY ' + G.day + ' · ' + clockStr(),
      station: stationNames[camFocus] || '전체 화면',
      cash: fmtW(G.cash),
      combo: G.combo,
      staff: hired.length ? hired.join(', ') : '없음',
      served: G.statsDay ? G.statsDay.served : 0,
      rating: '★' + G.rating.toFixed(1),
      store: (G.activeStore === 1 ? '2호점' : '1호점') + (G.storeLevel >= 2 ? ' / 2호점 OPEN' : ''),
      delivery: G.delivery ? ('배달 ' + MENUS[G.delivery.menu].name + ' ' + Math.max(0, Math.ceil(G.delivery.timeLeft)) + 's') : '없음',
      ingCost: G.statsDay ? fmtW(G.statsDay.ingCost || 0) : '₩0',
      viewport: innerWidth + '×' + innerHeight + (document.body.classList.contains('portrait') ? ' (세로)' : ''),
    };
  }
  function memoRenderCtx() {
    const el = EL.memoCtx; if (!el) return;
    const c = memoContext(); el.innerHTML = '';
    const add = (txt, cls) => { const s = document.createElement('span'); if (cls) s.className = cls; s.textContent = txt; el.appendChild(s); };
    add('🕓 ' + c.stamp, 'ctxMain');
    add('🎥 ' + c.station);
    add('💰 ' + c.cash);
    add('⭐ x' + c.combo);
    add('🧑‍🍳 ' + c.staff);
    add('🍔 ' + c.served + '명');
    add('★ ' + c.rating);
    add('🏠 ' + c.store);
    add('🛵 ' + c.delivery);
    add('🥬 재료비 ' + c.ingCost);
    add('📐 ' + c.viewport);
  }
  function memoRenderCats() {
    const box = EL.memoCats; if (!box) return; box.innerHTML = '';
    MEMO_CATS.forEach(c => {
      const b = document.createElement('button'); b.type = 'button';
      b.className = 'catChip' + (MEMO.cat === c ? ' on' : ''); b.textContent = c;
      b.addEventListener('pointerdown', ev => { ev.preventDefault(); MEMO.cat = c; memoRenderCats(); sfx('click'); });
      box.appendChild(b);
    });
  }
  function memoRenderList() {
    const box = EL.memoList; if (!box) return; box.innerHTML = '';
    if (!MEMO.list.length) {
      const e = document.createElement('div'); e.className = 'memoEmpty';
      e.textContent = '아직 저장된 메모가 없어요.\n불편한 점이나 아이디어를 적어 보세요!';
      box.appendChild(e); return;
    }
    MEMO.list.forEach((m, idx) => {
      const it = document.createElement('div'); it.className = 'memoItem';
      const hd = document.createElement('div'); hd.className = 'memoHd';
      const cat = document.createElement('span'); cat.className = 'memoCat'; cat.textContent = m.cat || '🐞 버그';
      const ts = document.createElement('span'); ts.className = 'memoTs'; ts.textContent = fmtStamp(m.ts);
      const del = document.createElement('button'); del.type = 'button'; del.className = 'memoDel'; del.textContent = '삭제';
      del.addEventListener('pointerdown', ev => { ev.preventDefault(); ev.stopPropagation(); memoDelete(idx); });
      hd.append(cat, ts, del);
      const meta = document.createElement('div'); meta.className = 'memoMeta';
      meta.textContent = '🕓 ' + (m.stamp || '') + ' · 🎥 ' + (m.station || '') + ' · 💰 ' + (m.cash || '') + ' · ⭐ x' + (m.combo == null ? 0 : m.combo) + ' · 🧑‍🍳 ' + (m.staff || '') + ' · 🍔 ' + (m.served == null ? 0 : m.served) + '명 · 📐 ' + (m.viewport || '');
      const tx = document.createElement('div'); tx.className = 'memoText'; tx.textContent = m.t;
      it.append(hd, meta, tx); box.appendChild(it);
    });
  }
  function updateMemoBadge() {
    const b = EL.memoBadge; if (!b) return;
    const n = MEMO.list.length;
    b.textContent = n > 99 ? '99+' : String(n);
    b.classList.toggle('hidden', n === 0);
    EL.memoCount.textContent = n + '건';
    EL.memoCopy.disabled = n === 0; EL.memoClear.disabled = n === 0;
  }
  function memoRenderConfirm() { EL.memoConfirm.classList.toggle('hidden', !MEMO.confirmClear); }
  function memoCancelClear() { MEMO.confirmClear = false; clearTimeout(memoConfirmT); memoRenderConfirm(); }
  function memoFitVV() {
    const wrap = EL.memoWrap, vv = window.visualViewport;
    if (!wrap || !vv) return;
    wrap.style.top = Math.round(vv.offsetTop) + 'px';
    wrap.style.height = Math.round(vv.height) + 'px';
    wrap.style.bottom = 'auto';
    memoAutoGrow();
  }
  function memoResetVV() { const w = EL.memoWrap; if (w) { w.style.top = ''; w.style.height = ''; w.style.bottom = ''; } }
  /* 입력한 만큼 입력칸이 늘어나고(최대 높이까지) 넘치면 칸 안에서 스크롤 — 글씨가 화면 밖으로 나가지 않음 */
  function memoAutoGrow() {
    const ta = EL.memoText; if (!ta || !MEMO.open) return;
    const fs = fsNow();
    const wcs = getComputedStyle(EL.memoWrap);
    const wrapPad = (parseFloat(wcs.paddingTop) || 0) + (parseFloat(wcs.paddingBottom) || 0);
    const wrapH = (EL.memoWrap.clientHeight || window.innerHeight) - wrapPad;
    const headH = EL.memoHead.offsetHeight, footH = EL.memoFoot.offsetHeight, saveH = EL.memoSave.offsetHeight;
    const hintH = EL.memoHint.offsetHeight || 0;
    const avail = Math.max(fs * 3.3, wrapH - headH - footH - saveH - hintH - fs * 0.8);
    const maxH = Math.round(Math.min(fs * 15, avail));
    ta.style.height = 'auto';
    let h = Math.round(Math.min(Math.max(ta.scrollHeight + 6, fs * 2.6), maxH));
    ta.style.height = h + 'px';
    if (ta.scrollHeight > ta.clientHeight + 1 && h < maxH) {
      h = Math.round(Math.min(maxH, h + (ta.scrollHeight - ta.clientHeight) + 4));
      ta.style.height = h + 'px';
    }
    const over = ta.scrollHeight > ta.clientHeight + 1;
    ta.style.overflowY = over ? 'auto' : 'hidden';
    // 높이를 다시 재면서 스크롤이 맨 위로 튀는 문제 방지 — 지금 입력 중인 곳(캐럿)이 항상 보이게
    if (over) {
      const len = ta.value.length || 1;
      const atEnd = !(document.activeElement === ta && typeof ta.selectionEnd === 'number') || ta.selectionEnd >= len - 1;
      if (atEnd) ta.scrollTop = ta.scrollHeight;
      else ta.scrollTop = Math.round((ta.scrollHeight - ta.clientHeight) * (ta.selectionEnd / len));
    } else ta.scrollTop = 0;
  }
  function memoSetTyping(on) {
    const sh = EL.memoSheet; if (!sh) return;
    sh.classList.toggle('typing', !!on);
    if (EL.memoWrap) EL.memoWrap.classList.toggle('typing', !!on);
    if (on) {
      EL.memoBody.scrollTop = 0;
      memoFitVV();
      memoAutoGrow();
      requestAnimationFrame(memoAutoGrow);
    }
  }
  function openMemo() {
    MEMO.open = true; G.memoOpen = true; MEMO.confirmClear = false; clearTimeout(memoConfirmT);
    EL.memoHint.textContent = '';
    EL.memoText.value = '';
    EL.memoText.style.height = '';
    EL.memoCopyBox.classList.add('hidden');
    memoRenderCtx(); memoRenderCats(); memoRenderList(); memoRenderConfirm(); updateMemoBadge();
    EL.memoWrap.classList.remove('hidden');
    EL.memoBody.scrollTop = 0;
    memoFitVV();
    memoAutoGrow();
    sfx('click');
  }
  function closeMemo() {
    if (!MEMO.open) return;
    MEMO.open = false; G.memoOpen = false; MEMO.confirmClear = false; clearTimeout(memoConfirmT);
    memoSetTyping(false);
    const ae = document.activeElement; if (ae && (ae.tagName === 'TEXTAREA' || ae.tagName === 'INPUT')) ae.blur();
    EL.memoWrap.classList.add('hidden');
    memoResetVV();
    sfx('click');
  }
  function memoAdd() {
    const ta = EL.memoText, hint = EL.memoHint, txt = ta.value.trim();
    if (!txt) {
      hint.textContent = '메모 내용을 먼저 적어 주세요 ✍️'; sfx('bad');
      ta.classList.remove('shake'); void ta.offsetWidth; ta.classList.add('shake');
      setTimeout(() => ta.classList.remove('shake'), 350);
      return;
    }
    hint.textContent = '';
    const c = memoContext();
    const m = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), cat: MEMO.cat, t: txt, ts: Date.now(), stamp: c.stamp, station: c.station, cash: c.cash, combo: c.combo, staff: c.staff, served: c.served, viewport: c.viewport };
    MEMO.list.unshift(m); memoSave();
    ta.value = ''; MEMO.confirmClear = false; clearTimeout(memoConfirmT);
    const ae = document.activeElement; if (ae && ae.tagName === 'TEXTAREA') ae.blur();
    memoRenderCtx(); memoRenderList(); memoRenderConfirm(); updateMemoBadge(); memoAutoGrow();
    toast('메모 저장됨 📝'); sfx('click');
  }
  function memoDelete(idx) {
    if (idx < 0 || idx >= MEMO.list.length) return;
    MEMO.list.splice(idx, 1); memoSave();
    memoRenderList(); updateMemoBadge(); toast('메모 삭제됨'); sfx('click');
  }
  function memoFormatAll() {
    const n = MEMO.list.length; if (!n) return '';
    const lines = ['[수제버거 사장님 불편·버그 메모 ' + n + '건]'];
    MEMO.list.forEach((m, i) => {
      lines.push('');
      lines.push((i + 1) + '. ' + (m.cat || '🐞 버그') + ' · ' + fmtStamp(m.ts) + ' · ' + (m.stamp || ''));
      lines.push('   🎥 ' + (m.station || '') + ' · 💰 ' + (m.cash || '') + ' · ⭐ x' + (m.combo == null ? 0 : m.combo) + ' · 🧑‍🍳 ' + (m.staff || '') + ' · 🍔 ' + (m.served == null ? 0 : m.served) + '명 · 📐 ' + (m.viewport || ''));
      lines.push('   ' + String(m.t).split('\n').join('\n   '));
    });
    return lines.join('\n');
  }
  function memoCopyAll() {
    if (!MEMO.list.length) { toast('복사할 메모가 없어요'); sfx('bad'); return; }
    const text = memoFormatAll(); const box = EL.memoCopyBox;
    box.value = text;
    const done = () => { box.classList.add('hidden'); toast('📋 메모 ' + MEMO.list.length + '건 복사됨'); sfx('comment' in {} ? 'click' : 'complete'); };
    const showBox = () => {
      box.classList.remove('hidden');
      try { box.focus({ preventScroll: true }); box.select(); box.setSelectionRange(0, text.length); } catch (e) { }
      toast('아래 상자를 길게 눌러 복사해 주세요');
      sfx('bad');
    };
    let ok = false;
    try { box.classList.remove('hidden'); box.focus({ preventScroll: true }); box.select(); box.setSelectionRange(0, text.length); ok = document.execCommand('copy'); } catch (e) { ok = false; }
    if (ok) { done(); return; }
    box.classList.add('hidden');
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(done).catch(showBox); return; }
    } catch (e) { }
    showBox();
  }
  function memoClearStep() {
    if (!MEMO.list.length) { toast('비울 메모가 없어요'); return; }
    MEMO.confirmClear = true; memoRenderConfirm(); sfx('click');
    clearTimeout(memoConfirmT); memoConfirmT = setTimeout(() => { MEMO.confirmClear = false; memoRenderConfirm(); }, 5000);
  }
  function memoClearYes() {
    MEMO.list = []; memoSave(); MEMO.confirmClear = false; clearTimeout(memoConfirmT);
    memoRenderConfirm(); memoRenderList(); updateMemoBadge();
    toast('메모를 모두 비웠어요'); sfx('click');
  }

  /* ============================================================
     PAUSE / ROTATE / RESIZE
     ============================================================ */
  /* v5: ⛶ 전체화면 토글 — iPhone Safari처럼 API가 없는 곳에서는 홈 화면 추가 안내 */
  /* v7: ⛶ 버튼은 브라우저 전체화면이 아니라 '매장 전체 보기' 카메라 토글(toggleOverview)로 바뀌었습니다 */
  function isPaused() {
    return !G.started || G.paused || G.shopOpen || G.settleOpen || G.memoOpen || document.body.classList.contains('portrait');
  }
  function setPaused(on) {
    if (!G.running && on) { /* allowed: pauses next frame anyway */ }
    G.paused = !!on;
    EL.pauseOverlay.classList.toggle('hidden', !on);
  }
  function fitRoot() {
    const s = Math.min(window.innerHeight / 390, window.innerWidth / 700);
    document.documentElement.style.fontSize = (16 * Math.max(0.62, Math.min(2.4, s))) + 'px';
  }
  function onResize() {
    fitRoot();
    const w = window.innerWidth, h = window.innerHeight;
    document.body.classList.toggle('portrait', h > w * 1.03);
    if (renderer) {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(w, h, false);
    }
    if (camera) { camera.aspect = w / h; camera.updateProjectionMatrix(); }
    if (EL.shopModal && !EL.shopModal.classList.contains('hidden')) updateShopScrollCue();
  }

  /* ============================================================
     INPUT BINDING
     ============================================================ */
  function bindUI() {
    document.querySelectorAll('.gslot').forEach(b => b.addEventListener('pointerdown', ev => { ev.preventDefault(); tapGrill(+b.dataset.i); }));
    document.querySelectorAll('.fbask').forEach(b => b.addEventListener('pointerdown', ev => { ev.preventDefault(); tapFry(+b.dataset.i); }));
    document.querySelectorAll('.bin').forEach(b => b.addEventListener('pointerdown', ev => { ev.preventDefault(); if (!isPaused()) placeIng(b.dataset.ing, 'player'); }));
    document.querySelectorAll('.wslot').forEach(b => b.addEventListener('pointerdown', ev => { ev.preventDefault(); tapWarmer(+b.dataset.w); }));
    EL.btnCola.addEventListener('pointerdown', ev => { ev.preventDefault(); tapCola(); });
    EL.btnServe.addEventListener('pointerdown', ev => { ev.preventDefault(); if (!isPaused()) doServe('player'); });
    EL.btnUndo.addEventListener('pointerdown', ev => { ev.preventDefault(); undoBoard(); });
    EL.btnBoardClear.addEventListener('pointerdown', ev => { ev.preventDefault(); clearBoard(true); });
    EL.btnTrayTrash.addEventListener('pointerdown', ev => { ev.preventDefault(); trashTray(); });

    document.querySelectorAll('.tab').forEach(t => t.addEventListener('pointerdown', ev => { ev.preventDefault(); setFocus(t.dataset.f); }));

    EL.btnStart.addEventListener('pointerdown', ev => { ev.preventDefault(); startGame(); });
    let resetArmed = false, resetT = 0;
    EL.btnReset.addEventListener('pointerdown', ev => {
      ev.preventDefault();
      if (!resetArmed) {
        resetArmed = true; EL.btnReset.textContent = '정말 처음부터? 다시 누르면 초기화!';
        clearTimeout(resetT); resetT = setTimeout(() => { resetArmed = false; EL.btnReset.textContent = '처음부터 다시 하기'; }, 2600);
      } else {
        clearTimeout(resetT);
        try { localStorage.removeItem(SAVE_KEY); } catch (e) { }
        location.reload();
      }
    });

    EL.btnShop.addEventListener('pointerdown', ev => {
      ev.preventDefault();
      if (!G.started) return;
      if (G.shopOpen) closeShop(); else { setPaused(false); openShop(false); }
    });
    EL.shopClose.addEventListener('pointerdown', ev => { ev.preventDefault(); closeShop(); });
    EL.shopTabStaff.addEventListener('pointerdown', ev => { ev.preventDefault(); shopTab = 'staff'; renderShop(); sfx('click'); });
    EL.shopTabGear.addEventListener('pointerdown', ev => { ev.preventDefault(); shopTab = 'gear'; renderShop(); sfx('click'); });
    EL.shopTabMission.addEventListener('pointerdown', ev => { ev.preventDefault(); shopTab = 'mission'; renderShop(); sfx('click'); });
    EL.shopBody.addEventListener('pointerdown', ev => {
      const btn = ev.target && ev.target.closest ? ev.target.closest('.buyBtn') : null;
      if (!btn) return;
      ev.preventDefault();
      buyAction(btn.dataset.kind, btn.dataset.role, btn.dataset.up, btn.dataset.id);
    });
    EL.shopBody.addEventListener('scroll', updateShopScrollCue, { passive: true });

    /* v5: 🛵 배달 배지 + 드로어 */
    EL.btnDeliv.addEventListener('pointerdown', ev => {
      ev.preventDefault();
      if (!G.delivery) return;
      G.delivOpen = !G.delivOpen;
      sfx('click');
      ui.dOpen = null; ui.dKey = null;
      updateDeliveryUI();
    });
    EL.delivDrawer.addEventListener('pointerdown', ev => {
      const btn = ev.target && ev.target.closest ? ev.target.closest('[data-act]') : null;
      if (!btn) return;
      ev.preventDefault();
      const act = btn.dataset.act;
      if (act === 'close') { G.delivOpen = false; sfx('click'); }
      else if (act === 'pack') { packDelivery(); }
      else if (act === 'dispatch') { dispatchDelivery(); }
      else if (act === 'cancelprep') { cancelDeliveryPrep(); }
      ui.dKey = null;
      updateDeliveryUI();
    });

    EL.btnMemo.addEventListener('pointerdown', ev => { ev.preventDefault(); if (!G.started) return; if (MEMO.open) closeMemo(); else openMemo(); });
    EL.memoHeadClose.addEventListener('pointerdown', ev => { ev.preventDefault(); closeMemo(); });
    EL.memoClose.addEventListener('pointerdown', ev => { ev.preventDefault(); closeMemo(); });
    EL.memoSave.addEventListener('pointerdown', ev => { ev.preventDefault(); memoAdd(); });
    EL.memoCopy.addEventListener('pointerdown', ev => { ev.preventDefault(); memoCopyAll(); });
    EL.memoClear.addEventListener('pointerdown', ev => { ev.preventDefault(); memoClearStep(); });
    EL.memoClearYes.addEventListener('pointerdown', ev => { ev.preventDefault(); memoClearYes(); });
    EL.memoClearNo.addEventListener('pointerdown', ev => { ev.preventDefault(); memoCancelClear(); });
    EL.memoWrap.addEventListener('pointerdown', ev => { if (ev.target === EL.memoWrap) closeMemo(); });
    EL.memoText.addEventListener('input', () => { if (EL.memoHint.textContent) EL.memoHint.textContent = ''; memoAutoGrow(); });
    EL.memoText.addEventListener('focus', () => { memoSetTyping(true); });
    EL.memoText.addEventListener('blur', () => { memoSetTyping(false); });
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', () => { if (MEMO.open) memoFitVV(); });
      window.visualViewport.addEventListener('scroll', () => { if (MEMO.open) memoFitVV(); });
    }

    EL.btnSound.addEventListener('pointerdown', ev => {
      ev.preventDefault();
      G.muted = !G.muted;
      applyMute();
      if (!G.muted) sfx('click');
      save();
    });
    EL.btnPause.addEventListener('pointerdown', ev => {
      ev.preventDefault();
      if (!G.running) return;
      setPaused(!G.paused);
      sfx('click');
    });
    EL.pauseOverlay.addEventListener('pointerdown', ev => { ev.preventDefault(); setPaused(false); sfx('click'); });
    /* v7: ⛶ 버튼 = 매장 전체 보기(overview) 카메라 토글 (브라우저 전체화면 아님) */
    EL.btnFull.addEventListener('pointerdown', ev => { ev.preventDefault(); toggleOverview(); });
    /* v7: 상단 왼쪽 [1호점] [2호점] 매장 전환 */
    EL.btnStore1.addEventListener('pointerdown', ev => { ev.preventDefault(); switchStore(0); });
    EL.btnStore2.addEventListener('pointerdown', ev => { ev.preventDefault(); switchStore(1); });
    EL.settleNext.addEventListener('pointerdown', ev => {
      ev.preventDefault();
      EL.settleModal.classList.add('hidden');
      G.settleOpen = false; G.shopFromSettle = false;
      G.day++;
      sfx('click');
      beginDay();
    });
    EL.settleShop.addEventListener('pointerdown', ev => { ev.preventDefault(); openShop(true); });

    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', () => setTimeout(onResize, 250));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (G.running && !isPaused()) setPaused(true);
        if (G.started) save(); // v6: 앱이 백그라운드로 가기 직전 진행 스냅샷 저장
      }
    });
    /* v6: 페이지를 떠나기 전(새로고침·닫기)에도 무조건 동기 저장 */
    window.addEventListener('pagehide', () => { if (G.started) save(); });
    window.addEventListener('beforeunload', () => { if (G.started) save(); });
    // double-tap zoom guard
    let lastTouchEnd = 0;
    document.addEventListener('touchend', function (e) {
      const now = Date.now();
      if (now - lastTouchEnd <= 300) e.preventDefault();
      lastTouchEnd = now;
    }, { passive: false });
    document.addEventListener('gesturestart', e => e.preventDefault());
    document.addEventListener('dblclick', e => e.preventDefault());
  }

  function startGame() {
    initAudio();
    EL.titleScreen.classList.add('hidden');
    G.started = true;
    lastStation = 'grill'; G.lastStation = 'grill';
    setFocus('grill', true);
    applyMute();
    for (const role of STAFF_ORDER) if (G.staff[role].hired) spawnStaffModel(role);
    applyUnlocksVisual();
    applyStoreLevelVisual();
    beginDay();
  }

  /* ============================================================
     MAIN LOOP
     ============================================================ */
  function updateGame(dt) {
    if (!G.isClosing && G.phase !== 'closing') {
      G.dayClock += dt;
      if (G.dayClock >= CFG.dayLen) { G.dayClock = CFG.dayLen; enterClosing(); }
    }
    /* v7: 무인 매장(반대편 매장) 알바 자동 매출 — 초당 적립 */
    if (!G.isClosing) passiveAccrue(dt);
    if (!G.isClosing && G.dayClock < CFG.dayLen - 6) {
      G.spawnT -= dt;
      if (G.spawnT <= 0 && G.queue.length < CFG.maxQueue) {
        spawnCustomer();
        /* v5/v7: 2호점은 손님 방문이 더 빠름 (×0.80) */
        G.spawnT = Math.max(3.4, (8.8 - (G.day - 1) * 0.55) * (isBranch2() ? 0.80 : 1)) + rnd(-1.1, 1.3);
      }
    }
    /* v5: 🛵 배달 주문 타이머 · 등장 */
    if (G.delivery) {
      G.delivery.timeLeft -= dt;
      if (G.delivery.timeLeft <= 0) expireDelivery();
    }
    if (!G.delivery) {
      if (deliveryEligible() && G.dayClock < CFG.dayLen - 9) {
        G.delivT -= dt;
        if (G.delivT <= 0) { G.delivT = spawnDelivery() ? delivNextT() : 3; }
      }
    }
    for (let i = 0; i < G.queue.length; i++) {
      const o = G.queue[i];
      if (o.state !== 'wait') continue;
      if (i > 0) { o.pat = o.maxPat; continue; } // 뒷손님 인내심은 차례가 될 때까지 그대로 (쿨타임 X)
      o.pat -= dt;
      if (o.pat <= 0) { timeoutCustomer(i); break; }
    }
    for (let i = 0; i < 4; i++) { const s = G.grill.slots[i]; if (s.patty) tickPatty(s, i, dt); }
    for (let i = 0; i < 2; i++) tickBasket(G.fry.baskets[i], i, dt);
    if (G.cola.pouring) {
      G.cola.p += dt / (G.cola.time || CFG.colaTime);
      if (G.cola.p >= 1) finishCola();
    }
    staffTick(dt);
    // 마감 모드: 새 손님은 안 받고, 기다리는 손님이 다 나가면(서빙/시간초과) 그때 하루 정산
    if (G.isClosing) {
      if (G.queue.length === 0) {
        G.closeGrace -= dt;
        if (G.closeGrace <= 0) { endDay(false); return; }
      } else G.closeGrace = 0.6;
    }
  }

  let lastT = 0, autoSaveAcc = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - lastT) / 1000;
    lastT = now;
    if (!(dt > 0)) dt = 0.016;
    dt = Math.min(0.05, dt);
    if (window.__bbTimeScale && window.__bbTimeScale > 0) dt *= window.__bbTimeScale;
    clockT += dt;
    const paused = isPaused();
    if (!paused && G.running) {
      updateGame(dt);
      /* v6: 영업 중에는 ~1.8초마다 자동 저장 (시계·손님·트레이·통계 스냅샷) */
      autoSaveAcc += dt;
      if (autoSaveAcc >= 1.8) { autoSaveAcc = 0; if (G.running) save(); }
    }
    updateCamera(dt);
    updateVisuals(dt, paused);
    updateFlyers(paused ? 0 : dt);
    updateStaffVisual(dt);
    updateHUD();
    updateRingButtons();
    updateAnchors();
    bgmTick(dt, paused);
    renderer.render(scene, camera);
  }

  /* ============================================================
     INIT
     ============================================================ */
  function init() {
    fitRoot();
    buildScene();
    applyLoadedSave();
    memoLoad();
    buildAnchors();
    bindUI();
    onResize();
    applyMute();
    applyUnlocksVisual();
    applyStoreLevelVisual();
    for (const role of STAFF_ORDER) if (G.staff[role].hired) { spawnStaffModel(role); if (V.staff[role]) V.staff[role].pop = 1; }
    // title state / v6: 진행 중 스냅샷(영업·마감·정산)이 있으면 새로고침·WebGL 복구 직후 그대로 이어서
    if (loadedPhase && loadedSnap) {
      resumeFromSave();
    } else if (hasSave) {
      EL.btnStart.textContent = '▶ 이어서 영업 (DAY ' + G.day + ')';
      EL.startMeta.textContent = 'DAY ' + G.day + ' · ' + fmtW(G.cash) + ' · 알바 ' + staffCount() + '/4 · ★' + G.rating.toFixed(1) + (G.storeLevel >= 2 ? ' · 🏪 2호점' : '');
      EL.btnReset.classList.remove('hidden');
    } else {
      EL.btnStart.textContent = '▶ 영업 시작';
      EL.startMeta.textContent = 'DAY 1 · 첫 출근';
    }
    updateMemoBadge();
    updateHUD();
    requestAnimationFrame(frame);
  }

  /* ---------------- QA hooks (read-only + tiny dev helpers) ---------------- */
  window.__bb = {
    G: G, CFG: CFG, K: K, MENUS: MENUS, STAFF: STAFF, UPS: UPS,
    state: function () {
      const o = activeOrder();
      return {
        started: G.started, running: G.running, paused: isPaused(), day: G.day, cash: Math.round(G.cash), combo: G.combo,
        dayClock: +G.dayClock.toFixed(2), clock: clockStr(), focus: camFocus,
        queue: G.queue.map(q => ({ id: q.id, menu: q.menu, fries: q.fries, cola: q.cola, total: q.total, pat: +q.pat.toFixed(1), maxPat: q.maxPat })),
        tray: { burger: G.tray.burger, fries: G.tray.fries, cola: G.tray.cola, fryPerfect: G.tray.fryPerfect },
        warmer: G.warmer.map(w => w ? { perfect: !!w.perfect } : null),
        board: G.board.stack.map(s => s.ing), nextIng: (o && G.board.stack.length < recipeOf(o).length) ? recipeOf(o)[G.board.stack.length] : null,
        plate: G.plate.map(p => p.quality),
        grill: G.grill.slots.map(s => s.patty ? { phase: s.patty.phase, p: +s.patty.p.toFixed(2), by: s.patty.by } : null),
        fry: G.fry.baskets.map(b => ({ st: b.st, p: +b.p.toFixed(2), by: b.by })),
        cola: { pouring: G.cola.pouring, p: +G.cola.p.toFixed(2) },
        up: Object.assign({}, G.up),
        staff: JSON.parse(JSON.stringify(G.staff)),
        statsDay: Object.assign({}, G.statsDay),
        settle: G.settle, shopOpen: G.shopOpen, settleOpen: G.settleOpen, memoOpen: G.memoOpen,
        isClosing: G.isClosing, closingRemain: G.isClosing ? G.queue.length : 0,
        busyTabs: Object.keys(ui.busy).filter(k => ui.busy[k]), alertTabs: Object.keys(ui.alert).filter(k => ui.alert[k]),
        dayLen: CFG.dayLen,
        /* v5 */
        rating: G.rating, deliveryCount: G.deliveryCount, storeLevel: G.storeLevel, totalSales: Math.round(G.totalSales),
        missionsClaimed: G.missionsClaimed.slice(),
        missions: MISSIONS.map(m => ({ id: m.id, short: m.short, prog: missionProg(m), target: m.target, done: missionDone(m), ready: missionReady(m), reward: m.reward })),
        delivery: G.delivery ? (function () {
          const st = delivPackStatus(G.delivery);
          return { id: G.delivery.id, menu: G.delivery.menu, fries: G.delivery.fries, cola: G.delivery.cola, orderTotal: G.delivery.orderTotal, payout: G.delivery.payout, bonusPct: G.delivery.bonusPct, tipPct: G.delivery.tipPct, timeLeft: +G.delivery.timeLeft.toFixed(1), maxTime: G.delivery.maxTime, prep: G.delivery.prep, bag: Object.assign({}, G.delivery.bag), complete: st.complete };
        })() : null,
        delivOpen: G.delivOpen, boardFor: G.board.for, canShopBuy: canShopBuy(),
        phase: currentPhase(), saveCount: saveCount, lastSaveAt: lastSaveAt,
        heldFries: G.warmer.filter(w => !!w).length,
        prices: { classic: priceAt(MENUS.classic.price), bacon: priceAt(MENUS.bacon.price), double: priceAt(MENUS.double.price), fries: priceAt(FRIES.price), cola: priceAt(COLA.price) },
        ingCost: ING_COST,
        /* v7: 매장 분리 운영 */
        activeStore: G.activeStore, overview: camFocus === 'overview', lastStation: G.lastStation,
        storeSwitchShown: !!(EL.storeSwitch && !EL.storeSwitch.classList.contains('hidden')),
        stores: G.stores.map((s, i) => s ? {
          staff: JSON.parse(JSON.stringify(s.staff)), up: Object.assign({}, s.up),
          statsDay: Object.assign({}, i === G.activeStore ? G.statsDay : s.statsDay),
          hasLive: !!s.live, liveQueue: s.live ? (s.live.queue ? s.live.queue.length : 0) : 0,
          staffCount: storeStaffCount(s), passiveDaily: Math.round(passiveDaily(s, i)), passiveRate: +passiveRate(s, i).toFixed(2),
        } : null),
      };
    },
    josa: josa, hasBatchim: hasBatchim,
    saveNow: function () { save(); return { count: saveCount, savedAt: lastSaveAt }; },
    glRecoveryReload: function () { return glTryRecoverReload(); },
    refreshBubbles: function () { refreshBubbles(); updateHUD(); },
    setCash: function (n) { G.cash = n; updateHUD(); },
    anchorRect: function (sel) {
      const el = typeof sel === 'string' ? document.querySelector(sel) : sel;
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.x, y: r.y, w: r.width, h: r.height, cx: r.x + r.width / 2, cy: r.y + r.height / 2 };
    },
    forceSpawn: function () { if (G.queue.length < CFG.maxQueue) spawnCustomer(); },
    dbg: function () {
      let maxScale = 0, big = null, nChild = scene.children.length;
      for (const o of scene.children) { const sc = Math.max(Math.abs(o.scale.x), Math.abs(o.scale.y), Math.abs(o.scale.z)); if (sc > maxScale) { maxScale = sc; big = o.type + (o.geometry ? ':' + o.geometry.type : ''); } }
      return { cam: camera.position.toArray().map(v => +v.toFixed(3)), look: camCur.l.toArray().map(v => +v.toFixed(3)), focus: camFocus, fov: +camera.fov.toFixed(2), bg: scene.background && scene.background.getHexString(), children: nChild, maxScale: +maxScale.toFixed(2), big: big, flyers: V.flyers.length, smokes: V.smokes.length, exposure: renderer.toneMappingExposure };
    },
    kickGL: function () { try { const gl = renderer.getContext(); if (gl.isContextLost()) { renderer.forceContextRestore(); return 'restoring'; } return 'ok'; } catch (e) { return String(e); } },
    pattyDebug: function (i) {
      const m = V.pattyMeshes[i]; const p = G.grill.slots[i].patty;
      return m ? { vis: m.visible, col: '#' + m.material.color.getHexString(), pos: m.position.toArray().map(v => +v.toFixed(3)), type: m.material.type, phase: p && p.phase, p: p && +p.p.toFixed(2) } : null;
    },
    glInfo: function () {
      try {
        const gl = renderer.getContext();
        return { lost: gl.isContextLost(), calls: renderer.info.render.calls, tri: renderer.info.render.triangles, frame: renderer.info.render.frame, w: renderer.domElement.width, h: renderer.domElement.height };
      } catch (e) { return { err: String(e) }; }
    },
    setTimeScale: function (m) { window.__bbTimeScale = m; },
    setFocus: function (f) { setFocus(f, true); },
    /* v7: 전체 보기 카메라가 매장 전체(그릴·조립·튀김·보관대·콜라·트레이·카운터 양끝·손님·알바)를 한 화면에 담는지 화면 좌표로 검사 */
    overviewCoverage: function () {
      const pts = {
        grillL: [-1.49, 0.99, K.grillZ], grillR: [-0.815, 0.99, K.grillZ], plate: [K.plateX, 0.95, K.plateZ], board: [K.boardX, 0.95, K.boardZ],
        fry1: [0.92, 1.06, K.fryZ], fry2: [1.26, 1.06, K.fryZ], warmer: [1.80, 0.99, K.warmerZ], cola: [K.colaX, 1.0, K.colaZ],
        tray: [K.trayX, 1.0, K.trayZ], counterL: [-2.65, 0.9, 0.24], counterR: [2.65, 0.9, 0.24],
        cust0: [K.custPos[0][0], 1.6, K.custPos[0][1]], cust2: [K.custPos[2][0], 1.6, K.custPos[2][1]],
        staffGrill: [K.staffPos.grill[0], 1.5, K.staffPos.grill[1]], staffAssemble: [K.staffPos.assemble[0], 1.5, K.staffPos.assemble[1]],
        staffFry: [K.staffPos.fry[0], 1.5, K.staffPos.fry[1]], staffCounter: [K.staffPos.counter[0], 1.5, K.staffPos.counter[1]],
      };
      const out = {};
      for (const k in pts) {
        _v3.set(pts[k][0], pts[k][1], pts[k][2]).project(camera);
        const x = (_v3.x * 0.5 + 0.5) * window.innerWidth, y = (-_v3.y * 0.5 + 0.5) * window.innerHeight;
        out[k] = { x: Math.round(x), y: Math.round(y), in: (x >= 0 && x <= window.innerWidth && y >= 0 && y <= window.innerHeight) };
      }
      return out;
    },
    tapWarmer: function (i) { tapWarmer(i); },
    placeFriesDebug: function (perfect) { return placeCookedFries(!!perfect); },
    hireAll: function () { for (const r of STAFF_ORDER) { G.staff[r].hired = true; spawnStaffModel(r); if (V.staff[r]) V.staff[r].pop = 1; } applyUnlocksVisual(); renderShop(); },
    hire: function (roles) { for (const r of (roles || [])) { if (G.staff[r]) { G.staff[r].hired = true; spawnStaffModel(r); if (V.staff[r]) V.staff[r].pop = 1; } } applyUnlocksVisual(); renderShop(); },
    spawnDelivery: function (opts) { const r = spawnDelivery(opts); updateHUD(); return r; },
    packDelivery: function () { const r = packDelivery(); ui.dKey = null; updateHUD(); return r; },
    dispatchDelivery: function () { const r = dispatchDelivery(); ui.dKey = null; updateHUD(); return r; },
    openDelivery: function (on) { if (!G.delivery) return false; G.delivOpen = on === undefined ? true : !!on; ui.dOpen = null; ui.dKey = null; updateHUD(); return G.delivOpen; },
    claimMission: function (id) { buyAction('mission', null, null, id); return { cash: Math.round(G.cash), claimed: G.missionsClaimed.slice() }; },
    unlockBranch2: function () { const r = unlockBranch2(); updateHUD(); renderShop(); return r; },
    openShop: function (tab, fromSettle) { if (tab) shopTab = tab; openShop(!!fromSettle); return shopTab; },
    setShopTab: function (tab) { shopTab = tab; renderShop(); return shopTab; },
    priceAt: priceAt,
    toggleOverview: toggleOverview,
    toggleFullscreen: toggleOverview,
    switchStore: function (idx) { const r = switchStore(idx); updateHUD(); return r; },
    passiveRateAt: function (idx) { const s = G.stores[idx]; return s ? +passiveRate(s, idx).toFixed(3) : 0; },
    storeVisual: function () {
      return {
        storeLevel: G.storeLevel, activeStore: G.activeStore,
        signUpgraded: !!(V.signFaceMat && V.signTex2 && V.signFaceMat.map === V.signTex2),
        branch2Visible: !!(V.branch2Grp && V.branch2Grp.visible),
        bg: scene && scene.background ? scene.background.getHexString() : null,
        staffModels: Object.keys(V.staff).filter(r => !!V.staff[r]),
        teamLight: V.themeLight ? '#' + V.themeLight.color.getHexString() : null,
      };
    },
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
