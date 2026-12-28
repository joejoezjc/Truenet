#!/usr/bin/env python3
"""由 src/ 生成 docs/（GitHub Pages 直接用 docs/）。用法：python3 build.py
同时生成 Claude 工作台那一份：python3 build.py <账本文件夹> <输出.html>。它是一个文件，带着账本的副本，只能放在仓库外面"""
import re, os, sys, json, time, base64, shutil, hashlib
R = os.path.dirname(os.path.abspath(__file__)); S, D = os.path.join(R, 'src'), os.path.join(R, 'docs')
rd = lambda *p: open(os.path.join(*p), encoding='utf-8').read()
def wr(p, t):
    p = os.path.join(D, p); os.makedirs(os.path.dirname(p), exist_ok=True); open(p, 'w', encoding='utf-8').write(t)
if os.path.isdir(D): shutil.rmtree(D)
os.makedirs(D)

# ---- 界面模板和逻辑，都在 Truenet.dc.html 里 ----
dc = rd(S, 'Truenet.dc.html')
kebab = lambda n: re.sub(r'([A-Z])', lambda m: '-' + m.group(1).lower(), n)
tpl = dc[dc.index('<x-dc>'):dc.index('</x-dc>') + 7]
m = re.search(r'<script type="text/x-dc" data-dc-script([^>]*)>(.*)</script>', dc, re.S); props, logic = m.group(1), m.group(2)
# 分币种显示时图表一次只画一个币种：图表区用到的值都要登记在 CVX 里
i = tpl.index('<div class="tn-charts"'); d = 0
for t in re.finditer(r'<(/?)div\b', tpl[i:]):
    d += -1 if t.group(1) else 1
    if not d: break
blk = tpl[i:i + t.end()]; seen = {re.match(r'[\w$]*', h).group() for h in re.findall(r'\{\{\s*([^}]*)', blk)} - set(re.findall(r'\bas="(\w+)"', blk)) - {'', 't', 'true', 'false', 'vbL', 'vbX'}
cvx = set(re.search(r"  CVX = '([^']*)'", logic).group(1).split()); miss = sorted(k for k in seen - cvx if not re.match(r'show[A-Z]|on[A-Z]|spanFrom$|spanTo$|spanOpts$', k)); assert not miss, ('这些图表的值没登记在 CVX 里', miss)
tpl, n = re.subn(r'\s*<script src="[^"]*"></script>', '', tpl); assert n == 2, n
# 浏览器读 HTML 时会把属性名变小写、把 select 里不认识的标签丢掉，先换个写法，support.js 会换回来
tpl = re.sub(r'(?<=\s)([a-z]+[A-Z][A-Za-z]*)(?==)', lambda m: 'sc-camel-' + kebab(m.group(1)), tpl)
tpl = re.sub(r'<(/?)select\b', r'<\1sc-raw-select', tpl)
sup = rd(S, 'support.js'); a = '  function evalDcLogic(src) {\n'; assert sup.count(a) == 1
sup = sup.replace(a, a + '    // the logic lives in app.js, nothing is evaluated from text\n    if (window.__dcPre) return window.__dcPre(StreamableLogic, StreamableLogic, getReact());\n')
app = '''/* Truenet 的全部逻辑：数据、计算、各页的展示和操作、手机版、云同步、自动备份。
   界面模板在 index.html 里，由 support.js 渲染。这个文件是 build.py 从 src/Truenet.dc.html 生成的，不要直接改。 */
window.__dcPre = function (DCLogic, StreamableLogic, React) {
''' + logic.strip('\n') + '\n\nreturn Component;\n};\n'

# 图标的网址带上内容的指纹，换了图标才会变，不会拿到存下来的旧图
ih = hashlib.sha256(b''.join(open(os.path.join(S, 'icons', f), 'rb').read() for f in sorted(os.listdir(os.path.join(S, 'icons'))))).hexdigest()[:8]
ico = lambda f: 'icons/' + f + '?i=' + ih
JS = ['boot.js', 'config.js', 'gh.js', 'lib/react.js', 'lib/react-dom.js', 'lib/pinyin-pro.js', 'fx-copy.js', 'app.js', 'support.js']
for f in JS:
    if f == 'app.js': wr(f, app)
    elif f == 'support.js': wr(f, sup)
    else: wr(f, rd(S, f).replace('__ICON__', ico('icon-228.png')))
