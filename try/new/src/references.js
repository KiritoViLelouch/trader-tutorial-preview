import {isUsTrial} from './us-trial.js'
import {isTrial} from './entry-math.js'
import {el,button} from './dom.js'

// 美股第 1 章。逐条出处与适用范围见 docs/plan/U01.md。
const accessSources = {
  1:[
    {label:'八部门整治方案',url:'https://www.csrc.gov.cn/csrc/c100028/c7634326/content.shtml'},
    {label:'证监会说明',url:'https://www.csrc.gov.cn/csrc/c100028/c7634324/content.shtml'},
    {label:'个人外汇管理办法 · 第十七、三十七条',url:'https://www.safe.gov.cn/safe/2006/1225/5319.html'},
    {label:'外汇管理实施细则',url:'https://www.safe.gov.cn/safe/2007/0105/5320.html'},
    {label:'购汇通知',url:'https://www.safe.gov.cn/safe/2021/0402/18672.html'},
    {label:'个人购汇申请书',url:'https://www.safe.gov.cn/safe/file/file/20210402/30fab7a9646f417ca9d2f67ff4c1e5f0.pdf'},
    {label:'有效文件目录',url:'https://www.safe.gov.cn/safe/file/file/20260805/d2d0d6ce1441436eadc8bc600eb79c43.pdf'}
  ],
  2:[
    {label:'监管局查询工具',url:'https://brokercheck.finra.org/'},
    {label:'机构报告说明',url:'https://www.finra.org/investors/investing/working-with-investment-professional/about-brokercheck'},
    {label:'冒名警示',url:'https://www.finra.org/investors/insights/broker-imposter-scams'},
    {label:'澳大利亚 Moneysmart · 查牌照和警示名单',url:'https://moneysmart.gov.au/check-and-report-scams/check-before-you-invest'}
  ],
  3:[
    {label:'上交所跨境基金教材',url:'https://etf.sse.com.cn/fund/learning/download/c/10055615/files/a371f469feb8445291f9ed2624fa879a.pdf'},
    {label:'教材目录',url:'https://etf.sse.com.cn/fund/learning/'},
    {label:'美国证监会投教说明',url:'https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-bulletins-24'}
  ],
  4:[
    {label:'上交所跨境基金教材',url:'https://etf.sse.com.cn/fund/learning/download/c/10055615/files/a371f469feb8445291f9ed2624fa879a.pdf'}
  ],
  5:[
    {label:'个人外国身份声明表',url:'https://www.irs.gov/forms-pubs/about-form-w-8-ben'},
    {label:'表格原件',url:'https://www.irs.gov/pub/irs-pdf/fw8ben.pdf'},
    {label:'填写说明',url:'https://www.irs.gov/instructions/iw8ben'}
  ]
}

// 美股第 2 章。逐条出处与适用范围见 docs/plan/U02.md。
const marketSources = {
  1:[
    {label:'纽交所各市场时段',url:'https://www.nyse.com/markets/hours-calendars'},
    {label:'纽交所提前收盘日历',url:'https://ir.theice.com/press/news-details/2025/NYSE-Group-Announces-2026-2027-and-2028-Holiday-and-Early-Closings-Calendar/default.aspx'},
    {label:'纳斯达克时刻表',url:'https://www.nasdaq.com/market-activity/stock-market-holiday-schedule'},
    {label:'时区数据库',url:'https://www.iana.org/time-zones'},
    {label:'假日日历',url:'https://info.memxtrading.com/market-hours-and-holiday-schedule/'}
  ],
  2:[
    {label:'时区数据库',url:'https://www.iana.org/time-zones'},
    {label:'假日日历',url:'https://info.memxtrading.com/market-hours-and-holiday-schedule/'}
  ],
  3:[
    {label:'纽交所各市场时段',url:'https://www.nyse.com/markets/hours-calendars'},
    {label:'纽交所提前收盘日历',url:'https://ir.theice.com/press/news-details/2025/NYSE-Group-Announces-2026-2027-and-2028-Holiday-and-Early-Closings-Calendar/default.aspx'},
    {label:'电子市场上线',url:'https://www.nyse.com/extended-hours-trading'},
    {label:'圣诞节时段',url:'https://www.nyse.com/publicdocs/nyse/NYSE_Extended_Hours_Trading_FAQ.pdf'},
    {label:'纳斯达克通知',url:'https://www.nasdaqtrader.com/TraderNews.aspx?id=ETA2026-77'},
    {label:'纳斯达克时刻表',url:'https://www.nasdaq.com/market-activity/stock-market-holiday-schedule'},
    {label:'交易所运行回顾',url:'https://memx.com/insights/extended-hours-activity-climbs-on-ai-volatility-mx2-options-reaches-1-7-share'},
    {label:'各市场时刻表',url:'https://www.cboe.com/about/hours/'},
    {label:'延长时段通知',url:'https://www.cboe.com/notices/content/?id=62709'},
    {label:'交易系统公告',url:'https://www-api.cboe.com/us/equities/notices/data/system/2026/'},
    {label:'交易所监管通告',url:'https://equities.24exchange.com/api/media/file/RC-2026-08.pdf'},
    {label:'全天连接说明',url:'https://equities.24exchange.com/24x-7-switch'},
    {label:'盘外交易说明',url:'https://www.finra.org/investors/insights/extended-hours-trading'}
  ],
  4:[
    {label:'时区数据库',url:'https://www.iana.org/time-zones'},
    {label:'纽交所各市场时段',url:'https://www.nyse.com/markets/hours-calendars'}
  ],
  5:[
    {label:'盘外交易说明',url:'https://www.finra.org/investors/insights/extended-hours-trading'},
    {label:'盘外风险提示',url:'https://www.finra.org/rules-guidance/rulebooks/finra-rules/2265'}
  ]
}

// 美股第 4 章。逐条出处与适用范围见 docs/plan/U04.md。
const settleSources = {
  1:[
    {label:'美证监会碎股投教',url:'https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-bulletins/fractional'},
    {label:'碎股交易说明',url:'https://www.finra.org/investors/insights/investing-fractional-shares'}
  ],
  2:[
    {label:'现金账户如何付款',url:'https://www.finra.org/investors/insights/frequent-intraday-trading'},
    {label:'两种账户',url:'https://www.finra.org/investors/investing/investment-accounts/brokerage-accounts'}
  ],
  3:[
    {label:'批准令',url:'https://www.sec.gov/files/rules/sro/finra/2026/34-105226.pdf'},
    {label:'新规与过渡期',url:'https://www.finra.org/rules-guidance/notices/26-10'},
    {label:'新规解释',url:'https://www.finra.org/rules-guidance/notices/26-11'},
    {label:'日内保证金问答',url:'https://www.finra.org/investors/insights/intraday-margin-requirements'},
    {label:'规则 4210',url:'https://www.finra.org/rules-guidance/rulebooks/finra-rules/4210'}
  ],
  4:[
    {label:'交收周期原文',url:'https://www.sec.gov/files/rules/final/2023/34-96930.pdf'},
    {label:'交收执行公告',url:'https://www.sec.gov/newsroom/press-releases/2023-29'},
    {label:'交收日顺延',url:'https://www.finra.org/rules-guidance/rulebooks/finra-rules/11320'},
    {label:'实施声明',url:'https://www.dtcc.com/press-releases/2024/ici-sifma-and-dtcc-comment-on-u.s.-move-to-t1'},
    {label:'交易日归属',url:'https://www.finra.org/investors/insights/understanding-settlement-cycles'},
    {label:'夜盘问答',url:'https://www.nyse.com/publicdocs/nyse/NYSE_Extended_Hours_Trading_FAQ.pdf'},
    {label:'FINRA · 银行假日和交收安排',url:'https://www.finra.org/rules-guidance/key-topics/margin-accounts/margin-extension-holiday-schedule'}
  ],
  5:[
    {label:'未交收款周转',url:'https://www.finra.org/investors/insights/frequent-intraday-trading'},
    {label:'搭便车交易',url:'https://www.investor.gov/introduction-investing/investing-basics/glossary/freeriding'}
  ]
}

// 美股第 5 章。逐条出处与适用范围见 docs/plan/U05.md。
const triggerSources = {
  1:[
    {label:'止损规则 5350',url:'https://www.finra.org/rules-guidance/rulebooks/finra-rules/5350'},
    {label:'两种止损卖单',url:'https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-bulletins-15'}
  ],
  2:[
    {label:'止损与限价',url:'https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-bulletins-15'},
    {label:'剧烈波动的风险',url:'https://www.finra.org/investors/insights/stop-orders-factors-consider-during-volatile-markets'}
  ],
  3:[
    {label:'移动止损',url:'https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-bulletins-15'},
    {label:'跟随方式',url:'https://www.finra.org/investors/investing/investment-products/stocks/order-types'}
  ],
  4:[
    {label:'当日单',url:'https://www.investor.gov/introduction-investing/investing-basics/glossary/day-order'},
    {label:'撤销前有效单',url:'https://www.investor.gov/introduction-investing/investing-basics/glossary/good-til-cancelled-order'},
    {label:'订单有效期',url:'https://www.finra.org/investors/investing/investment-products/stocks/order-types'}
  ],
  5:[
    {label:'触发规则与例外',url:'https://www.finra.org/rules-guidance/rulebooks/finra-rules/5350'},
    {label:'触发依据',url:'https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-bulletins-15'},
    {label:'盘外交易说明',url:'https://www.finra.org/investors/insights/extended-hours-trading'}
  ]
}

// 链接和核实日期来自 docs/sources.md。这里不发请求，也不加载外部内容。
const listing = [
  {label:'米哈游 · 凤凰网科技', url:'https://tech.ifeng.com/c/8wg8zZH2CP1'},
  {label:'库洛游戏和腾讯 · DoNews', url:'https://www.donews.com/news/detail/1/4627054.html'},
  {label:'库洛游戏和腾讯 · Gematsu', url:'https://www.gematsu.com/2024/11/tencent-acquires-majority-stake-in-kuro-games'},
  {label:'小说出版 · KADOKAWA', url:'https://www.kadokawa.co.jp/topics/3116/'},
  {label:'东京上市 · ITmedia', url:'https://www.itmedia.co.jp/business/spv/2410/20/news001_4.html'},
  {label:'讲谈社 · 东洋经济', url:'https://toyokeizai.net/articles/-/771605'}
]

const mainland = [
  {label:'上交所 · 交易规则第 2.4、3.1、3.3 节',url:'https://www.sse.com.cn/lawandrules/sselawsrules2025/trade/universal/c/c_20260424_10816492.shtml'},
  {label:'深交所 · 交易规则第 3.1、3.3 节',url:'https://docs.static.szse.cn/www/lawrules/rule/trade/current/W020260424690713155663.pdf'}
]
// A 股第 1 章只用已逐条核实的原文，适用范围见 docs/plan/A01.md。
const broker = {label:'证监会令第 204 号 · 经纪业务与实名开户',url:'https://neris.csrc.gov.cn/falvfagui/rdqsHeader/mainbody?navbarId=3&secFutrsLawId=c285dc2210a044e0a79b9dcbbfffb062&body='}
const shanghai = {label:'上交所 · 交易手续与科创板条件',url:'https://www.sse.com.cn/lawandrules/sselawsrules2025/trade/universal/c/c_20260424_10816492.shtml'}
const szNotice = {label:'深交所 · 交易规则发布通知',url:'https://www.szse.cn/lawrules/rule/trade/current/t20260424_620190.html'}
const shenzhen = {label:'深交所 · 交易规则附件一',url:'https://docs.static.szse.cn/www/lawrules/rule/trade/current/W020260424690713155663.pdf'}
const growth = {label:'深交所 · 创业板适当性办法',url:'https://www.szse.cn/disclosure/notice/general/t20200427_576495.html'}
const growthNote = {label:'深圳证监局 · 创业板申请条件',url:'https://www.csrc.gov.cn/shenzhen/c105614/c7427330/content.shtml'}
const beijing = {label:'北交所 · 个人条件与风险揭示',url:'https://neris.csrc.gov.cn/falvfagui/rdqsHeader/mainbody?navbarId=3&secFutrsLawId=d2d9b56894f740779a8b29ad66f0ccbc&body='}
const shCode = {label:'上交所 · 股票代码示例',url:'https://www.sse.com.cn/lawandrules/guide2025/stock/jyglywznylc/zn/c/c_20261217_10841120.shtml'}
const szCode = {label:'深交所 · 证券代码区间表',url:'https://www.szse.cn/marketServices/technicalservice/doc/P020260306733846760075.pdf'}
const szCodePage = {label:'深交所 · 技术服务页',url:'https://www.szse.cn/marketServices/technicalservice/index.html'}
const bjCode = {label:'北交所 · 920 号段示例',url:'https://neris.csrc.gov.cn/falvfagui/rdqsHeader/mainbody?navbarId=3&secFutrsLawId=d165399639c348709f0a79789c8f336d&body='}
const mainBoardNotices = [
  {label:'上交所 · 首次参与沪市主板的风险揭示',url:'https://one.sse.com.cn/onething/gptz/'},
  {label:'上交所 · 主板投资风险揭示书必备条款',url:'https://www.sse.com.cn/lawandrules/guide/hyznlc/c/c_20260424_10816481.shtml'}
]
const entrySources = {
  1:[broker,shanghai,szNotice,shenzhen,growth,...mainBoardNotices,
    {label:'证监会 · 证券登记结算管理办法第十九条',url:'https://www.csrc.gov.cn/csrc/c106256/c1654023/content.shtml'}],
  2:[shCode,szCode,szCodePage,bjCode],
  3:[growth,growthNote],
  4:[shanghai,szNotice,shenzhen,growth,growthNote,beijing,...mainBoardNotices],
}

// 交易规则 2026-07-06 施行。条款随问题列在各节的原文旁。
function tradeRules(sh,sz) {
  return [
    {label:'上交所 · 交易规则 '+sh,url:shanghai.url},
    {label:'深交所 · 交易规则 '+sz,url:shenzhen.url},szNotice
  ]
}
const sessionSources = {
  1:tradeRules('2.4、3.3.1','2.3、3.3.1'),
  2:tradeRules('3.5.2、4.1.1 至 2','3.4.3、4.2.1 至 2'),
  3:tradeRules('3.3.1','3.3.1 至 2'),
  4:tradeRules('3.7.1 至 8','3.6.1 至 8')
}

const clearing = {label:'中国结算 · 结算规则第十、二十二、四十六条',url:'https://neris.csrc.gov.cn/falvfagui/rdqsHeader/mainbody?navbarId=3&secFutrsLawId=b2c9a64778d6445ebe79de37f8b1ebef&body='}
const resaleSources = {
  1:[...tradeRules('2.4、3.1.4、3.1.5','2.3、3.1.4、3.1.5'),clearing],
  2:tradeRules('3.1.4','3.1.4'),
  3:[{label:'上交所 · 交易规则 3.2.9、3.2.10、3.3.1',url:shanghai.url}],
  4:tradeRules('3.1.4、3.1.5','3.1.4、3.1.5')
}

const brokerFees = [
  {label:'证监发〔2002〕21 号 · 佣金第一条',url:'https://neris.csrc.gov.cn/falvfagui/rdqsHeader/mainbody?navbarId=3&secFutrsLawId=b25a17fb262742f2aea99515380cf3bb&body='},
  {label:'证监会令第 204 号 · 第二十八条',url:broker.url}
]
const transferFee = {label:'中国结算 · 股票交易过户费',url:'https://www.chinaclear.cn/zdjs/gszb/202204/837e3c5031104aa099d6597ba381342a.shtml'}
const stampTax = {label:'财政部、税务总局 · 印花税减半',url:'https://szs.mof.gov.cn/zhengcefabu/202308/t20230827_3904226.htm'}
const feeTables = [
  {label:'中国结算 · 上海市场收费表',url:'https://www.chinaclear.cn/zdjs/fbzyls/202611/c060a1fbd0034fdc97d7564379aae8c1/files/上海市场证券登记结算业务收费及代收税费一览表.pdf'},
  {label:'中国结算 · 深圳市场收费表',url:'https://www.chinaclear.cn/zdjs/fbzyls/202611/4e0a5452b1c64221b72de727bcb5a6d8/files/深圳市场证券登记结算业务收费及代收税费一览表.pdf'}
]
const quotesSources = {
  1:tradeRules('5.3.1','5.3.1'),
  2:tradeRules('5.2.2','5.2.2'),
  3:[{label:'上交所 · 交易规则 3.2.9、3.3.1、3.5.3、5.2.2',url:shanghai.url}],
  4:tradeRules('5.2.2','5.2.2')
}

const intradaySources = {
  1:[{label:'上交所 · 交易规则 2.4.2、5.2.2、5.3.1',url:shanghai.url}],
  2:[{label:'上交所 · 交易规则 5.2.2',url:shanghai.url},{label:'成交量加权均价的定义',url:'https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-overlays/volume-weighted-average-price-vwap'}],
  3:[{label:'上交所 · 交易规则 5.2.2',url:shanghai.url}],
  4:[],
  5:[],
  6:[{label:'上交所 · 交易规则 5.2.2',url:shanghai.url}]
}

