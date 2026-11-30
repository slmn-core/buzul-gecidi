#!/usr/bin/env node
// src/game.js, src/game/ parçalarından yeni üretilmiş haliyle aynı mı? Değilse hata verir.
'use strict';
const fs = require('fs');
const { build, OUT } = require('./build-game.js');

const fresh = build();
const cur = fs.readFileSync(OUT, 'utf8');
if (cur !== fresh) {
  const a = cur.split('\n'), b = fresh.split('\n');
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  console.error('HATA: src/game.js güncel değil (ilk fark satır ' + (i + 1) + '). Çalıştır: node tools/build-game.js');
  process.exit(1);
}
console.log('OK: src/game.js, src/game/ parçalarıyla aynı');
