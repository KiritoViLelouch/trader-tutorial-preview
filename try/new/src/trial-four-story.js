import {verdict} from './alert.js'
import {el, jump, keepInView} from './dom.js'
import {compare, emergency} from './trial-four-math.js'
import {amount, gapText, group, output, panel, pick, pressed} from './trial-four-check.js'

/** @typedef {import('./trial-frame.js').TrialContext} TrialContext */
/** @typedef {'甲'|'乙'} Case */
/** @typedef {{entry?:'independent'|'exposed',corrected?:boolean,report?:'value'|'lines',
 *   action?:'archive'|'act',firstError?:'entry'|'report'|'action',actionRejected?:boolean,exposed?:boolean}} Route */

const cases = /** @type {const} */ (['甲', '乙'])
const labels = {entry: '先前曾在对方页面批准授权。', report: '先前曾把市值当作资产差额。', action: '先前曾准备存档，漏掉需要立即处理的风险。'}

/** @param {string} name @param {number} shares @param {number} cash @param {number} price @param {string} unit */
function receipt(name, shares, cash, price, unit) {
  const slip = el('div', 't4-story-slip')
  slip.append(el('strong', '', name), el('span', '', shares + ' 股'),
    el('span', '', '现金 ' + amount(cash, unit)), el('small', '', '每股 ' + amount(price, unit)))
  return slip
}