const weekSources = {
  1:[{label:'StockCharts · 周期与压缩',url:'https://chartschool.stockcharts.com/table-of-contents/chart-analysis/what-are-charts'},
    {label:'上交所 · 交易规则 2.4.1、3.3.13、3.3.17',url:shanghai.url}],
  2:[{label:'StockCharts · 周期与压缩',url:'https://chartschool.stockcharts.com/table-of-contents/chart-analysis/what-are-charts'}],
  3:[{label:'StockCharts · 蜡烛图的部件、位置与合并',url:'https://chartschool.stockcharts.com/table-of-contents/chart-analysis/candlestick-charts/introduction-to-candlesticks'}],
  4:[{label:'StockCharts · 蜡烛图的部件、位置与合并',url:'https://chartschool.stockcharts.com/table-of-contents/chart-analysis/candlestick-charts/introduction-to-candlesticks'}],
  5:[{label:'StockCharts · 蜡烛图的部件、位置与合并',url:'https://chartschool.stockcharts.com/table-of-contents/chart-analysis/candlestick-charts/introduction-to-candlesticks'},
    {label:'腾讯行情 · 上证综指 2022 至 2024 年日记录',url:'https://web.ifzq.gtimg.cn/appstock/app/fqkline/get?param=sh000001,day,2022-01-01,2024-12-31,750,'},
    {label:'Chang 与 An（2019）· 第 146 至 148 页表 1 及组合检验',url:'https://www.scienpress.com/Upload/JAFB%2fVol%209_5_8.pdf'}],
}

const patternsSources = {
  1:[{label:'StockCharts · 蜡烛图的部件、位置与合并',url:'https://chartschool.stockcharts.com/table-of-contents/chart-analysis/candlestick-charts/introduction-to-candlesticks'},
    {label:'StockCharts · 乌云线的形状',url:'https://chartschool.stockcharts.com/table-of-contents/chart-analysis/candlestick-charts/candlestick-bearish-reversal-patterns'},
    {label:'百度百科 · 挽袖线的形态类型',url:'https://baike.baidu.com/item/挽袖线'}],
  2:[{label:'StockCharts · 蜡烛图的部件、位置与合并',url:'https://chartschool.stockcharts.com/table-of-contents/chart-analysis/candlestick-charts/introduction-to-candlesticks'},
    {label:'切入线 · 形态特征',url:'https://www.baike.com/wiki/切入线'}],
  3:[{label:'StockCharts · 缺口与缺口分析',url:'https://chartschool.stockcharts.com/table-of-contents/chart-analysis/gaps-and-gap-analysis'},
    {label:'上交所 · 交易规则 3.3.11',url:shanghai.url}],
  4:[{label:'StockCharts · 缺口与缺口分析',url:'https://chartschool.stockcharts.com/table-of-contents/chart-analysis/gaps-and-gap-analysis'}],
  5:[{label:'上交所 · 交易规则 3.3.11、3.3.13、3.3.17',url:shanghai.url}],
}

const tradesSources = {
  1:[{label:'成交量怎样数股数',url:'https://www.investopedia.com/terms/v/volume.asp'},
    {label:'上交所交易规则附件 1 · 5.2.2',url:shanghai.url}],
  2:[{label:'上交所交易规则附件 1 · 5.2.2',url:shanghai.url},
    {label:'StockCharts · 按成交量算均价',url:'https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-overlays/volume-weighted-average-price-vwap'}],
  3:[{label:'上交所交易规则附件 1 · 3.3.13、3.5.1、5.2.2',url:shanghai.url}],
  4:[{label:'成交量怎样数股数',url:'https://www.investopedia.com/terms/v/volume.asp'}],
  5:[{label:'章惠，2025 · 低位放量研究，3.2、4、5 节',url:'https://pdf.hanspub.org/orf_1702285.pdf'}],
}

const averagesSources = {
  1:[{label:'StockCharts · 简单移动平均与交叉',url:'https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-overlays/moving-averages-simple-and-exponential'}],
  2:[{label:'StockCharts · 简单移动平均与交叉',url:'https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-overlays/moving-averages-simple-and-exponential'}],
  3:[{label:'OANDA 日文图解 · 经纪商有招揽交易利益，仅核位置名称，不推荐开户或操作',url:'https://www.oanda.jp/lab-education/technical_analysis/moving_average/granville/'},
    {label:'上交所交易规则附件 1 · 3.1.4、3.1.5、3.3.8',url:shanghai.url}],
  4:[{label:'OANDA 日文图解 · 经纪商有招揽交易利益，仅核位置名称，不推荐开户或操作',url:'https://www.oanda.jp/lab-education/technical_analysis/moving_average/granville/'},
    {label:'上交所交易规则附件 1 · 3.1.4、3.1.5、3.3.8',url:shanghai.url}],
  5:[{label:'上交所交易规则附件 1 · 3.1.4、3.1.5、3.3.8',url:shanghai.url},
    {label:'Zhu 等，2015 · 综合指数，计入费用后的检验',url:'https://arxiv.org/pdf/1504.04254'},
    {label:'Lam、Dong 与 Yu，2019 · 分组研究，表 4',url:'https://www.econstor.eu/bitstream/10419/257024/1/economies-07-00092-v2.pdf'}],
  6:[{label:'StockCharts · 简单移动平均与交叉',url:'https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-overlays/moving-averages-simple-and-exponential'},
    {label:'Zhu 等，2015 · 综合指数，计入费用后的检验',url:'https://arxiv.org/pdf/1504.04254'},
    {label:'Lam、Dong 与 Yu，2019 · 分组研究，表 4',url:'https://www.econstor.eu/bitstream/10419/257024/1/economies-07-00092-v2.pdf'}],
}

const watchSources = {
  1:[{label:'上交所 · 交易规则 5.2.1、11.5 第六至八项、4.1.1 至 2',url:shanghai.url}],
  2:[{label:'上交所 · 交易规则 3.2.9 至 10、3.3.1、3.5.5',url:shanghai.url}],
  3:[{label:'上交所 · 交易规则 2.4.2',url:shanghai.url}],
  4:[{label:'上交所 · 交易规则 2.4.2、3.3.1、4.1.3、5.2.1',url:shanghai.url}]
}

const chargesSources = {
  1:tradeRules('3.3.8、6.7','3.3.8'),
  2:brokerFees,
  3:[transferFee,...feeTables],
  4:[stampTax,...feeTables],
  5:[...brokerFees,transferFee,stampTax,...feeTables,{label:'上交所 · 交易规则 3.3.11',url:shanghai.url}]
}

const dailyLimits = [
  ...mainland,
  {label:'上交所 · 主板 ST、*ST 新比例',url:'https://www.sse.com.cn/aboutus/mediacenter/hotandd/c/c_20260424_10816474.shtml'},
  {label:'北交所涨跌幅 · 权限对照页（转述）',url:'https://stockinsky.com/trading-rules/permissions'}
]
const volatility = [
  {label:'美国金融业监管局 · 个股暂停与全市场熔断',url:'https://www.finra.org/investors/insights/guardrails-market-volatility'}
]
const luld = {label:'美国限价计划 · 触线、退出与暂停（12 月 28 日核实）',url:'https://www.luldplan.com/'}
const archives = [
  {label:'英特尔 · 2024 年 8 月 2 日（路透，经雅虎转述）',url:'https://sg.finance.yahoo.com/news/intel-shares-set-record-28-170652330.html'},
  {label:'英伟达 · 2025 年 1 月 27 日（路透，经 Dawn 转述）',url:'https://www.dawn.com/news/1888233'},
  {label:'英伟达 · 2025 年 1 月 27 日（彭博转述）',url:'https://www.bloomberg.com/news/articles/2025-01-27/asml-sinks-as-china-ai-startup-triggers-panic-in-tech-stocks'}
]
const hours = {label:'纽约证券交易所 · 交易时段（转述）',url:'https://www.nyse.com/markets/hours-calendars'}
const matching = [
  {label:'上交所 · 同价顺序与成交价（3.5.1、3.5.3）',url:shanghai.url},
  {label:'深交所 · 同价顺序与成交价（3.4）',url:shenzhen.url}
]
const closingRules = [
  {label:'上交所 · 收盘价（4.1.3）',url:shanghai.url},
  {label:'深交所 · 收盘价（4.2.3）',url:shenzhen.url}
]
const afterHours = {label:'FINRA · 盘后交易与正式收盘价',url:'https://www.finra.org/investors/insights/extended-hours-trading'}
const allocation = {label:'纽交所 · 同价订单怎样分配',url:'https://www.nyse.com/trade/parity-priority-explainer'}
const comparison = [
  {label:'上交所 · 时段、买卖、同价顺序与收盘价（2.4、3.1、3.3、3.5、4.1.3）',url:shanghai.url},
  {label:'深交所 · 买卖、同价顺序与收盘价（3.1、3.3、3.4、4.2.3）',url:shenzhen.url},
  allocation,...volatility,luld,
  {label:'新华网 · 卖出时的印花税（转述）',url:'https://www.news.cn/2023-08/28/c_1212260850.htm'},
  hours,
  {label:'美国金融业监管局 · 日内买卖通知（转述）',url:'https://www.finra.org/rules-guidance/notices/26-10'},
  {label:'美国证监会 · 第 31 条费率公告',url:'https://www.sec.gov/rules-regulations/fee-rate-advisories/2026-2'},
  {label:'美国证监会 · 谁缴这笔监管费',url:'https://www.sec.gov/answers/sec31.htm'}
]

export const annualRelease = {label:'英伟达 2026 财年公告',url:'https://nvidianews.nvidia.com/news/nvidia-announces-financial-results-for-fourth-quarter-and-fiscal-2026'}

const candlesticks = {
  label:'StockCharts，蜡烛图基础',
  url:'https://chartschool.stockcharts.com/table-of-contents/chart-analysis/candlestick-charts/introduction-to-candlesticks'
}

const indicatorsRefs={
  code:{label:'MyTT · 指标算法和起点',url:'https://raw.githubusercontent.com/mpquant/MyTT/main/MyTT.py'},
  mean:{label:'StockCharts · 移动平均线',url:'https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-overlays/moving-averages-simple-and-exponential'},
  rsi:{label:'StockCharts · RSI 的第一笔和递推',url:'https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/relative-strength-index-rsi'},
  boll:{label:'StockCharts · 布林线',url:'https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-overlays/bollinger-bands'},
  cci:{label:'StockCharts · CCI 与平均偏差',url:'https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/commodity-channel-index-cci'},
  macd:{label:'StockCharts · MACD 与原差柱',url:'https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/macd-moving-average-convergence-divergence-oscillator'},
  evidence:{label:'Ni 等，2022 · 式 6 和表 3 后的讨论',url:'https://jfin-swufe.springeropen.com/articles/10.1186/s40854-022-00358-1'}
}
const indicatorsSources={
  1:[indicatorsRefs.rsi,indicatorsRefs.code],
  2:[indicatorsRefs.code,indicatorsRefs.rsi,indicatorsRefs.evidence],
  3:[indicatorsRefs.code,indicatorsRefs.mean],
  4:[indicatorsRefs.boll,indicatorsRefs.cci],
  5:[indicatorsRefs.macd,indicatorsRefs.code]
}

const trendsRefs={
  line:{label:'StockCharts · 趋势线和第三点',url:'https://chartschool.stockcharts.com/table-of-contents/chart-analysis/trend-lines'},
  flag:{label:'StockCharts · 旗杆、平行边和尖旗',url:'https://chartschool.stockcharts.com/table-of-contents/chart-analysis/chart-patterns/flag-pennant'},
  rise:{label:'上升三角形',url:'https://chartschool.stockcharts.com/table-of-contents/chart-analysis/chart-patterns/ascending-triangle'},
  fall:{label:'下降三角形',url:'https://chartschool.stockcharts.com/table-of-contents/chart-analysis/chart-patterns/descending-triangle'},
  sym:{label:'对称三角形',url:'https://chartschool.stockcharts.com/table-of-contents/chart-analysis/chart-patterns/symmetrical-triangle'},
  up:{label:'上升楔形',url:'https://chartschool.stockcharts.com/table-of-contents/chart-analysis/chart-patterns/rising-wedge'},
  down:{label:'下降楔形',url:'https://chartschool.stockcharts.com/table-of-contents/chart-analysis/chart-patterns/falling-wedge'},
  rect:{label:'矩形',url:'https://chartschool.stockcharts.com/table-of-contents/chart-analysis/chart-patterns/rectangle'},
  test:{label:'Zhu 等 · 扣除成本后再检验',url:'https://arxiv.org/pdf/1504.04254'},
  template:{label:'Lobão 等 · 上证综指的旗形模板',url:'https://doi.org/10.1002/ise3.62'}
}
const trendsSources={
  1:[trendsRefs.line],
  2:[trendsRefs.line,trendsRefs.flag],
  3:[trendsRefs.rise,trendsRefs.fall,trendsRefs.sym,trendsRefs.up,trendsRefs.down,trendsRefs.rect],
  4:[trendsRefs.flag,trendsRefs.sym,trendsRefs.rect,trendsRefs.template],
  5:[trendsRefs.rise,trendsRefs.test]
}

const turnsRefs={
  doubleHigh:{label:'StockCharts · 双顶',url:'https://chartschool.stockcharts.com/table-of-contents/chart-analysis/chart-patterns/double-top-reversal'},
  doubleLow:{label:'双底',url:'https://chartschool.stockcharts.com/table-of-contents/chart-analysis/chart-patterns/double-bottom-reversal'},
  headHigh:{label:'头肩顶',url:'https://chartschool.stockcharts.com/table-of-contents/chart-analysis/chart-patterns/head-and-shoulders-top'},
  headLow:{label:'头肩底',url:'https://chartschool.stockcharts.com/table-of-contents/chart-analysis/chart-patterns/head-and-shoulders-bottom'},
  triple:{label:'三重底',url:'https://chartschool.stockcharts.com/table-of-contents/chart-analysis/chart-patterns/triple-bottom-reversal'},
  bowl:{label:'圆底',url:'https://chartschool.stockcharts.com/table-of-contents/chart-analysis/chart-patterns/rounding-bottom'},
  sharp:{label:'中文图解 · 正 V 和倒 V',url:'https://wiki.mbalib.com/wiki/V%E5%BD%A2%E5%8F%8D%E8%BD%AC'},
  dormant:{label:'潜伏底的轮廓',url:'https://wiki.mbalib.com/wiki/潜伏底'},
  island:{label:'Investopedia · 两边的缺口',url:'https://www.investopedia.com/terms/i/islandreversal.asp'},
  time:{label:'不同跨度的走势',url:'https://www.investopedia.com/terms/d/dowtheory.asp'}
}
const turnsSources={
  1:[turnsRefs.doubleHigh,turnsRefs.doubleLow],
  2:[turnsRefs.headHigh,turnsRefs.headLow,turnsRefs.triple],
  3:[turnsRefs.bowl,turnsRefs.sharp,turnsRefs.dormant],
  4:[turnsRefs.island],
  5:[turnsRefs.time]
}

const exitsRefs={
  shRules:{label:'上交所 · 交易规则及暂缓条文',url:'https://www.sse.com.cn/lawandrules/sselawsrules2025/trade/universal/c/c_20260424_10816492.shtml'}
}
const sellRules=[
  {label:'上交所 · 申报方式、主板 3.3.14 和科创板 6.8',url:shanghai.url},
  {label:'深交所 · 申报方式及卖出限价 3.3.16',url:shenzhen.url}
]
const exitsSources={
  1:sellRules,
  2:[exitsRefs.shRules],
  3:sellRules,
  4:[exitsRefs.shRules],
  5:[]
}

