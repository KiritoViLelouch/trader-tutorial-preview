import {el} from './dom.js'
import {review} from './trial-six-bank.js'
import {savedReport} from './trial-six-state.js'

export function oldPaper(ctx) {
  const {previousPaper:old}=ctx.book
  const box=el('details','s-archive')
  box.append(el('summary','','回看旧卷和原来的成绩'))
  // 早期卷面没有单独记版号。只在回看时按原版显示，绝不据此给新卷放行。
  const attempts=Object.fromEntries(Object.entries(old.attempts ?? {}).map(([n,history])=>[
    n,Array.isArray(history) ? history.map(entry=>({
      ...entry,version:entry?.version ?? 0,marks:entry?.marks ?? []
    })) : []
  ]))
  const score=savedReport({...old,attempts,run:undefined},ctx.market)
  if (score) {
    const sum=values=>values.reduce((a,b)=>a+b,0)
    box.append(el('p','','初次 '+sum(score.first)+' / 24，最近 '+sum(score.latest)+' / 24。'+(score.passed?'通过了。':'还没通过。')),
      el('p','note','三场分别答对 '+score.latest.join('、')+' 道。'))
  } else box.append(el('p','note','旧卷已交 '+(old.submitted ?? 0)+' 题。'))
  for (let n=1;n<=24;n++) {
    const history=[...attempts[n] ?? []]
    if (old.run?.drafts?.[n]) history.push({version:old.run.version,answers:old.run.drafts[n],draft:true})
    for (const [i,entry] of history.entries()) {
      if (![0,1].includes(entry.version ?? 0) || !Array.isArray(entry.answers)) {
        box.append(el('p','note','旧卷第 '+n+' 题的记录不完整。请用原设备上的副本核对。'))
        continue
      }
      const q=review(n,ctx.market,entry.version ?? 0)
      const row=el('details')
      row.append(el('summary','','第 '+n+' 题'+(entry.draft?'（草稿）':i?'（补考）':'')),el('p','',q.prompt))
      q.options?.forEach((label,j)=>row.append(el('p','',String.fromCharCode(65+j)+'　'+label)))
      q.labels.forEach((label,j)=>row.append(el('p','',label+'　'+(entry.answers[j] || '未答')+q.units[j])))
      if (score && !entry.draft) {
        row.append(el('p','note',q.reason))
        if (q.full) row.append(el('p','note',q.full))
        q.checks.forEach((line,j)=>row.append(el('p','note',(({yes:'已写到',no:'没写到'})[entry.marks[j]] ?? '还没核对')+'　'+line)))
      }
      box.append(row)
    }
  }
  return box
}
