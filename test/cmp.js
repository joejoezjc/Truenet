// 存档对比：折成同一种钱、按同样的年数，和基准差多少，开多少才打平。数字全是编的，期望值是手算的。node test/cmp.js
const M = require('./ghmock.js'), wait = ms => new Promise(r => setTimeout(r, ms)); let bad = 0; const ok = (n, c, x) => { console.log((c ? 'PASS ' : 'FAIL ') + n, c ? '' : JSON.stringify(x)); if (!c) bad++; };
const PT = { mode:'pct', t401:10, roth:0, hsa:0, hsaEr:0, hsaFam:false, fsa:0, fsaDep:0, prem:0, matchRate:50, matchCap:6, vest:100, espp:0, esppDisc:15 };
const RG = (sp, iv) => ({ rows:[{ id:'r1', name:'房租', amt:sp, per:'m', kind:'spend' }].concat(iv ? [{ id:'r2', name:'指数', amt:iv, per:'m', kind:'invest' }] : []), yrs:'', ret:'6' });
const US = o => Object.assign({ calcAt:'us', stateId:'TX', statusId:'cit', treatyId:'none', fileAs:'single', hid:{}, pretax:PT, incomes:[{ id:'w', name:'工资', amount:100000, payout:'monthly' }, { id:'s', name:'签字费', amount:20000, payout:'lump', when:'2026-12' }] }, o);
const CN = (cn, o) => Object.assign({}, US(), { calcAt:'cn', cn:Object.assign({ city:'bj', wage:'20000', subs:[], rough:RG(5000) }, cn) }, o);
/* 默认：得州 10 万，401(k) 10%，签字费 2 万只有第一年有。工资的税 10,970 + 7,650，签字费的税 4,400 + 1,530；第一年到手 85,450，以后 71,380；进账户 13,000。
   华盛顿州 15 万：工资的税 21,134 + 11,475，签字费的税 4,800 + 1,530；第一年到手 116,061，以后 102,391；进账户 19,500。
   中国：北京月薪 2 万。到手 175,887.6，进账户 57,600，税和社保 35,312.4 */
const BASE = Object.assign({ firstRun:false, month:'2026-12', tab:'income', mTab:'income', incView:'calc', cvM:'split', cvC:'USD', cvB:'USD', entries:[], fixed:[], plans:[], lumps:[], rough:RG(1500, 800),
  scens:[{ id:'cn1', name:'北京', d:CN() }, { id:'us2', name:'华盛顿州', d:US({ stateId:'WA', incomes:[{ id:'w', name:'工资', amount:150000, payout:'monthly' }, { id:'s', name:'签字费', amount:20000, payout:'lump' }], rough:RG(1500, 800) }) }] }, US());
/* 对比表里的数：每行每份一个 [数, 差多少, 第二行] */
const look = p => p.evaluate(() => { const c = window.__tnApp.renderVals().cmp; if (!c) return null; const num = t => t == null || t === '' ? null : t === '—' ? '—' : +String(t).split(' · ')[0].replace('−', '-').replace(/[^0-9.-]/g, ''), o = { cols:c.cols.map(x => x.name).join(), n:c.nPh, noFx:c.noFx, mixed:c.mixed, cur:c.cur, ends:c.ePh, by:c.bys.map(b => b.id).join(), sym:c.rows[0].cells.map(x => x.v[0]).join('') };
  c.rows.forEach(r => { o[r.id] = r.cells.map(x => num(x.v)); o[r.id + 'D'] = r.cells.map(x => r.id === 'even' ? x.d2 : x.d ? num(x.d) || x.d : ''); }); return o; });
