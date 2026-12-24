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
    ctx.globalAlpha = visibility;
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

  function drawWater() {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, col.water1); g.addColorStop(1, col.water2);
    ctx.fillStyle = g;
    ctx.fillRect(-12, -12, W + 24, H + 24);

    // suya vuran ışık şeritleri
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let b = 0; b < 3; b++) {
      const baseX = W * (0.18 + 0.32 * b), ph = b * 2.1 + G.t * 0.22 + P.wy * 0.0035, wd = 26 + b * 9;
      const xs = [];
      ctx.beginPath();
      for (let y = -20, i = 0; y <= H + 20; y += 40, i++) {
        xs[i] = baseX + Math.sin(y * 0.008 + ph) * 52 + Math.sin(y * 0.021 - ph * 1.3) * 18;
        if (i === 0) ctx.moveTo(xs[i] - wd, y); else ctx.lineTo(xs[i] - wd, y);
      }
      for (let y = H + 20, i = xs.length - 1; i >= 0; y -= 40, i--) ctx.lineTo(xs[i] + wd, y);
      ctx.closePath();
      ctx.fillStyle = rgba(b % 2 ? 'aur2' : 'aur1', 0.075);
      ctx.fill();
    }
    ctx.restore();

    drawSubmergedStation();
    drawBossShadow();

    // akıntı çizgileri
    const cell = 48, c0 = Math.floor((P.wy - (H - PSY)) / cell) - 1, c1 = Math.floor((P.wy + PSY) / cell) + 1;
    ctx.strokeStyle = rgba('streak', 0.55);
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let c = c0; c <= c1; c++) {
      for (let q = 0; q < 3; q++) {
        const hx = hash(c * 3.1 + q * 17.7) * W, hy = c * cell + hash(c * 9.7 + q * 3.3) * cell, len = 8 + hash(c + q * 5.5) * 22;
        const y = sy(hy);
        ctx.moveTo(hx, y); ctx.lineTo(hx, y - len);
      }
    }
    ctx.stroke();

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
    const gA = Math.floor((P.wy - (H - PSY)) / ROW) - 3, gB = Math.ceil((P.wy + PSY) / ROW) + 3;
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
    // su altındaki buz rafı
    ctx.fillStyle = rgba('ice', 0.2);
    sidePath(vr.L, 7, -20, true); ctx.fill();
    sidePath(vr.R, -7, W + 20, true); ctx.fill();
    // kar
    ctx.fillStyle = col.snow;
    sidePath(vr.L, 0, -20, true); ctx.fill();
    sidePath(vr.R, 0, W + 20, true); ctx.fill();
    ctx.fillStyle = col.snow2;
    sidePath(vr.L, -11, -20, true); ctx.fill();
    sidePath(vr.R, 11, W + 20, true); ctx.fill();
    // buz kenarı
    ctx.strokeStyle = col.ice; ctx.lineWidth = 2.2;
    sidePath(vr.L, 0, 0, false); ctx.stroke();
    sidePath(vr.R, 0, 0, false); ctx.stroke();

    // adalar
    let a = -1;
    for (let i = 0; i <= vr.n; i++) {
      const has = i < vr.n && vr.IR[i] > vr.IL[i];
      if (has && a < 0) a = i;
      else if (!has && a >= 0) {
        const b = i - 1;
        ctx.save(); ctx.translate(0, 0);
        ctx.fillStyle = rgba('ice', 0.2); islandPath(a, b, -6); ctx.fill();
        ctx.fillStyle = col.snow; islandPath(a, b, 0); ctx.fill();
        ctx.strokeStyle = col.ice; ctx.lineWidth = 2.2; ctx.stroke();
        ctx.fillStyle = col.snow2; islandPath(a, b, 8); ctx.fill();
        ctx.restore();
        a = -1;
      }
    }
  }

  // Kıyı süsleri: yalnızca çamlar; soluk yeşil, bir kısmı tümüyle karlı, bir kısmı kesik (kütük). Göz yormasın diye silik.
  function pine(x, y, s, violet) {      // buz gezegeninin kristal kuleleri (eski çamların yerinde)
    ctx.fillStyle = 'rgba(20,40,60,0.14)';
    ctx.beginPath(); ctx.ellipse(x + 3 * s, y + 1, 5.5 * s, 2.2 * s, 0, 0, 6.3); ctx.fill();
    const d = violet ? '#7a6bd6' : '#3f9fc4', m = violet ? '#a99bff' : '#7fd6f0', l = violet ? '#e6e0ff' : '#e2f8ff';
    ctx.fillStyle = d; poly([x - 4.5 * s, y, x - 3.2 * s, y - 8 * s, x - 1.6 * s, y]);      // yan kristaller
    ctx.fillStyle = m; poly([x + 1.8 * s, y, x + 3.6 * s, y - 10 * s, x + 5 * s, y]);
    ctx.fillStyle = d; poly([x - 2.4 * s, y, x, y - 16 * s, x + 2.4 * s, y]);      // ana kule
    ctx.fillStyle = m; poly([x, y - 16 * s, x + 2.4 * s, y, x + 0.4 * s, y]);
    ctx.fillStyle = l; poly([x, y - 16 * s, x + 0.9 * s, y - 9 * s, x - 0.5 * s, y - 9 * s]);
    if (G.night > 0.3) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(x, y - 8 * s, 7 * s, violet ? '170,150,255' : '120,220,255', 0.25 * G.night); ctx.restore(); }
  }
  function drawDeco() {
    const yLo = P.wy - (H - PSY) - 6, yHi = P.wy + PSY + 24;
    const kA = LV.sectionAtRow(Math.max(0, vr.gA)), kB = LV.sectionAtRow(Math.max(0, vr.gB));
    for (let k = kB; k >= kA; k--) {
      const dd = sec(k).deco;
      for (let i = 0; i < dd.length; i++) {
        const o = dd[i];
        if (o.y > yHi) continue;
        if (o.y < yLo) break;
        const x = o.x, y = sy(o.y), s = o.s, h = hash(o.y * 0.37 + o.x * 1.3);
        if (o.k === 1 || h > 0.9) {
          // küçük krater
          ctx.fillStyle = 'rgba(40,70,100,0.22)'; ctx.beginPath(); ctx.ellipse(x, y, 5 * s, 2.6 * s, 0, 0, 6.3); ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x, y, 5 * s, 2.6 * s, 0, 3.4, 6.1); ctx.stroke();
        } else pine(x, y, s, o.k === 2 || h < 0.3);
      }
    }
  }

  function drawVents() {
    const yLo = P.wy - (H - PSY) - 50, yHi = P.wy + PSY + 50;
    const kA = LV.sectionAtRow(Math.max(0, vr.gA)), kB = LV.sectionAtRow(Math.max(0, vr.gB));
    for (let k = kA; k <= kB; k++) {
      const vs = sec(k).vents;
      for (let i = 0; i < vs.length; i++) {
        const v = vs[i];
        if (v.y < yLo || v.y > yHi) continue;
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
            if (k > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(lx, ly, 7, '255,200,120', 0.75 * k); ctx.restore(); }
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
      glow(c.x, y, big ? 20 : 11, '255,205,70', big ? 0.5 : 0.3);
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

  function drawNight() {
    const n = G.night * (G.av === 3 ? prv('night') : 1);      // Vega: gece görüşü (rütbeyle artar)
    if (n < 0.03) return;
    const playing = !MENU[G.mode];
    // kızağın çevresi ve önü aydınlık, uzaklar karanlık
    const cx = playing ? P.x : W / 2, cy = PSY - 70;
    const g = ctx.createRadialGradient(cx, cy, 50, cx, cy, 300);
    g.addColorStop(0, 'rgba(3,8,22,' + (playing ? 0 : 0.2 * n) + ')');
    g.addColorStop(0.45, 'rgba(3,8,22,' + (0.3 * n) + ')');
    g.addColorStop(1, 'rgba(3,8,22,' + (0.62 * n) + ')');
    ctx.fillStyle = g; ctx.fillRect(-12, -12, W + 24, H + 24);

    // ışık kaynakları karanlığı deler
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const kA = LV.sectionAtRow(Math.max(0, vr.gA)), kB = LV.sectionAtRow(Math.max(0, vr.gB));
    for (let k = kA; k <= kB; k++) {
      const s = sec(k), vs = s.vents;
      for (let i = 0; i < vs.length; i++) {
        const y = sy(vs[i].y);
        if (y > -50 && y < H + 50) glow(vs[i].x, y, 40, '255,170,80', 0.49 * n);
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
        if (y > -20 && y < H + 20) glow(coinsL[i].x, y, coinsL[i].v > 1 ? 16 : 10, '255,205,70', 0.54 * n);
      }
      for (let i = 0; i < ents.length; i++) {
        const e = ents[i], y = sy(e.wy);
        if (y < -30 || y > H + 30 || e.dead) continue;
        if (e.type === 'whirl') glow(e.x, y, (e.r || 60) * 0.9, '150,210,255', 0.16 * n);
        else if (e.type === 'beam') { glow(e.minX, y, 16, '255,90,130', 0.58 * n); glow(e.maxX, y, 16, '255,90,130', 0.58 * n); }
        else if (e.type === 'boss') glow(e.x, y, 54, '255,110,190', 0.54 * n);
        else if (e.type === 'mine') glow(e.x, y, 12, '255,90,90', 0.54 * n);
        else if (e.type === 'hunter') glow(e.x, y, 18, '255,80,70', 0.58 * n);
        else if (e.type === 'ice') glow(e.x, y, 12, '190,230,255', 0.2 * n);
        else if (e.type === 'boat') glow(e.x + (e.scan || 0) * 7, y, 22, '255,218,135', 0.49 * n);
        else if (e.type === 'turret') glow(e.x, y, 19, '255,169,110', (e.aimLocked ? 0.62 : 0.37) * n);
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

