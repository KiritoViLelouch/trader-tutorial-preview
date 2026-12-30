/** 一次买入和一次卖出各收 3 元，忽略其他收支。 */
export function sharedFee(quantity) {
  if (!Number.isSafeInteger(quantity) || quantity < 1) throw RangeError('买入股数要大于零')
  const expense = 6
  return {expense, each:expense/quantity, breakEven:10 + expense/quantity}
}

/** 每轮按原价卖完，现金只受买卖次数影响。 */
export function roundTrips(rounds) {
  if (!Number.isInteger(rounds) || rounds < 0 || rounds > 10) throw RangeError('模拟 0 到 10 轮')
  const trades = rounds * 2
  const cost = trades * 3
  return {trades, cost, balance:1000-cost}
}

export function exposure(price) {
  const all = 10 * price
  const part = 600 + 4 * price
  return {all, part, changeAll:all-1000, changePart:part-1000}
}
