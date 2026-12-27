/**
 * 路由和存档用固定 id。未开放的章只展示学习目标与节数。
 * @typedef {{id:string, title:string, group:string, level:string, count:number,
 *   goal:string, sections:string[], planned?:string[], order?:number[]}} Chapter
 */
export const stages = [
  {id:'S1', title:'从零开始', level:'入门'},
  {id:'S2', title:'学会买卖', level:'基础'},
  {id:'S3', title:'不选股也能投', level:'基础'},
  {id:'S4', title:'看懂一家公司', level:'进阶'},
  {id:'S5', title:'看懂图', level:'进阶'},
  {id:'S6', title:'管住自己，检验方法', level:'高阶'}
]

/** @type {Chapter[]} */
export const catalog = [
  {
    id:'F1', group:'S1', title:'先看看自己的钱', level:'入门', count:5,
    goal:'分清日常开销、应急的钱和能承受的损失', sections:[],
    planned:['哪些钱不能拿来投资', '应急金留几个月', '有利息的债，先还还是先投', '往口袋里放钱的，和拿钱的', '亏多少你会睡不着']
  },
  {
    id:'F2', group:'S1', title:'股票是什么', level:'入门', count:6,
    goal:'从一家小店的 100 份说起', sections:['奶茶店的一百份', '小店为什么要卖出一部分', '两笔钱从哪里来', '这一份能换一杯奶茶吗', '如果小店关门了', '作品背后的公司上市了吗']
  },
  {
    id:'F3', group:'S1', title:'股价为什么会动', level:'入门', count:5,
    goal:'看看两个人怎样谈成一个价格', sections:[],
    planned:['一个想买，一个想卖', '屏幕上的价格，是上一笔', '想买的人多了', '好消息出来，为什么反而跌', '股价高，不等于公司大']
  },
  {
    id:'F4', group:'S1', title:'赚了还是亏了', level:'入门', count:5,
    goal:'从买 1 股算到跌价后要涨多少才能回来', sections:['先算一股', '六股一起卖', '还没卖，钱到手了吗', '同样赚二十元', '跌掉一半以后']
  },
  {
    id:'F5', group:'S2', title:'一笔交易怎么成交', level:'基础', count:5,
    goal:'找愿意卖的人，看最多能买到多少', sections:['买的和卖的怎么排队', '最靠前的两个价格', '想现在就买', '最多愿意出多少', '为什么只买到一部分']
  },
  {
    id:'F6', group:'S2', title:'手续费和回本价', level:'基础', count:4,
    goal:'算清买卖要花的钱和不亏的价格', sections:['买卖要付几次钱', '卖到多少才回本', '同一笔费用分给几股', '多做几次，钱去了哪里']
  },
  {
    id:'F7', group:'S2', title:'一次买多少', level:'基础', count:5,
    goal:'先给损失定上限，再决定数量', sections:['全买还是留点钱', '一只股票占多少', '从能亏的钱倒推股数', '原来那几股也会跌', '多买一股，重新验算']
  },
  {
    id:'F8', group:'S2', title:'跌了怎么办', level:'基础', count:5,
    // 地址保持为第一次开放时的编号。新节 5 插在原来的 2 和 3 之间。
    order:[1,2,5,3,4], goal:'把跌价时的打算写下来，再看不同结果',
    sections:['看到下跌，先想到什么', '多买几股，回本价怎么变', '准备在什么情况下卖', '留下自己的买卖计划', '再跌一次，两边差多少']
  },
  {
    id:'F9', group:'S3', title:'一次买一篮子', level:'基础', count:4,
    goal:'把钱分给多家公司', sections:[],
    planned:['只买一家和买一百家', '指数是什么，谁来选', '指数基金和 ETF', '买了很多只，为什么一起跌']
  },
  {
    id:'F10', group:'S3', title:'时间和费率', level:'基础', count:4,
    goal:'钱怎样积累，费用怎样影响结果', sections:[],
    planned:['利滚利', '0.2% 和 1.5% 差多少', '每个月固定买一点', '一年调一次']
  },
  {
    id:'F11', group:'S4', title:'公司赚不赚钱', level:'进阶', count:5,
    goal:'看收入、支出和手里真正留下的钱', sections:[],
    planned:['收入不等于利润', '赚了钱，账上为什么没钱', '家底有多厚', '三张表连起来看', '哪些地方最容易做手脚']
  },
  {
    id:'F12', group:'S4', title:'这个价格贵不贵', level:'进阶', count:5,
    goal:'用不同假设估算一家公司值多少', sections:[],
    planned:['每股赚多少', '拿价格和每股赚的钱比', '便宜的陷阱', '换几种假设，算出范围', '明年的 110 元，今天值多少']
  },
  {
    id:'F13', group:'S4', title:'大环境', level:'进阶', count:3,
    goal:'借钱的成本和物价怎样影响生意', sections:[],
    planned:['利率变化会怎样', '物价涨，谁受得了', '经济的冷和热']
  },
  {
    id:'F14', group:'S5', title:'K 线和成交量', level:'进阶', count:5,
    goal:'把每天的价格和交易数量画出来', sections:[],
    planned:['一天的价格，压成一根', '实体、上影、下影', '为什么收盘高过开盘却还跌了', '放量是和谁比', '价和量放在一起看']
  },
  {
    id:'F15', group:'S5', title:'均线、支撑和压力', level:'进阶', count:5,
    goal:'看一段时间的平均价格和变化', sections:[],
    planned:['均线是怎么算的', '碰到、站上、站稳', '支撑和压力', '布林线', '这些到底有没有用']
  },
  {
    id:'F16', group:'S6', title:'管住自己', level:'高阶', count:4,
    goal:'识别冲动，记录自己的决定', sections:[],
    planned:['追涨、杀跌', '舍不得卖亏的', '大家都在买', '写交易日记']
  },
  {
    id:'F17', group:'S6', title:'一个方法靠不靠谱', level:'高阶', count:5,
    goal:'用过去的数据检查一套做法', sections:[],
    planned:['对了八次，为什么还是亏', '胜率、盈亏比', '用过去的数据试一遍', '试很多次会怎样', '让 AI 查资料，也查它的错']
  },
  {
    id:'A1', group:'A', title:'进场之前', level:'基础', count:4,
    goal:'了解不同交易场所与开户条件', sections:[],
    planned:['开户要什么', '主板、创业板、科创板、北交所', '每个板块的门槛', '代码怎么认']
  },
  {
    id:'A2', group:'A', title:'一天是怎么走的', level:'基础', count:5,
    goal:'从开盘前的报价到收盘后的交易', sections:[],
    planned:['开盘价怎么定出来', '哪几分钟不能撤单', '连续竞价', '收盘集合竞价', '盘后固定价格']
  },
  {
    id:'A3', group:'A', title:'今天买的，今天不能卖', level:'基础', count:3,
    goal:'分清手里有几股和能卖几股', sections:[],
    planned:['持有多少，能卖多少', '买入当天跌了怎么办', '哪些 ETF 当天能卖']
  },
  {
    id:'A4', group:'A', title:'涨停和跌停', level:'基础', count:4,
    goal:'算出价格边界，看看排队后能否卖出', sections:['今天最高、最低多少钱', '排在最高价上的队伍', '到了最低价却卖不掉', '新上市的前五个交易日']
  },
  {
    id:'A5', group:'A', title:'100 股起买，费用怎么算', level:'基础', count:4,
    goal:'先算一笔买卖要准备多少钱', sections:[],
    planned:['一手要多少钱', '佣金、过户费、印花税', '小额买卖为什么不划算', '零股怎么卖']
  },
  {
    id:'A6', group:'A', title:'看盘软件怎么看', level:'进阶', count:5,
    goal:'从报价和数量看买卖双方在做什么', sections:[],
    planned:['五档盘口', '分时图和均价线', '换手率', '量比', '内盘外盘']
  },
  {
    id:'A7', group:'A', title:'A 股公司怎么看', level:'进阶', count:4,
    goal:'读懂公司定期公开的经营信息', sections:[],
    planned:['财报什么时候出', '归母净利润', '分红和持股时间的税', 'ST 和退市']
  },
  {
    id:'A8', group:'A', title:'大盘、主线、龙头', level:'高阶', count:5,
    goal:'把看得见的交易和自己的猜测分开', sections:[],
    planned:['几个指数各代表谁', '从大盘到个股', '涨停板', '龙虎榜', '什么时候失灵']
  },
  {
    id:'A9', group:'A', title:'做 T 和网格', level:'高阶', count:3,
    goal:'用已有股票反复买卖，会遇到什么风险', sections:[],
    planned:['为什么要先有底仓', '省了多少，错了亏多少', '网格怎么设']
  },
  {
    id:'A10', group:'A', title:'借钱、借股和期权', level:'高阶', count:4,
    goal:'借钱交易怎样影响损失', sections:[],
    planned:['融资怎么放大亏损', '强制平仓', '融券现在的限制', '交易所里的期权']
  },
  {
    id:'A11', group:'A', title:'A 股模拟账户', level:'综合', count:3,
    goal:'用十个交易日练习执行和回顾', sections:[],
    planned:['走 10 个交易日', '写计划、下单', '复盘']
  },
  {
    id:'U1', group:'U', title:'进场之前', level:'基础', count:4,
    goal:'了解居住地、投资渠道与换钱成本', sections:[],
    planned:['合法渠道各不相同', '境内基金和它的溢价', '换汇和汇率', '税表是什么']
  },
  {
    id:'U2', group:'U', title:'一天是怎么走的', level:'基础', count:5,
    goal:'换算当地时间，比较不同时段的报价', sections:[],
    planned:['换算成自己的时间', '夏令时', '盘前盘后', '夜盘', '为什么更容易买贵']
  },
  {
    id:'U3', group:'U', title:'没有涨跌停', level:'基础', count:4,
    goal:'区分单只股票暂停和整个市场暂停', sections:['一天能跌多少', '一只股票为什么暂停', '整个市场什么时候暂停', '隔了一夜，价格跳过去了']
  },
  {
    id:'U4', group:'U', title:'1 股就能买，当天就能卖', level:'基础', count:3,
    goal:'分清下单、卖出与款项到账', sections:[],
    planned:['买 1 股和不到 1 股', '当天能否卖出', '什么时候真正到账']
  },
  {
    id:'U5', group:'U', title:'止损单和条件单', level:'基础', count:4,
    goal:'价格突然变化时，卖单会怎样', sections:[],
    planned:['止损市价和止损限价', '跳空时哪个更糟', '移动止损', '当天有效还是一直有效']
  },
  {
    id:'U6', group:'U', title:'财报夜', level:'进阶', count:4,
    goal:'对照公司公布的成绩和人们的期待', sections:[],
    planned:['几种报告是什么', '实际、预期和指引', '为什么赚钱了还跌', '要不要拿着过财报']
  },
  {
    id:'U7', group:'U', title:'指数和 ETF', level:'进阶', count:3,
    goal:'比较追踪不同公司组合的基金', sections:[],
    planned:['三个指数差在哪', '费率和跟踪', '等权和市值加权']
  },
  {
    id:'U8', group:'U', title:'分红、拆股、回购', level:'进阶', count:4,
    goal:'数一数手里的股数和钱', sections:[],
    planned:['除息日股价为什么会降', '拆股后有没有变富', '回购和每股利润', '预扣税']
  },
  {
    id:'U9', group:'U', title:'做空和杠杆', level:'高阶', count:4,
    goal:'先卖后买和借钱投资的风险', sections:[],
    planned:['先卖后买怎么赚钱', '亏损没有上限', '保证金', '杠杆 ETF 为什么会走样']
  },
  {
    id:'U10', group:'U', title:'期权', level:'高阶', count:5,
    goal:'约定未来买卖的权利和代价', sections:[],
    planned:['看涨和看跌', '到期那天值多少', '时间在帮谁', '波动率', '卖期权的风险']
  },
  {
    id:'U11', group:'U', title:'新股、低价股和退市', level:'高阶', count:4,
    goal:'从上市到退出交易的风险', sections:[],
    planned:['谁先拿到股票', '锁定期', '股价太低怎么办', '仙股骗局']
  },
  {
    id:'U12', group:'U', title:'美股模拟账户', level:'综合', count:3,
    goal:'用十个交易日练习计划与复盘', sections:[],
    planned:['走 10 个交易日', '中间有一次财报', '写计划、下单、复盘']
  }
]

export const fork = {
  id:'compare', title:'A 股和美股，哪里不一样？', group:'compare', level:'基础',
  goal:'让同一笔买卖在两个市场各走一次', count:1, sections:['同一笔买卖，两种结果']
}
export const findChapter = id => id === fork.id ? fork : catalog.find(item => item.id === id)

export function numberFor(id) {
  return id.startsWith('F') ? id.slice(1).padStart(2, '0') : id
}

export function blockName(id) {
  if (id === fork.id) return '分岔口'
  if (id.startsWith('A')) return 'A 股'
  if (id.startsWith('U')) return '美股'
  return '共同基础'
}

/** 阅读顺序只影响展示。网址、存档和标题均使用稳定的小节编号。
 * @param {Chapter} chapter @returns {number[]} */
export function readingOrder(chapter) {
  return chapter.order ?? Array.from({length:chapter.count}, (_,i) => i + 1)
}

export function ordinal(chapter, part) {
  return readingOrder(chapter).indexOf(part) + 1
}

export const sectionKey = (id, part) => id + '/' + part
export const studyPath = (id, part) => id === fork.id ? 'compare' : 'learn/' + sectionKey(id, part)
