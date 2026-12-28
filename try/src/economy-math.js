/** @param {number} rate 年利率，5 表示 5%。
 * @param {number|null} contract 空白合约没有给出金额。 */
export function depositChoice(rate,contract) {
  const interest = 100 * rate / 100
  const deposit = 100 + interest
  return {deposit,interest,gap:contract===null?null:contract-deposit}
}

/** @param {number} price 只计卖出的面包，每个当日成本 4 元。
 * @param {number} count @param {number} [cost] */
export function breadMargin(price,count,cost=4) {
  const each = price-cost
  return {each,total:each*count}
}

/** @typedef {'normal'|'delay'|'catchup'|'cancel'|'stop'} BookingMode */

/** 每次按当月的预约簿重算。下月的新单不含推迟的旧单。
 * @param {BookingMode} mode */
export function bookingMonth(mode) {
  function shop(deferred) {
    const regular = 10
    const count = mode==='stop' ? 0 :
      mode==='delay' ? regular-deferred :
      mode==='catchup' ? regular+deferred : regular
    return {count,profit:count*5-30,deferred}
  }
  return {repair:shop(1),furniture:shop(5)}
}
