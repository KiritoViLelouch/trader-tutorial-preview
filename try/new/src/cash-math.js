/** 用户金额以整元计，空白不当成零。 */
export function wholeAmount(text, allowZero = true) {
  const value = String(text).normalize('NFKC').trim()
  if (!/^(?:\d{1,8}|\d{1,3}(?:,\d{3}){1,2})$/.test(value)) return null
  const amount = Number(value.replaceAll(',',''))
  return amount < 100000000 && amount >= (allowZero ? 0 : 1) ? amount : null
}

const medicalReserve = 6000

export const envelopes = [
  {label:'下月房租',value:3000},
  {label:'下周学费',value:1000},
  {label:'看病备用',value:medicalReserve}
]

/** 将有用途的款项各扣除一次。 */
export function reserveBills(selected) {
  const kept = envelopes.reduce((sum, bill, i) => selected.includes(i) ? sum + bill.value : sum,0)
  const due = envelopes.reduce((sum,bill)=>sum+bill.value,0)
  return {kept, remaining:12000-kept, unreserved:due-kept, free:12000-due}
}

/** 模拟两个月内不可提前取款，只比较看病备用的这笔钱。 */
export function emergencyAccess(locked) {
  return {today: locked ? 0 : medicalReserve, extraAtMaturity: locked ? 60 : 0}
}

export function runway(cash, monthly, months) {
  if (!Number.isSafeInteger(cash) || cash < 0 || !Number.isSafeInteger(monthly) || monthly <= 0 ||
    !Number.isSafeInteger(months) || months < 0) throw RangeError('请检查开销、可用存款和月份')
  const need = monthly*months
  const fullMonths = Math.floor(cash/monthly)
  return {need,fullMonths,left:Math.max(cash-need,0),missing:Math.max(need-cash,0),remainder:cash%monthly}
}

export const emergencyHolding = {shares:600, buyPrice:10, lowerPrice:7}

/** 用另外持有的股票填缺口，只卖整股，假设当时能成交且无费用。 */
export function sellForEmergency(missing, priceFalls) {
  const {shares:held, buyPrice, lowerPrice} = emergencyHolding
  const price = priceFalls ? lowerPrice : buyPrice
  const shares = Math.min(held, Math.ceil(missing / price))
  const proceeds = shares * price
  return {price, shares, proceeds, loss:shares * (buyPrice - price), uncovered:Math.max(missing - proceeds, 0)}
}

/** 两个选项在同一时刻结清债务，再比较余款。负值表示还缺多少钱。 */
export function repayOrInvest(change) {
  const principal = 1000
  const interest = 100
  const proceeds = principal + change
  const due = principal + interest
  return {paidNow:0, proceeds, due, after:proceeds-due}
}

/** 同一辆车每月固定开销 500 元。每接一趟活多收 300，多花 50。 */
export function carMonth(jobs) {
  const received = jobs*300
  const spent = 500 + jobs*50
  return {received,spent,net:received-spent}
}

/** 两种收款时间下，本月付出的车费与已完成的趟数相同。 */
export function carCashMonth(jobs, paidNextMonth) {
  const {received, spent, net} = carMonth(jobs)
  const pending = paidNextMonth ? received : 0
  const cashReceived = received - pending
  return {earned:received, spent, workNet:net, cashReceived, pending, cashNet:cashReceived - spent}
}

/** 第七章用第一章愿意承担的钱做假设。假定现金足够，只买整股。 */
export function lossRoom(budget, drop) {
  if (!Number.isSafeInteger(budget) || budget < 0 || !Number.isSafeInteger(drop) || drop < 1) {
    throw RangeError('请核对损失金额和每股跌价')
  }
  const shares = Math.floor(budget/drop)
  return {shares,loss:shares*drop,oneMore:(shares+1)*drop}
}

/** 第四步和结局共用前三步的余额，试转和返款不入账。
 * @param {number[]} choices */
export function stockBudget([months,debt,channel]) {
  const reserve = (months ? 6 : 3)*6000
  const repayment = debt ? 0 : 8000
  const interest = debt ? 8000*0.15*5/12 : 0
  const frozen = channel ? 0 : 10000
  const remaining = 60000-reserve-repayment-frozen
  return {reserve,repayment,interest,frozen,remaining}
}

/** 只在失业时从存款中支取生活费，信用卡利息单列。股票按金额卖出。
 * @param {number} group @param {number[]} choices */
export function fiveMonths(group,choices) {
  const {reserve,repayment,interest,frozen,remaining} = stockBudget(choices)
  const invested = choices[3] ? remaining/2 : remaining
  const spare = remaining-invested
  const expenses = group ? 0 : 5*6000
  const gap = Math.max(0,expenses-reserve)
  const value = invested*(group ? 1.2 : 0.6)
  const sale = Math.min(value,Math.max(0,gap-spare))
  const cost = sale/0.6
  return {reserve,repayment,interest,frozen,invested,spare,gap,sale,cost,
    loss:cost-sale,change:value-invested,cash:reserve+spare+sale-expenses,stock:value-sale}
}
