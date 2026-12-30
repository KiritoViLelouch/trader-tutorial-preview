import {earlyDay,earlyClose,arcaEnd,beijing,newYork,localPage,possibleTimes,localSession} from './market-clock.js'

/** 按美东时刻判定题中场所接受撮合的时段。区间左闭右开，不给边界的成交归类。
 * 只处理题给的 2026 年 12 月样例。 */
export function phaseAt(date,minute,main=false) {
  if (!Number.isInteger(minute) || minute<0 || minute>=1440 || date<'2026-12-06' ||
      date>'2026-12-27' || !Number.isFinite(Date.parse(date))) return '信息不足'
  const weekday = new Date(date+'T12:00Z').getUTCDay()
  if (date==='2026-12-06' && minute<1260) return '信息不足'
  if (date==='2026-12-25' || (date===earlyDay && minute>=arcaEnd) ||
      (date==='2026-12-27' && minute<1260)) return '假日休市'
  if (weekday===6 || weekday===0 && minute<1260 || weekday===5 && minute>=1200) return '周末休市'
  const close = date===earlyDay ? earlyClose : 960
  if (minute>=570 && minute<close) return '常规'
  if (main) return '常规时段以外'
  if (date===earlyDay) return minute>=close ? '盘后' : '请查假日时刻表'
  if (minute<240 || minute>=1260) return '夜盘'
  if (minute<570) return '盘前'
  return minute<1200?'盘后':'空档'
}

export function orderAccess(phase,scope) {
  if (phase==='信息不足' || phase==='请查假日时刻表') return '信息不足'
  if (!['常规','盘前','盘后','夜盘'].includes(phase)) return '这里此刻不撮合'
  if (scope==='没写明') return '信息不足'
  return phase==='常规'||scope==='四段都接'?'允许参加':'不接此时段的单'
}

/** 按上限备款，再逐张与卖方配对。所有价格与金额用分，余单在试算结束即撤。
 * @param {number[]} asks @param {number} requested @param {number} limit
 * @param {number} cash @param {number} [bid] */
export function ticketOrder(asks,requested,limit,cash,bid=990) {
  if (!Number.isSafeInteger(requested) || requested<0 || !Number.isSafeInteger(cash) || cash<0 ||
      ![...asks,limit,bid].every(n=>Number.isSafeInteger(n)&&n>0)) throw RangeError('股数、金额或报价无效')
  const need = requested*limit
  const shortage = Math.max(0,need-cash)
  const sent = requested>0 && !shortage
  const sorted = [...asks].sort((a,b)=>a-b)
  const filled = sent ? sorted.filter(p=>p<=limit).slice(0,requested) : []
  const paid = filled.reduce((sum,p)=>sum+p,0)
  return {need,shortage,sent,prices:filled,quantity:filled.length,paid,cash:cash-paid,
    spread:sorted.length?sorted[0]-bid:null,unfilled:requested-filled.length}
}

/** 章末只比较当地 22:00 和当晚常规开盘。睡觉前没发的单去读样例，原账不动。 */
export function bedtimeOrder(index,path) {
  const date = index?'2026-12-16':'2026-07-15'
  const instant = possibleTimes(date,22*60,beijing)[0]
  const local = localPage(instant,newYork,date)
  const opening = localSession(date,beijing).open
  const regular = opening.minute<=22*60
  const waited = !regular && path[0]===1
  const can = !waited && (regular || path[1]===1)
  const asks = regular?[1000,1000]:[1000,1200]
  const limit = path[2]===1?1200:1000
  const order = ticketOrder(asks,path.length>=3 && can?2:0,limit,2400)
  const example = ticketOrder(asks,2,limit,2400)
  return {date,time:local.time,opening:opening.time,regular,waited,can,limit,order,example}
}
