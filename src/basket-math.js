/** 同样的 100 元，只有茶铺从有价变得一文不值。0 表示一份都没买。 */
export function shopLoss(shops,closed) {
  const inTea = shops ? 100 / shops : 0
  const loss = closed ? inTea : 0
  return {inTea,loss,left:100-loss}
}

/** @typedef {'east'|'bread'|'all'} StreetGroup */

/** @type {{id: StreetGroup, label: string, members: number[]}[]} */
export const streetGroups = [
  {id: 'east', label: '东街', members: [0, 1]},
  {id: 'bread', label: '面包店', members: [1, 2]},
  {id: 'all', label: '全街区', members: [0, 1, 2]}
]

export const streetShops = [
  {name: '甲店', change: 10},
  {name: '乙店', change: 0},
  {name: '丙店', change: -10}
]

/** 每家的改变先相加，最后才除以入选的家数。这里的起点固定为 100 点。 */
export function streetIndex(group) {
  const list = streetGroups.find(row=>row.id===group)
  if (!list) return null
  const changes = list.members.map(i=>streetShops[i].change)
  const average = changes.reduce((a,b)=>a+b,0)/changes.length
  return {title:list.label,changes,average,points:100+average}
}

/** 没人报价与零份是两种不同情况。整份买不下时不透支。 */
export function wholeUnits(budget,price) {
  if (price == null || !(price>0) || !(budget>=0)) return null
  const count = Math.floor(budget/price)
  const change = budget-count*price
  return {count,change,short:Math.max(0,price-budget)}
}

// 每张说明从左往右，分别是跟指数、在交易所买。两个条件独立。
export const funds = [
  {name:'甲',description:'跟着指数买，能在交易所买',index:true,listed:true},
  {name:'乙',description:'跟着指数买，只能向基金公司申请购买',index:true,listed:false},
  {name:'丙',description:'经理自己选股票，能在交易所买',index:false,listed:true}
]

export function matchFunds(marks) {
  return funds.findIndex(({index,listed},i)=>
    !!marks[2*i]!==index || !!marks[2*i+1]!==listed)
}

/** @param {string} slot @param {'none'|'orders'|'all'} shock */
export function hitByNews(slot, shock) {
  if (slot === '现金') return false
  return shock === 'all' || (shock === 'orders' && slot.endsWith('芯'))
}

export const chips = ['甲芯','乙芯','丙芯','丁芯']

/** 现金可以留多格，同一家公司最多放一格。 */
export function placeCompany(slots,index,company) {
  if (company !== '现金' && slots.some((name,i)=>i!==index && name===company)) return null
  return slots.map((name,i)=>i===index ? company : name)
}

export function demandLoss(slots,shock) {
  const hit = slots.filter(name=>hitByNews(name,shock)).length
  const loss = hit*5
  return {hit,affected:hit*25,loss,left:100-loss}
}

/** 钱按每张 20 元移动。金额不足时不修改原方案。 */
export function shiftBills(piles,from,to,count) {
  if (![from,to].every(i=>[0,1,2].includes(i)) || !Number.isInteger(count) || count<1 || count>piles[from]) return null
  const next = piles.slice()
  next[from] -= count
  next[to] += count
  return next
}

export function settleBill({piles=[1,2,2],page=0,repayment=21,price=10}={}) {
  const [liquid,notes,shares] = piles
  const cash = liquid*20
  const short = Math.max(0,40-cash)
  const paid = page>=1 && short===0
  const left = cash-(paid?40:0)
  const matured = paid && page===2
  const debt = notes*(matured ? repayment : 20)
  const stock = shares*(matured ? price : 20)
  return {cash,short,paid,left,debt,stock,total:left+debt+stock}
}
