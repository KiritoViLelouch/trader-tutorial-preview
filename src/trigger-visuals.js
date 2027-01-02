import {button, el} from './dom.js'
import {answerNumber, money, whole} from './numbers.js'
import {chart, svg, tone} from './widgets.js'

/** @typedef {{kind:string,status:string,price:number|null,detail:string,net:number|null}} StopRow */

let pairSequence = 0

/**
 * @param {StopRow[]} rows
 * @param {number} expanded
 * @param {(index:number)=>void} toggle
 * @returns {HTMLElement}
 */
export function pairedStops(rows, expanded, toggle) {
  const figure = el('figure', 'trigger-stops')
  const group = ++pairSequence
  const head = el('figcaption', 'trigger-stop-head')
  head.append(el('span', '', '小安和小北各有一张单'), el('span', '', '每股卖了多少美元？'))
  figure.append(head)

  rows.forEach(({kind, status, price, detail, net}, index) => {
    const open = index === expanded
    const panel = el('div', 'trigger-stop-detail')
    panel.id = 'trigger-stop-detail-' + group + '-' + index
    panel.hidden = !open

    const row = button('', () => toggle(index), 'trigger-stop-row')
    row.dataset.focus = 'stop-' + index
    row.setAttribute('aria-expanded', String(open))
    row.setAttribute('aria-controls', panel.id)
    const reading = el('span', 'trigger-stop-price', price === null ? '—' : answerNumber(price))
    if (price === null) reading.setAttribute('aria-label', '还没有卖出价')
    row.append(el('strong', '', kind), el('span', 'trigger-stop-status', status), reading)
    if (open) {
      if (detail) panel.append(el('span', '', detail))
      if (net !== null) {
        const result = el('strong', '', '这笔卖单赚了或亏了 ' + money(net, 2, true) + ' 美元')
        result.dataset.tone = tone(net)
        panel.append(result)
      }
      row.setAttribute('aria-describedby', panel.id)
    }
    figure.append(row, panel)
  })
  return figure
}

/**
 * @param {number[]} fills 按成交顺序记录的每股卖价。
 * @param {number} minimum 当前卖出限价。
 * @returns {HTMLElement}
 */
export function shareStubs(fills, minimum) {
  const figure = el('figure', 'trigger-stubs')
  const tickets = el('div', 'trigger-stubs-pair')
  for (let index = 0; index < 2; index++) {
    const sold = index < fills.length
    const ticket = el('div', 'trigger-stub')
    ticket.toggleAttribute('data-sold', sold)
    ticket.append(el('span', 'trigger-stub-name', '第 ' + (index + 1) + ' 股'),
      el('strong', '', sold ? '已经卖了，收到 ' + answerNumber(fills[index]) + ' 美元' : '这股还在手里'))
    tickets.append(ticket)
  }
  figure.append(el('figcaption', 'trigger-stubs-head', '小北每股最低要 ' + answerNumber(minimum) + ' 美元'), tickets)
  return figure
}

/**
 * @param {number[]} points
 * @param {number|null} line
 * @param {boolean} gap
 * @returns {HTMLElement}
 */
