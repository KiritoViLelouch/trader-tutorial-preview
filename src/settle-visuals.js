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
  wallet.append(el('span', '', '这次打算花'), el('strong', '', usd(budget)))

  const share = el('div', 'settle-wallet-share')
  share.append(el('span', '', '这张图一股是 ' + usd(20)))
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
  caption.append(el('strong', '', '照你打算花的钱，能买 ' + shares + ' 股'))
  if (!fractional && budget < 20) {
    caption.append(el('span', 'settle-wallet-gap', '再多花 '+usd(20-budget)+'，才够买 1 股。'))
  }
  figure.append(layout, caption)
  return figure
}

/**
 * @param {string} account 正在查看的账户。
 * @param {number} settled 已交收现金，美元。
 * @param {number} need 本次付款需要的美元。
 * @param {boolean} open
 * @param {boolean} applied
 * @param {()=>void} toggle
 * @param {()=>void} pay
 * @param {(name:string,settled:number)=>void} choose
 * @returns {HTMLElement}
 */
export function cashFolder(account, settled, need, open, applied, toggle, pay, choose) {
  const folder = el('div', 'settle-cash')
  const pages = el('div', 'settle-cash-pages')
  pages.id = 'settle-cash-pages-' + ++folderSequence
  pages.hidden = !open

  pages.setAttribute('role', 'region')
  const accounts = el('div', 'settle-cash-sources')
  accounts.setAttribute('role', 'group')
  accounts.setAttribute('aria-label', '选一个现金账户，查看钱从哪里来')
  for (const [name, cash] of [['甲',20],['乙',0]]) {
    const selected = open && name===account
    const fold = button('', selected ? toggle : ()=>choose(String(name),Number(cash)), 'settle-cash-fold')
    const title = el('strong', '', name+'账户：可以买 '+usd(20))
    title.id = pages.id+'-'+name
    if (name===account) pages.setAttribute('aria-labelledby', title.id)
    fold.dataset.focus = 'folder-'+name
    fold.setAttribute('aria-controls', pages.id)
    fold.setAttribute('aria-expanded', String(selected))
    fold.append(title,
      el('span', '', selected ? '收起这笔钱的来源' : '看看这笔钱从哪里来'))
    accounts.append(fold)
  }
  folder.append(accounts, pages)
  if (!open) return folder

  const sources = el('div', 'settle-cash-sources')
  const apply = button('', pay, 'settle-cash-apply')
  apply.dataset.focus = 'apply'
  apply.append(el('strong', '', '已到账 '+usd(settled)), el('span', '', '点这里用'+account+'账户试买'))

  const pending = el('div', 'settle-cash-pending')
  pending.append(el('span', '', '还在路上的钱'), el('strong', '', usd(20 - settled)))
  sources.append(apply, pending)

  const reading = el('div', 'settle-cash-reading')
  reading.append(el('span', '', '买这几股一共要付 ' + usd(need)))
  if (applied) {
    const remaining = settled - need
    const status = remaining < 0 ? '还差 ' + usd(-remaining) :
      remaining > 0 ? '已到账的钱还剩 ' + usd(remaining) : '这笔买入的钱刚好付清了'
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
  if (amount === null) value.setAttribute('aria-label', '这份通知没有写这个数')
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
    question.value = '请问我的账户用哪套当天买卖的规定？从哪天开始用？白天账户里的钱不够时，单子会被退回，还是之后才收到通知？'
    question.dataset.focus = 'rule-question'
    question.setAttribute('aria-label', '点一下选中这段要问券商的话')
    question.addEventListener('focus', () => question.select())
    question.addEventListener('click', () => question.select())
    return question
  }

  const figure = el('figure', 'settle-notice')
  const head = el('figcaption', 'settle-notice-head')
  const heading = el('strong', '', mode==='仍在过渡'?'这家券商还用旧规定':'这家券商已经用新规定')
  const date = el('span', '', when==='已认定'?'已经按典型日内交易者算，金额用美元':when+'时的钱，单位是美元')
  head.append(heading, date)

  const stats = el('dl', 'settle-notice-fields')
  stats.append(noticeField('账户里你自己的钱', equity),
    noticeField(mode === '仍在过渡' ? '旧规定要有多少钱' : '券商这时候要求有多少钱', need),
    noticeField('还差多少', gap))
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
  if (day === null) mark.setAttribute('aria-label', '还没盖章')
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
  head.append(el('strong', '', asset+'什么时候到？'), el('span', '', clock ? '纽约时间 '+clock : '还不知道几点'))
  const dates = el('div', 'settle-slip-dates')
  dates.append(dateSeal('算哪一天成交？', trade), dateSeal('哪一天交清？', due))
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
export function sourceSlip(day, source, assignment, free, label = '还没拿去买股票的钱：') {
  const figure = el('figure', 'settle-source')
  const head = el('figcaption', 'settle-source-head')
  head.append(el('span', '', '纽约时间 12 月 ' + day + ' 日'), el('strong', '', label + ' ' + usd(free)))

  const paper = el('div', 'settle-source-ticket')
  const namedSource = /\d$/.test(source.trim()) ? source.trim() + ' 美元' : source
  paper.append(el('strong', '', namedSource))
  if (assignment) paper.append(el('span', '', assignment))

  const flow = el('div', 'settle-source-flow')
  const ready = el('div', 'settle-source-slot')
  ready.append(el('span', '', source && !assignment && free===0 ? '这些钱还在路上' : '这些钱还没用来买乙'))
  const assigned = el('div', 'settle-source-slot')
  assigned.append(el('span', '', '这些钱已经拿来买乙'))
  if (source) (assignment ? assigned : ready).append(paper)
  const arrow = el('span', 'settle-source-arrow', '→')
  arrow.setAttribute('aria-hidden', 'true')
  flow.append(ready, arrow, assigned)
  figure.append(head, flow)
  return figure
}
