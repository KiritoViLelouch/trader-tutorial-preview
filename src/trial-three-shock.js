import {el,keepInView} from './dom.js'
import {amountText,industryCapacity,movement,shock,unallocated} from './trial-three-math.js'
import {allocationDraft,control,field,group,live,press,readMoney} from './trial-three-envelope.js'

/** @param {import('./trial-frame.js').TrialContext} ctx @param {(ready:boolean)=>void} complete */
export function lab(ctx,complete) {
  const saved = allocationDraft(ctx)
  const hasPersonal = Boolean(saved.valid && ctx.book.sections['1']?.lab?.locked)
  const samples = [
    {name:'基金和汽车股',fund:4000,stocks:2000,sector:false},
    {name:'全买多行业基金',fund:6000,stocks:0,sector:false},
    {name:'全买汽车行业',fund:4000,stocks:2000,sector:true},
    {name:'全留现金',fund:0,stocks:0,sector:false}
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
  const allocator = group('选择哪份分法来试？')
  const reset = control('用第 1 节的分法',()=>{
    if (!hasPersonal) {
      start.textContent = '第 1 节还没留好要用的钱。先点一份示范试试，也可以回第 1 节补好。'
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
  const cash = field('你想一共留多少现金（' + ctx.unit + '）')
  const limit = field('一次最多能亏多少（' + ctx.unit + '）')
  const moreCash = control('试试多留一些现金',()=>{
    const {plan} = state
    changeCash(Math.min(plan.cash + 500, unallocated(plan.total,plan.stocks,0)))
  })
  const restoreCash = control('把示范现金改回原来的数',()=>{
    const sample = samples[Number(state.mode.slice(7))]
    if (sample) changeCash(10000 - sample.fund - sample.stocks)
  })
  cash.input.value = state.invalid.cash ? '' : String(state.plan.cash)
  limit.input.value = state.invalid.limit ? '' : String(state.limit)
  inputs.append(limit.label,cash.label,moreCash,restoreCash)
  const planTypes = group('这份分法用哪种基金？')
  const broad = control('改用多行业基金',()=>{state.sector = false; update(true)})
  const sector = control('改用汽车行业基金',()=>{state.sector = true; update(true)})
  planTypes.append(broad,sector)
  const news = group('一次试一条坏消息')
  const allHit = control('试试大家一起跌 20%',()=>selectNews('market'))
  const partHit = control('试试只有汽车行业跌 40%',()=>selectNews('industry'))

  /** @param {'market'|'industry'} event */
  function selectNews(event) {
    const key = JSON.stringify([state.mode,state.plan,state.sector,state.limit])
    if (state.newsRuns?.key !== key) state.newsRuns = {key,order:[]}
    if (!state.newsRuns.order.includes(event)) state.newsRuns.order.push(event)
    state.news = event
    update(true)
    if (!compareGrid.hidden) keepInView(compareGrid)
  }
  news.append(allHit,partHit)
  const comparisons = group('看哪份分法是怎么亏的？')
  const mine = control('这份分法',()=>{state.planView = 'mine'; update(true)})
  const peer = control('同样多的钱全买多行业基金',()=>{state.planView = 'peer'; update(true)})
  comparisons.append(mine,peer)
  const compareGrid = el('div','t3-shock-grid')
  const columns = ['这份分法','同样多的钱全买多行业基金'].map(name=>{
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
  const rows = ['指数基金','自己挑的股票'].map((name,index)=>{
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
  const sequence = el('p','t3-small')
  const next = el('p','t3-small')
  root.append(
    allocator,start,inputs,planTypes,el('p','t3-small','每次消息都从原来的金额算起。这里把自己挑的股票都当作汽车股。'),
    news,compareGrid,sequence,comparisons,details,status,inverse,next
  )

  /** @param {number} amount */
  function changeCash(amount) {
    const {plan} = state
    const maximum = unallocated(plan.total,plan.stocks,0)
    const invalid = !Number.isFinite(amount) || amount < plan.reserve || amount > maximum
    state.invalid.cash = invalid
    if (!invalid && plan.cash !== amount) {
      plan.cash = amount
      plan.fund = unallocated(plan.total,plan.stocks,amount)
      if (state.news) state.seen.cash = true
    }
    update(true)
  }
  cash.input.addEventListener('input',()=>changeCash(readMoney(cash.input.value)))
  limit.input.addEventListener('input',()=>{
    const value = readMoney(limit.input.value)
    state.invalid.limit = !Number.isFinite(value) || value < 0 || value > 1000000000
    if (!state.invalid.limit) state.limit = value
    update(true)
  })

  /** @param {boolean} changed */
  function update(changed) {
    const {plan} = state
    start.textContent = (state.mode === 'personal' ? '你的账原来有 ' : '这份示范原来有 ') + money(plan.total) + '。现金有 ' + money(plan.cash) + '，基金有 ' + money(plan.fund)
      + '，自己挑的股票有 ' + money(plan.stocks) + '。多留的现金从基金里拿，股票金额照旧。'
    const personal = state.mode === 'personal'
    const sample = personal ? null : samples[Number(state.mode.slice(7))]
    cash.label.hidden = !personal
    moreCash.hidden = personal || plan.cash >= unallocated(plan.total,plan.stocks,0)
    restoreCash.hidden = !sample || plan.cash === 10000 - sample.fund - sample.stocks
    if (!personal && state.invalid.cash) delete state.invalid.cash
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
    const order = state.newsRuns?.key === JSON.stringify([state.mode,plan,state.sector,state.limit]) ? state.newsRuns.order : []
    sequence.hidden = !resultsVisible
    const tested = order.map((/** @type {'market'|'industry'} */ event)=>({
      name:event === 'market' ? '大家一起跌' : '只有汽车行业跌',
      loss:shock(plan.total,plan.fund,plan.stocks,state.sector,event === 'industry',state.limit)
    }))
    const firstOver = tested.find((/** @type {{loss:ReturnType<typeof shock>}} */ item)=>item.loss.excess > 0)
    sequence.textContent = !tested.length ? '改过金额或基金后，再点上面两条消息对照。'
      : tested.map((/** @type {{name:string,loss:ReturnType<typeof shock>}} */ item)=>item.name + '，少了 ' + money(item.loss.loss)).join('。') + '。'
        + (firstOver ? '先超过你写的数的是「' + firstOver.name + '」。'
          : tested.length === 2 ? '两次都没有超过你写的数。' : '再点另一条消息，和这次比一比。')
    inverse.hidden = !resultsVisible || state.news !== 'industry'
    if (!inverse.hidden) {
      const {cap,extra} = industryCapacity(state.limit,plan.fund + plan.stocks)
      inverse.textContent = '如果全放汽车行业，按这次跌 40% 算，最多放 ' + money(state.limit) + ' ÷ 40%，约 ' + money(cap)
        + (extra > 0 ? '。比你现在投的钱少 ' + money(extra) + '，这部分可以留在现金里。'
          : '。你现在投的钱还在这个数以内。')
    }
    if (!resultsVisible) {
      status.textContent = state.invalid.cash
        ? '请把现金改成 ' + money(plan.reserve) + ' 到 ' + money(unallocated(plan.total,plan.stocks,0)) + ' 之间的数，最多两位小数。'
        : invalid ? '最多能亏多少那一栏请填 0 或正数，最多两位小数，别超过十亿。'
          : '先点一条消息，看看两个分法各少了多少。'
    } else {
      const industryOnly = state.news === 'industry'
      const results = [
        shock(plan.total,plan.fund,plan.stocks,state.sector,industryOnly,state.limit),
        shock(plan.total,plan.fund + plan.stocks,0,false,industryOnly,state.limit)
      ]
      const selected = state.planView === 'mine' ? 0 : 1
      const current = results[selected]
      const scale = Math.max(results[0].loss,results[1].loss,state.limit,1) * 1.08
      capLabel.textContent = '黄线标出你最多能亏多少：' + money(state.limit)
      results.forEach((item,index)=>{
        const column = columns[index]
        column.node.dataset.current = String(index === selected)
        column.loss.textContent = movement(-item.loss,ctx.unit)
        column.loss.dataset.move = item.loss ? 'down' : 'flat'
        column.rest.textContent = '还剩 ' + money(item.remaining)
        column.line.textContent = item.loss === 0 && plan.fund + plan.stocks === 0 ? '钱全在现金里，这次没亏'
          : item.excess > 0 ? '比你能承受的多亏了 ' + money(item.excess) : item.atLimit ? '刚好亏到你写的数' : '还没亏到你写的数'
        column.line.dataset.warning = String(item.excess > 0)
        column.fill.style.inlineSize = 50 * item.loss / scale + '%'
        column.marker.style.insetInlineEnd = 50 + 50 * state.limit / scale + '%'
      })
      const own = selected === 0
      const fund = own ? plan.fund : plan.fund + plan.stocks
      const stocks = own ? plan.stocks : 0
      const fundPct = industryOnly && (!own || !state.sector) ? 25 : 100
      const fall = industryOnly ? 40 : 20
      rows[0].title.textContent = '指数基金少了 ' + money(current.fundLoss)
      rows[1].title.textContent = '自己挑的股票少了 ' + money(current.stockLoss)
      rows[0].explanation.textContent = money(fund) + ' × 受影响部分 ' + fundPct + '% × 跌幅 ' + fall + '%。'
      rows[1].explanation.textContent = money(stocks) + ' × 跌幅 ' + fall + '%。'
      status.textContent = (own ? '这份分法' : '同样多的钱全买多行业基金') + '还剩 ' + money(current.remaining) + '。'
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
    next.textContent = ready ? '你已经分开试过两条消息。' + (state.mode === 'personal' ? '填分钱的单子时，可以用这份分法。' : '你写过的分法还在，用它可以填分钱的单子。')
      : '接着换成汽车行业基金，试汽车下跌。再点「同样多的钱全买多行业基金」，最后多留一点现金，看看少亏了多少。'
    complete(ready)
    if (changed) ctx.save()
  }

  update(false)
  return root
}
