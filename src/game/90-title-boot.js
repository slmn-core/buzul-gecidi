  const TITLE_SHIP = { x: 27, y: 265, w: 91, h: 88 };
  const TITLE_PILOT = { x: 260, y: 265, w: 73, h: 88 };
  function drawTitle() {
    dim(0.7);
    for (let q = 0; q < 30; q++) {      // yıldızlar
      const sx2 = hash(q * 7.3) * W, sy2 = 20 + hash(q * 3.1 + 1) * 230, tw = 0.35 + 0.65 * Math.abs(Math.sin(G.t * (0.8 + hash(q) * 2) + q));
      ctx.fillStyle = 'rgba(230,240,255,' + tw * 0.8 + ')'; ctx.fillRect(sx2, sy2, 1.6, 1.6);
    }
    {      // Kriyo-7: halkalı buz gezegeni
      const gx = 300, gy = 118, gr = 22;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(gx, gy, 50, '120,200,255', 0.25); ctx.restore();
      ctx.strokeStyle = 'rgba(200,230,255,0.5)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(gx, gy, 38, 10, -0.35, Math.PI, 6.28); ctx.stroke();
      const pg = ctx.createRadialGradient(gx - 8, gy - 8, 2, gx, gy, gr);
      pg.addColorStop(0, '#f2fbff'); pg.addColorStop(0.5, '#8fd0ee'); pg.addColorStop(1, '#2b5f8c');
      ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(gx, gy, gr, 0, 6.3); ctx.fill();
      ctx.strokeStyle = 'rgba(200,230,255,0.8)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(gx, gy, 38, 10, -0.35, 0, Math.PI); ctx.stroke();
    }
    text('KRİYO-7 · YAKIT KURYESİ', W / 2, 112, 12, '#ffcf8a', 'center', 500);
    text('BUZUL', W / 2, 176, 68, '#ffffff', 'center', 700);
    text('GEÇİDİ', W / 2, 236, 68, '#ff9a4d', 'center', 700);

    // hangar kartı: seçili gemi, pilot, pilot seviyesi
    const cy0 = 262, ch = 94;
    ctx.fillStyle = 'rgba(8,18,30,0.82)'; ctx.beginPath(); ctx.roundRect(24, cy0, 312, ch, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(190,215,240,0.28)'; ctx.lineWidth = 1.2; ctx.stroke();
    const sName = window.COS ? COS.SLEDS[G.sled].name : 'KEŞİF', pName = window.COS ? COS.AVATARS[G.av].name : '';
    if (window.COS) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(74, cy0 + 46, 34, '255,170,90', 0.22); ctx.restore();
      ctx.save(); ctx.translate(74, cy0 + 48 + Math.sin(G.t * 2) * 2); ctx.scale(1.8, 1.8); COS.drawSled(ctx, G.sled, 0, G.t); ctx.restore();
      COS.drawAvatar(ctx, G.av, 294, cy0 + 38, 24, G.t);
      text('GEMİ SEÇ', 74, cy0 + 84, 10, '#ffcf8a', 'center', 700);
      text('PİLOT SEÇ', 294, cy0 + 84, 10, '#c7bbff', 'center', 700);
    } else miniShip(74, cy0 + 48);
    text(sName, 124, cy0 + 30, 15, '#ffffff', 'left', 700);
    const lv = pilotLevel();
    {      // pilot adı + rütbe noktaları
      const pl = 'PİLOT SV ' + lv + '  ·  ' + pName;
      text(pl, 124, cy0 + 50, 11.5, '#ffe9b8', 'left', 700);
      ctx.font = '700 ' + (11.5 * txtScale()) + 'px ' + FONT; const pw = ctx.measureText(pl).width;
      rankPips(Math.min(124 + pw + 10, 240), cy0 + 46, pilotRank(G.av), null, 3);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(124, cy0 + 57, 130, 4);
    ctx.fillStyle = '#ffd95a'; ctx.fillRect(124, cy0 + 57, 130 * lvProgress(), 4);
    text(lv >= LV_MIN.length ? 'en üst seviye' : 'sonraki seviye ' + Math.max(0, Math.ceil(LV_MIN[lv] - G.fly / 60)) + ' dk uçuşta', 124, cy0 + 76, 10.5, 'rgba(190,215,240,0.75)', 'left', 500);

    {      // yeni oyun: sade düğme, yalnız yazı yumuşakça yanıp söner
      const b = BTN.titleNew, k = 0.5 + 0.5 * Math.sin(G.t * 2.4);
      button(b, '', null, true, true);
      ctx.globalAlpha = 0.5 + 0.5 * k;
      text('YENİ OYUN', b.x + b.w / 2, b.y + b.h / 2 + 7, 20, '#ffffff', 'center', 700);
      ctx.globalAlpha = 1;
    }
    if (G.last > 0) {
      const ck = contK(G.last), cost = contCost(ck), can = G.coins >= cost;
      const sh = G.deny > 0 ? Math.sin(G.deny * 60) * 4 : 0;
      button(BTN.titleCont, contLabel(ck), (IS_TOUCH ? '' : 'C  ·  ') + (cost ? cost + ' altın' : 'BEDAVA'), false, can, sh);
    } else { const b = BTN.titleCont; ctx.strokeStyle = 'rgba(190,215,240,0.2)'; ctx.lineWidth = 1; ctx.setLineDash([5, 5]); ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 9); ctx.stroke(); ctx.setLineDash([]); text('DEVAM · ilk fenerden sonra açılır', W / 2, b.y + 25, 12.5, 'rgba(190,215,240,0.55)', 'center', 700); }
    // dört kare: mağaza, harita, görevler, liderlik
    const tiles = [[BTN.titleStore, 'MAĞAZA', 'T', 0], [BTN.titleMap, 'HARİTA', 'V', 1], [BTN.titleQuests, 'GÖREVLER', 'G', 2], [BTN.titleLb, 'LİDERLİK', 'L', 3], [BTN.titleCodex, 'KARTLAR', 'K', 4]];
    for (let i = 0; i < tiles.length; i++) {
      const b = tiles[i][0], cx = b.x + b.w / 2, cy = b.y + 24, k = tiles[i][3];
      if (k === 0) {      // mağaza: altın degrade, parıltı, kayan ışık şeridi
        const pk = 0.5 + 0.5 * Math.sin(G.t * 2.6);
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(cx, b.y + b.h / 2, 46, '255,190,80', 0.18 + 0.14 * pk); ctx.restore();
        const sg = ctx.createLinearGradient(0, b.y, 0, b.y + b.h); sg.addColorStop(0, '#ffcf5a'); sg.addColorStop(0.55, '#f39a1e'); sg.addColorStop(1, '#c7650c');
        ctx.fillStyle = sg; ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 10); ctx.fill();
        ctx.save(); ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 10); ctx.clip();
        const sx = b.x - 30 + ((G.t * 50) % (b.w + 80)); ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.beginPath(); ctx.moveTo(sx, b.y); ctx.lineTo(sx + 14, b.y); ctx.lineTo(sx - 6, b.y + b.h); ctx.lineTo(sx - 20, b.y + b.h); ctx.closePath(); ctx.fill();
        ctx.restore();
        ctx.strokeStyle = 'rgba(255,245,200,' + (0.6 + 0.4 * pk) + ')'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 10); ctx.stroke();
        ctx.strokeStyle = '#3a1e04'; ctx.fillStyle = '#3a1e04';
      } else {
        ctx.fillStyle = 'rgba(8,18,30,0.8)'; ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 10); ctx.fill();
        ctx.strokeStyle = 'rgba(190,215,240,0.35)'; ctx.lineWidth = 1.2; ctx.stroke();
        ctx.strokeStyle = '#ffe9b8'; ctx.fillStyle = '#ffe9b8';
      }
      ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      if (k === 0) {      // çanta
        ctx.beginPath(); ctx.roundRect(cx - 9, cy - 5, 18, 14, 3); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx, cy - 6, 5, Math.PI, 0); ctx.stroke();
      } else if (k === 1) {      // yol ve işaret
        ctx.beginPath(); ctx.moveTo(cx - 9, cy + 9); ctx.quadraticCurveTo(cx - 10, cy - 2, cx, cy - 1); ctx.quadraticCurveTo(cx + 10, cy, cx + 9, cy - 9); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx + 9, cy - 10, 3, 0, 6.3); ctx.fill(); ctx.beginPath(); ctx.arc(cx - 9, cy + 9, 2.5, 0, 6.3); ctx.fill();
      } else if (k === 2) {      // onay listesi
        for (let q = 0; q < 3; q++) { const yy = cy - 7 + q * 7; ctx.beginPath(); ctx.moveTo(cx - 9, yy); ctx.lineTo(cx - 5, yy + 3); ctx.lineTo(cx - 1, yy - 3); ctx.stroke(); ctx.fillRect(cx + 2, yy - 1, 8, 2); }
      } else if (k === 4) {      // kartlar: üst üste iki kart
        ctx.beginPath(); ctx.roundRect(cx - 4, cy - 10, 13, 17, 2); ctx.stroke();
        ctx.fillStyle = 'rgba(8,18,30,1)'; ctx.beginPath(); ctx.roundRect(cx - 10, cy - 6, 13, 17, 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ffe9b8'; ctx.beginPath(); ctx.arc(cx - 3.5, cy + 1, 2.2, 0, 6.3); ctx.fill();
      } else {      // kupa
        ctx.beginPath(); ctx.moveTo(cx - 7, cy - 9); ctx.lineTo(cx + 7, cy - 9); ctx.lineTo(cx + 5, cy); ctx.quadraticCurveTo(cx, cy + 5, cx - 5, cy); ctx.closePath(); ctx.stroke();
        ctx.fillRect(cx - 1.5, cy + 4, 3, 4); ctx.fillRect(cx - 6, cy + 8, 12, 2);
        ctx.beginPath(); ctx.arc(cx - 9, cy - 6, 3, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke(); ctx.beginPath(); ctx.arc(cx + 9, cy - 6, 3, -Math.PI * 0.5, Math.PI * 0.5); ctx.stroke();
      }
      ctx.lineCap = 'butt';
      if (k === 0) {      // altın zeminde gölgesiz, keskin koyu yazı
        ctx.font = '700 10.5px ' + FONT; ctx.textAlign = 'center'; ctx.fillStyle = '#2a1402'; ctx.fillText(tiles[i][1], cx, b.y + 54);
        if (!IS_TOUCH) { ctx.font = '700 8.5px ' + FONT; ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(42,20,2,0.7)'; ctx.fillText(tiles[i][2], b.x + b.w - 7, b.y + 11); }
      } else {
        fitText(tiles[i][1], cx, b.y + 54, 10, b.w - 4, '#ffffff', 700);
        if (!IS_TOUCH) text(tiles[i][2], b.x + b.w - 7, b.y + 11, 8.5, 'rgba(190,215,240,0.6)', 'right', 700);
      }
    }
    if (window.META && META.quests().some((q) => !q.done)) { ctx.fillStyle = '#ff6a5a'; ctx.beginPath(); ctx.arc(BTN.titleQuests.x + BTN.titleQuests.w - 7, BTN.titleQuests.y + 7, 4.5, 0, 6.3); ctx.fill(); }
    {      // günün modu ve haftalık bekçi: yan yana iki şerit
      drawDayStrip(BTN.titleDaily);      // günün modu: çift günler Buz Kalesi, tek günler günün etabı
      const w = BTN.titleWeekly;      // sağ yarı: Buz Kalesi (her zaman açık)
      ctx.fillStyle = 'rgba(8,30,48,0.9)'; ctx.beginPath(); ctx.roundRect(w.x, w.y, w.w, w.h, 9); ctx.fill();
      ctx.strokeStyle = 'rgba(127,214,240,' + (0.55 + 0.3 * Math.sin(G.t * 3 + 1.5)) + ')'; ctx.lineWidth = 1.4; ctx.stroke();
      fitText('BUZ KALESİ' + (IS_TOUCH ? '' : '  ·  W'), w.x + w.w / 2, w.y + 18, 13.5, w.w - 16, '#e6fbff', 700);
      fitText(F.sv.best ? 'EN İYİ DALGA ' + F.sv.best : 'SAYILARI PATLAT', w.x + w.w / 2, w.y + 33, 10.5, w.w - 16, '#9fe8ff', 500);
    }
    // üst bar: kılavuz, altın rozeti, en iyi puan rozeti
    iconBtn(BTN.gear, icoGear, false);
    iconBtn(BTN.titleHelp, icoBook, false);
    const pill = (x, w, right) => { const px = right ? x - w : x; ctx.fillStyle = 'rgba(8,18,30,0.8)'; ctx.beginPath(); ctx.roundRect(px, 16, w, 26, 13); ctx.fill(); ctx.strokeStyle = 'rgba(210,228,245,0.25)'; ctx.lineWidth = 1; ctx.stroke(); return px; };
    {
      ctx.font = '700 13px ' + FONT; const cw = ctx.measureText(String(G.coins)).width + 34, px = pill(100, cw, false);
      coinIcon(px + 13, 29, 5.5, 1); text(String(G.coins), px + 24, 33.5, 13, '#ffd95a', 'left', 700);
    }
    if (G.hi > 0) {
      const lbl = String(G.hi).padStart(6, '0'); ctx.font = '700 13px ' + FONT; const hw = ctx.measureText(lbl).width + 40, px = pill(W - 56, hw, true);
      ctx.fillStyle = '#ffd95a'; ctx.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 2.6 : 6, an = i * 0.628 - 1.571; ctx.lineTo(px + 14 + Math.cos(an) * r, 29 + Math.sin(an) * r); } ctx.closePath(); ctx.fill();
      text(lbl, px + 26, 33.5, 13, '#ffe9b8', 'left', 700);
    }
    if (G.help) drawHelp();
  }
  function drawHelp() {      // NASIL OYNANIR: kontroller ve kısa açıklama
    dim(0.85);
    text('NASIL OYNANIR', W / 2, 96, 28, '#ffffff', 'center', 700);
    const lines = ['Yakıtın bitmeden buz kanyonunu geç.', 'Yakıt istasyonlarının üstünden yavaş geçersen', 'daha çok yakıt alırsın. Fenerler kayıt noktasıdır;', 'altınla kaldığın etaptan devam edebilirsin.'];
    for (let i = 0; i < lines.length; i++) text(lines[i], W / 2, 132 + i * 19, 14, 'rgba(225,238,250,0.92)', 'center', 500);
    const rows = IS_TOUCH
      ? [['SÜRÜKLE', 'yön'], ['YUKARI / AŞAĞI', 'hızlan / yavaşla'], ['ATEŞ', 'otomatik'], ['PATLAMA', 'dokun: at · basılı tut: şarj'], ['BUZ FIRTINASI', 'ekrandaki her şeyi siler (60 sn)'], ['SAĞ ÜST', 'duraklat']]
      : [['←  →', 'yön'], ['↑  ↓', 'hızlan / yavaşla'], ['BOŞLUK / TIK', 'ateş'], ['BASILI TUT', 'şarj et, bırak: patlama'], ['X / SAĞ TIK', 'buz fırtınası (60 sn)'], ['FARE', 'yön + hız'], ['1 – 9', 'hareket hassasiyeti: ' + mouse.level], ['P  ·  M', 'duraklat  ·  ses'], ['T', 'mağaza']];
    const y0 = 236;
    for (let i = 0; i < rows.length; i++) {
      text(rows[i][0], W / 2 - 12, y0 + i * 24, 14.5, '#ffe9b8', 'right', 700);
      text(rows[i][1], W / 2 + 12, y0 + i * 24, 14.5, 'rgba(225,238,250,0.92)', 'left', 500);
    }
    text(IS_TOUCH ? 'kapatmak için dokun' : 'kapatmak için H ya da ESC', W / 2, H - 60, 13, '#ffcf8a', 'center', 500);
  }

  function drawWeeklyOver() {      // haftalık bekçi sonucu: süre, haftanın en iyisi, bekçi adı
    dim(Math.min(0.66, G.overT * 1.2));
    const wb = weekBest();
    text('HAFTALIK BEKÇİ', W / 2, 176, 34, G.wkWon ? '#7dffb0' : '#ffffff', 'center', 700);
    text(BOSS_NAMES[G.wkKind || 0] + ' · HAFTA ' + weekKey().split('-')[1], W / 2, 204, 15, '#ff9fe0', 'center', 700);
    if (G.wkWon) {
      text('İNDİRME SÜRESİ', W / 2, 252, 12, 'rgba(190,215,240,0.85)', 'center', 500);
      text(wkFmt(G.wkMs), W / 2, 298, 46, '#ffffff', 'center', 700);
    } else {
      text(G.wkWhy || 'BAŞARISIZ', W / 2, 286, 34, '#ff8f80', 'center', 700);
      text(G.wkOn ? 'bekçiyle ' + wkFmt(G.wkT * 1000) + ' dövüştün' : 'bekçiye ulaşamadın', W / 2, 312, 13, 'rgba(190,215,240,0.85)', 'center', 500);
    }
    text(G.newHi ? 'BU HAFTANIN REKORU!' : 'BU HAFTANIN EN İYİSİ  ' + (wb ? wkFmt(wb) : '—'), W / 2, 340, 15, G.newHi ? '#7dffb0' : '#ffcf8a', 'center', 700);
    text('silah 10 · 1 dron · 3 gemi · herkese aynı bekçi', W / 2, 366, 12, 'rgba(190,215,240,0.75)', 'center', 500);
    if (G.overT <= 0.8) return;
    button(BTN.overA, IS_TOUCH ? 'YENİDEN DENE' : 'YENİDEN DENE  ·  ENTER', null, true, true);
    button(BTN.overB, IS_TOUCH ? 'ANA MENÜ' : 'ANA MENÜ  ·  ESC', null, false, true);
  }
  function drawCbHud() {      // renk körü: düşük yakıtta yakıt çubuğu çevresinde akan sarı-siyah tehlike şeridi
    if (!(G.heat < 25) || !(G.mode === 'playing' || G.mode === 'paused')) return;
    const bx = 62, bw = 198, by = H - 27, bh = 11, on = Math.floor(G.t * 6) % 2 === 0;
    ctx.save(); ctx.beginPath(); ctx.rect(bx - 4, by - 4, bw + 8, bh + 8); ctx.rect(bx - 1, by - 1, bw + 2, bh + 2); ctx.clip('evenodd');
    ctx.fillStyle = '#ffc428'; ctx.fillRect(bx - 4, by - 4, bw + 8, bh + 8);
    ctx.fillStyle = '#1a1200'; for (let q = -20; q < bw + 20; q += 10) { const o = on ? 0 : 5; ctx.beginPath(); ctx.moveTo(bx + q + o, by - 4); ctx.lineTo(bx + q + o + 5, by - 4); ctx.lineTo(bx + q + o + 5 - 19, by + bh + 4); ctx.lineTo(bx + q + o - 19, by + bh + 4); ctx.closePath(); ctx.fill(); }
    ctx.restore();
  }
  function drawGameOver() {
    if (G.weekly) { drawWeeklyOver(); return; }
    dim(Math.min(0.66, G.overT * 1.2));
    const loop = Math.floor(G.sec / NSEC);
    text(G.endless ? 'SONSUZ MOD BİTTİ' : G.daily ? (G.dailyDone ? 'GÜNÜN ETABI TAMAM' : 'GÜNÜN ETABI BİTTİ') : G.won ? 'ZAFER!' : 'YOLCULUK BİTTİ', W / 2, 190, G.daily ? 34 : 40, G.won || G.dailyDone ? '#7dffb0' : '#ffffff', 'center', 700);
    text(G.daily ? dailyKey() + ' · ' + LV.info(G.sec).name : G.won ? 'EVE ULAŞTIN · ' + MAXLV + ' ETAP TAMAM' : 'ETAP ' + (G.sec + 1) + ' · ' + LV.info(G.sec).name, W / 2, 218, 15, '#ffcf8a', 'center', 500);
    text('PUAN', W / 2, 262, 12, 'rgba(190,215,240,0.85)', 'center', 500);
    text(String(G.score).padStart(6, '0'), W / 2, 304, 46, '#ffffff', 'center', 700);
    text(G.newHi ? (G.daily ? 'BUGÜNÜN REKORU!' : 'YENİ REKOR!') : (G.daily ? 'BUGÜNÜN EN İYİSİ  ' : 'EN İYİ  ') + String(G.daily ? dailyBest() : G.hi).padStart(6, '0'), W / 2, 332, 15, G.newHi ? '#7dffb0' : '#ffcf8a', 'center', 700);
    coinIcon(W / 2 - 78, 361, 5.5, 1);
    text('bu yolculukta +' + G.runCoins + '  ·  toplam ' + G.coins, W / 2 - 68, 366, 14, '#ffd95a', 'left', 700);
    if (G.overT <= 0.8) return;
    if (G.daily) {
      button(BTN.overA, IS_TOUCH ? 'YENİDEN DENE' : 'YENİDEN DENE  ·  ENTER', null, true, true);
      button(BTN.overB, IS_TOUCH ? 'ANA MENÜ' : 'ANA MENÜ  ·  ESC', null, false, true);
      button(BTN.overShare, 'SKORU PAYLAŞ', null, false, true);
    } else if (G.sec > 0 && !G.won) {
      const ck = contK(G.sec), cost = contCost(ck), can = G.coins >= cost;
      const sh = G.deny > 0 ? Math.sin(G.deny * 60) * 4 : 0;
      button(BTN.overA, contLabel(ck), (IS_TOUCH ? '' : 'C  ·  ') + (cost ? cost + ' altın' : 'BEDAVA'), true, can, sh);
      button(BTN.overB, IS_TOUCH ? 'BAŞTAN BAŞLA' : 'BAŞTAN BAŞLA  ·  ENTER', null, false, true);
      button(BTN.overC, IS_TOUCH ? 'ANA MENÜ' : 'ANA MENÜ  ·  ESC', null, false, true);
      button(BTN.overShare, 'SKORU PAYLAŞ', null, false, true);
      text(can ? 'Devam edince puan sıfırlanır, etabın başından başlarsın.' : 'Devam için ' + (cost - G.coins) + ' altın daha gerekli.',
        W / 2, BTN.overShare.y + BTN.overShare.h + 20, 12.5, can ? 'rgba(190,215,240,0.85)' : '#ff8f80', 'center', 500);
    } else if (G.won) {
      button(BTN.overA, 'SONSUZ MODA DEVAM', '∞', true, true);
      button(BTN.overB, 'BAŞTAN BAŞLA', null, false, true);
      button(BTN.overC, IS_TOUCH ? 'ANA MENÜ' : 'ANA MENÜ  ·  ESC', null, false, true);
      button(BTN.overShare, 'SKORU PAYLAŞ', null, false, true);
      text('Sonsuz modda kanyon bitmez, her etap biraz daha zorlaşır.', W / 2, BTN.overShare.y + BTN.overShare.h + 20, 12, 'rgba(190,215,240,0.85)', 'center', 500);
    } else {
      button(BTN.overA, IS_TOUCH ? 'YENİDEN BAŞLA' : 'YENİDEN BAŞLA  ·  ENTER', null, true, true);
      button(BTN.overB, IS_TOUCH ? 'ANA MENÜ' : 'ANA MENÜ  ·  ESC', null, false, true);
      button(BTN.overShare, 'SKORU PAYLAŞ', null, false, true);
    }
  }

  function render() {
    ctx.setTransform(px, 0, 0, px, 0, 0);
    ctx.textBaseline = 'alphabetic';
    if (FORT_MODES[G.mode]) {      // Buz Kalesi kendi sahnesini çizer
      fortRender(); ctx.globalAlpha = 1;
      if (G.set.fps) text(Math.round(G.fps || 0) + ' FPS', 6, H - 5, 11, (G.fps || 60) < 40 ? '#ff8f80' : '#7dffb0', 'left', 700);
      text(VERSION, W - 6, H - 5, 12, '#ffffff', 'right', 700);
      return;
    }
    ctx.save();
    if (G.shake > 0.2 && G.set.shake) ctx.translate((Math.random() - 0.5) * G.shake * 1.6, (Math.random() - 0.5) * G.shake * 1.6);
    drawWater();
    collectRows();
    drawVents();
    drawBanks();
    ROUND = 1.6; drawDeco(); ROUND = 0;
    drawGates();
    if (!MENU[G.mode]) {
      drawCoins(); ROUND = 2.2; drawEnts(); ROUND = 0; drawShots(); drawBlastFx(); drawOrbs(); drawShells(); drawUltis(); drawEvent();
      if (G.mode === 'playing' || G.mode === 'paused' || G.mode === 'tip') { ROUND = 2; drawPlayer(); ROUND = 0; }
    }
    drawNight();
    drawParts();
    if (G.nukeT > 0) {                        // genişleyen şok halkası
      const k = 1 - G.nukeT / 0.8, r = 20 + k * 620;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(255,240,200,' + (0.9 * (1 - k)) + ')'; ctx.lineWidth = 14 * (1 - k) + 2;
      ctx.beginPath(); ctx.arc(P.x, PSY, r, 0, 6.3); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,150,70,' + (0.6 * (1 - k)) + ')'; ctx.lineWidth = 30 * (1 - k) + 2;
      ctx.beginPath(); ctx.arc(P.x, PSY, r * 0.82, 0, 6.3); ctx.stroke();
      ctx.restore();
    }
    drawFog();
    drawSnow();
    drawPops();
    ctx.restore();
    drawVignette();
    if (G.mode === 'shop') drawShop();
    else if (G.mode === 'store') drawStore();
    else if (G.mode === 'map') MAP.draw(ctx, UI, G.t, mapSt());
    else if (G.mode === 'meta') META.drawPanel(ctx, UI, G.t, G.metaTab || 0, G.metaScroll || 0);
    else if (G.mode === 'settings') drawSettings();
    else if (G.mode === 'lb') drawLb();
    else if (G.mode === 'codex') drawCodex();
    else if (G.mode === 'dshop') drawDShop();
    else if (G.mode === 'title') { drawTitle(); drawMuteBtn(); if (G.gift) drawGift(); }
    else {
      drawHud();
      if (G.set.cb) drawCbHud();
      if (G.mode === 'gameover') { drawGameOver(); drawMuteBtn(); }
      else if (G.mode === 'tip') drawTip();
      else if (G.mode === 'paused') {
        dim(0.62); drawMuteBtn();
        text('DURAKLADI', W / 2, 186, 40, '#ffffff', 'center', 700);
        text('ETAP ' + (G.sec + 1) + ' · ' + LV.info(G.sec).name, W / 2, 212, 14, '#ffcf8a', 'center', 500);
        button(BTN.pauseGo, IS_TOUCH ? 'DEVAM ET' : 'DEVAM ET  ·  P / ENTER', null, true, true);
        button(BTN.pauseMenu, IS_TOUCH ? 'OYUNDAN ÇIK' : 'OYUNDAN ÇIK  ·  Q', null, false, true);
        text('Çıkınca bu etaptan altınla devam edebilirsin.', W / 2, BTN.pauseMenu.y + BTN.pauseMenu.h + 20, 12, 'rgba(190,215,240,0.8)', 'center', 500);
        // fare hassasiyeti ayarı
        text('HAREKET HASSASİYETİ', W / 2, 406, 13, '#ffcf8a', 'center', 500);
        button(BTN.sensMinus, '−', null, false, mouse.level > 1);
        button(BTN.sensPlus, '+', null, false, mouse.level < 9);
        const bx0 = BTN.sensMinus.x + BTN.sensMinus.w + 10, bw0 = BTN.sensPlus.x - 10 - bx0, by0 = BTN.sensMinus.y + 27;
        text(mouse.level + ' / 9', W / 2, by0 - 9, 20, '#ffffff', 'center', 700);
        for (let i = 0; i < 9; i++) {
          ctx.fillStyle = i < mouse.level ? '#ffd95a' : 'rgba(190,215,240,0.3)';
          ctx.fillRect(bx0 + i * (bw0 / 9) + 1, by0 - (i === mouse.level - 1 ? 2 : 0), bw0 / 9 - 2, i === mouse.level - 1 ? 7 : 3);
        }
        text(IS_TOUCH ? 'düğmelere dokun' : '1 – 9 tuşlarıyla ayarla (oyun sırasında da)', W / 2, 476, 12.5, 'rgba(190,215,240,0.85)', 'center', 500);
      }
    }
    if (comboT > 0.3) text('BEKÇİYE ATLANIYOR  ' + Math.ceil(3 - comboT), W / 2, 140, 16, '#7dffb0', 'center', 700);
    // sürüm etiketi: karartmaların da üstünde, oyun sırasında dahil her zaman görünür
    ctx.globalAlpha = 1;
    if (G.mode === 'intro') drawIntro();
    if (G.set.fps) text(Math.round(G.fps || 0) + ' FPS', 6, H - 5, 11, (G.fps || 60) < 40 ? '#ff8f80' : '#7dffb0', 'left', 700);
    text(VERSION, W - 6, H - 5, 12, '#ffffff', 'right', 700);
  }

  // ------------------------------------------------------------ döngü
  let last = 0;
  function frame(ts) {
    const real = Math.min(0.034, Math.max(0, (ts - last) / 1000));
    last = ts;
    G.frameAvg += ((ts - last + real * 1000) - G.frameAvg) * 0.02;
    if (!G.autoLow && real >= 0.026) { G.slowAcc += real; if (G.slowAcc > 3) G.autoLow = true; } else G.slowAcc = Math.max(0, G.slowAcc - real * 0.5);      // 3 sn boyunca <38 fps: efektleri azalt
    G.lowFx = !!(G.autoLow || G.set.lowq);
    if (real > 0) G.fps = (G.fps || 60) * 0.95 + (1 / real) * 0.05;
    let dt = real;
    if (G.hitStop > 0) { G.hitStop -= real; dt *= 0.12; }      // vuruş durması: an kısa süre yavaşlar
    update(dt);
    render();
    requestAnimationFrame(frame);
  }

  resize();
  if (window.META) META.init(UI);
  if (store('bg_intro') !== '1' && !cfg.auto) { G.mode = 'intro'; G.introT = 0; }      // ilk açılış: çizgi roman
  else if (!cfg.auto) giftCheck();
  if (window.MAP) MAP.init(UI);
  A.setMusicLevel(G.set.music); A.setSfxLevel(G.set.sfx);
  if (document.fonts && document.fonts.load) {
    document.fonts.load('700 20px "Barlow Condensed"').catch(NOP);
    document.fonts.load('500 20px "Barlow Condensed"').catch(NOP);
  }
  requestAnimationFrame(function (ts) { last = ts; requestAnimationFrame(frame); });

  // Test kancası: konsoldan __bg.step(600) ile kare kare ilerletilebilir
  window.__bg = {
    G: G, P: P, cfg: cfg, start: startGame, render: render,
    mouse: mouse,
    step: function (n, dt) { for (let i = 0; i < n; i++) update(dt || 1 / 60); },
    version: VERSION, setSens: setSens, setSensLevel: setSensLevel, startAt: startGame, keys: keys, tryContinue: tryContinue, btn: BTN,
    counts: function () { return { ents: ents.length, shots: shots.length, orbs: orbs.length, parts: parts.length, coins: coinsL.length }; },
    state: function () { return { mode: G.mode, sec: G.sec, daily: !!G.daily, dailyDone: !!G.dailyDone, score: G.score, card: G.card ? G.card.stars : 0, ev: G.ev ? G.ev.k : null, lives: G.lives, toasts: G.toasts.length, meteors: meteors.length }; },
    startDaily: startDaily, startWeekly: startWeekly, dailyLen: DAILY_LEN, fortDay: fortDay, openFort: openFort, fort: F,
    startFort: function () { openFort(); fortStart(); },
    fortState: function () { return { mode: G.mode, wave: F.curWave, reached: F.reached, hp: F.hp, blocks: F.blocks.length, shots: F.shots.length, parts: F.parts.length, crystals: F.sv.crystals, runCrystals: F.runCry, mods: Object.assign({}, F.mods), drops: F.drops.length, gold: F.gold, coins: G.coins, best: F.sv.best, levels: Object.assign({}, F.sv.levels), boss: F.blocks.some((b) => b.boss) }; }, weekKey: weekKey, weekKind: weekKind,
    pilotRank: pilotRank, pfly: PFLY, setPilotSec: function (id, s) { PFLY[id] = s; store('bg_pfly', JSON.stringify(PFLY)); }
  };
})();
