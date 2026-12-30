import {amount,choice} from './tasks.js'
import {money} from './numbers.js'
import {seatRows,rankCase,rankingsPassed} from './rankings-math.js'
import {rankingCalendar} from './rankings-visuals.js'

const clock=['用今天的榜按今天收盘买','等实际看到']
const limits=['不跟','最多 27 元','最多 29.70 元']
const exits=['第 2 天开盘卖','第 3 天收盘卖']
const directions=['比朋友多','一样多','比朋友少']
const help=(part,label)=>({id:'A27',part,label})
const yuan=n=>money(n)+' 元'
const difference=n=>n===0?'一样多':(n>0?'多 ':'少 ')+money(Math.abs(n),0)+' 元'
const verifyFee=()=>({...amount('另算一笔。28 元买进 100 股，又按 28 元卖清，每次扣 5 元，净差多少？','元',-10,
  '卖款减买款，再减两次费用。少的钱填负数，保留到分。','买价等于卖价，仍要扣两次 5 元。'),signed:true})

/** @type {import('./story-end.js').StoryModel} */
export const rankingsStory={
  title:'你看到榜时，他已经买完了',variants:['甲组','乙组'],chooseAtStart:true,steps:4,
  frame(group,path) {
    const [wait,bid,sale,answer]=path
    const log=[]
    const condition='你和朋友各有 4,000 元。朋友不交易。你每次成交扣 5 元。'
    if(!path.length) return {log,story:'试算 · '+(group?'乙组':'甲组')+'。沿用第 2 节的甲乙两张榜，榜后三天另换数据。15:00 收盘 27 元。'+condition,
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
    const ticket=bought==null?(bid?'次日最低价 '+yuan(next.trade.low)+'，高于限价 '+yuan(next.trade.limit)+'，未成交。':'没报单，没有成交价。')+'还剩 4,000 元，持有 0 股。':
      '开盘按 '+yuan(bought)+'买到 100 股，扣了 5 元。可用现金 '+yuan(next.trade.cash)+'。'
    log.push(board+limits[bid]+'。'+ticket)
    const events=bought==null?[]:[{day:1,when:'开盘',label:'买到',price:bought}]
    if(path.length===2) return {log,story:'榜后第 1 天，收盘 '+yuan(next.bars[1].close)+'。'+ticket,
      figure:()=>rankingCalendar({time:'16:30',day:1,events}),
      prompt:bought==null?'只有现金。试选一次卖出时间，看看会发生什么。':'今天新买的不能当天卖。哪一天卖清？',choices:exits}
    const {trade,comparison,day}=rankCase(group,bid,sale)
    const exit=trade.sell==null?'手里没有股票，不能卖。没成交，不扣费。':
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
    const check=choice('能把榜日收盘当作次日买入价吗？',['能','不能'],1,'看到榜时已收盘。买入价看次日买入回单，卖出价另查。')
    return {log,story:exit+compare,figure,prompt:'核对净差和当时能用的价格。',choices:[],
      checks:[net,trade.buy==null?verifyFee():check],
      help:[help(5,'回看两次扣费'),help(trade.buy==null?5:4,'回看买卖回单')],
      findings:trade.buy==null?[ticket,'你和朋友一样多，费用都是 0 元。']:
        [ticket+exit,'买卖共扣 '+yuan(trade.fees)+'，比朋友'+difference(trade.delta)+'。'],
      passedText(routes){
        if (!rankingsPassed(routes)) return '还差'+(group?'甲组':'乙组')+'。'
        const other=1-group
        if (!bid&&[0,1].some(day=>routes.includes([other,1,0,day,1].join('/'))))
          return '两组都试过不跟。各留 4,000 元，和朋友一样。'
        // 只对照也走过的同一组选择，不用另一条路的价格替读者补成交。
        if (bid&&routes.includes([other,1,bid,sale,rankCase(other,bid,sale).comparison].join('/'))) {
          const [a,b]=[0,1].map(i=>rankCase(i,bid,sale).trade)
          return '都选“'+limits[bid]+'”“'+exits[sale]+'”。和朋友比，甲组'+(a.buy==null?'没买到，一样多':difference(a.delta))+'，乙组'+difference(b.delta)+'。'
        }
        return '两组都核过了。'
      }}
  }
}
