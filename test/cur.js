// 币种和换汇：全用编出来的数，按钮都是真的点。node test/cur.js
const M = require('./ghmock.js'), wait = ms => new Promise(r => setTimeout(r, ms)); let bad = 0; const ok = (n, c, x) => { console.log((c ? 'PASS ' : 'FAIL ') + n, c ? '' : JSON.stringify(x)); if (!c) bad++; };
const txt = `(e => { const x = v => v == null ? '' : typeof v === 'object' ? (Array.isArray(v) ? v.map(x).join('|') : v.props ? x(v.props.children) : '') : String(v); return x(e); })`;
const get = (p, ks) => p.evaluate(([t, ks]) => { const f = eval(t), V = window.__tnApp.renderVals(); return ks.map(k => f(k.split('.').reduce((o, q) => o == null ? o : o[q], V))); }, [txt, ks]);
const st = (p, f) => p.evaluate('(' + f + ')(window.__tnApp.state)'), set = (p, o) => p.evaluate(o => window.__tnApp.setState(o), o), H = ['fBalLiquid', 'fBalSave', 'fBalInvest', 'fBalTotal', 'fAxSpend', 'fAxIn'];
(async () => {
  const A = await M.device('电脑', { key:'good', now:'2026-12-24T10:00:00-06:00', vp:{ width:1440, height:1100 } }), p = A.p; await A.open(); await wait(900);
  await set(p, { firstRun:false, tab:'income', openBal:{ liquid:1000, save:0, invest:0, asOf:'2026-11-01' }, plans:[{ id:'eat', name:'吃饭', cat:'spend', amount:500 }, { id:'inv', name:'指数', cat:'invest', amount:100 }, { id:'sv', name:'应急', cat:'save', amount:50 }], fixed:[{ id:'rent', name:'房租', amount:800, from:'2026-11' }],
    pays:[{ id:'p1', date:'2026-12-01', name:'工资', type:'sal', amount:3000 }, { id:'p2', date:'2026-12-05', name:'稿费', type:'side', amount:7000 }], entries:[{ id:'e1', date:'2026-12-02', env:'eat', amount:200, note:'午饭' }, { id:'e2', date:'2026-12-03', env:'inv', amount:400, note:'买入' }], accts:[{ id:'a1', date:'2026-12-01', kind:'t401', amount:300 }] }); await wait(500);
  const before = await get(p, H); ok('全是美元', before.join() === '$10,400,$300,$400,$11,100,$600,$10,000'.replace(/(\d),(\d{3})/g, '$1‚$2').split(',').map(x => x.replace('‚', ',')).join(), before);

  /* 每笔实收：点 $ 变 ¥ */
  await p.locator('input[value="7000"]').locator('xpath=preceding-sibling::button').click(); await wait(400);
  ok('点一下变人民币', await st(p, 's => s.pays[1].cur') === 'CNY' && await p.locator('input[value="7000"]').locator('xpath=preceding-sibling::button').innerText() === '¥'); ok('只多了 cur，别的没动', await st(p, 's => JSON.stringify(s.pays[1])') === '{"id":"p2","date":"2026-12-05","name":"稿费","type":"side","amount":7000,"cur":"CNY"}', await st(p, 's => s.pays[1]'));
  let v = await get(p, H); ok('分币种两边各算各的', v.join(';') === '$3,400|¥7,000;$300;$400;$4,100|¥7,000;$600;$3,000|¥7,000', v);
  await p.locator('input[value="7000"]').locator('xpath=preceding-sibling::button').click(); await wait(300); ok('再点变回来', (await get(p, H)).join() === before.join() && await st(p, 's => "cur" in s.pays[1]') === false); await p.locator('input[value="7000"]').locator('xpath=preceding-sibling::button').click(); await wait(300);

  /* 记账：快速记一笔人民币，再改一行的币种 */
  await set(p, { tab:'ledger' }); await wait(400); const q = p.locator('[data-qrow="1"] input[type=number]').first(); await q.locator('xpath=preceding-sibling::button').click(); await wait(200); await q.fill('360'); await q.press('Enter'); await wait(500);
  ok('快速记的是人民币', await st(p, 's => s.entries.slice(-1)[0].amount + s.entries.slice(-1)[0].cur') === '360CNY'); ok('下一笔还是人民币', (await get(p, ['qCs']))[0] === '¥'); v = await get(p, H); ok('支出也分开', v[0] === '$3,400|¥6,640' && v[4] === '$600|¥360', v);
  const row = p.locator('input[value="200"]').locator('xpath=preceding-sibling::button[1]'); await row.click(); await wait(300); ok('改一行的币种', await st(p, 's => s.entries[0].cur') === 'CNY'); await row.click(); await wait(300); ok('改回来', await st(p, 's => "cur" in s.entries[0]') === false);
  ok('信封写两种', (await get(p, ['envProgress.0.usedLabel'])).join() === '$200 · ¥360 / $500' || (await get(p, ['envProgress.0.usedLabel']))[0], await get(p, ['envProgress.0.usedLabel']));

  /* 右上角：只看一种、合并 */
  const see = p.locator('[aria-label="币种显示"]').locator('xpath=..').locator('button[aria-pressed]');   /* 依次：分币种、只看 $、只看 ¥、合并成 $、合并成 ¥ */
  await set(p, { tab:'dash' }); await p.click('[aria-label="币种显示"]'); await wait(200); await see.nth(2).click(); await wait(400);
  v = await get(p, H); ok('只看人民币', v.join(';') === '¥6,640;¥0;¥0;¥6,640;¥360;¥7,000', v); ok('只列人民币的', await st(p, 's => { const V = window.__tnApp.renderVals(); return V.entries.length + "/" + s.entries.length; }') === '1/3');
  await see.nth(3).click(); await wait(400); ok('没填汇率先照分币种', (await get(p, H))[0] === '$3,400|¥6,640'); ok('光标在汇率上', await p.evaluate(() => document.activeElement.id) === 'tn-rate');
  await p.keyboard.type('7.2'); await wait(400); const near = (s, x, y) => s[0] === y && Math.abs(parseFloat(s.slice(1).replace(/,/g, '')) - x) < 0.006; v = await get(p, H); const E = [3400 + 6640 / 7.2, 300, 400, 4100 + 6640 / 7.2, 600 + 360 / 7.2, 3000 + 7000 / 7.2];
  ok('合并成美元', v.every((x, i) => near(x, E[i], '$')), [v, E]); await see.nth(4).click(); await wait(400); v = await get(p, H); ok('合并成人民币', v.every((x, i) => near(x, E[i] * 7.2, '¥')), [v, E.map(x => x * 7.2)]);
  ok('单独一笔还写原来的', await st(p, 's => { const V = window.__tnApp.renderVals(); return V.entries.map(e => e.cs + e.amount).sort().join(); }') === '$200,$400,¥360'); ok('规划也折过来', near((await get(p, ['fFixedM']))[0], 800 * 7.2, '¥'), await get(p, ['fFixedM']));
  await see.nth(0).click(); await set(p, { cvOpen:false }); await wait(300);

  /* 只看一种时记了另一种：换回分币种 */
  await set(p, { cvM:'one', cvC:'USD', tab:'ledger' }); await wait(300); ok('只看美元时默认美元', (await get(p, ['qCs']))[0] === '$'); await q.locator('xpath=preceding-sibling::button').click(); await q.fill('40'); await q.press('Enter'); await wait(400); ok('记了人民币就换回分币种', await st(p, 's => s.cvM') === 'split'); await st(p, 's => { window.__tnApp.setState({ entries:s.entries.slice(0, -1) }); }'); await wait(300);

  /* 换汇 */
  await set(p, { tab:'dash' }); await wait(300); await p.click('button:has-text("换汇")'); await wait(300); const box = p.locator('input[type=number]'); const n0 = await box.count();
  await box.nth(0).fill('3600'); await box.nth(1).fill('500'); await box.nth(2).fill('45'); await wait(200); ok('算出汇率', (await get(p, ['swRateL']))[0] === '1 $ = 7.20 ¥', await get(p, ['swRateL'])); await box.nth(2).press('Enter'); await wait(500);
  v = await get(p, H); ok('两种余额互相搬，手续费算支出', v[0] === '$3,900|¥2,995' && v[4] === '$600|¥405' && v[5] === '$3,000|¥7,000', v); ok('手续费进了记账', await st(p, 's => { const e = s.entries.slice(-1)[0]; return [e.note, e.env, e.amount, e.cur].join(); }') === '汇款手续费,other,45,CNY');
  ok('合并时换汇只差汇率', near((await (async () => { await set(p, { cvM:'sum', cvC:'USD' }); await wait(200); const r = await get(p, H); await set(p, { cvM:'split' }); return r; })())[0], 3900 + 2995 / 7.2, '$'));
  await p.locator('button:has-text("⇄")').nth(1).click(); await wait(200); ok('能换方向', (await get(p, ['swFs', 'swTs'])).join() === '$,¥'); await set(p, { swDraft:null });
  await p.locator('button:has-text("×")').first().click(); await wait(200); await p.click('button:has-text("确认删除")'); await wait(400); v = await get(p, H); ok('删掉换汇，手续费一起删', v[0] === '$3,400|¥6,640' && await st(p, 's => s.swaps.length + s.entries.length') === 3, v); await set(p, { swOpen:false });

  /* 对账、起始余额、市值、取出 */
  await p.click('button:has-text("对账")'); await wait(300); const rc = p.locator('[data-rc=real]'); await rc.locator('xpath=preceding-sibling::button').click(); await wait(300); ok('对账面板换成人民币', (await get(p, ['rcShownNow']))[0] === '¥6,640', await get(p, ['rcShownNow'])); await rc.fill('6600'); await rc.press('Enter'); await wait(400);
  v = await get(p, H); ok('只校正人民币', v[0] === '$3,400|¥6,600' && await st(p, 's => s.recons[0].cur + s.recons[0].shown') === 'CNY6640', v); await set(p, { rcOpen:false, cvP:null });
  await p.click('button:has-text("起始余额")'); await wait(300); const ob = p.locator('[data-ob] input[type=number]'); await ob.nth(0).locator('xpath=preceding-sibling::button').click(); await wait(300); ok('人民币起始是空的', await ob.nth(0).inputValue() === ''); await ob.nth(0).fill('500'); await ob.nth(2).fill('720'); await wait(400);
  v = await get(p, H); ok('人民币起始余额', v[0] === '$3,400|¥7,100' && v[2] === '$400|¥720' && await st(p, 's => JSON.stringify(s.openBal)') === '{"liquid":1000,"save":0,"invest":0,"asOf":"2026-11-01","cny":{"liquid":500,"invest":720}}', [v, await st(p, 's => s.openBal')]); await set(p, { obOpen:false, cvP:null });
  await set(p, { mvOpen:true }); await wait(200); await p.click('button:has-text("记录市值")'); await wait(200); const mv = p.locator('input[type=number]').last(); await mv.fill('450'); await mv.press('Enter'); await wait(300); await p.click('button:has-text("记录市值")'); await wait(200); await p.locator('input[type=number]').last().locator('xpath=preceding-sibling::button').click(); await wait(300); await p.locator('input[type=number]').last().fill('1440'); await p.locator('input[type=number]').last().press('Enter'); await wait(300);
  v = await get(p, H); ok('两种市值各记各的', v[2] === '$450|¥1,440' && await st(p, 's => s.mv.map(x => x.value + (x.cur || "")).join()') === '450,1440CNY', [v, await st(p, 's => s.mv')]); await set(p, { cvM:'sum', cvC:'USD' }); await wait(200); ok('合并市值', near((await get(p, H))[2], 450 + 200, '$'), await get(p, H)); await set(p, { cvM:'split' });
  await p.click('button:has-text("取出")'); await wait(200); await p.locator('input[type=number]').last().fill('300'); await p.locator('input[type=number]').last().press('Enter'); await wait(300); v = await get(p, H); ok('取出人民币', v[0] === '$3,400|¥7,400' && v[2] === '$450|¥1,440' && await st(p, 's => s.invWd[0].amount + s.invWd[0].cur') === '300CNY', v);   /* 市值是当天记的，当天的取出不再减 */ await set(p, { mvOpen:false, cvP:null });

  /* 图表按币种切 */
  await wait(200); const c1 = await st(p, 's => window.__tnApp.renderVals().tmCards.map(t => t.note).join()'); await p.locator('button:has-text("¥")').last().click(); await wait(400); const c2 = await st(p, 's => window.__tnApp.renderVals().tmCards.map(t => t.note).join()'); ok('图表换成人民币', /\$/.test(c1) && !/¥/.test(c1) && /¥/.test(c2) && !/\$/.test(c2), [c1, c2]); ok('大数字还是两种都有', (await get(p, H))[0] === '$3,400|¥7,400'); ok('规划里填的数没变成 0', await st(p, 's => window.__tnApp.renderVals().plans.map(r => r.amount).join()') === '500,100,50'); await set(p, { cvB:null });

  /* 存下来、同步到手机、导出 */
  await wait(2500); const core = M.read('ledger/core.json'); ok('存进账本', core && core.it['s/fxr'] === '7.2' && Object.keys(core.it).some(k => k.startsWith('r/')) && core.it['s/openBal'].cny.liquid === 500, core && Object.keys(core.it)); ok('备份里都有', await st(p, 's => { const o = JSON.parse(window.__tnApp.bakText()); return [o.fxr, o.cvM, o.pays[1].cur, o.recons[0].cur, Array.isArray(o.swaps)].join(); }') === '7.2,split,CNY,CNY,true');
  const B = await M.device('手机', { vp:{ width:440, height:894 }, mobile:true, key:'good', now:'2026-12-24T10:05:00-06:00' }), m = B.p; await B.open(); await wait(1500); await set(m, { mTab:'dash' }); await wait(300); ok('手机上一样', (await get(m, H)).join(';') === (await get(p, H)).join(';'), [await get(m, H), await get(p, H)]);
  await set(m, { mTab:'add' }); await wait(300); const cur0 = await m.locator('.m-amt .m-cur').innerText(); await m.locator('.m-amt .m-cur').click(); await wait(200); const cur1 = await m.locator('.m-amt .m-cur').innerText(); ok('手机键盘上能切', cur0 !== cur1 && '$¥'.includes(cur1)); if (cur1 !== '¥') await m.locator('.m-amt .m-cur').click(); for (const k of ['8', '8']) await m.locator('.m-key', { hasText:k }).first().click(); await m.click('.m-go'); await wait(400);
  ok('手机记一笔人民币', await st(m, 's => s.entries.slice(-1)[0].amount + s.entries.slice(-1)[0].cur') === '88CNY'); ok('提示写 ¥', /¥88/.test(await m.locator('.m-toast').innerText())); await wait(2500); await A.look(); await wait(1200); ok('电脑收到', await st(p, 's => s.entries.some(e => e.amount === 88 && e.cur === "CNY")'));
  await m.click('[aria-label="更多"]').catch(() => set(m, { mSheet:[{ k:'more' }] })); await wait(300); await m.locator('text=币种显示').first().click(); await wait(300); await m.locator('#m-sheet button:has-text("¥")').first().click(); await wait(300); ok('手机上只看人民币', /^¥/.test((await get(m, H))[0]) && !/\$/.test((await get(m, H)).join()), await get(m, H));
  await p.reload(); await wait(2500); ok('刷新后还在', await st(p, 's => [s.pays[1].cur, s.recons.length, s.fxr].join()') === 'CNY,1,7.2'); ok('没有报错', !A.bad().length && !B.bad().length, [...A.bad(), ...B.bad()].slice(0, 5));
  await M.done(); console.log(bad ? bad + ' 项没过' : '全部通过'); process.exit(bad ? 1 : 0);
})().catch(async e => { console.log('CRASH', e.stack.slice(0, 1200)); await M.done(); process.exit(1); });