const nightsRefs={
  annual:{label:'联邦公报 · 年报和季报期限',url:'https://www.federalregister.gov/documents/2005/12/27/05-24479/revisions-to-accelerated-filer-definition-and-accelerated-deadlines-for-filing-periodic-reports'},
  holiday:{label:'法定假日顺延',url:'https://www.law.cornell.edu/cfr/text/17/240.0-3'},
  current:{label:'定期季报 13a-13',url:'https://www.law.cornell.edu/cfr/text/17/240.13a-13'},
  news:{label:'业绩事项 8-K',url:'https://www.federalregister.gov/documents/2004/03/25/04-6332/additional-form-8-k-disclosure-requirements-and-acceleration-of-filing-date'},
  foreign:{label:'外国发行人年报',url:'https://www.federalregister.gov/documents/2008/10/06/E8-22760/foreign-issuer-reporting-enhancements'},
  foreignNews:{label:'6-K 及时提供',url:'https://www.law.cornell.edu/cfr/text/17/240.13a-16'},
  real:{label:'英伟达 · 2026 财年第四季及全年业绩公告',url:'https://investor.nvidia.com/news/press-release-details/2026/NVIDIA-Announces-Financial-Results-for-Fourth-Quarter-and-Fiscal-2026/default.aspx'},
  holdings:{label:'13F 持仓范围',url:'https://www.law.cornell.edu/cfr/text/17/240.13f-1'},
  when:{label:'联邦公报 · 申报期限',url:'https://www.federalregister.gov/documents/2022/06/30/2022-13936/electronic-submission-of-applications-for-orders-under-the-advisers-act-and-the-investment-company'},
  who:{label:'Form 4 的申报人',url:'https://www.law.cornell.edu/cfr/text/17/240.16a-2'},
  what:{label:'董事的交易申报',url:'https://www.law.cornell.edu/cfr/text/17/240.16a-3'},
  report:{label:'联邦公报 · 两工作日',url:'https://www.federalregister.gov/documents/2002/09/03/02-22301/ownership-reports-and-trading-by-officers-directors-and-principal-security-holders'},
  after:{label:'Barinov 等 · 公告后表现研究',url:'https://mpra.ub.uni-muenchen.de/71015/4/MPRA_paper_71015.pdf'}
}
const zoneSources=[
  {label:'时区数据库 · 纽约（US）',url:'https://raw.githubusercontent.com/eggert/tz/main/northamerica'},
  {label:'时区数据库 · 悉尼（AN）',url:'https://raw.githubusercontent.com/eggert/tz/main/australasia'}
]
const nightsSources={
  1:[nightsRefs.annual,nightsRefs.current,nightsRefs.holiday,nightsRefs.news,nightsRefs.foreign,nightsRefs.foreignNews],
  2:[nightsRefs.after],
  3:[nightsRefs.real],
  4:[nightsRefs.holdings,nightsRefs.when,nightsRefs.who,nightsRefs.what,nightsRefs.report],
  5:[nightsRefs.after,...zoneSources,afterHours]
}

const fundsRefs={
  sp:{label:'标普美国指数方法',url:'https://www.spglobal.com/spdji/en/documents/methodologies/methodology-sp-us-indices.pdf'},
  nas:{label:'纳斯达克 100 官方说明',url:'https://indexes.nasdaqomx.com/Index/Overview/NDX'},
  dow:{label:'道琼斯平均指数方法',url:'https://www.spglobal.com/spdji/en/documents/methodologies/methodology-dj-averages.pdf'},
  notice:{label:'指数公司 2024-11-01 换人公告',url:'https://press.spglobal.com/2024-11-01-NVIDIA-and-Sherwin-Williams-Set-to-Join-Dow-Jones-Industrial-Average-Vistra-to-Join-Dow-Jones-Utility-Average'},
  basket:{label:'FINRA · 交易所交易产品',url:'https://www.finra.org/investors/investing/investment-products/exchange-traded-funds-and-products'},
  gap:{label:'Fidelity · 跟踪差异的解释',url:'https://www.fidelity.com/learning-center/investment-products/etf/tracking-error-and-tracking-difference'},
  long:{label:'SPIVA 美国 2025 年末报告',url:'https://www.spglobal.com/spdji/en/documents/spiva/spiva-us-year-end-2025.pdf'}
}
const fundsSources={
  1:[fundsRefs.sp,fundsRefs.nas,fundsRefs.dow,fundsRefs.notice],
  2:[fundsRefs.sp,fundsRefs.nas,fundsRefs.dow],
  3:[fundsRefs.dow,fundsRefs.notice],
  4:[fundsRefs.basket],
  5:[fundsRefs.gap,fundsRefs.long]
}

const lockedRefs={
  locked:{label:'汉典 · 套牢',url:'https://www.zdic.net/hans/%E5%A5%97%E7%89%A2'},
  sell:{label:'汉典 · 割肉',url:'https://www.zdic.net/hans/%E5%89%B2%E8%82%89'},
  trade:{label:'上交所 · 2026 年交易规则附件 1、3',url:'https://www.sse.com.cn/lawandrules/sselawsrules2025/trade/universal/c/c_20260424_10816492.shtml'},
  word:{label:'《重编国语辞典修订本》· 拔档（萌典收录）',url:'https://www.moedict.tw/%E6%8B%94%E6%AA%94'},
  dialect:{label:'MBA智库 · 拔档子',url:'https://wiki.mbalib.com/wiki/拔档子'}
}
const lockedSources={
  1:[lockedRefs.locked],
  2:[lockedRefs.sell,lockedRefs.trade],
  3:[lockedRefs.word,lockedRefs.dialect,lockedRefs.trade],
  4:[lockedRefs.trade],
  5:[lockedRefs.trade]
}

const noticesRefs={
  listing:{label:'上交所 · 股票上市规则附件一',url:'https://www.sse.com.cn/lawandrules/sselawsrules2025/stocks/mainipo/c/c_20260424_10816589.shtml'},
  trade:{label:'上交所 · 交易规则附件一、三',url:'https://www.sse.com.cn/lawandrules/sselawsrules2025/trade/universal/c/c_20260424_10816492.shtml'},
  audit:{label:'审计准则第 1502 号第九至十一条',url:'https://hkoffice.cicpa.org.cn/policy/202112/W020211221508402855220.pdf#page=4'},
  change:{label:'上交所修订说明',url:'https://www.sse.com.cn/aboutus/mediacenter/hotandd/c/c_20260424_10816474.shtml'},
  real:{label:'柏诚股份 2026-006 · 上市流通公告第 6 页',url:'https://big5.sse.com.cn/site/cht/www.sse.com.cn/disclosure/listedinfo/announcement/c/new/2026-04-03/601133_20260403_5KCF.pdf'},
  sell:{label:'证监会 · 大股东减持办法现行文本',url:'https://neris.csrc.gov.cn/falvfagui/rdqsHeader/mainbody?navbarId=1&secFutrsLawId=9da8b0e7910e44c4a693073ee3b926c9'},
  revision:{label:'证监会 · 修订决定及第 357 页起全文',url:'https://www.csrc.gov.cn/csrc/c101953/c7547341/7547341/files/%E9%99%84%E4%BB%B61%EF%BC%9A%E3%80%8A%E5%85%B3%E4%BA%8E%E4%BF%AE%E6%94%B9%E9%83%A8%E5%88%86%E8%AF%81%E5%88%B8%E6%9C%9F%E8%B4%A7%E8%A7%84%E7%AB%A0%E7%9A%84%E5%86%B3%E5%AE%9A%E3%80%8B.pdf#page=357'},
  concert:{label:'收购管理办法 · 一致行动人',url:'https://www.csrc.gov.cn/csrc/c106256/c1653983/1653983/files/166-7%E3%80%8A%E4%B8%8A%E5%B8%82%E5%85%AC%E5%8F%B8%E6%94%B6%E8%B4%AD%E7%AE%A1%E7%90%86%E5%8A%9E%E6%B3%95%E3%80%8B.pdf#page=45'},
  purchase:{label:'财政部 · 企业会计准则第 20 号',url:'https://kjs.mof.gov.cn/zt/kjzzss/kuaijizhunzeshishi/200806/t20080618_46228.htm'},
  impairment:{label:'财政部 · 企业会计准则第 8 号',url:'https://kjs.mof.gov.cn/zt/kjzzss/kuaijizhunzeshishi/200806/t20080618_46240.htm'}
}
const noticesSources={
  1:[noticesRefs.listing,noticesRefs.trade],
  2:[noticesRefs.listing,noticesRefs.audit,noticesRefs.trade,noticesRefs.change],
  3:[noticesRefs.listing],
  4:[noticesRefs.listing,noticesRefs.real],
  5:[noticesRefs.sell,noticesRefs.revision,noticesRefs.concert],
  6:[noticesRefs.purchase,noticesRefs.impairment,noticesRefs.listing]
}

const climateRefs={
  monkey:{label:'人民网 · 猴市一词的用例',url:'https://finance.people.com.cn/stock/n/2015/0125/c67815-26445099.html'},
  volume:{label:'上交所 · 每日股票情况',url:'https://www.sse.com.cn/market/stockdata/overview/day/'},
  survey:{label:'国家统计局 · 什么是采购经理指数',url:'https://www.stats.gov.cn/zs/tjws/tjzb/202301/t20230101_1903972.html'},
  abstract:{label:'北航学报 · 不同市场环境下投资者情绪研究摘要',url:'https://bhxb.buaa.edu.cn/bhsk/cn/article/id/9162'}
}
const climateSources={
  1:[],
  2:[climateRefs.monkey],
  3:[climateRefs.volume],
  4:[climateRefs.survey],
  5:[climateRefs.monkey,climateRefs.abstract]
}

const sentimentRefs={
  totals:{label:'上交所 · 每日股票情况',url:'https://www.sse.com.cn/market/stockdata/overview/day/'},
  exchange:{label:'上交所 · 交易规则附件一、三',url:'https://www.sse.com.cn/lawandrules/sselawsrules2025/trade/universal/c/c_20260424_10816492.shtml'},
  wrap:{label:'证券时报 · 反包的用语',url:'https://www.stcn.com/article/detail/3324158.html'},
  research:{label:'《基于股评的投资者情绪对股票市场的影响》摘要',url:'https://jmsc.tju.edu.cn/jmsc/article/abstract/20180405?st=search'}
}
const sentimentSources={
  1:[closingRules[0]],
  2:[sentimentRefs.totals],
  3:[closingRules[0],{label:'深交所 · 收盘价与前收盘价 4.2.3、5.2.3',url:shenzhen.url}],
  4:[],
  5:[sentimentRefs.wrap],
  6:[sentimentRefs.exchange,sentimentRefs.research]
}

const leadersRefs={
  industry:{label:'工信部 · 2023 年 10 月 20 日印发通知',url:'https://www.miit.gov.cn/jgsj/kjs/wjfb/art/2023/art_50316f76a9b1454b898c7bb2a5846b79.html'},
  robot:{label:'《人形机器人创新发展指导意见》第 4 页',url:'https://www.miit.gov.cn/cms_files/filemanager/1226211233/attach/20248/50f3ebcf5d4f4cdfab8e753056ff1f09.pdf#page=4'},
  research:{label:'张越艳等 · 行业动量与反转研究，第 3、8 至 11 页',url:'https://www.cfrn.com.cn/uploads/fileupload/3178/paper/1009180515567683.pdf'},
  total:{label:'上交所 · 每日股票情况',url:'https://www.sse.com.cn/market/stockdata/overview/day/'}
}
const leadersSources={
  1:[],
  2:[leadersRefs.industry,leadersRefs.robot],
  3:[leadersRefs.research],
  4:[leadersRefs.total],
  5:[leadersRefs.research]
}

const rotationRefs={
  exchange:{label:'上交所 · 交易规则附件一、三，盘后交易见 3.7',url:'https://www.sse.com.cn/lawandrules/sselawsrules2025/trade/universal/c/c_20260424_10816492.shtml'},
  study:{label:'2015 年沪深 A 股月度组合研究 · 样本与组合比较',url:'https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0137892'}
}
const rotationSources={
  1:[],
  2:[],
  3:[],
  4:[rotationRefs.exchange,{label:'深交所 · 盘后交易 3.6.3、3.6.8',url:shenzhen.url},rotationRefs.study],
  5:[rotationRefs.study]
}

const candidateRefs={
  shares:{label:'交易所披露的股本结构表，第 6 页',url:'https://big5.sse.com.cn/site/cht/www.sse.com.cn/disclosure/listedinfo/announcement/c/new/2026-04-03/601133_20260403_5KCF.pdf'},
  exchange:{label:'上交所交易规则，附件一、三',url:'https://www.sse.com.cn/lawandrules/sselawsrules2025/trade/universal/c/c_20260424_10816492.shtml'},
  enforcement:{label:'中国证监会公布的 2022 年典型案例，第十四项',url:'https://www.csrc.gov.cn/csrc/c100028/c7397653/content.shtml'},
  limits:{label:'Wan 等对沪深普通 A 股触限记录的研究，2015 年',url:'https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0120312'}
}
const candidateSources={
  1:[candidateRefs.exchange],
  2:[],
  3:[candidateRefs.shares,candidateRefs.exchange],
  4:[candidateRefs.exchange,candidateRefs.limits],
  5:[candidateRefs.enforcement],
  6:[candidateRefs.limits]
}

const phasesRefs={
  exchange:{label:'上交所交易规则，附件一、三',url:'https://www.sse.com.cn/lawandrules/sselawsrules2025/trade/universal/c/c_20260424_10816492.shtml'}
}
const phasesSources={
  1:[],
  2:[],
  3:[phasesRefs.exchange],
  4:[],
  5:[phasesRefs.exchange]
}

const tracesRefs={
  language:{label:'MBA 智库百科，洗盘的民间用法',url:'https://wiki.mbalib.com/wiki/洗盘'},
  estimate:{label:'AKShare 1.18.88 发布包，筹码分布的估计方法',url:'https://pypi.org/project/akshare/1.18.88/'},
  caseRecord:{label:'证监会 2023 年 3 月 24 日发布的典型案例，第十三项',url:'https://www.csrc.gov.cn/csrc/c100028/c7397653/content.shtml'},
  law:{label:'证券法，第五十五、二百二十六条',url:'https://fgk.chinatax.gov.cn/zcfgk/c100009/c5212252/content.html'},
  exchange:{label:'上交所交易规则及暂缓清单',url:'https://www.sse.com.cn/lawandrules/sselawsrules2025/trade/universal/c/c_20260424_10816492.shtml'}
}
const tracesSources={
  1:[],
  2:[tracesRefs.exchange],
  3:[tracesRefs.language,tracesRefs.exchange],
  4:[tracesRefs.estimate],
  5:[tracesRefs.caseRecord,tracesRefs.law]
}

const payoutRefs={
  adjust:{label:'上交所交易规则附件一、三，除权息与成交次序',url:'https://www.sse.com.cn/lawandrules/sselawsrules2025/trade/universal/c/c_20260424_10816492.shtml'},
  tax:{label:'财税〔2015〕101 号，个人股息红利差别化计税',url:'https://shanghai.chinatax.gov.cn/zcfw/zcfgk/grsds/201509/t418999.html'},
  period:{label:'财税〔2012〕85 号，持有期限与扣缴操作',url:'https://shanghai.chinatax.gov.cn/zcfw/zcfgk/grsds/201211/t400938.html'},
  face:{label:'国税发〔1994〕89 号，第十一项红股票面金额',url:'https://shanghai.chinatax.gov.cn/zcfw/zcfgk/grsds/200402/t288592.html'}
}
const payoutSources={
  1:[payoutRefs.adjust,payoutRefs.tax],
  2:[payoutRefs.tax,payoutRefs.period,payoutRefs.face],
  3:[payoutRefs.adjust,payoutRefs.tax,payoutRefs.period,payoutRefs.face],
  4:[],
  5:[payoutRefs.adjust]
}

const rankingsRefs={
  sh:{label:'上交所交易规则与暂缓清单，第 5.4、6.9、6.10 节',url:'https://www.sse.com.cn/lawandrules/sselawsrules2025/trade/universal/c/c_20260424_10816492.shtml'},
  notice:{label:'深交所交易规则修订通知',url:'https://www.szse.cn/lawrules/rule/trade/current/t20260424_620190.html'},
  sz:{label:'深交所交易规则，5.4.1 至 5.4.3、5.4.7',url:'https://docs.static.szse.cn/www/lawrules/rule/trade/current/W020260424690713155663.pdf'},
  north:{label:'沪港通业务实施办法第四十七条',url:'https://www.sse.com.cn/lawandrules/sselawsrules2025/global/hkexsc/c/c_20251017_10795123.shtml'},
  shList:{label:'上交所交易公开信息',url:'https://www.sse.com.cn/disclosure/diclosure/public/'},
  szList:{label:'深交所竞价交易公开信息',url:'https://www.szse.cn/disclosure/deal/public/index.html'},
  flow:{label:'Tushare 资金流向，按主动单分档',url:'https://tushare.pro/document/2?doc_id=170'},
  fields:{label:'Tushare 另一组资金流向字段',url:'https://tushare.pro/document/2?doc_id=349'},
  attention:{label:'Zhai、Hou、Li，2020 年龙虎榜关注度研究',url:'https://journals.vilniustech.lt/index.php/JBEM/article/download/11836/9712'},
  broker:{label:'《财经研究》2020 年摘要，一家券商的账户样本',url:'https://api.openalex.org/works/W3033496455'}
}
const rankingsSources={
  1:[rankingsRefs.sh,rankingsRefs.notice,rankingsRefs.sz],
  2:[rankingsRefs.sh,rankingsRefs.sz,rankingsRefs.north],
  3:[rankingsRefs.flow,rankingsRefs.fields,rankingsRefs.attention],
  4:[rankingsRefs.sh,rankingsRefs.sz,rankingsRefs.shList,rankingsRefs.szList],
  5:[rankingsRefs.attention,rankingsRefs.broker]
}

