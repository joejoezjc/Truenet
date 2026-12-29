// 固定支出和信封往后同步、规划总览的数、手机上的光标、折叠、月份箭头。全用编出来的数。node test/plan.js
const M = require('./ghmock.js'), wait = ms => new Promise(r => setTimeout(r, ms)); let bad = 0; const ok = (n, c, x) => { console.log((c ? 'PASS ' : 'FAIL ') + n, c ? '' : JSON.stringify(x)); if (!c) bad++; };
const st = (p, f) => p.evaluate('(' + f + ')(window.__tnApp.state)'), set = (p, o) => p.evaluate(o => window.__tnApp.setState(o), o);
/* 每个月的固定支出：名字=金额 */
const fx = p => st(p, `s => { const H = Object.assign({}, s.hist, { [s.month]:{ fixed:s.fixed } }), o = {}; Object.keys(H).sort().forEach(m => { o[m.slice(2)] = H[m].fixed.map(r => (r.name || '?') + '=' + (r.basis === 'total' ? 'T' + r.total + '/' + r.term : r.amount)).join(); }); return JSON.stringify(o); }`).then(JSON.parse);
const F = (id, name, amount) => ({ id, name, amount }), E = [{ id:'eat', name:'吃饭', cat:'spend', amount:500 }], P = f => ({ fixed:f, plans:E, lumps:[] });
const seed = () => ({ firstRun:false, month:'2026-12', plans:E, lumps:[], entries:[{ id:'e1', date:'2026-12-02', env:'eat', amount:20, note:'午饭' }, { id:'e2', date:'2026-12-03', env:'eat', amount:30, note:'晚饭' }],
  fixed:[F('r', '房租', 1000), F('g', '健身', '30')], hist:{ '2026-11':P([F('r', '房租', 1000), F('g', '健身', '30')]), '2027-01':P([F('r', '房租', 1000), F('g', '健身', '30')]), '2027-02':P([F('r', '房租', 1500), F('g', '健身', 30)]) } });
