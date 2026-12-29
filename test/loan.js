// 借款和还款：还款是支出的一个种类，能关联到借款；待还、筛选、余额都要对得上。全用编出来的数，按钮都是真的点。node test/loan.js
const M = require('./ghmock.js'), wait = ms => new Promise(r => setTimeout(r, ms)); let bad = 0; const ok = (n, c, x) => { console.log((c ? 'PASS ' : 'FAIL ') + n, c ? '' : JSON.stringify(x)); if (!c) bad++; };
const txt = `(e => { const x = v => v == null ? '' : typeof v === 'object' ? (Array.isArray(v) ? v.map(x).join('|') : v.props ? x(v.props.children) : '') : String(v); return x(e); })`;
const get = (p, ks) => p.evaluate(([t, ks]) => { const f = eval(t), V = window.__tnApp.renderVals(); return ks.map(k => f(k.split('.').reduce((o, q) => o == null ? o : o[q], V))); }, [txt, ks]), one = async (p, k) => (await get(p, [k]))[0];
const st = (p, f) => p.evaluate('(' + f + ')(window.__tnApp.state)'), set = (p, o) => p.evaluate(o => window.__tnApp.setState(o), o), last = p => st(p, 's => s.entries[s.entries.length - 1]');
const until = async (f, ms) => { for (let t = 0; t < (ms || 9000); t += 150) { if (await f()) return true; await wait(150); } return false; };
/* 余额：实际、按筛选、每一行差在哪；跨期实际：支出、实收、结余、哪些没计入 */
const bal = p => p.evaluate(t => { const f = eval(t), V = window.__tnApp.renderVals(); return [f(V.fBalLiquid), V.balFltOn ? f(V.fBalLiqF) : '', ...V.balFltRows.map(r => f(r.k) + f(r.v))].join(' '); }, txt);
const ax = p => p.evaluate(t => { const f = eval(t), V = window.__tnApp.renderVals(); return [f(V.fAxSpend), f(V.fAxIn), f(V.fAxLeft), ...V.axSpendPj.concat(V.axInPj).map(r => f(r.k) + f(r.v))].join(' '); }, txt);
const due = (p, id) => p.evaluate(id => { const A = window.__tnApp, q = A.state.pays.find(x => x.id === id); return A.dueO(q); }, id), rows = p => p.evaluate(() => window.__tnApp.renderVals().entries.map(e => e.day + ' ' + e.envFull));
const bars = p => p.evaluate(t => { const f = eval(t), V = window.__tnApp.renderVals(); return V.wf.bars.map(b => f(b.name) + f(b.lab)).join(' '); }, txt);
const P = (id, name, amount, cat) => ({ id, name, amount, cat:cat || 'spend' });
const seed = () => ({ firstRun:false, month:'2026-12', fxBig:0, fxEvery:true, lumps:[], projects:[], fixed:[], plans:[P('eat', '吃饭', 500), P('fun', '玩', 100)], hist:{}, flt:null, cvM:null, fxr:'', selCat:null, qEnv:null, axRel:6, openBal:{ liquid:5000, save:0, invest:0, asOf:'2026-09-01' },
  pays:[{ id:'s1', date:'2026-11-15', name:'工资', type:'sal', amount:3000 }, { id:'s2', date:'2026-12-15', name:'工资', type:'sal', amount:3000 }, { id:'L1', date:'2026-10-20', name:'阿青', type:'loan', amount:1200 }, { id:'L2', date:'2026-11-10', name:'', type:'loan', amount:500 }],
  entries:[{ id:'e1', date:'2026-11-05', env:'eat', amount:100, note:'' }, { id:'e2', date:'2026-12-03', env:'eat', amount:40, note:'午饭' }] });
