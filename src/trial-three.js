import {manuscript} from './trial-three-text.js'
import {oldQuestions} from './trial-old-questions.js'
import {outcome} from './trial-three-outcome.js'
import {questions} from './trial-three-exam.js'
import {lab as receipt,purePlan} from './trial-three-receipt.js'
import {source,fold} from './trial-three-reader.js'
import {sources} from './trial-three-index.js'
import {lab as exchange} from './trial-three-exchange.js'
import {lab as shock} from './trial-three-shock.js'
import {lab as holdings} from './trial-three-holdings.js'
import {lab as envelope} from './trial-three-envelope.js'
// 旧卷离线核算也会载入这里，避免在 Node 里初始化浏览器存档。
const edition=typeof document==='undefined' ? null : await import('./trial-edition.js')
const lesson=(ctx,text,content)=>edition.activity(ctx,text,content,fold)


// 改成只留现金和指数时，题目、示范和草稿一起切换。
// 历史分配单只追加。切回旧草稿须核对当前单家上限及最新版本。
/** @param {import('./trial-frame.js').TrialContext} ctx */
export function syncReview(ctx) {
  const review = ctx.book.sections[5]
  if (!review) return
  const mode = purePlan(ctx) ? 'index' : 'mixed'
  const old = review.planMode ?? (review.lab?.ticket?.pure === true ? 'index' : 'mixed')
  if (mode !== old) {
    const drafts = review.drafts ??= {}
    if (review.lab) drafts[old] = review.lab
    review.lab = drafts[mode] ?? {}
    delete drafts[mode]
    delete review.guess
    delete review.practice
    review.stage = review.screen = 'guess'
    delete review.exercise
    review.done = review.ready = false
    ctx.book.passed = false
  }
  review.planMode = mode
  const decision = ctx.papers.decisions.at(-1)
  const snapshot = JSON.stringify([decision?.version,decision?.companyLimit,ctx.book.allocationDraft?.horizon])
  const stale = review.ready && (review.basis !== snapshot ||
    review.lab?.ticket?.version !== ctx.papers.allocations.at(-1)?.version)
  if (stale) {
    review.stage = review.screen = 'lab'
    review.done = review.ready = false
    ctx.book.passed = false
  }
  review.basis = snapshot
  // 书签在本节渲染前已写入。若须重核，立即保存，避免离开后目录仍读到旧标记。
  if (stale || mode !== old) ctx.save()
}

/** @param {import('./trial-frame.js').TrialContext} ctx */
export function render(ctx) {
  syncReview(ctx)
  const {unit:u} = ctx
  const text=edition.localText(ctx,manuscript)
  if (ctx.step==='exam') return edition.revisedExam(ctx,text,()=>oldQuestions(ctx,questions(u)))
  if (ctx.step==='story') return edition.revisedStory(ctx,text,outcome)
  if (ctx.part===5) {
    const pure = purePlan(ctx)
    if (pure) text.parts[4].scene=text.parts[4].scene.replace('自己挑的股票','留着的现金')
    const a = ctx.market==='A'
    const terms = pure ? '超出目标的现金就是含费预算。' :
      '每股 10 '+u+'。'+(a ? '本例只卖完整的 100 股一手。佣金按成交额的万分之 2.5，最低 5 元。过户费 0.001%，卖方印花税 0.05%，每项四舍五入到分。' :
        '只卖整股。每笔卖费 1 美元，每股已实现盈利 1 美元，另留盈利的 10% 待核。这是模拟预留，没当成已缴税。')
    return lesson(ctx,text,{
      lab:receipt,
      rules:fold('这张小票怎样算？',terms,'模拟宽基每份 1 '+u+'，100 份一批。先扣买费 2 '+u+'，剩余的钱只买完整批次。买不起一批就不收买费。没有其他基金费用或税。'),
      note:'核对于 2026-12-28。复查规则和基金批次是模拟条件。实际要核对品种、账户、交易费用和税务身份。',
      reviews:[['F10',5,'把偏离的比例调回来'],...(pure?[]:a?
          [['A5',2,'佣金'],['A5',3,'过户费'],['A5',4,'卖方印花税'],['A5',5,'核对交割单'],['A34',3,'核对模拟账户']]:
          [['U4',4,'交收后什么时候能用钱']])]
    })
  }
  if (ctx.part===4) return lesson(ctx,text,{
    lab:exchange,
    note:'上交所跨境基金教材，汇率风险一段，2026-12-28 核对。假设没有抵消汇率变化的安排。这里只做账面换算，不涉及换汇或投资资格。',
    sources:[source('上交所跨境基金教材',sources[4][0])],
    reviews:ctx.market==='U' ? [['U1',4,'看清换算方向']] : []
  })
  if (ctx.part===3) return lesson(ctx,text,{
    lab:shock,
    note:'模拟冲击只用来比较分法，没有估计发生的概率。基础资料核对于 2026-12-28。',
    reviews:[['F7',1,'能承担多少损失'],['F9',1,'分散能避开什么风险']]
  })
  if (ctx.part===2) return lesson(ctx,text,{
    lab:holdings,
    note:'供货关系和比例都是模拟数据。只有同一时点的持仓清单才能这样合并。资料核对于 2026-12-28。',
    reviews:[['F9',4,'看几笔钱会不会一起受影响']]
  })
  return lesson(ctx,text,{
    lab:(session,complete)=>envelope(session,ready=>{
      if (ready) syncReview(session)
      complete(ready)
    }),
    note:'三年是练习条件。这里只分金额，不假定任意金额都能成交。基础资料核对于 2026-12-28。',
    reviews:[['F1',2,'先留应急款'],['F7',2,'分清比例的分母'],['F10',5,'用钱时间变了怎么办']]
  })
}