shutil.copytree(os.path.join(S, 'icons'), os.path.join(D, 'icons'))
SPLASH = [(440, 956, 3), (402, 874, 3), (430, 932, 3), (393, 852, 3), (390, 844, 3), (375, 812, 3)]
head = '''<meta charset="utf-8">
<title>Truenet</title>
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' https://api.github.com; manifest-src 'self'; worker-src 'self'; form-action 'self'; base-uri 'none'">
<meta name="robots" content="noindex">
<meta name="referrer" content="no-referrer">
<meta name="theme-color" content="#0d1524">
<meta name="format-detection" content="telephone=no">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Truenet">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="''' + ico('icon-192.png') + '''">
<link rel="apple-touch-icon" href="''' + ico('icon-512.png') + '''">
''' + ''.join(f'<link rel="apple-touch-startup-image" href="{ico(f"start-{w}x{h}.png")}" media="(device-width:{w}px) and (device-height:{h}px) and (-webkit-device-pixel-ratio:{d}) and (orientation:portrait)">\n' for w, h, d in SPLASH) + '''<style>
html,body{margin:0;height:100%;background:#0d1524}
html[data-theme=light],html[data-theme=light] body{background:#f5f7fa}
x-dc{display:none!important}
/* iOS 用贴着顶边的这一条给状态栏上色，和页面同一个颜色，看不出边 */
#tn-edge{position:fixed;top:0;left:0;right:0;height:12px;background:#0d1524;pointer-events:none}
html[data-theme=light] #tn-edge{background:#f5f7fa}
#tn-splash{position:fixed;inset:0;display:flex;flex-direction:column;gap:22px;align-items:center;justify-content:center;background:#0d1524;font:800 24px/1 -apple-system,"PingFang SC",system-ui,sans-serif;letter-spacing:-.01em;color:#eaf1fb}
html[data-theme=light] #tn-splash{background:#f5f7fa;color:#152238}
#tn-splash img{display:block;border-radius:22%}
#tn-key{position:fixed;inset:0;z-index:2000;display:flex;align-items:center;justify-content:center;padding:24px 24px calc(24px + env(safe-area-inset-bottom));background:#0d1524;color:#eaf1fb;font:16px/1.5 -apple-system,"PingFang SC",system-ui,sans-serif}
#tn-key .in{width:100%;max-width:330px;display:flex;flex-direction:column;align-items:center;margin-top:-6vh}
#tn-key img{border-radius:22%}
#tn-key .nm{font-size:24px;font-weight:800;letter-spacing:-.01em;margin:18px 0 30px}
#tn-key .us{position:absolute;opacity:0;width:1px;height:1px;border:0;padding:0;pointer-events:none}
#tn-key-in{width:100%;height:52px;box-sizing:border-box;border-radius:14px;border:1px solid #2a3b58;background:#121e31;color:#eaf1fb;font:16px/1 -apple-system,system-ui,sans-serif;padding:0 16px;outline:none}
#tn-key-in:focus{border-color:#5aa2ff}
#tn-key-in::placeholder{color:#7d8eac}
#tn-key button{border:0;background:none;color:inherit;font:inherit;cursor:pointer;text-align:center}
#tn-key .go{width:100%;height:52px;margin-top:12px;border-radius:14px;background:#5aa2ff;color:#0b1220;font-weight:800;font-size:17px}
#tn-key .go:disabled{opacity:.6}
#tn-key a{margin-top:20px;color:#5aa2ff;text-decoration:none;padding:6px 10px}
#tn-key .no{margin-top:2px;color:#93a4c1;padding:8px 14px}
#tn-key .er{min-height:24px;margin-top:10px;color:#ff7b8a;font-size:14px;text-align:center}
</style>
'''
body = '''<div id="tn-edge"></div>
<div id="tn-splash"><img src="''' + ico('icon-228.png') + '''" alt="" width="76" height="76"><span>Truenet</span></div>
''' + tpl + '\n<script type="text/x-dc" data-dc-script' + props + '>/* 逻辑在 app.js */</script>\n'

# ---- 版本号：任何一个文件变了就变 ----
hx = hashlib.sha256((head + body).encode())
for f in JS: hx.update(rd(D, f).encode())
hx.update(rd(S, 'sw.js').encode()); v = hx.hexdigest()[:10]
q = lambda f: f + '?v=' + v
wr('index.html', '<!DOCTYPE html>\n<html lang="zh-CN" data-theme="dark">\n<head>\n' + head + '<meta name="tn-version" content="' + v + '">\n<script src="' + q('boot.js') + '"></script>\n'
   + ''.join('<script defer src="' + q(f) + '"></script>\n' for f in JS[1:]) + '</head>\n<body>\n' + body + '</body>\n</html>\n')
