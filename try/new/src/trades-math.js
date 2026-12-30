import {compareVolume,averageVolume} from './volume-math.js'
import {runningMean} from './intraday-math.js'
import {fromTrades} from './candle-math.js'
import {withPrevious,difference} from './chart-data.js'

/** @typedef {import('./chart-data.js').Day} Day */
/** @typedef {{time:string,price:number|null,volume:number|null}} Tick */
export const yesterday={label:'昨天',open:49,high:51,low:48,close:50,volume:400}

/** @param {number} volume @param {number} close
 * @param {{close:number,volume:number}|null} [before] */
export function describe(volume,close,before=yesterday) {
  const volumeDiff=compareVolume(volume,before?.volume).difference
  const change=before?difference(close,before.close):null
  const name=change==null || volumeDiff==null?'':(volumeDiff>0?'量增':volumeDiff<0?'量缩':'量平')+
    (change>0?'价涨':change<0?'价跌':'价平')
  return {volumeDiff,change,name}
}
export function twoDays(volume,close) {
  return withPrevious([yesterday,{label:'今天',open:50,high:53,low:47,close,volume}])
}

/** 两份独立记录，分时课收在 50。情景课只替换最后一笔。
 * @returns {Tick[]} */
export function tickets(group,finalPrice=50,finalVolume=200) {
  return [
    {time:'10:00',price:50,volume:100},
    {time:'10:01',price:52,volume:group?100:400},
    {time:'10:02',price:50,volume:group?400:100},
    {time:'10:03',price:null,volume:0},
    {time:'15:00',price:finalPrice,volume:finalVolume}
  ]
}

/** 只喂给图已经走完的分钟。记录缺失后，新的成交可以恢复最近价，不能补齐累计数。
 * @param {readonly Tick[]} tape */
export function minutes(tape) {
  const trades=[]
  let known=true
  let last=null
  const rows=tape.map(({time,price,volume})=>{
    if (volume==null || (volume>0 && price==null)) {
      known=false
      last=null
      return {time,last,volume:null,total:null,average:null}
    }
    if (!Number.isSafeInteger(volume)||volume<0) throw RangeError('成交股数须为非负整数')
    if (volume) {
      trades.push({time,price,qty:volume})
      last=price
    }
    const mean=known?runningMean(trades):null
    return {time,last,volume,total:mean?.shares??null,average:mean?.average??null}
  })
  const totals=known?runningMean(trades):null
  const price=known?fromTrades(trades.map(t=>t.price)):null
  /** @type {Day|null} */
  const bar=price?{...price,volume:totals.shares,label:'当天',previous:50}:null
  const max=known?Math.max(0,...trades.map(t=>t.qty)):0
  const peaks=max?rows.filter(r=>r.volume===max):[]
  return {rows,bar,peaks,known,amount:totals?.total??null,average:totals?.average??null}
}

export const initialQueue={original:900,done:0,waiting:900,cancelled:0,unsold:0,refused:false}
/** @param {typeof initialQueue} before
 * @param {{sell?:number,cancel?:number}} event */
export function queueStep(before,{sell=0,cancel=0}) {
  if (![sell,cancel].every(n=>Number.isSafeInteger(n)&&n>=0) || sell && cancel) throw RangeError('一次只改一个数量')
  if (cancel>before.waiting) return {...before,refused:true}
  const fill=Math.min(before.waiting,sell)
  return {...before,done:before.done+fill,waiting:before.waiting-fill-cancel,
    cancelled:before.cancelled+cancel,unsold:before.unsold+sell-fill,refused:false}
}

/** @param {typeof initialQueue} queue @returns {Day|null} */
export function queueDay(queue) {
  return queue.done?{label:'今天',open:55,high:55,low:55,close:55,volume:queue.done,previous:50}:null
}

export const recent=[
  {label:'周一',open:50,high:52,low:49,close:51,volume:400},
  {label:'周二',open:51,high:52,low:49,close:50,volume:400},
  {label:'周三',open:50,high:51,low:48,close:49,volume:100}
]
export const amounts=[300,800,900,1200]
export const current=volume=>({label:'今天',open:49,high:51,low:48,close:50,volume})

