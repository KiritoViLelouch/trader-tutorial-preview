import {phaseAt} from './market-math.js'

/** 只用于题给的整美元股价。股数先用百分之一股计数，价款用美分，最后才换回显示单位。 */
export function sizedOrder(budget,price,fractional=true) {
  if (!Number.isSafeInteger(budget) || budget<0 || !Number.isSafeInteger(price) || price<1)
    throw RangeError('请按题设填整美元')
  const parts = fractional ? Math.floor(budget*100/price) : 100*Math.floor(budget/price)
  const cents = parts*price
  return {quantity:parts/100,spent:cents/100,left:(budget*100-cents)/100}
}

export const shortage = (need,available)=>Math.max(0,need-available)

/** 先估算，再核是否可报。碎股入口的权限与整股分开。 */
export function wallet({budget,cash,entry,broker,type,listed}) {
  if (![budget,cash].every(n=>Number.isInteger(n) && n>=0 && n<=40)) throw RangeError('只取 0 至 40 美元')
  const fractional = entry==='按金额'
  const estimate = sizedOrder(budget,20,fractional)
  let reason = ''
  if (!budget) reason = '打算花 0 美元，单子就不送出去'
  else if (budget>cash) reason = '账户里的钱不够，还差 '+(budget-cash)+' 美元'
  else if (!estimate.quantity) reason = '你打算花的钱还差 '+(20-budget)+' 美元。'+
    (cash>=20?'账户里的钱够。把打算花的钱调到 20 美元，就能试买 1 股':'账户里的钱也不够买 1 股')
  else if (fractional && !listed) reason = '这只股票不在券商允许买零头的名单里'
  else if (fractional && type==='限价' && broker==='甲') reason = '券商甲不收写了最高买价的碎股单。可以试试不写最高买价，或换一家券商'
  return {...estimate,reason,allowed:!reason}
}

/** 可买总额固定，缺口不能直接当成借款。 */
export function payment(settled,qty) {
  const need = qty*10
  return {need,missing:shortage(need,settled),left:shortage(settled,need),pending:20-settled}
}

/** 过渡期不凭净值猜适用规则。已切换时，要求是券商在这一刻给出的数。 */
export function marginGap(mode,equity,required) {
  const need = mode==='仍在过渡' ? 25000 : mode==='已切换' ? required : null
  if (![need,equity].every(n=>Number.isFinite(n) && n>=0)) return null
  return shortage(need,equity)
}

/** 仅覆盖题给的 2026 年 12 月美东样例，25 日休市且不交收。 */
export function businessDay(day) {
  if (!Number.isInteger(day) || day<14 || day>28) return false
  const weekday = new Date(Date.UTC(2026,11,day)).getUTCDay()
  return weekday>0 && weekday<6 && day!==25
}

export function nextBusinessDay(day) {
  if (!Number.isInteger(day) || day<14) return null
  for (let d=day+1;d<=28;d++) if (businessDay(d)) return d
  return null
}

/** 常规成交与题给电子市场晚间成交。时间用美东当日第几分钟。
 * 归属无从确认、没有成交或没有下一张日历，都不盖章。 */
export function receiptDays(day,minute,filled=true) {
  if (!filled || !Number.isInteger(day) || day<14 || day>24) return null
  const phase = phaseAt('2026-12-'+day,minute)
  const evening = phase==='夜盘' && minute>=1260
  const morning24 = day===24 && minute===600
  if (!evening && phase!=='常规' && !morning24) return null
  const trade = evening ? nextBusinessDay(day) : day
  const due = nextBusinessDay(trade)
  return trade && due ? {trade,due} : null
}

/** 一笔老股卖款先预留给新买单，再看什么时候能付清。不会把新股的卖出款拿来付自己的买款。 */
export function allocation(cash,proceeds,buyDay,wanted,allowPending) {
  const arrives = nextBusinessDay(14)
  const onHand = cash+(buyDay>=arrives?proceeds:0)
  const pending = buyDay<arrives?proceeds:0
  const short = shortage(wanted,onHand+(allowPending?pending:0))
  const cost = short?0:wanted
  const reserved = shortage(cost,onHand)
  const settledFree = shortage(onHand,cost)
  const free = settledFree+pending-reserved
  return {short,cost,reserved,settledFree,pending,free,paidDay:cost?(reserved?arrives:buyDay):null}
}

/** 只沿已经选过的分支记账。持股为零时没有卖出款，最后只交收旧股卖款。 */
export function settlementPath(index,path) {
  const budget = index?15:30
  const buyDay = path[0]===1?15:14
  const wanted = path.length<2 ? 0 : path[1]===1 ? 10 : 20
  const funds = allocation(0,budget,buyDay,wanted,true)
  const qty = funds.cost/20
  const saleDay = qty && path.length>=3 ? path[2]===1 ? nextBusinessDay(buyDay):buyDay : null
  const sold = saleDay ? qty*18:0
  const risk = saleDay!=null && saleDay<funds.paidDay
  const last = nextBusinessDay(saleDay??14)
  const total = funds.free+sold
  return {budget,buyDay,qty,saleDay,sold,risk,last,total,change:total-budget,...funds}
}
