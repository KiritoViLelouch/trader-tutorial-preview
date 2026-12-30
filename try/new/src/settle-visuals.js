import {button, el} from './dom.js'
import {money, whole} from './numbers.js'

let folderSequence = 0

/** @param {number} amount */
function usd(amount) {
  return whole(amount) + ' 美元'
}

/**
 * @param {number} budget 美元。
 * @param {number} qty 试算可买的股数。
 * @param {boolean} fractional
 * @returns {HTMLElement}
 */
export function walletTicket(budget, qty, fractional) {
  const figure = el('figure', 'settle-wallet')
  const layout = el('div', 'settle-wallet-layout')
  const wallet = el('div', 'settle-wallet-pocket')
  wallet.append(el('span', '', '打算花'), el('strong', '', usd(budget)))

  const share = el('div', 'settle-wallet-share')
  share.append(el('span', '', '每股 ' + usd(20)))
  const tickets = el('div', 'settle-wallet-tickets')
  tickets.setAttribute('aria-hidden', 'true')
  for (let index = 0; index < 2; index++) {
    const ticket = el('span', 'settle-wallet-ticket')
    const fill = el('span', 'settle-wallet-fill')
    const portion = Math.max(0, Math.min(1, qty - index))
    fill.style.inlineSize = portion * 100 + '%'
    ticket.append(fill, el('span', 'settle-wallet-ticket-label', '1 股'))
    tickets.append(ticket)
  }
  share.append(tickets)
  layout.append(wallet, share)

  const caption = el('figcaption', 'settle-wallet-result')
  const shares = Number.isInteger(qty) ? whole(qty) : money(qty, 2).replace(/0$/, '')
  caption.append(el('strong', '', '按预算算 ' + shares + ' 股'))
  if (!fractional && budget < 20) {
    caption.append(el('span', 'settle-wallet-gap', '预算差 ' + usd(20 - budget) + '才够 1 股'))
  }
  figure.append(layout, caption)
  return figure
}

/**
 * @param {number} settled 已交收现金，美元。
 * @param {number} need 本次付款需要的美元。
 * @param {boolean} open
 * @param {boolean} applied
 * @param {()=>void} toggle
 * @param {()=>void} pay
 * @returns {HTMLElement}
 */
export function cashFolder(settled, need, open, applied, toggle, pay) {
  const folder = el('div', 'settle-cash')
  const pages = el('div', 'settle-cash-pages')
  pages.id = 'settle-cash-pages-' + ++folderSequence
  pages.hidden = !open

  const fold = button('', toggle, 'settle-cash-fold')
  fold.dataset.focus = 'fold'
  fold.setAttribute('aria-controls', pages.id)
  fold.setAttribute('aria-expanded', String(open))
  fold.append(el('strong', '', '可买 ' + usd(20)), el('span', '', open ? '收起来源' : '翻看来源'))
  folder.append(fold, pages)
  if (!open) return folder

  const sources = el('div', 'settle-cash-sources')
  const apply = button('', pay, 'settle-cash-apply')
  apply.dataset.focus = 'apply'
  apply.append(el('span', '', '用已交收款付款'), el('strong', '', usd(settled)))

  const pending = el('div', 'settle-cash-pending')
  pending.append(el('span', '', '待到账'), el('strong', '', usd(20 - settled)))
  sources.append(apply, pending)

  const reading = el('div', 'settle-cash-reading')
  reading.append(el('span', '', '付款需 ' + usd(need)))
  if (applied) {
    const remaining = settled - need
    const status = remaining < 0 ? '还差 ' + usd(-remaining) :
      remaining > 0 ? '已交收款还剩 ' + usd(remaining) : '刚好付清'
    const outcome = el('strong', 'settle-cash-outcome', status)
    outcome.id = pages.id + '-outcome'
    outcome.toggleAttribute('data-short', remaining < 0)
    apply.setAttribute('aria-describedby', outcome.id)
    const meter = el('span', 'settle-cash-meter')
    meter.setAttribute('aria-hidden', 'true')
    const contribution = el('span', 'settle-cash-contribution')
    contribution.style.inlineSize = Math.min(1, settled / need) * 100 + '%'
    meter.append(contribution)
    reading.append(outcome, meter)
  }
  pages.append(sources, reading)
  return folder
}

