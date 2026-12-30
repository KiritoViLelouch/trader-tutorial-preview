// 英伟达 2026 财年公告中的全年约数，从十亿美元换算成亿美元。只用同一期间的数。
export const annualSales = Math.round(215.9*10)
const gaming = 16*10
const dataCenter = Math.round(193.7*10)
export const linesOfBusiness = [
  {label:'游戏',sales:gaming},
  {label:'数据中心',sales:dataCenter},
  {label:'其余',sales:annualSales-gaming-dataCenter}
].map(item=>({...item,percent:Math.round(item.sales*1000/annualSales)/10}))

/** 第一次去才收量尺寸的钱。 */
export function washBill(visits,free=false) {
  if (!Number.isInteger(visits) || visits<0 || visits>5) throw RangeError('只试 0 到 5 次')
  const fee = free || visits===0 ? 0 : 3
  const old = 10*visits
  const fresh = 9*visits+fee
  return {fee,old,fresh,difference:fresh-old}
}

/** 歇业也要付固定开销。没有收入时，两种比例都不存在。 */
export function breadBill(expense=30,closed=false) {
  const revenue = closed ? 0 : 100
  const cost = closed ? 0 : 60
  const gross = revenue-cost
  const other = closed ? 30 : expense
  const net = gross-other
  return {revenue,cost,expense:other,gross,net,
    grossRate:revenue ? gross/revenue*100 : null,netRate:revenue ? net/revenue*100 : null}
}

export function earned(n) {
  return n===0 ? '不赚不亏' : (n>0 ? '赚了 ' : '亏了 ')+Math.abs(n)+' 元'
}

/** 未收到订单和一箱 8 元刚好收回成本，是两种不同的状态。 */
export function paperYear(price, cost=8, cases=10) {
  return price===null ? null : (price-cost)*cases
}

/** 这笔货只卖一次。次月清收以未收的金额为上限。 */
export function cashDrawer(paid, next=false) {
  if (![0,60,100].includes(paid)) throw RangeError('请按交货单选择收款金额')
  const receivable = 100-paid
  const flow = paid-90
  const cash = 100+flow
  return {profit:10,receivable:next?0:receivable,flow:next?receivable:flow,cash:next?cash+receivable:cash,
    sales:next?0:100,received:next?receivable:paid,spent:next?0:90,opening:next?cash:100}
}

export function netWorth(debt, cash=70, due=40, equipment=0) {
  const assets = cash+due+equipment
  return {assets,debt,equity:assets-debt}
}

/** 同一张交货单，改用三种月底收款情况。最后一种把余款提前到本月收。 */
export function reconcile(step) {
  if (!Number.isInteger(step) || step<0 || step>2) throw RangeError('已收齐，不能重复进账')
  const bill = cashDrawer([0,60,100][step])
  return {...bill,equity:bill.cash+bill.receivable}
}

/** 仅比较普通股，按期初、期末算平均。平均非正不排名。 */
export function ownerReturn(opening,closing,profit=10) {
  const average = (opening+closing)/2
  return {opening,closing,average,rate:average>0 ? profit/average*100 : null}
}

export function shopCapital() {
  return [95,45,15].map((opening,i)=>({
    label:['甲店','乙店','丙店'][i],...ownerReturn(opening,opening+10),debt:120-(opening+10)
  }))
}

/** 签收凭据不完整时，收入和应收都保留未知。 */
export function auditSales(months,price=30) {
  if (!months.length || months.includes(null)) return null
  const correct = months.filter(month=>month===12).length*price
  return {correct,due:correct,extra:months.length*price-correct}
}
