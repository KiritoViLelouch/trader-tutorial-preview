/** @typedef {{side: 'buy'|'sell', type: 'limit'|'market', price: number, qty: number}} Order */
/** @typedef {{price: number, size: number, amount: number}} Fill */

/** @param {number} months */
export function reserve(months) {
  if (!Number.isInteger(months) || months < 1 || months > 9) {
    throw new RangeError('预留月数须为 1 至 9 的整数')
  }
  const savings = 30000
  const tuition = 6000
  const target = 4000 * months
  const funded = Math.min(target, savings - tuition)
  return {
    savings, tuition, target, funded,
    gap: target - funded,
    available: savings - tuition - funded
  }
}

// 按委托方向索引对手方，报价从最优到次优排列。
export const levels = {
  buy: [{price: 10, size: 40}, {price: 11, size: 80}],
  sell: [{price: 9, size: 50}, {price: 8, size: 100}]
}

/** @param {Order} order */
export function match({side, type, price, qty}, depth = levels) {
  if (!['buy', 'sell'].includes(side) || !['market', 'limit'].includes(type)
    || !Number.isSafeInteger(qty) || qty < 1
    || (type === 'limit' && (!Number.isFinite(price) || price <= 0))) {
    throw new RangeError('检查方向、委托方式、价格和数量')
  }

  let left = qty
  let sum = 0
  /** @type {Fill[]} */
  const fills = []
  for (const level of depth[side]) {
    const tooFar = side === 'buy' ? level.price > price : level.price < price
    if (!left || (type === 'limit' && tooFar)) break

    const size = Math.min(left, level.size)
    const amount = level.price * size
    fills.push({price: level.price, size, amount})
    sum += amount
    left -= size
  }
  return {fills, left, sum}
}

/** Year-end deposits start earning in the following year. */
export function compound(principal, rate, years, deposit = 0) {
  let balance = principal
  for (let i = 0; i < years; i++) {
    balance = balance * (1 + rate / 100) + deposit
  }
  return balance
}

/**
 * 价格精确至分，比例以百分数输入、精确至 0.001%。每项单独四舍五入。
 * @typedef {{buy:number, sell:number, qty:number, rate:number,
 *   minimum:number, tax:number, other:number}} Trade
 * @param {Trade} input
 */
export function costs({buy, sell, qty, rate, minimum, tax, other}) {
  const cents = yuan => Math.round(yuan * 100)
  const fee = (value, percent) => {
    const units = BigInt(Math.round(percent * 1000))
    return Number((BigInt(value) * units + 50000n) / 100000n)
  }
  const spent = cents(buy) * qty
  const received = cents(sell) * qty
  const entry = Math.max(fee(spent, rate), cents(minimum))
  const exit = Math.max(fee(received, rate), cents(minimum))
  const duty = fee(received, tax)
  const total = entry + exit + duty + cents(other)
  return {
    entry: entry / 100, exit: exit / 100, duty: duty / 100,
    gross: (received - spent) / 100, total: total / 100,
    net: (received - spent - total) / 100
  }
}

export const limit = drop => Math.min(8000, Math.floor(100000 / drop))
export const nav = stocks => (stocks + 3000 - 1000) / 2000
export const loss = weight => 10000 * weight / 100 * 0.3
