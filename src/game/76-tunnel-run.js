  // ---- TÜNEL KOŞUSU: solucan deliğinden girilen 14 sn'lik mini bölüm (10. etaptan sonra her 10 etapta bir)
  // Kamera geminin arkasında; tünel ekrana akar. Gemi tünel duvarında dairesel döner (sağ/sol), halkalardan geçer.
  const TUN = { TIME: 14, END: 1.6, FAR: 14, CY: 236, OY: 150, R: 235, RING: 0.72, HALF: 0.27, TURN: 2.8 };
  const TUN_SHIP_R = TUN.R * TUN.RING;      // z=1'de geminin duvardan uzaklığı (px)
  const tunWrap = (a) => { a = (a + Math.PI) % (Math.PI * 2); if (a < 0) a += Math.PI * 2; return a - Math.PI; };

  // ---- kozmik sis: yumuşak bulut sprite'ları (bir kez üretilir), renk başına bir tane
  let cosmicFogArt = null;
  function cosmicFog() {
    if (cosmicFogArt) return cosmicFogArt;
    const cols = ['110,150,255', '160,115,245', '90,205,225', '230,200,255'];
    cosmicFogArt = cols.map((col, ci) => {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const x = c.getContext('2d');
      for (let i = 0; i < 16; i++) {      // üst üste binen yumuşak lekeler: düzensiz bulut
        const h1 = hash(i * 9.1 + ci * 31), h2 = hash(i * 4.7 + ci * 17), h3 = hash(i * 2.3 + ci * 5);
        const bx = 64 + (h1 - 0.5) * 60, by = 64 + (h2 - 0.5) * 44, r = 18 + h3 * 30;
        const g = x.createRadialGradient(bx, by, 0, bx, by, r);
        g.addColorStop(0, 'rgba(255,255,255,' + (0.18 + h3 * 0.2).toFixed(3) + ')'); g.addColorStop(1, 'rgba(255,255,255,0)');
        x.fillStyle = g; x.fillRect(0, 0, 128, 128);
      }
      x.globalCompositeOperation = 'source-in'; x.fillStyle = 'rgb(' + col + ')'; x.fillRect(0, 0, 128, 128);
      return c;
    });
    return cosmicFogArt;
  }

  // Ortak kozmik tünel: (vx,vy) kaçış noktası; derinlik ölçeği s'de halka merkezi vy + oy*s, yarıçap R*s.
  // Duvarlarda sis kümeleri yakına akar ve tünel çevresinde kayar; uzakta yıldızlar, kaçış noktasında sıcak çekirdek.
  function drawCosmicTunnel(vx, vy, oy, R, speed, x0, y0, w, h) {
    const TAU = Math.PI * 2, t = G.t, low = G.lowFx || G.set?.lowq;
    let g = ctx.createRadialGradient(vx, vy, 0, vx, vy, Math.max(w, h) * 0.9);
    g.addColorStop(0, '#1b2346'); g.addColorStop(0.18, '#0d1330'); g.addColorStop(0.55, '#060a1c'); g.addColorStop(1, '#020309');
    ctx.fillStyle = g; ctx.fillRect(x0, y0, w, h);
    // uzak yıldızlar: kaçış noktası çevresinde, hafif göz kırpma
    for (let i = 0; i < 70; i++) {
      const a = hash(i * 1.7) * TAU, r = 8 + hash(i * 5.3) ** 1.6 * 150, tw = 0.35 + 0.65 * Math.abs(Math.sin(t * (0.6 + hash(i) * 1.4) + i));
      ctx.fillStyle = 'rgba(225,235,255,' + (0.18 + 0.5 * tw * hash(i * 2.9)).toFixed(3) + ')';
      const sz = hash(i * 8.1) > 0.92 ? 1.6 : 0.9;
      ctx.fillRect(vx + Math.cos(a) * r - sz / 2, vy + Math.sin(a) * r * 0.9 - sz / 2, sz, sz);
    }
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    // kaçış noktası: sıcak beyaz çekirdek ve mor hale
    g = ctx.createRadialGradient(vx, vy, 0, vx, vy, 120);
    g.addColorStop(0, 'rgba(255,245,235,0.55)'); g.addColorStop(0.12, 'rgba(190,170,255,0.25)'); g.addColorStop(0.5, 'rgba(90,80,200,0.08)'); g.addColorStop(1, 'rgba(40,40,140,0)');
    ctx.fillStyle = g; ctx.fillRect(vx - 120, vy - 120, 240, 240);
    // sis duvarları: uzaktan yakına akar, çevrede kayar, yakına gelince söner (merkez açık kalır)
    const art = cosmicFog(), N = low ? 34 : 60;
    for (let i = 0; i < N; i++) {
      const u = (hash(i * 3.7) + t * speed * 0.075) % 1, z = 0.75 + (1 - u) * 13, s = 1 / z;
      const dir = i % 3 === 0 ? -0.7 : 1;
      const a = hash(i * 1.3) * TAU + t * 0.22 * dir + u * 0.9;
      const rr = R * (0.88 + 0.3 * hash(i * 5.1));
      const x = vx + Math.cos(a) * rr * s, y = vy + oy * s + Math.sin(a) * rr * 0.9 * s;
      const size = (120 + 110 * hash(i * 6.7)) * s;
      const al = 0.34 * Math.pow(Math.sin(u * Math.PI), 1.3);
      if (al < 0.01 || size < 2) continue;
      ctx.globalAlpha = al;
      ctx.save(); ctx.translate(x, y); ctx.rotate(a + t * 0.15 * dir);
      ctx.drawImage(art[i % art.length], -size, -size * 0.7, size * 2, size * 1.4);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    // kaburgalar: çok ince, uzakta sise karışan halkalar (yapıyı belli eder, göze batmaz)
    const step = 1.25, phase = (t * speed * 1.0) % step;
    for (let z = 14 - phase; z > 0.7; z -= step) {
      const s = 1 / z, fog = Math.max(0, 1 - z / 14), near = Math.min(1, (z - 0.7) / 0.9);
      ctx.strokeStyle = 'rgba(170,200,255,' + (0.02 + 0.12 * fog * fog * near).toFixed(3) + ')';
      ctx.lineWidth = 0.5 + 1.2 * s;
      ctx.beginPath(); ctx.ellipse(vx, vy + oy * s, R * s, R * 0.9 * s, 0, 0, TAU); ctx.stroke();
    }
    // hız tozu: duvara yakın, yakına gelince ince çizgiye uzar
    ctx.lineCap = 'round';
    for (let i = 0; i < (low ? 26 : 48); i++) {
      const u = (hash(i * 7.9) + t * speed * 0.11 * (0.8 + hash(i * 2.2) * 0.5)) % 1, z = 0.6 + (1 - u) * 13;
      const a = hash(i * 4.4) * TAU + t * 0.22, rr = R * (0.6 + 0.38 * hash(i * 9.9));
      const s0 = 1 / (z + 0.45), s1 = 1 / z;
      ctx.strokeStyle = 'rgba(215,230,255,' + (0.55 * u).toFixed(3) + ')'; ctx.lineWidth = 0.5 + s1 * 0.9;
      ctx.beginPath();
      ctx.moveTo(vx + Math.cos(a) * rr * s0, vy + oy * s0 + Math.sin(a) * rr * 0.9 * s0);
      ctx.lineTo(vx + Math.cos(a) * rr * s1, vy + oy * s1 + Math.sin(a) * rr * 0.9 * s1);
      ctx.stroke();
    }
    ctx.restore();
  }

  function startTunnel() {
    G.tunnel = { time: TUN.TIME, end: TUN.END, gates: [], spawn: 0.9, ga: Math.PI / 2, th: Math.PI / 2, n: 0, combo: 0, best: 0, passed: 0, total: 0,
      earned: 0, pops: [], flash: 0, speed: 6.2, bank: 0 };
    P.x = W / 2; mouse.mx = 0; touch.dx = 0;
    A.stopEngine(); A.setWind(0); A.setWeaponCharge(0);
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) { G.wormhole = WORMHOLE_DURATION; A.play('warp'); }
  }

  const tunPos = (a, s, r) => [W / 2 + Math.cos(a) * r * s, TUN.CY + TUN.OY * s + Math.sin(a) * r * 0.9 * s];

  function updateTunnel(dt) {
    const tn = G.tunnel;
    const axis = pad.ax || Number(!!keys.right) - Number(!!keys.left);
    let turn = 0;      // + = ekranda sağa (altta saat yönü tersi)
    if (touch.on && !cfg.auto) {
      const move = clamp(touch.dx * 1.15, -420 * dt, 420 * dt);
      turn = move / TUN_SHIP_R; touch.dx -= move / 1.15;
    } else if (mouse.active && !cfg.auto) {
      turn = mouse.mx / TUN_SHIP_R * 1.2 + axis * TUN.TURN * dt; mouse.mx = 0;
    } else if (cfg.auto) {
      const next = tn.gates.find((g) => !g.done);
      if (next) turn = clamp(-tunWrap(next.ga - tn.th) * 6, -TUN.TURN, TUN.TURN) * dt;
    } else turn = axis * TUN.TURN * dt;
    tn.th = tunWrap(tn.th - turn);
    tn.bank = approach(tn.bank, clamp(turn / Math.max(dt, 1e-3) / TUN.TURN, -1, 1), dt * 6);
    tn.flash = Math.max(0, tn.flash - dt * 3);
    for (let i = tn.pops.length - 1; i >= 0; i--) if ((tn.pops[i].t += dt) > 0.8) tn.pops.splice(i, 1);

    if (tn.time > 0) {
      tn.time = Math.max(0, tn.time - dt);
      tn.speed = 6.2 + 3 * (1 - tn.time / TUN.TIME);      // giderek hızlanır
      if ((tn.spawn -= dt) <= 0 && tn.time > 1.4) {
        tn.spawn = 0.72 - 0.18 * (1 - tn.time / TUN.TIME);
        tn.ga = tunWrap(tn.ga + rand(-1.0, 1.0));      // tünel çevresinde dolaşan sıra
        tn.n++; tn.total++;
        tn.gates.push({ z: TUN.FAR, ga: tn.ga, gold: tn.n % 6 === 0, done: false, ok: false });
      }
    }
    for (let i = tn.gates.length - 1; i >= 0; i--) {
      const g = tn.gates[i];
      g.z -= tn.speed * dt;
      if (!g.done && g.z <= 1) {
        g.done = true;
        const [px] = tunPos(g.ga, 1, TUN_SHIP_R);
        if (Math.abs(tunWrap(g.ga - tn.th)) < TUN.HALF) {
          g.ok = true; tn.passed++; tn.combo = Math.min(5, tn.combo + 1); tn.best = Math.max(tn.best, tn.combo);
          const val = (g.gold ? 15 : 5) * tn.combo;
          tn.earned += val; G.coins += val; store('bg_coins', String(G.coins));
          tn.pops.push({ s: '+' + val, ga: g.ga, gold: true, t: 0 });
          tn.flash = g.gold ? 1 : 0.55;
          A.play('ring', { x: px, pitch: Math.pow(1.122, tn.combo - 1) * (g.gold ? 1.5 : 1) }); if (g.gold) A.play('bigCoin', { x: px });
        } else {
          tn.combo = 0;
          tn.pops.push({ s: 'KAÇTI', ga: g.ga, gold: false, t: 0 }); A.play('miss', { x: px });
        }
      }
      if (g.z < 0.3) tn.gates.splice(i, 1);
    }
    if (tn.time <= 0 && !tn.gates.length) {
      tn.end -= dt;
      if (tn.end <= 0) {
        G.tunnel = null;
        P.x = W / 2; mouse.mx = 0; touch.dx = 0;
        setBanner(G.sec);
        cloudPush();
      }
    }
  }

  function drawTunnel() {
    const tn = G.tunnel, cx = W / 2;
    drawCosmicTunnel(cx, TUN.CY, TUN.OY, TUN.R, tn.speed, 0, 0, W, H);

    // halkalar (kapılar): tünel duvarına teğet, geminin yörüngesinde; uzaktan yakına
    ctx.save(); ctx.lineCap = 'round';
    const gates = tn.gates.slice().sort((a, b) => b.z - a.z);
    for (const gt of gates) {
      const s = 1 / gt.z, [x, y] = tunPos(gt.ga, s, TUN_SHIP_R);
      const hw = TUN.HALF * TUN_SHIP_R * s, hh = hw * 0.78;
      const a = clamp((TUN.FAR - gt.z) / 4, 0, 1) * (gt.done ? clamp(gt.z / 0.9, 0, 1) : 1);
      const col = gt.gold ? '255,214,130' : gt.done && !gt.ok ? '255,125,115' : '175,228,255';
      ctx.save(); ctx.translate(x, y); ctx.rotate(gt.ga - Math.PI / 2);
      ctx.globalCompositeOperation = 'lighter';
      const gl = ctx.createRadialGradient(0, 0, 0, 0, 0, hw * 1.5);
      gl.addColorStop(0, 'rgba(' + col + ',' + (0.07 * a).toFixed(3) + ')'); gl.addColorStop(1, 'rgba(' + col + ',0)');
      ctx.fillStyle = gl; ctx.fillRect(-hw * 1.5, -hw * 1.5, hw * 3, hw * 3);
      ctx.strokeStyle = 'rgba(' + col + ',' + (0.85 * a).toFixed(3) + ')'; ctx.lineWidth = Math.max(0.8, 2.2 * s);
      ctx.beginPath(); ctx.roundRect(-hw, -hh, hw * 2, hh * 2, 6 * s); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.45 * a).toFixed(3) + ')'; ctx.lineWidth = Math.max(0.5, 0.7 * s);
      ctx.beginPath(); ctx.roundRect(-hw + 3 * s, -hh + 3 * s, hw * 2 - 6 * s, hh * 2 - 6 * s, 4 * s); ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
      if (!gt.done && s > 0.12) { ctx.globalAlpha = a; vaultCoin(0, 0, (gt.gold ? 9 : 6.5) * s, 0.3 + 0.7 * Math.abs(Math.cos(G.t * 6 + gt.ga * 3))); ctx.globalAlpha = 1; }
      ctx.restore();
    }
    ctx.restore();

    // gemi: duvarda, burnu tünel merkezine dönük; dönüşte hafif yatış
    const [sx, sy0] = tunPos(tn.th, 1, TUN_SHIP_R), rot = tn.th - Math.PI / 2;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    let g = ctx.createRadialGradient(sx, sy0, 0, sx, sy0, 34);
    g.addColorStop(0, 'rgba(170,220,255,0.32)'); g.addColorStop(1, 'rgba(120,180,255,0)');
    ctx.fillStyle = g; ctx.fillRect(sx - 34, sy0 - 34, 68, 68);
    if (tn.flash > 0) {
      g = ctx.createRadialGradient(sx, sy0, 0, sx, sy0, 70);
      g.addColorStop(0, 'rgba(255,225,150,' + (0.3 * tn.flash).toFixed(3) + ')'); g.addColorStop(1, 'rgba(255,200,120,0)');
      ctx.fillStyle = g; ctx.fillRect(sx - 70, sy0 - 70, 140, 140);
    }
    ctx.restore();
    ctx.save(); ctx.translate(sx, sy0); ctx.rotate(rot); ctx.scale(1.3 * (1 - Math.abs(tn.bank) * 0.18), 1.3);
    if (window.COS) COS.drawSled(ctx, G.sled, 0, G.t);
    ctx.restore();

    for (const p of tn.pops) {
      const k = p.t / 0.8, [px, py] = tunPos(p.ga, 1, TUN_SHIP_R * (0.78 - k * 0.15));
      ctx.globalAlpha = 1 - k;
      text(p.s, px, py, p.gold ? 18 : 13, p.gold ? '#ffd95a' : 'rgba(255,150,140,0.9)', 'center', 800);
    }
    ctx.globalAlpha = 1;

    g = ctx.createRadialGradient(cx, H * 0.5, H * 0.3, cx, H * 0.5, H * 0.8);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.55)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);      // kenar karartması

    // sade arayüz
    text('TÜNEL KOŞUSU', cx, 46, 22, '#eef6ff', 'center', 700);
    text(tn.time > 0 ? Math.ceil(tn.time) + ' SN' : 'BİTTİ', cx, 68, 12, 'rgba(190,215,240,0.8)', 'center', 600);
    if (tn.combo > 1) text('×' + tn.combo, W - 62, 46, 20, '#ffd95a', 'right', 800);
    text('+' + tn.earned, cx, H - 22, 20, '#ffda72', 'center', 800);
    if (tn.time <= 0 && !tn.gates.length) {
      ctx.fillStyle = 'rgba(4,10,20,0.72)'; ctx.beginPath(); ctx.roundRect(cx - 120, 196, 240, 96, 14); ctx.fill();
      ctx.strokeStyle = 'rgba(170,225,255,0.35)'; ctx.lineWidth = 1; ctx.stroke();
      text(tn.passed + ' / ' + tn.total + ' HALKA', cx, 232, 20, '#ffffff', 'center', 700);
      text('+' + tn.earned + ' ALTIN', cx, 266, 18, '#ffd95a', 'center', 800);
    }
    iconBtn({ x: W - 50, y: 22, w: 32, h: 32 }, () => {
      ctx.fillStyle = '#eef4ff'; ctx.fillRect(-5, -6, 3, 12); ctx.fillRect(2, -6, 3, 12);
    }, false);
  }
