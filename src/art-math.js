const cents = value => Math.round(value * 100)
const fromCents = value => value / 100

export function financing(soldShares, profit) {
  const shares = soldShares ? 60 : 100
  const cost = soldShares ? profit * 0.4 : 4000
  return {shares, cost, kept: profit - cost, outstanding: soldShares ? 0 : 40000}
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
export function quoteClock(seconds, returned, pausedMinutes) {
  if (seconds < 15) return returned ? '接着交易' : (15 - seconds) + ' 秒'
  return pausedMinutes >= 5 ? '重新开始' : '暂停'
}

/** 跌幅从昨收重算，增加一个百分点等于昨收的百分之一。 */
export function indexAt(drop) {
  return 5000 - drop * 50
}
