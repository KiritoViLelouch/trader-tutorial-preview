import {match} from './math.js'

/** @typedef {'us' | 'cn' | 'base'} Market */
/** @typedef {{qty:number, price:number}} Purchase */

/** @param {Market} market */
export function config(market) {
  if (market === 'cn') {
    return {
      symbol:'¥', lot:100, price:13.05, shares:600, cash:6500,
      fee:5, tax:0.0005, scale:0.1
    }
  }
  return {
    symbol:market === 'base' ? '元' : '$', lot:1, price:130.5, shares:6, cash:650,
    fee:3, tax:0, scale:1
  }
}

const cents = value => Math.round(value * 100)

/** 模拟按分四舍五入。股票卖出额的万分之五等于两千分之一。 */
export function stamp(market, grossCents) {
  return market === 'cn' ? Math.floor((grossCents + 1000) / 2000) : 0
}

/**
 * 现金是初始建仓之后的可用余额。假设所有买入均已结算，未来一次卖完。
 * @param {Market} market
 * @param {number} price
 * @param {Purchase[]} buys
 */
export function position(market, price, buys = []) {
  const account = config(market)
  if (!Number.isFinite(price) || price <= 0) throw RangeError('请输入有效价格')
  const commission = cents(account.fee)
  let qty = account.shares
  let added = 0
  for (const order of buys) {
    if (!Number.isSafeInteger(order.qty) || order.qty < 0 || order.qty % account.lot) {
      throw RangeError('检查每笔买入股数')
    }
    if (!order.qty) continue
    if (!Number.isFinite(order.price) || order.price <= 0) throw RangeError('检查补仓价')
    qty += order.qty
    added += cents(order.price) * order.qty + commission
  }

  const invested = cents(account.price) * account.shares + commission + added
  const cash = cents(account.cash) - added
  const value = cents(price) * qty
  const tax = stamp(market, value)
  const net = value - tax - commission - invested
  return {
    qty, invested: invested / 100, cash: cash / 100,
    shortfall: Math.max(0, -cash) / 100,
    breakeven: (invested + commission) / (qty * (1 - account.tax) * 100),
    value: value / 100, net: net / 100, percent: 100 * net / invested,
    assets: (cash + value) / 100, tax: tax / 100
  }
}

/**
 * 每一时点只有一档可买，首次触价仅撮合一次。
 * @param {Market} market
 * @param {number} limit
 */
export function quote(market, limit) {
  const cn = market === 'cn'
  const prices = [125,128,126,124,125,120,117,119,115,121].map(p => cn ? p / 10 : p)
  const sizes = cn ? [300,200,200,100,300,100,200,300,100,200]
    : [120,50,60,70,80,40,120,50,90,100]
  const requested = cn ? 200 : 100
  const index = prices.findIndex(p => cents(p) <= cents(limit))
  const price = index < 0 ? null : prices[index]
  const qty = Math.min(requested, sizes[index] ?? 0)
  return {prices, sizes, index, qty, requested, price, amount: cents(price ?? 0) * qty / 100}
}

/** 先预留原持仓的情景损失，只有实际补仓才另付一笔费用。 */
export function riskBudget({held, current, stress, cash, budget, fee, lot}) {
  const drop = cents(current) - cents(stress)
  if (drop <= 0 || !Number.isInteger(lot) || lot < 1) throw RangeError('检查压力情景')
  const room = cents(budget) - held * drop - cents(fee)
  const byCash = (cents(cash) - cents(fee)) / cents(current)
  return Math.max(0, Math.floor(Math.min(room / drop, byCash) / lot) * lot)
}

/**
 * 同一时点展开第二档，沿用逐档撮合函数。盘口固定取第六个报价。
 * @param {Market} market
 * @param {number} limit
 */
export function replay(market, limit) {
  const cn = market === 'cn'
  const {prices, sizes, requested} = quote(market, limit)
  const buy = [
    {price:prices[5], size:sizes[5]},
    {price:prices[5] + (cn ? 0.1 : 1), size:cn ? 300 : 80}
  ]
  const sell = [
    {price:cn ? 11.9 : 119, size:cn ? 200 : 50},
    {price:cn ? 11.8 : 118, size:cn ? 400 : 100}
  ]
  const matched = match({side:'buy', type:'limit', price:limit, qty:requested}, {buy, sell})
  return {buy, sell, requested, ...matched}
}

/** 模拟卖出触发后只有一个可成交买价。不代表券商提供条件单。 */
export function stopSale(market, scenario) {
  const cn = market === 'cn'
  const fee = config(market).fee
  const price = cn ? 12 : 120
  const qty = cn ? 100 : 6
  const blocked = cn && scenario === 'today'
  const bid = scenario === 'empty' ? null : scenario === 'gap' ? (cn ? 11.4 : 114) : price
  const filled = !blocked && bid !== null ? qty : 0
  const gross = (bid ?? 0) * filled
  const tax = stamp(market, cents(gross)) / 100
  const received = filled ? (cents(gross) - cents(fee) - cents(tax)) / 100 : 0
  return {qty, blocked, price, bid, filled, gross, tax, received}
}

/** 对比页只在上节方案可成交时才沿用，账户与课内对照表共用同一选择。 */
export function averagingOrders(state) {
  const standard = [{price:120,qty:2},{price:110,qty:3}]
  const earlier = [
    {price:state.firstPrice ?? 120,qty:state.firstLots ?? 2},
    {price:state.secondPrice ?? 110,qty:state.secondLots ?? 3}
  ]
  const prior = position('base',100,earlier)
  const valid = prior.shortfall === 0 && prior.qty > config('base').shares
  const custom = valid && JSON.stringify(standard) !== JSON.stringify(earlier)
  return {valid, custom, earlier, buys:custom && !state.useExample ? earlier : standard}
}
