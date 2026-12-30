import {el,keepInView} from './dom.js'
import {amountText,industryCapacity,movement,shock,unallocated} from './trial-three-math.js'
import {allocationDraft,control,field,group,live,press} from './trial-three-envelope.js'

/** @param {import('./trial-frame.js').TrialContext} ctx @param {(ready:boolean)=>void} complete */
export function lab(ctx,complete) {
  const saved = allocationDraft(ctx)
  const hasPersonal = Boolean(saved.valid && ctx.book.sections['1']?.lab?.locked)
  const samples = [
    {name:'示范 · 混合宽基',fund:4000,stocks:2000,sector:false},
    {name:'示范 · 全宽基',fund:6000,stocks:0,sector:false},
    {name:'示范 · 六行同业',fund:4000,stocks:2000,sector:true},
    {name:'示范 · 全留现金',fund:0,stocks:0,sector:false}
  ]
  const example = (/** @type {typeof samples[number]} */ sample) => ({
    total:10000,reserve:4000,cash:10000 - sample.fund - sample.stocks,fund:sample.fund,
    stocks:sample.stocks,sector:sample.sector,earliest:2,valid:true
  })
  const initial = hasPersonal ? saved : example(samples[0])
  const state = ctx.state.lab ??= {}
  state.plan ??= {...initial}
  state.mode ??= hasPersonal ? 'personal' : 'sample-0'
  state.examples ??= {}
  const sourceKey = JSON.stringify(saved)
  if (state.sourceKey !== sourceKey) {
    state.sourceKey = sourceKey
    state.personal = hasPersonal ? {...saved,sector:false} : null
    if (state.mode === 'personal') {
      state.mode = hasPersonal ? 'personal' : 'sample-0'
      state.plan = {...initial}
      state.sector = false
    }
  }
  state.limit ??= 1500
  state.news ??= ''
  state.sector ??= false
  state.planView ??= 'mine'
  state.details ??= {}
  state.seen ??= {}
  state.invalid ??= {}

  const root = el('section','t3 t3-shock')
  const money = (/** @type {number} */ value) => amountText(value,ctx.unit)
  const start = el('p','t3-small')
  const allocator = group('选择个人分法或独立示范')
  const reset = control('我的第 1 节分法',()=>{
    if (!hasPersonal) {
      start.textContent = '第 1 节还没有可带入的分配。可以先试下方示范。'
      return
    }
    choosePlan('personal',state.personal ?? saved)
  })
  const examples = samples.map((sample,index)=>control(sample.name,()=>{
    const mode = 'sample-' + index
    choosePlan(mode,state.examples[mode] ?? example(sample))
  }))
  allocator.append(reset,...examples)
  /** @param {string} mode @param {import('./trial-three-envelope.js').Draft & {sector?:boolean}} plan */
  function choosePlan(mode,plan) {
    if (state.mode === mode) return
    state.mode = mode
    state.plan = {...plan}
    state.sector = Boolean(plan.sector)
    delete state.invalid.cash
    cash.input.value = String(state.plan.cash)
    cash.input.setAttribute('aria-invalid','false')
    update(true)
  }
  const inputs = el('div','t3-fields')
  const cash = field('留在现金（' + ctx.unit + '）')
  const limit = field('我的损失上限（' + ctx.unit + '）')
  cash.input.value = state.invalid.cash ? '' : String(state.plan.cash)
  limit.input.value = state.invalid.limit ? '' : String(state.limit)
  inputs.append(cash.label,limit.label)
  const planTypes = group('本方案持有的指数类型')
  const broad = control('宽基',()=>{state.sector = false; update(true)})
  const sector = control('汽车行业指数',()=>{state.sector = true; update(true)})
  planTypes.append(broad,sector)
  const news = group('分别重放两则消息')
  const allHit = control('全市场跌 20%',()=>selectNews('market'))
  const partHit = control('只有汽车行业跌 40%',()=>selectNews('industry'))

  /** @param {'market'|'industry'} event */
  function selectNews(event) {
    state.news = event
    update(true)
    if (!compareGrid.hidden) keepInView(compareGrid)
  }
  news.append(allHit,partHit)
  const comparisons = group('查看哪一份的损失明细')
  const mine = control('本方案',()=>{state.planView = 'mine'; update(true)})
  const peer = control('同额全宽基',()=>{state.planView = 'peer'; update(true)})
  comparisons.append(mine,peer)
  const compareGrid = el('div','t3-shock-grid')
  const columns = ['本方案','同额全宽基'].map(name=>{
    const node = el('div','t3-shock-plan')
    const loss = el('p','t3-upshot')
    const bar = el('div','t3-damage')
    const fill = el('span','t3-damage-fill')
    const marker = el('span','t3-damage-cap')
    const zero = el('span','t3-damage-zero','0')
    bar.setAttribute('aria-hidden','true')
    bar.dataset.move = 'down'
    bar.append(fill,marker,zero)
    const rest = el('p','t3-small')
    const line = el('p','t3-small')
    node.append(el('p','t3-plan-name',name),loss,bar,rest,line)
    compareGrid.append(node)
    return {node,loss,fill,marker,rest,line}
  })
  const capLabel = el('p','t3-small t3-damage-label')
  compareGrid.append(capLabel)
  const details = el('div','t3-damage-lines')
  const rows = ['指数基金','自选'].map((name,index)=>{
    const row = el('details')
    row.open = Boolean(state.details[index])
    const title = el('summary','',name)
    const explanation = el('p','t3-small')
    row.addEventListener('toggle',()=>{
      if (Boolean(state.details[index]) === row.open) return
      state.details[index] = row.open
      update(true)
    })
    row.append(title,explanation)
    details.append(row)
    return {title,explanation}
  })
  const status = live()
  const inverse = el('p','t3-small')
  const next = el('p','t3-small')
  root.append(
    allocator,start,inputs,planTypes,el('p','t3-small','每次从同一份原账重放。自选都算汽车股。'),
    news,compareGrid,comparisons,details,status,inverse,next
  )

  cash.input.addEventListener('input',()=>{
    const {plan} = state
    const amount = cash.input.valueAsNumber
    const maximum = unallocated(plan.total,plan.stocks,0)
    const invalid = !Number.isFinite(amount) || amount < plan.reserve || amount > maximum || cash.input.validity.stepMismatch
    state.invalid.cash = invalid
    if (!invalid && plan.cash !== amount) {
      plan.cash = amount
      plan.fund = unallocated(plan.total,plan.stocks,amount)
      if (state.news) state.seen.cash = true
    }
    update(true)
  })
  limit.input.addEventListener('input',()=>{
    const value = limit.input.valueAsNumber
    state.invalid.limit = !Number.isFinite(value) || value < 0 || value > 1000000000 || limit.input.validity.stepMismatch
    if (!state.invalid.limit) state.limit = value
    update(true)
  })

  /** @param {boolean} changed */
  function update(changed) {
    const {plan} = state
    start.textContent = (state.mode === 'personal' ? '你的原账 ' : '示范原账 ') + money(plan.total) + '。分给现金 ' + money(plan.cash) + '、指数 ' + money(plan.fund)
      + '、自选 ' + money(plan.stocks) + '。改单上的现金会调节指数金额，自选保持原额。'
    cash.input.min = String(plan.reserve)
    cash.input.max = String(unallocated(plan.total,plan.stocks,0))
    cash.input.setAttribute('aria-invalid',String(Boolean(state.invalid.cash)))
    limit.input.setAttribute('aria-invalid',String(Boolean(state.invalid.limit)))
    press(reset,state.mode === 'personal')
    examples.forEach((button,index)=>press(button,state.mode === 'sample-' + index))
    press(broad,!state.sector)
    press(sector,state.sector)
    press(allHit,state.news === 'market')
    press(partHit,state.news === 'industry')
    press(mine,state.planView === 'mine')
    press(peer,state.planView === 'peer')
    const invalid = state.invalid.cash || state.invalid.limit
    const resultsVisible = Boolean(state.news && !invalid)
    compareGrid.hidden = !resultsVisible
    comparisons.hidden = !resultsVisible
    details.hidden = !resultsVisible
    status.dataset.warning = String(Boolean(invalid))
    inverse.hidden = !resultsVisible || state.news !== 'industry'
    if (!inverse.hidden) {
      const {cap,extra} = industryCapacity(state.limit,plan.fund + plan.stocks)
      inverse.textContent = '如果全放汽车行业，按这次跌 40% 算，最多放 ' + money(state.limit) + ' ÷ 40%，约 ' + money(cap)
        + (extra > 0 ? '。比目前入市额少 ' + money(extra) + '，这份差额可以留现金。'
          : '。目前入市额在这个限额以内。')
    }
    if (!resultsVisible) {
      status.textContent = state.invalid.cash
        ? '现金须在 ' + money(plan.reserve) + ' 到 ' + money(unallocated(plan.total,plan.stocks,0)) + ' 之间，最多两位小数。'
        : invalid ? '损失上限填零或正数，最多两位小数，金额不超过十亿。'
          : '选一则消息，两份分法会一起重放。'
    } else {
      const industryOnly = state.news === 'industry'
      const results = [
        shock(plan.total,plan.fund,plan.stocks,state.sector,industryOnly,state.limit),
        shock(plan.total,plan.fund + plan.stocks,0,false,industryOnly,state.limit)
      ]
      const selected = state.planView === 'mine' ? 0 : 1
      const current = results[selected]
      const scale = Math.max(results[0].loss,results[1].loss,state.limit,1) * 1.08
      capLabel.textContent = '黄线是损失上限 ' + money(state.limit)
      results.forEach((item,index)=>{
        const column = columns[index]
        column.node.dataset.current = String(index === selected)
        column.loss.textContent = movement(-item.loss,ctx.unit)
        column.loss.dataset.move = item.loss ? 'down' : 'flat'
        column.rest.textContent = '余 ' + money(item.remaining)
        column.line.textContent = item.loss === 0 && plan.fund + plan.stocks === 0 ? '无直接损失'
          : item.excess > 0 ? '超线 ' + money(item.excess) : item.atLimit ? '刚好到线' : '在线内'
        column.line.dataset.warning = String(item.excess > 0)
        column.fill.style.inlineSize = 50 * item.loss / scale + '%'
        column.marker.style.insetInlineEnd = 50 + 50 * state.limit / scale + '%'
      })
      const own = selected === 0
      const fund = own ? plan.fund : plan.fund + plan.stocks
      const stocks = own ? plan.stocks : 0
      const fundPct = industryOnly && (!own || !state.sector) ? 25 : 100
      const fall = industryOnly ? 40 : 20
      rows[0].title.textContent = '指数基金少 ' + money(current.fundLoss)
      rows[1].title.textContent = '自选少 ' + money(current.stockLoss)
      rows[0].explanation.textContent = money(fund) + ' × 受影响部分 ' + fundPct + '% × 跌幅 ' + fall + '%。'
      rows[1].explanation.textContent = money(stocks) + ' × 跌幅 ' + fall + '%。'
      status.textContent = (own ? '本方案' : '同额全宽基') + '还剩 ' + money(current.remaining) + '。'
        + columns[selected].line.textContent + '。'
      if (changed) {
        state.seen[state.news] = true
        if (industryOnly && state.sector) state.seen.sector = true
        if (selected === 1) state.seen.peer = true
      }
    }
    if (changed && !invalid) {
      const draft = {...plan,sector:state.sector,limit:state.limit}
      if (state.mode === 'personal') {
        state.personal = draft
        ctx.book.stressDraft = draft
      } else state.examples[state.mode] = draft
    }
    const ready = Boolean(!invalid && state.seen.market && state.seen.industry && state.seen.sector && state.seen.peer && state.seen.cash)
    next.textContent = ready ? '两则消息已重放。' + (state.mode === 'personal' ? '后面可用这份分法填分配单。' : '示范不会改动你的分法。')
      : '试过两则消息后，再换行业指数，查看同额全宽基，最后改一次留在现金的钱。'
    complete(ready)
    if (changed) ctx.save()
  }

  update(false)
  return root
}
