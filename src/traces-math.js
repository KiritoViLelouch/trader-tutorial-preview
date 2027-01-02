// 同一份行情只受后来两天影响，不读“谁做的”这项猜测。
const bar=(open,high,low,close,lots)=>({open,high,low,close,volume:lots*100})
const seen=[bar(20,21,20,21,8),bar(21,22,21,22,10),bar(22,22,20,21,24)]
const later=[[bar(21,23,21,23,16),bar(23,25,23,25,18)],[bar(21,21,19,19,16),bar(19,19,18,18,18)]]
/** @returns {import('./chart-data.js').Day[]} */
export function traceBars(tail=-1,day=5) {
  const records=[...seen,...(later[tail]??[])].slice(0,day)
  return records.map((row,index)=>({...row,previous:index?records[index-1].close:20,label:'第 '+(index+1)+' 天'}))
}

export const traceClaims=[
  '上个月底的股东比上上个月底少了 200 户','今天的收盘价比昨天低了 1 元','今天成交了 600 股','公告说这笔订单已经取消了','所以有人故意把股价压低了','有人要把股票全收走'
]
export function traceBucket(index,withNotice=true) {
  if(index===3&&!withNotice) return '缺原件'
  return index>=4?'猜出来的':'看得见的'
}
export function holders(start,end,added=0) {
  const difference=end-start
  return {difference,percent:start?difference*100/start:null,left:start+added-end}
}

/** 一张报卖超出已有股数时，整张都需重核，保留原始数字。 */
export function accountDay(start,buy,sell) {
  const known=[start,buy,sell].every(n=>Number.isSafeInteger(n)&&n>=0)
  const valid=known&&sell<=start
  // 本题买单已经成交。超量的卖单整笔不成，不影响已买的股数。
  const filled=valid?sell:0
  return {start,buy,sell,filled,end:known?start+buy-filled:null,valid}
}
export function accountDays(plan) {
  let start=0
  return [1,2,3].map(day=>{
    const buy=plan===0?(day===1?600:0):200
    const sell=day===3?[0,0,300,500][plan]:0
    const receipt=accountDay(start,buy,sell)
    if (receipt.end!=null) start=receipt.end
    return {day,...receipt}
  })
}

/** 旧格每次从原始股数开始，不累加前一次的扣减。不在模型内舍入。
 * @param {number} old @param {number} volume @param {number} total */
export function estimate(old,volume,total) {
  if (![old,volume,total].every(n=>Number.isFinite(n)&&n>=0)||!total||volume>total||old>total) return null
  return old*(total-volume)/total
}
/** @param {number} method @param {number} volume @param {number[] | null} original */
export function chipModel(method,volume=200,original=[600,400]) {
  if (!Array.isArray(original)||original.length!==2||![0,1,2].includes(method)) return null
  const [low,high]=original
  const total=low+high
  const remaining=estimate(low,volume,total)
  if (remaining==null||estimate(high,volume,total)==null) return null
  const first=method===0?remaining:low-(method===1?volume:0)
  const last=method===0?estimate(high,volume,total):high-(method===2?volume:0)
  if (first<0||last<0) return null
  return {counts:[first,volume,last],turnover:volume*100/total}
}

/** 字段依次是有落款的当事人、时间和股票。缺件也不能算匹配。 */
export function checkDocument(index) {
  const fields=[index!==3&&index!==4,index!==1,index!==2]
  return {fields,count:fields.filter(Boolean).length}
}

/** 只返回读者选定的原件。价格条件另行核对。 */
export function traceDocument(group,receipt) {
  if (!receipt) {
    const end=group?800:900
    return {line:'两个月末分别登记 1,000 户、'+end+' 户。',change:end-1000,unit:'户',claim:1,
      fact:'户数少了 '+(1000-end)+' 户。这张表没有单个持有人的买卖。'}
  }
  const sold=group?300:100
  const balance=accountDay(500,200,sold)
  const change=balance.end-500
  return {line:'这方起初 500 股，第一天买 200 股，第二天没交易，第三天卖 '+sold+' 股。',
    change,unit:'股',claim:change>0?0:2,
    fact:'最后 '+balance.end+' 股，比原来'+(change>0?'多':'少')+' '+Math.abs(change)+' 股。'}
}
export function traceCondition(group,rule) {
  const close=traceBars(group,4)[3].close
  return {close,met:rule===0?close>22:close<20}
}

/** 两组各核完一遍，至少换过一次原件。结尾复核保留原件的结论，早先猜错不妨碍改正。
 * @param {string[]} routes */
export function tracesPending(routes) {
  const groups=new Set(),files=new Set()
  for (const key of routes) {
    if (!/^[01]\/[01]\/[012]\/[01]\/[01]\/0$/.test(key)) continue
    const [g,file,,rule,met]=key.split('/').map(Number)
    if (Number(!traceCondition(g,rule).met)!==met) continue
    groups.add(g)
    files.add(file)
  }
  const pending=[]
  if (!groups.has(0)) pending.push('甲组')
  if (!groups.has(1)) pending.push('乙组')
  if (!files.has(0)) pending.push('月末户数表')
  if (!files.has(1)) pending.push('三天的回单')
  return pending
}
export const tracesPassed=routes=>tracesPending(routes).length===0
