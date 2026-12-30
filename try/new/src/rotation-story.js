import {choice,amount} from './tasks.js'
import {money,whole} from './numbers.js'
import {route} from './rotation-book.js'
import {rotationPending} from './rotation-math.js'
import {rotationTrade} from './rotation-visuals.js'

const names=['旧股','新股']
/** @param {import('./rotation-book.js').Ticket[]} tickets @returns {import('./rotation-visuals.js').Ticket[]} */
const slips=tickets=>tickets.map(t=>({label:t.side+names[t.stock],state:t.quantity?'filled':'missed',
  value:t.quantity+' 股',detail:t.reason||'扣 '+t.fee+' 元'}))
const holdings=state=>[
  {label:'现金',value:whole(state.cash)+' 元'},
  {label:state.stock==null?'持股':names[state.stock],value:(state.stock==null?0:100)+' 股'}
]
const note=state=>'现金 '+whole(state.cash)+' 元，'+(state.stock==null?'没有股票。':'还有'+names[state.stock]+' 100 股。')
const help=(part,label)=>({id:'A22',part,label})

/** @type {import('./story-end.js').StoryModel} */
export const rotationStory={
  title:'想换的那只没买到，下午还能卖什么？',steps:4,variants:['甲组','乙组'],chooseAtStart:true,
  frame(group,path) {
    const log=[]
    const n=path.length
    const [swap,miss,keep,value]=path
    const name=group?'乙组':'甲组'
    const intro='试算 · '+name+'。现金 1,000 元，旧股 100 股都能卖。两只昨收都为 20 元，新组昨天第一。成交一笔扣 5 元。'
    if(!n)return {log,story:intro,prompt:'开盘时旧股 20 元。先决定，不给自己补单。',choices:['留旧股','全卖换新股'],
      highlight:'两组各换成一次，再看一次排不到，亲手试一次刚买当天卖。'}
    log.push(swap?'旧股卖了 100 股，每股 20 元，扣 5 元。':'保留旧股，今天不开新单。')
    if(n===1)return {log,story:intro+log[0],prompt:'现在才翻当天新股的报价。不换也能看。',choices:['20 元能买到','22 元排不到']}
    const {bars,order,today,later}=route(group,!!swap,!!miss,!keep,!value)
    const quote=miss?'新股报 22 元，同价前面有 300 股不撤，全天只成交 200 股。':'新股 20 元，数量够。'
    log.push(quote+(swap?miss?'没买到。':'买入 100 股，扣 5 元。':'只看，没报买。'))
    const owned=order.state.stock
    const current=owned??1
    const morning=note(order.state)
    const explain=owned==null?'已经没有股票。':owned===1?'新股今天刚买，今天可卖 0 股。':'旧股是昨天留下的，今天可卖 100 股。'
    if(n===2)return {log,story:log[1]+morning+'下午的决定先记下，只按可卖股数执行。',
      figure:()=>rotationTrade({day:1,previousRank:{time:'昨天收盘',label:'新组第一'},holdings:holdings(order.state),
        tickets:slips(order.tickets),noOrder:'留旧股，未下单'}),
      prompt:'今天下午怎么做？没成的单不会自动延续。',choices:['试着收盘全卖','今天不卖']}
    const first=(keep?'今天不卖。':'试着收盘全卖。')+explain+(!keep&&owned===0?'按 '+money(bars[0][0].close)+' 元卖清，扣 5 元。':'')
    log.push(first)
    const todayLine=first+note(today.state)
    if(n===3)return {log,story:todayLine,
      figure:()=>rotationTrade({day:'第 1 天下午',stock:names[current],bars:owned==null?undefined:[bars[current][0]],selectedBar:0,
        holdings:holdings(today.state),tickets:slips(today.tickets),noOrder:owned==null?'没有持股，未下单':'今天不卖，未下单'}),
      prompt:'明天再决定一次。卖清要有股票才能成交，估值只是按收盘价记值。',choices:['收盘卖清','按收盘估值']}
    const stock=today.state.stock
    const last=stock==null?'明天没有股票，不发生交易。':names[stock]+'明天收 '+money(bars[stock][1].close)+' 元。'+
      (value?'按收盘估值，不扣卖出费。':'按收盘卖清，扣 5 元。')
    log.push(last)
    const result=later.state
    const available=owned===0?100:0
    return {log,story:todayLine+last,
      figure:()=>rotationTrade({day:2,stock:names[current],bars:stock==null?undefined:bars[stock],selectedBar:1,
        tickets:slips(later.tickets),noOrder:stock==null?'没有持股，未下单':'只估值，未卖出'}),
      prompt:'按这条路核对可卖股数和最后的总值。',choices:[],
      checks:[
        amount('第一天下午做决定前可卖几股？','股',available,'只算上午没卖掉的旧股。填整数。',explain),
        amount('第二天结束时，总值是多少？','元',result.total,'总值＝现金 ＋ 剩下的股数 × 收盘价。卖成才减 5 元。填整数。',last+note(result)),
        choice('如果改选另一种明天，末值会一样吗？',['一样，已经没股票可卖','不同，卖清要多付一笔费用'],Number(stock!=null),
          stock==null?'明天开始时就空仓，两种做法都没有费用。':'明天仍有股票。同一收盘价，卖出要扣 5 元，估值不扣。')],
      findings:[explain,'明天结束。'+note(result)+'总值 '+whole(result.total)+' 元。'],
      help:[help(4,'回看可卖'),help(5,'回看两本账'),help(5,'回看成交费用')],passedText(routes){
        const pending=rotationPending(routes)
        return pending.length?'还差'+pending.join('、')+'。':'两组都换成过，也试过排不到和买到当天试卖。'
      }}
  }
}
