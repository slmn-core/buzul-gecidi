/* Buzul Geçidi — açılış çizgi romanı (ilk açılışta ~26 sn).
   Saf Canvas 2D, kütüphane ve görsel dosya yok. Mantıksal tuval 360×640.
   window.INTRO = {
     duration,                       // saniye
     draw(ctx, t, ui) -> bool        // t anındaki kareyi çizer; bitince true
     panelAt(t) -> index             // 0..5
     nextPanelTime(t) -> saniye      // dokununca atlanacak zaman
   }
   ui = { W, H, FONT, text, COS? }  — COS yoksa window.COS, o da yoksa basit yedek çizim. */
(function () {
  'use strict';
  const TAU = Math.PI * 2;
  const STARTS = [0, 4, 8, 12, 16, 20];      // pano başlangıçları
  const LOGO_T = 22.7;                       // logo damgası (6. pano içinde)
  const DURATION = 25.8;
  const PW = 320, PH = 480;                  // pano iç ölçüsü
  const TILT = [-2.2, 1.8, -1.4, 2.4, -2.0, 1.2];
  const ENTER = ['zoom', 'right', 'left', 'zoom', 'up', 'zoom'];
  const INK = '#07090f', CAP = '#ffd83a', BUB = '#fff4b0';
  let FONT = '"Barlow Condensed", "Arial Narrow", sans-serif';

  /* ---------- yardımcılar ---------- */
  const clamp = (v, a, b) => Math.max(a === undefined ? 0 : a, Math.min(b === undefined ? 1 : b, v));
  const fract = (v) => v - Math.floor(v);
  const mod = (a, m) => ((a % m) + m) % m;
  const eOutC = (x) => 1 - Math.pow(1 - clamp(x), 3);
  const eInOut = (x) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(x));
  function eBack(x) { x = clamp(x); const c = 1.70158, c3 = c + 1; return 1 + c3 * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); }
  function rng(seed) {
    return function () {
      seed = (seed + 0x6D2B79F5) | 0; let q = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      q = (q + Math.imul(q ^ (q >>> 7), 61 | q)) ^ q; return ((q ^ (q >>> 14)) >>> 0) / 4294967296;
    };
  }
  const hash = (n) => fract(Math.sin(n * 12.9898 + 78.233) * 43758.5453);
  function lg(ctx, x0, y0, x1, y1, s) { const g = ctx.createLinearGradient(x0, y0, x1, y1); for (let i = 0; i < s.length; i += 2) g.addColorStop(s[i], s[i + 1]); return g; }
  function rg(ctx, x0, y0, r0, x1, y1, r1, s) { const g = ctx.createRadialGradient(x0, y0, r0, x1, y1, r1); for (let i = 0; i < s.length; i += 2) g.addColorStop(s[i], s[i + 1]); return g; }
  function poly(ctx, a) { ctx.beginPath(); ctx.moveTo(a[0], a[1]); for (let i = 2; i < a.length; i += 2) ctx.lineTo(a[i], a[i + 1]); ctx.closePath(); }
  function font(ctx, size, w) { ctx.font = (w || 700) + ' ' + size + 'px ' + FONT; }
  function circle(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); }

  /* ---------- sabit rastgele veriler ---------- */
  const R = rng(7);
  const STARS = []; for (let i = 0; i < 90; i++) STARS.push({ x: R(), y: R(), s: 0.6 + R() * 1.6, g: i % 3 });
  const FLAKES = []; for (let i = 0; i < 80; i++) FLAKES.push({ x: R(), y: R(), s: 0.7 + R() * 1.9, v: 0.5 + R(), p: R() * TAU });
  const CRYST = [];        // donma kristalleri: kenar noktası + içe yön
  for (let i = 0; i < 22; i++) {
    const side = i % 4, k = R(); let x, y, a;
    if (side === 0) { x = k * PW; y = -4; a = Math.PI / 2; }
    else if (side === 1) { x = PW + 4; y = k * PH; a = Math.PI; }
    else if (side === 2) { x = k * PW; y = PH + 4; a = -Math.PI / 2; }
    else { x = -4; y = k * PH; a = 0; }
    const corner = (k < 0.18 || k > 0.82) ? 1.6 : 1;
    CRYST.push({ x: x, y: y, a: a + (R() - 0.5) * 0.9, len: (30 + R() * 50) * corner });
  }
  const CRACKS = [];       // logo damgasında buz çatlakları
  for (let i = 0; i < 9; i++) {
    let a = i * TAU / 9 + R() * 0.4, x = 160, y = 240; const pts = [x, y];
    for (let k = 0; k < 7; k++) { a += (R() - 0.5) * 0.8; const l = 26 + R() * 30; x += Math.cos(a) * l; y += Math.sin(a) * l; pts.push(x, y); }
    CRACKS.push(pts);
  }

  /* ---------- yarım ton (halftone) dokuları: bir kez üretilir, drawImage ile basılır ---------- */
  const SPR = {};
  function sprite(kind, color) {
    const key = kind + color;
    if (SPR[key] !== undefined) return SPR[key];
    let c = null;
    try { c = document.createElement('canvas'); } catch (e) { c = null; }
    if (!c || !c.getContext) { SPR[key] = null; return null; }
    const S = kind === 'rad' ? 256 : 192; c.width = S * 2; c.height = S * 2;
    const g = c.getContext('2d'); g.scale(2, 2); g.fillStyle = color; g.beginPath();
    const st = 7;
    for (let yy = 0, row = 0; yy <= S + st; yy += st * 0.866, row++) {
      for (let xx = (row % 2 ? st / 2 : 0); xx <= S + st; xx += st) {
        let k;
        if (kind === 'lin') k = yy / S;
        else k = clamp((Math.hypot(xx - S / 2, yy - S / 2) - S * 0.2) / (S * 0.34));
        const r = st * 0.64 * Math.pow(k, 1.15); if (r < 0.3) continue;
        g.moveTo(xx + r, yy); g.arc(xx, yy, r, 0, TAU);
      }
    }
    g.fill(); SPR[key] = c; return c;
  }
  function ht(ctx, kind, color, x, y, w, h, alpha) {
    const s = sprite(kind, color); if (!s) return;
    const a0 = ctx.globalAlpha; ctx.globalAlpha = a0 * alpha; ctx.drawImage(s, x, y, w, h); ctx.globalAlpha = a0;
  }

  /* ---------- çizgi roman öğeleri ---------- */
  function caption(ctx, lines, x, y, o) {
    const a = o.a; if (a <= 0) return;
    const pad = o.pad || 9;
    const sizes = lines.map(function (_, i) { return (o.sizes && o.sizes[i]) || o.size || 20; });
    let mw = 0, h = pad * 2;
    for (let i = 0; i < lines.length; i++) { font(ctx, sizes[i]); mw = Math.max(mw, ctx.measureText(lines[i]).width); h += sizes[i] * 1.0; }
    const w = mw + pad * 2 + 2;
    const cx = o.left ? x + w / 2 : (o.right ? x - w / 2 : x);
    const s = a < 1 ? 0.55 + 0.45 * eBack(a) : 1;
    ctx.save(); ctx.translate(cx, y); ctx.rotate(o.rot || 0); ctx.scale(s, s);
    ctx.globalAlpha = Math.min(1, a * 2.5) * (o.alpha === undefined ? 1 : o.alpha);
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(-w / 2 + 4, -h / 2 + 5, w, h);
    ctx.fillStyle = o.bg || CAP; ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.strokeRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = o.color || '#12100a'; ctx.textAlign = o.center ? 'center' : 'left'; ctx.textBaseline = 'middle';
    let yy = -h / 2 + pad;
    for (let i = 0; i < lines.length; i++) {
      font(ctx, sizes[i]); yy += sizes[i] * 0.5;
      ctx.fillText(lines[i], o.center ? 0 : -w / 2 + pad + 1, yy + sizes[i] * 0.06);
      yy += sizes[i] * 0.5;
    }
    ctx.restore();
  }
  function burst(ctx, x, y, r1, r2, n, rot, fill) {
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const r = i % 2 ? r1 : r2 * (0.85 + 0.15 * hash(i * 3.1)), a = rot + i * Math.PI / n;
      if (i) ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); else ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  }
  function sfx(ctx, str, x, y, size, rot, a, c1, c2) {
    if (a <= 0) return;
    const s = a < 1 ? 1.9 - 0.9 * eBack(a) : 1;
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s); ctx.transform(1, 0, -0.18, 1, 0, 0);
    ctx.globalAlpha = Math.min(1, a * 3);
    font(ctx, size, 700); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    ctx.lineWidth = size * 0.26; ctx.strokeStyle = INK;
    ctx.strokeText(str, size * 0.07, size * 0.09);
    ctx.strokeText(str, 0, 0);
    ctx.fillStyle = lg(ctx, 0, -size * 0.45, 0, size * 0.45, [0, c1, 1, c2]); ctx.fillText(str, 0, 0);
    ctx.restore();
  }
  function snow(ctx, t, w, h, n, fall, wind, alpha, size, color) {
    ctx.fillStyle = color || '#ffffff'; const a0 = ctx.globalAlpha; ctx.globalAlpha = a0 * alpha; ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const f = FLAKES[i], d = f.s * size;
      const y = mod(f.y * (h + 20) + t * fall * f.v, h + 20) - 10;
      const x = mod(f.x * w + t * wind * f.v + Math.sin(t * 1.3 + f.p) * 7, w);
      ctx.rect(x, y, d, d);
    }
    ctx.fill(); ctx.globalAlpha = a0;
  }
  function stars(ctx, u, n, w, h, dx, base) {
    for (let g = 0; g < 3; g++) {
      ctx.fillStyle = 'rgba(235,245,255,' + (base * (0.55 + 0.45 * Math.sin(u * 2.3 + g * 2.1))).toFixed(3) + ')';
      ctx.beginPath();
      for (let i = g; i < n; i += 3) { const s = STARS[i]; ctx.rect(mod(s.x * w + dx * s.s, w), s.y * h, s.s, s.s); }
      ctx.fill();
    }
  }

  /* ================= PANO 1 · Kriyo-7 ================= */
  function ring(ctx, cx, cy, front) {
    const a0 = front ? 0 : Math.PI, a1 = front ? Math.PI : TAU, rot = -0.32;
    const L = [[182, 2.5, INK], [176, 7, 'rgba(150,210,255,0.6)'], [161, 4, 'rgba(235,248,255,0.92)'],
      [147, 9, 'rgba(110,170,230,0.5)'], [130, 3, 'rgba(205,235,255,0.7)'], [125, 2, INK]];
    for (let i = 0; i < L.length; i++) {
      ctx.beginPath(); ctx.ellipse(cx, cy, L[i][0], L[i][0] * 0.25, rot, a0, a1);
      ctx.lineWidth = L[i][1]; ctx.strokeStyle = L[i][2]; ctx.stroke();
    }
  }
  function scene1(ctx, u) {
    ctx.fillStyle = lg(ctx, 0, 0, 0, PH, [0, '#040815', 0.55, '#0d1838', 1, '#28143f']); ctx.fillRect(0, 0, PW, PH);
    ctx.fillStyle = rg(ctx, 255, 90, 0, 255, 90, 180, [0, 'rgba(130,70,210,0.38)', 1, 'rgba(130,70,210,0)']); ctx.fillRect(0, 0, PW, PH);
    ctx.fillStyle = rg(ctx, 40, 410, 0, 40, 410, 210, [0, 'rgba(40,170,210,0.28)', 1, 'rgba(40,170,210,0)']); ctx.fillRect(0, 0, PW, PH);
    stars(ctx, u, 90, PW, PH, -u * 4, 0.9);
    // uzak güneş
    ctx.fillStyle = rg(ctx, 292, 34, 0, 292, 34, 60, [0, 'rgba(255,250,225,0.95)', 0.12, 'rgba(255,230,170,0.6)', 1, 'rgba(255,200,120,0)']);
    ctx.fillRect(232, -26, 120, 120);

    const cx = 165, cy = 248, PR = 98, k = 1 + 0.08 * eInOut(u / 4.4);
    ctx.save(); ctx.translate(cx, cy); ctx.scale(k, k); ctx.translate(-cx, -cy);
    // ay
    circle(ctx, 50, 112, 15); ctx.fillStyle = rg(ctx, 45, 106, 2, 50, 112, 16, [0, '#e4ecf5', 1, '#7d8ea6']); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
    ctx.fillStyle = 'rgba(60,75,100,0.55)'; ctx.beginPath(); ctx.arc(46, 110, 3.4, 0, TAU); ctx.moveTo(58, 117); ctx.arc(55, 117, 2.6, 0, TAU); ctx.fill();

    ring(ctx, cx, cy, false);
    circle(ctx, cx, cy, PR);
    ctx.fillStyle = rg(ctx, cx - 36, cy - 42, 6, cx, cy, PR, [0, '#ffffff', 0.25, '#d2efff', 0.62, '#73b3e0', 1, '#22508a']); ctx.fill();
    ctx.save(); ctx.clip();
    ctx.translate(cx, cy); ctx.rotate(-0.32);
    const B = [[-58, 9, 'rgba(255,255,255,0.4)'], [-22, 6, 'rgba(40,100,160,0.28)'], [12, 12, 'rgba(255,255,255,0.24)'], [46, 7, 'rgba(30,80,140,0.32)'], [76, 10, 'rgba(255,255,255,0.2)']];
    for (let i = 0; i < B.length; i++) { ctx.beginPath(); ctx.ellipse(Math.sin(u * 0.4 + i) * 6, B[i][0], PR * 1.25, B[i][1], 0, 0, TAU); ctx.fillStyle = B[i][2]; ctx.fill(); }
    ctx.beginPath(); ctx.ellipse(-30 + u * 7, 30, 16, 6, 0, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fill();      // fırtına
    ctx.beginPath(); ctx.ellipse(0, -PR * 0.92, PR * 0.62, 18, 0, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fill();  // kutup başlığı
    ctx.rotate(0.32);
    ctx.strokeStyle = 'rgba(30,70,120,0.45)'; ctx.lineWidth = 1.3; ctx.beginPath();      // buz çatlakları
    ctx.moveTo(-60, -10); ctx.lineTo(-38, 4); ctx.lineTo(-30, 26); ctx.moveTo(-38, 4); ctx.lineTo(-14, 0);
    ctx.moveTo(10, -50); ctx.lineTo(24, -30); ctx.lineTo(48, -26); ctx.stroke();
    ctx.fillStyle = lg(ctx, -PR, -PR, PR, PR, [0, 'rgba(4,8,24,0)', 0.48, 'rgba(4,8,24,0.12)', 1, 'rgba(4,8,24,0.88)']); ctx.fillRect(-PR, -PR, PR * 2, PR * 2);
    ctx.rotate(-Math.PI / 4); ht(ctx, 'lin', '#020614', -PR * 1.3, -PR * 0.15, PR * 2.6, PR * 1.3, 0.6);
    ctx.restore();
    circle(ctx, cx, cy, PR); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, PR - 4, Math.PI * 0.98, Math.PI * 1.6); ctx.lineWidth = 2.4; ctx.strokeStyle = 'rgba(230,248,255,0.8)'; ctx.stroke();
    ring(ctx, cx, cy, true);
    // pırıltılar
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6; ctx.beginPath();
    const SP = [[300, 210], [40, 300], [250, 300], [120, 150]];
    for (let i = 0; i < 4; i++) {
      const s = 3 + 5 * Math.max(0, Math.sin(u * 2.6 + i * 1.7)); const p = SP[i];
      ctx.moveTo(p[0] - s, p[1]); ctx.lineTo(p[0] + s, p[1]); ctx.moveTo(p[0], p[1] - s); ctx.lineTo(p[0], p[1] + s);
    }
    ctx.stroke();
    ctx.restore();

    // sıcaklık etiketi
    const ta = clamp((u - 1.3) / 0.3);
    if (ta > 0) {
      ctx.save(); ctx.globalAlpha = ta;
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(228, 184); ctx.lineTo(258, 128); ctx.stroke();
      circle(ctx, 228, 184, 3.5); ctx.fillStyle = '#ffffff'; ctx.fill();
      ctx.restore();
      caption(ctx, ['−218°C'], 262, 116, { a: ta, size: 22, bg: '#ffffff', color: '#1a5fa8', rot: 0.04, pad: 6, center: true });
    }
  }
  function fg1(ctx, u) {
    caption(ctx, ['KRİYO-7.', 'GALAKSİNİN EN SOĞUK DÜNYASI.'], -8, 410, { a: clamp((u - 0.45) / 0.3), sizes: [36, 21], rot: -0.025, left: true, pad: 10 });
  }

  /* ================= PANO 2 · Kubbeli üsler ================= */
  const DOFF = [1.35, 2.15, 2.85];
  function domeLight(u, i) {
    const off = DOFF[i];
    if (u < off - 0.55) return 1;
    if (u < off) return (Math.sin(u * 47 + i * 3) + Math.sin(u * 31 + i)) > 0.25 ? 1 : 0.15;
    return 0.04;
  }
  function dome(ctx, x, y, r, L, u, i) {
    if (L > 0.05) {
      ctx.fillStyle = rg(ctx, x, y, 0, x, y, r * 1.9, [0, 'rgba(255,170,80,' + (0.4 * L).toFixed(3) + ')', 1, 'rgba(255,170,80,0)']);
      ctx.fillRect(x - r * 1.9, y - r * 1.9, r * 3.8, r * 3.8);
    }
    ctx.fillStyle = '#34445c'; ctx.fillRect(x - r - 7, y - 3, 2 * r + 14, 12); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.strokeRect(x - r - 7, y - 3, 2 * r + 14, 12);
    ctx.beginPath(); ctx.arc(x, y, r, Math.PI, TAU); ctx.closePath();
    ctx.fillStyle = lg(ctx, x - r, y - r, x + r, y, [0, '#a7d6f2', 1, '#2b5786']); ctx.fill();
    if (L > 0.05) { ctx.fillStyle = rg(ctx, x, y - r * 0.15, 2, x, y, r, [0, 'rgba(255,205,115,' + (0.9 * L).toFixed(3) + ')', 1, 'rgba(255,140,60,' + (0.18 * L).toFixed(3) + ')']); ctx.fill(); }
    ctx.save(); ctx.clip();
    // içerideki siluetler
    ctx.fillStyle = L > 0.05 ? 'rgba(90,40,10,0.55)' : 'rgba(10,20,40,0.5)';
    ctx.fillRect(x - r * 0.55, y - r * 0.35, r * 0.3, r * 0.35); ctx.fillRect(x + r * 0.1, y - r * 0.5, r * 0.22, r * 0.5);
    ctx.strokeStyle = 'rgba(10,25,45,0.6)'; ctx.lineWidth = 1.4; ctx.beginPath();
    const M = [0.38, 0.74];
    for (let m = 0; m < 2; m++) { ctx.moveTo(x - r * M[m], y); ctx.ellipse(x, y, r * M[m], r, 0, Math.PI, TAU); }
    ctx.moveTo(x, y - r); ctx.lineTo(x, y);
    const H = [0.36, 0.7];
    for (let m = 0; m < 2; m++) { const yy = y - r * H[m], hw = Math.sqrt(1 - H[m] * H[m]) * r; ctx.moveTo(x - hw, yy); ctx.lineTo(x + hw, yy); }
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.beginPath(); ctx.ellipse(x - r * 0.45, y - r * 0.6, r * 0.11, r * 0.28, 0.6, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.beginPath(); ctx.arc(x, y, r + 1.5, Math.PI * 1.2, Math.PI * 1.8); ctx.arc(x, y - r * 0.12, r * 0.86, Math.PI * 1.76, Math.PI * 1.24, true); ctx.closePath();
    ctx.fillStyle = '#f2f8ff'; ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, r, Math.PI, TAU); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
    // taban pencereleri
    ctx.fillStyle = L > 0.5 ? '#ffd27a' : (L > 0.05 ? '#a87a3a' : '#16243a'); ctx.beginPath();
    const n = Math.floor(r / 9);
    for (let k = 0; k < n; k++) ctx.rect(x - r + 4 + k * ((2 * r - 8) / n), y + 1, 5, 4);
    ctx.fill();
    // anten + kırmızı ışık
    const ax = x + r * 0.35, ay = y - r * 0.93;
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax + 2, ay - 18); ctx.stroke();
    if (L > 0.05 && Math.sin(u * 6 + i * 2) > 0) { circle(ctx, ax + 2, ay - 19, 2.6); ctx.fillStyle = '#ff4a3a'; ctx.fill(); }
  }
  function frost(ctx, f) {
    if (f <= 0) return;
    const w = 46 * f, c = 'rgba(225,245,255,';
    ctx.fillStyle = lg(ctx, 0, 0, w, 0, [0, c + '0.62)', 1, c + '0)']); ctx.fillRect(0, 0, w, PH);
    ctx.fillStyle = lg(ctx, PW, 0, PW - w, 0, [0, c + '0.62)', 1, c + '0)']); ctx.fillRect(PW - w, 0, w, PH);
    ctx.fillStyle = lg(ctx, 0, 0, 0, w, [0, c + '0.62)', 1, c + '0)']); ctx.fillRect(0, 0, PW, w);
    ctx.fillStyle = lg(ctx, 0, PH, 0, PH - w, [0, c + '0.62)', 1, c + '0)']); ctx.fillRect(0, PH - w, PW, w);
    ctx.beginPath();
    for (let i = 0; i < CRYST.length; i++) {
      const q = CRYST[i], L = q.len * f; if (L < 3) continue;
      const ca = Math.cos(q.a), sa = Math.sin(q.a);
      ctx.moveTo(q.x, q.y); ctx.lineTo(q.x + ca * L, q.y + sa * L);
      for (let k = 1; k <= 3; k++) {
        const p = k / 4, bx = q.x + ca * L * p, by = q.y + sa * L * p, bl = L * (0.46 - 0.1 * k);
        for (let s = -1; s <= 1; s += 2) { const b = q.a + s * 0.8; ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(b) * bl, by + Math.sin(b) * bl); }
      }
    }
    ctx.lineCap = 'round';
    ctx.lineWidth = 3.4; ctx.strokeStyle = 'rgba(60,120,190,0.55)'; ctx.stroke();
    ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(245,252,255,0.95)'; ctx.stroke();
    ctx.lineCap = 'butt';
    // köşelerde çerçeveyi kaplayan kırağı
    ctx.fillStyle = 'rgba(240,250,255,0.9)'; ctx.beginPath();
    const C = [[0, 0], [PW, 0], [0, PH], [PW, PH]];
    for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) {
      const rr = (7 + k * 5) * f, ox = (C[i][0] ? -1 : 1) * k * 9 * f, oy = (C[i][1] ? -1 : 1) * (2 - k) * 7 * f;
      ctx.moveTo(C[i][0] + ox + rr, C[i][1] + oy); ctx.arc(C[i][0] + ox, C[i][1] + oy, rr, 0, TAU);
    }
    ctx.fill();
  }
  function scene2(ctx, u) {
    ctx.fillStyle = lg(ctx, 0, 0, 0, 340, [0, '#081128', 1, '#22385f']); ctx.fillRect(0, 0, PW, PH);
    stars(ctx, u, 45, PW, 220, 0, 0.6);
    // soluk kutup ışığı
    ctx.beginPath(); ctx.moveTo(0, 120);
    for (let x = 0; x <= PW; x += 32) ctx.lineTo(x, 95 + Math.sin(x * 0.02 + u * 0.8) * 18);
    for (let x = PW; x >= 0; x -= 32) ctx.lineTo(x, 150 + Math.sin(x * 0.025 + u * 0.6) * 14);
    ctx.closePath(); ctx.fillStyle = lg(ctx, 0, 80, 0, 165, [0, 'rgba(90,255,190,0)', 0.5, 'rgba(90,255,190,0.2)', 1, 'rgba(90,255,190,0)']); ctx.fill();
    poly(ctx, [0, 250, 40, 205, 80, 232, 132, 172, 176, 222, 222, 186, 272, 232, 320, 192, 320, 340, 0, 340]); ctx.fillStyle = '#1a2a48'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
    poly(ctx, [132, 172, 120, 190, 132, 186, 142, 196, 152, 184]); ctx.fillStyle = 'rgba(220,235,250,0.8)'; ctx.fill();
    poly(ctx, [0, 300, 60, 264, 120, 292, 190, 258, 250, 290, 320, 268, 320, 350, 0, 350]); ctx.fillStyle = '#2c4670'; ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 336);
    ctx.quadraticCurveTo(70, 318, 140, 332); ctx.quadraticCurveTo(220, 346, 320, 326);
    ctx.lineTo(320, PH); ctx.lineTo(0, PH); ctx.closePath();
    ctx.fillStyle = lg(ctx, 0, 320, 0, PH, [0, '#d4e7f7', 1, '#86a8cb']); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(70,110,160,0.45)'; ctx.lineWidth = 2; ctx.beginPath();
    ctx.moveTo(10, 420); ctx.quadraticCurveTo(80, 400, 150, 430); ctx.moveTo(180, 455); ctx.quadraticCurveTo(250, 432, 315, 450); ctx.stroke();
    const D = [[218, 336, 64, 1], [74, 352, 50, 0], [290, 372, 40, 2]];
    let dk = 0;
    for (let k = 0; k < 3; k++) { const d = D[k], L = domeLight(u, d[3]); dk += 1 - L; dome(ctx, d[0], d[1], d[2], L, u, d[3]); }
    ctx.fillStyle = 'rgba(4,8,22,' + (0.16 * dk).toFixed(3) + ')'; ctx.fillRect(0, 0, PW, PH);
    ht(ctx, 'lin', '#030816', 0, -200, PW, 300, 0.35);
    snow(ctx, u, PW, PH, 70, 70, 26, 0.9, 1.4);
  }
  function fg2(ctx, u) {
    frost(ctx, eInOut((u - 0.5) / 3.2));
    // iç ısı göstergesi
    const v = Math.round(12 - 53 * eInOut((u - 0.9) / 2.6));
    const a = clamp((u - 0.7) / 0.3);
    caption(ctx, ['İÇ ISI', (v < 0 ? '−' : '+') + Math.abs(v) + '°C'], PW - 6, 44, { a: a, sizes: [13, 26], bg: '#ffffff', color: v < 0 ? '#1a5fa8' : '#c2410c', right: true, rot: 0.05, pad: 6, center: true });
    const zz = (u > DOFF[0] - 0.5 && u < DOFF[0] + 0.25) || (u > DOFF[1] - 0.5 && u < DOFF[1] + 0.25);
    if (zz) sfx(ctx, 'ZZZT!', u < DOFF[0] + 0.3 ? 70 : 222, u < DOFF[0] + 0.3 ? 262 : 234, 26, -0.15 + Math.sin(u * 40) * 0.05, 1, '#ffffff', '#6fd3ff');
    caption(ctx, ['ÜSLERİN ISISI TÜKENİYOR.', 'ANA ÜS YAKIT BEKLİYOR...'], -8, 420, { a: clamp((u - 0.5) / 0.3), sizes: [24, 20], rot: 0.02, left: true, pad: 10 });
  }

  /* ================= PANO 3 · Kanyon nehri ve istasyonlar ================= */
  function station(ctx, x, y, sc, u, i, side, mark) {
    ctx.save(); ctx.translate(x, y); ctx.scale(sc * side, sc);
    const pulse = 0.6 + 0.4 * Math.sin(u * 3.2 + i);
    ctx.fillStyle = rg(ctx, 0, -28, 0, 0, -28, 74, [0, 'rgba(255,150,50,' + (0.5 * pulse).toFixed(3) + ')', 1, 'rgba(255,150,50,0)']); ctx.fillRect(-74, -102, 148, 148);
    ctx.strokeStyle = '#1b2533'; ctx.lineWidth = 3.2; ctx.beginPath();
    ctx.moveTo(-22, 0); ctx.lineTo(-14, -72); ctx.moveTo(22, 0); ctx.lineTo(14, -72);
    ctx.moveTo(-20, -8); ctx.lineTo(16, -42); ctx.moveTo(20, -10); ctx.lineTo(-17, -46); ctx.moveTo(-16, -52); ctx.lineTo(15, -68);
    ctx.moveTo(26, -18); ctx.lineTo(46, -18); ctx.lineTo(52, 4);       // nehre inen boru
    ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-28, -28); ctx.arcTo(-28, -40, 0, -40, 11); ctx.arcTo(28, -40, 28, -6, 11); ctx.arcTo(28, -6, 0, -6, 11); ctx.arcTo(-28, -6, -28, -40, 11); ctx.closePath();
    ctx.fillStyle = lg(ctx, 0, -40, 0, -6, [0, '#ec8a45', 1, '#7d3412']); ctx.fill(); ctx.lineWidth = 2.6; ctx.strokeStyle = INK; ctx.stroke();
    ctx.fillStyle = 'rgba(40,15,5,0.55)'; ctx.fillRect(-12, -40, 4, 34); ctx.fillRect(8, -40, 4, 34);
    ctx.fillStyle = '#ffd83a'; ctx.fillRect(-4, -28, 8, 10); ctx.fillStyle = INK; ctx.fillRect(-1, -26, 2, 6);    // yakıt işareti
    ctx.fillStyle = '#4a5d78'; ctx.fillRect(-16, -94, 32, 24); ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.strokeRect(-16, -94, 32, 24);
    ctx.fillStyle = Math.sin(u * 4.5 + i * 2) > -0.2 ? '#ffb347' : '#5a3a1a'; ctx.fillRect(-9, -88, 9, 8);
    ctx.fillStyle = '#16202e'; ctx.fillRect(4, -88, 7, 8);
    ctx.fillStyle = '#f4faff'; ctx.beginPath(); ctx.ellipse(0, -95, 20, 5, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.ellipse(0, -41, 26, 4, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-18, -6); ctx.lineTo(-15, 6); ctx.lineTo(-12, -6); ctx.moveTo(-4, -6); ctx.lineTo(-2, 3); ctx.lineTo(0, -6); ctx.moveTo(10, -6); ctx.lineTo(13, 8); ctx.lineTo(16, -6);
    ctx.fillStyle = '#dff4ff'; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(10, -94); ctx.lineTo(18, -116); ctx.moveTo(14, -104); ctx.lineTo(24, -108); ctx.stroke();      // eğik anten
    if (mark) {
      ctx.lineWidth = 3; ctx.strokeStyle = CAP; ctx.setLineDash([7, 5]); ctx.lineDashOffset = -u * 20;
      circle(ctx, 0, -48, 66 + 5 * pulse); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.restore();
  }
  function scene3(ctx, u) {
    const vx = 160, vy = 150, k = 1 + 0.08 * eInOut(u / 4.4);
    ctx.save(); ctx.translate(vx, vy + 20); ctx.scale(k, k); ctx.translate(-vx, -vy - 20);
    ctx.fillStyle = lg(ctx, 0, 0, 0, 200, [0, '#050e1d', 1, '#173a5c']); ctx.fillRect(-20, -20, PW + 40, 240);
    stars(ctx, u, 40, PW, 120, 0, 0.7);
    ctx.beginPath(); ctx.moveTo(-20, 70);
    for (let x = -20; x <= PW + 20; x += 34) ctx.lineTo(x, 52 + Math.sin(x * 0.022 + u) * 16);
    for (let x = PW + 20; x >= -20; x -= 34) ctx.lineTo(x, 100 + Math.sin(x * 0.03 + u * 0.7) * 12);
    ctx.closePath(); ctx.fillStyle = lg(ctx, 0, 36, 0, 112, [0, 'rgba(90,255,190,0)', 0.5, 'rgba(90,255,190,0.3)', 1, 'rgba(90,255,190,0)']); ctx.fill();
    ctx.fillStyle = rg(ctx, vx, vy, 0, vx, vy, 60, [0, 'rgba(210,240,255,0.7)', 1, 'rgba(210,240,255,0)']); ctx.fillRect(vx - 60, vy - 60, 120, 120);
    // kıyılar
    poly(ctx, [140, 150, 152, 150, 80, 500, 10, 500]); ctx.fillStyle = lg(ctx, 0, 150, 0, 480, [0, '#d6e9f6', 1, '#8eb0d2']); ctx.fill();
    poly(ctx, [168, 150, 180, 150, 310, 500, 240, 500]); ctx.fill();
    // nehir
    poly(ctx, [152, 150, 168, 150, 240, 500, 80, 500]); ctx.fillStyle = lg(ctx, 0, 150, 0, 480, [0, '#3c86bd', 1, '#0d3664']); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i < 18; i++) {
      const s = fract(u * 0.32 + i / 18 + hash(i) * 0.05), y = 150 + 350 * s * s, f = (y - 150) / 350;
      const xl = 152 - 72 * f, xr = 168 + 72 * f, x = xl + (xr - xl) * (0.12 + 0.76 * fract(i * 0.618));
      ctx.moveTo(x, y); ctx.lineTo(x + (x - 160) * 0.06 * s, y + 2 + 26 * s * s);
    }
    ctx.lineWidth = 1.8; ctx.strokeStyle = 'rgba(200,235,255,0.6)'; ctx.stroke();
    ctx.fillStyle = '#eef8ff'; ctx.beginPath();      // buz kütleleri
    for (let i = 0; i < 4; i++) {
      const s = fract(u * 0.32 + i * 0.27 + 0.1), y = 150 + 350 * s * s, f = (y - 150) / 350, x = 160 + (i - 1.5) * 34 * f, q = 3 + 12 * s;
      ctx.moveTo(x - q, y); ctx.lineTo(x - q * 0.3, y - q * 0.45); ctx.lineTo(x + q, y - q * 0.2); ctx.lineTo(x + q * 0.5, y + q * 0.4); ctx.closePath();
    }
    ctx.fill();
    // sol kayalık
    const LC = [-20, 20, 0, 34, 30, 62, 52, 68, 78, 96, 98, 102, 120, 128, 140, 150, 10, 500, -20, 500];
    poly(ctx, LC); ctx.fillStyle = lg(ctx, -20, 0, 140, 0, [0, '#4f80b0', 1, '#c2e1f5']); ctx.fill();
    ctx.save(); ctx.clip();
    ctx.strokeStyle = 'rgba(25,55,95,0.4)'; ctx.lineWidth = 1.6; ctx.beginPath();
    for (let i = 0; i < 6; i++) { const y0 = 110 + i * 70; ctx.moveTo(-20, y0); ctx.lineTo(-20 + (vx + 20) * 0.8, y0 + (vy - y0) * 0.8); }
    ctx.stroke();
    ctx.translate(-20, 480); ctx.rotate(-Math.PI * 0.62); ht(ctx, 'lin', '#0b1a33', -260, -80, 520, 300, 0.45);
    ctx.restore();
    poly(ctx, LC); ctx.lineWidth = 2.6; ctx.strokeStyle = INK; ctx.stroke();
    // sağ kayalık (gölgede)
    const RC = [340, 10, 320, 22, 296, 48, 270, 58, 246, 90, 226, 98, 206, 124, 180, 150, 310, 500, 340, 500];
    poly(ctx, RC); ctx.fillStyle = lg(ctx, 180, 0, 340, 0, [0, '#4d7eae', 1, '#1d3d62']); ctx.fill();
    ctx.save(); ctx.clip();
    ctx.strokeStyle = 'rgba(10,25,50,0.45)'; ctx.lineWidth = 1.6; ctx.beginPath();
    for (let i = 0; i < 6; i++) { const y0 = 100 + i * 70; ctx.moveTo(340, y0); ctx.lineTo(340 - (340 - vx) * 0.8, y0 + (vy - y0) * 0.8); }
    ctx.stroke();
    ctx.translate(340, 480); ctx.rotate(Math.PI * 0.62); ht(ctx, 'lin', '#06101f', -260, -80, 520, 300, 0.5);
    ctx.restore();
    poly(ctx, RC); ctx.lineWidth = 2.6; ctx.strokeStyle = INK; ctx.stroke();
    // istasyonlar (uzaktan yakına)
    const S = [0.2, 0.44, 0.8];
    for (let i = 0; i < 3; i++) {
      const s = S[i], side = i === 1 ? 1 : -1, y = 150 + 330 * s, f = (y - 150) / 350;
      const x = side < 0 ? (140 - 130 * f + 152 - 72 * f) / 2 : (180 + 130 * f + 168 + 72 * f) / 2;
      station(ctx, x, y, 0.26 + 1.08 * s, u, i, side < 0 ? 1 : -1, i === 2 && u > 1.6);
    }
    snow(ctx, u, PW, PH, 40, 40, 14, 0.75, 1.2);
    ctx.restore();
  }
  function fg3(ctx, u) {
    caption(ctx, ['YOL UZUN. GEMİYİ ESKİ ISI', 'İSTASYONLARINDA DOLDUR.'], -8, 44, { a: clamp((u - 0.45) / 0.3), sizes: [21, 29], rot: -0.02, left: true, pad: 10 });
    const a = clamp((u - 1.7) / 0.3);
    if (a > 0) {
      ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(176, 312); ctx.lineTo(134, 330); ctx.stroke(); ctx.restore();
      caption(ctx, ['YAKIT!'], 204, 302, { a: a, size: 22, rot: 0.06, pad: 7, center: true });
    }
  }

  /* ================= PANO 4 · Pilot NOVA ================= */
  function fallbackAvatar(ctx, x, y, r) {
    circle(ctx, x, y, r); ctx.fillStyle = '#24406a'; ctx.fill();
    circle(ctx, x, y + r * 0.12, r * 0.72); ctx.fillStyle = '#8a5a34'; ctx.fill();
    circle(ctx, x, y + r * 0.18, r * 0.46); ctx.fillStyle = '#f2c9a0'; ctx.fill();
    ctx.fillStyle = '#222'; ctx.fillRect(x - r * 0.5, y - r * 0.02, r, r * 0.16);
    circle(ctx, x - r * 0.2, y + r * 0.06, r * 0.13); ctx.fillStyle = '#7fd8ff'; ctx.fill();
    circle(ctx, x + r * 0.2, y + r * 0.06, r * 0.13); ctx.fill();
    circle(ctx, x, y, r); ctx.lineWidth = 4; ctx.strokeStyle = '#e8b430'; ctx.stroke();
  }
  /* avatar önbelleği: avatar ~840 çağrı; iki pano birlikte çizilirken (geçiş) önbellekten basılır */
  let AV = null, AVok = false, TRANS = false;
  function buildAvatar(COS, t) {
    if (AV === null) { try { AV = document.createElement('canvas'); AV.width = AV.height = 400; } catch (e) { AV = false; } }
    if (!AV || !AV.getContext || !COS || !COS.drawAvatar) return;
    const g = AV.getContext('2d'); g.setTransform(2, 0, 0, 2, 0, 0); g.clearRect(0, 0, 200, 200);
    COS.drawAvatar(g, 0, 100, 100, 90, t); AVok = true;
  }
  function scene4(ctx, u, t, COS) {
    const cx = 160, cy = 292, rot = u * 0.12;
    ctx.fillStyle = '#163a70'; ctx.fillRect(0, 0, PW, PH);
    ctx.fillStyle = '#2459a0'; ctx.beginPath();
    for (let k = 0; k < 14; k++) {
      const a0 = rot + k * TAU / 14, a1 = a0 + TAU / 28;
      ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a0) * 620, cy + Math.sin(a0) * 620); ctx.lineTo(cx + Math.cos(a1) * 620, cy + Math.sin(a1) * 620); ctx.closePath();
    }
    ctx.fill();
    ht(ctx, 'rad', '#050f24', -60, -40, 440, 600, 0.7);
    // odak çizgileri
    const fr = Math.floor(u * 12);
    ctx.beginPath();
    for (let i = 0; i < 40; i++) {
      const a = (i + hash(i + fr * 7) * 0.8) * TAU / 40, r0 = 150 + hash(i * 3 + fr) * 60;
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); ctx.lineTo(cx + Math.cos(a) * 420, cy + Math.sin(a) * 420);
    }
    ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(220,240,255,0.5)'; ctx.stroke();
    const r = 64 + 26 * eBack(u / 0.7), y = cy + Math.sin(u * 2) * 3;
    ctx.fillStyle = rg(ctx, cx, y, r * 0.8, cx, y, r * 1.6, [0, 'rgba(160,225,255,0.5)', 1, 'rgba(160,225,255,0)']); ctx.fillRect(cx - r * 1.6, y - r * 1.6, r * 3.2, r * 3.2);
    circle(ctx, cx + 6, y + 8, r + 5); ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fill();
    if (TRANS && AVok) { const k = r / 90; ctx.drawImage(AV, cx - 100 * k, y - 100 * k, 200 * k, 200 * k); }
    else if (COS && COS.drawAvatar) { ctx.save(); COS.drawAvatar(ctx, 0, cx, y, r, t); ctx.restore(); } else fallbackAvatar(ctx, cx, y, r);
    circle(ctx, cx, y, r + 3); ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.stroke();
    return r;
  }
  function bubble(ctx, cx, cy, lines, sizes, a, la, tx, ty) {
    if (a <= 0) return;
    let mw = 0, h = 26;
    for (let i = 0; i < lines.length; i++) { font(ctx, sizes[i]); mw = Math.max(mw, ctx.measureText(lines[i]).width); h += sizes[i] * 1.04; }
    const w = mw + 40, s = a < 1 ? 0.5 + 0.5 * eBack(a) : 1;
    ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s); ctx.globalAlpha = Math.min(1, a * 2.5);
    const shape = function (ox, oy) {
      ctx.beginPath(); ctx.ellipse(ox, oy, w / 2, h / 2 + 6, 0, 0, TAU);
      ctx.moveTo(ox - 22, oy + h / 2 - 2); ctx.lineTo(ox + tx - cx, oy + ty - cy); ctx.lineTo(ox + 8, oy + h / 2 + 2); ctx.closePath();
    };
    shape(5, 6); ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fill();
    shape(0, 0); ctx.lineWidth = 7; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke(); ctx.fillStyle = BUB; ctx.fill();
    ctx.fillStyle = '#12100a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    let yy = -h / 2 + 13;
    for (let i = 0; i < lines.length; i++) {
      font(ctx, sizes[i]); yy += sizes[i] * 0.52;
      const la2 = la[i]; if (la2 > 0) { ctx.globalAlpha = Math.min(1, a * 2.5) * clamp(la2); ctx.fillText(lines[i], 0, yy + sizes[i] * 0.06); }
      yy += sizes[i] * 0.52;
    }
    ctx.restore();
  }
  function fg4(ctx, u) {
    const r = 64 + 26 * eBack(u / 0.7), y = 292 + Math.sin(u * 2) * 3;
    caption(ctx, ['PİLOT NOVA'], 160, y + r + 30, { a: clamp((u - 0.35) / 0.3), size: 22, rot: -0.03, pad: 7, center: true });
    bubble(ctx, 160, 100, ['KARGO YÜKLENDİ.', 'ANA ÜSSE YETİŞECEĞİM!'], [26, 29], clamp((u - 0.55) / 0.3), [1, (u - 1.2) / 0.25], 150, y - r - 6);
  }

  /* ================= PANO 5 · Kalkış ================= */
  function scroll5(u) { return 120 * u + 520 * Math.pow(Math.max(0, u - 0.7), 1.35); }
  function ship5(u) {
    const e = eBack((u - 0.2) / 0.85);
    let y = u < 0.2 ? 600 : 600 - 300 * e; if (u > 1.05) y -= (u - 1.05) * 12;
    const amp = u > 0.75 ? 3 * Math.exp(-(u - 0.75) * 1.5) + 0.8 : 0;
    return { x: 160 + Math.sin(u * 2.4) * 8 + Math.sin(u * 83) * amp, y: y + Math.cos(u * 71) * amp };
  }
  function scene5(ctx, u, t, COS) {
    const sc = scroll5(u), spd = clamp((u - 0.6) / 0.6);
    ctx.fillStyle = lg(ctx, 0, 0, PW, 0, [0, '#0b2547', 0.5, '#1e5c90', 1, '#0b2547']); ctx.fillRect(0, 0, PW, PH);
    ctx.beginPath();
    for (let i = 0; i < 24; i++) {
      const x = 70 + fract(i * 0.37) * 180, y = mod(i * 53 + sc * 1.3 * (0.7 + fract(i * 0.71) * 0.6), PH + 100) - 50, l = 10 + 60 * spd;
      ctx.moveTo(x, y); ctx.lineTo(x, y + l);
    }
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(170,220,255,0.45)'; ctx.stroke();
    ctx.fillStyle = '#e6f6ff'; ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const x = 95 + fract(i * 0.53) * 130, y = mod(i * 120 + sc * 1.1, PH + 60) - 30, q = 6 + 5 * fract(i * 0.29);
      ctx.moveTo(x - q, y); ctx.lineTo(x - q * 0.2, y - q * 0.7); ctx.lineTo(x + q, y - q * 0.2); ctx.lineTo(x + q * 0.4, y + q * 0.6); ctx.closePath();
    }
    ctx.fill();
    // buz duvarları
    for (let sd = 0; sd < 2; sd++) {
      ctx.beginPath(); ctx.moveTo(sd ? PW + 10 : -10, -10);
      for (let y = -10; y <= PH + 10; y += 20) {
        const v = y - sc;
        const x = sd ? 258 + 14 * Math.sin(v * 0.031 + 2) + 10 * Math.sin(v * 0.059) : 62 + 16 * Math.sin(v * 0.028) + 9 * Math.sin(v * 0.067 + 1);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(sd ? PW + 10 : -10, PH + 10); ctx.closePath();
      ctx.fillStyle = sd ? lg(ctx, 240, 0, PW, 0, [0, '#cfeaff', 1, '#3f6f9f']) : lg(ctx, 0, 0, 80, 0, [0, '#3f6f9f', 1, '#d6efff']);
      ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(30,60,100,0.5)'; ctx.lineWidth = 1.6; ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const y = mod(i * 70 + sc, PH + 40) - 20, x = i % 2 ? 278 + fract(i * 0.4) * 20 : 18 + fract(i * 0.4) * 20;
      ctx.moveTo(x, y); ctx.lineTo(x + 10, y + 12); ctx.lineTo(x + 4, y + 26);
    }
    ctx.stroke();
    const p = ship5(u);
    // odak hız çizgileri
    if (spd > 0) {
      ctx.beginPath(); const fr = Math.floor(u * 14);
      for (let i = 0; i < 36; i++) {
        const a = (i + hash(i + fr * 5) * 0.7) * TAU / 36, r0 = 120 + hash(i * 7 + fr) * 50;
        ctx.moveTo(p.x + Math.cos(a) * r0, p.y + Math.sin(a) * r0); ctx.lineTo(p.x + Math.cos(a) * 480, p.y + Math.sin(a) * 480);
      }
      ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,255,255,' + (0.55 * spd).toFixed(3) + ')'; ctx.stroke();
    }
    // şok halkaları
    const sw = (u - 0.75) / 0.6;
    if (sw > 0 && sw < 1) { ctx.beginPath(); ctx.ellipse(p.x, p.y + 50, 30 + 120 * sw, 12 + 40 * sw, 0, 0, TAU); ctx.lineWidth = 4 * (1 - sw); ctx.strokeStyle = 'rgba(255,255,255,' + (0.8 * (1 - sw)).toFixed(3) + ')'; ctx.stroke(); }
    // motor alevi
    const boost = u > 0.7 ? 1 : 0.45;
    for (let q = -1; q <= 1; q += 2) {
      const x0 = p.x + q * 17, y0 = p.y + 48, L = (60 + 26 * Math.sin(u * 40 + q)) * boost + 50 * spd;
      ctx.beginPath(); ctx.moveTo(x0 - 9, y0); ctx.quadraticCurveTo(x0 - 6, y0 + L * 0.6, x0, y0 + L); ctx.quadraticCurveTo(x0 + 6, y0 + L * 0.6, x0 + 9, y0); ctx.closePath();
      ctx.fillStyle = lg(ctx, 0, y0, 0, y0 + L, [0, 'rgba(255,245,210,0.95)', 0.35, 'rgba(255,160,60,0.8)', 1, 'rgba(255,80,30,0)']); ctx.fill();
    }
    ctx.save(); ctx.translate(p.x, p.y); ctx.scale(5, 5);
    if (COS && COS.drawSled) COS.drawSled(ctx, 0, 0, t);
    else { poly(ctx, [0, -18, 14, 10, 0, 6, -14, 10]); ctx.fillStyle = '#f6782a'; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke(); }
    ctx.restore();
    const fl = 1 - (u - 0.75) / 0.25;
    if (u > 0.75 && fl > 0) { ctx.fillStyle = 'rgba(255,255,255,' + (0.55 * fl).toFixed(3) + ')'; ctx.fillRect(0, 0, PW, PH); }
    snow(ctx, u * 4, PW, PH, 30, 140, 0, 0.6, 1.2);
  }
  function fg5(ctx, u) {
    const a = clamp((u - 0.78) / 0.28);
    if (a > 0) {
      const s = a < 1 ? 0.4 + 0.6 * eBack(a) : 1;
      ctx.save(); ctx.translate(118, 112); ctx.scale(s, s); burst(ctx, 0, 0, 62, 96, 13, u * 0.3, '#fff6d0'); ctx.restore();
    }
    sfx(ctx, 'VUUUŞ!', 118, 112, 66, -0.2, a, '#fff27a', '#ff7a1a');
  }

  /* ================= PANO 6 · Karanlık kanyon + logo ================= */
  function foe(ctx, x, y, s, kind, u, i, eye) {
    ctx.save(); ctx.translate(x, y + Math.sin(u * 2.2 + i) * 4); ctx.scale(s, s);
    ctx.beginPath();
    if (kind === 0) {
      for (let k = 0; k < 16; k++) { const r = k % 2 ? 13 : 22, a = k * TAU / 16 + u * 0.6; if (k) ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); else ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
      ctx.closePath();
    } else if (kind === 1) {
      const f = Math.sin(u * 7 + i) * 6;
      ctx.moveTo(0, -10); ctx.lineTo(12, -6); ctx.lineTo(34, -16 + f); ctx.lineTo(30, 0 + f * 0.5); ctx.lineTo(22, -2); ctx.lineTo(18, 8); ctx.lineTo(8, 4); ctx.lineTo(0, 14);
      ctx.lineTo(-8, 4); ctx.lineTo(-18, 8); ctx.lineTo(-22, -2); ctx.lineTo(-30, 0 + f * 0.5); ctx.lineTo(-34, -16 + f); ctx.lineTo(-12, -6); ctx.closePath();
    } else {
      ctx.arc(0, 0, 14, 0, TAU);
      for (let k = 0; k < 4; k++) { const xx = -9 + k * 6; ctx.moveTo(xx - 2, 8); ctx.lineTo(xx + Math.sin(u * 4 + k) * 4, 30); ctx.lineTo(xx + 2, 8); }
    }
    ctx.fillStyle = '#02040a'; ctx.fill(); ctx.lineWidth = 2.4 / s + 0.6; ctx.strokeStyle = 'rgba(140,200,255,0.75)'; ctx.stroke();
    if (eye > 0) {
      ctx.globalAlpha = eye;
      ctx.fillStyle = rg(ctx, 0, -1, 0, 0, -1, 18, [0, 'rgba(255,60,40,0.55)', 1, 'rgba(255,60,40,0)']); ctx.fillRect(-18, -19, 36, 36);
      ctx.fillStyle = kind === 1 ? '#7ff0ff' : '#ff5a3a'; ctx.beginPath(); ctx.arc(-5, -1, 2.4, 0, TAU); ctx.moveTo(7.4, -1); ctx.arc(5, -1, 2.4, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
  function scene6(ctx, u) {
    const L = u - (LOGO_T - STARTS[5]);
    ctx.fillStyle = lg(ctx, 0, 0, 0, PH, [0, '#02040a', 0.5, '#07101f', 1, '#0d1b30']); ctx.fillRect(0, 0, PW, PH);
    for (let i = 0; i < 3; i++) {
      const mx = mod(i * 140 + u * (10 + i * 6), PW + 200) - 100, my = 200 + i * 95;
      ctx.fillStyle = rg(ctx, mx, my, 0, mx, my, 130, [0, 'rgba(90,140,200,0.13)', 1, 'rgba(90,140,200,0)']); ctx.fillRect(mx - 130, my - 130, 260, 260);
    }
    // patron silueti + göz
    const by = Math.sin(u * 0.9) * 3, open = eOutC((u - 0.5) / 0.7), pul = 0.8 + 0.2 * Math.sin(u * 4);
    ctx.fillStyle = rg(ctx, 160, 150 + by, 0, 160, 150 + by, 150, [0, 'rgba(255,60,30,' + (0.4 * open * pul).toFixed(3) + ')', 1, 'rgba(255,60,30,0)']); ctx.fillRect(10, 0, 300, 300);
    ctx.save(); ctx.translate(0, by);
    poly(ctx, [40, 40, 96, 104, 128, 92, 160, 108, 192, 92, 224, 104, 280, 40, 262, 140, 226, 194, 160, 222, 94, 194, 58, 140]);
    ctx.fillStyle = '#060912'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,90,60,' + (0.25 + 0.45 * open).toFixed(3) + ')'; ctx.stroke();
    const ew = 46, eh = 19 * open + 0.5;
    ctx.beginPath(); ctx.moveTo(160 - ew, 150); ctx.quadraticCurveTo(160, 150 - eh * 2, 160 + ew, 150); ctx.quadraticCurveTo(160, 150 + eh * 2, 160 - ew, 150); ctx.closePath();
    ctx.fillStyle = rg(ctx, 160, 150, 2, 160, 150, ew, [0, '#fff2b0', 0.3, '#ffb030', 0.7, '#ff3a1a', 1, '#6a0805']); ctx.fill();
    ctx.save(); ctx.clip();
    ctx.beginPath(); ctx.ellipse(160 + Math.sin(u * 0.8) * 8, 150, 5.5, 16, 0, 0, TAU); ctx.fillStyle = '#05010a'; ctx.fill();
    ctx.restore();
    ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
    ctx.restore();
    // kanyon duvarları
    poly(ctx, [-10, -10, 60, -10, 104, 120, 88, 220, 130, 300, 112, 490, -10, 490]); ctx.fillStyle = '#0a1424'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(90,150,220,0.35)'; ctx.stroke();
    poly(ctx, [330, -10, 258, -10, 218, 110, 236, 232, 192, 322, 208, 490, 330, 490]); ctx.fill(); ctx.stroke();
    // düşmanlar
    const F = [[66, 296, 1.3, 0], [256, 280, 1.15, 1], [118, 368, 1.5, 1], [236, 372, 1.6, 0], [164, 262, 0.9, 2], [276, 446, 1.1, 2]];
    for (let i = 0; i < F.length; i++) foe(ctx, F[i][0], F[i][1], F[i][2], F[i][3], u, i, clamp((u - 0.9 - i * 0.18) / 0.15) * (Math.sin(u * 3 + i * 5) > -0.92 ? 1 : 0.1));
    snow(ctx, u, PW, PH, 36, 18, 10, 0.4, 1.1, '#9fc4ff');
    ht(ctx, 'rad', '#000000', -80, -60, 480, 600, 0.5);
    if (L > 0) {
      ctx.fillStyle = 'rgba(0,0,0,' + (0.5 * clamp(L / 0.3)).toFixed(3) + ')'; ctx.fillRect(0, 0, PW, PH);
      const cr = clamp((L - 0.2) / 0.3);
      if (cr > 0) {
        ctx.beginPath();
        for (let i = 0; i < CRACKS.length; i++) {
          const c = CRACKS[i], n = Math.max(1, Math.ceil((c.length / 2 - 1) * cr));
          ctx.moveTo(c[0], c[1]); for (let k = 1; k <= n; k++) ctx.lineTo(c[k * 2], c[k * 2 + 1]);
        }
        ctx.lineJoin = 'round'; ctx.lineWidth = 4.5; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 1.8; ctx.strokeStyle = '#bfeaff'; ctx.stroke();
      }
    }
  }
  function fg6(ctx, u) {
    const L = u - (LOGO_T - STARTS[5]);
    caption(ctx, ['AMA KANYONDA', 'YALNIZ DEĞİLSİN...'], -8, 432, { a: clamp((u - 0.45) / 0.3), sizes: [22, 31], rot: 0.02, left: true, pad: 10, alpha: 1 - clamp(L / 0.25) });
  }
  function logo(ctx, cx, cy, L) {
    if (L <= 0) return;
    let s;
    if (L < 0.2) s = 2.5 - 1.6 * Math.pow(L / 0.2, 2);
    else s = 1 - 0.1 * Math.exp(-(L - 0.2) * 8) * Math.cos((L - 0.2) * 26);
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(-0.06); ctx.scale(s, s); ctx.globalAlpha = clamp(L / 0.08);
    poly(ctx, [-150, -96, 152, -106, 142, 96, -142, 104]);
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.save(); ctx.translate(7, 9); ctx.fill(); ctx.restore();
    ctx.fillStyle = '#0b1220'; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = CAP; ctx.stroke();
    ht(ctx, 'lin', '#1d3a66', -140, -100, 280, 200, 0.8);
    font(ctx, 84, 700); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    const T = [['BUZUL', -40], ['GEÇİDİ', 44]];
    for (let i = 0; i < 2; i++) {
      const y = T[i][1];
      ctx.lineWidth = 16; ctx.strokeStyle = INK; ctx.strokeText(T[i][0], 5, y + 7); ctx.strokeText(T[i][0], 0, y);
      ctx.fillStyle = lg(ctx, 0, y - 34, 0, y + 34, [0, '#ffffff', 0.45, '#c4ecff', 0.55, '#7cc4f0', 1, '#3d86c6']); ctx.fillText(T[i][0], 0, y);
    }
    ctx.restore();
  }

  const SCENES = [scene1, scene2, scene3, scene4, scene5, scene6];
  const FGS = [fg1, fg2, fg3, fg4, fg5, fg6];

  /* ---------- pano yerleşimi ve geçiş ---------- */
  function panelAt(t) { for (let i = STARTS.length - 1; i > 0; i--) if (t >= STARTS[i]) return i; return 0; }
  function xform(i, u, t) {
    const e = eBack(u / 0.6), e2 = eOutC(u / 0.6), tilt = TILT[i] * Math.PI / 180, type = ENTER[i];
    let x = 0, y = 0, r = tilt, s = 1;
    if (type === 'zoom') { s = 0.25 + 0.75 * e; r = tilt + (1 - e2) * 0.5; }
    else if (type === 'left') { x = -(1 - e2) * 420; r = tilt - (1 - e) * 0.25; }
    else if (type === 'right') { x = (1 - e2) * 420; r = tilt + (1 - e) * 0.25; }
    else { y = (1 - e2) * 720; r = tilt + (1 - e) * 0.15; }
    x += Math.sin(t * 0.53 + i * 1.7) * 2.5; y += Math.cos(t * 0.41 + i) * 2;
    r += Math.sin(t * 0.37 + i) * 0.006; s *= 1 + 0.012 * Math.sin(t * 0.3 + i);
    return { x: x, y: y, r: r, s: s };
  }
  function drawPanel(ctx, i, u, t, cx, cy, xf, dim, COS) {
    ctx.save();
    ctx.translate(cx + xf.x, cy + xf.y); ctx.rotate(xf.r); ctx.scale(xf.s, xf.s);
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(-PW / 2 - 8 + 8, -PH / 2 - 8 + 10, PW + 16, PH + 16);
    ctx.fillStyle = '#f1eadb'; ctx.fillRect(-PW / 2 - 9, -PH / 2 - 9, PW + 18, PH + 18);
    ctx.fillStyle = INK; ctx.fillRect(-PW / 2 - 5, -PH / 2 - 5, PW + 10, PH + 10);
    ctx.save(); ctx.beginPath(); ctx.rect(-PW / 2, -PH / 2, PW, PH); ctx.clip();
    ctx.translate(-PW / 2, -PH / 2);
    SCENES[i](ctx, u, t, COS);
    ctx.restore();
    ctx.translate(-PW / 2, -PH / 2);
    FGS[i](ctx, u, t);
    if (dim > 0) { ctx.fillStyle = 'rgba(3,6,14,' + dim.toFixed(3) + ')'; ctx.fillRect(-10, -10, PW + 20, PH + 20); }
    ctx.restore();
  }

  function draw(ctx, t, ui) {
    ui = ui || {};
    if (ui.FONT) FONT = ui.FONT;
    const W = ui.W || 360, H = ui.H || 640, COS = ui.COS || (typeof window !== 'undefined' ? window.COS : null);
    t = Math.max(0, Math.min(DURATION, +t || 0));
    const i = panelAt(t), u = t - STARTS[i], cx = W / 2, cy = Math.min(H * 0.475, 64 + PH / 2);
    TRANS = i > 0 && u < 0.6;
    if (!AVok && !TRANS && (i === 0 || i === 2)) buildAvatar(COS, STARTS[3] + 0.6);   // ucuz panolarda bir kez hazırla
    ctx.save();
    ctx.textBaseline = 'alphabetic'; ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.lineJoin = 'miter'; ctx.setLineDash([]);
    // sayfa zemini
    ctx.fillStyle = '#0a1220'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = rg(ctx, cx, H * 0.45, 40, cx, H * 0.45, H * 0.7, [0, '#16264a', 1, '#05080f']); ctx.fillRect(0, 0, W, H);
    ht(ctx, 'rad', '#1e3560', -40, -40, W + 80, H + 80, 0.5);
    // logo sarsıntısı
    const L = t - LOGO_T;
    let shx = 0, shy = 0;
    if (L > 0.2) { const amp = 9 * Math.exp(-(L - 0.2) * 6); shx = Math.sin(L * 97) * amp; shy = Math.cos(L * 83) * amp; }
    // üst şerit: sayı + ilerleme
    font(ctx, 15, 700); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = CAP;
    ctx.fillText('SAYI #1 · KRİYO-7 GÜNLÜKLERİ', 20, 36);
    for (let k = 0; k < 6; k++) {
      const x = W - 20 - (6 - k) * 21 + 3, f = k < i ? 1 : (k === i ? clamp(u / 4) : 0);
      ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(x, 33, 18, 5);
      if (f > 0) { ctx.fillStyle = CAP; ctx.fillRect(x, 33, 18 * f, 5); }
    }
    // önceki pano çıkışı
    if (i > 0 && u < 0.6) {
      const p = eInOut(u / 0.6), pi = i - 1, pu = t - STARTS[pi], xf = xform(pi, 9, t);
      const dir = ENTER[i] === 'left' ? 1 : -1;
      xf.s *= 1 - 0.14 * p; xf.x += dir * 50 * p; xf.y += 20 * p;
      drawPanel(ctx, pi, pu, t, cx, cy, xf, 0.65 * p, COS);
    }
    const xf = xform(i, u, t); xf.x += shx; xf.y += shy;
    drawPanel(ctx, i, u, t, cx, cy, xf, 0, COS);
    // logo + KRAK
    if (L > 0) {
      logo(ctx, cx + shx * 0.5, cy - 6 + shy * 0.5, L);
      sfx(ctx, 'KRAK!', W - 78, cy + 150, 46, 0.18, clamp((L - 0.22) / 0.2), '#ffffff', '#7fd3ff');
      if (L > 0.2) { const fa = 0.6 * Math.exp(-(L - 0.2) * 12); if (fa > 0.01) { ctx.fillStyle = 'rgba(255,255,255,' + fa.toFixed(3) + ')'; ctx.fillRect(0, 0, W, H); } }
    }
    // ön plan kar
    snow(ctx, t, W, H, 26, 34, 12, 0.45, 1.3);
    ctx.restore();
    return t >= DURATION;
  }

  function nextPanelTime(t) {
    const i = panelAt(t);
    if (i < STARTS.length - 1) return STARTS[i + 1];
    if (t < LOGO_T - 0.05) return LOGO_T;      // son panoda önce logoya atla
    return DURATION;
  }


  /* ================= BUZ ÜSSÜ SAVUNMASI · ikinci sayı (4 pano, ~18 sn) =================
     Ana açılışla aynı çatı: eğik panolar, giriş hareketleri, sarı altyazılar, logo damgası.
     window.FORT_COMIC = { duration, draw, panelAt, nextPanelTime } */
  let SLED = 0;
  const FS = [0, 4, 8, 12], F_LOGO = 14.6, F_DUR = 17.6;
  const FTILT = [1.6, -2.2, 2.0, -1.4], FENTER = ['zoom', 'right', 'left', 'up'];
  const FR = rng(31);
  const RAIN = []; for (let i = 0; i < 7; i++) RAIN.push({ x: 30 + FR() * 260, d: FR() * 1.6, s: 0.32 + FR() * 0.22, tier: i % 4, seed: i * 13 });
  function fBlock(ctx, x, y, r, tier, seed, t, hp) {
    if (window.FORT && FORT.drawBlock) { FORT.drawBlock(ctx, { r: r, tier: tier, seed: seed, hp: hp == null ? 1 : hp, maxHp: 1 }, x, y, t); return; }
    poly(ctx, [x - r, y, x - r * 0.4, y - r * 0.9, x + r * 0.6, y - r * 0.8, x + r, y + r * 0.1, x + r * 0.3, y + r * 0.9, x - r * 0.7, y + r * 0.7]);
    ctx.fillStyle = lg(ctx, x - r, y - r, x + r, y + r, [0, '#e8f9ff', 1, '#4f86a8']); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  }
  function fGround(ctx, y, u) {
    poly(ctx, [0, y, 60, y - 26, 120, y - 8, 190, y - 30, 250, y - 10, PW, y - 24, PW, PH, 0, PH]);
    ctx.fillStyle = lg(ctx, 0, y - 30, 0, PH, [0, '#d8efff', 0.25, '#8fbbd8', 1, '#3a5f80']); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  }
  function fTurret(ctx, x, y, ang, fire) {
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = '#34445c'; ctx.fillRect(-18, -4, 36, 16); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.strokeRect(-18, -4, 36, 16);
    ctx.rotate(ang);
    ctx.fillStyle = '#5d7393'; ctx.fillRect(-4, -34, 8, 30); ctx.strokeRect(-4, -34, 8, 30);
    if (fire > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,200,90,' + (0.9 * fire).toFixed(3) + ')'; circle(ctx, 0, -38, 9 * fire); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
    ctx.rotate(-ang);
    ctx.beginPath(); ctx.arc(0, -4, 13, Math.PI, TAU); ctx.closePath(); ctx.fillStyle = '#7f97b6'; ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  /* PANO 1 · Yakıt geldi, üs ısınıyor */
  function fScene1(ctx, u, t, COS) {
    ctx.fillStyle = lg(ctx, 0, 0, 0, PH, [0, '#050a18', 0.6, '#162a4c', 1, '#2b4a74']); ctx.fillRect(0, 0, PW, PH);
    stars(ctx, u, 60, PW, PH * 0.6, u * 4, 0.7);
    const L = eInOut((u - 0.4) / 1.4);
    ctx.fillStyle = rg(ctx, 160, 330, 10, 160, 330, 230, [0, 'rgba(255,170,80,' + (0.35 * L).toFixed(3) + ')', 1, 'rgba(255,170,80,0)']); ctx.fillRect(0, 100, PW, 380);
    fGround(ctx, 360, u);
    dome(ctx, 92, 352, 46, L, u + 9, 0); dome(ctx, 226, 346, 62, L, u + 9, 1); dome(ctx, 300, 362, 26, L, u + 9, 2);
    // inen kızak
    const e = eOutC(u / 1.2), sx = 150 + (1 - e) * 120, sy = 410 - (1 - e) * 260;
    if (COS && COS.drawSled) { ctx.save(); ctx.translate(sx, sy); ctx.rotate((1 - e) * 0.4); ctx.scale(1.6, 1.6); try { COS.drawSled(ctx, SLED, 0, t); } catch (_) {} ctx.restore(); }
    else { ctx.fillStyle = '#e8b430'; poly(ctx, [sx - 20, sy, sx + 20, sy - 6, sx + 20, sy + 6]); ctx.fill(); }
    // yakıt bidonları
    for (let i = 0; i < 3; i++) { const x = 40 + i * 16, y = 418; ctx.fillStyle = '#c2410c'; ctx.fillRect(x, y, 13, 22); ctx.fillStyle = '#ffb347'; ctx.fillRect(x, y + 6, 13, 4); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.strokeRect(x, y, 13, 22); }
    snow(ctx, u, PW, PH, 30, 22, 8, 0.5, 1.1);
  }
  function fFg1(ctx, u) {
    const v = Math.round(-41 + 62 * eInOut((u - 0.4) / 1.6)), a = clamp((u - 0.25) / 0.3);
    caption(ctx, ['ÜS ISISI', (v < 0 ? '−' : '+') + Math.abs(v) + '°C'], PW - 6, 44, { a: a, sizes: [13, 26], bg: '#ffffff', color: v < 0 ? '#1a5fa8' : '#c2410c', right: true, rot: 0.05, pad: 6, center: true });
    caption(ctx, ['YAKIT ULAŞTI.', 'ANA ÜS YENİDEN ISINDI!'], -8, 104, { a: clamp((u - 0.5) / 0.3), sizes: [30, 22], rot: -0.025, left: true, pad: 10 });
  }
  /* PANO 2 · Gök yarıldı */
  function fScene2(ctx, u, t) {
    const sh = u > 0.6 && u < 1.3 ? Math.sin(u * 90) * 3 : 0;
    ctx.save(); ctx.translate(sh, 0);
    ctx.fillStyle = lg(ctx, 0, 0, 0, PH, [0, '#0b0f24', 0.55, '#1d2950', 1, '#2b4a74']); ctx.fillRect(-10, 0, PW + 20, PH);
    ht(ctx, 'lin', '#2a3f78', -20, -20, PW + 40, 280, 0.5);
    // gökteki yarık
    const o = eOutC((u - 0.5) / 0.6);
    if (o > 0) {
      ctx.fillStyle = rg(ctx, 160, 70, 0, 160, 70, 190, [0, 'rgba(140,230,255,' + (0.55 * o).toFixed(3) + ')', 1, 'rgba(140,230,255,0)']); ctx.fillRect(-10, -40, PW + 20, 260);
      const C = [-10, 92, 50, 70, 88, 84, 130, 52, 170, 74, 212, 40, 252, 66, 290, 48, 330, 60];
      ctx.beginPath(); ctx.moveTo(C[0], C[1]); for (let i = 2; i < C.length; i += 2) ctx.lineTo(C[i], C[i + 1] - 10 * o * hash(i));
      for (let i = C.length - 2; i >= 0; i -= 2) ctx.lineTo(C[i], C[i + 1] + 10 * o * hash(i + 5));
      ctx.closePath(); ctx.fillStyle = '#dff8ff'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
    }
    // yağan buz kütleleri
    for (let i = 0; i < RAIN.length; i++) {
      const R0 = RAIN[i], k = (u - 0.9 - R0.d * 0.6) * R0.s * 2.4; if (k <= 0) continue;
      const y = 70 + mod(k, 1.25) * 330, x = R0.x + (y - 70) * 0.18;
      ctx.strokeStyle = 'rgba(190,235,255,0.55)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x - 14, y - 70); ctx.lineTo(x, y); ctx.stroke();
      fBlock(ctx, x, y, 15 + i % 3 * 5, R0.tier, R0.seed, t + i);
    }
    fGround(ctx, 420, u);
    dome(ctx, 110, 414, 40, 1, u + 9, 0); dome(ctx, 232, 410, 50, 1, u + 9, 1);
    ctx.restore();
  }
  function fFg2(ctx, u) {
    sfx(ctx, 'KRRAK!', 214, 156, 50, -0.12, clamp((u - 0.6) / 0.2), '#ffffff', '#7fd3ff');
    caption(ctx, ['AMA GÖK YARILDI...'], -8, 40, { a: clamp((u - 0.3) / 0.3), size: 27, rot: 0.02, left: true, pad: 10 });
    caption(ctx, ['BUZ KÜTLELERİ', 'ÜSSE YAĞIYOR!'], PW + 8, 300, { a: clamp((u - 1.5) / 0.3), sizes: [21, 29], rot: -0.03, right: true, pad: 10 });
  }
  /* PANO 3 · Nova kararını verir (ana açılışın portre panosu) */
  function fScene3(ctx, u, t, COS) { return scene4(ctx, u, t, COS); }
  function fFg3(ctx, u) {
    const r = 64 + 26 * eBack(u / 0.7), y = 292 + Math.sin(u * 2) * 3;
    caption(ctx, ['PİLOT NOVA'], 160, y + r + 30, { a: clamp((u - 0.35) / 0.3), size: 22, rot: 0.03, pad: 7, center: true });
    bubble(ctx, 160, 100, ['ÜSSÜ BIRAKMAM.', 'TARETLERİ ISITIN!'], [27, 29], clamp((u - 0.55) / 0.3), [1, (u - 1.2) / 0.25], 172, y - r - 6);
  }
  /* PANO 4 · Savunma + logo */
  function fScene4(ctx, u, t) {
    const Lg = u - (F_LOGO - FS[3]);
    ctx.fillStyle = lg(ctx, 0, 0, 0, PH, [0, '#081226', 1, '#24406a']); ctx.fillRect(0, 0, PW, PH);
    stars(ctx, u, 50, PW, 260, u * 3, 0.55);
    const B = [[70, 120, 26, 0], [170, 80, 34, 2], [262, 140, 24, 1], [120, 210, 20, 3], [230, 230, 22, 2]];
    const T = [[70, 410], [160, 404], [250, 410]];
    for (let i = 0; i < B.length; i++) {
      const b = B[i], yy = b[1] + u * 22, hitT = 0.8 + i * 0.35, hp = 1 - clamp((u - hitT) / 0.5);
      const ti = T[i % 3];
      // ateş çizgisi
      const f = mod(u * 3 + i * 0.37, 1);
      if (u > 0.5 && f < 0.35) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = 'rgba(255,210,110,0.85)'; ctx.lineWidth = 4; ctx.beginPath();
        const p0 = f / 0.35; ctx.moveTo(ti[0] + (b[0] - ti[0]) * p0, ti[1] - 30 + (yy - ti[1] + 30) * p0); ctx.lineTo(ti[0] + (b[0] - ti[0]) * Math.min(1, p0 + 0.2), ti[1] - 30 + (yy - ti[1] + 30) * Math.min(1, p0 + 0.2)); ctx.stroke();
        ctx.globalCompositeOperation = 'source-over';
      }
      if (hp > 0) fBlock(ctx, b[0], yy, b[2], b[3], i * 7, t + i, Math.max(0.15, hp));
      else {
        const k = u - hitT - 0.5;
        if (k < 1.2) for (let s = 0; s < 7; s++) {
          const a = s * TAU / 7 + i, d = 10 + k * 70;
          ctx.fillStyle = 'rgba(220,245,255,' + (1 - k / 1.2).toFixed(3) + ')';
          poly(ctx, [b[0] + Math.cos(a) * d, yy + Math.sin(a) * d + k * k * 30, b[0] + Math.cos(a + 0.3) * (d + 8), yy + Math.sin(a + 0.3) * (d + 8) + k * k * 30, b[0] + Math.cos(a) * (d + 4), yy + Math.sin(a) * (d + 4) + 6 + k * k * 30]); ctx.fill();
        }
      }
    }
    fGround(ctx, 430, u);
    for (let i = 0; i < 3; i++) { const b = B[i]; const ang = Math.atan2(b[0] - T[i][0], -(b[1] + u * 22 - T[i][1])); fTurret(ctx, T[i][0], T[i][1], ang * 0.8, mod(u * 3 + i * 0.37, 1) < 0.12 ? 1 : 0); }
    dome(ctx, 300, 462, 30, 1, u + 9, 2); dome(ctx, 20, 462, 26, 1, u + 9, 0);
    ht(ctx, 'rad', '#000000', -80, -60, 480, 600, 0.35);
    if (Lg > 0) { ctx.fillStyle = 'rgba(0,0,0,' + (0.55 * clamp(Lg / 0.3)).toFixed(3) + ')'; ctx.fillRect(0, 0, PW, PH); }
  }
  function fFg4(ctx, u) {
    const Lg = u - (F_LOGO - FS[3]);
    sfx(ctx, 'BAM!', 92, 190, 40, -0.15, clamp((u - 1.3) / 0.2) * (1 - clamp(Lg / 0.2)), '#ffe066', '#ff8a2a');
    caption(ctx, ['DALGA DALGA GELİYORLAR.', 'ÜSSÜ SEN KORUYACAKSIN!'], -8, 452, { a: clamp((u - 0.45) / 0.3), sizes: [20, 25], rot: 0.02, left: true, pad: 10, alpha: 1 - clamp(Lg / 0.25) });
  }
  function fLogo(ctx, cx, cy, L) {
    if (L <= 0) return;
    const s = L < 0.2 ? 2.5 - 1.6 * Math.pow(L / 0.2, 2) : 1 - 0.1 * Math.exp(-(L - 0.2) * 8) * Math.cos((L - 0.2) * 26);
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(0.05); ctx.scale(s, s); ctx.globalAlpha = clamp(L / 0.08);
    poly(ctx, [-152, -100, 150, -92, 146, 104, -146, 96]);
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.save(); ctx.translate(7, 9); ctx.fill(); ctx.restore();
    ctx.fillStyle = '#0b1220'; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = CAP; ctx.stroke();
    ht(ctx, 'lin', '#1d3a66', -140, -100, 280, 200, 0.8);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    const T = [['BUZ ÜSSÜ', -36, 70], ['SAVUNMASI', 44, 56]];
    for (let i = 0; i < 2; i++) {
      const y = T[i][1]; font(ctx, T[i][2], 700);
      ctx.lineWidth = 14; ctx.strokeStyle = INK; ctx.strokeText(T[i][0], 5, y + 7); ctx.strokeText(T[i][0], 0, y);
      ctx.fillStyle = lg(ctx, 0, y - 30, 0, y + 30, [0, '#ffffff', 0.45, '#c4ecff', 0.55, '#7cc4f0', 1, '#3d86c6']); ctx.fillText(T[i][0], 0, y);
    }
    font(ctx, 15, 700); ctx.fillStyle = CAP; ctx.fillText('SAYI #2', 0, -84);
    ctx.restore();
  }
  const FSC = [fScene1, fScene2, fScene3, fScene4], FFG = [fFg1, fFg2, fFg3, fFg4];
  function fPanelAt(t) { for (let i = FS.length - 1; i > 0; i--) if (t >= FS[i]) return i; return 0; }
  function fXform(i, u, t) {
    const e = eBack(u / 0.6), e2 = eOutC(u / 0.6), tilt = FTILT[i] * Math.PI / 180, type = FENTER[i];
    let x = 0, y = 0, r = tilt, s = 1;
    if (type === 'zoom') { s = 0.25 + 0.75 * e; r = tilt + (1 - e2) * 0.5; }
    else if (type === 'left') { x = -(1 - e2) * 420; r = tilt - (1 - e) * 0.25; }
    else if (type === 'right') { x = (1 - e2) * 420; r = tilt + (1 - e) * 0.25; }
    else { y = (1 - e2) * 720; r = tilt + (1 - e) * 0.15; }
    x += Math.sin(t * 0.53 + i * 1.7) * 2.5; y += Math.cos(t * 0.41 + i) * 2;
    r += Math.sin(t * 0.37 + i) * 0.006; s *= 1 + 0.012 * Math.sin(t * 0.3 + i);
    return { x: x, y: y, r: r, s: s };
  }
  function fDrawPanel(ctx, i, u, t, cx, cy, xf, dim, COS) {
    ctx.save();
    ctx.translate(cx + xf.x, cy + xf.y); ctx.rotate(xf.r); ctx.scale(xf.s, xf.s);
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(-PW / 2, -PH / 2 + 2, PW + 16, PH + 16);
    ctx.fillStyle = '#f1eadb'; ctx.fillRect(-PW / 2 - 9, -PH / 2 - 9, PW + 18, PH + 18);
    ctx.fillStyle = INK; ctx.fillRect(-PW / 2 - 5, -PH / 2 - 5, PW + 10, PH + 10);
    ctx.save(); ctx.beginPath(); ctx.rect(-PW / 2, -PH / 2, PW, PH); ctx.clip();
    ctx.translate(-PW / 2, -PH / 2);
    FSC[i](ctx, u, t, COS);
    ctx.restore();
    ctx.translate(-PW / 2, -PH / 2);
    FFG[i](ctx, u, t);
    if (dim > 0) { ctx.fillStyle = 'rgba(3,6,14,' + dim.toFixed(3) + ')'; ctx.fillRect(-10, -10, PW + 20, PH + 20); }
    ctx.restore();
  }
  function fDraw(ctx, t, ui) {
    ui = ui || {};
    if (ui.FONT) FONT = ui.FONT;
    if (ui.sled != null) SLED = ui.sled;
    const W = ui.W || 360, H = ui.H || 640, COS = ui.COS || (typeof window !== 'undefined' ? window.COS : null);
    t = Math.max(0, Math.min(F_DUR, +t || 0));
    const i = fPanelAt(t), u = t - FS[i], cx = W / 2, cy = Math.min(H * 0.475, 64 + PH / 2);
    TRANS = i > 0 && u < 0.6;
    if (!AVok && !TRANS && (i === 0 || i === 1)) buildAvatar(COS, FS[2] + 0.6);
    ctx.save();
    ctx.textBaseline = 'alphabetic'; ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.lineJoin = 'miter'; ctx.setLineDash([]);
    ctx.fillStyle = '#0a1220'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = rg(ctx, cx, H * 0.45, 40, cx, H * 0.45, H * 0.7, [0, '#16264a', 1, '#05080f']); ctx.fillRect(0, 0, W, H);
    ht(ctx, 'rad', '#1e3560', -40, -40, W + 80, H + 80, 0.5);
    const L = t - F_LOGO;
    let shx = 0, shy = 0;
    if (L > 0.2) { const amp = 9 * Math.exp(-(L - 0.2) * 6); shx = Math.sin(L * 97) * amp; shy = Math.cos(L * 83) * amp; }
    font(ctx, 15, 700); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = CAP;
    ctx.fillText('SAYI #2 · BUZ ÜSSÜ SAVUNMASI', 20, 36);
    for (let k = 0; k < FS.length; k++) {
      const x = W - 20 - (FS.length - k) * 21 + 3, f = k < i ? 1 : (k === i ? clamp(u / 4) : 0);
      ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(x, 33, 18, 5);
      if (f > 0) { ctx.fillStyle = CAP; ctx.fillRect(x, 33, 18 * f, 5); }
    }
    if (i > 0 && u < 0.6) {
      const p = eInOut(u / 0.6), pi = i - 1, pu = t - FS[pi], xf = fXform(pi, 9, t);
      const dir = FENTER[i] === 'left' ? 1 : -1;
      xf.s *= 1 - 0.14 * p; xf.x += dir * 50 * p; xf.y += 20 * p;
      fDrawPanel(ctx, pi, pu, t, cx, cy, xf, 0.65 * p, COS);
    }
    const xf = fXform(i, u, t); xf.x += shx; xf.y += shy;
    fDrawPanel(ctx, i, u, t, cx, cy, xf, 0, COS);
    if (L > 0) {
      fLogo(ctx, cx + shx * 0.5, cy - 6 + shy * 0.5, L);
      sfx(ctx, 'KRAK!', W - 78, cy + 150, 46, 0.18, clamp((L - 0.22) / 0.2), '#ffffff', '#7fd3ff');
      if (L > 0.2) { const fa = 0.6 * Math.exp(-(L - 0.2) * 12); if (fa > 0.01) { ctx.fillStyle = 'rgba(255,255,255,' + fa.toFixed(3) + ')'; ctx.fillRect(0, 0, W, H); } }
    }
    snow(ctx, t, W, H, 26, 34, 12, 0.45, 1.3);
    ctx.restore();
    return t >= F_DUR;
  }
  function fNext(t) {
    const i = fPanelAt(t);
    if (i < FS.length - 1) return FS[i + 1];
    if (t < F_LOGO - 0.05) return F_LOGO;
    return F_DUR;
  }
  (typeof window !== 'undefined' ? window : globalThis).FORT_COMIC = { duration: F_DUR, starts: FS.slice(), logoTime: F_LOGO, draw: fDraw, panelAt: fPanelAt, nextPanelTime: fNext };

  // oyun içi çizgi roman sahneleri (Altın Kasa, solucan deliği) aynı kalemi kullanır
  (typeof window !== 'undefined' ? window : globalThis).COMIC = { caption: caption, sfx: sfx, burst: burst, ht: ht, bubble: bubble, INK: INK, CAP: CAP, setFont: function (f) { if (f) FONT = f; } };

  (typeof window !== 'undefined' ? window : globalThis).INTRO = {
    duration: DURATION,
    starts: STARTS.slice(),
    logoTime: LOGO_T,
    draw: draw,
    panelAt: panelAt,
    nextPanelTime: nextPanelTime,
  };
})();
