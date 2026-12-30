import {questions} from './trial-three-exam.js'
import {lab as story} from './trial-three-story.js'
import {lab as receipt,purePlan} from './trial-three-receipt.js'
import {source,fold} from './trial-three-reader.js'
import {sources} from './trial-three-index.js'
import {lab as exchange} from './trial-three-exchange.js'
import {lab as shock} from './trial-three-shock.js'
import {lab as holdings} from './trial-three-holdings.js'
import {lesson,field,fill,pick} from './trial-three-reader.js'
import {lab as envelope} from './trial-three-envelope.js'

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
    review.screen = 'guess'
    review.done = review.ready = false
    ctx.book.passed = false
  }
  review.planMode = mode
  const decision = ctx.papers.decisions.at(-1)
  const snapshot = JSON.stringify([decision?.version,decision?.companyLimit,ctx.book.allocationDraft?.horizon])
  const stale = review.ready && (review.basis !== snapshot ||
    review.lab?.ticket?.version !== ctx.papers.allocations.at(-1)?.version)
  if (stale) {
    review.screen = 'lab'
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
  if (ctx.step==='exam') return lesson(ctx,{questions:questions(u)})
  if (ctx.step==='story') return lesson(ctx,{title:'下学期的钱还能留下吗？',scene:'约四分钟。每份宽基里的汽车行业和海外资产各占四分之一，互不重叠。先分好钱，再翻两条消息。只改计划，没发单，不计费用。',lab:story})
  if (ctx.part===5) {
    const pure = purePlan(ctx)
    const item = pure ? '长期现金' : '自选股'
    const a = ctx.market==='A'
    const terms = pure ? '超出目标的现金就是含费预算。' :
      '每股 10 '+u+'。'+(a ? '本例只卖完整的 100 股一手。佣金按成交额的万分之 2.5，最低 5 元。过户费 0.001%，卖方印花税 0.05%，每项四舍五入到分。' :
        '只卖整股。每笔卖费 1 美元，每股已实现盈利 1 美元，另留盈利的 10% 待核。这是模拟预留，没当成已缴税。')
    return lesson(ctx,{
      scene:'另开一张长期账，合计 10,000 '+u+'。'+item+'的目标是 20%，其余放宽基。每季末查一次，偏离至少 5 个百分点才考虑调。',
      guess:pick(5,'今天是季末，'+item+'占 24%。怎么做？',
        [pure?'立刻拿总值的 4% 买基金':'卖掉总值的 4%','这次不动',pure?'再留到 25%':'再买到 25%'],1,[
          '离目标还差 4 个百分点。现在调整会花钱，还没到约定的门槛。',
          '24% − 20% ＝ 4 个百分点。检查日到了，偏差还不够。',
          '已经偏高，再增加会离目标更远。']),
      intro:'两个百分数直接相减，差的就是百分点。先看日期，再看偏差。'+(pure?'多出的现金可以买宽基。':'卖款可用后才买宽基。'),
      lab:receipt,
      rules:fold('这张小票怎样算？',terms,'模拟宽基每份 1 '+u+'，100 份一批。先扣买费 2 '+u+'，剩余的钱只买完整批次。买不起一批就不收买费。没有其他基金费用或税。'),
      takeaway:'调完常会留下一点偏差。为了抹掉它再付一次费，可能又偏了。若急用钱或突破风险上限，随时复核。',
      practice:fill(5,'长期总值 8,000 '+u+'，其中'+item+'有 2,800 '+u+'。季末目标 30%，偏离至少 5 个百分点才考虑动。',
        '实际占比 ＝ 该项 ÷ 总值 × 100%。超出金额 ＝ 该项 − 总值 × 目标比例。',[
          field('实际占比','%',35,'分母要用长期总值 8,000。'),
          field('超过目标',u,400,'先算出 8,000 的 30%，再从 2,800 里扣掉。')],
        '2,800 ÷ 8,000 ＝ 35%。比目标高 5 个百分点，刚好到线。超出 400 '+u+'，还得查能否交易。'),
      note:'核对于 2026-12-28。复查规则和基金批次是模拟条件。实际要核对品种、账户、交易费用和税务身份。',
      reviews:[['F10',5,'把偏离的比例调回来'],...(pure?[]:a?
        [['A5',2,'佣金'],['A5',3,'过户费'],['A5',4,'卖方印花税'],['A5',5,'核对交割单'],['A34',3,'核对模拟账户']]:
        [['U4',4,'交收后什么时候能用钱']])]
    })
  }
  if (ctx.part===4) return lesson(ctx,{
    scene:'账单上只写着'+(ctx.market==='A'?'人民币':'美元')+'，翻到基金明细才发现它还买了海外资产。汇率在这里指一单位外币能换多少记账的钱。',
    guess:pick(4,'外币资产的原价没动。每单位外币原来折 2 '+u+'，现在折 1.8 '+u+'。折回来有什么变化？',
      ['少 10%','不变','多 10%'],0,[
        '100 单位原来折 200，现在折 180。少了 20，除以原来的 200 就是 10%。',
        '外币原价没动，同样的 100 单位现在只能折回 180，原来能折 200。',
        '方向反了。一单位外币能换到的本币变少了。']),
    intro:'从原来的 10,000 '+u+' 开始。宽基里有四分之一是海外非汽车资产，其余用本币计价。先翻开小票，看看哪一面的数没动。',
    lab:exchange,
    takeaway:'基金用什么钱报价，不能告诉你底下买了什么。本地公司的生意也可能受汇率影响，这里没估。',
    practice:fill(4,'海外部分原来折 1,200 '+u+'。一单位外币从折 3 '+u+' 变成折 2.7 '+u+'，资产原价没动。',
      '原折回金额 ÷ 旧汇率 × 新汇率 ＝ 新折回金额。',[
        field('现在折回',u,1080,'先除以 3 还原外币数量，再乘 2.7。'),
        field('比原来少',u,120,'用旧金额减新金额，填正数。')],
      '1,200 ÷ 3 ＝ 400 个外币单位。400 × 2.7 ＝ 1,080，少了 120 '+u+'。'),
    note:'上交所跨境基金教材，汇率风险一段，2026-12-28 核对。假设没有抵消汇率变化的安排。这里只做账面换算，不涉及换汇或投资资格。',
    sources:[source('上交所跨境基金教材',sources[4][0])],
    reviews:ctx.market==='U' ? [['U1',4,'看清换算方向']] : []
  })
  if (ctx.part===3) return lesson(ctx,{
    scene:'假如账户少了超过 1,500 '+u+'，你就会睡不着。把两份分配单放在一起，哪一份先越过这条线？',
    guess:pick(3,'两份各有 6,000 '+u+' 在股市。一份全买宽基，另一份宽基 4,000、自选汽车股 2,000。所有股票同跌 20%，谁少亏？',
      ['全宽基少亏','两份一样','混合的少亏'],1,[
        '这次连其他行业也跌了同样的幅度。分散到多个行业，仍要承受市场一起跌的损失。',
        '两份都少 6,000 × 20% ＝ 1,200 '+u+'。换成只有汽车行业出事，结果还会一样吗？',
        '混合的也有 6,000 在股市，没有多留现金。']),
    intro:'给自己定一条能接受的损失线。两则消息分开试，每笔损失都用受影响的钱乘跌幅。',
    lab:shock,
    takeaway:'两次都没超线，也只能说明在这两种假设下能承受。真实跌幅可能更大。',
    practice:fill(3,'股市里一共 5,000 '+u+'，其中 1,800 '+u+' 跟汽车行业有关。两次分开试，分别少多少？',
      '损失 ＝ 这一次受影响的钱 × 跌幅。只填少掉的金额。',[
        field('所有股票跌 15%',u,750,'齐跌要用全部入市的 5,000。'),
        field('仅汽车行业跌 30%',u,540,'只有 1,800 受影响，从原账出发。')],
      '5,000 × 15% ＝ 750。另一次是 1,800 × 30% ＝ 540。两次损失不能相加。'),
    note:'模拟冲击只用来比较分法，没有估计发生的概率。基础资料核对于 2026-12-28。',
    reviews:[['F7',1,'能承担多少损失'],['F9',1,'分散能避开什么风险']]
  })
  if (ctx.part===2) return lesson(ctx,{
    scene:'整车厂少下单了。你手里一只基金、五家零件厂，六行明细里有多少钱会被这条消息碰到？',
    guess:pick(2,'4,000 '+u+' 的基金里，四分之一投在汽车零件上。另有 2,000 '+u+' 直接买了同一行业。合起来是多少？',
      ['2,000 '+u,'6,000 '+u,'3,000 '+u],2,[
        '这里只算了自己买的五家。基金里还有四分之一也靠汽车订单。',
        '基金里其他行业也被你算进来了。只拿出与汽车有关的那一份。',
        '基金里有 4,000 × 25% ＝ 1,000，再加上自己买的 2,000，一共 3,000。']),
    intro:'宽基跟踪很多行业的指数，行业基金集中在一行。点开基金，看看它替你买了什么。再把靠同一批订单的钱排在一起。',
    lab:holdings,
    takeaway:'六行明细也可能都靠同一批订单。只投指数，也要看看指数里有哪些行业。',
    practice:fill(2,'宽基 5,000 '+u+'，同一行业占 12%。你还单买了这一行的股票 900 '+u+'。',
      '相连金额 ＝ 基金金额 × 行业比例 ＋ 直接买的同业股票市值。',[
        field('同一行业合计',u,1500,'基金只取 12%，再加直接持有的部分。')],'5,000 × 12% ＝ 600。加上单买的 900，合计 1,500 '+u+'。'),
    note:'供货关系和比例都是模拟数据。只有同一时点的持仓清单才能这样合并。资料核对于 2026-12-28。',
    reviews:[['F9',4,'看几笔钱会不会一起受影响']]
  })
  return lesson(ctx,{
    recall:fill(1,'一家最多用 2,000 '+u+'。给所有自选股一共留了 1,500 '+u+'，已有股票占了 900 '+u+'。新的一家连费用最多还能用多少？',
      '总额度减去已用的，再跟单家上限比，取较小的。',[field('还能用',u,600,'先扣掉已有的 900，再看单家上限。')],
      '1,500 − 900 ＝ 600，低于单家上限。'),
    scene:'手里有 10,000 '+u+'，两年后要交学费 2,500 '+u+'，另留 1,500 '+u+' 应急。先把不能耽误的钱分出去。',
    guess:pick(1,'自己挑股票只用 1,500 '+u+'，占剩下长期钱的多少？',['15%','25%','40%'],1,[
      '除以 10,000 得到的是占全部钱的比例。先拿开学费和应急款。',
      '10,000 − 2,500 − 1,500 ＝ 6,000。拿 1,500 除以 6,000，正好四分之一。',
      '4,000 占全部的 40%，那是两笔留款。题目问的是自己挑股票的钱。']),
    intro:'这次约好，三年内一定要用的都留在手边。先试三种分法，再把一笔支出提前，看还够不够。',
    lab:(session,complete)=>envelope(session,ready=>{
      if (ready) syncReview(session)
      complete(ready)
    }),
    takeaway:'有用途的钱要单独留出来，即使都放在同一个账户里。给自选股的额度可以是零。',
    practice:fill(1,'换个家庭。总共 8,000 '+u+'，两年内要用 3,000 '+u+'，另留 1,000 '+u+' 应急。自己挑股票用了 800 '+u+'。',
      '占比 ＝ 自选金额 ÷ 对应的钱 × 100%。填百分号前的数。',[
        field('占全部','%',10,'全部用 8,000 作分母。'),
        field('占长期','%',20,'长期钱要减去两笔留款。')], '800 ÷ 8,000 ＝ 10%。拿开留款后，800 ÷ 4,000 ＝ 20%。'),
    note:'三年是练习条件。这里只分金额，不假定任意金额都能成交。基础资料核对于 2026-12-28。',
    reviews:[['F1',2,'先留应急款'],['F7',2,'分清比例的分母'],['F10',5,'用钱时间变了怎么办']]
  })
}