/** @param {TrialContext} ctx @param {(passed:boolean)=>void} complete */
export function lab(ctx, complete) {
  const s = ctx.state.lab ??= {}
  /** @type {Partial<Record<Case, Route>>} */
  const routes = s.routes ??= {}
  const root = panel('先查入口，再对账',
    '两组收到同一份带链接的通知。分别核完入口、股数和钱，再决定下一步。约 4 分钟。')
  const casePicker = group('选择事件组')
  const head = el('h4', 't4-story-stage')
  const notice = el('div', 't4-ticket t4-story-notice')
  notice.append(el('strong', '', '接管通知'), el('p', '', '“请打开通知里的页面，批准本次授权。”'))
  const sheets = el('div', 't4-story-sheets')
  const trail = el('ol', 't4-story-trail')
  trail.setAttribute('aria-label', '当前已做的决定')
  const entryButtons = group('从哪个入口查')
  const reportButtons = group('要报哪些差额')
  const actionButtons = group('决定下一步')
  const feedback = output()
  const correction = pick('关闭对方页面，改从独立入口联系', () => {
    route().corrected = true
    change(true)
  })
  const retry = pick('重新核对两栏', () => {
    delete route().report
    change(true)
  })
  const back = pick('回到上一步', () => {
    const active = route()
    const now = stage(active)
    if (now === 4) {
      delete active.action
      delete active.actionRejected
    } else if (now === 3) {
      delete active.report
      delete active.action
      delete active.actionRejected
    } else {
      delete active.entry
      delete active.corrected
      delete active.report
      delete active.action
      delete active.actionRejected
    }
    change(true)
  })

  /** @returns {Case} */
  function current() {
    return s.case === '乙' ? '乙' : '甲'
  }

  /** @returns {Route} */
  function route() {
    return routes[current()] ??= {}
  }

  /** @param {Route|undefined} value */
  function stage(value) {
    if (!value?.entry || (value.entry === 'exposed' && !value.corrected)) return 1
    if (value.report !== 'lines') return 2
    return value.action ? 4 : 3
  }

  /** @param {Route['firstError']} kind */
  function remember(kind) {
    route().firstError ??= kind
  }

  const caseButtons = cases.map(id => pick(id + '组', () => {
    s.case = id
    change(true)
  }))
  casePicker.append(...caseButtons)

  entryButtons.append(
    pick('从旧账单独立联系', () => {
      route().entry = 'independent'
      change(true)
    }),
    pick('打开对方页面并批准授权', () => {
      route().entry = 'exposed'
      route().exposed = true
      remember('entry')
      change(false)
    }))
  reportButtons.append(
    pick('只报市值变化', () => {
      route().report = 'value'
      remember('report')
      change(false)
    }),
    pick('分别报股数和现金差额', () => {
      route().report = 'lines'
      change(true)
    }))
  actionButtons.append(
    pick('存档观察', () => decide('archive')),
    pick('独立联系机构、限制异常操作并书面留证', () => decide('act')))

  /** @param {'archive'|'act'} id */
  function decide(id) {
    const active = route()
    if (id === 'archive' && urgent(active)) {
      active.actionRejected = true
      remember('action')
      change(false)
    } else {
      active.action = id
      delete active.actionRejected
      change(true)
    }
  }

  /** @param {Route} active */
  function urgent(active) {
    return emergency(current(), Boolean(active.exposed || active.entry === 'exposed'))
  }

  function paint() {
    const id = current()
    const active = route()
    const now = stage(active)
    const exposing = now === 1 && active.entry === 'exposed'
    const misreporting = now === 2 && active.report === 'value'
    const cash = id === '甲' ? 1000 : 700
    const shares = id === '甲' ? 500 : 400
    const price = id === '甲' ? 7 : 10
    const actual = compare(500, 1000, shares, cash, 10, price)
    caseButtons.forEach((key, i) => {
      const done = stage(routes[cases[i]]) === 4
      key.textContent = cases[i] + '组' + (done ? ' · 已完成' : '')
      pressed(key, cases[i] === id)
    })
    head.textContent = now === 1 ? (exposing ? '立即处置 · 凭证可能暴露' : '先核实这封通知') :
      now === 2 ? '把旧账单和正式核对单放在一起' :
        now === 3 ? '决定怎样处理' : id + '组处置已复盘'
    notice.hidden = now !== 1
    sheets.hidden = now === 1
    sheets.replaceChildren(receipt('旧账单', 500, 1000, 10, ctx.unit),
      receipt('正式核对单', shares, cash, price, ctx.unit))
    if (now > 1) sheets.append(el('p', 't4-case-evidence', id === '甲' ? '检查记录 · 无陌生操作' : '检查记录 · 有 1 笔陌生转出'))

    trail.hidden = now === 1
    trail.replaceChildren()
    if (now > 1) trail.append(el('li', '', !active.exposed && active.entry === 'independent' ?
      '已独立联系机构' : '凭证可能暴露，已改由独立入口联系'))
    if (now > 2) trail.append(el('li', '', '股票 ' + gapText(actual.shareGap, '股') +
      '，现金 ' + gapText(actual.cashGap, ctx.unit)))
    entryButtons.hidden = now !== 1 || exposing
    correction.hidden = !exposing
    reportButtons.hidden = now !== 2 || misreporting
    retry.hidden = !misreporting
    actionButtons.hidden = now !== 3
    back.hidden = now < 2 && !exposing

    feedback.toggleAttribute('data-warn', exposing || misreporting || Boolean(active.actionRejected))
    const error = exposing || misreporting || Boolean(active.actionRejected)
    verdict(feedback,error ? false : now===4 ? true : null,false)
    feedback.replaceChildren()
    if (exposing) {
      feedback.append(el('p', '', '即使暂时没看到资金变化，也立即从可信设备联系券商和相关银行。请核查并限制异常操作。'))
    } else if (misreporting) {
      feedback.append(el('p', '', id === '甲' ?
        '只报市值会把 ' + amount(actual.priceLoss, ctx.unit) + ' 的跌价损失误当缺口。再看两张单的股数和现金。' :
        '只看股票会漏掉 ' + amount(actual.cashGap ?? 0, ctx.unit) + ' 的现金差额。再分别核两栏。'))
    } else if (now === 3) {
      feedback.append(el('p', '', active.actionRejected
        ? '单存档会漏掉风险。现在联系券商和受影响的银行，请限制异常操作并留书面回执。'
        : urgent(active) ? '这里有一项需要马上处理的风险。'
          : '正式记录对得上，暂时没有陌生操作。'))
    } else if (now === 4) {
      feedback.append(el('strong', '', active.action === 'archive' ? '已核对并存档观察' :
        urgent(active) ? '已请求限制异常操作，并留存书面记录' : '已再次独立核对并留存书面记录'),
      el('p', '', '机构按本案材料认定能退回多少。'))
      if (active.firstError) feedback.append(el('p', 't4-first-error', '第一次失误 · ' + labels[active.firstError]))
      if (stage(routes['甲']) !== 4 || stage(routes['乙']) !== 4) {
        feedback.append(el('p', '', '还要做完另一组。可在上方切换。'))
      }
    }
  }

  /** @param {boolean} moveFocus */
  function change(moveFocus) {
    paint()
    complete(cases.every(id => stage(routes[id]) === 4))
    ctx.save()
    if (!moveFocus && feedback.hasAttribute('data-warn')) verdict(feedback,false)
    if (moveFocus) jump(head)
    else if (!retry.hidden) jump(feedback)
    else keepInView(feedback)
  }

  root.append(casePicker, head, notice, sheets, trail, entryButtons, reportButtons, actionButtons,
    feedback, correction, retry, back)
  paint()
  return root
}
