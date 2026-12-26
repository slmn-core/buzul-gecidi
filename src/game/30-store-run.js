  // ---- Mağaza: altınla kızak ve avatar
  const STORE_TAB = [{ x: 24, y: 76, w: 150, h: 30 }, { x: 186, y: 76, w: 150, h: 30 }];
  const storeCard = (i) => ({ x: 24 + (i % 2) * 162, y: 114 + Math.floor(i / 2) * 134 - (G.stScroll || 0), w: 150, h: 126 });
  const stMaxScroll = () => Math.max(0, Math.ceil(storeList().length / 2) * 134 - 402);
  function stScrollTo(i) { const top = 114 + Math.floor(i / 2) * 134, sc = G.stScroll || 0; if (top - sc < 114) G.stScroll = Math.max(0, top - 114); else if (top + 126 - sc > 516) G.stScroll = Math.min(stMaxScroll(), top + 126 - 516); }
  const stInfo = (i) => (G.stTab === 2 ? TRAILS.map((t) => ({ req: 1, tags: ['MOTOR İZİ'], pa: t.desc })) : G.stTab ? PILOT_INFO : SHIP_INFO)[storeCatalog().indexOf(storeList()[i])] || { req: 1, tags: [], pa: '' };
  const stLocked = (i, it) => !stOwned(it) && pilotLevel() < stInfo(i).req;
  const storeCatalog = () => G.stTab === 2 ? TRAILS : window.COS ? (G.stTab ? COS.AVATARS : COS.SLEDS) : [];
  const storeList = () => G.stOwnedOnly ? storeCatalog().filter(stOwned) : storeCatalog();
  const stOwnList = () => [G.ownS, G.ownA, G.ownT][G.stTab];
  const stCurId = () => [G.sled, G.av, G.trail][G.stTab];
  const stOwned = (it) => ((testLoadout || freeLoadout) && G.stTab < 2) || stOwnList().includes(it.id);
  const stEquipped = () => { const L = storeList(), c = stCurId(); for (let i = 0; i < L.length; i++) if (L[i].id === c) return i; return 0; };
  const stFocusBuy = () => { const it = storeList()[G.stCur]; return it && !stOwned(it) ? it : null; };      // odaktaki alınmamış ürün: satın al düğmesi görünür
  function unlockAll() {      // test: tüm gemi ve pilotlar açılır
    if (!window.COS || testLoadout) return;
    G.ownS = COS.SLEDS.map((x) => x.id); G.ownA = COS.AVATARS.map((x) => x.id);
    store('bg_sleds', JSON.stringify(G.ownS)); store('bg_avs', JSON.stringify(G.ownA));
    G.toasts.push({ title: 'TEST · TÜM GEMİ VE PİLOTLAR AÇILDI', sub: '', reward: 0, t: 0 }); A.play('lapDone');
  }
  function openStore(tab) { if (unlGate('store')) return; G.stOwnedOnly = tab != null; G.stTab = tab ?? Math.min(G.stTab || 0, 1); G.mode = 'store'; G.stCur = stEquipped(); G.stKb = false; G.stScroll = 0; stScrollTo(G.stCur); A.play('click'); }
  function closeStore() { G.stOwnedOnly = false; G.mode = 'title'; }
  function storeTab(q) { if (G.stTab !== q) { G.stTab = q; G.stCur = stEquipped(); G.stScroll = 0; stScrollTo(G.stCur); A.play('click'); } }
  function stEquip(it) { if (G.stTab === 2) { G.trail = it.id; store('bg_trail', String(it.id)); } else if (G.stTab) { G.av = it.id; if (freeLoadout) store('bg_free_av', String(it.id)); if (G.ownA.includes(it.id)) store('bg_av', String(it.id)); } else { G.sled = it.id; if (G.ownS.includes(it.id)) store('bg_sled', String(it.id)); } }
  function storePick(i) {      // karta dokunmak: sahipsen kuşanır, değilse sadece seçer (satın almaz)
    const it = storeList()[i];
    if (!it) return;
    G.stCur = i;
    if (stOwned(it)) { stEquip(it); A.play('powerUp'); } else A.play('click');
  }
  function storeBuy() {
    const it = stFocusBuy();
    if (!it) return;
    if (stLocked(G.stCur, it) || G.coins < it.price) { G.deny = 0.5; G.stDeny = G.stCur; A.play('deny'); return; }
    G.coins -= it.price; store('bg_coins', String(G.coins));
    const own = stOwnList();
    own.push(it.id); store(['bg_sleds', 'bg_avs', 'bg_trails'][G.stTab], JSON.stringify(own));
    stEquip(it); G.stBuyT = 0; A.play('buy'); A.play('extraLife');
    if (window.META) metaNote(META.on('buy', { kind: ['ship', 'pilot', 'trail'][G.stTab], id: it.id })); cloudPush();
  }
  function storeKey(code) {      // klavye / kol: oklar gezinir, Enter alır ya da seçer, Q/E sekme, Esc geri
    const n = storeList().length;
    G.stKb = true;
    if (code === 'left') G.stCur = Math.max(0, G.stCur - 1);
    else if (code === 'right') G.stCur = Math.min(n - 1, G.stCur + 1);
    else if (code === 'up') G.stCur = Math.max(0, G.stCur - 2);
    else if (code === 'down') G.stCur = Math.min(n - 1, G.stCur + 2);
    else if (code === 'pick') { if (stFocusBuy()) storeBuy(); else storePick(G.stCur); }
    else if (code === 'tab0') storeTab(0);
    else if (code === 'tab1') storeTab(1);
    else if (code === 'back') closeStore();
    stScrollTo(G.stCur);
  }
  function fitText(s, x, y, size, maxW, color, weight) {
    const ts = txtScale();      // büyük yazıda da kutuya sığar
    ctx.font = (weight || 700) + ' ' + (size * ts) + 'px ' + FONT;
    const w = ctx.measureText(s).width;
    text(s, x, y, w > maxW ? Math.max(7 / ts, size * maxW / w) : size, color, 'center', weight);
  }
  function drawStore() {
    dim(0.86);
    text(G.stOwnedOnly ? 'HANGAR' : 'MAĞAZA', W / 2, 36, 26, '#ffffff', 'center', 700);
    coinIcon(24 + 6, 58, 5, 1); text(G.coins + ' altın', 24 + 14, 63, 14, '#ffd95a', 'left', 700);
    {      // pilot seviyesi ve ilerleme
      const lv = pilotLevel(), bx = 196, bw = 140;
      text('PİLOT SV ' + lv + (lv >= LV_MIN.length ? ' · EN ÜST' : ''), bx + bw, 58, 12, '#ffe9b8', 'right', 700);
      ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(bx, 63, bw, 4);
      ctx.fillStyle = '#ffd95a'; ctx.fillRect(bx, 63, bw * lvProgress(), 4);
    }
    for (let q = 0; q < 2; q++) {
      const b = STORE_TAB[q], on = G.stTab === q;
      ctx.fillStyle = on ? '#f26a1b' : 'rgba(8,18,30,0.8)'; ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 9); ctx.fill();
      ctx.strokeStyle = on ? 'rgba(255,220,180,0.8)' : 'rgba(190,215,240,0.35)'; ctx.lineWidth = 1.4; ctx.stroke();
      text(['GEMİLER', 'PİLOTLAR'][q], b.x + b.w / 2, b.y + 21, 15, on ? '#ffffff' : 'rgba(225,238,250,0.75)', 'center', 700);
    }
    const L = storeList(), cur = stCurId();
    if (!L.length) text('Yükleniyor…', W / 2, 320, 15, '#ffffff', 'center', 500);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 110, W, 406); ctx.clip();
    for (let i = 0; i < L.length; i++) {
      if (storeCard(i).y > 520 || storeCard(i).y + 126 < 110) continue;
      const it = L[i], c = storeCard(i), has = stOwned(it), sel = cur === it.id, can = G.coins >= it.price, lock = stLocked(i, it);
      const sh = G.deny > 0 && G.stDeny === i ? Math.sin(G.deny * 60) * 3 : 0, x = c.x + sh, px = x + c.w / 2, py = c.y + 48;
      const bg = ctx.createLinearGradient(0, c.y, 0, c.y + c.h);
      bg.addColorStop(0, sel ? 'rgba(70,46,16,0.96)' : 'rgba(18,36,56,0.94)'); bg.addColorStop(1, sel ? 'rgba(28,16,6,0.96)' : 'rgba(6,14,24,0.94)');
      ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(x, c.y, c.w, c.h, 12); ctx.fill();
      ctx.save(); ctx.beginPath(); ctx.roundRect(x + 2, c.y + 2, c.w - 4, c.h - 4, 10); ctx.clip();
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(px, py, 48, sel ? '255,200,90' : has ? '110,230,170' : '110,170,255', sel ? 0.28 : 0.16); ctx.restore();
      if (G.stTab === 2) {      // iz önizlemesi: gemi + akan iz parçacıkları
        for (let q = 0; q < 14; q++) {
          const f = ((G.t * 0.9 + q / 14 + i * 0.13) % 1), tr = TRAILS[it.id], col = tr.col ? tr.col[q % tr.col.length] : 'hsl(' + ((q * 26 + G.t * 120) % 360) + ',100%,70%)';
          const big = it.id === 4 ? 1.5 : it.id === 5 ? 1.3 : 1;
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - f; ctx.fillStyle = col;
          ctx.beginPath(); ctx.arc(px + Math.sin(q * 2.3 + G.t * 3) * 7 * f * big, py + 12 + f * 44, (3.6 - f * 2.2) * big, 0, 6.3); ctx.fill(); ctx.restore();
        }
        if (window.COS) { ctx.save(); ctx.translate(px, py - 6); ctx.scale(1.5, 1.5); COS.drawSled(ctx, G.sled, 0, G.t); ctx.restore(); }
      }
      else if (G.stTab) COS.drawAvatar(ctx, it.id, px, py, 38, G.t + i * 0.7);
      else {
        const tr = SHIP_TRAIL[it.id] || SHIP_TRAIL[0];
        for (let q = 0; q < 10; q++) {      // geminin kendi motor izi
          const f = ((G.t * 1.1 + q / 10 + i * 0.13) % 1), col = tr.col ? tr.col[q % tr.col.length] : 'hsl(' + ((q * 36 + G.t * 120) % 360) + ',100%,70%)';
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (1 - f) * 0.9; ctx.fillStyle = col;
          ctx.beginPath(); ctx.arc(px + Math.sin(q * 2.3 + G.t * 3) * 5 * f * tr.big, py + 26 + f * 30, (2.8 - f * 1.8) * tr.big, 0, 6.3); ctx.fill(); ctx.restore();
        }
        ctx.translate(px, py + 2); ctx.scale(2.1, 2.1);
        COS.drawSled(ctx, it.id, sel ? Math.floor(G.t / 1.3) % 4 : 0, G.t + i * 0.7);      // seçili kızak güç kademelerini sırayla gösterir
      }
      ctx.restore();
      if (sel && G.stBuyT < 1.2) {      // satın alma parıltısı
        const k = G.stBuyT / 1.2;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = 'rgba(255,230,150,' + (1 - k) + ')'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(px, py, 20 + 60 * k, 0, 6.3); ctx.stroke(); ctx.restore();
      }
      const kb = G.stCur === i && !sel;
      ctx.strokeStyle = kb ? '#ffffff' : sel ? '#ffd95a' : has ? 'rgba(125,255,176,0.55)' : 'rgba(190,215,240,0.3)';
      ctx.lineWidth = sel || kb ? 2.4 : 1.3; ctx.beginPath(); ctx.roundRect(x, c.y, c.w, c.h, 12); ctx.stroke();
      if (kb && !has) { ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.beginPath(); ctx.roundRect(x, c.y, c.w, c.h, 12); ctx.fill(); }
      if (lock) {      // kilitli: karart, kilit simgesi
        ctx.fillStyle = 'rgba(4,10,18,0.55)'; ctx.beginPath(); ctx.roundRect(x, c.y, c.w, c.h, 12); ctx.fill();
        ctx.strokeStyle = '#c9d6e4'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(px, py - 4, 6, Math.PI, 0); ctx.stroke();
        ctx.fillStyle = '#c9d6e4'; ctx.fillRect(px - 8, py - 4, 16, 12); ctx.fillStyle = '#26323f'; ctx.fillRect(px - 1, py, 2, 5);
      }
      fitText(it.name, px, c.y + 101, 14, c.w - 12, lock ? 'rgba(225,238,250,0.6)' : '#ffffff', 700);
      if (G.stTab === 1 && has) { rankPips(x + 13, c.y + 13, pilotRank(it.id), rankProg(it.id), 3.4); }      // pilot rütbesi: 3 nokta + ilerleme
      if (sel) text('SEÇİLİ', px, c.y + 118, 12.5, '#7dffb0', 'center', 700);
      else if (has) text('SEÇ', px, c.y + 118, 12.5, '#ffe9b8', 'center', 700);
      else {      // fiyat her zaman görünür; kilitliyse soluk ve sağ üstte seviye rozeti
        coinIcon(px - 20, c.y + 114, 4.5, 1); text(String(it.price), px - 12, c.y + 118.5, 13.5, lock ? 'rgba(255,217,90,0.55)' : can ? '#ffd95a' : '#ff8f80', 'left', 700);
        if (lock) { const lb = 'SV ' + stInfo(i).req; ctx.font = '700 10px ' + FONT; const lw = ctx.measureText(lb).width + 14; ctx.fillStyle = 'rgba(255,217,90,0.18)'; ctx.beginPath(); ctx.roundRect(x + c.w - lw - 6, c.y + 6, lw, 16, 8); ctx.fill(); text(lb, x + c.w - 6 - lw / 2, c.y + 18, 10, '#ffe9b8', 'center', 700); }
      }
    }
    ctx.restore();
    if (stMaxScroll() > 0) { const f = (G.stScroll || 0) / stMaxScroll(); ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(W - 10, 114, 3, 400); ctx.fillStyle = '#ffd95a'; ctx.fillRect(W - 10, 114 + f * 340, 3, 60); }
    if (L[G.stCur]) {      // ayrıntı paneli: rol etiketleri, özel yaylım, artı
      const inf = stInfo(G.stCur), y0 = 520;
      ctx.fillStyle = 'rgba(8,18,30,0.85)'; ctx.beginPath(); ctx.roundRect(24, y0, 312, 68, 10); ctx.fill();
      ctx.strokeStyle = 'rgba(190,215,240,0.25)'; ctx.lineWidth = 1; ctx.stroke();
      let tx = 32;
      for (let q = 0; q < inf.tags.length; q++) {
        ctx.font = '700 10.5px ' + FONT; const tw = ctx.measureText(inf.tags[q]).width + 12;
        ctx.fillStyle = G.stTab === 2 ? 'rgba(90,220,200,0.3)' : G.stTab ? 'rgba(160,120,255,0.3)' : 'rgba(255,140,60,0.3)'; ctx.beginPath(); ctx.roundRect(tx, y0 + 7, tw, 16, 8); ctx.fill();
        text(inf.tags[q], tx + tw / 2, y0 + 19, 10.5, '#ffffff', 'center', 700); tx += tw + 5;
      }
      if (G.stTab === 2) { fitText(inf.pa, W / 2, y0 + 44, 13, 300, '#e6fff8', 700); }
      else if (!G.stTab) { fitText('ÖZEL: ' + inf.sp, W / 2, y0 + 40, 12, 300, '#ffe9b8', 700); fitText('ARTI: ' + inf.pa, W / 2, y0 + 58, 12, 300, 'rgba(190,215,240,0.9)', 500); }
      else {
        const pid = L[G.stCur].id, rk = pilotRank(pid), ri = pilotInfoAt(storeCatalog().indexOf(L[G.stCur]), rk), nx = rankNextMin(pid);
        const rl = 'RÜTBE ' + rk + ' · ' + (rk >= 3 ? 'EN ÜST' : 'sonraki rütbe ' + nx + ' dk');
        ctx.font = '700 ' + (10.5 * txtScale()) + 'px ' + FONT; const rw = ctx.measureText(rl).width;
        rankPips(W - 34 - rw - 26, y0 + 15, rk, null, 3);
        text(rl, W - 34, y0 + 19, 10.5, '#ffe9b8', 'right', 700);
        fitText('YETENEK: ' + ri.pa, W / 2, y0 + 40, 12, 300, '#e6dcff', 700);
        fitText('+ ' + (ri.pa2 || '') + (rk < 3 && RANK_GAIN[pid] && RANK_GAIN[pid][rk] ? '   ·   R' + (rk + 1) + ': ' + RANK_GAIN[pid][rk] : ''), W / 2, y0 + 58, 12, 300, '#e6dcff', 700);
      }
    }
    const fb = stFocusBuy();
    if (fb) {
      const lk = stLocked(G.stCur, fb), can = !lk && G.coins >= fb.price, sh = G.deny > 0 ? Math.sin(G.deny * 60) * 3 : 0;
      button(BTN.storeBuy, lk ? 'KİLİTLİ' : 'SATIN AL', lk ? 'SV ' + stInfo(G.stCur).req : fb.price + ' altın', true, can, can ? 0 : sh);
      button(BTN.storeBack2, 'GERİ', null, false, true);
    } else button(BTN.storeBack, 'GERİ', null, false, true);
  }
  function drawStoreBtn() {      // ana menü sol üst: mağaza düğmesi + seçili avatar
    const b = BTN.store, pulse = 0.55 + 0.25 * Math.sin(G.t * 3);
    ctx.fillStyle = 'rgba(8,18,30,0.75)'; ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(255,217,90,' + pulse + ')'; ctx.lineWidth = 1.4; ctx.stroke();
    if (window.COS) COS.drawAvatar(ctx, G.av, b.x + 17, b.y + b.h / 2, 13, G.t);
    text('MAĞAZA', b.x + 35, b.y + 23, 15, '#ffe9b8', 'left', 700);
    text('PİLOT SV ' + pilotLevel(), b.x + 2, b.y + b.h + 15, 11, '#ffe9b8', 'left', 700);
    ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(b.x + 2, b.y + b.h + 20, b.w - 4, 3);
    ctx.fillStyle = '#ffd95a'; ctx.fillRect(b.x + 2, b.y + b.h + 20, (b.w - 4) * lvProgress(), 3);
  }

  function setBanner(k) {
    const loop = Math.floor(k / NSEC);
    G.banner.t = 0;
    G.banner.a = 'ETAP ' + (k + 1);
    G.banner.b = LV.info(k).name;
    rollEvent(k); G.banner.c = G.ev ? EV_NAMES[G.ev.k] : '';
  }

  // Günün etabı: herkes için aynı tohumla üretilen tek etap, gün içinde en iyi skor saklanır
  const dailyKey = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const dailySeed = () => { const k = dailyKey(); let h = 0; for (let i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) >>> 0; return h % 100000 + 1; };
  const dailyStage = () => { let k = 4 + dailySeed() % 36; if (k % BOSS_EVERY === BOSS_EVERY - 1) k++; return k; };
  const dailyBest = () => parseInt(store('bg_daily_' + dailyKey()) || '0', 10) || 0;
  const DAILY_LEN = 5;      // günün etabı: art arda 5 etap (tek günler; çift günler Buz Kalesi)
  function startEndless() { startGame(MAXLV); G.endless = true; G.last = 0; store('bg_last', '0'); pop(P.x, P.wy + 60, 'SONSUZ MOD', '#ff9fe0'); G.banner.a = 'SONSUZ MOD · ETAP ' + (MAXLV + 1); }
  // Günün etabı öncesi destek: makul altınla başlangıç takviyesi
  const BOOSTS = [{ k: 'sh', n: 'KALKAN', d: 'Bir darbeyi emer', c: 40 }, { k: 'wing', n: 'YARDIMCI DRONLAR', d: '1. kademe dronla başla', c: 60 },
    { k: 'nk', n: 'EKSTRA FIRTINA', d: 'Beklemeden ikinci bir buz fırtınası', c: 50 }, { k: 'pw', n: 'SİLAH +4', d: '4. kademe silahla başla', c: 70 }];
  const boostBtn = (i) => ({ x: 24, y: 150 + i * 62, w: 312, h: 54 });
  const DS_GO = { x: 24, y: 420, w: 312, h: 48 }, DS_BACK = { x: 110, y: 482, w: 140, h: 36 };
  const dsTotal = () => BOOSTS.reduce((a, b) => a + (G.dsel[b.k] ? b.c : 0), 0);
  function startDaily() { G.mode = 'dshop'; G.dsel = G.dsel || {}; A.play('click'); }
  function dsToggle(i) { const b = BOOSTS[i]; G.dsel[b.k] = !G.dsel[b.k]; if (dsTotal() > G.coins) { G.dsel[b.k] = false; G.deny = 0.5; A.play('deny'); return; } A.play('click'); }
  function beginDaily() {
    const tot = dsTotal(); if (tot > G.coins) { G.deny = 0.5; A.play('deny'); return; }
    G.coins -= tot; store('bg_coins', String(G.coins));
    const sel = Object.assign({}, G.dsel);
    startGame(dailyStage(), true); G.dailyGates = 0; pop(P.x, P.wy + 60, 'GÜNÜN ETABI · ' + DAILY_LEN + ' ETAP', '#ffd95a');
    if (sel.sh) G.shield = Math.max(G.shield, 1);
    if (sel.wing) G.wing = Math.max(G.wing, 1);
    if (sel.nk) G.nukeBank = 1;
    if (sel.pw) G.power = G.powerBase = Math.max(G.power, 4);
    if (tot) A.play('powerUp');
  }
  function drawDShop() {
    dim(0.86);
    text('GÜNÜN ETABI', W / 2, 60, 28, '#ffffff', 'center', 700);
    text(DAILY_LEN + ' etap · herkese aynı · istersen takviye al', W / 2, 86, 12.5, 'rgba(190,215,240,0.85)', 'center', 500);
    coinIcon(W / 2 - 34, 117, 5.5, 1); text(G.coins + ' altın', W / 2 - 24, 122, 14, '#ffd95a', 'left', 700);
    for (let i = 0; i < BOOSTS.length; i++) {
      const b = BOOSTS[i], r = boostBtn(i), on = !!G.dsel[b.k];
      ctx.fillStyle = on ? 'rgba(60,46,16,0.95)' : 'rgba(8,18,30,0.85)'; ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 12); ctx.fill();
      ctx.strokeStyle = on ? '#ffd95a' : 'rgba(190,215,240,0.3)'; ctx.lineWidth = on ? 2 : 1.2; ctx.stroke();
      if (window.PICK) PICK.draw(ctx, b.k === 'nk' ? 'gh' : b.k, r.x + 30, r.y + r.h / 2, 1.1);
      if (b.k === 'nk' && window.PICK) { ctx.fillStyle = 'rgba(8,18,30,0.92)'; ctx.beginPath(); ctx.arc(r.x + 30, r.y + r.h / 2, 13, 0, 6.3); ctx.fill(); ctx.fillStyle = '#7dffb0'; for (let q = 0; q < 3; q++) { const an = q * 2.094 - Math.PI / 2; ctx.beginPath(); ctx.moveTo(r.x + 30, r.y + r.h / 2); ctx.arc(r.x + 30, r.y + r.h / 2, 10, an - 0.45, an + 0.45); ctx.closePath(); ctx.fill(); } }
      text(b.n, r.x + 60, r.y + 24, 15, '#ffffff', 'left', 700);
      text(b.d, r.x + 60, r.y + 42, 11.5, 'rgba(190,215,240,0.85)', 'left', 500);
      coinIcon(r.x + r.w - 62, r.y + 22, 4.5, 1); text(String(b.c), r.x + r.w - 54, r.y + 26.5, 13, '#ffd95a', 'left', 700);
      ctx.strokeStyle = on ? '#7dffb0' : 'rgba(190,215,240,0.4)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(r.x + r.w - 36, r.y + 30, 18, 18, 4); ctx.stroke();
      if (on) { ctx.beginPath(); ctx.moveTo(r.x + r.w - 32, r.y + 39); ctx.lineTo(r.x + r.w - 28, r.y + 44); ctx.lineTo(r.x + r.w - 21, r.y + 34); ctx.stroke(); }
    }
    const tot = dsTotal(), sh = G.deny > 0 ? Math.sin(G.deny * 60) * 3 : 0;
    button(DS_GO, 'BAŞLA', tot ? tot + ' altın' : 'TAKVİYESİZ', true, true, sh);
    button(DS_BACK, 'GERİ', null, false, true);
  }
  const testRun = () => cfg.test || cfg.god || cfg.auto;
  function endDaily(done) {
    G.dailyDone = done; G.mode = 'gameover'; G.overT = 0; G.won = false;
    if (!G.cheated && G.score > dailyBest()) { store('bg_daily_' + dailyKey(), String(G.score)); G.newHi = true; } else G.newHi = false;
    if (window.META) metaNote(META.on('daily', { score: G.score, done: done }));
    if (!G.cheated && window.CLOUD && CLOUD.enabled && CLOUD.enabled()) CLOUD.submitDaily({ day: dailyKey(), score: G.score, stage: G.sec });
    A.stopMusic(); A.stopEngine(); A.play(done ? 'lapDone' : 'playerDie'); mouse.down = false; unlockPointer();
  }
  // Haftalık bekçi meydan okuması: ISO hafta → bekçi türü; doğrudan o bekçinin arenasında, silah 10 + 1 dron, 3 gemi; süre = indirme süresi
  const WK_POWER = 10;
  const weekKey = () => {      // ISO yıl-hafta: '2026-49'
    const d = new Date(); const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const wd = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - wd);
    const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)), wn = Math.ceil(((t - y0) / 864e5 + 1) / 7);
    return t.getUTCFullYear() + '-' + String(wn).padStart(2, '0');
  };
  const weekKind = () => { const k = weekKey(); let h = 0; for (let i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) >>> 0; return h % 10; };
  const weekBest = () => parseInt(store('bg_wk_' + weekKey()) || '0', 10) || 0;      // en iyi süre (ms), 0 = yok
  const wkFmt = (ms) => (ms / 1000).toFixed(2).replace('.', ',') + ' sn';
  // Bulut: günlük tabloyu kullanır; tablo yalnız YYYY-AA-GG kabul ettiği için hafta, gerçek günlerle çakışmayan 9xxx yılına kodlanır
  const weekCloudDay = () => { const p = weekKey().split('-'), d = new Date(Date.UTC(9000 + (+p[0] - 2000), 0, 1 + (+p[1] - 1) * 7)); return d.toISOString().slice(0, 10); };
  function startWeekly() {
    const kind = weekKind(), k = kind * BOSS_EVERY + BOSS_EVERY - 1, keepLast = G.last;
    startGame(k);
    G.last = keepLast; store('bg_last', String(keepLast));      // devam noktası bozulmasın
    let by = sec(k).gateY - 4000; { const sp = sec(k).spawns; for (let i = 0; i < sp.length; i++) if (sp[i].type === 'boss') { by = sp[i].y; break; } }
    const y = by - 900, t = terrain(y, T1);
    P.wy = y; P.x = (t.L + t.R) / 2; G.checkpoint = y; mouse.mx = P.x - W / 2;
    rearm();
    G.weekly = true; G.wkOn = false; G.wkT = 0; G.wkKind = kind; G.cheated = true;      // ilerleme, rekor ve etap kaydı etkilenmez
    G.lives = 3; G.nextLife = Infinity; G.power = G.powerBase = WK_POWER; G.wing = 1;
    G.banner.a = 'HAFTALIK BEKÇİ'; G.banner.b = BOSS_NAMES[kind]; G.banner.c = ''; G.ev = null;
    pop(P.x, P.wy + 60, 'HAFTALIK BEKÇİ · ' + BOSS_NAMES[kind], '#ff9fe0');
  }
  function endWeekly(won, why) {
    if (G.wkDone) return;
    G.wkDone = true;
    const ms = Math.round(G.wkT * 1000);
    G.mode = 'gameover'; G.overT = 0; G.won = false; G.wkWon = won; G.wkMs = ms; G.wkWhy = won ? '' : (why || 'BAŞARISIZ'); G.newHi = false;
    if (won && !testRun()) {
      const b = weekBest();
      if (!b || ms < b) { store('bg_wk_' + weekKey(), String(ms)); G.newHi = true; }
      if (window.CLOUD && CLOUD.enabled && CLOUD.enabled() && CLOUD.user && CLOUD.user()) CLOUD.submitDaily({ day: weekCloudDay(), score: Math.max(1, 100000 - (ms / 10 | 0)), stage: G.wkKind });
    }
    A.stopMusic(); A.stopEngine(); A.setCharging(false); A.setLowHeat(false); A.setWind(0); A.setWeaponCharge(0);
    A.play(won ? 'lapDone' : 'playerDie'); mouse.down = false; unlockPointer();
  }
  function startGame(k, daily) {
    k = k > 0 ? k : 0;
    G.wormhole = 0; G.vault = null; G.tunnel = null; G.continueGear = null;
    G.nukeBank = 0; G.won = false; G.endless = false; G.daily = !!daily; G.dailyDone = false;
    LV.setDailySeed(daily ? dailySeed() : 0); secCache.clear(); fjordTiles.clear();
    if (!daily) { G.last = k; store('bg_last', String(k)); }
    G.mode = 'playing'; G.score = 0; G.lives = (G.av === 2 || G.av === 8) ? 4 : 3;      // Ayaz, Çelik: 4 gemi
    G.sec = k; G.heat = 100; G.nextLife = G.av === 8 ? prv('life') : 10000;      // Çelik: 7000/6000/5000 (rütbeye göre)
    G.weekly = false; G.wkOn = false; G.wkT = 0; G.wkDone = false;
    G.checkpoint = k ? sec(k - 1).gateY + 24 : 40; G.newHi = false; G.shake = 0; G.flash = 0;
    G.cheated = testRun();
    G.power = 0; G.powerBase = 0; G.blastEcho = null; G.shield = 0; G.wing = 0; G.wingCd = 0; G.wingSide = -1; G.wingFlash = 0; G.wingTargets = null; G.mag = 0; G.magOn = 0; G.windPf = 0; G.skate = 0; G.onLand = false;
    G.runCoins = 0; G.later = []; G.wind = 0; G.windWarn = 0; G.windT = 0; G.deny = 0;
    G.blastCd = 0; G.readyT = 0; P.holdT = 0; P.charge = 0; G.nukeCd = 0; G.nukeT = 0;
    G.stats.deaths = []; G.stats.gates = 0; G.breath = 0; G.beamT = 0; bolts.length = 0; rings.length = 0; discharges.length = 0; clearUltis();
    G.slowT = 0; G.ghostT = 0; G.x2T = 0; G.combo = 0; G.comboT = 0; G.comboBest = 0; G.ev = null; meteors.length = 0; G.runFly0 = G.fly; G.runT0 = G.fly;
    G.st = { t0: G.fly, shots: 0, hits: 0, coins: 0, deaths: 0 };
    pilotStart();
    P.x = W / 2; P.wy = G.checkpoint; P.vx = 0; P.speed = SPEED_CRUISE; P.inv = 1.5; P.fireCd = 0.35; P.tilt = 0;
    shots.length = 0; orbs.length = 0; shells.length = 0; parts.length = 0; pops.length = 0;
    mouse.mx = 0; mouse.my = 0; mouse.down = false;      // farenin şu anki konumu sıfır noktası
    if (mouse.active) lockPointer();
    rearm(); setBanner(k);
    A.resume(); A.play('start'); A.startMusic();
  }

  const comboMult = () => G.combo >= 20 ? 3 : G.combo >= 12 ? 2.5 : G.combo >= 8 ? 2 : G.combo >= 4 ? 1.5 : 1;
  function toast(o) {      // tur içinde ekranı bölmesin: oyun sonunda tek satır özet
    if (G.mode === 'playing' || G.mode === 'dying' || G.mode === 'paused' || G.mode === 'tip') { (G.later || (G.later = [])).push(o); return; }
    G.toasts.push(o);
  }
  function metaNote(notes) {      // görev/madalya bildirimi: altın ekle, tost göster
    if (!notes || !notes.length) return;
    for (let i = 0; i < notes.length; i++) {
      const n = notes[i];
      if (n.reward) { G.coins += n.reward; store('bg_coins', String(G.coins)); }
      toast({ kind: n.kind === 'quest' ? 'q' : 'm', title: (n.kind === 'quest' ? 'GÖREV TAMAM · ' : 'MADALYA · ') + n.title, sub: n.sub || '', reward: n.reward || 0, t: 0 });
    }
    if (G.mode !== 'playing' && G.mode !== 'dying') A.play('extraLife');
  }
  function addScore(n) {
    G.score += n;
    while (G.score >= G.nextLife) {
      G.nextLife += G.av === 8 ? prv('life') : 10000;
      if (G.lives < 6) { G.lives++; A.play('extraLife'); pop(P.x, P.wy + 40, '+1 GEMİ', '#7dffb0'); }
    }
  }

  function die(why, hard) {
    if (G.mode !== 'playing') return;
    if (shieldLevel() > 0 && !hard && (why === 'crash' || why === 'beam' || why.indexOf('ulti:') === 0)) {      // kalkan: düşman, mermi ve ışık çitini bir kez emer (kıyı ve girdap hariç)
      if (G.continueGear?.shield) G.continueGear.shield = false; else G.shield--;
      P.inv = G.sled === 7 ? 2.8 : G.av === 2 ? prv('shInv') : 1.3;      // Ayaz rütbe 2+: 2 sn koruma G.flash = Math.max(G.flash, 0.3); G.shake = Math.max(G.shake, 6); padRumble(200, 0.6);
      boom(P.x, P.wy, 18, ['#ffffff', '#bfe4ff', '#5fb4ff'], 130);
      pop(P.x, P.wy + 40, shieldLevel() ? 'KALKAN −1' : 'KALKAN KIRILDI', '#8fd0ff'); A.play('shatter');
      return;
    }
    G.mode = 'dying'; G.deathT = 1.5; G.shake = 9; padRumble(450, 1);
    G.lastPw = G.power; store('bg_lastpw', String(G.power));
    G.deathMsg = why.indexOf('ulti:') === 0 ? why.slice(5) : why === 'freeze' ? (G.heat <= 0 ? 'YAKIT BİTTİ — DÜŞTÜN' : 'BUZA SAPLANDIN') : why === 'beam' ? 'IŞIK ÇİTİNE ÇARPTIN' : why === 'whirl' ? 'GİRDABA KAPILDIN' : 'GEMİ PARÇALANDI';
    G.stats.deaths.push({ why: why, sec: G.sec, wy: Math.round(P.wy), x: Math.round(P.x) }); G.st.deaths++; G.combo = 0; G.comboT = 0; vib(140);
    if (window.META) metaNote(META.on('death', { why: why, stage: G.sec }));
    if (why === 'freeze') { boom(P.x, P.wy, 26, ['#ffffff', '#bfe9ff', '#7fc8ff', '#e8f7ff'], 90); A.play('freeze'); }
    else { boom(P.x, P.wy, 34, ['#ffffff', '#ffd27a', '#ff8a3c', '#ff5a36'], 150); A.play('playerDie'); }
    A.stopEngine(); A.setCharging(false); A.setLowHeat(false); A.setWind(0); A.setWeaponCharge(0);
    P.charge = 0; P.holdT = 0; G.windPf = 0; G.skate = 0; G.onLand = false; G.landT = 0;      // rüzgâr kalkanı ve paten ölünce gider
  }

  function pilotStart() {      // pilot pasifleri: Ayaz kalkan, Pusula mıknatıs, Aurora dron, Gölge sekme
    G.bounced = false;
    if (G.av === 11) {
      const rank = pilotRank(G.av);
      G.wing = Math.max(G.wing, rank >= 2 ? 2 : 1);
      G.mag = Math.max(G.mag, rank >= 3 ? 2 : 1);
    }
    if (G.av === 2 || G.av === 10) G.shield = Math.max(G.shield, 1);
    if (G.av === 3) G.windPf = 1;      // Vega: rüzgâr işlemez
    if (G.av === 4) G.mag = Math.max(G.mag, prv('mag'));      // Pusula: rütbe 3'te 3. kademe
    if (G.av === 5) G.wing = Math.max(G.wing, prv('wing'));      // Aurora: rütbe 3'te 3. kademe
  }

  function afterDeath() {
    G.lives--;
    if (G.lives <= 0) {
      G.mode = 'gameover'; G.overT = 0;
      if (G.daily) { endDaily(false); return; }
      if (G.weekly) { endWeekly(false, 'GEMİLER BİTTİ'); return; }
      if (window.META) metaNote(META.on('run', { stage: G.sec, score: G.score, time: G.fly - G.runT0, ship: G.sled, pilot: G.av }));
      if (cloudOn() && !G.cheated) { CLOUD.submitScore({ score: G.score, stage: G.sec, ship: G.sled, pilot: G.av, won: false }); cloudPush(); }
      if (G.score > G.hi && !G.cheated) { G.hi = G.score; G.newHi = true; store('bg_hi', String(G.hi)); }
      A.stopMusic();
      mouse.down = false; unlockPointer();
      return;
    }
    P.x = W / 2; P.wy = G.checkpoint; P.vx = 0; P.speed = SPEED_CRUISE; P.inv = G.av === 7 ? prv('inv') : 1.8;      // Gölge: 3,2/4/5 sn P.fireCd = 0.3; P.tilt = 0;
    G.heat = 100; shots.length = 0; orbs.length = 0; shells.length = 0; clearUltis();
    mouse.mx = 0; mouse.my = 0;                          // yeniden doğunca sıfır noktası da yenilenir
    G.blastCd = 0; G.nukeCd = 0; G.beamT = 0; P.holdT = 0; P.charge = 0; G.breath = 0;            // yeni gemi: yaylım ve nükleer hazır
    pilotStart();
    rearm();
    G.mode = 'playing';
  }

