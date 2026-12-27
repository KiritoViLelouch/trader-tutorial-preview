/** 用户金额以整元计，空白不当成零。 */
export function wholeAmount(text, allowZero = true) {
  const value = String(text).normalize('NFKC').trim()
  if (!/^(?:\d{1,8}|\d{1,3}(?:,\d{3}){1,2})$/.test(value)) return null
  const amount = Number(value.replaceAll(',',''))
  return amount < 100000000 && amount >= (allowZero ? 0 : 1) ? amount : null
}

export const envelopes = [
  {label:'下月房租',value:3000},
  {label:'下周学费',value:1000},
  {label:'看病备用',value:6000}
]

/** 将有用途的款项各扣除一次。 */
export function reserveBills(selected) {
  const kept = envelopes.reduce((sum, bill, i) => selected.includes(i) ? sum + bill.value : sum,0)
  const due = envelopes.reduce((sum,bill)=>sum+bill.value,0)
  return {kept, remaining:12000-kept, unreserved:due-kept, free:12000-due}
}

export function runway(cash, monthly, months) {
  if (!Number.isSafeInteger(cash) || cash < 0 || !Number.isSafeInteger(monthly) || monthly <= 0 ||
    !Number.isSafeInteger(months) || months < 0) throw RangeError('请检查开销、可用存款和月份')
  const need = monthly*months
  const fullMonths = Math.floor(cash/monthly)
  return {need,fullMonths,left:Math.max(cash-need,0),missing:Math.max(need-cash,0),remainder:cash%monthly}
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

/** 第七章用第一章愿意承担的钱做假设。假定现金足够，只买整股。 */
export function lossRoom(budget, drop) {
  if (!Number.isSafeInteger(budget) || budget < 0 || !Number.isSafeInteger(drop) || drop < 1) {
    throw RangeError('请核对损失金额和每股跌价')
  }
  const shares = Math.floor(budget/drop)
  return {shares,loss:shares*drop,oneMore:(shares+1)*drop}
}
