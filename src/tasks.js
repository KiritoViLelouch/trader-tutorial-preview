import {answerNumber} from './numbers.js'

/**
 * 预测、换数练习和小考共享题目结构。答案是带单位的数，或选项的序号。
 * @typedef {{prompt:string, answer:number, why:string, options?:string[], unit?:string, hint?:string, also?:Task[]}} Task
 * @typedef {{first:Task, again:Task}} Variants
 * @typedef {{draft:string, turn:number, ok:boolean}} Mark
 * @typedef {{at:number, marks:Mark[], score:number}} Attempt
 * @typedef {{submitted:boolean, marks:Mark[], attempts:Attempt[], reflection:string, secondNote?:string}} Paper
 */

/** @returns {Task} */
export function choice(prompt, options, answer, why) {
  return {prompt, options, answer, why}
}

/** @returns {Task} */
export function amount(prompt, unit, answer, hint, why) {
  return {prompt, unit, answer, hint, why}
}

/** @param {Variants} pair @param {number} turn */
export function variant(pair, turn) {
  return turn % 2 ? pair.again : pair.first
}

/** @param {Task} task @param {string} draft */
export function parseAnswer(task, draft) {
  const normalized = draft.normalize('NFKC').trim().replace('−', '-')
  if (task.options) return /^\d+$/.test(normalized) && task.options[Number(normalized)] ? Number(normalized) : NaN
  if (!/^[+-]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(normalized)) return NaN
  return Number(normalized.replaceAll(',', ''))
}

/** @param {Task} task @param {string} draft */
export function feedback(task, draft) {
  const n = parseAnswer(task, draft)
  if (!Number.isFinite(n)) {
    return {ok:false, missing:true, text:task.options ? '请先选一个答案。' : '请填有效的数字，单位已写在右侧。'}
  }
  const ok = n === task.answer
  const label = ok ? '答对了' : task.options ? '再看判断依据'
    : n * task.answer < 0 ? '检查正负方向'
    : task.answer !== 0 && (Math.abs(n * 100 - task.answer) < 1e-8 ||
      Math.abs(n - task.answer * 100) < 1e-8) ? '检查单位'
    : '核对数字和算式'
  return {ok, missing:false, text:label + '。' + task.why}
}

/** @returns {Paper} */
export function startPaper(size) {
  return {
    submitted:false, attempts:[], reflection:'',
    marks:Array.from({length:size}, () => ({draft:'', turn:0, ok:false}))
  }
}

/** 新增末尾小节时，保留已答题、旧卷快照和开放题。原分数仍属于当时的题数。
 * @param {Paper} paper @param {number} size */
export function extendPaper(paper, size) {
  if (paper.marks.length >= size) return
  paper.marks.push(...startPaper(size - paper.marks.length).marks)
  if (paper.submitted) {
    for (const mark of paper.marks) {
      if (!mark.ok && mark.draft) {
        mark.draft = ''
        mark.turn++
      }
    }
    paper.submitted = false
  }
}

/** @param {Paper} paper @param {Variants[]} tasks */
export function submit(paper, tasks) {
  if (paper.submitted) return
  const results = tasks.map((pair, i) => {
    const mark = paper.marks[i]
    return feedback(variant(pair, mark.turn), mark.draft)
  })
  if (results.some(result => result.missing)) throw Error('还有题没填好')
  paper.marks.forEach((mark, i) => { mark.ok = results[i].ok })
  const correct = paper.marks.filter(mark => mark.ok).length
  paper.attempts.push({
    at:Date.now(), marks:paper.marks.map(mark => ({...mark})),
    score:Math.round(1000 * correct / tasks.length) / 10
  })
  paper.submitted = true
}

/** @param {Paper} paper */
export function retry(paper) {
  if (!paper.submitted) return
  const repeatAll = paper.marks.every(mark => mark.ok)
  for (const mark of paper.marks) {
    if (mark.ok && !repeatAll) continue
    mark.draft = ''
    mark.turn++
    mark.ok = false
  }
  paper.submitted = false
}

/** @param {Task} task @param {string} response */
export function displayAnswer(task, response) {
  if (task.options) return String.fromCharCode(65 + Number(response))
  return answerNumber(parseAnswer(task, response)) + ' ' + task.unit
}
