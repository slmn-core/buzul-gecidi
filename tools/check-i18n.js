#!/usr/bin/env node
// i18n kapsam raporu: kaynak dosyalardaki görünür Türkçe metinleri bulur, src/i18n.js içindeki
// t() ile çevirir ve değişmeden dönenleri listeler. Sadece rapor verir; build'i düşürmez.
// Kullanım: node tools/check-i18n.js [--all] [--dump]
//   --all  : eşleşmeyenlerin tamamını yaz (varsayılan da tamamını yazar; --quiet sadece özet)
//   --dump : aday metinlerin hepsini (çevrilmiş olsun olmasın) dosya adıyla yaz
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'src');

function files() {
  const top = ['level.js', 'cosmetics.js', 'meta.js', 'map.js', 'intro.js', 'foes.js', 'pickups.js', 'fortress-art.js', 'cloud.js']
    .filter((f) => fs.existsSync(path.join(SRC, f))).map((f) => 'src/' + f);
  const parts = fs.readdirSync(path.join(SRC, 'game')).filter((f) => /\.js$/.test(f)).sort().map((f) => 'src/game/' + f);
  return top.concat(parts);
}

// Küçük JS tarayıcı: yorumları ve regex'leri atlar, string ve template parçalarını toplar.
// Template içindeki ${...} yer tutucuları \u0001 ile işaretlenir.
function literals(code) {
  const out = [];
  let i = 0, n = code.length, line = 1, prev = '';
  const reOk = () => prev === '' || /[(,=:\[!&|?{};+\-*%<>~^]/.test(prev) || prev === 'return';
  function str(q) {
    let s = ''; const l0 = line; i++;
    while (i < n && code[i] !== q) {
      if (code[i] === '\\') {
        const c = code[i + 1];
        if (c === 'n') s += '\n';
        else if (c === 'u') { s += String.fromCharCode(parseInt(code.substr(i + 2, 4), 16)); i += 4; }
        else if (c === 't') s += '\t';
        else s += c;
        i += 2; continue;
      }
      if (code[i] === '\n') line++;
      s += code[i++];
    }
    i++;
    out.push({ s, line: l0, tpl: false });
  }
  function tpl() {
    let s = ''; const l0 = line; i++;
    while (i < n && code[i] !== '`') {
      if (code[i] === '\\') { s += code[i + 1]; i += 2; continue; }
      if (code[i] === '$' && code[i + 1] === '{') {
        i += 2; let d = 1; const st = i;
        while (i < n && d > 0) { if (code[i] === '{') d++; else if (code[i] === '}') d--; if (code[i] === '\n') line++; i++; }
        // iç ifadedeki stringler de aday
        const inner = literals(code.slice(st, i - 1));
        for (const x of inner) out.push({ s: x.s, line: l0, tpl: x.tpl });
        s += '\u0001'; continue;
      }
      if (code[i] === '\n') line++;
      s += code[i++];
    }
    i++;
    out.push({ s, line: l0, tpl: true });
  }
  while (i < n) {
    const c = code[i], d = code[i + 1];
    if (c === '\n') { line++; i++; continue; }
    if (c === '/' && d === '/') { while (i < n && code[i] !== '\n') i++; continue; }
    if (c === '/' && d === '*') { i += 2; while (i < n && !(code[i] === '*' && code[i + 1] === '/')) { if (code[i] === '\n') line++; i++; } i += 2; continue; }
    if (c === "'" || c === '"') { str(c); prev = 'x'; continue; }
    if (c === '`') { tpl(); prev = 'x'; continue; }
    if (c === '/' && reOk()) {
      i++; let cls = false;
      while (i < n && (cls || code[i] !== '/') && code[i] !== '\n') { if (code[i] === '\\') i++; else if (code[i] === '[') cls = true; else if (code[i] === ']') cls = false; i++; }
      i++; prev = 'x'; continue;
    }
    if (/[A-Za-z_$]/.test(c)) { let j = i; while (j < n && /[\w$]/.test(code[j])) j++; prev = code.slice(i, j) === 'return' ? 'return' : 'x'; i = j; continue;
    }
    if (!/\s/.test(c)) prev = c;
    i++;
  }
  return out;
}

const TR = /[ÇĞİÖŞÜçğıöşü]/;
const CAPS = /(^|[^A-Za-zÇĞİÖŞÜçğıöşü])[A-ZÇĞİÖŞÜ]{3,}(?![a-zçğıöşü])/;
// Görünür metin olmayanlar: renkler, font tanımları, tuş kodları, depolama anahtarları, kimlikler
function looksVisible(s) {
  const t = s.replace(/\u0001/g, '').trim();
  if (t.length < 2) return false;
  if (!/[A-Za-zÇĞİÖŞÜçğıöşü]{3}/.test(t)) return false;        // 'Qa', 'sn' gibi kısaltmalar aday değil
  if (/^#[0-9a-fA-F]{3,8}$/.test(t) || /^rgba?\(/.test(t) || /^hsla?\(/.test(t)) return false;
  if (/^(Arrow|Key|Digit|Numpad)[A-Za-z0-9]+$/.test(t)) return false;
  if (/^[a-z0-9_.\-/:]+$/.test(t)) return false;              // küçük harfli kimlik / anahtar / yol
  if (/^[A-Z0-9_]+$/.test(t) && /_/.test(t)) return false;     // SABIT_ADI
  if (/\bpx\b|sans-serif|Barlow/.test(t)) return false;        // font
  if (/^(GET|POST|PUT|PATCH|DELETE|HEAD)$/.test(t)) return false;
  if (/^(use strict|image\/png|application\/json|Content-Type|Authorization|Bearer|Prefer|Enter|Space|Escape|Backspace)$/.test(t)) return false;
  if (/^[\/?(]|[=&]|\.(js|mp3|png)\b|github\.io/.test(t)) return false;   // yol, sorgu, medya sorgusu
  if (TR.test(t)) return true;
  if (CAPS.test(t)) return true;
  if (/^[A-Z][a-z]+( |$)/.test(t)) return true;                   // 'Durgun Koy', 'Tek turda '
  if (/[a-z]{3,}/.test(t) && /\s/.test(s) && !/^[a-z]+$/.test(t.replace(/\s/g, '')) ) return true;   // ' patlama kullan', '+2 namlu'
  if (/^\s[a-z]{3,}|[a-z]{3,}\s$/.test(s.replace(/\u0001/g, ''))) return true;   // ' kart', 'hasar '
  return false;
}

function loadI18N() {
  const g = { navigator: { language: 'en' }, localStorage: { getItem: () => 'en', setItem() {} } };
  function Ctx() {}
  Ctx.prototype.fillText = function () {}; Ctx.prototype.strokeText = function () {}; Ctx.prototype.measureText = function () { return { width: 0 }; };
  g.CanvasRenderingContext2D = Ctx;
  g.window = g;
  const list = ['i18n.js', 'i18n-en.js'].filter((f) => fs.existsSync(path.join(SRC, f)));
  if (!list.length) return null;
  const vm = require('vm');
  const box = vm.createContext(g);
  for (const f of list) vm.runInContext(fs.readFileSync(path.join(SRC, f), 'utf8'), box, { filename: f });
  if (g.I18N && g.I18N.set) g.I18N.set('en', true);
  return g.I18N || null;
}

// index.html yan panellerindeki metinler (etiketler atılır) ve aria-label / title öznitelikleri
function domStrings() {
  const out = [];
  let html = '';
  try { html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'); } catch (e) { return out; }
  const re = /<aside[\s\S]*?<\/aside>/g; let m;
  while ((m = re.exec(html))) {
    const line = html.slice(0, m.index).split('\n').length;
    m[0].replace(/(?:aria-label|title)="([^"]+)"/g, (_, v) => { out.push({ s: v, line }); return _; });
    for (const part of m[0].split(/<[^>]+>/)) { const v = part.trim(); if (/[A-Za-zÇĞİÖŞÜçğıöşü]{2}/.test(v)) out.push({ s: v, line }); }
  }
  const cv = /<canvas[^>]*aria-label="([^"]+)"/.exec(html);
  if (cv) out.push({ s: cv[1], line: html.slice(0, cv.index).split('\n').length });
  return out;
}

function main() {
  const I = loadI18N();
  const t = I ? (s) => I.en(s) : (s) => s;
  const has = I ? (s) => I.has(s) : () => false;
  const dump = process.argv.includes('--dump');
  const quiet = process.argv.includes('--quiet');
  // Birleştirmeyle kurulan parçalar ('DALGA ' + n, 'Önce ' + k + '. etabı geç'): parça tek başına
  // çevrilmiyorsa aynı satırdaki komşu parçalarla ve örnek değerlerle birleştirilip yeniden denenir.
  // Birleşik metnin çevirisinde parçanın Türkçesi kalmadıysa parça karşılanmış sayılır.
  const SAMPLES = ['7', 'NOVA', '7 sn', 'KEŞİF', 'METEOR YAĞMURU'];
  const KEEP = /Buzul Geçidi|BUZUL GEÇİDİ|GEÇİDİ|KIVILCIM|GÖLGE|ÇELİK|TÜRKÇE|DİL \/ LANGUAGE/g;      // çevrilmeyen özel adlar
  function one(s) {
    if (s.indexOf('\u0001') >= 0) {
      for (const v of SAMPLES) { const x = s.split('\u0001').join(v), e = t(x); if (e !== x && !TR.test(e.replace(KEEP, ''))) return true; }
      return false;
    }
    if (has(s)) return true;
    const tr = s.trim();
    if (tr !== s && has(tr)) return true;
    const e = t(s);
    return e !== s && !TR.test(e.replace(KEEP, ''));      // yarım çeviri (içinde Türkçe harf kaldıysa) sayılmaz
  }
  function covered(L, row) {
    const s = L.s.replace(/^ulti:/, '');
    if (one(s)) return true;
    const core = s.replace(/\u0001/g, '').trim();
    if (!core) return true;
    const idx = row.indexOf(L);
    for (let a = Math.max(0, idx - 3); a <= idx; a++) {
      for (let b = idx; b < Math.min(row.length, idx + 4); b++) {
        const seq = row.slice(a, b + 1).map((x) => x.s.replace(/^ulti:/, ''));
        for (const v of SAMPLES) {
          for (const pre of ['', v]) for (const post of ['', v]) {
            const c = (pre + seq.join(v) + post).split('\u0001').join(v);
            if (c === s) continue;
            const e = t(c);
            if (e !== c && e.indexOf(core) < 0 && !TR.test(e.replace(KEEP, ''))) return true;
          }
        }
      }
    }
    return false;
  }
  let total = 0; const miss = []; const seen = new Set();
  const SKIP_LINE = /console\.|\bdbg\(|new Error\(|localStorage|\bstore\('/;
  const sources = files().map((f) => {
    const code = fs.readFileSync(path.join(ROOT, f), 'utf8'), lines = code.split('\n');
    const all = literals(code).filter((L) => !SKIP_LINE.test(lines[L.line - 1] || ''));
    return { f, all, lits: all.filter((L) => looksVisible(L.s)) };
  });
  sources.push({ f: 'index.html', lits: domStrings() });
  for (const src of sources) {
    const f = src.f, rows = new Map();
    for (const L of (src.all || src.lits)) { if (!rows.has(L.line)) rows.set(L.line, []); rows.get(L.line).push(L); }
    for (const L of src.lits) {
      if (dump) { if (!seen.has(L.s)) { seen.add(L.s); console.log(f + ':' + L.line + '\t' + JSON.stringify(L.s.replace(/\u0001/g, '${}'))); } continue; }
      total++;
      if (!covered(L, f === 'index.html' ? [L] : rows.get(L.line))) miss.push({ f, line: L.line, s: L.s });
    }
  }
  if (dump) return;
  if (!quiet) for (const m of miss) console.log(m.f + ':' + m.line + '  ' + JSON.stringify(m.s.replace(/\u0001/g, '${}')));
  const uniq = new Set(miss.map((m) => m.s)).size;
  console.log('i18n: ' + total + ' aday metin, ' + miss.length + ' eşleşmeyen (' + uniq + ' benzersiz)' + (I ? ', sözlük ' + I.size() + ' kayıt, ' + I.rules() + ' kural' : ' — src/i18n.js yüklenemedi'));
}
if (require.main === module) main();
else module.exports = { literals, looksVisible, files, loadI18N };
