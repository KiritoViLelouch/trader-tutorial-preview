import {el,button,link,disclosure} from './dom.js'
import {trials} from './trial-catalog.js'
import {open} from './trial-five-index.js'
import {weekly} from './trial-five-weekly.js'
import {quiz} from './trial-five-quiz.js'
import {audit} from './trial-five-math.js'
import {activeLedger} from './trial-five-ledger.js'
import {demo as lab1} from './trial-five-demo-one.js'
import {demo as lab2} from './trial-five-demo-two.js'
import {demo as lab3} from './trial-five-demo-three.js'
import {demo as lab4} from './trial-five-demo-four.js'
import {demo as lab5} from './trial-five-coins.js'
import {demo as lab6} from './trial-five-check.js'
import {demo as lab7} from './trial-five-story.js'

const labs = [lab1,lab2,lab3,lab4,lab5,lab6,lab7]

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

function lesson(part,market,unit) {
  const a = market==='A'
  const venue = a?'当地交易日的普通日线收盘':'美东当地日期的常规盘收盘（Close 或 Close/Last）'
  const graduation = a?'A34':'U12'
  switch (part) {
    case 1: return {
      goal:'给下周留一张事前单，连决定等待也写明理由。',
      scene:'周五收盘了。朋友说，下周涨完，再写自己这周本来想买什么。',
      guess:pick('今天签的模拟单，按哪个价结？',
        ['这周最低价','约好的下周收盘','看完下周走势再挑一天'],1,
        '签字时还不知道下周的收盘。先定时间，才能查自己有没有照做。',
        ['往回翻，这个价已经过去了。','','看完才挑，可以把最有利的一天挑出来。']),
      before:'同样的本金分开记两次。一本照自己的决定，另一本在约好的同一天尽量买入宽基指数基金，之后持有。宽基覆盖多个行业，这本对照账叫基准。两本不能互相挪钱。',
      tip:'只选自己了解、有资格接触的品种。两样都看'+venue+'。每周五收盘后，从当天往前找本周最后一个两样都应开市的日子。须晚于签字。单只停牌或漏价不能另挑日子。',
      after:'愿意等，就先记下数量为零和再看的条件。这样下周才能分清自己按计划等了，还是忘了看。',
      detail:'本人周账每隔七天查一次。满月日按最初签日推算，遇到短月取月末，再等当天或之后的第一次周检。整周休市仍留记录。两账尚未开始时另约未来起点，三个月一起顺延。',
      practice:[
        pick('模拟日历里，第 1 周周五签。第 2 周周五交易所休市，周四两样都开市。怎么查？',
          ['周四收盘，周五查看','上周五收盘，周五查看','推到下周一再查'],0,
          '查看日没变。周四是这周最后的共同交易日。',['','上周的价在签字时已经知道。','下周一已经跨周。']),
        amount('第 3 周整周休市。本周记几笔成交？','按当周可用的共同交易日判断。填整数，单位是笔。',0,'留下休市公告，不能沿用上周的价。','这一周没有新的共同交易日。')
      ],
      refs:[['F16',4,'事前记录'],[graduation,2,'签单和回单']]
    }
    case 2: return {
      goal:'把抄来的价格和按计划推算的成交分开。',
      scene:'上周写了「收盘不高于 20 才买」。盘中最低 19，收盘 21。',
      guess:pick('这次怎么记？',['按 19 买','按 20 买','买入 0 股'],2,
        '收盘超过上限，本周现金不动。原单到期，要继续得重签。',
        ['19 是最低价，约好的却是收盘。','20 是上限，不能拿它当报价。','']),
      before:'先找'+venue+'，用每股或每份的原价。两张都抄，再回原行重输。网站只能比两次输入，来源要自己查。',
      tip:'模拟股票买或卖各费 6，基金每笔费 2，已含假设税费。未成不扣。'+
        (a?'主板按百股，不卖当天新买的股。涨跌停还得查能否排到。':'本题按整股，只用付清的持股和已交收的现金。别抄夜盘。')+
        '卖出有底价时，收盘须不低于底价。没有对手就不记成交。基金每批 100 份，先扣费再算能买几整批。',
      after:'抄到的价格可以是真的，按它成交仍是假设。排队时可能根本轮不到自己。',
      detail:'一张股票单举例。公司公告拿到一批订单。最高 20 买 200 股，含费 4,006。若客户取消订单或周收盘不高于 18，签下周尝试全卖，不设底价。没卖成就留仓复查，不加码。'+
        '假设能卖在 18，计划损失 4,006 −（200 × 18 − 6）＝ 412，低于自定上限 420。真卖时可能更低。先确认能承受整笔 4,006，账户从高点回落 8% 停新增。'+
        '卖款扣费，未交收时不能再花。缺价、调整口径不清或拆股零头待核，就先停。拆股按公告同时换算股数、每股条件和上次价格。',
      practice:[
        amount('本金 5,003，基金每份 12，买费 2，每批 100 份。最多能买多少份？',
          '先减费用，除以每批价款，舍去小数，再乘每批份数。填整数份。',400,
          '每批 1,200。5,001 只够 4 批，合计 400 份。','先扣买费，再把整批换成份数。'),
        amount('本金 5,003，基金每份 12，百份一批，买费 2。尽量买入后还剩多少？',
          '余款＝本金−买入份数×单价−费用，填'+unit+'。',201,
          '5,003 − 400 × 12 − 2 ＝ 201。','检查买了几批，成交后还要扣费。')
      ],
      refs:[[a?'A5':'U4',1,'买卖单位与费用'],[graduation,2,'能不能成交']]
    }
    case 3: return {
      goal:'从流水和手中资产各算一次，找出第一笔差额。',
      scene:'月末现金多了一点。是分红到了，还是一张回单记了两回？',
      guess:pick('每股净到账 0.10，持有 200 股。这一笔现金加多少？',
        ['20 '+unit,'0.10 '+unit,'40 '+unit],0,'200 × 0.10 ＝ 20。每张回单只记一回。',
        ['','0.10 只是一股的分红。','核对回单编号，同一笔不能重复加。']),
      before:'两本各从 10,002 起步。股票拿到新订单，先试买 200 股，最高 20。客户取消订单或周收盘到 18 及以下，就签下周全卖，没卖掉仍记持股。先走首周，再逐周或快进到月结。',
      tip:'两账都用普通收盘。股票买卖各费 6，基金买费 2。无新存取、借款或利息。上期现金加卖款和实收分配，减买款和费用。总值＝现金（含待结卖款一次）＋已确定未到账的净分配＋数量×同日收盘。',
      after:'头两次月结领先，最后也可能落后。差额里还包括手里一直留着的现金。',
      detail:'累计变化率＝（总值 − 本金）÷ 本金。本金为零只观察。另一种算法从上周总值出发，加原持股乘每股价差，加新确认的净分配，减费用。已确认的分红到账时，从应收挪到现金。拆股先统一份数。整周休市要标明沿用的旧价日期，缺该有的资料就暂停。',
      practice:[
        amount('现金 900，100 股每股 11，已确定还没到账的净分红 30。总值多少？',
          '总值＝现金＋持股市值＋应收，单位为'+unit+'。',2030,
          '900 ＋ 100 × 11 ＋ 30 ＝ 2,030。','查一查已确认应得的 30 是否漏算。'),
        amount('本人总值 2,030，基准 2,050。落后多少？','基准减本人，填正数，单位为'+unit+'。',20,
          '落后 20。若按本人减基准记差额，就写 −20。','题目要落后的金额，填正数。'),
        amount('原现金 900，应收净分红 30 现在到账。现金变成多少？',
          '现金加到账额，单位为'+unit+'。',930,'现金 930，应收变成零，总值不变。','只加到现金一次，应收同时扣走。')
      ],
      refs:[[graduation,a?5:6,'从流水核账'],[a?'A26':'U8',1,'分红和股数']]
    }
    case 4: return {
      goal:'在新手机核对副本，按时间补缺，不给过去补签。',
      scene:'旧手机最后对到第 5 周。今天是第 8 周，前两周的收盘还能查到。',
      guess:pick('哪一样能标成当时就有？',
        ['今天想出来的理由','旧档里第 5 周签的下一单','给漏掉的两周都勾照做'],1,
        '能找到当时的签单，才知道当时定了什么。',['今天写只能标今天。','','查回价格，也没有当时到场的记录。']),
      before:'先把旧机上的练习存成 JSON，一份新手机也能读的文本文件。导入先看预览，核对两本末值、缺口和冲突。文件里有私人想法，请自己保管。',
      tip:'先核持仓、待收款和停手线。从最早缺口开始，按已签单和可查的收盘、分红重算。没有事前单的周不新增交易。漏处理退出就记重大破例。',
      after:'能补的是有凭据的价格。把缺周留下，才知道忙起来还能不能照办。',
      detail:'每月结账和换机前都另存副本。换机后查行数与末值，再存一份。同一周有两个版本时，先留好两份再核对。原机和副本都丢了，只能从可核材料另开，网站没有云端备份。',
      practice:[
        amount('已有 9 行，导入 11 行，里面 8 行完全相同，没有冲突。合并后有几行？',
          '合计＝原有＋导入−重复。填整数行。',12,'9 ＋ 11 − 8 ＝ 12。有冲突先暂停。','同一行只算一次，合计后减掉重复的部分。')
      ],
      refs:[['F16',4,'保留事前记录']]
    }
    case 5: return {
      goal:'看到第一名时，能指出还缺哪些记录。',
      scene:'三人各从 1,000 开始。三个月后，甲剩 1,100，乙剩 1,020，丙剩 940。',
      guess:pick('谁最有本事？',['甲','乙','还看不出'],2,
        '三个人都只抛硬币，照样能排出名次。',['最高末值看不出过程。','成绩居中也不能证明稳定。','']),
      before:'每周抛一次，正面加 20，反面减 20，无费、不计复利。先看赢家，再查另外两份记录。把甲从末周往前重读，试试结果会怎样。',
      tip:'每回正反两面机会相同，彼此独立。末值＝1,000 ＋ 20 ×（正面次数 − 反面次数）。固定路径特意挑过，只用来说明运气。',
      after:'只看冠军会漏掉用同样办法却落后的人。盈利不能补回漏掉的记录，亏损也不会抹去守约的证据。',
      detail:'倒序没有改动正反面的次数，所以末值相同。途中先亏还是先赚，却会影响你能否承受。硬币示范不能预测真实行情。',
      practice:[8,6].map(n=>amount('从 1,000 开始抛 12 次，每次正负 10。正面 '+n+' 次，最后有多少？',
        '末值＝1,000 ＋ 10 ×（正面数 − 反面数），填'+unit+'。',1000+10*(2*n-12),
        '反面有 '+(12-n)+' 次，两种结果都要算。','用 12 减正面次数，找出要扣几次。')).concat([
        pick('凭这 12 次，能认定第一位更有本事吗？',['能','不能'],1,
          '同样的抛币办法也会产生不同结果。',['还没把运气的影响分开。',''])
      ]),
      refs:[['F17',4,'偶然和挑选记录']]
    }
    case 6: return {
      goal:'先查执行记录，再核第一笔的上限。随时可以选零。',
      scene:'一本账赚了钱却漏过退出，另一本落后指数，每一步都能重放。',
      guess:pick('其他条件相同，先看什么？',['赚了多少','有没有越过自己写的限制','做了几笔'],1,
        '把原单和回执放一起，才能查自己有没有守住限制。',
        ['收益盖不住一次严重违规。','','签了等待并照做，一样算数。别为了过关凑交易。']),
      before:'最近三个整月，按时核完且照事前单做的周数，除以应练周数，叫执行率。有公告的整周休市才扣掉。至少练 12 周，执行率达到九成，才继续检查。三个月不能拿 12 周代替。',
      tip:'13 周做到 11、12、13 周，依次为 84.62%、92.31%、100%。按原分数比。越限、借钱、倒签、无退出预案、漏处理退出、到停手线仍新增、把未成记成交，任一次都先停。保留旧账，查原因、写新规，重新练满三个月。',
      after:'多数频繁交易的散户很难跑赢指数。三个月能暴露执行问题，不能证明以后会赚。只做分散的指数投资，也可以到此为止。',
      detail:'没有存取时，总值从高点跌下来叫回撤。签前写下回撤多少停新增、单笔何时尝试退出。谁先到先处理谁。查成交和剩余风险，按原计划处理已有持仓。用途变了、记录断了也先停。实单要看实际回执，紧急情况随时联系机构。',
      practice:[
        amount('可长期放 30,000，自己选 0.5%，全损可承受 120，分配剩余 90，现金 500。含费预算多少？',
          '取长期金额乘比例、全损上限、剩余额度和现金中最小的数。向下取到分，填'+unit+'。',90,
          '30,000 × 0.5% ＝ 150。四项里 90 最小。','先把百分数除以 100。还有三道上限。'),
        amount('预算 90，已到停手线。这次最多新增多少？','停手时只处理原有风险，填'+unit+'。',0,
          '停止新增。回到模拟，查清原因，重新通过完整自查。','停手条件优先，不能靠余额放行。')
      ],
      refs:[['F17',6,'执行记录和研究局限'],[graduation,6,'实际尝试前的复核']]
    }
    default: throw Error('没有这一节。')
  }
}

