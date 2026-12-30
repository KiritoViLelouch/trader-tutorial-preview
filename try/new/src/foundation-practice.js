import {amount, choice} from './tasks.js'

/** @typedef {import('./tasks.js').Task} Task */

/** 把选项和它的原因放在同一行。练习和小考都能解释本次选错的那一项。
 * @param {string} prompt @param {number} answer
 * @param {[string,string][]} rows @returns {Task} */
export function judgment(prompt, answer, rows) {
  const why = rows[answer][1]
  return {
    ...choice(prompt, rows.map(([label]) => label), answer, why),
    explainMiss: index => rows[index][1] + why
  }
}

/** 只把单位、取整和符号约定放在题旁。思路由读者主动展开。
 * 每条错因只针对能从这个值识别的误读，其余情况展示完整核算。
 * @param {string} prompt @param {string} unit @param {number} answer
 * @param {string} hint @param {string} method @param {string} why
 * @param {Record<string,string>} errors
 * @param {{signed?:boolean}} [options] @returns {Task} */
export function calculation(prompt, unit, answer, hint, method, why, errors, {signed = false} = {}) {
  return {
    ...amount(prompt, unit, answer, hint, why),
    method,
    signed,
    mistakes:errors
  }
}

/** 两格用同一组条件。漏一格不判，填齐后逐格给出错因。
 * @param {[string,string]} columns @param {Task} first @param {Task} second
 * @returns {Task} */
export function twoReadings(columns, first, second) {
  return {...first, columns, also:[second]}
}
