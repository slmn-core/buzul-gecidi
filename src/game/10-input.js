  // ------------------------------------------------------------ girdi
  const keys = {};
  const inp = { left: false, right: false, up: false, down: false, fire: false };
  const touch = { on: false, id: null, lx: 0, y0: 0, y: 0, dx: 0 };
  // dokunmatik düğmeler: yaylım (dokun ya da basılı tutup şarj et) ve nükleer; dokunmatikte tekli ateş otomatiktir
  const tb = { seen: false, blastId: null, rel: false };
  const tbPos = (c) => G.set && G.set.side ? { x: W - c.x, y: c.y, r: c.r } : c;      // ayar: düğmeler sağda
  const TBTN = { blast: { x: 82, y: H - 78, r: 30 }, nuke: { x: 40, y: H - 156, r: 26 } };      // ikisi de solda: üstte nükleer, altta (merkeze yakın) yaylım
  const inTB = (p, c) => Math.hypot(p.x - c.x, p.y - c.y) < c.r + 8;
  // Fare: oyun başladığı andaki konum (0,0) kabul edilir; mx sağ/sol, my ileri/geri sapmadır
  const mouse = { active: false, down: false, mx: 0, my: 0, sens: 0.35, level: 1 };
  // Fare hassasiyeti: 9 kademe, klavyede 1–9 ile seçilir, tarayıcıda saklanır (1.0 = imleçle birebir)
  const SENS_LEVELS = [0.12, 0.16, 0.2, 0.26, 0.33, 0.42, 0.55, 0.75, 1], SENS_DEFAULT = 2;
  function setSensLevel(n) {
    mouse.level = clamp(Math.round(n) || SENS_DEFAULT, 1, 9);
    mouse.sens = SENS_LEVELS[mouse.level - 1];
    store('bg_sens_lv3', String(mouse.level));
    G.sensT = 1.6;
  }
  function setSens(step) { setSensLevel(mouse.level + step); }
  (function () {
    const v = parseInt(store('bg_sens_lv3'), 10);
    mouse.level = v >= 1 && v <= 9 ? v : SENS_DEFAULT;
    mouse.sens = SENS_LEVELS[mouse.level - 1];
  })();
  const MOUSE_R = 64, MOUSE_DEAD = 12;      // ileri/geri menzili ve ölü bölge (mantıksal px)
  const KEYMAP = {
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
    Space: 'fire', KeyJ: 'fire', KeyZ: 'fire'
  };

  // Test hilesi: 1 + 3 + 5 tuşları 3 sn basılı tutulursa bir sonraki bekçinin alanının hemen öncesine atlar
  const digits = {};
  let sensBeforeCombo = 0, comboT = 0;
  function jumpToBoss() {
    const playing = G.mode === 'playing' || G.mode === 'dying' || G.mode === 'paused';
    let k = (playing ? Math.floor(G.sec / BOSS_EVERY) : 0) * BOSS_EVERY + BOSS_EVERY - 1;
    const bossY = function (kk) { const sp = sec(kk).spawns; for (let i = 0; i < sp.length; i++) if (sp[i].type === 'boss') return sp[i].y; return sec(kk).gateY - 4000; };
    if (playing && G.sec === k && P.wy > bossY(k) - 700) k += BOSS_EVERY;      // bu bekçi geçildiyse sıradakine
    if (G.mode === 'paused') togglePause();
    startGame(k);
    const y = bossY(k) - 380 - 520, t = terrain(y, T1);
    P.wy = y; P.x = (t.L + t.R) / 2; G.checkpoint = y; mouse.mx = P.x - W / 2;
    G.cheated = true;
    G.power = Math.max(G.power, 6);      // test: o etaba gelmiş biri kadar güçlü başla
    if (sensBeforeCombo) setSensLevel(sensBeforeCombo);
    G.sensT = 0;
    pop(P.x, P.wy + 120, 'TEST: BEKÇİYE ATLANDI', '#7dffb0');
  }

  function firstGesture() { A.init(); A.setMuted(muted); }

  // ------------------------------------------------------------ oyun kolu (Gamepad API, standart dizilim)
  // Sol çubuk / yön tuşları: yön ve hız · RT / LT: hızlan / yavaşla · A: ateş (basılı tut: yaylım)
  // X, B ya da RB: nükleer · Y: altınla devam · Start: başlat / duraklat · Back: ses
  const pad = { gp: null, ax: 0, up: false, down: false, fire: false, prev: [] };
  function padRumble(ms, strong) {
    try {
      const v = pad.gp && pad.gp.vibrationActuator;
      if (v && v.playEffect) v.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: strong * 0.6 });
    } catch (err) { /* titreşim yoksa sessizce geç */ }
  }
  function pollPad() {
    pad.ax = 0; pad.up = pad.down = pad.fire = false; pad.gp = null;
    let list = [];
    try { list = navigator.getGamepads ? navigator.getGamepads() : []; } catch (err) { return; }
    let gp = null;
    for (let i = 0; i < list.length; i++) if (list[i] && list[i].connected && list[i].buttons.length >= 4) { gp = list[i]; break; }
    if (!gp) { pad.prev.length = 0; return; }
    pad.gp = gp;
    const b = function (i) { const q = gp.buttons[i]; return !!(q && (q.pressed || q.value > 0.35)); };
    const hit = [];
    for (let i = 0; i < 16; i++) { const now = b(i); hit[i] = now && !pad.prev[i]; pad.prev[i] = now; }
    let x = gp.axes[0] || 0;
    const y = gp.axes[1] || 0;
    x = Math.abs(x) < 0.18 ? 0 : (x - Math.sign(x) * 0.18) / 0.82;       // ölü bölge
    if (b(14)) x = -1; else if (b(15)) x = 1;
    pad.ax = x;
    pad.up = y < -0.5 || b(12) || b(7);
    pad.down = y > 0.5 || b(13) || b(6);
    pad.fire = b(0);
    if (FORT_MODES[G.mode]) { fortPad(hit); return; }      // Buz Kalesi kendi kol tuşlarını okur
    if (G.mode === 'playing' && mouse.active && (x || pad.up || pad.down || pad.fire)) mouse.active = false;   // kolu tutan kolla oynar
    if (G.mode === 'shop') {      // kol: A silahsız, Y alınabilen en iyisi
      if (hit[0]) shopPick(shopBest());
      else if (hit[1] || hit[3]) shopPick(SHOP.length - 1);
      return;
    }
    if (G.mode === 'tip') { if (hit[0] || hit[9]) tipClose(); return; }
    if (G.mode === 'dshop') { if (hit[0] || hit[9]) beginDaily(); else if (hit[1]) G.mode = 'title'; return; }
    if (G.mode === 'intro') { if (hit[0]) introTap({ x: 0, y: 0 }); else if (hit[9] || hit[1]) introEnd(); return; }
    if (G.mode === 'store') {      // kol: yön tuşları gezinir, A al/seç, LB/RB sekme, B geri
      if (hit[14]) storeKey('left'); else if (hit[15]) storeKey('right'); else if (hit[12]) storeKey('up'); else if (hit[13]) storeKey('down');
      if (hit[0]) storeKey('pick'); if (hit[4]) storeKey('tab0'); if (hit[5]) storeKey('tab1'); if (hit[1] || hit[8]) storeKey('back');
      return;
    }
    if (G.mode === 'map') { if (hit[1]) closePage(); else if (hit[12]) mapResult(MAP.key('ArrowUp', mapSt())); else if (hit[13]) mapResult(MAP.key('ArrowDown', mapSt())); else if (hit[0]) mapResult(MAP.key('Enter', mapSt())); return; }
    if (G.mode === 'meta' || G.mode === 'settings' || G.mode === 'lb' || G.mode === 'codex') { if (hit[1]) { if (G.mode === 'codex' && G.cdSel != null) G.cdSel = null; else closePage(); } return; }
    if (G.mode === 'title' && G.gift) { if (hit[0]) giftClaim(); return; }
    if (G.mode === 'title' && hit[2]) { openStore(); return; }
    if (G.mode === 'gameover' && G.overT > 0.8 && hit[1]) { toMenu(); return; }
    if (G.mode === 'paused' && hit[1]) { toMenu(); return; }
    if (hit[0] || hit[9]) {
      firstGesture();
      if (G.mode === 'title' || (G.mode === 'gameover' && G.overT > 0.8)) startGame(0);
      else if (G.mode === 'paused' || hit[9]) togglePause();
    }
    if (hit[1] || hit[2] || hit[5]) nuke();
    if (hit[3]) {
      firstGesture();
      if (G.mode === 'title') tryContinue(G.last);
      else if (G.mode === 'gameover' && G.overT > 0.8 && !G.weekly) tryContinue(G.sec);
    }
    if (hit[8]) { muted = !muted; A.setMuted(muted); store('bg_muted', muted ? '1' : '0'); }
  }

  window.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (FORT_MODES[G.mode]) { firstGesture(); fortKey(e); return; }      // Buz Kalesi
    if (G.mode === 'intro') { firstGesture(); if (!e.repeat) { if (e.code === 'Escape') introEnd(); else if (e.code === 'Enter' || e.code === 'Space' || e.code === 'ArrowRight') introTap({ x: 0, y: 0 }); } e.preventDefault(); return; }
    if (G.mode === 'dshop') { if (!e.repeat) { const dg2 = /^(?:Digit|Numpad)([1-4])$/.exec(e.code); if (dg2) dsToggle(+dg2[1] - 1); else if (e.code === 'Enter' || e.code === 'Space') beginDaily(); else if (e.code === 'Escape' || e.code === 'Backspace') { G.mode = 'title'; A.play('hit'); } } e.preventDefault(); return; }
    if (G.mode === 'tip') { if (!e.repeat && (e.code === 'Enter' || e.code === 'Space' || e.code === 'Escape')) tipClose(); e.preventDefault(); return; }
    const m = KEYMAP[e.code];
    if (m) { keys[m] = true; e.preventDefault(); }
    // fare hassasiyeti: her an 1–9 (ya da − / +), duraklatılmışken ← / →
    if (e.code === 'KeyB') digits.b = true;      // B'yi 3 sn basılı tut: bekçiye atla (1+3+5 ile aynı)
    const dg = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
    if (G.mode === 'shop') {
      if (dg && !e.repeat && +dg[1] <= SHOP.length) shopPick(+dg[1] - 1);
      else if ((e.code === 'Enter' || e.code === 'Space') && !e.repeat) shopPick(shopBest());
      e.preventDefault(); return;
    }
    if (cfg.test && G.mode === 'store' && e.shiftKey && e.code === 'KeyU' && !e.repeat) { unlockAll(); e.preventDefault(); return; }
    if (G.mode === 'store') {
      const sk = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
        Enter: 'pick', Space: 'pick', KeyQ: 'tab0', KeyE: 'tab1', KeyR: 'tab2', Escape: 'back', Backspace: 'back', KeyT: 'back' }[e.code];
      if (dg && !e.repeat && +dg[1] <= 9) { G.stKb = true; storePick(+dg[1] - 1); stScrollTo(+dg[1] - 1); }
      else if (e.code === 'KeyB' && !e.repeat) storeBuy();
      else if (sk && !e.repeat) storeKey(sk);
      e.preventDefault(); return;
    }
    if (G.mode === 'map') { if (!e.repeat || /^Arrow|^Page/.test(e.code)) mapResult(MAP.key(e.code, mapSt())); e.preventDefault(); return; }
    if (G.mode === 'meta') {
      const mx = Math.max(0, META.panelHeight(G.metaTab || 0) - 460);
      if (e.code === 'Escape' || e.code === 'Backspace' || e.code === 'KeyG') closePage(); else if (e.code === 'KeyQ') { G.metaTab = 0; G.metaScroll = 0; } else if (e.code === 'KeyE') { G.metaTab = 1; G.metaScroll = 0; }
      else if (e.code === 'ArrowDown' || e.code === 'KeyS') G.metaScroll = clamp((G.metaScroll || 0) + 40, 0, mx); else if (e.code === 'ArrowUp' || e.code === 'KeyW') G.metaScroll = clamp((G.metaScroll || 0) - 40, 0, mx);
      e.preventDefault(); return;
    }
    if (G.mode === 'settings') { if (e.code === 'Escape' || e.code === 'Backspace' || e.code === 'KeyO') closePage(); e.preventDefault(); return; }
    if (G.mode === 'lb') { if (e.code === 'Escape' || e.code === 'Backspace' || e.code === 'KeyL') closePage(); else if (e.code === 'KeyQ' || e.code === 'KeyE') { LB.tab = (LB.tab + (e.code === 'KeyE' ? 1 : 2)) % 3; lbLoad(); } e.preventDefault(); return; }
    if (G.mode === 'title' && !e.repeat && e.code === 'KeyL') { openPage('lb'); e.preventDefault(); return; }
    if (G.mode === 'codex') { if (G.cdSel != null && (e.code === 'Escape' || e.code === 'Enter' || e.code === 'Space' || e.code === 'Backspace')) G.cdSel = null; else if (e.code === 'Escape' || e.code === 'Backspace' || e.code === 'KeyK') closePage(); else if (e.code === 'ArrowDown' || e.code === 'KeyS') G.cdScroll = clamp((G.cdScroll || 0) + 40, 0, cdxMax()); else if (e.code === 'ArrowUp' || e.code === 'KeyW') G.cdScroll = clamp((G.cdScroll || 0) - 40, 0, cdxMax()); e.preventDefault(); return; }
    if (G.mode === 'title' && !e.repeat && e.code === 'KeyK') { openPage('codex'); e.preventDefault(); return; }
    if (G.mode === 'title' && !e.repeat && e.code === 'KeyV') { openPage('map'); e.preventDefault(); return; }
    if (G.mode === 'title' && !e.repeat && e.code === 'KeyD') { startDayMode(); e.preventDefault(); return; }      // günün modu: etap ya da Buz Kalesi
    if (G.mode === 'title' && !G.help && !G.gift && !e.repeat && e.code === 'KeyW') { openFort(); e.preventDefault(); return; }
    if (G.mode === 'title' && !e.repeat && e.code === 'KeyG') { openPage('meta'); e.preventDefault(); return; }
    if (G.mode === 'title' && !e.repeat && e.code === 'KeyO') { openPage('settings'); e.preventDefault(); return; }
    if (G.mode === 'title' && G.gift) { if (!e.repeat && (e.code === 'Enter' || e.code === 'Space')) giftClaim(); e.preventDefault(); return; }
    if (G.mode === 'title' && e.code === 'KeyT' && !e.repeat) { openStore(); e.preventDefault(); return; }
    if (G.mode === 'title' && e.code === 'KeyH' && !e.repeat) { G.help = !G.help; e.preventDefault(); return; }
    if (G.mode === 'title' && G.help && !e.repeat && (e.code === 'Escape' || e.code === 'Enter' || e.code === 'Space')) { G.help = false; e.preventDefault(); return; }
    if (G.mode === 'gameover' && G.overT > 0.8 && e.code === 'Escape' && !e.repeat) { toMenu(); e.preventDefault(); return; }
    if (dg && !e.repeat) {
      if (!digits[1] && !digits[3] && !digits[5]) sensBeforeCombo = mouse.level;   // 1+3+5 hilesi hassasiyeti bozmasın
      digits[+dg[1]] = true;
      setSensLevel(+dg[1]); e.preventDefault(); return;
    }
    if (e.key === '-' || e.key === '_' || e.code === 'NumpadSubtract') { setSens(-1); e.preventDefault(); return; }
    if (e.key === '+' || e.key === '=' || e.code === 'NumpadAdd') { setSens(1); e.preventDefault(); return; }
    if (G.mode === 'paused' && (m === 'left' || m === 'right')) { setSens(m === 'left' ? -1 : 1); return; }
    if (e.repeat) return;
    firstGesture();
    tb.seen = false;
    if (e.code === 'Enter' || e.code === 'Space') {
      if (G.mode === 'gameover' && G.overT > 0.8 && G.weekly) startWeekly();
      else if (G.mode === 'gameover' && G.overT > 0.8 && G.daily) startDaily();
      else if (G.mode === 'gameover' && G.overT > 0.8 && G.won) startEndless();
      else if (G.mode === 'title' || (G.mode === 'gameover' && G.overT > 0.8)) startGame(0);
      else if (G.mode === 'paused') togglePause();
      e.preventDefault();
    } else if (e.code === 'KeyX' || e.code === 'KeyN') {
      nuke();
    } else if (e.code === 'KeyC') {
      if (G.mode === 'title') tryContinue(G.last);
      else if (G.mode === 'gameover' && G.overT > 0.8 && !G.weekly) tryContinue(G.sec);
    } else if (e.code === 'KeyP') {
      togglePause();
    } else if (e.code === 'KeyQ' && G.mode === 'paused') {
      toMenu();
    } else if (e.code === 'Escape') {
      if (G.mode === 'playing') togglePause();
    } else if (e.code === 'KeyM') {
      muted = !muted; A.setMuted(muted); store('bg_muted', muted ? '1' : '0');
    }
  });
  window.addEventListener('keyup', function (e) {
    const m = KEYMAP[e.code]; if (m) keys[m] = false;
    const dg = /^(?:Digit|Numpad)([1-9])$/.exec(e.code); if (dg) digits[+dg[1]] = false;
    if (e.code === 'KeyB') digits.b = false;
  });
  window.addEventListener('blur', function () { for (const k in keys) keys[k] = false; mouse.down = false; digits[1] = digits[3] = digits[5] = digits.b = false; });

  function toLogical(e) {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
  }
  canvas.addEventListener('pointerdown', function (e) {
    firstGesture();
    const p = toLogical(e), isMouse = e.pointerType === 'mouse';
    e.preventDefault();
    if (G.mode === 'intro') { introTap(p); return; }
    if (FORT_MODES[G.mode]) { fortPointer(p, e, isMouse); return; }
    if (G.mode === 'dshop') { for (let i = 0; i < BOOSTS.length; i++) if (inBtn(p, boostBtn(i))) { dsToggle(i); return; } if (inBtn(p, DS_GO)) { if (isMouse) mouse.active = true; beginDaily(); return; } if (inBtn(p, DS_BACK)) { G.mode = G.dsFrom || 'title'; if (G.mode !== 'title') G.mode = 'title'; A.play('hit'); } return; }
    if (G.mode === 'tip') { if (inBtn(p, TIP_BTN) || IS_TOUCH === false) tipClose(); else if (inBtn(p, { x: 36, y: 206, w: 288, h: 266 })) tipClose(); return; }
    if (G.mode === 'shop') {
      for (let i = 0; i < SHOP.length; i++) if (inBtn(p, shopBtn(i))) { if (isMouse) mouse.active = true; shopPick(i); break; }
      return;
    }
    if (G.mode === 'map') { mapResult(MAP.pointerDown(p, mapSt())); G.drag = { map: true }; return; }
    if (G.mode === 'meta') {
      const h = META.hitTest(p, G.metaTab || 0);
      if (h === 'close') { closePage(); return; } if (h === 'tab0' || h === 'tab1') { G.metaTab = h === 'tab1' ? 1 : 0; G.metaScroll = 0; A.play('hit'); return; }
      G.drag = { y: p.y, s: G.metaScroll || 0, moved: false }; return;
    }
    if (G.mode === 'settings') { settingsTap(p); return; }
    if (G.mode === 'lb') { lbTap(p); return; }
    if (G.mode === 'codex') { if (G.cdSel != null || inBtn(p, BTN.storeBack)) { codexTap(p); return; } G.drag = { y: p.y, s: G.cdScroll || 0, moved: false, codex: true, p: p }; return; }
    if (G.mode === 'store') {
      if (cfg.test && p.y < 48) { G.unlockTaps = (G.t - (G.unlockT || -9) < 1.5 ? (G.unlockTaps || 0) : 0) + 1; G.unlockT = G.t; if (G.unlockTaps >= 7) { G.unlockTaps = 0; unlockAll(); } return; }      // başlığa 7 kez hızlı dokun: test kilidi
      for (let q = 0; q < 2; q++) if (inBtn(p, STORE_TAB[q])) { storeTab(q); return; }
      let ci = -1;
      if (p.y > 110 && p.y < 516) for (let i = 0; i < storeList().length; i++) if (inBtn(p, storeCard(i))) ci = i;      // görünmeyen (kırpılmış) kartlar GERİ'yi yutmasın
      if (ci >= 0 || (p.y > 110 && p.y < 516)) { G.drag = { y: p.y, s: G.stScroll || 0, moved: false, i: ci, store: true }; return; }
      if (stFocusBuy()) { if (inBtn(p, BTN.storeBuy)) storeBuy(); else if (inBtn(p, BTN.storeBack2)) closeStore(); }
      else if (inBtn(p, BTN.storeBack)) closeStore();
      return;
    }
    if (G.mode === 'title' && G.gift) { if (inBtn(p, GIFT_BTN)) giftClaim(); return; }
    if (G.mode === 'title' && G.help) { G.help = false; return; }      // yardım açıkken her dokunuş kapatır
    if ((G.mode === 'title' || G.mode === 'paused' || G.mode === 'gameover') && inBtn(p, BTN.mute)) { toggleMute(); return; }
    if (G.mode === 'title' && inBtn(p, TITLE_SHIP)) { openStore(0); return; }
    if (G.mode === 'title' && inBtn(p, TITLE_PILOT)) { openStore(1); return; }
    if (G.mode === 'title' || (G.mode === 'gameover' && G.overT > 0.8)) {
      const act = menuAction(p);
      if (!act) return;
      if (act === 'store') { openStore(); return; }
      if (act === 'help') { G.help = true; A.play('hit'); return; }
      if (act === 'menu') { toMenu(); return; }
      if (act === 'map') { openPage('map'); return; }
      if (act === 'meta') { openPage('meta'); return; }
      if (act === 'settings') { openPage('settings'); return; }
      if (act === 'lb') { openPage('lb'); return; }
      if (act === 'codex') { openPage('codex'); return; }
      if (act === 'share') { shareScore(); return; }
      if (act === 'endless') { if (isMouse) mouse.active = true; startEndless(); if (isMouse) return; }
      if (act === 'daily' && G.mode === 'title' && fortDay()) { openFort(); return; }      // bugünün modu Buz Kalesi
      if (act === 'daily') { if (isMouse) mouse.active = true; startDaily(); if (isMouse) return; }
      if (act === 'weekly') { openFort(); return; }      // sağ şerit: Buz Kalesi
      if (isMouse) mouse.active = true;         // fareyle başlatan fareyle oynar
      let ok = true;
      if (act === 'new') startGame(0);
      else ok = tryContinue(act === 'cont-title' ? G.last : G.sec);
      if (isMouse || !ok) return;
    } else if (G.mode === 'paused') {
      if (inBtn(p, BTN.sensMinus)) { setSens(-1); return; }
      if (inBtn(p, BTN.sensPlus)) { setSens(1); return; }
      if (inBtn(p, BTN.pauseMenu)) { toMenu(); return; }
      if (IS_TOUCH && !isMouse && !inBtn(p, BTN.pauseGo)) return;      // dokunmatikte yalnız DEVAM ET düğmesi devam ettirir
      if (isMouse && !mouse.active) { mouse.active = true; mouse.mx = P.x - W / 2; mouse.my = 0; }
      togglePause();
      return;
    } else if (!isMouse && p.x > W - 52 && p.y > 26 && p.y < 70) { togglePause(); return; }
    if (isMouse) {
      tb.seen = false;
      if (G.mode !== 'playing') return;
      if (e.button === 2) { nuke(); return; }            // sağ tık: nükleer patlama
      if (!mouse.active) { mouse.active = true; mouse.mx = P.x - W / 2; mouse.my = 0; }
      lockPointer();
      mouse.down = true;
      return;
    }
    tb.seen = true;
    if (G.mode === 'playing') {
      if (inTB(p, tbPos(TBTN.nuke))) { nuke(); return; }
      if (inTB(p, tbPos(TBTN.blast))) { tb.blastId = e.pointerId; return; }
    }
    if (touch.on && e.pointerId !== touch.id) return;
    touch.on = true; touch.id = e.pointerId; touch.lx = p.x; touch.y0 = p.y; touch.y = p.y; touch.dx = 0;
  });
  canvas.addEventListener('pointermove', function (e) {
    if (FORT_MODES[G.mode]) { fortMove(toLogical(e), e); return; }
    if (G.drag) {
      const p = toLogical(e), d = G.drag;
      if (d.map) { MAP.pointerMove(p); return; }
      if (e.buttons === 0 && e.pointerType === 'mouse') return;
      const dy = p.y - d.y; if (Math.abs(dy) > 6) d.moved = true;
      if (d.store) G.stScroll = clamp(d.s - dy, 0, stMaxScroll()); else if (d.codex) G.cdScroll = clamp(d.s - dy, 0, cdxMax()); else G.metaScroll = clamp(d.s - dy, 0, Math.max(0, META.panelHeight(G.metaTab || 0) - 460));
      return;
    }
    if (!touch.on || e.pointerId !== touch.id) return;
    const p = toLogical(e);
    touch.dx += p.x - touch.lx; touch.lx = p.x; touch.y = p.y;
  });
  function touchEnd(e) {
    if (FORT_MODES[G.mode]) { fortUp(e); return; }
    if (G.drag) {
      const d = G.drag, p = toLogical(e); G.drag = null;
      if (d.map) { mapResult(MAP.pointerUp(p, mapSt())); return; }
      if (d.store && !d.moved && d.i >= 0) { G.stKb = false; storePick(d.i); }
      if (d.codex && !d.moved) codexTap(p);
      return;
    }
    if (e.pointerType === 'mouse') { mouse.down = false; return; }
    if (e.pointerId === tb.blastId) { tb.blastId = null; tb.rel = true; }
    if (e.pointerId === touch.id) touch.on = false;
  }
  window.addEventListener('mouseup', function () { mouse.down = false; });

  // Fare kilidi: imleç gizlenir, fare pencere kenarına takılmaz. Kilit alınamazsa da oyun çalışır.
  function lockPointer() {
    if (document.pointerLockElement === canvas || !canvas.requestPointerLock) return;
    try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(NOP); } catch (e) { /* yut */ }
  }
  function unlockPointer() {
    if (document.pointerLockElement === canvas && document.exitPointerLock) document.exitPointerLock();
  }
  document.addEventListener('pointerlockchange', function () {
    if (document.pointerLockElement === canvas) return;
    mouse.down = false;
    if (G.mode === 'playing' && mouse.active) togglePause();    // Esc ile kilitten çıkıldı
  });
  document.addEventListener('mousemove', function (e) {
    if (!mouse.active || G.mode !== 'playing') return;
    const k = W / (canvas.getBoundingClientRect().width || W) * mouse.sens;
    mouse.mx = clamp(mouse.mx + (e.movementX || 0) * k, 4 - W / 2, W / 2 - 4);
    mouse.my = clamp(mouse.my - (e.movementY || 0) * k, -MOUSE_R, MOUSE_R);
  });
  canvas.addEventListener('pointerup', touchEnd);
  canvas.addEventListener('pointercancel', touchEnd);
  canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  canvas.addEventListener('wheel', function (e) {      // masaüstü: listelerde tekerlek
    if (G.mode === 'map') { MAP.wheel(e.deltaY); e.preventDefault(); }
    else if (G.mode === 'meta') { G.metaScroll = clamp((G.metaScroll || 0) + e.deltaY, 0, Math.max(0, META.panelHeight(G.metaTab || 0) - 460)); e.preventDefault(); }
    else if (G.mode === 'store') { G.stScroll = clamp((G.stScroll || 0) + e.deltaY, 0, stMaxScroll()); e.preventDefault(); }
    else if (G.mode === 'codex') { G.cdScroll = clamp((G.cdScroll || 0) + e.deltaY, 0, cdxMax()); e.preventDefault(); }
  }, { passive: false });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden && G.mode === 'playing' && !cfg.auto) togglePause();
    if (document.hidden && G.mode === 'fort') fortPauseToggle();
  });

  function togglePause() {
    if (G.mode === 'playing') {
      G.mode = 'paused'; mouse.down = false;
      A.stopEngine(); A.setCharging(false); A.setLowHeat(false); A.setWind(0); A.pause();
      unlockPointer();
    } else if (G.mode === 'paused') {
      G.mode = 'playing'; A.resume();
      if (mouse.active) lockPointer();
    }
  }

