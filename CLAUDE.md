# Truenet

个人记账 App，手机和电脑共用。网页在 GitHub Pages：https://joejoezjc.github.io/Truenet/ ，账本在私有仓库 `joejoezjc/truenet-data`。

## 改和部署

1. 只改 `src/` 和 `build.py`，不要改 `docs/`，它是生成的
   - `src/Truenet.dc.html`：界面模板和全部逻辑（电脑版、手机版、图表、云同步、自动备份），改功能基本都在这里
   - `src/gh.js`：读写 GitHub、连接页、有新版时自己换上；`src/config.js` 写着账本在哪个仓库
   - `build.py`：除了生成，还有页面外壳（图标、安全策略、开场和连接页的样式）
2. 生成：`python3 build.py`
3. 测试：`NODE_PATH=$(npm root -g) node test/sync.js <种子文件夹>`，种子是几份编出来的 `ledger` 文件，不进仓库；动到金额的再跑 `node test/cur.js`，动到规划或手机操作的再跑 `node test/plan.js`，动到税的再跑 `node test/tax.js`。改了界面再看一眼手机宽度（440）和电脑宽度（1440）
4. 提交并推到 `main`，一两分钟后生效。开着的 App 回到前台时会自己换成新版
5. **每次更新，网页版和 Claude 工作台一起更新，两边保持一致。** 步骤见下面

## Claude 工作台

Claude 里名叫 Truenet 的网页（artifact），和网页版同一份源码，带一份账本的副本，右上角写着是什么时候拷的。用来在对话旁边看效果，也用来下载留作历史版本（⋯ → Export → HTML，双击就能打开，账本在里面）。它不连云端，在里面改的不会回到网页版，下次更新时整个换掉。

1. 把 `truenet-data` 拉到最新，再生成：`python3 build.py <truenet-data/ledger> <仓库外面>/index.html`
2. 核对两边数字一样：`NODE_PATH=$(npm root -g) node test/bench.js <truenet-data/ledger> <那个 index.html>`
3. 发布到那个网页，只有 `index.html` 一个文件，旧文件全部换掉，不改标题和图标。地址写在 `truenet-data` 的 README 里

这个文件里有真实账本：不能放进这个公开仓库，那个网页也不要分享给别人

## 币种

- 每一笔的币种在它自己的 `cur` 里：没写 = 美元，`CNY` = 人民币。规划、目标和税都是美元。人民币的起始余额在 `openBal.cny`，换汇在 `swaps`
- 计算不用管币种：`renderVals` 先按当前的看法把账本换成「看到的账本」（`cvBook`）再算。分币种就是两种各算一遍，再合成一份（`cvMix`）
- 「看到的账本」只能读。单独一笔的金额：显示用 `fR(r)`，输入框用 `og(r).amount`，排序和比大小用 `av(r)`；改数据一律 `setState(s => …)` 按 id 找
- 图表一次只画一个币种，图表区用到的值登记在 `CVX`，漏了 `build.py` 会报错

## 按月规划

- `fixed`、`plans`、`lumps` 是当前月份的规划，别的月份存在 `hist`。没去过的月份延续上一个月，去过的各存各的
- 固定支出和信封从这个月起往后都算：加、改、删都要经过 `fwd(s, 'fixed' 或 'plans', 新列表)`，它把后面已经存过的月份一起改，前面的不动，后面单独改过的保留。不要直接 `setState({ fixed })`、`setState({ plans })`；只有「确认」（`overAck`、`ackMon`）是当月的，直接改，不往后带
- 信封的「单笔」只表示一个月付一次，后面的月份照样有
- 规划总览里的数都来自同一段循环（`sFixed`、`sSpend`、`sSave`、`sInvest`）。没分配的分成两份：`sMon` 是每个月剩下的，`sPool` 是单笔入账还没规划的，不要再加在一起显示

## 税

- 税表是 2026 年的：联邦在 `C`，各州在 `STATES`，每个字段的意思写在表上面。报税方式按下标取：0 单身、1 已婚合报、2 已婚分报。州税都走 `stTax`，换年份只改这两处的数，再把 `test/tax.js` 里手算的期望值跟着改
- 一份报税表怎么算在 `model` 的 `form` 里；`taxOn` 返回的永远是自己那份。合报时配偶那份按现在的年薪算好就不变，奖金、涨薪多出来的税都算自己的
- `fileAs`、`spInc` 不要写进 `defaults()`：没选过就不存，不然一打开就会往账本里写，还会盖掉另一台设备选好的

## 国内访问

2026-12-26 查过一次，下次直接用，不用重查；真要在国内长期用时再更新

- 用到两个地址：网页 `joejoezjc.github.io`，同步 `api.github.com`
- GitHub 没有全面封锁，但不稳定：`github.com` 近 90 天 79 次有效检测里 57 次受干扰（https://en.greatfire.org/https/github.com ）；GitHub Pages 10 月有人实测，16 次请求 8 次连不上，连上的最慢要 5 秒多，换 DNS 没用（https://tanqingbo.cn/github-pages-access/ ）；`api.github.com` 没查到数据
- 打开过的设备不受影响：模拟网页和接口都一直不回应，约 3 秒打开（`sw.js` 等网络最多 3 秒，然后用存下来的那份），账都在，照常能记，关掉再开还在；接口等 25 秒后显示「离线 · 已存本机」，连上后补传（`test/sync.js` 里有断网再恢复这一项）
- 打不开的只有新设备和清过浏览器数据的设备，要重新从 GitHub 下载，多试几次或用美国手机卡漫游
- 以后要长期在国内用：网页和同步都得搬。网页可以换到别的托管，或者用自己的域名、前面加 Cloudflare（没试过）；同步要换掉 `gh.js` 里的接口，并改 `build.py` 里安全策略那一行

## 注意

- **这个仓库是公开的。** 代码、示例、测试、提交说明里都不能出现真实的账目、收入、身份。账本只放在 `truenet-data`
- 新增要保存的内容时，要登记到云同步的清单里，否则只会留在当前设备，备份里也没有：列表加进 `CL`，单个设置加进 `CS`，按月的规划加进 `CP`
- 已经存过的字段不要改名或换含义。一定要改，就在读取时把旧的转成新的
- 界面里不放解释性的文字，说明都写进「说明」，中英文各一份。中文模式只出现中文，英文模式只出现英文
- 页面有安全策略：脚本只能来自本站，联网只能到 `api.github.com`。要接别的服务，先改 `build.py` 里那一行
- 图标的原稿是 `src/icon.svg`，改完用 `NODE_PATH=$(npm root -g) node src/icons.js` 重新出图。手机只在添加到桌面那一刻读图标，换了要删掉重新添加，还要再填一次密钥
- 桌面图标的状态栏样式用 `default`，靠页面底色上色。不要换成 `black-translucent`，iOS 26、27 上底部会空出一条；这个设置只在添加到桌面那一刻读取，改了要重新添加
