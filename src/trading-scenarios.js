import {holding} from './investment-math.js'

// 各次都在不同日期买卖，下一次能使用之前收回的钱。结果页才按组结算。
export function tomorrowAccount(group,path) {
  const start = 10000
  let cash = start
  const trades = []
  if (path.length===3) {
    const changes = [[3,-2,-4],[-5,4,2]][group]
    path.forEach((skip,i)=>{
      if (skip) return
      const bought = holding(start,cash-5000,1,5000)
      const returned = bought.shares*bought.price*(100+changes[i])/100
      const fee = 10
      const profit = returned-5000-fee
      trades.push({i,bought,fee,profit})
      cash = bought.cash+returned-fee
    })
  }
  return {...holding(start,cash,0,0),trades,fees:trades.reduce((sum,t)=>sum+t.fee,0)}
}

export function supportAccount(group,path) {
  const [first,second] = path
  const bought = [1000,500,0][first] ?? 0
  const boughtLater = first===2 && second===0 ? 500 : 0
  const sold = bought && second===0 ? bought : 0
  const price = [10,9.5][path.length] ?? [7,11.5][group]
  const cash = 10000-bought*10+(sold-boughtLater)*9.5
  return {...holding(10000,cash,bought+boughtLater-sold,price),bought,boughtLater,sold}
}

export function planAccount(group,path) {
  const [morning,afternoon,thirdDay] = path
  const morningShares = [0,250,400][morning] ?? 0
  const later = morning===0 && afternoon===0
  const bought = later ? 250 : morningShares
  const paid = later ? 19.5 : morningShares ? 21.5 : null
  const sold = morningShares && afternoon===1 ? 19.5 : thirdDay===0 ? 18 : null
  const finished = afternoon===1 || thirdDay!=null
  const price = finished ? [15,22][group] : [21.5,19.5,18][path.length]
  const cash = 10000-bought*(paid ?? 0)+bought*(sold ?? 0)
  const followed = bought && finished ? [paid<=20,bought===250,sold===18] : []
  return {...holding(10000,cash,sold ? 0 : bought,price),bought,paid,sold,finished,followed}
}

// 记录的是整笔资金的收益率。停下来就锁定半年结果，继续时直接用全年累计数。
export function methodAccount(group,path) {
  const [method,amount,keep] = path
  const placed = [20000,5000][amount] ?? 0
  const loss = placed*([30,8][method] ?? 0)/100
  const profit = keep===1 ? placed*[[-50,-10],[10,6]][group][method]/100 : -loss
  const remaining = 2000-loss
  const excess = Math.max(0,-profit-2000)
  const available = 20000-placed
  const value = placed+profit
  const cash = available+(path.length===3 ? value : 0)
  if (cash<0 || value<0) throw RangeError('账户余额不能为负')
  return {start:20000,cash,shares:0,total:available+value,profit:profit || 0,placed,loss,remaining,excess}
}
