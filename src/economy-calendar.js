import {el} from './dom.js'

/** @typedef {import('./economy-math.js').BookingMode} BookingMode */
/** @typedef {{count:number, deferred:number}} Orders */
/** @typedef {'done'|'later'|'extra'|'cancelled'|'stopped'} BookingMark */

const regular = 10
const captions = {
  normal: '这个月照常接单',
  delay: '这个月有顾客把订单推迟了',
  catchup: '下个月补上推迟的订单',
  cancel: '下个月取消推迟的订单',
  stop: '这个月停工'
}
const marks = {done: '✓', later: '→', extra: '+', cancelled: '×', stopped: '—'}

/**
 * @param {string} name
 * @param {number} completed
 * @param {BookingMode} mode
 * @param {number} cancelled
 */
function calendar(name, completed, mode, cancelled) {
  const page = el('div', 'economy-calendar-page')
  const header = el('div', 'economy-calendar-header')
  header.append(el('strong', '', name), el('span', '', '做完 ' + completed + ' 单'))
  page.append(header)

  const cells = el('div', 'economy-calendar-grid')
  cells.setAttribute('aria-hidden', 'true')
  /** @param {number} count @param {BookingMark} mark */
  function add(count, mark) {
    for (let i = 0; i < count; i++) {
      cells.append(el('span', 'economy-calendar-cell economy-calendar-' + mark, marks[mark]))
    }
  }

  add(Math.min(completed, regular), 'done')
  let note = '原来的订单都做完了'
  if (mode === 'delay') {
    const later = regular - completed
    add(later, 'later')
    note = '推迟 ' + later + ' 单'
  } else if (mode === 'catchup') {
    const extra = completed - regular
    add(extra, 'extra')
    note = '补做了 ' + extra + ' 单'
  } else if (mode === 'cancel') {
    add(cancelled, 'cancelled')
    note = '取消了上个月推迟的订单，共 ' + cancelled + ' 笔'
  } else if (mode === 'stop') {
    add(regular - completed, 'stopped')
    note = '停工了，手里的订单都没做'
  }

  const footer = el('div', 'economy-calendar-footer')
  footer.append(el('span', '', note), el('strong', '', '每月付 30 元房租'))
  page.append(cells, footer)
  return page
}

/**
 * @param {{repair:Orders, furniture:Orders, mode:BookingMode}} data
 * @returns {HTMLElement}
 */
export function bookings({repair, furniture, mode}) {
  const figure = el('figure', 'economy-calendar')
  const caption = el('figcaption', 'economy-calendar-caption', captions[mode] + ' · 模拟数据')
  figure.append(caption, calendar('修漏水', repair.count, mode, repair.deferred),
    calendar('换家具', furniture.count, mode, furniture.deferred))
  return figure
}
