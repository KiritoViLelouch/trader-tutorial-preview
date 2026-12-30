import {ask} from './dialog.js'
import {el,jump} from './dom.js'
import {allocation,amountText,capacity,format,overLimit,overMessage,replay,reviewReceipt} from './trial-three-math.js'
import {allocationDraft,control,field,group,live,press} from './trial-three-envelope.js'

const events = ['全市场跌 20%','汽车行业跌 40%','外币折回少 10%']
const rounded = (/** @type {number} */ amount) => Math.round(amount * 100) / 100

/** @param {import('./trial-frame.js').TrialContext} ctx @param {boolean} pure @param {(ready:boolean)=>void} complete */
export function allocationTicket(ctx,pure,complete) {
  const source = allocationDraft(ctx)
  const stress = ctx.book.stressDraft
  const item = pure ? '长期现金' : '自选'
  const lab = ctx.state.lab ??= {}
  const state = lab.ticket ??= {}
  state.values ??= {}
  state.stage ??= 0
  state.event ??= -1
  state.seen ??= []
  state.sector ??= false
  if (state.pure !== pure) {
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
  const heading = el('h3','','我的分配单')
  const stageNames = ['分好金额','重放三则消息','写下复查安排']
  const navigator = group('分配单步骤')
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
  const stressInputs = el('div','t3-fields')
  const reviewInputs = el('div','t3-fields')
  const copy = group('带入自己试过的分法')
  if (source.valid && (!pure || source.stocks === 0) && ctx.book.sections['1']?.lab?.locked) {
    copy.append(control('带入第 1 节的分法',()=>importPlan(source)))
  }
  if (stress?.valid && (!pure || stress.stocks === 0)) {
    copy.append(control('带入第 3 节的分法',()=>importPlan(stress)))
  }
  copy.append(control('填入示范金额',()=>{
    importPlan(pure
      ? {total:10000,reserve:4000,cash:4000,fund:6000,stocks:0,limit:1500,share:25}
      : {total:10000,reserve:4000,cash:5000,fund:4000,stocks:1000,budget:1500,limit:1500,share:25})
  }))
  const fundTypes = group('计划中的指数类型')
  const broad = control('宽基',()=>{state.sector = false; invalidate(true)})
  const sector = control('汽车行业指数',()=>{state.sector = true; invalidate(true)})
  fundTypes.append(broad,sector)
  const statuses = [live(),live(),live()]
  const finishPlan = control('用这份分法重放消息',()=>showStage(checkPlan().valid ? 1 : 0))
  const finishStress = control('写下复查安排',()=>showStage(checkShocks() ? 2 : 1))
  const shareSuggestion = control('按题设填 25%',()=>{setInput('foreign',25); invalidate(true)})
  const periodSuggestion = control('每季末',()=>{setInput('period','每季末'); invalidate(false)})
  const sampleSlip = el('div','t3-slip')
  const sampleLabel = el('p','t3-small')
  const sampleLines = el('dl')
  const sampleDetail = el('p','t3-small')
  sampleSlip.append(sampleLabel,sampleLines,sampleDetail)
  const savedSummary = el('div','t3-slip')
  const savedHeading = el('p','t3-upshot')
  const savedLines = el('dl')
  savedSummary.append(savedHeading,savedLines)
  const save = control('保存我的分配单',()=>ask({title:'保存这份分配单？',text:'这版会留在本机，旧版保留。',accept:'保存'},saveTicket))

  const fields = {
    total:["全部金额",'number',planInputs],
    reserve:["必需款和应急款",'number',planInputs],
    cash:["不入市，含必需款",'number',planInputs],
    funds:["指数基金",'number',planInputs],
    stocks:["已分给自选",'number',planInputs],
    budget:["自选上限，含已分金额",'number',planInputs],
    foreign:["宽基里海外资产占（%）",'number',planInputs],
    earliest:["最早用钱日",'date',planInputs],
    limit:["可接受少多少",'number',stressInputs],
    period:["我每多久查",'text',reviewInputs],
    threshold:["偏离至少几个百分点",'number',reviewInputs],
    maxCost:["费用超过多少先不动",'number',reviewInputs],
    nextDate:["下次检查日",'date',reviewInputs]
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
    if (key === 'foreign' || key === 'period') {
      const wrapper = el('div','t3-field')
      wrapper.append(node.label,key === 'foreign' ? shareSuggestion : periodSuggestion)
      holder.append(wrapper)
    } else holder.append(node.label)
  }

  const tape = group('选择要重放的坏消息')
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
    el('p','t3-small','这份分配单会留在本机。可填自己的模拟数，也可带入上面试过的分法。'),
    copy,planInputs,fundTypes,statuses[0],finishPlan
  )
  const peerAssumption = el('p','t3-small')
  stages[1].append(
    el('p','t3-small','每次用原账。旁边的分法把证券全换成同额宽基，现金照旧。'),peerAssumption,
    stressInputs,tape,comparison,statuses[1],finishStress
  )
  stages[2].append(
    reviewInputs,el('p','t3-small','急用钱或超过风险上限，提前复核。'),
    sampleSlip,statuses[2],save,savedSummary
  )
  root.append(heading,navigator,...stages)

  function setInput(/** @type {string} */ key,/** @type {number|string} */ value) {
    state.values[key] = String(value)
    if (inputs[key]) inputs[key].value = String(value)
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
    const raw = state.values[key]
    const valid = typeof raw === 'string' && raw.trim() !== '' && !inputs[key]?.validity.badInput
    const value = valid ? Number(raw) : NaN
    return Number.isFinite(value) && value >= 0 && value <= max && !inputs[key]?.validity.stepMismatch ? value : NaN
  }

  function checkPlan() {
    return allocation({
      total:amount('total'),reserve:amount('reserve'),cash:amount('cash'),funds:amount('funds'),
      stocks:amount('stocks'),budget:amount('budget'),sector:state.sector,share:amount('foreign',75),
      earliest:inputs.earliest?.value ?? '',horizon:source.horizon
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
    if (sig === state.signature && ctx.papers.allocations.at(-1)?.version === state.version) return
    const sample = receipt()
    if (!sample) return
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
      statuses[2].textContent = '这版还没存好。金额和日期仍在本页，先抄下草稿，检查浏览器的存储空间后再试。'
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
    const savedPaper = ctx.papers.allocations.length && ctx.papers.allocations.at(-1).version === state.version
    const done = Boolean(plan.valid && risk && review.valid && savedPaper && state.signature === signature())
    stages.forEach((stage,index)=>{stage.hidden = index !== state.stage; press(tabs[index],index === state.stage)})
    press(broad,!state.sector)
    press(sector,state.sector)
    inputs.foreign.parentElement.parentElement.hidden = !plan.hasBroad
    for (const [key,input] of Object.entries(inputs)) {
      if (input.type !== 'number') continue
      const ignore = key === 'foreign' && !plan.hasBroad
      const max = key === 'foreign' ? 75 : key === 'threshold' ? 100 : undefined
      input.setAttribute('aria-invalid',String(!ignore && Boolean(state.edited?.[key]) && !Number.isFinite(amount(key,max))))
    }
    if (!plan.horizonFits) statuses[0].textContent = '第 1 节填的期限在三年内。先全部留现金' + (pure ? '' : '，自选上限也填 0') + '，或回去重查期限和用款。'
    else if (plan.valid) {
      statuses[0].textContent = '总额对上了。汽车行业 ' + money(plan.held.industry) + '，海外部分 ' + money(plan.foreign)
        + '。' + (!pure ? '给下一笔留下的可用额度 ' + money(capacity(plan.budget,plan.stocks,companyLimit)) + '。' : '')
    } else if (Number.isFinite(plan.result.gap) && plan.result.gap > 0) statuses[0].textContent = '先补必需款。还差 ' + money(plan.result.gap) + '。'
    else if (Number.isFinite(plan.cash) && Number.isFinite(plan.result.cash) && !plan.cashMatches) {
      statuses[0].textContent = '总额未对上。照当前的指数' + (pure ? '' : '和自选') + '金额，不入市应写 ' + money(plan.result.cash) + '。'
    } else if (!pure && (!Number.isFinite(plan.stocks) || !Number.isFinite(plan.budget))) {
      statuses[0].textContent = '已分给自选的金额和自选上限都要填。没有就写 0，金额最多两位小数。'
    } else if (!pure && !plan.budgetFits && Number.isFinite(plan.result.free)) {
      statuses[0].textContent = '自选上限至少覆盖已分金额。还没用的额度不能超过长期现金 ' + money(plan.result.free) + '。'
    } else if (plan.hasBroad && !plan.foreignKnown) {
      statuses[0].textContent = '宽基中汽车行业已有 25%，海外部分与它不重叠。海外比例填 0 到 75%。'
    } else {
      statuses[0].textContent = '填齐金额和最早用钱日。有宽基时，查过成分再写海外比例。'
    }
    statuses[0].dataset.warning = String(!plan.valid && Number.isFinite(plan.total))
    finishPlan.disabled = !plan.valid
    news.forEach((button,index)=>press(button,index === state.event))
    const lossLine = amount('limit')
    const rows = plan.valid ? shockRows() : []
    peerAssumption.textContent = plan.hasBroad && Number.isFinite(plan.share)
      ? '两份宽基用同一海外比例 ' + format(plan.share) + '%，和汽车行业分开计。'
      : '对照宽基按题设，海外非汽车部分占 25%。'
    comparison.hidden = !rows[state.event]
    const seen = rows[state.event]
    if (seen) {
      const columns = [own,peer]
      const labels = ['本方案','同额全宽基']
      seen.forEach((loss,index)=>{
        columns[index].replaceChildren(el('span','',labels[index]),el('strong','','少 ' + amountText(loss,ctx.unit)),
          el('span','','还剩 ' + money(plan.total - loss)))
      })
    }
    const over = Number.isFinite(lossLine) && rows.find(([loss],index)=>state.seen.includes(index) && overLimit(loss,lossLine))
    statuses[1].dataset.warning = String(Boolean(over))
    statuses[1].textContent = over ? overMessage(over[0],lossLine,ctx.unit)
      : risk ? '三则消息都在线内。把下次复查写下来。'
        : '填损失上限，并各试一次。已经重放 ' + state.seen.length + ' 则。'
    finishStress.disabled = !risk
    renderReview(sample,review,done)
    savedSummary.hidden = !done
    if (done) {
      savedHeading.textContent = '已保存第 ' + state.version + ' 版'
      const nextAmount = capacity(plan.budget,plan.stocks,companyLimit)
      printLines(savedLines,[
        ['最早用钱日',plan.earliest],
        ['不入市，含留款',money(plan.cash)],
        ['指数基金',money(plan.funds)],
        ...(!pure ? [['已分给自选',money(plan.stocks)]] : []),
        ['汽车行业合计',money(plan.held.industry)],
        ['海外部分',money(plan.foreign)],
        ...rows.map(([loss],index)=>[events[index],'少 ' + amountText(loss,ctx.unit)]),
        ['可接受的损失上限',money(lossLine)],
        ['复查门槛',format(review.threshold)+' 个百分点'],
        ['费用上限',money(review.maxCost)],
        ['下次检查',review.nextDate + ' · ' + review.period],
        ['后续可用额度',money(nextAmount)],
        ...(!pure && Number.isFinite(companyLimit) ? [['S2 单家公司上限',money(companyLimit)]] : [])
      ])
    }
    save.disabled = !plan.valid || !risk || !review.valid || !sample || done
    complete(done)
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
      statuses[2].textContent = '填每多久查、偏多少才动、最高费用和下次检查日。'
      return
    }
    if (!sample) {
      statuses[2].textContent = '先回示范小票，选一天和实际占比。'
      return
    }
    const {demo,result,eligible,usingNew,pending,added} = sample
    sampleLabel.textContent = '用你的门槛试算示范账 · ' + (demo.quarter ? '3 月 31 日季末' : '3 月 15 日月中')
      + ' · ' + item + '原占 ' + format(demo.startingPct) + '%'
    const action = !eligible ? (demo.quarter ? '偏差还没到门槛' : '还没到复查日')
      : usingNew ? '只补新增资金' : result.blocked ? '超过费用上限，先不动'
        : pending ? '卖款到账后才能买' : !pure && !result.shares ? '不足一个卖出单位'
          : !result.units ? '不足一批，余额留下' : '按小票调整'
    const feesCaption = !pure && ctx.market === 'U' ? '费用和税款预留' : '费用'
    printLines(sampleLines,[
      ['相对目标的超出金额',money(result.over)],
      ['处理结果',action],
      ...(usingNew ? [['需新增补入',money(added)]] : []),
      ...(eligible && !usingNew && !result.blocked
        ? [...(!pure ? [['先卖',result.shares + ' 股 · ' + money(result.gross)]] : []),
          ['再买',result.units + ' 份宽基'],
          [pending ? '卖款待收' : '剩余现金',money(result.cash)]] : []),
      ...(result.blocked ? [['预计' + feesCaption,money(result.estimated)]] : []),
      ['本次' + feesCaption,money(result.cost)],
      ['示范长期总值',money(result.total + added)],
      [item + '现在占',format(usingNew ? 20 : result.pct) + '%']
    ])
    sampleDetail.textContent = (done ? '复查安排已保存。' : '复查门槛 ' + format(review.threshold) + ' 个百分点，费用限额 ' + money(review.maxCost) + '。')
      + (pending ? '买费等到账再核。' : !pure && ctx.market === 'U' && result.tax > 0 ? '其中预留税款 ' + money(result.tax) + ' 待核。' : '')
      + '示范账的金额单独记录。'
    statuses[2].textContent = changedReceipt && !done
      ? '示范小票已变。请核对试算后再保存，旧版会保留。'
      : '下次检查 ' + review.nextDate + '，复查约定会跟这版个人分配单一起保存。'
  }

  function refresh() {
    const oldReceipt = state.signature && state.savedReceipt !== JSON.stringify(lab.receiptSample)
    if (oldReceipt && checkShocks() && checkReview().valid) state.stage = 2
    update()
  }

  update()
  return {root,refresh,focus:()=>jump(state.stage === 2 ? stageHeadings[2] : heading)}
}
