/** 本课只有普通股，全年股数固定。缺资料就不做除法。 */
export function earningsPerShare(profit,shares) {
  if (!Number.isInteger(shares) || shares<=0) return null
  const each = profit/shares
  return {each,pair:each*2}
}

/** 亏损仍有数值，本课只比较有正利润的年份。 */
export function profitMultiple(profit,price=12) {
  return profit>0 ? price/profit : null
}

export function bookMultiple(assets,debt=50,value=80) {
  const equity = assets-debt
  return {equity,multiple:equity>0 ? value/equity : null}
}

export function salesBill(revenue,expense,value=50) {
  return {revenue,expense,profit:revenue-expense,multiple:revenue>0 ? value/revenue : null}
}

/** 倍数缺依据、每股不赚钱时均不报条件价。 */
export function scenarioPrice(profit,multiple,quote=10) {
  if (!(profit>0 && multiple>0)) return null
  const price = profit*multiple
  return {price,gap:price-quote,covered:price>=quote}
}

/** 只换算一年，比例以百分点传入。 */
export function presentValue(future,rate) {
  return future*100/(100+rate)
}
