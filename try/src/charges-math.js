// 沪深主板普通 A 股，题中一笔独立委托一次全成。传入和传出的钱全是整数分。
// 万 2、万 2.5 和万 5 都是课堂假设。比例换成整数除数，计算时不经过小数元。
export const rates = [2,2.5,5]
export const feeSample = Object.freeze({
  rate:2.5, minimum:500, transferDivisor:100000, taxDivisor:2000
})
export const lotSize = 100

function checkMoney(amount) {
  if (!Number.isSafeInteger(amount) || amount<0) throw RangeError('金额须为非负整数分')
}

/** 每项单算，正好半分也进一分。 */
function fee(amount,divisor) {
  const whole = Math.floor(amount/divisor)
  return whole + Number((amount%divisor)*2>=divisor)
}

/** @param {number} amount 成交额（分） @param {boolean} [sell] @param {number} [rate] 万分之几 */
export function bill(amount,sell=false,rate=feeSample.rate) {
  checkMoney(amount)
  if (!rates.includes(rate)) throw RangeError('只试题中的三档佣金')
  const divisor = 10000/rate
  const proportional = fee(amount,divisor)
  const commission = amount ? Math.max(feeSample.minimum,proportional) : 0
  const transfer = fee(amount,feeSample.transferDivisor)
  const tax = sell ? fee(amount,feeSample.taxDivisor) : 0
  const fees = commission+transfer+tax
  const net = sell?amount-fees:amount+fees
  return {amount,proportional,commission,transfer,tax,fees,net}
}

/** 每花 100 元分摊的佣金是平均数，和百分比同值。没成交时没有分母。 */
export function commissionSlip(amount,rate) {
  const receipt = bill(amount,false,rate)
  const threshold = feeSample.minimum*(10000/rate)
  const percent = amount ? receipt.commission*100/amount : null
  return {...receipt,threshold,percent}
}

/** 这里只算主板买单的股款，不把够一手股款当成够付整张账。 */
export function byLots(cash,price,quantity) {
  checkMoney(cash)
  checkMoney(price)
  if (!price) throw RangeError('股价必须大于零')
  const cost = price*lotSize
  const maximum = Math.floor(cash/cost)*lotSize
  const remainder = cash-maximum*price
  const fits = Number.isSafeInteger(quantity) && quantity>0 && quantity%lotSize===0
  const shortage = Math.max(0,quantity*price-cash)
  return {cost,maximum,remainder,fits,shortage}
}

/** 零头只用“手里只剩 50 股”这张票。科创板只判断本例限价买入的数量下限。 */
export function fitsExample(mode,quantity) {
  if (mode==='卖零股') return quantity===50
  if (mode==='科创板') return quantity>=200
  throw RangeError('请先选题中的那张单')
}

/** 钱少一分也不拆掉一部分强买。未发出的单没有任何费用。 */
export function buyTicket(cash,shares,price=1000) {
  const size = byLots(cash,price,shares)
  const proposed = bill(price*shares)
  const shortage = Math.max(0,proposed.net-cash)
  const filled = size.fits && !shortage ? shares : 0
  const actual = filled?proposed:bill(0)
  return {filled,shortage,actual,remaining:cash-actual.net}
}

export function roundTrip(shares,price) {
  const bought = bill(shares*1000)
  const sold = bill(shares*price,true)
  return {bought,sold,profit:sold.net-bought.net}
}

const groups = [{start:200800,price:1010},{start:202000,price:990}]

/** 每张单只检查一次现金。第二张资金不足时保留第一张，不给第二张计费。
 * @param {number} index @param {number[]} choices */
export function splitTrade(index,choices) {
  const {start,price} = groups[index]
  const requested = choices[0]===1?200:100
  const together = choices[1]===0
  const buys = []
  const sales = []
  let cash = start
  let shares = 0
  let shortage = 0
  if (choices.length>=2) {
    const block = together?requested:lotSize
    for (let offset=0;offset<requested;offset+=block) {
      const ticket = buyTicket(cash,block)
      if (!ticket.filled) {
        shortage = ticket.shortage
        break
      }
      buys.push(ticket.actual)
      shares += ticket.filled
      cash = ticket.remaining
    }
  }
  const afterBuying = cash
  const held = shares
  if (choices.length>=3 && held) {
    const block = choices[2]===0?held:lotSize
    while (shares>0) {
      const receipt = bill(block*price,true)
      sales.push(receipt)
      cash += receipt.net
      shares -= block
    }
  }
  const receipts = buys.concat(sales)
  const sum = key=>receipts.reduce((total,ticket)=>total+ticket[key],0)
  return {start,price,requested,held,shares,shortage,cash,afterBuying,buys,sales,
    commission:sum('commission'),transfer:sum('transfer'),tax:sum('tax'),profit:choices.length===3?cash-start:null}
}
