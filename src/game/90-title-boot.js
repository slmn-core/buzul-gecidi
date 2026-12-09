  let titleFrostPattern;
  function drawFrozenTitle(label, y, colors) {
    if (!titleFrostPattern) {
      const tile = document.createElement('canvas');
      tile.width = tile.height = 96;
      const brush = tile.getContext('2d');
      brush.lineWidth = 0.9;
      for (let i = 0; i < 10; i++) {
        const x = hash(i * 17 + 3) * 90, h = hash(i * 23 + 4) * 90;
        brush.strokeStyle = i % 2 ? 'rgba(255,255,255,0.34)' : 'rgba(17,53,81,0.36)';
        brush.beginPath(); brush.moveTo(x - 12, h - 8); brush.lineTo(x, h);
        brush.lineTo(x - 3, h + 10); brush.lineTo(x + 12, h + 16);
        brush.moveTo(x - 3, h + 10); brush.lineTo(x - 13, h + 14); brush.stroke();
        brush.fillStyle = 'rgba(255,255,255,0.45)';
        brush.fillRect(x + 4, h - 3, 1.5, 1.5);
      }
      titleFrostPattern = ctx.createPattern(tile, 'repeat');
    }
    ctx.save();
    const size = 60 * Math.min(1.08, txtScale());
    ctx.font = '700 ' + size + 'px ' + FONT;
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round';
    ctx.strokeStyle = '#07131f'; ctx.lineWidth = 5; ctx.strokeText(label, W / 2, y + 2);
    const frost = ctx.createLinearGradient(0, y - size, 0, y);
    frost.addColorStop(0, colors[0]); frost.addColorStop(0.48, colors[1]); frost.addColorStop(1, colors[2]);
    ctx.fillStyle = frost; ctx.fillText(label, W / 2, y);
    if (titleFrostPattern) { ctx.fillStyle = titleFrostPattern; ctx.fillText(label, W / 2, y); }
    ctx.restore();
  }

  function titleLock(x, y, col) {      // küçük asma kilit
    ctx.save(); ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(x, y - 3, 5, Math.PI, 0); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(x - 7.5, y - 3, 15, 11, 2.5); ctx.fill();
    ctx.restore();
  }
  function titleNewTag(xr, y) {      // sağ üst köşeye "YENİ" etiketi
    const k = 0.5 + 0.5 * Math.sin(G.t * 5);
    ctx.save(); ctx.fillStyle = '#ff6a2a'; ctx.beginPath(); ctx.roundRect(xr - 32, y, 34, 15, 7.5); ctx.fill();
    ctx.strokeStyle = 'rgba(255,240,210,' + (0.5 + 0.5 * k) + ')'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.font = '700 9.5px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#ffffff'; ctx.fillText('YENİ', xr - 15, y + 11);
    ctx.restore();
  }
  const TITLE_BUTTON_SKINS = {
    launch: ['#a74e23', '#71321f', '#2d1b26', '#ffc282', '255,178,104'],
    steel: ['#365970', '#203a50', '#101f32', '#81b9cf', '137,208,234'],
    ice: ['#32617a', '#23425e', '#13283f', '#a2d8ee', '160,220,245'],
    navy: ['#294861', '#1c324d', '#111f36', '#739dbd', '111,173,222'],
    gold: ['#705027', '#483320', '#251f20', '#e3b36b', '255,200,114']
  };
  function titleButtonFace({ x, y, w, h }, skin, sweep = false) {
    const [top, mid, bottom, edge, light] = TITLE_BUTTON_SKINS[skin];
    ctx.save();
    ctx.translate(x, y);
    const face = new Path2D();
    face.moveTo(0, 8); face.lineTo(8, 0); face.lineTo(w - 8, 0); face.lineTo(w, 8);
    face.lineTo(w, h - 8); face.lineTo(w - 8, h); face.lineTo(8, h); face.lineTo(0, h - 8); face.closePath();
    ctx.fillStyle = 'rgba(2,8,16,0.75)';
    ctx.translate(0, 3); ctx.fill(face); ctx.translate(0, -3);
    const finish = ctx.createLinearGradient(0, 0, 0, h);
    finish.addColorStop(0, top); finish.addColorStop(0.42, mid); finish.addColorStop(1, bottom);
    ctx.fillStyle = finish; ctx.fill(face);
    ctx.save(); ctx.clip(face);
    ctx.fillStyle = 'rgba(' + light + ',0.11)';
    poly([0, 0, w * 0.32, 0, w * 0.17, h, 0, h]);
    poly([w, 0, w * 0.83, 0, w * 0.68, h, w, h]);
    ctx.strokeStyle = 'rgba(' + light + ',0.23)'; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(2, h * 0.75); ctx.lineTo(12, h * 0.48); ctx.lineTo(24, h * 0.55);
    ctx.moveTo(w - 2, h * 0.75); ctx.lineTo(w - 12, h * 0.48); ctx.lineTo(w - 24, h * 0.55);
    ctx.stroke();
    if (sweep) {
      const p = (G.t % 4.8) / 4.8 * (w + 160) - 80;
      const sheen = ctx.createLinearGradient(p - 34, 0, p + 34, 0);
      sheen.addColorStop(0, 'rgba(' + light + ',0)');
      sheen.addColorStop(0.5, 'rgba(' + light + ',0.18)');
      sheen.addColorStop(1, 'rgba(' + light + ',0)');
      ctx.fillStyle = sheen; ctx.fillRect(p - 34, 0, 68, h);
    }
    ctx.restore();
    ctx.lineWidth = 1.2; ctx.strokeStyle = edge; ctx.stroke(face);
    ctx.strokeStyle = 'rgba(' + light + ',0.5)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(9, 3); ctx.lineTo(w - 9, 3); ctx.stroke();
    ctx.restore();
  }

  function drawTitle() {
    unlSync();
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
    drawFrozenTitle('BUZUL', 176, ['#ffffff', '#e7faff', '#79b6d9']);
    drawFrozenTitle('GEÇİDİ', 230, ['#fff2dc', '#ffc982', '#f17c3e']);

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

    titleButtonFace(BTN.titleNew, 'launch', true);
    buttonText(BTN.titleNew, 'YENİ OYUN', 20, '#fff5e8');
    const cont = BTN.titleCont;
    const sh = G.deny > 0 ? Math.sin(G.deny * 60) * 4 : 0;
    const contRect = { ...cont, x: cont.x + sh };
    titleButtonFace(contRect, 'navy');
    if (G.last > 0) {
      const ck = contK(G.last), cost = contCost(ck), can = G.coins >= cost;
      buttonText(contRect, contLabel(ck), 15, '#f2f7ff', -7);
      buttonText(contRect, cost ? cost + ' altın' : 'BEDAVA', 11, can ? '#ffd894' : '#ff9e8b', 8);
    } else buttonText(contRect, 'DEVAM · ilk fenerden sonra açılır', 12, '#9ab3c9');
    // dört kare: mağaza, harita, görevler, liderlik
    const tiles = [[BTN.titleStore, 'MAĞAZA', 0], [BTN.titleMap, 'HARİTA', 1], [BTN.titleQuests, 'GÖREVLER', 2], [BTN.titleLb, 'LİDERLİK', 3], [BTN.titleCodex, 'KARTLAR', 4]];
    for (let i = 0; i < tiles.length; i++) {
      const b = tiles[i][0], cx = b.x + b.w / 2, cy = b.y + 24, k = tiles[i][2];
      const ink = k === 0 ? '#ffe2a7' : '#d8efff';
      titleButtonFace(b, k === 0 ? 'gold' : 'navy');
      ctx.fillStyle = ink; ctx.strokeStyle = ink;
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
      const uk = ['store', 'map', 'meta', 'lb', 'codex'][k];
      if (unlLocked(uk)) {      // kilitli kare: karart, kilit ve koşul
        ctx.fillStyle = 'rgba(6,12,22,0.86)'; ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 10); ctx.fill();
        ctx.strokeStyle = 'rgba(190,215,240,0.22)'; ctx.lineWidth = 1; ctx.setLineDash([4, 4]); ctx.stroke(); ctx.setLineDash([]);
        titleLock(cx, cy - 1, 'rgba(190,215,240,0.6)');
        fitText('ETAP ' + UNLOCK_AT[uk] + ' SONRASI', cx, b.y + 54, 9, b.w - 4, 'rgba(190,215,240,0.6)', 700);
        continue;
      }
      if (unlFresh(uk)) titleNewTag(b.x + b.w - 2, b.y - 3);
      fitText(tiles[i][1], cx, b.y + 54, 10, b.w - 4, ink, 700);
    }
    if (!unlLocked('meta') && window.META && META.quests().some((q) => !q.done)) { ctx.fillStyle = '#ff6a5a'; ctx.beginPath(); ctx.arc(BTN.titleQuests.x + BTN.titleQuests.w - 7, BTN.titleQuests.y + 7, 4.5, 0, 6.3); ctx.fill(); }
    for (const [uk, b, skin, label] of [['daily', BTN.titleDaily, 'steel', 'GÜNÜN ETABI'], ['weekly', BTN.titleWeekly, 'ice', FORT_TITLE]]) {
      const locked = unlLocked(uk);
      titleButtonFace(b, locked ? 'navy' : skin);
      if (locked) {
        buttonText(b, label, 13, '#d0e3ef', -7);
        buttonText(b, '3. ETABI BİTİRİNCE AÇILIR', 10, '#9ab3c9', 8);
      } else {
        buttonText(b, label, 17, '#f1faff');
        if (unlFresh(uk)) titleNewTag(b.x + b.w - 2, b.y - 3);
      }
    }
    if (G.unlNote) {      // açılma / kilit bildirimi
      const n = G.unlNote, tt = G.t - n.t0, a = Math.min(1, tt * 6, (2.8 - tt) / 0.5);
      if (tt > 2.8 || tt < 0) G.unlNote = null;
      else {
        ctx.save(); ctx.globalAlpha = Math.max(0, a);
        ctx.font = '700 ' + (12.5 * txtScale()) + 'px ' + FONT; const w = Math.min(W - 24, ctx.measureText(n.msg).width + 30), y = 62 - (1 - Math.min(1, tt * 6)) * 10;
        ctx.fillStyle = n.good ? 'rgba(20,70,40,0.95)' : 'rgba(8,18,30,0.95)'; ctx.beginPath(); ctx.roundRect(W / 2 - w / 2, y, w, 30, 15); ctx.fill();
        ctx.strokeStyle = n.good ? '#7dffb0' : 'rgba(255,233,184,0.6)'; ctx.lineWidth = 1.4; ctx.stroke();
        fitText(n.msg, W / 2, y + 20, 12.5, w - 20, n.good ? '#d6ffe6' : '#ffe9b8', 700);
        ctx.restore();
      }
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
      : [['←  →', 'yön'], ['↑  ↓', 'hızlan / yavaşla'], ['BOŞLUK / TIK', 'ateş'], ['BASILI TUT', 'şarj et, bırak: patlama'], ['X / SAĞ TIK', 'buz fırtınası (60 sn)'], ['FARE', 'yön + hız'], ['1 – 9', 'hareket hassasiyeti: ' + mouse.level], ['P  ·  M', 'duraklat  ·  ses']];
    const y0 = 236;
    for (let i = 0; i < rows.length; i++) {
      text(rows[i][0], W / 2 - 12, y0 + i * 24, 14.5, '#ffe9b8', 'right', 700);
      text(rows[i][1], W / 2 + 12, y0 + i * 24, 14.5, 'rgba(225,238,250,0.92)', 'left', 500);
    }
    button(BTN.storeBack, 'GERİ', null, false, true);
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
    button(BTN.overA, 'YENİDEN DENE', null, true, true);
    button(BTN.overB, 'ANA MENÜ', null, false, true);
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
    if (G.later && G.later.length) {      // turda biriken madalya/görev/rütbe/kart: tek satır
      const L = G.later, c = (k) => L.filter((o) => o.kind === k).length, parts = [];
      if (c('m')) parts.push(c('m') + ' MADALYA'); if (c('q')) parts.push(c('q') + ' GÖREV'); if (c('r')) parts.push('RÜTBE'); if (c('k')) parts.push(c('k') + ' YENİ KART');
      const rw = L.reduce((s, o) => s + (o.reward || 0), 0);
      fitText('BU TURDA · ' + parts.join(' · ') + (rw ? '  ·  +' + rw + ' altın' : ''), W / 2, 388, 12, 300, '#7dffb0', 700);
    }
    if (G.overT <= 0.8) return;
    if (G.daily) {
      button(BTN.overA, 'YENİDEN DENE', null, true, true);
      button(BTN.overB, 'ANA MENÜ', null, false, true);
      button(BTN.overShare, 'SKORU PAYLAŞ', null, false, true);
    } else if (G.sec > 0 && !G.won) {
      const ck = contK(G.sec), cost = contCost(ck), can = G.coins >= cost;
      const sh = G.deny > 0 ? Math.sin(G.deny * 60) * 4 : 0;
      button(BTN.overA, contLabel(ck), (cost ? cost + ' altın' : 'BEDAVA'), true, can, sh);
      button(BTN.overB, 'BAŞTAN BAŞLA', null, false, true);
      button(BTN.overC, 'ANA MENÜ', null, false, true);
      button(BTN.overShare, 'SKORU PAYLAŞ', null, false, true);
      text(can ? 'Devam edince puan sıfırlanır, etabın başından başlarsın.' : 'Devam için ' + (cost - G.coins) + ' altın daha gerekli.',
        W / 2, BTN.overShare.y + BTN.overShare.h + 20, 12.5, can ? 'rgba(190,215,240,0.85)' : '#ff8f80', 'center', 500);
    } else if (G.won) {
      button(BTN.overA, 'SONSUZ MODA DEVAM', '∞', true, true);
      button(BTN.overB, 'BAŞTAN BAŞLA', null, false, true);
      button(BTN.overC, 'ANA MENÜ', null, false, true);
      button(BTN.overShare, 'SKORU PAYLAŞ', null, false, true);
      text('Sonsuz modda kanyon bitmez, her etap biraz daha zorlaşır.', W / 2, BTN.overShare.y + BTN.overShare.h + 20, 12, 'rgba(190,215,240,0.85)', 'center', 500);
    } else {
      button(BTN.overA, 'YENİDEN BAŞLA', null, true, true);
      button(BTN.overB, 'ANA MENÜ', null, false, true);
      button(BTN.overShare, 'SKORU PAYLAŞ', null, false, true);
    }
  }

  function drawWormhole(time) {      // pano içinde gerçekçi tünel: derin uzay, ışıldayan sarmal gaz, yıldız izleri, parlak çekirdek
    const t = 1 - time / WORMHOLE_DURATION, C = window.COMIC, TAU = Math.PI * 2;
    if (C) C.setFont(FONT);
    const back = (x) => { x = clamp(x, 0, 1); return 1 + 2.70158 * Math.pow(x - 1, 3) + 1.70158 * Math.pow(x - 1, 2); };
    const rad = (x, y, r0, r1, stops) => { const g = ctx.createRadialGradient(x, y, r0, x, y, r1); for (let i = 0; i < stops.length; i += 2) g.addColorStop(stops[i], stops[i + 1]); return g; };
    ctx.save();
    ctx.globalAlpha = clamp(Math.min(t * 9, (1 - t) * 12), 0, 1);
    ctx.fillStyle = '#0a1220'; ctx.fillRect(0, 0, W, H);
    if (C) C.ht(ctx, 'rad', '#1e3560', -40, -40, W + 80, H + 80, 0.5);
    const e = t / 0.2, s = 0.3 + 0.7 * back(e), px = 18, py = 66, pw = W - 36, ph = H - 132, cx = W / 2, cy = py + ph * 0.46;
    ctx.translate(W / 2, H / 2); ctx.rotate(-0.035 + (1 - clamp(e, 0, 1)) * 0.45 + Math.sin(G.t * 0.7) * 0.004); ctx.scale(s, s); ctx.translate(-W / 2, -H / 2);
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(px + 1, py + 3, pw + 16, ph + 16);
    ctx.fillStyle = '#f1eadb'; ctx.fillRect(px - 9, py - 9, pw + 18, ph + 18);
    ctx.fillStyle = CINK; ctx.fillRect(px - 5, py - 5, pw + 10, ph + 10);
    ctx.save(); ctx.beginPath(); ctx.rect(px, py, pw, ph); ctx.clip();
    // derin uzay
    ctx.fillStyle = rad(cx, cy, 10, 420, [0, '#0a0620', 0.35, '#0b1238', 0.7, '#070b22', 1, '#020308']); ctx.fillRect(px, py, pw, ph);
    const speed = 0.6 + t * 1.6, spin = G.t * 0.9 + t * 4;
    ctx.globalCompositeOperation = 'lighter';
    // sarmal gaz kolları: merkeze doğru dönerek akan yumuşak ışık kümeleri
    const blobs = G.lowFx ? 12 : 20, ARM = [['90,170,255', 0.2], ['170,110,255', 0.17], ['70,230,235', 0.14]];
    for (let arm = 0; arm < 3; arm++) {
      for (let i = 0; i < blobs; i++) {
        const z = ((i / blobs + G.t * 0.16 * speed) % 1), r = 14 + Math.pow(1 - z, 2.1) * 400, a = spin + arm * TAU / 3 + Math.log(r + 6) * 2.3;
        const x = cx + Math.cos(a) * r * 0.86, y = cy + Math.sin(a) * r, size = 14 + r * 0.42, al = ARM[arm][1] * Math.sin(z * Math.PI) * (0.7 + 0.3 * Math.sin(i * 2.1 + arm));
        ctx.fillStyle = rad(x, y, 0, size, [0, 'rgba(' + ARM[arm][0] + ',' + al.toFixed(3) + ')', 1, 'rgba(' + ARM[arm][0] + ',0)']); ctx.fillRect(x - size, y - size, size * 2, size * 2);
      }
    }
    // tünel duvarı: derinliğe göre incelen ışık halkaları
    for (let i = 0; i < 9; i++) {
      const z = ((i / 9 + G.t * 0.22 * speed) % 1), r = 12 + Math.pow(z, 2.2) * 420, al = Math.sin(z * Math.PI) * 0.34;
      ctx.beginPath(); ctx.ellipse(cx, cy, r * 0.86, r, 0, 0, TAU);
      ctx.strokeStyle = 'rgba(120,190,255,' + (al * 0.35).toFixed(3) + ')'; ctx.lineWidth = 3 + z * 16; ctx.stroke();
      ctx.strokeStyle = 'rgba(215,240,255,' + al.toFixed(3) + ')'; ctx.lineWidth = 0.6 + z * 1.8; ctx.stroke();
    }
    // yıldız izleri: merkezden dışa hızlanan çizgiler
    const stars = G.lowFx ? 40 : 80; ctx.lineCap = 'round';
    for (let i = 0; i < stars; i++) {
      const a = hash(i * 7.3) * TAU + spin * 0.08, z = (hash(i * 3.1) + G.t * (0.35 + hash(i) * 0.5) * speed) % 1, r0 = 16 + z * z * 430, len = 2 + z * z * 46 * speed;
      ctx.strokeStyle = 'rgba(' + (i % 5 ? '225,238,255' : '255,225,190') + ',' + (0.2 + 0.8 * z).toFixed(3) + ')'; ctx.lineWidth = 0.5 + z * 1.7;
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r0 * 0.86, cy + Math.sin(a) * r0); ctx.lineTo(cx + Math.cos(a) * (r0 + len) * 0.86, cy + Math.sin(a) * (r0 + len)); ctx.stroke();
    }
    // çekirdek: sıcak beyaz merkez, mavi hale, ince mercek halkası
    const pop = clamp((t - 0.74) / 0.2, 0, 1), core = 26 + pop * 190 + Math.sin(G.t * 9) * 1.5;
    ctx.fillStyle = rad(cx, cy, 0, core * 3.2, [0, 'rgba(120,170,255,0.5)', 0.4, 'rgba(90,110,255,0.16)', 1, 'rgba(60,60,200,0)']); ctx.fillRect(cx - core * 3.2, cy - core * 3.2, core * 6.4, core * 6.4);
    ctx.fillStyle = rad(cx, cy, 0, core, [0, 'rgba(255,255,255,1)', 0.35, 'rgba(225,240,255,0.85)', 1, 'rgba(150,200,255,0)']); ctx.fillRect(cx - core, cy - core, core * 2, core * 2);
    ctx.beginPath(); ctx.ellipse(cx, cy, core * 1.15 * 0.86, core * 1.15, 0, 0, TAU); ctx.strokeStyle = 'rgba(235,245,255,0.55)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(cx - core * 2.6, cy - 0.7, core * 5.2, 1.4);      // yatay mercek parlaması
    // gemi: sarmal çizerek merkeze dalar, arkasında motor ışığı
    const dive = clamp((t - 0.12) / 0.7, 0, 1), at = (d) => { const a2 = -1.2 + d * 6.2, r2 = 150 * Math.pow(1 - d, 1.25); return [cx + Math.cos(a2) * r2 * 0.86, cy + Math.sin(a2) * r2, a2]; };
    const sc = 2.3 * (1 - dive) + 0.25;
    for (let k = 14; k >= 1; k--) {
      const [x, y] = at(Math.max(0, dive - k * 0.016)), size = (3 + sc * 5) * (1 - k / 15);
      ctx.fillStyle = rad(x, y, 0, size * 2.2, [0, 'rgba(255,205,130,' + (0.5 * (1 - k / 15)).toFixed(3) + ')', 1, 'rgba(255,120,50,0)']); ctx.fillRect(x - size * 2.2, y - size * 2.2, size * 4.4, size * 4.4);
    }
    ctx.globalCompositeOperation = 'source-over'; ctx.lineCap = 'butt';
    if (dive < 0.98) {
      const [sx, sy0, ang] = at(dive);
      ctx.save(); ctx.translate(sx, sy0); ctx.rotate(ang + Math.PI * 1.02); ctx.scale(sc, sc);
      if (window.COS) COS.drawSled(ctx, G.sled, 0, G.t); else inkPoly([0, -15, 10, 9, -10, 9], '#ed8d43', 2);
      ctx.restore();
    }
    ctx.fillStyle = rad(cx, cy, ph * 0.3, ph * 0.72, [0, 'rgba(0,0,0,0)', 1, 'rgba(0,0,0,0.6)']); ctx.fillRect(px, py, pw, ph);      // kenar karartması
    ctx.restore();      // pano kırpması biter
    if (C) {
      C.sfx(ctx, 'VUUUŞ!', px + pw * 0.66, py + ph * 0.17, 50, 0.14, (t - 0.22) / 0.12, '#ffffff', '#7fd3ff');
      C.caption(ctx, G.vault ? ['SOLUCAN DELİĞİ!', 'İLERİDE ALTIN KASASI...'] : G.tunnel ? ['SOLUCAN DELİĞİ!', 'TÜNEL KOŞUSU BAŞLIYOR...'] : ['SOLUCAN DELİĞİ!', 'KANYONUN ÖTE YAKASINA...'], px - 8, py + ph - 46, { a: clamp((t - 0.3) / 0.15, 0, 1), sizes: [28, 17], rot: -0.025, left: true, pad: 10 });
    }
    ctx.restore();
    const fl = clamp((t - 0.88) / 0.1, 0, 1) * clamp((1 - t) * 14, 0, 1);      // çıkış parlaması
    if (fl > 0) { ctx.fillStyle = 'rgba(255,255,255,' + fl.toFixed(3) + ')'; ctx.fillRect(0, 0, W, H); }
  }

  function render() {
    ctx.setTransform(px, 0, 0, px, 0, 0);
    ctx.textBaseline = 'alphabetic';
    if (G.mode === 'playing' && G.vault) {
      drawGoldVault();
      if (G.wormhole > 0) drawWormhole(G.wormhole);
      text(VERSION, W - 6, H - 5, 12, '#ffffff', 'right', 700);
      return;
    }
    if (G.mode === 'playing' && G.tunnel) {
      drawTunnel();
      if (G.wormhole > 0) drawWormhole(G.wormhole);
      text(VERSION, W - 6, H - 5, 12, '#ffffff', 'right', 700);
      return;
    }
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
    if (G.nukeT > 0 && G.stormOrigin) drawIceStorm();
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
        button(BTN.pauseGo, 'DEVAM ET', null, true, true);
        button(BTN.pauseMenu, 'OYUNDAN ÇIK', null, false, true);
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
        text('Hassasiyeti düğmelerle ayarla', W / 2, 476, 12.5, 'rgba(190,215,240,0.85)', 'center', 500);
      }
    }
    if (comboT > 0.3) text('BEKÇİYE ATLANIYOR  ' + Math.ceil(3 - comboT), W / 2, 140, 16, '#7dffb0', 'center', 700);
    if (G.mode === 'playing' && G.wormhole > 0) drawWormhole(G.wormhole);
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
