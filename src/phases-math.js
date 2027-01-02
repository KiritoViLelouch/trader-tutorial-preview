/** @typedef {import('./chart-data.js').Day} Day */
/** @typedef {'买'|'留'|'卖'} Action */
/** @typedef {{view:number,condition:number,action:Action}} Entry */
/** @typedef {{day:number,bar:Day,cash:number,shares:number,available:number,total:number,
 * fees:number,fee:number,order:Action,status:'等待'|'成交'|'不足'|'未成'|'无效',price:number|null,filled:number}} Daily */
/** @typedef {{day:number,action:'买'|'卖',filled:boolean}} Mark */

const cents=n=>Math.round(100*n)
const bar=(open,high,low,close,lots)=>({open,high,low,close,volume:lots*100})
const flat=(price,lots)=>bar(price,price,price,price,lots)
const calm=()=>flat(20,10)
const up=()=>bar(20,21,20,21,30)
const shared=[up(),flat(23.1,2),bar(23.1,25,23,24,18),bar(24,25,22,23,45),bar(23,24,22,23,12)]
const records=[
  [...shared,flat(20.7,2),bar(20,21,19,20,18),bar(20,20,18,19,10)],
  [up(),bar(21,21,19.5,20,12),bar(20,20,19,19,10),bar(19,20,19,19,8),
    bar(19,20,19,20,9),bar(20,20,19,19,10),bar(19,19,18,18,10),bar(18,19,18,19,8)],
  [...shared,bar(23,25,23,25,30),bar(25,27,24,26,15),bar(26,28,25,27,15)]
]

/** 给图的数组先在可见日截断，返回独立副本，不带后续极值和事后的阶段。
 * @param {ReturnType<typeof bar>[]} rows @returns {Day[]} */
function labelBars(rows,previous=20,warm=0) {
  return rows.map((r,i)=>({...r,previous:i?rows[i-1].close:previous,label:i<warm?'开始前':'第 '+(i+1-warm)+' 天'}))
}
export function phaseBars(group,day) {
  if (!records[group]||!Number.isInteger(day)||day<0||day>8) return []
  return labelBars([calm(),calm(),calm(),...records[group].slice(0,day)],20,3)
}

/** 前三天固定不动，后续有缺口时不擅自连成一阵。
 * @param {number[]} before @param {number[]} after */
export function countBursts(before,after,multiple=3) {
  const recorded=v=>Number.isFinite(v)&&v>=0
  const total=before.length===3&&before.every(recorded)?before.reduce((s,n)=>s+n,0):0
  if (!total||multiple<=0||!after.every(recorded)) return null
  const base=total/3
  const marked=after.map(v=>v*3>=total*multiple)
  return {base,threshold:base*multiple,marked,days:marked.filter(Boolean).length,
    runs:marked.filter((hit,i)=>hit&&!marked[i-1]).length}
}
export function bursts(index) {
  const start=index===4?[12,12,12]:[8,10,12]
  const tail=[[30,30,10],[30,10,30],[30,30,30],[30,29,30],[30,10,30]][index]
  const bars=labelBars([...start,...tail].map(n=>flat(20,n)))
  const volumes=bars.map(b=>b.volume)
  return {bars,...countBursts(volumes.slice(0,3),volumes.slice(3))}
}

export function reviewBars(index=-1) {
  const options=[bar(12,12,10.8,10.9,15),bar(12,13.2,12,13.1,15),bar(12,13.2,10.8,12,30),bar(12,12,11,11,10)]
  const today=bar(12,13,11,12,20)
  return labelBars(options[index]?[today,options[index]]:[today],12).map((b,i)=>({...b,label:i?'明天':'今天'}))
}

export function crossed(prior,close) {
  if (!Number.isFinite(close)) return null
  return cents(close)<cents(prior.low)?'下':cents(close)>cents(prior.high)?'上':'都没'
}
/** @param {Entry} entry @param {Day} bar */
export function statement(entry,bar) {
  const views=['刚动','还往上走','来回走','在走弱','说不清']
  const bottom='低于 '+bar.low.toFixed(2)+' 元'
  const top='高于 '+bar.high.toFixed(2)+' 元'
  const condition=[bottom,top,bottom+'或'+top][entry.condition]
  return '我现在觉得'+views[entry.view]+'，明天收盘'+condition+'我就重看。'
}
/** @param {Entry} entry @param {Day} bar */
export function reconsider(entry,bar,close) {
  const side=crossed(bar,close)
  return side!=null&&side!=='都没'&&(entry.condition===2||side===(entry.condition?'上':'下'))
}

/** 限价按分四舍五入。只有题设明确给了同价队列的交易日才判断排不到。
 * @param {{shares:number,cash:number,fees:number}} prev
 * @param {Day} bar @param {number} day @param {Action} order @param {number} cost
 * @param {number} ahead */
export function settleDay(prev,bar,day,order,cost=0,ahead=0) {
  const buy=order==='买'
  const side=buy?1:-1
  const limit=Math.floor((cents(bar.previous)*(10+side)+5)/10)
  const blocked=ahead>0&&cents(bar.open)===limit&&bar.high===bar.low&&bar.volume<=ahead
  const amount=cents(bar.open)*100
  const invalid=buy?prev.shares!==0:order==='卖'&&prev.shares===0
  /** @type {Daily['status']} */
  const status=order==='留'?'等待':invalid?'无效':buy&&cents(prev.cash)<amount+cents(cost)?'不足':blocked?'未成':'成交'
  const filled=status==='成交'?100:0
  const price=filled?bar.open:null
  const fee=filled?cost:0
  const cash=(cents(prev.cash)-side*filled*cents(bar.open)-cents(fee))/100
  const fees=(cents(prev.fees)+cents(fee))/100
  const shares=prev.shares+side*filled
  const available=buy&&filled?0:shares
  const total=(cents(cash)+shares*cents(bar.close))/100
  return {day,bar,cash,shares,available,total,fee,fees,order,status,price,filled}
}

