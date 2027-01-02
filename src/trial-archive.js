import {el} from './dom.js'

export function oldSheet(ctx,{questions,reflections}) {
  const {state}=ctx
  const sheets=[...state.history ?? [],state.sheet].filter(sheet=>sheet?.marks?.length)
  if (!sheets.length) return null
  const box=el('details','s-archive')
  box.append(el('summary','','回看旧卷'))
  for (const [index,sheet] of sheets.entries()) {
    const score=sheet.marks.filter(mark=>mark.history?.some(answer=>answer.ok)).length
    box.append(el('h3','','第 '+(index+1)+' 份 · 答对 '+score+' / '+questions.length))
    sheet.marks.forEach((mark,i)=>{
      const history=mark.history?.slice() ?? []
      if (!mark.checked && mark.draft!=='') history.push({...mark,answer:mark.draft})
      if (!history.length) history.push({turn:0})
      for (const entry of history) {
        const task=questions[i][entry.turn%questions[i].length]
        box.append(el('p','',task.prompt))
        if (task.hint) box.append(el('p','note',task.hint))
        for (const extra of task.also ?? []) {
          box.append(el('p','',extra.prompt))
          if (extra.hint) box.append(el('p','note',extra.hint))
        }
        if (task.options) box.append(el('p','note',task.options.join(' / ')))
        if (entry.answer==null) continue
        const value=[task.options?.[entry.answer] ?? entry.answer,...entry.otherDrafts ?? []].join('、')
        box.append(el('p','','你的答案　'+value))
        if (entry.ok!=null) box.append(el('p','note',(entry.ok?'答对了。':'答错了。')+task.why))
      }
    })
    for (const row of [...sheet.earlier ?? [],sheet]) {
      const task=reflections[(row.turn ?? 0)%reflections.length]
      if (!row.text) continue
      box.append(el('p','',task.prompt),el('p','',row.text))
      if (row===sheet && !row.committed) continue
      box.append(el('p','note',task.example))
      task.criteria.forEach((line,j)=>box.append(el('p','note',(row.checked?.[j]?'已勾选　':'未勾选　')+line)))
    }
  }
  return box
}

// 这里读的是当时保存的作品。不要拿今天的草稿、样张或最新一份资料重算旧版本。
export function previousWork({id,part,papers,unit}) {
  let title,records
  if (id==='S1' && part===5) {
    title='我交过的五行纸条'
    records=papers.notes
  } else if (id==='S2' && part===4) {
    title='我存好的决定'
    records=papers.decisions
  } else if (id==='S3' && part===5) {
    title='我存好的分钱单'
    records=papers.allocations
  } else return null
  if (!records.length) return null
  const box=el('details','s-archive s-saved-work')
  box.append(el('summary','','回看'+title))
  const money=value=>value.toLocaleString('zh-CN',{maximumFractionDigits:2})+' '+unit
  for (const paper of [...records].reverse()) {
    const page=el('details')
    page.append(el('summary','','第 '+paper.version+' 版'))
    if (id==='S1') {
      page.append(el('p','note','资料截至 '+paper.cutoff))
      paper.rows.forEach((line,i)=>{
        page.append(el('h4','','第 '+(i+1)+' 行'),el('p','',line.fact),
          el('p','note',[line.source,line.period,line.unit].filter(Boolean).join(' · ')),
          el('p','',line.calculation),el('p','',line.missing))
      })
      page.append(el('h4','','我写下的理由和还要查的事'),el('p','',paper.assumption),el('p','',paper.missing))
    } else if (id==='S2') {
      page.append(el('p','note','用的是第 '+paper.noteVersion+' 版纸条。存好的时间：'+paper.sealedAt))
      paper.columns.forEach((text,i)=>page.append(el('h4','','第 '+(i+1)+' 栏'),el('p','',text)))
    } else {
      const d=paper.details
      const entries=[
        ['手上一共有',paper.total],['学费和应急的钱',paper.reserve],['另外留下的现金',paper.cash],
        ['指数基金',paper.funds],['自己挑的股票',paper.stocks],['还可以给自己挑的股票',paper.remaining],
        ['和汽车行业有关的钱',d?.industry],['外国公司那一份',d?.foreign],
        ['一次最多能亏',d?.lossLimit],['费用最多花多少',d?.maxCost]
      ]
      for (const [label,value] of entries) {
        if (Number.isFinite(value)) page.append(el('p','',label+'　'+money(value)))
      }
      if (d?.earliest) page.append(el('p','','最早用钱的日子　'+d.earliest))
      for (const risk of d?.shocks ?? []) page.append(el('p','',risk.event+'，少 '+money(risk.loss)))
      page.append(el('p','',paper.review+'，至少偏 '+paper.threshold+' 个百分点才调。'))
      if (d?.nextDate) page.append(el('p','','下次看账的日子　'+d.nextDate))
    }
    box.append(page)
  }
  return box
}
