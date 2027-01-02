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
    const terms = pure ? '先留够你打算留下的现金。多出来的钱才可以用来买基金，买入费用也要从这里出。' :
      '每股 10 '+u+'。'+(a ? '这次只能一手一手卖，一手 100 股。券商收的手续费叫佣金，按卖出金额的万分之 2.5 算，最少 5 元。股票换到别人名下要交过户费，按卖出金额的 0.001% 算。卖股票的人还要交印花税，按卖出金额的 0.05% 算。每一项都四舍五入到分。' :
        '这次只卖整股。每卖一笔要付 1 美元费用。卖掉的股票每股赚了 1 美元。先把赚到的钱留出 10%，等查清楚再用。这是练习里先留的钱，不能算已经交过的税。')
    return lesson(ctx,text,{
      lab:receipt,
      rules:fold('这张小票上的钱是怎么算的？',terms,'这只模拟基金跟着很多行业的股票一起走，叫宽基指数基金。每份 1 '+u+'，每批 100 份。先留 2 '+u+' 付买入费用。剩下的钱够买几批就买几批。连一批都买不起，就不收买入费用。这里没有其他基金费用或税。'),
      note:'真要买卖，先查自己买的是什么、用哪个账户、要付多少费用，还要查自己按哪种身份交税。什么时候再检查、基金一次买多少份，都是练习里定的。我们在 2026-12-28 核对过资料。',
      reviews:[['F10',5,'把偏离的比例调回来'],...(pure?[]:a?
          [['A5',2,'佣金'],['A5',3,'过户费'],['A5',4,'卖方印花税'],['A5',5,'核对交割单'],['A34',3,'核对模拟账户']]:
          [['U4',4,'交收后什么时候能用钱']])]
    })
  }
  if (ctx.part===4) return lesson(ctx,text,{
    lab:exchange,
    note:'你只要把账上的钱换个单位算一遍。这里假设没有另外做安排来抵消汇率的变化。练习不涉及真的换钱，也不判断你有没有资格投资。想知道汇率变了有什么风险，请看上交所跨境基金教材里讲汇率风险的那一段。我们在 2026-12-28 核对过。',
    sources:[source('上交所跨境基金教材',sources[4][0])],
    reviews:ctx.market==='U' ? [['U1',4,'看清换算方向']] : []
  })
  if (ctx.part===3) return lesson(ctx,text,{
    lab:shock,
    note:'试着让几笔钱一起跌，看看哪种分法让你亏得更多。这里没有估计这种事有多大可能发生。我们在 2026-12-28 核对过基础资料。',
    reviews:[['F7',1,'能承担多少损失'],['F9',1,'分散能避开什么风险']]
  })
  if (ctx.part===2) return lesson(ctx,text,{
    lab:holdings,
    note:'先看清单上写的是哪一天、哪个时候。只有同一时刻手里有的股票和基金，才能像这样合起来算。谁给谁供货、各占多少，都是模拟数据。我们在 2026-12-28 核对过资料。',
    reviews:[['F9',4,'看几笔钱会不会一起受影响']]
  })
  return lesson(ctx,text,{
    lab:(session,complete)=>envelope(session,ready=>{
      if (ready) syncReview(session)
      complete(ready)
    }),
    note:'先分好每笔钱要留多少。真要买时，还得看这些钱够不够买。这里说的三年是练习里定的。我们在 2026-12-28 核对过基础资料。',
    reviews:[['F1',2,'先留应急款'],['F7',2,'分清比例的分母'],['F10',5,'用钱时间变了怎么办']]
  })
}
