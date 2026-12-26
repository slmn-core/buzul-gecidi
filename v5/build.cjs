// node v5/build.cjs — test sürümü, ana oyunun çıktısına yazmaz.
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
replace('    drawWater();', "    G.night = params.has('gece') ? 1 : 0;\n    drawWater();");
replace('localStorage.getItem(key)', "localStorage.getItem('v5:' + key)");
replace('localStorage.setItem(key, val)', "localStorage.setItem('v5:' + key, val)");
replace("if (m === 'lb') { G.mode = 'lb'; lbLoad(); A.play('click'); return; }", "if (m === 'lb') { location.assign('../?liderlik'); return; }");
section("  if (cloudOn() && (params.has('liderlik')", '  if (window.MAP) MAP.init(UI);', '');
replace('  requestAnimationFrame(function (ts) { last', '  startGame(3);\n  requestAnimationFrame(function (ts) { last');
replace('  startGame(3);\n  requestAnimationFrame', '  for (const key of Object.keys(TIPS)) tipSeen[key] = 1;\n  startGame(3);\n  requestAnimationFrame');
replace('  startGame(3);', `  startGame(3);
  if (params.has('girdap')) {
    const whirl = ents.find(e => e.type === 'whirl');
    if (whirl) { P.wy = G.checkpoint = whirl.wy - 300; G.banner.t = 10; }
  }`);
replace("'assets/vault-glacier.webp'", "'../assets/vault-glacier.webp'");
replace("'assets/kriyo-7.webp'", "'../assets/kriyo-7.webp'");
write('src/game.js',game.replace(/^.*\n/,'/* Üretim: node v5/build.cjs */\n'));
write('src/i18n.js',read('../src/i18n.js').replace("'bg_lang'","'v5:bg_lang'"));
const html=read('../index.html').split('\n').filter(s=>!s.includes('manifest.webmanifest')&&!s.includes('CLOUD.configure')&&!s.includes('src/cloud.js')).join('\n')
  .replace(/<script>\n\/\/ PWA:[\s\S]*?<\/script>/,'')
  .replace(/src\/game\.js\?v=\d+/,"src/game.js?v=281")
  .replaceAll('="assets/', '="../assets/')
  .replaceAll('src="src/', 'src="../src/').replace('src="../src/game.js','src="src/game.js').replace('src="../src/i18n.js','src="src/i18n.js')
  .replace('href="icons/', 'href="../icons/').replace('<title>Buzul Geçidi','<title>V5 · Buz Fiyordu · Harita testi | Buzul Geçidi');
write('index.html',html);
