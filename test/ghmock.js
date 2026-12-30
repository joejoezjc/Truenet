// GitHub 的替身：内存里放一个仓库，支持这里用到的几个接口；每台「设备」是一个独立的浏览器环境
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = process.env.TN_DOCS || path.join(__dirname, '../docs'), API = 'https://api.github.com/repos/joejoezjc/truenet-data';
const T = { html:'text/html; charset=utf-8', js:'text/javascript; charset=utf-8', json:'application/json', png:'image/png', webmanifest:'application/manifest+json' };
const blobs = new Map(), files = new Map(), commits = []; const keys = { good:'rw', ro:'r' };
const sha = t => crypto.createHash('sha1').update('blob ' + Buffer.byteLength(t) + '\0').update(t).digest('hex');
const write = (p, t, msg, who) => { const s = sha(t); blobs.set(s, t); files.set(p, s); commits.push((who ? who + ' ' : '') + msg + ' | ' + p); return s; };
const read = p => files.has(p) ? JSON.parse(blobs.get(files.get(p))) : null;
const J = (status, o, h) => ({ status, headers:Object.assign({ 'access-control-allow-origin':'*', 'access-control-expose-headers':'ETag', 'content-type':'application/json' }, h || {}), body:o === null ? '' : typeof o === 'string' ? o : JSON.stringify(o) });
function api(req, who) {
  const u = new URL(req.url()), p = decodeURIComponent(u.pathname).replace('/repos/joejoezjc/truenet-data', ''), h = req.headers(), k = (h.authorization || '').replace('Bearer ', ''), m = req.method(), raw = /raw/.test(h.accept || '');
  if (!keys[k]) return J(k === 'other' ? 404 : 401, { message:'Bad credentials' });
  if (m !== 'GET' && keys[k] !== 'rw') return J(403, { message:'Resource not accessible by personal access token' });
  if (p === '') return J(200, { full_name:'joejoezjc/truenet-data' });
  if (p === '/git/blobs' && m === 'POST') return J(201, { sha:'x' });
  if (p.startsWith('/git/blobs/')) { const t = blobs.get(p.slice(11)); return t === undefined ? J(404, {}) : J(200, t); }
  const f = p.replace('/contents/', '');
  if (m === 'GET') {
    if (files.has(f)) return raw ? J(200, blobs.get(files.get(f))) : J(200, { path:f, sha:files.get(f) });
    const l = [...files.keys()].filter(x => x.startsWith(f + '/')).sort().map(x => ({ name:x.split('/').pop(), path:x, sha:files.get(x), type:'file' })); if (!l.length) return J(404, { message:'Not Found' });
    const tag = '"' + sha(JSON.stringify(l)) + '"'; return h['if-none-match'] === tag ? J(304, null, { etag:tag }) : J(200, l, { etag:tag }); }
  const b = JSON.parse(req.postData()), cur = files.get(f);
  if (cur && !b.sha) return J(422, { message:'"sha" wasn\'t supplied.' }); if (b.sha && b.sha !== cur) return J(409, { message:f + ' does not match ' + b.sha });
  if (m === 'DELETE') { files.delete(f); commits.push(who + ' ' + b.message + ' | ' + f); return J(200, {}); }
  const s = write(f, Buffer.from(b.content, 'base64').toString('utf8'), b.message, who); return J(200, { content:{ path:f, sha:s } });
}
let br = null, t0 = 0;
async function device(name, o) {
  o = o || {}; br = br || await chromium.launch({ executablePath:'/usr/bin/google-chrome', args:['--no-sandbox','--font-render-hinting=none','--disable-background-networking','--no-first-run'] });
  const ctx = await br.newContext({ viewport:o.vp || { width:1440, height:1000 }, deviceScaleFactor:o.dpr || 1, isMobile:!!o.mobile, hasTouch:!!o.mobile, colorScheme:'dark', locale:'zh-CN', timezoneId:'America/Chicago' });
  const errs = [], dev = { name, ctx, errs, off:false, reqs:0 };
  await ctx.route('**/*', async r => {
    const q = r.request(), u = q.url();
    if (u.startsWith(API)) { dev.reqs++; await new Promise(x => setTimeout(x, 60 + Math.random() * 90)); if (dev.off) return r.abort(); return r.fulfill(api(q, name)).catch(() => {}); }
    if (u.startsWith('http://tn.test/truenet/')) { const f = path.join(ROOT, decodeURIComponent(new URL(u).pathname).slice(9) || 'index.html'); return fs.existsSync(f) ? r.fulfill({ status:200, contentType:T[f.split('.').pop()] || 'application/octet-stream', body:fs.readFileSync(f) }) : r.fulfill({ status:404, body:'nf' }); }
    if (/^(data|blob):/.test(u)) return r.continue(); errs.push('BLOCKED ' + u); return r.abort(); });
  const p = dev.p = await ctx.newPage(); t0 = t0 || Date.now(); if (o.now) await p.clock.install({ time:new Date(Date.parse(o.now) + Date.now() - t0) });   // 后开的设备，钟也走得靠后：同步是谁新用谁，都从同一刻走起的话，先改的反而会显得更新
  p.on('pageerror', e => errs.push('PAGEERR ' + (e.stack || e.message).slice(0, 400))); p.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text().slice(0, 300)); });
  if (o.key) await ctx.addInitScript(k => { if (!localStorage.truenet_github_key) localStorage.truenet_github_key = k; }, o.key);
  dev.open = async () => { await p.goto('http://tn.test/truenet/'); await p.waitForSelector('#dc-root #tn-root', { timeout:20000 }); await p.waitForTimeout(500); };
  dev.look = () => p.evaluate(() => window.dispatchEvent(new Event('online')));   // 等于马上看一眼有没有新修改
  dev.sum = () => p.evaluate(() => { const s = JSON.parse(localStorage.fp_planner_v2 || 'null'); return s && { n:s.entries.length, p:s.pays.length, f:s.fixed.length, pl:s.plans.map(p => p.name + ':' + p.amount).join(','), j:s.projects.length, m:s.month, t:Math.round(s.entries.reduce((a, e) => a + (+e.amount || 0), 0) * 100) / 100 }; });
  dev.bad = () => errs.filter(e => !/attribute|Expected|Failed to load resource/.test(e)); dev.close = () => ctx.close();
  return dev;
}
module.exports = { device, files, blobs, commits, keys, write, read, done:() => br && br.close() };
