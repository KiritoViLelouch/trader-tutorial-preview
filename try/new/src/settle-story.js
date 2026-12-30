import {choice,amount} from './tasks.js'
import {whole} from './numbers.js'
import {settlementPath} from './settle-math.js'

const dates = {id:'U4',part:4,label:'回看两枚章'}
const budgetHelp = {id:'U4',part:1,label:'回看买得起几股'}
const paymentHelp = {id:'U4',part:5,label:'回看付款来源'}
const hint = '全交收后＝未用＋卖新股所得。另算乙组 15 美元买 20 美元一整股的缺口。填整数美元。'

/** @type {import('./story-end.js').StoryModel} */
export const settleStory = {
  title:'同一笔卖款能用几次？',variants:['甲 · 30 美元','乙 · 15 美元'],steps:4,
  frame(index,path) {
    const {budget,buyDay,qty,cost,free,short,paidDay,saleDay,sold,risk,last,total,change} = settlementPath(index,path)
    const account = {start:budget,now:total,unit:'美元',note:'试算，未用款加新卖款，含未交收款'}
    const log = []
    if (!path.length) return {account,log,
      story:'12 月 14 日周一，现金账户只有已付清的旧股。上午全卖，得 '+budget+' 美元，周二交收。没有别的钱，券商允许先用待收款。题中有对手接足，不计费。',
      prompt:'用旧股卖款买另一只股票，什么时候买？',choices:['周一现在买','周二确认到账再买']}
    const source = buyDay===14 ? '周一，旧股卖款待收。':'周二，确认旧股卖款已交收。'
    log.push(source)
    if (path.length===1) return {account,log,story:source+'有 '+budget+' 美元。每股 20 美元，支持半股和整股限价单，按 20 美元成交。',
      prompt:'这笔钱用多少？',choices:['买 1 股','买 0.5 股']}
    const purchase = short ? '差 '+short+' 美元，整股单没发，保留 '+free+' 美元。' :
      '买 '+qty+' 股，用 '+cost+' 美元，余 '+free+' 美元。'+(paidDay>buyDay?'旧股款待收，还没付清。':'买入时就已付清。')
    log.push(purchase)
    if (path.length===2) return {account,log,story:purchase,
      prompt:short?'买单没发，现在有多少新股？':'卖价都设为每股 18 美元。什么时候全卖？',
      choices:short?['查持仓','再卖']:['买入当天下午','下一交收营业日确认付清后']}
    const review = risk?'早卖有违规风险，假设交易照常交收。':'本例没有未付清就卖的问题。'
    const receipt = short ? (path[2]?'卖单被拦。':'查到新股 0 股。')+'只有 14 日旧股卖款。' :
      saleDay+' 日卖新股，收 '+qty+' × 18 ＝ '+sold+' 美元。'+review
    log.push(receipt)
    if (path.length===3) return {account,log,story:receipt,prompt:'最后一笔卖款，哪天能盖已交收章？',
      choices:[last-1+' 日',last+' 日'],gate:{correct:1,message:'这是成交当天。回到回单，从交易日再数一个交收营业日。',help:dates}}
    log.push(last+' 日，最后一笔交收。')
    const counter = '周一用旧股待收款买新股，没别的钱，当天下午亏着卖掉。'
    return {account,log,story:last+' 日全部交收。未用 '+free+' 美元，卖新股所得 '+sold+' 美元。'+(risk?review:''),
      prompt:'核对两笔金额，再判断'+(risk?'这条路。':'另一张回单。'),choices:[],readings:{count:2,hint},
      checks:[
        amount('最终现金','美元',total,hint,free+' ＋ '+sold+' ＝ '+total+' 美元。旧股款里已经安排的部分不能再加。'),
        amount('乙组差额','美元',5,hint,'20 − 15 ＝ 5 美元。整股买不到，原款仍在。'),
        choice(counter+'有问题吗？',['亏钱就没事','没付清就卖，有违规风险','只要成交就没事'],1,
          '用于付款的旧股卖款要等周二才交收。违规风险和赚亏无关。')
      ],
      findings:['原款 '+budget+' − 买入 '+cost+' ＋ 卖出 '+sold+' ＝ '+total+' 美元。相对旧股卖款变化 '+whole(change)+' 美元。',
        risk?'即使都交收了，也别忽略过早卖出的警告。':short?'没有持仓，也没有第二笔卖款。':'卖出前已付清，这笔不触发本例违规。'],
      passedText:'已核过整股缺口、付款顺序和最后交收日。',
      help:[paymentHelp,budgetHelp,paymentHelp]}
  }
}