export function trailPlot(points, line, gap) {
  const figure = el('figure', 'trigger-trail')
  const caption = el('figcaption', 'trigger-trail-head')
  caption.append(el('span', '', '每笔成交时，一股多少钱？'))
  if (gap && points.length > 1) caption.append(el('strong', '', '第二天开盘跳过了一段价位'))
  if (line === null) caption.append(el('span', '', '先选开始卖的价格，再画线'))

  let description = '先后成交的价格是 ' + points.map(answerNumber).join('、') + ' 美元'
  if (gap && points.length > 1) description += '。最后一笔是第二天开盘，跳过了一段价位。'
  description += line === null ? '。先选择开始卖的价格' : '。开始卖的线在 ' + answerNumber(line) + ' 美元'
  const plot = chart(description, 'trigger-trail-svg')
  plot.setAttribute('viewBox', '0 0 100 106')
  plot.setAttribute('preserveAspectRatio', 'none')

  const low = Math.min(16, ...points, line ?? Infinity)
  const high = Math.max(25, ...points, line ?? -Infinity)
  const width = 60 / Math.max(3, points.length - 1)
  const height = (/** @type {number} */ price) => 92 - (price - low) / (high - low) * 66
  const coordinates = points.map((price, index) => ({x: 9 + width * index, y: height(price), price}))

  const stage = el('div', 'trigger-trail-stage')
  const readings = el('div', 'trigger-trail-labels')
  readings.setAttribute('aria-hidden', 'true')

  plot.append(svg('path', {class: 'trigger-trail-grid', d: 'M0 27H74 M0 59H74 M0 92H74'}))
  if (line !== null) {
    const at = height(line)
    plot.append(svg('line', {class: 'trigger-trail-line', x1: 0, y1: at, x2: 76, y2: at}))
    const label = el('div', 'trigger-trail-stop-label')
    label.style.insetBlockStart = Math.min(86, Math.max(19, at)) / 106 * 100 + '%'
    label.append(el('span', '', '开始卖'), el('strong', '', answerNumber(line)))
    readings.append(label)
  }
  for (const [index, {x, y}] of coordinates.entries()) {
    const prior = coordinates[index - 1]
    if (!prior) continue
    if (gap && index === coordinates.length - 1) {
      const separator = (prior.x + x) / 2
      plot.append(svg('line', {class: 'trigger-trail-gap', x1: separator, x2: separator, y1: 22, y2: 101}))
    } else {
      plot.append(svg('line', {class: 'trigger-trail-price-path', x1: prior.x, y1: prior.y, x2: x, y2: y}))
    }
  }
  for (const {x, y, price} of coordinates) {
    plot.append(svg('path', {class: 'trigger-trail-point-space', d: 'M' + x + ' ' + y + 'h0.001'}))
    plot.append(svg('path', {class: 'trigger-trail-dot', d: 'M' + x + ' ' + y + 'h0.001'}))
    const label = el('span', 'trigger-trail-point-label', answerNumber(price))
    label.style.insetInlineStart = x + '%'
    label.style.insetBlockStart = (y - 13) / 106 * 100 + '%'
    readings.append(label)
  }
  stage.append(plot, readings)
  figure.append(caption, stage)
  return figure
}

/**
 * @param {string} label
 * @param {number|null} quantity
 */
function expiryAmount(label, quantity, empty = '还没打开看') {
  const value = el('div', 'trigger-expiry-field')
  value.append(el('dt', '', label),
    el('dd', '', quantity === null ? empty : whole(quantity) + ' 股'))
  return value
}

/**
 * @param {string} until
 * @param {string} when
 * @param {number|null} held
 * @param {number|null} active
 * @param {string} status
 * @returns {HTMLElement}
 */
export function expiryTicket(until, when, held, active, status) {
  const figure = el('figure', 'trigger-expiry')
  const header = el('figcaption', 'trigger-expiry-head')
  header.append(el('span', '', '这张单能留到'), el('strong', '', until))
  const window = el('div', 'trigger-expiry-window')
  window.append(el('span', '', when), el('strong', '', status))
  const amounts = el('dl', 'trigger-expiry-amounts')
  amounts.append(expiryAmount('手里还有几股？', held), expiryAmount('单子里还有几股？', active, status === '券商还没确认撤单' ? '还在等券商确认' : '还没打开看'))
  figure.append(header, window, amounts)
  return figure
}

/**
 * @param {string} key
 * @param {string} label
 * @param {string} value
 * @param {()=>void} swap
 */
function clause(key, label, value, swap) {
  const control = button('', swap, 'trigger-clause')
  control.dataset.focus = key
  control.append(el('span', '', label), el('strong', '', value))
  return control
}

/**
 * @param {string} period
 * @param {string} basis
 * @param {()=>void} switchPeriod
 * @param {()=>void} switchBasis
 * @returns {HTMLElement}
 */
export function triggerCard(period, basis, switchPeriod, switchBasis) {
  const card = el('section', 'trigger-card')
  const kind = basis === '买一' ? '按买家出价决定是否开始卖' : '按成交价决定是否开始卖'
  card.setAttribute('aria-label', kind+'的模拟说明')
  card.append(el('strong', 'trigger-card-kind', kind),
    clause('period', '点这里换看价格的时段', period, switchPeriod),
    clause('basis', '点这里换看的价格', basis==='买一'?'买家出的最高价':'刚刚的成交价', switchBasis),
    el('div', 'trigger-card-minimum', '单子开始卖以后，每股最少要卖 45 美元。'))
  return card
}
