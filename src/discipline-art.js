import {confirmTrade} from './dialog.js'
import {el, keepInView} from './dom.js'
import {planOutcome, parseTrigger, reaction} from './discipline.js'
import {artAction, artChoices, live, signedWhole, yuan} from './stock-art.js'
import {chart, numericInput, svg, textInput} from './widgets.js'

/** @typedef {'follow'|'wait'} Choice */
/** @typedef {{trigger:number, reason:string}} Plan */
/** @typedef {{plan?:Plan, planDraft?:{trigger:string, reason:string}, route?:number, decisions?:Partial<Record<number,Choice>>}} DisciplineState */

const routes = ['走势 1', '走势 2', '走势 3', '走势 4']
const choiceLabels = {follow: '照做，按计划卖完', wait: '再等等，到最后卖'}
const priceLabels = ['买入', '该卖了', '后来', '最后']
const maxReason = 80

/** @param {number[]} prices */
function pricePath(prices) {
  const graphic = chart(prices.map((price, index) => priceLabels[index] + ' ' + yuan(price)).join('，'), 'art-fixed-chart')
  graphic.setAttribute('viewBox', '0 0 320 108')
  const low = Math.min(...prices)
  const spread = Math.max(...prices) - low || 1
  const points = prices.map((price, index) => ({x: 32 + 85 * index, y: 74 - 44 * (price - low) / spread}))
  graphic.append(svg('polyline', {
    class: 'chart-curve', points: points.map(({x, y}) => x + ',' + y).join(' ')
  }))
  points.forEach(({x, y}, index) => {
    graphic.append(svg('circle', {class: 'chart-dot', cx: x, cy: y, r: 3}),
      svg('text', {class: 'chart-label', x, y: y - 8, 'text-anchor': 'middle'}, yuan(prices[index])),
      svg('text', {class: 'chart-tick', x, y: 101, 'text-anchor': 'middle'}, priceLabels[index]))
  })
  return graphic
}

