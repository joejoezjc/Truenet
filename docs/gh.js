/* Truenet 的「云端」：你自己 GitHub 上的私有仓库（config.js 里写明是哪个）。
   - ledger/ 每份文档一个 JSON 文件，改了就提交一次，提交记录就是历史
   - backup/ 只有 week.json、before.json 和 index.json，新的盖掉旧的，格式和「导出」一样
   - 密钥只能打开这一个仓库，存在本机；没有密钥、密钥失效时出连接页
   对外的样子和之前网页版的数据库一样（window.claude.use('db')），云同步那段逻辑照用 */
(() => {
  'use strict';
  const C = window.TN_CONFIG, KEY = 'truenet_github_key', API = 'https://api.github.com/repos/' + C.owner + '/' + C.repo;
  const files = {};   /* ledger 里每个文件：和仓库最近一次对上的 sha 和内容 */
  let key = '', tag = '', poke = null, line = Promise.resolve(), waiting = [];
  try { key = localStorage.getItem(KEY) || ''; } catch (e) {}
  const oops = code => Object.assign(new Error(code), { code });
  const b64 = t => { const u = new TextEncoder().encode(t); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
  /* 一件一件来：GitHub 同时收到两次提交会打架 */
  const run = f => { const p = line.then(f, f); line = p.catch(() => {}); return p; };

  async function call(path, o) {
    o = o || {}; const ac = new AbortController(), t = setTimeout(() => ac.abort(), 25000); let r, text = '';
    const headers = { Accept:o.raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', Authorization:'Bearer ' + key, 'X-GitHub-Api-Version':'2022-11-28' };
    if (o.tag) headers['If-None-Match'] = o.tag; if (o.body) headers['Content-Type'] = 'application/json';
    try { r = await fetch(API + path, { method:o.method || 'GET', headers, body:o.body ? JSON.stringify(o.body) : undefined, cache:'no-store', signal:ac.signal }); if (r.status !== 304 && r.status !== 204) text = await r.text(); }
    catch (e) { throw oops('unavailable'); } finally { clearTimeout(t); }
    if (r.status === 304) return { same:true };
    if (r.ok) return { tag:r.headers.get('etag') || '', text, json:() => JSON.parse(text) };
    if (r.status === 401) throw oops('auth');
    if (r.status === 404) throw oops('missing');
    if (r.status === 409 || r.status === 422) throw oops('conflict');
    if (r.status === 403 && !/rate limit/i.test(text)) throw oops('denied');
    throw oops('unavailable');
  }
  const list = async dir => { try { const r = await call('/contents/' + dir); return r.json(); } catch (e) { if (e.code === 'missing') return []; throw e; } };
  const put = (path, text, message, sha) => call('/contents/' + path, { method:'PUT', body:Object.assign({ message, content:b64(text) }, sha ? { sha } : {}) });

  /* 只取变过的文件；内容按 sha 取，不会拿到一半新一半旧的 */
  async function pull(all) {
    let r; try { r = await call('/contents/ledger', { tag:all ? '' : tag }); } catch (e) { if (e.code !== 'missing') throw e; r = { tag:'', json:() => [] }; }
    if (r.same) return false;
    const now = {}; let ch = false; r.json().forEach(f => { if (/\.json$/.test(f.name)) now[f.name.slice(0, -5)] = f.sha; });
    for (const n in files) if (!now[n]) { delete files[n]; ch = true; }
    await Promise.all(Object.keys(now).filter(n => !files[n] || files[n].sha !== now[n]).map(async n => { const b = await call('/git/blobs/' + now[n], { raw:true }); files[n] = { sha:now[n], doc:b.json() }; ch = true; }));
    tag = r.tag; return ch;
  }
  const snap = () => ({ docs:Object.keys(files).map(n => ({ id:n, exists:true, data:() => files[n] && files[n].doc })), metadata:{ fromCache:false } });
  const label = n => n === 'core' ? '设置与项目' : ({ e:'记账 ', p:'到账 ', h:'规划 ' }[n[0]] || '') + n.slice(2);

  /* 开着的时候每 15 秒看一眼有没有别的设备的修改，回到前台、联网时马上看 */
  function watch(cb, bad) {
    let on = true;
    const look = first => run(() => pull(first)).then(ch => { if (on && (ch || first)) cb(snap()); }, e => { if (!on) return; if (e.code === 'auth' || e.code === 'denied') ask(e.code); else bad(e); });
    const seen = () => { if (document.visibilityState === 'visible') look(false); };
    const iv = setInterval(() => { if (document.visibilityState === 'visible' && navigator.onLine !== false && !document.getElementById('tn-key')) look(false); }, 15000);
    document.addEventListener('visibilitychange', seen); window.addEventListener('online', seen);
    poke = () => look(true); look(true);
    return () => { on = false; clearInterval(iv); document.removeEventListener('visibilitychange', seen); window.removeEventListener('online', seen); };
  }
  let tell = null;
  const ledger = {
    onSnapshot(cb, bad) { tell = cb; return watch(cb, bad); },
    doc:id => ({
      set:d => run(async () => {
        const path = 'ledger/' + id + '.json', text = JSON.stringify(d, null, 1);
        try { const r = await put(path, text, label(id), files[id] && files[id].sha); files[id] = { sha:r.json().content.sha, doc:d }; }
        catch (e) {
          if (e.code === 'auth' || e.code === 'denied') ask(e.code);
          if (e.code === 'conflict') { await pull(true); if (tell) tell(snap()); }   /* 别的设备刚提交过：先读回来合并 */
          throw e; } }),
      delete:() => run(async () => { const f = files[id]; if (!f) return; try { await call('/contents/ledger/' + id + '.json', { method:'DELETE', body:{ message:'删除 ' + label(id), sha:f.sha } }); } catch (e) { if (e.code !== 'missing') throw e; } delete files[id]; })
    })
  };
  const BI = 'backup/index.json';
  const backup = {
    async list() { try { const o = (await call('/contents/' + BI, { raw:true })).json(); return Object.keys(o).map(id => Object.assign({}, o[id], { id })); } catch (e) { if (e.code === 'missing') return []; throw e; } },
    put:(slot, m, text) => run(async () => {
      const has = {}; (await list('backup')).forEach(f => { has[f.path] = f.sha; });
      const o = has[BI] ? (await call('/git/blobs/' + has[BI], { raw:true })).json() : {}; o[slot] = m;
      await put('backup/' + slot + '.json', text, '备份', has['backup/' + slot + '.json']); await put(BI, JSON.stringify(o, null, 1), '备份目录', has[BI]); }),
    get:async slot => (await call('/contents/backup/' + slot + '.json', { raw:true })).text
  };
  const db = { collection:() => ledger, backup };
  window.claude = { use:async n => {
    if (n === 'user') return { id:async () => C.owner };
    if (n !== 'db') return null;
    if (!key) await new Promise(ok => { waiting.push(ok); ask(); });
    return db; } };

  /* ---- 连接页 ---- */
  const L = (() => { let en = false; try { en = (JSON.parse(localStorage.getItem('fp_planner_v2') || '{}') || {}).lang === 'en'; } catch (e) {} return (zh, e) => en ? e : zh; })();
  const MAKE = 'https://github.com/settings/personal-access-tokens/new?name=Truenet&description=Truenet&target_name=' + C.owner + '&expires_in=none&contents=write';
  const WHY = { auth:L('密钥不对，或者已经失效', 'This key is wrong or has expired'), denied:L('这个密钥不能写入 ' + C.repo, 'This key cannot write to ' + C.repo), missing:L('这个密钥打不开 ' + C.repo, 'This key cannot open ' + C.repo), unavailable:L('连不上 GitHub，检查网络再试', 'Could not reach GitHub. Check your connection') };
  function ask(code, free) {
    let el = document.getElementById('tn-key'); const msg = code ? WHY[code] || WHY.unavailable : '';
    if (el) { if (msg) el.querySelector('.er').textContent = msg; return; }
    el = document.createElement('form'); el.id = 'tn-key'; el.noValidate = true;
    const mk = (t, p, kids) => { const x = document.createElement(t); Object.assign(x, p || {}); (kids || []).forEach(k => x.appendChild(k)); return x; };
    const inp = mk('input', { type:'password', name:'password', id:'tn-key-in', placeholder:L('GitHub 密钥', 'GitHub key'), autocomplete:'current-password', spellcheck:false }), go = mk('button', { type:'submit', className:'go', textContent:L('连接', 'Connect') }), er = mk('div', { className:'er', textContent:msg });
    inp.setAttribute('aria-label', inp.placeholder); er.setAttribute('role', 'alert');
    el.appendChild(mk('div', { className:'in' }, [ mk('img', { src:'icons/icon-228.png?i=11ef8aeb', alt:'', width:72, height:72 }), mk('div', { className:'nm', textContent:'Truenet' }),
      mk('input', { type:'text', name:'username', autocomplete:'username', value:C.owner, readOnly:true, tabIndex:-1, className:'us' }), inp, go,
      mk('a', { href:MAKE, target:'_blank', rel:'noopener', textContent:L('生成密钥', 'Make a key') }), er ].concat(free ? [ mk('button', { type:'button', className:'no', textContent:L('取消', 'Cancel'), onclick:() => el.remove() }) ] : [])));
    el.addEventListener('submit', async e => {
      e.preventDefault(); const v = inp.value.trim(), was = key; if (!v || go.disabled) return;
      go.disabled = true; go.textContent = L('连接中', 'Connecting'); er.textContent = ''; key = v;
      try { await call(''); await call('/git/blobs', { method:'POST', body:{ content:'truenet', encoding:'utf-8' } }).catch(x => { if (x.code !== 'conflict') throw x; });   /* 试写一下：不会产生提交 */
        try { localStorage.setItem(KEY, v); } catch (x) {}
        el.remove(); waiting.splice(0).forEach(f => f()); if (poke) poke(); }
      catch (x) { key = was; er.textContent = WHY[x.code] || WHY.unavailable; go.disabled = false; go.textContent = L('连接', 'Connect'); } });
    (document.body || document.documentElement).appendChild(el); if (window.matchMedia('(hover:hover)').matches) inp.focus();
  }
  window.TruenetKey = () => ask('', true);

  /* ---- 断网也能打开；有新版本时，闲着就自己换上 ---- */
  if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
  let at = Date.now();
  const fresh = async () => {
    if (document.visibilityState !== 'visible' || Date.now() - at < 3e5) return; at = Date.now();
    try {
      const v = (await (await fetch('version.json', { cache:'no-cache' })).json()).v, me = document.querySelector('meta[name=tn-version]').content, S = (window.__tnApp || {}).state || {}, tag = (document.activeElement || {}).tagName || '';
      if (!v || v === me || sessionStorage.getItem('tn_tried') === v || S.mAmt || S.qAmt || S.nameEd || /INPUT|TEXTAREA|SELECT/.test(tag) || document.querySelector('.tn-dlg,.m-sheet,#tn-key')) return;
      sessionStorage.setItem('tn_tried', v); if (window.__tnApp && window.__tnApp.saveFlush) window.__tnApp.saveFlush(); location.reload();
    } catch (e) {} };
  document.addEventListener('visibilitychange', fresh); window.addEventListener('focus', fresh);
})();
