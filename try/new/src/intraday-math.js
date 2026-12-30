// 时间只在同一交易日内相减。金额先用整数分累计，画图和比较都不拿显示值回算。
import {rateOf} from './quotes-math.js'

/** @typedef {{time:string,price:number|null}} Point */
/** @typedef {Point & {qty:number}} Trade */

const cents = n=>Math.round(n*100)
const valid = n=>Number.isFinite(n) && n>0 && Math.abs(cents(n)/100-n)<1e-8
const clock = offset=>'10:'+String(offset).padStart(2,'0')

/** @param {string} time */
export function minute(time) {
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) return null
  const [h,m] = time.split(':').map(Number)
  return h*60+m
}

export const snapshots=[
  {time:'09:30',trade:10, index:1000},
  {time:'09:35',ask:10.30,index:1001},
  {time:'09:40',trade:10.20,index:1002},
  {time:'11:30',trade:10.40,index:1000},
  {time:'13:00',trade:10.10,index:998},
  {time:'14:55',trade:10.30,index:1004}
]

/** 只有确知没有新成交，才沿用上一笔。记录中断后等下一笔真实成交。
 * @param {{time:string,trade?:number,ask?:number,missing?:boolean}[]} tape */
export function sampled(tape) {
  let last=null, from='', missing=false
  return tape.map(({time,trade,missing:gap})=>{
    if (gap || (trade!=null && !valid(trade))) {
      missing=true
      last=null
      from=''
    } else if (trade!=null) {
      missing=false
      last=trade
      from=time
    }
    return {time,price:last,from,missing,reason:last!=null?'':missing?'记录没传来，留空':'今天还没成交'}
  })
}

/** 图形、按钮和读屏只接收已揭开的部分。 */
export function snapshot(count,index=false) {
  if (!Number.isInteger(count) || count<0 || count>snapshots.length) throw RangeError('时刻超出记录')
  const rows=snapshots.slice(0,count)
  const points=index ? rows.map(({time,index:price})=>({time,price,from:time,reason:'',missing:false})) : sampled(rows)
  const last=points.at(-1)
  const prev=index?1000:10
  return {points,last,prev,rate:last?rateOf({price:last.price,prev}):null}
}

/** 每一笔保留原始分数和股数。0 股相当于移除这笔。
 * @param {Trade[]} trades */
export function runningMean(trades) {
  let totalCents=0, shares=0
  const points=[]
  for (const {time,price,qty} of trades) {
    if (!Number.isSafeInteger(qty) || qty<0 || !valid(price)) throw RangeError('请用有效单价和非负整数股')
    if (!qty) continue
    totalCents+=cents(price)*qty
    shares+=qty
    if (!Number.isSafeInteger(totalCents) || !Number.isSafeInteger(shares)) throw RangeError('记录超过计算范围')
    points.push({time,price,average:totalCents/(100*shares),shares,totalCents})
  }
  const last=points.at(-1)
  return {points,shares,totalCents,total:totalCents/100,average:last?.average??null,latest:last?.price??null}
}

export function pieces(low,high,includeNext=false) {
  if (![low,high].every(n=>Number.isInteger(n)&&n>=0&&n<=3)) throw RangeError('每边只能放 0 至 3 张')
  return runningMean([
    {time:'09:30',price:10,qty:100*low},
    {time:'10:00',price:11,qty:100*high},
    {time:'10:30',price:10,qty:includeNext?100:0}
  ])
}

export function retreat(price,peak=10.8,previous=10) {
  if (![price,peak,previous].every(valid)) return null
  const drop=cents(peak)-cents(price)
  return {decline:Math.max(0,drop)/100,above:Math.max(0,-drop)/100,daily:(cents(price)-cents(previous))/100}
}

/** 两点之间须有正的时间差，且不能跨过午休。
 * @param {Point} start @param {Point} end */
export function pace(start,end) {
  const a=minute(start.time), b=minute(end.time)
  if (a==null || b==null || !valid(start.price) || !valid(end.price) ||
      b<=a || (a<780 && b>690)) return null
  return (cents(end.price)-cents(start.price))/(b-a)
}

export function stretch(second=15,uncover=false) {
  if (![15,25,35].includes(second)) throw RangeError('只能换到给定时刻')
  const prices=[1000,1060,1020]
  for(let offset=15;offset<second;offset+=5) prices.push(1020+(offset-10)/5)
  prices.push(1050)
  if (uncover) prices.push(1010)
  return prices.map((value,i)=>({time:clock(i*5),price:value/100}))
}

/** 相邻、等间隔，且要严格高过左右两边。
 * @param {Point[]} points */
export function peaks(points) {
  const found=[]
  for(let i=1;i<points.length-1;i++) {
    const [left,p,right]=points.slice(i-1,i+2)
    if (![left,p,right].every(item=>valid(item.price) && minute(item.time)!=null)) continue
    if (minute(p.time)-minute(left.time)!==5 || minute(right.time)-minute(p.time)!==5) continue
    if (p.price>left.price && p.price>right.price) found.push(i)
  }
  return found
}

/** @param {Point[]} points @param {number[]} chosen */
export function interval(points,chosen) {
  const [a,b]=peaks(points).filter(i=>chosen.includes(i))
  return b==null ? null : minute(points[b].time)-minute(points[a].time)
}

export function sessionPoints(extra=0,afternoon=false) {
  if (!Number.isInteger(extra) || extra<0 || extra>3) throw RangeError('下午只有三笔记录')
  return [
    {time:'09:30',price:10},{time:'10:00',price:10.6},{time:'10:30',price:9.8},
    {time:'11:30',price:10.1},{time:'13:00',price:10.3},{time:'14:00',price:10.9},
    {time:'14:55',price:9.4}
  ].slice(afternoon?4:0,4+extra)
}

/** @param {Point[]} points */
export function priceBand(points) {
  const data=points.map(p=>p.price).filter(valid)
  if (!data.length) return null
  const low=Math.min(...data),high=Math.max(...data)
  return {low,high,width:(cents(high)-cents(low))/100}
}

/** 情景前两笔的均价需先由读者独立填出。比较均价时交叉相乘，避免舍入。
 * @param {number} group @param {number[]} choices */
export function noon(group,choices) {
  const previous=group?11:10
  const other=group?10:11
  const qty=choices[0]?300:100
  const tickets=[{time:'09:30',price:previous,qty:100}]
  if (choices.length) tickets.push({time:'10:00',price:other,qty})
  if (choices.length>1) tickets.push({time:'13:10',price:choices[1]?11:10,qty:100})
  const tally=runningMean(tickets)
  const relative=choices[2] ? cents(tally.latest)*tally.shares-tally.totalCents : cents(tally.latest)-cents(previous)
  return {...tally,tickets,previous,other,qty,reference:choices[2]?'到目前的成交均价':'昨收',sign:Math.sign(relative)}
}
