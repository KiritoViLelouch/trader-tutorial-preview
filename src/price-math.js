/** 虚构的一对一买卖。卖家只接受自己标出的价格。 */
export function handshake(offer) {
  if (!Number.isInteger(offer) || offer<8 || offer>10) throw RangeError('这次可以出 8 到 10 元')
  return {offer, asked:10, agreed:offer===10, price:offer===10?10:null}
}

export const messages = [
  {news:'两人谈妥，按 10 元买卖了 1 股。',price:10},
  {news:'有人说愿意出 9 元，没人卖。'},
  {news:'有人想按每股 12 元卖，没人肯买。'},
  {news:'两人同意按 11 元买卖 1 股。',price:11},
  {news:'有人想出 13 元买，还没找到卖家。'}
]

export function latest(step) {
  const history = messages.slice(0,step+1).filter(item=>item.price != null)
  return {price:history.at(-1).price, count:history.length, update:messages[step]}
}

/** 每人先问当前要价最低的卖家。谈成一笔才换卖家。 */
export function walkOffers(accepts) {
  const sales = accepts.filter(Boolean).map((_,i)=>10+i)
  return {sales, last:sales.at(-1) ?? 9, ask:sales.length===3 ? null : 10+sales.length}
}

export function newsDifference({previous,published,marketEstimate}) {
  return {year:published-previous, expectation:published-marketEstimate}
}

export function newsComparison(example) {
  const {year,expectation} = newsDifference(example)
  const gap = (n,base) => n ? '比' + base + (n>0?'多 ':'少 ') + Math.abs(n) + ' 万元' : '和'+base+'一样'
  return '公司赚的钱' + gap(year,'去年') + (year*expectation<0 ? '，却' : '，也') + gap(expectation,'大家预想的') + '。'
}

export function totalValue(price,shares) {
  return price*shares
}
