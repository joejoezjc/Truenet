// 到手测算里的存档（含换哪一份用于规划）、资产净值、粗算和中国算法。数字全是编的，期望值是照 2026 年度的基数和税率表手算的。node test/calc.js
const M = require('./ghmock.js'), wait = ms => new Promise(r => setTimeout(r, ms)); let bad = 0; const ok = (n, c, x) => { console.log((c ? 'PASS ' : 'FAIL ') + n, c ? '' : JSON.stringify(x)); if (!c) bad++; };
const near = (v, want) => Object.keys(want).every(k => typeof want[k] === 'number' ? Math.abs(v[k] - want[k]) < .006 : v[k] === want[k]), pick = (v, want) => Object.keys(want).map(k => k + ' ' + v[k] + ' 应为 ' + want[k]);
const PT = { mode:'pct', t401:10, roth:0, hsa:0, hsaEr:0, hsaFam:false, fsa:0, fsaDep:0, prem:0, matchRate:50, matchCap:6, vest:100, espp:0, esppDisc:15 };
const BASE = { firstRun:false, month:'2026-12', incView:'calc', stateId:'TX', statusId:'cit', treatyId:'none', hid:{}, pretax:PT, incomes:[{ id:'w', name:'工资', amount:100000, payout:'monthly' }],
  fixed:[{ id:'r', name:'房租', amount:1500 }], plans:[{ id:'eat', name:'吃饭', cat:'spend', amount:500 }, { id:'fun', name:'娱乐', cat:'spend', amount:200 }, { id:'idx', name:'指数', cat:'invest', amount:800 }, { id:'sv', name:'应急', cat:'save', amount:300 }], lumps:[], entries:[] };
/* 页面上现在的数；金额去掉符号和逗号 */
const look = p => p.evaluate(() => { const a = window.__tnApp, V = a.renderVals(), s = a.state, num = t => typeof t === 'string' ? +t.replace('−', '-').replace(/[^0-9.-]/g, '') : NaN;
  return { worth:num(V.fWorth), netM:num(V.fNetCashMEst), netY:num(V.fNetCash), acct:num(V.fIntoAcct), sym:String(V.fWorth)[0], us:V.calcUS, rows:V.scRows.map(r => r.shown + (r.on ? '*' : '')).join(), list:V.scRows.map(r => [num(r.fGross), num(r.fNetM), num(r.fWorth), r.fGain === '—' ? null : num(r.fGain), r.where]),
    rg:V.rg.res.map(r => num(r.v)), pct:V.rg.res.map(r => r.p).join(), gain:num(V.rg.fGain), end:V.rg.hasEnd ? num(V.rg.fEnd) : null, grow:V.rg.hasGrow ? num(V.rg.fGrow) : null, up:V.rg.hasUp ? num(V.rg.fUp) : null, canPlan:V.rg.canPlan, rgRows:V.rg.rows.map(r => r.name + ':' + r.amt + r.per + r.kind[0]).join(),
    root:{ inc:s.incomes.map(i => i.amount).join(), st:s.stateId, at:s.calcAt, rough:s.rough ? (s.rough.rows || []).length : null, view:s.scView || null, n:(s.scens || []).length, cur:s.scCur, up:s.raise, file:s.fileAs, sp:s.spInc, k401:s.pretax.t401 }, plan:Math.round(a.model().netCashM * 100) / 100 }; });
