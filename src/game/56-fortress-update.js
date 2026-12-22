  // ---- güncelleme
  function fortTurretTarget(x, y) {
    let target = null, nearest = Infinity;
    for (const block of F.blocks) {
      if (block.h <= 0 || block.y >= H * 0.75 || block.y >= y) continue;
      const distance = Math.hypot(block.x - x, block.y - y);
      if (distance < nearest) { target = block; nearest = distance; }
    }
    return target;
  }
  function fortTurretTick(t, level, dt, rush) {
    if (!level) return;
    t.cooldown = Math.max(0, t.cooldown - dt * (rush || 1) / FORT_PLAY_SPEED);
    t.recoil = Math.max(0, t.recoil - dt);
    const target = fortTurretTarget(t.x, FTURRET.Y);
    if (!target) return;
    const dx = target.x - t.x;
    const dy = target.y - FTURRET.Y;
    const lead = Math.hypot(dx, dy) * fSpeedAt(F.curWave) / FTURRET.SPEED;
    const angle = Math.atan2(dx, Math.max(20, -dy - lead));
    t.angle = approach(t.angle, angle, dt * 5);
    if (t.cooldown > 0 || Math.abs(t.angle - angle) > 0.06 || F.shots.length >= FT.MAX_SHOTS) return;
    const sx = Math.sin(t.angle), sy = -Math.cos(t.angle), length = 21 + level * 2;
    const x = t.x + sx * length, y = FTURRET.Y + sy * length;
    F.shots.push({ x, y, launchX: t.x, launchY: FTURRET.Y, vx: sx * FTURRET.SPEED, vy: sy * FTURRET.SPEED, turret: level, hits: new Set(), pierce: level >= 5 ? 2 : level >= 2 ? 1 : 0 });
    t.cooldown = fTurretInterval(level);
    t.recoil = FTURRET.RECOIL;
    A.play('fortCannon', { x });
    for (let i = 0; i < 7; i++) {
      fortPart(x, y, sx * 160 + rand(-55, 55), sy * 160 + rand(-55, 55), rand(0.12, 0.28), rand(1, 3), '#baeefb');
    }
  }
  function fortKnockback(block, dx, dy, strength) {
    if (block.h <= 0) return;
    const mass = fBW(block) * fBH(block) / (FT.LANE_WIDTH * 32);
    const length = Math.hypot(dx, dy) || 1;
    block.kickX = clamp((block.kickX || 0) + dx / length * strength / mass, -200, 200);
    block.kickY = clamp((block.kickY || 0) + dy / length * strength / mass, -155, 48);
  }
  function fortKickDust(x, y, dx, dy, strong) {
    const angle = Math.atan2(dy, dx);
    const count = G.set.lowq ? 9 : strong ? 31 : 19;
    for (let i = 0; i < count; i++) {
      const cloud = i < (G.set.lowq ? 3 : 7);
      const heading = angle + rand(-0.8, 0.8);
      const speed = rand(45, cloud ? 165 : 245);
      const life = cloud ? rand(0.55, 0.95) : rand(0.24, 0.61);
      F.parts.push({ k: cloud ? 'frostCloud' : 'powder', x: x + rand(-5, 5), y: y + rand(-4, 4),
        vx: Math.cos(heading) * speed, vy: Math.sin(heading) * speed,
        tl: life, max: life, life: 1, r: cloud ? rand(8, 17) : rand(0.55, 1.5),
        g: cloud ? 0 : 92, drag: cloud ? 2.9 : 3.7, rot: heading, vr: cloud ? rand(-0.7, 0.7) : 0 });
    }
    if (F.parts.length > FT.MAX_PARTS) F.parts.splice(0, F.parts.length - FT.MAX_PARTS);
  }
  function fortTurretDamage(block, level) {
    const elapsedWaves = block.wave - F.startWave;
    const latePenalty = clamp((elapsedWaves - 14) * 0.015, 0, 0.18);
    const deepPenalty = clamp((block.deep || 0) * 0.05, 0, 0.5);      // sonsuzda taret tek başına yetmez: yükseltme gerekir
    const fraction = Math.max(0.22, 0.84 + (level - 1) * 0.04 - latePenalty - deepPenalty);
    const baseHp = block.boss ? fHpAt(block.wave) : block.maxHp;
    return Math.max(1, baseHp * fraction);
  }

  function fortTurretImpact(block, shot) {
    const damage = fortTurretDamage(block, shot.turret);
    fortDamage(block, fortDirectDamage(block, damage, shot.x), false, false);
    if (shot.turret >= 4) {
      const contact = clamp((block.x - shot.x) / (fBW(block) / 2), -1, 1);
      const dx = shot.vx / FTURRET.SPEED + contact * 1.7, dy = shot.vy / FTURRET.SPEED;
      fortKnockback(block, dx, dy, shot.turret === 5 ? 168 : 136);
      fortKickDust(shot.x, shot.y, dx, dy, shot.turret === 5);
    } else fortIceDust(shot.x, shot.y, 24 + shot.turret * 6, false);
    if (shot.turret < 3) return;
    const radius = 86 + (shot.turret - 3) * 12;
    const splash = damage * (0.35 + (shot.turret - 3) * 0.1);
    for (const other of F.blocks) {
      if (other !== block && other.h > 0 && Math.hypot(other.x - block.x, other.y - block.y) < radius) {
        fortDamage(other, splash, false, true);
        if (shot.turret >= 4) fortKnockback(other, other.x - block.x, other.y - block.y, 66);
      }
    }
    if (F.parts.length < FT.MAX_PARTS) F.parts.push({ k: 'ring', x: block.x, y: block.y, vx: 0, vy: 0, tl: 0.42, max: 0.42, life: 1, r: radius, g: 0 });
  }

  function fortFire(x, y, dmg, drone) {
    const multi = drone ? 0 : fLv('multi'), pierce = F.mods.pierce > 0 ? 1 : 0;
    const bonusPerCard = Math.max(1, Math.round(fDmgAt(F.sv.levels.dmg) * (drone ? 0.125 : 0.25)));
    const damage = Math.max(1, Math.round(dmg)) + fLv('dd') * bonusPerCard;
    const add = (ox, vx) => { if (F.shots.length < FT.MAX_SHOTS) F.shots.push({ x: x + ox, y: y, vx: drone ? 0 : vx, vy: drone ? -FORT_DRONE_FLIGHT.speed : -FT.SHOT_V, dmg: damage, pierce: pierce, last: 0, drone: drone, homing: drone }); };
    if (multi === 1) { add(-7, 0); add(7, 0); }      // paralel namlular: yelpaze yok
    else if (multi >= 2) { add(-12, 0); add(0, 0); add(12, 0); }
    else add(0, 0);
  }
  const FORT_DRONE_OFFSETS = [[-23, 4], [23, 4]];
  function fDronePos(i) {
    const [dx, dy] = FORT_DRONE_OFFSETS[i];
    return [clamp(F.x + dx, 10, W - 10), FT.SHIP_Y + dy + Math.sin(G.t * 4 + i * 2) * 1.5];
  }
  function fortCollectsDrop(drop) {
    const reach = fStyle() === 0 ? 2.2 : 1;      // Nova: kartları uzaktan toplar
    if (Math.abs(drop.x - F.x) < 30 * reach && Math.abs(drop.y - FT.SHIP_Y) < 28 * reach) return true;
    for (let i = 0; i < fDrones(); i++) {
      const [x, y] = fDronePos(i);
      if (Math.hypot(drop.x - x, drop.y - y) < 17) return true;
    }
    return false;
  }
  function fortToggleAuto() {
    F.auto = !F.auto;
    F.autoX = F.x; F.autoCd = 0; F.tx = null; F.drag = null;
    store('bg_fort_auto', F.auto ? '1' : '0');
    A.play('click');
  }
  function fortAutoMove(dt) {
    F.autoCd -= dt;
    if (F.autoCd <= 0) {
      F.autoCd = 0.14;
      let best = -Infinity, cardScore = -Infinity, cardX = null, threatScore = -Infinity, threatX = null;
      const cardPriorityY = FT.LINE_Y - 3 * FT.ROW_GAP;
      F.autoX = F.x;
      let danger = null, dangerY = FT.LINE_Y - 2.5 * FT.ROW_GAP;      // üsse en yakın buz: her şeyden önce o kırılır
      for (const b of F.blocks) {
        if (b.h <= 0 || b.y - fBH(b) / 2 > FT.SHIP_Y - 18) continue;
        const x = b.boss ? clamp(F.x, b.x - 115, b.x + 115) : b.x + (b.weakOffset || 0);
        const bottom = b.y + fBH(b) / 2;
        if (bottom > dangerY || (danger && bottom === dangerY && Math.abs(x - F.x) < Math.abs(danger - F.x))) { dangerY = bottom; danger = x; }
        const score = b.y * 2.5 - Math.abs(x - F.x) * 0.5 + (b.boss ? 60 : 0);      // alt sıra yandaki üst sıradan hep önce gelir
        if (score > best) { best = score; F.autoX = x; }
        if (b.y >= H / 2 && score > threatScore) { threatScore = score; threatX = x; }
        const usableCard = b.y >= cardPriorityY && b.mod && fortCardAvailable(b.mod);
        if (usableCard && score > cardScore) { cardScore = score; cardX = x; }
      }
      let collecting = false;
      let turretDrop = null, turretDistance = Infinity;
      for (const d of F.drops) {
        const turret = d.k === 'turret';
        if (!fortCardAvailable(d.k)) continue;
        if (d.y > FT.SHIP_Y + 20) continue;      // düşen kart nerede olursa olsun: yetişilebiliyorsa altına geç
        const distance = Math.abs(d.x - F.x);
        if (distance / 360 > (FT.SHIP_Y + 22 - d.y) / 130) continue;
        if (turret && distance < turretDistance) { turretDrop = d; turretDistance = distance; }
        const score = FT.SHIP_Y + 30 - distance * 0.4 + (FGOLD[d.k] ? 45 : 0);
        if (!collecting || score > best) { best = score; F.autoX = d.x; collecting = true; }
      }
      let icicle = null;      // havadaki sarkıt: üsse en yakın olan, karttan sonra ilk hedef
      for (const ic of F.icicles) if (ic.warn <= 0 && ic.h > 0 && ic.y < FT.SHIP_Y - 24 && (!icicle || ic.y > icicle.y)) icicle = ic;
      if (turretDrop) F.autoX = turretDrop.x;      // düşen kart her şeyden önce
      else if (icicle && !collecting) F.autoX = icicle.x;
      else if (collecting) { /* F.autoX zaten kartın altı */ }
      else if (danger !== null) F.autoX = danger;
      else if (cardX !== null) F.autoX = cardX;
      else if (!collecting) F.autoX = threatX ?? F.autoX;
    }
    F.x = approach(F.x, F.autoX, 360 * dt);
  }
  function fortGuideDroneMissile(shot, blockSpeed, dt) {
    const launch = shot.target === undefined;
    if (!shot.target || shot.target.h <= 0) {
      shot.target = null;
      let best = Infinity;
      for (const block of F.blocks) {
        if (block.h <= 0 || (launch && block.y >= shot.y)) continue;
        const distance = Math.hypot(block.x - shot.x, block.y - shot.y);
        if (distance < best) { best = distance; shot.target = block; }
      }
      shot.turning = !launch;
      shot.arc = 0;
    }
    if (!shot.target || (!launch && !shot.turning)) return;
    const target = shot.target;
    const speed = FORT_DRONE_FLIGHT.speed;
    const dx = target.x - shot.x, dy = target.y - shot.y;
    let time = Math.hypot(dx, dy) / speed, aimX = dx, aimY = dy;
    for (let i = 0; i < 5; i++) {
      const drift = (1 - Math.exp(-4.4 * time)) / 4.4;
      aimX = clamp(target.x + (target.kickX || 0) * drift, fBW(target) / 2, W - fBW(target) / 2) - shot.x;
      aimY = dy + blockSpeed * time + (target.kickY || 0) * drift;
      time = Math.hypot(aimX, aimY) / speed;
    }
    const aim = Math.atan2(aimY, aimX);
    const heading = Math.atan2(shot.vy, shot.vx);
    const difference = aim - heading;
    const turn = Math.atan2(Math.sin(difference), Math.cos(difference));
    const step = FORT_DRONE_FLIGHT.turnRate * dt;
    let angle = aim;
    if (launch || Math.abs(turn) <= step) {
      shot.turning = false;
    } else {
      shot.arc = shot.arc || Math.sign(turn);
      angle = heading + shot.arc * step;
    }
    shot.vx = Math.cos(angle) * speed;
    shot.vy = Math.sin(angle) * speed;
  }

  function fortMoveIce(block, speed, dt) {
    block.y += speed * dt;      // bekçi blok da düz iner: yalpalama ve hız dalgalanması kaldırıldı
    if (!block.kickX && !block.kickY) return;
    const edge = FORT_BANK + fBW(block) / 2;
    const nextX = block.x + block.kickX * dt;
    const wall = clamp(nextX, edge, W - edge);
    if (nextX !== wall) {
      block.x = clamp(wall + (wall - nextX) * FORT_WALL_RESTITUTION, edge, W - edge);
      block.kickX *= -FORT_WALL_RESTITUTION;
      if (Math.abs(block.kickX) > 28) {
        const contact = wall === edge ? FORT_BANK : W - FORT_BANK;
        fortKickDust(contact, block.y, Math.sign(block.kickX), -0.35, false);
      }
    } else block.x = nextX;
    block.y += block.kickY * dt;
    const damping = Math.exp(-4.4 * dt);
    block.kickX *= damping;
    block.kickY *= damping;
    if (Math.abs(block.kickX) + Math.abs(block.kickY) < 0.5) block.kickX = block.kickY = 0;
  }

  function fortShellContact(block, x0, y0, x1, y1, radius) {
    let enter = 0, exit = 1;
    const hull = radius + (block.boss && radius > 0 ? 3 : 0);
    const axes = [
      [x0 - (block.prevX ?? block.x), x1 - block.x, fBW(block) / 2 + (hull || 3)],
      [y0 - (block.prevY ?? block.y), y1 - block.y, fBH(block) / 2 + (hull || 4)]
    ];
    for (const [start, end, half] of axes) {
      const delta = end - start;
      if (!delta) {
        if (Math.abs(start) > half) return Infinity;
        continue;
      }
      const a = (-half - start) / delta, b = (half - start) / delta;
      enter = Math.max(enter, Math.min(a, b));
      exit = Math.min(exit, Math.max(a, b));
      if (enter > exit) return Infinity;
    }
    return enter;
  }

  function fortShellCollisions(shot, x0, y0) {
    const { x, y } = shot;
    const radius = shot.turret ? fortShellRadius(shot.turret) : 0;
    while (true) {
      let first = null, time = Infinity;
      for (const block of F.blocks) {
        if (block.h <= 0 || shot.hits.has(block.id)) continue;
        const contact = fortShellContact(block, x0, y0, x, y, radius);
        if (contact < time) { first = block; time = contact; }
      }
      if (!first) break;
      shot.x = x0 + (x - x0) * time;
      shot.y = y0 + (y - y0) * time;
      shot.hits.add(first.id);
      if (shot.assistLance) {
        fortAssistHit(first, 0.78, 0.21);
      } else if (shot.gold) {
        if (first.boss) {
          fortDamage(first, first.maxHp * 0.18, false, false);
          return true;
        }
        fortDamage(first, first.h, true, false, shot.x);
      } else {
        fortTurretImpact(first, shot);
        if (first.boss && first.h > 0) return true;
      }
      if (shot.pierce === 0) return true;
      shot.pierce--;
    }
    shot.x = x; shot.y = y;
    return false;
  }

  function fortPlay(dt) {
    if (F.supply) {      // ikmal seçimi: oyun bekler; süre dolarsa can azsa onarım, değilse hızlı atış (kristal kendiliğinden seçilmez)
      F.supply.t += dt;
      if (F.supply.t >= FORT_SUPPLY.WAIT) fortSupplyPick(F.hp < F.hpMax * 0.6 ? 0 : 1);
      return;
    }
    fortBreathTick(dt);
    const realDt = dt;
    dt *= FORT_PLAY_SPEED;
    const rush = F.rush ? FORT_SUPPLY.RUSH : 1;
    const L = F.sv.levels;
    // hareket: klavye / kol hız verir, fare hedef verir, dokunmatik sürükleme doğrudan taşır
    let dir = (keys.left ? -1 : 0) + (keys.right ? 1 : 0) + (pad.ax || 0);
    if (dir) { F.tx = null; F.x += clamp(dir, -1, 1) * 330 * dt; }
    else if (F.auto) fortAutoMove(dt);
    else if (F.tx != null) F.x = approach(F.x, F.tx, 900 * dt);
    F.x = clamp(F.x, 36, W - 36);
    // ateş
    const dmg = fDmgAt(L.dmg);
    F.fireCd -= dt * rush;
    if (F.fireCd <= 0) { F.fireCd += 1 / fRateAt(L.rate); if (F.fireCd < 0) F.fireCd = 0; fortFire(F.x, FT.SHIP_Y - 18, dmg, false); }
    const drones = fDrones();
    if (drones) {
      F.droneCd = Math.max(0, F.droneCd - dt * (fStyle() === 8 ? 1.25 : 1) / FORT_PLAY_SPEED);
      if (F.droneCd <= 0 && F.shots.length <= FT.MAX_SHOTS - drones) {
        const level = fDroneLevel();
        F.droneCd = fDroneInterval(level);
        for (let i = 0; i < drones; i++) {
          const [x, y] = fDronePos(i);
          fortFire(x, y - 8, dmg * fDroneDamage(level), true);
        }
      }
    }
    // modüller
    // bloklar iner (dondurma: durur)
    const v = F.mods.freeze > 0 || F.breathT > 0 ? 0 : fSpeedAt(F.curWave);
    for (let i = 0; i < F.blocks.length; i++) {
      const b = F.blocks[i];
      if (b.flash > 0) b.flash -= dt * 8;
      b.prevX = b.x; b.prevY = b.y;
      fortMoveIce(b, v, dt);
      if (b.goldWeak > 0) b.goldWeak = Math.max(0, b.goldWeak - dt / FORT_PLAY_SPEED);
      if (b.h > 0 && b.y + fBH(b) / 2 >= FT.LINE_Y) { fortLoseLife(b); if (G.mode !== 'fort') break; }
    }
    if (G.mode !== 'fort') return;
    fortIcicleTick(realDt);
    if (G.mode !== 'fort') return;
    F.lastRowY += v * dt;
    if (fLv('turret')) {
      for (let i = 0; i < F.turrets.length; i++) fortTurretTick(F.turrets[i], fTurretLevel(i), dt, rush * (fStyle() === 6 ? 1.25 : 1));
    }
    // atışlar
    for (let i = F.shots.length - 1; i >= 0; i--) {
      const s = F.shots[i];
      if (s.homing) {
        s.flight = (s.flight || 0) + dt;
        fortGuideDroneMissile(s, v, dt);
        s.exhaust = (s.exhaust || 0) - dt;
        if (s.exhaust <= 0) {
          s.exhaust = 0.16;
          if (F.parts.length < FT.MAX_PARTS) {
            const speed = Math.hypot(s.vx, s.vy) || 1;
            const ux = s.vx / speed, uy = s.vy / speed;
            F.parts.push({ k: 'dust', x: s.x - ux * 7, y: s.y - uy * 7, vx: -ux * 21, vy: -uy * 21,
              tl: 0.15, max: 0.15, life: 1, r: 1.8, rot: 0, g: 0 });
          }
        }
      }
      const x0 = s.launchX ?? s.x, y0 = s.launchY ?? s.y;
      s.launchX = s.launchY = undefined;
      s.x += s.vx * dt; s.y += s.vy * dt;
      let gone = s.homing
        ? s.flight > FORT_DRONE_FLIGHT.lifetime || s.y < -140 || s.y > H + 140 || s.x < -140 || s.x > W + 140
        : s.y < -90 || s.x < 0 || s.x > W;
      if (!gone && F.icicles.length && fortIcicleShot(s)) gone = true;
      if (s.turret || s.gold || s.assistLance) gone = fortShellCollisions(s, x0, y0) || gone;
      else if (!gone) {
        for (let j = 0; j < F.blocks.length; j++) {
          const b = F.blocks[j];
          if (b.h <= 0 || b.id === s.last) continue;
          if (Math.abs(s.x - b.x) <= fBW(b) / 2 && Math.abs(s.y - b.y) < fBH(b) / 2 + 4) {
            fortHit(b, s.dmg, s.x, !s.homing);
            if (s.pierce > 0) { s.pierce--; s.last = b.id; } else { gone = true; }
            if (G.mode !== 'fort') return;
            break;
          }
        }
      }
      if (gone) { F.shots[i] = F.shots[F.shots.length - 1]; F.shots.pop(); }
    }
    // kırılan blokları at
    for (let i = F.blocks.length - 1; i >= 0; i--) if (F.blocks[i].h <= 0) { F.blocks[i] = F.blocks[F.blocks.length - 1]; F.blocks.pop(); }
    let cleared = F.wave - 1;
    let rowsCleared = F.rowsSpawned;
    for (const block of F.blocks) {
      cleared = Math.min(cleared, block.wave - 1);
      rowsCleared = Math.min(rowsCleared, block.row - F.missionBaseRow - 1);
    }
    F.rowsCleared = rowsCleared;
    F.sv.cleared = Math.max(F.sv.cleared, cleared);
    // yeni sıra: önceki sıra yeterince indiyse (ya da ekran boşsa) ve ekranda en çok 16 blok kalacaksa
    if (F.rowsSpawned < F.nextMissionRow && (F.lastRowY >= FT.TOP_Y + F.gap || F.blocks.length === 0) && F.blocks.length <= FT.MAX_BLOCKS - FT.LANES.length) {
      fortRow(F.blocks.length === 0 ? FT.TOP_Y + FT.ROW_GAP / 2 : FT.TOP_Y);
    }
    // modül düşüşleri: önce süzülür, sonra gemiye uçar
    for (let i = F.drops.length - 1; i >= 0; i--) {
      const d = F.drops[i];
      if (!fortCardAvailable(d.k)) { F.drops.splice(i, 1); continue; }
      d.t += dt;
      d.y += (d.t < 0.25 ? d.vy : 130) * dt; d.x += Math.sin(d.t * 3 + d.k.length) * 12 * dt;      // aşağı süzülür; yakalamak için altına gir
      if (fortCollectsDrop(d)) { fortActivate(d.k); F.drops.splice(i, 1); }
      else if (d.y > 680) F.drops.splice(i, 1);      // kaçırıldı
    }
    if (F.endless) {      // sonsuz mod ödülü: her 10 ek sırada büyüyen kristal bonusu
      const earned = Math.floor((F.rowsCleared - F.endlessFrom) / 10);
      while (F.bonusN < earned) {
        F.bonusN++;
        const bonus = Math.ceil(fCryAt(F.curWave) * 15 * (1 + 0.25 * (F.bonusN - 1)));
        F.sv.crystals += bonus; F.runCry += bonus; F.cryPulse = 0.6;
        F.banner = 'SONSUZ BONUSU · +' + ffmt(bonus) + ' KRİSTAL'; F.bannerT = 0; A.play('buy');
      }
    }
    if (F.rowsCleared >= F.nextMissionRow && F.drops.length === 0) {
      fortEnd(true);
      return;
    }
    if (F.rowsCleared >= F.nextSupply && F.blocks.length) {      // ikmal aralığı dolduğunda (görev sonu hariç)
      F.nextSupply += fSupplyEvery(); F.rush = false;
      F.supply = { t: 0, full: F.hp >= F.hpMax, cry: Math.ceil(fCryAt(F.curWave) * FORT_SUPPLY.CRY) }; F.drag = null; F.tx = null; A.play('lapDone');
    }
    fortDailyTick(); F.stylePulse = Math.max(0, (F.stylePulse || 0) - dt * 1.5);
    F.saveT += dt; if (F.saveT > 5) { F.saveT = 0; saveFort(); }
  }
  const FORT_ASSIST_LINES = [
    'DAYAN, YETİŞTİM!', 'ARKANI KOLLUYORUM!', 'BUZLARI BANA BIRAK!', 'YOLU AÇIYORUM!',
    'ÜSSÜ BIRAKMAYIZ!', 'TAM ZAMANINDA!', 'KANADINDAYIM!', 'SIRA BENDE!',
    'HATTI TUT!', 'TAKVİYE BURADA!', 'SEN ÜSSE BAK!', 'BERABER KIRARIZ!',
    'BİR GEÇİŞ YAPACAĞIM!', 'BU DALGA BENDEN!', 'GÖZÜM HEDEFTE!', 'BANA BİR KORİDOR AÇ!',
    'HATTA GİRİYORUM!', 'BURAYI TUTARIZ!'
  ];
  let lastFortAssistLine = -1;

  function fortCallAssist(id) {
    const pilot = window.COS && COS.AVATARS.find(item => item.id === id);
    if (!pilot) return;
    const choices = FORT_ASSIST_LINES.length - (lastFortAssistLine >= 0 ? 1 : 0);
    let lineIndex = Math.floor(Math.random() * choices);
    if (lastFortAssistLine >= 0 && lineIndex >= lastFortAssistLine) lineIndex++;
    lastFortAssistLine = lineIndex;
    F.assist = { pilot, line: FORT_ASSIST_LINES[lineIndex], side: Math.random() < 0.5 ? 1 : -1, time: 0, next: 0, hits: new Set() };
    A.play('blastReady');
  }

  function fortAssistHit(block, normal, boss) {
    fortDamage(block, block.maxHp * (block.boss ? boss : normal), false, true);
    fortIceDust(block.x, block.y, 30, false);
  }

  function fortAssistLightning(point) {
    const paths = [];
    const links = [point];
    for (let i = 0; i < 4; i++) {
      const anchor = { x: FORT_BANK + (W - FORT_BANK * 2) * (i + 0.5) / 4, y: FORT_ASSIST_ZONE * (i % 2 ? 0.23 : 0.62) };
      paths.push([point, anchor]);
      links.push(anchor);
    }
    const targets = F.blocks.filter(block => block.h > 0 && block.y >= 0 && block.y <= FORT_ASSIST_ZONE)
      .sort((a, b) => Math.hypot(a.x - point.x, a.y - point.y) - Math.hypot(b.x - point.x, b.y - point.y));
    for (const [i, block] of targets.entries()) {
      const end = { x: block.x, y: block.y };
      let closest = point, distance = Infinity;
      for (const link of links) {
        const gap = Math.hypot(link.x - end.x, link.y - end.y);
        if (gap < distance) { closest = link; distance = gap; }
      }
      paths.push([closest, end]); links.push(end);
      fortAssistHit(block, Math.max(0.43, 0.85 - i * 0.042), 0.23);
    }
    F.parts.push({ k: 'assistBolt', paths, x: 0, y: 0, vx: 0, vy: 0, g: 0, tl: 0.64, max: 0.64, life: 1 });
  }

  function fortUpdateAssistMines(dt) {
    const gapTo = (block, mine) => Math.hypot(Math.max(0, Math.abs(block.x - mine.x) - fBW(block) / 2), Math.max(0, Math.abs(block.y - mine.y) - fBH(block) / 2));
    for (let i = F.assistMines.length - 1; i >= 0; i--) {
      const mine = F.assistMines[i];
      mine.life -= dt;
      if ((mine.arm -= dt) > 0) continue;      // bırakıldıktan kısa süre sonra kurulur
      const trigger = F.blocks.some(block => block.h > 0 && gapTo(block, mine) <= 11);      // buz mayına değince patlar
      if (trigger) {
        A.play('fortIceHeavy', { x: mine.x });
        for (const b of F.blocks) {
          if (b.h <= 0 || gapTo(b, mine) > FORT_ASSIST_MINE_RADIUS) continue;
          const again = mine.hits.has(b.id);      // aynı buzu ikinci mayın daha az hırpalar
          mine.hits.add(b.id);
          fortAssistHit(b, again ? 0.3 : 0.9, again ? 0.07 : 0.22);
        }
        F.parts.push({ k: 'assistBlast', x: mine.x, y: mine.y, r: FORT_ASSIST_MINE_RADIUS, seed: mine.x * 7 + mine.y, vx: 0, vy: 0, g: 0, tl: 0.6, max: 0.6, life: 1 });
        F.shake = Math.max(F.shake, 5);
      }
      if (trigger || mine.life <= 0) F.assistMines.splice(i, 1);
    }
  }

  function fortAssistPoint(assist, progress) {
    return { x: W / 2 + assist.side * (W + 100) * (progress - 0.5), y: 445 - progress * 302 };
  }

  function fortUpdateAssist(dt) {
    const assist = F.assist;
    if (!assist) return false;
    assist.time += dt;
    if (assist.time < FORT_ASSIST_PANEL_TIME) return true;
    const progress = (assist.time - FORT_ASSIST_PANEL_TIME) / FORT_ASSIST_PASS_TIME;
    if (progress >= 1) {
      F.assist = null;
      if (F.assistQueue.length) fortCallAssist(F.assistQueue.shift());
      return !!F.assist;
    }
    const id = assist.pilot.id;
    const columns = id === 2 ? 1 : id === 7 ? 4 : 9;
    while (assist.next < columns && progress >= (columns === 1 ? 0.49 : 0.2 + 0.59 * assist.next / (columns - 1))) {
      const col = assist.next++;
      if (!col) A.play('blast');
      const order = assist.side > 0 ? col : columns - 1 - col;
      const x = FORT_BANK + (W - FORT_BANK * 2) * (order + 0.5) / columns;
      if (id === 7) {
        for (let row = 0; row < 4; row++) {      // dağınık serpiştir: rastgele yer, birbirine çok yakın düşmesin
          let mx = x, my = FORT_ASSIST_ZONE * (row + 0.5) / 4;
          for (let attempt = 0; attempt < 14; attempt++) {
            const cx = rand(FORT_BANK + 16, W - FORT_BANK - 16), cy = rand(46, FORT_ASSIST_ZONE - 12);
            mx = cx; my = cy;
            if (!F.assistMines.some(other => Math.hypot(other.x - cx, other.y - cy) < 52)) break;
          }
          F.assistMines.push({ x: mx, y: my, life: 9, arm: 0.35, hits: assist.hits });
        }
      } else if (id === 2) fortAssistLightning(fortAssistPoint(assist, 0.49));
      else if (F.shots.length < FT.MAX_SHOTS) {
        F.shots.push({ x, y: FORT_ASSIST_ZONE, vx: (order - 4) * 6, vy: -690, assistLance: true, hits: assist.hits, pierce: 4 });
      }
    }
    return false;
  }

  function fortUpdate(dt) {
    if (G.mode === 'fortPause') return;
    F.bg += dt;
    F.breathFlash = Math.max(0, F.breathFlash - dt); F.breathDeny = Math.max(0, F.breathDeny - dt);
    if (F.breathTipT != null && F.tipT == null && G.mode === 'fort') { F.breathTipT += dt; if (F.breathTipT > 5) { F.breathTipT = null; store('bg_fort_tip_breath', '1'); } }
    F.flash = Math.max(0, F.flash - dt); F.shake = Math.max(0, F.shake - dt * 22); F.deny = Math.max(0, F.deny - dt); F.cryPulse = Math.max(0, F.cryPulse - dt); F.hpHit = Math.max(0, F.hpHit - dt);
    F.bannerT += dt;
    if (F.tipT != null && G.mode === 'fort') { F.tipT += dt; if (F.tipT > FORT_TIPS.length * 5) { F.tipT = null; store('bg_fort_tips', '1'); } }
    if (G.mode === 'fortIntro') fortIntroTick(dt);
    if (G.mode === 'fort' && !fortUpdateAssist(dt)) {
      fortUpdateAssistMines(dt);
      fortPlay(dt);
    }
    else if (G.mode === 'fortOver') F.overT += dt;
    else if (G.mode === 'fortMenu' || G.mode === 'fortShop') { F.x += (W / 2 + Math.sin(G.t * 0.8) * 60 - F.x) * Math.min(1, dt * 2); }
    for (let i = F.snow.length - 1; i >= 0; i--) {
      const flake = F.snow[i];
      if (flake.landed) {
        flake.landed += dt;
        if (flake.landed >= flake.melt) { F.snow[i] = F.snow[F.snow.length - 1]; F.snow.pop(); }
      } else {
        flake.phase += dt * 4;
        flake.x = clamp(flake.x + Math.sin(flake.phase) * dt * 19, 30, W - 30);
        flake.vy += dt * 310;
        flake.y = Math.min(flake.roof, flake.y + flake.vy * dt);
        if (flake.y >= flake.roof) flake.landed = dt;
      }
    }
    for (let i = F.parts.length - 1; i >= 0; i--) {
      const p = F.parts[i]; p.tl -= dt;
      if (p.tl <= 0) { F.parts[i] = F.parts[F.parts.length - 1]; F.parts.pop(); continue; }
      if (p.drag) { const damping = Math.exp(-p.drag * dt); p.vx *= damping; p.vy *= damping; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.g == null ? 300 : p.g) * dt; if (p.vr) p.rot += p.vr * dt; p.life = p.tl / p.max;
    }
    for (let i = F.nums.length - 1; i >= 0; i--) { const n = F.nums[i]; if ((n.t += dt) > (n.mod ? 1.3 : 0.75)) { F.nums[i] = F.nums[F.nums.length - 1]; F.nums.pop(); } }
    for (let i = F.flyers.length - 1; i >= 0; i--) {
      const c = F.flyers[i]; c.t += dt; if (c.t < 0) continue;
      if (!c.sx) { c.sx = c.x; c.sy = c.y; }
      const k = Math.min(1, c.t / 0.55), e = k * k;
      c.x = c.sx + (30 - c.sx) * e; c.y = c.sy + (56 - c.sy) * e - Math.sin(k * Math.PI) * 30;
      if (k >= 1) { F.flyers[i] = F.flyers[F.flyers.length - 1]; F.flyers.pop(); F.cryPulse = 0.18; }
    }
  }

  // ---- girdi
  const FB = {
    goldStock: { x: 213, y: 65, w: 127, h: 37 },
    introGo: { x: 150, y: 577, w: 174, h: 42 }, introBack: { x: 36, y: 577, w: 100, h: 42 },
    mute: { x: 10, y: 10, w: 38, h: 38 },
    pause: { x: W - 48, y: 10, w: 38, h: 38 },
    auto: { x: W - 92, y: 10, w: 38, h: 38 },
    breath: { x: 6, y: 594, w: 40, h: 40 },
    mStart: { x: 24, y: 430, w: 312, h: 50 }, mShop: { x: 24, y: 490, w: 312, h: 42 }, mBack: { x: 110, y: 548, w: 140, h: 36 },
    pGo: { x: 40, y: 246, w: 280, h: 46 }, pEnd: { x: 40, y: 302, w: 280, h: 40 },
    oAgain: { x: 40, y: 404, w: 280, h: 46 }, oShop: { x: 40, y: 460, w: 280, h: 38 }, oMenu: { x: 40, y: 508, w: 280, h: 38 },
    sBack: { x: 110, y: 550, w: 140, h: 52 },
    supA: { x: 14, y: 232, w: 104, h: 200 }, supB: { x: 128, y: 232, w: 104, h: 200 }, supC: { x: 242, y: 232, w: 104, h: 200 }
  };
  const fShopRow = (i) => ({ x: 20, y: 104 + i * 73, w: 320, h: 68 });
  const fPayButton = (r, withGold) => ({ x: r.x + r.w - 102, y: r.y + (withGold ? 36 : 5), w: 92, h: 27 });
  function fortShopBack() { G.mode = F.shopFrom === 'fortOver' ? 'fortOver' : 'fortMenu'; A.play('click'); }
  function fortKey(e) {
    if (G.mode === 'fort' && (e.code === 'Space' || e.code === 'KeyE')) { if (!e.repeat) fortBreath(); e.preventDefault(); return; }
    if (G.mode !== 'fort' || (e.code !== 'ArrowLeft' && e.code !== 'ArrowRight')) return;
    keys[e.code === 'ArrowLeft' ? 'left' : 'right'] = true;
    e.preventDefault();
  }
  function fortIntroDone() {
    store('bg_fort_intro', '1');
    G.mode = 'fortMenu';
    A.play('click');
  }
  function fortPointer(p, e, isMouse) {
    const md = G.mode;
    if (md === 'fortIntro') { fortIntroTap(p); return; }
    if (md === 'fortMenu') { if (inBtn(p, FB.mStart)) fortStart(); else if (inBtn(p, FB.mShop)) fortOpenShop('fortMenu'); else if (inBtn(p, FB.mBack)) fortToTitle(); else if (inBtn(p, BTN.mute)) toggleMute(); return; }
    if (md === 'fortShop') { for (let i = 0; i < FUP.length; i++) {
      const row = fShopRow(i);
      if (inBtn(p, fPayButton(row, false))) { fortBuy(i); return; }
      if (inBtn(p, fPayButton(row, true))) { fortBuy(i, true); return; }
    } if (inBtn(p, FB.sBack)) fortShopBack(); return; }
    if (md === 'fortPause') { if (inBtn(p, FB.pGo)) fortPauseToggle(); else if (inBtn(p, FB.pEnd)) fortEnd(); else if (inBtn(p, FB.mute)) toggleMute(); return; }
    if (md === 'fortOver') { if (F.overT <= 0.8) return; if (inBtn(p, FB.oAgain)) { if (F.missionWon) fortContinue(); else fortStart(); } else if (inBtn(p, FB.oShop)) fortOpenShop('fortOver'); else if (inBtn(p, FB.oMenu)) fortToTitle(); return; }
    if (md === 'fort') {
      if (F.supply) { if (F.supply.t > 0.5) { if (inBtn(p, FB.supA)) fortSupplyPick(0); else if (inBtn(p, FB.supB)) fortSupplyPick(1); else if (inBtn(p, FB.supC)) fortSupplyPick(2); } return; }
      if (inBtn(p, FB.pause)) { fortPauseToggle(); return; }
      if (inBtn(p, FB.auto)) { fortToggleAuto(); return; }
      if (inBtn(p, FB.breath)) { fortBreath(); return; }
      if (fLv('goldBoss') && inBtn(p, FB.goldStock)) {
        fortFireGold();
        return;
      }
      if (F.auto) return;
      if (isMouse) { F.tx = p.x; return; }
      if (!F.drag) F.drag = { id: e.pointerId, lx: p.x };
    }
  }
  function fortMove(p, e) {
    if (G.mode !== 'fort' || F.auto) return;
    if (e.pointerType === 'mouse') { F.tx = p.x; return; }
    if (F.drag && e.pointerId === F.drag.id) { F.tx = null; F.x = clamp(F.x + (p.x - F.drag.lx) * 1.2, 36, W - 36); F.drag.lx = p.x; }
  }
  function fortUp(e) { if (F.drag && e.pointerId === F.drag.id) F.drag = null; }
  function fortPad(hit) {
    const md = G.mode;
    if (md === 'fortIntro') { if (hit[0]) fortIntroTap({ x: 0, y: 0 }); else if (hit[9] || hit[1]) fortIntroDone(); return; }
    if (md === 'fortMenu') { if (hit[0] || hit[9]) fortStart(); else if (hit[2]) fortOpenShop('fortMenu'); else if (hit[1]) fortToTitle(); }
    else if (md === 'fortShop') { if (hit[1]) fortShopBack(); else if (hit[2]) fortBuyCrystals(); }
    else if (md === 'fort') { if (F.supply) { if (F.supply.t > 0.5) { if (hit[0]) fortSupplyPick(0); else if (hit[2]) fortSupplyPick(1); else if (hit[3]) fortSupplyPick(2); } } else if (hit[9]) fortPauseToggle(); else if (hit[2]) fortBreath(); }
    else if (md === 'fortPause') { if (hit[0] || hit[9]) fortPauseToggle(); else if (hit[1]) fortEnd(); }
    else if (md === 'fortOver' && F.overT > 0.8) { if (hit[0] || hit[9]) { if (F.missionWon) fortContinue(); else fortStart(); } else if (hit[1]) fortToTitle(); }
  }

