/* Truenet 的全部逻辑：数据、计算、各页的展示和操作、手机版、云同步、自动备份。
   界面模板在 index.html 里，由 support.js 渲染。这个文件是 build.py 从 src/Truenet.dc.html 生成的，不要直接改。 */
window.__dcPre = function (DCLogic, StreamableLogic, React) {
class Component extends DCLogic {
  /* 带账本副本的那一份（Claude 工作台、下载下来的文件）各存各的，不和别的版本混在一起 */
  TAIL = window.__tnCopy ? '_' + window.__tnCopy.at : '';
  K = 'fp_planner_v2' + this.TAIL;
  FS = ['single','joint','sep'];
  /* 联邦税表，一年一份，看哪个月就用哪年的（taxYr）；这里没有的年份用离得最近的那年。每年加一份新的，旧的留着，以前的月份还要用。
     报税方式按下标取：0 单身、1 已婚合报、2 已婚分报。FED 税档写的是每一档有多宽；FED_SD 标准扣除；ADDM 过多少收高收入附加的 Medicare；SS 社保基数；
     L401、LHSA、LHSA_FAM、LFSA、LFSA_DC 是 401(k)、HSA 个人和家庭、医疗 FSA、Dependent Care FSA 的年度上限。ADDM 和 LFSA_DC 是法律写死的，不随通胀变 */
  TAX = {
    2026:{ FED:[ [[12400,.10],[38000,.12],[55300,.22],[96075,.24],[54450,.32],[384375,.35],[Infinity,.37]],
                 [[24800,.10],[76000,.12],[110600,.22],[192150,.24],[108900,.32],[256250,.35],[Infinity,.37]],
                 [[12400,.10],[38000,.12],[55300,.22],[96075,.24],[54450,.32],[128125,.35],[Infinity,.37]] ],
           FED_SD:[16100,32200,16100], ADDM:[200000,250000,125000], SS:184500, L401:24500, LHSA:4400, LHSA_FAM:8750, LFSA:3400, LFSA_DC:[7500,7500,3750] },
    2027:{ FED:[ [[12800,.10],[39225,.12],[57100,.22],[99200,.24],[56225,.32],[396825,.35],[Infinity,.37]],
                 [[25600,.10],[78450,.12],[114200,.22],[198400,.24],[112450,.32],[264550,.35],[Infinity,.37]],
                 [[12800,.10],[39225,.12],[57100,.22],[99200,.24],[56225,.32],[132275,.35],[Infinity,.37]] ],
           FED_SD:[16600,33200,16600], ADDM:[200000,250000,125000], SS:192300, L401:25500, LHSA:4500, LHSA_FAM:9000, LFSA:3500, LFSA_DC:[7500,7500,3750] }
  };
  taxYr(mk){ const y = +String(mk || '').slice(0, 4) || 0, Y = Object.keys(this.TAX); return +(Y.filter(k => k <= y).pop() || Y[0]); }
  /* 州税，都是 2026 年的，不分年份。sd 是标准扣除加个人免税额：只写一个数就是单身和分报这么多、合报两倍，写三个就按下标取。
     br 是单身的税档，合报默认每档宽一倍；one：合报和单身同一张表；j、m：合报、分报另有税表
     each：夫妻可以各算各的，取少的；ex：另加的免税额（每人）；cr：每人抵免，收入过了 crMax（每人）就没有
     out：收入过了第一个数，扣除额在第二个数那么宽的范围里减到零；fd：最多能扣掉多少联邦税，fdOut 同 out
     pair：两人都有收入时的抵免，按低的那份收入算，[比例, 封顶收入]；rec：收入高了把低档的好处收回去（纽约）；ut：犹他的抵免；local、city：县税、市税 */
  STATES = [
    { id:"AL", name:"Alabama（AL）", type:"br", sd:4000, fd:[Infinity,Infinity,Infinity], br:[[500,.02],[2500,.04],[Infinity,.05]] },
    { id:"AK", name:"Alaska（AK · 无州税）", type:"none" },
    { id:"AZ", name:"Arizona（AZ）", type:"flat", rate:.025, sd:16100 },
    { id:"AR", name:"Arkansas（AR）", type:"br", sd:2470, cr:29, one:1, each:1, br:[[5800,0],[5700,.02],[5000,.03],[10700,.034],[Infinity,.037]] },
    { id:"CA", name:"California（CA · HSA 不可税前抵扣）", type:"br", sd:5900, cr:158, noHsa:true,
      br:[[11456,.01],[15701,.02],[15704,.04],[16637,.06],[15699,.08],[308912,.093],[76818,.103],[307286,.113],[Infinity,.123]] },
    { id:"CO", name:"Colorado（CO）", type:"flat", rate:.044, sd:16100 },
    { id:"CT", name:"Connecticut（CT）", type:"br", sd:[15000,24000,12000], out:[[30000,15000],[48000,24000],[24000,12000]],
      br:[[10000,.02],[40000,.045],[50000,.055],[100000,.06],[50000,.065],[250000,.069],[Infinity,.0699]] },
    { id:"DE", name:"Delaware（DE）", type:"br", sd:3250, cr:110, one:1, each:1, br:[[2000,0],[3000,.022],[5000,.039],[10000,.048],[5000,.052],[35000,.0555],[Infinity,.066]] },
    { id:"DC", name:"Washington D.C.（DC）", type:"br", sd:[15300,30650,15300], one:1, each:1,
      br:[[10000,.04],[30000,.06],[20000,.065],[190000,.085],[250000,.0925],[500000,.0975],[Infinity,.1075]] },
    { id:"FL", name:"Florida（FL · 无州税）", type:"none" },
    { id:"GA", name:"Georgia（GA）", type:"flat", rate:.0499, sd:15000 },
    { id:"HI", name:"Hawaii（HI）", type:"br", sd:9144,
      br:[[9600,.014],[4800,.032],[4800,.055],[4800,.064],[12000,.068],[12000,.072],[77000,.076],[50000,.079],[50000,.0825],[50000,.09],[50000,.1],[Infinity,.11]] },
    { id:"ID", name:"Idaho（ID）", type:"br", sd:16100, br:[[4811,0],[Infinity,.053]] },
    { id:"IL", name:"Illinois（IL）", type:"flat", rate:.0495, sd:2925 },
    { id:"IN", name:"Indiana（IN · 另有县税）", type:"flat", rate:.0295, sd:1000 },
    { id:"IA", name:"Iowa（IA）", type:"flat", rate:.038, sd:16100, cr:40 },
    { id:"KS", name:"Kansas（KS）", type:"br", sd:[12765,26560,13280], br:[[23000,.052],[Infinity,.0558]] },
    { id:"KY", name:"Kentucky（KY）", type:"flat", rate:.035, sd:[3360,3360,3360], each:1 },
    { id:"LA", name:"Louisiana（LA）", type:"flat", rate:.03, sd:12875 },
    { id:"ME", name:"Maine（ME）", type:"br", sd:15700, ex:5250, out:[[102250,75000],[204550,150000],[102250,75000]], br:[[27400,.058],[37450,.0675],[Infinity,.0715]],
      j:[[54850,.058],[74900,.0675],[Infinity,.0715]] },
    { id:"MD", name:"Maryland（MD · 含 3.2% 县税）", type:"br", sd:[6600,13250,6600], local:.032,
      br:[[1000,.02],[1000,.03],[1000,.04],[97000,.0475],[25000,.05],[25000,.0525],[100000,.055],[250000,.0575],[500000,.0625],[Infinity,.065]],
      j:[[1000,.02],[1000,.03],[1000,.04],[147000,.0475],[25000,.05],[50000,.0525],[75000,.055],[300000,.0575],[600000,.0625],[Infinity,.065]] },
    { id:"MA", name:"Massachusetts（MA）", type:"flat", rate:.05, sd:4400 },
    { id:"MI", name:"Michigan（MI）", type:"flat", rate:.0425, sd:5900 },
    { id:"MN", name:"Minnesota（MN）", type:"br", sd:15300, br:[[33310,.0535],[76120,.068],[93720,.0785],[Infinity,.0985]], j:[[48700,.0535],[144780,.068],[144450,.0785],[Infinity,.0985]],
      m:[[24350,.0535],[72390,.068],[72225,.0785],[Infinity,.0985]] },
    { id:"MS", name:"Mississippi（MS）", type:"br", sd:8300, one:1, each:1, br:[[10000,0],[Infinity,.04]] },
    { id:"MO", name:"Missouri（MO）", type:"br", sd:16100, one:1, each:1, br:[[1348,0],[1348,.02],[1348,.025],[1348,.03],[1348,.035],[1348,.04],[1348,.045],[Infinity,.047]] },
    { id:"MT", name:"Montana（MT）", type:"br", sd:16100, br:[[47500,.047],[Infinity,.0565]] },
    { id:"NE", name:"Nebraska（NE）", type:"br", sd:8850, cr:176, br:[[4130,.0246],[20630,.0351],[Infinity,.0455]] },
    { id:"NV", name:"Nevada（NV · 无州税）", type:"none" },
    { id:"NH", name:"New Hampshire（NH · 无州税）", type:"none" },
    { id:"NJ", name:"New Jersey（NJ · HSA 不可税前抵扣）", type:"br", sd:1000, noHsa:true, br:[[20000,.014],[15000,.0175],[5000,.035],[35000,.05525],[425000,.0637],[500000,.0897],[Infinity,.1075]],
      j:[[20000,.014],[30000,.0175],[20000,.0245],[10000,.035],[70000,.05525],[350000,.0637],[500000,.0897],[Infinity,.1075]] },
    { id:"NM", name:"New Mexico（NM）", type:"br", sd:16100, br:[[5500,.015],[11000,.032],[17000,.043],[33000,.047],[143500,.049],[Infinity,.059]],
      j:[[8000,.015],[17000,.032],[25000,.043],[50000,.047],[215000,.049],[Infinity,.059]], m:[[4000,.015],[8500,.032],[12500,.043],[25000,.047],[107500,.049],[Infinity,.059]] },
    { id:"NY", name:"New York 州（不含 NYC）", type:"br", sd:[8000,16050,8000], rec:1,
      br:[[8500,.039],[3200,.044],[2200,.0515],[66750,.054],[134750,.059],[862150,.0685],[3922450,.0965],[20000000,.103],[Infinity,.109]],
      j:[[17150,.039],[6450,.044],[4300,.0515],[133650,.054],[161650,.059],[1832150,.0685],[2844650,.0965],[20000000,.103],[Infinity,.109]] },
    { id:"NYC", name:"NYC（纽约市，州+市税）", type:"br", sd:[8000,16050,8000], rec:1,
      br:[[8500,.039],[3200,.044],[2200,.0515],[66750,.054],[134750,.059],[862150,.0685],[3922450,.0965],[20000000,.103],[Infinity,.109]],
      j:[[17150,.039],[6450,.044],[4300,.0515],[133650,.054],[161650,.059],[1832150,.0685],[2844650,.0965],[20000000,.103],[Infinity,.109]],
      city:[[[12000,.02907],[13000,.03534],[25000,.03591],[Infinity,.03648]],[[21600,.02907],[23400,.03534],[45000,.03591],[Infinity,.03648]]] },
    { id:"NC", name:"North Carolina（NC）", type:"flat", rate:.0399, sd:12750 },
    { id:"ND", name:"North Dakota（ND）", type:"br", sd:16100, br:[[49575,0],[200825,.0195],[Infinity,.025]], j:[[82800,0],[222050,.0195],[Infinity,.025]],
      m:[[41400,0],[111025,.0195],[Infinity,.025]] },
    { id:"OH", name:"Ohio（OH）", type:"br", sd:2150, one:1, br:[[26050,.012745],[Infinity,.0275]] },
    { id:"OK", name:"Oklahoma（OK）", type:"br", sd:7350, br:[[3750,0],[1150,.025],[2300,.035],[Infinity,.045]] },
    { id:"OR", name:"Oregon（OR）", type:"br", sd:2910, cr:263, crMax:100000, fd:[8750,8750,4375], fdOut:[[125000,20000],[250000,40000],[125000,20000]],
      br:[[4550,.0475],[6850,.0675],[113600,.0875],[Infinity,.099]] },
    { id:"PA", name:"Pennsylvania（PA · 401k 不可税前抵扣）", type:"flat", rate:.0307, sd:0, no401:true },
    { id:"RI", name:"Rhode Island（RI）", type:"br", sd:16450, one:1, out:[[261000,37250],[261000,37250],[261000,37250]], br:[[82050,.0375],[104400,.0475],[Infinity,.0599]] },
    { id:"SC", name:"South Carolina（SC）", type:"br", sd:15000, pair:[.007,50000], one:1, out:[[40000,55000],[80000,110000],[40000,55000]], br:[[30000,.0199],[Infinity,.0521]] },
    { id:"SD", name:"South Dakota（SD · 无州税）", type:"none" },
    { id:"TN", name:"Tennessee（TN · 无州税）", type:"none" },
    { id:"TX", name:"Texas（TX · 无州税）", type:"none" },
    { id:"UT", name:"Utah（UT）", type:"flat", rate:.0445, sd:0, ut:1 },
    { id:"VT", name:"Vermont（VT）", type:"br", sd:13250, br:[[50750,.0335],[72100,.066],[133450,.076],[Infinity,.0875]], j:[[84700,.0335],[120050,.066],[107300,.076],[Infinity,.0875]],
      m:[[42350,.0335],[60025,.066],[53650,.076],[Infinity,.0875]] },
    { id:"VA", name:"Virginia（VA）", type:"br", sd:9680, pair:[.01515,17000], one:1, br:[[3000,.02],[2000,.03],[12000,.05],[Infinity,.0575]] },
    { id:"WA", name:"Washington（WA · 无工资税）", type:"none" },
    { id:"WV", name:"West Virginia（WV）", type:"br", sd:2000, one:1, br:[[10000,.0211],[15000,.0281],[15000,.0316],[20000,.0422],[Infinity,.0458]],
      m:[[5000,.0211],[7500,.0281],[7500,.0316],[10000,.0422],[Infinity,.0458]] },
    { id:"WI", name:"Wisconsin（WI）", type:"br", sd:[13960,25840,12280], ex:700, pair:[.03,16000], out:[[20120,116333],[29040,130650],[13790,62090]], br:[[15110,.035],[36840,.044],[280770,.053],[Infinity,.0765]],
      j:[[20150,.035],[49110,.044],[374370,.053],[Infinity,.0765]], m:[[10080,.035],[24550,.044],[187190,.053],[Infinity,.0765]] },
    { id:"WY", name:"Wyoming（WY · 无州税）", type:"none" },
    { id:"CUSTOM", name:"自定义税率", type:"custom" },
  ];
  ST_EN = { f1_le5:"F-1 student / OPT · CPT (≤5 calendar years in the US)", f1_gt5:"F-1 student / OPT (>5 calendar years)", j1_stu:"J-1 student (≤5 calendar years)", j1_sch:"J-1 scholar / researcher (≤2 calendar years)", h1b:"H-1B work visa", l1:"L-1 intracompany transfer", o1:"O-1 extraordinary ability", tn:"TN (Canada / Mexico)", e3:"E-3 (Australia)", gc:"Green card holder", cit:"US citizen" };
  TR_EN = { none:"None / not applicable", cn:"China · Art.20(c) student $5,000 exempt", in:"India · Art.21(2) student may use standard deduction", kr:"Korea · student $2,000 exempt", custom:"Custom exemption" };
  STATE_EN = { AK:"Alaska (AK · no state tax)", FL:"Florida (FL · no state tax)", NV:"Nevada (NV · no state tax)", NH:"New Hampshire (NH · no state tax)", SD:"South Dakota (SD · no state tax)", TN:"Tennessee (TN · no state tax)", TX:"Texas (TX · no state tax)", WY:"Wyoming (WY · no state tax)", WA:"Washington (WA · no payroll tax)", IN:"Indiana (IN · county tax extra)", MD:"Maryland (MD · incl. 3.2% county)", NY:"New York State (excl. NYC)", NYC:"New York City (state + city)", PA:"Pennsylvania (PA · 401k not pre-tax deductible)", CUSTOM:"Custom rate" };
  STATUSES = [
    { id:"f1_le5", label:"F-1 学生 / OPT · CPT（在美 ≤5 个日历年）", nra:true, fica:false,
      note:"非居民外国人（1040-NR），免 Social Security + Medicare（FICA），一般不可用标准扣除。" },
    { id:"f1_gt5", label:"F-1 学生 / OPT（在美 >5 个日历年）", nra:false, fica:true,
      note:"已成为税务居民：需缴 FICA，可用标准扣除。中国学生协定 $5,000 因保留条款例外仍可用。" },
    { id:"j1_stu", label:"J-1 学生（≤5 个日历年）", nra:true, fica:false, note:"同 F-1 非居民待遇，免 FICA。" },
    { id:"j1_sch", label:"J-1 学者 / 研究员（≤2 个日历年）", nra:true, fica:false, note:"非居民，免 FICA；部分国家有教师/研究协定免税。" },
    { id:"h1b", label:"H-1B 工作签证", nra:false, fica:true, note:"按全年税务居民估算（首年可能为双重身份）；需缴 FICA。学生协定通常不再适用。" },
    { id:"l1", label:"L-1 跨国公司调动", nra:false, fica:true, note:"税务居民待遇，需缴 FICA。" },
    { id:"o1", label:"O-1 杰出人才", nra:false, fica:true, note:"税务居民待遇，需缴 FICA。" },
    { id:"tn", label:"TN（加拿大 / 墨西哥）", nra:false, fica:true, note:"税务居民待遇，需缴 FICA。" },
    { id:"e3", label:"E-3（澳大利亚）", nra:false, fica:true, note:"税务居民待遇，需缴 FICA。" },
    { id:"gc", label:"绿卡持有者", nra:false, fica:true, note:"税务居民，需缴 FICA。" },
    { id:"cit", label:"美国公民", nra:false, fica:true, note:"需缴 FICA。" },
  ];
  TREATIES = [
    { id:"none", label:"无 / 不适用" },
    { id:"cn", label:"中国 · Art.20(c) 学生 $5,000 免税", amt:5000 },
    { id:"in", label:"印度 · Art.21(2) 学生可用标准扣除", indiaSd:true },
    { id:"kr", label:"韩国 · 学生 $2,000 免税", amt:2000 },
    { id:"custom", label:"自定义金额" },
  ];
  MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  STR = {
    exp:["导出","Export"],
    imp:["导入","Import"],
    wipeBtn:["清空","Reset"],
    helpTitle:["说明","Guide"],
    incPay:["实收记账","Actual pay"],
    incCalc:["到手测算","Estimator"],
    scT:["存档","Scenarios"], scAdd:["＋ 另存一份","＋ Save a copy"], scName:["名称","Name"], scNamePh:["存档名称","Scenario name"], scWhere:["地区","Where"], scGross:["税前 / 年","Gross / yr"], scNetM:["每月到手","Net / mo"], scNetY:["全年到手","Net / yr"], scDef:["默认","Default"], scUse:["用于规划","Use for plan"], scUsed:["规划用","Feeds the plan"],
    incRep:["多久一次","How often"], cmpGo:["对比","Compare"], cmpT:["存档对比","Compare scenarios"], cmpBack:["‹ 存档","‹ Scenarios"], cmpBase:["基准","Baseline"], cmpWith:["对比","Against"], cmpN1:["按","Averaged over"], cmpN2:["年平均","years"], cmpN:["按几年平均","Averaged over (years)"], cmpFx:["汇率","Exchange rate"], cmpFxL:["汇率 · 1 $ =","Rate · $1 ="], cmpCur:["折成","Shown in"], cmpEven:["开多少才打平","Break-even pay"], cmpByL:["打平看哪一项","Break even on"], cmpE1:["年后","years on"], cmpE2:["累计",""], raiseL:["预期年度涨幅","Yearly raise"],
    worth:["资产净值","Net worth"],
    rgT:["粗算","Rough plan"], rgHint:["一年下来花多少、投多少、剩多少","Where a year of take-home goes"], rgNamePh:["花在哪","What for"], rgPerM:["每月","Per month"], rgPerY:["每年","Per year"], rgSpend:["支出","Spending"], rgInvest:["投资","Investing"], rgAddS:["＋ 支出","＋ Spending"], rgAddI:["＋ 投资","＋ Investing"], rgPlan:["从规划带入","Fill from the plan"], rgGain:["一年后多出","Up after a year"], rgYrs:["年后 · 投资年化","years on · investments grow"], rgRet:["%","% a year"], rgAmt:["金额","Amount"], rgKind:["算作","Counts as"], rgPer:["怎么填","Entered"], rgNameL:["名称","Name"], rgYrsL:["看几年后","Years ahead"], rgRetL:["投资年化 %","Investments grow % a year"], rgGrow:["其中投资收益","Of which growth"], rgUp:["其中涨薪","Of which raises"], rgRest:["剩下的","The rest"], rgMo:["/月","/mo"],
    ctrL:["国家","Country"], ctrUS:["美国","United States"], ctrCN:["中国","China"], cnCity:["城市","City"],
    cnPay:["薪资","Pay"], cnPayHint:["月薪按「月」填 · 其余按「年」填","Monthly pay · the rest per year"], cnWage:["月薪（税前）","Monthly pay (gross)"], cnBonus:["年终奖","Annual bonus"], cnBonusTax:["年终奖计税","Bonus is taxed"], cnBtAuto:["自动选少的","Whichever is lower"], cnBtSep:["单独计税","Separately"], cnBtIn:["并入综合所得","With annual income"],
    cnRsu:["股权激励","Equity"], cnRsuL:["股权激励（RSU、期权）","Equity (RSU, options)"], cnRsuM:["股权激励","Equity"], cnExtra:["其他现金收入","Other cash pay"], cnExtraL:["其他现金收入（签字费、季度奖）","Other cash (sign-on, quarterly bonus)"], cnExtraM:["其他现金","Other cash"], cnPaidR:["股权怎么发","Equity paid"], cnPaidE:["其他现金怎么发","Other cash paid"],
    cnAvg1:["均摊到","Averaged over"], cnK1:["每年",""], cnK2:["笔，发","payments a year for"], cnK3:["年","years"], cnKm1:["每年几笔","Payments a year"], cnKm2:["发几年","For how many years"],
    cnCny:["人民币","Yuan"], cnUsd:["美元","US dollars"], cnFx:["汇率","Exchange rate"],
    cnSubT:["补贴","Allowances & subsidies"], cnSubAdd:["＋ 添加补贴","＋ Add an allowance"], cnSubPh:["补贴名称","Allowance"], cnSubY:["按年的补贴","Yearly allowances"], cnSubS:["一次性补贴","One-time allowances"], cnSubOnce:["一次性","One-time"], cnSubYrs:["发几年","Multi-year"], cnSubW:["并入工资计税","Taxed with pay"], cnSubO:["按 20% 计税","Taxed at a flat 20%"], cnSubN:["免税","Tax-free"], cnTaxW:["并入工资","With pay"], cnTaxO:["按 20%","Flat 20%"], cnTaxN:["免税","Tax-free"], cnCash:["现金","Cash"], cnNc:["非现金","Non-cash"], cnHow:["现金还是非现金","Cash or non-cash"],
    cnDedTitle:["五险一金与扣除","Insurance, housing fund & deductions"], cnDedHint:["按月","Monthly"], cnSiT:["五险一金","Social insurance & housing fund"], cnSiBase:["社保基数","Insurance base"], cnHfBase:["公积金基数","Housing fund base"], cnHfRate:["公积金比例 %","Housing fund %"],
    cnDedT:["专项附加扣除","Additional deductions"], cnHouse:["住房","Housing"], cnHouseNo:["无","None"], cnRent:["租房","Renting"], cnLoan:["房贷利息","Mortgage interest"], cnKids:["子女（个）","Children"], cnElder:["赡养老人（每月）","Elder care / mo"], cnOther:["其他扣除（每月）","Other / mo"],
    cnMonT:["各月到手","Take-home by month"], cnColMon:["月份","Month"], cnColTax:["个税","Tax"], cnColNet:["到手","Net"],
    payList:["每笔实收","Each paycheck"],
    payDate:["到账日","Date"],
    payDesc:["说明","Note"],
    payType:["类型","Type"],
    payAmt:["到手金额","Net amount"],
    payPh:["",""],
    payEmpty:["本月还没有记录。","No paychecks this month."],
    payAdd:["记一笔到账","Add a paycheck"],
    payTotal:["本月实收合计","Actual pay this month"],
    payVs:["实收 vs 测算","Actual vs estimate"],
    estNetM:["测算到手 / 月","Estimated net / mo"],
    diff:["差额","Difference"],
    ytd:["今年累计实收","Actual YTD"],
    calcCta:["还没发薪、或想试算涨薪？","Not paid yet, or testing a raise?"],
    calcOpen:["打开到手测算 →","Open the estimator →"],
    comp:["薪资构成","Compensation"],
    compHint:["金额按「年」填写 · 时薪除外","Annual amounts · except hourly"],
    incNamePh:["收入名称","Income name"],
    payoutM:["月薪","Monthly"],
    payoutSM:["半月薪","Semi-monthly"],
    payoutBW:["双周薪","Bi-weekly"],
    payoutW:["周薪","Weekly"],
    payoutD:["日薪","Daily"],
    payoutH:["时薪","Hourly"],
    payoutL:["单笔","One-off"],
    hrRate:["时薪","Rate"],
    hrPer:["/小时 ×","/hr ×"],
    hrWk:["小时/周 ×","hrs/wk ×"],
    hrYr:["周/年","wks/yr"],
    addInc:["＋ 添加收入项（RSU / 签字费 / 副业）","＋ Add income (RSU / signing / side gig)"],
    pretaxTitle:["税前扣除与雇主福利","Pre-tax & employer benefits"],
    pretaxHint:["扣在薪资上，按年","Deducted from salary · annual"],
    ret401:["退休账户 401(k)","Retirement 401(k)"],
    units:["填写口径","Units"],
    unitPct:["% 薪资","% of salary"],
    unitAmt:["$ 金额","$ amount"],
    trad:["Traditional（税前）","Traditional (pre-tax)"],
    rothL:["Roth（税后）","Roth (after-tax)"],
    tradHint:["现在不缴税，取出时按收入缴税","No tax now; taxed as income when withdrawn"],
    rothHint:["现在照常缴税，将来取出免税","Taxed now; withdrawals later are tax-free"],
    unitNote:["两格都是自己从工资里存的部分，按上方「填写口径」填 % 或金额；公司配比在下一行单独填，不用算进来。不确定就先只填 Traditional。","Both boxes are what you defer from your own paycheck, in the unit picked above; the employer match goes in the row below. If unsure, fill Traditional only."],
    matchRateL:["公司配比 %","Employer match %"],
    matchCapL:["计入上限（%薪资）","Match cap (% salary)"],
    vestL:["已归属 vesting %","Vested %"],
    healthT:["医疗账户 HSA / FSA","Health HSA / FSA"],
    hsaL:["HSA 自缴（$/年）","HSA employee ($/yr)"],
    hsaErL:["HSA 雇主缴存（$/年）","HSA employer ($/yr)"],
    hsaCapL:["HSA 额度口径","HSA coverage"],
    hsaSelfL:["自保","Self"],
    hsaFamL:["家庭","Family"],
    premL:["医保保费（税前，$/年）","Health premium (pre-tax, $/yr)"],
    fsaDepL:["Dependent Care FSA（$/年）","Dependent Care FSA ($/yr)"],
    rowFsa:["专款扣款 FSA / 保费","Earmarked FSA / premium"],
    rowPkg:["Package 税前总值","Total package (pre-tax)"],
    fsaL:["医疗 FSA（$/年）","Medical FSA ($/yr)"],
    esppT:["员工持股 ESPP","ESPP"],
    esppC:["扣款（%薪资）","Contribution (% salary)"],
    esppD:["折扣率（%）","Discount (%)"],
    locT:["地区与身份","Location & status"],
    stateL:["工作所在州","Work state"],
    statusL:["签证 / 税务身份","Visa / tax status"],
    fileL:["婚姻 / 报税方式","Filing status"],
    spL:["配偶税前薪资（$/年）","Spouse’s gross salary ($/yr)"],
    treatyL:["税收协定（Tax Treaty）","Tax treaty"],
    treatyAmtL:["自定义免税额（$/年）","Custom exemption ($/yr)"],
    cRateL:["自定义州税率（%）","Custom state rate (%)"],
    cSdL:["州标准扣除（$）","State standard deduction ($)"],
    realNet:["真实到手（测算）","Real take-home (estimate)"],
    netMo:["每月真实到手","Real net / month"],
    netMoNote:["薪资发放部分，单笔入账单独计","Salary portion · one-offs land separately"],
    netYr:["全年到手现金","Net cash / year"],
    intoAcctT:["进入账户（非现金）","Into accounts (non-cash)"],
    colItem:["项目","Item"],
    colYear:["每年","Per year"],
    colMonthAvg:["每月（均摊）","Per month (avg)"],
    rowGross:["总收入 Gross","Gross income"],
    rowPretax:["税前扣除 401(k)/HSA","Pre-tax 401(k)/HSA"],
    rowFed:["联邦税","Federal tax"],
    rowState:["州（+市）税","State (+local) tax"],
    rowEff:["有效税率","Effective rate"],
    annualBasis:["全年口径","annual basis"],
    perIncome:["每笔收入的税后","After-tax by income"],
    perIncomeNote:["单笔收入按叠加在薪资之上的边际税率单独计税","One-off income is taxed at the marginal rate stacked on salary"],
    colInc:["收入项","Income"],
    colGross:["税前","Gross"],
    colTax:["税","Tax"],
    colNet:["到手","Net"],
    resetPlanBtn:["恢复为上月","Restore last month"],
    secMonthly:["每月","MONTHLY"],
    fixedTitle:["固定支出","Fixed costs"],
    fixedSub:["按「月」· 小计","Monthly · subtotal"],
    fixedPh:["支出名称","Expense name"],
    fixTermPh:["∞","∞"],
    addFixedBtn:["＋ 添加固定支出","＋ Add fixed cost"],
    sbT:["订阅","Subscriptions"], sbAdd:["＋ 添加订阅","＋ Add subscription"], sbName:["平台","Service"], sbAmt:["费用","Cost"], sbPer:["扣费方式","Billing"], sbNext:["下次扣费","Next charge"], sbEnd:["到期","Ends"], sbCard:["信用卡/借记卡","Credit/debit card"], sbRb:["可报销","Reimbursable"], sbRbS:["可报销","Reimb."], sbNote:["备注","Note"],
    envTitle:["月度预算信封","Monthly envelopes"],
    dispL:["可支配","Disposable"],
    perMo:["/月","/mo"],
    envPh:["用途","Purpose"],
    catSpend:["消费","Spending"],
    catInvest:["投资","Investing"],
    catSave:["储蓄","Saving"],
    catRepay:["还款","Repayment"],catRepayS:["还款","Repay"],
    envLoanNone:["不关联借款","No loan"], rpNoRec:["未记录借款","Loan not recorded here"],
    envLoanL:["还哪笔借款","Which loan"],
    envLoanAmt:["扣多少","Toward the loan"],
    envLoanLeft:["剩余待还","Still due"],
    envGoalNone:["不绑目标","No goal"],
    addEnvBtn:["＋ 添加信封","＋ Add envelope"],
    secProjects:["项目","PROJECTS"],
    newPjBtn:["＋ 新建项目","＋ New project"],
    pjNamePh:["项目名称","Project name"],
    pjDescPh:["项目描述","Description"],
    pjBudgetPh:["总预算","Budget"],
    used:["已用","Used"],
    left:["剩余","Left"],
    pjSubPh:["子项","Sub-item"],
    addSubBtn:["＋ 添加子项","＋ Add sub-item"],
    secLump:["单笔入账","ONE-OFF"],
    lmWhen:["到账月份","Lands in"],
    addLumpBtn:["＋ 新建入账","＋ New one-off"],
    lmNew:["新建单笔入账","New one-off"],
    lmNewDesc:["单笔入账（年终奖、RSU、退税等）单独一个池子分配，不占月度信封额度。","A one-off (bonus, RSU, a refund) gets its own pool to allocate, outside the monthly envelopes."],
    lmSrcL:["来源","Source"],
    lmSrcPay:["实收的一笔","An actual paycheck"],
    lmSrcCalc:["测算里的单笔收入","From the estimator"],
    lmPayL:["选择实收记录","Pick the paycheck"],
    lmPayPh:["选择一笔…","Choose one…"],
    lmNoPays:["还没有实收记录。先到「收入与到手 · 实收记账」记下这笔到账，再回来建池子。","No paychecks recorded yet. Log the payment under Income · Actual pay first, then come back."],
    lmPayNote:["金额直接用实收的到账金额，不再计税。","The amount is taken as received — no tax is applied again."],
    lmIncL:["单笔收入","One-off income"],
    lmIncNew:["＋ 新建一笔（税前）","＋ Add a new one (gross)"],
    lmNameL:["名称","Name"],
    lmNamePh:["年终奖 / RSU","Bonus / RSU"],
    lmGrossL:["税前金额","Gross amount"],
    lmCalcNote:["按叠加在薪资之上的边际税率计税，池子按税后净额分配。","Taxed at the marginal rate stacked on salary; the pool is the net amount."],
    lmCreateBtn:["创建池子","Create pool"],
    lmFromPay:["来自实收","From actual pay"],
    lmDel:["删除这笔单笔入账","Delete this one-off"],
    pjDel:["删除这个项目","Delete this project"],
    glDel:["删除这个目标","Delete this goal"],
    onceSuffix:["（一次）"," (one-time)"],
    lumpPh:["用途","Purpose"],
    addLumpRow:["＋ 添加条目","＋ Add line"],
    secOverview:["规划总览","PLAN OVERVIEW"],
    secYear:["跨期总览","THE ROAD AHEAD"],
    yrSpanL:["时间跨度","Span"],
    yrTotalL:["到手合计","Total in"],
    yrTotalSub:["现金 + 税前福利","cash + pre-tax benefits"],
    yrRateL:["净增财富率","Wealth-added rate"],
    yrSavedL:["净增财富","Wealth added"],
    yrOutL:["支出合计","Spent"],
    yrWhere:["资金去向","Allocation breakdown"],
    yrWhereSub:["这段时间每一笔固定支出、信封、单笔入账分配与未分配结余","Fixed costs, envelopes, one-off allocations and what's left unallocated"],
    yrWealthSub:["同期进入账户和没有花掉的钱","What lands in accounts or stays unspent"],
    yrGapL:["超支缺口","Shortfall"],
    yrWealth:["净增财富构成","Wealth added breakdown"],
    yrEmpty:["还没有规划条目","No planned lines yet"],
    yrColY:["年","Year"],
    yrColShare:["占到手","Share"],
    colAlloc:["分配","Allocation"],
    planBaseL:["额度基准","Basis"],
    jumpHint:["点击跳到对应的规划","Jump to this plan section"],
    colMonth:["每月","Per month"],
    colShare:["占比","Share"],
    rowNetCash:["到手现金","Net cash"],
    amtPh:["金额","Amount"],
    notePh:["备注（可选）","Note (optional)"],
    addEntryBtn:["记一笔","Add"],
    usageTitle:["额度用量：实际 vs 规划","Budget usage: actual vs plan"],
    acctT:["进入账户","Into accounts"],
    acctAmt:["入账金额","Amount"],
    mergeTip:["合并信封","Merge envelopes"],
    mergeInto:["并入","Merge into"],
    mergeOk:["合并","Merge"],
    mergeCancel:["取消","Cancel"],
    acctKindL:["账户","Account"],
    acctAdd:["＋ 记一笔入账","+ Add deposit"],
    acctEmpty:["本月还没记入账","No deposits logged this month"],
    acctTotal:["本月入账合计","Deposits this month"],
    statOut:["本月实际支出","Spent this month"],
    statOutNote:["含已记的固定支出","incl. logged fixed costs"],
    statIn:["本月到手","Income this month"],
    statNet:["本月结余","Net this month"],
    statNetNote:["到手 − 实际支出","income − spending"],
    colCat:["分类","Category"],
    colUsed:["已用 / 额度","Used / limit"],
    flowTitle:["本月流水","This month"],
    sortDate:["时间","Date"], sortAmt:["金额","Amount"],
    bulkPickPh:["选择信封…","Pick envelope…"], bulkOr:["或","or"], bulkNewPh:["新信封名称","New envelope name"], bulkAmtTip:["本月额度（可留空）","Monthly amount (optional)"], bulkCreate:["新建并归入","Create & move"],
    flowList:["列表","List"],
    flowChart:["图","Chart"],
    calHint:["颜色深浅 = 当天支出 · 点某一天看明细","Darker = more spent · click a day for detail"],
    flowEmpty:["本月还没有记录。上面记第一笔。","No entries yet. Add your first one above."],
    cardNetM:["到手现金 / 月","Net cash / mo"],
    cardDisp:["可自由支配 / 月","Disposable / mo"],
    cardRate:["储蓄投资率","Savings & investing rate"],
    cardInv:["投资 / 月","Investing / mo"],
    chartsLabel:["显示图表","Charts"],
    planned:["规划","Planned"],
    onPace:["按日配速应为","On pace"],
    chTrend:["月度收支趋势","Income vs spending"],
    chCum:["累计储蓄 / 投资","Cumulative savings"],
    chPace:["月内消费累积速度","Spending pace this month"],
    chTax:["税负与扣除拆解（年）","Tax & deductions (annual)"],
    chSpan:["跨期规划：每月去向","Plan over a span: month by month"],
    chSpanSub:["柱高＝当月到手，分段为固定 / 消费 / 储蓄 / 投资 / 未分配","Bar = net cash that month, split into fixed / spending / saving / investing / unallocated"],
    chStack:["分类支出趋势","Spending by category"],
    chVs:["规划 vs 实际","Plan vs actual"],
    chSr:["储蓄率趋势","Savings-rate trend"],
    chDow:["消费的星期分布","Spending by weekday"],
    chHeat:["消费热力图","Spending heatmap"],
    chWi:["涨薪敏感度","Raise sensitivity"],
    chK:["401(k) 供款率","401(k) contribution rate"],
    chBr:["联邦税档阶梯","Federal bracket ladder"],
    srSub:["（到手 − 支出）÷ 到手，按月","(income − spending) ÷ income, by month"],
    vsEmpty:["还没有信封，去「支出规划」加一个。","No envelopes yet — add one in Planning."],
    vsLegPlan:["规划额度","Planned"],
    vsLegAct:["实际支出（超额转红）","Actual (red if over)"],
    pjNew:["新建项目","New project"],
    pjNewDesc:["一段时间内的集中花销。创建后可以在卡片里加子项。","Concentrated spending over a period. Once created you can add sub-items."],
    fDesc:["项目描述","Description"],
    fStart:["开始日期","Start date"],
    fEnd:["结束日期","End date"],
    pjNamePh2:["",""],
    pjDescPh2:["",""],
    cancel:["取消","Cancel"],
    createPjBtn:["创建项目","Create project"],
    wipeTitle:["清空数据","Reset data"],
    wipeEntriesBtn:["只清记账流水","Entries only"],
    wipeAllBtn:["清空全部数据","Everything"],
    wipeBackup:["先导出一份备份 →","Export a backup first →"],
    wipeAsk:["确认请输入","To confirm, type"],
    wipeWord:["清空","RESET"],
    close:["关闭","Close"],
    applyImport:["应用导入","Apply import"],
    rcBookL:["账面流动余额","Book balance"], rcCorL:["累计校正额","Total corrections"], rcShownL:["显示的流动余额","Shown balance"],
    rcHistL:["对账记录","History"], rcDateL:["对账日期","Date"], rcRealL:["校正余额","Corrected balance"], rcNoteL:["备注","Note"],
    rcSaveL:["记录对账","Save"], rcCorOne:["校正额","Correction"], rcDateCol:["日期","Date"], rcShownCol:["显示余额","Shown"],
    tipResize:["拖右下角可调高度","Drag the corner to resize"], tipDetail:["点击查看明细","Click for details"],
    tipColW:["拖动调整宽度 · 双击还原","Drag to resize · double-click to reset"], tipYear:["年份","Year"], tipMonth:["月份","Month"],
    tipSearch:["搜索","Search"], tipClear:["清空","Clear"], tipChgDate:["改日期","Change date"], tipBackTypes:["返回类型汇总","Back to types"],
    tipGroupBy:["分类方式","Group by"], noPayWin:["这段时间没有到账记录","No pay recorded in this window"], noRecWin:["这段时间还没有到账或记账","Nothing recorded in this window"],
    balTitle:["余额","Balance"], balLiquid:["流动余额","Liquid"], balSave:["账户","Accounts"], balInvest:["总投资额","Invested"], balTotal:["合计","Total"],
    obBtn:["起始余额","Starting balance"], obLiquidL:["起始流动余额","Starting liquid"],
    obInvestL:["起始投资额","Starting invested"], obSaveL:["起始账户余额","Starting accounts"], obFromL:["起算日期","Count from"],
    secGoals:["目标","GOALS"], addGoalBtn:["＋ 新建目标","＋ New goal"],
    goalNamePh:["目标名称","Goal"], goalTargetPh:["目标金额","Target"],
    goalSavedL:["已攒","Saved"], goalBump:["＋ 记一笔","＋ Add"],
    csvBtn:["导入 CSV","Import CSV"], csvTitle:["导入账单 CSV","Import transactions"],
    csvDesc:["粘贴银行或信用卡导出的 CSV。自动找日期列、金额列和商户名，不用手动对应列。","Paste a CSV exported from your bank or card. Date, amount and merchant columns are detected automatically."],
    csvParseBtn:["解析","Parse"], csvBack:["重新粘贴","Start over"],
    csvEnvL:["全部归入","Assign all to"], csvImportBtn:["确认导入","Import"],
    impFlag:["非理性消费","Impulse"], bmL:["算在","Counts in"],
    rbL:["可报销","Reimbursable"], rbOnly:["只看未报销","Pending only"], rbFull:["全额报销","In full"], rbPart:["部分报销","In part"], rbAmtL:["报销金额","Amount back"], rbNo:["未报销","Pending"], rbDue:["未报销","Reimbursements due"], rbYes:["已报销","Reimbursed"], rbOnL:["报销日期","Received on"],
    fxTitle:["互动反馈","Reactions"], fxSub:["记账时的动画与吐槽","Animations and remarks as you log"],
    fxToneL:["语气","TONE"], fxModeL:["展示方式","DISPLAY"], fxBigL:["单笔大额支出门槛","Large expense threshold"],
    fxBigPh:["留空 = 不提醒","Empty = off"],
    fxEveryL:["情绪价值","Emotional value"], fxEverySub:["每笔消费都会触发互动。","Every expense triggers a reaction."], fxEverySubOff:["只在入账、超支等关键时刻互动。","Only at key moments like pay or overspending."], fxTry:["试一下","Try it"],
    fxCmTitle:["自定义文案","Custom lines"], fxCmSub:["加入后会和内置文案一起随机出现。选「所有语气」则任何语气下都可能出现。","Your lines join the built-in ones at random. \"All tones\" means it can appear in any tone."],
    fxCmEvL:["事件","Event"], fxCmToneL:["语气","Tone"], fxCmTextL:["文案","Line"], fxCmTextPh:["写一句…按回车添加","Write a line… Enter to add"],
    fxCmAdd:["添加","Add"], fxCmPreview:["预览","Preview"], fxCmEmptyL:["还没有自定义文案","No custom lines yet"], fxCmMine:["我的文案","My lines"],
    syncBtn:["同步","Sync"], syncTitle:["文件同步","File sync"],
    syncDesc:["数据读写到你自己的一个 JSON 文件。把它放进 iCloud / Dropbox / OneDrive 的同步目录，改动自动写回，打开自动读取。","Your data is read and written to a JSON file you own. Keep it in an iCloud / Dropbox / OneDrive folder and changes sync themselves."],
    syncPickNew:["新建同步文件","Create a file"], syncPickOpen:["选择已有文件","Open existing"],
    syncGrant:["恢复同步（需要重新授权）","Reconnect (permission needed)"],
    syncUnlink:["断开","Disconnect"], syncNow:["立即同步","Sync now"],
    syncNone:["未连接","Not connected"],
    locateBtn:["定位数据文件","Locate the file"],
    locateRetry:["重试写入","Retry"],
    locateGrantBtn:["恢复同步","Reconnect"],
    locateTitleGrant:["同步已暂停，需要重新授权","Sync is paused — permission needed"],
    locateBodyGrant:["浏览器重启后会收回文件权限。点「恢复同步」授权一次，期间的改动会立刻补写进文件；改动一直保存在这个浏览器里，没有丢。","Restarting the browser revokes file permission. Click Reconnect to allow it once — everything you changed meanwhile is written straight to the file. Nothing is lost."],
    syncTipFail:["写入失败，点击查看","Write failed — click for details"],
    locateTitleFail:["数据没能写进文件","Changes aren't reaching the file"],
    locateBodyFail:["最近一次写入失败了。改动仍然保存在这个浏览器里，没有丢。点「重试写入」再试一次；还是不行就用同步弹窗里的「选择已有文件」重新指一次文件。","The last write failed. Your changes are still saved in this browser — nothing is lost. Click Retry, or re-point at the file via Open existing in the sync dialog."],
    locateLater:["以后再说","Later"],
    locateTitleNew:["这台设备还没连上你的数据文件","This device isn't connected to your data file yet"],
    locateTitleGone:["找不到数据文件了","Your data file can't be found"],
    locateBodyNew:["如果你在别的浏览器或设备上建过 truenet-data.json，点「定位数据文件」选中它，之后这台设备就会自动读取和写回，不用再操心。","If you created truenet-data.json in another browser or on another device, click Locate the file and pick it — this device will then read and write it automatically."],
    locateHintNew:["常见位置：iCloud Drive / Dropbox / OneDrive 里你放它的那个文件夹。文件授权按浏览器分开保存，所以每个浏览器只需要指一次。","Common spots: the iCloud Drive / Dropbox / OneDrive folder you saved it in. File permission is stored per browser, so you only need to point at it once in each."],
    locateHintGone:["文件被移动、改名或所在云盘目录还没同步下来时会这样。选中它的新位置即可，本机数据不会丢。","This happens when the file was moved or renamed, or its cloud folder hasn't synced down yet. Pick its new location — nothing on this device is lost."],
    syncTipOn:["已同步到文件","Syncing to file"],
    syncTipOff:["仅存在这个浏览器","This browser only"],
    syncTipGrant:["需要重新授权，点击继续","Permission needed — click to allow"],
    syncUnsupported:["这个浏览器不支持直接读写本地文件。桌面版 Chrome 或 Edge 可以；Safari、Firefox 和手机浏览器请继续用「导出 / 导入」。","This browser cannot read and write local files directly. Desktop Chrome or Edge can; on Safari, Firefox and mobile, keep using Export / Import."],
    syncTip:["两台设备同时改会撞车，云盘只保留最后写入的那份。","Editing on two devices at once collides — the last write wins."],
    glNew:["新建存钱目标","New savings goal"],
    glNewDesc:["设一个要攒到的金额和截止日期，工具会算出每月要存多少。和项目相反：项目是花，目标是攒。","Set an amount and a date; the tool works out how much to put aside each month. The opposite of a project: projects spend, goals accumulate."],
    createGlBtn:["创建目标","Create goal"],
    fTargetL:["目标金额","Target amount"], fDueL:["截止日期","Target date"],
    /* 云同步、导入导出 */
    cloudL:["同步与备份","Sync & backup"], bakL:["备份","Backup"], bakGo:["恢复","Restore"], bakSure:["确认恢复","Confirm"], bakIng:["恢复中","Restoring"], bakDone:["已恢复到 ","Restored to "], bakWeek:["每周","Weekly"], bakWipe:["清空前","Before reset"], bakImp:["导入前","Before import"], bakRes:["恢复前","Before restore"], bakErr:["没能恢复，检查网络后再试一次。","Could not restore. Check your connection and try again."], rename:["重命名","Rename"], curSw:["切换币种","Switch currency"], keyNew:["更换密钥","Change key"], cWait:["连接中","Connecting"], cOk:["已同步","Synced"], cSave:["同步中","Syncing"], cOff:["离线 · 已存本机","Offline · saved here"], cNone:["未连接 · 只存在本机","Not connected · this device only"], cErr:["同步失败","Sync failed"],
    cNow:["立即同步","Sync now"], cLast:["上次同步","Last synced"], ioPick:["选择文件","Choose file"], ioCopy:["复制","Copy"], ioCopied:["已复制","Copied"], ioDl:["下载","Download"], ioDlErr:["没能保存文件，可以用「复制」。","Could not save the file — use Copy instead."],
    /* 手机版 */
    mDate:["日期","Date"], mPrev:["上个月","Previous month"], mNext:["下个月","Next month"], mMore:["更多","More"], mAllCats:["全部","All"], mNote:["备注","Note"],
    mAmt:["金额","Amount"], mCat:["分类","Category"], mBack:["退格","Backspace"], mUndo:["撤销","Undo"], mDone:["完成","Done"], mDel:["删除","Delete"], mDelAsk:["确认删除","Delete?"],
    mThisMon:["本月","This month"], mAcross:["跨期","Range"], mPlPj:["项目","Projects"], mPlOv:["总览","Overview"], mProj:["项目","Projects"], mGoal:["存钱目标","Savings goals"], mLump:["单笔入账","One-off income"],
    mIntoAcct:["进入账户","Into accounts"], mPerMo:["月均","Avg / mo"], mSix:["近 6 个月 · 月均","6 months · avg"], mSixM:["近 6 个月","Last 6 months"], mSpanSum:["合计","Total"],
    mOut:["支出","Spent"], mIn:["收入","Income"], mNet:["结余","Net"], mUsage:["额度用量","Budget use"], mRecs:["明细","Entries"], mLimit:["额度","Limit"], mCal:["日历","Calendar"], mSplit:["拆分子项","Split sub-items"],
    mCharts:["图表","Charts"], mPick:["选择","Choose"], mFix:["固定","Fixed"], mBudM:["月预算","Monthly budget"], mEditPj:["编辑项目","Edit project"], mDetail:["明细","Entries"],
    mPayout:["发放频率","Paid"], mYrAmt:["年总额（税前）","Gross per year"], mHpw:["每周小时","Hours / week"], mWpy:["每年周数","Weeks / year"], mAddInc:["＋ 添加收入","＋ Add income"], mHide:["移除这一项","Remove this block"],
    mStatus:["税务身份","Tax status"], mFile:["报税方式","Filing status"], mTreaty:["税收协定","Tax treaty"],
    mByMon:["每月金额","Monthly amount"], mByTot:["总额分期","Total over term"], mMonAmt:["每月金额","Per month"], mTotAmt:["总额","Total amount"], mTerm:["期数","Payments"], mMonthly:["每月","Per month"], mProg:["进度","Progress"], mLogged:["本月已记","Logged this month"],
    mOnce:["单笔","One-time"], mMergeA:["信封","Envelope"], mPjAuto:["区间内新消费默认归入","Auto-assign new spending"], mReimb:["可报销","Reimbursable"], mYearly:["每年重复","Repeats yearly"],
    rpAdd:["记一笔还款","Log a repayment"], mOn:["开","On"], mOff:["关","Off"], mTheme:["外观","Appearance"], mLight:["浅色","Light"], mDark:["深色","Dark"], mLang:["语言","Language"], mImport:["导入","Import"], mExport:["导出","Export"]
  };
  makeT(E){ const o = {}; for (const k in this.STR) o[k] = this.STR[k][E ? 1 : 0]; return o; }
  CAT = { spend:'var(--violet)', save:'var(--cyan)', invest:'var(--green)', repay:'var(--rep)' };
  ACCT_KINDS = [
    { id:'t401', zh:'401(k) 自缴', en:'401(k) employee', g:'401(k)', c:'var(--violet)' },
    { id:'roth', zh:'Roth 401(k)', en:'Roth 401(k)', g:'401(k)', c:'var(--violet)' },
    { id:'match', zh:'雇主 match', en:'Employer match', g:'401(k)', c:'var(--violet)' },
    { id:'hsa', zh:'HSA 自缴', en:'HSA employee', g:'HSA', c:'var(--amber)' },
    { id:'hsaEr', zh:'HSA 雇主缴存', en:'HSA employer', g:'HSA', c:'var(--amber)' },
    { id:'ira', zh:'IRA / Roth IRA', en:'IRA / Roth IRA', g:'IRA', c:'var(--pink)' },
    { id:'espp', zh:'ESPP 买入', en:'ESPP purchase', g:'ESPP', c:'var(--green)' } ];
  /* 只在当前设备、当前这次打开有效的界面状态：不存盘、不导出 */
  UIK = ['cvOpen','cvP','qCur','swOpen','swDraft','swArm','io','ioText','fltOpen','fltPos','offOpen','offPos','ptOpen','ptPos','ptDraft','fxBurst','fxMenu','fxCm','pjModal','help','wipe','ioErr','ioOk','csv','syncErr','syncBusy','syncOpen','glModal','lmModal','delArm','tip','firstRun','envEdit','mvOpen','mvDraft','invForm','wdDraft','rcOpen','rcDraft','rcDelArm',
    'cloud','cloudAt','canDl','csid','baks','bakArm','bakBusy','bakMsg','bakBad','nameEd','nameDraft','mob','mTab','mSheet','mAmt','mDate','mImp','qBm','mToast','mLed','mPl','mOpen','mQ','mArm','scArm','scOpen','scCmp','cmp','sbOpen','sbArm','sbOrd','rbPop','rbPart','rbF'];
  state = Object.assign(this.load(), { mob:this.isMob() });

  /* ---------- state ---------- */
  uid(){ return 'x' + Math.random().toString(36).slice(2, 8); }
  isoLocal(d){ const x = d || new Date();
    return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); }
  pjKey(pid, sid){ return 'pj:' + pid + (sid ? ':' + sid : ''); }
  statPopWire(){ if (this._statPopOn) return; this._statPopOn = true;
    window.addEventListener('mousedown', e => { if (this.state.statPop && !(e.target.closest && e.target.closest('[data-stat-pop]'))) this.setState({ statPop:null }); }); }
  colW(key, def){ if (this.state[key] != null) return this.state[key]; let v = 0; try { v = +localStorage.getItem('truenet.' + key); } catch (_) {} return v >= 60 ? v : def; }
  envColW(){ return this.colW('envColW', 108); }
  startColDrag(ev, key, def){ key = key || 'envColW'; def = def || 108; ev.preventDefault(); ev.stopPropagation();
    const x0 = ev.clientX, w0 = this.colW(key, def), bs = document.body.style, cur0 = bs.cursor, us0 = bs.userSelect, dk = key + 'Drag';
    bs.cursor = 'col-resize'; bs.userSelect = 'none'; this.setState({ [dk]:true });
    const mv = e => this.setState({ [key]:Math.round(Math.max(60, Math.min(420, w0 + e.clientX - x0))) });
    const up = () => { window.removeEventListener('mousemove', mv); window.removeEventListener('mouseup', up);
      bs.cursor = cur0; bs.userSelect = us0; this.setState({ [dk]:false });
      try { localStorage.setItem('truenet.' + key, String(this.colW(key, def))); } catch (_) {} };
    window.addEventListener('mousemove', mv); window.addEventListener('mouseup', up); }
  pjParse(k){ if (typeof k !== 'string' || k.slice(0, 3) !== 'pj:') return null; const a = k.split(':'); return { pid:a[1], sid:a[2] || null }; }
  ym(d){ return this.isoLocal(d).slice(0, 7); }
  shiftMonth(m, k){ const [y, mo] = m.split('-').map(Number); return new Date(Date.UTC(y, mo - 1 + k, 1)).toISOString().slice(0, 7); }
  defaults(){
    return {
      v:2, tab:null, month:this.ym(new Date()), incomes:[], stateId:'TX', statusId:'cit', treatyId:'none', treatyAmt:0, customRate:5, customSd:0,
      pretax:{ mode:'pct', t401:0, roth:0, hsa:0, hsaEr:0, hsaFam:false, fsa:0, fsaDep:0, prem:0, matchRate:0, matchCap:0, vest:100, espp:0, esppDisc:15 },
      fixed:[], plans:[], lumps:[], projects:[], pjOpen:{}, entries:[], fixOpen:true, hid:{}, incView:'pay', io:null, hist:{}, carryFrom:null, pays:[], accts:[],
    };
  }
  load(){
    try {
      const raw = JSON.parse(localStorage.getItem(this.K) || 'null');
      if (raw && raw.v === 2) return this.normalize(raw);
    } catch (err) {}
    const d = this.defaults();
    d.firstRun = true;
    return window.__tnWeb ? this.blank() : d;
  }
  normalize(raw){
    const d = this.defaults();
    {
      {
        const s = Object.assign(d, raw);
        s.statPop = null; s.axExInv = false; s.envColWDrag = false; s.catColWDrag = false;
        s.pretax = Object.assign({}, d.pretax, raw.pretax || {});
        const fix = r => (r && r.cat === 'reserve') ? Object.assign({}, r, { cat:'invest' }) : r;
        s.plans = (s.plans || []).map(fix); s.lumps = (s.lumps || []).map(fix);
        const payIds = (s.pays || []).map(p => p.id);
        if (!Array.isArray(s.accts)) s.accts = [];
        s.incomes = (s.incomes || []).filter(i => !i.payRef || payIds.indexOf(i.payRef) >= 0);
        const lumpSrc = (s.incomes || []).filter(i => i.payout === 'lump').map(i => i.id);
        s.lumps = s.lumps.filter(l => lumpSrc.indexOf(l.src) >= 0);
        s.hist = raw.hist || {}; s.carryFrom = null;
        s.io = null; s.pjModal = null; s.help = false; s.wipe = null; s.ioErr = ''; s.ioOk = ''; s.csv = null;
        s.syncErr = ''; s.syncFail = false; s.syncBusy = false; s.syncOpen = false; s.glModal = null; s.lmModal = null;
        return s;
      }
    }
  }
  componentDidUpdate(){
    this.applyTheme();
    if (this._noSave) { this._noSave = false; return; }
    clearTimeout(this._sv);
    this._sv = setTimeout(() => this.saveNow(), 400);
  }
  saveNow(){
    clearTimeout(this._sv); this._sv = null;
    const snap = this.snapshot();
    if (this._cm && !this._cLock) { this.cStamp(); snap.csid = this._cm.sid = this.uid() + Date.now().toString(36); }
    try {
      localStorage.setItem(this.K, JSON.stringify(snap));
    } catch (err) {}
    if (this._cm) { this.cMetaSave(); this.cFlushSoon(document.visibilityState === 'hidden' ? 0 : 1200); }
    if (this.fh && !this._applying){
      const k = this.dataKey();
      if (k !== this._lastWritten){ clearTimeout(this._sy); this._sy = setTimeout(() => this.syncWrite(), 900); }
    }
  }
  saveFlush(){ if (this._sv) this.saveNow(); }
  snapshot(){
    const s = Object.assign({}, this.state);
    this.UIK.forEach(k => delete s[k]);
    s.hist = Object.assign({}, s.hist, { [s.month]:this.snapPlan(s) });
    return s;
  }

  /* ---------- file sync (File System Access API) ---------- */
  dataKey(){
    const s = this.snapshot();
    ['savedAt','syncAt','syncName','syncNeedsGrant','syncGone','locateHide','everSynced','syncFlash'].forEach(k => delete s[k]);
    try { return JSON.stringify(s); } catch (err) { return String(Date.now()); }
  }
  canSync(){ return !window.__tnWeb && typeof window !== 'undefined' && !!window.showOpenFilePicker; }
  idb(){ return new Promise((res, rej) => { const r = indexedDB.open('truenet_sync', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
  idbGet(k){ return this.idb().then(db => new Promise(res => {
    const q = db.transaction('kv', 'readonly').objectStore('kv').get(k);
    q.onsuccess = () => res(q.result); q.onerror = () => res(null); })).catch(() => null); }
  idbSet(k, v){ return this.idb().then(db => new Promise(res => {
    const q = db.transaction('kv', 'readwrite').objectStore('kv').put(v, k);
    q.onsuccess = () => res(1); q.onerror = () => res(0); })).catch(() => 0); }
  syncMsg(zh, en){ return this.state.lang === 'en' ? en : zh; }
  applyTheme(){
    try { const h = document.documentElement, th = this.state.theme === 'light' ? 'light' : 'dark';
      if (h.getAttribute('data-theme') !== th) h.setAttribute('data-theme', th);
      h.toggleAttribute('data-mob', !!this.state.mob);
      if (window.__tnWeb) { const nm = this.state.appName || 'Truenet'; if (document.title !== nm) document.title = nm; }
      const mt = window.__tnWeb && document.querySelector('meta[name=theme-color]'); if (mt) mt.content = th === 'light' ? '#f5f7fa' : '#0d1524'; } catch (err) {}
  }
  componentDidMount(){
    this.applyTheme();
    this.mobInit(); this.cloudInit();
    /* 第一次打开（浏览器里还没有数据）时，直接载入示例数据文件；读不到就保持内置默认数据 */
    if (this.state.fxBurst || this.state.fxMenu || this.state.fxCm) this.setState({ fxBurst:null, fxMenu:false, fxCm:null });
    this._fxZ = setTimeout(() => this.fxZeroCheck(), 1400);
    this._fxEsc = ev => { if (ev.key !== 'Escape') return; if (this.state.fxBurst) this.fxClose(); else if (this.state.rbPop) this.setState({ rbPop:null, rbPart:null }); };
    window.addEventListener('keydown', this._fxEsc);
    this._qKey = ev => {
      if (ev.key !== 'Enter' || this.state.mob) return;
      if (!this.n(this.state.qAmt)) return;
      ev.preventDefault(); this.addEntry();
    };
    window.addEventListener('keydown', this._qKey);
    /* 记账日期不沿用上次打开时选的日子：当天重新加载为今天 */
    try {
      const iso = this.isoLocal(new Date());
      if (this.state.qDate && this.state.qDate !== iso && this.ym(new Date()) === this.state.month) this.setState({ qDate:null });
    } catch (err) {}
    /* 手机：点开数字框，光标停在最右边。先让系统按手指的位置放好，再挪过去；只管刚点开的这一下，再点一次、双击选中都不管 */
    this._onFocus = ev => { this._fw = null; const t = ev.target; if (!this.state.mob || !t || t.tagName !== 'INPUT' || t.type !== 'number') return;
      this._caret = t; const end = () => { const v = t.value; if (v && this._caret === t && document.activeElement === t && !String(window.getSelection())) { t.value = ''; t.value = v; } };
      [0, 60, 250].forEach(ms => setTimeout(end, ms)); };
    this._onTouch = () => { this._caret = null; };
    document.addEventListener('focusin', this._onFocus); document.addEventListener('pointerdown', this._onTouch, true);
    this._onKey = e => {
      if (e.key !== 'Enter') return;
      const t = e.target;
      if (!t || t.tagName !== 'INPUT') return;
      if (t.type === 'checkbox' || t.type === 'radio') return;
      setTimeout(() => { try { t.blur(); } catch (err) {} }, 0);
    };
    document.addEventListener('keydown', this._onKey, true);
    /* 图标的提示：在图标上面，上面放不下就放下面；按下、滚动、移开就收。额度条的提示对着未报销的那一段 */
    this._tip = ev => { const b = ev.type === 'mouseover' && ev.target.closest ? ev.target.closest('[data-tip]') : null, t = b && b.getAttribute('data-tip'); let d = this._tipEl; if (!t) { if (d) d.hidden = true; return; }
      if (!d) { d = this._tipEl = document.createElement('div'); d.className = 'tn-tip'; d.setAttribute('aria-hidden', 'true'); document.body.appendChild(d); }
      d.textContent = t; d.hidden = false; const r = (b.querySelector('.tn-hold') || b).getBoundingClientRect(), w = d.offsetWidth, h = d.offsetHeight;
      d.style.left = Math.max(6, Math.min(window.innerWidth - w - 6, r.left + r.width / 2 - w / 2)) + 'px'; d.style.top = (r.top - h - 5 < 4 ? r.bottom + 5 : r.top - h - 5) + 'px'; };
    this._tipEv = ['mouseover', 'mousedown', 'scroll']; this._tipEv.forEach(k => document.addEventListener(k, this._tip, true)); document.documentElement.addEventListener('mouseleave', this._tip);
    this._envClose = ev => {
      if (!this.state.envEdit) return;
      if (ev && (ev.type === 'pointerdown' || ev.type === 'scroll') && ev.target && ev.target.closest && ev.target.closest('[data-env-pop]')) return;
      this.setState({ envEdit:null });
    };
    window.addEventListener('scroll', this._envClose, true);
    window.addEventListener('resize', this._envClose);
    document.addEventListener('pointerdown', this._envClose, true);
    if (!this.canSync()) return;
    this.idbGet('handle').then(h => {
      if (!h) return;
      this.fh = h;
      this.setState({ syncName:h.name });
      h.queryPermission({ mode:'readwrite' }).then(p => {
        if (p === 'granted') this.syncRead(true);
        else { this.setState({ syncNeedsGrant:true }); this.armGrantPrompt(); }
      });
    });
    this._onFocus = () => { if (this.fh && !this.state.syncNeedsGrant) this.syncRead(true); };
    window.addEventListener('focus', this._onFocus);
  }
  componentWillUnmount(){
    if (this._mqOff) this._mqOff();
    if (this._qKey) window.removeEventListener('keydown', this._qKey);
    if (this._envClose){ window.removeEventListener('scroll', this._envClose, true); window.removeEventListener('resize', this._envClose);
      document.removeEventListener('pointerdown', this._envClose, true); }
    if (this._onFocus) window.removeEventListener('focus', this._onFocus);
    if (this._onKey) document.removeEventListener('keydown', this._onKey, true);
    if (this._tip) { this._tipEv.forEach(k => document.removeEventListener(k, this._tip, true)); document.documentElement.removeEventListener('mouseleave', this._tip); if (this._tipEl) this._tipEl.remove(); }
    if (this._onFocus) { document.removeEventListener('focusin', this._onFocus); document.removeEventListener('pointerdown', this._onTouch, true); }
  }
  attachHandle(h){
    this.fh = h;
    this.idbSet('handle', h);
    this.setState({ syncName:h.name, syncErr:'', syncNeedsGrant:false, syncGone:'', locateHide:false, everSynced:true });
    this.syncRead(true);
  }
  pickSyncFile(create){
    if (!this.canSync()) return;
    const opts = { types:[{ description:'Truenet JSON', accept:{ 'application/json':['.json'] } }], suggestedName:'truenet-data.json' };
    const p = create ? window.showSaveFilePicker(opts) : window.showOpenFilePicker(opts).then(a => a[0]);
    p.then(h => this.attachHandle(h)).catch(() => {});
  }
  armGrantPrompt(){
    if (this._grantArmed) return;
    this._grantArmed = true;
    const go = () => { document.removeEventListener('pointerdown', go, true); this._grantArmed = false;
      if (this.fh && this.state.syncNeedsGrant) this.grantSync(); };
    document.addEventListener('pointerdown', go, true);
  }
  markGone(err){
    const gone = err && (err.name === 'NotFoundError' || err.name === 'NotReadableError');
    if (!gone) return false;
    const name = this.state.syncName || this.state.syncGone || 'truenet-data.json';
    this.fh = null;
    this.setState({ syncName:'', syncNeedsGrant:false, syncGone:name, locateHide:false, syncErr:'' });
    return true;
  }
  grantSync(){
    if (!this.fh) return;
    this.fh.requestPermission({ mode:'readwrite' }).then(p => {
      if (p === 'granted'){ this.setState({ syncNeedsGrant:false }); this.syncRead(true); }
      else this.setState({ syncErr:this.syncMsg('没有拿到文件权限。', 'Permission was not granted.') });
    });
  }
  unlinkSync(){ this.fh = null; this.idbSet('handle', null);
    this.setState({ syncName:'', syncAt:0, syncErr:'', syncNeedsGrant:false }); }
  syncWrite(){
    if (!this.fh) return;
    const key = this.dataKey();
    this._lastWritten = key;
    const payload = this.snapshot();
    payload.savedAt = Date.now();
    this.setState({ savedAt:payload.savedAt });
    this.fh.createWritable().then(w => w.write(JSON.stringify(payload, null, 2)).then(() => w.close()))
      .then(() => this.setState({ syncAt:Date.now(), syncErr:'', syncFail:false }))
      .catch(err => {
        if (this.markGone(err)) return;
        if (err && (err.name === 'NotAllowedError' || err.name === 'SecurityError')){
          this.setState({ syncNeedsGrant:true, syncErr:'' }); this.armGrantPrompt(); return;
        }
        this.setState({ syncFail:true, syncErr:this.syncMsg('写入失败，文件可能被移走或权限失效。', 'Write failed — the file may have moved or permission expired.') });
      });
  }
  syncNowRun(){
    if (!this.fh) return;
    const E = this.state.lang === 'en';
    const flash = msg => { this.setState({ syncFlash:msg }); clearTimeout(this._flashT);
      this._flashT = setTimeout(() => this.setState({ syncFlash:'' }), 2200); };
    this.fh.getFile().then(f => f.text()).then(txt => {
      let r = null; try { r = JSON.parse(txt); } catch (err) {}
      const theirs = (r && r.savedAt) || 0, mine = this.state.savedAt || 0;
      if (theirs > mine){ this.syncRead(true); flash(E ? 'Loaded newer file ✓' : '已读取文件中较新的数据 ✓'); }
      else { this.syncWrite(); flash(E ? 'Saved to file ✓' : '已写入文件 ✓'); }
    }).catch(err => { if (!this.markGone(err)) this.setState({ syncErr:this.syncMsg('读不到文件。', 'Could not read the file.') }); });
  }
  syncRead(apply){
    if (!this.fh) return;
    this.fh.getFile().then(f => f.text()).then(txt => {
      if (!txt.trim()){ this.syncWrite(); return; }
      let r; try { r = JSON.parse(txt); } catch (err) {
        this.setState({ syncErr:this.syncMsg('文件不是合法 JSON。', 'That file is not valid JSON.') }); return; }
      if (!r || r.v !== 2){ this.setState({ syncErr:this.syncMsg('文件不是 Truenet 的数据。', 'That file is not Truenet data.') }); return; }
      const mine = this.state.savedAt || 0, theirs = r.savedAt || 0;
      if (!apply || theirs <= mine){ if (theirs < mine && this.dataKey() !== this._lastWritten) this.syncWrite(); return; }
      this._applying = true;
      ['io','fxBurst','fxMenu','fxCm','pjModal','help','wipe','ioErr','ioOk','csv','syncOpen','syncErr'].forEach(k => { r[k] = (k === 'help' ? false : null); });
      r.help = false; r.syncOpen = this.state.syncOpen; r.syncErr = '';
      r.syncName = this.state.syncName; r.syncAt = Date.now();
      r.syncGone = ''; r.locateHide = true; r.everSynced = true; r.firstRun = false;
      this.setState(r, () => { this._applying = false; this._lastWritten = this.dataKey(); });
    }).catch(err => { if (!this.markGone(err)) this.setState({ syncErr:this.syncMsg('读不到文件。', 'Could not read the file.') }); });
  }

  /* ---------- helpers ---------- */
  n(v){ const f = parseFloat(v); return isFinite(f) ? f : 0; }
  /* ---------- 币种 ----------
     每一笔的币种记在它自己的 cur 里：没写 = 美元，'CNY' = 人民币。
     怎么看由 cvM 决定：split 分币种（默认）、one 只看 cvC、sum 全部折成 cvC；汇率 fxr = 1 美元等于多少人民币，留空就是还没填。
     计算那一大段不用管币种：renderVals 先按看法把账本换成一份「看到的账本」（cvBook）再算，分币种就是美元算一遍、人民币算一遍，再合成一份（cvMix）。
     「看到的账本」只能读。要显示、要编辑某一笔原来的金额用 og(r)；写回去都按 id 找原来那笔 */
  SY = { USD:'$', CNY:'¥' };
  CVL = ['entries','pays','accts','invWd','mv','recons'];
  sym(){ return this._cv ? this._cv.s : '$'; }
  fC(v, y){ const a = Math.abs(v), cents = Math.abs(a - Math.round(a)) > 0.004;
    return (v < 0 ? '-' : '') + y + (cents ? a.toLocaleString('en-US', { minimumFractionDigits:2, maximumFractionDigits:2 }) : Math.round(a).toLocaleString('en-US')); }
  fmt(v){ const c = this._cv; return c ? this.fC(v * c.k, c.s) : this.fC(v, '$'); }
  fmtK(v){ const c = this._cv; if (c) v *= c.k; const a = Math.abs(v), k = a >= 1000 ? (a / 1000).toFixed(a >= 10000 ? 0 : 1) + 'k' : Math.round(a); return (v < 0 ? '-' : '') + this.sym() + k; }
  curOf(r){ return r && r.cur === 'CNY' ? 'CNY' : 'USD'; }
  og(r){ return r && r._o || r; }
  /* 单独一笔：按它自己的币种和原来的金额显示 */
  cs(r){ return this.SY[this.curOf(this.og(r))]; }
  fR(r, k){ const o = this.og(r); return this.fC(this.n(o[k || 'amount']), this.cs(o)); }
  /* 排序、比大小用：都折成美元，没填汇率就按 7 估 */
  av(r){ const o = this.og(r), v = this.n(o.amount); return o.cur === 'CNY' ? v / (this.n((this._R || this.state).fxr) || 7) : v; }
  /* ---------- 记账算在哪个月 ----------
     date 永远是真花钱那天。算在别的月份时，那一笔另存一个 bm（'YYYY-MM'），和 date 同月就不存。
     按月算的（信封、固定支出、月度支出和结余、跨期、逐月对比）一律用 bd(e) / bmOf(e)；余额、对账、日历、热力图、星期分布看的是钱哪天出去的，用 e.date */
  bmOf(e){ const d = (e.date || '').slice(0, 7), b = e.bm; return b && d && b !== d && /^\d{4}-(0[1-9]|1[0-2])$/.test(b) ? b : d; }
  bd(e){ const d = e.date || '', m = d.slice(0, 7), b = this.bmOf(e); return b === m ? d : b > m ? b + '-01' : b + '-' + String(this.daysIn(b)).padStart(2, '0'); }
  withBm(r, b){ const o = Object.assign({}, r); delete o.bm; if (b) { o.bm = b; if (this.bmOf(o) === (o.date || '').slice(0, 7)) delete o.bm; } return o; }
  setBm(id, b){ this.setState(s => ({ entries:s.entries.map(e => e.id === id ? this.withBm(e, b) : e) })); }
  setDate(id, d){ this.setState(s => ({ entries:s.entries.map(e => e.id === id ? this.withBm(Object.assign({}, e, { date:d }), e.bm) : e) })); }
  /* 能选的月份：日期的前一个月到后三个月，已经选了更远的也留着 */
  bmOpts(date, cur){ const m = (date || '').slice(0, 7), ks = [-1, 0, 1, 2, 3].map(k => this.addMon(m, k)); if (cur && ks.indexOf(cur) < 0) ks.push(cur); return ks.sort().map(k => ({ k, label:this.bmL(k, m) })); }
  bmL(k, m){ const y = Math.abs(this.monIdx(k) - this.monIdx(m)) > 6 ? k.slice(0, 4) : ''; return this.state.lang === 'en' ? this.MON[+k.slice(5) - 1] + (y ? ' ' + y : '') : (y ? y + ' 年 ' : '') + (+k.slice(5)) + ' 月'; }
  bmTx(e){ const b = this.bmOf(e), m = (e.date || '').slice(0, 7); return b === m ? '' : (this.state.lang === 'en' ? 'Counts in ' : '算在 ') + this.bmL(b, m); }
  moFull(k){ return this.state.lang === 'en' ? new Date(+k.slice(0, 4), +k.slice(5) - 1, 1).toLocaleString('en', { month:'long' }) + ' ' + k.slice(0, 4) : k.slice(0, 4) + ' 年 ' + (+k.slice(5)) + ' 月'; }
  /* 没挑过种类时默认哪个信封 */
  qEnvDef(S, date){ return this.firstEnv(this.bookAt(S, this.qBmOf(date))); }
  firstEnv(b){ return ((b.plans || []).find(r => r.cat !== 'repay') || {}).id || 'other'; }
  /* 记完停在哪个月：正在看的就是花钱的那个月，或者算在的那个月，就不动 */
  goEntry(en){ const m = this.state.month, d = (en.date || '').slice(0, 7); if (m !== d && m !== this.bmOf(en)) this.goMonth(this.monIdx(d) - this.monIdx(m)); }
  /* 记一笔时选的月份；后来日期改到了很远的地方，就当没选 */
  qBmOf(date){ const b = this.state.qBm, m = (date || '').slice(0, 7), d = b ? this.monIdx(b) - this.monIdx(m) : 0; return b && d >= -1 && d <= 3 ? b : m; }
  /* 从后面某个月的信封或固定支出里点「记一笔」：先选好算在那个月，日期还是今天 */
  qBmPre(){ const d = this.monIdx(this.state.month) - this.monIdx(this.ym(new Date())); return d >= 1 && d <= 3 ? this.state.month : null; }
  /* 某个月的信封和固定支出：去过的用它自己的，没去过的延续前面最近的一个月，和切月份时一样 */
  bookAt(S, mk){ if (!mk || mk === S.month) return S; const H = S.hist || {}; if (H[mk] && H[mk].plans) return H[mk];
    const ks = Object.keys(H).filter(k => k !== S.month && H[k] && H[k].plans).concat(S.month).sort(), k = ks.filter(x => x < mk).pop() || ks[0]; return k === S.month ? S : H[k]; }
  /* ---------- 可报销 ----------
     先付了再报销的支出，记在那一笔里：rb 是可报销；rbAmt 是报销多少，没存就是全额；rbOn 是哪天报销到的，没存就是未报销。还款没有报销这回事。
     报销的部分不算支出：「看到的账本」里（rbBook）amount 只剩自己出的那部分，拿掉的放在 _rb，合计支出的地方都不用管它。
     余额看的是真出去、真回来的钱：付的那天扣全额（paidV），报销到的那天加回来（rbBk）；固定支出、单笔信封付没付清也看全额 */
  rbOf(e){ const o = this.og(e), a = this.n(o.amount); return !o.rb || a <= 0 || this.rpTo(o) != null ? 0 : o.rbAmt == null ? a : Math.min(a, Math.max(0, this.n(o.rbAmt))); }
  /* 哪天报销到的，还没报销是空的。填得比花钱那天还早，就当花钱那天 */
  rbDay(e){ const o = this.og(e), d = o.date || ''; return !o.rbOn ? '' : o.rbOn < d ? d : o.rbOn; }
  rbSet(id, x){ this.setState(s => ({ entries:s.entries.map(e => { if (e.id !== id) return e; const o = Object.assign({}, e, x); ['rb','rbAmt','rbOn'].forEach(k => { if (o[k] === undefined) delete o[k]; }); return o; }) })); }
  /* 那一笔的状态：未报销、已报销，只报一部分的带上金额 */
  rbTx(e){ const o = this.og(e), i = this.state.lang === 'en' ? 1 : 0; return !o.rb || this.rpTo(o) != null ? '' : this.STR[o.rbOn ? 'rbYes' : 'rbNo'][i] + (o.rbAmt == null ? '' : ' ' + this.fC(this.rbOf(o), this.cs(o))); }
  /* 自己出的那部分：列在合计下面的用它，加起来才对得上。显示用 fN，排序和比大小用 aN */
  fN(e){ const o = this.og(e); return this.fC(this.n(o.amount) - this.rbOf(o), this.cs(o)); }
  aN(e){ const a = this.n(this.og(e).amount); return a ? this.av(e) * (a - this.rbOf(e)) / a : 0; }
  /* 全额报销的那一笔不算支出，金额淡一些。看原来那一笔，分币种算两遍时才一样 */
  rbAll(e){ const a = this.n(this.og(e).amount); return a > 0 && this.rbOf(e) >= a; }
  rb0(e){ return this.rbAll(e) ? 'color:var(--tx3)' : ''; }
  /* 选了「部分」、还没填多少时先照全额，记在 rbPart（只在这次打开时有用） */
  rbVals(e){ const o = this.og(e), id = o.id, S = this.state, on = !!o.rb, isPart = on && (o.rbAmt != null || S.rbPart === id), sel = b => b ? 'on' : '', set = x => () => this.rbSet(id, x);
    return { on, isPart, done:!!o.rbOn, sw:'m-sw' + (on ? ' on' : ''), cs:this.cs(o), amt:o.rbAmt == null ? '' : o.rbAmt, ph:String(this.n(o.amount)), amtSt:this.n(o.rbAmt) > this.n(o.amount) ? 'color:var(--red)' : '', day:o.rbOn || '', c1:sel(!isPart), c2:sel(isPart), s1:sel(!o.rbOn), s2:sel(o.rbOn),
      tog:() => { this.setState({ rbPart:null }); this.rbSet(id, on ? { rb:undefined, rbAmt:undefined, rbOn:undefined } : { rb:true }); },
      full:() => { this.setState({ rbPart:null }); this.rbSet(id, { rbAmt:undefined }); },
      part:() => this.setState({ rbPart:id }, () => { const el = document.getElementById('tn-rb-amt'); if (el) el.focus(); }),
      onAmt:ev => { const v = ev.target.value; this.setState({ rbPart:id }); this.rbSet(id, { rbAmt:v === '' ? undefined : v }); },
      no:set({ rbOn:undefined }), yes:() => { if (!o.rbOn) this.rbSet(id, { rbOn:this.isoLocal() }); }, onDay:ev => { const v = ev.target.value; if (v) this.rbSet(id, { rbOn:v }); } }; }
  /* 看到的账本里，这一笔当时付了多少 */
  paidV(e){ return this.n(e.amount) + this.n(e._rb); }
  /* 还没报销的部分先占着额度，标成已报销就放出来。条上已用画到 barW，接着画浅色的一段，holdAt 是它从哪画到哪。没有额度的条，有支出就是满的，两段按比例分 */
  rbHold(e){ return e._rbD ? 0 : this.n(e._rb); }
  barW(used, hold, lim){ return used > 0 ? Math.min(100, used / (lim > 0 ? lim : used + hold) * 100) : 0; }
  holdAt(used, hold, lim){ const a = this.barW(used, hold, lim), w = (lim > 0 ? Math.min(100, (used + hold) / lim * 100) : 100) - a; return hold > .005 && w > 0 ? 'left:' + a.toFixed(2) + '%;width:' + w.toFixed(2) + '%' : ''; }
  /* 还剩多少额度：占着的也扣掉。一次付清的（one）看付出去多少，报销回来了也还是付过了 */
  remOf(lim, one, used, paid, hold){ return lim - (one ? Math.max(used, Math.min(paid, lim)) : lim > 0 ? used + hold : used); }
  rbBook(S){
    const L = S.entries || []; if (!L.some(e => e && this.og(e).rb)) return S;
    const M = this._rbM = this._rbM || new WeakMap(), R = this._R || S; let c = M.get(L);
    if (!c || c.p !== R.plans || c.h !== R.hist || c.m !== R.month) M.set(L, c = { p:R.plans, h:R.hist, m:R.month, v:L.map(e => { const t = this.rbOf(e); if (!t) return e;
      const o = this.og(e), a = this.n(e.amount), x = a === this.n(o.amount) ? t : a * t / this.n(o.amount); return Object.assign({}, e, { _o:o, amount:a - x, _rb:x, _rbD:this.rbDay(o) }); }) });
    return Object.assign({}, S, { entries:c.v });
  }
  /* 在原来的账本上算（一笔借款还剩多少之类，和怎么看无关） */
  onReal(f){ const v = this.state; if (this._R) this.state = this._R; try { return f(); } finally { this.state = v; } }
  curFlip(list, id){ this.setState(s => { let c = 'USD'; const rows = (s[list] || []).map(r => { if (r.id !== id) return r; const o = Object.assign({}, r); if (o.cur === 'CNY') delete o.cur; else { o.cur = 'CNY'; c = 'CNY'; } return o; });
    return Object.assign({ [list]:rows }, this.cvSee(s, c)); }); }
  /* 只看一种币种时记了另一种：换回分币种，免得刚记的那笔看不见 */
  cvSee(s, c){ return s.cvM === 'one' && (s.cvC === 'CNY' ? 'CNY' : 'USD') !== c ? { cvM:'split' } : {}; }
  /* 新的一笔默认什么币种：只看一种时就是它，否则跟同类里最后加的那笔 */
  curNew(s, list){ return s.cvM === 'one' ? (s.cvC === 'CNY' ? 'CNY' : 'USD') : this.curOf((s[list] || []).slice(-1)[0]); }
  withCur(r, c){ if (c === 'CNY') r.cur = 'CNY'; return r; }
  cvHas(S){
    const K = this.CVL.concat('swaps', 'openBal'), c = this._cvH; if (c && K.every(k => c.s[k] === S[k])) return c.v;
    const v = this.CVL.some(l => (S[l] || []).some(r => r && r.cur === 'CNY')) || (S.swaps || []).length > 0 || Object.values((S.openBal || {}).cny || {}).some(x => this.n(x) !== 0);
    this._cvH = { s:Object.assign({}, ...K.map(k => ({ [k]:S[k] }))), v }; return v;
  }
  /* 当前怎么看。选了合并但还没填汇率：先照分币种显示 */
  cvGet(S){
    const r = Math.max(0, this.n(S.fxr)), m0 = S.cvM === 'one' || S.cvM === 'sum' ? S.cvM : 'split', m = m0 === 'sum' && !r ? 'split' : m0, has = this.cvHas(S);
    const X = (m === 'split' ? has && S.cvB : S.cvC) === 'CNY' ? 'CNY' : 'USD';
    return { m, m0, X, r, has, on:has || (m !== 'split' && X === 'CNY') };
  }
  /* 看到的账本。split / one 用 X 这个币种算，sum 一律折成美元算（税和规划都是美元），显示时再乘汇率 */
  cvBook(S, m, X, r){
    const K = this.CVL.concat('swaps', 'openBal', 'projects', 'incomes', 'fixed', 'plans', 'lumps', 'goals', 'hist', 'planFix', 'planFixBy'), tag = m === 'sum' ? 'sum' + r : m + X;
    const M = this._cvM = this._cvM || {}, old = M[tag]; if (old && K.every(k => old.s[k] === S[k])) return Object.assign({}, S, old.b);
    const n = v => this.n(v), sum = m === 'sum', cv = (v, c) => sum ? (c === 'CNY' ? n(v) / r : n(v)) : c === X ? n(v) : 0, foreign = r0 => sum ? r0.cur === 'CNY' : this.curOf(r0) !== X;
    const F = { entries:['amount'], pays:['amount','off'], accts:['amount'], invWd:['amount'], mv:['value'], recons:['real','shown'] }, b = {};
    /* 记录：只看一种时去掉别的币种；分币种时留着但算 0，两份结果的行就对得上。只在各自面板里列的（市值、取出、对账）总是去掉 */
    this.CVL.forEach(l => { const L = Array.isArray(S[l]) ? S[l] : []; if (!L.some(x => x && foreign(x))) return;
      b[l] = !sum && (m === 'one' || l === 'invWd' || l === 'mv' || l === 'recons') ? L.filter(x => x && !foreign(x))
        : L.map(x => { if (!x || !foreign(x)) return x; const o = Object.assign({}, x, { _o:x }); F[l].forEach(k => { if (x[k] !== undefined && x[k] !== '') o[k] = cv(x[k], this.curOf(x)); }); return o; }); });
    b.swaps = (S.swaps || []).filter(w => w && w.date).map(w => Object.assign({}, w, { net:cv(w.into, w.from === 'CNY' ? 'USD' : 'CNY') - cv(w.out, w.from) }));
    const ob = S.openBal || {}, oc = ob.cny || {}, ok = ['liquid','save','invest'];
    if (sum) b.openBal = Object.assign({}, ob, ...ok.map(k => ({ [k]:n(ob[k]) + n(oc[k]) / r }))); else if (X === 'CNY') b.openBal = Object.assign({ asOf:ob.asOf }, oc);
    if (sum) { const v = this.cvMv(S, r); if (v) b.mv = v; }
    /* 规划、税、目标都是美元；项目里关联的到账按那笔到账的币种 */
    const cn = {}; (S.pays || []).forEach(q => { if (q && q.cur === 'CNY') cn[q.id] = 1; }); const z = !sum && X === 'CNY', Z = (o, ks) => { const c = Object.assign({}, o, { _o:o }); ks.forEach(k => { if (c[k] !== undefined && c[k] !== '') c[k] = 0; }); return c; };
    const link = (o, id) => { const c = cn[id] ? 'CNY' : 'USD'; return (sum ? c === 'CNY' : c !== X) ? Object.assign({}, o, { amt:o.amt === '' || o.amt == null ? o.amt : cv(o.amt, c), _o:o }) : o; };
    if (z || Object.keys(cn).length) b.projects = (S.projects || []).map(p => Object.assign(z ? Z(p, ['budget']) : Object.assign({}, p, { _o:p }), z && p.subs ? { subs:p.subs.map(x => Z(x, ['amount'])) } : {}, p.reims ? { reims:p.reims.map(o => link(o, o.payId)) } : {}, p.offs ? { offs:p.offs.map(o => link(o, o.loanId)) } : {}));
    if (z) {
      const pl = x => ({ fixed:(x.fixed || []).map(o => Z(o, ['amount','total'])), plans:(x.plans || []).map(o => Z(o, ['amount'])), lumps:(x.lumps || []).map(o => Z(o, ['amount'])) });
      Object.assign(b, pl(S), { incomes:(S.incomes || []).map(o => Z(o, ['amount','rate'])), spInc:0, goals:(S.goals || []).map(o => Z(o, ['target','saved'])), planFix:S.planFix == null ? S.planFix : 0, planFixBy:Object.assign({}, ...Object.keys(S.planFixBy || {}).map(k => ({ [k]:0 }))),
        hist:Object.assign({}, ...Object.keys(S.hist || {}).map(k => ({ [k]:S.hist[k] ? Object.assign({}, S.hist[k], pl(S.hist[k])) : S.hist[k] }))) });
    }
    if (Object.keys(M).length > 8) Object.keys(M).forEach(k => delete M[k]);   /* 改汇率时每个数都会留一份，别越攒越多 */
    M[tag] = { s:Object.assign({}, ...K.map(k => ({ [k]:S[k] }))), b }; return Object.assign({}, S, b);
  }
  /* 合并时的投资市值：两种币种各有各的市值记录，每个时点把另一边当时的市值（没记过就用投入成本）也加上 */
  cvMv(S, r){
    const n = v => this.n(v), mv = (S.mv || []).filter(x => x && x.date); if (!mv.length) return null;
    const inv = this.invSet(), ob = S.openBal || {}, from = ob.asOf || '', B = { USD:{ o:n(ob.invest) }, CNY:{ o:n((ob.cny || {}).invest) } };
    ['USD','CNY'].forEach(c => { B[c].f = (S.entries || []).filter(e => inv[e.env] && this.curOf(e) === c && (e.date || '') >= from).map(e => [e.date, n(e.amount) - this.rbOf(e)]).concat((S.invWd || []).filter(w => w && w.date && this.curOf(w) === c && w.date >= from).map(w => [w.date, -n(w.amount)])); B[c].m = mv.filter(x => this.curOf(x) === c).sort((p, q) => p.date < q.date ? -1 : 1); });
    if (!B.CNY.o && !B.CNY.f.length && !B.CNY.m.length) return null;
    const cost = (c, d) => B[c].f.reduce((t, x) => x[0] <= d ? t + x[1] : t, B[c].o), at = (c, d) => { const k = B[c].m.filter(x => x.date <= d).pop(); return k ? n(k.value) + cost(c, d) - cost(c, k.date) : cost(c, d); };
    return Array.from(new Set(mv.map(x => x.date))).sort().map(d => ({ id:'cv' + d, date:d, value:at('USD', d) + at('CNY', d) / r }));
  }
  cvRun(R, m, X, r, slot){
    this._R = R; this.state = this.rbBook(this.cvBook(R, m, X, r)); this._cv = { s:this.SY[X], k:m === 'sum' && X === 'CNY' ? r : 1, X, sum:m === 'sum' };
    try { return this.pageVals(slot); } finally { this.state = R; this._cv = this._R = null; }
  }
  /* 图表一次只画一个币种：这些名字照基准那份，不合成。图表区用到的值都要在这里，build.py 会检查 */
  CVX = 'bal brDetail brNote brRows cum dashPaceTitle dowNote dowRows fActual fPaceTarget fPlanTotal heatDetail heatLabels heatNote heatRows impCols impNote kCols kLegend kNote kRows noVsRows pace paceNote sk skEmpty spanChartNote spanCols spanLegend sr stackCols stackLegend stackNote taxBar taxRows tmCards trend axMonGrid axMonBars axMonLeg axMonChart useDetail useFill usePaceMark usePct useStyle useHold useHoldV vsHold vsNote vsRows wf wi wiMax wiNote wiOn wiRows wiVal'.split(' ').reduce((o, k) => { o[k] = 1; return o; }, {});
  MT = /[−+-]?[$¥][\d,]+(?:\.\d+)?k?/g;
  /* 同一处文字在两个币种下的样子合成一处：一边是 0 就用另一边，两边都有就都写 */
  cvMixS(a, b, flip, ca, cb){
    const A = a.match(this.MT), B = b.match(this.MT); if (!B) return a; const z = t => !/[1-9]/.test(t); if (B.every(z)) return a; if (!A) return a; if (A.every(z)) return b;
    const j = (x, y) => flip ? y + ' · ' + x : x + ' · ' + y; if (A.length > 1 && B.length === 1 && B[0] === b && a.indexOf(A[0]) === 0) return (z(A[0]) ? b : j(A[0], b)) + a.slice(A[0].length);
    const g = t => t.replace(this.MT, '\u0000'); if (A.length !== B.length || g(a) !== g(b)) return a;
    if (A.length === 1 && A[0] === a) { const h = React.createElement, [u, c] = flip ? [b, a] : [a, b];
      const [cu, cc] = ca === cb ? [] : flip ? [cb, ca] : [ca, cb]; return h('span', { style:{ display:'inline-block', verticalAlign:'top', textAlign:'inherit', color:cu } }, u, h('span', { style:{ display:'block', fontSize:'max(.56em, 12px)', lineHeight:1.35, opacity:cc ? 1 : .88, color:cc } }, c)); }
    let i = 0; return a.replace(this.MT, t => { const x = B[i++]; return z(x) ? t : z(t) ? x : j(t, x); });
  }
  /* 这个数用的颜色写在哪个样式里：fAxAvg → axAvgStyle，行里的 v / val / amt → 同一行的 style 之类 */
  cvCol(o, k){ const q = k[0] === 'f' && k[1] ? k[1].toLowerCase() + k.slice(2) : k, t = [q + 'Style', k + 'Style', q.replace(/X$/, 'StyleX'), k + 'St', k + 'st'].concat(/^(v|val|amt|sum|n)$/.test(k) ? ['vStyle','style','st'] : []).find(x => typeof o[x] === 'string'), m = t && /(?:^|;)\s*color:([^;]+)/.exec(o[t]); return m ? m[1] : undefined; }
  cvMix(a, b, flip, top){
    if (a === b || b == null) return a;
    const ta = typeof a; if (ta !== typeof b) return a;
    if (ta === 'string') return this.cvMixS(a, b, flip);
    if (ta !== 'object' || a === null) return a;
    if (Array.isArray(a)) {
      if (!Array.isArray(b) || (!a.length && !b.length)) return a;
      const row = x => x && typeof x === 'object' && !x.$$typeof && !Array.isArray(x), key = a.concat(b).every(row) ? ['id','rk','k','key','rid','name','label','n','l','d'].find(k => { const u = L => { const t = {}; return L.every(x => { const v = x[k]; if ((typeof v !== 'string' && typeof v !== 'number') || v === '' || t[v]) return false; return (t[v] = 1); }); }; return u(a) && u(b); }) : null;
      if (key) { const m = new Map(b.map(x => [x[key], x])), out = a.map(x => { const y = m.get(x[key]); if (!y) return x; m.delete(x[key]); return this.cvMix(x, y, flip); }); return out.concat(Array.from(m.values())); }
      return a.length === b.length ? a.map((x, i) => this.cvMix(x, b[i], flip)) : a;
    }
    if (a.$$typeof || b.$$typeof || Object.getPrototypeOf(a) !== Object.prototype) return a;
    const o = Object.assign({}, a);
    for (const k in a) { if (top && (this.CVX[k] || k === 't' || k === '$x')) continue; const x = a[k], y = b[k]; if (x === y || y === undefined) continue;
      if (/^(rem|remLabel|fRem|remStyle|remSt)$/.test(k)) { o[k] = flip ? y : x; continue; }   /* 额度都是美元，剩多少只有美元那份有意义 */
      o[k] = typeof x === 'boolean' && typeof y === 'boolean' ? (/^(no|none|empty)|Empty$|None$/.test(k) ? x && y : /^(has|show)|Has[A-Z]/.test(k) ? x || y : x) : typeof x === 'string' && typeof y === 'string' ? this.cvMixS(x, y, flip, this.cvCol(a, k), this.cvCol(b, k)) : this.cvMix(x, y, flip); }
    return o;
  }
  PLANL = { fixed:1, plans:1, lumps:1 };
  upd(list, id, key, v){ this[list === 'incomes' ? 'setIn' : 'setState'](s => { const o = { [list]: s[list].map(r => r.id === id ? Object.assign({}, r, { [key]: v }) : r) }; if (this.PLANL[list]) o.carryFrom = null; return this.FWD[list] ? Object.assign(o, this.fwd(s, list, o[list])) : o; }); }
  mergeEnv(from, to){
    if (!from || !to || from === to) return;
    this.setState(s => {
      const fold = list => {
        const src = (list || []).find(r => r.id === from); if (!src) return list;
        const dst = list.find(r => r.id === to);
        if (dst) return list.filter(r => r.id !== from).map(r => r.id === to ? Object.assign({}, r, { amount:(Number(r.amount) || 0) + (Number(src.amount) || 0) }) : r);
        const tgt = (s.plans || []).find(r => r.id === to) || {};
        return list.map(r => r.id === from ? Object.assign({}, r, { id:to, name:tgt.name || r.name, cat:tgt.cat || r.cat }, tgt.loan ? { loan:tgt.loan } : {}) : r);
      };
      const hist = {}; Object.keys(s.hist || {}).forEach(m => { const b = s.hist[m] || {}; hist[m] = Object.assign({}, b, { plans:fold(b.plans) }); });
      return { plans:fold(s.plans), hist,
        entries:s.entries.map(e => e.env === from ? Object.assign({}, e, { env:to }) : e),
        csvEnv:s.csvEnv === from ? to : s.csvEnv, qEnv:s.qEnv === from ? to : s.qEnv,
        selCat:s.selCat === from ? to : s.selCat, mergeFrom:null, mergeTo:null, mergeOpen:false, carryFrom:null };
    });
  }
  del(list, id){ this[list === 'incomes' ? 'setIn' : 'setState'](s => { const o = { [list]: s[list].filter(r => r.id !== id) }; if (this.PLANL[list]) o.carryFrom = null;
    if (list === 'plans'){ const r0 = s.plans.find(r => r.id === id);
      if (r0 && r0.cat === 'repay') o.entries = s.entries.map(e => e.env === id ? Object.assign({}, e, { env:r0.loan ? 'repay:' + r0.loan : 'repay' }) : e);   /* 信封删了，记在里面的还是还款 */
      else if (r0 && String(r0.name || '').trim() && s.entries.some(e => e.env === id)) o.planGone = Object.assign({}, s.planGone, { [id]:String(r0.name).trim() }); }
    if (list === 'fixed'){ const r0 = s.fixed.find(r => r.id === id);
      if (r0 && s.entries.some(e => e.env === 'fix:' + id)) o.fixGone = Object.assign({}, s.fixGone, { [id]:r0.name || '' }); }
    return this.FWD[list] ? Object.assign(o, this.fwd(s, list, o[list])) : o; }); }

  setPlan(id, p){ this.setState(s => { const rows = s.plans.map(r => r.id === id ? Object.assign({}, r, p) : r); return Object.assign({ plans:rows, carryFrom:null }, this.fwd(s, 'plans', rows)); }); }
  /* 还款的信封能关联哪些借款：没还清的，加上这个月刚还过的（先记了还款、后来才改类型的） */
  rpLoans(){ return this.onReal(() => { const S = this.state; return (S.pays || []).filter(q => q.type === 'loan' && (this.loanOut(q) > .005 || this.rpOf(q).some(e => this.bmOf(e) === S.month))); }).sort((a, b) => (a.date || '').localeCompare(b.date || '')); }
  /* 信封换类型。换成还款时，能关联的只有一笔、也没有别的信封在还它，就直接关联上 */
  setCat(id, c){ const S = this.state, r = S.plans.find(x => x.id === id) || {}, u = c !== 'repay' || r.loan ? [] : this.rpLoans();
    this.setPlan(id, u.length === 1 && !S.plans.some(x => x.cat === 'repay' && x.loan === u[0].id) ? { cat:c, loan:u[0].id } : { cat:c }); }

  /* ---------- 按月规划：切月自动延续上月，可独立编辑 ---------- */
  setOnce(r, on){
    const nk = String(r.name || '').trim().toLowerCase().replace(/\s+/g, '');
    const same = p => p.id === r.id || (nk && String(p.name || '').trim().toLowerCase().replace(/\s+/g, '') === nk);
    this.setState(s => { const plans = s.plans.map(p => same(p) ? Object.assign({}, p, { once:on }) : p), hist = {};
      if (on) return Object.assign({ carryFrom:null }, this.fwd(s, 'plans', plans));
      Object.keys(s.hist || {}).forEach(m => { const v = s.hist[m] || {};
        hist[m] = Object.assign({}, v, { plans:(v.plans || []).map(p => same(p) ? Object.assign({}, p, { once:false }) : p) }); });
      return { hist, carryFrom:null, plans }; });
  }
  bulkMove(ids, to, newName){
    const set = {}; ids.forEach(i => { set[i] = 1; });
    this.setState(s => { let plans = s.plans, target = to, o = {};
      if (newName){ const ex = s.plans.find(r => String(r.name || '').trim().toLowerCase() === newName.toLowerCase());
        const amt = String(s.bulkAmt == null ? '' : s.bulkAmt).trim();
        if (ex){ target = ex.id; if (amt !== '') { plans = plans.map(r => r.id === ex.id ? Object.assign({}, r, { amount:amt }) : r); o.carryFrom = null; } }
        else { target = this.uid(); plans = plans.concat({ id:target, name:newName, amount:amt, cat:'spend' }); o.carryFrom = null; } }
      return Object.assign(o, plans === s.plans ? {} : this.fwd(s, 'plans', plans), { entries:s.entries.map(e => set[e.id] ? Object.assign({}, e, { env:target }) : e),
        selCat:target, selSub:null, selRange:s.selRange ? Object.assign({}, s.selRange, { k:target }) : null, bulkNew:'', bulkAmt:'' }); });
  }
  scrollToFlow(){
    setTimeout(() => { const el = document.querySelector('[data-flow-panel]'); if (!el) return;
      const sy = window.scrollY || document.documentElement.scrollTop || 0;
      window.scrollTo({ top:Math.max(0, sy + el.getBoundingClientRect().top - 24), behavior:'smooth' });
      const box = el.querySelector('[data-flow-list]'); if (box) box.scrollTop = 0; }, 60);
  }
  snapPlan(s){ return { fixed:s.fixed, plans:s.plans, lumps:s.lumps }; }
  clonePlan(b){ const c = l => (l || []).map(r => Object.assign({}, r)); return { fixed:c(b.fixed), plans:c(b.plans), lumps:c(b.lumps) }; }
  /* 固定支出（fixed）和信封（plans）：在哪个月加，从那个月起每个月都有。改和删也从这个月起往后算；后面某个月单独改过的，留着那个月自己的。
     「确认」只认当月，不往后带。一次输入里跟着变的是同一批月份（_fw），免得打到一半的数字碰巧和哪个月一样 */
  FWD = { fixed:1, plans:1 };
  fwd(s, list, rows){
    const by = l => (l || []).reduce((o, r) => { o[r.id] = r; return o; }, {}), A = by(s[list]), B = by(rows), hist = Object.assign({}, s.hist), fw = this._fw = this._fw || {};
    const v = x => x == null || x === '' ? '' : isNaN(x) ? String(x) : Number(x), eq = (a, b) => v(a) === v(b);
    const keys = (a, b) => Object.keys(Object.assign({}, a, b)).filter(k => k !== 'id' && k !== 'overAck' && k !== 'ackMon');
    const later = Object.keys(hist).filter(m => m > s.month && hist[m] && Array.isArray(hist[m][list])).sort(), row = (m, i) => hist[m][list].find(r => r.id === i);
    const put = (m, f) => { hist[m] = Object.assign({}, hist[m], { [list]:f(hist[m][list]) }); };
    rows.forEach(r => { if (!A[r.id]) later.forEach(m => { if (!row(m, r.id)) put(m, l => l.concat(Object.assign({}, r))); }); });
    Object.keys(A).forEach(i => {
      if (!B[i]) return later.forEach(m => { const q = row(m, i); if (q && keys(q, A[i]).every(k => eq(q[k], A[i][k]))) put(m, l => l.filter(r => r.id !== i)); });
      if (B[i] !== A[i]) keys(A[i], B[i]).filter(k => !eq(A[i][k], B[i][k])).forEach(k => {
        const t = s.month + '|' + i + '|' + k;
        if (!fw[t]) { const own = later.find(m => row(m, i) && !eq(row(m, i)[k], A[i][k])); fw[t] = later.filter(m => row(m, i) && !(own && m >= own)); }
        fw[t].forEach(m => { if (row(m, i)) put(m, l => l.map(r => r.id === i ? Object.assign({}, r, { [k]:B[i][k] }) : r)); });
      });
    });
    return { [list]:rows, hist };
  }
  goMonth(k){
    this._fw = null;
    this.setState(s => {
      const cur = s.month, next = this.shiftMonth(cur, k);
      const hist = Object.assign({}, s.hist || {}, { [cur]:this.snapPlan(s) });
      const own = hist[next];
      let src = null, b;
      if (own) { b = this.clonePlan(own); } else {
        const before = Object.keys(hist).filter(m => m < next).sort();
        const after = Object.keys(hist).filter(m => m > next).sort();
        src = before.length ? before[before.length - 1] : (after.length ? after[0] : cur);
        b = this.clonePlan(hist[src] || this.snapPlan(s)); if (!before.length) b.plans.forEach(r => { delete r.loanAmt; });   /* 往前照抄的，「扣多少」不带，免得以前的待还跟着变 */
      }
      return { month:next, hist, fixed:b.fixed, plans:b.plans, lumps:b.lumps,
               carryFrom:src, selDay:null, selCat:null, selRange:null, qBm:null, rbF:null };
    });
  }
  resetPlan(){
    this.setState(s => {
      const hist = s.hist || {};
      const before = Object.keys(hist).filter(m => m < s.month).sort();
      if (!before.length) return {};
      const src = before[before.length - 1], b = this.clonePlan(hist[src]);
      return { fixed:b.fixed, plans:b.plans, lumps:b.lumps, carryFrom:src };
    });
  }
  setP(key, v){ this.setIn(s => ({ pretax: Object.assign({}, s.pretax, { [key]: v }) })); }
  incAmt(i){
    const n = v => Number(v) || 0, k = i._k == null ? 1 : i._k;   /* _k：往后推几年时涨了多少倍，见 usYears */
    if (i.payRef){
      const q = (this.state.pays || []).find(p => p.id === i.payRef);
      return q ? n(q.amount) * k : 0;
    }
    return (i.payout === 'hourly' ? n(i.rate) * n(i.hpw) * n(i.wpy) : n(i.amount)) * k;
  }
  monIdx(k){ const p = String(k || '').split('-'); return (+p[0] || 0) * 12 + ((+p[1] || 1) - 1); }
  addMon(k, d){ const i = this.monIdx(k) + d; return Math.floor(i / 12) + '-' + String(i % 12 + 1).padStart(2, '0'); }
  /* 分期：term=总期数（空=长期），start=首期月份 */
  fixTerm(r, month){
    const term = Math.round(Number(r.term) || 0);
    if (!(term > 0)) return { term:0, active:true, idx:0, left:0 };
    const start = r.start || this.state.month;
    const idx = this.monIdx(month) - this.monIdx(start) + 1;
    return { term, start, idx, active:idx >= 1 && idx <= term, done:idx > term, pending:idx < 1,
             left:Math.max(0, term - Math.max(0, idx)) };
  }
  /* basis:'total' → 用户填总额，按期数摊到每月；否则 amount 就是月付 */
  fixMonthly(r){
    if (r.basis === 'total'){ const t = Math.round(Number(r.term) || 0), tot = Number(r.total) || 0;
      return t > 0 ? tot / t : tot; }
    return Number(r.amount) || 0;
  }
  fixAmt(r, month){ return !this.fixBefore(r, month) && this.fixTerm(r, month).active ? this.fixMonthly(r) : 0; }
  /* 固定支出从添加的月份（from）起才算；分期首期之前也不算 */
  fixBefore(r, month){ const f = r.from || (Math.round(Number(r.term) || 0) > 0 ? r.start : ''); return !!f && month < f; }
  /* 单笔入账的到账月份：绑定实收用实收日期，否则用 when */
  lumpMonth(i){
    if (i.payRef){ const q = (this.state.pays || []).find(p => p.id === i.payRef);
      if (q && q.date) return q.date.slice(0, 7); }
    return i.when || this.state.month;
  }
  lumpHits(i, from, span){
    const d = this.monIdx(this.lumpMonth(i)) - this.monIdx(from);
    if (i.rep === 'yr'){ let c = 0; for (let m = ((d % 12) + 12) % 12; m < span; m += 12) c++; return c; }
    return d >= 0 && d < span ? 1 : 0;
  }
  fixSum(S, month){ return S.fixed.reduce((a, r) => a + this.fixAmt(r, month || S.month), 0); }
  rowH(list, r){
    return { onName:e => this.upd(list, r.id, 'name', e.target.value),
             onAmt:e => this.upd(list, r.id, 'amount', e.target.value),
             onCat:e => this.upd(list, r.id, 'cat', e.target.value),
             onDel:() => this.del(list, r.id) };
  }
  bracket(taxable, table){ let t = 0, r = taxable; for (const [w, rate] of table){ const c = Math.min(r, w); t += c * rate; r -= c; if (r <= 0) break; } return t; }
  /* 一份报税表的州税：f 报税方式的下标，x 扣完税前项目的收入，fed 联邦税，C 那一年的联邦税表 */
  stTax(s, f, x, fed, C){
    if (s.type === 'none') return 0;
    const n = f === 1 ? 2 : 1, fade = o => o ? Math.min(1, Math.max(0, 1 - (x - o[f][0]) / o[f][1])) : 1;
    const tx = Math.max(0, x - (Array.isArray(s.sd) ? s.sd[f] : (s.sd || 0) * n) * fade(s.out) - (s.ex || 0) * n - (s.fd ? Math.min(s.fd[f] * fade(s.fdOut), fed) : 0));
    const T = s.br && (f === 1 ? s.j || (s.one ? s.br : s.br.map(r => [r[0] * 2, r[1]])) : f === 2 && s.m || s.br);
    let t = (T ? this.bracket(tx, T) : tx * (s.rate || 0)) + tx * (s.local || 0);
    if (s.city) t += this.bracket(tx, s.city[f === 1 ? 1 : 0]);
    if (s.rec) { let lo = 0, p = 0; T.forEach(([w, r]) => { if (tx > lo) t += (r - p) * lo * Math.min(1, Math.max(0, (x - Math.max(lo, 107650)) / 50000)); p = r; lo += w; }); }
    if (s.cr && !(s.crMax && x > s.crMax * n)) t -= s.cr * n;
    if (s.ut) t -= Math.max(0, .06 * C.FED_SD[f] - .013 * Math.max(0, x - 18696 * n));
    return Math.max(0, t);
  }
  daysIn(m){ const [y, mo] = m.split('-').map(Number); return new Date(y, mo, 0).getDate(); }

  /* ---------- 测算存档 ----------
     规划用的那一份就是账本里的 incomes、pretax 这些，只按美国算，名字在 scCur（没起名就叫「默认」）。其余的存档在 scens，每份自带一整套测算输入（d，键见 SCK）。
     只有在到手测算页上选中了某份存档，才用它算（scEye），改动也只写进它（setIn）；别的页面永远用规划用的那一份。
     换一份用于规划（scUse）是把两份对调：那份存档的输入换进账本，原来那份收进 scens */
  SCK = ['incomes','pretax','stateId','statusId','treatyId','treatyAmt','customRate','customSd','fileAs','spInc','hid','rough','calcAt','cn','raise'];
  SCM = this.SCK.reduce((o, k) => { o[k] = 1; return o; }, {});
  scOn(S){ if (!S.scView || S.incView !== 'calc' || (S.mob ? S.mTab : S.tab || this.props.startTab || 'dash') !== 'income') return null;
    return (S.scens || []).find(x => x && x.id === S.scView) || null; }
  scPick(d){ const o = {}; d = d || {}; this.SCK.forEach(k => { o[k] = d[k]; });
    if (!Array.isArray(o.incomes)) o.incomes = this._sc0 || (this._sc0 = []);
    if (!o.pretax) o.pretax = this._sc1 || (this._sc1 = this.defaults().pretax); return o; }
  scEye(S){ const v = this.scOn(S); return v ? Object.assign({}, S, this.scPick(v.d)) : S; }
  /* 测算页的输入都从这里改：正在看某份存档就写进那份存档，否则和 setState 一样 */
  setIn(u, cb){ this.setState(s => { const v = this.scOn(s), p = typeof u === 'function' ? u(v ? this.scEye(s) : s) : u; if (!v || !p) return p;
    const d = {}, o = {}; let hit = false; for (const k in p) { if (this.SCM[k]) { d[k] = p[k]; hit = true; } else o[k] = p[k]; }
    if (hit) o.scens = s.scens.map(x => x.id === v.id ? Object.assign({}, x, { d:Object.assign({}, x.d, d) }) : x); return o; }, cb); }
  /* 没用过的名字：base 被占了就在后面加数字 */
  scFree(s, base, from){ const used = {}; (s.scens || []).forEach(x => { used[x.name] = 1; }); used[s.scCur || ''] = 1; let nm = base, i = from || 2; if (from || used[nm]) while (used[nm = base + ' ' + i]) i++; return nm; }
  /* 把正在看的这一份另存成新的存档，并切过去；more 是要改掉的输入（也可以是拿到正在看的那份、返回要改的） */
  scNew(more, name){ this.setState(s => { const e = this.scEye(s), d = {}, L = s.scens || []; this.SCK.forEach(k => { if (e[k] !== undefined) d[k] = this.cClone(e[k]); });
    const nm = name ? this.scFree(s, name) : this.scFree(s, s.lang === 'en' ? 'Scenario' : '存档', L.length + 1), id = this.uid();
    return { scens:L.concat({ id, name:nm, d:Object.assign(d, typeof more === 'function' ? more(e) : more) }), scView:id, scArm:null }; }); }
  scDel(id){ this.setState(s => ({ scens:(s.scens || []).filter(x => x.id !== id), scView:s.scView === id ? null : s.scView, scArm:null })); }
  /* 改名；id 是 cur 就是规划用的那一份 */
  scName(id, v){ this.setState(s => id === 'cur' ? { scCur:v } : { scens:(s.scens || []).map(x => x.id === id ? Object.assign({}, x, { name:v }) : x) }); }
  /* 把一份存档用于规划：它的输入换进账本，规划、仪表盘从此按它算；原来那份收进存档，留在它原来的位置，什么都不丢。
     设置同步时删不掉，所以这份存档里没有、账本里却有的那几项，写成没选过时的样子，不留成 undefined。中国的测算不能用于规划。
     没起名的那份收进存档时叫「默认」，再换回来还是没起名的样子，中英文各显示各的 */
  scUse(id){ this.setState(s => { const L = s.scens || [], i = L.findIndex(x => x && x.id === id), x = L[i], d = (x || {}).d || {}; if (!x || d.calcAt === 'cn') return null;
    const D0 = this.defaults(), none = { incomes:[], pretax:D0.pretax, stateId:D0.stateId, statusId:D0.statusId, treatyId:D0.treatyId, treatyAmt:D0.treatyAmt, customRate:D0.customRate, customSd:D0.customSd, fileAs:'single', spInc:'', hid:{}, rough:{}, cn:this.cnDef(), raise:'' };
    const old = {}, o = {}, pays = {}; (s.pays || []).forEach(p => { pays[p.id] = 1; });
    this.SCK.forEach(k => { if (k === 'calcAt') return; if (s[k] !== undefined) old[k] = this.cClone(s[k]); if (d[k] !== undefined) o[k] = this.cClone(d[k]); else if (s[k] !== undefined) o[k] = this.cClone(none[k]); });
    if (o.incomes) o.incomes = o.incomes.filter(r => r && (!r.payRef || pays[r.payRef]));   /* 和读取时一样：对应的那笔到账已经删了的不要 */
    const was = { id:this.uid(), name:s.scCur || this.scFree(s, s.lang === 'en' ? 'Default' : '默认'), d:old };
    return Object.assign(o, { scens:L.map((y, j) => j === i ? was : y), scCur:x.name === '默认' || x.name === 'Default' ? '' : x.name || '', scView:null, scArm:null }); }); }

  /* ---------- 中国：工资薪金的五险一金和个税 ----------
     CNT 是综合所得的年度税率表 [应纳税所得额到多少为止, 税率, 速算扣除数]。年终奖单独计税时拿奖金 ÷ 12 找档，速算扣除数也 ÷ 12（这个办法执行到 2027 年底）。
     CNC 是各城市 2026 年度的缴费基数 [下限, 上限]：p 养老，m 医疗，u 失业，h 公积金；ur 失业个人比例（%），mx 医疗每月另加的定额，hr 公积金比例 [最低, 最高, 默认]，rent 租房每月扣多少。
     个人比例各地一样：养老 8%、医疗 2%。多数城市每年 7 月换新基数，换年份只改这张表，再把 test/calc.js 里手算的期望值跟着改 */
  CNT = [[36000, .03, 0], [144000, .1, 2520], [300000, .2, 16920], [420000, .25, 31920], [660000, .3, 52920], [960000, .35, 85920], [Infinity, .45, 181920]];
  CNC = [
    { id:'bj', zh:'北京', en:'Beijing', p:[7270, 36348], m:[7270, 36348], u:[7270, 36348], ur:.5, mx:3, h:[2540, 36348], hr:[5, 12, 12], rent:1500 },
    { id:'sh', zh:'上海', en:'Shanghai', p:[7546, 37731], m:[7546, 37731], u:[7546, 37731], ur:.5, mx:0, h:[2740, 37731], hr:[5, 7, 7], rent:1500 },
    { id:'sz', zh:'深圳', en:'Shenzhen', p:[5521, 27603], m:[6727, 33633], u:[2700, 48471], ur:.2, mx:0, h:[2520, 48471], hr:[5, 12, 12], rent:1500 },
    { id:'gz', zh:'广州', en:'Guangzhou', p:[5521, 27603], m:[6234, 31170], u:[2680, 42933], ur:.2, mx:0, h:[2680, 41697], hr:[5, 12, 12], rent:1500 },
    { id:'hz', zh:'杭州', en:'Hangzhou', p:[5122, 25611], m:[5122, 25611], u:[5122, 25611], ur:.5, mx:0, h:[2660, 42151], hr:[5, 12, 12], rent:1500 },
    { id:'nj', zh:'南京', en:'Nanjing', p:[5025, 25127], m:[5025, 25127], u:[5025, 25127], ur:.5, mx:10, h:[2660, 42400], hr:[5, 12, 12], rent:1500 },
    { id:'su', zh:'苏州', en:'Suzhou', p:[5025, 25127], m:[5025, 25127], u:[5025, 25127], ur:.5, mx:5, h:[5025, 40600], hr:[5, 12, 12], rent:1100 },
    { id:'cd', zh:'成都', en:'Chengdu', p:[4699, 23493], m:[4699, 23493], u:[4699, 23493], ur:.4, mx:0, h:[2330, 32969], hr:[5, 12, 12], rent:1500 },
    { id:'wh', zh:'武汉', en:'Wuhan', p:[4552, 22761], m:[4552, 22761], u:[4552, 22761], ur:.3, mx:7, h:[2400, 36072.25], hr:[5, 12, 12], rent:1500 },
    { id:'xa', zh:'西安', en:'Xi’an', p:[4737, 23685], m:[5132, 25660], u:[4737, 23685], ur:.3, mx:1.6, h:[2376, 32726], hr:[5, 12, 12], rent:1500 },
    /* 表里没有的城市：基数照填的算，不套上下限；失业按 0.5% */
    { id:'other', zh:'其他城市', en:'Other city', ur:.5, mx:0, hr:[5, 12, 12], rent:1100 } ];
  /* 补贴的常见项目：t 怎么计税（w 并入工资；o 按偶然所得，全额 20%；n 不计税），p 多久一次（m 每月，y 每年，o 一次性），a 先填上的金额，nc 不是现金。
     行里只记 k，没改过名字就按语言显示这里的名字 */
  CNS = [
    { k:'meal', t:'w', p:'m', zh:'餐补', en:'Meal allowance' }, { k:'commute', t:'w', p:'m', zh:'交通补贴', en:'Commuting allowance' }, { k:'phone', t:'w', p:'m', zh:'通讯补贴', en:'Phone allowance' },
    { k:'rent', t:'w', p:'m', zh:'住房补贴', en:'Housing allowance' }, { k:'heat', t:'w', p:'y', zh:'高温津贴', en:'High-temperature allowance' }, { k:'fest', t:'w', p:'y', zh:'过节费', en:'Holiday allowance' },
    { k:'settle', t:'w', p:'o', zh:'安家费', en:'Settling-in allowance' }, { k:'move', t:'w', p:'o', zh:'搬家费', en:'Moving allowance' }, { k:'single', t:'w', p:'o', zh:'一次性补贴', en:'One-time allowance' }, { k:'more', t:'w', p:'m', zh:'其他补贴', en:'Other allowance' },
    { k:'talent', t:'o', p:'y', zh:'人才补贴', en:'Talent subsidy' }, { k:'talent1', t:'o', p:'o', zh:'一次性人才补贴', en:'One-time talent subsidy' },
    { k:'trip', t:'n', p:'m', zh:'差旅费津贴', en:'Travel allowance' }, { k:'lunch', t:'n', p:'m', zh:'误餐补助', en:'Missed-meal allowance' }, { k:'baby', t:'n', p:'y', a:'3600', zh:'育儿补贴', en:'Childcare subsidy' },
    { k:'car', t:'w', p:'o', nc:true, zh:'购车补贴', en:'Car-purchase subsidy' }, { k:'perk', t:'w', p:'y', nc:true, zh:'其他非现金福利', en:'Other non-cash benefit' } ];
  cnDef(){ return { city:'bj', wage:'', bonus:'', bonusTax:'auto', rsu:'', rsuCur:'', rsuUsd:'', rsuFx:'', extra:'', subs:[], exN:'', rsuN:'', avg:'', raise:'', siBase:'', hfBase:'', hfRate:'', house:'none', kids:'', elder:'', other:'' }; }
  /* 一行补贴多久一次：m 每月，y 每年，o 一次性，s 每年 cnt 笔、发 yrs 年。后两种存成 per:'y' 加 once 或 cnt、yrs，还没更新的设备会当成每年一笔的，记号不会丢 */
  subPer(r){ return r.per !== 'y' ? 'm' : r.once ? 'o' : r.yrs != null ? 's' : 'y'; }
  cnK(v, max){ return Math.min(max, Math.max(1, Math.round(this.n(v)))); }   /* 几笔、几年，没填当 1 */
  cnN(v){ return Math.min(60, Math.max(0, Math.round(this.n(v)))); }   /* 股权（rsuN）和其他现金收入（exN）怎么发：0 每年都有，填的是一年的数；1 一次性；更大的是填了总额、平分到几年 */
  cnTax(x){ if (!(x > 0)) return 0; const r = this.CNT.find(b => x <= b[0]); return x * r[1] - r[2]; }
  cnBonus(b){ if (!(b > 0)) return 0; const r = this.CNT.find(q => b <= q[0]); return b * r[1] - r[2] / 12; }
  /* 一份中国测算：金额都是人民币。w 月薪，si 每月社保个人部分，hf 每月公积金个人部分（单位同额），spec 每月专项附加扣除。
     补贴（subs）按「怎么计税 + 多久一次」归成九堆 a：前一个字母 w 并入工资、o 按 20%、n 不计税，后一个字母同 subPer，发几年的归在每年里。每月固定发、并入工资的（wm）也算进缴费基数。
     标了 nc 的不是现金（购车补贴、折扣）：照样计税，但价值不算进到手，另外归在 v 里，返回的 nc 是一年一共多少，只加进资产净值。
     一次性的收入有三种：extra 其他现金收入（签字费、季度奖），并入工资；bonus 年终奖，单独计税或并入；
     rsu 股权激励（RSU 归属、期权行权），上市公司的全额单独适用年度税率表，一年里的几次合起来算（这个办法也执行到 2027 年底）。填美元时（rsuCur 是 usd）按 rsuUsd × rsuFx 折成人民币。
     yr 是第几年：一次性的只有第 1 年有，发几年的（补贴的 yrs，股权和其他现金收入的 rsuN、exN）发完就没有了；月薪、年终奖、每年都有的其他现金收入按预期年度涨幅（raise）涨，其余每年一样。
     并入工资的几样一层层往上叠：工资、按月的补贴、按年的补贴、一次性补贴、其他现金收入、年终奖，每一样的税是它叠上去以后多出来的那部分 */
  cnCalc(cn, yr){
    cn = cn || {}; yr = yr || 1; const n = v => Math.max(0, this.n(v)), C = this.CNC.find(c => c.id === cn.city) || this.CNC[0], blank = v => v === '' || v == null;
    const cl = (v, r) => r ? Math.min(Math.max(v, r[0]), r[1]) : v, c2 = v => Math.round(v * 100 + 1e-7) / 100, tax = v => c2(this.cnTax(v));   /* 每一项都先四舍五入到分，和工资条一样 */
    const exN = this.cnN(cn.exN), rsuN = this.cnN(cn.rsuN), cut = (v, N) => !N ? v : yr > N ? 0 : c2(v / N);
    const k = this.raiseK(cn.raise, yr), up = v => k === 1 ? v : c2(v * k);   /* 预期年度涨幅 */
    const w = up(n(cn.wage)), bonus = up(n(cn.bonus)), exAll = n(cn.extra), extra = exN ? cut(exAll, exN) : up(exAll), usd = cn.rsuCur === 'usd', fx = n(cn.rsuFx), rsuAll = usd ? c2(n(cn.rsuUsd) * fx) : n(cn.rsu), rsu = cut(rsuAll, rsuN), on = w > 0;
    const a = { wm:0, wy:0, wo:0, om:0, oy:0, oo:0, nm:0, ny:0, no:0 }, v = { m:0, y:0, o:0 }; (Array.isArray(cn.subs) ? cn.subs : []).filter(Boolean).forEach(r => { const p = this.subPer(r); if (yr > (p === 'o' ? 1 : p === 's' ? this.cnK(r.yrs, 60) : yr)) return;
      const q = p === 's' ? 'y' : p, amt = n(r.amt) * (p === 's' ? this.cnK(r.cnt, 99) : 1); a[(r.tax === 'o' || r.tax === 'n' ? r.tax : 'w') + q] += amt; if (r.nc) v[q] += amt; });
    const subM = a.wm + a.om + a.nm, subY = a.wy + a.oy + a.ny, subO = a.wo + a.oo + a.no, sub = 12 * subM + subY + subO, nc = 12 * v.m + v.y + v.o;
    const sb = blank(cn.siBase) ? w + a.wm : n(cn.siBase), hb = blank(cn.hfBase) ? w + a.wm : n(cn.hfBase), bp = cl(sb, C.p), bm = cl(sb, C.m), bu = cl(sb, C.u), bh = cl(hb, C.h);
    const hr = blank(cn.hfRate) ? C.hr[2] : Math.min(n(cn.hfRate), 12);
    const pen = on ? c2(bp * .08) : 0, med = on ? c2(bm * .02 + C.mx) : 0, une = on ? c2(bu * C.ur / 100) : 0, si = c2(pen + med + une), hf = on ? c2(bh * hr / 100) : 0;
    const house = cn.house === 'rent' ? C.rent : cn.house === 'loan' ? 1000 : 0, spec = house + n(cn.kids) * 2000 + Math.min(n(cn.elder), 3000) + n(cn.other);
    const tx0 = w - 5000 - si - hf - spec, tx = tx0 + a.wm;   /* 每个月的应纳税所得额，不含和含按月的补贴；可以是负的，后面叠上去的先补上这个缺口 */
    const y1 = 12 * tx, y2 = y1 + a.wy, y3 = y2 + a.wo, y4 = y3 + extra, tw = tax(12 * tx0), t1 = tax(y1), t2 = tax(y2), t3 = tax(y3), t4 = tax(y4), om = c2(a.om * .2);
    const tSy = c2(t2 - t1 + c2(a.oy * .2)), tSo = c2(t3 - t2 + c2(a.oo * .2)), tS = c2(t1 - tw + 12 * om + tSy + tSo), tEx = c2(t4 - t3), tIn = c2(tax(y4 + bonus) - t4), tSep = c2(this.cnBonus(bonus)), tR = tax(rsu);
    const mode = !bonus ? 'in' : cn.bonusTax === 'sep' || cn.bonusTax === 'in' ? cn.bonusTax : tSep <= tIn ? 'sep' : 'in', tb = mode === 'sep' ? tSep : tIn;
    /* 累计预扣：每个月按「年初到这个月的合计」算税，再减掉前面已经扣的，所以越到年底扣得越多 */
    const months = []; let prev = 0; for (let k = 1; k <= 12; k++) { const t = tax(k * tx), m = c2(t - prev + om); months.push({ k, tax:m, net:c2(w + subM - v.m - si - hf - m) }); prev = t; }
    const gross = 12 * w + sub + extra + bonus + rsu, netW = 12 * (w + subM - v.m - si - hf - om) - t1, netSy = subY - v.y - tSy, netSo = subO - v.o - tSo, netE = extra - tEx, netB = bonus - tb, netR = rsu - tR, netY = netW + netSy + netSo + netE + netB + netR;
    return { C, w, bonus, rsu, rsuAll, rsuN, usd, fx, rsuUsd:n(cn.rsuUsd), extra, exAll, exN, sub, subY, subO, nc, gross, bp, bm, bu, bh, hr, pen, med, une, si, hf, house, spec, tw, tS, tSy, tSo, tEx, tb, tR, tIn, tSep, mode, months, netW, netM:netW / 12, netY, netSy, netSo, netE, netB, netR, once:netSy + netSo + netE + netB + netR,
      acct:24 * hf, pkg:gross + 12 * hf, eff:gross > 0 ? (tw + tS + tEx + tb + tR + 12 * si) / gross : 0 };
  }

  /* 第 1 年到第 N 年，每年各算一遍。不涨的话，限年数的都发完以后每年一样，不用再算 */
  cnYears(cn, N){ cn = cn || {}; const out = [], last = this.n(cn.raise) ? N : Math.max(this.cnN(cn.exN), this.cnN(cn.rsuN), ...(Array.isArray(cn.subs) ? cn.subs : []).filter(Boolean).map(r => { const p = this.subPer(r); return p === 'o' ? 1 : p === 's' ? this.cnK(r.yrs, 60) : 0; }));
    for (let y = 1; y <= N; y++) out.push(y > last + 1 ? out[last] : this.cnCalc(cn, y)); return out; }
  /* 页面上看的那份：没填均摊就是第一年；填了 N 年（avg），金额都是这 N 年平均每年的数。y1 是第一年的，输入框旁边的算式用它 */
  cnAvg(cn){ const N = this.cnN((cn || {}).avg), y1 = this.cnCalc(cn); if (N < 2) return Object.assign({}, y1, { N:1, y1 });
    const ys = this.cnYears(cn, N), o = Object.assign({}, y1, { N, y1 });
    ['bonus', 'rsu', 'extra', 'sub', 'subY', 'subO', 'nc', 'gross', 'pkg', 'tw', 'tS', 'tSy', 'tSo', 'tEx', 'tb', 'tR', 'netY', 'netSy', 'netSo', 'netE', 'netB', 'netR', 'once', 'pen', 'med', 'une', 'si', 'hf', 'acct', 'netW', 'netM'].forEach(k => { o[k] = ys.reduce((a, y) => a + y[k], 0) / N; });
    o.months = y1.months.map((m, i) => ({ k:m.k, tax:ys.reduce((a, y) => a + y.months[i].tax, 0) / N, net:ys.reduce((a, y) => a + y.months[i].net, 0) / N }));
    o.eff = o.gross > 0 ? (o.tw + o.tS + o.tEx + o.tb + o.tR + 12 * o.si) / o.gross : 0; return o; }

  /* ---------- money model ---------- */
  /* mk 是按哪个月的税表算，不写就是正在看的月份 */
  model(mk0){
    const S = this.state, n = v => this.n(v), ty = this.taxYr(mk0 || S.month), C = this.TAX[ty];
    const st = this.STATES.find(x => x.id === S.stateId) || this.STATES[0];
    const stat = this.STATUSES.find(x => x.id === S.statusId) || this.STATUSES[0];
    const tr = this.TREATIES.find(x => x.id === S.treatyId) || this.TREATIES[0];
    const c0 = this._cv, p = c0 && c0.X === 'CNY' && !c0.sum ? Object.assign({}, S.pretax, { hsa:0, hsaEr:0, fsa:0, fsaDep:0, prem:0 }, (S.pretax || {}).mode === 'amt' ? { t401:0, roth:0 } : {}) : S.pretax;
    const isNetLump = i => i.payout === 'lump' && i.basis === 'net';
    const netLumpTotal = S.incomes.filter(isNetLump).reduce((a, i) => a + this.incAmt(i), 0);
    const gross = S.incomes.filter(i => !isNetLump(i)).reduce((a, i) => a + this.incAmt(i), 0);
    const salary = S.incomes.filter(i => i.payout !== 'lump').reduce((a, i) => a + this.incAmt(i), 0);
    const base = salary || gross;

    const rate401 = p.mode === 'pct' ? n(p.t401) / 100 : 0;
    let t401 = p.mode === 'pct' ? base * rate401 : n(p.t401);
    let roth = p.mode === 'pct' ? base * (n(p.roth) / 100) : n(p.roth);
    const over401 = t401 + roth - C.L401;
    if (over401 > 0){ const k = C.L401 / (t401 + roth); t401 *= k; roth *= k; }
    const H = S.hid || {};
    if (H.ret){ t401 = 0; roth = 0; }
    const hsaCap = p.hsaFam ? C.LHSA_FAM : C.LHSA;
    const hsaEr = H.health ? 0 : Math.max(0, Math.min(n(p.hsaEr), hsaCap));
    const hsa = H.health ? 0 : Math.max(0, Math.min(n(p.hsa), hsaCap - hsaEr));
    const fsaMed = H.health ? 0 : Math.min(n(p.fsa), C.LFSA);
    const fsaDep = H.health ? 0 : Math.min(n(p.fsaDep), C.LFSA_DC[Math.max(0, this.FS.indexOf(S.fileAs))]);
    const prem = H.health ? 0 : Math.max(0, n(p.prem));
    const fsa = fsaMed + fsaDep + prem;
    const espp = H.espp ? 0 : base * (n(p.espp) / 100);
    const disc = Math.min(Math.max(n(p.esppDisc), 0), 50) / 100;
    const esppGain = disc > 0 && disc < 1 ? espp * disc / (1 - disc) : 0;
    const deferPct = base > 0 ? (t401 + roth) / base * 100 : 0;
    const match = base * Math.min(deferPct, n(p.matchCap)) / 100 * (n(p.matchRate) / 100);
    const matchVested = match * Math.min(Math.max(n(p.vest), 0), 100) / 100;

    let exempt = tr.amt || 0;
    if (tr.id === 'custom') exempt = n(S.treatyAmt);
    /* 报税方式。非居民只有和公民或税务居民合报时才有完整的标准扣除（两人都按税务居民报） */
    const fs = Math.max(0, this.FS.indexOf(S.fileAs)), sp = fs === 1 ? Math.max(0, n(S.spInc)) : 0;
    const sdOf = f => f === 1 || !stat.nra || tr.indiaSd ? C.FED_SD[f] : 0;
    const law = st.type === 'custom' ? { rate:n(S.customRate) / 100, sd:[0, 1, 2].map(() => n(S.customSd)) } : st;
    /* 自己的收入扣掉税前项目：x 联邦，sx 州，w 交 FICA 的工资 */
    const mine = (g, o) => {
      const D401 = o && o.t401 != null ? o.t401 : t401, pre = (st.no401 ? 0 : D401) + (st.noHsa ? 0 : hsa) + fsa;
      const erSt = st.noHsa ? (o && o.erAdd != null ? o.erAdd : hsaEr) : 0;
      return { x:Math.max(0, g - D401 - hsa - fsa - exempt), sx:Math.max(0, g + erSt - pre - exempt), w:stat.fica ? Math.max(0, g - hsa - fsa) : 0 };
    };
    /* 一份报税表：f 报税方式，sd 联邦标准扣除，a 自己，y 配偶的税前年薪。addm 是高收入附加的 0.9% Medicare */
    const form = (f, sd, a, y) => {
      const fed = this.bracket(Math.max(0, a.x + y - sd), C.FED[f]); let state = this.stTax(law, f, a.sx + y, fed, C);
      if (f === 1 && law.each) { const k = a.x + y > 0 ? a.x / (a.x + y) : 0; state = Math.min(state, this.stTax(law, 2, a.sx, fed * k, C) + (y > 0 ? this.stTax(law, 2, y, fed * (1 - k), C) : 0)); }
      if (f === 1 && law.pair) state = Math.max(0, state - law.pair[0] * Math.min(law.pair[1], a.sx, y));
      return { fed, state, addm:.009 * Math.max(0, a.w + y - C.ADDM[f]) };
    };
    /* 合报的税按两人各自单身时该缴的比例分，配偶那份按现在的年薪算好就不变，奖金和涨薪多出来的税都算自己的 */
    const alone = sp > 0 ? form(0, C.FED_SD[0], { x:0, sx:0, w:0 }, sp) : null, theirs = { fed:0, state:0, addm:0 };
    if (alone) { const a = mine(salary), J = form(1, sdOf(1), a, sp), A = form(0, sdOf(0), a, 0);
      Object.keys(theirs).forEach(k => { const t = A[k] + alone[k]; theirs[k] = J[k] * (t > 0 ? alone[k] / t : sp / ((k === 'addm' ? a.w : a.x) + sp)); }); }
    const fica0 = w => stat.fica ? .062 * Math.min(w, C.SS) + .0145 * w : 0;
    const taxOn = (g, o) => {
      const a = mine(g, o), r = form(fs, sdOf(fs), a, sp), k = q => Math.max(0, r[q] - theirs[q]);
      const fd = k('fed'), sT = k('state'), fc = fica0(a.w) + (stat.fica ? k('addm') : 0);
      return { fed:fd, state:sT, fica:fc, total:fd + sT + fc };
    };
    const full = taxOn(gross), fed = full.fed, state = full.state, fica = full.fica;
    const baseT = taxOn(salary);
    const lumpTax = {};
    let stack = salary, prev = baseT;
    S.incomes.filter(i => i.payout === 'lump').forEach(i => {
      const amt = this.incAmt(i);
      if (isNetLump(i)){
        lumpTax[i.id] = { amt, tax:0, net:amt, rate:0, fed:0, state:0, fica:0, net_basis:true };
        return;
      }
      const cur = taxOn(stack + amt), dt = cur.total - prev.total;
      lumpTax[i.id] = { amt, tax:dt, net:amt - dt, rate:amt > 0 ? dt / amt : 0,
        fed:cur.fed - prev.fed, state:cur.state - prev.state, fica:cur.fica - prev.fica };
      stack += amt; prev = cur;
    });
    const tax = full.total;
    /* 和单身比：me 自己少缴多少，both 两人合计少缴多少（配偶有收入时才有）；ret 是那份报税表的联邦应税收入和联邦税 */
    const gA = mine(gross), ret = form(fs, sdOf(fs), gA, sp), sum = r => r.fed + r.state + r.addm, one = form(0, sdOf(0), gA, 0);
    const vs = fs && gross > 0 ? { me:sum(one) + fica0(gA.w) - tax, both:alone ? sum(one) + sum(alone) - sum(ret) : null } : null;
    const eff = gross > 0 ? tax / gross : 0;
    const netCash = gross - t401 - roth - hsa - fsa - espp - tax + netLumpTotal;
    const intoAcct = t401 + roth + matchVested + hsa + hsaEr + espp + esppGain;
    const netCashM = (salary - t401 - roth - hsa - fsa - espp - baseT.total) / 12;
    const fixedM = this.fixSum(S);
    let fixedY = 0; for (let i = 0; i < 12; i++) fixedY += this.fixSum(S, this.addMon(S.month, i));
    const payByMonth = {};
    (S.pays || []).forEach(q => { const mk = (q.date || '').slice(0, 7); if (mk) payByMonth[mk] = (payByMonth[mk] || 0) + n(q.amount); });
    const payM = payByMonth[S.month] || 0;
    const payYTD = (S.pays || []).filter(q => (q.date || '').slice(0, 4) === S.month.slice(0, 4)).reduce((a, q) => a + n(q.amount), 0);
    const PC = this.planCfg(S.month), planMode = PC.mode;
    const basePay = planMode === 'pay', baseFix = planMode === 'fix';
    const planFixM = n(PC.fix);
    const netM = baseFix ? planFixM : basePay ? payM : netCashM;
    /* 别的月份可能用另一年的税表：estFor 是那个月按测算到手多少，lumpAt 是一笔单笔入账在那个月到账的税和到手。一年只多算一次 */
    const oth = {}, at = mk => { const y = this.taxYr(mk); if (y === ty) return null; if (!oth[y]) { const k0 = this.state; this.state = S; try { oth[y] = this.model(mk); } finally { this.state = k0; } } return oth[y]; };
    const estFor = mk => (at(mk) || { netCashM }).netCashM, lumpAt = (id, mk) => (at(mk) || { lumpTax }).lumpTax[id];
    const netFor = mk => { const c = this.planCfg(mk); return c.mode === 'fix' ? n(c.fix) : c.mode === 'pay' ? (payByMonth[mk] || 0) : estFor(mk); };
    const pkg = gross + matchVested + hsaEr;
    const acctFlow = t401 + roth + matchVested + hsa + hsaEr + espp;
    return { C, ty, st, stat, tr, gross, salary, t401, roth, hsa, hsaEr, hsaCap, pkg, fsa, fsaMed, fsaDep, prem, espp, esppGain, match, matchVested, acctFlow,
             exempt, fed, state, fica, tax, eff, netCash, netCashM, intoAcct, fixedM, fixedY, over401:!H.ret && over401 > 0, deferPct,
             lumpTax, baseTax:baseT.total, payByMonth, payM, payYTD, netM, netFor, estFor, lumpAt, planFixRaw:PC.fix, usePay:basePay, payNone:basePay && payM <= 0, basePay, baseFix, planMode, taxOn, fs, sp, vs, fedTx:Math.max(0, gA.x + sp - sdOf(fs)), fedRet:ret.fed };
  }

  /* ---------- charts ---------- */
  mkLine(series, labels, nMax, fmtY){
    const w = this.state.mob ? 360 : 480, h = 200, L = 42, R = 6, T = 12, B = 24;   /* 模板里的 viewBox 用 vbL / vbX，和这里一致 */
    const all = series.reduce((a, s) => a.concat(s.vals), []);
    let max = Math.max(0, ...all), min = Math.min(0, ...all);
    if (max === min) max = min + 100;
    const span = max - min; max += span * .12; min -= min < 0 ? span * .12 : 0;
    const cnt = Math.max(nMax || 0, ...series.map(s => s.vals.length), 2);
    const X = i => L + (w - L - R) * (cnt <= 1 ? .5 : i / (cnt - 1));
    const Y = v => T + (h - T - B) * (1 - (v - min) / (max - min));
    const paths = series.map(s => ({ color:s.color, w:s.w || 2, dash:s.dash || '',
      d: s.vals.map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join(' ') }));
    const areas = series.filter(s => s.area).map(s => ({ fill:s.area,
      d: s.vals.map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join(' ')
         + ' L' + X(s.vals.length - 1).toFixed(1) + ' ' + Y(Math.max(0, min)).toFixed(1)
         + ' L' + X(0).toFixed(1) + ' ' + Y(Math.max(0, min)).toFixed(1) + ' Z' }));
    const grid = [0, 1, 2, 3].map(k => { const v = min + (max - min) * k / 3; const y = Y(v); return { y:y.toFixed(1), ty:(y + 3).toFixed(1), label:(fmtY || (x => this.fmtK(x)))(v) }; });
    const step = Math.ceil(labels.length / 7);
    const xTicks = labels.map((lb, i) => ({ x:X(i).toFixed(1), label:((i % step === 0 && !(this.state.mob && i !== labels.length - 1 && labels.length - 1 - i < step * .6)) || i === labels.length - 1) ? lb : '' })).filter(t => t.label !== '');
    const dots = [], guides = [];
    series.forEach(s => { if (!s.dots) return;
      s.vals.forEach((v, i) => { const on = s.selIdx === i;
        dots.push({ cx:X(i).toFixed(1), cy:Y(v).toFixed(1), r:on ? 4.6 : 1.9,
          fill:on ? '#fff' : s.color, stroke:on ? s.color : 'none', sw:on ? 2.4 : 0 }); });
      if (s.selIdx != null && s.vals[s.selIdx] != null)
        guides.push({ x:X(s.selIdx).toFixed(1), y1:T, y2:(h - B).toFixed(1), color:s.color });
    });
    /* SVG 文字必须用 createElement：模板 {{ }} 会包一层 span，在 <text> 里不渲染 */
    const labelEls = grid.map((g, i) => React.createElement('text',
        { key:'y' + i, x:0, y:g.ty, fill:'var(--tx3)', fontSize:11 }, g.label))
      .concat(xTicks.map((t, i) => React.createElement('text',
        { key:'x' + i, x:t.x, y:195, fill:'var(--tx3)', fontSize:11,
          textAnchor:(+t.x >= w - R - 1) ? 'end' : (+t.x <= L + 1 ? 'start' : 'middle') }, t.label)));
    return { paths, areas, grid, xTicks, dots, guides, labelEls,
      legend:series.filter(s => s.name).map(s => ({ name:s.name, color:s.color })) };
  }

  /* ---------- 订阅 ----------
     只是登记，不进规划，也不进记账。整份存在 subscr 里（一个设置，登记在 CS），一行一项：
     name 平台，amount 每次扣多少，cur 币种，per 扣费方式（见 SBP），next 扣费日，card 信用卡或借记卡，rb 能报销，note 备注。
     next 填一个扣费日就行，过了由 sbDate 按扣费方式往后推，存的不改。per 是 x（到期不续）时 next 是到期那天：不往后推，也不算进合计 */
  /* 每行：存的值、中文、英文、一个月合几次、往后推几个月、往后推几天 */
  SBP = [['m','每月','Monthly',1,1,0], ['y','每年','Yearly',1/12,12,0], ['q','每季','Quarterly',1/3,3,0], ['h','每半年','Half-yearly',1/6,6,0], ['w','每周','Weekly',52/12,0,7], ['w4','每 4 周','4-weekly',13/12,0,28], ['u','按用量','By usage',1,1,0], ['x','到期不续','Ending',0,0,0]];
  sbPer(r){ return this.SBP.find(p => p[0] === r.per) || this.SBP[0]; }
  sbGap(a, b){ const u = d => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)); return Math.round((u(a) - u(b)) / 864e5); }
  /* 下一次扣费是哪天。月底扣的，碰到短的月份算到那个月最后一天。年份还没打完的先原样放着 */
  sbDate(r, now){
    const d = r.next || '', p = this.sbPer(r); if (!/^2\d{3}-\d{2}-\d{2}$/.test(d) || d >= now || !(p[4] || p[5])) return d;
    if (p[5]) { const t = new Date(d + 'T12:00:00'); t.setDate(t.getDate() + Math.ceil(this.sbGap(now, d) / p[5]) * p[5]); return this.isoLocal(t); }
    const m0 = d.slice(0, 7), at = k => { const m = this.addMon(m0, k * p[4]); return m + '-' + String(Math.min(+d.slice(8), this.daysIn(m))).padStart(2, '0'); };
    let k = Math.ceil((this.monIdx(now) - this.monIdx(m0)) / p[4]); if (at(k) < now) k++; return at(k);
  }
  sbSet(id, o){ this.setState(s => ({ subscr:(s.subscr || []).map(r => { if (!r || r.id !== id) return r; const q = Object.assign({}, r, o); Object.keys(o).forEach(k => { if (o[k] === undefined) delete q[k]; }); return q; }) })); }
  /* 新的一项默认美元；只看人民币，或者已有的全是人民币时，默认人民币 */
  sbNew(s){ const l = s.subscr || [], cny = s.cvM === 'one' ? s.cvC === 'CNY' : l.length > 0 && l.every(r => this.curOf(r) === 'CNY'); return this.withCur({ name:'', amount:'', per:'m' }, cny ? 'CNY' : 'USD'); }
  sbBlank(r){ return !this.n(r.amount) && !['name', 'card', 'note'].some(k => String(r[k] || '').trim()); }
  sbDel(id){ this.setState(s => ({ subscr:(s.subscr || []).filter(r => r && r.id !== id), sbArm:null })); }
  /* 关掉时，什么都没填的行顺手删掉 */
  sbShut(){ this.setState(s => { const l = s.subscr || [], k = l.filter(r => r && !this.sbBlank(r)); return Object.assign({ sbOpen:false, sbOrd:null, sbArm:null }, k.length === l.length ? {} : { subscr:k }); }); }
  sbVals(S){
    const E = S.lang === 'en', L = (a, b) => E ? b : a, T = this.makeT(E), n = v => this.n(v), now = this.isoLocal(), md = d => d.slice(5).replace('-', '/');
    const rows = (Array.isArray(S.subscr) ? S.subscr : []).filter(r => r && r.id).map((r, i) => {
      const p = this.sbPer(r), x = p[0] === 'x', d = this.sbDate(r, now), k = /^2\d{3}-\d{2}-\d{2}$/.test(d) ? this.sbGap(d, now) : null, gone = x && k != null && k < 0, arm = S.sbArm === r.id, hot = !x && k != null && k <= 7, up = f => e => this.sbSet(r.id, { [f]:e.target.value });
      const day = k == null ? '' : k > 300 ? d.replace(/-/g, '/') : md(d), near = k === 0 ? L('今天','Today') : k === 1 ? L('明天','Tomorrow') : L(k + ' 天后', 'in ' + k + ' days');
      return { id:r.id, i, k, x, rk:gone ? 3 : x ? 2 : k == null ? 1 : 0, mon:n(r.amount) * p[3], one:n(r.amount), cur:this.curOf(r), rb:!!r.rb, name:r.name || '', nm:r.name || L('未命名','Untitled'), amount:r.amount == null ? '' : r.amount, cs:this.cs(r), fAmt:this.fR(r), per:p[0], perL:E ? p[2] : p[1], date:d, card:r.card || '', note:r.note || '', noCard:!r.card,
        nextL:x ? T.sbEnd : T.sbNext, sub:[E ? p[2] : p[1], r.card, r.note].filter(Boolean).join(' · '),
        left:gone ? L('已到期','Ended') : k == null || k > 30 ? '' : k < 2 ? near : L(near, 'in ' + k + 'd'), leftSt:hot ? 'color:var(--amber)' + (k <= 3 ? ';font-weight:700' : '') : 'color:var(--tx3)', nmSt:gone ? 'color:var(--tx3)' : '',
        due:k == null ? '' : gone ? L('已到期','Ended') : x ? L(day + ' 到期', 'Ends ' + day) : hot ? L(near + '扣', near) : L(day + ' 扣', 'Due ' + day),
        rbSt:r.rb ? 'background:rgba(90,162,255,.16);border-color:var(--lineH);color:var(--blue)' : 'border-color:var(--line);color:transparent', rbSw:'m-sw' + (r.rb ? ' on' : ''),
        cc:() => this.sbSet(r.id, { cur:r.cur === 'CNY' ? undefined : 'CNY' }), onName:up('name'), onAmt:up('amount'), onPer:up('per'), onDate:up('next'), onCard:up('card'), onNote:up('note'), onRb:() => this.sbSet(r.id, { rb:r.rb ? undefined : true }),
        delL:arm ? T.mDelAsk : '×', delSt:arm ? 'color:var(--red);font-size:12px;font-weight:700' : 'color:var(--tx3);font-size:16px', del:() => this.sbDel(r.id),
        onDel:() => { clearTimeout(this._sbT); if (arm || this.sbBlank(r)) this.sbDel(r.id); else { this.setState({ sbArm:r.id }); this._sbT = setTimeout(() => this.setState({ sbArm:null }), 3500); } } }; });
    /* 两种货币各加各的，不折算 */
    const sum = (l, f) => { const t = { USD:0, CNY:0 }; l.forEach(r => { t[r.cur] += f(r); }); return ['USD', 'CNY'].filter(c => t[c] > .004).map(c => this.fC(t[c], this.SY[c])).join(' + ') || this.fC(0, '$'); };
    const by = rows.slice().sort((a, b) => a.rk - b.rk || (a.k || 0) - (b.k || 0) || a.i - b.i), ord = S.sbOrd, at = r => { const i = ord.indexOf(r.id); return i < 0 ? 1e6 : i; };
    const live = rows.filter(r => !r.x), week = live.filter(r => r.k != null && r.k <= 7), d0 = Math.min(...week.map(r => r.k)), soon = d0 <= 3 ? week.filter(r => r.k === d0).length : 0, rb = live.filter(r => r.rb), cards = {};
    rows.forEach(r => { const c = r.card.trim(); if (c) cards[c] = (cards[c] || 0) + 1; });
    const per = v => v + L('/月','/mo'), weekL = L('7 天内扣 ' + week.length + ' 笔', week.length + (week.length > 1 ? ' charges' : ' charge') + ' in 7 days');
    return { open:!!S.sbOpen && !S.mob, n:rows.length ? String(rows.length) : '', has:rows.length > 0, btnSt:rows.length ? 'color:var(--tx2)' : 'color:var(--tx3)',
      soon:soon ? [L('今天','due today'), L('明天','due tomorrow'), L('后天','due in 2 days'), L('3 天后','due in 3 days')][d0] + L('扣','') + (soon > 1 ? L(' ' + soon + ' 笔', ' ×' + soon) : '') : '',
      /* 打开着的时候行的次序不动，免得改着改着跳走；手机上改和看是两层，每次都按最近要扣的排 */
      rows:ord && !S.mob ? rows.slice().sort((a, b) => at(a) - at(b) || a.i - b.i) : by,
      fMon:sum(live, r => r.mon), stats:[{ k:L('每月','Per month'), v:sum(live, r => r.mon) }, { k:L('每年','Per year'), v:sum(live, r => r.mon * 12) }].concat(rb.length ? [{ k:T.sbRb, v:per(sum(rb, r => r.mon)) }, { k:L('自己出','Out of pocket'), v:per(sum(live.filter(r => !r.rb), r => r.mon)) }] : [], week.length ? [{ k:weekL, v:sum(week, r => r.one), st:'color:var(--amber)' }] : []),
      sub1:L('每年 ','') + sum(live, r => r.mon * 12) + L('',' / yr') + (rb.length ? ' · ' + T.sbRb + ' ' + per(sum(rb, r => r.mon)) : ''), sub2:week.length ? weekL + ' · ' + sum(week, r => r.one) : '',
      cards:Object.keys(cards).sort((a, b) => cards[b] - cards[a]).map(v => ({ v })), pers:this.SBP.map(p => ({ id:p[0], label:E ? p[2] : p[1] })), cols:'grid-template-columns:minmax(110px,1.2fr) 104px 108px 192px minmax(120px,1.35fr) 52px minmax(110px,1.3fr) 50px;gap:0 8px',
      go:() => this.setState({ sbOpen:true, sbArm:null, sbOrd:by.map(r => r.id) }), shut:() => this.sbShut(), stop:e => e.stopPropagation(),
      add:() => { const id = this.uid(); this.setState(s => ({ subscr:(s.subscr || []).concat(Object.assign({ id }, this.sbNew(s))) }), () => { const el = document.querySelector('[data-sb="' + id + '"] input'); if (el) el.focus(); }); } };
  }

  /* 在到手测算页上看某份存档：这一遍把它的输入叠在账本上算，算完换回来 */
  renderVals(){ const R = this.state, e = this.scEye(R); if (e === R) return this.renderVals0();
    this.state = e; this._S0 = R; try { return this.renderVals0(); } finally { this.state = R; this._S0 = null; } }
  renderVals0(){
    /* 对账、投资、起始余额这几个面板一次只看一个币种：用那个币种单独算的那份 */
    const R = this.state, c = this.cvGet(R), Ps = this.cvPanels(R, c);
    if (!c.on && !Ps.some(p => p.X === 'CNY')) return Object.assign(this.rbRun(R), this.cvVals(R, c), { sbs:this.sbVals(R) });
    const two = c.m === 'split' && c.has, Y = c.X === 'USD' ? 'CNY' : 'USD', done = {}, get = X => done[X] || (done[X] = this.cvRun(R, 'split', X, c.r, X));
    if (two) get(Y); Ps.forEach(p => get(p.X));
    const main = c.m === 'split' ? get(c.X) : this.cvRun(R, c.m, c.X, c.r, 'a'), V = Object.assign({}, two ? this.cvMix(main, get(Y), c.X === 'CNY', true) : main);
    Ps.forEach(p => { const W = get(p.X); for (const k in W) if (p.re.test(k) && !p.no.test(k)) V[k] = W[k]; if (V.m && V.m.s && W.m && W.m.s && p.sheet) V.m = Object.assign({}, V.m, { s:W.m.s }); });
    return Object.assign(V, this.cvVals(R, c), { sbs:this.sbVals(R) });
  }
  /* 只有美元时不用换币种，只把报销的部分拿掉 */
  rbRun(R){ this._R = R; try { this.state = this.rbBook(R); return this.pageVals('a'); } finally { this.state = R; this._R = null; } }
  cvPanels(S, c){
    const top = S.mob ? ((S.mSheet || []).slice(-1)[0] || {}).k : '', out = [], add = (k, on, re, no) => { if (on && !(k === 'inv' && c.m === 'sum')) out.push({ k, X:this.cvPX(S, c, k), re, no, sheet:top === k }); };
    add('rc', S.mob ? top === 'rc' : S.rcOpen, /^(rc[A-Z]|onRc|saveRc)/, /^rc(Open|Btn)/);
    add('inv', S.mob ? top === 'inv' : S.mvOpen, /^(inv[A-Z]|mv[A-Z]|wd[A-Z]|on(Mv|Wd)|save(Mv|Wd)|noMvList)/, /^mv(Btn|Open|Gain|Stale)/);
    add('ob', S.mob ? top === 'ob' : S.obOpen, /^(ob[A-Z]|onOb)/, /^ob(Open|Btn)/);
    return out;
  }
  /* 面板现在是哪个币种 */
  cvPX(S, c, k){ return (S.cvP || {})[k] || (c.m === 'sum' ? 'USD' : c.X); }
  cvVals(S, c){
    const E = S.lang === 'en', L = (a, b) => E ? b : a, m = c.m0, X = S.cvC === 'CNY' ? 'CNY' : 'USD', SY = this.SY;
    const pick = (cvM, cvC) => () => { this.setState(Object.assign({ cvM, qCur:null, cvP:null }, cvC ? { cvC } : {})); if (cvM === 'sum' && !c.r) setTimeout(() => { const el = document.getElementById('tn-rate'); if (el) el.focus(); }, 60); };
    const seg = on => on ? 'background:var(--blue);color:var(--inset2);border-color:var(--blue)' : 'color:var(--tx2)', two = k => ['USD','CNY'].map(x => ({ label:SY[x], on:m === k && X === x, cls:'m-chip' + (m === k && X === x ? ' on' : ''), style:seg(m === k && X === x), pick:pick(k, x) }));
    const P = {}; ['rc','inv','ob'].forEach(k => { const x = this.cvPX(S, c, k); P[k] = { s:SY[x], tabs:['USD','CNY'].map(y => ({ label:SY[y], cls:x === y ? 'on' : '', style:x === y ? 'background:var(--sel);color:var(--tx)' : 'color:var(--tx3)', pick:() => this.setState(s => ({ cvP:Object.assign({}, s.cvP, { [k]:y }) })) })),
      flip:() => this.setState(s => ({ cvP:Object.assign({}, s.cvP, { [k]:x === 'CNY' ? 'USD' : 'CNY' }) })) }; });
    const q = S.qCur || this.curNew(S, 'entries');
    return Object.assign({
      cvBtn:m === 'one' ? SY[X] : m === 'sum' ? '≈' + SY[X] : '$¥', cvT:L('币种显示','Currency'), cvOpen:!!S.cvOpen, cvToggle:() => this.setState(s => ({ cvOpen:!s.cvOpen })), cvClose:() => this.setState({ cvOpen:false }),
      cvNow:m === 'one' ? L('只看 ','Only ') + SY[X] : m === 'sum' ? L('合并成 ','All in ') + SY[X] : L('分币种','Separate'),
      cvSplitL:L('分币种','Separate'), cvSplitOn:m === 'split', cvSplitCls:'m-chip' + (m === 'split' ? ' on' : ''), cvSplitStyle:seg(m === 'split'), cvSplit:pick('split'), cvOneL:L('只看','Only'), cvOne:two('one'), cvSumL:L('合并成','All in'), cvSum:two('sum'),
      cvRateL:L('汇率','Rate'), cvRate:S.fxr == null ? '' : S.fxr, onCvRate:e => this.setState({ fxr:e.target.value }), cvRateStyle:m === 'sum' && !c.r ? 'border-color:var(--amber)' : '',
      cvHas:c.has, cvInvTabs:c.has && c.m !== 'sum', cvTabsOn:c.m === 'split' && c.has, cvTabs:['USD','CNY'].map(x => ({ label:SY[x], cls:c.X === x ? 'on' : '', style:c.X === x ? 'background:var(--sel);color:var(--tx)' : 'color:var(--tx3)', pick:() => this.setState({ cvB:x }) })),
      curSym:'$', cvP:P, qCs:SY[q], qCc:() => this.setState({ qCur:q === 'CNY' ? 'USD' : 'CNY' })
    }, this.swVals(S, L));
  }
  /* ---------- 换汇 ----------
     swaps 里每条：{ id, date, from:换出的币种, out:换出多少, into:换进多少, fee:手续费那笔记账的 id }。只在两种余额之间搬，不算收入也不算支出 */
  swRate(from, out, into){ return out > 0 && into > 0 ? (from === 'CNY' ? out / into : into / out) : 0; }
  swVals(S, L){
    const n = v => this.n(v), D = S.swDraft || {}, Q = (S.swaps || []).filter(w => w && w.date), last = Q[Q.length - 1], from = D.from || (last ? last.from : 'CNY'), to = from === 'CNY' ? 'USD' : 'CNY', SY = this.SY, today = this.isoLocal(), date = D.date || today, fc = D.feeC || from;
    const set = o => this.setState(s => ({ swDraft:Object.assign({}, s.swDraft, o) })), r = this.swRate(from, n(D.out), n(D.into)), ok = r > 0, rt = v => '1 $ = ' + (Math.round(v * 1e4) / 1e4).toFixed(4).replace(/0{1,2}$/, '') + ' ¥';
    const save = () => { if (!ok) return; const w = { id:this.uid(), date, from, out:n(D.out), into:n(D.into) }, e = n(D.fee) > 0 ? this.withCur({ id:this.uid(), date, amount:n(D.fee), env:'other', note:L('汇款手续费','Transfer fee') }, fc) : null; if (e) w.fee = e.id;
      this.setState(s => Object.assign({ swaps:(s.swaps || []).concat(w), swDraft:null, swArm:null }, e ? { entries:s.entries.concat(e) } : {}, s.cvM === 'one' ? { cvM:'split' } : {})); };
    const key = e => { if (e.key === 'Enter') { e.preventDefault(); save(); } };
    return { swOpen:!!S.swOpen, swL:L('换汇','Exchange'), swBtnStyle:S.swOpen ? 'border:1px solid var(--blue);color:var(--blue);background:var(--sel)' : 'border:1px solid var(--line);color:var(--tx2)', toggleSw:() => this.setState(s => ({ swOpen:!s.swOpen, swDraft:null, swArm:null })),
      swDate:date, onSwDate:e => set({ date:e.target.value }), swFs:SY[from], swTs:SY[to], swOut:D.out == null ? '' : D.out, swInto:D.into == null ? '' : D.into, onSwOut:e => set({ out:e.target.value }), onSwInto:e => set({ into:e.target.value }), swKey:key,
      swFlip:() => set({ from:to, out:D.into, into:D.out }), swFee:D.fee == null ? '' : D.fee, onSwFee:e => set({ fee:e.target.value }), swFeeS:SY[fc], swFeeC:() => set({ feeC:fc === 'CNY' ? 'USD' : 'CNY' }), swRateL:ok ? rt(r) : '',
      swDateL:L('日期','Date'), swOutL:L('换出','From'), swIntoL:L('换进','To'), swFeeL:L('汇款手续费','Transfer fee'), swSaveL:L('记录','Save'), swFlipL:L('换个方向','Swap direction'), swSaveStyle:ok ? 'background:var(--blue);color:var(--inset2);font-weight:700;border:1px solid var(--blue)' : 'border:1px solid var(--line);color:var(--tx4);cursor:not-allowed', swSaveCls:'m-btn' + (ok ? ' pri' : ''), saveSw:save,
      swHas:Q.length > 0, swRows:Q.map((w, i) => ({ w, i })).sort((a, b) => a.w.date === b.w.date ? b.i - a.i : a.w.date < b.w.date ? 1 : -1).map(({ w }) => { const e = w.fee && (S.entries || []).find(x => x.id === w.fee), arm = S.swArm === w.id;
        return { id:w.id, date:w.date.replace(/-/g, '/'), a:this.fC(n(w.out), SY[w.from === 'CNY' ? 'CNY' : 'USD']), b:this.fC(n(w.into), SY[w.from === 'CNY' ? 'USD' : 'CNY']), rate:rt(this.swRate(w.from, n(w.out), n(w.into))), fee:e ? L('手续费 ','fee ') + this.fR(e) : '',
          delL:arm ? L('确认删除','Confirm') : '×', delM:arm ? '✓' : '×', delStyle:arm ? 'color:var(--red);border:1px solid var(--red);border-radius:6px;padding:1px 7px;font-size:11.5px' : 'color:var(--tx3);font-size:15px;padding:0 4px', delSt:arm ? 'color:var(--red);font-weight:800;border:1px solid var(--red);border-radius:9px' : '',
          /* 手续费是跟着这次换汇记的，一起删 */
          onDel:() => arm ? this.setState(s => ({ swaps:(s.swaps || []).filter(x => x.id !== w.id), entries:w.fee ? s.entries.filter(x => x.id !== w.fee) : s.entries, swArm:null })) : this.setState({ swArm:w.id }) }; }) };
  }
  /* ---------- 粗算 ----------
     几行支出和投资。填了数的按 amt、per 算；rest 是选了「剩下的」，只有一项能选，多出来的不算。
     rgSum 把几行加起来：sp、iv 是填了数的一年一共花掉、投资多少，rest 是「剩下的」那一项算作哪一样（没有就是空的），rid 是它的 id */
  rgYr(r){ return this.n(r.amt) * (r.per === 'y' ? 1 : 12); }
  rgSum(rg){ const q = { rows:(rg && Array.isArray(rg.rows) ? rg.rows : []).filter(Boolean), sp:0, iv:0, rest:'', rid:'' };
    q.rows.forEach(r => { const k = r.kind === 'invest' ? 'iv' : 'sp'; if (!r.rest) q[k] += this.rgYr(r); else if (!q.rest) { q.rest = k; q.rid = r.id; } }); return q; }
  /* 一年到手 net 时，一共花掉 sp、投资 iv；x 是「剩下的」那一项：到手减掉填了数的，不够减就是 0 */
  rgAt(q, net){ const o = { sp:q.sp, iv:q.iv, x:q.rest ? Math.max(0, net - q.sp - q.iv) : 0 }; if (q.rest) o[q.rest] += o.x; return o; }
  /* 一年的结果，再往后推。left 剩下的现金，gain 一年后多出（剩下的现金 + 投资 + 进入账户）。
     ys 是往后每一年的 [到手现金, 进入账户]：end 是最后一共多少，grow 是其中的投资收益。投资平摊到每个月月底投，投进去以后按年化 g 复利（亏到 −100% 为止），其余不计收益 */
  rgRun(q, g, net, acct, ys){ const a = this.rgAt(q, net), G = Math.max(-1, g), m = Math.pow(1 + G, 1 / 12) - 1, k = Math.abs(m) < 1e-9 ? 1 : G / 12 / m; let cash = 0, put = 0, fv = 0;
    ys.forEach(([c, b]) => { const y = this.rgAt(q, c); cash += c - y.sp - y.iv + b; put += y.iv; fv = fv * (1 + G) + y.iv * k; });
    return Object.assign(a, { left:net - a.sp - a.iv, gain:net - a.sp + acct, grow:fv - put, end:cash + fv }); }
  /* 只有第一年才有的单笔收入 */
  incOnce(i){ return i.payout === 'lump' && i.rep !== 'yr'; }
  /* ---------- 预期年度涨幅 ----------
     第 1 年按现在的收入，从第 2 年起每年涨这么多。涨的是工资、年终奖和每年都有的奖金；补贴、股权激励和一次性的收入不变，税率、上限和缴费基数按现在的算。
     美国的存在 raise，中国的存在 cn.raise；id 是 cur 就是规划用的那一份 */
  raiseOf(d){ const v = d.calcAt === 'cn' ? (d.cn || {}).raise : d.raise; return v == null ? '' : v; }
  raiseSet(id, v){ const f = d => d.calcAt === 'cn' ? { cn:Object.assign(this.cnDef(), d.cn, { raise:v }) } : { raise:v };
    this.setState(s => id === 'cur' ? f(s) : { scens:(s.scens || []).map(x => x && x.id === id ? Object.assign({}, x, { d:Object.assign({}, x.d, f(x.d || {})) }) : x) }); }
  /* 第 yr 年是现在的几倍 */
  raiseK(raise, yr){ return yr > 1 ? Math.pow(Math.max(0, 1 + this.n(raise) / 100), yr - 1) : 1; }
  /* 美国的第 1 年到第 N 年，每年是一份 model：run(那一年的收入, 涨了几倍)。一次性的只有第 1 年有；涨的倍数记在那一年的收入的 _k 里，不存盘。不涨的话第 2 年以后每年一样，不用再算 */
  usYears(inc, raise, N, run){ const out = [], keep = inc.filter(i => !this.incOnce(i)), up = this.n(raise) !== 0;
    for (let y = 1; y <= N; y++) { const k = this.raiseK(raise, y); out.push(y === 1 ? run(inc, 1) : up ? run(keep.map(i => Object.assign({}, i, { _k:k })), k) : y > 2 ? out[1] : keep.length === inc.length ? out[0] : run(keep, 1)); } return out; }
  /* ---------- 存档对比 ----------
     挑几份存档折成同一种钱、按同样的年数放在一起，看和基准那份差多少。对比开着才算；cmp 是这次打开时挑的，不存盘：
     base 基准是哪一份，off 不看哪几份，n 按几年平均（没填就照中国存档里填过的均摊），e 看几年后累计（没填就和 n 一样；只看一年时照粗算里填过的），cur 折成什么钱，by 打平看哪一项。
     汇率就是「币种」里的 fxr，没填过就先借中国存档里股权那格的；两样都没有，币种不同的就各写各的、不比。
     金额是这 n 年平均每年多少，一年一年算出来再平均：美国的用 usYears，中国的用 cnYears。一次性的只在第一年有，工资和奖金按预期年度涨幅涨。
     打平：别的都不变，只动工资（美国动一年的，中国动月薪），开到多少时那一项和基准一样。
     all 是全部存档，run(输入, 收入列表, 改成多少工资) 是美国那一套，rough(输入) 是粗算填的，where 是地区 */
  cmpVals(S, all, run, rough, where, L, T){
    const n = v => this.n(v), Q = S.cmp || {}, put = p => this.setState(s => ({ cmp:Object.assign({}, s.cmp, p) })), cny = x => x.d.calcAt === 'cn', cur = x => cny(x) ? 'CNY' : 'USD', off = Q.off || {}, mb = !!S.mob;
    const base = all.find(x => x.id === Q.base) || all[0], on = [base].concat(all.filter(x => x !== base && !off[x.id])), nm = x => x.name || (x.cur ? T.scDef : L('未命名','Untitled'));
    const N0 = Math.max(1, ...on.map(x => cny(x) ? this.cnN((x.d.cn || {}).avg) : 0)), N = this.cnN(Q.n) || N0, E0 = N > 1 ? N : Math.max(1, ...on.map(x => rough(x.d).yrs)), E = this.cnN(Q.e) || E0, mixed = on.some(x => cur(x) !== cur(base));
    const lent = on.map(x => cny(x) ? Math.max(0, n((x.d.cn || {}).rsuFx)) : 0).find(v => v > 0) || 0, fx = Math.max(0, n(S.fxr)) || lent, ok = !mixed || fx > 0;
    const X = mixed && Q.cur ? Q.cur : cur(base), conv = (v, a, b) => a === b ? v : b === 'CNY' ? v * fx : v / fx, W = (v, c) => this.fC(Math.round(v), this.SY[c]);
    /* 一份存档平均每年的数，是它自己的币种；给了 pay 就把工资换成它再算 */
    const calc = (x, pay) => { const d = x.d, r = rough(d), K = pay == null ? Math.max(N, E) : N; let o, L, a = k => { let t = 0; for (let i = 0; i < N; i++) t += L[i][k]; return t / N; };
      if (cny(x)) { L = this.cnYears(pay == null ? d.cn : Object.assign({}, d.cn, { wage:pay }), K);
        o = { pay:L[0].w, gross:a('gross'), tax:['tw', 'tS', 'tEx', 'tb', 'tR'].reduce((t, k) => t + a(k), 12 * a('si')), fsa:0, netM:a('netM'), netY:a('netY'), acct:a('acct'), nc:a('nc') }; L = L.map(y => [y.netY, y.acct]); }
      else { L = this.usYears((Array.isArray(d.incomes) ? d.incomes : []).filter(Boolean), d.raise, K, (inc, k) => run(d, inc, pay == null ? null : pay * k));
        o = { pay:L[0].salary, gross:a('gross'), tax:a('tax'), fsa:a('fsa'), netM:a('netCashM'), netY:a('netCash'), acct:a('intoAcct'), nc:0 }; L = L.map(m => [m.netCash, m.intoAcct]); }
      o.worth = o.netY + o.acct + o.nc;
      if (r.has) { const t = this.rgRun(r.q, r.g, o.netY, o.acct, pay == null ? L.slice(0, E) : []); ['sp', 'iv', 'left', 'gain', 'end'].forEach(k => { o[k] = t[k]; }); }
      return o; };
    const R = on.map(x => ({ x, v:calc(x) })), B = R[0].v, any = k => R.some(r => r.v[k] > .5), see = (r, k) => ok ? conv(r.v[k], cur(r.x), X) : r.v[k], sc = r => ok ? X : cur(r.x), top = Math.max(1, ...R.map(r => see(r, 'worth')));
    const line = 'border-top:1px solid var(--line2);', pad = mb ? 'padding:8px 7px;' : 'padding:8px 12px;', bg = r => r === R[0] ? 'background:var(--card2);' : '', sm = mb ? 'font-size:12px;' : 'font-size:11.5px;';
    const lSt = 'position:sticky;left:0;z-index:1;background:var(--card);color:var(--tx2);' + (mb ? 'padding:9px 6px 9px 0;font-size:13px;' : 'padding:9px 12px 9px 0;font-size:12.5px;');
    const pc = (D, b) => { const p = Math.abs(b) >= 1 ? Math.round(D / Math.abs(b) * 100) : 0; return p && Math.abs(p) < 1000 ? (p > 0 ? '+' : '−') + Math.abs(p) + '%' : ''; }, dl = (D, c) => (D > 0 ? '+' : '−') + W(Math.abs(D), c);
    /* 一行：dir 是多了好（1）、少了好（-1）还是无所谓（0） */
    const row = (k, name, dir, h) => ({ id:k, k:name, h:h || '', by:false, lSt:lSt + line, cells:R.map(r => { const v = r.v[k], no = v === undefined, D = no || r === R[0] || B[k] === undefined || (!ok && cur(r.x) !== cur(base)) ? null : see(r, k) - see(R[0], k), z = D == null || Math.abs(D) < .5, big = k === 'worth';
      return { id:r.x.id, v:no ? '—' : W(see(r, k), sc(r)), x:k === 'tax' && !mb && r.v.gross > 0 ? Math.round(v / r.v.gross * 100) + '%' : '', d:D == null ? '' : z ? L('一样','same') : dl(D, sc(r)) + (mb ? '' : ' · ' + pc(D, see(R[0], k))).replace(/ · $/, ''),
        st:'min-width:0;text-align:right;white-space:nowrap;' + pad + line + bg(r), vSt:big ? 'font-weight:800;font-size:' + (mb ? '15.5px' : '18px') : 'font-weight:' + (no ? 400 : 700) + ';font-size:' + (mb ? '14px' : '13.5px') + (no ? ';color:var(--tx3)' : ''),
        dSt:sm + 'color:' + (z || !dir ? 'var(--tx3)' : D * dir > 0 ? 'var(--green)' : 'var(--red)'), bar:big && ok ? 'height:100%;border-radius:2px;width:' + (Math.max(0, see(r, k)) / top * 100).toFixed(1) + '%;background:' + (r === R[0] ? 'var(--tx3)' : 'var(--blue)') : '' }; }) });
    /* 预期年度涨幅直接在表里改，写回那一份存档 */
    const raise = { id:'raise', k:T.raiseL, h:'', by:false, lSt:lSt + line, cells:R.map(r => ({ id:r.x.id, inp:true, val:this.raiseOf(r.x.d), on:e => this.raiseSet(r.x.id, e.target.value), lab:nm(r.x) + ' · ' + T.raiseL, v:'', x:'', d:'', d2:'', bar:'', vSt:'', st:'min-width:0;text-align:right;white-space:nowrap;' + pad + line + bg(r) })) };
    const rows = [row('worth', T.worth, 1), row('netM', N > 1 ? L('平均每月到手','Net / mo, avg') : T.scNetM, 1), row('netY', N > 1 ? L('平均每年到手','Net / yr, avg') : T.scNetY, 1), row('acct', T.mIntoAcct, 1)].concat(any('nc') ? [row('nc', L('非现金补贴','Non-cash allowances'), 1)] : [], [row('gross', L('税前收入','Gross'), 1), row('tax', L('税和社保','Tax + insurance'), -1)], any('fsa') ? [row('fsa', L('保费和 FSA','Premiums + FSA'), -1)] : [],
      R.some(r => r.v.sp !== undefined) ? [row('sp', L('花掉','Spent'), -1, T.rgT), row('iv', L('投资','Invested'), 0), row('left', L('剩下现金','Cash left'), 1), row('gain', N > 1 ? L('平均每年多出','Up per year, avg') : T.rgGain, 1), raise, Object.assign(row('end', E === 1 ? L('年后','year on') : T.cmpE1, 1), { yr:true, k2:T.cmpE2 })] : [raise]);
    const BY = [['worth', T.worth, 'net worth'], ['netY', T.scNetY, 'net per year'], ['netM', T.scNetM, 'net per month']].concat(R.every(r => r.v.gain !== undefined) ? [['gain', T.rgGain, 'yearly gain']] : []), by = BY.some(q => q[0] === Q.by) ? Q.by : 'worth', payL = x => cny(x) ? L('月薪 ','monthly ') : L('年薪 ','yearly ');
    const even = r => { if (!ok && cur(r.x) !== cur(base)) return null; const t = conv(B[by], cur(base), cur(r.x)), f = v => calc(r.x, v)[by]; let lo = 0, hi = Math.max(1000, r.v.pay * 2);
      if (f(0) >= t) return 0; while (f(hi) < t) { hi *= 2; if (hi > 1e9) return null; } for (let i = 0; i < 36; i++) { const m = (lo + hi) / 2; if (f(m) < t) lo = m; else hi = m; } return Math.ceil(hi - .01); };
    if (R.length > 1) rows.push({ id:'even', k:T.cmpEven, h:'', by:true, lSt:lSt + 'border-top:1px solid var(--lineH);', cells:R.map(r => { const c = cur(r.x), e = r === R[0] ? r.v.pay : even(r), D = e == null ? 0 : e - r.v.pay, now = L('现在 ','now ') + W(r.v.pay, c);
      const me = r === R[0], p = pc(D, r.v.pay), gap = Math.abs(D) < 1 ? L('正好打平','breaks even') : mb ? p || dl(D, c) : dl(D, c) + (p && ' · ' + p);
      return { id:r.x.id, v:e == null ? '—' : W(e, c), x:e == null || mb ? '' : payL(r.x), d:e == null ? '' : mb ? payL(r.x).trim() + (me ? '' : ' · ' + gap) : me ? L('现在','now') : now, d2:e == null || me ? '' : mb ? now : gap, bar:'',
        st:'min-width:0;text-align:right;white-space:nowrap;' + pad + 'border-top:1px solid var(--lineH);' + bg(r), vSt:'font-weight:800;font-size:' + (mb ? '14px' : '14.5px') + (e == null ? ';color:var(--tx3)' : ''), dSt:sm + 'color:var(--tx3)' }; }) });
    const seg = b => b ? 'background:var(--sel);color:var(--tx);font-weight:700' : 'color:var(--tx3)', tw = t => Array.from(String(t || '')).reduce((a, c) => a + (c > '\u2e80' ? 14.5 : /[,. ]/.test(c) ? 4.3 : 8.7), 0);
    /* 手机上每列至少装得下最长的那个数；几列加起来放不下就露出半列，看得出右边还有 */
    const wide = Math.min(640, window.innerWidth || 390) - 36 - 96, need = Math.ceil(14 + Math.max(...rows.map(q => Math.max(...q.cells.map(c => Math.max(tw(c.v), tw(c.d) * .82, tw(c.d2) * .82)))))), fit = R.length * need <= wide, wd = fit ? 0 : Math.floor(wide / (Math.max(1, Math.floor(wide / need - .45)) + .45));
    const w = mb ? '96px repeat(' + R.length + ',' + (fit ? 'minmax(0,1fr)' : Math.max(need, wd) + 'px') + ')' : 'minmax(112px,auto) repeat(' + R.length + ',minmax(150px,1fr))';
    return { rows, grid:'grid-template-columns:' + w, wide:'max-width:' + Math.min(1080, Math.max(720, 190 + R.length * 220)) + 'px', cols:R.map(r => ({ id:r.x.id, name:nm(r.x), where:where(r.x.d) , base:r === R[0], st:'min-width:0;text-align:right;' + pad + bg(r) + (r === R[0] ? 'border-radius:9px 9px 0 0;' : '') })), corner:'position:sticky;left:0;z-index:1;background:var(--card)',
      base:base.id, bases:all.map(x => ({ id:x.id, name:nm(x) })), onBase:e => put({ base:e.target.value }), many:all.length > 2,
      chips:all.filter(x => x !== base).map(x => { const y = !off[x.id]; return { id:x.id, name:nm(x), on:y, cls:'m-chip' + (y ? ' on' : ''), st:y ? 'border-color:var(--blue);color:var(--tx);background:var(--sel)' : 'border-color:var(--line);color:var(--tx3)', go:() => put({ off:Object.assign({}, off, { [x.id]:y }) }) }; }),
      n:Q.n == null ? '' : Q.n, nPh:String(N0), onN:e => put({ n:e.target.value }), e:Q.e == null ? '' : Q.e, ePh:String(E0), onE:e => put({ e:e.target.value }), mixed, noFx:!ok, hasFx:mixed && ok, fx:S.fxr == null ? '' : S.fxr, fxPh:lent ? String(lent) : '', onFx:e => this.setState({ fxr:e.target.value }), fxSt:ok ? '' : 'border-color:var(--amber)', fxStM:ok ? '' : 'border-bottom-color:var(--amber)',
      cur:X, onCur:e => put({ cur:e.target.value }), c1:seg(X === 'USD'), c2:seg(X === 'CNY'), usd:() => put({ cur:'USD' }), cny:() => put({ cur:'CNY' }), by, bys:BY.map(q => ({ id:q[0], name:L('按' + q[1], 'by ' + q[2]), nameM:q[1] })), onBy:e => put({ by:e.target.value }) };
  }
  /* 到手测算页上的存档列表、资产净值、粗算、中国这几块要用的值。
     美元的数在分币种时两遍都照美元那份账本算，两遍的字一样，合起来才不会变样；中国的数一律写成人民币 */
  calcVals(S, M, F, L, E, T){
    if (S.incView !== 'calc' || (S.mob ? S.mTab : S.tab || this.props.startTab || 'dash') !== 'income') return { calcUS:true, calcCN:false };
    const n = v => this.n(v), act = this.scOn(S), real = this._S0 || this._R || S, c0 = this._cv, z = !!c0 && c0.X === 'CNY' && !c0.sum, R0 = this._R || S, cg = z ? this.cvGet(R0) : null, dead = z && cg.m !== 'split';
    const book = z && !dead ? this.cvBook(R0, 'split', 'USD', cg.r) : S, FU = v => dead ? F(0) : z ? this.fC(v, '$') : F(v), FY = v => this.fC(v, '¥');
    const modelOf = d => { const k0 = this.state, k1 = this._cv; this.state = Object.assign({}, book, this.scPick(d)); if (z) this._cv = { s:'$', k:1, X:'USD', sum:false };
      try { return this.model(); } finally { this.state = k0; this._cv = k1; } };
    /* 一份输入的结果：gross 税前，netM 每月到手，netY 全年到手现金，acct 进入账户，nc 不是现金的补贴（只算进资产净值），pay 现在的工资（美国一年的，中国月薪），ys(N) 是往后 N 年每年的 [到手现金, 进入账户]，ys(N, true) 是不涨的话；f 是它的金额怎么写 */
    const sumOf = (d, m0) => { if (d.calcAt === 'cn') { const c = this.cnAvg(d.cn); return { cn:c, gross:c.gross, netM:c.netM, netY:c.netY, acct:c.acct, nc:c.nc, pay:c.w, ys:(N, flat) => this.cnYears(flat ? Object.assign({}, d.cn, { raise:'' }) : d.cn, N).map(y => [y.netY, y.acct]), f:FY }; }
      if (dead) return { dead:true, gross:0, netM:0, netY:0, acct:0, eff:0, ys:() => [], f:FU }; const m = m0 || modelOf(d), inc = (Array.isArray(d.incomes) ? d.incomes : []).filter(Boolean);
      return { gross:m.gross, netM:m.netCashM, netY:m.netCash, acct:m.intoAcct, eff:m.eff, pay:m.salary, f:FU, ys:(N, flat) => this.usYears(inc, flat ? '' : d.raise, N, q => q === inc ? m : modelOf(Object.assign({}, d, { incomes:q }))).map(q => [q.netCash, q.intoAcct]) }; };
    /* 往后推只有正在看的那份（on）要算；up 是涨薪多出来的，不含它带来的投资收益 */
    const tag = v => n(v) ? L(' · 年涨 ',' · raise ') + n(v) + '%' : '', rgOf = (rg, s, on, up) => { const q = this.rgSum(s.dead ? null : rg), N = on ? this.cnN(rg && rg.yrs) : 0; const run = flat => this.rgRun(q, n(rg && rg.ret) / 100, s.netY, s.acct, s.ys(N, flat)), g = run(), g0 = N > 1 && n(up) ? run(true) : g;
      return Object.assign(g, { rows:this.rgSum(rg).rows, rid:q.rid, N, up:g.end - g.grow - g0.end + g0.grow, has:this.rgSum(rg).rows.length > 0 }); };
    /* 粗算的金额跟着这份测算的币种走，所以美国的记在 rough，中国的记在 cn.rough，来回切不会串 */
    const rgD = d => d.calcAt === 'cn' ? (d.cn || {}).rough : d.rough;
    const stN = id => { const s = this.STATES.find(x => x.id === id) || this.STATES[0]; return String((E && this.STATE_EN[s.id]) || s.name).replace(/\s*[（(].*$/, ''); };
    const all = [{ id:'cur', cur:true, name:real.scCur || '', d:real }].concat((S.scens || []).filter(x => x && x.id).map(x => ({ id:x.id, name:x.name || '', d:x.d || {} })));
    let A = null; const nar = (window.innerWidth || 1440) < 1160;   /* 窗口窄的时候，列表里的金额不写分，免得被切掉 */
    const cnW = q => (E ? q.C.en : q.C.zh) + (q.N > 1 ? L(' · ' + q.N + ' 年平均', ' · ' + q.N + '-yr avg') : '');
    const scRows = all.map(x => { const on = act ? act.id === x.id : !!x.cur, s = sumOf(x.d, on && !z ? M : null), up = this.raiseOf(x.d), g = rgOf(rgD(x.d), s, on, up), arm = S.scArm === x.id, f = nar && !S.mob ? v => s.f(Math.round(v)) : s.f; if (on) A = { x, s, g };
      return { id:x.id, name:x.name, shown:x.name || (x.cur ? T.scDef : L('未命名','Untitled')), namePh:x.cur ? T.scDef : T.scNamePh, use:!!x.cur, canUse:!x.cur && !s.cn, onUse:e => { e.stopPropagation(); this.scUse(x.id); }, where:s.cn ? cnW(s.cn) : stN(x.d.stateId),
        fGross:f(s.gross), fNetM:f(s.netM), fNetY:f(s.netY), fWorth:f(s.netY + s.acct + (s.nc || 0)), fGain:g.has ? f(g.gain) : '—', on, canDel:!x.cur, st:on ? 'background:var(--sel)' : '', nameSt:on ? 'color:var(--tx)' : 'color:var(--tx2)',
        sub:(s.cn ? cnW(s.cn) : stN(x.d.stateId)) + ' · ' + L('每月 ','') + f(s.netM) + L('','/mo') + tag(up), raise:up, onRaise:e => this.raiseSet(x.id, e.target.value), mark:on ? '●' : '○', markSt:on ? 'color:var(--blue)' : 'color:var(--tx3)',
        go:() => this.setState({ scView:x.cur ? null : x.id, scArm:null, scOpen:false }), pick:() => this.setState({ scView:x.cur ? null : x.id, scArm:null }), stop:e => e.stopPropagation(), onName:e => this.scName(x.id, e.target.value),
        delL:arm ? T.mDelAsk : '×', delSt:arm ? 'color:var(--red);font-size:12px;font-weight:700' : 'color:var(--tx3);font-size:16px',
        onDel:e => { e.stopPropagation(); clearTimeout(this._scT); if (arm) this.scDel(x.id); else { this.setState({ scArm:x.id }); this._scT = setTimeout(() => this.setState({ scArm:null }), 3500); } } }; });
    const c = A.s.cn, f = A.s.f, g = A.g, base = A.s.netY, cur = A.x.cur, D = A.x.d, ncW = c && c.nc > 0 ? FY(c.nc) : '', ncT = ncW && L(' + 非现金补贴 ',' + non-cash allowances ') + ncW;
    const o = { calcUS:!c, calcCN:!!c, scRows, scAdd:() => this.scNew(), scCur:!!cur, scArch:!cur, scId:A.x.id, scNameV:A.x.name, scNamePh:cur ? T.scDef : T.scNamePh, onScName:e => this.scName(A.x.id, e.target.value), scDelNow:() => this.scDel(A.x.id),
      scCanUse:!cur && !c, scUseNow:() => this.scUse(A.x.id), scOpen:!!S.scOpen && !S.mob && S.incView === 'calc' && (S.tab || this.props.startTab || 'dash') === 'income', openSc:() => this.setState({ scOpen:true, scCmp:false, scArm:null }), closeSc:() => this.setState({ scOpen:false, scCmp:false, scArm:null }), scStop:e => e.stopPropagation(),
      scBtn:A.x.name || (cur ? T.scDef : L('未命名','Untitled')), scBtnSt:cur ? 'color:var(--tx2);border-color:var(--line)' : 'color:var(--blue);border-color:var(--blue)', scBtnC:cur ? 'color:var(--tx2)' : 'color:var(--blue)', scBtnM:T.scT + ' · ' + (A.x.name || (cur ? T.scDef : L('未命名','Untitled'))) + ' ›',
      fWorth:c ? FY(c.netY + c.acct + c.nc) : F(M.netCash + M.intoAcct), worthNc:ncW && L('含非现金补贴 ','Includes non-cash ') + ncW, worthNote:(c && c.N > 1 ? L(c.N + ' 年平均每年 · 到手现金 + 进入账户', 'Yearly average over ' + c.N + ' years · net cash + into accounts') : L('一年 · 到手现金 + 进入账户','One year · net cash + into accounts')) + ncT, netYrL:c && c.N > 1 ? L('平均每年到手','Net / year, avg') : T.netYr, netMoNote:T.netMoNote,
      ctrUsSt:c ? 'color:var(--tx3)' : 'background:var(--sel);color:var(--tx)', ctrCnSt:c ? 'background:var(--sel);color:var(--tx)' : 'color:var(--tx3)', ctrUsC:c ? '' : 'on', ctrCnC:c ? 'on' : '',
      setUS:() => { if (act) this.setIn({ calcAt:'us' }); }, setCN:() => { if (act) this.setIn(s => ({ calcAt:'cn', cn:s.cn || this.cnDef() })); else this.scNew(e => ({ calcAt:'cn', cn:e.cn || this.cnDef() }), L('中国','China')); } };

    /* 预期年度涨幅：薪资卡里填，旁边写着第 2 年是多少；存档列表和对比表里改的是同一个 */
    const rs = this.raiseOf(D), rk = this.raiseK(rs, 2), rN = n(rs) && A.s.pay > 0 ? (c ? L('第 2 年月薪 ','Year 2 monthly pay ') : L('第 2 年薪资 ','Year 2 pay ')) + f(Math.round(A.s.pay * rk * 100) / 100) : '';
    Object.assign(o, { raiseV:rs, onRaise:e => this.raiseSet(A.x.id, e.target.value), raiseNote:rN, raiseTag:tag(rs) });

    /* 对比：美国的一律照美元那份账本算，和币种怎么看无关 */
    const cmpOn = all.length > 1 && (S.mob ? ((S.mSheet || []).slice(-1)[0] || {}).k === 'sccmp' : !!S.scCmp && o.scOpen);
    Object.assign(o, { scMany:all.length > 1, scList:!cmpOn, cmpOn, scWide:'max-width:1160px', scGrid:'grid-template-columns:minmax(150px,1.5fr) minmax(64px,.8fr) 78px repeat(5,minmax(0,1fr)) ' + (E ? 100 : 78) + 'px 30px', openCmp:() => { this.setState({ scCmp:true, scArm:null }); setTimeout(() => { const el = document.getElementById('tn-cmpfx'); if (el && !el.value && !el.placeholder) el.focus(); }, 60); }, closeCmp:() => this.setState({ scCmp:false }) });
    if (cmpOn) {
      const usd = c0 ? this.cvBook(R0, 'split', 'USD', this.cvGet(R0).r) : S;
      const run = (d, inc, pay) => { const k0 = this.state, k1 = this._cv; this.state = Object.assign({}, usd, this.scPick(d), { incomes:inc }); if (c0) this._cv = { s:'$', k:1, X:'USD', sum:false };
        try { if (pay != null) this.state.incomes = inc.concat({ id:'_pay', payout:'monthly', amount:pay - inc.reduce((a, i) => a + (i.payout === 'lump' ? 0 : this.incAmt(i)), 0) }); return this.model(); } finally { this.state = k0; this._cv = k1; } };
      const rough = d => { const q = this.rgSum(rgD(d)); return { has:q.rows.length > 0, q, g:n((rgD(d) || {}).ret) / 100, yrs:this.cnN((rgD(d) || {}).yrs) }; };
      o.cmp = this.cmpVals(S, all, run, rough, d => d.calcAt === 'cn' ? (x => E ? x.en : x.zh)(this.CNC.find(x => x.id === (d.cn || {}).city) || this.CNC[0]) : stN(d.stateId), L, T); o.scWide = o.cmp.wide; }

    /* ---------- 粗算 ---------- */
    const pc = v => base > 0 ? Math.round(v / base * 100) + '%' : '', tot = Math.max(base, g.sp + g.iv, 1), wd = v => 'width:' + (Math.max(0, v) / tot * 100).toFixed(2) + '%;background:';
    const rgSet = fn => this.setIn(s => s.calcAt === 'cn' ? { cn:Object.assign(this.cnDef(), s.cn, { rough:fn((s.cn || {}).rough || {}) }) } : { rough:fn(s.rough || {}) }), RG = rgD(D) || {}, rowSet = (id, k) => e => { const v = e.target.value; rgSet(r => Object.assign({}, r, { rows:(r.rows || []).map(x => x && x.id === id ? Object.assign({}, x, { [k]:v }) : x) })); };
    /* 选了「剩下的」，原来填的数留着，改回每月、每年时接着用；别的一项原来选着的就让出来 */
    const perSet = (id, v) => rgSet(r => Object.assign({}, r, { rows:(r.rows || []).map(x => { const me = !!x && x.id === id; if (!x || !me && !(v === 'rest' && x.rest)) return x; const o = Object.assign({}, x); delete o.rest; return Object.assign(o, !me ? {} : v === 'rest' ? { rest:true } : { per:v }); }) }));
    const rgAdd = kind => then => { const id = this.uid(); rgSet(r => Object.assign({}, r, { rows:(r.rows || []).concat({ id, name:'', amt:'', per:'m', kind }) })); if (typeof then === 'function') then(id); };
    const KC = { spend:'var(--violet)', invest:'var(--green)' }, KL = { spend:T.rgSpend, invest:T.rgInvest };
    const plan = c || dead ? [] : [[L('固定支出','Fixed costs'), this.fixSum(book), 'spend'], [L('日常支出','Everyday spending'), (book.plans || []).reduce((a, p) => a + (p.cat === 'spend' ? n(p.amount) : 0), 0), 'spend'],
      [L('投资','Investing'), (book.plans || []).reduce((a, p) => a + (p.cat === 'invest' ? n(p.amount) : 0), 0), 'invest']].filter(r => r[1] > .005);
    o.rg = { sym:c ? '¥' : '$', has:g.has, none:!g.has,
      rows:g.rows.map(r => { const kind = r.kind === 'invest' ? 'invest' : 'spend', per = r.per === 'y' ? 'y' : 'm', rest = !!r.rest, x = r.id === g.rid ? g.x : 0;
        return { id:r.id, name:r.name || '', shown:r.name || L('未命名','Untitled'), amt:r.amt == null ? '' : r.amt, per, kind, dot:'background:' + KC[kind], fYr:f(rest ? x : this.rgYr(r)), sub:KL[kind] + ' · ' + (rest ? T.rgRest : (per === 'y' ? T.rgPerY : T.rgPerM) + ' ' + f(n(r.amt))),
          rest, typed:!rest, perV:rest ? 'rest' : per, fRest:this.fC(Math.round(x / 12), ''),
          onName:rowSet(r.id, 'name'), onAmt:rowSet(r.id, 'amt'), onPer:e => perSet(r.id, e.target.value), onKind:rowSet(r.id, 'kind'), c1:kind === 'spend' ? 'on' : '', c2:kind === 'invest' ? 'on' : '', p1:!rest && per === 'm' ? 'on' : '', p2:!rest && per === 'y' ? 'on' : '', p3:rest ? 'on' : '',
          setSpend:() => rowSet(r.id, 'kind')({ target:{ value:'spend' } }), setInvest:() => rowSet(r.id, 'kind')({ target:{ value:'invest' } }), setM:() => perSet(r.id, 'm'), setY:() => perSet(r.id, 'y'), setRest:() => perSet(r.id, 'rest'),
          onDel:() => rgSet(q => Object.assign({}, q, { rows:(q.rows || []).filter(x => x && x.id !== r.id) })) }; }),
      addSpend:rgAdd('spend'), addInvest:rgAdd('invest'), canPlan:!g.has && plan.length > 0,
      fromPlan:() => rgSet(r => Object.assign({}, r, { rows:plan.map(p => ({ id:this.uid(), name:p[0], amt:String(Math.round(p[1] * 100) / 100), per:'m', kind:p[2] })) })),
      bar:[[g.sp, KC.spend], [g.iv, KC.invest], [g.left, 'var(--cyan)']].filter(b => b[0] > .005).map(b => ({ st:wd(b[0]) + b[1] })),
      res:[{ k:L('花掉','Spent'), v:f(g.sp), m:f(g.sp / 12), p:pc(g.sp), dot:'background:' + KC.spend, vs:'' }, { k:L('投资','Invested'), v:f(g.iv), m:f(g.iv / 12), p:pc(g.iv), dot:'background:' + KC.invest, vs:'' },
        g.left < -.005 ? { k:L('不够','Short by'), v:f(-g.left), m:f(-g.left / 12), p:'', dot:'background:var(--red)', vs:'color:var(--red)' } : { k:L('剩下现金','Cash left'), v:f(g.left), m:f(g.left / 12), p:pc(g.left), dot:'background:var(--cyan)', vs:'' }],
      fBase:f(base), gainL:c && c.N > 1 ? L('平均每年多出','Up per year, avg') : T.rgGain, fGain:f(g.gain), gainSt:g.gain < -.005 ? 'color:var(--red)' : 'color:var(--green)', gainNote:L('剩下的现金 + 投资 + 进入账户 ','Cash left + invested + into accounts ') + f(A.s.acct),
      yrs:RG.yrs == null ? '' : RG.yrs, ret:RG.ret == null ? '' : RG.ret, onYrs:e => { const v = e.target.value; rgSet(r => Object.assign({}, r, { yrs:v })); }, onRet:e => { const v = e.target.value; rgSet(r => Object.assign({}, r, { ret:v })); },
      hasEnd:g.N > 0, fEnd:f(g.end), endL:g.N + L(' 年后累计',g.N === 1 ? ' year on' : ' years on'), hasGrow:g.N > 0 && Math.abs(g.grow) >= .005, fGrow:f(g.grow), hasUp:Math.abs(g.up) >= .005, fUp:f(g.up) };
    /* 分币种时人民币那一遍的有效税率是 0：照美元那一遍的写，合起来才不会显示成 0 */
    if (!c) return z && !dead ? Object.assign(o, { fEff:(A.s.eff * 100).toFixed(1) + '%' }) : o;

    /* ---------- 中国 ---------- */
    const cnMap = fn => this.setIn(s => { const q = Object.assign(this.cnDef(), s.cn); return { cn:Object.assign(q, fn(q)) }; }), cnSet = p => cnMap(() => p), up = k => e => cnSet({ [k]:e.target.value }), raw = D.cn || {}, v = k => raw[k] == null ? '' : raw[k];
    const c1 = c.y1, city = E ? c.C.en : c.C.zh, bt = v('bonusTax') === 'sep' || v('bonusTax') === 'in' ? v('bonusTax') : 'auto', tOther = c1.mode === 'sep' ? c1.tIn : c1.tSep, dif = tOther - c1.tb;
    const bonusNote = c1.bonus > 0 ? T.cnBonus + L('',': ') + (c1.mode === 'sep' ? T.cnBtSep : T.cnBtIn) + L(' · 个税 ',' · tax ') + FY(c1.tb) + (Math.abs(dif) < .5 ? '' : dif > 0 ? L(' · 比另一种少缴 ',' · saves ') + FY(dif) : L(' · 比另一种多缴 ',' · costs ') + FY(-dif) + L('',' more')) : '';
    /* 股权填美元：输入框里是 rsuUsd 和 rsuFx，rsu 里始终放着折好的人民币，还没更新的设备照它算，数字一样。切币种只换单位，填的数不动 */
    const rsuSet = fn => cnMap(q => { const p = fn(q), m = Object.assign({}, q, p), v = Math.round(n(m.rsuUsd) * n(m.rsuFx) * 100) / 100; return m.rsuCur === 'usd' ? Object.assign(p, { rsu:v > 0 ? String(v) : '' }) : p; });
    const rsuTo = cur => rsuSet(q => (q.rsuCur === 'usd') === (cur === 'usd') ? {} : cur === 'usd' ? { rsuCur:'usd', rsuUsd:q.rsu, rsuFx:q.rsuFx || (n(S.fxr) ? String(S.fxr) : '') } : { rsuCur:'', rsu:q.rsuUsd });
    const noFx = c.usd && c.rsuUsd > 0 && !c.fx, C1 = 'background:var(--sel);color:var(--tx);font-weight:700', C0 = 'color:var(--tx3)';
    const rsuNote = noFx ? T.cnRsu + L('还没算进去，缺汇率',' is not counted yet: no exchange rate') : T.cnRsu + (c.usd || c.rsuN > 1 ? ' ' + (c.usd ? this.fC(c.rsuUsd, '$') + ' × ' + c.fx : FY(c.rsuAll)) + (c.rsuN > 1 ? ' ÷ ' + c.rsuN : '') + ' = ' + FY(c1.rsu) + ' · ' : L('',': ')) + L('单独计税 · 个税 ','taxed separately · tax ') + FY(c1.tR);
    const exNote = T.cnExtra + (c.exN > 1 ? ' ' + FY(c.exAll) + ' ÷ ' + c.exN + ' = ' + FY(c1.extra) + ' · ' : L('',': ')) + L('并入工资 · 个税 ','taxed with pay · tax ') + FY(c1.tEx);
    /* 补贴：没改过名字的按语言显示常见项目的名字，改过（哪怕清空）就用改的 */
    const TX = { w:T.cnTaxW, o:T.cnTaxO, n:T.cnTaxN }, subPut = (id, k, val) => cnMap(q => ({ subs:(q.subs || []).map(x => x && x.id === id ? Object.assign({}, x, { [k]:val }) : x) }));
    const perPut = (id, p) => cnMap(q => ({ subs:(q.subs || []).map(x => { if (!x || x.id !== id) return x; if (this.subPer(x) === p) return x; const y = Object.assign({}, x, { per:p === 'm' ? 'm' : 'y' }); delete y.once; delete y.cnt; delete y.yrs; if (p === 'o') y.once = true; if (p === 's') { y.cnt = '1'; y.yrs = '3'; } return y; }) }));
    const ncPut = (id, on) => cnMap(q => ({ subs:(q.subs || []).map(x => { if (!x || x.id !== id || !x.nc === !on) return x; const y = Object.assign({}, x); delete y.nc; if (on) y.nc = true; return y; }) }));
    const PL = { m:T.rgPerM, y:T.rgPerY, o:T.cnSubOnce }, subAdd = (k, then) => { const p = this.CNS.find(x => x.k === k), id = this.uid(); if (!p) return; cnMap(q => ({ subs:(q.subs || []).concat(Object.assign({ id, k, amt:p.a || '', per:p.p === 'm' ? 'm' : 'y', tax:p.t }, p.p === 'o' ? { once:true } : {}, p.nc ? { nc:true } : {})) })); if (then) then(id); };
    const subs = (Array.isArray(raw.subs) ? raw.subs : []).filter(Boolean).map(r => { const p = this.CNS.find(x => x.k === r.k), per = this.subPer(r), k = per === 's' ? this.cnK(r.cnt, 99) : 1, yn = per === 's' ? this.cnK(r.yrs, 60) : 1, tax = r.tax === 'o' || r.tax === 'n' ? r.tax : 'w', name = r.name != null ? r.name : p ? (E ? p.en : p.zh) : '', put = k => e => subPut(r.id, k, e.target.value), on = b => b ? 'on' : '';
      return { id:r.id, name, shown:name || L('未命名','Untitled'), amt:r.amt == null ? '' : r.amt, per, tax, fYr:FY(n(r.amt) * (per === 'm' ? 12 : k)), sub:(per === 's' ? L('每年 ' + k + ' 笔 ', k + ' × ') + FY(n(r.amt)) + L('，发 ' + yn + ' 年', ' a year for ' + yn + (yn > 1 ? ' years' : ' year')) : PL[per] + ' ' + FY(n(r.amt))) + ' · ' + TX[tax] + (r.nc ? ' · ' + T.cnNc : ''), nc:r.nc ? '1' : '', ncPad:'padding-right:' + (E ? 88 : 60) + 'px', ncSt:'width:' + (E ? 84 : 56) + 'px;' + (r.nc ? 'color:var(--tx);font-weight:600' : 'color:var(--tx3)'), onNc:e => ncPut(r.id, !!e.target.value), h1:on(!r.nc), h2:on(r.nc), setCash:() => ncPut(r.id, false), setNc:() => ncPut(r.id, true),
        multi:per === 's', cnt:r.cnt == null ? '' : r.cnt, yrs:r.yrs == null ? '' : r.yrs, onCnt:put('cnt'), onYrs:put('yrs'), fTot:L('共 ','') + FY(n(r.amt) * k * yn) + L('',' in all'), p4:on(per === 's'), setYrs:() => perPut(r.id, 's'),
        onName:put('name'), onAmt:put('amt'), onPer:e => perPut(r.id, e.target.value), onTax:put('tax'), setM:() => perPut(r.id, 'm'), setY:() => perPut(r.id, 'y'), setOnce:() => perPut(r.id, 'o'), setW:() => subPut(r.id, 'tax', 'w'), setO:() => subPut(r.id, 'tax', 'o'), setN:() => subPut(r.id, 'tax', 'n'),
        p1:on(per === 'm'), p2:on(per === 'y'), p3:on(per === 'o'), x1:on(tax === 'w'), x2:on(tax === 'o'), x3:on(tax === 'n'), onDel:() => cnMap(q => ({ subs:(q.subs || []).filter(x => x && x.id !== r.id) })) }; });
    const row = (k, y, col, b) => ({ k, y:FY(y), m:FY(y / 12), st:b ? 'font-weight:800' : '', vs:(b ? 'font-weight:800;' : '') + (col ? 'color:var(--' + col + ')' : '') });
    o.cn = { city:c.C.id, cities:this.CNC.map(x => ({ id:x.id, name:E ? x.en : x.zh })), onCity:e => cnSet({ city:e.target.value, hfRate:'' }),
      wage:v('wage'), onWage:up('wage'), bonus:v('bonus'), onBonus:up('bonus'), bonusTax:bt, onBonusTax:up('bonusTax'), extra:v('extra'), onExtra:up('extra'),
      exN:c.exN ? String(c.exN) : '', onExN:up('exN'), rsuN:c.rsuN ? String(c.rsuN) : '', onRsuN:up('rsuN'), hasExtra:c.exAll > 0, hasRsu:c.usd ? c.rsuUsd > 0 : c.rsuAll > 0, avg:v('avg'), onAvg:up('avg'),
      nOpts:[{ v:'', t:T.rgPerY }, { v:'1', t:T.cnSubOnce }].concat([2, 3, 4, 5, 6, 7, 8, 9, 10].map(k => ({ v:String(k), t:L('分 ' + k + ' 年', 'Over ' + k + ' yrs') }))),
      rsu:c.usd ? v('rsuUsd') : v('rsu'), onRsu:e => { const x = e.target.value; rsuSet(q => q.rsuCur === 'usd' ? { rsuUsd:x } : { rsu:x }); }, rsuUsd:c.usd, rsuS:c.usd ? '$' : '¥', rsuC1:c.usd ? C0 : C1, rsuC2:c.usd ? C1 : C0, rsuCny:() => rsuTo(''), rsuDol:() => rsuTo('usd'), rsuFlip:() => rsuTo(c.usd ? '' : 'usd'),
      rsuFx:v('rsuFx'), onRsuFx:e => { const x = e.target.value; rsuSet(() => ({ rsuFx:x })); }, fxSt:noFx ? 'border-color:var(--amber)' : '', fxStM:noFx ? 'border-bottom-color:var(--amber)' : '',
      subs, subAdd, onSubAdd:e => subAdd(e.target.value), subNew:[['w', T.cnSubW], ['o', T.cnSubO], ['n', T.cnSubN], ['nc', T.cnNc]].map(g => ({ h:g[1], o:this.CNS.filter(x => g[0] === 'nc' ? x.nc : x.t === g[0] && !x.nc).map(x => ({ k:x.k, t:E ? x.en : x.zh })) })),
      subNote:c.sub > 0 ? (c.N > 1 ? L('平均每年 ','') : L('一年 ','')) + FY(c.sub) + (c.N > 1 ? L('',' a year on average') : L('',' a year')) + L(' · 个税 ',' · tax ') + FY(c.tS) + L(' · 到手 ',' · net ') + FY(c.sub - c.tS - c.nc) + (ncW && L(' · 非现金 ',' · non-cash ') + ncW) : '', subSub:subs.length ? subs.map(r => r.shown).join(L('、',', ')) + ' · ' + FY(c.sub) + L(' / 年',' / yr') : '',
      onceNotes:[c1.bonus > 0 ? 'b' : '', c1.extra > 0 ? 'e' : '', c1.rsu > 0 || noFx ? 'r' : '', rN ? 'u' : ''].filter(Boolean).map(k => ({ k, t:k === 'b' ? bonusNote : k === 'e' ? exNote : k === 'u' ? rN : rsuNote, st:k === 'r' && noFx ? 'color:var(--amber)' : '' })),
      siBase:v('siBase'), onSiBase:up('siBase'), siPh:c.w ? String(Math.round(c.bp)) : '', hfBase:v('hfBase'), onHfBase:up('hfBase'), hfPh:c.w ? String(Math.round(c.bh)) : '', hfRate:v('hfRate'), onHfRate:up('hfRate'), hfRatePh:String(c.C.hr[2]),
      house:v('house') === 'rent' || v('house') === 'loan' ? v('house') : 'none', onHouse:up('house'), kids:v('kids'), onKids:up('kids'), elder:v('elder'), onElder:up('elder'), other:v('other'), onOther:up('other'),
      siNote:L('养老 8% × ','Pension 8% × ') + FY(c.bp) + L(' · 医疗 2% × ',' · medical 2% × ') + FY(c.bm) + (c.C.mx ? ' + ' + FY(c.C.mx) : '') + L(' · 失业 ',' · unemployment ') + c.C.ur + '% × ' + FY(c.bu) + L('，每月共 ',' · ') + FY(c1.si) + L('',' a month'),
      hfNote:L('公积金 ','Housing fund ') + c.hr + '% × ' + FY(c.bh) + ' = ' + FY(c1.hf) + L(' / 月，单位同额',' a month · employer pays the same'),
      dedNote:L('每月扣除 ','Deducted each month: ') + FY(c.spec) + L('，另有基本减除 ¥5,000',' · plus the basic ¥5,000'),
      locNote:city + L(' · 2026 年度缴费基数 · 按中国居民个人计税',' · 2026 contribution bases · taxed as a resident of China'),
      paySub:L('月薪 ','Monthly ') + FY(c.w) + (c1.bonus > 0 ? L(' · 年终奖 ',' · bonus ') + FY(c1.bonus) : '') + (c1.rsu > 0 ? L(' · 股权 ',' · equity ') + FY(c1.rsu) : '') + (c1.extra > 0 ? L(' · 其他 ',' · other ') + FY(c1.extra) : '') + o.raiseTag, siSub:L('社保 ','Insurance ') + FY(c1.si) + L(' · 公积金 ',' · housing fund ') + FY(c1.hf) + L('（每月）',' (monthly)'),
      dedSub:FY(c.spec) + L(' / 月',' / mo'), locSub:T.ctrCN + ' · ' + city,
      rows:[row(L('税前收入 + 单位公积金','Gross + employer housing fund'), c.pkg, 'cyan'), row(L('税前收入','Gross income'), c.gross)].concat(c.sub > 0 ? [Object.assign(row(L('其中补贴','of which allowances'), c.sub), { st:'padding-left:12px;color:var(--tx3)', vs:'font-weight:600;color:var(--tx2)' })] : [], [row(L('养老保险','Pension insurance'), 12 * c.pen), row(L('医疗保险','Medical insurance'), 12 * c.med), row(L('失业保险','Unemployment insurance'), 12 * c.une),
        row(L('住房公积金','Housing fund'), 12 * c.hf, 'violet'), row(L('工资的个税','Income tax on pay'), c.tw, 'red')], c.tS > 0 ? [row(L('补贴的个税','Tax on allowances'), c.tS, 'red')] : [], c.extra > 0 ? [row(L('其他现金收入的个税','Tax on other cash pay'), c.tEx, 'red')] : [], c.bonus > 0 ? [row(L('年终奖的个税','Tax on the bonus'), c.tb, 'red')] : [],
          c.rsu > 0 ? [row(L('股权激励的个税','Tax on equity'), c.tR, 'red')] : [], ncW ? [row(L('非现金的补贴','Non-cash allowances'), c.nc)] : [], [row(T.rowNetCash, c.netY, 'green', true)]),
      effL:L('个税 + 社保占税前','Tax + insurance / gross'),
      months:c.months.map(q => ({ k:'m' + q.k, name:E ? this.MON[q.k - 1] : q.k + ' 月', fTax:FY(q.tax), fNet:FY(q.net), st:'' })).concat(
        [[c.subY, 's', T.cnSubY, c.tSy, c.netSy], [c.subO, 'o', T.cnSubS, c.tSo, c.netSo], [c.extra, 'e', T.cnExtra, c.tEx, c.netE], [c.bonus, 'b', T.cnBonus, c.tb, c.netB], [c.rsu, 'r', T.cnRsu, c.tR, c.netR]].filter(q => q[0] > 0).map(q => ({ k:q[1], name:q[2], fTax:FY(q[3]), fNet:FY(q[4]), st:'font-weight:700' }))) };
    return Object.assign(o, { fNetCashMEst:FY(c.netM), fNetCash:FY(c.netY), fIntoAcct:FY(c.acct), fEff:(c.eff * 100).toFixed(1) + '%',
      netMoNote:c.w ? L('1 月 ','Jan ') + FY(c.months[0].net) + L(' · 12 月 ',' · Dec ') + FY(c.months[11].net) : '',
      netYrNote:c.once > 0 ? L('含一次性收入到手 ','incl. one-offs after tax ') + FY(c.once) : L('均摊 ','avg ') + FY(c.netY / 12) + L(' / 月',' / mo'),
      intoAcctNote:L('公积金 · 个人 ','Housing fund · you ') + FY(12 * c.hf) + L(' ＋ 单位 ',' ＋ employer ') + FY(12 * c.hf) });
  }

  pageVals(slot){
    /* 手机上按键盘、写备注时只有这几样在变，其余计算结果直接沿用，按键才跟手 */
    const S = this.state, W = this._vc = this._vc || {}, C = W[slot], L = { mAmt:1, qNote:1, mImp:1, mDate:1, qBm:1, mToast:1 };
    const B = S.mob && C && Object.keys(S).length === Object.keys(C.S).length && Object.keys(S).every(k => L[k] || S[k] === C.S[k]) ? C.B : this.baseVals();
    W[slot] = S.mob ? { S, B } : null;
    const V = Object.assign({}, B, { qNote:S.qNote || '' });
    return Object.assign(V, this.mobVals(V));
  }
  baseVals(){
    const S = this.state, P = this.props, n = v => this.n(v), F = v => this.fmt(v), M = this.model(), cv = this._cv || { X:'USD' };   /* cv.X：这一遍算的是哪个币种 */
    const mb = !!S.mob, tab = mb ? (S.mTab || 'add') : S.tab || P.startTab || 'dash';
    this._inv = this.invSet();
    const FL = this.fltGet(), FO = FL.out || {}, FI = FL.inc || {}; this._FI = FI;
    const sumOut = ents => ents.reduce((a, e) => a + this.outCnt(e, FO), 0);
    /* 实收按筛选扣掉了借款，对着实收看的图也要按筛选扣掉还款，不然结余会偏少 */
    const rpV = e => this.rpTo(e) == null ? n(e.amount) : this.outCnt(e, { repay:FO.repay });
    const sumIn = (ps, inR) => ps.reduce((a, q) => a + this.incCounted(q, FI, FO), 0) + (inR ? this.offInc(FI, FO, inR) : 0);
    const pjC = inR => this.pjNet(FO, inR);
    const alert = n(P.alertThreshold) || 85;
    const E = S.lang === 'en', L = (a, b) => E ? b : a, T = this.makeT(E);
    const CH = S.cardHide || {}, blk = {};
    ['cards', 'pace'].forEach(k => {
      blk[k] = { s:CH[k] ? 'visibility:hidden' : '', mark:CH[k] ? '' : '✓',
        title:CH[k] ? (E ? 'Show' : '显示') : (E ? 'Hide content' : '隐藏内容'),
        t:() => this.setState(s2 => ({ cardHide:Object.assign({}, s2.cardHide, { [k]:!(s2.cardHide || {})[k] }) })) };
    });
    const TABS = E ? [['dash','① Dashboard'],['income','② Income'],['plan','③ Planning'],['ledger','④ Ledger']]
      : [['dash','① 仪表盘'],['income','② 收入与到手'],['plan','③ 支出规划'],['ledger','④ 记账']];
    /* monthEntries：算在这个月的，本月的数都用它。dayEntries：这个月花出去的，日历用。monthRows：两种都列出来，明细用 */
    const inDay = e => (e.date || '').slice(0, 7) === S.month, monthEntries = S.entries.filter(e => this.bmOf(e) === S.month);
    const dayEntries = S.entries.filter(inDay), monthRows = S.entries.filter(e => inDay(e) || this.bmOf(e) === S.month);
    const actualByEnv = {}, paidByEnv = {}, holdByEnv = {}, cntByEnv = {}; let holdM = 0;
    monthEntries.forEach(e => { const k = this.ek(e), h = this.rbHold(e); actualByEnv[k] = (actualByEnv[k] || 0) + n(e.amount); paidByEnv[k] = (paidByEnv[k] || 0) + this.paidV(e); holdByEnv[k] = (holdByEnv[k] || 0) + h; holdM += h; cntByEnv[k] = (cntByEnv[k] || 0) + 1; });
    /* 额度条上未报销的那一段，和鼠标放上去的提示 */
    const holdOf = (used, hold, lim) => hold > .005 ? { holdStyle:this.holdAt(used, hold, lim), holdTip:T.rbNo + ' ' + F(hold) } : {};
    /* 一次付清的（固定支出、单笔信封）付了多少额度：报销掉的不算支出，但那一笔已经付过了，不是还没付 */
    const fillOf = (used, paid, lim) => Math.max(used, Math.min(paid, lim));
    const actual = monthEntries.reduce((a, e) => a + n(e.amount), 0);
    const fixKey = id => 'fix:' + id;
    const fixLogged = {}, fixPaid = {}; let fixLoggedTotal = 0, fixHold = 0, fixCnt = 0;
    S.fixed.forEach(r => { const v = actualByEnv[fixKey(r.id)] || 0; fixLogged[r.id] = v; fixPaid[r.id] = paidByEnv[fixKey(r.id)] || 0; fixLoggedTotal += v; fixHold += holdByEnv[fixKey(r.id)] || 0;
      fixCnt += cntByEnv[fixKey(r.id)] || 0; });
    const fixIsDone = r => { const ti = this.fixTerm(r, S.month); return ti.term > 0 && ti.done && !(fixPaid[r.id] > 0); };
    const fixDone = S.fixed.filter(fixIsDone);
    const outMonth = actual;
    const pA = r => this.pAmt(r, S.month), planTotal = S.plans.reduce((a, r) => a + pA(r), 0);
    const dispM = M.netM - M.fixedM;
    const days = this.daysIn(S.month);
    const today = new Date();
    const isCur = this.ym(today) === S.month;
    const dayNow = isCur ? today.getDate() : days;
    const pacePct = dayNow / days;
    const monthPays = (S.pays || []).filter(q => (q.date || '').slice(0, 7) === S.month);
    const payF = M.payM, outF = outMonth, incF = S.inView === 'est' ? M.netCashM : payF, cM = 0;
    if (cv.X === 'USD' || cv.sum) this._fxCtx = { month:S.month, isCur, pacePct, inc:incF };

    /* plans */
    let rem = dispM;
    const loansBy = ((this._R || S).pays || []).filter(q => q.type === 'loan').sort((a, b) => (a.date || '').localeCompare(b.date || ''));
    const loanDue = q => { const d = this.dueO(q); return d > .005 ? L('待还 ','Due ') + this.fC(d, this.cs(q)) : L('已结清','Settled'); };
    const rpL = S.plans.some(r => r.cat === 'repay') ? this.rpLoans() : [], planSegs = [], plans = S.plans.map(r => {
      const amt = pA(r), o = this.og(r), rq = this.rowLoan(r), done = this.rpDone(r, S.month), lo = r.cat !== 'repay' ? [] : loansBy.filter(q => q === rq || rpL.indexOf(q) >= 0).map(q => ({ id:q.id, name:this.loanNm(q) + ' · ' + (q === rq ? this.fR(q) : loanDue(q)) }));
      const lk = !!rq && !done, cut = lk ? this.rpCut(o, S.month) : 0, left = lk ? this.rpLeft(o, S.month) : null, use = this.pAmt(o, S.month), leftV = left == null ? '' : this.fC(left, this.cs(rq));   /* 按原来的那一行算，分币种时两边一样 */
      rem -= amt;
      planSegs.push({ style:'width:' + Math.max(0, amt / Math.max(dispM, planTotal, 1) * 100) + '%;background:' + this.CAT[r.cat] });
      return Object.assign({}, r, this.rowH('plans', r),
        { amount:this.og(r).amount, isSave:r.cat === 'save', goal:r.goal || '', onCat:e => this.setCat(r.id, e.target.value),
          isRep:lo.length > 0, loan:rq ? rq.id : '', loanOpts:lo, onLoan:e => this.setPlan(r.id, { loan:e.target.value, loanAmt:'' }),
          lk, loanAmt:o.loanAmt == null ? '' : o.loanAmt, loanPh:cut ? String(Math.round(cut * 100) / 100) : '', loanSt:n(o.loanAmt) > n(o.amount) ? 'color:var(--red)' : '', loanLeftV:leftV, loanLeft:leftV && T.envLoanLeft + ' ' + leftV,
          /* 信封的金额还空着就先填「扣多少」：信封跟着填 */
          onLoanF:() => { this._lkNew = n(o.amount) ? null : r.id; }, onLoanAmt:e => { const v = e.target.value; this.setPlan(r.id, this._lkNew === r.id ? { loanAmt:v, amount:v } : { loanAmt:v }); },
          ph:r.cat === 'repay' ? this.rowNm(Object.assign({}, r, { name:'' })) : T.envPh, done, use, amtSt:use < n(o.amount) - .005 ? 'color:var(--tx4)' : '',
          onGoal:e => this.upd('plans', r.id, 'goal', e.target.value),
          modeLabel:r.once ? '1×' : '∿',
          modeTitle:r.once ? L('单笔','Single') : L('多笔','Multiple'),
          modeStyle:'position:absolute;right:4px;top:50%;transform:translateY(-50%);width:22px;height:20px;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;line-height:1;border-radius:5px;border:1px solid ' + (r.once ? 'var(--focus);color:var(--tx);background:rgba(90,162,255,.14)' : 'var(--line);color:var(--tx3)'),
          toggleMode:() => this.setOnce(r, !r.once),
          tipShow:!!(S.modeTip && S.modeTip.id === r.id),
          tipPos:S.modeTip && S.modeTip.id === r.id ? ('position:fixed;left:' + S.modeTip.left + 'px;' + (S.modeTip.up ? 'bottom:' + S.modeTip.bottom + 'px;' : 'top:' + S.modeTip.top + 'px;')) : 'display:none;',
          tipOn:ev => { const b = ev.currentTarget.getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight, up = b.top > 130;
            this.setState({ modeTip:{ id:r.id, left:Math.round(Math.max(8, Math.min(W - 80, b.left - 10))), top:Math.round(b.bottom + 6), bottom:Math.round(H - b.top + 6), up } }); },
          tipOff:() => this.setState({ modeTip:null }),
          tipHead:r.once ? L('单笔','Single') : L('多笔','Multiple'),

          remLabel:done || L('剩 ','left ') + F(rem), remStyle:'color:' + (!done && rem < 0 ? 'var(--red)' : 'var(--tx3)') });
    });
    const repayM = S.plans.reduce((a, r) => a + (r.cat === 'repay' ? pA(r) : 0), 0);
    const splitReal = Math.max(dispM, planTotal) > 0, splitBase = Math.max(dispM, planTotal, 1);
    if (rem > 0) planSegs.push({ style:'width:' + Math.min(100, rem / splitBase * 100) + '%;background:rgba(45,212,167,.22)' });
    const fixReal = M.netM > 0, fixBase = Math.max(M.netM, 1);
    const fixSplit = [
      { name:L('固定支出','Fixed costs'), v:M.fixedM, color:'var(--amber)' },
      { name:dispM < 0 ? L('超支','Over') : L('剩余可支配','Disposable left'), v:Math.abs(dispM), color:dispM < 0 ? 'var(--pink)' : 'var(--blue)' },
    ].filter(d => d.v > 0 && (fixReal || d.color === 'var(--amber)')).map(d => ({ name:d.name, color:d.color, fAmt:F(d.v),
      pct:fixReal ? (d.v / fixBase * 100).toFixed(0) + '%' : '—',
      style:'width:' + (fixReal ? Math.min(100, d.v / fixBase * 100) : 100) + '%;background:' + d.color }));
    const envSplit = [
      { name:L('消费','Spending'), v:S.plans.filter(r => r.cat === 'spend').reduce((a, r) => a + n(r.amount), 0), color:'var(--violet)' },
      { name:L('还款','Repayments'), v:repayM, color:this.CAT.repay },
      { name:L('储蓄','Saving'), v:S.plans.filter(r => r.cat === 'save').reduce((a, r) => a + n(r.amount), 0), color:'var(--cyan)' },
      { name:L('投资','Investing'), v:S.plans.filter(r => r.cat === 'invest').reduce((a, r) => a + n(r.amount), 0), color:'var(--green)' },
      { name:rem < 0 ? L('超配','Over-allocated') : L('自由支配','Unallocated'), v:Math.abs(rem), color:rem < 0 ? 'var(--pink)' : 'var(--lineH)' },
    ].filter(d => d.v > 0).map(d => ({ name:d.name, color:d.color, fAmt:F(d.v),
      pct:splitReal ? (d.v / splitBase * 100).toFixed(0) + '%' : '—',
      style:'width:' + (splitReal ? Math.min(100, d.v / splitBase * 100) : 100) + '%;background:' + d.color }));

    /* lump pools */
    /* 按到账那个月的税表算；每年重复的看这个月起的下一次 */
    const lumpSee = i => { const w = this.lumpMonth(i), d = this.monIdx(S.month) - this.monIdx(w); return M.lumpAt(i.id, i.rep === 'yr' && d > 0 ? this.addMon(w, Math.ceil(d / 12) * 12) : w); };
    const lumpPools = S.incomes.filter(i => i.payout === 'lump').map(i => {
      const lt = lumpSee(i) || { amt:n(i.amount), tax:0, net:n(i.amount), rate:0, fed:0, state:0, fica:0 };
      const net = lt.net;
      const rows = S.lumps.filter(l => l.src === i.id);
      let r2 = net; const segs = [];
      const out = rows.map(l => {
        r2 -= n(l.amount);
        return Object.assign({}, l, this.rowH('lumps', l),
          { amount:this.og(l).amount, remLabel:L('剩 ','left ') + F(r2), remStyle:'color:' + (r2 < 0 ? 'var(--red)' : 'var(--tx3)') });
      });
      const pBase = Math.max(net, rows.reduce((a, l) => a + n(l.amount), 0), 1);
      [ { name:L('消费','Spending'), v:rows.filter(l => l.cat === 'spend').reduce((a, l) => a + n(l.amount), 0), color:'var(--violet)' },
        { name:L('还款','Repayments'), v:rows.filter(l => l.cat === 'repay').reduce((a, l) => a + n(l.amount), 0), color:this.CAT.repay },
        { name:L('储蓄','Saving'), v:rows.filter(l => l.cat === 'save').reduce((a, l) => a + n(l.amount), 0), color:'var(--cyan)' },
        { name:L('投资','Investing'), v:rows.filter(l => l.cat === 'invest').reduce((a, l) => a + n(l.amount), 0), color:'var(--green)' },
        { name:r2 < 0 ? L('超配','Over-allocated') : L('待分配','To allocate'), v:Math.abs(r2), color:r2 < 0 ? 'var(--pink)' : 'var(--lineH)' },
      ].filter(d => d.v > 0).forEach(d => segs.push({ name:d.name, color:d.color, fAmt:F(d.v),
        pct:(d.v / pBase * 100).toFixed(0) + '%',
        style:'width:' + (d.v / pBase * 100) + '%;background:' + d.color }));
      return { id:i.id, title:(i.name || L('单笔入账',' One-off')) + L(' · 到账后规划',' · plan after it lands'), fNet:F(net), rows:out, segs,
               when:this.lumpMonth(i), whenLocked:!!i.payRef,
               onWhen:e => this.upd('incomes', i.id, 'when', e.target.value),
               repLabel:i.rep === 'yr' ? L('每年','Yearly') : L('一次性','One-off'),
               repStyle:i.rep === 'yr' ? 'border:1px solid var(--blue);color:var(--blue)' : 'border:1px solid var(--line);color:var(--tx3)',
               repTitle:i.payRef ? L('已绑定实收，月份取实收日期','Bound to actual pay — month comes from the paycheck date')
                 : i.rep === 'yr' ? L('每年这个月重复一次（年终奖、RSU vest）· 点击改为一次性','Repeats this month every year (annual bonus, RSU vest) · click for one-off')
                 : L('只在这个月到账一次 · 点击改为每年重复','Lands once in this month · click to repeat yearly'),
               onRep:() => this.setState(s => ({ incomes:s.incomes.map(x => x.id === i.id
                 ? Object.assign({}, x, { rep:x.rep === 'yr' ? 'once' : 'yr', when:x.when || this.lumpMonth(x) }) : x), carryFrom:null })),
               taxNote:lt.net_basis
                 ? (T.lmFromPay + L(' · 到账 ',' · received ') + F(lt.amt) + L(' · 已是税后，不再计税',' · already after tax'))
                 : L('税前 ','Gross ') + F(lt.amt) + L(' − 税 ',' − tax ') + F(lt.tax) + L(' = 到手 ',' = net ') + F(lt.net)
                 + L('　边际 ','　marginal ') + (lt.rate * 100).toFixed(1) + L('% ＝ 联邦 ','% ＝ federal ') + (lt.amt > 0 ? (lt.fed / lt.amt * 100).toFixed(1) : '0') + '%'
                 + L(' ＋ 州 ',' ＋ state ') + (lt.amt > 0 ? (lt.state / lt.amt * 100).toFixed(2) : '0') + '%'
                 + (M.stat.fica ? L(' ＋ FICA ',' ＋ FICA ') + (lt.amt > 0 ? (lt.fica / lt.amt * 100).toFixed(2) : '0') + '%' : L('（FICA 豁免）',' (FICA exempt)')),
               fFlex:Math.abs(r2) < 0.5 ? L('已分配完','Fully allocated') : r2 < 0 ? L('超配 ','Over ') + F(-r2) : F(r2),
               flexLabel:Math.abs(r2) < 0.5 ? L('分配状态','Allocation') : r2 < 0 ? L('超出可分配','Over available') : L('待分配','To allocate'),
               flexStyle:'color:' + (Math.abs(r2) < 0.5 ? 'var(--green)' : r2 < 0 ? 'var(--red)' : 'var(--blue)'),
               addRow:() => this.setState(s => ({ lumps:s.lumps.concat({ id:this.uid(), src:i.id, name:'', amount:'', cat:'spend' }), carryFrom:null })),
               onDel:() => this.setState(s => ({ incomes:s.incomes.filter(x => x.id !== i.id),
                 lumps:s.lumps.filter(l => l.src !== i.id), carryFrom:null })) };
    });

    /* envelopes vs actual */
    const fixOpen = mb ? !!(S.mOpen || {}).fixh : S.fixOpen !== false;
    /* 还款有自己的信封，就当成选中那个信封；从跨期实际点进来的（selRange）不换 */
    const selRng0 = !!(S.selCat && S.selRange && S.selRange.k === S.selCat && S.selRange.from && S.selRange.to), selCat = !S.selCat ? null : selRng0 ? S.selCat : this.ekAt(S.selCat, S.month);

    /* ---------- 项目 ---------- */
    const projs = S.projects || [];
    const PJPAL = ['var(--orange)', 'var(--cyan)', 'var(--gold)', 'var(--rose)', 'var(--violet2)', 'var(--teal)'];
    const grp = k => { const q = this.pjParse(k); return q ? 'pj:' + q.pid : k; };
    const pjColor = {}; projs.forEach((p, i) => { pjColor[p.id] = PJPAL[i % PJPAL.length]; });
    const pjUsed = {}, pjSubUsed = {}, pjCnt = {}, pjHold = {}, pjSubHold = {};
    S.entries.forEach(en => { const q = this.pjParse(en.env); if (!q) return;
      const v = n(en.amount), h = this.rbHold(en);
      pjUsed[q.pid] = (pjUsed[q.pid] || 0) + v; pjHold[q.pid] = (pjHold[q.pid] || 0) + h;
      pjCnt[q.pid] = (pjCnt[q.pid] || 0) + 1;
      const sk = q.pid + '|' + (q.sid || '');
      pjSubUsed[sk] = (pjSubUsed[sk] || 0) + v; pjSubHold[sk] = (pjSubHold[sk] || 0) + h; });
    const todayISO = this.isoLocal();
    const pjStat = p => p.closed ? L('已结项','Closed') : (p.start && todayISO < p.start) ? L('未开始','Upcoming') : (p.end && todayISO > p.end) ? L('已结束','Finished') : L('进行中','Active');
    const pjRange = p => (p.start ? p.start.slice(5).replace('-', '/') : '—') + ' – ' + (p.end ? p.end.slice(5).replace('-', '/') : '—');
    const pjIn = (p, d) => !!d && (!p.start || d >= p.start) && (!p.end || d <= p.end);
    /* 自己花超了是红的；只是未报销的把额度占满了，是黄的 */
    const leftCol = v => v < -.005 ? 'var(--amber)' : 'var(--tx2)';
    const envLeft = r => { const k = r.id; return this.remOf(pA(r), r.once || r.cat === 'repay', actualByEnv[k] || 0, paidByEnv[k] || 0, holdByEnv[k] || 0); };
    /* 已经还清、这个月也没再还的还款信封不列 */
    const envRows = S.plans.filter(r => cntByEnv[r.id] || !this.rpDone(r, S.month)).map(r => {
      const lim = pA(r), used = actualByEnv[r.id] || 0, isRp = r.cat === 'repay', one = r.once || isRp, fill = one ? fillOf(used, paidByEnv[r.id] || 0, lim) : used, left = envLeft(r);
      const pct = lim > 0 ? used / lim * 100 : (used > 0 ? 100 : 0);
      const paid = one && lim > 0 && fill >= lim - 0.005 && fill <= lim + 0.005;
      const over = lim - used < -0.005;
      /* 「确认」：任何已有支出、显示彩色的信封都可以确认，确认后变灰；之后有新支出（已用超过确认时的金额）会恢复颜色 */
      const ackable = used > 0.005 && !paid;
      /* 确认记在当月（ackMon）：信封复制到下个月时不会带着「已确认」过去；旧数据没有 ackMon 的只认超支确认 */
      const acked = ackable && r.overAck != null && used <= n(r.overAck) + 0.005 && (r.ackMon === S.month || (r.ackMon == null && over));
      const setAck = v => ev => { ev.stopPropagation(); this.setState(s => ({ plans:s.plans.map(x => x.id === r.id ? Object.assign({}, x, { overAck:v, ackMon:s.month }) : x) })); };
      const col = acked ? 'rgba(143,161,189,.38)' : pct > 100.05 ? 'var(--red)' : one ? (paid ? 'rgba(143,161,189,.38)' : this.CAT[r.cat]) : pct > alert ? 'var(--amber)' : this.CAT[r.cat];
      const on = selCat === r.id;
      return { kind:'env', key:r.id, rn:paid ? null : left, name:this.rowNm(r), usedLabel:F(used) + ' / ' + F(lim), ...holdOf(used, holdByEnv[r.id] || 0, lim),
        onceTag:one ? (paid ? L('已付清','Paid') : fill > 0 && fill < lim ? L('部分','Partial') : r.once ? L('单笔','Single') : '') : '',
        cntLabel:cntByEnv[r.id] ? cntByEnv[r.id] + L(' 笔','') : '',
        fillStyle:'position:absolute;left:0;top:0;bottom:0;width:' + this.barW(used, holdByEnv[r.id] || 0, lim) + '%;background:' + col,
        showPace:!one,
        paceStyle:'position:absolute;top:0;bottom:0;left:' + (pacePct * 100).toFixed(1) + '%;width:2px;background:var(--pace)',
        remLabel:paid ? '✓' : F(left),
        remStyle:'color:' + (acked ? 'var(--tx3)' : over ? 'var(--red)' : paid ? 'var(--tx3)' : leftCol(left)),
        ackBtn:ackable && !acked ? L('确认','OK') : '',
        ackTip:L('确认后变灰显示；有新支出会恢复颜色','Mark as seen (turns grey); colour returns on new spending'),
        onAck:setAck(Math.round(used * 100) / 100),
        nameStyle:r.name || isRp ? '' : 'color:var(--tx3);font-weight:400;font-style:italic;',
        rowStyle:'cursor:pointer;border-radius:7px;border-left-color:' + (on ? 'var(--blue);background:rgba(90,162,255,.14)' : 'transparent'),
        nameStyle2:on ? 'color:var(--tx)' : '',
        onRow:() => this.setState(s => ({ selCat:s.selCat === r.id ? null : r.id, selDay:null, rbF:null })) };
    });
    const freeUsed = actualByEnv['other'] || 0;
    if (freeUsed > 0 || cntByEnv['other']) {
      const onU = selCat === 'other';
      envRows.push({ kind:'other', key:'other', name:L('未分类','Uncategorized'), usedLabel:F(freeUsed),
        cntLabel:cntByEnv['other'] ? cntByEnv['other'] + L(' 笔','') : '',
        fillStyle:'position:absolute;left:0;top:0;bottom:0;width:100%;background:repeating-linear-gradient(135deg,rgba(143,161,189,.32) 0 6px,rgba(143,161,189,.14) 6px 12px)',
        paceStyle:'',
        remLabel:L('待归类 ›','Sort ›'), remStyle:'color:var(--amber)',
        nameStyle:'color:var(--tx2)', nameStyle2:onU ? 'color:var(--tx)' : '',
        rowStyle:'cursor:pointer;border-radius:7px;border-left-color:' + (onU ? 'var(--blue);background:rgba(90,162,255,.14)' : 'transparent'),
        onRow:() => this.setState(s => ({ selCat:s.selCat === 'other' ? null : 'other', selDay:null, rbF:null })) });
    }
    { const ks = Object.keys(cntByEnv).filter(k => this.rpId(k) != null), sum = o => ks.reduce((a, k) => a + (o[k] || 0), 0), onR = this.rpId(selCat) != null;
      if (ks.length) envRows.push({ kind:'rep', key:'repay', name:L('还款','Repayments'), usedLabel:F(sum(actualByEnv)), cntLabel:sum(cntByEnv) + L(' 笔',''),
        fillStyle:'position:absolute;left:0;top:0;bottom:0;width:100%;background:var(--rep);opacity:.45', paceStyle:'', remLabel:'', remStyle:'', nameStyle:'color:var(--tx2)', nameStyle2:onR ? 'color:var(--tx)' : '',
        rowStyle:'cursor:pointer;border-radius:7px;border-left-color:' + (onR ? 'var(--blue);background:rgba(90,162,255,.14)' : 'transparent'),
        onRow:() => this.setState(s => ({ selCat:this.rpId(s.selCat) != null ? null : 'repay', selDay:null, rbF:null })) }); }
    const GRP = 'border-left:2px solid ';
    const pjOpenMap = S.pjOpen || {};
    const pjLive = projs.filter(p => !p.closed), pjShut = projs.filter(p => p.closed);
    const ackOf = (o, used, lim, save) => {
      const over = lim > 0 ? lim - used < -0.005 : false;
      const acked = over && o.overAck != null && used <= n(o.overAck) + 0.005;
      return { over, acked, ackBtn:over && !acked ? L('确认','OK') : '',
        ackTip:L('确认超支，变灰显示；有新支出会再次变红','Acknowledge overspend; turns red again on new spending'),
        onAck:ev => { ev.stopPropagation(); save(Math.round(used * 100) / 100); } };
    };
    const savePj = (pid, sid) => v => this.setState(s => ({ projects:s.projects.map(x => x.id !== pid ? x
      : sid == null ? Object.assign({}, x, { overAck:v })
      : Object.assign({}, x, { subs:(x.subs || []).map(y => y.id === sid ? Object.assign({}, y, { overAck:v }) : y) })) }));
    pjLive.forEach(p => {
      const bud = n(p.budget), used = pjUsed[p.id] || 0, hold = pjHold[p.id] || 0, left = this.remOf(bud, false, used, 0, hold);
      const open = !mb && pjOpenMap[p.id] !== false;   /* 手机版点项目是看明细，不在列表里展开 */
      const pct = bud > 0 ? used / bud * 100 : (used > 0 ? 100 : 0);
      const pa = ackOf(p, used, bud, savePj(p.id));
      envRows.push({ kind:'pj', key:'pj:' + p.id, rn:bud > 0 ? left : null, name:p.name || L('项目','Project'), caret:'', caretStyle:'display:none', ...holdOf(used, hold, bud),
        ackBtn:pa.ackBtn, ackTip:pa.ackTip, onAck:pa.onAck,
        cntLabel:(pjCnt[p.id] || 0) + L(' 笔',''),
        usedLabel:F(used) + ' / ' + F(bud),
        fillStyle:'position:absolute;left:0;top:0;bottom:0;width:' + this.barW(used, hold, bud) + '%;background:' + (pa.acked ? 'rgba(143,161,189,.38)' : pct > 100 ? 'var(--red)' : 'rgba(143,161,189,.42)'),
        paceStyle:'', remLabel:F(left) + '  ' + (open ? '▾' : '▸'),
        remStyle:'color:' + (pa.acked ? 'var(--tx3)' : bud - used < 0 ? 'var(--red)' : leftCol(left)),
        nameStyle:'color:var(--tx2)', nameStyle2:'',
        rowStyle:GRP + 'rgba(143,161,189,.4);background:rgba(143,161,189,.05);cursor:pointer;border-bottom:'
          + (open ? 'none' : '1px solid var(--line2)') + ';border-radius:8px 8px ' + (open ? '0 0' : '8px 8px'),
        onRow:() => this.setState(s => ({ pjOpen:Object.assign({}, s.pjOpen, { [p.id]:!(((s.pjOpen || {})[p.id]) !== false) }) })) });
      if (!open) return;
      const subs = (p.subs || []).map(sb => ({ id:sb.id, src:sb, name:sb.name || L('子项','Sub-item'), lim:n(sb.amount), used:pjSubUsed[p.id + '|' + sb.id] || 0, hold:pjSubHold[p.id + '|' + sb.id] || 0 }));
      const un = pjSubUsed[p.id + '|'] || 0, unH = pjSubHold[p.id + '|'] || 0;
      if (un > 0 || unH > 0) subs.push({ id:'', name:L('杂费','Misc'), lim:0, used:un, hold:unH });
      subs.forEach((r, i) => {
        const last = i === subs.length - 1, key = this.pjKey(p.id, r.id), on = selCat === key;
        const pc = r.lim > 0 ? r.used / r.lim * 100 : (r.used > 0 ? 100 : 0), left = this.remOf(r.lim, false, r.used, 0, r.hold);
        const sa = r.src ? ackOf(r.src, r.used, r.lim, savePj(p.id, r.id)) : { acked:false, ackBtn:'' };
        envRows.push({ name:r.name, usedLabel:F(r.used) + (r.lim > 0 ? ' / ' + F(r.lim) : ''), cntLabel:'', ...holdOf(r.used, r.hold, r.lim),
          ackBtn:sa.ackBtn, ackTip:sa.ackTip, onAck:sa.onAck,
          fillStyle:'position:absolute;left:0;top:0;bottom:0;width:' + this.barW(r.used, r.hold, r.lim) + '%;background:' + (sa.acked ? 'rgba(143,161,189,.38)' : pc > 100 ? 'var(--red)' : 'rgba(143,161,189,.2)'),
          paceStyle:'', remLabel:r.lim > 0 ? F(left) : '',
          remStyle:'color:' + (sa.acked ? 'var(--tx3)' : r.lim > 0 && r.lim - r.used < 0 ? 'var(--red)' : r.lim > 0 ? leftCol(left) : 'var(--tx2)'),
          nameStyle:'color:var(--tx2);font-weight:500;padding-left:13px', nameStyle2:on ? 'color:var(--tx)' : '',
          rowStyle:GRP + 'rgba(143,161,189,.2);background:' + (on ? 'rgba(90,162,255,.14)' : 'rgba(143,161,189,.03)')
            + ';padding-top:5px;padding-bottom:5px;cursor:pointer;border-bottom:'
            + (last ? '1px solid var(--line2)' : 'none') + (last ? ';border-radius:0 0 8px 8px' : ''),
          onRow:() => this.setState(s => ({ selCat:s.selCat === key ? null : key, selDay:null, rbF:null })) });
      });
    });
    if (pjShut.length){
      const arcOpen = mb ? !!(S.mOpen || {}).arch : !!S.pjArcOpen;
      const arcUsed = pjShut.reduce((a, p) => a + (pjUsed[p.id] || 0), 0), arcHold = pjShut.reduce((a, p) => a + (pjHold[p.id] || 0), 0);
      const arcBud = pjShut.reduce((a, p) => a + n(p.budget), 0);
      const arcCnt = pjShut.reduce((a, p) => a + (pjCnt[p.id] || 0), 0);
      envRows.push({ kind:'arch', name:L('已结项','Closed'), caret:'', caretStyle:'display:none',
        cntLabel:pjShut.length + L(' 个','') + (arcCnt ? ' · ' + arcCnt + L(' 笔','') : ''),
        usedLabel:F(arcUsed) + ' / ' + F(arcBud), ...holdOf(arcUsed, arcHold, arcBud),
        fillStyle:'position:absolute;left:0;top:0;bottom:0;width:' + this.barW(arcUsed, arcHold, arcBud) + '%;background:rgba(143,161,189,.22)',
        paceStyle:'', remLabel:arcOpen ? '▾' : '▸', remStyle:'color:var(--tx4);font-size:11px',
        nameStyle:'color:var(--tx3)', nameStyle2:'',
        rowStyle:GRP + 'rgba(143,161,189,.22);background:rgba(143,161,189,.03);cursor:pointer;border-bottom:'
          + (arcOpen ? 'none' : '1px solid var(--line2)') + ';border-radius:8px 8px ' + (arcOpen ? '0 0' : '8px 8px'),
        onRow:() => this.setState(s => ({ pjArcOpen:!s.pjArcOpen })) });
      if (arcOpen) pjShut.forEach((p, i) => {
        const bud = n(p.budget), used = pjUsed[p.id] || 0, hold = pjHold[p.id] || 0, left = this.remOf(bud, false, used, 0, hold), last = i === pjShut.length - 1;
        const key = 'pj:' + p.id, on = selCat === key;
        envRows.push({ kind:'arc', key, rn:bud > 0 ? left : null, name:p.name || L('项目','Project'), cntLabel:(pjCnt[p.id] || 0) + L(' 笔',''),
          usedLabel:F(used) + ' / ' + F(bud), ...holdOf(used, hold, bud),
          fillStyle:'position:absolute;left:0;top:0;bottom:0;width:' + this.barW(used, hold, bud) + '%;background:rgba(143,161,189,.2)',
          paceStyle:'', remLabel:F(left), remStyle:'color:var(--tx4)',
          nameStyle:'color:var(--tx3);font-weight:500;padding-left:13px', nameStyle2:on ? 'color:var(--tx)' : '',
          rowStyle:GRP + 'rgba(143,161,189,.2);background:' + (on ? 'var(--sel3)' : 'rgba(143,161,189,.03)')
            + ';padding-top:5px;padding-bottom:5px;cursor:pointer;border-bottom:'
            + (last ? '1px solid var(--line2)' : 'none') + (last ? ';border-radius:0 0 8px 8px' : ''),
          onRow:() => this.setState(s => ({ selCat:s.selCat === key ? null : key, selDay:null, rbF:null })) });
      });
    }
    const fixLive = S.fixed.filter(r => this.fixAmt(r, S.month) > 0 || (fixPaid[r.id] || 0) > 0);
    const fixPct = M.fixedM > 0 ? fixLoggedTotal / M.fixedM * 100 : (fixLoggedTotal > 0 ? 100 : 0);
    envRows.push({ kind:'fixh', name:L('固定支出','Fixed costs'), usedLabel:F(fixLoggedTotal) + ' / ' + F(M.fixedM), ...holdOf(fixLoggedTotal, fixHold, M.fixedM),
      cntLabel:fixLive.length + L(' 项',' items') + (fixCnt ? ' · ' + fixCnt + L(' 笔','') : ''),
      fillStyle:'position:absolute;left:0;top:0;bottom:0;width:' + this.barW(fixLoggedTotal, fixHold, M.fixedM) + '%;background:' + (fixPct > 100 ? 'var(--red)' : 'rgba(143,161,189,.42)'),
      paceStyle:'', remLabel:fixOpen ? '▾' : '▸', remStyle:'color:var(--tx3);font-size:11px',
      nameStyle:'color:var(--tx2)', nameStyle2:'',
      rowStyle:GRP + 'rgba(143,161,189,.4);background:rgba(143,161,189,.05);border-bottom:'
        + (fixOpen ? 'none' : '1px solid var(--line2)') + ';border-radius:8px 8px '
        + (fixOpen ? '0 0' : '8px 8px') + ';cursor:pointer',
      onRow:() => this.setState(s => ({ fixOpen:s.fixOpen === false })) });
    const fixAckOf = r => { const v = this.fixAmt(r, S.month), used = fixLogged[r.id] || 0, mk = S.month;
      const o = { overAck:(r.overAck || {})[mk] };
      return ackOf(o, used, v, val => this.setState(s => ({ fixed:s.fixed.map(x => x.id === r.id ? Object.assign({}, x, { overAck:Object.assign({}, x.overAck, { [mk]:val }) }) : x) }))); };
    const fixAllAcked = fixLive.some(r => fixAckOf(r).over) && fixLive.every(r => { const a = fixAckOf(r); return !a.over || a.acked; });
    if (fixAllAcked && fixPct > 100) { const g = envRows[envRows.length - 1]; g.fillStyle = g.fillStyle.replace('background:var(--red)', 'background:rgba(143,161,189,.42)'); }
    if (fixOpen) fixLive.forEach((r, i) => {
      const v = this.fixAmt(r, S.month), last = i === fixLive.length - 1;
      const used = fixLogged[r.id] || 0, pd = fixPaid[r.id] || 0, left = this.remOf(v, true, used, pd), fpc = v > 0 ? used / v * 100 : (used > 0 ? 100 : 0);
      const onF = selCat === fixKey(r.id), fa = fixAckOf(r);
      envRows.push({ kind:'fix', key:fixKey(r.id), rn:pd > 0 ? left : null, name:r.name || L('固定项','Fixed item'), usedLabel:F(used) + ' / ' + F(v), cntLabel:'', ...holdOf(used, holdByEnv[fixKey(r.id)] || 0, v),
        ackBtn:fa.ackBtn, ackTip:fa.ackTip, onAck:fa.onAck,
        fillStyle:'position:absolute;left:0;top:0;bottom:0;width:' + this.barW(used, holdByEnv[fixKey(r.id)] || 0, v) + '%;background:' + (fa.acked ? 'rgba(143,161,189,.2)' : fpc > 100 ? 'rgba(255,107,107,.35)' : 'rgba(143,161,189,.2)'),
        paceStyle:'',
        remLabel:pd > 0 ? F(left) : L('未记','—'),
        remStyle:'color:' + (fa.acked ? 'var(--tx3)' : used > v + 0.5 ? 'var(--red)' : pd > 0 ? 'var(--tx3)' : 'var(--tx4)'),
        onRow:() => this.setState(s => ({ selCat:s.selCat === fixKey(r.id) ? null : fixKey(r.id), selDay:null, rbF:null })),
        nameStyle:'color:var(--tx2);font-weight:500;padding-left:13px', nameStyle2:'',
        rowStyle:GRP + 'rgba(143,161,189,.2);background:' + (onF ? 'var(--sel3)' : 'rgba(143,161,189,.03)') + ';padding-top:5px;padding-bottom:5px;cursor:pointer;border-bottom:'
          + (last ? '1px solid var(--line2)' : 'none') + (last ? ';border-radius:0 0 8px 8px' : '') });
    });
    envRows.forEach(r => { if (r.caret == null){ r.caret = ''; r.caretStyle = 'display:none'; } });

    /* 每行一个固定的名字，两个币种的结果按它对上 */
    { let pk = ''; envRows.forEach(r => { if (r.kind) pk = r.kind + ':' + (r.key || ''); r.rk = r.kind ? pk : pk + '>' + r.name; }); }
    /* 本月流水：日历热力图 + 下钻 */
    const PAL = ['var(--blue)', 'var(--violet)', 'var(--green)', 'var(--amber)', 'var(--rose)', 'var(--cyan)', 'var(--gold)', 'var(--tx2)'];
    const envColor = { other:'var(--tx3)' };
    S.fixed.forEach(r => { envColor['fix:' + r.id] = 'var(--amber)'; });
    Object.keys(S.fixGone || {}).forEach(id => { envColor['fix:' + id] = 'var(--amber)'; });
    S.plans.forEach((r, i) => { envColor[r.id] = r.cat === 'repay' ? this.CAT.repay : PAL[i % PAL.length]; });
    Object.keys(S.hist || {}).forEach(m => ((S.hist[m] || {}).fixed || []).forEach(r => { if (r && r.id) envColor['fix:' + r.id] = 'var(--amber)'; }));
    /* 其他月份规划里出现过、当月没有的信封：沿用最近一次的名字，颜色顺延 */
    const histPlan = {}, histFix = {};
    Object.keys(S.hist || {}).sort().forEach(m => { const H = S.hist[m] || {}; (H.plans || []).forEach(r => { if (r && r.id) histPlan[r.id] = r; }); (H.fixed || []).forEach(r => { if (r && r.id) histFix[r.id] = r; }); });
    let palI = S.plans.length;
    Object.keys(histPlan).forEach(id => { if (envColor[id] == null) envColor[id] = histPlan[id].cat === 'repay' ? this.CAT.repay : PAL[(palI++) % PAL.length]; });
    projs.forEach(p => { envColor['pj:' + p.id] = pjColor[p.id];
      (p.subs || []).forEach(sb => { envColor[this.pjKey(p.id, sb.id)] = pjColor[p.id]; }); });
    /* 跨月信封归属：同一 id = 同一信封（切月延续、改名都保留 id）；不同 id 但同名（忽略大小写和空格）也视为同一个，跨期视图里合并 */
    const envMeta = {}, envLive = {};
    Object.keys(S.planGone || {}).forEach(id => { envMeta[id] = { name:String(S.planGone[id] || '').trim(), m:'' }; });
    const addMeta = (r, m) => { if (!r || !r.id) return; envLive[r.id] = 1; const o = envMeta[r.id] || {};
      envMeta[r.id] = { name:String(r.name || '').trim() || o.name || '', m:(o.m && o.m > m) ? o.m : m }; };
    Object.keys(S.hist || {}).sort().forEach(m => (((S.hist[m] || {}).plans) || []).forEach(r => addMeta(r, m)));
    S.plans.forEach(r => addMeta(r, S.month));
    const nameKey = s => s.toLowerCase().replace(/\s+/g, '');
    const nowIds = {}; S.plans.forEach(r => { nowIds[r.id] = 1; });
    const grpBest = {};
    Object.keys(envMeta).forEach(id => { const mt = envMeta[id]; if (!mt.name) return;
      const g = nameKey(mt.name), b = grpBest[g], now = !!nowIds[id];
      if (!b || (now && !b.now) || (now === b.now && mt.m > b.m)) grpBest[g] = { id, m:mt.m, now }; });
    const envCanon = {};
    Object.keys(envMeta).forEach(id => { const mt = envMeta[id]; envCanon[id] = mt.name ? grpBest[nameKey(mt.name)].id : id; });
    const canon = k => this.rpId(k) != null ? 'repay' : (k && envCanon[k]) || k || 'other';
    Object.keys(envCanon).forEach(id => { if (envColor[envCanon[id]]) envColor[id] = envColor[envCanon[id]]; });
    envColor.repay = this.CAT.repay; S.entries.forEach(e => { if (this.rpId(e.env)) envColor[e.env] = envColor.repay; });
    /* 跨月的图里，还款不管记在哪个信封都归成一类 */
    const ck = e => this.rpTo(e) != null ? 'repay' : canon(e.env || 'other');
    /* 选中了「还款」：从跨期实际点进来的是所有还款；从额度用量点的只是没有自己信封的那几笔 */
    const selAllRp = this.rpId(selCat) != null && selRng0;
    const inSel = e => {
      if (!selCat) return true;
      if (selAllRp) return this.rpTo(e) != null;
      const env = this.ek(e);
      if (selCat.indexOf('pj:') === 0 && selCat.split(':').length === 2){
        const q = this.pjParse(env); return !!q && ('pj:' + q.pid) === selCat;
      }
      return canon(env) === canon(selCat);
    };
    const envName = k => {
      if (typeof k === 'string' && k.slice(0, 4) === 'fix:'){
        const r0 = S.fixed.find(x => x.id === k.slice(4));
        const g0 = (S.fixGone || {})[k.slice(4)] || (histFix[k.slice(4)] || {}).name;
        return (r0 && r0.name) ? r0.name : g0 ? g0 : L('固定支出','Fixed cost');
      }
      if (this.rpId(k) != null){ const q0 = this.rpLoan(k); return L('还款','Repayment') + (q0 ? ' · ' + this.loanNm(q0) : ''); }
      const q = this.pjParse(k);
      if (q){ const P0 = projs.find(x => x.id === q.pid);
        if (!P0) return L('已删项目','Deleted project');
        const sb = q.sid ? (P0.subs || []).find(x => x.id === q.sid) : null;
        return (P0.name || L('项目','Project')) + (sb ? ' · ' + (sb.name || L('子项','Sub-item')) : ''); }
      return k === 'other' ? L('未分类','Uncategorized')
        : ((S.plans.find(r => r.id === k) || {}).name || ((S.plans.find(r => r.id === k) || histPlan[k] || {}).cat === 'repay' && this.rowNm(S.plans.find(r => r.id === k) || histPlan[k])) || (envMeta[k] && envMeta[k].name ? envMeta[k].name + (envLive[k] ? '' : L('（已删）',' (deleted)')) : null) || (envMeta[k] ? L('未命名信封','Unnamed envelope') : L('已删除的信封','Deleted envelope'))); };
    /* 一笔记账的种类怎么写：还款有自己的信封就写信封的名字 */
    const envNmAt = (k, mk) => { const r = this.rpId(k) ? this.rpEnv(k, mk) : null; return envName(r && this.rowLoan(r) ? r.id : k); }, envOf = e => envNmAt(e.env || 'other', this.bmOf(e));
    const dayTot = new Array(days).fill(0), dayItems = {};
    dayEntries.forEach(e => {
      const d = parseInt((e.date || '').slice(8), 10);
      if (!(d >= 1 && d <= days)) return;
      const v = n(e.amount), k = e.env || 'other';
      dayTot[d - 1] += v;
      (dayItems[d] = dayItems[d] || []).push({ k:envOf(e), note:e.note || '', v:F(v), color:envColor[k] || 'var(--tx3)', env:k });
    });
    const maxDay = Math.max(1, ...dayTot);
    const [cy, cm] = S.month.split('-').map(Number);
    const lead = new Date(cy, cm - 1, 1).getDay();
    const sel = S.selDay || 0;
    const cells = [];
    for (let i = 0; i < lead; i++) cells.push({ style:'aspect-ratio:1;max-height:76px', dayStyle:'display:none', amtStyle:'display:none', day:'', fAmt:'' });
    for (let d = 1; d <= days; d++) {
      const t = dayTot[d - 1], on = sel === d, today = isCur && d === dayNow;
      const alpha = t > 0 ? .12 + .68 * (t / maxDay) : 0;
      const strong = t / maxDay > .55;
      cells.push({
        day:String(d), fAmt:t > 0 ? this.fmtK(t) : '',
        style:'aspect-ratio:1;max-height:76px;min-height:40px;border-radius:8px;padding:5px 6px;display:flex;flex-direction:column;justify-content:space-between;cursor:pointer;overflow:hidden;background:'
          + (t > 0 ? 'rgba(90,162,255,' + alpha.toFixed(3) + ')' : 'rgba(143,161,189,.05)')
          + ';border:1px solid ' + (on ? 'var(--blue)' : today ? 'rgba(255,255,255,.32)' : 'transparent')
          + (on ? ';box-shadow:0 0 0 2px rgba(90,162,255,.25)' : ''),
        dayStyle:'font-size:13px;font-weight:600;line-height:1;color:' + (strong ? 'rgba(255,255,255,.9)' : 'var(--tx2)'),
        amtStyle:'font-size:14px;font-weight:800;font-variant-numeric:tabular-nums;line-height:1;color:'
          + (strong ? '#fff' : t > 0 ? 'var(--tx)' : 'transparent'),
        onClick:() => this.setState(s => ({ selDay:s.selDay === d ? null : d, selCat:null })),
      });
    }
    const spentDays = dayTot.filter(v => v > 0).length;
    const topIdx = dayTot.indexOf(Math.max(...dayTot));
    const catTot = {}, catCnt = {};
    monthEntries.forEach(e => { const k = e.env || 'other'; catTot[k] = (catTot[k] || 0) + n(e.amount); catCnt[k] = (catCnt[k] || 0) + 1; });
    const pickCat = k => () => this.setState({ selCat:k, selDay:null });
    const HOV = 'background:rgba(90,162,255,.06)';
    const selCatCur = selCat;
    let panelTitle, panelSub, panelRows, backLabel = L('返回 ×','back ×'), hasSel = !!sel;
    if (selCatCur) {
      const selCat2 = selCatCur;
      const histView = S.drillView === 'hist';
      const pq = this.pjParse(selCat2), pp = pq ? (projs.find(x => x.id === pq.pid) || {}) : null;
      const col = envColor[selCat2] || 'var(--tx3)';
      const lim = pq
        ? (pq.sid ? n((((pp.subs || []).find(x => x.id === pq.sid)) || {}).amount) : n(pp.budget))
        : S.plans.filter(r => r.id === selCat2).reduce((a, r) => a + pA(r), 0);
      if (!histView) {
        const mine = monthEntries.filter(inSel).slice().sort((A, B) => (B.date || '').localeCompare(A.date || ''));
        const mxm = Math.max(1, ...mine.map(e => this.aN(e)));
        const sum = mine.reduce((a, e) => a + n(e.amount), 0);
        panelTitle = envName(selCat2) + ' · ' + S.month.replace('-', '/');
        panelSub = mine.length
          ? (mine.length + L(' 笔 · 合计 ',' entries · ') + F(sum) + (lim > 0 ? L(' / 额度 ',' / limit ') + F(lim) : ''))
          : L('本月这个分类没有记录','Nothing in this category this month');
        panelRows = mine.map(e => ({ k:(e.date || '').slice(5).replace('-', '/'), note:[e.note, this.rbTx(e)].filter(Boolean).join(' · '),
          v:this.fN(e), color:col, trackStyle:'',
          barStyle:'height:100%;width:' + (this.aN(e) / mxm * 100).toFixed(1) + '%;background:' + col,
          rowStyle:'', hoverStyle:'', onClick:undefined }));
      } else {
        const km = Math.min(Math.max(n(P.trendMonths) || 6, 3), 12);
        const ms = []; for (let q = km - 1; q >= 0; q--) ms.push(this.shiftMonth(S.month, -q));
        const byM = f => ms.map(m => S.entries.reduce((s2, e) => s2 + (this.bmOf(e) === m && inSel(e) ? f(e) : 0), 0));
        const vals = byM(e => n(e.amount)), pds = byM(e => this.paidV(e)), hds = byM(e => this.rbHold(e)), pl0 = S.plans.find(r => r.id === selCat2) || {};
        const lefts = vals.map((v, i) => this.remOf(lim, pl0.once || pl0.cat === 'repay', v, pds[i], hds[i]));
        const mx = Math.max(1, ...vals);
        panelTitle = envName(selCat2) + L(' · 近 ',' · last ') + km + L(' 个月',' mo');
        panelSub = L('月均 ','Average ') + F(vals.reduce((s2, v) => s2 + v, 0) / km)
          + (lim > 0 ? L(' · 额度 ',' · limit ') + F(lim) + L('/月','/mo') : L(' · 无额度',' · no limit'));
        panelRows = ms.map((m, i) => ({ k:m.slice(2).replace('-', '/'), note:lim > 0 ? (lefts[i] < -.005 ? L('超 ','over ') + F(-lefts[i]) : L('剩 ','left ') + F(lefts[i])) : '',
          v:F(vals[i]), color:col, trackStyle:'', barStyle:'height:100%;width:' + (vals[i] / mx * 100).toFixed(1) + '%;background:' + col,
          rowStyle:'', hoverStyle:'', onClick:undefined }));
      }
      hasSel = true;
    } else if (sel) {
      const dCat = {}, dCnt = {}, dNotes = {}, dList = {};
      dayEntries.forEach(e => {
        if (parseInt((e.date || '').slice(8), 10) !== sel) return;
        const k = e.env || 'other';
        dCat[k] = (dCat[k] || 0) + n(e.amount); dCnt[k] = (dCnt[k] || 0) + 1;
        (dList[k] = dList[k] || []).push(e);
        const nt = [e.note, this.bmTx(e), this.rbTx(e)].filter(Boolean).join(' · '); if (nt) (dNotes[k] = dNotes[k] || []).push(nt);
      });
      const dOpen = S.dayOpen || {};
      const ks = Object.keys(dCat).sort((x, y) => dCat[y] - dCat[x]);
      const mxd = Math.max(1, ...ks.map(k => dCat[k]));
      const cnt = (dayItems[sel] || []).length;
      panelTitle = S.month.slice(5) + '/' + String(sel).padStart(2, '0') + ' · ' + F(dayTot[sel - 1] || 0);
      panelSub = cnt ? ks.length + L(' 类 · ',' categories · ') + cnt + L(' 笔 · 当天各类消费对比',' entries · by category') : L('这天没有记录','Nothing recorded that day');
      panelRows = [];
      ks.forEach(k => {
        const multi = dCnt[k] > 1, open = multi && !!dOpen[k], col = envColor[k] || 'var(--tx3)';
        panelRows.push({ k:envName(k),
          note:multi ? (dCnt[k] + L(' 笔','') + (open ? '' : (dNotes[k] ? ' · ' + dNotes[k].join('、') : '')) + (open ? '  ▾' : '  ▸')) : (dNotes[k] ? dNotes[k].join('、') : ''),
          v:F(dCat[k]), color:col, trackStyle:'',
          barStyle:'height:100%;width:' + (dCat[k] / mxd * 100).toFixed(1) + '%;background:' + col,
          rowStyle:(multi ? 'cursor:pointer;' : '') + (open ? 'border-bottom:none;' : ''), hoverStyle:multi ? HOV : '',
          onClick:multi ? () => this.setState(s => ({ dayOpen:Object.assign({}, s.dayOpen, { [k]:!(s.dayOpen || {})[k] }) })) : undefined });
        if (open) dList[k].slice().sort((A, B) => this.aN(B) - this.aN(A)).forEach((e, j, arr) => panelRows.push({
          k:[e.note, this.bmTx(e), this.rbTx(e)].filter(Boolean).join(' · ') || L('（无备注）','(no note)'), note:'', v:this.fN(e), color:col, dotStyle:'opacity:0',
          kStyle:'font-size:12px;color:var(--tx3);padding-left:4px', vStyle:'font-size:12px;font-weight:600;color:var(--tx2)',
          trackStyle:'visibility:hidden', barStyle:'',
          rowStyle:'padding:3px 0;' + (j < arr.length - 1 ? 'border-bottom:none;' : ''), hoverStyle:'', onClick:undefined }));
      });
      if (!panelRows.length) panelRows = [{ k:L('这天没有记录','Nothing recorded that day'), note:'', v:'$0', color:'var(--tx3)', trackStyle:'display:none', barStyle:'', rowStyle:'', hoverStyle:'' }];
    } else {
      panelTitle = L('点击分类或日期了解支出详情','Pick a category or a day for detail');
      panelSub = '';
      panelRows = [];
    }
    const rngOn = !!(selCat && S.selRange && S.selRange.k === selCat && S.selRange.from && S.selRange.to);
    const rngFrom = rngOn ? S.selRange.from : '', rngTo = rngOn ? S.selRange.to : '';
    const sq = String(S.sq || '').trim().toLowerCase(), srOn = !!sq && S.flowView !== 'chart';
    /* 只看未报销的，不限月份。换月份、选种类、搜索、记了一笔新的，都回到平常的明细（rbF 清掉） */
    const rbOnly = !!S.rbF && !selCat && S.flowView !== 'chart' && !S.mob, srAll = rbOnly || srOn && !!S.sqAll;
    const sqTerms = sq.split(/\s+/).filter(Boolean);
    const srMatch = e => { const amt = n(this.og(e).amount), d = e.date || '';
      const b = this.bmOf(e), hay = [e.note || '', envName(e.env || 'other'), envOf(e), this.rbTx(e) ? T.rbL + ' ' + this.rbTx(e) : '', d, d.slice(5).replace('-', '/'), d.slice(0, 7).replace('-', '/')].concat(b === d.slice(0, 7) ? [] : [b, b.replace('-', '/')]).join(' ').toLowerCase();
      return sqTerms.every(t => /^[$¥]?\d+(\.\d*)?$/.test(t)
        ? ((!/^[$¥]/.test(t) || t[0] === this.cs(e)) && (String(amt).indexOf(t.replace(/[$¥]/, '')) === 0 || amt.toFixed(2).indexOf(t.replace(/[$¥]/, '')) === 0) || hay.indexOf(t) >= 0)
        : hay.indexOf(t) >= 0); };
    /* 只看这个月、也没挑分类时，这个月花出去但算在别的月份的也列着（淡一些，不进这个月的合计）；跨几个月看的时候按算在哪个月分组 */
    const monOnly = !srAll && !rngOn, mOf = e => monOnly ? '' : this.bmOf(e);
    const baseEnts = (srAll ? S.entries : rngOn ? S.entries.filter(e => { const m = this.bmOf(e); return m >= rngFrom && m <= rngTo; }) : selCat ? monthEntries : monthRows)
      .filter(e => inSel(e) && (!srOn || srMatch(e)) && (!rbOnly || e._rb != null && !e._rbD)).map((e, i) => ({ e, i, m:mOf(e) })).sort((A, B) => B.m.localeCompare(A.m) || (B.e.date || '').localeCompare(A.e.date || '') || B.i - A.i).map(x => x.e);
    const selPid = selCat && selCat.indexOf('pj:') === 0 && selCat.split(':').length === 2 ? selCat.slice(3) : null;
    const subSel = selPid && S.selSub && S.selSub.p === selPid ? S.selSub.s : null;
    const sidOf = e => ((this.pjParse(e.env) || {}).sid || '');
    const listEnts = subSel == null ? baseEnts : baseEnts.filter(e => sidOf(e) === subSel);
    const selRp = this.rpId(selCat) != null, selIsEnv = !!selCat && !selRp && selCat !== 'other' && selCat.indexOf('pj:') !== 0 && selCat.indexOf('fix:') !== 0;
    const bulkShow = !!selCat && listEnts.length > 0 && (selCat === 'other' || (selIsEnv && !envLive[canon(selCat)]));
    const subChips = [];
    if (selPid){
      const P0 = projs.find(x => x.id === selPid) || {}, cnt = {};
      baseEnts.forEach(e => { const s0 = sidOf(e); cnt[s0] = (cnt[s0] || 0) + 1; });
      const ON = 'display:flex;align-items:center;gap:5px;font-size:12px;padding:4px 10px;border-radius:999px;white-space:nowrap;border:1px solid var(--focus);background:rgba(90,162,255,.16);color:var(--tx);font-weight:600';
      const OFF = 'display:flex;align-items:center;gap:5px;font-size:12px;padding:4px 10px;border-radius:999px;white-space:nowrap;border:1px solid var(--line);color:var(--tx2)';
      const mk = (s0, label, c) => ({ label, cnt:String(c), style:subSel === s0 ? ON : OFF,
        pick:() => this.setState(st => ({ selSub:(st.selSub && st.selSub.p === selPid && st.selSub.s === s0) || s0 == null ? null : { p:selPid, s:s0 } })) });
      subChips.push(mk(null, L('全部','All'), baseEnts.length));
      (P0.subs || []).forEach(sb => { if (cnt[sb.id]) subChips.push(mk(sb.id, sb.name || L('子项','Sub-item'), cnt[sb.id])); });
      if (cnt['']) subChips.push(mk('', L('杂费','Misc'), cnt['']));
      if (subSel == null) subChips[0].style = ON;
    }
    /* 明细标题那一排的小按钮：点着的是蓝框 */
    const hdBtn = (on, c) => 'display:flex;align-items:center;justify-content:center;width:30px;height:28px;border-radius:8px;flex:none;border:1px solid ' + (on ? 'var(--focus);color:var(--tx);background:rgba(90,162,255,.14)' : 'var(--line);color:' + (c || 'var(--tx3)'));
    /* 还没报销的，不分月份 */
    const rbWait = S.entries.filter(e => e._rb != null && !e._rbD), listRb = listEnts.filter(e => e._rb != null && !e._rbD);
    const listMonSum = {}; listEnts.forEach(e => { const m = this.bmOf(e); listMonSum[m] = (listMonSum[m] || 0) + n(rbOnly ? e._rb : e.amount); });
    const listMonCnt = {}; listEnts.forEach(e => { const m = this.bmOf(e); listMonCnt[m] = (listMonCnt[m] || 0) + 1; });
    const rngMons = Object.keys(listMonSum).length;
    const rngView = rngOn ? (srOn ? 'all' : (S.selRange.view || (rngMons > 1 ? 'months' : 'all'))) : null;
    const rngSort = S.rngSort === 'amt' ? 'amt' : 'date';
    let shownEnts = listEnts;
    if (rngOn){
      if (rngView === 'months') shownEnts = [];
      else if (rngView !== 'all') shownEnts = listEnts.filter(e => this.bmOf(e) === rngView);
      if (rngView !== 'months' && rngSort === 'amt') shownEnts = shownEnts.slice().sort((A, B) => this.av(B) - this.av(A));
    }
    const setRngView = v => () => this.setState(s => ({ selRange:Object.assign({}, s.selRange, { view:v }) }));
    const rngMonKeys = Object.keys(listMonSum).sort();
    const rngMonMax = Math.max(1, ...rngMonKeys.map(m => listMonSum[m]));
    const rngTotal = listEnts.reduce((a, e) => a + n(e.amount), 0);
    const rngCol = envColor[canon(selCat)] || 'var(--blue)';
    const rngMonthRows = rngMonKeys.map(m => ({ label:m.replace('-', ' / '), cnt:listMonCnt[m] + L(' 笔',''), sum:F(listMonSum[m]),
      barStyle:'height:100%;border-radius:3px;width:' + (listMonSum[m] / rngMonMax * 100).toFixed(1) + '%;background:' + rngCol,
      rowStyle:'display:flex;align-items:center;gap:12px;width:100%;text-align:left;padding:11px 4px;border-bottom:1px solid var(--line2)',
      go:setRngView(m) }));
    const cal = { head:(E ? ['S','M','T','W','T','F','S'] : ['日','一','二','三','四','五','六']), cells, panelTitle, panelSub, panelRows,
      noRows:panelRows.length === 0, hasSel, backLabel, clearSel:() => this.setState(s => s.selCat ? { selCat:null } : { selDay:null }) };

    /* trend + cumulative */
    const nm = Math.min(Math.max(n(P.trendMonths) || 6, 3), 12);
    const months = []; for (let k = nm - 1; k >= 0; k--) months.push(this.shiftMonth(S.month, -k));
    const spendBy = m => S.entries.filter(e => this.bmOf(e) === m).reduce((a, e) => a + n(e.amount), 0);
    const outs = months.map(m => spendBy(m));
    const ins = months.map(mk => M.payByMonth[mk] || 0);
    const nets = months.map((m, i) => ins[i] - outs[i]);
    const labels = months.map(m => m.slice(2).replace('-', '/'));
    const trend = this.mkLine([
      { name:L('到手','Income'), color:'var(--blue)', vals:ins },
      { name:L('支出','Spending'), color:'var(--amber)', vals:outs },
      { name:L('结余','Net'), color:'var(--green)', vals:nets } ], labels);
    let acc = 0; const cumCash = nets.map(v => (acc += v));
    const monthlyInto = M.intoAcct / 12;
    let acc2 = 0; const cumInto = months.map(() => (acc2 += monthlyInto));
    const cum = this.mkLine([
      { name:L('累计现金结余','Cumulative net cash'), color:'var(--green)', vals:cumCash, area:'rgba(45,212,167,.12)' },
      { name:L('累计账户投入（401k/HSA/ESPP/match）','Cumulative into accounts (401k/HSA/ESPP/match)'), color:'var(--violet)', vals:cumInto } ], labels);

    /* month pace */
    const byDay = new Array(days).fill(0);
    monthEntries.forEach(e => { const d = parseInt(this.bd(e).slice(8), 10); if (d >= 1 && d <= days) byDay[d - 1] += n(e.amount); });
    let c = 0; const cumSpend = []; for (let i = 0; i < dayNow; i++){ c += byDay[i]; cumSpend.push(c); }
    const paceLine = []; for (let i = 0; i < days; i++) paceLine.push(planTotal * (i + 1) / days);
    const dayLabels = []; for (let i = 1; i <= days; i++) dayLabels.push(String(i));
    const pace = this.mkLine([
      { name:L('实际累计','Actual to date'), color:'var(--amber)', vals:cumSpend, w:2.4 },
      { name:L('规划配速','Planned pace'), color:'var(--blue)', vals:paceLine, w:1.5, dash:'4 4' } ], dayLabels, days);

    /* ---- 可选图表 ---- */
    const PALC = ['var(--blue)', 'var(--violet)', 'var(--green)', 'var(--amber)', 'var(--rose)', 'var(--cyan)', 'var(--gold)', 'var(--tx2)'];
    const catSeen = {};
    const catMeta = S.plans.map((r, i) => ({ k:canon(r.id), name:envName(canon(r.id)), color:PALC[i % PALC.length] }))
      .concat(Object.keys(envMeta).filter(id => !nowIds[id]).map(id => ({ k:canon(id), name:envName(canon(id)), color:envColor[canon(id)] })))
      .filter(c => catSeen[c.k] ? false : (catSeen[c.k] = 1))
      .concat([{ k:'other', name:L('未分类','Uncategorized'), color:'var(--tx3)' }, { k:'repay', name:L('还款','Repayments'), color:this.CAT.repay }])
      .concat(projs.map(p => ({ k:'pj:' + p.id, name:(p.name || L('项目','Project')) + L('（项目）',' (project)'), color:pjColor[p.id] })));
    const stackRaw = months.map(m => {
      const by = {}; let tot = 0;
      S.entries.forEach(e => { if (this.bmOf(e) === m){ const k = this.rpTo(e) != null ? 'repay' : canon(grp(e.env || 'other')), v = n(e.amount); by[k] = (by[k] || 0) + v; tot += v; } });
      return { m, by, tot };
    });
    const stackMax = Math.max(1, ...stackRaw.map(d => d.tot));
    const stackCols = stackRaw.map(d => ({ label:d.m.slice(2).replace('-', '/'), fTot:d.tot > 0 ? this.fmtK(d.tot) : '',
      colStyle:'height:' + Math.max(1.5, d.tot / stackMax * 100).toFixed(1) + '%;display:flex;flex-direction:column;border-radius:5px;overflow:hidden;background:var(--inset)',
      segs:catMeta.filter(c => (d.by[c.k] || 0) > 0).map(c => ({ style:'flex:' + d.by[c.k] + ' 1 0;min-height:1px;background:' + c.color })) }));
    const stackSum = stackRaw.reduce((a, d) => a + d.tot, 0), stackAll = Math.max(1, stackSum);
    const stackLegend = catMeta.map(c => { const v = stackRaw.reduce((a, d) => a + (d.by[c.k] || 0), 0);
      return { name:c.name, color:c.color, v, fAmt:F(v), pct:(v / stackAll * 100).toFixed(0) + '%' }; })
      .filter(l => l.v > 0).sort((a, b) => b.v - a.v);
    const stackNote = months.length + L(' 个月 · 合计 ',' months · total ') + F(stackSum) + L(' · 不含固定支出',' · excludes fixed costs');

    const vsMax = Math.max(1, ...S.plans.map(r => Math.max(pA(r), (actualByEnv[r.id] || 0) + (holdByEnv[r.id] || 0))));
    const vsRows = S.plans.map((r, i) => {
      const lim = pA(r), used = actualByEnv[r.id] || 0, d = envLeft(r), hd = this.holdAt(used, holdByEnv[r.id] || 0, vsMax), cap = used > 0;
      return { name:this.rowNm(r),
        planStyle:'height:7px;border-radius:4px;background:var(--lineH);width:' + Math.max(0, lim / vsMax * 100).toFixed(1) + '%',
        actStyle:'height:7px;border-radius:' + (hd ? '4px 0 0 4px' : '4px') + ';background:' + (used > lim ? 'var(--pink)' : PALC[i % PALC.length]) + ';width:' + Math.max(0, Math.min(100, used / vsMax * 100)).toFixed(1) + '%',
        ...holdOf(used, holdByEnv[r.id] || 0, vsMax), holdStyle:hd && hd + ';border-radius:' + (cap ? '0 4px 4px 0' : '4px'),
        diffLabel:(d < 0 ? L('超 ','over ') : L('余 ','left ')) + F(Math.abs(d)),
        diffStyle:'color:' + (used > lim ? 'var(--red)' : leftCol(d)) };
    });
    const vsNote = S.month.replace('-', ' / ') + L(' · 上条为规划额度，下条为实际支出',' · top bar = planned, bottom = actual');

    const srVals = months.map((m, i) => ins[i] > 0 ? (ins[i] - outs[i]) / ins[i] * 100 : 0);
    const srAvg = srVals.reduce((a, b) => a + b, 0) / Math.max(1, srVals.length);
    const sr = this.mkLine([
      { name:L('月度储蓄率','Monthly savings rate'), color:'var(--green)', vals:srVals, w:2.4 },
      { name:L('区间平均 ','Average ') + srAvg.toFixed(0) + '%', color:'var(--blue)', vals:months.map(() => srAvg), w:1.5, dash:'4 4' } ],
      labels, 0, v => v.toFixed(0) + '%');

    const dowNames = E ? ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'] : ['周日','周一','周二','周三','周四','周五','周六'];
    const dowFrom = this.shiftMonth(S.month, -2);
    const dowAgg = new Array(7).fill(0), dowCnt = new Array(7).fill(0);
    S.entries.forEach(e => {
      const ds = e.date || '', mm = ds.slice(0, 7);
      if (mm >= dowFrom && mm <= S.month){ const w = new Date(ds + 'T00:00:00').getDay();
        if (w >= 0 && w <= 6){ dowAgg[w] += n(e.amount); dowCnt[w]++; } }
    });
    const dowTot = Math.max(1, dowAgg.reduce((a, b) => a + b, 0)), dowPeak = Math.max(...dowAgg);
    const dowRows = dowNames.map((nm2, i) => ({ name:nm2, fAmt:F(dowAgg[i]),
      pct:(dowAgg[i] / dowTot * 100).toFixed(0) + '%',
      cnt:dowCnt[i] ? dowCnt[i] + L(' 笔','') : '',
      barStyle:'height:9px;border-radius:5px;width:' + Math.max(0, dowAgg[i] / Math.max(1, dowPeak) * 100).toFixed(1)
        + '%;background:' + (dowAgg[i] > 0 && dowAgg[i] === dowPeak ? 'var(--amber)' : 'var(--violet)') }));
    const dowNote = L('近 3 个月 · 共 ','Last 3 months · ') + dowCnt.reduce((a, b) => a + b, 0) + L(' 笔 · 橙色为最高',' entries · orange = highest');

    /* 交互图 1：涨薪敏感度 */
    const pctMode = (S.pretax || {}).mode === 'pct';
    const wiSteps = []; for (let d = -20; d <= 60; d += 5) wiSteps.push(d);
    const wiIdx = Math.min(wiSteps.length - 1, Math.max(0, S.wiIdx == null ? wiSteps.indexOf(0) : n(S.wiIdx)));
    const wiAt = d => {
      const k = 1 + d / 100, sal = M.salary * k;
      const d401 = pctMode ? Math.min(M.t401 * k, M.C.L401) : M.t401;
      const dRoth = pctMode ? M.roth * k : M.roth, dEspp = M.espp * k;
      const t = M.taxOn(sal, { t401:d401 });
      return { d, sal, tax:t.total, net:sal - d401 - dRoth - M.hsa - M.fsa - dEspp - t.total };
    };
    const wiPts = wiSteps.map(wiAt), wiPick = wiPts[wiIdx], wiCur = wiPts[wiSteps.indexOf(0)];
    const wiPrev = wiIdx > 0 ? wiPts[wiIdx - 1] : null;
    const wiMarg = wiPrev && wiPick.sal - wiPrev.sal > 0 ? (wiPick.tax - wiPrev.tax) / (wiPick.sal - wiPrev.sal) * 100 : 0;
    const wi = this.mkLine([{ name:L('到手现金 / 月','Net cash / mo'), color:'var(--blue)', vals:wiPts.map(p => p.net / 12), w:2.4, dots:true, selIdx:wiIdx }],
      wiSteps.map(d => (d > 0 ? '+' : '') + d + '%'), 0);
    const wiDM = wiPick.net / 12 - wiCur.net / 12;
    const wiRows = [
      { k:L('税前年薪','Gross salary'), v:F(wiPick.sal), note:(wiSteps[wiIdx] > 0 ? '+' : '') + wiSteps[wiIdx] + '%', color:'var(--tx2)' },
      { k:L('到手现金 / 月','Net cash / mo'), v:F(wiPick.net / 12), note:(wiDM >= 0 ? '+' : '−') + F(Math.abs(wiDM)), color:'var(--blue)' },
      { k:L('这一段的边际税率','Marginal rate here'), v:wiMarg.toFixed(1) + '%', note:L('联邦 + 州 + FICA','Federal + state + FICA'), color:'var(--red)' }];
    const wiNote = L('拖滑块看涨薪后的到手 · 基准年薪 ','Drag to model a raise · base salary ') + F(M.salary);
    const wiOn = e => { const v = parseInt(e.target.value, 10); if (isFinite(v)) this.setState({ wiIdx:v }); };

    /* 交互图 2：401(k) 供款率 */
    const p2 = S.pretax || {};
    const kSteps = [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20];
    const kAt = pc => {
      const sal = M.salary, d401 = Math.min(sal * pc / 100, M.C.L401);
      const mt = sal * Math.min(pc, n(p2.matchCap)) / 100 * (n(p2.matchRate) / 100) * Math.min(Math.max(n(p2.vest), 0), 100) / 100;
      const t = M.taxOn(sal, { t401:d401 });
      return { pc, net:sal - d401 - M.roth - M.hsa - M.fsa - M.espp - t.total, acct:d401 + mt, match:mt };
    };
    const kPts = kSteps.map(kAt);
    const kTots = kPts.map(p => (p.net + p.acct) / 12);
    const kHi = Math.max(...kTots), kLo = Math.min(...kTots);
    const kFloor = Math.max(0, kLo - (kHi - kLo) * .9);
    const kRange = Math.max(1, kHi - kFloor);
    const kCurPc = pctMode ? n(p2.t401) : (M.salary > 0 ? M.t401 / M.salary * 100 : 0);
    const kNear = v => kSteps.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a, kSteps[0]);
    const kSel = S.kSel == null ? kNear(kCurPc) : n(S.kSel);
    const kPick = kPts.find(p => p.pc === kSel) || kPts[0], kBase = kPts.find(p => p.pc === kNear(kCurPc)) || kPts[0];
    const kCols = kPts.map((p, i) => { const on = p.pc === kSel, isCur = p.pc === kNear(kCurPc);
      return { label:p.pc + '%',
        wrapStyle:'flex:1 1 0;min-width:0;display:flex;flex-direction:column;justify-content:flex-end;gap:4px;height:100%;cursor:pointer;padding:3px 2px;border-radius:7px;background:' + (on ? 'rgba(90,162,255,.10)' : 'transparent'),
        hoverStyle:'background:rgba(90,162,255,.06)',
        barStyle:'height:' + Math.max(1.5, (kTots[i] - kFloor) / kRange * 100).toFixed(1) + '%;border-radius:4px;background:' + (on ? 'var(--green)' : 'rgba(45,212,167,.38)'),
        labelStyle:'font-size:10.5px;text-align:center;font-variant-numeric:tabular-nums;color:' + (on ? 'var(--tx)' : isCur ? 'var(--tx2)' : 'var(--tx3)'),
        onClick:() => this.setState({ kSel:p.pc }) }; });
    const kD = (a, b) => (a - b >= 0 ? '+' : '−') + F(Math.abs(a - b));
    const kRows = [
      { k:L('到手现金 / 月','Net cash / mo'), v:F(kPick.net / 12), note:kD(kPick.net / 12, kBase.net / 12), color:'var(--blue)' },
      { k:L('进入账户 / 月（含 match）','Into accounts / mo (incl. match)'), v:F(kPick.acct / 12), note:kD(kPick.acct / 12, kBase.acct / 12), color:'var(--violet)' },
      { k:L('合计 / 月','Total / mo'), v:F((kPick.net + kPick.acct) / 12), note:kD((kPick.net + kPick.acct) / 12, (kBase.net + kBase.acct) / 12), color:'var(--green)' }];
    const kNote = L('柱高为合计（到手 + 进入账户）/ 月 · 纵轴非零起点 · 当前 ','Bar = total (net + into accounts) / mo · axis not zero-based · now ') + kCurPc.toFixed(0) + L('% · match 封顶 ','% · match cap ') + n(p2.matchCap) + '%';
    const kLegend = [{ name:L('点柱子看该供款率下的拆分','Click a bar to see the split at that rate'), color:'var(--green)' }];

    /* 交互图 3：联邦税档阶梯 */
    const fedTaxable = M.fedTx;
    let brLo = 0, brRest = fedTaxable;
    const brRaw = M.C.FED[M.fs].map(([wd, rt]) => {
      const inb = Math.max(0, Math.min(brRest, wd)); brRest -= inb;
      const r = { lo:brLo, hi:isFinite(wd) ? brLo + wd : Infinity, cap:wd, rate:rt, amt:inb, tax:inb * rt };
      brLo = r.hi; return r;
    });
    let brLast = 0; brRaw.forEach((b, i) => { if (b.amt > 0) brLast = i; });
    const brSel = S.brSel == null ? brLast : Math.min(brRaw.length - 1, Math.max(0, n(S.brSel)));
    const BRC = ['var(--green)', 'var(--cyan)', 'var(--blue)', 'var(--violet)', 'var(--amber)', 'var(--orange)', 'var(--red)'];
    const brRows = brRaw.map((b, i) => {
      const cap = isFinite(b.cap) ? b.cap : Math.max(b.amt, 1), on = i === brSel;
      return { name:(b.rate * 100).toFixed(0) + '%',
        range:this.fmtK(b.lo) + (isFinite(b.hi) ? ' – ' + this.fmtK(b.hi) : L(' 以上',' and up')),
        fAmt:b.amt > 0 ? F(b.amt) : '—',
        rowStyle:'display:grid;grid-template-columns:40px minmax(0,1fr) clamp(60px,16%,86px);gap:10px;align-items:center;padding:7px 8px;border-radius:8px;cursor:pointer;background:' + (on ? 'rgba(90,162,255,.10)' : 'transparent'),
        hoverStyle:'background:rgba(90,162,255,.06)',
        barStyle:'height:9px;border-radius:5px;width:' + Math.max(0, Math.min(100, b.amt / cap * 100)).toFixed(1) + '%;background:' + BRC[i % BRC.length] + (on ? '' : ';opacity:.5'),
        nameStyle:'font-size:12.5px;font-weight:700;font-variant-numeric:tabular-nums;color:' + (on ? 'var(--tx)' : 'var(--tx2)'),
        rangeStyle:'font-size:10.5px;color:var(--tx3);font-variant-numeric:tabular-nums;margin-bottom:4px',
        onClick:() => this.setState({ brSel:i }) };
    });
    const brPick = brRaw[brSel];
    const brDetail = brPick.amt > 0
      ? F(brPick.amt) + L(' 落在这一档 → 该档联邦税 ',' falls in this bracket → federal tax ') + F(brPick.tax) + L('（占联邦税 ',' (') + (M.fedRet > 0 ? (brPick.tax / M.fedRet * 100).toFixed(0) : '0') + L('%）','% of federal tax)')
      : L('还没用到这一档 · 应税收入需超过 ','Not reached yet · taxable income must exceed ') + this.fmtK(brPick.lo);
    const brNote = (M.sp > 0 ? L('两人联邦应税 ','Joint federal taxable ') : L('联邦应税 ','Federal taxable ')) + F(fedTaxable) + L(' · 边际档 ',' · marginal ') + (brRaw[brLast].rate * 100).toFixed(0) + L('% · 点一档看明细','% · click a bracket');

    /* 交互图 4：消费热力图 */
    const HW = 12;
    const [hy0, hm0] = S.month.split('-').map(Number);
    const hEnd = new Date(Date.UTC(hy0, hm0 - 1, this.daysIn(S.month)));
    hEnd.setUTCDate(hEnd.getUTCDate() + (6 - hEnd.getUTCDay()));
    const hStart = new Date(hEnd); hStart.setUTCDate(hEnd.getUTCDate() - (HW * 7 - 1));
    const byDate = {}, cntDate = {};
    S.entries.forEach(e => { const d = e.date || ''; if (d){ byDate[d] = (byDate[d] || 0) + n(e.amount); cntDate[d] = (cntDate[d] || 0) + 1; } });
    const hKeys = [];
    for (let i = 0; i < HW * 7; i++){ const d = new Date(hStart); d.setUTCDate(hStart.getUTCDate() + i); hKeys.push(d.toISOString().slice(0, 10)); }
    const hVals = hKeys.map(k => byDate[k] || 0);
    const hMax = Math.max(0, ...hVals), heatTot = hVals.reduce((a, b) => a + b, 0);
    const heatSel = S.heatSel || null;
    const heatRows = (E ? ['S','M','T','W','T','F','S'] : ['日','一','二','三','四','五','六']).map((nm3, dw) => ({ name:nm3,
      cells:Array.from({ length:HW }).map((_, wk) => {
        const k = hKeys[wk * 7 + dw], v = byDate[k] || 0, on = heatSel === k;
        const a = hMax > 0 ? v / hMax : 0;
        return { style:'aspect-ratio:1;border-radius:4px;cursor:pointer;background:'
            + (v > 0 ? 'rgba(90,162,255,' + (.16 + a * .74).toFixed(3) + ')' : 'rgba(143,161,189,.06)')
            + ';border:1px solid ' + (on ? 'var(--blue)' : 'transparent'),
          hoverStyle:'border-color:var(--lineH)',
          onClick:() => this.setState(s => ({ heatSel:s.heatSel === k ? null : k })) };
      }) }));
    const heatLabels = Array.from({ length:HW }).map((_, wk) => { const d = hKeys[wk * 7];
      return { label:parseInt(d.slice(8), 10) <= 7 ? (E ? this.MON[parseInt(d.slice(5, 7), 10) - 1] : parseInt(d.slice(5, 7), 10)) + (E ? '' : '月') : '' }; });
    const hEnts = heatSel ? S.entries.filter(e => e.date === heatSel) : [];
    const heatDetail = heatSel
      ? heatSel.slice(5).replace('-', '/') + ' · ' + F(byDate[heatSel] || 0)
        + (hEnts.length ? ' · ' + hEnts.length + L(' 笔 · ',' entries · ') + hEnts.map(e => envName(e.env || 'other')).filter((x, i, ar) => ar.indexOf(x) === i).join('、') : L(' · 这天没有记录',' · nothing that day'))
      : L('点格子看某天 · 颜色越亮花得越多','Click a cell for that day · brighter = more spent');
    const heatNote = L('近 ','Last ') + HW + L(' 周 · 合计 ',' weeks · total ') + F(heatTot) + L(' · 日均 ',' · daily avg ') + F(heatTot / (HW * 7));

    const CK = ['sk','wf','acct','tmP','tmA','bal','trend','cum','pb','pace','span','tax','stack','vs','sr','dow','heat','wi','k401','br','imp'];
    const CN = E ? ['Money flow (Sankey)','Waterfall','Accounts treemap','Plan treemap','Actual treemap','Balance','Income vs spending','Cumulative savings','Spending vs plan','Pace this month','Plan over a span','Tax breakdown','By category','Plan vs actual','Savings rate','By weekday','Heatmap','Raise sensitivity','401(k) rate','Bracket ladder','Impulse spending']
      : ['资金流向（桑基）','收支瀑布','账户构成（树图）','规划去向（树图）','实际去向（树图）','余额走势','月度收支趋势','累计储蓄 / 投资','本月支出 vs 规划','月内消费速度','跨期规划','税负拆解','分类支出趋势','规划 vs 实际','储蓄率趋势','消费的星期分布','消费热力图','涨薪敏感度','401(k) 供款率','联邦税档阶梯','非理性消费'];
    const CHARTS = CK.map((k, ci) => [k, CN[ci]]);
    const dashOn = S.dashOn || {}, isOn = k => dashOn[k] !== false;
    const chartToggles = CHARTS.map(c => ({ name:c[1], mark:isOn(c[0]) ? '✓' : '',
      style:isOn(c[0]) ? 'color:var(--tx);background:rgba(90,162,255,.10);border-color:var(--lineH)'
        : 'color:var(--tx3);background:transparent;border-color:var(--line)',
      boxStyle:isOn(c[0]) ? 'background:var(--blue);border:1px solid var(--blue);color:var(--inset2);font-weight:800'
        : 'background:transparent;border:1px solid var(--line);color:transparent',
      toggle:() => this.setState(s => ({ dashOn:Object.assign({}, s.dashOn, { [c[0]]:(s.dashOn || {})[c[0]] === false }) })) }));
    const onCount = CHARTS.filter(c => isOn(c[0])).length;
    const chartCountNote = onCount + ' / ' + CHARTS.length + L(' 张','');
    const allOn = onCount === CHARTS.length;
    const toggleAllCharts = () => { const m = {}; CHARTS.forEach(c => { m[c[0]] = !allOn; }); this.setState({ dashOn:m }); };

    /* tax bar */
    const taxParts = [
      { name:L('联邦税','Federal tax'), amt:M.fed, color:'var(--red)' },
      { name:L('州 / 市税','State / local tax'), amt:M.state, color:'var(--orange)' },
      { name:'FICA', amt:M.fica, color:'var(--amber)' },
      { name:L('税前扣除（401k/HSA）','Pre-tax (401k/HSA)'), amt:M.t401 + M.hsa, color:'var(--violet)' },
      { name:L('专款扣款（FSA/保费）','Earmarked (FSA/premium)'), amt:M.fsa, color:'var(--violet2)' },
      { name:L('Roth + ESPP 扣款（税后）','Roth + ESPP (after-tax)'), amt:M.roth + M.espp, color:'var(--blue)' },
      { name:L('到手现金','Net cash'), amt:M.netCash, color:'var(--green)' } ];
    const gsum = Math.max(taxParts.reduce((a, t) => a + t.amt, 0), 1);
    const taxBar = taxParts.filter(t => t.amt > 0).map(t => ({ style:'width:' + (t.amt / gsum * 100) + '%;background:' + t.color }));
    const taxRows = taxParts.map(t => ({ name:t.name, color:t.color, amt:F(t.amt), pct:(t.amt / gsum * 100).toFixed(1) + '%' }));

    /* net worth + goals */
    const spendM = S.plans.filter(r => r.cat === 'spend').reduce((a, r) => a + n(r.amount), 0);
    const investM = S.plans.filter(r => r.cat === 'invest').reduce((a, r) => a + n(r.amount), 0);
    const saveM = S.plans.filter(r => r.cat === 'save').reduce((a, r) => a + n(r.amount), 0);
    const liveLumps = S.lumps.filter(l => !!M.lumpTax[l.src]);
    const lumpSpend = liveLumps.filter(l => l.cat === 'spend').reduce((a, l) => a + n(l.amount), 0);
    const lumpSave = liveLumps.filter(l => l.cat === 'save').reduce((a, l) => a + n(l.amount), 0);
    const lumpInvest = liveLumps.filter(l => l.cat === 'invest').reduce((a, l) => a + n(l.amount), 0);
    const lumpNetAll = S.incomes.reduce((a, i) => a + (i.payout === 'lump' ? (lumpSee(i) || {}).net || 0 : 0), 0);
    const ySave = saveM * 12 + lumpSave, yInvest = investM * 12 + lumpInvest, yNetAll = M.netM * 12 + lumpNetAll;
    const acctY = M.t401 + M.roth + M.hsa + M.hsaEr + M.matchVested;
    const savedY = acctY + yInvest + ySave;
    const totalY = yNetAll + M.t401 + M.roth + M.hsa + M.hsaEr + M.matchVested;
    const rateNum = totalY > 0 ? savedY / totalY * 100 : 0;
    const goalRate = n(P.savingsTarget) || 40;
    const BL = [
      { k:'fx', name:L('固定支出','Fixed costs'), color:'var(--amber)', m:M.fixedM, tgt:'fixed' },
      { k:'sp', name:L('消费','Spending'), color:'var(--violet)', m:spendM, tgt:'env' },
      { k:'rp', name:L('还款','Repayments'), color:this.CAT.repay, m:repayM, tgt:'env' },
      { k:'sv', name:L('储蓄','Saving'), color:'var(--cyan)', m:saveM, tgt:'env' },
      { k:'iv', name:L('投资','Investing'), color:'var(--green)', m:investM, tgt:'env' },
      { k:'mon', name:L('自由支配','Unallocated'), color:'var(--lineH)', m:rem, tgt:'flex' } ];
    /* ---- 跨期总览 ---- */
    const spanFrom = S.spanFrom || S.month;
    const spanTo = S.spanTo && this.monIdx(S.spanTo) >= this.monIdx(spanFrom) ? S.spanTo : this.addMon(spanFrom, 11);
    const spanN = Math.min(600, Math.max(1, this.monIdx(spanTo) - this.monIdx(spanFrom) + 1));
    const spanK = spanN / 12;
    const yrCat = { spend:[L('消费','Spending'), 'var(--violet)'], save:[L('储蓄','Saving'), 'var(--cyan)'], invest:[L('投资','Investing'), 'var(--green)'], repay:[L('还款','Repayments'), this.CAT.repay] };
    /* ---- 实际 + 预测：今天之前的月用实际记账与实收；本月每项取「已花」与「规划」中较大的；之后的月用各月自己的规划 ----
       固定支出：有记账按记账，没记账按分期规划（视为已付）；单笔入账与单笔分配只算本月及以后（过去的已在实收/记账里）；
       已过去但整月没有任何记账和实收的月份，按规划算（多半是还没开始用）。
       还款单列一类（sRepay）：规划里留了信封的全额算，没留的按筛选算。sRpP 是其中还掉的本金，没被筛选当成支出的那部分，欠的少了，算净增财富 */
    const todayMk = this.ym(new Date());
    const lumpIncs = S.incomes.filter(i => i.payout === 'lump');
    const lumpAtM = (i, mk) => { const d = this.monIdx(mk) - this.monIdx(this.lumpMonth(i));
      return i.rep === 'yr' ? (d >= 0 && d % 12 === 0) : d === 0; };
    const spH = S.hist || {}, spHK = Object.keys(spH).sort();
    const plansAt = mk => { if (mk === S.month) return S.plans;
      if (spH[mk] && spH[mk].plans) return spH[mk].plans;
      const k = spHK.filter(x => x < mk && (mk < S.month || x > S.month)).pop();
      return k && spH[k].plans ? spH[k].plans : S.plans; };
    const spCatId = {}, spCatNm = {}, spNk = s => String(s || '').toLowerCase().replace(/\s+/g, '');
    spHK.forEach(m => ((spH[m] || {}).plans || []).forEach(r => { spCatId[r.id] = r.cat; if (r.name) spCatNm[spNk(r.name)] = r.cat; }));
    S.plans.forEach(r => { spCatId[r.id] = r.cat; if (r.name) spCatNm[spNk(r.name)] = r.cat; });
    const spCatOf = k => { const c = spCatId[k] || spCatNm[spNk(envName(k))]; return c === 'invest' || c === 'save' ? c : 'spend'; };
    const spIt = {};
    const spFixBase = r => ({ rid:r.id, name:r.name || L('固定项','Fixed item'), color:'var(--amber)', cat:L('固定','Fixed'), tgt:'fixed' });
    const spEnvBase = (k, c) => { const m = yrCat[c] || yrCat.spend; return { rid:k, name:envName(k), color:k === 'other' ? 'var(--tx3)' : m[1], cat:m[0], tgt:'env' }; };
    const spRpBase = r => ({ rid:r.id, name:this.rowNm(r), color:this.CAT.repay, cat:L('还款','Repayments'), tgt:'env' });
    /* 未来月的到手：按「测算到手 / 固定额」走；如果规划口径是「按实收」，未来还没有实收，就用测算到手，没有测算时用最近 3 个月实收的平均 */
    const spRecent = []; for (let k = 1; k <= 12 && spRecent.length < 3; k++){ const pm = this.addMon(todayMk, -k), inP = d => (d || '').slice(0, 7) === pm;
      const ps = (S.pays || []).filter(q => inP(q.date)); if (ps.length) spRecent.push(sumIn(ps, inP)); }
    const spRecentAvg = spRecent.length ? spRecent.reduce((a, b) => a + b, 0) / spRecent.length : 0;
    const spNetFc = mk => { const c = this.planCfg(mk);
      if (c.mode !== 'pay') return M.netFor(mk);
      const e = M.estFor(mk); return M.payByMonth[mk] > 0 ? M.payByMonth[mk] : e > 0 ? e : spRecentAvg; };
    let sFixed = 0, sSpend = 0, sRepay = 0, sRpP = 0, sSave = 0, sInvest = 0, sNetAll = 0, sNetAct = 0, sLumpNet = 0, sLumpUse = 0, sLumpCnt = 0, spPastN = 0, spCurIn = false;
    const spanMonths = [], sLumpM = [];
    for (let j = 0; j < spanN; j++){
      const mk = this.addMon(spanFrom, j), inM = d => (d || '').slice(0, 7) === mk;
      const mEnts = S.entries.filter(e => this.bmOf(e) === mk), mPays = (S.pays || []).filter(q => inM(q.date));
      let st = mk < todayMk ? 'past' : mk === todayMk ? 'cur' : 'fut';
      if (st === 'past' && !mEnts.length && !mPays.length) st = 'fut';
      if (st === 'past') spPastN++; if (st === 'cur') spCurIn = true;
      const bk = { fx:[0, 0], spend:[0, 0], repay:[0, 0], save:[0, 0], invest:[0, 0] }, pls = plansAt(mk);
      const put = (key, base, grp, act, fc, pr) => { if (act < .005 && fc < .005) return;   /* pr：预计的还款里有多少是还本金，不传就是全部 */
        const o = spIt[key] || (spIt[key] = Object.assign({ act:0, fc:0 }, base)); o.act += act; o.fc += fc;
        const b = bk[grp] || bk.spend; b[0] += act; b[1] += fc; if (grp === 'repay' && FO.repay) sRpP += pr == null ? fc : Math.max(0, Math.min(fc, pr)); };
      /* 之后的月份也可能有已经付掉的（提前交的房租）：和本月一样，每项取已花与规划中较大的 */
      const aEnts = st !== 'fut' ? mEnts : mk > todayMk ? mEnts.filter(e => (e.date || '').slice(0, 7) <= todayMk) : [];
      const aBy = {}, aPd = {}, aBase = {}, aGrp = {}, aPr = {};   /* aBy 算支出的，aPd 付了的（多了报销的那部分） */
      aEnts.forEach(e => { const rr = this.rpTo(e) == null ? null : pls.find(r => r.cat === 'repay' && r.id === this.ek(e)), kk = ck(e), v = rr ? n(e.amount) : rpV(e); let key, base, grp;
        if (rr){ const x = v - this.outCnt(e, { repay:true }); key = 'rp:' + canon(rr.id); grp = 'repay'; base = spRpBase(rr); aPr[key] = (aPr[key] || 0) + x; if (FO.repay) sRpP += x; }
        else if (kk.slice(0, 4) === 'fix:'){ const r = S.fixed.find(x => x.id === kk.slice(4)); key = 'fx:' + kk.slice(4); grp = 'fx';
          base = r ? spFixBase(r) : { rid:null, name:envName(kk), color:'var(--amber)', cat:L('固定','Fixed'), tgt:'fixed' }; }
        else if (this.pjParse(kk)){ key = 'pj'; grp = 'spend'; base = { rid:null, name:L('项目','Projects'), color:'var(--orange)', cat:L('项目','Project'), tgt:null }; }
        else if (kk === 'repay'){ if (!v) return; key = 'rp'; grp = 'repay'; base = { rid:null, name:L('还款','Repayments'), color:this.CAT.repay, cat:L('还款','Repayments'), tgt:null }; }
        else { grp = kk === 'other' ? 'spend' : spCatOf(kk); key = 'env:' + kk; base = spEnvBase(kk, grp); }
        aBy[key] = (aBy[key] || 0) + v; aPd[key] = (aPd[key] || 0) + v + n(e._rb); aBase[key] = base; aGrp[key] = grp; });
      S.fixed.forEach(r => { const key = 'fx:' + r.id, p = this.fixAmt(r, mk), a = aBy[key] || 0, pd = aPd[key] || 0;
        if (pd > 0) put(key, spFixBase(r), 'fx', a, st === 'past' ? 0 : Math.max(0, p - fillOf(a, pd, p)));
        else if (st === 'fut') put(key, spFixBase(r), 'fx', 0, p);
        else put(key, spFixBase(r), 'fx', st === 'past' ? p : 0, st === 'cur' ? p : 0);
        delete aBy[key]; });
      pls.forEach(r => { const kk = canon(r.id), isRp = r.cat === 'repay', key = (isRp ? 'rp:' : 'env:') + kk, grp = r.cat === 'invest' || r.cat === 'save' || isRp ? r.cat : 'spend', p = this.pAmt(r, mk);
        const base = isRp ? spRpBase(r) : Object.assign(spEnvBase(kk, grp), { name:r.name || envName(kk) });
        const a = aBy[key] || 0, pd = aPd[key] || 0, pr = isRp ? this.rpCut(r, mk) - (aPr[key] || 0) : null;
        if (st === 'fut' && !pd) put(key, base, grp, 0, p, pr);
        else put(key, base, grp, a, st === 'past' ? 0 : Math.max(0, p - (r.once ? fillOf(a, pd, p) : a)), pr);
        delete aBy[key]; });
      Object.keys(aBy).forEach(key => put(key, aBase[key], aGrp[key], aBy[key], 0));
      let lnet = 0;
      if (st !== 'past') lumpIncs.forEach(i => { if (!lumpAtM(i, mk)) return;
        const ln = (M.lumpAt(i.id, mk) || {}).net || 0; lnet += ln; sLumpNet += ln; sLumpCnt++; if (sLumpM.indexOf(mk) < 0) sLumpM.push(mk);
        liveLumps.filter(l => l.src === i.id).forEach(l => { sLumpUse += n(l.amount); const grp = l.cat === 'save' || l.cat === 'invest' || l.cat === 'repay' ? l.cat : 'spend', m = yrCat[grp];
          put('lump:' + l.id, { rid:l.id, name:l.name || L('单笔分配','One-off line'), color:m[1], cat:L('单笔','One-off'), tgt:'lump', note0:this.lumpMonth(i).replace('-', '/') }, grp, 0, n(l.amount)); }); });
      const aIn = st === 'fut' ? 0 : sumIn(mPays, inM), fIn = spNetFc(mk) + lnet;
      const inAct = aIn, inFc = st === 'past' ? 0 : Math.max(0, fIn - aIn), net = inAct + inFc;
      sNetAll += net; sNetAct += inAct;
      const fx = bk.fx[0] + bk.fx[1], sp = bk.spend[0] + bk.spend[1], rp = bk.repay[0] + bk.repay[1], sv = bk.save[0] + bk.save[1], iv = bk.invest[0] + bk.invest[1];
      sFixed += fx; sSpend += sp; sRepay += rp; sSave += sv; sInvest += iv;
      spanMonths.push({ mk, st, fx, sp, rp, sv, iv, net, flex:net - fx - sp - rp - sv - iv });
    }
    const sReal = sNetAll > 0, sBase = Math.max(sNetAll, 1), sNetFc = sNetAll - sNetAct;
    const sFlex = sNetAll - sFixed - sSpend - sRepay - sSave - sInvest, sOut = sFixed + sSpend + sRepay - sRpP;
    /* 没分配的分两份：单笔入账还没规划的，和每个月剩下的。后一份才跟表里「每月」那列的自由支配是一回事 */
    const sPool = Math.abs(sLumpNet - sLumpUse) < 1 ? 0 : sLumpNet - sLumpUse, sMon = sFlex - sPool;
    const poolNm = sPool < 0 ? L('单笔池超配','One-off pool over-allocated') : L('单笔池未规划','One-off pool unplanned');
    const spSplit = (a, f) => a > .5 && f > .5 ? L('已发生 ','done ') + F(a) + L(' · 预计 ',' · est. ') + F(f) : a > .5 ? L('已发生','done') : L('预计','est.');
    const yrItems = Object.keys(spIt).map(k => { const o = spIt[k];
      return Object.assign({}, o, { y:o.act + o.fc, note:(o.note0 ? o.note0 + ' · ' : '') + spSplit(o.act, o.fc) }); }).filter(i => i.y >= .01);
    if (sMon > 0.5) yrItems.push({ name:L('未分配结余','Unallocated'), y:sMon, color:'var(--lineH)',
      cat:L('结余','Left'), note:F(sMon / spanN) + L('/月 均','/mo avg'), tgt:'flex' });
    if (sPool > 0.5) yrItems.push({ name:poolNm, y:sPool, color:'var(--tx4)', cat:L('结余','Left'), note:sLumpM.length > 1 ? sLumpCnt + L(' 笔',' items') : (sLumpM[0] || '').replace('-', '/'), tgt:'lump' });
    yrItems.sort((a, b) => b.y - a.y);
    const yrMax = Math.max(1, yrItems.length ? yrItems[0].y : 1);
    const blY = { fx:sFixed, sp:sSpend, rp:sRepay, sv:sSave, iv:sInvest, mon:sMon };
    const BLS = BL.map(b => Object.assign({}, b, { y:blY[b.k] })).filter(b => b.k !== 'rp' || b.y > .005 || S.plans.some(r => r.cat === 'repay' && !this.rpDone(r, S.month))).concat(sPool ? { name:poolNm, color:sPool < 0 ? 'var(--pink)' : 'var(--tx4)', m:null, y:sPool, tgt:'lump' } : []);
    const blsSum = Math.max(BLS.reduce((a, b) => a + Math.max(0, b.y), 0), 1);
    const WL = [
      { name:L('401(k) 自存','401(k) you'), v:M.t401 * spanK, color:'var(--violet)' },
      { name:L('Roth 401(k)','Roth 401(k)'), v:M.roth * spanK, color:'var(--blue)' },
      { name:L('HSA / 医疗账户','HSA'), v:(M.hsa + M.hsaEr) * spanK, color:'var(--cyan)' },
      { name:L('雇主匹配','Employer match'), v:M.matchVested * spanK, color:'var(--pink)' },
      { name:L('投资规划','Investing plan'), v:sInvest, color:'var(--green)' },
      { name:L('储蓄规划','Saving plan'), v:sSave, color:'var(--cyan)' },
      { name:L('还掉的借款','Loans repaid'), v:sRpP, color:this.CAT.repay },
      { name:L('未分配结余','Unallocated'), v:sMon > 0 && sPool > 0 ? sMon : Math.max(0, sFlex), color:'var(--lineH)' },
      { name:poolNm, v:sMon > 0 && sPool > 0 ? sPool : 0, color:'var(--tx4)' }
    ].filter(w => w.v >= .01);
    const wlSum = Math.max(1, WL.reduce((a, w) => a + w.v, 0));
    const taxAdv = (M.t401 + M.roth + M.hsa + M.hsaEr + M.matchVested) * spanK;
    const savedS = taxAdv + sInvest + sSave + sFlex + sRpP;
    const totalS = sNetAll + taxAdv;
    const rateS = totalS > 0 ? savedS / totalS * 100 : 0;
    const planS = taxAdv + sInvest + sSave, planRate = totalS > 0 ? planS / totalS * 100 : 0;
    const investRate = totalS > 0 ? Math.min(rateS, (taxAdv + sInvest) / totalS * 100) : 0;
    const taxAdvPct = totalS > 0 ? taxAdv / totalS * 100 : 0;
    const spCap = spanMonths.map(d => Math.max(d.net, d.fx + d.sp + d.rp + d.sv + d.iv));
    const spMax = Math.max(1, ...spCap);
    const spEvery = spanN <= 14 ? 1 : spanN <= 30 ? 3 : 6;
    const spanCols = spanMonths.map((d, j) => {
      const gap = d.flex < 0 ? -d.flex : 0;
      const segs = [
        { v:d.fx, c:'var(--amber)' }, { v:d.sp, c:'var(--violet)' }, { v:d.rp, c:this.CAT.repay }, { v:d.sv, c:'var(--cyan)' },
        { v:d.iv, c:'var(--green)' }, { v:Math.max(0, d.flex), c:'rgba(143,161,189,.30)' }, { v:gap, c:'var(--red)' }
      ].filter(s => s.v > 0);
      return { label:j % spEvery !== 0 ? '' : mb && spanMonths.length > 8 ? String(+d.mk.slice(5)) : d.mk.slice(2).replace('-', '/'),
        title:d.mk.replace('-', '/') + (d.st === 'past' ? L('（实际）',' (actual)') : d.st === 'cur' ? L('（本月：实际 + 剩余规划）',' (this month: actual + remaining plan)') : L('（预计）',' (forecast)')) + L(' · 到手 ',' · net ') + F(d.net) + L(' · 固定 ',' · fixed ') + F(d.fx)
          + L(' · 消费 ',' · spending ') + F(d.sp) + (d.rp > .005 ? L(' · 还款 ',' · repayments ') + F(d.rp) : '') + L(' · 储蓄 ',' · saving ') + F(d.sv) + L(' · 投资 ',' · investing ') + F(d.iv)
          + (gap > 0 ? L(' · 缺口 ',' · shortfall ') + F(gap) : L(' · 未分配 ',' · unallocated ') + F(Math.max(0, d.flex))),
        colStyle:'height:' + Math.max(1.5, spCap[j] / spMax * 100).toFixed(1) + '%;display:flex;flex-direction:column-reverse;border-radius:5px;overflow:hidden;background:var(--inset)' + (d.st === 'fut' ? ';opacity:.5' : d.st === 'cur' ? ';opacity:.8' : ''),
        segs:segs.map(s => ({ style:'flex:' + s.v + ' 1 0;min-height:1px;background:' + s.c })) };
    });
    const spanLegend = [
      { name:L('固定支出','Fixed'), color:'var(--amber)', v:sFixed },
      { name:L('消费','Spending'), color:'var(--violet)', v:sSpend },
      { name:L('还款','Repayments'), color:this.CAT.repay, v:sRepay },
      { name:L('储蓄','Saving'), color:'var(--cyan)', v:sSave },
      { name:L('投资','Investing'), color:'var(--green)', v:sInvest },
      { name:sFlex < 0 ? L('超支缺口','Shortfall') : L('未分配','Unallocated'),
        color:sFlex < 0 ? 'var(--red)' : 'rgba(143,161,189,.30)', v:Math.abs(sFlex), neg:sFlex < 0 }
    ].filter(l => l.v >= .01);
    const spanLbl = m => m % 12 === 0 ? (m / 12) + L(' 年',' yr') : m + L(' 个月',' mo');
    const setSpan = k => () => this.setState(s => ({ spanFrom:s.month, spanTo:this.addMon(s.month, k - 1) }));
    const isPreset = k => spanFrom === S.month && spanN === k;
    const yrViewCur = S.yrView === 'wealth' ? 'wealth' : 'where';
    /* ---- 记账·跨期实际 ---- */
    const axRel = S.axRel == null ? 6 : S.axRel;
    const axLatest = S.entries.reduce((m, e) => { const k = (e.date || '').slice(0, 7); return k > m ? k : m; }, this.ym(new Date()));
    const axTo = axRel ? axLatest : (S.axTo || S.month).slice(0, 7);
    const axFrom0 = axRel ? this.addMon(axTo, -(axRel - 1)) : (S.axFrom || this.addMon(axTo, -5)).slice(0, 7);
    const axFrom = this.monIdx(axFrom0) <= this.monIdx(axTo) ? axFrom0 : axTo;
    const axEom = m => { const [y, mo] = m.split('-').map(Number); return m + '-' + String(new Date(y, mo, 0).getDate()).padStart(2, '0'); };
    const axFromD = !axRel && S.axFrom && S.axFrom.length === 10 && S.axFrom.slice(0, 7) === axFrom ? S.axFrom : axFrom + '-01';
    const axToD0 = !axRel && S.axTo && S.axTo.length === 10 && S.axTo.slice(0, 7) === axTo ? S.axTo : axEom(axTo);
    const axToD = axToD0 >= axFromD ? axToD0 : axFromD;
    const axN = Math.min(600, Math.max(1, this.monIdx(axTo) - this.monIdx(axFrom) + 1));
    const axMonths = []; for (let i = 0; i < axN; i++) axMonths.push(this.addMon(axFrom, i));
    const inAx = d => { if (!d) return false; const x = d.length === 7 ? d + '-01' : d.slice(0, 10); return x >= axFromD && x <= axToD; };
    const axEnts = S.entries.filter(e => inAx(this.bd(e)));
    const axSpend = axEnts.reduce((a, e) => a + n(e.amount), 0), axSpendF = sumOut(axEnts), axCntF = axEnts.filter(e => this.outCnt(e, FO) > .005 || (!this.outEx(e, FO) && !this.rbAll(e))).length;
    const axIn = sumIn((S.pays || []).filter(p => inAx(p.date)), d => inAx(d));
    const axExOut = {}; axEnts.forEach(e => { const r = this.outEx(e, FO); if (r && r !== 'pj') axExOut[r] = (axExOut[r] || 0) + n(e.amount) - this.outCnt(e, FO); });
    const axExIn = {}; (S.pays || []).filter(p => inAx(p.date)).forEach(q => { const k = q.type || 'none', x = n(q.amount) - this.incBase(q, FI) - (k === 'loan' && FI[k] ? this.offRecs(q.id).reduce((a, r) => a + r.amt, 0) : 0); if (x > 0) axExIn[k] = (axExIn[k] || 0) + x; });
    const axAvgK = ['spend', 'in'].includes(S.axAvgK) ? S.axAvgK : 'left';
    const axMonSer = axMonths.map(m => { const inM = d => (d || '').slice(0, 7) === m;
      const sp = sumOut(axEnts.filter(e => this.bmOf(e) === m)), pi = sumIn((S.pays || []).filter(p => inM(p.date)), inM);
      return { m, spend:sp, 'in':pi, left:pi - sp + this.pjNet(FO, inM) }; });
    const axAvgSer = axMonSer.map(r => ({ m:r.m, v:r[axAvgK] }));
    const axAvgVal = axAvgSer.reduce((a, b) => a + b.v, 0) / Math.max(1, axN);
    const monL = m => { const [y, mm] = m.split('-'); return (axMonths[0].slice(0, 4) === axMonths[axMonths.length - 1].slice(0, 4) ? '' : y.slice(2) + '/') + (E ? mm : (+mm) + '月'); };
    const axPJ = this.pjSum(FO, d => inAx(d)), axC = axPJ.C, axLeft = axIn - axSpendF + axC;
    const axBy = {}, axCntBy = {};
    const axSplit = !!S.axSplit, axGroup = ['type', 'size', 'kw', 'plan'].includes(S.axGroup) ? S.axGroup : 'env', axTypeF = axGroup === 'env' ? (S.axTypeF || null) : null;
    const axCatId = {}, axCatNm = {}, axNk = s => String(s || '').toLowerCase().replace(/\s+/g, '');
    Object.keys(S.hist || {}).forEach(m => (((S.hist[m] || {}).plans) || []).forEach(r => { axCatId[r.id] = r.cat; if (r.name) axCatNm[axNk(r.name)] = r.cat; }));
    S.plans.forEach(r => { axCatId[r.id] = r.cat; if (r.name) axCatNm[axNk(r.name)] = r.cat; });
    const axTypeOf = k => { if (!k || k === 'other') return 'other'; if (k === 'repay') return 'repay'; if (k.slice(0, 3) === 'pj:') return 'pj'; if (k.slice(0, 4) === 'fix:') return 'fix';
      const c = axCatId[k] || axCatNm[axNk(envName(k))]; return c === 'invest' || c === 'save' ? c : 'spend'; };
    const axTypeDef = { pj:[L('项目','Projects'), 'var(--amber)'], fix:[L('固定支出','Fixed costs'), 'var(--blue)'],
      spend:[L('消费','Spending'), this.CAT.spend], save:[L('储蓄','Saving'), this.CAT.save], invest:[L('投资','Investing'), this.CAT.invest], other:[L('未分类','Uncategorized'), 'var(--tx3)'], repay:[L('还款','Repayments'), this.CAT.repay] };
    const axBands = [[20, L('$20 以下','Under $20')], [100, '$20 – 100'], [500, '$100 – 500'], [Infinity, L('$500 以上','$500+')]];
    const axGDef = {}, axOrd = [];
    if (axGroup === 'size') axBands.forEach((b, i) => { axGDef['g:s' + i] = [b[1], ['var(--cyan)', 'var(--blue)', 'var(--violet)', 'var(--pink)'][i]]; axOrd.push('g:s' + i); });
    if (axGroup === 'plan') [['in', L('计划内','Planned'), 'var(--green)'], ['over', L('超出信封额度','Over envelope limit'), 'var(--amber)'], ['none', L('未分类','Uncategorized'), 'var(--tx3)']]
      .forEach(d => { axGDef['g:p' + d[0]] = [d[1], d[2]]; axOrd.push('g:p' + d[0]); });
    const axPlanOf = {};
    if (axGroup === 'plan'){
      const lim = {}, used = {};
      const plansFor = m => m === S.month ? S.plans : (((S.hist || {})[m] || {}).plans || S.plans);
      axEnts.slice().sort((a, b) => (a.date || '').localeCompare(b.date || '')).forEach(e => {
        const k = ck(e), m = this.bmOf(e), v = n(e.amount);
        if (k === 'other'){ axPlanOf[e.id] = [['none', v]]; return; }
        if (k === 'repay' || k.slice(0, 3) === 'pj:' || k.slice(0, 4) === 'fix:'){ axPlanOf[e.id] = [['in', v]]; return; }
        const lk = m + '|' + k;
        if (!(lk in lim)){ const r = plansFor(m).find(p => canon(p.id) === k); lim[lk] = r ? n(r.amount) : 0; }
        const room = Math.max(0, lim[lk] - (used[lk] || 0)), a = Math.min(room, Math.max(0, v));
        used[lk] = (used[lk] || 0) + v;
        axPlanOf[e.id] = [['in', a], ['over', v - a]];
      });
    }
    const axKw = e => { const s = String(e.note || '').trim().replace(/\s+/g, ' '); return s ? s.toLowerCase() : ''; };
    const axByM = {}, axAdd = (e, k, v) => { axBy[k] = (axBy[k] || 0) + v; axCntBy[k] = (axCntBy[k] || 0) + 1;
      const m = this.bmOf(e), o = axByM[m] || (axByM[m] = {}); o[k] = (o[k] || 0) + v; };
    axEnts.forEach(e => { let k = ck(e);
      if (axTypeF && axTypeOf(k) !== axTypeF) return;
      if (axGroup === 'plan'){ (axPlanOf[e.id] || []).forEach(([p, v]) => { if (!v) return; axAdd(e, 'g:p' + p, v); }); return; }
      if (axGroup === 'size'){ const v = Math.abs(n(e.amount)); k = 'g:s' + axBands.findIndex(b => v < b[0]); }
      else if (axGroup === 'kw'){ const w = axKw(e); k = 'g:k' + w;
        if (!axGDef[k]) axGDef[k] = [w ? String(e.note).trim() : L('无备注','No note'), w ? 'var(--violet)' : 'var(--tx3)']; }
      else if (axGroup === 'type') k = 'ty:' + axTypeOf(k);
      else if (!axSplit){ const pp = this.pjParse(k); if (pp && pp.sid) k = this.pjKey(pp.pid); }
      axAdd(e, k, n(e.amount)); });
    let axRows = Object.keys(axBy).map(k => { const ty = k.slice(0, 3) === 'ty:' ? k.slice(3) : null, gd = axGDef[k];
      return { k, ty, grp:!!gd, name:gd ? gd[0] : ty ? axTypeDef[ty][0] : envName(k), v:axBy[k], cnt:axCntBy[k],
        color:gd ? gd[1] : ty ? axTypeDef[ty][1] : (envColor[k] || 'var(--tx3)') }; });
    axRows = axOrd.length ? axRows.sort((a, b) => axOrd.indexOf(a.k) - axOrd.indexOf(b.k)) : axRows.sort((a, b) => b.v - a.v);
    if (axGroup === 'kw' && axRows.length > 15){ const rest = axRows.slice(14);
      axRows = axRows.slice(0, 14).concat([{ k:'g:krest', grp:true, name:L('其他 ','Other ') + rest.length + L(' 项',' notes'), color:'var(--tx4)',
        v:rest.reduce((a, r) => a + r.v, 0), cnt:rest.reduce((a, r) => a + r.cnt, 0), restKeys:rest.map(r => r.k) }]); }
    const axMSeg = m => { const o = axByM[m] || {}; return axRows.map(r => ({ r, v:r.restKeys ? r.restKeys.reduce((a, k) => a + (o[k] || 0), 0) : (o[r.k] || 0) })).filter(s => s.v > 0); };
    const axMax = Math.max(1, axRows.length ? axRows[0].v : 1);
    const axSeries = axMonths.map(m => ({ m,
      sp:S.entries.filter(e => this.bmOf(e) === m).reduce((a, e) => a + n(e.amount), 0),
      net:sumIn((S.pays || []).filter(p => (p.date || '').slice(0, 7) === m), d => (d || '').slice(0, 7) === m) - sumOut(S.entries.filter(e => this.bmOf(e) === m)) + pjC(d => (d || '').slice(0, 7) === m),
      pin:(S.pays || []).filter(p => (p.date || '').slice(0, 7) === m).reduce((a, p) => a + n(p.amount), 0) }));
    const axMMax = Math.max(1, ...axSeries.map(r => Math.max(r.sp, r.pin)));
    const axViewCur = S.axView === 'mon' ? 'mon' : S.axView === 'inc' ? 'inc' : 'cat', axIsInc = axViewCur === 'inc';
    /* 到账来源：区间内每笔实收按类型（或按说明）合计；点类型看该类型下按说明的明细 */
    const axIncG = S.axIncG === 'desc' ? 'desc' : 'type', axIncTF = axIncG === 'desc' ? (S.axIncTF || null) : null;
    const axPTL = this.payTypeList();
    const axPTName = k => k === 'none' ? L('未分类','Untyped') : ((axPTL.find(r => r[0] === k) || [0, String(k).replace(/^c:/, '')])[1]);
    const axPTCols = ['var(--blue)', 'var(--green)', 'var(--violet)', 'var(--amber)', 'var(--cyan)', 'var(--pink)', 'var(--teal)', 'var(--orange)', 'var(--rose)', 'var(--gold)'];
    const axPTColor = k => { if (k === 'none') return 'var(--tx3)'; const i = axPTL.findIndex(r => r[0] === k); return axPTCols[(i < 0 ? 0 : i) % axPTCols.length]; };
    const axPays = (S.pays || []).filter(p => inAx(p.date) && (!axIncTF || (p.type || 'none') === axIncTF));
    const axIncTot = axPays.reduce((a, p) => a + n(p.amount), 0);
    const axIncBy = {};
    axPays.forEach(p => { const tk = p.type || 'none', w = String(p.name || '').trim().replace(/\s+/g, ' ');
      const k = axIncG === 'type' ? tk : 'd:' + w.toLowerCase();
      const o = axIncBy[k] || (axIncBy[k] = { k, ty:axIncG === 'type' ? tk : null, name:axIncG === 'type' ? axPTName(tk) : (w || L('无说明','No description')), color:axPTColor(tk), v:0, cnt:0 });
      o.v += n(p.amount); o.cnt++; });
    const axIncRows0 = Object.keys(axIncBy).map(k => axIncBy[k]).sort((a, b) => b.v - a.v);
    const axIncMax = Math.max(1, ...axIncRows0.map(r => Math.abs(r.v)));
    const axPreset = k => axRel === k;
    const axT = { cat:L('实际去向','Where it went'), mon:L('逐月对比','Month by month'), inc:L('到账来源','Where it came from'),
      incSub:L('这段时间每一类到账的合计 · 共 ','Pay received by type over this window · total ') + F(axIncTot) + (axIncG === 'type' ? L(' · 点一类看明细',' · tap a type for details') : ''),
      catSub:L('这段时间每一类实际记账的合计 · 同名信封跨月合并为一类','Actual entries by category over this window · same-name envelopes merged across months'),
      monSub:L('每月实际支出与实收对比','Actual spending vs pay, month by month') };
    const yrInclStr = L('口径：实际 + 预测 · ', 'Basis: actual + forecast · ')
      + (spPastN ? spPastN + L(' 个已过去的月用实际记账和实收 · ', ' past months use recorded entries and pay · ') : '')
      + (spCurIn ? L('本月每项取已花与规划中较大的 · ', 'this month takes the larger of spent vs plan per line · ') : '')
      + L('之后的月份用各月自己的规划 · 固定支出按分期 · 单笔入账按到账月（', 'later months use each month’s own plan · fixed costs by installment · one-off income by landing month (')
      + sLumpCnt + L(' 笔，合计 ', ', ') + F(sLumpNet) + L('）· 到手已发生 ', ') · net in so far ') + F(sNetAct) + L('，预计 ', ', forecast ') + F(sNetFc)
      + L(' · 401(k)/HSA/雇主匹配按年额折算', ' · 401(k)/HSA/match prorated from the annual amount');
    const usePctNum = planTotal > 0 ? actual / planTotal * 100 : 0;
    const useCol = usePctNum > 100 ? 'var(--red)' : usePctNum > alert ? 'var(--amber)' : 'var(--green)';

    /* ===== 试用图表：桑基 / 半环仪表 / 瀑布 / 矩形树图（在「显示图表」里逐个开关） ===== */
    const nK = v => (v < 0 ? '−' : '') + this.fmtK(Math.abs(v));
    const ymL = m => String(m || '').replace('-', '/');
    /* SVG 里的文字和 <title> 用 createElement 生成（模板插值会包 span，在 SVG 里不显示）；
       全局 CSS 有 svg text{fill/字号/等宽字体}，这里用行内 style 覆盖 */
    const hE = React.createElement, tSt = (fs, fill, extra) => Object.assign({ fontFamily:'inherit', fontSize:fs + 'px', fill }, extra || {});
    const txtHalo = { paintOrder:'stroke', stroke:'var(--card)', strokeWidth:4, strokeLinejoin:'round' };

    /* --- 瀑布：跨期实际的时间范围内，实收 − 各类记账 = 结余 --- */
    const wfBy = {}; axEnts.forEach(e => { const ty = axTypeOf(ck(e)); wfBy[ty] = (wfBy[ty] || 0) + rpV(e); });
    const wfSteps = [{ name:L('实收','Pay in'), d:axIn, kind:'in' }].concat(['fix', 'spend', 'pj', 'other', 'repay', 'save', 'invest']
      .filter(k => Math.abs(wfBy[k] || 0) > 0.5).map(k => ({ name:axTypeDef[k][0], d:-wfBy[k], kind:k, color:axTypeDef[k][1] })));
    let wfCum = 0; const wfBars = wfSteps.map(s => { const a = wfCum; wfCum += s.d; return Object.assign({}, s, { a, b:wfCum }); });
    wfBars.push({ name:L('结余','Left'), a:0, b:wfCum, d:wfCum, kind:'end' });
    const wfHi = Math.max(1, ...wfBars.map(b => Math.max(b.a, b.b))), wfLo = Math.min(0, ...wfBars.map(b => Math.min(b.a, b.b)));
    const wfStag = mb && wfBars.length > 5, WX0 = mb ? 40 : 50, WX1 = mb ? 358 : 474, WY0 = 22, WY1 = 196, wfY = v => WY0 + (wfHi - v) / (wfHi - wfLo) * (WY1 - WY0);
    const wfStep = (WX1 - WX0) / wfBars.length, wfBw = Math.min(42, wfStep * 0.62);
    const wfV = { vb:mb ? '0 0 360 ' + (wfStag ? 236 : 224) : '0 0 480 228', gx1:mb ? '38' : '46', gx2:mb ? '360' : '476', title:L('收支瀑布 · 瀑布图','Where pay went · Waterfall'),
      note:ymL(axFrom) + (axFrom !== axTo ? ' – ' + ymL(axTo) : '') + L(' · 同「跨期实际」的时间范围 · 储蓄和投资也算作去向，结余 = 实收 − 全部记账',' · same window as Actuals · saving & investing count as outflows'),
      grid:(() => { const raw = (wfHi - wfLo) / 4, p10 = Math.pow(10, Math.floor(Math.log10(raw || 1))), st = [1, 2, 2.5, 5, 10].map(m => m * p10).find(s => s >= raw) || raw, out = [];
        for (let v = Math.ceil(wfLo / st) * st; v <= wfHi + 1e-6; v += st) out.push({ y:wfY(v).toFixed(1), ty:(wfY(v) + 3).toFixed(1), label:this.fmtK(v) });
        return out; })(),
      zeroY:wfY(0).toFixed(1),
      bars:wfBars.map((b, i) => { const x = WX0 + wfStep * i + (wfStep - wfBw) / 2, top = wfY(Math.max(b.a, b.b)), bot = wfY(Math.min(b.a, b.b));
        const col = b.kind === 'in' ? 'var(--tx2)' : b.kind === 'end' ? (b.b >= 0 ? 'var(--blue)' : 'var(--red)') : b.color;
        return { x:x.toFixed(1), y:top.toFixed(1), w:wfBw.toFixed(1), h:Math.max(1.5, bot - top).toFixed(1), fill:col,
          cx:(x + wfBw / 2).toFixed(1), ly:(top - 6).toFixed(1), ny:wfStag && i % 2 ? '231' : mb ? '214' : '216',
          lab:b.kind === 'end' ? nK(b.b) : (b.d >= 0 ? '+' : '−') + this.fmtK(Math.abs(b.d)),
          labFill:b.kind === 'end' ? (b.b >= 0 ? 'var(--tx)' : 'var(--red)') : 'var(--tx2)', labW:b.kind === 'end' ? '800' : '600',
          name:b.name, nameW:b.kind === 'end' || b.kind === 'in' ? '700' : '400', tip:b.name + ' · ' + F(b.d) }; }),
      links:wfBars.slice(0, -1).map((b, i) => { const x = WX0 + wfStep * i + (wfStep - wfBw) / 2 + wfBw, y = wfY(b.b).toFixed(1);
        return { x1:x.toFixed(1), x2:(x + wfStep - wfBw).toFixed(1), y }; }),
      empty:axIn <= 0 && !axEnts.length };
    wfV.els = wfV.grid.map((g, i) => hE('text', { key:'g' + i, x:mb ? 34 : 40, y:g.ty, textAnchor:'end', style:{ fontSize:'9.5px' } }, g.label))
      .concat(wfV.bars.map((b, i) => hE('rect', { key:'r' + i, x:b.x, y:b.y, width:b.w, height:b.h, rx:4, fill:b.fill }, hE('title', null, b.tip))))
      .concat(wfV.bars.map((b, i) => hE('text', { key:'v' + i, x:b.cx, y:b.ly, textAnchor:'middle', style:tSt(10.5, b.labFill, { fontWeight:b.labW, fontVariantNumeric:'tabular-nums' }) }, b.lab)))
      .concat(wfV.bars.map((b, i) => hE('text', { key:'n' + i, x:b.cx, y:b.ny, textAnchor:'middle', style:tSt(10.5, 'var(--tx2)', { fontWeight:b.nameW }) }, b.name)));

    /* --- 桑基：跨期实际时间范围内，真实到账（按到账类型）→ 实收 → 真实记账（按类型）+ 结余；支出超过到账时左侧多一条「动用存款」 --- */
    const inAxD = d => inAx(d);
    const skSrcBy = {};
    (S.pays || []).filter(q => inAx(q.date)).forEach(q => { const k = q.type || 'none', v = this.incCounted(q, FI, FO); if (v > 0) skSrcBy[k] = (skSrcBy[k] || 0) + v; });
    const skSrcs = Object.keys(skSrcBy).filter(k => skSrcBy[k] > 0.5).map(k => ({ name:axPTName(k), v:skSrcBy[k], color:axPTColor(k) })).sort((a, b) => b.v - a.v);
    const skOff = this.offInc(FI, FO, inAxD);
    if (skOff > 0.5) skSrcs.push({ name:L('借款抵扣','Loan offsets'), v:skOff, color:'var(--teal)' });
    const skInSum = skSrcs.reduce((a, s) => a + s.v, 0);
    const skOuts = ['fix', 'spend', 'pj', 'other', 'repay', 'save', 'invest'].filter(k => (wfBy[k] || 0) > 0.5)
      .map(k => ({ name:axTypeDef[k][0], v:wfBy[k], color:axTypeDef[k][1] })).sort((a, b) => b.v - a.v);
    const skOutSum = skOuts.reduce((a, o) => a + o.v, 0);
    /* 结余 = 到账 − 记账。为正：右侧多一条灰色「结余」；为负：不虚构来源，中间节点比到账长出的那段画成红色虚线框，标「结余 −$X」 */
    const skLeft = skInSum - skOutSum, skGap = skLeft < -0.5 ? -skLeft : 0;
    if (skLeft > 0.5) skOuts.push({ name:L('结余','Left over'), v:skLeft, color:'var(--lineH)' });
    const skMid = Math.max(skInSum, skOutSum);
    const SKH = mb ? 420 : 340, SKT = mb ? 26 : 12, SKG = 10, SKW = mb ? 9 : 12, SX0 = mb ? 0 : 190, SX1 = mb ? 170 : 470, SX2 = mb ? 351 : 750;
    const skScale = skMid > 0 ? (SKH - 2 * SKT - SKG * Math.max(skSrcs.length - 1, skOuts.length - 1, 0)) / skMid : 0;
    const skRib = (xs, a0, a1, xt, b0, b1) => { const xm = (xs + xt) / 2, f = v => v.toFixed(1);
      return 'M' + xs + ' ' + f(a0) + 'C' + xm + ' ' + f(a0) + ' ' + xm + ' ' + f(b0) + ' ' + xt + ' ' + f(b0)
        + 'L' + xt + ' ' + f(b1) + 'C' + xm + ' ' + f(b1) + ' ' + xm + ' ' + f(a1) + ' ' + xs + ' ' + f(a1) + 'Z'; };
    const skNodes = [], skLinks = [], skLabels = [];
    const skLab = (arr, x, anchor) => { let last = -99; arr.slice().sort((a, b) => a.cy - b.cy).forEach(l => { const y = Math.max(l.cy + 4, last + 16); last = y; skLabels.push({ x, y, anchor, name:l.name, val:l.val, col:l.col }); }); };
    const skPct = v => skInSum > 0 ? ' · ' + (v / skInSum * 100).toFixed(0) + '%' : '';   /* 占比都按「实收」算：支出超过到账时，右侧合计会超过 100% */
    if (skScale > 0){
      const midTop = SKT, midH = skInSum * skScale;
      skNodes.push({ x:SX1, y:midTop, h:midH, color:'var(--blue)' });
      if (skGap){ const gh = skGap * skScale;
        skNodes.push({ x:SX1, y:midTop + midH, h:gh, color:'var(--red)', dashed:true });
        if (!mb) skLab([{ cy:midTop + midH + gh / 2, name:L('结余','Left over'), val:nK(-skGap), col:'var(--red)' }], SX1 - 10, 'end'); }
      let y0 = SKT, inY = midTop; const lab0 = [];
      skSrcs.forEach(s => { const h = s.v * skScale; skNodes.push({ x:SX0, y:y0, h, color:s.color });
        skLinks.push({ d:skRib(SX0 + SKW, y0, y0 + h, SX1, inY, inY + h), color:s.color, tip:s.name + ' · ' + F(s.v) + skPct(s.v) });
        lab0.push({ cy:y0 + h / 2, name:s.name, val:nK(s.v) + skPct(s.v) }); inY += h; y0 += h + SKG; });
      skLab(lab0, mb ? SKW + 6 : SX0 - 10, mb ? 'start' : 'end');
      skLab([{ cy:mb ? midTop - 12 : midTop + midH / 2, name:L('实收','Pay in'), val:nK(skInSum) }], mb ? SX1 + SKW / 2 : SX1 + SKW + 8, mb ? 'middle' : 'start');
      let y2 = SKT, outY = midTop; const lab2 = [];
      skOuts.forEach(o => { const h = o.v * skScale; skNodes.push({ x:SX2, y:y2, h, color:o.color });
        skLinks.push({ d:skRib(SX1 + SKW, outY, outY + h, SX2, y2, y2 + h), color:o.color, tip:o.name + ' · ' + F(o.v) + skPct(o.v) });
        lab2.push({ cy:y2 + h / 2, name:o.name, val:nK(o.v) + skPct(o.v) }); outY += h; y2 += h + SKG; });
      skLab(lab2, mb ? SX2 - 6 : SX2 + SKW + 8, mb ? 'end' : 'start');
    }
    /* 手机上「结余」写在最下面，免得和两边的字叠在一起 */
    if (mb && skGap && skScale > 0) skLab([{ cy:Math.max(...skNodes.map(nd => nd.y + nd.h), ...skLabels.map(l => l.y)) + 14, name:L('结余','Left over'), val:nK(-skGap), col:'var(--red)' }], SX1 + SKW / 2, 'middle');
    const skEls = skLinks.map((l, i) => hE('path', { key:'l' + i, d:l.d, fill:l.color, fillOpacity:0.28 }, hE('title', null, l.tip)))
      .concat(skNodes.map((nd, i) => nd.dashed
        ? hE('rect', { key:'n' + i, x:nd.x + 0.75, y:(nd.y + 0.75).toFixed(1), width:SKW - 1.5, height:Math.max(2, nd.h - 1.5).toFixed(1), rx:3, fill:nd.color, fillOpacity:0.12, stroke:nd.color, strokeWidth:1.5, strokeDasharray:'4 3' })
        : hE('rect', { key:'n' + i, x:nd.x, y:nd.y.toFixed(1), width:SKW, height:Math.max(2, nd.h).toFixed(1), rx:3, fill:nd.color })))
      .concat(skLabels.map((t, i) => hE('text', { key:'t' + i, x:t.x, y:t.y.toFixed(1), textAnchor:t.anchor, style:tSt(12.5, t.col || 'var(--tx)', txtHalo) },
        hE('tspan', { style:{ fontWeight:700 } }, t.name), hE('tspan', { dx:6, style:{ fill:t.col || 'var(--tx3)' } }, t.val))));
    const skV = { vb:mb ? '0 0 360 ' + Math.ceil(Math.max(120, ...skNodes.map(nd => nd.y + nd.h + 6), ...skLabels.map(l => l.y + 8))) : '0 0 960 340', els:skEls, empty:!(skScale > 0),
      title:L('资金流向 · 桑基图','Money flow · Sankey'),
      note:ymL(axFrom) + (axFrom !== axTo ? ' – ' + ymL(axTo) : '') + L(' · 同「跨期实际」的时间范围 · 左：真实到账（按到账类型），右：真实记账（按类型），占比按实收算',' · same window as Actuals · left: pay received by type, right: entries by type, % of pay in')
        + (skGap ? L(' · 结余 ',' · left over ') + nK(-skGap) : '') };

    /* --- 矩形树图（squarified） --- */
    const sqz = (vals, x, y, w, h) => {
      const items = vals.filter(o => o.v > 0), tot = items.reduce((a, o) => a + o.v, 0), out = [];
      if (!tot || w <= 0 || h <= 0) return out;
      const sc = w * h / tot; items.forEach(o => { o.a = o.v * sc; });
      let rx = x, ry = y, rw = w, rh = h, row = [];
      const worst = (r, side) => { const s = r.reduce((a, o) => a + o.a, 0); let mx = 0, mn = Infinity; r.forEach(o => { mx = Math.max(mx, o.a); mn = Math.min(mn, o.a); });
        return Math.max(side * side * mx / (s * s), s * s / (side * side * mn)); };
      const flush = () => { const s = row.reduce((a, o) => a + o.a, 0); if (!s) return;
        if (rw >= rh){ const cw = s / rh; let cy = ry; row.forEach(o => { const ch = o.a / cw; o.r = { x:rx, y:cy, w:cw, h:ch }; out.push(o); cy += ch; }); rx += cw; rw -= cw; }
        else { const ch = s / rw; let cx = rx; row.forEach(o => { const cw = o.a / ch; o.r = { x:cx, y:ry, w:cw, h:ch }; out.push(o); cx += cw; }); ry += ch; rh -= ch; }
        row = []; };
      items.forEach(o => { const side = Math.min(rw, rh);
        if (!row.length || worst(row.concat([o]), side) <= worst(row, side)) row.push(o); else { flush(); row.push(o); } });
      flush(); return out; };
    /* 树图样式：平铺色块（不画分组框），同一类挨在一起、同色系按金额由深到浅；分类放在上方图例里。
       文字大小跟着色块大小走（cqw = 容器宽度的百分比），大块大字、小块只写名字、太小就只留悬停提示 */
    const TMW = mb ? 400 : 1000, TMH = mb ? 440 : 312;   /* 和容器 16:5 一致：仪表盘常见宽度下高度约 420px，和最早的观感一样，但色块不再被压扁 */
    const tmPos = (r, W, H) => 'left:' + (r.x / W * 100).toFixed(3) + '%;top:' + (r.y / H * 100).toFixed(3) + '%;width:' + (Math.max(0, r.w) / W * 100).toFixed(3) + '%;height:' + (Math.max(0, r.h) / H * 100).toFixed(3) + '%';
    const tmCard = 'background:var(--card);border:1px solid var(--line);border-radius:14px;padding:18px', tmArea = 'position:relative;width:100%;container-type:inline-size;aspect-ratio:';
    const tmBuild = (groups, W = TMW, H = TMH, fmt = nK) => {
      const gs = groups.filter(g => g.v > 0.5).map(g => Object.assign({}, g, { items:g.items.filter(i => i.v > 0.5).map(i => Object.assign({}, i)) })).sort((a, b) => b.v - a.v);
      const tot = gs.reduce((a, g) => a + g.v, 0) || 1, cells = [], pd = mb ? 1 : 1000 / W;
      const legend = gs.map(g => ({ name:g.name, color:g.color, fV:fmt(g.v), pct:(g.v / tot * 100).toFixed(0) + '%' }));
      sqz(gs, 0, 0, W, H).forEach(g => { const r = g.r, G = 3;
        const its = g.items.sort((a, b) => b.v - a.v), nI = its.length;
        its.forEach((it, rank) => { it.mix = Math.round(84 - 32 * (nI > 1 ? rank / (nI - 1) : 0)); });
        sqz(its, r.x + G, r.y + G, r.w - 2 * G, r.h - 2 * G).forEach(it => { const q = it.r, P = 2;
          const fs = Math.max(9.5, Math.min(17, q.w / 7.5, q.h / 3.2)), showN = q.w > 50 && q.h > (mb ? 28 : 26), showV = q.w > 58 && q.h > Math.max(mb ? 46 : 0, fs * 2.9 + 10);
          const pc = (it.v / tot * 100), pcS = pc >= 10 ? pc.toFixed(0) : pc.toFixed(1);
          /* 估算名字宽度（中文按 1 个字号宽、其他按 0.58），放不下、或者金额行没显示时，悬停弹出完整信息 */
          const twoLine = q.h > fs * 4.8 && q.w > 90;
          const estW = Array.from(String(it.name || '')).reduce((a, ch) => a + (/[⺀-鿿＀-￯]/.test(ch) ? 1 : 0.58), 0) * fs;
          const needTip = !showN || !showV || estW > (q.w - 2 * P - 24) * (twoLine ? 2 : 1) * 0.97;
          const cx = q.x + q.w / 2, topRow = q.y < 50;
          cells.push({ box:'position:absolute;' + tmPos({ x:q.x + P, y:q.y + P, w:q.w - 2 * P, h:q.h - 2 * P }, W, H),
            tip:needTip, tipName:it.name, tipGroup:g.name, tipAmt:F(it.v), tipPct:pcS + '%',
            tipStyle:'position:absolute;z-index:31;pointer-events:none;min-width:150px;max-width:260px;padding:9px 11px;border-radius:9px;background:var(--card2, var(--card));border:1px solid var(--lineH);box-shadow:0 10px 28px rgba(0,0,0,.35);'
              + (topRow ? 'top:calc(100% + 6px);' : 'bottom:calc(100% + 6px);')
              + (cx < 140 ? 'left:0;' : cx > W - 140 ? 'right:0;' : 'left:50%;transform:translateX(-50%);'),
            style:'position:absolute;inset:0'
              + ';border-radius:' + (q.w > 30 && q.h > 30 ? 8 : 4) + 'px;overflow:hidden;box-sizing:border-box;cursor:default;display:flex;flex-direction:column;gap:2px'
              + ';padding:' + (showN ? 'clamp(5px,' + (0.9 * pd).toFixed(2) + 'cqw,13px) clamp(7px,' + (1.1 * pd).toFixed(2) + 'cqw,15px)' : '0')
              + ';background:color-mix(in srgb, ' + g.color + ' ' + it.mix + '%, var(--card));color:var(--tx)',
            nameStyle:'font-size:clamp(11px,' + (fs * 100 / W).toFixed(2) + 'cqw,21px);font-weight:700;line-height:1.2;overflow:hidden;'
              + (twoLine ? 'display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;word-break:break-word' : 'white-space:nowrap;text-overflow:ellipsis'),
            valStyle:'font-size:clamp(10px,' + (fs * 72 / W).toFixed(2) + 'cqw,15px);font-weight:500;opacity:.78;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums',
            name:showN ? it.name : '', val:showV ? fmt(it.v) + ' · ' + pcS + '%' : '',
            title:g.name + ' › ' + it.name + ' · ' + F(it.v) + ' · ' + pcS + '%' }); }); });
      return { legend, cells, empty:!cells.length, tot, card:'grid-column:1 / -1;' + tmCard, area:tmArea + (mb ? '10 / 11' : '16 / 5') }; };
    const tmCards = [];
    if (isOn('tmP')){ const G = {};
      yrItems.forEach(i => { const k = i.cat || '—'; const g = G[k] || (G[k] = { name:k, color:i.color, v:0, items:[] }); g.v += i.y; g.items.push({ name:i.name, v:i.y }); });
      const b = tmBuild(Object.keys(G).map(k => G[k]));
      tmCards.push(Object.assign(b, { title:L('规划去向 · 矩形树图','Plan allocation · Treemap'),
        note:ymL(spanFrom) + ' – ' + ymL(spanTo) + L(' · 同「规划总览 · 资金去向」（实际 + 预测） · 合计 ',' · same as Plan overview (actual + forecast) · total ') + F(b.tot),
        emptyL:L('这段时间还没有规划','Nothing planned in this window') })); }
    if (isOn('tmA')){ const G = {};
      axEnts.forEach(e => { const k = ck(e), ty = axTypeOf(k), d = axTypeDef[ty] || axTypeDef.other, v = n(e.amount), nm = envName(k);
        const g = G[ty] || (G[ty] = { name:d[0], color:d[1], v:0, by:{} }); g.v += v; g.by[nm] = (g.by[nm] || 0) + v; });
      const b = tmBuild(Object.keys(G).map(k => ({ name:G[k].name, color:G[k].color, v:G[k].v, items:Object.keys(G[k].by).map(nm => ({ name:nm, v:G[k].by[nm] })) })));
      tmCards.push(Object.assign(b, { title:L('实际去向 · 矩形树图','Actual spending · Treemap'),
        note:ymL(axFrom) + (axFrom !== axTo ? ' – ' + ymL(axTo) : '') + L(' · 同「跨期实际」的时间范围 · 合计 ',' · same window as Actuals · total ') + F(b.tot),
        emptyL:L('这段时间还没有记账','No entries in this window') })); }

    const qDateCur = S.qDate || (isCur ? this.isoLocal(today) : S.month + '-01');
    const qBmCur = this.qBmOf(qDateCur), qShift = qBmCur !== qDateCur.slice(0, 7);
    const autoPj = projs.find(p => p.auto && !p.closed && pjIn(p, qDateCur)) || null;
    const qEnvCur = this.rpKey(S.qEnv) || (autoPj ? this.pjKey(autoPj.id) : this.qEnvDef(S, qDateCur));
    const OPTB = 'display:block;width:100%;text-align:left;border-radius:6px;';
    const projsOpen = projs.filter(p => !p.closed);
    const flatPj = projsOpen.filter(p => !(p.subs || []).length);
    /* 能选的种类，一个月一份（raw 是那个月自己的，all 再加上别的月份的信封）。记一笔时算在哪个月，列的就是哪个月的 */
    /* 还款能关联的借款：还没还清的，加上正选着的那笔 */
    const rpOpt = q => ({ id:'repay:' + q.id, label:envName('repay:' + q.id), sub:loanDue(q) }), rpLive = q => this.dueO(q) > .005 || S.qEnv === 'repay:' + q.id;
    const rpOpts = loansBy.filter(rpLive).map(rpOpt);
    const optMemo = {}, optsAt = mk => { if (optMemo[mk]) return optMemo[mk];
      const bk = this.bookAt(S, mk), fx = bk.fixed || [], rpDup = {}, noLoan = rpOpts.length ? { sub:T.rpNoRec } : {}, raw = [{ h:L('月度信封','Monthly envelopes') }].concat(
        /* 留给还款的信封，存的是 repay（optId），下面「借款」那一组就不重复列了 */
        bk.plans.map(r => { const q = this.rowLoan(r), id = this.optId(r.id, mk); if (r.cat === 'repay') rpDup[id] = 1; return Object.assign({ id, label:this.rowNm(r) }, r.cat === 'repay' ? { rp:1, off:!!q && !rpLive(q) } : {}, q ? { sub:loanDue(q) } : r.cat === 'repay' ? noLoan : {}); }).filter(o => !o.off),
        [{ id:'other', label:L('未分类','Uncategorized') }]);
      if (flatPj.length) {
        raw.push({ h:L('项目','Projects') });
        flatPj.forEach(p => raw.push({ id:this.pjKey(p.id), label:p.name || L('项目','Project') }));
      }
      projsOpen.filter(p => (p.subs || []).length).forEach(p => {
        raw.push({ h:L('项目 · ','Project · ') + (p.name || L('项目','Project')) });
        (p.subs || []).forEach(sb => raw.push({ id:this.pjKey(p.id, sb.id), label:sb.name || L('子项','Sub-item') }));
      });
      const used = id => mk === S.month ? (fixPaid[id] || 0) > 0 : S.entries.some(e => e.env === 'fix:' + id && this.bmOf(e) === mk);
      if (fx.length){
        raw.push({ h:L('固定支出','Fixed costs') });
        fx.filter(r => this.fixAmt(r, mk) > 0 || used(r.id) || S.qEnv === 'fix:' + r.id).forEach(r => raw.push({ id:'fix:' + r.id, label:r.name || L('固定项','Fixed item') }));
      }
      const rps = rpOpts.concat(Object.assign({ id:'repay', label:envName('repay') }, noLoan)).filter(o => !rpDup[o.id]); if (rps.length) raw.push({ h:L('借款','Loans') }, ...rps);
      const own = {}, seen = {}; bk.plans.forEach(r => { own[canon(r.id)] = 1; });
      const more = Object.keys(envMeta).filter(id => envLive[id] && !own[canon(id)] && envMeta[id].name && !this.rpBk().any[id])
        .map(id => canon(id)).filter(k => seen[k] ? false : (seen[k] = 1))
        .map(k => ({ id:k, label:envMeta[k].name, m:envMeta[k].m })).sort((a, b) => (b.m || '').localeCompare(a.m || ''));
      return optMemo[mk] = { raw, all:more.length ? raw.concat([{ h:L('其他月份的信封','Envelopes from other months') }], more) : raw }; };
    const rawOptsAll = optsAt(S.month).all, qOpts = optsAt(qBmCur).raw;
    const qEq = (S.qEnvQ || '').trim().toLowerCase().replace(/\s+/g, '');
    const qHit = o => this.optHit(o, qEq);
    const qFilt = !qEq ? qOpts : qOpts.filter((o, i) => {
      if (!o.h) return qHit(o);
      for (let j = i + 1; j < qOpts.length && !qOpts[j].h; j++)
        if (qHit(qOpts[j])) return true;
      return false;
    });
    this._qEnvFirst = (qFilt.find(o => !o.h) || {}).id;
    /* 小窗最下面的「算在」一次挪一个月。高度按能选的几个月里最长的那份留好，换月份、搜索时那一行都不动，不会点偏 */
    const bmKs = this.bmOpts(qDateCur).map(o => o.k), bmI = bmKs.indexOf(qBmCur), bmTo = k => () => { if (bmKs[bmI + k]) this.setState({ qBm:bmKs[bmI + k] }); };
    const optH = mk => optsAt(mk).raw.reduce((a, o) => a + (o.h ? 28 : o.sub ? 49 : 34), 40);
    const pjOpts = qFilt.map(o => o.h
      ? { label:o.h, oStyle:OPTB + 'font-size:10px;letter-spacing:.14em;color:var(--tx3);padding:9px 9px 3px;pointer-events:none' }
      : { id:o.id, label:o.label, sub:o.sub, oStyle:OPTB + 'font-size:12.5px;padding:7px 9px;color:' + (o.id === this.optId(qEnvCur, qBmCur) ? 'var(--tx);background:var(--sel)' : 'var(--tx2)'),
          pick:() => this.setState({ qEnv:o.id, qEnvOpen:false, qEnvQ:'' }) });
    /* 已经记过的那笔，还的借款可能已经还清了：把它自己的补进来 */
    const optsOf = e => { const o = this.bmOf(e) === (e.date || '').slice(0, 7) ? rawOptsAll : optsAt(this.bmOf(e)).all, q = this.rpLoanOf(e), i = o.findIndex(x => x.id === 'repay');
      return !q || o.some(x => x.id === 'repay:' + q.id) ? o : o.slice(0, i).concat(rpOpt(q), o.slice(i)); };
    const rowEnvOpts = e => optsOf(e).map(o => o.h
      ? { label:o.h, oStyle:OPTB + 'font-size:10px;letter-spacing:.14em;color:var(--tx3);padding:8px 9px 3px;pointer-events:none' }
      : { label:o.label, sub:o.sub, oStyle:OPTB + 'font-size:12px;padding:6px 9px;color:' + (o.id === this.optId(e.env || 'other', this.bmOf(e)) ? 'var(--tx);background:var(--sel)' : 'var(--tx2)'),
          pick:() => this.setState(s => ({ envEdit:null,
            entries:s.entries.map(x => x.id === e.id ? Object.assign({}, x, { env:o.id }) : x) })) });

    const wipeScope = (S.wipe || {}).scope || 'entries';
    const wipeArm = !!(S.wipe || {}).arm;
    const wipeOk = ((S.wipe || {}).text || '').trim().toUpperCase() === (E ? 'RESET' : '清空');

    /* ---------- balance: liquid vs invested, from this tool's own numbers ---------- */
    const OB = (S.openBal && typeof S.openBal === 'object') ? S.openBal : {};
    const obL = n(OB.liquid), obI = n(OB.invest), obS = n(OB.save), obFrom = OB.asOf || '';
    const mSet = {};
    S.entries.forEach(e => { if (e.date) mSet[e.date.slice(0, 7)] = 1; });
    (S.pays || []).forEach(p => { if (p.date) mSet[p.date.slice(0, 7)] = 1; });
    (Array.isArray(S.accts) ? S.accts : []).forEach(a => { if (a.date) mSet[a.date.slice(0, 7)] = 1; });
    (Array.isArray(S.invWd) ? S.invWd : []).forEach(a => { if (a && a.date) mSet[a.date.slice(0, 7)] = 1; });
    const SW = (S.swaps || []).filter(w => w && w.date && n(w.net)); SW.forEach(w => mSet[w.date.slice(0, 7)] = 1);
    Object.keys(S.hist || {}).forEach(m => mSet[m] = 1);
    mSet[S.month] = 1;
    const nowM = this.ym(new Date());
    const obDay = obFrom ? (obFrom.length >= 10 ? obFrom : obFrom.slice(0, 7) + '-01') : '';
    const fromM = obDay ? obDay.slice(0, 7) : '';
    const balMonths = Object.keys(mSet).filter(m => (!fromM || m >= fromM) && m <= nowM).sort();
    const planFor = m => ((S.hist || {})[m] || {}).plans || S.plans;
    /* 余额只用真实数据：起始余额、实收工资、记账、账户入账记录；测算不进余额 */
    const acctList = (Array.isArray(S.accts) ? S.accts : []).filter(a => a && a.date);
    const acctM = acctList.filter(a => a.date.slice(0, 7) === S.month).reduce((s2, a) => s2 + n(a.amount), 0);
    const acctYTD = acctList.filter(a => a.date.slice(0, 4) === S.month.slice(0, 4)).reduce((s2, a) => s2 + n(a.amount), 0);
    let bL = obL, bI = obI, bS = obS;
    let acctTot = 0;
    /* 「账户构成」这张图：账户 → 来源，和 bS 同时累加，合计永远等于仪表盘上的「账户」 */
    const acG = {}, acAdd = (g, name, color, item, v) => { const o = acG[g] || (acG[g] = { name, color, v:0, by:{} }); o.v += v; o.by[item] = (o.by[item] || 0) + v; };
    if (obS) acAdd('ob', L('起始余额','Opening'), 'var(--tx2)', L('起始余额','Opening'), obS);
    const invEv = [];
    /* 投资/储蓄归属按信封名跨月合并：任何月份里同名信封标为投资，所有月份的这类记账都算本金 */
    const catByName = {}, catById = {};
    const nk = s => String(s || '').toLowerCase().replace(/\s+/g, '');
    const allPl = []; Object.keys(S.hist || {}).forEach(m => (((S.hist[m] || {}).plans) || []).forEach(r => allPl.push(r))); S.plans.forEach(r => allPl.push(r));
    allPl.forEach(r => { if (r.cat === 'invest' || r.cat === 'save') { catById[r.id] = r.cat; if (r.name) catByName[nk(r.name)] = r.cat; } });
    allPl.forEach(r => { if (r.name && catByName[nk(r.name)] && !catById[r.id]) catById[r.id] = catByName[nk(r.name)]; });
    const nameById = {}; allPl.forEach(r => { nameById[r.id] = r.name; });
    const WD = (Array.isArray(S.invWd) ? S.invWd : []).filter(w => w && w.date);
    /* 报销到的钱，哪天到的哪天加回来；到这个月为止还没报销到的 */
    const rbBk = S.entries.filter(e => e._rbD).map(e => ({ e, d:e._rbD, v:n(e._rb) }));
    const rbPend = S.entries.reduce((a, e) => a + (e._rb && (e.date || '').slice(0, 7) <= nowM && !(e._rbD && e._rbD.slice(0, 7) <= nowM) ? n(e._rb) : 0), 0);
    const balRows = balMonths.map(m => {
      const cut = (obDay && m === fromM) ? obDay : '';
      const dim = this.daysIn(m);
      const frac = cut ? Math.max(0, (dim - parseInt(cut.slice(8), 10) + 1)) / dim : 1;
      const es = S.entries.filter(e => (e.date || '').slice(0, 7) === m && (!cut || (e.date || '') >= cut));
      const inv = {}, svm = {}; Object.keys(catById).forEach(id => { if (catById[id] === 'invest') inv[id] = 1; else svm[id] = 1; });
      const spend = es.reduce((a, e) => a + this.paidV(e), 0) - rbBk.reduce((a, x) => a + (x.d.slice(0, 7) === m && (!cut || x.d >= cut) ? x.v : 0), 0);
      const invOut = es.filter(e => inv[e.env]).reduce((a, e) => { if (!e._o || cv.sum) invEv.push({ d:e.date, v:n(e.amount), k:'in', src:nameById[e.env] || '' }); return a + n(e.amount); }, 0);
      const wdOut = WD.filter(w => w.date.slice(0, 7) === m && (!cut || w.date >= cut)).reduce((a, w) => { invEv.push({ d:w.date, v:-n(w.amount), k:'wd', id:w.id }); return a + n(w.amount); }, 0);
      const savOut = es.filter(e => svm[e.env]).reduce((a, e) => { acAdd('save', L('储蓄','Savings'), this.CAT.save, nameById[e.env] || L('储蓄','Savings'), n(e.amount)); return a + n(e.amount); }, 0);
      const income = (S.pays || []).filter(q => (q.date || '').slice(0, 7) === m && (!cut || (q.date || '') >= cut)).reduce((a, q) => a + n(q.amount), 0);
      const acctIn = acctList.filter(a => (a.date || '').slice(0, 7) === m && (!cut || (a.date || '') >= cut))
        .reduce((s2, a) => { const k = this.ACCT_KINDS.find(x => x.id === (a.kind || 't401')) || this.ACCT_KINDS[0]; acAdd(k.g, k.g, k.c, E ? k.en : k.zh, n(a.amount)); return s2 + n(a.amount); }, 0);
      acctTot += acctIn;
      const swIn = SW.filter(w => w.date.slice(0, 7) === m && (!cut || w.date >= cut)).reduce((a, w) => a + n(w.net), 0);
      bL += income - spend + wdOut + swIn;
      bI += invOut - wdOut;
      bS += savOut + acctIn;   /* 账户 = 储蓄信封 + 进入账户（401(k)、HSA 等） */
      return { m, liquid:bL, invest:bI, save:bS };
    });
    /* ---------- 对账：用户输入某天核算后的真实流动余额 ----------
       账面(D) = 起始流动余额 + 起算日~D 的实收 − 记账 + 报销到的 + 投资取出 ± 换汇（和上面逐月算法同口径，只是截到某一天）
       每条对账记下一个固定的「校正额」= 校正余额 − 当时显示余额，从对账日期起生效。
       显示的流动余额 = 账面 + 日期 ≤ 该时点的所有校正额之和 → 对账当天显示值 = 输入的校正余额，之后的记账照常加减 */
    const rcAsOf = D => { let v = obL; const ok = d => !!d && (!obDay || d >= obDay) && d <= D;
      (S.pays || []).forEach(q => { if (ok(q.date)) v += n(q.amount); });
      S.entries.forEach(e => { if (ok(e.date)) v -= this.paidV(e); });
      rbBk.forEach(x => { if (ok(x.d)) v += x.v; });
      WD.forEach(w => { if (ok(w.date)) v += n(w.amount); });
      SW.forEach(w => { if (ok(w.date)) v += n(w.net); });
      return v; };
    const RC = (Array.isArray(S.recons) ? S.recons : []).filter(r => r && r.date)
      .slice().sort((a, b) => (a.date + '|' + (a.at || '')).localeCompare(b.date + '|' + (b.at || '')));
    const rcCor = RC.map(r => n(r.real) - n(r.shown));
    const rcAdjAt = D => RC.reduce((a, r, i) => a + (r.date <= D ? rcCor[i] : 0), 0);
    balRows.forEach(row => { row.bookLiquid = row.liquid; row.liquid += rcAdjAt(row.m + '-31'); });
    const balNow = balRows.length ? balRows[balRows.length - 1] : { liquid:obL + rcAdjAt('9999-12-31'), bookLiquid:obL, invest:obI, save:obS };
    /* 账户构成：半宽，正好和左边的瀑布图一样高 */
    if (isOn('acct')){ const AW = mb ? 400 : 500, AH = mb ? 240 : 228;
      const b = tmBuild(Object.keys(acG).map(k => ({ name:acG[k].name, color:acG[k].color, v:acG[k].v, items:Object.keys(acG[k].by).map(nm => ({ name:nm, v:acG[k].by[nm] })) })), AW, AH, F);
      tmCards.unshift(Object.assign(b, { k:'acct', title:L('账户构成 · 矩形树图','Accounts · Treemap'), note:L('合计 ','total ') + F(balNow.save || 0), emptyL:L('还没有账户记录','Nothing in accounts yet'),
        card:'display:flex;flex-direction:column;scroll-margin-top:calc(env(safe-area-inset-top) + 72px);' + tmCard, area:b.empty ? 'display:none' : 'flex:1 1 auto;' + tmArea + AW + ' / ' + AH })); }
    /* 流动余额按当前筛选：真实余额 − (不筛选净额 − 筛选后净额)，区间 = 起算日 ~ 本月 */
    const balFltCnt = (FO.fix ? 1 : 0) + (FO.pj ? 1 : 0) + (FO.repay ? 1 : 0) + Object.keys(FI).filter(k => FI[k]).length;
    const inBal = d => !!d && (!obDay || d >= obDay) && d.slice(0, 7) <= nowM;
    const balPs = (S.pays || []).filter(q => inBal(q.date)), balEs = S.entries.filter(e => inBal(e.date));
    const balFltAdj = balFltCnt ? (sumIn(balPs, inBal) - balEs.reduce((a, e) => a + this.outCnt(e, Object.assign({}, FO, { inv:false }), inBal), 0) + this.pjNet(FO, inBal, true)) - (balPs.reduce((a, q) => a + n(q.amount), 0) - balEs.reduce((a, e) => a + n(e.amount), 0)) + rbPend : 0;   /* 报销的部分不算支出，还没到账的在这里先加上 */
    const balLiqF = balNow.liquid + balFltAdj;
    const balAdjOf = (FOx, FIx) => { const sv = this._FI; this._FI = FIx;
      const inc = balPs.reduce((a, q) => a + this.incCounted(q, FIx, FOx), 0) + this.offInc(FIx, FOx, inBal);
      const out = balEs.reduce((a, e) => a + this.outCnt(e, Object.assign({}, FOx, { inv:false }), inBal), 0);
      const r = inc - out + this.pjNet(FOx, inBal, true) - (balPs.reduce((a, q) => a + n(q.amount), 0) - balEs.reduce((a, e) => a + n(e.amount), 0));
      this._FI = sv; return r; };
    const balFltRows = []; if (balFltCnt) {
      /* 借款和还款都不计：合起来就是还没还的那部分，写成一行 */
      const both = FI.loan && FO.repay, rpS = (fo, fi) => [Object.assign({}, fo, { repay:true }), fi];
      const steps = this.payTypeList().concat([['none', L('未分类','Untyped')]]).filter(([k]) => FI[k])
        .map(([k, lb]) => [k === 'loan' && both ? L('待还借款','Loans owed') : lb, (fo, fi) => [k === 'loan' && both ? rpS(fo)[0] : fo, Object.assign({}, fi, { [k]:true })]]);
      if (FO.repay && !both) steps.push([L('还款','Repayments'), rpS]);
      if (FO.fix) steps.push([L('固定支出','Fixed costs'), (fo, fi) => [Object.assign({}, fo, { fix:true }), fi]]);
      if (FO.pj) steps.push([FO.pj === 'non' ? L('非报销项目','Non-reimb projects') : FO.pj === 'all' ? L('项目','Projects') : L('可报销项目','Reimb projects'),
        (fo, fi) => [Object.assign({}, fo, { pj:FO.pj, pjPend:FO.pjPend }), fi]]);
      let fo = { fix:false, pj:'', pjPend:false, inv:false, repay:false }, fi = {}, prev = 0;
      steps.forEach(([lb, ap]) => { [fo, fi] = ap(fo, fi); const cur = balAdjOf(fo, fi), d = cur - prev; prev = cur;
        if (Math.abs(d) >= 0.5) balFltRows.push({ v:(d < 0 ? '−' : '+') + F(Math.abs(d)), k:lb }); });
      if (rbPend >= 0.5) balFltRows.push({ v:'+' + F(rbPend), k:T.rbDue });
    }
    /* ---- 投资市值快照：成本自动算，市值手动记 ---- */
    const MV = (Array.isArray(S.mv) ? S.mv : []).filter(x => x && x.date)
      .slice().sort((a, b) => a.date < b.date ? -1 : 1);
    /* 按天累计：起始投资额 + 截至该日的投资信封记账 */
    const costAt = d => invEv.reduce((v, x) => (x.d || '') <= d ? v + x.v : v, obI);
    const mEnd = m => m + '-' + String(this.daysIn(m)).padStart(2, '0');
    const mvValsRaw = balRows.map(r => {
      const sn = MV.filter(x => x.date.slice(0, 7) <= r.m);
      if (!sn.length) return r.invest;
      const s0 = sn[sn.length - 1];
      return n(s0.value) + (costAt(mEnd(r.m)) - costAt(s0.date));
    });
    const hasMv = MV.length > 0;
    const costNow = balNow.invest;
    const mvNow = hasMv ? (n(MV[MV.length - 1].value) + (costNow - costAt(MV[MV.length - 1].date))) : obI;
    const mvGain = mvNow - costNow;
    const lastSnap = hasMv ? MV[MV.length - 1] : null;
    const snapAge = lastSnap ? this.monIdx(nowM) - this.monIdx(lastSnap.date.slice(0, 7)) : 99;
    const mvStale = hasMv ? snapAge >= 1 : costNow > 0.5;
    const balInvShown = hasMv ? mvNow : costNow;
    /* ---- 投资板块：流水 / 按月 / 按信封 / 市值记录 ---- */
    const invTab = S.invTab || 'flow', invForm = S.invForm || null;
    const evAsc = invEv.map((x, i) => Object.assign({ i }, x)).sort((a, b) => (a.d || '') < (b.d || '') ? -1 : (a.d || '') > (b.d || '') ? 1 : a.i - b.i);
    let runC = obI; evAsc.forEach(x => { runC += x.v; x.after = runC; });
    const kindL = { in:L('投入','In'), wd:L('取出','Out') };
    const invFlow = evAsc.slice().reverse().map(x => ({ date:(x.d || '').slice(2).replace(/-/g, '/'),
      kind:kindL[x.k], kindStyle:'color:' + (x.k === 'wd' ? 'var(--orange)' : 'var(--tx2)'),
      src:x.k === 'wd' ? L('回到流动余额','To liquid balance') : (x.src || '—'),
      fAmt:(x.v < 0 ? '−' : '+') + F(Math.abs(x.v)), amtStyle:x.k === 'wd' ? 'color:var(--orange)' : '',
      fAfter:F(Math.max(0, x.after)),
      onDel:x.k === 'wd' ? () => this.setState(s => ({ invWd:(s.invWd || []).filter(w => w.id !== x.id) })) : null }));
    if (obI > 0.005) invFlow.push({ date:(obDay || '').slice(2).replace(/-/g, '/'), kind:L('起始','Opening'), kindStyle:'color:var(--tx3)',
      src:L('起始投资额','Opening balance'), fAmt:F(obI), amtStyle:'color:var(--tx3)', fAfter:F(obI), onDel:null });
    const invMo = {}; evAsc.forEach(x => { const m = (x.d || '').slice(0, 7); if (!m) return;
      const o = invMo[m] || (invMo[m] = { in:0, out:0 }); if (x.v < 0) o.out -= x.v; else o.in += x.v; });
    const invMoKeys = Object.keys(invMo).sort().reverse();
    const invMoMax = Math.max.apply(null, invMoKeys.map(m => Math.abs(invMo[m].in - invMo[m].out)).concat([1]));
    const invMonths = invMoKeys.map(m => { const o = invMo[m], net = o.in - o.out;
      return { m:m.replace('-', '/'), fIn:o.in ? F(o.in) : '—', fOut:o.out ? F(o.out) : '—', fEnd:F(Math.max(0, costAt(mEnd(m)))),
        fNet:(net < 0 ? '−' : '+') + F(Math.abs(net)), netStyle:'color:' + (net < 0 ? 'var(--orange)' : 'var(--tx)'),
        barStyle:'height:100%;width:' + (Math.abs(net) / invMoMax * 100) + '%;background:' + (net < 0 ? 'var(--orange)' : 'var(--tx2)') + ';border-radius:4px' }; });
    const invEnvM = {}; evAsc.filter(x => x.k !== 'wd').forEach(x => { const k = nk(x.src) || '—';
      const o = invEnvM[k] || (invEnvM[k] = { name:x.src || '—', v:0 }); o.v += x.v; });
    const invEnvL = Object.keys(invEnvM).map(k => invEnvM[k]).sort((a, b) => b.v - a.v);
    const wdTot = evAsc.filter(x => x.k === 'wd').reduce((a, x) => a - x.v, 0);
    const invEnvMax = Math.max.apply(null, invEnvL.map(o => o.v).concat([obI, wdTot, 1]));
    const envBar = (v, c) => 'height:100%;width:' + (v / invEnvMax * 100) + '%;background:' + c + ';border-radius:2px';
    const invEnvs = invEnvL.map(o => ({ name:o.name, fAmt:F(o.v), rowStyle:'', barStyle:envBar(o.v, 'var(--tx2)') }))
      .concat(obI > 0.005 ? [{ name:L('起始投资额','Opening balance'), fAmt:F(obI), rowStyle:'color:var(--tx3)', barStyle:envBar(obI, 'var(--tx4)') }] : [])
      .concat(wdTot > 0.005 ? [{ name:L('已取出','Withdrawn'), fAmt:'−' + F(wdTot), rowStyle:'color:var(--orange)', barStyle:envBar(wdTot, 'var(--orange)') }] : []);
    const yNow = nowM.slice(0, 4);
    const invYtd = evAsc.filter(x => (x.d || '').slice(0, 4) === yNow).reduce((a, x) => a + x.v, 0);
    const costShown = Math.max(0, costNow);
    const WDD = S.wdDraft || {}, wdV = n(WDD.value) / (cv.sum && (S.cvP || {}).inv === 'CNY' ? n(S.fxr) || 1 : 1);
    const ivToday = this.isoLocal(new Date());
    const ivStart = obDay || (evAsc[0] && evAsc[0].d) || (MV[0] && MV[0].date) || ivToday;
    const ivDn = d => new Date(d + 'T00:00:00').getTime() / 86400000;
    const ivSpan = Math.max(1, ivDn(ivToday) - ivDn(ivStart));
    const ivX = d => Math.max(0, Math.min(1000, (ivDn(d) - ivDn(ivStart)) / ivSpan * 1000));
    const ivCostP = [[ivStart, obI]]; evAsc.filter(x => (x.d || '') >= ivStart).forEach(x => ivCostP.push([x.d, Math.max(0, x.after)]));
    const ivMvP = MV.filter(x => x.date >= ivStart).map(x => [x.date, n(x.value)]);
    if (hasMv && (!ivMvP.length || ivMvP[ivMvP.length - 1][0] < ivToday)) ivMvP.push([ivToday, mvNow]);
    const ivMax = Math.max.apply(null, ivCostP.map(p => p[1]).concat(ivMvP.map(p => p[1]), [1])) * 1.05;
    const ivY = v => (140 - Math.max(0, v) / ivMax * 130).toFixed(1);
    let ivCostD = 'M0 ' + ivY(obI);
    ivCostP.slice(1).forEach(p => { ivCostD += ' H' + ivX(p[0]).toFixed(1) + ' V' + ivY(p[1]); });
    ivCostD += ' H1000';
    const ivMvD = ivMvP.map((p, i) => (i ? 'L' : 'M') + ivX(p[0]).toFixed(1) + ' ' + ivY(p[1])).join(' ');
    const balLast = balRows.length > 1 ? balRows[balRows.length - 2] : null;
    const balDelta = balLast ? balNow.liquid - balLast.liquid : 0;
    const balLabels = balRows.map(r => r.m.slice(2).replace('-', '/'));
    const bal = this.mkLine([
      { name:L('流动余额','Liquid balance'), color:'var(--blue)', vals:balRows.map(r => r.liquid), w:2.4, area:'rgba(90,162,255,.12)' },
      { name:L('账户','Accounts'), color:'var(--cyan)', vals:balRows.map(r => r.save), w:2 },
      { name:hasMv ? L('投入成本','Cost basis') : L('总投资额','Total invested'), color:'var(--green)',
        vals:balRows.map(r => r.invest), w:2, dash:hasMv ? '4 4' : null } ]
      .concat(hasMv ? [{ name:L('投资市值','Market value'), color:'var(--gold)', vals:mvValsRaw, w:2.4 }] : []), balLabels);

    /* ---------- savings goals ---------- */
    const GL = Array.isArray(S.goals) ? S.goals : [];
    const envGoal = {};
    S.plans.forEach(r => { if (r.cat === 'save' && r.goal) envGoal[r.id] = r.goal; });
    Object.keys(S.hist || {}).forEach(m => ((S.hist[m] || {}).plans || []).forEach(r => {
      if (r.cat === 'save' && r.goal) envGoal[r.id] = r.goal; }));
    const goalFromEnv = {};
    S.entries.forEach(e => { const gid = envGoal[e.env]; if (gid) goalFromEnv[gid] = (goalFromEnv[gid] || 0) + n(e.amount); });
    const goals = GL.map(g => {
      const auto = goalFromEnv[g.id] || 0;
      const tgt = n(g.target), sav = n(g.saved) + auto, pct = tgt > 0 ? Math.min(100, sav / tgt * 100) : 0;
      const left = Math.max(0, tgt - sav);
      let moLeft = 0, dayLeft = 0, past = false;
      if (g.due){ const d = new Date(g.due + 'T00:00:00'), now = new Date();
        const t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        past = d < t0;
        dayLeft = Math.round((d - t0) / 86400000);
        moLeft = Math.max(0, (d.getFullYear() - now.getFullYear()) * 12 + (d.getMonth() - now.getMonth())); }
      const need = moLeft > 0 ? left / moLeft : left;
      return Object.assign({}, g, this.rowH('goals', g), {
        fSaved:F(sav), fTarget:F(tgt), pctLabel:tgt > 0 ? pct.toFixed(0) + '%' : '—',
        autoNote:auto > 0 ? (L('含信封 ','incl. envelope ') + F(auto)) : '',
        barStyle:'height:100%;width:' + pct + '%;background:' + (pct >= 100 ? 'var(--green)' : 'var(--blue)'),
        needLabel:tgt <= 0 ? L('先填个目标金额','Set a target')
          : left <= 0 ? L('已达成','Reached')
          : past ? (L('已过期 · 还差 ','Past due · ') + F(left))
          : (moLeft > 0 ? (L('还需 ','Need ') + F(need) + L('/月 · 剩 ','/mo · ') + moLeft + L(' 个月',' mo left'))
            : (L('还差 ','Need ') + F(left) + L(' · 剩 ',' · ') + dayLeft + L(' 天',' days left'))),
        needStyle:'color:' + (tgt <= 0 ? 'var(--tx3)' : left <= 0 ? 'var(--green)' : past ? 'var(--amber)' : 'var(--tx3)'),
        savedInput:g.saved == null ? '' : this.og(g).saved,
        onSaved:e => this.upd('goals', g.id, 'saved', e.target.value),
        onTarget:e => this.upd('goals', g.id, 'target', e.target.value),
        onDue:e => this.upd('goals', g.id, 'due', e.target.value),
        onDel:() => this.setState(s => ({ goals:(Array.isArray(s.goals) ? s.goals : []).filter(x => x.id !== g.id) })),
        bump:() => this.upd('goals', g.id, 'saved', n(g.saved) + Math.max(50, Math.round(n(g.target) / 20 / 10) * 10)) });
    });

    /* ---------- impulse spending ---------- */
    const impMonths = []; for (let k = 5; k >= 0; k--) impMonths.push(this.shiftMonth(S.month, -k));
    const impBy = impMonths.map(m => S.entries.filter(e => e.imp && this.bmOf(e) === m).reduce((a, e) => a + n(e.amount), 0));
    const impAllBy = impMonths.map(m => S.entries.filter(e => this.bmOf(e) === m).reduce((a, e) => a + n(e.amount), 0));
    const impMax = Math.max.apply(null, impAllBy.concat([1]));
    const impCols = impMonths.map((m, i) => ({ label:m.slice(5) + (E ? '' : '月'),
      fAmt:impBy[i] > 0 ? F(impBy[i]) : '',
      pct:impAllBy[i] > 0 ? (impBy[i] / impAllBy[i] * 100).toFixed(0) + '%' : '',
      barStyle:'width:100%;height:' + Math.max(2, impBy[i] / impMax * 100) + '%;background:var(--orange);border-radius:4px 4px 0 0',
      ghostStyle:'width:100%;height:' + Math.max(2, impAllBy[i] / impMax * 100) + '%;background:rgba(143,161,189,.16);border-radius:4px 4px 0 0' }));
    const impTot = impBy.reduce((a, b) => a + b, 0), impAll = impAllBy.reduce((a, b) => a + b, 0);
    const impNote = impAll > 0
      ? (L('近 6 个月 ','Last 6 months ') + F(impTot) + L(' · 占总支出 ',' · ') + (impTot / impAll * 100).toFixed(1) + '%')
      : L('还没标记过 · 在流水里点 ※ 标记一笔','Nothing flagged yet · click ※ on an entry in the ledger');


    const cloudSt = { wait:T.cWait, ok:T.cOk, save:T.cSave, offline:T.cOff, none:T.cNone, err:T.cErr }[S.cloud] || '', cpD = window.__tnCopy && new Date(window.__tnCopy.at), cloudShort = cpD ? L('副本 ','Copy ') + (cpD.getMonth() + 1) + '/' + cpD.getDate() + ' ' + cpD.toTimeString().slice(0, 5) : cloudSt, cloudBad = !cpD && ['offline','none','err'].indexOf(S.cloud) >= 0;
    return {
      isD:!mb, appName:(window.__tnWeb && S.appName) || 'Truenet', nameFix:!window.__tnWeb, nameBtn:!!window.__tnWeb && !S.nameEd, nameEd:!!window.__tnWeb && !!S.nameEd, nameDraft:S.nameDraft || '',
      nameGo:() => this.nameGo(), onName:e => this.setState({ nameDraft:e.target.value }), nameOk:() => this.nameSet(true),
      nameKey:e => { if ((e.nativeEvent || {}).isComposing || e.keyCode === 229) return; if (e.key === 'Enter') { e.preventDefault(); this.nameSet(true); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.nameSet(false); } },
      cloudOn:!!window.__tnWeb, cloudOff:!window.__tnWeb, cloudLive:!window.__tnCopy, hasKey:!!window.TruenetKey, cloudShort, cloudBad, cloudNow:() => this.cloudNow(),
      cloudAtL:S.cloudAt && !cpD ? T.cLast + ' ' + new Date(S.cloudAt).toTimeString().slice(0, 5) : '', syncTitleL:window.__tnWeb ? T.cloudL : T.syncTitle, vbL:mb ? '0 0 360 200' : '0 0 480 200', vbX:mb ? '354' : '474',
      $x:{ F, L, E, envName, envNmAt, envOf, envColor, canon, optsAt, optsOf, monthEntries, dayEntries, monthRows, dayTot, lead, days, dayNow, isCur, pjUsed, pjSubUsed, pjHold, pjSubHold, fixLogged, fixPaid,
        bud:{ net:M.netM, fixed:M.fixedM, spend:spendM, repay:repayM, save:saveM, invest:investM, rem } },
      fBalLiquid:F(balNow.liquid), balFltOn:balFltCnt > 0, balFltL:L('按当前筛选','With filter'),
      /* ---------- 对账面板 ---------- */
      ...(() => {
        const today = this.isoLocal(), D0 = S.rcDraft || {}, dDate = D0.date || today, dReal = D0.real == null ? '' : D0.real;
        const sgn = v => (v < -0.005 ? '−' : v > 0.005 ? '+' : '') + F(Math.abs(v));
        const shownAt = D => rcAsOf(D) + rcAdjAt(D);
        const dShown = shownAt(dDate), dHas = String(dReal).trim() !== '' && isFinite(Number(dReal)), dDiff = dHas ? Number(dReal) - dShown : 0;
        const last = RC.length ? RC[RC.length - 1] : null, lastRes = rcAdjAt('9999-12-31');
        const arm = S.rcDelArm || null;
        const saveRcV = v => { const s0 = String(v == null ? '' : v).trim(); if (s0 === '' || !isFinite(Number(s0)) || !dDate || dDate > today) return;
          const rec = this.withCur({ id:this.uid(), date:dDate, real:Number(s0), shown:Math.round(dShown * 100) / 100, note:(D0.note || '').trim(), at:new Date().toISOString() }, cv.X);
          this.setState(s => ({ recons:(Array.isArray(s.recons) ? s.recons : []).concat(rec), rcDraft:{ date:this.isoLocal(), real:'', note:'' } })); };
        const recs = RC.map((r, i) => {
          /* 最新一次（当前起作用的）对账高亮：日期黄、校正余额白、显示余额蓝、校正额红；更早的记录统一灰 */
          const diff0 = rcCor[i], cur = i === RC.length - 1;
          return { date:r.date.replace(/-/g, '/'), fReal:F(n(r.real)), fShown:F(n(r.shown)), fDiff:sgn(diff0),
            dateStyle:'color:' + (cur ? 'var(--amber);font-weight:700' : 'var(--tx3)'),
            realStyle:'font-weight:700;color:' + (cur ? 'var(--tx)' : 'var(--tx3)'),
            shownStyle:cur ? 'font-weight:700;color:var(--blue)' : 'color:var(--tx3)',
            diffStyle:'font-weight:700;color:' + (cur ? 'var(--red)' : 'var(--tx3)'),
            note:r.note || '', onNote:ev => { const v = ev.target.value; this.setState(s => ({ recons:(s.recons || []).map(x => x.id === r.id ? Object.assign({}, x, { note:v }) : x) })); },
            delL:arm === r.id ? L('确认删除','Confirm') : '×', delStyle:arm === r.id ? 'color:var(--red);border:1px solid var(--red);border-radius:6px;padding:1px 7px;font-size:11.5px' : 'color:var(--tx3);font-size:15px;padding:0 4px',
            onDel:() => { if (arm === r.id) this.setState(s => ({ recons:(s.recons || []).filter(x => x.id !== r.id), rcDelArm:null })); else this.setState({ rcDelArm:r.id }); } };
        }).reverse();
        return {
          rcOpen:!!S.rcOpen,
          rcBtnLabel:L('对账','Reconcile') + (last ? ' · ' + last.date.slice(5).replace('-', '/') : ''),
          rcBtnStyle:S.rcOpen ? 'border:1px solid var(--blue);color:var(--blue);background:var(--sel)' : 'border:1px solid var(--line);color:var(--tx2)',
          toggleRc:() => this.setState(s => ({ rcOpen:!s.rcOpen, rcDraft:s.rcOpen ? null : { date:this.isoLocal(), real:'', note:'' }, rcDelArm:null })),
          rcNoteMain:last ? L('已校正：','Corrected: ') + F(n(last.real)) + ' / ' + sgn(rcCor[RC.length - 1]) + '  ' + last.date.replace(/-/g, '/') : '',
          rcNoteStyle:'font-size:12px;font-variant-numeric:tabular-nums;color:' + (Math.abs(rcCor[RC.length - 1] || 0) < 0.5 ? 'var(--tx3)' : 'var(--amber)'),
          rcBook:F(balNow.bookLiquid != null ? balNow.bookLiquid : balNow.liquid), rcAdjNow:sgn(lastRes), rcShownNow:F(balNow.liquid),
          rcDDate:dDate, rcDReal:dReal, rcDNote:D0.note || '', rcToday:today,
          rcDShownL:dDate.slice(5).replace('-', '/') + L(' 显示余额',' shown'), rcDShown:F(dShown), rcDDiff:dHas ? sgn(dDiff) : '—',
          /* 大数字里还包含所选日期之后、本月内已提前记下的到账/记账；列出来，免得两个数对不上 */
          ...(() => { const inLater = d => !!d && d > dDate && (!obDay || d >= obDay) && d.slice(0, 7) <= nowM;
            const xs = [].concat(
              (S.pays || []).filter(q => inLater(q.date)).map(q => ({ d:q.date, name:q.name || L('到账','Pay'), v:n(q.amount) })),
              S.entries.filter(e => inLater(e.date)).map(e => ({ d:e.date, name:e.note || envName(canon(e.env || 'other')), v:-this.paidV(e) })),
              rbBk.filter(x => inLater(x.d)).map(x => ({ d:x.d, name:(x.e.note || envName(canon(x.e.env || 'other'))) + L(' · 报销',' · reimbursed'), v:x.v })),
              WD.filter(w => inLater(w.date)).map(w => ({ d:w.date, name:L('投资取出','Withdrawal'), v:n(w.amount) })),
              SW.filter(w => inLater(w.date)).map(w => ({ d:w.date, name:L('换汇','Exchange'), v:n(w.net) }))).filter(x => x.v).sort((a, b) => a.d.localeCompare(b.d));
            const tot = xs.reduce((a, x) => a + x.v, 0);
            return { rcLaterOn:xs.length > 0,
              rcLaterL:L('大数字另含 ','Big number also has ') + dDate.slice(5).replace('-', '/') + L(' 之后已记的 ',' later: ') + xs.length + L(' 笔 ',' items ') + sgn(tot) + (xs.length <= 4 ? '：' : ''),
              rcLater:xs.length <= 4 ? xs.map(x => ({ d:x.d.slice(5).replace('-', '/'), name:x.name, v:sgn(x.v), style:'color:' + (x.v < 0 ? 'var(--red)' : 'var(--green)') })) : [] }; })(),
          rcDDiffStyle:'font-size:20px;font-weight:800;font-variant-numeric:tabular-nums;color:' + (!dHas || Math.abs(dDiff) < 0.5 ? 'var(--tx2)' : dDiff < 0 ? 'var(--red)' : 'var(--green)'),
          onRcDate:ev => { const v = ev.target.value; this.setState(s => ({ rcDraft:Object.assign({}, s.rcDraft, { date:v }) })); },
          onRcReal:ev => { const v = ev.target.value; this.setState(s => ({ rcDraft:Object.assign({}, s.rcDraft, { real:v }) })); },
          onRcNote:ev => { const v = ev.target.value; this.setState(s => ({ rcDraft:Object.assign({}, s.rcDraft, { note:v }) })); },
          rcCanSave:dHas && !!dDate && dDate <= today,
          rcSaveStyle:dHas && dDate <= today ? 'background:var(--blue);color:var(--inset2);font-weight:700;border:1px solid var(--blue)' : 'border:1px solid var(--line);color:var(--tx4);cursor:not-allowed',
          saveRc:() => saveRcV(dReal),
          /* 校正余额框里按回车直接记录，不用等备注 */
          rcRealKey:ev => { if (ev.key === 'Enter') { ev.preventDefault(); saveRcV(ev.target.value); } },
          rcRecs:recs, rcHasRecs:recs.length > 0
        };
      })(),
      fBalLiqF:(balLiqF < 0 ? '−' : '') + F(Math.abs(balLiqF)), balLiqFStyle:'color:' + (balLiqF < 0 ? 'var(--red)' : 'var(--tx)'),
      goAcct:() => { const go = () => setTimeout(() => { const el = document.querySelector('[data-ch=acct]'); if (!el) return;
          el.scrollIntoView({ behavior:'smooth', block:mb ? 'start' : 'center' });
          try { el.animate([{ borderColor:'var(--cyan)' }, { borderColor:'var(--cyan)', offset:.65 }, { borderColor:'var(--line)' }], { duration:2000 }); } catch (err) {} }, 60);
        if (isOn('acct')) go(); else this.setState(s => ({ dashOn:Object.assign({}, s.dashOn, { acct:true }) }), go); },
      balFltRows, fBalSave:F(balNow.save || 0), fBalInvest:F(balInvShown),
      fBalTotal:F(balNow.liquid + (balNow.save || 0) + balInvShown),
      balInvL:hasMv ? L('投资市值','Market value') : L('总投资额','Total invested'),
      balSaveSub:'', balTotalSub:balFltCnt ? L('按当前筛选 ','With filter ') + (balNow.liquid + balFltAdj + (balNow.save || 0) + balInvShown < 0 ? '−' : '') + F(Math.abs(balNow.liquid + balFltAdj + (balNow.save || 0) + balInvShown)) : hasMv ? L('含市值','incl. market value') : '',
      balTotalSubStyle:balFltCnt ? 'color:var(--tx)' : 'color:var(--tx4)',
      hasMvNote:hasMv, mvGainStyle:'color:' + (mvGain < 0 ? 'var(--red)' : 'var(--green)'),
      mvGainNote:hasMv
        ? (L('成本 ','cost ') + F(costNow) + ' · ' + (mvGain < 0 ? '−' : '+') + F(Math.abs(mvGain))
           + (costNow > 0 ? ' (' + (mvGain < 0 ? '−' : '+') + Math.abs(mvGain / costNow * 100).toFixed(1) + '%)' : ''))
        : '',
      mvDateL:L('市值日期','As of'), mvValL:L('当前总市值','Total market value'),
      mvSaveL:L('保存快照','Save'), mvEmptyL:L('还没有市值记录','No snapshots yet'),
      mvOpen:!!S.mvOpen,
      toggleMv:() => this.setState(s => ({ mvOpen:!s.mvOpen, invForm:null })),
      mvBtnLabel:L('投资','Investments') + '  ' + F(hasMv ? mvNow : costShown) + (S.mvOpen ? '  ▴' : '  ▾'),
      invStats:[
        { label:L('本金','Principal'), val:F(costShown), sub:'', style:'' },
        { label:hasMv ? (L('市值 · ','Value · ') + lastSnap.date.slice(5).replace('-', '/')) : L('市值','Value'), val:hasMv ? F(mvNow) : '—', sub:'', style:'color:var(--green)' },
        { label:L('浮动盈亏','Gain / loss'), val:hasMv ? ((mvGain < 0 ? '−' : '+') + F(Math.abs(mvGain))) : '—',
          sub:hasMv && costShown > 0 ? ((mvGain < 0 ? '−' : '+') + Math.abs(mvGain / costShown * 100).toFixed(1) + '%') : '',
          style:'color:' + (!hasMv ? 'var(--tx3)' : mvGain < 0 ? 'var(--red)' : 'var(--green)') },
        { label:yNow + L(' 净投入',' net in'), val:(invYtd < 0 ? '−' : '') + F(Math.abs(invYtd)), sub:'', style:'' } ],
      invMvBtnL:L('记录市值','Record value'), invWdBtnL:L('取出','Withdraw'), invCancelL:L('取消','Cancel'),
      invMvBtnStyle:invForm === 'mv' ? 'border:1px solid var(--blue);background:var(--sel);color:var(--tx)' : mvStale ? 'border:1px solid var(--amber);color:var(--amber)' : 'border:1px solid var(--line);color:var(--tx2)',
      invWdBtnStyle:invForm === 'wd' ? 'border:1px solid var(--blue);background:var(--sel);color:var(--tx)' : 'border:1px solid var(--line);color:var(--tx2)',
      invOpenMv:() => this.setState(s => ({ invForm:s.invForm === 'mv' ? null : 'mv', mvDraft:{ date:this.isoLocal(new Date()), value:'' } })),
      invOpenWd:() => this.setState(s => ({ invForm:s.invForm === 'wd' ? null : 'wd', wdDraft:{ date:this.isoLocal(new Date()), value:'' } })),
      invCloseForm:() => this.setState({ invForm:null }),
      invFormMv:invForm === 'mv', invFormWd:invForm === 'wd',
      wdValL:L('取出金额','Amount'), wdDateL:L('日期','Date'), wdSaveL:L('确认取出','Withdraw'),
      wdDate:WDD.date || '', wdVal:WDD.value == null ? '' : WDD.value,
      onWdDate:e => this.setState(s => ({ wdDraft:Object.assign({}, s.wdDraft, { date:e.target.value }) })),
      onWdVal:e => this.setState(s => ({ wdDraft:Object.assign({}, s.wdDraft, { value:e.target.value }) })),
      onWdKey:e => { if (e.key === 'Enter') { e.preventDefault(); this.addWd(); } else if (e.key === 'Escape') this.setState({ invForm:null }); },
      saveWd:() => this.addWd(),
      wdPreview:!(wdV > 0) ? '' : (L('取出后：本金 ','After: principal ') + F(costShown) + ' → ' + F(Math.max(0, costNow - wdV))
        + (hasMv ? (L(' · 市值 ',' · value ') + F(mvNow) + ' → ' + F(mvNow - wdV)) : '')
        + L(' · 流动余额 +',' · liquid +') + F(wdV)),
      invTabs:[['flow', L('流水','Activity')], ['month', L('按月','By month')], ['env', L('按信封','By envelope')], ['mv', L('市值记录','Valuations')]]
        .map(([k, lb]) => ({ label:lb, style:invTab === k ? 'background:var(--sel);color:var(--tx)' : 'color:var(--tx2)', on:() => this.setState({ invTab:k }) })),
      invTabFlow:invTab === 'flow' && invFlow.length > 0, invTabMonth:invTab === 'month' && invMonths.length > 0,
      invTabEnv:invTab === 'env' && invEnvs.length > 0, invTabMv:invTab === 'mv',
      invEmpty:(invTab === 'flow' && !invFlow.length) || (invTab === 'month' && !invMonths.length) || (invTab === 'env' && !invEnvs.length),
      invEmptyL:L('还没有投资记录 · 在记账里记到「投资」类信封就会出现在这里','No investments yet — log to an investment envelope'),
      invFlow, invMonths, invEnvs,
      invChart:ivCostP.length > 1 || ivMvP.length > 0, invCostPath:ivCostD, invMvPath:ivMvD,
      invMvDots:MV.filter(x => x.date >= ivStart).map(x => ({ x:ivX(x.date).toFixed(1), y:ivY(n(x.value)) })),
      invChartMvL:L('市值','Market value'), invChartMax:F(ivMax / 1.05),
      invChartFrom:ivStart.replace(/-/g, '/'), invChartTo:ivToday.replace(/-/g, '/'),
      invHd:{ date:L('日期','Date'), kind:L('类型','Type'), src:L('来源','Source'), amt:L('金额','Amount'), after:L('本金','Principal'),
        month:L('月份','Month'), net:L('净投入','Net'), in:L('投入','In'), out:L('取出','Out'), end:L('月末本金','Principal') },
      mvBtnStyle:mvStale ? 'border:1px solid var(--amber);color:var(--amber)' : 'border:1px solid var(--line);color:var(--tx3)',
      mvStaleNote:!mvStale ? '' : hasMv
        ? (L('上次记市值 ','Last valued ') + lastSnap.date.replace(/-/g, '/') + L(' · 已 ',' · ') + snapAge + L(' 个月没更新',' months ago'))
        : L('还没记过市值 · 现在显示的是投入成本，不含涨跌','No market value yet — showing cost basis, gains not included'),
      mvDraftDate:(S.mvDraft || {}).date || '',
      mvDraftVal:(S.mvDraft || {}).value == null ? '' : (S.mvDraft || {}).value,
      onMvDate:e => this.setState(s => ({ mvDraft:Object.assign({}, s.mvDraft, { date:e.target.value }) })),
      onMvVal:e => this.setState(s => ({ mvDraft:Object.assign({}, s.mvDraft, { value:e.target.value }) })),
      onMvKey:e => { if (e.key === 'Enter') this.addMv(); },
      saveMv:() => this.addMv(),
      mvCostHint:L('当前本金 ','Principal now ') + F(costShown) + L(' · 填你账户里看到的总市值','  · enter the total value you see in your accounts'),
      mvCostBreak:L('成本构成：起始投资额 ','Cost = opening ') + F(obI)
        + L(' ＋ 投资信封实记 ',' + invest envelopes ') + F(Math.max(0, costNow - obI)),
      mvList:MV.slice().reverse().map(x => ({ date:x.date.replace(/-/g, '/'), fVal:F(n(x.value)),
        fCost:L('本金 ','cost ') + F(costAt(x.date)),
        diff:(() => { const c = costAt(x.date); const g = n(x.value) - c;
          return c > 0 ? ((g < 0 ? '−' : '+') + F(Math.abs(g)) + ' (' + (g < 0 ? '−' : '+') + Math.abs(g / c * 100).toFixed(1) + '%)') : ''; })(),
        diffStyle:'color:' + ((g => g < -0.005 ? 'var(--red)' : g > 0.005 ? 'var(--green)' : 'var(--tx3)')(n(x.value) - costAt(x.date))),
        onDel:() => this.setState(s => ({ mv:(s.mv || []).filter(y => y.id !== x.id) })) })),
      noMvList:MV.length === 0,
      balLiquidStyle:'color:' + (balNow.liquid < 0 ? 'var(--red)' : 'var(--blue)'),
      fBalDelta:(balDelta >= 0 ? '+' : '−') + F(Math.abs(balDelta)),
      balDeltaStyle:'color:' + (balDelta >= 0 ? 'var(--green)' : 'var(--red)'),
      balDeltaLabel:balLast ? (L('较 ','vs ') + balLast.m.slice(2).replace('-', '/')) : L('起始','start'),
      balNote:(E ? ('Actual pay − logged spending, from ' + (obDay || ((balMonths[0] || S.month) + '-01')).replace(/-/g, '/') + '; fixed costs count only once logged')
        : ('实收 − 记账，从 ' + (obDay || ((balMonths[0] || S.month) + '-01')).replace(/-/g, '/') + ' 起算；固定支出记账后才计入'))
        + (acctTot > 0.5
            ? L('；账户入账按「进入账户」记录 ', '; account deposits from logged records: ') + F(acctTot)
            : L('；401k/HSA/ESPP 等需在「收入与到手 · 实收」的「进入账户」里记一笔才进余额，测算不进余额',
                '; 401k/HSA only count once logged under Account deposits — estimates never enter balances')),
      planBaseLabel:M.baseFix ? L('按配额','Quota') : M.basePay ? L('按实收','Actual pay') : L('按测算','Estimate'),
      planFixOn:M.baseFix, planFixVal:M.planFixRaw == null ? '' : this.onReal(() => this.planCfg(S.month).fix),
      onPlanFix:e => { const v = e.target.value, mk = S.month; this.setState(st => ({ planFixBy:Object.assign({}, st.planFixBy, { [mk]:v }) })); },
      planBaseHint:M.baseFix
        ? L('当前按手填的月度总预算定额度。点一下改为按测算到手。','Limits follow the monthly budget you typed. Click to base them on the estimated take-home.')
        : M.basePay
        ? L('当前按本月实收定额度，没有实收记录时额度为 0。点一下改为手填总预算。','Limits follow this month\u2019s actual pay; with no pay recorded the limits are 0. Click to type a fixed budget instead.')
        : L('当前按测算到手定额度，不受发薪日影响。点一下改为按实收。','Limits follow the estimated take-home, independent of payday. Click to base them on actual pay.'),
      togglePlanBase:() => { const mk = S.month, cur = M.planMode; this.setState(st => ({ planBaseBy:Object.assign({}, st.planBaseBy, { [mk]:cur === 'pay' ? 'fix' : cur === 'fix' ? 'est' : 'pay' }) })); },
      obLiquid:obL === 0 ? '' : OB.liquid, obInvest:obI === 0 ? '' : OB.invest, obSave:obS === 0 ? '' : OB.save, obFrom:obFrom,
      onObLiquid:e => this.setOB('liquid', e.target.value, cv.X),
      onObSave:e => this.setOB('save', e.target.value, cv.X),
      onObInvest:e => this.setOB('invest', e.target.value, cv.X),
      onObFrom:e => this.setOB('asOf', e.target.value),
      obOpen:!!S.obOpen, toggleOb:() => this.setState(s => ({ obOpen:!s.obOpen })),
      obBtnLabel:(obL || obI || obS) ? (T.obBtn + '  ' + F(obL) + ' / ' + F(obS) + ' / ' + F(obI)) : T.obBtn,
      onObBlur:e => { const box = e.currentTarget.closest('[data-ob]');
        if (box && box.contains(e.relatedTarget)) return;
        if (this.n(this.state.openBal && this.state.openBal.liquid) || this.n(this.state.openBal && this.state.openBal.invest)) this.setState({ obOpen:false }); },
      bal, showBal:isOn('bal'),
      goals, hasGoals:GL.length > 0,
      goalOpts:GL.map(g => ({ id:g.id, name:g.name || L('未命名目标','Untitled goal') })),
      addGoal:() => this.setState({ glModal:{ name:'', target:'', due:'' } }),
      glModalOpen:!!S.glModal,
      gmName:(S.glModal || {}).name || '', gmTarget:(S.glModal || {}).target || '', gmDue:(S.glModal || {}).due || '',
      onGmName:e => this.setGm('name', e.target.value),
      onGmTarget:e => this.setGm('target', e.target.value),
      onGmDue:e => this.setGm('due', e.target.value),
      closeGl:() => this.setState({ glModal:null }), createGl:() => this.createGoal(),
      monSecOpen:!(S.secClosed || {}).mon, toggleMonSec:() => this.toggleSec('mon'),
      lumpSecOpen:!(S.secClosed || {}).lump, toggleLumpSec:() => this.toggleSec('lump'),
      ovSecOpen:!(S.secClosed || {}).ov, toggleOvSec:() => this.toggleSec('ov'),
      pjSecOpen:!(S.secClosed || {}).pj, togglePjSec:() => this.toggleSec('pj'),
      pjCaret:(S.secClosed || {}).pj ? '▸' : '▾',
      pjCountLabel:projs.length ? String(projs.length) : '',
      showPjCards:projs.length > 0 && !(S.secClosed || {}).pj,
      goalSecOpen:!(S.secClosed || {}).goals, toggleGoalSec:() => this.toggleSec('goals'),
      goalCaret:(S.secClosed || {}).goals ? '▸' : '▾',
      goalCountLabel:GL.length ? String(GL.length) : '',
      showGoalCards:GL.length > 0 && !(S.secClosed || {}).goals,
      impCols, impNote, showImp:isOn('imp'),
      syncSupported:this.canSync(), syncUnsupported:!this.canSync(), syncOn:!!S.syncName, syncFileName:S.syncName || '',
      syncNeedsGrant:!!S.syncNeedsGrant,
      syncBtnStyle:'color:' + (S.cloud ? (cloudBad ? 'var(--amber)' : 'var(--green)') : S.syncNeedsGrant ? 'var(--amber)' : S.syncName ? 'var(--green)' : 'var(--tx2)'),
      syncDotStyle:'background:' + (S.cloud ? (S.cloud === 'err' ? 'var(--red)' : cloudBad ? 'var(--amber)' : S.cloud === 'wait' ? 'var(--tx4)' : 'var(--green)') : S.syncFail ? 'var(--red)' : S.syncNeedsGrant ? 'var(--amber)' : S.syncName ? 'var(--green)' : 'var(--tx4)'),
      syncSlashStyle:(S.cloud ? cloudBad : !S.syncName && !S.syncNeedsGrant) ? 'opacity:1' : 'opacity:0',
      syncTipMain:S.cloud ? cloudShort : S.syncFail ? T.syncTipFail : S.syncNeedsGrant ? T.syncTipGrant : S.syncName ? T.syncTipOn : T.syncTipOff,
      syncTipSub:S.syncName || '',
      syncBtnClick:() => { if (S.syncNeedsGrant && this.fh) this.grantSync(); else this.syncShow(); },
      showLocate:this.canSync() && (!!S.syncNeedsGrant || !!S.syncFail || (!S.syncName && !S.locateHide && (!!S.syncGone || !!S.everSynced || !!S.firstRun))),
      locateTitle:S.syncNeedsGrant ? T.locateTitleGrant : S.syncFail ? T.locateTitleFail : S.syncGone ? T.locateTitleGone : T.locateTitleNew,
      locateBody:S.syncNeedsGrant ? T.locateBodyGrant : S.syncFail ? T.locateBodyFail : S.syncGone
        ? ((E ? 'Last connected file: ' : '上次连接的文件：') + (S.syncGone || 'truenet-data.json') + (E ? '. ' : '。') + T.locateHintGone)
        : T.locateBodyNew,
      locateHint:(S.syncGone || S.syncFail || S.syncNeedsGrant) ? '' : T.locateHintNew,
      locateBtnLabel:S.syncNeedsGrant ? T.locateGrantBtn : S.syncFail ? T.locateRetry : T.locateBtn,
      locateGo:() => { const st = this.state;
        if (st.syncNeedsGrant && this.fh) this.grantSync();
        else if (st.syncFail && this.fh){ this.setState({ syncFail:false }); this.syncWrite(); }
        else this.pickSyncFile(false); },
      locateDismiss:() => this.setState({ locateHide:true, syncFail:false }),
      locateCanDismiss:!S.syncNeedsGrant,
      syncStatus:S.syncName ? S.syncName : T.syncNone,
      syncAtLabel:S.syncAt ? (E ? 'Last written ' : '上次写入 ') + new Date(S.syncAt).toTimeString().slice(0, 5) : '',
      syncErr:S.syncErr || '', hasSyncErr:!!S.syncErr,
      syncOpen:!!S.syncOpen, openSync:() => this.syncShow(), newKey:() => { this.setState({ syncOpen:false }); if (window.TruenetKey) window.TruenetKey(); },
      hasBaks:!!window.__tnWeb && !!(S.baks || []).length, hasBakMsg:!!window.__tnWeb && !!S.bakMsg, bakMsg:S.bakMsg || '', bakMsgSt:'color:' + (S.bakBad ? 'var(--red)' : 'var(--green)'),
      bakRows:!S.syncOpen || !window.__tnWeb ? [] : (S.baks || []).map(m => { const arm = S.bakArm === m.id, busy = S.bakBusy === m.id;
        return { when:this.bakWhen(m.at), why:{ week:T.bakWeek, wipe:T.bakWipe, import:T.bakImp, restore:T.bakRes }[m.why] || '', cnt:m.n + L(' 笔',' entries'), label:busy ? T.bakIng : arm ? T.bakSure : T.bakGo, go:() => this.bakTap(m.id),
          st:arm ? 'border:1px solid var(--red);background:var(--red);color:var(--onRed)' : 'border:1px solid var(--line);color:var(--tx2)' + (S.bakBusy ? ';opacity:.5;pointer-events:none' : '') }; }),
      closeSync:() => this.setState({ syncOpen:false }),
      pickSyncNew:() => this.pickSyncFile(true), pickSyncOpen:() => this.pickSyncFile(false),
      grantSync:() => this.grantSync(), unlinkSync:() => this.unlinkSync(),
      syncNow:() => this.syncNowRun(),
      syncNowLabel:S.syncFlash || T.syncNow,
      csvOpen:!!S.csv, openCsv:() => this.setState(s => ({ csv:{ text:'', step:1 },
        csvEnv:s.csvEnv || this.firstEnv(s) })),
      closeCsv:() => this.setState({ csv:null }),
      csvText:(S.csv || {}).text || '', onCsvText:e => this.setState(s => ({ csv:Object.assign({}, s.csv, { text:e.target.value }) })),
      csvParse:() => this.parseCsv(),
      csvStep2:!!(S.csv && S.csv.rows), csvStep1:!!(S.csv && !S.csv.rows),
      csvRows:((S.csv || {}).rows || []).slice(0, 8).map(r => ({ d:r.date, a:F(r.amount), nt:r.note })),
      csvCount:((S.csv || {}).rows || []).length,
      csvSummary:S.csv && S.csv.rows
        ? (E ? ((S.csv.rows.length) + ' rows · total ' + F(S.csv.rows.reduce((a, r) => a + r.amount, 0)))
             : (S.csv.rows.length + ' 行 · 合计 ' + F(S.csv.rows.reduce((a, r) => a + r.amount, 0))))
        : '',
      csvErr:(S.csv || {}).err || '', hasCsvErr:!!(S.csv || {}).err,
      csvFlip:!!(S.csv || {}).flip, toggleCsvFlip:() => this.setState(s => ({ csv:Object.assign({}, s.csv, { flip:!s.csv.flip, rows:null }) })),
      csvFlipLabel:(S.csv || {}).flip ? (E ? '✓ Expenses are negative' : '✓ 支出为负数') : (E ? 'Expenses are negative' : '支出为负数'),
      csvEnvLabel:envName(S.csvEnv || this.firstEnv(S)),
      csvEnvOptions:pjOpts.map(o => Object.assign({}, o, { pick:() => this.setState({ csvEnv:o.id }) })),
      doCsvImport:() => this.commitCsv(),
      t:T, isZh:!E, isEn:E,
      openPicker:e => { try { e.currentTarget.showPicker(); } catch (err) {} },
      /* 记账日期：单击日历图标打开选择器，双击跳到今天 */
      qDatePick:e => { const el = e.currentTarget, r = el.getBoundingClientRect(), cs = getComputedStyle(el);
        /* 日期文字右侧的空白和图标都算作日历点击区 */
        const cx = this._qdCx || (this._qdCx = document.createElement('canvas').getContext('2d'));
        cx.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
        const textEnd = r.left + parseFloat(cs.borderLeftWidth) + parseFloat(cs.paddingLeft) + cx.measureText('00/00/0000').width + 3;
        if (e.clientX < textEnd) { try { el.showPicker(); } catch (err) {} return; }
        /* 不用浏览器自带选择器，改用页面自己的日历：单击稍等再开，双击直接跳到今天，不会闪 */
        e.preventDefault();
        if (this._qdT || e.detail >= 2) { clearTimeout(this._qdT); this._qdT = null; this.setState({ dpOpen:null, qDate:this.isoLocal(new Date()) }); return; }
        const up = window.innerHeight - r.bottom < 320 && r.top > window.innerHeight - r.bottom;
        const pos = { q:true, left:Math.round(r.left), top:Math.round(up ? r.top - 4 : r.bottom + 4), up };
        this._qdT = setTimeout(() => { this._qdT = null; this.setState({ dpOpen:pos, dpView:qDateCur.slice(0, 7) }); }, 250); },
      langLabel:E ? 'CN' : 'EN',
      isDark:S.theme !== 'light', isLight:S.theme === 'light',
      themeLabel:S.theme === 'light' ? L('切换深色','Dark mode') : L('切换浅色','Light mode'),
      toggleTheme:() => this.setState(st => ({ theme:st.theme === 'light' ? 'dark' : 'light' })),
      fxLayer:this.fxNode(),
      ...(() => { const o = S.dpOpen, isQ = !!(o && o.q), ent = o && !isQ && S.entries.find(x => x.id === o.id);
        if (!ent && !isQ) return { dpOpen:false, dpWk:[], dpDays:[] };
        const cur = isQ ? qDateCur : ent.date;
        const vw = S.dpView || (cur || '').slice(0, 7), [y, m] = vw.split('-').map(Number);
        const first = new Date(y, m - 1, 1).getDay(), dim = new Date(y, m, 0).getDate(), today = this.isoLocal();
        const pick = d => () => { if (isQ) { this.setState({ dpOpen:null, qDate:d }); return; }
          this.setState({ dpOpen:null }); if (d !== ent.date) this.setDate(ent.id, d); };
        const bk = ent ? this.bmOf(ent) : '';
        const days = [];
        for (let i = 0; i < first; i++) days.push({ n:'', style:'pointer-events:none', pick:null });
        for (let d = 1; d <= dim; d++) { const iso = vw + '-' + String(d).padStart(2, '0'), sel = iso === cur;
          days.push({ n:d, pick:pick(iso), style:sel ? 'background:var(--blue);color:#fff;font-weight:700' : iso === today ? 'color:var(--blue);font-weight:700;box-shadow:inset 0 0 0 1.5px var(--blue)' : 'color:var(--tx2)' }); }
        const mv = k => () => this.setState({ dpView:this.addMon(vw, k) });
        return { dpOpen:true, dpClose:() => this.setState({ dpOpen:null }), dpPrev:mv(-1), dpNext:mv(1),
          dpTitle:L(y + ' 年 ' + m + ' 月', new Date(y, m - 1, 1).toLocaleString('en', { month:'long' }) + ' ' + y),
          dpWk:L(['日','一','二','三','四','五','六'], ['S','M','T','W','T','F','S']), dpDays:days,
          dpTodayL:L('今天','Today'), dpToday:pick(today),
          dpBmOn:!!ent, dpBm:bk, dpBmOpts:ent ? this.bmOpts(ent.date, bk) : [], onDpBm:ev => { this.setState({ dpOpen:null }); this.setBm(ent.id, ev.target.value); },
          dpPosStyle:'left:' + Math.max(8, Math.min(o.left, window.innerWidth - 262)) + 'px;' + (o.up ? 'bottom:' + Math.round(window.innerHeight - o.top) + 'px' : 'top:' + o.top + 'px') }; })(),
      rbp:(() => { const o = S.rbPop, e = o && !mb && S.entries.find(x => x.id === o.id); if (!e || !this.og(e).rb) return null; const v = this.rbVals(e), close = () => this.setState({ rbPop:null, rbPart:null });
        return Object.assign(v, { close, off:() => { v.tog(); close(); }, key:ev => { if (ev.key === 'Enter') { ev.preventDefault(); close(); } },
          pos:'left:' + Math.max(8, Math.min(o.x - 116, window.innerWidth - 240)) + 'px;' + (o.up ? 'bottom:' + Math.round(window.innerHeight - o.y) + 'px' : 'top:' + o.y + 'px') }); })(),
      rbNL:rbWait.length ? T.rbDue + L(' ' + rbWait.length + ' 笔',' · ' + rbWait.length) : '', rbNSum:F(rbWait.reduce((a, e) => a + n(e._rb), 0)),
      hasRbF:!!rbWait.length || rbOnly, rbFOn:rbOnly, rbFTip:T.rbOnly + (rbWait.length ? ' · ' + rbWait.length + L(' 笔 ',' · ') + F(rbWait.reduce((a, e) => a + n(e._rb), 0)) : ''), rbFStyle:hdBtn(rbOnly, 'var(--amber)'),   /* 有未报销的才有这个按钮；正点着的时候留着，不然回不去 */
      togRbF:() => this.setState(rbOnly ? { rbF:null } : { rbF:true, flowView:'list', srOpen:false, sq:'', selCat:null, selDay:null, selRange:null, selSub:null }),
      fxLabel:S.fx === false ? L('互动反馈：已关闭','Reactions: off') : L('互动反馈：已开启','Reactions: on'),
      fxBtnStyle:S.fx === false ? 'color:var(--tx3);opacity:.55' : 'color:var(--amber)',
      toggleFx:() => this.setState(st => ({ fx:st.fx === false })),
      fxMenuOpen:!!S.fxMenu, toggleFxMenu:() => this.setState(st => ({ fxMenu:!st.fxMenu, tip:null })), closeFxMenu:() => this.setState({ fxMenu:false }),
      fxSwTrack:S.fx === false ? 'background:var(--line)' : 'background:var(--green)',
      fxSwKnob:S.fx === false ? 'left:3px' : 'left:19px',
      fxBodyStyle:S.fx === false ? 'opacity:.4;pointer-events:none' : '',
      toggleFxEvery:() => this.setState(st => ({ fxEvery:!st.fxEvery })),
      fxEvTrack:S.fxEvery ? 'background:var(--green)' : 'background:var(--line)',
      fxEvKnob:S.fxEvery ? 'left:19px' : 'left:3px',
      fxEveryOn:!!S.fxEvery, fxEveryOff:!S.fxEvery, fxEvState:S.fxEvery ? L('拉满','Maxed') : L('正常','Normal'),
      fxEvStateStyle:S.fxEvery ? 'color:var(--green)' : 'color:var(--tx3)',
      fxTones:[['mean', L('阴阳怪气','Snarky')], ['gentle', L('温柔','Gentle')], ['hype', L('捧杀','Over-hype')], ['cold', L('冷酷','Cold')], ['rand', L('随机','Random')]]
        .map(([k, lb]) => { const cur = String(S.fxTone || 'mean').split(','), on = cur.includes(k);
          return { label:lb, style:on ? 'background:var(--sel);color:var(--tx);border-color:var(--lineH)' : 'background:transparent;color:var(--tx2);border-color:var(--line)',
            on:() => this.setState(s => { const c = String(s.fxTone || 'mean').split(',').filter(x => x !== 'rand');
              if (k === 'rand') return { fxTone:'rand' };
              const n = c.includes(k) ? c.filter(x => x !== k) : c.concat(k);
              return { fxTone:(n.length ? n : [k]).join(',') }; }) }; }),
      fxModes:[['full', L('全屏','Full screen')], ['tier', L('分级','Tiered')], ['toast', L('轻提示','Subtle')]]
        .map(([k, lb]) => ({ label:lb, style:(S.fxMode || 'full') === k ? 'background:var(--sel);color:var(--tx);border-color:var(--lineH)' : 'background:transparent;color:var(--tx2);border-color:var(--line)', on:() => this.setState({ fxMode:k }) })),
      fxModeNote:(S.fxMode || 'full') === 'tier' ? L('收入 1000+、大额支出、信封超标、结余转负、投资用全屏，其余用角落提示','Big income, large expenses, blown envelopes, negative net and investing go full screen; the rest show in the corner')
        : (S.fxMode || 'full') === 'toast' ? L('全部在右下角轻提示','Everything shows quietly in the corner') : L('每个事件都全屏播放，点击可以再撒一把','Every event plays full screen; click to toss more'),
      fxBig:S.fxBig || '', onFxBig:ev => this.setState({ fxBig:ev.target.value }),
      fxTry:() => this.fxDemo(),
      ...(() => {
        const cm = S.fxCm || {}, ev = cm.ev || 'inc3', tone = cm.tone || 'all', CU = S.fxCustom || [];
        const evName = k => { const r = this.FX_EVS.find(x => x[0] === k); return r ? (E ? r[2] : r[1]) : k; };
        const toneOpts = [['all', L('所有语气','All tones')], ['mean', L('阴阳怪气','Snarky')], ['gentle', L('温柔','Gentle')], ['hype', L('捧杀','Over-hype')], ['cold', L('冷酷','Cold')]];
        const toneName = k => (toneOpts.find(x => x[0] === k) || [k, k])[1];
        const ph = (this.FX_EVS.find(x => x[0] === ev) || [])[3] || '';
        const setCm = (k, v) => this.setState(s => ({ fxCm:Object.assign({}, s.fxCm, { [k]:v }) }));
        return {
          stop:e2 => e2.stopPropagation(), fxCmOpen:!!S.fxCm, fxCmBtnL:L('自定义文案','Custom lines') + (CU.length ? ' · ' + CU.length : ''),
          openFxCm:() => this.setState({ fxMenu:false, fxCm:{ ev:'inc3', tone:'all', text:'' } }), closeFxCm:() => this.setState({ fxCm:null }),
          fxCmEvOpts:this.FX_EVS.map(r => ({ v:r[0], label:E ? r[2] : r[1] })), fxCmEv:ev, onFxCmEv:e2 => setCm('ev', e2.target.value),
          fxCmToneOpts:toneOpts.map(r => ({ v:r[0], label:r[1] })), fxCmTone:tone, onFxCmTone:e2 => setCm('tone', e2.target.value),
          fxCmText:cm.text || '', onFxCmText:e2 => setCm('text', e2.target.value),
          onFxCmKey:e2 => { if (e2.key === 'Enter') { e2.preventDefault(); this.addFxCustom(); } },
          addFxCm:() => this.addFxCustom(), fxCmTryNew:() => { if (String(cm.text || '').trim()) this.fxDemo(ev, String(cm.text).trim()); },
          fxCmPhNote:L('这个事件可用的占位符：','Placeholders for this event: ') + ph,
          fxCmEmpty:!CU.length, fxCmHas:CU.length > 0,
          fxCmList:this.FX_EVS.map(r => r[0]).flatMap(k => CU.filter(c => c.ev === k)).map(c => ({ id:c.id, text:c.text, tag:evName(c.ev) + ' · ' + toneName(c.tone),
            play:() => this.fxDemo(c.ev, c.text), del:() => this.setState(s => ({ fxCustom:(s.fxCustom || []).filter(x => x.id !== c.id) })) }))
        };
      })(),
      tipTheme:this.state.tip === 'theme', tipOnTheme:() => this.setState({ tip:'theme' }),
      tipHelp:this.state.tip === 'help', tipExp:this.state.tip === 'exp', tipImp:this.state.tip === 'imp',
      tipSync:this.state.tip === 'sync', tipWipe:this.state.tip === 'wipe',
      tipOnHelp:() => this.setState({ tip:'help' }), tipOnExp:() => this.setState({ tip:'exp' }),
      tipOnImp:() => this.setState({ tip:'imp' }), tipOnSync:() => this.setState({ tip:'sync' }),
      tipOnWipe:() => this.setState({ tip:'wipe' }), tipOff:() => this.setState({ tip:null }),
      toggleLang:() => this.setState({ lang:E ? 'zh' : 'en' }),
      payCountLabel:E ? ('Actual this month (' + (S.pays || []).filter(q => (q.date || '').slice(0, 7) === S.month).length + ')')
        : ('本月实收（' + (S.pays || []).filter(q => (q.date || '').slice(0, 7) === S.month).length + ' 笔）'),
      netYrNote:E ? ('incl. one-offs · avg ' + F(M.netCash / 12) + '/mo') : ('含单笔入账，均摊 ' + F(M.netCash / 12) + '/月'),
      overviewNote:E ? ('Allocation of ' + F(lumpNetAll) + ' of one-off income per year') : ('每年含单笔入账 ' + F(lumpNetAll) + ' 的分配'),
      ledgerSummary:E ? (monthEntries.length + ' entries · actual ' + F(actual) + ' / planned ' + F(planTotal))
        : ('本月已记 ' + monthEntries.length + ' 笔 · 实际 ' + F(actual) + ' / 规划 ' + F(planTotal)),
      usageSub:(dayNow + '/' + days + ' · ' + (pacePct * 100).toFixed(0) + '%')
        + (E ? ' · projects cumulative · click a category for 6 months' : '% 已过 · 项目按累计计 · 点分类看近 6 个月').replace('% 已过 ', ''),
      cardNetMNote:M.baseFix ? L('手填月度总预算','manual monthly budget')
        : M.payNone ? L('本月无实收 · 测算 ','No pay this month · estimate ') + F(M.netCashM) + L('/月','/mo')
        : M.usePay ? L('本月实收合计 · 测算 ','Actual pay · estimate ') + F(M.netCashM) + L('/月','/mo')
        : (E ? ('yr ' + F(M.netCash) + ' · effective ' + (M.eff * 100).toFixed(1) + '%') : ('年 ' + F(M.netCash) + ' · 有效税率 ' + (M.eff * 100).toFixed(1) + '%')),
      cardDispNote:E ? ('Fixed costs ' + F(M.fixedM) + '/mo') : ('固定支出 ' + F(M.fixedM) + '/月'),
      cardInvNote:E ? ('yr ' + F(yInvest) + ' (incl. one-offs)') : ('年 ' + F(yInvest) + '（含单笔分配）'),
      dashPaceTitle:S.month.replace('-', ' / ') + (E ? ' spending vs planned budget' : ' 支出累计 vs 规划额度'),
      blk,
      savedNote:window.__tnWeb ? cloudShort : L('自动保存','Saved'), tabs:TABS.map(([id, label]) => ({ label, on:tab === id, off:tab !== id, go:() => this.setState({ tab:id }) })),
      isIncome:tab === 'income', isPlan:tab === 'plan', isLedger:tab === 'ledger', isDash:tab === 'dash',

      incomes:S.incomes.map(r => {
        const hourly = r.payout === 'hourly', y = this.incAmt(r), wk = n(r.rate) * n(r.hpw);
        const per = { semimonthly:24, biweekly:26, weekly:52, daily:260 }[r.payout];
        return Object.assign({}, r, this.rowH('incomes', r), {
          amount:this.og(r).amount, rate:this.og(r).rate, isHourly:hourly, notHourly:!hourly,
          isLump:r.payout === 'lump', repV:r.rep === 'yr' ? 'yr' : 'once', onRepV:e => { const v = e.target.value; this.setIn(s => ({ incomes:s.incomes.map(x => x.id === r.id ? Object.assign({}, x, { rep:v, when:x.when || this.lumpMonth(x) }) : x) })); },
          showCad:!!per,
          cadNote:per ? (L('税前每次约 ','About ') + F(y / per) + L(' · 一年 ',' gross per paycheck · ') + per + L(' 次','/yr')) : '',
          onRate:e => this.upd('incomes', r.id, 'rate', e.target.value),
          onHpw:e => this.upd('incomes', r.id, 'hpw', e.target.value),
          onWpy:e => this.upd('incomes', r.id, 'wpy', e.target.value),
          hourNote:L('税前合计 ','Gross ') + F(y) + L('/年 · 发薪期间约 ','/yr · about ') + F(wk * 52 / 12) + L('/月（','/mo while working (') + F(wk) + L('/周）','/wk)')
            + (n(r.wpy) && n(r.wpy) < 52 ? L(' · 只发 ',' · only ') + n(r.wpy) + L(' 周，下方税额按全年这一个总额估算',' weeks — tax below is estimated on that annual total') : ''),
          onPayout:e => { const v = e.target.value;
            this.setIn(s => ({ incomes:s.incomes.map(x => x.id === r.id
              ? Object.assign({}, x, { payout:v }, v === 'hourly' && x.hpw == null ? { hpw:40, wpy:52 } : {})
              : x) })); } });
      }),
      addIncome:() => this.setIn(s => ({ incomes:s.incomes.concat({ id:this.uid(), name:'', amount:'', payout:'monthly' }) })),
      stateList:this.STATES.map(s => ({ id:s.id, name:(E && this.STATE_EN[s.id]) ? this.STATE_EN[s.id] : s.name })),
      statusList:this.STATUSES.map(s => ({ id:s.id, label:(E && this.ST_EN[s.id]) ? this.ST_EN[s.id] : s.label })),
      fileList:[['single', L('单身','Single')], ['joint', M.stat.nra ? L('已婚合报（配偶为税务居民）','Married, joint (spouse is a US tax resident)') : L('已婚合报','Married, joint')], ['sep', L('已婚分报','Married, separate')]].map(r => ({ id:r[0], label:r[1] })),
      fileAs:this.FS[M.fs], onFile:e => this.setIn({ fileAs:e.target.value }), isJoint:M.fs === 1,
      fileGrid:M.fs === 1 ? 'display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px' : '',
      spInc:(this._R || S).spInc == null ? '' : (this._R || S).spInc, onSpInc:e => this.setIn({ spInc:e.target.value }),
      marRows:!M.vs ? [] : [['me', M.vs.me, M.vs.both == null ? '' : L(' · 自己',' · you')]].concat(M.vs.both == null ? [] : [['both', M.vs.both, L(' · 两人合计',' · both of you')]]).map(([id, v, who]) => { const z = Math.abs(v) < .5;
        return { id, k:(z ? L('和单身缴税一样','Same tax as single') : v > 0 ? L('比单身少缴税','Less tax than single') : L('比单身多缴税','More tax than single')) + who, y:F(z ? 0 : Math.abs(v)), m:F(z ? 0 : Math.abs(v) / 12),
          col:z ? 'var(--tx3)' : v > 0 ? 'var(--green)' : 'var(--red)', vSt:'font-size:14.5px;font-weight:700;font-variant-numeric:tabular-nums;text-align:right;padding:7px 0;border-top:1px solid var(--line2);color:' + (z ? 'var(--tx3)' : v > 0 ? 'var(--green)' : 'var(--red)') }; }),
      treatyList:this.TREATIES.map(s => ({ id:s.id, label:(E && this.TR_EN[s.id]) ? this.TR_EN[s.id] : s.label })),
      stateId:S.stateId, statusId:S.statusId, treatyId:S.treatyId,
      onState:e => this.setIn({ stateId:e.target.value }), onStatus:e => this.setIn({ statusId:e.target.value }),
      onTreaty:e => this.setIn({ treatyId:e.target.value }),
      treatyCustom:S.treatyId === 'custom', stateCustom:M.st.type === 'custom',
      treatyAmt:S.treatyAmt, onTreatyAmt:e => this.setIn({ treatyAmt:e.target.value }),
      customRate:S.customRate, onCustomRate:e => this.setIn({ customRate:e.target.value }),
      customSd:S.customSd, onCustomSd:e => this.setIn({ customSd:e.target.value }),
      statusNote:M.stat.note || '',
      /* 「说明」里的税表和上限，直接照 TAX 写，加了新年份不用再改文字 */
      taxFacts:Object.keys(this.TAX).map(y => { const c = this.TAX[y], D = v => this.fC(v, '$'); return { y, a:y + L(' 年：标准扣除 ',': standard deduction ') + D(c.FED_SD[0]) + L('，合报 ',', joint ') + D(c.FED_SD[1]) + L(' · 社保基数 ',' · SS wage base ') + D(c.SS), b:y + L(' 年：',': ') + '401(k) ' + D(c.L401) + ' · HSA ' + D(c.LHSA) + L('，家庭 ',', family ') + D(c.LHSA_FAM) + ' · FSA ' + D(c.LFSA) }; }),
      statusShort:(!M.stat.nra ? L('税务居民 · ','Tax resident · ') : M.fs === 1 ? L('按税务居民报 · ','Filing as a resident · ') : L('非居民 · ','Non-resident · ')) + (M.stat.fica ? L('缴 FICA','pays FICA') : L('免 FICA','FICA exempt'))
        + (M.stat.nra && M.fs !== 1 ? L(' · 一般不可用标准扣除',' · standard deduction generally unavailable') : L(' · 可用标准扣除',' · standard deduction available'))
        + L(' · ' + M.ty + ' 年联邦税表',' · ' + M.ty + ' federal tables'),
      helpOpen:!!S.help, openHelp:() => this.setState({ help:true }), closeHelp:() => this.setState({ help:false }),
      wipeOpen:!!S.wipe,
      openWipe:() => this.setState({ wipe:{ scope:'entries', text:'', arm:false } }),
      closeWipe:() => this.setState({ wipe:null }),
      wipeSummary:L('当前共 ','Currently ') + S.entries.length + L(' 笔记账、',' entries, ') + S.plans.length + L(' 个信封、',' envelopes, ')
        + projs.length + L(' 个项目、',' projects, ') + S.fixed.length + L(' 项固定支出、',' fixed costs, ') + (S.pays || []).length + (window.__tnWeb ? L(' 笔实收记录。清空前会自动备份。',' paychecks. A backup is saved first.') : L(' 笔实收记录。清空后无法恢复。',' paychecks. This cannot be undone.')),
      wipeEntriesStyle:wipeScope === 'entries' ? 'background:var(--sel);color:var(--tx)' : 'color:var(--tx3)',
      wipeAllStyle:wipeScope === 'all' ? 'background:rgba(242,99,122,.16);color:var(--red)' : 'color:var(--tx3)',
      pickWipeEntries:() => this.setWipe('scope', 'entries'),
      pickWipeAll:() => this.setWipe('scope', 'all'),
      wipeScopeNote:wipeScope === 'all'
        ? L('删除全部：收入、实收、固定支出、信封、项目、单笔分配、记账流水、历史月份。税务设置（州、身份、报税方式、协定、401(k)）也会回到默认。','Deletes everything: income, paychecks, fixed costs, envelopes, projects, one-time allocations, entries and month history. Tax settings (state, status, filing status, treaty, 401(k)) also return to defaults.')
        : L('只删记账流水和实收记录。收入、信封、项目、固定支出等规划都保留。','Deletes entries and paychecks only. Income, envelopes, projects and fixed costs are kept.'),
      wipeText:(S.wipe || {}).text || '',
      onWipeText:e => this.setWipe('text', e.target.value),
      backupThenWipe:() => this.setState({ wipe:null, io:'export', ioText:JSON.stringify(this.snapshot(), null, 2) }),
      wipeBtnLabel:!wipeOk ? L('请先输入「清空」','Type the word first') : wipeArm ? (window.__tnWeb ? L('再点一次','Click again') : L('再点一次 · 不可撤销','Click again · cannot be undone')) : L('确认清空','Confirm reset'),
      wipeBtnStyle:!wipeOk ? 'background:transparent;border:1px solid var(--line);color:var(--tx3);pointer-events:none'
        : wipeArm ? 'background:var(--red);border:1px solid var(--red);color:var(--onRed)'
        : 'background:transparent;border:1px solid var(--redLine);color:var(--red)',
      wipeStep:() => { if (!wipeOk) return; if (!wipeArm) this.setWipe('arm', true); else this.doWipe(); },
      p401Mode:S.pretax.mode, onP401Mode:e => this.setP('mode', e.target.value),
      p401:S.pretax.t401, onP401:e => this.setP('t401', e.target.value),
      pRoth:S.pretax.roth, onPRoth:e => this.setP('roth', e.target.value),
      pHsa:S.pretax.hsa, onPHsa:e => this.setP('hsa', e.target.value),
      pHsaEr:S.pretax.hsaEr, onPHsaEr:e => this.setP('hsaEr', e.target.value),
      pFsa:S.pretax.fsa, onPFsa:e => this.setP('fsa', e.target.value),
      pFsaDep:S.pretax.fsaDep, onPFsaDep:e => this.setP('fsaDep', e.target.value),
      pPrem:S.pretax.prem, onPPrem:e => this.setP('prem', e.target.value),
      hsaSelfStyle:S.pretax.hsaFam ? 'color:var(--tx3)' : 'background:var(--sel);color:var(--tx)',
      hsaFamStyle:S.pretax.hsaFam ? 'background:var(--sel);color:var(--tx)' : 'color:var(--tx3)',
      setHsaSelf:() => this.setP('hsaFam', false), setHsaFam:() => this.setP('hsaFam', true),
      pMatchRate:S.pretax.matchRate, onPMatchRate:e => this.setP('matchRate', e.target.value),
      pMatchCap:S.pretax.matchCap, onPMatchCap:e => this.setP('matchCap', e.target.value),
      pVest:S.pretax.vest, onPVest:e => this.setP('vest', e.target.value),
      pEspp:S.pretax.espp, onPEspp:e => this.setP('espp', e.target.value),
      pEsppDisc:S.pretax.esppDisc, onPEsppDisc:e => this.setP('esppDisc', e.target.value),
      unitPh:S.pretax.mode === 'amt' ? (E ? '$ / yr' : '$ / 年') : '%',
      retireNote:T.unitNote + '　' + L('你存 ','You put in ') + F(M.t401 + M.roth) + L('（递延率 ',' (deferral ') + M.deferPct.toFixed(1) + L('%）+ 公司给 ','%) + employer ') + F(M.matchVested)
        + ' = ' + F(M.t401 + M.roth + M.matchVested) + L(' · 年度上限 ',' · annual limit ') + F(M.C.L401),
      healthNote:L('上限 HSA ','Limits: HSA ') + F(M.hsaCap) + L('（自缴与雇主缴存合计） · 医疗 FSA ',' (employee + employer) · Medical FSA ') + F(M.C.LFSA) + ' · Dependent Care ' + F(M.C.LFSA_DC[M.fs]) + (M.fs === 2 ? L('（分报减半）',' (half when filing separately)') : L('（按户）',' per household'))
        + L(' · 保费与 FSA 同样免联邦 / 州 / FICA',' · premiums and FSA are exempt from federal, state and FICA')
        + (M.st.noHsa ? L('。本州不认 HSA 州税抵扣，含雇主缴存已按州层应税计入。',
            '. This state does not allow the HSA deduction — employer contributions are counted as state-taxable.') : ''),
      esppNote:M.espp > 0 ? L('每年 ','Yearly ') + F(M.espp) + L(' 折扣买入 · 折扣浮盈 ',' bought at a discount · paper gain ') + F(M.esppGain) + L('（卖出时应税，不计入投入成本）',' (taxable on sale, not part of cost basis)') : L('税后扣款，不减税','After-tax deduction, no tax break'),
      showRet:!(S.hid || {}).ret, showHealth:!(S.hid || {}).health, showEspp:!(S.hid || {}).espp,
      delRet:() => this.hide('ret'), delHealth:() => this.hide('health'), delEspp:() => this.hide('espp'),
      hasHidden:['ret', 'health', 'espp'].some(k => (S.hid || {})[k]),
      hiddenBlocks:[['ret', L('退休账户 401(k)','Retirement 401(k)')], ['health', L('医疗账户 HSA / FSA','Health HSA / FSA')], ['espp', L('员工持股 ESPP','ESPP')]]
        .filter(([k]) => (S.hid || {})[k]).map(([k, label]) => ({ label, add:() => this.hide(k, false) })),
      warn401:M.over401, warn401Text:L('Traditional + Roth 401(k) 合计超过年度上限，已按上限等比缩减计算。','Traditional + Roth 401(k) exceed the annual limit; both were scaled down proportionally.'),

      fGross:F(M.gross), fPretax:F(M.t401 + M.hsa), fFed:F(M.fed), fState:F(M.state),
      hasFsa:M.fsa > 0.5, fFsa:F(M.fsa), fFsaM:F(M.fsa / 12),
      fFica:F(M.fica), fFicaM:F(M.fica / 12), ficaLabel:M.stat.fica ? 'FICA' : L('FICA（身份豁免）','FICA (exempt)'),
      incomeNet:S.incomes.map(i => {
        const amt = this.incAmt(i);
        if (i.payout === 'lump') {
          const lt = M.lumpTax[i.id] || { tax:0, net:amt, rate:0 };
          return { name:(i.name || L('单笔收入',' One-off')) + (i.payRef ? L(' · 实收',' · actual') : ''),
            fGross:F(amt), fTax:lt.net_basis ? '—' : F(lt.tax),
            rate:lt.net_basis ? L('（已税后）',' (after tax)') : '(' + (lt.rate * 100).toFixed(1) + '%)', fNet:F(lt.net) };
        }
        const sh = M.salary > 0 ? amt / M.salary : 0, tx = M.baseTax * sh, net = M.netCashM * 12 * sh;
        return { name:(i.name || L('收入','Income')), fGross:F(amt), fTax:F(tx), rate:'(' + (amt > 0 ? tx / amt * 100 : 0).toFixed(1) + '%)', fNet:F(net) };
      }),
      incomeNetNote:L('已扣 401(k)/HSA/FSA/ESPP 共 ','401(k)/HSA/FSA/ESPP deducted: ') + F(M.t401 + M.roth + M.hsa + M.fsa + M.espp) + L('（进了账户，不是税）',' (into accounts, not tax)'),
      fPkg:F(M.pkg), fPkgM:F(M.pkg / 12),
      pkgNote:'Gross ' + F(M.gross) + (M.matchVested > 0 ? ' ＋ match ' + F(M.matchVested) : '')
        + (M.hsaEr > 0 ? ' ＋ HSA ' + F(M.hsaEr) : ''),
      fGrossM:F(M.gross / 12), fPretaxM:F((M.t401 + M.hsa) / 12), fFedM:F(M.fed / 12), fStateM:F(M.state / 12),
      fNetCashAvgM:F(M.netCash / 12), fEff:(M.eff * 100).toFixed(1) + '%',
      fNetCash:F(M.netCash), fNetYAll:F(sNetAll), fNetCashM:F(M.netM), fNetCashMEst:F(M.netCashM), fIntoAcct:F(M.intoAcct),
      isPay:S.incView !== 'calc', isCalc:S.incView === 'calc',
      payTabStyle:S.incView !== 'calc' ? 'background:var(--sel);color:var(--tx)' : 'color:var(--tx3)',
      calcTabStyle:S.incView === 'calc' ? 'background:var(--sel);color:var(--tx)' : 'color:var(--tx3)',
      showPay:() => this.setState({ incView:'pay' }), showCalc:() => this.setState({ incView:'calc' }),
      incHint:'',
      pays:(S.pays || []).filter(q => (q.date || '').slice(0, 7) === S.month)
        .map((q, i) => ({ q, i })).sort((A, B) => (A.q.date || '').localeCompare(B.q.date || '') || A.i - B.i)
        .map(({ q }) => Object.assign({}, this.og(q), {
          cs:this.cs(q), cc:() => this.curFlip('pays', q.id),
          onOut:() => this.payEnd(),
          onDate:e => { this.upd('pays', q.id, 'date', e.target.value); this.payEnd(); },   /* 挪到别的月份，这一行就不在了 */
          onName:e => this.upd('pays', q.id, 'name', e.target.value),
          onAmt:e => this.payAmt(q, e.target.value),
          typeV:q.type || '', typeL:q.type ? ((this.payTypeList().find(r => r[0] === q.type) || [0, ''])[1]) : '',
          tagStyle:q.type ? 'color:var(--tx3)' : 'color:var(--tx4)', inPad:'padding-right:' + (q.type ? 30 + [...((this.payTypeList().find(r => r[0] === q.type) || [0, ''])[1])].length * 12 + (q.type === 'loan' ? 24 : 0) : 28) + 'px',
          openType:ev => { const b = ev.currentTarget.parentElement.getBoundingClientRect(), up = window.innerHeight - b.bottom < 300 && b.top > 300;
            this.setState({ ptOpen:q.id, ptDraft:'', ptPos:{ left:Math.round(b.right - 200), top:Math.round(up ? b.top - 4 : b.bottom + 4), up } }); },
          isLoan:q.type === 'loan', hasRec:q.type === 'loan' || q.type === 'refund',
          ringDash:(() => { const q1 = this.og(q), a = this.n(q1.amount), u = q.type === 'refund' ? this.recsO(q).reduce((x, r) => x + r.amt, 0) : a - this.dueO(q), f = a > 0 ? Math.min(1, u / a) : 0, c = 34.56; return (f * c).toFixed(2) + ' ' + c; })(),
          offTip:q.type === 'refund' ? (this.dueO(q) > 0 ? L('未关联 ','Unlinked ') + this.fC(this.dueO(q), this.cs(q)) : L('已全部关联','Fully linked'))
            : this.dueO(q) > 0 ? L('待还 ','Due ') + this.fC(this.dueO(q), this.cs(q)) : L('已结清','Settled'),
          openOff:ev => { const b = ev.currentTarget.parentElement.parentElement.getBoundingClientRect(), up = window.innerHeight - b.bottom < 200 && b.top > 200;
            this.setState({ offOpen:q.id, offPos:{ left:Math.round(b.right - 200), top:Math.round(up ? b.top - 4 : b.bottom + 4), up } }); },
          onAmtKey:e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); e.target.blur(); } },
          onDel:() => this.setState(s => {
            const bound = s.incomes.filter(i => i.payRef === q.id).map(i => i.id);
            return { pays:(s.pays || []).filter(p => p.id !== q.id),
              incomes:s.incomes.filter(i => i.payRef !== q.id),
              lumps:s.lumps.filter(l => bound.indexOf(l.src) < 0), carryFrom:null };
          }) })),
      ...(() => { const cur = (S.pays || []).find(p => p.id === S.ptOpen), pos = S.ptPos || { left:0, top:0 };
        const end = () => this.payEnd(), shut = () => this.setState({ ptOpen:null }, end);
        const setT = v => this.setState(s => ({ pays:(s.pays || []).map(p => p.id === s.ptOpen ? Object.assign({}, p, { type:v }) : p), ptOpen:null }), end);
        const add = () => { const nm = String(S.ptDraft || '').trim(); if (!nm) return; const ex = this.payTypeList().find(r => r[1] === nm);
          if (!ex) this.setState(s => ({ payTypes:(s.payTypes || []).concat(nm) })); setT(ex ? ex[0] : 'c:' + nm); };
        const oq = (S.pays || []).find(p => p.id === S.offOpen && (p.type === 'loan' || p.type === 'refund')), op = S.offPos || { left:0, top:0 }, isRf = !!oq && oq.type === 'refund', od = oq ? this.dueO(oq) : 0, oF = v => this.fC(v, this.cs(oq)), oRecs = oq ? this.recsO(oq).map(r => ({ name:r.name || L('项目','Project'), v:r.f })) : [], oOff = oq && !isRf ? this.n(this.og(oq).off) : 0;
        Object.assign(this._offV = {}, { offOpen:!!oq, offClose:() => this.setState({ offOpen:null }),
          offPosStyle:'left:' + Math.max(8, op.left) + 'px;' + (op.up ? 'bottom:' + Math.round(window.innerHeight - op.top) + 'px' : 'top:' + op.top + 'px'),
          offL:isRf ? L('报销记录','Linked projects') : L('还款和抵扣','Repaid and offset'), offRp:!!oq && !isRf && od > .005, offRpGo:() => this.repayGo(oq),
          offList:oRecs.concat(oOff > 0 ? [{ name:L('手动','Manual'), v:oF(oOff) }] : []), offNone:!!oq && !oRecs.length && !(oOff > 0), offNoneL:L('暂无','None yet'),
          offAmtL:isRf ? L('报销款','Reimbursement') : L('借款','Loan'), offAmt:oq ? this.fR(oq) : '',
          offDueL:isRf ? L('未关联','Unlinked') : L('待还','Due'), offDue:od > 0 ? oF(od) : isRf ? L('已全部关联','Fully linked') : L('已结清','Settled'),
          offDueStyle:'font-weight:700;color:' + (od > 0 ? 'var(--amber)' : 'var(--green)') });
        return { ...this._offV, ptOpen:!!cur, ptClose:shut,
          ptPosStyle:'left:' + Math.max(8, pos.left) + 'px;' + (pos.up ? 'bottom:' + Math.round(window.innerHeight - pos.top) + 'px' : 'top:' + pos.top + 'px'),
          ptDraft:S.ptDraft || '', onPtDraft:e => this.setState({ ptDraft:e.target.value }),
          onPtKey:e => { if (e.key === 'Enter') { e.preventDefault(); add(); } else if (e.key === 'Escape') { e.stopPropagation(); shut(); } },
          ptAdd:add, ptAddT:L('添加类型','Add type'),
          ptOpts:this.payTypeList().map(r => ({ label:r[1], custom:r[0].indexOf('c:') === 0,
            rowStyle:cur && cur.type === r[0] ? 'background:var(--sel);color:var(--tx);font-weight:700' : 'color:var(--tx2)',
            pick:() => setT(r[0]),
            del:ev => { ev.stopPropagation(); this.setState(s => ({ payTypes:(s.payTypes || []).filter(x => 'c:' + x !== r[0]),
              pays:(s.pays || []).map(p => p.type === r[0] ? Object.assign({}, p, { type:'' }) : p) })); } })),
          ptHasType:!!(cur && cur.type), ptClear:() => setT(''), ptClearL:L('不分类','No type') }; })(),
      noPays:!(S.pays || []).some(q => (q.date || '').slice(0, 7) === S.month),
      addPay:() => this.setState(s => ({ pays:(s.pays || []).concat(this.withCur({ id:this.uid(),
        date:this.ym(new Date()) === s.month ? this.isoLocal() : s.month + '-15',
        name:'', amount:'' }, this.curNew(s, 'pays'))) })),
      ...(() => {
        const nm = x => this.rowNm(x);
        const from = S.plans.some(x => x.id === S.mergeFrom) ? S.mergeFrom : ((S.plans[0] || {}).id || '');
        const toList = S.plans.filter(x => x.id !== from);
        const to = toList.some(x => x.id === S.mergeTo) ? S.mergeTo : ((toList[0] || {}).id || '');
        const c = S.entries.filter(e => e.env === from).length;
        const src = S.plans.find(x => x.id === from), dst = S.plans.find(x => x.id === to);
        return {
          mergeOpen:!!S.mergeOpen && S.plans.length > 1,
          mergeBtnStyle:S.mergeOpen ? 'color:var(--tx);border-color:var(--lineH)' : '',
          toggleMerge:() => this.setState(s => ({ mergeOpen:!s.mergeOpen })),
          mergeFrom:from, mergeTo:to,
          mergeFromOpts:S.plans.map(x => ({ id:x.id, name:nm(x) })),
          mergeToOpts:toList.map(x => ({ id:x.id, name:nm(x) })),
          onMergeFrom:e => this.setState({ mergeFrom:e.target.value }),
          onMergeTo:e => this.setState({ mergeTo:e.target.value }),
          mergeNote:src && dst ? ('「' + nm(src) + '」' + L('并入','→') + '「' + nm(dst) + '」' + L(' · 额度相加',' · limits add up')
            + (c ? L(' · ',' · ') + c + L(' 笔账目一并移过去',' entries move with it') : '')) : '',
          doMerge:() => this.mergeEnv(from, to),
          cancelMerge:() => this.setState({ mergeOpen:false }) };
      })(),
      /* 到账概览：近 6 个月按类型堆叠 / 按类型合计（本月 · 今年 · 全部） */
      ...(() => { const Lx = (a, b) => E ? b : a, N = v => this.n(v), ps = S.pays || [];
        const PT = this.payTypeList(), tName = k => k === 'none' ? Lx('未分类','Untyped') : ((PT.find(r => r[0] === k) || [0, String(k).replace(/^c:/, '')])[1]);
        const cols = ['var(--blue)', 'var(--green)', 'var(--violet)', 'var(--amber)', 'var(--cyan)', 'var(--pink)', 'var(--teal)', 'var(--orange)', 'var(--rose)', 'var(--gold)'];
        const tCol = k => { if (k === 'none') return 'var(--tx3)'; const i = PT.findIndex(r => r[0] === k); return cols[(i < 0 ? 0 : i) % cols.length]; };
        const mode = S.incDash === 'type' ? 'type' : 'mon', rng = ['ytd', 'all'].includes(S.incDashR) ? S.incDashR : 'mon';
        const btn = on => 'border-radius:7px;padding:4px 10px;font-size:11.5px;line-height:1.4;white-space:nowrap;' + (on ? 'background:var(--blue);border:1px solid var(--blue);color:var(--inset2);font-weight:700' : 'border:1px solid var(--line);color:var(--tx2)');
        const months = []; for (let i = 5; i >= 0; i--) months.push(this.shiftMonth(S.month, -i));
        const md = months.map(m => { const by = {}; let tot = 0;
          ps.filter(q => (q.date || '').slice(0, 7) === m).forEach(q => { const k = q.type || 'none', v = N(q.amount); by[k] = (by[k] || 0) + v; tot += v; });
          return { m, by, tot }; });
        const mx = Math.max(1, ...md.map(r => r.tot)), sum6 = md.reduce((a, r) => a + r.tot, 0);
        const keys = []; md.forEach(r => Object.keys(r.by).forEach(k => { if (!keys.includes(k)) keys.push(k); }));
        const inR = d => { const x = d || ''; return rng === 'mon' ? x.slice(0, 7) === S.month : rng === 'ytd' ? (x.slice(0, 4) === S.month.slice(0, 4) && x.slice(0, 7) <= S.month) : !!x; };
        const tb = {}, tc = {}; let tt = 0;
        ps.filter(q => inR(q.date)).forEach(q => { const k = q.type || 'none', v = N(q.amount); tb[k] = (tb[k] || 0) + v; tc[k] = (tc[k] || 0) + 1; tt += v; });
        const tk = Object.keys(tb).sort((a, b) => tb[b] - tb[a]), tmx = Math.max(1, ...tk.map(k => Math.abs(tb[k])));
        return {
          idTitle:Lx('到账概览','Pay overview'),
          idModes:[['mon', Lx('分月','By month')], ['type', Lx('分种类','By type')]].map(([k, lb]) => ({ label:lb, style:btn(k === mode), pick:() => this.setState({ incDash:k }) })),
          idShowMon:mode === 'mon', idShowType:mode === 'type',
          idBars:md.map((r, i) => ({ label:r.m.slice(2).replace('-', '/'), fT:r.tot > 0 ? this.fmtK(r.tot) : '',
            colSt:'width:100%;display:flex;flex-direction:column-reverse;border-radius:4px 4px 0 0;overflow:hidden;height:' + (r.tot > 0 ? Math.max(2, r.tot / mx * 100) : 0).toFixed(1) + '%',
            segs:keys.filter(k => r.by[k] > 0).map(k => ({ st:'flex:' + r.by[k].toFixed(2) + ' 1 0;min-height:1px;background:' + tCol(k), tip:tName(k) + '  ' + F(r.by[k]) })),
            lblSt:r.m === S.month ? 'color:var(--tx);font-weight:700' : 'color:var(--tx3)',
            pick:() => { const d = i - (md.length - 1); if (d) this.goMonth(d); } })),
          idLeg:keys.map(k => ({ name:tName(k), color:tCol(k) })),
          idMonNote:Lx('近 6 个月合计 ','6-month total ') + F(sum6) + Lx(' · 月均 ',' · avg ') + F(sum6 / 6) + Lx(' · 点柱子切到该月',' · tap a bar to open that month'),
          idRanges:[['mon', Lx('本月','This month')], ['ytd', Lx('今年','This year')], ['all', Lx('全部','All')]].map(([k, lb]) => ({ label:lb, style:btn(k === rng), pick:() => this.setState({ incDashR:k }) })),
          idRows:tk.map(k => ({ name:tName(k), color:tCol(k), fV:F(tb[k]), pct:tt > 0 ? (tb[k] / tt * 100).toFixed(0) + '%' : '—', note:tc[k] + Lx(' 笔',''),
            bar:'height:100%;width:' + (Math.max(0, tb[k]) / tmx * 100).toFixed(1) + '%;background:' + tCol(k) })),
          idTypeEmpty:tk.length === 0, idTypeTot:Lx('合计 ','Total ') + F(tt) };
      })(),
      fPayM:F(M.payM), fPayYTD:F(M.payYTD), payCount:(S.pays || []).filter(q => (q.date || '').slice(0, 7) === S.month).length,
      acctKinds:this.ACCT_KINDS.map(k => ({ id:k.id, label:E ? k.en : k.zh })),
      accts:(Array.isArray(S.accts) ? S.accts : []).filter(a => (a.date || '').slice(0, 7) === S.month)
        .map((a, i) => ({ a, i })).sort((A, B) => (A.a.date || '').localeCompare(B.a.date || '') || A.i - B.i)
        .map(({ a }) => Object.assign({}, this.og(a), {
          kind:a.kind || 't401', cs:this.cs(a), cc:() => this.curFlip('accts', a.id),
          onDate:e => this.upd('accts', a.id, 'date', e.target.value),
          onKind:e => this.upd('accts', a.id, 'kind', e.target.value),
          onAmt:e => this.upd('accts', a.id, 'amount', e.target.value),
          onDel:() => this.setState(s => ({ accts:(Array.isArray(s.accts) ? s.accts : []).filter(x => x.id !== a.id) })) })),
      noAccts:!(Array.isArray(S.accts) ? S.accts : []).some(a => (a.date || '').slice(0, 7) === S.month),
      addAcct:() => this.setState(s => ({ accts:(Array.isArray(s.accts) ? s.accts : []).concat(this.withCur({ id:this.uid(),
        date:this.ym(new Date()) === s.month ? this.isoLocal() : s.month + '-15',
        kind:'t401', amount:'' }, this.curNew(s, 'accts'))) })),
      fAcctM:F(acctM),
      acctYtdNote:acctYTD > 0 ? (L('今年累计 ','YTD ') + F(acctYTD)) : '',
      acctVsEst:M.acctFlow > 0 ? (L('测算 ','Estimate ') + F(M.acctFlow / 12) + L('/月','/mo')) : '',
      fPayDiff:(M.payM - M.netCashM >= 0 ? '+' : '') + F(M.payM - M.netCashM),
      payDiffStyle:'color:' + (M.payM <= 0 ? 'var(--tx3)' : M.payM >= M.netCashM ? 'var(--green)' : 'var(--amber)'),
      paySource:M.baseFix ? L('规划按手填总预算 ','Planning on a manual budget of ') + F(M.netM) + L('/月','/mo')
        : M.payNone ? L('本月还没有实收，额度为 0','No pay recorded yet this month — limits are 0')
        : M.usePay ? L('本月按实收 ','Using actual pay ') + F(M.payM) + L(' 计算',' this month')
        : (M.payM > 0
            ? L('规划按测算 ','Planning on the estimate ') + F(M.netCashM) + L('/月 · 本月实收 ','/mo · actual ') + F(M.payM)
            : L('本月无实收记录，按测算 ','No actual pay this month · estimating ') + F(M.netCashM) + L('/月','/mo')),
      intoAcctNote:'401k ' + F(M.t401 + M.roth) + ' · match ' + F(M.matchVested) + ' · HSA ' + F(M.hsa + M.hsaEr) + ' · ESPP ' + F(M.espp)
        + (M.esppGain > 0 ? L('（另有浮盈 ',' (+ paper gain ') + F(M.esppGain) + L('，卖出时应税）',', taxable on sale)') : ''),

      fixed:S.fixed.filter(r => !fixIsDone(r) && (!this.fixBefore(r, S.month) || fixPaid[r.id] > 0)).map(r => { const used = fixLogged[r.id] || 0, pd = fixPaid[r.id] || 0, ti = this.fixTerm(r, S.month);
        const isTot = r.basis === 'total', mo = this.fixMonthly(r), plan = ti.active ? mo : 0;
        return Object.assign({}, r, this.rowH('fixed', r), {
          term:r.term == null ? '' : r.term,
          amtVal:isTot ? (r.total == null ? '' : this.og(r).total) : (r.amount == null ? '' : this.og(r).amount),
          onAmtVal:e => this.upd('fixed', r.id, isTot ? 'total' : 'amount', e.target.value),
          basisLabel:isTot ? L('总','Σ') : L('月','mo'),
          basisStyle:'color:' + (isTot ? 'var(--blue)' : 'var(--tx3)') + ';border-color:' + (isTot ? 'var(--blue)' : 'var(--line)'),
          basisTitle:isTot
            ? L('当前：填总额，按期数摊成月付。点击切回按月填','Total mode: amount ÷ term = monthly. Click for monthly mode')
            : L('当前：填每月金额。点击切换为「总额 ÷ 期数」','Monthly mode. Click to enter a total split over N payments'),
          onBasis:() => this.setState(s => Object.assign(this.fwd(s, 'fixed', s.fixed.map(q => { if (q.id !== r.id) return q;
            const t = Math.round(Number(q.term) || 0);
            return q.basis === 'total'
              ? Object.assign({}, q, { basis:'mo', amount:this.fixMonthly(q) ? +this.fixMonthly(q).toFixed(2) : '' })
              : Object.assign({}, q, { basis:'total', term:t > 0 ? q.term : 12,
                  total:+(((Number(q.amount) || 0) * (t > 0 ? t : 12)).toFixed(2)) || '', start:q.start || q.from || s.month });
          })), { carryFrom:null })),
          moLabel:isTot && mo > 0 ? F(mo) : '',
          onTerm:e => { const v = e.target.value;
            this.setState(s => Object.assign(this.fwd(s, 'fixed', s.fixed.map(q => q.id === r.id
              ? Object.assign({}, q, { term:v, start:q.start || q.from || s.month }) : q)), { carryFrom:null })); },
          termLabel:!ti.term ? ''
            : ti.done ? L('已结清','Paid off')
            : ti.pending ? (ti.start.replace('-', '/') + L(' 起',' start'))
            : ti.idx + '/' + ti.term + L(' 期',''),
          termStyle:'color:' + (ti.done ? 'var(--tx4)' : ti.left <= 1 && ti.active ? 'var(--green)' : 'var(--tx3)'),
          termTitle:!ti.term ? L('留空＝长期支出；填数字＝分期总期数，到期自动停止计入',
                                 'Blank = ongoing; a number = total installments, auto-stops when finished')
            : (isTot ? L('总额 ','Total ') + F(Number(r.total) || 0) + L(' ÷ ',' ÷ ') + ti.term + L(' 期 = ',' = ') + F(mo) + L('/月','/mo') + ' · ' : '')
              + L('首期 ','First ') + ti.start.replace('-', '/') + L(' · 共 ',' · ') + ti.term + L(' 期',' payments')
              + L(' · 末期 ',' · last ') + this.addMon(ti.start, ti.term - 1).replace('-', '/')
              + (ti.active ? L(' · 还剩 ',' · ') + ti.left + L(' 期',' left') : ''),
          usedLabel:pd > 0 ? F(used) : L('未记','—'),
          usedStyle:'color:' + (used > plan + 0.5 ? 'var(--red)' : pd > 0 ? 'var(--green)' : 'var(--tx4)'),
          usedTitle:pd > 0
            ? (L('本月已记 ','Logged this month ') + F(used) + (pd > used ? L(' · 报销 ',' · reimbursed ') + F(pd - used) : '') + L(' · 规划 ',' · planned ') + F(plan)
               + (x => Math.abs(x - plan) > 0.5 ? (x > plan ? L(' · 超 ',' · over ') : L(' · 少 ',' · under ')) + F(Math.abs(x - plan)) : '')(fillOf(used, pd, plan)))
            : L('本月还没记这一项','Not logged this month') }); }),
      hasFixDone:fixDone.length > 0,
      fixDoneLabel:L('已结清 ','Paid off · ') + fixDone.length + L(' 项',' items') + ' · ' + F(fixDone.reduce((a, r) => a + this.fixMonthly(r) * (this.fixTerm(r, S.month).term || 1), 0)),
      fixDoneCaret:S.fixArcOpen ? '▾' : '▸',
      fixArcOpen:!!S.fixArcOpen,
      toggleFixArc:() => this.setState(s => ({ fixArcOpen:!s.fixArcOpen })),
      fixDoneRows:fixDone.map(r => { const ti = this.fixTerm(r, S.month);
        return { id:r.id, name:r.name || L('未命名','Untitled'),
          total:F(this.fixMonthly(r) * (ti.term || 1)),
          range:ti.term > 1 ? ti.start.replace('-', '/') + ' – ' + this.addMon(ti.start, ti.term - 1).replace('-', '/') : ti.start.replace('-', '/'),
          onDel:() => this.del('fixed', r.id) }; }),
      hasFixTerm:S.fixed.some(r => !fixIsDone(r) && this.fixTerm(r, S.month).term > 0),
      fixTermNote:(() => {
        const t = S.fixed.filter(r => !fixIsDone(r) && this.fixTerm(r, S.month).term > 0 && (!this.fixBefore(r, S.month) || fixPaid[r.id] > 0));
        if (!t.length) return '';
        const act = t.filter(r => this.fixTerm(r, S.month).active);
        const mo = act.reduce((x, r) => x + this.fixMonthly(r), 0);
        return L('含分期 ', '') + act.length + L(' 项 · 按月摊入 ', act.length === 1 ? ' installment counted monthly: ' : ' installments counted monthly: ') + F(mo) + L('/月', '/mo')
          + (act.length < t.length ? (L(' · ', ' · ') + (t.length - act.length) + L(' 项不在期内', ' out of term')) : '');
      })(),
      fixLoggedNote:S.fixed.length
        ? (L('本月已记 ','Logged ') + F(fixLoggedTotal) + ' / ' + F(M.fixedM) + (fixCnt ? ' · ' + fixCnt + L(' 笔',' entries') : ''))
        : '',
      addFixed:() => this.setState(s => Object.assign(this.fwd(s, 'fixed', s.fixed.concat({ id:this.uid(), name:'', amount:'', from:s.month })), { carryFrom:null })),
      fFixedM:F(M.fixedM), fDispM:F(dispM), plans, planSegs, envSplit,
      yTotalPct:sReal ? '100%' : '—',
      fixSplit, fixShareNote:M.netM > 0
        ? L('占月到手现金 ','of monthly net cash ') + F(M.netM) + L(' 的 ',' — ') + (M.fixedM / M.netM * 100).toFixed(0) + '%'
        : L('本月还没有实收，占比无法计算','No pay recorded this month — share unavailable'),
      addPlan:() => this.setState(s => Object.assign(this.fwd(s, 'plans', s.plans.concat({ id:this.uid(), name:'', amount:'', cat:'spend' })), { carryFrom:null })),
      openPj:() => this.setState({ pjModal:{ name:'', desc:'', start:todayISO, end:'', budget:'' } }),
      hasProjects:projs.length > 0, noProjects:projs.length === 0,
      pjSecNote:projs.length
        ? projs.length + L(' 个项目 · 预算合计 ',' projects · budget ') + F(projs.reduce((a, p) => a + n(p.budget), 0)) + L(' · 已用 ',' · used ') + F(projs.reduce((a, p) => a + (pjUsed[p.id] || 0), 0))
        : L('一段时间的集中花销（自驾游、搬家）· 设起止日期与总预算，记账时和信封平级','Concentrated spending over a period (a road trip, a move) · set dates and a budget; it sits alongside envelopes when you record'),
      pjCards:projs.filter(p => !p.closed).map(p => {
        const bud = n(p.budget), used = pjUsed[p.id] || 0, hold = pjHold[p.id] || 0, remB = this.remOf(bud, false, used, 0, hold);
        const subSum = (p.subs || []).reduce((a, sb) => a + n(sb.amount), 0);
        const cand = S.entries.filter(e => pjIn(p, e.date) && !this.pjParse(e.env) && this.rpTo(e) == null).length;
        const mine = pjCnt[p.id] || 0, stt = pjStat(p);
        return { id:p.id, name:p.name, desc:p.desc || '', start:p.start || '', end:p.end || '', budget:this.og(p).budget,
          color:pjColor[p.id], status:stt,
          statusStyle:'background:' + (stt === L('进行中','Active') ? 'rgba(45,212,167,.16);color:var(--green)' : stt === L('未开始','Upcoming') ? 'rgba(90,162,255,.16);color:var(--blue)' : 'rgba(143,161,189,.14);color:var(--tx3)'),
          onName:e => this.upd('projects', p.id, 'name', e.target.value),
          onDesc:e => this.upd('projects', p.id, 'desc', e.target.value),
          onStart:e => this.upd('projects', p.id, 'start', e.target.value),
          onEnd:e => this.upd('projects', p.id, 'end', e.target.value),
          onBudget:e => this.upd('projects', p.id, 'budget', e.target.value),
          onDel:() => this.delProject(p.id),
          fUsed:F(used), fBud:F(bud), fRem:F(remB), ...(bud > 0 ? holdOf(used, hold, bud) : {}),
          remStyle:'color:' + (bud - used < 0 ? 'var(--red)' : remB < 0 ? 'var(--amber)' : 'var(--green)'),
          pctLabel:bud > 0 ? (used / bud * 100).toFixed(0) + '%' : L('未设预算','No budget'),
          barStyle:'height:100%;width:' + (bud > 0 ? Math.min(100, used / bud * 100) : 0) + '%;background:' + (bud > 0 && used > bud ? 'var(--red)' : 'rgba(143,161,189,.42)'),
          subs:(p.subs || []).map(sb => ({ id:sb.id, name:sb.name, amount:this.og(sb).amount,
            fUsed:F(pjSubUsed[p.id + '|' + sb.id] || 0),
            onName:e => this.updSub(p.id, sb.id, 'name', e.target.value),
            onAmt:e => this.updSub(p.id, sb.id, 'amount', e.target.value),
            onDel:() => this.delSub(p.id, sb.id) })),
          addSub:() => this.addSub(p.id),
          subNote:(p.subs || []).length
            ? L('子项合计 ','Sub-items total ') + F(subSum) + (bud > 0 ? '，' + (subSum > bud ? L('超出总预算 ','over budget by ') + F(subSum - bud) : L('总预算还剩 ','budget left ') + F(bud - subSum)) : '') + ' · ' + mine + L(' 笔已归入',' entries assigned')
            : L('还没有子项 · 记账时直接选项目名即可','No sub-items yet — just pick the project name when recording'),
          grabLabel:L('归入区间内 ','Assign ') + cand + L(' 笔',''),
          grabStyle:cand > 0 ? '' : 'opacity:.35;pointer-events:none',
          onGrab:() => this.grabRange(p.id),
          releaseLabel:L('移出 ','Release ') + mine + L(' 笔',''),
          releaseStyle:mine > 0 ? '' : 'opacity:.35;pointer-events:none',
          onRelease:() => this.releaseProject(p.id),
          autoLabel:(p.auto ? '✓ ' : '') + L('区间内新消费默认归入','Auto-assign new spending in range'),
          autoStyle:p.auto ? 'background:rgba(90,162,255,.16);border:1px solid var(--lineH);color:var(--tx)' : 'border:1px solid var(--line);color:var(--tx3)',
          onAuto:() => { const on = !p.auto; this.setState(s => ({ projects:(s.projects || []).map(x => x.id === p.id ? Object.assign({}, x, { auto:on }) : (on ? Object.assign({}, x, { auto:false }) : x)),
            qEnv:on ? this.pjKey(p.id) : (s.qEnv && this.pjParse(s.qEnv) && this.pjParse(s.qEnv).pid === p.id ? null : s.qEnv) })); },
          reimb:!!p.reimb, reimbLabel:(p.reimb ? '✓ ' : '') + L('可报销','Reimbursable'),
          reimbStyle:p.reimb ? 'background:rgba(90,162,255,.16);border:1px solid var(--lineH);color:var(--tx)' : 'border:1px solid var(--line);color:var(--tx3)',
          onReimb:() => this.upd('projects', p.id, 'reimb', !p.reimb),
          offH:L('抵扣借款','Offset a loan'), addOffL:L('+ 抵扣','+ Offset'),
          reimH:L('报销款','Reimbursement'), addReimL:L('+ 报销额','+ Reimbursement'),
          reimSum:(p.reims || []).some(o => n(o.amt) > 0) ? L('已报销 ','Reimbursed ') + F((p.reims || []).reduce((a, o) => a + n(o.amt), 0)) : '',
          reims:(p.reims || []).map(o => ({ id:o.id, payId:o.payId || '', amt:this.og(o).amt || '', cs:this.cs((S.pays || []).find(q => q.id === o.payId)),
            opts:[{ v:'', label:L('选择报销款','Pick a reimbursement') }].concat((S.pays || []).filter(q => q.type === 'refund' && (q.id === o.payId || this.dueO(q) > 0)).sort((a, b) => (a.date || '').localeCompare(b.date || ''))
              .map(q => ({ v:q.id, label:(q.date || '').slice(2).replace(/-/g, '/') + ' ' + (q.name || L('报销','Reimbursement')) + ' · ' + this.fR(q) + (q.id === o.payId ? '' : ' · ' + L('剩 ','left ') + this.fC(this.dueO(q), this.cs(q))) }))),
            onPay:e => this.updLink(p.id, 'reims', o.id, 'payId', e.target.value), onAmt:e => this.updLink(p.id, 'reims', o.id, 'amt', e.target.value),
            onDel:() => this.updLink(p.id, 'reims', o.id, null) })),
          addReim:() => this.setState(s => ({ projects:(s.projects || []).map(x => x.id !== p.id ? x : Object.assign({}, x, { reims:(x.reims || []).concat({ id:this.uid(), payId:'', amt:'' }) })) })),
          ...(() => { const back = (p.reims || []).concat(p.offs || []).reduce((a, o) => a + n(o.amt), 0), g = back - used;
            return { gapSpentL:L('花费','Spent'), gapSpent:F(used), gapBackL:L('已报','Back'), gapBack:F(back),
              gapL:L('差额','Net'), gap:(g < 0 ? '−' : '+') + F(Math.abs(g)), gapStyle:'color:' + (g < 0 ? 'var(--red)' : g > 0 ? 'var(--green)' : 'var(--tx2)') }; })(),
          offSum:(p.offs || []).some(o => n(o.amt) > 0) ? L('已抵扣 ','Offset ') + F((p.offs || []).reduce((a, o) => a + n(o.amt), 0)) : '',
          offs:(p.offs || []).map(o => ({ id:o.id, loanId:o.loanId || '', amt:this.og(o).amt || '', cs:this.cs((S.pays || []).find(q => q.id === o.loanId)), date:this.offDate(o), onDate:e => this.updOff(p.id, o.id, 'date', e.target.value),
            onLoan:e => this.updOff(p.id, o.id, 'loanId', e.target.value), onAmt:e => this.updOff(p.id, o.id, 'amt', e.target.value),
            onDel:() => this.updOff(p.id, o.id, null) })),
          addOff:() => this.setState(s => ({ projects:(s.projects || []).map(x => x.id !== p.id ? x : Object.assign({}, x, { offs:(x.offs || []).concat({ id:this.uid(), loanId:'', amt:'', date:this.isoLocal() }) })) })),
          closeLabel:L('结项','Close out'),
          onClose:() => this.upd('projects', p.id, 'closed', true) };
      }),
      refundOpts:[{ v:'', label:L('选择报销款','Pick a reimbursement') }].concat((S.pays || []).filter(q => q.type === 'refund').slice().sort((a, b) => (a.date || '').localeCompare(b.date || ''))
        .map(q => ({ v:q.id, label:(q.date || '').slice(2).replace(/-/g, '/') + ' ' + (q.name || L('报销','Reimbursement')) + ' · ' + this.fR(q) }))),
      loanOpts:[{ v:'', label:L('选择借款','Pick a loan') }].concat((S.pays || []).filter(q => q.type === 'loan').slice().sort((a, b) => (a.date || '').localeCompare(b.date || ''))
        .map(q => ({ v:q.id, label:(q.date || '').slice(2).replace(/-/g, '/') + ' ' + (q.name || L('借款','Loan')) + ' · ' + this.fR(q) }))),
      hasPjDone:projs.some(p => p.closed), pjReopenL:L('恢复','Reopen'),
      pjDoneOpen:!!S.pjDoneOpen && projs.some(p => p.closed),
      pjDoneCaret:(S.pjDoneOpen && projs.some(p => p.closed)) ? '▾' : '▸',
      pjDoneBtnStyle:'color:var(--' + (projs.some(p => p.closed) ? 'tx3' : 'line3') + ')',
      pjDoneLabel:L('已结项 ','Closed ') + projs.filter(p => p.closed).length + L(' 个','') ,
      togglePjDone:() => this.setState(s2 => ({ pjDoneOpen:!s2.pjDoneOpen })),
      pjDone:projs.filter(p => p.closed).map(p => {
        const bud = n(p.budget), used = pjUsed[p.id] || 0;
        return { id:p.id, name:p.name || L('项目','Project'), color:pjColor[p.id],
          range:pjRange(p), cnt:pjCnt[p.id] || 0,
          sum:F(used) + (bud > 0 ? ' / ' + F(bud) : ''),
          onReopen:() => this.upd('projects', p.id, 'closed', false),
          onDel:() => this.delProject(p.id) };
      }),
      pjDoneNote:L('结项后不再出现在记账分类里 · 已归入的账目保留','Closed projects no longer appear when recording · past entries are kept'),
      lmModalOpen:!!S.lmModal,
      lmIsPay:(S.lmModal || {}).mode !== 'calc', lmIsCalc:(S.lmModal || {}).mode === 'calc',
      lmPayTabStyle:(S.lmModal || {}).mode !== 'calc' ? 'background:var(--sel);color:var(--tx)' : 'color:var(--tx3)',
      lmCalcTabStyle:(S.lmModal || {}).mode === 'calc' ? 'background:var(--sel);color:var(--tx)' : 'color:var(--tx3)',
      lmPickPay:() => this.setLm('mode', 'pay'), lmPickCalc:() => this.setLm('mode', 'calc'),
      lmPayId:(S.lmModal || {}).payId || '', lmIncId:(S.lmModal || {}).incId || '',
      lmName:(S.lmModal || {}).name || '', lmAmount:(S.lmModal || {}).amount || '',
      onLmPay:e => this.setLm('payId', e.target.value), onLmInc:e => this.setLm('incId', e.target.value),
      onLmName:e => this.setLm('name', e.target.value), onLmAmount:e => this.setLm('amount', e.target.value),
      lmPayOpts:(S.pays || []).slice().sort((a, b) => (b.date || '').localeCompare(a.date || ''))
        .filter(q => !S.incomes.some(i => i.payRef === q.id))
        .map(q => ({ id:q.id, label:(q.date || '') + '　' + (q.name || L('实收','Paycheck')) + '　' + this.fR(q) })),
      lmHasPays:(S.pays || []).some(q => !S.incomes.some(i => i.payRef === q.id)),
      lmNoPays:!(S.pays || []).some(q => !S.incomes.some(i => i.payRef === q.id)),
      lmIncOpts:S.incomes.filter(i => i.payout === 'lump').map(i => ({ id:i.id,
        label:(i.name || L('单笔收入','One-off')) + '　' + F(this.incAmt(i)) })),
      lmNeedFields:!(S.lmModal || {}).incId,
      lmCreateStyle:this.lmReady() ? '' : 'opacity:.45;pointer-events:none',
      closeLm:() => this.setState({ lmModal:null }),
      openLm:() => this.setState({ lmModal:{ mode:(S.pays || []).length ? 'pay' : 'calc', payId:'', incId:'', name:'', amount:'' } }),
      createLm:() => this.createLump(),
      pjModalOpen:!!S.pjModal,
      pmName:(S.pjModal || {}).name || '', pmDesc:(S.pjModal || {}).desc || '',
      pmStart:(S.pjModal || {}).start || '', pmEnd:(S.pjModal || {}).end || '', pmBudget:(S.pjModal || {}).budget || '',
      onPm:k => e => this.setState(s => ({ pjModal:Object.assign({}, s.pjModal, { [k]:e.target.value }) })),
      onPmName:e => this.setPm('name', e.target.value), onPmDesc:e => this.setPm('desc', e.target.value),
      onPmStart:e => this.setPm('start', e.target.value), onPmEnd:e => this.setPm('end', e.target.value),
      onPmBudget:e => this.setPm('budget', e.target.value),
      closePj:() => this.setState({ pjModal:null }),
      createPj:() => this.createProject(),
      planScopeNote:S.carryFrom ? L('延续 ','Continuing ') + S.carryFrom.replace('-', '/') + L(' 的规划 · 直接编辑即成为本月独立版本',' · editing makes this month its own version')
        : L('本月独立规划 · 只影响 ','Independent plan · affects only ') + S.month.replace('-', '/'),
      canResetPlan:Object.keys(S.hist || {}).some(m => m < S.month),
      resetPlan:() => this.resetPlan(),
      fFlexM:Math.abs(rem) < 0.5 ? L('已分配完','Fully allocated') : rem < 0 ? '超配 ' + F(-rem) + L('/月','/mo') : F(rem) + L('/月','/mo'),
      flexLabelM:Math.abs(rem) < 0.5 ? L('分配状态','Allocation') : rem < 0 ? L('超出可分配','Over available') : L('自由支配（未分配）','Unallocated'),
      flexStyle:'color:' + (Math.abs(rem) < 0.5 ? 'var(--green)' : rem < 0 ? 'var(--red)' : 'var(--blue)'), lumpPools,
      hasLumps:lumpPools.length > 0, noLumps:lumpPools.length === 0,
      lumpCountLabel:lumpPools.length ? String(lumpPools.length) : '',
      lumpSecNote:lumpPools.length
        ? L('来自收入页的 ','From the income page: ') + lumpPools.length + L(' 笔 · 全年到手 ',' items · net for the year ') + F(lumpNetAll) + L(' · 到账后按笔规划',' · planned individually')
        : L('Bonus、RSU、签字费等单笔入账 · 点右侧按钮新建，可绑定实收或测算','Bonus, RSU, signing — create one on the right, bound to actual pay or the estimator'),

      month:S.month, monthLabel:S.month.replace('-', ' / '),
      prevMonth:() => this.goMonth(-1),
      ...(() => {
        const [cy, cm] = S.month.split('-').map(Number);
        const ys = [cy, new Date().getFullYear() + 1];
        S.entries.forEach(e => { const y = +(e.date || '').slice(0, 4); if (y) ys.push(y); });
        Object.keys(S.hist || {}).forEach(k => { const y = +k.slice(0, 4); if (y) ys.push(y); });
        const lo = Math.min(...ys), hi = Math.max(...ys), yearOpts = [];
        for (let y = hi; y >= lo; y--) yearOpts.push(String(y));
        const jump = (y, m) => { const d = (y - cy) * 12 + (m - cm); if (d) this.goMonth(d); };
        return { yearOpts, monOpts:Array.from({ length:12 }, (_, i) => String(i + 1).padStart(2, '0')),
          pickY:String(cy), pickM:String(cm).padStart(2, '0'),
          onPickY:e => jump(+e.target.value, cm), onPickM:e => jump(cy, +e.target.value) };
      })(),
      nextMonth:() => this.goMonth(1),
      entryCount:monthEntries.length, fActual:F(actual), fPlanTotal:F(planTotal),
      qAmt:S.qAmt || '', onQAmt:e => this.setState({ qAmt:e.target.value }),
      qEnv:S.qEnv || this.firstEnv(S), onQEnv:e => this.setState({ qEnv:e.target.value }),
      qDate:S.qDate || (isCur ? this.isoLocal(today) : S.month + '-01'), onQDate:e => this.setState({ qDate:e.target.value }),
      qBmOn:qShift, qBmL:this.bmL(qBmCur, qDateCur), qBmTip:T.bmL + ' ' + this.moFull(qBmCur), qBmCls:'tn-bmf' + (qShift ? ' on' : ''),
      qBmLo:bmI <= 0, qBmHi:bmI >= bmKs.length - 1, qBmPrev:bmTo(-1), qBmNext:bmTo(1), qEnvH:S.qEnvOpen ? 'min-height:' + Math.min(250, Math.max(...bmKs.map(optH))) + 'px' : '',
      qNote:S.qNote || '', onQNote:e => this.setState({ qNote:e.target.value }),
      qRowTouch:() => { this._qRowAt = Date.now(); },
      calcOpen:!!S.calcOpen, calcExpr:S.calcExpr || '',
      calcPreview:(() => { const v = this.calcEval(S.calcExpr); return v == null || String(v) === String(S.calcExpr || '').trim() ? '' : '= ' + v; })(),
      calcToggle:e => { e.stopPropagation(); this.setState(s => ({ calcOpen:!s.calcOpen, calcExpr:s.calcOpen ? '' : String(s.qAmt || '') })); },
      onCalcExpr:e => this.setState({ calcExpr:e.target.value.replace(/[^0-9.+\-*/×÷−()\s]/g, '') }),
      onCalcKey:e => {
        if (e.key === 'Enter' || e.key === '=') { e.preventDefault(); e.stopPropagation(); this.calcCommit(); }
        else if (e.key === 'Escape') { e.stopPropagation(); this.setState({ calcOpen:false, calcExpr:'' }); }
      },
      calcKeys:['C','⌫','(',')','7','8','9','÷','4','5','6','×','1','2','3','−','0','.','=','+'].map(k => {
        const op = '÷×−+'.indexOf(k) >= 0, eq = k === '=', fn = k === 'C' || k === '⌫' || k === '(' || k === ')';
        return { label:k,
          style:'height:30px;border-radius:7px;font-size:14px;font-variant-numeric:tabular-nums;display:flex;align-items:center;justify-content:center;text-align:center;padding:0;' + (eq ? 'background:var(--blue);color:var(--inset2);font-weight:700' : op ? 'background:var(--card);color:var(--blue);font-weight:600' : fn ? 'background:var(--card);color:var(--tx3);font-size:12.5px' : 'background:var(--card2);color:var(--tx)'),
          on:ev => { ev.stopPropagation();
            if (eq) return this.calcCommit();
            /* 在光标处插入 / 删除：点输入框里的某个位置，就从那里开始编辑；选中一段则替换或删掉那段 */
            const el = document.getElementById('tn-calc-in'), x = S.calcExpr || '';
            let a = el && el.selectionStart != null ? el.selectionStart : x.length, b = el && el.selectionEnd != null ? el.selectionEnd : x.length;
            a = Math.min(a, x.length); b = Math.min(Math.max(a, b), x.length);
            let nx, pos;
            if (k === 'C') { nx = ''; pos = 0; }
            else if (k === '⌫') { if (a !== b) { nx = x.slice(0, a) + x.slice(b); pos = a; } else if (a > 0) { nx = x.slice(0, a - 1) + x.slice(a); pos = a - 1; } else { nx = x; pos = 0; } }
            else { nx = x.slice(0, a) + k + x.slice(b); pos = a + k.length; }
            this.setState({ calcExpr:nx }, () => { const e2 = document.getElementById('tn-calc-in');
              if (e2) { try { e2.focus(); e2.setSelectionRange(pos, pos); } catch (er) {} } }); } };
      }),
      calcKeep:e => e.preventDefault(),
      addEntry:() => this.addEntry(),
      envOptions:pjOpts,
      qEnvLabel:envNmAt(qEnvCur, qBmCur),
      qAddHint:this.rpLoan(qEnvCur) ? L('回车提交','Enter to submit') + ' · ' + rpOpt(this.rpLoan(qEnvCur)).sub : autoPj ? L('回车提交 · 当前日期默认归入「','Enter to submit · this date auto-assigns to "') + (autoPj.name || L('项目','Project')) + L('」','"')
        : L('回车提交','Enter to submit'),
      qEnvOpen:!!S.qEnvOpen,
      envPopStyle:S.envPos ? ('left:' + S.envPos.left + 'px;top:' + S.envPos.top + 'px' + (S.envPos.up ? ';transform:translateY(-100%)' : '')) : 'display:none',
      onEnvEnter:() => this.setState({ qEnvOpen:true }),
      onEnvLeave:() => this.setState({ qEnvOpen:false, qEnvQ:'' }),
      qEnvQ:S.qEnvQ || '',
      onQEnvQ:e => this.setState({ qEnvQ:e.target.value }),
      onQEnvQKey:e => {
        if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); if (this._qEnvFirst) this.setState({ qEnv:this._qEnvFirst, qEnvOpen:false, qEnvQ:'' }); }
        else if (e.key === 'Escape') this.setState({ qEnvOpen:false, qEnvQ:'' });
      },
      envProgress:envRows, paceNote:dayNow + '/' + days + ' · ' + (pacePct * 100).toFixed(0) + (E ? '% · projects counted cumulatively' : '% · 项目按累计计'),
      rngBarShow:rngOn && rngMons > 1 && S.flowView !== 'chart',
      rngMonthsShow:rngOn && rngView === 'months' && S.flowView !== 'chart',
      rngMonthRows, rngTotalLabel:L('总计','Total'), rngTotalCnt:listEnts.length + L(' 笔',''), rngTotalSum:F(rngTotal), goRngAll:setRngView('all'),
      rngCanBack:rngOn && rngView !== 'months', rngBack:setRngView('months'), rngBackLabel:L('‹ 按月','‹ By month'),
      rngViewLabel:!rngOn ? '' : rngView === 'months' ? L('按月汇总 · 点月份看明细，点总计看全部','By month · tap a month or Total')
        : rngView === 'all' ? L('全部 ','All ') + listEnts.length + L(' 笔',' entries') : rngView.replace('-', ' / ') + ' · ' + (listMonCnt[rngView] || 0) + L(' 笔 · ',' · ') + F(listMonSum[rngView] || 0),
      rngSortShow:rngOn && rngView !== 'months',
      rngSortDateStyle:'flex:none;white-space:nowrap;padding:3px 10px;border-radius:6px;font-size:12px;' + (rngSort === 'date' ? 'background:var(--sel);color:var(--tx)' : 'color:var(--tx3)'),
      rngSortAmtStyle:'flex:none;white-space:nowrap;padding:3px 10px;border-radius:6px;font-size:12px;' + (rngSort === 'amt' ? 'background:var(--sel);color:var(--tx)' : 'color:var(--tx3)'),
      rngSortDate:() => this.setState({ rngSort:'date' }), rngSortAmt:() => this.setState({ rngSort:'amt' }),
      entries:shownEnts.map((e, j) => ({ id:e.id,
        showHead:((rngOn && rngView === 'all' && rngSort === 'date') || (srAll && !rngOn)) && rngMons > 1 && (j === 0 || this.bmOf(shownEnts[j - 1]) !== this.bmOf(e)),
        headLabel:this.bmOf(e).replace('-', ' / '),
        headSum:(listMonCnt[this.bmOf(e)] || 0) + L(' 笔 · ',' · ') + F(listMonSum[this.bmOf(e)] || 0),
        day:(e.date || '').slice(5).replace('-', '/'), envFull:envOf(e), envLabel:(() => { const nm = envOf(e), q = this.pjParse(e.env || '');
          if (q && selCat === 'pj:' + q.pid){ const P0 = projs.find(x => x.id === q.pid) || {}, sb = q.sid ? (P0.subs || []).find(x => x.id === q.sid) : null;
            return sb ? (sb.name || L('子项','Sub-item')) : L('杂费','Misc'); }
          if (selRp){ const q0 = this.rpLoanOf(e); return q0 ? this.loanNm(q0) : L('未关联','Unlinked'); }
          return nm; })(),
        envOpen:S.envEdit === e.id, envOpts:rowEnvOpts(e),
        envBtnStyle:'font-size:12px;text-align:left;width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:1px 3px;border-radius:5px;border:1px solid '
          + (S.envEdit === e.id ? 'var(--lineH)' : 'transparent') + ';color:' + ((e.env || 'other') === 'other' ? 'var(--tx3)' : 'var(--tx2)'),
        toggleEnv:ev => { const b = ev && ev.currentTarget ? ev.currentTarget.getBoundingClientRect() : null;
          const up = b && (window.innerHeight - b.bottom) < 260 && b.top > 260;
          this.setState(s => ({ envEdit:s.envEdit === e.id ? null : e.id,
            envPos:b ? { left:Math.round(b.left), top:Math.round(up ? b.top - 4 : b.bottom + 4), up } : null })); },
        date:e.date || '',
        openDate:ev => { ev.preventDefault(); const b = ev.currentTarget.getBoundingClientRect(), up = window.innerHeight - b.bottom < 320 && b.top > window.innerHeight - b.bottom;
          this.setState({ dpOpen:{ id:e.id, left:Math.round(b.left), top:Math.round(up ? b.top - 4 : b.bottom + 4), up }, dpView:(e.date || this.isoLocal()).slice(0, 7) }); },
        bm:this.bmTx(e), bmTip:this.bmTx(e) ? T.bmL + ' ' + this.moFull(this.bmOf(e)) : '', cls:monOnly && this.bmOf(e) !== S.month ? 'tn-dim' : '',
        note:e.note || '', onNote:ev => this.upd('entries', e.id, 'note', ev.target.value),
        amount:this.og(e).amount, cs:this.cs(e), cc:() => this.curFlip('entries', e.id), onAmt:ev => this.upd('entries', e.id, 'amount', ev.target.value),
        impStyle:e.imp ? 'color:var(--amber);font-weight:700' : 'color:var(--tx3);opacity:.55',
        toggleImp:() => { if (!e.imp) this.fxImp(e); this.upd('entries', e.id, 'imp', !e.imp); },
        rbOn:!!this.og(e).rb, rbCls:'tn-rbb' + (!this.rbTx(e) ? '' : this.og(e).rbOn ? ' y' : ' w'), rbSt:this.rpTo(e) == null ? '' : 'visibility:hidden', rbTx:this.rbTx(e), rbTCls:this.og(e).rbOn ? 'y' : 'w', sub:!!(this.bmTx(e) || this.rbTx(e)), amtSt:rbOnly ? '' : this.rb0(e), rbTip:T.rbL + (this.rbTx(e) ? ' · ' + this.rbTx(e) : ''),
        openRb:ev => { const b = ev.currentTarget.getBoundingClientRect(), up = window.innerHeight - b.bottom < 244 && b.top > window.innerHeight - b.bottom; if (!this.og(e).rb) this.rbSet(e.id, { rb:true });
          this.setState({ rbPart:null, rbPop:{ id:e.id, x:Math.round((b.left + b.right) / 2), y:Math.round(up ? b.top - 6 : b.bottom + 6), up } }); },
        delLabel:S.delArm === e.id ? L('确认','Delete?') : '×',
        delStyle:S.delArm === e.id
          ? 'color:var(--red);font-weight:700;font-size:11.5px;border:1px solid var(--redLine);border-radius:6px;padding:2px 6px'
          : 'color:var(--tx3);font-size:15px;padding:0 3px',
        onDel:() => { if (S.delArm === e.id){ this.setState({ delArm:null }); this.del('entries', e.id); }
          else { clearTimeout(this._da); this.setState({ delArm:e.id });
            this._da = setTimeout(() => this.setState(st => st.delArm === e.id ? { delArm:null } : {}), 3500); } } })),
      axSecOpen:!(S.secClosed || {}).ax, toggleAxSec:() => this.toggleSec('ax'),
      axFrom, axTo, axFromD, axToD,
      axKey:e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); try { e.currentTarget.showPicker(); } catch (_) {} } },
      axPick:e => { try { e.currentTarget.showPicker(); } catch (_) {} },
      onAxFrom:e => { const v = e.target.value; if (v) this.setState({ axFrom:v, axRel:0, axTo:axToD >= v ? axToD : v }); },
      onAxTo:e => { const v = e.target.value; if (v) this.setState({ axTo:v, axRel:0, axFrom:axFromD <= v ? axFromD : v }); },
      axOpts:[1, 3, 6, 12].map(k => ({ label:k === 1 ? L('本月','This month') : spanLbl(k),
        style:axPreset(k) ? 'background:var(--blue);border:1px solid var(--blue);color:var(--inset2);font-weight:700'
          : 'border:1px solid var(--line);color:var(--tx2)',
        pick:() => this.setState({ axRel:k, axTo:null, axFrom:null }) })),
      axNote:axFromD.replace(/-/g, '/') + ' – ' + axToD.replace(/-/g, '/') + ' · ' + axN + L(' 个月 · ',' months · ')
        + axEnts.length + L(' 笔记账 · 只统计已记录的流水，不含规划',' entries · recorded flow only, no plan figures'),
      axTitle:axT[axViewCur],
      axSub:axT[axViewCur + 'Sub'],
      axShowCat:axViewCur === 'cat', axShowMon:axViewCur === 'mon', axShowInc:axIsInc,
      axGroupOpts:(axIsInc ? [['type', L('按类型','By type')], ['desc', L('按说明','By description')]]
        : [['env', L('按信封','By envelope')], ['type', L('按类型','By type')], ['size', L('按金额大小','By amount')], ['kw', L('按备注','By note')], ['plan', L('计划内 / 外','Planned vs not')]])
        .map(([k, lb]) => ({ k, label:lb })),
      axGroupCur:axIsInc ? axIncG : axGroup,
      onAxGroup:ev => this.setState(axIsInc ? { axIncG:ev.target.value, axIncTF:null } : { axGroup:ev.target.value, axTypeF:null }),
      axShowSplit:!axIsInc && axGroup === 'env',
      axHasTypeF:axIsInc ? !!axIncTF : !!axTypeF,
      axTypeFLbl:axIsInc ? (axIncTF ? axPTName(axIncTF) + '  ×' : '') : (axTypeF ? axTypeDef[axTypeF][0] + '  ×' : ''),
      clearAxTypeF:() => this.setState(axIsInc ? { axIncTF:null, axIncG:'type' } : { axTypeF:null, axGroup:'type' }),
      axIncEmpty:axIsInc && axIncRows0.length === 0,
      axIncRows:axIncRows0.map(r => ({ name:r.name, color:r.color,
        fV:F(r.v), pct:axIncTot > 0 ? (r.v / axIncTot * 100).toFixed(1) + '%' : '—',
        note:F(r.v / axN) + L('/月 均','/mo avg') + ' · ' + r.cnt + L(' 笔',''),
        bar:'height:100%;width:' + (Math.max(0, r.v) / axIncMax * 100).toFixed(1) + '%;background:' + r.color,
        cur:r.ty ? 'cursor:pointer' : 'cursor:default',
        go:() => { if (r.ty) this.setState({ axIncG:'desc', axIncTF:r.ty }); } })),
      axSplitLbl:axSplit ? L('合并子项','Merge sub-items') : L('拆分子项','Split sub-items'),
      axSplitToggle:() => this.setState(s => ({ axSplit:!s.axSplit })),
      axViewOpts:[['cat', axT.cat], ['inc', axT.inc], ['mon', axT.mon]].map(([k, lb]) => ({ label:lb,
        style:k === axViewCur ? 'background:var(--blue);border:1px solid var(--blue);color:var(--inset2);font-weight:700'
          : 'border:1px solid var(--line);color:var(--tx2)',
        pick:() => this.setState({ axView:k }) })),
      axSpanUnit:L('／','/ ') + spanLbl(axN),
      fAxSpend:F(axSpendF), fAxIn:F(axIn), fAxLeft:F(axLeft), fAxAvg:(axAvgVal < 0 ? '−' : '') + F(Math.abs(axAvgVal)),
      axAvgStyle:axAvgK === 'spend' ? 'color:var(--amber)' : axAvgK === 'in' ? 'color:var(--blue)' : 'color:' + (axAvgVal < 0 ? 'var(--red)' : 'var(--green)'),
      cycAxAvg:() => this.setState({ axAvgK:{ left:'spend', spend:'in', 'in':'left' }[axAvgK] }),
      axAvgRows:axAvgSer.length > 1 ? (() => { const mx = axAvgSer.reduce((a, b) => b.v > a.v ? b : a), mn = axAvgSer.reduce((a, b) => b.v < a.v ? b : a);
        const mean = axAvgSer.reduce((a, b) => a + b.v, 0) / axAvgSer.length, sd = Math.sqrt(axAvgSer.reduce((a, b) => a + (b.v - mean) * (b.v - mean), 0) / axAvgSer.length);
        const sg = v => (v < 0 ? '−' : '') + F(Math.abs(v));
        return [{ k:L('最多 ','High ') + monL(mx.m), v:sg(mx.v) }, { k:L('最少 ','Low ') + monL(mn.m), v:sg(mn.v) },
          { k:L('波动','Variation'), v:Math.abs(mean) > 0.005 ? (sd / Math.abs(mean) * 100).toFixed(0) + '%' : '—' }]; })() : [],
      axLeftStyle:'color:' + (axLeft < 0 ? 'var(--red)' : 'var(--green)'),
      axInNote:axIn > 0 ? (L('月均 ','avg ') + F(axIn / axN) + L('/月','/mo')) : L('这段时间没有实收记录','no pay recorded in range'),
      fAxLeftX:F(axLeft), axLeftStyleX:'color:' + (axLeft < 0 ? 'var(--red)' : 'var(--green)'),
      axLeftNoPay:axIn <= 0,
      axSpendPj:(FO.pj ? [{ k:L('项目花费','Project spend'), v:F(axPJ.A), n:'', st:'color:var(--amber);font-weight:700', vst:'color:var(--amber);font-weight:700' }]
        .concat(axPJ.P > 0 ? [{ k:L('其中未报销','Not yet reimbursed'), v:F(axPJ.P), n:L('暂不计入结余','left out of net'), st:'color:var(--tx3)', vst:'color:var(--tx2);font-weight:600' }] : []) : [])
        .concat([['inv', L('投资','Investing')], ['fix', L('固定支出','Fixed costs')], ['repay', L('还款','Repayments')]].filter(([k]) => axExOut[k] > 0)
          .map(([k, lb]) => ({ k:lb, v:F(axExOut[k]), n:L('不计入','excluded'), st:'color:var(--tx3)', vst:'color:var(--tx2);font-weight:600' }))),
      axInPj:(FO.pj && FO.pj !== 'non' ? [{ k:L('项目报销/抵扣','Project reimb/offset'), v:F(axPJ.B), n:'', st:'color:var(--amber);font-weight:700', vst:'color:var(--amber);font-weight:700' }] : [])
        .concat(this.payTypeList().concat([['none', L('未分类','Untyped')]]).filter(([k]) => axExIn[k] > 0)
          .map(([k, lb]) => ({ k:lb, v:F(axExIn[k]), n:L('不计入','excluded'), st:'color:var(--tx3)', vst:'color:var(--tx2);font-weight:600' }))),
      axLeftRows:axIn <= 0 ? [] : (axC ? [{ k:FO.pj === 'non' ? L('项目花费','Project spend') : FO.pj === 'all' ? L('项目','Projects') : L('项目差额','Project net'), v:(axC < 0 ? '−' : '+') + F(Math.abs(axC)), st:'color:var(--amber);font-weight:700' }] : [])
        .concat([{ k:L('支出','Spend'), v:'−' + F(axSpendF), st:'color:var(--tx3)' }, { k:L('到账','In'), v:'+' + F(axIn), st:'color:var(--tx3)' }]),
      axLeftNoteX:axIn <= 0 ? L('需要先记实收','record pay first') : L('到账 ','in ') + F(axIn) + L(' − 支出 ',' − spend ') + F(axSpendF) + (axC ? (FO.pj === 'non' ? L(' ± 项目花费 ',' ± project spend ') : FO.pj === 'all' ? L(' ± 项目 ',' ± projects ') : L(' ± 项目差额 ',' ± project net ')) + (axC < 0 ? '−' : '+') + F(Math.abs(axC)) : ''),
      axSpendPct:axIn > 0 ? (axSpendF / axIn * 100).toFixed(0) + L('% 的实收','% of pay') : L('无实收对照','no pay to compare'),
      axAvgNote:axCntF ? (axCntF + L(' 笔 · 笔均 ',' entries · avg ') + F(axSpendF / axCntF)) : L('还没有记账','nothing recorded'),
      axLeftNote:axIn > 0 ? (L('实收 ','pay ') + F(axIn) + L(' − 支出 ',' − spend ') + F(axSpend)) : L('需要先记实收','record pay first'),
      axEmpty:!axIsInc && axRows.length === 0,
      axRows:axRows.map(r => ({ k:r.k, ty:r.ty, grp:r.grp, name:r.name, color:r.color,
        fV:F(r.v), pct:axSpend > 0 ? (r.v / axSpend * 100).toFixed(1) + '%' : '—',
        note:F(r.v / axN) + L('/月 均','/mo avg') + (r.cnt ? ' · ' + r.cnt + L(' 笔','') : ''),
        bar:'height:100%;width:' + (r.v / axMax * 100).toFixed(1) + '%;background:' + r.color,
        go:() => { if (r.grp) return; if (r.ty){ this.setState({ axGroup:'env', axTypeF:r.ty }); return; } this.setState({ selCat:r.k, selRange:{ k:r.k, from:axFrom, to:axTo }, selDay:null, flowView:'list' }); this.scrollToFlow(); } })),
      axMonGrid:[1, .75, .5, .25, 0].map(f => ({ label:this.fmtK(axMMax * f),
        top:((1 - f / 1.14) * 100).toFixed(1) + '%' })),
      axMonLeg:axRows.slice(0, 10).map(r => ({ name:r.name, color:r.color })),
      axMonBars:axSeries.map(r => { const sg = axMSeg(r.m), tot = sg.reduce((a, s) => a + s.v, 0); return { label:r.m.slice(2).replace('-', '/'),
        segs:sg.map(s => ({ st:'flex:' + s.v.toFixed(2) + ' 1 0;min-height:1px;background:' + s.r.color, tip:s.r.name + '  ' + F(s.v) })),
        fSp:tot > 0 ? F(tot) : '', fIn:r.pin > 0 ? F(r.pin) : '',
        inH:'width:100%;border-radius:4px 4px 0 0;background:var(--blue);opacity:.85;height:' + Math.max(r.pin > 0 ? 2 : 0, r.pin / (axMMax * 1.14) * 100).toFixed(1) + '%',
        spH:'width:100%;height:' + Math.max(tot > 0 ? 2 : 0, tot / (axMMax * 1.14) * 100).toFixed(1) + '%',
        isCur:r.m === S.month,
        labStyle:'font-size:11.5px;font-variant-numeric:tabular-nums;text-align:center;padding-top:7px;color:' + (r.m === S.month ? 'var(--tx)' : 'var(--tx3)') + (r.m === S.month ? ';font-weight:700' : ''),
        go:() => { const d = this.monIdx(r.m) - this.monIdx(S.month); if (d) this.goMonth(d); } }; }),
      axMonChart:this.mkLine([
        { name:L('实收','Pay recorded'), color:'var(--blue)', vals:axSeries.map(r => r.pin), w:2, area:'rgba(90,162,255,.12)' },
        { name:L('实际支出','Actual spending'), color:'var(--violet)', vals:axSeries.map(r => r.sp), w:2.4 } ],
        axSeries.map(r => r.m.slice(2).replace('-', '/'))),
      axMonRows:axSeries.map(r => ({ label:r.m.slice(2).replace('-', '/'),
        fSp:F(r.sp), fIn:r.pin > 0 ? F(r.pin) : '—',
        spBar:'height:100%;width:' + (r.sp / axMMax * 100).toFixed(1) + '%;background:var(--violet)',
        inBar:'height:100%;width:' + (r.pin / axMMax * 100).toFixed(1) + '%;background:rgba(90,162,255,.55)',
        netLabel:r.pin > 0 ? ((r.net < 0 ? '−' : '+') + F(Math.abs(r.net))) : '',
        netStyle:'color:' + (r.net < 0 ? 'var(--red)' : 'var(--tx3)'),
        go:() => { const d = this.monIdx(r.m) - this.monIdx(S.month); if (d) this.goMonth(d); } })),
      axSpendL:L('实际支出','Actual spending'), axInL:L('实收','Pay recorded'),
      axLeftL:L('结余','Left over'), axAvgL:axAvgK === 'spend' ? L('月均支出','Spending / mo') : axAvgK === 'in' ? L('月均实收','Pay / mo') : L('月均结余','Left over / mo'),
      axSecTitle:L('跨期实际','ACTUALS OVER TIME'),
      noEntries:listEnts.length === 0 && S.flowView !== 'chart', flowEmptyL:rbOnly ? L('没有未报销的支出','Nothing pending') : T.flowEmpty,
      hasFlowFilter:(!!selCat || rbOnly) && S.flowView !== 'chart',
      flowFilterLabel:rbOnly ? T.rbDue : selCat ? envName(canon(selCat)) + (rngOn ? ' · ' + (rngFrom === rngTo ? rngFrom.replace('-', '/') : rngFrom.replace('-', '/') + ' – ' + rngTo.replace('-', '/')) : '') : '',
      flowFilterCount:rbOnly ? listEnts.length + L(' 笔','') + (listEnts.length ? ' · ' + F(listEnts.reduce((a, e) => a + n(e._rb), 0)) : '') : selCat ? (listEnts.length + L(' 笔','') + (rngOn && listEnts.length ? ' · ' + F(listEnts.reduce((a, e) => a + n(e.amount), 0)) : '')) : '',
      clearFlowFilter:() => this.setState({ selCat:null, selRange:null, selSub:null, rbF:null }),
      subChips, hasSubChips:subChips.length > 2 && S.flowView !== 'chart',
      hasFlowFilterAny:!!selCat,
      drillIsMonth:S.drillView !== 'hist', drillIsHist:S.drillView === 'hist',
      drillMonthStyle:S.drillView !== 'hist' ? 'background:var(--sel);color:var(--tx)' : 'color:var(--tx3)',
      drillHistStyle:S.drillView === 'hist' ? 'background:var(--sel);color:var(--tx)' : 'color:var(--tx3)',
      showDrillMonth:() => this.setState({ drillView:'month' }),
      showDrillHist:() => this.setState({ drillView:'hist' }),
      drillMonthLabel:S.month.replace('-', ' / '),
      drillHistLabel:E ? '6 mo' : '近 6 月',
      envColStyle:(selCat && !bulkShow && !selPid && !selRp ? 'display:none;' : '') + 'width:' + this.envColW() + 'px',
      colDragStyle:this.state.envColWDrag ? 'background:linear-gradient(var(--blue2),var(--blue2)) center/2px 100% no-repeat' : '',
      startColDrag:ev => this.startColDrag(ev),
      catColW:this.colW('catColW', 132),
      catDragStyle:this.state.catColWDrag ? 'background:linear-gradient(var(--blue2),var(--blue2)) center/2px 100% no-repeat' : '',
      startCatDrag:ev => this.startColDrag(ev, 'catColW', 132),
      resetCatW:() => { this.setState({ catColW:132 }); try { localStorage.removeItem('truenet.catColW'); } catch (_) {} },
      resetColW:() => { this.setState({ envColW:108 }); try { localStorage.removeItem('truenet.envColW'); } catch (_) {} },
      bulkShow:bulkShow && S.flowView !== 'chart',
      bulkLabel:L('把这 ','Move these ') + listEnts.length + L(' 笔归入',' to'),
      bulkOpts:rawOptsAll.filter(o => !o.h && o.id !== selCat).map(o => ({ id:o.id, label:o.m ? o.label + ' · ' + o.m.replace('-', '/') : envName(o.id) })),
      bulkNew:S.bulkNew || '', onBulkNew:ev => this.setState({ bulkNew:ev.target.value }),
      bulkAmt:S.bulkAmt == null ? '' : S.bulkAmt, onBulkAmt:ev => this.setState({ bulkAmt:ev.target.value }),
      bulkAmtPh:F(listEnts.reduce((a, e) => a + n(e.amount), 0)).replace(this.sym(), ''),
      bulkPick:ev => { const v = ev.target.value; if (v) this.bulkMove(listEnts.map(e => e.id), v); },
      bulkCreate:() => { const nm = String(S.bulkNew || '').trim(); if (nm) this.bulkMove(listEnts.map(e => e.id), null, nm); },
      bulkCreateStyle:'border-radius:8px;padding:6px 12px;font-size:12px;white-space:nowrap;flex:none;' + (String(S.bulkNew || '').trim() ? 'background:var(--blue);color:var(--inset2);font-weight:700' : 'border:1px solid var(--line);color:var(--tx3);pointer-events:none'),
      isFlowList:S.flowView !== 'chart', isFlowChart:S.flowView === 'chart', cal,
      srShow:!!(S.srOpen || sq), sq:S.sq || '',
      sqHas:!!S.sq, clearSq:() => this.setState({ sq:'' }),
      onSq:ev => this.setState({ sq:ev.target.value, flowView:'list' }),
      onSqKey:ev => { if (ev.key === 'Escape') this.setState({ sq:'', srOpen:false }); },
      toggleSr:() => this.setState(s => s.srOpen || s.sq ? { srOpen:false, sq:'' } : { srOpen:true, flowView:'list', rbF:null }),
      srBtnStyle:hdBtn(S.srOpen || sq),
      srMonStyle:'flex:none;white-space:nowrap;padding:3px 10px;border-radius:6px;font-size:12px;' + (!S.sqAll ? 'background:var(--sel);color:var(--tx)' : 'color:var(--tx3)'),
      srAllStyle:'flex:none;white-space:nowrap;padding:3px 10px;border-radius:6px;font-size:12px;' + (S.sqAll ? 'background:var(--sel);color:var(--tx)' : 'color:var(--tx3)'),
      srSetMon:() => this.setState({ sqAll:false }), srSetAll:() => this.setState({ sqAll:true }),
      srSummary:srOn ? (listEnts.length ? listEnts.length + L(' 笔 · ',' · ') + F(listEnts.reduce((a, e) => a + n(e.amount), 0)) + (listRb.length ? ' · ' + T.rbNo + ' ' + F(listRb.reduce((a, e) => a + n(e._rb), 0)) : '') : L('没有匹配','No match')) : '',
      srMonLabel:L('本月','This month'), srAllLabel:L('全部月份','All months'),
      srPh:L('搜索备注、分类、金额或日期','Search note, category, amount or date'),
      flowListStyle:S.flowView !== 'chart' ? 'background:var(--sel);color:var(--tx)' : 'color:var(--tx3)',
      flowChartStyle:S.flowView === 'chart' ? 'background:var(--sel);color:var(--tx)' : 'color:var(--tx3)',
      showFlowList:() => this.setState({ flowView:'list' }), showFlowChart:() => this.setState({ flowView:'chart' }),
      inViewEst:S.inView === 'est',
      inViewLabel:S.inView === 'est' ? L('测算','Estimate') : L('实收','Actual'),
      inViewHint:S.inView === 'est'
        ? L('当前显示测算到手。点一下切回本月实收。','Showing the estimated take-home. Click to switch back to actual pay.')
        : L('当前显示本月实收。点一下看测算到手作对比。','Showing actual pay this month. Click to compare with the estimate.'),
      toggleInView:() => this.setState(s => ({ inView:s.inView === 'est' ? 'act' : 'est' })),
      fMonthIn:F(incF),
      fMonthOut:F(outF), monthInNote:S.inView === 'est'
        ? L('按测算 · 本月实收 ','Estimate · actual ') + F(M.payM)
        : M.payM > 0 ? L('本月实收合计 · 测算 ','Actual pay · estimate ') + F(M.netCashM) : L('本月还没有实收 · 测算 ','No pay yet · estimate ') + F(M.netCashM),
      ...(() => { const inc = incF;
        const inv = monthEntries.filter(e => catById[e.env] === 'invest').reduce((a, e) => a + n(e.amount), 0);
        const ex = inc - (outMonth - inv), sp = S.statPop;
        const tg = k => () => { this.statPopWire(); this.setState(s => ({ statPop:s.statPop === k ? null : k })); };
        const sg = v => (v < 0 ? '−' : '+') + F(Math.abs(v)), col = v => 'color:' + (v < 0 ? 'var(--red)' : 'var(--green)');
        const tot = 'border-top:1px solid var(--line);margin-top:2px;padding-top:6px';
        const exO = { inv:0, fix:0, pj:0 };
        const exNm = { inv:L('投资','Investing'), fix:L('固定支出','Fixed costs'), pj:L('项目','Projects') };
        const outRows = outF !== outMonth ? [{ k:L('记账合计','All recorded'), v:F(outMonth) }].concat(Object.keys(exO).filter(k => exO[k] > 0).map(k => ({ k:'− ' + exNm[k], v:F(exO[k]) })),
            [{ k:L('计入','Counted'), v:F(outF), rowStyle:tot, vStyle:'color:var(--amber)' }])
          : [{ k:L('合计（含已记的固定支出）','Total (incl. logged fixed)'), v:F(outMonth) }];
        const exI = {};
        const tyNm = k => k === '_off' ? L('借款抵扣（本月）','Loan offsets (this month)') : k === '_pj' ? L('关联到已排除项目','Linked to excluded projects') : k === 'none' ? L('未分类','Untyped') : ((this.payTypeList().find(r => r[0] === k) || [0, k])[1]);
        const inRows = [{ k:L('本月实收合计','Actual pay recorded'), v:F(M.payM), vStyle:S.inView === 'est' || payF !== M.payM ? '' : 'color:var(--blue)' }]
          .concat(Object.keys(exI).map(k => ({ k:(exI[k] < 0 ? '+ ' : '− ') + tyNm(k), v:F(Math.abs(exI[k])) })),
            payF !== M.payM ? [{ k:L('计入','Counted'), v:F(payF), rowStyle:tot, vStyle:S.inView === 'est' ? '' : 'color:var(--blue)' }] : [],
            [{ k:L('测算','Estimate'), v:F(M.netCashM), vStyle:S.inView === 'est' ? 'color:var(--blue)' : '', rowStyle:tot },
             { k:L('点「实收 / 测算」切换大数字','Toggle the tag to switch'), v:'', rowStyle:'font-size:11px' }]);
        const netRows = [{ k:L('到手','Income'), v:F(inc) }, { k:L('− 实际支出','− Spending'), v:F(outF) }]
          .concat(cM ? [{ k:FO.pj === 'non' ? L('± 项目花费','± Project spend') : FO.pj === 'all' ? L('± 项目','± Projects') : L('± 项目差额','± Project net'), v:sg(cM), vStyle:col(cM) }] : [],
            [{ k:L('结余','Net'), v:sg(inc - outF + cM), vStyle:col(inc - outF + cM), rowStyle:tot }]);
        const mk = (k, rows) => ({ open:sp === k, toggle:tg(k), rows:rows.map(r => Object.assign({ rowStyle:'', vStyle:'' }, r)) });
        const pops = { popOut:mk('out', outRows), popIn:mk('in', inRows), popNet:mk('net', netRows) };
        return Object.assign(pops, { statOutNote:L('含已记的固定支出','incl. logged fixed costs'), statNetNote:L('到手 − 实际支出','income − spending'), netExInv:'', netExInvStyle:'' }); })(),
      fMonthNet:F(incF - outF + cM),
      monthNetStyle:'color:' + (incF - outF + cM < 0 ? 'var(--red)' : 'var(--green)'),
      ...(() => { const cnt = (FO.inv ? 1 : 0) + (FO.fix ? 1 : 0) + (FO.repay ? 1 : 0) + (FO.pj ? 1 : 0) + Object.keys(FI).filter(k => FI[k]).length, pos = S.fltPos || { left:0, top:0 };
        const setO = (k, v) => { const c = this.fltGet(); this.setState({ flt:{ out:Object.assign({}, c.out, { [k]:v }), inc:c.inc || {} } }); };
        const setI = (k, v) => { const c = this.fltGet(); this.setState({ flt:{ out:c.out || {}, inc:Object.assign({}, c.inc, { [k]:v }) } }); };
        const box = on => ({ mark:on ? '✓' : '', boxStyle:on ? 'background:var(--blue);color:var(--inset2);border:1px solid var(--blue)' : 'border:1px solid var(--line3)', rowStyle:on ? 'color:var(--tx)' : 'color:var(--tx2)' });
        return { fltBtnL:L('筛选','Filter') + (cnt ? ' · ' + cnt : ''),
          fltBtnStyle:cnt ? 'color:var(--blue);background:rgba(90,162,255,.12)' : 'color:var(--tx3)',
          openFlt:ev => { const b = ev.currentTarget.getBoundingClientRect(), up = window.innerHeight - b.bottom < 420 && b.top > window.innerHeight - b.bottom;
            this.setState({ fltOpen:true, fltPos:{ left:Math.round(b.right - 240), top:Math.round(up ? b.top - 4 : b.bottom + 4), up } }); },
          fltOpen:!!S.fltOpen, fltClose:() => this.setState({ fltOpen:false }),
          fltPosStyle:'left:' + Math.max(8, pos.left) + 'px;' + (pos.up ? 'bottom:' + Math.round(window.innerHeight - pos.top) + 'px;max-height:' + Math.max(160, Math.round(pos.top - 12)) + 'px' : 'top:' + pos.top + 'px;max-height:' + Math.max(160, Math.round(window.innerHeight - pos.top - 12)) + 'px') + ';overflow-y:auto',
          fltOutH:L('支出 · 不计入','Spending · exclude'), fltInH:L('到账 · 不计入','Income · exclude'),
          fltPjH:L('项目','Projects'),
          fltPjRow:[['pj', L('项目单列','Show projects separately')]].map(([k, lb]) => Object.assign({ label:lb,
            toggle:() => setO('pj', FO.pj ? '' : 'reimb') }, box(!!FO.pj))),
          fltOutOpts:[['inv', L('投资','Investing')], ['fix', L('固定支出','Fixed costs')], ['repay', L('还款','Repayments')]].map(([k, lb]) => Object.assign({ label:lb,
            toggle:() => setO(k, k === 'pj' ? (FO.pj ? '' : 'all') : !FO[k]) }, box(!!FO[k]))),
          fltPjOn:!!FO.pj,
          fltPendRow:FO.pj && FO.pj !== 'non' ? [Object.assign({ label:L('未报销的项目暂不计入结余','Skip not-yet-reimbursed projects'),
            toggle:() => setO('pjPend', !FO.pjPend) }, box(!!FO.pjPend))] : [],
          fltPjOpts:[['reimb', L('可报销','Reimbursable')], ['non', L('非报销','Non-reimb.')], ['all', L('全部','All')]].map(([k, lb]) => ({ label:lb, pick:() => setO('pj', k),
            style:FO.pj === k ? 'background:var(--blue);color:var(--inset2);font-weight:700' : 'border:1px solid var(--line);color:var(--tx2)' })),
          fltAll:(() => { const ik = this.payTypeList().filter(r => r[0] !== 'refund').map(r => r[0]).concat(['none']);
            const tot = 4 + ik.length, on = (FO.inv ? 1 : 0) + (FO.fix ? 1 : 0) + (FO.repay ? 1 : 0) + (FO.pj ? 1 : 0) + ik.filter(k => FI[k]).length, all = on === tot;
            const b = box(all); if (!on) b.boxStyle = 'border:1px solid color-mix(in oklab, var(--tx3), var(--tx) 20%)'; if (on && !all) { b.mark = '–'; b.boxStyle = 'border:1px solid var(--blue);color:var(--blue)'; }
            const sel = !on;
            return Object.assign(b, { label:sel ? L('全选','Select all') : L('全不选','Clear all'), rowStyle:'color:var(--tx2)',
              toggle:() => { const c = this.fltGet(), inc = {}; ik.forEach(k => { inc[k] = sel; });
                this.setState({ flt:{ out:Object.assign({}, c.out, { inv:sel, fix:sel, repay:sel, pj:sel ? (FO.pj || 'all') : '', pjPend:sel ? c.out.pjPend : false }), inc:Object.assign({}, c.inc, inc) } }); } }); })(),
          fltInOpts:this.payTypeList().filter(r => r[0] !== 'refund').sort((x, y) => (y[0] === 'loan') - (x[0] === 'loan')).concat([['none', L('未分类','Untyped')]]).map(([k, lb]) => Object.assign({ label:lb, toggle:() => setI(k, !FI[k]) }, box(!!FI[k]))) }; })(),

      actualRate:totalY > 0 ? rateNum.toFixed(1) + '%' : '—', rateStyle:'color:' + (rateNum >= goalRate ? 'var(--green)' : 'var(--amber)'),
      planRateL:L('规划储蓄投资率','Planned save + invest rate'),
      planRateV:totalS > 0 ? planRate.toFixed(1) + '%' : '—', planRateSt:'color:' + (planRate >= goalRate ? 'var(--green)' : 'var(--amber)'),
      planRateNote:L('储蓄投资 ','Saved + invested ') + F(planS) + L(' / 到手合计 ',' / total in ') + F(totalS)
        + L('（401(k)/HSA/雇主 match ' + F(taxAdv) + ' ＋ 储蓄投资信封 ' + F(sInvest + sSave) + '，不含未分配结余）',
            ' (401(k)/HSA/match ' + F(taxAdv) + ' + save/invest envelopes ' + F(sInvest + sSave) + ', excludes unallocated)'),
      rateNote:(savedY > 0
        ? (L('账户 ','Accounts ') + F(acctY) + (ySave + yInvest > 0 ? L(' ＋ 储蓄投资信封 ',' + save/invest envelopes ') + F(ySave + yInvest) : L('（无储蓄投资信封）',' (no save/invest envelopes)'))
           + ' = ' + F(savedY) + ' / ' + F(totalY))
        : L('还没有 401(k)/HSA 或储蓄投资信封','No 401(k)/HSA or save/invest envelopes yet'))
        + L(' · 目标 ',' · target ') + goalRate + '%',
      fLumpNet:F(lumpNetAll), fInvestM:F(investM), fInvestY:F(yInvest),
      colSpanL:L('区间合计 · ',"Window · ") + spanN + L(' 个月',' mo'),
      planSegsY:BLS.map(b => ({ style:'width:' + Math.max(0, b.y) / blsSum * 100 + '%;background:' + b.color })),
      planBlocks:BLS.map(b => ({ name:b.name, color:b.color, fM:b.m === null ? '—' : F(b.m), fY:F(b.y),
        pct:sReal ? (b.y / sBase * 100).toFixed(0) + '%' : '—',
        mStyle:(b.m !== null && b.m < 0) ? 'color:var(--red)' : '', yStyle:b.y < 0 ? 'color:var(--red)' : '',
        go:() => this.jumpTo(b.tgt) })),
      planNote:L('固定+消费合计 ','Fixed + spending ') + F(sFixed + sSpend) + (sReal ? L('（占到手 ',' (') + ((sFixed + sSpend) / sBase * 100).toFixed(0) + L('%）','% of net)') : '') + L(' · 生存线 ',' · floor ') + F(M.fixedM) + L('/月','/mo'),
      yrSecOpen:!(S.secClosed || {}).yr, toggleYrSec:() => this.toggleSec('yr'),
      yrNote:spanN + L(' 个月',' months'),
      spanNote:spanFrom.replace('-', '/') + ' – ' + spanTo.replace('-', '/') + ' · ' + spanN + L(' 个月 · ',' months · ') + yrInclStr,
      showWhere:yrViewCur === 'where', showWealth:yrViewCur === 'wealth',
      yrChartTitle:yrViewCur === 'where' ? T.yrWhere : T.yrWealth,
      yrChartSub:yrViewCur === 'where' ? T.yrWhereSub : T.yrWealthSub,
      yrViewOpts:[['where', T.yrWhere], ['wealth', T.yrWealth]].map(([k, lb]) => ({ label:lb,
        style:k === yrViewCur ? 'background:var(--blue);border:1px solid var(--blue);color:var(--inset2);font-weight:700'
          : 'border:1px solid var(--line);color:var(--tx2)',
        pick:() => this.setState({ yrView:k }) })),
      spanFrom, spanTo,
      onSpanFrom:e => { const v = e.target.value; if (v) this.setState(s => ({ spanFrom:v,
        spanTo:s.spanTo && this.monIdx(s.spanTo) >= this.monIdx(v) ? s.spanTo : this.addMon(v, 11) })); },
      onSpanTo:e => { const v = e.target.value; if (v) this.setState(s => ({ spanTo:v,
        spanFrom:this.monIdx(v) >= this.monIdx(s.spanFrom || s.month) ? (s.spanFrom || s.month) : v })); },
      spanOpts:[6, 12].map(k => ({ label:spanLbl(k), on:isPreset(k),
        style:isPreset(k) ? 'background:var(--blue);border:1px solid var(--blue);color:var(--inset2);font-weight:700'
          : 'background:transparent;border:1px solid var(--line);color:var(--tx2)',
        pick:setSpan(k) })),
      spanUnit:L('／','/ ') + spanLbl(spanN),
      yrIncl:yrInclStr,
      fYrTotal:F(totalS), fYrCash:F(sNetAll), fYrPretax:F(taxAdv),
      yrRate:totalS > 0 ? rateS.toFixed(1) + '%' : '—', yrRateStyle:'color:' + (rateS >= goalRate ? 'var(--green)' : 'var(--amber)'),
      yrRateFill:'height:100%;width:' + Math.min(100, Math.max(0, rateS)) + '%;background:' + (rateS >= goalRate ? 'var(--green)' : 'var(--amber)'),
      yrRateMark:'position:absolute;top:-3px;bottom:-3px;left:' + Math.min(100, goalRate) + '%;width:2px;background:var(--tx2)',
      yrRateNote:L('净增财富 ÷ 到手合计 · 目标 ','Wealth added ÷ total in · target ') + goalRate + '%' + (sFlex < -0.5
        ? L(' · 已扣除超支缺口',' · shortfall deducted')
        : L(' · 其中纯投资 ',' · investing alone ') + investRate.toFixed(1) + '%'),
      fYrSaved:(savedS < 0 ? '−' : '') + F(Math.abs(savedS)),
      yrSavedStyle:'color:' + (savedS < 0 ? 'var(--red)' : 'var(--green)'),
      fYrOut:F(sOut),
      yrOutPct:sReal ? (sOut / sBase * 100).toFixed(0) + L('% 的到手现金','% of net cash') : '—',
      yrItems:yrItems.map(i => ({ name:i.name, cat:i.cat, note:i.note, color:i.color, fY:F(i.y),
        fM:F(i.y / spanN) + L('/月','/mo'),
        pct:sReal ? (i.y / sBase * 100).toFixed(1) + '%' : '—',
        bar:'height:100%;width:' + Math.min(100, i.y / yrMax * 100) + '%;background:' + i.color + ';opacity:.75',
        go:() => this.jumpTo(i.tgt, i.rid) })),
      yrNoItems:yrItems.length === 0,
      hasGap:sFlex < -0.5,
      fGap:'−' + F(Math.abs(sFlex)),
      gapNote:L('缺口：这段时间的规划支出超过预计到手，已从净增财富中扣除','Shortfall: planned spending exceeds expected net cash in this window — already deducted from wealth added'),
      wealthRows:WL.map(w => ({ name:w.name, color:w.color, fY:F(w.v), pct:(w.v / wlSum * 100).toFixed(0) + '%',
        bar:'height:100%;width:' + (w.v / wlSum * 100) + '%;background:' + w.color + ';opacity:.75' })),
      wealthSegs:WL.map(w => ({ style:'width:' + (w.v / wlSum * 100) + '%;background:' + w.color })),
      wealthNote:L('税优账户 ','Tax-advantaged ') + F(taxAdv) + (totalS > 0 ? L('（占到手合计 ',' (') + taxAdvPct.toFixed(0) + L('%）','% of total in)') : ''),
      usePct:usePctNum.toFixed(0) + '%', useStyle:'color:' + useCol,
      useDetail:L('已用 ','Used ') + F(actual) + L(' / 规划 ',' / planned ') + F(planTotal),
      useFill:'height:100%;width:' + Math.min(100, usePctNum) + '%;background:' + useCol, useHold:this.holdAt(actual, holdM, planTotal), useHoldV:holdM > .005 ? F(holdM) : '',
      usePaceMark:'position:absolute;top:0;bottom:0;left:' + (pacePct * 100).toFixed(1) + '%;width:2px;background:var(--tx2)',
      fPaceTarget:F(planTotal * pacePct), trend, cum, pace, taxBar, taxRows,
      chartToggles, chartCountNote, toggleAllCharts,
      allChartsLabel:allOn ? L('全不选','Clear all') : L('全选','Select all'),
      allChartsMark:allOn ? '✓' : '',
      allChartsBoxStyle:allOn ? 'background:var(--blue);border:1px solid var(--blue);color:var(--inset2)'
        : 'background:transparent;border:1px solid var(--line);color:transparent',
      showSk:isOn('sk'), sk:skV, skEmpty:skV.empty, showWf:isOn('wf'), wf:wfV, tmCards,
      showTrend:isOn('trend'), showCum:isOn('cum'), showPb:isOn('pb'), showPace:isOn('pace'), showTax:isOn('tax'),
      showStack:isOn('stack'), showVs:isOn('vs'), showSr:isOn('sr'), showDow:isOn('dow'),
      showHeat:isOn('heat'), showWi:isOn('wi'), showK:isOn('k401'), showBr:isOn('br'), showSpan:isOn('span'),
      spanCols, spanNoData:spanCols.length === 0,
      spanLegend:spanLegend.map(l => ({ name:l.name, color:l.color,
        fAmt:(l.neg ? '−' : '') + F(l.v), pct:(l.v / Math.max(1, sBase) * 100).toFixed(0) + '%' })),
      spanChartNote:spanFrom.replace('-', '/') + ' – ' + spanTo.replace('-', '/') + ' · ' + spanN + L(' 个月 · 到手合计 ',' months · total in ') + F(totalS)
        + L(' · 储蓄投资率 ',' · save + invest ') + (totalS > 0 ? rateS.toFixed(1) + '%' : '—')
        + L(' · 净增财富 ',' · wealth added ') + (savedS < 0 ? '−' : '') + F(Math.abs(savedS)),
      wi, wiRows, wiNote, wiOn, wiVal:String(wiIdx), wiMax:String(wiSteps.length - 1),
      kCols, kRows, kNote, kLegend, brRows, brNote, brDetail,
      heatRows, heatLabels, heatNote, heatDetail,
      stackCols, stackLegend, stackNote, vsRows, vsNote, sr, dowRows, dowNote,
      noVsRows:vsRows.length === 0, vsHold:vsRows.some(r => r.holdStyle),

      ioOpen:!!S.io, ioImport:S.io === 'import', ioExport:!!S.io && S.io !== 'import',
      ioCanDl:!!S.io && S.io !== 'import' && (!!S.canDl || window.self === window.top), ioSave:() => this.ioSave(),
      ioCopyL:S.ioOk ? T.ioCopied : T.ioCopy,
      ioCopy:() => { const ok = () => { this.setState({ ioOk:T.ioCopied }); setTimeout(() => this.setState({ ioOk:'' }), 2500); };
        const old = () => { const el = document.getElementById('tn-io'); if (!el) return; el.focus(); el.select(); try { if (document.execCommand('copy')) ok(); } catch (err) {} };
        try { navigator.clipboard.writeText(S.ioText || '').then(ok, old); } catch (err) { old(); } },
      onIoFile:e => { const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return; const r = new FileReader();
        r.onload = () => this.setState({ ioText:String(r.result || ''), ioErr:'' }); r.readAsText(f); },
      ioTitle:S.io === 'import' ? L('导入配置','Import config') : L('导出配置','Export config'),
      ioDesc:S.io === 'import' ? L('选择之前导出的 JSON 文件，或把内容粘贴到下面，再点「应用导入」。','Pick a previously exported JSON file or paste it below, then Apply import.') : window.__tnWeb ? L('这是当前全部数据的 JSON 备份。','A JSON backup of all current data.') : L('复制下面的 JSON 备份；数据同时已自动存在本浏览器。','Copy the JSON below as a backup. Your data is also saved in this browser automatically.'),
      ioText:S.ioText || '',
      onIoText:e => this.setState({ ioText:e.target.value, ioErr:'' }),
      ioErr:S.ioErr || '', hasIoErr:!!S.ioErr, ioOk:S.ioOk || '', hasIoOk:!!S.ioOk,
      doExport:() => this.setState({ io:'export', ioText:JSON.stringify(this.snapshot(), null, 2) }),
      doImport:() => this.setState({ io:'import', ioText:'', ioErr:'', ioOk:'' }),
      applyImport:() => this.applyImport(),
      closeIo:() => this.setState({ io:null, ioErr:'' }),
      ...this.calcVals(S, M, F, L, E, T),
    };
  }
  applyImport(){
    const E = this.state.lang === 'en';
    let r;
    try { r = JSON.parse(this.state.ioText); }
    catch (err) { this.setState({ ioErr:E ? 'Could not parse that as JSON — check for a missing bracket or comma.' : 'JSON 解析失败——检查是不是少了括号或逗号。' }); return; }
    if (!r || typeof r !== 'object' || Array.isArray(r)){ this.setState({ ioErr:E ? 'That is valid JSON but not a config object.' : '是合法 JSON，但不是配置对象。' }); return; }
    if (r.v !== 2){ this.setState({ ioErr:E ? 'Missing "v": 2 at the top level — this is not a Truenet export.' : '顶层缺少 "v": 2，这不是 Truenet 导出的配置。' }); return; }
    const keys = Object.keys(r).filter(k => k !== 'v').length;
    this.UIK.concat(['savedAt','syncAt','syncName','syncNeedsGrant','syncGone','syncFail','syncFlash','everSynced','locateHide']).forEach(k => delete r[k]);
    /* 网页版：上次导入之后在网页版里新记、新加的，文件里没有也留着 */
    if (this._cm) { this.bakAdd('import'); this.cStamp(); const M = this._cm, lim = M.imp || 2;
      for (const k in this.CL) { if (!Array.isArray(r[k])) continue; const has = {}; r[k].forEach(x => { if (x && x.id) has[x.id] = 1; });
        r[k] = r[k].concat(this.cRows(this.state, k).filter(([p, x]) => (M.u[p] || 0) > lim && x.id && !has[x.id]).map(q => q[1])); } }
    r.io = null; r.ioText = ''; r.ioErr = '';
    r.ioOk = E ? ('Imported · ' + keys + ' sections replaced') : ('已导入 · 覆盖 ' + keys + ' 个字段');
    this.setState(r, () => { if (!this._cm) return; this.saveNow(); this._cm.imp = this._cm.t; this.cMetaSave(); });
    setTimeout(() => this.setState({ ioOk:'' }), 4000);
  }
  /* 导出成文件：手机走系统的分享面板（存到「文件」或发出去），电脑直接下载 */
  async ioSave(){
    const filename = 'truenet-data.json', data = this.state.ioText || '';
    if (this._dl) { try { await this._dl.save({ filename, data }); } catch (e) { if ((e || {}).code !== 'declined') this.setState({ ioErr:this.makeT(this.state.lang === 'en').ioDlErr }); } return; }
    if (this.state.mob && navigator.canShare) { try { const f = new File([data], filename, { type:'application/json' }); if (navigator.canShare({ files:[f] })) { await navigator.share({ files:[f] }); return; } } catch (e) { if ((e || {}).name === 'AbortError') return; } }
    const a = document.createElement('a'), u = URL.createObjectURL(new Blob([data], { type:'application/json' })); a.href = u; a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
  }
  addMv(){
    const d = this.state.mvDraft || {};
    const v = this.n(d.value), date = d.date || this.isoLocal(new Date());
    if (!(v > 0)) return;
    const c = this.cvPX(this.state, this.cvGet(this.state), 'inv');
    this.setState(s => ({ mv:(s.mv || []).filter(x => x.date !== date || this.curOf(x) !== c).concat(this.withCur({ id:this.uid(), date, value:v }, c)),
      mvDraft:{ date:this.isoLocal(new Date()), value:'' }, invForm:null }));
  }
  addWd(){
    const d = this.state.wdDraft || {}, v = this.n(d.value), date = d.date || this.isoLocal(new Date());
    if (!(v > 0)) return;
    const c = this.cvPX(this.state, this.cvGet(this.state), 'inv');
    this.setState(s => ({ invWd:(Array.isArray(s.invWd) ? s.invWd : []).concat(this.withCur({ id:this.uid(), date, amount:v }, c)), wdDraft:null, invForm:null, invTab:'flow' }));
  }
  /* 起始余额：人民币那三个数放在 openBal.cny 里，起算日期共用 */
  setOB(k, v, c){ this.setState(s => { const o = s.openBal || {}; return { openBal:c === 'CNY' && k !== 'asOf' ? Object.assign({}, o, { cny:Object.assign({}, o.cny, { [k]:this.n(v) }) }) : Object.assign({}, o, { [k]:k === 'asOf' ? v : this.n(v) }) }; }); }
  parseCsv(){
    const E = this.state.lang === 'en';
    const raw = ((this.state.csv || {}).text || '').trim();
    if (!raw){ this.setState(s => ({ csv:Object.assign({}, s.csv, { err:E ? 'Paste some CSV first.' : '先粘贴 CSV 内容。' }) })); return; }
    const flip = !!(this.state.csv || {}).flip;
    const split = line => { const out = []; let cur = '', q = false;
      for (let i = 0; i < line.length; i++){ const c = line[i];
        if (c === '"'){ if (q && line[i + 1] === '"'){ cur += '"'; i++; } else q = !q; }
        else if (c === ',' && !q){ out.push(cur); cur = ''; } else cur += c; }
      out.push(cur); return out.map(x => x.trim()); };
    const lines = raw.split(/\r?\n/).filter(l => l.trim());
    const cells = lines.map(split);
    const isNum = x => x !== '' && isFinite(parseFloat(String(x).replace(/[$,\s]/g, '')));
    const toNum = x => parseFloat(String(x).replace(/[$,\s]/g, '')) || 0;
    const toDate = x => { const s2 = String(x).trim();
      let m2 = s2.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);
      if (m2) return m2[1] + '-' + m2[2].padStart(2, '0') + '-' + m2[3].padStart(2, '0');
      m2 = s2.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{2,4})/);
      if (m2){ const y = m2[3].length === 2 ? '20' + m2[3] : m2[3];
        return y + '-' + m2[1].padStart(2, '0') + '-' + m2[2].padStart(2, '0'); }
      return null; };
    const body = cells.filter(r => r.some(c => toDate(c)));
    if (!body.length){ this.setState(s => ({ csv:Object.assign({}, s.csv, { err:E ? 'No date column found. Rows need a date like 2026-09-01 or 09/01/2026.' : '没找到日期列。每行需要像 2026-09-01 或 09/01/2026 这样的日期。' }) })); return; }
    const rows = [];
    body.forEach(r => {
      let date = null, amount = 0, note = '';
      const texts = [];
      let best = null;
      r.forEach(c => {
        const d = toDate(c);
        if (d && !date){ date = d; return; }
        if (isNum(c)){ const v = toNum(c); if (best === null || Math.abs(v) > Math.abs(best)) best = v; return; }
        if (c) texts.push(c);
      });
      if (!date || best === null) return;
      amount = flip ? -best : best;
      if (amount <= 0) return;
      note = texts.sort((a, b) => b.length - a.length)[0] || '';
      rows.push({ date, amount:Math.round(amount * 100) / 100, note:note.slice(0, 60) });
    });
    if (!rows.length){ this.setState(s => ({ csv:Object.assign({}, s.csv, { err:E ? 'Found dates but no positive amounts. Try toggling "Expenses are negative".' : '找到了日期但没有正金额。试试切换「支出为负数」。' }) })); return; }
    rows.sort((a, b) => a.date < b.date ? -1 : 1);
    this.setState(s => ({ csv:Object.assign({}, s.csv, { rows, err:'' }) }));
  }
  commitCsv(){
    const rows = (this.state.csv || {}).rows || [];
    if (!rows.length) return;
    const S0 = this.state;
    const env = S0.csvEnv || this.firstEnv(S0);
    const add = rows.map(r => ({ id:this.uid(), date:r.date, amount:r.amount, env, note:r.note }));
    this.setState(s => ({ entries:s.entries.concat(add), csv:null }));
    const d = this.monIdx(add[add.length - 1].date) - this.monIdx(S0.month); if (d) this.goMonth(d);
  }
  hide(k, v){ this.setIn(s => ({ hid:Object.assign({}, s.hid, { [k]:v !== false }) })); }
  setWipe(k, v){ this.setState(s => ({ wipe:Object.assign({}, s.wipe, { [k]:v }, k === 'scope' || k === 'text' ? { arm:false } : {}) })); }
  doWipe(){
    this.bakAdd('wipe');
    const scope = (this.state.wipe || {}).scope || 'entries';
    if (scope === 'entries'){
      this.setState({ entries:[], pays:[], wipe:null, selDay:null, selCat:null, qAmt:'', qNote:'' });
      return;
    }
    const d = this.defaults();
    this.setState(Object.assign({}, d, { incomes:[], fixed:[], plans:[], lumps:[], projects:[], entries:[], pays:[],
      hist:{}, carryFrom:null, hid:{}, pjOpen:{}, selDay:null, selCat:null,
      qAmt:'', qNote:'', qEnv:null, qDate:null, tab:'dash', io:null, ioText:'', pjModal:null, help:false, wipe:null,
      goals:[], openBal:{}, csv:null, mv:[], invWd:[], recons:[], swaps:[], mvOpen:false, mvDraft:null }, this.state.fileAs === undefined ? {} : { fileAs:'single', spInc:'' }, this.state.scens === undefined ? {} : { scens:[] }, this.state.rough === undefined ? {} : { rough:{} }, this.state.scCur === undefined ? {} : { scCur:'' }, this.state.cn === undefined ? {} : { cn:this.cnDef() }, this.state.raise === undefined ? {} : { raise:'' }, this.state.subscr === undefined ? {} : { subscr:[] }, { scView:null }));
  }
  setGm(k, v){ this.setState(s => ({ glModal:Object.assign({}, s.glModal, { [k]:v }) })); }
  createGoal(){
    const f = this.state.glModal || {};
    const nm = (f.name || '').trim() || (this.state.lang === 'en' ? 'New goal' : '新目标');
    this.setState(s => ({
      goals:(Array.isArray(s.goals) ? s.goals : []).concat({ id:this.uid(), name:nm, target:f.target || '', due:f.due || '', saved:'' }),
      glModal:null, secClosed:Object.assign({}, s.secClosed, { goals:false }) }));
  }
  toggleSec(k){ this.setState(s => ({ secClosed:Object.assign({}, s.secClosed, { [k]:!((s.secClosed || {})[k]) }) })); }
  jumpTo(tgt, rid){
    if (!tgt) return;
    const sec = tgt === 'lump' ? 'lump' : 'mon';
    this.setState(s => ({ secClosed:Object.assign({}, s.secClosed, { [sec]:false }) }));
    const run = () => {
      const sect = document.getElementById('anchor-' + tgt);
      let row = null;
      if (rid){ try { row = document.querySelector('[data-row="' + rid + '"]'); } catch (err) {} }
      const el = row || sect;
      if (!el) return;
      let sc = el.parentElement, box = null;
      while (sc) {
        const ov = getComputedStyle(sc).overflowY;
        if ((ov === 'auto' || ov === 'scroll') && sc.scrollHeight > sc.clientHeight + 4) { box = sc; break; }
        sc = sc.parentElement;
      }
      if (box) {
        const r = el.getBoundingClientRect(), br = box.getBoundingClientRect();
        box.scrollTop = box.scrollTop + (r.top - br.top) - (this.state.mob ? 76 : 24);
      }
      const page = (row && sect) ? sect : (box ? null : el);
      if (page){
        const pr = page.getBoundingClientRect();
        const sy = window.scrollY || document.documentElement.scrollTop || 0;
        window.scrollTo(0, Math.max(0, sy + pr.top - 90));
      }
      clearTimeout(this._flashT);
      if (this._flashEl && this._flashEl !== el) this._flashEl.style.boxShadow = 'none';
      this._flashEl = el;
      el.style.boxShadow = '0 0 0 2px var(--focus)' + (row ? ', 0 0 0 6px rgba(90,162,255,.14)' : '');
      this._flashT = setTimeout(() => { el.style.boxShadow = 'none'; this._flashEl = null; }, row ? 2000 : 1100);
    };
    setTimeout(run, 60);
  }
  setLm(k, v){ this.setState(s => ({ lmModal:Object.assign({}, s.lmModal, { [k]:v }) })); }
  lmReady(){
    const f = this.state.lmModal || {};
    if (f.mode === 'calc') return !!f.incId || this.n(f.amount) > 0;
    return !!f.payId;
  }
  createLump(){
    const f = this.state.lmModal || {};
    if (!this.lmReady()) return;
    const en = this.state.lang === 'en';
    const after = id => {
      this.setState(s => ({ lmModal:null, tab:'plan', mTab:'plan', mPl:'pj',
        secClosed:Object.assign({}, s.secClosed, { lump:false }) }));
      setTimeout(() => this.jumpTo('lump'), 80);
      return id;
    };
    if (f.mode === 'calc'){
      if (f.incId) return after(f.incId);
      const id = this.uid();
      this.setState(s => ({ incomes:s.incomes.concat({ id, name:(f.name || '').trim() || (en ? 'One-off' : '单笔收入'),
        amount:f.amount || '', payout:'lump' }) }));
      return after(id);
    }
    const q = (this.state.pays || []).find(p => p.id === f.payId);
    if (!q) return;
    const id = this.uid();
    this.setState(s => ({ incomes:s.incomes.concat({ id, name:(q.name || '').trim() || (en ? 'One-off' : '单笔入账'),
      amount:q.amount || '', payout:'lump', basis:'net', payRef:q.id }) }));
    return after(id);
  }
  setPm(k, v){ this.setState(s => ({ pjModal:Object.assign({}, s.pjModal, { [k]:v }) })); }
  createProject(){
    const f = this.state.pjModal || {};
    this.setState(s => ({ projects:(s.projects || []).concat({ id:this.uid(), name:f.name || (this.state.lang === 'en' ? 'New project' : '新项目'), desc:f.desc || '',
      start:f.start || '', end:f.end || '', budget:f.budget || '', auto:false, subs:[] }), pjModal:null, tab:'plan', mTab:'plan', mPl:'pj',
      secClosed:Object.assign({}, s.secClosed, { pj:false }) }));
  }
  delProject(pid){
    this.setState(s => ({ projects:(s.projects || []).filter(p => p.id !== pid),
      entries:s.entries.map(e => { const q = this.pjParse(e.env); return q && q.pid === pid ? Object.assign({}, e, { env:'other' }) : e; }) }));
  }
  updSub(pid, sid, k, v){
    this.setState(s => ({ projects:(s.projects || []).map(p => p.id !== pid ? p
      : Object.assign({}, p, { subs:(p.subs || []).map(x => x.id === sid ? Object.assign({}, x, { [k]:v }) : x) })) }));
  }
  addSub(pid){
    this.setState(s => ({ projects:(s.projects || []).map(p => p.id !== pid ? p
      : Object.assign({}, p, { subs:(p.subs || []).concat({ id:this.uid(), name:'', amount:'' }) })) }));
  }
  delSub(pid, sid){
    this.setState(s => ({ projects:(s.projects || []).map(p => p.id !== pid ? p
      : Object.assign({}, p, { subs:(p.subs || []).filter(x => x.id !== sid) })),
      entries:s.entries.map(e => e.env === this.pjKey(pid, sid) ? Object.assign({}, e, { env:this.pjKey(pid) }) : e) }));
  }
  inProj(p, d){ return !!d && (!p.start || d >= p.start) && (!p.end || d <= p.end); }
  grabRange(pid){
    this.setState(s => { const p = (s.projects || []).find(x => x.id === pid); if (!p) return {};
      return { entries:s.entries.map(e => (this.inProj(p, e.date) && !this.pjParse(e.env) && this.rpTo(e) == null)
        ? Object.assign({}, e, { env:this.pjKey(pid) }) : e) }; });
  }
  releaseProject(pid){
    this.setState(s => ({ entries:s.entries.map(e => { const q = this.pjParse(e.env);
      return q && q.pid === pid ? Object.assign({}, e, { env:'other' }) : e; }) }));
  }
  autoProj(date){
    return (this.state.projects || []).find(p => p.auto && !p.closed && this.inProj(p, date)) || null;
  }
  calcEval(x){
    const s = String(x || '').replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/\s+/g, '');
    if (!s || !/^[0-9.+\-*/()]+$/.test(s)) return null;
    let i = 0;
    const atom = () => { if (s[i] === '-' || s[i] === '+') { const g = s[i++] === '-' ? -1 : 1; return g * atom(); }
      if (s[i] === '(') { i++; const v = sum(); if (s[i++] !== ')') throw 0; return v; }
      const m = /^(\d+\.?\d*|\.\d+)/.exec(s.slice(i)); if (!m) throw 0; i += m[0].length; return parseFloat(m[0]); };
    const mul = () => { let v = atom(); while (s[i] === '*' || s[i] === '/') { const o = s[i++], w = atom(); v = o === '*' ? v * w : v / w; } return v; };
    const sum = () => { let v = mul(); while (s[i] === '+' || s[i] === '-') { const o = s[i++], w = mul(); v = o === '+' ? v + w : v - w; } return v; };
    try { const v = sum(); return i === s.length && isFinite(v) ? Math.round(v * 100) / 100 : null; } catch (e) { return null; }
  }
  calcCommit(){
    const v = this.calcEval(this.state.calcExpr);
    if (v == null) return;
    this.setState({ qAmt:String(v), calcOpen:false, calcExpr:'' });
  }
  addEntry(){
    const S = this.state, amt = this.n(S.qAmt);
    if (!amt) return;
    const today = new Date();
    const date = S.qDate || (this.ym(today) === S.month ? this.isoLocal(today) : S.month + '-01');
    const ap = this.autoProj(date);
    const env = this.rpKey(S.qEnv) || (ap ? this.pjKey(ap.id) : this.qEnvDef(S, date));
    const c = S.qCur || this.curNew(S, 'entries'), en = this.withBm(this.withCur({ id:this.uid(), date, amount:amt, env:this.optId(env, this.qBmOf(date)), note:S.qNote || '' }, c), this.qBmOf(date));
    this.fxCheckSpend(en);
    this.setState(s => Object.assign({ entries:s.entries.concat(en),
      qAmt:'', qNote:'', qBm:null, rbF:null }, this.rpTo(en) == null ? {} : { qEnv:null }, this.cvSee(s, c)));
    this.goEntry(en);
  }
  FX_FULL = { inc3:1, inc2:1, big:1, balNeg:1, envOver:1, invest:1 };
  FX_TH = {
    inc3:{ c:'#ffd76a', sh:'#b81c31', pill:'#c41e35', glow:'rgba(255,200,80,.55)', bg:'rgba(70,8,14,.6)', kinds:['env','coin','coin'], fx:'fall', n:48, vis:['ingot','wallet',null] },
    inc2:{ c:'#8ff0b2', sh:'#1d6b3d', pill:'#23824a', glow:'rgba(110,230,160,.4)', bg:'rgba(6,40,24,.52)', kinds:['bill','coin'], fx:'burst', n:36, shake:1, vis:['wallet','piggy',null] },
    inc1:{ c:'#ffe2a8', sh:'#9a4f22', pill:'#a85a2a', glow:'rgba(255,200,140,.35)', bg:'rgba(40,20,8,.48)', kinds:['rice'], fx:'radial', n:16, vis:['bowl','bowl','piggy'] },
    invest:{ c:'#7ef0c8', sh:'#0e5a44', pill:'#13805f', glow:'rgba(90,230,180,.4)', bg:'rgba(4,38,30,.55)', kinds:['coin'], fx:'up', n:26, vis:['chart','piggy'] },
    spend:{ c:'#cdbbff', sh:'#43297f', pill:'#5b3fa6', glow:'rgba(170,140,255,.35)', bg:'rgba(22,12,48,.52)', kinds:['coin', 'bill'], fx:'fly', n:14, vis:['card','receipt',null] },
    imp:{ c:'#ffa3d6', sh:'#7a1650', pill:'#a3236d', glow:'rgba(255,120,200,.35)', bg:'rgba(50,8,36,.55)', kinds:['bill','coin'], fx:'radial', n:18, vis:['stamp','stamp','card'] },
    envOver:{ c:'#ff9a9a', sh:'#7d0f1c', pill:'#b3202f', glow:'rgba(255,90,90,.35)', bg:'rgba(60,6,12,.62)', kinds:['coin','bill'], fx:'drop', n:22, vis:['env','env','receipt'], shake:1 },
    pace:{ c:'#ffb27a', sh:'#7a3a0c', pill:'#b0561a', glow:'rgba(255,150,80,.3)', bg:'rgba(52,22,4,.55)', kinds:['coin'], fx:'drop', n:8, vis:['pace','hourglass'] },
    big:{ c:'#a8d0ff', sh:'#173d73', pill:'#2457a3', glow:'rgba(120,170,255,.35)', bg:'rgba(8,22,50,.58)', kinds:['bill'], fx:'fly', n:22, vis:['card','receipt'] },
    balNeg:{ c:'#ff7a7a', sh:'#3a0b0b', pill:'#8a1d1d', glow:'rgba(255,80,80,.25)', bg:'rgba(14,14,18,.72)', kinds:['coinG'], fx:'fall', n:26, shake:1, vis:['battery','battery',null] },
    zero:{ c:'#9ff4ff', sh:'#0b5563', pill:'#11798c', glow:'rgba(120,230,255,.4)', bg:'rgba(4,36,44,.55)', kinds:['spark'], fx:'radial', n:22, vis:['zero','zero','piggy'] }
  };
  fxF(v, c){ return this.SY[c || 'USD'] + Math.round(Math.abs(v)).toLocaleString('en-US'); }
  fxLine(key, tone, data){
    const E = this.state.lang === 'en', C = (window.TN_FX_COPY || {})[E ? 'en' : 'zh'] || {};
    /* 每笔消费借用大额支出的部分文案：阴阳、捧杀全借；温柔、冷酷只借与金额无关的那句 */
    const BORROW = { mean:null, hype:null, gentle:[3], cold:[4] };
    const bigL = key === 'spend' ? ((C.big || {})[tone] || []) : [];
    const borrowed = BORROW[tone] ? BORROW[tone].map(i => bigL[i]).filter(Boolean) : bigL;
    const itL = data.it ? (this.state.fxCustom || []).filter(c => c.ev === 'it_' + data.it && (c.tone === 'all' || c.tone === tone)).map(c => c.text) : [];
    if (itL.length) key = 'it_' + data.it;
    const list = itL.length ? itL : ((C[key] || {})[tone] || []).concat(borrowed,(this.state.fxCustom || []).filter(c => c.ev === key && (c.tone === 'all' || c.tone === tone)).map(c => c.text));
    const fb = E ? { inc3:'Fortune is here!', inc2:'Money is spilling out!', inc1:'Dinner is covered!' } : { inc3:'恭喜发财！', inc2:'钱要扑出来了！', inc1:'有饭吃了！' };
    if (!list.length) return fb[key] || '';
    this._fxLast = this._fxLast || {};
    let i = Math.floor(Math.random() * list.length);
    if (list.length > 1 && i === this._fxLast[key + tone]) i = (i + 1) % list.length;
    this._fxLast[key + tone] = i;
    return list[i].replace(/\{(\w+)\}/g, (m, k) => data[k] != null ? data[k] : '');
  }
  fxFire(key, data, force){
    const S = this.state, T = this.FX_TH[key]; data = data || {};
    if ((!force && S.fx === false) || !T) return;
    const TONES = ['mean', 'gentle', 'hype', 'cold'];
    const tSel = S.fxTone === 'rand' ? TONES : String(S.fxTone || 'mean').split(',').filter(x => TONES.includes(x)), tPool = tSel.length ? tSel : ['mean'];
    const tone = tPool[Math.floor(Math.random() * tPool.length)];
    const md = S.fxMode || 'full', full = md === 'full' || (md === 'tier' && !!this.FX_FULL[key]);
    const R = (a, b) => a + Math.random() * (b - a), parts = [];
    if (full) for (let i = 0; i < T.n; i++) {
      const k = T.kinds[i % T.kinds.length], s = R(.75, 1.2), r = R(-480, 480);
      if (T.fx === 'fall') parts.push({ k, s, r, x:R(0, 100), dx:R(-14, 14) + 'vw', d:key === 'balNeg' ? R(3, 4.4) : R(2, 3.3), dl:R(0, 1.5) });
      else if (T.fx === 'burst') parts.push({ k, s, r, dx:R(-46, 46) + 'vw', dy:R(-64, -32) + 'vh', d:R(1.6, 2.4), dl:R(.15, .7) });
      else if (T.fx === 'radial') parts.push({ k, s:R(.8, 1.3), r, dx:R(-160, 160) + 'px', dy:R(-170, -60) + 'px', d:R(1, 1.5), dl:R(.35, .8) });
      else if (T.fx === 'up') parts.push({ k, s, r, x:R(0, 100), dx:R(-8, 8) + 'vw', d:R(2.2, 3.4), dl:R(0, 1.6) });
      else if (T.fx === 'drop') parts.push({ k, s, r, dx:R(-140, 140) + 'px', d:R(1.2, 1.9), dl:R(.5, 1.6) });
      else parts.push({ k, s, r, dx:R(-48, 48) + 'vw', d:R(1.6, 2.6), dl:R(.2, 1.1) });
    }
    clearTimeout(this._fxT); clearTimeout(this._fxT2);
    const line = data.raw ? data.raw.replace(/\{(\w+)\}/g, (m, k) => data[k] != null ? data[k] : '') : this.fxLine(key, tone, data);
    const vl = data.vis !== undefined ? [data.vis] : [].concat(T.vis === undefined ? null : T.vis), vis = vl[Math.floor(Math.random() * vl.length)];
    this.setState({ fxBurst:{ id:this.uid(), key, full, line, vis, chip:data.chip || '', p:data.p, p2:data.p2, parts, extra:[] } });
    this._fxT = setTimeout(() => this.fxClose(), 6000);
  }
  IT_RX = { sal:/工资|薪|salary|pay ?check|payroll|wage/i, bonus:/奖金|年终|绩效|bonus/i, side:/副业|兼职|外快|稿费|接单|freelance|side|gig/i,
    refund:/退款|退税|报销|返现|refund|reimburs|rebate|cash ?back|tax return/i, gift:/红包|礼金|压岁|gift|red packet/i, yield:/利息|分红|股息|收益|interest|dividend/i };
  IT_VIS = { loan:'receipt', sal:'wallet', bonus:'ingot', side:'piggy', refund:'receipt', gift:'ingot', yield:'chart' };
  payTypeList(){ const E = this.state.lang === 'en';
    return [['sal', E ? 'Salary' : '工资'], ['bonus', E ? 'Bonus' : '奖金'], ['refund', E ? 'Reimburse' : '报销'], ['loan', E ? 'Loan' : '借款'], ['side', E ? 'Side gig' : '副业']]
      .concat((this.state.payTypes || []).map(nm => ['c:' + nm, nm])); }
  offRecs(qid){ const r = []; (this.state.projects || []).forEach(p => (p.offs || []).forEach(o => { if (o.loanId === qid && this.n(o.amt) > 0) r.push({ pid:p.id, name:p.name, amt:this.n(o.amt) }); })); return r; }
  reimRecs(qid){ const r = []; (this.state.projects || []).forEach(p => (p.reims || []).forEach(o => { if (o.payId === qid && this.n(o.amt) > 0) r.push({ pid:p.id, name:p.name, amt:this.n(o.amt) }); })); return r; }
  reimLeft(q){ return Math.max(0, this.n(q.amount) - this.reimRecs(q.id).reduce((a, r) => a + r.amt, 0)); }
  pyHit(lb, q){
    const s = (lb || '').toLowerCase().replace(/\s+/g, '');
    if (!q || s.includes(q)) return true;
    const P = window.pinyinPro; if (!P || !/[\u4e00-\u9fff]/.test(s)) return false;
    this._py = this._py || {};
    let e = this._py[s];
    if (!e) { const full = P.pinyin(s, { toneType:'none', type:'array' }).map(x => x.toLowerCase());
      e = this._py[s] = { full:full.join(''), ini:full.map(x => x[0] || '').join('') }; }
    return e.full.includes(q) || e.ini.includes(q);
  }
  /* 搜种类：和还款有关的，用「借款」「还款」都能找到 */
  optHit(o, q){ return this.pyHit(o.label, q) || ((o.rp || this.rpId(o.id) != null) && (this.state.lang === 'en' ? ['Loans', 'Repayment'] : ['借款', '还款']).some(x => this.pyHit(x, q))); }
  dueO(q){ const o = this.og(q); return this.onReal(() => o.type === 'loan' ? this.loanOut(o) : o.type === 'refund' ? this.reimLeft(o) : 0); }
  recsO(q){ const o = this.og(q), y = this.cs(o); return this.onReal(() => o.type === 'loan' ? this.rpRecs(o).concat(this.offRecs(o.id)) : this.reimRecs(o.id)).map(r => Object.assign({ f:this.fC(r.amt, y) }, r)); }
  /* 不算还款，借款里还剩多少要还：减去手动抵扣和项目抵扣 */
  loanNet(q){ return this.n(q.amount) - this.n(q.off) - this.offRecs(q.id).reduce((a, r) => a + r.amt, 0); }
  loanOut(q){ if (!q || q.type !== 'loan') return 0; return Math.max(0, this.loanNet(q) - this.rpHit(q).reduce((a, h) => a + h.a, 0)); }
  /* 还款是支出的一个种类：env 存成 repay（没关联借款）或 repay:借款的 id。不是还款就返回 null */
  rpId(k){ return k === 'repay' ? '' : typeof k === 'string' && k.slice(0, 6) === 'repay:' ? k.slice(6) : null; }
  /* 还的是哪一笔。借款删了，或者改成了别的类型，就当没关联 */
  rpLoan(k){ const id = this.rpId(k); return (id && ((this._R || this.state).pays || []).find(q => q.id === id && q.type === 'loan')) || null; }
  rpKey(k){ return this.rpId(k) && !this.rpLoan(k) ? 'repay' : k; }
  loanNm(q){ return String(q.name || '').trim() || (this.state.lang === 'en' ? 'Loan ' : '借款 ') + (q.date || '').slice(5).replace('-', '/'); }
  /* 还某一笔借款的记账，按日期先后 */
  rpOf(q){ return this.state.entries.map((e, i) => ({ e, i })).filter(x => this.rpTo(x.e) === q.id).sort((A, B) => (A.e.date || '').localeCompare(B.e.date || '') || A.i - B.i).map(x => x.e); }
  /* 这笔还款折成借款的币种。币种不同又没填汇率：先不算 */
  rpIn(e, q){ const v = this.n(e.amount), a = this.curOf(e), r = Math.max(0, this.n(this.state.fxr)); return a === this.curOf(q) ? v : !r ? 0 : a === 'CNY' ? v / r : v * r; }
  /* 每笔还款从借款里扣了多少（借款的币种）：v 是这一笔一共多少，a 是扣掉的。平时全扣；信封里写了「扣多少」的，这个月先记的扣满那个数，
     信封里剩下的那一份是别的支出，不扣；比信封还多的部分又算还它。规划还没开始的月份不受后来的信封影响 */
  rpHit(q){ const y = this.curOf(q) === 'CNY' ? Math.max(0, this.n(this.state.fxr)) : 1, sum = {};
    return this.rpOf(q).map(e => { const v = this.rpIn(e, q), m = this.bmOf(e), k = y && this.hasBook(m) ? this.ek(e) : null, r = k && this.rpEnvs(m).find(x => x.id === k && x.loan === q.id);
      const V = r ? this.n(r.amount) * y : 0, A = r ? this.rpAmt(r) * y : 0; if (A >= V) return { e, v, a:v };
      const f = t => Math.min(t, A) + Math.max(0, t - V), t0 = sum[m + k] || 0; sum[m + k] = t0 + v; return { e, v, a:f(t0 + v) - f(t0) }; }); }
  rpRecs(q){ const E = this.state.lang === 'en'; return this.rpHit(q).map(({ e, v, a }) => { const same = this.curOf(e) === this.curOf(q);
    return Object.assign({ name:(E ? 'Repaid ' : '还款 ') + (e.date || '').slice(5).replace('-', '/') + (same && a === v ? '' : ' · ' + this.fR(e)), amt:a }, same || v ? {} : { f:'—' }); }); }
  /* 每笔还款里有几成是还本金：按日期先后抵，抵完了多还的（利息）照样算支出。按原来的账本算，和怎么看币种无关 */
  rpPart(e){ return this.onReal(() => { const S = this.state, c = this._rp; let m = c && c.e === S.entries && c.p === S.pays && c.j === S.projects && c.r === S.fxr && c.l === S.plans && c.h === S.hist ? c.m : null;
    if (!m) { m = {}; (S.pays || []).forEach(q => { if (q.type !== 'loan') return; let left = this.loanNet(q);
      this.rpHit(q).forEach(h => { const a = h.a > left ? Math.max(0, left) : h.a; if (h.v) m[h.e.id] = a / h.v; left -= a; }); }); this._rp = { e:S.entries, p:S.pays, j:S.projects, r:S.fxr, l:S.plans, h:S.hist, m }; }
    return m[e.id] == null ? 1 : m[e.id]; }); }
  /* ---------- 规划里的还款 ----------
     信封的 cat 是 repay 就是留给还款的，loan 存还的是哪笔借款，空着就是不关联；loanAmt 是信封里有多少是还它的，空着就是全部。记账里照样存 repay、repay:借款的 id，算进哪个信封由 ek 现找，不存。
     哪些信封是还款，任何时候都按原来的账本看（_R），和怎么看币种无关 */
  rpBk(){ const S = this._R || this.state, c = this._rpB; if (c && c.p === S.plans && c.h === S.hist && c.m === S.month) return c;
    const any = {}, add = l => (l || []).forEach(r => { if (r && r.cat === 'repay') any[r.id] = 1; }); add(S.plans); Object.keys(S.hist || {}).forEach(k => add((S.hist[k] || {}).plans));
    return this._rpB = { p:S.plans, h:S.hist, m:S.month, any, on:Object.keys(any).length > 0, by:{} }; }
  /* 某个月留给还款的信封 */
  rpEnvs(mk){ const c = this.rpBk(); return !c.on ? [] : c.by[mk] || (c.by[mk] = (this.bookAt(this._R || this.state, mk).plans || []).filter(r => r.cat === 'repay')); }
  /* 这个信封还的是哪笔借款 */
  rowLoan(r){ return r && r.cat === 'repay' && r.loan ? this.rpLoan('repay:' + r.loan) : null; }
  /* 信封的名字。留给还款的没起名，就叫「还款 · 借款的名字」 */
  rowNm(r){ const E = this.state.lang === 'en', q = this.rowLoan(r); return r.name || (r.cat !== 'repay' ? E ? 'Envelope' : '信封' : (E ? 'Repayment' : '还款') + (q ? ' · ' + this.loanNm(q) : '')); }
  /* 这一笔还款归哪个信封：先找还同一笔借款的；没有就归不关联的那个，有好几个不关联的就不猜 */
  rpEnv(k, mk){ const R = this.rpEnvs(mk); if (!R.length) return null; const q = this.rpLoan(k), f = R.filter(r => !this.rowLoan(r)); return (q && R.find(r => r.loan === q.id)) || (f.length === 1 ? f[0] : null); }
  /* 算进哪个种类：还款有自己的信封就算进那个信封。按种类算额度用量时用它，不要直接用 e.env */
  ekAt(k, mk){ const r = this.rpId(k) == null ? null : this.rpEnv(k, mk); return r ? r.id : k; }
  ek(e){ return this.ekAt(e.env || 'other', this.bmOf(e)); }
  /* 是不是还款：不是返回 null，没关联返回空的，关联了返回借款的 id。种类选的还款，或者直接记在留给还款的信封里，都算 */
  rpTo(e){ const k = e.env, id = this.rpId(k); if (id != null) return id; if (!this.rpBk().any[k]) return null;
    const S = this._R || this.state, f = r => r.id === k, r = (this.bookAt(S, this.bmOf(e)).plans || []).find(f) || S.plans.find(f) || this.histPlan(k); return r && r.cat === 'repay' ? r.loan || '' : null; }
  rpLoanOf(e){ const id = this.rpTo(e); return id ? this.rpLoan('repay:' + id) : null; }
  /* 种类列表里它是哪一项：留给还款的信封，记的时候存成 repay，信封以后删了也还是还款 */
  optId(k, mk){ const r = this.rpId(k) == null && this.rpBk().any[k] ? this.rpEnvs(mk).find(x => x.id === k) : null; if (!r) return this.rpKey(k);
    const q = this.rowLoan(r), o = q ? 'repay:' + q.id : 'repay', t = this.rpEnv(o, mk); return t && t.id === k ? o : k; }
  /* 信封里有多少是还这笔借款的（美元）：loanAmt 没填就是整个信封，填了也不会超过信封 */
  rpAmt(r){ const v = this.n(r.amount), a = r.loanAmt; return a == null || a === '' || !this.rowLoan(r) ? v : Math.min(v, Math.max(0, this.n(a))); }
  /* 那个月有没有自己的规划，或者能从前面的月份延续（再早的月份，bookAt 是拿后面的顶上的） */
  hasBook(mk){ const S = this._R || this.state; return S.month <= mk || Object.keys(S.hist || {}).some(k => k <= mk && S.hist[k] && S.hist[k].plans); }
  /* 信封这个月占多少额度（美元）。按规划还清以后的月份不占；每个月照旧在还的，最后一个月只占还没还的；这个月新填的数，比待还多也照填的算（多出来的是利息）。凡是合计信封金额都用它 */
  pAmt(r, mk){ const v = this.n(r.amount), c = v && r.cat === 'repay' ? this.rpCap(r, mk) : null; if (c == null) return v; if (!c) return 0;
    const a = this.rpAmt(r); return a > c && this.rpTail(r, mk) ? v - a + c : v; }
  /* 是不是从上个月延续下来的：上个月也在还同一笔，数也一样 */
  rpTail(r, mk){ const p = this.addMon(mk, -1), o = this.hasBook(p) && this.rpEnvs(p).find(x => x.id === r.id); if (!o || o.loan !== r.loan || this.n(o.amount) !== this.n(r.amount) || this.rpAmt(o) !== this.rpAmt(r) || !this.rpCap(o, p)) return false;
    return p >= this.ym(new Date()) || (this._rpC.q[r.loan].paid[p] || 0) > 0; }
  /* 规划里这个月从借款里扣多少（美元） */
  rpCut(r, mk){ const c = this.rpCap(r, mk), a = this.rpAmt(r); return c == null ? a : Math.min(a, c); }
  /* 这个月还完，那笔借款还剩多少（借款的币种）。以前的月份看真还了多少，这个月往后取真还的和规划的里面大的。没关联、没填汇率返回 null */
  rpLeft(r, mk){ const c = this.rpCap(r, mk), q = this.rowLoan(r); if (c == null) return null; const o = this.rpEnvs(mk).find(x => x.loan === q.id), paid = o && o.id === r.id ? this._rpC.q[q.id].paid[mk] || 0 : 0;
    const v = Math.max(0, c - (mk < this.ym(new Date()) ? paid : Math.max(paid, this.rpCut(r, mk)))); return v < .005 ? 0 : this.curOf(q) === 'CNY' ? v * this.n((this._R || this.state).fxr) : v; }
  /* 轮到这个月的这个信封时，那笔借款还剩多少（美元）。以前的月份看真还了多少；这个月往后，每个月取真还的和规划的里面大的。没关联、没填汇率就不管 */
  rpCap(r, mk){ const q = this.rowLoan(r); if (!q) return null;
    return this.onReal(() => { const S = this.state, y = this.curOf(q) === 'CNY' ? Math.max(0, this.n(S.fxr)) : 1, now = this.ym(new Date()), K = ['entries', 'pays', 'projects', 'fxr', 'plans', 'hist', 'month']; if (!y) return null;
      let c = this._rpC; if (!c || c.now !== now || !K.every(k => c.s[k] === S[k])) c = this._rpC = { now, s:Object.assign({}, ...K.map(k => ({ [k]:S[k] }))), q:{} };
      const own = m => this.rpEnvs(m).filter(x => x.loan === q.id); let t = c.q[q.id];
      if (!t) { t = c.q[q.id] = { net:this.loanNet(q) / y, paid:{} }; this.rpHit(q).forEach(h => { const m = this.bmOf(h.e); t.paid[m] = (t.paid[m] || 0) + h.a / y; }); }
      const sum = f => Object.keys(t.paid).reduce((a, m) => f(m) ? a + t.paid[m] : a, 0); if (!t.left) t.left = [t.net - sum(m => m < now)];   /* left[i]：从这个月起第 i 个月月初还剩多少 */
      let L; if (mk < now) L = t.net - sum(m => m < mk);
      else { const i = this.monIdx(mk) - this.monIdx(now);
        for (let j = t.left.length; j <= i; j++) { const m = this.addMon(now, j - 1), a = t.left[j - 1], p = own(m).reduce((x, o) => x + this.rpAmt(o), 0); t.left.push(a - Math.max(t.paid[m] || 0, Math.min(p, Math.max(0, a - sum(x => x > m))))); }
        L = t.left[i] - sum(m => m > mk); }
      for (const x of own(mk)) { if (x.id === r.id) break; L -= Math.min(Math.max(0, L), this.rpAmt(x)); }
      return L < .005 ? 0 : L; }); }
  /* 不再占额度的，写上几月还清；真的还清了就是已结清 */
  rpDone(r, mk){ if (this.rpCap(r, mk) !== 0) return ''; const E = this.state.lang === 'en', q = this.rowLoan(r); if (!(this.dueO(q) > .005)) return E ? 'Settled' : '已结清';
    let m = mk; while (m > this.ym(new Date()) && !this.rpEnvs(m).some(x => x.loan === q.id && this.rpCap(x, m) > 0)) m = this.addMon(m, -1);
    return E ? 'Paid off ' + this.bmL(m, mk) : this.bmL(m, mk) + '还清'; }
  /* 从借款那里点「记一笔还款」：种类、金额、币种先填好，日期是今天 */
  repayGo(q0){ const q = this.og(q0), due = this.dueO(q), x = due > 0 ? String(Math.round(due * 100) / 100) : '', d = this.monIdx(this.ym(new Date())) - this.monIdx(this.state.month);
    if (this.state.mob) { this._payWas = {}; this.mGo('add'); this.setState({ mSheet:null, mAmt:x, mDate:null, qEnv:'repay:' + q.id, qCur:this.curOf(q), qBm:null }); return; }
    if (d) this.goMonth(d); this.setState({ tab:'ledger', offOpen:null, qAmt:x, qDate:null, qEnv:'repay:' + q.id, qCur:this.curOf(q), qBm:null }); window.scrollTo(0, 0); }
  updLink(pid, key, oid, k, v){ this.setState(s => ({ projects:(s.projects || []).map(p => p.id !== pid ? p : Object.assign({}, p, { [key]:k === null
    ? (p[key] || []).filter(o => o.id !== oid) : (p[key] || []).map(o => o.id === oid ? Object.assign({}, o, { [k]:v }) : o) })) })); }
  updOff(pid, oid, k, v){ this.updLink(pid, 'offs', oid, k, v); }
  /* cash：余额那边用，按真花钱那天算 */
  pjNet(FO, inR, cash){ return this.pjSum(FO, inR, cash).C; }
  pjSum(FO, inR, cash){ const S = this.state, pays = S.pays || [], r = { A:0, B:0, C:0, P:0 }; if (!FO || !FO.pj) return r;
    (S.projects || []).forEach(p => { if (!this.pjEx(p, FO)) return;
      const links = (p.reims || []).filter(o => o.payId && this.n(o.amt) > 0).map(o => [(pays.find(q => q.id === o.payId) || {}).date || '', this.n(o.amt)])
        .concat((p.offs || []).filter(o => o.loanId && this.n(o.amt) > 0).map(o => [this.offDate(o), this.n(o.amt)]));
      const B = links.filter(x => x[0] && inR(x[0])).reduce((a, x) => a + x[1], 0);
      const A = S.entries.filter(e => { const q = this.pjParse(e.env || ''); return q && q.pid === p.id && inR(cash ? e.date : this.bd(e)); }).reduce((a, e) => a + this.n(e.amount), 0);
      r.A += A; r.B += B;
      if (FO.pjPend && this.pjPending(p, links)) { r.P += A; return; }
      r.C += B - A; });
    return r; }
  pjPending(p, links){ return !!p.reimb && !p.closed && !links.length; }
  pjEx(p, FO){ return !!FO.pj && (FO.pj === 'all' || (FO.pj === 'reimb') === !!p.reimb); }
  linkEx(q, FO){ let t = 0; if (!FO || !FO.pj) return 0;
    (this.state.projects || []).forEach(p => { if (!this.pjEx(p, FO)) return;
      if (!(this._FI || {}).loan) (p.offs || []).forEach(o => { if (o.loanId === q.id) t += this.n(o.amt); }); (p.reims || []).forEach(o => { if (o.payId === q.id) t += this.n(o.amt); }); });
    return t; }
  planCfg(mk){ const S = this.state, pick = (by, dflt) => { by = by || {}; if (by[mk] != null) return by[mk];
      const ks = Object.keys(by).filter(k => k < mk).sort(); return ks.length ? by[ks[ks.length - 1]] : dflt; };
    const m = pick(S.planBaseBy, S.planBase); return { mode:m === 'pay' ? 'pay' : m === 'fix' ? 'fix' : 'est', fix:pick(S.planFixBy, S.planFix) }; }
  offDate(o){ return o.date || ((this.state.pays || []).find(q => q.id === o.loanId) || {}).date || ''; }
  offInc(FI, FO, inR){ if (!FI || !FI.loan) return 0; const S = this.state; let t = 0;
    (S.projects || []).forEach(p => { if (this.pjEx(p, FO)) return; (p.offs || []).forEach(o => {
      const q = (S.pays || []).find(x => x.id === o.loanId && x.type === 'loan'); if (q && this.n(o.amt) > 0 && inR(this.offDate(o))) t += this.n(o.amt); }); });
    return t; }
  /* 「还款」没单独选过时跟着「借款」走：什么都没选过就是两个都不计 */
  fltGet(){ const f = this.state.flt || { out:{}, inc:{ loan:!this.state.netLoan } }, o = f.out || {}, i = f.inc || {};
    return { out:o.repay == null ? Object.assign({}, o, { repay:!!i.loan }) : o, inc:i.refund ? Object.assign({}, i, { refund:false }) : i }; }
  invSet(){ const S = this.state, s = {}, nm = {}, nk = x => String(x || '').toLowerCase().replace(/\s+/g, ''), all = [];
    Object.keys(S.hist || {}).forEach(m => (((S.hist[m] || {}).plans) || []).forEach(r => all.push(r))); S.plans.forEach(r => all.push(r));
    all.forEach(r => { if (r.cat === 'invest') { s[r.id] = 1; if (r.name) nm[nk(r.name)] = 1; } }); all.forEach(r => { if (r.name && nm[nk(r.name)]) s[r.id] = 1; }); return s; }
  outEx(e, FO){ const env = e.env || 'other';
    if (FO.fix && env.indexOf('fix:') === 0) return 'fix';
    if (FO.repay && this.rpTo(e) != null) return 'repay';
    const q = this.pjParse(env);
    if (q && FO.pj) { const p = (this.state.projects || []).find(x => x.id === q.pid) || {}; if (this.pjEx(p, FO)) return 'pj'; }
    if (FO.inv && (this._inv || {})[env]) return 'inv';
    return ''; }
  /* 按筛选算进支出的是多少。inR 只有余额传：余额里能抵消的只有账本里那笔借款，没关联的、借款在起算日之前的，还出去就是少了 */
  outCnt(e, FO, inR){ const a = this.n(e.amount), k = this.outEx(e, FO); if (!k) return a; if (k !== 'repay') return 0;
    const q = this.rpLoanOf(e); return inR && !(q && inR(q.date)) ? a : q ? a * (1 - this.rpPart(e)) : 0; }
  incBase(q, FI){ const k = q.type || 'none', a = this.n(q.amount); if (!FI[k]) return a; return k === 'loan' ? Math.min(a, this.n(q.off)) : 0; }
  incCounted(q, FI, FO){ return Math.max(0, this.incBase(q, FI) - this.linkEx(q, FO)); }
  /* 进账的动画等一笔记完才放。改金额时先记下改之前是多少（只记在这台设备的内存里，同步过来的改动不算），记完了和它比，没变的不放 */
  payAmt(q, v){ const W = this._payWas = this._payWas || {}; if (W[q.id] == null) W[q.id] = this.n(this.og(q).amount); this.upd('pays', q.id, 'amount', v); }
  payFx(id){ const W = this._payWas || {}, was = W[id], q = (this.state.pays || []).find(p => p.id === id), v = q ? this.n(q.amount) : 0; delete W[id];
    if (was != null && v > 0 && v !== was) this.fxIncome(v, q.name, q.type, this.curOf(q)); }
  /* 手机上关掉弹层就是记完了（mClose）。电脑上没有「完成」：金额填了、类型选了、人也离开了那一行才算，没选类型的留着，选了再放。
     等一下再看：点 × 删掉、点开类型，都会先离开金额那一格 */
  payEnd(){ clearTimeout(this._payT); this._payT = setTimeout(() => { const S = this.state, at = (document.activeElement || document.body).closest('[data-pay]');
    Object.keys(this._payWas || {}).forEach(id => { const q = (S.pays || []).find(p => p.id === id); if (!q || (q.type && S.ptOpen !== id && !(at && at.dataset.pay === id))) this.payFx(id); }); }, 250); }
  fxIncome(v, name, type, cur){ const u = cur === 'CNY' ? v / (this.n(this.state.fxr) || 7) : v;
    const it = (type && type.indexOf('c:') !== 0) ? type : Object.keys(this.IT_RX).find(k => this.IT_RX[k].test(name || '')), d = { amt:this.fxF(v, cur), name:name || '', chip:'+' + this.fxF(v, cur) + (name ? ' · ' + name : '') };
    if (it) { d.it = it; d.vis = this.IT_VIS[it]; }
    this.fxFire(u >= 5000 ? 'inc3' : u >= 1000 ? 'inc2' : 'inc1', d);
  }
  fxImp(e){
    const S = this.state, m = this.bmOf(e);
    const c = S.entries.filter(x => x.imp && this.bmOf(x) === m).length + 1;
    this.fxFire('imp', { n:String(c), chip:S.lang === 'en' ? '#' + c + ' this month' : '本月第 ' + c + ' 笔' });
  }
  histPlan(id){ const H = this.state.hist || {}, ms = Object.keys(H).sort().reverse();
    for (const m of ms) { const r = ((H[m] || {}).plans || []).find(x => x.id === id); if (r) return r; } return null; }
  fxEnvName(env, plan){
    const E = this.state.lang === 'en';
    if (plan) return plan.name || (E ? 'Envelope' : '信封');
    const q = this.pjParse(env || '');
    if (q) { const p = (this.state.projects || []).find(x => x.id === q.pid) || {}, sb = q.sid ? (p.subs || []).find(x => x.id === q.sid) : null;
      return (p.name || (E ? 'Project' : '项目')) + (sb && sb.name ? ' · ' + sb.name : ''); }
    if ((env || '').indexOf('fix:') === 0) { const f = (this.state.fixed || []).find(x => 'fix:' + x.id === env); if (f) return f.name || (E ? 'Fixed' : '固定支出'); }
    return E ? 'Uncategorized' : '未分类';
  }
  fxCheckSpend(en){
    const S = this.state, n = v => this.n(v), c = this._fxCtx || {}, amt = this.av(en), E = S.lang === 'en', F = v => this.fxF(v), A = this.fxF(n(en.amount), this.curOf(en));   /* 门槛和信封都是美元，人民币的先折过来比 */
    if (this.rpTo(en) != null) return;
    const planOf = id => S.plans.find(r => r.id === id), plan = planOf(en.env) || this.histPlan(en.env);
    if (plan && plan.cat === 'invest') return this.fxFire('invest', { amt:A, chip:'+' + A + (E ? ' invested' : ' · 投资') });
    if (plan && plan.cat === 'save') return;
    const m = this.bmOf(en), ev = [];
    const big = n(S.fxBig); if (big > 0 && amt >= big) ev.push([3, 'big', { amt:A, chip:'−' + A }]);
    if (m === c.month){
      const me = S.entries.filter(e => this.bmOf(e) === m), sum = a => a.reduce((t, e) => t + this.aN(e), 0);
      const t0 = sum(me), t1 = t0 + amt;
      if (c.inc > 0 && c.inc - t0 >= 0 && c.inc - t1 < 0) ev.push([5, 'balNeg', { bal:F(t1 - c.inc), chip:(E ? 'Net ' : '结余 ') + '−' + F(t1 - c.inc) }]);
      if (plan && n(plan.amount) > 0){
        const lim = n(plan.amount), u0 = sum(me.filter(e => e.env === plan.id)), u1 = u0 + amt, nm = plan.name || (E ? 'Envelope' : '信封');
        if (u1 > lim + .005) ev.push([4, 'envOver', { env:nm, over:F(u1 - lim), chip:nm + ' ' + F(u1) + ' / ' + F(lim) }]);
      }
      const isSp = id => { const p = planOf(id); return id === 'other' || (p && (!p.cat || p.cat === 'spend')); };
      const bud = S.plans.filter(r => !r.cat || r.cat === 'spend').reduce((t, r) => t + n(r.amount), 0);
      if (c.isCur && bud > 0 && isSp(en.env)){
        const sp = sum(me.filter(e => isSp(e.env))) + amt;
        if (sp / bud > c.pacePct + .10) { const a = Math.round(sp / bud * 100), b = Math.round(c.pacePct * 100);
          ev.push([2, 'pace', { spent:a + '%', time:b + '%', gap:(a - b) + '%', p:sp / bud, p2:c.pacePct,
            chip:(E ? 'Time ' : '时间 ') + b + '% · ' + (E ? 'Spent ' : '花费 ') + a + '%' }]); }
      }
    }
    if (!ev.length) {
      if (S.fxEvery) { const nm = this.fxEnvName(en.env, plan);
        this.fxFire('spend', { amt:A, env:nm, chip:'−' + A + ' · ' + nm }); }
      return;
    }
    ev.sort((a, b) => b[0] - a[0]); this.fxFire(ev[0][1], ev[0][2]);
  }
  FX_EVS = [['inc3', '收入 · 5000 以上', 'Income · 5000+', '{amt}'], ['inc2', '收入 · 1000 以上', 'Income · 1000+', '{amt}'], ['inc1', '收入 · 其他', 'Income · other', '{amt}'],
    ['invest', '投资 / 定投入账', 'Investing', '{amt}'], ['spend', '每笔消费', 'Every expense', '{amt} {env}'], ['imp', '不理性消费', 'Impulse spend', '{n}'], ['envOver', '信封超标', 'Envelope over', '{env} {over}'],
    ['pace', '支出超过时间进度', 'Ahead of pace', '{time} {spent} {gap}'], ['big', '单笔大额支出', 'Large expense', '{amt}'], ['balNeg', '本月结余转负', 'Net negative', '{bal}'], ['zero', '零支出日', 'No-spend day', '{day}'],
    ['it_sal', '收入类型 · 工资', 'Income type · Salary', '{amt} {name}'], ['it_bonus', '收入类型 · 奖金', 'Income type · Bonus', '{amt} {name}'],
    ['it_side', '收入类型 · 副业', 'Income type · Side gig', '{amt} {name}'], ['it_refund', '收入类型 · 退款/报销', 'Income type · Refund', '{amt} {name}'],
    ['it_gift', '收入类型 · 红包/礼金', 'Income type · Gift', '{amt} {name}'], ['it_yield', '收入类型 · 利息/分红', 'Income type · Interest', '{amt} {name}'],
    ['it_loan', '收入类型 · 借款', 'Income type · Loan', '{amt} {name}']];
  addFxCustom(){
    const d = this.state.fxCm || {}, text = String(d.text || '').trim(); if (!text) return;
    this.setState(s => ({ fxCustom:(s.fxCustom || []).concat({ id:this.uid(), ev:d.ev || 'inc3', tone:d.tone || 'all', text }), fxCm:Object.assign({}, s.fxCm, { text:'' }) }));
  }
  fxDemo(k0, raw){
    const E = this.state.lang === 'en', F = v => this.fxF(v), ks = Object.keys(this.FX_TH), k = k0 || ks[Math.floor(Math.random() * ks.length)];
    const nm = E ? 'Dining' : '餐饮', day = E ? 'Yesterday' : '昨天';
    const D = { inc3:{ amt:F(5200), chip:'+' + F(5200) }, inc2:{ amt:F(1800), chip:'+' + F(1800) }, inc1:{ amt:F(320), chip:'+' + F(320) },
      invest:{ amt:F(500), chip:'+' + F(500) + (E ? ' invested' : ' · 投资') }, spend:{ amt:F(38), env:nm, chip:'−' + F(38) + ' · ' + nm }, imp:{ n:'3', chip:E ? '#3 this month' : '本月第 3 笔' },
      envOver:{ env:nm, over:F(36), chip:nm + ' ' + F(436) + ' / ' + F(400) },
      pace:{ spent:'61%', time:'40%', gap:'21%', p:.61, p2:.4, chip:(E ? 'Time 40% · Spent 61%' : '时间 40% · 花费 61%') },
      big:{ amt:F(2400), chip:'−' + F(2400) }, balNeg:{ bal:F(120), chip:(E ? 'Net ' : '结余 ') + '−' + F(120) }, zero:{ day, chip:day + ' ' + F(0) } };
    if (k.indexOf('it_') === 0) { const it = k.slice(3), nmI = (this.FX_EVS.find(r => r[0] === k) || [])[E ? 2 : 1].split('· ')[1];
      this.setState({ fxMenu:false }); return this.fxFire('inc2', { amt:F(1800), name:nmI, it, vis:this.IT_VIS[it], chip:'+' + F(1800) + ' · ' + nmI, raw }, true); }
    this.setState({ fxMenu:false }); this.fxFire(k, Object.assign({}, D[k], raw ? { raw } : {}), true);
  }
  fxZeroCheck(){
    const S = this.state; if (S.fx === false) return;
    const d = new Date(); d.setDate(d.getDate() - 1); const y = this.isoLocal(d);
    d.setDate(d.getDate() - 14); const y14 = this.isoLocal(d);
    if (S.fxZero === y || S.entries.some(e => e.date === y) || !S.entries.some(e => e.date && e.date < y && e.date >= y14)) return;
    const day = S.lang === 'en' ? 'Yesterday' : '昨天';
    this.setState({ fxZero:y }); this.fxFire('zero', { day, chip:day + ' ' + this.fxF(0) });
  }
  fxMore(ev){
    const b = this.state.fxBurst; if (!b || b.closing || !b.full) return;
    const T = this.FX_TH[b.key], R = (a, c) => a + Math.random() * (c - a), pts = [];
    for (let i = 0; i < 14; i++) pts.push({ k:T.kinds[i % T.kinds.length], dx:R(-170, 170) + 'px', dy:R(-170, 110) + 'px', r:R(-360, 360), s:R(.7, 1.1) });
    this.setState({ fxBurst:Object.assign({}, b, { extra:b.extra.slice(-6).concat({ id:this.uid(), x:ev.clientX, y:ev.clientY, pts }) }) });
    clearTimeout(this._fxT); this._fxT = setTimeout(() => this.fxClose(), 6000);
  }
  fxClose(){
    clearTimeout(this._fxT);
    if (!this.state.fxBurst || this.state.fxBurst.closing) return;
    this.setState(s => ({ fxBurst:Object.assign({}, s.fxBurst, { closing:true }) }));
    this._fxT2 = setTimeout(() => this.setState({ fxBurst:null }), 320);
  }
  fxPiece(k, sym, s){
    const h = React.createElement, z = 'flex:none;';
    if (k === 'coin') return h('div', { style:{ width:30 * s, height:30 * s, borderRadius:'50%', background:'radial-gradient(circle at 35% 30%,#fff4b8,#f5c542 45%,#c8901a)', border:'2px solid #a8720e',
      display:'flex', alignItems:'center', justifyContent:'center', color:'#7a4d00', fontWeight:900, fontSize:14 * s, boxShadow:'0 3px 8px rgba(0,0,0,.25)' } }, sym.trim().slice(-1));
    if (k === 'coinG') return h('div', { style:{ width:30 * s, height:30 * s, borderRadius:'50%', background:'radial-gradient(circle at 35% 30%,#e9e9ee,#9a9aa6 50%,#5d5d68)', border:'2px solid #4a4a54',
      display:'flex', alignItems:'center', justifyContent:'center', color:'#33333b', fontWeight:900, fontSize:14 * s, boxShadow:'0 3px 8px rgba(0,0,0,.35)' } }, sym.trim().slice(-1));
    if (k === 'spark') return h('div', { style:{ width:14 * s, height:14 * s, background:'#d8fbff', transform:'rotate(45deg)', borderRadius:2, boxShadow:'0 0 12px rgba(150,240,255,.9)' } });
    if (k === 'env') return h('div', { style:{ width:26 * s, height:34 * s, borderRadius:4, background:'linear-gradient(#b81c31 0 34%,#d7263d 34%)', boxShadow:'0 3px 8px rgba(0,0,0,.25)',
      display:'flex', justifyContent:'center', paddingTop:7 * s, boxSizing:'border-box' } }, h('div', { style:{ width:10 * s, height:10 * s, borderRadius:'50%', background:'#ffcf4a' } }));
    if (k === 'bill') return h('div', { style:{ width:52 * s, height:26 * s, borderRadius:3, background:'#3fae6a', border:'2px solid #2b8a50', boxShadow:'0 3px 8px rgba(0,0,0,.22)',
      display:'flex', alignItems:'center', justifyContent:'center', color:'#e9ffef', fontWeight:900, fontSize:12 * s } },
      h('div', { style:{ width:15 * s, height:15 * s, borderRadius:'50%', border:'1.5px solid rgba(255,255,255,.75)', display:'flex', alignItems:'center', justifyContent:'center' } }, sym.trim().slice(-1)));
    return h('div', { style:{ width:6 * s, height:10 * s, borderRadius:'50%', background:'#fffaf0', boxShadow:'0 1px 2px rgba(0,0,0,.2)' } });
  }
  fxVis(b, T, E){
    const h = React.createElement, v = b.vis, sym = this.sym().trim().slice(-1), A = (o, s, k) => h('div', { key:k, style:Object.assign({ position:'absolute' }, o) }, s);
    const glint = A({ inset:0, overflow:'hidden', borderRadius:'inherit', pointerEvents:'none' },
      A({ top:0, bottom:0, left:0, width:'35%', background:'linear-gradient(90deg,transparent,rgba(255,255,255,.55),transparent)', animation:'tnGlint 2.2s .6s ease-in-out infinite' }), 'gl');
    if (v === 'ingot') return h('div', { key:'vis', style:{ position:'relative', width:200, height:120, animation:'tnRise .7s cubic-bezier(.2,.9,.3,1.2) both' } },
      A({ left:52, right:52, top:4, height:74, borderRadius:'50% 50% 40% 40% / 60% 60% 40% 40%', background:'radial-gradient(circle at 40% 30%,#fff3b0,#f2c23c 50%,#c48a14)', boxShadow:'inset 0 -6px 10px rgba(120,70,0,.35)' }, null, 'd'),
      A({ left:0, right:0, top:40, height:76, borderRadius:'46% 46% 50% 50% / 38% 38% 62% 62%', background:'linear-gradient(#ffe68a,#e8b22e 45%,#b07a12)', boxShadow:'0 12px 26px rgba(0,0,0,.35)', overflow:'hidden' },
        [A({ left:'18%', right:'18%', top:0, height:22, borderRadius:'0 0 50% 50%', background:'rgba(150,90,0,.35)' }, null, 'r'), glint], 'b'));
    if (v === 'wallet') return h('div', { key:'vis', style:{ position:'relative', width:210, height:140, animation:'tnRise .6s cubic-bezier(.2,.9,.3,1.2) both' } },
      [0, 1, 2].map(j => A({ left:30 + j * 44, top:14 - j * 4, transform:'rotate(' + (j * 9 - 9) + 'deg)', animation:'tnBob 1.4s ' + (.5 + j * .2) + 's ease-in-out infinite' }, this.fxPiece('bill', this.sym(), 1.05), 'bl' + j)),
      A({ left:0, right:0, bottom:0, height:96, borderRadius:16, background:'linear-gradient(#8f5d36,#6a4123)', border:'2px solid #4f2f18', boxShadow:'0 12px 28px rgba(0,0,0,.35)' },
        A({ inset:7, borderRadius:11, border:'2px dashed rgba(255,220,170,.35)' }), 'w'),
      A({ right:-8, top:70, width:62, height:38, borderRadius:10, background:'#5a3519', border:'2px solid #3f2410', display:'flex', alignItems:'center', justifyContent:'center' },
        h('div', { style:{ width:14, height:14, borderRadius:'50%', background:'radial-gradient(circle at 35% 30%,#fff4b8,#e0aa2a)' } }), 'cl'));
    if (v === 'piggy') return h('div', { key:'vis', style:{ position:'relative', width:190, height:140, animation:'tnRise .6s cubic-bezier(.2,.9,.3,1.2) both' } },
      A({ left:66, top:-20, animation:'tnSlot 1.3s .5s ease-in infinite', zIndex:0 }, this.fxPiece('coin', this.sym(), 1.15), 'cn'),
      A({ left:40, top:22, width:30, height:30, background:'#f57fa6', borderRadius:'6px 60% 6px 60%', transform:'rotate(-20deg)' }, null, 'ear'),
      [34, 64, 112, 140].map((x, j) => A({ left:x, bottom:0, width:18, height:26, borderRadius:'4px 4px 8px 8px', background:'#f07aa0' }, null, 'lg' + j)),
      A({ left:14, right:14, top:30, height:94, borderRadius:'50%', background:'radial-gradient(circle at 40% 35%,#ffd0e0,#ff9cbf 55%,#e86a95)', boxShadow:'0 12px 26px rgba(0,0,0,.3)', zIndex:1 },
        [A({ left:'38%', top:8, width:40, height:7, borderRadius:4, background:'#7a2346' }, null, 's'), A({ right:44, top:30, width:9, height:9, borderRadius:'50%', background:'#3a1424' }, null, 'e')], 'body'),
      A({ right:0, top:58, width:34, height:30, borderRadius:'50%', background:'#ff8fb4', border:'2px solid #e86a95', zIndex:2, display:'flex', alignItems:'center', justifyContent:'center', gap:5 },
        [0, 1].map(j => h('div', { key:j, style:{ width:5, height:8, borderRadius:'50%', background:'#9c3560' } })), 'sn'));
    if (v === 'card') return h('div', { key:'vis', style:{ position:'relative', width:240, height:150, borderRadius:16, overflow:'hidden', background:'linear-gradient(135deg,' + T.pill + ',' + T.sh + ')',
      border:'1px solid rgba(255,255,255,.3)', boxShadow:'0 16px 34px rgba(0,0,0,.4)', animation:'tnSwipe .8s cubic-bezier(.2,.8,.3,1) both' } },
      A({ left:0, right:0, top:22, height:30, background:'rgba(0,0,0,.45)' }, null, 'mg'),
      A({ left:22, top:68, width:40, height:30, borderRadius:6, background:'linear-gradient(135deg,#ffe9a0,#d4a43a)', border:'1px solid #a8780e' }, null, 'chip'),
      A({ left:22, bottom:16, color:'rgba(255,255,255,.9)', fontSize:17, fontWeight:700, letterSpacing:'.12em', fontVariantNumeric:'tabular-nums' }, '•••• •••• 2026', 'no'),
      A({ right:18, top:70, width:44, height:28 }, [A({ left:0, top:0, width:28, height:28, borderRadius:'50%', background:'rgba(255,255,255,.55)' }, null, 'a'), A({ left:16, top:0, width:28, height:28, borderRadius:'50%', background:'rgba(255,255,255,.3)' }, null, 'b')], 'lg'), glint);
    if (v === 'receipt') { const rows = [70, 52, 84, 46, 62];
      return h('div', { key:'vis', style:{ transform:'rotate(-3deg)', filter:'drop-shadow(0 12px 22px rgba(0,0,0,.35))' } },
        h('div', { style:{ width:210, background:'#fffdf5', padding:'18px 18px 30px', boxSizing:'border-box', display:'grid', gap:9, color:'#3a3a3a', fontVariantNumeric:'tabular-nums',
          clipPath:'polygon(0 0,100% 0,100% calc(100% - 10px),90% 100%,80% calc(100% - 10px),70% 100%,60% calc(100% - 10px),50% 100%,40% calc(100% - 10px),30% 100%,20% calc(100% - 10px),10% 100%,0 calc(100% - 10px))',
          animation:'tnUnroll 1.1s .1s steps(14) both' } },
          rows.map((w, j) => h('div', { key:j, style:{ display:'flex', justifyContent:'space-between', gap:10 } }, h('div', { style:{ height:8, width:w + '%', borderRadius:4, background:'#d8d4c8' } }),
            h('div', { style:{ height:8, width:'16%', borderRadius:4, background:'#c9c4b6' } }))),
          h('div', { style:{ borderTop:'2px dashed #bbb', paddingTop:9, display:'flex', justifyContent:'space-between', fontWeight:900, fontSize:16 } }, h('span', null, E ? 'TOTAL' : '合计'), h('span', null, (b.chip || '').split(' ')[0])))); }
    if (v === 'battery') return h('div', { key:'vis', style:{ display:'flex', alignItems:'center', animation:'tnRise .5s both' } },
      h('div', { style:{ width:220, height:92, border:'7px solid #f1f1f4', borderRadius:16, padding:7, boxSizing:'border-box' } },
        h('div', { style:{ height:'100%', borderRadius:7, background:T.c, '--w0':'78%', '--w':'7%', animation:'tnDrain 1.6s .4s cubic-bezier(.6,0,.4,1) both, tnBlink .6s 2s ease-in-out infinite' } })),
      h('div', { style:{ width:12, height:34, borderRadius:'0 6px 6px 0', background:'#f1f1f4' } }));
    if (v === 'hourglass') { const glass = (top) => h('div', { style:{ position:'relative', width:96, height:62, clipPath:top ? 'polygon(0 0,100% 0,56% 100%,44% 100%)' : 'polygon(44% 0,56% 0,100% 100%,0 100%)', background:'rgba(255,255,255,.18)' } },
        h('div', { style:{ position:'absolute', left:0, right:0, bottom:0, height:top ? '40%' : '62%', background:T.c } }));
      return h('div', { key:'vis', style:{ display:'flex', flexDirection:'column', alignItems:'center', animation:'tnFlip 2.4s .4s ease-in-out infinite' } },
        h('div', { style:{ width:120, height:12, borderRadius:6, background:'#c98f55' } }), glass(true), glass(false), h('div', { style:{ width:120, height:12, borderRadius:6, background:'#c98f55' } })); }
    if (v === 'bowl') {
      const steam = [0, 1, 2].map(j => h('div', { key:'st' + j, style:{ position:'absolute', bottom:78, left:44 + j * 30, width:14, height:34, borderRadius:'50%',
        border:'3px solid rgba(255,255,255,.75)', borderColor:'rgba(255,255,255,.75) transparent transparent rgba(255,255,255,.75)', animation:'tnSteam 1.6s ' + (.5 + j * .35) + 's ease-out infinite' } }));
      return h('div', { key:'vis', style:{ position:'relative', width:150, height:110, animation:'tnRise .7s cubic-bezier(.2,.9,.3,1.2) both' } }, steam,
        h('div', { style:{ position:'absolute', left:14, right:14, top:22, height:44, borderRadius:'50%', background:'radial-gradient(ellipse at 50% 30%,#fff,#f3ead8)' } }),
        h('div', { style:{ position:'absolute', left:0, right:0, top:44, height:62, borderRadius:'0 0 80px 80px / 0 0 62px 62px', background:'linear-gradient(#e2574c,#b63a32)', boxShadow:'0 8px 20px rgba(0,0,0,.3)' } },
          h('div', { style:{ position:'absolute', left:0, right:0, top:14, height:5, background:'#ffd27a', opacity:.9 } })),
        h('div', { style:{ position:'absolute', left:52, bottom:96, width:6, height:92, borderRadius:3, background:'#d9a066', transform:'rotate(28deg)', transformOrigin:'bottom' } }),
        h('div', { style:{ position:'absolute', left:68, bottom:96, width:6, height:92, borderRadius:3, background:'#c98f55', transform:'rotate(38deg)', transformOrigin:'bottom' } }));
    }
    if (v === 'chart') return h('svg', { key:'vis', width:240, height:120, viewBox:'0 0 240 120', style:{ overflow:'visible', animation:'tnRise .6s both' } },
      h('polyline', { points:'4,110 46,92 82,98 122,64 158,72 198,32 236,10', fill:'none', stroke:T.c, strokeWidth:6, strokeLinecap:'round', strokeLinejoin:'round',
        strokeDasharray:420, style:{ '--len':420, animation:'tnDraw 1.1s .2s cubic-bezier(.4,0,.2,1) both' } }),
      h('circle', { cx:236, cy:10, r:9, fill:T.c, style:{ animation:'tnPop .4s 1.2s both', transformOrigin:'236px 10px' } }));
    if (v === 'stamp') return h('div', { key:'vis', style:{ border:'5px solid #ff4d8d', color:'#ff4d8d', fontSize:50, fontWeight:900, padding:'4px 22px', borderRadius:10,
      letterSpacing:'.08em', background:'rgba(255,77,141,.08)', margin:'6px 0 14px', animation:'tnStamp .45s cubic-bezier(.3,1.4,.5,1) both' } }, E ? 'IMPULSE' : '非理性');
    if (v === 'env') return h('div', { key:'vis', style:{ position:'relative', width:180, height:116, animation:'tnRise .5s both, tnShake .6s .5s ease-in-out 3' } },
      h('div', { style:{ position:'absolute', inset:0, borderRadius:8, background:'#ead9b4', boxShadow:'0 10px 28px rgba(0,0,0,.35)' } }),
      h('div', { style:{ position:'absolute', left:0, right:0, top:0, height:70, background:'#d8c294', clipPath:'polygon(0 0,100% 0,50% 100%)', borderRadius:'8px 8px 0 0' } }),
      h('div', { style:{ position:'absolute', left:'calc(50% - 9px)', top:0, bottom:0, width:18, background:'#3a0a10',
        clipPath:'polygon(40% 0,70% 18%,30% 38%,75% 58%,35% 80%,60% 100%,45% 100%,20% 80%,60% 58%,15% 38%,55% 18%,25% 0)', animation:'tnIn .2s .6s both' } }));
    const bar = (p, col, d) => h('div', { style:{ position:'relative', height:18, borderRadius:9, background:'rgba(255,255,255,.14)', overflow:'hidden' } },
      h('div', { style:{ position:'absolute', left:0, top:0, bottom:0, borderRadius:9, background:col, '--w':Math.min(100, p * 100).toFixed(1) + '%', animation:'tnFill 1.2s ' + d + 's cubic-bezier(.2,.8,.3,1) both' } }));
    const W = 'min(440px,72vw)', lab = t => h('div', { style:{ fontSize:13, color:'rgba(255,255,255,.85)', width:44, flex:'none' } }, t);
    if (v === 'pace') return h('div', { key:'vis', style:{ width:W, display:'grid', gap:10 } },
      h('div', { style:{ display:'flex', alignItems:'center', gap:10 } }, lab(E ? 'Time' : '时间'), h('div', { style:{ flex:1 } }, bar(b.p2 || 0, 'rgba(255,255,255,.75)', .2))),
      h('div', { style:{ display:'flex', alignItems:'center', gap:10 } }, lab(E ? 'Spent' : '花费'), h('div', { style:{ flex:1 } }, bar(b.p || 0, T.c, .5))));
    if (v === 'zero') return h('div', { key:'vis', style:{ width:150, height:150, borderRadius:'50%', border:'8px solid ' + T.c, color:T.c, fontSize:86, fontWeight:900,
      display:'flex', alignItems:'center', justifyContent:'center', boxShadow:'0 0 40px ' + T.glow, animation:'tnPop .6s cubic-bezier(.2,.9,.3,1.2) both' } }, '0');
    return null;
  }
  fxNode(){
    const b = this.state.fxBurst; if (!b) return null;
    const h = React.createElement, E = this.state.lang === 'en', sym = this.sym(), T = this.FX_TH[b.key];
    if (!T) return null;
    const mb = !!this.state.mob;
    if (!b.full) return h('div', { key:b.id, onClick:() => this.fxClose(), style:{ position:'fixed', ...(mb ? { left:16, right:16, top:'calc(env(safe-area-inset-top) + ' + (this.state.mToast ? 122 : 64) + 'px)' } : { right:20, bottom:20, width:'min(360px,calc(100vw - 40px))' }), zIndex:999,
      display:'flex', gap:14, alignItems:'center', padding:'14px 16px', borderRadius:14, background:'var(--pop)', border:'1px solid var(--line)', boxShadow:'0 14px 36px var(--shadow)', cursor:'pointer',
      animation:b.closing ? 'tnOut .32s ease forwards' : 'tnToast .35s cubic-bezier(.2,.9,.3,1.2) both' } },
      h('div', { style:{ width:44, height:44, flex:'none', borderRadius:12, background:T.pill, display:'flex', alignItems:'center', justifyContent:'center', animation:'tnBob 1.6s ease-in-out infinite' } },
        this.fxPiece(T.kinds[0] === 'rice' ? 'coin' : T.kinds[0], sym, .85)),
      h('div', { style:{ minWidth:0, display:'grid', gap:4 } },
        h('div', { style:{ fontSize:14, fontWeight:700, color:'var(--tx)', lineHeight:1.45, textWrap:'pretty' } }, b.line),
        b.chip ? h('div', { style:{ fontSize:12, color:'var(--tx2)', fontVariantNumeric:'tabular-nums' } }, b.chip) : null));
    const len = [...b.line].length, fs = (mb ? .72 : 1) * (E ? (len <= 22 ? 60 : len <= 40 ? 46 : 36) : (len <= 8 ? 66 : len <= 14 ? 52 : len <= 22 ? 42 : 34));
    const AN = {
      fall:p => ({ left:p.x + '%', top:0, animation:'tnFall ' + p.d + 's ' + p.dl + 's linear both' }),
      burst:p => ({ left:'50%', bottom:'6vh', animation:'tnBurst ' + p.d + 's ' + p.dl + 's both' }),
      radial:p => ({ left:'50%', top:'calc(46% - 80px)', animation:'tnRadial ' + p.d + 's ' + p.dl + 's ease-out both' }),
      up:p => ({ left:p.x + '%', bottom:-50, animation:'tnUp ' + p.d + 's ' + p.dl + 's cubic-bezier(.3,.1,.6,1) both' }),
      drop:p => ({ left:'50%', top:'38%', animation:'tnDrop ' + p.d + 's ' + p.dl + 's cubic-bezier(.5,0,.9,.6) both' }),
      fly:p => ({ left:'50%', top:'52%', animation:'tnFly ' + p.d + 's ' + p.dl + 's cubic-bezier(.2,.6,.4,1) both' }) };
    const kids = [h('div', { key:'glow', style:{ position:'absolute', left:'50%', top:'46%', width:560, height:560, margin:'-280px 0 0 -280px', borderRadius:'50%',
      background:'radial-gradient(circle,' + T.glow + ',transparent 65%)', animation:'tnGlow 2.4s ease-in-out infinite', pointerEvents:'none' } })];
    b.parts.forEach((p, i) => kids.push(h('div', { key:'p' + i, style:Object.assign({ position:'absolute', '--dx':p.dx, '--dy':p.dy, '--r':p.r + 'deg', pointerEvents:'none' }, AN[T.fx](p)) },
      this.fxPiece(p.k, sym, p.s))));
    b.extra.forEach(x => x.pts.forEach((p, i) => kids.push(h('div', { key:x.id + i, style:{ position:'absolute', left:x.x - 14, top:x.y - 14, '--dx':p.dx, '--dy':p.dy, '--r':p.r + 'deg',
      animation:'tnRadial .9s cubic-bezier(.2,.8,.4,1) both', pointerEvents:'none' } }, this.fxPiece(p.k, sym, p.s)))));
    const center = [], vis = this.fxVis(b, T, E); if (vis) center.push(vis);
    center.push(h('div', { key:'msg', style:{ fontSize:fs, fontWeight:900, color:T.c, textShadow:'0 4px 0 ' + T.sh + ', 0 10px 32px ' + T.glow, letterSpacing:'.02em', lineHeight:1.4,
      textAlign:'center', maxWidth:'min(980px,90vw)', textWrap:'balance',
      animation:T.shake ? 'tnPop .6s .2s cubic-bezier(.2,.9,.3,1.2) both, tnShake .7s .8s ease-in-out 2' : 'tnPop .6s ' + (vis ? .3 : 0) + 's cubic-bezier(.2,.9,.3,1.2) both' } }, b.line));
    if (b.chip) center.push(h('div', { key:'chip', style:{ fontSize:24, fontWeight:800, color:'#fff', background:T.pill, padding:'6px 18px', borderRadius:999, fontVariantNumeric:'tabular-nums',
      boxShadow:'0 6px 18px rgba(0,0,0,.3)', animation:'tnPop .5s .5s cubic-bezier(.2,.9,.3,1.2) both, tnBob 1.8s 1.1s ease-in-out infinite' } }, b.chip));
    kids.push(h('div', { key:'c', onClick:ev => { ev.stopPropagation(); this.fxMore(ev); },
      style:{ position:'absolute', left:'50%', top:'46%', transform:'translate(-50%,-50%)', width:'max-content', maxWidth:'92vw', padding:28, boxSizing:'border-box',
        display:'flex', flexDirection:'column', alignItems:'center', gap:30, cursor:'pointer' } }, center));
    kids.push(h('div', { key:'hint', style:{ position:'absolute', left:0, right:0, bottom:22, textAlign:'center', color:'rgba(255,255,255,.88)', fontSize:12.5, pointerEvents:'none', animation:'tnIn .4s 1s both' } },
      mb ? (E ? 'Tap the middle to toss more · tap around it to close' : '点中间再撒一把 · 点四周关闭') : E ? 'Click the middle to toss more · Click around it or press Esc to close' : '点中间再撒一把 · 点四周或 Esc 关闭'));
    kids.push(h('button', { key:'x', onClick:ev => { ev.stopPropagation(); this.fxClose(); }, 'aria-label':E ? 'Close' : '关闭',
      style:{ position:'absolute', top:mb ? 'calc(env(safe-area-inset-top) + 14px)' : 18, right:mb ? 16 : 20, width:mb ? 44 : 34, height:mb ? 44 : 34, textAlign:'center', borderRadius:mb ? 12 : 8, color:'#fff', fontSize:20, background:'rgba(255,255,255,.12)', border:'1px solid rgba(255,255,255,.25)' } }, '×'));
    return h('div', { key:b.id, onClick:() => this.fxClose(),
      style:{ position:'fixed', inset:0, zIndex:999, overflow:'hidden', cursor:'default', userSelect:'none', background:'radial-gradient(circle at 50% 46%,transparent 0,' + T.bg + ' 70%)',
        animation:b.closing ? 'tnOut .32s ease forwards' : 'tnIn .25s ease both' } }, kids);
  }

  /* =====================================================================
     云同步。读写都经过 gh.js：你自己 GitHub 私有仓库里的 JSON 文件
     - 每份文档是 ledger/ 里的一个文件，存一次就是一次提交
     - 把要同步的内容拆成「路径 → 值」，每条路径记最后修改时间；合并时谁新用谁，删除留一条删除记录
     - 文档：core（设置、项目、目标、投资……）、h-年（各月规划）、e-年-月（记账）、p-年（到账）
     - 本机另存一份 meta（每条路径的指纹和时间），用来认出本机改了什么
     - 月份、页签、外观、语言、展开收起这些跟着设备走，不同步
     ===================================================================== */
  CMK = 'truenet_cloud_meta' + this.TAIL;
  CL = { entries:'e', pays:'p', accts:'a', projects:'j', goals:'g', mv:'m', invWd:'w', recons:'r', incomes:'i', fxCustom:'c', swaps:'x' };
  CS = ['openBal','payTypes','dashOn','flt','fx','fxBig','fxEvery','fxMode','fxTone','fxZero','hid','netLoan','planBase','planBaseBy','planFix','planFixBy','planGone','fixGone','pretax','stateId','statusId','fileAs','spInc','treatyId','treatyAmt','customRate','customSd','cvM','cvC','fxr','appName','scens','rough','scCur','cn','subscr','raise'];
  CP = ['fixed','plans','lumps'];
  cSet(st, more){ if (this.state.cloud !== st || more) this.setState(Object.assign({ cloud:st }, more)); }
  /* 键排好序的 JSON：存进去再读出来键的顺序会变，比对前先统一 */
  cCanon(v){
    if (Array.isArray(v)) return '[' + v.map(x => this.cCanon(x)).join(',') + ']';
    if (v && typeof v === 'object') return '{' + Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + this.cCanon(v[k])).join(',') + '}';
    return JSON.stringify(v === undefined ? null : v);
  }
  cHash(s){ let a = 5381, b = 52711; for (let i = s.length; i--;) { const c = s.charCodeAt(i); a = (a * 33) ^ c; b = (b * 33) ^ c; } return (a >>> 0).toString(36) + '.' + (b >>> 0).toString(36); }
  cClone(v){ return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); }
  /* 一个列表里每行的路径；没有 id 的行用序号，重复的 id 加尾巴 */
  cRows(s, k){ const seen = {}; return (Array.isArray(s[k]) ? s[k] : []).filter(Boolean).map((r, i) => { let p = this.CL[k] + '/' + (r.id || '#' + i); while (seen[p]) p += '~'; seen[p] = 1; return [p, r]; }); }
  cFlat(s){
    const it = {}, gp = {}, ord = {}; s = s || this.snapshot();
    for (const k in this.CL) this.cRows(s, k).forEach(([p, r]) => {
      const g = k === 'entries' ? 'e-' + (/^\d{4}-\d{2}/.test(r.date || '') ? r.date.slice(0, 7) : 'x') : k === 'pays' ? 'p-' + (/^\d{4}/.test(r.date || '') ? r.date.slice(0, 4) : 'x') : 'core';
      it[p] = r; gp[p] = g; (ord[g] = ord[g] || []).push(p); });
    this.CS.forEach(k => { if (s[k] !== undefined) { it['s/' + k] = s[k]; gp['s/' + k] = 'core'; } });
    const ms = Object.keys(s.hist || {}).filter(m => s.hist[m]).sort();
    ms.forEach(m => this.CP.forEach(l => { const p = 'h/' + m + '/' + l; it[p] = s.hist[m][l] || []; gp[p] = 'h-' + m.slice(0, 4); }));
    return { it, gp, ord, ms };
  }
  /* 开机：本机那份 meta 和数据是同一次存的才用，否则只当旧数据处理（云端优先，本机多出来的补上去） */
  cBoot(){
    let M = null; try { M = JSON.parse(localStorage.getItem(this.CMK) || 'null'); } catch (err) {}
    const S = this.state, ok = M && M.v === 1 && !S.firstRun && S.csid && M.sid === S.csid;
    this._cm = ok ? M : { v:1, uid:M && !S.firstRun ? M.uid : null, t:0, u:{}, h:{}, d:{}, g:{} };
    /* 旧版本不认识后来新加的设置（比如 scens、rough），合并时会当成被删掉了，手里只留着一份旧的。从旧版本换上来的那一刻，这份旧的不算本机的新改动，等云端那份 */
    if (ok) this.CS.forEach(k => { const p = 's/' + k; if (S[k] !== undefined && M.d[p] && !M.h[p]) M.h[p] = this.cHash(this.cCanon(S[k])); });
    this._cr = {}; this.cStamp(ok ? 0 : S.firstRun ? 1 : 2);
  }
  cMetaSave(){ if (!this._cm || this._cLock) return; try { localStorage.setItem(this.CMK, JSON.stringify(this._cm)); } catch (err) {} }
  /* 对比现在的数据和上次的指纹，给改过的路径记时间；boot：1 = 空白起始设置，2 = 来历不明的旧数据 */
  cStamp(boot){
    const M = this._cm; if (!M || this._cLock) return 0;
    const F = this._cf = this.cFlat(), J = {}, skip = {}, now = Math.max(Date.now(), M.t + 1); let n = 0;
    for (const p in F.it) J[p] = this.cCanon(F.it[p]);
    /* 只是翻到过、内容和相邻月份一样的月份不算改过，不上传，免得盖掉另一台设备真正改过的规划 */
    F.ms.forEach((m, i) => { const P = (x, l) => 'h/' + x + '/' + l, own = x => this.CP.some(l => M.u[P(x, l)]), eq = x => this.CP.every(l => J[P(m, l)] === J[P(x, l)]);
      if (own(m)) return; const a = F.ms[i - 1], z = F.ms[i + 1];
      if (a ? eq(a) : z && own(z) ? eq(z) : this.CP.every(l => !F.it[P(m, l)].length)) this.CP.forEach(l => { skip[P(m, l)] = 1; }); });
    for (const p in F.it) { if (skip[p]) continue; const h = this.cHash(J[p]); if (p[0] === 'e' || p[0] === 'p') M.g[p] = F.gp[p];
      if (M.h[p] !== h) { M.h[p] = h; M.u[p] = boot || now; delete M.d[p]; n++; } }
    for (const p in M.h) if (!(p in F.it)) { delete M.h[p]; delete M.u[p]; M.d[p] = now; n++; }
    const old = now - 180 * 864e5; for (const p in M.d) if (M.d[p] < old) { delete M.d[p]; delete M.g[p]; }
    if (n && !boot) M.t = now;
    return n;
  }
  cDocOf(p){ return p[0] === 'h' ? 'h-' + p.slice(2, 6) : p[0] === 'e' || p[0] === 'p' ? this._cm.g[p] || 'core' : 'core'; }
  /* 本机视角下每个文档应有的时间表 */
  cView(){ const M = this._cm, F = this._cf, V = {}, at = g => V[g] || (V[g] = { u:{}, d:{} });
    for (const p in F.it) if (M.u[p]) at(F.gp[p]).u[p] = M.u[p];
    for (const p in M.d) at(this.cDocOf(p)).d[p] = M.d[p];
    return V; }
  cDoc(g){ const F = this._cf, v = this.cView()[g] || { u:{}, d:{} }, it = {}; for (const p in v.u) it[p] = this.cClone(F.it[p]);
    return { v:1, at:Date.now(), it, u:Object.assign({}, v.u), d:Object.assign({}, v.d), o:F.ord[g] || [] }; }
  cDirty(){
    const M = this._cm, V = this.cView(), R = this._cr, same = (a, b) => { const x = Object.keys(a), y = Object.keys(b); return x.length === y.length && x.every(k => a[k] === b[k]); };
    if (!Object.keys(R).length && !Object.keys(M.d).length && !Object.keys(M.u).some(p => M.u[p] > 1)) return [];   /* 云端空、本机也只有起始设置：等真正改了再传 */
    return Object.keys(Object.assign({}, V, R)).filter(g => { const v = V[g] || { u:{}, d:{} }, r = R[g] || { u:{}, d:{} }; return !same(v.u, r.u) || !same(v.d, r.d); }).sort();
  }
  async cloudInit(){
    if (!window.__tnWeb) return;
    window.__tnApp = this;
    this.cBoot(); this.cMetaSave(); this.bakInit(); this.cSet('wait');
    this._cOn = () => { if (this._cready) this.cFlushSoon(50); }; window.addEventListener('online', this._cOn);
    const C = window.claude, Q = window.__tnCopy; if (!Q && (!C || !C.use)) return this.cSet('none');
    if (C && C.use) {
      /* 页面更新到新版本时会重新载入，正在输入的那几样带过去 */
      if (C.hot) { try { const K = ['mTab','mAmt','mDate','qBm','mImp']; C.hot.snapshot(() => K.reduce((o, k) => { if (this.state[k] != null) o[k] = this.state[k]; return o; }, {})); if (C.hot.ready) C.hot.ready(d => { if (d && this.state.mob) this.setState(K.reduce((o, k) => { if (d[k] != null) o[k] = d[k]; return o; }, {})); }); } catch (err) {} }
      C.use('downloads').then(d => { this._dl = d; if (d) this.setState({ canDl:true }); }).catch(() => {});
    }
    /* 副本不连云端：账本就用拷进来的那份；从文件打开的停在拷贝那天的月份 */
    if (Q) { this._cq = Q.docs; if (this.state.firstRun && location.protocol === 'file:') await new Promise(ok => this.setState({ month:this.ym(new Date(Q.at)) }, ok)); return this.cMerge(); }
    let db = null, id = null;
    try { const r = await Promise.all([C.use('db'), C.use('user')]); db = r[0]; id = r[1] ? await r[1].id() : null; } catch (err) {}
    if (!db || !id) return this.cSet('none');
    /* 同一个浏览器换了账号：上一个人的数据不能带进来 */
    if (this._cm.uid && this._cm.uid !== id) { this._cLock = true;
      await new Promise(ok => this.setState(Object.assign(this.blank(), { mob:this.state.mob, cloud:'wait' }), ok));
      this._cLock = false; this._cm = { v:1, uid:id, t:0, u:{}, h:{}, d:{}, g:{} }; this.cStamp(1); }
    this._cm.uid = id; this._cdb = db; this._cc = db.collection('data/users/' + id); this.cSub();
  }
  cSub(){
    clearTimeout(this._cto); this._cto = setTimeout(() => { if (!this._cready) this.cSet('offline'); }, 10000);
    if (this._cun) { try { this._cun(); } catch (err) {} }
    this._cun = this._cc.onSnapshot(q => this.cSnap(q), e => { clearTimeout(this._cto); const c = (e || {}).code;
      if (c === 'unavailable') { this.cSet('offline'); setTimeout(() => this.cSub(), 15000); } else this.cSet('err'); });
  }
  cSnap(q){
    if (q.metadata && q.metadata.fromCache) return;   /* 没和云端确认过的不算数 */
    clearTimeout(this._cto); this._cready = true; this._cq = q.docs.map(d => ({ id:d.id, data:d.data() })).filter(d => d.data && d.data.v === 1);
    this.cMerge();
  }
  cMerge(){
    if (this._cLock) { this._cAgain = true; return; }
    this.cStamp();   /* 先把本机还没记时间的修改记上，再和云端比 */
    const M = this._cm, R = {}, D = {}, ch = {}, docs = this._cq; let n = 0;
    this._cr = {}; docs.forEach(({ id, data }) => { const u = data.u || {}, d = data.d || {}, it = data.it || {}; this._cr[id] = { u, d };
      for (const p in u) if (p in it && (!R[p] || u[p] > R[p].u)) R[p] = { u:u[p], v:it[p], g:id };
      for (const p in d) if (!D[p] || d[p] > D[p].t) D[p] = { t:d[p], g:id }; });
    for (const p in R) if (R[p].u > M.t) M.t = R[p].u;   /* 两台设备的钟有快慢：之后本机的修改一定比见过的都新，删掉的不会又冒出来 */
    for (const p in D) if (D[p].t > M.t) M.t = D[p].t;
    const mine = p => Math.max(M.u[p] || 0, M.d[p] || 0);
    for (const p in R) { const r = R[p]; if ((D[p] && D[p].t > r.u) || r.u <= mine(p)) continue;
      ch[p] = this.cClone(r.v); n++; M.u[p] = r.u; M.h[p] = this.cHash(this.cCanon(r.v)); delete M.d[p]; if (p[0] === 'e' || p[0] === 'p') M.g[p] = r.g; }
    for (const p in D) { const d = D[p]; if ((R[p] && R[p].u >= d.t) || d.t <= mine(p)) continue;
      if (M.h[p]) { ch[p] = undefined; n++; } delete M.u[p]; delete M.h[p]; M.d[p] = d.t; if (p[0] === 'e' || p[0] === 'p') M.g[p] = d.g; }
    const done = () => { this._cLock = false; this.saveNow(); if (this._cAgain) { this._cAgain = false; this.cMerge(); } else { this.cFlushSoon(300); this.bakSoon(); } };
    if (!n) { if (this.state.firstRun) this.setState({ firstRun:false }); this.cSet(this._cw ? 'save' : 'ok', this._cw ? null : { cloudAt:Date.now() }); return done(); }
    this._cLock = true;
    this.setState(Object.assign(this.cApply(ch), { firstRun:false, cloud:'ok', cloudAt:Date.now() }), done);
  }
  /* 把合并结果放回 state：ch 是 路径 → 新值（undefined = 删掉） */
  cApply(ch){
    const S = this.state, M = this._cm, o = {}, by = {}, rank = {}; let k0 = 0;
    this._cq.slice().sort((a, b) => a.id < b.id ? -1 : 1).forEach(d => (d.data.o || []).forEach(p => { if (!(p in rank)) rank[p] = k0++; }));
    for (const p in ch) (by[p.slice(0, 2)] = by[p.slice(0, 2)] || []).push(p);
    for (const k in this.CL) { const ps = by[this.CL[k] + '/']; if (!ps) continue;
      const left = {}, out = []; ps.forEach(p => { left[p] = 1; });
      this.cRows(S, k).forEach(([p, r]) => { if (!left[p]) out.push(r); else { delete left[p]; if (ch[p] !== undefined) out.push(ch[p]); } });
      Object.keys(left).filter(p => ch[p] !== undefined).sort((a, b) => (p => p in rank ? rank[p] : 1e9)(a) - (p => p in rank ? rank[p] : 1e9)(b)).forEach(p => out.push(ch[p]));
      o[k] = out; }
    (by['s/'] || []).forEach(p => { if (ch[p] !== undefined) o[p.slice(2)] = ch[p]; });
    if (by['h/']) {
      const H = Object.assign({}, S.hist, { [S.month]:this.snapPlan(S) });
      by['h/'].forEach(p => { const [, m, l] = p.split('/'), b = H[m] = Object.assign({}, H[m]); if (ch[p] === undefined) delete b[l]; else b[l] = ch[p]; });
      /* 没真正改过的月份丢掉，等翻到时按最新的规划重新延续 */
      Object.keys(H).forEach(m => { if (!this.CP.some(l => M.u['h/' + m + '/' + l])) delete H[m]; });
      const ms = Object.keys(H).sort();
      ms.forEach((m, i) => this.CP.forEach(l => { if (H[m][l]) return; const q = ms.slice(0, i).reverse().find(x => H[x][l]); H[m][l] = q ? this.cClone(H[q][l]) : []; }));
      const own = !!H[S.month], src = own ? S.month : ms.filter(m => m < S.month).pop() || ms.filter(m => m > S.month)[0], b = this.clonePlan(src ? H[src] : {});
      Object.assign(o, { hist:H, fixed:b.fixed, plans:b.plans, lumps:b.lumps, carryFrom:own || !src ? null : src });
    }
    return o;
  }
  cFlushSoon(ms){ if (!this._cc || !this._cready) return; clearTimeout(this._cft); this._cft = setTimeout(() => this.cFlush(), ms == null ? 1200 : ms); }
  async cFlush(){
    if (this._cw || !this._cc || !this._cready || this._cLock) return;
    this.cStamp(); if (!this.cDirty().length) return;
    this._cw = true; this.cSet('save');
    try {
      for (let i = 0; i < 500; i++) {
        this.cStamp(); const g = this.cDirty()[0]; if (!g) break;
        const doc = this.cDoc(g), none = !Object.keys(doc.u).length && !Object.keys(doc.d).length, ref = this._cc.doc(g);
        await Promise.race([none ? ref.delete() : ref.set(doc), new Promise((_, no) => setTimeout(() => no({ code:'unavailable' }), 30000))]);
        if (none) delete this._cr[g]; else this._cr[g] = { u:doc.u, d:doc.d };
      }
      this._ct = this._cx = 0; this.cSet('ok', { cloudAt:Date.now() }); this.bakSoon();
    } catch (e) {
      const c = (e || {}).code || 'unavailable';
      /* 另一台设备刚提交过：gh.js 已经把新的读回来合并了，马上再提交一次 */
      if (c === 'conflict' && (this._cx = (this._cx || 0) + 1) < 8) { this._cw = false; this.cMetaSave(); clearTimeout(this._cft); this._cft = setTimeout(() => this.cFlush(), 400 + Math.random() * 1200); return; }
      const hard = ['quota_exceeded','invalid_argument','revoked','not_granted','capability_disabled','capability_removed'].indexOf(c) >= 0;
      this.cSet(hard ? 'err' : 'offline');
      if (!hard) { this._ct = Math.min(6, (this._ct || 0) + 1); clearTimeout(this._cft); this._cft = setTimeout(() => this.cFlush(), Math.min(90000, 4000 * Math.pow(2, this._ct - 1))); }
    }
    this._cw = false; this.cMetaSave();
  }
  cloudNow(){ if (!this._cc) return this.cloudInit(); if (!this._cready || this.state.cloud === 'err') this.cSub(); this._ct = 0; this.cFlushSoon(0); if (this.state.cloud === 'ok') this.cSet('ok', { cloudAt:Date.now() }); }
  /* 网页版第一次在一台设备上打开：先空着等云端，不放示例数据 */
  blank(){ return Object.assign(this.defaults(), { firstRun:true, tab:'dash', incomes:[], fixed:[], plans:[], lumps:[], projects:[], entries:[], pays:[], accts:[], goals:[], mv:[], invWd:[], recons:[], swaps:[], fxCustom:[] }); }

  /* =====================================================================
     自动备份。
     - 只有两个文件，都是新的盖掉旧的，不会越存越多：backup/week.json 每周一份，没有改动就不重复存；backup/before.json 是清空、导入、恢复之前的那一份
     - 格式和「导出」一样，直接拿来导入也行；backup/index.json 记着两份各是什么时候存的
     ===================================================================== */
  BQK = 'truenet_bak_queue' + this.TAIL;
  bakWait(p){ return Promise.race([p, new Promise((_, no) => setTimeout(() => no({ code:'unavailable' }), 60000))]); }
  /* 内容指纹：直接用云同步给每条路径算好的那份 */
  bakSig(){ this.cStamp(); const h = this._cm.h; return this.cHash(Object.keys(h).sort().map(p => p + h[p]).join()); }
  bakText(){ const s = this.snapshot(), o = { v:2, month:s.month }; Object.keys(this.CL).concat(this.CS, this.CP, ['hist']).forEach(k => { if (s[k] !== undefined) o[k] = s[k]; }); return JSON.stringify(o, null, 1); }
  /* 把当下这份排进队列：先留在本机，连得上就传，传完才从队列里去掉。账本是空的就不存，免得把有内容的盖掉 */
  bakAdd(why){
    const S = this.state; if (!this._cm || !['entries','pays','incomes','fixed','plans','projects'].some(k => (S[k] || []).length)) return false;
    const at = Date.now(), slot = why === 'week' ? 'week' : 'before';
    this._bq = (this._bq || []).filter(q => q.slot !== slot).concat({ slot, uid:this._cm.uid, m:{ at, why, n:S.entries.length, p:(S.pays || []).length, h:this.bakSig() }, text:this.bakText() });
    this.bakKeep(); this.bakFlush(); return true;
  }
  bakKeep(){ try { if (this._bq.length) localStorage.setItem(this.BQK, JSON.stringify(this._bq)); else localStorage.removeItem(this.BQK); } catch (err) {} }
  bakInit(){ try { this._bq = JSON.parse(localStorage.getItem(this.BQK) || '[]') || []; } catch (err) { this._bq = []; } }
  bakSoon(){ if (!this._cready) return; clearTimeout(this._bst); this._bst = setTimeout(() => { this.bakFlush(); this.bakWeek(); }, 4000); }
  async bakFlush(){
    if (this._bw || !this._cc || !this._cready || !(this._bq || []).length) return;
    this._bw = true; let bad = false;
    try {
      while (this._bq.length) { const q = this._bq[0]; if (!q.uid || q.uid === this._cm.uid) await this.bakWait(this._cdb.backup.put(q.slot, q.m, q.text)); this._bq = this._bq.filter(x => x !== q); this.bakKeep(); }
      this._bt = 0; await this.bakLoad();
    } catch (err) { bad = true; this._bt = Math.min(6, (this._bt || 0) + 1); clearTimeout(this._brt); this._brt = setTimeout(() => this.bakFlush(), 15000 * Math.pow(2, this._bt - 1)); }
    this._bw = false; if (!bad && this._bq.length) this.bakFlush();
  }
  async bakLoad(){ const l = await this.bakWait(this._cdb.backup.list()); this.setState({ baks:l.sort((a, b) => b.at - a.at) }); return l; }
  async bakWeek(){
    if (this._bchk || !this._cc || !this._cready || this._cLock || this.state.firstRun || Date.now() < (this._bdue || 0)) return;
    this._bchk = true;
    try {
      const due = async () => { const w = (await this.bakLoad()).find(m => m.id === 'week'); this._bdue = w ? w.at + 7 * 864e5 : 0; return Date.now() >= this._bdue && !(w && w.h === this.bakSig()); };
      /* 手机和电脑同时开着时错开几秒再看一眼，另一边刚存过就不用存了 */
      if (await due()) { await new Promise(r => setTimeout(r, Math.random() * 6000)); if (await due() && this.bakAdd('week')) this._bdue = Date.now() + 7 * 864e5; }
    } catch (err) {}
    this._bchk = false;
  }
  syncShow(){ this.setState({ syncOpen:true, bakMsg:'', bakArm:null }); if (this._cready) this.bakLoad().catch(() => {}); }
  bakWhen(at){ const d = new Date(at), y = d.getFullYear(); return (y !== new Date().getFullYear() ? y + '/' : '') + (d.getMonth() + 1) + '/' + d.getDate() + ' ' + d.toTimeString().slice(0, 5); }
  bakTap(id){
    clearTimeout(this._bat); if (this.state.bakBusy) return;
    if (this.state.bakArm !== id) { this.setState({ bakArm:id, bakMsg:'' }); this._bat = setTimeout(() => this.setState({ bakArm:null }), 3500); } else this.bakRestore(id);
  }
  /* 整个回到那一份的样子：那之后加的会去掉，删的会回来。先把要恢复的整份读进来，再把现在这份存到 before，恢复错了还能换回来 */
  async bakRestore(id){
    const T = this.makeT(this.state.lang === 'en'); this.setState({ bakBusy:id, bakArm:null, bakMsg:'' });
    try {
      const m = (await this.bakLoad()).find(x => x.id === id), r = JSON.parse(await this.bakWait(this._cdb.backup.get(id))); if (!m || !r || r.v !== 2 || !Array.isArray(r.entries)) throw 0;
      this.saveFlush(); this.bakAdd('restore');
      const S = this.state, B = this.blank(), o = {}, H = Object.assign({}, r.hist), ms = Object.keys(H).filter(k => H[k]).sort();
      Object.keys(this.CL).forEach(k => { o[k] = Array.isArray(r[k]) ? r[k] : []; });
      this.CS.forEach(k => { if (r[k] !== undefined) o[k] = r[k]; else if (S[k] !== undefined) o[k] = B[k]; });
      const own = !!H[S.month], src = own ? S.month : ms.filter(k => k < S.month).pop() || ms[0], b = this.clonePlan(src ? H[src] : {});
      this.setState(Object.assign(o, { hist:H, fixed:b.fixed, plans:b.plans, lumps:b.lumps, carryFrom:own || !src ? null : src, selDay:null, selCat:null, firstRun:false, bakBusy:null, bakBad:false, bakMsg:T.bakDone + this.bakWhen(m.at) }), () => this.saveNow());
    } catch (err) { this.setState({ bakBusy:null, bakBad:true, bakMsg:T.bakErr }); this.bakLoad().catch(() => {}); }
  }
  nameGo(){ this.setState({ nameEd:true, nameDraft:this.state.appName || 'Truenet' }, () => { const el = document.getElementById('tn-name'); if (el) { el.focus(); el.select(); } }); }
  nameSet(keep){ if (!this.state.nameEd) return; const v = (this.state.nameDraft || '').trim().slice(0, 30); this.setState(Object.assign({ nameEd:false }, keep ? { appName:v === 'Truenet' ? '' : v } : {})); }

  /* =====================================================================
     手机版。数据、计算、保存和电脑版完全共用，这里只负责窄屏的界面状态和展示。
     - state.mob：是否窄屏（见 mqStr）；mTab：当前页；mSheet：弹层栈（最后一个在最上面）
     - m 开头的 state 都是临时界面状态，不保存（见 snapshot 的黑名单）
     - 模板里 class 以 m- 开头的样式在 <style> 的「手机版」一段
     ===================================================================== */
  mqStr(){ return '(max-width:600px), (pointer:coarse) and (max-width:820px), (pointer:coarse) and (max-height:500px)'; }
  isMob(){ try { return window.matchMedia(this.mqStr()).matches; } catch (err) { return false; } }
  mobInit(){
    const mq = window.matchMedia ? window.matchMedia(this.mqStr()) : null;
    /* 窗口拉窄 / 拉宽时切换版本，停在同一页、同一个月 */
    this._onMq = () => { const v = !!(mq && mq.matches), S = this.state; if (v === !!S.mob) return; this._mobMk = this.ym(new Date());
      this.setState(Object.assign({ mob:v, mSheet:null }, v ? { mTab:S.tab || 'dash' } : S.mTab && S.mTab !== 'add' ? { tab:S.mTab } : {})); };
    if (mq) { if (mq.addEventListener) mq.addEventListener('change', this._onMq); else mq.addListener(this._onMq); }
    if (this.state.mob) this.mobToday();
    /* 切到后台前立刻存盘；切回来时刷新「今天」 */
    this._onVis = () => { if (document.visibilityState === "hidden") this.saveFlush(); else { if (this.state.mob) this.mobToday(); this._noSave = true; this.forceUpdate(); this.bakSoon(); } };
    this._onHide = () => this.saveFlush();
    document.addEventListener('visibilitychange', this._onVis);
    window.addEventListener('pagehide', this._onHide);
    /* 接了键盘时，记一笔页可以直接敲数字 */
    this._mKeyD = ev => {
      if (!this.state.mob || (this.state.mTab || 'add') !== 'add' || (this.state.mSheet || []).length || ev.metaKey || ev.ctrlKey || ev.altKey) return;
      const t = ev.target; if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
      const k = { '*':'×', x:'×', '/':'÷', '-':'−', Backspace:'⌫' }[ev.key] || ev.key;
      if (ev.key === 'Enter') { if (t && t.tagName === 'BUTTON') return; ev.preventDefault(); this.mAdd(); }
      else if (/^[0-9.+−×÷⌫]$/.test(k)) { ev.preventDefault(); this.mKey(k); }
    };
    window.addEventListener('keydown', this._mKeyD);
    this._mqOff = () => { if (mq) { if (mq.removeEventListener) mq.removeEventListener('change', this._onMq); else mq.removeListener(this._onMq); }
      document.removeEventListener('visibilitychange', this._onVis); window.removeEventListener('pagehide', this._onHide); window.removeEventListener('keydown', this._mKeyD); };
  }
  /* 手机版打开时（以及跨到新的一个月后）回到当前月份；自己翻到别的月份不会被拉回来 */
  mobToday(){ const cur = this.ym(new Date()); if (this._mobMk === cur) return; this._mobMk = cur;
    const d = this.monIdx(cur) - this.monIdx(this.state.month); if (d) this.goMonth(d); }
  mRoot(){ return document.getElementById('tn-root'); }
  mGo(t){
    const el = this.mRoot(), cur = this.state.mTab || 'add'; this._scr = this._scr || {};
    if (t === cur) { if (el) el.scrollTo({ top:0, behavior:'smooth' }); return; }
    if (el) this._scr[cur] = el.scrollTop;
    this.setState({ mTab:t, mSheet:null, selCat:null, selRange:null, statPop:null, mToast:null }, () => { const e2 = this.mRoot(); if (e2) e2.scrollTop = this._scr[t] || 0; });
  }
  mOpenS(o){ this.setState(s => ({ mSheet:(s.mSheet || []).concat(o), mArm:null, mQ:'' }), () => { const b = document.getElementById('m-sb'); if (b) b.scrollTop = 0; }); }
  /* 关弹层；新建后什么都没填的那一行顺手删掉。关掉一笔到账就是记完了，这时候才放动画 */
  mClose(all){
    const P = (this.state.mSheet || []).slice(all ? 0 : -1).filter(x => x.k === 'pay');
    this.setState(s => {
      const st = s.mSheet || [], shut = all ? st : st.slice(-1), left = all ? [] : st.slice(0, -1), o = { mSheet:left.length ? left : null, mArm:null, mQ:'' };
      shut.forEach(x => {
        if (x.k === 'srch') { o.sq = ''; o.srOpen = false; }
        if (x.k === 'inv') o.invForm = null;
        if (x.k === 'rc') { o.rcDraft = null; o.rcDelArm = null; }
        const l = { pay:'pays', acct:'accts', fix:'fixed', plan:'plans', sb1:'subscr' }[x.k];
        if (!x.fresh || !l) return;
        const r = (s[l] || []).find(q => q.id === x.id);
        if (r && !this.n(r.total) && this.sbBlank(r)) o[l] = (o[l] || s[l]).filter(q => q.id !== x.id);
      });
      Object.keys(this.FWD).forEach(l => { if (o[l]) Object.assign(o, this.fwd(o.hist ? Object.assign({}, s, { hist:o.hist }) : s, l, o[l])); });
      return o;
    }, () => P.forEach(x => this.payFx(x.id)));
  }
  mDrag(ev, ph){
    const el = document.getElementById('m-sheet'), p = (ev.touches && ev.touches[0]) || (ev.changedTouches && ev.changedTouches[0]); if (!el || !p) return;
    if (ph === 0) { this._dy = p.clientY; this._dt = Date.now(); el.style.transition = 'none'; return; }
    const d = p.clientY - this._dy;
    if (ph === 1) { el.style.transform = 'translateY(' + Math.max(0, d) + 'px)'; return; }
    el.style.transition = 'transform .16s ease-out';
    if (d > 110 || (d > 40 && Date.now() - this._dt < 220)) { el.style.transform = 'translateY(100%)'; setTimeout(() => { this.mClose(); el.style.transform = ''; el.style.transition = ''; }, 150); }
    else el.style.transform = '';
  }
  mNew(list, k, row){
    const id = this.uid();
    this.setState(s => { const l = (Array.isArray(s[list]) ? s[list] : []).concat(Object.assign({ id }, row(s)));
      return Object.assign({ [list]:l, mSheet:(s.mSheet || []).concat({ k, id, fresh:true }), mArm:null }, this.PLANL[list] ? { carryFrom:null } : {}, this.FWD[list] ? this.fwd(s, list, l) : {}); });
  }
  mKey(k){
    const next = x => {
      const op = c => !!c && '+−×÷'.indexOf(c) >= 0, last = x.slice(-1), num = x.split(/[+−×÷]/).pop();
      if (k === '⌫') return x.slice(0, -1);
      if (x.length >= 24) return x;
      if (op(k)) return !x ? (k === '−' ? '−' : x) : x === '−' ? x : (op(last) || last === '.' ? x.slice(0, -1) : x) + k;
      if (k === '.') return num.indexOf('.') >= 0 ? x : x + (num ? '.' : '0.');
      if (/\.\d\d$/.test(num)) return x;
      return (num === '0' ? x.slice(0, -1) : x) + k; };
    this.setState(s => ({ mAmt:next(s.mAmt || ''), mToast:null }));
  }
  mEnvCur(date){
    const S = this.state, ap = this.autoProj(date), q = S.qEnv, pj = this.pjParse(q || '');
    const ok = q && (q === 'other' || this.rpId(q) != null || (pj ? (S.projects || []).some(p => p.id === pj.pid && !p.closed) : q.indexOf('fix:') === 0 ? S.fixed.concat(this.bookAt(S, this.qBmOf(date)).fixed || []).some(r => 'fix:' + r.id === q) : !!(S.plans.find(r => r.id === q) || this.histPlan(q))));
    return ok ? this.rpKey(q) : ap ? this.pjKey(ap.id) : this.mTop();
  }
  /* 近 60 天记得最多的本月信封 */
  mTop(){ const S = this.state, since = this.isoLocal(new Date(Date.now() - 60 * 864e5)), c = {}; S.entries.forEach(e => { if ((e.date || '') >= since) c[e.env] = (c[e.env] || 0) + 1; });
    const r = S.plans.filter(x => x.cat !== 'repay').sort((a, b) => (c[b.id] || 0) - (c[a.id] || 0))[0]; return r ? r.id : 'other'; }
  mChipShow(){ setTimeout(() => { const c = document.querySelector('.m-chips .on'); if (c) c.scrollIntoView({ inline:'center', block:'nearest' }); }, 60); }
  mAdd(){
    const S = this.state, v = this.calcEval(String(S.mAmt || '').replace(/[+−×÷.]+$/, '')); if (!v) return;
    const date = S.mDate || this.isoLocal(), c = S.qCur || this.curNew(S, 'entries'), en = this.withBm(this.withCur({ id:this.uid(), date, amount:v, env:this.optId(this.mEnvCur(date), this.qBmOf(date)), note:String(S.qNote || '').trim() }, c), this.qBmOf(date));
    if (S.mImp) en.imp = true;
    if (S.mImp) this.fxImp(en); else this.fxCheckSpend(en);
    clearTimeout(this._mtT); this._mtT = setTimeout(() => this.setState({ mToast:null }), 7000);
    this.setState(s => Object.assign({ entries:s.entries.concat(en), mAmt:'', qNote:'', mImp:false, mDate:null, qBm:null, mToast:{ id:en.id } }, this.rpTo(en) == null ? {} : { qEnv:null }, this.cvSee(s, c)), () => { this.goEntry(en); this.mChipShow(); });
  }

  mobVals(V){
    const S = this.state;
    if (!S.mob) return { isM:false, isD:true };
    const X = V.$x, F = X.F, L = X.L, E = X.E, T = V.t, n = v => this.n(v), envName = X.envName, envOf = X.envOf, canon = X.canon;
    const tab = S.mTab || 'add', stack = S.mSheet || [], PJ = S.projects || [];
    const open = o => () => this.mOpenS(o), sw = on => 'm-sw' + (on ? ' on' : ''), chip = (on, x) => 'm-chip' + (x || '') + (on ? ' on' : '');
    const col = k => X.envColor[k] || X.envColor[canon(k)] || 'var(--tx3)', md = d => (d || '').slice(5).replace('-', '/');
    const WK = E ? ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'] : ['周日','周一','周二','周三','周四','周五','周六'];
    const wk = d => WK[new Date(d + 'T00:00:00').getDay()] || '';
    const today = this.isoLocal();
    const m = {
      title:{ add:T.addEntryBtn, dash:L('仪表盘','Dashboard'), income:L('收入与到手','Income'), plan:L('支出规划','Planning'), ledger:L('记账','Ledger') }[tab],
      isAdd:tab === 'add', isIncome:tab === 'income', isPlan:tab === 'plan', isLedger:tab === 'ledger',
      showMon:tab === 'dash' || (tab === 'income' && V.isPay) || (tab === 'plan' && S.mPl !== 'ov') || (tab === 'ledger' && S.mLed !== 'ax'),
      onMonth:e => { const v = e.target.value; if (/^\d{4}-\d{2}$/.test(v)) { const d = this.monIdx(v) - this.monIdx(S.month); if (d) this.goMonth(d); } },
      moreCls:'m-ic' + (V.cloudBad ? ' bad' : ''), openMore:open({ k:'more' }), openSrch:() => { this.setState({ flowView:'list', selCat:null }); this.mOpenS({ k:'srch' }); },
      openRc:() => { this.setState({ rcDraft:{ date:today, real:'', note:'' }, rcDelArm:null }); this.mOpenS({ k:'rc' }); },
      openSw:() => { this.setState({ swDraft:null, swArm:null }); this.mOpenS({ k:'sw' }); }, openFlt:open({ k:'flt' }), openInv:open({ k:'inv' }), openOb:open({ k:'ob' }), openCharts:open({ k:'charts' }),
      tabs:[['dash', L('仪表盘','Dash'), 'M4.5 4.5h6v6h-6z M13.5 4.5h6v6h-6z M4.5 13.5h6v6h-6z M13.5 13.5h6v6h-6z'], ['income', L('收入','Income'), 'M12 4v10 M8 10.5l4 4 4-4 M4.5 15.5v4h15v-4'], ['add', T.addEntryBtn, ''],
        ['plan', L('规划','Plan'), 'M4.5 7.5h9 M17.5 7.5h2 M15.5 5v5 M4.5 16.5h3 M11.5 16.5h8 M9.5 14v5'], ['ledger', L('记账','Ledger'), 'M5 6h14v14H5z M5 10.5h14 M9 3.5v4.5 M15 3.5v4.5']]
        .map(([id, label, d]) => ({ label, d, plus:id === 'add', cls:'m-tab' + (id === tab ? ' on' : ''), cur:id === tab ? 'page' : undefined, go:() => this.mGo(id) }))
    };

    /* ---------- 记一笔 ---------- */
    if (tab === 'add') {
      const date = S.mDate || today, env = this.mEnvCur(date), x = S.mAmt || '', ex = x.replace(/[+−×÷.]+$/, ''), val = this.calcEval(ex), hasOp = /.[+−×÷]/.test(ex);
      const pj = this.pjParse(env), P0 = pj && PJ.find(p => p.id === pj.pid), sb = P0 && pj.sid ? (P0.subs || []).find(b => b.id === pj.sid) : null;
      const inM = this.qBmOf(date), shift = inM !== date.slice(0, 7), bk = this.bookAt(S, inM);   /* 算在哪个月，剩多少就看哪个月的 */
      const ke = this.ekAt(env, inM), inQ = pj ? [] : S.entries.filter(e => this.bmOf(e) === inM && canon(this.ek(e)) === canon(ke)), qSum = f => inQ.reduce((a, e) => a + f(e), 0), paid = qSum(e => this.paidV(e));
      const nb = x => x.replace(/ /g, '\u00a0'), left = v => nb(v < -0.005 ? L('超 ','over ') + F(-v) : L('剩 ','left ') + F(v));   /* 要换行时金额不拆开 */
      let hint = X.envNmAt(env, inM);
      if (P0) { const lim = sb ? n(sb.amount) : n(P0.budget), k = sb ? P0.id + '|' + sb.id : P0.id, u = (sb ? X.pjSubUsed : X.pjUsed)[k] || 0, h = (sb ? X.pjSubHold : X.pjHold)[k] || 0; if (lim > 0) hint += ' · ' + left(this.remOf(lim, false, u, 0, h)); }
      else if (this.rpLoan(env)) { const q0 = this.rpLoan(env); hint += ' · ' + nb(L('待还 ','due ') + this.fC(this.dueO(q0), this.cs(q0))); }
      else if (env.indexOf('fix:') === 0) { const r = (bk.fixed || []).find(q => 'fix:' + q.id === env); if (r) hint += ' · ' + nb(L('已记 ','logged ') + F(paid) + ' / ' + F(this.fixAmt(r, inM))); }
      else { const r = bk.plans.find(q => canon(q.id) === canon(ke)), lim = r ? this.pAmt(r, inM) : 0; if (lim > 0) hint += ' · ' + left(this.remOf(lim, r.once || r.cat === 'repay', qSum(e => n(e.amount)), paid, qSum(e => this.rbHold(e)))); }
      /* 常用分类：近 60 天记得多的排前面，本月信封补在后面，最多 8 个 */
      const since = this.isoLocal(new Date(Date.now() - 60 * 864e5)), cnt = {};
      S.entries.forEach(e => { if ((e.date || '') >= since) { const k = this.pjParse(e.env || '') ? e.env : canon(e.env || 'other'); cnt[k] = (cnt[k] || 0) + 1; } });
      const planK = bk.plans.map(r => r.id), cand = X.optsAt(inM).raw.filter(o => !o.h && !o.rp && this.rpId(o.id) == null).map((o, i) => ({ id:o.id, i, c:cnt[o.id] || cnt[canon(o.id)] || 0, p:planK.indexOf(o.id) >= 0 }));
      let ids = cand.filter(o => o.c || o.p).sort((a, b) => b.c - a.c || (b.p - a.p) || a.i - b.i).map(o => o.id);
      if (ids.indexOf(env) < 0) ids.unshift(env);
      if (ids.indexOf(env) >= 8) ids = [env].concat(ids.filter(k => k !== env));
      m.q = {
        date, dateL:(date === today ? L('今天','Today') + ' · ' : date === this.isoLocal(new Date(Date.now() - 864e5)) ? L('昨天','Yesterday') + ' · ' : '') + md(date),
        onDate:e => { const v = e.target.value; this.setState({ mDate:v && v !== today ? v : null }); },
        bmOn:shift, bm:inM, bmL:this.bmL(inM, date), bmOpts:this.bmOpts(date), onBm:e => this.setState({ qBm:e.target.value }),   /* 平时在「全部」里选，选了别的月份才在这里露出来 */
        show:x ? x.replace(/\d+/g, (d, i) => x[i - 1] === '.' ? d : d.replace(/\B(?=(\d{3})+$)/g, ',')) : '0',
        amtCls:'m-amt' + (x ? '' : ' z') + (x.length > 14 ? ' s2' : x.length > 9 ? ' s1' : ''),
        hint:hasOp && val != null ? '= ' + this.fC(val, this.SY[S.qCur || this.curNew(this._R || S, 'entries')]) : S.cloud === 'wait' && S.firstRun ? T.cWait : hint,
        chips:ids.slice(0, 8).map(k => ({ label:X.envNmAt(k, inM), color:col(k), on:k === env, cls:chip(k === env, this.pjParse(k) ? ' pj' : ''), pick:() => this.setState({ qEnv:k }) })),
        openPick:open({ k:'pick', to:'q' }),
        imp:!!S.mImp, impCls:'m-impb' + (S.mImp ? ' on' : ''), togImp:() => this.setState(s => ({ mImp:!s.mImp })),
        keys:['1','2','3','+','4','5','6','−','7','8','9','×','.','0','⌫','÷'].map(k => ({ tx:k === '⌫' ? '' : k, bk:k === '⌫', aria:k === '⌫' ? T.mBack : k, cls:'m-key' + ('+−×÷'.indexOf(k) >= 0 ? ' op' : k === '⌫' ? ' fn' : ''), on:() => this.mKey(k) })),
        goCls:'m-go' + (val ? '' : ' off'), add:() => this.mAdd()
      };
    }
    if (S.mToast) { const en = S.entries.find(e => e.id === S.mToast.id);
      m.toast = en ? { text:L('已记 ','Added ') + envOf(en) + ' ' + this.fR(en) + (en.date === today ? '' : ' · ' + md(en.date)) + (this.bmTx(en) ? ' · ' + this.bmTx(en) : ''),
        undo:() => { clearTimeout(this._mtT); this.setState(s => ({ entries:s.entries.filter(e => e.id !== en.id), mToast:null, mAmt:s.mAmt || String(this.og(en).amount).replace('-', '−'), qCur:this.curOf(en), qNote:s.qNote || en.note, qEnv:en.env, mDate:en.date === today ? null : en.date, qBm:en.bm || null })); } } : null; }

    /* ---------- 收入与到手 ---------- */
    if (tab === 'income') {
      const inM = q => (q.date || '').slice(0, 7) === S.month, by = (a, b) => (b.date || '').localeCompare(a.date || '');
      const TY = this.payTypeList(), tyL = k => (TY.find(r => r[0] === k) || [0, ''])[1];
      const ps = (S.pays || []).filter(inM), pt = S.pretax || {}, u = pt.mode === 'amt' ? '' : '%', pv = v => (u ? n(v) + '%' : F(n(v)));
      const stName = (V.stateList.find(s => s.id === S.stateId) || {}).name || '', hid = k => (S.hid || {})[k];
      m.inc = {
        c1:V.isPay ? 'on' : '', c2:V.isCalc ? 'on' : '', cnt:ps.length ? ps.length + L(' 笔',' items') : '',
        pays:ps.slice().sort(by).map(q => { const due = q.type === 'loan' || q.type === 'refund' ? this.dueO(q) : 0;
          return { d:md(q.date), name:q.name || tyL(q.type) || L('到账','Pay'), sub:[q.name ? tyL(q.type) : '', due > 0.005 ? (q.type === 'loan' ? L('待还 ','due ') : L('未关联 ','unlinked ')) + this.fC(due, this.cs(q)) : ''].filter(Boolean).join(' · '),
            subStyle:due > 0.005 ? 'color:var(--amber)' : '', amt:this.fR(q), tap:open({ k:'pay', id:q.id }) }; }),
        accts:(Array.isArray(S.accts) ? S.accts : []).filter(inM).slice().sort(by).map(a => ({ d:md(a.date), name:(V.acctKinds.find(k => k.id === (a.kind || 't401')) || {}).label || '', amt:this.fR(a), tap:open({ k:'acct', id:a.id }) })),
        addPay:() => this.mNew('pays', 'pay', s => this.withCur({ date:this.ym(new Date()) === s.month ? this.isoLocal() : s.month + '-15', name:'', amount:'' }, this.curNew(s, 'pays'))),
        addAcct:() => this.mNew('accts', 'acct', s => this.withCur({ date:this.ym(new Date()) === s.month ? this.isoLocal() : s.month + '-15', kind:'t401', amount:'' }, this.curNew(s, 'accts'))),
        six:(() => { let t = 0; for (let i = 0; i < 6; i++) { const k = this.shiftMonth(S.month, -i); (S.pays || []).forEach(q => { if ((q.date || '').slice(0, 7) === k) t += n(q.amount); }); } return F(t) + ' · ' + F(t / 6) + T.perMo; })(),
        sets:[
          { name:T.comp, sub:S.incomes.map(i => (i.name || L('未命名','Untitled')) + ' ' + F(this.incAmt(i))).join(' · ') + (V.raiseTag || ''), mark:'›', tap:open({ k:'comp' }) },
          hid('ret') ? { name:T.ret401, sub:'', mark:'＋', tap:() => this.hide('ret', false) } : { name:T.ret401, sub:'Traditional ' + pv(pt.t401) + ' · Roth ' + pv(pt.roth) + ' · match ' + n(pt.matchRate) + '% / ' + n(pt.matchCap) + '%', mark:'›', tap:open({ k:'ret' }) },
          hid('health') ? { name:T.healthT, sub:'', mark:'＋', tap:() => this.hide('health', false) } : { name:T.healthT, sub:[['HSA', n(pt.hsa) + n(pt.hsaEr)], ['FSA', n(pt.fsa) + n(pt.fsaDep)], [L('保费','Premium'), n(pt.prem)]].filter(r => r[1] > 0).map(r => r[0] + ' ' + F(r[1])).join(' · ') || '—', mark:'›', tap:open({ k:'health' }) },
          hid('espp') ? { name:T.esppT, sub:'', mark:'＋', tap:() => this.hide('espp', false) } : { name:T.esppT, sub:n(pt.espp) + '%', mark:'›', tap:open({ k:'espp' }) },
          { name:T.locT, sub:stName + ' · ' + (V.fileAs === 'single' ? '' : (V.fileAs === 'joint' ? L('已婚合报','Married, joint') : L('已婚分报','Married, separate')) + ' · ') + V.statusShort, mark:'›', tap:open({ k:'loc' }) } ],
        tbl:[[T.rowPkg, V.fPkg, V.fPkgM], [T.rowGross, V.fGross, V.fGrossM], [T.rowPretax, V.fPretax, V.fPretaxM]].concat(V.hasFsa ? [[T.rowFsa, V.fFsa, V.fFsaM]] : [],
          [[T.rowFed, V.fFed, V.fFedM], [T.rowState, V.fState, V.fStateM], [V.ficaLabel, V.fFica, V.fFicaM], [T.rowNetCash, V.fNetCash, V.fNetCashAvgM, 'font-weight:800;color:var(--green)']], V.marRows.map(r => [r.k, r.y, r.m, '', 'font-weight:700;color:' + r.col]))
          .map(r => ({ k:r[0], y:r[1], m:r[2], st:r[3] || '', vs:r[4] || r[3] || '' }))
      };
      if (V.calcCN) { const c = V.cn; m.inc.tbl = c.rows;
        m.inc.sets = [[T.cnPay, c.paySub, 'cnpay'], [T.cnSubT, c.subSub, 'cnsub'], [T.cnSiT, c.siSub, 'cnsi'], [T.cnDedT, c.dedSub, 'cnded'], [T.locT, c.locSub, 'loc']].map(r => ({ name:r[0], sub:r[1], mark:'›', tap:open({ k:r[2] }) })); }
      const rgNew = id => this.mOpenS({ k:'rg', id, fresh:true });
      Object.assign(m.inc, { tbl:m.inc.tbl.concat({ k:V.calcCN ? V.cn.effL : T.rowEff, y:V.fEff, m:'', st:'font-weight:700', vs:'font-weight:800' }), scOpen:open({ k:'sc' }),
        rg:(V.rg ? V.rg.rows : []).map(r => Object.assign({}, r, { tap:open({ k:'rg', id:r.id }) })), rgAddS:() => V.rg.addSpend(rgNew), rgAddI:() => V.rg.addInvest(rgNew) });
    }

    /* ---------- 支出规划 ---------- */
    if (tab === 'plan') {
      const cur = ['pj', 'ov'].indexOf(S.mPl) >= 0 ? S.mPl : 'mon', B = X.bud, tot = Math.max(B.net, B.fixed + B.spend + B.repay + B.save + B.invest, 1), CATL = { spend:T.catSpend, save:T.catSave, invest:T.catInvest, repay:T.catRepay };
      m.pl = { mon:cur === 'mon', pj:cur === 'pj', ov:cur === 'ov',
        segs:[['mon', T.mThisMon], ['pj', T.mPlPj], ['ov', T.mPlOv]].map(([k, label]) => ({ label, cls:k === cur ? 'on' : '', on:() => this.setState({ mPl:k }, () => { const e = this.mRoot(); if (e) e.scrollTop = 0; }) })) };
      if (cur === 'mon') Object.assign(m.pl, {
        split:[[T.mFix, B.fixed, 'var(--amber)'], [T.catSpend, B.spend, 'var(--violet)'], [T.catRepay, B.repay, this.CAT.repay], [T.catSave, B.save, 'var(--cyan)'], [T.catInvest, B.invest, 'var(--green)'], [B.rem < 0 ? L('超配','Over') : T.left, Math.abs(B.rem), B.rem < 0 ? 'var(--red)' : 'var(--lineH)']]
          .filter(r => r[1] > 0.5).map(r => ({ name:r[0], v:F(r[1]), color:r[2], st:'width:' + (B.rem < 0 && r[0] === L('超配','Over') ? 0 : r[1] / tot * 100).toFixed(2) + '%;background:' + r[2] })),
        fixed:V.fixed.map(r => { const s0 = S.fixed.find(q => q.id === r.id) || {}; return { id:r.id, name:r.name || L('未命名','Untitled'), sub:r.termLabel || '', amt:F(this.fixMonthly(s0)), used:/\d/.test(r.usedLabel) ? L('已记 ','logged ') + r.usedLabel : r.usedLabel, usedStyle:r.usedStyle, tap:open({ k:'fix', id:r.id }) }; }),
        fixDone:V.fixDoneRows.map(d => Object.assign({}, d, { tap:open({ k:'fixx', id:d.id }) })),
        addFixed:() => this.mNew('fixed', 'fix', s => ({ name:'', amount:'', from:s.month })), openSb:open({ k:'sb' }),
        envs:V.plans.map(r => ({ id:r.id, name:r.cat === 'repay' ? this.rowNm(r) : r.name || L('未命名','Untitled'), color:this.CAT[r.cat] || 'var(--violet)', sub:(CATL[r.cat] || CATL.spend) + (r.done || r.loanLeft ? ' · ' + (r.done || r.loanLeft) : r.once ? ' · ' + T.mOnce : ''), amt:r.done ? '—' : F(r.use), tap:open({ k:'plan', id:r.id }) })),
        addPlan:() => this.mNew('plans', 'plan', () => ({ name:'', amount:'', cat:'spend' })),
        openMerge:() => { this.setState({ mergeOpen:true }); this.mOpenS({ k:'merge' }); } });
      if (cur === 'ov') m.pl.views = V.yrViewOpts.map((r, i) => Object.assign({}, r, { label:L(r.label, ['Where it goes', 'Wealth added'][i]) }));
      if (cur === 'pj') Object.assign(m.pl, {
        projs:V.pjCards.map(p => Object.assign({}, p, { name:p.name || L('未命名','Untitled'), range:md(p.start) + (p.end ? ' – ' + md(p.end) : ''), tap:open({ k:'pj', id:p.id }) })),
        pjDone:V.pjDone.map(p => Object.assign({}, p, { tap:open({ k:'pjx', id:p.id }) })),
        goals:V.goals.map(g => Object.assign({}, g, { nameL:g.name || L('未命名','Untitled'), tap:open({ k:'goal', id:g.id }) })),
        lumps:V.lumpPools.map(p => { const i = S.incomes.find(q => q.id === p.id) || {}; return Object.assign({}, p, { nameL:i.name || T.mLump, whenL:(p.when || '').replace('-', '/') + (i.rep === 'yr' ? ' · ' + T.mYearly : ''), tap:open({ k:'lump', id:p.id }) }); }) });
    }

    /* ---------- 记账 ---------- */
    const rowOf = e => ({ d:md(e.date), name:envOf(e), note:[this.bmTx(e), e.note].filter(Boolean).join(' · '), amt:this.fR(e), imp:!!e.imp, bm:this.bmTx(e), rbTx:this.rbTx(e), amtSt:this.rb0(e), rbCls:'m-rs ' + (this.og(e).rbOn ? 'y' : 'w'), cls:'m-row', color:col(e.env || 'other'), tap:open({ k:'ent', id:e.id }) });
    const byDate = list => list.map((e, i) => ({ e, i })).sort((A, B) => (B.e.date || '').localeCompare(A.e.date || '') || B.i - A.i).map(q => q.e);
    if (tab === 'ledger') {
      const ax = S.mLed === 'ax', mo = S.mOpen || {}, cal = V.isFlowChart;
      const pop = [V.popOut, V.popIn, V.popNet].find(p => p.open);
      m.led = { mon:!ax, ax,
        segs:[[false, T.mThisMon], [true, T.mAcross]].map(([k, label]) => ({ label, cls:k === ax ? 'on' : '', on:() => this.setState({ mLed:k ? 'ax' : 'mon', statPop:null }, () => { const e = this.mRoot(); if (e) e.scrollTop = 0; }) })),
        fltCls:'m-btn' + (/--blue/.test(V.fltBtnStyle) ? ' on' : '') };
      if (!ax) {
        /* 这个月花出去但算在别的月份的也列着，淡一些；日历按真花钱那天 */
        const days = [], one = e => Object.assign(rowOf(e), this.bmOf(e) === S.month ? {} : { cls:'m-row dim' });
        byDate(cal ? X.dayEntries.filter(e => S.selDay && parseInt((e.date || '').slice(8), 10) === S.selDay) : X.monthRows).forEach(e => { const g = days[days.length - 1]; if (g && g.k === e.date) { g.t += n(e.amount); g.rows.push(one(e)); } else days.push({ k:e.date, t:n(e.amount), rows:[one(e)] }); });
        const mx = Math.max(1, ...X.dayTot), togO = k => () => this.setState(s => ({ mOpen:Object.assign({}, s.mOpen, { [k]:!(s.mOpen || {})[k] }) }));
        const K = v => v >= 1000 ? (v / 1000).toFixed(v >= 9950 ? 0 : 1) + 'k' : String(Math.round(v));
        Object.assign(m.led, {
          outSub:V.usePct + L(' 规划',' of plan'), netSub:'', dayL:X.dayNow + ' / ' + X.days + L(' 天',' days'),
          pop:pop ? pop.rows.filter(r => r.v !== '') : null, inSwap:V.inViewEst ? L('看实收','Show actual') : L('看测算','Show estimate'),
          v1:cal ? '' : 'on', v2:cal ? 'on' : '',
          /* 折叠：默认收起，开合记在这台手机上。日历里点了哪天就直接列出来，不用再展开 */
          uOpen:!!S.mUse, uCar:S.mUse ? '▾' : '▸', uTog:() => this.setState(s => ({ mUse:!s.mUse })),
          lOpen:cal || !!S.mLst, lCar:S.mLst ? '▾' : '▸', lTog:cal ? null : () => this.setState(s => ({ mLst:!s.mLst })), lCnt:X.monthEntries.length + L(' 笔',' entries'), goRb:V.rbNL && !cal ? () => { this.setState({ flowView:'list', selCat:null, sq:T.rbNo, sqAll:true }); this.mOpenS({ k:'srch' }); } : null,
          rows:V.envProgress.map(r => { const grp = r.kind === 'arch' || r.kind === 'fixh', sub = r.kind === 'arc' || r.kind === 'fix';
            return { name:r.name, cnt:r.cntLabel, once:r.onceTag || '', rem:grp ? r.usedLabel : r.rn != null ? (r.rn < -0.005 ? L('超 ','over ') + F(-r.rn) : L('剩 ','left ') + F(r.rn)) : r.kind === 'pj' || r.kind === 'arc' ? '' : r.remLabel, remStyle:grp ? 'color:var(--tx3);font-size:12.5px' : r.remStyle, caret:grp ? (mo[r.kind] ? '▾' : '▸') : '', exp:grp ? !!mo[r.kind] : undefined,
              bar:!grp, used:r.usedLabel, hold:r.holdTip || '', holdStyle:r.holdStyle || '', fillStyle:r.fillStyle, showPace:!!r.paceStyle && r.showPace !== false, paceStyle:r.paceStyle, cls:'m-u' + (grp ? ' grp' : (sub ? ' sub' : '') + (r.ackBtn ? ' a' : '')),
              ack:grp ? '' : r.ackBtn || '', onAck:r.onAck, tap:grp ? togO(r.kind) : open({ k:'env', id:r.key }) }; }),
          days:days.map(g => ({ h:md(g.k) + ' ' + wk(g.k), sum:F(g.t), rows:g.rows })), hasDays:days.length > 0,
          none:days.length || (cal && !S.selDay) ? '' : cal ? L('这天没有记录','Nothing recorded that day') : L('本月还没有记录','No entries this month'),
          cells:cal ? Array.from({ length:X.lead }, () => ({ st:'visibility:hidden', d:'', a:'' })).concat(X.dayTot.map((t, i) => { const d = i + 1, on = S.selDay === d, strong = t / mx > .4;
            return { d:String(d), a:t > 0 ? K(t) : '', on, tap:() => this.setState(s => ({ selDay:s.selDay === d ? null : d })),
              st:'background:' + (t > 0 ? 'rgba(90,162,255,' + (.12 + .68 * t / mx).toFixed(3) + ')' : 'rgba(143,161,189,.06)') + ';border-color:' + (on ? 'var(--blue)' : X.isCur && d === X.dayNow ? 'var(--tx3)' : 'transparent') + (on ? ';box-shadow:0 0 0 2px rgba(90,162,255,.3)' : ''),
              dSt:strong ? 'color:#fff' : '', aSt:strong ? 'color:#fff' : 'color:var(--tx)' }; })) : [] });
      } else Object.assign(m.led, {
        views:V.axViewOpts.map((r, i) => Object.assign({}, r, { label:L(r.label, ['Spent on', 'Paid by', 'By month'][i]) })),
        axEx:V.axSpendPj.concat(V.axInPj, V.axLeftRows.length > 2 ? [V.axLeftRows[0]].map(r => ({ k:r.k, v:r.v, st:r.st, vst:r.st })) : []),
        axGrp:!V.axShowMon, axSplit:!!S.axSplit, axSplitSw:sw(!!S.axSplit),
        axRows:V.axShowCat ? V.axRows.map(r => Object.assign({}, r, { go:r.grp ? undefined : r.ty ? r.go : open({ k:'env', id:r.k, rng:[V.axFromD, V.axToD] }) })) : [],
        axMon:V.axShowMon ? V.axMonRows.slice().reverse().map(r => Object.assign({}, r, { go:() => { const d = this.monIdx('20' + r.label.replace('/', '-')) - this.monIdx(S.month); this.setState({ mLed:'mon' }); if (d) this.goMonth(d); } })) : [] });
    }
    if (tab === 'dash') m.d = { fltCls:'m-btn' + (/--blue/.test(V.fltBtnStyle) ? ' on' : ''), mvCls:'m-btn' + (/--amber/.test(V.mvBtnStyle) ? ' warn' : ''), mvL:'↻ ' + (E ? 'Investments' : V.mvBtnLabel.replace(/\s*[▾▴]\s*$/, '')), axT:L('跨期实际','Actuals over time') };

    /* ---------- 弹层 ---------- */
    const top = stack[stack.length - 1];
    if (top) m.s = this.mobSheet(top, V, { open, sw, chip, col, md, rowOf, byDate, today });
    if (top && !m.s) setTimeout(() => { if ((this.state.mSheet || []).slice(-1)[0] === top) this.mClose(); }, 0);   /* 对应的数据已经没了 */
    return { isM:true, isD:false, m, isIncome:false, isPlan:false, isLedger:false, fltOpen:false, ptOpen:false, offOpen:false, dpOpen:false, isPay:V.isPay, isCalc:V.isCalc };
  }

  mobSheet(o, V, H){
    const S = this.state, X = V.$x, F = X.F, L = X.L, T = V.t, n = v => this.n(v), id = o.id, { open, sw, chip, col, md, rowOf, byDate, today } = H, envName = X.envName, envOf = X.envOf, canon = X.canon;
    const s = { fresh:!!o.fresh, cls:'m-sheet', title:'', close:() => this.mClose(), closeAll:() => this.mClose(true), ts:e => this.mDrag(e, 0), tm:e => this.mDrag(e, 1), te:e => this.mDrag(e, 2) };
    const arm = (key, fn) => () => { clearTimeout(this._maT); if (S.mArm !== key) { this.setState({ mArm:key }); this._maT = setTimeout(() => this.setState({ mArm:null }), 3500); } else { this.setState({ mArm:null }); fn(); } };
    const del = fn => { const on = S.mArm === 'del'; s.del = { label:on ? T.mDelAsk : T.mDel, cls:'m-btn ' + (on ? 'red2' : 'red'), on:arm('del', () => { this.setState(q => { const l = (q.mSheet || []).slice(0, -1); return { mSheet:l.length ? l : null }; }); fn(); }) }; };
    const tall = () => { s.cls += ' tall'; };
    const K = o.k;

    if (K === 'more') { s.title = T.mMore;
      const go = fn => () => { this.mClose(true); fn(); }, on = S.fx !== false;
      s.more = [ { label:T.fxTitle, val:on ? T.mOn : T.mOff, on:open({ k:'fx' }) },
        { label:L('币种显示','Currency'), val:this.cvVals(this._R || S, this.cvGet(this._R || S)).cvNow, on:open({ k:'cv' }) }, { label:T.mTheme, val:S.theme === 'light' ? T.mLight : T.mDark, on:V.toggleTheme }, { label:T.mLang, val:S.lang === 'en' ? 'English' : '中文', on:V.toggleLang },
        { label:V.cloudOn ? T.cloudL : T.syncBtn, val:V.cloudOn ? V.cloudShort : V.syncOn ? V.syncFileName : T.syncTipOff, on:go(V.openSync) },
        { label:T.mImport, val:'', on:go(V.doImport) }, { label:T.mExport, val:'', on:go(V.doExport) }, { label:T.csvTitle, val:'', on:go(V.openCsv) },
        { label:T.helpTitle, val:'', on:go(V.openHelp) }, { label:T.wipeTitle, val:'', st:'color:var(--red)', on:go(V.openWipe) } ];
      return s; }

    if (K === 'fx') { s.title = T.fxTitle; const sel = r => /--sel\)/.test(r.style);
      const mk = r => ({ label:r.label, on:r.on, sel:sel(r), cls:chip(sel(r)) });
      s.fx = { on:S.fx !== false, sw:sw(S.fx !== false), sw2:sw(!!S.fxEvery), tones:V.fxTones.map(mk), modes:V.fxModes.map(mk), custom:() => { this.mClose(true); V.openFxCm(); }, tryIt:() => { this.mClose(true); V.fxTry(); } };
      return s; }

    if (K === 'pick') { s.title = T.mCat; tall();
      const q = String(S.mQ || '').trim().toLowerCase().replace(/\s+/g, ''), ent = o.to === 'q' ? null : S.entries.find(e => e.id === o.to); if (o.to !== 'q' && !ent) return null;
      const cur = ent ? this.optId(ent.env || 'other', this.bmOf(ent)) : this.optId(this.mEnvCur(S.mDate || today), this.qBmOf(S.mDate || today)), groups = [];
      const qd = S.mDate || today, qb = this.qBmOf(qd);
      (ent ? X.optsOf(ent) : X.optsAt(qb).all).forEach(r => { if (r.h) { groups.push({ h:r.h, rows:[] }); return; } if (q && !this.optHit(r, q)) return;
        groups[groups.length - 1].rows.push({ label:r.label + (r.m ? ' ' + r.m.slice(2).replace('-', '/') : '') + (r.sub ? ' · ' + r.sub : ''), color:col(r.id), on:r.id === cur, cls:chip(r.id === cur, this.pjParse(r.id) ? ' pj' : ''),
          pick:() => { if (ent) this.upd('entries', ent.id, 'env', r.id); else this.setState({ qEnv:r.id }, () => this.mChipShow()); this.mClose(); } }); });
      const gs = groups.filter(g => g.rows.length);
      s.pick = { q:S.mQ || '', onQ:e => this.setState({ mQ:e.target.value }), groups:gs, none:gs.length ? '' : L('没有匹配','No match') };
      if (!ent) Object.assign(s.pick, { bm:qb, bmL:this.bmL(qb, qd), bmCls:'m-bmk in' + (qb === qd.slice(0, 7) ? '' : ' on'), bmOpts:this.bmOpts(qd), onBm:e => this.setState({ qBm:e.target.value }) });
      return s; }

    if (K === 'ent') { const e = S.entries.find(x => x.id === id); if (!e) return null; s.title = L('这笔记账','Entry');
      const up = k => ev => this.upd('entries', id, k, ev.target.value);
      s.ent = { amount:this.og(e).amount, cs:this.cs(e), cc:() => this.curFlip('entries', id), onAmt:up('amount'), cat:envOf(e), openPick:open({ k:'pick', to:id }), date:e.date || '', onDate:ev => { if (ev.target.value) this.setDate(id, ev.target.value); }, note:e.note || '', onNote:up('note'),
        bm:this.bmOf(e), bmOpts:this.bmOpts(e.date, this.bmOf(e)), onBm:ev => this.setBm(id, ev.target.value),
        imp:!!e.imp, impSw:sw(!!e.imp), togImp:() => { if (!e.imp) this.fxImp(e); this.upd('entries', id, 'imp', !e.imp); }, rb:this.rpTo(e) == null ? this.rbVals(e) : null };
      del(() => this.del('entries', id)); return s; }

    if (K === 'env') { tall(); const q = this.pjParse(id), whole = !!q && !q.sid, P0 = q && (S.projects || []).find(p => p.id === q.pid); if (q && !P0) return null;
      const hit = e => { const k = this.ek(e); if (whole) { const z = this.pjParse(k); return !!z && z.pid === q.pid; } return o.rng && this.rpId(id) != null ? this.rpTo(e) != null : canon(k) === canon(id); };
      const inP = o.rng ? d => d >= o.rng[0] && d <= o.rng[1] : q ? () => true : d => d.slice(0, 7) === S.month;
      const list = byDate(S.entries.filter(e => hit(e) && inP(this.bd(e)))), used = list.reduce((a, e) => a + n(e.amount), 0);
      const fx = id.indexOf('fix:') === 0 ? S.fixed.find(r => 'fix:' + r.id === id) : null, pl = q || fx ? null : S.plans.find(r => canon(r.id) === canon(id));
      const lim = o.rng ? 0 : P0 ? (q.sid ? n(((P0.subs || []).find(b => b.id === q.sid) || {}).amount) : n(P0.budget)) : fx ? this.fixAmt(fx, S.month) : pl ? this.pAmt(pl, S.month) : 0, rp = this.rpId(id) != null || (!!pl && pl.cat === 'repay');
      const hold = lim > 0 ? list.reduce((a, e) => a + this.rbHold(e), 0) : 0, rem = this.remOf(lim, !!fx || !!(pl && pl.once), used, list.reduce((a, e) => a + this.paidV(e), 0), hold), over = lim - used < -0.005, pc = lim > 0 ? Math.max(0, Math.min(100, used / lim * 100)) : 0, c0 = q ? 'rgba(143,161,189,.5)' : rp ? this.CAT.repay : pl ? this.CAT[pl.cat] || 'var(--violet)' : 'var(--amber)';
      const ms = []; if (!q && !o.rng) for (let i = 5; i >= 0; i--) ms.push(this.shiftMonth(S.month, -i));
      const mv = ms.map(k => S.entries.reduce((a, e) => a + (hit(e) && this.bmOf(e) === k ? n(e.amount) : 0), 0)), mx = Math.max(1, ...mv);
      s.title = pl && !pl.name ? this.rowNm(pl) : envName(id);
      s.env = { usedL:o.rng ? o.rng.map(d => d.slice(2).replace(/-/g, '/')).join(' – ') : q ? T.used : S.month.replace('-', ' / ') + ' ' + T.used, used:F(used), lim:lim > 0 ? F(lim) : '', limL:q ? T.pjBudgetPh : T.mLimit,
        rem:rem < -0.005 ? L('超 ','over ') + F(-rem) : L('剩 ','left ') + F(rem), remSt:'color:' + (over ? 'var(--red)' : rem < -0.005 ? 'var(--amber)' : 'var(--tx2)'), hold:hold > .005 ? T.rbNo + ' ' + F(hold) : '', holdStyle:this.holdAt(used, hold, lim), fill:'height:100%;width:' + pc.toFixed(1) + '%;background:' + (over ? 'var(--red)' : c0),
        subs:whole && !o.rng ? (P0.subs || []).map(b => { const k = P0.id + '|' + b.id, u = X.pjSubUsed[k] || 0, lm = n(b.amount); return { name:b.name || L('子项','Sub-item'), v:F(u) + (lm > 0 ? ' / ' + F(lm) : ''), holdStyle:this.holdAt(u, X.pjSubHold[k] || 0, lm), fill:'height:100%;width:' + this.barW(u, X.pjSubHold[k] || 0, lm).toFixed(1) + '%;background:' + (lm > 0 && u > lm ? 'var(--red)' : 'rgba(143,161,189,.5)') }; }) : [],
        hist:ms.length ? ms.map((k, i) => ({ l:k.slice(2).replace('-', '/'), v:mv[i] > 0 ? this.fmtK(mv[i]).replace(this.sym(), '') : '', lst:'color:' + (k === S.month ? 'var(--tx);font-weight:700' : 'var(--tx3)'), st:'height:' + Math.max(mv[i] > 0 ? 3 : 1, mv[i] / mx * 56).toFixed(0) + 'px;background:' + (mv[i] > 0 ? c0 : 'var(--line)') + (k === S.month ? '' : ';opacity:.55') })) : null,
        listL:(o.rng || q ? '' : S.month.replace('-', '/') + ' · ') + list.length + L(' 笔',' entries'), rows:list.slice(0, 200).map(e => Object.assign(rowOf(e), { name:e.note || (whole || rp ? envOf(e) : '—') })), none:list.length ? '' : L('还没有记录','Nothing yet'),
        add:() => { const left0 = fx && rem > 0 ? String(Math.round(rem * 100) / 100) : ''; this.mGo('add'); this.setState({ qEnv:this.optId(id, S.month), mSheet:null, mAmt:left0, qCur:left0 ? 'USD' : null, qBm:q || o.rng ? null : this.qBmPre() }); },
        edit:P0 && !P0.closed ? open({ k:'pj', id:P0.id }) : null };
      return s; }

    if (K === 'srch') { s.title = T.tipSearch; tall(); s.srch = { c1:S.sqAll ? '' : 'on', c2:S.sqAll ? 'on' : '', rows:String(S.sq || '').trim() ? V.entries.slice(0, 200).map(e => { const r = S.entries.find(q => q.id === e.id); return r ? rowOf(r) : null; }).filter(Boolean) : [] }; return s; }

    if (K === 'pay') { const q = (S.pays || []).find(p => p.id === id); if (!q) return null; s.title = L('这笔到账','Paycheck');
      const up = k => ev => this.upd('pays', id, k, ev.target.value), set = v => this.upd('pays', id, 'type', v), rf = q.type === 'refund', q1 = this.og(q), recs = q.type === 'loan' ? this.recsO(q).concat(n(q1.off) > 0 ? [{ name:L('手动','Manual'), f:this.fC(n(q1.off), this.cs(q)) }] : []) : rf ? this.recsO(q) : null, due = q.type === 'loan' || rf ? this.dueO(q) : 0;
      s.pay = { amount:q1.amount, cs:this.cs(q), cc:() => this.curFlip('pays', id), onAmt:ev => this.payAmt(q, ev.target.value),
        name:q.name || '', onName:up('name'), date:q.date || '', onDate:ev => { if (ev.target.value) this.upd('pays', id, 'date', ev.target.value); },
        types:this.payTypeList().map(r => ({ label:r[1], on:q.type === r[0], cls:chip(q.type === r[0]), pick:() => set(q.type === r[0] ? '' : r[0]) })),
        draft:S.mQ || '', onDraft:ev => this.setState({ mQ:ev.target.value }),
        addType:() => { const nm = String(S.mQ || '').trim(); if (!nm) return; const ex = this.payTypeList().find(r => r[1] === nm); if (!ex) this.setState(z => ({ payTypes:(z.payTypes || []).concat(nm) })); set(ex ? ex[0] : 'c:' + nm); this.setState({ mQ:'' }); },
        recs:recs ? recs.map(r => ({ name:r.name || L('项目','Project'), v:r.f })) : null, recL:rf ? L('报销记录','Linked projects') : L('还款和抵扣','Repaid and offset'), rp:q.type === 'loan' && due > .005 ? () => this.repayGo(q) : null, dueL:rf ? L('未关联','Unlinked') : L('待还','Due'), due:this.fC(due, this.cs(q)), dueSt:'color:' + (due > 0.005 ? 'var(--amber)' : 'var(--green)') };
      del(() => this.setState(z => { const b = z.incomes.filter(i => i.payRef === id).map(i => i.id); return { pays:(z.pays || []).filter(p => p.id !== id), incomes:z.incomes.filter(i => i.payRef !== id), lumps:z.lumps.filter(l => b.indexOf(l.src) < 0), carryFrom:null }; }));
      return s; }

    if (K === 'acct') { const a = (Array.isArray(S.accts) ? S.accts : []).find(q => q.id === id); if (!a) return null; s.title = T.acctT; const up = k => ev => this.upd('accts', id, k, ev.target.value);
      s.acct = { amount:this.og(a).amount, cs:this.cs(a), cc:() => this.curFlip('accts', id), kind:a.kind || 't401', date:a.date || '', onAmt:up('amount'), onKind:up('kind'), onDate:ev => { if (ev.target.value) this.upd('accts', id, 'date', ev.target.value); } };
      del(() => this.setState(z => ({ accts:(z.accts || []).filter(q => q.id !== id) }))); return s; }

    if (K === 'comp') { s.title = T.comp; tall(); s.comp = true; return s; }
    if (K === 'ret') { s.title = T.ret401; s.ret = { u:(S.pretax || {}).mode === 'amt' ? this.sym() : '%', hide:() => { this.hide('ret'); this.mClose(); } }; return s; }
    if (K === 'health') { s.title = T.healthT; const f = !!(S.pretax || {}).hsaFam; s.health = { c1:f ? '' : 'on', c2:f ? 'on' : '', hide:() => { this.hide('health'); this.mClose(); } }; return s; }
    if (K === 'espp') { s.title = T.esppT; s.espp = { hide:() => { this.hide('espp'); this.mClose(); } }; return s; }
    if (K === 'loc') { s.title = T.locT; s.loc = true; return s; }
    if (K === 'sccmp') { if (!V.cmp) return null; s.title = T.cmpT; tall(); s.sccmp = true; return s; }
    if (K === 'sc') { if (!V.scRows) return null; s.title = T.scT; s.sc = true; s.cmpGo = open({ k:'sccmp' }); if (V.scArch) del(() => V.scDelNow()); return s; }
    if (K === 'rg') { const r = V.rg && V.rg.rows.find(q => q.id === id); if (!r) return null; s.title = T.rgT; s.rg = r; del(r.onDel); return s; }
    if (K === 'cnsub') { if (!V.calcCN) return null; s.title = T.cnSubT; s.cnsub = V.cn.subs.map(r => Object.assign({}, r, { tap:open({ k:'cnsub1', id:r.id }) })); s.subAdd = e => V.cn.subAdd(e.target.value, id => this.mOpenS({ k:'cnsub1', id, fresh:true })); return s; }
    if (K === 'cnsub1') { const r = V.calcCN && V.cn.subs.find(q => q.id === id); if (!r) return null; s.title = T.cnSubT; s.cnsub1 = r; del(r.onDel); return s; }
    if (K === 'cnpay' || K === 'cnsi' || K === 'cnded') { if (!V.calcCN) return null; s.title = { cnpay:T.cnPay, cnsi:T.cnSiT, cnded:T.cnDedT }[K]; s[K] = true; return s; }

    if (K === 'fix') { const r = V.fixed.find(q => q.id === id), r0 = S.fixed.find(q => q.id === id); if (!r0) return null; s.title = T.fixedTitle; const v = r || {}, tot = r0.basis === 'total', up = k => ev => this.upd('fixed', id, k, ev.target.value);
      s.fix = Object.assign({}, v, { name:r0.name, onName:up('name'), amtVal:tot ? this.og(r0).total : this.og(r0).amount, onAmtVal:up(tot ? 'total' : 'amount'), amtL:tot ? T.mTotAmt : T.mMonAmt, c1:tot ? '' : 'on', c2:tot ? 'on' : '', b1:() => { if (tot && v.onBasis) v.onBasis(); }, b2:() => { if (!tot && v.onBasis) v.onBasis(); },
        term:r0.term == null ? '' : r0.term, mo:F(this.fixMonthly(r0)), termL:v.termLabel || '', usedLabel:v.usedLabel || '—',
        log:o.fresh ? null : () => { const left0 = Math.max(0, this.fixAmt(r0, S.month) - (X.fixPaid[id] || 0)); this.mGo('add'); this.setState({ qBm:this.qBmPre(), qEnv:'fix:' + id, mSheet:null, mAmt:left0 > 0 ? String(Math.round(left0 * 100) / 100) : '', qCur:left0 > 0 ? 'USD' : null }); } });
      del(() => this.del('fixed', id)); return s; }

    if (K === 'fixx') { const d = V.fixDoneRows.find(q => q.id === id); if (!d) return null; s.title = d.name; s.fixx = d; del(() => this.del('fixed', id)); return s; }

    if (K === 'plan') { const r = V.plans.find(q => q.id === id); if (!r) return null; s.title = L('信封','Envelope');
      s.plan = Object.assign({}, r, { note:r.done, ph:r.cat === 'repay' ? r.ph : '', once:!!r.once, onceSw:sw(!!r.once), cats:[['spend', T.catSpend], ['save', T.catSave], ['invest', T.catInvest], ['repay', T.catRepay]].map(([k, label]) => ({ label, cls:(r.cat || 'spend') === k ? 'on' : '', on:() => this.setCat(id, k) })) });
      del(() => this.del('plans', id)); return s; }

    if (K === 'sb' || K === 'sb1') { const B = this.sbVals(this._R || S); s.title = T.sbT;
      if (K === 'sb') { s.sb = Object.assign({}, B, { rows:B.rows.map(r => Object.assign({}, r, { tap:open({ k:'sb1', id:r.id }) })), add:() => this.mNew('subscr', 'sb1', z => this.sbNew(z)) }); return s; }
      const r = B.rows.find(q => q.id === id); if (!r) return null;
      /* 卡还没填时，把用过的卡列出来，点一下就填上 */
      const cs = r.noCard ? B.cards.slice(0, 8).map(c => ({ v:c.v, pick:() => this.sbSet(id, { card:c.v }) })) : [];
      s.sb1 = Object.assign({}, r, { pers:B.pers, cards:cs, cardSt:cs.length ? '' : 'display:none' }); del(r.del); return s; }

    if (K === 'merge') { s.title = T.mergeTip; s.merge = { go:() => { V.doMerge(); this.mClose(); } }; return s; }

    if (K === 'pj') { const p = V.pjCards.find(q => q.id === id), p0 = (S.projects || []).find(q => q.id === id); if (!p) return null; s.title = p.name || L('项目','Project'); tall();
      s.pj = Object.assign({}, p, { auto:!!p0.auto, autoSw:sw(!!p0.auto), reimbSw:sw(!!p0.reimb), grabCls:'m-btn' + (/opacity/.test(p.grabStyle) ? ' off' : ''), relCls:'m-btn' + (/opacity/.test(p.releaseStyle) ? ' off' : ''), shut:() => { p.onClose(); this.mClose(); } });
      del(() => this.delProject(id)); return s; }

    if (K === 'pjx') { const p = V.pjDone.find(q => q.id === id); if (!p) return null; s.title = p.name; s.pjx = { range:p.range, sum:p.sum, reopen:() => { p.onReopen(); this.mClose(); }, detail:open({ k:'env', id:'pj:' + id }) }; del(() => this.delProject(id)); return s; }

    if (K === 'goal') { const g = V.goals.find(q => q.id === id); if (!g) return null; s.title = g.name || L('目标','Goal'); s.goal = g; del(g.onDel); return s; }

    if (K === 'lump') { const p = V.lumpPools.find(q => q.id === id), i = S.incomes.find(q => q.id === id); if (!p || !i) return null; s.title = i.name || T.mLump; tall(); s.lump = Object.assign({}, p, { yr:i.rep === 'yr', yrSw:sw(i.rep === 'yr') }); del(p.onDel); return s; }

    if (K === 'rc') { s.title = L('对账','Reconcile'); tall(); const c = (V.rcDDiffStyle.match(/color:([^;]+)$/) || [])[1] || 'var(--tx)';
      V.rcRecs.forEach(r => { const on = r.delL !== '×'; r.mDelL = on ? '✓' : '×'; r.mDelSt = on ? 'color:var(--red);font-weight:800;border:1px solid var(--red);border-radius:9px' : ''; });
      s.rc = { diffSt:'color:' + c, saveCls:'m-btn pri' + (V.rcCanSave ? '' : ' off') }; return s; }

    if (K === 'flt') { s.title = L('筛选','Filter'); const mk = r => ({ label:r.label, toggle:r.toggle, on:!!r.mark, sw:sw(!!r.mark) }), pj = (this.fltGet().out || {}).pj;
      s.flt = [ { h:V.fltOutH, rows:V.fltOutOpts.map(mk) },
        { h:V.fltPjH, rows:V.fltPjRow.concat(V.fltPendRow).map(mk), seg:V.fltPjOn ? V.fltPjOpts.map((r, i) => ({ label:r.label, pick:r.pick, cls:['reimb', 'non', 'all'][i] === pj ? 'on' : '' })) : null },
        { h:V.fltInH, rows:V.fltInOpts.map(mk) } ]; return s; }

    if (K === 'inv') { s.title = L('投资','Investments'); tall(); const cur = S.invTab || 'flow', dl = (key, fn) => { const on = S.mArm === key; return fn ? { del:arm(key, fn), delL:on ? '✓' : '×', delSt:on ? 'color:var(--red);font-weight:800' : 'color:var(--tx3)' } : {}; };
      const rows = cur === 'flow' ? V.invFlow.map((x, i) => Object.assign({ a:x.src, b:x.date + ' · ' + x.kind, v:x.fAmt, st:x.amtStyle, v2:x.fAfter }, dl('w' + i, x.onDel)))
        : cur === 'month' ? V.invMonths.map(x => ({ a:x.m, b:[x.fIn && x.fIn !== '—' ? V.invHd.in + ' ' + x.fIn : '', x.fOut && x.fOut !== '—' ? V.invHd.out + ' ' + x.fOut : ''].filter(Boolean).join(' · '), v:x.fNet, st:x.netStyle, v2:x.fEnd }))
        : cur === 'env' ? V.invEnvs.map(x => ({ a:x.name, b:'', v:x.fAmt })) : V.mvList.map((x, i) => Object.assign({ a:x.date, b:x.fCost, v:x.fVal, v2:x.diff, st2:x.diffStyle }, dl('v' + i, x.onDel)));
      s.inv = { mvCls:'m-btn' + (V.invFormMv ? ' on' : /--amber/.test(V.invMvBtnStyle) ? ' warn' : ''), wdCls:'m-btn' + (V.invFormWd ? ' on' : ''), tabs:V.invTabs.map((b, i) => ({ label:b.label, on:b.on, cls:['flow', 'month', 'env', 'mv'][i] === cur ? 'on' : '' })), rows:rows.slice(0, 120), none:rows.length ? '' : cur === 'mv' ? V.mvEmptyL : L('还没有投资记录','No investments yet') };
      return s; }

    if (K === 'ob') { s.title = T.obBtn; s.ob = true; return s; }
    if (K === 'cv') { s.title = L('币种显示','Currency'); s.cv = true; return s; }
    if (K === 'sw') { s.title = L('换汇','Exchange'); s.sw = true; return s; }
    if (K === 'charts') { s.title = T.chartsLabel; tall(); s.charts = V.chartToggles.map(c => ({ name:c.name, toggle:c.toggle, on:!!c.mark, sw:sw(!!c.mark) })); return s; }
    return null;
  }
}

return Component;
};
