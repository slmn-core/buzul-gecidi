/* Üretim: node v6/build.cjs */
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
  const fireRate = () => Math.min(9.5, 3 + 1.5 * Math.min(G.power, 3) + 0.2 * Math.max(0, G.power - 3)) * (G.sled === 2 ? 1.15 : 1) * (G.av === 6 ? prv('rate') : 1);      // Kızıl Şimşek: +%15 · Kıvılcım: +%10/15/15 (rütbeye göre)      // atış/sn: 1-3. kademe hızlandırır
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
      if (val === undefined) return localStorage.getItem('v6:' + key);
      localStorage.setItem('v6:' + key, val);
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
    { req: 15, tags: ['ÇELİK'], pa: 'Her 7000 puanda ek gemi', pa2: 'Oyuna 4 gemiyle başlar' }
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
    [{}, { pa: 'Her 6000 puanda ek gemi' }, { pa: 'Her 5000 puanda ek gemi' }]
  ];
  const RANK_GAIN = [['', 'yakıt +%55', 'yakıt +%70'], ['', 'fırtına −%50', 'fırtına −%60'], ['', 'kalkan koruması 2 sn', 'etapta kalkan yenilenir'],
    ['', 'sis/gece −%75', 'sis/gece −%85'], ['', '', 'mıknatıs 3. kademe'], ['', '', 'dron 3. kademe'], ['', 'atış hızı +%15', 'hasar +2'], ['', 'görünmezlik 4 sn', 'görünmezlik 5 sn'], ['', 'gemi her 6000', 'gemi her 5000']];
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
    sled: parseInt(store('bg_sled') || '0', 10) || 0, av: parseInt(store('bg_av') || '0', 10) || 0,      // mağaza: seçili kızak ve avatar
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

  // ------------------------------------------------------------ girdi
  const keys = {};
  const inp = { left: false, right: false, up: false, down: false, fire: false };
  const touch = { on: false, id: null, lx: 0, y0: 0, y: 0, dx: 0 };
  // dokunmatik düğmeler: yaylım (dokun ya da basılı tutup şarj et) ve nükleer; dokunmatikte tekli ateş otomatiktir
  const tb = { seen: false, blastId: null, rel: false };
  const tbPos = (c) => G.set && G.set.side ? { x: W - c.x, y: c.y, r: c.r } : c;      // ayar: düğmeler sağda
  const TBTN = { blast: { x: 82, y: H - 78, r: 30 }, nuke: { x: 40, y: H - 156, r: 26 } };      // ikisi de solda: üstte nükleer, altta (merkeze yakın) yaylım
  const inTB = (p, c) => Math.hypot(p.x - c.x, p.y - c.y) < c.r + 8;
  // Fare: oyun başladığı andaki konum (0,0) kabul edilir; mx sağ/sol, my ileri/geri sapmadır
  const mouse = { active: false, down: false, mx: 0, my: 0, sens: 0.35, level: 1 };
  // Fare hassasiyeti: 9 kademe, klavyede 1–9 ile seçilir, tarayıcıda saklanır (1.0 = imleçle birebir)
  const SENS_LEVELS = [0.12, 0.16, 0.2, 0.26, 0.33, 0.42, 0.55, 0.75, 1], SENS_DEFAULT = 2;
  function setSensLevel(n) {
    mouse.level = clamp(Math.round(n) || SENS_DEFAULT, 1, 9);
    mouse.sens = SENS_LEVELS[mouse.level - 1];
    store('bg_sens_lv3', String(mouse.level));
    G.sensT = 1.6;
  }
  function setSens(step) { setSensLevel(mouse.level + step); }
  (function () {
    const v = parseInt(store('bg_sens_lv3'), 10);
    mouse.level = v >= 1 && v <= 9 ? v : SENS_DEFAULT;
    mouse.sens = SENS_LEVELS[mouse.level - 1];
  })();
  const MOUSE_R = 64, MOUSE_DEAD = 12;      // ileri/geri menzili ve ölü bölge (mantıksal px)
  const KEYMAP = {
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
    Space: 'fire', KeyJ: 'fire', KeyZ: 'fire'
  };

  // Test hilesi: 1 + 3 + 5 tuşları 3 sn basılı tutulursa bir sonraki bekçinin alanının hemen öncesine atlar
  const digits = {};
  let sensBeforeCombo = 0, comboT = 0;
  function jumpToBoss() {
    const playing = G.mode === 'playing' || G.mode === 'dying' || G.mode === 'paused';
    let k = (playing ? Math.floor(G.sec / BOSS_EVERY) : 0) * BOSS_EVERY + BOSS_EVERY - 1;
    const bossY = function (kk) { const sp = sec(kk).spawns; for (let i = 0; i < sp.length; i++) if (sp[i].type === 'boss') return sp[i].y; return sec(kk).gateY - 4000; };
    if (playing && G.sec === k && P.wy > bossY(k) - 700) k += BOSS_EVERY;      // bu bekçi geçildiyse sıradakine
    if (G.mode === 'paused') togglePause();
    startGame(k);
    const y = bossY(k) - 380 - 520, t = terrain(y, T1);
    P.wy = y; P.x = (t.L + t.R) / 2; G.checkpoint = y; mouse.mx = P.x - W / 2;
    G.cheated = true;
    G.power = Math.max(G.power, 6);      // test: o etaba gelmiş biri kadar güçlü başla
    if (sensBeforeCombo) setSensLevel(sensBeforeCombo);
    G.sensT = 0;
    pop(P.x, P.wy + 120, 'TEST: BEKÇİYE ATLANDI', '#7dffb0');
  }

  function firstGesture() {
    A.init(); A.setMuted(muted);
    startIntroMusic();
  }

  // ------------------------------------------------------------ oyun kolu (Gamepad API, standart dizilim)
  // Sol çubuk / yön tuşları: yön ve hız · RT / LT: hızlan / yavaşla · A: ateş (basılı tut: yaylım)
  // X, B ya da RB: nükleer · Y: altınla devam · Start: başlat / duraklat · Back: ses
  const pad = { gp: null, ax: 0, up: false, down: false, fire: false, prev: [] };
  function padRumble(ms, strong) {
    try {
      const v = pad.gp && pad.gp.vibrationActuator;
      if (v && v.playEffect) v.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: strong * 0.6 });
    } catch (err) { /* titreşim yoksa sessizce geç */ }
  }
  function pollPad() {
    pad.ax = 0; pad.up = pad.down = pad.fire = false; pad.gp = null;
    let list = [];
    try { list = navigator.getGamepads ? navigator.getGamepads() : []; } catch (err) { return; }
    let gp = null;
    for (let i = 0; i < list.length; i++) if (list[i] && list[i].connected && list[i].buttons.length >= 4) { gp = list[i]; break; }
    if (!gp) { pad.prev.length = 0; return; }
    pad.gp = gp;
    const b = function (i) { const q = gp.buttons[i]; return !!(q && (q.pressed || q.value > 0.35)); };
    const hit = [];
    for (let i = 0; i < 16; i++) { const now = b(i); hit[i] = now && !pad.prev[i]; pad.prev[i] = now; }
    let x = gp.axes[0] || 0;
    const y = gp.axes[1] || 0;
    x = Math.abs(x) < 0.18 ? 0 : (x - Math.sign(x) * 0.18) / 0.82;       // ölü bölge
    if (b(14)) x = -1; else if (b(15)) x = 1;
    pad.ax = x;
    pad.up = y < -0.5 || b(12) || b(7);
    pad.down = y > 0.5 || b(13) || b(6);
    pad.fire = b(0);
    if (FORT_MODES[G.mode]) { fortPad(hit); return; }      // Buz Kalesi kendi kol tuşlarını okur
    if (G.mode === 'playing' && mouse.active && (x || pad.up || pad.down || pad.fire)) mouse.active = false;   // kolu tutan kolla oynar
    if (G.mode === 'shop') { shopPad(hit); return; }
    if (G.mode === 'tip') { if (hit[0] || hit[9]) tipClose(); return; }
    if (G.mode === 'dshop') { if (hit[0] || hit[9]) beginDaily(); else if (hit[1]) G.mode = 'title'; return; }
    if (G.mode === 'intro') { if (hit[0]) introTap({ x: 0, y: 0 }); else if (hit[9] || hit[1]) introEnd(); return; }
    if (G.mode === 'store') {      // kol: yön tuşları gezinir, A al/seç, LB/RB sekme, B geri
      if (hit[14]) storeKey('left'); else if (hit[15]) storeKey('right'); else if (hit[12]) storeKey('up'); else if (hit[13]) storeKey('down');
      if (hit[0]) storeKey('pick'); if (hit[4]) storeKey('tab0'); if (hit[5]) storeKey('tab1'); if (hit[1] || hit[8]) storeKey('back');
      return;
    }
    if (G.mode === 'map') { if (hit[1]) closePage(); else if (hit[12]) mapResult(MAP.key('ArrowUp', mapSt())); else if (hit[13]) mapResult(MAP.key('ArrowDown', mapSt())); else if (hit[0]) mapResult(MAP.key('Enter', mapSt())); return; }
    if (G.mode === 'meta' || G.mode === 'settings' || G.mode === 'lb' || G.mode === 'codex') { if (hit[1]) { if (G.mode === 'codex' && G.cdSel != null) G.cdSel = null; else closePage(); } return; }
    if (G.mode === 'title' && G.gift) { if (hit[0]) giftClaim(); return; }
    if (G.mode === 'title' && hit[2]) { openStore(); return; }
    if (G.mode === 'gameover' && G.overT > 0.8 && hit[1]) { toMenu(); return; }
    if (G.mode === 'paused' && hit[1]) { toMenu(); return; }
    if (hit[0] || hit[9]) {
      firstGesture();
      if (G.mode === 'title' || (G.mode === 'gameover' && G.overT > 0.8)) startGame(0);
      else if (G.mode === 'paused' || hit[9]) togglePause();
    }
    if (hit[1] || hit[2] || hit[5]) nuke();
    if (hit[3]) {
      firstGesture();
      if (G.mode === 'title') tryContinue(G.last);
      else if (G.mode === 'gameover' && G.overT > 0.8 && !G.weekly) tryContinue(G.sec);
    }
    if (hit[8]) toggleMute();
  }

  window.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (FORT_MODES[G.mode]) { fortKey(e); return; }
    if (G.mode !== 'playing') return;

    const m = KEYMAP[e.code];
    if (m) { keys[m] = true; e.preventDefault(); }
    const dg = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
    if (dg && !e.repeat) {
      if (!digits[1] && !digits[3] && !digits[5]) sensBeforeCombo = mouse.level;
      digits[+dg[1]] = true;
      setSensLevel(+dg[1]); e.preventDefault(); return;
    }
    if (e.key === '-' || e.key === '_' || e.code === 'NumpadSubtract') { setSens(-1); e.preventDefault(); return; }
    if (e.key === '+' || e.key === '=' || e.code === 'NumpadAdd') { setSens(1); e.preventDefault(); return; }
    if (e.repeat) return;
    firstGesture();
    tb.seen = false;
    if (e.code === 'KeyX' || e.code === 'KeyN') nuke();
    else if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
    else if (e.code === 'KeyM') toggleMute();
  });
  window.addEventListener('keyup', function (e) {
    const m = KEYMAP[e.code]; if (m) keys[m] = false;
    const dg = /^(?:Digit|Numpad)([1-9])$/.exec(e.code); if (dg) digits[+dg[1]] = false;
  });
  window.addEventListener('blur', function () { for (const k in keys) keys[k] = false; mouse.down = false; digits[1] = digits[3] = digits[5] = false; });

  function toLogical(e) {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
  }
  canvas.addEventListener('pointerdown', function (e) {
    firstGesture();
    const p = toLogical(e), isMouse = e.pointerType === 'mouse';
    e.preventDefault();
    if (G.mode === 'intro') { introTap(p); return; }
    if (FORT_MODES[G.mode]) { fortPointer(p, e, isMouse); return; }
    if (G.mode === 'dshop') { for (let i = 0; i < BOOSTS.length; i++) if (inBtn(p, boostBtn(i))) { dsToggle(i); return; } if (inBtn(p, DS_GO)) { if (isMouse) mouse.active = true; beginDaily(); return; } if (inBtn(p, DS_BACK)) { G.mode = G.dsFrom || 'title'; if (G.mode !== 'title') G.mode = 'title'; A.play('click'); } return; }
    if (G.mode === 'tip') { if (inBtn(p, TIP_BTN) || IS_TOUCH === false) tipClose(); else if (inBtn(p, { x: 36, y: 206, w: 288, h: 266 })) tipClose(); return; }
    if (G.mode === 'shop') { shopPointer(p, isMouse); return; }
    if (G.mode === 'map') { mapResult(MAP.pointerDown(p, mapSt())); G.drag = { map: true }; return; }
    if (G.mode === 'meta') {
      const h = META.hitTest(p, G.metaTab || 0);
      if (h === 'close') { closePage(); return; } if (h === 'tab0' || h === 'tab1') { G.metaTab = h === 'tab1' ? 1 : 0; G.metaScroll = 0; A.play('click'); return; }
      G.drag = { y: p.y, s: G.metaScroll || 0, moved: false }; return;
    }
    if (G.mode === 'settings') { settingsTap(p); return; }
    if (G.mode === 'lb') { lbTap(p); return; }
    if (G.mode === 'codex') { if (G.cdSel != null || inBtn(p, BTN.storeBack)) { codexTap(p); return; } G.drag = { y: p.y, s: G.cdScroll || 0, moved: false, codex: true, p: p }; return; }
    if (G.mode === 'store') {
      if (cfg.test && p.y < 48) { G.unlockTaps = (G.t - (G.unlockT || -9) < 1.5 ? (G.unlockTaps || 0) : 0) + 1; G.unlockT = G.t; if (G.unlockTaps >= 7) { G.unlockTaps = 0; unlockAll(); } return; }      // başlığa 7 kez hızlı dokun: test kilidi
      for (let q = 0; q < 2; q++) if (inBtn(p, STORE_TAB[q])) { storeTab(q); return; }
      let ci = -1;
      if (p.y > 110 && p.y < 516) for (let i = 0; i < storeList().length; i++) if (inBtn(p, storeCard(i))) ci = i;      // görünmeyen (kırpılmış) kartlar GERİ'yi yutmasın
      if (ci >= 0 || (p.y > 110 && p.y < 516)) { G.drag = { y: p.y, s: G.stScroll || 0, moved: false, i: ci, store: true }; return; }
      if (stFocusBuy()) { if (inBtn(p, BTN.storeBuy)) storeBuy(); else if (inBtn(p, BTN.storeBack2)) closeStore(); }
      else if (inBtn(p, BTN.storeBack)) closeStore();
      return;
    }
    if (G.mode === 'title' && G.gift) { if (inBtn(p, GIFT_BTN)) giftClaim(); return; }
    if (G.mode === 'title' && G.help) { G.help = false; return; }      // yardım açıkken her dokunuş kapatır
    if ((G.mode === 'title' || G.mode === 'paused' || G.mode === 'gameover') && inBtn(p, BTN.mute)) { toggleMute(); return; }
    if (G.mode === 'title' && inBtn(p, TITLE_SHIP)) { openStore(0); return; }
    if (G.mode === 'title' && inBtn(p, TITLE_PILOT)) { openStore(1); return; }
    if (G.mode === 'title' || (G.mode === 'gameover' && G.overT > 0.8)) {
      const act = menuAction(p);
      if (!act) return;
      if (act === 'store') { openStore(); return; }
      if (act === 'help') { G.help = true; A.play('click'); return; }
      if (act === 'menu') { toMenu(); return; }
      if (act === 'map') { openPage('map'); return; }
      if (act === 'meta') { openPage('meta'); return; }
      if (act === 'settings') { openPage('settings'); return; }
      if (act === 'lb') { openPage('lb'); return; }
      if (act === 'codex') { openPage('codex'); return; }
      if (act === 'share') { shareScore(); return; }
      if (act === 'endless') { if (isMouse) mouse.active = true; startEndless(); if (isMouse) return; }
      if (act === 'daily' && unlGate('daily')) return;
      if (act === 'daily' && G.mode === 'title' && fortDay()) { openFort(); return; }      // bugünün modu Buz Kalesi
      if (act === 'daily') { if (isMouse) mouse.active = true; startDaily(); if (isMouse) return; }
      if (act === 'weekly') { openFort(); return; }      // sağ şerit: Buz Kalesi
      if (isMouse) mouse.active = true;         // fareyle başlatan fareyle oynar
      let ok = true;
      if (act === 'new') startGame(0);
      else ok = tryContinue(act === 'cont-title' ? G.last : G.sec);
      if (isMouse || !ok) return;
    } else if (G.mode === 'paused') {
      if (inBtn(p, BTN.sensMinus)) { setSens(-1); return; }
      if (inBtn(p, BTN.sensPlus)) { setSens(1); return; }
      if (inBtn(p, BTN.pauseMenu)) { toMenu(); return; }
      if (IS_TOUCH && !isMouse && !inBtn(p, BTN.pauseGo)) return;      // dokunmatikte yalnız DEVAM ET düğmesi devam ettirir
      if (isMouse && !mouse.active) { mouse.active = true; mouse.mx = P.x - W / 2; mouse.my = 0; }
      togglePause();
      return;
    } else if (!isMouse && p.x > W - 52 && p.y > 26 && p.y < 70) { togglePause(); return; }
    if (isMouse) {
      tb.seen = false;
      if (G.mode !== 'playing') return;
      if (e.button === 2) { nuke(); return; }            // sağ tık: nükleer patlama
      if (!mouse.active) { mouse.active = true; mouse.mx = P.x - W / 2; mouse.my = 0; }
      lockPointer();
      mouse.down = true;
      return;
    }
    tb.seen = true;
    if (G.mode === 'playing' && !G.vault && !G.tunnel) {
      if (inTB(p, tbPos(TBTN.nuke))) { nuke(); return; }
      if (inTB(p, tbPos(TBTN.blast))) { tb.blastId = e.pointerId; return; }
    }
    if (touch.on && e.pointerId !== touch.id) return;
    touch.on = true; touch.id = e.pointerId; touch.lx = p.x; touch.y0 = p.y; touch.y = p.y; touch.dx = 0;
  });
  canvas.addEventListener('pointermove', function (e) {
    if (FORT_MODES[G.mode]) { fortMove(toLogical(e), e); return; }
    if (G.drag) {
      const p = toLogical(e), d = G.drag;
      if (d.map) { MAP.pointerMove(p); return; }
      if (e.buttons === 0 && e.pointerType === 'mouse') return;
      const dy = p.y - d.y; if (Math.abs(dy) > 6) d.moved = true;
      if (d.store) G.stScroll = clamp(d.s - dy, 0, stMaxScroll()); else if (d.codex) G.cdScroll = clamp(d.s - dy, 0, cdxMax()); else G.metaScroll = clamp(d.s - dy, 0, Math.max(0, META.panelHeight(G.metaTab || 0) - 460));
      return;
    }
    if (!touch.on || e.pointerId !== touch.id) return;
    const p = toLogical(e);
    touch.dx += p.x - touch.lx; touch.lx = p.x; touch.y = p.y;
  });
  function touchEnd(e) {
    if (FORT_MODES[G.mode]) { fortUp(e); return; }
    if (G.drag) {
      const d = G.drag, p = toLogical(e); G.drag = null;
      if (d.map) { mapResult(MAP.pointerUp(p, mapSt())); return; }
      if (d.store && !d.moved && d.i >= 0) { G.stKb = false; storePick(d.i); }
      if (d.codex && !d.moved) codexTap(p);
      return;
    }
    if (e.pointerType === 'mouse') { mouse.down = false; return; }
    if (e.pointerId === tb.blastId) { tb.blastId = null; tb.rel = true; }
    if (e.pointerId === touch.id) touch.on = false;
  }
  window.addEventListener('mouseup', function () { mouse.down = false; });

  // Fare kilidi: imleç gizlenir, fare pencere kenarına takılmaz. Kilit alınamazsa da oyun çalışır.
  function lockPointer() {
    if (document.pointerLockElement === canvas || !canvas.requestPointerLock) return;
    try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(NOP); } catch (e) { /* yut */ }
  }
  function unlockPointer() {
    if (document.pointerLockElement === canvas && document.exitPointerLock) document.exitPointerLock();
  }
  document.addEventListener('pointerlockchange', function () {
    if (document.pointerLockElement === canvas) return;
    mouse.down = false;
    if (G.mode === 'playing' && mouse.active) togglePause();    // Esc ile kilitten çıkıldı
  });
  document.addEventListener('mousemove', function (e) {
    if (!mouse.active || G.mode !== 'playing') return;
    const k = W / (canvas.getBoundingClientRect().width || W) * mouse.sens;
    mouse.mx = clamp(mouse.mx + (e.movementX || 0) * k, 4 - W / 2, W / 2 - 4);
    mouse.my = clamp(mouse.my - (e.movementY || 0) * k, -MOUSE_R, MOUSE_R);
  });
  canvas.addEventListener('pointerup', touchEnd);
  canvas.addEventListener('pointercancel', touchEnd);
  canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  canvas.addEventListener('wheel', function (e) {      // masaüstü: listelerde tekerlek
    if (G.mode === 'map') { MAP.wheel(e.deltaY); e.preventDefault(); }
    else if (G.mode === 'meta') { G.metaScroll = clamp((G.metaScroll || 0) + e.deltaY, 0, Math.max(0, META.panelHeight(G.metaTab || 0) - 460)); e.preventDefault(); }
    else if (G.mode === 'store') { G.stScroll = clamp((G.stScroll || 0) + e.deltaY, 0, stMaxScroll()); e.preventDefault(); }
    else if (G.mode === 'codex') { G.cdScroll = clamp((G.cdScroll || 0) + e.deltaY, 0, cdxMax()); e.preventDefault(); }
  }, { passive: false });

  document.addEventListener('visibilitychange', function () {
    syncIntroMusic();
    if (document.hidden && G.mode === 'playing' && !cfg.auto) togglePause();
    if (document.hidden && G.mode === 'fort') fortPauseToggle();
  });

  function togglePause() {
    if (G.mode === 'playing') {
      G.mode = 'paused'; mouse.down = false;
      A.stopEngine(); A.setCharging(false); A.setLowHeat(false); A.setWind(0); A.pause();
      unlockPointer();
    } else if (G.mode === 'paused') {
      G.mode = 'playing'; A.resume();
      if (mouse.active) lockPointer();
    }
  }

  // ------------------------------------------------------------ oyun akışı
  function arm(k) {
    if (armed[k]) return;
    armed[k] = true;
    const s = sec(k), tier = Math.floor(k / BOSS_EVERY);      // geçilen her 10 etap bir kademe zorlaştırır
    for (let i = 0; i < s.spawns.length; i++) {
      const sp = s.spawns[i], sz = SIZE[sp.type];
      ents.push({
        type: sp.type, x: sp.x, wy: sp.y, vx: sp.vx || 0, minX: sp.minX, maxX: sp.maxX,
        hw: sz[0], hh: sz[1], hp: NEWHP[sp.type] ? NEWHP[sp.type] + Math.max(0, Math.floor((tier - 5) / 2)) : sp.type === 'turret' ? 2 + Math.min(2, tier) : sp.type === 'ice' ? 1 + Math.min(1, tier) : (sp.type === 'hunter' || sp.type === 'boat') ? 1 + Math.min(1, Math.floor(tier / 2)) : 1,
        vol: tier >= 7 ? 4 : tier >= 3 ? 3 : tier >= 1 ? 2 : 1, up: k >= 50, sub: sp.type === 'sub' ? 1 : 0, subT: hash(sp.x + sp.y * 3) * 4, armed: !!NEWHP[sp.type] || (sp.type === 'boat' && k >= 4) || (sp.type === 'hunter' && k >= 14) || (sp.type === 'skim' && k >= 24),      // 5. etaptan botlar, 15'ten avcılar, 25'ten kayıcılar ateş eder      // kule yaylım ateşi; ileri kademelerde botlar da ateş eder
        cd: 0.7, rate: 2.3 / (1 + 0.08 * tier), hard: 1 + 0.08 * tier,
        flash: 0, ph: hash(sp.y + sp.x) * 6.28, ang: Math.PI / 2, dead: false
      });
      const e = ents[ents.length - 1];
      if (sp.type === 'beam') { e.hw = (sp.maxX - sp.minX) / 2; e.hp = 1e9; e.onT = sp.period * 0.55; e.period = sp.period + 2; e.bph = sp.ph;   // açık süre aynı, kapalı süre +2 sn
        e.on = false; e.warn = false; }
      else if (sp.type === 'whirl') {
        // Aynı rotada aynı boy. Ada varsa yalnızca girdabın bulunduğu kolu ölç.
        const bank = terrain(sp.y, T2);
        const split = bank.IR > bank.IL;
        const lo = split && sp.x > bank.IR ? bank.IR : bank.L;
        const hi = split && sp.x < bank.IL ? bank.IL : bank.R;
        const roll = hash(sp.y * 0.73 + sp.x);
        e.hp = 1e9;
        e.r = k === 3 ? 63 : roll < 0.30 ? 36 : roll > 0.81 && hi - lo >= 232 ? 90 : 63;
        e.x = clamp(sp.x, lo + e.r, hi - e.r);
        e.drift = 0;
      }
      else if (sp.type === 'mini') { e.hp = e.maxHp = 80; e.on = false; e.scr = -40; e.ulti = 0; e.lunge = 0; e.mk = 0; }
      else if (sp.type === 'boss') { e.baseHp = 160 + 75 * tier; e.hp = e.maxHp = e.baseHp; e.kind = tier % 10; e.cd3 = 4.5; e.ulti = 0; e.lunge = 0; e.spin = 0; e.scr = -60; e.on = false; e.flee = false; e.cd = 1.6; e.cd2 = 4; e.arenaEnd = s.arenaEnd; }
    }
    for (let i = 0; i < s.coins.length; i++) {
      const c = s.coins[i];
      coinsL.push({ x: c.x, wy: c.y, v: c.v, ph: hash(c.y) * 6.28 });
    }
  }
  function rearm() { ents.length = 0; coinsL.length = 0; armed = {}; G.boss = null; arm(G.sec); arm(G.sec + 1); }

  // Menü düğmeleri (mantıksal koordinat)
  const BTN = {
    titleNew: { x: 24, y: 365, w: 312, h: 43 }, titleCont: { x: 24, y: 414, w: 312, h: 39 }, titleStore: { x: 24, y: 563, w: 58, h: 64 }, titleMap: { x: 87.5, y: 563, w: 58, h: 64 }, titleQuests: { x: 151, y: 563, w: 58, h: 64 }, titleLb: { x: 214.5, y: 563, w: 58, h: 64 }, titleCodex: { x: 278, y: 563, w: 58, h: 64 }, titleHelp: { x: 54, y: 10, w: 38, h: 38 }, gear: { x: 10, y: 10, w: 38, h: 38 }, titleDaily: { x: 24, y: 460, w: 312, h: 43 }, titleWeekly: { x: 24, y: 510, w: 312, h: 43 }, overShare: { x: 40, y: 540, w: 280, h: 34 },
    overA: { x: 40, y: 398, w: 280, h: 38 }, overB: { x: 40, y: 446, w: 280, h: 38 }, overC: { x: 40, y: 494, w: 280, h: 36 }, pauseGo: { x: 40, y: 246, w: 280, h: 46 }, pauseMenu: { x: 40, y: 302, w: 280, h: 40 },
    mute: { x: W - 48, y: 10, w: 38, h: 38 }, store: { x: 10, y: 10, w: 112, h: 34 }, storeBack: { x: 110, y: 596, w: 140, h: 36 }, storeBuy: { x: 24, y: 596, w: 196, h: 36 }, storeBack2: { x: 230, y: 596, w: 106, h: 36 },
    sensMinus: { x: 76, y: 418, w: 46, h: 36 }, sensPlus: { x: 238, y: 418, w: 46, h: 36 }
  };
  const inBtn = (p, b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;
  function menuAction(p) {
    if (G.mode === 'title') return inBtn(p, BTN.titleNew) ? 'new' : (G.last > 0 && inBtn(p, BTN.titleCont)) ? 'cont-title' : inBtn(p, BTN.titleStore) ? 'store' : inBtn(p, BTN.titleHelp) ? 'help' : inBtn(p, BTN.titleMap) ? 'map' : inBtn(p, BTN.titleQuests) ? 'meta' : inBtn(p, BTN.gear) ? 'settings' : inBtn(p, BTN.titleDaily) ? 'daily' : inBtn(p, BTN.titleWeekly) ? 'weekly' : inBtn(p, BTN.titleLb) ? 'lb' : inBtn(p, BTN.titleCodex) ? 'codex' : null;
    if (G.weekly) return inBtn(p, BTN.overA) ? 'weekly' : inBtn(p, BTN.overB) ? 'menu' : null;      // haftalık bekçi sonucu: paylaşım yok
    if (inBtn(p, BTN.overShare)) return 'share';
    if (G.daily) return inBtn(p, BTN.overA) ? 'daily' : inBtn(p, BTN.overB) ? 'menu' : null;
    if (G.sec > 0 && !G.won) return inBtn(p, BTN.overA) ? 'cont' : inBtn(p, BTN.overB) ? 'new' : inBtn(p, BTN.overC) ? 'menu' : null;
    if (G.won) return inBtn(p, BTN.overA) ? 'endless' : inBtn(p, BTN.overB) ? 'new' : inBtn(p, BTN.overC) ? 'menu' : null;
    return inBtn(p, BTN.overA) ? 'new' : inBtn(p, BTN.overB) ? 'menu' : null;
  }
  // ---- Sayfalar: harita, görevler/madalyalar, ayarlar
  const UI = { W: W, H: H, FONT: FONT, IS_TOUCH: IS_TOUCH, text: text, button: button, dim: dim, coinIcon: coinIcon, glow: glow, fitText: fitText, inBtn: inBtn, store: store };
  const mapSt = () => ({ best: G.best, last: G.last, bossCp: G.bossCp, maxLv: MAXLV, bossEvery: BOSS_EVERY, coins: G.coins,
    stars: (k) => window.META ? META.stars(k) : 0, name: (k) => LV.info(k).name, cost: (k) => k <= 0 ? 0 : contCost(k),
    bossName: (k) => LV.info(k).boss ? BOSS_NAMES[Math.floor(k / BOSS_EVERY) % 10] : null, isBoss: (k) => !!LV.info(k).boss });
  // ---- Kademeli açılma: yeni oyuncuda menü sade başlar, etap bitirdikçe açılır (eski oyuncularda hepsi açık)
  const UNLOCK_AT = { store: freeLoadout ? 0 : 1, meta: 1, map: 2, codex: 2, daily: 3, weekly: 3, lb: 0 };
  const UNLOCK_NAME = { store: 'MAĞAZA', meta: 'GÖREVLER', map: 'HARİTA', codex: 'KARTLAR', daily: 'GÜNÜN ETABI', weekly: 'BUZ ÜSSÜ', lb: 'LİDERLİK' };
  const UNL = { lv: 0, fresh: {} };
  (function () {
    const s = store('bg_unl');
    if (s != null && s !== '') UNL.lv = parseInt(s, 10) || 0;
    else {      // ilk kez: daha önce oynamış herkes tam açık başlar
      const old = G.best > 0 || G.coins > 0 || (parseInt(store('bg_fly') || '0', 10) || 0) > 60 || !!store('bg_fort');
      UNL.lv = old ? 3 : 0; store('bg_unl', String(UNL.lv));
    }
    for (const k of (store('bg_unl_new') || '').split(',')) if (UNLOCK_AT[k]) UNL.fresh[k] = 1;
  })();
  const unlLocked = (k) => !cfg.test && (UNLOCK_AT[k] || 0) > UNL.lv;
  const unlFresh = (k) => !!UNL.fresh[k];
  function unlSeen(k) { if (UNL.fresh[k]) { delete UNL.fresh[k]; store('bg_unl_new', Object.keys(UNL.fresh).join(',')); } }
  function unlSync() {      // menü her çizildiğinde: ilerleme arttıysa yeni düğmeleri aç ve duyur
    const lv = Math.min(3, G.best | 0);
    if (lv <= UNL.lv) return;
    const names = [];
    for (const k in UNLOCK_AT) if (UNLOCK_AT[k] > UNL.lv && UNLOCK_AT[k] <= lv) { UNL.fresh[k] = 1; names.push(UNLOCK_NAME[k]); }
    UNL.lv = lv; store('bg_unl', String(lv)); store('bg_unl_new', Object.keys(UNL.fresh).join(','));
    G.unlNote = { msg: 'YENİ AÇILDI · ' + names.join(', '), t0: G.t, good: true }; A.play('lapDone');
  }
  function unlGate(k) {      // true: kilitli, açma
    if (!unlLocked(k)) { unlSeen(k); return false; }
    G.unlNote = { msg: UNLOCK_NAME[k] + ' · ' + UNLOCK_AT[k] + '. ETABI BİTİRİNCE AÇILIR', t0: G.t, good: false }; A.play('deny');
    return true;
  }
  function openPage(m) {
    if (UNLOCK_AT[m] && unlGate(m)) return;
    if (m === 'map' && !window.MAP) return; if (m === 'meta' && !window.META) return;
    if (m === 'lb') { location.assign('../?liderlik'); return; }
    if (m === 'codex') { G.mode = 'codex'; G.cdSel = null; G.cdScroll = 0; G.drag = null; A.play('click'); return; }
    G.mode = m; G.pageFrom = 'title'; G.metaScroll = 0; G.drag = null; A.play('click');
    if (m === 'map') MAP.open(mapSt());
    if (m === 'lb') lbLoad();
  }
  function closePage() { G.mode = 'title'; G.drag = null; A.play('click'); }
  function mapResult(r) {
    if (!r) return;
    if (r.action === 'close') { closePage(); return; }
    if (r.action === 'start') { if (r.k <= 0) startGame(0); else if (!tryContinue(r.k)) { /* yetersiz altın: harita zaten pasif gösterir */ } }
  }
  function saveSet() { store('bg_set', JSON.stringify(G.set)); A.setMusicLevel(G.set.music); A.setSfxLevel(G.set.sfx); }
  const SET_ROWS = [
    { k: 'music', label: 'MÜZİK', type: 'lvl' }, { k: 'sfx', label: 'EFEKTLER', type: 'lvl' },
    { k: 'vib', label: 'TİTREŞİM', type: 'tog', touch: true }, { k: 'shake', label: 'EKRAN SARSINTISI', type: 'tog' }, { k: 'side', label: 'DÜĞMELER', type: 'side', touch: true },
    { k: 'lowq', label: 'DÜŞÜK GRAFİK (HIZLI)', type: 'tog' }, { k: 'fps', label: 'FPS GÖSTER', type: 'tog' },
    { k: 'cb', label: 'RENK KÖRÜ MODU', type: 'tog' }, { k: 'big', label: 'YAZI BOYUTU', type: 'size' },
    { k: 'lang', label: 'DİL / LANGUAGE', type: 'lang', i18n: true }      // G.set'te tutulmaz: I18N kendi anahtarına (bg_lang) yazar
  ];
  const setRows = () => SET_ROWS.filter((r) => (!r.touch || IS_TOUCH) && (!r.i18n || window.I18N));
  // 9 satır 360×640'a sığsın: satır 42 px, aralık 48 px; 10 satırda (dokunmatik + dil) aralık 44 px
  const setRowY = (i) => 92 + i * (setRows().length > 9 ? 44 : 48);
  const setGeo = (y) => ({ minus: { x: 128, y: y + 8, w: 32, h: 26 }, plus: { x: 288, y: y + 8, w: 32, h: 26 }, bar: { x: 168, y: y + 8, w: 112, h: 26 }, tog: { x: 214, y: y + 5, w: 106, h: 32 } });
  function drawSettings() {
    dim(0.86);
    text('AYARLAR', W / 2, 60, 28, '#ffffff', 'center', 700);
    const rows = setRows();
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i], y = setRowY(i), v = G.set[r.k], g = setGeo(y);
      ctx.fillStyle = 'rgba(8,18,30,0.8)'; ctx.beginPath(); ctx.roundRect(24, y, 312, rows.length > 9 ? 40 : 42, 11); ctx.fill();
      ctx.strokeStyle = 'rgba(190,215,240,0.25)'; ctx.lineWidth = 1; ctx.stroke();
      if (r.type === 'lvl') {
        text(r.label, 40, y + 19, 13.5, '#ffe9b8', 'left', 700);
        text(Math.round(v * 100) + '%', 40, y + 34, 10.5, 'rgba(225,238,250,0.85)', 'left', 700);
        button(g.minus, '−', null, false, v > 0);
        button(g.plus, '+', null, false, v < 1);
        ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(g.bar.x, y + 18, g.bar.w, 6);
        ctx.fillStyle = '#ffd95a'; ctx.fillRect(g.bar.x, y + 18, g.bar.w * v, 6);
      } else {
        text(r.label, 40, y + 26, 13.5, '#ffe9b8', 'left', 700);
        const lb = r.type === 'lang' ? (I18N.lang === 'en' ? 'ENGLISH' : 'TÜRKÇE') : r.type === 'tog' ? (v ? 'AÇIK' : 'KAPALI') : r.type === 'size' ? (v ? 'BÜYÜK' : 'NORMAL') : (v ? 'SAĞDA' : 'SOLDA');
        button(g.tog, lb, null, r.type === 'tog' && !!v, true);
      }
      if (r.k === 'cb' && v) {      // renk körü önizleme: desenli tehlike örneği
        ctx.save(); ctx.beginPath(); ctx.rect(176, y + 9, 28, 24); ctx.clip(); ctx.fillStyle = 'rgba(255,196,40,0.35)'; ctx.fillRect(176, y + 9, 28, 24);
        ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2; ctx.beginPath(); for (let hx = 150; hx < 210; hx += 7) { ctx.moveTo(hx, y + 9); ctx.lineTo(hx + 24, y + 33); } ctx.stroke(); ctx.restore();
      }
    }
    if (window.__bgInstall) button({ x: 24, y: 548, w: 140, h: 36 }, 'ANA EKRANA EKLE', null, true, true);
    button(BTN.storeBack, 'GERİ', null, false, true);
  }
  function settingsTap(p) {
    const rows = setRows();
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i], y = setRowY(i), g = setGeo(y);
      if (r.type === 'lvl') {
        if (inBtn(p, g.minus)) { G.set[r.k] = Math.max(0, Math.round((G.set[r.k] - 0.1) * 10) / 10); saveSet(); A.play('click'); return; }
        if (inBtn(p, g.plus)) { G.set[r.k] = Math.min(1, Math.round((G.set[r.k] + 0.1) * 10) / 10); saveSet(); A.play('click'); return; }
        if (inBtn(p, g.bar)) { G.set[r.k] = Math.round(clamp((p.x - g.bar.x) / g.bar.w, 0, 1) * 10) / 10; saveSet(); A.play('click'); return; }
      } else if (r.type === 'lang') { if (inBtn(p, g.tog)) { I18N.toggle(); A.play('click'); return; }
      } else if (inBtn(p, g.tog)) { G.set[r.k] = G.set[r.k] ? 0 : 1; saveSet(); A.play('click'); if (r.k === 'vib') vib(60); if (r.k === 'lowq') resize(); return; }
    }
    if (window.__bgInstall && inBtn(p, { x: 24, y: 548, w: 140, h: 36 })) { try { window.__bgInstall.prompt(); } catch (_) { } return; }
    if (inBtn(p, BTN.storeBack)) closePage();
  }
  function shareScore() {      // skor kartı üret ve paylaş (ya da indir)
    try {
      const c = document.createElement('canvas'); c.width = 720; c.height = 1280; const x = c.getContext('2d');
      const g = x.createLinearGradient(0, 0, 0, 1280); g.addColorStop(0, '#071a2c'); g.addColorStop(1, '#0c2236'); x.fillStyle = g; x.fillRect(0, 0, 720, 1280);
      for (let i = 0; i < 90; i++) { x.fillStyle = 'rgba(230,240,255,' + (0.3 + hash(i) * 0.6) + ')'; x.fillRect(hash(i * 7.3) * 720, hash(i * 3.1 + 1) * 1280, 3, 3); }
      const T = (s2, yy, size, col, w) => { x.font = (w || 700) + ' ' + size + 'px ' + FONT; x.textAlign = 'center'; x.fillStyle = 'rgba(0,0,0,0.6)'; x.fillText(s2, 362, yy + 3); x.fillStyle = col; x.fillText(s2, 360, yy); };
      T('BUZUL GEÇİDİ', 150, 96, '#ffffff'); T('KRİYO-7 · YAKIT KURYESİ', 200, 30, '#ffcf8a', 500);
      T(G.daily ? 'GÜNÜN ETABI · ' + dailyKey() : G.won ? 'EVE ULAŞTIM!' : 'YOLCULUK BİTTİ', 330, 44, G.won ? '#7dffb0' : '#ffe9b8');
      T(String(G.score).padStart(6, '0'), 470, 150, '#ffffff'); T('PUAN', 520, 30, 'rgba(190,215,240,0.9)', 500);
      T('ETAP ' + (G.sec + 1) + ' / ' + MAXLV, 600, 44, '#ffd95a');
      if (window.COS) { x.save(); x.translate(240, 820); x.scale(7, 7); COS.drawSled(x, G.sled, 3, G.t); x.restore(); COS.drawAvatar(x, G.av, 480, 800, 100, G.t); T(COS.SLEDS[G.sled].name, 960, 34, '#ffffff'); T(COS.AVATARS[G.av].name, 1000, 28, '#ffe9b8', 500); }
      T('EN İYİ  ' + String(G.hi).padStart(6, '0'), 1100, 32, '#ffcf8a', 500);
      T('slmn-core.github.io/buzul-gecidi', 1200, 28, 'rgba(190,215,240,0.8)', 500);
      c.toBlob(function (blob) {
        if (!blob) return;
        const file = new File([blob], 'buzul-gecidi-skor.png', { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) navigator.share({ files: [file], title: 'Buzul Geçidi', text: ((s) => (window.I18N ? I18N.t(s) : s))('Buzul Geçidi’nde ' + G.score + ' puan! Etap ' + (G.sec + 1)) }).catch(NOP);
        else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'buzul-gecidi-skor.png'; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2000); }
      }, 'image/png');
      A.play('buy');
    } catch (_) { A.play('deny'); }
  }
  // ---- Bulut: kayıt birleştirme, skor gönderme, liderlik sayfası
  const cloudOn = () => !!(window.CLOUD && CLOUD.enabled && CLOUD.enabled());
  const pflySave = () => { const o = {}; for (const id in PFLY) o[id] = Math.floor(PFLY[id]); return o; };
  function saveObj() {
    let meta = null; try { meta = JSON.parse(store('bg_meta') || 'null'); } catch (_) { meta = null; }
    return { coins: G.coins, hi: G.hi, best: G.best, fly: Math.floor(G.fly), pfly: pflySave(), bossCp: G.bossCp, sleds: G.ownS.slice(), avs: G.ownA.slice(), sled: G.ownS.includes(G.sled) ? G.sled : +(store('bg_sled') || 0), av: G.ownA.includes(G.av) ? G.av : +(store('bg_av') || 0), meta: meta, updatedAt: parseInt(store('bg_saved_at') || '0', 10) || 0 };
  }
  function applySave(o) {
    if (!o) return;
    G.coins = o.coins | 0; G.hi = o.hi | 0; G.best = o.best | 0; G.fly = +o.fly || 0; G.bossCp = o.bossCp | 0;
    G.ownS = Array.isArray(o.sleds) && o.sleds.length ? o.sleds : [0]; G.ownA = Array.isArray(o.avs) && o.avs.length ? o.avs : [0];
    if (o.sled != null) G.sled = o.sled | 0; if (o.av != null) G.av = o.av | 0;
    if (o.pfly && typeof o.pfly === 'object') { for (const id in o.pfly) PFLY[id] = Math.max(pilotSec(id), +o.pfly[id] || 0); store('bg_pfly', JSON.stringify(PFLY)); }      // pilot rütbe süreleri
    store('bg_coins', String(G.coins)); store('bg_hi', String(G.hi)); store('bg_stage', String(G.best)); store('bg_fly', String(Math.floor(G.fly))); store('bg_bosscp', String(G.bossCp));
    store('bg_sleds', JSON.stringify(G.ownS)); store('bg_avs', JSON.stringify(G.ownA)); store('bg_sled', String(G.sled)); store('bg_av', String(G.av));
    if (o.meta) { store('bg_meta', JSON.stringify(o.meta)); if (window.META) META.init(UI); }
  }
  function cloudPush() { if (!cloudOn() || !CLOUD.user()) return; store('bg_saved_at', String(Date.now())); CLOUD.pushSave(saveObj()); }
  function cloudSync() {      // girişte: bulut + yerel birleşir, ikisine de yazılır
    if (!cloudOn() || !CLOUD.user()) return;
    CLOUD.pullSave().then(function (remote) {
      const merged = CLOUD.merge(saveObj(), remote);
      applySave(merged); store('bg_saved_at', String(Date.now())); CLOUD.pushSave(merged);
      G.toasts.push({ title: 'BULUT KAYDI BİRLEŞTİ', sub: CLOUD.user().name, reward: 0, t: 0 });
    });
  }
  if (window.CLOUD && CLOUD.onChange) CLOUD.onChange(function (u) { if (u) cloudSync(); });
  const LB = { tab: 0, rows: null, busy: false, err: '' };
  function lbLoad() {
    LB.rows = null; LB.err = '';
    if (!cloudOn()) { LB.err = 'offline'; return; }
    LB.busy = true;
    const tab = LB.tab;
    const pr = LB.tab === 2 ? CLOUD.dailyBoard(dailyKey(), 50) : CLOUD.leaderboard(LB.tab === 1 ? 'week' : 'all', 50);
    pr.then(function (rows) { if (LB.tab !== tab) return; LB.err = rows ? '' : 'hata'; LB.rows = rows; LB.busy = false; }).catch(function () { LB.err = 'hata'; LB.busy = false; });
  }
  const LB_TAB = [{ x: 24, y: 76, w: 100, h: 30 }, { x: 130, y: 76, w: 100, h: 30 }, { x: 236, y: 76, w: 100, h: 30 }];
  const LB_BTN = { x: 40, y: 540, w: 280, h: 40 };
  function drawLb() {
    dim(0.86);
    text('LİDERLİK', W / 2, 44, 26, '#ffffff', 'center', 700);
    const names = ['TÜM ZAMANLAR', 'BU HAFTA', 'BUGÜN'];
    for (let q = 0; q < 3; q++) {
      const b = LB_TAB[q], on = LB.tab === q;
      ctx.fillStyle = on ? '#f26a1b' : 'rgba(8,18,30,0.8)'; ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 9); ctx.fill();
      ctx.strokeStyle = on ? 'rgba(255,220,180,0.8)' : 'rgba(190,215,240,0.35)'; ctx.lineWidth = 1.4; ctx.stroke();
      fitText(names[q], b.x + b.w / 2, b.y + 21, 13, b.w - 10, on ? '#ffffff' : 'rgba(225,238,250,0.75)', 700);
    }
    const u = cloudOn() && CLOUD.user();
    if (!cloudOn()) {
      text('Çevrimiçi liderlik yakında.', W / 2, 250, 17, '#ffe9b8', 'center', 700);
      text('Şimdilik kendi rekorların:', W / 2, 280, 13, 'rgba(190,215,240,0.85)', 'center', 500);
      text('EN İYİ PUAN  ' + String(G.hi).padStart(6, '0'), W / 2, 318, 18, '#ffffff', 'center', 700);
      text('EN UZAK ETAP  ' + G.best, W / 2, 346, 15, '#ffcf8a', 'center', 700);
      text('BUGÜNÜN ETABI  ' + (dailyBest() || '—'), W / 2, 372, 15, '#ffcf8a', 'center', 700);
    } else if (LB.busy) text('Yükleniyor…', W / 2, 300, 15, '#ffffff', 'center', 500);
    else if (LB.err) text('Liste alınamadı. Bağlantını kontrol et.', W / 2, 300, 14, '#ff8f80', 'center', 500);
    else if (LB.rows) {
      if (!LB.rows.length) text('Henüz skor yok. İlk sen ol!', W / 2, 300, 15, '#ffe9b8', 'center', 700);
      for (let i = 0; i < Math.min(14, LB.rows.length); i++) {
        const r = LB.rows[i], y = 128 + i * 28;
        if (r.me) { ctx.fillStyle = 'rgba(255,217,90,0.14)'; ctx.fillRect(24, y - 19, 312, 26); }
        text(String(r.rank), 44, y, 13, i < 3 ? '#ffd95a' : 'rgba(190,215,240,0.85)', 'right', 700);
        fitText(r.name || 'Pilot', 60 + 80, y, 13.5, 150, r.me ? '#ffe9b8' : '#ffffff', 700);
        text(String(r.score), 290, y, 13.5, '#ffffff', 'right', 700);
        text('E' + (r.stage + 1), 328, y, 11, 'rgba(190,215,240,0.75)', 'right', 500);
      }
    }
    if (cloudOn() && !u) text('Skorunu kaydetmek için giriş yap.', W / 2, 522, 14, '#ffe9b8', 'center', 500);
    if (cloudOn()) button(LB_BTN, u ? 'ÇIKIŞ YAP · ' + (u.name || '') : 'GOOGLE İLE GİRİŞ YAP', null, !u, true);
    button(BTN.storeBack, 'GERİ', null, false, true);
  }
  function lbTap(p) {
    for (let q = 0; q < 3; q++) if (inBtn(p, LB_TAB[q])) { LB.tab = q; lbLoad(); A.play('click'); return; }
    if (cloudOn() && inBtn(p, LB_BTN)) { if (CLOUD.user()) { CLOUD.signOut(); A.play('click'); } else CLOUD.signIn(); return; }
    if (inBtn(p, BTN.storeBack)) closePage();
  }
  // ---- Koleksiyon sayfası
  const cdxCard = (i) => ({ x: 24 + (i % 3) * 106, y: 110 + Math.floor(i / 3) * 124 - (G.cdScroll || 0), w: 98, h: 116 });
  const cdxMax = () => Math.max(0, Math.ceil(CODEX.length / 3) * 124 - 470);
  function codexPortrait(c, x, y, sc, t) {      // sentetik varlıkla gerçek çizim fonksiyonlarını kullan
    ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
    try {
      if (c.fortPower) fortDrawModule(c.fortPower, 0, 0, 1);
      else if (c.power) { if (window.PICK) PICK.draw(ctx, c.k.slice(3), 0, 0); }
      else if (c.k === 'meteor') { if (window.FOES && FOES.drawMeteor) FOES.drawMeteor(ctx, { r: 13, rot: t, ph: 0 }, 0, 0, t); }
      else if (c.k.indexOf('boss') === 0) FOES.drawBoss(ctx, { type: 'boss', kind: +c.k.slice(4), hp: 10, maxHp: 10, flash: 0, spin: t, ph: 0, ulti: 0, lunge: 0 }, 0, 0, t);
      else if (c.k.indexOf('mini') === 0) { if (window.FOES && FOES.drawMini) FOES.drawMini(ctx, { type: 'mini', mk: +c.k.slice(4), hp: 10, maxHp: 10, flash: 0, spin: t, ph: 0, ulti: 0, lunge: 0 }, 0, 0, t); }
      else {
        const e = { type: c.k, x: 0, wy: P.wy, vx: 60, hw: (SIZE[c.k] || [8, 8])[0], hh: (SIZE[c.k] || [8, 8])[1], hp: 2, cd: 2, rate: 2, hard: 1, flash: 0, ph: 0, ang: Math.PI / 2, vol: 2, armed: true, up: true, sub: 0, charge: 0.6, dead: false, minX: -40, maxX: 40, on: true, warn: false, r: 30, spin: t };
        drawEnt(e, 0, 0);
      }
    } catch (_) { }
    ctx.restore();
  }
  function drawCodex() {
    dim(0.88);
    text('KOLEKSİYON', W / 2, 44, 26, '#ffffff', 'center', 700);
    text(CODEX.length + ' kart', W / 2, 68, 12.5, 'rgba(190,215,240,0.85)', 'center', 500);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 100, W, 486); ctx.clip();
    for (let i = 0; i < CODEX.length; i++) {
      const c = CODEX[i], b = cdxCard(i); if (b.y > 600 || b.y + b.h < 90) continue;
      const boss = c.k.indexOf('boss') === 0, mini = c.k.indexOf('mini') === 0;
      const bg = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
      bg.addColorStop(0, boss ? 'rgba(70,30,60,0.95)' : mini ? 'rgba(60,46,16,0.95)' : 'rgba(18,36,56,0.95)'); bg.addColorStop(1, 'rgba(6,14,24,0.96)');
      ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 10); ctx.fill();
      ctx.strokeStyle = boss ? 'rgba(255,122,209,0.6)' : mini ? 'rgba(255,207,138,0.6)' : 'rgba(190,215,240,0.4)'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.save(); ctx.beginPath(); ctx.roundRect(b.x + 2, b.y + 2, b.w - 4, 70, 9); ctx.clip();
      { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(b.x + b.w / 2, b.y + 38, 34, boss ? '255,122,209' : mini ? '255,200,120' : '110,170,255', 0.18); ctx.restore(); codexPortrait(c, b.x + b.w / 2, b.y + 38, boss ? 0.56 : mini ? 0.9 : c.power ? 1.95 : 1.53, G.t + i); }
      ctx.restore();
      fitText(c.n, b.x + b.w / 2, b.y + 90, 11.5, b.w - 8, '#ffffff', 700);
      text(c.c, b.x + b.w / 2, b.y + 106, 9.5, c.fortPower ? '#8fe9fa' : 'rgba(190,215,240,0.85)', 'center', 500);
      if (CDX.kills[c.k]) { ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.roundRect(b.x + b.w - 30, b.y + 4, 26, 14, 7); ctx.fill(); text('×' + CDX.kills[c.k], b.x + b.w - 17, b.y + 14.5, 9.5, '#ffd95a', 'center', 700); }
    }
    ctx.restore();
    if (cdxMax() > 0) { const f = (G.cdScroll || 0) / cdxMax(); ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(W - 10, 110, 3, 470); ctx.fillStyle = '#ffd95a'; ctx.fillRect(W - 10, 110 + f * 410, 3, 60); }
    button(BTN.storeBack, 'GERİ', null, false, true);
    if (G.cdSel != null) drawCodexDetail(CODEX[G.cdSel]);
  }
  function drawCodexDetail(c) {
    dim(0.7);
    const boss = c.k.indexOf('boss') === 0, mini = c.k.indexOf('mini') === 0, y0 = 90;
    ctx.fillStyle = 'rgba(8,18,30,0.97)'; ctx.beginPath(); ctx.roundRect(22, y0, 316, 470, 16); ctx.fill();
    ctx.strokeStyle = boss ? 'rgba(255,122,209,0.7)' : mini ? 'rgba(255,207,138,0.7)' : 'rgba(190,215,240,0.45)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.save(); ctx.beginPath(); ctx.roundRect(34, y0 + 12, 292, 150, 12); ctx.clip();
    ctx.fillStyle = 'rgba(2,10,20,0.6)'; ctx.fillRect(34, y0 + 12, 292, 150);
    { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(W / 2, y0 + 88, 70, boss ? '255,122,209' : mini ? '255,200,120' : '110,170,255', 0.25); ctx.restore(); codexPortrait(c, W / 2, y0 + 88, boss ? 1.08 : mini ? 1.8 : c.power ? 3.55 : 2.9, G.t); }
    ctx.restore();
    text(c.n, W / 2, y0 + 192, 22, '#ffffff', 'center', 700);
    text(c.c + (!c.power ? '  ·  ' + (c.pts ? c.pts + ' PUAN' : 'PUAN YOK') : ''), W / 2, y0 + 212, 12, boss ? '#ff9fe0' : mini ? '#ffcf8a' : 'rgba(190,215,240,0.85)', 'center', 700);
    if (c.power) { const words = (window.I18N ? I18N.t(c.d) : c.d).split(' '); let line = '', ly = y0 + 250; for (let i = 0; i < words.length; i++) { const tst = line ? line + ' ' + words[i] : words[i]; ctx.font = '500 14px ' + FONT; if (ctx.measureText(tst).width > 280 && line) { text(line, W / 2, ly, 14, '#ffffff', 'center', 500); line = words[i]; ly += 20; } else line = tst; } if (line) text(line, W / 2, ly, 14, '#ffffff', 'center', 500); }
    else {
      const words = (window.I18N ? I18N.t(c.d) : c.d).split(' '); let line = '', ly = y0 + 240;
      for (let i = 0; i < words.length; i++) { const tst = line ? line + ' ' + words[i] : words[i]; ctx.font = '500 13px ' + FONT; if (ctx.measureText(tst).width > 280 && line) { text(line, W / 2, ly, 13, 'rgba(225,238,250,0.92)', 'center', 500); line = words[i]; ly += 18; } else line = tst; }
      if (line) text(line, W / 2, ly, 13, 'rgba(225,238,250,0.92)', 'center', 500);
      const rows = [['SALDIRI', c.atk], ['HIZ', c.spd], ['TEHLİKE', c.dng]], by = y0 + 312;
      for (let r = 0; r < rows.length; r++) {
        text(rows[r][0], 60, by + r * 26, 11.5, '#ffe9b8', 'left', 700);
        for (let q = 0; q < 5; q++) { ctx.fillStyle = q < rows[r][1] ? (r === 2 ? '#ff7a6a' : '#ffd95a') : 'rgba(255,255,255,0.15)'; ctx.beginPath(); ctx.roundRect(150 + q * 30, by + r * 26 - 9, 24, 9, 3); ctx.fill(); }
      }
      text('CAN ' + (c.hp ? c.hp + (boss || mini ? ' (silahına göre artar)' : '') : '—'), 60, by + 82, 11.5, 'rgba(190,215,240,0.85)', 'left', 500);
      text('İLK GÖRÜLDÜĞÜ ETAP: ' + (CDX.seen[c.k] || '—') + '   ·   YENİLEN: ' + (CDX.kills[c.k] || 0), 60, by + 100, 11.5, 'rgba(190,215,240,0.85)', 'left', 500);
    }
    button({ x: 110, y: y0 + 420, w: 140, h: 36 }, 'GERİ', null, true, true);
  }
  function codexTap(p) {
    if (G.cdSel != null) { G.cdSel = null; A.play('click'); return; }
    if (inBtn(p, BTN.storeBack)) { closePage(); return; }
    for (let i = 0; i < CODEX.length; i++) if (inBtn(p, cdxCard(i)) && p.y > 100 && p.y < 586) { G.cdSel = i; A.play('click'); return; }
  }
  // ---- Günlük giriş ödülü: her gün artar (7 günlük döngü), bir gün atlanırsa başa döner
  const GIFT = [20, 30, 45, 60, 80, 110, 150];
  const dayStr = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  function giftCheck() {
    const today = dayStr(new Date()), last = store('bg_glast') || '';
    if (last === today || G.mode !== 'title') return;
    const y = new Date(); y.setDate(y.getDate() - 1);
    const streak = last === dayStr(y) ? (parseInt(store('bg_gstreak') || '0', 10) % 7) + 1 : 1;
    G.gift = { day: streak, reward: GIFT[streak - 1], t: 0, today: today };
  }
  const GIFT_BTN = { x: 70, y: 430, w: 220, h: 44 };
  function giftClaim() {
    const g = G.gift; if (!g || g.t < 0.4) return;
    G.coins += g.reward; store('bg_coins', String(G.coins)); store('bg_glast', g.today); store('bg_gstreak', String(g.day));
    G.gift = null; A.play('buy'); A.play('extraLife'); cloudPush();
  }
  function drawGift() {
    const g = G.gift; g.t += 1 / 60;
    const a = Math.min(1, g.t * 5);
    dim(0.7 * a);
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(8,18,30,0.97)'; ctx.beginPath(); ctx.roundRect(24, 170, 312, 320, 16); ctx.fill();
    ctx.strokeStyle = '#ffd95a'; ctx.lineWidth = 1.6; ctx.stroke();
    text('GÜNLÜK ÖDÜL', W / 2, 206, 24, '#ffffff', 'center', 700);
    text(g.day + '. GÜN · her gün gel, ödül büyüsün', W / 2, 228, 12, 'rgba(190,215,240,0.85)', 'center', 500);
    for (let i = 0; i < 7; i++) {
      const bx = 34 + i * 42, by = 250, got = i < g.day - 1, now = i === g.day - 1;
      ctx.fillStyle = now ? 'rgba(255,217,90,0.25)' : got ? 'rgba(125,255,176,0.12)' : 'rgba(255,255,255,0.06)'; ctx.beginPath(); ctx.roundRect(bx, by, 38, 62, 8); ctx.fill();
      ctx.strokeStyle = now ? '#ffd95a' : got ? 'rgba(125,255,176,0.6)' : 'rgba(190,215,240,0.25)'; ctx.lineWidth = now ? 2 : 1; ctx.stroke();
      text((i + 1) + '. G', bx + 19, by + 14, 9.5, 'rgba(190,215,240,0.85)', 'center', 700);
      coinIcon(bx + 19, by + 32, i === 6 ? 7.5 : 5.5, now ? 0.4 + 0.6 * Math.abs(Math.cos(G.t * 3)) : 1);
      text(String(GIFT[i]), bx + 19, by + 55, 11, got ? '#7dffb0' : '#ffd95a', 'center', 700);
    }
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(W / 2, 370, 60, '255,210,90', 0.3 + 0.1 * Math.sin(G.t * 3)); ctx.restore();
    coinIcon(W / 2 - 34, 368, 12, 0.4 + 0.6 * Math.abs(Math.cos(G.t * 2.5)));
    text('+' + g.reward, W / 2 - 14, 378, 30, '#ffd95a', 'left', 700);
    button(GIFT_BTN, 'AL', null, true, true);
    ctx.restore();
  }
  function toMenu() {      // oyun bittikten sonra ana menüye dön
    G.mode = 'title'; G.boss = null; G.help = false; clearUltis(); shells.length = 0; orbs.length = 0; shots.length = 0;
    mouse.down = false; unlockPointer(); A.stopMusic(); A.stopEngine(); A.setCharging(false); A.setLowHeat(false); A.setWind(0); A.setWeaponCharge(0); A.play('click');
    if (G.sec > 0 && !G.endless && !G.daily && !G.weekly) { G.last = G.sec; store('bg_last', String(G.sec)); }      // çıkılan etap devam noktası olur
    giftCheck();
  }
  // Altın harcayıp k. etabın başından devam et (puan sıfırlanır)
  // altın yetmezse son yenilen bekçinin ardından bedava başla
  const CONTINUE_GEAR = [
    { key: 'wing', name: 'YARDIMCI DRON', detail: 'Sol yanında ateş eder', icon: 'wing', price: 110 },
    { key: 'double', name: 'ÇİFT ATIŞ', detail: 'En az iki namludan ateş', icon: 'pw', price: 90 },
    { key: 'mag', name: 'MIKNATIS', detail: 'Yakındaki altın ve kartları çeker', icon: 'mag', price: 60 },
    { key: 'shield', name: 'BUZ KALKANI', detail: 'Bir darbeyi karşılar', icon: 'sh', price: 70 },
    { key: 'fuel', name: 'YEDEK YAKIT', detail: 'Yakıt %20’ye inince bir kez +35', icon: 'fu', price: 50 }
  ];
  const CONTINUE_SETS = [
    { name: 'HÜCUM SETİ', detail: 'Dron + Çift Atış + Kalkan · Altın Kasası için', keys: ['wing', 'double', 'shield'], price: 230 },
    { name: 'TOPLAYICI SETİ', detail: 'Mıknatıs + Kalkan + Yakıt', keys: ['mag', 'shield', 'fuel'], price: 150 }
  ];
  const continueGear = () => G.continueGear;
  const wingLevel = () => Math.max(G.wing, continueGear()?.wing ? 1 : 0);
  const magLevel = () => Math.max(G.mag, continueGear()?.mag ? 1 : 0);
  const shieldLevel = () => G.shield + Number(!!continueGear()?.shield);
  const wingSides = () => G.wing ? [-1, 1] : [-1];
  const SHOP_ITEMS = [...CONTINUE_GEAR, ...CONTINUE_SETS];
  const SHOP_GO = { x: 24, y: 491, w: 312, h: 44 };
  const SHOP_PLAIN = { x: 24, y: 541, w: 312, h: 39 };
  const shopBtn = (i) => ({ x: 24, y: i < 5 ? 125 + i * 48 : 378 + (i - 5) * 49, w: 312, h: 43 });
  function shopDiscount(set) {
    return CONTINUE_GEAR.filter(item => set.keys.includes(item.key)).reduce((sum, item) => sum + item.price, 0) - set.price;
  }
  function shopCost() {
    const chosen = G.shopSelection;
    const items = CONTINUE_GEAR.reduce((sum, item) => sum + (chosen.has(item.key) ? item.price : 0), 0);
    const discount = Math.max(0, ...CONTINUE_SETS.map(set => set.keys.every(key => chosen.has(key)) ? shopDiscount(set) : 0));
    return contCost(G.shopK) + items - discount;
  }
  function shopBack() {
    G.mode = G.shopFrom || 'title';
    G.drag = null;
    A.play('click');
  }
  function shopToggle(i) {
    const item = SHOP_ITEMS[i];
    const keys = item.keys || [item.key];
    const selected = keys.every(key => G.shopSelection.has(key));
    for (const key of keys) {
      if (selected) G.shopSelection.delete(key);
      else G.shopSelection.add(key);
    }
    A.play('click');
  }
  function shopPick(armed) {
    if (G.mode !== 'shop') return;
    const equipped = armed && G.shopSelection.size > 0;
    const cost = equipped ? shopCost() : contCost(G.shopK);
    if ((armed && !equipped) || G.coins < cost) { G.deny = 0.5; A.play('deny'); return; }
    const gear = equipped ? Object.fromEntries([...G.shopSelection].map(key => [key, true])) : null;
    const stage = G.shopK;
    G.coins -= cost;
    store('bg_coins', String(G.coins));
    startGame(stage);
    G.continueGear = gear;
    if (gear) { A.play('powerUp'); pop(P.x, P.wy + 40, 'EKİPMAN HAZIR', '#ffcf8a'); }
    cloudPush();
  }
  function shopPointer(p, isMouse) {
    if (inBtn(p, BTN.storeBack)) { shopBack(); return; }
    const i = SHOP_ITEMS.findIndex((_, index) => inBtn(p, shopBtn(index)));
    if (i >= 0) { G.shopFocus = -1; shopToggle(i); return; }
    const armed = inBtn(p, SHOP_GO);
    if (armed || inBtn(p, SHOP_PLAIN)) {
      if (isMouse) mouse.active = true;
      shopPick(armed);
    }
  }
  function shopPad(hit) {
    if (hit[1]) { shopBack(); return; }
    if (hit[12] || hit[13]) G.shopFocus = clamp(G.shopFocus + (hit[12] ? -1 : 1), 0, SHOP_ITEMS.length - 1);
    if (hit[0]) { G.shopFocus = Math.max(0, G.shopFocus); shopToggle(G.shopFocus); }
    if (hit[9]) shopPick(true);
    if (hit[3]) shopPick(false);
  }
  function drawShop() {
    dim(0.89);
    text('DEVAM · ETAP ' + (G.shopK + 1), W / 2, 51, 30, '#f2f8ff', 'center', 700);
    text(G.coins + ' ALTIN', W / 2, 78, 16, '#ffda79', 'center', 700);
    text('EKİPMAN · TUR BOYUNCA', W / 2, 111, 13, '#a8cce4', 'center', 700);
    for (const [i, item] of SHOP_ITEMS.entries()) {
      const b = shopBtn(i), isSet = !!item.keys;
      const selected = (item.keys || [item.key]).every(key => G.shopSelection.has(key));
      titleButtonFace(b, selected ? 'ice' : isSet ? 'gold' : 'navy');
      if (G.shopFocus === i) {
        ctx.strokeStyle = '#fff0b2'; ctx.lineWidth = 1.5;
        ctx.strokeRect(b.x + 4, b.y + 4, b.w - 8, b.h - 8);
      }
      if (item.icon && window.PICK && PICK.has(item.icon)) PICK.draw(ctx, item.icon, b.x + 24, b.y + 21, 0.72);
      if (isSet) coinIcon(b.x + 24, b.y + 21, 7, 1);
      fitText(item.name, W / 2, b.y + 18, 15, 200, '#f3faff', 700);
      fitText(item.detail, W / 2, b.y + 34, 11, 208, '#b8d3e7', 500);
      text((selected ? '✓ ' : '') + item.price, b.x + b.w - 14, b.y + 25, 14, '#ffdc86', 'right', 700);
    }
    const total = shopCost(), base = contCost(G.shopK);
    text('HAZIR SETLER', W / 2, 365, 13, '#ffda79', 'center', 700);
    const can = G.shopSelection.size > 0 && G.coins >= total;
    button(SHOP_GO, total + ' ALTINLA DEVAM ET', G.shopSelection.size ? 'Etap bedeli ' + base + ' + ekipman ' + (total - base) : 'Ekipman veya set seç', true, can,
      G.deny > 0 && !can ? Math.sin(G.deny * 60) * 2 : 0);
    button(SHOP_PLAIN, 'EKİPMANSIZ DEVAM', base ? base + ' altın' : 'BEDAVA', false, G.coins >= base);
    button(BTN.storeBack, 'GERİ', null, false, true);
  }
  function contK(k) { return G.coins >= contCost(k) || G.bossCp < 1 ? k : Math.min(k, G.bossCp); }
  function tryContinue(k) {
    k = contK(k);
    const cost = contCost(k);
    if (k < 1 || G.coins < cost) { G.deny = 0.5; A.play('deny'); return false; }
    A.play('click');
    G.shopK = k; G.shopFrom = G.mode; G.mode = 'shop';      // devam öncesi: silahlı mı silahsız mı
    G.shopSelection = new Set(); G.shopFocus = -1;
    mouse.down = false;
    return true;
  }

  // ---- Mağaza: altınla kızak ve avatar
  const STORE_TAB = [{ x: 24, y: 76, w: 150, h: 30 }, { x: 186, y: 76, w: 150, h: 30 }];
  const storeCard = (i) => ({ x: 24 + (i % 2) * 162, y: 114 + Math.floor(i / 2) * 134 - (G.stScroll || 0), w: 150, h: 126 });
  const stMaxScroll = () => Math.max(0, Math.ceil(storeList().length / 2) * 134 - 402);
  function stScrollTo(i) { const top = 114 + Math.floor(i / 2) * 134, sc = G.stScroll || 0; if (top - sc < 114) G.stScroll = Math.max(0, top - 114); else if (top + 126 - sc > 516) G.stScroll = Math.min(stMaxScroll(), top + 126 - 516); }
  const stInfo = (i) => (G.stTab === 2 ? TRAILS.map((t) => ({ req: 1, tags: ['MOTOR İZİ'], pa: t.desc })) : G.stTab ? PILOT_INFO : SHIP_INFO)[storeCatalog().indexOf(storeList()[i])] || { req: 1, tags: [], pa: '' };
  const stLocked = (i, it) => !stOwned(it) && pilotLevel() < stInfo(i).req;
  const storeCatalog = () => G.stTab === 2 ? TRAILS : window.COS ? (G.stTab ? COS.AVATARS : COS.SLEDS) : [];
  const storeList = () => G.stOwnedOnly ? storeCatalog().filter(stOwned) : storeCatalog();
  const stOwnList = () => [G.ownS, G.ownA, G.ownT][G.stTab];
  const stCurId = () => [G.sled, G.av, G.trail][G.stTab];
  const stOwned = (it) => ((testLoadout || freeLoadout) && G.stTab < 2) || stOwnList().includes(it.id);
  const stEquipped = () => { const L = storeList(), c = stCurId(); for (let i = 0; i < L.length; i++) if (L[i].id === c) return i; return 0; };
  const stFocusBuy = () => { const it = storeList()[G.stCur]; return it && !stOwned(it) ? it : null; };      // odaktaki alınmamış ürün: satın al düğmesi görünür
  function unlockAll() {      // test: tüm gemi ve pilotlar açılır
    if (!window.COS || testLoadout) return;
    G.ownS = COS.SLEDS.map((x) => x.id); G.ownA = COS.AVATARS.map((x) => x.id);
    store('bg_sleds', JSON.stringify(G.ownS)); store('bg_avs', JSON.stringify(G.ownA));
    G.toasts.push({ title: 'TEST · TÜM GEMİ VE PİLOTLAR AÇILDI', sub: '', reward: 0, t: 0 }); A.play('lapDone');
  }
  function openStore(tab) { if (unlGate('store')) return; G.stOwnedOnly = tab != null; G.stTab = tab ?? Math.min(G.stTab || 0, 1); G.mode = 'store'; G.stCur = stEquipped(); G.stKb = false; G.stScroll = 0; stScrollTo(G.stCur); A.play('click'); }
  function closeStore() { G.stOwnedOnly = false; G.mode = 'title'; }
  function storeTab(q) { if (G.stTab !== q) { G.stTab = q; G.stCur = stEquipped(); G.stScroll = 0; stScrollTo(G.stCur); A.play('click'); } }
  function stEquip(it) { if (G.stTab === 2) { G.trail = it.id; store('bg_trail', String(it.id)); } else if (G.stTab) { G.av = it.id; if (G.ownA.includes(it.id)) store('bg_av', String(it.id)); } else { G.sled = it.id; if (G.ownS.includes(it.id)) store('bg_sled', String(it.id)); } }
  function storePick(i) {      // karta dokunmak: sahipsen kuşanır, değilse sadece seçer (satın almaz)
    const it = storeList()[i];
    if (!it) return;
    G.stCur = i;
    if (stOwned(it)) { stEquip(it); A.play('powerUp'); } else A.play('click');
  }
  function storeBuy() {
    const it = stFocusBuy();
    if (!it) return;
    if (stLocked(G.stCur, it) || G.coins < it.price) { G.deny = 0.5; G.stDeny = G.stCur; A.play('deny'); return; }
    G.coins -= it.price; store('bg_coins', String(G.coins));
    const own = stOwnList();
    own.push(it.id); store(['bg_sleds', 'bg_avs', 'bg_trails'][G.stTab], JSON.stringify(own));
    stEquip(it); G.stBuyT = 0; A.play('buy'); A.play('extraLife');
    if (window.META) metaNote(META.on('buy', { kind: ['ship', 'pilot', 'trail'][G.stTab], id: it.id })); cloudPush();
  }
  function storeKey(code) {      // klavye / kol: oklar gezinir, Enter alır ya da seçer, Q/E sekme, Esc geri
    const n = storeList().length;
    G.stKb = true;
    if (code === 'left') G.stCur = Math.max(0, G.stCur - 1);
    else if (code === 'right') G.stCur = Math.min(n - 1, G.stCur + 1);
    else if (code === 'up') G.stCur = Math.max(0, G.stCur - 2);
    else if (code === 'down') G.stCur = Math.min(n - 1, G.stCur + 2);
    else if (code === 'pick') { if (stFocusBuy()) storeBuy(); else storePick(G.stCur); }
    else if (code === 'tab0') storeTab(0);
    else if (code === 'tab1') storeTab(1);
    else if (code === 'back') closeStore();
    stScrollTo(G.stCur);
  }
  function fitText(s, x, y, size, maxW, color, weight) {
    const ts = txtScale();      // büyük yazıda da kutuya sığar
    ctx.font = (weight || 700) + ' ' + (size * ts) + 'px ' + FONT;
    const w = ctx.measureText(s).width;
    text(s, x, y, w > maxW ? Math.max(7 / ts, size * maxW / w) : size, color, 'center', weight);
  }
  function drawStore() {
    dim(0.86);
    text(G.stOwnedOnly ? 'HANGAR' : 'MAĞAZA', W / 2, 36, 26, '#ffffff', 'center', 700);
    coinIcon(24 + 6, 58, 5, 1); text(G.coins + ' altın', 24 + 14, 63, 14, '#ffd95a', 'left', 700);
    {      // pilot seviyesi ve ilerleme
      const lv = pilotLevel(), bx = 196, bw = 140;
      text('PİLOT SV ' + lv + (lv >= LV_MIN.length ? ' · EN ÜST' : ''), bx + bw, 58, 12, '#ffe9b8', 'right', 700);
      ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(bx, 63, bw, 4);
      ctx.fillStyle = '#ffd95a'; ctx.fillRect(bx, 63, bw * lvProgress(), 4);
    }
    for (let q = 0; q < 2; q++) {
      const b = STORE_TAB[q], on = G.stTab === q;
      ctx.fillStyle = on ? '#f26a1b' : 'rgba(8,18,30,0.8)'; ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 9); ctx.fill();
      ctx.strokeStyle = on ? 'rgba(255,220,180,0.8)' : 'rgba(190,215,240,0.35)'; ctx.lineWidth = 1.4; ctx.stroke();
      text(['GEMİLER', 'PİLOTLAR'][q], b.x + b.w / 2, b.y + 21, 15, on ? '#ffffff' : 'rgba(225,238,250,0.75)', 'center', 700);
    }
    const L = storeList(), cur = stCurId();
    if (!L.length) text('Yükleniyor…', W / 2, 320, 15, '#ffffff', 'center', 500);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 110, W, 406); ctx.clip();
    for (let i = 0; i < L.length; i++) {
      if (storeCard(i).y > 520 || storeCard(i).y + 126 < 110) continue;
      const it = L[i], c = storeCard(i), has = stOwned(it), sel = cur === it.id, can = G.coins >= it.price, lock = stLocked(i, it);
      const sh = G.deny > 0 && G.stDeny === i ? Math.sin(G.deny * 60) * 3 : 0, x = c.x + sh, px = x + c.w / 2, py = c.y + 48;
      const bg = ctx.createLinearGradient(0, c.y, 0, c.y + c.h);
      bg.addColorStop(0, sel ? 'rgba(70,46,16,0.96)' : 'rgba(18,36,56,0.94)'); bg.addColorStop(1, sel ? 'rgba(28,16,6,0.96)' : 'rgba(6,14,24,0.94)');
      ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(x, c.y, c.w, c.h, 12); ctx.fill();
      ctx.save(); ctx.beginPath(); ctx.roundRect(x + 2, c.y + 2, c.w - 4, c.h - 4, 10); ctx.clip();
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(px, py, 48, sel ? '255,200,90' : has ? '110,230,170' : '110,170,255', sel ? 0.28 : 0.16); ctx.restore();
      if (G.stTab === 2) {      // iz önizlemesi: gemi + akan iz parçacıkları
        for (let q = 0; q < 14; q++) {
          const f = ((G.t * 0.9 + q / 14 + i * 0.13) % 1), tr = TRAILS[it.id], col = tr.col ? tr.col[q % tr.col.length] : 'hsl(' + ((q * 26 + G.t * 120) % 360) + ',100%,70%)';
          const big = it.id === 4 ? 1.5 : it.id === 5 ? 1.3 : 1;
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - f; ctx.fillStyle = col;
          ctx.beginPath(); ctx.arc(px + Math.sin(q * 2.3 + G.t * 3) * 7 * f * big, py + 12 + f * 44, (3.6 - f * 2.2) * big, 0, 6.3); ctx.fill(); ctx.restore();
        }
        if (window.COS) { ctx.save(); ctx.translate(px, py - 6); ctx.scale(1.5, 1.5); COS.drawSled(ctx, G.sled, 0, G.t); ctx.restore(); }
      }
      else if (G.stTab) COS.drawAvatar(ctx, it.id, px, py, 38, G.t + i * 0.7);
      else {
        const tr = SHIP_TRAIL[it.id] || SHIP_TRAIL[0];
        for (let q = 0; q < 10; q++) {      // geminin kendi motor izi
          const f = ((G.t * 1.1 + q / 10 + i * 0.13) % 1), col = tr.col ? tr.col[q % tr.col.length] : 'hsl(' + ((q * 36 + G.t * 120) % 360) + ',100%,70%)';
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (1 - f) * 0.9; ctx.fillStyle = col;
          ctx.beginPath(); ctx.arc(px + Math.sin(q * 2.3 + G.t * 3) * 5 * f * tr.big, py + 26 + f * 30, (2.8 - f * 1.8) * tr.big, 0, 6.3); ctx.fill(); ctx.restore();
        }
        ctx.translate(px, py + 2); ctx.scale(2.1, 2.1);
        COS.drawSled(ctx, it.id, sel ? Math.floor(G.t / 1.3) % 4 : 0, G.t + i * 0.7);      // seçili kızak güç kademelerini sırayla gösterir
      }
      ctx.restore();
      if (sel && G.stBuyT < 1.2) {      // satın alma parıltısı
        const k = G.stBuyT / 1.2;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = 'rgba(255,230,150,' + (1 - k) + ')'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(px, py, 20 + 60 * k, 0, 6.3); ctx.stroke(); ctx.restore();
      }
      const kb = G.stCur === i && !sel;
      ctx.strokeStyle = kb ? '#ffffff' : sel ? '#ffd95a' : has ? 'rgba(125,255,176,0.55)' : 'rgba(190,215,240,0.3)';
      ctx.lineWidth = sel || kb ? 2.4 : 1.3; ctx.beginPath(); ctx.roundRect(x, c.y, c.w, c.h, 12); ctx.stroke();
      if (kb && !has) { ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.beginPath(); ctx.roundRect(x, c.y, c.w, c.h, 12); ctx.fill(); }
      if (lock) {      // kilitli: karart, kilit simgesi
        ctx.fillStyle = 'rgba(4,10,18,0.55)'; ctx.beginPath(); ctx.roundRect(x, c.y, c.w, c.h, 12); ctx.fill();
        ctx.strokeStyle = '#c9d6e4'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(px, py - 4, 6, Math.PI, 0); ctx.stroke();
        ctx.fillStyle = '#c9d6e4'; ctx.fillRect(px - 8, py - 4, 16, 12); ctx.fillStyle = '#26323f'; ctx.fillRect(px - 1, py, 2, 5);
      }
      fitText(it.name, px, c.y + 101, 14, c.w - 12, lock ? 'rgba(225,238,250,0.6)' : '#ffffff', 700);
      if (G.stTab === 1 && has) { rankPips(x + 13, c.y + 13, pilotRank(it.id), rankProg(it.id), 3.4); }      // pilot rütbesi: 3 nokta + ilerleme
      if (sel) text('SEÇİLİ', px, c.y + 118, 12.5, '#7dffb0', 'center', 700);
      else if (has) text('SEÇ', px, c.y + 118, 12.5, '#ffe9b8', 'center', 700);
      else {      // fiyat her zaman görünür; kilitliyse soluk ve sağ üstte seviye rozeti
        coinIcon(px - 20, c.y + 114, 4.5, 1); text(String(it.price), px - 12, c.y + 118.5, 13.5, lock ? 'rgba(255,217,90,0.55)' : can ? '#ffd95a' : '#ff8f80', 'left', 700);
        if (lock) { const lb = 'SV ' + stInfo(i).req; ctx.font = '700 10px ' + FONT; const lw = ctx.measureText(lb).width + 14; ctx.fillStyle = 'rgba(255,217,90,0.18)'; ctx.beginPath(); ctx.roundRect(x + c.w - lw - 6, c.y + 6, lw, 16, 8); ctx.fill(); text(lb, x + c.w - 6 - lw / 2, c.y + 18, 10, '#ffe9b8', 'center', 700); }
      }
    }
    ctx.restore();
    if (stMaxScroll() > 0) { const f = (G.stScroll || 0) / stMaxScroll(); ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(W - 10, 114, 3, 400); ctx.fillStyle = '#ffd95a'; ctx.fillRect(W - 10, 114 + f * 340, 3, 60); }
    if (L[G.stCur]) {      // ayrıntı paneli: rol etiketleri, özel yaylım, artı
      const inf = stInfo(G.stCur), y0 = 520;
      ctx.fillStyle = 'rgba(8,18,30,0.85)'; ctx.beginPath(); ctx.roundRect(24, y0, 312, 68, 10); ctx.fill();
      ctx.strokeStyle = 'rgba(190,215,240,0.25)'; ctx.lineWidth = 1; ctx.stroke();
      let tx = 32;
      for (let q = 0; q < inf.tags.length; q++) {
        ctx.font = '700 10.5px ' + FONT; const tw = ctx.measureText(inf.tags[q]).width + 12;
        ctx.fillStyle = G.stTab === 2 ? 'rgba(90,220,200,0.3)' : G.stTab ? 'rgba(160,120,255,0.3)' : 'rgba(255,140,60,0.3)'; ctx.beginPath(); ctx.roundRect(tx, y0 + 7, tw, 16, 8); ctx.fill();
        text(inf.tags[q], tx + tw / 2, y0 + 19, 10.5, '#ffffff', 'center', 700); tx += tw + 5;
      }
      if (G.stTab === 2) { fitText(inf.pa, W / 2, y0 + 44, 13, 300, '#e6fff8', 700); }
      else if (!G.stTab) { fitText('ÖZEL: ' + inf.sp, W / 2, y0 + 40, 12, 300, '#ffe9b8', 700); fitText('ARTI: ' + inf.pa, W / 2, y0 + 58, 12, 300, 'rgba(190,215,240,0.9)', 500); }
      else {
        const pid = L[G.stCur].id, rk = pilotRank(pid), ri = pilotInfoAt(storeCatalog().indexOf(L[G.stCur]), rk), nx = rankNextMin(pid);
        const rl = 'RÜTBE ' + rk + ' · ' + (rk >= 3 ? 'EN ÜST' : 'sonraki rütbe ' + nx + ' dk');
        ctx.font = '700 ' + (10.5 * txtScale()) + 'px ' + FONT; const rw = ctx.measureText(rl).width;
        rankPips(W - 34 - rw - 26, y0 + 15, rk, null, 3);
        text(rl, W - 34, y0 + 19, 10.5, '#ffe9b8', 'right', 700);
        fitText('YETENEK: ' + ri.pa, W / 2, y0 + 40, 12, 300, '#e6dcff', 700);
        fitText('+ ' + (ri.pa2 || '') + (rk < 3 && RANK_GAIN[pid] && RANK_GAIN[pid][rk] ? '   ·   R' + (rk + 1) + ': ' + RANK_GAIN[pid][rk] : ''), W / 2, y0 + 58, 12, 300, '#e6dcff', 700);
      }
    }
    const fb = stFocusBuy();
    if (fb) {
      const lk = stLocked(G.stCur, fb), can = !lk && G.coins >= fb.price, sh = G.deny > 0 ? Math.sin(G.deny * 60) * 3 : 0;
      button(BTN.storeBuy, lk ? 'KİLİTLİ' : 'SATIN AL', lk ? 'SV ' + stInfo(G.stCur).req : fb.price + ' altın', true, can, can ? 0 : sh);
      button(BTN.storeBack2, 'GERİ', null, false, true);
    } else button(BTN.storeBack, 'GERİ', null, false, true);
  }
  function drawStoreBtn() {      // ana menü sol üst: mağaza düğmesi + seçili avatar
    const b = BTN.store, pulse = 0.55 + 0.25 * Math.sin(G.t * 3);
    ctx.fillStyle = 'rgba(8,18,30,0.75)'; ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(255,217,90,' + pulse + ')'; ctx.lineWidth = 1.4; ctx.stroke();
    if (window.COS) COS.drawAvatar(ctx, G.av, b.x + 17, b.y + b.h / 2, 13, G.t);
    text('MAĞAZA', b.x + 35, b.y + 23, 15, '#ffe9b8', 'left', 700);
    text('PİLOT SV ' + pilotLevel(), b.x + 2, b.y + b.h + 15, 11, '#ffe9b8', 'left', 700);
    ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(b.x + 2, b.y + b.h + 20, b.w - 4, 3);
    ctx.fillStyle = '#ffd95a'; ctx.fillRect(b.x + 2, b.y + b.h + 20, (b.w - 4) * lvProgress(), 3);
  }

  function setBanner(k) {
    const loop = Math.floor(k / NSEC);
    G.banner.t = 0;
    G.banner.a = 'ETAP ' + (k + 1);
    G.banner.b = LV.info(k).name;
    rollEvent(k); G.banner.c = G.ev ? EV_NAMES[G.ev.k] : '';
  }

  // Günün etabı: herkes için aynı tohumla üretilen tek etap, gün içinde en iyi skor saklanır
  const dailyKey = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const dailySeed = () => { const k = dailyKey(); let h = 0; for (let i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) >>> 0; return h % 100000 + 1; };
  const dailyStage = () => { let k = 4 + dailySeed() % 36; if (k % BOSS_EVERY === BOSS_EVERY - 1) k++; return k; };
  const dailyBest = () => parseInt(store('bg_daily_' + dailyKey()) || '0', 10) || 0;
  const DAILY_LEN = 5;      // günün etabı: art arda 5 etap (tek günler; çift günler Buz Kalesi)
  function startEndless() { startGame(MAXLV); G.endless = true; G.last = 0; store('bg_last', '0'); pop(P.x, P.wy + 60, 'SONSUZ MOD', '#ff9fe0'); G.banner.a = 'SONSUZ MOD · ETAP ' + (MAXLV + 1); }
  // Günün etabı öncesi destek: makul altınla başlangıç takviyesi
  const BOOSTS = [{ k: 'sh', n: 'KALKAN', d: 'Bir darbeyi emer', c: 40 }, { k: 'wing', n: 'YARDIMCI DRONLAR', d: '1. kademe dronla başla', c: 60 },
    { k: 'nk', n: 'EKSTRA FIRTINA', d: 'Beklemeden ikinci bir buz fırtınası', c: 50 }, { k: 'pw', n: 'SİLAH +4', d: '4. kademe silahla başla', c: 70 }];
  const boostBtn = (i) => ({ x: 24, y: 150 + i * 62, w: 312, h: 54 });
  const DS_GO = { x: 24, y: 420, w: 312, h: 48 }, DS_BACK = { x: 110, y: 482, w: 140, h: 36 };
  const dsTotal = () => BOOSTS.reduce((a, b) => a + (G.dsel[b.k] ? b.c : 0), 0);
  function startDaily() { G.mode = 'dshop'; G.dsel = G.dsel || {}; A.play('click'); }
  function dsToggle(i) { const b = BOOSTS[i]; G.dsel[b.k] = !G.dsel[b.k]; if (dsTotal() > G.coins) { G.dsel[b.k] = false; G.deny = 0.5; A.play('deny'); return; } A.play('click'); }
  function beginDaily() {
    const tot = dsTotal(); if (tot > G.coins) { G.deny = 0.5; A.play('deny'); return; }
    G.coins -= tot; store('bg_coins', String(G.coins));
    const sel = Object.assign({}, G.dsel);
    startGame(dailyStage(), true); G.dailyGates = 0; pop(P.x, P.wy + 60, 'GÜNÜN ETABI · ' + DAILY_LEN + ' ETAP', '#ffd95a');
    if (sel.sh) G.shield = Math.max(G.shield, 1);
    if (sel.wing) G.wing = Math.max(G.wing, 1);
    if (sel.nk) G.nukeBank = 1;
    if (sel.pw) G.power = G.powerBase = Math.max(G.power, 4);
    if (tot) A.play('powerUp');
  }
  function drawDShop() {
    dim(0.86);
    text('GÜNÜN ETABI', W / 2, 60, 28, '#ffffff', 'center', 700);
    text(DAILY_LEN + ' etap · herkese aynı · istersen takviye al', W / 2, 86, 12.5, 'rgba(190,215,240,0.85)', 'center', 500);
    coinIcon(W / 2 - 34, 117, 5.5, 1); text(G.coins + ' altın', W / 2 - 24, 122, 14, '#ffd95a', 'left', 700);
    for (let i = 0; i < BOOSTS.length; i++) {
      const b = BOOSTS[i], r = boostBtn(i), on = !!G.dsel[b.k];
      ctx.fillStyle = on ? 'rgba(60,46,16,0.95)' : 'rgba(8,18,30,0.85)'; ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 12); ctx.fill();
      ctx.strokeStyle = on ? '#ffd95a' : 'rgba(190,215,240,0.3)'; ctx.lineWidth = on ? 2 : 1.2; ctx.stroke();
      if (window.PICK) PICK.draw(ctx, b.k === 'nk' ? 'gh' : b.k, r.x + 30, r.y + r.h / 2, 1.1);
      if (b.k === 'nk' && window.PICK) { ctx.fillStyle = 'rgba(8,18,30,0.92)'; ctx.beginPath(); ctx.arc(r.x + 30, r.y + r.h / 2, 13, 0, 6.3); ctx.fill(); ctx.fillStyle = '#7dffb0'; for (let q = 0; q < 3; q++) { const an = q * 2.094 - Math.PI / 2; ctx.beginPath(); ctx.moveTo(r.x + 30, r.y + r.h / 2); ctx.arc(r.x + 30, r.y + r.h / 2, 10, an - 0.45, an + 0.45); ctx.closePath(); ctx.fill(); } }
      text(b.n, r.x + 60, r.y + 24, 15, '#ffffff', 'left', 700);
      text(b.d, r.x + 60, r.y + 42, 11.5, 'rgba(190,215,240,0.85)', 'left', 500);
      coinIcon(r.x + r.w - 62, r.y + 22, 4.5, 1); text(String(b.c), r.x + r.w - 54, r.y + 26.5, 13, '#ffd95a', 'left', 700);
      ctx.strokeStyle = on ? '#7dffb0' : 'rgba(190,215,240,0.4)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(r.x + r.w - 36, r.y + 30, 18, 18, 4); ctx.stroke();
      if (on) { ctx.beginPath(); ctx.moveTo(r.x + r.w - 32, r.y + 39); ctx.lineTo(r.x + r.w - 28, r.y + 44); ctx.lineTo(r.x + r.w - 21, r.y + 34); ctx.stroke(); }
    }
    const tot = dsTotal(), sh = G.deny > 0 ? Math.sin(G.deny * 60) * 3 : 0;
    button(DS_GO, 'BAŞLA', tot ? tot + ' altın' : 'TAKVİYESİZ', true, true, sh);
    button(DS_BACK, 'GERİ', null, false, true);
  }
  function endDaily(done) {
    G.dailyDone = done; G.mode = 'gameover'; G.overT = 0; G.won = false;
    if (G.score > dailyBest()) { store('bg_daily_' + dailyKey(), String(G.score)); G.newHi = true; } else G.newHi = false;
    if (window.META) metaNote(META.on('daily', { score: G.score, done: done }));
    if (window.CLOUD && CLOUD.enabled && CLOUD.enabled()) CLOUD.submitDaily({ day: dailyKey(), score: G.score, stage: G.sec });
    A.stopMusic(); A.stopEngine(); A.play(done ? 'lapDone' : 'playerDie'); mouse.down = false; unlockPointer();
  }
  // Haftalık bekçi meydan okuması: ISO hafta → bekçi türü; doğrudan o bekçinin arenasında, silah 10 + 1 dron, 3 gemi; süre = indirme süresi
  const WK_POWER = 10;
  const weekKey = () => {      // ISO yıl-hafta: '2026-49'
    const d = new Date(); const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const wd = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - wd);
    const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)), wn = Math.ceil(((t - y0) / 864e5 + 1) / 7);
    return t.getUTCFullYear() + '-' + String(wn).padStart(2, '0');
  };
  const weekKind = () => { const k = weekKey(); let h = 0; for (let i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) >>> 0; return h % 10; };
  const weekBest = () => parseInt(store('bg_wk_' + weekKey()) || '0', 10) || 0;      // en iyi süre (ms), 0 = yok
  const wkFmt = (ms) => (ms / 1000).toFixed(2).replace('.', ',') + ' sn';
  // Bulut: günlük tabloyu kullanır; tablo yalnız YYYY-AA-GG kabul ettiği için hafta, gerçek günlerle çakışmayan 9xxx yılına kodlanır
  const weekCloudDay = () => { const p = weekKey().split('-'), d = new Date(Date.UTC(9000 + (+p[0] - 2000), 0, 1 + (+p[1] - 1) * 7)); return d.toISOString().slice(0, 10); };
  function startWeekly() {
    const kind = weekKind(), k = kind * BOSS_EVERY + BOSS_EVERY - 1, keepLast = G.last;
    startGame(k);
    G.last = keepLast; store('bg_last', String(keepLast));      // devam noktası bozulmasın
    let by = sec(k).gateY - 4000; { const sp = sec(k).spawns; for (let i = 0; i < sp.length; i++) if (sp[i].type === 'boss') { by = sp[i].y; break; } }
    const y = by - 900, t = terrain(y, T1);
    P.wy = y; P.x = (t.L + t.R) / 2; G.checkpoint = y; mouse.mx = P.x - W / 2;
    rearm();
    G.weekly = true; G.wkOn = false; G.wkT = 0; G.wkKind = kind; G.cheated = true;      // ilerleme, rekor ve etap kaydı etkilenmez
    G.lives = 3; G.nextLife = Infinity; G.power = G.powerBase = WK_POWER; G.wing = 1;
    G.banner.a = 'HAFTALIK BEKÇİ'; G.banner.b = BOSS_NAMES[kind]; G.banner.c = ''; G.ev = null;
    pop(P.x, P.wy + 60, 'HAFTALIK BEKÇİ · ' + BOSS_NAMES[kind], '#ff9fe0');
  }
  function endWeekly(won, why) {
    if (G.wkDone) return;
    G.wkDone = true;
    const ms = Math.round(G.wkT * 1000);
    G.mode = 'gameover'; G.overT = 0; G.won = false; G.wkWon = won; G.wkMs = ms; G.wkWhy = won ? '' : (why || 'BAŞARISIZ'); G.newHi = false;
    if (won) {
      const b = weekBest();
      if (!b || ms < b) { store('bg_wk_' + weekKey(), String(ms)); G.newHi = true; }
      if (window.CLOUD && CLOUD.enabled && CLOUD.enabled() && CLOUD.user && CLOUD.user()) CLOUD.submitDaily({ day: weekCloudDay(), score: Math.max(1, 100000 - (ms / 10 | 0)), stage: G.wkKind });
    }
    A.stopMusic(); A.stopEngine(); A.setCharging(false); A.setLowHeat(false); A.setWind(0); A.setWeaponCharge(0);
    A.play(won ? 'lapDone' : 'playerDie'); mouse.down = false; unlockPointer();
  }
  function startGame(k, daily) {
    k = k > 0 ? k : 0;
    G.wormhole = 0; G.vault = null; G.tunnel = null; G.continueGear = null;
    G.nukeBank = 0; G.won = false; G.endless = false; G.daily = !!daily; G.dailyDone = false;
    LV.setDailySeed(daily ? dailySeed() : 0); secCache.clear();
    if (!daily) { G.last = k; store('bg_last', String(k)); }
    G.mode = 'playing'; G.score = 0; G.lives = (G.av === 2 || G.av === 8) ? 4 : 3;      // Ayaz, Çelik: 4 gemi
    G.sec = k; G.heat = 100; G.nextLife = G.av === 8 ? prv('life') : 10000;      // Çelik: 7000/6000/5000 (rütbeye göre)
    G.weekly = false; G.wkOn = false; G.wkT = 0; G.wkDone = false;
    G.checkpoint = k ? sec(k - 1).gateY + 24 : 40; G.newHi = false; G.shake = 0; G.flash = 0;
    G.cheated = testLoadout;
    G.power = 0; G.powerBase = 0; G.blastEcho = null; G.shield = 0; G.wing = 0; G.wingCd = 0; G.wingTargets = null; G.mag = 0; G.magOn = 0; G.windPf = 0; G.skate = 0; G.onLand = false;
    G.runCoins = 0; G.later = []; G.wind = 0; G.windWarn = 0; G.windT = 0; G.deny = 0;
    G.blastCd = 0; G.readyT = 0; P.holdT = 0; P.charge = 0; G.nukeCd = 0; G.nukeT = 0;
    G.stats.deaths = []; G.stats.gates = 0; G.breath = 0; G.beamT = 0; bolts.length = 0; rings.length = 0; discharges.length = 0; clearUltis();
    G.slowT = 0; G.ghostT = 0; G.x2T = 0; G.combo = 0; G.comboT = 0; G.comboBest = 0; G.ev = null; meteors.length = 0; G.runFly0 = G.fly; G.runT0 = G.fly;
    G.st = { t0: G.fly, shots: 0, hits: 0, coins: 0, deaths: 0 };
    pilotStart();
    P.x = W / 2; P.wy = G.checkpoint; P.vx = 0; P.speed = SPEED_CRUISE; P.inv = 1.5; P.fireCd = 0.35; P.tilt = 0;
    shots.length = 0; orbs.length = 0; shells.length = 0; parts.length = 0; pops.length = 0;
    mouse.mx = 0; mouse.my = 0; mouse.down = false;      // farenin şu anki konumu sıfır noktası
    if (mouse.active) lockPointer();
    rearm(); setBanner(k);
    A.resume(); A.play('start'); A.startMusic();
  }

  const comboMult = () => G.combo >= 20 ? 3 : G.combo >= 12 ? 2.5 : G.combo >= 8 ? 2 : G.combo >= 4 ? 1.5 : 1;
  function toast(o) {      // tur içinde ekranı bölmesin: oyun sonunda tek satır özet
    if (G.mode === 'playing' || G.mode === 'dying' || G.mode === 'paused' || G.mode === 'tip') { (G.later || (G.later = [])).push(o); return; }
    G.toasts.push(o);
  }
  function metaNote(notes) {      // görev/madalya bildirimi: altın ekle, tost göster
    if (!notes || !notes.length) return;
    for (let i = 0; i < notes.length; i++) {
      const n = notes[i];
      if (n.reward) { G.coins += n.reward; store('bg_coins', String(G.coins)); }
      toast({ kind: n.kind === 'quest' ? 'q' : 'm', title: (n.kind === 'quest' ? 'GÖREV TAMAM · ' : 'MADALYA · ') + n.title, sub: n.sub || '', reward: n.reward || 0, t: 0 });
    }
    if (G.mode !== 'playing' && G.mode !== 'dying') A.play('extraLife');
  }
  function addScore(n) {
    G.score += n;
    while (G.score >= G.nextLife) {
      G.nextLife += G.av === 8 ? prv('life') : 10000;
      if (G.lives < 6) { G.lives++; A.play('extraLife'); pop(P.x, P.wy + 40, '+1 GEMİ', '#7dffb0'); }
    }
  }

  function die(why, hard) {
    if (G.mode !== 'playing') return;
    if (shieldLevel() > 0 && !hard && (why === 'crash' || why === 'beam' || why.indexOf('ulti:') === 0)) {      // kalkan: düşman, mermi ve ışık çitini bir kez emer (kıyı ve girdap hariç)
      if (G.continueGear?.shield) G.continueGear.shield = false; else G.shield--;
      P.inv = G.sled === 7 ? 2.8 : G.av === 2 ? prv('shInv') : 1.3;      // Ayaz rütbe 2+: 2 sn koruma G.flash = Math.max(G.flash, 0.3); G.shake = Math.max(G.shake, 6); padRumble(200, 0.6);
      boom(P.x, P.wy, 18, ['#ffffff', '#bfe4ff', '#5fb4ff'], 130);
      pop(P.x, P.wy + 40, shieldLevel() ? 'KALKAN −1' : 'KALKAN KIRILDI', '#8fd0ff'); A.play('shatter');
      return;
    }
    G.mode = 'dying'; G.deathT = 1.5; G.shake = 9; padRumble(450, 1);
    G.lastPw = G.power; store('bg_lastpw', String(G.power));
    G.deathMsg = why.indexOf('ulti:') === 0 ? why.slice(5) : why === 'freeze' ? (G.heat <= 0 ? 'YAKIT BİTTİ — DÜŞTÜN' : 'BUZA SAPLANDIN') : why === 'beam' ? 'IŞIK ÇİTİNE ÇARPTIN' : why === 'whirl' ? 'GİRDABA KAPILDIN' : 'GEMİ PARÇALANDI';
    G.stats.deaths.push({ why: why, sec: G.sec, wy: Math.round(P.wy), x: Math.round(P.x) }); G.st.deaths++; G.combo = 0; G.comboT = 0; vib(140);
    if (window.META) metaNote(META.on('death', { why: why, stage: G.sec }));
    if (why === 'freeze') { boom(P.x, P.wy, 26, ['#ffffff', '#bfe9ff', '#7fc8ff', '#e8f7ff'], 90); A.play('freeze'); }
    else { boom(P.x, P.wy, 34, ['#ffffff', '#ffd27a', '#ff8a3c', '#ff5a36'], 150); A.play('playerDie'); }
    A.stopEngine(); A.setCharging(false); A.setLowHeat(false); A.setWind(0); A.setWeaponCharge(0);
    P.charge = 0; P.holdT = 0; G.windPf = 0; G.skate = 0; G.onLand = false; G.landT = 0;      // rüzgâr kalkanı ve paten ölünce gider
  }

  function pilotStart() {      // pilot pasifleri: Ayaz kalkan, Pusula mıknatıs, Aurora dron, Gölge sekme
    G.bounced = false;
    if (G.av === 2) G.shield = Math.max(G.shield, 1);
    if (G.av === 3) G.windPf = 1;      // Vega: rüzgâr işlemez
    if (G.av === 4) G.mag = Math.max(G.mag, prv('mag'));      // Pusula: rütbe 3'te 3. kademe
    if (G.av === 5) G.wing = Math.max(G.wing, prv('wing'));      // Aurora: rütbe 3'te 3. kademe
  }

  function afterDeath() {
    G.lives--;
    if (G.lives <= 0) {
      G.mode = 'gameover'; G.overT = 0;
      if (G.daily) { endDaily(false); return; }
      if (G.weekly) { endWeekly(false, 'GEMİLER BİTTİ'); return; }
      if (window.META) metaNote(META.on('run', { stage: G.sec, score: G.score, time: G.fly - G.runT0, ship: G.sled, pilot: G.av }));
      if (cloudOn() && !G.cheated) { CLOUD.submitScore({ score: G.score, stage: G.sec, ship: G.sled, pilot: G.av, won: false }); cloudPush(); }
      if (G.score > G.hi && !G.cheated) { G.hi = G.score; G.newHi = true; store('bg_hi', String(G.hi)); }
      A.stopMusic();
      mouse.down = false; unlockPointer();
      return;
    }
    P.x = W / 2; P.wy = G.checkpoint; P.vx = 0; P.speed = SPEED_CRUISE; P.inv = G.av === 7 ? prv('inv') : 1.8;      // Gölge: 3,2/4/5 sn P.fireCd = 0.3; P.tilt = 0;
    G.heat = 100; shots.length = 0; orbs.length = 0; shells.length = 0; clearUltis();
    mouse.mx = 0; mouse.my = 0;                          // yeniden doğunca sıfır noktası da yenilenir
    G.blastCd = 0; G.nukeCd = 0; G.beamT = 0; P.holdT = 0; P.charge = 0; G.breath = 0;            // yeni gemi: yaylım ve nükleer hazır
    pilotStart();
    rearm();
    G.mode = 'playing';
  }

  // ------------------------------------------------------------ parçacıklar
  function part(x, wy, vx, vy, life, size, color, glow) {
    if (G.lowFx && Math.random() < 0.5) return;
    if (parts.length > 420) parts.shift();
    parts.push({ x: x, wy: wy, vx: vx, vy: vy, life: life, max: life, size: size, color: color, glow: !!glow });
  }
  function boom(x, wy, n, colors, spd) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, v = rand(0.2, 1) * spd;
      part(x, wy, Math.cos(a) * v, Math.sin(a) * v, rand(0.3, 0.9), rand(1.5, 3.5), colors[i % colors.length], true);
    }
  }
  function pop(x, wy, text, color) { pops.push({ x: clamp(x, 70, W - 70), wy: wy, text: text, life: 1.1, color: color || '#ffe9b8' }); }

  // ------------------------------------------------------------ otomatik pilot (yalnızca test: ?auto)
  function segOf(t, x, out) {
    if (t.IR > t.IL) {
      if (x <= (t.IL + t.IR) / 2) { out.a = t.L; out.b = t.IL; } else { out.a = t.IR; out.b = t.R; }
    } else { out.a = t.L; out.b = t.R; }
    return out;
  }
  const SG0 = {}, SG1 = {};
  function autopilot() {
    const s0 = segOf(terrain(P.wy + 24, T1), P.x, SG0);
    const s1 = segOf(terrain(P.wy + 60 + P.speed * 0.45, T2), P.x, SG1);
    let tx = (s1.a + s1.b) / 2, slow = false;
    const narrow = (s1.b - s1.a) < 70;
    const vs = sec(G.sec).vents.concat(sec(G.sec + 1).vents);
    for (let i = 0; i < vs.length; i++) {
      const v = vs[i], dy = v.y - P.wy;
      if (dy > -44 && dy < 240 && G.heat < 88 && v.x > s1.a - 10 && v.x < s1.b + 10 && Math.abs(v.x - P.x) < 40 + dy * 0.45) {
        tx = v.x; slow = dy < 130; break;
      }
    }
    // gövdenin arkası da adayı geçene kadar aynı geçitte kal
    const sb = segOf(terrain(P.wy - 12, T2), P.x, SG1);
    const lo = Math.max(s0.a, sb.a), hi = Math.min(s0.b, sb.b);
    if (hi - lo > 36) tx = clamp(tx, lo + 17, hi - 17); else tx = (lo + hi) / 2;
    const fx = P.x + P.vx * 0.11;          // durma mesafesini hesaba kat
    inp.left = fx > tx + 2; inp.right = fx < tx - 2;
    inp.down = slow || Math.abs(tx - P.x) > 34 || narrow;
    inp.up = false; inp.fire = true;
  }

  // ------------------------------------------------------------ güncelleme
  function updatePlayer(dt) {
    if (cfg.auto) autopilot();
    else {
      inp.left = !!keys.left; inp.right = !!keys.right; inp.up = !!keys.up || pad.up; inp.down = !!keys.down || pad.down; inp.fire = !!keys.fire || pad.fire;
    }

    const s = sec(G.sec);
    const sm = G.sm = speedMul(G.sec), vMin = SPEED_MIN * sm, vCr = SPEED_CRUISE * sm, vMax = SPEED_MAX * sm;
    const lat = 126 * Math.sqrt(sm) * Math.sqrt(mouse.sens / SENS_LEVELS[SENS_DEFAULT - 1]);     // klavye yan hızı (180 fazla sıçratıyordu)

    // rüzgâr: önce uyarı, sonra birkaç saniyelik yan itiş
    const w0 = s.info.wind || 0;
    if (w0) {
      G.windT += dt;
      const c = G.windT % 6.5, dir = hash(Math.floor(G.windT / 6.5) + G.sec * 7.3) < 0.5 ? -1 : 1;
      const env = c < 1.2 ? 0 : c < 1.45 ? (c - 1.2) / 0.25 : c < 2.25 ? 1 : c < 2.5 ? (2.5 - c) / 0.25 : 0;      // 1,2 sn uyarı, ~1,3 sn hafif esinti
      G.wind = G.windPf ? 0 : w0 * 0.55 * dir * env * (1 + 0.08 * s.loop);
      G.windWarn = c > 0.2 && c < 2.5 ? dir : 0;
    } else { G.wind = 0; G.windWarn = 0; G.windT = 0; }
    if (G.gust && G.gust.t > 0) {      // bekçi fırtınası: güçlü yan rüzgâr (Vega etkilenmez)
      G.gust.t -= dt;
      if (!G.windPf) { G.wind += G.gust.dir * 55 * Math.min(1, G.gust.t * 4, (1.5 - G.gust.t) * 4); G.windWarn = G.gust.dir; }
    }
    A.setWind(Math.min(1, Math.abs(G.wind) / 60));

    if (touch.on && !cfg.auto) {
      const mv = clamp(touch.dx * 1.15, -320 * dt, 320 * dt);
      P.x += mv + G.wind * dt; touch.dx -= mv / 1.15;
      P.vx = approach(P.vx, clamp(mv / Math.max(dt, 0.001), -175, 175), 1400 * dt);
      inp.up = touch.y0 - touch.y > 34; inp.down = touch.y - touch.y0 > 34; inp.fire = true;
    } else if (mouse.active && !cfg.auto) {
      // kızak, farenin sıfır noktasına göre sağ/sol sapmasını izler; ok tuşları da aynı hedefi kaydırır
      if (inp.left) mouse.mx -= lat * dt;
      if (inp.right) mouse.mx += lat * dt;
      mouse.mx += G.wind * dt;
      mouse.mx = clamp(mouse.mx, 4 - W / 2, W / 2 - 4);
      const nx = approach(P.x, W / 2 + mouse.mx, 420 * dt);
      P.vx = approach(P.vx, clamp((nx - P.x) / Math.max(dt, 0.001), -175, 175), 1500 * dt);
      P.x = nx;
      if (mouse.down) inp.fire = true;
    } else {
      const ax = pad.ax || (inp.right ? 1 : 0) - (inp.left ? 1 : 0);      // kol çubuğu oransal, klavye tam
      P.vx = approach(P.vx, ax * lat, 1500 * dt);
      P.x += (P.vx + G.wind) * dt;
    }
    P.x = clamp(P.x, 4, W - 4);
    P.tilt += (P.vx / 175 - P.tilt) * Math.min(1, dt * 12);

    let target = inp.up ? vMax : inp.down ? vMin : vCr;
    if (mouse.active && !cfg.auto && !touch.on && !inp.up && !inp.down) {
      // fare ileri: hızlan, geri: yavaşla; sıfır noktası civarı seyir hızı
      const m = mouse.my, span = MOUSE_R - MOUSE_DEAD;
      if (m > MOUSE_DEAD) target = vCr + (vMax - vCr) * (m - MOUSE_DEAD) / span;
      else if (m < -MOUSE_DEAD) target = vCr - (vCr - vMin) * (-m - MOUSE_DEAD) / span;
    }
    G.rapid = false;
    for (let k = G.sec; k <= G.sec + 1 && !G.rapid; k++) {
      const rp = sec(k).rapids;
      for (let i = 0; i < rp.length; i++) if (P.wy > rp[i].y0 && P.wy < rp[i].y1) { G.rapid = true; break; }
    }
    if (G.rapid) target = Math.max(target, vMax * 1.05);     // akıntı sürükler, yavaşlanamaz
    if (G.onLand) target = Math.min(target, vMin * 0.55);      // karada belirgin yavaşla
    P.speed = approach(P.speed, target, (G.onLand ? 600 : 230) * sm * dt);
    P.wy += P.speed * dt;
    P.inv = Math.max(0, P.inv - dt);
    P.fireCd -= dt;

    const s01 = clamp((P.speed - vMin) / (vMax - vMin), 0, 1);
    A.setEngine(s01);

    // motor izi
    if (Math.random() < 0.5 + s01 * 0.5) { const big = (SHIP_TRAIL[G.sled] || SHIP_TRAIL[0]).big; part(P.x + rand(-2, 2) * big, P.wy - 12, rand(-8, 8) * big, -rand(30, 70), rand(0.15, 0.4) * (G.sled ? 1.5 : 1), rand(1, 2.2) * big, trailCol(G.sled), true); }

    // ateş
    if (G.blastCd > 0) {
      G.blastCd -= dt;
      if (G.blastCd <= 0) { G.blastCd = 0; G.readyT = 1.2; A.play('blastReady'); }
    }
    G.readyT = Math.max(0, G.readyT - dt);
    if (G.beamT > 0) {      // prizma ışını: önündeki sütundaki her şeye her 0,05 sn hasar
      G.beamT -= dt; G.beamAcc = (G.beamAcc || 0) + dt;
      while (G.beamAcc >= 0.05) {
        G.beamAcc -= 0.05;
        const dm = 2 + Math.floor(G.power / 6);
        for (let i = 0; i < ents.length; i++) { const e = ents[i]; if (e.dead || e.type === 'beam' || e.type === 'whirl' || e.sub > 0.5 || e.wy < P.wy || Math.abs(e.x - P.x) > e.hw + 10) continue; e.hp -= Math.round(dm * (e.armorOpen > 0 ? 1.65 : 1) * (e.type === 'boss' && G.sled === 4 ? 1.25 : 1)); e.flash = 0.08; if (e.hp <= 0) kill(e, true); else if (e.type === 'boss') G.edge = 0.08; }
        for (let i = orbs.length - 1; i >= 0; i--) if (orbs[i].wy > P.wy && Math.abs(orbs[i].x - P.x) < 12) { boom(orbs[i].x, orbs[i].wy, 5, ['#ffffff', '#e0c8ff'], 60); orbs.splice(i, 1); }
      }
    }
    if (G.breath > 0) {      // ejder nefesi: kısa ömürlü alev parçacıkları
      G.breath -= dt; G.breathAcc = (G.breathAcc || 0) + dt * 70;
      while (G.breathAcc >= 1) {
        G.breathAcc--;
        const a = rand(-0.62, 0.62), v = rand(240, 360);
        shots.push({ x: P.x + rand(-5, 5), wy: P.wy + 14, v: Math.cos(a) * v + P.speed, vx: Math.sin(a) * v, dmg: 1 + Math.floor(G.power / 6), pellet: true, flame: true, life: 0.5, pierce: 1 });
      }
    }
    if (G.blastEcho) { G.blastEcho.t -= dt; if (G.blastEcho.t <= 0) { blastFx(G.blastEcho.c); A.play('blast'); if (--G.blastEcho.n > 0) G.blastEcho.t = 0.16; else G.blastEcho = null; } }
    if (G.nukeCd > 0) { G.nukeCd -= dt; if (G.nukeCd <= 0) { G.nukeCd = 0; A.play('blastReady'); pop(P.x, P.wy + 40, 'BUZ FIRTINASI HAZIR', '#7dffb0'); } }
    if (wingLevel()) wingFire(dt);
    const autoRelease = cfg.auto;       // otomatik pilotta dolunca kendi ateşler
    const shootNormal = function () {
      if (P.fireCd > 0 || normalShots() >= 60) return;
      const n = shotCount(), dm = 1 + Math.floor(G.power / 5) + (G.power >= POWER_MAX ? 1 : 0) + (G.av === 6 ? prv('dmg') : 0);
      G.st.shots += n;       // +%50: çift, +%100: üçlü, +%125: çift hasar, +%200: dörtlü, +%250: üç kat hasar
      const pierce = G.power >= 14 ? 1 : 0, bounce = G.power >= 12 ? 2 : G.power >= 8 ? 1 : 0;      // en çok üçlü namlu; seken ve delici mermi kademeleri
      for (let i = 0; i < n; i++) shots.push({ x: P.x + (i - (n - 1) / 2) * 9, wy: P.wy + 14, v: 440 + P.speed, vx: 0, dmg: dm, pierce: pierce, bounce: bounce });
      P.fireCd = 1 / fireRate();
      A.play(n > 1 ? 'shoot2' : 'shoot', { x: P.x });
    };
    if (tb.seen && !cfg.auto) {
      // dokunmatik: tekli ateş hep otomatik; yaylım yalnızca düğmeyle (dokun: hemen, basılı tut: şarj et, bırak: at)
      if (tb.rel) {
        tb.rel = false;
        if (G.blastCd <= 0) { P.charge = Math.max(P.charge, BLAST_MIN); fireBlast(); } else A.play('deny');
      } else if (tb.blastId !== null && G.blastCd <= 0) P.charge = Math.min(1, P.charge + dt / BLAST_CHARGE * (G.sled === 8 ? 2 : 1));
      else { P.charge = 0; shootNormal(); }
    } else if (inp.fire) {
      P.holdT += dt;
      if (G.blastCd <= 0 && P.holdT > BLAST_HOLD) {
        // yaylım hazırsa basılı tutmak şarj eder (bu sırada tekli atış yok)
        P.charge = Math.min(1, P.charge + dt / BLAST_CHARGE * (G.sled === 8 ? 2 : 1));
        if (autoRelease && P.charge >= 1) fireBlast();
      } else shootNormal();
    } else {
      if (G.sled === 7 && P.holdT > 0 && G.blastCd <= 0) P.charge = Math.max(P.charge, BLAST_MIN);
      if (P.charge >= BLAST_MIN) fireBlast();
      P.charge = 0; P.holdT = 0;
    }
    A.setWeaponCharge(P.charge);

    // Seyir hızında normal tüketim, düşük hızda tasarruf, yüksek hızda ek tüketim.
    const heatSpeed = P.speed < vCr
      ? 1 - 0.15 * clamp((vCr - P.speed) / (vCr - vMin), 0, 1)
      : 1 + 0.10 * clamp((P.speed - vCr) / (vMax - vCr), 0, 1);
    G.heat -= HEAT_DRAIN * heatSpeed * s.def.drain * (1 + 0.1 * s.loop) * dt * (G.av === 0 ? 0.85 : 1);      // Nova: yakıt yavaş biter
    let charging = false;
    for (let k = G.sec; k <= G.sec + 1 && !charging; k++) {
      const vs = sec(k).vents;
      for (let i = 0; i < vs.length; i++) {
        const v = vs[i];
        if (Math.abs(P.x - v.x) < v.hw + 6 && Math.abs(P.wy - v.y) < v.hl + 9) { charging = true; break; }
      }
    }
    if (charging) {
      G.heat = Math.min(100, G.heat + HEAT_CHARGE * sm * dt * (G.av === 0 ? prv('fuel') : 1));      // Nova: +%40/55/70 yakıt (rütbeye göre)
      if (Math.random() < 0.6) part(P.x + rand(-9, 9), P.wy + rand(-8, 10), rand(-10, 10), rand(10, 50), rand(0.3, 0.7), rand(1.5, 3), '#ffd9a0', true);
    }
    if (charging && !G.charging) { A.play('vent'); tutHint('vent'); }
    G.charging = charging;
    A.setCharging(charging);
    if (G.continueGear?.fuel && G.heat <= 20) {
      G.continueGear.fuel = false;
      G.heat = Math.min(100, Math.max(0, G.heat) + 35);
      pop(P.x, P.wy + 38, 'YEDEK YAKIT +35', '#ffba68');
      A.play('vent');
    }
    A.setLowHeat(G.heat < 25);
    if (G.heat <= 0) { G.heat = 0; die('freeze'); return; }

    // altınlar
    if (G.magOn > 0) G.magOn = Math.max(0, G.magOn - dt);
    for (let i = coinsL.length - 1; i >= 0; i--) {
      const c = coinsL[i];
      if (c.pullT !== undefined && !c.pull && (c.pullT -= dt) <= 0) c.pull = true;
      if (magLevel() > 0 && !c.pull && Math.hypot(c.x - P.x, (c.wy - P.wy) * 0.8) < MAG_R[magLevel()]) c.pull = true;      // mıknatıs açıkken yaklaşan her şey çekilir
      if (c.pull) {
        const dx = P.x - c.x, dy = P.wy - c.wy, d = Math.hypot(dx, dy) || 1;
        c.pv = Math.min(900, (c.pv || 120) + 1400 * dt);
        const st = Math.min(d, c.pv * dt);
        c.x += dx / d * st; c.wy += dy / d * st + P.speed * dt;
      }
      const pr = c.pw ? 9 : 0;      // güçlendirmeler yarım gemi uzaklıktan da toplanır
      let got = Math.abs(P.x - c.x) < 12 + c.v + pr && Math.abs(P.wy - c.wy) < 14 + c.v + pr;
      if (!got && wingLevel()) {      // yardımcı dronlar da değdiklerini toplar
        const wo = 17 + 2 * wingLevel();
        got = Math.abs(P.wy - 3 - c.wy) < 12 + pr && wingSides().some(side => Math.abs(P.x + side * wo - c.x) < 11 + pr);
      }
      if (got) {
        coinsL.splice(i, 1);
        if (c.pw) { if (window.META) metaNote(META.on('power', { k: c.k })); tutHint('pw_' + c.k); if (c.k === 'tm') { G.slowT = 4; pop(P.x, P.wy + 34, 'ZAMAN YAVAŞLADI', '#9fd0ff'); A.play('freeze'); vib(30); continue; } if (c.k === 'gh') { G.ghostT = 6; pop(P.x, P.wy + 34, 'HAYALET', '#dde8ff'); A.play('ghost'); continue; } if (c.k === 'x2') { G.x2T = 10; pop(P.x, P.wy + 34, 'ÇİFT PUAN', '#ffe14d'); A.play('buy'); continue; } if (c.k === 'fu') { G.heat = 100; pop(P.x, P.wy + 34, 'YAKIT DOLDU', '#ffba68'); A.play('vent'); continue; } if (c.k === 'mag') magnetUp(); else if (c.k === 'wd') windUp(); else if (c.k === 'sk') skateUp(); else if (c.k === 'sh') shieldUp(); else if (c.k === 'wing') wingUp(); else powerUp(); continue; }
        let gv = c.v * (evOn('aurora') ? 2 : 1); if (G.sled === 5) { G.goldAcc += gv * 0.2; const ex = Math.floor(G.goldAcc); G.goldAcc -= ex; gv += ex; }      // Altın İmparator: +%20
        if (gv) tutHint('coin');
        G.coins += gv; G.runCoins += gv; G.st.coins += gv; store('bg_coins', String(G.coins)); if (window.META) metaNote(META.on('coin', { v: gv }));
        addScore(10 * c.v);
        A.play(c.v > 1 ? 'bigCoin' : 'coin');
        if (c.v > 1) pop(c.x, c.wy + 12, '+' + c.v + ' ALTIN', '#ffd95a');
        for (let q = 0; q < 4 + c.v; q++) part(c.x, c.wy, rand(-50, 50), rand(-20, 70), rand(0.25, 0.5), rand(1.2, 2.4), '#ffe27a', true);
      } else if (sy(c.wy) > H + 40) coinsL.splice(i, 1);
    }

    // kıyıya ya da adaya çarpma
    const wasLand = G.onLand; G.onLand = false;
    if (solid(P.x - 5, P.wy - 7) || solid(P.x + 5, P.wy - 7) || solid(P.x - 5, P.wy + 6) || solid(P.x + 5, P.wy + 6) || solid(P.x, P.wy + 11)) {
      if (G.ghostT > 0) G.landT = 0;      // hayalet: kıyıdan geçer
      else {
        if (!G.skate) {
          if (G.av === 7 && !G.bounced) { G.bounced = true; P.x = clamp(P.x + (P.x < W / 2 ? 34 : -34), 6, W - 6); P.inv = Math.max(P.inv, 0.8); pop(P.x, P.wy + 34, 'GÖLGE SEKMESİ', '#c9b8ff'); A.play('shatter'); vib(40); }      // Gölge: her cana bir kez kıyıdan seker
          else { die('crash', true); return; }
        } else G.onLand = true;      // süzülme motoru: karada yavaşça kayarak geçer
        G.landT = (G.landT || 0) + dt;
        if (G.landT > 5) { G.skate = 0; G.landT = 0; G.onLand = false; die('freeze'); return; }
        if (Math.random() < 0.7) part(P.x + rand(-7, 7), P.wy - 10, rand(-40, 40), -rand(20, 60), rand(0.3, 0.6), rand(1.5, 3), '#ffffff', false);
      }
    }

    if (wasLand && !G.onLand) { G.skate = 0; G.landT = 0; pop(P.x, P.wy + 34, 'SÜZÜLME BİTTİ', '#e9f3ff'); }      // her paten bir kez geçirir
    // fener kapısı
    const gy = s.gateY;
    if (P.wy >= gy) {
      const bonus = (500 + Math.round(G.heat) * 5) * (G.x2T > 0 ? 2 : 1);
      addScore(bonus);
      pop(W / 2, gy + 46, 'FENER  +' + bonus, '#ffe9b8'); setTimeout(function () { tutHint('gate'); }, 400);
      G.heat = Math.min(100, G.heat + 25);
      G.checkpoint = gy + 24;
      {      // etap sonu puan kartı: yıldızlar
        const el = G.fly - G.st.t0, par = sec(G.sec).N * ROW / (SPEED_CRUISE * G.sm) * 1.15, acc = G.st.shots ? G.st.hits / G.st.shots : 0;
        let stars = G.st.deaths ? 2 : 3; if (el > par * 1.25 || (G.st.shots > 30 && acc < 0.3)) stars--; stars = Math.max(1, stars);
        if (window.META) { stars = META.rateStage({ k: G.sec, time: el, par: par, shots: G.st.shots, hits: G.st.hits, coins: G.st.coins, deaths: G.st.deaths }) || stars; META.setStageResult(G.sec, { stars: stars, time: el, score: G.score }); metaNote(META.on('stage', { ship: G.sled, k: G.sec, time: el, par: par, shots: G.st.shots, hits: G.st.hits, coins: G.st.coins, deaths: G.st.deaths, stars: stars })); if (!G.st.deaths) metaNote(META.on('perfectStage', { k: G.sec })); }
        G.card = { t: 0, stars: stars, time: el, k: G.sec, acc: acc, coins: G.st.coins };
        G.st = { t0: G.fly, shots: 0, hits: 0, coins: 0, deaths: 0 };
      }
      G.sec++; G.stats.gates++; G.flash = 0.35;
      if (G.av === 2 && pilotRank(2) >= 3 && G.shield < 1) { G.shield = 1; pop(W / 2, gy + 140, 'AYAZ KALKANI YENİLENDİ', '#8fd0ff'); A.play('powerUp'); }      // Ayaz rütbe 3: etap başına bir kez
      if (G.daily && ++G.dailyGates >= DAILY_LEN) { endDaily(true); return; }      // günün etabı: DAILY_LEN fener geçilince biter
      if (G.daily) { pop(W / 2, gy + 110, 'GÜNÜN ETABI ' + G.dailyGates + '/' + DAILY_LEN, '#ffd95a'); }
      if (G.sec > G.best && !G.cheated) { G.best = G.sec; store('bg_stage', String(G.best)); }
      if (!G.cheated) { G.last = G.sec; store('bg_last', String(G.last)); }      // menüdeki devam: son oyunda varılan etap
      if (G.sec >= MAXLV && !G.endless) {      // 100 etap bitti: oyun kazanıldı
        store('bg_won', '1');
        G.won = true; G.mode = 'gameover'; G.overT = 0;
        if (cloudOn() && !G.cheated) { CLOUD.submitScore({ score: G.score, stage: G.sec, ship: G.sled, pilot: G.av, won: true }); cloudPush(); }
        if (window.META) { metaNote(META.on('win', { score: G.score })); metaNote(META.on('run', { stage: G.sec, score: G.score, time: G.fly - G.runT0, ship: G.sled, pilot: G.av })); }
        if (G.score > G.hi && !G.cheated) { G.hi = G.score; G.newHi = true; store('bg_hi', String(G.hi)); }
        if (!G.cheated) { G.last = 0; store('bg_last', '0'); }
        A.stopMusic(); A.stopEngine(); A.play('lapDone'); mouse.down = false; unlockPointer();
        return;
      }
      if (G.sec % NSEC === 0) { G.powerBase = G.power; addScore(5000); pop(W / 2, gy + 80, '+5000', '#7dffb0'); A.play('lapDone'); }
      else A.play('gate');
      arm(G.sec + 1);
      setBanner(G.sec); cloudPush();
      if (!G.daily && !G.weekly && !G.endless && !G.cheated && G.sec % 10 === 5) {      // Altın Kasa: 5. etaptan sonra, ardından her 10 etapta bir
        startGoldVault();
        return;
      }
      if (!G.daily && !G.weekly && !G.endless && !G.cheated && G.sec >= 10 && G.sec % 10 === 0) {      // Tünel Koşusu: 10. etaptan sonra her 10 etapta bir
        startTunnel();
        return;
      }
      for (let i = 0; i < 22; i++) {
        const sx = i % 2 ? W / 2 - GATE : W / 2 + GATE;
        part(sx, gy, rand(-40, 40), rand(-20, 90), rand(0.4, 1), rand(1.5, 3), i % 3 ? '#ffe9b8' : '#7dffb0', true);
      }
    }
  }

  function normalShots() { let n = 0; for (let i = 0; i < shots.length; i++) if (!shots[i].pellet && !shots[i].homing && !shots[i].side) n++; return n; }
  // Şarj seviyesine göre 5–19 fişek, düz paralel sıralar; tam şarjda fişekler çift hasar verir
  function pellets(c) {      // Keşif: düz saçma — yan yana paralel sıralar, açılma yok
    const n = 5 + Math.round(c * 6) + Math.min(8, G.power), v = 470;
    const cols = Math.min(9, Math.ceil(n / 2)), rows = Math.ceil(n / cols), gap = 9 + 3 * c;
    G.st.shots += n;
    const dm = (c >= 1 ? 2 : 1) + Math.floor(G.power / 5);
    for (let i = 0, k = 0; i < rows && k < n; i++) for (let j = 0; j < cols && k < n; j++, k++) {
      const off = (j - (cols - 1) / 2) * gap + (i % 2 ? gap / 2 : 0);
      shots.push({ x: P.x + off, wy: P.wy + 14 + i * 13, v: v + P.speed, vx: 0, dmg: dm, pellet: true });
    }
  }
  function powerUp() {
    if (G.power >= POWER_MAX) { overNuke(); return; }
    G.power++;
    const NAMES = { 1: 'HIZLI ATIŞ', 2: 'HIZLI ATIŞ II', 3: 'HIZLI ATIŞ III', 4: 'ÇİFT ATIŞ', 5: 'GÜÇLÜ MERMİ', 6: 'ÜÇLÜ ATIŞ', 8: 'SEKEN MERMİ', 10: 'GÜÇLÜ MERMİ II', 12: 'ÇİFT SEKME', 14: 'DELİCİ MERMİ', 15: 'GÜÇLÜ MERMİ III', 16: 'TAM GÜÇ' };
    const msg = NAMES[G.power] || 'SİLAH GÜÇLENDİ';
    pop(P.x, P.wy + 34, msg, '#ff9a4d');
    G.flash = Math.max(G.flash, 0.2);
    A.play('powerUp');
  }
  // sınırdaki güçlendirme tekrar alınırsa bedava nükleer patlar (bekleme süresine dokunmaz)
  function overNuke() {      // taşma: ekrandaki düşmanlara güdümlü misil yağmuru (sarsıntısız)
    const c = [];
    for (let i = 0; i < ents.length; i++) {
      const e = ents[i], y = sy(e.wy);
      if (e.dead || e.type === 'beam' || e.type === 'whirl' || y < 0 || y > PSY - 10) continue;
      c.push(e);
    }
    for (let i = 0; i < 7; i++) {      // 7 misil: 6 sn gemi çevresinde döner, düşman çıktıkça dalar
      const q = i % 2 ? 1 : -1;
      shots.push({ x: P.x + q * 17, wy: P.wy + 4, v: P.speed + 120, vx: q * (80 + i * 14), dmg: 3, homing: true, tgt: c.length > i ? c[i] : null, loiter: 6, orbA: i * 0.8976 });
    }
    pop(P.x, P.wy + 34, 'MİSİL YAĞMURU', '#7dffb0'); A.play('orb');
  }
  function skateUp() {
    if (G.skate) { overNuke(); return; }
    G.skate = 1; pop(P.x, P.wy + 34, 'SÜZÜLME MOTORU', '#e9f3ff'); G.flash = Math.max(G.flash, 0.2); A.play('powerUp');
  }
  function windUp() {
    if (G.windPf) { overNuke(); return; }
    G.windPf = 1; pop(P.x, P.wy + 34, 'RÜZGÂR KALKANI', '#9ff5e8'); G.flash = Math.max(G.flash, 0.2); A.play('shield');
  }
  function magnetUp() {
    if (G.mag >= MAG_MAX) { overNuke(); return; }
    G.mag = Math.min(MAG_MAX, G.mag + 1);
    const R = MAG_R[G.mag];
    let n = 0;
    for (let i = 0; i < coinsL.length; i++) {
      const c = coinsL[i];
      if (!c.pull && Math.hypot(c.x - P.x, (c.wy - P.wy) * 0.8) < R) { c.pull = true; n++; }
    }
    G.magT = 0.6;
    pop(P.x, P.wy + 34, 'MIKNATIS ' + G.mag, '#ff7ad1');
    G.flash = Math.max(G.flash, 0.15); A.play('powerUp');
  }
  function shieldUp() {
    if (G.shield >= SHIELD_MAX) { overNuke(); return; }
    G.shield++;
    pop(P.x, P.wy + 34, G.shield > 1 ? 'ÇİFT KALKAN' : 'KALKAN', '#8fd0ff'); G.flash = Math.max(G.flash, 0.2); A.play('shield');
  }
  function wingUp() {
    if (G.wing >= WING_MAX) { overNuke(); return; }
    G.wing = Math.min(WING_MAX, G.wing + 1); G.wingCd = 0.4;
    pop(P.x, P.wy + 34, G.wing === 1 ? 'YARDIMCI DRONLAR' : G.wing === 2 ? 'DRONLAR HIZLANDI' : 'DRONLAR TAM GÜÇ', '#7dffb0'); G.flash = Math.max(G.flash, 0.2); A.play('wing');
  }
  // Kanat yardımcıları: iki yanda uçar, en yakın düşmanlara güdümlü misil atar. 1: 1,4 sn'de bir · 2: 0,9 sn · 3: çift misil, 3 hasar. Can kaybedince gitmez.
  function wingFire(dt) {
    if (G.wingTargets) {
      for (let i = 0; i < 2; i++) {
        const target = G.wingTargets[i];
        if (target && (target.dead || target.wy <= P.wy)) G.wingTargets[i] = null;
      }
    }
    G.wingCd -= dt;
    if (G.wingCd > 0) return;
    const c = [];
    for (let i = 0; i < ents.length; i++) {
      const e = ents[i], y = sy(e.wy);
      if (e.dead || e.type === 'beam' || e.type === 'whirl' || y < 10 || y > PSY - 20) continue;
      c.push(e);
    }
    if (!c.length) { G.wingTargets = null; G.wingCd = 0.2; return; }
    c.sort(function (p, q) { return Math.hypot(p.x - P.x, p.wy - P.wy) - Math.hypot(q.x - P.x, q.wy - P.wy); });
    // soldaki yardımcı soldaki hedefe, sağdaki sağdakine
    const a = c[0], b = c[1] || c[0], l = a.x <= b.x ? a : b, r = a.x <= b.x ? b : a;
    G.wingTargets = [l, r];
    const level = wingLevel();
    const dmg = level >= 3 ? 3 : 2, per = level >= 3 ? 2 : 1;
    for (let q = 0; q < per; q++) {
      const t1 = q ? (c[2] || l) : l, t2 = q ? (c[3] || r) : r;
      shots.push({ x: P.x - 17, wy: P.wy + 4 - q * 6, v: P.speed + 200, vx: -70 - q * 40, dmg: dmg, homing: true, tgt: t1 });
      if (G.wing) shots.push({ x: P.x + 17, wy: P.wy + 4 - q * 6, v: P.speed + 200, vx: 70 + q * 40, dmg: dmg, homing: true, tgt: t2 });
    }
    G.wingCd = level >= 2 ? 0.9 : 1.4; A.play('orb');
  }
  const BLAST_COLORS = [
    '255,162,81', '140,224,255', '255,207,83', '241,153,255', '110,255,166',
    '255,217,105', '123,220,255', '255,105,119', '211,184,255', '165,224,255'
  ];
  // Gemiye göre özel yaylım
  function blastFx(c) {
    const k = G.sled;
    discharges.push({ k, x: P.x, wy: P.wy + 13, charge: c, age: 0 });
    if (discharges.length > 8) discharges.shift();
    if (k === 1) {      // buz mızrağı: delici düz hatlar
      const lanes = c >= 1 ? 7 : c > 0.4 ? 5 : 3, dm = 2 + Math.floor(G.power / 4) + (c >= 1 ? 1 : 0);
      G.fxFlash = 0.07; G.fxCol = BLAST_COLORS[k]; G.shake = Math.max(G.shake, 2);      // sade: hat başına tek uzun mızrak, hasar korunur
      for (let i = 0; i < lanes; i++) shots.push({ x: P.x + (i - (lanes - 1) / 2) * 13, wy: P.wy + 20, v: 760 + P.speed, vx: (i - (lanes - 1) / 2) * 9, dmg: dm * 4, pierce: 99, pellet: true, lance: true });
    } else if (k === 2) {      // zincir şimşek
      const n = 6 + Math.round(c * 3) + Math.floor(G.power / 5), dm = 3 + Math.floor(G.power / 4) + (c >= 1 ? 2 : 0), hit = [];
      let fx = P.x, fw = P.wy + 14;
      for (let q = 0; q < n; q++) {
        let best = null, bd = 340;
        for (let i = 0; i < ents.length; i++) {
          const e = ents[i], y = sy(e.wy);
          if (e.dead || e.type === 'beam' || e.type === 'whirl' || e.sub > 0.5 || (e.type === 'boss' && e.flee) || y < 0 || y > H || hit.indexOf(e) >= 0) continue;
          const d = Math.hypot(e.x - fx, e.wy - fw);
          if (d < bd) { bd = d; best = e; }
        }
        if (!best) break;
        bolts.push({ x1: fx, w1: fw, x2: best.x, w2: best.wy, life: 0.5 });
        boom(best.x, best.wy, 16, ['#ffffff', '#fff3a0', '#ffd23a'], 150);
        hit.push(best); best.hp -= Math.round(dm * (best.armorOpen > 0 ? 1.65 : 1));
        if (best.hp <= 0) kill(best, true); else best.flash = 0.14;
        fx = best.x; fw = best.wy;
      }
      if (!hit.length) bolts.push({ x1: P.x, w1: P.wy + 14, x2: P.x + rand(-40, 40), w2: P.wy + 220, life: 0.4 });
      G.fxFlash = 0.3; G.fxCol = BLAST_COLORS[k]; G.shake = Math.max(G.shake, 6);
    } else if (k === 3) {      // yıldız halkası: her yöne fişek, yakındaki mermileri siler
      const n = 28 + Math.round(c * 14), v = 460, dm = 1 + Math.floor(G.power / 5) + (c >= 1 ? 1 : 0), R = 170 + 90 * c;
      for (let i = 0; i < n; i++) { const a = i / n * 6.2832; shots.push({ x: P.x, wy: P.wy, v: Math.cos(a) * v + P.speed, vx: Math.sin(a) * v, dmg: dm, pellet: true, star: true }); }
      for (let i = orbs.length - 1; i >= 0; i--) if (Math.hypot(orbs[i].x - P.x, orbs[i].wy - P.wy) < R) { boom(orbs[i].x, orbs[i].wy, 6, ['#ffffff', '#ffb8f0'], 70); orbs.splice(i, 1); }
      rings.push({ x: P.x, wy: P.wy, R: R, life: 0.6, duration: 0.6 }); rings.push({ x: P.x, wy: P.wy, R: R * 1.5, life: 0.75, duration: 0.75 }); rings.push({ x: P.x, wy: P.wy, R: R * 2.1, life: 0.9, duration: 0.9 });
      G.fxFlash = 0.3; G.fxCol = BLAST_COLORS[k]; G.shake = Math.max(G.shake, 5);
    } else if (k === 4) {      // ejder nefesi
      G.breath = Math.max(G.breath, 1.3 + 0.7 * c); G.fxFlash = 0.22; G.fxCol = BLAST_COLORS[k]; G.shake = Math.max(G.shake, 3);
    } else if (k === 5) {      // altın füze yağmuru
      const n = 9 + Math.round(c * 7) + Math.floor(G.power / 4), dm = 2 + Math.floor(G.power / 5), tg = [];
      for (let i = 0; i < ents.length; i++) { const e = ents[i], y = sy(e.wy); if (!e.dead && e.type !== 'beam' && e.type !== 'whirl' && y > 0 && y < PSY - 20) tg.push(e); }
      G.fxFlash = 0.26; G.fxCol = BLAST_COLORS[k]; G.shake = Math.max(G.shake, 3);
      for (let i = 0; i < n; i++) { const a = -1.25 + 2.5 * i / Math.max(1, n - 1); shots.push({ x: P.x + Math.sin(a) * 14, wy: P.wy + 10, v: P.speed + 220, vx: Math.sin(a) * 320, dmg: dm, homing: true, gold: true, tgt: tg.length ? tg[i % tg.length] : null }); }
    } else if (k === 6) {      // Kutup Balinası: sonar dalgası — önündeki yayda hasar, mermiler silinir
      const R = 380 + 140 * c, dm = 3 + Math.floor(G.power / 4) + (c >= 1 ? 2 : 0);      // ekranın üstüne kadar uzanır
      for (let i = 0; i < ents.length; i++) {
        const e = ents[i]; if (e.dead || e.type === 'beam' || e.type === 'whirl' || e.sub > 0.5) continue;
        const dx = e.x - P.x, dy = e.wy - P.wy; if (dy < -10 || Math.hypot(dx, dy) > R || Math.abs(Math.atan2(dx, dy)) > 1.05) continue;
        e.hp -= Math.round(dm * (e.armorOpen > 0 ? 1.65 : 1)); if (e.hp <= 0) kill(e, true); else { e.flash = 0.2; boom(e.x, e.wy, 6, ['#ffffff', '#9fe8ff'], 70); }
      }
      for (let i = orbs.length - 1; i >= 0; i--) if (orbs[i].wy > P.wy - 10 && Math.hypot(orbs[i].x - P.x, orbs[i].wy - P.wy) < R) { boom(orbs[i].x, orbs[i].wy, 6, ['#ffffff', '#9fe8ff'], 70); orbs.splice(i, 1); }
      rings.push({ x: P.x, wy: P.wy, R: R, life: 0.7, duration: 0.7, arc: true }); rings.push({ x: P.x, wy: P.wy, R: R * 0.6, life: 0.55, duration: 0.55, arc: true });
      G.fxFlash = 0.22; G.fxCol = BLAST_COLORS[k]; G.shake = Math.max(G.shake, 5);
    } else if (k === 7) {      // Kara Dul: hedefe gitmeyen yakınlık mayınları
      const charge = clamp((c - BLAST_MIN) / (1 - BLAST_MIN), 0, 1);
      const count = 3 + Math.round(charge * 6);
      const rows = count > 5 ? 2 : 1;
      const dmg = 6 + Math.floor(G.power / 3);
      for (let row = 0; row < rows; row++) {
        const rowCount = row === 0 ? Math.ceil(count / rows) : Math.floor(count / rows);
        const wy = P.wy + 108 + row * 62;
        const bank = terrain(wy, T2);
        const left = bank.L + 10, right = bank.R - 10;
        const hasIsland = bank.IR > bank.IL;
        const spans = hasIsland ? [[left, bank.IL - 8], [bank.IR + 8, right]] : [[left, right]];
        const water = spans.filter(([lo, hi]) => hi > lo);
        const total = water.reduce((sum, [lo, hi]) => sum + hi - lo, 0);
        if (!total) continue;
        for (let i = 0; i < rowCount; i++) {
          let offset = total * (i + (row === 0 ? 0.5 : 0.65)) / rowCount;
          let x = left;
          for (const [lo, hi] of water) {
            if (offset <= hi - lo) { x = lo + offset; break; }
            offset -= hi - lo;
          }
          shots.push({ x: P.x, wy: P.wy + 12, launchX: P.x, launchWY: P.wy + 12,
            targetX: x, targetWY: wy, flight: 0, dmg, mine: true, life: 6 });
        }
      }
      G.fxFlash = 0.16; G.fxCol = BLAST_COLORS[k];
    } else if (k === 8) {      // Prizma: kesintisiz ışın
      G.beamT = Math.max(G.beamT || 0, 1.2 + 0.6 * c); G.beamAcc = 0;
      G.fxFlash = 0.22; G.fxCol = BLAST_COLORS[k]; G.shake = Math.max(G.shake, 3);
    } else pellets(c);
  }
  function fireBlast() {
    const c = P.charge;
    blastFx(c); if (window.META) metaNote(META.on('blast', { ship: G.sled })); vib(25);
    if (G.sled !== 7 && G.power >= 5) G.blastEcho = { t: 0.16, c: c, n: G.power >= POWER_MAX ? 3 : G.power >= 10 ? 2 : 1 };      // yaylım 5'te çift, 10'da üçlü, 16'da dörtlü gider
    for (let i = 0; i < 16; i++) part(P.x + rand(-6, 6), P.wy + 14, rand(-110, 110), rand(40, 190), rand(0.2, 0.45), rand(1.5, 3), i % 2 ? '#fff6da' : '#ffcf8a', true);
    G.blastCd = blastCdMax(); G.shake = Math.max(G.shake, 3 + 3 * c);
    P.charge = 0; P.fireCd = 0.25;
    A.setWeaponCharge(0); A.play('blast');
  }

  // Işık çiti ve girdap: vurulamaz, zamanlama ve yön ister
  function hazard(e, dt, playing) {
    if (e.type === 'beam') {
      const t = (G.t + e.bph) % e.period;
      e.on = t < e.onT; e.warn = !e.on && t > e.period - 0.45;
      if (playing) for (let j = shots.length - 1; j >= 0; j--) {        // uçtaki kulelerden birini vur: çit kalıcı olarak söner
        const s = shots[j];
        if (Math.abs(s.wy - e.wy) < 9 && (Math.abs(s.x - e.minX) < 7 || Math.abs(s.x - e.maxX) < 7)) {
          shots.splice(j, 1);
          e.dead = true;
          boom(Math.abs(s.x - e.minX) < 7 ? e.minX : e.maxX, e.wy, 16, ['#ffffff', '#ffb0c0', '#ff5a7d'], 110);
          G.shake = Math.max(G.shake, 4); A.play('explode');
          addScore(80); pop(e.x, e.wy + 12, 'ÇİT KAPANDI  +80', '#ffb0c0');
          return;
        }
      }
      if (playing && e.on && P.inv <= 0 && !cfg.god && Math.abs(P.wy - e.wy) < 9 && P.x > e.minX - 2 && P.x < e.maxX + 2) die('beam');
    } else if (playing) {
      const dx = e.x - P.x, dy = e.wy - P.wy, d = Math.hypot(dx, dy);
      const reach = e.r * 1.65, core = Math.max(8, e.r * 0.17);
      const k = Math.max(0, 1 - d / reach);
      const speed = clamp(P.speed / (SPEED_CRUISE * G.sm), 0.5, 1.8);
      const strength = (42 + 0.94 * e.r) * Math.min(1.15, e.hard) / Math.sqrt(speed);
      const force = strength * k * (1.3 - 0.3 * k);
      // Dönüş ve radyal akım. Alan dışında yaklaşık yarım saniyede sönümlenir.
      const target = force * (dx + 0.38 * dy) / Math.max(d, 1);
      e.drift += (clamp(target, -108, 108) - e.drift) * (1 - Math.exp(-dt * (k ? 10 : 6)));
      if (Math.abs(e.drift) > 0.05) {
        const pull = clamp(P.x + e.drift * dt, 4, W - 4) - P.x;
        P.x += pull;
        if (mouse.active && !touch.on && !cfg.auto) mouse.mx += pull;
        P.tilt += e.drift * 0.075 * dt;
      }
      if (k > 0) {
        const along = force * (0.39 * dy - 0.2 * dx) / Math.max(1, d);
        P.wy += clamp(along, -P.speed * 0.52, 44) * dt;
      }
      // Mıknatısla toplananlar akımdan kurtulur. Diğerleri gözün kıyısında döner.
      for (const item of coinsL) {
        if (item.pull || Math.abs(item.wy - e.wy) >= reach) continue;
        const x = item.x - e.x, y = item.wy - e.wy, r = Math.hypot(x, y);
        if (r >= reach) continue;
        const flow = 1 - r / reach;
        const angle = Math.atan2(y, x) + (0.45 + 2.1 * flow) * flow * dt;
        const orbit = core + (item.pw ? 17 : 11);
        const radius = Math.max(orbit, r + (orbit - r) * (1 - Math.exp(-flow * dt * 0.85)));
        const nx = e.x + Math.cos(angle) * radius, ny = e.wy + Math.sin(angle) * radius;
        if (!solid(nx, ny)) { item.x = nx; item.wy = ny; }
      }
      if (Math.hypot(e.x - P.x, e.wy - P.wy) < core && P.inv <= 0 && !cfg.god) die('whirl');
    }
  }

  // Bekçi: tur sonundaki geniş alanda kızağın önünde süzülür, ateş eder, avcı salar.
  // Alan bitene kadar indirilemezse kaçar; yol her durumda açılır.
  const BOSS_NAMES = ['GÖZCÜ', 'BUZ ÖRÜMCEĞİ', 'FIRTINA KARTALI', 'BUZ KALESİ', 'KUZEY KRALI', 'BUZ YILANI', 'KRİSTAL GÖZ', 'KAR DEVİ', 'GÖLGE KUZGUN', 'BUZULUN TANRISI'];
  function mkEnt(type, x, wy, hard, o) {
    const sz = SIZE[type], e = { type: type, x: x, wy: wy, vx: 0, hw: sz[0], hh: sz[1], hp: NEWHP[type] || 1, cd: 0.8, rate: 1, hard: hard, flash: 0,
      ph: Math.random() * 6.28, ang: 0, dead: false, armed: true, up: true, sub: 0 };
    if (o) for (const q in o) e[q] = o[q];
    ents.push(e); return e;
  }
  function bossUpdate(e, dt, playing) {
    if (!playing) return false;
    if (!e.on) {
      e.on = true; e.scr = 18; e.onT = G.fly; G.boss = e; G.bossIntro = { t: 0, k: e.kind || 0 }; A.play('bossIn'); G.shake = Math.max(G.shake, 6);
      e.cd = Math.max(e.cd, 2.2); e.cd2 = Math.max(e.cd2, 3); e.cd3 = Math.max(e.cd3, 6);      // giriş sinematiği sırasında ateş etmez
      e.maxHp = e.hp = Math.round(e.baseHp * (1 + 0.06 * G.power + 0.08 * G.wing));      // can: silah gücüne ve dronlara göre katsayı
      tutHint('boss'); vib(60);
    }
    if (e.flee || P.wy > e.arenaEnd) {
      if (!e.flee) { e.flee = true; pop(W / 2, P.wy + 220, 'BEKÇİ KAÇTI', '#ff8f80'); clearUltis(); if (window.META) metaNote(META.on('bossFlee', { kind: e.kind })); e.lg = null; e.ult = null; e.ulti = 0; e.lunge = 0; }
      e.scr -= 240 * dt;
      if (e.scr < -36) { e.dead = true; G.boss = null; }
    } else {
      let scrT = 120;
      if (e.lg) {      // atılım: hızla kızağın üstüne iner, sonra geri çekilir
        const g = e.lg; g.t += dt;
        const ph = g.t < 0.65 ? g.t / 0.65 : g.t < 0.8 ? 1 : g.t < 1.55 ? 1 - (g.t - 0.8) / 0.75 : 0;
        e.lunge = ph; scrT = 120 + (PSY - 6 - 120) * ph;
        if (g.t >= 1.55) { e.lg = null; e.lunge = 0; }
      }
      e.scr += (scrT - e.scr) * Math.min(1, dt * (e.lg ? 10 : 1.4));
    }
    e.wy = P.wy + PSY - e.scr;
    const t = terrain(e.wy, T2);
    const swayX = W / 2 + Math.sin(G.t * 0.9 + e.ph) * (e.kind === 5 ? 110 : 84);
    if (e.ult) { /* özel saldırı boyunca bekçi yerinde durur: kaçış alanı sabit kalsın */ }
    else if (e.lg) e.x = clamp(approach(e.x, e.lg.lx, 520 * dt), t.L + 30, t.R - 30);      // atılımda hedef: başlangıçtaki kızak konumu
    else if (e.tx != null) { e.tx = approach(e.tx, swayX, 22 * dt); e.x = clamp(e.tx, t.L + 46, t.R - 46); }      // kuzgun ışınlandıktan sonra yavaşça yörüngesine döner
    else e.x = clamp(swayX, t.L + 46, t.R - 46);
    if (e.flee) return false;
    e.armorOpen = Math.max(0, (e.armorOpen || 0) - dt);
    e.cd -= dt; e.cd2 -= dt; e.cd3 -= dt;
    const base = Math.atan2(PSY - e.scr, P.x - e.x), rage = e.hp < e.maxHp * 0.4 ? 1.35 : 1, tier = Math.floor(G.sec / BOSS_EVERY);
    const shoot = (a, v) => orbs.push({ x: e.x, wy: e.wy - 12, vx: Math.cos(a) * v, vy: P.speed - Math.sin(a) * v });
    e.spin = (e.spin || 0) + dt * (e.kind === 1 ? 2.6 : 1.2) * rage;
    if (e.lg && e.lg.ring && !e.lg.shot && e.lg.t >= 0.65) { e.lg.shot = true; for (let q = 0; q < 12; q++) shoot(q * Math.PI / 6 + e.spin, 150 * e.hard); A.play('orb'); }
    // --- özel saldırı (ulti): şarj, sonra bekçiye özgü büyük saldırı
    if (!e.ult && e.cd3 <= 0 && e.scr > 70 && !e.lg) {
      const uk = e.kind === 9 ? [0, 4, 6, 5][(e.uc = ((e.uc || 0) + 1) % 4)] : e.kind;
      e.ult = { k: uk, t: 0, fired: false, dur: uk === 8 ? 2.8 : uk === 4 ? 1.4 : 1.1 };
      if (uk === 0) e.x = clamp(e.x, (t.L + t.R) / 2 - 18, (t.L + t.R) / 2 + 18);      // radar: bekçi ortalanır, iki yanda eşit kaçış alanı
      pop(W / 2, P.wy + 200, ULTI_NAMES[e.kind], '#ff8f80'); A.play('warn'); G.shake = Math.max(G.shake, 3);
    }
    if (e.ult) {
      const u = e.ult; u.t += dt; e.ulti = clamp(u.t / 0.9, 0, 1);
      if (u.t >= 0.9 && !u.fired) { u.fired = true; ultiFire(e, u, t, shoot, rage, tier); }
      if (u.fired) ultiTick(e, u, t, shoot, rage);
      if (u.t >= 0.9 + u.dur) { e.ult = null; e.ulti = 0; e.armorOpen = 1.8; e.tx = e.x; e.cd3 = Math.max(4.2, 7.5 - 0.3 * tier) / rage; }      // sonra yörüngesine yumuşakça döner
    }
    if (e.cd <= 0 && e.scr > 70 && !e.ult) {
      const v = 135 * e.hard, k = e.kind === 4 ? Math.floor(G.t / 4) % 4 : e.kind === 9 ? 5 + Math.floor(G.t / 4) % 4 : e.kind;      // 5. ve 10. bekçi önceki desenleri sırayla dener
      if (k === 0) {      // Gözcü: oyuncuya yelpaze
        const n = e.hard > 1.2 ? 5 : 3;
        for (let i = 0; i < n; i++) shoot(base + (i - (n - 1) / 2) * 0.3, v);
        e.cd = 1.9 / e.hard / rage;
      } else if (k === 1) {      // Örümcek: dönen çift spiral
        for (let q = 0; q < 2; q++) shoot(Math.PI / 2 + Math.sin(e.spin) * 1.1 + q * 0.5 - 0.25, v * 0.9);
        e.cd = 0.22 / rage;
      } else if (k === 2) {      // Kartal: geniş yaylım + nişanlı ikili
        if ((e.burst = ((e.burst || 0) + 1) % 3) === 0) { for (let i = 0; i < 11; i++) shoot(Math.PI / 2 + (i - 5) * 0.2, v * 0.85); e.cd = 1.4 / rage; }
        else { shoot(base - 0.06, v * 1.25); shoot(base + 0.06, v * 1.25); e.cd = 0.45 / rage; }
      } else if (k === 3) {      // Kale: aşağı yarım halka dalgası, her seferinde kayık
        const off = (e.wave = ((e.wave || 0) + 1) % 2) * 0.13;
        for (let i = 0; i <= 12; i++) shoot(0.13 + off + i * (Math.PI - 0.26) / 12 - 0.065, v * 0.75);
        e.cd = 1.5 / e.hard / rage;
      } else if (k === 5) {      // Buz Yılanı: birbirine dolanan iki dalgalı akış
        const sw = Math.sin(e.spin * 1.6) * 0.75;
        shoot(Math.PI / 2 + sw - 0.18, v * 0.95); shoot(Math.PI / 2 - sw + 0.18, v * 0.95);
        e.cd = 0.17 / rage;
      } else if (k === 6) {      // Kristal Göz: dönen altı kollu sarmal, arada hızlı nişanlı üçlü
        if ((e.burst = ((e.burst || 0) + 1) % 8) === 0) { for (let q = -1; q <= 1; q++) shoot(base + q * 0.05, v * 1.4); e.cd = 0.5 / rage; }
        else { for (let q = 0; q < 6; q++) shoot(e.spin * 1.3 + q * Math.PI / 3, v * 0.8); e.cd = 0.34 / rage; }
      } else if (k === 7) {      // Kar Devi: havada parçalanan kaya + nişanlı ikili
        if ((e.burst = ((e.burst || 0) + 1) % 3) === 0) {
          orbs.push({ x: e.x, wy: e.wy - 16, vx: (P.x - e.x) * 0.3, vy: P.speed - v * 0.6, big: true, hp: 4, split: 1.05 });
          e.cd = 1.1 / rage;
        } else { shoot(base - 0.08, v * 1.2); shoot(base + 0.08, v * 1.2); e.cd = 0.55 / rage; }
      } else if (k === 8) {      // Gölge Kuzgun: ışınlan, nişanlı beşli, sonra tam halka
        const st = e.burst = ((e.burst || 0) + 1) % 3;
        if (st === 1) {
          for (let q = 0; q < 14; q++) part(e.x + rand(-30, 30), e.wy + rand(-12, 12), rand(-60, 60), P.speed + rand(-40, 40), rand(0.3, 0.6), rand(2, 4), '#9a6bff', true);
          e.tx = rand(t.L + 50, t.R - 50); e.cd = 0.45 / rage;
        } else if (st === 2) { for (let q = -2; q <= 2; q++) shoot(base + q * 0.13, v * 1.1); e.cd = 0.6 / rage; }
        else { for (let q = 0; q < 12; q++) shoot(q * Math.PI / 6 + e.spin, v * 0.7); e.cd = 1.3 / rage; }
      }
      A.play('orb');
    }
    if (e.cd2 <= 0 && e.scr > 70) {
      if (e.kind >= 5) mkEnt('wasp', e.x, e.wy - 22, e.hard, { hp: 1 });      // yeni bekçiler eşekarısı salar
      else ents.push({ type: 'hunter', x: e.x, wy: e.wy - 22, vx: 0, hw: 9, hh: 8, hp: 1, cd: 0, rate: 1, hard: e.hard, flash: 0, ph: G.t, ang: 0, dead: false });
      e.cd2 = 5.5 / e.hard;
    }
    return true;
  }
  // ---- Etap olayları: meteor yağmuru, aurora (çift altın), buz fırtınası
  const meteors = [];
  const EV_NAMES = { meteor: 'METEOR YAĞMURU', aurora: 'AURORA · ÇİFT ALTIN', storm: 'KAR FIRTINASI' };
  function rollEvent(k) {
    G.ev = null;
    if (k < 3 || LV.info(k).boss || Math.random() > 0.32) return;
    const r = Math.random(), kind = r < 0.4 ? 'meteor' : r < 0.7 ? 'aurora' : 'storm';
    G.ev = { k: kind, t: 0, dur: kind === 'meteor' ? 14 : kind === 'aurora' ? 20 : 15, sp: 0, gustT: 0, on: false };
  }
  const evOn = (k) => G.ev && G.ev.on && G.ev.k === k;
  function updateEvent(dt) {
    const ev = G.ev;
    if (ev) {
      ev.t += dt;
      if (!ev.on && ev.t >= 3) { ev.on = true; pop(W / 2, P.wy + 230, EV_NAMES[ev.k] + '!', ev.k === 'aurora' ? '#7dffb0' : '#ff8f80'); A.play(ev.k === 'aurora' ? 'extraLife' : 'blastReady'); }
      if (ev.on && ev.t >= 3 + ev.dur) { G.ev = null; pop(W / 2, P.wy + 200, 'olay bitti', '#ffe9b8'); }
      else if (ev.on) {
        if (ev.k === 'meteor' && (ev.sp -= dt) <= 0) {
          ev.sp = 0.75 - 0.25 * Math.min(1, ev.t / 14);
          const wy = P.wy + rand(130, 420), tt = terrain(wy, T2);
          if (tt.R - tt.L > 50) meteors.push({ x: rand(tt.L + 14, tt.R - 14), wy: wy, h: 1, r: rand(9, 16), rot: rand(0, 6), hp: 2, fall: 1 / rand(1.2, 1.6) });
        }
        if (ev.k === 'storm' && (ev.gustT -= dt) <= 0) { ev.gustT = rand(3, 4.5); G.gust = { dir: Math.random() < 0.5 ? -1 : 1, t: 1.5 }; }
      }
    }
    for (let i = meteors.length - 1; i >= 0; i--) {
      const m = meteors[i]; m.h -= m.fall * dt; m.rot += dt * 2;
      const ay = m.wy + m.h * 380;      // görünen dünya konumu (yükseklik yukarıda gösterilir)
      if (m.h <= 0) {      // çarpma
        boom(m.x, m.wy, 18 + m.r, ['#ffffff', '#ffd27a', '#ff8a5a', '#9fd3e6'], 110 + m.r * 4); G.shake = Math.max(G.shake, 3 + m.r * 0.2); A.play('explode', { x: m.x }); vib(20);
        if (G.mode === 'playing' && P.inv <= 0 && !cfg.god && Math.hypot(P.x - m.x, P.wy - m.wy) < m.r + 20) die('crash');
        meteors.splice(i, 1); continue;
      }
      if (G.mode !== 'playing') continue;
      for (let j = shots.length - 1; j >= 0; j--) {
        const sh = shots[j];
        if (Math.abs(sh.x - m.x) < m.r + 4 && Math.abs(sh.wy - ay) < m.r + 8) {
          if (!(sh.pierce > 0)) shots.splice(j, 1); else sh.pierce--;
          if (--m.hp <= 0) {
            boom(m.x, ay, 14 + m.r, ['#ffffff', '#cfeaff', '#ffb070'], 120); addScore(PTS.meteor); codexKill('meteor'); pop(m.x, ay + 10, '+' + PTS.meteor); A.play('shatter', { x: m.x });
            G.combo++; G.comboT = 1.6; if (window.META) metaNote(META.on('kill', { type: 'meteor', stage: G.sec, byShot: true }));
            meteors.splice(i, 1);
          } else boom(sh.x, sh.wy, 5, ['#ffffff', '#ffd27a'], 60);
          break;
        }
      }
    }
    if (meteors.length > 40) meteors.splice(0, meteors.length - 40);
  }
  function drawEvent() {
    for (let i = 0; i < meteors.length; i++) {      // önce gölgeler, sonra meteorlar
      const m = meteors[i], ty = sy(m.wy);
      if (ty < -40 || ty > H + 40) continue;
      if (window.FOES && FOES.drawMeteorShadow) FOES.drawMeteorShadow(ctx, m.x, ty, m.r, 1 - m.h);
      else { ctx.fillStyle = 'rgba(0,0,0,' + (0.35 * (1 - m.h)) + ')'; ctx.beginPath(); ctx.ellipse(m.x, ty, m.r * (0.5 + 0.5 * (1 - m.h)), m.r * 0.5, 0, 0, 6.3); ctx.fill(); }
    }
    for (let i = 0; i < meteors.length; i++) {
      const m = meteors[i], y = sy(m.wy + m.h * 380);
      if (y < -60 || y > H + 40) continue;
      if (G.mode === 'playing') codexSee('meteor');
      if (window.FOES && FOES.drawMeteor) FOES.drawMeteor(ctx, m, m.x, y, G.t);
      else { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(m.x, y, m.r * 2.4, '255,150,70', 0.6); ctx.restore(); ctx.fillStyle = '#6b5a4a'; ctx.beginPath(); ctx.arc(m.x, y, m.r, 0, 6.3); ctx.fill(); }
    }
    if (evOn('aurora')) {      // gökyüzünde dalgalanan ışık şeritleri
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let q = 0; q < 3; q++) {
        const g = ctx.createLinearGradient(0, 20 + q * 40, 0, 120 + q * 40);
        g.addColorStop(0, 'rgba(' + (q === 1 ? '180,120,255' : '90,255,170') + ',0)'); g.addColorStop(0.5, 'rgba(' + (q === 1 ? '180,120,255' : '90,255,170') + ',0.16)'); g.addColorStop(1, 'rgba(90,255,170,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-10, 20 + q * 40);
        for (let x = -10; x <= W + 10; x += 20) ctx.lineTo(x, 20 + q * 40 + Math.sin(x * 0.02 + G.t * (0.7 + q * 0.2) + q) * 18);
        for (let x = W + 10; x >= -10; x -= 20) ctx.lineTo(x, 120 + q * 40 + Math.sin(x * 0.02 + G.t * (0.7 + q * 0.2) + q + 1) * 18);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
  }
  // ---- Ara bekçiler (6., 16., 26… etap ortası): daha küçük, tek özel saldırılı
  const MINI_NAMES = ['BUZ GÖZCÜSÜ', 'KUTUP KALAMARI', 'KIRAĞI ŞAHİNİ'];
  function updateMini(dt) {
    for (let i = 0; i < ents.length; i++) {
      const e = ents[i];
      if (e.type !== 'mini' || e.dead) continue;
      const y = sy(e.wy);
      if (!e.on) {
        if (y < -40 || G.mode !== 'playing') continue;
        e.on = true; e.scr = -40; e.life = 18; e.mk = Math.floor(G.sec / 10) % 3; e.cd = 1.4; e.cd3 = 5; e.spin = 0;
        e.maxHp = e.hp = Math.round((70 + 18 * Math.floor(G.sec / 10)) * (1 + 0.08 * G.power + 0.1 * G.wing));
        pop(W / 2, P.wy + 240, 'ARA BEKÇİ · ' + MINI_NAMES[e.mk], '#ffcf8a'); A.play('warn'); vib(40);
      }
      if (G.mode !== 'playing') continue;
      e.life -= dt; e.cd -= dt; e.cd3 -= dt;
      if (e.life <= 0) { e.scr -= 220 * dt; if (e.scr < -40) { e.dead = true; pop(W / 2, P.wy + 200, 'ARA BEKÇİ KAÇTI', '#ff8f80'); } }
      else if (e.dash) { const g = e.dash; g.t += dt; const ph = g.t < 0.6 ? g.t / 0.6 : g.t < 0.75 ? 1 : g.t < 1.35 ? 1 - (g.t - 0.75) / 0.6 : 0; e.lunge = ph; e.scr += (150 + (PSY - 10 - 150) * ph - e.scr) * Math.min(1, dt * 12); e.x = approach(e.x, g.lx, 560 * dt); if (g.t >= 1.35) { e.dash = null; e.lunge = 0; } }
      else e.scr += ((e.mk === 0 ? 150 + 140 * clamp((e.walk || 0) / 5, 0, 1) : 150) - e.scr) * Math.min(1, dt * 1.6);      // kıyı kulesi: 5 sn kıyı boyunca aşağı yürür
      e.wy = P.wy + PSY - e.scr;
      const t = terrain(e.wy, T2);
      if (e.mk === 0) {      // kıyı kulesi: karada yürür (en çok 5 sn), durur, lazeri kilitler, sonra karşı kıyıya sıçrar
        if (!e.side) e.side = Math.random() < 0.5 ? -1 : 1;
        e.land = true;
        const tx = clamp(e.side < 0 ? t.L - 16 : t.R + 16, 14, W - 14);      // karada, kıyı çizgisinin hemen dışında
        if (e.hop !== undefined && e.hop < 1) {
          e.hop = Math.min(1, e.hop + dt * 1.6); e.lunge = Math.sin(e.hop * Math.PI) * 0.8;
          if (e.hopX0 === undefined) e.hopX0 = e.x;
          e.x = e.hopX0 + (tx - e.hopX0) * e.hop;
          if (e.hop >= 1) { e.hopX0 = undefined; e.lunge = 0; }
        } else if (!e.ult) { e.walk = (e.walk || 0) + dt; e.x = approach(e.x, tx, 160 * dt); }
      } else if (!e.dash && !e.ult) e.x = clamp(W / 2 + Math.sin(G.t * (e.mk === 2 ? 1.9 : 1.1) + e.ph) * (e.mk === 2 ? 105 : 70), t.L + 28, t.R - 28);
      if (e.life <= 0 || e.scr < 60) continue;
      const base = Math.atan2(PSY - e.scr, P.x - e.x);
      const shoot = (a, v) => orbs.push({ x: e.x, wy: e.wy - 8, vx: Math.cos(a) * v, vy: P.speed - Math.sin(a) * v });
      e.spin += dt * 2.2;
      if (e.ult) {      // özel saldırı şarjı
        e.ult.t += dt; e.ulti = clamp(e.ult.t / 0.8, 0, 1);
        if (e.ult.t >= 0.8 && !e.ult.f) {
          e.ult.f = true;
          if (e.mk === 0) { lasers.push({ e: e, ang: base, sweep: 0, warn: 1.8, lock: 0.8, dur: 0.45, len: 560, w: 6, t: 0, track: true, col: '120,190,255' }); }      // 1 sn izler, 0,8 sn kilitli bekler (kaç!), sonra ateş
          else if (e.mk === 1) { for (let q = 0; q < 10; q++) shoot(q * 0.628 + e.spin, 120 * e.hard); for (let q = 0; q < 2; q++) mkEnt('shard', e.x + (q ? 14 : -14), e.wy, e.hard, { vx: q ? 90 : -90 }); A.play('orb'); }
          else { e.dash = { t: 0, lx: P.x }; A.play('bigExplode'); }
        }
        if (e.ult.t >= (e.mk === 0 ? 3.2 : 1.6)) { e.ult = null; e.ulti = 0; e.cd3 = 5.5; if (e.mk === 0) { e.side = -e.side; e.hop = 0; e.walk = 0; A.play('shatter'); } }      // kıyı kulesi karşı kıyıya atlar
        continue;
      }
      if (e.mk === 0 ? (e.walk || 0) >= 5 && !(e.hop < 1) : e.cd3 <= 0) { e.ult = { t: 0, f: false }; pop(e.x, e.wy + 30, e.mk === 0 ? 'KİLİTLENİYOR' : e.mk === 1 ? 'MÜREKKEP HALKASI' : 'DALIŞ', '#ff8f80'); continue; }
      if (e.cd <= 0) {
        const v = 125 * e.hard;
        if (e.mk === 0) { for (let q = 0; q < 3; q++) shoot(e.spin * 1.4 + q * 2.094, v); e.cd = 0.8; }
        else if (e.mk === 1) { for (let q = -1; q <= 1; q++) shoot(base + q * 0.2, v * 1.1); e.cd = 1.3; }
        else { for (let q = -3; q <= 3; q++) shoot(Math.PI / 2 + q * 0.17, v * 0.9); e.cd = 1.5; }
        A.play('orb');
      }
    }
  }
  // ---- Öğretici: ilk oyunda kısa ipuçları
  // Öğretici: her özellik ilk kez görüldüğünde oyun durur, kısa bir kart çıkar, DEVAM ET ile sürer
  const TIPS = {
    move: { t: 'UÇUŞ', ic: 'move', d: IS_TOUCH ? ['Parmağını sağa sola sürükle: dümen.', 'Yukarı it: hızlan · aşağı çek: yavaşla.', 'Ateş otomatik.'] : ['← → ile dümen, ↑ ↓ ile hız.', 'Boşluk ya da tık: ateş.', 'Fareyle de uçabilirsin.'] },
    fuel: { t: 'GÖREVİN', ic: 'fuel', d: ['Kargoyu kanyonun sonundaki Ana Üs\'e taşı.', 'Alttaki çubuk geminin kendi yakıtı: biterse düşersin.'] },
    vent: { t: 'YAKIT İSTASYONU', ic: 'fuel', d: ['Üstünden ne kadar yavaş geçersen', 'o kadar çok yakıt alırsın.'] },
    enemy: { t: 'DÜŞMANLAR', ic: 'enemy', d: ['Ateş et ya da kaç. Çarpmak bir gemiye mal olur.', 'Art arda vuruşlar KOMBO çarpanı verir.'] },
    pw: { t: 'GÜÇLENDİRME', ic: 'pw', d: ['Dönen kutular güç verir: silah, kalkan,', 'mıknatıs, dron ve dahası. Hepsi KARTLAR\'da.'] },
    coin: { t: 'ALTIN', ic: 'coin', d: ['Altınla mağazadan gemi ve pilot alırsın,', 'kaldığın etaptan devam edebilirsin.'] },
    blast: { t: 'PATLAMA', ic: 'blast', d: IS_TOUCH ? ['PATLAMA düğmesine dokun ya da basılı tut,', 'bırakınca şarjlı patlama ateşler.'] : ['Ateşi basılı tut, şarj olsun;', 'bırakınca patlama ateşler. Her geminin patlaması farklı.'] },
    nuke: { t: 'BUZ FIRTINASI', ic: 'nuke', d: [IS_TOUCH ? 'FIRTINA düğmesi' : 'X ya da sağ tık:', 'ekrandaki bütün düşmanları ve mermileri siler. 60 sn dolum.'] },
    gate: { t: 'FENER', ic: 'gate', d: ['Her fener yoldaki bir karakol ve kayıt noktası.', '100. etap Ana Üs: oraya varınca görev biter.'] },
    boss: { t: 'BEKÇİ!', ic: 'boss', d: ['Her 10 etapta bir bekçi gelir.', 'Kırmızı uyarılar özel saldırıdır: yeşil alana kaç.'] }
  };
  const PW_TIP = { pw: ['SİLAH GÜÇLENDİ', 'Her turuncu kutu silahını bir kademe büyütür:', 'hızlı atış, çift, üçlü, seken ve delici mermi.'], sh: ['KALKAN', 'Bir darbeyi emer.', 'Kırılınca kısa süre dokunulmaz olursun.'], wing: ['YARDIMCI DRONLAR', 'İki yanında uçup güdümlü füze atarlar.', 'Değdikleri güçlendirmeyi de toplarlar.'],
    mag: ['MIKNATIS', 'Yakındaki altın ve kutuları sana çeker.', 'Üç kademe; her kademede menzil artar.'], wd: ['RÜZGÂR KALKANI', 'Ölene kadar rüzgâr seni itemez.', ''], sk: ['SÜZÜLME MOTORU', 'Kıyıya çarpınca bir kez üstünden süzülürsün.', 'Karada 5 saniyeden fazla kalma!'],
    tm: ['ZAMAN YAVAŞLADI', '4 saniye düşmanlar ve mermiler yavaş.', 'Sen normal hızdasın.'], gh: ['HAYALET', '6 saniye kıyılardan geçebilirsin.', ''], x2: ['ÇİFT PUAN', '10 saniye tüm puanlar iki kat.', ''], fu: ['YAKIT DOLUMU', 'Deposu anında doldurur.', ''] };
  for (const k in PW_TIP) TIPS['pw_' + k] = { t: PW_TIP[k][0], ic: 'pwk', d: PW_TIP[k].slice(1).filter(Boolean) };
  const tipSeen = (function () { try { return JSON.parse(store('bg_tips') || '{}') || {}; } catch (_) { return {}; } })();
  function tutHint(k) {
    if (!TIPS[k] || tipSeen[k] || G.mode !== 'playing' || cfg.auto) return;
    if (k !== 'boss' && G.fly - (G.lastTipFly || -99) < 9) return;      // kartlar arasında en az 9 sn uçuş
    G.lastTipFly = G.fly;
    tipSeen[k] = 1; store('bg_tips', JSON.stringify(tipSeen));
    G.mode = 'tip'; G.tipK = k; G.tipT = 0; mouse.down = false; A.pause && A.play('blastReady');
  }
  function tipClose() {
    if (G.mode !== 'tip' || G.tipT < 0.35) return;
    G.mode = 'playing'; G.tipK = null; P.fireCd = 0.15; A.play('click');
    if (mouse.active) lockPointer();
  }
  const TIP_BTN = { x: 70, y: 412, w: 220, h: 44 };
  function tipIcon(tp, cx, cy, sc) {      // ipucunun kendi simgesi (sc: ölçek)
    ctx.save(); ctx.translate(cx, cy); ctx.scale(sc, sc); ctx.strokeStyle = '#ffe9b8'; ctx.fillStyle = '#ffe9b8'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const ic = tp.ic;
    if (ic === 'pwk') { ctx.restore(); const cc = CODEX.find((q) => q.k === G.tipK); if (cc) codexPortrait(cc, cx, cy, 2.4 * sc, G.t); ctx.save(); ctx.translate(cx, cy); ctx.scale(sc, sc); }
    else if (ic === 'move') { ctx.beginPath(); ctx.moveTo(-20, 0); ctx.lineTo(20, 0); ctx.moveTo(-14, -6); ctx.lineTo(-20, 0); ctx.lineTo(-14, 6); ctx.moveTo(14, -6); ctx.lineTo(20, 0); ctx.lineTo(14, 6); ctx.moveTo(0, -18); ctx.lineTo(0, 18); ctx.moveTo(-6, -12); ctx.lineTo(0, -18); ctx.lineTo(6, -12); ctx.stroke(); }
    else if (ic === 'fuel') { ctx.beginPath(); ctx.moveTo(0, -18); ctx.bezierCurveTo(14, -2, 12, 14, 0, 14); ctx.bezierCurveTo(-12, 14, -14, -2, 0, -18); ctx.stroke(); ctx.fillStyle = '#ffba68'; ctx.beginPath(); ctx.arc(0, 6, 5, 0, 6.3); ctx.fill(); }
    else if (ic === 'enemy') { ctx.beginPath(); ctx.arc(0, 0, 13, 0, 6.3); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(0, -8); ctx.moveTo(0, 8); ctx.lineTo(0, 20); ctx.moveTo(-20, 0); ctx.lineTo(-8, 0); ctx.moveTo(8, 0); ctx.lineTo(20, 0); ctx.stroke(); }
    else if (ic === 'pw') { ctx.rotate(G.t * 1.6); ctx.fillStyle = '#ff7a1f'; ctx.beginPath(); ctx.roundRect(-12, -12, 24, 24, 5); ctx.fill(); ctx.strokeStyle = '#fff1dc'; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.fillRect(-2, -8, 4, 16); ctx.fillRect(-8, -2, 16, 4); }
    else if (ic === 'coin') { ctx.restore(); coinIcon(cx, cy, 13 * sc, Math.abs(Math.cos(G.t * 3)) * 0.65 + 0.35); ctx.save(); ctx.translate(cx, cy); ctx.scale(sc, sc); }
    else if (ic === 'blast') { for (let q = -2; q <= 2; q++) { const an = -Math.PI / 2 + q * 0.3; ctx.beginPath(); ctx.moveTo(Math.cos(an) * 4, 10 + Math.sin(an) * 4); ctx.lineTo(Math.cos(an) * 22, 10 + Math.sin(an) * 22); ctx.stroke(); } }
    else if (ic === 'nuke') { ctx.beginPath(); ctx.arc(0, 0, 4, 0, 6.3); ctx.fill(); for (let q = 0; q < 3; q++) { const an = q * 2.094 - Math.PI / 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 18, an - 0.45, an + 0.45); ctx.closePath(); ctx.fill(); } }
    else if (ic === 'gate') { ctx.fillRect(-3, -16, 6, 30); ctx.beginPath(); ctx.arc(0, -18, 5, 0, 6.3); ctx.fill(); ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(0, -18, 16, '255,220,140', 0.7); ctx.restore(); }
    else { ctx.beginPath(); ctx.moveTo(-18, -8); ctx.lineTo(-8, -14); ctx.lineTo(8, -14); ctx.lineTo(18, -8); ctx.lineTo(12, 10); ctx.lineTo(0, 16); ctx.lineTo(-12, 10); ctx.closePath(); ctx.stroke(); ctx.fillStyle = '#ff6a5a'; ctx.beginPath(); ctx.arc(-6, -3, 3, 0, 6.3); ctx.arc(6, -3, 3, 0, 6.3); ctx.fill(); }
    ctx.restore();
  }
  function tipWrap(str, maxW, font) {      // paragrafı balon genişliğine göre satırlara böl
    ctx.font = font;
    const out = []; let cur = '';
    for (const w of str.split(' ')) {
      const n = cur ? cur + ' ' + w : w;
      if (cur && ctx.measureText(n).width > maxW) { out.push(cur); cur = w; } else cur = n;
    }
    if (cur) out.push(cur);
    return out;
  }
  // İpucu kartı: pilot NOVA solda, konuşma balonunda başlık + açıklama, altta DEVAM ET.
  // Dokunma alanı (10-input: 36,206,288,266) ve TIP_BTN değişmedi.
  function drawTip() {
    const tp = TIPS[G.tipK]; if (!tp) return;
    const T = G.tipT, a = Math.min(1, T * 6);
    dim(0.6 * a);
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(8,18,30,0.9)'; ctx.beginPath(); ctx.roundRect(36, 206, 288, 266, 16); ctx.fill();
    ctx.strokeStyle = 'rgba(255,207,138,0.55)'; ctx.lineWidth = 1.4; ctx.stroke();
    // balon ölçüleri ve metin
    const ts = txtScale(), bx = 124, bw = 192, pad = 12, fs = 14.5 * ts, lh = 18 * ts;
    const bf = '600 ' + fs + 'px ' + FONT;
    const lines = tipWrap((window.I18N ? tp.d.map((l) => I18N.t(l)) : tp.d).join(' '), bw - pad * 2, bf);
    const bh = 46 * ts + lines.length * lh + 8;
    const by = Math.max(218, 314 - bh / 2), ay = clamp(by + bh / 2 + 4, 262, 352);
    // NOVA portresi (pop girişi)
    const pk = Math.min(1, T / 0.25), ps = pk < 1 ? 0.55 + 0.45 * pk + 0.18 * Math.sin(Math.PI * pk) : 1;
    ctx.save(); ctx.translate(78, ay); ctx.scale(ps, ps);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(0, 0, 50, '255,190,110', 0.28); ctx.restore();
    if (window.COS) COS.drawAvatar(ctx, 0, 0, 0, 34, G.t);
    ctx.strokeStyle = '#ffcf8a'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(0, 0, 35.5, 0, 6.3); ctx.stroke();
    ctx.fillStyle = '#ff8a2a'; ctx.beginPath(); ctx.roundRect(-25, 30, 50, 17, 6); ctx.fill();
    ctx.strokeStyle = '#0b111b'; ctx.lineWidth = 1.6; ctx.stroke();
    text('NOVA', 0, 43, 13, '#ffffff', 'center', 700);
    ctx.restore();
    // konuşma balonu: kuyruğun ucundan büyüyerek açılır
    const bk = Math.min(1, Math.max(0, (T - 0.05) / 0.2)), bs = 0.8 + 0.2 * bk + 0.06 * Math.sin(Math.PI * bk);
    const tx = bx - 14, ty = ay + 2;
    ctx.save(); ctx.globalAlpha = a * (0.35 + 0.65 * bk); ctx.translate(tx, ty); ctx.scale(bs, bs); ctx.translate(-tx, -ty);
    const bubble = () => {
      ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 14);
      ctx.moveTo(bx + 1, ay - 12); ctx.lineTo(tx, ty); ctx.lineTo(bx + 1, ay + 6);
    };
    ctx.save(); ctx.translate(3, 4); bubble(); ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fill(); ctx.restore();      // çizgi roman gölgesi
    bubble(); ctx.fillStyle = '#f6f9ff'; ctx.fill('nonzero');
    ctx.strokeStyle = '#0b111b'; ctx.lineWidth = 2.6; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(bx + 1.6, ay - 10.5); ctx.lineTo(bx + 1.6, ay + 4.5); ctx.strokeStyle = '#f6f9ff'; ctx.lineWidth = 3; ctx.stroke();      // kuyruk ile balon birleşimi
    // başlık
    ctx.font = '700 ' + (20 * ts) + 'px ' + FONT; ctx.textAlign = 'left';
    const tw = ctx.measureText(tp.t).width, tmax = bw - pad - 34;
    if (tw > tmax) ctx.font = '700 ' + (20 * ts * tmax / tw) + 'px ' + FONT;
    ctx.fillStyle = G.tipK === 'boss' ? '#c4202e' : '#d2541a'; ctx.fillText(tp.t, bx + pad, by + 27 * ts);
    ctx.fillStyle = 'rgba(11,17,27,0.14)'; ctx.fillRect(bx + pad, by + 35 * ts, bw - pad * 2, 1.5);
    // açıklama: 0.4 sn'de daktilo gibi açılır
    const total = lines.reduce((n, l) => n + l.length, 0);
    let left = T >= 0.4 ? total : Math.floor(total * T / 0.4);
    ctx.font = bf; ctx.fillStyle = '#16263a';
    for (let i = 0; i < lines.length && left > 0; i++) {
      ctx.fillText(lines[i].slice(0, left), bx + pad, by + 46 * ts + 8 + i * lh);
      left -= lines[i].length;
    }
    // köşe rozeti: ipucunun kendi simgesi
    const ix = bx + bw - 12, iy = by + 10;
    ctx.fillStyle = '#10233a'; ctx.beginPath(); ctx.arc(ix, iy, 18, 0, 6.3); ctx.fill();
    ctx.strokeStyle = '#0b111b'; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.strokeStyle = '#ffcf8a'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(ix, iy, 16, 0, 6.3); ctx.stroke();
    ctx.save(); ctx.beginPath(); ctx.arc(ix, iy, 16, 0, 6.3); ctx.clip(); tipIcon(tp, ix, iy, 0.55); ctx.restore();
    ctx.restore();
    button(TIP_BTN, 'DEVAM ET', null, true, true);
    ctx.restore();
  }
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
  const fStyle = () => FORT_STYLE[G.av] ? G.av : -1;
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
  function fortTurretTick(t, level, dt, rush) {
    if (!level) return;
    t.cooldown = Math.max(0, t.cooldown - dt * (rush || 1) / FORT_PLAY_SPEED);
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
    const deepPenalty = clamp((block.deep || 0) * 0.05, 0, 0.5);      // sonsuzda taret tek başına yetmez: yükseltme gerekir
    const fraction = Math.max(0.22, 0.84 + (level - 1) * 0.04 - latePenalty - deepPenalty);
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
    if (F.parts.length < FT.MAX_PARTS) F.parts.push({ k: 'ring', x: block.x, y: block.y, vx: 0, vy: 0, tl: 0.42, max: 0.42, life: 1, r: radius, g: 0 });
  }

  function fortFire(x, y, dmg, drone) {
    const multi = drone ? 0 : fLv('multi'), pierce = F.mods.pierce > 0 ? 1 : 0;
    const bonusPerCard = Math.max(1, Math.round(fDmgAt(F.sv.levels.dmg) * (drone ? 0.125 : 0.25)));
    const damage = Math.max(1, Math.round(dmg)) + fLv('dd') * bonusPerCard;
    const add = (ox, vx) => { if (F.shots.length < FT.MAX_SHOTS) F.shots.push({ x: x + ox, y: y, vx: drone ? 0 : vx, vy: drone ? -FORT_DRONE_FLIGHT.speed : -FT.SHOT_V, dmg: damage, pierce: pierce, last: 0, drone: drone, homing: drone }); };
    if (multi === 1) { add(-7, 0); add(7, 0); }      // paralel namlular: yelpaze yok
    else if (multi >= 2) { add(-12, 0); add(0, 0); add(12, 0); }
    else add(0, 0);
  }
  const FORT_DRONE_OFFSETS = [[-23, 4], [23, 4]];
  function fDronePos(i) {
    const [dx, dy] = FORT_DRONE_OFFSETS[i];
    return [clamp(F.x + dx, 10, W - 10), FT.SHIP_Y + dy + Math.sin(G.t * 4 + i * 2) * 1.5];
  }
  function fortCollectsDrop(drop) {
    const reach = fStyle() === 0 ? 2.2 : 1;      // Nova: kartları uzaktan toplar
    if (Math.abs(drop.x - F.x) < 30 * reach && Math.abs(drop.y - FT.SHIP_Y) < 28 * reach) return true;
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
    A.play('click');
  }
  function fortAutoMove(dt) {
    F.autoCd -= dt;
    if (F.autoCd <= 0) {
      F.autoCd = 0.14;
      let best = -Infinity, cardScore = -Infinity, cardX = null, threatScore = -Infinity, threatX = null;
      const cardPriorityY = FT.LINE_Y - 3 * FT.ROW_GAP;
      F.autoX = F.x;
      let danger = null, dangerY = FT.LINE_Y - 2.5 * FT.ROW_GAP;      // üsse en yakın buz: her şeyden önce o kırılır
      for (const b of F.blocks) {
        if (b.h <= 0 || b.y - fBH(b) / 2 > FT.SHIP_Y - 18) continue;
        const x = b.boss ? clamp(F.x, b.x - 115, b.x + 115) : b.x + (b.weakOffset || 0);
        const bottom = b.y + fBH(b) / 2;
        if (bottom > dangerY || (danger && bottom === dangerY && Math.abs(x - F.x) < Math.abs(danger - F.x))) { dangerY = bottom; danger = x; }
        const score = b.y * 2.5 - Math.abs(x - F.x) * 0.5 + (b.boss ? 60 : 0);      // alt sıra yandaki üst sıradan hep önce gelir
        if (score > best) { best = score; F.autoX = x; }
        if (b.y >= H / 2 && score > threatScore) { threatScore = score; threatX = x; }
        const usableCard = b.y >= cardPriorityY && b.mod && fortCardAvailable(b.mod);
        if (usableCard && score > cardScore) { cardScore = score; cardX = x; }
      }
      let collecting = false;
      let turretDrop = null, turretDistance = Infinity;
      for (const d of F.drops) {
        const turret = d.k === 'turret';
        if (!fortCardAvailable(d.k)) continue;
        if (d.y > FT.SHIP_Y + 20) continue;      // düşen kart nerede olursa olsun: yetişilebiliyorsa altına geç
        const distance = Math.abs(d.x - F.x);
        if (distance / 360 > (FT.SHIP_Y + 22 - d.y) / 130) continue;
        if (turret && distance < turretDistance) { turretDrop = d; turretDistance = distance; }
        const score = FT.SHIP_Y + 30 - distance * 0.4 + (FGOLD[d.k] ? 45 : 0);
        if (!collecting || score > best) { best = score; F.autoX = d.x; collecting = true; }
      }
      let icicle = null;      // havadaki sarkıt: üsse en yakın olan, karttan sonra ilk hedef
      for (const ic of F.icicles) if (ic.warn <= 0 && ic.h > 0 && ic.y < FT.SHIP_Y - 24 && (!icicle || ic.y > icicle.y)) icicle = ic;
      if (turretDrop) F.autoX = turretDrop.x;      // düşen kart her şeyden önce
      else if (icicle && !collecting) F.autoX = icicle.x;
      else if (collecting) { /* F.autoX zaten kartın altı */ }
      else if (danger !== null) F.autoX = danger;
      else if (cardX !== null) F.autoX = cardX;
      else if (!collecting) F.autoX = threatX ?? F.autoX;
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
    block.y += speed * dt;      // bekçi blok da düz iner: yalpalama ve hız dalgalanması kaldırıldı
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

  function fortShellContact(block, x0, y0, x1, y1, radius) {
    let enter = 0, exit = 1;
    const hull = radius + (block.boss && radius > 0 ? 3 : 0);
    const axes = [
      [x0 - (block.prevX ?? block.x), x1 - block.x, fBW(block) / 2 + (hull || 3)],
      [y0 - (block.prevY ?? block.y), y1 - block.y, fBH(block) / 2 + (hull || 4)]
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
    const radius = shot.turret ? fortShellRadius(shot.turret) : 0;
    while (true) {
      let first = null, time = Infinity;
      for (const block of F.blocks) {
        if (block.h <= 0 || shot.hits.has(block.id)) continue;
        const contact = fortShellContact(block, x0, y0, x, y, radius);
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
      } else {
        fortTurretImpact(first, shot);
        if (first.boss && first.h > 0) return true;
      }
      if (shot.pierce === 0) return true;
      shot.pierce--;
    }
    shot.x = x; shot.y = y;
    return false;
  }

  function fortPlay(dt) {
    if (F.supply) {      // ikmal seçimi: oyun bekler; süre dolarsa can azsa onarım, değilse hızlı atış (kristal kendiliğinden seçilmez)
      F.supply.t += dt;
      if (F.supply.t >= FORT_SUPPLY.WAIT) fortSupplyPick(F.hp < F.hpMax * 0.6 ? 0 : 1);
      return;
    }
    fortBreathTick(dt);
    const realDt = dt;
    dt *= FORT_PLAY_SPEED;
    const rush = F.rush ? FORT_SUPPLY.RUSH : 1;
    const L = F.sv.levels;
    // hareket: klavye / kol hız verir, fare hedef verir, dokunmatik sürükleme doğrudan taşır
    let dir = (keys.left ? -1 : 0) + (keys.right ? 1 : 0) + (pad.ax || 0);
    if (dir) { F.tx = null; F.x += clamp(dir, -1, 1) * 330 * dt; }
    else if (F.auto) fortAutoMove(dt);
    else if (F.tx != null) F.x = approach(F.x, F.tx, 900 * dt);
    F.x = clamp(F.x, 36, W - 36);
    // ateş
    const dmg = fDmgAt(L.dmg);
    F.fireCd -= dt * rush;
    if (F.fireCd <= 0) { F.fireCd += 1 / fRateAt(L.rate); if (F.fireCd < 0) F.fireCd = 0; fortFire(F.x, FT.SHIP_Y - 18, dmg, false); }
    const drones = fDrones();
    if (drones) {
      F.droneCd = Math.max(0, F.droneCd - dt * (fStyle() === 8 ? 1.25 : 1) / FORT_PLAY_SPEED);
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
    const v = F.mods.freeze > 0 || F.breathT > 0 ? 0 : fSpeedAt(F.curWave);
    for (let i = 0; i < F.blocks.length; i++) {
      const b = F.blocks[i];
      if (b.flash > 0) b.flash -= dt * 8;
      b.prevX = b.x; b.prevY = b.y;
      fortMoveIce(b, v, dt);
      if (b.goldWeak > 0) b.goldWeak = Math.max(0, b.goldWeak - dt / FORT_PLAY_SPEED);
      if (b.h > 0 && b.y + fBH(b) / 2 >= FT.LINE_Y) { fortLoseLife(b); if (G.mode !== 'fort') break; }
    }
    if (G.mode !== 'fort') return;
    fortIcicleTick(realDt);
    if (G.mode !== 'fort') return;
    F.lastRowY += v * dt;
    if (fLv('turret')) {
      for (let i = 0; i < F.turrets.length; i++) fortTurretTick(F.turrets[i], fTurretLevel(i), dt, rush * (fStyle() === 6 ? 1.25 : 1));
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
      if (!gone && F.icicles.length && fortIcicleShot(s)) gone = true;
      if (s.turret || s.gold || s.assistLance) gone = fortShellCollisions(s, x0, y0) || gone;
      else if (!gone) {
        for (let j = 0; j < F.blocks.length; j++) {
          const b = F.blocks[j];
          if (b.h <= 0 || b.id === s.last) continue;
          if (Math.abs(s.x - b.x) <= fBW(b) / 2 && Math.abs(s.y - b.y) < fBH(b) / 2 + 4) {
            fortHit(b, s.dmg, s.x, !s.homing);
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
    if (F.rowsSpawned < F.nextMissionRow && (F.lastRowY >= FT.TOP_Y + F.gap || F.blocks.length === 0) && F.blocks.length <= FT.MAX_BLOCKS - FT.LANES.length) {
      fortRow(F.blocks.length === 0 ? FT.TOP_Y + FT.ROW_GAP / 2 : FT.TOP_Y);
    }
    // modül düşüşleri: önce süzülür, sonra gemiye uçar
    for (let i = F.drops.length - 1; i >= 0; i--) {
      const d = F.drops[i];
      if (!fortCardAvailable(d.k)) { F.drops.splice(i, 1); continue; }
      d.t += dt;
      d.y += (d.t < 0.25 ? d.vy : 130) * dt; d.x += Math.sin(d.t * 3 + d.k.length) * 12 * dt;      // aşağı süzülür; yakalamak için altına gir
      if (fortCollectsDrop(d)) { fortActivate(d.k); F.drops.splice(i, 1); }
      else if (d.y > 680) F.drops.splice(i, 1);      // kaçırıldı
    }
    if (F.endless) {      // sonsuz mod ödülü: her 10 ek sırada büyüyen kristal bonusu
      const earned = Math.floor((F.rowsCleared - F.endlessFrom) / 10);
      while (F.bonusN < earned) {
        F.bonusN++;
        const bonus = Math.ceil(fCryAt(F.curWave) * 15 * (1 + 0.25 * (F.bonusN - 1)));
        F.sv.crystals += bonus; F.runCry += bonus; F.cryPulse = 0.6;
        F.banner = 'SONSUZ BONUSU · +' + ffmt(bonus) + ' KRİSTAL'; F.bannerT = 0; A.play('buy');
      }
    }
    if (F.rowsCleared >= F.nextMissionRow && F.drops.length === 0) {
      fortEnd(true);
      return;
    }
    if (F.rowsCleared >= F.nextSupply && F.blocks.length) {      // ikmal aralığı dolduğunda (görev sonu hariç)
      F.nextSupply += fSupplyEvery(); F.rush = false;
      F.supply = { t: 0, full: F.hp >= F.hpMax, cry: Math.ceil(fCryAt(F.curWave) * FORT_SUPPLY.CRY) }; F.drag = null; F.tx = null; A.play('lapDone');
    }
    fortDailyTick(); F.stylePulse = Math.max(0, (F.stylePulse || 0) - dt * 1.5);
    F.saveT += dt; if (F.saveT > 5) { F.saveT = 0; saveFort(); }
  }
  const FORT_ASSIST_LINES = [
    'DAYAN, YETİŞTİM!', 'ARKANI KOLLUYORUM!', 'BUZLARI BANA BIRAK!', 'YOLU AÇIYORUM!',
    'ÜSSÜ BIRAKMAYIZ!', 'TAM ZAMANINDA!', 'KANADINDAYIM!', 'SIRA BENDE!',
    'HATTI TUT!', 'TAKVİYE BURADA!', 'SEN ÜSSE BAK!', 'BERABER KIRARIZ!',
    'BİR GEÇİŞ YAPACAĞIM!', 'BU DALGA BENDEN!', 'GÖZÜM HEDEFTE!', 'BANA BİR KORİDOR AÇ!',
    'HATTA GİRİYORUM!', 'BURAYI TUTARIZ!'
  ];
  let lastFortAssistLine = -1;

  function fortCallAssist(id) {
    const pilot = window.COS && COS.AVATARS.find(item => item.id === id);
    if (!pilot) return;
    const choices = FORT_ASSIST_LINES.length - (lastFortAssistLine >= 0 ? 1 : 0);
    let lineIndex = Math.floor(Math.random() * choices);
    if (lastFortAssistLine >= 0 && lineIndex >= lastFortAssistLine) lineIndex++;
    lastFortAssistLine = lineIndex;
    F.assist = { pilot, line: FORT_ASSIST_LINES[lineIndex], side: Math.random() < 0.5 ? 1 : -1, time: 0, next: 0, hits: new Set() };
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
    const gapTo = (block, mine) => Math.hypot(Math.max(0, Math.abs(block.x - mine.x) - fBW(block) / 2), Math.max(0, Math.abs(block.y - mine.y) - fBH(block) / 2));
    for (let i = F.assistMines.length - 1; i >= 0; i--) {
      const mine = F.assistMines[i];
      mine.life -= dt;
      if ((mine.arm -= dt) > 0) continue;      // bırakıldıktan kısa süre sonra kurulur
      const trigger = F.blocks.some(block => block.h > 0 && gapTo(block, mine) <= 11);      // buz mayına değince patlar
      if (trigger) {
        A.play('fortIceHeavy', { x: mine.x });
        for (const b of F.blocks) {
          if (b.h <= 0 || gapTo(b, mine) > FORT_ASSIST_MINE_RADIUS) continue;
          const again = mine.hits.has(b.id);      // aynı buzu ikinci mayın daha az hırpalar
          mine.hits.add(b.id);
          fortAssistHit(b, again ? 0.3 : 0.9, again ? 0.07 : 0.22);
        }
        F.parts.push({ k: 'assistBlast', x: mine.x, y: mine.y, r: FORT_ASSIST_MINE_RADIUS, seed: mine.x * 7 + mine.y, vx: 0, vy: 0, g: 0, tl: 0.6, max: 0.6, life: 1 });
        F.shake = Math.max(F.shake, 5);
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
        for (let row = 0; row < 4; row++) {      // dağınık serpiştir: rastgele yer, birbirine çok yakın düşmesin
          let mx = x, my = FORT_ASSIST_ZONE * (row + 0.5) / 4;
          for (let attempt = 0; attempt < 14; attempt++) {
            const cx = rand(FORT_BANK + 16, W - FORT_BANK - 16), cy = rand(46, FORT_ASSIST_ZONE - 12);
            mx = cx; my = cy;
            if (!F.assistMines.some(other => Math.hypot(other.x - cx, other.y - cy) < 52)) break;
          }
          F.assistMines.push({ x: mx, y: my, life: 9, arm: 0.35, hits: assist.hits });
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
    F.breathFlash = Math.max(0, F.breathFlash - dt); F.breathDeny = Math.max(0, F.breathDeny - dt);
    if (F.breathTipT != null && F.tipT == null && G.mode === 'fort') { F.breathTipT += dt; if (F.breathTipT > 5) { F.breathTipT = null; store('bg_fort_tip_breath', '1'); } }
    F.flash = Math.max(0, F.flash - dt); F.shake = Math.max(0, F.shake - dt * 22); F.deny = Math.max(0, F.deny - dt); F.cryPulse = Math.max(0, F.cryPulse - dt); F.hpHit = Math.max(0, F.hpHit - dt);
    F.bannerT += dt;
    if (F.tipT != null && G.mode === 'fort') { F.tipT += dt; if (F.tipT > FORT_TIPS.length * 5) { F.tipT = null; store('bg_fort_tips', '1'); } }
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
    goldStock: { x: 213, y: 65, w: 127, h: 37 },
    introGo: { x: 150, y: 577, w: 174, h: 42 }, introBack: { x: 36, y: 577, w: 100, h: 42 },
    mute: { x: 10, y: 10, w: 38, h: 38 },
    pause: { x: W - 48, y: 10, w: 38, h: 38 },
    auto: { x: W - 92, y: 10, w: 38, h: 38 },
    breath: { x: 6, y: 594, w: 40, h: 40 },
    mStart: { x: 24, y: 430, w: 312, h: 50 }, mShop: { x: 24, y: 490, w: 312, h: 42 }, mBack: { x: 110, y: 548, w: 140, h: 36 },
    pGo: { x: 40, y: 246, w: 280, h: 46 }, pEnd: { x: 40, y: 302, w: 280, h: 40 },
    oAgain: { x: 40, y: 404, w: 280, h: 46 }, oShop: { x: 40, y: 460, w: 280, h: 38 }, oMenu: { x: 40, y: 508, w: 280, h: 38 },
    sBack: { x: 110, y: 550, w: 140, h: 52 },
    supA: { x: 14, y: 232, w: 104, h: 200 }, supB: { x: 128, y: 232, w: 104, h: 200 }, supC: { x: 242, y: 232, w: 104, h: 200 }
  };
  const fShopRow = (i) => ({ x: 20, y: 104 + i * 73, w: 320, h: 68 });
  const fPayButton = (r, withGold) => ({ x: r.x + r.w - 102, y: r.y + (withGold ? 36 : 5), w: 92, h: 27 });
  function fortShopBack() { G.mode = F.shopFrom === 'fortOver' ? 'fortOver' : 'fortMenu'; A.play('click'); }
  function fortKey(e) {
    if (G.mode === 'fort' && (e.code === 'Space' || e.code === 'KeyE')) { if (!e.repeat) fortBreath(); e.preventDefault(); return; }
    if (G.mode !== 'fort' || (e.code !== 'ArrowLeft' && e.code !== 'ArrowRight')) return;
    keys[e.code === 'ArrowLeft' ? 'left' : 'right'] = true;
    e.preventDefault();
  }
  function fortIntroDone() {
    store('bg_fort_intro', '1');
    G.mode = 'fortMenu';
    A.play('click');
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
      if (F.supply) { if (F.supply.t > 0.5) { if (inBtn(p, FB.supA)) fortSupplyPick(0); else if (inBtn(p, FB.supB)) fortSupplyPick(1); else if (inBtn(p, FB.supC)) fortSupplyPick(2); } return; }
      if (inBtn(p, FB.pause)) { fortPauseToggle(); return; }
      if (inBtn(p, FB.auto)) { fortToggleAuto(); return; }
      if (inBtn(p, FB.breath)) { fortBreath(); return; }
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
    else if (md === 'fort') { if (F.supply) { if (F.supply.t > 0.5) { if (hit[0]) fortSupplyPick(0); else if (hit[2]) fortSupplyPick(1); else if (hit[3]) fortSupplyPick(2); } } else if (hit[9]) fortPauseToggle(); else if (hit[2]) fortBreath(); }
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
    } else if (b.kind === 'split') {      // ortadan geçen derin yarık: kırılınca ikiye ayrılacağını gösterir
      ctx.save(); ctx.translate(b.x, b.y);
      for (const [col, lw] of [['rgba(255,255,255,0.8)', 3], ['#1c4f7c', 1.6]]) { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(0, -h / 2 + 1); ctx.lineTo(-3, -5); ctx.lineTo(2, 1); ctx.lineTo(-2, 7); ctx.lineTo(0, h / 2 - 1); ctx.stroke(); }
      ctx.fillStyle = '#e0fbff'; poly([-6, -2, -10, 0, -6, 2]); poly([6, -2, 10, 0, 6, 2]);
      ctx.restore();
    } else if (b.kind === 'volatile') {      // patlayan buz: içinde nabız atan kızgın çekirdek
      const pul = 0.5 + 0.5 * Math.sin(G.t * 7 + b.seed);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(b.x, b.y, 20 + pul * 6, '255,110,50', 0.38 + 0.3 * pul);
      ctx.restore();
      ctx.save(); ctx.translate(b.x, b.y);
      const core = ctx.createRadialGradient(0, 0, 0, 0, 0, 9);
      core.addColorStop(0, '#fff3c4'); core.addColorStop(0.45, '#ff9a3a'); core.addColorStop(1, '#b3200e');
      ctx.fillStyle = core; poly([0, -9, 8, 0, 0, 9, -8, 0]);
      ctx.strokeStyle = 'rgba(255,140,70,' + (0.4 + 0.4 * pul).toFixed(2) + ')'; ctx.lineWidth = 1.2;
      ctx.beginPath(); for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.78; ctx.moveTo(Math.cos(a) * 9, Math.sin(a) * 9); ctx.lineTo(Math.cos(a) * 16, Math.sin(a) * 11); } ctx.stroke();
      ctx.restore();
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
    if (b.mod && fortCardAvailable(b.mod)) {
      const side = b.weakOffset > 0 ? -1 : 1;
      const x = b.x + side * (w / 2 - 13), y = b.y;
      glow(x, y, 17, '179,232,255', 0.58);
      ctx.beginPath(); ctx.roundRect(x - 11, y - 11, 22, 22, 6);
      ctx.fillStyle = 'rgba(7,26,43,0.88)'; ctx.fill();
      fortDrawModule(b.mod, x, y, 0.76);
      return;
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
    ctx.scale(1, p.reachY / p.r);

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
  function fortBoltPoints(from, to, seed, depth) {      // orta nokta kaydırmalı kırık yol
    let pts = [[from.x, from.y], [to.x, to.y]];
    const len = Math.hypot(to.x - from.x, to.y - from.y) || 1, nx = -(to.y - from.y) / len, ny = (to.x - from.x) / len;
    let amp = len * 0.2;
    for (let g = 0; g < (depth || 4); g++) {
      const next = [pts[0]];
      for (let i = 1; i < pts.length; i++) {
        const o = pts[i - 1], n = pts[i], off = (hash(seed + g * 17.3 + i * 3.7) - 0.5) * amp;
        next.push([(o[0] + n[0]) / 2 + nx * off, (o[1] + n[1]) / 2 + ny * off], n);
      }
      pts = next; amp *= 0.55;
    }
    return pts;
  }
  function fortDrawMine(mine) {      // deniz mayını: çelik küre, boynuzlar, perçin kuşağı, yanıp sönen ışık
    const x = mine.x, y = mine.y + Math.sin(G.t * 2.2 + mine.x) * 1.5, R = 9;
    const ping = (G.t * 0.9 + mine.x * 0.01) % 1;      // yakınlık taraması
    ctx.strokeStyle = 'rgba(255,90,90,' + (0.3 * (1 - ping)) + ')'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(x, y, R + ping * (FORT_ASSIST_MINE_RADIUS - R), 0, 6.3); ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(x + 2, y + R + 3, R, 3, 0, 0, 6.3); ctx.fill();
    ctx.strokeStyle = '#2b2f3a'; ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.beginPath();
    for (let i = 0; i < 8; i++) { const ang = i * 0.785 + 0.39; ctx.moveTo(x + Math.cos(ang) * (R - 1), y + Math.sin(ang) * (R - 1)); ctx.lineTo(x + Math.cos(ang) * (R + 4.5), y + Math.sin(ang) * (R + 4.5)); }
    ctx.stroke(); ctx.lineCap = 'butt';
    ctx.fillStyle = '#8b93a3';
    for (let i = 0; i < 8; i++) { const ang = i * 0.785 + 0.39; ctx.beginPath(); ctx.arc(x + Math.cos(ang) * (R + 4.5), y + Math.sin(ang) * (R + 4.5), 1.5, 0, 6.3); ctx.fill(); }
    const body = ctx.createRadialGradient(x - 3, y - 4, 1, x, y, R);
    body.addColorStop(0, '#7b8494'); body.addColorStop(0.45, '#3a3f4c'); body.addColorStop(1, '#12141b');
    ctx.fillStyle = body; ctx.beginPath(); ctx.arc(x, y, R, 0, 6.3); ctx.fill();
    ctx.strokeStyle = '#0a0b10'; ctx.lineWidth = 1; ctx.stroke();
    ctx.strokeStyle = 'rgba(160,170,185,0.5)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(x, y + 1, R - 0.5, 2.6, 0, 0, Math.PI); ctx.stroke();      // kuşak
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.ellipse(x - 3.5, y - 4.5, 2.4, 1.3, -0.6, 0, 6.3); ctx.fill();
    const on = (G.t * 3 + mine.y * 0.05) % 1 < 0.35;      // uyarı ışığı
    if (on) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(x, y, 9, '255,60,50', 0.8); ctx.restore(); }
    ctx.fillStyle = on ? '#ff5a4a' : '#5a1512'; ctx.beginPath(); ctx.arc(x, y, 2, 0, 6.3); ctx.fill();
  }
  function fortDrawPart(p) {
    const a = clamp(p.life, 0, 1);
    if (p.k === 'assistBolt') {      // gerçekçi şimşek: kırık dallanan yol, beyaz çekirdek, kızıl hale, titreşim
      const age = 1 - a, frame = Math.floor(age * 7);      // ömür boyunca birkaç kez yeniden çakar
      const flick = age < 0.12 ? 1 : (0.45 + 0.55 * hash(frame * 5.7)) * a;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter'; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      if (age < 0.14) { ctx.fillStyle = 'rgba(255,225,215,' + (0.08 * (1 - age / 0.14)) + ')'; ctx.fillRect(0, 0, W, H); }      // çakma anı
      const main = new Path2D(), twigs = new Path2D();
      for (const [index, [from, to]] of p.paths.entries()) {
        const pts = fortBoltPoints(from, to, index * 31 + frame * 13);
        main.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) main.lineTo(pts[i][0], pts[i][1]);
        for (let t = 0; t < 2; t++) {      // yan dallar: ana yoldan ayrılıp söner
          const at = 2 + Math.floor(hash(index * 9.1 + t * 3.3 + frame) * (pts.length - 4)), o = pts[at], n = pts[at + 1];
          const ang = Math.atan2(n[1] - o[1], n[0] - o[0]) + (hash(index + t * 7.7 + frame * 2.1) - 0.5) * 1.9, len = 16 + hash(index * 2.3 + t) * 26;
          const twig = fortBoltPoints({ x: o[0], y: o[1] }, { x: o[0] + Math.cos(ang) * len, y: o[1] + Math.sin(ang) * len }, index * 53 + t * 11 + frame, 3);
          twigs.moveTo(twig[0][0], twig[0][1]);
          for (let i = 1; i < twig.length; i++) twigs.lineTo(twig[i][0], twig[i][1]);
        }
        glow(to.x, to.y, 26, '255,150,120', 0.55 * flick);      // isabet noktası
      }
      ctx.globalAlpha = flick;
      ctx.strokeStyle = 'rgba(255,60,40,0.16)'; ctx.lineWidth = 18; ctx.stroke(main);
      ctx.strokeStyle = 'rgba(255,110,90,0.5)'; ctx.lineWidth = 6; ctx.stroke(main);
      ctx.strokeStyle = 'rgba(255,120,100,0.4)'; ctx.lineWidth = 3; ctx.stroke(twigs);
      ctx.strokeStyle = '#fff1ed'; ctx.lineWidth = 1.25; ctx.stroke(main);
      ctx.strokeStyle = 'rgba(255,240,235,0.85)'; ctx.lineWidth = 1; ctx.stroke(twigs);
      ctx.restore();
    } else if (p.k === 'assistBlast') {      // mayın patlaması: beyaz çakma, ateş topu, şok halkası, duman, şarapnel
      const age = 1 - a, r = p.r;
      ctx.save(); ctx.translate(p.x, p.y);
      ctx.globalCompositeOperation = 'lighter';
      if (age < 0.25) { const k = 1 - age / 0.25; glow(0, 0, r * (0.5 + age * 2.4), '255,237,214', 0.6 * k); }
      const fr = r * (0.25 + 0.75 * Math.min(1, age * 2.6)), fa = Math.max(0, 1 - age * 1.9);
      if (fa > 0) {
        const fire = ctx.createRadialGradient(0, 0, 0, 0, 0, fr);
        fire.addColorStop(0, 'rgba(255,245,200,' + fa + ')'); fire.addColorStop(0.35, 'rgba(255,170,60,' + fa * 0.9 + ')');
        fire.addColorStop(0.75, 'rgba(210,60,20,' + fa * 0.55 + ')'); fire.addColorStop(1, 'rgba(120,20,10,0)');
        ctx.fillStyle = fire; ctx.beginPath(); ctx.arc(0, 0, fr, 0, 6.3); ctx.fill();
      }
      ctx.strokeStyle = 'rgba(255,235,210,' + Math.max(0, 0.8 - age * 1.4) + ')'; ctx.lineWidth = 3 * a + 0.5;
      ctx.beginPath(); ctx.arc(0, 0, r * (0.3 + age * 1.25), 0, 6.3); ctx.stroke();      // şok halkası
      ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(255,200,120,' + a + ')'; ctx.lineWidth = 1.6; ctx.beginPath();
      for (let i = 0; i < 10; i++) {      // şarapnel izleri
        const ang = i * 0.628 + hash(p.seed + i) * 0.5, d0 = r * (0.2 + age * (0.9 + hash(p.seed + i * 3) * 0.7)), d1 = d0 + 9 * a;
        ctx.moveTo(Math.cos(ang) * d0, Math.sin(ang) * d0); ctx.lineTo(Math.cos(ang) * d1, Math.sin(ang) * d1);
      }
      ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
      if (age > 0.18) {      // duman: ateş söndükçe koyulaşıp yükselir
        const sa = Math.min(1, (age - 0.18) * 4) * a * 0.55;
        for (let i = 0; i < 6; i++) {
          const ang = i * 1.05 + hash(p.seed + i * 5) * 0.8, d = r * (0.25 + age * 0.55), sr = r * (0.2 + age * 0.3);
          glow(Math.cos(ang) * d, Math.sin(ang) * d - age * 16, sr * 1.6, '88,77,87', sa);
        }
      }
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
      const k = 1 - a, e = 1 - (1 - k) * (1 - k), R = p.r * (0.35 + e * 1.0);      // buz dalgası: keskin çizgi yok, yumuşak ayaz bandı + kırağı tozu
      ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, 0.62);
      const g = ctx.createRadialGradient(0, 0, R * 0.45, 0, 0, R);
      g.addColorStop(0, 'rgba(210,240,255,0)'); g.addColorStop(0.7, 'rgba(215,242,255,' + (a * 0.16).toFixed(3) + ')');
      g.addColorStop(0.88, 'rgba(235,250,255,' + (a * 0.22).toFixed(3) + ')'); g.addColorStop(1, 'rgba(235,250,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, 6.3); ctx.fill();
      ctx.fillStyle = 'rgba(240,252,255,' + (a * 0.55).toFixed(3) + ')';
      for (let i = 0; i < 14; i++) {      // dalga önünde düzensiz kırağı tanecikleri
        const s = Math.sin(p.x * 12.9 + p.y * 7.3 + i * 37.7) * 43758.5, f = s - Math.floor(s);
        const an = i / 14 * 6.283 + f * 0.4, rr = R * (0.82 + f * 0.16), sz = 0.6 + f * 1.3;
        ctx.fillRect(Math.cos(an) * rr - sz / 2, Math.sin(an) * rr - sz / 2, sz, sz);
      }
      ctx.restore();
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
    const rim = new Path2D();
    rim.moveTo(22, y + 8);
    rim.quadraticCurveTo(W / 2, y - 8, W - 22, y + 8);
    const base = new Path2D(rim);
    base.lineTo(W - 22, H);
    base.lineTo(22, H);
    base.closePath();
    ctx.fillStyle = wall;
    ctx.fill(base);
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
    ctx.stroke(rim);
    ctx.fillStyle = '#375466';
    ctx.fillRect(128, y + 5, 104, 4);
    ctx.fillStyle = '#a37248';
    for (let x = 34; x < W - 25; x += 24) {
      const edgeOffset = 8 * ((x - W / 2) / (W / 2 - 22)) ** 2;
      ctx.fillRect(x, y + edgeOffset + 3, 5, 2);
    }
    if (F.hpHit > 0) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(F.impactX, y, 30, '231,163,113', F.hpHit * 0.95);
      ctx.restore();
    }
    fortDrawBaseDamage(y);
  }
  let FORT_SMOKE = null;
  function fortSmokeSprite() {      // yumuşak duman topağı, bir kez üretilir
    if (FORT_SMOKE) return FORT_SMOKE;
    const cv = document.createElement('canvas'); cv.width = cv.height = 48;
    const x = cv.getContext('2d'), g = x.createRadialGradient(24, 24, 0, 24, 24, 24);
    g.addColorStop(0, 'rgba(70,72,80,0.85)'); g.addColorStop(0.45, 'rgba(55,58,66,0.45)'); g.addColorStop(1, 'rgba(40,42,50,0)');
    x.fillStyle = g; x.fillRect(0, 0, 48, 48);
    return (FORT_SMOKE = cv);
  }
  function fortDrawBaseDamage(y) {      // üs can kaybettikçe çatlar, kararır, tüter, kıvılcım saçar
    if (!F.hpMax || (G.mode !== 'fort' && G.mode !== 'fortPause' && G.mode !== 'fortOver')) return;
    const dmg = clamp(1 - F.hp / F.hpMax, 0, 1); if (dmg < 0.08) return;
    const rimY = (x) => y + 8 * ((x - W / 2) / (W / 2 - 22)) ** 2;
    ctx.save();
    // yanık lekeleri
    for (let i = 0; i < 6; i++) {
      if (dmg < 0.15 + i * 0.12) break;
      const x = 40 + hash(i * 3.7) * (W - 80), yy = rimY(x) + 10 + hash(i * 5.1) * 26, r = 12 + hash(i * 2.3) * 14;
      const g = ctx.createRadialGradient(x, yy, 0, x, yy, r); g.addColorStop(0, 'rgba(8,10,14,0.7)'); g.addColorStop(1, 'rgba(8,10,14,0)');
      ctx.fillStyle = g; ctx.fillRect(x - r, yy - r, r * 2, r * 2);
    }
    // çatlaklar: kenardan aşağı dallanır, hasarla çoğalır
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const n = Math.floor(dmg * 9);
    for (let i = 0; i < n; i++) {
      let x = 34 + hash(i * 9.13) * (W - 68), yy = rimY(x) + 2;
      const pts = [[x, yy]];
      for (let k = 0; k < 5; k++) { x += (hash(i * 7 + k * 1.3) - 0.5) * 16; yy += 5 + hash(i * 3 + k) * 7; pts.push([x, yy]); }
      for (const [col, lw] of [['rgba(160,200,220,0.35)', 2.6], ['rgba(4,8,14,0.9)', 1.4]]) {
        ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (const p of pts) ctx.lineTo(p[0], p[1]); ctx.stroke();
      }
    }
    // duman: hasar arttıkça daha çok bacadan, daha koyu
    const smoke = fortSmokeSprite(), stacks = dmg > 0.3 ? Math.min(3, 1 + Math.floor((dmg - 0.3) / 0.2)) : 0;
    for (let s = 0; s < stacks; s++) {
      const sx = [92, 270, 180][s], sy0 = rimY(sx) + 4;
      for (let p = 0; p < 7; p++) {
        const u = ((G.t * 0.33 + p / 7 + s * 0.31) % 1), size = 10 + u * 30 * (0.6 + dmg);
        ctx.globalAlpha = (0.35 + 0.4 * dmg) * Math.sin(u * Math.PI) * (1 - u * 0.4);
        ctx.drawImage(smoke, sx + Math.sin(G.t * 0.9 + p * 1.7 + s) * 6 + u * 18 - size, sy0 - u * 95 - size, size * 2, size * 2);
      }
    }
    ctx.globalAlpha = 1;
    // ağır hasar: kızgın yarık ışığı ve kıvılcım
    if (dmg > 0.6) {
      const k = (dmg - 0.6) / 0.4, pul = 0.6 + 0.4 * Math.sin(G.t * 8);
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) { const x = [70, 200, 300][i]; glow(x, rimY(x) + 6, 14 + k * 10, '255,120,40', 0.35 * k * pul); }
      ctx.strokeStyle = 'rgba(255,200,110,' + (0.8 * k).toFixed(3) + ')'; ctx.lineWidth = 1.3; ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const u = (G.t * 1.6 + i * 0.37) % 1, x0 = [70, 200, 300][i % 3] + (hash(i) - 0.5) * 20, y0 = rimY(x0) + 4;
        const x1 = x0 + (hash(i * 7) - 0.5) * 60 * u, y1 = y0 - 40 * u + 60 * u * u;
        ctx.moveTo(x1, y1); ctx.lineTo(x1 + 2, y1 - 3);
      }
      ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
    }
    if (F.hp / F.hpMax < 0.25) {      // kritik: kenar boyunca kırmızı uyarı nabzı
      const a = 0.25 + 0.25 * Math.sin(G.t * 6);
      ctx.strokeStyle = 'rgba(255,70,60,' + a.toFixed(3) + ')'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(22, y + 8); ctx.quadraticCurveTo(W / 2, y - 8, W - 22, y + 8); ctx.stroke();
    }
    ctx.restore();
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
    if (window.COS) COS.drawSled(ctx, G.sled, 0, G.t, fl); else { ctx.fillStyle = '#f26a1b'; poly([0, -14, 9, 10, -9, 10]); }
    ctx.restore();
    const lv = Math.min(3, Math.max(1, fDroneLevel()));
    const fire = F.droneCd > fDroneInterval(fDroneLevel()) - 0.08;
    for (let i = 0; i < fDrones(); i++) {
      const [dx, dy] = fDronePos(i), side = dx < x ? -1 : 1;
      drawWingDrone(dx, dy, side * 0.10, lv, fire, side, 0.96);
    }
  }
  function fortIceSpear() {      // buz sarkıtı gövdesi: ucu yukarı (0,-26), merkez 0,0 · takviye mızrağı ve bekçi sarkıtı ortak kullanır
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(0, -6, 16, '150,225,255', 0.55); ctx.restore();
    const ice = ctx.createLinearGradient(-6, 0, 6, 0);
    ice.addColorStop(0, '#2f6fa8'); ice.addColorStop(0.35, '#9fdcf7'); ice.addColorStop(0.55, '#f4fdff'); ice.addColorStop(1, '#4f97cc');
    ctx.fillStyle = ice; poly([0, -26, 4, -10, 5.5, 8, 2.5, 18, -2.5, 18, -5.5, 8, -4, -10]);
    ctx.strokeStyle = 'rgba(20,60,100,0.7)'; ctx.lineWidth = 0.8; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 0.9; ctx.beginPath();      // yüzey çizgileri
    ctx.moveTo(0, -26); ctx.lineTo(0.8, 17); ctx.moveTo(0, -26); ctx.lineTo(-3.2, 6); ctx.moveTo(4, -10); ctx.lineTo(1, 2); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.9)'; poly([0, -26, 1.6, -14, 0, -9, -1.2, -15]);
  }
  function fortDrawIcicle(ic) {
    if (ic.warn > 0) {      // uyarı: şeritte ince kırmızı çizgi + üste hedef işareti; sarkıt bekçinin altında büyür
      const k = 1 - ic.warn / FORT_ICICLE.WARN, blink = 0.55 + 0.45 * Math.sin(G.t * 26);
      ctx.save();
      ctx.strokeStyle = 'rgba(' + cbRgb('255,90,90') + ',' + (0.35 + 0.4 * blink).toFixed(2) + ')'; ctx.lineWidth = 1.5; ctx.setLineDash([7, 6]); ctx.lineDashOffset = -G.t * 60;
      ctx.beginPath(); ctx.moveTo(ic.x, ic.y + 20); ctx.lineTo(ic.x, FT.LINE_Y - 6); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(255,150,70,' + (0.5 + 0.5 * blink).toFixed(2) + ')'; poly([ic.x - 9, FT.LINE_Y - 20, ic.x + 9, FT.LINE_Y - 20, ic.x, FT.LINE_Y - 6]);
      ctx.translate(ic.x, ic.y - 16 + 16 * k); ctx.rotate(Math.PI); ctx.scale(0.4 + 0.6 * k, 0.4 + 0.6 * k); ctx.globalAlpha = 0.5 + 0.5 * k;
      fortIceSpear();
      ctx.restore();
      return;
    }
    ctx.save(); ctx.translate(ic.x, ic.y); ctx.rotate(Math.PI);      // ucu aşağı
    if (F.breathT <= 0) {      // arkasında silik kırağı izi
      const mist = ctx.createLinearGradient(0, 10, 0, 52);
      mist.addColorStop(0, 'rgba(215,242,255,0.32)'); mist.addColorStop(1, 'rgba(160,210,245,0)');
      ctx.fillStyle = mist; poly([-5, 12, 5, 12, 8, 52, -8, 52]);
    }
    fortIceSpear();
    if (ic.flash > 0 || F.breathT > 0) { ctx.globalCompositeOperation = 'lighter'; glow(0, -4, 20, '225,246,255', Math.max(clamp(ic.flash, 0, 1) * 0.8, F.breathT > 0 ? 0.35 : 0)); }
    ctx.restore();
    if (ic.h < ic.maxHp) {      // hasar aldıysa küçük can çizgisi
      ctx.fillStyle = 'rgba(3,9,16,0.6)'; ctx.fillRect(ic.x - 10, ic.y - 25, 20, 3);
      ctx.fillStyle = '#ffb270'; ctx.fillRect(ic.x - 10, ic.y - 25, 20 * clamp(ic.h / ic.maxHp, 0, 1), 3);
    }
  }
  function fortDrawBreath() {      // BUZ NEFESİ düğmesi: dolarken dairesel süpürme, hazırken parlar
    const b = FB.breath, cx = b.x + b.w / 2, cy = b.y + b.h / 2, r = b.w / 2;
    const ready = F.breathCd <= 0, left = F.breathCd / FORT_BREATH.COOLDOWN;
    const pulse = 0.5 + 0.5 * Math.sin(G.t * 5);
    if (ready) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(cx, cy, r * (1.7 + 0.25 * pulse), '150,225,255', 0.3 + 0.25 * pulse); ctx.restore(); }
    const shake = F.breathDeny > 0 ? Math.sin(F.breathDeny * 70) * 2.5 : 0;
    ctx.save(); ctx.translate(shake, 0);
    iconBtn(b, function () {      // kar tanesi
      ctx.strokeStyle = ready ? '#e9f9ff' : 'rgba(191,233,255,0.4)'; ctx.lineWidth = 2;
      ctx.beginPath();
      for (let q = 0; q < 6; q++) {
        const a = q * Math.PI / 3 + Math.PI / 6, c = Math.cos(a), s = Math.sin(a);
        ctx.moveTo(0, 0); ctx.lineTo(c * 11, s * 11);
        for (const side of [-1, 1]) { const a2 = a + side * 0.8; ctx.moveTo(c * 6.5, s * 6.5); ctx.lineTo(c * 6.5 + Math.cos(a2) * 4, s * 6.5 + Math.sin(a2) * 4); }
      }
      ctx.stroke();
    }, false);
    if (ready) { ctx.strokeStyle = 'rgba(159,232,255,' + (0.65 + 0.35 * pulse).toFixed(2) + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.3); ctx.stroke(); }
    else {
      ctx.fillStyle = 'rgba(3,9,16,0.6)'; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, r - 1, -Math.PI / 2, -Math.PI / 2 + left * Math.PI * 2); ctx.closePath(); ctx.fill();      // kalan süre: saat yönünde kapanan dilim
      ctx.strokeStyle = '#9fe8ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI / 2 + left * Math.PI * 2, Math.PI * 1.5); ctx.stroke();
      text(String(Math.ceil(F.breathCd)), cx, cy + 5, 14, F.breathDeny > 0 ? '#ff8a7a' : '#ffffff', 'center', 800);
    }
    ctx.restore();
  }
  function fortHud() {
    const g = ctx.createLinearGradient(0, 0, 0, 74);
    g.addColorStop(0, 'rgba(3,9,16,0.85)'); g.addColorStop(1, 'rgba(3,9,16,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, 74);
    text('DALGA ' + F.curWave, 14, 31, 22, F.curWave % FT.BOSS_EVERY === 0 ? '#ffd95a' : '#ffffff', 'left', 700);
    const offset = F.startRowOffset;
    const row = offset + Math.min(F.rowsCleared + 1, F.nextMissionRow);
    const goal = offset + F.nextMissionRow;
    const record = 0 && F.endless ? ' · SONSUZ +' + fEndlessRows() + (F.sv.endlessBest ? ' · REKOR +' + F.sv.endlessBest : '') : '';
    void row; void goal; void record;      // sıra satırı kaldırıldı (v235)
    const pu = 1 + F.cryPulse * 0.8;
    fortCoin(22, 49, 5.5 * pu); text(ffmt(F.sv.crystals), 33, 54, 13, '#9fe8ff', 'left', 700);
    if (G.mode === 'fort') fortDrawAuto();
    if (G.mode === 'fort' || G.mode === 'fortPause') fortDrawBreath();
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
        fmodName('goldBoss') + ' ×' + ffmt(goldStock), null, false, true);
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
    if (G.mode === 'fort' || G.mode === 'fortPause') {      // üst şerit, DALGA ile duraklat arası: pilot tarzı ve günün görevi (üssü kapatmasın)
      const pill = (y, label, col, glowA) => {
        const x = 128, w = 134;
        if (glowA > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(x + w / 2, y + 9, w * 0.6, '255,216,58', glowA * 0.5); ctx.restore(); }
        ctx.fillStyle = 'rgba(3,9,16,0.6)'; ctx.beginPath(); ctx.roundRect(x, y, w, 18, 9); ctx.fill();
        ctx.strokeStyle = col; ctx.globalAlpha = 0.55; ctx.lineWidth = 1; ctx.stroke(); ctx.globalAlpha = 1;
        fitText(label, x + w / 2, y + 13, 10, w - 12, col, 700);
      };
      const st = FORT_STYLE[G.av], sid = fStyle();
      if (st) {
        const extra = sid === 1 && F.focus > 0 ? ' +%' + F.focus * 6 : sid === 4 ? ' · İKMAL ' + Math.max(0, F.nextSupply - F.rowsCleared) : '';
        pill(6, st.n + extra, '#ffd83a', F.stylePulse || 0);
      }
      if (!fDailyDone()) { const q = fDaily(); pill(27, 'GÜNÜN GÖREVİ ' + Math.min(q.n, Math.max(0, q.v())) + ' / ' + q.n, '#9fe8ff', 0); }
    }
    if (F.tipT != null && G.mode === 'fort') {      // ilk tur: üç kısa ipucu, bir kez
      const i = Math.floor(F.tipT / 5), u = F.tipT - i * 5;
      if (i < FORT_TIPS.length && u > 0.6) {
        const a = clamp(Math.min((u - 0.6) * 4, (5 - u) * 3), 0, 1), tip = FORT_TIPS[i], y = 318;
        ctx.save(); ctx.globalAlpha = a;
        ctx.fillStyle = 'rgba(8,18,30,0.88)'; ctx.beginPath(); ctx.roundRect(26, y, W - 52, 58, 12); ctx.fill();
        ctx.strokeStyle = 'rgba(255,216,58,0.75)'; ctx.lineWidth = 1.4; ctx.stroke();
        fitText(tip[0], W / 2, y + 24, 16, W - 76, '#ffd83a', 700);
        fitText(tip[1], W / 2, y + 44, 12.5, W - 72, '#e6f3fa', 500);
        for (let d = 0; d < FORT_TIPS.length; d++) { ctx.fillStyle = d === i ? '#ffd83a' : 'rgba(255,255,255,0.3)'; ctx.beginPath(); ctx.arc(W / 2 - 10 + d * 10, y + 68, 2.5, 0, 6.3); ctx.fill(); }
        ctx.restore();
      }
    }
    if (F.breathTipT != null && F.tipT == null && G.mode === 'fort' && F.breathTipT > 0.2) {      // BUZ NEFESİ ilk kez hazır: tek seferlik ipucu
      const u = F.breathTipT, a = clamp(Math.min((u - 0.2) * 4, (5 - u) * 3), 0, 1), y = 318;
      ctx.save(); ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(8,18,30,0.88)'; ctx.beginPath(); ctx.roundRect(26, y, W - 52, 58, 12); ctx.fill();
      ctx.strokeStyle = 'rgba(159,232,255,0.75)'; ctx.lineWidth = 1.4; ctx.stroke();
      fitText(FORT_BREATH_TIP[0], W / 2, y + 24, 16, W - 76, '#9fe8ff', 700);
      fitText(FORT_BREATH_TIP[1], W / 2, y + 44, 12.5, W - 72, '#e6f3fa', 500);
      ctx.restore();
    }
    if (F.bannerT < 1.8) {
      const a = F.bannerT < 0.25 ? F.bannerT / 0.25 : F.bannerT > 1.3 ? (1.8 - F.bannerT) / 0.5 : 1;
      ctx.globalAlpha = clamp(a, 0, 1);
      text(F.banner, W / 2, 250, F.banner.length > 10 ? 26 : 34, F.banner.indexOf('BEKÇİ') >= 0 ? '#ffd95a' : '#ffffff', 'center', 700);
      ctx.globalAlpha = 1;
    }
  }
  function fortDrawShell(shot) {
    const radius = fortShellRadius(shot.turret);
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
      dim(0.19 * reveal);
      ctx.save();
      ctx.translate(W / 2 + side * 22 * (1 - reveal), 258);
      ctx.globalAlpha = reveal * clamp((FORT_ASSIST_PANEL_TIME - elapsed) * 12, 0, 1);
      const panel = ctx.createLinearGradient(-148, 0, 148, 0);
      panel.addColorStop(0, '#172b42');
      panel.addColorStop(1, '#08131f');
      ctx.fillStyle = panel;
      ctx.beginPath(); ctx.roundRect(-148, -49, 296, 98, 15); ctx.fill();
      ctx.strokeStyle = 'rgba(' + rgb + ',0.55)'; ctx.lineWidth = 1; ctx.stroke();
      glow(-102, 0, 46, rgb, 0.28);
      COS.drawAvatar(ctx, pilot.id, -102, 0, 33, G.t);
      ctx.fillStyle = 'rgb(' + rgb + ')';
      ctx.fillRect(-56, -23, 22, 2);
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.font = '700 12px "Barlow Condensed", sans-serif';
      ctx.fillStyle = '#b8ccdf';
      ctx.fillText(pilot.name.toLocaleUpperCase('tr') + ({ 7: ' · MAYIN TARLASI', 2: ' · YILDIRIM', 1: ' · BUZ FIRTINASI' }[pilot.id] || ''), -56, -9, 188);
      ctx.font = '800 20px "Barlow Condensed", sans-serif';
      ctx.fillStyle = '#f1f6fb';
      ctx.fillText(assist.line, -56, 16, 188);
      ctx.restore();
      return;
    }
    const progress = clamp((assist.time - FORT_ASSIST_PANEL_TIME) / FORT_ASSIST_PASS_TIME, 0, 1);
    const point = fortAssistPoint(assist, progress);
    if (pilot.id === 1) {      // buz fırtınası: beyazlaşan hava, yatay savrulan kar çizgileri
      const gust = Math.sin(progress * Math.PI);
      ctx.save();
      ctx.fillStyle = 'rgba(200,232,255,' + (0.085 * gust) + ')'; ctx.fillRect(0, 0, W, FT.LINE_Y);
      ctx.lineCap = 'round';
      for (let i = 0; i < 32; i++) {
        const sp = 620 + hash(i * 3.1) * 520, len = 14 + hash(i * 7.7) * 30;
        const x = ((hash(i * 1.7) * (W + 120) + side * G.t * sp) % (W + 120) + W + 120) % (W + 120) - 60, y = hash(i * 5.3) * FT.LINE_Y + Math.sin(G.t * 3 + i) * 6;
        ctx.strokeStyle = 'rgba(255,255,255,' + ((0.12 + hash(i * 9.9) * 0.35) * gust) + ')'; ctx.lineWidth = 0.8 + hash(i * 2.9) * 1.4;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - side * len, y - len * 0.22); ctx.stroke();
      }
      ctx.restore();
    }
    ctx.save(); ctx.globalCompositeOperation = 'screen';
    const art = dischargeSprites(pilot.id);
    for (let i = 1; i <= 10; i++) {
      const lag = i * 0.029, p = progress - lag;
      if (p < 0) continue;
      const trail = fortAssistPoint(assist, p);
      const width = 29 + i * 2.4;
      ctx.globalAlpha = (1 - i / 11) * Math.min(1, progress * 8) * 0.43;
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
      for (const mine of F.assistMines) fortDrawMine(mine);
      for (let i = 0; i < F.blocks.length; i++) fortDrawBlock(F.blocks[i]);
      if (F.breathT > 0) {      // BUZ NEFESİ: donmuş bloklarda kırağı örtüsü (son yarım saniyede çözülür)
        const a = Math.min(1, F.breathT / 0.5);
        for (let i = 0; i < F.blocks.length; i++) {
          const bb = F.blocks[i]; if (bb.h <= 0) continue;
          const ww = fBW(bb), hh = fBH(bb);
          ctx.fillStyle = 'rgba(214,242,255,' + (0.3 * a).toFixed(2) + ')'; ctx.beginPath(); ctx.roundRect(bb.x - ww / 2, bb.y - hh / 2, ww, hh, 7); ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,' + (0.75 * a).toFixed(2) + ')'; ctx.lineWidth = 1.4; ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,' + (0.85 * a).toFixed(2) + ')';
          for (let q = 0; q < (bb.boss ? 10 : 3); q++) { const fx = bb.x + (hash(bb.seed * 3.7 + q) - 0.5) * (ww - 10), fy = bb.y + (hash(bb.seed * 1.9 + q * 5.3) - 0.5) * (hh - 8), fs = 1 + 1.2 * Math.abs(Math.sin(G.t * 4 + q + bb.seed)); ctx.fillRect(fx - fs / 2, fy - fs / 2, fs, fs); }
        }
      }
      if (F.mods.freeze > 0) { ctx.fillStyle = 'rgba(191,233,255,0.18)'; for (let i = 0; i < F.blocks.length; i++) { const bb = F.blocks[i], ww = fBW(bb), hh = fBH(bb); ctx.beginPath(); ctx.roundRect(bb.x - ww / 2, bb.y - hh / 2, ww, hh, 7); ctx.fill(); } }
      for (let i = 0; i < F.drops.length; i++) { const d = F.drops[i]; if (fortCardAvailable(d.k)) fortDrawModule(d.k, d.x, d.y, 0.9, d.t); }      // ana oyundaki güçlendirme görselleriyle iner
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
        if (s.assistLance) {      // buz sarkıtı: yontulmuş kristal, kırılan ışık, arkasında kırağı sisi
          ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(Math.atan2(s.vy, s.vx) + Math.PI / 2);
          const mist = ctx.createLinearGradient(0, 10, 0, 78);
          mist.addColorStop(0, 'rgba(215,242,255,0.5)'); mist.addColorStop(1, 'rgba(160,210,245,0)');
          ctx.fillStyle = mist; poly([-7, 12, 7, 12, 12, 78, -12, 78]);
          ctx.fillStyle = 'rgba(255,255,255,0.8)';
          for (let q = 0; q < 5; q++) { const hy = 20 + ((G.t * 160 + q * 37 + s.x) % 56), hx = (hash(q * 4.1 + Math.floor(s.x)) - 0.5) * 16; ctx.fillRect(hx, hy, 1.6, 1.6); }      // kopan kırağı
          fortIceSpear();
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
    if (playing) for (let i = 0; i < F.icicles.length; i++) fortDrawIcicle(F.icicles[i]);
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
    if (F.breathFlash > 0) { ctx.fillStyle = 'rgba(214,242,255,' + (F.breathFlash / 0.35 * 0.55).toFixed(2) + ')'; ctx.fillRect(0, 0, W, H); }
    if (F.flash > 0) { ctx.fillStyle = 'rgba(' + cbRgb('255,90,90') + ',' + (F.flash * 0.5) + ')'; ctx.fillRect(0, 0, W, H); }
    ctx.restore();
    drawVignette();
    if (playing) fortHud();
    if (F.supply && G.mode === 'fort') fortDrawSupply();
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
  const FORT_INTRO_SFX = [[0.05, 'click'], [0.6, 'vent'], [1.4, 'lapDone'], [4.0, 'click'], [4.6, 'shatter'], [4.65, 'bigExplode'], [5.6, 'freeze'], [8.0, 'click'], [8.7, 'blastReady'],
    [12.0, 'click'], [12.8, 'blast'], [13.3, 'shatter'], [13.9, 'blast'], [14.6, 'shatter'], [14.65, 'bigExplode'], [15.2, 'lapDone']];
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
    iconBtn(FB.auto, function () {      // küçük yuvarlak düğme: "A" = otomatik pilot, açıkken sarı
      text('A', 0, 6, 17, F.auto ? '#ffd95a' : 'rgba(210,228,245,0.55)', 'center', 800);
    }, F.auto);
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
    {      // günün görevi
      const q = fDaily(), done = fDailyDone(), y0 = 308;
      ctx.fillStyle = done ? 'rgba(20,70,40,0.85)' : 'rgba(46,34,8,0.85)'; ctx.beginPath(); ctx.roundRect(24, y0, 312, 44, 10); ctx.fill();
      ctx.strokeStyle = done ? '#7dffb0' : '#ffd83a'; ctx.lineWidth = 1.4; ctx.stroke();
      text('GÜNÜN GÖREVİ', 38, y0 + 16, 10.5, done ? '#7dffb0' : '#ffd83a', 'left', 700);
      text(done ? 'TAMAMLANDI' : '+' + ffmt(fDailyReward()) + ' KRİSTAL', 322, y0 + 16, 10.5, done ? '#7dffb0' : '#9fe8ff', 'right', 700);
      fitText(q.d(q.n), W / 2, y0 + 35, 13.5, 292, '#ffffff', 700);
    }
    {      // seçili pilotun üs tarzı
      const st = FORT_STYLE[G.av], nm = window.COS && COS.AVATARS[G.av] ? COS.AVATARS[G.av].name : 'PİLOT';
      fitText('PİLOT ' + nm + (st ? ' · ' + st.n : ''), W / 2, 386, 13.5, 308, st ? '#ffd83a' : 'rgba(190,215,240,0.7)', 700);
    }
    const offset = fortRowOffset(fStartAt(F.sv));
    button(FB.mStart, 'BAŞLA', 'SIRA ' + (offset + 1) + '–' + fortSectionEnd(offset), true, true);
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
  function fortSupplyIcon(kind) {      // kart resimleri: mürekkep konturlu, 0,0 merkezli
    if (kind === 'repair') {
      inkDisc(0, 0, 25, '#ffffff', 3.5);
      inkPoly([-7, -18, 7, -18, 7, -7, 18, -7, 18, 7, 7, 7, 7, 18, -7, 18, -7, 7, -18, 7, -18, -7, -7, -7], '#22c55e', 3);
    } else if (kind === 'shield') {
      inkPoly([0, -27, 23, -17, 21, 7, 0, 27, -21, 7, -23, -17], '#e6f7ff', 3.5);
      inkPoly([0, -19, 15, -12, 14, 4, 0, 18, -14, 4, -15, -12], '#38bdf8', 2.5);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(-2, 6); ctx.lineTo(8, -7); ctx.stroke(); ctx.lineCap = 'butt';
    } else if (kind === 'rush') {
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.beginPath();
      for (let i = -1; i <= 1; i++) { ctx.moveTo(i * 18 - 5, 16 - Math.abs(i) * 6); ctx.lineTo(i * 18 - 5, 28 - Math.abs(i) * 6); ctx.moveTo(i * 18 + 5, 18 - Math.abs(i) * 6); ctx.lineTo(i * 18 + 5, 26 - Math.abs(i) * 6); }
      ctx.stroke(); ctx.lineCap = 'butt';
      for (let i = -1; i <= 1; i++) { const x = i * 18, y = Math.abs(i) * -6 + 4; inkPoly([x, y - 26, x + 7, y - 8, x + 7, y + 8, x - 7, y + 8, x - 7, y - 8], '#ffe14d', 3); inkPoly([x - 7, y + 2, x + 7, y + 2, x + 7, y + 8, x - 7, y + 8], '#ff7a2a', 2); }
    } else {
      inkPoly([0, -28, 19, -9, 11, 26, -11, 26, -19, -9], '#7fe6ff', 3.5);
      inkPoly([0, -28, 7, -9, 0, 26, -7, -9], '#d9f8ff', 2);
      ctx.strokeStyle = CINK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-19, -9); ctx.lineTo(19, -9); ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.fillRect(-13, -19, 3, 3); ctx.fillRect(12, 6, 2.5, 2.5);
    }
  }
  function fortDrawSupply() {      // ikmal seçimi: üç çizgi roman kartı
    const s = F.supply, C = window.COMIC, cx = W / 2, fade = Math.min(1, s.t * 3.5);
    if (C) C.setFont(FONT);
    const back = (x) => { x = clamp(x, 0, 1); return 1 + 2.70158 * Math.pow(x - 1, 3) + 1.70158 * Math.pow(x - 1, 2); };
    dim(0.72 * fade);
    if (C) C.ht(ctx, 'rad', '#050f24', -60, -40, W + 120, H + 80, 0.6 * fade);
    const heal = Math.min(F.hpMax - F.hp, Math.ceil(F.hpMax * fRepair()));
    const cards = [
      s.full ? { b: FB.supA, bg: '#1b7fa8', icon: 'shield', title: 'KALKAN', lines: [FORT_SUPPLY.SHIELD + ' ÇARPMA', 'HASARSIZ GEÇER'] }
        : { b: FB.supA, bg: '#1f8a5a', icon: 'repair', title: 'ONARIM', lines: ['+' + heal + ' ÜS CANI', F.hp + ' → ' + (F.hp + heal)] },
      { b: FB.supB, bg: '#c2410c', icon: 'rush', title: 'HIZLI ATIŞ', lines: ['%' + Math.round((FORT_SUPPLY.RUSH - 1) * 100) + ' HIZLI ATEŞ', 'SONRAKİ İKMALE DEK'] },
      { b: FB.supC, bg: '#3b2a9c', icon: 'crystal', title: '+' + ffmt(s.cry), lines: ['KRİSTAL', 'SAVUNMAYA KATKISI YOK'] }
    ];
    cards.forEach((card, i) => {
      const a = clamp((s.t - 0.1 - i * 0.09) / 0.3, 0, 1); if (a <= 0) return;
      const b = card.b, w = b.w, h = b.h;
      ctx.save();
      ctx.translate(b.x + w / 2, b.y + h / 2); ctx.rotate([-0.035, 0.02, -0.025][i] + Math.sin(G.t * 1.6 + i * 2) * 0.008 + (1 - a) * 0.3); ctx.scale(back(a), back(a));
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(-w / 2 + 5, -h / 2 + 7, w, h);
      ctx.fillStyle = '#f1eadb'; ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.fillStyle = CINK; ctx.fillRect(-w / 2 + 4, -h / 2 + 4, w - 8, h - 8);
      ctx.fillStyle = card.bg; ctx.fillRect(-w / 2 + 7, -h / 2 + 7, w - 14, h - 14);
      ctx.save(); ctx.beginPath(); ctx.rect(-w / 2 + 7, -h / 2 + 7, w - 14, h - 14); ctx.clip();
      ctx.fillStyle = 'rgba(255,255,255,0.13)'; ctx.beginPath();      // resmin arkasında ışın demeti
      for (let k = 0; k < 10; k++) { const a0 = G.t * 0.3 + k * Math.PI / 5, a1 = a0 + Math.PI / 10; ctx.moveTo(0, -h * 0.2); ctx.lineTo(Math.cos(a0) * 160, -h * 0.2 + Math.sin(a0) * 160); ctx.lineTo(Math.cos(a1) * 160, -h * 0.2 + Math.sin(a1) * 160); ctx.closePath(); }
      ctx.fill();
      if (C) C.ht(ctx, 'lin', '#000000', -w / 2, -h * 0.05, w, h * 0.6, 0.35);
      ctx.restore();
      ctx.save(); ctx.translate(0, -h * 0.21 + Math.sin(G.t * 2.4 + i) * 2); fortSupplyIcon(card.icon); ctx.restore();
      ctx.fillStyle = '#f1eadb'; ctx.fillRect(-w / 2 + 7, h / 2 - 57, w - 14, 50);      // açıklama şeridi
      ctx.fillStyle = CINK; ctx.fillRect(-w / 2 + 7, h / 2 - 59, w - 14, 2.5);
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      card.lines.forEach((line, n) => {
        let size = n ? 9.5 : 12.5; ctx.font = '700 ' + size + 'px ' + FONT;
        const tw = ctx.measureText(line).width; if (tw > w - 22) { size *= (w - 22) / tw; ctx.font = '700 ' + size + 'px ' + FONT; }
        ctx.fillStyle = n ? '#4a4436' : '#12100a'; ctx.fillText(line, 0, h / 2 - 34 + n * 16);
      });
      if (C) C.caption(ctx, [card.title], 0, h / 2 - 66, { a: 1, size: card.title.length > 8 ? 15 : 18, rot: -0.03, center: true, pad: 5 });
      else text(card.title, 0, h / 2 - 62, 16, '#ffd83a', 'center', 700);
      ctx.restore();
    });
    if (C) {
      C.caption(ctx, ['İKMAL GELDİ!'], cx, 158, { a: clamp(s.t / 0.25, 0, 1), size: 32, rot: -0.03, center: true, pad: 9 });
      C.caption(ctx, ['BİRİNİ SEÇ · ' + Math.max(0, Math.ceil(FORT_SUPPLY.WAIT - s.t)) + ' SN'], cx, 200, { a: clamp((s.t - 0.15) / 0.25, 0, 1), size: 14, bg: '#ffffff', color: '#1a5fa8', rot: 0.02, center: true, pad: 6 });
    } else text('İKMAL GELDİ', cx, 170, 32, '#ffd83a', 'center', 700);
  }
  function fortDrawOver() {      // tur sonu: çizgi roman panosu
    const C = window.COMIC, cx = W / 2, win = F.missionWon, t = F.overT, TAU = Math.PI * 2;
    if (C) C.setFont(FONT);
    dim(Math.min(0.78, t * 1.4));
    ctx.save(); ctx.globalAlpha = Math.min(1, t * 2);
    ctx.fillStyle = win ? 'rgba(255,196,60,0.2)' : 'rgba(90,150,255,0.13)'; ctx.beginPath();      // ışın demeti
    for (let k = 0; k < 14; k++) { const a0 = G.t * 0.15 + k * TAU / 14, a1 = a0 + TAU / 28; ctx.moveTo(cx, 262); ctx.lineTo(cx + Math.cos(a0) * 700, 262 + Math.sin(a0) * 700); ctx.lineTo(cx + Math.cos(a1) * 700, 262 + Math.sin(a1) * 700); ctx.closePath(); }
    ctx.fill();
    if (C) C.ht(ctx, 'rad', '#050f24', -60, -40, W + 120, H + 80, 0.6);
    ctx.restore();
    comicFrame();
    const title = win ? 'ÜS SAVUNULDU!' : F.guardianBreach ? 'BEKÇİ ÜSSE ULAŞTI!' : 'ÜS DÜŞTÜ!';
    const goalWave = (F.startRowOffset + F.nextMissionRow) / FT.ROWS;
    const sub = win ? goalWave + '. DALGA TAMAMLANDI' : F.guardianBreach ? 'BÖLÜM BAŞARISIZ' : !F.endless ? FORT_TITLE
      : F.endlessNew ? 'SONSUZ REKORU · +' + F.endlessRows + ' SIRA' : 'BU TUR +' + F.endlessRows + ' SIRA · REKOR +' + F.sv.endlessBest + ' SIRA';
    if (C) {
      C.caption(ctx, [title], cx, 138, { a: clamp(t / 0.25, 0, 1), size: title.length > 13 ? 26 : 36, rot: -0.03, center: true, pad: 10, bg: win ? '#ffd83a' : '#ff5a3a', color: win ? '#12100a' : '#ffffff' });
      C.caption(ctx, [sub], cx, 184, { a: clamp((t - 0.15) / 0.25, 0, 1), size: sub.length > 26 ? 12.5 : 14, bg: F.endlessNew ? '#7dffb0' : '#ffffff', color: F.endlessNew ? '#0b3d22' : '#1a5fa8', rot: 0.02, center: true, pad: 6 });
      const pop = clamp((t - 0.25) / 0.3, 0, 1);      // ulaşılan dalga: patlama balonu içinde
      if (pop > 0) {
        const sc = 1 + 2.70158 * Math.pow(pop - 1, 3) + 1.70158 * Math.pow(pop - 1, 2);
        ctx.save(); ctx.translate(cx, 258); ctx.scale(sc, sc);
        C.burst(ctx, 4, 5, 40, 58, 14, 0.1, 'rgba(0,0,0,0.5)'); C.burst(ctx, 0, 0, 40, 58, 14, 0.1, '#ffffff');
        ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#12100a';
        ctx.font = '700 11px ' + FONT; ctx.fillText('DALGA', 0, -17);
        ctx.font = '700 ' + (String(F.reached).length > 2 ? 34 : 44) + 'px ' + FONT; ctx.fillText(String(F.reached), 0, 20);
        ctx.restore();
      }
      if (F.newBest || F.endlessNew) C.sfx(ctx, 'YENİ REKOR!', cx, 332, 30, -0.06, (t - 0.6) / 0.15, '#ffffff', '#7dffb0');
      else text('EN İYİ DALGA  ' + F.sv.best, cx, 337, 15, '#ffcf8a', 'center', 700);
    } else {
      text(title, cx, 160, 34, '#ffffff', 'center', 700); text(sub, cx, 186, 14, '#9fe8ff', 'center', 500);
      text(String(F.reached), cx, 274, 50, '#ffffff', 'center', 700);
    }
    coinIcon(cx - 70, 359, 5.5, 1); text('+' + F.gold + ' altın  ·  toplam ' + G.coins, cx - 60, 364, 14, '#ffd95a', 'left', 700);
    fortCoin(cx - 70, 380, 5.5); text('+' + ffmt(F.runCry) + ' kristal  ·  ' + F.kills + ' blok', cx - 60, 385, 14, '#9fe8ff', 'left', 700);
    if (F.overT <= 0.8) return;
    const nextWave = goalWave + 1;
    button(FB.oAgain, F.missionWon ? (F.endless ? 'DEVAM' : 'SONSUZA DEVAM') : 'TEKRAR',
      F.missionWon ? 'DALGA ' + nextWave + '–' + (goalWave + FORT_MISSION_WAVES) : null, true, true);
    button(FB.oShop, FORT_UPGRADES, null, false, true);
    button(FB.oMenu, 'MENÜ', null, false, true);
    if (FUP.some((u) => F.sv.crystals >= fCost(u, F.sv.levels[u.k]))) {      // kristal bir yükseltmeye yetiyor: mağazaya çağır
      const b = FB.oShop, k = 0.5 + 0.5 * Math.sin(G.t * 5);
      ctx.strokeStyle = 'rgba(159,232,255,' + (0.45 + 0.55 * k) + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(b.x - 2, b.y - 2, b.w + 4, b.h + 4, 11); ctx.stroke();
      ctx.fillStyle = '#ff6a2a'; ctx.beginPath(); ctx.roundRect(b.x + b.w - 96, b.y - 9, 98, 16, 8); ctx.fill();
      ctx.font = '700 9.5px ' + FONT; ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff'; ctx.fillText('YÜKSELTME ALINABİLİR', b.x + b.w - 47, b.y + 2.5);
    }
  }
  // ---- Açılış: çizgi roman, ilk açılışta bir kez; ardından eğitim uçuşu
  const INTRO_SKIP = { x: W - 86, y: H - 46, w: 76, h: 32 };
  // çizgi roman ses efektleri: [zaman (sn), ses]
  const INTRO_SFX = [[0.05, 'click'], [0.6, 'gate'], [4.0, 'click'], [5.35, 'deny'], [6.15, 'deny'], [6.85, 'deny'], [7.0, 'freeze'], [8.0, 'click'], [8.7, 'vent'], [12.0, 'click'],
    [12.7, 'blastReady'], [16.0, 'click'], [16.3, 'start'], [16.9, 'blast'], [20.0, 'click'], [20.6, 'orb'], [21.4, 'orb'], [22.7, 'shatter'], [22.75, 'bigExplode'], [23.3, 'lapDone']];
  let introMusic = null;
  function startIntroMusic() {
    if (G.mode !== 'intro') return;
    if (!introMusic) {
      introMusic = new Audio('assets/kar-fenerleri.mp3');
      introMusic.loop = true;
    }
    syncIntroMusic();
  }
  function syncIntroMusic() {
    if (!introMusic) return;
    introMusic.volume = clamp(G.set.music, 0, 1) * 0.36;
    introMusic.muted = muted;
    if (document.hidden || G.mode !== 'intro') introMusic.pause();
    else if (introMusic.paused) introMusic.play().catch(() => {});
  }
  function stopIntroMusic() {
    if (!introMusic) return;
    introMusic.pause();
    introMusic = null;
  }
  function introSfx() {
    G.introSi = G.introSi || 0;
    while (G.introSi < INTRO_SFX.length && INTRO_SFX[G.introSi][0] <= G.introT) {
      const ev = INTRO_SFX[G.introSi++];
      if (G.introT - ev[0] < 0.35) A.play(ev[1]);      // atlanan panellerin sesleri birikip çalmasın
    }
  }
  function introEnd() {
    stopIntroMusic();
    store('bg_intro', '1');
    G.introT = 0; startGame(0); G.banner.b = 'Eğitim Uçuşu'; G.banner.t = 0;
  }
  function introTap(p) {
    if (!G.gestured) { G.gestured = true; A.init && A.init(); A.resume(); return; }      // ilk dokunuş yalnız sesi açar
    if (inBtn(p, INTRO_SKIP) || !window.INTRO) { introEnd(); return; }
    const nt = INTRO.nextPanelTime(G.introT);
    if (nt == null || nt >= INTRO.duration) introEnd(); else G.introT = nt;
  }
  function drawIntro() {
    ctx.fillStyle = '#04080f'; ctx.fillRect(0, 0, W, H);
    let done = true;
    try { if (window.INTRO) done = INTRO.draw(ctx, G.introT, { W: W, H: H, FONT: FONT, text: text, COS: window.COS }); } catch (_) { done = true; }
    if (done) { introEnd(); return; }
    ctx.fillStyle = 'rgba(8,18,30,0.75)'; ctx.beginPath(); ctx.roundRect(INTRO_SKIP.x, INTRO_SKIP.y, INTRO_SKIP.w, INTRO_SKIP.h, 16); ctx.fill();
    ctx.strokeStyle = 'rgba(255,233,184,0.5)'; ctx.lineWidth = 1.2; ctx.stroke();
    text('ATLA ›', INTRO_SKIP.x + INTRO_SKIP.w / 2, INTRO_SKIP.y + 21, 13, '#ffe9b8', 'center', 700);
    text(!G.gestured ? (IS_TOUCH ? 'sesi açmak için dokun' : 'sesi açmak için tıkla') : 'Sonraki panel için tıkla veya dokun', 16, H - 25, 11, 'rgba(255,233,184,0.6)', 'left', 500);
  }
  // ---- Koleksiyon (bestiyer): karşılaşılan her düşman kart olarak açılır
  const CODEX = [
    { k: 'mine', n: 'BUZ MAYINI', c: 'SU', d: 'Suyun üstünde salınan donmuş patlayıcı. Ateşle ya da uzak dur.', hp: 1, atk: 1, spd: 1, dng: 1, pts: 30, from: 1 },
    { k: 'boat', n: 'DEVRİYE BOTU', c: 'SU', d: 'Kıyıdan kıyıya gider; 5. etaptan sonra aşağı doğru ateş eder.', hp: 1, atk: 2, spd: 2, dng: 2, pts: 60, from: 1 },
    { k: 'skim', n: 'SÜZÜLEN DRON', c: 'HAVA', d: 'Ekranı yanlamasına geçer; 25. etaptan sonra mermi bırakır.', hp: 1, atk: 2, spd: 4, dng: 2, pts: 100, from: 2 },
    { k: 'hunter', n: 'AVCI', c: 'HAVA', d: 'Hizana kayıp üstüne gelir; 15. etaptan sonra nişan alır.', hp: 1, atk: 3, spd: 3, dng: 3, pts: 120, from: 5 },
    { k: 'turret', n: 'GÖZCÜ KULESİ', c: 'YAPI', d: 'Nehir ortasındaki zırhlı kule; namlusu seni izler, yaylım atar.', hp: 2, atk: 3, spd: 1, dng: 3, pts: 150, from: 3 },
    { k: 'ice', n: 'BUZ BARİYERİ', c: 'YAPI', d: 'Geçidi kapatan buz blokları. Ateşle kır, çarparsan dağılırsın.', hp: 1, atk: 0, spd: 0, dng: 2, pts: 10, from: 2 },
    { k: 'beam', n: 'IŞIK ÇİTİ', c: 'YAPI', d: 'Aralıklarla yanan ışın. Söndüğünde geç ya da uçtaki kuleyi vur.', hp: 0, atk: 4, spd: 0, dng: 3, pts: 80, from: 8 },
    { k: 'whirl', n: 'GİRDAP', c: 'DOĞA', d: 'Seni içine çeker. Kenarından güçlü dümenle sıyrıl.', hp: 0, atk: 3, spd: 0, dng: 3, pts: 0, from: 4 },
    { k: 'wasp', n: 'BUZ EŞEKARISI', c: 'HAVA', d: 'Zikzak çizerek iner, üçlü yelpaze atar.', hp: 2, atk: 3, spd: 4, dng: 3, pts: 140, from: 51 },
    { k: 'sub', n: 'DENİZALTI', c: 'SU', d: 'Dalınca vurulmaz; yüzeye çıkınca etrafına halka atar.', hp: 3, atk: 4, spd: 2, dng: 4, pts: 180, from: 54 },
    { k: 'crystal', n: 'KRİSTAL ÇEKİRDEK', c: 'HAVA', d: 'Dönen artı ateşi; vurulunca üç parçaya bölünür.', hp: 3, atk: 3, spd: 1, dng: 3, pts: 160, from: 61 },
    { k: 'shard', n: 'KIRIK KRİSTAL', c: 'HAVA', d: 'Çekirdekten kopan parça; kısa süre sonra sana yönelir.', hp: 1, atk: 2, spd: 4, dng: 2, pts: 25, from: 61 },
    { k: 'mortar', n: 'HAVAN BOTU', c: 'SU', d: 'Gideceğin yere mermi yağdırır; kırmızı hedef işaretini izle.', hp: 4, atk: 5, spd: 1, dng: 4, pts: 200, from: 66 },
    { k: 'meteor', n: 'METEOR', c: 'DOĞA', d: 'Meteor yağmurunda düşer; gölgesi büyüdükçe yaklaşır. Vurulabilir.', hp: 2, atk: 4, spd: 3, dng: 3, pts: 150, from: 4 },
    { k: 'mini0', n: 'BUZ GÖZCÜSÜ', c: 'ARA BEKÇİ · KARA', d: 'Kıyıdaki kristal kule. Dönen namlular ve uzun kilitlenmeli lazer; sonra karşı kıyıya sıçrar.', hp: 70, atk: 4, spd: 1, dng: 4, pts: 800, from: 6 },
    { k: 'mini1', n: 'KUTUP KALAMARI', c: 'ARA BEKÇİ · SU', d: 'Nişanlı üçlü ve mürekkep halkası; halkayla birlikte kristal parçaları salar.', hp: 88, atk: 4, spd: 2, dng: 4, pts: 800, from: 16 },
    { k: 'mini2', n: 'KIRAĞI ŞAHİNİ', c: 'ARA BEKÇİ · HAVA', d: 'Hızlı salınır, tüy yaylımı atar ve üstüne dalış yapar.', hp: 106, atk: 4, spd: 5, dng: 4, pts: 800, from: 26 },
    { k: 'boss0', n: 'GÖZCÜ', c: 'BEKÇİ', d: 'Zırhlı gözetleme gemisi. Yelpaze ateşi; özel: Radar Süpürmesi.', hp: 200, atk: 3, spd: 2, dng: 3, pts: 2500, from: 10 },
    { k: 'boss1', n: 'BUZ ÖRÜMCEĞİ', c: 'BEKÇİ', d: 'Kristal karınlı dev örümcek. Çift spiral; özel: Örümcek Atılımı.', hp: 310, atk: 4, spd: 3, dng: 4, pts: 2500, from: 20 },
    { k: 'boss2', n: 'FIRTINA KARTALI', c: 'BEKÇİ', d: 'Beyaz enseli kutup kartalı. Geniş yaylım atar, fırtına yaklaşınca kanat uçları elektriklenir.', hp: 420, atk: 4, spd: 4, dng: 4, pts: 2500, from: 30 },
    { k: 'boss3', n: 'BUZ KALESİ', c: 'BEKÇİ', d: 'Yüzen taş kale. Yarım halka dalgası; özel: Bombardıman.', hp: 530, atk: 5, spd: 1, dng: 4, pts: 2500, from: 40 },
    { k: 'boss4', n: 'KUZEY KRALI', c: 'BEKÇİ', d: 'Rün halkalı hükümdar. Önceki desenleri sırayla; özel: Don Dalgası.', hp: 640, atk: 5, spd: 3, dng: 5, pts: 2500, from: 50 },
    { k: 'boss5', n: 'BUZ YILANI', c: 'BEKÇİ', d: 'Sudan yükselen deniz yılanı. Dolanan akışlar; özel: Kuyruk Süpürmesi.', hp: 750, atk: 4, spd: 3, dng: 4, pts: 2500, from: 60 },
    { k: 'boss6', n: 'KRİSTAL GÖZ', c: 'BEKÇİ', d: 'Kristal halkalı dev göz. Altı kollu sarmal; özel: Ölüm Bakışı.', hp: 860, atk: 5, spd: 2, dng: 5, pts: 2500, from: 70 },
    { k: 'boss7', n: 'KAR DEVİ', c: 'BEKÇİ', d: 'Kaya fırlatan buz devi. Parçalanan kaya; özel: Yer Sarsıntısı.', hp: 970, atk: 5, spd: 2, dng: 5, pts: 2500, from: 80 },
    { k: 'boss8', n: 'GÖLGE KUZGUN', c: 'BEKÇİ', d: 'Işınlanan gölge kuş. Nişanlı beşli ve halka; özel: Karanlık.', hp: 1080, atk: 5, spd: 5, dng: 5, pts: 2500, from: 90 },
    { k: 'boss9', n: 'BUZULUN TANRISI', c: 'BEKÇİ', d: 'Buzulun efendisi. Bütün desenler sırayla; özel: Yargı.', hp: 1190, atk: 5, spd: 4, dng: 5, pts: 2500, from: 100 }
  ];
  const PW_CARDS = [
    ['pw', 'GÜÇLENDİRME', 'Silahı yükseltir. 16. kademede füze yağmuru başlatır.'],
    ['sh', 'KALKAN', 'Bir darbeyi emer.'], ['wing', 'YARDIMCI DRONLAR', 'İki yardımcı dron güdümlü füze atar. 3 kademe.'],
    ['mag', 'MIKNATIS', 'Yakındaki altını ve kartları çeker. 3 kademe.'], ['wd', 'RÜZGÂR KALKANI', 'Can kaybedene kadar rüzgârı engeller.'],
    ['sk', 'SÜZÜLME MOTORU', 'Kıyıyı bir kez aşmanı sağlar. Karada süre 5 sn.'], ['tm', 'ZAMAN YAVAŞLATMA', '4 sn düşmanlar ve mermiler yavaşlar.'],
    ['gh', 'HAYALET', '6 sn kıyılardan geçebilirsin.'], ['x2', 'ÇİFT PUAN', '10 sn tüm puanlar iki kat.'], ['fu', 'YAKIT DOLUMU', 'Yakıtı anında doldurur.']
  ];
  for (const p of PW_CARDS) CODEX.push({ k: 'pw_' + p[0], n: p[1], c: 'GÜÇLENDİRME', d: p[2], hp: 0, atk: 0, spd: 0, dng: 0, pts: 0, from: 1, power: true });
  const FORT_POWER_CARDS = [
    ['dd', 'AĞIR MERMİ', 'Gemi ve drona kart başına en az 1 hasar ekler. Turda en fazla 4 kart.'],
    ['multi', 'ÜÇLÜ NAMLU', 'İlk kart çift, ikinci kart üçlü atış açar.'],
    ['drone2', 'KANAT DRONU', 'İlk kart sol dronu, ikinci kart sağ dronu açar. Üçüncü kart ikisini güçlendirir.'],
    ['turret', 'NÖBET TARETİ', 'Taret kurar ve yükseltir. Sol taret 5 olunca sağ açılır.'],
    ['assist', 'TAKVİYE ÇAĞRISI', 'Rastgele bir pilot gelir ve özel saldırısını bir kez yapar. Her 5. sıradaki kartın takviye olma şansı %0,5.'],
    ['goldShot', fmodName('goldShot'), 'Topladığında yakındaki buzları çatlatıp savurur. Bekçinin zayıf noktasını 4 sn açar.'],
    ['goldBoss', fmodName('goldBoss'), 'Üstte birikir. Sayaca dokununca geminin hizasında 3 normal buza kadar kırar.']
  ];
  for (const [key, n, d] of FORT_POWER_CARDS) {
    CODEX.push({ k: 'fort_' + key, n, c: 'BUZ ÜSSÜ’NE ÖZEL', d, power: true, fortPower: key });
  }
  const CDX = (function () { try { const v = JSON.parse(store('bg_codex') || '{}'); return { seen: v.seen || {}, kills: v.kills || {} }; } catch (_) { return { seen: {}, kills: {} }; } })();
  let cdxDirty = 0;
  function cdxSave() { store('bg_codex', JSON.stringify(CDX)); cdxDirty = 0; }
  function codexSee(k) { if (CDX.seen[k]) return; CDX.seen[k] = G.sec + 1; cdxSave(); toast({ kind: 'k', title: 'YENİ KART · ' + ((CODEX.find((c) => c.k === k) || {}).n || k), sub: 'Koleksiyona eklendi', reward: 0, t: 0 }); A.play('blastReady'); }
  function codexKill(k) { CDX.kills[k] = (CDX.kills[k] || 0) + 1; if (++cdxDirty >= 10) cdxSave(); }
  const cdxKey = (e) => e.type === 'boss' ? 'boss' + (e.kind || 0) : e.type === 'mini' ? 'mini' + (e.mk || 0) : e.type;
  const ULTI_NAMES = ['RADAR SÜPÜRMESİ', 'ÖRÜMCEK ATILIMI', 'FIRTINA', 'BOMBARDIMAN', 'DON DALGASI', 'KUYRUK SÜPÜRMESİ', 'ÖLÜM BAKIŞI', 'YER SARSINTISI', 'KARANLIK', 'YARGI'];
  function clearUltis() { lasers.length = 0; novas.length = 0; walls.length = 0; G.gust = null; G.dark = 0; }
  function startLunge(e, ring) { e.lg = { t: 0, lx: P.x, ring: !!ring, shot: false }; A.play('bigExplode'); }
  function novaCast(e, th, gaps) {      // don dalgası: halkada iki-üç açıklık var, oradan geçilir
    const ga = [], base = Math.atan2(P.wy - e.wy, P.x - e.x) + rand(-0.6, 0.6);      // bir açıklık hep sana yakın
    for (let q = 0; q < gaps; q++) ga.push(base + q * 6.283 / gaps);
    novas.push({ x: e.x, wy: e.wy, r: 14, v: 190, th: th, gaps: ga, gw: 1.0, life: 3 });
  }
  function ultiFire(e, u, t, shoot, rage, tier) {
    const k = u.k;
    if (k === 0) {      // Gözcü: radar ışını arenayı bir uçtan öbürüne süpürür
      const dir = (e.sw = !e.sw) ? 1 : -1;
      lasers.push({ e: e, ang: Math.PI / 2 + dir * 0.15, sweep: -dir * 0.3 / 1.8, warn: 1.0, dur: 1.8, len: 640, w: 7, t: 0, col: '255,90,90', wedge: 0.15, safe: true });      // ±8,6°: senin hizanda ~115 px'lik şerit; iki yanı güvenli      // dar bir dilimi süpürür: dilimin dışı güvenli, uyarıda dilim gösterilir
      u.dur = 2.4;
    } else if (k === 1) {      // Örümcek: atılım, dipte halka
      startLunge(e, true); u.dur = 1.4;
    } else if (k === 2) {      // Kartal: fırtına + tüy yağmuru
      const dir = Math.random() < 0.5 ? -1 : 1;
      G.gust = { dir: dir, t: 1.5 };
      for (let q = 0; q < 9; q++) orbs.push({ x: rand(t.L + 10, t.R - 10), wy: P.wy + 540 + q * 2, vx: dir * 45, vy: P.speed - 150 - q * 16 });      // tüyler art arda iner
      u.dur = 2.8;
    } else if (k === 3) {      // Kale: bombardıman + buz duvarı
      for (let q = 0; q < 6; q++) { const T = 1.1 + q * 0.12; shells.push({ sx: e.x, swy: e.wy, x: clamp(P.x + rand(-70, 70), 16, W - 16), wy: P.wy + P.speed * T + rand(-40, 40), t: T, T: T }); }
      const wy = P.wy + 210, tt = terrain(wy, T2), cnt = Math.floor((tt.R - tt.L - 6) / 20), x0 = tt.L + (tt.R - tt.L - (cnt - 1) * 20) / 2;
      for (let b = 0; b < cnt; b++) mkEnt('ice', x0 + b * 20, wy, e.hard, { hp: 2 });
      u.dur = 1.8;
    } else if (k === 4) {      // Kral: don dalgası (ikinci dalga ultiTick'te)
      novaCast(e, 9, 2); u.n2 = true; u.dur = 2.2;
    } else if (k === 5) {      // Yılan: kuyruk süpürmesi, tek geçit
      const tt = terrain(e.wy - 70, T2);
      walls.push({ wy: e.wy - 70, L: tt.L, R: tt.R, gx: rand(tt.L + 50, tt.R - 50), gw: 78, v: 115, life: 6 });
      u.dur = 1.2;
    } else if (k === 6) {      // Göz: bakış ışını kızağı izler, kilitlenir, ateşler
      lasers.push({ e: e, ang: Math.PI / 2, sweep: 0, warn: 1.0, dur: 0.6, len: 640, w: 9, t: 0, track: true, col: '255,120,220' });
      u.dur = 1.8;
    } else if (k === 7) {      // Dev: yer sarsıntısı, kaya yağmuru, dalga
      G.shake = 12; novaCast(e, 7, 3);
      for (let q = 0; q < 7; q++) orbs.push({ x: rand(t.L + 20, t.R - 20), wy: P.wy + 545 + q * 2, vx: rand(-20, 20), vy: P.speed - 120 - q * 20, big: true, hp: 4 });
      u.dur = 2.4;
    } else if (k === 8) {      // Kuzgun: karanlık; ışınlanıp nişan alır, sonunda dalar (ultiTick)
      G.dark = 2.8; u.dur = 2.8;
    }
  }
  function ultiTick(e, u, t, shoot, rage) {
    const k = u.k, ft = u.t - 0.9;      // ateşlemeden bu yana geçen süre
    if (k === 4 && u.n2 && ft > 0.7) { u.n2 = false; novaCast(e, 9, 2); }
    if (k === 8) {
      const base = Math.atan2(PSY - e.scr, P.x - e.x);
      if (!u.s1 && ft > 0.7) { u.s1 = true; e.tx = rand(t.L + 50, t.R - 50); for (let q = -1; q <= 1; q++) shoot(base + q * 0.12, 160 * e.hard); A.play('orb'); }
      if (!u.s2 && ft > 1.4) { u.s2 = true; e.tx = rand(t.L + 50, t.R - 50); for (let q = -1; q <= 1; q++) shoot(base + q * 0.12, 160 * e.hard); A.play('orb'); }
      if (!u.s3 && ft > 1.9) { u.s3 = true; startLunge(e, false); }
    }
  }
  function updateUltis(dt) {
    G.dark = Math.max(0, (G.dark || 0) - dt);
    const live = P.inv <= 0 && !cfg.god && G.mode === 'playing';
    for (let i = lasers.length - 1; i >= 0; i--) {
      const L = lasers[i], e = L.e; L.t += dt;
      if (e.dead || e.flee || L.t > L.warn + L.dur) { lasers.splice(i, 1); continue; }
      const x0 = e.x, y0 = e.scr - 4;
      if (L.track && L.t < L.warn - (L.lock || 0.3)) L.ang = Math.atan2(PSY - y0, P.x - x0);      // kilitlendikten sonra açı sabit: kaçma payı
      if (L.track && !L.lockSnd && L.t >= L.warn - (L.lock || 0.3)) { L.lockSnd = true; A.play('warn'); }
      else if (L.t >= L.warn) L.ang += L.sweep * dt;
      L.on = L.t >= L.warn;
      if (L.on && live) {      // nokta-doğru parçası uzaklığı
        const cx = Math.cos(L.ang), cy = Math.sin(L.ang), px = P.x - x0, py = PSY - y0, pr = clamp(px * cx + py * cy, 0, L.len);
        if (Math.hypot(px - cx * pr, py - cy * pr) < L.w + 7) die('ulti:IŞINA YAKALANDIN');
      }
    }
    for (let i = novas.length - 1; i >= 0; i--) {
      const n = novas[i]; n.r += n.v * dt; n.life -= dt;
      if (n.life <= 0 || n.r > 560) { novas.splice(i, 1); continue; }
      if (live) {
        const dx = P.x - n.x, dy = P.wy - n.wy, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
        let inGap = false;
        for (let q = 0; q < n.gaps.length; q++) { let da = Math.abs(((a - n.gaps[q]) % 6.283 + 9.425) % 6.283 - 3.1416); if (da < n.gw / 2) inGap = true; }
        if (!inGap && Math.abs(d - n.r) < n.th + 8) die('ulti:DON DALGASINA YAKALANDIN');
      }
    }
    for (let i = walls.length - 1; i >= 0; i--) {
      const w = walls[i]; w.wy -= w.v * dt; w.life -= dt;
      if (w.life <= 0 || w.wy < P.wy - 80) { walls.splice(i, 1); continue; }
      if (live && Math.abs(P.wy - w.wy) < 11 && P.x > w.L && P.x < w.R && Math.abs(P.x - w.gx) > w.gw / 2) die('ulti:KUYRUK SÜPÜRMESİNE ÇARPTIN');
    }
  }
  function drawUltis() {
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (let i = 0; i < lasers.length; i++) {
      const L0 = lasers[i], L = G.set.cb && CB_RED[L0.col] ? Object.assign({}, L0, { col: cbRgb(L0.col) }) : L0;      // renk körü: kırmızı → turuncu-sarı
      const e = L.e, x0 = e.x, y0 = e.scr - 4, x1 = x0 + Math.cos(L.ang) * L.len, y1 = y0 + Math.sin(L.ang) * L.len;
      if (G.set.cb) {      // renk körü: ışın hattının iki yanında kesik beyaz çizgi (şekil ipucu)
        const nx = -Math.sin(L.ang), ny = Math.cos(L.ang), off = (L.on ? L.w * 1.8 : 6) + 2;
        ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.5; ctx.setLineDash([6, 6]); ctx.lineDashOffset = G.t * 40;
        ctx.beginPath(); ctx.moveTo(x0 + nx * off, y0 + ny * off); ctx.lineTo(x1 + nx * off, y1 + ny * off); ctx.moveTo(x0 - nx * off, y0 - ny * off); ctx.lineTo(x1 - nx * off, y1 - ny * off); ctx.stroke(); ctx.restore();
      }
      if (!L.on) {      // uyarı: ince kesik çizgi, gittikçe parlar
        const k = L.t / L.warn, locked = L.track && L.t >= L.warn - (L.lock || 0.3);
        if (locked) {      // kilitlendi: kırmızı, sabit, yanıp sönen çizgi + yazı
          const bl = Math.floor(G.t * 12) % 2 ? 1 : 0.55;
          ctx.strokeStyle = 'rgba(' + cbRgb('255,70,70') + ',' + (0.75 * bl) + ')'; ctx.lineWidth = 3; ctx.setLineDash([]);
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
          ctx.globalCompositeOperation = 'source-over'; text('KİLİTLENDİ · KAÇ!', x0 + Math.cos(L.ang) * 90, y0 + Math.sin(L.ang) * 90, 12, '#ff6a6a', 'center', 700); ctx.globalCompositeOperation = 'lighter';
        }
        ctx.strokeStyle = 'rgba(' + L.col + ',' + (0.25 + 0.5 * k) + ')'; ctx.lineWidth = 1.5 + k; ctx.setLineDash([8, 8]); ctx.lineDashOffset = -G.t * 60;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.setLineDash([]);
        glow(x0, y0, 16 + 14 * k, L.col, 0.5 + 0.4 * k);
        if (L.wedge) {      // tehlike dilimi: ışının süpüreceği alan; dışında kal
          const a0 = Math.PI / 2 - L.wedge, a1 = Math.PI / 2 + L.wedge;
          ctx.fillStyle = 'rgba(' + L.col + ',' + (0.08 + 0.1 * k) + ')';
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + Math.cos(a0) * L.len, y0 + Math.sin(a0) * L.len); ctx.lineTo(x0 + Math.cos(a1) * L.len, y0 + Math.sin(a1) * L.len); ctx.closePath(); ctx.fill();
          if (G.set.cb) {      // renk körü: dilimin içi çapraz taralı
            ctx.save(); ctx.clip(); ctx.strokeStyle = 'rgba(255,255,255,' + (0.18 + 0.22 * k) + ')'; ctx.lineWidth = 2;
            ctx.beginPath(); for (let hx = x0 - L.len; hx < x0 + L.len; hx += 14) { ctx.moveTo(hx, y0); ctx.lineTo(hx + L.len, y0 + L.len); } ctx.stroke(); ctx.restore();
          }
          ctx.strokeStyle = 'rgba(' + L.col + ',' + (0.4 + 0.4 * k) + ')'; ctx.lineWidth = 1.2; ctx.setLineDash([4, 6]);
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + Math.cos(a0) * L.len, y0 + Math.sin(a0) * L.len); ctx.moveTo(x0, y0); ctx.lineTo(x0 + Math.cos(a1) * L.len, y0 + Math.sin(a1) * L.len); ctx.stroke(); ctx.setLineDash([]);
          if (L.safe) {      // güvenli alanlar: senin hizanda dilimin dışı yeşil
            const half = Math.tan(L.wedge) * (PSY - y0) + L.w + 6, tt = terrain(P.wy, T2);
            ctx.fillStyle = 'rgba(125,255,176,' + (0.1 + 0.12 * k) + ')';
            if (x0 - half > tt.L) ctx.fillRect(tt.L, PSY - 34, x0 - half - tt.L, 68);
            if (x0 + half < tt.R) ctx.fillRect(x0 + half, PSY - 34, tt.R - (x0 + half), 68);
            ctx.strokeStyle = 'rgba(125,255,176,' + (0.5 + 0.4 * k) + ')'; ctx.lineWidth = 2; ctx.setLineDash([6, 5]);
            ctx.beginPath(); ctx.moveTo(x0 - half, PSY - 34); ctx.lineTo(x0 - half, PSY + 34); ctx.moveTo(x0 + half, PSY - 34); ctx.lineTo(x0 + half, PSY + 34); ctx.stroke(); ctx.setLineDash([]);
            text('GÜVENLİ', Math.max(tt.L + 26, x0 - half - 30), PSY - 40, 10, '#7dffb0', 'center', 700); text('GÜVENLİ', Math.min(tt.R - 26, x0 + half + 30), PSY - 40, 10, '#7dffb0', 'center', 700);
          }
          // yön: ışının başlayacağı kenar kalın, süpürme yönünde akan oklu yay
          const dir = L.sweep < 0 ? -1 : 1, as = L.ang, ae = L.ang + dir * 2 * L.wedge;      // başlangıç ve bitiş açıları
          ctx.strokeStyle = 'rgba(255,255,255,' + (0.5 + 0.5 * k) + ')'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + Math.cos(as) * L.len, y0 + Math.sin(as) * L.len); ctx.stroke();
          for (let rr = 150; rr <= 390; rr += 120) {      // üç yayda akan çizgiler
            const flow = (G.t * 2.5) % 1, segs = 6;
            for (let q = 0; q < segs; q++) {
              const f0 = (q + flow) / segs, f1 = f0 + 0.08; if (f1 > 1) continue;
              ctx.strokeStyle = 'rgba(255,230,200,' + ((0.25 + 0.55 * f0) * (0.5 + 0.5 * k)) + ')'; ctx.lineWidth = 2.5;
              ctx.beginPath(); ctx.arc(x0, y0, rr, as + (ae - as) * f0, as + (ae - as) * f1, dir < 0); ctx.stroke();
            }
            const tipA = ae, tx = x0 + Math.cos(tipA) * rr, ty = y0 + Math.sin(tipA) * rr, tangent = tipA + dir * Math.PI / 2;      // ok ucu
            ctx.fillStyle = 'rgba(255,255,255,' + (0.6 + 0.4 * k) + ')';
            ctx.beginPath(); ctx.moveTo(tx + Math.cos(tangent) * 9, ty + Math.sin(tangent) * 9);
            ctx.lineTo(tx + Math.cos(tangent - 2.5) * 7, ty + Math.sin(tangent - 2.5) * 7); ctx.lineTo(tx + Math.cos(tangent + 2.5) * 7, ty + Math.sin(tangent + 2.5) * 7); ctx.closePath(); ctx.fill();
          }
        }
      } else {
        const fl = 0.8 + 0.2 * Math.sin(G.t * 40);
        ctx.strokeStyle = 'rgba(' + L.col + ',' + (0.35 * fl) + ')'; ctx.lineWidth = L.w * 3.2; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
        ctx.strokeStyle = 'rgba(' + L.col + ',' + (0.9 * fl) + ')'; ctx.lineWidth = L.w * 1.4; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,' + (0.95 * fl) + ')'; ctx.lineWidth = L.w * 0.5; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
        glow(x0, y0, 34, L.col, 0.9);
        if (L.wedge) {      // atış sırasında dilim sınırları görünmeye devam eder
          const a0 = Math.PI / 2 - L.wedge, a1 = Math.PI / 2 + L.wedge;
          ctx.strokeStyle = 'rgba(' + L.col + ',0.35)'; ctx.lineWidth = 1; ctx.setLineDash([4, 6]);
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + Math.cos(a0) * L.len, y0 + Math.sin(a0) * L.len); ctx.moveTo(x0, y0); ctx.lineTo(x0 + Math.cos(a1) * L.len, y0 + Math.sin(a1) * L.len); ctx.stroke(); ctx.setLineDash([]);
        }
      }
    }
    for (let i = 0; i < novas.length; i++) {
      const n = novas[i], y = sy(n.wy), a = Math.min(1, n.life / 0.8);
      for (let w = 0; w < 2; w++) {
        ctx.strokeStyle = w ? 'rgba(255,255,255,' + (0.9 * a) + ')' : 'rgba(150,220,255,' + (0.5 * a) + ')'; ctx.lineWidth = w ? n.th * 0.9 : n.th * 2.6;
        ctx.beginPath();
        for (let q = 0; q < n.gaps.length; q++) {      // açıklıklar arasındaki yaylar (dünya açısı; ekran y ters)
          const a0 = n.gaps[q] + n.gw / 2, a1 = n.gaps[(q + 1) % n.gaps.length] - n.gw / 2 + (q + 1 >= n.gaps.length ? 6.283 : 0);
          ctx.moveTo(n.x + Math.cos(a0) * n.r, y - Math.sin(a0) * n.r);
          for (let s2 = 1; s2 <= 24; s2++) { const an = a0 + (a1 - a0) * s2 / 24; ctx.lineTo(n.x + Math.cos(an) * n.r, y - Math.sin(an) * n.r); }
        }
        ctx.stroke();
      }
      if (G.set.cb) {      // renk körü: halkanın yaylarına kesik koyu-sarı desen (açıklıklar boş kalır)
        ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = 'rgba(40,24,0,' + (0.8 * a) + ')'; ctx.lineWidth = Math.max(1.5, n.th * 0.5); ctx.setLineDash([5, 7]);
        ctx.beginPath();
        for (let q = 0; q < n.gaps.length; q++) {
          const a0 = n.gaps[q] + n.gw / 2, a1 = n.gaps[(q + 1) % n.gaps.length] - n.gw / 2 + (q + 1 >= n.gaps.length ? 6.283 : 0);
          ctx.moveTo(n.x + Math.cos(a0) * n.r, y - Math.sin(a0) * n.r);
          for (let s2 = 1; s2 <= 24; s2++) { const an = a0 + (a1 - a0) * s2 / 24; ctx.lineTo(n.x + Math.cos(an) * n.r, y - Math.sin(an) * n.r); }
        }
        ctx.stroke(); ctx.restore();
      }
    }
    for (let i = 0; i < walls.length; i++) {      // yılan gövdesi: geçit dışında halkalı kuyruk
      const w = walls[i], y = sy(w.wy), bob = Math.sin(G.t * 6) * 2;
      for (let x = w.L + 8; x < w.R - 6; x += 13) {
        if (Math.abs(x - w.gx) < w.gw / 2) continue;
        const yy = y + Math.sin(x * 0.12 + G.t * 7) * 3 + bob;
        glow(x, yy, 12, '120,200,255', 0.35);
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = '#2f6f99'; ctx.beginPath(); ctx.arc(x, yy, 7, 0, 6.3); ctx.fill();
        ctx.fillStyle = '#9fdcff'; ctx.beginPath(); ctx.arc(x - 2, yy - 2, 3.5, 0, 6.3); ctx.fill();
        ctx.strokeStyle = '#0b2538'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x, yy, 7, 0, 6.3); ctx.stroke();
        ctx.globalCompositeOperation = 'lighter';
      }
      ctx.strokeStyle = 'rgba(125,255,176,0.8)'; ctx.lineWidth = 2; ctx.setLineDash([5, 5]);      // geçit işareti
      ctx.beginPath(); ctx.moveTo(w.gx - w.gw / 2, y - 12); ctx.lineTo(w.gx - w.gw / 2, y + 12); ctx.moveTo(w.gx + w.gw / 2, y - 12); ctx.lineTo(w.gx + w.gw / 2, y + 12); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.restore();
    if (G.dark > 0) {      // kuzgunun karanlığı: yalnız kızağın çevresi görünür
      const a = Math.min(1, G.dark * 2, (2.8 - G.dark) * 2.5) * 0.93;
      const g = ctx.createRadialGradient(P.x, PSY, 60, P.x, PSY, 170);
      g.addColorStop(0, 'rgba(8,2,20,0)'); g.addColorStop(1, 'rgba(8,2,20,' + a + ')');
      ctx.fillStyle = g; ctx.fillRect(-12, -12, W + 24, H + 24);
      if (G.boss) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(G.boss.x, G.boss.scr, 30, '255,60,60', 0.8 * a); ctx.restore(); }      // sadece gözleri parlar
    }
  }
  function bossDown(e) {
    G.boss = null; clearUltis();
    for (let q = 0; q < 3; q++) boom(e.x + rand(-26, 26), e.wy + rand(-10, 10), 30, ['#ffffff', '#ffd27a', '#d58bff', '#ff5a36'], 170);
    G.shake = 11; G.flash = 0.4;
    // ödül: önüne altın saçılır
    for (let q = 0; q < 26; q++) {
      const cx = e.x + rand(-110, 110), cy = e.wy - rand(40, 330);
      coinsL.push({ x: cx, wy: cy, v: q % 9 === 0 ? 5 : 1, ph: rand(0, 6), pullT: 0.7 + q * 0.035 });      // kısa süre sonra gemiye çekilir
    }
    pop(W / 2, P.wy + 240, 'BEKÇİ YENİLDİ', '#7dffb0'); G.bossMagT = 2.6; vib(200);
    if (window.META) metaNote(META.on('boss', { kind: e.kind, stage: G.sec, time: G.fly - (e.onT || G.fly) }));
    G.chapT = 0; G.chapN = Math.floor(G.sec / BOSS_EVERY) + 2;
    if (!G.cheated && G.sec + 1 > G.bossCp) { G.bossCp = G.sec + 1; store('bg_bosscp', String(G.bossCp)); }
    A.play('extraLife');
    if (G.weekly) endWeekly(true);      // haftalık bekçi: indirildiği an süre durur
  }

  // Nükleer patlama: ekrandaki düşmanları, ışık çitlerini ve mermileri siler (girdap kalır, bekçi hasar alır)
  function nuke(free) {
    if (G.mode !== 'playing' || G.vault || G.tunnel) return;
    let useBank = false;
    if (G.nukeCd > 0 && !free) { if (G.nukeBank > 0) { G.nukeBank--; useBank = true; pop(P.x, P.wy + 40, 'EKSTRA FIRTINA', '#7dffb0'); } else { A.play('deny'); return; } }
    for (let i = 0; i < ents.length; i++) {
      const e = ents[i], y = sy(e.wy);
      if (e.dead || y < -30 || y > H + 30 || e.type === 'whirl') continue;
      if (e.type === 'beam') {      // ışık çiti de patlar
        e.dead = true;
        for (let q = 0; q <= 6; q++) boom(e.minX + (e.maxX - e.minX) * q / 6, e.wy, 8, ['#ffffff', '#ffb0c0', '#ff5a7d'], 80);
        addScore(80); pop(e.x, e.wy + 12, 'ÇİT YOK EDİLDİ  +80', '#ffb0c0');
        continue;
      }
      if (e.type === 'mini') { e.hp -= 30; e.flash = 0.3; if (e.hp <= 0) kill(e, true); continue; }
      if (e.type === 'boss') {
        if (e.flee) continue;
        e.hp -= (NUKE_BOSS_DMG + 2 * G.power) * (G.av === 1 ? 2 : 1); e.flash = 0.3;      // Roket: bekçiye 2 kat
        if (e.hp <= 0) kill(e, true);
      } else kill(e, true);
    }
    for (let i = 0; i < orbs.length; i++) boom(orbs[i].x, orbs[i].wy, 6, ['#ffffff', '#ff7ad1'], 70);
    orbs.length = 0; shells.length = 0;
    for (let i = 0; i < 60; i++) {
      const a = Math.random() * 6.283, v = rand(120, 420);
      part(P.x, P.wy, Math.cos(a) * v, Math.sin(a) * v + P.speed, rand(0.4, 0.9), rand(2, 4), i % 3 ? '#eefaff' : '#78bce9', true);
    }
    padRumble(600, 0.9);
    if (!free && !useBank) { G.nukeCd = nukeCdMax(); if (window.META) metaNote(META.on('nuke')); vib(220); }
    G.nukeT = 0.8;
    G.stormOrigin = { x: P.x, wy: P.wy };
    G.flash = Math.max(G.flash, 0.34); G.shake = 13;
    A.play('nuke');
  }

  function kill(e, byShot) {
    e.dead = true;
    if (byShot) codexKill(cdxKey(e));
    if (e.type === 'boss') bossDown(e);
    if (e.type === 'mini') { const tm = terrain(e.wy, T2), mcx = (tm.L + tm.R) / 2; for (let q = 0; q < 8; q++) coinsL.push({ x: mcx + rand(-60, 60), wy: e.wy - rand(20, 160), v: q === 0 ? 5 : 1, ph: rand(0, 6), pullT: 0.6 + q * 0.05 }); G.bossMagT = 1.6; G.shake = Math.max(G.shake, 7); vib(80); }
    const c = e.type === 'mine' ? ['#ffffff', '#cfeaff', '#ff6a5a', '#9fd3e6']
      : e.type === 'ice' ? ['#ffffff', '#dff4ff', '#a8dcff', '#7fc8ff']
      : e.type === 'hunter' ? ['#ffffff', '#ffd27a', '#ff6a5a', '#ff3d55'] : ['#ffffff', '#ffd27a', '#d58bff', '#ff7ad1'];
    boom(e.x, e.wy, e.type === 'turret' ? 26 : e.type === 'ice' ? 9 : 16, c, e.type === 'turret' ? 130 : 100);
    G.shake = Math.max(G.shake, e.type === 'turret' ? 5 : 3);
    A.play(e.type === 'ice' ? 'shatter' : e.type === 'turret' || e.type === 'boss' ? 'bigExplode' : 'explode', { x: e.x });
    if (e.type === 'crystal' && byShot) for (let q = 0; q < 3; q++) mkEnt('shard', e.x + (q - 1) * 6, e.wy, e.hard, { vx: (q - 1) * 130 });
    if (byShot && e.type !== 'ice' && e.type !== 'boss' && e.type !== 'shard' && !solid(e.x, e.wy) && Math.random() < 0.5) {      // düşüşler yarıya indi
      const r = Math.random();
      let k = null;
      if (r < WING_DROP) k = 'wing';
      else if (r >= 0.30 && r < 0.319) k = 'wd';
      else if (r >= 0.34 && r < 0.359) k = 'sk';
      else if (r >= 0.40 && r < 0.412) k = 'tm'; else if (r >= 0.43 && r < 0.442) k = 'gh'; else if (r >= 0.46 && r < 0.475) k = 'x2'; else if (r >= 0.50 && r < 0.522) k = 'fu';      // zaman, hayalet, çift puan, yakıt                                         // %4: buz pateni                                         // %4: rüzgâr kalkanı
      else if (r >= WING_DROP + POWER_DROP && r < WING_DROP + POWER_DROP + MAG_DROP) k = 'mag';           // %5: mıknatıs                        // %5: kanat yardımcıları
      else if (r < WING_DROP + POWER_DROP) {                                            // %20: silah ya da (dörtte bir) kalkan
        const wantSh = Math.random() < (G.sled === 3 ? 0.42 : SHIELD_SHARE) || G.power >= POWER_MAX;
        k = wantSh && G.shield < SHIELD_MAX ? 'sh' : G.power < POWER_MAX ? 'pw' : Math.random() < 0.5 ? 'sh' : 'pw';
      }
      if (k) coinsL.push({ x: e.x, wy: e.wy, v: 0, pw: true, k: k, droppedAt: G.fly });
    }
    if (byShot) {
      if (e.type !== 'ice' && e.type !== 'shard') {      // kombo: 1,6 sn içinde art arda vuruşlar çarpanı büyütür
        G.combo++; G.comboT = 1.6; G.comboBest = Math.max(G.comboBest, G.combo);
        G.hitStop = Math.max(G.hitStop, e.type === 'turret' || e.type === 'mortar' || e.type === 'sub' ? 0.05 : 0.03);
        vib(e.type === 'boss' ? 120 : 12);
      }
      const mult = comboMult(), pts = Math.round(PTS[e.type] * mult * (G.x2T > 0 ? 2 : 1));
      addScore(pts); if (e.type !== 'ice') pop(e.x, e.wy + 10, '+' + pts + (mult > 1 ? ' ×' + mult : ''));
      G.st.hits++; if (window.META) metaNote(META.on('kill', { type: e.type, stage: G.sec, byShot: true }));
    }
  }

  function updateEnts(dt) {
    const playing = G.mode === 'playing';
    for (let i = ents.length - 1; i >= 0; i--) {
      const e = ents[i], y = sy(e.wy);
      if (e.dead || y > H + 90) { ents.splice(i, 1); continue; }
      if (y < (e.type === 'whirl' ? -155 : -40)) continue;
      e.flash = Math.max(0, e.flash - dt);
      if (e.type === 'beam' || e.type === 'whirl') { hazard(e, dt, playing); continue; }
      if (e.type === 'boss' && (!bossUpdate(e, dt, playing) || G.fly - e.onT < 0.65)) continue;

      if (e.type === 'boat') {
        const toBank = e.vx > 0 ? e.maxX - e.x : e.x - e.minX;
        const turn = clamp(1 - toBank / (Math.abs(e.vx) * 0.55 || 1), 0, 1);
        e.scan = Math.sign(e.vx) * Math.cos(Math.min(1, turn * 1.5) * Math.PI);
        e.turning = turn > 0.15;
        e.x += e.vx * dt;
        if (e.x < e.minX) { e.x = e.minX; e.vx = Math.abs(e.vx); }
        else if (e.x > e.maxX) { e.x = e.maxX; e.vx = -Math.abs(e.vx); }
        if (e.armed && playing && y > 8 && y < PSY - 110) {       // silahlı bot: dümdüz aşağı ateş eder
          e.cd -= dt;
          if (e.cd <= 0) { if (e.up) { orbs.push({ x: e.x - 4, wy: e.wy - 8, vx: -26, vy: -105 * e.hard }); orbs.push({ x: e.x + 4, wy: e.wy - 8, vx: 26, vy: -105 * e.hard }); } else orbs.push({ x: e.x, wy: e.wy - 8, vx: 0, vy: -105 * e.hard }); e.cd = 2.4 / e.hard; A.play('orb'); }
        }
      } else if (e.type === 'skim') {
        e.x += e.vx * dt;
        if (e.x > W + 30 && e.vx > 0) e.vx = -e.vx;
        else if (e.x < -30 && e.vx < 0) e.vx = -e.vx;
        if (e.armed && playing && y > 8 && y < PSY - 110 && e.x > 10 && e.x < W - 10) {      // kayıcı: geçerken aşağı bırakır
          e.cd -= dt;
          if (e.cd <= 0) { orbs.push({ x: e.x, wy: e.wy - 6, vx: e.vx * 0.3, vy: -95 * e.hard }); if (e.up) orbs.push({ x: e.x, wy: e.wy - 6, vx: -e.vx * 0.3, vy: -80 * e.hard }); e.cd = 1.8 / e.hard; A.play('orb'); }
        }
      } else if (e.type === 'hunter') {
        // avcı: oyuncunun hizasına kayarak üstüne gelir
        if (playing) {
          const gap = e.wy - P.wy;
          if (e.diveT > 0) {
            e.diveT -= dt;
            e.x += e.diveX * dt;
            e.wy += e.diveY * dt;
            if (e.diveT <= 0) e.diveRest = 1.1;
          } else if (e.lockT > 0) {
            e.x = approach(e.x, P.x, 46 * e.hard * dt);
            e.lockT -= dt;
            if (e.lockT <= 0) {
              const dx = P.x - e.x;
              const dy = Math.min(-35, P.wy - e.wy);
              const speed = 155 * Math.min(1.5, e.hard) / Math.hypot(dx, dy);
              e.diveX = dx * speed;
              e.diveY = dy * speed;
              e.diveT = 0.55;
            }
          } else {
            e.diveRest = Math.max(0, (e.diveRest || 0) - dt);
            e.wy -= 34 * e.hard * dt;
            e.x = approach(e.x, P.x, 58 * e.hard * dt);
            if (!e.diveRest && gap > 105 && gap < 225) e.lockT = 0.55;
          }
          if (e.armed && !(e.lockT > 0 || e.diveT > 0) && y > 8 && y < PSY - 120) {      // avcı: oyuncuya nişanlı tek atış
            e.cd -= dt;
            if (e.cd <= 0) {
              const dx = P.x - e.x, dy = P.wy - e.wy, d = Math.hypot(dx, dy) || 1, v = 100 * e.hard;
              const a0 = Math.atan2(dy, dx), nn = e.up ? 1 : 0; for (let q = -nn; q <= nn; q++) orbs.push({ x: e.x, wy: e.wy - 6, vx: Math.cos(a0 + q * 0.16) * v, vy: Math.sin(a0 + q * 0.16) * v }); e.cd = 2.6 / e.hard; A.play('orb');
            }
          }
        }
      } else if (e.type === 'wasp') {      // eşekarısı: zikzakla iner, üçlü yelpaze atar
        if (playing) {
          e.wy -= 26 * e.hard * dt;
          const tt = terrain(e.wy, T2);
          e.x = clamp(e.x + Math.cos(G.t * 3.2 + e.ph) * 110 * dt + (P.x - e.x) * 0.3 * dt, tt.L + 12, tt.R - 12);
          if (y > 8 && y < PSY - 120) {
            e.cd -= dt;
            if (e.cd <= 0) {
              const a0 = Math.atan2(P.wy - e.wy, P.x - e.x), v = 95 * e.hard;
              for (let q = -1; q <= 1; q++) orbs.push({ x: e.x, wy: e.wy - 6, vx: Math.cos(a0 + q * 0.28) * v, vy: Math.sin(a0 + q * 0.28) * v });
              e.cd = 2.3 / e.hard; A.play('orb');
            }
          }
        }
      } else if (e.type === 'sub') {      // denizaltı: dalar (vurulamaz), çıkar, halka atar
        e.x += e.vx * dt;
        if (e.x < e.minX) { e.x = e.minX; e.vx = Math.abs(e.vx); } else if (e.x > e.maxX) { e.x = e.maxX; e.vx = -Math.abs(e.vx); }
        e.subT += dt;
        const ph = e.subT % 4.2;      // 0-2.2 su altı, 2.2-2.6 çıkış, 2.6-3.8 yüzeyde, 3.8-4.2 dalış
        e.sub = ph < 2.2 ? 1 : ph < 2.6 ? 1 - (ph - 2.2) / 0.4 : ph < 3.8 ? 0 : (ph - 3.8) / 0.4;
        e.charge = ph >= 2.6 && ph < 3.2 ? (ph - 2.6) / 0.6 : 0;
        if (ph < 3.2) e.fired = false;
        else if (playing && !e.fired && y > 8 && y < PSY - 100) {
          e.fired = true;
          const n = e.hard > 1.5 ? 10 : 8, v = 80 * e.hard;
          for (let q = 0; q < n; q++) { const a = q * 6.2832 / n + e.ph; orbs.push({ x: e.x, wy: e.wy, vx: Math.cos(a) * v, vy: Math.sin(a) * v }); }
          A.play('orb');
        }
      } else if (e.type === 'crystal') {      // kristal çekirdek: dönen artı ateşi, vurulunca parçalanır
        e.x += Math.sin(G.t * 0.8 + e.ph) * 14 * dt;
        if (playing && y > 8 && y < PSY - 110) {
          e.cd -= dt;
          if (e.cd <= 0) {
            const a0 = G.t * 0.9 + e.ph, v = 85 * e.hard;
            for (let q = 0; q < 4; q++) { const a = a0 + q * Math.PI / 2; orbs.push({ x: e.x, wy: e.wy, vx: Math.cos(a) * v, vy: Math.sin(a) * v }); }
            e.cd = 2.6 / e.hard; A.play('orb');
          }
        }
      } else if (e.type === 'shard') {      // kristal parçası: savrulur, sonra kızağa yönelir
        if (playing) {
          e.life = (e.life || 0) + dt;
          e.x += e.vx * dt; e.vx *= Math.pow(0.25, dt); e.wy -= 30 * dt;
          if (e.life > 0.45) e.x = approach(e.x, P.x, 75 * e.hard * dt);
        }
      } else if (e.type === 'mortar') {      // havan botu: kızağın gideceği yere mermi yağdırır
        e.x += e.vx * dt;
        if (e.x < e.minX) { e.x = e.minX; e.vx = Math.abs(e.vx); } else if (e.x > e.maxX) { e.x = e.maxX; e.vx = -Math.abs(e.vx); }
        e.charge = 0;
        if (playing && y > 30 && y < PSY - 140) {
          e.cd -= dt; e.charge = clamp(1 - e.cd / 0.8, 0, 1);
          if (e.cd <= 0) {
            const T = 1.4;
            shells.push({ sx: e.x, swy: e.wy, x: clamp(P.x, 20, W - 20), wy: P.wy + P.speed * T, t: T, T: T });
            e.cd = 3.2 / e.hard; A.play('orb');
          }
        }
      } else if (e.type === 'turret') {
        e.muzzleT = Math.max(0, (e.muzzleT || 0) - dt);
        e.aiming = playing && y > 8 && y < PSY - 90;
        const aim = Math.atan2(P.wy + P.speed * 0.3 - e.wy, P.x - e.x);
        if (!e.aiming) {
          e.aimLocked = false;
          e.ang = aim;
        } else {
          e.cd -= dt;
          if (!e.aimLocked) {
            e.ang = aim;
            e.aimLocked = e.cd <= 0.38;
          }
          if (e.cd <= 0) {
            const a0 = e.ang, v = 112 * e.hard * (0.85 + 0.15 * G.sm);
            for (let q = 0; q < e.vol; q++) {
              const a = a0 + (q - (e.vol - 1) / 2) * 0.2;
              orbs.push({ x: e.x, wy: e.wy, vx: Math.cos(a) * v, vy: Math.sin(a) * v });
            }
            e.cd = e.rate;
            e.aimLocked = false;
            e.muzzleT = 0.13;
            A.play('orb');
          }
        }
      }
      if (!playing) continue;

      for (let j = shots.length - 1; j >= 0; j--) {
        const s = shots[j];
        if (!s.mine && !(e.sub > 0.5) && s.last !== e && Math.abs(s.x - e.x) < e.hw + 2 && Math.abs(s.wy - e.wy) < e.hh + 6) {
          let bounced = false;
          if (s.bounce > 0) {      // seken mermi: en yakın başka düşmana yönelir
            let tgt = null, bd = 240;
            for (let q = 0; q < ents.length; q++) {
              const o = ents[q]; if (o === e || o.dead || o.type === 'beam' || o.type === 'whirl' || o.sub > 0.5) continue;
              const d = Math.hypot(o.x - s.x, o.wy - s.wy); if (d < bd) { bd = d; tgt = o; }
            }
            if (tgt) { const sp = 460; s.vx = (tgt.x - s.x) / bd * sp; s.v = (tgt.wy - s.wy) / bd * sp + P.speed; s.bounce--; s.last = e; s.ric = true; bounced = true; }
          }
          if (!bounced) { if (s.pierce > 0) { s.pierce--; s.last = e; } else shots.splice(j, 1); }
          e.hp -= Math.round((s.dmg || 1) * (e.armorOpen > 0 ? 1.65 : 1) * (e.type === 'boss' && G.sled === 4 ? 1.25 : 1));      // Zümrüt Ejder: bekçiye +%25
          if (e.hp <= 0) kill(e, true);
          else { e.flash = 0.14; A.play('hit', { x: e.x }); boom(s.x, s.wy, 5, ['#ffffff', '#ffd27a'], 60); if (e.type === 'boss') G.edge = 0.1; G.st.hits++; }
          break;
        }
      }
      if (e.dead) continue;
      if (!(e.sub > 0.5) && P.inv <= 0 && !cfg.god && Math.abs(P.x - e.x) < e.hw + 5 && Math.abs(P.wy - e.wy) < e.hh + 8) {
        if (e.type === 'boss' || e.type === 'mini') { if (!e.flee && e.on) die('ulti:BEKÇİYE ÇARPTIN'); continue; }      // bekçiler çarpışmadan ölmez
        kill(e, false);
        die('crash');
      }
    }
  }

  function updateMine(mine, dt) {
    if ((mine.life -= dt) <= 0 || sy(mine.wy) > H + 20) return true;
    if (mine.flight < 1) {
      mine.flight = Math.min(1, mine.flight + dt / 0.22);
      const p = 1 - (1 - mine.flight) ** 3;
      mine.x = mine.launchX + (mine.targetX - mine.launchX) * p;
      mine.wy = mine.launchWY + (mine.targetWY - mine.launchWY) * p;
      return false;
    }
    const inRange = (e, radius) => !e.dead && !e.flee && e.type !== 'beam' &&
      e.type !== 'whirl' && !(e.sub > 0.5) &&
      Math.hypot(Math.max(0, Math.abs(e.x - mine.x) - e.hw), Math.max(0, Math.abs(e.wy - mine.wy) - e.hh)) < radius;
    if (!ents.some(e => inRange(e, 19))) return false;
    boom(mine.x, mine.wy, 14, ['#fff0dc', '#ff8b9b', '#a23050'], 135);
    rings.push({ x: mine.x, wy: mine.wy, R: 38, life: 0.25, duration: 0.25, color: BLAST_COLORS[7] });
    for (const e of ents) {
      if (!inRange(e, 38)) continue;
      e.hp -= Math.round(mine.dmg * (e.armorOpen > 0 ? 1.65 : 1));
      if (e.hp <= 0) kill(e, true);
      else { e.flash = 0.18; G.st.hits++; }
    }
    A.play('hit', { x: mine.x });
    return true;
  }

  function updateShots(dt) {
    for (let i = bolts.length - 1; i >= 0; i--) if ((bolts[i].life -= dt) <= 0) bolts.splice(i, 1);
    for (let i = discharges.length - 1; i >= 0; i--) if ((discharges[i].age += dt) >= 0.62) discharges.splice(i, 1);
    for (let i = rings.length - 1; i >= 0; i--) if ((rings[i].life -= dt) <= 0) rings.splice(i, 1);
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i];
      if (s.mine) {
        if (updateMine(s, dt)) shots.splice(i, 1);
        continue;
      }
      if (s.homing && s.loiter > 0) {      // bekleyen misil: hedef yoksa gemi çevresinde tur atar
        s.loiter -= dt; s.orbA += 1.9 * dt;
        if (!s.tgt || s.tgt.dead) {
          s.tgt = null;
          const cand = [];
          for (let k = 0; k < ents.length; k++) { const e = ents[k], y = sy(e.wy); if (!e.dead && e.type !== 'beam' && e.type !== 'whirl' && !(e.sub > 0.5) && y > 0 && y < PSY - 10) cand.push(e); }
          if (cand.length) s.tgt = cand[Math.floor(Math.random() * cand.length)];
        }
        if (!s.tgt) {
          // bekleme deseni: geminin ilerisinde geniş bir daire (piste inemeyen uçaklar gibi)
          const cw = P.wy + 215, tt = terrain(cw, T2), cx = clamp(P.x, tt.L + 70, tt.R - 70), rx = Math.min(95, (tt.R - tt.L) / 2 - 16);
          const tx = cx + Math.cos(s.orbA) * rx, tw = cw + Math.sin(s.orbA) * 62;
          s.vx = approach(s.vx, (tx - s.x) * 4.5, 1300 * dt);
          s.v = approach(s.v, P.speed + (tw - s.wy) * 4.5, 1300 * dt);
          if (Math.random() < 0.5) part(s.x, s.wy - 4, rand(-8, 8), P.speed * 0.7, rand(0.2, 0.4), rand(1, 2), '#b8ffd8', true);
          s.wy += s.v * dt; s.x += s.vx * dt;
          continue;
        }
      }
      if (s.homing) {
        const tg = s.tgt;
        if (tg && !tg.dead) {
          const dx = tg.x - s.x, dy = tg.wy - s.wy, d = Math.hypot(dx, dy) || 1;
          s.vx = approach(s.vx, dx / d * 340, 1100 * dt);
          s.v = approach(s.v, dy / d * 340 + P.speed, 1100 * dt);
        } else s.v = approach(s.v, P.speed + 340, 900 * dt);
        if (Math.random() < 0.8) part(s.x + rand(-1, 1), s.wy - 4, rand(-10, 10), P.speed * 0.6 + rand(-20, 10), rand(0.25, 0.5), s.gold ? rand(1.8, 3.2) : rand(1.2, 2.4), s.gold ? (Math.random() < 0.5 ? '#ffd95a' : '#fff1b0') : Math.random() < 0.5 ? '#b8ffd8' : '#d9e6f2', true);      // duman izi
        if (sy(s.wy) > H + 20) { shots.splice(i, 1); continue; }
      }
      s.wy += s.v * dt;
      if (s.vx) s.x += s.vx * dt;
      if (s.life !== undefined && (s.life -= dt) <= 0) { shots.splice(i, 1); continue; }
      if (sy(s.wy) < -14 || sy(s.wy) > H + 20 || s.x < -12 || s.x > W + 12) { shots.splice(i, 1); continue; }
      if (solid(s.x, s.wy)) {
        let overLand = false;      // karadaki ara bekçinin üstünden geçen mermi silinmez
        for (let q = 0; q < ents.length; q++) { const e = ents[q]; if (e.land && !e.dead && Math.abs(s.x - e.x) < e.hw + 14 && Math.abs(s.wy - e.wy) < e.hh + 20) { overLand = true; break; } }
        if (!overLand) { boom(s.x, s.wy, 4, ['#ffffff', '#cfeaff'], 50); shots.splice(i, 1); }
      }
    }
  }

  function updateOrbs(dt) {
    const playing = G.mode === 'playing';
    for (let i = orbs.length - 1; i >= 0; i--) {
      const o = orbs[i];
      const osc = G.sled === 6 ? 0.8 : 1;      // Kutup Balinası: düşman mermileri yavaş
      o.x += o.vx * dt * osc; o.wy += o.vy * dt * osc;
      if (o.split !== undefined && (o.split -= dt) <= 0) {      // kar devinin kayası: havada sekize bölünür
        for (let q = 0; q < 8; q++) { const a = q * Math.PI / 4 + 0.2, v = 90; orbs.push({ x: o.x, wy: o.wy, vx: Math.cos(a) * v, vy: P.speed - Math.sin(a) * v }); }
        boom(o.x, o.wy, 14, ['#ffffff', '#cfeaff', '#9fd3e6'], 90); A.play('shatter');
        orbs.splice(i, 1); continue;
      }
      const y = sy(o.wy), orr = o.big ? 13 : 0;
      if (y > H + 20 || y < -60 || o.x < -20 || o.x > W + 20) { orbs.splice(i, 1); continue; }
      if (!playing) continue;
      let gone = false;
      for (let j = shots.length - 1; j >= 0; j--) {
        const s = shots[j];
        if (Math.abs(s.x - o.x) < 8 + orr && Math.abs(s.wy - o.wy) < 11 + orr) {
          shots.splice(j, 1);
          if (o.big && --o.hp > 0) { boom(s.x, s.wy, 5, ['#ffffff', '#cfeaff'], 60); A.play('hit'); break; }
          orbs.splice(i, 1); gone = true;
          boom(o.x, o.wy, 8, ['#ffffff', '#ff7ad1', '#d58bff'], 70);
          addScore(PTS.orb); pop(o.x, o.wy + 8, '+' + PTS.orb); if (window.META) metaNote(META.on('orbShot'));
          A.play('hit');
          break;
        }
      }
      if (gone) continue;
      if (P.inv <= 0 && !cfg.god && Math.abs(P.x - o.x) < 8 + orr && Math.abs(P.wy - o.wy) < 11 + orr) {
        orbs.splice(i, 1);
        die('crash');
      }
    }
  }

  function updateShells(dt) {      // havan mermileri: hedefe düşünce patlar
    for (let i = shells.length - 1; i >= 0; i--) {
      const s = shells[i];
      if ((s.t -= dt) > 0) continue;
      boom(s.x, s.wy, 22, ['#ffffff', '#ffd27a', '#ff8a5a', '#9fd3e6'], 120);
      G.shake = Math.max(G.shake, 4); A.play('explode');
      if (G.mode === 'playing' && P.inv <= 0 && !cfg.god && Math.hypot(P.x - s.x, P.wy - s.wy) < 24) die('crash');
      shells.splice(i, 1);
    }
  }

  function updateParts(dt) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life -= dt;
      if (p.life <= 0) { parts.splice(i, 1); continue; }
      p.x += p.vx * dt; p.wy += p.vy * dt;
      p.vx *= 1 - 1.8 * dt; p.vy *= 1 - 1.8 * dt;
    }
    for (let i = pops.length - 1; i >= 0; i--) {
      pops[i].life -= dt;
      if (pops[i].life <= 0) pops.splice(i, 1);
    }
  }

  const flakes = [];
  for (let i = 0; i < 44; i++) flakes.push({ x: Math.random() * W, y: Math.random() * H, s: rand(0.8, 2), v: rand(20, 60), d: rand(-12, 12) });
  function updateSnow(dt, speed) {
    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      const stm = evOn('storm') ? 2.6 : 1;
      f.y += (f.v * stm + speed * 0.55 * f.s * 0.6) * dt; f.x += (f.d * stm + G.wind * 3.2 * f.s * 0.6) * dt;
      if (f.y > H + 4) { f.y = -4; f.x = Math.random() * W; }
      if (f.x < -4) f.x = W + 4; else if (f.x > W + 4) f.x = -4;
    }
  }

  let cursorHidden = false;
  let sideHidden = false;
  function update(dt) {
    G.t += dt;
    pollPad();
    if (digits[1] && digits[3] && digits[5]) { comboT += dt; if (comboT >= 3) { comboT = 0; digits[1] = digits[3] = digits[5] = false; jumpToBoss(); } }
    else comboT = 0;
    const inPlay = G.mode === 'playing' || G.mode === 'dying' || G.mode === 'fort';
    if (inPlay !== sideHidden) { sideHidden = inPlay; document.body.classList.toggle('playing', inPlay); }
    const hide = mouse.active && G.mode === 'playing';
    if (hide !== cursorHidden) { cursorHidden = hide; canvas.style.cursor = hide ? 'none' : ''; }
    if (G.mode === 'playing' && G.wormhole > 0) {
      G.wormhole = Math.max(0, G.wormhole - dt);
      return;
    }
    if (G.mode === 'playing' && G.vault) { updateGoldVault(dt); return; }
    if (G.mode === 'playing' && G.tunnel) { updateTunnel(dt); return; }
    G.shake = Math.max(0, G.shake - dt * 22);
    G.flash = Math.max(0, G.flash - dt);
    G.deny = Math.max(0, G.deny - dt);
    G.nukeT = Math.max(0, G.nukeT - dt);
    G.sensT = Math.max(0, G.sensT - dt);
    G.banner.t += dt; G.chapT += dt;
    G.edge = Math.max(0, G.edge - dt);
    if (G.bossIntro && (G.bossIntro.t += dt) > 2.2) G.bossIntro = null;
    if (G.comboT > 0 && (G.comboT -= dt) <= 0) { if (G.combo >= 4 && window.META) metaNote(META.on('combo', { n: G.combo })); G.combo = 0; }
    for (let i = G.toasts.length - 1; i >= 0; i--) if ((G.toasts[i].t += dt) > 1.8) G.toasts.splice(i, 1);
    if (G.card && (G.card.t += dt) > 1.6) G.card = null;
    if (G.tutT > 0) G.tutT -= dt;
    if (FORT_MODES[G.mode]) { fortUpdate(dt); return; }      // Buz Kalesi: kendi dünyası
    let scroll = 0;
    if (G.mode === 'tip') G.tipT += dt;
    if (G.mode === 'intro') { G.introT += dt; introSfx(); }
    else if (introMusic) stopIntroMusic();

    G.stBuyT += dt; G.bossMagT = Math.max(0, (G.bossMagT || 0) - dt); G.fxFlash = Math.max(0, (G.fxFlash || 0) - dt);
    if (G.mode === 'playing') {      // toplam uçuş süresi → pilot seviyesi
      G.fly += dt;
      if ((G.flySave -= dt) <= 0) { G.flySave = 5; store('bg_fly', String(Math.floor(G.fly))); if ((G.cloudT = (G.cloudT || 0) + 5) >= 60) { G.cloudT = 0; cloudPush(); } }
      {      // seçili pilotla uçuş süresi → pilot rütbesi
        const r0 = pilotRank(G.av); PFLY[G.av] = pilotSec(G.av) + dt;
        const r1 = pilotRank(G.av);
        if (r1 > r0) { const nm = window.COS && COS.AVATARS[G.av] ? COS.AVATARS[G.av].name : 'PİLOT'; pop(P.x, P.wy + 90, nm + ' RÜTBE ' + r1 + '!', '#ffd95a'); A.play('extraLife'); toast({ kind: 'r', title: nm + ' · RÜTBE ' + r1, sub: RANK_GAIN[G.av] ? RANK_GAIN[G.av][r1 - 1] : '', reward: 0, t: 0 }); store('bg_pfly', JSON.stringify(PFLY)); }
      }
      if (G.flySave <= 0.0001 || G.flySave === 5) store('bg_pfly', JSON.stringify(PFLY));
      const lv = pilotLevel();
      if (lv > G.lvSeen) { if (G.lvSeen) { pop(P.x, P.wy + 70, 'PİLOT SEVİYESİ ' + lv, '#ffd95a'); A.play('extraLife'); if (window.META) metaNote(META.on('level', { lv: lv })); } G.lvSeen = lv; }
    }
    if (MENU[G.mode]) {
      P.wy += 55 * dt; scroll = 55;
      setPal(dt, LV.info(LV.sectionAtRow(Math.floor(P.wy / ROW))).pal);
      G.fog *= 1 - Math.min(1, dt * 2); G.wind = 0;
      A.stopEngine(); A.setWind(0);
    } else if (G.mode === 'playing') {
      updatePlayer(dt);
      if (G.wormhole > 0 || G.vault || G.tunnel) return;
      if (G.weekly && G.wkOn) G.wkT += dt;
      const edt = G.slowT > 0 ? dt * 0.45 : dt;      // zaman yavaşlatma: düşmanlar yavaş, sen değilsin
      if (G.slowT > 0) G.slowT -= dt; if (G.ghostT > 0) G.ghostT -= dt; if (G.x2T > 0) G.x2T -= dt;
      updateShots(dt); updateEnts(edt); updateOrbs(edt); updateShells(edt); updateUltis(edt); updateEvent(dt); updateMini(edt);
      if (G.weekly && G.mode === 'playing') {      // haftalık bekçi: sabit silah 10 + 1 dron; süre bekçi göründüğünde başlar; kaçarsa başarısız
        G.power = G.powerBase = WK_POWER; G.wing = 1;
        if (G.boss && G.boss.on) G.wkOn = true;
        if (G.boss && G.boss.flee) endWeekly(false, 'BEKÇİ KAÇTI');
      }
      { const rt = G.fly - G.runFly0; if (rt > 0.6) tutHint('move'); if (rt > 6) tutHint('fuel'); if (rt > 24) tutHint('blast'); if (rt > 50) tutHint('nuke'); }
      if (A.setIntensity) {      // müzik: etap ilerledikçe ve yakıt azaldıkça yoğunlaşır; bekçide ayrı mod
        const danger = G.heat < 25 ? 0.15 : 0;
        A.setIntensity(clamp(0.4 + 0.45 * (G.sec % BOSS_EVERY) / BOSS_EVERY + 0.15 * Math.min(1, G.sec / 50) + danger, 0, 1));
      }
      if (A.setBossMode) A.setBossMode(!!(G.boss && G.boss.on && !G.boss.flee));
      scroll = P.speed;
      setPal(dt, sec(G.sec).info.pal);
      G.fog += (((sec(G.sec).info.fog || 0) + (evOn('storm') ? 0.7 : 0)) * (G.av === 3 ? prv('fog') : 1) - G.fog) * Math.min(1, dt * 0.9);
    } else if (G.mode === 'dying') {
      if (G.weekly && G.wkOn) G.wkT += dt;
      updateEnts(dt); updateOrbs(dt); shells.length = 0;
      G.deathT -= dt;
      if (G.deathT <= 0) afterDeath();
    } else if (G.mode === 'gameover') {
      G.overT += dt;
      updateEnts(dt);
      A.stopEngine(); A.setWind(0);
    } else if (G.mode === 'paused') {
      return;
    }
    updateParts(dt);
    updateSnow(dt, scroll);
  }

  const VAULT_Y = 218, VAULT_SHIP_Y = 553, VAULT_RADIUS = 66;
  const VAULT_FIRE_TIME = 15, VAULT_COLLECT_TIME = 2, VAULT_TREASURE_TIME = 3;
  const vaultGlacier = new Image();
  vaultGlacier.src = new URL('../assets/vault-glacier.webp', document.baseURI).href;

  function startGoldVault() {
    // 15 saniyede 51 yaylım hedefe ulaşır. Devam setinin ek ateşi eşikleri yükseltmez.
    const naturalBarrels = G.power >= 6 ? 3 : G.power >= 4 ? 2 : 1;
    const per = naturalBarrels + (G.wing ? 1 : 0);
    G.vault = { time: VAULT_FIRE_TIME, collect: VAULT_COLLECT_TIME, damage: 0, locks: 0,
      thresholds: [per * 8, per * 17, per * 49], flash: 0, fireCd: 0, earned: 0, shots: [], coins: [] };
    A.stopEngine();
    A.setWind(0);
    A.setWeaponCharge(0);
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) { G.wormhole = WORMHOLE_DURATION; A.play('warp'); }
  }

  function vaultScatter(vault, count, value) {
    for (let i = 0; i < count; i++) {
      vault.coins.push({ x: W / 2 + rand(-26, 26), y: VAULT_Y + 25, vx: rand(-152, 152),
        vy: rand(-135, 12), spin: rand(0, Math.PI * 2), value, bounces: 0 });
    }
  }

  function vaultHit(vault, damage) {
    vault.damage += damage;
    vault.flash = 0.12;
    const pops = vault.pops || (vault.pops = []);      // ses efekti yazıları: sık isabette üst üste binmesin
    if (!pops.length || pops[pops.length - 1].t > 0.22) pops.push({ s: ['TANK!', 'KLANK!', 'DANK!'][Math.floor(Math.random() * 3)], x: W / 2 + rand(-58, 58), y: VAULT_Y + rand(34, 84), rot: rand(-0.25, 0.25), t: 0, life: 0.45 });
    vaultScatter(vault, 2, 2);
    while (vault.locks < vault.thresholds.length && vault.damage >= vault.thresholds[vault.locks]) {
      vault.locks++;
      const opened = vault.locks === vault.thresholds.length;
      vaultScatter(vault, opened ? 22 : 8, opened ? 10 : 5);
      A.play(opened ? 'bigExplode' : 'lockBreak', { x: W / 2 }); if (opened) A.play('treasure');
      pops.push({ s: opened ? 'ŞANGIR!' : 'KRAK!', x: W / 2 + (opened ? 0 : (vault.locks - 2) * 70), y: VAULT_Y - (opened ? 96 : 84), rot: opened ? -0.08 : (vault.locks - 2) * 0.2, t: 0, life: opened ? 1.6 : 0.8, big: true });
      if (opened) { vault.time = 0; vault.collect = VAULT_TREASURE_TIME; vault.shots.length = 0; }
    }
    if (vault.locks < vault.thresholds.length) A.play('vaultHit', { x: W / 2 });
  }

  function updateGoldVault(dt) {
    const vault = G.vault;
    const axis = pad.ax || Number(!!keys.right) - Number(!!keys.left);
    if (touch.on && !cfg.auto) {
      const move = clamp(touch.dx * 1.15, -330 * dt, 330 * dt);
      P.x += move; touch.dx -= move / 1.15;
    } else if (mouse.active && !cfg.auto) {
      mouse.mx = clamp(mouse.mx + axis * 225 * dt, 16 - W / 2, W / 2 - 16);
      P.x = approach(P.x, W / 2 + mouse.mx, 420 * dt);
    } else {
      const target = vault.time > 0 ? W / 2 : vault.coins[0]?.x ?? W / 2;
      P.x += (cfg.auto ? clamp((target - P.x) * 7, -260, 260) : axis * 240) * dt;
    }
    P.x = clamp(P.x, 16, W - 16);
    vault.flash = Math.max(0, vault.flash - dt);
    if (vault.pops) for (let i = vault.pops.length - 1; i >= 0; i--) if ((vault.pops[i].t += dt) > vault.pops[i].life) vault.pops.splice(i, 1);
    if (vault.time > 0) {
      vault.time = Math.max(0, vault.time - dt);
      vault.fireCd -= dt;
      if (vault.time > 0 && vault.fireCd <= 0) {
        vault.fireCd += 0.29;
        const count = shotCount();
        for (let i = 0; i < count; i++) {
          vault.shots.push({ x: P.x + (i - (count - 1) / 2) * 10, y: VAULT_SHIP_Y - 15, damage: 1 });
        }
        if (wingLevel()) vault.shots.push({ x: P.x - 27, y: VAULT_SHIP_Y - 6, damage: 1 });
        A.play(count > 1 ? 'shoot2' : 'shoot', { x: P.x });
      }
      for (let i = vault.shots.length - 1; i >= 0 && vault.time > 0; i--) {
        const shot = vault.shots[i], before = shot.y;
        shot.y -= 685 * dt;
        const dx = shot.x - W / 2;
        const rim = VAULT_Y + Math.sqrt(Math.max(0, VAULT_RADIUS ** 2 - dx ** 2));
        if (Math.abs(dx) <= VAULT_RADIUS && before >= rim && shot.y <= rim) {
          vault.shots.splice(i, 1);
          vaultHit(vault, shot.damage);
        } else if (shot.y < -10) vault.shots.splice(i, 1);
      }
      if (vault.time <= 0) vault.shots.length = 0;
    } else vault.collect = Math.max(0, vault.collect - dt);

    let earned = 0;
    for (let i = vault.coins.length - 1; i >= 0; i--) {
      const coin = vault.coins[i];
      coin.vy += 550 * dt;
      coin.x += coin.vx * dt; coin.y += coin.vy * dt;
      if (coin.x < 12 || coin.x > W - 12) {
        coin.x = clamp(coin.x, 12, W - 12); coin.vx *= -0.78;
      }
      const gap = Math.hypot(coin.x - P.x, coin.y - VAULT_SHIP_Y);
      if (magLevel() > 0 && gap < MAG_R[magLevel()]) {
        coin.x = approach(coin.x, P.x, 270 * dt);
        coin.y = approach(coin.y, VAULT_SHIP_Y, 270 * dt);
      }
      if (Math.hypot(coin.x - P.x, coin.y - VAULT_SHIP_Y) < 26) {
        earned += coin.value;
        vault.coins.splice(i, 1);
      } else if (coin.y >= H - 25 && coin.vy > 0 && !coin.bounces) {
        coin.y = H - 25; coin.vy = -145; coin.vx *= 0.7; coin.bounces++;
      } else if (coin.y > H + 12) vault.coins.splice(i, 1);
    }
    if (earned) {
      vault.earned += earned; G.coins += earned;
      store('bg_coins', String(G.coins));
      A.play('coin', { x: P.x });
    }
    if (vault.collect <= 0) {
      G.vault = null;
      touch.dx = 0;
      setBanner(G.sec);
      cloudPush();
    }
  }

  // ---- çizgi roman kalemi: açılıştaki araçlar (src/intro.js · window.COMIC) + mürekkep konturlu şekiller
  const CINK = '#07090f';
  function inkDisc(x, y, r, fill, lw) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = lw || 3; ctx.strokeStyle = CINK; ctx.stroke(); }
  function inkPoly(pts, fill, lw) { ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.lineJoin = 'round'; ctx.lineWidth = lw || 3; ctx.strokeStyle = CINK; ctx.stroke(); }
  function comicCoin(x, y, r, squash) {
    ctx.beginPath(); ctx.ellipse(x + 1.5, y + 2, r * squash, r, 0, 0, 6.3); ctx.fillStyle = CINK; ctx.fill();
    ctx.beginPath(); ctx.ellipse(x, y, r * squash, r, 0, 0, 6.3); ctx.fillStyle = '#ffcf3d'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = CINK; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x - r * 0.28 * squash, y - r * 0.3, r * 0.34 * squash, r * 0.3, 0, 0, 6.3); ctx.fillStyle = '#fff6c4'; ctx.fill();
  }
  function comicFrame() {      // ekranı pano gibi çerçevele: krem pay + mürekkep çizgi
    ctx.lineJoin = 'miter';
    ctx.strokeStyle = '#f1eadb'; ctx.lineWidth = 8; ctx.strokeRect(4, 4, W - 8, H - 8);
    ctx.strokeStyle = CINK; ctx.lineWidth = 3; ctx.strokeRect(9.5, 9.5, W - 19, H - 19);
  }

  function drawGoldVault() {      // gerçekçi ışık ve metal; çizgi roman çerçevesi/yazıları yok, sade gösterge
    const vault = G.vault, cx = W / 2, open = vault.locks === 3, TAU = Math.PI * 2, R = VAULT_RADIUS;
    const lin = (x0, y0, x1, y1, stops) => { const g = ctx.createLinearGradient(x0, y0, x1, y1); for (let i = 0; i < stops.length; i += 2) g.addColorStop(stops[i], stops[i + 1]); return g; };
    const rad = (x, y, r0, r1, stops) => { const g = ctx.createRadialGradient(x, y, r0, x, y, r1); for (let i = 0; i < stops.length; i += 2) g.addColorStop(stops[i], stops[i + 1]); return g; };
    const warm = open ? 1 : 0.35 + vault.flash * 3;      // kasadan gelen sıcak ışığın gücü

    ctx.fillStyle = '#041935'; ctx.fillRect(0, 0, W, H);
    if (vaultGlacier.naturalWidth) ctx.drawImage(vaultGlacier, 0, 0, W, H);
    glow(cx, VAULT_Y, 205, '255,167,65', 0.49 * warm);
    // Kasa çevresindeki çatlaklar hasarla buzun içine doğru ilerler.
    const strain = Math.min(1, vault.damage / vault.thresholds[2]);
    ctx.save(); ctx.translate(cx, VAULT_Y);
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 13; i++) {
      const reach = clamp(strain * 1.5 - hash(i + 37) * 0.55, 0, 1);
      if (!reach) continue;
      ctx.save(); ctx.rotate(i * TAU / 13 + hash(i + 23) * 0.32);
      const length = (35 + hash(i + 87) * 62) * reach;
      const bend = (hash(i + 124) - 0.5) * length * 0.51;
      ctx.translate(R + 11, 0);
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.lineTo(length * 0.39, bend); ctx.lineTo(length * 0.6, bend * 0.44);
      ctx.lineTo(length, bend * 1.4);
      ctx.moveTo(length * 0.39, bend); ctx.lineTo(length * 0.53, bend * 2.3);
      ctx.strokeStyle = lin(0, 0, length, 0, [0, open ? '#ffbc52' : '#58dfff', 0.56, '#56ccff', 1, '#70ddff00']);
      ctx.globalAlpha = 0.13; ctx.lineWidth = 4; ctx.stroke();
      ctx.globalAlpha = 0.55 + warm * 0.43; ctx.lineWidth = 0.9; ctx.stroke();
      ctx.restore();
    }
    // Her kırılmada kasnaktan yayılan ince buz tozu
    for (const pop of vault.pops || []) {
      if (!pop.big) continue;
      const t = pop.t / pop.life;
      for (let i = 0; i < (open ? 90 : 38); i++) {
        const a = i * 2.4, d = R + 12 + (1 - (1 - t) ** 3) * (18 + hash(i + 84) * 81);
        const x = Math.cos(a) * d, y = Math.sin(a) * d + 54 * t * t;
        glow(x, y, 5 + 20 * t, '138,221,255', 0.49 * (1 - t) ** 2);
        ctx.fillStyle = 'rgba(216,250,255,' + (1 - t) + ')';
        ctx.fillRect(x, y, 1.6, 1.6);
      }
    }
    ctx.restore();
    ctx.save(); ctx.translate(cx, H - 100); ctx.scale(1, 0.24);
    glow(0, 0, 128, '255,186,79', 0.32 * warm); ctx.restore();

    // kasa kapısı
    ctx.save();
    ctx.translate(cx + Math.sin(vault.flash * 110) * vault.flash * 20, VAULT_Y);
    ctx.fillStyle = rad(6, 12, R * 0.9, R + 34, [0, 'rgba(0,0,0,0.75)', 1, 'rgba(0,0,0,0)']); ctx.fillRect(-R - 40, -R - 30, R * 2 + 80, R * 2 + 80);      // duvara düşen gölge
    ctx.beginPath(); ctx.arc(0, 0, R + 15, 0, TAU); ctx.fillStyle = lin(-R, -R, R, R, [0, '#aeb7c4', 0.35, '#5a6370', 0.7, '#23272f', 1, '#4a525e']); ctx.fill();      // çelik kasnak
    ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(2,5,10,0.95)'; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, R + 12.5, Math.PI * 1.05, Math.PI * 1.7); ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, R + 3.5, 0, TAU); ctx.fillStyle = '#0c0f15'; ctx.fill();      // kasnakla kapı arası oluk
    for (let i = 0; i < 12; i++) {      // cıvatalar
      const a = i * TAU / 12 + 0.26, bx = Math.cos(a) * (R + 9), by = Math.sin(a) * (R + 9);
      ctx.beginPath(); ctx.arc(bx + 0.8, by + 1.2, 3.4, 0, TAU); ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fill();
      ctx.beginPath(); ctx.arc(bx, by, 3, 0, TAU); ctx.fillStyle = rad(bx - 1, by - 1, 0, 3.4, [0, '#f2f5f9', 0.5, '#8c96a4', 1, '#2c323b']); ctx.fill();
    }
    if (open) {
      ctx.beginPath(); ctx.arc(0, 0, R + 1, 0, TAU); ctx.fillStyle = rad(0, 6, 4, R, [0, '#3a2408', 0.6, '#120a05', 1, '#020203']); ctx.fill();      // kasanın içi
      ctx.save(); ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.clip();
      ctx.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 9; k++) {      // içeriden vuran ışık huzmeleri
        const a = -Math.PI / 2 + (k - 4) * 0.3 + Math.sin(G.t * 0.7 + k) * 0.05;
        ctx.beginPath(); ctx.moveTo(0, 36); ctx.lineTo(Math.cos(a - 0.07) * 150, 36 + Math.sin(a - 0.07) * 150); ctx.lineTo(Math.cos(a + 0.07) * 150, 36 + Math.sin(a + 0.07) * 150); ctx.closePath();
        ctx.fillStyle = 'rgba(255,205,110,' + (0.1 + 0.05 * Math.sin(G.t * 2 + k * 1.7)).toFixed(3) + ')'; ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
      const pile = (n, y, r) => { for (let i = 0; i < n; i++) vaultCoin((i - (n - 1) / 2) * r * 1.35, y - ((n - 1) / 2 - Math.abs(i - (n - 1) / 2)) * r * 0.5, r, 0.88); };
      pile(9, 46, 9); pile(7, 30, 9); pile(5, 15, 9); pile(2, 2, 9);
      ctx.fillStyle = rad(0, 30, 0, 70, [0, 'rgba(255,225,150,0.35)', 1, 'rgba(255,225,150,0)']); ctx.fillRect(-R, -R, R * 2, R * 2);
      ctx.restore();
      ctx.beginPath(); ctx.arc(0, 0, R + 1, 0, TAU); ctx.lineWidth = 3; ctx.strokeStyle = lin(-R, -R, R, R, [0, '#d7b36a', 1, '#3b2a10']); ctx.stroke();
      const sw = VAULT_TREASURE_TIME - vault.collect;      // savrulan kapak
      ctx.save(); ctx.translate(88 + sw * 40, 6 + sw * sw * 32); ctx.rotate(0.5 + sw * 1.6); ctx.scale(0.42, 0.92);
      ctx.beginPath(); ctx.arc(0, 0, R - 2, 0, TAU); ctx.fillStyle = lin(-R, -R, R, R, [0, '#ffe9a0', 0.45, '#c98a22', 1, '#5c3a0c']); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(2,5,10,0.9)'; ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 13, 0, TAU); ctx.fillStyle = rad(-3, -3, 0, 14, [0, '#e8edf3', 1, '#3a4049']); ctx.fill();
      ctx.restore();
    } else {
      // altın kaplama kapı: fırçalanmış metal, torna izleri, gezen parlama
      ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fillStyle = lin(-R, -R, R, R, [0, '#fff3b8', 0.28, '#e9b13c', 0.55, '#a86f14', 0.8, '#d8a030', 1, '#7a4d0c']); ctx.fill();
      ctx.save(); ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.clip();
      for (let i = 0; i < 16; i++) {      // torna izleri
        ctx.beginPath(); ctx.arc(0, 0, 6 + i * 4, 0, TAU); ctx.lineWidth = 0.8;
        ctx.strokeStyle = i % 2 ? 'rgba(255,250,220,0.16)' : 'rgba(70,40,5,0.22)'; ctx.stroke();
      }
      ctx.rotate(-0.7);      // yavaşça gezen ışık bandı
      const sweep = ((G.t * 0.22) % 1.6 - 0.3) * R * 2 - R;
      ctx.fillStyle = lin(sweep - 26, 0, sweep + 26, 0, [0, 'rgba(255,255,255,0)', 0.5, 'rgba(255,255,255,0.5)', 1, 'rgba(255,255,255,0)']); ctx.fillRect(-R * 2, -R * 2, R * 4, R * 4);
      ctx.restore();
      ctx.fillStyle = rad(-R * 0.4, -R * 0.45, 0, R * 0.9, [0, 'rgba(255,255,240,0.5)', 1, 'rgba(255,255,240,0)']); ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
      ctx.fillStyle = rad(R * 0.3, R * 0.5, 0, R * 1.1, [0, 'rgba(40,20,0,0.45)', 1, 'rgba(40,20,0,0)']); ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(2,5,10,0.9)'; ctx.stroke();
      for (const [rr, col, lw] of [[R - 13, 'rgba(50,28,4,0.7)', 2.4], [R - 14.5, 'rgba(255,245,200,0.6)', 1]]) { ctx.beginPath(); ctx.arc(0, 0, rr, 0, TAU); ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.stroke(); }      // pah
      // çelik çark: her isabette biraz döner
      ctx.save(); ctx.translate(0, -14);
      ctx.fillStyle = rad(3, 5, 4, 40, [0, 'rgba(0,0,0,0.5)', 1, 'rgba(0,0,0,0)']); ctx.fillRect(-42, -38, 86, 86);
      ctx.rotate(vault.damage * 0.14); ctx.lineCap = 'round';
      for (const [col, lw, off] of [['rgba(2,5,10,0.95)', 8.5, 0], ['#77818f', 6, 0], ['#e6ebf1', 1.8, -1.6]]) {
        ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath();
        for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; ctx.moveTo(Math.cos(a) * 27 + off * 0.5, Math.sin(a) * 27 + off); ctx.lineTo(-Math.cos(a) * 27 + off * 0.5, -Math.sin(a) * 27 + off); }
        ctx.stroke();
      }
      ctx.lineCap = 'butt';
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, kx = Math.cos(a) * 27, ky = Math.sin(a) * 27; ctx.beginPath(); ctx.arc(kx, ky, 5, 0, TAU); ctx.fillStyle = rad(kx - 1.5, ky - 1.5, 0, 5.5, [0, '#ffffff', 0.4, '#aab3bf', 1, '#2a2f37']); ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(2,5,10,0.9)'; ctx.stroke(); }
      ctx.beginPath(); ctx.arc(0, 0, 11, 0, TAU); ctx.fillStyle = rad(-3, -3, 0, 12, [0, '#f4f7fa', 0.5, '#8a94a2', 1, '#1f242b']); ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(2,5,10,0.95)'; ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 4, 0, TAU); ctx.fillStyle = '#15181d'; ctx.fill();
      ctx.restore();
      // üç pirinç asma kilit
      for (let i = 0; i < vault.thresholds.length; i++) {
        const x = (i - 1) * 31, y = 35 - Math.abs(i - 1) * 7, broken = i < vault.locks;
        ctx.save(); ctx.translate(x, y); if (broken) ctx.rotate(i === 1 ? 0.3 : (i - 1) * 0.5);
        ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.roundRect(-9, -4, 22, 18, 3); ctx.fill();
        ctx.lineCap = 'round';
        for (const [col, lw] of [['rgba(2,5,10,0.95)', 6.5], [broken ? '#6d7580' : '#c3cbd6', 4], [broken ? '#9aa2ad' : '#ffffff', 1.2]]) {
          ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath();
          if (broken) ctx.arc(4, -8, 7, Math.PI * 0.9, Math.PI * 1.9); else ctx.arc(0, -7, 7, Math.PI, 0);
          ctx.stroke();
        }
        ctx.lineCap = 'butt';
        ctx.beginPath(); ctx.roundRect(-11, -7, 22, 18, 3.5);
        ctx.fillStyle = broken ? lin(-11, -7, 11, 11, [0, '#6a6f78', 1, '#2a2d33']) : lin(-11, -7, 11, 11, [0, '#ffe59a', 0.45, '#d29a2c', 1, '#7a5010']); ctx.fill();
        ctx.lineWidth = 1.3; ctx.strokeStyle = 'rgba(2,5,10,0.95)'; ctx.stroke();
        if (broken) { ctx.strokeStyle = '#0a0b0e'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-6, -7); ctx.lineTo(-1, 0); ctx.lineTo(-5, 4); ctx.lineTo(1, 11); ctx.stroke(); }
        else { ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(-9, -5, 18, 1.6); ctx.fillStyle = '#17120a'; ctx.beginPath(); ctx.arc(0, 1, 2.6, 0, TAU); ctx.fill(); ctx.fillRect(-1.1, 1, 2.2, 6); }
        ctx.restore();
      }
      if (vault.flash > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fillStyle = 'rgba(255,230,170,' + Math.min(0.55, vault.flash * 5) + ')'; ctx.fill(); ctx.restore(); }
    }
    ctx.restore();

    // atışlar: ışıldayan izli mermi
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (const shot of vault.shots) {
      ctx.strokeStyle = lin(shot.x, shot.y, shot.x, shot.y + 30, [0, 'rgba(255,240,190,0.95)', 1, 'rgba(255,150,60,0)']); ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(shot.x, shot.y); ctx.lineTo(shot.x, shot.y + 30); ctx.stroke();
      ctx.fillStyle = rad(shot.x, shot.y, 0, 9, [0, 'rgba(255,245,210,0.9)', 1, 'rgba(255,190,90,0)']); ctx.fillRect(shot.x - 9, shot.y - 9, 18, 18);
    }
    // isabet kıvılcımları
    if (vault.pops) for (const pop of vault.pops) {
      if (pop.big) continue;
      const k = pop.t / pop.life, n = 9;
      ctx.strokeStyle = 'rgba(255,220,150,' + (1 - k).toFixed(3) + ')'; ctx.lineWidth = 1.6; ctx.beginPath();
      for (let i = 0; i < n; i++) { const a = pop.rot * 9 + i * TAU / n + hash(i + pop.x) * 0.6, d0 = 4 + k * 26 * (0.5 + hash(i * 3 + pop.y)), d1 = d0 + 9 * (1 - k); ctx.moveTo(pop.x + Math.cos(a) * d0, pop.y + Math.sin(a) * d0 + k * k * 22); ctx.lineTo(pop.x + Math.cos(a) * d1, pop.y + Math.sin(a) * d1 + k * k * 22); }
      ctx.stroke();
      ctx.fillStyle = rad(pop.x, pop.y, 0, 22, [0, 'rgba(255,240,200,' + (0.8 * (1 - k)).toFixed(3) + ')', 1, 'rgba(255,170,70,0)']); ctx.fillRect(pop.x - 22, pop.y - 22, 44, 44);
    }
    ctx.restore(); ctx.lineCap = 'butt';
    for (const coin of vault.coins) vaultCoin(coin.x, coin.y, coin.value >= 10 ? 9 : 6, 0.3 + 0.7 * Math.abs(Math.cos(G.t * 10 + coin.spin)));
    // gemi: yumuşak gölge ve motor ışığı
    ctx.save(); ctx.translate(P.x, VAULT_SHIP_Y + 26); ctx.scale(1, 0.22);
    ctx.fillStyle = rad(0, 0, 0, 30, [0, 'rgba(0,0,0,0.6)', 1, 'rgba(0,0,0,0)']); ctx.fillRect(-30, -30, 60, 60); ctx.restore();
    ctx.save(); ctx.translate(P.x, VAULT_SHIP_Y); ctx.scale(1.45, 1.45);
    if (window.COS) {
      if (wingLevel()) { ctx.save(); ctx.translate(-19, 5); ctx.scale(0.48, 0.48); COS.drawSled(ctx, G.sled, 0, G.t); ctx.restore(); }
      COS.drawSled(ctx, G.sled, 0, G.t);
    } else inkPoly([0, -15, 10, 9, -10, 9], '#ed8d43', 2);
    ctx.restore();

    ctx.fillStyle = rad(cx, H * 0.45, H * 0.3, H * 0.75, [0, 'rgba(0,0,0,0)', 1, 'rgba(0,0,0,0.55)']); ctx.fillRect(0, 0, W, H);      // kenar karartması
    iconBtn({ x: W - 50, y: 22, w: 32, h: 32 }, () => {
      ctx.fillStyle = '#eef4ff'; ctx.fillRect(-5, -6, 3, 12); ctx.fillRect(2, -6, 3, 12);
    }, false);
    const firing = vault.time > 0, left = Math.ceil(firing ? vault.time : vault.collect);
    // sade gösterge: aralıklı başlık, ince süre çubuğu, altta kazanç
    const low = firing && vault.time < 5, frac = firing ? vault.time / VAULT_FIRE_TIME : vault.collect / (vault.locks === vault.thresholds.length ? VAULT_TREASURE_TIME : VAULT_COLLECT_TIME);
    ctx.fillStyle = lin(0, 0, 0, 96, [0, 'rgba(3,7,14,0.85)', 1, 'rgba(3,7,14,0)']); ctx.fillRect(0, 0, W, 96);
    try { ctx.letterSpacing = '5px'; } catch (e) { /* eski tarayıcı */ }
    text('ALTIN KASASI', cx + 2, 44, 20, '#ffe3a2', 'center', 700);
    try { ctx.letterSpacing = '1.5px'; } catch (e) { /* eski tarayıcı */ }
    text(left + ' SN · ' + (firing ? 'KİLİTLERİ KIR!' : 'ALTINLARI TOPLA!'), cx, 64, 11.5, low ? '#ff9c8a' : 'rgba(205,228,245,0.95)', 'center', 600);
    try { ctx.letterSpacing = '0px'; } catch (e) { /* eski tarayıcı */ }
    ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fillRect(cx - 70, 73, 140, 2);
    ctx.fillStyle = low ? '#ff7a66' : '#ffca63'; ctx.fillRect(cx - 70, 73, 140 * clamp(frac, 0, 1), 2);
    if (firing && vault.locks === 2) {
      const progress = clamp((vault.damage - vault.thresholds[1]) / (vault.thresholds[2] - vault.thresholds[1]), 0, 1);
      ctx.fillStyle = 'rgba(2,14,34,0.76)'; ctx.beginPath(); ctx.roundRect(cx - 57, 93, 114, 32, 9); ctx.fill();
      text('SON KİLİT', cx, 109, 11, '#ffe3a2', 'center', 700);
      ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fillRect(cx - 48, 116, 96, 3);
      ctx.fillStyle = '#ffca63'; ctx.fillRect(cx - 48, 116, 96 * progress, 3);
    }
    ctx.fillStyle = 'rgba(4,9,16,0.72)'; ctx.beginPath(); ctx.roundRect(cx - 62, H - 44, 124, 28, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(255,205,110,0.5)'; ctx.lineWidth = 1; ctx.stroke();
    text('+' + vault.earned + ' ALTIN', cx, H - 25, 15, '#ffda72', 'center', 700);
  }
  function vaultCoin(x, y, r, squash) {      // gölgeli, kenar kalınlığı olan altın
    const w = Math.max(0.6, r * squash);
    ctx.beginPath(); ctx.ellipse(x + 1, y + 1.6, w, r, 0, 0, 6.3); ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + (1 - squash) * 1.6, y, w, r, 0, 0, 6.3); ctx.fillStyle = '#8a5a0c'; ctx.fill();      // kenar
    const g = ctx.createRadialGradient(x - w * 0.35, y - r * 0.4, 0, x, y, r * 1.1);
    g.addColorStop(0, '#fff6c8'); g.addColorStop(0.35, '#ffd24a'); g.addColorStop(0.8, '#d9981a'); g.addColorStop(1, '#8f5f0c');
    ctx.beginPath(); ctx.ellipse(x, y, w, r, 0, 0, 6.3); ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 0.8; ctx.strokeStyle = 'rgba(60,35,2,0.85)'; ctx.stroke();
    if (w > r * 0.45) { ctx.beginPath(); ctx.ellipse(x, y, w * 0.68, r * 0.68, 0, 0, 6.3); ctx.strokeStyle = 'rgba(120,75,8,0.55)'; ctx.lineWidth = 0.9; ctx.stroke(); }
  }
  // ---- TÜNEL KOŞUSU: solucan deliğinden girilen 14 sn'lik mini bölüm (10. etaptan sonra her 10 etapta bir)
  // Kamera geminin arkasında; tünel ekrana akar. Gemi tünel duvarında dairesel döner (sağ/sol), halkalardan geçer.
  const TUN = { TIME: 14, END: 1.6, FAR: 14, CY: 236, OY: 150, R: 235, RING: 0.72, HALF: 0.27, TURN: 2.8 };
  const TUN_SHIP_R = TUN.R * TUN.RING;      // z=1'de geminin duvardan uzaklığı (px)
  const tunWrap = (a) => { a = (a + Math.PI) % (Math.PI * 2); if (a < 0) a += Math.PI * 2; return a - Math.PI; };

  // ---- kozmik sis: yumuşak bulut sprite'ları (bir kez üretilir), renk başına bir tane
  let cosmicFogArt = null;
  function cosmicFog() {
    if (cosmicFogArt) return cosmicFogArt;
    const cols = ['110,150,255', '160,115,245', '90,205,225', '230,200,255'];
    cosmicFogArt = cols.map((col, ci) => {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const x = c.getContext('2d');
      for (let i = 0; i < 16; i++) {      // üst üste binen yumuşak lekeler: düzensiz bulut
        const h1 = hash(i * 9.1 + ci * 31), h2 = hash(i * 4.7 + ci * 17), h3 = hash(i * 2.3 + ci * 5);
        const bx = 64 + (h1 - 0.5) * 60, by = 64 + (h2 - 0.5) * 44, r = 18 + h3 * 30;
        const g = x.createRadialGradient(bx, by, 0, bx, by, r);
        g.addColorStop(0, 'rgba(255,255,255,' + (0.18 + h3 * 0.2).toFixed(3) + ')'); g.addColorStop(1, 'rgba(255,255,255,0)');
        x.fillStyle = g; x.fillRect(0, 0, 128, 128);
      }
      x.globalCompositeOperation = 'source-in'; x.fillStyle = 'rgb(' + col + ')'; x.fillRect(0, 0, 128, 128);
      return c;
    });
    return cosmicFogArt;
  }

  // Ortak kozmik tünel: (vx,vy) kaçış noktası; derinlik ölçeği s'de halka merkezi vy + oy*s, yarıçap R*s.
  // Duvarlarda sis kümeleri yakına akar ve tünel çevresinde kayar; uzakta yıldızlar, kaçış noktasında sıcak çekirdek.
  function drawCosmicTunnel(vx, vy, oy, R, speed, x0, y0, w, h) {
    const TAU = Math.PI * 2, t = G.t, low = G.lowFx || G.set?.lowq;
    let g = ctx.createRadialGradient(vx, vy, 0, vx, vy, Math.max(w, h) * 0.9);
    g.addColorStop(0, '#1b2346'); g.addColorStop(0.18, '#0d1330'); g.addColorStop(0.55, '#060a1c'); g.addColorStop(1, '#020309');
    ctx.fillStyle = g; ctx.fillRect(x0, y0, w, h);
    // uzak yıldızlar: kaçış noktası çevresinde, hafif göz kırpma
    for (let i = 0; i < 70; i++) {
      const a = hash(i * 1.7) * TAU, r = 8 + hash(i * 5.3) ** 1.6 * 150, tw = 0.35 + 0.65 * Math.abs(Math.sin(t * (0.6 + hash(i) * 1.4) + i));
      ctx.fillStyle = 'rgba(225,235,255,' + (0.18 + 0.5 * tw * hash(i * 2.9)).toFixed(3) + ')';
      const sz = hash(i * 8.1) > 0.92 ? 1.6 : 0.9;
      ctx.fillRect(vx + Math.cos(a) * r - sz / 2, vy + Math.sin(a) * r * 0.9 - sz / 2, sz, sz);
    }
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    // kaçış noktası: sıcak beyaz çekirdek ve mor hale
    g = ctx.createRadialGradient(vx, vy, 0, vx, vy, 120);
    g.addColorStop(0, 'rgba(255,245,235,0.55)'); g.addColorStop(0.12, 'rgba(190,170,255,0.25)'); g.addColorStop(0.5, 'rgba(90,80,200,0.08)'); g.addColorStop(1, 'rgba(40,40,140,0)');
    ctx.fillStyle = g; ctx.fillRect(vx - 120, vy - 120, 240, 240);
    // sis duvarları: uzaktan yakına akar, çevrede kayar, yakına gelince söner (merkez açık kalır)
    const art = cosmicFog(), N = low ? 34 : 60;
    for (let i = 0; i < N; i++) {
      const u = (hash(i * 3.7) + t * speed * 0.075) % 1, z = 0.75 + (1 - u) * 13, s = 1 / z;
      const dir = i % 3 === 0 ? -0.7 : 1;
      const a = hash(i * 1.3) * TAU + t * 0.22 * dir + u * 0.9;
      const rr = R * (0.88 + 0.3 * hash(i * 5.1));
      const x = vx + Math.cos(a) * rr * s, y = vy + oy * s + Math.sin(a) * rr * 0.9 * s;
      const size = (120 + 110 * hash(i * 6.7)) * s;
      const al = 0.34 * Math.pow(Math.sin(u * Math.PI), 1.3);
      if (al < 0.01 || size < 2) continue;
      ctx.globalAlpha = al;
      ctx.save(); ctx.translate(x, y); ctx.rotate(a + t * 0.15 * dir);
      ctx.drawImage(art[i % art.length], -size, -size * 0.7, size * 2, size * 1.4);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    // kaburgalar: çok ince, uzakta sise karışan halkalar (yapıyı belli eder, göze batmaz)
    const step = 1.25, phase = (t * speed * 1.0) % step;
    for (let z = 14 - phase; z > 0.7; z -= step) {
      const s = 1 / z, fog = Math.max(0, 1 - z / 14), near = Math.min(1, (z - 0.7) / 0.9);
      ctx.strokeStyle = 'rgba(170,200,255,' + (0.02 + 0.12 * fog * fog * near).toFixed(3) + ')';
      ctx.lineWidth = 0.5 + 1.2 * s;
      ctx.beginPath(); ctx.ellipse(vx, vy + oy * s, R * s, R * 0.9 * s, 0, 0, TAU); ctx.stroke();
    }
    // hız tozu: duvara yakın, yakına gelince ince çizgiye uzar
    ctx.lineCap = 'round';
    for (let i = 0; i < (low ? 26 : 48); i++) {
      const u = (hash(i * 7.9) + t * speed * 0.11 * (0.8 + hash(i * 2.2) * 0.5)) % 1, z = 0.6 + (1 - u) * 13;
      const a = hash(i * 4.4) * TAU + t * 0.22, rr = R * (0.6 + 0.38 * hash(i * 9.9));
      const s0 = 1 / (z + 0.45), s1 = 1 / z;
      ctx.strokeStyle = 'rgba(215,230,255,' + (0.55 * u).toFixed(3) + ')'; ctx.lineWidth = 0.5 + s1 * 0.9;
      ctx.beginPath();
      ctx.moveTo(vx + Math.cos(a) * rr * s0, vy + oy * s0 + Math.sin(a) * rr * 0.9 * s0);
      ctx.lineTo(vx + Math.cos(a) * rr * s1, vy + oy * s1 + Math.sin(a) * rr * 0.9 * s1);
      ctx.stroke();
    }
    ctx.restore();
  }

  function startTunnel() {
    G.tunnel = { time: TUN.TIME, end: TUN.END, gates: [], spawn: 0.9, ga: Math.PI / 2, th: Math.PI / 2, n: 0, combo: 0, best: 0, passed: 0, total: 0,
      earned: 0, pops: [], flash: 0, speed: 6.2, bank: 0 };
    P.x = W / 2; mouse.mx = 0; touch.dx = 0;
    A.stopEngine(); A.setWind(0); A.setWeaponCharge(0);
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) { G.wormhole = WORMHOLE_DURATION; A.play('warp'); }
  }

  const tunPos = (a, s, r) => [W / 2 + Math.cos(a) * r * s, TUN.CY + TUN.OY * s + Math.sin(a) * r * 0.9 * s];

  function updateTunnel(dt) {
    const tn = G.tunnel;
    const axis = pad.ax || Number(!!keys.right) - Number(!!keys.left);
    let turn = 0;      // + = ekranda sağa (altta saat yönü tersi)
    if (touch.on && !cfg.auto) {
      const move = clamp(touch.dx * 1.15, -420 * dt, 420 * dt);
      turn = move / TUN_SHIP_R; touch.dx -= move / 1.15;
    } else if (mouse.active && !cfg.auto) {
      turn = mouse.mx / TUN_SHIP_R * 1.2 + axis * TUN.TURN * dt; mouse.mx = 0;
    } else if (cfg.auto) {
      const next = tn.gates.find((g) => !g.done);
      if (next) turn = clamp(-tunWrap(next.ga - tn.th) * 6, -TUN.TURN, TUN.TURN) * dt;
    } else turn = axis * TUN.TURN * dt;
    tn.th = tunWrap(tn.th - turn);
    tn.bank = approach(tn.bank, clamp(turn / Math.max(dt, 1e-3) / TUN.TURN, -1, 1), dt * 6);
    tn.flash = Math.max(0, tn.flash - dt * 3);
    for (let i = tn.pops.length - 1; i >= 0; i--) if ((tn.pops[i].t += dt) > 0.8) tn.pops.splice(i, 1);

    if (tn.time > 0) {
      tn.time = Math.max(0, tn.time - dt);
      tn.speed = 6.2 + 3 * (1 - tn.time / TUN.TIME);      // giderek hızlanır
      if ((tn.spawn -= dt) <= 0 && tn.time > 1.4) {
        tn.spawn = 0.72 - 0.18 * (1 - tn.time / TUN.TIME);
        tn.ga = tunWrap(tn.ga + rand(-1.0, 1.0));      // tünel çevresinde dolaşan sıra
        tn.n++; tn.total++;
        tn.gates.push({ z: TUN.FAR, ga: tn.ga, gold: tn.n % 6 === 0, done: false, ok: false });
      }
    }
    for (let i = tn.gates.length - 1; i >= 0; i--) {
      const g = tn.gates[i];
      g.z -= tn.speed * dt;
      if (!g.done && g.z <= 1) {
        g.done = true;
        const [px] = tunPos(g.ga, 1, TUN_SHIP_R);
        if (Math.abs(tunWrap(g.ga - tn.th)) < TUN.HALF) {
          g.ok = true; tn.passed++; tn.combo = Math.min(5, tn.combo + 1); tn.best = Math.max(tn.best, tn.combo);
          const val = (g.gold ? 15 : 5) * tn.combo;
          tn.earned += val; G.coins += val; store('bg_coins', String(G.coins));
          tn.pops.push({ s: '+' + val, ga: g.ga, gold: true, t: 0 });
          tn.flash = g.gold ? 1 : 0.55;
          A.play('ring', { x: px, pitch: Math.pow(1.122, tn.combo - 1) * (g.gold ? 1.5 : 1) }); if (g.gold) A.play('bigCoin', { x: px });
        } else {
          tn.combo = 0;
          tn.pops.push({ s: 'KAÇTI', ga: g.ga, gold: false, t: 0 }); A.play('miss', { x: px });
        }
      }
      if (g.z < 0.3) tn.gates.splice(i, 1);
    }
    if (tn.time <= 0 && !tn.gates.length) {
      tn.end -= dt;
      if (tn.end <= 0) {
        G.tunnel = null;
        P.x = W / 2; mouse.mx = 0; touch.dx = 0;
        setBanner(G.sec);
        cloudPush();
      }
    }
  }

  function drawTunnel() {
    const tn = G.tunnel, cx = W / 2;
    drawCosmicTunnel(cx, TUN.CY, TUN.OY, TUN.R, tn.speed, 0, 0, W, H);

    // halkalar (kapılar): tünel duvarına teğet, geminin yörüngesinde; uzaktan yakına
    ctx.save(); ctx.lineCap = 'round';
    const gates = tn.gates.slice().sort((a, b) => b.z - a.z);
    for (const gt of gates) {
      const s = 1 / gt.z, [x, y] = tunPos(gt.ga, s, TUN_SHIP_R);
      const hw = TUN.HALF * TUN_SHIP_R * s, hh = hw * 0.78;
      const a = clamp((TUN.FAR - gt.z) / 4, 0, 1) * (gt.done ? clamp(gt.z / 0.9, 0, 1) : 1);
      const col = gt.gold ? '255,214,130' : gt.done && !gt.ok ? '255,125,115' : '175,228,255';
      ctx.save(); ctx.translate(x, y); ctx.rotate(gt.ga - Math.PI / 2);
      ctx.globalCompositeOperation = 'lighter';
      const gl = ctx.createRadialGradient(0, 0, 0, 0, 0, hw * 1.5);
      gl.addColorStop(0, 'rgba(' + col + ',' + (0.07 * a).toFixed(3) + ')'); gl.addColorStop(1, 'rgba(' + col + ',0)');
      ctx.fillStyle = gl; ctx.fillRect(-hw * 1.5, -hw * 1.5, hw * 3, hw * 3);
      ctx.strokeStyle = 'rgba(' + col + ',' + (0.85 * a).toFixed(3) + ')'; ctx.lineWidth = Math.max(0.8, 2.2 * s);
      ctx.beginPath(); ctx.roundRect(-hw, -hh, hw * 2, hh * 2, 6 * s); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.45 * a).toFixed(3) + ')'; ctx.lineWidth = Math.max(0.5, 0.7 * s);
      ctx.beginPath(); ctx.roundRect(-hw + 3 * s, -hh + 3 * s, hw * 2 - 6 * s, hh * 2 - 6 * s, 4 * s); ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
      if (!gt.done && s > 0.12) { ctx.globalAlpha = a; vaultCoin(0, 0, (gt.gold ? 9 : 6.5) * s, 0.3 + 0.7 * Math.abs(Math.cos(G.t * 6 + gt.ga * 3))); ctx.globalAlpha = 1; }
      ctx.restore();
    }
    ctx.restore();

    // gemi: duvarda, burnu tünel merkezine dönük; dönüşte hafif yatış
    const [sx, sy0] = tunPos(tn.th, 1, TUN_SHIP_R), rot = tn.th - Math.PI / 2;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    let g = ctx.createRadialGradient(sx, sy0, 0, sx, sy0, 34);
    g.addColorStop(0, 'rgba(170,220,255,0.32)'); g.addColorStop(1, 'rgba(120,180,255,0)');
    ctx.fillStyle = g; ctx.fillRect(sx - 34, sy0 - 34, 68, 68);
    if (tn.flash > 0) {
      g = ctx.createRadialGradient(sx, sy0, 0, sx, sy0, 70);
      g.addColorStop(0, 'rgba(255,225,150,' + (0.3 * tn.flash).toFixed(3) + ')'); g.addColorStop(1, 'rgba(255,200,120,0)');
      ctx.fillStyle = g; ctx.fillRect(sx - 70, sy0 - 70, 140, 140);
    }
    ctx.restore();
    ctx.save(); ctx.translate(sx, sy0); ctx.rotate(rot); ctx.scale(1.3 * (1 - Math.abs(tn.bank) * 0.18), 1.3);
    if (window.COS) COS.drawSled(ctx, G.sled, 0, G.t);
    ctx.restore();

    for (const p of tn.pops) {
      const k = p.t / 0.8, [px, py] = tunPos(p.ga, 1, TUN_SHIP_R * (0.78 - k * 0.15));
      ctx.globalAlpha = 1 - k;
      text(p.s, px, py, p.gold ? 18 : 13, p.gold ? '#ffd95a' : 'rgba(255,150,140,0.9)', 'center', 800);
    }
    ctx.globalAlpha = 1;

    g = ctx.createRadialGradient(cx, H * 0.5, H * 0.3, cx, H * 0.5, H * 0.8);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.55)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);      // kenar karartması

    // sade arayüz
    text('TÜNEL KOŞUSU', cx, 46, 22, '#eef6ff', 'center', 700);
    text(tn.time > 0 ? Math.ceil(tn.time) + ' SN' : 'BİTTİ', cx, 68, 12, 'rgba(190,215,240,0.8)', 'center', 600);
    if (tn.combo > 1) text('×' + tn.combo, W - 62, 46, 20, '#ffd95a', 'right', 800);
    text('+' + tn.earned, cx, H - 22, 20, '#ffda72', 'center', 800);
    if (tn.time <= 0 && !tn.gates.length) {
      ctx.fillStyle = 'rgba(4,10,20,0.72)'; ctx.beginPath(); ctx.roundRect(cx - 120, 196, 240, 96, 14); ctx.fill();
      ctx.strokeStyle = 'rgba(170,225,255,0.35)'; ctx.lineWidth = 1; ctx.stroke();
      text(tn.passed + ' / ' + tn.total + ' HALKA', cx, 232, 20, '#ffffff', 'center', 700);
      text('+' + tn.earned + ' ALTIN', cx, 266, 18, '#ffd95a', 'center', 800);
    }
    iconBtn({ x: W - 50, y: 22, w: 32, h: 32 }, () => {
      ctx.fillStyle = '#eef4ff'; ctx.fillRect(-5, -6, 3, 12); ctx.fillRect(2, -6, 3, 12);
    }, false);
  }
  // ------------------------------------------------------------ çizim
  let px = 1;
  function resize() {
    // yan paneller görünüyorsa onların kapladığı yeri düş
    let used = 0;
    document.querySelectorAll('.side').forEach(function (el) { if (el.offsetParent !== null) used += el.offsetWidth + 40; });
    const vh = window.innerHeight, vw = window.innerWidth - used - (used ? 32 : 0);
    const ch = Math.max(200, Math.min(vh, vw * H / W)), cw = ch * W / H;
    canvas.style.width = cw + 'px'; canvas.style.height = ch + 'px';
    const dpr = Math.min(window.devicePixelRatio || 1, G && G.set && G.set.lowq ? 1.25 : 3);      // düşük grafik: daha az piksel
    px = cw * dpr / W;
    canvas.width = Math.round(W * px); canvas.height = Math.round(H * px);
  }
  window.addEventListener('resize', resize);

  function text(s, x, y, size, color, align, weight) {
    ctx.font = (weight || 700) + ' ' + (size * txtScale()) + 'px ' + FONT;      // YAZI BOYUTU: büyükte +%15
    ctx.textAlign = align || 'left';
    ctx.fillStyle = 'rgba(3,9,16,0.7)';
    ctx.fillText(s, x + 1, y + 1.5);
    ctx.fillStyle = cbHex(color);
    ctx.fillText(s, x, y);
  }
  let ROUND = 0;                 // > 0 iken poly() köşeleri bu kalınlıkta yuvarlatır
  const ES = 0.99, PS = 0.91;    // düşman ve kızak çizim ölçeği (çarpışma kutuları aynı kalır)
  function poly(pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.closePath();
    ctx.fill();
    if (ROUND) { ctx.lineJoin = 'round'; ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = ROUND; ctx.stroke(); }
  }
  function glow(x, y, r, color, a) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(' + color + ',' + a + ')');
    g.addColorStop(1, 'rgba(' + color + ',0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  function drawSubmergedStation() {
    if (G.sec !== 0 || MENU[G.mode]) return;
    const stationWY = 780;
    const distance = stationWY - P.wy;
    const y = PSY - distance * 0.68;
    const visibility = clamp((590 - distance) / 330, 0, 1);
    if (visibility <= 0 || y > H + 70) return;

    const bank = terrain(stationWY, T2);
    const x = bank.L + (bank.R - bank.L) * 0.42;
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = visibility * 0.46;
    glow(0, 0, 82, '27,79,102', 0.56);
    glow(-10, -9, 35, '103,186,198', 0.36);

    // İstasyon silueti akıntının ve kıyı buzunun altında kalır.
    ctx.rotate(-0.18);
    ctx.strokeStyle = 'rgba(9,29,42,0.58)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-30, 12); ctx.quadraticCurveTo(-52, 17, -69, 44);
    ctx.moveTo(29, 8); ctx.quadraticCurveTo(48, 9, 59, 27);
    ctx.stroke();

    ctx.fillStyle = 'rgba(10,33,49,0.78)';
    poly([-35, -15, -21, -25, 23, -25, 36, -14, 36, 16, 23, 27, -25, 27, -35, 17]);
    ctx.strokeStyle = 'rgba(119,176,193,0.37)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = 'rgba(96,168,188,0.32)';
    ctx.fillRect(-28, 10, 56, 3);
    ctx.fillStyle = 'rgba(151,216,223,0.63)';
    for (let wx = -24; wx <= 20; wx += 11) ctx.fillRect(wx, -11, 6, 8);

    const ice = ctx.createLinearGradient(-36, -28, 38, 29);
    ice.addColorStop(0, 'rgba(119,181,203,0.28)');
    ice.addColorStop(1, 'rgba(119,181,203,0)');
    ctx.fillStyle = ice;
    poly([-48, -19, -14, -30, 38, -16, 6, 40, -36, 23]);
    ctx.strokeStyle = 'rgba(169,216,228,0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-44, -13); ctx.lineTo(-20, -7); ctx.lineTo(-8, 9); ctx.lineTo(16, 16); ctx.lineTo(25, 34);
    ctx.moveTo(-8, 9); ctx.lineTo(7, -9); ctx.lineTo(28, -18);
    ctx.stroke();
    ctx.restore();
  }

  function drawBossShadow() {
    const boss = G.boss;
    if (!boss || boss.dead || boss.flee) return;
    const rise = clamp((G.fly - boss.onT) / 0.95, 0, 1);
    if (rise >= 1) return;
    const y = sy(boss.wy) + 22 * (1 - rise);
    ctx.fillStyle = 'rgba(3,16,27,' + (0.56 * (1 - rise)) + ')';
    ctx.beginPath();
    ctx.ellipse(boss.x - 42 * (1 - rise), y, 60 - 14 * rise, 23, -0.18, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sabit tohumlu, kesintisiz yüzey dokusu. Harita kayarken yalnızca yeni
  // kıyı şeritleri hesaplanır. Geçit sınırı oyunun kendi satırından gelir.
  const fjordGrid = Float32Array.from({length:65536}, (_,i) => hash(i)*2-1);
  function fjordNoise(x,y) {
    const i=Math.floor(x), j=Math.floor(y);
    let a=x-i,b=y-j;
    a*=a*(3-2*a); b*=b*(3-2*b);
    const k=(i&255)+((j&255)<<8), l=((i+1)&255)+((j&255)<<8), g=fjordGrid;
    return (g[k]*(1-a)+g[l]*a)*(1-b)+(g[(k+256)&65535]*(1-a)+g[(l+256)&65535]*a)*b;
  }

  function fjordWater(){
    const water=ctx.createLinearGradient(0,0,0,H);
    water.addColorStop(0,G.night?'#0b2544':'#004d70');
    water.addColorStop(0.62,G.night?'#071d38':'#003c60');
    water.addColorStop(1,G.night?'#061a33':'#003451');
    ctx.fillStyle=water;
    ctx.fillRect(-15,-15,W+30,H+30);
    // Akıntılar kıyıların arasındaki eğriyi izler.
    ctx.save();
    ctx.lineCap='round';
    for(let j=0;j<13;j++){
      const lane=(j+0.5)/13, phase=hash(j+12)*6.28;
      ctx.beginPath();
      for(let i=0;i<vr.n;i++){
        const y=vr.y[i], z=(vr.gA+i)*ROW+G.t*12;
        const x=vr.L[i]+(vr.R[i]-vr.L[i])*(lane+0.048*Math.sin(z/68+phase)+0.018*Math.sin(z/27+phase));
        if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
      }
      ctx.strokeStyle=j%2?'#12a3b810':'#00294818';
      ctx.lineWidth=5+hash(j)*10;ctx.stroke();
      ctx.strokeStyle='#31d6e61a';ctx.lineWidth=0.85;ctx.stroke();
      if(j%3===1){
        ctx.lineDashOffset=vr.gA*ROW+G.t*22+j*56;
        ctx.setLineDash([2,5,1,7,5,131,1,2,2,192]);
        ctx.strokeStyle='#a4edff78';ctx.lineWidth=1.4;ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    ctx.restore();
    if(G.night){
      for(const x of [65,W-65]){
        ctx.save();
        ctx.translate(x,H/2+Math.sin(G.t*0.23+x)*145);
        ctx.scale(0.36,1);
        glow(0,0,210,'43,184,179',0.11);
        ctx.restore();
      }
    }
  }

  const fjordTiles=new Map();
  const fjordBand=64;
  function fjordTile(row) {
    const key=row+':'+G.night+':'+G.daily;
    if(fjordTiles.has(key))return fjordTiles.get(key);
    const tile=document.createElement('canvas');
    const scale=1.5, w=tile.width=W*scale,h=tile.height=fjordBand*scale;
    const c=tile.getContext('2d'), im=c.createImageData(w,h), data=im.data;
    const edge={}, next={}, n=G.night;
    for(let j=0;j<h;j++){
      const y=row*ROW-(j+0.5)/scale, r=Math.floor(y/ROW), t=y/ROW-r;
      rowAt(r,edge);rowAt(r+1,next);
      const left=edge.L+(next.L-edge.L)*t,right=edge.R+(next.R-edge.R)*t;
      const a=edge.IR>edge.IL,b=next.IR>next.IL;
      const mid=a?(edge.IL+edge.IR)/2:(next.IL+next.IR)/2;
      const il=(a?edge.IL:mid)*(1-t)+(b?next.IL:mid)*t;
      const ir=(a?edge.IR:mid)*(1-t)+(b?next.IR:mid)*t;
      const tip=a===b?Infinity:(a?1-t:t)*ROW;
      for(let i=0;i<w;i++){
        const x=(i+0.5)/scale;
        const bank=Math.max(left-x,x-right);
        let d=bank;
        if(a||b)d=Math.max(d,Math.min(x-il,ir-x,tip));
        if(d < -26)continue;
        const k=4*(j*w+i);
        const broad=fjordNoise(x/34,y/48);
        const narrow=Math.max(0,Math.min(1,0.5+1.4*fjordNoise(x/98+19,y/67)));
        const width=1-0.61*narrow*narrow*(3-2*narrow);
        let red,green,blue,alpha=255;
        if(d<0){
          const surf=Math.max(0,1+d/((21+5*broad)*width));
          red=0;green=196;blue=208;
          alpha=surf*surf*150*(d>bank?Math.min(1,tip/6):1);
        }else{
          const depth=(19+6*broad+3*fjordNoise(x/18,y/25))*width;
          const crest=d-depth;
          if(crest<0){
            const u=d/depth;
            const cut=fjordNoise((y+d*0.32)/16,x/42);
            const plane=Math.floor(3*cut+0.65*u)*10;
            const light=plane+16*broad+24*Math.exp(crest*0.32);
            const foam=width*Math.exp(-d*1.3)*78;
            red=7+62*u+light+foam*0.35;
            green=105+61*u+light+foam;
            blue=143+74*u+light+foam;
          }else{
            const swell=fjordNoise(x/19,y/17);
            const shadow=22*Math.exp(-crest/6)+16*broad+8*swell;
            const lip=29*Math.exp(-crest*0.85);
            red=215-shadow+lip;green=232-shadow*0.68+lip;blue=249-shadow*0.31+lip;
          }
        }
        data[k]=n?red*0.34:red; data[k+1]=n?green*0.57:green;
        data[k+2]=n?blue*0.79:blue; data[k+3]=alpha;
      }
    }
    c.putImageData(im,0,0);
    fjordTiles.set(key,tile);
    if(fjordTiles.size>20)fjordTiles.delete(fjordTiles.keys().next().value);
    return tile;
  }

  function fjordBanks(){
    const transform=ctx.getTransform();
    const snap=y=>(Math.round(y*transform.d+transform.f)-transform.f)/transform.d;
    const top=Math.ceil((P.wy+PSY+14)/fjordBand)*fjordBand;
    for(let y=top;sy(y)<H+14;y-=fjordBand){
      const yy=snap(sy(y));
      ctx.drawImage(fjordTile(y/ROW),0,yy,W,snap(sy(y)+fjordBand)-yy);
    }
  }

  function snowFir(x,y,size,seed,side){
    ctx.save();ctx.translate(x,y);ctx.scale(size,size);
    const fallen=hash(seed+56)<0.22;
    const tilt=fallen ? -side*(1.22+hash(seed+7)*0.58) : (hash(seed+18)-0.5)*0.58;
    if(fallen){
      ctx.fillStyle='#24476848';ctx.beginPath();ctx.ellipse(-side*13,2,16,4,tilt+Math.PI/2,0,7);ctx.fill();
      ctx.rotate(tilt);ctx.scale(0.73,1);
      ctx.fillStyle='#513d33';ctx.fillRect(-2,-16,4,19);
      ctx.fillStyle='#ce9662';ctx.fillRect(-1.6,1,3.2,2);
      ctx.translate(0,-9);ctx.scale(1,0.73);
    }else{
      ctx.fillStyle='#193b6838';ctx.beginPath();ctx.ellipse(5,1,13,3,0.24,0,7);ctx.fill();
      ctx.rotate(tilt);ctx.scale(0.76+hash(seed+8)*0.43,1);
      ctx.fillStyle='#384452';ctx.fillRect(-1.4,-7,2.8,9);
    }
    for(let j=0;j<4;j++){
      const w=10+hash(seed+j)*2-j*2,b=-2-j*5.7;
      for(let k=0;k<3;k++){
        ctx.save();
        ctx.translate(0,b-k*1.95);ctx.scale(w*(1-k*0.09),1);
        ctx.fillStyle=G.night?['#0f3049','#366589','#86c7e8'][k]:['#104455','#699abf','#effaff'][k];
        ctx.beginPath();ctx.moveTo(0,-13);
        ctx.quadraticCurveTo(0.36,-6,0.96,-2);
        ctx.quadraticCurveTo(1.24,2,0.43,-0.35);
        ctx.quadraticCurveTo(0.06,4,-0.36,-0.4);
        ctx.quadraticCurveTo(-1.26,2,-0.95,-2);
        ctx.quadraticCurveTo(-0.3,-8,0,-13);ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle='#09355335';poly([0,b-15,w,b-3,2,b-4,0,b]);
    }
    ctx.restore();
  }

  function fjordTrees(){
    for(let i=vr.n-1;i>=0;i--){
      const row=vr.gA+i, zone=Math.floor(row/13);
      for(const side of [-1,1]){
        const seed=zone*41+side*19.7;
        if(row!==zone*13+Math.floor(hash(seed)*8)||hash(seed+13)<0.31)continue;
        const bank=(side>0?vr.L:vr.R)[i];
        const count=2+Math.floor(hash(seed+3)*3);
        for(let j=0;j<count;j++){
          const id=seed+j*101;
          const x=bank-side*(32+hash(id+6)*7+(j%3)*13);
          if(x<0||x>W)continue;
          snowFir(x,vr.y[i]+j*6-10,0.64+hash(id+14)*0.46,id,side);
        }
      }
    }
  }
  function fjordSnow(){
    ctx.save();ctx.fillStyle='#deefff52';
    for(let i=0;i<14;i++){
      const f=hash(i+19);
      ctx.fillRect((hash(i)*W+Math.sin(G.t+i)*4+G.t*5)%W,(f*H+P.wy*0.62+G.t*17)%H,1,0.6+f);
    }
    ctx.restore();
  }

  function drawWater() {
    fjordWater();
    drawSubmergedStation();
    drawBossShadow();

    // hızlı akıntı: ileri akan oklar
    const sA = LV.sectionAtRow(Math.max(0, Math.floor((P.wy - (H - PSY)) / ROW))), sB = LV.sectionAtRow(Math.max(0, Math.ceil((P.wy + PSY) / ROW)));
    for (let k = sA; k <= sB; k++) {
      const rp = sec(k).rapids;
      for (let i = 0; i < rp.length; i++) {
        if (rp[i].y1 < P.wy - (H - PSY) || rp[i].y0 > P.wy + PSY) continue;
        ctx.strokeStyle = 'rgba(235,250,255,0.34)'; ctx.lineWidth = 2;
        ctx.beginPath();
        const off = (G.t * 140) % 44;
        for (let wy = rp[i].y0 + off; wy < rp[i].y1; wy += 44) {
          const y = sy(wy);
          if (y < -10 || y > H + 10) continue;
          const t = terrain(wy, T2);
          for (let x = t.L + 22; x < t.R - 14; x += 34) {
            if (t.IR > t.IL && x > t.IL - 12 && x < t.IR + 12) continue;
            ctx.moveTo(x - 7, y + 6); ctx.lineTo(x, y - 3); ctx.lineTo(x + 7, y + 6);
          }
        }
        ctx.stroke();
      }
    }
  }

  const vr = { n: 0, y: [], L: [], R: [], IL: [], IR: [], gA: 0, gB: 0 };
  function collectRows() {
    const gA = Math.floor((P.wy - (H - PSY)) / ROW) - 7, gB = Math.ceil((P.wy + PSY) / ROW) + 3;
    let n = 0;
    for (let g = gA; g <= gB; g++, n++) {
      rowAt(g, T0);
      vr.y[n] = sy(g * ROW); vr.L[n] = T0.L; vr.R[n] = T0.R; vr.IL[n] = T0.IL; vr.IR[n] = T0.IR;
    }
    vr.n = n; vr.gA = gA; vr.gB = gB;
  }
  function sidePath(arr, off, wall, close) {
    ctx.beginPath();
    if (close) ctx.moveTo(wall, vr.y[0]);
    for (let i = 0; i < vr.n; i++) {
      if (i === 0 && !close) ctx.moveTo(arr[i] + off, vr.y[i]); else ctx.lineTo(arr[i] + off, vr.y[i]);
    }
    if (close) { ctx.lineTo(wall, vr.y[vr.n - 1]); ctx.closePath(); }
  }
  function islandPath(a, b, shrink) {
    const ma = (vr.IL[a] + vr.IR[a]) / 2, mb = (vr.IL[b] + vr.IR[b]) / 2;
    ctx.beginPath();
    ctx.moveTo(ma, vr.y[a] + ROW * 0.8 - shrink);
    for (let i = a; i <= b; i++) ctx.lineTo(Math.min(vr.IL[i] + shrink, (vr.IL[i] + vr.IR[i]) / 2), vr.y[i]);
    ctx.lineTo(mb, vr.y[b] - ROW * 0.8 + shrink);
    for (let i = b; i >= a; i--) ctx.lineTo(Math.max(vr.IR[i] - shrink, (vr.IL[i] + vr.IR[i]) / 2), vr.y[i]);
    ctx.closePath();
  }

  function drawBanks() {
    ctx.lineJoin = 'round';
    fjordBanks();
  }
  const harborAtlas = new Image();
  harborAtlas.src = 'harbor.webp';
  let harborWaiting = false, patrol;
  function harborStart() {
    const whirl = ents.find(e => e.type === 'whirl');
    if (!whirl) return;
    P.wy = G.checkpoint = whirl.wy - 163;
    G.banner.t = 10;
    const at = y => P.wy + PSY - y;
    const coast = y => terrain(at(y), {});
    const sample = (type,y,x) => {
      const [hw,hh] = SIZE[type];
      const e = {type,x,wy:at(y),hw,hh,hp:type==='turret'?2:1,vol:1,hard:1,rate:2.3,cd:1.8,ang:0,ph:0,flash:0,vx:0,sub:0};
      ents.push(e);
      return e;
    };
    for(let i=ents.length-1;i>=0;i--) if(ents[i]!==whirl && sy(ents[i].wy)>-40) ents.splice(i,1);
    for(let i=coinsL.length-1;i>=0;i--) if(sy(coinsL[i].wy)>-25) coinsL.splice(i,1);
    const s=sec(3);
    s.vents=s.vents.filter(v=>sy(v.y)<-40);
    s.vents.push({x:coast(225).R-39,y:at(225),hw:18,hl:34});
    const lane=coast(106);
    patrol=sample('boat',106,(lane.L+lane.R)/2);
    Object.assign(patrol,{vx:38,minX:lane.L+30,maxX:lane.R-30});
    sample('turret',192,coast(192).L+4);
    sample('mine',410,coast(410).R-35);
    sample('mine',145,lane.R-35);
    for (let i=-1;i<=1;i++) coinsL.push({x:whirl.x-81+Math.abs(i)*5,wy:whirl.wy+i*24,v:1,ph:i+2});
    harborWaiting=true;
    function release(){
      harborWaiting=false;
      window.removeEventListener('pointerdown',release,true);
      window.removeEventListener('keydown',release,true);
    }
    window.addEventListener('pointerdown',release,true);
    window.addEventListener('keydown',release,true);
  }
  function harborIdle(dt){
    patrol.x+=patrol.vx*dt;
    if(patrol.x>patrol.maxX || patrol.x<patrol.minX) patrol.vx*=-1;
  }
  function harborHint(){
    ctx.save();
    ctx.fillStyle='rgba(1,17,32,.87)';
    ctx.beginPath();ctx.roundRect(100,441,160,29,14);ctx.fill();
    ctx.strokeStyle='#74d5ec99';ctx.lineWidth=1;ctx.stroke();
    text('V6  ·  UÇMAK İÇİN DOKUN',180,460,13,'#e3f9ff','center',700);
    ctx.restore();
  }
  function harborReflection(x,y,w,h,rgb){
    ctx.save();ctx.globalCompositeOperation='lighter';
    for(let j=0;j<10;j++){
      const f=j/10;
      ctx.fillStyle='rgba('+rgb+','+((1-f)*(.14+.4*G.night))+')';
      const l=w*(.2+.8*hash(j+8));
      ctx.fillRect(x-l/2+Math.sin(j*5+G.t*4)*w*.25,y+f*h,l,.8);
    }
    ctx.restore();
  }
  function drawDock(v){
    const x=v.x,y=sy(v.y)+Math.sin(G.t*2+v.x)*.8;
    ctx.save();ctx.translate(x,y);
    glow(0,3,41,'0,12,24',.84);
    for(const a of [-17,17])harborReflection(a,14,10,25,'255,164,37');
    ctx.drawImage(harborAtlas,327,374,284,225,-29,-24,58,46);
    for(const [a,b] of [[-17,-17],[23,-5],[9,-10]]){
      glow(a,b,10,'255,157,35',.14+.55*G.night);
    }
    for(let j=0;j<6;j++){
      const f=(G.t*.54+j/6)%1;
      glow(5+f*12+Math.sin(f*8)*1.5,-22-f*24,3+f*7,'201,231,251',.45*(1-f));
    }
    ctx.restore();
  }
  function drawHarbor(e,x,y){
    if(!harborAtlas.naturalWidth || !['mine','boat','turret'].includes(e.type))return false;
    const t=G.t, night=G.night;
    ctx.save();ctx.translate(x,y);
    if(e.type==='boat'){
      ctx.scale(e.vx<0?-1:1,1);
      ctx.translate(0,Math.sin(t*3+e.ph)*.75);
      for(const side of [-1,1]){
        for(let j=0;j<26;j++){
          const f=(j/26+t*.83)%1;
          const u=12-f*54,v=side*(4+f*6+hash(j)*3);
          ctx.fillStyle='rgba(165,231,255,'+(.65*(1-f))+')';
          ctx.fillRect(u,v,1+hash(j+42)*4,1);
        }
      }
      harborReflection(4,7,8,13,'255,178,77');
      ctx.drawImage(harborAtlas,20,67,297,161,-21,-16,42,23);
      glow(3,-2,8,'255,171,32',.22+.46*night);
    }else if(e.type==='mine'){
      const pulse=.5+.5*Math.sin(t*5+e.ph);
      ctx.translate(0,Math.sin(t*2+e.ph)*1.1);
      ctx.strokeStyle='#81dfff66';ctx.lineWidth=.75;ctx.beginPath();ctx.ellipse(0,5,13+pulse,4,0,0,7);ctx.stroke();
      harborReflection(0,8,6,10,'225,33,15');
      ctx.drawImage(harborAtlas,368,90,199,159,-12,-10,24,19);
      glow(0,-5,6+5*pulse,'255,33,9',(.3+.68*pulse)*(.6+.4*night));
    }else{
      const dir=x<W/2?1:-1;
      ctx.scale(dir,1);
      ctx.drawImage(harborAtlas,67,323,185,280,-18,-40,36,54);
      ctx.translate(9,-24);
      ctx.rotate(e.aiming?Math.atan2(-Math.sin(e.ang),dir*Math.cos(e.ang)):.35+.5*Math.sin(t*1.3));
      const beam=ctx.createLinearGradient(0,0,99,0);
      beam.addColorStop(0,e.aimLocked?'#ff785bbf':'#ffdf95bb');beam.addColorStop(1,'#ffdfa000');
      ctx.globalAlpha=.23+.77*night;
      ctx.fillStyle=beam;ctx.beginPath();ctx.moveTo(0,-1);ctx.lineTo(99,-18);ctx.lineTo(99,18);ctx.lineTo(0,1);ctx.fill();
      glow(0,0,12,'255,196,66',.94);
      if(e.muzzleT>0)glow(0,0,18,'255,120,35',.92);
    }
    ctx.restore();
    if(e.flash>0)glow(x,y,21,'255,205,126',.72);
    return true;
  }

  function drawVents() {
    const yLo = P.wy - (H - PSY) - 50, yHi = P.wy + PSY + 50;
    const kA = LV.sectionAtRow(Math.max(0, vr.gA)), kB = LV.sectionAtRow(Math.max(0, vr.gB));
    for (let k = kA; k <= kB; k++) {
      const vs = sec(k).vents;
      for (let i = 0; i < vs.length; i++) {
        const v = vs[i];
        if (v.y < yLo || v.y > yHi) continue;
        if (harborAtlas.naturalWidth) { drawDock(v); continue; }
        // yakıt istasyonu: iniş pisti gibi koyu zemin, kenarlarda önden geriye sırayla yanan ledler
        const x = v.x, y = sy(v.y), hw = v.hw, hl = v.hl, pulse = 0.5 + 0.5 * Math.sin(G.t * 2.4 + v.y);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.translate(x, y); ctx.scale(1, 2.1); glow(0, 0, hw + 14, '255,180,90', 0.16 + 0.08 * pulse);
        ctx.restore();
        const pg = ctx.createLinearGradient(x - hw, 0, x + hw, 0);
        pg.addColorStop(0, 'rgba(247,206,160,0.85)'); pg.addColorStop(0.5, 'rgba(255,228,196,0.88)'); pg.addColorStop(1, 'rgba(247,206,160,0.85)');      // pastel şeftali
        ctx.fillStyle = pg; ctx.beginPath(); ctx.roundRect(x - hw, y - hl, hw * 2, hl * 2, 6); ctx.fill();
        ctx.strokeStyle = 'rgba(196,130,70,0.75)'; ctx.lineWidth = 1; ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.roundRect(x - hw + 3, y - hl + 3, hw * 2 - 6, hl * 2 - 6, 4); ctx.stroke();
        ctx.strokeStyle = 'rgba(200,140,80,0.6)'; ctx.lineWidth = 1.4; ctx.setLineDash([6, 7]); ctx.lineDashOffset = 0;      // orta çizgi
        ctx.beginPath(); ctx.moveTo(x, y - hl + 12); ctx.lineTo(x, y - 11); ctx.moveTo(x, y + 9); ctx.lineTo(x, y + hl - 12); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(255,255,255,0.85)';      // eşik çizgileri
        for (let q = -2; q <= 2; q++) if (q) { ctx.fillRect(x + q * (hw / 3.2) - 1, y - hl + 4, 2, 5); ctx.fillRect(x + q * (hw / 3.2) - 1, y + hl - 9, 2, 5); }
        const n = Math.max(5, Math.round(hl / 9)), step = (hl * 2 - 10) / (n - 1), head = (G.t * 9 + hash(v.y) * n) % (n + 3);
        for (let i = 0; i < n; i++) {
          const ly = y - hl + 5 + i * step, d = head - i, k = d >= 0 && d < 3 ? 1 - d / 3 : 0;      // önden geriye kayan ışık dalgası
          for (let sd = -1; sd <= 1; sd += 2) {
            const lx = x + sd * (hw - 2.5);
            ctx.fillStyle = k > 0 ? 'rgba(255,' + Math.round(200 + 40 * k) + ',' + Math.round(120 + 100 * k) + ',1)' : 'rgba(190,140,95,0.75)';
            ctx.beginPath(); ctx.arc(lx, ly, 1.3 + 0.5 * k, 0, 6.3); ctx.fill();
            if (k > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(lx, ly, 5, '255,200,120', 0.43 * k); ctx.restore(); }
          }
        }
        ctx.strokeStyle = 'rgba(214,120,50,' + (0.6 + 0.3 * pulse) + ')'; ctx.lineWidth = 1.3;      // ortada ince yakıt simgesi
        ctx.beginPath(); ctx.moveTo(x, y - 7); ctx.bezierCurveTo(x + 5.5, y - 1, x + 5, y + 5, x, y + 5); ctx.bezierCurveTo(x - 5, y + 5, x - 5.5, y - 1, x, y - 7); ctx.stroke();
      }
    }
  }

  function drawGates() {
    const kA = LV.sectionAtRow(Math.max(0, vr.gA)), kB = LV.sectionAtRow(Math.max(0, vr.gB));
    for (let k = kA; k <= kB; k++) {
      const s = sec(k), y = sy(s.gateY);
      if (y < -30 || y > H + 30) continue;
      const passed = !MENU[G.mode] && k < G.sec;
      const rgb = passed ? '125,255,176' : '255,214,130';
      const xl = W / 2 - GATE - 3, xr = W / 2 + GATE + 3, pulse = 0.55 + 0.45 * Math.sin(G.t * 5);
      // ışık hattı
      ctx.strokeStyle = 'rgba(' + rgb + ',' + (0.35 + 0.3 * pulse) + ')';
      ctx.lineWidth = 2; ctx.setLineDash([7, 6]); ctx.lineDashOffset = -G.t * 22;
      ctx.beginPath(); ctx.moveTo(xl + 5, y); ctx.lineTo(xr - 5, y); ctx.stroke();
      ctx.setLineDash([]);
      for (let q = 0; q < 2; q++) {
        const x = q ? xr : xl;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        glow(x, y - 9, 30, rgb, 0.4 + 0.25 * pulse);
        ctx.restore();
        ctx.fillStyle = 'rgba(20,40,60,0.2)';
        ctx.beginPath(); ctx.ellipse(x + 3, y + 2, 7, 3, 0, 0, 6.3); ctx.fill();
        ctx.fillStyle = '#2a3646'; ctx.fillRect(x - 3, y - 12, 6, 14);
        ctx.fillStyle = '#e9eef6'; ctx.fillRect(x - 3, y - 6, 6, 3);
        ctx.fillStyle = 'rgb(' + rgb + ')'; ctx.fillRect(x - 3.5, y - 17, 7, 6);
        ctx.fillStyle = '#2a3646'; poly([x - 5, y - 17, x, y - 22, x + 5, y - 17]);
      }
      text('ETAP ' + (k + 2), xr + 12, y + 3, 11, 'rgba(' + rgb + ',0.95)', 'left', 700);
    }
  }

  function drawWhirlpools() {
    for (const e of ents) {
      if (e.type !== 'whirl' || e.dead) continue;
      const y = sy(e.wy);
      if (y > -150 && y < H + 150) drawEnt(e, e.x, y);
    }
  }
  function drawEnts() {
    for (let i = 0; i < ents.length; i++) {
      const e = ents[i], y = sy(e.wy);
      const cull = e.type === 'whirl' ? 130 : 30;      // büyük girdap ekran kenarında birden belirmesin
      if (y < -cull || y > H + cull || e.dead) continue;
      if (G.mode === 'playing' && y > 40 && e.type !== 'whirl' && e.type !== 'beam' && tipSeen.move) tutHint('enemy');
      if (G.mode === 'playing') codexSee(e.type === 'boss' ? 'boss' + (e.kind || 0) : e.type === 'mini' ? 'mini' + (e.mk || 0) : e.type);
      if (e.type !== 'whirl') drawEnt(e, e.x, y);
    }
  }
  function drawEnt(e, x, y) {
    if (drawHarbor(e,x,y)) return;
    {
      const fl = e.flash > 0;
      const big = e.type === 'mine' || e.type === 'boat' || e.type === 'skim' || e.type === 'hunter' || e.type === 'turret' || !!NEWHP[e.type];
      if (big) { const sc = e.type === 'mine' ? ES * 1.15 : ES; ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc); ctx.translate(-x, -y); }      // mayınlar %15 büyük
      if (window.FOES && FOES.drawClassic && FOES.drawClassic(ctx, e, x, y, G.t, G.night)) { if (big) ctx.restore(); return; }      // yeni klasik düşman çizimleri
      if (e.type === 'beam') {
        const flick = Math.floor(G.t * 16) % 2 === 0;
        if (e.on) {
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = 'rgba(255,60,110,0.3)'; ctx.lineWidth = 9;
          ctx.beginPath(); ctx.moveTo(e.minX, y); ctx.lineTo(e.maxX, y); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,170,190,0.95)'; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.moveTo(e.minX, y + (flick ? 0.6 : -0.6)); ctx.lineTo(e.maxX, y + (flick ? -0.6 : 0.6)); ctx.stroke();
          ctx.restore();
        } else {
          ctx.strokeStyle = e.warn ? (flick ? 'rgba(255,120,150,0.8)' : 'rgba(255,120,150,0.25)') : 'rgba(255,150,170,0.22)';
          ctx.lineWidth = 1.2; ctx.setLineDash([3, 7]);
          ctx.beginPath(); ctx.moveTo(e.minX, y); ctx.lineTo(e.maxX, y); ctx.stroke();
          ctx.setLineDash([]);
        }
        for (let q = 0; q < 2; q++) {
          const px0 = q ? e.maxX : e.minX;
          ctx.fillStyle = '#2a3140'; ctx.fillRect(px0 - 4, y - 7, 8, 14);
          ctx.fillStyle = e.on ? '#ff5a7d' : e.warn && flick ? '#ffb0c0' : '#6b4a58';
          ctx.fillRect(px0 - 2, y - 3, 4, 6);
        }
      } else if (e.type === 'boss') {
        drawBossKind(e, x, y);
      } else if (e.type === 'ice') {
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(x - 8, y - 4, 18, 13);
        ctx.fillStyle = fl ? '#ffffff' : (e.hp > 1 ? '#8fcdf5' : '#bfe6ff');
        ctx.beginPath(); ctx.roundRect(x - 9, y - 7, 18, 14, 3); ctx.fill();
        ctx.fillStyle = '#f2fbff';
        poly([x - 8, y - 6, x + 3, y - 6, x - 3, y + 1, x - 8, y + 2]);
        ctx.strokeStyle = 'rgba(70,140,190,0.8)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(x + 2, y - 7); ctx.lineTo(x - 1, y - 1); ctx.lineTo(x + 4, y + 2); ctx.lineTo(x + 2, y + 7); ctx.stroke();
      } else if (e.type === 'mini') {
        if (window.FOES && FOES.drawMini) FOES.drawMini(ctx, e, x, y, G.t);
        if (e.on && e.maxHp) {      // küçük can çubuğu
          const f = clamp(e.hp / e.maxHp, 0, 1);
          ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(x - 26, y - 30, 52, 5);
          ctx.fillStyle = f > 0.5 ? '#7dffb0' : f > 0.25 ? '#ffd95a' : '#ff6a5a'; ctx.fillRect(x - 25, y - 29, 50 * f, 3);
        }
      } else if (NEWHP[e.type]) {
        if (window.FOES) FOES.drawEnemy(ctx, e, x, y, G.t);
      }
      if (big) ctx.restore();
    }
  }

  function drawBossKind(e, x, y) {
    if (!window.FOES || !e.on) return;
    const rise = clamp((G.fly - e.onT - 0.22) / 0.43, 0, 1);
    if (!rise) return;
    ctx.save();
    ctx.globalAlpha *= rise;
    FOES.drawBoss(ctx, e, x, y, G.t);
    ctx.restore();
    if (e.armorOpen > 0 && !e.flee) text('ZIRH AÇIK', x, y + 48, 11, '#ffe4a9', 'center', 700);
  }
  function coinIcon(x, y, r, squash) {
    ctx.fillStyle = '#b97a12';
    ctx.beginPath(); ctx.ellipse(x, y + 1, r * squash, r, 0, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#ffcf3d';
    ctx.beginPath(); ctx.ellipse(x, y, r * squash, r, 0, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath(); ctx.ellipse(x - r * 0.25 * squash, y - r * 0.25, r * 0.42 * squash, r * 0.42, 0, 0, 6.3); ctx.fill();
  }
  function drawCoins() {
    for (let i = 0; i < coinsL.length; i++) {
      const c = coinsL[i], y = sy(c.wy);
      if (y < -20 || y > H + 20) continue;
      if (c.pw) {
        if (window.PICK && PICK.has(c.k)) PICK.draw(ctx, c.k, c.x, y, 1, G.fly - c.droppedAt);
        continue;
      }
      const big = c.v > 1, r = big ? 7.1 : 4.5, squash = 0.35 + 0.65 * Math.abs(Math.cos(G.t * 3.2 + c.ph));
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(c.x, y, big ? 15 : 9, '255,205,70', big ? 0.5 : 0.3);
      ctx.restore();
      coinIcon(c.x, y, r, squash);
    }
  }
  function drawFog() {
    if (G.fog < 0.02) return;
    const g = ctx.createLinearGradient(0, 0, 0, H * 0.62);
    g.addColorStop(0, 'rgba(168,188,206,' + (0.97 * G.fog) + ')');
    g.addColorStop(0.55, 'rgba(168,188,206,' + (0.8 * G.fog) + ')');
    g.addColorStop(1, 'rgba(168,188,206,0)');
    ctx.fillStyle = g; ctx.fillRect(-12, -12, W + 24, H * 0.62 + 12);
    // süzülen sis bulutları
    ctx.fillStyle = 'rgba(200,214,226,' + (0.1 * G.fog) + ')';
    for (let q = 0; q < 5; q++) {
      const fx = ((G.t * (8 + q * 3) + q * 97) % (W + 160)) - 80, fy = 250 + q * 34 + Math.sin(G.t * 0.5 + q) * 12;
      ctx.beginPath(); ctx.ellipse(fx, fy, 90, 22, 0, 0, 6.3); ctx.fill();
    }
  }

  function shadeCoast() {
    const n = G.night * (G.av === 3 ? prv('night') : 1);      // Vega: gece görüşü (rütbeyle artar)
    if (n < 0.03) return;
    const playing = !MENU[G.mode];
    // kızağın çevresi ve önü aydınlık, uzaklar karanlık
    const cx = playing ? P.x : W / 2, cy = PSY - 70;
    const g = ctx.createRadialGradient(cx, cy, 50, cx, cy, 300);
    g.addColorStop(0, 'rgba(3,8,22,' + (playing ? 0 : 0.2 * n) + ')');
    g.addColorStop(0.45, 'rgba(3,8,22,' + (0.3 * n) + ')');
    g.addColorStop(1, 'rgba(3,8,22,' + (0.38 * n) + ')');
    ctx.fillStyle = g; ctx.fillRect(-12, -12, W + 24, H + 24);

  }
  function drawNight() {
    const n = G.night * (G.av === 3 ? prv('night') : 1);
    if (n < 0.03) return;
    const playing = !MENU[G.mode];
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const kA = LV.sectionAtRow(Math.max(0, vr.gA)), kB = LV.sectionAtRow(Math.max(0, vr.gB));
    for (let k = kA; k <= kB; k++) {
      const s = sec(k), vs = s.vents;
      for (let i = 0; i < vs.length; i++) {
        const y = sy(vs[i].y);
        if (y > -50 && y < H + 50) glow(vs[i].x, y, 28, '255,170,80', 0.19 * n);
      }
      const gy = sy(s.gateY);
      if (gy > -40 && gy < H + 40) {
        const rgb = playing && k < G.sec ? '125,255,176' : '255,214,130';
        glow(W / 2 - GATE - 3, gy - 9, 40, rgb, 0.54 * n); glow(W / 2 + GATE + 3, gy - 9, 40, rgb, 0.54 * n);
      }
    }
    if (playing) {
      for (let i = 0; i < coinsL.length; i++) {
        const y = sy(coinsL[i].wy);
        if (y > -20 && y < H + 20) glow(coinsL[i].x, y, coinsL[i].v > 1 ? 12 : 8, '255,205,70', 0.28 * n);
      }
      for (let i = 0; i < ents.length; i++) {
        const e = ents[i], y = sy(e.wy);
        if (y < -30 || y > H + 30 || e.dead) continue;
        if (e.type === 'whirl') glow(e.x, y, (e.r || 60) * 0.9, '150,210,255', 0.16 * n);
        else if (e.type === 'beam') { glow(e.minX, y, 16, '255,90,130', 0.58 * n); glow(e.maxX, y, 16, '255,90,130', 0.58 * n); }
        else if (e.type === 'boss') glow(e.x, y, 54, '255,110,190', 0.54 * n);
        else if (e.type === 'mine') glow(e.x, y, 9, '255,90,90', 0.15 * n);
        else if (e.type === 'hunter') glow(e.x, y, 18, '255,80,70', 0.58 * n);
        else if (e.type === 'ice') glow(e.x, y, 12, '190,230,255', 0.2 * n);
        else if (e.type === 'boat') glow(e.x + (e.scan || 0) * 7, y, 12, '255,218,135', 0.13 * n);
        else if (e.type === 'turret') glow(e.x, y, 12, '255,169,110', (e.aimLocked ? 0.4 : 0.09) * n);
        else glow(e.x, y, 16, '255,122,209', 0.35 * n);
      }
      for (let i = 0; i < shots.length; i++) glow(shots[i].x, sy(shots[i].wy), 18, '255,220,140', 0.58 * n);
      for (let i = 0; i < orbs.length; i++) glow(orbs[i].x, sy(orbs[i].wy), 18, '255,90,170', 0.5 * n);
    }
    ctx.restore();
  }

  // Günün saati: gündüz güneş, gece hilal
  function todIcon(x, y) {
    if (G.night < 0.5) {
      const dim = 1 - G.night;
      ctx.strokeStyle = 'rgba(255,217,90,' + (0.5 + 0.5 * dim) + ')'; ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let q = 0; q < 8; q++) { const a = q * Math.PI / 4; ctx.moveTo(x + Math.cos(a) * 4.6, y + Math.sin(a) * 4.6); ctx.lineTo(x + Math.cos(a) * 6.6, y + Math.sin(a) * 6.6); }
      ctx.stroke();
      ctx.fillStyle = G.night > 0.2 ? '#ffb36b' : '#ffd95a';
      ctx.beginPath(); ctx.arc(x, y, 3.3, 0, 6.3); ctx.fill();
    } else {
      ctx.fillStyle = '#e8f0ff';
      ctx.beginPath(); ctx.arc(x, y, 4.6, 0, 6.3); ctx.fill();
      ctx.fillStyle = 'rgb(6,14,24)';
      ctx.beginPath(); ctx.arc(x + 2.4, y - 1.2, 4, 0, 6.3); ctx.fill();
    }
  }

  function drawShots() {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (let i = 0; i < shots.length; i++) {
      const s = shots[i], y = sy(s.wy);
      if (s.mine) continue;
      if (s.flame) { const k = s.life / 0.5; glow(s.x, y, 10 + (1 - k) * 24, k > 0.6 ? '224,255,196' : k > 0.3 ? BLAST_COLORS[4] : '39,160,113', 0.42 * k); continue; }
      const ux = s.vx || 0, uy = -(s.v - P.speed), ul = Math.hypot(ux, uy) || 1, tx = -ux / ul * 18, ty = -uy / ul * 18;
      if (s.lance) {      // buz mızrağı: ince, uzun, soluk iz; hale yok
        const g2 = ctx.createLinearGradient(s.x, y, s.x - ux / ul * 70, y - uy / ul * 70);
        g2.addColorStop(0, 'rgba(200,240,255,0.55)'); g2.addColorStop(1, 'rgba(160,220,255,0)');
        ctx.strokeStyle = g2; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(s.x, y); ctx.lineTo(s.x - ux / ul * 70, y - uy / ul * 70); ctx.stroke();
        glow(s.x, y - 14, 7, '190,235,255', 0.35); continue;
      }
      glow(s.x, y, s.lance ? 24 : s.star ? 7 : s.gold ? 8 : s.pellet ? 8 : 9, s.lance ? '150,230,255' : s.star ? '255,160,240' : s.gold ? '255,210,90' : s.dmg > 1 ? '255,170,110' : '255,220,140', 0.7);
      const g = ctx.createLinearGradient(s.x, y, s.x + tx, y + ty);
      const trail = s.lance ? BLAST_COLORS[1] : s.star ? BLAST_COLORS[3] : s.gold ? BLAST_COLORS[5] : s.mine ? BLAST_COLORS[7] : s.homing ? droneColors(G.sled)[2] : '255,198,138';
      g.addColorStop(0, 'rgba(' + trail + ',0.9)'); g.addColorStop(1, 'rgba(' + trail + ',0)');
      ctx.strokeStyle = g; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(s.x, y); ctx.lineTo(s.x + tx, y + ty); ctx.stroke();
    }
    ctx.restore();
    ctx.lineCap = 'butt';
    ctx.fillStyle = '#fffbe8';
    for (let i = 0; i < shots.length; i++) {
      const s = shots[i];
      if (s.flame) continue;
      if (s.mine) {      // yakınlık mayını
        const y = sy(s.wy), bl = s.flight < 1 ? 0.12 : 0.67 + 0.33 * Math.sin(G.t * 8 + s.x);
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(s.x, y, 10 + 6 * bl, '255,70,70', 0.6 * bl); ctx.restore();
        ctx.fillStyle = '#2a1a1e'; ctx.beginPath(); ctx.arc(s.x, y, 5, 0, 6.3); ctx.fill(); ctx.strokeStyle = '#ff5a5a'; ctx.lineWidth = 1.4; ctx.stroke();
        ctx.fillStyle = bl > 0.5 ? '#ff6a6a' : '#7a2a2a'; ctx.beginPath(); ctx.arc(s.x, y, 1.8, 0, 6.3); ctx.fill();
        ctx.fillStyle = '#fffbe8'; continue;
      }
      if (s.lance || s.star) {
        const y = sy(s.wy);
        ctx.save(); ctx.translate(s.x, y);
        if (s.lance) {
          ctx.rotate(Math.atan2(s.vx, s.v - P.speed));
          ctx.fillStyle = 'rgba(120,200,240,0.9)'; poly([0, -24, 2.2, -10, 1.1, 18, -1.1, 18, -2.2, -10]);      // ince kristal iğne
          ctx.fillStyle = '#f4fdff'; poly([0, -22, 0.7, -10, 0, 12, -0.7, -10]);
        } else {
          ctx.rotate(G.t * 3 + s.vx * 0.012);
          ctx.fillStyle = '#ffd5fb'; poly([0, -6, 1.8, -1.8, 5, 0, 1.8, 1.8, 0, 6, -1.8, 1.8, -5, 0, -1.8, -1.8]);
          ctx.fillStyle = '#fff6ff'; ctx.fillRect(-1, -1, 2, 2);
        }
        ctx.restore();
        continue;
      }
      if (s.homing) {      // güdümlü füze: gövde, burun, kanatçık, itici alevi
        const y = sy(s.wy), ux = s.vx || 0, uy = -(s.v - P.speed), a = Math.atan2(uy, ux) + Math.PI / 2;
        ctx.save(); ctx.translate(s.x, y); ctx.rotate(a); if (s.gold) ctx.scale(1.8, 1.8);
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(0, 6, 8, s.gold ? BLAST_COLORS[5] : droneColors(G.sled)[2], 0.7);
        ctx.fillStyle = '#fff6da'; poly([-1.6, 4, 1.6, 4, 0, 9 + Math.random() * 4]); ctx.restore();
        ctx.fillStyle = s.gold ? '#fff1b0' : '#e8f3ff'; ctx.fillRect(-1.6, -4, 3.2, 8);
        ctx.fillStyle = s.gold ? '#e0a21b' : droneColors(G.sled)[0]; poly([-1.6, -4, 1.6, -4, 0, -7.5]);
        ctx.fillStyle = s.gold ? '#9a6a0c' : droneColors(G.sled)[1]; poly([-1.6, 1.5, -4, 4.5, -1.6, 4]); poly([1.6, 1.5, 4, 4.5, 1.6, 4]);
        ctx.restore(); ctx.fillStyle = '#fffbe8';
      }
      else if (s.pellet) { ctx.beginPath(); ctx.arc(s.x, sy(s.wy), 2.2, 0, 6.3); ctx.fill(); }
      else ctx.fillRect(s.x - 1.5, sy(s.wy) - 5, 3, 9);
    }
  }

  const dischargeArt = [];
  function dischargeSprites(kind) {
    if (dischargeArt[kind]) return dischargeArt[kind];
    const rgb = BLAST_COLORS[kind], canvas = document.createElement('canvas');
    canvas.width = 128; canvas.height = 64;
    const brush = canvas.getContext('2d');
    // İlk karede oluşturulan yumuşak hacim ve ışıklı parçacık sonraki karelerde tekrar kullanılır.
    const vapor = brush.createRadialGradient(26, 22, 2, 32, 32, 32);
    vapor.addColorStop(0, 'rgba(' + rgb + ',0.70)');
    vapor.addColorStop(0.38, 'rgba(' + rgb + ',0.36)');
    vapor.addColorStop(0.75, 'rgba(' + rgb + ',0.12)');
    vapor.addColorStop(1, 'rgba(' + rgb + ',0)');
    brush.fillStyle = vapor; brush.fillRect(0, 0, 64, 64);

    brush.save();
    brush.translate(96, 32);
    const shard = brush.createLinearGradient(-13, -20, 14, 22);
    shard.addColorStop(0, '#fffaf0');
    shard.addColorStop(0.36, 'rgb(' + rgb + ')');
    shard.addColorStop(1, '#192338');
    brush.fillStyle = shard;
    brush.beginPath();
    if (kind === 1 || kind === 8 || kind === 9) {
      brush.moveTo(0, -27); brush.lineTo(13, -5); brush.lineTo(8, 19);
      brush.lineTo(-4, 25); brush.lineTo(-13, 2); brush.closePath();
    } else if (kind === 3 || kind === 7) {
      brush.moveTo(0, -23); brush.lineTo(7, -7); brush.lineTo(19, 0); brush.lineTo(7, 7);
      brush.lineTo(0, 23); brush.lineTo(-7, 7); brush.lineTo(-19, 0); brush.lineTo(-7, -7); brush.closePath();
    } else {
      brush.ellipse(0, 0, kind === 5 ? 9 : 14, 22, 0.15, 0, Math.PI * 2);
    }
    brush.fill();
    brush.fillStyle = 'rgba(255,255,246,0.65)';
    brush.beginPath(); brush.ellipse(-3, -8, 2.2, 8, 0.2, 0, Math.PI * 2); brush.fill();
    brush.restore();
    dischargeArt[kind] = canvas;
    return canvas;
  }

  function drawDischarges() {
    const low = G.set.lowq;
    ctx.save();
    for (const fx of discharges) {
      const kind = BLAST_COLORS[fx.k] ? fx.k : 0;
      const art = dischargeSprites(kind);
      const progress = clamp(fx.age / 0.62, 0, 1), fade = (1 - progress) ** 1.6;
      const travel = 1 - (1 - progress) ** 2, spread = 0.8 + fx.charge * 0.33;
      const full = kind === 3, fan = kind === 6 ? 1.05 : kind === 1 || kind === 8 ? 0.42 : 1.1;
      const count = low ? 7 : 14;
      {      // tüm gemiler: bulut yok; kısa, keskin namlu çakması + birkaç ince kıymık (gemi renginde)
        const y0 = sy(fx.wy), a = (1 - progress) ** 2.2, col = BLAST_COLORS[kind];
        ctx.save(); ctx.translate(fx.x, y0); ctx.globalCompositeOperation = 'lighter';
        if (full) {      // 360°: tek ince, hızla açılan halka
          ctx.strokeStyle = 'rgba(' + col + ',' + (0.55 * a).toFixed(3) + ')'; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.arc(0, 0, 8 + 70 * travel, 0, 6.3); ctx.stroke();
        } else {
          const len = 90 * (0.4 + travel), wd = 1.5 + 30 * fan * fx.charge * travel;
          const lg = ctx.createLinearGradient(0, 0, 0, -len);
          lg.addColorStop(0, 'rgba(240,250,255,' + (0.6 * a).toFixed(3) + ')'); lg.addColorStop(0.35, 'rgba(' + col + ',' + (0.3 * a).toFixed(3) + ')'); lg.addColorStop(1, 'rgba(' + col + ',0)');
          ctx.fillStyle = lg; ctx.beginPath(); ctx.moveTo(-1.5, 0); ctx.lineTo(1.5, 0); ctx.lineTo(wd, -len); ctx.lineTo(-wd, -len); ctx.closePath(); ctx.fill();
        }
        glow(0, -3, 10 + 6 * travel, '235,248,255', 0.45 * a);
        ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = 'rgba(245,250,255,' + (0.85 * a).toFixed(3) + ')';
        for (let i = 0; i < 6; i++) {
          const an = full ? i * 1.047 + hash(i * 5 + kind) * 0.4 : -Math.PI / 2 + (hash(i * 13 + 5 + kind) - 0.5) * 1.6;
          const rr = 6 + travel * (18 + 22 * hash(i * 7 + 3 + kind));
          ctx.save(); ctx.translate(Math.cos(an) * rr, Math.sin(an) * rr); ctx.rotate(an + Math.PI / 2); ctx.fillRect(-0.6, -2.5, 1.2, 5); ctx.restore();
        }
        ctx.restore(); continue;
      }
      ctx.save();
      ctx.translate(fx.x, sy(fx.wy));

      // Büyük, saydam bulutlar zeminde yayılır; hareketli parçalar üst katmanda kalır.
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = fade * 0.88;
      for (let i = 0; i < (low ? 3 : 6); i++) {
        const angle = full ? i * Math.PI / 3 : -Math.PI / 2 + (i % 3 - 1) * fan * 0.6;
        const distance = (9 + 14 * (i % 3) + 39 * travel) * spread;
        const size = (30 + (i % 3) * 14 + progress * 62) * spread;
        ctx.drawImage(art, 0, 0, 64, 64, Math.cos(angle) * distance - size / 2, Math.sin(angle) * distance - size * 0.36, size, size * 0.72);
      }

      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = fade * 0.76;
      const volume = (72 + 39 * travel) * spread;
      ctx.drawImage(art, 0, 0, 64, 64, -volume / 2, -volume * 0.65, volume, volume);
      ctx.globalAlpha = 1;
      glow(0, -4, (13 + 13 * travel) * spread, '255,250,235', 0.84 * (1 - progress) ** 4);

      ctx.globalCompositeOperation = 'source-over';
      for (let i = 0; i < count; i++) {
        const depth = hash(i * 21 + kind * 7), phase = hash(i * 53 + kind);
        const angle = full ? i * Math.PI * 2 / count : -Math.PI / 2 + (2 * i / (count - 1) - 1) * fan;
        const radius = (8 + travel * (35 + 54 * depth)) * spread;
        const size = (6 + 14 * depth) * (1 + progress * 0.3) * spread;
        const lift = Math.sin(progress * Math.PI) * (5 + depth * 18);
        ctx.save();
        ctx.translate(Math.cos(angle) * radius, Math.sin(angle) * radius - lift);
        ctx.rotate(angle + Math.PI / 2 + (phase - 0.5) * progress * 4);
        ctx.globalAlpha = fade * (0.52 + depth * 0.48);
        ctx.drawImage(art, 64, 0, 64, 64, -size / 2, -size / 2, size, size * (kind === 1 ? 1.65 : 1));
        ctx.restore();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  function drawIceStorm() {
    const origin = G.stormOrigin, art = dischargeSprites(9);
    const originY = sy(origin.wy);
    const progress = clamp(1 - G.nukeT / 0.8, 0, 1);
    const fade = (1 - progress) ** 1.45;
    const radius = 23 + 625 * progress;
    const count = G.set.lowq ? 10 : 22;
    ctx.save();
    ctx.translate(origin.x, originY);
    ctx.globalCompositeOperation = 'lighter';
    const wave = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
    wave.addColorStop(0, 'rgba(173,224,255,0)');
    wave.addColorStop(0.63, 'rgba(132,201,255,' + fade * 0.08 + ')');
    wave.addColorStop(0.85, 'rgba(151,220,255,' + fade * 0.36 + ')');
    wave.addColorStop(0.94, 'rgba(235,250,255,' + fade * 0.32 + ')');
    wave.addColorStop(1, 'rgba(185,228,255,0)');
    ctx.fillStyle = wave;
    ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI * 2); ctx.fill();
    glow(0, 0, 62, '218,245,255', (1 - progress) ** 5 * 0.92);
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < count; i++) {
      const a = i * 2.399 + progress * 0.7;
      const depth = hash(i * 23 + 7);
      const distance = radius * (0.36 + 0.63 * depth);
      const px = Math.cos(a) * distance, py = Math.sin(a) * distance;
      const size = 29 + depth * 44 + progress * 46;
      if (px + origin.x < -size || px + origin.x > W + size || py + originY < -size || py + originY > H + size) continue;
      ctx.globalAlpha = fade * (0.48 + depth * 0.27);
      ctx.drawImage(art, 0, 0, 64, 64, px - size / 2, py - size / 3, size, size * 0.66);
      ctx.save();
      ctx.translate(px, py - 8 * depth);
      ctx.rotate(a + progress * 4);
      const shard = 8 + depth * 17;
      ctx.drawImage(art, 64, 0, 64, 64, -shard / 2, -shard / 2, shard, shard);
      ctx.restore();
    }
    ctx.restore();
  }

  function drawBlastFx() {
    if (discharges.length) drawDischarges();
    if (G.beamT > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const alpha = Math.min(1, G.beamT * 6);
      const width = 8 + 1 * Math.sin(G.t * 26);
      const spectrum = ctx.createLinearGradient(P.x - width, 0, P.x + width, 0);
      spectrum.addColorStop(0, 'rgba(140,202,255,0)');
      spectrum.addColorStop(0.24, 'rgba(135,216,255,' + alpha * 0.46 + ')');
      spectrum.addColorStop(0.5, 'rgba(255,255,248,' + alpha * 0.96 + ')');
      spectrum.addColorStop(0.76, 'rgba(230,152,255,' + alpha * 0.48 + ')');
      spectrum.addColorStop(1, 'rgba(230,152,255,0)');
      ctx.fillStyle = spectrum;
      ctx.fillRect(P.x - width, -10, width * 2, PSY - 4);
      for (let i = 0; i < 9; i++) {
        const y = PSY - 18 - ((G.t * 650 + i * 57) % PSY);
        ctx.fillStyle = 'rgba(240,235,255,' + alpha * 0.66 + ')';
        ctx.fillRect(P.x + Math.sin(i * 2.6 + G.t * 6) * width * 0.65, y, 1, 10);
      }
      glow(P.x, PSY - 14, 16, BLAST_COLORS[8], alpha * 0.5);
      ctx.restore();
    }
    if (!bolts.length && !rings.length) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let i = 0; i < bolts.length; i++) {
      const b = bolts[i], a = Math.min(1, b.life / 0.3), y1 = sy(b.w1), y2 = sy(b.w2), pts = [b.x1, y1];
      for (let q = 1; q < 8; q++) { const f = q / 8; pts.push(b.x1 + (b.x2 - b.x1) * f + (hash(b.x1 + b.x2 + q * 17) - 0.5) * 23, y1 + (y2 - y1) * f + (hash(b.w1 + b.w2 + q * 13) - 0.5) * 15); }
      pts.push(b.x2, y2);
      for (let w = 0; w < 3; w++) {      // dış hale, sarı gövde, beyaz çekirdek
        ctx.strokeStyle = w === 2 ? 'rgba(255,255,255,' + a + ')' : w ? 'rgba(255,230,90,' + (0.9 * a) + ')' : 'rgba(255,200,60,' + (0.16 * a) + ')';
        ctx.lineWidth = w === 2 ? 1.3 : w ? 2.6 : 7;
        ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let q = 2; q < pts.length; q += 2) ctx.lineTo(pts[q], pts[q + 1]); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255,245,170,' + (0.7 * a) + ')'; ctx.lineWidth = 1.5;      // yan dallar
      for (let q = 4; q < pts.length - 2; q += 4) { ctx.beginPath(); ctx.moveTo(pts[q], pts[q + 1]); ctx.lineTo(pts[q] + (hash(b.x2 + q) - 0.5) * 55, pts[q + 1] + (hash(b.w2 + q) - 0.5) * 42); ctx.stroke(); }
      glow(b.x2, y2, 14, '255,240,170', 0.7 * a); glow(b.x1, y1, 9, '255,240,170', 0.5 * a);
    }
    for (let i = 0; i < rings.length; i++) {
      const r = rings[i], k = 1 - clamp(r.life / r.duration, 0, 1), rr = r.R * (0.08 + 0.92 * (1 - (1 - k) ** 2)), ry = sy(r.wy);
      const color = r.color || (r.arc ? BLAST_COLORS[6] : BLAST_COLORS[3]);
      const width = rr * 0.05 + 2, edge = rr + width;
      const band = ctx.createRadialGradient(r.x, ry, Math.max(0, rr - width), r.x, ry, edge);
      band.addColorStop(0, 'rgba(' + color + ',0)');
      band.addColorStop(0.42, 'rgba(' + color + ',' + 0.05 * (1 - k) + ')');
      band.addColorStop(0.65, 'rgba(' + color + ',' + 0.32 * (1 - k) + ')');
      band.addColorStop(0.73, 'rgba(245,249,255,' + 0.36 * (1 - k) + ')');
      band.addColorStop(1, 'rgba(' + color + ',0)');
      const start = r.arc ? -Math.PI / 2 - 1.05 : 0;
      const end = r.arc ? -Math.PI / 2 + 1.05 : Math.PI * 2;
      ctx.fillStyle = band;
      ctx.beginPath();
      if (r.arc) ctx.moveTo(r.x, ry);
      ctx.arc(r.x, ry, edge, start, end);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  function drawShells() {
    for (let i = 0; i < shells.length; i++) {
      const s = shells[i], p = 1 - s.t / s.T, ty = sy(s.wy);
      const pulse = 0.5 + 0.5 * Math.sin(G.t * 16), rc = cbRgb('255,90,70');
      ctx.strokeStyle = 'rgba(' + rc + ',' + (0.35 + 0.4 * p) + ')'; ctx.lineWidth = 2;      // hedef işareti
      ctx.beginPath(); ctx.arc(s.x, ty, 24, 0, 6.3); ctx.stroke();
      ctx.beginPath(); ctx.arc(s.x, ty, 24 * (1 - p) + 3, 0, 6.3); ctx.stroke();
      ctx.fillStyle = 'rgba(' + rc + ',' + (0.08 + 0.12 * p * pulse) + ')'; ctx.beginPath(); ctx.arc(s.x, ty, 24, 0, 6.3); ctx.fill();
      ctx.beginPath(); ctx.moveTo(s.x - 8, ty); ctx.lineTo(s.x + 8, ty); ctx.moveTo(s.x, ty - 8); ctx.lineTo(s.x, ty + 8); ctx.stroke();
      if (G.set.cb) {      // renk körü: kesik beyaz dış çember + çapraz çizgiler (şekil ipucu)
        ctx.strokeStyle = 'rgba(255,255,255,' + (0.5 + 0.4 * p) + ')'; ctx.lineWidth = 1.6; ctx.setLineDash([4, 4]); ctx.lineDashOffset = -G.t * 20;
        ctx.beginPath(); ctx.arc(s.x, ty, 28, 0, 6.3); ctx.stroke(); ctx.setLineDash([]);
        ctx.beginPath(); ctx.moveTo(s.x - 12, ty - 12); ctx.lineTo(s.x - 6, ty - 6); ctx.moveTo(s.x + 12, ty - 12); ctx.lineTo(s.x + 6, ty - 6); ctx.moveTo(s.x - 12, ty + 12); ctx.lineTo(s.x - 6, ty + 6); ctx.moveTo(s.x + 12, ty + 12); ctx.lineTo(s.x + 6, ty + 6); ctx.stroke();
      }
      const bx = s.sx + (s.x - s.sx) * p, by = sy(s.swy + (s.wy - s.swy) * p) - Math.sin(p * Math.PI) * 90, r = 4 + Math.sin(p * Math.PI) * 3;
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.arc(bx + 4, sy(s.swy + (s.wy - s.swy) * p), r * 0.8, 0, 6.3); ctx.fill();
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(bx, by, r * 3, '255,160,80', 0.6); ctx.restore();
      ctx.fillStyle = '#2a3340'; ctx.beginPath(); ctx.arc(bx, by, r, 0, 6.3); ctx.fill();
      ctx.fillStyle = '#ffb347'; ctx.beginPath(); ctx.arc(bx - r * 0.3, by - r * 0.3, r * 0.4, 0, 6.3); ctx.fill();
    }
  }

  function drawOrbs() {
    for (let i = 0; i < orbs.length; i++) {
      const o = orbs[i], y = sy(o.wy);
      if (o.big) {      // kar devinin kayası
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(o.x, y, 26, '170,220,255', 0.6); ctx.restore();
        ctx.fillStyle = '#cfe6f5'; ctx.beginPath(); ctx.arc(o.x, y, 11, 0, 6.3); ctx.fill();
        ctx.strokeStyle = '#3d5a73'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#8fb3cc'; ctx.beginPath(); ctx.arc(o.x + 3, y + 3, 4, 0, 6.3); ctx.arc(o.x - 4, y - 1, 2.5, 0, 6.3); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(o.x - 3, y - 4, 2.5, 0, 6.3); ctx.fill();
        continue;
      }
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(o.x, y, 13, '255,90,170', 0.75);
      ctx.restore();
      ctx.fillStyle = G.set.cb ? '#ffc428' : '#ff5fb8'; ctx.beginPath(); ctx.arc(o.x, y, 4.2, 0, 6.3); ctx.fill();
      ctx.fillStyle = '#fff0fa'; ctx.beginPath(); ctx.arc(o.x, y, 2, 0, 6.3); ctx.fill();
      if (G.set.cb) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(o.x, y, 6.6, 0, 6.3); ctx.stroke(); }      // renk körü: beyaz halka
    }
  }

  function drawWingDrone(x, y, angle, lv, fire, q, scale = 1) {
    const [hull, shade, light] = droneColors(G.sled);
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.scale(scale, scale);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(5, 9, 6, 4, 0, 0, 6.3); ctx.fill();      // gölge
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(0, 0, 13, light, 0.35);
    for (let s2 = -1; s2 <= 1; s2 += 2) { const fl = 4 + Math.random() * 3; ctx.fillStyle = 'rgba(' + light + ',0.85)'; poly([s2 * 3 - 1.3, 5, s2 * 3 + 1.3, 5, s2 * 3, 5 + fl]); }
    if (fire) glow(0, -9, 9, '255,255,220', 0.9);
    ctx.restore();
    const g = ctx.createLinearGradient(-6, -6, 6, 6);
    g.addColorStop(0, hull); g.addColorStop(1, shade);
    ctx.fillStyle = g; poly([0, -9, 5, -4, 6.5, 3, 3.5, 6, -3.5, 6, -6.5, 3, -5, -4]);      // gövde
    ctx.strokeStyle = '#0b111b'; ctx.lineWidth = 1.2; ctx.stroke();
    for (let s2 = -1; s2 <= 1; s2 += 2) {      // yan füze kapsülleri
      ctx.fillStyle = '#1b2a33'; ctx.fillRect(s2 * 6.5 - 1.6, -4, 3.2, 8);
      ctx.fillStyle = lv >= 2 ? '#ff6a5a' : '#cfe9ff'; ctx.fillRect(s2 * 6.5 - 1.6, -5.5, 3.2, 2);
      if (lv >= 2) { ctx.fillStyle = shade; poly([s2 * 8, 0, s2 * 12, 5, s2 * 8, 5]); }      // kanatçık
    }
    if (lv >= 3) {
      ctx.fillStyle = '#243848';
      ctx.fillRect(-11, -3, 3, 7); ctx.fillRect(8, -3, 3, 7);
      ctx.fillStyle = '#ffe0a0';
      ctx.fillRect(-11, -4, 3, 2); ctx.fillRect(8, -4, 3, 2);
    }
    ctx.fillStyle = '#dff7ff'; ctx.beginPath(); ctx.ellipse(0, -2, 2.2, 3, 0, 0, 6.3); ctx.fill();      // göz
    ctx.fillStyle = 'rgb(' + light + ')'; ctx.beginPath(); ctx.arc(0, -2.4, 1.2, 0, 6.3); ctx.fill();
    if (lv >= 3) { ctx.strokeStyle = '#ffd95a'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-4, 4); ctx.lineTo(0, -7); ctx.lineTo(4, 4); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(' + light + ',' + (0.5 + 0.3 * Math.sin(G.t * 6)) + ')'; ctx.lineWidth = 1;      // dönen tarama halkası
    ctx.beginPath(); ctx.arc(0, 0, 10, G.t * 3 * q, G.t * 3 * q + 1.6); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 10, G.t * 3 * q + 3.14, G.t * 3 * q + 4.7); ctx.stroke();
    ctx.restore();
  }

  function drawPlayer() {
    // gemi kademesi (silah gücü 0..16 → 0..3); oyun sırasında kademe artarsa "gelişme" anı
    const tier = G.power >= 13 ? 3 : G.power >= 9 ? 2 : G.power >= 4 ? 1 : 0;
    if (G.shipTier == null || tier < G.shipTier || G.fly - (G.runFly0 || 0) < 0.5 || (G.mode !== 'playing' && G.mode !== 'tip')) G.shipTier = tier;      // başlangıç/yeniden başlama: sessizce eşitle
    else if (tier > G.shipTier) {
      G.shipTier = tier; G.evoT = G.t;
      boom(P.x, P.wy, 28, ['#ffffff', '#fff1b8', '#ffd24a', '#ffb02e'], 230);
      pop(clamp(P.x, 112, W - 112), P.wy + 66, 'GEMİ GELİŞTİ · KADEME ' + tier, '#ffe58a');      // uzun yazı kenardan taşmasın
      A.play('buy'); vib(40);
    }
    const evo = G.evoT != null ? G.t - G.evoT : 9;      // gelişme anından beri geçen süre
    if (evo < 0.7) {      // beyaz-altın parlama halkası
      const k = evo / 0.7, e = 1 - (1 - k) * (1 - k);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(P.x, PSY, 46 * (0.6 + 0.6 * e), '255,236,170', 0.75 * (1 - k));
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.95 * (1 - k)) + ')'; ctx.lineWidth = 1 + 5 * (1 - k);
      ctx.beginPath(); ctx.arc(P.x, PSY, 10 + 46 * e, 0, 6.3); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,205,80,' + (0.8 * (1 - k)) + ')'; ctx.lineWidth = 2 * (1 - k) + 0.5;
      ctx.beginPath(); ctx.arc(P.x, PSY, 6 + 30 * e, 0, 6.3); ctx.stroke();
      ctx.restore();
    }
    if (!harborWaiting && P.inv > 0 && Math.floor(G.t * 14) % 2 === 0) return;
    const x = P.x, y = PSY, t = P.tilt;
    if (wingLevel()) {
      for (const q of wingSides()) {
        const lv = wingLevel(), wx = x + q * (17 + 2 * lv), wy2 = y + 3 + Math.sin(G.t * 4 + q) * 1.8, rk = Math.sin(G.t * 2.2 + q) * 0.12;
        const target = G.wingTargets && G.wingTargets[q < 0 ? 0 : 1];
        const aim = target ? Math.atan2(target.x - wx, Math.max(15, target.wy - P.wy)) : 0;
        const fire = G.wingCd > (G.wing >= 2 ? 0.75 : 1.25);      // atıştan hemen sonra namlu parlar
        drawWingDrone(wx, wy2, rk + t * 0.15 + aim, lv, fire, q);
      }
    }
    if (G.bossMagT > 0) {      // bekçi ödülü: büyük mıknatıs
      const a = Math.min(1, G.bossMagT / 0.6);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let q = 0; q < 3; q++) {
        const k = (G.t * 1.6 + q / 3) % 1;
        ctx.strokeStyle = 'rgba(255,122,209,' + (0.7 * (1 - k) * a) + ')'; ctx.lineWidth = 3 * (1 - k) + 1;
        ctx.beginPath(); ctx.arc(x, y, 90 - 70 * k, 0, 6.3); ctx.stroke();
      }
      ctx.lineWidth = 1.2;
      for (let i = 0; i < coinsL.length; i++) {
        const c = coinsL[i]; if (!c.pull || c.pw) continue;
        const cy = sy(c.wy); ctx.strokeStyle = 'rgba(255,210,90,' + (0.45 * a) + ')';
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(c.x, cy); ctx.stroke();
      }
      glow(x, y, 34, '255,122,209', 0.35 * a);
      ctx.restore();
      if (G.bossMagT > 2.2) text('MIKNATIS', x, y - 40, 13, '#ff9fe0', 'center', 700);
    }
    if (magLevel() > 0 && G.magT <= 0) {
      ctx.strokeStyle = 'rgba(255,122,209,' + (0.18 + 0.1 * Math.sin(G.t * 6)) + ')'; ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 6]); ctx.beginPath(); ctx.arc(x, y, MAG_R[magLevel()], G.t, G.t + 6.3); ctx.stroke(); ctx.setLineDash([]);
    }
    if (G.magT > 0) {
      G.magT -= 1 / 60;
      const R = MAG_R[magLevel()] * (1 - G.magT / 0.6 * 0.3);
      ctx.strokeStyle = 'rgba(255,122,209,' + (G.magT / 0.6 * 0.7) + ')'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(x, y, R, 0, 6.3); ctx.stroke();
    }
    if (shieldLevel() > 0) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const sg = ctx.createRadialGradient(x, y, 6, x, y, 19);      // yumuşak, şeffaf kalkan balonu
      sg.addColorStop(0, 'rgba(120,200,255,0)'); sg.addColorStop(0.75, 'rgba(120,200,255,0.07)'); sg.addColorStop(1, 'rgba(150,215,255,' + (0.18 + 0.06 * Math.sin(G.t * 5)) + ')');
      ctx.fillStyle = sg; ctx.beginPath(); ctx.ellipse(x, y, 15, 19, 0, 0, 6.3); ctx.fill();
      ctx.strokeStyle = 'rgba(170,225,255,' + (0.16 + 0.06 * Math.sin(G.t * 5)) + ')'; ctx.lineWidth = 0.8; ctx.stroke();
      if (shieldLevel() > 1) { ctx.strokeStyle = 'rgba(120,200,255,0.4)'; ctx.beginPath(); ctx.ellipse(x, y, 19, 23, 0, 0, 6.3); ctx.stroke(); }
      ctx.restore();
    }
    // far ışığı
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(0, y - 10, 0, y - 140);
    g.addColorStop(0, 'rgba(255,232,180,' + (0.015 + 0.25 * G.night) + ')'); g.addColorStop(1, 'rgba(255,232,180,0)');
    ctx.fillStyle = g;
    poly([x - 3, y - 10, x - 36 + t * 26, y - 140, x + 36 + t * 26, y - 140, x + 3, y - 10]);
    ctx.restore();

    ctx.save();
    const evs = evo < 0.4 ? 1 + 0.3 * Math.sin(Math.PI * evo / 0.4) : 1;      // gelişme: 0.4 sn büyüyüp küçülme
    ctx.translate(x, y); ctx.rotate(t * 0.2); ctx.scale(PS * evs * (1 - Math.abs(t) * 0.16), PS * evs);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';      // gemi havada: gölge yere düşer
    ctx.beginPath(); ctx.ellipse(9, 14, 8, 11, 0, 0, 6.3); ctx.fill();
    // itici alevi
    const fl = 6 + clamp((P.speed / G.sm - SPEED_MIN) / (SPEED_MAX - SPEED_MIN), 0, 1) * 13 + Math.random() * 3;
    if (window.COS) COS.drawSled(ctx, G.sled, tier, G.t, fl);      // mağazadan seçilen kızak
    ctx.restore();

    if (P.charge > 0) {
      const c = P.charge, full = c >= 1, pulse = full ? 0.7 + 0.3 * Math.sin(G.t * 22) : 1;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(x, y - 12, 10 + 12 * c, full ? '255,250,220' : '255,200,120', (0.35 + 0.4 * c) * pulse);
      ctx.restore();
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(190,215,240,0.25)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(x, y, 19, 0, 6.3); ctx.stroke();
      ctx.strokeStyle = full ? 'rgba(255,255,255,' + pulse + ')' : '#ffcf8a';
      ctx.beginPath(); ctx.arc(x, y, 19, -Math.PI / 2, -Math.PI / 2 + c * Math.PI * 2); ctx.stroke();
      ctx.lineCap = 'butt';
    }

    if (G.charging) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(x, y, 26, '255,190,110', 0.35 + 0.15 * Math.sin(G.t * 18));
      ctx.restore();
    }
  }

  function drawParts() {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i], a = p.life / p.max;
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      const s = p.size * (0.5 + a * 0.5);
      ctx.fillRect(p.x - s / 2, sy(p.wy) - s / 2, s, s);
    }
    ctx.restore();
  }
  function drawSnow() {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (let i = 0; i < flakes.length; i += G.lowFx ? 2 : 1) { const f = flakes[i]; ctx.fillRect(f.x, f.y, f.s, f.s); }
  }
  function drawPops() {
    for (let i = 0; i < pops.length; i++) {
      const p = pops[i], a = Math.min(1, p.life * 2.2);
      ctx.globalAlpha = a;
      text(p.text, p.x, sy(p.wy) - (1.1 - p.life) * 26, p.text.charAt(0) === '+' ? 15 : 20, p.color, 'center', 700);
    }
    ctx.globalAlpha = 1;
  }

  function drawVignette() {
    const g = ctx.createRadialGradient(W / 2, H * 0.6, H * 0.28, W / 2, H * 0.55, H * 0.78);
    g.addColorStop(0, 'rgba(2,6,12,0)'); g.addColorStop(1, 'rgba(2,6,12,' + (0.2 + 0.35 * G.night) + ')');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    if (G.flash > 0) { ctx.fillStyle = 'rgba(255,236,190,' + (G.flash * 0.5) + ')'; ctx.fillRect(0, 0, W, H); }
    if (G.fxFlash > 0) { ctx.fillStyle = 'rgba(' + (G.fxCol || '255,255,255') + ',' + (G.fxFlash * 0.11) + ')'; ctx.fillRect(0, 0, W, H); }      // özel yaylım parlaması
    if (G.edge > 0) {      // bekçiye isabet: ekran kenarı kısa parlar
      const eg = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.72);
      eg.addColorStop(0, 'rgba(255,120,80,0)'); eg.addColorStop(1, 'rgba(255,120,80,' + (G.edge * 4.5) + ')');
      ctx.fillStyle = eg; ctx.fillRect(0, 0, W, H);
    }
    if (G.slowT > 0) { ctx.fillStyle = 'rgba(120,180,255,' + Math.min(0.12, G.slowT * 0.1) + ')'; ctx.fillRect(0, 0, W, H); }      // zaman yavaş: mavi ton
    if (G.ghostT > 0) { ctx.fillStyle = 'rgba(200,220,255,' + Math.min(0.06, G.ghostT * 0.05) + ')'; ctx.fillRect(0, 0, W, H); }
  }

  function miniShip(x, y) {
    ctx.fillStyle = '#f26a1b'; poly([x, y - 7, x + 4, y + 5, x - 4, y + 5]);
    ctx.fillStyle = '#ff9a4d'; poly([x, y - 7, x - 4, y + 5, x, y + 5]);
  }

  function drawForkSigns() {      // rota ayrımı: adanın ucuna yaklaşırken iki kolun tabelası
    const f = sec(G.sec).fork; if (!f) return;
    const d = f.y0 - P.wy;      // ayrıma kalan mesafe
    if (d > 760 || d < -260) return;
    const a = clamp(Math.min((760 - d) / 160, (d + 260) / 160), 0, 1), y = clamp(sy(f.y0 + 60), 118, 300);
    const signs = f.flip ? [[W * 0.25, '‹ ALTIN KOLU', 'çok altın · tehlikeli', '#ffd95a'], [W * 0.75, 'SAKİN KOL ›', 'düşman yok · az altın', '#9fe8ff']]
      : [[W * 0.25, '‹ SAKİN KOL', 'düşman yok · az altın', '#9fe8ff'], [W * 0.75, 'ALTIN KOLU ›', 'çok altın · tehlikeli', '#ffd95a']];
    ctx.save(); ctx.globalAlpha = a;
    for (const [x, title, sub2, col] of signs) {
      ctx.fillStyle = 'rgba(8,18,30,0.86)'; ctx.beginPath(); ctx.roundRect(x - 76, y - 20, 152, 44, 10); ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 1.6; ctx.stroke();
      fitText(title, x, y - 1, 15, 140, col, 700);
      fitText(sub2, x, y + 16, 10.5, 140, '#e6f3fa', 500);
    }
    ctx.restore();
  }
  function drawHud() {
    drawForkSigns();
    // üst şerit
    const g = ctx.createLinearGradient(0, 0, 0, 74);
    g.addColorStop(0, 'rgba(3,9,16,0.8)'); g.addColorStop(1, 'rgba(3,9,16,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, 74);
    if (window.COS) COS.drawAvatar(ctx, G.av, 24, 26, 14, G.t);      // pilot portresi
    const sx0 = window.COS ? 44 : 12;
    text('PUAN', sx0, 15, 10, 'rgba(190,215,240,0.8)', 'left', 500);
    text(String(G.score).padStart(6, '0'), sx0, 36, 24, '#ffffff', 'left', 700);
    coinIcon(18, 50, 5, 1);
    text(String(G.coins), 28, 55, 15, '#ffd95a', 'left', 700);
    // alınan güçlendirmeler: küçük rozetler (harf + kademe noktaları)
    let bdx = 12;
    const badge = (ch, col, lv, max) => {
      ctx.fillStyle = 'rgba(10,20,35,0.45)'; ctx.fillRect(bdx, 64, 18, 18);
      ctx.strokeStyle = col; ctx.lineWidth = 1.2; ctx.strokeRect(bdx + 0.5, 64.5, 17, 17);
      text(ch, bdx + 9, 77, 11, col, 'center', 700);
      for (let i = 0; i < max; i++) { ctx.fillStyle = i < lv ? col : 'rgba(255,255,255,0.18)'; ctx.fillRect(bdx + i * (18 / max) + 1, 84, 18 / max - 2, 2); }
      bdx += 22;
    };
    if (G.power > 0) badge('S', '#ffb347', Math.ceil(G.power / 4), 4);
    if (shieldLevel() > 0) badge('K', '#8fd0ff', shieldLevel(), SHIELD_MAX);
    if (magLevel() > 0) badge('M', '#ff9fe0', magLevel(), MAG_MAX);
    if (wingLevel() > 0) badge('Y', '#7dffb0', wingLevel(), WING_MAX);
    if (G.windPf) badge('R', '#9ff5e8', 1, 1);
    if (G.skate) badge('P', '#e9f3ff', 1, 1);
    if (G.slowT > 0) badge('Z', '#9fd0ff', Math.ceil(G.slowT), 4);
    if (G.ghostT > 0) badge('H', '#dde8ff', Math.ceil(G.ghostT), 6);
    if (G.x2T > 0) badge('2', '#ffe14d', Math.ceil(G.x2T / 2), 5);
    if (G.combo >= 2 && G.comboT > 0) {      // kombo sayacı
      const m = comboMult(), k = Math.min(1, G.comboT / 0.25), sc = 1 + 0.25 * (1 - Math.min(1, (1.6 - G.comboT) / 0.15));
      ctx.save(); ctx.translate(W / 2, 62); ctx.scale(sc, sc); ctx.globalAlpha = Math.min(1, G.comboT * 3);
      text(G.combo + ' KOMBO', 0, 0, 18, m >= 2.5 ? '#ff7ad1' : m >= 2 ? '#ffd95a' : '#ffe9b8', 'center', 700);
      if (m > 1) text('×' + m, 0, 15, 13, '#7dffb0', 'center', 700);
      ctx.restore();
      ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.fillRect(W / 2 - 30, 70, 60, 2); ctx.fillStyle = '#ffe9b8'; ctx.fillRect(W / 2 - 30, 70, 60 * G.comboT / 1.6, 2);
    }
    if (G.card) {      // etap sonu puan kartı
      const c = G.card, a = Math.min(1, c.t * 6, (1.6 - c.t) / 0.4), yy = 300;
      ctx.save(); ctx.translate(W / 2, yy + 48); ctx.scale(0.75, 0.75); ctx.translate(-W / 2, -(yy + 48));
      ctx.globalAlpha = Math.max(0, a);
      ctx.fillStyle = 'rgba(6,16,28,0.86)'; ctx.beginPath(); ctx.roundRect(50, yy, 260, 96, 14); ctx.fill();
      ctx.strokeStyle = 'rgba(255,217,90,0.5)'; ctx.lineWidth = 1.2; ctx.stroke();
      text('ETAP ' + (c.k + 1) + ' TAMAM', W / 2, yy + 24, 15, '#ffe9b8', 'center', 700);
      for (let q = 0; q < 3; q++) {
        const sx = W / 2 - 34 + q * 34, on = q < c.stars, pop2 = on ? 1 + 0.5 * Math.max(0, 1 - Math.abs(c.t - 0.4 - q * 0.25) * 4) : 1;
        ctx.save(); ctx.translate(sx, yy + 52); ctx.scale(pop2, pop2); ctx.fillStyle = on ? '#ffd95a' : 'rgba(255,255,255,0.18)';
        ctx.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 5 : 12, an = i * 0.628 - 1.571; ctx.lineTo(Math.cos(an) * r, Math.sin(an) * r); } ctx.closePath(); ctx.fill();
        if (on) { ctx.strokeStyle = '#b07a10'; ctx.lineWidth = 1; ctx.stroke(); } ctx.restore();
      }
      const mm = Math.floor(c.time / 60), ss = Math.floor(c.time % 60);
      text(mm + ':' + (ss < 10 ? '0' : '') + ss + '   ·   isabet %' + Math.round(c.acc * 100) + '   ·   +' + c.coins + ' altın', W / 2, yy + 84, 12, 'rgba(190,215,240,0.9)', 'center', 500);
      ctx.restore(); ctx.globalAlpha = 1;
    }
    for (let i = 0; i < G.toasts.length; i++) {      // görev / madalya bildirimleri
      const tt = G.toasts[i], a = Math.min(1, tt.t * 6, (1.8 - tt.t) / 0.5), yy = 92 + i * 34 - (1 - Math.min(1, tt.t * 6)) * 12;
      ctx.globalAlpha = Math.max(0, a);
      ctx.fillStyle = 'rgba(6,16,28,0.9)'; ctx.beginPath(); ctx.roundRect(60, yy, 240, 30, 8); ctx.fill();
      ctx.strokeStyle = '#7dffb0'; ctx.lineWidth = 1.2; ctx.stroke();
      fitText(tt.title, tt.reward ? 165 : W / 2, yy + 19, 11, tt.reward ? 180 : 225, '#ffffff', 700);
      if (tt.reward) { coinIcon(268, yy + 15, 4.5, 1); text('+' + tt.reward, 276, yy + 19, 11, '#ffd95a', 'left', 700); }
      ctx.globalAlpha = 1;
    }

    const loop = Math.floor(G.sec / NSEC);
    const stageLbl = G.endless ? 'SONSUZ · ETAP ' + (G.sec + 1) : G.daily ? 'GÜNÜN ETABI ' + ((G.dailyGates || 0) + 1) + '/' + DAILY_LEN : 'ETAP ' + (G.sec + 1) + '/' + MAXLV;
    text(stageLbl, W / 2, 15, 10, 'rgba(190,215,240,0.8)', 'center', 500);
    todIcon(W / 2 - ctx.measureText(stageLbl).width / 2 - 11, 11.5);
    text(LV.info(G.sec).name.toLocaleUpperCase('tr'), W / 2, 33, 15, '#ffe9b8', 'center', 700);
    text('GEMİ', W - 12, 15, 10, 'rgba(190,215,240,0.8)', 'right', 500);
    const spare = Math.max(0, G.lives - (G.mode === 'dying' ? 1 : 0));
    for (let i = 0; i < spare; i++) miniShip(W - 17 - i * 13, 29);
    if (IS_TOUCH) {
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.fillRect(W - 27, 46, 4, 13); ctx.fillRect(W - 19, 46, 4, 13);
    }

    // dokunmatik düğmeler: çevredeki halka bekleme süresini gösterir
    if (tb.seen && (G.mode === 'playing' || G.mode === 'dying')) {
      const drawTB = function (c, label, rgb, fr, held) {
        const ready = fr >= 1;
        ctx.fillStyle = 'rgba(8,18,30,' + (held ? 0.75 : 0.5) + ')';
        ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, 6.3); ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(190,215,240,0.25)';
        ctx.beginPath(); ctx.arc(c.x, c.y, c.r - 1.5, 0, 6.3); ctx.stroke();
        ctx.strokeStyle = 'rgba(' + rgb + ',' + (ready ? 0.95 : 0.55) + ')';
        ctx.beginPath(); ctx.arc(c.x, c.y, c.r - 1.5, -Math.PI / 2, -Math.PI / 2 + 6.2832 * clamp(fr, 0, 1)); ctx.stroke();
        text(label, c.x, c.y + 3.5, 9, ready ? 'rgb(' + rgb + ')' : 'rgba(190,215,240,0.6)', 'center', 700);
      };
      drawTB(tbPos(TBTN.blast), P.charge > 0 ? Math.round(P.charge * 100) + '%' : 'PATLAMA', P.charge > 0 ? '255,154,77' : '255,226,122', G.blastCd <= 0 ? 1 : 1 - G.blastCd / blastCdMax(), tb.blastId !== null);
      drawTB(tbPos(TBTN.nuke), 'FIRTINA', '125,255,176', G.nukeCd <= 0 ? 1 : 1 - G.nukeCd / nukeCdMax(), false);
    }

    // alt: ısı göstergesi
    const g2 = ctx.createLinearGradient(0, H - 58, 0, H);
    g2.addColorStop(0, 'rgba(3,9,16,0)'); g2.addColorStop(1, 'rgba(3,9,16,0.8)');
    ctx.fillStyle = g2; ctx.fillRect(0, H - 58, W, 58);
    const bx = 62, bw = 198, by = H - 27, bh = 11, f = clamp(G.heat / 100, 0, 1);
    const low = G.heat < 25, blink = low && Math.floor(G.t * 6) % 2 === 0;
    text('YAKIT', bx - 10, by + 10, 13, blink ? '#ff6a5a' : '#ffffff', 'right', 700);
    // yaylım atışı: bekleme süresi dolarken dolar, hazır olunca parlar, şarj edilirken turuncuya döner
    {
      const ready = G.blastCd <= 0, yb = by - 11, fr = ready ? 1 : 1 - G.blastCd / blastCdMax();
      const flashOn = G.readyT > 0 && Math.floor(G.t * 10) % 2 === 0;
      text('PATLAMA', bx - 10, yb + 6, 9, ready ? '#ffe9b8' : 'rgba(190,215,240,0.7)', 'right', 700);
      ctx.fillStyle = 'rgba(8,18,30,0.85)'; ctx.fillRect(bx - 1, yb - 1, bw + 2, 6);
      ctx.fillStyle = ready ? (flashOn ? '#ffffff' : '#ffe27a') : 'rgba(127,184,221,0.75)';
      ctx.fillRect(bx, yb, bw * fr, 4);
      if (P.charge > 0) { ctx.fillStyle = P.charge >= 1 ? '#ffffff' : '#ff9a4d'; ctx.fillRect(bx, yb, bw * P.charge, 4); }
      if (!ready) text(Math.ceil(G.blastCd) + ' sn', bx + bw + 8, yb + 6, 9, 'rgba(190,215,240,0.8)', 'left', 700);
    }
    // nükleer patlama göstergesi
    {
      const ready = G.nukeCd <= 0, yn = by - 20, fr = ready ? 1 : 1 - G.nukeCd / nukeCdMax();
      text('FIRTINA', bx - 10, yn + 6, 9, ready ? '#7dffb0' : 'rgba(190,215,240,0.7)', 'right', 700);
      ctx.fillStyle = 'rgba(8,18,30,0.85)'; ctx.fillRect(bx - 1, yn - 1, bw + 2, 6);
      ctx.fillStyle = ready ? (Math.floor(G.t * 3) % 2 ? '#7dffb0' : '#c8ffe0') : 'rgba(125,255,176,0.45)';
      ctx.fillRect(bx, yn, bw * fr, 4);
      if (!ready) text(Math.ceil(G.nukeCd) + ' sn', bx + bw + 8, yn + 6, 9, 'rgba(190,215,240,0.8)', 'left', 700);
    }
    ctx.fillStyle = 'rgba(8,18,30,0.85)';
    ctx.beginPath(); ctx.roundRect(bx - 2, by - 2, bw + 4, bh + 4, 7); ctx.fill();
    const cr = Math.round(92 + (255 - 92) * f), cg = Math.round(200 + (170 - 200) * f), cb = Math.round(255 + (60 - 255) * f);
    ctx.fillStyle = blink ? '#ff6a5a' : 'rgb(' + cr + ',' + cg + ',' + cb + ')';
    if (f > 0.01) { ctx.beginPath(); ctx.roundRect(bx, by, Math.max(bh, bw * f), bh, 5.5); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(bx + 4, by + 2, Math.max(0, bw * f - 8), 2.5);
    ctx.fillStyle = 'rgba(3,9,16,0.55)';
    for (let i = 1; i < 4; i++) ctx.fillRect(bx + bw * i / 4 - 0.5, by, 1, bh);
    ctx.strokeStyle = G.charging ? 'rgba(255,214,150,0.95)' : 'rgba(190,215,240,0.45)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.roundRect(bx - 2, by - 2, bw + 4, bh + 4, 7); ctx.stroke();
    // hız okları
    const lvl = P.speed < 115 * G.sm ? 1 : P.speed < 200 * G.sm ? 2 : 3;
    for (let i = 0; i < 3; i++) {
      const x = bx + bw + 22 + i * 0, y = by + 12 - i * 7;
      ctx.strokeStyle = i < lvl ? '#ffe9b8' : 'rgba(190,215,240,0.25)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x - 6, y); ctx.lineTo(x, y - 5); ctx.lineTo(x + 6, y); ctx.stroke();
    }
    text('HIZ', bx + bw + 46, by + 10, 10, 'rgba(190,215,240,0.8)', 'center', 500);

    if (low && G.mode === 'playing') text('YAKIT İSTASYONU BUL!', W / 2, H - 60, 13, blink ? '#ff6a5a' : '#ffd0c8', 'center', 700);

    if (G.rapid && G.mode === 'playing') text('HIZLI AKINTI  ›››', W / 2, 108, 15, '#e6f8ff', 'center', 700);
    if (G.boss && !G.boss.dead && !G.boss.flee) {
      const b = G.boss, bw2 = 250, bx2 = (W - bw2) / 2, f2 = clamp(b.hp / b.maxHp, 0, 1);
      b.hpShow = b.hpShow === undefined ? f2 : Math.max(f2, b.hpShow - 0.25 / 60);      // gecikmeli beyaz hasar şeridi
      text(BOSS_NAMES[b.kind || 0], W / 2, 70, 12, '#ff9fe0', 'center', 700);
      ctx.fillStyle = 'rgba(8,18,30,0.9)'; ctx.beginPath(); ctx.roundRect(bx2 - 2, 74, bw2 + 4, 11, 5); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(bx2, 76, bw2 * b.hpShow, 7);
      const hg = ctx.createLinearGradient(bx2, 0, bx2 + bw2, 0); hg.addColorStop(0, f2 > 0.4 ? '#ff3d8a' : '#ff3d2a'); hg.addColorStop(1, f2 > 0.4 ? '#ff9fe0' : '#ff8a5a');
      ctx.fillStyle = hg; ctx.fillRect(bx2, 76, bw2 * f2, 7);
      ctx.fillStyle = 'rgba(8,18,30,0.8)'; for (let q = 1; q < 10; q++) ctx.fillRect(bx2 + bw2 * q / 10 - 0.5, 76, 1, 7);
      ctx.strokeStyle = 'rgba(255,159,224,0.6)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(bx2 - 2, 74, bw2 + 4, 11, 5); ctx.stroke();
    }
    if (G.windWarn && G.mode === 'playing') {
      const active = Math.abs(G.wind) > 4;
      if (active || Math.floor(G.t * 7) % 2 === 0) {
        ctx.fillStyle = active ? 'rgba(200,60,40,0.55)' : 'rgba(8,18,30,0.6)'; ctx.fillRect(0, 104, W, 40);
        text(G.windWarn > 0 ? 'RÜZGÂR  › › ›' : '‹ ‹ ‹  RÜZGÂR', W / 2, 134, 28, active ? '#ffffff' : '#ffcf8a', 'center', 700);
      }
    }

    if (G.sensT > 0 && G.mode !== 'paused') {
      ctx.globalAlpha = Math.min(1, G.sensT * 2);
      text('HAREKET HASSASİYETİ  ' + mouse.level + ' / 9', W / 2, 170, 19, '#ffe9b8', 'center', 700);
      ctx.globalAlpha = 1;
    }

    // bölüm geçişi (bekçiden sonra)
    if (G.chapT < 4.5 && G.mode !== 'gameover') {
      const ct = G.chapT, a = clamp(ct * 2.5, 0, 1) * clamp((4.5 - ct) * 1.5, 0, 1);
      ctx.globalAlpha = a * 0.75; ctx.fillStyle = '#06101c'; ctx.fillRect(0, 250, W, 120);
      ctx.globalAlpha = a;
      ctx.fillStyle = '#7dffb0'; ctx.fillRect(W / 2 - 90 * a, 252, 180 * a, 2); ctx.fillRect(W / 2 - 90 * a, 366, 180 * a, 2);
      text('BÖLÜM ' + (G.chapN - 1) + ' TAMAMLANDI', W / 2, 284, 14, '#7dffb0', 'center', 700);
      const fin = G.chapN > MAXLV / BOSS_EVERY;      // son bekçi: yeni bölüm yok, fenere ulaşınca zafer
      text(fin ? 'SON FENER' : 'BÖLÜM ' + G.chapN, W / 2, 330, 44, '#ffffff', 'center', 700);
      text(fin ? 'eve son birkaç kulaç kaldı' : 'artık buradan bedava başlayabilirsin', W / 2, 354, 12, 'rgba(190,215,240,0.85)', 'center', 500);
      ctx.globalAlpha = 1;
    }
    if (G.bossIntro) {      // bekçi giriş sinematiği: siyah bantlar, ad, kısa tanım
      const bi = G.bossIntro, a = Math.min(1, bi.t * 4, (2.2 - bi.t) / 0.5), bar = 70 * Math.min(1, bi.t * 5) * Math.min(1, (2.2 - bi.t) / 0.4);
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, bar); ctx.fillRect(0, H - bar, W, bar);
      ctx.globalAlpha = Math.max(0, a);
      const cd = CODEX.find((c) => c.k === 'boss' + bi.k), sl = (1 - Math.min(1, bi.t * 3)) * 40;
      ctx.fillStyle = 'rgba(30,6,24,0.75)'; ctx.fillRect(0, 230, W, 96);
      ctx.fillStyle = '#ff5fb8'; ctx.fillRect(0, 230, W * Math.min(1, bi.t * 3), 2); ctx.fillRect(W - W * Math.min(1, bi.t * 3), 324, W * Math.min(1, bi.t * 3), 2);
      text('BEKÇİ · ' + (Math.floor(G.sec / BOSS_EVERY) + 1) + '. BÖLÜM', W / 2 - sl, 254, 12, '#ff9fe0', 'center', 700);
      text(BOSS_NAMES[bi.k], W / 2 + sl, 290, 34, '#ffffff', 'center', 700);
      if (cd) fitText((window.I18N ? I18N.t(cd.d) : cd.d).split('.')[0] + '.', W / 2, 314, 12, 320, 'rgba(255,220,240,0.9)', 500);
      ctx.globalAlpha = 1;
    }
    // etap başlığı
    const bt = G.banner.t;
    if (bt < 1.6 && G.mode !== 'gameover') {      // etap başlığı: hızlı gelir, 0,9 sn durur, 0,5 sn'de solar
      const a = clamp(bt * 5, 0, 1) * clamp((1.6 - bt) / 0.5, 0, 1);
      ctx.globalAlpha = a;
      text(G.banner.a, W / 2, 196 - (1 - a) * 8, 15, '#ffe9b8', 'center', 500);
      text(G.banner.b.toLocaleUpperCase('tr'), W / 2, 230 - (1 - a) * 8, 34, '#ffffff', 'center', 700);
      if (G.banner.c) text('⚠ ' + G.banner.c + ' YAKLAŞIYOR', W / 2, 254 - (1 - a) * 8, 13, '#ff8f80', 'center', 700);
      ctx.globalAlpha = 1;
    }
    if (G.mode === 'dying') {
      ctx.globalAlpha = clamp((1.5 - G.deathT) * 3, 0, 1);
      text(G.deathMsg, W / 2, 300, 24, '#ffffff', 'center', 700);
      ctx.globalAlpha = 1;
    }
  }

  function dim(a) { ctx.fillStyle = 'rgba(4,10,18,' + a + ')'; ctx.fillRect(0, 0, W, H); }

  function buttonText(b, label, size, color, offsetY = 0) {
    ctx.save();
    ctx.textBaseline = 'middle';
    fitText(label, b.x + b.w / 2, b.y + b.h / 2 + offsetY, size, b.w - 12, color, 700);
    ctx.restore();
  }

  const UI_ICE_STEEL = { fill: '#304f66', border: '#86a9bf' };
  const UI_ICE_NAVY = { fill: '#223b55', border: '#7696b4' };
  function button(b, label, sub, primary, enabled, shakeX) {
    const x = b.x + (shakeX || 0);
    const palette = enabled && b.palette;
    ctx.fillStyle = palette ? palette.fill : primary ? (enabled ? '#f26a1b' : 'rgba(120,130,145,0.55)') : 'rgba(8,18,30,0.8)';
    ctx.beginPath(); ctx.roundRect(x, b.y, b.w, b.h, 9); ctx.fill();
    ctx.strokeStyle = palette ? palette.border : primary ? 'rgba(255,220,180,0.7)' : (enabled ? 'rgba(255,217,90,0.9)' : 'rgba(190,215,240,0.35)');
    ctx.lineWidth = 1.4; ctx.stroke();
    const rect = { ...b, x };
    if (sub) {
      const gap = Math.min(9, b.h * 0.2);
      const size = Math.min(16, b.h * 0.4 / txtScale());
      buttonText(rect, label, size, enabled ? '#ffffff' : 'rgba(225,238,250,0.6)', -gap);
      buttonText(rect, sub, size * 0.77, !enabled ? '#ff8f80' : primary ? '#fff3c4' : '#ffd95a', gap);
    } else if (label) buttonText(rect, label, 17, '#ffffff');
  }
  function contLabel(k) {
    const loop = Math.floor(k / NSEC);
    return 'DEVAM · ETAP ' + (k + 1);
  }

  function toggleMute() { muted = !muted; A.setMuted(muted); syncIntroMusic(); store('bg_muted', muted ? '1' : '0'); }
  // Yuvarlak simge düğmesi: hafif degrade, ince kenar, üstte parlama
  function iconBtn(b, draw, active) {
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2, r = b.w / 2;
    const g = ctx.createRadialGradient(cx - r * 0.4, cy - r * 0.5, 2, cx, cy, r);
    g.addColorStop(0, 'rgba(44,66,92,0.95)'); g.addColorStop(1, 'rgba(8,18,30,0.92)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.3); ctx.fill();
    ctx.strokeStyle = active ? 'rgba(255,217,90,0.8)' : 'rgba(210,228,245,0.35)'; ctx.lineWidth = 1.3; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(cx, cy, r - 2.5, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    ctx.save(); ctx.translate(cx, cy); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; draw(); ctx.restore();
  }
  function icoGear() {
    ctx.strokeStyle = '#ffe9b8'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(0, 0, 6.5, 0, 6.3); ctx.stroke();
    for (let q = 0; q < 8; q++) { const a = q * Math.PI / 4; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 8, Math.sin(a) * 8); ctx.lineTo(Math.cos(a) * 11.5, Math.sin(a) * 11.5); ctx.stroke(); }
    ctx.fillStyle = '#ffe9b8'; ctx.beginPath(); ctx.arc(0, 0, 2.2, 0, 6.3); ctx.fill();
  }
  function icoBook() {      // açık kılavuz: iki sayfa, satırlar
    ctx.strokeStyle = '#ffe9b8'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, -7); ctx.quadraticCurveTo(-5, -10, -11, -8); ctx.lineTo(-11, 7); ctx.quadraticCurveTo(-5, 5, 0, 8); ctx.quadraticCurveTo(5, 5, 11, 7); ctx.lineTo(11, -8); ctx.quadraticCurveTo(5, -10, 0, -7); ctx.closePath(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(0, 8); ctx.stroke();
    ctx.lineWidth = 1.3; ctx.strokeStyle = 'rgba(255,233,184,0.7)';
    for (let q = 0; q < 3; q++) { const y = -3.5 + q * 3.5; ctx.beginPath(); ctx.moveTo(-8.5, y); ctx.lineTo(-3, y + 0.6); ctx.moveTo(3, y + 0.6); ctx.lineTo(8.5, y); ctx.stroke(); }
  }
  function icoSpeaker(on) {
    ctx.fillStyle = on ? '#ffe9b8' : 'rgba(255,233,184,0.45)'; ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(-10, -4); ctx.lineTo(-5.5, -4); ctx.lineTo(0.5, -9.5); ctx.lineTo(0.5, 9.5); ctx.lineTo(-5.5, 4); ctx.lineTo(-10, 4); ctx.closePath(); ctx.fill();
    if (on) { ctx.beginPath(); ctx.arc(1, 0, 5.5, -0.75, 0.75); ctx.stroke(); ctx.beginPath(); ctx.arc(1, 0, 10, -0.75, 0.75); ctx.stroke(); }
    else { ctx.strokeStyle = '#ff7a6a'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-10, -11); ctx.lineTo(11, 11); ctx.stroke(); }
  }
  function drawMuteBtn() { iconBtn(BTN.mute, function () { icoSpeaker(!muted); }, false); }
  const TITLE_SHIP = { x: 27, y: 265, w: 91, h: 88 };
  const TITLE_PILOT = { x: 260, y: 265, w: 73, h: 88 };
  let titleFrostPattern;
  function drawFrozenTitle(label, y, colors) {
    if (!titleFrostPattern) {
      const tile = document.createElement('canvas');
      tile.width = tile.height = 96;
      const brush = tile.getContext('2d');
      brush.lineWidth = 0.9;
      for (let i = 0; i < 10; i++) {
        const x = hash(i * 17 + 3) * 90, h = hash(i * 23 + 4) * 90;
        brush.strokeStyle = i % 2 ? 'rgba(255,255,255,0.34)' : 'rgba(17,53,81,0.36)';
        brush.beginPath(); brush.moveTo(x - 12, h - 8); brush.lineTo(x, h);
        brush.lineTo(x - 3, h + 10); brush.lineTo(x + 12, h + 16);
        brush.moveTo(x - 3, h + 10); brush.lineTo(x - 13, h + 14); brush.stroke();
        brush.fillStyle = 'rgba(255,255,255,0.45)';
        brush.fillRect(x + 4, h - 3, 1.5, 1.5);
      }
      titleFrostPattern = ctx.createPattern(tile, 'repeat');
    }
    ctx.save();
    const size = 60 * Math.min(1.08, txtScale());
    ctx.font = '700 ' + size + 'px ' + FONT;
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round';
    ctx.strokeStyle = '#07131f'; ctx.lineWidth = 5; ctx.strokeText(label, W / 2, y + 2);
    const frost = ctx.createLinearGradient(0, y - size, 0, y);
    frost.addColorStop(0, colors[0]); frost.addColorStop(0.48, colors[1]); frost.addColorStop(1, colors[2]);
    ctx.fillStyle = frost; ctx.fillText(label, W / 2, y);
    if (titleFrostPattern) { ctx.fillStyle = titleFrostPattern; ctx.fillText(label, W / 2, y); }
    ctx.restore();
  }

  function titleLock(x, y, col) {      // küçük asma kilit
    ctx.save(); ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(x, y - 3, 5, Math.PI, 0); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(x - 7.5, y - 3, 15, 11, 2.5); ctx.fill();
    ctx.restore();
  }
  function titleNewTag(xr, y) {      // sağ üst köşeye "YENİ" etiketi
    const k = 0.5 + 0.5 * Math.sin(G.t * 5);
    ctx.save(); ctx.fillStyle = '#ff6a2a'; ctx.beginPath(); ctx.roundRect(xr - 32, y, 34, 15, 7.5); ctx.fill();
    ctx.strokeStyle = 'rgba(255,240,210,' + (0.5 + 0.5 * k) + ')'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.font = '700 9.5px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#ffffff'; ctx.fillText('YENİ', xr - 15, y + 11);
    ctx.restore();
  }
  const TITLE_BUTTON_SKINS = {
    launch: ['#a74e23', '#71321f', '#2d1b26', '#ffc282', '255,178,104'],
    steel: ['#365970', '#203a50', '#101f32', '#81b9cf', '137,208,234'],
    ice: ['#32617a', '#23425e', '#13283f', '#a2d8ee', '160,220,245'],
    navy: ['#294861', '#1c324d', '#111f36', '#739dbd', '111,173,222'],
    gold: ['#705027', '#483320', '#251f20', '#e3b36b', '255,200,114']
  };
  function titleButtonFace({ x, y, w, h }, skin, sweep = false) {
    const [top, mid, bottom, edge, light] = TITLE_BUTTON_SKINS[skin];
    ctx.save();
    ctx.translate(x, y);
    const face = new Path2D();
    face.moveTo(0, 8); face.lineTo(8, 0); face.lineTo(w - 8, 0); face.lineTo(w, 8);
    face.lineTo(w, h - 8); face.lineTo(w - 8, h); face.lineTo(8, h); face.lineTo(0, h - 8); face.closePath();
    ctx.fillStyle = 'rgba(2,8,16,0.75)';
    ctx.translate(0, 3); ctx.fill(face); ctx.translate(0, -3);
    const finish = ctx.createLinearGradient(0, 0, 0, h);
    finish.addColorStop(0, top); finish.addColorStop(0.42, mid); finish.addColorStop(1, bottom);
    ctx.fillStyle = finish; ctx.fill(face);
    ctx.save(); ctx.clip(face);
    ctx.fillStyle = 'rgba(' + light + ',0.11)';
    poly([0, 0, w * 0.32, 0, w * 0.17, h, 0, h]);
    poly([w, 0, w * 0.83, 0, w * 0.68, h, w, h]);
    ctx.strokeStyle = 'rgba(' + light + ',0.23)'; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(2, h * 0.75); ctx.lineTo(12, h * 0.48); ctx.lineTo(24, h * 0.55);
    ctx.moveTo(w - 2, h * 0.75); ctx.lineTo(w - 12, h * 0.48); ctx.lineTo(w - 24, h * 0.55);
    ctx.stroke();
    if (sweep) {
      const p = (G.t % 4.8) / 4.8 * (w + 160) - 80;
      const sheen = ctx.createLinearGradient(p - 34, 0, p + 34, 0);
      sheen.addColorStop(0, 'rgba(' + light + ',0)');
      sheen.addColorStop(0.5, 'rgba(' + light + ',0.18)');
      sheen.addColorStop(1, 'rgba(' + light + ',0)');
      ctx.fillStyle = sheen; ctx.fillRect(p - 34, 0, 68, h);
    }
    ctx.restore();
    ctx.lineWidth = 1.2; ctx.strokeStyle = edge; ctx.stroke(face);
    ctx.strokeStyle = 'rgba(' + light + ',0.5)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(9, 3); ctx.lineTo(w - 9, 3); ctx.stroke();
    ctx.restore();
  }

  const titlePlanet = new Image();
  titlePlanet.src = new URL('../assets/kriyo-7.webp', document.baseURI).href;

  function drawTitle() {
    unlSync();
    dim(0.7);
    for (let q = 0; q < 30; q++) {      // yıldızlar
      const sx2 = hash(q * 7.3) * W, sy2 = 20 + hash(q * 3.1 + 1) * 230, tw = 0.35 + 0.65 * Math.abs(Math.sin(G.t * (0.8 + hash(q) * 2) + q));
      ctx.fillStyle = 'rgba(230,240,255,' + tw * 0.8 + ')'; ctx.fillRect(sx2, sy2, 1.6, 1.6);
    }
    if (titlePlanet.naturalWidth) {
      const y = 101 + 1.4 * Math.sin(G.t * 0.55);
      glow(297, y, 52, '75,169,255', 0.22);
      ctx.drawImage(titlePlanet, 246, y - 34, 102, 68);
    }
    text('KRİYO-7 · YAKIT KURYESİ', W / 2, 112, 12, '#ffcf8a', 'center', 500);
    drawFrozenTitle('BUZUL', 176, ['#ffffff', '#e7faff', '#79b6d9']);
    drawFrozenTitle('GEÇİDİ', 230, ['#fff2dc', '#ffc982', '#f17c3e']);

    // hangar kartı: seçili gemi, pilot, pilot seviyesi
    const cy0 = 262, ch = 94;
    ctx.fillStyle = 'rgba(8,18,30,0.82)'; ctx.beginPath(); ctx.roundRect(24, cy0, 312, ch, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(190,215,240,0.28)'; ctx.lineWidth = 1.2; ctx.stroke();
    const sName = window.COS ? COS.SLEDS[G.sled].name : 'KEŞİF', pName = window.COS ? COS.AVATARS[G.av].name : '';
    if (window.COS) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(74, cy0 + 46, 34, '255,170,90', 0.22); ctx.restore();
      ctx.save(); ctx.translate(74, cy0 + 48 + Math.sin(G.t * 2) * 2); ctx.scale(1.8, 1.8); COS.drawSled(ctx, G.sled, 0, G.t); ctx.restore();
      COS.drawAvatar(ctx, G.av, 294, cy0 + 38, 24, G.t);
      text('GEMİ SEÇ', 74, cy0 + 84, 10, '#ffcf8a', 'center', 700);
      text('PİLOT SEÇ', 294, cy0 + 84, 10, '#c7bbff', 'center', 700);
    } else miniShip(74, cy0 + 48);
    text(sName, 124, cy0 + 30, 15, '#ffffff', 'left', 700);
    const lv = pilotLevel();
    {      // pilot adı + rütbe noktaları
      const pl = 'PİLOT SV ' + lv + '  ·  ' + pName;
      text(pl, 124, cy0 + 50, 11.5, '#ffe9b8', 'left', 700);
      ctx.font = '700 ' + (11.5 * txtScale()) + 'px ' + FONT; const pw = ctx.measureText(pl).width;
      rankPips(Math.min(124 + pw + 10, 240), cy0 + 46, pilotRank(G.av), null, 3);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(124, cy0 + 57, 130, 4);
    ctx.fillStyle = '#ffd95a'; ctx.fillRect(124, cy0 + 57, 130 * lvProgress(), 4);
    text(lv >= LV_MIN.length ? 'en üst seviye' : 'sonraki seviye ' + Math.max(0, Math.ceil(LV_MIN[lv] - G.fly / 60)) + ' dk uçuşta', 124, cy0 + 76, 10.5, 'rgba(190,215,240,0.75)', 'left', 500);

    titleButtonFace(BTN.titleNew, 'launch', true);
    buttonText(BTN.titleNew, 'YENİ OYUN', 20, '#fff5e8');
    const cont = BTN.titleCont;
    const sh = G.deny > 0 ? Math.sin(G.deny * 60) * 4 : 0;
    const contRect = { ...cont, x: cont.x + sh };
    titleButtonFace(contRect, 'navy');
    if (G.last > 0) {
      const ck = contK(G.last), cost = contCost(ck), can = G.coins >= cost;
      buttonText(contRect, contLabel(ck), 15, '#f2f7ff', -7);
      buttonText(contRect, cost ? cost + ' altın' : 'BEDAVA', 11, can ? '#ffd894' : '#ff9e8b', 8);
    } else buttonText(contRect, 'DEVAM · ilk fenerden sonra açılır', 12, '#9ab3c9');
    // dört kare: mağaza, harita, görevler, liderlik
    const tiles = [[BTN.titleStore, 'MAĞAZA', 0], [BTN.titleMap, 'HARİTA', 1], [BTN.titleQuests, 'GÖREVLER', 2], [BTN.titleLb, 'LİDERLİK', 3], [BTN.titleCodex, 'KARTLAR', 4]];
    for (let i = 0; i < tiles.length; i++) {
      const b = tiles[i][0], cx = b.x + b.w / 2, cy = b.y + 24, k = tiles[i][2];
      const ink = k === 0 ? '#ffe2a7' : '#d8efff';
      titleButtonFace(b, k === 0 ? 'gold' : 'navy');
      ctx.fillStyle = ink; ctx.strokeStyle = ink;
      ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      if (k === 0) {      // çanta
        ctx.beginPath(); ctx.roundRect(cx - 9, cy - 5, 18, 14, 3); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx, cy - 6, 5, Math.PI, 0); ctx.stroke();
      } else if (k === 1) {      // yol ve işaret
        ctx.beginPath(); ctx.moveTo(cx - 9, cy + 9); ctx.quadraticCurveTo(cx - 10, cy - 2, cx, cy - 1); ctx.quadraticCurveTo(cx + 10, cy, cx + 9, cy - 9); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx + 9, cy - 10, 3, 0, 6.3); ctx.fill(); ctx.beginPath(); ctx.arc(cx - 9, cy + 9, 2.5, 0, 6.3); ctx.fill();
      } else if (k === 2) {      // onay listesi
        for (let q = 0; q < 3; q++) { const yy = cy - 7 + q * 7; ctx.beginPath(); ctx.moveTo(cx - 9, yy); ctx.lineTo(cx - 5, yy + 3); ctx.lineTo(cx - 1, yy - 3); ctx.stroke(); ctx.fillRect(cx + 2, yy - 1, 8, 2); }
      } else if (k === 4) {      // kartlar: üst üste iki kart
        ctx.beginPath(); ctx.roundRect(cx - 4, cy - 10, 13, 17, 2); ctx.stroke();
        ctx.fillStyle = 'rgba(8,18,30,1)'; ctx.beginPath(); ctx.roundRect(cx - 10, cy - 6, 13, 17, 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ffe9b8'; ctx.beginPath(); ctx.arc(cx - 3.5, cy + 1, 2.2, 0, 6.3); ctx.fill();
      } else {      // kupa
        ctx.beginPath(); ctx.moveTo(cx - 7, cy - 9); ctx.lineTo(cx + 7, cy - 9); ctx.lineTo(cx + 5, cy); ctx.quadraticCurveTo(cx, cy + 5, cx - 5, cy); ctx.closePath(); ctx.stroke();
        ctx.fillRect(cx - 1.5, cy + 4, 3, 4); ctx.fillRect(cx - 6, cy + 8, 12, 2);
        ctx.beginPath(); ctx.arc(cx - 9, cy - 6, 3, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke(); ctx.beginPath(); ctx.arc(cx + 9, cy - 6, 3, -Math.PI * 0.5, Math.PI * 0.5); ctx.stroke();
      }
      ctx.lineCap = 'butt';
      const uk = ['store', 'map', 'meta', 'lb', 'codex'][k];
      if (unlLocked(uk)) {      // kilitli kare: karart, kilit ve koşul
        ctx.fillStyle = 'rgba(6,12,22,0.86)'; ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 10); ctx.fill();
        ctx.strokeStyle = 'rgba(190,215,240,0.22)'; ctx.lineWidth = 1; ctx.setLineDash([4, 4]); ctx.stroke(); ctx.setLineDash([]);
        titleLock(cx, cy - 1, 'rgba(190,215,240,0.6)');
        fitText('ETAP ' + UNLOCK_AT[uk] + ' SONRASI', cx, b.y + 54, 9, b.w - 4, 'rgba(190,215,240,0.6)', 700);
        continue;
      }
      if (unlFresh(uk)) titleNewTag(b.x + b.w - 2, b.y - 3);
      fitText(tiles[i][1], cx, b.y + 54, 10, b.w - 4, ink, 700);
    }
    if (!unlLocked('meta') && window.META && META.quests().some((q) => !q.done)) { ctx.fillStyle = '#ff6a5a'; ctx.beginPath(); ctx.arc(BTN.titleQuests.x + BTN.titleQuests.w - 7, BTN.titleQuests.y + 7, 4.5, 0, 6.3); ctx.fill(); }
    for (const [uk, b, skin, label] of [['daily', BTN.titleDaily, 'steel', 'GÜNÜN ETABI'], ['weekly', BTN.titleWeekly, 'ice', FORT_TITLE]]) {
      const locked = unlLocked(uk);
      titleButtonFace(b, locked ? 'navy' : skin);
      if (locked) {
        buttonText(b, label, 13, '#d0e3ef', -7);
        buttonText(b, '3. ETABI BİTİRİNCE AÇILIR', 10, '#9ab3c9', 8);
      } else {
        buttonText(b, label, 17, '#f1faff');
        if (unlFresh(uk)) titleNewTag(b.x + b.w - 2, b.y - 3);
      }
    }
    if (G.unlNote) {      // açılma / kilit bildirimi
      const n = G.unlNote, tt = G.t - n.t0, a = Math.min(1, tt * 6, (2.8 - tt) / 0.5);
      if (tt > 2.8 || tt < 0) G.unlNote = null;
      else {
        ctx.save(); ctx.globalAlpha = Math.max(0, a);
        ctx.font = '700 ' + (12.5 * txtScale()) + 'px ' + FONT; const w = Math.min(W - 24, ctx.measureText(n.msg).width + 30), y = 62 - (1 - Math.min(1, tt * 6)) * 10;
        ctx.fillStyle = n.good ? 'rgba(20,70,40,0.95)' : 'rgba(8,18,30,0.95)'; ctx.beginPath(); ctx.roundRect(W / 2 - w / 2, y, w, 30, 15); ctx.fill();
        ctx.strokeStyle = n.good ? '#7dffb0' : 'rgba(255,233,184,0.6)'; ctx.lineWidth = 1.4; ctx.stroke();
        fitText(n.msg, W / 2, y + 20, 12.5, w - 20, n.good ? '#d6ffe6' : '#ffe9b8', 700);
        ctx.restore();
      }
    }
    // üst bar: kılavuz, altın rozeti, en iyi puan rozeti
    iconBtn(BTN.gear, icoGear, false);
    iconBtn(BTN.titleHelp, icoBook, false);
    const pill = (x, w, right) => { const px = right ? x - w : x; ctx.fillStyle = 'rgba(8,18,30,0.8)'; ctx.beginPath(); ctx.roundRect(px, 16, w, 26, 13); ctx.fill(); ctx.strokeStyle = 'rgba(210,228,245,0.25)'; ctx.lineWidth = 1; ctx.stroke(); return px; };
    {
      ctx.font = '700 13px ' + FONT; const cw = ctx.measureText(String(G.coins)).width + 34, px = pill(100, cw, false);
      coinIcon(px + 13, 29, 5.5, 1); text(String(G.coins), px + 24, 33.5, 13, '#ffd95a', 'left', 700);
    }
    if (G.hi > 0) {
      const lbl = String(G.hi).padStart(6, '0'); ctx.font = '700 13px ' + FONT; const hw = ctx.measureText(lbl).width + 40, px = pill(W - 56, hw, true);
      ctx.fillStyle = '#ffd95a'; ctx.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 2.6 : 6, an = i * 0.628 - 1.571; ctx.lineTo(px + 14 + Math.cos(an) * r, 29 + Math.sin(an) * r); } ctx.closePath(); ctx.fill();
      text(lbl, px + 26, 33.5, 13, '#ffe9b8', 'left', 700);
    }
    if (G.help) drawHelp();
  }
  function drawHelp() {      // NASIL OYNANIR: kontroller ve kısa açıklama
    dim(0.85);
    text('NASIL OYNANIR', W / 2, 96, 28, '#ffffff', 'center', 700);
    const lines = ['Yakıtın bitmeden buz kanyonunu geç.', 'Yakıt istasyonlarının üstünden yavaş geçersen', 'daha çok yakıt alırsın. Fenerler kayıt noktasıdır;', 'altınla kaldığın etaptan devam edebilirsin.'];
    for (let i = 0; i < lines.length; i++) text(lines[i], W / 2, 132 + i * 19, 14, 'rgba(225,238,250,0.92)', 'center', 500);
    const rows = IS_TOUCH
      ? [['SÜRÜKLE', 'yön'], ['YUKARI / AŞAĞI', 'hızlan / yavaşla'], ['ATEŞ', 'otomatik'], ['PATLAMA', 'dokun: at · basılı tut: şarj'], ['BUZ FIRTINASI', 'ekrandaki her şeyi siler (60 sn)'], ['SAĞ ÜST', 'duraklat']]
      : [['←  →', 'yön'], ['↑  ↓', 'hızlan / yavaşla'], ['BOŞLUK / TIK', 'ateş'], ['BASILI TUT', 'şarj et, bırak: patlama'], ['X / SAĞ TIK', 'buz fırtınası (60 sn)'], ['FARE', 'yön + hız'], ['1 – 9', 'hareket hassasiyeti: ' + mouse.level], ['P  ·  M', 'duraklat  ·  ses']];
    const y0 = 236;
    for (let i = 0; i < rows.length; i++) {
      text(rows[i][0], W / 2 - 12, y0 + i * 24, 14.5, '#ffe9b8', 'right', 700);
      text(rows[i][1], W / 2 + 12, y0 + i * 24, 14.5, 'rgba(225,238,250,0.92)', 'left', 500);
    }
    button(BTN.storeBack, 'GERİ', null, false, true);
  }

  function drawWeeklyOver() {      // haftalık bekçi sonucu: süre, haftanın en iyisi, bekçi adı
    dim(Math.min(0.66, G.overT * 1.2));
    const wb = weekBest();
    text('HAFTALIK BEKÇİ', W / 2, 176, 34, G.wkWon ? '#7dffb0' : '#ffffff', 'center', 700);
    text(BOSS_NAMES[G.wkKind || 0] + ' · HAFTA ' + weekKey().split('-')[1], W / 2, 204, 15, '#ff9fe0', 'center', 700);
    if (G.wkWon) {
      text('İNDİRME SÜRESİ', W / 2, 252, 12, 'rgba(190,215,240,0.85)', 'center', 500);
      text(wkFmt(G.wkMs), W / 2, 298, 46, '#ffffff', 'center', 700);
    } else {
      text(G.wkWhy || 'BAŞARISIZ', W / 2, 286, 34, '#ff8f80', 'center', 700);
      text(G.wkOn ? 'bekçiyle ' + wkFmt(G.wkT * 1000) + ' dövüştün' : 'bekçiye ulaşamadın', W / 2, 312, 13, 'rgba(190,215,240,0.85)', 'center', 500);
    }
    text(G.newHi ? 'BU HAFTANIN REKORU!' : 'BU HAFTANIN EN İYİSİ  ' + (wb ? wkFmt(wb) : '—'), W / 2, 340, 15, G.newHi ? '#7dffb0' : '#ffcf8a', 'center', 700);
    text('silah 10 · 1 dron · 3 gemi · herkese aynı bekçi', W / 2, 366, 12, 'rgba(190,215,240,0.75)', 'center', 500);
    if (G.overT <= 0.8) return;
    button(BTN.overA, 'YENİDEN DENE', null, true, true);
    button(BTN.overB, 'ANA MENÜ', null, false, true);
  }
  function drawCbHud() {      // renk körü: düşük yakıtta yakıt çubuğu çevresinde akan sarı-siyah tehlike şeridi
    if (!(G.heat < 25) || !(G.mode === 'playing' || G.mode === 'paused')) return;
    const bx = 62, bw = 198, by = H - 27, bh = 11, on = Math.floor(G.t * 6) % 2 === 0;
    ctx.save(); ctx.beginPath(); ctx.rect(bx - 4, by - 4, bw + 8, bh + 8); ctx.rect(bx - 1, by - 1, bw + 2, bh + 2); ctx.clip('evenodd');
    ctx.fillStyle = '#ffc428'; ctx.fillRect(bx - 4, by - 4, bw + 8, bh + 8);
    ctx.fillStyle = '#1a1200'; for (let q = -20; q < bw + 20; q += 10) { const o = on ? 0 : 5; ctx.beginPath(); ctx.moveTo(bx + q + o, by - 4); ctx.lineTo(bx + q + o + 5, by - 4); ctx.lineTo(bx + q + o + 5 - 19, by + bh + 4); ctx.lineTo(bx + q + o - 19, by + bh + 4); ctx.closePath(); ctx.fill(); }
    ctx.restore();
  }
  function drawGameOver() {
    if (G.weekly) { drawWeeklyOver(); return; }
    dim(Math.min(0.66, G.overT * 1.2));
    const loop = Math.floor(G.sec / NSEC);
    text(G.endless ? 'SONSUZ MOD BİTTİ' : G.daily ? (G.dailyDone ? 'GÜNÜN ETABI TAMAM' : 'GÜNÜN ETABI BİTTİ') : G.won ? 'ZAFER!' : 'YOLCULUK BİTTİ', W / 2, 190, G.daily ? 34 : 40, G.won || G.dailyDone ? '#7dffb0' : '#ffffff', 'center', 700);
    text(G.daily ? dailyKey() + ' · ' + LV.info(G.sec).name : G.won ? 'EVE ULAŞTIN · ' + MAXLV + ' ETAP TAMAM' : 'ETAP ' + (G.sec + 1) + ' · ' + LV.info(G.sec).name, W / 2, 218, 15, '#ffcf8a', 'center', 500);
    text('PUAN', W / 2, 262, 12, 'rgba(190,215,240,0.85)', 'center', 500);
    text(String(G.score).padStart(6, '0'), W / 2, 304, 46, '#ffffff', 'center', 700);
    text(G.newHi ? (G.daily ? 'BUGÜNÜN REKORU!' : 'YENİ REKOR!') : (G.daily ? 'BUGÜNÜN EN İYİSİ  ' : 'EN İYİ  ') + String(G.daily ? dailyBest() : G.hi).padStart(6, '0'), W / 2, 332, 15, G.newHi ? '#7dffb0' : '#ffcf8a', 'center', 700);
    coinIcon(W / 2 - 78, 361, 5.5, 1);
    text('bu yolculukta +' + G.runCoins + '  ·  toplam ' + G.coins, W / 2 - 68, 366, 14, '#ffd95a', 'left', 700);
    if (G.later && G.later.length) {      // turda biriken madalya/görev/rütbe/kart: tek satır
      const L = G.later, c = (k) => L.filter((o) => o.kind === k).length, parts = [];
      if (c('m')) parts.push(c('m') + ' MADALYA'); if (c('q')) parts.push(c('q') + ' GÖREV'); if (c('r')) parts.push('RÜTBE'); if (c('k')) parts.push(c('k') + ' YENİ KART');
      const rw = L.reduce((s, o) => s + (o.reward || 0), 0);
      fitText('BU TURDA · ' + parts.join(' · ') + (rw ? '  ·  +' + rw + ' altın' : ''), W / 2, 388, 12, 300, '#7dffb0', 700);
    }
    if (G.overT <= 0.8) return;
    if (G.daily) {
      button(BTN.overA, 'YENİDEN DENE', null, true, true);
      button(BTN.overB, 'ANA MENÜ', null, false, true);
      button(BTN.overShare, 'SKORU PAYLAŞ', null, false, true);
    } else if (G.sec > 0 && !G.won) {
      const ck = contK(G.sec), cost = contCost(ck), can = G.coins >= cost;
      const sh = G.deny > 0 ? Math.sin(G.deny * 60) * 4 : 0;
      button(BTN.overA, contLabel(ck), (cost ? cost + ' altın' : 'BEDAVA'), true, can, sh);
      button(BTN.overB, 'BAŞTAN BAŞLA', null, false, true);
      button(BTN.overC, 'ANA MENÜ', null, false, true);
      button(BTN.overShare, 'SKORU PAYLAŞ', null, false, true);
      text(can ? 'Devam edince puan sıfırlanır, etabın başından başlarsın.' : 'Devam için ' + (cost - G.coins) + ' altın daha gerekli.',
        W / 2, BTN.overShare.y + BTN.overShare.h + 20, 12.5, can ? 'rgba(190,215,240,0.85)' : '#ff8f80', 'center', 500);
    } else if (G.won) {
      button(BTN.overA, 'SONSUZ MODA DEVAM', '∞', true, true);
      button(BTN.overB, 'BAŞTAN BAŞLA', null, false, true);
      button(BTN.overC, 'ANA MENÜ', null, false, true);
      button(BTN.overShare, 'SKORU PAYLAŞ', null, false, true);
      text('Sonsuz modda kanyon bitmez, her etap biraz daha zorlaşır.', W / 2, BTN.overShare.y + BTN.overShare.h + 20, 12, 'rgba(190,215,240,0.85)', 'center', 500);
    } else {
      button(BTN.overA, 'YENİDEN BAŞLA', null, true, true);
      button(BTN.overB, 'ANA MENÜ', null, false, true);
      button(BTN.overShare, 'SKORU PAYLAŞ', null, false, true);
    }
  }

  function drawWormhole(time) {      // tam ekran kozmik tünel: çerçeve ve çizgi roman yazısı yok; hız çizgileri, parlak çekirdek, sade yazı
    const t = 1 - time / WORMHOLE_DURATION, TAU = Math.PI * 2;
    const rad = (x, y, r0, r1, stops) => { const g = ctx.createRadialGradient(x, y, r0, x, y, r1); for (let i = 0; i < stops.length; i += 2) g.addColorStop(stops[i], stops[i + 1]); return g; };
    const cx = W / 2, cy = H * 0.46;
    ctx.save();
    ctx.globalAlpha = clamp(Math.min(t * 9, (1 - t) * 12), 0, 1);
    drawCosmicTunnel(cx, cy, 0, 330, 4 + t * 10, 0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    // hız çizgileri: merkezden dışa akan ince ışık izleri, dalış ilerledikçe uzar
    ctx.lineCap = 'round';
    for (let i = 0; i < 54; i++) {
      const a = hash(i * 1.7) * TAU + t * 0.6, ph = (hash(i * 7.3) + G.t * (0.45 + t * 1.6) * (0.6 + hash(i * 3.1))) % 1;
      const r0 = 34 + ph * ph * 430, len = (8 + ph * 110) * (0.35 + t), al = ph * (0.18 + 0.4 * t);
      ctx.strokeStyle = (i % 3 ? 'rgba(150,205,255,' : 'rgba(200,160,255,') + al.toFixed(3) + ')'; ctx.lineWidth = 0.6 + ph * 1.6;
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r0 * 0.86, cy + Math.sin(a) * r0); ctx.lineTo(cx + Math.cos(a) * (r0 + len) * 0.86, cy + Math.sin(a) * (r0 + len)); ctx.stroke();
    }
    // çekirdek: sıcak beyaz merkez, mavi hale, ince mercek halkası
    const pop = clamp((t - 0.74) / 0.2, 0, 1), core = 26 + pop * 220 + Math.sin(G.t * 9) * 1.5;
    ctx.fillStyle = rad(cx, cy, 0, core * 3.2, [0, 'rgba(120,170,255,0.5)', 0.4, 'rgba(90,110,255,0.16)', 1, 'rgba(60,60,200,0)']); ctx.fillRect(cx - core * 3.2, cy - core * 3.2, core * 6.4, core * 6.4);
    ctx.fillStyle = rad(cx, cy, 0, core, [0, 'rgba(255,255,255,1)', 0.35, 'rgba(225,240,255,0.85)', 1, 'rgba(150,200,255,0)']); ctx.fillRect(cx - core, cy - core, core * 2, core * 2);
    for (const [k, al] of [[1.15, 0.55], [1.9, 0.22]]) { ctx.beginPath(); ctx.ellipse(cx, cy, core * k * 0.86, core * k, 0, 0, TAU); ctx.strokeStyle = 'rgba(235,245,255,' + al + ')'; ctx.lineWidth = 1.1; ctx.stroke(); }
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(cx - core * 2.6, cy - 0.7, core * 5.2, 1.4);      // yatay mercek parlaması
    // gemi: sarmal çizerek merkeze dalar, arkasında motor ışığı
    const dive = clamp((t - 0.12) / 0.7, 0, 1), at = (d) => { const a2 = -1.2 + d * 6.2, r2 = 170 * Math.pow(1 - d, 1.25); return [cx + Math.cos(a2) * r2 * 0.86, cy + Math.sin(a2) * r2, a2]; };
    const sc = 2.3 * (1 - dive) + 0.25;
    for (let k = 14; k >= 1; k--) {
      const [x, y] = at(Math.max(0, dive - k * 0.016)), size = (3 + sc * 5) * (1 - k / 15);
      ctx.fillStyle = rad(x, y, 0, size * 2.2, [0, 'rgba(255,205,130,' + (0.5 * (1 - k / 15)).toFixed(3) + ')', 1, 'rgba(255,120,50,0)']); ctx.fillRect(x - size * 2.2, y - size * 2.2, size * 4.4, size * 4.4);
    }
    ctx.globalCompositeOperation = 'source-over'; ctx.lineCap = 'butt';
    if (dive < 0.98) {
      const [sx, sy0, ang] = at(dive);
      ctx.save(); ctx.translate(sx, sy0); ctx.rotate(ang + Math.PI * 1.02); ctx.scale(sc, sc);
      if (window.COS) COS.drawSled(ctx, G.sled, 0, G.t);
      ctx.restore();
    }
    ctx.fillStyle = rad(cx, cy, H * 0.28, H * 0.72, [0, 'rgba(0,0,0,0)', 1, 'rgba(0,0,0,0.62)']); ctx.fillRect(0, 0, W, H);      // kenar karartması
    // sade yazı: ince çizgi, aralıklı başlık, küçük alt satır
    const ta = clamp((t - 0.22) / 0.14, 0, 1) * clamp((0.9 - t) / 0.1, 0, 1);
    if (ta > 0) {
      ctx.globalAlpha *= ta;
      const ty = H - 132 + (1 - ta) * 8, sub = G.vault ? 'İLERİDE ALTIN KASASI...' : G.tunnel ? 'TÜNEL KOŞUSU BAŞLIYOR...' : 'KANYONUN ÖTE YAKASINA...';
      ctx.fillStyle = 'rgba(160,210,255,0.8)'; ctx.fillRect(cx - 70, ty - 30, 140, 1);
      try { ctx.letterSpacing = '5px'; } catch (e) { /* eski tarayıcı */ }
      text('SOLUCAN DELİĞİ', cx + 2, ty, 22, '#ffffff', 'center', 700);
      try { ctx.letterSpacing = '2px'; } catch (e) { /* eski tarayıcı */ }
      text(sub, cx + 1, ty + 22, 11.5, 'rgba(175,215,255,0.95)', 'center', 500);
      try { ctx.letterSpacing = '0px'; } catch (e) { /* eski tarayıcı */ }
    }
    ctx.restore();
    const fl = clamp((t - 0.88) / 0.1, 0, 1) * clamp((1 - t) * 14, 0, 1);      // çıkış parlaması
    if (fl > 0) { ctx.fillStyle = 'rgba(255,255,255,' + fl.toFixed(3) + ')'; ctx.fillRect(0, 0, W, H); }
  }

  function render() {
    ctx.setTransform(px, 0, 0, px, 0, 0);
    ctx.textBaseline = 'alphabetic';
    if (G.mode === 'playing' && G.vault) {
      drawGoldVault();
      if (G.wormhole > 0) drawWormhole(G.wormhole);
      text(VERSION, W - 6, H - 5, 12, '#ffffff', 'right', 700);
      return;
    }
    if (G.mode === 'playing' && G.tunnel) {
      drawTunnel();
      if (G.wormhole > 0) drawWormhole(G.wormhole);
      text(VERSION, W - 6, H - 5, 12, '#ffffff', 'right', 700);
      return;
    }
    if (FORT_MODES[G.mode]) {      // Buz Kalesi kendi sahnesini çizer
      fortRender(); ctx.globalAlpha = 1;
      if (G.set.fps) text(Math.round(G.fps || 0) + ' FPS', 6, H - 5, 11, (G.fps || 60) < 40 ? '#ff8f80' : '#7dffb0', 'left', 700);
      text(VERSION, W - 6, H - 5, 12, '#ffffff', 'right', 700);
      return;
    }
    ctx.save();
    if (G.shake > 0.2 && G.set.shake) ctx.translate((Math.random() - 0.5) * G.shake * 1.6, (Math.random() - 0.5) * G.shake * 1.6);
    if (params.get('zoom') === '1' && (G.mode === 'playing' || G.mode === 'paused' || G.mode === 'dying')) {
      ctx.translate(P.x, PSY);
      ctx.scale(1.21, 1.21);
      ctx.translate(-P.x, -PSY);
    }
    collectRows();
    G.night = params.has('gunduz') ? 0 : 1;
    drawWater();
    if (!MENU[G.mode]) drawWhirlpools();

    drawBanks();
    fjordTrees();
    fjordSnow();
    shadeCoast();
    drawVents();
    drawGates();
    if (!MENU[G.mode]) {
      drawCoins(); ROUND = 2.2; drawEnts(); ROUND = 0; drawShots(); drawBlastFx(); drawOrbs(); drawShells(); drawUltis(); drawEvent();
      if (G.mode === 'playing' || G.mode === 'paused' || G.mode === 'tip') { glow(P.x, PSY, 32, '0,10,28', 0.48); ROUND = 2; drawPlayer(); ROUND = 0; }
    }
    drawNight();
    drawParts();
    if (G.nukeT > 0 && G.stormOrigin) drawIceStorm();
    drawFog();
    if (MENU[G.mode]) drawSnow();
    drawPops();
    ctx.restore();
    drawVignette();
    if (G.mode === 'shop') drawShop();
    else if (G.mode === 'store') drawStore();
    else if (G.mode === 'map') MAP.draw(ctx, UI, G.t, mapSt());
    else if (G.mode === 'meta') META.drawPanel(ctx, UI, G.t, G.metaTab || 0, G.metaScroll || 0);
    else if (G.mode === 'settings') drawSettings();
    else if (G.mode === 'lb') drawLb();
    else if (G.mode === 'codex') drawCodex();
    else if (G.mode === 'dshop') drawDShop();
    else if (G.mode === 'title') { drawTitle(); drawMuteBtn(); if (G.gift) drawGift(); }
    else {
      drawHud();
      if (harborWaiting) harborHint();
      if (G.set.cb) drawCbHud();
      if (G.mode === 'gameover') { drawGameOver(); drawMuteBtn(); }
      else if (G.mode === 'tip') drawTip();
      else if (G.mode === 'paused') {
        dim(0.62); drawMuteBtn();
        text('DURAKLADI', W / 2, 186, 40, '#ffffff', 'center', 700);
        text('ETAP ' + (G.sec + 1) + ' · ' + LV.info(G.sec).name, W / 2, 212, 14, '#ffcf8a', 'center', 500);
        button(BTN.pauseGo, 'DEVAM ET', null, true, true);
        button(BTN.pauseMenu, 'OYUNDAN ÇIK', null, false, true);
        text('Çıkınca bu etaptan altınla devam edebilirsin.', W / 2, BTN.pauseMenu.y + BTN.pauseMenu.h + 20, 12, 'rgba(190,215,240,0.8)', 'center', 500);
        // fare hassasiyeti ayarı
        text('HAREKET HASSASİYETİ', W / 2, 406, 13, '#ffcf8a', 'center', 500);
        button(BTN.sensMinus, '−', null, false, mouse.level > 1);
        button(BTN.sensPlus, '+', null, false, mouse.level < 9);
        const bx0 = BTN.sensMinus.x + BTN.sensMinus.w + 10, bw0 = BTN.sensPlus.x - 10 - bx0, by0 = BTN.sensMinus.y + 27;
        text(mouse.level + ' / 9', W / 2, by0 - 9, 20, '#ffffff', 'center', 700);
        for (let i = 0; i < 9; i++) {
          ctx.fillStyle = i < mouse.level ? '#ffd95a' : 'rgba(190,215,240,0.3)';
          ctx.fillRect(bx0 + i * (bw0 / 9) + 1, by0 - (i === mouse.level - 1 ? 2 : 0), bw0 / 9 - 2, i === mouse.level - 1 ? 7 : 3);
        }
        text('Hassasiyeti düğmelerle ayarla', W / 2, 476, 12.5, 'rgba(190,215,240,0.85)', 'center', 500);
      }
    }
    if (comboT > 0.3) text('BEKÇİYE ATLANIYOR  ' + Math.ceil(3 - comboT), W / 2, 140, 16, '#7dffb0', 'center', 700);
    if (G.mode === 'playing' && G.wormhole > 0) drawWormhole(G.wormhole);
    // sürüm etiketi: karartmaların da üstünde, oyun sırasında dahil her zaman görünür
    ctx.globalAlpha = 1;
    if (G.mode === 'intro') drawIntro();
    if (G.set.fps) text(Math.round(G.fps || 0) + ' FPS', 6, H - 5, 11, (G.fps || 60) < 40 ? '#ff8f80' : '#7dffb0', 'left', 700);
    text(VERSION, W - 6, H - 5, 12, '#ffffff', 'right', 700);
  }

  // ------------------------------------------------------------ döngü
  let last = 0;
  function frame(ts) {
    const real = Math.min(0.034, Math.max(0, (ts - last) / 1000));
    last = ts;
    G.frameAvg += ((ts - last + real * 1000) - G.frameAvg) * 0.02;
    if (!G.autoLow && real >= 0.026) { G.slowAcc += real; if (G.slowAcc > 3) G.autoLow = true; } else G.slowAcc = Math.max(0, G.slowAcc - real * 0.5);      // 3 sn boyunca <38 fps: efektleri azalt
    G.lowFx = !!(G.autoLow || G.set.lowq);
    if (real > 0) G.fps = (G.fps || 60) * 0.95 + (1 / real) * 0.05;
    let dt = real;
    if (G.hitStop > 0) { G.hitStop -= real; dt *= 0.12; }      // vuruş durması: an kısa süre yavaşlar
    if (harborWaiting && G.mode === "playing") { G.t += dt; harborIdle(dt); } else update(dt);
    render();
    requestAnimationFrame(frame);
  }

  resize();
  if (window.META) META.init(UI);
  if (window.MAP) MAP.init(UI);
  A.setMusicLevel(G.set.music); A.setSfxLevel(G.set.sfx);
  if (document.fonts && document.fonts.load) {
    document.fonts.load('700 20px "Barlow Condensed"').catch(NOP);
    document.fonts.load('500 20px "Barlow Condensed"').catch(NOP);
  }
  for (const key of Object.keys(TIPS)) tipSeen[key] = 1;
  startGame(3);
  if (!params.has("normal") && !params.has("girdap")) harborStart();
  if (params.has('girdap')) {
    const whirl = ents.find(e => e.type === 'whirl');
    if (whirl) { P.wy = G.checkpoint = whirl.wy - 300; G.banner.t = 10; }
  }
  requestAnimationFrame(function (ts) { last = ts; requestAnimationFrame(frame); });

  // Test kancası: konsoldan __bg.step(600) ile kare kare ilerletilebilir
  window.__bg = {
    G: G, P: P, cfg: cfg, start: startGame, render: render,
    mouse: mouse,
    step: function (n, dt) { for (let i = 0; i < n; i++) update(dt || 1 / 60); },
    version: VERSION, setSens: setSens, setSensLevel: setSensLevel, startAt: startGame, keys: keys, tryContinue: tryContinue, btn: BTN,
    counts: function () { return { ents: ents.length, shots: shots.length, orbs: orbs.length, parts: parts.length, coins: coinsL.length }; },
    state: function () { return { mode: G.mode, sec: G.sec, daily: !!G.daily, dailyDone: !!G.dailyDone, score: G.score, card: G.card ? G.card.stars : 0, ev: G.ev ? G.ev.k : null, lives: G.lives, toasts: G.toasts.length, meteors: meteors.length }; },
    startDaily: startDaily, startWeekly: startWeekly, dailyLen: DAILY_LEN, fortDay: fortDay, openFort: openFort, fort: F,
    startFort: function () { openFort(); fortStart(); },
    fortState: function () { return { mode: G.mode, wave: F.curWave, reached: F.reached, hp: F.hp, blocks: F.blocks.length, shots: F.shots.length, parts: F.parts.length, crystals: F.sv.crystals, runCrystals: F.runCry, mods: Object.assign({}, F.mods), drops: F.drops.length, gold: F.gold, coins: G.coins, best: F.sv.best, levels: Object.assign({}, F.sv.levels), boss: F.blocks.some((b) => b.boss) }; }, weekKey: weekKey, weekKind: weekKind,
    pilotRank: pilotRank, pfly: PFLY, setPilotSec: function (id, s) { PFLY[id] = s; store('bg_pfly', JSON.stringify(PFLY)); }
  };
})();
