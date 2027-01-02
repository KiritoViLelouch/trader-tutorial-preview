import {amount,choice} from './tasks.js'
import {targetPlan} from './timing-math.js'

const repairBills = [
  {start:120,due:40,fall:20},
  {start:200,due:120,fall:40}
]

/** 这道模拟题假设今天卖出就能用钱。明早只付得出可用现金。 */
export function repairLedger(index,half,diverse,hold) {
  const {start,due,fall} = repairBills[index]
  const reserve = half ? due/2 : due
  const budget = start-reserve
  const shares = budget/10
  const price = 10 - 10*fall/100*(diverse ? .5 : 1)
  const fund = price*shares
  const total = reserve+fund
  const cash = hold ? reserve : total
  const short = Math.max(0,due-cash)
  const left = total-(short ? 0 : due)
  return {start,due,fall,reserve,budget,shares,price,fund,total,cash,short,left}
}

/** @returns {import('./story-end.js').StoryFrame} */
function repair(index,picks) {
  const [half,diverse,hold] = picks
  const {start,due,fall,reserve,budget,shares,price,fund,total,cash,short,left} =
    repairLedger(index,half,diverse,hold)
  const log = []
  if (!picks.length) return {
    story:'手里有 '+start+' 元，过几天要付 '+due+' 元修理费。只在这道题里，付款前一天是交易日，能卖光基金，钱立刻能用。付款当天来不及卖。买卖不收费。',
    prompt:'现在先留多少现金？',
    choices:['留全额 '+due+' 元','只留一半 '+due/2+' 元'],log,account:{start,now:start}
  }
  log.push('留了 '+reserve+' 元现金，能用来买基金的有 '+budget+' 元。')
  if (picks.length===1) return {
    story:'你留了 '+reserve+' 元。两只指数基金都卖 10 元一份，手头另外 '+budget+' 元够买 '+shares+' 份。',
    prompt:'剩下的钱全按每份 10 元买，你选哪一种？',
    choices:['全是芯片','一半芯片，一半其他'],log,account:{start,now:start}
  }
  log.push('买了 '+shares+' 份'+(diverse?'半数投芯片':'全投芯片')+'的基金。每份从 10 元跌到 '+price+' 元，合计 '+fund+' 元。')
  if (picks.length===2) return {
    story:'明早要付 '+due+' 元。今天芯片股都跌了 '+fall+'%，其他股票不变。基金每份剩 '+price+' 元。'+
      shares+' × '+price+' ＋ '+reserve+' ＝ '+total+' 元，其中现金 '+reserve+' 元。',
    prompt:'假设今天卖出就能用钱，明早付款前卖不了。你怎么选？',
    choices:['今天按新价卖光','留到明早'],log,account:{start,now:total,note:'今天，含尚未卖出的基金'}
  }
  const payment = short ? '还差 '+short+' 元，先不付款。' : '付完还剩 '+left+' 元。'+
    (hold ? '其中现金 '+(cash-due)+' 元，基金值 '+fund+' 元。' : '全是现金。')
  log.push((hold ? '保留 '+shares+' 份基金' : '按题设卖光，立即收到 '+fund+' 元')+'，手头现金 '+cash+' 元。'+payment)
  return {
    story:'今天合计 '+total+' 元，明早能用的现金有 '+cash+' 元。'+payment,
    prompt:'现实中要查交易日、能否成交、卖出的钱何时能转到银行卡。赶不上付款，就得提前留现金。',choices:[],log,
    account:{start,now:left,note:short ? '钱不够，未扣款' : hold ? '已付修理费，含未卖出的基金' : '已付修理费，余下全是现金'},
    help:[{id:'F9',part:5,label:'回看用钱日'},{id:'F9',part:4,label:'回看四格公司'}],
    checks:[
      choice('如果只留一半修理费，两条路今天总额相同，哪条路明早会缺钱？',
        ['今天卖光','留到明早','两条都不缺'],1,'本题假设今天卖出的钱立刻能用。留着基金，明早只能拿出 '+due/2+' 元，还差 '+due/2+' 元。'),
      choice('投进去的钱相同，哪一只更受这次芯片下跌影响？',
        ['全是芯片','一半芯片','一样'],0,'全是芯片，每份少 '+(fall/10)+' 元。只有一半投芯片，每份少 '+(fall/20)+' 元。')
    ]
  }
}

/** @type {import('./story-end.js').StoryModel} */
export const repairStory = {title:'交修理费那天',variants:['甲组 · 120 元','乙组 · 200 元'],steps:3,frame:repair}

const salaries = [{pay:20,price:5},{pay:40,price:20}]

/** 首月的份额先按新价重算，然后才有第二笔收入。
 * 取第 3 步前后的两份余额，保留到账时点和调整的方向。 */
