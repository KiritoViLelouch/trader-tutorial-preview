import {whole} from './numbers.js'
import {choice,amount} from './tasks.js'

const shops = [
  {price:10,cost:6,fixed:20},
  {price:12,cost:8,fixed:30}
]

export function shopOrder(index,discount,service,drop) {
  const {price,cost,fixed} = shops[index]
  const kept = price-discount-cost
  const sales = (discount ? 9 : 6)+service*2
  const fee = service*6
  const profit = sales*kept-fixed-fee
  return {kept,sales,fee,profit,nextCount:sales-drop*4,next:profit-drop*4*kept}
}

/** @type {import('./story-end.js').StoryModel} */
export const rivalStory = {
  title:'对面开了新店',variants:['甲店','乙店'],steps:3,
  frame(index,choices) {
    const {price,cost,fixed} = shops[index]
    const log = []
    const [discount,service,drop] = choices
    if (!choices.length) return {
      story:'每件卖 '+price+' 元，做一件花 '+cost+' 元。每月不管卖几件都要付 '+fixed+' 元。先假定原价卖 6 件，降价能卖 9 件。',
      prompt:'对面开店了，咱们怎么标价？',choices:['保持原价','每件便宜 1 元'],log
    }
    const kept = price-discount-cost
    log.push((discount?'降价':'原价')+'，每件先留 '+(price-discount)+' − '+cost+' ＝ '+kept+' 元。')
    if (choices.length===1) return {
      story:'照这个价格先算卖 '+(discount?9:6)+' 件。如果送上门，先假定每月能多卖 2 件，每月另花 6 元。',
      prompt:'再花 6 元做上门服务吗？',choices:['做','不做'],log
    }
    const {sales,profit,fee,nextCount,next} = shopOrder(index,discount,1-service,drop??0)
    log.push((fee?'上门服务，':'不做服务，')+sales+' × '+kept+' − '+fixed+' − '+fee+' ＝ '+whole(profit)+' 元。')
    if (choices.length===2) return {
      story:'本月卖了 '+sales+' 件，净利润 '+whole(profit)+' 元。下月照原来的选择，价格和服务都不变，费用照付。',
      prompt:'下个月接到多少订单？',choices:['件数不变','比这月少 4 件'],log
    }
    log.push((drop?'少 4 件，':'件数不变，')+nextCount+' × '+kept+' − '+fixed+' − '+fee+' ＝ '+whole(next)+' 元。')
    const rows = ['原价不服务','原价做服务','降价不服务','降价做服务'].map((label,i)=>{
      const bill = shopOrder(index,Math.floor(i/2),i%2,0)
      return [label,bill.sales+' 件',whole(bill.profit)+' 元']
    })
    return {
      story:'这个月卖了 '+sales+' 件，利润 '+whole(profit)+' 元。下月按新订单算，利润 '+whole(next)+' 元。',
      prompt:'把同一家店本月的四种做法并排看。哪次忙得多，却没多赚钱？',choices:[],log,
      table:{head:['本月做法','件数','利润'],rows},
      checks:[
        choice('哪两行能看出，卖得最多的一行没有多赚？',
          ['两行原价','两行降价','两行做服务'],1,'降价后卖 9 件和 11 件，利润相同。多卖 2 件多留 6 元，正好付服务费。'),
        choice('真要照这个例子做，哪件事还得查？',
          ['每月上门能否多卖 2 件','2 件各留 3 元合计是否为 6 元'],0,'多卖 2 件是题里的假设。要看价格一样时，有没有上门服务的实际订单差多少。')
      ],
      help:[{id:'F11',part:3,label:'回看扣开销'},{id:'F11',part:2,label:'回看顾客会不会走'}]
    }
  }
}

const ledgers = [
  {opening:100,sale:80,cost:60,service:20},
  {opening:150,sale:120,cost:130,service:30}
]

