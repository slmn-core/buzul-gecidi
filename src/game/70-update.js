  function updateEnts(dt) {
    const playing = G.mode === 'playing';
    for (let i = ents.length - 1; i >= 0; i--) {
      const e = ents[i], y = sy(e.wy);
      if (e.dead || y > H + 90) { ents.splice(i, 1); continue; }
      if (y < (e.type === 'whirl' ? -155 : -40)) continue;
      e.flash = Math.max(0, e.flash - dt);
      if (e.type === 'beam' || e.type === 'whirl') { hazard(e, dt, playing); continue; }
      if (e.type === 'boss' && (!bossUpdate(e, dt, playing) || G.fly - e.onT < 0.65)) continue;

      if (e.type === 'boat') {
        const toBank = e.vx > 0 ? e.maxX - e.x : e.x - e.minX;
        const turn = clamp(1 - toBank / (Math.abs(e.vx) * 0.55 || 1), 0, 1);
        e.scan = Math.sign(e.vx) * Math.cos(Math.min(1, turn * 1.5) * Math.PI);
        e.turning = turn > 0.15;
        e.x += e.vx * dt;
        if (e.x < e.minX) { e.x = e.minX; e.vx = Math.abs(e.vx); }
        else if (e.x > e.maxX) { e.x = e.maxX; e.vx = -Math.abs(e.vx); }
        if (e.armed && playing && y > 8 && y < PSY - 110) {       // silahlı bot: dümdüz aşağı ateş eder
          e.cd -= dt;
          if (e.cd <= 0) { if (e.up) { orbs.push({ x: e.x - 4, wy: e.wy - 8, vx: -26, vy: -105 * e.hard }); orbs.push({ x: e.x + 4, wy: e.wy - 8, vx: 26, vy: -105 * e.hard }); } else orbs.push({ x: e.x, wy: e.wy - 8, vx: 0, vy: -105 * e.hard }); e.cd = 2.4 / e.hard; A.play('orb'); }
        }
      } else if (e.type === 'skim') {
        e.x += e.vx * dt;
        if (e.x > W + 30 && e.vx > 0) e.vx = -e.vx;
        else if (e.x < -30 && e.vx < 0) e.vx = -e.vx;
        if (e.armed && playing && y > 8 && y < PSY - 110 && e.x > 10 && e.x < W - 10) {      // kayıcı: geçerken aşağı bırakır
          e.cd -= dt;
          if (e.cd <= 0) { orbs.push({ x: e.x, wy: e.wy - 6, vx: e.vx * 0.3, vy: -95 * e.hard }); if (e.up) orbs.push({ x: e.x, wy: e.wy - 6, vx: -e.vx * 0.3, vy: -80 * e.hard }); e.cd = 1.8 / e.hard; A.play('orb'); }
        }
      } else if (e.type === 'hunter') {
        // avcı: oyuncunun hizasına kayarak üstüne gelir
        if (playing) {
          const gap = e.wy - P.wy;
          if (e.diveT > 0) {
            e.diveT -= dt;
            e.x += e.diveX * dt;
            e.wy += e.diveY * dt;
            if (e.diveT <= 0) e.diveRest = 1.1;
          } else if (e.lockT > 0) {
            e.x = approach(e.x, P.x, 46 * e.hard * dt);
            e.lockT -= dt;
            if (e.lockT <= 0) {
              const dx = P.x - e.x;
              const dy = Math.min(-35, P.wy - e.wy);
              const speed = 155 * Math.min(1.5, e.hard) / Math.hypot(dx, dy);
              e.diveX = dx * speed;
              e.diveY = dy * speed;
              e.diveT = 0.55;
            }
          } else {
            e.diveRest = Math.max(0, (e.diveRest || 0) - dt);
            e.wy -= 34 * e.hard * dt;
            e.x = approach(e.x, P.x, 58 * e.hard * dt);
            if (!e.diveRest && gap > 105 && gap < 225) e.lockT = 0.55;
          }
          if (e.armed && !(e.lockT > 0 || e.diveT > 0) && y > 8 && y < PSY - 120) {      // avcı: oyuncuya nişanlı tek atış
            e.cd -= dt;
            if (e.cd <= 0) {
              const dx = P.x - e.x, dy = P.wy - e.wy, d = Math.hypot(dx, dy) || 1, v = 100 * e.hard;
              const a0 = Math.atan2(dy, dx), nn = e.up ? 1 : 0; for (let q = -nn; q <= nn; q++) orbs.push({ x: e.x, wy: e.wy - 6, vx: Math.cos(a0 + q * 0.16) * v, vy: Math.sin(a0 + q * 0.16) * v }); e.cd = 2.6 / e.hard; A.play('orb');
            }
          }
        }
      } else if (e.type === 'wasp') {      // eşekarısı: zikzakla iner, üçlü yelpaze atar
        if (playing) {
          e.wy -= 26 * e.hard * dt;
          const tt = terrain(e.wy, T2);
          e.x = clamp(e.x + Math.cos(G.t * 3.2 + e.ph) * 110 * dt + (P.x - e.x) * 0.3 * dt, tt.L + 12, tt.R - 12);
          if (y > 8 && y < PSY - 120) {
            e.cd -= dt;
            if (e.cd <= 0) {
              const a0 = Math.atan2(P.wy - e.wy, P.x - e.x), v = 95 * e.hard;
              for (let q = -1; q <= 1; q++) orbs.push({ x: e.x, wy: e.wy - 6, vx: Math.cos(a0 + q * 0.28) * v, vy: Math.sin(a0 + q * 0.28) * v });
              e.cd = 2.3 / e.hard; A.play('orb');
            }
          }
        }
      } else if (e.type === 'sub') {      // denizaltı: dalar (vurulamaz), çıkar, halka atar
        e.x += e.vx * dt;
        if (e.x < e.minX) { e.x = e.minX; e.vx = Math.abs(e.vx); } else if (e.x > e.maxX) { e.x = e.maxX; e.vx = -Math.abs(e.vx); }
        e.subT += dt;
        const ph = e.subT % 4.2;      // 0-2.2 su altı, 2.2-2.6 çıkış, 2.6-3.8 yüzeyde, 3.8-4.2 dalış
        e.sub = ph < 2.2 ? 1 : ph < 2.6 ? 1 - (ph - 2.2) / 0.4 : ph < 3.8 ? 0 : (ph - 3.8) / 0.4;
        e.charge = ph >= 2.6 && ph < 3.2 ? (ph - 2.6) / 0.6 : 0;
        if (ph < 3.2) e.fired = false;
        else if (playing && !e.fired && y > 8 && y < PSY - 100) {
          e.fired = true;
          const n = e.hard > 1.5 ? 10 : 8, v = 80 * e.hard;
          for (let q = 0; q < n; q++) { const a = q * 6.2832 / n + e.ph; orbs.push({ x: e.x, wy: e.wy, vx: Math.cos(a) * v, vy: Math.sin(a) * v }); }
          A.play('orb');
        }
      } else if (e.type === 'crystal') {      // kristal çekirdek: dönen artı ateşi, vurulunca parçalanır
        e.x += Math.sin(G.t * 0.8 + e.ph) * 14 * dt;
        if (playing && y > 8 && y < PSY - 110) {
          e.cd -= dt;
          if (e.cd <= 0) {
            const a0 = G.t * 0.9 + e.ph, v = 85 * e.hard;
            for (let q = 0; q < 4; q++) { const a = a0 + q * Math.PI / 2; orbs.push({ x: e.x, wy: e.wy, vx: Math.cos(a) * v, vy: Math.sin(a) * v }); }
            e.cd = 2.6 / e.hard; A.play('orb');
          }
        }
      } else if (e.type === 'shard') {      // kristal parçası: savrulur, sonra kızağa yönelir
        if (playing) {
          e.life = (e.life || 0) + dt;
          e.x += e.vx * dt; e.vx *= Math.pow(0.25, dt); e.wy -= 30 * dt;
          if (e.life > 0.45) e.x = approach(e.x, P.x, 75 * e.hard * dt);
        }
      } else if (e.type === 'mortar') {      // havan botu: kızağın gideceği yere mermi yağdırır
        e.x += e.vx * dt;
        if (e.x < e.minX) { e.x = e.minX; e.vx = Math.abs(e.vx); } else if (e.x > e.maxX) { e.x = e.maxX; e.vx = -Math.abs(e.vx); }
        e.charge = 0;
        if (playing && y > 30 && y < PSY - 140) {
          e.cd -= dt; e.charge = clamp(1 - e.cd / 0.8, 0, 1);
          if (e.cd <= 0) {
            const T = 1.4;
            shells.push({ sx: e.x, swy: e.wy, x: clamp(P.x, 20, W - 20), wy: P.wy + P.speed * T, t: T, T: T });
            e.cd = 3.2 / e.hard; A.play('orb');
          }
        }
      } else if (e.type === 'turret') {
        e.muzzleT = Math.max(0, (e.muzzleT || 0) - dt);
        e.aiming = playing && y > 8 && y < PSY - 90;
        const aim = Math.atan2(P.wy + P.speed * 0.3 - e.wy, P.x - e.x);
        if (!e.aiming) {
          e.aimLocked = false;
          e.ang = aim;
        } else {
          e.cd -= dt;
          if (!e.aimLocked) {
            e.ang = aim;
            e.aimLocked = e.cd <= 0.38;
          }
          if (e.cd <= 0) {
            const a0 = e.ang, v = 112 * e.hard * (0.85 + 0.15 * G.sm);
            for (let q = 0; q < e.vol; q++) {
              const a = a0 + (q - (e.vol - 1) / 2) * 0.2;
              orbs.push({ x: e.x, wy: e.wy, vx: Math.cos(a) * v, vy: Math.sin(a) * v });
            }
            e.cd = e.rate;
            e.aimLocked = false;
            e.muzzleT = 0.13;
            A.play('orb');
          }
        }
      }
      if (!playing) continue;

      for (let j = shots.length - 1; j >= 0; j--) {
        const s = shots[j];
        if (!s.mine && !(e.sub > 0.5) && s.last !== e && Math.abs(s.x - e.x) < e.hw + 2 && Math.abs(s.wy - e.wy) < e.hh + 6) {
          let bounced = false;
          if (s.bounce > 0) {      // seken mermi: en yakın başka düşmana yönelir
            let tgt = null, bd = 240;
            for (let q = 0; q < ents.length; q++) {
              const o = ents[q]; if (o === e || o.dead || o.type === 'beam' || o.type === 'whirl' || o.sub > 0.5) continue;
              const d = Math.hypot(o.x - s.x, o.wy - s.wy); if (d < bd) { bd = d; tgt = o; }
            }
            if (tgt) { const sp = 460; s.vx = (tgt.x - s.x) / bd * sp; s.v = (tgt.wy - s.wy) / bd * sp + P.speed; s.bounce--; s.last = e; s.ric = true; bounced = true; }
          }
          if (!bounced) { if (s.pierce > 0) { s.pierce--; s.last = e; } else shots.splice(j, 1); }
          e.hp -= Math.round((s.dmg || 1) * (e.armorOpen > 0 ? 1.65 : 1) * (e.type === 'boss' && G.sled === 4 ? 1.25 : 1));      // Zümrüt Ejder: bekçiye +%25
          if (e.hp <= 0) kill(e, true);
          else { e.flash = 0.14; A.play('hit', { x: e.x }); boom(s.x, s.wy, 5, ['#ffffff', '#ffd27a'], 60); if (e.type === 'boss') G.edge = 0.1; G.st.hits++; }
          break;
        }
      }
      if (e.dead) continue;
      if (!(e.sub > 0.5) && P.inv <= 0 && !cfg.god && Math.abs(P.x - e.x) < e.hw + 5 && Math.abs(P.wy - e.wy) < e.hh + 8) {
        if (e.type === 'boss' || e.type === 'mini') { if (!e.flee && e.on) die('ulti:BEKÇİYE ÇARPTIN'); continue; }      // bekçiler çarpışmadan ölmez
        kill(e, false);
        die('crash');
      }
    }
  }

  function updateMine(mine, dt) {
    if ((mine.life -= dt) <= 0 || sy(mine.wy) > H + 20) return true;
    if (mine.flight < 1) {
      mine.flight = Math.min(1, mine.flight + dt / 0.22);
      const p = 1 - (1 - mine.flight) ** 3;
      mine.x = mine.launchX + (mine.targetX - mine.launchX) * p;
      mine.wy = mine.launchWY + (mine.targetWY - mine.launchWY) * p;
      return false;
    }
    const inRange = (e, radius) => !e.dead && !e.flee && e.type !== 'beam' &&
      e.type !== 'whirl' && !(e.sub > 0.5) &&
      Math.hypot(Math.max(0, Math.abs(e.x - mine.x) - e.hw), Math.max(0, Math.abs(e.wy - mine.wy) - e.hh)) < radius;
    if (!ents.some(e => inRange(e, 19))) return false;
    boom(mine.x, mine.wy, 14, ['#fff0dc', '#ff8b9b', '#a23050'], 135);
    rings.push({ x: mine.x, wy: mine.wy, R: 38, life: 0.25, duration: 0.25, color: BLAST_COLORS[7] });
    for (const e of ents) {
      if (!inRange(e, 38)) continue;
      e.hp -= Math.round(mine.dmg * (e.armorOpen > 0 ? 1.65 : 1));
      if (e.hp <= 0) kill(e, true);
      else { e.flash = 0.18; G.st.hits++; }
    }
    A.play('hit', { x: mine.x });
    return true;
  }

  function updateShots(dt) {
    for (let i = bolts.length - 1; i >= 0; i--) if ((bolts[i].life -= dt) <= 0) bolts.splice(i, 1);
    for (let i = discharges.length - 1; i >= 0; i--) if ((discharges[i].age += dt) >= 0.62) discharges.splice(i, 1);
    for (let i = rings.length - 1; i >= 0; i--) if ((rings[i].life -= dt) <= 0) rings.splice(i, 1);
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i];
      if (s.mine) {
        if (updateMine(s, dt)) shots.splice(i, 1);
        continue;
      }
      if (s.homing && s.loiter > 0) {      // bekleyen misil: hedef yoksa gemi çevresinde tur atar
        s.loiter -= dt; s.orbA += 1.9 * dt;
        if (!s.tgt || s.tgt.dead) {
          s.tgt = null;
          const cand = [];
          for (let k = 0; k < ents.length; k++) { const e = ents[k], y = sy(e.wy); if (!e.dead && e.type !== 'beam' && e.type !== 'whirl' && !(e.sub > 0.5) && y > 0 && y < PSY - 10) cand.push(e); }
          if (cand.length) s.tgt = cand[Math.floor(Math.random() * cand.length)];
        }
        if (!s.tgt) {
          // bekleme deseni: geminin ilerisinde geniş bir daire (piste inemeyen uçaklar gibi)
          const cw = P.wy + 215, tt = terrain(cw, T2), cx = clamp(P.x, tt.L + 70, tt.R - 70), rx = Math.min(95, (tt.R - tt.L) / 2 - 16);
          const tx = cx + Math.cos(s.orbA) * rx, tw = cw + Math.sin(s.orbA) * 62;
          s.vx = approach(s.vx, (tx - s.x) * 4.5, 1300 * dt);
          s.v = approach(s.v, P.speed + (tw - s.wy) * 4.5, 1300 * dt);
          if (Math.random() < 0.5) part(s.x, s.wy - 4, rand(-8, 8), P.speed * 0.7, rand(0.2, 0.4), rand(1, 2), '#b8ffd8', true);
          s.wy += s.v * dt; s.x += s.vx * dt;
          continue;
        }
      }
      if (s.homing) {
        const tg = s.tgt;
        if (tg && !tg.dead) {
          const dx = tg.x - s.x, dy = tg.wy - s.wy, d = Math.hypot(dx, dy) || 1;
          s.vx = approach(s.vx, dx / d * 340, 1100 * dt);
          s.v = approach(s.v, dy / d * 340 + P.speed, 1100 * dt);
        } else s.v = approach(s.v, P.speed + 340, 900 * dt);
        if (Math.random() < 0.8) part(s.x + rand(-1, 1), s.wy - 4, rand(-10, 10), P.speed * 0.6 + rand(-20, 10), rand(0.25, 0.5), s.gold ? rand(1.8, 3.2) : rand(1.2, 2.4), s.gold ? (Math.random() < 0.5 ? '#ffd95a' : '#fff1b0') : Math.random() < 0.5 ? '#b8ffd8' : '#d9e6f2', true);      // duman izi
        if (sy(s.wy) > H + 20) { shots.splice(i, 1); continue; }
      }
      s.wy += s.v * dt;
      if (s.vx) s.x += s.vx * dt;
      if (s.life !== undefined && (s.life -= dt) <= 0) { shots.splice(i, 1); continue; }
      if (sy(s.wy) < -14 || sy(s.wy) > H + 20 || s.x < -12 || s.x > W + 12) { shots.splice(i, 1); continue; }
      if (solid(s.x, s.wy)) {
        let overLand = false;      // karadaki ara bekçinin üstünden geçen mermi silinmez
        for (let q = 0; q < ents.length; q++) { const e = ents[q]; if (e.land && !e.dead && Math.abs(s.x - e.x) < e.hw + 14 && Math.abs(s.wy - e.wy) < e.hh + 20) { overLand = true; break; } }
        if (!overLand) { boom(s.x, s.wy, 4, ['#ffffff', '#cfeaff'], 50); shots.splice(i, 1); }
      }
    }
  }

  function updateOrbs(dt) {
    const playing = G.mode === 'playing';
    for (let i = orbs.length - 1; i >= 0; i--) {
      const o = orbs[i];
      const osc = G.sled === 6 ? 0.8 : 1;      // Kutup Balinası: düşman mermileri yavaş
      o.x += o.vx * dt * osc; o.wy += o.vy * dt * osc;
      if (o.split !== undefined && (o.split -= dt) <= 0) {      // kar devinin kayası: havada sekize bölünür
        for (let q = 0; q < 8; q++) { const a = q * Math.PI / 4 + 0.2, v = 90; orbs.push({ x: o.x, wy: o.wy, vx: Math.cos(a) * v, vy: P.speed - Math.sin(a) * v }); }
        boom(o.x, o.wy, 14, ['#ffffff', '#cfeaff', '#9fd3e6'], 90); A.play('shatter');
        orbs.splice(i, 1); continue;
      }
      const y = sy(o.wy), orr = o.big ? 13 : 0;
      if (y > H + 20 || y < -60 || o.x < -20 || o.x > W + 20) { orbs.splice(i, 1); continue; }
      if (!playing) continue;
      let gone = false;
      for (let j = shots.length - 1; j >= 0; j--) {
        const s = shots[j];
        if (Math.abs(s.x - o.x) < 8 + orr && Math.abs(s.wy - o.wy) < 11 + orr) {
          shots.splice(j, 1);
          if (o.big && --o.hp > 0) { boom(s.x, s.wy, 5, ['#ffffff', '#cfeaff'], 60); A.play('hit'); break; }
          orbs.splice(i, 1); gone = true;
          boom(o.x, o.wy, 8, ['#ffffff', '#ff7ad1', '#d58bff'], 70);
          addScore(PTS.orb); pop(o.x, o.wy + 8, '+' + PTS.orb); if (window.META) metaNote(META.on('orbShot'));
          A.play('hit');
          break;
        }
      }
      if (gone) continue;
      if (P.inv <= 0 && !cfg.god && Math.abs(P.x - o.x) < 8 + orr && Math.abs(P.wy - o.wy) < 11 + orr) {
        orbs.splice(i, 1);
        die('crash');
      }
    }
  }

  function updateShells(dt) {      // havan mermileri: hedefe düşünce patlar
    for (let i = shells.length - 1; i >= 0; i--) {
      const s = shells[i];
      if ((s.t -= dt) > 0) continue;
      boom(s.x, s.wy, 22, ['#ffffff', '#ffd27a', '#ff8a5a', '#9fd3e6'], 120);
      G.shake = Math.max(G.shake, 4); A.play('explode');
      if (G.mode === 'playing' && P.inv <= 0 && !cfg.god && Math.hypot(P.x - s.x, P.wy - s.wy) < 24) die('crash');
      shells.splice(i, 1);
    }
  }

  function updateParts(dt) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life -= dt;
      if (p.life <= 0) { parts.splice(i, 1); continue; }
      p.x += p.vx * dt; p.wy += p.vy * dt;
      p.vx *= 1 - 1.8 * dt; p.vy *= 1 - 1.8 * dt;
    }
    for (let i = pops.length - 1; i >= 0; i--) {
      pops[i].life -= dt;
      if (pops[i].life <= 0) pops.splice(i, 1);
    }
  }

  const flakes = [];
  for (let i = 0; i < 44; i++) flakes.push({ x: Math.random() * W, y: Math.random() * H, s: rand(0.8, 2), v: rand(20, 60), d: rand(-12, 12) });
  function updateSnow(dt, speed) {
    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      const stm = evOn('storm') ? 2.6 : 1;
      f.y += (f.v * stm + speed * 0.55 * f.s * 0.6) * dt; f.x += (f.d * stm + G.wind * 3.2 * f.s * 0.6) * dt;
      if (f.y > H + 4) { f.y = -4; f.x = Math.random() * W; }
      if (f.x < -4) f.x = W + 4; else if (f.x > W + 4) f.x = -4;
    }
  }

  let cursorHidden = false;
  let sideHidden = false;
  function update(dt) {
    G.t += dt;
    pollPad();
    if (digits[1] && digits[3] && digits[5]) { comboT += dt; if (comboT >= 3) { comboT = 0; digits[1] = digits[3] = digits[5] = false; jumpToBoss(); } }
    else comboT = 0;
    const inPlay = G.mode === 'playing' || G.mode === 'dying' || G.mode === 'fort';
    if (inPlay !== sideHidden) { sideHidden = inPlay; document.body.classList.toggle('playing', inPlay); }
    const hide = mouse.active && G.mode === 'playing';
    if (hide !== cursorHidden) { cursorHidden = hide; canvas.style.cursor = hide ? 'none' : ''; }
    if (G.mode === 'playing' && G.wormhole > 0) {
      G.wormhole = Math.max(0, G.wormhole - dt);
      return;
    }
    if (G.mode === 'playing' && G.vault) { updateGoldVault(dt); return; }
    if (G.mode === 'playing' && G.tunnel) { updateTunnel(dt); return; }
    G.shake = Math.max(0, G.shake - dt * 22);
    G.flash = Math.max(0, G.flash - dt);
    G.deny = Math.max(0, G.deny - dt);
    G.nukeT = Math.max(0, G.nukeT - dt);
    G.sensT = Math.max(0, G.sensT - dt);
    G.banner.t += dt; G.chapT += dt;
    G.edge = Math.max(0, G.edge - dt);
    if (G.bossIntro && (G.bossIntro.t += dt) > 2.2) G.bossIntro = null;
    if (G.comboT > 0 && (G.comboT -= dt) <= 0) { if (G.combo >= 4 && window.META) metaNote(META.on('combo', { n: G.combo })); G.combo = 0; }
    for (let i = G.toasts.length - 1; i >= 0; i--) if ((G.toasts[i].t += dt) > 1.8) G.toasts.splice(i, 1);
    if (G.card && (G.card.t += dt) > 1.6) G.card = null;
    if (G.tutT > 0) G.tutT -= dt;
    if (FORT_MODES[G.mode]) { fortUpdate(dt); return; }      // Buz Kalesi: kendi dünyası
    let scroll = 0;
    if (G.mode === 'tip') G.tipT += dt;
    if (G.mode === 'intro') { G.introT += dt; introSfx(); }
    else if (introMusic) stopIntroMusic();

    G.stBuyT += dt; G.bossMagT = Math.max(0, (G.bossMagT || 0) - dt); G.fxFlash = Math.max(0, (G.fxFlash || 0) - dt);
    if (G.mode === 'playing') {      // toplam uçuş süresi → pilot seviyesi
      G.fly += dt;
      if ((G.flySave -= dt) <= 0) { G.flySave = 5; store('bg_fly', String(Math.floor(G.fly))); if ((G.cloudT = (G.cloudT || 0) + 5) >= 60) { G.cloudT = 0; cloudPush(); } }
      {      // seçili pilotla uçuş süresi → pilot rütbesi
        const r0 = pilotRank(G.av); PFLY[G.av] = pilotSec(G.av) + dt;
        const r1 = pilotRank(G.av);
        if (r1 > r0) { const nm = window.COS && COS.AVATARS[G.av] ? COS.AVATARS[G.av].name : 'PİLOT'; pop(P.x, P.wy + 90, nm + ' RÜTBE ' + r1 + '!', '#ffd95a'); A.play('extraLife'); toast({ kind: 'r', title: nm + ' · RÜTBE ' + r1, sub: RANK_GAIN[G.av] ? RANK_GAIN[G.av][r1 - 1] : '', reward: 0, t: 0 }); store('bg_pfly', JSON.stringify(PFLY)); }
      }
      if (G.flySave <= 0.0001 || G.flySave === 5) store('bg_pfly', JSON.stringify(PFLY));
      const lv = pilotLevel();
      if (lv > G.lvSeen) { if (G.lvSeen) { pop(P.x, P.wy + 70, 'PİLOT SEVİYESİ ' + lv, '#ffd95a'); A.play('extraLife'); if (window.META) metaNote(META.on('level', { lv: lv })); } G.lvSeen = lv; }
    }
    if (MENU[G.mode]) {
      P.wy += 55 * dt; scroll = 55;
      setPal(dt, LV.info(LV.sectionAtRow(Math.floor(P.wy / ROW))).pal);
      G.fog *= 1 - Math.min(1, dt * 2); G.wind = 0;
      A.stopEngine(); A.setWind(0);
    } else if (G.mode === 'playing') {
      updatePlayer(dt);
      if (G.wormhole > 0 || G.vault || G.tunnel) return;
      if (G.weekly && G.wkOn) G.wkT += dt;
      const edt = G.slowT > 0 ? dt * 0.45 : dt;      // zaman yavaşlatma: düşmanlar yavaş, sen değilsin
      if (G.slowT > 0) G.slowT -= dt; if (G.ghostT > 0) G.ghostT -= dt; if (G.x2T > 0) G.x2T -= dt;
      updateShots(dt); updateEnts(edt); updateOrbs(edt); updateShells(edt); updateUltis(edt); updateEvent(dt); updateMini(edt);
      if (G.weekly && G.mode === 'playing') {      // haftalık bekçi: sabit silah 10 + 1 dron; süre bekçi göründüğünde başlar; kaçarsa başarısız
        G.power = G.powerBase = WK_POWER; G.wing = 1;
        if (G.boss && G.boss.on) G.wkOn = true;
        if (G.boss && G.boss.flee) endWeekly(false, 'BEKÇİ KAÇTI');
      }
      { const rt = G.fly - G.runFly0; if (rt > 0.6) tutHint('move'); if (rt > 6) tutHint('fuel'); if (rt > 24) tutHint('blast'); if (rt > 50) tutHint('nuke'); }
      if (A.setIntensity) {      // müzik: etap ilerledikçe ve yakıt azaldıkça yoğunlaşır; bekçide ayrı mod
        const danger = G.heat < 25 ? 0.15 : 0;
        A.setIntensity(clamp(0.4 + 0.45 * (G.sec % BOSS_EVERY) / BOSS_EVERY + 0.15 * Math.min(1, G.sec / 50) + danger, 0, 1));
      }
      if (A.setBossMode) A.setBossMode(!!(G.boss && G.boss.on && !G.boss.flee));
      scroll = P.speed;
      setPal(dt, sec(G.sec).info.pal);
      G.fog += (((sec(G.sec).info.fog || 0) + (evOn('storm') ? 0.7 : 0)) * (G.av === 3 ? prv('fog') : 1) - G.fog) * Math.min(1, dt * 0.9);
    } else if (G.mode === 'dying') {
      if (G.weekly && G.wkOn) G.wkT += dt;
      updateEnts(dt); updateOrbs(dt); shells.length = 0;
      G.deathT -= dt;
      if (G.deathT <= 0) afterDeath();
    } else if (G.mode === 'gameover') {
      G.overT += dt;
      updateEnts(dt);
      A.stopEngine(); A.setWind(0);
    } else if (G.mode === 'paused') {
      return;
    }
    updateParts(dt);
    updateSnow(dt, scroll);
  }

