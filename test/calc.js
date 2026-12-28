// 到手测算里的存档、资产净值、粗算和中国算法。数字全是编的，期望值是照 2026 年度的基数和税率表手算的。node test/calc.js
const M = require('./ghmock.js'), wait = ms => new Promise(r => setTimeout(r, ms)); let bad = 0; const ok = (n, c, x) => { console.log((c ? 'PASS ' : 'FAIL ') + n, c ? '' : JSON.stringify(x)); if (!c) bad++; };
const near = (v, want) => Object.keys(want).every(k => typeof want[k] === 'number' ? Math.abs(v[k] - want[k]) < .006 : v[k] === want[k]), pick = (v, want) => Object.keys(want).map(k => k + ' ' + v[k] + ' 应为 ' + want[k]);
const PT = { mode:'pct', t401:10, roth:0, hsa:0, hsaEr:0, hsaFam:false, fsa:0, fsaDep:0, prem:0, matchRate:50, matchCap:6, vest:100, espp:0, esppDisc:15 };
const BASE = { firstRun:false, month:'2026-12', incView:'calc', stateId:'TX', statusId:'cit', treatyId:'none', hid:{}, pretax:PT, incomes:[{ id:'w', name:'工资', amount:100000, payout:'monthly' }],
  fixed:[{ id:'r', name:'房租', amount:1500 }], plans:[{ id:'eat', name:'吃饭', cat:'spend', amount:500 }, { id:'fun', name:'娱乐', cat:'spend', amount:200 }, { id:'idx', name:'指数', cat:'invest', amount:800 }, { id:'sv', name:'应急', cat:'save', amount:300 }], lumps:[], entries:[] };
/* 页面上现在的数；金额去掉符号和逗号 */
const look = p => p.evaluate(() => { const a = window.__tnApp, V = a.renderVals(), s = a.state, num = t => typeof t === 'string' ? +t.replace('−', '-').replace(/[^0-9.-]/g, '') : NaN;
  return { worth:num(V.fWorth), netM:num(V.fNetCashMEst), netY:num(V.fNetCash), acct:num(V.fIntoAcct), sym:String(V.fWorth)[0], us:V.calcUS, rows:V.scRows.map(r => r.shown + (r.on ? '*' : '')).join(), list:V.scRows.map(r => [num(r.fGross), num(r.fNetM), num(r.fWorth), r.fGain === '—' ? null : num(r.fGain), r.where]),
    rg:V.rg.res.map(r => num(r.v)), pct:V.rg.res.map(r => r.p).join(), gain:num(V.rg.fGain), end:V.rg.hasEnd ? num(V.rg.fEnd) : null, canPlan:V.rg.canPlan, rgRows:V.rg.rows.map(r => r.name + ':' + r.amt + r.per + r.kind[0]).join(),
    root:{ inc:s.incomes.map(i => i.amount).join(), st:s.stateId, at:s.calcAt, rough:s.rough ? (s.rough.rows || []).length : null, view:s.scView || null, n:(s.scens || []).length }, plan:Math.round(a.model().netCashM * 100) / 100 }; });
