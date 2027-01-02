import {sessions} from './art-math.js'
import {whole} from './numbers.js'

export const rungs = [11, 10.9, 10.8, 10.7]

// A4.2 的旧档只存到过的买家数、已轮到的人数和自己进队时的序号（从 0 算）。
// 排队只是把现金留给这张单。成交才扣现金、记持股，两步都不改变总值。
/** @param {{buys?:number, served?:number, mine?:number|null}} state */
export function buyQueueState(state) {
  const start = 2000
  const price = rungs[0]
  const quantity = 100
  const buys = Number.isSafeInteger(state.buys) ? Math.max(0, state.buys) : 0
  const eaten = Math.min(rungs.length, buys)
  const resting = buys - eaten
  const served = Number.isSafeInteger(state.served) ? Math.min(resting, Math.max(0, state.served)) : 0
  const queued = resting - served
  const soldOut = eaten === rungs.length
  const last = eaten ? rungs[rungs.length - eaten] : 10.6
  const here = Number.isSafeInteger(state.mine) && state.mine >= 0 && state.mine < resting ? state.mine - served : null
  const reserved = here !== null && here >= 0 ? quantity * price : 0
  const shares = here !== null && here < 0 ? quantity : 0
  const cash = start - shares * price
  const available = cash - reserved
  const now = cash + shares * last
  const canJoin = soldOut && here === null && queued < 25 && available >= price * quantity
  return {buys, eaten, queued, soldOut, here, last, start, cash, reserved, available, shares, now, price, quantity, canJoin}
}

/** @returns {import('./accounts.js').Balance} */
export function queueBalance(part, state) {
  if (part === 2) {
    const {start, now, cash, reserved, available, shares} = buyQueueState(state)
    return {start, now, note:'现金 '+whole(cash)+' 元，其中冻结 '+whole(reserved)+' 元，可用 '+whole(available)+' 元，持股 '+shares+' 股'}
  }
  const day = Number.isInteger(state.day) && sessions[state.day - 1] ? state.day : 1
  const sold = day === sessions.length && state.placed != null
  const now = 500 * sessions[day - 1].price
  return {day, start:5000, now, note:sold ? '现金 '+whole(now)+' 元，持股 0 股' : '持股 500 股，按当前价估算'}
}