const cmp = (p, o) => p.evaluate(o => window.__tnApp.setState({ cmp:o }), o).then(() => wait(120));
(async () => {
  const A = await M.device('电脑', { key:'good', now:'2026-12-24T10:00:00-06:00', vp:{ width:1440, height:1200 } }), p = A.p; p.setDefaultTimeout(8000); await A.open(); await wait(900);
  const set = o => p.evaluate(o => window.__tnApp.setState(o), o).then(() => wait(250)), dlg = p.locator('.tn-dlg'); let v;
  const has = (n, v, want) => { const ks = Object.keys(want); ok(n, !!v && ks.every(k => JSON.stringify(v[k]) === JSON.stringify(want[k])), v && ks.map(k => k + ' ' + JSON.stringify(v[k]) + ' 应为 ' + JSON.stringify(want[k]))); };
  await set(Object.assign({}, BASE, { scens:[] })); await p.locator('button', { hasText:/^存档默认▼$/ }).click(); await wait(250); ok('只有一份时没有对比', await dlg.count() === 1 && await dlg.locator('button', { hasText:/^对比$/ }).count() === 0); await dlg.locator('button', { hasText:'×' }).first().click();
  await set(BASE); await p.locator('button', { hasText:/^存档默认▼$/ }).click(); await wait(250); await dlg.locator('button', { hasText:/^对比$/ }).click(); await wait(300); v = await look(p);

  /* ---- 缺汇率：各写各的币种，币种一样的照样比 ---- */
  has('没填汇率：各写各的，不硬比', v, { cols:'默认,北京,华盛顿州', noFx:true, sym:'$¥$', worth:[98450, 233488, 135561], netYD:['', '', 30611], worthD:['', '', 37111] });
  ok('汇率那格标黄，光标已经在里面', await p.evaluate(() => { const e = document.getElementById('tn-cmpfx'); return document.activeElement === e && /amber/.test(e.style.borderColor); })); ok('没汇率就算不出打平', v.even[1] === '—' && v.even[2] !== '—', v.even);
  await p.keyboard.type('7'); await wait(300); v = await look(p);

  /* ---- 折成同一种钱 ---- */
  has('填了汇率：折成美元，和默认比', v, { noFx:false, cur:'USD', sym:'$$$', worth:[98450, 33355, 135561], worthD:['', -65095, 37111], netM:[5948, 2094, 8533], netY:[85450, 25127, 116061], acct:[13000, 8229, 19500], gross:[120000, 34286, 170000], tax:[24550, 5045, 38939], taxD:['', -19505, 14389] });
  has('粗算也一起比', v, { sp:[18000, 8571, 18000], spD:['', -9429, '一样'], iv:[9600, 0, 9600], left:[57850, 16555, 88461], gain:[80450, 24784, 117561] }); ok('汇率和币种那里是同一个', await p.evaluate(() => window.__tnApp.state.fxr) === '7');
  await dlg.locator('button', { hasText:/^¥$/ }).click(); await wait(200); v = await look(p); has('换成人民币看', v, { cur:'CNY', sym:'¥¥¥', worth:[689150, 233488, 948927], worthD:['', -455662, 259777] });

  /* ---- 谁当基准、看哪几份 ---- */
  await p.selectOption('#tn-cmpbase', 'cn1'); await wait(200); v = await look(p); has('换基准：它排第一，别的和它比', v, { cols:'北京,默认,华盛顿州', worth:[233488, 689150, 948927], worthD:['', 455662, 715439] });
  await dlg.locator('button', { hasText:/^华盛顿州$/ }).click(); await wait(200); v = await look(p); has('点掉一份就不看它', v, { cols:'北京,默认' }); await dlg.locator('button', { hasText:/^华盛顿州$/ }).click(); await wait(200);
  await cmp(p, { base:'us2', off:{ cn1:true } }); v = await look(p); has('都是美国的：不用汇率', v, { cols:'华盛顿州,默认', mixed:false, sym:'$$', worth:[135561, 98450] }); ok('也不问汇率', await p.locator('#tn-cmpfx').count() === 0);

  /* ---- 打平 ---- */
  await cmp(p, {}); v = await look(p); has('华盛顿州也不收工资税：开 10 万就打平', { even:v.even.filter((x, i) => i !== 1), evenD:v.evenD[2] }, { even:[100000, 100000], evenD:'−$50,000 · −33%' });
  const worth = w => p.evaluate(w => { const c = window.__tnApp.cnCalc({ city:'bj', wage:w }); return { worth:c.netY + c.acct, netY:c.netY, netM:c.netM, gain:c.netY + c.acct - 60000 }; }, w), W = v.even[1], t = [await worth(W), await worth(W - 1)];
  ok('北京要开的月薪：正好够，少一块就不够', t[0].worth >= 689150 && t[1].worth < 689150, [W, t]);
  await p.selectOption('#tn-cmpby', 'netM'); await wait(200); v = await look(p); { const a = v.even[1], x = [await worth(a), await worth(a - 1)], want = 71380 / 12 * 7; ok('按每月到手打平', x[0].netM >= want - .01 && x[1].netM < want, [a, x, want]); }
  await p.selectOption('#tn-cmpby', 'gain'); await wait(200); v = await look(p); { const a = v.even[1], x = [await worth(a), await worth(a - 1)], want = 80450 * 7; ok('按一年后多出打平：把花掉的也算进去', x[0].gain >= want - .01 && x[1].gain < want, [a, x, want]); }
  await cmp(p, { base:'cn1' }); v = await look(p); { const a = v.even[1], back = await p.evaluate(a => { const q = window.__tnApp, S = q.state, f = w => { q.state = Object.assign({}, S, { incomes:S.incomes.map(i => i.id === 'w' ? Object.assign({}, i, { amount:w }) : i) }); try { const m = q.model(); return m.netCash + m.intoAcct; } finally { q.state = S; } }; return [f(a), f(a - 1)]; }, a); ok('反过来：默认要开多少才和北京打平', back[0] >= 233487.6 / 7 && back[1] < 233487.6 / 7, [a, back]); }

  /* ---- 同样的年数 ---- */
  await cmp(p, {}); await p.fill('#tn-cmpn', '4'); await wait(250); v = await look(p);
  has('按 4 年平均：一次性的签字费只算第一年', v, { netM:[5948, 2094, 8533], netY:[74898, 25127, 105809], gross:[105000, 34286, 155000], tax:[20103, 5045, 34192], worth:[87898, 33355, 125309] }); /* 投资每月月底投 800、年化 6%，一个月一个月滚四年是 43139.06 */
  has('4 年后累计：投资平摊到每个月投、按年化 6%', v, { end:[284329, 99136, 433973] });
  /* 预期年度涨幅在表里填：默认 5%、北京 8%、华盛顿州 3%。每一年照涨了以后的工资算一遍，签字费只有第一年，再平均、再往后推 */
  const upOf = n => dlg.getByLabel(n + ' · 预期年度涨幅'); await upOf('默认').fill('5'); await upOf('北京').fill('8'); await upOf('华盛顿州').fill('3'); await wait(250); v = await look(p);
  ok('在对比表里填，各写进各的那一份', await p.evaluate(() => { const s = window.__tnApp.state; return [s.raise, s.scens[0].d.cn.raise, s.scens[0].d.raise, s.scens[1].d.raise].join(); }) === '5,8,,3');
  const page = p.locator('#tn-raise'); ok('测算页是同一个数，在哪边改都一样', await page.inputValue() === '5' && (await page.fill('9'), await wait(200), await upOf('默认').inputValue()) === '9'); await upOf('默认').fill('5'); await wait(200);
  has('平均的是涨了以后的', v, { netM:[6352, 2333, 8881], netY:[79747, 27998, 109992], acct:[14008, 9270, 20395], gross:[112753, 38624, 161886], tax:[22231, 5991, 36206], worth:[93755, 37268, 130387] }); has('累计也是', v, { end:[307759, 114787, 454287], ends:'4' });
  ok('打平也照涨了以后的算：华盛顿州起薪 103,024，北京月薪 58,140', JSON.stringify(v.even) === '[100000,58140,103024]', v.even);
  /* ---- 几年后累计：年数自己填，和按几年平均分开 ---- */
  await p.fill('#tn-cmpe', '6'); await wait(250); v = await look(p); has('累计看 6 年后，平均还是 4 年', v, { end:[484120, 189338, 700019], netY:[79747, 27998, 109992], ends:'4' }); ok('标签写着年后累计', await p.locator('#tn-cmpe').locator('xpath=..').innerText() === '年后累计');
  await set({ rough:RG(1500, 800) }); await set({ rough:Object.assign(RG(1500, 800), { yrs:'6' }) }); ok('和粗算卡片上的「6 年后累计」一样', await p.evaluate(() => { const V = window.__tnApp.renderVals(); return Math.round(+V.rg.fEnd.replace(/[^0-9.]/g, '')); }) === 484120); v = null;
  await cmp(p, {}); v = await look(p); has('只看一年：累计默认照粗算里填过的年数', v, { netY:[85450, 25127, 116061], ends:'6', end:[484120, 189338, 700019] }); await p.fill('#tn-cmpe', '1'); await wait(200); v = await look(p); has('填 1 就是一年后', v, { end:[80711, 24784, 117822] });
  await set({ rough:BASE.rough, scens:BASE.scens, raise:'' }); await cmp(p, { n:'4' });
  /* 「剩下的」：每年的到手减去花掉的 18000 都投进去，第一年 67450，以后每年 53380；账户 13000 × 4，投资一个月一个月滚、年化 6% */
  const REST = (sp, kind, o) => Object.assign({ rows:[{ id:'r1', name:'房租', amt:sp, per:'m', kind:'spend' }, { id:'r2', name:'剩', amt:'', per:'m', kind, rest:true }], yrs:'', ret:'6' }, o);
  await set({ rough:REST(1500, 'invest', { yrs:'4' }), scens:BASE.scens.map(x => x.id === 'cn1' ? Object.assign({}, x, { d:CN({ rough:REST(5000, 'spend') }) }) : x) }); v = await look(p);
  has('「剩下的」按各自的到手算', v, { sp:[18000, 25127, 18000], iv:[56898, 0, 9600], left:[0, 0, 78209], gain:[69898, 8229, 107309], end:[309085, 32914, 433973] });
  ok('和粗算卡片上的「4 年后累计」一样', await p.evaluate(() => { const V = window.__tnApp.renderVals(); return Math.round(+V.rg.fEnd.replace(/[^0-9.]/g, '')) === +V.cmp.rows.find(r => r.id === 'end').cells[0].v.replace(/[^0-9.]/g, ''); }));
  await p.selectOption('#tn-cmpby', 'gain'); await wait(300); v = await look(p); ok('剩下的都花掉，开多少都打不平', v.even[1] === '—' && v.even[2] !== '—', v.even); await p.selectOption('#tn-cmpby', 'worth'); await set({ rough:BASE.rough, scens:BASE.scens });
  await set({ incomes:BASE.incomes.map(i => i.id === 's' ? Object.assign({}, i, { rep:'yr' }) : i) }); v = await look(p); has('改成每年都有，4 年平均就不变', v, { netY:[85450, 25127, 105809] }); await set({ incomes:BASE.incomes });
  await set({ cmp:{}, scens:BASE.scens.map(x => x.id === 'cn1' ? Object.assign({}, x, { d:CN({ avg:'3', subs:[{ id:'k', k:'settle', amt:'50000', per:'y', once:true, tax:'w' }] }) }) : x) }); v = await look(p);
  /* 安家费 5 万第一年多到手 41,803.6，三年平均 13,934.53；默认那份三年平均 (85,450 + 71,380 × 2) ÷ 3 */
  has('没填年数就照中国那份填过的均摊', v, { n:'3', netY:[76070, 27117, 106948] }); await p.fill('#tn-cmpn', '1'); await wait(200); v = await look(p); has('自己填 1 就只看第一年', v, { netY:[85450, 31099, 116061], ends:'1' });

  /* ---- 汇率：没填过就借中国那份股权里的；怎么看币种都不影响 ---- */
  await set({ cmp:{}, fxr:'', scens:BASE.scens.map(x => x.id === 'cn1' ? Object.assign({}, x, { d:CN({ rsuCur:'usd', rsuUsd:'', rsuFx:'7' }) }) : x) }); v = await look(p); has('借股权那格的汇率', v, { noFx:false, worth:[98450, 33355, 135561] }); ok('借来的写成灰字，不算填过', await p.evaluate(() => { const e = document.getElementById('tn-cmpfx'); return e.placeholder === '7' && e.value === '' && !window.__tnApp.state.fxr; }));
  await set(Object.assign({}, BASE, { fxr:'7', entries:[{ id:'y1', date:'2026-12-02', amount:10, cur:'CNY', env:'other' }] })); const all = {}; for (const [m, c] of [['split', 'USD'], ['split', 'CNY'], ['one', 'USD'], ['one', 'CNY'], ['sum', 'USD'], ['sum', 'CNY']]) { await set({ cvM:m, cvC:c, cvB:c, scOpen:true, scCmp:true }); all[m + c] = JSON.stringify(await look(p)); }
  ok('六种币种显示下，对比的数都一样', new Set(Object.values(all)).size === 1 && /98450,33355,135561/.test(all.oneCNY), all);
  await set({ cvM:'split', cvC:'USD', cvB:'USD', entries:[], scView:'cn1' }); v = await look(p); has('正在看别的存档也不影响', v, { cols:'默认,北京,华盛顿州', worth:[98450, 33355, 135561] }); await set({ scView:null });
  /* 2027 年的月份用 2027 年的税表：应税 93,400 → 1,280 + 4,707 + 9,102.5，加上 7,650 + 1,530 */
  await set({ month:'2027-01' }); v = await look(p); has('看 2027 年的月份，按 2027 年的税表比', v, { tax:[24270, 5045, 38580] }); await set({ month:'2026-12' });

  /* ---- 进出 ---- */
  await dlg.locator('button', { hasText:'‹ 存档' }).click(); await wait(200); ok('返回存档列表', await dlg.locator('input.sc-nm').count() === 3 && await look(p) === null); await dlg.locator('button', { hasText:/^对比$/ }).click(); await wait(200); await dlg.locator('button', { hasText:'×' }).first().click(); await wait(200);
  await p.locator('button', { hasText:/^存档默认▼$/ }).click(); await wait(200); ok('关掉再打开，先看到列表', await dlg.locator('input.sc-nm').count() === 3); await dlg.locator('button', { hasText:'×' }).first().click();
  ok('挑的这些不存盘', await p.evaluate(() => { const s = window.__tnApp.snapshot(); return !('cmp' in s) && !('scCmp' in s); }));
  /* 单笔的可以在测算页上选每年还是一次性 */
  const rep = p.locator('select').filter({ has:p.locator('option[value="yr"]') }); ok('单笔收入旁边能选多久一次，默认一次性', await rep.count() === 1 && await rep.inputValue() === 'once'); await rep.selectOption('yr'); await wait(200); ok('选了每年就记下来', await p.evaluate(() => window.__tnApp.state.incomes[1].rep) === 'yr');
  await set({ lang:'en', scens:BASE.scens.map((x, i) => Object.assign({}, x, { name:['Beijing', 'WA'][i] })), scOpen:true, scCmp:true }); ok('英文里没有中文', !/[\u4e00-\u9fff]/.test(await dlg.innerText()) && /Compare scenarios/.test(await dlg.innerText()), (await dlg.innerText()).match(/[^\n]*[\u4e00-\u9fff][^\n]*/g)); await set({ lang:'zh', scOpen:false, scens:BASE.scens }); v = null;

  /* ---- 手机 ---- */
  await wait(3500); const B = await M.device('手机', { vp:{ width:440, height:894 }, mobile:true, key:'good', now:'2026-12-24T10:05:00-06:00' }), m = B.p; m.setDefaultTimeout(8000); await B.open(); await wait(1500); await m.evaluate(() => window.__tnApp.setState({ mTab:'income', incView:'calc' })); await wait(400);
  const sheet = m.locator('#m-sheet'); await m.locator('.m-page .m-link', { hasText:'存档' }).tap(); await wait(500); await sheet.locator('button', { hasText:/^对比$/ }).tap(); await wait(500); v = await look(m); has('手机上一样（签字费已经改成每年）', v, { cols:'默认,北京,华盛顿州', worth:[98450, 33355, 135561] });
  ok('标题和表都在', /存档对比/.test(await sheet.innerText()) && /开多少才打平/.test(await sheet.innerText())); await sheet.locator('select').first().selectOption('us2'); await wait(300); await sheet.locator('.m-chip', { hasText:'北京' }).tap(); await wait(300); v = await look(m); has('手机上换基准、点掉一份', v, { cols:'华盛顿州,默认', mixed:false });
  await sheet.getByLabel('默认 · 预期年度涨幅').fill('5'); await sheet.getByLabel('看几年后').fill('2'); await wait(300); v = await look(m); ok('手机上也能在表里填涨幅和年数', v.end[1] === 166495 && await m.evaluate(() => window.__tnApp.state.raise) === '5', v.end);
  ok('没有横着撑出屏幕', await m.evaluate(() => document.documentElement.scrollWidth) === 440); await sheet.locator('.ok').tap(); await wait(400); ok('完成后回到存档列表', await sheet.locator('.m-row').count() === 3); await sheet.locator('.ok').tap(); await wait(300);
  await m.locator('.m-page .m-row', { hasText:'薪资构成' }).tap(); await wait(500); ok('手机上单笔收入也能选', /多久一次/.test(await sheet.innerText()) && await sheet.locator('select').filter({ has:m.locator('option[value="yr"]') }).inputValue() === 'yr');
  ok('没有报错', !A.bad().length && !B.bad().length, [...A.bad(), ...B.bad()].slice(0, 6)); await M.done(); console.log(bad ? bad + ' 项没过' : '全部通过'); process.exit(bad ? 1 : 0);
})().catch(async e => { console.log('CRASH', e.stack.slice(0, 900)); await M.done(); process.exit(1); });