const act = (p, f) => p.evaluate('(async () => { const a = window.__tnApp, V = () => a.renderVals(), ev = v => ({ target:{ value:v } }); ' + f + ' })()').then(() => wait(250));
const cn = (p, o) => p.evaluate(o => { const c = window.__tnApp.cnCalc(o), r = v => Math.round(v * 100) / 100; return { pen:r(c.pen), med:r(c.med), une:r(c.une), hf:r(c.hf), spec:c.spec, tw:r(c.tw), tb:r(c.tb), mode:c.mode, netY:r(c.netY), netM:r(c.netM), acct:r(c.acct), pkg:r(c.pkg), eff:r(c.eff * 1e4) / 1e4, jan:r(c.months[0].net), apr:r(c.months[3].tax), dec:r(c.months[11].net), sum:r(c.months.reduce((t, m) => t + m.tax, 0)) }; }, o);
(async () => {
  const A = await M.device('电脑', { key:'good', now:'2026-12-24T10:00:00-06:00', vp:{ width:1440, height:1200 } }), p = A.p; await A.open(); await wait(900);
  const eq = async (n, o, want) => { const v = await cn(p, o); ok(n, near(v, want), pick(v, want)); };

  /* ---- 中国：五险一金和个税 ---- */
  await eq('北京月薪 2 万：五险一金', { city:'bj', wage:20000 }, { pen:1600, med:403, une:100, hf:2400, acct:57600, pkg:268800 });
  await eq('北京月薪 2 万：个税和到手', { city:'bj', wage:20000 }, { tw:10076.4, netY:175887.6, netM:14657.3, eff:.1471 });
  await eq('累计预扣：年初少、年底多，加起来等于全年', { city:'bj', wage:20000 }, { jan:15182.09, apr:734.07, dec:14447.3, sum:10076.4 });
  const SH = { city:'sh', wage:50000, bonus:120000, house:'rent', kids:1, elder:1500 };
  await eq('上海月薪超过基数上限：按上限缴', SH, { pen:3018.48, med:754.62, une:188.66, hf:2641.17, spec:5000, tw:68271.21 });
  await eq('年终奖自动选少的：单独计税', SH, { mode:'sep', tb:11790, netY:560703.63 });
  await eq('年终奖并入综合所得', Object.assign({}, SH, { bonusTax:'in' }), { mode:'in', tb:35038.24 });
  await eq('年终奖刚过 3.6 万那一档：并入更少', { city:'bj', wage:10000, bonus:36001 }, { tw:988.92, mode:'in', tb:3387.58 });
  await eq('同一笔硬选单独计税', { city:'bj', wage:10000, bonus:36001, bonusTax:'sep' }, { mode:'sep', tb:3390.1 });
  await eq('工资不够扣：年终奖并入时先补上缺口', { city:'cd', wage:6000, bonus:30000 }, { pen:480, med:120, une:24, hf:720, tw:0, mode:'in', tb:776.16 });
  await eq('低于基数下限：按下限缴', { city:'sz', wage:4000 }, { pen:441.68, med:134.54, une:8, hf:480 });
  await eq('其他城市：基数照填的算', { city:'other', wage:30000 }, { pen:2400, med:600, une:150, hf:3600 });
  await eq('自己填基数和公积金比例', { city:'bj', wage:30000, siBase:10000, hfBase:10000, hfRate:5 }, { pen:800, med:203, une:50, hf:500 });
  await eq('房贷、半个孩子、其他扣除', { city:'hz', wage:20000, house:'loan', kids:.5, other:400 }, { spec:2400 });
  await eq('没填工资什么都不扣', { city:'bj', wage:'' }, { pen:0, med:0, hf:0, tw:0, netY:0 });

  /* ---- 资产净值 ---- */
  await p.evaluate(o => window.__tnApp.setState(Object.assign({ tab:'income' }, o)), BASE); await wait(400);
  /* 年薪 10 万、401(k) 10%、公司配 6% 的一半：联邦税 (90000 − 16100) 落在 22% 那一档 = 5800 + (73900 − 50400) × 22% = 10970，FICA 7650 */
  let v = await look(p); ok('到手和进入账户', near(v, { netY:71380, netM:5948.33, acct:13000 }), v); ok('资产净值 = 全年到手现金 + 进入账户', near(v, { worth:84380 }) && v.rows === '当前*', v);

  /* ---- 粗算 ---- */
  ok('没填过可以从规划带入', v.canPlan && v.root.rough === null);
  await act(p, 'V().rg.fromPlan();'); v = await look(p);
  ok('带入：固定、支出信封、投资信封各合成一项，储蓄信封不带', v.rgRows === '固定支出:1500ms,日常支出:700ms,投资:800mi' && !v.canPlan, v.rgRows);
  ok('花掉、投资、剩下现金', near({ a:v.rg[0], b:v.rg[1], c:v.rg[2] }, { a:26400, b:9600, c:35380 }) && v.pct === '37%,13%,50%', v);
  ok('一年后多出 = 资产净值 − 花掉', near(v, { gain:57980 }) && v.end === null, v);
  await act(p, 'V().rg.addSpend(); await 0; const r = V().rg.rows.pop(); r.onName(ev("旅行")); r.onAmt(ev("6000")); r.onPer(ev("y")); V().rg.onYrs(ev("3")); V().rg.onRet(ev("10"));'); v = await look(p);
  /* 三年后：现金和账户每年 29380 + 13000，投资每年年底投 9600、年化 10%：9600 × (1 + 1.1 + 1.21) = 31776 */
  ok('按年填的一项', near({ a:v.rg[0], c:v.rg[2] }, { a:32400, c:29380 }) && near(v, { gain:51980 }), v); ok('三年后', near(v, { end:158916 }), v.end);
  await act(p, 'const r = V().rg.rows[0]; r.onAmt(ev("9000"));'); v = await look(p); ok('花超了写成不够', near({ a:v.rg[2] }, { a:60620 }) && near(v, { gain:-38020 }), v);
  await act(p, 'const r = V().rg.rows[0]; r.onAmt(ev("1500"));');

  /* ---- 存档 ---- */
  await act(p, 'V().scAdd();'); v = await look(p); ok('另存一份：和当前一样，并切过去', v.rows === '当前,存档 1*' && near(v, { netY:71380, worth:84380, gain:51980 }) && v.root.n === 1, v);
  await act(p, 'V().incomes[0].onAmt(ev("150000")); V().onState(ev("CA")); V().onP401(ev("0")); V().scRows[1].onName(ev("涨薪"));'); v = await look(p);
  ok('改存档不动当前', v.root.inc === '100000' && v.root.st === 'TX' && v.plan === 5948.33 && v.rows === '当前,涨薪*', v.root); ok('页面按存档算', v.netY > 100000 && v.acct === 0 && v.list[1][0] === 150000 && v.list[1][4] === 'California' && v.list[0][0] === 100000, v);
  await act(p, 'V().rg.rows[0].onDel(); V().delRet();'); v = await look(p); ok('存档有自己的粗算', v.rgRows === '日常支出:700ms,投资:800mi,旅行:6000ys' && v.root.rough === 4, v);
  await p.evaluate(() => window.__tnApp.setState({ tab:'plan' })); await wait(300);
  ok('别的页面永远用当前', await p.evaluate(() => { const a = window.__tnApp, V = a.renderVals(); return Math.round(V.$x.bud.net * 100) / 100 === 5948.33 && V.incomes[0].amount === 100000 && V.showRet; }));
  await p.evaluate(() => window.__tnApp.setState({ tab:'income' })); await wait(300); v = await look(p); ok('回到测算页还是那份存档', v.rows === '当前,涨薪*' && v.acct === 0);
  await act(p, 'V().scRows[0].go();'); v = await look(p); ok('点回当前', v.rows === '当前*,涨薪' && near(v, { netY:71380, gain:51980 }), v);

  /* ---- 中国：在「当前」上选中国，另存成一份 ---- */
  await act(p, 'V().setCN();'); v = await look(p); ok('当前不变，多一份中国', v.rows === '当前,涨薪,中国*' && !v.us && v.root.at === undefined && v.root.inc === '100000' && v.plan === 5948.33 && v.rgRows === '', v);
  await act(p, 'const c = V().cn; c.onWage(ev("20000")); V().rg.addSpend(); await 0; const r = V().rg.rows[0]; r.onName(ev("房租")); r.onAmt(ev("5000"));'); v = await look(p);
  ok('中国的数是人民币', v.sym === '¥' && near(v, { netY:175887.6, netM:14657.3, acct:57600, worth:233487.6, gain:173487.6 }) && v.list[2][4] === '北京', v);
  await act(p, 'V().setUS();'); v = await look(p); ok('同一份切回美国：各记各的粗算', v.us && v.sym === '$' && v.rgRows === '固定支出:1500ms,日常支出:700ms,投资:800mi,旅行:6000ys', v.rgRows);
  await act(p, 'V().setCN();'); v = await look(p); ok('再切回中国，填过的还在', near(v, { netY:175887.6 }) && v.rgRows === '房租:5000ms' && v.root.n === 2, v);
  await act(p, 'V().scRows[2].onDel({ stopPropagation() {} });'); ok('删除要点两次', (await look(p)).root.n === 2); await act(p, 'V().scRows[2].onDel({ stopPropagation() {} });'); v = await look(p); ok('删掉后回到当前', v.rows === '当前*,涨薪' && v.root.view === null, v);

  /* ---- 分币种：记账里有人民币时，测算页的数不变样 ---- */
  await act(p, 'a.setState({ entries:[{ id:"e1", date:"2026-12-02", env:"eat", amount:30, cur:"CNY" }, { id:"e2", date:"2026-12-03", env:"eat", amount:9 }], cvM:"split", cvB:"CNY" });'); v = await look(p);
  ok('以人民币为基准也照美元写', near(v, { netY:71380, worth:84380, gain:51980 }) && v.sym === '$' && v.pct === '45%,13%,41%' && v.list[1][0] === 150000, v);
  ok('有效税率不显示成 0', await p.evaluate(() => window.__tnApp.renderVals().fEff) === '18.6%', await p.evaluate(() => window.__tnApp.renderVals().fEff));
  await act(p, 'a.setState({ entries:[], cvM:null, cvB:null });');

  /* ---- 另一台设备：存档跟着同步，打开不乱写 ---- */
  await wait(4500); const k0 = M.commits.length, B = await M.device('手机', { key:'good', now:'2026-12-24T10:02:00-06:00', vp:{ width:440, height:894 }, mobile:true }), m = B.p; await B.open(); await wait(3000);
  ok('手机收到存档和粗算', await m.evaluate(() => { const s = window.__tnApp.state; return (s.scens || []).map(x => x.name).join() === '涨薪' && s.scens[0].d.incomes[0].amount === '150000' && (s.rough.rows || []).length === 4; })); ok('手机打开只读不写', !M.commits.slice(k0).some(c => /^手机 /.test(c)), M.commits.slice(k0));
  await m.evaluate(() => window.__tnApp.setState({ mTab:'income', incView:'calc' })); await wait(400);
  ok('手机上列着两份', await m.locator('.m-page .m-card').first().locator('.m-row').count() === 2); await m.locator('.m-page .m-card').first().locator('.m-row').nth(1).tap(); await wait(400);
  const hero = () => m.locator('.m-page .m-card').nth(1).locator('.m-num').innerText(); const h1 = await hero(); ok('点哪份看哪份', await m.evaluate(() => !!window.__tnApp.state.scView) && /^\$[\d,.]+$/.test(h1), h1);
  await m.locator('.m-new', { hasText:'支出' }).tap(); await wait(600); const sheet = m.locator('#m-sheet'); await m.keyboard.type('250'); await wait(200); await sheet.locator('input').nth(1).fill('健身'); await sheet.locator('.ok').tap(); await wait(500);
  ok('手机上加一项支出', await m.evaluate(() => { const s = window.__tnApp.state, r = s.scens[0].d.rough.rows; return r.length === 4 && r[3].name === '健身' && r[3].amt === '250' && s.rough.rows.length === 4; }));
  await m.locator('.m-page .m-card').first().locator('.m-link').tap(); await wait(500); await sheet.locator('input').first().fill('涨薪后'); await sheet.locator('.ok').tap(); await wait(3500); await A.look(); await wait(2500);
  v = await look(p); ok('电脑收到手机改的', v.rows === '当前*,涨薪后' && await p.evaluate(() => window.__tnApp.state.scens[0].d.rough.rows.length) === 4, v.rows);
  ok('清空全部也清掉存档', await p.evaluate(() => { const a = window.__tnApp; a.setState({ wipe:{ scope:'all' } }); a.doWipe(); const s = a.state; return s.scens.length === 0 && (s.rough.rows || []).length === 0 && !s.scView; }));
  ok('没有报错', !A.bad().length && !B.bad().length, [...A.bad(), ...B.bad()].slice(0, 6)); await M.done(); console.log(bad ? bad + ' 项没过' : '全部通过'); process.exit(bad ? 1 : 0);
})().catch(async e => { console.log('CRASH', e.stack.slice(0, 900)); await M.done(); process.exit(1); });
