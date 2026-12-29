import {withPrevious,oneLater} from './chart-data.js'
import {closeBars} from './averages-math.js'

/** @typedef {import('./chart-data.js').Day} Day */
export const prices=withPrevious([
  {label:'第1天',open:50,high:50,low:48,close:50,volume:400},
  {label:'第2天',open:50,high:50,low:47,close:48,volume:400},
  {label:'第3天',open:48,high:52,low:48,close:52,volume:400},
  {label:'第4天',open:52,high:57,low:51,close:53,volume:400},
  {label:'第5天',open:53,high:53,low:50,close:50,volume:400},
  {label:'第6天',open:50,high:54,low:50,close:54,volume:400}
])
const other=withPrevious([
  {label:'第1天',open:52,high:54,low:52,close:52,volume:400},
  {label:'第2天',open:52,high:55,low:52,close:54,volume:400},
  {label:'第3天',open:54,high:54,low:50,close:50,volume:400},
  {label:'第4天',open:50,high:51,low:45,close:49,volume:400}
])

/** 两种试算总从原图分开。不能把原图第五天接在改价之后。 */
export function editFourth(high=57,close=53) {
  if (!Number.isInteger(high)||high<53||high>57||!Number.isInteger(close)||close<51||close>57||
      (close!==53 && high!==57)) throw RangeError('一次只改最高或收盘')
  return [...prices.slice(0,3),{...prices[3],high,close}]
}

/** 缺日重新收集。若只有位置的分母为零，保留上次的 K、D，今天两格留空。
 * @param {readonly (Day|null)[]} days */
export function indicators(days,period=2,startAtFirst=false) {
  let previous=null
  let up=0,down=0,changes=0
  let oldK=50,oldD=50
  /** @type {Day[]} */
  const recent=[]
  return days.map(day=>{
    if (!day) {
      previous=null
      changes=up=down=recent.length=0
      oldK=oldD=50
      return null
    }
    const delta=previous==null?null:day.close-previous
    previous=day.close
    if (delta!=null) {
      const gain=Math.max(delta,0)
      const loss=Math.max(-delta,0)
      changes++
      if (startAtFirst && changes===1) {
        up=gain
        down=loss
      } else if (!startAtFirst && changes<=period) {
        up+=gain/period
        down+=loss/period
      } else {
        up=((period-1)*up+gain)/period
        down=((period-1)*down+loss)/period
      }
    }
    const full=changes>=period
    const rsi=full&&up+down>0?100*up/(up+down):null
    recent.push(day)
    if (recent.length>3) recent.shift()
    const high=recent.length===3?Math.max(...recent.map(d=>d.high)):null
    const low=recent.length===3?Math.min(...recent.map(d=>d.low)):null
    const rsv=high>low?100*(day.close-low)/(high-low):null
    const k=rsv==null?null:(2*oldK+rsv)/3
    const d=k==null?null:(2*oldD+k)/3
    const j=k==null?null:3*k-2*d
    const result={delta,up:full?up:null,down:full?down:null,rsi,high,low,rsv,oldK,oldD,k,d,j}
    if (k!=null) { oldK=k; oldD=d }
    return result
  })
}

/** 不把等于、缺记录或“没有上一次”混成同一种结果。 */
export function screen(k,d) {
  return k==null||d==null?null:k>d
}
export function diverges(before,now,oldRsi,rsi) {
  if ([before,now,oldRsi,rsi].some(n=>n==null)) return null
  return now>before && rsi<oldRsi
}

const mean=values=>values.reduce((sum,value)=>sum+value,0)/values.length
const ema=(old,value,n)=>old==null?value:old+2/(n+1)*(value-old)

/** @param {readonly (number|null)[]} closes */
export function weighted(closes) {
  let old=null
  const window=[]
  return closes.map(value=>{
    if (value==null) {
      old=null
      window.length=0
      return null
    }
    window.push(value)
    if (window.length>4) window.shift()
    const averages=[1,2,3,4].map(n=>window.length>=n?mean(window.slice(-n)):null)
    const expma=ema(old,value,3)
    const bbi=window.length<4?null:mean(averages)
    const result={old,expma,bbi,averages}
    old=expma
    return result
  })
}

export const spreads=[[48,50,52],[47,51,52],[50,50,50],[52,50,48]]
/** 代表价用实际的高低收。只有这几张对称影线样本恰好等于收盘。
 * @param {readonly (Day|null)[]} days */
export function dispersion(days) {
  const window=days.slice(-3)
  if (window.length<3||window.some(d=>!d)) return null
  const closes=window.map(d=>d.close)
  const middle=mean(closes)
  const squared=closes.map(value=>(value-middle)**2)
  const variance=mean(squared)
  const width=Math.sqrt(variance)
  const offset=closes.at(-1)-middle
  const typical=window.map(d=>(d.high+d.low+d.close)/3)
  const average=mean(typical)
  const deviation=mean(typical.map(value=>Math.abs(value-average)))
  const cci=deviation?(typical.at(-1)-average)/(.015*deviation):null
  const location=offset**2===variance?'碰到':offset**2>variance?'外面':'里面'
  return {closes,middle,offset,width,lower:middle-width,upper:middle+width,squared,typical,average,deviation,cci,location}
}

export function bandFor(closes) {
  return dispersion(closeBars(closes).map(bar=>({...bar,open:bar.close,high:bar.close+.5,low:bar.close-.5})))
}

export const twoSpeeds=[50,46,46,48,50,52]
/** @param {readonly (number|null)[]} closes */
export function differences(closes) {
  let fast=null,slow=null,dea=null,previous=null
  return closes.map(close=>{
    if (close==null) {
      fast=slow=dea=previous=null
      return null
    }
    fast=ema(fast,close,3)
    slow=ema(slow,close,5)
    const dif=fast-slow
    const old=dea
    dea=ema(dea,dif,3)
    const gap=dif-dea
    const crosses=previous!=null && previous<=old && gap>0
    previous=dif
    return {fast,slow,dif,old,dea,gap,histogram:2*gap,crosses,above:dif>0}
  })
}

/** @param {number} group @param {number} rule @param {boolean} shorten @param {number} [sign] */
export function ticket(group,rule,shorten,sign=0) {
  const bars=(group?other:prices).slice(0,4)
  const today=bars[3]
  if (shorten) bars[3]=group?{...today,low:today.close}:{...today,high:today.close}
  const rows=indicators(bars)
  const key=rule?'k':'rsi'
  const yesterday=rows[2][key],current=rows[3][key]
  if (sign) bars.push(oneLater(today.close,sign,300,'第5天'))
  return {bars,rows,key,yesterday,current,kept:current>yesterday}
}

/** 只采用原图分对的路线。改影线后的归处由原条件自动重算。 */
export function screeningPassed(routes) {
  const groups=new Set()
  let keptDown=false,missedUp=false
  for (const route of routes) {
    if (!/^[01]\/[01]\/0\/[01]\/[01]\/[01]$/.test(route)) continue
    const [group,rule,,pile,shorten,down]=route.split('/').map(Number)
    if (pile!==Number(!ticket(group,rule,false).kept)) continue
    groups.add(group)
    const {kept}=ticket(group,rule,!!shorten)
    if (kept && down) keptDown=true
    if (!kept && !down) missedUp=true
  }
  return groups.size===2 && keptDown && missedUp
}