(async () => {
  const now = '2026-12-29T10:00:00-06:00', A = await M.device('电脑', { key:'good', now, vp:{ width:1440, height:1000 } }), p = A.p; p.setDefaultTimeout(6000); await A.open(); await wait(900); await set(p, Object.assign({ tab:'income' }, seed(), { month:'2026-10' })); await wait(500);
  const q = p.locator('[data-qrow="1"]'), amt = q.locator('input[type=number]').first(), cat = q.locator('xpath=./div[2]'), away = async () => { await p.mouse.move(5, 5); await wait(200); }, openEnv = async () => { await q.locator('input.qdate').hover(); await cat.hover(); await wait(150); };
  const names = async () => (await cat.locator('button').allInnerTexts()).map(t => t.replace(/\n/g, ' ')).filter(t => t && !/[‹›]/.test(t)), pick = async n => { await openEnv(); await cat.locator('button', { hasText:n }).first().click(); await away(); };
  /* 5000 + 6000 + 1700 − 140 = 12560；扣掉待还 1700 = 10860 */
  ok('没还过钱：余额按筛选扣掉待还借款', await bal(p) === '$12,560 $10,860 待还借款−$1,700', await bal(p)); ok('实收不算借款', await ax(p) === '$140 $6,000 $5,860 借款$1,700', await ax(p));

  /* 从借款旁边的小圆环记一笔还款 */
  await p.locator('button[title="待还 $1,200"]').click(); await wait(200); await p.locator('button', { hasText:'记一笔还款' }).click(); await wait(400);
  ok('跳到记账页，回到这个月，都填好了', await st(p, 's => [s.tab, s.month, s.qAmt, s.qEnv].join()') === 'ledger,2026-12,1200,repay:L1' && await one(p, 'qDate') === '2026-12-29' && /还款 · 阿青/.test(await cat.innerText()) && await one(p, 'qAddHint') === '回车提交 · 待还 $1,200', await st(p, 's => [s.tab, s.month, s.qAmt, s.qEnv].join()'));
  await amt.fill('500'); await amt.press('Enter'); await wait(400); let e = await last(p); const R = e.id; ok('记成支出，关联到那笔借款', e.env === 'repay:L1' && e.amount === 500 && e.date === '2026-12-29', e); ok('记完退回平时的种类', await st(p, 's => s.qEnv') === null && /吃饭/.test(await cat.innerText()), await cat.innerText()); ok('还款不弹消费动画', !(await st(p, 's => s.fxBurst')));
  ok('待还减掉 500', await due(p, 'L1') === 700, await due(p, 'L1')); ok('实际余额少 500，按筛选的不变', await bal(p) === '$12,060 $10,860 待还借款−$1,200', await bal(p)); ok('支出不算还款，结余不变', await ax(p) === '$140 $6,000 $5,860 还款$500 借款$1,700', await ax(p));
  ok('本月支出照全部流水算', await one(p, 'fMonthOut') === '$540', await one(p, 'fMonthOut')); ok('额度用量里单独一行，不占信封', await p.evaluate(t => { const f = eval(t); return window.__tnApp.renderVals().envProgress.filter(r => r.name).map(r => f(r.name) + f(r.usedLabel)).join(); }, txt) === '吃饭$40 / $500,玩$0 / $100,还款$500,固定支出$0 / $0', await p.evaluate(t => { const f = eval(t); return window.__tnApp.renderVals().envProgress.map(r => f(r.name) + f(r.usedLabel)).join(); }, txt));
  ok('瀑布图里没有还款', !/还款/.test(await bars(p)), await bars(p)); const y0 = await one(p, 'fYrOut');

  /* 种类列表 */
  await openEnv(); let o = await names(); ok('种类列表：还款，加上没还清的借款', o.slice(-3).join() === '还款,还款 · 阿青 待还 $700,还款 · 借款 11/10 待还 $500', o);
  await cat.locator('input').fill('借款'); await wait(200); o = await names(); ok('搜「借款」找得到还款', o.length === 4 && o[1] === '还款', o); await cat.locator('input').fill('hk'); await wait(200); ok('搜拼音也行', (await names()).length === 4, await names()); await cat.locator('input').fill(''); await away();

  /* 没关联借款的还款：不算支出，但余额照样少 */
  await pick(/^还款$/); await amt.fill('60'); await amt.press('Enter'); await wait(400); e = await last(p); ok('只选「还款」就是不关联', e.env === 'repay', e); ok('没关联的：余额照样少，待还不变，也不算支出', await bal(p) === '$12,000 $10,800 待还借款−$1,200' && await ax(p) === '$140 $6,000 $5,860 还款$560 借款$1,700', [await bal(p), await ax(p)]);
  /* 改种类：改成还另一笔借款 */
  const rowCat = async (id, n) => { await p.locator(`[data-ent="${id}"] button.tn-envb`).click(); await wait(200); await p.locator(`[data-ent="${id}"] [data-env-pop] button`, { hasText:n }).last().click(); await wait(300); };
  await rowCat(e.id, '借款 11/10'); ok('改成关联另一笔', (await last(p)).env === 'repay:L2' && await due(p, 'L2') === 440 && await bal(p) === '$12,000 $10,860 待还借款−$1,140', [await last(p), await bal(p)]);
  await p.evaluate(() => window.__tnApp.setState({ selCat:'repay' })); await wait(200); ok('点「还款」列出全部还款，写着还的是谁', (await rows(p)).join() === '12/29 还款 · 借款 11/10,12/29 还款 · 阿青' && (await p.locator('[data-ent] button.tn-envb').allInnerTexts()).join() === '借款 11/10,阿青', [await rows(p), await p.locator('[data-ent] button.tn-envb').allInnerTexts()]); await set(p, { selCat:null });

  /* 筛选：两个各管各的 */
  await set(p, { tab:'dash' }); await wait(500); const flt = async n => { await p.locator('button', { hasText:/^筛选/ }).first().click(); await wait(200); await p.locator('button', { hasText:n }).last().click(); await wait(200); await p.evaluate(() => window.__tnApp.setState({ fltOpen:false })); await wait(100); };
  ok('没动过筛选：借款、还款都不计', await st(p, 's => s.flt') === null && /筛选 · 2/.test(await p.locator('button', { hasText:/^筛选/ }).first().innerText()), await p.locator('button', { hasText:/^筛选/ }).first().innerText());
  await flt(/^✓?还款$/); ok('计还款：支出加上 560，借款还是不计', await ax(p) === '$700 $6,000 $5,300 借款$1,700' && await bal(p) === '$12,000 $10,300 借款−$1,700', [await ax(p), await bal(p)]); ok('瀑布图里有还款', /还款−\$560/.test(await bars(p)), await bars(p)); ok('规划总览也加上', await one(p, 'fYrOut') !== y0, [y0, await one(p, 'fYrOut')]);
  await flt(/^✓?借款$/); ok('都计入：和实际的钱一样', await ax(p) === '$700 $7,700 $7,000' && await bal(p) === '$12,000 ', [await ax(p), await bal(p)]); await flt(/^✓?还款$/); ok('只不计还款', await ax(p) === '$140 $7,700 $7,560 还款$560' && await bal(p) === '$12,000 $12,560 还款+$560', [await ax(p), await bal(p)]);
  ok('选过的记在筛选里', JSON.stringify(await st(p, 's => s.flt')) === '{"out":{"repay":true},"inc":{"loan":false}}', await st(p, 's => s.flt')); await set(p, { flt:{ out:{ fix:true }, inc:{ loan:true } } }); await wait(200); ok('以前存过的筛选：还款跟着借款', await ax(p) === '$140 $6,000 $5,860 还款$560 借款$1,700', await ax(p)); await set(p, { flt:{ out:{}, inc:{ loan:false } } }); await wait(200); ok('以前选了计借款的，还款也计', await ax(p) === '$700 $7,700 $7,000', await ax(p)); await set(p, { flt:null });

  /* 多还的是利息：还清以后照样算支出 */
  await p.evaluate(() => window.__tnApp.setState(s => ({ entries:s.entries.concat({ id:'e8', date:'2026-12-30', env:'repay:L1', amount:750, note:'' }) }))); await wait(300);
  ok('多还 50：待还是 0，这 50 算支出', await due(p, 'L1') === 0 && await ax(p) === '$190 $6,000 $5,810 还款$1,260 借款$1,700' && await bal(p) === '$11,250 $10,810 待还借款−$440', [await due(p, 'L1'), await ax(p), await bal(p)]); ok('规划总览里只多出利息', await p.evaluate(t => { const f = eval(t); return window.__tnApp.renderVals().yrItems.filter(r => f(r.name) === '还款').map(r => f(r.fY || r.fAmt || r.v)).join(); }, txt) !== '', 0);
  await set(p, { tab:'ledger' }); await wait(300); await openEnv(); o = await names(); ok('还清的不再列出来', !o.some(x => /阿青/.test(x)) && o.some(x => /借款 11\/10/.test(x)), o); await away(); await p.locator('[data-ent="e8"] button.tn-envb').click(); await wait(200); ok('已经记过的那笔，还能看到它自己的', /还款 · 阿青\s*已结清/.test(await p.locator('[data-ent="e8"] [data-env-pop]').innerText()), await p.locator('[data-ent="e8"] [data-env-pop]').innerText()); await set(p, { envEdit:null });
  await set(p, { tab:'income' }); await p.evaluate(() => window.__tnApp.goMonth(-2)); await wait(400); await p.locator('button[title="已结清"]').click(); await wait(200); o = (await p.evaluate(t => { const f = eval(t), V = window.__tnApp.renderVals(); return V.offList.map(r => f(r.name) + f(r.v)).concat(f(V.offDue)); }, txt)).join(); ok('小圆环里列出每一笔还款', o === '还款 12/29$500,还款 12/30$750,已结清' && await p.locator('button', { hasText:'记一笔还款' }).count() === 0, o); await set(p, { offOpen:null }); await p.evaluate(() => window.__tnApp.goMonth(2));

  /* 借款删了、改成别的类型 */
  await p.evaluate(() => window.__tnApp.setState(s => ({ pays:s.pays.filter(x => x.id !== 'L1') }))); await wait(300); ok('借款删了：还款还在，当成没关联', (await rows(p)).filter(x => /还款/.test(x)).join() === '12/30 还款,12/29 还款 · 借款 11/10,12/29 还款' && await bal(p) === '$10,050 $9,610 待还借款−$440', [await rows(p), await bal(p)]);

  /* 项目抵扣和还款一起 */
  await set(p, Object.assign(seed(), { projects:[{ id:'trip', name:'出差', start:'2026-10-01', end:'2026-12-31', budget:0, reimb:true, subs:[], offs:[{ id:'o1', loanId:'L1', amt:900, date:'2026-12-01' }] }] })); await p.evaluate(() => window.__tnApp.setState(s => ({ entries:s.entries.concat({ id:'e5', date:'2026-11-20', env:'pj:trip', amount:850, note:'' }, { id:'e6', date:'2026-12-20', env:'repay:L1', amount:300, note:'' }) }))); await wait(300);
  ok('抵扣 900、再还 300：结清，结余只差抵扣和花费', await due(p, 'L1') === 0 && await ax(p) === '$990 $6,900 $5,910 还款$300 借款$800' && await bal(p) === '$11,410 $10,910 待还借款−$500', [await due(p, 'L1'), await ax(p), await bal(p)]);
  await p.evaluate(() => window.__tnApp.grabRange('trip')); await wait(200); ok('项目「归入区间内」不动还款', await st(p, `s => s.entries.filter(e => e.env.indexOf('repay') === 0).length + ',' + s.entries.filter(e => e.env === 'pj:trip').length`) === '1,3');

  /* 币种不同 */
  await set(p, seed()); await p.evaluate(() => window.__tnApp.setState(s => ({ entries:s.entries.concat({ id:'e7', date:'2026-12-20', env:'repay:L1', amount:3500, cur:'CNY', note:'' }) }))); await wait(300); ok('没填汇率：待还先不减', await due(p, 'L1') === 1200, await due(p, 'L1')); await set(p, { fxr:'7' }); await wait(200); ok('填了汇率：3500 人民币抵 500 美元', await due(p, 'L1') === 700, await due(p, 'L1'));
  await set(p, { cvM:'sum', cvC:'USD' }); await wait(300); ok('合并成美元看：按筛选的余额不变', await bal(p) === '$12,060 $10,860 待还借款−$1,200' && await ax(p) === '$140 $6,000 $5,860 还款$500 借款$1,700', [await bal(p), await ax(p)]); await set(p, { cvM:null });

  /* 存进账本、另一台设备 */
  await set(p, seed()); await p.evaluate(() => window.__tnApp.setState(s => ({ entries:s.entries.concat({ id:'e9', date:'2026-12-21', env:'repay:L1', amount:200, note:'' }) }))); await until(() => { const f = M.read('ledger/e-2026-12.json'); return f && f.it['e/e9']; }, 15000); const f = M.read('ledger/e-2026-12.json') || { it:{} }; ok('存进账本', (f.it['e/e9'] || {}).env === 'repay:L1', Object.keys(f.it));
  const B = await M.device('手机', { key:'good', now, mobile:true, vp:{ width:440, height:894 } }), m = B.p; m.setDefaultTimeout(6000); await B.open(); await until(() => st(m, "s => s.entries.some(e => e.id === 'e9')")); await set(m, { fx:false }); ok('手机上待还一样', await due(m, 'L1') === 1000, await due(m, 'L1'));

  /* 手机 */
  const sheet = m.locator('#m-sheet'), chips = async () => (await m.locator('.m-chips .m-chip').allInnerTexts()).map(t => t.trim()); ok('记一笔：常用分类里不放还款', !(await chips()).some(t => /还款/.test(t)), await chips());
  await m.locator('.m-chip.all').tap(); await wait(500); ok('「全部」里有还款和没还清的借款', (await sheet.locator('.m-chip', { hasText:'还款' }).allInnerTexts()).join() === '还款,还款 · 阿青 · 待还 $1,000,还款 · 借款 11/10 · 待还 $500', await sheet.locator('.m-chip', { hasText:'还款' }).allInnerTexts()); await sheet.locator('.m-chip', { hasText:'阿青' }).tap(); await wait(500); ok('选了以后写着还差多少', (await one(m, 'm.q.hint')).replace(/\s+/g, ' ') === '还款 · 阿青 · 待还 $1,000', await one(m, 'm.q.hint'));
  for (const k of ['3', '0', '0']) await m.locator('.m-key', { hasText:new RegExp('^\\s*' + k + '\\s*$') }).tap(); await m.locator('.m-go').tap(); await wait(400); e = await last(m); ok('手机记一笔还款', e.env === 'repay:L1' && e.amount === 300 && await due(m, 'L1') === 700, e); ok('记完退回平时的种类', !/还款/.test(await one(m, 'm.q.hint')), await one(m, 'm.q.hint')); await m.locator('.m-toast button').tap(); await wait(300); ok('撤销：钱和种类都放回来', await due(m, 'L1') === 1000 && await st(m, 's => s.qEnv') === 'repay:L1'); await set(m, { qEnv:null, mAmt:'' });
  await m.evaluate(() => { window.__tnApp.goMonth(-2); window.__tnApp.setState({ mTab:'income' }); }); await wait(500); await m.locator('.m-row', { hasText:'阿青' }).tap(); await wait(500); ok('点开借款：列着还款和待还', /还款和抵扣\s*还款 12\/21\s*\$200\s*待还\s*\$1,000/.test(await sheet.innerText()), await sheet.innerText()); await sheet.locator('button', { hasText:'记一笔还款' }).tap(); await wait(500); ok('点「记一笔还款」跳到记一笔，填好金额', await st(m, 's => [s.mTab, s.mAmt, s.qEnv].join()') === 'add,1000,repay:L1' && !(await st(m, 's => s.mSheet')), await st(m, 's => [s.mTab, s.mAmt, s.qEnv].join()'));
  await m.evaluate(() => { window.__tnApp.setState({ mTab:'dash', qEnv:null, mAmt:'' }); window.__tnApp.mOpenS({ k:'flt' }); }); await wait(500); ok('手机的筛选里两个都有，都开着', (await sheet.locator('[aria-checked="true"],.m-sw.on').count()) >= 2 && /还款/.test(await sheet.innerText()) && /借款/.test(await sheet.innerText()), await sheet.innerText());

  /* 英文里只有英文 */
  await set(p, { lang:'en', tab:'ledger' }); await wait(300); await openEnv(); o = (await names()).slice(-3); ok('英文', o.join() === 'Repayment,Repayment · 阿青 Due $1,000,Repayment · Loan 11/10 Due $500', o); await away(); ok('没有报错', !A.bad().length && !B.bad().length, [A.bad(), B.bad()]);
  console.log(bad ? bad + ' 项没过' : '全过'); await M.done(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log(e.stack); process.exit(1); });
