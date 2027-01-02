import {manuscript} from './trial-six-text.js'

// 0、1 留给原有填数卷。每份交卷记录单独保存题面版号。
export const initialVersion=2
export const retryVersion=3
const items=manuscript.parts.flatMap(part=>part.items)
const byMarket=Object.fromEntries(['A','U'].map(m=>[m,items.filter(q=>!q.market || q.market===m)]))

export function itemFor(n,market,version) {
  const item=byMarket[market][n-1]
  const task=version===initialVersion?item.first:item.retry
  const currency=s=>s.replaceAll('{元}',market==='A'?'元':'美元')
  return {prompt:currency(task.prompt),options:task.options.map(currency),feedback:task.feedback.map(currency),
    star:item.key,expected:String.fromCharCode(65+task.answer)}
}

export function scoreMessage({latest,passed,stars}) {
  const total=latest.reduce((a,b)=>a+b,0)
  const low=latest.findIndex(n=>n<6)
  const [index,values]=passed ? [1,[total]] : stars.length ? [2,[total,stars.length]] :
    total<20 ? [3,[total,20-total]] : [4,[low+1,latest[low]]]
  let cursor=0
  return manuscript.messages[index].replaceAll('〔几〕',()=>String(values[cursor++]))
}

export function beginEdition(book) {
  if (book.edition===2) return
  if (book.run || book.submitted || book.passed || Object.keys(book.attempts ?? {}).length) {
    book.previousPaper={submitted:book.submitted,attempts:book.attempts,run:book.run,passed:book.passed,
      sections:structuredClone(book.sections),story:book.story,view:book.view}
  }
  // 历史答卷原封不动放在 previousPaper，旧的复习选项不带进新练习。
  for (const section of Object.values(book.sections ?? {})) {
    if (section && typeof section==='object') delete section.practice
  }
  Object.assign(book,{edition:2,submitted:0,attempts:{},view:{}})
  delete book.run
  delete book.story
}
