import {ask} from './dialog.js'
import {el,jump} from './dom.js'
import {allocation,amountText,capacity,format,overLimit,overMessage,replay,reviewReceipt} from './trial-three-math.js'
import {allocationDraft,control,field,group,live,press,readMoney} from './trial-three-envelope.js'

const events = ['全市场跌 20%','汽车行业跌 40%','外币折回少 10%']
const rounded = (/** @type {number} */ amount) => Math.round(amount * 100) / 100

/** @param {import('./trial-frame.js').TrialContext} ctx @param {boolean} pure @param {(ready:boolean)=>void} complete */
export function allocationTicket(ctx,pure,complete) {
  const source = allocationDraft(ctx)
  const stress = ctx.book.stressDraft
  const item = pure ? '留着的现金' : '自己挑的股票'
  const lab = ctx.state.lab ??= {}
  const ownTicket = lab.ticket ??= {}
  let practice = Boolean(lab.showSampleTicket && lab.exampleTicket)
  let state = practice ? lab.exampleTicket : ownTicket
  state.values ??= {}
  state.stage ??= 0
  state.event ??= -1
  state.seen ??= []
  state.sector ??= false
  if (!practice && state.pure !== pure) {
    state.pure = pure
    state.signature = ''
    state.stage = 0
    state.seen = []
    if (pure) {
      state.values.stocks = '0'
      state.values.budget = '0'
    }
  }
  const decision = ctx.papers.decisions.at(-1)
  const companyLimit = Number.isFinite(decision?.companyLimit) ? decision.companyLimit : Infinity
  const money = (/** @type {number} */ amount) => format(amount) + ' ' + ctx.unit
  const root = el('div','t3-ticket')
  const heading = el('h3','','写好一张分钱的单子')
  const mode = group('用示范练习，或者写自己的分法')
  const ownMode = control('写我自己的单子',()=>switchMode(false))
  const sampleMode = control('用准备好的示范练习',()=>switchMode(true))
  mode.append(ownMode,sampleMode)
  const sampleAmounts = el('dl','t3-sample-amounts')
  const stageNames = ['写钱怎么分','试三条坏消息','定下回来看账的日子']
  const navigator = group('分钱单写到哪一步？')
  const tabs = stageNames.map((name,index)=>control(name,()=>{
    if (index >= 1 && !checkPlan().valid) {
      showStage(0)
      return
    }
    if (index === 2 && !checkShocks()) {
      showStage(1)
      return
    }
    showStage(index)
  }))
  navigator.append(...tabs)
  const stages = stageNames.map(()=>el('div','t3-ticket-stage'))
  const stageHeadings = stageNames.map(name=>el('h4','',name))
  stages.forEach((stage,index)=>stage.append(stageHeadings[index]))
  const planInputs = el('div','t3-fields')
  const foreignField = el('div','t3-field')
  const stressInputs = el('div','t3-fields')
  const reviewInputs = el('div','t3-fields')
  const copy = group('用前面试过的分法')
  if (!ctx.book.sections['1']?.lab?.samplePlan && source.valid && (!pure || source.stocks === 0) && ctx.book.sections['1']?.lab?.locked) {
    copy.append(control('用我在第 1 节的分法',()=>importPlan(source)))
  }
  if (!ctx.book.sections['1']?.lab?.samplePlan && stress?.valid && (!pure || stress.stocks === 0)) {
    copy.append(control('用我在第 3 节的分法',()=>importPlan(stress)))
  }
  const fundTypes = group('你打算买哪种基金？')
  const broad = control('选多行业基金',()=>{state.sector = false; invalidate(true)})
  const sector = control('选汽车行业基金',()=>{state.sector = true; invalidate(true)})
  fundTypes.append(broad,sector)
  const statuses = [live(),live(),live()]
  const finishPlan = control('用这个分法试坏消息',()=>showStage(checkPlan().valid ? 1 : 0))
  const finishStress = control('下一步，定下看账的日子',()=>showStage(checkShocks() ? 2 : 1))
  const shareSuggestion = control('用示例的 25%',()=>{setInput('foreign',25); invalidate(true)})
  const periodSuggestion = control('每季末都看一次',()=>{setInput('period','每季末'); invalidate(false)})
  const sampleSlip = el('div','t3-slip')
  const sampleLabel = el('p','t3-small')
  const sampleLines = el('dl')
  const sampleDetail = el('p','t3-small')
  sampleSlip.append(sampleLabel,sampleLines,sampleDetail)
  const savedSummary = el('div','t3-slip')
  const savedHeading = el('p','t3-upshot')
  const savedLines = el('dl')
  savedSummary.append(savedHeading,savedLines)
  const save = control('保存我的分钱单',()=>{
    if (practice) {
      saveTicket()
      return
    }
    ask({title:'要保存自己的分钱单吗？',text:'这版会留在这个浏览器里。以前写过的单子也可以打开。',accept:'保存这张单子'},saveTicket)
  })

  const fields = {
    total:["你想分的这些钱一共有多少",'number',planInputs],
    reserve:["学费和应急的钱一共留多少",'number',planInputs],
    cash:["一共留多少现金",'number',planInputs],
    funds:["指数基金",'number',planInputs],
    stocks:["现在给自己挑的股票多少",'number',planInputs],
    budget:["自己挑的股票一共最多放多少",'number',planInputs],
    foreign:["外国公司股票占基金多少（%）",'number',planInputs],
    earliest:["最早哪天会用钱",'date',planInputs],
    limit:["一次最多能亏多少",'number',stressInputs],
    period:["你准备多久看一次",'text',reviewInputs],
    threshold:["至少偏几个百分点才调",'number',reviewInputs],
    maxCost:["费用超过多少就先不调",'number',reviewInputs],
    nextDate:["下次哪天回来看看",'date',reviewInputs]
  }
  /** @type {Record<string,HTMLInputElement>} */
  const inputs = {}
  for (const [key,[label,type,destination]] of Object.entries(fields)) {
    if (pure && (key === 'stocks' || key === 'budget')) continue
    const holder = /** @type {HTMLElement} */ (destination)
    const name = String(label)
    const amount = type === 'number' && !['foreign','threshold'].includes(key)
    const node = field(name + (amount ? '（' + ctx.unit + '）' : ''),String(type))
    if (key === 'threshold') node.input.max = '100'
    else if (key === 'foreign') node.input.max = '75'
    else if (amount) node.input.max = '1000000000'
    if (type === 'text') node.input.maxLength = 60
    node.input.value = state.values[key] ?? ''
    node.input.addEventListener('input',()=>{
      state.values[key] = node.input.value
      state.edited ??= {}
      state.edited[key] = true
      invalidate(holder === planInputs)
    })
    inputs[key] = node.input
    if (key === 'foreign') {
      foreignField.append(node.label,shareSuggestion)
      holder.append(foreignField)
    } else if (key === 'period') {
      const wrapper = el('div','t3-field')
      wrapper.append(node.label,periodSuggestion)
      holder.append(wrapper)
    } else holder.append(node.label)
  }

  const tape = group('每次只试一条坏消息')
  const news = events.map((name,index)=>control(name,()=>{
    state.event = index
    if (!state.seen.includes(index)) state.seen.push(index)
    invalidate(false)
  }))
  tape.append(...news)
  const comparison = el('div','t3-ticket-result')
  const own = el('p','t3-small')
  const peer = el('p','t3-small')
  comparison.append(own,peer)

  stages[0].append(
    copy,fundTypes,planInputs,sampleAmounts,statuses[0],finishPlan
  )
  const peerAssumption = el('p','t3-small')
  stages[1].append(
    el('p','t3-small','每条消息都从原来的账算起。另一栏把投出去的钱都换成多行业基金，留的现金一样多。'),peerAssumption,
    stressInputs,tape,comparison,statuses[1],finishStress
  )
  stages[2].append(
    reviewInputs,el('p','t3-small','忽然要用钱，或者亏到了你写的数，就提前回来看看。'),
    sampleSlip,statuses[2],save,savedSummary
  )
  root.append(heading,mode,navigator,...stages)

  function setInput(/** @type {string} */ key,/** @type {number|string} */ value) {
    state.values[key] = String(value)
    if (inputs[key]) inputs[key].value = String(value)
  }

  /** @param {boolean} showSample */
  function switchMode(showSample) {
    if (showSample === practice) return
    practice = showSample
    lab.showSampleTicket = practice
    state = showSample ? lab.exampleTicket ??= {
      values:{
        total:'10000',reserve:'4000',cash:pure ? '4000' : '5000',funds:pure ? '6000' : '4000',
        stocks:pure ? '0' : '1000',budget:pure ? '0' : '1500',foreign:'25',
        earliest:'2027-03-31',limit:'1500',period:'每季末',threshold:'5',maxCost:'20',nextDate:'2027-06-30'
      },
      stage:0,event:-1,seen:[],sector:false
    } : ownTicket
    for (const [key,input] of Object.entries(inputs)) input.value = state.values[key] ?? ''
    update()
    ctx.save()
  }

  /** @param {{total:number,reserve:number,cash:number,fund:number,stocks:number,sector?:boolean,limit?:number,budget?:number,share?:number}} plan */
  function importPlan(plan) {
    setInput('total',plan.total)
    setInput('reserve',plan.reserve)
    setInput('cash',plan.cash)
    setInput('funds',plan.fund)
    if (!pure) {
      setInput('stocks',plan.stocks)
      setInput('budget',plan.budget ?? plan.stocks)
    }
    state.sector = Boolean(plan.sector)
    if (Number.isFinite(plan.limit)) setInput('limit',plan.limit)
    if (Number.isFinite(plan.share)) setInput('foreign',plan.share)
    invalidate(true)
  }

  /** @param {string} key @param {number} [max] */
  function amount(key,max=1000000000) {
    if (pure && (key === 'stocks' || key === 'budget')) return 0
    const value = readMoney(String(state.values[key] ?? ''))
    return Number.isFinite(value) && value >= 0 && value <= max ? value : NaN
  }

  function checkPlan() {
    return allocation({
      total:amount('total'),reserve:amount('reserve'),cash:amount('cash'),funds:amount('funds'),
      stocks:amount('stocks'),budget:amount('budget'),sector:state.sector,share:amount('foreign',75),
      earliest:inputs.earliest?.value ?? '',horizon:practice ? 5 : source.horizon
    })
  }

  function shockRows() {
    return replay(checkPlan())
  }

  function checkShocks() {
    const limit = amount('limit')
    return checkPlan().valid && Number.isFinite(limit) && state.seen.length === events.length
      && shockRows().every(([loss])=>Number.isFinite(loss) && !overLimit(loss,limit))
  }

  function receipt() {
    const demo = lab.receiptSample
    if (!demo) return null
    const review = checkReview()
    return reviewReceipt(ctx.market,demo,review.threshold,review.maxCost)
  }

  function signature() {
    const plan = checkPlan()
    const review = checkReview()
    return JSON.stringify([
      plan.total,plan.reserve,plan.cash,plan.funds,plan.stocks,plan.budget,plan.share,plan.earliest,
      plan.funds > 0 && state.sector,pure,amount('limit'),review.period,review.threshold,review.maxCost,
      review.nextDate,lab.receiptSample,decision?.version,companyLimit,source.horizon
    ])
  }

  function checkReview() {
    const threshold = amount('threshold',100)
    const maxCost = amount('maxCost')
    const period = String(state.values.period ?? '').trim()
    const nextDate = inputs.nextDate?.value ?? ''
    return {threshold,maxCost,period,nextDate,valid:threshold > 0 && Number.isFinite(maxCost) && Boolean(period && nextDate)}
  }

  /** @param {number} index */
  function showStage(index) {
    state.stage = index
    update()
    jump(stageHeadings[index])
    ctx.save()
  }

  /** @param {boolean} changedPlan */
  function invalidate(changedPlan) {
    if (changedPlan) {
      state.seen = []
      state.event = -1
    }
    update()
    ctx.save()
  }

  function saveTicket() {
    const plan = checkPlan()
    const review = checkReview()
    if (!plan.valid || !checkShocks() || !review.valid) return
    const sig = signature()
    if (sig === state.signature && (practice || ctx.papers.allocations.at(-1)?.version === state.version)) return
    const sample = receipt()
    if (!sample) return
    if (practice) {
      state.signature = sig
      state.savedReceipt = JSON.stringify(lab.receiptSample)
      if (!ctx.save()) {
        delete state.signature
        statuses[2].dataset.warning = 'true'
        statuses[2].textContent = '这张示范单还没存好。检查浏览器的存储空间后，再点一次保存。'
        jump(statuses[2])
        return
      }
      update()
      jump(savedHeading)
      return
    }
    const {result,demo,usingNew,pending,eligible,added} = sample
    const previous = {signature:state.signature,savedReceipt:state.savedReceipt,version:state.version}
    const version = ctx.papers.allocations.reduce((last,paper)=>Math.max(last,paper.version),0) + 1
    ctx.papers.allocations.push({
      version,market:ctx.market,decisionVersion:decision?.version,total:plan.total,reserve:plan.reserve,
      cash:plan.result.free,funds:plan.funds,stocks:plan.stocks,remaining:capacity(plan.budget,plan.stocks,companyLimit),
      review:review.period,threshold:review.threshold,
      details:{
        earliest:plan.earliest,sector:state.sector,industry:rounded(plan.held.industry),foreign:rounded(plan.foreign),
        stockBudget:plan.budget,lossLimit:amount('limit'),shocks:shockRows().map(([loss,peerLoss],index)=>({event:events[index],loss,peerLoss})),
        maxCost:review.maxCost,nextDate:review.nextDate,
        receipt:{
          sample:true,startingPct:demo.startingPct,quarter:demo.quarter,eligible,usingNew,pending,
          afterFeesPct:usingNew ? 20 : result.pct,cost:result.cost,estimated:result.estimated,
          total:result.total + added,cash:result.cash,blocked:result.blocked
        }
      }
    })
    state.signature = sig
    state.savedReceipt = JSON.stringify(lab.receiptSample)
    state.version = version
    update()
    if (!ctx.save()) {
      ctx.papers.allocations.pop()
      Object.assign(state,previous)
      update()
      statuses[2].dataset.warning = 'true'
      statuses[2].textContent = '这张单子还没存好。金额和日期都还在，可以先抄下来。检查浏览器的存储空间后，再点保存。'
      jump(statuses[2])
      return
    }
    jump(savedHeading)
  }

  function update() {
    const plan = checkPlan()
    const risk = checkShocks()
    const review = checkReview()
    const sample = receipt()
    const savedPaper = practice ? Boolean(state.signature)
      : ctx.papers.allocations.length && ctx.papers.allocations.at(-1).version === state.version
    const done = Boolean(plan.valid && risk && review.valid && savedPaper && state.signature === signature())
    stages.forEach((stage,index)=>{stage.hidden = index !== state.stage; press(tabs[index],index === state.stage)})
    press(broad,!state.sector)
    press(sector,state.sector)
    press(ownMode,!practice)
    press(sampleMode,practice)
    copy.hidden = practice || !copy.children.length
    planInputs.hidden = practice
    fundTypes.hidden = practice
    stressInputs.hidden = practice
    reviewInputs.hidden = practice
    sampleAmounts.hidden = !practice
    save.textContent = practice ? '保存这张示范单' : '保存我的分钱单'
    if (practice) printLines(sampleAmounts,[
      ['手上一共有',money(plan.total)],
      ['学费和应急的钱',money(plan.reserve)],
      ['一共留在现金里',money(plan.cash)],
      ['指数基金放了',money(plan.funds)],
      ...(!pure ? [['自己挑的股票放了',money(plan.stocks)]] : []),
      ['第一次用钱的日子',plan.earliest]
    ])
    foreignField.hidden = state.sector || plan.funds === 0
    for (const [key,input] of Object.entries(inputs)) {
      if (input.dataset.amount !== 'true') continue
      const ignore = key === 'foreign' && !plan.hasBroad
      const max = key === 'foreign' ? 75 : key === 'threshold' ? 100 : undefined
      input.setAttribute('aria-invalid',String(!ignore && Boolean(state.edited?.[key]) && !Number.isFinite(amount(key,max))))
    }
    if (!plan.horizonFits) statuses[0].textContent = '第 1 节写了三年内要用钱。先把钱全留在现金里' + (pure ? '' : '，给自己挑的股票也先留 0') + '。你也可以回去确认什么时候要用钱。'
    else if (plan.valid) {
      statuses[0].textContent = '钱都分好了。跟汽车行业有关的有 ' + money(plan.held.industry) + '，外国公司那一份有 ' + money(plan.foreign)
        + '。' + (!pure ? '以后还可以给自己挑的股票 ' + money(capacity(plan.budget,plan.stocks,companyLimit)) + '。' : '')
    } else if (Number.isFinite(plan.result.gap) && plan.result.gap > 0) statuses[0].textContent = '先留够要用的钱。现金还差 ' + money(plan.result.gap) + '。'
    else if (Number.isFinite(plan.cash) && Number.isFinite(plan.result.cash) && !plan.cashMatches) {
      statuses[0].textContent = '金额加起来没对上。照现在填的基金' + (pure ? '' : '和股票') + '金额，现金那一栏应该是 ' + money(plan.result.cash) + '。'
    } else if (!pure && (!Number.isFinite(plan.stocks) || !Number.isFinite(plan.budget))) {
      statuses[0].textContent = '现在给自己挑的股票多少的金额和股票上限都要填。没有就写 0，金额最多两位小数。'
    } else if (!pure && !plan.budgetFits && Number.isFinite(plan.result.free)) {
      statuses[0].textContent = '最多能放的钱至少得包括已经分出去的。剩下还能买的钱，最多就是长期留在现金里的 ' + money(plan.result.free) + '。'
    } else if (plan.hasBroad && !plan.foreignKnown) {
      statuses[0].textContent = '多行业基金里已经有 25% 是本地汽车公司。看基金的名单，在「外国公司股票占基金多少」那一栏填 0 到 75。'
    } else {
      statuses[0].textContent = '请先写齐金额和最早哪天用钱。' + (!foreignField.hidden
        ? '如果要买多行业基金，照它的名单填外国公司股票占多少。' : '')
    }
    statuses[0].dataset.warning = String(!plan.valid && Number.isFinite(plan.total))
    finishPlan.disabled = !plan.valid
    news.forEach((button,index)=>press(button,index === state.event))
    const lossLine = amount('limit')
    const rows = plan.valid ? shockRows() : []
    peerAssumption.textContent = plan.hasBroad && Number.isFinite(plan.share)
      ? '两份多行业基金里，外国公司都占 ' + format(plan.share) + '%。我们把它和本地的汽车公司分开算。'
      : '用来比较的多行业基金里，有 25% 是外国的非汽车公司。'
    comparison.hidden = !rows[state.event]
    const seen = rows[state.event]
    if (seen) {
      const columns = [own,peer]
      const labels = ['这份分法','同样多的钱全买多行业基金']
      seen.forEach((loss,index)=>{
        columns[index].replaceChildren(el('span','',labels[index]),el('strong','','少 ' + amountText(loss,ctx.unit)),
          el('span','','还剩 ' + money(plan.total - loss)))
      })
    }
    const over = Number.isFinite(lossLine) && rows.find(([loss],index)=>state.seen.includes(index) && overLimit(loss,lossLine))
    statuses[1].dataset.warning = String(Boolean(over))
    statuses[1].textContent = over ? overMessage(over[0],lossLine,ctx.unit)
      : risk ? '三条消息都没亏过你写的数。接下来定下什么时候回来看看账。'
        : !Number.isFinite(lossLine) ? '先在「一次最多能亏多少」里填一个金额，再把三条消息分别点一次。'
          : '你已经试过 ' + state.seen.length + ' 条消息。请把三条都点一遍，看看哪次会超过你写的金额。'
    finishStress.disabled = !risk
    renderReview(sample,review,done)
    savedSummary.hidden = !done
    if (done) {
      savedHeading.textContent = practice ? '示范单已保存。' : '你的第 ' + state.version + ' 张分钱单已经保存。'
      const nextAmount = capacity(plan.budget,plan.stocks,companyLimit)
      printLines(savedLines,[
        ['最早哪天会用钱',plan.earliest],
        ['一共留在现金里',money(plan.cash)],
        ['指数基金',money(plan.funds)],
        ...(!pure ? [['现在给自己挑的股票多少',money(plan.stocks)]] : []),
        ['和汽车行业有关的钱',money(plan.held.industry)],
        ['外国公司那一份',money(plan.foreign)],
        ...rows.map(([loss],index)=>[events[index],'少 ' + amountText(loss,ctx.unit)]),
        ['一次最多能亏',money(lossLine)],
        ['至少偏多少才调',format(review.threshold)+' 个百分点'],
        ['费用最多花多少',money(review.maxCost)],
        ['下次哪天看',review.nextDate + ' · ' + review.period],
        ['以后还可以给自己挑的股票',money(nextAmount)],
        ...(!pure && Number.isFinite(companyLimit) ? [['第 2 章写的一家公司最多能放多少',money(companyLimit)]] : [])
      ])
    }
    save.disabled = !plan.valid || !risk || !review.valid || !sample || done
    complete(done || Boolean(lab.exampleTicket?.signature))
  }

  /** @param {HTMLDListElement} target @param {string[][]} entries */
  function printLines(target,entries) {
    target.replaceChildren(...entries.flatMap(([name,value])=>[el('dt','',name),el('dd','',value)]))
  }

  /** @param {ReturnType<typeof receipt>} sample @param {ReturnType<typeof checkReview>} review @param {boolean} done */
  function renderReview(sample,review,done) {
    sampleSlip.hidden = !sample || !review.valid
    const changedReceipt = Boolean(state.signature && state.savedReceipt !== JSON.stringify(lab.receiptSample))
    statuses[2].dataset.warning = String(Boolean(changedReceipt && !done))
    if (!review.valid) {
      statuses[2].textContent = '填每多久查、偏多少才动、最高费用和下次哪天回来看看。'
      return
    }
    if (!sample) {
      statuses[2].textContent = '点「回来看示范账」，先选一天和一个占比。'
      return
    }
    const {demo,result,eligible,usingNew,pending,added} = sample
    sampleLabel.textContent = '用刚定的办法试一下示范账。那天是 ' + (demo.quarter ? '3 月 31 日季末' : '3 月 15 日月中')
      + '，' + item + '原来占 ' + format(demo.startingPct) + '%'
    const action = !eligible ? (demo.quarter ? '还没偏到约好要调的时候' : '还没到约好要看的日子')
      : usingNew ? '只拿新存进来的钱买基金' : result.blocked ? '费用太多，这次先不调'
        : pending ? '卖股票的钱能用了再买' : !pure && !result.shares ? '凑不够最少要卖多少股'
          : !result.units ? '买不起一整批，剩下的钱先留着' : '可以按这张单子调'
    const feesCaption = !pure && ctx.market === 'U' ? '费用和先留出来的税款' : '费用'
    printLines(sampleLines,[
      ['比目标多出来的钱',money(result.over)],
      ['这次怎么做',action],
      ...(usingNew ? [['还要补进多少钱',money(added)]] : []),
      ...(eligible && !usingNew && !result.blocked
        ? [...(!pure ? [['先卖多少',result.shares + ' 股，一共 ' + money(result.gross)]] : []),
          ['再买多少基金',result.units + ' 份多行业基金'],
          [pending ? '卖了还没到的钱' : '最后留的现金',money(result.cash)]] : []),
      ...(result.blocked ? [['估算的' + feesCaption,money(result.estimated)]] : []),
      ['本次' + feesCaption,money(result.cost)],
      ['这份示范长期的钱一共有',money(result.total + added)],
      [item + '现在占',format(usingNew ? 20 : result.pct) + '%']
    ])
    sampleDetail.textContent = (done ? '已经保存下次怎么看这笔钱。' : '至少偏 ' + format(review.threshold) + ' 个百分点才调，费用最多花 ' + money(review.maxCost) + '。')
      + (pending ? '等钱能用了再看买基金的费用。' : !pure && ctx.market === 'U' && result.tax > 0 ? '其中先留出来的税是 ' + money(result.tax) + '，还要核对。' : '')
      + '这里算的是示范账。'
    statuses[2].textContent = changedReceipt && !done
      ? '示范账改过了。看完刚算出来的结果，再点保存。'
      : '下次看账的日子是 ' + review.nextDate + '。点保存，会把看账的办法一起存下来。'
  }

  function refresh() {
    const oldReceipt = state.signature && state.savedReceipt !== JSON.stringify(lab.receiptSample)
    if (oldReceipt && checkShocks() && checkReview().valid) state.stage = 2
    update()
  }

  update()
  return {root,refresh,focus:()=>jump(state.stage === 2 ? stageHeadings[2] : heading)}
}
