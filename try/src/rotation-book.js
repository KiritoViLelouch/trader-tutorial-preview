import {boundary} from './patterns-math.js'

/** 下面两条回放不读也不改练习账户。价格和费用进账前换成分。
 * @typedef {import('./chart-data.js').Day} Bar
 * @typedef {{cash:number,stock:number|null,bought:number|null,trades:number,fees:number}} Account
 * @typedef {{side:'买入'|'卖出',stock:number,price:number,quantity:number,fee:number,reason:string}} Ticket
 * @typedef {{volume?:number,ahead?:number,canSell?:boolean}} Market
 * @typedef {{state:Account,tickets:Ticket[]}} Order */
export const paths=['快轮换','同一组连着走']
export const size=100
const cents=n=>Math.round(n*100)
const base=[19,20]
const values=[
  [[20,19,20,19,20,19,20,19,20,19,20,19,20,19,20,19,20,19,20,19,20],
   [20,21,20,21,23.10,21,20,21,20,21,20,21,20,21,20,21,20,21,20,21,20]],
  [[20,21,22,23,24,25,24,23,22,21,20,19,18,19,20,21,22,23,24,25,26],
   [20,20,20,20,20,20,21,23.10,24,25,26,27,28,27,26,25,24,23,22,21,20]]
]
export const waits=[4,7]
export const queue=(ahead,volume)=>Math.max(0,Math.min(size,volume-ahead))
/** @returns {Bar} */
function candle(previous,close,day,blocked=false) {
  const open=blocked?close:previous
  return {label:'第 '+day+' 天',previous,open,close,high:Math.max(open,close),low:Math.min(open,close),volume:blocked?200:1000}
}
export const pages=values.map((path,p)=>path.map((prices,k)=>prices.map((price,d)=>
  candle(d?prices[d-1]:base[k],price,d,k===1&&d===waits[p]))))
/** 另两只都收平，均值只取代表股涨跌幅的三分之一。排名只依赖截止当日。 */
export function board(bars) {
  const scores=bars.map(r=>(cents(r.close)-cents(r.previous))*100/(3*cents(r.previous)))
  return {scores,first:scores[0]===scores[1]?null:scores[0]>scores[1]?0:1}
}
/** @returns {Account} */
export const start=(cash=5000)=>({cash,stock:null,bought:null,trades:0,fees:0})
/** @param {Account} state */
export const available=(state,day)=>state.stock!=null&&state.bought<day?size:0
/** @param {Account} account @param {number} day @param {number} close */
export function mark(account,day,close) {
  const shares=account.stock==null?0:size
  const value=shares*cents(close)/100
  return {...account,value,total:(cents(account.cash)+cents(value))/100,shares,available:available(account,day)}
}

/** 本题每单只取模拟的整笔成交或零成交。先判断可卖和能否排到，再记费用。
 * @param {Account} balance @param {number|null} target @param {number[]} quotes
 * @param {number} day @param {number} fee @param {Market} [market] @returns {Order} */
export function place(balance,target,quotes,day,fee,market={}) {
  const state={...balance}
  /** @type {Ticket[]} */
  const tickets=[]
  /** @param {'卖出'|'买入'} side @param {number} stock @param {string} reason */
  function ticket(side,stock,reason) {
    const price=quotes[stock]
    const quantity=reason?0:size
    tickets.push({side,stock,price,quantity,fee:quantity?fee:0,reason})
    if(!quantity)return
    const buy=side==='买入'
    state.cash=(cents(state.cash)+(buy?-1:1)*size*cents(price)-cents(fee))/100
    state.stock=buy?stock:null
    state.bought=buy?day:null
    state.trades++
    state.fees=(cents(state.fees)+cents(fee))/100
  }
  if(state.stock!==target&&state.stock!=null) {
    const reason=!available(state,day)?'今天买的今天不能卖':market.canSell===false?'旧股没卖成':''
    ticket('卖出',state.stock,reason)
    if(reason)return {state,tickets}
  }
  if(target!=null&&state.stock==null) {
    const short=cents(state.cash)<size*cents(quotes[target])+cents(fee)
    const waiting=market.ahead!=null&&queue(market.ahead,market.volume)<size
    ticket('买入',target,short?'现金不够':waiting?'排不到':'')
  }
  return {state,tickets}
}
/** 先读前一日榜，再用开盘价试单。两份账不共用持仓。当天收盘只作估值和下一张榜。 */
export function replay(pace,fee=0,rotate=true) {
  const series=pages[pace]
  let balance=start()
  return Array.from({length:20},(_,i)=>{
    const day=i+1
    const yesterday=board(series.map(rows=>rows[day-1]))
    const target=rotate?yesterday.first??balance.stock:0
    const before=balance
    const bars=series.map(rows=>rows[day])
    const market=target===1&&day===waits[pace]?{ahead:300,volume:bars[1].volume}:{}
    const {state,tickets}=place(before,target,bars.map(b=>b.open),day,fee,market)
    balance=state
    const actual=mark(state,day,state.stock==null?0:bars[state.stock].close)
    return {day,before,target,market,tickets,actual,yesterday,today:board(bars),
      filled:tickets.filter(t=>t.quantity>0).length,missed:tickets.filter(t=>!t.quantity).length}
  })
}
export function pair(pace,fee) {
  const chase=replay(pace,fee),hold=replay(pace,fee,false)
  return chase.map((entry,i)=>{
    const ref=hold[i].actual
    const {actual}=entry
    return {...entry,ref,delta:actual.total-ref.total,extra:actual.fees-ref.fees}
  })
}
export function sameFills(a,b) {
  return a.length===b.length&&a.every((row,i)=>row.tickets.length===b[i].tickets.length&&row.tickets.every((t,k)=>{
    const other=b[i].tickets[k]
    return t.side===other.side&&t.stock===other.stock&&t.price===other.price&&t.quantity===other.quantity
  }))
}
/** 仅给这一页已揭开的收盘。第 11 天仍带第 10 天的前收。 */
export function strip(pace,stock,day) {
  return pages[pace][stock].slice(day>10?11:day===0?0:1,day+1)
}

export function storySeries(group,blocked) {
  const direction=group?1:-1
  const first=20+direction
  const old=[candle(20,first,1),candle(first,first+direction,2)]
  const limit=boundary(20,1)
  const fresh=blocked?[candle(20,limit,1,true),candle(limit,limit,2)]:
    [candle(20,20-direction,1),candle(20-direction,20-2*direction,2)]
  return [old,fresh]
}
export function finalSale(state,prices,day,attempt) {
  if(!attempt||state.stock==null)return {state:mark(state,day,prices[state.stock]??0),tickets:[],reason:state.stock==null?'没有股票':'按收盘估值'}
  const result=place(state,null,prices,day,5)
  return {state:mark(result.state,day,prices[state.stock]),tickets:result.tickets,reason:result.tickets[0].reason||'卖清 100 股'}
}
export function route(group,swap,blocked,afternoon=false,sell=false) {
  const bars=storySeries(group,blocked)
  const opening={...start(1000),stock:0,bought:0}
  const order=place(opening,swap?1:0,bars.map(t=>t[0].open),1,5,blocked?{ahead:300,volume:200}:{})
  const today=finalSale(order.state,bars.map(t=>t[0].close),1,afternoon)
  const later=finalSale(today.state,bars.map(t=>t[1].close),2,sell)
  return {opening,order,bars,today,later}
}