const queueingRefs={
  sh:{label:'上交所交易规则附件一、三，买卖先后与当日可卖数',url:'https://www.sse.com.cn/lawandrules/sselawsrules2025/trade/universal/c/c_20260424_10816492.shtml'},
  wan:{label:'Wan 等，2015 年沪深普通 A 股触限日研究',url:'https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0120312'},
  accounts:{label:'Chen 等，深交所普通股票和账户样本',url:'https://www.princeton.edu/~wxiong/papers/PriceLimit.pdf'},
  abstract:{label:'2017 年工作论文摘要，涨跌停与交易行为',url:'https://ideas.repec.org/p/nbr/nberwo/24014.html'}
}
const queueingSources={
  1:[queueingRefs.sh],
  2:[queueingRefs.sh],
  3:[queueingRefs.sh],
  4:[queueingRefs.wan,queueingRefs.accounts,queueingRefs.abstract],
  5:[queueingRefs.sh]
}

const leverageRefs={
  fed:{label:'美联储 Reg T 第 220.12 条，买入与卖空要求',url:'https://www.federalreserve.gov/frrs/regulations/section-22012-supplement-margin-requirements.htm'},
  edition:{label:'美联储修订原文，第 56 页',url:'https://www.federalreserve.gov/boarddocs/press/boardacts/1997/199712232/R-0905.pdf'},
  finra:{label:'美国金融业监管局 4210，开仓与维持的要求',url:'https://www.finra.org/rules-guidance/rulebooks/finra-rules/4210'},
  warning:{label:'美国金融业监管局 2264，借款交易的风险',url:'https://www.finra.org/rules-guidance/rulebooks/finra-rules/2264'},
  interpret:{label:'4210 现行解释，净值和例外',url:'https://www.finra.org/rules-guidance/guidance/interps-4210'},
  notice:{label:'通知 21-24，全额付款、下跌和提款',url:'https://www.finra.org/rules-guidance/notices/21-24'},
  start:{label:'通知 26-10，盘中要求',url:'https://www.finra.org/rules-guidance/notices/26-10'},
  transition:{label:'通知 26-11，过渡安排',url:'https://www.finra.org/rules-guidance/notices/26-11'},
  intraday:{label:'美国金融业监管局，过渡期问答',url:'https://www.finra.org/investors/insights/intraday-margin-requirements'},
  borrow:{label:'美国证交会投教，借股、费用与分红',url:'https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-bulletins-51'},
  recall:{label:'券商业务示例，找替代券和提前买回',url:'https://www.interactivebrokers.com/support/faq/content/overview-short-stock-buy-ins-1169378013'},
  shorts:{label:'Boehmer 等，纽约证券交易所卖空订单研究',url:'https://www.cis.upenn.edu/~mkearns/finread/informed_shorts.pdf'},
  day:{label:'Garvey 和 Murphy，日内交易样本研究',url:'https://www.nuff.ox.ac.uk/Users/MurphyA/Active%20Traders.pdf'},
  daily:{label:'美国金融业监管局，每日目标和多日回报',url:'https://www.finra.org/investors/insights/lowdown-leveraged-and-inverse-exchange-traded-products'},
  model:{label:'Avellaneda 和 Zhang，2010 年基金研究',url:'https://math.nyu.edu/inmemoriam/avellaneda/SIAMLETFS.pdf'}
}
const leverageSources={
  1:[leverageRefs.warning],
  2:[leverageRefs.fed,leverageRefs.edition,leverageRefs.finra,leverageRefs.interpret,leverageRefs.notice,leverageRefs.start,leverageRefs.transition,leverageRefs.intraday,leverageRefs.day],
  3:[leverageRefs.finra,leverageRefs.warning],
  4:[leverageRefs.borrow,leverageRefs.recall,leverageRefs.shorts],
  5:[leverageRefs.fed,leverageRefs.edition,leverageRefs.finra,leverageRefs.interpret,leverageRefs.notice,leverageRefs.warning],
  6:[leverageRefs.daily,leverageRefs.model]
}

const distributionsRefs={
  dividend:{label:'美国证监会投教对除息日和登记日的说明',url:'https://www.investor.gov/introduction-investing/investing-basics/glossary/ex-dividend-dates-when-are-you-entitled-stock-and'},
  date:{label:'FINRA 11140(b)',url:'https://www.finra.org/rules-guidance/rulebooks/finra-rules/11140'},
  irs:{label:'美国国税局非居民股息预扣',url:'https://www.irs.gov/individuals/international-taxpayers/federal-income-tax-withholding-and-reporting-on-other-kinds-of-us-source-income-paid-to-nonresident-aliens'},
  agreement:{label:'中美税收协定第九条第 1、2、4 款',url:'https://www.irs.gov/pub/irs-trty/china.pdf#page=8'},
  form:{label:'W-8BEN 填表说明',url:'https://www.irs.gov/instructions/iw8ben'},
  notice:{label:'英伟达 2024-05-22 公告开头的拆股安排',url:'https://investor.nvidia.com/news/press-release-details/2024/NVIDIA-Announces-Financial-Results-for-First-Quarter-Fiscal-2025/'},
  report:{label:'英伟达后续季报附注 1',url:'https://www.sec.gov/Archives/edgar/data/1045810/000104581024000316/nvda-20241027.htm'},
  split:{label:'美国证监会拆股词条',url:'https://www.investor.gov/introduction-investing/investing-basics/glossary/stock-split'},
  release:{label:'闪迪 2025-02-24 公告',url:'https://www.sandisk.com/company/newsroom/press-releases/2025/sandisk-celebrates-nasdaq-listing-after-completing-separation'},
  ratio:{label:'闪迪向美国证监会提交的说明书 S-5 附近',url:'https://www.sec.gov/Archives/edgar/data/2023554/000119312526057313/d70029d424b7.htm'},
  spin:{label:'分拆投教',url:'https://www.investor.gov/introduction-investing/investing-basics/glossary/spin-offs'},
  employee:{label:'美国证监会工作人员关于净发行的报告',url:'https://www.sec.gov/files/negative-net-equity-issuance-dec-2020.pdf'},
  basic:{label:'公开报表每股收益计算说明',url:'https://www.sec.gov/Archives/edgar/data/108385/000010838521000054/R9.htm'}
}
const distributionsSources={
  1:[distributionsRefs.dividend,distributionsRefs.date],
  2:[distributionsRefs.irs,distributionsRefs.agreement,distributionsRefs.form,
    {label:'美国国税局 · 协定税率表一（2023 年 5 月）',url:'https://www.irs.gov/pub/irs-lbi/tax-treaty-table-1.pdf'},
    {label:'澳大利亚税务局 · 境外股息申报（2023 年版）',url:'https://www.ato.gov.au/forms-and-instructions/you-and-your-shares-2023/dividends-and-non-resident-companies-and-shareholders'},
    {label:'澳大利亚税务局 · 外国所得税抵免（2024 年版）',url:'https://www.ato.gov.au/forms-and-instructions/foreign-income-tax-offset-rules-guide-2024/when-a-fito-applies'}],
  3:[distributionsRefs.notice,distributionsRefs.report,distributionsRefs.split],
  4:[distributionsRefs.release,distributionsRefs.ratio,distributionsRefs.spin],
  5:[distributionsRefs.employee,distributionsRefs.basic],
  6:[distributionsRefs.employee,distributionsRefs.basic]
}

const screenRefs={
  issue:{label:'上海市场首次公开发行股票网上发行实施细则，2025 年 3 月修订及通知',url:'https://www.sse.com.cn/lawandrules/sselawsrules2025/stocks/issue/c/c_20250515_10778982.shtml'},
  szIndex:{label:'深交所现行发行承销目录',url:'https://www.szse.cn/lawrules/rule/stock/issue/index.html'},
  szIssue:{label:'深圳市场首次公开发行股票网上发行实施细则',url:'https://www.szse.cn/lawrules/rule/stock/issue/P020190228664910292959.pdf'},
  access:{label:'深交所，创业板投资者适当性管理办法',url:'https://www.szse.cn/disclosure/notice/general/t20200427_576495.html'},
  sh:{label:'上交所，交易规则和上市初期临时停牌',url:'https://www.sse.com.cn/lawandrules/sselawsrules2025/trade/universal/c/c_20260424_10816492.shtml'},
  notice:{label:'深交所，2026 年交易规则实施通知',url:'https://www.szse.cn/lawrules/rule/trade/current/t20260424_620190.html'},
  sz:{label:'深交所，交易规则正文',url:'https://docs.static.szse.cn/www/lawrules/rule/trade/current/W020260424690713155663.pdf'},
  ipo:{label:'东方财富，沪深新股的发行与首日价格',url:'https://data.eastmoney.com/xg/xg/default.html'},
  data:{label:'按上市日查逐只价格的记录',url:'https://datacenter-web.eastmoney.com/api/data/v1/get?reportName=RPTA_APP_IPOAPPLY&columns=SECURITY_CODE%2CTRADE_MARKET%2CISSUE_PRICE%2CLISTING_DATE%2COPEN_PRICE%2CLD_CLOSE_CHANGE%2CCLOSE_PRICE&filter=%28LISTING_DATE%3E%3D%272023-01-01%27%29%28LISTING_DATE%3C%272026-01-01%27%29&pageNumber=1&pageSize=1000&sortColumns=LISTING_DATE&sortTypes=-1&source=WEB&client=WEB'},
  paper:{label:'Bende Li，2026 年会议论文，新股早期表现与后续收益',url:'https://emcg.hbemdata.net/index.php/ojs/article/download/44/45'}
}
const screenSources={
  1:[],
  2:[screenRefs.sh,screenRefs.notice,screenRefs.sz],
  3:[screenRefs.issue,screenRefs.szIndex,screenRefs.szIssue,screenRefs.access,screenRefs.sh],
  4:[screenRefs.issue,screenRefs.szIndex,screenRefs.szIssue],
  5:[screenRefs.issue,screenRefs.szIndex,screenRefs.szIssue,screenRefs.sh,screenRefs.notice,screenRefs.sz,screenRefs.ipo,screenRefs.data,screenRefs.paper],
  6:[screenRefs.sh,screenRefs.notice,screenRefs.sz]
}

const rulesRefs={
  trade:{label:'上交所，主板常规交易的价格、数量与成交顺序',url:'https://www.sse.com.cn/lawandrules/sselawsrules2025/trade/universal/c/c_20260424_10816492.shtml'},
  terms:{label:'证券时报，打板和接力的用语示例',url:'https://www.stcn.com/article/detail/809707.html'},
  wan:{label:'Wan 等，2015 年触及涨跌停价格的研究',url:'https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0120312'},
  chen:{label:'Chen 等，涨停前后的交易及随后价格变化',url:'https://www.princeton.edu/~wxiong/papers/PriceLimit.pdf'}
}
const rulesSources={
  1:[rulesRefs.trade,rulesRefs.terms],
  2:[rulesRefs.terms],
  3:[rulesRefs.trade,rulesRefs.wan,rulesRefs.chen],
  4:[rulesRefs.wan,rulesRefs.chen],
  5:[rulesRefs.trade,rulesRefs.terms]
}

const gridRefs={
  market:{label:'上交所，交易规则附件一',url:'https://www.sse.com.cn/lawandrules/sselawsrules2025/trade/universal/c/c_20260424_10816492.shtml'},
  commission:{label:'证监发〔2002〕21 号，佣金最低收费',url:'https://neris.csrc.gov.cn/falvfagui/rdqsHeader/mainbody?navbarId=3&secFutrsLawId=b25a17fb262742f2aea99515380cf3bb&body='},
  transfer:{label:'中国结算，股票交易过户费调整通知',url:'https://www.chinaclear.cn/zdjs/gszb/202204/837e3c5031104aa099d6597ba381342a.shtml'},
  tax:{label:'财政部、税务总局 2023 年第 39 号公告',url:'https://szs.mof.gov.cn/zhengcefabu/202308/t20230827_3904226.htm'},
  base:{label:'上海市场收费表，证券交易印花税',url:'https://www.chinaclear.cn/zdjs/fbzyls/202611/c060a1fbd0034fdc97d7564379aae8c1/files/上海市场证券登记结算业务收费及代收税费一览表.pdf'},
  paper:{label:'Wang 等，2021 年日内买卖模拟研究',url:'https://arxiv.org/pdf/2103.13507'},
  grid:{label:'华宝证券，2024 年报告图 2、3，网格示例',url:'https://pdf.dfcfw.com/pdf/H301_AP202412121641283419_1.pdf'}
}
const gridSources={
  1:[gridRefs.market],
  2:[gridRefs.market,gridRefs.commission,gridRefs.transfer,gridRefs.tax,gridRefs.base],
  3:[gridRefs.market,gridRefs.commission,gridRefs.transfer,gridRefs.tax,gridRefs.base,gridRefs.paper],
  4:[gridRefs.market,gridRefs.commission,gridRefs.transfer,gridRefs.tax,gridRefs.base,gridRefs.grid],
  5:[gridRefs.commission,gridRefs.transfer,gridRefs.tax,gridRefs.base,gridRefs.grid]
}

const conditionsRefs={
  exchange:{label:'上交所，交易规则附件一',url:'https://www.sse.com.cn/lawandrules/sselawsrules2025/trade/universal/c/c_20260424_10816492.shtml'}
}
const conditionsSources={
  1:[conditionsRefs.exchange],
  2:[conditionsRefs.exchange],
  3:[conditionsRefs.exchange],
  4:[conditionsRefs.exchange],
  5:[conditionsRefs.exchange]
}

/** 只有 HTTP 原件的五份资料按篇名和条款查找，逐条原址记在 docs/sources.md。 */
export const creditIndex=[
  {label:'深交所 2026-05-22 通知',section:'股票期权业务指南，发布日实施'},
  {label:'附件一证券公司指南',section:'第三章一（一），个人投资者'},
  {label:'深交所期权专栏',section:'按品种查公告'},
  {label:'中金所适当性办法',section:'第 5 至 7 条和第 22 条'},
  {label:'操作指引',section:'中金所适当性操作指引第 3 至 8 条和第 16 条'}
]

const creditRefs={
  guide:{label:'证监会令第 117 号，两融业务管理办法',url:'https://www.csrc.gov.cn/csrc/c106256/c1654005/1654005/files/348d63279bf04b8cb224718d26a4f73c.pdf'},
  trade:{label:'上证发〔2023〕41 号，融资融券细则',url:'https://www.sse.com.cn/lawandrules/sselawsrules2025/trade/specific/margin/c/c_20250616_10782015.shtml'},
  start:{label:'全面注册制首批主板新股上市日期',url:'https://www.csrc.gov.cn/shanghai/c105566/c7402810/content.shtml'},
  directory:{label:'上交所，融资融券标的与调整',url:'https://www.sse.com.cn/services/tradingservice/margin/home/'},
  rules:{label:'上交所交易规则附件一',url:'https://www.sse.com.cn/lawandrules/sselawsrules2025/trade/universal/c/c_20260424_10816492.shtml'},
  ratio:{label:'上证发〔2026〕108 号，融资保证金比例',url:'https://www.sse.com.cn/lawandrules/sselawsrules2025/trade/specific/margin/c/c_20261122_10838633.shtml'},
  short:{label:'上证发〔2024〕98 号，融券保证金比例',url:'https://www.sse.com.cn/lawandrules/sselawsrules2025/trade/specific/margin/c/c_20250616_10782021.shtml'},
  limit:{label:'上证发〔2023〕157 号，限制股份',url:'https://www.sse.com.cn/lawandrules/sselawsrules2025/trade/specific/margin/c/c_20250616_10782023.shtml'},
  study:{label:'Bian 等，2021 年 3 月作者稿',url:'https://zhiguohe.net/wp-content/uploads/2023/12/b6441-china_leverage.pdf'},
  sh:{label:'上证发〔2017〕35 号，适当性管理',url:'https://www.sse.com.cn/lawandrules/sselawsrules2025/option/c/c_20250610_10781453.shtml'},
  shGuide:{label:'上证函〔2026〕1929 号，证券公司指南',url:'https://www.sse.com.cn/lawandrules/guide2025/options/c/c_20260609_10821179.shtml'},
  spec:{label:'上交所，股票期权合约规格',url:'https://www.sse.com.cn/assortment/options/contract/'}
}
const creditSources={
  1:[creditRefs.guide,creditRefs.trade],
  2:[creditRefs.guide,creditRefs.trade,creditRefs.start,creditRefs.directory,creditRefs.ratio],
  3:[creditRefs.guide,creditRefs.trade],
  4:[creditRefs.guide,creditRefs.trade,creditRefs.rules,creditRefs.study],
  5:[creditRefs.trade,creditRefs.short,creditRefs.limit],
  6:[creditRefs.sh,creditRefs.shGuide,creditRefs.spec]
}

const graduationFees=[gridRefs.commission,gridRefs.transfer,gridRefs.tax,gridRefs.base]
const graduationSources={
  1:[gridRefs.market],2:[gridRefs.market,...graduationFees],3:[gridRefs.market,...graduationFees],
  4:[],5:graduationFees,6:graduationFees
}

