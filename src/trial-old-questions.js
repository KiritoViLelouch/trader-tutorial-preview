import {el} from './dom.js'

// 原卷 S3、S4 按题保存 original 和 retry，S5 换题时把原答放到 examHistory。
export function oldQuestions({state,id},questions) {
  if (!state.exam) return null
  const five=id==='S5'
  const box=el('details','s-archive')
  box.append(el('summary','','回看旧卷'))
  let count=0
  questions.forEach((pair,i)=>{
    const item=(Array.isArray(state.exam)?state.exam:state.exam.items)?.[i]
    const attempts=five ? [...state.examHistory ?? []].filter(a=>a.number===i+1).concat(state.exam.answers?.[i]) :
      [item?.original,item?.retry]
    if (attempts.some(a=>a?.ok || a?.correct)) count++
    attempts.forEach((a,index)=>{
      if (!a && index) return
      const q=five ? (a?.alternate?pair.retry:pair):pair[index]
      box.append(el('p','',q.prompt))
      if (q.hint) box.append(el('p','note',q.hint))
      if (q.options) box.append(el('p','note',q.options.join(' / ')))
      if (!a) return
      const ok=five?a.correct:a.ok
      const chosen=five?a.pick:a.choice ?? a.draftChoice
      if (q.fields) {
        // S4 当时只记每栏的对错。错答不能拿标准答案或 0 来补。
        q.fields.forEach(({label,value,unit,error},j)=>{
          const right=a.marks?.[j]
          const saved=right ? value : a.draft?.[j]
          const response=saved!=null ? saved+unit : right===false?'原卷没有保存你填的数':'未填'
          box.append(el('p','',label+'　'+response))
          if (right===false) box.append(el('p','note',error))
        })
      } else {
        const value=q.options?.[chosen] ?? a.draft
        if (value!=null && value!=='') box.append(el('p','','你的答案　'+value))
      }
      for (const [j,line] of (q.self ?? q.checks ?? []).entries()) {
        box.append(el('p','note',((a.selfChecks ?? a.checks)?.[j]?'已勾选　':'未勾选　')+line))
      }
      if (ok!=null) box.append(el('p','note',(ok?'答对了。':'答错了。')+
        (q.feedback?.[chosen] ?? (!ok && q.wrong?.[chosen ?? 0] || q.why))))
    })
  })
  box.append(el('p','','答对 '+count+' / '+questions.length))
  if (five) {
    const previous=[...state.closingHistory ?? [],state.closing?.answers?.[0]]
    for (const item of previous) {
      if (!item?.draft) continue
      box.append(el('h3','','旧卷里的月账复核'),el('p','',item.draft))
      if (item.selfChecks) box.append(el('p','note','当时逐项核过的有 '+item.selfChecks.filter(Boolean).length+' 项，共 3 项。'))
    }
  }
  return box
}