const recall = pick('有一笔不认识的 200 UNIT 转出，下周才复查。等吗？',
  ['等到下周一起查','现在就独立联系机构'],1,
  '用自己核实的官方渠道联系机构，先保全、核查。每周一次只指模拟账。',
  ['账户异常要立即处置，别等到下次抄价。',''])

function references(refs,part) {
  const section = el('details','s5-references')
  section.append(el('summary','','依据与时效'),el('p','note',
    '共同基础与市场练习核于 2026-12-28 至 29。周五核价、固定费用和过关线是课堂约定。'))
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
  const status = active?'本人已记 '+active.weeks+' 周，完成 '+active.months+' 张月结':
    ctx.papers.ledgers.length?'本机周账待恢复':'本人已记 0 个月'
  wrap.append(button(active?'继续本人周账':'开本人周账或恢复副本',()=>{
    ctx.book.weeklyOpen = true
    ctx.save()
    if (ctx.part===1) ctx.redraw()
    else location.hash='trial/S5/1'
  },'text-link'),el('small','note',status+' · '+(ctx.book.sections[3]?.practiced?'快进练过':'未练快进')))
  const review = audit(active)
  wrap.append(el('small','note',review.ok && ctx.book.recovered?'本人周账与恢复练习已达自查线，仍须核其他条件。':'本人自查条件尚未齐。可随时读下一章。'))
  return wrap
}

