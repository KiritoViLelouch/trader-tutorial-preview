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
  const item = pure ? '留着的现金' : '自己挑的股票'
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
  const demoTitle = el('h3','','先看这张示范账')
  /** @type {ReturnType<typeof allocationTicket>} */
  let ticket
  const calendar = group('今天是哪一天？')
  const middle = control('3 月 15 日',()=>{state.quarter = false; update(true)})
  const quarter = control('3 月 31 日，季末',()=>{state.quarter = true; update(true)})
  calendar.append(middle,quarter)
  const percentages = group('看看' + item + '占多少')
  const choices = [24,25,40].map(pct=>control(pct + '%',()=>{
    state.pct = pct
    state.selected = true
    update(true)
  }))
  percentages.append(...choices)
  const stamps = el('div','t3-stamps')
  const seals = ['到了约好要看的日子吗？','比目标多得够多吗？'].map(label=>{
    const seal = el('div','t3-stamp')
    const answer = el('strong')
    seal.append(el('span','t3-small',label),answer)
    stamps.append(seal)
    return {seal,answer}
  })
  const choicesRow = group('这次拿什么钱买基金？')
  const regular = control(pure ? '用多出来的现金' : '先卖多出来的股票',()=>{state.addOnly = false; update(true)})
  const add = control('只用新存进来的钱',()=>{state.addOnly = true; update(true)})
  choicesRow.append(regular,add)
  const clearing = group('卖股票的钱现在能买基金吗？')
  const pending = control('卖股票的钱还不能买基金',()=>{state.available = false; update(true)})
  const settled = control('卖股票的钱已经能买基金',()=>{state.available = true; update(true)})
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
  fees.append(el('summary','','看看费用怎么算'),items)
  slip.append(slipTitle,lines,fees,balance,explain)
  const status = live()
  const next = el('p','t3-small')
  const open = control('去写分钱的单子',()=>switchScreen(true))
  const back = control('回来看示范账',()=>switchScreen(false))
  const ticketHost = el('div','t3-ticket-stage')
  demo.append(
    demoTitle,
    el('p','','这张示范账上有 ' + money(10000) + '。约好让' + item + '占 20%，在季末看一次。比目标多了 5 个百分点或更多，才考虑调。'),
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
    next.textContent = done ? '这几种改法都试过了，可以去写分钱的单子。'
      : '先试 3 月 15 日的 25%。再选 3 月 31 日，试 24%、25% 和 40%，最后点「只用新存进来的钱」。'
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
    seals[0].answer.textContent = state.quarter ? '今天是季末' : '今天还没到季末'
    seals[1].seal.dataset.stamped = String(state.selected && enough)
    seals[1].answer.textContent = state.selected ? (enough ? '已经多了至少 5 个百分点' : '还没多到 5 个百分点') : '先选一个占比'
    status.textContent = state.selected ? item + '占 ' + state.pct + '%，比目标高 ' + deviation + ' 个百分点，多出来 ' + money(result.over) + '。'
      + (result.trigger ? '日子到了，偏得也够多。选一种办法试着调。' : '这次先记下来，分法照旧。')
      : '先选日期，再选一个占比。'
    choicesRow.hidden = !state.selected || !result.trigger
    clearing.hidden = !state.selected || !result.trigger || pure || state.addOnly || !result.shares
    slip.hidden = !state.selected || !result.trigger
    fees.hidden = !result.trigger || state.addOnly || (pure ? !result.buyFee : !result.shares)
    const entries = []
    if (state.addOnly) {
      const added = newCash(state.pct)
      slipTitle.textContent = '季末占 ' + state.pct + '%。这是用新钱买基金的模拟单子。'
      entries.push([item + '原来有', money(10000 * state.pct / 100)],['买基金还需要',money(added)],['加完一共有',money(10000 + added)])
      balance.textContent = '补够以后，' + item + '占 20.00%'
      explain.textContent = '' + item + '的金额照旧，新钱都用来买基金。这里算调回目标一共要补多少，先不算买入费用。'
    } else {
      slipTitle.textContent = '季末占 ' + state.pct + '%。这是调一调的模拟单子。'
      const sale = result.shares > 0 ? result.shares + ' 股，' + money(result.gross) : '0 股'
      entries.push([pure ? '留多少现金买基金' : '先卖出多少股票',pure ? money(result.over) : sale])
      entries.push(['再买多少基金',result.units + ' 份多行业基金'])
      entries.push([!pure && !state.available && result.shares > 0 ? '卖股票后暂时不能用的钱' : '买完还剩多少现金',money(result.cash)])
      balance.textContent = item + '现在占 ' + format(result.pct) + '%'
      if (!pure && result.shares === 0) {
        explain.textContent = ctx.market === 'A' ? '这次要卖的凑不够 100 股，题里按一手 100 股算，先留着原来的股票。' : '这次要卖的凑不够一整股，先留着原来的股票。'
      } else if (!pure && !state.available) {
        explain.textContent = '卖股票的钱现在还不能拿来买基金。先记下这次差多少，等这笔钱能用了再买。'
      } else if (result.units === 0) {
        explain.textContent = '扣完买基金的费用，钱还不够买一整批。把钱留在现金里，记下现在差多少。'
      } else {
        explain.textContent = '扣除本次' + (!pure && ctx.market === 'U' ? '费用和先留出来的税款' : '费用') + '后，长期的钱还剩 ' + money(result.total) + '。'
      }
      if (pure) {
        items.textContent = '买基金的费用 ' + money(result.buyFee) + '。每批 100 份，每份 ' + money(1) + '。'
      } else if (ctx.market === 'A') {
        items.textContent = '佣金 ' + money(result.commission) + '、过户费 ' + money(result.transfer)
          + '、印花税 ' + money(result.tax) + '。卖完实际收到 ' + money(result.net) + '，买基金的费用 ' + money(result.buyFee)
          + '，这次费用一共 ' + money(result.cost) + '。'
      } else {
        items.textContent = '卖股票的费用 ' + money(result.commission) + '，先留出来的税款 ' + money(result.tax)
          + '还要核对。卖完能用的钱是 ' + money(result.net) + '、买基金的费用 ' + money(result.buyFee)
          + '，费用加上先留的税合计 ' + money(result.cost) + '。'
      }
      if (result.units) {
        const budget = pure ? result.over : result.net
        items.textContent += '（' + money(budget) + ' − ' + money(result.buyFee) + '）÷ 每批 ' + money(100)
          + '，只买得起整批，共 ' + result.units / 100 + ' 批。'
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
