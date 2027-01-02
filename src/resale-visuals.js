import {el} from './dom.js'

/**
 * @param {string} day 正在查看的日期。
 * @param {boolean} holiday 本页的周一是否休市。
 * @param {number} held 当前持有股数。
 * @param {number} allowed 当前可报卖股数。
 * @returns {HTMLElement}
 */
export function saleCalendar(day, holiday, held, allowed) {
  const figure = el('figure', 'resale-calendar')
  const dates = el('ol', 'resale-date-strip')
  dates.setAttribute('role', 'list')
  const days = [
    {name: '周五', closed: false},
    {name: '周六', closed: true},
    {name: '周一', closed: holiday},
    {name: '周二', closed: false}
  ]
  for (const {name, closed} of days) {
    const date = el('li', 'resale-date')
    if (day === name) date.setAttribute('aria-current', 'date')
    date.toggleAttribute('data-closed', closed)
    date.append(el('strong', '', name), el('span', '', closed ? '休市' : '开市'))
    dates.append(date)
  }
  const caption = el('figcaption', 'resale-calendar-caption')
  if (day === '周六' || (day === '周一' && holiday)) {
    caption.append(el('strong', '', '休市'))
  } else {
    caption.append(el('span', '', '持有 ' + held + ' 股'),
      el('strong', '', '能卖 ' + allowed + ' 股'))
  }
  figure.append(dates, caption)
  return figure
}

/**
 * @param {number} older 上一个交易日或更早买入、当前剩余的股数。
 * @param {number} bought 今天买到的股数。
 * @param {number} allowed 当前可报卖股数。
 * @returns {HTMLElement}
 */
export function holdingRows(older, bought, allowed) {
  const figure = el('figure', 'resale-holdings')
  const entries = el('dl', 'resale-holding-rows')
  const rows = [
    {name: '以前买的还剩多少', count: older, earlier: true},
    {name: '今天新买了多少', count: bought, earlier: false}
  ]
  for (const {name, count, earlier} of rows) {
    const row = el('div', 'resale-holding-row')
    row.toggleAttribute('data-earlier', earlier)
    const contents = el('dd', 'resale-holding-value')
    for (let slot = 1; slot <= 2; slot++) {
      const filled = count >= slot * 100
      const tile = el('span', 'resale-share-tile', filled ? '100 股' : '')
      tile.toggleAttribute('data-filled', filled)
      tile.setAttribute('aria-hidden', 'true')
      contents.append(tile)
    }
    contents.append(el('strong', 'resale-share-count', count + ' 股'))
    row.append(el('dt', '', name), contents)
    entries.append(row)
  }
  figure.append(entries, el('figcaption', 'resale-holding-caption', '能卖 ' + allowed + ' 股'))
  return figure
}

/**
 * @param {number} held 当前持有股数。
 * @param {number} reserved 原卖单占用的股数。
 * @param {number} available 当前还能卖股数。
 * @param {boolean} pending 撤单是否仍在等待确认。
 * @returns {HTMLElement}
 */
export function orderEnvelope(held, reserved, available, pending) {
  const figure = el('figure', 'resale-order')
  const envelope = el('div', 'resale-envelope')
  envelope.toggleAttribute('data-reserved', reserved > 0)
  envelope.append(el('span', '', '原卖单'),
    el('strong', '', '占用 ' + reserved + ' 股'))

  const ledger = el('dl', 'resale-order-ledger')
  ledger.append(el('dt', '', '手里还有'), el('dd', '', held + ' 股'),
    el('dt', '', '还能卖'), el('dd', '', available + ' 股'))
  figure.append(envelope, ledger)
  if (pending) figure.append(el('figcaption', 'resale-order-caption', '正在等撤单确认'))
  return figure
}

/**
 * @param {string} title 当前所见的品类。
 * @param {string} detail 已经揭开的条件。
 * @param {string} stamp 已盖下的文字。
 * @returns {HTMLElement}
 */
export function fundCard(title, detail, stamp) {
  const card = el('figure', 'resale-fund-card')
  const description = el('div', 'resale-fund-description')
  description.append(el('strong', 'resale-fund-title', title))
  if (detail) description.append(el('p', 'resale-fund-detail', detail))
  card.append(description)
  if (stamp) card.append(el('figcaption', 'resale-fund-stamp', stamp))
  return card
}
