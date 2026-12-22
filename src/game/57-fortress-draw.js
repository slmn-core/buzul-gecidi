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
