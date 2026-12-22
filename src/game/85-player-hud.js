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
    if (P.inv > 0 && Math.floor(G.t * 14) % 2 === 0) return;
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
    g.addColorStop(0, 'rgba(255,232,180,' + (0.04 + 0.42 * G.night) + ')'); g.addColorStop(1, 'rgba(255,232,180,0)');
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
    ctx.fillStyle = '#ffb347'; poly([-3.2, 10, 3.2, 10, 0, 10 + fl]);
    ctx.fillStyle = '#fff6da'; poly([-1.6, 10, 1.6, 10, 0, 10 + fl * 0.55]);
    if (window.COS) COS.drawSled(ctx, G.sled, tier, G.t);      // mağazadan seçilen kızak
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
