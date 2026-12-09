  // ------------------------------------------------------------ parçacıklar
  function part(x, wy, vx, vy, life, size, color, glow) {
    if (G.lowFx && Math.random() < 0.5) return;
    if (parts.length > 420) parts.shift();
    parts.push({ x: x, wy: wy, vx: vx, vy: vy, life: life, max: life, size: size, color: color, glow: !!glow });
  }
  function boom(x, wy, n, colors, spd) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, v = rand(0.2, 1) * spd;
      part(x, wy, Math.cos(a) * v, Math.sin(a) * v, rand(0.3, 0.9), rand(1.5, 3.5), colors[i % colors.length], true);
    }
  }
  function pop(x, wy, text, color) { pops.push({ x: clamp(x, 70, W - 70), wy: wy, text: text, life: 1.1, color: color || '#ffe9b8' }); }

  // ------------------------------------------------------------ otomatik pilot (yalnızca test: ?auto)
  function segOf(t, x, out) {
    if (t.IR > t.IL) {
      if (x <= (t.IL + t.IR) / 2) { out.a = t.L; out.b = t.IL; } else { out.a = t.IR; out.b = t.R; }
    } else { out.a = t.L; out.b = t.R; }
    return out;
  }
  const SG0 = {}, SG1 = {};
  function autopilot() {
    const s0 = segOf(terrain(P.wy + 24, T1), P.x, SG0);
    const s1 = segOf(terrain(P.wy + 60 + P.speed * 0.45, T2), P.x, SG1);
    let tx = (s1.a + s1.b) / 2, slow = false;
    const narrow = (s1.b - s1.a) < 70;
    const vs = sec(G.sec).vents.concat(sec(G.sec + 1).vents);
    for (let i = 0; i < vs.length; i++) {
      const v = vs[i], dy = v.y - P.wy;
      if (dy > -44 && dy < 240 && G.heat < 88 && v.x > s1.a - 10 && v.x < s1.b + 10 && Math.abs(v.x - P.x) < 40 + dy * 0.45) {
        tx = v.x; slow = dy < 130; break;
      }
    }
    // gövdenin arkası da adayı geçene kadar aynı geçitte kal
    const sb = segOf(terrain(P.wy - 12, T2), P.x, SG1);
    const lo = Math.max(s0.a, sb.a), hi = Math.min(s0.b, sb.b);
    if (hi - lo > 36) tx = clamp(tx, lo + 17, hi - 17); else tx = (lo + hi) / 2;
    const fx = P.x + P.vx * 0.11;          // durma mesafesini hesaba kat
    inp.left = fx > tx + 2; inp.right = fx < tx - 2;
    inp.down = slow || Math.abs(tx - P.x) > 34 || narrow;
    inp.up = false; inp.fire = true;
  }

  // ------------------------------------------------------------ güncelleme
  function updatePlayer(dt) {
    if (cfg.auto) autopilot();
    else {
      inp.left = !!keys.left; inp.right = !!keys.right; inp.up = !!keys.up || pad.up; inp.down = !!keys.down || pad.down; inp.fire = !!keys.fire || pad.fire;
    }

    const s = sec(G.sec);
    const sm = G.sm = speedMul(G.sec), vMin = SPEED_MIN * sm, vCr = SPEED_CRUISE * sm, vMax = SPEED_MAX * sm;
    const lat = 126 * Math.sqrt(sm) * Math.sqrt(mouse.sens / SENS_LEVELS[SENS_DEFAULT - 1]);     // klavye yan hızı (180 fazla sıçratıyordu)

    // rüzgâr: önce uyarı, sonra birkaç saniyelik yan itiş
    const w0 = s.info.wind || 0;
    if (w0) {
      G.windT += dt;
      const c = G.windT % 6.5, dir = hash(Math.floor(G.windT / 6.5) + G.sec * 7.3) < 0.5 ? -1 : 1;
      const env = c < 1.2 ? 0 : c < 1.45 ? (c - 1.2) / 0.25 : c < 2.25 ? 1 : c < 2.5 ? (2.5 - c) / 0.25 : 0;      // 1,2 sn uyarı, ~1,3 sn hafif esinti
      G.wind = G.windPf ? 0 : w0 * 0.55 * dir * env * (1 + 0.08 * s.loop);
      G.windWarn = c > 0.2 && c < 2.5 ? dir : 0;
    } else { G.wind = 0; G.windWarn = 0; G.windT = 0; }
    if (G.gust && G.gust.t > 0) {      // bekçi fırtınası: güçlü yan rüzgâr (Vega etkilenmez)
      G.gust.t -= dt;
      if (!G.windPf) { G.wind += G.gust.dir * 55 * Math.min(1, G.gust.t * 4, (1.5 - G.gust.t) * 4); G.windWarn = G.gust.dir; }
    }
    A.setWind(Math.min(1, Math.abs(G.wind) / 60));

    if (touch.on && !cfg.auto) {
      const mv = clamp(touch.dx * 1.15, -320 * dt, 320 * dt);
      P.x += mv + G.wind * dt; touch.dx -= mv / 1.15;
      P.vx = approach(P.vx, clamp(mv / Math.max(dt, 0.001), -175, 175), 1400 * dt);
      inp.up = touch.y0 - touch.y > 34; inp.down = touch.y - touch.y0 > 34; inp.fire = true;
    } else if (mouse.active && !cfg.auto) {
      // kızak, farenin sıfır noktasına göre sağ/sol sapmasını izler; ok tuşları da aynı hedefi kaydırır
      if (inp.left) mouse.mx -= lat * dt;
      if (inp.right) mouse.mx += lat * dt;
      mouse.mx += G.wind * dt;
      mouse.mx = clamp(mouse.mx, 4 - W / 2, W / 2 - 4);
      const nx = approach(P.x, W / 2 + mouse.mx, 420 * dt);
      P.vx = approach(P.vx, clamp((nx - P.x) / Math.max(dt, 0.001), -175, 175), 1500 * dt);
      P.x = nx;
      if (mouse.down) inp.fire = true;
    } else {
      const ax = pad.ax || (inp.right ? 1 : 0) - (inp.left ? 1 : 0);      // kol çubuğu oransal, klavye tam
      P.vx = approach(P.vx, ax * lat, 1500 * dt);
      P.x += (P.vx + G.wind) * dt;
    }
    P.x = clamp(P.x, 4, W - 4);
    P.tilt += (P.vx / 175 - P.tilt) * Math.min(1, dt * 12);

    let target = inp.up ? vMax : inp.down ? vMin : vCr;
    if (mouse.active && !cfg.auto && !touch.on && !inp.up && !inp.down) {
      // fare ileri: hızlan, geri: yavaşla; sıfır noktası civarı seyir hızı
      const m = mouse.my, span = MOUSE_R - MOUSE_DEAD;
      if (m > MOUSE_DEAD) target = vCr + (vMax - vCr) * (m - MOUSE_DEAD) / span;
      else if (m < -MOUSE_DEAD) target = vCr - (vCr - vMin) * (-m - MOUSE_DEAD) / span;
    }
    G.rapid = false;
    for (let k = G.sec; k <= G.sec + 1 && !G.rapid; k++) {
      const rp = sec(k).rapids;
      for (let i = 0; i < rp.length; i++) if (P.wy > rp[i].y0 && P.wy < rp[i].y1) { G.rapid = true; break; }
    }
    if (G.rapid) target = Math.max(target, vMax * 1.05);     // akıntı sürükler, yavaşlanamaz
    if (G.onLand) target = Math.min(target, vMin * 0.55);      // karada belirgin yavaşla
    P.speed = approach(P.speed, target, (G.onLand ? 600 : 230) * sm * dt);
    P.wy += P.speed * dt;
    P.inv = Math.max(0, P.inv - dt);
    P.fireCd -= dt;

    const s01 = clamp((P.speed - vMin) / (vMax - vMin), 0, 1);
    A.setEngine(s01);

    // motor izi
    if (Math.random() < 0.5 + s01 * 0.5) { const big = (SHIP_TRAIL[G.sled] || SHIP_TRAIL[0]).big; part(P.x + rand(-2, 2) * big, P.wy - 12, rand(-8, 8) * big, -rand(30, 70), rand(0.15, 0.4) * (G.sled ? 1.5 : 1), rand(1, 2.2) * big, trailCol(G.sled), true); }

    // ateş
    if (G.blastCd > 0) {
      G.blastCd -= dt;
      if (G.blastCd <= 0) { G.blastCd = 0; G.readyT = 1.2; A.play('blastReady'); }
    }
    G.readyT = Math.max(0, G.readyT - dt);
    if (G.beamT > 0) {      // prizma ışını: önündeki sütundaki her şeye her 0,05 sn hasar
      G.beamT -= dt; G.beamAcc = (G.beamAcc || 0) + dt;
      while (G.beamAcc >= 0.05) {
        G.beamAcc -= 0.05;
        const dm = 2 + Math.floor(G.power / 6);
        for (let i = 0; i < ents.length; i++) { const e = ents[i]; if (e.dead || e.type === 'beam' || e.type === 'whirl' || e.sub > 0.5 || e.wy < P.wy || Math.abs(e.x - P.x) > e.hw + 10) continue; e.hp -= Math.round(dm * (e.armorOpen > 0 ? 1.65 : 1) * (e.type === 'boss' && G.sled === 4 ? 1.25 : 1)); e.flash = 0.08; if (e.hp <= 0) kill(e, true); else if (e.type === 'boss') G.edge = 0.08; }
        for (let i = orbs.length - 1; i >= 0; i--) if (orbs[i].wy > P.wy && Math.abs(orbs[i].x - P.x) < 12) { boom(orbs[i].x, orbs[i].wy, 5, ['#ffffff', '#e0c8ff'], 60); orbs.splice(i, 1); }
      }
    }
    if (G.breath > 0) {      // ejder nefesi: kısa ömürlü alev parçacıkları
      G.breath -= dt; G.breathAcc = (G.breathAcc || 0) + dt * 70;
      while (G.breathAcc >= 1) {
        G.breathAcc--;
        const a = rand(-0.62, 0.62), v = rand(240, 360);
        shots.push({ x: P.x + rand(-5, 5), wy: P.wy + 14, v: Math.cos(a) * v + P.speed, vx: Math.sin(a) * v, dmg: 1 + Math.floor(G.power / 6), pellet: true, flame: true, life: 0.5, pierce: 1 });
      }
    }
    if (G.blastEcho) { G.blastEcho.t -= dt; if (G.blastEcho.t <= 0) { blastFx(G.blastEcho.c); A.play('blast'); if (--G.blastEcho.n > 0) G.blastEcho.t = 0.16; else G.blastEcho = null; } }
    if (G.nukeCd > 0) { G.nukeCd -= dt; if (G.nukeCd <= 0) { G.nukeCd = 0; A.play('blastReady'); pop(P.x, P.wy + 40, 'BUZ FIRTINASI HAZIR', '#7dffb0'); } }
    if (wingLevel()) wingFire(dt);
    const autoRelease = cfg.auto;       // otomatik pilotta dolunca kendi ateşler
    const shootNormal = function () {
      if (P.fireCd > 0 || normalShots() >= 60) return;
      const n = shotCount(), dm = 1 + Math.floor(G.power / 5) + (G.power >= POWER_MAX ? 1 : 0) + (G.av === 6 ? prv('dmg') : 0);
      G.st.shots += n;       // +%50: çift, +%100: üçlü, +%125: çift hasar, +%200: dörtlü, +%250: üç kat hasar
      const pierce = G.power >= 13 ? 1 : 0;
      for (let i = 0; i < n; i++) shots.push({ x: P.x + (i - (n - 1) / 2) * 9, wy: P.wy + 14, v: 440 + P.speed, vx: 0, dmg: dm, pierce: pierce });
      if (G.power >= 11) for (let q = -1; q <= 1; q += 2) shots.push({ x: P.x + q * 12, wy: P.wy + 10, v: 410 + P.speed, vx: q * (G.power >= 15 ? 150 : 110), dmg: dm, pierce: pierce, side: true });
      if (G.power >= 15) for (let q = -1; q <= 1; q += 2) shots.push({ x: P.x + q * 14, wy: P.wy + 10, v: 430 + P.speed, vx: q * 55, dmg: dm, pierce: pierce, side: true });
      P.fireCd = 1 / fireRate();
      A.play(n > 1 ? 'shoot2' : 'shoot');
    };
    if (tb.seen && !cfg.auto) {
      // dokunmatik: tekli ateş hep otomatik; yaylım yalnızca düğmeyle (dokun: hemen, basılı tut: şarj et, bırak: at)
      if (tb.rel) {
        tb.rel = false;
        if (G.blastCd <= 0) { P.charge = Math.max(P.charge, BLAST_MIN); fireBlast(); } else A.play('deny');
      } else if (tb.blastId !== null && G.blastCd <= 0) P.charge = Math.min(1, P.charge + dt / BLAST_CHARGE * (G.sled === 8 ? 2 : 1));
      else { P.charge = 0; shootNormal(); }
    } else if (inp.fire) {
      P.holdT += dt;
      if (G.blastCd <= 0 && P.holdT > BLAST_HOLD) {
        // yaylım hazırsa basılı tutmak şarj eder (bu sırada tekli atış yok)
        P.charge = Math.min(1, P.charge + dt / BLAST_CHARGE * (G.sled === 8 ? 2 : 1));
        if (autoRelease && P.charge >= 1) fireBlast();
      } else shootNormal();
    } else {
      if (G.sled === 7 && P.holdT > 0 && G.blastCd <= 0) P.charge = Math.max(P.charge, BLAST_MIN);
      if (P.charge >= BLAST_MIN) fireBlast();
      P.charge = 0; P.holdT = 0;
    }
    A.setWeaponCharge(P.charge);

    // Seyir hızında normal tüketim, düşük hızda tasarruf, yüksek hızda ek tüketim.
    const heatSpeed = P.speed < vCr
      ? 1 - 0.15 * clamp((vCr - P.speed) / (vCr - vMin), 0, 1)
      : 1 + 0.10 * clamp((P.speed - vCr) / (vMax - vCr), 0, 1);
    G.heat -= HEAT_DRAIN * heatSpeed * s.def.drain * (1 + 0.1 * s.loop) * dt * (G.av === 0 ? 0.85 : 1);      // Nova: yakıt yavaş biter
    let charging = false;
    for (let k = G.sec; k <= G.sec + 1 && !charging; k++) {
      const vs = sec(k).vents;
      for (let i = 0; i < vs.length; i++) {
        const v = vs[i];
        if (Math.abs(P.x - v.x) < v.hw + 6 && Math.abs(P.wy - v.y) < v.hl + 9) { charging = true; break; }
      }
    }
    if (charging) {
      G.heat = Math.min(100, G.heat + HEAT_CHARGE * sm * dt * (G.av === 0 ? prv('fuel') : 1));      // Nova: +%40/55/70 yakıt (rütbeye göre)
      if (Math.random() < 0.6) part(P.x + rand(-9, 9), P.wy + rand(-8, 10), rand(-10, 10), rand(10, 50), rand(0.3, 0.7), rand(1.5, 3), '#ffd9a0', true);
    }
    if (charging && !G.charging) { A.play('vent'); tutHint('vent'); }
    G.charging = charging;
    A.setCharging(charging);
    if (G.continueGear?.fuel && G.heat <= 20) {
      G.continueGear.fuel = false;
      G.heat = Math.min(100, Math.max(0, G.heat) + 35);
      pop(P.x, P.wy + 38, 'YEDEK YAKIT +35', '#ffba68');
      A.play('vent');
    }
    A.setLowHeat(G.heat < 25);
    if (G.heat <= 0) { G.heat = 0; die('freeze'); return; }

    // altınlar
    if (G.magOn > 0) G.magOn = Math.max(0, G.magOn - dt);
    for (let i = coinsL.length - 1; i >= 0; i--) {
      const c = coinsL[i];
      if (c.pullT !== undefined && !c.pull && (c.pullT -= dt) <= 0) c.pull = true;
      if (magLevel() > 0 && !c.pull && Math.hypot(c.x - P.x, (c.wy - P.wy) * 0.8) < MAG_R[magLevel()]) c.pull = true;      // mıknatıs açıkken yaklaşan her şey çekilir
      if (c.pull) {
        const dx = P.x - c.x, dy = P.wy - c.wy, d = Math.hypot(dx, dy) || 1;
        c.pv = Math.min(900, (c.pv || 120) + 1400 * dt);
        const st = Math.min(d, c.pv * dt);
        c.x += dx / d * st; c.wy += dy / d * st + P.speed * dt;
      }
      const pr = c.pw ? 9 : 0;      // güçlendirmeler yarım gemi uzaklıktan da toplanır
      let got = Math.abs(P.x - c.x) < 12 + c.v + pr && Math.abs(P.wy - c.wy) < 14 + c.v + pr;
      if (!got && wingLevel()) {      // yardımcı dronlar da değdiklerini toplar
        const wo = 17 + 2 * wingLevel();
        got = Math.abs(P.wy - 3 - c.wy) < 12 + pr && wingSides().some(side => Math.abs(P.x + side * wo - c.x) < 11 + pr);
      }
      if (got) {
        coinsL.splice(i, 1);
        if (c.pw) { if (window.META) metaNote(META.on('power', { k: c.k })); tutHint('pw_' + c.k); if (c.k === 'tm') { G.slowT = 4; pop(P.x, P.wy + 34, 'ZAMAN YAVAŞLADI', '#9fd0ff'); A.play('freeze'); vib(30); continue; } if (c.k === 'gh') { G.ghostT = 6; pop(P.x, P.wy + 34, 'HAYALET', '#dde8ff'); A.play('powerUp'); continue; } if (c.k === 'x2') { G.x2T = 10; pop(P.x, P.wy + 34, 'ÇİFT PUAN', '#ffe14d'); A.play('buy'); continue; } if (c.k === 'fu') { G.heat = 100; pop(P.x, P.wy + 34, 'YAKIT DOLDU', '#ffba68'); A.play('vent'); continue; } if (c.k === 'mag') magnetUp(); else if (c.k === 'wd') windUp(); else if (c.k === 'sk') skateUp(); else if (c.k === 'sh') shieldUp(); else if (c.k === 'wing') wingUp(); else powerUp(); continue; }
        let gv = c.v * (evOn('aurora') ? 2 : 1); if (G.sled === 5) { G.goldAcc += gv * 0.2; const ex = Math.floor(G.goldAcc); G.goldAcc -= ex; gv += ex; }      // Altın İmparator: +%20
        if (gv) tutHint('coin');
        G.coins += gv; G.runCoins += gv; G.st.coins += gv; store('bg_coins', String(G.coins)); if (window.META) metaNote(META.on('coin', { v: gv }));
        addScore(10 * c.v);
        A.play(c.v > 1 ? 'bigCoin' : 'coin');
        if (c.v > 1) pop(c.x, c.wy + 12, '+' + c.v + ' ALTIN', '#ffd95a');
        for (let q = 0; q < 4 + c.v; q++) part(c.x, c.wy, rand(-50, 50), rand(-20, 70), rand(0.25, 0.5), rand(1.2, 2.4), '#ffe27a', true);
      } else if (sy(c.wy) > H + 40) coinsL.splice(i, 1);
    }

    // kıyıya ya da adaya çarpma
    const wasLand = G.onLand; G.onLand = false;
    if (solid(P.x - 5, P.wy - 7) || solid(P.x + 5, P.wy - 7) || solid(P.x - 5, P.wy + 6) || solid(P.x + 5, P.wy + 6) || solid(P.x, P.wy + 11)) {
      if (G.ghostT > 0) G.landT = 0;      // hayalet: kıyıdan geçer
      else {
        if (!G.skate) {
          if (G.av === 7 && !G.bounced) { G.bounced = true; P.x = clamp(P.x + (P.x < W / 2 ? 34 : -34), 6, W - 6); P.inv = Math.max(P.inv, 0.8); pop(P.x, P.wy + 34, 'GÖLGE SEKMESİ', '#c9b8ff'); A.play('shatter'); vib(40); }      // Gölge: her cana bir kez kıyıdan seker
          else { die('crash', true); return; }
        } else G.onLand = true;      // süzülme motoru: karada yavaşça kayarak geçer
        G.landT = (G.landT || 0) + dt;
        if (G.landT > 5) { G.skate = 0; G.landT = 0; G.onLand = false; die('freeze'); return; }
        if (Math.random() < 0.7) part(P.x + rand(-7, 7), P.wy - 10, rand(-40, 40), -rand(20, 60), rand(0.3, 0.6), rand(1.5, 3), '#ffffff', false);
      }
    }

    if (wasLand && !G.onLand) { G.skate = 0; G.landT = 0; pop(P.x, P.wy + 34, 'SÜZÜLME BİTTİ', '#e9f3ff'); }      // her paten bir kez geçirir
    // fener kapısı
    const gy = s.gateY;
    if (P.wy >= gy) {
      const bonus = (500 + Math.round(G.heat) * 5) * (G.x2T > 0 ? 2 : 1);
      addScore(bonus);
      pop(W / 2, gy + 46, 'FENER  +' + bonus, '#ffe9b8'); setTimeout(function () { tutHint('gate'); }, 400);
      G.heat = Math.min(100, G.heat + 25);
      G.checkpoint = gy + 24;
      {      // etap sonu puan kartı: yıldızlar
        const el = G.fly - G.st.t0, par = sec(G.sec).N * ROW / (SPEED_CRUISE * G.sm) * 1.15, acc = G.st.shots ? G.st.hits / G.st.shots : 0;
        let stars = G.st.deaths ? 2 : 3; if (el > par * 1.25 || (G.st.shots > 30 && acc < 0.3)) stars--; stars = Math.max(1, stars);
        if (window.META) { stars = META.rateStage({ k: G.sec, time: el, par: par, shots: G.st.shots, hits: G.st.hits, coins: G.st.coins, deaths: G.st.deaths }) || stars; META.setStageResult(G.sec, { stars: stars, time: el, score: G.score }); metaNote(META.on('stage', { ship: G.sled, k: G.sec, time: el, par: par, shots: G.st.shots, hits: G.st.hits, coins: G.st.coins, deaths: G.st.deaths, stars: stars })); if (!G.st.deaths) metaNote(META.on('perfectStage', { k: G.sec })); }
        G.card = { t: 0, stars: stars, time: el, k: G.sec, acc: acc, coins: G.st.coins };
        G.st = { t0: G.fly, shots: 0, hits: 0, coins: 0, deaths: 0 };
      }
      G.sec++; G.stats.gates++; G.flash = 0.35;
      if (G.av === 2 && pilotRank(2) >= 3 && G.shield < 1) { G.shield = 1; pop(W / 2, gy + 140, 'AYAZ KALKANI YENİLENDİ', '#8fd0ff'); A.play('powerUp'); }      // Ayaz rütbe 3: etap başına bir kez
      if (G.daily && ++G.dailyGates >= DAILY_LEN) { endDaily(true); return; }      // günün etabı: DAILY_LEN fener geçilince biter
      if (G.daily) { pop(W / 2, gy + 110, 'GÜNÜN ETABI ' + G.dailyGates + '/' + DAILY_LEN, '#ffd95a'); }
      if (G.sec > G.best && !G.cheated) { G.best = G.sec; store('bg_stage', String(G.best)); }
      if (!G.cheated) { G.last = G.sec; store('bg_last', String(G.last)); }      // menüdeki devam: son oyunda varılan etap
      if (G.sec >= MAXLV && !G.endless) {      // 100 etap bitti: oyun kazanıldı
        store('bg_won', '1');
        G.won = true; G.mode = 'gameover'; G.overT = 0;
        if (cloudOn() && !G.cheated) { CLOUD.submitScore({ score: G.score, stage: G.sec, ship: G.sled, pilot: G.av, won: true }); cloudPush(); }
        if (window.META) { metaNote(META.on('win', { score: G.score })); metaNote(META.on('run', { stage: G.sec, score: G.score, time: G.fly - G.runT0, ship: G.sled, pilot: G.av })); }
        if (G.score > G.hi && !G.cheated) { G.hi = G.score; G.newHi = true; store('bg_hi', String(G.hi)); }
        if (!G.cheated) { G.last = 0; store('bg_last', '0'); }
        A.stopMusic(); A.stopEngine(); A.play('lapDone'); mouse.down = false; unlockPointer();
        return;
      }
      if (G.sec % NSEC === 0) { G.powerBase = G.power; addScore(5000); pop(W / 2, gy + 80, '+5000', '#7dffb0'); A.play('lapDone'); }
      else A.play('gate');
      arm(G.sec + 1);
      setBanner(G.sec); cloudPush();
      if (!G.daily && !G.weekly && !G.endless && !G.cheated && G.sec % 10 === 5) {      // Altın Kasa: 5. etaptan sonra, ardından her 10 etapta bir
        startGoldVault();
        return;
      }
      G.continueGear = null;
      if (!G.daily && !G.weekly && !G.endless && !G.cheated && G.sec >= 10 && G.sec % 10 === 0) {      // Tünel Koşusu: 10. etaptan sonra her 10 etapta bir
        startTunnel();
        return;
      }
      for (let i = 0; i < 22; i++) {
        const sx = i % 2 ? W / 2 - GATE : W / 2 + GATE;
        part(sx, gy, rand(-40, 40), rand(-20, 90), rand(0.4, 1), rand(1.5, 3), i % 3 ? '#ffe9b8' : '#7dffb0', true);
      }
    }
  }

