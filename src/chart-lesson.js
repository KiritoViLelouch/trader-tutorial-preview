import {amount,choice} from './tasks.js'
import {rotate} from './chart-data.js'

export const chartNotice='模拟数据 · 走势是编的 · 仅作教学 · 人民币 · 规则核实于 2026-12-28 · 试算'
export const chartNotice29='模拟数据 · 走势和公司是编的 · 仅作教学 · 人民币 · 规则核实于 2026-12-29 · 试算'

/** 选项只轮换显示次序。回应按选项内容查找。
 * @param {number} part @param {string} prompt @param {string[]} options
 * @param {string} correct @param {string} why */
export function ask(part,prompt,options,correct,why) {
  const order=rotate(options,part)
  if (!order.includes(correct)) throw Error('请核对题目 '+prompt)
  return choice(prompt,order,order.indexOf(correct),why)
}

/** @typedef {{label:string,unit:string,value:number,signed?:boolean}} Field */
/** 同一张图上的几项读数共用题干、单位说明和批语。
 * @param {string} prompt @param {Field[]} fields @param {string} hint @param {string} why
 * @returns {import('./tasks.js').Task} */
export function readings(prompt,fields,hint,why) {
  const [first,...also]=fields.map(({label,unit,value,signed},i)=>({
    ...amount(i?label:prompt,unit,value,hint,why),signed
  }))
  return {...first,also,columns:fields.map(field=>field.label)}
}
