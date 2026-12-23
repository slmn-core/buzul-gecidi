// node v3/build.cjs — test sürümü, ana oyunun çıktısına yazmaz.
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
section('  function drawWater()', '    drawSubmergedStation();', read('coast.js')+'\n  function drawWater() {\n    fjordWater();\n');
section('    // su altındaki buz rafı', '  function drawVents()', '    fjordBanks();\n  }\n');
replace('ROUND = 1.6; drawDeco(); ROUND = 0;', 'fjordLights();');
replace('    drawNight();','    drawNight();\n    fjordSnow();');
replace('    drawWater();', "    G.night = params.has('gece') ? 1 : 0;\n    drawWater();");
section('    // akıntı çizgileri', '    // hızlı akıntı:', '');
replace('const gA = Math.floor((P.wy - (H - PSY)) / ROW) - 3', 'const gA = Math.floor((P.wy - (H - PSY)) / ROW) - 7');
replace('0.62 * n','0.38 * n');
replace('localStorage.getItem(key)', "localStorage.getItem('v3:' + key)");
replace('localStorage.setItem(key, val)', "localStorage.setItem('v3:' + key, val)");
section("  if (store('bg_intro')", '  if (window.MAP) MAP.init(UI);', '');
replace('  requestAnimationFrame(function (ts) { last', '  startGame(0);\n  requestAnimationFrame(function (ts) { last');
replace('  startGame(0);\n  requestAnimationFrame', '  for (const key of Object.keys(TIPS)) tipSeen[key] = 1;\n  startGame(0);\n  requestAnimationFrame');
write('src/game.js',game.replace(/^.*\n/,'/* Üretim: node v3/build.cjs */\n'));
write('src/i18n.js',read('../src/i18n.js').replace("'bg_lang'","'v3:bg_lang'"));
const html=read('../index.html').split('\n').filter(s=>!s.includes('manifest.webmanifest')&&!s.includes('CLOUD.configure')&&!s.includes('src/cloud.js')).join('\n')
  .replace(/<script>\n\/\/ PWA:[\s\S]*?<\/script>/,'')
  .replace('src="src/game.js?v=265"', 'src="src/game.js?v=270"')
  .replaceAll('src="src/', 'src="../src/').replace('src="../src/game.js','src="src/game.js').replace('src="../src/i18n.js','src="src/i18n.js')
  .replace('href="icons/', 'href="../icons/').replace('<title>Buzul Geçidi','<title>V3 · Buz Kıyısı · Harita testi | Buzul Geçidi');
write('index.html',html);
