  function normalShots() { let n = 0; for (let i = 0; i < shots.length; i++) if (!shots[i].pellet && !shots[i].homing && !shots[i].side) n++; return n; }
  // Şarj seviyesine göre 5–19 fişek, düz paralel sıralar; tam şarjda fişekler çift hasar verir
  function pellets(c) {      // Keşif: düz saçma — yan yana paralel sıralar, açılma yok
    const n = 5 + Math.round(c * 6) + Math.min(8, G.power), v = 470;
    const cols = Math.min(9, Math.ceil(n / 2)), rows = Math.ceil(n / cols), gap = 9 + 3 * c;
    G.st.shots += n;
    const dm = (c >= 1 ? 2 : 1) + Math.floor(G.power / 5);
    for (let i = 0, k = 0; i < rows && k < n; i++) for (let j = 0; j < cols && k < n; j++, k++) {
      const off = (j - (cols - 1) / 2) * gap + (i % 2 ? gap / 2 : 0);
      shots.push({ x: P.x + off, wy: P.wy + 14 + i * 13, v: v + P.speed, vx: 0, dmg: dm, pellet: true });
    }
  }
  function powerUp() {
    if (G.power >= POWER_MAX) { overNuke(); return; }
    G.power++;
    const NAMES = { 1: 'HIZLI ATIŞ', 2: 'HIZLI ATIŞ II', 3: 'HIZLI ATIŞ III', 4: 'ÇİFT ATIŞ', 5: 'GÜÇLÜ MERMİ', 6: 'ÜÇLÜ ATIŞ', 8: 'SEKEN MERMİ', 10: 'GÜÇLÜ MERMİ II', 12: 'ÇİFT SEKME', 14: 'DELİCİ MERMİ', 15: 'GÜÇLÜ MERMİ III', 16: 'TAM GÜÇ' };
    const msg = NAMES[G.power] || 'SİLAH GÜÇLENDİ';
    pop(P.x, P.wy + 34, msg, '#ff9a4d');
    G.flash = Math.max(G.flash, 0.2);
    A.play('powerUp');
  }
  // sınırdaki güçlendirme tekrar alınırsa bedava nükleer patlar (bekleme süresine dokunmaz)
  function overNuke() {      // taşma: ekrandaki düşmanlara güdümlü misil yağmuru (sarsıntısız)
    const c = [];
    for (let i = 0; i < ents.length; i++) {
      const e = ents[i], y = sy(e.wy);
      if (e.dead || e.type === 'beam' || e.type === 'whirl' || y < 0 || y > PSY - 10) continue;
      c.push(e);
    }
    for (let i = 0; i < 7; i++) {      // 7 misil: 6 sn gemi çevresinde döner, düşman çıktıkça dalar
      const q = i % 2 ? 1 : -1;
      shots.push({ x: P.x + q * 17, wy: P.wy + 4, v: P.speed + 120, vx: q * (80 + i * 14), dmg: 3, homing: true, tgt: c.length > i ? c[i] : null, loiter: 6, orbA: i * 0.8976 });
    }
    pop(P.x, P.wy + 34, 'MİSİL YAĞMURU', '#7dffb0'); A.play('orb');
  }
  function skateUp() {
    if (G.skate) { overNuke(); return; }
    G.skate = 1; pop(P.x, P.wy + 34, 'SÜZÜLME MOTORU', '#e9f3ff'); G.flash = Math.max(G.flash, 0.2); A.play('powerUp');
  }
  function windUp() {
    if (G.windPf) { overNuke(); return; }
    G.windPf = 1; pop(P.x, P.wy + 34, 'RÜZGÂR KALKANI', '#9ff5e8'); G.flash = Math.max(G.flash, 0.2); A.play('shield');
  }
  function magnetUp() {
    if (G.mag >= MAG_MAX) { overNuke(); return; }
    G.mag = Math.min(MAG_MAX, G.mag + 1);
    const R = MAG_R[G.mag];
    let n = 0;
    for (let i = 0; i < coinsL.length; i++) {
      const c = coinsL[i];
      if (!c.pull && Math.hypot(c.x - P.x, (c.wy - P.wy) * 0.8) < R) { c.pull = true; n++; }
    }
    G.magT = 0.6;
    pop(P.x, P.wy + 34, 'MIKNATIS ' + G.mag, '#ff7ad1');
    G.flash = Math.max(G.flash, 0.15); A.play('powerUp');
  }
  function shieldUp() {
    if (G.shield >= SHIELD_MAX) { overNuke(); return; }
    G.shield++;
    pop(P.x, P.wy + 34, G.shield > 1 ? 'ÇİFT KALKAN' : 'KALKAN', '#8fd0ff'); G.flash = Math.max(G.flash, 0.2); A.play('shield');
  }
  function wingUp() {
    if (G.wing >= WING_MAX) { overNuke(); return; }
    G.wing = Math.min(WING_MAX, G.wing + 1); G.wingCd = 0.4;
    pop(P.x, P.wy + 34, G.wing === 1 ? 'YARDIMCI DRONLAR' : G.wing === 2 ? 'DRONLAR HIZLANDI' : 'DRONLAR TAM GÜÇ', '#7dffb0'); G.flash = Math.max(G.flash, 0.2); A.play('wing');
  }
  // İlk dört etapta tek füze. Bekçiye yaklaşırken normal yaylıma kademeli dön.
  function wingSalvo(level) {
    const stage = G.weekly ? 10 : G.sec + 1;
    const fullCd = level >= 2 ? 0.9 : 1.4;
    const earlyCd = level === 1 ? 3.8 : level === 2 ? 3.1 : 2.5;
    const ramp = clamp((stage - 4) / 6, 0, 1);
    return {
      cd: earlyCd + (fullCd - earlyCd) * ramp,
      dmg: stage <= 5 ? 1 : level >= 3 && stage >= 9 ? 3 : 2,
      paired: stage >= 7 && !!G.wing,
      per: level >= 3 && stage >= 9 ? 2 : 1
    };
  }
  function wingFire(dt) {
    if (G.wingTargets) {
      for (let i = 0; i < 2; i++) {
        const target = G.wingTargets[i];
        if (target && (target.dead || target.wy <= P.wy)) G.wingTargets[i] = null;
      }
    }
    G.wingFlash -= dt;
    G.wingCd -= dt;
    if (G.wingCd > 0) return;
    const c = [];
    for (let i = 0; i < ents.length; i++) {
      const e = ents[i], y = sy(e.wy);
      if (e.dead || e.type === 'beam' || e.type === 'whirl' || y < 10 || y > PSY - 20) continue;
      c.push(e);
    }
    if (!c.length) { G.wingTargets = null; G.wingCd = 0.2; return; }
    c.sort(function (p, q) { return Math.hypot(p.x - P.x, p.wy - P.wy) - Math.hypot(q.x - P.x, q.wy - P.wy); });
    const { cd, dmg, paired, per } = wingSalvo(wingLevel());
    const side = G.wing ? G.wingSide : -1;
    G.wingTargets = [null, null];
    for (let q = 0; q < per; q++) {
      const a = c[2 * q] || c[0], b = c[2 * q + 1] || c[1] || a;
      for (const dir of paired ? [-1, 1] : [side]) {
        const target = !paired || (a.x <= b.x) === (dir < 0) ? a : b;
        if (!q) G.wingTargets[dir < 0 ? 0 : 1] = target;
        shots.push({ x: P.x + dir * 17, wy: P.wy + 4 - q * 6, v: P.speed + 200,
          vx: dir * (70 + q * 40), dmg, homing: true, tgt: target });
      }
    }
    G.wingSide = -side;
    G.wingFlash = 0.14;
    G.wingCd = cd;
    A.play('droneLaunch', { x: P.x + (paired ? 0 : side * 17) });
  }
  const BLAST_COLORS = [
    '255,162,81', '140,224,255', '255,207,83', '241,153,255', '110,255,166',
    '255,217,105', '123,220,255', '255,105,119', '211,184,255', '165,224,255'
  ];
  // Gemiye göre özel yaylım
  function blastFx(c) {
    const k = G.sled;
    discharges.push({ k, x: P.x, wy: P.wy + 13, charge: c, age: 0 });
    if (discharges.length > 8) discharges.shift();
    if (k === 1) {      // buz mızrağı: delici düz hatlar
      const lanes = c >= 1 ? 7 : c > 0.4 ? 5 : 3, dm = 2 + Math.floor(G.power / 4) + (c >= 1 ? 1 : 0);
      G.fxFlash = 0.07; G.fxCol = BLAST_COLORS[k]; G.shake = Math.max(G.shake, 2);      // sade: hat başına tek uzun mızrak, hasar korunur
      for (let i = 0; i < lanes; i++) shots.push({ x: P.x + (i - (lanes - 1) / 2) * 13, wy: P.wy + 20, v: 760 + P.speed, vx: (i - (lanes - 1) / 2) * 9, dmg: dm * 4, pierce: 99, pellet: true, lance: true });
    } else if (k === 2) {      // zincir şimşek
      const n = 6 + Math.round(c * 3) + Math.floor(G.power / 5), dm = 3 + Math.floor(G.power / 4) + (c >= 1 ? 2 : 0), hit = [];
      let fx = P.x, fw = P.wy + 14;
      for (let q = 0; q < n; q++) {
        let best = null, bd = 340;
        for (let i = 0; i < ents.length; i++) {
          const e = ents[i], y = sy(e.wy);
          if (e.dead || e.type === 'beam' || e.type === 'whirl' || e.sub > 0.5 || (e.type === 'boss' && e.flee) || y < 0 || y > H || hit.indexOf(e) >= 0) continue;
          const d = Math.hypot(e.x - fx, e.wy - fw);
          if (d < bd) { bd = d; best = e; }
        }
        if (!best) break;
        bolts.push({ x1: fx, w1: fw, x2: best.x, w2: best.wy, life: 0.5 });
        boom(best.x, best.wy, 16, ['#ffffff', '#fff3a0', '#ffd23a'], 150);
        hit.push(best); best.hp -= Math.round(dm * (best.armorOpen > 0 ? 1.65 : 1));
        if (best.hp <= 0) kill(best, true); else best.flash = 0.14;
        fx = best.x; fw = best.wy;
      }
      if (!hit.length) bolts.push({ x1: P.x, w1: P.wy + 14, x2: P.x + rand(-40, 40), w2: P.wy + 220, life: 0.4 });
      G.fxFlash = 0.3; G.fxCol = BLAST_COLORS[k]; G.shake = Math.max(G.shake, 6);
    } else if (k === 3) {      // yıldız halkası: her yöne fişek, yakındaki mermileri siler
      const n = 28 + Math.round(c * 14), v = 460, dm = 1 + Math.floor(G.power / 5) + (c >= 1 ? 1 : 0), R = 170 + 90 * c;
      for (let i = 0; i < n; i++) { const a = i / n * 6.2832; shots.push({ x: P.x, wy: P.wy, v: Math.cos(a) * v + P.speed, vx: Math.sin(a) * v, dmg: dm, pellet: true, star: true }); }
      for (let i = orbs.length - 1; i >= 0; i--) if (Math.hypot(orbs[i].x - P.x, orbs[i].wy - P.wy) < R) { boom(orbs[i].x, orbs[i].wy, 6, ['#ffffff', '#ffb8f0'], 70); orbs.splice(i, 1); }
      rings.push({ x: P.x, wy: P.wy, R: R, life: 0.6, duration: 0.6 }); rings.push({ x: P.x, wy: P.wy, R: R * 1.5, life: 0.75, duration: 0.75 }); rings.push({ x: P.x, wy: P.wy, R: R * 2.1, life: 0.9, duration: 0.9 });
      G.fxFlash = 0.3; G.fxCol = BLAST_COLORS[k]; G.shake = Math.max(G.shake, 5);
    } else if (k === 4) {      // ejder nefesi
      G.breath = Math.max(G.breath, 1.3 + 0.7 * c); G.fxFlash = 0.22; G.fxCol = BLAST_COLORS[k]; G.shake = Math.max(G.shake, 3);
    } else if (k === 5) {      // altın füze yağmuru
      const n = 9 + Math.round(c * 7) + Math.floor(G.power / 4), dm = 2 + Math.floor(G.power / 5), tg = [];
      for (let i = 0; i < ents.length; i++) { const e = ents[i], y = sy(e.wy); if (!e.dead && e.type !== 'beam' && e.type !== 'whirl' && y > 0 && y < PSY - 20) tg.push(e); }
      G.fxFlash = 0.26; G.fxCol = BLAST_COLORS[k]; G.shake = Math.max(G.shake, 3);
      for (let i = 0; i < n; i++) { const a = -1.25 + 2.5 * i / Math.max(1, n - 1); shots.push({ x: P.x + Math.sin(a) * 14, wy: P.wy + 10, v: P.speed + 220, vx: Math.sin(a) * 320, dmg: dm, homing: true, gold: true, tgt: tg.length ? tg[i % tg.length] : null }); }
    } else if (k === 6) {      // Kutup Balinası: sonar dalgası — önündeki yayda hasar, mermiler silinir
      const R = 380 + 140 * c, dm = 3 + Math.floor(G.power / 4) + (c >= 1 ? 2 : 0);      // ekranın üstüne kadar uzanır
      for (let i = 0; i < ents.length; i++) {
        const e = ents[i]; if (e.dead || e.type === 'beam' || e.type === 'whirl' || e.sub > 0.5) continue;
        const dx = e.x - P.x, dy = e.wy - P.wy; if (dy < -10 || Math.hypot(dx, dy) > R || Math.abs(Math.atan2(dx, dy)) > 1.05) continue;
        e.hp -= Math.round(dm * (e.armorOpen > 0 ? 1.65 : 1)); if (e.hp <= 0) kill(e, true); else { e.flash = 0.2; boom(e.x, e.wy, 6, ['#ffffff', '#9fe8ff'], 70); }
      }
      for (let i = orbs.length - 1; i >= 0; i--) if (orbs[i].wy > P.wy - 10 && Math.hypot(orbs[i].x - P.x, orbs[i].wy - P.wy) < R) { boom(orbs[i].x, orbs[i].wy, 6, ['#ffffff', '#9fe8ff'], 70); orbs.splice(i, 1); }
      rings.push({ x: P.x, wy: P.wy, R: R, life: 0.7, duration: 0.7, arc: true }); rings.push({ x: P.x, wy: P.wy, R: R * 0.6, life: 0.55, duration: 0.55, arc: true });
      G.fxFlash = 0.22; G.fxCol = BLAST_COLORS[k]; G.shake = Math.max(G.shake, 5);
    } else if (k === 7) {      // Kara Dul: hedefe gitmeyen yakınlık mayınları
      const charge = clamp((c - BLAST_MIN) / (1 - BLAST_MIN), 0, 1);
      const count = 3 + Math.round(charge * 6);
      const rows = count > 5 ? 2 : 1;
      const dmg = 6 + Math.floor(G.power / 3);
      for (let row = 0; row < rows; row++) {
        const rowCount = row === 0 ? Math.ceil(count / rows) : Math.floor(count / rows);
        const wy = P.wy + 108 + row * 62;
        const bank = terrain(wy, T2);
        const left = bank.L + 10, right = bank.R - 10;
        const hasIsland = bank.IR > bank.IL;
        const spans = hasIsland ? [[left, bank.IL - 8], [bank.IR + 8, right]] : [[left, right]];
        const water = spans.filter(([lo, hi]) => hi > lo);
        const total = water.reduce((sum, [lo, hi]) => sum + hi - lo, 0);
        if (!total) continue;
        for (let i = 0; i < rowCount; i++) {
          let offset = total * (i + (row === 0 ? 0.5 : 0.65)) / rowCount;
          let x = left;
          for (const [lo, hi] of water) {
            if (offset <= hi - lo) { x = lo + offset; break; }
            offset -= hi - lo;
          }
          shots.push({ x: P.x, wy: P.wy + 12, launchX: P.x, launchWY: P.wy + 12,
            targetX: x, targetWY: wy, flight: 0, dmg, mine: true, life: 6 });
        }
      }
      G.fxFlash = 0.16; G.fxCol = BLAST_COLORS[k];
    } else if (k === 8) {      // Prizma: kesintisiz ışın
      G.beamT = Math.max(G.beamT || 0, 1.2 + 0.6 * c); G.beamAcc = 0;
      G.fxFlash = 0.22; G.fxCol = BLAST_COLORS[k]; G.shake = Math.max(G.shake, 3);
    } else pellets(c);
  }
  function fireBlast() {
    const c = P.charge;
    blastFx(c); if (window.META) metaNote(META.on('blast', { ship: G.sled })); vib(25);
    if (G.sled !== 7 && G.power >= 5) G.blastEcho = { t: 0.16, c: c, n: G.power >= POWER_MAX ? 3 : G.power >= 10 ? 2 : 1 };      // yaylım 5'te çift, 10'da üçlü, 16'da dörtlü gider
    for (let i = 0; i < 16; i++) part(P.x + rand(-6, 6), P.wy + 14, rand(-110, 110), rand(40, 190), rand(0.2, 0.45), rand(1.5, 3), i % 2 ? '#fff6da' : '#ffcf8a', true);
    G.blastCd = blastCdMax(); G.shake = Math.max(G.shake, 3 + 3 * c);
    P.charge = 0; P.fireCd = 0.25;
    A.setWeaponCharge(0); A.play('blast');
  }

  // Işık çiti ve girdap: vurulamaz, zamanlama ve yön ister
  function hazard(e, dt, playing) {
    if (e.type === 'beam') {
      const t = (G.t + e.bph) % e.period;
      e.on = t < e.onT; e.warn = !e.on && t > e.period - 0.45;
      if (playing) for (let j = shots.length - 1; j >= 0; j--) {        // uçtaki kulelerden birini vur: çit kalıcı olarak söner
        const s = shots[j];
        if (Math.abs(s.wy - e.wy) < 9 && (Math.abs(s.x - e.minX) < 7 || Math.abs(s.x - e.maxX) < 7)) {
          shots.splice(j, 1);
          e.dead = true;
          boom(Math.abs(s.x - e.minX) < 7 ? e.minX : e.maxX, e.wy, 16, ['#ffffff', '#ffb0c0', '#ff5a7d'], 110);
          G.shake = Math.max(G.shake, 4); A.play('explode');
          addScore(80); pop(e.x, e.wy + 12, 'ÇİT KAPANDI  +80', '#ffb0c0');
          return;
        }
      }
      if (playing && e.on && P.inv <= 0 && !cfg.god && Math.abs(P.wy - e.wy) < 9 && P.x > e.minX - 2 && P.x < e.maxX + 2) die('beam');
    } else if (playing) {
      const dx = e.x - P.x, dy = e.wy - P.wy, d = Math.hypot(dx, dy);
      const reach = e.r * 1.65, core = Math.max(8, e.r * 0.17);
      const k = Math.max(0, 1 - d / reach);
      const speed = clamp(P.speed / (SPEED_CRUISE * G.sm), 0.5, 1.8);
      const strength = (42 + 0.94 * e.r) * Math.min(1.15, e.hard) / Math.sqrt(speed);
      const force = strength * k * (1.3 - 0.3 * k);
      // Dönüş ve radyal akım. Alan dışında yaklaşık yarım saniyede sönümlenir.
      const target = force * (dx + 0.38 * dy) / Math.max(d, 1);
      e.drift += (clamp(target, -108, 108) - e.drift) * (1 - Math.exp(-dt * (k ? 10 : 6)));
      if (Math.abs(e.drift) > 0.05) {
        const pull = clamp(P.x + e.drift * dt, 4, W - 4) - P.x;
        P.x += pull;
        if (mouse.active && !touch.on && !cfg.auto) mouse.mx += pull;
        P.tilt += e.drift * 0.075 * dt;
      }
      if (k > 0) {
        const along = force * (0.39 * dy - 0.2 * dx) / Math.max(1, d);
        P.wy += clamp(along, -P.speed * 0.52, 44) * dt;
      }
      // Mıknatısla toplananlar akımdan kurtulur. Diğerleri gözün kıyısında döner.
      for (const item of coinsL) {
        if (item.pull || Math.abs(item.wy - e.wy) >= reach) continue;
        const x = item.x - e.x, y = item.wy - e.wy, r = Math.hypot(x, y);
        if (r >= reach) continue;
        const flow = 1 - r / reach;
        const angle = Math.atan2(y, x) + (0.45 + 2.1 * flow) * flow * dt;
        const orbit = core + (item.pw ? 17 : 11);
        const radius = Math.max(orbit, r + (orbit - r) * (1 - Math.exp(-flow * dt * 0.85)));
        const nx = e.x + Math.cos(angle) * radius, ny = e.wy + Math.sin(angle) * radius;
        if (!solid(nx, ny)) { item.x = nx; item.wy = ny; }
      }
      if (Math.hypot(e.x - P.x, e.wy - P.wy) < core && P.inv <= 0 && !cfg.god) die('whirl');
    }
  }

  // Bekçi: tur sonundaki geniş alanda kızağın önünde süzülür, ateş eder, avcı salar.
  // Alan bitene kadar indirilemezse kaçar; yol her durumda açılır.
  const BOSS_NAMES = ['GÖZCÜ', 'BUZ ÖRÜMCEĞİ', 'FIRTINA KARTALI', 'BUZ KALESİ', 'KUZEY KRALI', 'BUZ YILANI', 'KRİSTAL GÖZ', 'KAR DEVİ', 'GÖLGE KUZGUN', 'BUZULUN TANRISI'];
  function mkEnt(type, x, wy, hard, o) {
    const sz = SIZE[type], e = { type: type, x: x, wy: wy, vx: 0, hw: sz[0], hh: sz[1], hp: NEWHP[type] || 1, cd: 0.8, rate: 1, hard: hard, flash: 0,
      ph: Math.random() * 6.28, ang: 0, dead: false, armed: true, up: true, sub: 0 };
    if (o) for (const q in o) e[q] = o[q];
    ents.push(e); return e;
  }
  function bossUpdate(e, dt, playing) {
    if (!playing) return false;
    if (!e.on) {
      e.on = true; e.scr = 18; e.onT = G.fly; G.boss = e; G.bossIntro = { t: 0, k: e.kind || 0 }; A.play('bossIn'); G.shake = Math.max(G.shake, 6);
      e.cd = Math.max(e.cd, 2.2); e.cd2 = Math.max(e.cd2, 3); e.cd3 = Math.max(e.cd3, 6);      // giriş sinematiği sırasında ateş etmez
      e.maxHp = e.hp = Math.round(e.baseHp * (1 + 0.06 * G.power + 0.08 * G.wing));      // can: silah gücüne ve dronlara göre katsayı
      tutHint('boss'); vib(60);
    }
    if (e.flee || P.wy > e.arenaEnd) {
      if (!e.flee) { e.flee = true; pop(W / 2, P.wy + 220, 'BEKÇİ KAÇTI', '#ff8f80'); clearUltis(); if (window.META) metaNote(META.on('bossFlee', { kind: e.kind })); e.lg = null; e.ult = null; e.ulti = 0; e.lunge = 0; }
      e.scr -= 240 * dt;
      if (e.scr < -36) { e.dead = true; G.boss = null; }
    } else {
      let scrT = 120;
      if (e.lg) {      // atılım: hızla kızağın üstüne iner, sonra geri çekilir
        const g = e.lg; g.t += dt;
        const ph = g.t < 0.65 ? g.t / 0.65 : g.t < 0.8 ? 1 : g.t < 1.55 ? 1 - (g.t - 0.8) / 0.75 : 0;
        e.lunge = ph; scrT = 120 + (PSY - 6 - 120) * ph;
        if (g.t >= 1.55) { e.lg = null; e.lunge = 0; }
      }
      e.scr += (scrT - e.scr) * Math.min(1, dt * (e.lg ? 10 : 1.4));
    }
    e.wy = P.wy + PSY - e.scr;
    const t = terrain(e.wy, T2);
    const swayX = W / 2 + Math.sin(G.t * 0.9 + e.ph) * (e.kind === 5 ? 110 : 84);
    if (e.ult) { /* özel saldırı boyunca bekçi yerinde durur: kaçış alanı sabit kalsın */ }
    else if (e.lg) e.x = clamp(approach(e.x, e.lg.lx, 520 * dt), t.L + 30, t.R - 30);      // atılımda hedef: başlangıçtaki kızak konumu
    else if (e.tx != null) { e.tx = approach(e.tx, swayX, 22 * dt); e.x = clamp(e.tx, t.L + 46, t.R - 46); }      // kuzgun ışınlandıktan sonra yavaşça yörüngesine döner
    else e.x = clamp(swayX, t.L + 46, t.R - 46);
    if (e.flee) return false;
    e.armorOpen = Math.max(0, (e.armorOpen || 0) - dt);
    e.cd -= dt; e.cd2 -= dt; e.cd3 -= dt;
    const base = Math.atan2(PSY - e.scr, P.x - e.x), rage = e.hp < e.maxHp * 0.4 ? 1.35 : 1, tier = Math.floor(G.sec / BOSS_EVERY);
    const shoot = (a, v) => orbs.push({ x: e.x, wy: e.wy - 12, vx: Math.cos(a) * v, vy: P.speed - Math.sin(a) * v });
    e.spin = (e.spin || 0) + dt * (e.kind === 1 ? 2.6 : 1.2) * rage;
    if (e.lg && e.lg.ring && !e.lg.shot && e.lg.t >= 0.65) { e.lg.shot = true; for (let q = 0; q < 12; q++) shoot(q * Math.PI / 6 + e.spin, 150 * e.hard); A.play('orb'); }
    // --- özel saldırı (ulti): şarj, sonra bekçiye özgü büyük saldırı
    if (!e.ult && e.cd3 <= 0 && e.scr > 70 && !e.lg) {
      const uk = e.kind === 9 ? [0, 4, 6, 5][(e.uc = ((e.uc || 0) + 1) % 4)] : e.kind;
      e.ult = { k: uk, t: 0, fired: false, dur: uk === 8 ? 2.8 : uk === 4 ? 1.4 : 1.1 };
      if (uk === 0) e.x = clamp(e.x, (t.L + t.R) / 2 - 18, (t.L + t.R) / 2 + 18);      // radar: bekçi ortalanır, iki yanda eşit kaçış alanı
      pop(W / 2, P.wy + 200, ULTI_NAMES[e.kind], '#ff8f80'); A.play('warn'); G.shake = Math.max(G.shake, 3);
    }
    if (e.ult) {
      const u = e.ult; u.t += dt; e.ulti = clamp(u.t / 0.9, 0, 1);
      if (u.t >= 0.9 && !u.fired) { u.fired = true; ultiFire(e, u, t, shoot, rage, tier); }
      if (u.fired) ultiTick(e, u, t, shoot, rage);
      if (u.t >= 0.9 + u.dur) { e.ult = null; e.ulti = 0; e.armorOpen = 1.8; e.tx = e.x; e.cd3 = Math.max(4.2, 7.5 - 0.3 * tier) / rage; }      // sonra yörüngesine yumuşakça döner
    }
    if (e.cd <= 0 && e.scr > 70 && !e.ult) {
      const v = 135 * e.hard, k = e.kind === 4 ? Math.floor(G.t / 4) % 4 : e.kind === 9 ? 5 + Math.floor(G.t / 4) % 4 : e.kind;      // 5. ve 10. bekçi önceki desenleri sırayla dener
      if (k === 0) {      // Gözcü: oyuncuya yelpaze
        const n = e.hard > 1.2 ? 5 : 3;
        for (let i = 0; i < n; i++) shoot(base + (i - (n - 1) / 2) * 0.3, v);
        e.cd = 1.9 / e.hard / rage;
      } else if (k === 1) {      // Örümcek: dönen çift spiral
        for (let q = 0; q < 2; q++) shoot(Math.PI / 2 + Math.sin(e.spin) * 1.1 + q * 0.5 - 0.25, v * 0.9);
        e.cd = 0.22 / rage;
      } else if (k === 2) {      // Kartal: geniş yaylım + nişanlı ikili
        if ((e.burst = ((e.burst || 0) + 1) % 3) === 0) { for (let i = 0; i < 11; i++) shoot(Math.PI / 2 + (i - 5) * 0.2, v * 0.85); e.cd = 1.4 / rage; }
        else { shoot(base - 0.06, v * 1.25); shoot(base + 0.06, v * 1.25); e.cd = 0.45 / rage; }
      } else if (k === 3) {      // Kale: aşağı yarım halka dalgası, her seferinde kayık
        const off = (e.wave = ((e.wave || 0) + 1) % 2) * 0.13;
        for (let i = 0; i <= 12; i++) shoot(0.13 + off + i * (Math.PI - 0.26) / 12 - 0.065, v * 0.75);
        e.cd = 1.5 / e.hard / rage;
      } else if (k === 5) {      // Buz Yılanı: birbirine dolanan iki dalgalı akış
        const sw = Math.sin(e.spin * 1.6) * 0.75;
        shoot(Math.PI / 2 + sw - 0.18, v * 0.95); shoot(Math.PI / 2 - sw + 0.18, v * 0.95);
        e.cd = 0.17 / rage;
      } else if (k === 6) {      // Kristal Göz: dönen altı kollu sarmal, arada hızlı nişanlı üçlü
        if ((e.burst = ((e.burst || 0) + 1) % 8) === 0) { for (let q = -1; q <= 1; q++) shoot(base + q * 0.05, v * 1.4); e.cd = 0.5 / rage; }
        else { for (let q = 0; q < 6; q++) shoot(e.spin * 1.3 + q * Math.PI / 3, v * 0.8); e.cd = 0.34 / rage; }
      } else if (k === 7) {      // Kar Devi: havada parçalanan kaya + nişanlı ikili
        if ((e.burst = ((e.burst || 0) + 1) % 3) === 0) {
          orbs.push({ x: e.x, wy: e.wy - 16, vx: (P.x - e.x) * 0.3, vy: P.speed - v * 0.6, big: true, hp: 4, split: 1.05 });
          e.cd = 1.1 / rage;
        } else { shoot(base - 0.08, v * 1.2); shoot(base + 0.08, v * 1.2); e.cd = 0.55 / rage; }
      } else if (k === 8) {      // Gölge Kuzgun: ışınlan, nişanlı beşli, sonra tam halka
        const st = e.burst = ((e.burst || 0) + 1) % 3;
        if (st === 1) {
          for (let q = 0; q < 14; q++) part(e.x + rand(-30, 30), e.wy + rand(-12, 12), rand(-60, 60), P.speed + rand(-40, 40), rand(0.3, 0.6), rand(2, 4), '#9a6bff', true);
          e.tx = rand(t.L + 50, t.R - 50); e.cd = 0.45 / rage;
        } else if (st === 2) { for (let q = -2; q <= 2; q++) shoot(base + q * 0.13, v * 1.1); e.cd = 0.6 / rage; }
        else { for (let q = 0; q < 12; q++) shoot(q * Math.PI / 6 + e.spin, v * 0.7); e.cd = 1.3 / rage; }
      }
      A.play('orb');
    }
    if (e.cd2 <= 0 && e.scr > 70) {
      if (e.kind >= 5) mkEnt('wasp', e.x, e.wy - 22, e.hard, { hp: 1 });      // yeni bekçiler eşekarısı salar
      else ents.push({ type: 'hunter', x: e.x, wy: e.wy - 22, vx: 0, hw: 9, hh: 8, hp: 1, cd: 0, rate: 1, hard: e.hard, flash: 0, ph: G.t, ang: 0, dead: false });
      e.cd2 = 5.5 / e.hard;
    }
    return true;
  }
  // ---- Etap olayları: meteor yağmuru, aurora (çift altın), buz fırtınası
  const meteors = [];
  const EV_NAMES = { meteor: 'METEOR YAĞMURU', aurora: 'AURORA · ÇİFT ALTIN', storm: 'KAR FIRTINASI' };
  function rollEvent(k) {
    G.ev = null;
    if (k < 3 || LV.info(k).boss || Math.random() > 0.32) return;
    const r = Math.random(), kind = r < 0.4 ? 'meteor' : r < 0.7 ? 'aurora' : 'storm';
    G.ev = { k: kind, t: 0, dur: kind === 'meteor' ? 14 : kind === 'aurora' ? 20 : 15, sp: 0, gustT: 0, on: false };
  }
  const evOn = (k) => G.ev && G.ev.on && G.ev.k === k;
  function updateEvent(dt) {
    const ev = G.ev;
    if (ev) {
      ev.t += dt;
      if (!ev.on && ev.t >= 3) { ev.on = true; pop(W / 2, P.wy + 230, EV_NAMES[ev.k] + '!', ev.k === 'aurora' ? '#7dffb0' : '#ff8f80'); A.play(ev.k === 'aurora' ? 'extraLife' : 'blastReady'); }
      if (ev.on && ev.t >= 3 + ev.dur) { G.ev = null; pop(W / 2, P.wy + 200, 'olay bitti', '#ffe9b8'); }
      else if (ev.on) {
        if (ev.k === 'meteor' && (ev.sp -= dt) <= 0) {
          ev.sp = 0.75 - 0.25 * Math.min(1, ev.t / 14);
          const wy = P.wy + rand(130, 420), tt = terrain(wy, T2);
          if (tt.R - tt.L > 50) meteors.push({ x: rand(tt.L + 14, tt.R - 14), wy: wy, h: 1, r: rand(9, 16), rot: rand(0, 6), hp: 2, fall: 1 / rand(1.2, 1.6) });
        }
        if (ev.k === 'storm' && (ev.gustT -= dt) <= 0) { ev.gustT = rand(3, 4.5); G.gust = { dir: Math.random() < 0.5 ? -1 : 1, t: 1.5 }; }
      }
    }
    for (let i = meteors.length - 1; i >= 0; i--) {
      const m = meteors[i]; m.h -= m.fall * dt; m.rot += dt * 2;
      const ay = m.wy + m.h * 380;      // görünen dünya konumu (yükseklik yukarıda gösterilir)
      if (m.h <= 0) {      // çarpma
        boom(m.x, m.wy, 18 + m.r, ['#ffffff', '#ffd27a', '#ff8a5a', '#9fd3e6'], 110 + m.r * 4); G.shake = Math.max(G.shake, 3 + m.r * 0.2); A.play('explode', { x: m.x }); vib(20);
        if (G.mode === 'playing' && P.inv <= 0 && !cfg.god && Math.hypot(P.x - m.x, P.wy - m.wy) < m.r + 20) die('crash');
        meteors.splice(i, 1); continue;
      }
      if (G.mode !== 'playing') continue;
      for (let j = shots.length - 1; j >= 0; j--) {
        const sh = shots[j];
        if (Math.abs(sh.x - m.x) < m.r + 4 && Math.abs(sh.wy - ay) < m.r + 8) {
          if (!(sh.pierce > 0)) shots.splice(j, 1); else sh.pierce--;
          if (--m.hp <= 0) {
            boom(m.x, ay, 14 + m.r, ['#ffffff', '#cfeaff', '#ffb070'], 120); addScore(PTS.meteor); codexKill('meteor'); pop(m.x, ay + 10, '+' + PTS.meteor); A.play('shatter', { x: m.x });
            G.combo++; G.comboT = 1.6; if (window.META) metaNote(META.on('kill', { type: 'meteor', stage: G.sec, byShot: true }));
            meteors.splice(i, 1);
          } else boom(sh.x, sh.wy, 5, ['#ffffff', '#ffd27a'], 60);
          break;
        }
      }
    }
    if (meteors.length > 40) meteors.splice(0, meteors.length - 40);
  }
  function drawEvent() {
    for (let i = 0; i < meteors.length; i++) {      // önce gölgeler, sonra meteorlar
      const m = meteors[i], ty = sy(m.wy);
      if (ty < -40 || ty > H + 40) continue;
      if (window.FOES && FOES.drawMeteorShadow) FOES.drawMeteorShadow(ctx, m.x, ty, m.r, 1 - m.h);
      else { ctx.fillStyle = 'rgba(0,0,0,' + (0.35 * (1 - m.h)) + ')'; ctx.beginPath(); ctx.ellipse(m.x, ty, m.r * (0.5 + 0.5 * (1 - m.h)), m.r * 0.5, 0, 0, 6.3); ctx.fill(); }
    }
    for (let i = 0; i < meteors.length; i++) {
      const m = meteors[i], y = sy(m.wy + m.h * 380);
      if (y < -60 || y > H + 40) continue;
      if (G.mode === 'playing') codexSee('meteor');
      if (window.FOES && FOES.drawMeteor) FOES.drawMeteor(ctx, m, m.x, y, G.t);
      else { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(m.x, y, m.r * 2.4, '255,150,70', 0.6); ctx.restore(); ctx.fillStyle = '#6b5a4a'; ctx.beginPath(); ctx.arc(m.x, y, m.r, 0, 6.3); ctx.fill(); }
    }
    if (evOn('aurora')) {      // gökyüzünde dalgalanan ışık şeritleri
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let q = 0; q < 3; q++) {
        const g = ctx.createLinearGradient(0, 20 + q * 40, 0, 120 + q * 40);
        g.addColorStop(0, 'rgba(' + (q === 1 ? '180,120,255' : '90,255,170') + ',0)'); g.addColorStop(0.5, 'rgba(' + (q === 1 ? '180,120,255' : '90,255,170') + ',0.16)'); g.addColorStop(1, 'rgba(90,255,170,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-10, 20 + q * 40);
        for (let x = -10; x <= W + 10; x += 20) ctx.lineTo(x, 20 + q * 40 + Math.sin(x * 0.02 + G.t * (0.7 + q * 0.2) + q) * 18);
        for (let x = W + 10; x >= -10; x -= 20) ctx.lineTo(x, 120 + q * 40 + Math.sin(x * 0.02 + G.t * (0.7 + q * 0.2) + q + 1) * 18);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
  }
  // ---- Ara bekçiler (6., 16., 26… etap ortası): daha küçük, tek özel saldırılı
  const MINI_NAMES = ['BUZ GÖZCÜSÜ', 'KUTUP KALAMARI', 'KIRAĞI ŞAHİNİ'];
  function updateMini(dt) {
    for (let i = 0; i < ents.length; i++) {
      const e = ents[i];
      if (e.type !== 'mini' || e.dead) continue;
      const y = sy(e.wy);
      if (!e.on) {
        if (y < -40 || G.mode !== 'playing') continue;
        e.on = true; e.scr = -40; e.life = 18; e.mk = Math.floor(G.sec / 10) % 3; e.cd = 1.4; e.cd3 = 5; e.spin = 0;
        e.maxHp = e.hp = Math.round((70 + 18 * Math.floor(G.sec / 10)) * (1 + 0.08 * G.power + 0.1 * G.wing));
        pop(W / 2, P.wy + 240, 'ARA BEKÇİ · ' + MINI_NAMES[e.mk], '#ffcf8a'); A.play('warn'); vib(40);
      }
      if (G.mode !== 'playing') continue;
      e.life -= dt; e.cd -= dt; e.cd3 -= dt;
      if (e.life <= 0) { e.scr -= 220 * dt; if (e.scr < -40) { e.dead = true; pop(W / 2, P.wy + 200, 'ARA BEKÇİ KAÇTI', '#ff8f80'); } }
      else if (e.dash) { const g = e.dash; g.t += dt; const ph = g.t < 0.6 ? g.t / 0.6 : g.t < 0.75 ? 1 : g.t < 1.35 ? 1 - (g.t - 0.75) / 0.6 : 0; e.lunge = ph; e.scr += (150 + (PSY - 10 - 150) * ph - e.scr) * Math.min(1, dt * 12); e.x = approach(e.x, g.lx, 560 * dt); if (g.t >= 1.35) { e.dash = null; e.lunge = 0; } }
      else e.scr += ((e.mk === 0 ? 150 + 140 * clamp((e.walk || 0) / 5, 0, 1) : 150) - e.scr) * Math.min(1, dt * 1.6);      // kıyı kulesi: 5 sn kıyı boyunca aşağı yürür
      e.wy = P.wy + PSY - e.scr;
      const t = terrain(e.wy, T2);
      if (e.mk === 0) {      // kıyı kulesi: karada yürür (en çok 5 sn), durur, lazeri kilitler, sonra karşı kıyıya sıçrar
        if (!e.side) e.side = Math.random() < 0.5 ? -1 : 1;
        e.land = true;
        const tx = clamp(e.side < 0 ? t.L - 16 : t.R + 16, 14, W - 14);      // karada, kıyı çizgisinin hemen dışında
        if (e.hop !== undefined && e.hop < 1) {
          e.hop = Math.min(1, e.hop + dt * 1.6); e.lunge = Math.sin(e.hop * Math.PI) * 0.8;
          if (e.hopX0 === undefined) e.hopX0 = e.x;
          e.x = e.hopX0 + (tx - e.hopX0) * e.hop;
          if (e.hop >= 1) { e.hopX0 = undefined; e.lunge = 0; }
        } else if (!e.ult) { e.walk = (e.walk || 0) + dt; e.x = approach(e.x, tx, 160 * dt); }
      } else if (!e.dash && !e.ult) e.x = clamp(W / 2 + Math.sin(G.t * (e.mk === 2 ? 1.9 : 1.1) + e.ph) * (e.mk === 2 ? 105 : 70), t.L + 28, t.R - 28);
      if (e.life <= 0 || e.scr < 60) continue;
      const base = Math.atan2(PSY - e.scr, P.x - e.x);
      const shoot = (a, v) => orbs.push({ x: e.x, wy: e.wy - 8, vx: Math.cos(a) * v, vy: P.speed - Math.sin(a) * v });
      e.spin += dt * 2.2;
      if (e.ult) {      // özel saldırı şarjı
        e.ult.t += dt; e.ulti = clamp(e.ult.t / 0.8, 0, 1);
        if (e.ult.t >= 0.8 && !e.ult.f) {
          e.ult.f = true;
          if (e.mk === 0) { lasers.push({ e: e, ang: base, sweep: 0, warn: 1.8, lock: 0.8, dur: 0.45, len: 560, w: 6, t: 0, track: true, col: '120,190,255' }); }      // 1 sn izler, 0,8 sn kilitli bekler (kaç!), sonra ateş
          else if (e.mk === 1) { for (let q = 0; q < 10; q++) shoot(q * 0.628 + e.spin, 120 * e.hard); for (let q = 0; q < 2; q++) mkEnt('shard', e.x + (q ? 14 : -14), e.wy, e.hard, { vx: q ? 90 : -90 }); A.play('orb'); }
          else { e.dash = { t: 0, lx: P.x }; A.play('bigExplode'); }
        }
        if (e.ult.t >= (e.mk === 0 ? 3.2 : 1.6)) { e.ult = null; e.ulti = 0; e.cd3 = 5.5; if (e.mk === 0) { e.side = -e.side; e.hop = 0; e.walk = 0; A.play('shatter'); } }      // kıyı kulesi karşı kıyıya atlar
        continue;
      }
      if (e.mk === 0 ? (e.walk || 0) >= 5 && !(e.hop < 1) : e.cd3 <= 0) { e.ult = { t: 0, f: false }; pop(e.x, e.wy + 30, e.mk === 0 ? 'KİLİTLENİYOR' : e.mk === 1 ? 'MÜREKKEP HALKASI' : 'DALIŞ', '#ff8f80'); continue; }
      if (e.cd <= 0) {
        const v = 125 * e.hard;
        if (e.mk === 0) { for (let q = 0; q < 3; q++) shoot(e.spin * 1.4 + q * 2.094, v); e.cd = 0.8; }
        else if (e.mk === 1) { for (let q = -1; q <= 1; q++) shoot(base + q * 0.2, v * 1.1); e.cd = 1.3; }
        else { for (let q = -3; q <= 3; q++) shoot(Math.PI / 2 + q * 0.17, v * 0.9); e.cd = 1.5; }
        A.play('orb');
      }
    }
  }
  // ---- Öğretici: ilk oyunda kısa ipuçları
  // Öğretici: her özellik ilk kez görüldüğünde oyun durur, kısa bir kart çıkar, DEVAM ET ile sürer
  const TIPS = {
    move: { t: 'UÇUŞ', ic: 'move', d: IS_TOUCH ? ['Parmağını sağa sola sürükle: dümen.', 'Yukarı it: hızlan · aşağı çek: yavaşla.', 'Ateş otomatik.'] : ['← → ile dümen, ↑ ↓ ile hız.', 'Boşluk ya da tık: ateş.', 'Fareyle de uçabilirsin.'] },
    fuel: { t: 'GÖREVİN', ic: 'fuel', d: ['Kargoyu kanyonun sonundaki Ana Üs\'e taşı.', 'Alttaki çubuk geminin kendi yakıtı: biterse düşersin.'] },
    vent: { t: 'YAKIT İSTASYONU', ic: 'fuel', d: ['Üstünden ne kadar yavaş geçersen', 'o kadar çok yakıt alırsın.'] },
    enemy: { t: 'DÜŞMANLAR', ic: 'enemy', d: ['Ateş et ya da kaç. Çarpmak bir gemiye mal olur.', 'Art arda vuruşlar KOMBO çarpanı verir.'] },
    pw: { t: 'GÜÇLENDİRME', ic: 'pw', d: ['Dönen kutular güç verir: silah, kalkan,', 'mıknatıs, dron ve dahası. Hepsi KARTLAR\'da.'] },
    coin: { t: 'ALTIN', ic: 'coin', d: ['Altınla mağazadan gemi ve pilot alırsın,', 'kaldığın etaptan devam edebilirsin.'] },
    blast: { t: 'PATLAMA', ic: 'blast', d: IS_TOUCH ? ['PATLAMA düğmesine dokun ya da basılı tut,', 'bırakınca şarjlı patlama ateşler.'] : ['Ateşi basılı tut, şarj olsun;', 'bırakınca patlama ateşler. Her geminin patlaması farklı.'] },
    nuke: { t: 'BUZ FIRTINASI', ic: 'nuke', d: [IS_TOUCH ? 'FIRTINA düğmesi' : 'X ya da sağ tık:', 'ekrandaki bütün düşmanları ve mermileri siler. 60 sn dolum.'] },
    gate: { t: 'FENER', ic: 'gate', d: ['Her fener yoldaki bir karakol ve kayıt noktası.', '100. etap Ana Üs: oraya varınca görev biter.'] },
    boss: { t: 'BEKÇİ!', ic: 'boss', d: ['Her 10 etapta bir bekçi gelir.', 'Kırmızı uyarılar özel saldırıdır: yeşil alana kaç.'] }
  };
  const PW_TIP = { pw: ['SİLAH GÜÇLENDİ', 'Her turuncu kutu silahını bir kademe büyütür:', 'hızlı atış, çift, üçlü, seken ve delici mermi.'], sh: ['KALKAN', 'Bir darbeyi emer.', 'Kırılınca kısa süre dokunulmaz olursun.'], wing: ['YARDIMCI DRONLAR', 'İki yanında uçup güdümlü füze atarlar.', 'Değdikleri güçlendirmeyi de toplarlar.'],
    mag: ['MIKNATIS', 'Yakındaki altın ve kutuları sana çeker.', 'Üç kademe; her kademede menzil artar.'], wd: ['RÜZGÂR KALKANI', 'Ölene kadar rüzgâr seni itemez.', ''], sk: ['SÜZÜLME MOTORU', 'Kıyıya çarpınca bir kez üstünden süzülürsün.', 'Karada 5 saniyeden fazla kalma!'],
    tm: ['ZAMAN YAVAŞLADI', '4 saniye düşmanlar ve mermiler yavaş.', 'Sen normal hızdasın.'], gh: ['HAYALET', '6 saniye kıyılardan geçebilirsin.', ''], x2: ['ÇİFT PUAN', '10 saniye tüm puanlar iki kat.', ''], fu: ['YAKIT DOLUMU', 'Deposu anında doldurur.', ''] };
  for (const k in PW_TIP) TIPS['pw_' + k] = { t: PW_TIP[k][0], ic: 'pwk', d: PW_TIP[k].slice(1).filter(Boolean) };
  const tipSeen = (function () { try { return JSON.parse(store('bg_tips') || '{}') || {}; } catch (_) { return {}; } })();
  function tutHint(k) {
    if (!TIPS[k] || tipSeen[k] || G.mode !== 'playing' || cfg.auto) return;
    if (k !== 'boss' && G.fly - (G.lastTipFly || -99) < 9) return;      // kartlar arasında en az 9 sn uçuş
    G.lastTipFly = G.fly;
    tipSeen[k] = 1; store('bg_tips', JSON.stringify(tipSeen));
    G.mode = 'tip'; G.tipK = k; G.tipT = 0; mouse.down = false; A.pause && A.play('blastReady');
  }
  function tipClose() {
    if (G.mode !== 'tip' || G.tipT < 0.35) return;
    G.mode = 'playing'; G.tipK = null; P.fireCd = 0.15; A.play('click');
    if (mouse.active) lockPointer();
  }
  const TIP_BTN = { x: 70, y: 412, w: 220, h: 44 };
  function tipIcon(tp, cx, cy, sc) {      // ipucunun kendi simgesi (sc: ölçek)
    ctx.save(); ctx.translate(cx, cy); ctx.scale(sc, sc); ctx.strokeStyle = '#ffe9b8'; ctx.fillStyle = '#ffe9b8'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const ic = tp.ic;
    if (ic === 'pwk') { ctx.restore(); const cc = CODEX.find((q) => q.k === G.tipK); if (cc) codexPortrait(cc, cx, cy, 2.4 * sc, G.t); ctx.save(); ctx.translate(cx, cy); ctx.scale(sc, sc); }
    else if (ic === 'move') { ctx.beginPath(); ctx.moveTo(-20, 0); ctx.lineTo(20, 0); ctx.moveTo(-14, -6); ctx.lineTo(-20, 0); ctx.lineTo(-14, 6); ctx.moveTo(14, -6); ctx.lineTo(20, 0); ctx.lineTo(14, 6); ctx.moveTo(0, -18); ctx.lineTo(0, 18); ctx.moveTo(-6, -12); ctx.lineTo(0, -18); ctx.lineTo(6, -12); ctx.stroke(); }
    else if (ic === 'fuel') { ctx.beginPath(); ctx.moveTo(0, -18); ctx.bezierCurveTo(14, -2, 12, 14, 0, 14); ctx.bezierCurveTo(-12, 14, -14, -2, 0, -18); ctx.stroke(); ctx.fillStyle = '#ffba68'; ctx.beginPath(); ctx.arc(0, 6, 5, 0, 6.3); ctx.fill(); }
    else if (ic === 'enemy') { ctx.beginPath(); ctx.arc(0, 0, 13, 0, 6.3); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(0, -8); ctx.moveTo(0, 8); ctx.lineTo(0, 20); ctx.moveTo(-20, 0); ctx.lineTo(-8, 0); ctx.moveTo(8, 0); ctx.lineTo(20, 0); ctx.stroke(); }
    else if (ic === 'pw') { ctx.rotate(G.t * 1.6); ctx.fillStyle = '#ff7a1f'; ctx.beginPath(); ctx.roundRect(-12, -12, 24, 24, 5); ctx.fill(); ctx.strokeStyle = '#fff1dc'; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.fillRect(-2, -8, 4, 16); ctx.fillRect(-8, -2, 16, 4); }
    else if (ic === 'coin') { ctx.restore(); coinIcon(cx, cy, 13 * sc, Math.abs(Math.cos(G.t * 3)) * 0.65 + 0.35); ctx.save(); ctx.translate(cx, cy); ctx.scale(sc, sc); }
    else if (ic === 'blast') { for (let q = -2; q <= 2; q++) { const an = -Math.PI / 2 + q * 0.3; ctx.beginPath(); ctx.moveTo(Math.cos(an) * 4, 10 + Math.sin(an) * 4); ctx.lineTo(Math.cos(an) * 22, 10 + Math.sin(an) * 22); ctx.stroke(); } }
    else if (ic === 'nuke') { ctx.beginPath(); ctx.arc(0, 0, 4, 0, 6.3); ctx.fill(); for (let q = 0; q < 3; q++) { const an = q * 2.094 - Math.PI / 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 18, an - 0.45, an + 0.45); ctx.closePath(); ctx.fill(); } }
    else if (ic === 'gate') { ctx.fillRect(-3, -16, 6, 30); ctx.beginPath(); ctx.arc(0, -18, 5, 0, 6.3); ctx.fill(); ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(0, -18, 16, '255,220,140', 0.7); ctx.restore(); }
    else { ctx.beginPath(); ctx.moveTo(-18, -8); ctx.lineTo(-8, -14); ctx.lineTo(8, -14); ctx.lineTo(18, -8); ctx.lineTo(12, 10); ctx.lineTo(0, 16); ctx.lineTo(-12, 10); ctx.closePath(); ctx.stroke(); ctx.fillStyle = '#ff6a5a'; ctx.beginPath(); ctx.arc(-6, -3, 3, 0, 6.3); ctx.arc(6, -3, 3, 0, 6.3); ctx.fill(); }
    ctx.restore();
  }
  function tipWrap(str, maxW, font) {      // paragrafı balon genişliğine göre satırlara böl
    ctx.font = font;
    const out = []; let cur = '';
    for (const w of str.split(' ')) {
      const n = cur ? cur + ' ' + w : w;
      if (cur && ctx.measureText(n).width > maxW) { out.push(cur); cur = w; } else cur = n;
    }
    if (cur) out.push(cur);
    return out;
  }
  // İpucu kartı: pilot NOVA solda, konuşma balonunda başlık + açıklama, altta DEVAM ET.
  // Dokunma alanı (10-input: 36,206,288,266) ve TIP_BTN değişmedi.
  function drawTip() {
    const tp = TIPS[G.tipK]; if (!tp) return;
    const T = G.tipT, a = Math.min(1, T * 6);
    dim(0.6 * a);
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(8,18,30,0.9)'; ctx.beginPath(); ctx.roundRect(36, 206, 288, 266, 16); ctx.fill();
    ctx.strokeStyle = 'rgba(255,207,138,0.55)'; ctx.lineWidth = 1.4; ctx.stroke();
    // balon ölçüleri ve metin
    const ts = txtScale(), bx = 124, bw = 192, pad = 12, fs = 14.5 * ts, lh = 18 * ts;
    const bf = '600 ' + fs + 'px ' + FONT;
    const lines = tipWrap((window.I18N ? tp.d.map((l) => I18N.t(l)) : tp.d).join(' '), bw - pad * 2, bf);
    const bh = 46 * ts + lines.length * lh + 8;
    const by = Math.max(218, 314 - bh / 2), ay = clamp(by + bh / 2 + 4, 262, 352);
    // NOVA portresi (pop girişi)
    const pk = Math.min(1, T / 0.25), ps = pk < 1 ? 0.55 + 0.45 * pk + 0.18 * Math.sin(Math.PI * pk) : 1;
    ctx.save(); ctx.translate(78, ay); ctx.scale(ps, ps);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(0, 0, 50, '255,190,110', 0.28); ctx.restore();
    if (window.COS) COS.drawAvatar(ctx, 0, 0, 0, 34, G.t);
    ctx.strokeStyle = '#ffcf8a'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(0, 0, 35.5, 0, 6.3); ctx.stroke();
    ctx.fillStyle = '#ff8a2a'; ctx.beginPath(); ctx.roundRect(-25, 30, 50, 17, 6); ctx.fill();
    ctx.strokeStyle = '#0b111b'; ctx.lineWidth = 1.6; ctx.stroke();
    text('NOVA', 0, 43, 13, '#ffffff', 'center', 700);
    ctx.restore();
    // konuşma balonu: kuyruğun ucundan büyüyerek açılır
    const bk = Math.min(1, Math.max(0, (T - 0.05) / 0.2)), bs = 0.8 + 0.2 * bk + 0.06 * Math.sin(Math.PI * bk);
    const tx = bx - 14, ty = ay + 2;
    ctx.save(); ctx.globalAlpha = a * (0.35 + 0.65 * bk); ctx.translate(tx, ty); ctx.scale(bs, bs); ctx.translate(-tx, -ty);
    const bubble = () => {
      ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 14);
      ctx.moveTo(bx + 1, ay - 12); ctx.lineTo(tx, ty); ctx.lineTo(bx + 1, ay + 6);
    };
    ctx.save(); ctx.translate(3, 4); bubble(); ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fill(); ctx.restore();      // çizgi roman gölgesi
    bubble(); ctx.fillStyle = '#f6f9ff'; ctx.fill('nonzero');
    ctx.strokeStyle = '#0b111b'; ctx.lineWidth = 2.6; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(bx + 1.6, ay - 10.5); ctx.lineTo(bx + 1.6, ay + 4.5); ctx.strokeStyle = '#f6f9ff'; ctx.lineWidth = 3; ctx.stroke();      // kuyruk ile balon birleşimi
    // başlık
    ctx.font = '700 ' + (20 * ts) + 'px ' + FONT; ctx.textAlign = 'left';
    const tw = ctx.measureText(tp.t).width, tmax = bw - pad - 34;
    if (tw > tmax) ctx.font = '700 ' + (20 * ts * tmax / tw) + 'px ' + FONT;
    ctx.fillStyle = G.tipK === 'boss' ? '#c4202e' : '#d2541a'; ctx.fillText(tp.t, bx + pad, by + 27 * ts);
    ctx.fillStyle = 'rgba(11,17,27,0.14)'; ctx.fillRect(bx + pad, by + 35 * ts, bw - pad * 2, 1.5);
    // açıklama: 0.4 sn'de daktilo gibi açılır
    const total = lines.reduce((n, l) => n + l.length, 0);
    let left = T >= 0.4 ? total : Math.floor(total * T / 0.4);
    ctx.font = bf; ctx.fillStyle = '#16263a';
    for (let i = 0; i < lines.length && left > 0; i++) {
      ctx.fillText(lines[i].slice(0, left), bx + pad, by + 46 * ts + 8 + i * lh);
      left -= lines[i].length;
    }
    // köşe rozeti: ipucunun kendi simgesi
    const ix = bx + bw - 12, iy = by + 10;
    ctx.fillStyle = '#10233a'; ctx.beginPath(); ctx.arc(ix, iy, 18, 0, 6.3); ctx.fill();
    ctx.strokeStyle = '#0b111b'; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.strokeStyle = '#ffcf8a'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(ix, iy, 16, 0, 6.3); ctx.stroke();
    ctx.save(); ctx.beginPath(); ctx.arc(ix, iy, 16, 0, 6.3); ctx.clip(); tipIcon(tp, ix, iy, 0.55); ctx.restore();
    ctx.restore();
    button(TIP_BTN, 'DEVAM ET', null, true, true);
    ctx.restore();
  }
