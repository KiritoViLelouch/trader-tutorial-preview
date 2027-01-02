const currency = new Intl.NumberFormat('zh-CN', {minimumFractionDigits:2, maximumFractionDigits:2})
export const format = value => currency.format(value)

// 课文里的整额用短读数。收据和对账仍用 format，按分列齐。
// 先按原值判断，不能把很小的正损失、超额和汇差读成零。
export function amountText(value,unit) {
  if (value > 0 && value < .005) return '不足 0.01 ' + unit
  return (Number.isInteger(value) ? value.toLocaleString('zh-CN') : format(value)) + ' ' + unit
}

export function movement(value,unit) {
  const size = Math.abs(value)
  if (size > 0 && size < .005) return (value < 0 ? '减少' : '增加') + amountText(size,unit)
  return (value < 0 ? '−' : value > 0 ? '+' : '') + format(size) + ' ' + unit
}

// 上限来自按分填写的金额。重放时保留小数，显示到分后相同也要解释超限。
export function overLimit(loss,limit) {
  return loss > limit + 1e-8
}

export function overMessage(loss,limit,unit) {
  if (!overLimit(loss,limit)) return ''
  if (format(loss) === format(limit)) {
    return '按未取整的损失算，超出不足 0.01 ' + unit + '。先回去改分法再试。'
  }
  return '有一则超出能接受的金额，先回去改分法再试。'
}

const cents = amount => Math.round(amount * 100)
const nonnegative = n => Number.isFinite(n) && n >= 0

// 信封金额精确到分。改动现金只改变基金，不动自选。
export const unallocated = (total,first,second) =>
  (cents(total) - cents(first) - cents(second)) / 100

// 40% 的行业跌幅只用于本次示范。向下取到分，不越过本人上限。
export function industryCapacity(limit,invested) {
  const cap = Math.floor(cents(limit) * 5 / 2)
  return {cap:cap / 100,extra:Math.max(0,cents(invested) - cap) / 100}
}

// 留款含有明确用途的钱和应急款。现金包含留款，不能把它再加一遍。
export function split(total, reserve, fund, stocks) {
  const [all, locked, pooled, direct] = [total, reserve, fund, stocks].map(cents)
  const balance = all - pooled - direct
  const long = Math.max(0, all - locked)
  return {
    cash: balance / 100, long: long / 100,
    free: Math.max(0, balance - locked) / 100,
    gap: Math.max(0, locked - balance) / 100,
    allPct: all > 0 ? direct * 100 / all : null,
    longPct: long > 0 ? direct * 100 / long : null,
    valid: [total,reserve,fund,stocks].every(nonnegative) && balance >= locked
  }
}

export function capacity(limit, used, companyLimit = Infinity) {
  return Math.max(0, Math.min(cents(companyLimit), cents(limit) - cents(used))) / 100
}

// 轮胎厂是行业的一部分。缺少基金清单时只返回能确认的下限。
export function exposure(fund, stocks, sector=false, known=true) {
  return {
    industry: stocks + (known ? fund * (sector ? 1 : .25) : 0),
    tyre: stocks / 5 + (known ? fund * (sector ? .2 : .05) : 0),
    foreign: known ? (sector ? 0 : fund / 4) : null
  }
}

// 以分为基数算损失，不在行业份额或各笔损失处取整。
export function shock(total, fund, stocks, sector, industryOnly, limit) {
  // 以千分之一个本币单位计算，一分宽基 × 25% × 40% 正好是一个单位。
  const rate = industryOnly ? 4 : 2
  const pooled = cents(fund) * (industryOnly && !sector ? 1 : rate)
  const direct = cents(stocks) * rate
  const loss = pooled + direct
  const delta = loss - cents(limit) * 10
  return {
    fundLoss:pooled/1000,stockLoss:direct/1000,loss:loss/1000,
    remaining:(cents(total)*10-loss)/1000,excess:Math.max(0,delta)/1000,atLimit:delta===0
  }
}

export function exchange(total,foreign,rate,old=2) {
  if (![total,foreign,rate,old].every(nonnegative) || !rate || !old || foreign>total) return null
  const units = foreign / old
  const value = units * rate
  const change = value - foreign
  return {units,value,change,total:total+change}
}

// 示范账固定 10,000，目标 20%。新增资金补到低的一边，原项目金额不变。
export const newCash = pct => Math.max(0, pct * 100 / .2 - 10000)