/**
 * @param {string} label
 * @param {number|null} amount
 */
function noticeField(label, amount) {
  const field = el('div', 'settle-notice-field')
  const value = el('dd', '', amount === null ? '—' : whole(amount))
  if (amount === null) value.setAttribute('aria-label', '资料不全，暂无读数')
  field.append(el('dt', '', label), value)
  return field
}

/**
 * @param {string} mode
 * @param {string} when
 * @param {number|null} equity
 * @param {number|null} need
 * @param {number|null} gap
 * @returns {HTMLElement}
 */
export function ruleNotice(mode, when, equity, need, gap) {
  if (mode === '未说明') {
    const question = el('textarea', 'settle-rule-question')
    question.readOnly = true
    question.rows = 3
    question.value = '我的账户适用哪套日内规则？从哪天开始？盘中不足会拦单还是事后通知？'
    question.dataset.focus = 'rule-question'
    question.setAttribute('aria-label', '向券商核对的问题，点按选中文字')
    question.addEventListener('focus', () => question.select())
    question.addEventListener('click', () => question.select())
    return question
  }

  const figure = el('figure', 'settle-notice')
  const head = el('figcaption', 'settle-notice-head')
  const heading = el('strong', '', '券商通知 · ' + mode)
  const date = el('span', '', when ? when + ' · 美元' : '美元')
  head.append(heading, date)

  const stats = el('dl', 'settle-notice-fields')
  stats.append(noticeField('账户净值', equity),
    noticeField(mode === '仍在过渡' ? '固定门槛' : '该时点要求', need),
    noticeField('缺口', gap))
  stats.toggleAttribute('data-short', gap !== null && gap > 0)
  figure.append(head, stats)
  return figure
}

/**
 * @param {string} title
 * @param {number|null} day
 */
function dateSeal(title, day) {
  const seal = el('div', 'settle-slip-box')
  const mark = el('strong', 'settle-slip-seal', day === null ? '—' : day + ' 日')
  seal.toggleAttribute('data-stamped', day !== null)
  if (day === null) mark.setAttribute('aria-label', '尚未盖章')
  seal.append(el('span', '', title), mark)
  return seal
}

/**
 * @param {string} clock
 * @param {string} asset
 * @param {number|null} trade
 * @param {number|null} due
 * @returns {HTMLElement}
 */
export function stampedSlip(clock, asset, trade, due) {
  const figure = el('figure', 'settle-slip')
  const head = el('figcaption', 'settle-slip-head')
  head.append(el('strong', '', asset + '回单'), el('span', '', clock ? '美东 ' + clock : '时刻待定'))
  const dates = el('div', 'settle-slip-dates')
  dates.append(dateSeal('交易日', trade), dateSeal('交收日', due))
  figure.append(head, dates)
  return figure
}

/**
 * @param {number} day
 * @param {string} source
 * @param {string} assignment
 * @param {number} free
 * @returns {HTMLElement}
 */
export function sourceSlip(day, source, assignment, free, label = '未占用买力') {
  const figure = el('figure', 'settle-source')
  const head = el('figcaption', 'settle-source-head')
  head.append(el('span', '', '美东 12 月 ' + day + ' 日'), el('strong', '', label + ' ' + usd(free)))

  const paper = el('div', 'settle-source-ticket')
  const namedSource = /\d$/.test(source.trim()) ? source.trim() + ' 美元' : source
  paper.append(el('strong', '', namedSource))
  if (assignment) paper.append(el('span', '', assignment))

  const flow = el('div', 'settle-source-flow')
  const ready = el('div', 'settle-source-slot')
  ready.append(el('span', '', source && !assignment && free===0 ? '待到账' : '可用'))
  const assigned = el('div', 'settle-source-slot')
  assigned.append(el('span', '', '已安排'))
  if (source) (assignment ? assigned : ready).append(paper)
  const arrow = el('span', 'settle-source-arrow', '→')
  arrow.setAttribute('aria-hidden', 'true')
  flow.append(ready, arrow, assigned)
  figure.append(head, flow)
  return figure
}
