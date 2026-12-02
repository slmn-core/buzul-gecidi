/* Buzul Geçidi: BUZ KALESİ bonus modu çizimleri (dev altıgen buz blokları, silah modülleri, kristal parçası).
   window.FORT.fmt(n) · drawBlock(ctx, b, x, y, t) · drawShatter(ctx, p, t) · drawModule(ctx, k, x, y, scale=1, width=1) · drawCrystalCoin(ctx, x, y, r, t) · MOD
   b = { r, hp, maxHp, tier 0..9, flash 0..1, mod: null|'dd'|'crit'|'pierce'|'multi'|'chain'|'freeze', boss, seed? }
   Boss bloğu b.r ile çizilir; taç/dikenler r'nin ~%25 dışına taşar (oyun boss'a daha büyük r vermeli).
   Tarz foes.js / pickups.js ile aynı: degrade dolgu, koyu kontur, 'lighter' radyal parıltı, shadowBlur yok. */
(function () {
  'use strict';
  const TAU = Math.PI * 2, PI = Math.PI, S3 = Math.sqrt(3) / 2;
  const OUT = 'rgba(5,12,26,0.9)';
  const FONT = '"Barlow Condensed", "Arial Narrow", "Helvetica Neue", sans-serif';
  let c = null;

  // ---------- sayı biçimi ----------
  const SUF = ['', 'k', 'm', 'b', 't', 'q', 'Q'];
  function suffix(u) {
    if (u < SUF.length) return SUF[u];
    const k = u - SUF.length;      // 0 → aa, 1 → ab … 26 → ba
    return String.fromCharCode(97 + Math.floor(k / 26) % 26) + String.fromCharCode(97 + k % 26);
  }
  function fmt(n) {
    n = +n;
    if (!isFinite(n)) return n > 0 ? '∞' : '0';
    const neg = n < 0; if (neg) n = -n;
    let s;
    if (n < 1000) s = String(Math.floor(n));
    else {
      let u = Math.floor(Math.log10(n) / 3), v = n / Math.pow(1000, u);
      if (v >= 1000) { u++; v /= 1000; }      // log10 yuvarlama payı
      else if (v < 1) { u--; v *= 1000; }
      if (v < 100) {
        const d = Math.floor(v * 10 + 1e-7) / 10;
        s = (d % 1 === 0 ? String(d) : d.toFixed(1).replace('.', ',')) + suffix(u);
      } else s = Math.floor(v + 1e-7) + suffix(u);
    }
    return neg ? '-' + s : s;
  }

  // ---------- yardımcılar ----------
  function A(a) { return (a < 0 ? 0 : a > 1 ? 1 : a).toFixed(3); }
  function cl(v) { return v < 0 ? 0 : v > 255 ? 255 : Math.round(v); }
  function rgb(p, a) { return 'rgba(' + cl(p[0]) + ',' + cl(p[1]) + ',' + cl(p[2]) + ',' + A(a == null ? 1 : a) + ')'; }
  function mix(p, q, k) { return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k]; }
  function mul(p, k) { return [p[0] * k, p[1] * k, p[2] * k]; }
  const WHITE = [255, 255, 255], INK = [6, 14, 34];
  function glow(x, y, r, col, a) {
    if (!(r > 0.2) || !(a > 0.004)) return;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(' + col + ',' + A(a) + ')');
    g.addColorStop(1, 'rgba(' + col + ',0)');
    c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function poly(p) { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); }
  function star(x, y, r, a) {      // dört kollu parıltı ('lighter' içinde)
    if (a <= 0.02) return;
    c.fillStyle = 'rgba(255,255,255,' + A(a) + ')';
    c.beginPath();
    c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r);
    c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r);
    c.fill();
  }

  // dalga bandı renkleri: soluk camgöbeği → turkuaz → mavi → mor → eflatun → altın → kor → zümrüt → kızıl → gümüş
  const TIER = [
    [150, 228, 255], [70, 214, 196], [70, 140, 255], [140, 105, 255], [232, 88, 214],
    [255, 196, 70], [255, 118, 62], [70, 222, 130], [232, 56, 92], [214, 226, 255]
  ];
  function tierCol(k) { k = (k | 0) % TIER.length; return TIER[k < 0 ? k + TIER.length : k]; }

  // altıgen köşeleri (düz tepe): i=0 sağ, 3 sol, 4-5 üst
  const HX = [], HY = [];
  for (let i = 0; i < 6; i++) { HX.push(Math.cos(i * PI / 3)); HY.push(Math.sin(i * PI / 3)); }
  function hexPath(r, ox, oy) {
    c.beginPath(); c.moveTo(ox + HX[0] * r, oy + HY[0] * r);
    for (let i = 1; i < 6; i++) c.lineTo(ox + HX[i] * r, oy + HY[i] * r);
    c.closePath();
  }

  // çatlaklar (birim r, 3 aşama birikimli)
  const CRACK = [
    [[-0.04, 0.0, -0.18, -0.06, -0.26, -0.2, -0.4, -0.18, -0.5, -0.3, -0.72, -0.34], [-0.26, -0.2, -0.22, -0.34, -0.36, -0.5], [-0.04, 0.0, 0.12, 0.08, 0.24, 0.02, 0.42, 0.12]],
    [[0.42, 0.12, 0.48, 0.28, 0.62, 0.3, 0.76, 0.42], [0.48, 0.28, 0.38, 0.44, 0.46, 0.66], [-0.04, 0.0, 0.08, -0.16, 0.06, -0.3, 0.24, -0.4, 0.3, -0.58, 0.44, -0.7]],
    [[-0.04, 0.0, -0.12, 0.18, -0.06, 0.34, -0.2, 0.52, -0.14, 0.66, -0.26, 0.8], [-0.12, 0.18, -0.32, 0.26, -0.44, 0.44, -0.66, 0.48], [-0.5, -0.3, -0.58, -0.1, -0.84, 0.04], [0.24, -0.4, 0.46, -0.36, 0.6, -0.48, 0.8, -0.2]]
  ];

  // ---------- BLOK ----------
  // Durağan gövde (yüzeyler, tabla, kırılma çizgileri, kontur, boss tacı) tier+r+boss başına bir kez
  // ekran dışı tuvale çizilir; her karede tek drawImage. Belge yoksa (node testi) doğrudan çizilir.
  const CK = typeof window !== 'undefined' && window.devicePixelRatio ? Math.min(3, Math.max(2, window.devicePixelRatio)) : 2;
  const bodyCache = {}, iconCache = {};
  function canvas(w, h) {
    if (typeof document === 'undefined' || !document.createElement) return null;
    const cv = document.createElement('canvas'); cv.width = Math.ceil(w); cv.height = Math.ceil(h);
    return cv.getContext ? cv : null;
  }

  function body(r, col, boss) {      // yerel 0,0; c'ye çizer
    const light = mix(col, WHITE, 0.62), dark = mul(col, 0.3);
    c.lineJoin = 'round'; c.lineCap = 'round';
    if (boss) {      // köşe dikenleri + üstte altın taç
      c.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = i * PI / 3, ex = Math.cos(a), ey = Math.sin(a), px = -ey, py = ex, L = r * 1.29;
        c.moveTo(ex * r * 0.9 + px * r * 0.17, ey * r * 0.9 + py * r * 0.17);
        c.lineTo(ex * L, ey * L);
        c.lineTo(ex * r * 0.9 - px * r * 0.17, ey * r * 0.9 - py * r * 0.17);
      }
      const sg = c.createRadialGradient(0, 0, r * 0.9, 0, 0, r * 1.3);
      sg.addColorStop(0, rgb(mul(col, 0.38))); sg.addColorStop(0.55, rgb(mul(col, 0.8))); sg.addColorStop(1, rgb(mix(col, WHITE, 0.8)));
      c.fillStyle = sg; c.fill();
      c.strokeStyle = OUT; c.lineWidth = 1.6; c.stroke();
      const ty = -r * S3;
      poly([-r * 0.42, ty + 2, -r * 0.47, ty - r * 0.21, -r * 0.24, ty - r * 0.08, 0, ty - r * 0.33, r * 0.24, ty - r * 0.08, r * 0.47, ty - r * 0.21, r * 0.42, ty + 2]);
      const gg = c.createLinearGradient(0, ty - r * 0.33, 0, ty + 2);
      gg.addColorStop(0, '#fff3b0'); gg.addColorStop(0.5, '#ffc63a'); gg.addColorStop(1, '#a8610e');
      c.fillStyle = gg; c.fill(); c.strokeStyle = OUT; c.lineWidth = 1.6; c.stroke();
      c.fillStyle = '#ff4d6d';      // taç taşları
      c.beginPath(); c.arc(0, ty - r * 0.12, r * 0.05, 0, TAU); c.arc(-r * 0.3, ty - r * 0.04, r * 0.035, 0, TAU); c.arc(r * 0.3, ty - r * 0.04, r * 0.035, 0, TAU); c.fill();
    }
    // 6 yüzey (dış altıgen → iç tabla), ışık sol üstten
    const ir = r * 0.56, ox = -r * 0.05, oy = -r * 0.07;
    for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 6, m = (i + 0.5) * PI / 3;
      const lum = 0.5 + 0.5 * Math.cos(m + 2.1);
      const fc = lum < 0.5 ? mix(dark, col, lum * 2) : mix(col, light, (lum - 0.5) * 2);
      c.beginPath();
      c.moveTo(HX[i] * r, HY[i] * r); c.lineTo(HX[j] * r, HY[j] * r);
      c.lineTo(ox + HX[j] * ir, oy + HY[j] * ir); c.lineTo(ox + HX[i] * ir, oy + HY[i] * ir);
      c.closePath();
      const fg = c.createLinearGradient(HX[i] * r, HY[i] * r, HX[j] * r, HY[j] * r);      // yüz içinde hafif ışık kayması
      fg.addColorStop(0, rgb(mix(fc, WHITE, 0.12), 0.96)); fg.addColorStop(1, rgb(mul(fc, 0.9), 0.96));
      c.fillStyle = fg; c.fill();
    }
    // iç tabla: derin, yarı saydam buz (sayı burada okunur)
    hexPath(ir, ox, oy);
    const tg = c.createRadialGradient(ox - ir * 0.35, oy - ir * 0.45, ir * 0.1, ox, oy, ir * 1.15);
    tg.addColorStop(0, rgb(mix(col, WHITE, 0.45)));
    tg.addColorStop(0.55, rgb(mul(col, 0.62)));
    tg.addColorStop(1, rgb(mul(col, 0.4)));
    c.fillStyle = tg; c.fill();
    c.strokeStyle = rgb(light, 0.6); c.lineWidth = 1; c.stroke();
    // kenar çizgileri + buz damarları
    c.beginPath();
    for (let i = 0; i < 6; i++) { c.moveTo(HX[i] * r, HY[i] * r); c.lineTo(ox + HX[i] * ir, oy + HY[i] * ir); }
    c.strokeStyle = rgb(light, 0.5); c.lineWidth = 0.9; c.stroke();
    c.beginPath();
    c.moveTo(ox - ir * 0.75, oy - ir * 0.05); c.lineTo(ox - ir * 0.2, oy - ir * 0.62);
    c.moveTo(ox - ir * 0.62, oy + ir * 0.3); c.lineTo(ox + ir * 0.15, oy - ir * 0.55);
    c.moveTo(r * 0.55, r * 0.5); c.lineTo(r * 0.78, r * 0.12);
    c.moveTo(-r * 0.62, r * 0.42); c.lineTo(-r * 0.35, r * 0.62);
    c.strokeStyle = 'rgba(255,255,255,0.28)'; c.lineWidth = 1.2; c.stroke();
    // kırağı noktaları (köşelerde)
    c.fillStyle = 'rgba(245,252,255,0.55)';
    c.beginPath();
    for (let i = 3; i < 6; i++) { const fx = HX[i] * r * 0.8, fy = HY[i] * r * 0.8; c.moveTo(fx + 1.4, fy); c.arc(fx, fy, 1.4, 0, TAU); c.moveTo(fx + 4, fy + 3); c.arc(fx + 3, fy + 3, 0.9, 0, TAU); }
    c.fill();
    // dış kontur + buzlu üst kenar + koyu alt kenar
    hexPath(r, 0, 0);
    c.strokeStyle = OUT; c.lineWidth = 2.2; c.stroke();
    const rr = r * 0.93;
    c.beginPath();
    c.moveTo(HX[3] * rr, HY[3] * rr); c.lineTo(HX[4] * rr, HY[4] * rr); c.lineTo(HX[5] * rr, HY[5] * rr);
    c.strokeStyle = 'rgba(240,252,255,0.8)'; c.lineWidth = 1.6; c.stroke();
    c.beginPath();
    c.moveTo(HX[0] * rr, HY[0] * rr); c.lineTo(HX[1] * rr, HY[1] * rr); c.lineTo(HX[2] * rr, HY[2] * rr);
    c.strokeStyle = rgb(mul(col, 0.55), 0.8); c.lineWidth = 1.2; c.stroke();
  }

  function bodyImage(r, tier, col, boss) {
    const key = tier + '|' + Math.round(r * 2) + '|' + (boss ? 1 : 0);
    if (key in bodyCache) return bodyCache[key];
    const half = r * (boss ? 1.36 : 1.04), cv = canvas(half * 2 * CK, half * 2 * CK);
    let rec = null;
    if (cv) {
      const keep = c; c = cv.getContext('2d');
      c.scale(CK, CK); c.translate(half, half);
      body(r, col, boss);
      c = keep;
      rec = { cv: cv, half: half };
    }
    bodyCache[key] = rec;
    return rec;
  }

  function iconImage(k) {      // buz içindeki modül: durağan, hafif bulanık
    if (k in iconCache) return iconCache[k];
    const S = 12 * CK, a = canvas(S * 2, S * 2);
    let rec = null;
    if (a) {
      const keep = c; c = a.getContext('2d');
      c.translate(S, S); c.scale(CK, CK); badge(k, 0, true);
      c = keep;
      const b2 = canvas(S * 2, S * 2), x = b2.getContext('2d');
      if ('filter' in x) x.filter = 'blur(' + (0.45 * CK).toFixed(2) + 'px)';
      x.drawImage(a, 0, 0);
      if ('filter' in x) { x.filter = 'none'; x.globalAlpha = 0.45; x.drawImage(a, 0, 0); }      // biraz netlik geri
      rec = b2;
    }
    iconCache[k] = rec;
    return rec;
  }

  function drawBlock(ctx, b, x, y, t) {
    c = ctx;
    const r = b.r || 38, tier = b.tier | 0, col = tierCol(tier), fl = b.flash > 0 ? Math.min(1, b.flash) : 0;
    const hpf = b.maxHp > 0 ? Math.max(0, Math.min(1, b.hp / b.maxHp)) : 1;
    const seed = b.seed != null ? b.seed | 0 : (tier * 7 + Math.round(Math.abs(x) * 0.13)) | 0;
    const pul = 0.5 + 0.5 * Math.sin(t * 3 + seed), cs = col[0] + ',' + col[1] + ',' + col[2];
    const ir = r * 0.56, ox = -r * 0.05, oy = -r * 0.07;
    c.save(); c.translate(x, y);
    c.lineJoin = 'round'; c.lineCap = 'round';

    c.globalCompositeOperation = 'lighter';      // arka hale
    glow(0, 0, r * (b.boss ? 1.75 : 1.3), cs, (b.boss ? 0.3 + 0.2 * pul : 0.16) + fl * 0.35);
    c.globalCompositeOperation = 'source-over';

    const img = bodyImage(r, tier, col, !!b.boss);
    if (img) c.drawImage(img.cv, -img.half, -img.half, img.half * 2, img.half * 2);
    else body(r, col, !!b.boss);

    if (b.boss) {      // atan çekirdek
      c.globalCompositeOperation = 'lighter';
      glow(ox, oy, ir * (0.6 + 0.3 * pul), '255,255,255', 0.12 + 0.2 * pul);
      glow(ox, oy, ir * 1.05, cs, 0.22 + 0.3 * pul);
      c.globalCompositeOperation = 'source-over';
    }

    const hasMod = !!(b.mod && ICON[b.mod]);
    if (hasMod) {      // içte donmuş modül + buz buğusu
      const my = oy + ir * 0.5, s = ir / 19;
      const ic = iconImage(b.mod);
      c.globalAlpha = 0.9;
      if (ic) c.drawImage(ic, ox - 12 * s, my - 12 * s, 24 * s, 24 * s);
      else { c.save(); c.translate(ox, my); c.scale(s, s); badge(b.mod, 0, true); c.restore(); }
      c.globalAlpha = 1;
      c.fillStyle = rgb(mix(col, WHITE, 0.7), 0.2);
      c.beginPath(); c.ellipse(ox, my, 12.5 * s, 12 * s, 0, 0, TAU); c.fill();
    }

    // çatlaklar
    const st = hpf < 0.25 ? 3 : hpf < 0.5 ? 2 : hpf < 0.78 ? 1 : 0;
    if (st > 0) {
      c.save(); c.rotate((((seed % 6) + 6) % 6) * PI / 3); c.scale(r, r);
      c.beginPath();
      for (let k = 0; k < st; k++) {
        const L = CRACK[k];
        for (let q = 0; q < L.length; q++) { const p = L[q]; c.moveTo(p[0], p[1]); for (let z = 2; z < p.length; z += 2) c.lineTo(p[z], p[z + 1]); }
      }
      c.strokeStyle = 'rgba(4,12,30,0.7)'; c.lineWidth = 3 / r; c.stroke();
      c.strokeStyle = 'rgba(235,250,255,0.9)'; c.lineWidth = 1 / r; c.stroke();
      c.restore();
      if (st === 3) { hexPath(r, 0, 0); c.fillStyle = 'rgba(6,14,34,0.16)'; c.fill(); }      // son aşama: bulanık, yorgun buz
    }

    // gezinen parıltı + vuruş parlaması
    c.globalCompositeOperation = 'lighter';
    const gp = (t * 0.45 + seed * 0.37) % 3;
    if (gp >= 0 && gp < 1) {
      const vi = 3 + (((seed % 3) + 3) % 3), sa = Math.sin(gp * PI);
      star(HX[vi] * r * 0.84, HY[vi] * r * 0.84, r * 0.2 * sa + 1, 0.9 * sa);
    }
    if (fl > 0) { hexPath(r, 0, 0); c.fillStyle = 'rgba(255,255,255,' + A(fl * 0.5) + ')'; c.fill(); }
    c.globalCompositeOperation = 'source-over';

    // HP sayısı
    const txt = fmt(b.hp), ty = hasMod ? oy - ir * 0.34 : oy + r * 0.02;
    let fs = Math.round(r * (hasMod ? 0.5 : 0.6));
    c.font = '700 ' + fs + 'px ' + FONT;
    const w = c.measureText(txt).width, maxW = ir * 1.62;
    if (w > maxW) { fs = Math.max(8, Math.floor(fs * maxW / w)); c.font = '700 ' + fs + 'px ' + FONT; }
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.strokeStyle = 'rgba(4,10,24,0.95)'; c.lineWidth = Math.max(2.5, fs * 0.2);
    c.strokeText(txt, ox, ty);
    c.fillStyle = fl > 0.3 ? '#fffbe0' : '#ffffff';
    c.fillText(txt, ox, ty);
    c.restore();
  }

  // ---------- buz kırıkları ----------
  function drawShatter(ctx, p, t) {
    c = ctx;
    const a = p.life == null ? 1 : Math.max(0, Math.min(1, p.life));
    if (a <= 0.01) return;
    const col = tierCol(p.tier || 0), s = p.size || 5;
    c.save(); c.translate(p.x, p.y); c.rotate(p.rot || 0); c.globalAlpha = a;
    poly([0, -s, s * 0.62, s * 0.2, s * 0.1, s * 0.78, -s * 0.55, s * 0.32]);
    const g = c.createLinearGradient(-s * 0.4, -s, s * 0.4, s);
    g.addColorStop(0, rgb(mix(col, WHITE, 0.8))); g.addColorStop(1, rgb(mul(col, 0.6)));
    c.fillStyle = g; c.fill();
    c.strokeStyle = 'rgba(6,16,36,0.7)'; c.lineWidth = 0.8; c.stroke();
    c.globalCompositeOperation = 'lighter';
    c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = 0.7;
    c.beginPath(); c.moveTo(0, -s * 0.8); c.lineTo(s * 0.05, s * 0.45); c.stroke();
    c.restore();
  }

  // ---------- modüller ----------
  const MODC = { dd: '255,118,56', crit: '255,204,52', pierce: '84,226,136', multi: '78,170,255', chain: '186,116,255', freeze: '130,226,255' };
  function rgbS(s) { return s.split(',').map(Number); }

  function bullet(x, y, w, h) {      // yukarı bakan mermi kapsülü
    c.beginPath();
    c.moveTo(x - w, y + h); c.lineTo(x - w, y - h + w * 1.2);
    c.quadraticCurveTo(x - w, y - h - w * 0.5, x, y - h - w * 0.9);
    c.quadraticCurveTo(x + w, y - h - w * 0.5, x + w, y - h + w * 1.2);
    c.lineTo(x + w, y + h); c.closePath();
  }
  function fo(fill, lw) { c.fillStyle = fill; c.fill(); c.strokeStyle = OUT; c.lineWidth = lw || 1.2; c.stroke(); }
  function dbl(path, lw, col) {      // koyu alt çizgi + açık üst çizgi
    path(); c.strokeStyle = OUT; c.lineWidth = lw + 1.8; c.stroke();
    c.strokeStyle = col; c.lineWidth = lw; c.stroke();
  }

  const ICON = {
    dd: function () {
      bullet(-2.8, 1.2, 2.5, 5.6); fo('#ffd9a0');
      bullet(2.6, -0.8, 2.5, 5.6); fo('#fff4dc');
      c.font = '700 7.5px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.strokeStyle = OUT; c.lineWidth = 2.4; c.strokeText('×2', 4.4, 6.6);
      c.fillStyle = '#fff36a'; c.fillText('×2', 4.4, 6.6);
    },
    crit: function (t) {
      c.beginPath();
      for (let i = 0; i < 16; i++) {
        const a = i * PI / 8 + t * 0.6, rr = i % 2 ? 3.1 : 8.4;
        if (i) c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else c.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      c.closePath(); fo('#fff2a8', 1);
      dbl(function () {
        c.beginPath(); c.arc(0, 0, 4.6, 0, TAU);
        c.moveTo(0, -7.8); c.lineTo(0, -3); c.moveTo(0, 7.8); c.lineTo(0, 3);
        c.moveTo(-7.8, 0); c.lineTo(-3, 0); c.moveTo(7.8, 0); c.lineTo(3, 0);
      }, 1.3, '#ff3b3b');
    },
    pierce: function () {
      c.beginPath(); c.rect(-7, -3.6, 14, 2.6); c.rect(-7, 2.6, 14, 2.6); fo('#bfe9d0', 1);
      dbl(function () { c.beginPath(); c.moveTo(0, 9); c.lineTo(0, -4); }, 1.8, '#ffffff');
      poly([0, -9.5, 3.6, -3.6, -3.6, -3.6]); fo('#ffffff', 1.1);
    },
    multi: function () {
      for (let i = -1; i <= 1; i++) {
        c.save(); c.translate(0, 8); c.rotate(i * 0.46);
        c.beginPath(); c.moveTo(0, -2.2); c.lineTo(0, 0.6);
        c.strokeStyle = 'rgba(220,240,255,0.75)'; c.lineWidth = 1.2; c.stroke();      // iz
        bullet(0, -9, 1.7, 4.2); fo(i ? '#cfe8ff' : '#ffffff', 1.1);
        c.restore();
      }
    },
    chain: function (t) {
      const j = Math.sin(t * 17) * 0.8;
      dbl(function () {
        c.beginPath(); c.moveTo(-6.5, -6); c.lineTo(-1.5, -3.5 + j); c.lineTo(-3.4, 0.6); c.lineTo(2.6, -0.4 - j); c.lineTo(0.8, 3.8); c.lineTo(6.5, 6);
      }, 1.9, '#fff7a0');
      c.beginPath(); c.arc(-6.5, -6, 2.1, 0, TAU); c.moveTo(8.6, 6); c.arc(6.5, 6, 2.1, 0, TAU); fo('#ffffff', 1);
    },
    freeze: function (t) {
      c.save(); c.rotate(t * 0.4);
      dbl(function () {
        c.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = i * PI / 3, ex = Math.cos(a), ey = Math.sin(a), bx = ex * 5, by = ey * 5;
          c.moveTo(0, 0); c.lineTo(ex * 8.4, ey * 8.4);
          c.moveTo(bx + Math.cos(a + 0.9) * 2.8, by + Math.sin(a + 0.9) * 2.8); c.lineTo(bx, by); c.lineTo(bx + Math.cos(a - 0.9) * 2.8, by + Math.sin(a - 0.9) * 2.8);
        }
      }, 1.3, '#ffffff');
      c.restore();
    }
  };

  // rozet: renkli disk + simge (yerel 0,0, yarıçap 11)
  function badge(k, t, iced) {
    const s = MODC[k] || '200,220,255', p = rgbS(s);
    c.beginPath(); c.arc(0, 0, 11, 0, TAU);
    const g = c.createRadialGradient(-3.5, -4.5, 1, 0, 0, 12);
    g.addColorStop(0, rgb(mix(p, WHITE, 0.5))); g.addColorStop(0.6, rgb(mul(p, 0.62))); g.addColorStop(1, rgb(mul(p, 0.28)));
    c.fillStyle = g; c.fill();
    c.strokeStyle = OUT; c.lineWidth = 1.8; c.stroke();
    if (!iced) { c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 0.9; c.beginPath(); c.arc(0, 0, 9.2, PI * 1.05, PI * 1.7); c.stroke(); }
    c.lineJoin = 'round'; c.lineCap = 'round';
    ICON[k](t);
  }

  function drawModule(ctx, k, x, y, scale, width = 1) {
    c = ctx;
    if (!ICON[k]) return;
    const s = scale || 1;
    c.save(); c.translate(x, y); c.scale(s, s);
    c.save(); c.globalCompositeOperation = 'lighter';
    glow(0, 0, 17, MODC[k], 0.32);
    c.restore();
    c.scale(width, 1);
    badge(k, 0, false);
    c.restore();
  }

  // ---------- kristal parçası (para) ----------
  function drawCrystalCoin(ctx, x, y, r, t) {
    c = ctx;
    r = r || 8;
    const pul = 0.5 + 0.5 * Math.sin(t * 3.2 + x * 0.05);
    c.save(); c.translate(x, y); c.lineJoin = 'round';
    c.save(); c.globalCompositeOperation = 'lighter'; glow(0, 0, r * 2, '150,200,255', 0.25 + 0.2 * pul); c.restore();
    const P = [0, -r, r * 0.66, -r * 0.3, r * 0.48, r * 0.5, 0, r, -r * 0.48, r * 0.5, -r * 0.66, -r * 0.3];
    poly(P); c.fillStyle = '#5a3fd0'; c.fill();
    poly([0, -r, -r * 0.66, -r * 0.3, -r * 0.48, r * 0.5, 0, r, 0, -r * 0.05]); c.fillStyle = '#9fe8ff'; c.fill();      // sol yüz
    poly([0, -r, r * 0.66, -r * 0.3, 0, -r * 0.05]); c.fillStyle = '#e2f8ff'; c.fill();      // üst sağ
    poly([0, -r * 0.05, r * 0.66, -r * 0.3, r * 0.48, r * 0.5, 0, r]); c.fillStyle = '#7a62ee'; c.fill();      // sağ yüz
    poly(P); c.strokeStyle = OUT; c.lineWidth = Math.max(1, r * 0.16); c.stroke();
    c.globalCompositeOperation = 'lighter';
    star(-r * 0.25, -r * 0.45, r * (0.35 + 0.35 * pul), 0.4 + 0.5 * pul);
    c.restore();
  }

  window.FORT = {
    fmt: fmt,
    drawBlock: drawBlock,
    drawShatter: drawShatter,
    drawModule: drawModule,
    drawCrystalCoin: drawCrystalCoin,
    TIER: TIER,
    MOD: {
      dd: { name: 'ÇİFT HASAR', desc: '10 sn ×2 hasar' },
      crit: { name: 'KRİTİK', desc: '%25 ihtimalle ×5' },
      pierce: { name: 'DELİCİ', desc: 'Arkadaki bloğu da deler' },
      multi: { name: 'ÇOKLU ATIŞ', desc: '+2 namlu' },
      chain: { name: 'ZİNCİR', desc: 'Yandakilere sıçrar' },
      freeze: { name: 'DONDURUCU', desc: 'İniş 5 sn durur' }
    }
  };
})();
