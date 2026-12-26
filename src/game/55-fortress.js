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
    HP0: 3.5, HP_GROW: 1.09, BOSS_EVERY: 10, BOSS_HP: 11, FINALE_HP: 14, GOLD_SHOT_P: 0.05, GOLD_BOSS_P: 0.02, BASE_HP: 115, HIT: 7, BOSS_HIT: 35,
    FIRE0: 4, SHOT_V: 640, GOLD_PER_WAVE: 6, GOLD_CAP: 300
  };
  const FORT_PLAY_SPEED = 0.5625;
  const FORT_BANK = 22;
  const FORT_WALL_RESTITUTION = 0.72;
  const FORT_SHELL_DRAW_SCALE = 1.5;
  const FORT_DRONE_FLIGHT = { speed: 380, turnRate: 4.5, lifetime: 6 };
  const fortShellRadius = (level) => (3.2 + level * 0.35) * FORT_SHELL_DRAW_SCALE;
  const FTURRET = { MAX: 5, INTERVAL: 3, INTERVAL_STEP: 0.5, SPEED: 490, RECOIL: 0.22, Y: FT.LINE_Y - 1, MOUNTS: [73, W - 73] };
  const FMOD_KEYS = ['dd', 'multi', 'drone2'];      // yalnız hasarı etkileyen güçlendirmeler düşer
  const FGOLD = { goldShot: { name: 'ALTIN DALGA', color: '#ffda56' }, goldBoss: { name: 'ALTIN MERMİ', color: '#fff0a1' } };
  const FORT_ASSIST_PANEL_TIME = 0.95;
  const FORT_ASSISTS = [7, 2, 1];
  const FORT_DROP_EVERY = 5;
  const FORT_ASSIST_DROP = 0.04;
  const FORT_ASSIST_ZONE = FT.LINE_Y * 0.75;
  const FORT_ASSIST_MINE_RADIUS = 61;
  const FORT_ASSIST_PASS_TIME = 1.15;
  const FORT_MISSION_WAVES = 50;
  // Bekçi blok saldırısı: blok yerinden oynamaz, yalnız sarkıt düşer (süreler gerçek saniye)
  const FORT_ICICLE = { FIRST: 2.5, EVERY: 4.8, MIN: 2.5, WARN: 0.8, SPEED: 150, MAX: 2, HP: 0.3, HIT: 0.8, CRY: 2 };
  // BUZ NEFESİ: oyuncunun bastığı yetenek · bloklar donar ve çatlar
  const FORT_BREATH = { COOLDOWN: 30, START: 15, FREEZE: 3.5, DAMAGE: 0.25, BOSS: 0.06 };
  const FORT_BREATH_TIP = ['BUZ NEFESİ HAZIR', 'Sol alttaki düğmeye bas; buzlar donar ve çatlar.'];
  const FORT_MISSION_ROWS = FORT_MISSION_WAVES * FT.ROWS;
  // Pilot tarzları: seçili pilot Buz Üssü'nde oynayışı değiştirir (anahtar = COS.AVATARS id)
  const FORT_STYLE = {
    0: { n: 'MIKNATIS', d: 'Kartları daha uzaktan toplar' },
    1: { n: 'ODAK', d: 'Aynı buza art arda isabet: her vuruş +%6 hasar (en çok +%60)' },
    2: { n: 'SİPER', d: 'Üsse çarpan buz %25 az hasar verir · her dalgada +%3 onarım' },
    3: { n: 'NİŞANCI', d: 'Kritik vuruş şansı +%8' },
    4: { n: 'LOJİSTİK', d: 'İkmal 4 sıra erken gelir · onarım %35 yerine %50' },
    5: { n: 'MADENCİ', d: 'Kırılan buzlardan %25 fazla kristal' },
    6: { n: 'MÜHENDİS', d: 'Üs taretleri %25 hızlı dolar' },
    7: { n: 'DEV AVCISI', d: 'Gemi atışları bekçi bloklara %40 fazla hasar verir' },
    8: { n: 'KALE', d: 'Üs canı +%20 · dronlar %25 sık ateş eder' }
  };
  const polarStyles = { 9: 1, 10: 2, 11: 0 };
  const fStyle = () => polarStyles[G.av] ?? (FORT_STYLE[G.av] ? G.av : -1);
  // Günün görevi: tarihe göre seçilir, günde bir kez kristal verir (bg_fort_daily = tamamlanan gün)
  const FORT_DAILY = [
    { n: 40, d: (n) => 'Tek turda ' + n + ' sıra temizle', v: () => F.rowsCleared },
    { n: 20, d: (n) => 'Üs hasar almadan ' + n + ' sıra savun', v: () => F.rowsCleared - (F.lastHitRow || 0) },
    { n: 120, d: (n) => 'Tek turda ' + n + ' buz kır', v: () => F.kills },
    { n: 8, d: (n) => 'Patlayan buzla ' + n + ' buz kır', v: () => F.chainKills || 0 },
    { n: 2, d: (n) => 'Tek turda ' + n + ' bekçi blok kır', v: () => F.bossKills || 0 }
  ];
  const fDaily = () => { const k = dailyKey(); let h = 0; for (let i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) >>> 0; return FORT_DAILY[h % FORT_DAILY.length]; };
  const fDailyDone = () => store('bg_fort_daily') === dailyKey();
  const fDailyReward = () => Math.ceil(fCryAt(Math.max(5, F.sv.best || 0)) * 40);
  function fortDailyTick() {
    if (G.mode !== 'fort' || fDailyDone()) return;
    const q = fDaily(); if (q.v() < q.n) return;
    const c = fDailyReward(); store('bg_fort_daily', dailyKey());
    F.sv.crystals += c; F.runCry += c; F.cryPulse = 0.6; saveFort();
    F.banner = 'GÜNÜN GÖREVİ TAMAM · +' + ffmt(c) + ' KRİSTAL'; F.bannerT = 0; A.play('extraLife');
  }
  const fSupplyEvery = () => FORT_SUPPLY.EVERY - (fStyle() === 4 ? 4 : 0);      // Pusula: ikmal erken gelir
  const fRepair = () => fStyle() === 4 ? 0.5 : FORT_SUPPLY.REPAIR;
  // İkmal: her 11 sırada bir oyun durur, oyuncu onarım ile hızlı atış arasında seçer (sonsuz modda da sürer).
  const FORT_SUPPLY = { EVERY: 16, REPAIR: 0.35, RUSH: 1.3, WAIT: 12, SHIELD: 3, CRY: 20 };      // SHIELD: can tamken onarım yerine · CRY: kristal ikmali (dalga kristali ×20)
  const fEndlessRows = () => F.endless ? Math.max(0, F.rowsCleared - F.endlessFrom) : 0;      // Sonsuza Devam'dan sonra temizlenen ek sıra
  const fEndlessDepth = () => F.endless ? Math.max(0, Math.floor((F.rowsSpawned - F.endlessFrom) / FT.ROWS)) : 0;      // sonsuzda geçen dalga
  const FORT_CARD_CAP = { dd: 4, multi: 2, drone2: 3, turret: FTURRET.MAX * 2 };
  const FMOD_HUD = [...FMOD_KEYS, 'turret'];
  const FMOD_FALLBACK = { turret: ['NÖBET TARETİ'], dd: ['AĞIR MERMİ', 'her kart kalıcı hasar ekler'], crit: ['KRİTİK YAĞMURU', '10 sn +%25 şans, ×5'], pierce: ['DELİCİ', '10 sn mermi bir bloğu deler'],
    multi: ['ÜÇLÜ NAMLU', 'ilk kart çift, ikinci kart üçlü atış açar'], drone2: ['KANAT DRONU', 'ilk kart sol, ikinci kart sağ dronu açar'], chain: ['ZİNCİR', '10 sn %30 sıçrama'], freeze: ['DONDURMA', '5 sn bloklar durur'] };
  const FMOD_COL = { turret: '#8de4ef', drone2: '#7dffb0', dd: '#ff9a4d', crit: '#ffe14d', pierce: '#7fe6ff', multi: '#7dffb0', chain: '#c48bff', freeze: '#bfe9ff' };
  const fmodName = (k) => FGOLD[k]?.name || FMOD_FALLBACK[k][0];
  const fLv = (k) => F.mods[k] || 0;
  const fTurretInterval = (level) => FTURRET.INTERVAL - (level - 1) * FTURRET.INTERVAL_STEP;
  const fTurretLevel = (index) => clamp(fLv('turret') - index * FTURRET.MAX, 0, FTURRET.MAX);
  const fDroneLevel = () => F.sv.levels.drone + fLv('drone2');
  const fDroneInterval = (level) => Math.max(3, 6 - 0.5 * (Math.max(1, level) - 1));
  const fDrones = () => Math.min(2, fLv('drone2'));
  const fortCardAvailable = (key) => !FORT_CARD_CAP[key] || fLv(key) < FORT_CARD_CAP[key];
  const fDroneDamage = (level) => level > 0 ? 0.5 + 0.18 * (level - 1) : 0;
  const fWallStrength = () => 1 + 0.11 * FMOD_KEYS.reduce((total, key) => total + fLv(key), fLv('turret'));
  function fortDrop() {
    if (F.nextDrop == null) F.nextDrop = F.rowsSpawned + FORT_DROP_EVERY;      // kart aralığı: 4–7 sıra arası rastgele
    if (F.rowsSpawned < F.nextDrop) return null;
    F.nextDrop = F.rowsSpawned + 4 + Math.floor(Math.random() * 4);
    const roll = Math.random();
    if (roll < FT.GOLD_BOSS_P) return 'goldBoss';
    if (roll < FT.GOLD_BOSS_P + FT.GOLD_SHOT_P) return 'goldShot';
    if (roll < FT.GOLD_BOSS_P + FT.GOLD_SHOT_P + FORT_ASSIST_DROP && window.COS) {
      const candidates = FORT_ASSISTS.filter(id => id !== G.av);
      return 'assist' + candidates[Math.floor(Math.random() * candidates.length)];
    }
    const available = [...FMOD_KEYS, 'turret'].filter(fortCardAvailable);
    return available.length ? available[Math.floor(Math.random() * available.length)] : 'goldShot';
  }
  // Kalıcı geliştirmelerde fiyat seviye arttıkça kademeli yükselir.
  const FUP = [
    { k: 'dmg', n: 'ATEŞ GÜCÜ', d: 'seviye başına silah hasarı', c0: 20 },
    { k: 'rate', n: 'SERİ ATIŞ', d: 'seviye başına daha sık atış', c0: 25 },
    { k: 'crit', n: 'KRİTİK VURUŞ', d: 'artan kritik şansı · kritik ×3', c0: 30 },
    { k: 'drone', n: 'DRON ZIRHI', d: 'açılan dronlara hasar ve atış sıklığı', c0: 150 },
    { k: 'hp', n: 'ÜS ZIRHI', d: 'her seviye +15 üs canı', c0: 40 }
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
  const fortRowOffset = (wave) => (wave - 1) * FT.ROWS;
  const fortSectionEnd = (offset) => (Math.floor(offset / FORT_MISSION_ROWS) + 1) * FORT_MISSION_ROWS;
  function fCost(upgrade, level) {
    const growth = 1 + 0.45 * level + 0.16 * level ** 2 + 0.004 * level ** 3;
    return 2 * Math.ceil(upgrade.c0 * growth / 2);
  }
  const fBW = (b) => b.boss ? 280 : b.kind === 'shard' ? 32 : FT.LANE_WIDTH, fBH = (b) => b.boss ? 42 : b.kind === 'shard' ? 24 : 32;      // shard: bölünen buzun yarısı      // bloklar şerit genişliğinde: sıra boydan boya duvar
  function fOpeningHp(levels, startWave) {
    const baseline = FT.HP0 * 1.045 ** (startWave - 1);
    const damageFloor = 3.5 * fDmgAt(levels.dmg) * Math.sqrt(fRateAt(levels.rate) / FT.FIRE0) / (1 + 0.008 * levels.dmg);
    return Math.max(baseline, damageFloor);
  }
  const fHpAt = (w) => F.openingHp * FT.HP_GROW ** Math.min(8, w - F.startWave) * 1.07 ** Math.max(0, w - F.startWave - 8) * fWallStrength();
  const fCryAt = (w) => Math.ceil(1 + 0.24 * (w - 1) + 0.46 * Math.sqrt(w - 1));
  const fSpeedAt = (w) => Math.min(96, 40 + 1.4 * w);      // hızlı akış

  function loadFort() {
    const d = { crystals: 0, levels: { dmg: 0, rate: 0, crit: 0, drone: 0, hp: 0 }, best: 0, cleared: 0, startFloor: 1, missionStart: 1, missionRow: 0, endlessBest: 0 };
    try {
      const o = JSON.parse(store('bg_fort') || 'null');
      if (o && typeof o === 'object') {
        d.crystals = Math.max(0, Math.floor(+o.crystals || 0)); d.best = Math.max(0, Math.floor(+o.best || 0));
        d.cleared = Math.max(0, Math.floor(+(o.cleared ?? d.best - 1) || 0));
        const legacyLevel = clamp(Math.floor(+o.levels?.start || 0), 0, 10);
        d.startFloor = Math.max(1 + legacyLevel * 5, clamp(Math.floor(+o.startFloor || 1), 1, 51));
        d.missionStart = Math.max(1, Math.floor(+o.missionStart || 1));
        d.missionRow = Math.max(0, Math.floor(+o.missionRow || 0));
        d.endlessBest = Math.max(0, Math.floor(+o.endlessBest || 0));      // sonsuz mod rekoru (ek sıra)
        if (o.levels) for (const k in d.levels) d.levels[k] = Math.max(0, Math.floor(+o.levels[k] || 0));
      }
    } catch (_) { /* bozuk kayıt: sıfırdan */ }
    return d;
  }
  const F = {
    rowsSpawned: 0, nextMissionRow: FORT_MISSION_ROWS, missionBaseRow: 0, startRowOffset: 0, guardianBreach: false, rowsCleared: 0, missionWon: false, endless: false, missionBonus: 0,
    sv: loadFort(), blocks: [], shots: [], nums: [], parts: [], snow: [], drops: [], flyers: [], mods: {},
    wave: 1, rowInWave: 0, curWave: 1, lastRowY: 0, gap: 0, hp: FT.BASE_HP, hpMax: FT.BASE_HP, hpShow: FT.BASE_HP, hpHit: 0, impactX: W / 2, x: W / 2, tx: null, vx: 0, fireCd: 0, droneCd: 0,
    turrets: FTURRET.MOUNTS.map(x => ({ x, angle: 0, cooldown: 0, recoil: 0 })),
    auto: store('bg_fort_auto') === '1', autoX: W / 2, autoCd: 0,
    runCry: 0, reached: 0, startWave: 1, openingHp: FT.HP0, overT: 0, gold: 0, newBest: false, flash: 0, shake: 0, id: 0,
    bannerT: 9, banner: '', bg: 0, ni: 0, pi: 0, saveT: 0, drag: null, shopFrom: 'fortMenu', rowId: 0, lostRow: -1, deny: 0, deny2: -1, cryPulse: 0, kills: 0,
    icicles: [], breathCd: FORT_BREATH.START, breathT: 0, breathFlash: 0, breathDeny: 0, breathTipT: null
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
  function openFort() { if (unlGate('weekly')) return; G.mode = store('bg_fort_intro') === '1' ? 'fortMenu' : 'fortIntro'; F.introT = 0; F.introSi = 0; G.help = false; F.drag = null; A.play('click'); }
  const FORT_TIPS = [
    ['GEMİYİ SAĞA SOLA SÜRÜKLE', IS_TOUCH ? 'Parmağını kaydır; ateş kendiliğinden açılır.' : 'Fareyle sürükle ya da ok tuşlarını kullan; ateş otomatik.'],
    ['DÜŞEN KARTLARI TOPLA', 'Kırdığın buzlardan kart düşer; üstüne git, gücün artar.'],
    ['ÜSSÜ KORU', 'Buzlar aşağı inerse üs canı azalır. Can biterse tur sona erer.']
  ];
  function fortStart() {
    F.tipT = store('bg_fort_tips') === '1' || F.sv.best > 0 || F.sv.cleared > 0 ? null : 0;      // daha önce oynayanlara gösterme
    const L = F.sv.levels;
    F.mods = {};
    F.assist = null; F.assistQueue = []; F.assistMines = [];
    F.rowsSpawned = 0; F.missionBaseRow = F.rowId; F.rowsCleared = 0; F.missionWon = false; F.endless = false; F.missionBonus = 0;
    F.endlessFrom = 0; F.supply = null; F.nextSupply = fSupplyEvery(); F.rush = false; F.focusId = 0; F.focus = 0; F.shield = 0; F.bonusN = 0; F.lastHitRow = 0; F.bossKills = 0; F.chainKills = 0; F.stylePulse = 0;
    for (const t of F.turrets) { t.angle = 0; t.cooldown = FTURRET.INTERVAL; t.recoil = 0; }
    F.autoX = W / 2; F.autoCd = 0;
    F.blocks.length = 0; F.shots.length = 0; F.nums.length = 0; F.parts.length = 0; F.snow.length = 0; F.drops.length = 0; F.flyers.length = 0; F.nextDrop = null;
    F.icicles.length = 0; F.breathCd = FORT_BREATH.START; F.breathT = 0; F.breathFlash = 0; F.breathDeny = 0; F.breathTipT = null;
    const offset = Math.max(fortRowOffset(fStartAt(F.sv)), F.sv.missionRow);
    F.startRowOffset = offset; F.guardianBreach = false;
    F.startWave = 1 + Math.floor(offset / FT.ROWS);
    F.wave = F.curWave = F.startWave; F.rowInWave = offset % FT.ROWS; F.lastRowY = FT.TOP_Y; F.gap = 0;
    F.nextMissionRow = fortSectionEnd(offset) - offset;
    F.openingHp = fOpeningHp(L, F.startWave);
    F.hpMax = Math.ceil(fBaseHpAt(L.hp) * (fStyle() === 8 ? 1.2 : 1)); F.hp = F.hpShow = F.hpMax;      // Çelik: +%20 üs canı
    F.hpHit = 0; F.x = W / 2; F.tx = null; F.vx = 0; F.fireCd = 0.3; F.droneCd = fDroneInterval(fDroneLevel()); F.runCry = 0; F.reached = 0; F.kills = 0;
    F.overT = 0; F.gold = 0; F.newBest = false; F.flash = 0; F.shake = 0; F.drag = null; F.bannerT = 9;
    G.mode = 'fort'; G.help = false; G.slowT = G.ghostT = G.flash = G.edge = G.fxFlash = 0;
    A.resume(); A.play('start'); A.startMusic(); A.setIntensity(0.5); A.setBossMode(false);
    fortRow(FT.TOP_Y + FT.ROW_GAP);
    fortRow();
  }
  function fortContinue() {
    if (!F.missionWon || G.mode !== 'fortOver') return;
    if (!F.endless) {
      F.endlessFrom = F.rowsSpawned;
      F.nextSupply = F.rowsSpawned + fSupplyEvery();
      F.bonusN = 0;
    }
    F.endless = true; F.missionWon = false; F.supply = null; G.mode = 'fort';
    F.icicles.length = 0; F.breathT = 0; F.breathFlash = 0;
    F.nextMissionRow += FORT_MISSION_ROWS;
    F.banner = 'HEDEF · ' + ((F.startRowOffset + F.nextMissionRow) / FT.ROWS) + '. DALGA'; F.bannerT = 0;
    A.resume(); A.startMusic();
  }
  function fortSupplyPick(choice) {      // 0: üssü onar (can tamsa kalkan) · 1: hızlı atış (sonraki ikmale kadar) · 2: kristal
    if (!F.supply) return;
    if (choice === 0 && F.supply.full) { F.shield += FORT_SUPPLY.SHIELD; F.rush = false; F.banner = 'ÜS KALKANI'; }
    else if (choice === 0) { F.hp = Math.min(F.hpMax, F.hp + Math.ceil(F.hpMax * fRepair())); F.rush = false; F.banner = 'ÜS ONARILDI'; }
    else if (choice === 2) { const c = F.supply.cry; F.sv.crystals += c; F.runCry += c; F.cryPulse = 0.6; F.banner = '+' + ffmt(c) + ' KRİSTAL'; }
    else { F.rush = true; F.banner = 'HIZLI ATIŞ'; }
    F.supply = null; F.bannerT = 0; F.drag = null; A.play('buy');
  }
  function fortEnd(victory = false) {
    if (G.mode !== 'fort' && G.mode !== 'fortPause') return;
    F.supply = null;
    G.mode = 'fortOver'; F.overT = 0; F.drag = null;
    F.icicles.length = 0; F.breathT = 0; F.breathFlash = 0; F.breathTipT = null;
    F.missionWon = victory;
    if (victory) {
      F.missionBonus = 100;
      F.sv.missionRow = Math.max(F.sv.missionRow, F.startRowOffset + F.nextMissionRow);
    }
    const earned = Math.min(FT.GOLD_CAP, Math.max(0, F.reached - F.startWave + 1) * FT.GOLD_PER_WAVE) + F.missionBonus;
    const payout = Math.max(0, earned - F.gold);
    F.gold = earned;
    if (payout) { G.coins += payout; store('bg_coins', String(G.coins)); }
    F.newBest = F.reached > F.sv.best;
    if (F.newBest) F.sv.best = F.reached;
    F.endlessRows = fEndlessRows(); F.endlessNew = F.endless && F.endlessRows > F.sv.endlessBest;      // yalnızca aşılınca kutlanır
    if (F.endlessNew) F.sv.endlessBest = F.endlessRows;
    saveFort();
    A.setBossMode(false); A.stopMusic(); A.resume(); A.play(F.endlessNew ? 'extraLife' : 'lapDone');
  }
  function fortToTitle() { G.mode = 'title'; F.drag = null; F.icicles.length = 0; F.breathT = 0; F.breathFlash = 0; F.breathTipT = null; A.setBossMode(false); A.stopMusic(); A.resume(); A.play('click'); saveFort(); giftCheck(); }
  function fortPauseToggle() {
    if (G.mode === 'fort') { G.mode = 'fortPause'; A.pause(); }
    else if (G.mode === 'fortPause') { G.mode = 'fort'; A.resume(); }
  }
  function fortOpenShop(from) { F.shopFrom = from || 'fortMenu'; G.mode = 'fortShop'; F.deny2 = -1; A.play('click'); }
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
    const finale = F.rowsSpawned === F.nextMissionRow;
    const boss = finale || (w % FT.BOSS_EVERY === 0 && w % FORT_MISSION_WAVES !== 0 && F.rowInWave === 0);
    if (F.rowInWave === 0 && w > F.startWave && fStyle() === 2 && F.hp > 0) F.hp = Math.min(F.hpMax, F.hp + Math.ceil(F.hpMax * 0.03)), F.stylePulse = 1;      // Ayaz: dalga başı onarım
    if (F.rowInWave === 0) { F.curWave = w; F.banner = boss ? 'DALGA ' + w + ' · BEKÇİ BLOK' : 'DALGA ' + w; F.bannerT = 0; if (boss) A.setBossMode(true); A.setIntensity(clamp(0.45 + 0.04 * (w % 10), 0, 1)); }
    if (finale && F.rowInWave !== 0) { F.banner = 'DALGA ' + w + ' · BÖLÜM SONU BEKÇİSİ'; F.bannerT = 0; A.setBossMode(true); }
    const rid = F.rowId + 1;
    const rowCard = fortDrop();
    if (boss) {
      const hp = Math.ceil(fHpAt(w) * (finale ? FT.FINALE_HP : FT.BOSS_HP) * rand(0.9, 1.1));
      F.blocks.push({ id: ++F.id, x: W / 2, y: y, r: FT.BOSS_R, h: hp, hp: hp, maxHp: hp, tier: Math.min(9, Math.floor((w - 1) / 5)), deep: fEndlessDepth(), flash: 0, mod: rowCard, motion: Math.floor(w / 10) % 2 ? 'sway' : 'surge', motionT: 0, boss: true, wave: w, seed: F.id, row: ++F.rowId, cr: fortCracks(280, 42, F.id, true), cs: 0 });
      F.lastRowY = y; F.gap = FT.ROW_GAP + 50;
    } else {
      const NL = FT.LANES.length, lanes = FT.LANES.map((_, i) => i);
      for (let i = NL - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = lanes[i]; lanes[i] = lanes[j]; lanes[j] = t; }
      const variant = w > F.startWave && F.rowInWave % 2
        ? (F.rowInWave === 1 ? 'fragile' : 'armored')
        : w > F.startWave + 1 && F.rowInWave === 2 ? (w % 2 ? 'volatile' : 'split') : null;      // 3. sıra: patlayan ya da bölünen buz
      const patterned = (F.rowsSpawned > 10 || w >= 30) && F.rowInWave % 2 === 1;
      const deep = fEndlessDepth();
      const full = deep > 0 && F.rowInWave === 2;      // sonsuz: her dalgada bir sıra boşluksuz zırhlı duvar
      const lateSweep = w >= 20 && w % 5 === 0;
      if (patterned && !full) {
        const gapLane = lateSweep ? (w / 5 + (F.rowInWave === 1 ? 0 : 2)) % NL : (w + F.rowInWave) % NL;
        lanes.splice(lanes.indexOf(gapLane), 1);
      }
      const n = lanes.length, armorN = full ? Math.min(NL, 1 + Math.floor(deep / 3)) : 0;
      for (let q = 0; q < n; q++) {
        const baseKind = full ? (q < armorN ? 'armored' : null) : q === 0 ? variant : patterned && q === 1 ? (variant === 'armored' ? 'fragile' : 'armored') : F.rowInWave === 2 && q === 1 && w >= F.startWave + 4 ? variant : null;
        const kind = lateSweep && !full && q === 0 && F.rowInWave === 0 ? 'volatile'
          : lateSweep && !full && q === 0 && F.rowInWave === 3 ? 'split' : baseKind;
        const hpScale = kind === 'fragile' ? 0.62 : kind === 'armored' ? 1.2 : kind === 'volatile' ? 0.85 : 1;
        const hp = Math.max(1, Math.ceil(fHpAt(w) * rand(0.9, 1.1) * hpScale));
        const weakOffset = kind === 'armored' ? (lanes[q] % 2 ? -18 : 18) : 0;
        const mod = q === 0 ? rowCard : null;
        F.blocks.push({ deep, id: ++F.id, x: FT.LANES[lanes[q]], y: y, r: FT.R, h: hp, hp: hp, maxHp: hp, tier: Math.min(9, Math.floor((w - 1) / 5)), flash: 0, mod: mod, kind, weakOffset, boss: false, wave: w, seed: F.id, row: rid, cr: fortCracks(FT.LANE_WIDTH, 32, F.id, false), cs: 0 });
      }
      F.lastRowY = y; F.gap = FT.ROW_GAP * Math.max(0.6, 1 - 0.04 * deep); F.rowId = rid;      // sonsuzda sıralar sıklaşır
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
  function fortHit(b, base, sx, shipShot) {
    const m = F.mods;
    let d = fortDirectDamage(b, base, sx);
    if (shipShot && fStyle() === 1) {      // Roket: aynı hedefte kalınca hasar birikir
      if (F.focusId === b.id) F.focus = Math.min(10, F.focus + 1); else { F.focusId = b.id; F.focus = 0; }
      if (F.focus === 10) F.stylePulse = Math.max(F.stylePulse || 0, 0.4);
      d *= 1 + 0.06 * F.focus;
    }
    if (sx != null) fortChips(b, sx);
    if (shipShot && b.boss && fStyle() === 7) d *= 1.4;      // Gölge: bekçi avcısı
    const crit = Math.random() < fCritAt(F.sv.levels.crit) + (m.crit > 0 ? 0.25 : 0) + (fStyle() === 3 ? 0.08 : 0);      // Vega: keskin göz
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
    const w = b.wave, cry = Math.ceil(fCryAt(w) * (b.boss ? 10 : 1) * (fStyle() === 5 ? 1.25 : 1));      // Aurora: kristal tacı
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
    if (b.mod && fortCardAvailable(b.mod)) F.drops.push({ k: b.mod, x: b.x, y: b.y, vy: -60, t: 0 });
    if (b.boss) F.bossKills = (F.bossKills || 0) + 1;
    if (b.kind === 'split') {      // bölünen buz: iki küçük parçaya ayrılır, yana savrulur
      for (const side of [-1, 1]) {
        const hp = Math.max(1, Math.ceil(b.maxHp * 0.35));
        const s = { deep: b.deep, id: ++F.id, x: clamp(b.x + side * 17, FORT_BANK + 16, W - FORT_BANK - 16), y: b.y, r: FT.R * 0.6, h: hp, hp, maxHp: hp, tier: b.tier, flash: 1, mod: null, kind: 'shard', weakOffset: 0, boss: false, wave: b.wave, seed: F.id, row: b.row, cr: fortCracks(32, 24, F.id, false), cs: 0 };
        F.blocks.push(s); fortKnockback(s, side, -0.35, 150);
      }
      A.play('fortIceHit', { x: b.x });
    } else if (b.kind === 'volatile') {      // patlayan buz: komşularına güçlü hasar, zincirleme patlayabilir
      F.parts.push({ k: 'assistBlast', x: b.x, y: b.y, r: 92, seed: b.id * 7, vx: 0, vy: 0, g: 0, tl: 0.6, max: 0.6, life: 1 });
      F.shake = Math.max(F.shake, 6); A.play('fortIceHeavy', { x: b.x });
      for (const other of F.blocks) {
        if (other === b || other.h <= 0) continue;
        const gap = Math.hypot(Math.max(0, Math.abs(other.x - b.x) - fBW(other) / 2), Math.max(0, Math.abs(other.y - b.y) - fBH(other) / 2));
        if (gap > 62) continue;
        fortDamage(other, other.maxHp * (other.boss ? 0.12 : 0.55) * (1 - gap / 90), false, true);
        if (other.h <= 0) F.chainKills = (F.chainKills || 0) + 1;
      }
    }
    A.play(b.boss ? 'fortIceHeavy' : 'fortIceBreak', { x: b.x });
    if (b.boss) { F.shake = 9; F.flash = 0.25; A.setBossMode(false); vib(60); }
  }
  function fortLoseLife(b) {
    const integrity = clamp(b.h / b.maxHp, 0, 1);
    b.h = 0;
    if (b.boss) F.guardianBreach = true;
    if (F.shield > 0) {      // üs kalkanı: çarpma hasarsız geçer
      F.shield--; F.impactX = b.x; F.flash = 0.12; A.play('fortIceHit', { x: b.x }); fortIceDust(b.x, FT.LINE_Y - 5, fBW(b), b.boss);
      F.banner = F.shield ? 'KALKAN TUTTU · ' + F.shield + ' KALDI' : 'KALKAN TÜKENDİ'; F.bannerT = 0;
      if (b.boss) fortEnd();
      return;
    }
    const baseDamage = b.boss ? FT.BOSS_HIT : FT.HIT;
    const pressure = F.hpMax * (b.boss ? 0.14 : 0.06);
    const protection = fStyle() === 2 ? 0.75 : 1;
    const damage = Math.ceil((baseDamage + pressure) * (0.7 + 0.3 * integrity) * protection);
    F.hp = Math.max(0, F.hp - damage);
    F.hpHit = 0.6; F.impactX = b.x; F.lastHitRow = F.rowsCleared;
    F.shake = 10; F.flash = 0.3; A.play('fortIceHeavy', { x: b.x }); vib(90);
    for (let i = 0; i < 14; i++) { const a = Math.random() * 6.28, sp = rand(80, 220); fortPart(b.x, FT.LINE_Y - 2, Math.cos(a) * sp, -Math.abs(Math.sin(a)) * sp, rand(0.4, 0.8), rand(3, 7), i % 3 ? '#b8eaff' : '#ffb270'); }
    fortIceDust(b.x, FT.LINE_Y - 5, fBW(b), b.boss);
    if (b.boss || F.hp <= 0) fortEnd();
  }
  // ---- bekçi blok sarkıtı
  const fIcicleEvery = (wave) => clamp(FORT_ICICLE.EVERY - 0.015 * wave - 0.2 * fEndlessDepth(), FORT_ICICLE.MIN, FORT_ICICLE.EVERY);
  function fortIcicleThrow(boss) {      // önce uyarı çizgisi, sonra sarkıt o şeritten düşer
    const lanes = FT.LANES.filter(x => !F.icicles.some(ic => ic.x === x));
    const hp = Math.max(2, Math.ceil(fHpAt(boss.wave) * (FORT_ICICLE.HP + Math.min(0.15, 0.003 * boss.wave))));
    F.icicles.push({ x: lanes[Math.floor(Math.random() * lanes.length)], y: boss.y + fBH(boss) / 2 + 16, warn: FORT_ICICLE.WARN, boss, wave: boss.wave, h: hp, maxHp: hp, flash: 0, seed: ++F.id });
    A.play('warn');
  }
  function fortIcicleBreak(ic) {      // havada kırıldı: kırıntı + birkaç kristal
    ic.h = 0;
    const cry = Math.ceil(fCryAt(ic.wave) * FORT_ICICLE.CRY * (fStyle() === 5 ? 1.25 : 1));
    F.sv.crystals += cry; F.runCry += cry;
    if (F.flyers.length < FT.MAX_COINS) F.flyers.push({ x: ic.x, y: ic.y, t: 0, sx: 0, sy: 0 });
    for (let i = 0; i < 9; i++) { const a = Math.random() * 6.28, sp = rand(60, 190); fortPart(ic.x, ic.y + rand(-12, 12), Math.cos(a) * sp, Math.sin(a) * sp - 40, rand(0.3, 0.6), rand(2, 5), i % 3 ? '#b8eaff' : '#f4fdff'); }
    fortIceDust(ic.x, ic.y, 24, false);
    A.play('shatter', { x: ic.x });
  }
  function fortIcicleLand(ic) {      // üsse saplandı: sıradan buz kadar (biraz az) hasar; kalkan varsa o tutar
    ic.h = 0; F.impactX = ic.x;
    fortIceDust(ic.x, FT.LINE_Y - 5, 30, false);
    if (F.shield > 0) {
      F.shield--; F.flash = 0.12; A.play('fortIceHit', { x: ic.x });
      F.banner = F.shield ? 'KALKAN TUTTU · ' + F.shield + ' KALDI' : 'KALKAN TÜKENDİ'; F.bannerT = 0;
      return;
    }
    const damage = Math.ceil((FT.HIT + F.hpMax * 0.06) * FORT_ICICLE.HIT * (fStyle() === 2 ? 0.75 : 1));
    F.hp = Math.max(0, F.hp - damage);
    F.hpHit = 0.6; F.lastHitRow = F.rowsCleared;
    F.shake = Math.max(F.shake, 6); F.flash = 0.2; A.play('fortIceHeavy', { x: ic.x }); vib(60);
    for (let i = 0; i < 9; i++) { const a = Math.random() * 6.28, sp = rand(70, 190); fortPart(ic.x, FT.LINE_Y - 2, Math.cos(a) * sp, -Math.abs(Math.sin(a)) * sp, rand(0.35, 0.7), rand(2, 6), i % 3 ? '#b8eaff' : '#ffb270'); }
    if (F.hp <= 0) fortEnd();
  }
  function fortIcicleShot(shot) {      // atış sarkıta değdi mi · true: atış harcandı
    for (const ic of F.icicles) {
      if (ic.warn > 0 || ic.h <= 0 || Math.abs(shot.x - ic.x) > 10 || Math.abs(shot.y - ic.y) > 24) continue;
      if (shot.hits) { if (shot.hits.has(ic)) continue; shot.hits.add(ic); }      // top mermisi, altın mermi, takviye: tek vuruşta kırar ve yoluna devam eder
      ic.h -= shot.dmg || ic.maxHp; ic.flash = 1;
      if (ic.h <= 0) fortIcicleBreak(ic); else A.play('fortIceHit', { x: ic.x });
      return !shot.hits;
    }
    return false;
  }
  function fortIcicleTick(dt) {      // dt: gerçek saniye (oyun hızı çarpanı yok)
    if (F.breathT > 0) return;      // BUZ NEFESİ: sarkıtlar da, bekçinin sayacı da durur
    for (const b of F.blocks) {
      if (!b.boss || b.h <= 0 || b.y + fBH(b) / 2 < 0) continue;
      b.iceCd = (b.iceCd ?? FORT_ICICLE.FIRST) - dt;
      if (b.iceCd > 0 || F.icicles.length >= FORT_ICICLE.MAX || b.y > FT.LINE_Y - 150) continue;
      b.iceCd = fIcicleEvery(b.wave);
      fortIcicleThrow(b);
    }
    for (let i = F.icicles.length - 1; i >= 0; i--) {
      const ic = F.icicles[i];
      if (ic.flash > 0) ic.flash -= dt * 6;
      if (ic.warn > 0) {
        if (ic.boss.h <= 0) ic.h = 0;      // bekçi kırıldıysa atılmamış sarkıt da gider
        else { ic.warn -= dt; ic.y = ic.boss.y + fBH(ic.boss) / 2 + 16; }
      } else if (ic.h > 0) {
        ic.y += (FORT_ICICLE.SPEED + Math.min(40, ic.wave * 0.5)) * dt;
        if (ic.y + 22 >= FT.LINE_Y) fortIcicleLand(ic);
      }
      if (ic.h <= 0) F.icicles.splice(i, 1);
      if (G.mode !== 'fort') return;
    }
  }
  // ---- BUZ NEFESİ
  function fortBreath() {
    if (G.mode !== 'fort' || F.supply) return;
    if (F.breathCd > 0) { F.breathDeny = 0.3; A.play('deny'); return; }
    F.breathCd = FORT_BREATH.COOLDOWN; F.breathT = FORT_BREATH.FREEZE; F.breathFlash = 0.35;
    if (F.breathTipT != null) { F.breathTipT = null; if (!F.auto) store('bg_fort_tip_breath', '1'); }      // otomatik pilot kullandıysa ipucu sonra yine çıkar
    for (const b of F.blocks.slice()) if (b.h > 0) fortDamage(b, b.maxHp * (b.boss ? FORT_BREATH.BOSS : FORT_BREATH.DAMAGE), false, true);
    A.play('freeze'); vib(40);
  }
  function fortBreathTick(dt) {      // dt: gerçek saniye
    F.breathT = Math.max(0, F.breathT - dt);
    if (F.breathCd > 0) {
      F.breathCd = Math.max(0, F.breathCd - dt);
      if (F.breathCd <= 0) {
        A.play('blastReady');
        if (store('bg_fort_tip_breath') !== '1') F.breathTipT = 0;
      }
    }
    if (!F.auto || F.breathCd > 0) return;      // otomatik pilot: en alttaki sıra alt üçte birdeyse ya da bekçi blok ekrandaysa kullanır
    if (F.blocks.some(b => b.h > 0 && (b.boss ? b.y + fBH(b) / 2 > 0 : b.y + fBH(b) / 2 > FT.LINE_Y * 2 / 3))) fortBreath();
  }

  function fortGoldPulse() {
    const x = F.x, y = FT.SHIP_Y - 14, radius = W - FORT_BANK * 2, reachY = H / 2;
    F.parts.push({ k: 'goldPulse', x, y, r: radius, reachY, vx: 0, vy: 0, g: 0, tl: 0.95, max: 0.95, life: 1, seed: Math.random() * 1000 });
    for (const block of F.blocks) {
      if (block.h <= 0) continue;
      const dx = block.x - x, dy = block.y - y;
      const edgeDx = Math.max(0, Math.abs(dx) - fBW(block) / 2);
      const edgeDy = Math.max(0, Math.abs(dy) - fBH(block) / 2);
      const distance = Math.hypot(edgeDx / radius, edgeDy / reachY);
      if (distance > 1) continue;
      fortDamage(block, block.maxHp * (block.boss ? 0.18 - distance * 0.06 : 0.60 - distance * 0.24), false, true);
      fortKnockback(block, dx, dy - 18, 180 - distance * 55);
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
    if (!fortCardAvailable(k)) return;
    if (k === 'goldShot') {
      fortGoldPulse();
      A.play('powerUp');
      return;
    }
    const previous = fWallStrength();
    const oldDroneLevel = fDroneLevel(), dronesWereActive = fDrones() > 0;
    F.mods[k] = fLv(k) + 1;
    if (k === 'drone2') {
      const interval = fDroneInterval(fDroneLevel());
      F.droneCd = dronesWereActive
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

