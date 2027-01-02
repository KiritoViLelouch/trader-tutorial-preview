import {initialVersion,retryVersion} from './trial-six-edition.js'
import {question,review} from './trial-six-bank.js'
import {matches,passes} from './trial-six-math.js'

// 一条路线只有一份正在作答的草稿。交场时复制原答，避免重做覆盖第一次。
export function newRun(start,end,version=0) {
  return {start,end,n:start,version,drafts:{}}
}

export function paper(run,market) {
  /** @type {Record<number,ReturnType<typeof question>>} */
  const questions = {}
  for (let n=run.start;n<=run.end;n++) questions[n]=question(n,market,run.version)
  return questions
}

export function seal(book) {
  const {run,attempts} = book
  for (let n=run.start;n<=run.end;n++) {
    const history = attempts[n] ??= []
    history.push({version:run.version,answers:Array.from(run.drafts[n]??[],value=>value??''),marks:[]})
  }
  if (run.start!==run.end) book.submitted=run.end
  delete book.run
}


/** @typedef {{answers:string[],version:number,marks:string[],locked?:boolean}} Attempt
 * @typedef {'correct'|'wrong'|'blank'|'pending'} Outcome */

/** @param {ReturnType<typeof review>} q @param {Attempt} attempt */
function grade(q,attempt) {
  const {answers,marks,locked} = attempt
  const results = q.labels.map((_,i)=>i<q.expected.length ? matches(answers[i],q.expected[i]) : null)
  const hasText = q.checks.length>0 && Boolean(answers[q.expected.length]?.trim())
  const pending = hasText && (!locked || q.checks.some((_,i)=>!['yes','no'].includes(marks[i])))
  /** @type {Outcome} */
  let status
  if (!answers.some(value=>value?.trim())) status='blank'
  else if (hasText && !locked) status='pending'
  else if (results.includes(false) || (q.checks.length && !hasText) || marks.includes('no')) status='wrong'
  else status=pending?'pending':'correct'
  return {status,pending,matches:results}
}

export function report(book,market) {
  if (book.submitted!==24) throw Error('三场交齐后才能批改')
  const first = [0,0,0], latest = [0,0,0]
  const stars = [], pending = [], blank = []
  const rows = Array.from({length:24},(_,i)=>{
    const n = i+1
    /** @type {Attempt[]} */
    const history = book.attempts[n]
    const original = history[0], current = history.at(-1)
    const q = review(n,market,current.version)
    const initialQ = current===original ? q : review(n,market,original.version)
    const initial = grade(initialQ,original).status
    const result = grade(q,current)
    const scene = Math.floor(i/8)
    if (initial==='correct') first[scene]++
    if (result.status==='correct') latest[scene]++
    else if (q.star) stars.push(n)
    if (result.pending) pending.push(n)
    if (result.status==='blank') blank.push(n)
    return {n,q,...result,initial,answers:current.answers,marks:current.marks,locked:!!current.locked,
      retry:history.length>1,firstAnswers:original.answers,firstPrompt:initialQ.prompt}
  })
  return {rows,first,latest,stars,pending,blank,passed:passes(latest,stars.length,pending.length>0),
    corrected:latest.every(n=>n===8)}
}

// 读旧卷时也要看原答。缺卷、正在换题或交卷时中断，不能凭旧标记给 S5 放行。
export function savedReport(book,market) {
  if (book?.submitted!==24 || book.run) return null
  for (let n=1;n<=24;n++) {
    const history=book.attempts?.[n]
    if (!Array.isArray(history) || !history.length) return null
    for (const [i,item] of history.entries()) {
      const validVersion=book.edition===2 ?
        item?.version===(i===0?initialVersion:retryVersion) : [0,1].includes(item?.version)
      if (!validVersion || !Array.isArray(item.answers) ||
          !item.answers.every(value=>typeof value==='string') || !Array.isArray(item.marks)) return null
      // 新卷每题只能留一个选项或空白，不再接收旧卷的多栏答案和自评。
      if (book.edition===2 && (item.answers.length>1 || item.marks.length ||
          item.answers.some(value=>!['','A','B','C'].includes(value)))) return null
    }
  }
  return report(book,market)
}

// 自核只认交卷时已有的文字。不做关键词推断。看过样例以后不能再改勾选。
export function mark(book,market,n,index,value) {
  if (book.submitted!==24 || book.run) return false
  const item = book.attempts[n]?.at(-1)
  if (!item || item.locked) return false
  const q = review(n,market,item.version)
  if (!q.checks.length || !item.answers[q.expected.length]?.trim()) return false
  const valid = choice=>['yes','no','wait'].includes(choice)
  if (value==='lock') {
    if (!q.checks.every((_,i)=>valid(item.marks[i]))) return false
    item.locked=true
  } else {
    if (!valid(value) || !Number.isInteger(index) || !q.checks[index]) return false
    item.marks[index]=value
  }
  return true
}

export function retry(book,market,n) {
  if (book.submitted!==24 || book.run) return false
  const row = report(book,market).rows[n-1]
  if (!row || row.status==='correct' || (row.pending && !row.locked)) return false
  book.run = newRun(n,n,book.edition===2 ? retryVersion : 1-book.attempts[n].at(-1).version)
  return true
}
