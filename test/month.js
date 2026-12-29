// 记账算在别的月份：日期照实记，信封和每月的数看「算在」，余额、日历、热力图看花钱那天。全用编出来的数，按钮都是真的点。node test/month.js
const M = require('./ghmock.js'), wait = ms => new Promise(r => setTimeout(r, ms)); let bad = 0; const ok = (n, c, x) => { console.log((c ? 'PASS ' : 'FAIL ') + n, c ? '' : JSON.stringify(x)); if (!c) bad++; };
const txt = `(e => { const x = v => v == null ? '' : typeof v === 'object' ? (Array.isArray(v) ? v.map(x).join('|') : v.props ? x(v.props.children) : '') : String(v); return x(e); })`;
const get = (p, ks) => p.evaluate(([t, ks]) => { const f = eval(t), V = window.__tnApp.renderVals(); return ks.map(k => f(k.split('.').reduce((o, q) => o == null ? o : o[q], V))); }, [txt, ks]), one = async (p, k) => (await get(p, [k]))[0];
const st = (p, f) => p.evaluate('(' + f + ')(window.__tnApp.state)'), set = (p, o) => p.evaluate(o => window.__tnApp.setState(o), o), ent = (p, i) => st(p, `s => s.entries.find(e => e.id === '${i}')`), last = p => st(p, 's => s.entries[s.entries.length - 1]');
const until = async (f, ms) => { for (let t = 0; t < (ms || 9000); t += 150) { if (await f()) return true; await wait(150); } return false; };
/* 信封已用：名字 → 「已用 / 额度」；明细：日期 种类 算在 淡不淡 */
const used = (p, n) => p.evaluate(([t, n]) => { const f = eval(t), r = window.__tnApp.renderVals().envProgress.find(r => r.name === n); return r ? f(r.usedLabel) : null; }, [txt, n]);
const rows = p => p.evaluate(() => window.__tnApp.renderVals().entries.map(e => [e.day, e.envLabel, e.bm, e.cls ? '淡' : ''].filter(Boolean).join(' ')));
const day = (p, d) => p.evaluate(d => { const c = window.__tnApp.renderVals().cal.cells.find(c => c.day === String(d)); return c ? c.fAmt : null; }, d);
const F = (id, name, amount, from) => ({ id, name, amount, from }), P = (id, name, amount, cat) => ({ id, name, amount, cat:cat || 'spend' });
const FX = [F('rent', '房租', 900, '2026-10'), F('gym', '健身', 40, '2026-10')], PL = [P('eat', '吃饭', 500), P('idx', '指数', 100, 'invest')];
/* 一月多一项固定支出「停车」、一个信封「年货」，十二月没有 */
const seed = () => ({ firstRun:false, month:'2026-12', fxBig:0, lumps:[], projects:[{ id:'trip', name:'出差', start:'2026-12-01', end:'2026-12-31', budget:800, subs:[] }], fixed:FX, plans:PL, hist:{ '2027-01':{ fixed:FX.concat(F('park', '停车', 60, '2027-01')), plans:PL.concat(P('gift', '年货', 300)), lumps:[] } },
  openBal:{ liquid:5000, save:0, invest:0, asOf:'2026-11-01' }, pays:[{ id:'p1', date:'2026-11-15', name:'工资', type:'sal', amount:3000 }, { id:'p2', date:'2026-12-15', name:'工资', type:'sal', amount:3000 }],
  entries:[{ id:'e1', date:'2026-11-01', env:'fix:rent', amount:900, note:'' }, { id:'e2', date:'2026-11-05', env:'eat', amount:100, note:'聚餐' }, { id:'e3', date:'2026-12-01', env:'fix:rent', amount:900, note:'' }, { id:'e4', date:'2026-12-03', env:'eat', amount:40, note:'午饭' }] });
