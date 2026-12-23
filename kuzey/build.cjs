// node kuzey/build.cjs — test sürümü, ana oyunun çıktısına yazmaz.
const fs = require('node:fs');
process.chdir(__dirname);
const read = p => fs.readFileSync(p, 'utf8');
const write = (p,s) => fs.writeFileSync(p,s);
let game = require('../tools/build-game.js').build();
function replace(a,b) {
  if (!game.includes(a)) throw Error(a);
  game = game.replace(a,()=>b);
}
function section(start,end,body) {
  const a=game.indexOf(start), b=game.indexOf(end,a+1);
  if (a<0 || b<a) throw Error(start);
  game=game.slice(0,a)+body+game.slice(b);
}
section('  function drawWater()', '    drawSubmergedStation();', read('coast.js')+'\n  function drawWater() {\n    polarWater();\n');
section('    // su altındaki buz rafı','    // adalar','    polarBanks();\n');
section('        ctx.fillStyle = col.snow; islandPath','        ctx.restore();','        polarIsland(a,b);\n');
section('  // Kıyı süsleri:', '  function drawVents()', '');
replace('ROUND = 1.6; drawDeco(); ROUND = 0;', 'polarLandmarks();');
replace('    drawNight();','    drawNight();\n    polarSnow();');
replace('    drawWater();', "    G.night = params.has('gece') ? 1 : 0;\n    drawWater();");
replace('0.62 * n','0.38 * n');
replace('localStorage.getItem(key)', "localStorage.getItem('kuzey:' + key)");
replace('localStorage.setItem(key, val)', "localStorage.setItem('kuzey:' + key, val)");
section("  if (store('bg_intro')", '  if (window.MAP) MAP.init(UI);', '');
replace('  requestAnimationFrame(function (ts) { last', '  startGame(0);\n  requestAnimationFrame(function (ts) { last');
replace('  startGame(0);\n  requestAnimationFrame', '  for (const key of Object.keys(TIPS)) tipSeen[key] = 1;\n  startGame(0);\n  requestAnimationFrame');
write('src/game.js',game.replace(/^.*\n/,'/* Üretim: node kuzey/build.cjs */\n'));
write('src/i18n.js',read('../src/i18n.js').replace("'bg_lang'","'kuzey:bg_lang'"));
const html=read('../index.html').split('\n').filter(s=>!s.includes('manifest.webmanifest')&&!s.includes('CLOUD.configure')&&!s.includes('src/cloud.js')).join('\n')
  .replace(/<script>\n\/\/ PWA:[\s\S]*?<\/script>/,'')
  .replace('src="src/game.js?v=265"', 'src="src/game.js?v=266"')
  .replaceAll('src="src/', 'src="../src/').replace('src="../src/game.js','src="src/game.js').replace('src="../src/i18n.js','src="src/i18n.js')
  .replace('href="icons/', 'href="../icons/').replace('<title>Buzul Geçidi','<title>Kuzey · Harita testi | Buzul Geçidi');
write('index.html',html);
