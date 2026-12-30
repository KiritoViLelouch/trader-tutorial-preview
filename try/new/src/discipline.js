/** @param {string} input @returns {number|null} */
export function parseTrigger(input) {
  const text = input.normalize('NFKC').trim()
  return /^[7-9][0-9]$/.test(text) ? Number(text) : null
}

/** 每股 100 元买 5 股，未计费用。触发后比较立即卖、等最后一笔再卖。
 * @param {number} trigger @param {number} route */
export function planOutcome(trigger, route) {
  if (!Number.isInteger(trigger) || trigger < 70 || trigger > 99) throw RangeError('认错价须为 70 至 99 的整数')
  if (!Number.isInteger(route) || route < 0 || route > 3) throw RangeError('请选择一种走势')
  const first = route === 2 ? trigger-8 : trigger
  const prices = [
    [100,first,first-5,first-15],
    [100,first,98,110],
    [100,first,first+2,first-10],
    [100,first,first-4,Math.floor((100+first)/2)]
  ][route]
  const last = prices.at(-1)
  return {trigger, first, last, follow:(first-100)*5, wait:(last-100)*5, prices}
}

/** 下跌时不评判反应。这里约定按 10 元买了 6 股，跌到 8 元时做决定。 */
export function reaction(index, endPrice) {
  const added = index === 0 ? 4 : 0
  const sold = index === 1 ? 6 : 0
  const held = 6 + added - sold
  const paid = 60 + added*8
  const received = sold*8
  return {held, paid, received, endPrice, net:received + held*endPrice - paid}
}
