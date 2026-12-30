import {amount,choice} from './tasks.js'
import {money} from './numbers.js'
import {queueLine} from './queueing-visuals.js'
import {queueCase,queueSale} from './queueing-math.js'

const when=['10:00 早排','10:05 再排']
const orders=['留单','撤回']
const wait=['当天卖掉','留到明天再看']
const exits=['明天开盘卖','明天收盘卖']
const guarantees=['早排能保证赚','不能保证']
const help=(part,label)=>({id:'A28',part,label})
const yuan=n=>money(n)+' 元'

/** 题设用历史队列中的一个位置，不向成交带添加订单。每步只读目前的回执。
 * @type {import('./story-end.js').StoryModel} */
export const queueingStory={
  title:'轮到你时，队伍还在吗？',steps:5,variants:['甲组','乙组'],chooseAtStart:true,
  frame(group,path) {
    const log=[]
    const [late,cancel,today,close,claim]=path
    if(!path.length) return {log,story:'试算 · '+(group?'乙组':'甲组')+'。昨收 20 元。10:00 前按 22 元成交了 500 股。你有 3,000 元，报买 100 股，每次成交扣 5 元。',
      prompt:'同样出 22 元，选哪个位置？',choices:when,
      highlight:'先在甲、乙都试一次晚排留单，再换一种选择。用原队列中的位置，撤回就恢复原单。'}
    const ahead=late?700:400
    log.push(when[late]+'，前面 '+ahead+' 股。')
    if(path.length===1) return {log,story:'10:08，队里共 1,100 股。刚才无人撤单，也没有新增成交。你前面有 '+ahead+' 股。',
      figure:()=>queueLine({state:{ahead,mine:100,behind:1000-ahead},showReceipt:false,label:'一格 100 股，找找“我”'}),
      prompt:'现在要不要撤回？',choices:orders}
    const {state,status}=queueCase(group,late,cancel)
    const bought=state.filled>0
    const decision=cancel?'已收到撤单确认，原来那笔放回队列。':'你的单留在原处。'
    const trading=group?'随后 22 元成交 1,100 股，队伍清空。又在 21 元、20 元各成交 200 股，收 20 元。':
      '随后 22 元成交 500 股，再没人卖，收盘仍封在 22 元。'
    const ticket=status+'。'+(bought?'买入 100 股，付 2,200 元，另扣 5 元。':'没有买到，现金仍有 3,000 元。')
    log.push(orders[cancel]+'。'+ticket)
    const figure=()=>queueLine({state,showCash:true,label:'当天最后一笔之后 · '+status})
    if(path.length===2) return {log,story:decision+trading+ticket,figure,
      prompt:'当天能把这笔新买的卖了吗？',choices:wait,
      gate:{correct:1,message:bought?'可卖 0 股。今天新买的不能当天卖，回单不变。':'没有买到，可卖 0 股。原来的钱还在。',help:help(2,'回看当天能卖多少')}}
    log.push(wait[today]+'，当天可卖 0 股。')
    if(path.length===3) return {log,story:ticket+'明天有足量对手，成交一次扣 5 元。',figure,
      response:{ok:today===1,text:'当天可卖 0 股，没添一笔成交。'},
      prompt:bought?'选明天哪个时刻卖清。':'试选一个卖出时刻，看没有持股会怎样。',choices:exits}
    const sale=queueSale(group,late,cancel,close)
    const exit=bought?exits[close]+'，按 '+yuan(sale.price)+'卖清，再扣 5 元。':
      '这时没有股票可卖。没有卖出成交，不收费用。'
    log.push(exits[close]+'。'+(bought?'成交价 '+yuan(sale.price)+'。':'无股可卖。'))
    const other=queueSale(1-group,late,cancel,close)
    const compare='相同位置、撤留和卖出时间，另一组剩 '+yuan(other.balance)+'。'
    if(path.length===4) return {log,story:ticket+exit+'末款 '+yuan(sale.balance)+'。'+compare+
      (bought?'假如这次没卖掉，收盘价是每股 20 元，手里的股票就值 2,000 元。加上现金 795 元，账户共值 2,795 元。因为没有成交，实际收到的卖款是 0 元。':''),
      related:{id:'A16',part:3,label:'回看卖不掉的情形'},
      prompt:'早排就能保证赚钱吗？',choices:guarantees,comparison:{left:sale.balance,right:other.balance,
        unit:'元',leftLabel:'这一次',rightLabel:'另一组'},
      gate:{correct:1,message:'早排只改变位置。乙组即使早排买到，第二天也可能低价卖出。',help:help(4,'回看自己的买价')}}
    log.push(guarantees[claim]+'。')
    const price=close?'收盘':'开盘'
    const alternative='都改成早排、留单、次日'+price+'卖。甲组剩 '+yuan(queueSale(0,0,0,close).balance)+
      '，乙组剩 '+yuan(queueSale(1,0,0,close).balance)+'。'
    return {log,story:decision+trading+exit,choices:[],prompt:'核对自己的账。只算真正成交的单。',
      checks:[
        choice('查买入回执，属于哪一种？',['没排到','主动撤回','已成交'],cancel?1:bought?2:0,ticket),
        amount('最后还剩多少钱？','元',sale.balance,'3,000 ＋（卖价 − 22）× 成交股数 − 成交次数 × 5。没买到保留本金。保留到分。',ticket+exit)],
      help:[help(2,'回看自己的排队位置'),help(4,'回看按成交对账')],
      findings:[ticket+exit+'末款 '+yuan(sale.balance)+'。',alternative],
      passedText:'甲乙都试过晚排留单，再换一条路核对一次。早排改变顺序，不决定赚赔。'}
  }
}
