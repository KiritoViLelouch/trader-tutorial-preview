import {manuscript} from './trial-one-text.js'
import {localText,revisedLesson,revisedExam,revisedStory} from './trial-edition.js'
import {trade} from './trial-outcome.js'
import {oldSheet} from './trial-archive.js'
import {previous} from './trial-one-exam.js'
import {references} from './trial-lesson.js'
import {el} from './dom.js'
import {external} from './trial-lab.js'
import {lab} from './trial-one-lab.js'
import {evidence} from './trial-one-math.js'

function source(ctx) {
  const d = evidence[ctx.market]
  const list = el('div','stack')
  list.append(el('p','note','想核对这几个数，请打开'+d.company+'的 '+d.period+'报告。按纸上印的页码找，表里的单位是'+d.rawUnit+'。'+
    '这是当时的资料，不是今天的建议。报告在 '+d.published+' 公开。我们在 2026-12-29 核对过。'),
    external(d.report,'打开年度报告 ↗'))
  if (ctx.market==='A') list.append(external(d.notesReport,'看同一版伊利年报和后面的补充说明 ↗'))
  else list.append(external(d.filing,'查年度报告的提交日 ↗'))
  if (ctx.part===5) list.append(external(d.quoteReport,ctx.market==='A'?'去上交所查 600887 的股价 ↗':'到 AMD 报告封面查收盘价 ↗'))
  return list
}


/** @param {import('./trial-frame.js').TrialContext} ctx */
export function render(ctx) {
  const text=localText(ctx,manuscript)
  if (ctx.step==='story') return revisedStory(ctx,text,(first,second,group,unit,notes)=>
    trade(first,second,group,unit,notes,1))
  if (ctx.step==='exam') return revisedExam(ctx,text,()=>oldSheet(ctx,previous(ctx)))
  const a=ctx.market==='A'
  const reviews=[
    [['F11',1,'回看公司靠什么赚钱'],a?['A34',5,'回看模拟成交回单']:['U12',6,'回看未成交的委托']],
    [['F11',4,'回看利润表'],['F11',5,'回看经营现金流']],
    [['F11',6,'回看现金与负债']],
    [['F11',2,'回看公司靠什么留住顾客'],['F16',3,'回看怎样查证消息']],
    [['F12',1,'回看每股盈利'],['F12',5,'回看价格和倍数']]
  ]
  const body=revisedLesson(ctx,text,lab,()=>references(ctx,{source:()=>source(ctx),reviews:reviews[ctx.part-1]}))
  return body
}
