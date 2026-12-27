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
