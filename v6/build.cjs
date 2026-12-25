const fs = require('node:fs');
process.chdir(__dirname);
const read = p => fs.readFileSync(p, 'utf8');
const write = (p,s) => fs.writeFileSync(p,s);
let game=read('../v5/src/game.js').replaceAll('v5:', 'v6:').replace('v5/build','v6/build');
function edit(a,b) {
  if(!game.includes(a))throw Error(a);
  game=game.replace(a,()=>b);
}
edit("params.has('gece') ? 1 : 0", "params.has('gunduz') ? 0 : 1");
edit("  function drawVents() {", read('harbor.js')+'\n  function drawVents() {');
edit('  function drawEnt(e, x, y) {','  function drawEnt(e, x, y) {\n    if (drawHarbor(e,x,y)) return;');
edit('  startGame(3);','  startGame(3);\n  if (!params.has("normal") && !params.has("girdap")) harborStart();');
edit('    update(dt);\n    render();','    if (harborWaiting && G.mode === "playing") { G.t += dt; harborIdle(dt); } else update(dt);\n    render();');
edit('      drawHud();','      drawHud();\n      if (harborWaiting) harborHint();');
edit('if (P.inv > 0 && Math.floor(G.t * 14)', 'if (!harborWaiting && P.inv > 0 && Math.floor(G.t * 14)');
edit("22, '255,218,135', 0.49 * n", "12, '255,218,135', 0.13 * n");
edit("12, '255,90,90', 0.54 * n", "9, '255,90,90', 0.15 * n");
write('src/game.js',game);
write('src/i18n.js',read('../v5/src/i18n.js').replaceAll('v5:', 'v6:'));
write('index.html',read('../v5/index.html').replace('V5 · Buz Fiyordu','V6 · Gece Devriyesi').replace('</head>','<link rel="preload" href="harbor.webp" as="image">\n</head>'));
