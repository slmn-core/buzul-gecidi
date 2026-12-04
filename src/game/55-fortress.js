  // ------------------------------------------------------------ BUZ ÜSSÜ SAVUNMASI
  // Düz kanyon, altta gemi yalnız sağa-sola gider ve sürekli ateş eder. Yukarıdan sayılı buz blokları iner;
  // her blok canı kadar hasar alınca kırılır. Kalıcı geliştirmeler (ÜS GÜÇLENDİRMESİ) yalnız bu modu etkiler,
  // kristalle alınır (bg_fort). Tur sonunda ana oyuna altın: ulaşılan dalga × 6 (en çok 300).
  // Çizimler window.FORT'tan (src/fortress-art.js); yoksa sade altıgen + sayı çizilir.
  const FORT_TITLE = 'BUZ ÜSSÜ SAVUNMASI';
  const FORT_UPGRADES = 'ÜS GÜÇLENDİRMESİ';
  const FORT_MODES = { fortIntro: 1, fortMenu: 1, fortShop: 1, fort: 1, fortPause: 1, fortOver: 1 };
  const FT = {
    LANES: [75, 145, 215, 285], LANE_WIDTH: 70, R: 26, BOSS_R: 36, SHIP_Y: 557, LINE_Y: 590, TOP_Y: 20, ROW_GAP: 108,
    ROWS: 4, MAX_BLOCKS: 20, MAX_SHOTS: 90, MAX_NUMS: 36, MAX_PARTS: 260, MAX_COINS: 24,
    HP0: 3.5, HP_GROW: 1.09, BOSS_EVERY: 10, BOSS_HP: 7, MOD_P: 0.08, OPENING_MOD_P: 0.04, OPENING_DROP_WAVES: 3, GOLD_SHOT_P: 0.05, GOLD_BOSS_P: 0.02, BASE_HP: 115, HIT: 7, BOSS_HIT: 35,
    FIRE0: 4, SHOT_V: 640, GOLD_PER_WAVE: 6, GOLD_CAP: 300
  };
  const FORT_PLAY_SPEED = 0.5625;
  const FORT_BANK = 22;
  const FORT_WALL_RESTITUTION = 0.72;
  const FORT_SHELL_DRAW_SCALE = 1.5;
  const FORT_DRONE_FLIGHT = { speed: 380, turnRate: 4.5, lifetime: 6 };
  const FTURRET = { MAX: 5, INTERVAL: 3, INTERVAL_STEP: 0.5, SPEED: 490, RECOIL: 0.22, Y: FT.LINE_Y - 1, MOUNTS: [73, W - 73] };
  const FMOD_KEYS = ['dd', 'multi', 'drone2'];      // yalnız hasarı etkileyen güçlendirmeler düşer
  const FGOLD = { goldShot: { name: 'ALTIN DARBE', color: '#ffda56' }, goldBoss: { name: 'ALTIN DELİCİ', color: '#fff0a1' } };
  const FORT_PILOT_PREVIEW = params.has('test');
  const FORT_ASSIST_PANEL_TIME = 0.95;
  const FORT_ASSISTS = [{ id: 7, label: 'KARA DUL' }, { id: 2, label: 'KIZIL ŞİMŞEK' }, { id: 1, label: 'KUTUP TİLKİSİ' }];
  const FORT_ASSIST_DROP = 0.05;
  const FORT_ASSIST_ZONE = FT.LINE_Y * 0.75;
  const FORT_ASSIST_MINE_RADIUS = 61;
  const FORT_ASSIST_PASS_TIME = 1.15;
  const FORT_MISSION_ROWS = 33;
  const FORT_CARD_CAP = { dd: 4, multi: 2, drone2: 3 };
  const FMOD_HUD = [...FMOD_KEYS, 'turret'];
  const FMOD_FALLBACK = { turret: ['ÜS TARETİ'], dd: ['HASAR ARTIŞI', 'her kart kalıcı hasar ekler'], crit: ['KRİTİK YAĞMURU', '10 sn +%25 şans, ×5'], pierce: ['DELİCİ', '10 sn mermi bir bloğu deler'],
    multi: ['ÇOKLU NAMLU', 'ek namlu, sonra daha güçlü yaylım'], drone2: ['YARDIMCI DRONLAR', 'iki dron açar, sonraki kartlar hasarı ve atış sıklığını artırır'], chain: ['ZİNCİR', '10 sn %30 sıçrama'], freeze: ['DONDURMA', '5 sn bloklar durur'] };
  const FMOD_COL = { turret: '#8de4ef', drone2: '#7dffb0', dd: '#ff9a4d', crit: '#ffe14d', pierce: '#7fe6ff', multi: '#7dffb0', chain: '#c48bff', freeze: '#bfe9ff' };
  const fmodName = (k) => FGOLD[k]?.name || FMOD_FALLBACK[k][0];
  const fLv = (k) => F.mods[k] || 0;
  const fTurretInterval = (level) => FTURRET.INTERVAL - (level - 1) * FTURRET.INTERVAL_STEP;
  const fTurretLevel = (index) => clamp(fLv('turret') - index * FTURRET.MAX, 0, FTURRET.MAX);
  const fDroneLevel = () => F.sv.levels.drone + fLv('drone2');
  const fDroneInterval = (level) => Math.max(3, 6 - 0.5 * (Math.max(1, level) - 1));
  const fDrones = () => fDroneLevel() > 0 ? 2 : 0;
  const fDroneDamage = (level) => level > 0 ? 0.5 + 0.18 * (level - 1) : 0;
  const fWallStrength = () => 1 + 0.11 * FMOD_KEYS.reduce((total, key) => total + fLv(key), fLv('turret'));
  function fortDrop(wave) {
    const roll = Math.random();
    if (roll < FT.GOLD_BOSS_P) return 'goldBoss';
    if (roll < FT.GOLD_BOSS_P + FT.GOLD_SHOT_P) return 'goldShot';
    const normalChance = wave - F.startWave < FT.OPENING_DROP_WAVES ? FT.OPENING_MOD_P : FT.MOD_P;
    if (roll < FT.GOLD_BOSS_P + FT.GOLD_SHOT_P + normalChance) {
      const available = FMOD_KEYS.filter(key => fLv(key) < FORT_CARD_CAP[key]);
      if (fTurretLevel(1) < FTURRET.MAX) available.push('turret');
      return available[Math.floor(Math.random() * available.length)] || null;
    }
    if (roll < FT.GOLD_BOSS_P + FT.GOLD_SHOT_P + normalChance + FORT_ASSIST_DROP && window.COS) {
      const candidates = FORT_ASSISTS.filter(pilot => pilot.id !== G.av);
      return 'assist' + candidates[Math.floor(Math.random() * candidates.length)].id;
    }
    return null;
  }
  // Kalıcı geliştirmelerde fiyat seviye arttıkça kademeli yükselir.
  const FUP = [
    { k: 'dmg', n: 'HASAR', d: 'seviye başına silah hasarı', c0: 20 },
    { k: 'rate', n: 'ATIŞ HIZI', d: 'seviye başına daha sık atış', c0: 25 },
    { k: 'crit', n: 'KRİTİK ŞANSI', d: 'artan kritik şansı · kritik ×3', c0: 30 },
    { k: 'drone', n: 'DRON', d: 'iki yardımcı · hasar ve atış sıklığı', c0: 150 },
    { k: 'hp', n: 'ÜS DAYANIKLILIĞI', d: 'her seviye +15 üs canı', c0: 40 }
  ];
  const fDmgAt = (l) => Math.max(l + 1, Math.round(1.25 ** Math.min(60, l) * (1 + Math.max(0, l - 60) * 0.12) ** 1.5));
  const fRateAt = (l) => FT.FIRE0 * (1 + 0.08 * Math.min(25, l) + 0.5 * Math.log1p(Math.max(0, l - 25) / 8));
  const fCritAt = (l) => 0.05 + 0.02 * Math.min(20, l) + 0.35 * (1 - Math.exp(-Math.max(0, l - 20) / 30));
  const fBaseHpAt = (level) => FT.BASE_HP + 15 * level;
  function fStartAt(save) {
    const cleared = save.cleared;
    const checkpoint = cleared < 50
      ? 1 + 5 * Math.floor(cleared / 5)
      : 51 + 10 * Math.floor((cleared - 50) / 10);
    return Math.max(save.startFloor, checkpoint, save.missionStart);
  }
  function fCost(upgrade, level) {
    const growth = 1 + 0.45 * level + 0.16 * level ** 2 + 0.004 * level ** 3;
    return 2 * Math.ceil(upgrade.c0 * growth / 2);
  }
  const fBW = (b) => b.boss ? 280 : FT.LANE_WIDTH, fBH = (b) => b.boss ? 42 : 32;      // bloklar şerit genişliğinde: sıra boydan boya duvar
  function fOpeningHp(levels, startWave) {
    const baseline = FT.HP0 * 1.045 ** (startWave - 1);
    const damageFloor = 3.5 * fDmgAt(levels.dmg) * Math.sqrt(fRateAt(levels.rate) / FT.FIRE0) / (1 + 0.008 * levels.dmg);
    return Math.max(baseline, damageFloor);
  }
  const fHpAt = (w) => F.openingHp * FT.HP_GROW ** Math.min(8, w - F.startWave) * (1 + 0.065 * Math.max(0, w - F.startWave - 8)) * fWallStrength();
  const fCryAt = (w) => Math.ceil(1 + 0.24 * (w - 1) + 0.46 * Math.sqrt(w - 1));
  const fSpeedAt = (w) => Math.min(96, 40 + 1.4 * w);      // hızlı akış

  function loadFort() {
    const d = { crystals: 0, levels: { dmg: 0, rate: 0, crit: 0, drone: 0, hp: 0 }, best: 0, cleared: 0, startFloor: 1, missionStart: 1 };
    try {
      const o = JSON.parse(store('bg_fort') || 'null');
      if (o && typeof o === 'object') {
        d.crystals = Math.max(0, Math.floor(+o.crystals || 0)); d.best = Math.max(0, Math.floor(+o.best || 0));
        d.cleared = Math.max(0, Math.floor(+(o.cleared ?? d.best - 1) || 0));
        const legacyLevel = clamp(Math.floor(+o.levels?.start || 0), 0, 10);
        d.startFloor = Math.max(1 + legacyLevel * 5, clamp(Math.floor(+o.startFloor || 1), 1, 51));
        d.missionStart = Math.max(1, Math.floor(+o.missionStart || 1));
        if (o.levels) for (const k in d.levels) d.levels[k] = Math.max(0, Math.floor(+o.levels[k] || 0));
      }
    } catch (_) { /* bozuk kayıt: sıfırdan */ }
    return d;
  }
  const F = {
    rowsSpawned: 0, missionBaseRow: 0, rowsCleared: 0, missionWon: false, endless: false, missionBonus: 0,
    sv: loadFort(), blocks: [], shots: [], nums: [], parts: [], snow: [], drops: [], flyers: [], mods: {},
    wave: 1, rowInWave: 0, curWave: 1, lastRowY: 0, gap: 0, hp: FT.BASE_HP, hpMax: FT.BASE_HP, hpShow: FT.BASE_HP, hpHit: 0, impactX: W / 2, x: W / 2, tx: null, vx: 0, fireCd: 0, droneCd: 0,
    turrets: FTURRET.MOUNTS.map(x => ({ x, angle: 0, cooldown: 0, recoil: 0 })),
    auto: store('bg_fort_auto') === '1', autoX: W / 2, autoCd: 0,
    runCry: 0, reached: 0, startWave: 1, openingHp: FT.HP0, overT: 0, gold: 0, newBest: false, flash: 0, shake: 0, id: 0,
    bannerT: 9, banner: '', bg: 0, ni: 0, pi: 0, saveT: 0, drag: null, shopFrom: 'fortMenu', rowId: 0, lostRow: -1, deny: 0, deny2: -1, cryPulse: 0, kills: 0
  };
  const saveFort = () => store('bg_fort', JSON.stringify(F.sv));

  // Gün → mod: yılın çift günleri BUZ KALESİ, tek günleri GÜNÜN ETABI. Test: ?test&day=fort | etap
  const dayOfYear = (off) => { const d = new Date(); d.setDate(d.getDate() + (off || 0)); return Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 1)) / 864e5) + 1; };
  function fortDayAt(off) {
    if (cfg.test && !off) { const o = params.get('day'); if (o === 'fort') return true; if (o === 'etap') return false; }
    const d = new Date(); d.setDate(d.getDate() + (off || 0));
    return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5) % 2 === 0;      // gün sayısı (1970'ten) çift/tek: yıl dönümünde de sırayla değişir
  }
  const fortDay = () => false;      // Buz Kalesi artık her gün ayrı şeritte; günün modu her gün GÜNÜN ETABI

  function ffmt(n) {
    if (window.FORT && typeof FORT.fmt === 'function') { try { return String(FORT.fmt(n)); } catch (_) { /* yedek biçim */ } }
    n = +n || 0;
    if (Math.abs(n) < 1000) return Math.abs(n) < 10 && n % 1 ? (Math.round(n * 10) / 10).toFixed(1).replace(/\.0$/, '') : String(Math.round(n));
    const u = ['K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx']; let v = n, i = -1;
    while (Math.abs(v) >= 1000 && i < u.length - 1) { v /= 1000; i++; }
    let s = Math.abs(v) < 10 ? v.toFixed(2) : Math.abs(v) < 100 ? v.toFixed(1) : String(Math.round(v));
    if (s.indexOf('.') >= 0) s = s.replace(/0+$/, '').replace(/\.$/, '');
    return s + u[i];
  }
  const fWhole = (value) => value < 10000 ? String(Math.round(value)) : ffmt(value).replace(/[.,]\d+(?=[a-z]|$)/i, '');
  const fRateDisplay = (level) => Math.round(fRateAt(level) * FORT_PLAY_SPEED * 10);

  // ---- akış
  function openFort() { G.mode = store('bg_fort_intro') === '1' ? 'fortMenu' : 'fortIntro'; F.introT = 0; F.introSi = 0; G.help = false; F.drag = null; A.play('hit'); }
  function fortStart() {
    const L = F.sv.levels;
    F.mods = {};
    F.assist = null; F.assistQueue = []; F.assistMines = [];
    F.rowsSpawned = 0; F.missionBaseRow = F.rowId; F.rowsCleared = 0; F.missionWon = false; F.endless = false; F.missionBonus = 0;
    for (const t of F.turrets) { t.angle = 0; t.cooldown = FTURRET.INTERVAL; t.recoil = 0; }
    F.autoX = W / 2; F.autoCd = 0;
    F.blocks.length = 0; F.shots.length = 0; F.nums.length = 0; F.parts.length = 0; F.snow.length = 0; F.drops.length = 0; F.flyers.length = 0;
    F.startWave = fStartAt(F.sv); F.wave = F.startWave; F.curWave = F.wave; F.rowInWave = 0; F.lastRowY = FT.TOP_Y; F.gap = 0;
    F.openingHp = fOpeningHp(L, F.startWave);
    F.hpMax = fBaseHpAt(L.hp); F.hp = F.hpShow = F.hpMax; F.hpHit = 0; F.x = W / 2; F.tx = null; F.vx = 0; F.fireCd = 0.3; F.droneCd = fDroneInterval(fDroneLevel()); F.runCry = 0; F.reached = 0; F.kills = 0;
    F.overT = 0; F.gold = 0; F.newBest = false; F.flash = 0; F.shake = 0; F.drag = null; F.bannerT = 9;
    G.mode = 'fort'; G.help = false; G.slowT = G.ghostT = G.flash = G.edge = G.fxFlash = 0;
    A.resume(); A.play('start'); A.startMusic(); A.setIntensity(0.5); A.setBossMode(false);
    fortRow(FT.TOP_Y + FT.ROW_GAP);
    fortRow();
  }
  function fortContinue() {
    if (!F.missionWon || G.mode !== 'fortOver') return;
    F.endless = true; F.missionWon = false; G.mode = 'fort';
    A.resume(); A.startMusic();
  }
  function fortEnd(victory = false) {
    if (G.mode !== 'fort' && G.mode !== 'fortPause') return;
    G.mode = 'fortOver'; F.overT = 0; F.drag = null;
    F.missionWon = victory;
    if (victory) {
      F.missionBonus = 100;
      F.sv.missionStart = Math.max(F.sv.missionStart, F.curWave + 1);
    }
    const earned = Math.min(FT.GOLD_CAP, Math.max(0, F.reached - F.startWave + 1) * FT.GOLD_PER_WAVE) + F.missionBonus;
    const payout = Math.max(0, earned - F.gold);
    F.gold = earned;
    if (payout) { G.coins += payout; store('bg_coins', String(G.coins)); }
    F.newBest = F.reached > F.sv.best;
    if (F.newBest) F.sv.best = F.reached;
    saveFort();
    A.setBossMode(false); A.stopMusic(); A.resume(); A.play('lapDone');
  }
  function fortToTitle() { G.mode = 'title'; F.drag = null; A.setBossMode(false); A.stopMusic(); A.resume(); A.play('hit'); saveFort(); giftCheck(); }
  function fortPauseToggle() {
    if (G.mode === 'fort') { G.mode = 'fortPause'; A.pause(); }
    else if (G.mode === 'fortPause') { G.mode = 'fort'; A.resume(); }
  }
  function fortOpenShop(from) { F.shopFrom = from || 'fortMenu'; G.mode = 'fortShop'; F.deny2 = -1; A.play('hit'); }
  const CRYSTALS_PER_GOLD = 4;
  const fortGoldPrice = (cost) => Math.ceil(cost / CRYSTALS_PER_GOLD);
  function fortBuy(i, withGold = false) {
    const u = FUP[i]; if (!u || G.mode !== 'fortShop') return;
    const cost = fCost(u, F.sv.levels[u.k]);
    const gold = fortGoldPrice(cost);
    if (withGold ? G.coins < gold : F.sv.crystals < cost) {
      F.deny = 0.5; F.deny2 = i; A.play('deny'); return;
    }
    if (withGold) {
      G.coins -= gold;
      store('bg_coins', String(G.coins));
    } else F.sv.crystals -= cost;
    F.sv.levels[u.k]++;
    saveFort();
    if (withGold) cloudPush();
    A.play('buy'); F.cryPulse = 0.4;
  }

  // ---- dalgalar
  function fortRow(y = FT.TOP_Y) {
    F.rowsSpawned++;
    const w = F.wave;
    const finale = !F.endless && F.rowsSpawned === FORT_MISSION_ROWS;
    const boss = finale || (w % FT.BOSS_EVERY === 0 && F.rowInWave === 0);
    if (F.rowInWave === 0) { F.curWave = w; F.banner = boss ? 'DALGA ' + w + ' · BEKÇİ BLOK' : 'DALGA ' + w; F.bannerT = 0; if (boss) A.setBossMode(true); A.setIntensity(clamp(0.45 + 0.04 * (w % 10), 0, 1)); }
    if (finale && F.rowInWave !== 0) { F.banner = 'SON SIRA · BEKÇİ BLOK'; F.bannerT = 0; A.setBossMode(true); }
    const rid = F.rowId + 1;
    if (boss) {
      const hp = Math.ceil(fHpAt(w) * FT.BOSS_HP * rand(0.9, 1.1));
      F.blocks.push({ id: ++F.id, x: W / 2, y: y, r: FT.BOSS_R, h: hp, hp: hp, maxHp: hp, tier: Math.min(9, Math.floor((w - 1) / 5)), flash: 0, mod: fortDrop(w), motion: Math.floor(w / 10) % 2 ? 'sway' : 'surge', motionT: 0, boss: true, wave: w, seed: F.id, row: ++F.rowId, cr: fortCracks(280, 42, F.id, true), cs: 0 });
      F.lastRowY = y; F.gap = FT.ROW_GAP + 50;
    } else {
      const NL = FT.LANES.length, lanes = FT.LANES.map((_, i) => i);
      for (let i = NL - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = lanes[i]; lanes[i] = lanes[j]; lanes[j] = t; }
      const variant = w > F.startWave && F.rowInWave % 2
        ? (F.rowInWave === 1 ? 'fragile' : 'armored')
        : null;
      const patterned = (F.rowsSpawned > 10 || w >= 30) && F.rowInWave % 2 === 1;
      if (patterned) lanes.splice(lanes.indexOf((w + F.rowInWave) % NL), 1);
      const n = lanes.length;
      for (let q = 0; q < n; q++) {
        const kind = q === 0 ? variant : patterned && q === 1 ? (variant === 'armored' ? 'fragile' : 'armored') : null;
        const hpScale = kind === 'fragile' ? 0.62 : kind === 'armored' ? 1.2 : 1;
        const hp = Math.max(1, Math.ceil(fHpAt(w) * rand(0.9, 1.1) * hpScale));
        const weakOffset = kind === 'armored' ? (lanes[q] % 2 ? -18 : 18) : 0;
        const mod = fortDrop(w);
        F.blocks.push({ id: ++F.id, x: FT.LANES[lanes[q]], y: y, r: FT.R, h: hp, hp: hp, maxHp: hp, tier: Math.min(9, Math.floor((w - 1) / 5)), flash: 0, mod: mod, kind, weakOffset, boss: false, wave: w, seed: F.id, row: rid, cr: fortCracks(FT.LANE_WIDTH, 32, F.id, false), cs: 0 });
      }
      F.lastRowY = y; F.gap = FT.ROW_GAP; F.rowId = rid;
    }
    if (++F.rowInWave >= FT.ROWS) { F.rowInWave = 0; F.wave++; }
  }

  // ---- hasar
  function fortNum(x, y, d, crit, chain) {
    const o = { x: x, y: y, t: 0, s: fWhole(d), crit: crit, chain: chain };
    if (F.nums.length < FT.MAX_NUMS) F.nums.push(o); else F.nums[F.ni++ % FT.MAX_NUMS] = o;
  }
  function fortPart(x, y, vx, vy, life, r, c, tier) {      // life: FORT.drawShatter için 0..1 opaklık; süre tl'de (sn)
    const p = { x: x, y: y, vx: vx, vy: vy, tl: life, max: life, life: 1, r: r, size: r, rot: Math.random() * 6.28, vr: rand(-8, 8), c: c, tier: tier || 0 };
    if (F.parts.length < FT.MAX_PARTS) F.parts.push(p); else F.parts[F.pi++ % FT.MAX_PARTS] = p;
  }
  function fortDamage(b, d, crit, chain, instantX) {
    if (b.h <= 0) return;
    if (d <= 0) return;
    d = Math.max(1, Math.round(d));
    b.h = b.hp = Math.max(0, b.h - d); b.flash = 1;
    const st = Math.floor((1 - Math.max(0, b.h) / b.maxHp) * 4); if (st > b.cs && b.h > 0) { b.cs = st; fortCrackBurst(b); }
    fortNum(b.x + rand(-b.r * 0.4, b.r * 0.4), b.y - b.r * 0.2, d, crit, chain);
    if (b.h <= 0) fortBreak(b, instantX);
    else if (!chain) A.play('fortIceHit', { x: b.x });
  }
  function fortDirectDamage(block, damage, impactX) {
    if (block.boss && block.goldWeak > 0 && impactX != null && Math.abs(impactX - block.x) <= 24) return damage * 1.65;
    if (block.kind !== 'armored') return damage;
    const weakHit = impactX != null && Math.abs(impactX - block.x - block.weakOffset) <= 8;
    return damage * (weakHit ? 2.1 : 0.75);
  }
  function fortHit(b, base, sx) {
    const m = F.mods;
    let d = fortDirectDamage(b, base, sx);
    if (sx != null) fortChips(b, sx);
    const crit = Math.random() < fCritAt(F.sv.levels.crit) + (m.crit > 0 ? 0.25 : 0);
    if (crit) d *= m.crit > 0 ? 5 : 3;
    fortDamage(b, d, crit, false);
    if (m.chain > 0) {
      const lim = (b.r + FT.R) * 1.35;
      for (let i = 0; i < F.blocks.length; i++) { const o = F.blocks[i]; if (o !== b && o.h > 0 && Math.hypot(o.x - b.x, o.y - b.y) < lim + (o.r - FT.R)) fortDamage(o, d * 0.3, false, true); }
    }
  }
  // ---- çatlak ağı: her blok için bir kez üretilir, hasar arttıkça açılır
  function fortCracks(w, h, seed, boss) {
    let sd = (seed * 9301 + 49297) % 233280; const rn = () => (sd = (sd * 9301 + 49297) % 233280) / 233280;
    const cx = (rn() - 0.5) * w * 0.35, cy = (rn() - 0.5) * h * 0.3, rays = [], n = boss ? 9 : 6, a0 = rn() * 6.28;
    for (let i = 0; i < n; i++) {
      const pts = [[cx, cy]]; let a = a0 + i * 6.283 / n + (rn() - 0.5) * 0.5, x = cx, y = cy;
      const step = boss ? 11 : 6.5, len = 4 + Math.floor(rn() * 4) + (boss ? 6 : 0);
      for (let k = 0; k < len; k++) { a += (rn() - 0.5) * 0.7; x += Math.cos(a) * step; y += Math.sin(a) * step * 0.75; pts.push([x, y]); if (Math.abs(x) > w / 2 + 4 || Math.abs(y) > h / 2 + 4) break; }
      rays.push({ p: pts, t: 0.08 + (i / n) * 0.5 + rn() * 0.08, w: 1.5 });
      if (pts.length > 3 && rn() < 0.8) {      // yan dal
        const j = 1 + Math.floor(rn() * (pts.length - 2)), q = [pts[j].slice()]; let bx = pts[j][0], by = pts[j][1], ba = a + (rn() < 0.5 ? 1 : -1) * (0.7 + rn() * 0.6);
        for (let k = 0; k < 3; k++) { ba += (rn() - 0.5) * 0.6; bx += Math.cos(ba) * step * 0.8; by += Math.sin(ba) * step * 0.6; q.push([bx, by]); }
        rays.push({ p: q, t: 0.45 + rn() * 0.35, w: 1 });
      }
    }
    const web = [];      // örümcek ağı halkaları: ışınları birleştirir
    for (let ring = 1; ring <= 2; ring++) for (let i = 0; i < n; i++) {
      const A = rays.filter((r) => r.w > 1.2)[i], B = rays.filter((r) => r.w > 1.2)[(i + 1) % n];
      if (A && B && A.p[ring * 2] && B.p[ring * 2] && rn() < 0.85) web.push({ a: A.p[ring * 2], b: B.p[ring * 2], t: ring === 1 ? 0.55 : 0.78 });
    }
    return { cx: cx, cy: cy, rays: rays, web: web };
  }
  function fortChips(b, sx) {      // her vuruşta alt kenardan buz kırıntısı + kıvılcım
    if (F.parts.length > FT.MAX_PARTS - 30) return;
    const y = b.y + fBH(b) / 2 - 2;
    for (let i = 0; i < 2; i++) {
      const life = rand(0.16, 0.32);
      F.parts.push({ k: 'powder', x: sx + rand(-4, 4), y, vx: rand(-55, 55), vy: rand(15, 65),
        tl: life, max: life, life: 1, r: rand(0.55, 1.05), g: 70, drag: 2 });
    }
    F.parts.push({ k: 'spark', x: sx, y: y, vx: 0, vy: 0, tl: 0.12, max: 0.12, life: 1, r: 7, g: 0 });
  }
  function fortCrackBurst(b) {      // çatlak büyüdükçe bloktan parça kopar
    const w = fBW(b), h = fBH(b), n = b.boss ? 8 : 4;
    for (let i = 0; i < n && F.parts.length < FT.MAX_PARTS; i++) {
      const x = b.x + b.cr.cx + rand(-w * 0.25, w * 0.25);
      const y = b.y + b.cr.cy + rand(-h * 0.2, h * 0.3);
      const life = rand(0.22, 0.5);
      F.parts.push({ k: 'powder', x, y, vx: rand(-60, 60), vy: rand(-34, 40),
        tl: life, max: life, life: 1, r: rand(0.65, 1.2), g: 65, drag: 2.7 });
    }
    F.parts.push({ k: 'mist', x: b.x + b.cr.cx, y: b.y + b.cr.cy, vx: 0, vy: 10, tl: 0.5, max: 0.5, life: 1, r: b.boss ? 30 : 16, g: 0 });
  }
  function fortIceDust(x, y, width, strong) {
    const clouds = G.set.lowq ? 3 : 7;
    for (let i = 0; i < clouds; i++) {
      const offset = (i + 0.5) / clouds - 0.5;
      const life = rand(0.5, 0.92);
      F.parts.push({ k: 'dust', x: x + offset * width * 0.82, y: y + rand(-7, 5),
        vx: offset * rand(65, 145), vy: rand(-47, -14), tl: life, max: life, life: 1,
        r: rand(10, 19) * (strong ? 1.45 : 1), g: -7, drag: 2.4, rot: rand(0, 6.3), vr: rand(-1, 1) });
    }
    const count = G.set.lowq ? 8 : strong ? 30 : 19;
    for (let i = 0; i < count; i++) {
      const life = rand(0.22, 0.72);
      F.parts.push({ k: 'powder', x: x + rand(-width * 0.43, width * 0.43), y: y + rand(-9, 6),
        vx: rand(-180, 180), vy: rand(-165, 8), tl: life, max: life, life: 1,
        r: rand(0.55, 1.65), g: 90, drag: 3.3 });
    }
    if (F.parts.length > FT.MAX_PARTS) F.parts.splice(0, F.parts.length - FT.MAX_PARTS);
  }
  function fortPowderShatter(b, impactX) {
    const w = fBW(b), h = fBH(b);
    const instant = impactX != null;
    const clouds = G.set.lowq ? 5 : b.boss ? 15 : instant ? 10 : 8;
    for (let i = 0; i < clouds; i++) {
      const offset = (i + 0.5) / clouds - 0.5;
      const life = instant ? rand(0.75, 1.24) : rand(0.56, 0.98);
      F.parts.push({ k: 'frostCloud', x: b.x + offset * w, y: b.y + rand(-7, 8),
        vx: offset * rand(85, 165), vy: rand(-52, -14), tl: life, max: life, life: 1,
        r: rand(14, 23) * (b.boss ? 1.28 : 1), g: -8, drag: 1.8, rot: rand(-0.5, 0.5), vr: rand(-0.8, 0.8) });
    }
    const grains = G.set.lowq ? 18 : b.boss ? 66 : instant ? 45 : 32;
    for (let i = 0; i < grains; i++) {
      const dx = rand(-w * 0.48, w * 0.48), dy = rand(-h * 0.42, h * 0.42);
      const life = rand(0.28, 0.82);
      F.parts.push({ k: 'powder', x: b.x + dx, y: b.y + dy,
        vx: dx / w * rand(175, 310) + rand(-48, 48), vy: rand(-135, 42),
        tl: life, max: life, life: 1, r: rand(0.55, 1.75), g: 108, drag: 2.6 });
    }
    if (instant) {
      const impact = clamp(impactX - b.x, -w * 0.36, w * 0.36);
      F.parts.push({ k: 'frostFracture', x: b.x, y: b.y, vx: 0, vy: 0, g: 0,
        tl: 0.16, max: 0.16, life: 1, w, h, impact, rays: b.cr.rays });
    }
    if (F.parts.length > FT.MAX_PARTS) F.parts.splice(0, F.parts.length - FT.MAX_PARTS);
  }
  function fortSnowfall(block) {
    const count = G.set.lowq ? 3 : block.boss ? 10 : 5;
    for (let i = 0; i < count; i++) {
      const x = clamp(block.x + rand(-fBW(block) * 0.4, fBW(block) * 0.4), 30, W - 30);
      F.snow.push({ x, y: block.y, vy: rand(78, 155), phase: rand(0, Math.PI * 2),
        r: rand(0.9, 1.8), roof: FT.LINE_Y + rand(0, 7), melt: rand(2, 3), landed: 0 });
    }
    if (F.snow.length > 110) F.snow.splice(0, F.snow.length - 110);
  }
  function fortBreak(b, instantX) {
    const w = b.wave, cry = fCryAt(w) * (b.boss ? 10 : 1);
    F.sv.crystals += cry; F.runCry += cry; F.reached = Math.max(F.reached, w); F.kills++;
    fortPowderShatter(b, instantX);
    fortSnowfall(b);
    if (b.kind === 'fragile') {
      for (const other of F.blocks) {
        if (other === b || other.h <= 0) continue;
        const dx = other.x - b.x, dy = other.y - b.y;
        const distance = Math.hypot(dx, dy);
        if (distance >= 98) continue;
        fortKnockback(other, dx, dy - 21, 225 * (1 - distance / 120));
        fortKickDust(b.x + dx * 0.35, b.y + dy * 0.35, dx, dy - 21, false);
      }
    }
    const nf = Math.min(b.boss ? 8 : 2, FT.MAX_COINS - F.flyers.length);
    for (let i = 0; i < nf; i++) F.flyers.push({ x: b.x + rand(-12, 12), y: b.y + rand(-12, 12), t: -i * 0.05, sx: 0, sy: 0 });
    if (b.mod) F.drops.push({ k: b.mod, x: b.x, y: b.y, vy: -60, t: 0 });
    A.play(b.boss ? 'fortIceHeavy' : 'fortIceBreak', { x: b.x });
    if (b.boss) { F.shake = 9; F.flash = 0.25; A.setBossMode(false); vib(60); }
  }
  function fortLoseLife(b) {      // üsse değen her blok üs canından düşer (boss daha çok)
    b.h = 0; F.hp = Math.max(0, F.hp - (b.boss ? FT.BOSS_HIT : FT.HIT)); F.hpHit = 0.6; F.impactX = b.x;
    F.shake = 10; F.flash = 0.3; A.play('fortIceHeavy', { x: b.x }); vib(90);
    for (let i = 0; i < 14; i++) { const a = Math.random() * 6.28, sp = rand(80, 220); fortPart(b.x, FT.LINE_Y - 2, Math.cos(a) * sp, -Math.abs(Math.sin(a)) * sp, rand(0.4, 0.8), rand(3, 7), i % 3 ? '#b8eaff' : '#ffb270'); }
    fortIceDust(b.x, FT.LINE_Y - 5, fBW(b), b.boss);
    if (b.boss) A.setBossMode(false);
    if (F.hp <= 0) fortEnd();
  }
  function fortGoldPulse() {
    const x = F.x, y = FT.SHIP_Y - 14, radius = 145;
    F.parts.push({ k: 'goldPulse', x, y, r: radius, vx: 0, vy: 0, g: 0, tl: 0.95, max: 0.95, life: 1, seed: Math.random() * 1000 });
    for (const block of F.blocks) {
      if (block.h <= 0) continue;
      const dx = block.x - x, dy = block.y - y;
      const edgeDx = Math.max(0, Math.abs(dx) - fBW(block) / 2);
      const edgeDy = Math.max(0, Math.abs(dy) - fBH(block) / 2);
      if (Math.hypot(edgeDx, edgeDy) > radius) continue;
      fortDamage(block, block.maxHp * (block.boss ? 0.06 : 0.28), false, true);
      fortKnockback(block, dx, dy - 18, 98);
      if (block.boss && block.h > 0) block.goldWeak = 4;
    }
  }

  function fortFireGold() {
    if (F.shots.length >= FT.MAX_SHOTS) return;
    F.mods.goldBoss--;
    F.shots.push({ x: F.x, y: FT.SHIP_Y - 18, vx: 0, vy: -FT.SHOT_V * 1.25, gold: true, hits: new Set(), pierce: 2 });
    A.play('fortCannon', { x: F.x });
  }

  function fortActivate(k) {
    if (k.startsWith('assist')) {
      const id = Number(k.slice(6));
      if (F.assist) F.assistQueue.push(id);
      else fortCallAssist(id);
      return;
    }
    if (FORT_CARD_CAP[k] && fLv(k) >= FORT_CARD_CAP[k]) return;
    if (k === 'goldShot') {
      fortGoldPulse();
      A.play('powerUp');
      return;
    }
    if (k === 'turret' && fTurretLevel(1) >= FTURRET.MAX) return;
    const previous = fWallStrength();
    const oldDroneLevel = fDroneLevel();
    F.mods[k] = fLv(k) + 1;
    if (k === 'drone2') {
      const interval = fDroneInterval(fDroneLevel());
      F.droneCd = oldDroneLevel
        ? Math.max(0, F.droneCd + interval - fDroneInterval(oldDroneLevel))
        : interval;
    }
    if (k === 'turret') {
      const index = fTurretLevel(1) ? 1 : 0;
      const turret = F.turrets[index];
      if (fTurretLevel(index) > 1) turret.cooldown = Math.max(0, turret.cooldown - FTURRET.INTERVAL_STEP);
    }
    const growth = fWallStrength() / previous;
    for (const block of F.blocks) {
      if (growth === 1 || block.h <= 0) continue;
      block.maxHp = Math.round(block.maxHp * growth);
      block.h = block.hp = Math.min(block.maxHp, Math.max(1, Math.round(block.h * growth)));
    }
    A.play('powerUp');
    const label = k === 'turret'
      ? (fTurretLevel(1) ? 'SAĞ TARET · SV ' + fTurretLevel(1) : 'SOL TARET · SV ' + fTurretLevel(0))
      : fmodName(k) + ' ×' + F.mods[k];
    const o = { x: clamp(F.x, 80, W - 80), y: FT.SHIP_Y - 50, t: 0, s: label, mod: k };
    if (F.nums.length < FT.MAX_NUMS) F.nums.push(o); else F.nums[F.ni++ % FT.MAX_NUMS] = o;
  }

  // ---- güncelleme
  function fortTurretTarget(x, y) {
    let target = null, nearest = Infinity;
    for (const block of F.blocks) {
      if (block.h <= 0 || block.y >= H * 0.75 || block.y >= y) continue;
      const distance = Math.hypot(block.x - x, block.y - y);
      if (distance < nearest) { target = block; nearest = distance; }
    }
    return target;
  }
  function fortTurretTick(t, level, dt) {
    if (!level) return;
    t.cooldown = Math.max(0, t.cooldown - dt / FORT_PLAY_SPEED);
    t.recoil = Math.max(0, t.recoil - dt);
    const target = fortTurretTarget(t.x, FTURRET.Y);
    if (!target) return;
    const dx = target.x - t.x;
    const dy = target.y - FTURRET.Y;
    const lead = Math.hypot(dx, dy) * fSpeedAt(F.curWave) / FTURRET.SPEED;
    const angle = Math.atan2(dx, Math.max(20, -dy - lead));
    t.angle = approach(t.angle, angle, dt * 5);
    if (t.cooldown > 0 || Math.abs(t.angle - angle) > 0.06 || F.shots.length >= FT.MAX_SHOTS) return;
    const sx = Math.sin(t.angle), sy = -Math.cos(t.angle), length = 21 + level * 2;
    const x = t.x + sx * length, y = FTURRET.Y + sy * length;
    F.shots.push({ x, y, launchX: t.x, launchY: FTURRET.Y, vx: sx * FTURRET.SPEED, vy: sy * FTURRET.SPEED, turret: level, hits: new Set(), pierce: level >= 5 ? 2 : level >= 2 ? 1 : 0 });
    t.cooldown = fTurretInterval(level);
    t.recoil = FTURRET.RECOIL;
    A.play('fortCannon', { x });
    for (let i = 0; i < 7; i++) {
      fortPart(x, y, sx * 160 + rand(-55, 55), sy * 160 + rand(-55, 55), rand(0.12, 0.28), rand(1, 3), '#baeefb');
    }
  }
  function fortKnockback(block, dx, dy, strength) {
    if (block.h <= 0) return;
    const mass = fBW(block) * fBH(block) / (FT.LANE_WIDTH * 32);
    const length = Math.hypot(dx, dy) || 1;
    block.kickX = clamp((block.kickX || 0) + dx / length * strength / mass, -200, 200);
    block.kickY = clamp((block.kickY || 0) + dy / length * strength / mass, -155, 48);
  }
  function fortKickDust(x, y, dx, dy, strong) {
    const angle = Math.atan2(dy, dx);
    const count = G.set.lowq ? 9 : strong ? 31 : 19;
    for (let i = 0; i < count; i++) {
      const cloud = i < (G.set.lowq ? 3 : 7);
      const heading = angle + rand(-0.8, 0.8);
      const speed = rand(45, cloud ? 165 : 245);
      const life = cloud ? rand(0.55, 0.95) : rand(0.24, 0.61);
      F.parts.push({ k: cloud ? 'frostCloud' : 'powder', x: x + rand(-5, 5), y: y + rand(-4, 4),
        vx: Math.cos(heading) * speed, vy: Math.sin(heading) * speed,
        tl: life, max: life, life: 1, r: cloud ? rand(8, 17) : rand(0.55, 1.5),
        g: cloud ? 0 : 92, drag: cloud ? 2.9 : 3.7, rot: heading, vr: cloud ? rand(-0.7, 0.7) : 0 });
    }
    if (F.parts.length > FT.MAX_PARTS) F.parts.splice(0, F.parts.length - FT.MAX_PARTS);
  }
  function fortTurretDamage(block, level) {
    const elapsedWaves = block.wave - F.startWave;
    const latePenalty = clamp((elapsedWaves - 14) * 0.015, 0, 0.18);
    const fraction = 0.84 + (level - 1) * 0.04 - latePenalty;
    const baseHp = block.boss ? fHpAt(block.wave) : block.maxHp;
    return Math.max(1, baseHp * fraction);
  }

  function fortTurretImpact(block, shot) {
    const damage = fortTurretDamage(block, shot.turret);
    fortDamage(block, fortDirectDamage(block, damage, shot.x), false, false);
    if (shot.turret >= 4) {
      const contact = clamp((block.x - shot.x) / (fBW(block) / 2), -1, 1);
      const dx = shot.vx / FTURRET.SPEED + contact * 1.7, dy = shot.vy / FTURRET.SPEED;
      fortKnockback(block, dx, dy, shot.turret === 5 ? 168 : 136);
      fortKickDust(shot.x, shot.y, dx, dy, shot.turret === 5);
    } else fortIceDust(shot.x, shot.y, 24 + shot.turret * 6, false);
    if (shot.turret < 3) return;
    const radius = 86 + (shot.turret - 3) * 12;
    const splash = damage * (0.35 + (shot.turret - 3) * 0.1);
    for (const other of F.blocks) {
      if (other !== block && other.h > 0 && Math.hypot(other.x - block.x, other.y - block.y) < radius) {
        fortDamage(other, splash, false, true);
        if (shot.turret >= 4) fortKnockback(other, other.x - block.x, other.y - block.y, 66);
      }
    }
    if (F.parts.length < FT.MAX_PARTS) F.parts.push({ k: 'ring', x: block.x, y: block.y, vx: 0, vy: 0, tl: 0.28, max: 0.28, life: 1, r: radius, g: 0 });
  }

  function fortFire(x, y, dmg, drone) {
    const multi = drone ? 0 : fLv('multi'), pierce = F.mods.pierce > 0 ? 1 : 0;
    const bonusPerCard = Math.max(1, Math.round(fDmgAt(F.sv.levels.dmg) * (drone ? 0.125 : 0.25)));
    const damage = Math.max(1, Math.round(dmg)) + fLv('dd') * bonusPerCard;
    const add = (ox, vx) => { if (F.shots.length < FT.MAX_SHOTS) F.shots.push({ x: x + ox, y: y, vx: drone ? 0 : vx, vy: drone ? -FORT_DRONE_FLIGHT.speed : -FT.SHOT_V, dmg: damage, pierce: pierce, last: 0, drone: drone, homing: drone }); };
    add(0, 0);
    if (multi) { add(-9, -70); add(9, 70); }
    if (multi > 1) { add(-16, -150); add(16, 150); }
  }
  const FORT_DRONE_OFFSETS = [[-23, 4], [23, 4]];
  function fDronePos(i) {
    const [dx, dy] = FORT_DRONE_OFFSETS[i];
    return [clamp(F.x + dx, 10, W - 10), FT.SHIP_Y + dy + Math.sin(G.t * 4 + i * 2) * 1.5];
  }
  function fortCollectsDrop(drop) {
    if (Math.abs(drop.x - F.x) < 30 && Math.abs(drop.y - FT.SHIP_Y) < 28) return true;
    for (let i = 0; i < fDrones(); i++) {
      const [x, y] = fDronePos(i);
      if (Math.hypot(drop.x - x, drop.y - y) < 17) return true;
    }
    return false;
  }
  function fortToggleAuto() {
    F.auto = !F.auto;
    F.autoX = F.x; F.autoCd = 0; F.tx = null; F.drag = null;
    store('bg_fort_auto', F.auto ? '1' : '0');
    A.play('hit');
  }
  function fortAutoMove(dt) {
    F.autoCd -= dt;
    if (F.autoCd <= 0) {
      F.autoCd = 0.14;
      let best = -Infinity, cardScore = -Infinity, cardX = null;
      F.autoX = F.x;
      for (const b of F.blocks) {
        if (b.h <= 0 || b.y - fBH(b) / 2 > FT.SHIP_Y - 18) continue;
        const x = b.boss ? clamp(F.x, b.x - 115, b.x + 115) : b.x + (b.weakOffset || 0);
        const score = b.y - Math.abs(x - F.x) * 0.8 + (b.boss ? 60 : 0);
        if (score > best) { best = score; F.autoX = x; }
        const usableCard = b.mod && (b.mod !== 'turret' || fTurretLevel(1) < FTURRET.MAX);
        if (usableCard && score > cardScore) { cardScore = score; cardX = x; }
      }
      let collecting = false;
      let turretDrop = null, turretDistance = Infinity;
      for (const d of F.drops) {
        const turret = d.k === 'turret';
        if (turret && fTurretLevel(1) >= FTURRET.MAX) continue;
        if (d.y < FT.SHIP_Y - (turret ? 190 : 110) || d.y > FT.SHIP_Y + 20) continue;
        const distance = Math.abs(d.x - F.x);
        if (distance / 360 > (FT.SHIP_Y + 22 - d.y) / 130) continue;
        if (turret && distance < turretDistance) { turretDrop = d; turretDistance = distance; }
        const score = FT.SHIP_Y + 30 - distance * 0.4 + (FGOLD[d.k] ? 45 : 0);
        if (!collecting || score > best) { best = score; F.autoX = d.x; collecting = true; }
      }
      if (turretDrop) F.autoX = turretDrop.x;
      else if (!collecting && cardX !== null) F.autoX = cardX;
    }
    F.x = approach(F.x, F.autoX, 360 * dt);
  }
  function fortGuideDroneMissile(shot, blockSpeed, dt) {
    const launch = shot.target === undefined;
    if (!shot.target || shot.target.h <= 0) {
      shot.target = null;
      let best = Infinity;
      for (const block of F.blocks) {
        if (block.h <= 0 || (launch && block.y >= shot.y)) continue;
        const distance = Math.hypot(block.x - shot.x, block.y - shot.y);
        if (distance < best) { best = distance; shot.target = block; }
      }
      shot.turning = !launch;
      shot.arc = 0;
    }
    if (!shot.target || (!launch && !shot.turning)) return;
    const target = shot.target;
    const speed = FORT_DRONE_FLIGHT.speed;
    const dx = target.x - shot.x, dy = target.y - shot.y;
    let time = Math.hypot(dx, dy) / speed, aimX = dx, aimY = dy;
    for (let i = 0; i < 5; i++) {
      const drift = (1 - Math.exp(-4.4 * time)) / 4.4;
      aimX = clamp(target.x + (target.kickX || 0) * drift, fBW(target) / 2, W - fBW(target) / 2) - shot.x;
      aimY = dy + blockSpeed * time + (target.kickY || 0) * drift;
      time = Math.hypot(aimX, aimY) / speed;
    }
    const aim = Math.atan2(aimY, aimX);
    const heading = Math.atan2(shot.vy, shot.vx);
    const difference = aim - heading;
    const turn = Math.atan2(Math.sin(difference), Math.cos(difference));
    const step = FORT_DRONE_FLIGHT.turnRate * dt;
    let angle = aim;
    if (launch || Math.abs(turn) <= step) {
      shot.turning = false;
    } else {
      shot.arc = shot.arc || Math.sign(turn);
      angle = heading + shot.arc * step;
    }
    shot.vx = Math.cos(angle) * speed;
    shot.vy = Math.sin(angle) * speed;
  }

  function fortMoveIce(block, speed, dt) {
    if (block.boss) {
      const before = block.motionT;
      block.motionT += dt;
      if (block.motion === 'sway') block.x = clamp(block.x + 16 * (Math.sin(block.motionT * 1.7) - Math.sin(before * 1.7)), FORT_BANK + 140, W - FORT_BANK - 140);
      if (block.motion === 'surge') speed *= 0.58 + 0.82 * (0.5 + 0.5 * Math.sin(block.motionT * 3.2)) ** 3;
    }
    block.y += speed * dt;
    if (!block.kickX && !block.kickY) return;
    const edge = FORT_BANK + fBW(block) / 2;
    const nextX = block.x + block.kickX * dt;
    const wall = clamp(nextX, edge, W - edge);
    if (nextX !== wall) {
      block.x = clamp(wall + (wall - nextX) * FORT_WALL_RESTITUTION, edge, W - edge);
      block.kickX *= -FORT_WALL_RESTITUTION;
      if (Math.abs(block.kickX) > 28) {
        const contact = wall === edge ? FORT_BANK : W - FORT_BANK;
        fortKickDust(contact, block.y, Math.sign(block.kickX), -0.35, false);
      }
    } else block.x = nextX;
    block.y += block.kickY * dt;
    const damping = Math.exp(-4.4 * dt);
    block.kickX *= damping;
    block.kickY *= damping;
    if (Math.abs(block.kickX) + Math.abs(block.kickY) < 0.5) block.kickX = block.kickY = 0;
  }

  function fortShellContact(block, x0, y0, x1, y1) {
    let enter = 0, exit = 1;
    const axes = [
      [x0 - block.prevX, x1 - block.x, fBW(block) / 2 + 3],
      [y0 - block.prevY, y1 - block.y, fBH(block) / 2 + 4]
    ];
    for (const [start, end, half] of axes) {
      const delta = end - start;
      if (!delta) {
        if (Math.abs(start) > half) return Infinity;
        continue;
      }
      const a = (-half - start) / delta, b = (half - start) / delta;
      enter = Math.max(enter, Math.min(a, b));
      exit = Math.min(exit, Math.max(a, b));
      if (enter > exit) return Infinity;
    }
    return enter;
  }

  function fortShellCollisions(shot, x0, y0) {
    const { x, y } = shot;
    while (true) {
      let first = null, time = Infinity;
      for (const block of F.blocks) {
        if (block.h <= 0 || shot.hits.has(block.id)) continue;
        const contact = fortShellContact(block, x0, y0, x, y);
        if (contact < time) { first = block; time = contact; }
      }
      if (!first) break;
      shot.x = x0 + (x - x0) * time;
      shot.y = y0 + (y - y0) * time;
      shot.hits.add(first.id);
      if (shot.assistLance) {
        fortAssistHit(first, 0.78, 0.21);
      } else if (shot.gold) {
        if (first.boss) {
          fortDamage(first, first.maxHp * 0.18, false, false);
          return true;
        }
        fortDamage(first, first.h, true, false, shot.x);
      } else fortTurretImpact(first, shot);
      if (shot.pierce === 0) return true;
      shot.pierce--;
    }
    shot.x = x; shot.y = y;
    return false;
  }

  function fortPlay(dt) {
    dt *= FORT_PLAY_SPEED;
    const L = F.sv.levels;
    // hareket: klavye / kol hız verir, fare hedef verir, dokunmatik sürükleme doğrudan taşır
    let dir = (keys.left ? -1 : 0) + (keys.right ? 1 : 0) + (pad.ax || 0);
    if (dir) { F.tx = null; F.x += clamp(dir, -1, 1) * 330 * dt; }
    else if (F.auto) fortAutoMove(dt);
    else if (F.tx != null) F.x = approach(F.x, F.tx, 900 * dt);
    F.x = clamp(F.x, 36, W - 36);
    // ateş
    const dmg = fDmgAt(L.dmg);
    F.fireCd -= dt;
    if (F.fireCd <= 0) { F.fireCd += 1 / fRateAt(L.rate); if (F.fireCd < 0) F.fireCd = 0; fortFire(F.x, FT.SHIP_Y - 18, dmg, false); }
    const drones = fDrones();
    if (drones) {
      F.droneCd = Math.max(0, F.droneCd - dt / FORT_PLAY_SPEED);
      if (F.droneCd <= 0 && F.shots.length <= FT.MAX_SHOTS - drones) {
        const level = fDroneLevel();
        F.droneCd = fDroneInterval(level);
        for (let i = 0; i < drones; i++) {
          const [x, y] = fDronePos(i);
          fortFire(x, y - 8, dmg * fDroneDamage(level), true);
        }
      }
    }
    // modüller
    // bloklar iner (dondurma: durur)
    const v = F.mods.freeze > 0 ? 0 : fSpeedAt(F.curWave);
    for (let i = 0; i < F.blocks.length; i++) {
      const b = F.blocks[i];
      if (b.flash > 0) b.flash -= dt * 8;
      b.prevX = b.x; b.prevY = b.y;
      fortMoveIce(b, v, dt);
      if (b.goldWeak > 0) b.goldWeak = Math.max(0, b.goldWeak - dt / FORT_PLAY_SPEED);
      if (b.h > 0 && b.y + fBH(b) / 2 >= FT.LINE_Y) { fortLoseLife(b); if (G.mode !== 'fort') break; }
    }
    if (G.mode !== 'fort') return;
    F.lastRowY += v * dt;
    if (fLv('turret')) {
      for (let i = 0; i < F.turrets.length; i++) fortTurretTick(F.turrets[i], fTurretLevel(i), dt);
    }
    // atışlar
    for (let i = F.shots.length - 1; i >= 0; i--) {
      const s = F.shots[i];
      if (s.homing) {
        s.flight = (s.flight || 0) + dt;
        fortGuideDroneMissile(s, v, dt);
        s.exhaust = (s.exhaust || 0) - dt;
        if (s.exhaust <= 0) {
          s.exhaust = 0.16;
          if (F.parts.length < FT.MAX_PARTS) {
            const speed = Math.hypot(s.vx, s.vy) || 1;
            const ux = s.vx / speed, uy = s.vy / speed;
            F.parts.push({ k: 'dust', x: s.x - ux * 7, y: s.y - uy * 7, vx: -ux * 21, vy: -uy * 21,
              tl: 0.15, max: 0.15, life: 1, r: 1.8, rot: 0, g: 0 });
          }
        }
      }
      const x0 = s.launchX ?? s.x, y0 = s.launchY ?? s.y;
      s.launchX = s.launchY = undefined;
      s.x += s.vx * dt; s.y += s.vy * dt;
      let gone = s.homing
        ? s.flight > FORT_DRONE_FLIGHT.lifetime || s.y < -140 || s.y > H + 140 || s.x < -140 || s.x > W + 140
        : s.y < -90 || s.x < 0 || s.x > W;
      if (s.turret || s.gold || s.assistLance) gone = fortShellCollisions(s, x0, y0) || gone;
      else if (!gone) {
        for (let j = 0; j < F.blocks.length; j++) {
          const b = F.blocks[j];
          if (b.h <= 0 || b.id === s.last) continue;
          if (Math.abs(s.x - b.x) <= fBW(b) / 2 && Math.abs(s.y - b.y) < fBH(b) / 2 + 4) {
            fortHit(b, s.dmg, s.x);
            if (s.pierce > 0) { s.pierce--; s.last = b.id; } else { gone = true; }
            if (G.mode !== 'fort') return;
            break;
          }
        }
      }
      if (gone) { F.shots[i] = F.shots[F.shots.length - 1]; F.shots.pop(); }
    }
    // kırılan blokları at
    for (let i = F.blocks.length - 1; i >= 0; i--) if (F.blocks[i].h <= 0) { F.blocks[i] = F.blocks[F.blocks.length - 1]; F.blocks.pop(); }
    let cleared = F.wave - 1;
    let rowsCleared = F.rowsSpawned;
    for (const block of F.blocks) {
      cleared = Math.min(cleared, block.wave - 1);
      rowsCleared = Math.min(rowsCleared, block.row - F.missionBaseRow - 1);
    }
    F.rowsCleared = rowsCleared;
    F.sv.cleared = Math.max(F.sv.cleared, cleared);
    // yeni sıra: önceki sıra yeterince indiyse (ya da ekran boşsa) ve ekranda en çok 16 blok kalacaksa
    if ((F.endless || F.rowsSpawned < FORT_MISSION_ROWS) && (F.lastRowY >= FT.TOP_Y + F.gap || F.blocks.length === 0) && F.blocks.length <= FT.MAX_BLOCKS - FT.LANES.length) {
      fortRow(F.blocks.length === 0 ? FT.TOP_Y + FT.ROW_GAP / 2 : FT.TOP_Y);
    }
    // modül düşüşleri: önce süzülür, sonra gemiye uçar
    for (let i = F.drops.length - 1; i >= 0; i--) {
      const d = F.drops[i]; d.t += dt;
      d.y += (d.t < 0.25 ? d.vy : 130) * dt; d.x += Math.sin(d.t * 3 + d.k.length) * 12 * dt;      // aşağı süzülür; yakalamak için altına gir
      if (fortCollectsDrop(d)) { fortActivate(d.k); F.drops.splice(i, 1); }
      else if (d.y > 680) F.drops.splice(i, 1);      // kaçırıldı
    }
    if (!F.endless && F.rowsSpawned >= FORT_MISSION_ROWS && !F.blocks.length) {
      fortEnd(true);
      return;
    }
    F.saveT += dt; if (F.saveT > 5) { F.saveT = 0; saveFort(); }
  }
  function fortCallAssist(id) {
    const pilot = window.COS && COS.AVATARS.find(item => item.id === id);
    if (!pilot) return;
    F.assist = { pilot, side: Math.random() < 0.5 ? 1 : -1, time: 0, next: 0, hits: new Set() };
    A.play('blastReady');
  }

  function fortAssistHit(block, normal, boss) {
    fortDamage(block, block.maxHp * (block.boss ? boss : normal), false, true);
    fortIceDust(block.x, block.y, 30, false);
  }

  function fortAssistLightning(point) {
    const paths = [];
    const links = [point];
    for (let i = 0; i < 4; i++) {
      const anchor = { x: FORT_BANK + (W - FORT_BANK * 2) * (i + 0.5) / 4, y: FORT_ASSIST_ZONE * (i % 2 ? 0.23 : 0.62) };
      paths.push([point, anchor]);
      links.push(anchor);
    }
    const targets = F.blocks.filter(block => block.h > 0 && block.y >= 0 && block.y <= FORT_ASSIST_ZONE)
      .sort((a, b) => Math.hypot(a.x - point.x, a.y - point.y) - Math.hypot(b.x - point.x, b.y - point.y));
    for (const [i, block] of targets.entries()) {
      const end = { x: block.x, y: block.y };
      let closest = point, distance = Infinity;
      for (const link of links) {
        const gap = Math.hypot(link.x - end.x, link.y - end.y);
        if (gap < distance) { closest = link; distance = gap; }
      }
      paths.push([closest, end]); links.push(end);
      fortAssistHit(block, Math.max(0.43, 0.85 - i * 0.042), 0.23);
    }
    F.parts.push({ k: 'assistBolt', paths, x: 0, y: 0, vx: 0, vy: 0, g: 0, tl: 0.64, max: 0.64, life: 1 });
  }

  function fortUpdateAssistMines(dt) {
    for (let i = F.assistMines.length - 1; i >= 0; i--) {
      const mine = F.assistMines[i];
      mine.life -= dt;
      const inRange = (block) => block.h > 0 && !mine.hits.has(block.id) &&
        Math.hypot(Math.max(0, Math.abs(block.x - mine.x) - fBW(block) / 2),
          Math.max(0, Math.abs(block.y - mine.y) - fBH(block) / 2)) <= FORT_ASSIST_MINE_RADIUS;
      const trigger = F.blocks.some(inRange);
      if (trigger) {
        A.play('fortIceHeavy', { x: mine.x });
        for (const b of F.blocks) {
          if (inRange(b)) {
            mine.hits.add(b.id);
            fortAssistHit(b, 0.9, 0.22);
          }
        }
        F.parts.push({ k: 'spark', x: mine.x, y: mine.y, r: 57, vx: 0, vy: 0, g: 0, tl: 0.32, max: 0.32, life: 1 });
      }
      if (trigger || mine.life <= 0) F.assistMines.splice(i, 1);
    }
  }

  function fortAssistPoint(assist, progress) {
    return { x: W / 2 + assist.side * (W + 100) * (progress - 0.5), y: 445 - progress * 302 };
  }

  function fortUpdateAssist(dt) {
    const assist = F.assist;
    if (!assist) return false;
    assist.time += dt;
    if (assist.time < FORT_ASSIST_PANEL_TIME) return true;
    const progress = (assist.time - FORT_ASSIST_PANEL_TIME) / FORT_ASSIST_PASS_TIME;
    if (progress >= 1) {
      F.assist = null;
      if (F.assistQueue.length) fortCallAssist(F.assistQueue.shift());
      return !!F.assist;
    }
    const id = assist.pilot.id;
    const columns = id === 2 ? 1 : id === 7 ? 4 : 9;
    while (assist.next < columns && progress >= (columns === 1 ? 0.49 : 0.2 + 0.59 * assist.next / (columns - 1))) {
      const col = assist.next++;
      if (!col) A.play('blast');
      const order = assist.side > 0 ? col : columns - 1 - col;
      const x = FORT_BANK + (W - FORT_BANK * 2) * (order + 0.5) / columns;
      if (id === 7) {
        for (let row = 0; row < 4; row++) {
          F.assistMines.push({ x, y: FORT_ASSIST_ZONE * (row + 0.5) / 4, life: 7, hits: assist.hits });
        }
      } else if (id === 2) fortAssistLightning(fortAssistPoint(assist, 0.49));
      else if (F.shots.length < FT.MAX_SHOTS) {
        F.shots.push({ x, y: FORT_ASSIST_ZONE, vx: (order - 4) * 6, vy: -690, assistLance: true, hits: assist.hits, pierce: 4 });
      }
    }
    return false;
  }

  function fortUpdate(dt) {
    if (G.mode === 'fortPause') return;
    F.bg += dt;
    F.flash = Math.max(0, F.flash - dt); F.shake = Math.max(0, F.shake - dt * 22); F.deny = Math.max(0, F.deny - dt); F.cryPulse = Math.max(0, F.cryPulse - dt); F.hpHit = Math.max(0, F.hpHit - dt);
    F.bannerT += dt;
    if (G.mode === 'fortIntro') fortIntroTick(dt);
    if (G.mode === 'fort' && !fortUpdateAssist(dt)) {
      fortUpdateAssistMines(dt);
      fortPlay(dt);
    }
    else if (G.mode === 'fortOver') F.overT += dt;
    else if (G.mode === 'fortMenu' || G.mode === 'fortShop') { F.x += (W / 2 + Math.sin(G.t * 0.8) * 60 - F.x) * Math.min(1, dt * 2); }
    for (let i = F.snow.length - 1; i >= 0; i--) {
      const flake = F.snow[i];
      if (flake.landed) {
        flake.landed += dt;
        if (flake.landed >= flake.melt) { F.snow[i] = F.snow[F.snow.length - 1]; F.snow.pop(); }
      } else {
        flake.phase += dt * 4;
        flake.x = clamp(flake.x + Math.sin(flake.phase) * dt * 19, 30, W - 30);
        flake.vy += dt * 310;
        flake.y = Math.min(flake.roof, flake.y + flake.vy * dt);
        if (flake.y >= flake.roof) flake.landed = dt;
      }
    }
    for (let i = F.parts.length - 1; i >= 0; i--) {
      const p = F.parts[i]; p.tl -= dt;
      if (p.tl <= 0) { F.parts[i] = F.parts[F.parts.length - 1]; F.parts.pop(); continue; }
      if (p.drag) { const damping = Math.exp(-p.drag * dt); p.vx *= damping; p.vy *= damping; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.g == null ? 300 : p.g) * dt; if (p.vr) p.rot += p.vr * dt; p.life = p.tl / p.max;
    }
    for (let i = F.nums.length - 1; i >= 0; i--) { const n = F.nums[i]; if ((n.t += dt) > (n.mod ? 1.3 : 0.75)) { F.nums[i] = F.nums[F.nums.length - 1]; F.nums.pop(); } }
    for (let i = F.flyers.length - 1; i >= 0; i--) {
      const c = F.flyers[i]; c.t += dt; if (c.t < 0) continue;
      if (!c.sx) { c.sx = c.x; c.sy = c.y; }
      const k = Math.min(1, c.t / 0.55), e = k * k;
      c.x = c.sx + (30 - c.sx) * e; c.y = c.sy + (56 - c.sy) * e - Math.sin(k * Math.PI) * 30;
      if (k >= 1) { F.flyers[i] = F.flyers[F.flyers.length - 1]; F.flyers.pop(); F.cryPulse = 0.18; }
    }
  }

  // ---- girdi
  const FB = {
    assist: FORT_ASSISTS.map((_, i) => ({ x: 21 + i * 107, y: 489, w: 104, h: 33 })),
    goldStock: { x: 213, y: 65, w: 127, h: 37 },
    introGo: { x: 150, y: 577, w: 174, h: 42 }, introBack: { x: 36, y: 577, w: 100, h: 42 },
    mute: { x: 10, y: 10, w: 38, h: 38 },
    pause: { x: W - 48, y: 10, w: 38, h: 38 },
    auto: { x: 107, y: 10, w: 146, h: 34 },
    mStart: { x: 24, y: 430, w: 312, h: 50 }, mShop: { x: 24, y: 490, w: 312, h: 42 }, mBack: { x: 110, y: 548, w: 140, h: 36 },
    pGo: { x: 40, y: 246, w: 280, h: 46 }, pEnd: { x: 40, y: 302, w: 280, h: 40 },
    oAgain: { x: 40, y: 404, w: 280, h: 46 }, oShop: { x: 40, y: 460, w: 280, h: 38 }, oMenu: { x: 40, y: 508, w: 280, h: 38 },
    sBack: { x: 110, y: 550, w: 140, h: 52 }
  };
  const fShopRow = (i) => ({ x: 20, y: 104 + i * 73, w: 320, h: 68 });
  const fPayButton = (r, withGold) => ({ x: r.x + r.w - 102, y: r.y + (withGold ? 36 : 5), w: 92, h: 27 });
  function fortShopBack() { G.mode = F.shopFrom === 'fortOver' ? 'fortOver' : 'fortMenu'; A.play('hit'); }
  function fortKey(e) {
    if (G.mode !== 'fort' || (e.code !== 'ArrowLeft' && e.code !== 'ArrowRight')) return;
    keys[e.code === 'ArrowLeft' ? 'left' : 'right'] = true;
    e.preventDefault();
  }
  function fortIntroDone() {
    store('bg_fort_intro', '1');
    G.mode = 'fortMenu';
    A.play('hit');
  }
  function fortPointer(p, e, isMouse) {
    const md = G.mode;
    if (md === 'fortIntro') { fortIntroTap(p); return; }
    if (md === 'fortMenu') { if (inBtn(p, FB.mStart)) fortStart(); else if (inBtn(p, FB.mShop)) fortOpenShop('fortMenu'); else if (inBtn(p, FB.mBack)) fortToTitle(); else if (inBtn(p, BTN.mute)) toggleMute(); return; }
    if (md === 'fortShop') { for (let i = 0; i < FUP.length; i++) {
      const row = fShopRow(i);
      if (inBtn(p, fPayButton(row, false))) { fortBuy(i); return; }
      if (inBtn(p, fPayButton(row, true))) { fortBuy(i, true); return; }
    } if (inBtn(p, FB.sBack)) fortShopBack(); return; }
    if (md === 'fortPause') { if (inBtn(p, FB.pGo)) fortPauseToggle(); else if (inBtn(p, FB.pEnd)) fortEnd(); else if (inBtn(p, FB.mute)) toggleMute(); return; }
    if (md === 'fortOver') { if (F.overT <= 0.8) return; if (inBtn(p, FB.oAgain)) { if (F.missionWon) fortContinue(); else fortStart(); } else if (inBtn(p, FB.oShop)) fortOpenShop('fortOver'); else if (inBtn(p, FB.oMenu)) fortToTitle(); return; }
    if (md === 'fort') {
      if (FORT_PILOT_PREVIEW) {
        const index = FB.assist.findIndex(button => inBtn(p, button));
        if (index >= 0) { if (!F.assist) fortCallAssist(FORT_ASSISTS[index].id); return; }
      }
      if (inBtn(p, FB.pause)) { fortPauseToggle(); return; }
      if (inBtn(p, FB.auto)) { fortToggleAuto(); return; }
      if (fLv('goldBoss') && inBtn(p, FB.goldStock)) {
        fortFireGold();
        return;
      }
      if (F.auto) return;
      if (isMouse) { F.tx = p.x; return; }
      if (!F.drag) F.drag = { id: e.pointerId, lx: p.x };
    }
  }
  function fortMove(p, e) {
    if (G.mode !== 'fort' || F.auto) return;
    if (e.pointerType === 'mouse') { F.tx = p.x; return; }
    if (F.drag && e.pointerId === F.drag.id) { F.tx = null; F.x = clamp(F.x + (p.x - F.drag.lx) * 1.2, 36, W - 36); F.drag.lx = p.x; }
  }
  function fortUp(e) { if (F.drag && e.pointerId === F.drag.id) F.drag = null; }
  function fortPad(hit) {
    const md = G.mode;
    if (md === 'fortIntro') { if (hit[0]) fortIntroTap({ x: 0, y: 0 }); else if (hit[9] || hit[1]) fortIntroDone(); return; }
    if (md === 'fortMenu') { if (hit[0] || hit[9]) fortStart(); else if (hit[2]) fortOpenShop('fortMenu'); else if (hit[1]) fortToTitle(); }
    else if (md === 'fortShop') { if (hit[1]) fortShopBack(); else if (hit[2]) fortBuyCrystals(); }
    else if (md === 'fort') { if (hit[9]) fortPauseToggle(); }
    else if (md === 'fortPause') { if (hit[0] || hit[9]) fortPauseToggle(); else if (hit[1]) fortEnd(); }
    else if (md === 'fortOver' && F.overT > 0.8) { if (hit[0] || hit[9]) { if (F.missionWon) fortContinue(); else fortStart(); } else if (hit[1]) fortToTitle(); }
  }

  // ---- çizim
  function fortHexPath(x, y, r) { ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } ctx.closePath(); }
  const FTIER = ['#7fd6f0', '#5ab8e8', '#4a8fe0', '#6a6ae8', '#9a5ae0', '#d05ab8', '#e8607a', '#f08a4a', '#f0c040', '#ffffff'];
  function fortDrawBlock(b) {      // klasik oyundaki buz kalıbı (18×14) birebir, büyütülmüş
    const w = fBW(b), h = fBH(b), sx = w / 18, sy = h / 14, f = clamp(b.hp / b.maxHp, 0, 1), dmg = 1 - f, fl = b.flash > 0;
    ctx.save(); ctx.translate(b.x, b.y); ctx.scale(sx, sy);
    ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(-8, -4, 18, 13);
    ctx.fillStyle = fl ? '#ffffff' : (f > 0.5 ? '#8fcdf5' : '#bfe6ff');
    ctx.beginPath(); ctx.roundRect(-9, -7, 18, 14, 3); ctx.fill();
    ctx.fillStyle = '#f2fbff'; poly([-8, -6, 3, -6, -3, 1, -8, 2]);
    ctx.strokeStyle = 'rgba(70,140,190,0.8)'; ctx.lineWidth = 1 / Math.min(sx, sy) * 1.6;
    ctx.beginPath(); ctx.moveTo(2, -7); ctx.lineTo(-1, -1); ctx.lineTo(4, 2); ctx.lineTo(2, 7); ctx.stroke();
    ctx.strokeStyle = 'rgba(40,90,140,0.55)'; ctx.lineWidth = 1 / Math.min(sx, sy) * 1.4; ctx.beginPath(); ctx.roundRect(-9, -7, 18, 14, 3); ctx.stroke();      // bitişik bloklar arası derz
    ctx.restore();
    if (dmg > 0.05 && b.cr) {      // çatlak ağı: ışınlar hasarla uzar, sonra örümcek ağı halkaları
      const C = b.cr;
      ctx.save(); ctx.beginPath(); ctx.roundRect(b.x - w / 2 + 1, b.y - h / 2 + 1, w - 2, h - 2, 4); ctx.clip(); ctx.translate(b.x, b.y);
      const fg = ctx.createRadialGradient(C.cx, C.cy, 0, C.cx, C.cy, w * 0.45);      // darbe noktasında buz beyazlaşır
      fg.addColorStop(0, 'rgba(255,255,255,' + (0.5 * dmg).toFixed(2) + ')'); fg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = fg; ctx.fillRect(-w / 2, -h / 2, w, h);
      const seg = (pts, k) => { const n = pts.length - 1, L = k * n; ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i <= n; i++) { if (i <= L) ctx.lineTo(pts[i][0], pts[i][1]); else { const u = L - (i - 1); if (u > 0) ctx.lineTo(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * u, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * u); break; } } };
      for (let pass = 0; pass < 2; pass++) {      // önce açık kenar (derinlik), sonra koyu çatlak
        ctx.strokeStyle = pass ? 'rgba(18,52,92,0.9)' : 'rgba(255,255,255,0.75)'; ctx.lineJoin = 'round';
        if (!pass) ctx.translate(0.9, 0.9);
        for (let i = 0; i < C.rays.length; i++) { const r = C.rays[i], k = clamp((dmg - r.t) / 0.28, 0, 1); if (k <= 0) continue; ctx.lineWidth = r.w * (pass ? 1 : 0.8) * (b.boss ? 1.3 : 1); ctx.beginPath(); seg(r.p, k); ctx.stroke(); }
        for (let i = 0; i < C.web.length; i++) { const wb = C.web[i]; if (dmg < wb.t) continue; ctx.lineWidth = pass ? 1 : 0.7; ctx.beginPath(); ctx.moveTo(wb.a[0], wb.a[1]); ctx.lineTo(wb.b[0], wb.b[1]); ctx.stroke(); }
        if (!pass) ctx.translate(-0.9, -0.9);
      }
      if (dmg > 0.35) { ctx.fillStyle = 'rgba(18,52,92,0.85)'; ctx.beginPath(); ctx.arc(C.cx, C.cy, 1.5 + dmg * 2.2, 0, 6.3); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.beginPath(); ctx.arc(C.cx - 0.6, C.cy - 0.6, 0.6 + dmg, 0, 6.3); ctx.fill(); }
      ctx.restore();
    }
    if (b.boss) { ctx.strokeStyle = '#ffd95a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(b.x - w / 2 - 3, b.y - h / 2 - 3, w + 6, h + 6, 7); ctx.stroke(); text('BEKÇİ', b.x, b.y - h / 2 - 7, 11, '#ffd95a', 'center', 700); }
    if (b.kind === 'fragile') {
      ctx.save(); ctx.translate(b.x, b.y);
      ctx.strokeStyle = '#e0fbff'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-25, -11); ctx.lineTo(-17, -4); ctx.lineTo(-24, 1); ctx.lineTo(-15, 10);
      ctx.moveTo(15, -9); ctx.lineTo(23, -3); ctx.lineTo(16, 2); ctx.lineTo(25, 10);
      ctx.stroke(); ctx.restore();
    } else if (b.kind === 'armored') {
      ctx.save(); ctx.translate(b.x, b.y);
      ctx.beginPath(); ctx.roundRect(-w / 2 + 2, -h / 2 + 2, w - 4, h - 4, 5);
      ctx.strokeStyle = '#284961'; ctx.lineWidth = 3.5; ctx.stroke();
      glow(b.weakOffset, 3, 13, '255,190,70', 0.6);
      ctx.fillStyle = '#ffc764'; poly([b.weakOffset, -3, b.weakOffset + 6, 3, b.weakOffset, 9, b.weakOffset - 6, 3]);
      ctx.fillStyle = '#fff3ba'; ctx.fillRect(b.weakOffset - 1, 2, 2, 2);
      ctx.restore();
    }
    if (b.goldWeak > 0) {
      glow(b.x, b.y, 27, '255,192,83', 0.72);
      ctx.strokeStyle = '#ffd889'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(b.x - 23, b.y - 13, 46, 26, 6); ctx.stroke();
    }
    if (b.mod) {
      const side = b.weakOffset > 0 ? -1 : 1;
      const x = b.x + side * (w / 2 - 13), y = b.y;
      glow(x, y, 17, '179,232,255', 0.58);
      ctx.beginPath(); ctx.roundRect(x - 11, y - 11, 22, 22, 6);
      ctx.fillStyle = 'rgba(7,26,43,0.88)'; ctx.fill();
      fortDrawModule(b.mod, x, y, 0.76);
    }
    const num = fWhole(b.hp); let fs = b.boss ? 20 : 15; ctx.font = '700 ' + fs + 'px ' + FONT; const tw = ctx.measureText(num).width; if (tw > w - 8) fs *= (w - 8) / tw;
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(10,30,55,0.9)'; ctx.font = '700 ' + fs + 'px ' + FONT; ctx.textAlign = 'center'; ctx.strokeText(num, b.x, b.y + fs * 0.36); ctx.fillStyle = '#ffffff'; ctx.fillText(num, b.x, b.y + fs * 0.36);
  }
  let iceDustSprite, goldDustSprite;
  function fortDustSprite(gold = false) {
    const cached = gold ? goldDustSprite : iceDustSprite;
    if (cached) return cached;
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = 96;
    const brush = sprite.getContext('2d');
    for (let i = 0; i < 11; i++) {
      const angle = i * 2.399, distance = 6 + hash(i * 9.7) * 20;
      const x = 48 + Math.cos(angle) * distance, y = 48 + Math.sin(angle) * distance;
      const radius = 10 + hash(i * 27 + 3) * 12;
      const puff = brush.createRadialGradient(x - 2, y - 3, 0, x, y, radius);
      puff.addColorStop(0, gold ? 'rgba(255,225,150,0.49)' : 'rgba(229,247,255,0.42)');
      puff.addColorStop(0.5, gold ? 'rgba(213,137,55,0.24)' : 'rgba(142,194,226,0.19)');
      puff.addColorStop(1, gold ? 'rgba(160,93,38,0)' : 'rgba(123,172,211,0)');
      brush.fillStyle = puff; brush.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }
    if (gold) goldDustSprite = sprite;
    else iceDustSprite = sprite;
    return sprite;
  }

  function fortDrawGoldPulse(p, life) {
    const age = 1 - life;
    const radius = Math.max(2, p.r * (1 - life ** 2.35));
    const fade = Math.min(1, age * 19) * life ** 0.72;
    ctx.save();
    ctx.beginPath(); ctx.rect(FORT_BANK, 0, W - FORT_BANK * 2, FT.LINE_Y + 4); ctx.clip();
    ctx.translate(p.x, p.y);

    const haze = ctx.createRadialGradient(0, 0, 0, 0, 0, radius * 1.24);
    haze.addColorStop(0, 'rgba(150,80,27,0)');
    haze.addColorStop(0.46, 'rgba(176,91,30,' + fade * 0.14 + ')');
    haze.addColorStop(0.78, 'rgba(238,151,58,' + fade * 0.42 + ')');
    haze.addColorStop(1, 'rgba(214,111,28,0)');
    ctx.fillStyle = haze;
    ctx.fillRect(-radius * 1.24, -radius * 1.24, radius * 2.48, radius * 2.48);

    const puffs = G.set.lowq ? 12 : 25;
    const dust = fortDustSprite(true);
    for (let i = 0; i < puffs; i++) {
      const angle = i / puffs * Math.PI * 2 + age * 0.48;
      const variation = hash(p.seed + i * 17.3);
      const distance = radius * (0.61 + variation * 0.38);
      const size = 13 + variation * 15 + age * 26;
      ctx.save();
      ctx.translate(Math.cos(angle) * distance, Math.sin(angle) * distance);
      ctx.rotate(angle + Math.PI / 2 + age * 0.7);
      ctx.globalAlpha = fade * (0.36 + variation * 0.47);
      ctx.drawImage(dust, -size, -size * 0.61, size * 2, size * 1.22);
      ctx.restore();
    }

    ctx.globalCompositeOperation = 'screen';
    for (let layer = 0; layer < 3; layer++) {
      const band = radius * (1 - layer * 0.15);
      ctx.beginPath();
      for (let i = 0; i <= 64; i++) {
        const angle = i / 64 * Math.PI * 2;
        const wave = Math.sin(angle * 7 + p.seed + age * 8) * 0.041 + Math.sin(angle * 13 - age * 10) * 0.021;
        const r = band * (1 + wave);
        ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
      }
      ctx.closePath();
      ctx.strokeStyle = ['#ffd695', '#df8e3f', '#f2b571'][layer];
      ctx.globalAlpha = fade * [0.74, 0.32, 0.2][layer];
      ctx.lineWidth = [2.2, 5.5, 3.8][layer];
      ctx.stroke();
    }
    const grains = G.set.lowq ? 28 : 76;
    for (let i = 0; i < grains; i++) {
      const angle = hash(p.seed + i * 8.17) * Math.PI * 2 + age * 0.28;
      const grain = hash(p.seed + i * 19.31);
      const distance = radius * (0.34 + grain * 0.74);
      const x = Math.cos(angle) * distance, y = Math.sin(angle) * distance;
      ctx.globalAlpha = fade * (0.25 + grain * 0.65);
      ctx.fillStyle = i % 3 ? '#ffbf64' : '#fff0c4';
      ctx.beginPath(); ctx.ellipse(x, y, 0.55 + grain * 1.85, 0.45 + grain * 0.38, angle, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (age < 0.24) glow(0, 0, 21 + age * 85, '255,215,136', (1 - age / 0.24) * 0.7);
    ctx.restore();
  }
  function fortDrawPart(p) {
    const a = clamp(p.life, 0, 1);
    if (p.k === 'assistBolt') {
      ctx.save();
      ctx.globalAlpha = a;
      ctx.globalCompositeOperation = 'screen';
      ctx.beginPath();
      for (const [index, [from, to]] of p.paths.entries()) {
        const dx = to.x - from.x, dy = to.y - from.y;
        const salt = index * 17 + Math.floor((1 - a) * 9);
        ctx.moveTo(from.x, from.y);
        for (let i = 1; i < 6; i++) {
          const wiggle = (hash(salt + i * 2.3) - 0.5) * 0.23;
          ctx.lineTo(from.x + dx * i / 6 - dy * wiggle, from.y + dy * i / 6 + dx * wiggle);
        }
        ctx.lineTo(to.x, to.y);
      }
      ctx.strokeStyle = 'rgba(255,111,44,0.48)'; ctx.lineWidth = 14; ctx.stroke();
      ctx.strokeStyle = '#ffb258'; ctx.lineWidth = 5; ctx.stroke();
      ctx.strokeStyle = '#fff5d2'; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.restore();
    } else if (p.k === 'goldPulse') {
      fortDrawGoldPulse(p, a);
    } else if (p.k === 'frostFracture') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.beginPath(); ctx.roundRect(-p.w / 2, -p.h / 2, p.w, p.h, 6); ctx.clip();
      const r = p.w * (0.2 + (1 - a) * 0.5);
      const light = ctx.createRadialGradient(p.impact, 3, 0, p.impact, 3, r);
      light.addColorStop(0, 'rgba(255,248,219,' + a * 0.95 + ')');
      light.addColorStop(0.36, 'rgba(195,237,255,' + a * 0.68 + ')');
      light.addColorStop(1, 'rgba(99,187,239,0)');
      ctx.fillStyle = light; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.globalAlpha = a;
      ctx.lineJoin = 'round';
      for (const ray of p.rays) {
        ctx.beginPath();
        const n = Math.max(2, Math.ceil(ray.p.length * (1 - a * 0.58)));
        for (let i = 0; i < n; i++) ctx.lineTo(ray.p[i][0] + p.impact * 0.5, ray.p[i][1]);
        ctx.strokeStyle = '#45749b'; ctx.lineWidth = ray.w + 1.9; ctx.stroke();
        ctx.strokeStyle = '#edfaff'; ctx.lineWidth = ray.w; ctx.stroke();
      }
      ctx.restore();
    } else if (p.k === 'frostCloud') {
      const age = 1 - a, radius = p.r * (0.65 + Math.sqrt(age) * 1.8);
      const opacity = Math.min(1, age * 18) * a ** 1.5;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.globalAlpha = opacity * 0.85;
      ctx.drawImage(fortDustSprite(), -radius, -radius * 0.68, radius * 2, radius * 1.36);
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = opacity * 0.42;
      ctx.drawImage(fortDustSprite(), -radius * 0.86, -radius * 0.79, radius * 1.55, radius * 1.05);
      ctx.restore();
    } else if (p.k === 'dust') {
      const r = p.r * (0.68 + 1.7 * (1 - a));
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.globalAlpha = Math.sqrt(a) * 0.84;
      ctx.drawImage(fortDustSprite(), -r, -r * 0.7, r * 2, r * 1.4);
      ctx.restore();
    } else if (p.k === 'powder') {
      ctx.fillStyle = 'rgba(225,246,255,' + a * 0.88 + ')';
      ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r, p.r * 0.72, 0, 0, Math.PI * 2); ctx.fill();
    } else if (p.k === 'spark') {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(p.x, p.y, p.r * (1.4 - a * 0.4), '220,245,255', a); ctx.restore();
    } else if (p.k === 'ring') {
      const k = 1 - a; ctx.strokeStyle = 'rgba(230,248,255,' + (a * 0.8).toFixed(2) + ')'; ctx.lineWidth = 3 * a + 0.5;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r * (0.3 + k * 0.9), p.r * (0.3 + k * 0.9) * 0.45, 0, 0, 6.3); ctx.stroke();
    } else if (p.k === 'mist') {
      const k = 1 - a, rr = p.r * (0.6 + k * 0.9), g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr);
      g.addColorStop(0, 'rgba(225,245,255,' + (a * 0.45).toFixed(2) + ')'); g.addColorStop(1, 'rgba(225,245,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, rr, 0, 6.3); ctx.fill();
    }
  }
  const FMOD_PICK = { dd: 'dd', multi: 'pw', drone2: 'wing', turret: 'turret', goldShot: 'goldShot', goldBoss: 'goldBoss' };      // ana oyundaki görseller: ×2 → çift hasar, silah → çoklu namlu, dron → ek dron      // ana oyundaki güçlendirme görselleri
  function fortDrawModule(k, x, y, sc, dropAge) {
    if (k.startsWith('assist') && window.COS) {
      const id = Number(k.slice(6)) || 1;
      ctx.save(); ctx.translate(x, y);
      ctx.scale(Math.max(0.55, window.PICK ? PICK.flipWidth(dropAge) : 1), 1);
      COS.drawAvatar(ctx, id, 0, 0, 13 * sc, G.t);
      ctx.restore(); return;
    }
    if (window.PICK && FMOD_PICK[k] && PICK.has(FMOD_PICK[k])) { PICK.draw(ctx, FMOD_PICK[k], x, y, sc, dropAge); return; }
    if (window.FORT && typeof FORT.drawModule === 'function') { try { FORT.drawModule(ctx, k, x, y, sc, window.PICK ? PICK.flipWidth(dropAge) : 1); return; } catch (_) { /* yedek çizim */ } }
    const r = 13 * sc;
    ctx.fillStyle = 'rgba(8,18,30,0.9)'; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.fill();
    ctx.strokeStyle = FGOLD[k]?.color || FMOD_COL[k]; ctx.lineWidth = 2; ctx.stroke();
    const lbl = { dd: '×2', crit: '!', pierce: '↑', multi: '≡', chain: '~', freeze: '*', turret: '↑', goldShot: '✦', goldBoss: '➚' }[k];
    text(lbl, x, y + 5 * sc, 14 * sc, FGOLD[k]?.color || FMOD_COL[k], 'center', 700);
  }
  function fortCoin(x, y, r) {
    if (window.FORT && typeof FORT.drawCrystalCoin === 'function') { try { FORT.drawCrystalCoin(ctx, x, y, r, G.t); return; } catch (_) { /* yedek çizim */ } }
    ctx.fillStyle = '#9fe8ff'; ctx.beginPath(); ctx.moveTo(x, y - r * 1.2); ctx.lineTo(x + r * 0.8, y); ctx.lineTo(x, y + r * 1.2); ctx.lineTo(x - r * 0.8, y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.moveTo(x, y - r * 1.2); ctx.lineTo(x + r * 0.3, y); ctx.lineTo(x, y + r * 0.3); ctx.closePath(); ctx.fill();
  }
  function fortBackdrop() {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0b2238'); g.addColorStop(0.6, '#12365a'); g.addColorStop(1, '#0a1c30');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(155,214,238,0.10)';      // akan su çizgileri
    for (let i = 0; i < 18; i++) { const x = 30 + hash(i * 3.7) * 300, y = ((hash(i * 1.9) * 700 + F.bg * (40 + hash(i) * 40)) % 700) - 30; ctx.fillRect(x, y, 1.5, 18 + hash(i * 5.1) * 26); }
    ctx.strokeStyle = 'rgba(190,230,255,0.06)'; ctx.lineWidth = 1;      // şerit çizgileri
    for (let i = 0; i <= FT.LANES.length; i++) { const x = FT.LANES[0] + (i - 0.5) * FT.LANE_WIDTH; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, FT.LINE_Y); ctx.stroke(); }
    for (let s = 0; s < 2; s++) {      // düz buz kıyıları
      const x0 = s ? W - FORT_BANK : 0, edge = s ? W - FORT_BANK : FORT_BANK;
      const bg = ctx.createLinearGradient(s ? W : 0, 0, edge, 0); bg.addColorStop(0, '#eef4fa'); bg.addColorStop(1, '#bfe9f7');
      ctx.fillStyle = bg; ctx.fillRect(x0, 0, FORT_BANK, H);
      ctx.fillStyle = 'rgba(127,184,221,0.55)';
      for (let y = -40; y < H + 40; y += 40) { const yy = y + ((F.bg * 20) % 40); ctx.beginPath(); ctx.moveTo(edge, yy); ctx.lineTo(edge + (s ? -7 : 7), yy + 14); ctx.lineTo(edge, yy + 28); ctx.closePath(); ctx.fill(); }
    }
    fortDrawBase();
    if (G.mode === 'fort' || G.mode === 'fortPause' || G.mode === 'fortOver') {
      for (let i = 0; i < F.turrets.length; i++) fortDrawTurret(F.turrets[i], fTurretLevel(i));
    }
  }

  function fortDrawBase() {
    const y = FT.LINE_Y;
    const wall = ctx.createLinearGradient(0, y, 0, H);
    wall.addColorStop(0, '#486776'); wall.addColorStop(0.2, '#203c51'); wall.addColorStop(1, '#0b1a2c');
    ctx.fillStyle = wall;
    poly([22, y + 12, 46, y + 12, 56, y + 4, 105, y + 4, 120, y,
      240, y, 255, y + 4, 304, y + 4, 314, y + 12, W - 22, y + 12, W - 22, H, 22, H]);
    ctx.fillStyle = '#0c2234';
    for (const x of [49, 260]) {
      ctx.fillRect(x, y + 15, 48, 31);
      ctx.fillStyle = '#2c4b5d';
      ctx.fillRect(x + 4, y + 17, 39, 3);
      ctx.fillStyle = '#b58550';
      ctx.fillRect(x + 10, y + 23, 11, 4);
      ctx.fillRect(x + 26, y + 23, 11, 4);
      ctx.fillStyle = '#0c2234';
    }
    ctx.strokeStyle = '#8fb7c4'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(22, y); ctx.lineTo(W - 22, y); ctx.stroke();
    ctx.fillStyle = '#375466';
    ctx.fillRect(128, y + 5, 104, 4);
    ctx.fillStyle = '#a37248';
    for (let x = 34; x < W - 25; x += 24) ctx.fillRect(x, y + 3, 5, 2);
    if (F.hpHit > 0) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(F.impactX, y, 30, '231,163,113', F.hpHit * 0.95);
      ctx.restore();
    }
  }

  function fortDrawSnow() {
    ctx.save();
    for (const flake of F.snow) {
      const remaining = 1 - flake.landed / flake.melt;
      const r = flake.r * (0.48 + 0.52 * remaining);
      ctx.globalAlpha = remaining * 0.84;
      ctx.fillStyle = '#eefaff';
      ctx.beginPath(); ctx.ellipse(flake.x, flake.y, r, r * (flake.landed ? 0.48 : 0.92), 0, 0, Math.PI * 2); ctx.fill();
      if (flake.landed) {
        ctx.globalAlpha = remaining * 0.22;
        ctx.fillStyle = '#80c9ea';
        ctx.beginPath(); ctx.ellipse(flake.x, flake.y + 1, r + 0.8, r * 0.57, 0, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }

  function fortDrawTurret(t, level) {
    if (!level) return;
    const width = 12 + level * 1.65, length = 21 + level * 2;
    const barrel = 3.6 + level * 0.52;
    const accent = ['#9cebf6', '#83d7ff', '#7ff2db', '#a4baff', '#ffd69b'][level - 1];
    const charge = clamp(1 - t.cooldown / fTurretInterval(level), 0, 1);
    ctx.save();
    ctx.translate(t.x, FTURRET.Y);
    ctx.fillStyle = 'rgba(4,12,23,0.55)';
    ctx.beginPath(); ctx.ellipse(2, 11, width + 8, 7, 0, 0, Math.PI * 2); ctx.fill();
    const mount = ctx.createLinearGradient(0, -8, 0, 16);
    mount.addColorStop(0, '#779bad'); mount.addColorStop(0.46, '#38596d'); mount.addColorStop(1, '#112638');
    ctx.fillStyle = mount;
    poly([-width - 4, 10, -width, 2, -width + 5, -5, width - 5, -5, width, 2, width + 4, 10, width + 1, 15, -width - 1, 15]);
    const meter = (width - 5) * 2;
    ctx.fillStyle = '#0c1d2b'; ctx.fillRect(-meter / 2 - 1, 8, meter + 2, 5);
    if (charge >= 0.99) glow(0, 10, 12, '157,238,250', 0.48);
    ctx.fillStyle = accent; ctx.fillRect(-meter / 2, 9, meter * charge, 3);
    ctx.fillStyle = '#eafaff'; ctx.fillRect(-meter / 2, 9, meter * charge, 0.8);
    ctx.fillStyle = '#a3b8c0';
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.arc(side * (width - 1), 8, 1.35, 0, Math.PI * 2); ctx.fill();
    }
    ctx.rotate(t.angle);
    const recoil = 7 * (t.recoil / FTURRET.RECOIL) ** 2;
    ctx.translate(0, recoil);
    const steel = ctx.createLinearGradient(-barrel - 2, 0, barrel + 2, 0);
    steel.addColorStop(0, '#193344'); steel.addColorStop(0.25, '#9eb8c5');
    steel.addColorStop(0.46, '#c3d8e1'); steel.addColorStop(0.59, '#55798e'); steel.addColorStop(1, '#1e3c50');
    ctx.fillStyle = steel;
    poly([-barrel - 2, 1, -barrel, -length + 4, barrel, -length + 4, barrel + 2, 1]);
    ctx.fillRect(-barrel - 1.6, -length, 2 * barrel + 3.2, 6);
    ctx.fillStyle = '#142b3e'; ctx.fillRect(-barrel + 0.4, -length + 1, 2 * barrel - 0.8, 2);
    ctx.fillStyle = accent; ctx.fillRect(-barrel - 1.1, -length + 5, 2 * barrel + 2.2, 1.4);
    if (level >= 3) {
      ctx.fillStyle = '#234356'; ctx.fillRect(-barrel - 1.1, -length + 9, 2 * barrel + 2.2, 4);
      ctx.fillStyle = accent; ctx.fillRect(-barrel + 0.4, -length + 10, 2 * barrel - 0.8, 1);
    }
    if (level >= 2) {
      ctx.fillStyle = '#1c374c';
      ctx.fillRect(-barrel - 2, -length + 7, 2, length - 12);
      ctx.fillRect(barrel, -length + 7, 2, length - 12);
    }
    if (level === FTURRET.MAX) {
      ctx.fillStyle = '#926437';
      poly([-barrel - 4, -length + 2, -barrel - 2, -length - 1, barrel + 2, -length - 1, barrel + 4, -length + 2, barrel + 3, -length + 6, -barrel - 3, -length + 6]);
      ctx.fillStyle = accent; ctx.fillRect(-barrel - 3, -length + 2, 2 * barrel + 6, 1.5);
      ctx.fillStyle = '#182831'; ctx.fillRect(-barrel + 1, -length, 2 * barrel - 2, 2);
    }
    if (t.recoil > 0.15) glow(0, -length - 2, 18, '184,237,255', 0.85);
    ctx.translate(0, -recoil);
    const housing = ctx.createLinearGradient(-5, -11, 5, 10);
    housing.addColorStop(0, '#95b7c7'); housing.addColorStop(0.42, '#517c94'); housing.addColorStop(1, '#203a50');
    ctx.fillStyle = housing;
    poly([-width * 0.73, 1, -width * 0.51, -10, width * 0.51, -10, width * 0.73, 1, width * 0.45, 7, -width * 0.45, 7]);
    if (level >= 3) {
      for (const side of [-1, 1]) {
        const x = side * width * 0.58;
        ctx.fillStyle = '#122e41'; ctx.fillRect(x - 3, -8, 6, 13);
        ctx.fillStyle = '#59889b'; ctx.fillRect(x - 2, -7, 4, 11);
        ctx.fillStyle = accent; ctx.fillRect(x - 1, -3, 2, 5);
      }
    }
    if (level >= 4) {
      ctx.fillStyle = '#304d6b';
      for (const side of [-1, 1]) {
        poly([side * (width - 3), -8, side * (width + 2), -3, side * width, 7, side * (width - 6), 8, side * (width - 5), -3]);
        ctx.fillStyle = side < 0 ? '#274158' : '#304d6b';
      }
    }
    ctx.fillStyle = '#182e3e'; ctx.beginPath(); ctx.arc(0, -1, 4.5 + level * 0.33, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(0, -1, 2.2 + level * 0.27, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function fortDrawShip() {
    const x = F.x, y = FT.SHIP_Y;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(x, y + 8, 34, '255,170,90', 0.18); ctx.restore();
    ctx.save(); ctx.translate(x, y); ctx.scale(1.35, 1.35);
    const fl = 7 + Math.random() * 4;
    ctx.fillStyle = '#ffb347'; poly([-3.2, 10, 3.2, 10, 0, 10 + fl]);
    ctx.fillStyle = '#fff6da'; poly([-1.6, 10, 1.6, 10, 0, 10 + fl * 0.55]);
    if (window.COS) COS.drawSled(ctx, G.sled, 0, G.t); else { ctx.fillStyle = '#f26a1b'; poly([0, -14, 9, 10, -9, 10]); }
    ctx.restore();
    const lv = Math.min(3, Math.max(1, fDroneLevel()));
    const fire = F.droneCd > fDroneInterval(fDroneLevel()) - 0.08;
    for (let i = 0; i < fDrones(); i++) {
      const [dx, dy] = fDronePos(i), side = dx < x ? -1 : 1;
      drawWingDrone(dx, dy, side * 0.10, lv, fire, side, 0.96);
    }
  }
  function fortHud() {
    const g = ctx.createLinearGradient(0, 0, 0, 74);
    g.addColorStop(0, 'rgba(3,9,16,0.85)'); g.addColorStop(1, 'rgba(3,9,16,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, 74);
    text('DALGA ' + F.curWave, 14, 31, 22, F.curWave % FT.BOSS_EVERY === 0 ? '#ffd95a' : '#ffffff', 'left', 700);
    text(F.endless ? 'SONSUZ' : Math.min(F.rowsCleared, FORT_MISSION_ROWS) + ' / ' + FORT_MISSION_ROWS + ' SIRA', W / 2, 56, 12, '#9fe8ff', 'center', 700);
    const pu = 1 + F.cryPulse * 0.8;
    fortCoin(22, 49, 5.5 * pu); text(ffmt(F.sv.crystals), 33, 54, 13, '#9fe8ff', 'left', 700);
    if (G.mode === 'fort') {
      fortDrawAuto();
      if (FORT_PILOT_PREVIEW) FORT_ASSISTS.forEach((pilot, i) => {
        button({ ...FB.assist[i], palette: UI_ICE_NAVY }, '', null, false, true);
        buttonText(FB.assist[i], pilot.label, 14, '#ffffff');
      });
    }
    iconBtn(FB.pause, function () { ctx.fillStyle = '#ffe9b8'; ctx.fillRect(-6, -7, 4, 14); ctx.fillRect(2, -7, 4, 14); }, false);
    let mx = 14;      // kalıcı kartlar: simge + kademe
    for (const k of FMOD_HUD) {
      const lv = fLv(k); if (!lv) continue;
      const cx = mx + 13, cy = 82;
      fortDrawModule(k, cx, cy, 0.75);
      text(k === 'turret' ? fTurretLevel(0) + ' / ' + fTurretLevel(1) : '×' + ffmt(lv), cx, cy + 25, 10, '#ffffff', 'center', 700);
      mx += 34;
    }
    const goldStock = fLv('goldBoss');
    if (goldStock) {
      const b = FB.goldStock;
      button({ ...b, palette: { fill: '#77521e', border: '#ffe18a' } },
        'ALTIN DELİCİ ×' + ffmt(goldStock), null, false, true);
    }
    {      // üs canı çubuğu: geminin altındaki boşlukta
      const rr = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };
      const bw = 112, bh = 5, bx = (W - bw) / 2, by = 626;
      const fr = F.hp / F.hpMax, sf = F.hpShow / F.hpMax;
      F.hpShow += (F.hp - F.hpShow) * 0.06;
      ctx.fillStyle = 'rgba(3,9,16,0.62)'; rr(bx - 7, by - 22, bw + 14, 32, 8); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.16)'; rr(bx, by, bw, bh, bh / 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,240,220,0.55)'; rr(bx, by, bw * sf, bh, bh / 2); ctx.fill();
      const col = fr > 0.5 ? '#5ee08a' : fr > 0.25 ? '#ffc04d' : '#ff5a4d';
      if (fr > 0) { ctx.fillStyle = col; rr(bx, by, bw * fr, bh, bh / 2); ctx.fill(); }
      if (F.hpHit > 0) { ctx.fillStyle = 'rgba(255,90,77,' + (F.hpHit * 0.9).toFixed(2) + ')'; rr(bx - 2, by - 2, bw + 4, bh + 4, 4); ctx.fill(); }
      text('ÜS ' + F.hp + ' / ' + F.hpMax, W / 2, by - 6, 16, '#ffffff', 'center', 800);
    }
    if (F.bannerT < 1.8) {
      const a = F.bannerT < 0.25 ? F.bannerT / 0.25 : F.bannerT > 1.3 ? (1.8 - F.bannerT) / 0.5 : 1;
      ctx.globalAlpha = clamp(a, 0, 1);
      text(F.banner, W / 2, 250, F.banner.length > 10 ? 26 : 34, F.banner.indexOf('BEKÇİ') >= 0 ? '#ffd95a' : '#ffffff', 'center', 700);
      ctx.globalAlpha = 1;
    }
  }
  function fortDrawShell(shot) {
    const radius = (3.2 + shot.turret * 0.35) * FORT_SHELL_DRAW_SCALE;
    ctx.save(); ctx.translate(shot.x, shot.y); ctx.rotate(Math.atan2(shot.vy, shot.vx) + Math.PI / 2);
    ctx.scale(radius, radius);
    const wake = ctx.createLinearGradient(0, 0.7, 0, 3.9);
    wake.addColorStop(0, 'rgba(164,235,255,0.8)');
    wake.addColorStop(0.43, 'rgba(66,163,224,0.28)');
    wake.addColorStop(1, 'rgba(66,163,224,0)');
    ctx.fillStyle = wake;
    ctx.beginPath(); ctx.moveTo(-0.9, 0.55); ctx.quadraticCurveTo(-0.65, 2.6, 0, 3.9);
    ctx.quadraticCurveTo(0.65, 2.6, 0.9, 0.55); ctx.closePath(); ctx.fill();
    const casing = ctx.createLinearGradient(-1, 0, 1, 0);
    casing.addColorStop(0, '#244059'); casing.addColorStop(0.35, '#cce8f2');
    casing.addColorStop(0.57, '#7bafc7'); casing.addColorStop(1, '#253b50');
    ctx.beginPath(); ctx.moveTo(0, -1.5); ctx.quadraticCurveTo(0.98, -1.15, 0.98, -0.46);
    ctx.lineTo(0.91, 0.76); ctx.lineTo(0.63, 1.02); ctx.lineTo(-0.63, 1.02); ctx.lineTo(-0.91, 0.76);
    ctx.lineTo(-0.98, -0.46); ctx.quadraticCurveTo(-0.98, -1.15, 0, -1.5); ctx.closePath();
    ctx.fillStyle = casing; ctx.fill();
    ctx.strokeStyle = '#14293c'; ctx.lineWidth = 0.13; ctx.stroke();
    ctx.fillStyle = shot.turret === FTURRET.MAX ? '#ffd69b' : '#8ce6f5';
    ctx.fillRect(-0.9, 0.45, 1.8, 0.2);
    ctx.restore();
  }

  function fortDrawDroneMissile(shot) {
    ctx.save();
    ctx.translate(shot.x, shot.y);
    ctx.rotate(Math.atan2(shot.vy, shot.vx) + Math.PI / 2);
    const flame = 9 + Math.sin(G.t * 55 + shot.x * 0.4) * 0.8;
    ctx.fillStyle = '#efa95e';
    poly([-1.5, 5, 1.5, 5, 0, flame]);
    ctx.fillStyle = '#355a6d';
    poly([-2.1, 1, -4.6, 6, 4.6, 6, 2.1, 1]);
    ctx.fillStyle = '#489fa9';
    poly([0, -8, 2.6, -4, 2.6, 4, 1.5, 6, -1.5, 6, -2.6, 4, -2.6, -4]);
    ctx.fillStyle = '#246577';
    poly([0, -8, 2.6, -4, 2.6, 4, 1.5, 6, 1.5, -3]);
    ctx.restore();
  }

  function fortDrawAssist(assist) {
    const { pilot, side } = assist;
    const rgb = BLAST_COLORS[pilot.id];
    if (assist.time < FORT_ASSIST_PANEL_TIME) {
      const elapsed = assist.time;
      const reveal = clamp(elapsed * 14, 0, 1);
      dim(0.42 * reveal);
      ctx.save();
      ctx.translate(W / 2 + side * 34 * (1 - reveal), 273);
      ctx.rotate(-side * 0.055);
      ctx.globalAlpha = reveal * clamp((FORT_ASSIST_PANEL_TIME - elapsed) * 15, 0, 1);
      ctx.fillStyle = '#07101c'; ctx.fillRect(-155, -95, 320, 204);
      ctx.fillStyle = '#fff1d3'; ctx.fillRect(-160, -101, 320, 203);
      const panel = ctx.createLinearGradient(-145, 90, 140, -90);
      panel.addColorStop(0, '#142848'); panel.addColorStop(1, 'rgb(' + rgb + ')');
      ctx.fillStyle = panel; ctx.fillRect(-154, -95, 308, 191);
      ctx.save(); ctx.beginPath(); ctx.rect(-154, -95, 308, 191); ctx.clip();
      ctx.fillStyle = 'rgba(7,19,39,0.36)';
      for (let row = 0; row < 14; row++) for (let col = 0; col < 24; col++) {
        ctx.beginPath(); ctx.arc(-150 + col * 13, -95 + row * 15, 2 + (col % 4) * 0.48, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = 'rgba(255,241,212,0.53)'; ctx.lineWidth = 2;
      for (let i = 0; i < 10; i++) {
        ctx.beginPath(); ctx.moveTo(-183 + i * 34, 110); ctx.lineTo(-47 + i * 34, -116); ctx.stroke();
      }
      ctx.restore();
      COS.drawAvatar(ctx, pilot.id, -79, -1, 49, G.t);
      ctx.fillStyle = '#081220'; ctx.beginPath(); ctx.roundRect(-21, -49, 165, 58, 15); ctx.fill();
      ctx.fillStyle = '#fff0aa'; ctx.beginPath(); ctx.roundRect(-18, -46, 159, 52, 13); ctx.fill();
      poly([-12, 0, -30, 18, 14, 2]);
      text('DAYAN, YETİŞTİM!', 61, -14, 17, '#222015', 'center', 800);
      ctx.fillStyle = '#081220'; ctx.fillRect(-24, 29, 163, 36);
      ctx.fillStyle = '#ffd657'; ctx.fillRect(-21, 32, 157, 30);
      text('PİLOT ' + pilot.name, 57, 53, 16, '#241804', 'center', 800);
      ctx.restore();
      return;
    }
    const progress = clamp((assist.time - FORT_ASSIST_PANEL_TIME) / FORT_ASSIST_PASS_TIME, 0, 1);
    const point = fortAssistPoint(assist, progress);
    ctx.save(); ctx.globalCompositeOperation = 'screen';
    const art = dischargeSprites(pilot.id);
    for (let i = 1; i <= 10; i++) {
      const lag = i * 0.029, p = progress - lag;
      if (p < 0) continue;
      const trail = fortAssistPoint(assist, p);
      const width = (11 - i) * 6;
      ctx.globalAlpha = (1 - i / 11) * Math.min(1, progress * 8) * 0.72;
      ctx.drawImage(art, 0, 0, 64, 64, trail.x - width, trail.y - width, width * 2, width * 2);

    }
    ctx.restore();
    ctx.save(); ctx.translate(point.x, point.y);
    ctx.rotate(Math.atan2(side * (W + 100), 302)); ctx.scale(1.7, 1.7);
    COS.drawSled(ctx, pilot.id, 0, G.t);
    ctx.restore();
  }

  function fortRender() {
    if (G.mode === 'fortIntro') { fortDrawIntro(); return; }
    ctx.save();
    if (F.shake > 0.2 && G.set.shake) ctx.translate((Math.random() - 0.5) * F.shake * 1.6, (Math.random() - 0.5) * F.shake * 1.6);
    fortBackdrop();
    const playing = G.mode === 'fort' || G.mode === 'fortPause' || G.mode === 'fortOver';
    if (playing) {
      fortDrawSnow();
      for (const mine of F.assistMines) {
        glow(mine.x, mine.y, 18, '255,82,108', 0.61);
        ctx.strokeStyle = 'rgba(255,114,144,0.31)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(mine.x, mine.y, 15 + Math.sin(G.t * 9 + mine.y) * 3, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#231c32'; ctx.beginPath(); ctx.arc(mine.x, mine.y, 6, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ff8296'; ctx.lineWidth = 1.4; ctx.stroke();
        ctx.fillStyle = '#ffd4da'; ctx.fillRect(mine.x - 1, mine.y - 1, 2, 2);
      }
      for (let i = 0; i < F.blocks.length; i++) fortDrawBlock(F.blocks[i]);
      if (F.mods.freeze > 0) { ctx.fillStyle = 'rgba(191,233,255,0.18)'; for (let i = 0; i < F.blocks.length; i++) { const bb = F.blocks[i], ww = fBW(bb), hh = fBH(bb); ctx.beginPath(); ctx.roundRect(bb.x - ww / 2, bb.y - hh / 2, ww, hh, 7); ctx.fill(); } }
      for (let i = 0; i < F.drops.length; i++) { const d = F.drops[i]; fortDrawModule(d.k, d.x, d.y, 1.2, d.t); }      // ana oyundaki güçlendirme görselleriyle iner
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';      // atışlar: ana oyundaki çizimin aynısı
      const dd = fLv('dd') > 0;
      for (let i = 0; i < F.shots.length; i++) {
        const s = F.shots[i]; if (s.homing || s.turret || s.gold || s.assistLance) continue;
        const ul = Math.hypot(s.vx, s.vy) || 1, tx = -s.vx / ul * 18, ty = -s.vy / ul * 18;
        glow(s.x, s.y, 9, dd ? '255,170,110' : '255,220,140', 0.7);
        const g = ctx.createLinearGradient(s.x, s.y, s.x + tx, s.y + ty); g.addColorStop(0, 'rgba(255,240,200,0.9)'); g.addColorStop(1, 'rgba(255,170,80,0)');
        ctx.strokeStyle = g; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x + tx, s.y + ty); ctx.stroke();
      }
      ctx.restore(); ctx.lineCap = 'butt';
      ctx.fillStyle = '#fffbe8';
      for (let i = 0; i < F.shots.length; i++) {
        const s = F.shots[i];
        if (s.assistLance) {
          ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(Math.atan2(s.vy, s.vx) + Math.PI / 2);
          glow(0, 0, 19, '131,231,255', 0.75);
          const wake = ctx.createLinearGradient(0, 6, 0, 47);
          wake.addColorStop(0, '#94eaff'); wake.addColorStop(1, 'rgba(90,178,247,0)');
          ctx.fillStyle = wake; poly([-4,7, 4,7, 0,47]);
          ctx.fillStyle = '#7edbf2'; poly([0,-17, 3,-5, 0,17, -3,-5]);
          ctx.fillStyle = '#f0fbff'; poly([0,-15, 1.3,-6, 0,10, -1.3,-6]);
          ctx.restore(); continue;
        }
        if (s.gold) {
          ctx.save(); ctx.translate(s.x, s.y);
          glow(0, 2, 17, '255,196,70', 0.72);
          ctx.fillStyle = '#f6b43e'; poly([0,-13, 5,-2, 2,10, 0,18, -2,10, -5,-2]);
          ctx.fillStyle = '#fff0b7'; poly([0,-12, 2,-2, 0,7, -2,-2]);
          ctx.restore(); continue;
        }
        if (s.turret) { fortDrawShell(s); continue; }
        if (!s.homing) { ctx.fillRect(s.x - 1.5, s.y - 5, 3, 9); continue; }
        fortDrawDroneMissile(s);
      }
    }
    if (G.mode !== 'fortOver' || F.overT < 0.6) fortDrawShip();
    for (let i = 0; i < F.parts.length; i++) {
      const p = F.parts[i];
      if (p.k) { fortDrawPart(p); continue; }
      if (window.FORT && typeof FORT.drawShatter === 'function') { try { FORT.drawShatter(ctx, p, G.t); continue; } catch (_) { /* yedek çizim */ } }
      ctx.save(); ctx.globalAlpha = p.life; ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.c; ctx.beginPath(); ctx.moveTo(0, -p.r); ctx.lineTo(p.r * 0.7, p.r * 0.6); ctx.lineTo(-p.r * 0.7, p.r * 0.6); ctx.closePath(); ctx.fill(); ctx.restore();
    }
    for (let i = 0; i < F.flyers.length; i++) { const c = F.flyers[i]; if (c.t >= 0) fortCoin(c.x, c.y, 4); }
    for (let i = 0; i < F.nums.length; i++) {
      const n = F.nums[i], life = n.mod ? 1.3 : 0.75, k = n.t / life;
      ctx.globalAlpha = clamp(1.4 - k * 1.4, 0, 1);
      const yy = n.y - k * (n.crit ? 42 : 30);
      if (n.mod) text(n.s, n.x, yy, 18, FGOLD[n.mod]?.color || FMOD_COL[n.mod], 'center', 700);
      else if (n.crit) text(n.s, n.x, yy, 21 * (k < 0.15 ? 1 + (0.15 - k) * 3 : 1), '#ffe14d', 'center', 700);
      else text(n.s, n.x, yy, n.chain ? 11 : 13, n.chain ? '#c9a3ff' : '#ffffff', 'center', 700);
    }
    ctx.globalAlpha = 1;
    if (F.flash > 0) { ctx.fillStyle = 'rgba(' + cbRgb('255,90,90') + ',' + (F.flash * 0.5) + ')'; ctx.fillRect(0, 0, W, H); }
    ctx.restore();
    drawVignette();
    if (playing) fortHud();
    if (G.mode === 'fort' && F.assist) fortDrawAssist(F.assist);
    if (G.mode === 'fortMenu') fortDrawMenu();
    else if (G.mode === 'fortShop') fortDrawShop();
    else if (G.mode === 'fortPause') {
      dim(0.62);
      text('DURAKLADI', W / 2, 186, 40, '#ffffff', 'center', 700);
      text(FORT_TITLE + ' · DALGA ' + F.curWave, W / 2, 212, 14, '#9fe8ff', 'center', 500);
      button(FB.pGo, 'DEVAM ET', null, true, true);
      button(FB.pEnd, 'TURU BİTİR', null, false, true);
      text('Bitirince ulaştığın dalganın altın ödülünü alırsın.', W / 2, FB.pEnd.y + FB.pEnd.h + 20, 12, 'rgba(190,215,240,0.8)', 'center', 500);
      drawMuteBtnFort();
    } else if (G.mode === 'fortOver') fortDrawOver();
  }
  function drawMuteBtnFort() { iconBtn(FB.mute, function () { icoSpeaker(!muted); }, false); }
  // ---- Giriş: ana açılışla aynı çizgi roman çatısı (src/intro.js · FORT_COMIC)
  const FORT_INTRO_SFX = [[0.05, 'hit'], [0.6, 'vent'], [1.4, 'lapDone'], [4.0, 'hit'], [4.6, 'shatter'], [4.65, 'bigExplode'], [5.6, 'freeze'], [8.0, 'hit'], [8.7, 'blastReady'],
    [12.0, 'hit'], [12.8, 'blast'], [13.3, 'shatter'], [13.9, 'blast'], [14.6, 'shatter'], [14.65, 'bigExplode'], [15.2, 'lapDone']];
  function fortIntroTick(dt) {
    F.introT = (F.introT || 0) + dt; F.introSi = F.introSi || 0;
    while (F.introSi < FORT_INTRO_SFX.length && FORT_INTRO_SFX[F.introSi][0] <= F.introT) {
      const ev = FORT_INTRO_SFX[F.introSi++];
      if (F.introT - ev[0] < 0.35) A.play(ev[1]);
    }
  }
  function fortIntroTap(p) {
    if (!G.gestured) { G.gestured = true; A.init && A.init(); A.resume(); return; }
    if (inBtn(p, INTRO_SKIP) || !window.FORT_COMIC) { fortIntroDone(); return; }
    const nt = FORT_COMIC.nextPanelTime(F.introT || 0);
    if (nt == null || nt >= FORT_COMIC.duration) fortIntroDone(); else F.introT = nt;
  }
  function fortDrawIntro() {
    ctx.fillStyle = '#04080f'; ctx.fillRect(0, 0, W, H);
    let done = true;
    try { if (window.FORT_COMIC) done = FORT_COMIC.draw(ctx, F.introT || 0, { W: W, H: H, FONT: FONT, text: text, COS: window.COS, sled: G.sled }); } catch (_) { done = true; }
    if (done) { fortIntroDone(); return; }
    ctx.fillStyle = 'rgba(8,18,30,0.75)'; ctx.beginPath(); ctx.roundRect(INTRO_SKIP.x, INTRO_SKIP.y, INTRO_SKIP.w, INTRO_SKIP.h, 16); ctx.fill();
    ctx.strokeStyle = 'rgba(255,233,184,0.5)'; ctx.lineWidth = 1.2; ctx.stroke();
    text('ATLA ›', INTRO_SKIP.x + INTRO_SKIP.w / 2, INTRO_SKIP.y + 21, 13, '#ffe9b8', 'center', 700);
    text(!G.gestured ? (IS_TOUCH ? 'sesi açmak için dokun' : 'sesi açmak için tıkla') : 'Sonraki panel için tıkla veya dokun', 16, H - 25, 11, 'rgba(255,233,184,0.6)', 'left', 500);
  }

  function fortDrawAuto() {
    const palette = F.auto ? UI_ICE_STEEL : UI_ICE_NAVY;
    button({ ...FB.auto, palette }, 'OTOMATİK PİLOT · ' + (F.auto ? 'AÇIK' : 'KAPALI'), null, false, true);
  }

  function fortDrawMenu() {
    dim(0.55);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(W / 2, 120, 120, '127,214,240', 0.16); ctx.restore();
    text('KRİYO-7 · İKMAL ÜSSÜ', W / 2, 74, 13, '#9fe8ff', 'center', 700);
    text('BUZ ÜSSÜ', W / 2, 128, 49, '#ffffff', 'center', 700);
    text('SAVUNMASI', W / 2, 180, 46, '#7fd6f0', 'center', 700);
    ctx.fillStyle = 'rgba(8,18,30,0.85)'; ctx.beginPath(); ctx.roundRect(24, 204, 312, 96, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(127,214,240,0.45)'; ctx.lineWidth = 1.2; ctx.stroke();
    text('EN İYİ DALGA', 96, 232, 12, 'rgba(190,215,240,0.85)', 'center', 500);
    text(String(F.sv.best || '—'), 96, 270, 32, '#ffffff', 'center', 700);
    text('KRİSTAL', 264, 232, 12, 'rgba(190,215,240,0.85)', 'center', 500);
    ctx.font = '700 ' + (26 * txtScale()) + 'px ' + FONT; const cw = ctx.measureText(ffmt(F.sv.crystals)).width;
    fortCoin(264 - cw / 2 - 12, 261, 7); text(ffmt(F.sv.crystals), 264 + 6, 270, 26, '#9fe8ff', 'center', 700);
    ctx.strokeStyle = 'rgba(190,215,240,0.2)'; ctx.beginPath(); ctx.moveTo(180, 220); ctx.lineTo(180, 286); ctx.stroke();
    const lines = ['Yakıt üsse ulaştı. Şimdi ikmal hattını koru.', 'Gemi ateş ederken onu sağa sola kaydır.', 'Buz bloklarını üs hattına ulaşmadan kır.', 'Düşen kartları gemin veya dronların toplayabilir.'];
    for (let i = 0; i < lines.length; i++) text(lines[i], W / 2, 330 + i * 19, 13, 'rgba(225,238,250,0.9)', 'center', 500);
    text('33 sırayı savun, yeni başlangıç aç.',
      W / 2, 398, 11.5, '#9fe8ff', 'center', 500);
    text('Ödül: bu turda geçilen dalga × ' + FT.GOLD_PER_WAVE + ' altın (en çok ' + FT.GOLD_CAP + ')', W / 2, 412, 11.5, '#ffd95a', 'center', 500);
    const sw = fStartAt(F.sv);
    button(FB.mStart, 'BAŞLA', 'DALGA ' + sw + ' · 33 SIRA', true, true);
    button({ ...FB.mShop, palette: UI_ICE_NAVY }, FORT_UPGRADES, null, false, true);
    button(FB.mBack, 'GERİ', null, false, true);
    iconBtn(BTN.mute, function () { icoSpeaker(!muted); }, false);
  }
  function fortDrawShop() {
    dim(0.86);
    text(FORT_UPGRADES, W / 2, 54, 28, '#ffffff', 'center', 700);
    text('Kalıcı üs yükseltmeleri', W / 2, 74, 12, '#b7cde1', 'center', 500);
    coinIcon(46, 91, 5.5, 1); text(ffmt(G.coins) + ' altın', 57, 96, 14, '#ffd95a', 'left', 700);
    fortCoin(190, 91, 5.5 * (1 + F.cryPulse)); text(ffmt(F.sv.crystals) + ' kristal', 201, 96, 14, '#9fe8ff', 'left', 700);
    const L = F.sv.levels;
    for (let i = 0; i < FUP.length; i++) {
      const u = FUP[i], l = L[u.k], r = fShopRow(i), cost = fCost(u, l), gold = fortGoldPrice(cost), sh = F.deny > 0 && F.deny2 === i ? Math.sin(F.deny * 60) * 3 : 0;
      const x = r.x + sh;
      ctx.fillStyle = 'rgba(8,18,30,0.88)'; ctx.beginPath(); ctx.roundRect(x, r.y, r.w, r.h, 12); ctx.fill();
      ctx.strokeStyle = (G.coins >= gold || F.sv.crystals >= cost) ? 'rgba(127,214,240,0.8)' : 'rgba(190,215,240,0.25)'; ctx.lineWidth = 1.3; ctx.stroke();
      text(u.n, x + 14, r.y + 21, 16, '#ffffff', 'left', 700);
      ctx.font = '700 ' + (16 * txtScale()) + 'px ' + FONT; const nw = ctx.measureText(u.n).width;
      text('SV ' + l, x + 22 + nw, r.y + 21, 12, '#ffd95a', 'left', 700);
      text(u.d, x + 14, r.y + 39, 11.5, 'rgba(190,215,240,0.8)', 'left', 500);
      let eff;
      if (u.k === 'dmg') eff = 'hasar ' + fWhole(fDmgAt(l)) + ' → ' + fWhole(fDmgAt(l + 1));
      else if (u.k === 'rate') eff = fRateDisplay(l) + ' → ' + fRateDisplay(l + 1) + ' atış / 10 sn';
      else if (u.k === 'crit') eff = '%' + Math.round(fCritAt(l) * 100) + ' → %' + Math.round(fCritAt(l + 1) * 100);
      else if (u.k === 'drone') eff = 'dron hasarı %' + Math.round(fDroneDamage(l) * 100) + ' → %' + Math.round(fDroneDamage(l + 1) * 100);
      else eff = fBaseHpAt(l) + ' can' + ' → ' + fBaseHpAt(l + 1);
      text(eff, x + 14, r.y + 57, 13, '#7dffb0', 'left', 700);
      {
        for (const withGold of [false, true]) {
          const b = fPayButton(r, withGold);
          b.x += sh;
          const canPay = withGold ? G.coins >= gold : F.sv.crystals >= cost;
          const color = withGold ? '#ffd95a' : '#9fe8ff';
          const price = withGold ? gold : cost;
          ctx.fillStyle = canPay ? (withGold ? '#503b20' : '#1b5675') : '#283243';
          ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 7); ctx.fill();
          ctx.strokeStyle = canPay ? color : '#526176'; ctx.lineWidth = 1; ctx.stroke();
          buttonText(b, ffmt(price) + (withGold ? ' ALTIN' : ' KRİSTAL'), 12, canPay ? color : '#aebdcd');
        }
      }
    }
    button(FB.sBack, 'GERİ', null, false, true);
  }
  function fortDrawOver() {
    dim(Math.min(0.7, F.overT * 1.2));
    text(F.missionWon ? 'ÜS SAVUNULDU' : 'ÜS DÜŞTÜ', W / 2, 160, 40, '#ffffff', 'center', 700);
    text(FORT_TITLE, W / 2, 186, 14, '#9fe8ff', 'center', 500);
    text('ULAŞILAN DALGA', W / 2, 226, 12, 'rgba(190,215,240,0.85)', 'center', 500);
    text(String(F.reached), W / 2, 274, 50, '#ffffff', 'center', 700);
    text(F.newBest ? 'YENİ REKOR!' : 'EN İYİ DALGA  ' + F.sv.best, W / 2, 302, 15, F.newBest ? '#7dffb0' : '#ffcf8a', 'center', 700);
    coinIcon(W / 2 - 70, 335, 5.5, 1); text('+' + F.gold + ' altın  ·  toplam ' + G.coins, W / 2 - 60, 340, 14, '#ffd95a', 'left', 700);
    fortCoin(W / 2 - 70, 361, 5.5); text('+' + ffmt(F.runCry) + ' kristal  ·  ' + F.kills + ' blok', W / 2 - 60, 366, 14, '#9fe8ff', 'left', 700);
    if (F.overT <= 0.8) return;
    button(FB.oAgain, F.missionWon ? 'SONSUZA DEVAM' : 'TEKRAR', null, true, true);
    button(FB.oShop, FORT_UPGRADES, null, false, true);
    button(FB.oMenu, 'MENÜ', null, false, true);
  }
