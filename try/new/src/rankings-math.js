import {withPrevious} from './chart-data.js'

export const boards=['沪主板','深主板','科创板','创业板']
const valid=n=>typeof n==='number'&&Number.isFinite(n)
const cents=n=>Math.round(n*100)

/** 一个入口一次只比较一项。用题给的未舍入字段判断门槛，名次由同项排在前面的只数给出。
 * @param {{board:number,metric:number,ahead?:number,stock?:number,index?:number,
 * low?:number,high?:number,volume?:number,float?:number}} fields */
export function rankTest({board,metric,ahead,stock,index,low,high,volume,float}) {
  const main=board===0||board===1
  const threshold=(main?[7,15,20]:[15,30,30])[metric]
  const rank=Number.isSafeInteger(ahead)&&ahead>=0?ahead+1:null
  let value=null
  if (metric===0&&valid(stock)&&(!main||valid(index))) value=main?stock-index:stock
  if (metric===1&&valid(low)&&valid(high)&&low>0&&high>=low) value=(high-low)*100/low
  if (metric===2&&valid(volume)&&valid(float)&&volume>=0&&float>0) value=volume*100/float
  const qualified=value==null?null:Math.abs(value)>=threshold
  return {value,threshold,rank,qualified,selected:qualified==null||rank==null?null:qualified&&rank<=5}
}

const purchases=[10,9,8,7,6,1,2,3,4,5]
const numbers='①②③④⑤⑥⑦⑧'
/** 排序只为产生名次。选择和去重都认原编号，不拿重复显示名合并。 */
export function seatRows(group) {
  const sales=[3,6,1,2,4,10,9,8,7,5]
  const swap=[0,9,6][group]
  const old=sales[0]
  sales[0]=sales[swap]
  sales[swap]=old
  return purchases.map((units,i)=>{
    const buy=units*2700,sell=sales[i]*2700
    const label=i===8?'机构专用':i===9?'沪股通专用':'模拟营业部'+numbers[i]
    return {id:i+1,label,buy,sell,net:buy-sell,buyRank:1+purchases.filter(n=>n>units).length,
      sellRank:1+sales.filter(n=>n>sales[i]).length}
  })
}

/** 每行成交只有一笔钱。主动方向只参与筛选和求差，不改变买卖双方各自的全场金额。
 * 另一只仅给出 3 万元的金额与方向，不补股数。 */
export function flowLedger(count=4,min=2,other=0) {
  const rows=[1000,1000,-1500,-500].slice(0,count).map(n=>{
    const quantity=Math.abs(n)
    const amount=quantity*20/10000
    return {quantity,amount,buy:n>0,included:amount>=min}
  })
  if (other) rows.push({quantity:null,amount:3,buy:other>0,included:3>=min})
  const sum=side=>rows.reduce((s,row)=>s+(side==null||row.included&&row.buy===side?row.amount:0),0)
  const both=sum(null),bought=sum(true),sold=sum(false)
  return {rows,both,bought,sold,net:bought-sold}
}

const bar=(open,high,low,close,lots)=>({open,high,low,close,volume:lots*100})
const listDay=bar(27,27,27,27,55)
const lessons=[
  [bar(28,29,27.5,29,15),bar(29,30,28,30,12),bar(30,31,29,31,18)],
  [bar(29,29,27.5,28,14),bar(28,28,26,26,16),bar(26,26,24,25,10)],
  [bar(29.7,29.7,29.7,29.7,3),bar(30,32,29,32,16),bar(32,33,30,31,15)]]
const ending=[
  [bar(28,28.5,27.5,28,12),bar(28,29,27,29,14),bar(29,30,28,30,15)],
  [bar(26,27,25,26,12),bar(27,27,26,26,13),bar(26,26,24,24,10)]]

function revealed(rows,day) {
  const labels=['榜日','第 1 天','第 2 天','第 3 天']
  return withPrevious([listDay,...rows.slice(0,day)].map((row,i)=>({...row,label:labels[i]})),25)
}
export function rankDays(group,day=0) {
  return revealed(lessons[group],day)
}

/** 给定足量的开盘成交或同价未排到。限价不是成交价，次日没成的单子不续。
 * 题设没有日内先未到、随后又穿过限价的情形。所有账款用分相加。
 * @param {import('./chart-data.js').Day[]} bars @param {number} bid @param {number} fee
 * @param {boolean} [early] */
function settle(bars,bid,fee,early=false) {
  const limit=[null,27,29.70][bid]
  const opening=bars[1]
  const state=!bid?'未报':!opening?'待揭':opening.low>limit?'未成交':
    opening.low===opening.high&&opening.open===limit&&opening.volume<=600?'未排到':'成交'
  const bought=state==='成交'
  const ended=bars.length===(early?3:4)
  const buy=bought?opening.open:null
  const sell=bought&&ended?(early?bars.at(-1).open:bars.at(-1).close):null
  const cost=buy==null?0:cents(buy)*100
  const fees=(Number(bought)+Number(sell!=null))*cents(fee)
  const shares=bought&&sell==null?100:0
  const cash=400000-cost-fees+(sell==null?0:cents(sell)*100)
  const total=cash+shares*cents(bars.at(-1).close)
  return {state,limit,low:opening?.low,buy,sell,cost:cost/100,shares,cash:cash/100,total:total/100,delta:(total-400000)/100,fees:fees/100}
}
export function rankTrade(group,bid,day=3,fee=0) {
  return settle(rankDays(group,day),bid,fee)
}
/** @param {number[]} bids */
export function rankTotal(bids,fee=0) {
  const rows=bids.map((bid,group)=>rankTrade(group,bid,3,fee))
  const sent=rows.filter(r=>r.state!=='未报').length
  const filled=rows.filter(r=>r.buy!=null).length
  const fees=rows.reduce((sum,r)=>sum+cents(r.fees),0)/100
  const total=rows.reduce((sum,r)=>sum+cents(r.total),0)/100
  return {rows,sent,filled,fees,total,delta:total-rows.length*4000}
}

/** 章末新数据。早卖仅揭到第 2 天开盘，不能拿当天收盘给开盘的决定作证。 */
export function rankCase(group,bid,sale=-1) {
  const day=sale===-1?1:sale===0?2:3
  const bars=revealed(ending[group],day)
  const trade=settle(bars,bid,5,sale===0)
  return {trade,day,bars:sale===0?bars.slice(0,2):bars,comparison:1-Math.sign(trade.delta)}
}
/** @param {string[]} routes */
export function rankingsPassed(routes) {
  const groups=new Set()
  for(const key of routes) {
    if(!/^[01]\/1\/[012]\/[01]\/[012]$/.test(key)) continue
    const [g,,bid,sale,answer]=key.split('/').map(Number)
    if (rankCase(g,bid,sale).comparison===answer) groups.add(g)
  }
  return groups.size===2
}
