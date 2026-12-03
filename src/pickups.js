/* Buzul Geçidi: güçlendirme simgeleri (toplanabilir pickup'lar).
   window.PICK.has(k) · PICK.draw(ctx, k, x, y, scale=1, dropAge)
   k: sh kalkan · wing dronlar · mag mıknatıs · wd rüzgâr · sk süzülme · tm zaman · gh hayalet · fu yakıt · pw silah · x2 çift puan · dd çift hasar (Buz Kalesi)
   Tarz (v124): ilk sürümdeki düz kare. Renkli yuvarlak köşeli kare, açık kenar, hafif parıltı, içinde beyaz işlev simgesi.
   Yalnız düşen simgeler kısa bir dönüş yapar, sonra bir saniye önden görünür. Ölçek 1'de ~25 px; x,y merkez. Simgeler 34 px'lik karede tasarlandı (±13 alan). */
(function () {
  'use strict';

  const TILE = { pw: '#ff7a1f', sh: '#2f8fe8', wing: '#1fae6a', mag: '#d0369a', wd: '#17a594', sk: '#5a6f8c', tm: '#2a6fd0', gh: '#8a9bc4', fu: '#d26a1a', x2: '#d9a21b', dd: '#e0452b', goldShot: '#9e6716', goldBoss: '#a35c0b', turret: '#2d667e' };
  const RGB = { pw: '255,140,50', sh: '80,170,255', wing: '80,240,150', mag: '255,90,200', wd: '120,255,230', sk: '220,235,255', tm: '80,170,255', gh: '220,230,255', fu: '255,186,104', x2: '255,225,80', dd: '255,110,80', goldShot: '255,214,94', goldBoss: '255,195,73', turret: '136,231,248' };
  const WHITE = '#ffffff';

  const circ = (x, y, r) => 'M' + (x - r) + ',' + y + ' a' + r + ',' + r + ' 0 1 0 ' + 2 * r + ',0 a' + r + ',' + r + ' 0 1 0 ' + -2 * r + ',0 Z ';
  const ell = (x, y, rx, ry) => 'M' + (x - rx) + ',' + y + ' a' + rx + ',' + ry + ' 0 1 0 ' + 2 * rx + ',0 a' + rx + ',' + ry + ' 0 1 0 ' + -2 * rx + ',0 Z ';
  const rect = (x, y, w, h) => 'M' + x + ',' + y + ' h' + w + ' v' + h + ' h' + -w + ' Z ';

  // her simge: çizim adımları. f: dolgu rengi ('T' = kare rengi), s: çizgi rengi, w: kalınlık, a: opaklık, dash, txt
  const G = {
    pw: [      // silah: iki mermi
      { d: 'M-7,10 L-7,-3 Q-7,-11 -4,-12 Q-1,-11 -1,-3 L-1,10 Z M1,10 L1,-3 Q1,-11 4,-12 Q7,-11 7,-3 L7,10 Z', f: WHITE },
      { d: rect(-7, 5, 6, 1.6) + rect(1, 5, 6, 1.6), f: 'T' }
    ],
    sh: [      // kalkan: onaylı arma
      { d: 'M0,-12 L10,-8 L10,0 Q10,8 0,12 Q-10,8 -10,0 L-10,-8 Z', f: WHITE },
      { d: 'M-4.5,0 L-1,3.5 L5,-3.5', s: 'T', w: 2.6 }
    ],
    wing: [      // dronlar: gemi + yörüngede iki uydu
      { d: circ(0, 0, 11), s: WHITE, w: 1.4, dash: [3, 3], a: 0.8 },
      { d: 'M0,-10 L5,5 L0,2 L-5,5 Z', f: WHITE },
      { d: circ(-10, 4, 3) + circ(10, 4, 3), f: WHITE }
    ],
    mag: [      // mıknatıs: at nalı
      { d: 'M-10,10 L-10,-1 A10,10 0 0 1 10,-1 L10,10 L4,10 L4,-1 A4,4 0 0 0 -4,-1 L-4,10 Z', f: WHITE },
      { d: rect(-10, 5, 6, 5) + rect(4, 5, 6, 5), f: '#7a1a58' }
    ],
    wd: [      // rüzgâr kalkanı: rüzgâr tulumu
      { d: 'M-10,-11 L-10,12', s: WHITE, w: 2.6 },
      { d: 'M-9,-10 L11,-6 L11,1 L-9,4 Z', f: WHITE },
      { d: 'M-2,-8.6 L-2,2.8 M5,-7.2 L5,1.9', s: 'T', w: 2.2, cap: 'butt' }
    ],
    sk: [      // süzülme: altından hava üfleyen gemi
      { d: 'M0,-11 L7,3 L-7,3 Z', f: WHITE },
      { d: 'M-11,7 Q0,3 11,7', s: WHITE, w: 2.4 },
      { d: 'M-6,12 L-6,9 M0,12 L0,9 M6,12 L6,9', s: WHITE, w: 2, a: 0.75 }
    ],
    tm: [      // zaman: kronometre
      { d: rect(-2.5, -13, 5, 3), f: WHITE },
      { d: 'M6,-10 L8.5,-7.5', s: WHITE, w: 2.2 },
      { d: circ(0, 1, 9.5), f: WHITE },
      { d: 'M0,1 L0,-5 M0,1 L4,3', s: 'T', w: 2.2 }
    ],
    gh: [      // hayalet: duvarın içinden geçen gemi
      { d: rect(-3, -12, 6, 5) + rect(-3, -5, 6, 5) + rect(-3, 2, 6, 5) + rect(-3, 9, 6, 3), f: '#cfd8ec' },
      { d: 'M-12,6 L-6,-6 L0,6 Z', f: WHITE, a: 0.45 },
      { d: 'M0,6 L6,-6 L12,6 L6,3 Z', f: WHITE }
    ],
    fu: [      // yakıt: bidon
      { d: 'M-8,-7 L2,-7 L8,-1 L8,12 L-8,12 Z' + rect(-6, -12, 6, 5), f: WHITE },
      { d: 'M-4,1 L4,9 M4,1 L-4,9', s: 'T', w: 2.2 }
    ],
    x2: [      // çift puan: üst üste paralar
      { d: ell(-3, 5, 8, 5), f: WHITE },
      { d: ell(-3, 2.5, 8, 5), f: WHITE, s: 'T', w: 1.4 },
      { d: ell(3, -3, 8, 5), f: WHITE, s: 'T', w: 1.4 },
      { txt: '2', x: 3, y: -0.5, size: 7, f: '#8a6408' }
    ],
    turret: [
      { d: 'M-5,2 L-5,-3 L1,-3 L6,-12 L11,-9 L6,1 L8,5 L-8,5 Z M-11,7 L11,7 L13,11 L-13,11 Z', f: WHITE },
      { d: circ(0, 1, 2), f: 'T' },
      { d: 'M8,-5 L4,-7', s: 'T', w: 1.5 }
    ],
    goldShot: [      // parçalanan buz kristali
      { d: 'M0,-11 L8,-6 L8,5 L0,11 L-8,5 L-8,-6 Z', f: WHITE },
      { d: 'M0,-10 L-2,-3 L3,0 L-2,4 L0,10', s: 'T', w: 2.2 },
      { d: 'M-10,-8 L-13,-11 M11,-4 L14,-6 M10,8 L13,11', s: '#ffe093', w: 2 }
    ],
    goldBoss: [      // bekçi armasını delen mermi
      { d: 'M0,-11 L9,-8 L9,-2 M8,5 Q5,9 0,12 Q-9,7 -9,0 L-9,-8 Z', s: WHITE, w: 2.2 },
      { d: 'M-8,7 L5,-6 L12,-11 L9,-3 L-4,11 Z', f: WHITE, s: 'T', w: 1.5 },
      { d: 'M10,3 L14,3 M9,-13 L9,-15 M-3,-3 L-1,-1', s: '#ffe093', w: 1.8 }
    ],
    dd: [      // çift hasar: nişangâh
      { d: circ(0, 0, 11) + circ(0, 0, 6), s: WHITE, w: 2.2 },
      { d: 'M0,-14 L0,-8 M0,8 L0,14 M-14,0 L-8,0 M8,0 L14,0', s: WHITE, w: 2.2, cap: 'butt' },
      { d: circ(0, 0, 2), f: WHITE }
    ]
  };
  const P = {};      // Path2D önbelleği
  const path = (d) => P[d] || (P[d] = new Path2D(d));

  function glyph(c, k) {
    const ops = G[k], tc = TILE[k];
    for (let i = 0; i < ops.length; i++) {
      const o = ops[i];
      c.globalAlpha = o.a == null ? 1 : o.a;
      if (o.txt) { c.fillStyle = o.f; c.font = '700 ' + o.size + 'px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(o.txt, o.x, o.y); c.textBaseline = 'alphabetic'; continue; }
      const p = path(o.d);
      if (o.f) { c.fillStyle = o.f === 'T' ? tc : o.f; c.fill(p); }
      if (o.s) {
        c.strokeStyle = o.s === 'T' ? tc : o.s; c.lineWidth = o.w || 2; c.lineCap = o.cap || 'round'; c.lineJoin = 'round';
        if (o.dash) c.setLineDash(o.dash);
        c.stroke(p);
        if (o.dash) c.setLineDash([]);
      }
    }
    c.globalAlpha = 1;
  }

  const FLIP_TIME = 0.24;
  const FACE_TIME = 1;

  function flipWidth(dropAge) {
    if (!(dropAge >= 0)) return 1;
    const phase = dropAge % (FLIP_TIME + FACE_TIME);
    if (phase >= FLIP_TIME) return 1;
    const progress = phase / FLIP_TIME;
    const angle = Math.PI * progress * progress * (3 - 2 * progress);
    return Math.max(0.08, Math.abs(Math.cos(angle)));
  }

  window.PICK = {
    flipWidth,
    has: function (k) { return Object.prototype.hasOwnProperty.call(G, k); },
    draw: function (ctx, k, x, y, scale, dropAge) {
      if (!G[k] || !ctx) return;
      const c = ctx, s = (scale > 0 ? scale : 1) * 0.72;
      const width = flipWidth(dropAge);
      c.save();
      c.translate(x, y); c.scale(s, s);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 34);
      g.addColorStop(0, 'rgba(' + RGB[k] + ',0.3)'); g.addColorStop(1, 'rgba(' + RGB[k] + ',0)');
      c.fillStyle = g; c.fillRect(-34, -34, 68, 68);
      c.scale(width, 1);
      c.beginPath(); c.roundRect(-17, -17, 34, 34, 7);
      c.fillStyle = TILE[k]; c.fill();
      c.lineWidth = 3; c.strokeStyle = '#fff1dc'; c.stroke();
      glyph(c, k);
      const sh = 1 - width;      // yan dönerken kenar gölgesi
      if (sh > 0.05) { c.globalAlpha = sh * 0.45; c.fillStyle = '#0a1a2a'; c.beginPath(); c.roundRect(-17, -17, 34, 34, 7); c.fill(); c.globalAlpha = 1; }
      c.restore();
    }
  };
})();
