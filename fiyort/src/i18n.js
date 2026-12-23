/* Buzul Geçidi — çok dilli metin katmanı (TR kaynak dil, EN ikinci dil).
   Oyun kodu her yerde Türkçe metin üretmeye devam eder; çeviri ÇİZİM ANINDA yapılır:
   CanvasRenderingContext2D.fillText / strokeText / measureText bir kez yamalanır ve dil 'en' iken
   metin I18N.t() içinden geçer. Dil 'tr' iken yama metne hiç dokunmaz (tek bir karşılaştırma).
   Sözlük ve kurallar src/i18n-en.js içinde; bu dosya yalnızca motoru taşır.

   t(s) sırası: 1) tam eşleşme  2) sayılar '#' yapılmış şablon  3) düzenli ifade kuralları
                4) ' · ', ': ', ', ', ' / ', ' → ' ve çift boşluktan bölüp parçaları ayrı ayrı çevir
                5) baştaki/sondaki harf olmayan kısmı ayırıp çekirdeği çevir  6) hiçbiri tutmazsa metni olduğu gibi bırak. */
(function () {
  'use strict';
  var KEY = 'fiyort:bg_lang';
  var LETTER = /[A-Za-z\u00C0-\u024F]/;                 // harf yoksa (sayı, simge) hiç aranmaz
  var NUM = /\d+(?:[.,]\d+)*/g;
  var EDGE = /^([^A-Za-z\u00C0-\u024F]*)([\s\S]*?)([^A-Za-z\u00C0-\u024F]*)$/;
  var SEP = /(\s+·\s+|:\s+|,\s+|\s+\/\s+|\s+→\s+|\s{2,})/;
  var CACHE_MAX = 5000;

  function readLang() {
    var v = null;
    try { v = window.localStorage.getItem(KEY); } catch (e) { v = null; }
    if (v === 'tr' || v === 'en') return v;
    var n = '';
    try { n = String((window.navigator && window.navigator.language) || ''); } catch (e) { n = ''; }
    return /^tr/i.test(n) ? 'tr' : 'en';
  }

  var lang = readLang();
  var EN = lang === 'en';
  var DICT = Object.create(null);      // Türkçe kaynak metin → İngilizce (içinde '#' olan anahtarlar şablondur)
  var UPPER = null;                    // .toLocaleUpperCase('tr') ile büyütülmüş anahtarlar (tembel kurulur)
  var RULES = [];                      // [RegExp, function (m, t) → string]
  var cache = new Map();
  var count = 0;

  function add(o) { for (var k in o) { if (!(k in DICT)) count++; DICT[k] = o[k]; } UPPER = null; cache.clear(); }
  function rule(re, fn) { RULES.push([re, fn]); cache.clear(); }

  function upperIndex() {
    UPPER = Object.create(null);
    for (var k in DICT) {
      var u = k.toLocaleUpperCase('tr');
      if (u !== k && !(u in DICT) && !(u in UPPER)) UPPER[u] = String(DICT[k]).toUpperCase();
    }
    return UPPER;
  }
  function raw(s) {                    // tam eşleşme (ya da 'tr' büyük harfli hâli)
    var v = DICT[s];
    if (v !== undefined) return v;
    v = (UPPER || upperIndex())[s];
    return v;
  }
  function fill(tpl, nums) {           // '#' sırayla, {1} {2} sırasız; {s} / {S} ilk sayı 1 değilse çoğul eki
    var i = 0;
    var out = tpl.replace(/\{(\d)\}|#/g, function (m, d) { return d ? (nums[d - 1] !== undefined ? nums[d - 1] : '') : (nums[i] !== undefined ? nums[i++] : ''); });
    if (out.indexOf('{') >= 0) out = out.replace(/\{([sS])\}/g, function (m, c) { return nums[0] === '1' ? '' : c; });
    return out;
  }
  function direct(s) {                 // tam eşleşme → şablon
    var v = raw(s);
    if (v !== undefined) return v;
    if (/\d/.test(s)) {
      var nums = s.match(NUM);
      v = raw(s.replace(NUM, '#'));
      if (v !== undefined) return fill(v, nums);
    }
    return undefined;
  }
  function lookup(s) {
    var v = direct(s), i, m;
    if (v !== undefined) return v;
    for (i = 0; i < RULES.length; i++) {
      m = RULES[i][0].exec(s);
      if (m) { v = RULES[i][1](m, tr); if (v !== undefined && v !== null) return v; }
    }
    m = SEP.exec(s);                   // ilk ayraçtan böl: baş + ayraç + kalan (kalan önce bütün olarak aranır)
    if (m) {
      var a = s.slice(0, m.index), b = s.slice(m.index + m[0].length);
      var ta = tr(a), tb = tr(b);
      if (ta !== a || tb !== b) return ta + m[0] + tb;
    }
    m = EDGE.exec(s);
    if (m && (m[1] || m[3]) && m[2]) {
      v = tr(m[2]);
      if (v !== m[2]) return m[1] + v + m[3];
    }
    return s;
  }
  function tr(s) {                     // her zaman İngilizceye çevirir (dile bakmaz)
    if (typeof s !== 'string' || !s || !LETTER.test(s)) return s;
    var v = cache.get(s);
    if (v !== undefined) return v;
    v = lookup(s);
    if (cache.size >= CACHE_MAX) cache.clear();
    cache.set(s, v);
    return v;
  }
  function t(s) { return EN ? tr(s) : s; }

  // ---------------------------------------------------------------- çizim yaması
  function patch(P) {
    if (!P || P.__bgI18n) return;
    var ft = P.fillText, st = P.strokeText, mt = P.measureText;
    if (typeof ft !== 'function') return;
    P.fillText = function (s, x, y, w) {
      if (EN && typeof s === 'string') s = tr(s);
      return w === undefined ? ft.call(this, s, x, y) : ft.call(this, s, x, y, w);
    };
    P.strokeText = function (s, x, y, w) {
      if (EN && typeof s === 'string') s = tr(s);
      return w === undefined ? st.call(this, s, x, y) : st.call(this, s, x, y, w);
    };
    P.measureText = function (s) {
      if (EN && typeof s === 'string') s = tr(s);
      return mt.call(this, s);
    };
    P.__bgI18n = true;
  }
  try {
    if (typeof CanvasRenderingContext2D !== 'undefined') patch(CanvasRenderingContext2D.prototype);
    if (typeof OffscreenCanvasRenderingContext2D !== 'undefined') patch(OffscreenCanvasRenderingContext2D.prototype);
  } catch (e) { /* yama olmazsa oyun Türkçe çalışır */ }

  // ---------------------------------------------------------------- DOM (yan paneller)
  // index.html'deki yardım metinleri: .side içindeki metin düğümleri ve aria-label / title öznitelikleri.
  // Özgün Türkçe metin düğümde saklanır; dil geri değişince aynen geri yazılır.
  function domText(n) {
    if (n.__bgTr === undefined) n.__bgTr = n.nodeValue;
    var src = n.__bgTr, m = /^(\s*)([\s\S]*?)(\s*)$/.exec(src);
    var out = EN && m[2] ? m[1] + tr(m[2]) + m[3] : src;
    if (n.nodeValue !== out) n.nodeValue = out;
  }
  function domAttr(el, a) {
    if (!el.hasAttribute(a)) return;
    var k = '__bgTr_' + a;
    if (el[k] === undefined) el[k] = el.getAttribute(a);
    var out = EN ? tr(el[k]) : el[k];
    if (el.getAttribute(a) !== out) el.setAttribute(a, out);
  }
  function walk(el) {
    for (var c = el.firstChild; c; c = c.nextSibling) {
      if (c.nodeType === 3) domText(c);
      else if (c.nodeType === 1) { domAttr(c, 'aria-label'); domAttr(c, 'title'); walk(c); }
    }
  }
  function applyDom() {
    var d = window.document;
    if (!d || !d.documentElement) return;
    try {
      d.documentElement.lang = lang;
      var sides = d.querySelectorAll('.side, [data-i18n]');
      for (var i = 0; i < sides.length; i++) walk(sides[i]);
      var cv = d.getElementById('game');
      if (cv) domAttr(cv, 'aria-label');
    } catch (e) { /* DOM çevirisi süs: hata oyunu durdurmasın */ }
  }

  function set(l, noStore) {
    l = l === 'en' ? 'en' : 'tr';
    lang = l; EN = l === 'en'; I18N.lang = l;
    cache.clear();
    if (!noStore) { try { window.localStorage.setItem(KEY, l); } catch (e) { /* gizli sekme */ } }
    applyDom();
    return l;
  }

  var I18N = {
    lang: lang,
    langs: ['tr', 'en'],
    ready: true,
    t: t,                                  // dile göre: 'tr' → aynen, 'en' → çeviri
    en: tr,                                // dile bakmadan İngilizce (araçlar için)
    set: set,
    toggle: function () { return set(lang === 'en' ? 'tr' : 'en'); },
    add: add,
    rule: rule,
    has: function (s) { return direct(s) !== undefined; },
    size: function () { return count; },
    rules: function () { return RULES.length; },
    applyDom: applyDom
  };
  window.I18N = I18N;
})();