const optionsRefs={
  occ:{label:'OCC 说明书入口',url:'https://www.theocc.com/company-information/documents-and-archives/options-disclosure-document'},
  guide:{label:'OCC，标准化期权的特点和风险（2024 年 6 月版）',url:'https://www.theocc.com/getmedia/a151a9ae-d784-4a15-bdeb-23a029f50b70/riskstoc.pdf'},
  rule:{label:'FINRA 规则 2360，审批、行权与指派',url:'https://www.finra.org/rules-guidance/rulebooks/finra-rules/2360'},
  effective:{label:'FINRA，规则生效通知',url:'https://www.finra.org/rules-guidance/notices/08-78'},
  occRule:{label:'OCC 规则入口，规则 805',url:'https://www.theocc.com/company-information/documents-and-archives/by-laws-and-rules'},
  oic:{label:'OIC，期权行权问答',url:'https://www.optionseducation.org/referencelibrary/faq/options-exercise'},
  cboe:{label:'Cboe 通告 RG08-073',url:'https://cdn.cboe.com/resources/regulation/circulars/regulatory/RG08-073.pdf'},
  finra:{label:'FINRA，认识期权',url:'https://www.finra.org/investors/investing/investment-products/options'},
  early:{label:'FINRA，提前指派',url:'https://www.finra.org/investors/insights/trading-options-understanding-assignment'},
  cutoff:{label:'FINRA，到期前资金不足与提前处置',url:'https://www.finra.org/investors/insights/zeroing-in-options-trading-strategy'},
  bs:{label:'布莱克–斯科尔斯模型，公开公式',url:'https://en.wikipedia.org/wiki/Black%E2%80%93Scholes_model#Black%E2%80%93Scholes_formula'},
  study:{label:'伦敦商学院，散户期权交易研究全文',url:'https://lbsresearch.london.edu/id/eprint/2827/'}
}
const optionsSources={
  1:[optionsRefs.occ,optionsRefs.guide],
  2:[optionsRefs.guide,optionsRefs.finra],
  3:[optionsRefs.guide,optionsRefs.study],
  4:[optionsRefs.bs,optionsRefs.guide],
  5:[optionsRefs.bs,optionsRefs.finra],
  6:[optionsRefs.guide,optionsRefs.finra,optionsRefs.early],
  7:[optionsRefs.finra,optionsRefs.cutoff,optionsRefs.rule,optionsRefs.effective,optionsRefs.occRule,optionsRefs.oic,optionsRefs.cboe]
}

const delistingRefs={
  ant:{label:'Anthropic 2026-11-20 发行完成公告',url:'https://www.anthropic.com/news/ipo-close'},
  offer:{label:'SpaceX 2026-06-11 最终招股书',url:'https://www.sec.gov/Archives/edgar/data/1181412/000162828026042639/spaceexplorationtechnologi.htm'},
  spcx:{label:'SpaceX 2026 年 6 月 15 日发行完成公告',url:'https://ir.spacex.com/updates/releases-details/2026/Space-Exploration-Technologies-Corp--Announces-Closing-of-Initial-Public-Offering-Including-Full-Exercise-of-Underwriters-Option-to-Purchase-Additional-Shares-2026-RgoR-Y1Vwh/default.aspx'},
  antOpen:{label:'纳斯达克，ANT 上市首日开盘价',url:'https://www.nasdaq.com/newsroom/anthropic-marks-ipo-at-nasdaq'},
  antHistory:{label:'Nasdaq，ANT 2026 年 11 月 19 日历史日表',url:'https://www.nasdaq.com/market-activity/stocks/ant/historical'},
  spcxHistory:{label:'Nasdaq，SPCX 2026 年 6 月 12 日历史日表',url:'https://www.nasdaq.com/market-activity/stocks/spcx/historical'},
  history:{label:'SpaceX，公司历史图',url:'https://ir.spacex.com/stock-information/default.aspx'},
  issue:{label:'SEC IPO 投教原文',url:'https://www.sec.gov/files/ipo-investorbulletin.pdf'},
  ritter:{label:'Ritter，2026 年 12 月 2 日长期回报表 16f',url:'https://site.warrington.ufl.edu/ritter/files/IPOs-long-run-returns-on-IPOs.pdf'},
  nApproval:{label:'纳斯达克，2025 年 1 月 17 日批准令',url:'https://www.sec.gov/files/rules/sro/nasdaq/2025/34-102245.pdf'},
  nTerms:{label:'纳斯达克，并股与普通整改条文',url:'https://www.sec.gov/files/rules/sro/nasdaq/2024/34-100767-ex5.pdf'},
  nLow:{label:'纳斯达克，2025 年 12 月 5 日批准令',url:'https://www.sec.gov/files/rules/sro/nasdaq/2025/34-104318.pdf'},
  nLowText:{label:'纳斯达克，极低买价手册修订',url:'https://www.sec.gov/files/rules/sro/nasdaq/2025/34-104318-ex5-1.pdf'},
  nValue:{label:'纳斯达克，2026 年 7 月 22 日批准令',url:'https://www.sec.gov/files/rules/sro/nasdaq/2026/34-105971.pdf'},
  nValueText:{label:'纳斯达克，上市证券市值条文',url:'https://www.sec.gov/files/rules/sro/nasdaq/2026/34-105747-ex5.pdf'},
  nStay:{label:'SEC 34-106338，2026 年 9 月 11 日复审令，第 3 页',url:'https://www.sec.gov/files/rules/other/2026/34-106338.pdf'},
  nStart:{label:'SEC 34-106594，2026 年 10 月 5 日起算安排，第 3 页',url:'https://www.sec.gov/files/rules/sro/nasdaq/2026/34-106594.pdf#page=3'},
  yApproval:{label:'纽交所，2025 年 1 月 15 日批准令',url:'https://www.sec.gov/files/rules/sro/nyse/2025/34-102201.pdf'},
  yTerms:{label:'纽交所，手册修订正文',url:'https://www.sec.gov/files/rules/sro/nyse/2025/34-102201-ex5.pdf'},
  yGuide:{label:'纽交所，2025 年 1 月 30 日指引',url:'https://www.nyse.com/publicdocs/nyse/markets/nyse/NYSE_2025_Annual_Guidance_Letter.pdf'},
  yLow:{label:'纽交所，2026 年 8 月 14 日批准令，现行实务和新收盘价门槛',url:'https://www.sec.gov/files/rules/sro/nyse/2026/34-106133.pdf'},
  otc:{label:'FINRA 场外交易说明',url:'https://www.finra.org/investors/insights/over-the-counter-equities-trading'},
  rights:{label:'SEC 破产与股权',url:'https://www.investor.gov/introduction-investing/investing-basics/glossary/bankruptcy'},
  scam:{label:'SEC 诈骗过程',url:'https://www.investor.gov/introduction-investing/investing-basics/glossary/pump-and-dump-schemes'},
  warn:{label:'FINRA 低价股警示',url:'https://www.finra.org/investors/insights/low-priced-stocks-big-problems'},
  sample:{label:'SEC 经济分析部门，White 2016 年的场外交易研究',url:'https://www.sec.gov/dera/staff-papers/white-papers/White_OutcomesOTCinvesting.pdf'}
}
const delistingSources={
  1:[delistingRefs.ant,delistingRefs.offer,delistingRefs.spcx,delistingRefs.antOpen,delistingRefs.antHistory,delistingRefs.spcxHistory,delistingRefs.history,delistingRefs.issue],
  2:[delistingRefs.issue,delistingRefs.ritter],
  3:[delistingRefs.nApproval,delistingRefs.nTerms,delistingRefs.yApproval,delistingRefs.yTerms,delistingRefs.yGuide],
  4:[delistingRefs.nApproval,delistingRefs.nTerms,delistingRefs.nLow,delistingRefs.nLowText,delistingRefs.nValue,delistingRefs.nValueText,delistingRefs.nStay,delistingRefs.nStart,delistingRefs.yApproval,delistingRefs.yTerms,delistingRefs.yGuide,delistingRefs.yLow],
  5:[delistingRefs.otc,delistingRefs.rights],
  6:[delistingRefs.scam,delistingRefs.warn,delistingRefs.sample]
}

const overnightRefs={
  fraction:{label:'美国证监会 · 碎股交易说明',url:'https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-bulletins/fractional'},
  outside:{label:'FINRA · 常规交易时段以外的买卖',url:'https://www.finra.org/investors/insights/extended-hours-trading'},
  day:{label:'美国证监会 · 当日有效的订单',url:'https://www.investor.gov/introduction-investing/investing-basics/glossary/day-order'},
  sec:{label:'美国证监会 · 交收终规 15c6-1(a)',url:'https://www.sec.gov/files/rules/final/2023/34-96930.pdf'},
  start:{label:'美国证监会 · 下一营业日交收执行日期',url:'https://www.sec.gov/newsroom/press-releases/2023-29'},
  finra:{label:'FINRA · 11320(b)、(e)',url:'https://www.finra.org/rules-guidance/rulebooks/finra-rules/11320'},
  funds:{label:'FINRA · 现金账户和频繁交易',url:'https://www.finra.org/investors/insights/frequent-intraday-trading'},
  trigger:{label:'FINRA · 5350(a) 止损委托',url:'https://www.finra.org/rules-guidance/rulebooks/finra-rules/5350'},
  halt:{label:'FINRA · 交易暂停与波动说明',url:'https://www.finra.org/investors/insights/guardrails-market-volatility'}
}
const overnightSources={
  1:[overnightRefs.fraction,overnightRefs.outside,...zoneSources],
  2:[overnightRefs.outside,overnightRefs.day],
  3:[overnightRefs.sec,overnightRefs.start,overnightRefs.finra,overnightRefs.funds],
  4:[nightsRefs.after,overnightRefs.outside,...zoneSources],
  5:[overnightRefs.trigger,overnightRefs.day,overnightRefs.halt],
  6:[overnightRefs.funds,overnightRefs.start]
}

/** 给课文和资料检查共用，避免另抄一份网址。 */
export function sourceList(id,part) {
  const items = sectionSources(id,part)
  const extra = additionalSources[id+'/'+part]
  if (!extra) return items
  // U7 的互动从末项读取换人公告和基金研究，其余章节从开头读原有资料。
  return id==='U7' ? [...extra,...items] : [...items,...extra]
}

/** @type {Record<string,{label:string,url:string}[]>} */
const additionalSources = {
  'F10/5':[
    {label:'Investor.gov，基金说明书里的费用表',url:'https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-bulletins/mutual-fund-and-etf-fees-and-expenses-investor-bulletin'}
  ],
  'F11/1':[
    {label:'英伟达 2026 财年年报，第 8 项及按市场列示的收入',url:'https://www.sec.gov/Archives/edgar/data/1045810/000104581026000021/nvda-20260125.htm'},
    {label:'FINRA，怎样读年报',url:'https://syndication.finra.org/content/using-financial-statements-evaluate-investment-opportunities'}
  ],
  'F15/4':[
    {label:'Sullivan、Timmermann、White，1999 年，换一段时间检验规则',url:'https://bashtage.github.io/kevinsheppard.com/files/teaching/mfe/advanced-econometrics/Sullivan_Timmermann_White.pdf#page=29'}
  ],
  'A5/2':[
    {label:'上交所投教，佣金上限和最低收费',url:'https://one.sse.com.cn/onething/gptz/'}
  ],
  'A6/3':[
    {label:'深交所，交易规则第 5.2.2 条的五档行情',url:'https://docs.static.szse.cn/www/lawrules/rule/trade/current/W020260424690713155663.pdf'}
  ],
  'A7/1':[
    {label:'广发证券，个股分时图上的均价线',url:'https://www.gf.com.cn/terminal/pages/blank325.html'},
    {label:'广发证券，大盘分时线的显示设置',url:'https://www.gf.com.cn/terminal/pages/blank370.html'}
  ],
  'A11/3':[
    {label:'FINRA，美股个股价格线与全市场熔断',url:'https://www.finra.org/investors/insights/guardrails-market-volatility'}
  ],
  'A12/3':[
    {label:'StockCharts，简单移动平均线的算法',url:'https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-overlays/moving-averages-simple-and-exponential'}
  ],
  'A13/1':[
    {label:'TradingView，RSI 的长度和价格设置',url:'https://www.tradingview.com/support/solutions/43000502338-relative-strength-index-rsi/'}
  ],
  'A26/2':[
    {label:'天津税务，资本公积转增股本的个税处理',url:'https://tianjin.chinatax.gov.cn/11200000000/0300/030005/20261229145346303.shtml'}
  ],
  'A27/5':[
    {label:'刘莉亚等，2020 年《财经研究》，龙虎榜和个人交易记录',url:'https://qks.sufe.edu.cn/J/j00001/Article/Html/A44c2c628-9dee-45e0-b8ab-0f112001e2d9'}
  ],
  'A29/3':[
    {label:'北交所，证券发行与承销管理细则第十条',url:'https://www.bse.cn/fxrz_list/200025384.html'}
  ],
  'A29/4':[
    {label:'超颖电子，2025 年 10 月 16 日网上申购及中签率公告',url:'https://static.cninfo.com.cn/finalpage/2025-10-16/1224714805.PDF#page=3'}
  ],
  'A32/3':[
    {label:'Moskowitz、Ooi、Pedersen，2012 年，时间序列动量研究',url:'https://pages.stern.nyu.edu/~lpederse/papers/TimeSeriesMomentum.pdf#page=1'}
  ],
  'A33/4':[
    {label:'国金证券，2023 版合同第六十至六十二条',url:'https://www.gjzq.com.cn/upload/file/202301/%E5%9B%BD%E9%87%91%E8%AF%81%E5%88%B8%E8%82%A1%E4%BB%BD%E6%9C%89%E9%99%90%E5%85%AC%E5%8F%B8%E8%9E%8D%E8%B5%84%E8%9E%8D%E5%88%B8%E5%90%88%E5%90%8C%EF%BC%882023%E7%89%88%EF%BC%890348072875.pdf#page=10'}
  ],
  'A33/3':[
    {label:'国金证券，2023 版合同第五十八至六十一条',url:'https://www.gjzq.com.cn/upload/file/202301/%E5%9B%BD%E9%87%91%E8%AF%81%E5%88%B8%E8%82%A1%E4%BB%BD%E6%9C%89%E9%99%90%E5%85%AC%E5%8F%B8%E8%9E%8D%E8%B5%84%E8%9E%8D%E5%88%B8%E5%90%88%E5%90%8C%EF%BC%882023%E7%89%88%EF%BC%890348072875.pdf#page=10'},
    {label:'国投证券，警戒线和平仓线',url:'https://www.essence.com.cn/business/security/rzrq'}
  ],
  'A33/5':[
    {label:'上海证监局，卖空风险',url:'https://www.csrc.gov.cn/shanghai/c105564/c1270103/content.shtml'}
  ],
  'A33/6':[
    {label:'上交所，期权买卖双方的风险',url:'https://edu.sse.com.cn/best/article/mcontent/c/4731115.shtml'}
  ],
  'U1/4':[
    {label:'澳洲储备银行，每澳元可兑换的外币金额',url:'https://www.rba.gov.au/statistics/frequency/exchange-rates.html'}
  ],
  'U2/2':[
    {label:'纽交所集团，2026 至 2028 年休市和提前收盘日历',url:'https://ir.theice.com/press/news-details/2025/NYSE-Group-Announces-2026-2027-and-2028-Holiday-and-Early-Closings-Calendar/default.aspx'}
  ],
  'U3/2':[
    {label:'纽交所 Arca，夜盘交易问答',url:'https://www.nyse.com/publicdocs/nyse/NYSE_Extended_Hours_Trading_FAQ.pdf'}
  ],
  'U4/5':[
    {label:'美联储，现金账户付款安排和例外',url:'https://www.federalreserve.gov/frrs/regulations/section-2208-cash-account.htm'}
  ],
  'U5/5':[
    {label:'Fidelity，条件有效期和订单有效期',url:'https://www.fidelity.com/bin-public/060_www_fidelity_com/documents/Conditional_Orders.pdf#page=1'}
  ],
  'U5/4':[
    {label:'Fidelity，订单类型和截止时间',url:'https://www.fidelity.com/trading/faqs-order-types'}
  ],
  'U6/5':[
    {label:'FINRA，成交后何时交收',url:'https://www.finra.org/investors/insights/understanding-settlement-cycles'},
    {label:'Fidelity，账户中可以立即提取的余额',url:'https://www.fidelity.com/products/stocksbonds/content/cash-available-to-withdraw.shtml'}
  ],
  'U7/1':[
    {label:'纳斯达克综合指数，证券入选条件',url:'https://beta.indexes.nasdaqomx.com/docs/methodology_COMP.pdf#page=1'}
  ],
  'U8/1':[
    {label:'FINRA 第 5330 条，现金分红时挂单怎样调价',url:'https://www.finra.org/rules-guidance/rulebooks/finra-rules/5330'}
  ],
  'U8/3':[
    {label:'FINRA 第 5330 条，拆股和并股后的挂单',url:'https://www.finra.org/rules-guidance/rulebooks/finra-rules/5330'},
    {label:'Schwab，跨日有效委托的处理',url:'https://www.schwab.com/legal/schwab-brokerage-account-agreement'}
  ],
  'U9/4':[
    {label:'IBKR，如何查借股费率',url:'https://www.interactivebrokers.com/support/faq/content/find-short-stock-fee-rate-28232609'}
  ],
  'U10/2':[
    {label:'盈透，看跌期权到期时没有股票怎么办',url:'https://www.interactivebrokers.com/support/faq/content/happens-expiration-if-long-put-40341891'},
    {label:'IBKR，到期交收和风险处理',url:'https://investors.interactivebrokers.com/en/trading/delivery-exercise-actions.php'}
  ],
  'U10/6':[
    {label:'FINRA 第 2360 条，卖出期权的审批',url:'https://www.finra.org/rules-guidance/rulebooks/finra-rules/2360'},
    {label:'FINRA 第 4210 条，保证金要求',url:'https://www.finra.org/rules-guidance/rulebooks/finra-rules/4210'},
    {label:'OIC，买回平仓和指派的先后',url:'https://www.optionseducation.org/referencelibrary/faq/options-assignment'}
  ],
  'U11/2':[
    {label:'澳大利亚 ASIC，发行披露的豁免条件',url:'https://www.asic.gov.au/regulatory-resources/fundraising/disclosure-documents-to-be-provided-to-potential-investors-when-raising-funds'},
    {label:'SEC 存档，招股书里的澳大利亚地区限制示例',url:'https://www.sec.gov/Archives/edgar/data/2080126/000119312526040029/d890989d424b4.htm'}
  ],
  'U11/6':[
    {label:'FINRA，社交平台诱导买入的风险',url:'https://syndication.finra.org/content/ramp-could-lead-you-dump'}
  ],
  'U11/5':[
    {label:'Investor.gov，公司合并',url:'https://www.investor.gov/introduction-investing/investing-basics/glossary/mergers'},
    {label:'Twitter 合并完成公告，原普通股改领现金的例子',url:'https://www.sec.gov/Archives/edgar/data/1418091/000119312522272772/d411753d8k.htm'}
  ],
}

