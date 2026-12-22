  const VAULT_Y = 218, VAULT_SHIP_Y = 553, VAULT_RADIUS = 66;
  const VAULT_FIRE_TIME = 15, VAULT_COLLECT_TIME = 2, VAULT_TREASURE_TIME = 3;
  let VAULT_LOCKS = [12, 26, 60];      // startGoldVault ateş gücüne göre yeniden hesaplar
  const VAULT_PLATE_HALF = 19;      // zırh plakasının yarı genişliği
  const vaultPlateX = (vault) => W / 2 + Math.sin(vault.plateT * 1.9) * 44;

  function startGoldVault() {
    G.vault = { time: VAULT_FIRE_TIME, collect: VAULT_COLLECT_TIME, damage: 0, locks: 0,
      flash: 0, fireCd: 0, earned: 0, shots: [], coins: [], plateT: 0, plateHit: 0 };
    // kilitler ateş gücüne göre ölçeklenir: 15 sn'de ~51 yaylım atılır; 3. kilit bunların ~40'ını ister,
    // üstelik o aşamada kapının önünde gezen zırh plakası isabetleri keser
    const naturalBarrels = G.power >= 6 ? 3 : G.power >= 4 ? 2 : 1;
    const per = naturalBarrels + (G.wing ? 1 : 0);
    VAULT_LOCKS = [per * 8, per * 17, per * 40];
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
    while (vault.locks < VAULT_LOCKS.length && vault.damage >= VAULT_LOCKS[vault.locks]) {
      vault.locks++;
      const opened = vault.locks === VAULT_LOCKS.length;
      vaultScatter(vault, opened ? 22 : 8, opened ? 10 : 5);
      A.play(opened ? 'bigExplode' : 'lockBreak', { x: W / 2 }); if (opened) A.play('treasure');
      pops.push({ s: opened ? 'ŞANGIR!' : 'KRAK!', x: W / 2 + (opened ? 0 : (vault.locks - 2) * 70), y: VAULT_Y - (opened ? 96 : 84), rot: opened ? -0.08 : (vault.locks - 2) * 0.2, t: 0, life: opened ? 1.6 : 0.8, big: true });
      if (opened) { vault.time = 0; vault.collect = VAULT_TREASURE_TIME; vault.shots.length = 0; }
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
      const target = vault.time > 0 ? (vault.locks === 2 ? W / 2 + (vaultPlateX(vault) > W / 2 ? -42 : 42) : W / 2) : vault.coins[0]?.x ?? W / 2;
      P.x += (cfg.auto ? clamp((target - P.x) * 7, -260, 260) : axis * 240) * dt;
    }
    P.x = clamp(P.x, 16, W - 16);
    vault.flash = Math.max(0, vault.flash - dt);
    if (vault.pops) for (let i = vault.pops.length - 1; i >= 0; i--) if ((vault.pops[i].t += dt) > vault.pops[i].life) vault.pops.splice(i, 1);
    if (vault.time > 0) {
      vault.time = Math.max(0, vault.time - dt);
      if (vault.locks === 2) vault.plateT += dt;
      vault.plateHit = Math.max(0, vault.plateHit - dt);
      vault.fireCd -= dt;
      if (vault.time > 0 && vault.fireCd <= 0) {
        vault.fireCd = 0.29;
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
          if (vault.locks === 2 && Math.abs(shot.x - vaultPlateX(vault)) < VAULT_PLATE_HALF) {      // zırh plakası: hasar yok
            vault.plateHit = 0.12; (vault.pops || (vault.pops = [])).push({ s: '', x: shot.x, y: rim - 2, rot: rand(-0.3, 0.3), t: 0, life: 0.22 });
            A.play('fortIceHit', { x: shot.x });
          } else vaultHit(vault, shot.damage);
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
    const shape = (pts, fill, edge) => { ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); if (edge) { ctx.lineWidth = 0.6; ctx.strokeStyle = edge; ctx.lineJoin = 'round'; ctx.stroke(); } };
    const warm = open ? 1 : 0.35 + vault.flash * 3;      // kasadan gelen sıcak ışığın gücü

    // mağara: derin karanlık, kasadan yayılan ışık
    ctx.fillStyle = lin(0, 0, 0, H, [0, '#040914', 0.45, '#0e2740', 1, '#060d1a']); ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = rad(cx, VAULT_Y, 30, 330, [0, 'rgba(255,190,90,' + (0.42 * warm).toFixed(3) + ')', 0.5, 'rgba(210,120,50,' + (0.14 * warm).toFixed(3) + ')', 1, 'rgba(120,60,30,0)']);
    ctx.fillRect(0, 0, W, H);
    // arka duvar: taş bloklar, derzler
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.5; ctx.beginPath();
    for (let row = 0; row < 9; row++) { const y = 96 + row * 44; ctx.moveTo(60, y); ctx.lineTo(W - 60, y); for (let col = 0; col < 5; col++) { const x = 70 + col * 58 + (row % 2) * 29; ctx.moveTo(x, y); ctx.lineTo(x, y + 44); } }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(150,200,235,0.07)'; ctx.lineWidth = 1; ctx.beginPath();
    for (let row = 0; row < 9; row++) { const y = 97.5 + row * 44; ctx.moveTo(60, y); ctx.lineTo(W - 60, y); }
    ctx.stroke();
    // buz kayaları: yüzeylere göre ışık alan fasetler
    for (const side of [1, -1]) {
      ctx.save(); if (side < 0) { ctx.translate(W, 0); ctx.scale(-1, 1); }
      shape([-6, -6, 80, -6, 60, 96, 88, 196, 46, 300, 86, 470, 50, H + 6, -6, H + 6], lin(0, 0, 90, 0, [0, '#0c2238', 0.7, '#1d4b74', 1, '#2f6c9c']), 'rgba(3,8,16,0.9)');
      shape([-6, 84, 60, 96, 88, 196, 46, 300, -6, 236], lin(0, 90, 80, 260, [0, '#3f83b6', 0.5, '#6fb4de', 1, '#255a86']), 'rgba(3,8,16,0.7)');
      shape([60, 96, 88, 196, 46, 300, 52, 190], lin(46, 100, 88, 280, [0, '#b9e6fb', 1, '#4f97c9']), null);
      shape([-6, 330, 46, 300, 86, 470, 30, 520, -6, 470], lin(0, 300, 80, 500, [0, '#2d6a9a', 1, '#13334f']), 'rgba(3,8,16,0.7)');
      shape([46, 300, 86, 470, 62, 440], 'rgba(200,238,255,0.35)', null);
      ctx.fillStyle = rad(88, 196, 0, 120, [0, 'rgba(255,185,95,' + (0.35 * warm).toFixed(3) + ')', 1, 'rgba(255,185,95,0)']); ctx.fillRect(0, 60, 130, 300);      // kasaya bakan yüzde sıcak yansıma
      for (const [x, w, h] of [[78, 26, 66], [108, 18, 40], [34, 16, 30]]) {      // sarkıtlar
        shape([x, -6, x + w, -6, x + w * 0.55, h], lin(x, 0, x + w, 0, [0, '#eaf8ff', 0.45, '#8ccdf0', 1, '#2b6494']), 'rgba(3,8,16,0.6)');
        ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillRect(x + w * 0.22, 2, 1.6, h * 0.5);
      }
      ctx.restore();
    }
    // parlak buz zemin: kasanın yansıması
    ctx.fillStyle = lin(0, H - 48, 0, H, [0, '#2a5f8e', 0.12, '#17395c', 1, '#07111f']); ctx.fillRect(0, H - 48, W, 48);
    ctx.save(); ctx.translate(cx, H - 30); ctx.scale(1, 0.16);
    ctx.fillStyle = rad(0, 0, 0, 170, [0, 'rgba(255,200,110,' + (0.6 * warm).toFixed(3) + ')', 1, 'rgba(255,200,110,0)']); ctx.fillRect(-180, -180, 360, 360); ctx.restore();
    ctx.fillStyle = 'rgba(220,244,255,0.65)'; ctx.fillRect(0, H - 48, W, 1.5);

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
      for (let i = 0; i < VAULT_LOCKS.length; i++) {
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
      if (vault.locks === 2) {      // zırh plakası: kapının önünde sağa sola gezer, isabetleri keser
        const pxl = vaultPlateX(vault) - cx, hw = VAULT_PLATE_HALF, hot = vault.plateHit > 0;
        ctx.save(); ctx.beginPath(); ctx.arc(0, 0, R + 2, 0, TAU); ctx.clip();
        ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(pxl - hw + 3, -R - 4, hw * 2, R * 2 + 12);
        ctx.fillStyle = lin(pxl - hw, 0, pxl + hw, 0, [0, '#2a3038', 0.18, '#9aa6b4', 0.5, '#5d6875', 0.82, '#aab5c2', 1, '#22272e']); ctx.fillRect(pxl - hw, -R - 4, hw * 2, R * 2 + 8);
        ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(pxl - hw + 3, -R - 4, 1.2, R * 2 + 8);
        ctx.fillStyle = hot ? 'rgba(255,210,150,0.95)' : 'rgba(255,90,70,0.85)'; ctx.fillRect(pxl - hw, -R - 4, 1.5, R * 2 + 8); ctx.fillRect(pxl + hw - 1.5, -R - 4, 1.5, R * 2 + 8);
        for (let q = -3; q <= 3; q++) { ctx.beginPath(); ctx.arc(pxl, q * 17, 2.2, 0, TAU); ctx.fillStyle = rad(pxl - 0.7, q * 17 - 0.7, 0, 2.6, [0, '#f2f5f9', 1, '#2c323b']); ctx.fill(); }
        if (hot) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,220,170,' + (vault.plateHit * 4).toFixed(3) + ')'; ctx.fillRect(pxl - hw, -R - 4, hw * 2, R * 2 + 8); }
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
    const low = firing && vault.time < 5, frac = firing ? vault.time / VAULT_FIRE_TIME : vault.collect / (vault.locks === VAULT_LOCKS.length ? VAULT_TREASURE_TIME : VAULT_COLLECT_TIME);
    ctx.fillStyle = lin(0, 0, 0, 96, [0, 'rgba(3,7,14,0.85)', 1, 'rgba(3,7,14,0)']); ctx.fillRect(0, 0, W, 96);
    try { ctx.letterSpacing = '5px'; } catch (e) { /* eski tarayıcı */ }
    text('ALTIN KASASI', cx + 2, 44, 20, '#ffe3a2', 'center', 700);
    try { ctx.letterSpacing = '1.5px'; } catch (e) { /* eski tarayıcı */ }
    text(left + ' SN · ' + (firing ? 'KİLİTLERİ KIR!' : 'ALTINLARI TOPLA!'), cx, 64, 11.5, low ? '#ff9c8a' : 'rgba(205,228,245,0.95)', 'center', 600);
    try { ctx.letterSpacing = '0px'; } catch (e) { /* eski tarayıcı */ }
    ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fillRect(cx - 70, 73, 140, 2);
    ctx.fillStyle = low ? '#ff7a66' : '#ffca63'; ctx.fillRect(cx - 70, 73, 140 * clamp(frac, 0, 1), 2);
    if (firing && vault.locks === 2) {
      const progress = clamp((vault.damage - VAULT_LOCKS[1]) / (VAULT_LOCKS[2] - VAULT_LOCKS[1]), 0, 1);
      text('ZIRHLI KİLİT', cx, 109, 11, '#ffe3a2', 'center', 700);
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
