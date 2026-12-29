import {amount} from './tasks.js'
import {money} from './numbers.js'
import {accounts,plans,instructions,sellToday,journey,fee} from './locked-math.js'
import {lockedAllocation,lockedSwap} from './locked-visuals.js'

const price=n=>money(n)+' 元'
const yuan=n=>money(n,Number.isInteger(n)?0:2)+' 元'
const diff=n=>money(n,Number.isInteger(n)?0:2,true)+' 元'
const help=part=>({id:'A17',part,label:'回看这一步'})
const inventory=['200 股都能卖','200 股都是今天新买的']
const paths=['后来原股收高','后来原股收低']
const base=['看从今天起','只盯最初买价']
const positions=order=>'现金 '+yuan(order.cash)+'，原股 '+order.stock+' 股，备选股 '+order.alternative+' 股。'

function condition(slip,order) {
  if (order.reason===3) return '第一张单缺 '+slip.blocked+' 股可卖旧股，跟着它的买单也要停。'
  if (order.reason===4) return '计划里没有下一张买单。'
  if (order.reason===1) return '只在明天开盘价低于卖价 '+price(slip.price)+'时接回。'
  const pair='连买费要 '+yuan(order.required)+'，手里有 '+yuan(slip.cash)+'。'
  return pair+(order.shortage?'还差 '+yuan(order.shortage)+'，不拆单。':'条件都满足。')
}

/** @type {import('./story-end.js').StoryModel} */
export const lockedStory={
  title:'把明早用不到的那张单划掉',variants:['今天 45 元，另有 206 元','今天 48 元，没有余钱'],
  chooseAtStart:true,steps:5,
  frame(group,choices) {
    const account=accounts[group]
    const [fresh,plan,path,decision,origin]=choices
    const {slip,order,final,stock,alternative}=journey(group,plan??0,path??0,{fresh:!!fresh})
    const log=[inventory[fresh],plans[plan],paths[path],instructions[decision],base[origin]].slice(0,choices.length)
    const opening='明天开盘，原股 '+price(stock[1].open)+'，备选股 '+price(alternative[1].open)+'。'
    const balance='现金 '+yuan(slip.cash)+'，原股 '+slip.shares+' 股。'
    const sale=slip.blocked?'今天可卖 0 股，卖单缺 '+slip.blocked+' 股，没成交。':slip.sold?
      '按 '+price(account.price)+'卖了 '+slip.sold+' 股，扣费到账 '+yuan(slip.received)+'。':'原股没动。'
    if (fresh==null) return {log,story:'试算 · 持有原股 200 股，今天总值 '+yuan(slip.start)+'。每单成交付 6 元，未成交不收费。今天刚买的普通 A 股今天不能卖。',
      prompt:'翻开买入日期。这批原股是哪天的？',choices:inventory}
    if (plan==null) return {log,story:(fresh?'今天刚按 '+price(account.price)+'买齐。':'早先按 '+price(account.oldPrice)+'买入。')+
      '今天可卖 '+slip.available+' 股，现金 '+yuan(slip.cash)+'。有足量对手，今天按 '+price(account.price)+'卖。明早只试一次，不够就停。',
      prompt:'等低价要低于卖价才接回 100 股。换股只买 200 股。选一种打算。',choices:plans,
      order:i=>{
        const quantity=sellToday(account,i,!!fresh).sold
        return quantity?{side:'sell',price:account.price,quantity,name:'原股',fee,description:'只动试算副本。卖款明早可用。'}:null
      }}
    if (path==null) return {log,story:plans[plan]+'。'+sale+balance,
      figure:()=>lockedAllocation({cash:slip.cash,shares:slip.shares,total:slip.total,
        receipt:slip.sold?{label:'今天卖出',amount:slip.sold*slip.price,fee}:undefined}),
      prompt:'想看哪一种后来？先只揭明天开盘。',choices:paths}
    const check=condition(slip,order)
    if (decision==null) return {log,story:plans[plan]+'。'+sale+balance+opening,
      prompt:'从刚才的计划看，明早这张买单怎样处理？',choices:instructions,
      gate:{correct:order.reason,message:check+'还没记买费。',help:help(plan===3?4:3)},
      order:i=>i===0&&order.bought?{side:'buy',price:order.opening,quantity:order.bought,
        name:order.alternative?'备选股':'原股',fee,description:'只按开盘价试一次。'}:null}
    const last='最后一天收盘，原股 '+price(stock[2].close)+'，备选股 '+price(alternative[2].close)+'。'
    const history='相对原始本金 '+yuan(slip.principal)+'，最后一天变化 '+diff(final.fromPurchase)+'。'
    const outcome=positions(order)+'从今天起付费 '+yuan(order.fees)+'。'
    if (origin==null) return {log,story:check+outcome+last,
      prompt:'今天总值 '+yuan(slip.start)+'。要看接下来这几天的变化，起点用哪个？',choices:base,
      gate:{correct:0,message:history+'这包括最初买入时付的费。换回今天再算。',help:help(5)}}
    const other=journey(group,plan,1-path,{fresh:!!fresh})
    const explain='最后一天 '+yuan(final.total)+'减今天 '+yuan(slip.start)+' ＝ '+diff(final.fromToday)+'。'
    return {log,story:outcome+last,
      figure:compared=>lockedSwap({cash:order.cash,shares:order.shares,asset:order.alternative?'备选股':'原股',
        original:stock,candidate:alternative,total:compared?final.total:undefined}),
      prompt:'今天总值 '+yuan(slip.start)+'。没卖掉的按最后一天收盘计，不再加一笔卖费。',choices:[],
      checks:[amount('最后一天总值比今天变了多少？','元',final.fromToday,
        '现金加剩余股数乘对应的收盘价，再减今天总值。少了填负数，精确到元。',explain)],
      findings:[plans[plan]+'。'+explain,history],
      alternative:{label:'对照另一种后来',text:paths[1-path]+'。'+condition(other.slip,other.order)+positions(other.order)+
        '最后一天原股 '+price(other.stock[2].close)+'，备选股 '+price(other.alternative[2].close)+'。总值 '+yuan(other.final.total)+'，比今天 '+diff(other.final.fromToday)+'。'},
      help:[help(5)],notePrompt:'看完两种后来，从今天起你更担心哪种变化？写一句，留给自己。',
      passedText:'账对上了。换一种后来，看看还剩什么。',
      conclusion:'过关要遇到三次不同的情况。缺可卖旧股，卖完后买入差钱，低价接回却仍比今天少。每次都要核对最后一天的账。'}
  }
}
