import {amount,choice} from './tasks.js'
import {money} from './numbers.js'
import {seatRows,rankCase} from './rankings-math.js'
import {rankingCalendar} from './rankings-visuals.js'

const clock=['用今天的榜按今天收盘买','等实际看到']
const limits=['不跟','最多 27 元','最多 29.70 元']
const exits=['第 2 天开盘卖','第 3 天收盘卖']
const directions=['比朋友多','一样多','比朋友少']
const help=(part,label)=>({id:'A27',part,label})
const yuan=n=>money(n)+' 元'
const verifyFee=()=>({...amount('如果从 28 元买进 100 股，又按 28 元卖清，每次扣 5 元，净差多少？','元',-10,
  '卖款减买款，再减两次费用。少的钱填负数，保留到分。','买价等于卖价，仍要扣两次 5 元。'),signed:true})

/** @type {import('./story-end.js').StoryModel} */
export const rankingsStory={
  title:'你看到榜时，他已经买完了',variants:['甲组','乙组'],chooseAtStart:true,steps:4,
  frame(group,path) {
    const [wait,bid,sale,answer]=path
    const log=[]
    const condition='你和朋友各有 4,000 元。朋友不交易。你每次成交扣 5 元。'
    if(!path.length) return {log,story:'试算 · '+(group?'乙组':'甲组')+'。15:00 收盘 27 元。'+condition,
      figure:()=>rankingCalendar({time:'15:00',day:0}),prompt:'想照榜买，现在怎么做？',choices:clock,
      gate:{correct:1,message:'15:00 还没看到完整榜，不能用它回到这个时刻成交。没有送出委托。',help:help(4,'回看可见时间')}}
    log.push(clock[wait]+'。')
    const row=seatRows(group)[0]
    const board='16:30 看到了榜。买入第一行买 '+yuan(row.buy)+'，卖 '+yuan(row.sell)+'。'
    if(path.length===1) return {log,story:board+condition,figure:()=>rankingCalendar({time:'16:30',day:0}),
      response:{ok:wait===1,text:'现在才见到两列金额。只考虑次日的买单。'},
      prompt:'次日开盘前，100 股要不要报？',choices:limits}
    const next=rankCase(group,bid)
    const bought=next.trade.buy
    const ticket=bought==null?(bid?'全天没到 27 元，没买到。':'没有送单。')+'还剩 4,000 元，持有 0 股。':
      '开盘按 '+yuan(bought)+'买到 100 股，扣了 5 元。可用现金 '+yuan(next.trade.cash)+'。'
    log.push(board+limits[bid]+'。'+ticket)
    const events=bought==null?[]:[{day:1,when:'开盘',label:'买到',price:bought}]
    if(path.length===2) return {log,story:'榜后第 1 天，收盘 '+yuan(next.bars[1].close)+'。'+ticket,
      figure:()=>rankingCalendar({time:'16:30',day:1,events}),
      prompt:bought==null?'只有现金。试选一次卖出时间，看看会发生什么。':'今天新买的不能当天卖。哪一天卖清？',choices:exits}
    const {trade,comparison,day}=rankCase(group,bid,sale)
    const exit=trade.sell==null?'手里没有股票，不能卖。没有第二笔成交，也没有费用。':
      exits[sale]+'，按 '+yuan(trade.sell)+'卖清，再扣 5 元。'
    if(trade.sell!=null) events.push({day,when:sale?'收盘':'开盘',label:'卖清',price:trade.sell})
    log.push(trade.sell==null?exits[sale]+'。'+exit:exit)
    const figure=()=>rankingCalendar({time:'16:30',day,events})
    const totals={left:trade.total,right:4000,leftLabel:'你',rightLabel:'朋友',unit:'元'}
    const compare='你有 '+yuan(trade.total)+'，朋友有 4,000 元。'
    if(path.length===3) return {log,story:ticket+exit,figure,comparison:totals,
      prompt:'现在和朋友比呢？',choices:directions,gate:{correct:comparison,message:compare+'把两笔末款并排看。',help:help(5,'回看费用和未成交')}}
    log.push(directions[answer]+'。')
    const net={...amount('这次扣费后比朋友多或少多少？','元',trade.delta,
      '自己的末款减 4,000。少的钱填负数，保留到分。',compare+'相差 '+money(trade.delta,2,true)+' 元。'),signed:true}
    const check=choice('能拿榜日 27 元当自己的成交价吗？',['能','不能'],1,'看到榜时已收盘。自己的成交价只能从实际成交回单查。')
    return {log,story:exit+compare,figure,prompt:'核对净差和当时能用的价格。',choices:[],
      checks:[net,trade.buy==null?verifyFee():check],
      help:[help(5,'回看两次扣费'),help(trade.buy==null?5:4,'回看买卖回单')],
      findings:[ticket+exit,compare+'两组即使都等到第 3 天，也会因买入价、卖出价和是否买到而有不同结果。'],
      passedText:'两组都试过以后，用自己的成交价解释差别。'}
  }
}
