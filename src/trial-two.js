import {manuscript} from './trial-two-text.js'
import {localText,revisedLesson,revisedExam,revisedStory} from './trial-edition.js'
import {trade} from './trial-outcome.js'
import {oldSheet} from './trial-archive.js'
import {previous} from './trial-two-exam.js'
import {references,trialReview} from './trial-lesson.js'
import {el} from './dom.js'
import {claimText,labels} from './trial-two-ui.js'
import {lab,draftMenu} from './trial-two-lab.js'
import {checkClaim,later,priceChange} from './trial-two-math.js'
import {evidence} from './trial-one-math.js'

function reviewDraft(ctx) {
  const box = el('div','stack')
  const shelf = ctx.book.draft
  const draft = shelf?.versions?.[shelf.activeVersion]
  if (!draft) return box
  const decision = ctx.papers.decisions.find(item=>item.version===draft.sealed) ?? draft.simSealed
  const columns = decision?.columns ?? draft.columns
  const steps = [[1,2],[3],[4],[5,6],[]][ctx.part-1]
  if (steps.length) box.append(el('p','note',shelf.activeVersion?'第 '+shelf.activeVersion+' 版纸条':'纸盒厂样张 · 模拟数据'))
  for (const n of steps) {
    const line = el('details','trial-saved')
    line.setAttribute('name','recap')
    const needsCheck = !decision && draft.stale[n]
    line.append(el('summary','','第 '+n+' 栏 · '+labels[n-1]+(needsCheck?' · 请再看一遍':'')),
      el('p','',needsCheck?'你改过前面的条件，请回到这栏再核对一次。':columns[n-1] ?? '这一栏还没写完。'))
    box.append(line)
  }
  if (ctx.part===5 && ctx.state.lab?.finished) {
    const section = ctx.state.lab
    const data = later[ctx.market]
    const own = decision && shelf.activeVersion>0
    const row = data.series[own?decision.details.metric:2]
    const target = own ? decision.details.threshold : section.demoThreshold ?? (ctx.market==='A'?180:30)
    const outcome = checkClaim(row.after/data.divisor,target,!!(own && decision.details.rule==='le'))
    const date = data.quotes[section.laterQuote ?? 0]
    const change = date ? priceChange(evidence[ctx.market].quote.price,date.price,1) : null
    const price = change==null ? '还没查到后来的股价' : date.date+' 每股报价比当时'+(change>0?'高 ':'低 ')+Math.abs(change).toFixed(2)+' '+ctx.unit
    box.append(el('p','trial-saved',(own?'存好的第 '+decision.version+' 版':'模拟条件')+' · '+row.label+'，你原来定的是 '+target+' 亿。'+claimText(outcome)+'。'+price+'。'),
      el('p','note',data.company+' · 历史教学。'+(own && !decision.quantity?'没有买，所以没赚也没亏。':'是否成交要另查回单。')+
        '这是当时的资料，不是今天的建议。'))
    if (section.peek || decision?.previewed) box.append(el('p','note','你已经看过后来发生的事，这一次只算复习。'))
  }
  if (ctx.part===4 && decision) {
    const signed = el('p','','已经存好第 '+decision.version+' 版，计划 '+decision.quantity+' 股。'+(decision.previewed?'写这一页以前，你已经看过后来发生的事。':''))
    box.append(signed)
  }
  return box
}

function source(ctx) {
  const box = el('div','stack')
  const shelf = ctx.book.draft
  const note = ctx.papers.notes.find(item=>item.version===(shelf?.activeVersion ?? ctx.papers.notes.at(-1)?.version))
  if (note) {
    box.append(el('p','note','用的是第 '+note.version+' 版纸条。资料到 '+note.cutoff+' 为止，只用来练习当时怎么做决定。这是当时的资料，不是今天的建议。'),
      el('p','','你当时想弄清「'+note.missing+'」。'))
  } else box.append(el('p','note','还没找到原件的地方先空着。纸盒厂的数字都是编的，只用来做示范，不会写进你的纸条。'))
  box.append(trialReview(ctx,'S1',5,'回看证据纸条 →'))
  return box
}


/** @param {import('./trial-frame.js').TrialContext} ctx */
export function render(ctx) {
  const text=localText(ctx,manuscript)
  if (ctx.step==='story') return revisedStory(ctx,text,(first,second,group,unit,notes)=>
    trade(first,second,group,unit,notes,2))
  if (ctx.step==='exam') return revisedExam(ctx,text,()=>oldSheet(ctx,previous(ctx)))
  const a=ctx.market==='A'
  const reviews=[
    [['S1',2,'回到三年报表'],['F16',3,'回看原件与转发'],['F17',5,'回看事前记录']],
    [['F16',4,'回看能检验的判断'],['F8',4,'回看退出计划']],
    [['F12',5,'回看两种假设下的估价']],
    [['F7',5,'回看数量与风险'],[a?'A5':'U4',1,'回看交易单位'],['F8',3,'回看退出与成交']],
    [['F17',3,'回看结果和过程的区别'],[a?'A34':'U12',4,'回看复盘记录']]
  ]
  const body=revisedLesson(ctx,text,lab,()=>references(ctx,{source:()=>source(ctx),reviews:reviews[ctx.part-1]}))
  if (ctx.state.stage==='practice') body.append(reviewDraft(ctx))
  const drafts=draftMenu(ctx)
  if (drafts) body.append(drafts)
  return body
}
