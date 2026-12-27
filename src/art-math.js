const cents = value => Math.round(value * 100)
const fromCents = value => value / 100

export function financing(soldShares, profit) {
  const shares = soldShares ? 60 : 100
  const cost = soldShares ? profit * 0.4 : 4000
  return {shares, cost, kept: profit - cost, outstanding: soldShares ? 0 : 40000}
}

// 茶铺只收到买一份的出价，不能把这个价当成其余四份都能卖出的价格。
export const shareCost = 1000
export const offers = [900, 1200, 1050]

export function ownedLots(lots) {
  return new Set(Array.isArray(lots) ? lots.filter(i => Number.isInteger(i) && i >= 0 && i < 100) : [])
}

export function shopLedger(state) {
  const paid = state.paid === true
  const sold = paid && Number.isInteger(state.sold) && offers[state.sold] != null ? state.sold : null
  const remaining = sold === null ? 5 : 4
  const proceeds = sold === null ? 0 : offers[sold]
  const dividend = paid ? 5 * 100 : 0
  return {paid,sold,remaining,proceeds,dividend,start:5*shareCost,
    now:remaining*shareCost + dividend + proceeds}
}

export const closingClaims = [8000, 2000, 40000]

/** 应付项目按演示顺序计算，债务清偿后才分给持股者。 */
export function closingPayout(proceeds, step) {
  let remaining = proceeds
  const paid = closingClaims.map((claim, index) => {
    if (index >= step) return null
    const payment = Math.min(remaining, claim)
    remaining -= payment
    return payment
  })
  return {paid, remaining, owners: step >= 4 ? remaining : null}
}

/** 这个例子的买卖都按分计价。 */
export function tradeDelta(buy, sell, shares = 1) {
  return fromCents((cents(sell) - cents(buy)) * shares)
}

export function returnPercent(gain, principal) {
  return 100 * gain / principal
}

export function recoveryPercent(from, to) {
  return returnPercent(fromCents(cents(to) - cents(from)), from)
}

/** 用整数分计算涨跌停价，半分向上取整。 */
export function priceBounds(previous, points) {
  const base = cents(previous)
  return {
    high: fromCents(Math.floor((base * (100 + points) + 50) / 100)),
    low: fromCents(Math.floor((base * (100 - points) + 50) / 100))
  }
}

export function queueFront(initial, matchedBefore, matchedNow) {
  return Math.max(0, initial - (matchedNow - matchedBefore))
}

export function luldBand(reference, points) {
  return priceBounds(reference, points)
}

/** A 7% or 13% market-wide threshold pauses trading before 3:25 p.m. Eastern. */
export function circuitEvent(drop, late) {
  if (drop >= 20) return 'close'
  if (drop === 7 || drop === 13) return late ? 'continue' : 'pause'
  return 'trade'
}

/** 一次模拟按 5 秒或 1 分钟推进。停止交易后，时间单位变为分钟。 */
export function quoteClock(seconds, returned, pausedMinutes, extended = false) {
  if (seconds < 15) return returned ? '接着交易' : (15 - seconds) + ' 秒'
  return pausedMinutes >= (extended ? 10 : 5) ? '重新开始' : '暂停'
}

/** 跌幅从昨收重算，增加一个百分点等于昨收的百分之一。 */
export function indexAt(drop) {
  return 5000 - drop * 50
}

// 课内图和左上角账户条共享同一段模拟报价。
export const dayPrices = [10, 12, 15, 13, 9, 11]
export const sessions = [
  {price: 9, backlog: [180, 426, 0, 610], completed: [0, 9, 16, 23, 31]},
  {price: 8.1, backlog: [240], completed: [0, 12, 20, 27, 38]},
  {price: 7.5, backlog: [0], completed: [0, 0, 0, 0, 0]}
]
export const intradayPrices = [[50, 49, 47.5, 45.8, 43.6, 42, 41], [50, 38, 27, 22, 20, 19.4, 19]]
export const overnightPrices = {bought:52,previous:50,open:41}

/** 只跟踪刚好排在下边线上的三张卖单。移走一部分不能重置时钟。 */
export function sellQueue(filled = 0, cancelled = 0, seconds = 0, minutes = 0, extended = false) {
  const waiting = 3 - filled - cancelled
  const cleared = waiting === 0 && seconds < 15
  const paused = seconds >= 15
  const clock = quoteClock(seconds,cleared,minutes,extended)
  return {waiting,cleared,paused,clock,reopened:paused && minutes >= (extended ? 10 : 5)}
}