/** @param {DisciplineState} state @param {()=>void} save */
export function disciplineArt(state, save) {
  const card = el('div', 'widget-card art-card measure')
  const editor = el('details')
  const summary = el('summary')
  const form = el('form')
  const trigger = numericInput('跌到几元就认错，准备卖掉？填 70 到 99 的整数', '元', 'plan-trigger')
  const reason = textInput('到时你会怎么做？为什么？', 'plan-reason')
  trigger.input.inputMode = 'numeric'
  reason.input.maxLength = maxReason
  reason.input.rows = 2
  reason.input.placeholder = '例如，卖掉 5 股，因为再跌就超过我的预算。'
  const savedPlan = live(el('p', 'widget-note'))
  const error = live(el('p', 'widget-note'))
  const saveButton = el('button', 'art-action art-action-main', '保存计划')
  saveButton.type = 'submit'
  form.append(trigger.node, reason.node, savedPlan, error, saveButton)
  editor.append(summary, form)

  const replay = el('section')
  replay.setAttribute('aria-label', '试试股价有四种不同的走法时，你会怎么做')
  const prompt = live(el('p', 'art-explain'))
  prompt.tabIndex = -1
  const buttons = el('div', 'art-actions')
  buttons.append(artAction(choiceLabels.follow, () => {
    const plan = currentPlan()
    if (!plan) return
    confirmTrade({side:'sell',quantity:5,price:planOutcome(plan.trigger,routeIndex()).first,
      description:'按买家现在肯出的价钱，卖掉手里全部 5 股。'},() => choose('follow'))
  }, 'secondary'),
    artAction(choiceLabels.wait, () => choose('wait'), 'secondary'))
  const results = el('div')
  const scenarios = artChoices('换一种走势，试试你的计划', routes, index => {
    state.route = index
    render()
    save()
    keepInView(results.hidden ? prompt : results)
  }, true)
  replay.append(scenarios.node, prompt, buttons, results)
  card.append(editor, replay)

  const previous = currentPlan()
  trigger.input.value = typeof state.planDraft?.trigger === 'string'
    ? state.planDraft.trigger : previous ? String(previous.trigger) : ''
  reason.input.value = typeof state.planDraft?.reason === 'string'
    ? state.planDraft.reason.slice(0, maxReason) : previous?.reason ?? ''
  editor.open = !previous
  form.addEventListener('input', () => {
    state.planDraft = {trigger: trigger.input.value, reason: reason.input.value}
    error.textContent = ''
    renderSavedPlan()
    save()
  })
  form.addEventListener('submit', event => {
    event.preventDefault()
    const value = parseTrigger(trigger.input.value)
    const note = reason.input.value.trim()
    if (value == null) {
      error.textContent = '认错价要填 70 到 99 之间的整数。改好后，再点「保存计划」。'
      trigger.input.focus()
      return
    }
    if (!note || note.length > maxReason) {
      error.textContent = '计划和理由要写 1 到 80 个字。改好后，再点「保存计划」。'
      reason.input.focus()
      return
    }
    if (currentPlan()?.trigger !== value) state.decisions = {}
    state.plan = {trigger: value, reason: note}
    state.planDraft = {trigger: String(value), reason: note}
    trigger.input.value = String(value)
    reason.input.value = note
    editor.open = false
    error.textContent = ''
    render()
    save()
    prompt.focus({preventScroll: true})
    keepInView(results.hidden ? prompt : results)
  })

  /** @returns {Plan|null} */
  function currentPlan() {
    const plan = state.plan
    return typeof plan?.trigger === 'number' && parseTrigger(String(plan.trigger)) !== null &&
      typeof plan.reason === 'string' && plan.reason.trim() ? plan : null
  }

  function routeIndex() {
    const route = state.route
    return Number.isInteger(route) && route >= 0 && route < routes.length ? route : 0
  }

  /** @param {Choice} picked */
  function choose(picked) {
    if (!currentPlan()) return
    state.decisions = {...state.decisions, [routeIndex()]: picked}
    render()
    save()
    prompt.focus({preventScroll: true})
    keepInView(results.hidden ? prompt : results)
  }

  function renderSavedPlan() {
    const plan = currentPlan()
    const pending = plan && (trigger.input.value !== String(plan.trigger) || reason.input.value !== plan.reason)
    savedPlan.textContent = pending ? '上次保存的认错价是 ' + yuan(plan.trigger) + '。' + plan.reason : ''
  }

  function render() {
    const plan = currentPlan()
    summary.textContent = plan ? '已保存计划，认错价是 ' + yuan(plan.trigger) + '，点这里查看或修改' : '点这里写下你的卖出计划'
    renderSavedPlan()
    replay.hidden = !plan
    if (!plan) return
    const route = routeIndex()
    const outcome = planOutcome(plan.trigger, route)
    const choice = state.decisions?.[route]
    const decided = choice === 'follow' || choice === 'wait'
    scenarios.sync(route)
    buttons.hidden = decided
    results.hidden = !decided
    if (!decided) {
      prompt.textContent = '股价已经跌到你定的认错价或更低。现在每股能卖 ' + yuan(outcome.first) + '。你现在卖，还是等到最后再卖？'
      return
    }
    prompt.textContent = '你选了「' + choiceLabels[choice] + '」。看看两种做法各赚了多少钱，或亏了多少钱。'
    const readings = el('div', 'art-two-readings')
    for (const action of /** @type {const} */ (['follow', 'wait'])) {
      const reading = el('div')
      reading.append(el('span', 'widget-label', choiceLabels[action] + (choice === action ? '（你的选择）' : '')),
        el('strong', 'art-subnumber', signedWhole(outcome[action]) + ' 元'))
      readings.append(reading)
    }
    results.replaceChildren(pricePath(outcome.prices), readings, el('p','widget-note',
      '现在卖，每股能卖 ' + outcome.first + ' 元。等到最后，每股能卖 ' + outcome.last + ' 元。用每股卖价减去买入价 100 元，再乘 5 股，就知道这笔买卖赚了多少或亏了多少。'))
  }

  render()
  return card
}

/** @param {{thought?:number, later?:number}} state @param {()=>void} save */
export function reactionArt(state, save) {
  const card = el('div','measure widget-card art-card')
  const reactions = ['想赶快赚回来','怕还要跌','先不想看了']
  const actions = ['你又买了 4 股，每股 8 元，多花了 32 元。','你以每股 8 元卖掉了全部 6 股，收回 48 元。','你关掉了页面，6 股都留着。']
  const thought = artChoices('看到股价跌了，你先想到什么？',reactions,index => {
    state.thought = index
    delete state.later
    show()
    save()
    keepInView(action)
  })
  const action = live(el('p','art-explain'))
  const next = artChoices('第二天股价变了，选一个价格看看结果',['第二天跌到 6 元','第二天涨到 12 元'],index => {
    state.later = index
    show()
    save()
    keepInView(report)
  })
  const report = live(el('p','practice-detail'))
  card.append(thought.node, action, next.node, report)
  function show() {
    thought.sync(state.thought)
    next.sync(state.later)
    const first = state.thought
    next.node.hidden = !actions[first]
    action.textContent = actions[first] ? '比如，' + actions[first] : ''
    if (!actions[first] || state.later == null) {
      report.textContent = ''
      return
    }
    const {held, paid, received, endPrice, net} = reaction(first,state.later ? 12 : 6)
    report.textContent = (held ? '你手里还有 ' + held + ' 股，按 ' + endPrice + ' 元一股算。减去买入时花的钱，' +
      held + ' × ' + endPrice + ' − ' + paid : '你已经卖完了。卖出收回的钱减去买入花的钱，' + received + ' − ' + paid) +
      ' ＝ ' + signedWhole(net) + ' 元。' + (held ? '你还没卖，股价变了，赚或亏的钱也会变。' : '你已经卖了，股价再变也不会影响这笔买卖。')
  }
  show()
  return card
}