/** 不拿显示出来的均量去乘倍数。交叉相乘，等号在圈内。
 * @param {readonly (number|null)[]} past @param {number} shares @param {number} factor */
export function cutoff(past,shares,factor) {
  const average=averageVolume(past)
  if (past.length!==3 || !(average>0) || !Number.isSafeInteger(shares) || shares<0) return null
  const sum=past.reduce((a,b)=>a+b,0)
  return {average,threshold:sum*factor/3,times:shares*3/sum,hit:shares*3>=factor*sum}
}

export const lowSet=withPrevious([
  {label:'1',open:52,high:53,low:50,close:51,volume:700},
  {label:'2',open:51,high:52,low:49,close:50,volume:600},
  {label:'3',open:50,high:51,low:47,close:48,volume:200},
  {label:'4',open:48,high:50,low:47,close:49,volume:300},
  {label:'5',open:49,high:53,low:48,close:52,volume:500}
])
/** 取第二小，并列全部保留。
 * @param {readonly Day[]} rows */
export function lowDays(rows) {
  const prices=rows.map(d=>d.close).sort((a,b)=>a-b)
  const volumes=rows.map(d=>d.volume).sort((a,b)=>a-b)
  const days=rows.flatMap((d,i)=>d.close<=prices[1] && d.volume<=volumes[1]?[i+1]:[])
  return {prices,volumes,days}
}

export const startDays=[
  {label:'1',open:50,high:51,low:49,close:50,volume:600},
  {label:'2',open:50,high:51,low:48,close:49,volume:400},
  {label:'3',open:49,high:52,low:49,close:51,volume:200},
  {label:'4',open:51,high:52,low:49,close:50,volume:900}
]
const finishes=[
  [{label:'5',open:50,high:54,low:49,close:53,volume:700},
    {label:'6',open:53,high:56,low:52,close:55,volume:600}],
  [{label:'5',open:50,high:51,low:47,close:48,volume:700},
    {label:'6',open:48,high:49,low:45,close:46,volume:600}],
  [{label:'5',open:50,high:52,low:49,close:51,volume:700},
    {label:'6',open:51,high:52,low:49,close:50,volume:600}]
]

// 本题门槛在第一条数据出现之前就固定，后面的筛选只改变看得见的份数。
export const rule=Object.freeze({low:49,high:51,factor:2})
/** @param {readonly Day[]} rows */
export function markOnFourth(rows) {
  const before=rows.slice(0,4)
  if (before.length<4) return null
  const test=cutoff(before.slice(0,3).map(d=>d.volume),before[3].volume,rule.factor)
  if (!test) return null
  const inside=before.every(d=>d.close>=rule.low && d.close<=rule.high)
  const shrinking=before[0].volume>before[1].volume && before[1].volume>before[2].volume
  return {...test,shrinking,mark:inside&&test.hit}
}

export function followMark(index,count,reverse=false) {
  const begin=startDays.map((d,i)=>reverse&&i<3?{...d,volume:startDays[2-i].volume}:d)
  const rows=withPrevious([...begin,...finishes[index].slice(0,count)])
  const finished=rows.length===6
  const close=finished?rows[5].close:null
  return {rows,close,diff:finished?difference(close,rows[3].close):null,above:finished?close>rule.high:null,
    test:markOnFourth(begin)}
}

/** @param {number[]} counts */
export function samples(counts,hide) {
  const results=counts.map((n,i)=>followMark(i,n).above)
  const complete=results.filter(v=>v!==null)
  const visible=complete.filter(hit=>!hide||hit)
  return {all:complete.length,visible:visible.length,hits:visible.filter(Boolean).length,hidden:complete.length-visible.length}
}

/** 早上那条只用前两笔，下午改末笔也不能回填上午。 */
export function timeNote(group,extra) {
  const tape=tickets(group,group?48:52,(group?100:200)+(extra?300:0))
  const morning=minutes(tape.slice(0,2))
  const full=minutes(tape)
  const early=describe(morning.bar.volume,morning.bar.close,{close:50,volume:300})
  const close=describe(full.bar.volume,full.bar.close,{close:50,volume:600})
  return {morning,full,early,close,wrong:morning.bar.volume-600}
}
