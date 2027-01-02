import {manuscript} from './trial-five-text.js'
import {localText,revisedLesson,revisedExam,revisedStory} from './trial-edition.js'
import {oldQuestions} from './trial-old-questions.js'
import {outcome} from './trial-five-outcome.js'
import {el,button} from './dom.js'
import {weekly} from './trial-five-weekly.js'
import {audit,monthReview} from './trial-five-math.js'
import {activeLedger} from './trial-five-ledger.js'
import {demo as lab1} from './trial-five-demo-one.js'
import {demo as lab2} from './trial-five-demo-two.js'
import {demo as lab3} from './trial-five-demo-three.js'
import {demo as lab4} from './trial-five-demo-four.js'
import {demo as lab5} from './trial-five-coins.js'
import {demo as lab6} from './trial-five-check.js'

const labs = [lab1,lab2,lab3,lab4,lab5,lab6]

/** @typedef {import('./trial-frame.js').TrialContext} Context */
/** @typedef {import('./trial-five-quiz.js').Question} Question */

/** @returns {Question} */
function pick(prompt,options,answer,why,wrong) {
  return {prompt,options,answer,why,wrong}
}

/** @returns {Question} */
function amount(prompt,hint,answer,why,problem) {
  return {prompt,hint,answer,why,wrong:[problem]}
}

function references(refs,part) {
  const section = el('details','s5-references')
  section.append(el('summary','','这些话从哪里来'),el('p','note',
    '记自己的账时，请先看练习里怎么定。每周五查价格、每笔收多少固定费用、做到哪一步才过关，都是这堂课的约定。想复习，可以点下面的课。我们在 2026-12-28 至 29 核对过共同基础和市场练习。'))
  section.addEventListener('toggle',async()=>{
    const {revisit} = await import('./revisit.js')
    for (const [id,n,label] of refs) section.append(revisit({id,part:n,label},'回到 S5 第 '+part+' 节'))
  },{once:true})
  return section
}

/** @param {Context} ctx */
function ledgerLink(ctx) {
  const active = activeLedger(ctx.papers,ctx.market)
  const wrap = el('div','s5-book')
  const status = active?'你已经记了 '+active.weeks+' 周，核对了 '+active.months+' 个月的账。':
    ctx.papers.ledgers.length?'请用保存的副本把这台设备上的账找回来。':'你还没有开始记自己的账。'
  wrap.append(button(active?'接着记自己的账':'开始记自己的账，或用副本找回原来的账',()=>{
    ctx.book.weeklyOpen = true
    ctx.save()
    if (ctx.part===1) ctx.redraw()
    else location.hash='trial/S5/1'
  },'text-link'),el('small','note',status+(ctx.book.sections[3]?.practiced?'你已经用模拟日期练过了。':'你还没有用模拟日期练过。')))
  const review = audit(active)
  wrap.append(el('small','note',review.ok && ctx.book.recovered?'你记的账和找回账本的练习都过关了。请到小考里再查一遍其他条件。':'要过关，请记满三个月的账，再练一次换手机找回账本。现在也可以先读下一章。'))
  return wrap
}

