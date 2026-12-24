  // ------------------------------------------------------------ oyun akışı
  function arm(k) {
    if (armed[k]) return;
    armed[k] = true;
    const s = sec(k), tier = Math.floor(k / BOSS_EVERY);      // geçilen her 10 etap bir kademe zorlaştırır
    for (let i = 0; i < s.spawns.length; i++) {
      const sp = s.spawns[i], sz = SIZE[sp.type];
      ents.push({
        type: sp.type, x: sp.x, wy: sp.y, vx: sp.vx || 0, minX: sp.minX, maxX: sp.maxX,
        hw: sz[0], hh: sz[1], hp: NEWHP[sp.type] ? NEWHP[sp.type] + Math.max(0, Math.floor((tier - 5) / 2)) : sp.type === 'turret' ? 2 + Math.min(2, tier) : sp.type === 'ice' ? 1 + Math.min(1, tier) : (sp.type === 'hunter' || sp.type === 'boat') ? 1 + Math.min(1, Math.floor(tier / 2)) : 1,
        vol: tier >= 7 ? 4 : tier >= 3 ? 3 : tier >= 1 ? 2 : 1, up: k >= 50, sub: sp.type === 'sub' ? 1 : 0, subT: hash(sp.x + sp.y * 3) * 4, armed: !!NEWHP[sp.type] || (sp.type === 'boat' && k >= 4) || (sp.type === 'hunter' && k >= 14) || (sp.type === 'skim' && k >= 24),      // 5. etaptan botlar, 15'ten avcılar, 25'ten kayıcılar ateş eder      // kule yaylım ateşi; ileri kademelerde botlar da ateş eder
        cd: 0.7, rate: 2.3 / (1 + 0.08 * tier), hard: 1 + 0.08 * tier,
        flash: 0, ph: hash(sp.y + sp.x) * 6.28, ang: Math.PI / 2, dead: false
      });
      const e = ents[ents.length - 1];
      if (sp.type === 'beam') { e.hw = (sp.maxX - sp.minX) / 2; e.hp = 1e9; e.onT = sp.period * 0.55; e.period = sp.period + 2; e.bph = sp.ph;   // açık süre aynı, kapalı süre +2 sn
        e.on = false; e.warn = false; }
      else if (sp.type === 'whirl') {
        // Aynı rotada aynı boy. Ada varsa yalnızca girdabın bulunduğu kolu ölç.
        const bank = terrain(sp.y, T2);
        const split = bank.IR > bank.IL;
        const lo = split && sp.x > bank.IR ? bank.IR : bank.L;
        const hi = split && sp.x < bank.IL ? bank.IL : bank.R;
        const roll = hash(sp.y * 0.73 + sp.x);
        e.hp = 1e9;
        e.r = k === 3 ? 63 : roll < 0.30 ? 36 : roll > 0.81 && hi - lo >= 232 ? 90 : 63;
        e.x = clamp(sp.x, lo + e.r, hi - e.r);
        e.drift = 0;
      }
      else if (sp.type === 'mini') { e.hp = e.maxHp = 80; e.on = false; e.scr = -40; e.ulti = 0; e.lunge = 0; e.mk = 0; }
      else if (sp.type === 'boss') { e.baseHp = 160 + 75 * tier; e.hp = e.maxHp = e.baseHp; e.kind = tier % 10; e.cd3 = 4.5; e.ulti = 0; e.lunge = 0; e.spin = 0; e.scr = -60; e.on = false; e.flee = false; e.cd = 1.6; e.cd2 = 4; e.arenaEnd = s.arenaEnd; }
    }
    for (let i = 0; i < s.coins.length; i++) {
      const c = s.coins[i];
      coinsL.push({ x: c.x, wy: c.y, v: c.v, ph: hash(c.y) * 6.28 });
    }
  }
  function rearm() { ents.length = 0; coinsL.length = 0; armed = {}; G.boss = null; arm(G.sec); arm(G.sec + 1); }

  // Menü düğmeleri (mantıksal koordinat)
  const BTN = {
    titleNew: { x: 24, y: 365, w: 312, h: 43 }, titleCont: { x: 24, y: 414, w: 312, h: 39 }, titleStore: { x: 24, y: 563, w: 58, h: 64 }, titleMap: { x: 87.5, y: 563, w: 58, h: 64 }, titleQuests: { x: 151, y: 563, w: 58, h: 64 }, titleLb: { x: 214.5, y: 563, w: 58, h: 64 }, titleCodex: { x: 278, y: 563, w: 58, h: 64 }, titleHelp: { x: 54, y: 10, w: 38, h: 38 }, gear: { x: 10, y: 10, w: 38, h: 38 }, titleDaily: { x: 24, y: 460, w: 312, h: 43 }, titleWeekly: { x: 24, y: 510, w: 312, h: 43 }, overShare: { x: 40, y: 540, w: 280, h: 34 },
    overA: { x: 40, y: 398, w: 280, h: 38 }, overB: { x: 40, y: 446, w: 280, h: 38 }, overC: { x: 40, y: 494, w: 280, h: 36 }, pauseGo: { x: 40, y: 246, w: 280, h: 46 }, pauseMenu: { x: 40, y: 302, w: 280, h: 40 },
    mute: { x: W - 48, y: 10, w: 38, h: 38 }, store: { x: 10, y: 10, w: 112, h: 34 }, storeBack: { x: 110, y: 596, w: 140, h: 36 }, storeBuy: { x: 24, y: 596, w: 196, h: 36 }, storeBack2: { x: 230, y: 596, w: 106, h: 36 },
    sensMinus: { x: 76, y: 418, w: 46, h: 36 }, sensPlus: { x: 238, y: 418, w: 46, h: 36 }
  };
  const inBtn = (p, b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;
  function menuAction(p) {
    if (G.mode === 'title') return inBtn(p, BTN.titleNew) ? 'new' : (G.last > 0 && inBtn(p, BTN.titleCont)) ? 'cont-title' : inBtn(p, BTN.titleStore) ? 'store' : inBtn(p, BTN.titleHelp) ? 'help' : inBtn(p, BTN.titleMap) ? 'map' : inBtn(p, BTN.titleQuests) ? 'meta' : inBtn(p, BTN.gear) ? 'settings' : inBtn(p, BTN.titleDaily) ? 'daily' : inBtn(p, BTN.titleWeekly) ? 'weekly' : inBtn(p, BTN.titleLb) ? 'lb' : inBtn(p, BTN.titleCodex) ? 'codex' : null;
    if (G.weekly) return inBtn(p, BTN.overA) ? 'weekly' : inBtn(p, BTN.overB) ? 'menu' : null;      // haftalık bekçi sonucu: paylaşım yok
    if (inBtn(p, BTN.overShare)) return 'share';
    if (G.daily) return inBtn(p, BTN.overA) ? 'daily' : inBtn(p, BTN.overB) ? 'menu' : null;
    if (G.sec > 0 && !G.won) return inBtn(p, BTN.overA) ? 'cont' : inBtn(p, BTN.overB) ? 'new' : inBtn(p, BTN.overC) ? 'menu' : null;
    if (G.won) return inBtn(p, BTN.overA) ? 'endless' : inBtn(p, BTN.overB) ? 'new' : inBtn(p, BTN.overC) ? 'menu' : null;
    return inBtn(p, BTN.overA) ? 'new' : inBtn(p, BTN.overB) ? 'menu' : null;
  }
  // ---- Sayfalar: harita, görevler/madalyalar, ayarlar
  const UI = { W: W, H: H, FONT: FONT, IS_TOUCH: IS_TOUCH, text: text, button: button, dim: dim, coinIcon: coinIcon, glow: glow, fitText: fitText, inBtn: inBtn, store: store };
  const mapSt = () => ({ best: G.best, last: G.last, bossCp: G.bossCp, maxLv: MAXLV, bossEvery: BOSS_EVERY, coins: G.coins,
    stars: (k) => window.META ? META.stars(k) : 0, name: (k) => LV.info(k).name, cost: (k) => k <= 0 ? 0 : contCost(k),
    bossName: (k) => LV.info(k).boss ? BOSS_NAMES[Math.floor(k / BOSS_EVERY) % 10] : null, isBoss: (k) => !!LV.info(k).boss });
  // ---- Kademeli açılma: yeni oyuncuda menü sade başlar, etap bitirdikçe açılır (eski oyuncularda hepsi açık)
  const UNLOCK_AT = { store: freeLoadout ? 0 : 1, meta: 1, map: 2, codex: 2, daily: 3, weekly: 3, lb: 0 };
  const UNLOCK_NAME = { store: 'MAĞAZA', meta: 'GÖREVLER', map: 'HARİTA', codex: 'KARTLAR', daily: 'GÜNÜN ETABI', weekly: 'BUZ ÜSSÜ', lb: 'LİDERLİK' };
  const UNL = { lv: 0, fresh: {} };
  (function () {
    const s = store('bg_unl');
    if (s != null && s !== '') UNL.lv = parseInt(s, 10) || 0;
    else {      // ilk kez: daha önce oynamış herkes tam açık başlar
      const old = G.best > 0 || G.coins > 0 || (parseInt(store('bg_fly') || '0', 10) || 0) > 60 || !!store('bg_fort');
      UNL.lv = old ? 3 : 0; store('bg_unl', String(UNL.lv));
    }
    for (const k of (store('bg_unl_new') || '').split(',')) if (UNLOCK_AT[k]) UNL.fresh[k] = 1;
  })();
  const unlLocked = (k) => !cfg.test && (UNLOCK_AT[k] || 0) > UNL.lv;
  const unlFresh = (k) => !!UNL.fresh[k];
  function unlSeen(k) { if (UNL.fresh[k]) { delete UNL.fresh[k]; store('bg_unl_new', Object.keys(UNL.fresh).join(',')); } }
  function unlSync() {      // menü her çizildiğinde: ilerleme arttıysa yeni düğmeleri aç ve duyur
    const lv = Math.min(3, G.best | 0);
    if (lv <= UNL.lv) return;
    const names = [];
    for (const k in UNLOCK_AT) if (UNLOCK_AT[k] > UNL.lv && UNLOCK_AT[k] <= lv) { UNL.fresh[k] = 1; names.push(UNLOCK_NAME[k]); }
    UNL.lv = lv; store('bg_unl', String(lv)); store('bg_unl_new', Object.keys(UNL.fresh).join(','));
    G.unlNote = { msg: 'YENİ AÇILDI · ' + names.join(', '), t0: G.t, good: true }; A.play('lapDone');
  }
  function unlGate(k) {      // true: kilitli, açma
    if (!unlLocked(k)) { unlSeen(k); return false; }
    G.unlNote = { msg: UNLOCK_NAME[k] + ' · ' + UNLOCK_AT[k] + '. ETABI BİTİRİNCE AÇILIR', t0: G.t, good: false }; A.play('deny');
    return true;
  }
  function openPage(m) {
    if (UNLOCK_AT[m] && unlGate(m)) return;
    if (m === 'map' && !window.MAP) return; if (m === 'meta' && !window.META) return;
    if (m === 'lb') { G.mode = 'lb'; lbLoad(); A.play('click'); return; }
    if (m === 'codex') { G.mode = 'codex'; G.cdSel = null; G.cdScroll = 0; G.drag = null; A.play('click'); return; }
    G.mode = m; G.pageFrom = 'title'; G.metaScroll = 0; G.drag = null; A.play('click');
    if (m === 'map') MAP.open(mapSt());
    if (m === 'lb') lbLoad();
  }
  function closePage() { G.mode = 'title'; G.drag = null; A.play('click'); }
  function mapResult(r) {
    if (!r) return;
    if (r.action === 'close') { closePage(); return; }
    if (r.action === 'start') { if (r.k <= 0) startGame(0); else if (!tryContinue(r.k)) { /* yetersiz altın: harita zaten pasif gösterir */ } }
  }
  function saveSet() { store('bg_set', JSON.stringify(G.set)); A.setMusicLevel(G.set.music); A.setSfxLevel(G.set.sfx); }
  const SET_ROWS = [
    { k: 'music', label: 'MÜZİK', type: 'lvl' }, { k: 'sfx', label: 'EFEKTLER', type: 'lvl' },
    { k: 'vib', label: 'TİTREŞİM', type: 'tog', touch: true }, { k: 'shake', label: 'EKRAN SARSINTISI', type: 'tog' }, { k: 'side', label: 'DÜĞMELER', type: 'side', touch: true },
    { k: 'lowq', label: 'DÜŞÜK GRAFİK (HIZLI)', type: 'tog' }, { k: 'fps', label: 'FPS GÖSTER', type: 'tog' },
    { k: 'cb', label: 'RENK KÖRÜ MODU', type: 'tog' }, { k: 'big', label: 'YAZI BOYUTU', type: 'size' },
    { k: 'lang', label: 'DİL / LANGUAGE', type: 'lang', i18n: true }      // G.set'te tutulmaz: I18N kendi anahtarına (bg_lang) yazar
  ];
  const setRows = () => SET_ROWS.filter((r) => (!r.touch || IS_TOUCH) && (!r.i18n || window.I18N));
  // 9 satır 360×640'a sığsın: satır 42 px, aralık 48 px; 10 satırda (dokunmatik + dil) aralık 44 px
  const setRowY = (i) => 92 + i * (setRows().length > 9 ? 44 : 48);
  const setGeo = (y) => ({ minus: { x: 128, y: y + 8, w: 32, h: 26 }, plus: { x: 288, y: y + 8, w: 32, h: 26 }, bar: { x: 168, y: y + 8, w: 112, h: 26 }, tog: { x: 214, y: y + 5, w: 106, h: 32 } });
  function drawSettings() {
    dim(0.86);
    text('AYARLAR', W / 2, 60, 28, '#ffffff', 'center', 700);
    const rows = setRows();
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i], y = setRowY(i), v = G.set[r.k], g = setGeo(y);
      ctx.fillStyle = 'rgba(8,18,30,0.8)'; ctx.beginPath(); ctx.roundRect(24, y, 312, rows.length > 9 ? 40 : 42, 11); ctx.fill();
      ctx.strokeStyle = 'rgba(190,215,240,0.25)'; ctx.lineWidth = 1; ctx.stroke();
      if (r.type === 'lvl') {
        text(r.label, 40, y + 19, 13.5, '#ffe9b8', 'left', 700);
        text(Math.round(v * 100) + '%', 40, y + 34, 10.5, 'rgba(225,238,250,0.85)', 'left', 700);
        button(g.minus, '−', null, false, v > 0);
        button(g.plus, '+', null, false, v < 1);
        ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(g.bar.x, y + 18, g.bar.w, 6);
        ctx.fillStyle = '#ffd95a'; ctx.fillRect(g.bar.x, y + 18, g.bar.w * v, 6);
      } else {
        text(r.label, 40, y + 26, 13.5, '#ffe9b8', 'left', 700);
        const lb = r.type === 'lang' ? (I18N.lang === 'en' ? 'ENGLISH' : 'TÜRKÇE') : r.type === 'tog' ? (v ? 'AÇIK' : 'KAPALI') : r.type === 'size' ? (v ? 'BÜYÜK' : 'NORMAL') : (v ? 'SAĞDA' : 'SOLDA');
        button(g.tog, lb, null, r.type === 'tog' && !!v, true);
      }
      if (r.k === 'cb' && v) {      // renk körü önizleme: desenli tehlike örneği
        ctx.save(); ctx.beginPath(); ctx.rect(176, y + 9, 28, 24); ctx.clip(); ctx.fillStyle = 'rgba(255,196,40,0.35)'; ctx.fillRect(176, y + 9, 28, 24);
        ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2; ctx.beginPath(); for (let hx = 150; hx < 210; hx += 7) { ctx.moveTo(hx, y + 9); ctx.lineTo(hx + 24, y + 33); } ctx.stroke(); ctx.restore();
      }
    }
    if (window.__bgInstall) button({ x: 24, y: 548, w: 140, h: 36 }, 'ANA EKRANA EKLE', null, true, true);
    button(BTN.storeBack, 'GERİ', null, false, true);
  }
  function settingsTap(p) {
    const rows = setRows();
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i], y = setRowY(i), g = setGeo(y);
      if (r.type === 'lvl') {
        if (inBtn(p, g.minus)) { G.set[r.k] = Math.max(0, Math.round((G.set[r.k] - 0.1) * 10) / 10); saveSet(); A.play('click'); return; }
        if (inBtn(p, g.plus)) { G.set[r.k] = Math.min(1, Math.round((G.set[r.k] + 0.1) * 10) / 10); saveSet(); A.play('click'); return; }
        if (inBtn(p, g.bar)) { G.set[r.k] = Math.round(clamp((p.x - g.bar.x) / g.bar.w, 0, 1) * 10) / 10; saveSet(); A.play('click'); return; }
      } else if (r.type === 'lang') { if (inBtn(p, g.tog)) { I18N.toggle(); A.play('click'); return; }
      } else if (inBtn(p, g.tog)) { G.set[r.k] = G.set[r.k] ? 0 : 1; saveSet(); A.play('click'); if (r.k === 'vib') vib(60); if (r.k === 'lowq') resize(); return; }
    }
    if (window.__bgInstall && inBtn(p, { x: 24, y: 548, w: 140, h: 36 })) { try { window.__bgInstall.prompt(); } catch (_) { } return; }
    if (inBtn(p, BTN.storeBack)) closePage();
  }
  function shareScore() {      // skor kartı üret ve paylaş (ya da indir)
    try {
      const c = document.createElement('canvas'); c.width = 720; c.height = 1280; const x = c.getContext('2d');
      const g = x.createLinearGradient(0, 0, 0, 1280); g.addColorStop(0, '#071a2c'); g.addColorStop(1, '#0c2236'); x.fillStyle = g; x.fillRect(0, 0, 720, 1280);
      for (let i = 0; i < 90; i++) { x.fillStyle = 'rgba(230,240,255,' + (0.3 + hash(i) * 0.6) + ')'; x.fillRect(hash(i * 7.3) * 720, hash(i * 3.1 + 1) * 1280, 3, 3); }
      const T = (s2, yy, size, col, w) => { x.font = (w || 700) + ' ' + size + 'px ' + FONT; x.textAlign = 'center'; x.fillStyle = 'rgba(0,0,0,0.6)'; x.fillText(s2, 362, yy + 3); x.fillStyle = col; x.fillText(s2, 360, yy); };
      T('BUZUL GEÇİDİ', 150, 96, '#ffffff'); T('KRİYO-7 · YAKIT KURYESİ', 200, 30, '#ffcf8a', 500);
      T(G.daily ? 'GÜNÜN ETABI · ' + dailyKey() : G.won ? 'EVE ULAŞTIM!' : 'YOLCULUK BİTTİ', 330, 44, G.won ? '#7dffb0' : '#ffe9b8');
      T(String(G.score).padStart(6, '0'), 470, 150, '#ffffff'); T('PUAN', 520, 30, 'rgba(190,215,240,0.9)', 500);
      T('ETAP ' + (G.sec + 1) + ' / ' + MAXLV, 600, 44, '#ffd95a');
      if (window.COS) { x.save(); x.translate(240, 820); x.scale(7, 7); COS.drawSled(x, G.sled, 3, G.t); x.restore(); COS.drawAvatar(x, G.av, 480, 800, 100, G.t); T(COS.SLEDS[G.sled].name, 960, 34, '#ffffff'); T(COS.AVATARS[G.av].name, 1000, 28, '#ffe9b8', 500); }
      T('EN İYİ  ' + String(G.hi).padStart(6, '0'), 1100, 32, '#ffcf8a', 500);
      T('slmn-core.github.io/buzul-gecidi', 1200, 28, 'rgba(190,215,240,0.8)', 500);
      c.toBlob(function (blob) {
        if (!blob) return;
        const file = new File([blob], 'buzul-gecidi-skor.png', { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) navigator.share({ files: [file], title: 'Buzul Geçidi', text: ((s) => (window.I18N ? I18N.t(s) : s))('Buzul Geçidi’nde ' + G.score + ' puan! Etap ' + (G.sec + 1)) }).catch(NOP);
        else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'buzul-gecidi-skor.png'; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2000); }
      }, 'image/png');
      A.play('buy');
    } catch (_) { A.play('deny'); }
  }
  // ---- Bulut: kayıt birleştirme, skor gönderme, liderlik sayfası
  const cloudOn = () => !!(window.CLOUD && CLOUD.enabled && CLOUD.enabled());
  const pflySave = () => { const o = {}; for (const id in PFLY) o[id] = Math.floor(PFLY[id]); return o; };
  function saveObj() {
    let meta = null; try { meta = JSON.parse(store('bg_meta') || 'null'); } catch (_) { meta = null; }
    return { coins: G.coins, hi: G.hi, best: G.best, fly: Math.floor(G.fly), pfly: pflySave(), bossCp: G.bossCp, sleds: G.ownS.slice(), avs: G.ownA.slice(), sled: G.ownS.includes(G.sled) ? G.sled : +(store('bg_sled') || 0), av: G.ownA.includes(G.av) ? G.av : +(store('bg_av') || 0), meta: meta, updatedAt: parseInt(store('bg_saved_at') || '0', 10) || 0 };
  }
  function applySave(o) {
    if (!o) return;
    G.coins = o.coins | 0; G.hi = o.hi | 0; G.best = o.best | 0; G.fly = +o.fly || 0; G.bossCp = o.bossCp | 0;
    G.ownS = Array.isArray(o.sleds) && o.sleds.length ? o.sleds : [0]; G.ownA = Array.isArray(o.avs) && o.avs.length ? o.avs : [0];
    if (o.sled != null) G.sled = o.sled | 0; if (o.av != null) G.av = o.av | 0;
    if (o.pfly && typeof o.pfly === 'object') { for (const id in o.pfly) PFLY[id] = Math.max(pilotSec(id), +o.pfly[id] || 0); store('bg_pfly', JSON.stringify(PFLY)); }      // pilot rütbe süreleri
    store('bg_coins', String(G.coins)); store('bg_hi', String(G.hi)); store('bg_stage', String(G.best)); store('bg_fly', String(Math.floor(G.fly))); store('bg_bosscp', String(G.bossCp));
    store('bg_sleds', JSON.stringify(G.ownS)); store('bg_avs', JSON.stringify(G.ownA)); store('bg_sled', String(G.sled)); store('bg_av', String(G.av));
    if (o.meta) { store('bg_meta', JSON.stringify(o.meta)); if (window.META) META.init(UI); }
  }
  function cloudPush() { if (!cloudOn() || !CLOUD.user()) return; store('bg_saved_at', String(Date.now())); CLOUD.pushSave(saveObj()); }
  function cloudSync() {      // girişte: bulut + yerel birleşir, ikisine de yazılır
    if (!cloudOn() || !CLOUD.user()) return;
    CLOUD.pullSave().then(function (remote) {
      const merged = CLOUD.merge(saveObj(), remote);
      applySave(merged); store('bg_saved_at', String(Date.now())); CLOUD.pushSave(merged);
      G.toasts.push({ title: 'BULUT KAYDI BİRLEŞTİ', sub: CLOUD.user().name, reward: 0, t: 0 });
    });
  }
  if (window.CLOUD && CLOUD.onChange) CLOUD.onChange(function (u) { if (u) cloudSync(); });
  const LB = { tab: 0, rows: null, busy: false, err: '' };
  function lbLoad() {
    LB.rows = null; LB.err = '';
    if (!cloudOn()) { LB.err = 'offline'; return; }
    LB.busy = true;
    const tab = LB.tab;
    const pr = LB.tab === 2 ? CLOUD.dailyBoard(dailyKey(), 50) : CLOUD.leaderboard(LB.tab === 1 ? 'week' : 'all', 50);
    pr.then(function (rows) { if (LB.tab !== tab) return; LB.err = rows ? '' : 'hata'; LB.rows = rows; LB.busy = false; }).catch(function () { LB.err = 'hata'; LB.busy = false; });
  }
  const LB_TAB = [{ x: 24, y: 76, w: 100, h: 30 }, { x: 130, y: 76, w: 100, h: 30 }, { x: 236, y: 76, w: 100, h: 30 }];
  const LB_BTN = { x: 40, y: 540, w: 280, h: 40 };
  function drawLb() {
    dim(0.86);
    text('LİDERLİK', W / 2, 44, 26, '#ffffff', 'center', 700);
    const names = ['TÜM ZAMANLAR', 'BU HAFTA', 'BUGÜN'];
    for (let q = 0; q < 3; q++) {
      const b = LB_TAB[q], on = LB.tab === q;
      ctx.fillStyle = on ? '#f26a1b' : 'rgba(8,18,30,0.8)'; ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 9); ctx.fill();
      ctx.strokeStyle = on ? 'rgba(255,220,180,0.8)' : 'rgba(190,215,240,0.35)'; ctx.lineWidth = 1.4; ctx.stroke();
      fitText(names[q], b.x + b.w / 2, b.y + 21, 13, b.w - 10, on ? '#ffffff' : 'rgba(225,238,250,0.75)', 700);
    }
    const u = cloudOn() && CLOUD.user();
    if (!cloudOn()) {
      text('Çevrimiçi liderlik yakında.', W / 2, 250, 17, '#ffe9b8', 'center', 700);
      text('Şimdilik kendi rekorların:', W / 2, 280, 13, 'rgba(190,215,240,0.85)', 'center', 500);
      text('EN İYİ PUAN  ' + String(G.hi).padStart(6, '0'), W / 2, 318, 18, '#ffffff', 'center', 700);
      text('EN UZAK ETAP  ' + G.best, W / 2, 346, 15, '#ffcf8a', 'center', 700);
      text('BUGÜNÜN ETABI  ' + (dailyBest() || '—'), W / 2, 372, 15, '#ffcf8a', 'center', 700);
    } else if (LB.busy) text('Yükleniyor…', W / 2, 300, 15, '#ffffff', 'center', 500);
    else if (LB.err) text('Liste alınamadı. Bağlantını kontrol et.', W / 2, 300, 14, '#ff8f80', 'center', 500);
    else if (LB.rows) {
      if (!LB.rows.length) text('Henüz skor yok. İlk sen ol!', W / 2, 300, 15, '#ffe9b8', 'center', 700);
      for (let i = 0; i < Math.min(14, LB.rows.length); i++) {
        const r = LB.rows[i], y = 128 + i * 28;
        if (r.me) { ctx.fillStyle = 'rgba(255,217,90,0.14)'; ctx.fillRect(24, y - 19, 312, 26); }
        text(String(r.rank), 44, y, 13, i < 3 ? '#ffd95a' : 'rgba(190,215,240,0.85)', 'right', 700);
        fitText(r.name || 'Pilot', 60 + 80, y, 13.5, 150, r.me ? '#ffe9b8' : '#ffffff', 700);
        text(String(r.score), 290, y, 13.5, '#ffffff', 'right', 700);
        text('E' + (r.stage + 1), 328, y, 11, 'rgba(190,215,240,0.75)', 'right', 500);
      }
    }
    if (cloudOn() && !u) text('Skorunu kaydetmek için giriş yap.', W / 2, 522, 14, '#ffe9b8', 'center', 500);
    if (cloudOn()) button(LB_BTN, u ? 'ÇIKIŞ YAP · ' + (u.name || '') : 'GOOGLE İLE GİRİŞ YAP', null, !u, true);
    button(BTN.storeBack, 'GERİ', null, false, true);
  }
  function lbTap(p) {
    for (let q = 0; q < 3; q++) if (inBtn(p, LB_TAB[q])) { LB.tab = q; lbLoad(); A.play('click'); return; }
    if (cloudOn() && inBtn(p, LB_BTN)) { if (CLOUD.user()) { CLOUD.signOut(); A.play('click'); } else CLOUD.signIn(); return; }
    if (inBtn(p, BTN.storeBack)) closePage();
  }
  // ---- Koleksiyon sayfası
  const cdxCard = (i) => ({ x: 24 + (i % 3) * 106, y: 110 + Math.floor(i / 3) * 124 - (G.cdScroll || 0), w: 98, h: 116 });
  const cdxMax = () => Math.max(0, Math.ceil(CODEX.length / 3) * 124 - 470);
  function codexPortrait(c, x, y, sc, t) {      // sentetik varlıkla gerçek çizim fonksiyonlarını kullan
    ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
    try {
      if (c.fortPower) fortDrawModule(c.fortPower, 0, 0, 1);
      else if (c.power) { if (window.PICK) PICK.draw(ctx, c.k.slice(3), 0, 0); }
      else if (c.k === 'meteor') { if (window.FOES && FOES.drawMeteor) FOES.drawMeteor(ctx, { r: 13, rot: t, ph: 0 }, 0, 0, t); }
      else if (c.k.indexOf('boss') === 0) FOES.drawBoss(ctx, { type: 'boss', kind: +c.k.slice(4), hp: 10, maxHp: 10, flash: 0, spin: t, ph: 0, ulti: 0, lunge: 0 }, 0, 0, t);
      else if (c.k.indexOf('mini') === 0) { if (window.FOES && FOES.drawMini) FOES.drawMini(ctx, { type: 'mini', mk: +c.k.slice(4), hp: 10, maxHp: 10, flash: 0, spin: t, ph: 0, ulti: 0, lunge: 0 }, 0, 0, t); }
      else {
        const e = { type: c.k, x: 0, wy: P.wy, vx: 60, hw: (SIZE[c.k] || [8, 8])[0], hh: (SIZE[c.k] || [8, 8])[1], hp: 2, cd: 2, rate: 2, hard: 1, flash: 0, ph: 0, ang: Math.PI / 2, vol: 2, armed: true, up: true, sub: 0, charge: 0.6, dead: false, minX: -40, maxX: 40, on: true, warn: false, r: 30, spin: t };
        drawEnt(e, 0, 0);
      }
    } catch (_) { }
    ctx.restore();
  }
  function drawCodex() {
    dim(0.88);
    text('KOLEKSİYON', W / 2, 44, 26, '#ffffff', 'center', 700);
    text(CODEX.length + ' kart', W / 2, 68, 12.5, 'rgba(190,215,240,0.85)', 'center', 500);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 100, W, 486); ctx.clip();
    for (let i = 0; i < CODEX.length; i++) {
      const c = CODEX[i], b = cdxCard(i); if (b.y > 600 || b.y + b.h < 90) continue;
      const boss = c.k.indexOf('boss') === 0, mini = c.k.indexOf('mini') === 0;
      const bg = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
      bg.addColorStop(0, boss ? 'rgba(70,30,60,0.95)' : mini ? 'rgba(60,46,16,0.95)' : 'rgba(18,36,56,0.95)'); bg.addColorStop(1, 'rgba(6,14,24,0.96)');
      ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 10); ctx.fill();
      ctx.strokeStyle = boss ? 'rgba(255,122,209,0.6)' : mini ? 'rgba(255,207,138,0.6)' : 'rgba(190,215,240,0.4)'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.save(); ctx.beginPath(); ctx.roundRect(b.x + 2, b.y + 2, b.w - 4, 70, 9); ctx.clip();
      { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(b.x + b.w / 2, b.y + 38, 34, boss ? '255,122,209' : mini ? '255,200,120' : '110,170,255', 0.18); ctx.restore(); codexPortrait(c, b.x + b.w / 2, b.y + 38, boss ? 0.56 : mini ? 0.9 : c.power ? 1.95 : 1.53, G.t + i); }
      ctx.restore();
      fitText(c.n, b.x + b.w / 2, b.y + 90, 11.5, b.w - 8, '#ffffff', 700);
      text(c.c, b.x + b.w / 2, b.y + 106, 9.5, c.fortPower ? '#8fe9fa' : 'rgba(190,215,240,0.85)', 'center', 500);
      if (CDX.kills[c.k]) { ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.roundRect(b.x + b.w - 30, b.y + 4, 26, 14, 7); ctx.fill(); text('×' + CDX.kills[c.k], b.x + b.w - 17, b.y + 14.5, 9.5, '#ffd95a', 'center', 700); }
    }
    ctx.restore();
    if (cdxMax() > 0) { const f = (G.cdScroll || 0) / cdxMax(); ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(W - 10, 110, 3, 470); ctx.fillStyle = '#ffd95a'; ctx.fillRect(W - 10, 110 + f * 410, 3, 60); }
    button(BTN.storeBack, 'GERİ', null, false, true);
    if (G.cdSel != null) drawCodexDetail(CODEX[G.cdSel]);
  }
  function drawCodexDetail(c) {
    dim(0.7);
    const boss = c.k.indexOf('boss') === 0, mini = c.k.indexOf('mini') === 0, y0 = 90;
    ctx.fillStyle = 'rgba(8,18,30,0.97)'; ctx.beginPath(); ctx.roundRect(22, y0, 316, 470, 16); ctx.fill();
    ctx.strokeStyle = boss ? 'rgba(255,122,209,0.7)' : mini ? 'rgba(255,207,138,0.7)' : 'rgba(190,215,240,0.45)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.save(); ctx.beginPath(); ctx.roundRect(34, y0 + 12, 292, 150, 12); ctx.clip();
    ctx.fillStyle = 'rgba(2,10,20,0.6)'; ctx.fillRect(34, y0 + 12, 292, 150);
    { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(W / 2, y0 + 88, 70, boss ? '255,122,209' : mini ? '255,200,120' : '110,170,255', 0.25); ctx.restore(); codexPortrait(c, W / 2, y0 + 88, boss ? 1.08 : mini ? 1.8 : c.power ? 3.55 : 2.9, G.t); }
    ctx.restore();
    text(c.n, W / 2, y0 + 192, 22, '#ffffff', 'center', 700);
    text(c.c + (!c.power ? '  ·  ' + (c.pts ? c.pts + ' PUAN' : 'PUAN YOK') : ''), W / 2, y0 + 212, 12, boss ? '#ff9fe0' : mini ? '#ffcf8a' : 'rgba(190,215,240,0.85)', 'center', 700);
    if (c.power) { const words = (window.I18N ? I18N.t(c.d) : c.d).split(' '); let line = '', ly = y0 + 250; for (let i = 0; i < words.length; i++) { const tst = line ? line + ' ' + words[i] : words[i]; ctx.font = '500 14px ' + FONT; if (ctx.measureText(tst).width > 280 && line) { text(line, W / 2, ly, 14, '#ffffff', 'center', 500); line = words[i]; ly += 20; } else line = tst; } if (line) text(line, W / 2, ly, 14, '#ffffff', 'center', 500); }
    else {
      const words = (window.I18N ? I18N.t(c.d) : c.d).split(' '); let line = '', ly = y0 + 240;
      for (let i = 0; i < words.length; i++) { const tst = line ? line + ' ' + words[i] : words[i]; ctx.font = '500 13px ' + FONT; if (ctx.measureText(tst).width > 280 && line) { text(line, W / 2, ly, 13, 'rgba(225,238,250,0.92)', 'center', 500); line = words[i]; ly += 18; } else line = tst; }
      if (line) text(line, W / 2, ly, 13, 'rgba(225,238,250,0.92)', 'center', 500);
      const rows = [['SALDIRI', c.atk], ['HIZ', c.spd], ['TEHLİKE', c.dng]], by = y0 + 312;
      for (let r = 0; r < rows.length; r++) {
        text(rows[r][0], 60, by + r * 26, 11.5, '#ffe9b8', 'left', 700);
        for (let q = 0; q < 5; q++) { ctx.fillStyle = q < rows[r][1] ? (r === 2 ? '#ff7a6a' : '#ffd95a') : 'rgba(255,255,255,0.15)'; ctx.beginPath(); ctx.roundRect(150 + q * 30, by + r * 26 - 9, 24, 9, 3); ctx.fill(); }
      }
      text('CAN ' + (c.hp ? c.hp + (boss || mini ? ' (silahına göre artar)' : '') : '—'), 60, by + 82, 11.5, 'rgba(190,215,240,0.85)', 'left', 500);
      text('İLK GÖRÜLDÜĞÜ ETAP: ' + (CDX.seen[c.k] || '—') + '   ·   YENİLEN: ' + (CDX.kills[c.k] || 0), 60, by + 100, 11.5, 'rgba(190,215,240,0.85)', 'left', 500);
    }
    button({ x: 110, y: y0 + 420, w: 140, h: 36 }, 'GERİ', null, true, true);
  }
  function codexTap(p) {
    if (G.cdSel != null) { G.cdSel = null; A.play('click'); return; }
    if (inBtn(p, BTN.storeBack)) { closePage(); return; }
    for (let i = 0; i < CODEX.length; i++) if (inBtn(p, cdxCard(i)) && p.y > 100 && p.y < 586) { G.cdSel = i; A.play('click'); return; }
  }
  // ---- Günlük giriş ödülü: her gün artar (7 günlük döngü), bir gün atlanırsa başa döner
  const GIFT = [20, 30, 45, 60, 80, 110, 150];
  const dayStr = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  function giftCheck() {
    const today = dayStr(new Date()), last = store('bg_glast') || '';
    if (last === today || G.mode !== 'title') return;
    const y = new Date(); y.setDate(y.getDate() - 1);
    const streak = last === dayStr(y) ? (parseInt(store('bg_gstreak') || '0', 10) % 7) + 1 : 1;
    G.gift = { day: streak, reward: GIFT[streak - 1], t: 0, today: today };
  }
  const GIFT_BTN = { x: 70, y: 430, w: 220, h: 44 };
  function giftClaim() {
    const g = G.gift; if (!g || g.t < 0.4) return;
    G.coins += g.reward; store('bg_coins', String(G.coins)); store('bg_glast', g.today); store('bg_gstreak', String(g.day));
    G.gift = null; A.play('buy'); A.play('extraLife'); cloudPush();
  }
  function drawGift() {
    const g = G.gift; g.t += 1 / 60;
    const a = Math.min(1, g.t * 5);
    dim(0.7 * a);
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(8,18,30,0.97)'; ctx.beginPath(); ctx.roundRect(24, 170, 312, 320, 16); ctx.fill();
    ctx.strokeStyle = '#ffd95a'; ctx.lineWidth = 1.6; ctx.stroke();
    text('GÜNLÜK ÖDÜL', W / 2, 206, 24, '#ffffff', 'center', 700);
    text(g.day + '. GÜN · her gün gel, ödül büyüsün', W / 2, 228, 12, 'rgba(190,215,240,0.85)', 'center', 500);
    for (let i = 0; i < 7; i++) {
      const bx = 34 + i * 42, by = 250, got = i < g.day - 1, now = i === g.day - 1;
      ctx.fillStyle = now ? 'rgba(255,217,90,0.25)' : got ? 'rgba(125,255,176,0.12)' : 'rgba(255,255,255,0.06)'; ctx.beginPath(); ctx.roundRect(bx, by, 38, 62, 8); ctx.fill();
      ctx.strokeStyle = now ? '#ffd95a' : got ? 'rgba(125,255,176,0.6)' : 'rgba(190,215,240,0.25)'; ctx.lineWidth = now ? 2 : 1; ctx.stroke();
      text((i + 1) + '. G', bx + 19, by + 14, 9.5, 'rgba(190,215,240,0.85)', 'center', 700);
      coinIcon(bx + 19, by + 32, i === 6 ? 7.5 : 5.5, now ? 0.4 + 0.6 * Math.abs(Math.cos(G.t * 3)) : 1);
      text(String(GIFT[i]), bx + 19, by + 55, 11, got ? '#7dffb0' : '#ffd95a', 'center', 700);
    }
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(W / 2, 370, 60, '255,210,90', 0.3 + 0.1 * Math.sin(G.t * 3)); ctx.restore();
    coinIcon(W / 2 - 34, 368, 12, 0.4 + 0.6 * Math.abs(Math.cos(G.t * 2.5)));
    text('+' + g.reward, W / 2 - 14, 378, 30, '#ffd95a', 'left', 700);
    button(GIFT_BTN, 'AL', null, true, true);
    ctx.restore();
  }
  function toMenu() {      // oyun bittikten sonra ana menüye dön
    G.mode = 'title'; G.boss = null; G.help = false; clearUltis(); shells.length = 0; orbs.length = 0; shots.length = 0;
    mouse.down = false; unlockPointer(); A.stopMusic(); A.stopEngine(); A.setCharging(false); A.setLowHeat(false); A.setWind(0); A.setWeaponCharge(0); A.play('click');
    if (G.sec > 0 && !G.endless && !G.daily && !G.weekly) { G.last = G.sec; store('bg_last', String(G.sec)); }      // çıkılan etap devam noktası olur
    giftCheck();
  }
  // Altın harcayıp k. etabın başından devam et (puan sıfırlanır)
  // altın yetmezse son yenilen bekçinin ardından bedava başla
  const CONTINUE_GEAR = [
    { key: 'wing', name: 'YARDIMCI DRON', detail: 'Sol yanında ateş eder', icon: 'wing', price: 110 },
    { key: 'double', name: 'ÇİFT ATIŞ', detail: 'En az iki namludan ateş', icon: 'pw', price: 90 },
    { key: 'mag', name: 'MIKNATIS', detail: 'Yakındaki altın ve kartları çeker', icon: 'mag', price: 60 },
    { key: 'shield', name: 'BUZ KALKANI', detail: 'Bir darbeyi karşılar', icon: 'sh', price: 70 },
    { key: 'fuel', name: 'YEDEK YAKIT', detail: 'Yakıt %20’ye inince bir kez +35', icon: 'fu', price: 50 }
  ];
  const CONTINUE_SETS = [
    { name: 'HÜCUM SETİ', detail: 'Dron + Çift Atış + Kalkan · Altın Kasası için', keys: ['wing', 'double', 'shield'], price: 230 },
    { name: 'TOPLAYICI SETİ', detail: 'Mıknatıs + Kalkan + Yakıt', keys: ['mag', 'shield', 'fuel'], price: 150 }
  ];
  const continueGear = () => G.continueGear;
  const wingLevel = () => Math.max(G.wing, continueGear()?.wing ? 1 : 0);
  const magLevel = () => Math.max(G.mag, continueGear()?.mag ? 1 : 0);
  const shieldLevel = () => G.shield + Number(!!continueGear()?.shield);
  const wingSides = () => G.wing ? [-1, 1] : [-1];
  const SHOP_ITEMS = [...CONTINUE_GEAR, ...CONTINUE_SETS];
  const SHOP_GO = { x: 24, y: 491, w: 312, h: 44 };
  const SHOP_PLAIN = { x: 24, y: 541, w: 312, h: 39 };
  const shopBtn = (i) => ({ x: 24, y: i < 5 ? 125 + i * 48 : 378 + (i - 5) * 49, w: 312, h: 43 });
  function shopDiscount(set) {
    return CONTINUE_GEAR.filter(item => set.keys.includes(item.key)).reduce((sum, item) => sum + item.price, 0) - set.price;
  }
  function shopCost() {
    const chosen = G.shopSelection;
    const items = CONTINUE_GEAR.reduce((sum, item) => sum + (chosen.has(item.key) ? item.price : 0), 0);
    const discount = Math.max(0, ...CONTINUE_SETS.map(set => set.keys.every(key => chosen.has(key)) ? shopDiscount(set) : 0));
    return contCost(G.shopK) + items - discount;
  }
  function shopBack() {
    G.mode = G.shopFrom || 'title';
    G.drag = null;
    A.play('click');
  }
  function shopToggle(i) {
    const item = SHOP_ITEMS[i];
    const keys = item.keys || [item.key];
    const selected = keys.every(key => G.shopSelection.has(key));
    for (const key of keys) {
      if (selected) G.shopSelection.delete(key);
      else G.shopSelection.add(key);
    }
    A.play('click');
  }
  function shopPick(armed) {
    if (G.mode !== 'shop') return;
    const equipped = armed && G.shopSelection.size > 0;
    const cost = equipped ? shopCost() : contCost(G.shopK);
    if ((armed && !equipped) || G.coins < cost) { G.deny = 0.5; A.play('deny'); return; }
    const gear = equipped ? Object.fromEntries([...G.shopSelection].map(key => [key, true])) : null;
    const stage = G.shopK;
    G.coins -= cost;
    store('bg_coins', String(G.coins));
    startGame(stage);
    G.continueGear = gear;
    if (gear) { A.play('powerUp'); pop(P.x, P.wy + 40, 'EKİPMAN HAZIR', '#ffcf8a'); }
    cloudPush();
  }
  function shopPointer(p, isMouse) {
    if (inBtn(p, BTN.storeBack)) { shopBack(); return; }
    const i = SHOP_ITEMS.findIndex((_, index) => inBtn(p, shopBtn(index)));
    if (i >= 0) { G.shopFocus = -1; shopToggle(i); return; }
    const armed = inBtn(p, SHOP_GO);
    if (armed || inBtn(p, SHOP_PLAIN)) {
      if (isMouse) mouse.active = true;
      shopPick(armed);
    }
  }
  function shopPad(hit) {
    if (hit[1]) { shopBack(); return; }
    if (hit[12] || hit[13]) G.shopFocus = clamp(G.shopFocus + (hit[12] ? -1 : 1), 0, SHOP_ITEMS.length - 1);
    if (hit[0]) { G.shopFocus = Math.max(0, G.shopFocus); shopToggle(G.shopFocus); }
    if (hit[9]) shopPick(true);
    if (hit[3]) shopPick(false);
  }
  function drawShop() {
    dim(0.89);
    text('DEVAM · ETAP ' + (G.shopK + 1), W / 2, 51, 30, '#f2f8ff', 'center', 700);
    text(G.coins + ' ALTIN', W / 2, 78, 16, '#ffda79', 'center', 700);
    text('EKİPMAN · TUR BOYUNCA', W / 2, 111, 13, '#a8cce4', 'center', 700);
    for (const [i, item] of SHOP_ITEMS.entries()) {
      const b = shopBtn(i), isSet = !!item.keys;
      const selected = (item.keys || [item.key]).every(key => G.shopSelection.has(key));
      titleButtonFace(b, selected ? 'ice' : isSet ? 'gold' : 'navy');
      if (G.shopFocus === i) {
        ctx.strokeStyle = '#fff0b2'; ctx.lineWidth = 1.5;
        ctx.strokeRect(b.x + 4, b.y + 4, b.w - 8, b.h - 8);
      }
      if (item.icon && window.PICK && PICK.has(item.icon)) PICK.draw(ctx, item.icon, b.x + 24, b.y + 21, 0.72);
      if (isSet) coinIcon(b.x + 24, b.y + 21, 7, 1);
      fitText(item.name, W / 2, b.y + 18, 15, 200, '#f3faff', 700);
      fitText(item.detail, W / 2, b.y + 34, 11, 208, '#b8d3e7', 500);
      text((selected ? '✓ ' : '') + item.price, b.x + b.w - 14, b.y + 25, 14, '#ffdc86', 'right', 700);
    }
    const total = shopCost(), base = contCost(G.shopK);
    text('HAZIR SETLER', W / 2, 365, 13, '#ffda79', 'center', 700);
    const can = G.shopSelection.size > 0 && G.coins >= total;
    button(SHOP_GO, total + ' ALTINLA DEVAM ET', G.shopSelection.size ? 'Etap bedeli ' + base + ' + ekipman ' + (total - base) : 'Ekipman veya set seç', true, can,
      G.deny > 0 && !can ? Math.sin(G.deny * 60) * 2 : 0);
    button(SHOP_PLAIN, 'EKİPMANSIZ DEVAM', base ? base + ' altın' : 'BEDAVA', false, G.coins >= base);
    button(BTN.storeBack, 'GERİ', null, false, true);
  }
  function contK(k) { return G.coins >= contCost(k) || G.bossCp < 1 ? k : Math.min(k, G.bossCp); }
  function tryContinue(k) {
    k = contK(k);
    const cost = contCost(k);
    if (k < 1 || G.coins < cost) { G.deny = 0.5; A.play('deny'); return false; }
    A.play('click');
    G.shopK = k; G.shopFrom = G.mode; G.mode = 'shop';      // devam öncesi: silahlı mı silahsız mı
    G.shopSelection = new Set(); G.shopFocus = -1;
    mouse.down = false;
    return true;
  }

