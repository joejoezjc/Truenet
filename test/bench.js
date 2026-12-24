// 网页版和 Claude 工作台那一份对得上：node test/bench.js <账本文件夹> <工作台.html>
const M = require('./ghmock.js'), fs = require('fs'), path = require('path'); const [led, file] = process.argv.slice(2).map(p => path.resolve(p)), wait = ms => new Promise(r => setTimeout(r, ms));
const look = p => p.evaluate(() => { const a = window.__tnApp, V = a.renderVals(), s = a.state, t = V.tmCards || [];
  return { 流动:V.fBalLiquid, 账户:V.fBalSave, 投资:V.fBalInvest, 合计:V.fBalTotal, 记账:s.entries.length, 到账:s.pays.length, 固定:s.fixed.length, 信封:s.plans.map(r => r.name + r.amount).join(), 项目:s.projects.length, 支出:V.fAxSpend, 实收:V.fAxIn, 图:t.map(c => c.note).join(' / ') }; });
(async () => {
  let bad = 0; const ok = (n, c, x) => { console.log((c ? 'PASS ' : 'FAIL ') + n, c ? '' : JSON.stringify(x)); if (!c) bad++; };
  for (const f of fs.readdirSync(led)) M.write('ledger/' + f, fs.readFileSync(path.join(led, f), 'utf8'), 'seed');
  const W = await M.device('网页版', { key:'good' }); await W.open(); await wait(2500); const a = await look(W.p);
  const html = fs.readFileSync(file, 'utf8'), errs = [];
  /* 下载下来、双击打开 */
  const c1 = await W.ctx.browser().newContext({ viewport:{ width:1440, height:1000 }, locale:'zh-CN', timezoneId:'America/Chicago' }), p1 = await c1.newPage(); p1.on('pageerror', e => errs.push(e.message)); p1.on('request', r => { if (!/^(file|data|blob):/.test(r.url())) errs.push('联网 ' + r.url()); });
  await p1.goto('file://' + file); await p1.waitForSelector('#dc-root #tn-root'); await wait(1200); const b = await look(p1); ok('下载的文件和网页版一样', JSON.stringify(a) === JSON.stringify(b), { a, b });
  ok('写着是哪天的副本', /副本 \d+\/\d+ \d\d:\d\d/.test(await p1.innerText('#tn-root')));
  await p1.evaluate(() => { const s = window.__tnApp.state; window.__tnApp.setState({ entries:s.entries.concat({ id:'zz', env:'other', amount:1, date:window.__tnApp.isoLocal(), name:'x' }) }); }); await wait(900); await p1.reload(); await wait(1500); ok('在文件里改的自己记得住', (await look(p1)).记账 === a.记账 + 1);
  /* 放在 Claude 里：外面套一层，没有存储和下载之外的能力 */
  const c2 = await W.ctx.browser().newContext({ viewport:{ width:1440, height:1000 }, locale:'zh-CN', timezoneId:'America/Chicago' }), p2 = await c2.newPage(); p2.on('pageerror', e => errs.push(e.message));
  await c2.addInitScript(() => { if (window.self !== window.top) window.claude = { hot:{ snapshot() {}, ready() {} }, use:async n => n === 'downloads' ? { save:async o => { window.__saved = o.filename + ' ' + o.data.length; } } : new Promise(() => {}) }; });
  await c2.route('**/*', r => r.request().url() === 'http://bench.test/' ? r.fulfill({ contentType:'text/html', body:'<body style="margin:0"><iframe sandbox="allow-scripts allow-same-origin" src="http://page.test/" style="border:0;width:100vw;height:100vh"></iframe>' }) : r.request().url() === 'http://page.test/' ? r.fulfill({ contentType:'text/html; charset=utf-8', body:html }) : (errs.push('联网 ' + r.request().url()), r.abort()));
  await p2.goto('http://bench.test/'); await wait(3000); const f = p2.frames().find(x => x.url() === 'http://page.test/'), d = await look(f); ok('工作台和网页版一样', JSON.stringify(a) === JSON.stringify(d), { a, d });
  await f.evaluate(() => document.documentElement.setAttribute('data-theme', 'light')); await wait(300); ok('外观不被带偏', await f.evaluate(() => document.documentElement.getAttribute('data-theme')) === 'dark');
  await f.evaluate(() => { window.__tnApp.renderVals().doExport(); }); await wait(300); await f.evaluate(() => window.__tnApp.ioSave()); ok('能下载导出文件', /truenet-data\.json \d{4,}/.test(await f.evaluate(() => window.__saved || '')));
  if (process.env.SHOT) { await f.evaluate(() => window.__tnApp.setState({ io:null })); await wait(300); await p2.screenshot({ path:process.env.SHOT }); }
  ok('没有报错', !errs.length, errs.slice(0, 5)); await M.done(); console.log(bad ? bad + ' 项没过' : '全部通过'); process.exit(bad ? 1 : 0);
})().catch(async e => { console.log('CRASH', e.stack.slice(0, 900)); await M.done(); process.exit(1); });