function sectionSources(id,part) {
  if (id === 'U12') return overnightSources[part] ?? []
  if (id === 'U11') return delistingSources[part] ?? []
  if (id === 'U10') return optionsSources[part] ?? []
  if (id==='A34') return graduationSources[part]??[]
  if (id === 'A33') return creditSources[part] ?? []
  if (id === 'A32') return conditionsSources[part] ?? []
  if (id === 'A31') return gridSources[part] ?? []
  if (id === 'A30') return rulesSources[part] ?? []
  if (id === 'A29') return screenSources[part] ?? []
  if (id === 'A23') return candidateSources[part] ?? []
  if (id === 'A24') return phasesSources[part] ?? []
  if (id === 'A25') return tracesSources[part] ?? []
  if (id === 'A26') return payoutSources[part] ?? []
  if (id === 'A27') return rankingsSources[part] ?? []
  if (id === 'A28') return queueingSources[part] ?? []
  if (id === 'U9') return leverageSources[part] ?? []
  if (id === 'U8') return distributionsSources[part] ?? []
  if (id === 'A22') return rotationSources[part] ?? []
  if (id === 'A21') return leadersSources[part] ?? []
  if (id === 'A20') return sentimentSources[part] ?? []
  if (id === 'A19') return climateSources[part] ?? []
  if (id === 'A18') return noticesSources[part] ?? []
  if (id === 'A17') return lockedSources[part] ?? []
  if (id === 'U7') return fundsSources[part] ?? []
  if (id === 'U6') return nightsSources[part] ?? []
  if (id === 'A16') return exitsSources[part] ?? []
  if (id === 'A15') return turnsSources[part] ?? []
  if (id === 'A14') return trendsSources[part] ?? []
  if (id === 'A13') return indicatorsSources[part] ?? []
  if (id === 'A1') return entrySources[part] ?? []
  if (id === 'A2') return sessionSources[part] ?? []
  if (id === 'A3') return resaleSources[part] ?? []
  if (id === 'U1') return accessSources[part] ?? []
  if (id === 'U2') return marketSources[part] ?? []
  if (id === 'U4') return settleSources[part] ?? []
  if (id === 'U5') return triggerSources[part] ?? []
  if (id === 'A6') return quotesSources[part] ?? []
  if (id === 'A7') return intradaySources[part] ?? []
  if (id === 'A8') return watchSources[part] ?? []
  if (id === 'A9') return weekSources[part] ?? []
  if (id === 'A10') return patternsSources[part] ?? []
  if (id === 'A11') return tradesSources[part] ?? []
  if (id === 'A12') return averagesSources[part] ?? []
  if (id === 'A5') return chargesSources[part] ?? []
  if (id === 'F17') {
    if (part===1) return [
      {label:'最大回撤',url:'https://www.investopedia.com/terms/m/maximum-drawdown-mdd.asp'}
    ]
    if (part===2) return [
      {label:'胜率与赢输次数',url:'https://www.investopedia.com/terms/w/win-loss-ratio.asp'},
      {label:'盈亏比',url:'https://www.investopedia.com/terms/p/profit_loss_ratio.asp'},
      {label:'期望值',url:'https://www.investopedia.com/terms/e/expected-value.asp'}
    ]
    if (part===3) return [
      {label:'回测的做法与局限',url:'https://www.investopedia.com/terms/b/backtesting.asp'}
    ]
    if (part===4) return [
      {label:'Sullivan、Timmermann、White，1999 摘要',url:'https://ideas.repec.org/a/bla/jfinan/v54y1999i5p1647-1691.html'}
    ]
    if (part===5) return [
      {label:'SEC、NASAA 和 FINRA 联合提醒',url:'https://www.finra.org/investors/insights/artificial-intelligence-and-investment-fraud'}
    ]
    if (part===6) return [
      {label:'模拟交易的局限',url:'https://www.investopedia.com/terms/p/papertrade.asp'},
      {label:'美国商品交易模拟业绩披露条文 4.41(b)',url:'https://www.law.cornell.edu/cfr/text/17/4.41'},
      {label:'Barber、Odean，2000 摘要',url:'https://ideas.repec.org/a/bla/jfinan/v55y2000i2p773-806.html'}
    ]
  }
  if (id === 'F16') {
    if (part===1 || part===3) return [
      {label:'FINRA，社交媒体与从众',url:'https://www.finra.org/investors/insights/following-crowd-investing-and-social-media'}
    ]
    if (part===2) return [
      {label:'Arkes 与 Blumer，1985 摘要',url:'https://www.sciencedirect.com/science/article/abs/pii/0749597885900494'},
      {label:'沉没成本定义',url:'https://www.investopedia.com/terms/s/sunkcost.asp'}
    ]
  }
  if (id === 'F5' && part===1) return [...matching,allocation]
  if (id === 'F5' && part===3) return [{label:'深交所 · 委托与申报（3.1、3.2）',url:shenzhen.url}]
  if (id === 'F5' && part===4) return matching
  if (id === 'F5' && part===5) return [
    {label:'深交所 · 撤单确认与未成交部分（3.3.2、3.3.21）',url:shenzhen.url},
    {label:'《证券法》第五十五条',url:tracesRefs.law.url}
  ]
  if (id === 'F15') {
    if (part===1 || part===2) return [
      ...(part===1 ? [...closingRules,afterHours] : []),
      {label:'StockCharts，移动平均线',url:'https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-overlays/moving-averages-simple-and-exponential'}
    ]
    if (part===3) return [
      {label:'StockCharts，支撑与压力',url:'https://chartschool.stockcharts.com/table-of-contents/chart-analysis/support-and-resistance'}
    ]
    if (part===4) return [
      {label:'Brock、Lakonishok、LeBaron，1992 摘要',url:'https://ideas.repec.org/a/bla/jfinan/v47y1992i5p1731-64.html'},
      {label:'Marshall、Young、Rose，2007 摘要',url:'https://ideas.repec.org/a/ris/jofitr/0834.html'}
    ]
  }
  if (id === 'F14') {
    if (part === 4) return [
      {label:'Investopedia，成交量的定义',url:'https://www.investopedia.com/terms/v/volume.asp'}
    ]
    if (part === 3) return [candlesticks,
      {label:'Investopedia，昨收及其用途',url:'https://www.investopedia.com/terms/p/previousclose.asp'}
    ]
    if (part === 1) return [candlesticks,...closingRules]
    if (part === 2) return [candlesticks]
  }
  if (id === 'F13' && part === 3) return [
    {label:'经济增长与需求',url:'https://www.rba.gov.au/education/resources/explainers/economic-growth.html'},
    {label:'Damodaran，周期企业',url:'https://pages.stern.nyu.edu/~adamodar/pdfiles/papers/commodity.pdf'}
  ]
  if (id === 'F13' && part === 2) return [
    {label:'澳洲储备银行，通胀的成因',url:'https://www.rba.gov.au/education/resources/explainers/causes-of-inflation.html'}
  ]
  if (id === 'F13' && part === 1) return [
    {label:'澳洲储备银行，货币政策传导',url:'https://www.rba.gov.au/education/resources/explainers/the-transmission-of-monetary-policy.html'}
  ]
  if (id === 'F12' && part === 6) return [
    {label:'现值的定义与计算',url:'https://www.investopedia.com/terms/p/presentvalue.asp'}
  ]
  if (id === 'F12' && part === 5) return [
    {label:'SEC 报表指南',url:'https://www.sec.gov/about/reports-publications/investorpubsbegfinstmtguide'},
    {label:'市盈率',url:'https://pages.stern.nyu.edu/~adamodar/New_Home_Page/lectures/pe.html'}
  ]
  if (id === 'F12' && part === 4) return [
    {label:'市销率',url:'https://pages.stern.nyu.edu/~adamodar/New_Home_Page/lectures/ps.html'},
    {label:'SEC 报表指南',url:'https://www.sec.gov/about/reports-publications/investorpubsbegfinstmtguide'}
  ]
  if (id === 'F12' && part === 3) return [
    {label:'市净率',url:'https://pages.stern.nyu.edu/~adamodar/New_Home_Page/lectures/pbv.html'}
  ]
  if (id === 'F12' && part === 2) return [
    {label:'SEC 报表指南',url:'https://www.sec.gov/about/reports-publications/investorpubsbegfinstmtguide'},
    {label:'周期企业',url:'https://pages.stern.nyu.edu/~adamodar/pdfiles/papers/commodity.pdf'},
    {label:'市净率',url:'https://pages.stern.nyu.edu/~adamodar/New_Home_Page/lectures/pbv.html'}
  ]
  if (id === 'F12' && part === 1) return [
    {label:'IAS 33 概要',url:'https://www.ifrs.org/issued-standards/list-of-standards/ias-33-earnings-per-share/'},
    {label:'IAS 33 每股收益正文，2023 版（PDF）',url:'https://www.ifrs.org/content/dam/ifrs/publications/pdf-standards/english/2023/issued/part-a/ias-33-earnings-per-share.pdf#page=7'},
    {label:'SEC 报表指南',url:'https://www.sec.gov/about/reports-publications/investorpubsbegfinstmtguide'}
  ]
  if (id === 'F11' && part === 9) return [
    {label:'IFRS 15 概要',url:'https://www.ifrs.org/issued-standards/list-of-standards/ifrs-15-revenue-from-contracts-with-customers/'}
  ]
  if (id === 'F11' && part === 8) return [
    {label:'ROE 定义与算例',url:'https://www.investopedia.com/terms/r/returnonequity.asp'}
  ]
  if (id === 'F11' && part === 7) return [
    {label:'SEC，读财务报表',url:'https://www.sec.gov/about/reports-publications/investorpubsbegfinstmtguide'},
    {label:'IFRS 15 概要',url:'https://www.ifrs.org/issued-standards/list-of-standards/ifrs-15-revenue-from-contracts-with-customers/'}
  ]
  if (id === 'F11' && part === 6) return [
    {label:'SEC，读财务报表',url:'https://www.sec.gov/about/reports-publications/investorpubsbegfinstmtguide'}
  ]
  if (id === 'F11' && part === 5) return [
    {label:'SEC，读财务报表',url:'https://www.sec.gov/about/reports-publications/investorpubsbegfinstmtguide'},
    {label:'IFRS 15 概要',url:'https://www.ifrs.org/issued-standards/list-of-standards/ifrs-15-revenue-from-contracts-with-customers/'}
  ]
  if (id === 'F11' && part === 4) return [
    {label:'Damodaran，周期企业估值，第 2 至 4 页',url:'https://pages.stern.nyu.edu/~adamodar/pdfiles/papers/commodity.pdf'}
  ]
  if (id === 'F11' && part === 3) return [
    {label:'SEC，读财务报表',url:'https://www.sec.gov/about/reports-publications/investorpubsbegfinstmtguide'},
    {label:'CFI，利润率',url:'https://corporatefinanceinstitute.com/resources/accounting/profit-margin/'}
  ]
  if (id === 'F11' && part === 2) return [
    {label:'FINRA，如何了解一家企业',url:'https://www.finra.org/investors/investing/investment-products/stocks/evaluating-stocks'}
  ]
  if (id === 'F11' && part === 1) return [
    annualRelease,
    {label:'AMD',url:'https://www.amd.com/en/products/processors/desktops/ryzen.html'},
    {label:'英特尔',url:'https://www.intel.com/content/www/us/en/products/details/processors.html'},
    {label:'闪迪',url:'https://www.sandisk.com/products/ssd/internal-ssd'},
    {label:'SEC，读财务报表',url:'https://www.sec.gov/about/reports-publications/investorpubsbegfinstmtguide'}
  ]
  if (id === 'F10' && part === 5) return [
    {label:'Investor.gov，恢复分配比例',url:'https://www.investor.gov/introduction-investing/getting-started/asset-allocation'}
  ]
  if (id === 'F10' && part === 4) return [
    {label:'Investor.gov，定期定额',url:'https://www.investor.gov/introduction-investing/investing-basics/glossary/dollar-cost-averaging'},
    {label:'FINRA，定投的取舍',url:'https://www.finra.org/investors/insights/dollar-cost-averaging'}
  ]
  if (id === 'F10' && part === 3) return [
    {label:'澳洲储备银行，通胀的衡量',url:'https://www.rba.gov.au/education/resources/explainers/inflation-and-its-measurement.html'}
  ]
  if (id === 'F10' && part === 2) return [
    {label:'Investor.gov，费用',url:'https://www.investor.gov/introduction-investing/getting-started/understanding-fees'}
  ]
  if (id === 'F10' && part === 1) return [
    {label:'Investor.gov，复利',url:'https://www.investor.gov/introduction-investing/investing-basics/glossary/compound-interest'}
  ]
  if (id === 'F9' && part === 5) return [
    {label:'Investor.gov，资产分配',url:'https://www.investor.gov/introduction-investing/getting-started/asset-allocation'},
    {label:'债券问答',url:'https://www.investor.gov/introduction-investing/investing-basics/investment-products/bonds-or-fixed-income-products/bonds'}
  ]
  if (id === 'F9' && part === 4) return [
    {label:'FINRA，集中风险',url:'https://www.finra.org/investors/insights/concentration-risk'},
    {label:'英伟达 2026 财年公告',url:'https://nvidianews.nvidia.com/news/nvidia-announces-financial-results-for-fourth-quarter-and-fiscal-2026'},
    {label:'AMD 桌面处理器',url:'https://www.amd.com/en/products/processors/desktops/ryzen.html'},
    {label:'英特尔处理器',url:'https://www.intel.com/content/www/us/en/products/details/processors.html'},
    {label:'闪迪 2025 年公告',url:'https://www.sandisk.com/company/newsroom/press-releases/2025/sandisk-celebrates-nasdaq-listing-after-completing-separation'}
  ]
  if (id === 'F9' && part === 3) return [
    {label:'Investor.gov，指数基金',url:'https://www.investor.gov/introduction-investing/investing-basics/investment-products/mutual-funds-and-exchange-traded-4'},
    {label:'Investor.gov，ETF',url:'https://www.investor.gov/introduction-investing/investing-basics/investment-products/mutual-funds-and-exchange-traded-2'},
    {label:'深交所上市开放式基金（LOF）问答 · 2016 年 11 月 23 日',url:'https://www.szse.cn/www/investor/knowledge/fund/lof/t20161123_538832.html'}
  ]
  if (id === 'F9' && part === 2) return [
    {label:'中证指数，沪深300指数',url:'https://www.csindex.com.cn/#/indices/family/detail?indexCode=000300'},
    {label:'Investor.gov，指数基金',url:'https://www.investor.gov/introduction-investing/investing-basics/investment-products/mutual-funds-and-exchange-traded-4'}
  ]
  if (id === 'F9' && part === 1) return [
    {label:'FINRA，集中风险',url:'https://www.finra.org/investors/insights/concentration-risk'},
    {label:'Bessembinder，2018 摘要',url:'https://econpapers.repec.org/RePEc:eee:jfinec:v:129:y:2018:i:3:p:440-457'}
  ]
  if (id === 'F1' && part === 2) return [
    {label:'《储蓄管理条例》第二十四条 · 提前支取',url:'https://www.gov.cn/gongbao/content/2011/content_1860842.htm'}
  ]
  if (id === 'F1' && part === 1) return [
    {label:'深圳证监局 · 私发下载链接与查询办法',url:'https://www.csrc.gov.cn/shenzhen/c105615/c7638512/content.shtml'},
    {label:'浙江证监局 · 假平台上的数字',url:'https://www.csrc.gov.cn/zhejiang/c105670/c7633555/content.shtml'},
    {label:'四川证监局 · 领课进群的真实案例',url:'https://www.csrc.gov.cn/sichuan/c106369/c7561746/content.shtml'},
    {label:'重庆证监局 · 非法荐股',url:'https://www.csrc.gov.cn/chongqing/c106400/c7678018/content.shtml'},
    {label:'ASIC · 持牌登记册（Professional registers search）',url:'https://www.asic.gov.au/online-services/search-asic-registers/professional-registers-search'},
    {label:'ASIC Moneysmart · 投资者警示名单（Investor alert list）',url:'https://moneysmart.gov.au/check-and-report-scams/investor-alert-list'}
  ]
  if (id === 'F6' && part === 4) return [
    {label:'Barber、Odean（2000）· 论文原文，第 774、780、794 页',url:'https://faculty.haas.berkeley.edu/odean/papers/returns/Individual_Investor_Performance_Final.pdf'}
  ]
  if (id === 'U3') {
    if (part === 1) return [hours,...volatility,...archives]
    if (part === 4) return [hours,{label:'美国金融业监管局 · 常规时段以外的买卖',url:'https://www.finra.org/investors/insights/extended-hours-trading'}]
    if (part === 2) return [luld,...volatility]
    return volatility
  }
  if (id === 'A4') return part === 1 ? dailyLimits : mainland
  if (id === 'compare') return comparison
  if (id==='F3' && part===5) return [distributionsRefs.notice]
  if (id==='F2' && [3,4,5].includes(part)) {
    const articles = {3:'第五十九条、第一百一十二条',4:'第一百一十六条',5:'第四条、第二百三十六条'}
    return [{label:'《公司法》（2023 年修订）'+articles[part],url:'https://paper.people.com.cn/rmrb/html/2024-01/02/nw.D110000renmrb_20240102_1-13.htm'}]
  }
  if (id === 'F2' && part === 6) return [
    ...listing,
    {label:'证监会 · 警惕原始股诱饵 防范非法传销',url:'https://www.csrc.gov.cn/csrc/c106299/c1600718/content.shtml'},
    {label:'证监会 · 警惕以“境外上市”为名非法售卖“原始股”活动',url:'https://www.csrc.gov.cn/csrc/c106299/c5582750/content.shtml'}
  ]
  return []
}

