import {el,jump} from './dom.js'
import {adjust,format,newCash} from './trial-three-math.js'
import {allocationDraft,control,group,live,press} from './trial-three-envelope.js'
import {allocationTicket} from './trial-three-ticket.js'

/** @param {import('./trial-frame.js').TrialContext} ctx */
export function purePlan(ctx) {
  const plan = ctx.book.stressDraft ?? allocationDraft(ctx)
  return Boolean(plan.valid && plan.stocks === 0)
}

/** @param {import('./trial-frame.js').TrialContext} ctx @param {(ready:boolean)=>void} complete */
export function lab(ctx,complete) {
  const state = ctx.state.lab ??= {}
  const pure = purePlan(ctx)
  const item = pure ? '长期现金' : '自选'
  const money = (/** @type {number} */ value) => format(value) + ' ' + ctx.unit
  state.quarter ??= false
  state.pct ??= 24
  state.selected ??= false
  state.available ??= true
  state.addOnly ??= false
  state.seen ??= {}
  state.openTicket ??= false

  const root = el('section','t3 t3-rebalance')
  const demo = el('div','t3-ticket-stage')
  const demoTitle = el('h3','','先对示范账')
  /** @type {ReturnType<typeof allocationTicket>} */
  let ticket
  const calendar = group('翻到检查日')
  const middle = control('第 3 月 15 日',()=>{state.quarter = false; update(true)})
  const quarter = control('第 3 月 31 日 · 季末',()=>{state.quarter = true; update(true)})
  calendar.append(middle,quarter)
  const percentages = group('本次' + item + '占比')
  const choices = [24,25,40].map(pct=>control(pct + '%',()=>{
    state.pct = pct
    state.selected = true
    update(true)
  }))
  percentages.append(...choices)
  const stamps = el('div','t3-stamps')
  const seals = ['到复查日','偏得够多'].map(label=>{
    const seal = el('div','t3-stamp')
    const answer = el('strong')
    seal.append(el('span','t3-small',label),answer)
    stamps.append(seal)
    return {seal,answer}
  })
  const choicesRow = group('调整资金从哪里来')
  const regular = control(pure ? '用超出的现金' : '卖出超出的部分',()=>{state.addOnly = false; update(true)})
  const add = control('只用新增现金',()=>{state.addOnly = true; update(true)})
  choicesRow.append(regular,add)
  const clearing = group('本次卖款能用吗？')
  const pending = control('卖款待收',()=>{state.available = false; update(true)})
  const settled = control('卖款已可用',()=>{state.available = true; update(true)})
  clearing.append(pending,settled)
  const slip = el('div','t3-slip')
  slip.setAttribute('role','status')
  slip.setAttribute('aria-atomic','true')
  const slipTitle = el('p','t3-small')
  const lines = el('dl')
  const balance = el('p','t3-upshot')
  const explain = el('p','t3-small')
  const fees = el('details')
  const items = el('p')
  fees.append(el('summary','','拆开费用'),items)
  slip.append(slipTitle,lines,fees,balance,explain)
  const status = live()
  const next = el('p','t3-small')
  const open = control('填写我的分配单',()=>switchScreen(true))
  const back = control('← 返回示范小票',()=>switchScreen(false))
  const ticketHost = el('div','t3-ticket-stage')
  demo.append(
    demoTitle,
    el('p','','示范长期账 ' + money(10000) + '，目标' + item + '占 20%。每季末查，至少偏 5 个百分点才考虑动。'),
    calendar,percentages,stamps,status,choicesRow,clearing,slip,next,open
  )
  root.append(demo,ticketHost)
  ticket = allocationTicket(ctx,pure,(ready)=>{
    state.ticketReady = ready
    syncCompletion()
  })
  ticketHost.append(back,ticket.root)

  /** @param {boolean} showTicket */
  function switchScreen(showTicket) {
    state.openTicket = showTicket
    refreshTicket()
    if (showTicket) ticket.focus()
    else jump(demoTitle)
    ctx.save()
  }
  function refreshTicket() {
    demo.hidden = state.openTicket
    ticketHost.hidden = !state.openTicket
    if (state.openTicket) ticket.refresh()
  }

  function syncCompletion() {
    const done = Boolean(state.seen.mid && state.seen.near && state.seen.boundary && state.seen.far && state.seen.add)
    open.disabled = !done
    next.textContent = done ? '两枚章和收据已经对过，可以填自己的分配单。'
      : '依次试月中 25%、季末 24%、25%、40%，再试只用新增现金。'
    complete(Boolean(done && state.ticketReady))
  }

  /** @param {boolean} changed */
  function update(changed) {
    const result = adjust(ctx.market,state.pct,pure,state.quarter,state.available)
    const deviation = state.pct - 20
    const enough = deviation >= 5
    press(middle,!state.quarter)
    press(quarter,state.quarter)
    choices.forEach((choice,index)=>press(choice,state.selected && state.pct === [24,25,40][index]))
    press(regular,!state.addOnly)
    press(add,state.addOnly)
    press(pending,!state.available)
    press(settled,state.available)
    seals[0].seal.dataset.stamped = String(state.quarter)
    seals[0].answer.textContent = state.quarter ? '已到季末' : '还没到'
    seals[1].seal.dataset.stamped = String(state.selected && enough)
    seals[1].answer.textContent = state.selected ? (enough ? '已到门槛' : '低于门槛') : '等选占比'
    status.textContent = state.selected ? item + '占 ' + state.pct + '%，偏高 ' + deviation + ' 个百分点，差 ' + money(result.over) + '。'
      + (result.trigger ? '两枚章齐了，先看交易条件。' : '先记下，保留原分法。')
      : '先翻日期，再选一张实际占比。'
    choicesRow.hidden = !state.selected || !result.trigger
    clearing.hidden = !state.selected || !result.trigger || pure || state.addOnly || !result.shares
    slip.hidden = !state.selected || !result.trigger
    fees.hidden = !result.trigger || state.addOnly || (pure ? !result.buyFee : !result.shares)
    const entries = []
    if (state.addOnly) {
      const added = newCash(state.pct)
      slipTitle.textContent = '季末 ' + state.pct + '% · 新增现金试算 · 模拟数据'
      entries.push(['原' + item, money(10000 * state.pct / 100)],['低的一边需补',money(added)],['合计',money(10000 + added)])
      balance.textContent = '补足后占 20.00%'
      explain.textContent = '原' + item + '不动，新增资金补到宽基一边。这里算的是补足目标还需多少钱，忽略买入费用，不要求另找钱。'
    } else {
      slipTitle.textContent = '季末 ' + state.pct + '% · 调整小票 · 模拟数据'
      const sale = result.shares > 0 ? result.shares + ' 股，' + money(result.gross) : '0 股'
      entries.push([pure ? '划出买入预算' : '先卖',pure ? money(result.over) : sale])
      entries.push(['再买',result.units + ' 份宽基'])
      entries.push([!pure && !state.available && result.shares > 0 ? '待收卖款' : '余下现金',money(result.cash)])
      balance.textContent = item + '余 ' + format(result.pct) + '%'
      if (!pure && result.shares === 0) {
        explain.textContent = ctx.market === 'A' ? '差额不足一手，按题设保留原持股。' : '差额不足整股，保留原持股。'
      } else if (!pure && !state.available) {
        explain.textContent = '卖款还待收，先记录偏差。到账后才能买基金。'
      } else if (result.units === 0) {
        explain.textContent = '扣掉买费后凑不够一批，保留余额并记下偏差。'
      } else {
        explain.textContent = '扣除本次' + (!pure && ctx.market === 'U' ? '费用和税款预留' : '费用') + '后，长期可分配总值 ' + money(result.total) + '。'
      }
      if (pure) {
        items.textContent = '买费 ' + money(result.buyFee) + '。每批 100 份，每份 ' + money(1) + '。'
      } else if (ctx.market === 'A') {
        items.textContent = '佣金 ' + money(result.commission) + '、过户费 ' + money(result.transfer)
          + '、印花税 ' + money(result.tax) + '。净收 ' + money(result.net) + '，买费 ' + money(result.buyFee)
          + '，本次合计 ' + money(result.cost) + '。'
      } else {
        items.textContent = '卖费 ' + money(result.commission) + '，预留税款 ' + money(result.tax)
          + ' 待核。净可分配卖款 ' + money(result.net) + '、买费 ' + money(result.buyFee)
          + '，费用和预留共 ' + money(result.cost) + '。'
      }
      if (result.units) {
        const budget = pure ? result.over : result.net
        items.textContent += '（' + money(budget) + ' − ' + money(result.buyFee) + '）÷ 每批 ' + money(100)
          + '，向下取整得 ' + result.units / 100 + ' 批。'
      }
    }
    lines.replaceChildren(...entries.flatMap(([name,value])=>[el('dt','',name),el('dd','',value)]))
    if (changed && state.selected) {
      if (!state.quarter && state.pct === 25) state.seen.mid = true
      if (state.quarter && state.pct === 24) state.seen.near = true
      if (state.quarter && state.pct === 25 && !state.addOnly) state.seen.boundary = true
      if (state.quarter && state.pct === 40 && !state.addOnly) state.seen.far = true
      if (result.trigger && state.addOnly) state.seen.add = true
    }
    if (state.selected) {
      const addOnly = Boolean(result.trigger && state.addOnly)
      const hasSale = Boolean(result.trigger && !addOnly && !pure && result.shares)
      state.receiptSample = {
        sample:true,pure,startingPct:state.pct,quarter:state.quarter,addOnly,
        available:!hasSale || state.available
      }
    }
    ticket.refresh()
    syncCompletion()
    if (changed) ctx.save()
  }

  update(false)
  refreshTicket()
  return root
}
