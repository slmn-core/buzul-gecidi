/* Buzul Geçidi: güçlendirme simgeleri (toplanabilir pickup'lar).
   window.PICK.has(k) · PICK.draw(ctx, k, x, y, t, scale=1)
   k: sh kalkan · wing dronlar · mag mıknatıs · wd rüzgâr · sk süzülme · tm zaman · gh hayalet · fu yakıt · pw güçlendirme · x2 çift puan
   Tarz game.js / foes.js ile aynı: degrade dolgu, koyu kontur, 'lighter' radyal parıltı, shadowBlur yok.
   Ölçek 1'de ~24 px; x,y merkez. */
(function () {
  'use strict';
  const TAU = Math.PI * 2, PI = Math.PI;
  let c = null;      // o anki çizim bağlamı

  // ---------- yardımcılar ----------
  function A(a) { return (a < 0 ? 0 : a > 1 ? 1 : a).toFixed(3); }
  function glow(x, y, r, col, a) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(' + col + ',' + A(a) + ')');
    g.addColorStop(1, 'rgba(' + col + ',0)');
    c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function lin(x0, y0, x1, y1, s) {      // s: [renk, renk, ...] eşit aralıklı
    const g = c.createLinearGradient(x0, y0, x1, y1);
    for (let i = 0; i < s.length; i++) g.addColorStop(i / (s.length - 1), s[i]);
    return g;
  }
  function rad(x, y, r0, r1, s) {
    const g = c.createRadialGradient(x, y, r0, x, y, r1);
    for (let i = 0; i < s.length; i++) g.addColorStop(i / (s.length - 1), s[i]);
    return g;
  }
  function poly(p) { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); }
  function ell(x, y, rx, ry, rot) { c.beginPath(); c.ellipse(x, y, rx, ry, rot || 0, 0, TAU); }
  function fs(fill, out, lw) {      // doldur + koyu kontur
    c.fillStyle = fill; c.fill();
    c.strokeStyle = out; c.lineWidth = lw || 1.5; c.stroke();
  }
  function star(x, y, r, a) {      // dört kollu parıltı ('lighter' içinde çağır)
    if (a <= 0.02) return;
    c.fillStyle = 'rgba(255,255,255,' + A(a) + ')';
    c.beginPath();
    c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r);
    c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r);
    c.fill();
  }

  // Ortak çerçeve: zemin gölgesi, renkli hale, dönen parıltı halkası. Gövde çizildikten sonra ön parıltı.
  function back(t, rgb, bob) {
    c.fillStyle = 'rgba(4,10,24,0.26)';      // zemin gölgesi (buz üstünde ayırır)
    ell(0, 12.5, 7.5 - bob * 0.5, 2.1, 0); c.fill();
    const g = rad(0, bob, 6, 15, ['rgba(4,10,26,0.32)', 'rgba(4,10,26,0)']);      // koyu iç hale: parlak zeminde kontrast
    c.fillStyle = g; c.fillRect(-15, bob - 15, 30, 30);
    c.save(); c.globalCompositeOperation = 'lighter';
    glow(0, bob, 21, rgb, 0.42 + 0.14 * Math.sin(t * 3.1));
    c.restore();
  }
  function ring(t, rgb, base, bob) {      // gövdenin önünde: dönen yay parçaları + yıldızlar
    c.save();
    c.translate(0, bob); c.rotate(t * 1.3); c.lineCap = 'round';
    c.strokeStyle = 'rgba(8,18,30,0.55)'; c.lineWidth = 3.6;      // koyu alt çizgi: buzda da seçilsin
    c.beginPath(); c.arc(0, 0, 12.6, 0, 1.3); c.moveTo(-12.6, 0); c.arc(0, 0, 12.6, PI, PI + 1.3); c.stroke();
    c.strokeStyle = 'rgb(' + rgb + ')'; c.lineWidth = 2.4;      // parlak renkli yay
    c.beginPath(); c.arc(0, 0, 12.6, 0, 1.3); c.moveTo(-12.6, 0); c.arc(0, 0, 12.6, PI, PI + 1.3); c.stroke();
    c.globalCompositeOperation = 'lighter';
    c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 1;
    c.beginPath(); c.arc(0, 0, 12.6, 0.15, 0.95); c.moveTo(-12.6 * Math.cos(0.15), -12.6 * Math.sin(0.15)); c.arc(0, 0, 12.6, PI + 0.15, PI + 0.95); c.stroke();
    glow(12.6 * Math.cos(1.1), 12.6 * Math.sin(1.1), 6, rgb, 0.9); glow(-12.6 * Math.cos(1.1), -12.6 * Math.sin(1.1), 5, rgb, 0.8);
    star(12.6 * Math.cos(1.1), 12.6 * Math.sin(1.1), 3.6, 0.55 + 0.45 * Math.sin(t * 5));
    star(-12.6 * Math.cos(1.1), -12.6 * Math.sin(1.1), 3, 0.55 + 0.45 * Math.sin(t * 5 + 2));
    c.restore();
  }

  // ---------- simgeler (yerel koordinat, merkez 0,0) ----------
  const D = {};

  // KALKAN: altıgen enerji arması, iç halka, kayan parlama
  D.sh = function (t) {
    const p = 1 + 0.04 * Math.sin(t * 4);
    c.scale(p, p);
    const H = [];
    for (let i = 0; i < 6; i++) { const a = -PI / 2 + i * PI / 3; H.push(Math.cos(a) * 10, Math.sin(a) * 10); }
    poly(H); fs(lin(0, -10, 0, 10, ['#bfe6ff', '#2f8fe8', '#123f86']), '#071a3a', 1.8);
    c.save(); poly(H); c.clip();      // kayan parlama bandı
    const s = ((t * 0.55) % 1.6) * 30 - 20;
    c.globalCompositeOperation = 'lighter';
    c.fillStyle = lin(s - 4, -10, s + 4, 10, ['rgba(255,255,255,0)', 'rgba(255,255,255,0.55)', 'rgba(255,255,255,0)']);
    c.fillRect(-11, -11, 22, 22);
    c.restore();
    const I = [];
    for (let i = 0; i < 6; i++) { const a = -PI / 2 + i * PI / 3; I.push(Math.cos(a) * 5.6, Math.sin(a) * 5.6); }
    poly(I); c.fillStyle = lin(0, -6, 0, 6, ['#1d5fc0', '#0d3478']); c.fill();
    c.strokeStyle = 'rgba(205,238,255,0.95)'; c.lineWidth = 1.3; c.stroke();
    c.beginPath(); c.moveTo(0, -3.2); c.lineTo(2.6, -1.2); c.lineTo(2.1, 1.6); c.lineTo(0, 3.4); c.lineTo(-2.1, 1.6); c.lineTo(-2.6, -1.2); c.closePath();      // arma çekirdeği
    c.fillStyle = '#e8f7ff'; c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 1; c.lineJoin = 'round';      // üst kenar ışığı
    c.beginPath(); c.moveTo(H[8] * 0.86, H[9] * 0.86); c.lineTo(H[10] * 0.86, H[11] * 0.86); c.lineTo(H[0] * 0.86, H[1] * 0.86); c.lineTo(H[2] * 0.86, H[3] * 0.86); c.stroke();
  };

  // YARDIMCI DRONLAR: parlayan çekirdek etrafında yörüngede iki minik dron
  function drone(x, y, d) {      // d: 0..1 derinlik (önde 1)
    const s = 0.86 + 0.3 * d;
    c.save(); c.translate(x, y); c.scale(s, s);
    c.strokeStyle = '#06301b'; c.lineWidth = 2.6; c.lineCap = 'round';      // rotor kolları
    c.beginPath(); c.moveTo(-4.2, -1.6); c.lineTo(4.2, -1.6); c.stroke();
    c.strokeStyle = '#d9ffe9'; c.lineWidth = 1.1;
    c.beginPath(); c.moveTo(-4.2, -1.6); c.lineTo(4.2, -1.6); c.stroke();
    ell(0, 0, 2.9, 2.1, 0); fs(lin(0, -2, 0, 2, ['#c8ffe0', '#1fae6a', '#0b5a35']), '#05301b', 1.3);
    c.fillStyle = '#fff'; c.fillRect(-1, -1.1, 2, 0.9);      // vizör
    c.restore();
  }
  D.wing = function (t) {
    const a = t * 2.6, ds = [];
    for (let i = 0; i < 2; i++) { const q = a + i * PI; ds.push([Math.cos(q) * 9.6, Math.sin(q) * 4.2 - 1, (Math.sin(q) + 1) / 2]); }
    c.strokeStyle = 'rgba(160,255,200,0.45)'; c.lineWidth = 1; c.setLineDash([2, 2.4]);      // yörünge izi
    ell(0, -1, 9.6, 4.2, 0); c.stroke(); c.setLineDash([]);
    for (let i = 0; i < 2; i++) if (ds[i][2] < 0.5) drone(ds[i][0], ds[i][1], ds[i][2]);      // arkadakiler
    const p = 1 + 0.08 * Math.sin(t * 6);
    ell(0, 0, 5.6 * p, 5.6 * p, 0); fs(rad(-1.6, -1.8, 0.5, 6.5, ['#f2fff7', '#5fe39f', '#1fae6a', '#0a5232']), '#04301a', 1.7);
    c.fillStyle = 'rgba(255,255,255,0.85)'; ell(-1.8, -2.2, 1.8, 1.1, -0.6); c.fill();
    c.save(); c.globalCompositeOperation = 'lighter'; glow(0, 0, 8, '90,255,160', 0.45); c.restore();
    for (let i = 0; i < 2; i++) if (ds[i][2] >= 0.5) drone(ds[i][0], ds[i][1], ds[i][2]);      // öndekiler
  };

  // MIKNATIS: at nalı, gümüş kutuplar, nabız gibi atan alan yayları ve kıvılcımlar
  D.mag = function (t) {
    c.rotate(0.12 * Math.sin(t * 2.2));
    c.lineCap = 'butt';
    c.beginPath(); c.moveTo(5.6, -7.6); c.lineTo(5.6, 1); c.arc(0, 1, 5.6, 0, PI); c.lineTo(-5.6, -7.6);
    c.strokeStyle = '#2c0619'; c.lineWidth = 7.6; c.stroke();      // kontur
    c.beginPath(); c.moveTo(5.6, -3.4); c.lineTo(5.6, 1); c.arc(0, 1, 5.6, 0, PI); c.lineTo(-5.6, -3.4);
    c.strokeStyle = lin(-8, 0, 8, 0, ['#ff9ad6', '#d0369a', '#6e0f4c']); c.lineWidth = 4.6; c.stroke();
    c.beginPath(); c.arc(0, 1, 5.6, PI * 0.62, PI * 0.95);      // kenar ışığı
    c.strokeStyle = 'rgba(255,225,245,0.85)'; c.lineWidth = 1.2; c.stroke();
    c.strokeStyle = lin(-8, 0, 8, 0, ['#ffffff', '#c9d3e2', '#6d7891']); c.lineWidth = 4.6;      // kutuplar
    c.beginPath(); c.moveTo(-5.6, -7); c.lineTo(-5.6, -3.4); c.moveTo(5.6, -7); c.lineTo(5.6, -3.4); c.stroke();
    c.save(); c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 2; i++) {      // alan yayları yukarı yayılır
      const f = (t * 0.9 + i * 0.5) % 1;
      c.strokeStyle = 'rgba(255,120,210,' + A((1 - f) * 0.9) + ')'; c.lineWidth = 1.4;
      c.beginPath(); c.arc(0, -7, 5.6 + f * 5, PI + 0.35, TAU - 0.35); c.stroke();
    }
    const k = Math.floor(t * 5), ph = t * 5 - k;
    for (let i = 0; i < 2; i++) {
      const r = Math.sin(k * 12.9898 + i * 78.233) * 43758.5453, h = r - Math.floor(r);
      star(-5 + h * 10, -10.5 - h * 2.5, 2.4, Math.sin(ph * PI) * 0.95);
    }
    c.restore();
  };

  // RÜZGÂR KALKANI: bariyer halkası içinde dönen girdap
  D.wd = function (t) {
    ell(0, 0, 9.8, 9.8, 0); c.fillStyle = rad(0, 0, 1, 10, ['#5fe0cc', '#0f6f64', '#073a35']); c.fill();
    c.save(); ell(0, 0, 8.6, 8.6, 0); c.clip();
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (let i = 0; i < 3; i++) {      // klasik rüzgâr çizgileri, uçları kıvrık; ileri geri akar
      const y = (i - 1) * 3.6, d = Math.sin(t * 3 + i * 1.3) * 1.2, x0 = -7 + d + (i === 1 ? -0.8 : 0.8), x1 = (i === 1 ? 4.4 : 2.2) + d;
      c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y);
      if (i !== 1) c.arc(x1, y + (i ? 1.6 : -1.6), 1.6, i ? -PI / 2 : PI / 2, i ? PI * 0.95 : -PI * 0.95, !i);
      else c.quadraticCurveTo(x1 + 3, y, x1 + 3, y - 2);
      c.strokeStyle = 'rgba(3,45,40,0.75)'; c.lineWidth = 3; c.stroke();
      c.strokeStyle = '#ffffff'; c.lineWidth = 1.5; c.stroke();
    }
    c.globalCompositeOperation = 'lighter';      // akan zerreler
    for (let i = 0; i < 3; i++) { const f = (t * 1.1 + i * 0.33) % 1; c.fillStyle = 'rgba(200,255,245,' + A(Math.sin(f * PI) * 0.9) + ')'; c.fillRect(-9 + f * 18, -5.4 + i * 5.4 + 1.8, 2.4, 0.8); }
    c.restore();
    ell(0, 0, 9.8, 9.8, 0);      // bariyer halkası
    c.strokeStyle = '#04241f'; c.lineWidth = 4.6; c.stroke();
    c.strokeStyle = lin(0, -10, 0, 10, ['#9ff5e6', '#17a594', '#0a5e54']); c.lineWidth = 2.6; c.stroke();
    c.save(); c.globalCompositeOperation = 'lighter';
    c.rotate(t * 2);
    c.strokeStyle = 'rgba(190,255,240,0.9)'; c.lineWidth = 1.1; c.lineCap = 'round';
    c.beginPath(); c.arc(0, 0, 9.8, -0.4, 0.5); c.stroke();
    c.beginPath(); c.arc(0, 0, 9.8, PI - 0.4, PI + 0.5); c.stroke();
    c.restore();
  };

  // SÜZÜLME MOTORU: kokpitli süzülme kızağı, altta titreşen iki jet
  D.sk = function (t) {
    c.rotate(-0.22 + 0.06 * Math.sin(t * 2.6));      // burnu kalkık, hafif yalpa
    c.save();      // jetler: önce mavi taban (buzda görünür), sonra 'lighter' öz
    for (let j = 0; j < 2; j++) {      // j=0 mavi taban, j=1 'lighter' beyaz öz
      if (j) c.globalCompositeOperation = 'lighter';
      const w = j ? 2 : 2.4, L0 = 6 + 1.8 * Math.sin(t * 31) - j, L1 = 6 + 1.8 * Math.sin(t * 31 + 1.7) - j * (1 - Math.sin(t * 13));
      c.fillStyle = lin(0, 3, 0, 12, j ? ['rgba(215,250,255,0.95)', 'rgba(90,190,255,0.6)', 'rgba(60,140,255,0)'] : ['rgba(60,160,240,0.9)', 'rgba(60,160,240,0)']);
      c.beginPath(); c.moveTo(-5 - w, 3.2); c.lineTo(-5 + w, 3.2); c.lineTo(-5.6, 4 + L0); c.closePath();
      c.moveTo(3.4 - w, 3.2); c.lineTo(3.4 + w, 3.2); c.lineTo(2.8, 4 + L1); c.closePath(); c.fill();
    }
    const R = 4 + 1.5 * Math.sin(t * 27);
    c.fillStyle = lin(-10, 0, -10 - R, 0, ['rgba(220,250,255,0.95)', 'rgba(80,170,255,0)']);
    c.beginPath(); c.moveTo(-9.6, -3.4); c.lineTo(-9.6, 0); c.lineTo(-10 - R, -1.7); c.closePath(); c.fill();
    c.restore();
    c.beginPath(); c.roundRect(-7, 1, 4, 2.8, 0.8); c.roundRect(1.4, 1, 4, 2.8, 0.8); fs('#2a3446', '#0b111c', 1.1);      // nozullar
    poly([-9.8, -1.4, -8.4, -5.4, 1.4, -5.8, 4.6, -1.4]);      // motor kaportası
    fs(lin(0, -6, 0, -1, ['#c4d2e4', '#5a6f8c', '#2c3a52']), '#0b111c', 1.4);
    poly([-1.2, -5.4, 1.2, -5.6, 3.8, -1.8, 0.6, -1.8]);      // vizör
    c.fillStyle = lin(0, -6, 0, -2, ['#e9fbff', '#5cc6ff']); c.fill();
    c.beginPath();      // ski gövdesi, burun yukarı kıvrık
    c.moveTo(-10.4, -1.8); c.lineTo(5, -1.8); c.quadraticCurveTo(9.4, -2, 11.2, -6.8);
    c.quadraticCurveTo(12.4, 1.6, 5.4, 2.4); c.lineTo(-9, 2.4); c.quadraticCurveTo(-11.2, 2.2, -10.4, -1.8); c.closePath();
    fs(lin(0, -3, 0, 2.6, ['#e6eef8', '#5a6f8c', '#243048']), '#0b111c', 1.6);
    c.fillStyle = '#9fd8ff'; c.fillRect(-8.4, -0.2, 11, 1.1);      // yan şerit
    c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 0.9;      // üst kenar ışığı
    c.beginPath(); c.moveTo(-8.8, -1.3); c.lineTo(5, -1.3); c.quadraticCurveTo(8.4, -1.6, 10.2, -5.2); c.stroke();
    c.save(); c.globalCompositeOperation = 'lighter';
    glow(11, -6.4, 3.2, '180,230,255', 0.6 + 0.4 * Math.sin(t * 7));
    c.restore();
  };

  // ZAMAN YAVAŞLATMA: kum saati akar, dolunca ters döner; çevrede saat çentikleri
  D.tm = function (t) {
    c.save(); c.rotate(t * 0.6);      // saat kadranı çentikleri
    const C = TAU * 10.8;      // 12 çentik = kesik çizgili yay
    c.strokeStyle = 'rgba(160,210,255,0.8)'; c.lineWidth = 2; c.setLineDash([1, C / 12 - 1]);
    c.beginPath(); c.arc(0, 0, 10.8, 0, TAU); c.stroke();
    c.lineWidth = 3.4; c.setLineDash([1.6, C / 4 - 1.6]); c.strokeStyle = 'rgba(200,230,255,0.9)';
    c.beginPath(); c.arc(0, 0, 10.6, 0, TAU); c.stroke();
    c.setLineDash([]); c.restore();
    const P = 3.4, ph = (t % P) / P, run = 0.82, f = Math.min(1, ph / run);
    let rot = 0;
    if (ph > run) { const e = (ph - run) / (1 - run); rot = PI * e * e * (3 - 2 * e); }
    c.rotate(rot);
    const G = function () {
      c.beginPath(); c.moveTo(-5.2, -7); c.lineTo(5.2, -7); c.quadraticCurveTo(5.2, -2, 0.9, 0); c.quadraticCurveTo(5.2, 2, 5.2, 7);
      c.lineTo(-5.2, 7); c.quadraticCurveTo(-5.2, 2, -0.9, 0); c.quadraticCurveTo(-5.2, -2, -5.2, -7); c.closePath();
    };
    G(); c.fillStyle = lin(-5, 0, 5, 0, ['rgba(120,180,255,0.55)', 'rgba(200,230,255,0.35)', 'rgba(40,90,190,0.6)']); c.fill();
    c.save(); G(); c.clip();      // kum
    c.fillStyle = lin(0, -7, 0, 7, ['#fff2c0', '#ffd36a']);
    const top = -6.2 + f * 6.2, bot = 7 - f * 5.8;
    if (f < 1) c.fillRect(-6, top, 12, -top);
    c.beginPath(); c.moveTo(-6, 7); c.lineTo(-6, bot + 1.6); c.quadraticCurveTo(0, bot - 1.8, 6, bot + 1.6); c.lineTo(6, 7); c.closePath(); c.fill();
    if (f < 1) c.fillRect(-0.55, 0, 1.1, bot);      // akan kum ipi
    c.restore();
    G(); c.strokeStyle = '#06183c'; c.lineWidth = 1.5; c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 0.9;      // cam yansıması
    c.beginPath(); c.moveTo(-3.8, -5.6); c.quadraticCurveTo(-3.8, -2.6, -1.8, -1.2); c.stroke();
    c.beginPath(); c.moveTo(-6.6, -7.6); c.lineTo(-6.6, 7.6); c.moveTo(6.6, -7.6); c.lineTo(6.6, 7.6);      // yan direkler
    c.strokeStyle = '#06183c'; c.lineWidth = 2.8; c.stroke();
    c.strokeStyle = '#6fa8f0'; c.lineWidth = 1.2; c.stroke();
    for (let s = -1; s <= 1; s += 2) {      // kapaklar
      c.beginPath(); c.roundRect(-8.4, s * 8.6 - 1.7, 16.8, 3.4, 1.4);
      fs(lin(0, s * 8.6 - 1.7, 0, s * 8.6 + 1.7, ['#9fd0ff', '#2a6fd0', '#123b80']), '#06183c', 1.3);
    }
  };

  // HAYALET: yarı saydam hayalet gemi, dalgalı silik kuyruk, titreyen ışıltı
  D.gh = function (t) {
    const fl = 0.78 + 0.12 * Math.sin(t * 5) + 0.06 * Math.sin(t * 17);
    c.save(); c.globalAlpha = 0.2; c.translate(-3.2 * (0.6 + 0.4 * Math.sin(t * 2)), 0.8);      // iz bırakan silik kopya
    hull(t, false); c.restore();
    c.save(); c.globalAlpha = fl; hull(t, true); c.restore();
    c.save(); c.globalCompositeOperation = 'lighter';
    glow(1.5, -3, 9, '200,215,255', 0.35 * fl);      // içten gelen soluk ışık
    glow(-0.5, 4.6, 5, '150,230,255', 0.8 * fl);      // lomboz ışıkları
    c.restore();
  };
  function hull(t, full) {
    const w = t * 4;
    c.beginPath();      // yelken
    c.moveTo(-0.6, -10.6); c.quadraticCurveTo(7.8, -7, 7.4, 0.6); c.lineTo(5.6, -0.6); c.lineTo(3.6, 0.8); c.lineTo(-0.6, 0.6); c.closePath();
    c.moveTo(-1.8, -8.4); c.quadraticCurveTo(-6.6, -4, -7.4, 0.6); c.lineTo(-1.8, 0.6); c.closePath();
    if (full) fs(lin(0, -11, 0, 1, ['#ffffff', '#eef3ff', '#a9b8de']), '#27325a', 1.3);
    else { c.fillStyle = '#dde8ff'; c.fill(); }
    c.beginPath();      // gövde, alt kenar dalgalı ve siliniyor
    c.moveTo(-10.6, 1.8); c.lineTo(10.6, 1.8); c.lineTo(7.6, 7.2);
    for (let i = 0; i < 4; i++) {
      const x0 = 7.6 - i * 3.8;
      c.quadraticCurveTo(x0 - 1.9, 10.4 + Math.sin(w + i * 1.7) * 1.4, x0 - 3.8, 7.2);
    }
    c.lineTo(-7.6, 7.2); c.closePath();
    if (full) {
      fs(lin(0, 1.8, 0, 11, ['#f4f7ff', '#a9b8de', 'rgba(138,155,196,0.2)']), '#27325a', 1.3);
      c.strokeStyle = '#1b2546'; c.lineWidth = 1.3;      // direk
      c.beginPath(); c.moveTo(-1.2, -11.4); c.lineTo(-1.2, 1.8); c.stroke();
      c.fillStyle = '#1b2546'; c.beginPath(); c.ellipse(-3.4, 4.6, 1.2, 1.2, 0, 0, TAU); c.moveTo(3.6, 4.6); c.ellipse(2.4, 4.6, 1.2, 1.2, 0, 0, TAU); c.fill();
      c.fillStyle = 'rgba(221,232,255,0.95)';      // bayrak
      c.beginPath(); c.moveTo(-1.2, -11.4); c.lineTo(-5.4 - Math.sin(w * 1.5), -10.6 + Math.sin(w * 2) * 0.6); c.lineTo(-1.2, -9.6); c.closePath(); c.fill();
    } else { c.fillStyle = '#b8c6e8'; c.fill(); }
  }

  // YAKIT DOLUMU: bidon, içinde çalkalanan parlak yakıt, kabarcıklar
  D.fu = function (t) {
    c.rotate(0.06 * Math.sin(t * 2.4));
    const B = function () { c.beginPath(); c.roundRect(-7.4, -6.6, 14.8, 16.2, 2.6); };
    c.beginPath(); c.moveTo(-6, -6.6); c.lineTo(-5.4, -9.8); c.lineTo(0.6, -9.8); c.lineTo(1.2, -6.6);      // sap
    c.strokeStyle = '#2e1203'; c.lineWidth = 3.6; c.lineJoin = 'round'; c.stroke();
    c.strokeStyle = '#ff9a3c'; c.lineWidth = 1.6; c.stroke();
    c.beginPath(); c.moveTo(3.4, -6.4); c.lineTo(4.6, -10.6); c.lineTo(7.6, -9.8); c.lineTo(6.4, -6.2); c.closePath();      // ağız
    fs(lin(3, -11, 7, -6, ['#c9d3e2', '#5c6676']), '#2e1203', 1.3);
    B(); c.fillStyle = lin(0, -7, 0, 10, ['#8a3d0c', '#4a1c04']); c.fill();      // boş kısım
    c.save(); B(); c.clip();
    const lv = -0.8 + Math.sin(t * 1.3) * 0.9, tl = Math.sin(t * 3.4) * 1.8;      // çalkalanan seviye
    c.beginPath(); c.moveTo(-8, lv + tl);
    c.bezierCurveTo(-3, lv + tl - 1.6 * Math.sin(t * 5), 3, lv - tl + 1.6 * Math.sin(t * 5), 8, lv - tl);
    c.lineTo(8, 10); c.lineTo(-8, 10); c.closePath();
    c.fillStyle = lin(0, lv - 2, 0, 10, ['#ffe2a6', '#ffba68', '#d26a1a']); c.fill();
    c.strokeStyle = 'rgba(255,248,220,0.95)'; c.lineWidth = 1; c.stroke();
    c.fillStyle = 'rgba(255,250,230,0.85)';
    for (let i = 0; i < 2; i++) { const b = (t * 0.8 + i * 0.5) % 1; ell(-3 + i * 5.5, 9 - b * (9 - lv), 0.9, 0.9, 0); c.fill(); }      // kabarcıklar
    c.strokeStyle = 'rgba(60,20,0,0.35)'; c.lineWidth = 1.4;      // kabartma X
    c.beginPath(); c.moveTo(-4.6, -3.6); c.lineTo(4.6, 6.6); c.moveTo(4.6, -3.6); c.lineTo(-4.6, 6.6); c.stroke();
    c.restore();
    B(); c.strokeStyle = '#2e1203'; c.lineWidth = 1.7; c.stroke();
    c.strokeStyle = 'rgba(255,225,180,0.8)'; c.lineWidth = 1;      // sol kenar ışığı
    c.beginPath(); c.moveTo(-5.6, -4.4); c.lineTo(-5.6, 6.4); c.stroke();
  };

  // GÜÇLENDİRME: dört fişekten artı işareti, nabız gibi atan enerji çekirdeği, ısı titremesi
  function bullet(L, k) {      // +x yönüne bakan fişek; L: uç uzaklığı, k: geri tepme ofseti
    const b = 3.4 + k, m = b + 3.6, e = L + k, w = 2.3, v = 1.95;
    c.beginPath(); c.roundRect(b, -w, m - b + 0.4, w * 2, 0.6);      // pirinç kovan
    fs(lin(0, -w, 0, w, ['#ffffff', '#fff07a', '#ffc21a']), '#7a3000', 1.2);
    c.beginPath(); c.moveTo(b + 1.1, -w + 0.5); c.lineTo(b + 1.1, w - 0.5);      // dip çizgisi
    c.strokeStyle = 'rgba(200,110,0,0.8)'; c.lineWidth = 0.8; c.stroke();
    c.beginPath();      // ogival çekirdek
    c.moveTo(m, -v); c.lineTo(m + 0.6, -v); c.quadraticCurveTo(e - 0.4, -v, e, 0); c.quadraticCurveTo(e - 0.4, v, m + 0.6, v); c.lineTo(m, v); c.closePath();
    fs(lin(0, -v, 0, v, ['#ffffff', '#ffe066', '#ff8a1a', '#ff4d00']), '#7a2400', 1.2);
    c.beginPath(); c.moveTo(m + 0.8, -v + 0.75); c.quadraticCurveTo(e - 1.6, -v + 0.75, e - 0.9, -0.35);      // uç ışığı
    c.strokeStyle = 'rgba(255,255,240,0.9)'; c.lineWidth = 0.7; c.stroke();
  }
  D.pw = function (t) {
    const p = 0.5 + 0.5 * Math.sin(t * 6);
    c.save(); c.globalCompositeOperation = 'lighter';      // ısı titremesi: üst ucun iki yanından yükselen dalgalar
    c.lineCap = 'round';
    for (let i = 0; i < 2; i++) {
      const f = (t * 0.9 + i * 0.5) % 1, x = (i ? 3.4 : -3.4), y = -8.6 - f * 5;
      c.strokeStyle = 'rgba(255,170,80,' + A(Math.sin(f * PI) * 0.6) + ')'; c.lineWidth = 0.9;
      c.beginPath(); c.moveTo(x, y + 2); c.quadraticCurveTo(x + Math.sin(t * 9 + i * 2), y + 1, x, y); c.quadraticCurveTo(x - Math.sin(t * 9 + i * 2), y - 1, x, y - 2); c.stroke();
    }
    c.restore();
    poly([0, -7.4, 7.4, 0, 0, 7.4, -7.4, 0]);      // mermiler arasındaki koyu enerji plakası
    c.lineJoin = 'round'; fs(rad(0, 0, 1, 7.4, ['#ffe27a', '#ff8a1a', '#ff5a00']), '#7a2400', 1.3);
    c.lineJoin = 'round';
    for (let i = 0; i < 4; i++) {      // sırayla tepen mermiler; üstteki daha uzun: bir kademe yukarı
      const ph = (t * 1.6 - i * 0.25) % 1, k = ph < 0.2 ? Math.sin(ph / 0.2 * PI) * 0.9 : 0;
      c.save(); c.rotate(-PI / 2 + i * PI / 2); bullet(i ? 10.8 : 12, k); c.restore();
    }
    const r = 2.6 + 0.5 * p;
    ell(0, 0, 4.4, 4.4, 0); fs('#fff3b0', '#c45a00', 1.2);      // çekirdek yuvası
    c.strokeStyle = '#ffffff'; c.lineWidth = 0.9; ell(0, 0, 3.8, 3.8, 0); c.stroke();
    ell(0, 0, r, r, 0); c.fillStyle = rad(-0.4, -0.5, 0.2, r, ['#ffffff', '#ffffff', '#fff27a', '#ffb31a']); c.fill();
    c.save(); c.globalCompositeOperation = 'lighter';
    glow(0, 0, 14, '255,210,80', 0.55 + 0.35 * p); glow(0, 0, 6, '255,255,220', 0.6 + 0.3 * p);
    star(0, 0, 2.4 + 1.4 * p, 0.45 + 0.45 * p);
    c.restore();
  };

  // ÇİFT PUAN: altın madalyon, kabartma ×2, tırtıklı kenar, kayan parlama, parıltılar
  D.x2 = function (t) {
    c.scale(0.9 + 0.1 * Math.cos(t * 2.2), 1);      // hafif dönen para hissi
    ell(0, 0, 10.2, 10.2, 0); fs(lin(-7, -9, 7, 9, ['#fff6b8', '#ffe14d', '#d9a21b', '#7a4a00']), '#3d2400', 1.8);
    c.save(); c.setLineDash([0.9, 1.4]);      // tırtıklı kenar
    ell(0, 0, 9, 9, 0); c.strokeStyle = 'rgba(90,52,0,0.55)'; c.lineWidth = 1.5; c.stroke();
    c.restore();
    ell(0, 0, 7.4, 7.4, 0); fs(rad(-2, -2.6, 0.5, 9, ['#fff4ac', '#f6ca44', '#cf9516', '#8a5a00']), '#5a3600', 1.2);
    c.beginPath(); c.arc(0, 0, 6.5, PI * 1.05, PI * 1.6);      // iç kenar ışığı
    c.strokeStyle = 'rgba(255,250,215,0.85)'; c.lineWidth = 0.9; c.lineCap = 'round'; c.stroke();
    const G = function () {      // ×2, yolla çizilir (fontsuz)
      c.beginPath();
      c.moveTo(-5.6, -1.4); c.lineTo(-2.2, 2); c.moveTo(-2.2, -1.4); c.lineTo(-5.6, 2);
      c.moveTo(0.1, -1.9); c.arc(2.4, -1.7, 2.3, PI + 0.1, 0.6);
      c.lineTo(-0.1, 4); c.lineTo(5, 4);
    };
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.save(); c.translate(0.4, 0.6); G(); c.strokeStyle = 'rgba(60,32,0,0.55)'; c.lineWidth = 3.4; c.stroke(); c.restore();      // kabartma gölgesi
    G(); c.strokeStyle = '#4a2a00'; c.lineWidth = 3.6; c.stroke();
    c.strokeStyle = lin(0, -4, 0, 4, ['#ffffff', '#fff3b0', '#ffd34a']); c.lineWidth = 1.9; c.stroke();
    c.save(); ell(0, 0, 10.2, 10.2, 0); c.clip();      // kayan parlama bandı
    const s = ((t * 0.5) % 1.8) * 30 - 22;
    c.globalCompositeOperation = 'lighter';
    c.fillStyle = lin(s - 4, -10, s + 4, 10, ['rgba(255,255,255,0)', 'rgba(255,250,220,0.6)', 'rgba(255,255,255,0)']);
    c.fillRect(-11, -11, 22, 22);
    c.restore();
    c.save(); c.globalCompositeOperation = 'lighter';      // yanıp sönen parıltılar
    star(-5.4, -5.6, 2.4, Math.sin(t * 3.3) * 0.9);
    star(6, 4.8, 2, Math.sin(t * 3.3 + 2.2) * 0.9);
    star(5.2, -6.4, 1.6, Math.sin(t * 4.1 + 1) * 0.8);
    c.restore();
  };

  const BASE = { sh: '#5fb0ff', wing: '#45d98f', mag: '#ff5fc4', wd: '#3fd9c0', sk: '#9fb6d6', tm: '#5f9bff', gh: '#c4d2f0', fu: '#ff9a3c', pw: '#ffb31a', x2: '#d9a21b' };
  const RGB = { sh: '140,205,255', wing: '130,255,185', mag: '255,140,220', wd: '150,255,235', sk: '200,220,255', tm: '150,195,255', gh: '230,238,255', fu: '255,195,120', pw: '255,200,60', x2: '255,215,80' };

  window.PICK = {
    has: function (k) { return Object.prototype.hasOwnProperty.call(D, k); },
    draw: function (ctx, k, x, y, t, scale) {
      const f = D[k]; if (!f || !ctx) return;
      const s = scale > 0 ? scale : 1, bob = Math.sin(t * 2.4) * 1.4;
      c = ctx;
      c.save();
      c.translate(x, y); c.scale(s, s);
      back(t, RGB[k], bob);
      c.save(); c.translate(0, bob); f(t);
      c.globalCompositeOperation = 'screen'; c.fillStyle = 'rgba(' + RGB[k] + ',0.22)';      // gövdeyi açık tona çek (koyu tonlar aydınlanır)
      c.beginPath(); c.arc(0, 0, 11.5, 0, TAU); c.fill();
      c.restore();
      ring(t, RGB[k], BASE[k], bob);
      c.restore();
      c = null;
    }
  };
})();