const act = (p, f) => p.evaluate('(async () => { const a = window.__tnApp, V = () => a.renderVals(), ev = v => ({ target:{ value:v } }); ' + f + ' })()').then(() => wait(250));
const yrs = (p, o, N) => p.evaluate(([o, N]) => { const a = window.__tnApp, r = v => Math.round(v * 100) / 100, c = a.cnAvg(Object.assign({}, o, { avg:N })); return { each:a.cnYears(o, N).map(y => r(y.netY)).join(), N:c.N, netY:r(c.netY), sub:r(c.sub), nc:r(c.nc), tS:r(c.tS), gross:r(c.gross), acct:r(c.acct), rsu:r(c.rsu), tR:r(c.tR), eff:r(c.eff * 1e4) / 1e4, first:r(c.y1.netY) }; }, [o, N]);
const cn = (p, o) => p.evaluate(o => { const c = window.__tnApp.cnCalc(o), r = v => Math.round(v * 100) / 100; return { pen:r(c.pen), med:r(c.med), une:r(c.une), hf:r(c.hf), spec:c.spec, tw:r(c.tw), tb:r(c.tb), mode:c.mode, tS:r(c.tS), tSy:r(c.tSy), tSo:r(c.tSo), tEx:r(c.tEx), tR:r(c.tR), tIn:r(c.tIn), rsu:r(c.rsu), sub:r(c.sub), nc:r(c.nc), bp:c.bp, gross:r(c.gross), netY:r(c.netY), netM:r(c.netM), acct:r(c.acct), pkg:r(c.pkg), eff:r(c.eff * 1e4) / 1e4, jan:r(c.months[0].net), apr:r(c.months[3].tax), dec:r(c.months[11].net), sum:r(c.months.reduce((t, m) => t + m.tax, 0)) }; }, o);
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
  /* 股权激励全额单独适用年度税率表：10 万 × 10% − 2,520 = 7,480；工资那边一分不变 */
  await eq('股权激励单独计税', { city:'bj', wage:20000, rsu:100000 }, { tw:10076.4, tR:7480, gross:340000, netY:268407.6, netM:14657.3, eff:.1259 });
  await eq('股权激励刚过 3.6 万：税是连着的，没有断崖', { city:'bj', wage:20000, rsu:36001 }, { tR:1080.1 });
  /* 其他现金收入并入工资：上海那份的工资应纳税所得额 400,764.84，再加 5 万跨过 42 万：19,235.16 × 25% + 30,764.84 × 30% = 14,038.24；年终奖并入时接在它后面，12 万全在 30% 这一档 */
  await eq('其他现金收入并入工资，税叠在工资上面', Object.assign({}, SH, { extra:50000 }), { tw:68271.21, tEx:14038.24, mode:'sep', tb:11790, netY:596665.39 });
  await eq('年终奖并入时排在其他现金收入后面', Object.assign({}, SH, { extra:50000, bonusTax:'in' }), { tb:36000, tIn:36000 });
  await eq('三种一次性收入一起', Object.assign({}, SH, { extra:50000, rsu:300000 }), { tEx:14038.24, tb:11790, tR:43080, gross:1070000, netY:853585.39 });
  await eq('工资不够扣：其他现金收入先补上缺口', { city:'cd', wage:6000, extra:10000, bonus:30000 }, { tw:0, tEx:176.16, tIn:900, mode:'sep', tb:900 });
  /* 补贴。并入工资、每月发的也算进基数：21000 × 10.5% + 3 = 2208，公积金 2520，工资那层 (20000 − 5000 − 2208 − 2520) × 12 = 123264，税 9806.4；加上 12000 还在 10% 这一档 */
  const BJ = { city:'bj', wage:20000 }, sub = (amt, per, tax) => ({ id:amt + per + tax, amt, per, tax }), once = (amt, tax) => ({ id:'o' + amt + tax, amt, per:'y', once:true, tax });
  await eq('餐补每月 1,000 并入工资', Object.assign({ subs:[sub(1000, 'm', 'w')] }, BJ), { bp:21000, hf:2520, tw:9806.4, tS:1200, sub:12000, gross:252000, netY:184257.6, netM:15354.8, sum:11006.4 });
  await eq('按年发的并入工资，不算进基数，也不进每月到手', Object.assign({ subs:[sub(3000, 'y', 'w')] }, BJ), { bp:20000, tw:10076.4, tS:300, tSy:300, netY:178587.6, netM:14657.3 });
  await eq('人才补贴 3 万按 20%', Object.assign({ subs:[sub(30000, 'y', 'o')] }, BJ), { bp:20000, tw:10076.4, tS:6000, netY:199887.6, netM:14657.3 });
  await eq('按月发的按 20%，不和工资混在一起', Object.assign({ subs:[sub(1000, 'm', 'o')] }, BJ), { bp:20000, tw:10076.4, tS:2400, netM:15457.3, sum:12476.4 });
  await eq('免税的一分不扣', Object.assign({ subs:[sub(500, 'm', 'n'), sub(3600, 'y', 'n')] }, BJ), { bp:20000, tw:10076.4, tS:0, sub:9600, netY:185487.6, netM:15157.3 });
  await eq('自己填了基数就按填的', Object.assign({ siBase:20000, hfBase:20000, subs:[sub(1000, 'm', 'w')] }, BJ), { bp:20000, hf:2400, tw:10076.4, tS:1200 });
  /* 一次性的这一年算一次，叠在按年的补贴上面：125,964 + 50,000 跨过 144,000，175,964 × 20% − 16,920 = 18,272.8，多 8,196.4 */
  await eq('安家费 5 万一次性发，并入工资', Object.assign({ subs:[once(50000, 'w')] }, BJ), { bp:20000, tw:10076.4, tSo:8196.4, tSy:0, tS:8196.4, sub:50000, netY:217691.2, netM:14657.3 });
  await eq('按年的和一次性的都有', Object.assign({ subs:[once(50000, 'w'), sub(3000, 'y', 'w')] }, BJ), { tSy:300, tSo:8496.4, tS:8796.4, sub:53000 });
  await eq('一次性人才补贴 3 万按 20%', Object.assign({ subs:[once(30000, 'o')] }, BJ), { tw:10076.4, tSo:6000, tS:6000, netY:199887.6 });
  /* 每年几笔、发几年：每笔 5,000、每年 2 笔、发 3 年，按 20% */
  const some = (amt, cnt, yrs, tax) => ({ id:'s' + amt + tax, amt, per:'y', cnt, yrs, tax }), eqY = async (n, o, N, want) => { const v = await yrs(p, o, N); ok(n, near(v, want), pick(v, want)); };
  await eq('每年 2 笔：这一年算两笔', Object.assign({ subs:[some(5000, '2', '3', 'o')] }, BJ), { sub:10000, tS:2000, tSy:2000, netY:183887.6, netM:14657.3 });
  await eqY('发 3 年，第 4 年就没有了', Object.assign({ subs:[some(5000, '2', '3', 'o')] }, BJ), 5, { each:'183887.6,183887.6,183887.6,175887.6,175887.6', netY:180687.6, first:183887.6 });
  await eqY('笔数和年数没填当 1', Object.assign({ subs:[some(5000, '', '', 'o')] }, BJ), 2, { each:'179887.6,175887.6' });
  /* 总额 40 万分 4 年：每年 10 万，税 7,480 */
  await eqY('股权填总额分 4 年，每年只按那一份计税', Object.assign({ rsu:400000, rsuN:'4' }, BJ), 5, { each:'268407.6,268407.6,268407.6,268407.6,175887.6', first:268407.6, rsu:80000, tR:5984 });
  await eqY('其他现金收入一次性：第 2 年没有', Object.assign({ extra:10000, exN:'1' }, BJ), 2, { each:'184887.6,175887.6', netY:180387.6 });
  /* 均摊：安家费 5 万只有第一年有，(217,691.2 + 175,887.6 × 2) ÷ 3；税和社保占税前 (10,076.4 + 8,196.4 ÷ 3 + 25,236) ÷ (240,000 + 50,000 ÷ 3) */
  await eqY('均摊到 3 年：一次性的摊开', Object.assign({ subs:[once(50000, 'w')] }, BJ), 3, { N:3, each:'217691.2,175887.6,175887.6', netY:189822.13, sub:16666.67, tS:2732.13, gross:256666.67, acct:57600, eff:.1482 });
  await eqY('每年都有的，均摊了也不变', Object.assign({ rsu:100000, bonus:36000, subs:[sub(1000, 'm', 'w'), sub(3000, 'y', 'n')] }, BJ), 4, { netY:184257.6 + 92520 + 34920 + 3000, first:184257.6 + 92520 + 34920 + 3000 });
  /* 上海那份：400,764.84 + 12,000 还是 25%，+ 8,000 跨过 42 万（7,235.16 × 25% + 764.84 × 30%），后面的其他现金收入、年终奖都在 30% 这一档 */
  /* 非现金：照样计税，价值不算进到手，另外记在 nc。购车补贴 2.4 万并入工资：125,964 + 24,000 = 149,964，× 20% − 16,920 = 13,072.8，多 2,996.4 */
  /* 涨 10%：月薪、年终奖、每年都有的其他现金收入跟着涨，按年的补贴和股权不涨。第一年 243,597.6 + 股权 47,520；第二年月薪 22,000：个税 11,992.8 + 补贴 1,000 + 其他现金 2,200 + 年终奖 6,390 */
  const UP = { city:'bj', wage:20000, bonus:60000, extra:10000, rsu:50000, subs:[sub(5000, 'y', 'w')], raise:'10' };
  await eqY('预期年度涨幅：哪些涨、哪些不涨', UP, 2, { each:'291117.6,312501.2', gross:380500, acct:60480, rsu:50000, sub:5000, first:291117.6 }); await eqY('一次性的其他现金收入第二年没有，也不涨', Object.assign({}, UP, { exN:'1' }), 2, { each:'291117.6,303701.2' });
  const kind = r => Object.assign({ nc:true }, r);
  await eq('购车补贴 2.4 万不是现金：到手少掉税，价值另外记', Object.assign({ subs:[kind(once(24000, 'w'))] }, BJ), { tw:10076.4, tSo:2996.4, sub:24000, nc:24000, gross:264000, netY:172891.2, netM:14657.3 });
  await eq('非现金按 20%、免税也一样', Object.assign({ subs:[kind(once(24000, 'o')), kind(sub(3000, 'y', 'n'))] }, BJ), { tS:4800, nc:27000, netY:171087.6 });
  await eq('每月都有的非现金：不进每月到手，基数照算', Object.assign({ subs:[kind(sub(1000, 'm', 'w'))] }, BJ), { bp:21000, hf:2520, tw:9806.4, tS:1200, nc:12000, netY:172257.6, netM:14354.8, sum:11006.4 });
  await eq('现金和非现金混在一起', Object.assign({ subs:[once(50000, 'o'), kind(once(24000, 'o'))] }, BJ), { tS:14800, sub:74000, nc:24000, netY:211087.6 });
  await eqY('非现金发 3 年，均摊到 5 年', Object.assign({ subs:[kind(some(5000, '2', '3', 'o'))] }, BJ), 5, { each:'173887.6,173887.6,173887.6,175887.6,175887.6', netY:174687.6, nc:6000, sub:6000 });
  await eq('一层层往上叠：工资、补贴、其他现金收入、年终奖', Object.assign({}, SH, { subs:[sub(1000, 'm', 'w'), sub(8000, 'y', 'w')], extra:50000, bonusTax:'in' }), { tw:68271.21, tS:5038.24, tSy:2038.24, tEx:15000, tb:36000 });
  await eq('工资不够扣：补贴先补上缺口', { city:'cd', wage:6000, subs:[sub(1000, 'm', 'w')] }, { tw:0, tS:155.52, sum:155.52 });
  /* 股权填美元：42,000 × 7.05 = 296,100，× 20% − 16,920 = 42,300 */
  await eq('股权填美元，按汇率折成人民币', Object.assign({ rsuCur:'usd', rsuUsd:42000, rsuFx:7.05, rsu:1 }, BJ), { rsu:296100, tR:42300, gross:536100, tw:10076.4 });
  await eq('折出来四舍五入到分', Object.assign({ rsuCur:'usd', rsuUsd:1234.56, rsuFx:7.1234 }, BJ), { rsu:8794.26 });
  await eq('没填汇率就先不算', Object.assign({ rsuCur:'usd', rsuUsd:42000 }, BJ), { rsu:0, tR:0, netY:175887.6 });

  /* ---- 资产净值 ---- */
  await p.evaluate(o => window.__tnApp.setState(Object.assign({ tab:'income' }, o)), BASE); await wait(400);
  /* 年薪 10 万、401(k) 10%、公司配 6% 的一半：联邦税 (90000 − 16100) 落在 22% 那一档 = 5800 + (73900 − 50400) × 22% = 10970，FICA 7650 */
  let v = await look(p); ok('到手和进入账户', near(v, { netY:71380, netM:5948.33, acct:13000 }), v); ok('资产净值 = 全年到手现金 + 进入账户', near(v, { worth:84380 }) && v.rows === '默认*', v);

  /* ---- 粗算 ---- */
  ok('没填过可以从规划带入', v.canPlan && v.root.rough === null);
  await act(p, 'V().rg.fromPlan();'); v = await look(p);
  ok('带入：固定、支出信封、投资信封各合成一项，储蓄信封不带', v.rgRows === '固定支出:1500ms,日常支出:700ms,投资:800mi' && !v.canPlan, v.rgRows);
  ok('花掉、投资、剩下现金', near({ a:v.rg[0], b:v.rg[1], c:v.rg[2] }, { a:26400, b:9600, c:35380 }) && v.pct === '37%,13%,50%', v);
  ok('一年后多出 = 资产净值 − 花掉', near(v, { gain:57980 }) && v.end === null, v);
  await act(p, 'V().rg.addSpend(); await 0; const r = V().rg.rows.pop(); r.onName(ev("旅行")); r.onAmt(ev("6000")); r.onPer(ev("y")); V().rg.onYrs(ev("3")); V().rg.onRet(ev("10"));'); v = await look(p);
  /* 三年后：现金和账户每年 29380 + 13000；投资每月月底投 800、年化 10%，一个月一个月滚到第三年底是 33207.34，其中收益 4407.34。只看一年是 10032.43，收益 432.43 */
  ok('按年填的一项', near({ a:v.rg[0], c:v.rg[2] }, { a:32400, c:29380 }) && near(v, { gain:51980 }), v); ok('三年后', near(v, { end:160347.34, grow:4407.34 }), [v.end, v.grow]);
  const ahead = async (n, r) => { await act(p, 'V().rg.onYrs(ev("' + n + '")); await 0; V().rg.onRet(ev("' + r + '"));'); return look(p); };
  v = await ahead(1, 10); ok('只看一年，年化也算进去', near(v, { gain:51980, end:52412.43, grow:432.43 }) && await p.getByText('其中投资收益').count() === 1, [v.end, v.grow]);
  v = await ahead(1, ''); ok('没填年化：和一年后多出一样，不写收益', near(v, { end:51980 }) && v.grow === null && await p.getByText('其中投资收益').count() === 0, [v.end, v.grow]);
  v = await ahead(1, -50); const lo = await ahead(1, -150); ok('年化是负的也算得出来', near(v, { end:49506.86, grow:-2473.14 }) && near(lo, { end:43180 }), [v.end, v.grow, lo.end]);
  /* 加一笔一次性的签字费 2 万：到手多 14070，只有第一年有；改成每年就三年都有 */
  v = await ahead(3, 10); const inc0 = await p.evaluate(() => window.__tnApp.state.incomes), lump = async rep => { await p.evaluate(x => window.__tnApp.setState({ incomes:x }), inc0.concat({ id:'s', name:'签字费', amount:20000, payout:'lump', rep })); await wait(250); return look(p); };
  const l1 = await lump('once'), l3 = await lump('yr'); ok('一次性的单笔收入只算第一年，每年都有的年年算', near(l1, { netY:85450, end:174417.34 }) && near(l3, { netY:85450, end:202557.34 }), [l1.end, l3.end]);
  await p.evaluate(x => window.__tnApp.setState({ incomes:x }), inc0); await wait(250);
  await act(p, 'const r = V().rg.rows[0]; r.onAmt(ev("9000"));'); v = await look(p); ok('花超了写成不够', near({ a:v.rg[2] }, { a:60620 }) && near(v, { gain:-38020 }), v);
  await act(p, 'const r = V().rg.rows[0]; r.onAmt(ev("1500"));');

  /* ---- 「剩下的」：到手减去别的几项。71380 − 32400 = 38980，每月 3248.33；三年后账户 13000 × 3，投资一个月一个月滚、年化 10% ---- */
  const perOf = i => p.locator('select:has(option[value="rest"])').nth(i), rs = () => p.evaluate(() => { const a = window.__tnApp, V = a.renderVals(); return { on:V.rg.rows.filter(r => r.rest).map(r => [r.name, r.fRest, r.fYr, r.sub].join('|')).join(), kept:a.state.rough.rows.map(r => r.name + ':' + r.amt + r.per + ('rest' in r ? '*' : '')).join(), bars:V.rg.bar.length }; });
  const r0 = await rs(); await perOf(2).selectOption('rest'); await wait(250); v = await look(p); let q = await rs();
  ok('投资选「剩下的」：花剩的都投进去', near({ a:v.rg[0], b:v.rg[1], c:v.rg[2] }, { a:32400, b:38980, c:0 }) && near(v, { gain:51980 }) && q.on === '投资|3,248|$38,980|投资 · 剩下的' && q.bars === 2, [v, q]);
  ok('往后推也跟着投', near(v, { end:173835.64, grow:17895.64 }), [v.end, v.grow]);
  const box = p.getByLabel('剩下的', { exact:true }); ok('那一格写着算出来的数，不能填', await box.inputValue() === '3,248' && !await box.isEditable() && await perOf(2).inputValue() === 'rest');
  await act(p, 'V().incomes[0].onAmt(ev("120000"));'); v = await look(p); ok('收入变了跟着变', v.netY > 80000 && near({ b:v.rg[1], c:v.rg[2] }, { b:v.netY - 32400, c:0 }), v); await act(p, 'V().incomes[0].onAmt(ev("100000"));');
  await act(p, 'V().rg.rows[0].onAmt(ev("9000"));'); v = await look(p); q = await rs(); ok('花超了就没有剩下的，照样写不够', near({ b:v.rg[1], c:v.rg[2] }, { b:0, c:51020 }) && near(v, { gain:-38020 }) && /^投资\|0\|\$0\|/.test(q.on), [v, q]); await act(p, 'V().rg.rows[0].onAmt(ev("1500"));');
  const l2 = await lump('once'); ok('每年的「剩下的」按那一年的到手算：签字费只多投第一年', near({ b:l2.rg[1] }, { b:53050 }) && near(l2, { end:191627.21, grow:21617.21 }), [l2.rg, l2.end, l2.grow]); await p.evaluate(x => window.__tnApp.setState({ incomes:x }), inc0); await wait(250);
  await perOf(1).selectOption('rest'); await wait(250); v = await look(p); q = await rs(); ok('同一时间只有一项：改选日常支出，投资回到原来填的', near({ a:v.rg[0], b:v.rg[1], c:v.rg[2] }, { a:61780, b:9600, c:0 }) && q.kept === '固定支出:1500m,日常支出:700m*,投资:800m,旅行:6000y', [v.rg, q]);
  await perOf(1).selectOption('m'); await wait(250); v = await look(p); q = await rs(); ok('改回每月，原来填的还在', near({ a:v.rg[0], b:v.rg[1], c:v.rg[2] }, { a:32400, b:9600, c:29380 }) && q.kept === r0.kept && q.on === '' && await box.count() === 0, [v.rg, q]);

  /* ---- 预期年度涨幅：第一年照现在的，第二年起每年涨。涨 5%：到手 71,380、74,507.5、77,791.38，账户 13,000、13,650、14,332.5；花 32,400、投 9,600，年化 10%，三年后 171,868.72 ---- */
  const dl = p.locator('.tn-dlg'), openList = async () => { await p.locator('button', { hasText:/^存档.*▼$/ }).click(); await wait(250); }, shut = async () => { await dl.locator('button', { hasText:/^×$/ }).first().click(); await wait(200); }, box2 = p.locator('#tn-raise'), card = box2.locator('xpath=ancestor::label');
  const pays = async x => { await p.evaluate(x => window.__tnApp.setState({ incomes:x }), x); await wait(250); return look(p); }, raise = async x => { await act(p, 'V().onRaise(ev("' + x + '"));'); return look(p); };
  ok('薪资构成里有这一格，没填就是空的', await box2.inputValue() === '' && (await card.innerText()).replace(/\s/g, '') === '预期年度涨幅%' && v.up === null, await card.innerText()); await box2.fill('5'); await wait(250); v = await look(p);
  ok('在测算页填：今年的数不变，三年后跟着涨', near(v, { netY:71380, worth:84380, gain:51980, end:171868.72, grow:4407.34 }) && v.root.up === '5' && v.plan === 5948.33, v); ok('旁边写第 2 年是多少', /第 2 年薪资 \$105,000/.test(await card.innerText()), await card.innerText());
  /* 和每年都不涨比：到手多 3,127.5 + 6,411.38，账户多 650 + 1,332.5 */
  ok('累计下面写出其中涨薪多少', near(v, { up:11521.38 }) && await p.getByText('其中涨薪', { exact:true }).count() === 1, v.up); v = await ahead(1, 10); ok('只看一年就没有这一行', v.up === null && await p.getByText('其中涨薪', { exact:true }).count() === 0, v.up); await ahead(3, 10);
  await openList(); const col = dl.locator('input.tn-up'); ok('存档列表里是同一个数', await col.inputValue() === '5'); await col.fill('6'); await wait(200); ok('在列表里改，测算页跟着变', await box2.inputValue() === '6' && /第 2 年薪资 \$106,000/.test(await card.innerText()) && await dl.count() === 1, await card.innerText()); await col.fill('5'); await shut();
  await perOf(2).selectOption('rest'); await wait(250); v = await look(p); ok('「剩下的」也按涨了以后的到手算', near({ b:v.rg[1] }, { b:38980 }) && near(v, { end:186113.53, grow:18652.15, up:11521.38 }), [v.rg, v.end, v.grow, v.up]); await perOf(2).selectOption('m'); await wait(200);
  v = await pays(inc0.concat({ id:'b', name:'奖金', amount:10000, payout:'lump', rep:'yr' }, { id:'s', name:'签字费', amount:20000, payout:'lump', rep:'once' })); ok('每年都有的奖金跟着涨，一次性的只有第一年', near(v, { netY:92485, end:208116.55, up:12594.21 }), [v.netY, v.end, v.up]);
  v = await pays([{ id:'w', name:'时薪', payout:'hourly', rate:50, hpw:40, wpy:50 }]); ok('按时薪填的一样涨', near(v, { netY:71380, end:171868.72 }), [v.netY, v.end]); v = await pays(inc0);
  v = await raise(-20); const dn = await raise(-150); ok('填负数就每年降，最多降到没有', near(v, { end:117149.34, up:-43198 }) && near(dn, { netY:71380, end:-8412.66 }), [v.end, v.up, dn.end]); v = await raise('');
  ok('清掉就和没填一样，也没有多存东西', near(v, { end:160347.34 }) && v.up === null && !/第 2 年/.test(await card.innerText()) && await p.evaluate(() => !/"_k"/.test(JSON.stringify(window.__tnApp.snapshot()))), v.end);

  /* ---- 存档 ---- */
  await act(p, 'V().scAdd();'); v = await look(p); ok('另存一份：和当前一样，并切过去', v.rows === '默认,存档 1*' && near(v, { netY:71380, worth:84380, gain:51980 }) && v.root.n === 1, v);
  await act(p, 'V().incomes[0].onAmt(ev("150000")); V().onState(ev("CA")); V().onP401(ev("0")); V().scRows[1].onName(ev("涨薪"));'); v = await look(p);
  ok('改存档不动规划用的那份', v.root.inc === '100000' && v.root.st === 'TX' && v.plan === 5948.33 && v.rows === '默认,涨薪*', v.root); ok('页面按存档算', v.netY > 100000 && v.acct === 0 && v.list[1][0] === 150000 && v.list[1][4] === 'California' && v.list[0][0] === 100000, v);
  await act(p, 'V().rg.rows[0].onDel(); V().delRet();'); v = await look(p); ok('存档有自己的粗算', v.rgRows === '日常支出:700ms,投资:800mi,旅行:6000ys' && v.root.rough === 4, v);
  await p.evaluate(() => window.__tnApp.setState({ tab:'plan' })); await wait(300);
  ok('别的页面永远用规划用的那份', await p.evaluate(() => { const a = window.__tnApp, V = a.renderVals(); return Math.round(V.$x.bud.net * 100) / 100 === 5948.33 && V.incomes[0].amount === 100000 && V.showRet; }));
  await p.evaluate(() => window.__tnApp.setState({ tab:'income' })); await wait(300); v = await look(p); ok('回到测算页还是那份存档', v.rows === '默认,涨薪*' && v.acct === 0);
  await act(p, 'V().scRows[0].go();'); v = await look(p); ok('点回规划用的那份', v.rows === '默认*,涨薪' && near(v, { netY:71380, gain:51980 }), v);

  /* ---- 中国：在规划用的那份上选中国，另存成一份 ---- */
  await act(p, 'V().setCN();'); v = await look(p); ok('规划用的那份不变，多一份中国', v.rows === '默认,涨薪,中国*' && !v.us && v.root.at === undefined && v.root.inc === '100000' && v.plan === 5948.33 && v.rgRows === '', v);
  await act(p, 'const c = V().cn; c.onWage(ev("20000")); V().rg.addSpend(); await 0; const r = V().rg.rows[0]; r.onName(ev("房租")); r.onAmt(ev("5000"));'); v = await look(p);
  ok('中国的数是人民币', v.sym === '¥' && near(v, { netY:175887.6, netM:14657.3, acct:57600, worth:233487.6, gain:173487.6 }) && v.list[2][4] === '北京', v);
  await act(p, 'V().setUS();'); v = await look(p); ok('同一份切回美国：各记各的粗算', v.us && v.sym === '$' && v.rgRows === '固定支出:1500ms,日常支出:700ms,投资:800mi,旅行:6000ys', v.rgRows);
  await act(p, 'V().setCN();'); v = await look(p); ok('再切回中国，填过的还在', near(v, { netY:175887.6 }) && v.rgRows === '房租:5000ms' && v.root.n === 2, v);
  await act(p, 'V().rg.addInvest(); await 0; V().rg.rows[1].setRest();'); v = await look(p); ok('中国的也能选「剩下的」', near({ a:v.rg[0], b:v.rg[1], c:v.rg[2] }, { a:60000, b:115887.6, c:0 }) && near(v, { gain:173487.6 }), v); await act(p, 'V().rg.rows[1].onDel();'); v = await look(p); ok('删掉那一项就回去了', v.rgRows === '房租:5000ms' && near({ c:v.rg[2] }, { c:115887.6 }), v);
  /* 涨 10%，三年到手 175,887.6、192,571.2、208,939.2，公积金 57,600、63,360、69,696；每年花 60,000 */
  await act(p, 'V().rg.onYrs(ev("3"));'); await box2.fill('10'); await wait(250); v = await look(p); const note2 = () => p.evaluate(() => window.__tnApp.renderVals().cn.onceNotes.map(x => x.t).join());
  ok('中国的涨幅：今年不变，往后推照涨', near(v, { netY:175887.6, acct:57600, end:588054, up:67591.2 }) && await note2() === '第 2 年月薪 ¥22,000' && v.root.up === '', [v, await note2()]);
  await p.locator('#tn-cnavg').fill('3'); await wait(250); v = await look(p); ok('均摊到 3 年：每个数都是涨了以后平均的', near(v, { netY:192466, acct:63552, netM:16038.83, worth:256018, gain:196018, end:588054 }), v);
  ok('各月也是平均的，算式还是第一年的', await p.evaluate(() => { const V = window.__tnApp.renderVals(), n = t => +t.replace(/[^0-9.]/g, ''), M = V.cn.months; return [V.netMoNote, Math.round(M.reduce((a, m) => a + n(m.fNet), 0)), V.cn.siNote.split('，')[1], V.cn.hfNote.split(' / ')[0]].join(' | '); }) === '1 月 ¥16,735.71 · 12 月 ¥15,411.60 | 192466 | 每月共 ¥2,103 | 公积金 12% × ¥20,000 = ¥2,400', await p.evaluate(() => { const V = window.__tnApp.renderVals(); return [V.netMoNote, V.cn.siNote, V.cn.hfNote]; }));
  await p.locator('#tn-cnavg').fill(''); await raise(''); await act(p, 'V().rg.onYrs(ev(""));'); v = await look(p); ok('清掉涨幅就回去了', near(v, { netY:175887.6, acct:57600 }) && v.end === null && await box2.inputValue() === '' && await note2() === '', v);
  /* ---- 中国：页面上加补贴、股权切成美元 ---- */
  const cv = d => d.evaluate(() => { const a = window.__tnApp, c = a.renderVals().cn, x = a.state.scens.find(q => q.id === a.state.scView) || {}, q = (x.d || {}).cn || {}; return { note:c.subNote, names:c.subs.map(r => r.name + ':' + r.amt + r.per + r.tax).join(), once:c.onceNotes.map(z => z.t).join(' | '), shown:String(c.rsu), sym:c.rsuS, rsu:q.rsu, usd:q.rsuUsd, fx:q.rsuFx, cur:q.rsuCur, kept:(q.subs || []).map(z => z.k + (z.name == null ? '' : '=' + z.name)).join() }; });
  const add = p.locator('#tn-subadd'), last = i => add.locator('xpath=preceding-sibling::div[1]').locator('input').nth(i); let c;
  await add.selectOption('meal'); await wait(200); await last(1).fill('1000'); await add.selectOption('talent'); await wait(200); await last(1).fill('30000'); await add.selectOption('baby'); await wait(250); c = await cv(p);
  ok('从列表里加补贴：名字、按月按年、怎么计税先填好', c.names === '餐补:1000mw,人才补贴:30000yo,育儿补贴:3600yn' && await add.inputValue() === '', c); ok('写出一年多少、个税、到手', c.note === '一年 ¥45,600 · 个税 ¥7,200 · 到手 ¥38,400', c.note);
  v = await look(p); ok('到手跟着变', near(v, { netY:184257.6 + 24000 + 3600, netM:15354.8 }), v);
  await last(0).fill('园区补贴'); await wait(200); await p.evaluate(() => window.__tnApp.setState({ lang:'en' })); await wait(200); c = await cv(p);
  ok('没改过的名字跟着语言走，改过的不动', c.names === 'Meal allowance:1000mw,Talent subsidy:30000yo,园区补贴:3600yn' && c.kept === 'meal,talent,baby=园区补贴', c); await p.evaluate(() => window.__tnApp.setState({ lang:'zh' })); await wait(200);
  const usd = p.getByRole('button', { name:'美元', exact:true }), rsu = usd.locator('xpath=ancestor::div[2]').locator('input'); await rsu.fill('42000'); await usd.click(); await wait(250); c = await cv(p);
  ok('切成美元：数不动，提醒缺汇率', c.shown === '42000' && c.sym === '$' && c.usd === '42000' && c.rsu === '' && /缺汇率/.test(c.once), c);
  await p.locator('#tn-rsufx').fill('7.05'); await wait(250); c = await cv(p); ok('填上汇率就算进去', /\$42,000 × 7.05 = ¥296,100 · 单独计税 · 个税 ¥42,300/.test(c.once), c.once); ok('折好的人民币也存着，没更新的设备照它算', c.rsu === '296100' && c.cur === 'usd', c);
  await p.getByRole('button', { name:'人民币', exact:true }).click(); await wait(250); c = await cv(p); ok('切回人民币：还是原来填的数', c.shown === '42000' && c.sym === '¥' && c.rsu === '42000' && /单独计税 · 个税 ¥1,680/.test(c.once), c);
  await rsu.fill(''); await act(p, 'V().cn.subs.forEach(r => r.onDel());'); v = await look(p); ok('都删掉就回到原来的数', near(v, { netY:175887.6, netM:14657.3 }), v);
  /* 一次性：第一年多出 217,691.2 − 60,000 + 57,600，后两年还是 175,887.6 − 60,000 + 57,600 */
  await add.selectOption('settle'); await wait(200); await last(1).fill('50000'); await act(p, 'V().rg.onYrs(ev("3"));'); c = await cv(p); v = await look(p);
  ok('安家费默认是一次性，到手只算一次', c.names === '安家费:50000ow' && near(v, { netY:217691.2, netM:14657.3, gain:215291.2 }) && await p.evaluate(() => window.__tnApp.renderVals().cn.months.slice(12).map(r => r.name + r.fTax + r.fNet).join()) === '一次性补贴¥8,196.40¥41,803.60', [c.names, v]);
  ok('粗算往后推三年，一次性的不重复算', near(v, { end:562266.4 }), v.end);
  await act(p, 'V().cn.onExtra(ev("10000"));'); v = await look(p); ok('它让别的收入多缴的税也只算第一年', near(v, { netY:225691.2, end:588266.4 }), [v.netY, v.end]); await act(p, 'V().cn.onExtra(ev(""));');
  const per = add.locator('xpath=preceding-sibling::div[1]').locator('select').nth(1), kept = () => p.evaluate(() => { const a = window.__tnApp, r = a.state.scens.find(q => q.id === a.state.scView).d.cn.subs[0]; return r.per + ('once' in r ? r.once : ''); }), was1 = await kept();
  await per.selectOption('y'); await wait(200); v = await look(p); const was2 = await kept(); await per.selectOption('o'); await wait(200);
  ok('改成每年就每年都算，再改回一次性', was1 === 'ytrue' && was2 === 'y' && await kept() === 'ytrue' && near(v, { netY:217691.2, end:645873.6 }), [was1, was2, v.end]);
  await act(p, 'V().cn.subs[0].onDel(); V().rg.onYrs(ev(""));');

  /* ---- 中国：不是现金的补贴 ---- */
  await add.selectOption('car'); await wait(200); await last(1).fill('24000'); await wait(200); c = await cv(p); v = await look(p);
  const how = p.getByLabel('现金还是非现金'), ncKept = () => p.evaluate(() => { const a = window.__tnApp, r = a.state.scens.find(q => q.id === a.state.scView).d.cn.subs[0]; return 'nc' in r ? r.nc : null; }), worthN = () => p.evaluate(() => { const V = window.__tnApp.renderVals(); return V.worthNote + '|' + V.cn.rows.slice(-2).map(r => r.k + r.y).join(); });
  ok('购车补贴默认一次性、非现金', c.names === '购车补贴:24000ow' && await how.inputValue() === '1' && await ncKept() === true, [c.names, await ncKept()]);
  ok('到手只少掉税，价值算进资产净值，粗算不算它', near(v, { netY:172891.2, netM:14657.3, worth:254491.2, gain:170491.2 }) && v.list[2][2] === 254491.2, v);
  ok('写明非现金多少', c.note === '一年 ¥24,000 · 个税 ¥2,996.40 · 到手 -¥2,996.40 · 非现金 ¥24,000' && await worthN() === '一年 · 到手现金 + 进入账户 + 非现金补贴 ¥24,000|非现金的补贴¥24,000,到手现金¥172,891.20', [c.note, await worthN()]);
  await how.selectOption(''); await wait(250); v = await look(p); ok('改成现金：到手多 2.4 万，资产净值不变', near(v, { netY:196891.2, worth:254491.2 }) && await ncKept() === null && !/非现金/.test(await worthN()), v);
  await how.selectOption('1'); await wait(200); ok('再改回来', await ncKept() === true && near(await look(p), { netY:172891.2 })); await act(p, 'V().cn.subs[0].onDel();');

  /* ---- 中国：发几年、分几年、均摊 ---- */
  await add.selectOption('talent'); await wait(200); await last(1).fill('5000'); await per.selectOption('s'); await wait(200); ok('选「发几年」先写上每年 1 笔、发 3 年', await last(0).inputValue() === '1' && await last(1).inputValue() === '3');
  await last(0).fill('2'); await last(1).fill('2'); await wait(200); c = await cv(p); v = await look(p);
  ok('写出每年几笔、一共多少', c.names === '人才补贴:5000so' && near(v, { netY:183887.6 }) && await p.evaluate(() => { const r = window.__tnApp.renderVals().cn.subs[0]; return r.sub + '|' + r.fTot; }) === '每年 2 笔 ¥5,000，发 2 年 · 按 20%|共 ¥20,000' && await p.locator('text=共 ¥20,000').count() === 1, [c.names, v.netY]);
  await rsu.fill('400000'); await p.getByLabel('股权怎么发').selectOption('4'); await act(p, 'V().cn.onExtra(ev("10000"));'); await p.getByLabel('其他现金怎么发').selectOption('1'); await wait(200); c = await cv(p); v = await look(p);
  ok('股权分 4 年、签字费一次性：先看第一年', near(v, { netY:285407.6 }) && c.once === '其他现金收入并入工资 · 个税 ¥1,000 | 股权激励 ¥400,000 ÷ 4 = ¥100,000 · 单独计税 · 个税 ¥7,480', [v.netY, c.once]);
  /* 五年各是 285,407.6、276,407.6、268,407.6 × 2、175,887.6，合计 1,274,518 */
  await act(p, 'V().rg.onYrs(ev("5"));'); await p.locator('#tn-cnavg').fill('5'); await wait(250); c = await cv(p); v = await look(p);
  ok('均摊到 5 年：到手、资产净值、粗算都是平均每年', near(v, { netY:254903.6, worth:312503.6, gain:252503.6, netM:14657.3 }) && v.list[2][4] === '北京 · 5 年平均', v); ok('5 年累计和逐年加起来一样', near(v, { end:1262518 }), v.end);
  ok('写明是平均，算式还是第一年的', await p.evaluate(() => { const V = window.__tnApp.renderVals(); return [V.netYrL, V.rg.gainL, V.worthNote].join() + V.cn.months.slice(12).map(r => r.name + r.fTax + r.fNet).join(); }) === '平均每年到手,平均每年多出,5 年平均每年 · 到手现金 + 进入账户按年的补贴¥800¥3,200,其他现金收入¥200¥1,800,股权激励¥5,984¥74,016' && /÷ 4 = ¥100,000/.test(c.once), c.once);
  await p.locator('#tn-cnavg').fill(''); await wait(200); v = await look(p); ok('清掉均摊就回到第一年，累计不受影响', near(v, { netY:285407.6, end:1262518 }) && v.list[2][4] === '北京', [v.netY, v.end]);
  await rsu.fill(''); await p.getByLabel('股权怎么发').selectOption(''); await p.getByLabel('其他现金怎么发').selectOption(''); await act(p, 'V().cn.onExtra(ev("")); V().cn.subs[0].onDel(); V().rg.onYrs(ev(""));'); v = await look(p); ok('都清掉，一分不差', near(v, { netY:175887.6, worth:233487.6 }), v);

  ok('中国的不能用于规划，美国的可以', await p.evaluate(() => { const a = window.__tnApp, R = a.renderVals().scRows, n = a.state.incomes[0].amount; a.scUse(R[2].id); return !R[2].canUse && R[1].canUse && !R[0].canUse && R[0].use && a.state.incomes[0].amount === n && a.state.scens.length === 2; }));
  await act(p, 'V().scRows[2].onDel({ stopPropagation() {} });'); ok('删除要点两次', (await look(p)).root.n === 2); await act(p, 'V().scRows[2].onDel({ stopPropagation() {} });'); v = await look(p); ok('删掉后回到规划用的那份', v.rows === '默认*,涨薪' && v.root.view === null, v);

  /* ---- 用于规划：存档和账本里的那份对调 ---- */
  await act(p, 'a.setState({ fileAs:"joint", spInc:"40000", raise:"3" }); V().scRows[1].onRaise(ev("6"));'); const was = await look(p);   /* 账本里的这份后来选了合报；存档是之前存的，里面没有这一项 */
  await act(p, 'V().openSc(); V().scRows[1].onUse({ stopPropagation() {} });'); v = await look(p);
  ok('存档换进账本，名字跟着走', v.rows === '涨薪*,默认' && v.root.inc === '150000' && v.root.st === 'CA' && +v.root.k401 === 0 && v.root.cur === '涨薪' && v.root.view === null && v.root.rough === 3 && v.root.up === '6', v.root);
  ok('规划从此按它算', v.plan === Math.round(v.netM * 100) / 100 && v.plan > 8000 && v.plan !== was.plan, [v.plan, v.netM, was.plan]);
  ok('存档里没有的那一项，写成没选过的样子', v.root.file === 'single' && v.root.sp === '', v.root);
  ok('原来那份收进存档，一样不少', await p.evaluate(() => { const x = window.__tnApp.state.scens[0], d = x.d; return x.name === '默认' && window.__tnApp.state.scens.length === 1 && d.incomes[0].amount === 100000 && d.stateId === 'TX' && d.pretax.t401 === 10 && d.fileAs === 'joint' && d.spInc === '40000' && d.raise === '3' && d.rough.rows.length === 4 && !('calcAt' in d); }));
  await p.evaluate(() => window.__tnApp.setState({ tab:'plan', scOpen:false })); await wait(300);
  ok('规划页用的是换进来的这份', await p.evaluate(p0 => { const a = window.__tnApp, V = a.renderVals(); return Math.round(V.$x.bud.net * 100) / 100 === p0 && V.incomes[0].amount === '150000'; }, v.plan));
  await p.evaluate(() => window.__tnApp.setState({ tab:'income' })); await wait(300);
  await act(p, 'V().scRows[1].onUse({ stopPropagation() {} });'); v = await look(p);
  ok('再换回来，和原来一模一样', v.rows === '默认*,涨薪' && v.root.inc === '100000' && v.root.st === 'TX' && v.root.k401 === 10 && v.root.file === 'joint' && v.root.sp === '40000' && v.root.up === '3' && v.root.rough === 4 && v.root.cur === '' && v.plan === was.plan && v.root.n === 1, [v.root, v.plan, was.plan]);
  await act(p, 'a.setState({ fileAs:"single", spInc:"" });');

  /* ---- 分币种：记账里有人民币时，测算页的数不变样 ---- */
  await act(p, 'a.setState({ entries:[{ id:"e1", date:"2026-12-02", env:"eat", amount:30, cur:"CNY" }, { id:"e2", date:"2026-12-03", env:"eat", amount:9 }], cvM:"split", cvB:"CNY" });'); v = await look(p);
  ok('以人民币为基准也照美元写', near(v, { netY:71380, worth:84380, gain:51980 }) && v.sym === '$' && v.pct === '45%,13%,41%' && v.list[1][0] === 150000, v);
  ok('有效税率不显示成 0', await p.evaluate(() => window.__tnApp.renderVals().fEff) === '18.6%', await p.evaluate(() => window.__tnApp.renderVals().fEff));
  await act(p, 'a.setState({ entries:[], cvM:null, cvB:null });');

  /* ---- 另一台设备：存档跟着同步，打开不乱写 ---- */
  await wait(4500); const k0 = M.commits.length, B = await M.device('手机', { key:'good', now:'2026-12-24T10:02:00-06:00', vp:{ width:440, height:894 }, mobile:true }), m = B.p; await B.open(); await wait(3000);
  ok('手机收到存档和粗算', await m.evaluate(() => { const s = window.__tnApp.state; return (s.scens || []).map(x => x.name).join() === '涨薪' && s.scens[0].d.incomes[0].amount === '150000' && (s.rough.rows || []).length === 4 && s.scCur === '' && s.raise === '3' && s.scens[0].d.raise === '6'; })); ok('手机打开只读不写', !M.commits.slice(k0).some(c => /^手机 /.test(c)), M.commits.slice(k0));
  await m.evaluate(() => window.__tnApp.setState({ mTab:'income', incView:'calc' })); await wait(400);
  { const sh = m.locator('#m-sheet'), row = m.locator('.m-page .m-row', { hasText:/^投资投资 · / }); await row.tap(); await wait(600); await sh.locator('button', { hasText:/^剩下的$/ }).tap(); await wait(300);
    ok('手机上也能选「剩下的」', /\$3,248\/月/.test((await sh.innerText()).replace(/\s/g, '')) && await sh.locator('input[type=number]').count() === 0 && /投资 · 剩下的/.test(await row.innerText()) && /\$38,980/.test(await row.innerText()), [await sh.innerText(), await row.innerText()]);
    await sh.locator('button', { hasText:/^每月$/ }).tap(); await wait(300); ok('手机上改回每月', await sh.locator('input[type=number]').inputValue() === '800' && /每月 \$800/.test(await row.innerText()), await row.innerText()); await m.evaluate(() => window.__tnApp.mClose()); await wait(500); }
  const sheet = m.locator('#m-sheet'), openSc = async () => { await m.locator('.m-page .m-link').first().tap(); await wait(600); };
  ok('页面上不再摆着存档列表', await m.locator('.m-page .m-row', { hasText:'涨薪' }).count() === 0); await openSc();
  ok('点开存档，列着两份', await sheet.locator('.m-row').count() === 2 && await sheet.locator('.m-btn.on').count() === 0); await sheet.locator('.m-row').nth(1).tap(); await wait(400);
  ok('点哪份看哪份，可以用于规划', await m.evaluate(() => !!window.__tnApp.state.scView) && await sheet.locator('.m-row').count() === 2 && await sheet.locator('.m-btn.on').count() === 1); await sheet.locator('.ok').tap(); await wait(400);
  const h1 = await m.locator('.m-page .m-card').first().locator('.m-num').innerText(); ok('页面按这份算', /^\$[\d,.]+$/.test(h1) && /涨薪/.test(await m.locator('.m-page .m-link').first().innerText()), h1);
  await m.locator('.m-new', { hasText:'支出' }).tap(); await wait(600); await m.keyboard.type('250'); await wait(200); await sheet.locator('input').nth(1).fill('健身'); await sheet.locator('.ok').tap(); await wait(500);
  ok('手机上加一项支出', await m.evaluate(() => { const s = window.__tnApp.state, r = s.scens[0].d.rough.rows; return r.length === 4 && r[3].name === '健身' && r[3].amt === '250' && s.rough.rows.length === 4; }));
  await openSc(); await sheet.getByLabel('预期年度涨幅').fill('4'); await wait(300); ok('手机上在名称下面填涨幅，改的是选中的那一份', await m.evaluate(() => { const s = window.__tnApp.state; return s.raise + '|' + s.scens[0].d.raise; }) === '3|4' && /第 2 年薪资 \$156,000/.test(await sheet.innerText()) && /年涨 3%/.test(await sheet.locator('.m-row').nth(0).innerText()) && /年涨 4%/.test(await sheet.locator('.m-row').nth(1).innerText()), await sheet.innerText());
  await sheet.locator('.ok').tap(); await wait(500); await m.locator('.m-page .m-row', { hasText:'薪资构成' }).tap(); await wait(600); const up1 = await sheet.getByLabel('预期年度涨幅').inputValue(); await sheet.getByLabel('预期年度涨幅').fill('4.5'); await wait(300);
  ok('手机上薪资里也有，是同一个数', up1 === '4' && /第 2 年薪资 \$156,750/.test(await sheet.innerText()) && await m.evaluate(() => window.__tnApp.state.scens[0].d.raise) === '4.5', [up1, await sheet.innerText()]); await sheet.getByLabel('预期年度涨幅').fill('4'); await sheet.locator('.ok').tap(); await wait(500); ok('收起来以后写在那一行下面', /年涨 4%/.test(await m.locator('.m-page .m-row', { hasText:'薪资构成' }).innerText())); await openSc();
  await sheet.locator('input').first().fill('涨薪后'); await sheet.locator('.ok').tap(); await wait(3500); await A.look(); await wait(2500);
  v = await look(p); ok('电脑收到手机改的', v.rows === '默认*,涨薪后' && await p.evaluate(() => { const d = window.__tnApp.state.scens[0].d; return d.rough.rows.length + '|' + d.raise; }) === '4|4', v.rows);
  await openSc(); await sheet.locator('.m-btn.on').tap(); await wait(500);
  ok('手机上点用于规划', await m.evaluate(() => { const s = window.__tnApp.state; return s.incomes[0].amount === '150000' && s.scCur === '涨薪后' && !s.scView && s.scens.map(x => x.name).join() === '默认'; }) && await sheet.locator('.m-btn.on').count() === 0);
  await sheet.locator('.ok').tap(); await wait(3500); await A.look(); await wait(2500); v = await look(p);
  ok('电脑上的规划也跟着换', v.rows === '涨薪后*,默认' && v.root.inc === '150000' && v.root.st === 'CA' && v.root.rough === 4 && v.plan > 8000, [v.rows, v.root, v.plan]);

  /* ---- 手机上的补贴和美元股权，电脑收得到 ---- */
  await m.evaluate(() => { const a = window.__tnApp, ev = v => ({ target:{ value:v } }); a.setState({ fxr:'7.05' }); a.renderVals().setCN(); a.renderVals().cn.onWage(ev('20000')); }); await wait(400);
  const plus = sheet.locator('select.m-new'); await m.locator('.m-page .m-row', { hasText:'补贴' }).tap(); await wait(600); await plus.selectOption('meal'); await wait(600); await m.keyboard.type('1000'); await wait(200); await sheet.locator('.ok').tap(); await wait(500);
  await plus.selectOption('talent'); await wait(600); await m.keyboard.type('30000'); await wait(200); await sheet.locator('.ok').tap(); await wait(500); c = await cv(m);
  ok('手机上加两项补贴，列表里看得到', c.names === '餐补:1000mw,人才补贴:30000yo' && await sheet.locator('.m-row').count() === 2 && /个税 ¥7,200/.test(await sheet.innerText()), c);
  await sheet.locator('.m-row').nth(1).tap(); await wait(500); await sheet.locator('.m-seg button', { hasText:'免税' }).tap(); await wait(300); c = await cv(m); ok('点开一项改计税方式', c.names === '餐补:1000mw,人才补贴:30000yn', c.names);
  await sheet.locator('.m-btn.red').tap(); await wait(200); await sheet.locator('.m-btn.red2').tap(); await wait(500); c = await cv(m); ok('点两次删掉一项，回到列表', c.names === '餐补:1000mw' && await sheet.locator('.m-row').count() === 1, c.names);
  await plus.selectOption('settle'); await wait(600); await m.keyboard.type('50000'); await wait(200); const seg = sheet.locator('.m-seg').first(), on1 = await seg.locator('.on').innerText(); await seg.locator('button', { hasText:'每年' }).tap(); await wait(200); const mid = (await cv(m)).names; await seg.locator('button', { hasText:'一次性' }).tap(); await wait(200); await sheet.locator('.ok').tap(); await wait(500); c = await cv(m);
  ok('手机上加一项一次性的，几档能切', on1 === '一次性' && mid === '餐补:1000mw,安家费:50000yw' && c.names === '餐补:1000mw,安家费:50000ow' && /一次性 ¥50,000 · 并入工资/.test(await sheet.innerText()), [on1, mid, c.names]);
  await plus.selectOption('fest'); await wait(600); await m.keyboard.type('1000'); await wait(200); await seg.locator('button', { hasText:'发几年' }).tap(); await wait(200); await sheet.locator('input').nth(2).fill('3'); await sheet.locator('input').nth(3).fill('2'); await wait(200); await sheet.locator('.ok').tap(); await wait(500);
  ok('手机上加一项发几年的', /每年 3 笔 ¥1,000，发 2 年 · 并入工资/.test(await sheet.innerText()), await sheet.innerText());
  await plus.selectOption('car'); await wait(600); await m.keyboard.type('24000'); await wait(200); const cash = sheet.locator('.m-seg').last(), on2 = await cash.locator('.on').innerText(); await cash.locator('button', { hasText:/^现金$/ }).tap(); await wait(200); const mid2 = (await cv(m)).note; await cash.locator('button', { hasText:'非现金' }).tap(); await wait(200); await sheet.locator('.ok').tap(); await wait(500);
  ok('手机上加一项非现金的，能切', on2 === '非现金' && !/非现金/.test(mid2) && /一次性 ¥24,000 · 并入工资 · 非现金/.test(await sheet.innerText()) && /非现金 ¥24,000/.test(await sheet.innerText()), [on2, mid2, await sheet.innerText()]); await sheet.locator('.ok').tap(); await wait(500);
  ok('手机上资产净值下面写含多少', /含非现金补贴 ¥24,000/.test(await m.locator('.m-page .m-card').first().innerText()));
  await m.locator('.m-page .m-row', { hasText:'薪资' }).tap(); await wait(600); await sheet.locator('.m-cur').tap(); await wait(300); await sheet.locator('input').nth(2).fill('42000'); await wait(300); c = await cv(m);
  ok('手机上切成美元，汇率先用币种里填过的', c.fx === '7.05' && c.rsu === '296100' && c.usd === '42000', c);
  await sheet.locator('select').nth(1).selectOption('4'); await wait(200); ok('手机上股权分 4 年', /\$42,000 × 7.05 ÷ 4 = ¥74,025 · 单独计税 · 个税 ¥4,882.50/.test(await sheet.innerText()), await sheet.innerText()); await sheet.locator('.ok').tap(); await wait(500);
  await m.locator('.m-page .m-card').first().locator('input').fill('2'); await wait(300); ok('手机上均摊到 2 年', /平均每年到手/.test(await m.locator('.m-page .m-card').first().innerText())); await wait(3500); await A.look(); await wait(2500);
  /* 餐补 1,200；过节费 3,000 × 10% = 300；安家费和购车补贴叠在 138,264 上面：212,264 × 20% − 16,920 − 11,306.4 = 14,226.4 */
  ok('电脑收到补贴和美元股权，算出来一样', await p.evaluate(() => { const a = window.__tnApp, x = a.state.scens.find(q => (q.d || {}).calcAt === 'cn'), c = x && a.cnCalc(x.d.cn); return !!c && c.rsuAll === 296100 && c.rsu === 74025 && c.tR === 4882.5 && Math.abs(c.tS - 15726.4) < .006 && Math.abs(c.tSo - 14226.4) < .006 && c.nc === 24000 && x.d.cn.subs.length === 4 && a.cnAvg(x.d.cn).N === 2; }));
  ok('清空全部也清掉存档', await p.evaluate(() => { const a = window.__tnApp; a.setState({ wipe:{ scope:'all' } }); a.doWipe(); const s = a.state; return s.scens.length === 0 && (s.rough.rows || []).length === 0 && !s.scView && s.scCur === '' && s.raise === ''; }));
  ok('没有报错', !A.bad().length && !B.bad().length, [...A.bad(), ...B.bad()].slice(0, 6)); await M.done(); console.log(bad ? bad + ' 项没过' : '全部通过'); process.exit(bad ? 1 : 0);
})().catch(async e => { console.log('CRASH', e.stack.slice(0, 900)); await M.done(); process.exit(1); });
