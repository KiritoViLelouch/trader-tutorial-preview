import {money} from './widgets.js'

/**
 * @typedef {import('./tasks.js').Task} Task
 * @typedef {import('./tasks.js').Variants} Variants
 * @typedef {import('./practice.js').PracticeSpec} Activity
 * @typedef {import('./practice.js').Result} Result
 * @typedef {{id:string,part:number,label:string}} ReviewLink
 * @typedef {(state:import('./experiment.js').Experiment, save:()=>void)=>HTMLElement} Lab
 * @typedef {{title:string,text:string}} Insight
 * @typedef {{question:string, scene:string, guess:Task, action:string,
 *   activity:Activity|Lab|'us'|'china'|'race'|'pnl'|'stock'|'listing'|'limit'|'depth'|'portfolio'|'averaging'|'compareAveraging'|'stop'|'reaction'|'discipline'|'rounds'
 *      |'scam'|'envelopes'|'runway'|'debt'|'car'|'sleep'|'negotiate'|'tape'|'offers'|'expectation'|'wholeCompany'|'basket'|'timing'|'pricing'|'economy'|'company'|'candles'|'lines'|'habits'|'methods'|'entry'|'session'|'resale'|'charges'|'funds'|'nights'|'locked'|'notices'|'climate'|'sentiment'|'leaders'|'candidate'|'phases'|'traces'|'payout'|'rankings'|'screen'|'rules'|'grid'|'conditions'|'credit'|'graduation'|'options'|'delisting'|'overnight'|'queueing'|'leverage'|'rotation'|'distributions'|'exits'|'turns'|'trends'|'indicators'|'averages'|'trades'|'patterns'|'week'|'watch'|'intraday'|'quotes'|'trigger'|'settle'|'market'|'access',
 *   remember?:string, notice?:string, condition?:string, insight?:Insight, extraInsights?:Insight[],
 *   why:string, exampleNow?:(record:Readonly<import('./progress.js').SectionProgress>,db:Readonly<Record<string,any>>)=>string,
 *   terms?:Record<string,string|string[]>, exercise:Task, quiz:Variants,
 *   revealAtResult?:boolean, assumption?:string, review?:ReviewLink, related?:ReviewLink}} Section
 * @typedef {{intro?:string, quizParts?:number[], reviewParts?:number[], reflectionPart?:number, extraQuiz?:{topic:string,part:number,position?:number,quiz:Variants}[], recall:Task, reflection:string, check:string, checkSummary?:string, reflectionPoints?:string[], secondReflection?:{prompt:string,check:string,points?:string[]}, parts:Record<number,Section>}} Unit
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

/** 只重放仍有效的选择，菜单、账户条和情景正文停在同一步。
 * @param {import('./story-end.js').StoryModel} model
 * @param {import('./story-end.js').StoryState} state */
export function currentFrame(model, state = {}) {
  const index = Number.isInteger(state.variantIndex) && state.variantIndex >= 0 &&
    state.variantIndex < model.variants.length ? state.variantIndex : 0
  const choices = []
  const initial=state.workings?.[String(index)]
  let frame = model.frame(index, choices, initial, state.originals)
  if (Array.isArray(state.choices)) {
    for (const decision of state.choices.slice(0, model.steps)) {
      // 部分旧选项已从界面撤下。重放时保留原编号，才能找到这条路的答案和批改。
      if (!Number.isInteger(decision) || decision < 0 ||
          (decision >= frame.choices.length && !frame.replayOnly?.includes(decision))) break
      choices.push(decision)
      frame = model.frame(index, choices, initial, state.originals)
    }
  }
  return {index, choices, frame}
}
