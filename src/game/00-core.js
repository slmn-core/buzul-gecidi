/* Buzul Geçidi — oyun motoru */
(function () {
  'use strict';

  const LV = window.Level;
  const W = LV.W, H = 640, ROW = LV.ROW, GATE = LV.GATE_HALF, NSEC = LV.DEFS.length;
  const PSY = 500;                                   // oyuncunun ekrandaki y konumu
  const SPEED_MIN = 80, SPEED_CRUISE = 150, SPEED_MAX = 270;
  const HEAT_DRAIN = 3.6, HEAT_CHARGE = 60;
  const PTS = { mine: 30, boat: 60, skim: 100, turret: 150, orb: 20, ice: 10, hunter: 120, boss: 2500, mini: 800, meteor: 150, wasp: 140, sub: 180, crystal: 160, shard: 25, mortar: 200 };
  const SIZE = { mine: [8, 8], boat: [12, 6], skim: [10, 5], turret: [10, 10], ice: [9, 7], hunter: [9, 8], beam: [0, 4], whirl: [0, 0], boss: [34, 14], mini: [24, 16], wasp: [9, 8], sub: [13, 7], crystal: [10, 10], shard: [6, 6], mortar: [12, 8] };
  const NEWHP = { wasp: 2, sub: 3, crystal: 3, shard: 1, mortar: 4 };      // 50. etaptan sonra gelen düşmanlar
  // Etap ilerledikçe akış hızlanır; devam etmenin altın bedeli de etapla artar
  const speedMul = (k) => k <= 50 ? Math.min(1.5, 1 + 0.01 * k) : Math.min(1.65, 1.5 + 0.003 * (k - 50));
  const MAXLV = 100;     // hedef: 100. etap
  const contCost = (k) => k <= G.bossCp ? 0 : Math.min(200, 20 + 10 * k);
  // Yaylım atışı: ateşi basılı tutunca şarj olur, bırakınca yelpaze şeklinde ateşler, sonra bir süre kapanır
  // Silah gücü: düşmanlardan %10 şansla düşen güçlendirme başına +%20; bir turda en fazla +%100 (5 adet)
  const MAG_DROP = 0.0225, MAG_MAX = 3, MAG_R = [0, 43, 58, 75], MAG_T = [0, 6, 9, 12];      // mıknatıs: %5 düşer; 3 kademe: çekim yarıçapı ve süresi (sn)
  const WING_DROP = 0.0225, WING_MAX = 3, SHIELD_MAX = 1, SHIELD_SHARE = 0.25;      // kanat yardımcıları: %5 (3 kademe); güçlendirmelerin dörtte biri kalkan
  const POWER_DROP = 0.06, POWER_MAX = 16, BOSS_EVERY = 10;      // silah 16 kademe
  const shotCount = () => G.power >= 6 ? 3 : G.power >= 4 || continueGear()?.double ? 2 : 1;
  const fireRate = () => Math.min(9.5, 3 + 1.5 * Math.min(G.power, 3) + 0.2 * Math.max(0, G.power - 3)) * (G.sled === 2 ? 1.15 : 1) * (G.av === 6 ? prv('rate') : G.av === 9 ? 1.1 : 1);      // Kızıl Şimşek: +%15 · Kıvılcım: +%10/15/15 (rütbeye göre)      // atış/sn: 1-3. kademe hızlandırır
  const blastCdMax = () => Math.max(5, BLAST_CD * (1 - 0.04 * G.power)) * (G.sled === 1 ? 0.75 : 1);      // Kutup Tilkisi: −%25
  const nukeCdMax = () => Math.max(30, NUKE_CD * (1 - 0.05 * G.power)) * (G.av === 1 ? prv('nuke') : 1);      // Roket: −%40/50/60 (rütbeye göre)
  const NUKE_CD = 60, NUKE_BOSS_DMG = 8;       // nükleer patlama: ekranı temizler, dakikada bir
  const BLAST_CD = 10, BLAST_CHARGE = 1.2, BLAST_HOLD = 0.18, BLAST_MIN = 0.25;
  const FONT = '"Barlow Condensed", "Arial Narrow", "Helvetica Neue", sans-serif';

  // Sürüm: index.html'deki betik adresinin ?v= değeri. Her yayında o sayı artar; ekranda görünür.
  const VERSION = (function () {
    const m = /[?&]v=(\d+)/.exec((document.currentScript && document.currentScript.src) || '');
    return m ? 'v' + m[1] : 'v?';
  })();
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(location.search);
  const testLoadout = document.documentElement.hasAttribute('data-test-loadout');
  // Geçici uçak ve pilot erişimi. Test sonunda index.html içindeki niteliği kaldır.
  const freeLoadout = document.documentElement.hasAttribute('data-free-loadout');
  const cfg = { auto: params.has('auto'), god: params.has('god'), test: testLoadout || params.has('test') };   // test anahtarları
  const IS_TOUCH = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

  // Ses modülü yoksa ya da hata verirse oyun sessizce devam eder
  const NOP = function () {};
  const rawAudio = window.GameAudio || {};
  const A = new Proxy({}, {
    get: function (_, name) {
      const fn = rawAudio[name];
      if (typeof fn !== 'function') return NOP;
      return function () { try { return fn.apply(rawAudio, arguments); } catch (e) { /* yut */ } };
    }
  });

  function store(key, val) {
    try {
      if (val === undefined) return localStorage.getItem(key);
      localStorage.setItem(key, val);
    } catch (e) { /* gizli sekme vb. */ }
    return null;
  }

  // ------------------------------------------------------------ yardımcılar
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const approach = (v, t, d) => v < t ? Math.min(t, v + d) : Math.max(t, v - d);
  const rand = (a, b) => a + Math.random() * (b - a);
  function hash(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }

  // ------------------------------------------------------------ renk paletleri
  function hex(s) { const n = parseInt(s.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  const PALS = [
    { water1: '#4596bd', water2: '#2c73a0', streak: '#9bd6ee', snow: '#eef4fa', snow2: '#ffffff', ice: '#bfe9f7', tree: '#2f6b4a', aur1: '#ffffff', aur2: '#c8f0ff' }, // gündüz
    { water1: '#17344d', water2: '#0c2236', streak: '#41708f', snow: '#e6dde7', snow2: '#f8f1f5', ice: '#9fd3e6', tree: '#27504a', aur1: '#ff9a7a', aur2: '#c56bd6' }, // akşamüstü
    { water1: '#0c2037', water2: '#06121f', streak: '#2a5078', snow: '#c6d4e8', snow2: '#e0e9f5', ice: '#7fb8dd', tree: '#1c3a44', aur1: '#4fd6ff', aur2: '#5a7dff' }, // gece
    { water1: '#08272d', water2: '#04151a', streak: '#22645f', snow: '#c9ecdf', snow2: '#e6fbf2', ice: '#6fe0c0', tree: '#17403a', aur1: '#57ffa8', aur2: '#b06bff' }, // aurora gecesi
    { water1: '#2b375b', water2: '#182040', streak: '#5a6a9e', snow: '#f4e1d4', snow2: '#fff4ec', ice: '#ffc2a0', tree: '#3a4a52', aur1: '#ffb36b', aur2: '#ff7aa8' }  // şafak
  ].map(function (p) { const o = {}; for (const k in p) o[k] = hex(p[k]); return o; });
  const pal = {}, col = {};
  for (const k in PALS[0]) { pal[k] = PALS[0][k].slice(); }
  function palUpdate(dt, target) {
    const f = Math.min(1, dt * 1.4);
    for (const k in pal) {
      const c = pal[k], t = target[k];
      c[0] += (t[0] - c[0]) * f; c[1] += (t[1] - c[1]) * f; c[2] += (t[2] - c[2]) * f;
      col[k] = 'rgb(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ')';
    }
  }
  function rgba(k, a) { const c = pal[k]; return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + a + ')'; }
  palUpdate(1, PALS[0]);
  // Her paletin karanlık miktarı (0 gündüz, 1 gece): gece görüş daralır, ışıklar öne çıkar
  const PAL_NIGHT = [0, 0.35, 1, 0.85, 0.3];
  function setPal(dt, idx) {
    palUpdate(dt * 0.11, PALS[idx]);                                     // gün ↔ gece geçişi ~7 sn'ye yayılır
    G.night += (PAL_NIGHT[idx] - G.night) * Math.min(1, dt * 0.15);
  }

  // ------------------------------------------------------------ arazi
  const secCache = new Map();
  let lastSec = null;
  function sec(k) {
    let s = secCache.get(k);
    if (!s) {
      s = LV.generate(k);
      secCache.set(k, s);
      if (secCache.size > 8) secCache.forEach(function (_, key) { if (Math.abs(key - k) > 4) secCache.delete(key); });
    }
    return s;
  }
  function rowAt(g, out) {
    if (g < 0) { out.L = W / 2 - GATE; out.R = W / 2 + GATE; out.IL = out.IR = 0; return out; }
    let s = lastSec;
    if (!s || g < s.g0 || g >= s.g0 + s.N) s = lastSec = sec(LV.sectionAtRow(g));
    const i = g - s.g0;
    out.L = s.L[i]; out.R = s.R[i]; out.IL = s.IL[i]; out.IR = s.IR[i];
    return out;
  }
  const TA = {}, TB = {}, TC = {}, T1 = {}, T2 = {}, T0 = {};
  function terrain(wy, out) {
    const g = wy / ROW, i = Math.floor(g), f = g - i;
    rowAt(i, TA); rowAt(i + 1, TB);
    out.L = TA.L + (TB.L - TA.L) * f;
    out.R = TA.R + (TB.R - TA.R) * f;
    const n = f < 0.5 ? TA : TB;
    out.IL = n.IL; out.IR = n.IR;
    return out;
  }
  function solid(x, wy) {
    const t = terrain(wy, TC);
    return x < t.L || x > t.R || (t.IR > t.IL && x > t.IL && x < t.IR);
  }

  // ------------------------------------------------------------ durum
  // Gemi ve pilot kartları: açılma seviyesi, rol etiketleri, özel yaylım ve artı
  const SHIP_INFO = [
    { req: 1, tags: ['DENGELİ'], sp: 'Düz saçma: yan yana fişek duvarı', pa: 'Her işe yarar' },
    { req: 2, tags: ['HIZLI', 'DELİCİ'], sp: 'Buz mızrağı: düz hatta her şeyi deler', pa: 'Patlama %25 daha çabuk dolar' },
    { req: 4, tags: ['SALDIRI', 'ZİNCİR'], sp: 'Zincir şimşek: düşmandan düşmana seker', pa: 'Atış hızı +%15' },
    { req: 6, tags: ['SAVUNMA', 'KONTROL'], sp: 'Yıldız halkası: 360° patlama, mermileri siler', pa: 'Kalkan daha sık düşer' },
    { req: 8, tags: ['ALAN', 'BEKÇİ AVCISI'], sp: 'Ejder nefesi: önüne alev püskürtür', pa: 'Bekçilere +%25 hasar' },
    { req: 10, tags: ['ÖZEL', 'ZENGİN'], sp: 'Altın füze yağmuru: güdümlü füzeler', pa: 'Toplanan altın +%20' },
    { req: 11, tags: ['AĞIR', 'SONAR'], sp: 'Sonar dalgası: önüne geniş yay, mermileri siler', pa: 'Düşman mermileri %20 yavaş' },
    { req: 13, tags: ['GİZLİ', 'MAYIN'], sp: 'Avcı mayınlar: ileri saçılır, düşmana süzülür', pa: 'Kalkan kırılınca uzun dokunulmazlık' },
    { req: 15, tags: ['IŞIK', 'DELİCİ'], sp: 'Prizma ışını: 1,2 sn kesintisiz delici ışın', pa: 'Patlama 2 kat hızlı şarj olur' }
  ];
  const PILOT_INFO = [
    { req: 1, tags: ['YAKIT'], pa: 'İstasyonlardan %40 fazla yakıt alır', pa2: 'Yakıtı %15 daha yavaş biter' },
    { req: 2, tags: ['BUZ FIRTINASI'], pa: 'Buz fırtınası beklemesi %40 kısa', pa2: 'Buz fırtınası bekçilere 2 kat hasar verir' },
    { req: 3, tags: ['TANK', 'KALKAN'], pa: 'Her cana kalkanla başlar', pa2: 'Oyuna 4 gemiyle başlar' },
    { req: 5, tags: ['GÖZCÜ', 'HAVA'], pa: 'Rüzgârdan hiç etkilenmez', pa2: 'Sis ve gece karanlığı çok azalır' },
    { req: 7, tags: ['MIKNATIS'], pa: '2. kademe mıknatısla başlar', pa2: 'Her cana mıknatısla döner' },
    { req: 9, tags: ['DRON'], pa: '2. kademe dronlarla başlar', pa2: 'Her cana dronlarla döner' },
    { req: 12, tags: ['ATEŞ'], pa: 'Mermiler +1 hasar', pa2: 'Atış hızı +%10' },
    { req: 14, tags: ['GÖLGE'], pa: 'Her cana bir kez kıyıdan seker', pa2: 'Yeniden doğunca 3 sn görünmez' },
    { req: 15, tags: ['ÇELİK'], pa: 'Her 7000 puanda ek gemi', pa2: 'Oyuna 4 gemiyle başlar' },
    { req: 9, tags: ['YAKIT', 'ATEŞ'], pa: 'İstasyonlardan %40 fazla yakıt alır', pa2: 'Atış hızı +%10' },
    { req: 9, tags: ['GÖZCÜ', 'KALKAN'], pa: 'Her cana kalkanla başlar', pa2: 'Gece karanlığı %55 azalır' },
    { req: 9, tags: ['DRON', 'MIKNATIS'], pa: '1. kademe dronla başlar', pa2: '1. kademe mıknatısla başlar' }
  ];
  // Pilot rütbesi: her pilotla ayrı uçuş süresi (bg_pfly: {id: sn}); 0 / 20 / 60 dk → Rütbe 1 / 2 / 3, yetenek değerleri büyür
  const RANK_MIN = [0, 20, 60];
  const PFLY = (function () { try { const o = JSON.parse(store('bg_pfly') || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch (_) { return {}; } })();
  const pilotSec = (id) => +PFLY[id] || 0;
  const pilotRank = (id) => { const m = pilotSec(id) / 60; return m >= RANK_MIN[2] ? 3 : m >= RANK_MIN[1] ? 2 : 1; };
  const rankNextMin = (id) => { const r = pilotRank(id); return r >= 3 ? 0 : Math.max(1, Math.ceil(RANK_MIN[r] - pilotSec(id) / 60)); };
  const rankProg = (id) => { const r = pilotRank(id); if (r >= 3) return 1; return clamp((pilotSec(id) / 60 - RANK_MIN[r - 1]) / (RANK_MIN[r] - RANK_MIN[r - 1]), 0, 1); };
  const PRANK = {      // [rütbe 1, 2, 3]
    fuel: [1.4, 1.55, 1.7], nuke: [0.6, 0.5, 0.4], fog: [0.35, 0.25, 0.15], night: [0.45, 0.35, 0.25], mag: [2, 2, 3], wing: [2, 2, 3],
    dmg: [1, 1, 2], rate: [1.1, 1.15, 1.15], inv: [3.2, 4, 5], life: [7000, 6000, 5000], shInv: [1.3, 2, 2]
  };
  const prv = (k) => PRANK[k][pilotRank(G.av) - 1];      // seçili pilotun rütbe değeri
  // Mağaza ayrıntısı: rütbeye göre değişen satırlar (pa / pa2 üzerine yazılır) ve sonraki rütbenin getirisi
  const PILOT_RANK = [
    [{}, { pa: 'İstasyonlardan %55 fazla yakıt alır' }, { pa: 'İstasyonlardan %70 fazla yakıt alır' }],
    [{}, { pa: 'Buz fırtınası beklemesi %50 kısa' }, { pa: 'Buz fırtınası beklemesi %60 kısa' }],
    [{}, { pa: 'Her cana kalkanla başlar · kalkan kırılınca 2 sn koruma' }, { pa: 'Kalkan her etapta bir kez yenilenir' }],
    [{}, { pa2: 'Sis ve gece karanlığı %75 azalır' }, { pa2: 'Sis ve gece karanlığı %85 azalır' }],
    [{}, {}, { pa: '3. kademe mıknatısla başlar' }],
    [{}, {}, { pa: '3. kademe dronlarla başlar' }],
    [{}, { pa2: 'Atış hızı +%15' }, { pa: 'Mermiler +2 hasar', pa2: 'Atış hızı +%15' }],
    [{}, { pa2: 'Yeniden doğunca 4 sn görünmez' }, { pa2: 'Yeniden doğunca 5 sn görünmez' }],
    [{}, { pa: 'Her 6000 puanda ek gemi' }, { pa: 'Her 5000 puanda ek gemi' }],
    [{}, { pa: 'İstasyonlardan %55 fazla yakıt alır' }, { pa: 'İstasyonlardan %70 fazla yakıt alır' }],
    [{}, { pa2: 'Gece karanlığı %65 azalır' }, { pa2: 'Gece karanlığı %75 azalır' }],
    [{}, { pa: '2. kademe dronlarla başlar' }, { pa: '2. kademe dronlarla başlar', pa2: '2. kademe mıknatısla başlar' }]
  ];
  const RANK_GAIN = [['', 'yakıt +%55', 'yakıt +%70'], ['', 'fırtına −%50', 'fırtına −%60'], ['', 'kalkan koruması 2 sn', 'etapta kalkan yenilenir'],
    ['', 'sis/gece −%75', 'sis/gece −%85'], ['', '', 'mıknatıs 3. kademe'], ['', '', 'dron 3. kademe'], ['', 'atış hızı +%15', 'hasar +2'], ['', 'görünmezlik 4 sn', 'görünmezlik 5 sn'], ['', 'gemi her 6000', 'gemi her 5000'],
    ['', 'yakıt +%55', 'yakıt +%70'], ['', 'gece −%65', 'gece −%75'], ['', 'dron 2. kademe', 'mıknatıs 2. kademe']];
  const pilotInfoAt = (i, r) => Object.assign({}, PILOT_INFO[i] || { req: 1, tags: [], pa: '' }, PILOT_RANK[i] ? PILOT_RANK[i][r - 1] : {});
  function rankPips(x, y, r, prog, sz) {      // üç rütbe noktası (+ isteğe bağlı ilerleme çubuğu); dolu = kazanılan rütbe
    sz = sz || 3.2;
    for (let q = 0; q < 3; q++) {
      const cx = x + q * (sz * 2 + 3);
      ctx.beginPath(); ctx.moveTo(cx, y - sz); ctx.lineTo(cx + sz, y); ctx.lineTo(cx, y + sz); ctx.lineTo(cx - sz, y); ctx.closePath();
      ctx.fillStyle = q < r ? '#ffd95a' : 'rgba(255,255,255,0.14)'; ctx.fill();
      ctx.strokeStyle = q < r ? 'rgba(255,245,200,0.9)' : 'rgba(190,215,240,0.4)'; ctx.lineWidth = 1; ctx.stroke();
    }
    if (prog != null && r < 3) { const w = 3 * (sz * 2 + 3) - 3; ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(x - sz, y + sz + 3, w, 2.5); ctx.fillStyle = '#ffd95a'; ctx.fillRect(x - sz, y + sz + 3, w * prog, 2.5); }
  }
  const LV_MIN = [0, 10, 25, 45, 70, 100, 140, 190, 250, 320, 400, 490, 590, 700, 820];      // pilot seviyesi: toplam uçuş dakikası
  const pilotLevel = () => { let l = 1; for (let i = 1; i < LV_MIN.length; i++) if (G.fly / 60 >= LV_MIN[i]) l = i + 1; return l; };
  const lvProgress = () => { const l = pilotLevel(); if (l >= LV_MIN.length) return 1; return clamp((G.fly / 60 - LV_MIN[l - 1]) / (LV_MIN[l] - LV_MIN[l - 1]), 0, 1); };
  // Kullanıcı ayarları: müzik/efekt sesi, titreşim, ekran sarsıntısı, düğme tarafı
  const MENU = { title: 1, store: 1, meta: 1, map: 1, settings: 1, lb: 1, codex: 1, dshop: 1, shop: 1 };      // arka planda nehir akar, oyun nesneleri çizilmez
  const WORMHOLE_DURATION = 2.2;
  const SET_DEF = { music: 0.8, sfx: 1, vib: 1, shake: 1, side: 0, lowq: 0, fps: 0, cb: 0, big: 0 };
  // Erişilebilirlik: renk körü modunda saf kırmızı tehlike renkleri turuncu-sarıya döner (+ desen/şekil ipuçları), büyük yazı +%15
  const CB_RED = { '255,90,90': 1, '255,70,70': 1, '255,90,70': 1, '255,60,60': 1 };
  const cbRgb = (c) => G.set.cb && CB_RED[c] ? '255,196,40' : c;
  const CB_HEX = { '#ff6a5a': 1, '#ff6a6a': 1, '#ff5a5a': 1, '#ff4a4a': 1 };
  const cbHex = (c) => G.set.cb && CB_HEX[c] ? '#ffc428' : c;
  const txtScale = () => G.set && G.set.big ? 1.15 : 1;
  const loadSet = () => { try { return Object.assign({}, SET_DEF, JSON.parse(store('bg_set') || '{}')); } catch (_) { return Object.assign({}, SET_DEF); } };
  const vib = (ms) => { if (IS_TOUCH && G.set && G.set.vib && navigator.vibrate) { try { navigator.vibrate(ms); } catch (_) { } } };
  const TRAILS = [
    { id: 0, name: 'STANDART', price: 0, desc: 'Sıcak turuncu motor izi.', col: ['#ffcf8a', '#ffb347'] },
    { id: 1, name: 'BUZ KRİSTALİ', price: 250, desc: 'Arkanda parlayan buz kıvılcımları.', col: ['#bff4ff', '#7fd6f0', '#ffffff'] },
    { id: 2, name: 'ALTIN TOZ', price: 500, desc: 'Işıltılı altın toz bulutu.', col: ['#ffe14d', '#ffd95a', '#fff3b0'] },
    { id: 3, name: 'GÖKKUŞAĞI', price: 900, desc: 'Her renkten akan bir şerit.', col: null },
    { id: 4, name: 'ALEV', price: 1300, desc: 'İri kor ve kızıl alev dili.', col: ['#ff6a2a', '#ffb347', '#ff3d2a'] },
    { id: 5, name: 'HAYALET', price: 1800, desc: 'Mor sis ve süzülen ruh ışıkları.', col: ['#c9a3ff', '#8a5cff', '#e8d8ff'] }
  ];
  // Her geminin kendine ait sabit motor izi (mağazada satılmaz)
  const SHIP_TRAIL = [
    { col: ['#ffcf8a', '#ffb347'], big: 1 },                  // KEŞİF: sıcak turuncu
    { col: ['#bff4ff', '#7fd6f0', '#ffffff'], big: 1.1 },     // KUTUP TİLKİSİ: buz kıvılcımı
    { col: ['#ff6a2a', '#ffd23a', '#ff3d2a'], big: 1.4 },     // KIZIL ŞİMŞEK: alev ve şimşek sarısı
    { col: ['#ff9fe0', '#c48bff', '#ffffff'], big: 1.2 },     // MOR KUYRUKLU YILDIZ: yıldız tozu
    { col: ['#7dffb0', '#3fcf72', '#d8ffe6'], big: 1.2 },     // ZÜMRÜT EJDER: yeşil kor
    { col: ['#ffe14d', '#ffd95a', '#fff3b0'], big: 1.2 },     // ALTIN İMPARATOR: altın toz
    { col: ['#9fe8ff', '#5ad0ff', '#e6fbff'], big: 1.5 },     // KUTUP BALİNASI: geniş buhar
    { col: ['#ff4a4a', '#8a1a1a', '#ff9a9a'], big: 1.1 },     // KARA DUL: kızıl
    { col: null, big: 1.3 }                                    // PRİZMA: gökkuşağı
  ];
  // Yardımcı dronun gövdesi, gölgesi ve ışığı seçili gemiye uyar.
  const DRONE_COLORS = [
    ['#f48737', '#61351d', '255,178,91'],   // Keşif
    ['#bce7f3', '#365b72', '154,231,255'],  // Kutup Tilkisi
    ['#e84a44', '#641a28', '255,120,85'],   // Kızıl Şimşek
    ['#aa69e5', '#432968', '218,159,255'],  // Mor Kuyruklu Yıldız
    ['#48c98e', '#154c36', '126,255,177'],  // Zümrüt Ejder
    ['#e8b94f', '#72531e', '255,223,117'],  // Altın İmparator
    ['#4c9acb', '#243e65', '131,213,255'],  // Kutup Balinası
    ['#4b5062', '#1b1c26', '255,93,104'],   // Kara Dul
    ['#bbadee', '#554381', '170,238,255']   // Prizma
  ];
  const droneColors = (id) => DRONE_COLORS[id] || DRONE_COLORS[0];
  const trailCol = (id) => { const tr = SHIP_TRAIL[id] || SHIP_TRAIL[0]; return tr.col ? tr.col[Math.floor(Math.random() * tr.col.length)] : 'hsl(' + Math.floor((G.t * 120 + Math.random() * 60) % 360) + ',100%,70%)'; };
  const loadJ = (k, d) => { try { const v = JSON.parse(store(k) || 'null'); return Array.isArray(v) ? v : d; } catch (_) { return d; } };
  const G = {
    sled: parseInt(store('bg_sled') || '0', 10) || 0, av: parseInt((freeLoadout && store('bg_free_av')) || store('bg_av') || '0', 10) || 0,      // mağaza: seçili kızak ve avatar
    fly: parseFloat(store('bg_fly') || '0') || 0, flySave: 5, lvSeen: 0, breath: 0, goldAcc: 0,      // toplam uçuş süresi (sn)
    set: loadSet(), hitStop: 0, combo: 0, comboT: 0, comboBest: 0, edge: 0, slowT: 0, ghostT: 0, x2T: 0, lowFx: false, frameAvg: 16, slowAcc: 0,
    toasts: [], card: null, wormhole: 0, vault: null, ev: null, st: { t0: 0, shots: 0, hits: 0, coins: 0, deaths: 0 }, tut: store('bg_tut') !== '1', tutStep: 0, tutT: 0, tutMsg: '',
    ownS: loadJ('bg_sleds', [0]), ownA: loadJ('bg_avs', [0]), ownT: loadJ('bg_trails', [0]), trail: parseInt(store('bg_trail') || '0', 10) || 0, stTab: 0, stCur: 0, stKb: false, stDeny: -1, stBuyT: 9,
    mode: 'title', t: 0, score: 0, hi: parseInt(store('bg_hi') || '0', 10) || 0, newHi: false,
    lives: 3, sec: 0, heat: 100, nextLife: 10000, checkpoint: 40,
    shake: 0, deathT: 0, deathMsg: '', overT: 0, charging: false,
    banner: { t: 9, a: '', b: '' }, flash: 0,
    coins: parseInt(store('bg_coins') || '0', 10) || 0,      // cüzdan: tarayıcıda saklanır
    best: parseInt(store('bg_stage') || '0', 10) || 0,
    last: parseInt(store('bg_last') || store('bg_stage') || '0', 10) || 0,
    bossCp: parseInt(store('bg_bosscp') || '0', 10) || 0,      // son yenilen bekçiden sonraki etap: oradan bedava başlanır
    chapT: 9, chapN: 1,       // ulaşılan en uzak etap (0 tabanlı)
    runCoins: 0, sm: 1, fog: 0, wind: 0, windWarn: 0, windT: 0, deny: 0, sensT: 0,
    power: 0, powerBase: 0, blastEcho: null,
    blastCd: 0, readyT: 0, night: 0, boss: null, rapid: false, nukeCd: 0, nukeT: 0,
    stats: { deaths: [], gates: 0 }
  };
  const P = { x: W / 2, wy: 40, vx: 0, speed: SPEED_CRUISE, inv: 0, fireCd: 0, tilt: 0, holdT: 0, charge: 0 };
  let shots = [], ents = [], orbs = [], parts = [], pops = [], coinsL = [], shells = [], bolts = [], rings = [], discharges = [], lasers = [], novas = [], walls = [];
  let armed = {};
  let muted = store('bg_muted') === '1';

  const sy = (wy) => PSY - (wy - P.wy);

