import {answerNumber} from './numbers.js'

/**
 * 预测、换数练习和小考共享题目结构。答案是带单位的数，或选项的序号。
 * @typedef {{prompt:string, answer:number, why:string, options?:string[], words?:string[], accepts?:(draft:string)=>boolean, verbatim?:boolean, directMiss?:boolean, explainMiss?:(value:number)=>string, mistakes?:Record<string,string>, unit?:string, hint?:string, method?:string, signed?:boolean, also?:Task[], columns?:string[]}} Task
 * @typedef {{first:Task, again:Task, heading?:string}} Variants
 * @typedef {{draft:string, otherDrafts?:string[], turn:number, ok:boolean, edition?:number, unknownWording?:boolean}} Mark
 * @typedef {{at:number, marks:Mark[], score:number, questionVersion?:number, selfCheck?:boolean[], previousChecks?:boolean[]}} Attempt
 * @typedef {{submitted:boolean, marks:Mark[], attempts:Attempt[], reflection:string, reflectionEdition?:number, unknownReflection?:boolean, secondNote?:string, filingVersion?:number, questionVersion?:number, replacedDraft?:{lastAttempt?:number,filingVersion?:number, questionVersion?:number,marks:Mark[],reflection:string,secondNote?:string,reflectionEdition?:number,unknownReflection?:boolean}, showChange?:boolean}} Paper
 */

/** @returns {Task} */
export function choice(prompt, options, answer, why) {
  return {prompt, options, answer, why}
}

/** @returns {Task} */
export function amount(prompt, unit, answer, hint, why) {
  return {prompt, unit, answer, hint, why}
}

/** 词语点选。题库用序号，读者的答卷始终保存原词，兼容旧版手填记录。
 * @param {string} prompt @param {string[]} words @param {number} answer
 * @param {string} hint @param {string} why @returns {Task} */
export function wordBlank(prompt,words,answer,hint,why) {
  return {prompt,words,answer,hint,why}
}

/** @param {Variants} pair @param {number} turn */
export function variant(pair, turn) {
  return turn % 2 ? pair.again : pair.first
}

/** @param {Task} task @param {string} draft */
export function parseAnswer(task, draft) {
  if (task.words) {
    const index = task.words.indexOf(draft.normalize('NFKC').trim())
    return index<0 ? NaN : index
  }
  if (!task.options) return readAmount(draft)
  const normalized = draft.normalize('NFKC').trim()
  return /^\d+$/.test(normalized) && task.options[Number(normalized)] ? Number(normalized) : NaN
}

/** @param {string} value */
export function readAmount(value) {
  const normalized = value.normalize('NFKC').trim().replace('−', '-')
  if (!/^[+-]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(normalized)) return NaN
  return Number(normalized.replaceAll(',', ''))
}

/** @param {Task} task @param {string} draft */
export function feedback(task, draft) {
  const n = parseAnswer(task, draft)
  if (!Number.isFinite(n)) {
    if (task.words) return {ok:false,missing:true,text:'请选择'+task.words.join('或')+'。'}
    return {ok:false, missing:true, text:task.options ? '请先选一个答案。' : '请填有效的数字，单位已写在右侧。'}
  }
  const ok = task.accepts ? task.accepts(draft) : n === task.answer
  // 已能定位到用错月份、股数等具体原因时，不能仅凭结果异号就归因于正负号。
  const mistake = task.mistakes?.[n]
  if (task.verbatim) return {ok, missing:false, text:(ok ? '' : mistake ?? '') + task.why}
  if (!ok && task.directMiss) return {ok, missing:false, text:(mistake ?? '')+task.why}
  const label = ok ? '答对了' : task.options || task.words ? '再看判断依据'
    : n * task.answer < 0 && (!mistake || n === -task.answer) ? '检查正负方向'
    : task.answer !== 0 && (Math.abs(n * 100 - task.answer) < 1e-8 ||
      Math.abs(n - task.answer * 100) < 1e-8) ? '检查单位'
    : '核对数字和算式'
  const reason = ok ? task.why : task.explainMiss?.(n) ?? (mistake ?? '') + task.why
  return {ok, missing:false, text:label + '。' + reason}
}

/** 一道题可有几个读数。先找漏填项，全部填好后按一题批改、补考。
 * @param {Task} task @param {Mark} mark */
export function gradeQuestion(task,mark) {
  const scores = [feedback(task,mark.draft),...(task.also ?? []).map((extra,i)=>
    feedback(extra,mark.otherDrafts?.[i] ?? ''))]
  const missing = scores.findIndex(score=>score.missing)
  const index = missing>=0 ? missing : Math.max(0,scores.findIndex(score=>!score.ok))
  return {...scores[index],index}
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
        delete mark.otherDrafts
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
    return gradeQuestion(variant(pair,mark.turn),mark)
  })
  if (results.some(result => result.missing)) throw Error('还有题没填好')
  paper.marks.forEach((mark, i) => { mark.ok = results[i].ok })
  const correct = paper.marks.filter(mark => mark.ok).length
  paper.attempts.push({
    at:Date.now(), marks:structuredClone(paper.marks),
    ...(paper.questionVersion ? {questionVersion:paper.questionVersion} : {}),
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
    delete mark.otherDrafts
    mark.turn++
    mark.ok = false
  }
  paper.submitted = false
}

/** @param {Task} task @param {string} response */
export function displayAnswer(task, response) {
  if (task.words) return response.trim()
  if (task.options) return String.fromCharCode(65 + Number(response))
  const value = parseAnswer(task,response)
  const shown = answerNumber(value)
  // 批改按原值比。四位小数放不下或整数已超出安全范围时，按答卷原样回显。
  const exact = Number.isSafeInteger(Math.trunc(value)) && readAmount(shown)===value
  return (exact ? shown : response.normalize('NFKC').trim().replace(/^-/,'−')) + ' ' + task.unit
}

/** 同一题的多格答案按题干顺序列在一起。不传答卷时显示标准答案。
 * @param {Task} task @param {Mark} [mark] */
export function questionAnswer(task,mark) {
  return [task,...(task.also ?? [])].map((field,i)=>{
    const value = mark ? (i===0 ? mark.draft : mark.otherDrafts?.[i-1] ?? '') : field.words?.[field.answer] ?? String(field.answer)
    return displayAnswer(field,value)
  }).join('、')
}