(async () => {
  /* ---- 手机 ---- */
  const B = await M.device('手机', { vp:{ width:440, height:894 }, mobile:true, key:'good', now:'2026-12-24T10:00:00-06:00' }), m = B.p; await B.open(); await wait(900); await set(m, seed()); await wait(300);
  const tab = async i => { await m.locator('.m-tab').nth(i).click(); await wait(350); }, sheet = m.locator('#m-sheet'), field = i => sheet.locator('input').nth(i), done = async () => { await sheet.locator('.ok').click(); await wait(400); };
  await tab(3); await m.locator('.m-new').first().click(); await wait(400); await field(0).pressSequentially('网费'); await field(1).tap(); await wait(350); await m.keyboard.type('45.5'); await wait(200); await done();
  let v = await fx(m); ok('加一笔，后面的月份都有，前面的不动', v['26-12'].endsWith('网费=45.5') && v['27-01'].endsWith('网费=45.5') && v['27-02'].endsWith('网费=45.5') && !/网费/.test(v['26-11']), v);
  await m.locator('.m-new').first().click(); await wait(400); await done(); ok('没填就关掉，后面也不留空行', !/\?/.test(JSON.stringify(await fx(m))), await fx(m));

  /* 箭头：把月份输入框撑宽，像 iPhone 上那样 */
  await m.addStyleTag({ content:'html[data-mob] .m-mon .m-pick input{min-width:170px!important;max-width:none!important}' }); const arrow = m.locator('.m-mon button').last(), bx = await arrow.boundingBox();
  const hit = await m.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e.tagName + (e.type || ''); }, [bx.x + bx.width / 2, bx.y + bx.height / 2]); ok('右箭头没被月份框盖住', /^BUTTON/.test(hit), hit);
  await m.touchscreen.tap(bx.x + bx.width / 2, bx.y + bx.height / 2); await wait(400); ok('点右箭头到下个月', await st(m, 's => s.month') === '2027-01'); ok('下个月看得到新加的', await m.locator('#anchor-fixed .m-row', { hasText:'网费' }).count() === 1);
  await arrow.tap(); await arrow.tap(); await wait(300); ok('没去过的月份也有', await st(m, 's => s.month') === '2027-03' && /网费=45.5/.test((await fx(m))['27-03'])); for (let i = 0; i < 3; i++) await m.locator('.m-mon button').first().tap(); await wait(300); ok('左箭头照旧', await st(m, 's => s.month') === '2026-12');
  const lab = await m.locator('.m-mon .m-pick').boundingBox(); ok('点月份还是选年月', await m.evaluate(([x, y]) => document.elementFromPoint(x, y).type, [lab.x + lab.width / 2, lab.y + lab.height / 2]) === 'month');

  /* 光标：点最左边、点「每月」两个字，接着打都在最后面 */
  const open = async n => { await m.locator('#anchor-fixed .m-row', { hasText:n }).tap(); await wait(400); };
  await open('网费'); let b = await field(1).boundingBox(); await m.touchscreen.tap(b.x + 4, b.y + b.height / 2); await wait(350); await m.keyboard.type('5'); await wait(150); ok('点数字左边的空白，光标在最右', await field(1).inputValue() === '45.55', await field(1).inputValue());
  await m.evaluate(() => document.activeElement.blur()); b = await sheet.locator('.m-f .l').nth(1).boundingBox(); await m.touchscreen.tap(b.x + 5, b.y + b.height / 2); await wait(350); await m.keyboard.press('Backspace'); await wait(150); ok('点前面的字，光标也在最右', await field(1).inputValue() === '45.5', await field(1).inputValue());
  v = await fx(m); ok('改金额，后面跟着变', v['27-01'].endsWith('网费=45.5') && v['27-03'].endsWith('网费=45.5'), v); await done();
  await open('房租'); await field(1).dblclick(); await wait(350); await m.keyboard.type('1200'); await wait(100); await done(); v = await fx(m); ok('双击能选中整个数；单独改过的月份留着自己的', /房租=1200/.test(v['27-01']) && /房租=1500/.test(v['27-02']) && /房租=1000/.test(v['26-11']), v);
  await open('房租'); await field(1).tap(); await wait(350); for (let i = 0; i < 4; i++) await m.keyboard.press('Backspace'); await m.keyboard.type('15000'); await wait(200); await done(); v = await fx(m); ok('打到一半碰巧一样，也不会带错', /房租=15000/.test(v['27-01']) && /房租=1500(,|$)/.test(v['27-02']), v);
  await open('健身'); await sheet.locator('button', { hasText:/^总额/ }).tap(); await wait(200); await field(2).fill('6'); await wait(200); v = await fx(m); await done(); ok('改成按总额分期，也往后带', /健身=T360\/6/.test(v['26-12']) && /健身=T360\/6/.test(v['27-01']) && /健身=30/.test(v['26-11']), v);
  await open('健身'); const del = sheet.locator('.m-act button').first(); await del.tap(); await wait(150); await del.tap(); await wait(400); v = await fx(m); ok('删掉，后面一起删，前面留着', !/健身/.test(v['26-12'] + v['27-01'] + v['27-02'] + v['27-03']) && /健身/.test(v['26-11']), v);

  /* 信封：和固定支出一样往后带 */
  const env = q => st(q, `s => { const H = Object.assign({}, s.hist, { [s.month]:{ plans:s.plans } }), o = {}; Object.keys(H).sort().forEach(m => { o[m.slice(2)] = H[m].plans.map(r => (r.name || '?') + '=' + r.amount + (r.cat === 'spend' ? '' : ':' + r.cat) + (r.once ? '*' : '') + (r.overAck != null ? '!' : '')).join(' '); }); return o; }`);
  const G = fun => ({ fixed:[], lumps:[], plans:[{ id:'eat', name:'吃饭', cat:'spend', amount:500 }, { id:'fun', name:'玩', cat:'spend', amount:fun }] }), seed2 = () => Object.assign({ firstRun:false, month:'2026-12', entries:[{ id:'e1', date:'2026-12-02', env:'eat', amount:20 }], hist:{ '2026-11':G(200), '2027-01':G(200), '2027-02':G('350') } }, G(200));
  await set(m, seed2()); await wait(300); await m.locator('.m-new').nth(1).tap(); await wait(400); await field(0).fill('投资'); await field(1).tap(); await m.keyboard.type('2000'); await sheet.locator('button', { hasText:/^投资$/ }).tap(); await sheet.locator('button[role=switch]').first().tap(); await wait(200); await done();
  let g = await env(m); ok('加信封，后面的月份都有，类别和单笔也带着', ['26-12', '27-01', '27-02'].every(k => g[k].endsWith('投资=2000:invest*')) && !/投资/.test(g['26-11']), g);
  await m.locator('.m-new').nth(1).tap(); await wait(400); await done(); ok('空信封关掉，后面不留空行', !/\?/.test(JSON.stringify(await env(m))), await env(m));
  const openE = async n => { await m.locator('.m-row', { hasText:n }).first().tap(); await wait(400); }; await openE('玩'); await field(1).tap(); await wait(350); for (let i = 0; i < 3; i++) await m.keyboard.press('Backspace'); await m.keyboard.type('350'); await wait(100); await m.keyboard.type('0'); await wait(200); await done();
  g = await env(m); ok('改额度，后面跟着变；单独改过的月份留着自己的', /玩=3500 /.test(g['27-01']) && /玩=350 /.test(g['27-02']) && /玩=200/.test(g['26-11']), g);
  await openE('吃饭'); let dl = sheet.locator('.m-act button').first(); await dl.tap(); await wait(150); await dl.tap(); await wait(400); g = await env(m); ok('删信封，后面一起删，前面留着', !/吃饭/.test(g['26-12'] + g['27-01'] + g['27-02']) && /吃饭/.test(g['26-11']), g);
  await st(m, `s => { const a = window.__tnApp; a.setOnce(s.plans.find(r => r.name === '投资'), false); }`); await wait(200); g = await env(m); ok('改回多笔，每个月都改', !/\*/.test(JSON.stringify(g)), g);

  /* 折叠：默认收起，记住上次 */
  await set(m, seed()); await wait(300); await tab(4); const fold = m.locator('.m-fold'), n = () => Promise.all([m.locator('.m-ub').count(), m.locator('.m-day').count()]); ok('默认两块都收起', await fold.count() === 2 && (await n()).join() === '0,0', await n());
  await fold.nth(0).tap(); await wait(250); await fold.nth(1).tap(); await wait(250); ok('点开就有', (await n()).every(x => x > 0), await n()); await wait(700);
  await m.reload(); await m.waitForSelector('#tn-root'); await wait(1200); await tab(4); ok('重新打开还是开着的', (await n()).every(x => x > 0), await n()); await m.locator('.m-fold').nth(0).tap(); await wait(800); await m.reload(); await m.waitForSelector('#tn-root'); await wait(1200); await tab(4);
  ok('收起一块，也记得', (await n())[0] === 0 && (await n())[1] > 0, await n()); await m.locator('.m-fold').nth(1).tap(); await wait(200); await m.locator('.m-seg button', { hasText:'日历' }).tap(); await wait(250); await m.locator('.m-cal button', { hasText:/^3/ }).first().tap(); await wait(250); ok('日历里点一天，直接列出来', (await n())[1] === 1, await n());

  /* ---- 电脑：同样往后同步，没有折叠 ---- */
  await wait(2500); const A = await M.device('电脑', { key:'good', now:'2026-12-24T10:05:00-06:00', vp:{ width:1440, height:1100 } }), p = A.p; await A.open(); await wait(1500); await set(p, Object.assign({ tab:'plan' }, seed())); await wait(500);
  await p.click('button:has-text("添加固定支出")'); await wait(200); await p.keyboard.press('Escape'); const nm = p.locator('#dc-root input[type=text], #dc-root input:not([type])');
  await st(p, `s => { const r = s.fixed[s.fixed.length - 1]; window.__tnApp.upd('fixed', r.id, 'name', '话费'); window.__tnApp.upd('fixed', r.id, 'amount', '15'); }`); await wait(300); v = await fx(p); ok('电脑加一笔也一样', /话费=15/.test(v['27-01']) && /话费=15/.test(v['27-02']) && !/话费/.test(v['26-11']), v);
  /* 电脑上的信封，和规划总览：表格、卡片、去向、小字是同一套数 */
  await set(p, Object.assign({ tab:'plan', stateId:'TX', statusId:'cit', pretax:{ mode:'pct', t401:0, matchRate:0, matchCap:0, vest:100 }, incomes:[{ id:'w', name:'工资', amount:60000, payout:'monthly' }, { id:'b', name:'奖金', amount:10000, payout:'lump', when:'2027-03' }] }, seed2())); await wait(400);
  await p.click('button:has-text("添加信封")'); await wait(200); await st(p, `s => { const a = window.__tnApp, r = s.plans[s.plans.length - 1]; a.upd('plans', r.id, 'name', '投资'); a.upd('plans', r.id, 'amount', '1000'); a.upd('plans', r.id, 'cat', 'invest'); }`); await wait(300); g = await env(p); ok('电脑加信封也往后带', ['26-12', '27-01', '27-02'].every(k => /投资=1000:invest/.test(g[k])), g);
  await st(p, `s => { window.__tnApp.setState({ plans:s.plans.map(r => r.id === 'eat' ? Object.assign({}, r, { overAck:20, ackMon:'2026-12' }) : r) }); }`); await wait(100); await st(p, `s => window.__tnApp.upd('plans', 'eat', 'amount', 600)`); await wait(200); g = await env(p); ok('「确认」只在当月，不带过去', /吃饭=600!/.test(g['26-12']) && /吃饭=600 /.test(g['27-01']), g);
  /* 到手：工资 60,000，12 月按 2026 年的税表 − 5,020 − 4,590 = 50,390 一年，1 月起按 2027 年的 − 4,952 − 4,590 = 50,458 一年；奖金 2027 年 3 月到账，10,000 − 联邦 1,337.5 − 765 = 7,897.5。信封：前两个月 1,800，后十个月 1,950 */
  const NY = (50390 + 50458 * 11) / 12, NB = 7897.5;
  const ov = await p.evaluate(() => { const V = window.__tnApp.renderVals(), z = v => +String(v).replace('−', '-').replace(/[$,]/g, ''); return { net:z(V.fNetYAll), rows:V.planBlocks.map(b => [b.name, z(b.fM), z(b.fY)]), left:V.yrItems.filter(i => i.cat === '结余').map(i => [i.name, z(i.fY), i.note]), out:z(V.fYrOut), saved:z(V.fYrSaved), wealth:V.wealthRows.map(w => [w.name, z(w.fY)]), rate:V.planRateNote, note:V.planNote }; });
  const row = n => ov.rows.find(r => r[0] === n), near = (a, b) => Math.abs(a - b) < .02, lump = row('单笔池未规划'), flex = row('自由支配'); console.log('    ', JSON.stringify(ov.rows));
  ok('单笔池单独一行，不混进自由支配', lump && near(lump[2], NB) && near(ov.net, NY + NB), ov.rows); ok('自由支配就是每个月剩下的加起来', near(flex[2], NY - 1800 * 2 - 1950 * 10) && near(flex[1], 50390 / 12 - 1800), flex); ok('投资十二个月都算', near(row('投资')[2], 12000), row('投资'));
  ok('去向里的两行和表格一样', ov.left.length === 2 && near(ov.left.find(r => r[0] === '未分配结余')[1], flex[2]) && near(ov.left.find(r => r[0] === '单笔池未规划')[1], lump[2]) && ov.left.find(r => r[0] === '单笔池未规划')[2] === '2027/03', ov.left); ok('净增财富的构成加起来对', near(ov.wealth.reduce((a, w) => a + w[1], 0), ov.saved), [ov.wealth, ov.saved]);
  ok('小字和表格同一套数', ov.rate.indexOf('储蓄投资 $12,000 /') === 0 && ov.note.indexOf('固定+消费合计 $' + ov.out.toLocaleString('en-US')) === 0, [ov.rate, ov.note, ov.out]);
  await set(p, { tab:'ledger' }); await wait(400); ok('电脑没有折叠', await p.locator('.m-fold').count() === 0);
  for (const d of [A, B]) ok('没有报错 ' + d.name, !d.bad().length, d.bad()); console.log(bad ? bad + ' 项没过' : '全部通过'); await M.done(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log(e); process.exit(1); });