wr('version.json', json.dumps({'v': v}) + '\n')
wr('sw.js', rd(S, 'sw.js').replace("'__V__'", "'truenet-" + v + "'").replace('__FILES__', json.dumps(['./', 'manifest.webmanifest', ico('icon-192.png'), ico('icon-228.png')] + [q(f) for f in JS])))
wr('manifest.webmanifest', json.dumps({'name': 'Truenet', 'short_name': 'Truenet', 'id': '/Truenet/', 'start_url': './', 'scope': './', 'display': 'standalone', 'lang': 'zh-CN', 'background_color': '#0d1524', 'theme_color': '#0d1524',
   'icons': [{'src': ico('icon-192.png'), 'sizes': '192x192', 'type': 'image/png'}, {'src': ico('icon-512.png'), 'sizes': '512x512', 'type': 'image/png'}, {'src': ico('icon-512.png'), 'sizes': '512x512', 'type': 'image/png', 'purpose': 'maskable'}]}, ensure_ascii=False, indent=1) + '\n')
wr('.nojekyll', '')
print('v', v, {f: os.path.getsize(os.path.join(D, f)) for f in ['index.html', 'app.js', 'gh.js', 'sw.js']})

# ---- Claude 工作台：同一份源码做成一个文件，账本拷一份放进去，下载下来直接能打开 ----
if len(sys.argv) == 3:
    led, out = sys.argv[1], os.path.abspath(sys.argv[2]); assert not out.startswith(R + os.sep), '里面有真实账本，不能放在公开仓库里'
    copy = {'at': int(time.time() * 1000), 'docs': [{'id': f[:-5], 'data': json.loads(rd(led, f))} for f in sorted(os.listdir(led)) if f.endswith('.json')]}
    b64 = lambda f: 'data:image/png;base64,' + base64.b64encode(open(os.path.join(S, 'icons', f), 'rb').read()).decode()
    start = """{
  const c = window.__tnCopy = JSON.parse(document.getElementById('tn-copy').textContent);
  /* 工作台每次更新都从新的副本开始，上一份在这个浏览器里留下的清掉；下载下来的文件各存各的，不动 */
  if (location.protocol !== 'file:') try { Object.keys(localStorage).forEach(k => { if (/^(fp_planner_v2|truenet_cloud_meta|truenet_bak_queue)_/.test(k) && !k.endsWith('_' + c.at)) localStorage.removeItem(k); }); } catch (e) {}
  /* 外面的查看器会改 data-theme，这里跟着 App 自己的外观走 */
  new MutationObserver(() => { if (window.__tnApp) window.__tnApp.applyTheme(); }).observe(document.documentElement, { attributes:true, attributeFilter:['data-theme'] });
}"""
    parts = [start] + [rd(D, f) for f in JS if f not in ('config.js', 'gh.js')]
    for t in parts: assert '</script' not in t.lower() and '<!--' not in t
    html = ('<!DOCTYPE html>\n<html lang="zh-CN" data-theme="dark">\n<head>\n<meta charset="utf-8">\n<title>Truenet</title>\n'
        '<meta name="claude:search" content="Truenet is a personal budgeting and expense tracker built around take-home pay: a dashboard with balances and charts, paychecks, a take-home pay estimator for the US and China with saved scenarios and a rough yearly plan, monthly envelopes, fixed costs and projects, and a ledger. Dark by default with a light theme, in Chinese and English, with a phone layout and a desktop layout. Also known as a budget planner, money tracker or ledger app.">\n'
        '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n<meta name="theme-color" content="#0d1524">\n<meta name="format-detection" content="telephone=no">\n<link rel="icon" href="' + b64('icon-192.png') + '">\n'
        + head[head.index('<style>'):] + '</head>\n<body>\n' + body.replace(ico('icon-228.png'), b64('icon-228.png'))
        + '<script type="application/json" id="tn-copy">' + json.dumps(copy, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c') + '</script>\n'
        + ''.join('<script>\n' + t.strip('\n') + '\n</script>\n' for t in parts) + '</body>\n</html>\n')
    os.makedirs(os.path.dirname(out), exist_ok=True); open(out, 'w', encoding='utf-8').write(html); print('工作台', out, len(html.encode()))
