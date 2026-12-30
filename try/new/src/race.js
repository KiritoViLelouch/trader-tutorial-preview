import {stamp} from './simulation.js'

/** @typedef {'A'|'U'} Side */
/** @typedef {{step?:number, sold?:Partial<Record<Side,number>>, tried?:Partial<Record<Side,boolean>>, fee?:number}} RaceState */

const tape = {
  A:[20,20,20,21,18,16.2,15],
  U:[20,20,20,21,15,15,15]
}

const moments = [
  {when:'第 1 天，开盘前', action:'买 1 股试试'},
  {when:'第 1 天，开盘', action:'改买 100 股'},
  {when:'第 1 天，开盘', action:'过一会儿'},
  {when:'第 1 天，上午', action:'到下午'},
  {when:'第 1 天，下午', action:'过一夜'},
  {when:'第 2 天', action:'再过一夜'},
  {when:'第 3 天', action:'从头再来'}
]

/** @param {RaceState} state */
function stepOf(state) {
  return Number.isInteger(state.step) && moments[state.step] ? state.step : 0
}

/** @param {RaceState} state @param {Side} market */
function saleStep(state, market) {
  const step = state.sold?.[market]
  if (!Number.isInteger(step) || step > stepOf(state)) return null
  return step >= (market === 'A' ? 6 : 2) ? step : null
}

/** @param {RaceState} state @param {number} target */
export function move(state, target) {
  if (!Number.isInteger(target) || !moments[target]) throw new RangeError('请选择图上的一步')
  state.step = target
  state.tried = {}
  if (state.sold) {
    for (const side of ['A','U']) if (state.sold[side] > target) delete state.sold[side]
  }
}

/** @param {RaceState} state @param {Side} market */
export function sell(state, market) {
  const step = stepOf(state)
  state.tried ??= {}
  state.tried[market] = true
  if (saleStep(state,market) !== null || step < (market === 'A' ? 6 : 2)) return
  state.sold ??= {}
  state.sold[market] = step
}

/** 手续费两边用同一数字，各以本币收取。用分相加，税费取整只是本例假设。
 * @param {Side} market @param {number} price @param {number} [fee] */
export function receipt(market,price,fee = 5) {
  if (!Number.isInteger(fee) || fee < 0 || fee > 20) throw new RangeError('费用请填 0 到 20 的整数')
  const total = Math.round(price * 100) * 100
  const tax = market === 'A' ? stamp('cn', total) : 0
  const sale = total - fee*100 - tax
  const spent = (2000 + fee) * 100
  return {
    gross:total/100, fee, tax:tax/100, spent:spent/100, received:sale/100,
    net:(sale - spent)/100, balance:(300000 - spent + sale)/100
  }
}

/** @param {RaceState} state @param {Side} market */
function quote(state,market) {
  const step = stepOf(state)
  const price = tape[market][step]
  const soldStep = saleStep(state,market)
  const soldAt = soldStep === null ? null : tape[market][soldStep]
  let message = ''
  if (soldAt !== null) message = '已卖完。图里股价还在变，这笔结果已经定了。'
  else if (step < 2) message = state.tried?.[market] ? '刚才只是试单，还没有买入。' : '还没有 100 股。'
  else if (market === 'U') message = step < 5 ? '这时有人接，今天买的也能卖。' : '现在每股 15 美元，有人肯买。'
  else if (step < 5) message = '今天买的，下一交易日才可卖出。'
  else if (step === 5) message = state.tried?.A ? '已排队，没人接。今天没卖掉。' : '可以报卖价了，能成交吗？'
  else message = '现在每股 15 元，有人买了。'
  return {price,path:tape[market].slice(2,step+1),soldAt,soldStep,message,change:Math.round((price-20)*500)/100}
}

/** @param {RaceState} state */
export function raceFrame(state) {
  const step = stepOf(state)
  return {step,...moments[step],A:quote(state,'A'),U:quote(state,'U')}
}
