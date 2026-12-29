// 到手测算里的税：单身、已婚合报、已婚分报，2026 和 2027 年的联邦税表。数字全是编的，期望值是照税表手算的。node test/tax.js
const M = require('./ghmock.js'), wait = ms => new Promise(r => setTimeout(r, ms)); let bad = 0; const ok = (n, c, x) => { console.log((c ? 'PASS ' : 'FAIL ') + n, c ? '' : JSON.stringify(x)); if (!c) bad++; };
const PT = { mode:'pct', t401:0, roth:0, hsa:0, hsaEr:0, hsaFam:false, fsa:0, fsaDep:0, prem:0, matchRate:0, matchCap:0, vest:100, espp:0, esppDisc:15 };
/* 换一组条件，直接用页面里的算法算：w 自己的年薪，y 配偶的年薪，b 奖金，s 另外要改的（month 不写就是 2026-12） */
const run = (p, o) => p.evaluate(([o, PT]) => { const a = window.__tnApp, S = a.state;
  a.state = Object.assign({}, S, { stateId:'TX', statusId:'cit', treatyId:'none', treatyAmt:0, customRate:5, customSd:0, fileAs:o.f || 'single', spInc:o.y == null ? '' : o.y, hid:{}, pretax:Object.assign({}, PT, o.pt), incomes:[{ id:'w', name:'w', amount:o.w, payout:'monthly' }].concat(o.b ? [{ id:'b', name:'b', amount:o.b, payout:'lump' }] : []) }, o.s);
  try { const m = a.model(), r = v => Math.round(v * 100) / 100; return { fed:r(m.fed), st:r(m.state), fica:r(m.fica), cap:[r(m.t401), r(m.hsa), r(m.fsaMed)].join(), me:m.vs && r(m.vs.me), both:m.vs && m.vs.both != null ? r(m.vs.both) : null, bonus:m.lumpTax.b && r(m.lumpTax.b.fed), net:r(m.netCashM * 12) }; } finally { a.state = S; } }, [o, PT]);
