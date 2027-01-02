import {initialAccount} from './entry-math.js'

// 这组日历完全由题目给出，不猜真实假期或下周股价。
export const days = ['周五','周六','周一','周二']
export function calendarTicket(day,holiday,bought) {
  const closed = day==='周六' || (day==='周一' && holiday)
  const held = bought ? 100 : 0
  const cash = initialAccount.cash - 10*held
  const value = 9*held
  const allowed = closed || day==='周五' ? 0 : held
  return {closed,held,allowed,cash,value,total:cash+value}
}

/** 日初的旧股都可卖，只有旧股能划入未成卖单。已成和仍占用互不重叠。
 * @param {number} old @param {number} bought @param {number} sold @param {number} [reserved] */
export function sharesNow(old,bought,sold,reserved=0) {
  if (![old,bought,sold,reserved].every(n=>Number.isSafeInteger(n) && n>=0) || sold+reserved>old) {
    throw RangeError('只用已有的可卖股数，已卖和占用不能重复扣')
  }
  const older = old-sold
  return {older,held:older+bought,reserved,allowed:older-reserved}
}

/** 报卖数量不足时退回整张试单，不擅自改成少卖几股。 */
export function stockChange(bought,sold,quantity,sale) {
  if (!Number.isSafeInteger(quantity) || quantity<=0) {
    return {bought,sold,warning:'买卖的股数要大于 0，而且得是整数。没有成交，手里的股数没变。'}
  }
  const {allowed} = sharesNow(100,bought,sold)
  if (sale && quantity>allowed) {
    const reason = allowed?'你最多可以卖 '+allowed+' 股。':'今天已经没有能卖的股票了。等下一个交易日再试。'
    return {bought,sold,warning:'这张卖单被退回了。要按你填的股数卖，还缺 '+(quantity-allowed)+' 股。'+reason}
  }
  return {bought:sale?bought:bought+quantity,sold:sale?sold+quantity:sold,warning:''}
}

// 只沿有效回执行走。用累计成交量还原，重复打开同一张回执不会再扣一次。
const stages = {
  start:{sold:0,reserved:0,next:{'报卖 200 股':'sent'}},
  sent:{sold:0,reserved:200,next:{'成交 100 股':'half','全部成交':'full'}},
  half:{sold:100,reserved:100,next:{'请求撤回':'pending','剩余也成交':'full'}},
  pending:{sold:100,reserved:100,next:{'已确认':'cancelled'}},
  cancelled:{sold:100,reserved:0,next:{}},
  full:{sold:200,reserved:0,next:{}}
}

export function orderStatus(stage) {
  const {sold,reserved,next} = stages[stage]
  return {...sharesNow(300,0,sold,reserved),pending:stage==='pending',next}
}

export const types = ['普通 A 股','债券 ETF','黄金 ETF','跨境 ETF']
export const verdicts = ['今天不能卖','当天可回转','还要查']

/** 跨境卡未翻到标的条件时，答案是待查。这里不推论其他基金。 */
export function sameDay(index,details,quantity) {
  if (index===0) return {verdict:verdicts[0],available:0}
  if (index===3 && !details) return {verdict:verdicts[2],available:null}
  return {verdict:verdicts[1],available:quantity}
}

/** 甲、乙都从日初已有的股票和 3,000 元临时现金出发。
 * 价格和现金以分算，两组都只试整百股，周一按当日成交价给余股计值。
 * @param {number} index @param {number[]} path */
export function fridayToMonday(index,path) {
  const old = index?200:100
  const mondayPrice = index?850:950
  const start = initialAccount.cash*100
  const bought = path[0]===1?100:0
  const sold = path[1]===1?old:0
  const friday = sharesNow(old,bought,sold)
  const fridayCash = start-bought*1000+sold*900
  const offer = path[2]===1?100:0
  const rejected = offer>friday.held
  const mondaySold = rejected?0:offer
  const cash = fridayCash+mondaySold*mondayPrice
  const held = friday.held-mondaySold
  const total = cash+held*mondayPrice
  return {old,bought,sold,friday,fridayCash,mondayPrice,rejected,mondaySold,cash,held,total,
    startValue:start+old*1000,fridayValue:fridayCash+friday.held*900}
}