/** @type {Record<string,string>} */
export const printSources = {
  'A21/1':'财联社 2024 年 5 月 13 日复盘，仅核对用语。',
  'A21/3':'财联社 2024 年 5 月 13 日复盘，仅核对用语。',
  'A21/5':'财联社 2024 年 5 月 13 日复盘，仅核对用语。',

  'A20/1':'财联社 2024 年 5 月 13 日复盘，仅核对用语。',
  'A20/3':'财联社 2024 年 5 月 13 日复盘，仅核对用语。',
  'A20/4':'财联社 2024 年 5 月 13 日复盘，仅核对用语。',

  'A19/1':'《市场常用词汇》第 21、27、28 项，仅核对用语。',
  'A19/2':'《市场常用词汇》第 21、27、28 项，仅核对用语。',
  'A19/5':'《市场常用词汇》第 21、27、28 项，仅核对用语。',

}

/** @type {Record<string,string>} */
const sourceNotes = {
  'U1/1':'《个人外汇管理办法》第三十七条看证件，第十七条要求相关境外投资通过有相应资格的境内金融机构办理。这里用 2007 年施行的文本，办理前请核对最新规定。《个人购汇申请书》列出的违规后果包括当年及之后连续两年不能享受便利化额度，还涉及行政处罚和个人征信。境外工资不受这份申请书约束，仍要另查适用规定。',
  'U1/2':'澳大利亚 Moneysmart 在 2026 年 12 月 10 日更新的页面列出了 ASIC 专业登记册和投资者警示名单的入口。核对提供服务的机构和它的授权范围。',
  'U4/4':'查 FINRA 的银行假日表。退伍军人节通常开市，但不交收。',
  'U8/2':'美国国税局按股息总额说明预扣。一般税率是 30%。查 2023 年 5 月协定税率表，符合相应条件的普通股息，澳大利亚一栏为 15%，中国一栏为 10%。税前 10 美元，扣 30%、15%、10% 分别收到 7、8.50、9 美元。澳大利亚申报只讲一般原则，参照税务局 2023、2024 年版，抵免要按个人情况确认。',
  'U12/2':'FINRA 提醒，盘外交易的买卖双方可能更少，价差可能更大。订单可能只成交一部分或完全不成交。下一次常规开盘的价格也可能不同。',
  'A1/1':'证监会《证券登记结算管理办法》第十九条只列投资者范围，境外开户手续另查。',
  'A1/4':'上交所新版条款自 2026 年 7 月 6 日施行。券商须先告知风险，投资者可用纸质或电子形式签署。',
  'A16/1':'沪深交易规则列出的申报方式里，没有单列止损单或条件单。券商软件里的条件单通常要先等触发，再报一张普通单。看清券商盯哪个价、报什么单、何时失效，再查报单和成交回单。',
  'A16/3':'沪市主板 3.3.14、深市 3.3.16 规定连续竞价时限价卖出的报价下限。以买一为基准、每格 0.01 元时，买一 48 元，48 × 98% ＝ 47.04 元，48 − 0.10 ＝ 47.90 元。取较低的 47.04 元，再和当天跌停价比，不能低于其中较高的价。科创板另看上交所 6.8。',
  'A20/3':'上交所 4.1.3、深交所 4.2.3 规定，当日无成交就沿用前收盘价。正常复牌有了昨收，就能按当天的涨跌幅限制算上限。遇到除权除息，深交所 5.2.3 改用参考价。这里沿用市场习惯数连板。',
  'A22/4':'沪深盘后固定价格交易都在 15:05 至 15:30 按收盘价撮合。上午沪市从 9:30、深市从 9:15 接受申报，都到 11:30。下午都是 13:00 至 15:30。沪市 15:00 仍停牌的不参加，买入限价低于收盘价的单子无效。'
}