function next(ctx) {
  const position = open.findIndex(k=>String(k)===ctx.step)
  const step = open[position+1]
  if (!step) return link('map/trial-S5','返回章目录 →','text-link')
  const label = typeof step==='number'?'第 '+step+' 节 · '+trials[4].sections[step-1]:step==='story'?'章末小情景':'小考'
  return link('trial/S5/'+step,label+' →','text-link')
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
  const {part,book,state,market,unit} = ctx
  if (part===1 && (book.weeklyOpen||book.reviewWeek)) return weekly(ctx)
  const root = el('section','lesson s5-course')
  if (part) {
    const done = !!(state.guessPassed && state.practiced && state.practicePassed)
    if (state.done!==done) {
      state.done = done
      ctx.save()
    }
  }
  const active = activeLedger(ctx.papers,ctx.market)
  const review = audit(active)
  // 自查绑定这本账的这一期。新一期或更正后要用新数字再说明一次。
  const end = active?.details.rows.findLast(r=>r.month)
  const period = end ? [active.id,end.week,active.details.corrections.length,end.own.totalCents,end.base.totalCents].join('/') : ''
  const examState = book.sections.exam
  if (examState && (active || !ctx.papers.ledgers.length) && examState.period!==period) {
    examState.period = period
    delete examState.closing
    delete examState.closingPassed
  }
  const missing = open.filter(k=>k!=='exam' && !book.sections[k]?.done)
  const completed = Boolean(book.sections.exam?.examPassed && !missing.length && book.recovered && review.ok && examState?.closingPassed)
  if (book.passed!==completed) {
    book.passed = completed
    ctx.save()
  }
  if (ctx.step==='exam') {
    if (state.examPassed && !state.done) {
      state.done = true
      ctx.save()
    }
    root.append(el('p','note','模拟数据 · 六题全对，最后一题按自己写的内容核对。答错只换错题。'),
      quiz(ctx,'exam',exam(unit)))
    if (state.examPassed) {
      root.append(el('h3','',completed?'本章过关':'小考已完成'),
        el('p','',completed?'按约做到了，也可以继续模拟或停在这里。过关不保证盈利。':
          review.ok && !missing.length && book.recovered?'还差用自己的话解释这本账。':
          '还要完成六节和小情景，练过恢复，交出三个月可重算的本人周账。等待也可以。'))
      if (missing.length) root.append(link('trial/S5/'+missing[0],
        missing[0]==='story'?'补练小情景 →':'补练第 '+missing[0]+' 节 →','text-link'))
      if (review.ok && end && book.recovered && !missing.length) {
        const show = cents=>(cents/100).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2})+' '+unit
        root.append(quiz(ctx,'closing',[{
          prompt:'第 '+end.week+' 周，本人 '+show(end.own.totalCents)+'，基准 '+show(end.base.totalCents)+
            '。差了多少？从回单找一个原因，说明最坏可能损失多少，下一步怎么做。',
          hint:'本人减基准。把留在手里的现金、费用和分配也算上。一直等待也可以说明为什么。',
          selfPrompt:'写下差额、原因、风险和下一步',
          self:['我用同一天的末值相减，得 '+show(end.diffCents)+'，并说明差额从哪里来。',
            '我核过整笔损失上限，知道实际可能超过预案。没有买入也说明了留现金的影响。',
            '我核过执行和例外，写了继续、暂停或结束的理由。'],
          answer:0,why:'已留下本人复核。盈利不能代替执行记录。',wrong:['逐项回看两账和原单，补齐再写。']
        }]))
      }
      if (!review.ok) root.append(el('p','note','已结 '+review.months+' 个月，按时照做 '+review.kept+'／'+review.weeks+' 周。至少 12 个可练周，执行率至少九成，没有重大破例和待核差异。'))
    }
    root.append(ledgerLink(ctx),link(trials[5].open.length?'trial/S6':'map/trial-S6',
      trials[5].open.length?'随时进入下一章 →':'查看下一章进度 →','text-link'))
    return root
  }
  if (ctx.step==='story') {
    root.append(el('p','scene','最后一周，能不能把漂亮的一笔添进去？'),
      el('p','note','约 4 分钟。两人的记录都要核。迟核的周没有待办交易，也都在下一周前签好了单。其余条件齐。'),
      labs[6](ctx),ledgerLink(ctx))
    return root
  }
  function go(page) {
    state.page = page
    ctx.save()
    ctx.redraw()
  }
  const page = state.page ?? 0
  const data = lesson(part,market,unit)
  const move = (name,n)=>button(name,()=>go(n),'button-primary')
  const footer = el('div','actions s5-next')
  if (page>0) footer.append(button('退一步',()=>go(page-1)))
  if (page===0) {
    root.append(el('p','note','本节要会 · '+data.goal))
    if (part===1 && !state.recallPassed) {
      root.append(quiz(ctx,'recall',[{...recall,prompt:recall.prompt.replace('UNIT',unit)}]),ledgerLink(ctx))
      return root
    }
    if (part===1) root.append(el('p','note s5-safety','答对了。账户有异常，立即独立联系机构保全、核查。'),
      disclosure('这三个月要留下什么？','每周核两本模拟账，做三次月结，换机用副本恢复。示范和本人分开记。网站不接行情、券商或真实委托。只观察、一直等也能完成。'))
    root.append(el('p','scene',data.scene),quiz(ctx,'guess',[data.guess]))
    if (state.guessPassed) footer.append(move('动手试一次',1))
    footer.append(button('直接做题',()=>go(2),'text-link'))
  } else if (page===1) {
    root.append(el('p','',data.before),disclosure('动手前先核什么？',data.tip),labs[part-1](ctx))
    if (state.practiced) footer.append(move('换数据练习',2))
  } else if (page===2) {
    root.append(el('p','note','模拟数据 · 金额用'+unit),quiz(ctx,'practice',data.practice))
    if (state.practicePassed) footer.append(move('核对这一节',3))
  } else {
    root.append(el('h3','',state.done?'这一节已完成':'还差一步'),
      el('p','',part===3 && state.demo?.same
        ? '两本都买同一只基金，数量、价格和费用都相同，三次月结差额都是零。'
        : data.after),disclosure('再看一次约定',data.detail),references(data.refs,part))
    if (!state.guessPassed) footer.append(move('补上先猜',0))
    else if (!state.practiced) footer.append(move('补上动手练习',1))
    footer.append(next(ctx))
  }
  root.append(footer,ledgerLink(ctx))
  return root
}
