#!/usr/bin/env node
// src/game/*.js parçalarını ad sırasıyla birleştirip src/game.js üretir (bağımlılık yok).
// Parçalar tek bir kapanışın (IIFE) dilimleridir; tek başına çalışmazlar.
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const DIR = path.join(ROOT, 'src', 'game');
const OUT = path.join(ROOT, 'src', 'game.js');
const HEADER = '/* OTOMATİK ÜRETİLDİ — düzenleme src/game/ içinde (node tools/build-game.js) */\n';

function build() {
  const parts = fs.readdirSync(DIR).filter((f) => /^\d\d-.*\.js$/.test(f)).sort();
  return HEADER + parts.map((f) => fs.readFileSync(path.join(DIR, f), 'utf8')).join('');
}

module.exports = { build, OUT };

if (require.main === module) {
  const out = build();
  fs.writeFileSync(OUT, out);
  console.log('src/game.js yazıldı: ' + out.split('\n').length + ' satır');
}