/** @param {string} id @param {number} [part] */
export function references(id,part = 1) {
  const items = sourceList(id,part)
  const sydney = items.includes(zoneSources[0])
  const printSource = printSources[id+'/'+part]
  if (!items.length && !printSource) return null
  const notes = el('details','sources')
  const rechecked = (id==='F9' && part===3) || (id==='F12' && part===1) || id==='F5'
  const checkedOn30 = id==='F1' || (id==='F6' && part===4) || (id==='F5' && (part===3 || part===5))
  const day = id==='F3' && part===5 ? '28' : checkedOn30 ? '30' : rechecked || ['A25','A26','A27','A28','A29','A30','A31','A32','A33','A34','U9','U10','U11','U12'].includes(id) ? '29' : ['F9','F10','F11','F12','F13','F14','F15','F16','F17'].includes(id) || isTrial(id) || isUsTrial(id) ? '28' : items.some(item => item === luld) ? '27 至 28' : '27'
  const checked = '2026 年 12 月 ' + day + ' 日'
  const supplement = sourceNotes[id+'/'+part]
  const partial = id==='A29'&&[3,4,5].includes(part) || id==='A33'&&part===6 ||
    id==='A9'&&part===5 || (id==='U3'||id==='U11')&&part===1
  const updated = id==='compare' || items.includes(closingRules[0])
  const stamp = id==='F2' && [3,4,5,6].includes(part) ? '2026 年 12 月 31 日核实' : partial?checked+' · 部分资料仍需核对':updated?'交易规则 2026 年 12 月 29 日复核':checked+'核实'
  notes.append(el('summary','','资料来源 · ' + (supplement || sydney || additionalSources[id+'/'+part] ? '2026 年 12 月 30 日补充核对' : stamp)))
  if (updated && supplement) notes.append(el('p','note',stamp+'。'))
  if (printSource) notes.append(el('p','note',printSource))
  if (supplement) notes.append(el('p','note',supplement))
  const links = isTrial(id) || isUsTrial(id) ? el('div','entry-sources') : null
  if (id==='A9'&&part===5) notes.append(el('p','note','上证综指四张卡取自腾讯行情，原始日行情未逐项核对。'))
  if (id==='U3'&&part===1) notes.append(el('p','note','两次单日跌幅用报道约数，尚未取得各自连续两个交易日的原始收盘价。'))
  if (id==='F14' && part===1) notes.append(el('p','note',
    '沪深主板先看收盘集合竞价。未形成收盘价时，按最后一笔成交前一分钟内的成交量加权算均价，含最后一笔。全天无成交沿用前收盘价。'))
  if (items.includes(afterHours)) notes.append(el('p','note','美股盘后成交不改写正式收盘价。'))
  if (id==='compare') notes.append(el('p','note',
    '沪深交易规则自 2026 年 7 月 6 日施行。美国证监会按第 31 条向自律组织收费。券商是否转收，看回单。本例不计的税费不能据此推及其他账户。'))
  if (id==='F12' && part===1) {
    notes.append(el('p','note','收钱发股与拆股的区别见 IAS 33 第 19–21、26–28、64 段。'))
  }
  if (id==='A27' && part===3) {
    notes.append(el('p','note','厂商口径示例 · Tushare 依主动单分档，大单 20 万元至 100 万元，特大单从 100 万元起。另一份字段表分列主力、超大单和大单。课堂用 2 万、3 万两道自定门槛，缺逐单资料不能从日成交量还原。'))
  }
  if (id==='A27' && (part===3||part===5)) {
    notes.append(el('p','note','真实研究 · 2014 至 2018 年沪深 A 股月度资料中，负向冲击等条件下，上榜带来的关注和随后收益负相关。研究没有算按课堂方法跟单、扣费后能赚多少。'))
    if (part===5) notes.append(el('p','note','另一项研究选的是仅因当天涨幅偏离值达到 7% 而上榜的 A 股，用的是 2015 年 1 月至 2019 年 7 月的资料。研究者还对照了一家券商的个人交易记录。他们推测，有人可能先推高价格吸引别人跟买，再趁机卖出。这些账户越能左右当天的交易，研究中衡量炒作意图的指标与次日卖出的关联就越强。只看一张榜单，不能认定谁违法。'))
  }
  if (id==='A28' && part===4) {
    notes.append(el('p','note','真实研究 · Wan 等用 2000 至 2011 年沪深普通 A 股高频记录，看碰到涨停那天的收盘和次日开盘。样本里继续向上的情形较多。讨论临收盘买、次日开盘卖时没有算交易成本，作者也指出封住时难买。统计方向的比例和你的平均净收益是两回事。'),
      el('p','note','Chen 等用 2012 至 2015 年深市普通股票和账户样本，选的是收盘触及上限的日子。大户倾向于当天买、次日卖，净买越多，后来长期反转越强。研究按特征相似的组合调整，最长跟踪六个月。这是样本中的关联，没有按你的队列和费用算卖款。'))
  }
  if (id==='U9') {
    if (part===2||part===5) notes.append(el('p','note','这里用普通保证金账户，没有其他持仓和特殊豁免，不用组合保证金。美联储这版规定自 1998 年 4 月 1 日生效。4210 现页最近修订于 2026 年 10 月 22 日，例外见 2021 年 7 月 6 日的通知。券商可有更高要求。'))
    if (part===2) notes.append(el('p','note','真实研究 · 2000 年 3 月 8 日至 6 月 13 日，一家机构的 1,386 户按日配对交易。作者估计扣佣后约一半盈利。1,360 户有逐笔佣金，另 26 户是自营账户，成本靠估计。样本期短，有机构账户和未配对的持仓，不能当作普通散户的长期成功率。'))
    if (part===4) notes.append(el('p','note','召回流程取自一家有交易利益的券商，只作业务示例。借费和买回时点各有约定，不推荐开户。'),
      el('p','note','真实研究 · 2000 年 1 月至 2004 年 4 月的纽交所普通股订单中，按个人卖空多少分组，之后的回报差异不显著。拿完全没有个人卖空的作对照，证据也较弱。个人单少，还有部分订单流向场外。研究没有逐笔扣去借费和佣金，无法从中读出个人净胜率。'))
    if (part===6) notes.append(el('p','note','真实研究 · 2008 年 1 月 2 日至 2009 年 3 月 20 日，研究者用美国 44 只正向或反向两倍基金的日价查跨季度表现。另有 12 只三倍产品，样本更短。那段波动很大，多数落后于固定持仓对照。模型含融资利率和说明书费率，没单列借股成本。不能据此推断每段都会落后，也要另查产品目标的期限。'))
  }
  if (id==='A29') {
    if (part===2) notes.append(el('p','note','开盘半小时只看已成交的价量。两人的成交、每笔 4 元和抽签名单都是题设。用过的数据不能再当作第一次检验，单次对照也不能证明有稳定优势。'))
    if (part===3) notes.append(el('p','note','把同一投资者在同一市场符合要求的账户合并。可自由卖出的 A 股和非限售存托凭证计入市值。后者是代表境外证券权益的凭证。这里仅持有股票，每天按股数乘收盘价汇总。'),
      el('p','note','普通个人新开科创板、创业板，开通前 20 个交易日日均资产分别至少 50 万、10 万元，剔除借入部分。两者均要求有至少 24 个月证券交易经历，还要查风险评估、签署材料和权限回执。创业板办法自 2020 年 4 月 28 日施行。主板不套这两项专门门槛。'),
      el('p','note','股数还受网上初始发行股数的千分之一、交易所上限和公告上限约束。沪市最多 99,999,500 股。深市练习暂按 999,999,500 股算。取各项里最小的，舍去不足 500 股的部分。'))
    if (part===4) notes.append(el('p','note','沪市 9:30 至 11:30、13:00 至 15:00 申购。深市时段另查。以下缴款与放弃规定按沪市讲。按发行价、整单位申报。同一人对同一只只用一个合格账户一次，深市用有市值的账户，确认后不能撤。先核回执，别重复报。'),
      el('p','note','只有申购量超过发行量才需要摇号。次日公布中签率并摇号，再过一个交易日公布结果并缴款。日终资金须足额，券商可能要求更早。下个交易日由结算参与人申报放弃情况和办理交收，个人不能等到那天再补。'),
      el('p','note','沪市网上申购新股、存托凭证、可转换公司债券和可交换公司债券，中签后没交足钱，这四类的次数要合在一起算。同一个人换账户也不会清零，已注销或不合格账户以前的弃购也算。'))
    if (part===5) notes.append(el('p','note','历史样本 · 原表和首日收盘价尚未逐只复核。东方财富 2023 至 2025 年按上市年分组，保留沪深记录 402 只，不含北交所。按原价比较再算占比。各年市场和规则有差别。商业行情页有开户推广，只取价格，样本不能当作完整名册。'),
      el('p','note','研究摘记 · 样本、基准和窗口重叠仍需核对原文。论文看了 2019 年 1 月至 2025 年 10 月沪深主板和创业板的 1,174 只新股。早期跑赢沪深 300 较多，和以后相对收益较低有关。起点是发行价，按日差相加，未扣成本，第 30 天的窗口还有重叠。不能据此推断开盘买、次日卖的净额。'),
      el('p','note','次新股指上市不久的股票。这里另取上市第 6 至 20 个交易日做观察组，不混入前五日，也不能把首日缺失的早盘记录补成零。'))
    if (part===6) notes.append(el('p','note','只看价格触发。上、下各自的 30% 和 60% 第一次碰到或越过时分别计，下一交易日重新算。暂停时可以申报和撤单，暂不撮合。跨过 14:57 且当日须复牌，先在 14:57 集合竞价恢复，再进入收盘集合竞价。跨午间、一次越两档或另有监管措施时查公告。'))
    if (part===3||part===4||part===5) notes.append(el('p','note','只算普通个人网上申购股票。沪市细则自 2025 年 3 月 28 日施行，深市练习按题设。市值、取整、上限、时段、超报和弃购限制都要另查深市现行细则，不能套用沪市规定。申购看发行公告，上市和能流通的日期另查上市公告。'))
    if (part===5||part===6) notes.append(el('p','note','沪深交易规则自 2026 年 7 月 6 日施行。申购时一份 500 股和上市后的买卖单位分开查。沪深主板、科创板和创业板首发前五个交易日不设日涨跌幅限制。第六天起主板上下各 10%，另两板各 20%，按昨收算到分，四舍五入。'))
  }
  if (id==='A30') {
    if (part===2) notes.append(el('p','note','首阴有不同说法，尤其是开盘价等于收盘价的时候。链接是个人撰文的用例，只用于认词。这里从第一天起数，收盘低于开盘才算阴线。'))
    if (part===1||part===3||part===5) notes.append(el('p','note','只算沪市普通主板常规交易日。上交所规则自 2026 年 7 月 6 日施行。谁排在前面、能不能成交，题里另给回执。留足全部股款是课堂预算方法。'))
    if (part===1||part===2||part===5) notes.append(el('p','note','报道只用于辨认打板和接力这两个叫法。条件和时点都是课堂写的，不能据此推断往后的价格。'))
    if (part===3||part===4) notes.append(el('p','note','真实研究 · Wan 等用 2000 至 2011 年沪深普通 A 股的成交资料，发现触及上限后，从收盘到次日开盘继续上涨的情形较多。作者讨论临收盘买、次日开盘卖时没扣费用，涨停时也可能买不到。'),
      el('p','note','Chen 等用 2012 至 2015 年深市股票和账户记录，观察到部分大户触及上限当天买、次日卖，后来有反转风险。两项研究都没有按本课的排队条件算出扣费后的回报。'))
  }
  if (id==='A31') {
    if (part===3) notes.append(el('p','note','真实研究 · Wang 等的预印本选取沪深 30 只股票，用 2020 年前九个月的日线选配，再用十月的分钟价模拟。17 只结果为正，13 只为负。文中设费用 0.05%，预测价差不超过 0.1% 就不做，不能确认逐笔实付和最低佣金。时间短，选过股票，模型选时的结果不能当作手工交易净利。'))
    if (part===1||part===2||part===3||part===4) notes.append(el('p','note','只算沪市普通主板，交易规则自 2026 年 7 月 6 日施行。题里给定时刻、对手和成交数量，不凭最高价或最低价猜哪一笔先成交。'))
    if (part===2||part===3||part===4||part===5) notes.append(el('p','note','用第 5 章的示例回单。2002 年 5 月 1 日起的最低佣金条款，每笔 5 元起，万分之二点五是题设。过户费按 2022 年 4 月 29 日调整后的双向费率。卖方印花税按上海收费表和 2023 年 8 月 28 日减半公告。每一项先四舍五入到分，按自己的真实回单核对。'))
    if (part===4||part===5) notes.append(el('p','note','券商的例子用了两只交易所交易基金（ETF）截至 2024 年 12 月 6 日的 120 个交易日收盘价，按分红等调整过旧价，没有扣费。它没有验证个股盘中能否成交。这里自定等距、整单和不跳格的条件，不推荐产品或参数。'))
  }
  if (id==='A32') {
    if (part===1||part===2||part===3||part===4||part===5) notes.append(el('p','note','上交所《交易规则》附件一，2026 年 7 月 6 日施行。见 3.1.4、3.1.5，3.3.8、3.3.13、3.3.14、3.3.17，3.5.1 至 3.5.3。只在题给时点按当时足量的报价成交，股款或可卖数不够就不做。'))
    if (part===1||part===2||part===5) notes.append(el('p','note','转载只供核对这句话流传的写法，不据此认定出处或推荐原文。没有找到按这里的门槛、先后次序和费用验证其效果的研究。'))
    if (part===1||part===3||part===4||part===5) notes.append(el('p','note','开盘价没有另给时就取前一天的收盘价。图中最高、最低只在开盘和收盘间取，成交量每天 10 百股。这是编写例子的约定。'))
    if (part===3||part===4||part===5) notes.append(el('p','note','每笔成交扣 5 元是试算条件。余股用同一个收盘价估值，不预扣卖出费用。'))
  }
  if (id==='A33') {
    if (part===2) notes.append(el('p','note','普通个人还要足额提供资料、能承担风险、无重大违约等。该券商股东及关联人等受限。通过适当性审查，签合同和风险揭示书后才开信用账户。'),
      el('p','note','注册制首发股上市首日可列入，风险警示当日调出。每日还要查券商名单、是否暂停、单户额度和能否集中在这一只。既有借款看原合同。'),
      el('p','note','新融资按上证发〔2026〕108 号第一、二、四项，从 2026 年 11 月 30 日起最低 80%。存量可按规定下调，异常交易可从严。'))
    if (part===3) notes.append(el('p','note','第 44 条把最低线和补足要求交双方约定。融资融券期限和每次展期均不超过 6 个月，展期要申请并评估。利费按合同，年率、计息基准、两条线和期限都是模拟条件。'))
    if (part===4) notes.append(el('p','note','卖单与成交按 2026 年 7 月 6 日施行的交易规则附件一 3.3.13、3.3.17、3.5.1 至 3.5.3。提取见两融细则第 45 条。处置所得不够还债，差额仍要清偿。'),
      el('p','note','真实研究 · Bian 等观察 2015 年 5 月至 7 月中国市场的券商和场外配资账户，临近借款约束时既有主动提前卖出，也有被迫卖出。样本处在剧烈震荡期，不能拿来估个人被卖的概率，也没有本课合同扣费后的净回报。见摘要和第 2.1 节。'))
    if (part===5) notes.append(el('p','note','上证发〔2024〕98 号第一、二项自 2024 年 7 月 22 日起执行，旧约展期按新标准。上证发〔2023〕157 号第二、九项的限制股份条款从 2023 年 10 月 16 日起施行，限售和战略配售等限制期内关联方也要查。'),
      el('p','note','本例不跨分红，略去现货手续费。实际能借多少股，要查券商当天的记录。'))
    if (part===6) notes.append(el('p','note','沪市适当性管理办法第 7、22 至 24 条自 2017 年 7 月 1 日施行。第 7 条写开户前 20 个交易日日均。2026 年 6 月 9 日起的证券公司指南“投资者准入条件的认定”个人第 1 项写上一交易日日终或当天。两处写法不同，例子每天相同，实际向机构核实。'),
      el('p','note','深市准入按题设练习。资产认定、已有合约账户和模拟经历的特例，仍需核对深交所指南。品种查交易所合约规格和品种公告。'),
      el('p','note','中金所练习中的资金天数、交易经历和豁免条件仍需核对现行办法与指引。两地品种是否在列另查当日公告。课堂试算不属于认可的模拟经历。'))
    if (part===1||part===2||part===3||part===4||part===5) notes.append(el('p','note','按沪市常规主板。上证发〔2023〕41 号自 2023 年 4 月 10 日施行，第 12 条第三款暂不实施。业务和担保见第 2、6 至 8、11 至 18、22 至 25、29 至 35、39 至 45、60 至 63 条。39、40 条只取公式，比例按后来通知。'))
    if (part===1||part===2||part===3||part===4) notes.append(el('p','note','证监会令第 117 号自 2015 年 7 月 1 日施行，见第 12 至 16、21、24 至 27 条。只持有上市证券公司 5% 以下流通股份的股东例外见第 12 条，专业机构另核。'))
  }
  if (id==='A33'&&part===6) {
    const index=el('details','terms')
    index.append(el('summary','','深交所和中金所的原文索引'))
    for (const item of creditIndex) {
      index.append(el('p','note',item.label+' · '+item.section))
    }
    notes.append(index)
  }
  if (id==='A34') {
    if(part<=3) notes.append(el('p','note','沪市主板普通限幅日。上交所交易规则附件一自 2026 年 7 月 6 日施行，见 2.4.2、3.1.4 至 5、3.3.8、3.3.11、3.3.13 至 14、3.3.17 至 18、3.5.1 至 3。练习只在开盘前和 14:00 交单，整笔处理，余单撤销，盘中报价恰好等于收盘价。多数日子也安排按昨收开盘。实际开盘价可能更高，超过你的买入限价，这笔在开盘时就买不到。'))
    if([2,3,5,6].includes(part)) notes.append(el('p','note','股票按第 5 章的费用计。每笔佣金模拟万分之二点五，最低 5 元，见 2002 年 5 月 1 日生效的佣金通知第一条。过户费按 2022 年 4 月 29 日起的双向费率。卖方印花税见上海市场收费表及 2023 年 8 月 28 日起的减半公告。各项分别四舍五入到分。模拟宽基只收同样的佣金。'))
  }
  if (id==='U10') {
    if (part===3) notes.append(el('p','note','真实研究 · Bryzgalova、Pavlova、Sikorskaya，表 VI A 和费用讨论 C 节。样本是 2019 年 11 月至 2021 年 6 月的美国期权交易，以批发商成交标记近似识别散户。'),
      el('p','note','假设隔日结束持仓，合并买卖两边，全样本日均毛额约 +1,186 万美元。按入场成交价相对买卖中间价计入成本后，约为 −352 万美元。未逐笔扣退出成本和直接佣金，佣金另作估算。'),
      el('p','note','看不到实际持有多久、整个账户和搭配持有的股票。不能从这份样本推断个人胜率，或断定卖方一定赚钱。'))
    if (part===6) notes.append(el('p','note','提前指派可能发生。交已有股票时还要算那批股票的原始成本。卖回旧合约只讨论已经买入、同一合约足额平仓且成交的情形。'))
    if (part===7) notes.append(el('p','note','按 FINRA 2360(b)(11)、(16)(A) 至 (D)、(23)，券商先审核账户和权限。拿到说明书不等于获批。相关要求 2009 年 2 月 17 日并入本规则。'),
      el('p','note','OCC 规则 805(d)(2) 对结算会员处理普通股票期权到期，按每股至少 0.01 美元的有利差额。Cboe 通告 RG08-073 说明从 2008 年 6 月 21 日这批到期起执行。'),
      el('p','note','可能有反向指令、例外或不同的客户安排。50.01 美元是本题收盘价。具体资金要求、截止时间和缺款处理要先查自己的券商。'))
    if (part===1||part===2||part===3||part===4||part===6) notes.append(el('p','note','OCC 说明书 2024 年 6 月 3 日启用的版本，第 I、II、III、VIII、X 章。课堂用普通、没有调整过、行权时交付股票的美式个股期权。到期前也能行权。调整过的合约先查具体交付数量。课堂先不算税费、买卖价差和行权后的股价变化，章末费用另列。'))
    if (part===4||part===5) notes.append(el('p','note','报价由布莱克–斯科尔斯公式生成。假定无息、无分红、无摩擦，只借欧式模型编课堂报价。先把每股报价四舍五入到分，再乘 100。到期直接按差额算。真实美式合约的价格可能不同，财报后的波动估计也可能继续上升。'))
  }
  if (id==='U11') {
    if (part===1) notes.append(el('p','note','历史记录 · 美东时间。ANT 取 2026 年 11 月 19 日，SPCX 取 2026 年 6 月 12 日。发行材料可核两只的发行价，纳斯达克公告可核 ANT 开盘价。其他开、高、低、收和成交股数只供本题计算，原始日表仍需核对。'),
      el('p','note','只对照首日记录。假定在三个时点之一买入一股，不计费用。收盘估值没有假定卖出，不据此判断今后涨跌。'))
    if (part===2) notes.append(el('p','note','真实研究 · Ritter 表 16f 的 A、B 两栏。1980 至 2024 年美国 9,253 家经营公司，排除发行价低于 5 美元、特殊目的收购公司等。含股息，到三周年、退市或 2025 年底，取最早者。最后两届未满三年。'),
      el('p','note','表里没有个人佣金、买卖价差和税后结果。不能把两种起点的样本平均收益相减，当成某个人首日赚到的钱。'))
    if (part===3) notes.append(el('p','note','本例把营业日和交易日一一对应，只查普通一美元条件。若整改措施须股东批准，纽交所另有程序，要按通知说明、最迟在下次年会取得批准并迅速实施，此后股价要超过 1 美元且保持至少 30 个交易日。'))
    if (part===4) notes.append(el('p','note','纳斯达克极低买价见 2025 年 12 月批准令及修订正文第 2 页，首个实际执行日仍需另查。上市证券市值见 5450(a)(3)、5550(a)(6)、5810(c)(1)、(3)(C)。2026 年 7 月获批，7 月 29 日自动暂停。查 SEC 9 月 11 日复审令 34-106338 和 10 月 5 日文件 34-106594 的第 3 页。解除后的首个营业日起才计数，暂停期间不算。截至 2026 年 12 月 29 日未查到解除令或确定的首个计数日。'),
      el('p','note','纽交所批准令 34-106133 第 2、4、5、20 页。现看成交低于 0.10 美元。2027 年 7 月 1 日起改看任一交易日收盘低于 0.25 美元。触发后启动停牌和退市程序，旧股不会因此当天自动注销。'))
    if (part===5) notes.append(el('p','note','退市、存续与旧股权利分别核对。题里的买卖报价、可成交股数和每次成交费用只是模拟条件。'))
    if (part===6) notes.append(el('p','note','真实研究 · White 2016，第 17、21、22 页表 2、4、5B。2014 年美国 514 只场外股票，212,908 名完成过来回交易的个人，按投资者和公司配对，成交净额含佣金等。'),
      el('p','note','涉及推广期的 147,124 对，持有期收益中位数 −14.42%。其余 300,343 对为 −10.61%。监管抽样可能偏向可疑股票，第三方推广资料也可能有遗漏。推广本身不证明违法，不能推算群聊诈骗率或交易所股票的亏损率。'))
    if (part===1||part===2) notes.append(el('p','note','美国证监会（SEC）新股投教材料第 2、5、6 页。分配方式和可售限制要看招股书。例中的分股数量、90 天约定与买入费用都为假设，旧股还可能受到其他限制。'))
    if (part===3||part===4) notes.append(el('p','note','美国普通经营公司的主要普通股，纽交所只看主板。纳斯达克 5450(a)(1)、5550(a)(2)、5810(c)(3)(A)(i) 至 (iv)、(H) 和 5815。纽交所手册 802.01C、802.01D 和 804.00。批准令的日期只表示批准时间。'),
      el('p','note','一年内的并股记录和两年累计倍数，参见 2025 年 1 月的两份批准令、随附条文及纽交所 1 月 30 日指引。纳斯达克第二段整改期结束后提出申诉，也不保证能继续交易。'))
  }
  if (id==='U12') {
    if (part===1) notes.append(el('p','note','模拟账户每次成交收 1 美元。按金额买只在常规开盘成交，向下取到百分之一股。未计利息、税和分红。'))
    if (part===3) notes.append(el('p','note','交收终规 2023 年 5 月 5 日生效，下一营业日周期自 2024 年 5 月 28 日起执行。FINRA 第 11320 条同日起适用。这里两周各有五个交收营业日，周末不交收，模拟券商在下一营业日盘前才开放净卖款。'))
    if (part===4) notes.append(el('p','note','先看预期，再分开读这次赚了多少、公司估计下一季能赚多少。财报和两种价格反应都是模拟条件。研究的样本和限制见美股第 6 章。'))
    if (part===5) notes.append(el('p','note','5350(a) 自 2013 年 3 月 4 日生效。触发后另查对手价。只用可交易时段的成交，暂停时不补单，跳过的价也不算成交。'))
    if (part===6) notes.append(el('p','note','十次决定只能用来对照当时写下的条件。模拟数据不能给出真钱盈利的概率。现金、宽基、示范与个人账户分别核算。'))
    if (part===1||part===2||part===3||part===4||part===5||part===6) notes.append(el('p','note','每一晚对应一个美国交易日。假定睡前还没到这天盘前报单截止，醒来时盘后也已结束。翻到下一天表示跳过时间，不按设备所在时区换算。时段、委托种类、有效期和费用都按这家模拟券商的设定。'))
    if (part===2||part===5) notes.append(el('p','note','盘前 08:00、盘后 17:00 各只查一次报价。常规盘观察 09:30、14:00 和 15:59 的成交，最后一笔当作正式收盘。日线不计盘外报价。'))
  }
  if (sydney) notes.append(el('p','note','纽约在三月第二个星期日和十一月第一个星期日换钟，悉尼在四月和十月的第一个星期日换钟。悉尼比纽约快 14、15 或 16 小时。这里按正常交易日换算，休市、提前收盘和券商的盘外时段要另查。'))
  if (links) notes.append(links)
  for (const {label,url} of items) {
    const target = el('a','text-link',label)
    target.href = url
    target.rel = 'noreferrer'
    target.target = '_blank'
    target.setAttribute('aria-label',label + '，在新窗口打开')
    if (links) links.append(target)
    else notes.append(target,el('br'))
  }
  // 一张回单只查一处市场。其他夜盘的资料另翻一页，保留所有原始出处。
  if (links && id==='U2' && part===3) {
    const strip = el('div','bench-actions')
    const tabs = ['时段和权限','其他场所'].map((text,i)=>button(text,()=>select(i),'button-secondary'))
    strip.setAttribute('role','group')
    strip.setAttribute('aria-label','按资料用途查看')
    strip.append(...tabs)
    const anchors = Array.from(links.querySelectorAll('a'))
    function select(page) {
      tabs.forEach((tab,i)=>tab.setAttribute('aria-pressed',String(i===page)))
      anchors.forEach((link,i)=>{link.hidden = Number(i>=5 && i<anchors.length-1)!==page})
    }
    links.before(strip)
    select(0)
  }
  return notes
}
