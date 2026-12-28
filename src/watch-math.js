// 课堂给出的回执、快照和提醒，不能拿公共行情推断个人成交。
/** @typedef {'9:18'|'9:23'|'9:25'} OpeningTime */
/** @typedef {'甲'|'乙'|'无开盘成交'|'缺回执'} OpeningCase */
/** @param {OpeningTime} time @param {OpeningCase} example */
export function openingSlip(time,example) {
  const rows={'9:18':{reference:1020,qty:500},'9:23':{reference:1030,qty:800}}
  const first=rows['9:18']
  const match=rows[time]
  const open=time!=='9:25' || example==='无开盘成交'?null:example==='乙'?10.4:10.1
  const bought=open==null || example==='缺回执'?null:example==='甲'?100:0
  const priceGap=match?(match.reference-first.reference)/100:null
  const quantityGap=match?match.qty-first.qty:null
  const amount=bought==null?null:Math.round(open*100)*bought/100
  return {time,reference:match?match.reference/100:null,qty:match?.qty??null,open,bought,amount,priceGap,quantityGap}
}

/** @typedef {{time:string,ref:string,filled:number,cancelled:number}} Ticket */
/** @typedef {'分次成交'|'开盘全成'|'数字有误'} OrderCase */
/** @param {OrderCase} sample @returns {Ticket[]} */
export function ticketStack(sample) {
  const full=sample==='开盘全成'
  const opening={time:'9:25',ref:'01',filled:full?300:100,cancelled:0}
  const other={time:'9:25',ref:'02',filled:100,cancelled:0}
  if (full) return [opening,other]
  return [opening,other,{time:'9:35',ref:'01',filled:sample==='数字有误'?400:200,cancelled:0},
    {time:'10:00',ref:'01',filled:200,cancelled:100}]
}

/** 不把累计数当增量，单号、累计或剩余有问题就不出结果。
 * @param {Ticket} current @param {Ticket|null} previous @param {number} [size] */
export function checkTicket(current,previous,size=300) {
  if (!current || current.ref!=='01' || (previous && current.ref!==previous.ref)) return null
  const {filled,cancelled}=current
  const added=filled-(previous?.filled??0)
  const waiting=size-filled-cancelled
  if (![filled,cancelled,added,size,waiting].every(n=>Number.isSafeInteger(n) && n>=0) ||
    cancelled<(previous?.cancelled??0)) return null
  return {filled,cancelled,added,waiting}
}

export const viewTimes=['9:18','9:31','10:00','10:30','11:30','13:30','14:50','14:59','15:01']
export const fiveViews=['9:18','9:31','10:00','10:30','13:30']
export const threeViews=['9:31','11:30','15:01']
const records={'9:31':'开盘记录','11:30':'上午末笔','15:01':'正式收盘'}
/** @typedef {'三件事'|'只问收盘'|'没任务'} Mission */
/** @param {Mission} mission @param {string[]} selection */
export function inspectViews(mission,selection) {
  const selected=[...new Set(selection)]
  if (selected.length>5 || selected.some(time=>!viewTimes.includes(time))) throw RangeError('只能在本题中选零至五眼')
  const tasks=mission==='三件事'?threeViews:mission==='只问收盘'?['15:01']:[]
  const missed=tasks.filter(time=>!selected.includes(time)).map(time=>records[time])
  return {looks:selected.length,missed,answered:tasks.length-missed.length}
}

/** @param {string[]} selected @param {string} time */
export function toggleView(selected,time) {
  if (!viewTimes.includes(time)) return null
  if (selected.includes(time)) return selected.filter(t=>t!==time)
  if (selected.length>=5) return null
  return viewTimes.filter(t=>selected.includes(t) || time===t)
}

export function viewNote(time) {
  return records[time]??(time==='9:18'||time==='14:59'?'还在试配':'只有当时的成交')
}

/** @typedef {'撤回确认'|'又成一笔'|'缺回执'|'没有余单'} ClosingCase */
/** @param {ClosingCase} sample @param {string|null} orderTime @param {string|null} closeTime */
export function closingSlip(sample,orderTime,closeTime) {
  const reference=990
  const official=closeTime==='15:01'?1010:null
  const skip=sample==='没有余单'
  const early=orderTime==='14:50'
  const missing=sample==='缺回执'
  const late=orderTime==='14:58'||orderTime==='15:01'
  const resolved=early || (late && (official!=null || orderTime==='15:01'))
  const filled=skip||missing||!resolved?null:early?(sample==='又成一笔'?200:100):300
  return {skip,early,late,missing,filled,cancelled:filled==null?null:300-filled,
    reference:reference/100,close:official==null?null:official/100,diff:official==null?null:(official-reference)/100}
}