// 所有费用按项目取整到分，再计算能买的完整批数。美股的预留仍待核。
export function adjust(market,pct,pure,quarter,available=true,threshold=5,costLimit=Infinity) {
  const original = cents(100 * pct)
  const excess = Math.max(0,original - 200000)
  const trigger = quarter && excess > 0 && excess >= cents(threshold) * 100
  const lot = market==='A' ? 100 : 1
  const shares = trigger && !pure ? Math.floor(excess / (1000 * lot)) * lot : 0
  const gross = shares * 1000
  const commission = !shares ? 0 : market==='A' ? Math.max(500,Math.round(gross/4000)) : 100
  const transfer = market==='A' ? Math.round(gross/100000) : 0
  const tax = market==='A' ? Math.round(gross/2000) : shares * 10
  const saleCost = commission + transfer + tax
  const net = gross - saleCost
  const budget = pure ? excess : available ? net : 0
  const units = trigger ? Math.max(0, Math.floor((budget - 200) / 10000)) * 100 : 0
  const buyFee = units ? 200 : 0
  const cost = saleCost + buyFee
  const blocked = cost > cents(costLimit)
  const cash = (pure ? original : net) - units * 100 - buyFee
  const total = 1000000 - cost
  if (blocked) return {
    trigger,over:excess/100,shares:0,gross:0,commission:0,transfer:0,tax:0,net:0,
    units:0,buyFee:0,cash:pure ? original/100 : 0,cost:0,total:10000,pct,blocked,estimated:cost/100
  }
  return {
    trigger,over:excess/100,shares,gross:gross/100,commission:commission/100,transfer:transfer/100,
    tax:tax/100,net:net/100,units,buyFee:buyFee/100,cash:cash/100,cost:cost/100,total:total/100,
    pct:(pure ? cash : original-gross) * 100 / total,blocked,estimated:cost/100
  }
}

export function scenario(mixed,extraCash) {
  const cash = extraCash ? 6000 : 4000
  const stocks = mixed ? 2000 : 0
  const funds = 10000 - cash - stocks
  const industryLoss = shock(10000,funds,stocks,false,true,0).loss
  const fxLoss = -exchange(10000,funds/4,1.8).change
  return {cash,stocks,funds,gap:Math.max(0,5000-cash),
    industryLoss,industryTotal:10000-industryLoss,fxLoss,fxTotal:10000-fxLoss}
}

// 分配单的现金栏已含留款。自选余额只能动用余下的长期现金。
// 宽基的汽车资产占四分之一，海外资产仅从其余部分中取。
/** @param {{total:number,reserve:number,cash:number,funds:number,stocks:number,budget:number,
 * sector:boolean,share:number,earliest:string,horizon?:number}} values */
export function allocation(values) {
  const {total,reserve,cash,funds,stocks,budget,sector,earliest,horizon} = values
  const hasBroad = funds > 0 && !sector
  const share = hasBroad ? values.share : 0
  const foreignKnown = nonnegative(share) && share <= 75
  const result = split(total,reserve,funds,stocks)
  const cashMatches = nonnegative(cash) && cents(cash) === cents(result.cash)
  const budgetFits = nonnegative(budget) && budget >= stocks &&
    cents(budget) - cents(stocks) <= cents(cash) - cents(reserve)
  const horizonFits = horizon == null || horizon > 3 || (funds + stocks === 0 && budget === 0)
  const valid = result.valid && cashMatches && budgetFits && foreignKnown && Boolean(earliest) && horizonFits
  const held = exposure(funds,stocks,sector)
  const foreign = foreignKnown ? funds * share / 100 : NaN
  return {
    total,reserve,cash,funds,stocks,budget,sector,earliest,held,foreign,share,hasBroad,
    foreignKnown,result,cashMatches,budgetFits,horizonFits,valid
  }
}

// 每一行独立重放，保持现金不变。只持行业指数时，对照宽基恢复题设的 25% 海外资产。
/** @param {ReturnType<typeof allocation>} plan */
export function replay(plan) {
  if (!plan.valid) return []
  const pooled = (cents(plan.funds) + cents(plan.stocks)) / 100
  const peerForeign = pooled * (plan.hasBroad ? plan.share : 25) / 100
  const loss = industryOnly => [
    shock(plan.total,plan.funds,plan.stocks,plan.sector,industryOnly,0).loss,
    shock(plan.total,pooled,0,false,industryOnly,0).loss
  ]
  // 原汇率 2 变成 1.8，折回少十分之一。先算损失再按显示精度取整。
  return [loss(false),loss(true),[plan.foreign / 10,peerForeign / 10]]
}

/** @param {'A'|'U'} market
 * @param {{startingPct:number,pure:boolean,quarter:boolean,addOnly:boolean,available:boolean}} demo
 * @param {number} threshold @param {number} maxCost */
export function reviewReceipt(market,demo,threshold,maxCost) {
  const {startingPct,pure,quarter,available,addOnly} = demo
  const eligible = adjust(market,startingPct,pure,quarter,available,threshold).trigger
  const usingNew = eligible && addOnly
  const result = adjust(market,startingPct,pure,quarter && !usingNew,available,threshold,maxCost)
  return {
    demo,result,eligible,usingNew,added:usingNew ? newCash(startingPct) : 0,
    pending:eligible && !usingNew && !pure && !available && result.shares > 0
  }
}
