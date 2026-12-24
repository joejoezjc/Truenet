// node test/sync.js <种子文件夹>   种子：core.json、e-2026-11.json ……（不带真实数据进仓库）
const M = require('./ghmock.js'), fs = require('fs'); const SEED = process.argv[2]; const w = ms => new Promise(r => setTimeout(r, ms));
let fail = 0; const ok = (n, c, x) => { if (!c) fail++; console.log((c ? 'PASS ' : 'FAIL ') + n + (x !== undefined ? '  ' + JSON.stringify(x) : '')); };
const canon = v => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, canon(v[k])])) : v;
const all = () => { const o = {}; for (const f of M.files.keys()) if (f.startsWith('ledger/')) Object.assign(o, M.read(f).it); return JSON.stringify(canon(o)); };
const key = async (d, k) => { await d.p.fill('#tn-key-in', k); await d.p.click('#tn-key .go'); await w(900); };
const tap = async (d, s) => { for (const c of s) await d.p.locator('.m-key', { hasText:new RegExp('^\\s*' + c.replace('.', '\\.') + '\\s*$') }).first().click(); await d.p.locator('.m-go').click(); await w(200); const x = d.p.locator('[aria-label="关闭"]'); if (await x.count()) await x.first().click({ force:true }).catch(() => {}); };
const btn = (d, re) => d.p.evaluate(s => { const r = new RegExp(s); [...document.querySelectorAll('button')].find(b => r.test(b.getAttribute('aria-label') || '') || r.test(b.title || '') || r.test(b.innerText)).click(); }, re);
const wipe = async d => { await btn(d, '^清空$'); await w(300); await d.p.locator('button', { hasText:'清空全部数据' }).click(); await d.p.locator('.tn-dlg input').last().fill('清空'); await w(150); await d.p.locator('button', { hasText:/^确认清空$/ }).click(); await w(150); await d.p.locator('button', { hasText:/^再点一次$/ }).click(); };
(async () => {
  for (const f of fs.readdirSync(SEED)) M.write('ledger/' + f, fs.readFileSync(SEED + '/' + f, 'utf8'), 'seed'); const n0 = M.commits.length, c0 = all();
  // 连接页
  const A = await M.device('电脑', { now:'2026-12-23T19:00:00-06:00' }); await A.open(); ok('没有密钥先出连接页', await A.p.locator('#tn-key').count() === 1); await A.p.screenshot({ path:'/tmp/gh_key.png' });
  await key(A, 'nope'); ok('密钥不对', /不对/.test(await A.p.innerText('#tn-key .er'))); await key(A, 'other'); ok('打不开这个仓库', /打不开/.test(await A.p.innerText('#tn-key .er'))); await key(A, 'ro'); ok('只读的不行', /不能写入/.test(await A.p.innerText('#tn-key .er')));
  await key(A, 'good'); await w(1500); let a = await A.sum(); ok('连上就有账本', !(await A.p.locator('#tn-key').count()) && a.n === 246 && a.p === 22, a); ok('只读不写', M.commits.length === n0);
  await w(13000); ok('存了每周那份', M.files.has('backup/week.json') && M.read('backup/index.json').week.n === 246 && M.read('backup/week.json').entries.length === 246, M.commits.slice(n0)); ok('账本没动', all() === c0);
  // 手机
  const B = await M.device('手机', { vp:{ width:440, height:894 }, dpr:3, mobile:true, key:'good', now:'2026-12-23T19:01:00-06:00' }); await B.open(); await w(1500); let b = await B.sum(); ok('手机读到全部', b.n === 246 && b.t === a.t); await B.p.screenshot({ path:'/tmp/gh_phone.png' });
  let k = M.commits.length; await tap(B, '12.5'); await w(2600); ok('记一笔提交一次', M.commits.length === k + 1, M.commits.slice(k)); await w(15500); a = await A.sum(); ok('电脑自己收到', a.n === 247);
  // 两边同时改：合并，不丢
  k = M.commits.length; await btn(A, '④ 记账'); await w(300); await A.p.fill('input[placeholder="金额"]', '99'); await Promise.all([A.p.keyboard.press('Enter'), tap(B, '7')]); await w(6000); await A.look(); await B.look(); await w(3500); a = await A.sum(); b = await B.sum(); ok('同时记账都在', a.n === 249 && b.n === 249 && a.t === b.t, { a:a.n, b:b.n, c:M.commits.slice(k) });
  // 断网
  B.off = true; await tap(B, '3'); await tap(B, '4'); await w(3000); ok('断网先存本机', (await B.sum()).n === 251); await btn(A, '④ 记账'); await A.p.fill('input[placeholder="金额"]', '88'); await A.p.keyboard.press('Enter'); await w(2500); B.off = false; await B.look(); await w(20000); await A.look(); await w(2500); a = await A.sum(); b = await B.sum(); ok('联网后合并', a.n === 252 && b.n === 252 && a.t === b.t, { a:a.n, b:b.n });
  k = M.commits.length; await w(17000); ok('没事不提交', M.commits.length === k);
  // 清空、恢复
  const before = all(); await wipe(A); await w(6000); a = await A.sum(); ok('清空', a.n === 0 && a.p === 0 && M.read('backup/before.json').entries.length === 252); await B.look(); await w(2500); ok('手机也空', (await B.sum()).n === 0);
  await btn(A, '同步'); await w(900); await A.p.screenshot({ path:'/tmp/gh_dialog.png' }); { const r = A.p.locator('.tn-bak', { hasText:'清空前' }).locator('button'); await r.click(); await w(150); await r.click(); } await w(9000); a = await A.sum(); ok('恢复', a.n === 252 && all() === before, a); await A.p.locator('.tn-dlg button', { hasText:'×' }).first().click(); await B.look(); await w(3000); ok('手机也恢复', (await B.sum()).n === 252); ok('备份始终两个文件', [...M.files.keys()].filter(f => f.startsWith('backup/')).sort().join() === 'backup/before.json,backup/index.json,backup/week.json');
  // 密钥失效 → 换一个接着用
  delete M.keys.good; M.keys.good2 = 'rw'; await tap(B, '5'); await w(3500); ok('密钥失效出连接页', /失效/.test(await B.p.innerText('#tn-key .er'))); await B.p.screenshot({ path:'/tmp/gh_expired.png' }); await key(B, 'good2'); await w(9000); ok('换了密钥接着同步', M.read('ledger/e-2026-12.json') && (await B.sum()).n === 253 && Object.keys(JSON.parse(all())).filter(p => p[0] === 'e').length === 253);
  // 刷新不丢不写
  k = M.commits.length; await B.p.reload(); await B.p.waitForSelector('#tn-root'); await w(5000); ok('刷新不提交', M.commits.length === k && (await B.sum()).n === 253);
  ok('没有报错', !A.bad().length && !B.bad().length, [...A.bad(), ...B.bad()].slice(0, 6)); console.log('手机请求', B.reqs, '电脑请求', A.reqs); await M.done(); console.log(fail ? '有 ' + fail + ' 项没过' : '全部通过');
})().catch(async e => { console.log('CRASH', e.stack); await M.done(); process.exit(1); });