function exam(unit) {
  const priced = (p,q)=>pick('周五签下周单。这周收盘 '+p+'，下周收盘 '+q+'。按哪个价格核？',
    [p+' '+unit,q+' '+unit],1,'核签字后约定的收盘。',['签字时已经知道这个价格。',''])
  const rest = (cash,fee,answer)=>amount('本金 '+cash+'，基金单价 10，百份一批，买费 '+fee+'。尽量买入后余多少？',
    '先减费，除以一批价款，舍去小数。余款＝本金−买入价款−费，填'+unit+'。',answer,
    '每批 1,000，扣掉整批价款和费用，还剩 '+answer+' '+unit+'。','先留出买费，再查整批数。')
  const diff = (cash,price,base,answer)=>amount('现金 '+cash+'，100 股每股 '+price+'，基准 '+base+'。无其他项，差多少？',
    '本人总值减基准，落后填负数。单位为'+unit+'。',answer,
    '本人合计 '+(cash+100*price)+'，减去 '+base+' 得 '+answer+'。','核数量和方向。先算本人的钱，再减基准。')
  const coin = n=>amount('抛 12 次，'+n+' 次正面。正面加 10，反面减 10，净变化是多少？',
    '净变化＝10 ×（正面数−反面数）。减少填负数，单位为'+unit+'。',10*(2*n-12),
    '反面 '+(12-n)+' 次，净变化 '+10*(2*n-12)+' '+unit+'。','反面也要算，先从总次数里减去正面次数。')
  /** @type {Question[]} */
  const questions = [
    {...priced(8,9),retry:priced(12,11)},
    {...rest('4,010',2,8),retry:rest('5,020',3,17)},
    {...diff(500,12,'1,800',-100),retry:diff(600,13,'1,850',50)},
    {...pick('漏了两周，今天已补齐价格。原来两周怎么标？',['算按时','留补记'],1,
      '能补价格，不能补出当时的决定。',['还原行情不能改变到场日期。','']),
      retry:amount('10 周里漏了 1 周，后来已补价。其余按时，按时到场几周？',
        '总周数减漏周数，填整数周。',9,'10 − 1 ＝ 9。','漏周不计入按时。')},
    {...coin(7),retry:coin(4)},
    {prompt:'13 周全到，净赚 300，却有一次借钱。现在能新增多少？接下来怎么处理？',answer:0,
      selfPrompt:'先写金额和处理顺序，再逐项自查',
      self:['明确写了新增为零','找出借钱的那一周，保留记录并说明原因','回模拟写新规，重新检查完整三个月'],
      why:'借钱是重大破例，盈利不能抵。',wrong:['先停、查清、重练。回看第 6 节的暂停条件。'],
      retry:{prompt:'13 周照做 12 周，亏 100，无重大破例，其余条件齐。下一步有哪些选择？',answer:0,
        self:['写出可以检查含费预算','即使符合条件也可选择零，继续模拟'],
        why:'先看执行，亏损本身不抹去按计划做的记录。',wrong:['能查预算不等于必须投入。']}}
  ]
  return questions.map((q,i)=>({...q,part:i+1}))
}

/** @param {Context} ctx */
export function render(ctx) {
  const {part,book,market,unit}=ctx
  if (part===1 && (book.weeklyOpen||book.reviewWeek)) return weekly(ctx)
  const text=localText(ctx,manuscript)
  const active=activeLedger(ctx.papers,market)
  const review=audit(active)
  const {period,end}=monthReview(active)
  const examState=book.sections.exam
  const requirement=()=>!!(book.recovered && review.ok && period && examState?.period===period && examState.closingPassed)
  if (ctx.step==='story') return revisedStory(ctx,text,outcome,requirement)
  if (ctx.step==='exam') {
    const root=revisedExam(ctx,text,()=>oldQuestions(ctx,exam(unit)),requirement)
    if (examState.current?.items.filter(row=>row?.at(-1)?.ok).length===6) {
      root.append(el('p','note','你的账记了 '+review.months+' 个月。可以练习的 '+review.weeks+' 周里，你有 '+review.kept+' 周照着做了。'))
      if (!review.ok) root.append(el('p','note','要记满三个月，至少练习 12 周，九成以上照着做。还要查清每笔差额，没有大的破例，也没有亏到该停手的那条线。'))
      if (!book.recovered) root.append(el('p','note','请到第 4 节练一次换手机，把账拿回来。'))
      if (review.ok && end && book.recovered) {
        const show=cents=>(cents/100).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2})+' '+unit
        root.append(el('p','','第 '+end.week+' 周，你的账有 '+show(end.own.totalCents)+'，只买基金的账有 '+show(end.base.totalCents)+'。你的账比它'+(end.diffCents<0?'少了 ':'多了 ')+show(Math.abs(end.diffCents))+'。'))
        if (!requirement()) root.append(button('我核对过了，记下这次的结果',()=>{
          examState.period=period
          examState.closingPassed=true
          ctx.save()
          ctx.redraw()
        },'button-primary'))
      }
    }
    root.append(ledgerLink(ctx))
    return root
  }
  const a=market==='A'
  const graduation=a?'A34':'U12'
  const refs=[
    [['F16',4,'事前记录'],[graduation,2,'签单和回单']],
    [[a?'A5':'U4',1,'买卖单位与费用'],[graduation,2,'能不能成交']],
    [[graduation,a?5:6,'从流水核账'],[a?'A26':'U8',1,'分红和股数']],
    [['F16',4,'保留事前记录']],
    [['F17',4,'偶然和挑选记录']],
    [['F17',6,'执行记录和研究局限'],[graduation,6,'实际尝试前的复核']]
  ]
  const body=revisedLesson(ctx,text,labs[part-1],()=>references(refs[part-1],part),requirement)
  body.classList.add('s5-course')
  body.append(ledgerLink(ctx))
  return body
}
