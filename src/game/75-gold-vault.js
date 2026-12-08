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
    vaultScatter(vault, 2, 2);
    while (vault.locks < VAULT_LOCKS.length && vault.damage >= VAULT_LOCKS[vault.locks]) {
      vault.locks++;
      const opened = vault.locks === VAULT_LOCKS.length;
      vaultScatter(vault, opened ? 22 : 8, opened ? 10 : 5);
      A.play(opened ? 'bigExplode' : 'fortCannon');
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

  function drawGoldVault() {
    const vault = G.vault, cx = W / 2;
    const wall = ctx.createLinearGradient(0, 0, 0, H);
    wall.addColorStop(0, '#0b172e'); wall.addColorStop(0.56, '#21435d'); wall.addColorStop(1, '#111b2c');
    ctx.fillStyle = wall; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#294967';
    poly([0, 0, 66, 95, 44, 284, 82, 485, 53, H, 0, H]);
    poly([W, 0, W - 66, 95, W - 44, 284, W - 82, 485, W - 53, H, W, H]);
    ctx.fillStyle = '#486d87';
    poly([0, 80, 66, 95, 44, 284, 0, 221]);
    poly([W, 80, W - 66, 95, W - 44, 284, W, 221]);
    ctx.fillStyle = '#17283c'; ctx.fillRect(0, H - 43, W, 43);
    ctx.fillStyle = '#487089'; ctx.fillRect(0, H - 43, W, 3);
    glow(cx, VAULT_Y, 142, '244,174,83', vault.locks === 3 ? 0.5 : 0.2);

    ctx.save();
    ctx.translate(cx + Math.sin(vault.flash * 110) * vault.flash * 22, VAULT_Y);
    const door = ctx.createLinearGradient(-65, -65, 65, 65);
    door.addColorStop(0, '#fae4ab'); door.addColorStop(0.38, '#b8834f'); door.addColorStop(1, '#473343');
    ctx.fillStyle = door; ctx.strokeStyle = '#101a2a'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(0, 0, VAULT_RADIUS + 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = vault.locks === 3 ? '#130e20' : '#624738';
    ctx.beginPath(); ctx.arc(0, 0, VAULT_RADIUS - 8, 0, Math.PI * 2); ctx.fill();
    if (vault.locks === 3) {
      glow(0, 12, 54, '255,184,52', 0.85);
      for (let i = 0; i < 7; i++) coinIcon((i - 3) * 12, 33 - (3 - Math.abs(i - 3)) * 4, 8, 0.8);
      ctx.save(); ctx.translate(80 + (VAULT_COLLECT_TIME - vault.collect) * 38, 12);
      ctx.rotate(0.55 + (VAULT_COLLECT_TIME - vault.collect) * 1.6); ctx.scale(0.42, 0.85);
      ctx.fillStyle = '#a97850'; ctx.beginPath(); ctx.arc(0, 0, VAULT_RADIUS - 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();
    } else {
      ctx.strokeStyle = '#e7b979'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, VAULT_RADIUS - 12, 3.55, 5.65); ctx.stroke();
      for (let i = 0; i < VAULT_LOCKS.length; i++) {
        const x = (i - 1) * 28;
        ctx.fillStyle = i < vault.locks ? '#35262e' : '#ffcf68';
        ctx.strokeStyle = '#332530'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.roundRect(x - 9, -9, 18, 18, 4); ctx.fill(); ctx.stroke();
        if (i < vault.locks) {
          ctx.beginPath(); ctx.moveTo(x - 7, -7); ctx.lineTo(x + 5, -20); ctx.lineTo(x + 1, -32); ctx.stroke();
        }
      }
    }
    ctx.restore();

    for (const shot of vault.shots) {
      ctx.fillStyle = '#fff1be'; ctx.fillRect(shot.x - 2, shot.y, 4, 13);
    }
    for (const coin of vault.coins) coinIcon(coin.x, coin.y, coin.value >= 10 ? 8 : 5,
      0.3 + 0.7 * Math.abs(Math.cos(G.t * 10 + coin.spin)));
    ctx.save(); ctx.translate(P.x, VAULT_SHIP_Y); ctx.scale(1.45, 1.45);
    if (window.COS) {
      if (wingLevel()) { ctx.save(); ctx.translate(-19, 5); ctx.scale(0.48, 0.48); COS.drawSled(ctx, G.sled, 0, G.t); ctx.restore(); }
      COS.drawSled(ctx, G.sled, 0, G.t);
    } else { ctx.fillStyle = '#ed8d43'; poly([0, -15, 10, 9, -10, 9]); }
    ctx.restore();

    iconBtn({ x: W - 46, y: 28, w: 32, h: 32 }, () => {
      ctx.fillStyle = '#eef4ff'; ctx.fillRect(-5, -6, 3, 12); ctx.fillRect(2, -6, 3, 12);
    }, false);
    text('ALTIN KASASI', cx, 49, 35, '#ffe19b', 'center', 700);
    text(vault.time > 0 ? Math.ceil(vault.time) + ' SN · KİLİTLERİ KIR' : Math.ceil(vault.collect) + ' SN · ALTINLARI TOPLA',
      cx, 77, 15, '#d9eef8', 'center', 700);
    coinIcon(cx - 34, H - 23, 7, 1);
    text('+' + vault.earned, cx - 18, H - 16, 21, '#ffda72', 'left', 700);
  }