const TOP = ['fMonthOut', 'fMonthNet', 'fBalLiquid'];
(async () => {
  const now = '2026-12-29T10:00:00-06:00', A = await M.device('电脑', { key:'good', now, vp:{ width:1440, height:1100 } }), p = A.p; p.setDefaultTimeout(6000); await A.open(); await wait(900); await set(p, Object.assign({ tab:'ledger' }, seed())); await wait(500);
  const q = p.locator('[data-qrow="1"]'), amt = q.locator('input[type=number]').first(), sel = q.locator('.tn-bm select'), pickEnv = async n => { await q.locator('input.qdate').hover(); await q.locator('xpath=./div[2]').hover(); await wait(150); const t = await q.locator('xpath=./div[2]//button').allInnerTexts(); if (n) await q.locator('xpath=./div[2]//button', { hasText:n }).first().click(); await p.mouse.move(5, 5); await wait(200); return t.filter(Boolean); };
  ok('没用过这个功能时，数和原来一样', (await get(p, TOP)).join() === '$940,$2,060,$9,060', await get(p, TOP)); const y0 = await one(p, 'fYrOut');
  ok('默认算在日期那个月', await one(p, 'qBmL') === '12 月' && await sel.inputValue() === '2026-12'); ok('能选前一个月到后三个月', (await sel.locator('option').allInnerTexts()).join() === '11 月,12 月,1 月,2 月,3 月', await sel.locator('option').allInnerTexts());
  let o = await pickEnv(); ok('十二月能选的种类里没有一月才有的', o.includes('房租') && !o.includes('停车') && !o.includes('年货'), o);

  /* 月底交下个月的房租 */
  await sel.selectOption('2027-01'); await wait(200); o = await pickEnv('房租'); ok('选了一月，能选一月才有的信封和固定支出', o.includes('停车') && o.includes('年货') && o.includes('房租'), o);
  await amt.fill('900'); await amt.press('Enter'); await wait(500); let e = await last(p); const R = e.id; ok('日期照实记，另外记下算在一月', e.date === '2026-12-29' && e.bm === '2027-01' && e.env === 'fix:rent' && e.amount === 900, e);
  ok('记完还在十二月，下一笔恢复成算在十二月', await st(p, 's => s.month') === '2026-12' && await one(p, 'qBmL') === '12 月' && await st(p, 's => s.qBm') === null);
  let v = await get(p, TOP); ok('十二月的支出和结余不变，余额少了 900', v.join() === '$940,$2,060,$8,160', v); ok('十二月的房租不超', await used(p, '房租') === '$900 / $900', await used(p, '房租')); ok('十二月记了几笔，不含它', /已记 2 笔/.test(await one(p, 'ledgerSummary')), await one(p, 'ledgerSummary'));
  ok('明细里列着，淡一些，写着算在一月', (await rows(p)).join(';') === '12/29 房租 算在 1 月 淡;12/03 吃饭;12/01 房租', await rows(p)); ok('页面上也是', await p.locator('[data-ent].tn-dim').count() === 1 && await p.locator('[data-ent].tn-dim button', { hasText:'算在 1 月' }).isVisible());
  ok('日历那天有它', await day(p, 29) === '$900', await day(p, 29)); await set(p, { heatSel:'2026-12-29' }); await wait(200); ok('热力图那天有它', /\$900/.test(await one(p, 'heatDetail')), await one(p, 'heatDetail'));
  ok('一年的规划总览不会算两次房租', await one(p, 'fYrOut') === y0, [y0, await one(p, 'fYrOut')]);
  await set(p, { selCat:'fix:rent' }); await wait(200); ok('点房租看十二月，只有十二月的', (await rows(p)).join(';') === '12/01 房租', await rows(p)); await set(p, { selCat:null });

  /* 翻到一月 */
  await p.evaluate(() => window.__tnApp.goMonth(1)); await wait(400); ok('一月的房租已经记上', await used(p, '房租') === '$900 / $900' && (await get(p, TOP))[0] === '$900', [await used(p, '房租'), await get(p, TOP)]); ok('一月的明细里有它，不淡', (await rows(p)).join(';') === '12/29 房租 算在 1 月', await rows(p)); ok('一月的日历里没有', await day(p, 29) === '' && await day(p, 1) === '', [await day(p, 29), await day(p, 1)]); ok('余额不因为翻月份变', (await get(p, TOP))[2] === '$8,160');
  await p.evaluate(() => window.__tnApp.goMonth(-1)); await wait(300);

  /* 跨期实际、挑一段时间、搜全部月份 */
  const ax = async (a, b) => { await set(p, { axRel:0, axFrom:a, axTo:b }); await wait(200); return one(p, 'fAxSpend'); };
  ok('跨期：十二月、一月、两个月一起', await ax('2026-12-01', '2026-12-31') === '$940' && await ax('2027-01-01', '2027-01-31') === '$900' && await ax('2026-12-01', '2027-01-31') === '$1,840', [await ax('2026-12-01', '2026-12-31'), await ax('2027-01-01', '2027-01-31')]);
  await set(p, { axView:'mon', axRel:0, axFrom:'2026-12-01', axTo:'2027-01-31' }); await wait(200); const bars = await p.evaluate(t => { const f = eval(t); return window.__tnApp.renderVals().axMonBars.map(b => f(b.label) + '=' + f(b.fSp)); }, txt); ok('逐月对比各算各的', bars.join() === '26/12=$940,27/01=$900', bars); await set(p, { axRel:6, axView:'cat' });
  await set(p, { selCat:'fix:rent', selRange:{ k:'fix:rent', from:'2026-11', to:'2027-01' } }); await wait(250); v = await p.evaluate(t => { const f = eval(t); return window.__tnApp.renderVals().rngMonthRows.map(r => f(r.label) + '=' + f(r.sum)); }, txt); ok('按月汇总：三个月各一笔房租', v.join() === '2026 / 11=$900,2026 / 12=$900,2027 / 01=$900', v);
  await set(p, { selCat:null, selRange:null, srOpen:true, sq:'房租', sqAll:true, flowView:'list' }); await wait(250); v = await p.evaluate(t => { const f = eval(t); return window.__tnApp.renderVals().entries.filter(e => e.showHead).map(e => f(e.headLabel) + ' ' + f(e.headSum)); }, txt); ok('搜全部月份，按算在的月份分组', v.join(';') === '2027 / 01 1 笔 · $900;2026 / 12 1 笔 · $900;2026 / 11 1 笔 · $900', v);
  await set(p, { sq:'2027/01' }); await wait(200); ok('搜月份也找得到', (await rows(p)).length === 1); await set(p, { srOpen:false, sq:'', sqAll:false }); await wait(200);

  /* 已经记过的，在日期小窗里改 */
  const pop = async () => { await p.locator(`[data-ent="${R}"] label button`).click(); await wait(250); return p.locator('select', { has:p.locator('option[value="2027-01"]') }).first(); };
  await (await pop()).selectOption('2026-12'); await wait(300); e = await ent(p, R); ok('改回十二月：不留多余的记号，小窗关掉', !('bm' in e) && !(await st(p, 's => s.dpOpen')), e); ok('十二月的房租变成两笔', (await get(p, TOP))[0] === '$1,840' && /1,800/.test(await used(p, '房租')), [await get(p, TOP), await used(p, '房租')]);
  await (await pop()).selectOption('2027-01'); await wait(300); ok('再改到一月', (await ent(p, R)).bm === '2027-01' && (await get(p, TOP))[0] === '$940');
  await p.locator('[data-ent].tn-dim button', { hasText:'算在 1 月' }).click(); await wait(250); await p.locator('button', { hasText:/^30$/ }).click(); await wait(300); e = await ent(p, R); ok('点「算在 1 月」也能打开；换一天，还算在一月', e.date === '2026-12-30' && e.bm === '2027-01', e);
  await pop(); await p.evaluate(() => window.__tnApp.renderVals().dpNext()); await wait(200); await p.locator('button', { hasText:/^2$/ }).click(); await wait(300); e = await ent(p, R); ok('日期改到一月，就不用再记算在哪个月', e.date === '2027-01-02' && !('bm' in e), e);
  await p.evaluate(([i]) => window.__tnApp.setDate(i, '2026-12-29'), [R]); await p.evaluate(([i]) => window.__tnApp.setBm(i, '2027-01'), [R]); await wait(200);

  /* 算在上个月；项目；人民币 */
  await set(p, seed()); await p.evaluate(() => window.__tnApp.setBm('e4', '2026-11')); await wait(300); ok('也能算在上个月', (await get(p, TOP)).join() === '$900,$2,100,$9,060' && (await rows(p))[0] === '12/03 吃饭 算在 11 月 淡', [await get(p, TOP), await rows(p)]); await p.evaluate(() => window.__tnApp.goMonth(-1)); await wait(300); ok('上个月的吃饭加上它', await used(p, '吃饭') === '$140 / $500', await used(p, '吃饭')); await p.evaluate(() => window.__tnApp.goMonth(1));
  const trip = { id:'t1', date:'2026-12-20', env:'pj:trip', amount:200, note:'车票' }, fl = { flt:{ out:{ pj:'all' }, inc:{} } }; await set(p, Object.assign(seed(), fl, { entries:seed().entries.concat(trip) })); await wait(300); const bal = () => p.evaluate(t => { const f = eval(t), V = window.__tnApp.renderVals(); return Object.keys(V).filter(k => /^f?bal/i.test(k) && /^[^{]*\$/.test(f(V[k]))).map(k => k + f(V[k])).join(';'); }, txt), b0 = await bal();
  await p.evaluate(() => window.__tnApp.setBm('t1', '2027-01')); await wait(300); ok('项目的花费算在下个月，筛选后的余额不变', await bal() === b0 && /\$/.test(b0), [b0, await bal()]); ok('项目累计照旧', /\$200/.test(await used(p, '出差')), await used(p, '出差')); await set(p, { flt:{ out:{}, inc:{} } });
  await set(p, Object.assign(seed(), { entries:seed().entries.concat({ id:'c1', date:'2026-12-28', env:'eat', amount:70, note:'', cur:'CNY' }) })); await wait(300); ok('人民币的一笔', await one(p, 'fMonthOut') === '$940|¥70', await one(p, 'fMonthOut')); await p.evaluate(() => window.__tnApp.setBm('c1', '2027-01')); await wait(300); ok('人民币的也能算在下个月', await one(p, 'fMonthOut') === '$940' && await st(p, 's => JSON.stringify(s.entries[4])') === '{"id":"c1","date":"2026-12-28","env":"eat","amount":70,"note":"","cur":"CNY","bm":"2027-01"}', [await one(p, 'fMonthOut'), await st(p, 's => s.entries[4]')]);

  /* 提前付掉、一月又没规划的，一年的总览里不能漏 */
  await set(p, seed()); await wait(300); const n = s => +s.replace(/[$,]/g, ''), y1 = n(await one(p, 'fYrOut')); await set(p, { entries:seed().entries.concat({ id:'o1', date:'2026-12-29', env:'other', amount:70, note:'', bm:'2027-01' }) }); await wait(300); ok('提前付掉的，一年的总览里算一次', n(await one(p, 'fYrOut')) === y1 + 70, [y1, await one(p, 'fYrOut')]);
  /* 动画：十二月的吃饭只剩一点，记一笔算在一月的不该弹超额 */
  await set(p, Object.assign(seed(), { fxBurst:null, qEnv:'eat', qBm:'2027-01' })); await wait(200); await amt.fill('480'); await amt.press('Enter'); await wait(400); ok('算在下个月的不按这个月的额度弹超额', !(await st(p, 's => s.fxBurst')) && (await last(p)).bm === '2027-01', [await st(p, 's => s.fxBurst'), await last(p)]);
  await amt.fill('480'); await amt.press('Enter'); await wait(400); ok('算在这个月的照样弹', !!(await st(p, 's => s.fxBurst')) && !('bm' in await last(p))); await set(p, { fxBurst:null });
  /* 英文 */
  await set(p, Object.assign(seed(), { lang:'en' })); await p.evaluate(() => window.__tnApp.setBm('e3', '2027-01')); await wait(300); ok('英文', (await rows(p)).some(r => /Counts in Jan/.test(r)) && await one(p, 'qBmL') === 'Dec' && (await sel.locator('option').allInnerTexts()).join() === 'Nov,Dec,Jan,Feb,Mar', await rows(p)); await set(p, { lang:'zh' });

  /* ---- 手机 ---- */
  await set(p, seed()); await wait(2600); const B = await M.device('手机', { vp:{ width:440, height:894 }, mobile:true, key:'good', now }), m = B.p; m.setDefaultTimeout(6000); await B.open(); await until(() => st(m, 's => s.entries.length === 4 && s.fixed.length === 2')); await wait(300); await set(m, { fx:false });
  const tab = async i => { await m.locator('.m-tab').nth(i).click(); await wait(350); }, sheet = m.locator('#m-sheet'), key = async t => { for (const c of t) await m.locator('.m-key', { hasText:new RegExp('^\\s*' + c + '\\s*$') }).tap(); }, bm = m.locator('.m-bmk select'), hint = async () => (await m.locator('.m-amt-s').innerText()).replace(/\u00a0/g, ' ');
  await m.locator('.m-chip.all').tap(); await wait(400); ok('手机上，十二月没有「停车」', await sheet.locator('.m-chip', { hasText:'停车' }).count() === 0); await sheet.locator('.m-chip', { hasText:'房租' }).tap(); await wait(400); ok('剩多少看十二月', /已记 \$900 \/ \$900/.test(await hint()), await hint());
  await bm.selectOption('2027-01'); await wait(200); ok('选了一月，剩多少看一月', /已记 \$0 \/ \$900/.test(await hint()) && await m.locator('.m-bmk.on').count() === 1, await hint());
  await m.locator('.m-chip.all').tap(); await wait(400); ok('选了一月，就有「停车」', await sheet.locator('.m-chip', { hasText:'停车' }).count() === 1); await sheet.locator('.m-chip', { hasText:'停车' }).tap(); await wait(400); ok('选中一月才有的固定支出', /停车 · 已记 \$0 \/ \$60/.test(await hint()), await hint());
  await key('60'); await m.locator('.m-go').tap(); await wait(400); e = await last(m); ok('手机记一笔', e.date === '2026-12-29' && e.bm === '2027-01' && e.env === 'fix:park' && e.amount === 60, e); ok('提示里写着算在一月', /已记 停车 \$60 · 算在 1 月/.test(await m.locator('.m-toast .x').innerText())); ok('下一笔恢复', await m.locator('.m-bmk.on').count() === 0 && await st(m, 's => s.month') === '2026-12');
  await m.locator('button', { hasText:'撤销' }).tap(); await wait(300); ok('撤销，选好的月份还在', await st(m, 's => s.entries.length') === 4 && await bm.inputValue() === '2027-01' && await st(m, 's => s.mAmt') === '60', await st(m, 's => [s.qBm, s.mAmt]')); await m.locator('.m-go').tap(); await wait(400); const K = (await last(m)).id;
  await tab(4); await set(m, { mUse:true, mLst:true }); await wait(300); ok('十二月明细里淡着，合计不含', await m.locator('.m-row.dim', { hasText:'算在 1 月' }).count() === 1 && await one(m, 'fMonthOut') === '$940', await one(m, 'fMonthOut')); await m.locator('.m-seg button', { hasText:'日历' }).tap(); await wait(250); await m.locator('.m-cal button', { hasText:/^29/ }).tap(); await wait(250); ok('日历按花钱那天', await m.locator('.m-row', { hasText:'停车' }).count() === 1); await m.locator('.m-seg button', { hasText:'列表' }).tap(); await wait(250);
  await m.locator('.m-row', { hasText:'停车' }).tap(); await wait(450); const s2 = sheet.locator('select'); ok('这笔记账里能看到算在哪个月', await s2.inputValue() === '2027-01'); await s2.selectOption('2027-02'); await wait(200); ok('手机上改', (await ent(m, K)).bm === '2027-02'); await sheet.locator('input[type=date]').fill('2027-02-01'); await wait(200); ok('日期改到二月就不用另记', (await ent(m, K)).date === '2027-02-01' && !('bm' in await ent(m, K)), await ent(m, K)); await sheet.locator('input[type=date]').fill('2026-12-29'); await s2.selectOption('2027-01'); await wait(200); await sheet.locator('.ok').tap(); await wait(400);

  /* 从一月的房租里点记一笔：日期是今天，已经选好算在一月 */
  await m.locator('.m-mon button').last().tap(); await wait(400); await m.locator('.m-ub', { hasText:'固定支出' }).tap(); await wait(250); await m.locator('.m-ub', { hasText:'房租' }).tap(); await wait(450); await sheet.locator('.m-btn.pri').tap(); await wait(450);
  ok('从一月的房租点记一笔：今天、算在一月、金额填好', await bm.inputValue() === '2027-01' && await st(m, 's => s.mAmt') === '900' && /今天/.test(await m.locator('.m-datepill').innerText())); await m.locator('.m-go').tap(); await wait(400); e = await last(m); ok('记完停在一月', e.bm === '2027-01' && e.date === '2026-12-29' && await st(m, 's => s.month') === '2027-01' && await one(m, 'fMonthOut') === '$960', [e, await one(m, 'fMonthOut')]);

  /* 云同步：另一台看得到，去掉也同步 */
  ok('电脑收到手机记的', await until(() => p.evaluate(i => { window.__tnApp.cloudNow(); return (window.__tnApp.state.entries.find(e => e.id === i) || {}).bm === '2027-01'; }, e.id), 20000)); await p.evaluate(i => window.__tnApp.setBm(i, '2026-12'), e.id); await wait(1500);
  ok('电脑上改回来，手机也跟着去掉', await until(() => m.evaluate(i => { window.__tnApp.cloudNow(); const e = window.__tnApp.state.entries.find(e => e.id === i); return !!e && !('bm' in e); }, e.id), 20000), await ent(m, e.id));
  for (const d of [A, B]) ok('没有报错 ' + d.name, !d.bad().length, d.bad()); console.log(bad ? bad + ' 项没过' : '全部通过'); await M.done(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log(e); process.exit(1); });
