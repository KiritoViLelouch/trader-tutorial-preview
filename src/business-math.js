import {holding} from './investment-math.js'

// 第二次选项排除已读的表，另外两张仍按原来的顺序列出。末项始终是不看。
export const otherReports = first => [0,1,2].filter(n=>n!==first)

export function shopAccount(group,path) {
  const [first,second,amount] = path
  const reports = []
  if (first!=null) reports.push(first)
  if (second!=null && second<2) reports.push(otherReports(first)[second])
  const start = 50000
  const stake = [50000,20000,0][amount] ?? 0
  const value = path.length<3 ? 10000 : [13000,2000][group]
  return {...holding(start,start-stake,stake/10000,value),reports,stake}
}

export function offerAccount(group,path) {
  const [earnings,times,buy] = path
  const estimate = times==null ? null : [1,2][earnings]*[10,15][times]
  const start = 10000
  const spent = [start,5000,0][buy] ?? 0
  const price = buy==null ? 20 : (group ? 90*10 : 220*14)/100
  return {...holding(start,start-spent,spent/20,price),estimate,spent}
}

// 没有给各家公司每股的价格。以每家公司原有的持仓为一份，只对还持有的部分计涨跌。
export function newsAccount(group,path) {
  const rates = path.length<3 ? [0,0,0] : [[-30,10,5],[15,-25,-40]][group]
  const positions = rates.map((rate,i)=>holding(10000,path[i]?5000:0,path[i]?0.5:1,10000+rate*100))
  const sum = key=>positions.reduce((total,item)=>total+item[key],0)
  return {positions,start:sum('start'),cash:sum('cash'),shares:sum('shares'),total:sum('total'),profit:sum('profit')}
}
