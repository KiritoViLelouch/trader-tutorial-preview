// 全班共用第 0 天的 20 元。成交单位已从底稿的百股换成股。
const firstDay = [22,21.6,21,20.8,20.6,20.4,20,19.8,19,18]
const firstVolume = [4000,6000,2000,1500,1200,1100,1000,1800,2500,3000]
// 两组第一天的十只相同。原条只存了涨幅名次，量的名次按当天股数另算。
export const firstVolumeRank=volume=>1+firstVolume.filter(value=>value>volume).length
const later = [
  [21,20,19,20],[22,23,22,21],[22,23,24,26],[21,22,21,22],[21,21,21,21],
  [20,20,20,19],[19,20,21,20],[20,19,18,19],[18,19,19,20],[19,20,21,22]
]
const changed = {1:[23,24,25,27],3:[21,20,19,18]}
const cents=n=>Math.round(n*100)
const countable=n=>Number.isSafeInteger(n)&&n>=0

/** 先切到可见日期，图、坐标轴、读屏和排序再共用这份副本。
 * @param {number[]} closes @param {number} prior @param {number} first
 * @returns {import('./chart-data.js').Day[]} */
function visibleBars(closes,prior,first) {
  return closes.map((close,d)=>{
    const open=d?closes[d-1]:prior
    return {label:'第 '+d+' 天',open,close,previous:open,high:Math.max(open,close),low:Math.min(open,close),
      volume:d===1?first:1000}
  })
}

/** @param {number[]} prices @param {number} base */
export function places(prices,base) {
  return prices.map(close=>{
    const rank=1+prices.filter(p=>cents(p)>cents(close)).length
    return {rank,top:rank===1&&cents(close)>cents(base),rate:(cents(close)-cents(base))*100/cents(base)}
  })
}

/** @param {number} group @param {number} day */
export function standings(group,day) {
  if (![0,1].includes(group)||!Number.isInteger(day)||day<0||day>5) return []
  const partial=firstDay.map((p,i)=>{
    const tail=group&&changed[i+1]||later[i]
    return visibleBars([20,p,...tail].slice(0,day+1),19,firstVolume[i])
  })
  const ranked=places(partial.map(rows=>rows[day].close),20)
  return partial.map((bars,i)=>({id:i+1,close:bars[day].close,volume:bars[day].volume,...ranked[i],bars}))
}

/** 分子必须来自同一批，分母为零不能写成百分之零。 */
export function rateOf(count,total) {
  return countable(count)&&countable(total)&&total>0&&count<=total?count*100/total:null
}
export function orders(tried,signed,delivered) {
  return {contract:rateOf(signed,tried),delivery:rateOf(delivered,signed)}
}
export function floatOf(total,locked,price) {
  const shares=countable(total)&&countable(locked)&&locked<=total?total-locked:null
  const value=shares!=null&&Number.isFinite(price)&&price>0?shares*cents(price)/100:null
  return {shares,value}
}
/** bids 只数不低于限价的可接股数。 */
export function fillOrder(size,bids) {
  if (!countable(size)||!countable(bids)) return {filled:null,left:null}
  const filled=Math.min(size,bids)
  return {filled,left:size-filled}
}

/** 前一天的量只用于倍数。没有成交时，不虚构收盘。
 * @param {number[]} closes @param {number} volume @param {number} previousVolume */
export function fromRecord(closes,volume,previousVolume) {
  const [a,b,c]=closes.map(cents)
  const limit=Number.isFinite(b)?Math.floor((b*11+5)/10)/100:null
  const closed=limit!=null&&Number.isFinite(c)?c===cents(limit):null
  const distance=Math.abs(b-a)+Math.abs(c-b)
  const rsi=distance?(Math.max(b-a,0)+Math.max(c-b,0))*100/distance:null
  const multiple=countable(volume)&&previousVolume>0?volume/previousVolume:null
  return {limit,closed,rsi,multiple}
}
export function evidence(id,volume=firstVolume[id-1],hide='') {
  const prices=hide==='price'?[]:[19,20]
  if (prices.length&&volume>0) prices.push(firstDay[id-1])
  return fromRecord(prices,hide==='volume'?null:volume,1000)
}

// 情景另用三个编号，起价 10 元。前两天相同。记录里没有买卖，也没有假定能以收盘价买进。
const tails=[
  [[11,12,13],[11,11,11],[11,11.5,12]],
  [[10,10,10],[12,12,13],[11,11,12]]
]
export const positions=['左','中','右']
/** @param {string} name */
export const side=name=>name==='中'?'中间':name+'边'
export function threeCandidates(group,day) {
  const series=tails[group].map((tail,i)=>visibleBars([10,[11,10.8,10.5][i],[10.5,11.2,11][i],...tail].slice(0,day+1),10,1000))
  const ranks=places(series.map(rows=>rows[day].close),10)
  return series.map((bars,i)=>({name:positions[i],bars,...ranks[i],close:bars[day].close}))
}
export function firstFact(index) {
  const row=threeCandidates(0,1)[index]
  return side(row.name)+'第一天收盘 '+row.close.toFixed(2)+' 元。'
}
export function comparePick(group,original,revise) {
  const last=threeCandidates(group,5)
  const final=revise?threeCandidates(group,2).findIndex(row=>row.top):original
  const winner=last.findIndex(row=>row.top)
  return {winner,final,rate:last[final].rate,result:original===winner?0:final===winner?1:2}
}

/** 两组均须按原稿复核。至少一组先藏后还，空稿和只看第一名均无效。
 * @param {string[]} routes @param {Readonly<Record<string,string>>} originals */
export function candidatePending(routes,originals={}) {
  const groups=new Set()
  let restored=false
  for (const key of routes) {
    const match=/^([01])\/[012]\/0\/[01]\/(1|0\/0)$/.exec(key)
    if (!match) continue
    if (originals['day1-'+match[1]]!==firstFact(Number(key.split('/')[1]))) continue
    groups.add(match[1])
    restored||=match[2]==='0/0'
  }
  const pending=[]
  if (!groups.has('0')) pending.push('甲组原稿')
  if (!groups.has('1')) pending.push('乙组原稿')
  if (!restored) pending.push('先藏再还原')
  return pending
}
export const candidatePassed=(routes,originals={})=>candidatePending(routes,originals).length===0
