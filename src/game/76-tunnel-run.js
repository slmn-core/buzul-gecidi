  // ---- TÜNEL KOŞUSU: solucan deliğinden girilen 14 sn'lik mini bölüm (10. etaptan sonra her 10 etapta bir)
  // Kamera geminin arkasında; tünel ekrana akar. Sağa sola kayıp halkalardan geç: her geçiş altın, art arda geçiş çarpan.
  const TUN = { TIME: 14, END: 1.6, FAR: 14, CY: 236, SHIP_Y: 540, K: 150, HALF: 0.3, R: 235 };

  function startTunnel() {
    G.tunnel = { time: TUN.TIME, end: TUN.END, gates: [], spawn: 0.9, gx: 0, n: 0, combo: 0, best: 0, passed: 0, total: 0,
      earned: 0, pops: [], flash: 0, speed: 6.2, dust: [] };
    for (let i = 0; i < 46; i++) G.tunnel.dust.push({ a: rand(0, 6.283), r: rand(0.55, 0.98), z: rand(1, TUN.FAR) });
    P.x = W / 2;
    A.stopEngine(); A.setWind(0); A.setWeaponCharge(0);
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) G.wormhole = WORMHOLE_DURATION;
  }

  function updateTunnel(dt) {
    const tn = G.tunnel;
    const axis = pad.ax || Number(!!keys.right) - Number(!!keys.left);
    if (touch.on && !cfg.auto) {
      const move = clamp(touch.dx * 1.15, -380 * dt, 380 * dt);
      P.x += move; touch.dx -= move / 1.15;
    } else if (mouse.active && !cfg.auto) {
      mouse.mx = clamp(mouse.mx + axis * 260 * dt, 16 - W / 2, W / 2 - 16);
      P.x = approach(P.x, W / 2 + mouse.mx, 480 * dt);
    } else {
      const next = tn.gates.find((g) => !g.done);
      const target = next ? W / 2 + next.gx * TUN.K : W / 2;
      P.x += (cfg.auto ? clamp((target - P.x) * 7, -300, 300) : axis * 280) * dt;
    }
    P.x = clamp(P.x, 16, W - 16);
    tn.flash = Math.max(0, tn.flash - dt * 3);
    for (let i = tn.pops.length - 1; i >= 0; i--) if ((tn.pops[i].t += dt) > 0.8) tn.pops.splice(i, 1);

    if (tn.time > 0) {
      tn.time = Math.max(0, tn.time - dt);
      tn.speed = 6.2 + 3 * (1 - tn.time / TUN.TIME);      // giderek hızlanır
      if ((tn.spawn -= dt) <= 0 && tn.time > 1.4) {
        tn.spawn = 0.72 - 0.18 * (1 - tn.time / TUN.TIME);
        tn.gx = clamp(tn.gx + rand(-0.6, 0.6), -0.75, 0.75);
        tn.n++; tn.total++;
        tn.gates.push({ z: TUN.FAR, gx: tn.gx, gold: tn.n % 6 === 0, done: false, ok: false });
      }
    }
    for (const d of tn.dust) { d.z -= tn.speed * 1.4 * dt; if (d.z < 0.4) { d.z += TUN.FAR; d.a = rand(0, 6.283); } }
    for (let i = tn.gates.length - 1; i >= 0; i--) {
      const g = tn.gates[i];
      g.z -= tn.speed * dt;
      if (!g.done && g.z <= 1) {
        g.done = true;
        const ok = Math.abs(W / 2 + g.gx * TUN.K - P.x) < TUN.HALF * TUN.K;
        if (ok) {
          g.ok = true; tn.passed++; tn.combo = Math.min(5, tn.combo + 1); tn.best = Math.max(tn.best, tn.combo);
          const val = (g.gold ? 15 : 5) * tn.combo;
          tn.earned += val; G.coins += val; store('bg_coins', String(G.coins));
          tn.pops.push({ s: '+' + val, x: W / 2 + g.gx * TUN.K, gold: true, t: 0 });
          tn.flash = g.gold ? 1 : 0.55;
          A.play(g.gold ? 'extraLife' : 'coin', { x: P.x });
        } else {
          tn.combo = 0;
          tn.pops.push({ s: 'KAÇTI', x: W / 2 + g.gx * TUN.K, gold: false, t: 0 });
        }
      }
      if (g.z < 0.3) tn.gates.splice(i, 1);
    }
    if (tn.time <= 0 && !tn.gates.length) {
      tn.end -= dt;
      if (tn.end <= 0) {
        G.tunnel = null; G.continueGear = null;
        touch.dx = 0;
        setBanner(G.sec);
        cloudPush();
      }
    }
  }

  function drawTunnel() {
    const tn = G.tunnel, cx = W / 2, TAU = Math.PI * 2;
    const proj = (z) => 1 / z;      // derinlik → ölçek
    const ringY = (s) => TUN.CY + 150 * s;
    // derin uzay: koyu lacivert, ufuk noktasında çok hafif ışık
    let g = ctx.createRadialGradient(cx, TUN.CY, 0, cx, TUN.CY, H * 0.9);
    g.addColorStop(0, '#16233a'); g.addColorStop(0.25, '#0a1222'); g.addColorStop(1, '#020409');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    g = ctx.createRadialGradient(cx, TUN.CY, 0, cx, TUN.CY, 46);
    g.addColorStop(0, 'rgba(220,236,255,0.55)'); g.addColorStop(1, 'rgba(160,190,255,0)');
    ctx.fillStyle = g; ctx.fillRect(cx - 46, TUN.CY - 46, 92, 92);

    ctx.save(); ctx.lineCap = 'round';
    // boylamasına ince hatlar: hız hissi, yavaşça döner
    for (let i = 0; i < 18; i++) {
      const a = i / 18 * TAU + G.t * 0.12;
      const s0 = proj(TUN.FAR), s1 = proj(0.9);
      ctx.strokeStyle = 'rgba(140,180,235,0.07)'; ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * TUN.R * s0, ringY(s0) + Math.sin(a) * TUN.R * 0.9 * s0);
      ctx.lineTo(cx + Math.cos(a) * TUN.R * s1, ringY(s1) + Math.sin(a) * TUN.R * 0.9 * s1);
      ctx.stroke();
    }
    // tünel kaburgaları: uzaktan yakına akan ince halkalar, uzakta sise karışır
    const step = 1.1, phase = (G.t * tn.speed) % step;
    for (let z = TUN.FAR - phase; z > 0.6; z -= step) {
      const s = proj(z), fog = clamp(1 - z / TUN.FAR, 0, 1), near = clamp((z - 0.6) / 0.8, 0, 1);
      ctx.strokeStyle = 'rgba(150,195,245,' + (0.05 + 0.22 * fog * fog * near).toFixed(3) + ')';
      ctx.lineWidth = 0.6 + 1.6 * s;
      ctx.beginPath(); ctx.ellipse(cx, ringY(s), TUN.R * s, TUN.R * 0.9 * s, 0, 0, TAU); ctx.stroke();
    }
    // toz: yakına gelince kısa çizgiye uzar
    ctx.globalCompositeOperation = 'lighter';
    for (const d of tn.dust) {
      const s0 = proj(d.z + 0.35), s1 = proj(d.z), fog = clamp(1 - d.z / TUN.FAR, 0, 1);
      ctx.strokeStyle = 'rgba(200,225,255,' + (0.5 * fog).toFixed(3) + ')'; ctx.lineWidth = 0.6 + s1 * 0.8;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(d.a) * d.r * TUN.R * s0, ringY(s0) + Math.sin(d.a) * d.r * TUN.R * 0.9 * s0);
      ctx.lineTo(cx + Math.cos(d.a) * d.r * TUN.R * s1, ringY(s1) + Math.sin(d.a) * d.r * TUN.R * 0.9 * s1);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
    // halkalar (kapılar): uzaktan yakına sırayla
    const gates = tn.gates.slice().sort((a, b) => b.z - a.z);
    for (const gt of gates) {
      const s = proj(gt.z), x = cx + gt.gx * TUN.K * s, y = TUN.CY + (TUN.SHIP_Y - TUN.CY) * s;
      const hw = TUN.HALF * TUN.K * s, hh = hw * 0.78;
      const a = clamp((TUN.FAR - gt.z) / 4, 0, 1) * (gt.done ? clamp(gt.z / 0.9, 0, 1) : 1);
      const col = gt.gold ? '255,214,120' : gt.done && !gt.ok ? '255,120,110' : '170,225,255';
      ctx.fillStyle = 'rgba(' + col + ',' + (0.06 * a).toFixed(3) + ')';
      ctx.beginPath(); ctx.roundRect(x - hw, y - hh, hw * 2, hh * 2, 6 * s); ctx.fill();
      ctx.strokeStyle = 'rgba(' + col + ',' + (0.85 * a).toFixed(3) + ')'; ctx.lineWidth = Math.max(0.8, 2.4 * s);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.5 * a).toFixed(3) + ')'; ctx.lineWidth = Math.max(0.5, 0.8 * s);
      ctx.beginPath(); ctx.roundRect(x - hw + 3 * s, y - hh + 3 * s, hw * 2 - 6 * s, hh * 2 - 6 * s, 4 * s); ctx.stroke();
      if (!gt.done && s > 0.12) { ctx.globalAlpha = a; vaultCoin(x, y, (gt.gold ? 9 : 6.5) * s, 0.3 + 0.7 * Math.abs(Math.cos(G.t * 6 + gt.gx * 5))); ctx.globalAlpha = 1; }
    }
    ctx.restore();

    // gemi: arkadan, motor ışığı
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    g = ctx.createRadialGradient(P.x, TUN.SHIP_Y + 20, 0, P.x, TUN.SHIP_Y + 20, 26);
    g.addColorStop(0, 'rgba(170,220,255,0.5)'); g.addColorStop(1, 'rgba(120,180,255,0)');
    ctx.fillStyle = g; ctx.fillRect(P.x - 26, TUN.SHIP_Y - 6, 52, 52);
    if (tn.flash > 0) {
      g = ctx.createRadialGradient(P.x, TUN.SHIP_Y - 10, 0, P.x, TUN.SHIP_Y - 10, 70);
      g.addColorStop(0, 'rgba(255,225,150,' + (0.3 * tn.flash).toFixed(3) + ')'); g.addColorStop(1, 'rgba(255,200,120,0)');
      ctx.fillStyle = g; ctx.fillRect(P.x - 70, TUN.SHIP_Y - 80, 140, 140);
    }
    ctx.restore();
    ctx.save(); ctx.translate(P.x, TUN.SHIP_Y); ctx.scale(1.35, 1.35);
    if (window.COS) COS.drawSled(ctx, G.sled, 0, G.t);
    ctx.restore();

    for (const p of tn.pops) {
      const k = p.t / 0.8;
      ctx.globalAlpha = 1 - k;
      text(p.s, p.x, TUN.SHIP_Y - 46 - k * 30, p.gold ? 18 : 13, p.gold ? '#ffd95a' : 'rgba(255,150,140,0.9)', 'center', 800);
    }
    ctx.globalAlpha = 1;

    g = ctx.createRadialGradient(cx, H * 0.48, H * 0.32, cx, H * 0.48, H * 0.78);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.6)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);      // kenar karartması

    // sade arayüz
    text('TÜNEL KOŞUSU', cx, 46, 22, '#eef6ff', 'center', 700);
    text(tn.time > 0 ? Math.ceil(tn.time) + ' SN' : 'BİTTİ', cx, 68, 12, 'rgba(190,215,240,0.8)', 'center', 600);
    if (tn.combo > 1) text('×' + tn.combo, W - 62, 46, 20, '#ffd95a', 'right', 800);
    text('+' + tn.earned, cx, H - 22, 20, '#ffda72', 'center', 800);
    if (tn.time <= 0 && !tn.gates.length) {
      ctx.fillStyle = 'rgba(4,10,20,0.72)'; ctx.beginPath(); ctx.roundRect(cx - 120, 230, 240, 96, 14); ctx.fill();
      ctx.strokeStyle = 'rgba(170,225,255,0.35)'; ctx.lineWidth = 1; ctx.stroke();
      text(tn.passed + ' / ' + tn.total + ' HALKA', cx, 266, 20, '#ffffff', 'center', 700);
      text('+' + tn.earned + ' ALTIN', cx, 300, 18, '#ffd95a', 'center', 800);
    }
    iconBtn({ x: W - 50, y: 22, w: 32, h: 32 }, () => {
      ctx.fillStyle = '#eef4ff'; ctx.fillRect(-5, -6, 3, 12); ctx.fillRect(2, -6, 3, 12);
    }, false);
  }
