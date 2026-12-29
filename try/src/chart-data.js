import {money} from './numbers.js'
import {levels} from './candle-math.js'

/** 成交量在课文、图、题库都用股。没有收到数值与成交了 0 股是两回事。
 * @typedef {import('./market-chart.js').Bar & {volume:number}} Day */

/** @param {number} a @param {number} b */
export const difference = (a,b)=>(Math.round(a*100)-Math.round(b*100))/100

/** @param {import('./candle-math.js').Candle} day */
export function segments(day) {
  const {top,bottom,high,low}=levels(day)
  return {body:difference(top,bottom),upper:difference(high,top),lower:difference(bottom,low)}
}

/** @param {readonly Day[]} rows @param {string} label @returns {Day|null} */
export function mergeDays(rows,label) {
  if (!rows.length) return null
  return {label,open:rows[0].open,high:Math.max(...rows.map(day=>day.high)),
    low:Math.min(...rows.map(day=>day.low)),close:rows.at(-1).close,
    volume:rows.reduce((sum,day)=>sum+day.volume,0)}
}

/** 只传已经揭开的交易日。缺前一天时，不拿今开补昨收。
 * @param {readonly Day[]} rows @param {number|null} [initial] @returns {Day[]} */
export function withPrevious(rows,initial=null) {
  return rows.map((row,i)=>({...row,previous:i?rows[i-1].close:initial}))
}

/** 这两条模拟路共用一个起点，互不相接。
 * @param {number} close @param {number} sign @returns {Day} */
export function oneLater(close,sign,volume=300,label='次日') {
  if (sign!==1 && sign!==-1) throw RangeError('请选择一个方向')
  const last=difference(close,-sign)
  return {label,open:close,close:last,high:Math.max(close,last),low:Math.min(close,last),volume,previous:close}
}

/** @param {number} change */
export const moveText = (change,unit='元',digits=2)=>
  !change?'和昨收一样':(change>0?'涨 ':'跌 ')+money(Math.abs(change),digits)+' '+unit

/** @param {string[]} options @param {number} n */
export function rotate(options,n) {
  const i=(n-1)%options.length
  return options.slice(i).concat(options.slice(0,i))
}
