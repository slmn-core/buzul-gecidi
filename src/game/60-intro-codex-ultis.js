  // ---- Açılış: çizgi roman, ilk açılışta bir kez; ardından eğitim uçuşu
  const INTRO_SKIP = { x: W - 86, y: H - 46, w: 76, h: 32 };
  // çizgi roman ses efektleri: [zaman (sn), ses]
  const INTRO_SFX = [[0.05, 'click'], [0.6, 'gate'], [4.0, 'click'], [5.35, 'deny'], [6.15, 'deny'], [6.85, 'deny'], [7.0, 'freeze'], [8.0, 'click'], [8.7, 'vent'], [12.0, 'click'],
    [12.7, 'blastReady'], [16.0, 'click'], [16.3, 'start'], [16.9, 'blast'], [20.0, 'click'], [20.6, 'orb'], [21.4, 'orb'], [22.7, 'shatter'], [22.75, 'bigExplode'], [23.3, 'lapDone']];
  let introMusic = null;
  function startIntroMusic() {
    if (G.mode !== 'intro') return;
    if (!introMusic) {
      introMusic = new Audio('assets/kar-fenerleri.mp3');
      introMusic.loop = true;
    }
    syncIntroMusic();
  }
  function syncIntroMusic() {
    if (!introMusic) return;
    introMusic.volume = clamp(G.set.music, 0, 1) * 0.36;
    introMusic.muted = muted;
    if (document.hidden || G.mode !== 'intro') introMusic.pause();
    else if (introMusic.paused) introMusic.play().catch(() => {});
  }
  function stopIntroMusic() {
    if (!introMusic) return;
    introMusic.pause();
    introMusic = null;
  }
  function introSfx() {
    G.introSi = G.introSi || 0;
    while (G.introSi < INTRO_SFX.length && INTRO_SFX[G.introSi][0] <= G.introT) {
      const ev = INTRO_SFX[G.introSi++];
      if (G.introT - ev[0] < 0.35) A.play(ev[1]);      // atlanan panellerin sesleri birikip çalmasın
    }
  }
  function introEnd() {
    stopIntroMusic();
    store('bg_intro', '1');
    G.introT = 0; startGame(0); G.banner.b = 'Eğitim Uçuşu'; G.banner.t = 0;
  }
  function introTap(p) {
    if (!G.gestured) { G.gestured = true; A.init && A.init(); A.resume(); return; }      // ilk dokunuş yalnız sesi açar
    if (inBtn(p, INTRO_SKIP) || !window.INTRO) { introEnd(); return; }
    const nt = INTRO.nextPanelTime(G.introT);
    if (nt == null || nt >= INTRO.duration) introEnd(); else G.introT = nt;
  }
  function drawIntro() {
    ctx.fillStyle = '#04080f'; ctx.fillRect(0, 0, W, H);
    let done = true;
    try { if (window.INTRO) done = INTRO.draw(ctx, G.introT, { W: W, H: H, FONT: FONT, text: text, COS: window.COS }); } catch (_) { done = true; }
    if (done) { introEnd(); return; }
    ctx.fillStyle = 'rgba(8,18,30,0.75)'; ctx.beginPath(); ctx.roundRect(INTRO_SKIP.x, INTRO_SKIP.y, INTRO_SKIP.w, INTRO_SKIP.h, 16); ctx.fill();
    ctx.strokeStyle = 'rgba(255,233,184,0.5)'; ctx.lineWidth = 1.2; ctx.stroke();
    text('ATLA ›', INTRO_SKIP.x + INTRO_SKIP.w / 2, INTRO_SKIP.y + 21, 13, '#ffe9b8', 'center', 700);
    text(!G.gestured ? (IS_TOUCH ? 'sesi açmak için dokun' : 'sesi açmak için tıkla') : 'Sonraki panel için tıkla veya dokun', 16, H - 25, 11, 'rgba(255,233,184,0.6)', 'left', 500);
  }
  // ---- Koleksiyon (bestiyer): karşılaşılan her düşman kart olarak açılır
  const CODEX = [
    { k: 'mine', n: 'BUZ MAYINI', c: 'SU', d: 'Suyun üstünde salınan donmuş patlayıcı. Ateşle ya da uzak dur.', hp: 1, atk: 1, spd: 1, dng: 1, pts: 30, from: 1 },
    { k: 'boat', n: 'DEVRİYE BOTU', c: 'SU', d: 'Kıyıdan kıyıya gider; 5. etaptan sonra aşağı doğru ateş eder.', hp: 1, atk: 2, spd: 2, dng: 2, pts: 60, from: 1 },
    { k: 'skim', n: 'SÜZÜLEN DRON', c: 'HAVA', d: 'Ekranı yanlamasına geçer; 25. etaptan sonra mermi bırakır.', hp: 1, atk: 2, spd: 4, dng: 2, pts: 100, from: 2 },
    { k: 'hunter', n: 'AVCI', c: 'HAVA', d: 'Hizana kayıp üstüne gelir; 15. etaptan sonra nişan alır.', hp: 1, atk: 3, spd: 3, dng: 3, pts: 120, from: 5 },
    { k: 'turret', n: 'GÖZCÜ KULESİ', c: 'YAPI', d: 'Nehir ortasındaki zırhlı kule; namlusu seni izler, yaylım atar.', hp: 2, atk: 3, spd: 1, dng: 3, pts: 150, from: 3 },
    { k: 'ice', n: 'BUZ BARİYERİ', c: 'YAPI', d: 'Geçidi kapatan buz blokları. Ateşle kır, çarparsan dağılırsın.', hp: 1, atk: 0, spd: 0, dng: 2, pts: 10, from: 2 },
    { k: 'beam', n: 'IŞIK ÇİTİ', c: 'YAPI', d: 'Aralıklarla yanan ışın. Söndüğünde geç ya da uçtaki kuleyi vur.', hp: 0, atk: 4, spd: 0, dng: 3, pts: 80, from: 8 },
    { k: 'whirl', n: 'GİRDAP', c: 'DOĞA', d: 'Seni içine çeker. Kenarından güçlü dümenle sıyrıl.', hp: 0, atk: 3, spd: 0, dng: 3, pts: 0, from: 4 },
    { k: 'wasp', n: 'BUZ EŞEKARISI', c: 'HAVA', d: 'Zikzak çizerek iner, üçlü yelpaze atar.', hp: 2, atk: 3, spd: 4, dng: 3, pts: 140, from: 51 },
    { k: 'sub', n: 'DENİZALTI', c: 'SU', d: 'Dalınca vurulmaz; yüzeye çıkınca etrafına halka atar.', hp: 3, atk: 4, spd: 2, dng: 4, pts: 180, from: 54 },
    { k: 'crystal', n: 'KRİSTAL ÇEKİRDEK', c: 'HAVA', d: 'Dönen artı ateşi; vurulunca üç parçaya bölünür.', hp: 3, atk: 3, spd: 1, dng: 3, pts: 160, from: 61 },
    { k: 'shard', n: 'KIRIK KRİSTAL', c: 'HAVA', d: 'Çekirdekten kopan parça; kısa süre sonra sana yönelir.', hp: 1, atk: 2, spd: 4, dng: 2, pts: 25, from: 61 },
    { k: 'mortar', n: 'HAVAN BOTU', c: 'SU', d: 'Gideceğin yere mermi yağdırır; kırmızı hedef işaretini izle.', hp: 4, atk: 5, spd: 1, dng: 4, pts: 200, from: 66 },
    { k: 'meteor', n: 'METEOR', c: 'DOĞA', d: 'Meteor yağmurunda düşer; gölgesi büyüdükçe yaklaşır. Vurulabilir.', hp: 2, atk: 4, spd: 3, dng: 3, pts: 150, from: 4 },
    { k: 'mini0', n: 'BUZ GÖZCÜSÜ', c: 'ARA BEKÇİ · KARA', d: 'Kıyıdaki kristal kule. Dönen namlular ve uzun kilitlenmeli lazer; sonra karşı kıyıya sıçrar.', hp: 70, atk: 4, spd: 1, dng: 4, pts: 800, from: 6 },
    { k: 'mini1', n: 'KUTUP KALAMARI', c: 'ARA BEKÇİ · SU', d: 'Nişanlı üçlü ve mürekkep halkası; halkayla birlikte kristal parçaları salar.', hp: 88, atk: 4, spd: 2, dng: 4, pts: 800, from: 16 },
    { k: 'mini2', n: 'KIRAĞI ŞAHİNİ', c: 'ARA BEKÇİ · HAVA', d: 'Hızlı salınır, tüy yaylımı atar ve üstüne dalış yapar.', hp: 106, atk: 4, spd: 5, dng: 4, pts: 800, from: 26 },
    { k: 'boss0', n: 'GÖZCÜ', c: 'BEKÇİ', d: 'Zırhlı gözetleme gemisi. Yelpaze ateşi; özel: Radar Süpürmesi.', hp: 200, atk: 3, spd: 2, dng: 3, pts: 2500, from: 10 },
    { k: 'boss1', n: 'BUZ ÖRÜMCEĞİ', c: 'BEKÇİ', d: 'Kristal karınlı dev örümcek. Çift spiral; özel: Örümcek Atılımı.', hp: 310, atk: 4, spd: 3, dng: 4, pts: 2500, from: 20 },
    { k: 'boss2', n: 'FIRTINA KARTALI', c: 'BEKÇİ', d: 'Beyaz enseli kutup kartalı. Geniş yaylım atar, fırtına yaklaşınca kanat uçları elektriklenir.', hp: 420, atk: 4, spd: 4, dng: 4, pts: 2500, from: 30 },
    { k: 'boss3', n: 'BUZ KALESİ', c: 'BEKÇİ', d: 'Yüzen taş kale. Yarım halka dalgası; özel: Bombardıman.', hp: 530, atk: 5, spd: 1, dng: 4, pts: 2500, from: 40 },
    { k: 'boss4', n: 'KUZEY KRALI', c: 'BEKÇİ', d: 'Rün halkalı hükümdar. Önceki desenleri sırayla; özel: Don Dalgası.', hp: 640, atk: 5, spd: 3, dng: 5, pts: 2500, from: 50 },
    { k: 'boss5', n: 'BUZ YILANI', c: 'BEKÇİ', d: 'Sudan yükselen deniz yılanı. Dolanan akışlar; özel: Kuyruk Süpürmesi.', hp: 750, atk: 4, spd: 3, dng: 4, pts: 2500, from: 60 },
    { k: 'boss6', n: 'KRİSTAL GÖZ', c: 'BEKÇİ', d: 'Kristal halkalı dev göz. Altı kollu sarmal; özel: Ölüm Bakışı.', hp: 860, atk: 5, spd: 2, dng: 5, pts: 2500, from: 70 },
    { k: 'boss7', n: 'KAR DEVİ', c: 'BEKÇİ', d: 'Kaya fırlatan buz devi. Parçalanan kaya; özel: Yer Sarsıntısı.', hp: 970, atk: 5, spd: 2, dng: 5, pts: 2500, from: 80 },
    { k: 'boss8', n: 'GÖLGE KUZGUN', c: 'BEKÇİ', d: 'Işınlanan gölge kuş. Nişanlı beşli ve halka; özel: Karanlık.', hp: 1080, atk: 5, spd: 5, dng: 5, pts: 2500, from: 90 },
    { k: 'boss9', n: 'BUZULUN TANRISI', c: 'BEKÇİ', d: 'Buzulun efendisi. Bütün desenler sırayla; özel: Yargı.', hp: 1190, atk: 5, spd: 4, dng: 5, pts: 2500, from: 100 }
  ];
  const PW_CARDS = [
    ['pw', 'GÜÇLENDİRME', 'Silahı yükseltir. 16. kademede füze yağmuru başlatır.'],
    ['sh', 'KALKAN', 'Bir darbeyi emer.'], ['wing', 'YARDIMCI DRONLAR', 'İki yardımcı dron güdümlü füze atar. 3 kademe.'],
    ['mag', 'MIKNATIS', 'Yakındaki altını ve kartları çeker. 3 kademe.'], ['wd', 'RÜZGÂR KALKANI', 'Can kaybedene kadar rüzgârı engeller.'],
    ['sk', 'SÜZÜLME MOTORU', 'Kıyıyı bir kez aşmanı sağlar. Karada süre 5 sn.'], ['tm', 'ZAMAN YAVAŞLATMA', '4 sn düşmanlar ve mermiler yavaşlar.'],
    ['gh', 'HAYALET', '6 sn kıyılardan geçebilirsin.'], ['x2', 'ÇİFT PUAN', '10 sn tüm puanlar iki kat.'], ['fu', 'YAKIT DOLUMU', 'Yakıtı anında doldurur.']
  ];
  for (const p of PW_CARDS) CODEX.push({ k: 'pw_' + p[0], n: p[1], c: 'GÜÇLENDİRME', d: p[2], hp: 0, atk: 0, spd: 0, dng: 0, pts: 0, from: 1, power: true });
  const FORT_POWER_CARDS = [
    ['dd', 'AĞIR MERMİ', 'Gemi ve drona kart başına en az 1 hasar ekler. Turda en fazla 4 kart.'],
    ['multi', 'ÜÇLÜ NAMLU', 'İlk kart çift, ikinci kart üçlü atış açar.'],
    ['drone2', 'KANAT DRONU', 'İlk kart sol dronu, ikinci kart sağ dronu açar. Üçüncü kart ikisini güçlendirir.'],
    ['turret', 'NÖBET TARETİ', 'Taret kurar ve yükseltir. Sol taret 5 olunca sağ açılır.'],
    ['assist', 'TAKVİYE ÇAĞRISI', 'Rastgele bir pilot gelir ve özel saldırısını bir kez yapar. Her 5. sıradaki kartın takviye olma şansı %0,5.'],
    ['goldShot', fmodName('goldShot'), 'Topladığında yakındaki buzları çatlatıp savurur. Bekçinin zayıf noktasını 4 sn açar.'],
    ['goldBoss', fmodName('goldBoss'), 'Üstte birikir. Sayaca dokununca geminin hizasında 3 normal buza kadar kırar.']
  ];
  for (const [key, n, d] of FORT_POWER_CARDS) {
    CODEX.push({ k: 'fort_' + key, n, c: 'BUZ ÜSSÜ’NE ÖZEL', d, power: true, fortPower: key });
  }
  const CDX = (function () { try { const v = JSON.parse(store('bg_codex') || '{}'); return { seen: v.seen || {}, kills: v.kills || {} }; } catch (_) { return { seen: {}, kills: {} }; } })();
  let cdxDirty = 0;
  function cdxSave() { store('bg_codex', JSON.stringify(CDX)); cdxDirty = 0; }
  function codexSee(k) { if (CDX.seen[k]) return; CDX.seen[k] = G.sec + 1; cdxSave(); toast({ kind: 'k', title: 'YENİ KART · ' + ((CODEX.find((c) => c.k === k) || {}).n || k), sub: 'Koleksiyona eklendi', reward: 0, t: 0 }); A.play('blastReady'); }
  function codexKill(k) { CDX.kills[k] = (CDX.kills[k] || 0) + 1; if (++cdxDirty >= 10) cdxSave(); }
  const cdxKey = (e) => e.type === 'boss' ? 'boss' + (e.kind || 0) : e.type === 'mini' ? 'mini' + (e.mk || 0) : e.type;
  const ULTI_NAMES = ['RADAR SÜPÜRMESİ', 'ÖRÜMCEK ATILIMI', 'FIRTINA', 'BOMBARDIMAN', 'DON DALGASI', 'KUYRUK SÜPÜRMESİ', 'ÖLÜM BAKIŞI', 'YER SARSINTISI', 'KARANLIK', 'YARGI'];
  function clearUltis() { lasers.length = 0; novas.length = 0; walls.length = 0; G.gust = null; G.dark = 0; }
  function startLunge(e, ring) { e.lg = { t: 0, lx: P.x, ring: !!ring, shot: false }; A.play('bigExplode'); }
  function novaCast(e, th, gaps) {      // don dalgası: halkada iki-üç açıklık var, oradan geçilir
    const ga = [], base = Math.atan2(P.wy - e.wy, P.x - e.x) + rand(-0.6, 0.6);      // bir açıklık hep sana yakın
    for (let q = 0; q < gaps; q++) ga.push(base + q * 6.283 / gaps);
    novas.push({ x: e.x, wy: e.wy, r: 14, v: 190, th: th, gaps: ga, gw: 1.0, life: 3 });
  }
  function ultiFire(e, u, t, shoot, rage, tier) {
    const k = u.k;
    if (k === 0) {      // Gözcü: radar ışını arenayı bir uçtan öbürüne süpürür
      const dir = (e.sw = !e.sw) ? 1 : -1;
      lasers.push({ e: e, ang: Math.PI / 2 + dir * 0.15, sweep: -dir * 0.3 / 1.8, warn: 1.0, dur: 1.8, len: 640, w: 7, t: 0, col: '255,90,90', wedge: 0.15, safe: true });      // ±8,6°: senin hizanda ~115 px'lik şerit; iki yanı güvenli      // dar bir dilimi süpürür: dilimin dışı güvenli, uyarıda dilim gösterilir
      u.dur = 2.4;
    } else if (k === 1) {      // Örümcek: atılım, dipte halka
      startLunge(e, true); u.dur = 1.4;
    } else if (k === 2) {      // Kartal: fırtına + tüy yağmuru
      const dir = Math.random() < 0.5 ? -1 : 1;
      G.gust = { dir: dir, t: 1.5 };
      for (let q = 0; q < 9; q++) orbs.push({ x: rand(t.L + 10, t.R - 10), wy: P.wy + 540 + q * 2, vx: dir * 45, vy: P.speed - 150 - q * 16 });      // tüyler art arda iner
      u.dur = 2.8;
    } else if (k === 3) {      // Kale: bombardıman + buz duvarı
      for (let q = 0; q < 6; q++) { const T = 1.1 + q * 0.12; shells.push({ sx: e.x, swy: e.wy, x: clamp(P.x + rand(-70, 70), 16, W - 16), wy: P.wy + P.speed * T + rand(-40, 40), t: T, T: T }); }
      const wy = P.wy + 210, tt = terrain(wy, T2), cnt = Math.floor((tt.R - tt.L - 6) / 20), x0 = tt.L + (tt.R - tt.L - (cnt - 1) * 20) / 2;
      for (let b = 0; b < cnt; b++) mkEnt('ice', x0 + b * 20, wy, e.hard, { hp: 2 });
      u.dur = 1.8;
    } else if (k === 4) {      // Kral: don dalgası (ikinci dalga ultiTick'te)
      novaCast(e, 9, 2); u.n2 = true; u.dur = 2.2;
    } else if (k === 5) {      // Yılan: kuyruk süpürmesi, tek geçit
      const tt = terrain(e.wy - 70, T2);
      walls.push({ wy: e.wy - 70, L: tt.L, R: tt.R, gx: rand(tt.L + 50, tt.R - 50), gw: 78, v: 115, life: 6 });
      u.dur = 1.2;
    } else if (k === 6) {      // Göz: bakış ışını kızağı izler, kilitlenir, ateşler
      lasers.push({ e: e, ang: Math.PI / 2, sweep: 0, warn: 1.0, dur: 0.6, len: 640, w: 9, t: 0, track: true, col: '255,120,220' });
      u.dur = 1.8;
    } else if (k === 7) {      // Dev: yer sarsıntısı, kaya yağmuru, dalga
      G.shake = 12; novaCast(e, 7, 3);
      for (let q = 0; q < 7; q++) orbs.push({ x: rand(t.L + 20, t.R - 20), wy: P.wy + 545 + q * 2, vx: rand(-20, 20), vy: P.speed - 120 - q * 20, big: true, hp: 4 });
      u.dur = 2.4;
    } else if (k === 8) {      // Kuzgun: karanlık; ışınlanıp nişan alır, sonunda dalar (ultiTick)
      G.dark = 2.8; u.dur = 2.8;
    }
  }
  function ultiTick(e, u, t, shoot, rage) {
    const k = u.k, ft = u.t - 0.9;      // ateşlemeden bu yana geçen süre
    if (k === 4 && u.n2 && ft > 0.7) { u.n2 = false; novaCast(e, 9, 2); }
    if (k === 8) {
      const base = Math.atan2(PSY - e.scr, P.x - e.x);
      if (!u.s1 && ft > 0.7) { u.s1 = true; e.tx = rand(t.L + 50, t.R - 50); for (let q = -1; q <= 1; q++) shoot(base + q * 0.12, 160 * e.hard); A.play('orb'); }
      if (!u.s2 && ft > 1.4) { u.s2 = true; e.tx = rand(t.L + 50, t.R - 50); for (let q = -1; q <= 1; q++) shoot(base + q * 0.12, 160 * e.hard); A.play('orb'); }
      if (!u.s3 && ft > 1.9) { u.s3 = true; startLunge(e, false); }
    }
  }
  function updateUltis(dt) {
    G.dark = Math.max(0, (G.dark || 0) - dt);
    const live = P.inv <= 0 && !cfg.god && G.mode === 'playing';
    for (let i = lasers.length - 1; i >= 0; i--) {
      const L = lasers[i], e = L.e; L.t += dt;
      if (e.dead || e.flee || L.t > L.warn + L.dur) { lasers.splice(i, 1); continue; }
      const x0 = e.x, y0 = e.scr - 4;
      if (L.track && L.t < L.warn - (L.lock || 0.3)) L.ang = Math.atan2(PSY - y0, P.x - x0);      // kilitlendikten sonra açı sabit: kaçma payı
      if (L.track && !L.lockSnd && L.t >= L.warn - (L.lock || 0.3)) { L.lockSnd = true; A.play('blastReady'); }
      else if (L.t >= L.warn) L.ang += L.sweep * dt;
      L.on = L.t >= L.warn;
      if (L.on && live) {      // nokta-doğru parçası uzaklığı
        const cx = Math.cos(L.ang), cy = Math.sin(L.ang), px = P.x - x0, py = PSY - y0, pr = clamp(px * cx + py * cy, 0, L.len);
        if (Math.hypot(px - cx * pr, py - cy * pr) < L.w + 7) die('ulti:IŞINA YAKALANDIN');
      }
    }
    for (let i = novas.length - 1; i >= 0; i--) {
      const n = novas[i]; n.r += n.v * dt; n.life -= dt;
      if (n.life <= 0 || n.r > 560) { novas.splice(i, 1); continue; }
      if (live) {
        const dx = P.x - n.x, dy = P.wy - n.wy, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
        let inGap = false;
        for (let q = 0; q < n.gaps.length; q++) { let da = Math.abs(((a - n.gaps[q]) % 6.283 + 9.425) % 6.283 - 3.1416); if (da < n.gw / 2) inGap = true; }
        if (!inGap && Math.abs(d - n.r) < n.th + 8) die('ulti:DON DALGASINA YAKALANDIN');
      }
    }
    for (let i = walls.length - 1; i >= 0; i--) {
      const w = walls[i]; w.wy -= w.v * dt; w.life -= dt;
      if (w.life <= 0 || w.wy < P.wy - 80) { walls.splice(i, 1); continue; }
      if (live && Math.abs(P.wy - w.wy) < 11 && P.x > w.L && P.x < w.R && Math.abs(P.x - w.gx) > w.gw / 2) die('ulti:KUYRUK SÜPÜRMESİNE ÇARPTIN');
    }
  }
  function drawUltis() {
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (let i = 0; i < lasers.length; i++) {
      const L0 = lasers[i], L = G.set.cb && CB_RED[L0.col] ? Object.assign({}, L0, { col: cbRgb(L0.col) }) : L0;      // renk körü: kırmızı → turuncu-sarı
      const e = L.e, x0 = e.x, y0 = e.scr - 4, x1 = x0 + Math.cos(L.ang) * L.len, y1 = y0 + Math.sin(L.ang) * L.len;
      if (G.set.cb) {      // renk körü: ışın hattının iki yanında kesik beyaz çizgi (şekil ipucu)
        const nx = -Math.sin(L.ang), ny = Math.cos(L.ang), off = (L.on ? L.w * 1.8 : 6) + 2;
        ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.5; ctx.setLineDash([6, 6]); ctx.lineDashOffset = G.t * 40;
        ctx.beginPath(); ctx.moveTo(x0 + nx * off, y0 + ny * off); ctx.lineTo(x1 + nx * off, y1 + ny * off); ctx.moveTo(x0 - nx * off, y0 - ny * off); ctx.lineTo(x1 - nx * off, y1 - ny * off); ctx.stroke(); ctx.restore();
      }
      if (!L.on) {      // uyarı: ince kesik çizgi, gittikçe parlar
        const k = L.t / L.warn, locked = L.track && L.t >= L.warn - (L.lock || 0.3);
        if (locked) {      // kilitlendi: kırmızı, sabit, yanıp sönen çizgi + yazı
          const bl = Math.floor(G.t * 12) % 2 ? 1 : 0.55;
          ctx.strokeStyle = 'rgba(' + cbRgb('255,70,70') + ',' + (0.75 * bl) + ')'; ctx.lineWidth = 3; ctx.setLineDash([]);
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
          ctx.globalCompositeOperation = 'source-over'; text('KİLİTLENDİ · KAÇ!', x0 + Math.cos(L.ang) * 90, y0 + Math.sin(L.ang) * 90, 12, '#ff6a6a', 'center', 700); ctx.globalCompositeOperation = 'lighter';
        }
        ctx.strokeStyle = 'rgba(' + L.col + ',' + (0.25 + 0.5 * k) + ')'; ctx.lineWidth = 1.5 + k; ctx.setLineDash([8, 8]); ctx.lineDashOffset = -G.t * 60;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.setLineDash([]);
        glow(x0, y0, 16 + 14 * k, L.col, 0.5 + 0.4 * k);
        if (L.wedge) {      // tehlike dilimi: ışının süpüreceği alan; dışında kal
          const a0 = Math.PI / 2 - L.wedge, a1 = Math.PI / 2 + L.wedge;
          ctx.fillStyle = 'rgba(' + L.col + ',' + (0.08 + 0.1 * k) + ')';
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + Math.cos(a0) * L.len, y0 + Math.sin(a0) * L.len); ctx.lineTo(x0 + Math.cos(a1) * L.len, y0 + Math.sin(a1) * L.len); ctx.closePath(); ctx.fill();
          if (G.set.cb) {      // renk körü: dilimin içi çapraz taralı
            ctx.save(); ctx.clip(); ctx.strokeStyle = 'rgba(255,255,255,' + (0.18 + 0.22 * k) + ')'; ctx.lineWidth = 2;
            ctx.beginPath(); for (let hx = x0 - L.len; hx < x0 + L.len; hx += 14) { ctx.moveTo(hx, y0); ctx.lineTo(hx + L.len, y0 + L.len); } ctx.stroke(); ctx.restore();
          }
          ctx.strokeStyle = 'rgba(' + L.col + ',' + (0.4 + 0.4 * k) + ')'; ctx.lineWidth = 1.2; ctx.setLineDash([4, 6]);
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + Math.cos(a0) * L.len, y0 + Math.sin(a0) * L.len); ctx.moveTo(x0, y0); ctx.lineTo(x0 + Math.cos(a1) * L.len, y0 + Math.sin(a1) * L.len); ctx.stroke(); ctx.setLineDash([]);
          if (L.safe) {      // güvenli alanlar: senin hizanda dilimin dışı yeşil
            const half = Math.tan(L.wedge) * (PSY - y0) + L.w + 6, tt = terrain(P.wy, T2);
            ctx.fillStyle = 'rgba(125,255,176,' + (0.1 + 0.12 * k) + ')';
            if (x0 - half > tt.L) ctx.fillRect(tt.L, PSY - 34, x0 - half - tt.L, 68);
            if (x0 + half < tt.R) ctx.fillRect(x0 + half, PSY - 34, tt.R - (x0 + half), 68);
            ctx.strokeStyle = 'rgba(125,255,176,' + (0.5 + 0.4 * k) + ')'; ctx.lineWidth = 2; ctx.setLineDash([6, 5]);
            ctx.beginPath(); ctx.moveTo(x0 - half, PSY - 34); ctx.lineTo(x0 - half, PSY + 34); ctx.moveTo(x0 + half, PSY - 34); ctx.lineTo(x0 + half, PSY + 34); ctx.stroke(); ctx.setLineDash([]);
            text('GÜVENLİ', Math.max(tt.L + 26, x0 - half - 30), PSY - 40, 10, '#7dffb0', 'center', 700); text('GÜVENLİ', Math.min(tt.R - 26, x0 + half + 30), PSY - 40, 10, '#7dffb0', 'center', 700);
          }
          // yön: ışının başlayacağı kenar kalın, süpürme yönünde akan oklu yay
          const dir = L.sweep < 0 ? -1 : 1, as = L.ang, ae = L.ang + dir * 2 * L.wedge;      // başlangıç ve bitiş açıları
          ctx.strokeStyle = 'rgba(255,255,255,' + (0.5 + 0.5 * k) + ')'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + Math.cos(as) * L.len, y0 + Math.sin(as) * L.len); ctx.stroke();
          for (let rr = 150; rr <= 390; rr += 120) {      // üç yayda akan çizgiler
            const flow = (G.t * 2.5) % 1, segs = 6;
            for (let q = 0; q < segs; q++) {
              const f0 = (q + flow) / segs, f1 = f0 + 0.08; if (f1 > 1) continue;
              ctx.strokeStyle = 'rgba(255,230,200,' + ((0.25 + 0.55 * f0) * (0.5 + 0.5 * k)) + ')'; ctx.lineWidth = 2.5;
              ctx.beginPath(); ctx.arc(x0, y0, rr, as + (ae - as) * f0, as + (ae - as) * f1, dir < 0); ctx.stroke();
            }
            const tipA = ae, tx = x0 + Math.cos(tipA) * rr, ty = y0 + Math.sin(tipA) * rr, tangent = tipA + dir * Math.PI / 2;      // ok ucu
            ctx.fillStyle = 'rgba(255,255,255,' + (0.6 + 0.4 * k) + ')';
            ctx.beginPath(); ctx.moveTo(tx + Math.cos(tangent) * 9, ty + Math.sin(tangent) * 9);
            ctx.lineTo(tx + Math.cos(tangent - 2.5) * 7, ty + Math.sin(tangent - 2.5) * 7); ctx.lineTo(tx + Math.cos(tangent + 2.5) * 7, ty + Math.sin(tangent + 2.5) * 7); ctx.closePath(); ctx.fill();
          }
        }
      } else {
        const fl = 0.8 + 0.2 * Math.sin(G.t * 40);
        ctx.strokeStyle = 'rgba(' + L.col + ',' + (0.35 * fl) + ')'; ctx.lineWidth = L.w * 3.2; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
        ctx.strokeStyle = 'rgba(' + L.col + ',' + (0.9 * fl) + ')'; ctx.lineWidth = L.w * 1.4; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,' + (0.95 * fl) + ')'; ctx.lineWidth = L.w * 0.5; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
        glow(x0, y0, 34, L.col, 0.9);
        if (L.wedge) {      // atış sırasında dilim sınırları görünmeye devam eder
          const a0 = Math.PI / 2 - L.wedge, a1 = Math.PI / 2 + L.wedge;
          ctx.strokeStyle = 'rgba(' + L.col + ',0.35)'; ctx.lineWidth = 1; ctx.setLineDash([4, 6]);
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + Math.cos(a0) * L.len, y0 + Math.sin(a0) * L.len); ctx.moveTo(x0, y0); ctx.lineTo(x0 + Math.cos(a1) * L.len, y0 + Math.sin(a1) * L.len); ctx.stroke(); ctx.setLineDash([]);
        }
      }
    }
    for (let i = 0; i < novas.length; i++) {
      const n = novas[i], y = sy(n.wy), a = Math.min(1, n.life / 0.8);
      for (let w = 0; w < 2; w++) {
        ctx.strokeStyle = w ? 'rgba(255,255,255,' + (0.9 * a) + ')' : 'rgba(150,220,255,' + (0.5 * a) + ')'; ctx.lineWidth = w ? n.th * 0.9 : n.th * 2.6;
        ctx.beginPath();
        for (let q = 0; q < n.gaps.length; q++) {      // açıklıklar arasındaki yaylar (dünya açısı; ekran y ters)
          const a0 = n.gaps[q] + n.gw / 2, a1 = n.gaps[(q + 1) % n.gaps.length] - n.gw / 2 + (q + 1 >= n.gaps.length ? 6.283 : 0);
          ctx.moveTo(n.x + Math.cos(a0) * n.r, y - Math.sin(a0) * n.r);
          for (let s2 = 1; s2 <= 24; s2++) { const an = a0 + (a1 - a0) * s2 / 24; ctx.lineTo(n.x + Math.cos(an) * n.r, y - Math.sin(an) * n.r); }
        }
        ctx.stroke();
      }
      if (G.set.cb) {      // renk körü: halkanın yaylarına kesik koyu-sarı desen (açıklıklar boş kalır)
        ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = 'rgba(40,24,0,' + (0.8 * a) + ')'; ctx.lineWidth = Math.max(1.5, n.th * 0.5); ctx.setLineDash([5, 7]);
        ctx.beginPath();
        for (let q = 0; q < n.gaps.length; q++) {
          const a0 = n.gaps[q] + n.gw / 2, a1 = n.gaps[(q + 1) % n.gaps.length] - n.gw / 2 + (q + 1 >= n.gaps.length ? 6.283 : 0);
          ctx.moveTo(n.x + Math.cos(a0) * n.r, y - Math.sin(a0) * n.r);
          for (let s2 = 1; s2 <= 24; s2++) { const an = a0 + (a1 - a0) * s2 / 24; ctx.lineTo(n.x + Math.cos(an) * n.r, y - Math.sin(an) * n.r); }
        }
        ctx.stroke(); ctx.restore();
      }
    }
    for (let i = 0; i < walls.length; i++) {      // yılan gövdesi: geçit dışında halkalı kuyruk
      const w = walls[i], y = sy(w.wy), bob = Math.sin(G.t * 6) * 2;
      for (let x = w.L + 8; x < w.R - 6; x += 13) {
        if (Math.abs(x - w.gx) < w.gw / 2) continue;
        const yy = y + Math.sin(x * 0.12 + G.t * 7) * 3 + bob;
        glow(x, yy, 12, '120,200,255', 0.35);
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = '#2f6f99'; ctx.beginPath(); ctx.arc(x, yy, 7, 0, 6.3); ctx.fill();
        ctx.fillStyle = '#9fdcff'; ctx.beginPath(); ctx.arc(x - 2, yy - 2, 3.5, 0, 6.3); ctx.fill();
        ctx.strokeStyle = '#0b2538'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x, yy, 7, 0, 6.3); ctx.stroke();
        ctx.globalCompositeOperation = 'lighter';
      }
      ctx.strokeStyle = 'rgba(125,255,176,0.8)'; ctx.lineWidth = 2; ctx.setLineDash([5, 5]);      // geçit işareti
      ctx.beginPath(); ctx.moveTo(w.gx - w.gw / 2, y - 12); ctx.lineTo(w.gx - w.gw / 2, y + 12); ctx.moveTo(w.gx + w.gw / 2, y - 12); ctx.lineTo(w.gx + w.gw / 2, y + 12); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.restore();
    if (G.dark > 0) {      // kuzgunun karanlığı: yalnız kızağın çevresi görünür
      const a = Math.min(1, G.dark * 2, (2.8 - G.dark) * 2.5) * 0.93;
      const g = ctx.createRadialGradient(P.x, PSY, 60, P.x, PSY, 170);
      g.addColorStop(0, 'rgba(8,2,20,0)'); g.addColorStop(1, 'rgba(8,2,20,' + a + ')');
      ctx.fillStyle = g; ctx.fillRect(-12, -12, W + 24, H + 24);
      if (G.boss) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(G.boss.x, G.boss.scr, 30, '255,60,60', 0.8 * a); ctx.restore(); }      // sadece gözleri parlar
    }
  }
  function bossDown(e) {
    G.boss = null; clearUltis();
    for (let q = 0; q < 3; q++) boom(e.x + rand(-26, 26), e.wy + rand(-10, 10), 30, ['#ffffff', '#ffd27a', '#d58bff', '#ff5a36'], 170);
    G.shake = 11; G.flash = 0.4;
    // ödül: önüne altın saçılır
    for (let q = 0; q < 26; q++) {
      const cx = e.x + rand(-110, 110), cy = e.wy - rand(40, 330);
      coinsL.push({ x: cx, wy: cy, v: q % 9 === 0 ? 5 : 1, ph: rand(0, 6), pullT: 0.7 + q * 0.035 });      // kısa süre sonra gemiye çekilir
    }
    pop(W / 2, P.wy + 240, 'BEKÇİ YENİLDİ', '#7dffb0'); G.bossMagT = 2.6; vib(200);
    if (window.META) metaNote(META.on('boss', { kind: e.kind, stage: G.sec, time: G.fly - (e.onT || G.fly) }));
    G.chapT = 0; G.chapN = Math.floor(G.sec / BOSS_EVERY) + 2;
    if (!G.cheated && G.sec + 1 > G.bossCp) { G.bossCp = G.sec + 1; store('bg_bosscp', String(G.bossCp)); }
    A.play('extraLife');
    if (G.weekly) endWeekly(true);      // haftalık bekçi: indirildiği an süre durur
  }

  // Nükleer patlama: ekrandaki düşmanları, ışık çitlerini ve mermileri siler (girdap kalır, bekçi hasar alır)
  function nuke(free) {
    if (G.mode !== 'playing' || G.vault || G.tunnel) return;
    let useBank = false;
    if (G.nukeCd > 0 && !free) { if (G.nukeBank > 0) { G.nukeBank--; useBank = true; pop(P.x, P.wy + 40, 'EKSTRA FIRTINA', '#7dffb0'); } else { A.play('deny'); return; } }
    for (let i = 0; i < ents.length; i++) {
      const e = ents[i], y = sy(e.wy);
      if (e.dead || y < -30 || y > H + 30 || e.type === 'whirl') continue;
      if (e.type === 'beam') {      // ışık çiti de patlar
        e.dead = true;
        for (let q = 0; q <= 6; q++) boom(e.minX + (e.maxX - e.minX) * q / 6, e.wy, 8, ['#ffffff', '#ffb0c0', '#ff5a7d'], 80);
        addScore(80); pop(e.x, e.wy + 12, 'ÇİT YOK EDİLDİ  +80', '#ffb0c0');
        continue;
      }
      if (e.type === 'mini') { e.hp -= 30; e.flash = 0.3; if (e.hp <= 0) kill(e, true); continue; }
      if (e.type === 'boss') {
        if (e.flee) continue;
        e.hp -= (NUKE_BOSS_DMG + 2 * G.power) * (G.av === 1 ? 2 : 1); e.flash = 0.3;      // Roket: bekçiye 2 kat
        if (e.hp <= 0) kill(e, true);
      } else kill(e, true);
    }
    for (let i = 0; i < orbs.length; i++) boom(orbs[i].x, orbs[i].wy, 6, ['#ffffff', '#ff7ad1'], 70);
    orbs.length = 0; shells.length = 0;
    for (let i = 0; i < 60; i++) {
      const a = Math.random() * 6.283, v = rand(120, 420);
      part(P.x, P.wy, Math.cos(a) * v, Math.sin(a) * v + P.speed, rand(0.4, 0.9), rand(2, 4), i % 3 ? '#eefaff' : '#78bce9', true);
    }
    padRumble(600, 0.9);
    if (!free && !useBank) { G.nukeCd = nukeCdMax(); if (window.META) metaNote(META.on('nuke')); vib(220); }
    G.nukeT = 0.8;
    G.stormOrigin = { x: P.x, wy: P.wy };
    G.flash = Math.max(G.flash, 0.34); G.shake = 13;
    A.play('nuke');
  }

  function kill(e, byShot) {
    e.dead = true;
    if (byShot) codexKill(cdxKey(e));
    if (e.type === 'boss') bossDown(e);
    if (e.type === 'mini') { const tm = terrain(e.wy, T2), mcx = (tm.L + tm.R) / 2; for (let q = 0; q < 8; q++) coinsL.push({ x: mcx + rand(-60, 60), wy: e.wy - rand(20, 160), v: q === 0 ? 5 : 1, ph: rand(0, 6), pullT: 0.6 + q * 0.05 }); G.bossMagT = 1.6; G.shake = Math.max(G.shake, 7); vib(80); }
    const c = e.type === 'mine' ? ['#ffffff', '#cfeaff', '#ff6a5a', '#9fd3e6']
      : e.type === 'ice' ? ['#ffffff', '#dff4ff', '#a8dcff', '#7fc8ff']
      : e.type === 'hunter' ? ['#ffffff', '#ffd27a', '#ff6a5a', '#ff3d55'] : ['#ffffff', '#ffd27a', '#d58bff', '#ff7ad1'];
    boom(e.x, e.wy, e.type === 'turret' ? 26 : e.type === 'ice' ? 9 : 16, c, e.type === 'turret' ? 130 : 100);
    G.shake = Math.max(G.shake, e.type === 'turret' ? 5 : 3);
    A.play(e.type === 'ice' ? 'shatter' : e.type === 'turret' || e.type === 'boss' ? 'bigExplode' : 'explode', { x: e.x });
    if (e.type === 'crystal' && byShot) for (let q = 0; q < 3; q++) mkEnt('shard', e.x + (q - 1) * 6, e.wy, e.hard, { vx: (q - 1) * 130 });
    if (byShot && e.type !== 'ice' && e.type !== 'boss' && e.type !== 'shard' && !solid(e.x, e.wy) && Math.random() < 0.5) {      // düşüşler yarıya indi
      const r = Math.random();
      let k = null;
      if (r < WING_DROP) k = 'wing';
      else if (r >= 0.30 && r < 0.319) k = 'wd';
      else if (r >= 0.34 && r < 0.359) k = 'sk';
      else if (r >= 0.40 && r < 0.412) k = 'tm'; else if (r >= 0.43 && r < 0.442) k = 'gh'; else if (r >= 0.46 && r < 0.475) k = 'x2'; else if (r >= 0.50 && r < 0.522) k = 'fu';      // zaman, hayalet, çift puan, yakıt                                         // %4: buz pateni                                         // %4: rüzgâr kalkanı
      else if (r >= WING_DROP + POWER_DROP && r < WING_DROP + POWER_DROP + MAG_DROP) k = 'mag';           // %5: mıknatıs                        // %5: kanat yardımcıları
      else if (r < WING_DROP + POWER_DROP) {                                            // %20: silah ya da (dörtte bir) kalkan
        const wantSh = Math.random() < (G.sled === 3 ? 0.42 : SHIELD_SHARE) || G.power >= POWER_MAX;
        k = wantSh && G.shield < SHIELD_MAX ? 'sh' : G.power < POWER_MAX ? 'pw' : Math.random() < 0.5 ? 'sh' : 'pw';
      }
      if (k) coinsL.push({ x: e.x, wy: e.wy, v: 0, pw: true, k: k, droppedAt: G.fly });
    }
    if (byShot) {
      if (e.type !== 'ice' && e.type !== 'shard') {      // kombo: 1,6 sn içinde art arda vuruşlar çarpanı büyütür
        G.combo++; G.comboT = 1.6; G.comboBest = Math.max(G.comboBest, G.combo);
        G.hitStop = Math.max(G.hitStop, e.type === 'turret' || e.type === 'mortar' || e.type === 'sub' ? 0.05 : 0.03);
        vib(e.type === 'boss' ? 120 : 12);
      }
      const mult = comboMult(), pts = Math.round(PTS[e.type] * mult * (G.x2T > 0 ? 2 : 1));
      addScore(pts); if (e.type !== 'ice') pop(e.x, e.wy + 10, '+' + pts + (mult > 1 ? ' ×' + mult : ''));
      G.st.hits++; if (window.META) metaNote(META.on('kill', { type: e.type, stage: G.sec, byShot: true }));
    }
  }

