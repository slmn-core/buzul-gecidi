  const VAULT_Y = 218, VAULT_SHIP_Y = 553, VAULT_RADIUS = 66;
  const VAULT_FIRE_TIME = 15, VAULT_COLLECT_TIME = 2;
  const VAULT_LOCKS = [12, 26, 44];

  function startGoldVault() {
    G.vault = { time: VAULT_FIRE_TIME, collect: VAULT_COLLECT_TIME, damage: 0, locks: 0,
      flash: 0, fireCd: 0, earned: 0, shots: [], coins: [] };
    A.stopEngine();
    A.setWind(0);
    A.setWeaponCharge(0);
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) G.wormhole = WORMHOLE_DURATION;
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
    while (vault.locks < VAULT_LOCKS.length && vault.damage >= VAULT_LOCKS[vault.locks]) {
      vault.locks++;
      const opened = vault.locks === VAULT_LOCKS.length;
      vaultScatter(vault, opened ? 22 : 8, opened ? 10 : 5);
      A.play(opened ? 'bigExplode' : 'fortCannon');
      pops.push({ s: opened ? 'ŞANGIR!' : 'KRAK!', x: W / 2 + (opened ? 0 : (vault.locks - 2) * 70), y: VAULT_Y - (opened ? 96 : 84), rot: opened ? -0.08 : (vault.locks - 2) * 0.2, t: 0, life: opened ? 1.6 : 0.8, big: true });
      if (opened) { vault.time = 0; vault.shots.length = 0; }
    }
    if (vault.locks < VAULT_LOCKS.length) A.play('vaultHit', { x: W / 2 });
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
        vault.fireCd = 0.29;
        const count = shotCount();
        for (let i = 0; i < count; i++) {
          vault.shots.push({ x: P.x + (i - (count - 1) / 2) * 10, y: VAULT_SHIP_Y - 15, damage: 1 });
        }
        if (wingLevel()) vault.shots.push({ x: P.x - 27, y: VAULT_SHIP_Y - 6, damage: 1 });
        A.play(count > 1 ? 'shoot2' : 'shoot');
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
      G.vault = null; G.continueGear = null;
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

  function drawGoldVault() {
    const vault = G.vault, cx = W / 2, C = window.COMIC, open = vault.locks === 3, TAU = Math.PI * 2;
    if (C) C.setFont(FONT);
    // zemin: düz renk + kasadan yayılan ışın demeti
    ctx.fillStyle = open ? '#b3541a' : '#16307a'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = open ? '#ffb52e' : '#2551b5'; ctx.beginPath();
    for (let k = 0; k < 14; k++) {
      const a0 = G.t * (open ? 0.5 : 0.12) + k * TAU / 14, a1 = a0 + TAU / 28;
      ctx.moveTo(cx, VAULT_Y); ctx.lineTo(cx + Math.cos(a0) * 760, VAULT_Y + Math.sin(a0) * 760); ctx.lineTo(cx + Math.cos(a1) * 760, VAULT_Y + Math.sin(a1) * 760); ctx.closePath();
    }
    ctx.fill();
    if (C) C.ht(ctx, 'rad', open ? '#5a1d05' : '#050f24', -70, -60, W + 140, H + 120, 0.75);
    // buz mağarası: iki yanda konturlu kaya, açık yüzeyler, sarkıtlar
    for (const side of [1, -1]) {
      ctx.save(); if (side < 0) { ctx.translate(W, 0); ctx.scale(-1, 1); }
      inkPoly([-6, -6, 78, -6, 60, 96, 86, 196, 46, 300, 84, 470, 50, H + 6, -6, H + 6], '#2f6fae', 4);
      inkPoly([-6, 84, 60, 96, 86, 196, 46, 300, -6, 236], '#8fd0f2', 3);
      inkPoly([-6, 330, 46, 300, 84, 470, 30, 520, -6, 470], '#5aa6de', 3);
      ctx.strokeStyle = '#eafaff'; ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.beginPath();
      ctx.moveTo(10, 110); ctx.lineTo(44, 116); ctx.moveTo(8, 132); ctx.lineTo(30, 140); ctx.moveTo(12, 360); ctx.lineTo(40, 344); ctx.stroke(); ctx.lineCap = 'butt';
      inkPoly([78, -6, 104, -6, 92, 58], '#bfe9ff', 3); inkPoly([108, -6, 126, -6, 118, 34], '#8fd0f2', 3);
      ctx.restore();
    }
    // buz sahanlığı
    ctx.fillStyle = '#254f86'; ctx.fillRect(0, H - 46, W, 46);
    ctx.fillStyle = '#bfe6fb'; ctx.fillRect(0, H - 46, W, 5);
    ctx.fillStyle = CINK; ctx.fillRect(0, H - 48, W, 3);
    if (C) C.ht(ctx, 'lin', '#0a1d3c', 0, H - 41, W, 41, 0.6);

    // kasa kapısı
    ctx.save();
    ctx.translate(cx + Math.sin(vault.flash * 110) * vault.flash * 26, VAULT_Y);
    const R = VAULT_RADIUS;
    ctx.beginPath(); ctx.arc(8, 10, R + 12, 0, TAU); ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fill();
    inkDisc(0, 0, R + 12, '#7a4a12', 5);      // dış kasnak
    for (let i = 0; i < 12; i++) { const a = i * TAU / 12 + 0.26; inkDisc(Math.cos(a) * (R + 5), Math.sin(a) * (R + 5), 3.2, '#ffe9a8', 1.5); }      // perçinler
    if (open) {
      inkDisc(0, 0, R - 2, '#160b26', 4);      // kasanın içi
      ctx.save(); ctx.beginPath(); ctx.arc(0, 0, R - 4, 0, TAU); ctx.clip();
      if (C) C.burst(ctx, 0, 20, 30, 74, 11, G.t * 0.8, '#ffd83a');
      for (let i = 0; i < 9; i++) comicCoin((i - 4) * 12, 40 - (4 - Math.abs(i - 4)) * 5, 9, 0.85);
      for (let i = 0; i < 6; i++) comicCoin((i - 2.5) * 13, 22 - (2.5 - Math.abs(i - 2.5)) * 4, 9, 0.85);
      for (let i = 0; i < 3; i++) comicCoin((i - 1) * 14, 7, 9, 0.85);
      ctx.restore();
      ctx.beginPath(); ctx.arc(0, 0, R - 2, 0, TAU); ctx.lineWidth = 4; ctx.strokeStyle = CINK; ctx.stroke();
      const sw = VAULT_COLLECT_TIME - vault.collect;      // savrulan kapak
      ctx.save(); ctx.translate(86 + sw * 42, 8 + sw * sw * 30); ctx.rotate(0.5 + sw * 1.7); ctx.scale(0.45, 0.9);
      inkDisc(0, 0, R - 4, '#ffc62e', 5); inkDisc(0, 0, 12, '#c2410c', 4);
      ctx.restore();
    } else {
      const face = ctx.createLinearGradient(0, -R, 0, R);
      face.addColorStop(0, '#fff0a0'); face.addColorStop(0.45, '#ffc62e'); face.addColorStop(1, '#d9820f');
      inkDisc(0, 0, R, face, 4);
      ctx.save(); ctx.beginPath(); ctx.arc(0, 0, R - 2, 0, TAU); ctx.clip();
      if (C) C.ht(ctx, 'lin', '#a85a06', -R, -4, R * 2, R + 6, 0.75);
      ctx.restore();
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, 0, R - 10, 3.6, 4.7); ctx.stroke(); ctx.lineCap = 'butt';
      ctx.beginPath(); ctx.arc(0, 0, R - 17, 0, TAU); ctx.lineWidth = 2.5; ctx.strokeStyle = CINK; ctx.stroke();
      // çark: her isabette biraz döner
      ctx.save(); ctx.translate(0, -14); ctx.rotate(vault.damage * 0.14);
      ctx.lineCap = 'round';
      for (let pass = 0; pass < 2; pass++) {
        ctx.strokeStyle = pass ? '#fff3c4' : CINK; ctx.lineWidth = pass ? 4 : 9; ctx.beginPath();
        for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; ctx.moveTo(Math.cos(a) * 27, Math.sin(a) * 27); ctx.lineTo(-Math.cos(a) * 27, -Math.sin(a) * 27); }
        ctx.stroke();
      }
      ctx.lineCap = 'butt';
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; inkDisc(Math.cos(a) * 27, Math.sin(a) * 27, 4.5, '#ff7a2a', 2); }
      inkDisc(0, 0, 10, '#c2410c', 3); inkDisc(-2.5, -2.5, 2.5, '#ffd7a8', 0.01);
      ctx.restore();
      // üç asma kilit
      for (let i = 0; i < VAULT_LOCKS.length; i++) {
        const x = (i - 1) * 31, y = 34 - Math.abs(i - 1) * 7, broken = i < vault.locks;
        ctx.save(); ctx.translate(x, y); if (broken) ctx.rotate(i === 1 ? 0.3 : (i - 1) * 0.5);
        ctx.lineCap = 'round';
        for (let pass = 0; pass < 2; pass++) {      // kilit kolu: kırıksa açık
          ctx.strokeStyle = pass ? (broken ? '#9aa3b2' : '#e8ecf4') : CINK; ctx.lineWidth = pass ? 3 : 7;
          ctx.beginPath(); if (broken) ctx.arc(4, -8, 7, Math.PI * 0.9, Math.PI * 1.9); else ctx.arc(0, -7, 7, Math.PI, 0); ctx.stroke();
        }
        ctx.lineCap = 'butt';
        ctx.beginPath(); ctx.roundRect(-11, -7, 22, 18, 4); ctx.fillStyle = broken ? '#5b6472' : '#ff4a3a'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = CINK; ctx.stroke();
        if (broken) { ctx.strokeStyle = CINK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-6, -7); ctx.lineTo(-1, 0); ctx.lineTo(-5, 4); ctx.lineTo(1, 11); ctx.stroke(); }
        else { ctx.fillStyle = CINK; ctx.beginPath(); ctx.arc(0, 0, 2.8, 0, TAU); ctx.fill(); ctx.fillRect(-1.2, 0, 2.4, 6); ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(-8, -4, 5, 2.5); }
        ctx.restore();
      }
      if (vault.flash > 0) { ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,' + Math.min(0.7, vault.flash * 6) + ')'; ctx.fill(); }
    }
    ctx.restore();

    // atışlar: konturlu sarı oklar
    for (const shot of vault.shots) inkPoly([shot.x, shot.y - 6, shot.x + 4, shot.y + 6, shot.x, shot.y + 16, shot.x - 4, shot.y + 6], '#ffe14d', 2);
    for (const coin of vault.coins) comicCoin(coin.x, coin.y, coin.value >= 10 ? 9 : 6, 0.3 + 0.7 * Math.abs(Math.cos(G.t * 10 + coin.spin)));
    // gemi
    ctx.beginPath(); ctx.ellipse(P.x + 3, VAULT_SHIP_Y + 24, 22, 5, 0, 0, TAU); ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fill();
    ctx.save(); ctx.translate(P.x, VAULT_SHIP_Y); ctx.scale(1.45, 1.45);
    if (window.COS) {
      if (wingLevel()) { ctx.save(); ctx.translate(-19, 5); ctx.scale(0.48, 0.48); COS.drawSled(ctx, G.sled, 0, G.t); ctx.restore(); }
      COS.drawSled(ctx, G.sled, 0, G.t);
    } else inkPoly([0, -15, 10, 9, -10, 9], '#ed8d43', 2);
    ctx.restore();

    // ses efekti yazıları
    if (C && vault.pops) for (const pop of vault.pops) C.sfx(ctx, pop.s, pop.x, pop.y, pop.big ? 46 : 26, pop.rot, pop.t / 0.1, pop.big ? '#ffffff' : '#fff6c4', pop.big ? '#ffd83a' : '#ff9a2a');

    comicFrame();
    iconBtn({ x: W - 50, y: 22, w: 32, h: 32 }, () => {
      ctx.fillStyle = '#eef4ff'; ctx.fillRect(-5, -6, 3, 12); ctx.fillRect(2, -6, 3, 12);
    }, false);
    const firing = vault.time > 0, left = Math.ceil(firing ? vault.time : vault.collect);
    if (C) {
      C.caption(ctx, ['ALTIN KASASI'], cx, 44, { a: 1, size: 30, rot: -0.03, center: true, pad: 9 });
      C.caption(ctx, [left + ' SN · ' + (firing ? 'KİLİTLERİ KIR!' : 'ALTINLARI TOPLA!')], cx, 84, { a: 1, size: 16, bg: firing && vault.time < 5 ? '#ffd9d2' : '#ffffff', color: firing && vault.time < 5 ? '#b3200e' : '#1a5fa8', rot: 0.025, center: true, pad: 6 });
      C.caption(ctx, ['+' + vault.earned + ' ALTIN'], cx, H - 30, { a: 1, size: 20, rot: 0.02, center: true, pad: 7 });
    } else {
      text('ALTIN KASASI', cx, 49, 35, '#ffe19b', 'center', 700);
      text(left + ' SN', cx, 77, 15, '#d9eef8', 'center', 700);
      text('+' + vault.earned, cx, H - 16, 21, '#ffda72', 'center', 700);
    }
  }