export function monthlyLedger(index,half,holdSecond,adjust) {
  const {pay,price} = salaries[index]
  const firstBuy = half ? pay/2 : pay
  const firstCash = pay-firstBuy
  const firstUnits = firstBuy/10
  const secondBuy = holdSecond ? 0 : firstBuy
  const secondUnits = secondBuy/price
  const previous = firstUnits*price
  const beforeFund = previous+secondBuy
  const beforeCash = firstCash+pay-secondBuy
  const {total,target,sell} = targetPlan(beforeFund,beforeCash)
  const fund = adjust ? target : beforeFund
  const cash = adjust ? target : beforeCash
  return {pay,price,income:pay*2,firstBuy,firstUnits,firstCash,previous,secondBuy,secondUnits,
    beforeFund,beforeCash,total,target,sell,fund,cash}
}

/** @returns {import('./story-end.js').StoryFrame} */
function monthly(index,picks) {
  const [half,holdSecond,adjust] = picks
  const {pay,price,income,firstBuy,firstUnits,firstCash,previous,secondBuy,secondUnits,
    beforeFund,beforeCash,total,target,sell,fund,cash} = monthlyLedger(index,half,holdSecond,adjust)
  const log = []
  if (!picks.length) return {
    story:'近期用的钱已另留。每月有 '+pay+' 元到账。基金买了不同行业的股票，今天每份 10 元。不收买卖费，现金没有利息。',
    prompt:'发薪后，你打算每次拿多少买基金？',
    choices:['全部 '+pay+' 元','一半，剩下的留现金'],log,account:{start:pay,now:pay,note:'第一笔刚到账'}
  }
  log.push('第一个月，'+firstBuy+' ÷ 10 ＝ '+firstUnits+' 份，留现金 '+firstCash+' 元。')
  if (picks.length===1) return {
    story:'每份从 10 元'+(price<10?'跌':'涨')+'到 '+price+' 元。原来的 '+firstUnits+' 份现在值 '+previous+' 元。第二笔 '+pay+' 元刚到账，连同上月留下的 '+firstCash+' 元，有现金 '+(firstCash+pay)+' 元。',
    prompt:'第二笔钱到了，今天怎么用？',
    choices:['照旧，买 '+firstBuy+' 元','这次全留现金'],log,
    account:{start:income,now:previous+firstCash+pay,note:'第二笔刚到账，按今天的价格算'}
  }
  log.push('第二个月到账 '+pay+' 元，'+(holdSecond ? '这笔全留作现金。' :
    secondBuy+' ÷ '+price+' ＝ '+secondUnits+' 份。')+'合起来基金值 '+beforeFund+' 元，现金 '+beforeCash+' 元。')
  if (picks.length===2) return {
    story:'现在共 '+(firstUnits+secondUnits)+' 份，每份 '+price+' 元，基金值 '+beforeFund+' 元。加上现金 '+beforeCash+' 元，共 '+total+' 元。检查目标是各半，允许按金额买卖。',
    prompt:'现在要把基金和现金调成各半吗？',
    choices:['不动','调成各半'],log,account:{start:income,now:total,note:'两个月的基金和现金合计'}
  }
  log.push(adjust ? (sell>0?'卖出 ':'买入 ')+Math.abs(sell)+' 元基金，两边各 '+target+' 元。' :
    '没动，基金和现金分别保留 '+fund+' 元、'+cash+' 元。')
  return {
    story:'两个月共到账 '+income+' 元。现在基金值 '+fund+' 元，现金 '+cash+' 元，合计 '+total+' 元。',
    prompt:'核对这条路。下面四问都答对，就通过第 3 阶段综合任务。',choices:[],log,
    account:{start:income,now:total,note:'两个月的基金和现金合计'},
    help:[
      {id:'F10',part:4,label:'回看发薪'},{id:'F10',part:4,label:'回看收据'},
      {id:'F10',part:5,label:'回看各半'},{id:'F9',part:4,label:'回看四格公司'}
    ],
    checks:[
      choice('哪笔钱在每份从 10 元变到 '+price+' 元之后才到账？',
        ['第一笔','第二笔','两笔都在变化前'],1,'第二笔钱在价格变化后才来，没参与第一次涨跌。'),
      amount('单列第二次到账的钱，是多少？','元',pay,
        '只写当月收到的钱，填整数。','每月收到 '+pay+' 元，别把上月留下的现金算进去。'),
      amount('按现在的总额调成各半，基金和现金各是多少？','元',target,
        '每边金额 ＝ 现在的总额 ÷ 2。四舍五入到分。','按现值算，'+total+' ÷ 2 ＝ '+target+' 元。两边相加仍是 '+total+' 元。'),
      choice('如果换成只投同一行业的基金，多担了哪种风险？',
        ['每份价格不会再变','现金也会跟跌','同一条坏消息能同时影响多家公司'],2,'投在同一个行业的钱更多，同一件坏事就可能让更多钱一起受影响。')
    ],
    conclusion:'不选个股、只做分散投资，学到这里也可以停。'
  }
}

/** @type {import('./story-end.js').StoryModel} */
export const monthlyStory = {title:'两个月后查一次账',variants:['甲组 · 每月 20 元','乙组 · 每月 40 元'],steps:3,frame:monthly}