(async () => {
  const A = await M.device('电脑', { key:'good', now:'2026-12-24T10:00:00-06:00', vp:{ width:1440, height:1200 } }), p = A.p, err = []; p.on('pageerror', e => err.push(String(e))); await A.open(); await wait(900);
  const eq = async (n, o, want) => { const v = await run(p, o), k = Object.keys(want); ok(n, k.every(x => want[x] == null ? v[x] === want[x] : Math.abs(v[x] - want[x]) < .006), k.map(x => x + ' ' + v[x] + ' 应为 ' + want[x])); };

  /* 联邦 */
  await eq('单身 10 万', { w:100000 }, { fed:13170, st:0, fica:7650, me:null });
  await eq('合报，配偶没收入', { w:100000, f:'joint' }, { fed:7640, fica:7650, me:5530, both:null, net:84710 });
  await eq('合报，两人一样多：和单身一样', { w:100000, y:100000, f:'joint' }, { fed:13170, me:0, both:0 });
  await eq('合报，配偶 5 万：税按各自单身时的比例分', { w:100000, y:50000, f:'joint' }, { fed:11890.98, me:1279.02, both:1650 });
  await eq('合报，配偶挣得多：自己的税不会变多', { w:30000, y:150000, f:'joint' }, { fed:1191.21, me:228.79, both:4214 });
  await eq('分报 10 万和单身一样', { w:100000, f:'sep' }, { fed:13170, me:0, both:null });
  await eq('分报 50 万比单身多', { w:500000, f:'sep' }, { fed:140125.25, me:-2666 });
  await eq('奖金照两人的边际税率', { w:100000, y:50000, b:10000, f:'joint' }, { bonus:2200 });
  await eq('高收入附加的 Medicare：单身过 20 万', { w:300000 }, { fica:11439 + 4350 + 900 });
  await eq('合报看两人合计过 25 万的部分', { w:300000, f:'joint' }, { fica:11439 + 4350 + 450 });
  await eq('分报过 12.5 万', { w:300000, f:'sep' }, { fica:11439 + 4350 + 1575 });

  /* 非居民：单身没有标准扣除；分报一样；和公民、税务居民合报才有 */
  const F1 = { statusId:'f1_le5', treatyId:'cn' };
  await eq('F-1 单身', { w:100000, s:F1 }, { fed:15612, fica:0 });
  await eq('F-1 分报和单身一样', { w:100000, f:'sep', s:F1 }, { fed:15612, me:0 });
  await eq('F-1 合报', { w:100000, f:'joint', s:F1 }, { fed:7040, fica:0, me:8572 });

  /* 州 */
  const st = (id, more) => Object.assign({ stateId:id }, more);
  await eq('佐治亚 单身', { w:100000, s:st('GA') }, { st:4241.5 }); await eq('佐治亚 合报', { w:100000, f:'joint', s:st('GA') }, { st:3493, me:6278.5 }); await eq('佐治亚 分报', { w:100000, f:'sep', s:st('GA') }, { st:4241.5 });
  await eq('合报每档宽一倍：加州', { w:100000, f:'joint', s:st('CA') }, { st:229.12 + 628.04 + 1256.32 + 148.68 - 316 });
  await eq('合报另有税表：新泽西', { w:100000, f:'joint', s:st('NJ') }, { st:280 + 525 + 490 + 350 + 994.5 });
  await eq('分报另有税表：明尼苏达', { w:100000, f:'sep', s:st('MN') }, { st:1302.73 + 4103.8 });
  await eq('合报和单身同一张表：弗吉尼亚', { w:100000, f:'joint', s:st('VA') }, { st:60 + 60 + 600 + 3659.3 });
  await eq('夫妻各算各的更省：特拉华', { w:60000, y:60000, f:'joint', s:st('DE') }, { st:2653.13, both:0 });
  await eq('高收入收回低档的好处：纽约', { w:160000, s:st('NY') }, { st:8968 });
  await eq('自定义州税照填的算', { w:100000, f:'joint', s:st('CUSTOM', { customRate:5, customSd:10000 }) }, { st:4500 });

  /* 2027 年起换 2027 年的联邦税表，2026 年的月份照旧；没有的年份用离得最近的 */
  const Y = (m, more) => Object.assign({ month:m }, more), LIM = { mode:'amt', t401:90000, hsa:90000, fsa:90000 };
  await eq('2027 单身 10 万', { w:100000, s:Y('2027-01') }, { fed:1280 + 4707 + 6902.5, fica:7650 }); await eq('2027 合报', { w:100000, f:'joint', s:Y('2027-06') }, { fed:2560 + 4944, me:5385.5 });
  await eq('2027 单身进 37% 那档', { w:700000, s:Y('2027-01') }, { fed:199237.75 + 8149.25 }); await eq('2027 分报 50 万', { w:500000, f:'sep', s:Y('2027-01') }, { fed:138678, me:-2406.5 });
  await eq('2027 合报 100 万', { w:1000000, f:'joint', s:Y('2027-01') }, { fed:213290.5 + 64065.5 }); await eq('2027 社保基数', { w:300000, s:Y('2027-01') }, { fica:11922.6 + 4350 + 900 });
  await eq('2027 奖金的边际税率', { w:60000, b:20000, s:Y('2027-03') }, { bonus:1035 + 2502.5 }); await eq('州税还是同一张表', { w:100000, s:Y('2027-01', { stateId:'GA' }) }, { st:4241.5 });
  await eq('2025 年用最早的那份', { w:100000, s:Y('2025-11') }, { fed:13170 }); await eq('2030 年用最新的那份', { w:100000, s:Y('2030-01') }, { fed:12889.5 });
  const cap = async (m, f, want) => { const v = await run(p, { w:200000, pt:Object.assign({ hsaFam:f }, LIM), s:Y(m) }); ok(m + ' 的上限' + (f ? '（家庭 HSA）' : ''), v.cap === want, v.cap); };
  await cap('2026-12', false, '24500,4400,3400'); await cap('2026-12', true, '24500,8750,3400'); await cap('2027-01', false, '25500,4500,3500'); await cap('2027-01', true, '25500,9000,3500');
  /* 正看着 2026 年 12 月，往后推的 1 月按 2027 年的算；单笔入账按到账那个月 */
  const xy = await p.evaluate(([PT]) => { const a = window.__tnApp, S = a.state; a.state = Object.assign({}, S, { month:'2026-12', stateId:'TX', statusId:'cit', treatyId:'none', fileAs:'single', planBase:'net', planBaseBy:{}, planFixBy:{}, hid:{}, pretax:PT, incomes:[{ id:'w', name:'w', amount:100000, payout:'monthly' }, { id:'b', name:'b', amount:30000, payout:'lump', when:'2027-03' }] });
    try { const m = a.model(), r = v => Math.round(v * 100) / 100; return [m.netFor('2026-11') * 12, m.netFor('2026-12') * 12, m.netFor('2027-01') * 12, m.lumpAt('b', '2026-12').fed, m.lumpAt('b', '2027-03').fed].map(r); } finally { a.state = S; } }, [PT]);
  ok('跨年的月份各用各的税表', xy.join() === '79180,79180,79460.5,6764,6685.5', xy);

  /* 界面：选报税方式、填配偶薪资，都是真的操作 */
  await p.evaluate(([PT]) => window.__tnApp.setState({ firstRun:false, tab:'income', incView:'calc', stateId:'GA', statusId:'h1b', treatyId:'none', pretax:PT, incomes:[{ id:'w', name:'工资', amount:100000, payout:'monthly' }], dashOn:Object.assign({}, window.__tnApp.state.dashOn, { br:true }) }), [PT]); await wait(400);
  const V = (q, f) => q.evaluate('(' + f + ')(window.__tnApp.renderVals())'), rows = q => V(q, 'V => V.marRows.map(r => [r.k, r.y, r.m].join(" ")).join("; ")'), pick = q => q.locator('select').filter({ has:q.locator('option[value="joint"]') });
  ok('单身时不多出东西', await rows(p) === '' && !await p.locator('text=配偶税前薪资').count()); await pick(p).selectOption('joint'); await wait(300);
  ok('比单身少缴税', await rows(p) === '比单身少缴税 $6,278.50 $523.21', await rows(p)); await p.locator('input[placeholder="0"]').first().fill('50000'); await wait(300);
  ok('分开写自己和两人合计', /^比单身少缴税 · 自己 \$[\d,.]+ \$[\d,.]+; 比单身少缴税 · 两人合计 \$1,650 \$137\.50$/.test(await rows(p)), await rows(p)); ok('税档图照整份报税表画', /^两人联邦应税 \$117,800 · 边际档 22%/.test(await V(p, 'V => V.brNote')) && await V(p, 'V => V.brRows[1].range') === '$25k – $101k', [await V(p, 'V => V.brNote'), await V(p, 'V => V.brRows[1].range')]);
  await pick(p).selectOption('sep'); await wait(300); ok('分报没有配偶薪资', await rows(p) === '和单身缴税一样 $0 $0' && !await p.locator('text=配偶税前薪资').count(), await rows(p));
  await p.evaluate(() => window.__tnApp.setState({ statusId:'f1_le5' })); await wait(200); ok('非居民合报要看配偶身份', (await pick(p).locator('option').allInnerTexts()).join() === '单身,已婚合报（配偶为税务居民）,已婚分报'); await p.evaluate(() => window.__tnApp.setState({ statusId:'h1b' })); await pick(p).selectOption('joint'); await wait(200);
  await p.evaluate(() => window.__tnApp.setState({ lang:'en' })); await wait(300); ok('英文里没有中文', !/[\u4e00-\u9fff]/.test(await V(p, 'V => [V.marRows.map(r => r.k), V.fileList.map(r => r.label), V.statusShort, V.t.fileL, V.t.spL, V.brNote, V.healthNote].join()')) && /^Less tax than single · you /.test(await rows(p)), await rows(p)); await p.evaluate(() => window.__tnApp.setState({ lang:'zh' })); await wait(200);

  /* 币种：税都是美元，只看人民币时不出现 */
  await p.evaluate(() => window.__tnApp.setState({ cvM:'one', cvC:'CNY', entries:[{ id:'c1', date:'2026-12-02', amount:10, cur:'CNY', env:'other' }] })); await wait(300); ok('只看人民币时没有税', await rows(p) === '' && await V(p, 'V => V.fFed') === '¥0' && await V(p, 'V => String(V.spInc)') === '50000', [await rows(p), await V(p, 'V => V.fFed')]);
  await p.evaluate(() => window.__tnApp.setState({ cvM:'split', cvC:'CNY' })); await wait(300); ok('分币种时照样有', /两人合计 \$1,650 /.test(await rows(p)), await rows(p)); await p.evaluate(() => window.__tnApp.setState({ cvM:'split', cvC:'USD', entries:[] })); await wait(300);

  /* 存下来，手机上接着用。自动备份正好插在中间时会晚一点存，所以等到存进去为止，最多 8 秒 */
  for (let i = 0; i < 80 && (M.read('ledger/core.json') || { it:{} }).it['s/spInc'] !== '50000'; i++) await wait(100);
  const core = M.read('ledger/core.json'); ok('存进账本', core.it['s/fileAs'] === 'joint' && core.it['s/spInc'] === '50000', [core.it['s/fileAs'], core.it['s/spInc']]);
  const B = await M.device('手机', { vp:{ width:440, height:894 }, mobile:true, key:'good', now:'2026-12-24T10:05:00-06:00' }), m = B.p; m.on('pageerror', e => err.push(String(e))); await B.open(); await wait(1500); await m.evaluate(() => window.__tnApp.setState({ mTab:'income', incView:'calc' })); await wait(400);
  ok('手机上一样', await rows(m) === await rows(p) && /比单身少缴税 · 两人合计/.test(await m.locator('.m-tbl').first().innerText()), await rows(m)); ok('地区与身份那行写着已婚', /已婚合报/.test(await m.locator('.m-row:has-text("地区与身份")').innerText()));
  await m.locator('.m-row:has-text("地区与身份")').tap(); await wait(500); await pick(m).selectOption('single'); await wait(400); ok('手机上改回单身', await rows(m) === '' && await V(m, 'V => V.fFed') === '$13,170', [await rows(m), await V(m, 'V => V.fFed')]); await pick(m).selectOption('joint'); await wait(300); ok('配偶薪资还记着', await V(m, 'V => String(V.spInc)') === '50000');

  /* 全部清空回到单身；老数据没有这一项也当单身 */
  await p.evaluate(() => { const a = window.__tnApp; a.setState({ wipe:{ scope:'all' } }, () => a.doWipe()); }); await wait(500); ok('清空后是单身', await p.evaluate(() => { const s = window.__tnApp.state; return s.fileAs === 'single' && s.spInc === ''; }));
  await eq('老数据当单身', { w:100000, s:{ fileAs:undefined, spInc:undefined } }, { fed:13170, me:null });
  ok('页面没报错', !err.length, err.slice(0, 3)); console.log(bad ? bad + ' 项没过' : '全部通过'); process.exit(bad ? 1 : 0);
})();
