// 只按已经发生的交易记账，最后一次选择前不能用后一组价格计算账户。
export function holding(start,cash,shares,price) {
  if (cash<0 || shares<0) throw RangeError('这条路线的现金或股数不足')
  // 只在合计金额时取到分，付房租后剩余的份额不取整。
  const total = Math.round((cash + shares*price)*100)/100
  return {start,cash,shares,price,total,profit:total-start}
}

export function riskAccount(group,path) {
  const start = 50000
  const bought = [1000,500][path[0]] ?? 0
  const half = path[1]===1 ? bought/2 : 0
  const sold = path[2]===0 ? bought-half : 0
  const cash = start-50*bought+60*half+42*sold
  const price = [50,60,42][path.length] ?? [35,58][group]
  return holding(start,cash,bought-half-sold,price)
}

export function fallAccount(group,path) {
  const [,decision,last] = path
  const soldEarly = decision===0
  const added = decision===2 ? 500 : 0
  const sold = last===0 ? 500+added : 0
  const final = soldEarly || path.length===3
  const price = final ? [11,21][group] : [20,17,15][path.length]
  const cash = 10000 + (soldEarly ? 500*17 : 0) - added*17 + sold*15
  return holding(20000,cash,soldEarly ? 0 : 500+added-sold,price)
}

// 以买入时每元的权益为一份。房租先付，剩余份数只在年底按当时价格重估。
export function basketAccount(group,path) {
  const [all,fund,held] = path
  const spent = all ? 40000 : 30000
  if (path.length<2) return holding(40000,40000,0,1)
  const price = fund ? .75 : .5
  const due = 10000
  const left = spent*price-(all ? due : 0)
  if (held===0) return holding(40000-due,left,0,price)
  const end = fund ? [.9,1.08] : [.1,1.4]
  return holding(40000-due,0,left/price,held ? end[group] : price)
}

export function quarterAccount(group,path) {
  const prices = [10,6,5]
  const income = 3000
  const start = Math.min(path.length+1,prices.length)*income
  const price = prices[path.length] ?? [4,9][group]
  let shares = 0, spent = 0
  path.forEach((skip,i)=>{
    if (!skip) {
      spent += income
      shares += income/prices[i]
    }
  })
  const average = shares ? Math.round(spent*100/shares)/100 : null
  return {...holding(start,start-spent,shares,price),spent,average}
}
