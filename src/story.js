import {money} from './widgets.js'

/**
 * @typedef {import('./tasks.js').Task} Task
 * @typedef {import('./tasks.js').Variants} Variants
 * @typedef {import('./practice.js').PracticeSpec} Activity
 * @typedef {import('./practice.js').Result} Result
 * @typedef {{question:string, scene:string, guess:Task, action:string,
 *   activity:Activity|'us'|'china'|'race'|'pnl'|'stock'|'listing'|'limit'|'depth'|'portfolio'|'averaging'|'compareAveraging'|'stop'|'reaction'|'discipline'|'rounds'
 *      |'scam'|'envelopes'|'runway'|'debt'|'car'|'sleep'|'negotiate'|'tape'|'offers'|'expectation'|'wholeCompany',
 *   why:string, terms?:Record<string,string>, exercise:Task, quiz:Variants,
 *   integratedGuess?:boolean, assumption?:string, review?:{id:string,part:number,label:string}}} Section
 * @typedef {{intro?:string, extraQuiz?:{topic:string,part:number,quiz:Variants}[], recall:Task, reflection:string, check:string, parts:Record<number,Section>}} Unit
 */

export function format(n, unit = '元') {
  return money(n, Number.isInteger(n) ? 0 : 2) + ' ' + unit
}

/** @returns {import('./practice.js').Bar} */
export function bar(label, value, unit = '元') {
  return {label, value, text:format(value,unit)}
}

export function row(label, value, total = false) {
  return {label, value, total}
}

/** @param {string} label @param {string[]} choices
 * @param {(n:number)=>Result} evaluate @param {number} [start] @returns {Activity} */
export function scenarios(label, choices, evaluate, start = 0) {
  return {label, choices, min:0, max:choices.length - 1, start, unit:'', step:1, evaluate}
}