const start={cash:3000,shares:0,fees:0}
/** actions[0] 是第 1 天收盘的决定。在更早的画面上，不计算尚未到来的回单。
 * @param {number} group @param {readonly Action[]} actions @returns {Daily[]} */
export function phaseRun(group,actions,fee=0) {
  const days=phaseBars(group,Math.min(8,actions.length+1)).slice(3)
  /** @type {Daily[]} */
  const receipts=[]
  for (const [i,b] of days.entries()) {
    const order=i?actions[i-1]:'留'
    const queued=(group!==1&&i===1&&order==='买')||(group===0&&i===5&&order==='卖')
    const row=settleDay(receipts.at(-1)??start,b,i+1,order,fee,queued?300:0)
    receipts.push(row)
    if (row.status==='不足'||row.status==='无效') break
  }
  return receipts
}

/** 0 第五天离场未成重报，1 第六天离场，2 买后不动，3 只留现金。 */
export function preset(group,plan,fee=0) {
  /** @type {Action[]} */
  const actions=[]
  for (let day=1;day<=7;day++) {
    const row=phaseRun(group,actions,fee).at(-1)
    if (row.status==='不足') break
    if (plan!==3 && (day===1 || (day===2 && row.status==='未成'))) actions.push('买')
    else if (row.shares&&((plan===0&&day===5)||(day===6&&(plan===1||plan===0&&row.status==='未成')))) actions.push('卖')
    else actions.push('留')
  }
  return phaseRun(group,actions,fee)
}

/** 从回单还原决定和成交。排不到只有前一天的空心点。
 * @param {Daily[]} rows @returns {Mark[]} */
export function tradeMarks(rows) {
  /** @type {Mark[]} */
  const marks=[]
  for(const {order,day,status} of rows) {
    if (order==='留'||status==='无效') continue
    if (day>1) marks.push({day:day-1,action:order,filled:false})
    if (status==='成交') marks.push({day,action:order,filled:true})
  }
  return marks
}

const range=(from,to,label)=>({from,to,label})
export function phaseRanges(group) {
  if (group===1) return [range(1,1,'尝试启动'),range(2,2,'回到起点'),range(3,8,'未接上')]
  return [range(1,1,'启动'),range(2,3,'拉升'),range(4,5,'分歧'),range(6,8,group===0?'退潮':'再拉升')]
}
export const phaseName=(group,day)=>phaseRanges(group).find(r=>r.from<=day&&day<=r.to)?.label??''
export const highDays=(group,day=8)=>phaseBars(group,day).slice(3).flatMap((b,i)=>b.volume>=3000?[i+1]:[])

/** @param {Record<number,Entry[]>} diaries */
export function diariesReady(diaries) {
  return [0,1,2].every(g=>{
    const log=diaries?.[g]
    if (!Array.isArray(log)||log.length!==8) return false
    if (!Array.from(log).every(e=>e&&Number.isInteger(e.view)&&e.view>=0&&e.view<=4&&
      [0,1,2].includes(e.condition)&&['买','留','卖'].includes(e.action))) return false
    const rows=phaseRun(g,log.slice(0,7).map(e=>e.action))
    return rows.length===8&&rows.every(r=>r.status!=='无效'&&r.status!=='不足')
  })
}

const startStory=[bar(20,22,20,22,20),bar(22,22,20,20,30)]
const endings=[
  [flat(18,2),bar(17,18,17,18,10)],
  [bar(21,22,20,22,12),bar(23,24,23,24,10)]
]
/** 两笔决定分别发生在开局和第二天收盘。条件满足只提醒，不生成下一单。
 * @param {number} group @param {number[]} path @returns {Daily[]} */
export function phaseStoryRows(group,path) {
  const [wait,stay,keep]=path
  const bars=labelBars([...startStory,...endings[group]].slice(0,path.length?Math.min(4,path.length+1):0))
  /** @type {Action[]} */
  const orders=[wait?'留':'买',wait?'买':'留',stay?'留':'卖',keep?'留':'卖']
  /** @type {Daily[]} */
  const rows=[]
  for (const [i,b] of bars.entries()) {
    const queue=group===0&&i===2?300:0
    rows.push(settleDay(rows.at(-1)??start,b,i+1,orders[i],5,queue))
  }
  return rows
}
/** 两组都核过。甲要遇到一次排不到的回单，乙任选一条走法。
 * @param {string[]} routes */
export function phasesPending(routes) {
  const pending=[]
  if (!routes.some(s=>/^0\/[01]\/0\/[01]$/.test(s))) pending.push('甲组第 3 天没排到')
  if (!routes.some(s=>/^1\/[01]\/[01]\/[01]$/.test(s))) pending.push('乙组任一路的回单')
  return pending
}
export const phasesPassed=(routes,diaries)=>diariesReady(diaries)&&phasesPending(routes).length===0
