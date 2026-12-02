/* Buzul Geçidi: düşmanlar ve bekçi yaratıkları.
   window.FOES.drawEnemy(ctx, e, x, y, t) · drawBoss(ctx, e, x, y, t) · drawMini(ctx, e, x, y, t) (e.mk 0..2) · drawMeteor(ctx, m, x, y, t) · drawMeteorShadow(ctx, x, y, r, k) · drawClassic(ctx, e, x, y, t) (mine/boat/skim/hunter/turret/whirl → true)
   Tarz game.js ile aynı: degrade dolgu, koyu kontur, 'lighter' ile radyal parıltı, shadowBlur yok. */
(function () {
  'use strict';
  const TAU = Math.PI * 2, PI = Math.PI;
  const OUT = 'rgba(5,10,20,0.85)';
  let c = null;      // o anki çizim bağlamı

  // ---------- yardımcılar ----------
  function A(a) { return (a < 0 ? 0 : a > 1 ? 1 : a).toFixed(3); }
  function rgba(r, g, b, a) { return 'rgba(' + Math.round(r) + ',' + Math.round(g) + ',' + Math.round(b) + ',' + A(a) + ')'; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function glow(x, y, r, col, a) {
    if (!(r > 0.2) || !(a > 0.004)) return;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(' + col + ',' + A(a) + ')');
    g.addColorStop(1, 'rgba(' + col + ',0)');
    c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function add() { c.save(); c.globalCompositeOperation = 'lighter'; }
  function end() { c.restore(); }
  function path(p) { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); }
  function line(p) { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); }
  function ell(x, y, rx, ry, rot) { c.beginPath(); c.ellipse(x, y, rx > 0.1 ? rx : 0.1, ry > 0.1 ? ry : 0.1, rot || 0, 0, TAU); }
  function lin(x0, y0, x1, y1, c0, c1, c2) {
    const g = c.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, c0);
    if (c2) { g.addColorStop(0.5, c1); g.addColorStop(1, c2); } else g.addColorStop(1, c1);
    return g;
  }
  function rad(x, y, r, c0, c1, c2) {
    const g = c.createRadialGradient(x - r * 0.3, y - r * 0.35, 0, x, y, r);
    g.addColorStop(0, c0);
    if (c2) { g.addColorStop(0.55, c1); g.addColorStop(1, c2); } else g.addColorStop(1, c1);
    return g;
  }
  // degrade dolgulu çokgen + kontur (line === 0: kontursuz)
  function shape(p, x0, y0, x1, y1, c0, c1, fl, ln, lw) {
    path(p);
    c.fillStyle = fl ? '#ffffff' : lin(x0, y0, x1, y1, c0, c1); c.fill();
    if (ln !== 0) { c.strokeStyle = ln || OUT; c.lineWidth = lw || 1.6; c.lineJoin = 'round'; c.stroke(); }
  }
  function eye(x, y, r, col, gm) {
    add(); glow(x, y, r * (gm || 3), col, 0.7); end();
    c.fillStyle = 'rgb(' + col + ')'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x - r * 0.3, y - r * 0.3, r * 0.4, 0, TAU); c.fill();
  }
  // =====================================================================
  //  DÜŞMANLAR
  // =====================================================================

  // BUZ EŞEKARISI: kristal göğüs, çizgili karın, aşağı bakan iğne, vızıldayan 4 kanat
  function wasp(e, x, y, t, fl) {
    const ph = e.ph || 0;
    x += Math.sin(t * 3.7 + ph * 2) * 0.8; y += Math.sin(t * 6 + ph) * 1.2;
    c.fillStyle = 'rgba(0,0,0,0.2)'; ell(x + 5, y + 11, 7, 3.5); c.fill();
    // bacaklar
    c.strokeStyle = 'rgba(10,15,25,0.9)'; c.lineWidth = 1; c.lineCap = 'round'; c.beginPath();
    for (let s = -1; s <= 1; s += 2) for (let q = 0; q < 3; q++) {
      const ly = y - 3 + q * 1.8, k = Math.sin(t * 9 + q + ph) * 0.6;
      c.moveTo(x + s * 2.5, ly); c.lineTo(x + s * 5.5, ly + 1 + q * 0.6 + k); c.lineTo(x + s * 6.6, ly + 3.2 + q * 0.8);
    }
    c.stroke();
    // karın: buz mavisi taban, kehribar şeritler
    const ax = x, ay = y + 3.8;
    ell(ax, ay, 4.8, 5.6); c.fillStyle = fl ? '#ffffff' : lin(ax - 5, 0, ax + 5, 0, '#e4f7ff', '#7cc6ea', '#2f78a8'); c.fill();
    if (!fl) {
      c.save(); ell(ax, ay, 4.8, 5.6); c.clip();
      c.fillStyle = lin(ax - 5, 0, ax + 5, 0, '#ffe08a', '#f0a020', '#9a4e06');
      for (let q = 0; q < 3; q++) c.fillRect(ax - 6, ay - 3.4 + q * 3, 12, 1.5);
      c.fillStyle = 'rgba(255,255,255,0.4)'; ell(ax - 1.7, ay - 1.6, 1.3, 3.2, 0.2); c.fill();
      c.restore();
    }
    ell(ax, ay, 4.8, 5.6); c.strokeStyle = OUT; c.lineWidth = 1.3; c.stroke();
    // iğne (oyuncuya doğru)
    shape([ax - 1.7, ay + 4.8, ax + 1.7, ay + 4.8, ax, ay + 10.8], ax - 2, 0, ax + 2, 0, '#7d8ea4', '#10161e', fl, OUT, 1);
    add(); glow(ax, ay + 10.5, 4.5, '255,190,80', 0.4 + 0.3 * Math.sin(t * 10 + ph)); end();
    // kristal göğüs
    shape([x, y - 5.4, x + 3.9, y - 3.4, x + 3.6, y + 0.4, x, y + 2, x - 3.6, y + 0.4, x - 3.9, y - 3.4], x - 4, y - 5, x + 4, y + 2, '#f2fbff', '#3f97cc', fl, OUT, 1.3);
    shape([x, y - 5.4, x + 3.9, y - 3.4, x, y - 1.5, x - 3.9, y - 3.4], x - 4, y - 5, x + 3, y - 2, '#ffffff', '#b4e8ff', fl, 0);
    // baş, antenler, bileşik gözler
    shape([x, y - 10, x + 3.3, y - 7.6, x + 2.4, y - 5, x - 2.4, y - 5, x - 3.3, y - 7.6], x, y - 10, x, y - 5, '#41536a', '#0e151e', fl, OUT, 1.1);
    c.strokeStyle = '#1a2230'; c.lineWidth = 0.9; c.beginPath();
    c.moveTo(x - 1, y - 9.6); c.quadraticCurveTo(x - 2.4, y - 13, x - 4.6, y - 13.2);
    c.moveTo(x + 1, y - 9.6); c.quadraticCurveTo(x + 2.4, y - 13, x + 4.6, y - 13.2);
    c.stroke();
    eye(x - 1.9, y - 7.6, 1.25, '255,170,40'); eye(x + 1.9, y - 7.6, 1.25, '255,170,40');
    // kanatlar: hızlı çırpma, yarı saydam
    const fq = t * 58 + ph;
    c.lineWidth = 0.8;
    for (let k = 0; k < 2; k++) for (let s = -1; s <= 1; s += 2) {
      const sw = Math.sin(fq + k * 1.3 + (s > 0 ? 0 : 0.4)), a0 = (k ? 0.42 : -0.32) + sw * 0.3, a = s > 0 ? a0 : PI - a0;
      const len = (k ? 7 : 10.5) * (0.72 + 0.28 * Math.abs(Math.cos(fq + k * 1.3))), bx = x + s * 2.4, by = y - 2.8 + k * 1.9;
      const ca = Math.cos(a), sa = Math.sin(a);
      ell(bx + ca * len * 0.5, by + sa * len * 0.5, len * 0.5, k ? 2.3 : 2.9, a);
      c.fillStyle = fl ? 'rgba(255,255,255,0.85)' : 'rgba(190,235,255,0.32)'; c.fill();
      c.strokeStyle = 'rgba(30,70,110,0.55)'; c.stroke();
      c.strokeStyle = 'rgba(235,250,255,0.65)'; c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + ca * len * 0.9, by + sa * len * 0.9); c.stroke();
    }
    add(); const sh = 0.12 + 0.08 * Math.sin(fq * 0.5); glow(x - 7, y - 2, 7, '170,230,255', sh); glow(x + 7, y - 2, 7, '170,230,255', sh); end();
  }

  // DENİZALTI: burun aşağıda; e.sub 0 su üstü (köpük halkası), 1 tamamen dalmış (soluk, mavi, sadece halkalar)
  function sub(e, x, y, t, fl) {
    const ph = e.ph || 0, sb = clamp(e.sub || 0, 0, 1), ch = clamp(e.charge || 0, 0, 1), vis = 1 - sb;
    // su halkaları
    c.lineWidth = 1;
    for (let q = 0; q < 2; q++) {
      const p = (t * 0.6 + q * 0.5 + ph * 0.16) % 1;
      c.strokeStyle = rgba(215, 240, 255, (1 - p) * (0.12 + 0.4 * sb));
      ell(x, y, 8 + p * 12, 13 + p * 9); c.stroke();
    }
    // su üstündeyse: gölge + köpük halkası
    if (vis > 0.05) {
      c.fillStyle = rgba(0, 0, 0, 0.25 * vis); ell(x + 3, y + 4, 8, 13); c.fill();
      c.strokeStyle = rgba(240, 250, 255, 0.55 * vis); c.lineWidth = 1.4;
      ell(x, y + 0.5, 9.5 + Math.sin(t * 5 + ph) * 0.6, 15.5); c.stroke();
      c.fillStyle = rgba(245, 252, 255, 0.75 * vis); c.beginPath();
      for (let q = 0; q < 12; q++) {
        const a = q * 0.5236 + t * 0.7 + ph, j = 1 + 0.18 * Math.sin(t * 9 + q * 2.1), r = 0.9 + (q % 3) * 0.35;
        const px = x + Math.cos(a) * 11.5 * j, py = y + Math.sin(a) * 17.5 * j;
        c.moveTo(px + r, py); c.arc(px, py, r, 0, TAU);
      }
      c.fill();
    }
    c.save(); c.globalAlpha = 0.2 + 0.8 * vis;
    // kıç dümenleri
    shape([x - 12, y - 10.5, x - 5, y - 12, x + 5, y - 12, x + 12, y - 10.5, x + 11, y - 8.5, x - 11, y - 8.5], x, y - 12, x, y - 8.5, '#6a7c93', '#1a222d', fl, OUT, 1.2);
    shape([x - 1, y - 15, x + 1, y - 15, x + 1, y - 10, x - 1, y - 10], x, y - 15, x, y - 10, '#3a4656', '#11171f', fl, OUT, 1);
    // gövde
    ell(x, y, 5.8, 13); c.fillStyle = fl ? '#ffffff' : lin(x - 6, 0, x + 6, 0, '#7489a3', '#2f3b4d', '#0d131b'); c.fill();
    c.strokeStyle = OUT; c.lineWidth = 1.4; c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.18)'; ell(x - 2, y - 1, 1.2, 9.5); c.fill();
    c.strokeStyle = 'rgba(5,10,20,0.45)'; c.lineWidth = 0.8; c.beginPath();
    c.moveTo(x - 3.5, y - 9); c.lineTo(x + 3.5, y - 9); c.moveTo(x - 4.2, y + 7); c.lineTo(x + 4.2, y + 7); c.stroke();
    // baş dümenleri
    for (let s = -1; s <= 1; s += 2) shape([x + s * 5, y + 3.8, x + s * 10.5, y + 5.8, x + s * 10.5, y + 7.4, x + s * 5, y + 7.2], x + s * 5, 0, x + s * 10, 0, '#5d6f86', '#1a222d', fl, OUT, 1);
    // kule
    shape([x, y - 6.5, x + 2.4, y - 3, x + 2.8, y + 1, x + 1.6, y + 3.3, x - 1.6, y + 3.3, x - 2.8, y + 1, x - 2.4, y - 3], x - 3, y - 6, x + 3, y + 3, '#8a9db4', '#1d2733', fl, OUT, 1.2);
    c.strokeStyle = 'rgba(5,10,20,0.9)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x - 5, y + 0.4); c.lineTo(x + 5, y + 0.4); c.stroke();
    if (sb > 0.02) {      // su altında mavi örtü
      c.fillStyle = rgba(25, 95, 150, sb * 0.6);
      ell(x, y, 5.9, 13.1); c.fill();
    }
    c.restore();
    // periskop (her zaman suyun üstünde)
    c.strokeStyle = '#141b24'; c.lineWidth = 1.4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x, y - 1); c.lineTo(x + 2, y - 5); c.stroke();
    c.fillStyle = '#d2ecff'; c.beginPath(); c.arc(x + 2, y - 5, 1.2, 0, TAU); c.fill();
    add(); glow(x + 2, y - 5, 4, '200,235,255', 0.35 + 0.25 * Math.sin(t * 4 + ph)); end();
    if (sb > 0.3) {      // periskop dümen suyu
      c.strokeStyle = rgba(230, 245, 255, 0.55 * sb); c.lineWidth = 1;
      c.beginPath(); c.moveTo(x + 2, y - 5); c.lineTo(x - 1.5, y - 13); c.moveTo(x + 2, y - 5); c.lineTo(x + 5.5, y - 13); c.stroke();
      ell(x + 2, y - 5, 2.6, 1.6); c.stroke();
    }
    // halka atışı öncesi parlayan delikler
    if (ch > 0.01) {
      const P = [-5.2, -7, 5.2, -7, -6, 0, 6, 0, -5, 7, 5, 7];
      add();
      for (let q = 0; q < 6; q++) glow(x + P[q * 2], y + P[q * 2 + 1], 3 + ch * 6, '110,230,255', ch * (0.55 + 0.35 * Math.sin(t * 24 + q)));
      c.strokeStyle = rgba(140, 230, 255, ch * 0.45); c.lineWidth = 1.5;
      c.beginPath(); c.arc(x, y, 19 - ch * 3, 0, TAU); c.stroke();
      end();
      c.fillStyle = rgba(225, 250, 255, 0.35 + 0.65 * ch); c.beginPath();
      for (let q = 0; q < 6; q++) { const px = x + P[q * 2], py = y + P[q * 2 + 1]; c.moveTo(px + 1.1, py); c.arc(px, py, 1.1, 0, TAU); }
      c.fill();
    }
  }

  // KRİSTAL ÇEKİRDEK: dönen altıgen çift piramit, içte atan çekirdek
  function crystal(e, x, y, t, fl) {
    const ph = e.ph || 0, yy = y + Math.sin(t * 2 + ph) * 1.8, rot = t * 0.9 + ph, pul = 0.5 + 0.5 * Math.sin(t * 4 + ph);
    c.fillStyle = 'rgba(0,0,0,0.2)'; ell(x + 4, y + 13, 8, 3.2); c.fill();
    add(); glow(x, yy, 20, '140,220,255', 0.2 + 0.15 * pul); end();
    const N = 6, RX = 10, RY = 3.4, TOP = -11.5, BOT = 10.5, eq = [];
    for (let i = 0; i < N; i++) { const a = rot + i * TAU / N; eq.push(x + Math.cos(a) * RX, yy + Math.sin(a) * RY); }
    const faces = [];
    for (let i = 0; i < N; i++) {
      const m = rot + (i + 0.5) * TAU / N, j = (i + 1) % N;
      faces.push([Math.sin(m), m, i, j, 1], [Math.sin(m), m, i, j, 0]);
    }
    faces.sort(function (a, b) { return a[0] - b[0]; });
    let coreDone = false;
    for (let f = 0; f < faces.length; f++) {
      const F = faces[f], front = F[0] > 0, up = F[4];
      if (front && !coreDone) {      // arka yüzlerden sonra çekirdek
        coreDone = true;
        add(); glow(x, yy - 0.5, 8 + pul * 3, '170,240,255', 0.6 + 0.3 * pul); glow(x, yy - 0.5, 3, '255,255,255', 0.9); end();
      }
      const ax = x, ay = yy + (up ? TOP : BOT), i = F[2], j = F[3];
      path([ax, ay, eq[i * 2], eq[i * 2 + 1], eq[j * 2], eq[j * 2 + 1]]);
      const lum = 0.5 + 0.5 * Math.cos(F[1] + 2.4), k = (up ? 1 : 0.68) * (front ? 1 : 0.55);
      if (fl) c.fillStyle = 'rgba(255,255,255,0.95)';
      else c.fillStyle = rgba((70 + 175 * lum) * k + (up ? 0 : 30), (140 + 112 * lum) * k, (215 + 40 * lum) * k + (up ? 0 : 20), front ? 0.8 : 0.95);
      c.fill();
      c.strokeStyle = front ? 'rgba(8,22,45,0.85)' : 'rgba(8,22,45,0.5)'; c.lineWidth = front ? 1.1 : 0.8; c.lineJoin = 'round'; c.stroke();
    }
    add();
    glow(x, yy, 5 + pul * 2, '200,250,255', 0.35 + 0.35 * pul);
    const sp = (t * 0.7 + ph) % 1;      // tepede kıvılcım
    if (sp < 0.25) { const s = Math.sin(sp * 4 * PI) * 3.5; c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x - s, yy + TOP); c.lineTo(x + s, yy + TOP); c.moveTo(x, yy + TOP - s); c.lineTo(x, yy + TOP + s); c.stroke(); }
    end();
  }

  // KIRIK KRİSTAL: dönen küçük sivri parça, pembe-mor parıltı
  function shard(e, x, y, t, fl) {
    const ph = e.ph || 0, a = t * 7 + ph * 3;
    c.fillStyle = 'rgba(0,0,0,0.18)'; ell(x + 3, y + 6, 4.5, 2.2); c.fill();
    add(); glow(x, y, 12, '255,110,230', 0.4 + 0.2 * Math.sin(t * 9 + ph)); end();
    c.save(); c.translate(x, y); c.rotate(a);
    shape([0, -7.5, 2.8, -1.4, 1.7, 5.5, -1.3, 6.8, -3.3, 0.4], -3, -7, 3, 7, '#ffd6f6', '#8a2fd0', fl, OUT, 1.2);
    shape([0, -7.5, 2.8, -1.4, 0, 0.6], 0, -7, 2, 0, '#ffffff', '#ff9be8', fl, 0);
    c.strokeStyle = 'rgba(255,230,250,0.6)'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(0, 0.6); c.lineTo(-1.3, 6.8); c.stroke();
    c.restore();
    add(); glow(x + Math.cos(a - PI / 2) * 7, y + Math.sin(a - PI / 2) * 7, 3.5, '255,220,250', 0.6); end();
  }

  // HAVAN BOTU: zırhlı mavna, oyuncuya doğru yukarı kalkık kalın havan topu
  function mortar(e, x, y, t, fl) {
    const ph = e.ph || 0, ch = clamp(e.charge || 0, 0, 1);
    y += Math.sin(t * 2.2 + ph) * 0.6;
    // dümen suyu + gölge
    c.strokeStyle = 'rgba(210,235,255,0.35)'; c.lineWidth = 1.4; c.beginPath();
    c.moveTo(x - 10, y - 9); c.lineTo(x - 16, y - 18); c.moveTo(x + 10, y - 9); c.lineTo(x + 16, y - 18); c.stroke();
    c.fillStyle = 'rgba(0,0,0,0.28)'; ell(x + 3, y + 5, 14, 8.5); c.fill();
    // lastik tamponlar
    c.fillStyle = '#141820';
    for (let s = -1; s <= 1; s += 2) for (let q = 0; q < 2; q++) { ell(x + s * 13, y - 2 + q * 6, 1.8, 2.4); c.fill(); }
    // gövde ve güverte
    shape([x - 9, y - 9.5, x + 9, y - 9.5, x + 13, y - 5, x + 13, y + 5, x + 9, y + 10, x - 9, y + 10, x - 13, y + 5, x - 13, y - 5], x, y - 10, x, y + 10, '#7d8896', '#232a33', fl, OUT, 1.6);
    shape([x - 9, y - 6.5, x + 9, y - 6.5, x + 10.5, y - 3, x + 10.5, y + 5, x + 7.5, y + 7.5, x - 7.5, y + 7.5, x - 10.5, y + 5, x - 10.5, y - 3], x - 10, y - 6, x + 10, y + 7, '#9eabba', '#46505d', fl, 'rgba(5,10,20,0.6)', 1);
    // perçinler
    c.fillStyle = 'rgba(20,26,34,0.75)'; c.beginPath();
    for (let q = 0; q < 5; q++) { const px = x - 8 + q * 4; c.moveTo(px + 0.6, y - 8); c.arc(px, y - 8, 0.6, 0, TAU); c.moveTo(px + 0.6, y + 8.8); c.arc(px, y + 8.8, 0.6, 0, TAU); }
    c.fill();
    // kıçta kabin
    shape([x - 5, y - 9, x + 5, y - 9, x + 5, y - 5, x - 5, y - 5], x, y - 9, x, y - 5, '#5b6572', '#1d232b', fl, OUT, 1);
    c.fillStyle = '#ffd27a'; c.fillRect(x - 3.5, y - 7.6, 2, 1.4); c.fillRect(x + 1.5, y - 7.6, 2, 1.4);
    // taret halkası
    ell(x, y - 0.5, 6.2, 5.6); c.fillStyle = fl ? '#ffffff' : rad(x, y - 0.5, 6.2, '#b8c3cf', '#55606d', '#262d36'); c.fill();
    c.strokeStyle = OUT; c.lineWidth = 1.3; c.stroke();
    // namlu: tabandan oyuncuya doğru genişleyen (kamera yönüne kalkık) boru
    const mx = x, my = y + 6;
    shape([x - 3.2, y - 1, x + 3.2, y - 1, x + 4.8, my, x - 4.8, my], x - 5, 0, x + 5, 0, '#5a6573', '#c4ced9', fl, OUT, 1.3);
    c.strokeStyle = 'rgba(5,10,20,0.55)'; c.lineWidth = 1; c.beginPath();
    c.moveTo(x - 3.7, y + 1.8); c.lineTo(x + 3.7, y + 1.8); c.moveTo(x - 4.2, y + 3.8); c.lineTo(x + 4.2, y + 3.8); c.stroke();
    if (ch > 0.01) { add(); c.strokeStyle = rgba(255, 150, 60, ch * 0.7); c.lineWidth = 1.2; path([x - 3.2, y - 1, x + 3.2, y - 1, x + 4.8, my, x - 4.8, my]); c.stroke(); end(); }
    ell(mx, my, 5.2, 3.1); c.fillStyle = fl ? '#ffffff' : '#2a313b'; c.fill(); c.strokeStyle = OUT; c.lineWidth = 1.2; c.stroke();
    ell(mx, my, 3.4, 1.9);
    c.fillStyle = ch > 0.01 ? rgba(255, 120 + 120 * ch, 40 + 80 * ch, 0.35 + 0.65 * ch) : '#06080b'; c.fill();
    if (ch > 0.01) { add(); glow(mx, my, 6 + ch * 10, '255,150,60', ch * (0.6 + 0.3 * Math.sin(t * 22))); glow(mx, my, 3, '255,240,200', ch); end(); }
  }

  const ENEMY = { wasp: wasp, sub: sub, crystal: crystal, shard: shard, mortar: mortar };

  // =====================================================================
  //  BEKÇİLER (5..9)
  // =====================================================================
  // Yukarıdan bakış: her türün gövdesi, hareketli uzuvları ve ışık organları.
  const creature = (name, pale, color, deep, light, body, limb, marks, eyes, flex) => ({
    name, pale, color, deep, light, body: new Path2D(body), limb: new Path2D(limb),
    marks: new Path2D(marks), eyes, flex
  });
  const BOSS = [
    creature('YANKI VATOZU', '#c5fff1', '#368c83', '#163651', '105,255,204',
      'M0 -29 Q13 -25 19 -10 L20 9 Q12 26 0 30 Q-12 26 -20 9 L-19 -10 Q-13 -25 0 -29Z',
      'M8 -12 Q31 -29 59 -14 Q51 -7 47 7 Q38 5 33 23 Q23 20 13 14Z',
      'M0 -22 Q-10 -12 -11 5 M0 -22 Q10 -12 11 5 M-12 15 Q0 21 12 15', [[-9,9],[9,9],[0,20]], 0.12),
    creature('SARMAL YENGEÇ', '#fff2cb', '#cc6149', '#542339', '255,147,105',
      'M0 -21 C20 -27 28 -10 20 7 Q15 17 0 21 Q-15 17 -20 7 C-28 -10 -20 -27 0 -21Z',
      'M14 -14 L34 -23 L42 -17 L29 -16 L21 -8 L39 -10 L50 2 L41 0 L24 1 Q46 -1 50 17 L45 33 L35 31 L40 20 L31 23 L26 17 L19 11Z',
      'M-14 -9 Q0 -17 14 -9 M-15 0 Q0 -9 15 0 M-10 9 Q0 4 10 9', [[-8,13],[8,13]], 0.15),
    creature('BORAN PERVANESİ', '#fff6db', '#a786dc', '#3d2d66', '255,207,143',
      'M0 -34 Q9 -26 8 -15 Q19 -1 13 13 L4 28 L0 34 L-4 28 L-13 13 Q-19 -1 -8 -15 Q-9 -26 0 -34Z',
      'M7 -8 C21 -34 47 -40 55 -22 Q59 -6 31 1 Q53 9 42 25 Q28 34 10 13Z',
      'M-5 -13 L5 -13 M-8 -5 L8 -5 M-9 3 L9 3 M-6 11 L6 11', [[-5,18],[5,18]], 0.20),
    creature('KABUK KIRAN', '#e8f8d3', '#799459', '#253e46', '205,252,131',
      'M0 -27 Q24 -28 31 -10 Q35 11 19 23 L13 34 L2 28 L0 20 L-2 28 L-13 34 L-19 23 Q-35 11 -31 -10 Q-24 -28 0 -27Z',
      'M20 -12 Q39 -24 48 -10 L45 4 L34 -2 L29 10 L43 12 L40 25 L26 21 L17 12Z',
      'M0 -23 L0 12 M-21 -14 Q0 -7 21 -14 M-25 -4 Q0 5 25 -4 M-20 8 Q0 16 20 8', [[-10,20],[10,20]], 0.08),
    creature('DON ANEMONU', '#f8e8ff', '#bf599b', '#4a295c', '255,153,226',
      'M0 -25 C8 -16 16 -28 21 -17 S31 -4 24 4 S23 23 12 19 Q0 32 -12 19 C-23 23 -17 9 -24 4 S-26 -5 -21 -17 S-8 -16 0 -25Z',
      'M11 -13 C29 -49 43 -30 42 -18 Q37 -8 32 -13 Q38 -22 30 -20 Q23 -15 24 -4 Q38 -14 48 -3 Q55 5 46 13 Q38 17 38 10 Q46 7 39 3 L21 11Z',
      'M-15 -10 Q0 1 15 -10 M-17 4 Q0 14 17 4 M0 -15 L0 13', [[-12,10],[0,16],[12,10]], 0.13),
    creature('İKİKUYRUK', '#dafff4', '#458fad', '#24335d', '114,238,255',
      'M0 -40 C18 -38 22 -23 13 -11 Q7 -3 18 8 L15 20 L5 26 L0 21 L-5 26 L-15 20 L-18 8 Q-7 -3 -13 -11 C-22 -23 -18 -38 0 -40Z',
      'M7 -12 C38 -15 40 -32 26 -45 Q55 -42 51 -22 Q49 -7 20 3 L29 17 L14 13Z',
      'M-12 -24 Q0 -16 12 -24 M-9 -12 Q0 -5 9 -12 M-8 6 L0 12 L8 6', [[-9,15],[9,15]], 0.18),
    creature('ALTI KOLLU MERCAN', '#ffe7fc', '#914fc1', '#352858', '222,156,255',
      'M0 -27 Q8 -18 15 -19 L23 -7 L21 13 L10 22 L0 29 L-10 22 L-21 13 L-23 -7 L-15 -19 Q-8 -18 0 -27Z',
      'M10 -15 L19 -32 L23 -25 L23 -43 L30 -34 L32 -22 L39 -27 L37 -12 L26 -2 L46 -11 L42 -1 L53 1 L43 8 L32 8 L41 22 L30 20 L23 13 L16 11Z',
      'M0 -20 L10 -10 L17 -6 L12 8 L0 17 L-12 8 L-17 -6 L-10 -10Z', [[0,3],[-8,11],[8,11]], 0.09),
    creature('ÇIĞ MAMUTU', '#f0f6f8', '#8c9eab', '#3f405b', '145,218,255',
      'M0 -29 Q25 -34 30 -14 Q34 5 23 14 L14 25 L8 23 Q10 37 0 40 Q-10 37 -8 23 L-14 25 L-23 14 Q-34 5 -30 -14 Q-25 -34 0 -29Z',
      'M18 -14 Q40 -20 46 -7 Q48 7 35 12 L27 7 Q39 3 35 -4 L21 -3Z M17 15 Q41 22 41 39 Q28 31 12 26Z',
      'M-22 -14 L-17 -9 L-22 -4 L-16 2 M22 -14 L17 -9 L22 -4 L16 2 M-4 25 L4 25 M-3 31 L3 31', [[-10,13],[10,13]], 0.06),
    creature('SİS MÜREKKEBİ', '#e5d9ff', '#7055b3', '#22203e', '191,145,255',
      'M0 -36 C18 -37 28 -15 20 -2 L15 12 Q10 26 0 22 Q-10 26 -15 12 L-20 -2 C-28 -15 -18 -37 0 -36Z',
      'M11 -7 C21 -5 30 -15 46 -9 Q52 -7 55 0 Q44 -5 33 3 Q48 0 53 13 Q36 9 21 17 Q43 18 41 34 Q31 25 14 19Z',
      'M0 -29 Q-17 -17 -12 0 M0 -29 Q17 -17 12 0 M-6 -7 Q0 -17 6 -7', [[-8,7],[8,7],[0,16]], 0.21),
    creature('AURORA EJDERİ', '#fffbd8', '#5f9ec0', '#343377', '191,255,232',
      'M0 -47 Q14 -39 10 -22 Q20 -10 14 4 L14 15 L8 18 L3 33 L0 28 L-3 33 L-8 18 L-14 15 L-14 4 Q-20 -10 -10 -22 Q-14 -39 0 -47Z',
      'M9 -13 Q25 -41 59 -37 L48 -23 L59 -15 L44 -14 L55 -2 Q33 -4 31 17 L23 24 L19 10 L13 14Z',
      'M0 -35 L6 -25 L0 -16 L-6 -25Z M-10 -8 L0 0 L10 -8 M-10 2 L0 10 L10 2 M-5 17 L0 21 L5 17', [[-9,13],[9,13],[0,24]], 0.17)
  ];
  const MINI = [
    creature('KIRAĞI BUKALEMONU', '#e7ffd1', '#62955c', '#284944', '177,255,113',
      'M0 -38 C13 -39 23 -27 17 -19 Q10 -15 8 -26 Q5 -20 11 -9 Q21 1 12 22 L0 30 L-12 22 Q-21 1 -11 -9 Q-10 -30 0 -38Z',
      'M10 -13 Q25 -25 35 -13 L29 -7 L23 -11 L16 2 L32 6 L37 17 L28 20 L22 14 L11 16Z',
      'M-6 -6 L0 1 L6 -6 M-9 3 L0 9 L9 3', [[-9,17],[9,17]], 0.12),
    creature('MÜREKKEP TOMURCUĞU', '#ffecff', '#a66dc5', '#4e2c65', '255,164,234',
      'M0 -29 C25 -30 28 -9 17 4 L11 16 L0 22 L-11 16 L-17 4 C-28 -9 -25 -30 0 -29Z',
      'M12 -4 Q36 -2 37 18 Q41 28 48 19 Q48 39 34 32 Q26 29 22 15 L16 23 L11 13Z',
      'M-13 -12 Q0 -21 13 -12 M-15 -5 Q0 -14 15 -5', [[-8,4],[8,4]], 0.19),
    creature('BUZKIRAN KIRLANGIÇ', '#e9fcff', '#398caf', '#28406e', '131,227,255',
      'M0 -30 L8 -18 L8 -6 Q18 7 7 21 L0 33 L-7 21 Q-18 7 -8 -6 L-8 -18Z',
      'M7 -6 Q25 -23 56 -20 L40 -7 L51 -1 L31 3 L24 14 L12 11Z',
      'M-6 -15 L0 -8 L6 -15 M-7 2 L0 10 L7 2', [[-6,12],[6,12]], 0.22)
  ];

  function drawCreature(ctx, e, x, y, t, art, scale) {
    if (!art) return;
    c = ctx;
    c.save();
    const charge = clamp(e.ulti || 0, 0, 1);
    const lunge = clamp(e.lunge || 0, 0, 1);
    const phase = t * 3.4 + (e.ph || 0);
    const hurt = e.maxHp && e.hp / e.maxHp < 0.4;
    const open = e.armorOpen > 0;
    const light = hurt ? '255,117,95' : art.light;
    c.translate(x, y);
    c.scale(scale, scale);
    c.fillStyle = 'rgba(4,15,29,0.36)';
    ell(6, 12, 43, 21, -0.2); c.fill();
    c.translate(0, Math.sin(phase) * 2);
    c.scale(1 - lunge * 0.08, 1 + lunge * 0.18);
    c.lineJoin = 'round';
    c.lineWidth = 2.2;
    c.strokeStyle = OUT;
    const skin = lin(-20, -32, 22, 27, art.pale, art.color, art.deep);
    for (const side of [-1, 1]) {
      c.save();
      c.scale(side, 1);
      c.rotate(Math.sin(phase + side * 0.4) * art.flex + charge * 0.13 - Number(open) * 0.14);
      c.fillStyle = e.flash > 0 ? '#fff4f8' : skin;
      c.fill(art.limb); c.stroke(art.limb);
      c.lineWidth = 0.7;
      c.strokeStyle = 'rgba(238,252,255,0.42)';
      c.translate(-0.8, -0.8);
      c.stroke(art.limb);
      c.restore();
    }
    c.fillStyle = e.flash > 0 ? '#ffffff' : skin;
    c.fill(art.body); c.stroke(art.body);
    c.lineWidth = 1.45;
    c.strokeStyle = 'rgba(' + light + ',' + A(0.38 + charge * 0.6) + ')';
    c.stroke(art.marks);
    for (const [ex, ey] of art.eyes) {
      c.fillStyle = '#162338';
      ell(ex, ey, 4.7, 3.4); c.fill();
      eye(ex, ey, 2.1 + charge * 1.35, light);
    }
    if (charge > 0) {
      add();
      glow(0, 12, 20 + charge * 22, light, charge * 0.52);
      c.lineWidth = 1.4;
      c.strokeStyle = 'rgba(' + light + ',' + A(charge * 0.75) + ')';
      ell(0, 12, 28 - charge * 16, 17 - charge * 8); c.stroke();
      end();
    }
    c.restore();
  }

  function fr(v) { return v - Math.floor(v); }

  // ---------- METEOR: buz/kaya göktaşı, aşağı (oyuncuya) düşer; önde (altta) sıcak parıltı, arkada (üstte) ~4r alev izi ----------
  const MROCK = [1, 0.82, 1.05, 0.9, 0.78, 1.0, 0.86, 1.08, 0.93, 0.8];      // 10 köşe yarıçap çarpanı
  function meteor(m, x, y, t) {
    const r = clamp(+m.r || 10, 4, 40), rot = +m.rot || 0, ph = m.ph || 0, fk = 0.5 + 0.5 * Math.sin(t * 23 + ph);
    const L = r * 4, sw = Math.sin(t * 9 + ph) * r * 0.25;
    add();      // alev izi: 3 katman, dışı turuncu içi beyaz
    for (let k = 0; k < 3; k++) {
      const w = r * (1.1 - k * 0.3), len = L * (1 - k * 0.22), col = k === 0 ? '255,110,40' : k === 1 ? '255,180,70' : '255,245,210';
      c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(x - w * 0.6 + sw, y - len * 0.5, x + sw * 1.5, y - len); c.quadraticCurveTo(x + w * 0.6 + sw, y - len * 0.5, x + w, y); c.closePath();
      c.fillStyle = lin(0, y, 0, y - len, 'rgba(' + col + ',' + A(0.55 - k * 0.1 + fk * 0.1) + ')', 'rgba(' + col + ',0)'); c.fill();
    }
    for (let i = 0; i < 5; i++) {      // kıvılcımlar
      const p = fr(t * 2.2 + i / 5 + ph), px = x + Math.sin(t * 5 + i * 2.1) * r * 0.6 * p, py = y - p * L * 1.1;
      c.fillStyle = rgba(255, 220, 150, (1 - p) * 0.9); c.beginPath(); c.arc(px, py, 0.6 + (1 - p) * r * 0.08, 0, TAU); c.fill();
    }
    glow(x, y + r * 0.5, r * 2.2, '255,150,60', 0.35 + fk * 0.15);
    end();
    // kaya: düzensiz 10-gen
    const P = [];
    for (let i = 0; i < 10; i++) { const a = rot + i * TAU / 10, rr = r * MROCK[i]; P.push(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    path(P); c.fillStyle = lin(x, y - r, x, y + r, '#5a4a44', '#2a221f', '#120d0c'); c.fill();
    c.strokeStyle = OUT; c.lineWidth = 1.5; c.lineJoin = 'round'; c.stroke();
    c.save(); path(P); c.clip();
    c.translate(x, y); c.rotate(rot);      // buz yüzleri + kraterler kayayla döner
    for (let i = 0; i < 4; i++) {
      const a = i * 1.57 + 0.4, d = r * 0.45, fx = Math.cos(a) * d, fy = Math.sin(a) * d, s = r * (0.28 + (i % 2) * 0.12);
      path([fx, fy - s, fx + s * 0.9, fy + s * 0.3, fx - s * 0.5, fy + s * 0.7]);
      c.fillStyle = lin(fx - s, fy - s, fx + s, fy + s, 'rgba(230,248,255,0.9)', 'rgba(110,180,230,0.55)'); c.fill();
      c.strokeStyle = 'rgba(20,50,80,0.6)'; c.lineWidth = 0.8; c.stroke();
      c.strokeStyle = 'rgba(255,255,255,0.7)'; c.beginPath(); c.moveTo(fx, fy - s * 0.8); c.lineTo(fx + s * 0.5, fy); c.stroke();
    }
    c.fillStyle = 'rgba(0,0,0,0.3)';
    for (let i = 0; i < 3; i++) { const a = i * 2.1 + 1; ell(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, r * 0.14, r * 0.1, a); c.fill(); }
    c.restore();
    c.save(); path(P); c.clip();      // ön kenar (alt) sıcak: turuncu → beyaz
    c.fillStyle = lin(0, y - r * 0.2, 0, y + r, 'rgba(255,120,40,0)', 'rgba(255,150,60,0.55)', 'rgba(255,240,210,0.95)'); c.fillRect(x - r * 1.2, y - r * 0.2, r * 2.4, r * 1.3);
    c.restore();
    add(); glow(x, y + r * 0.85, r * 1.1, '255,230,200', 0.5 + fk * 0.3); end();
  }
  // su üstünde gölge: k 0 uzak/yüksek (geniş, soluk) → 1 düşmek üzere (dar, koyu, halka)
  function meteorShadow(x, y, r, k) {
    k = clamp(+k || 0, 0, 1);
    const rx = r * (2.2 - 1 * k), a = 0.12 + 0.5 * k;
    c.translate(x, y); c.scale(1, 0.42);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, 'rgba(0,10,25,' + A(a) + ')'); g.addColorStop(0.6, 'rgba(0,10,25,' + A(a * 0.6) + ')'); g.addColorStop(1, 'rgba(0,10,25,0)');
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, rx, 0, TAU); c.fill();
    if (k > 0.6) { c.strokeStyle = rgba(255, 170, 90, (k - 0.6) * 1.5); c.lineWidth = 1.2; c.beginPath(); c.arc(0, 0, rx * 0.8, 0, TAU); c.stroke(); }
  }

  // =====================================================================
  //  KLASİK DÜŞMANLAR (1-50. aşama): mayın, devriye botu, süzülen dron, avcı, gözcü kulesi
  //  FOES.drawClassic(ctx, e, x, y, t): ölçeksiz çizer (oyun ES / mayın ×1.15 uygular)
  // =====================================================================

  // BUZ MAYINI: buzlu deniz mayını, dönen buz dikenleri, yanıp sönen kırmızı sensör, salınım
  function cMine(e, x, y, t, fl) {
    const ph = e.ph || 0, bob = Math.sin(t * 2.4 + ph) * 1.2, yy = y + bob;
    // su halkası + gölge
    c.fillStyle = 'rgba(0,10,25,0.28)'; ell(x + 1.5, y + 5.5, 9, 3.6); c.fill();
    c.strokeStyle = rgba(220, 242, 255, 0.28 + 0.12 * Math.sin(t * 3 + ph)); c.lineWidth = 1;
    ell(x, y + 5, 9.5 + Math.sin(t * 2.4 + ph) * 0.8, 3); c.stroke();
    // dikenler: koyu kontur + buz gövde + uç parlaması
    const rot = ph + t * 0.4;
    for (let q = 0; q < 8; q++) {      // konik buz dikenleri
      const a = rot + q * TAU / 8, ca = Math.cos(a), sa = Math.sin(a), L = q % 2 ? 8.6 : 10;
      const bx = x + ca * 5.4, by = yy + sa * 5.4, w = 1.7;
      path([bx - sa * w, by + ca * w, x + ca * L, yy + sa * L, bx + sa * w, by - ca * w]);
      c.fillStyle = fl ? '#ffffff' : lin(bx - sa * w, by + ca * w, bx + sa * w, by - ca * w, '#ffffff', '#cfeaf8', '#7fb0cf'); c.fill();
      c.strokeStyle = 'rgba(10,30,55,0.7)'; c.lineWidth = 0.9; c.lineJoin = 'round'; c.stroke();
    }
    // gövde küresi
    c.beginPath(); c.arc(x, yy, 6.2, 0, TAU);
    c.fillStyle = fl ? '#ffffff' : rad(x, yy, 6.2, '#ffffff', '#a9d6ee', '#3d6d92'); c.fill();
    c.strokeStyle = OUT; c.lineWidth = 1.6; c.stroke();
    // perçin bandı
    c.strokeStyle = 'rgba(30,60,90,0.55)'; c.lineWidth = 0.9;
    ell(x, yy + 0.6, 6, 2); c.stroke();
    // buz kabuğu parlaması + kenar ışığı
    c.fillStyle = 'rgba(255,255,255,0.75)'; ell(x - 2.2, yy - 2.6, 2.4, 1.3, -0.6); c.fill();
    c.strokeStyle = 'rgba(190,240,255,0.6)'; c.lineWidth = 1;
    c.beginPath(); c.arc(x, yy, 5.2, 0.2, 1.4); c.stroke();
    // sensör
    const blink = Math.sin(t * 6 + ph) > 0.2;
    c.beginPath(); c.arc(x, yy, 2.7, 0, TAU); c.fillStyle = '#1a0a12'; c.fill();
    c.beginPath(); c.arc(x, yy, 2, 0, TAU); c.fillStyle = blink ? '#ff4d4d' : '#6a1f2c'; c.fill();
    if (blink) {
      add(); glow(x, yy, 10, '255,70,70', 0.55); glow(x, yy, 3.5, '255,220,220', 0.6); end();
    }
  }

  // DEVRİYE BOTU: zırhlı sürat teknesi, dümen suyu köpüğü, köprü, flama; armed → güverte topu + uyarı lambası
  function cBoat(e, x, y, t, fl, night) {
    const d = (e.vx || 0) >= 0 ? 1 : -1, ph = e.ph || 0, rk = Math.sin(t * 3 + ph) * 0.5;
    const scan = e.scan == null ? d : e.scan;
    const reach = 52 + 20 * night;
    const beam = c.createLinearGradient(x, y, x + scan * reach, y + 24);
    beam.addColorStop(0, rgba(255, 224, 148, 0.16 + 0.19 * Number(!!e.turning) + 0.46 * night));
    beam.addColorStop(1, 'rgba(255,224,148,0)');
    c.fillStyle = beam;
    path([x, y, x + scan * reach - 10, y + 19, x + scan * reach + 10, y + 30]); c.fill();
    // dümen suyu: V şeklinde köpük + kıç çalkantısı
    c.lineCap = 'round';
    for (let s = -1; s <= 1; s += 2) {
      line([x - d * 11, y + s * 4, x - d * 18, y + s * 6.5, x - d * 27, y + s * 9]);
      c.strokeStyle = 'rgba(210,238,255,0.22)'; c.lineWidth = 3; c.stroke();
      c.strokeStyle = 'rgba(240,250,255,0.55)'; c.lineWidth = 1; c.stroke();
    }
    for (let q = 0; q < 4; q++) {
      const p = (t * 2.2 + q * 0.25 + ph) % 1;
      c.fillStyle = rgba(240, 250, 255, 0.55 * (1 - p));
      c.beginPath(); c.arc(x - d * (13 + p * 12), y + Math.sin(q * 2.1 + ph) * 3 * p, 1.6 - p, 0, TAU); c.fill();
    }
    // pruva köpüğü
    c.fillStyle = 'rgba(235,248,255,0.5)'; ell(x + d * 13, y + 1, 3, 4.5); c.fill();
    // gölge
    c.fillStyle = 'rgba(0,10,25,0.3)'; ell(x + 3, y + 6, 16, 6); c.fill();
    const by = y + rk;
    // gövde (alt, koyu)
    const hull = [x + d * 15, by, x + d * 7, by - 6.5, x - d * 11, by - 6.5, x - d * 13.5, by - 3, x - d * 13.5, by + 3, x - d * 11, by + 6.5, x + d * 7, by + 6.5];
    shape(hull, x, by - 6, x, by + 6, '#779eab', '#233b53', fl, OUT, 1.7);
    // güverte (üst yarı, açık)
    shape([x + d * 13, by - 0.5, x + d * 6.5, by - 5, x - d * 10, by - 5, x - d * 11.5, by - 1, x + d * 5, by - 1],
      x, by - 5, x, by, '#d5edf2', '#81acbc', fl, 0);
    // zırh şeridi
    c.strokeStyle = fl ? '#ffffff' : '#eaa75e'; c.lineWidth = 1.2;
    line([x + d * 11, by + 2.4, x - d * 12, by + 2.4]); c.stroke();
    // kenar ışığı
    c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 1;
    line([x + d * 14, by - 0.6, x + d * 6.8, by - 5.8, x - d * 10.5, by - 5.8]); c.stroke();
    // köprü / kabin
    const kx = x - d * 6;
    shape([kx - 4.5, by - 3.5, kx + 4.5, by - 3.5, kx + 4.5 + d * 1, by + 3, kx - 4.5, by + 3],
      kx, by - 4, kx, by + 3, '#3a2a63', '#1d1436', fl, OUT, 1.3);
    c.fillStyle = fl ? '#ffffff' : lin(kx - 3, 0, kx + 3, 0, '#7ef3ff', '#3aa5d8');
    c.fillRect(kx + (d > 0 ? 0.5 : -3.5), by - 2, 3, 2.6);
    c.fillStyle = '#d8f4f7';
    path([kx - 4, by - 4, kx + 4, by - 4, kx + 3, by - 2.6, kx - 2, by - 2]); c.fill();
    c.fillStyle = '#fff0b4';
    ell(x + scan * 4, by + 0.5, 2.3, 1.8); c.fill();
    // direk + dalgalanan flama
    c.strokeStyle = OUT; c.lineWidth = 1.4; line([kx, by - 3.5, kx, by - 15]); c.stroke();
    const fw = Math.sin(t * 9 + ph) * 2;
    path([kx, by - 15, kx - d * 5, by - 14.5 + fw * 0.5, kx - d * 9, by - 13 + fw, kx, by - 10.5]);
    c.fillStyle = fl ? '#ffffff' : lin(kx, 0, kx - d * 9, 0, '#ff9ae0', '#ff4fb0'); c.fill();
    c.strokeStyle = OUT; c.lineWidth = 0.9; c.stroke();
    // anten ışığı
    c.fillStyle = '#c8f6ff'; c.beginPath(); c.arc(kx, by - 15.5, 1, 0, TAU); c.fill();
    if (e.armed) {
      const gx = x + d * 3, on = (e.cd || 0) < 0.5;
      // aşağı bakan top: kaide + namlu
      c.fillStyle = OUT; c.fillRect(gx - 2, by - 0.5, 4, 10.5);
      c.fillStyle = fl ? '#ffffff' : lin(gx - 1.4, 0, gx + 1.4, 0, '#55657c', '#1b2431'); c.fillRect(gx - 1.3, by, 2.6, 9.5);
      c.fillStyle = '#0c1018'; c.fillRect(gx - 1.8, by + 8.5, 3.6, 1.6);
      c.beginPath(); c.arc(gx, by - 1, 3, 0, TAU);
      c.fillStyle = fl ? '#ffffff' : rad(gx, by - 1, 3, '#8a9ab3', '#2a3445'); c.fill();
      c.strokeStyle = OUT; c.lineWidth = 1.2; c.stroke();
      // uyarı lambası
      const lx = kx + d * 2.5, ly = by - 5.3;
      c.beginPath(); c.arc(lx, ly, 1.6, 0, TAU); c.fillStyle = on ? '#ff4d4d' : '#ffd27a'; c.fill();
      add();
      glow(lx, ly, on ? 8 : 4, on ? '255,70,70' : '255,210,120', on ? 0.7 : 0.35);
      if (on) glow(gx, by + 9, 11, '255,80,80', 0.55);
      end();
    }
  }

  // SÜZÜLEN DRON: ok başı gövde, iki eğik pervane kanalı, motor izi; armed → alt kapsül
  function cSkim(e, x, y, t, fl) {
    const d = (e.vx || 0) >= 0 ? 1 : -1, ph = e.ph || 0, hov = Math.sin(t * 9 + ph), yy = y + hov;
    // gölge (sağ-aşağı)
    c.fillStyle = 'rgba(0,10,25,0.22)';
    path([x + d * 11 + 5, y + 10, x - d * 9 + 5, y + 4, x - d * 9 + 5, y + 16]); c.fill();
    // motor izi
    add();
    const g = c.createLinearGradient(x - d * 9, 0, x - d * 40, 0);
    g.addColorStop(0, 'rgba(255,130,215,0.55)'); g.addColorStop(1, 'rgba(255,122,209,0)');
    c.fillStyle = g; c.fillRect(Math.min(x - d * 9, x - d * 40), yy - 2, 31, 4);
    c.fillStyle = 'rgba(255,240,250,0.6)'; c.fillRect(Math.min(x - d * 9, x - d * 22), yy - 0.6, 13, 1.2);
    end();
    // pervane kanalları (üst ve alt), eğik elips + dönen kanat
    const tilt = d * 0.35;
    for (let s = -1; s <= 1; s += 2) {
      const fx = x - d * 5, fy = yy + s * 6.2;
      // kol
      c.strokeStyle = OUT; c.lineWidth = 2.6; line([x - d * 2, yy + s * 2, fx, fy]); c.stroke();
      ell(fx, fy, 4.6, 2.6, tilt);
      c.fillStyle = fl ? '#ffffff' : lin(fx, fy - 3, fx, fy + 3, '#7a2a66', '#2d0f2a'); c.fill();
      c.strokeStyle = OUT; c.lineWidth = 1.4; c.stroke();
      // bulanık dönen pervane
      add();
      const sp = t * 40 + s;
      for (let b = 0; b < 2; b++) {
        const a = sp + b * PI, ca = Math.cos(a), sa = Math.sin(a) * 0.55;
        c.strokeStyle = 'rgba(200,245,255,0.35)'; c.lineWidth = 1.2;
        line([fx - ca * 3.8, fy - sa * 3.8, fx + ca * 3.8, fy + sa * 3.8]); c.stroke();
      }
      end();
      c.strokeStyle = 'rgba(255,190,235,0.55)'; c.lineWidth = 0.8; ell(fx, fy - 0.4, 3.9, 2, tilt); c.stroke();
    }
    // ana gövde
    const body = [x + d * 12.5, yy, x - d * 8.5, yy - 5.5, x - d * 5, yy, x - d * 8.5, yy + 5.5];
    shape(body, x, yy - 5, x, yy + 5, '#ff8fd0', '#b8237a', fl, OUT, 1.6);
    shape([x + d * 12.5, yy, x - d * 8.5, yy - 5.5, x - d * 5, yy], x, yy - 5, x, yy, '#ffe2f3', '#ff9ad6', fl, 0);
    // kenar ışığı
    c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 0.9;
    line([x + d * 11.5, yy - 0.4, x - d * 7.5, yy - 5]); c.stroke();
    // kokpit / sensör
    c.beginPath(); c.arc(x + d * 2, yy, 2.2, 0, TAU);
    c.fillStyle = fl ? '#ffffff' : rad(x + d * 2, yy, 2.2, '#e6ffff', '#4fd6ff', '#0f4a6a'); c.fill();
    c.strokeStyle = OUT; c.lineWidth = 1; c.stroke();
    if (e.armed) {
      // alt kapsül (gövde altında, aşağı doğru)
      const px = x + d * 1, py = yy + 3.4;
      c.strokeStyle = OUT; c.lineWidth = 1.2; line([px, yy + 1, px, py]); c.stroke();
      ell(px, py + 2.2, 2.2, 3); c.fillStyle = fl ? '#ffffff' : lin(px - 2, 0, px + 2, 0, '#5a6a80', '#1b2431'); c.fill();
      c.strokeStyle = OUT; c.lineWidth = 1.1; c.stroke();
      c.fillStyle = '#ff5a5a'; c.beginPath(); c.arc(px, py + 4.2, 0.9, 0, TAU); c.fill();
    }
    add();
    glow(x + d * 2, yy, 6.5, '150,240,255', 0.45 + 0.3 * Math.sin(t * 12 + ph));
    if (e.armed) glow(x + d * 1, yy + 6, 6.5, '255,90,90', 0.45);
    end();
  }

  // AVCI: dalış yapan yırtıcı; çırpan bıçak kanatlar, kırmızı tek göz, alevli kuyruk; armed && cd<0.5 → namlu parlaması
  function cHunter(e, x, y, t, fl) {
    const ph = e.ph || 0, wob = Math.sin(t * 11 + ph) * 1.2, flap = Math.sin(t * 14 + ph);
    const folded = e.lockT > 0 || e.diveT > 0;
    if (e.diveT > 0) {
      c.translate(x, y); c.rotate(-Math.atan2(e.diveX, -e.diveY)); c.translate(-x, -y);
    }
    if (e.lockT > 0) glow(x, y, 23, '255,181,90', 0.38);
    // gölge
    c.fillStyle = 'rgba(0,10,25,0.22)'; path([x + 5, y + 20, x + 15, y + 2, x - 5, y + 2]); c.fill();
    // arka ısı izi (yukarı: avcı aşağı dalıyor)
    add(); glow(x, y - 9, 12, '255,90,70', 0.45); glow(x, y - 7, 5, '255,210,150', 0.4); end();
    // kanat bıçakları (çırpan)
    for (let s = -1; s <= 1; s += 2) {
      const tipY = y - 13 - flap * 3, tipX = x + s * (folded ? 10 : 16 - Math.abs(flap) * 1.2);
      const w = [x + s * 4, y - 3, tipX, tipY, x + s * 12, y - 4.5, x + s * 9, y + 1];
      shape(w, x, tipY, x, y + 1, '#ff6a6a', '#6e0f22', fl, OUT, 1.4);
      c.strokeStyle = 'rgba(255,200,190,0.7)'; c.lineWidth = 0.8;
      line([x + s * 4.5, y - 3.2, tipX, tipY]); c.stroke();
    }
    // ana gövde: aşağı bakan ok başı
    const body = [x + wob, y + 11.5, x + 9.5, y - 8, x + wob * 0.5, y - 3, x - 9.5, y - 8];
    shape(body, x - 9, y - 8, x + 9, y + 8, '#ff7a6a', '#a3132e', fl, OUT, 1.7);
    // sol yüz açık (ışık sol üstten)
    shape([x + wob, y + 11.5, x - 9.5, y - 8, x + wob * 0.5, y - 3], x - 9, y - 8, x, y + 8, '#ffc0b0', '#ff6a5e', fl, 0);
    // sırt çizgisi + kenar ışığı
    c.strokeStyle = 'rgba(80,5,20,0.7)'; c.lineWidth = 0.9; line([x + wob * 0.5, y - 3, x + wob, y + 11]); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 0.9; line([x - 8.5, y - 7.6, x + wob * 0.9, y + 10]); c.stroke();
    // göz yuvası + kırmızı tek göz
    ell(x + wob * 0.6, y + 1, 3.6, 2.6); c.fillStyle = '#1a0610'; c.fill();
    c.strokeStyle = OUT; c.lineWidth = 1; c.stroke();
    add(); glow(x + wob * 0.6, y + 1, 9, '255,40,40', 0.6); end();
    ell(x + wob * 0.6, y + 1, 2.3, 1.7); c.fillStyle = '#ff2a2a'; c.fill();
    c.fillStyle = '#fff2e0'; c.beginPath(); c.arc(x + wob * 0.6 - 0.7, y + 0.4, 0.75, 0, TAU); c.fill();
    // iki küçük sarı yan sensör
    c.fillStyle = '#ffe14d';
    c.beginPath(); c.arc(x - 4, y - 4.6, 1, 0, TAU); c.arc(x + 4, y - 4.6, 1, 0, TAU); c.fill();
    if (e.armed) {
      const on = (e.cd || 0) < 0.5, mx = x + wob, my = y + 11.5;
      c.fillStyle = '#1b2431'; c.fillRect(mx - 1, my - 2, 2, 3.5);
      if (on) {
        const pul = 0.6 + 0.4 * Math.sin(t * 30);
        add(); glow(mx, my + 1, 12, '255,230,80', 0.65 * pul); glow(mx, my + 1, 4, '255,255,230', 0.8 * pul); end();
      }
    }
  }

  // GÖZCÜ KULESİ: kaya ada üstünde zırhlı kule, altıgen zırh plakaları, dönen nişan halkası, yönlü namlular
  function cTurret(e, x, y, t, fl, night) {
    const ang = e.ang || 0, ax = Math.cos(ang), ay = -Math.sin(ang), px = -ay, py = ax;
    const vol = clamp(e.vol | 0 || 1, 1, 4), hard = e.hp > 1;
    const warn = !!e.aimLocked, flash = (e.muzzleT || 0) / 0.13;
    if (e.aiming && !flash) {
      const length = warn ? 116 : 57;
      c.setLineDash(warn ? [7, 4] : []);
      c.strokeStyle = warn ? rgba(255, 148, 101, 0.69 + 0.27 * night) : rgba(216, 234, 246, 0.32 + 0.32 * night);
      c.lineWidth = warn ? 1.65 : 1;
      line([x + ax * 16, y + ay * 16, x + ax * length, y + ay * length]); c.stroke();
      c.setLineDash([]);
    }
    c.fillStyle = 'rgba(0,10,25,0.32)'; ell(x + 4, y + 7, 17, 12); c.fill();
    const isl = [x - 15, y - 8, x - 8, y - 14, x + 10, y - 14, x + 15, y - 7,
      x + 15, y + 8, x + 8, y + 13, x - 10, y + 13, x - 15, y + 7];
    path(isl); c.fillStyle = fl ? '#ffffff' : lin(x - 10, y - 14, x + 10, y + 13, '#a7c5d4', '#35495d'); c.fill();
    c.strokeStyle = OUT; c.lineWidth = 1.7; c.lineJoin = 'round'; c.stroke();
    // zırh plakaları
    const pc = hard ? ['#ffc6ee', '#b0508f'] : ['#ffd08a', '#a8661c'];
    for (let q = 0; q < 6; q++) {
      const a = q * TAU / 6 + 0.52, cx = x + Math.cos(a) * 10.2, cy = y + Math.sin(a) * 10.2;
      c.beginPath(); c.rect(cx - 2.4, cy - 2.4, 4.8, 4.8);
      c.fillStyle = fl ? '#ffffff' : lin(cx - 2, cy - 2, cx + 2, cy + 2, '#4a5873', '#1d2533'); c.fill();
      c.strokeStyle = OUT; c.lineWidth = 0.9; c.stroke();
      c.fillStyle = fl ? '#ffffff' : pc[0]; c.fillRect(cx - 1.6, cy - 1.6, 1.4, 1.4);
    }
    // nişan halkası
    c.strokeStyle = hard ? 'rgba(255,159,224,0.6)' : 'rgba(255,190,110,0.55)'; c.lineWidth = 1.2;
    c.setLineDash([3, 4]); c.beginPath(); c.arc(x, y, 14, t * 1.5, t * 1.5 + TAU); c.stroke(); c.setLineDash([]);
    // taret kubbesi
    c.beginPath(); c.arc(x, y, 8, 0, TAU);
    c.fillStyle = fl ? '#ffffff' : rad(x, y, 8, '#a8b8cf', '#5c6d86', '#2b3646'); c.fill();
    c.strokeStyle = OUT; c.lineWidth = 1.7; c.stroke();
    c.strokeStyle = fl ? '#ffffff' : (hard ? pc[1] : '#8a5a20'); c.lineWidth = 1.4;
    c.beginPath(); c.arc(x, y, 6.2, 0, TAU); c.stroke();
    // namlular
    c.lineCap = 'round';
    const bw = vol > 1 ? 2.6 : 3.4, L = 13;
    for (let pass = 0; pass < 2; pass++) {
      c.beginPath();
      for (let q = 0; q < vol; q++) {
        const o = (q - (vol - 1) / 2) * 3.4;
        c.moveTo(x + px * o + ax * 3, y + py * o + ay * 3); c.lineTo(x + px * o + ax * L, y + py * o + ay * L);
      }
      c.strokeStyle = pass ? (fl ? '#ffffff' : '#46546b') : OUT; c.lineWidth = pass ? bw : bw + 2; c.stroke();
    }
    // namlu ağzı halkaları + üst parlama
    for (let q = 0; q < vol; q++) {
      const o = (q - (vol - 1) / 2) * 3.4, mx = x + px * o + ax * L, my = y + py * o + ay * L;
      c.fillStyle = '#0c1018'; c.beginPath(); c.arc(mx, my, bw * 0.55, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(200,220,240,0.55)'; c.lineWidth = 0.7;
      line([x + px * (o - bw * 0.25) + ax * 4, y + py * (o - bw * 0.25) + ay * 4, x + px * (o - bw * 0.25) + ax * (L - 1.5), y + py * (o - bw * 0.25) + ay * (L - 1.5)]); c.stroke();
    }
    c.lineCap = 'butt';
    // kubbe parlaması (namlunun üstünde kalan kapak)
    c.beginPath(); c.arc(x, y, 4.2, 0, TAU);
    c.fillStyle = fl ? '#ffffff' : rad(x, y, 4.2, '#c9d6e8', '#4a5873'); c.fill();
    c.strokeStyle = OUT; c.lineWidth = 1.2; c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.7)'; ell(x - 2.4, y - 3.6, 2.6, 1.1, -0.5); c.fill();
    // merkez göz
    c.beginPath(); c.arc(x, y, 2.4, 0, TAU);
    c.fillStyle = warn ? '#ff5a5a' : (hard ? '#ff9fe0' : '#ffb347'); c.fill();
    add();
    if (warn) { glow(x, y, 14, '255,80,80', 0.6); for (let q = 0; q < vol; q++) { const o = (q - (vol - 1) / 2) * 3.4; glow(x + px * o + ax * L, y + py * o + ay * L, 5, '255,120,90', 0.5); } }
    else glow(x, y, 6, hard ? '255,159,224' : '255,180,80', 0.22 + night * 0.3);
    if (flash > 0) glow(x + ax * 15, y + ay * 15, 12 + 9 * night, '255,235,160', flash * (0.62 + 0.34 * night));
    end();
  }

  // GİRDAP: perspektifli derin huni, farklı hızda dönen spiral su bantları (merkeze yakın daha hızlı),
  // kollarda köpük sırtları, spiral yolla içe çekilen buz kırıntıları, çalkantılı beyaz kenar, uğursuz parıltılı karanlık göz
  function cWhirl(e, x, y, t) {
    const radius = e.r > 4 ? e.r : 44, R = radius * 0.95, ph = e.ph || 0;
    c.translate(x, y);
    c.strokeStyle = 'rgba(220,247,255,0.67)';
    c.lineWidth = 1.5;
    c.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = t * 0.55 + ph + i * TAU / 4;
      c.moveTo(Math.cos(a) * radius, Math.sin(a) * radius);
      c.arc(0, 0, radius, a, a + 0.9);
    }
    c.stroke();
    c.scale(1, 0.92);
    // huni gövdesi: kenarda nehir rengine karışan, merkeze doğru koyulaşan derinlik
    let g = c.createRadialGradient(0, 2, 1, 0, 0, R);
    g.addColorStop(0, 'rgba(1,4,12,1)'); g.addColorStop(0.18, 'rgba(3,14,30,0.97)'); g.addColorStop(0.45, 'rgba(10,42,72,0.82)');
    g.addColorStop(0.78, 'rgba(34,96,140,0.42)'); g.addColorStop(1, 'rgba(60,130,175,0)');
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fill();
    // huni duvarında ışık: üst-sol yamaç aydınlık, alt-sağ gölgede (eğim hissi)
    g = c.createLinearGradient(-R, -R, R * 0.6, R * 0.6);
    g.addColorStop(0, 'rgba(150,215,245,0.16)'); g.addColorStop(0.5, 'rgba(150,215,245,0)'); g.addColorStop(1, 'rgba(0,8,20,0.22)');
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, R * 0.9, 0, TAU); c.arc(0, 0, R * 0.2, 0, TAU, true); c.fill();
    c.lineCap = 'round'; c.lineJoin = 'round';
    // spiral bantlar: 3 katman (dış → iç), her katman 3 kol; içteki katmanlar daha hızlı döner
    const BANDS = [[0.97, 0.5, 1.0, 0], [0.74, 0.3, 1.9, 1.05], [0.5, 0.2, 3.3, 2.1]];      // r0, r1, hız, faz
    const N = 12, crest = [];
    for (let b = 0; b < 3; b++) {
      const B = BANDS[b], rot = -t * B[2] + ph + B[3], lw = 1 - b * 0.22;
      for (let arm = 0; arm < 3; arm++) {
        const a0 = rot + arm * TAU / 3, P = new Path2D();      // yol bir kez kurulur, üç kez çizilir
        for (let i = 0; i <= N; i++) {
          const f = i / N, rr = R * (B[0] + (B[1] - B[0]) * f), a = a0 + f * (2.1 + b * 0.5);
          if (i) P.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else P.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        c.strokeStyle = 'rgba(2,12,26,0.42)'; c.lineWidth = 6.5 * lw; c.stroke(P);      // koyu oluk
        c.strokeStyle = rgba(90, 165, 210, 0.36 - b * 0.06); c.lineWidth = 3.2 * lw;      // mavi su bandı
        c.save(); c.translate(-0.9, -1.3); c.stroke(P);
        c.strokeStyle = rgba(236, 250, 255, 0.85 - b * 0.15); c.lineWidth = 1.5 * lw; c.translate(-0.4, -0.5); c.stroke(P); c.restore();      // köpük sırtı
        crest.push(Math.cos(a0) * R * B[0], Math.sin(a0) * R * B[0], lw, a0);
      }
    }
    // köpük tepeleri: her kolun dış ucunda kabaran köpük
    c.fillStyle = 'rgba(245,252,255,0.85)';
    for (let k = 0; k < crest.length; k += 4) {
      const s = 2.1 * crest[k + 2] + 0.5 * Math.sin(t * 6 + k);
      ell(crest[k] - 1.3, crest[k + 1] - 1.8, s * 1.8, s, crest[k + 3] + 1.57); c.fill();
    }
    // çalkantılı kenar: iki zıt yönde kayan kesikli köpük halkası
    c.strokeStyle = 'rgba(200,235,252,0.16)'; c.lineWidth = 5;      // yumuşak beyaz su kuşağı
    c.beginPath(); c.arc(0, 0, R * 0.9, 0, TAU); c.stroke();
    c.setLineDash([7, 3, 3, 5, 11, 4]); c.lineDashOffset = t * 26;
    c.strokeStyle = 'rgba(225,245,255,0.5)'; c.lineWidth = 2.6;
    c.beginPath(); c.arc(0, 0, R * 0.93, 0, TAU); c.stroke();
    c.setLineDash([2, 7]); c.lineDashOffset = -t * 40;
    c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 1.2;
    c.beginPath(); c.arc(0, 0, R * 0.86 + Math.sin(t * 3 + ph) * 0.8, 0, TAU); c.stroke();
    c.setLineDash([]);
    // çekilen buz kırıntıları: spiral yolla içe akar, merkeze yaklaştıkça küçülür ve kararır
    for (let q = 0; q < 9; q++) {
      const u = ((t * 0.32 + q * 0.111 + ph * 0.07) % 1 + 1) % 1, f = u * u * 0.86;
      const rr = R * (0.95 - f * 0.86), a = q * 2.4 - t * 1.2 - f * 6.5, s = (1 - u) * 1.9 + 0.5;
      const px = Math.cos(a) * rr, py = Math.sin(a) * rr, al = Math.min(1, u * 6) * (1 - u * 0.8);
      c.fillStyle = q % 3 ? rgba(205, 238, 255, al) : rgba(120, 90, 70, al * 0.9);      // buz parçası / odun kırıntısı
      c.beginPath(); c.moveTo(px + Math.cos(a) * s * 1.6, py + Math.sin(a) * s * 1.6);
      c.lineTo(px - Math.sin(a) * s, py + Math.cos(a) * s); c.lineTo(px - Math.cos(a) * s, py - Math.sin(a) * s); c.closePath(); c.fill();
    }
    // uçurum gözü: koyu kuyu + dar kenar ışığı + uğursuz buz moru parıltı
    const er = R * 0.2;
    const pu = 0.5 + 0.5 * Math.sin(t * 2.2 + ph);
    add();
    glow(0, 0, er * 2.4, '140,90,255', 0.24 + 0.12 * pu);
    glow(0, 0, er * 1.4, '90,220,255', 0.22 + 0.14 * pu);
    end();
    g = c.createRadialGradient(0.8, 1.2, 0, 0, 0, er);
    g.addColorStop(0, '#000105'); g.addColorStop(0.7, '#020a16'); g.addColorStop(1, '#0a2238');
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, er, 0, TAU); c.fill();
    c.strokeStyle = OUT; c.lineWidth = 1.2; c.stroke();
    c.strokeStyle = 'rgba(190,235,255,0.55)'; c.lineWidth = 1;
    c.beginPath(); c.arc(0, 0, er + 0.9, 3.4, 4.7); c.stroke();
  }

  const CLASSIC = { mine: cMine, boat: cBoat, skim: cSkim, hunter: cHunter, turret: cTurret, whirl: cWhirl };

  window.FOES = {
    // 1-50. aşama düşmanları; çizdiyse true
    drawClassic(ctx, e, x, y, t, night = 0) {
      const f = CLASSIC[e && e.type];
      if (!f) return false;
      c = ctx; ctx.save();
      try { f(e, x, y, t || 0, e.flash > 0, night); }
      finally { ctx.restore(); }
      return true;
    },
    BOSS_NAMES: BOSS.map(art => art.name),
    MINI_NAMES: MINI.map(art => art.name),
    drawMini(ctx, e, x, y, t) {
      drawCreature(ctx, e, x, y, t || 0, MINI[e.mk || 0], 0.51);
    },
    // meteor: m.r 8..18, m.rot, m.ph; gölge: k 0 (uzak) .. 1 (düşmek üzere)
    drawMeteor(ctx, m, x, y, t) {
      c = ctx; ctx.save();
      try { meteor(m || {}, x, y, t || 0); } finally { ctx.restore(); }
    },
    drawMeteorShadow(ctx, x, y, r, k) {
      c = ctx; ctx.save();
      try { meteorShadow(x, y, r > 0 ? r : 8, k); } finally { ctx.restore(); }
    },
    drawEnemy(ctx, e, x, y, t) {
      const f = ENEMY[e.type];
      if (!f) return;
      c = ctx; ctx.save();
      try { f(e, x, y, t || 0, e.flash > 0); }
      finally { ctx.restore(); }
    },
    drawBoss(ctx, e, x, y, t) {
      drawCreature(ctx, e, x, y, t || 0, BOSS[e.kind || 0], 1);
    }
  };
})();