/** 新单的入账日改变利润、应收、净资产，不能凭空改变现金。 */
export function yearEnd(index,half,signed,entered=signed) {
  const {opening,sale,cost,service} = ledgers[index]
  const received = half ? sale/2 : sale
  const cash = opening+received-cost
  function snapshot(year) {
    const extra = year===0 ? service : 0
    const profit = sale-cost+extra
    const due = sale-received+extra
    return {cash,profit,due,equity:cash+due}
  }
  const reported = snapshot(entered)
  const correct = snapshot(signed)
  return {opening,received,correct,reported,difference:reported.profit-correct.profit}
}

/** @type {import('./story-end.js').StoryModel} */
export const closingStory = {
  title:'结账前又来一单',variants:['甲店','乙店'],steps:3,
  frame(index,choices) {
    const {opening,sale,cost,service} = ledgers[index]
    const log = []
    const [half,signed,entered] = choices
    if (!choices.length) return {
      story:'起初只有现金 '+opening+' 元。老单卖 '+sale+' 元，成本 '+cost+' 元已付清。没有债，也没有其他收支。',
      prompt:'老单已经交付，顾客付了多少？',choices:['全款','一半'],log
    }
    const {received,correct,reported,difference} = yearEnd(index,half,signed,entered)
    log.push((half?'收一半':'收全款')+'，实收 '+received+' 元，顾客还欠 '+(sale-received)+' 元。现金 '+opening+' ＋ '+received+' − '+cost+' ＝ '+correct.cash+' 元。')
    if (choices.length===1) return {
      story:'又接了一单 '+service+' 元的服务，没有额外成本，还没收钱。合同约定签收时才算完成，届时一次记收入。',
      prompt:'新单是哪天签收的？',choices:['年底签收','明年签收'],log
    }
    log.push('新单 '+service+' 元，'+(signed?'明年':'今年年底')+'签收，尚未收款。')
    if (choices.length===2) return {
      story:'按合同，签收才算交付。新单在'+(signed?'明年':'今年年底')+'签收。只核对今年的账。',
      prompt:'新单这笔收入该放在哪一年？',choices:['今年','明年'],log
    }
    const {profit,cash,due,equity} = correct
    log.push('选了'+(entered?'明年':'今年')+'。今年利润 '+whole(reported.profit)+' 元，应收 '+reported.due+' 元，净资产 '+reported.equity+' 元。')
    if (difference) return {
      story:'这笔服务'+(difference>0?'记早了。今年多报':'记晚了。今年少报')+' '+Math.abs(difference)+' 元。更正时三项一起改，现金不动。',
      prompt:'回到上一步，按签收日改对年份，再来对账。',choices:[],log,
      table:{head:['今年（元）','原先','更正后'],rows:[
        ['利润',whole(reported.profit),whole(profit)],['应收',String(reported.due),String(due)],
        ['净资产',String(reported.equity),String(equity)],['现金',String(cash),String(cash)]
      ]}
    }
    return {
      story:'年份对上了。年末现金 '+cash+' 元，应收 '+due+' 元。年初只有现金 '+opening+' 元，今年利润 '+whole(profit)+' 元，没有分红或新投入。',
      prompt:'用两种办法核对今年底的净资产。',choices:[],log,
      checks:[
        amount('从年末手里的东西算，净资产多少？','元',equity,'年末现金 ＋ 应收。填整数。',cash+' ＋ '+due+' ＝ '+equity+' 元。'),
        amount('从年初的家底算，年末净资产多少？','元',equity,'年初净资产 ＋ 本年利润。亏损要扣，填整数。',opening+' ＋（'+whole(profit)+'）＝ '+equity+' 元。')
      ],
      passedText:'按签收日重算，今年利润是 '+whole(profit)+' 元。现金 '+cash+' 元加上未收的 '+due+' 元，和账上的净资产 '+equity+' 元对上了。',
      help:[{id:'F11',part:6,label:'回看月底的账'},{id:'F11',part:7,label:'回看三页账'}]
    }
  }
}
