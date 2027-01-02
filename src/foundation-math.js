import {returnPercent} from './art-math.js'

// 按当前走到的那一步结账。股票还没卖时，出价只用来估值，不记作收到的钱。
/** @param {number} start @param {number} cash @param {number} shares @param {number} price */
function balance(start,cash,shares,price) {
  const value = shares*Math.round(price*100)/100
  const total = cash+value
  return {start,cash,shares,price,value,total,profit:total-start}
}

/** @param {number} group @param {readonly number[]} choices */
export function teaAccount(group,choices) {
  const start = 5000
  const quantity = [2,5][choices[0]] ?? 0
  const spent = quantity*1000
  const perShare = choices[1]===0 ? 20000/100 : 0
  const dividend = quantity*perShare
  const offer = choices.length<2 ? 1000 : 1300-perShare
  const sold = choices[2]===0 ? quantity*offer : 0
  const held = choices[2]===1
  const returned = held && !group ? quantity*[300,350][choices[1]] : 0
  const shares = sold || returned ? 0 : quantity
  const price = held && group ? [1400,1900][choices[1]] : offer
  const cash = start-spent+dividend+sold+returned
  return {...balance(start,cash,shares,price),quantity,spent,dividend,sold,returned,offer}
}

/** 公布前一律按 14 元。已卖出的股数不再跟着一周后的市价走。
 * @param {number} group @param {readonly number[]} choices */
export function profitAccount(group,choices) {
  const start = 100*10+700
  const sold = choices[0]===0 ? 50 : 0
  const added = choices[1]===0 ? 50 : 0
  const quantity = 100-sold+added
  const published = choices.length>=2 ? [11,16][group] : 14
  const later = choices.length===3 ? [12,15][group] : published
  const closed = choices[2]===0
  const cash = 700+(sold-added)*14+(closed ? quantity*published : 0)
  return {...balance(start,cash,closed ? 0 : quantity,later),quantity,published,added,sold}
}

/** 每一笔卖出的盈亏在成交日固定，余股按当前价格估值。收益率的分母只算买股票的钱。
 * @param {number} group @param {readonly number[]} choices */
export function weeklyAccount(group,choices) {
  const start = 10000
  const quantity = [200,800][choices[0]] ?? 0
  const spent = quantity*10
  const secondSale = [quantity,quantity/2,0][choices[1]] ?? 0
  const thirdPrice = choices.length>=2 ? [6,15][group] : 12
  const thirdSale = choices[2]===0 ? quantity-secondSale : 0
  const shares = quantity-secondSale-thirdSale
  const price = choices.length===3 || choices[1]===0 ? [8,13][group] : thirdPrice
  const cash = start-spent+12*secondSale+thirdPrice*thirdSale
  const realized = secondSale*2+thirdSale*(thirdPrice-10)
  const unrealized = shares ? shares*(price-10) : 0
  const rate = spent ? returnPercent(realized+unrealized,spent) : 0
  return {...balance(start,cash,shares,price),quantity,spent,realized,unrealized,rate}
}

/** 先按卖一、卖二逐档扣掉成交的股数。改市价时只买余量，排队时只在跌下来的那组补齐。
 * 报价和成交款用分。没有成交就没有均价。
 * @param {number} group @param {readonly number[]} choices */
export function orderAccount(group,choices) {
  const start = 11000
  const wanted = 500
  const [order,rest] = choices
  const market = order===0 || rest===1
  const finished = market || rest===0
  const first = market || order===1 ? Math.min(wanted,200) : 0
  const second = market ? Math.min(wanted-first,1000) : 0
  const queued = rest===0 && group===1 ? wanted-first : 0
  const shares = first+second+queued
  const cents = first*2000+second*2030+queued*(order===1 ? 2000 : 1990)
  const spent = cents/100
  const average = shares ? cents/shares/100 : null
  const price = finished ? [23,18][group] : 20
  return {...balance(start,start-spent,shares,price),wanted,first,second,queued,spent,average,market,finished}
}

/** 买入当时只付一次佣金。在 10.20 元卖或月底卖，卖出费只扣一次。
 * 另外的 20 轮各有一买一卖，单独核算，不能把它们算进原股的价差。
 * @param {number} group @param {readonly number[]} choices */
export function monthlyAccount(group,choices) {
  const start = 10000
  const fee = 5
  const quantity = [100,500][choices[0]] ?? 0
  const early = choices[1]===0
  const closed = choices.length===3
  const sold = early || closed
  const shares = sold ? 0 : quantity
  const monthEnd = closed ? [1100,950][group] : null
  const cents = early || monthEnd===null ? 1020 : monthEnd
  const price = cents/100
  const gross = quantity*(cents-1000)/100
  const extraFees = choices[2]===0 ? 20*2*fee : 0
  const fees = (quantity ? fee : 0)+(sold ? fee : 0)+extraFees
  const cash = start-quantity*10+(sold ? quantity*cents/100 : 0)-fees
  return {...balance(start,cash,shares,price),quantity,gross,fees,extraFees,monthEnd}
}
