/* 从 icon.svg 出图：NODE_PATH=$(npm root -g) node src/icons.js
   512 给手机桌面和安装用，228 给开场和连接页（76 点 × 3），192 给浏览器标签，start-* 是从桌面打开时的第一张图 */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const D = path.join(__dirname, 'icons'), svg = fs.readFileSync(path.join(__dirname, 'icon.svg'), 'utf8');
(async () => {
  fs.rmSync(D, { recursive:true, force:true }); fs.mkdirSync(D);
  const b = await chromium.launch({ executablePath:process.env.CHROME || '/usr/bin/google-chrome', args:['--no-sandbox'] });
  const shot = async (html, w, h, d, f) => { const p = await b.newPage({ viewport:{ width:w, height:h }, deviceScaleFactor:d }); await p.setContent('<style>body{margin:0;background:#0d1524}svg{display:block;width:100%;height:100%}</style>' + html); await p.screenshot({ path:path.join(D, f) }); await p.close(); };
  for (const s of [512, 228, 192]) await shot(`<div style="width:${s}px;height:${s}px">${svg}</div>`, s, s, 1, `icon-${s}.png`);
  /* 和网页自己的开场对齐：图标 76，圆角 22%，下面 22 是名字，24 高 */
  for (const [w, h, d] of [[440, 956, 3], [402, 874, 3], [430, 932, 3], [393, 852, 3], [390, 844, 3], [375, 812, 3]])
    await shot(`<div style="position:absolute;left:${w / 2 - 38}px;top:${h / 2 - 61}px;width:76px;height:76px;border-radius:22%;overflow:hidden">${svg}</div>`, w, h, d, `start-${w}x${h}.png`);
  await b.close();
})();
