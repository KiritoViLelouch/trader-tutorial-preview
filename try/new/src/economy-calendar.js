import {el} from './dom.js'

/** @typedef {import('./economy-math.js').BookingMode} BookingMode */
/** @typedef {{count:number, deferred:number}} Orders */
/** @typedef {'done'|'later'|'extra'|'cancelled'|'stopped'} BookingMark */

const regular = 10
const captions = {
  normal: '本月照常',
  delay: '本月暂缓',
  catchup: '下月补回',
  cancel: '下月取消旧单',
  stop: '本月停工'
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
  let note = '原定订单全做完'
  if (mode === 'delay') {
    const later = regular - completed
    add(later, 'later')
    note = '推迟 ' + later + ' 单'
  } else if (mode === 'catchup') {
    const extra = completed - regular
    add(extra, 'extra')
    note = '补回 ' + extra + ' 单'
  } else if (mode === 'cancel') {
    add(cancelled, 'cancelled')
    note = '取消旧单 ' + cancelled + ' 笔'
  } else if (mode === 'stop') {
    add(regular - completed, 'stopped')
    note = '停工，原定单未做'
  }

  const footer = el('div', 'economy-calendar-footer')
  footer.append(el('span', '', note), el('strong', '', '月租 30 元'))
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
