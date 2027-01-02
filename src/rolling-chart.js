import {button, el} from './dom.js'
import {svg} from './widgets.js'

/** @typedef {'preview'|'commit'|'cancel'} DayPhase */
/** @typedef {{id:number, startX:number, startDay:number, lastDay:number, cellWidth:number, previewed:boolean}} Drag */

const days = [1, 2, 3, 4, 5]

/** @param {(day:number,phase:DayPhase)=>void} onDay */
export function makeRollingChart(onDay) {
  const node = el('div', 'rolling-chart')
  node.setAttribute('role', 'group')
  node.setAttribute('aria-label', '模拟数据。图上画的是五天的收盘价和每三天的平均价。')

  const tickets = el('div', 'rolling-tickets')
  const frame = el('div', 'rolling-frame')
  frame.tabIndex = 0
  frame.setAttribute('role', 'slider')
  frame.setAttribute('aria-label', '把方框的右边移到哪一天？')
  frame.setAttribute('aria-valuemin', '1')
  frame.setAttribute('aria-valuemax', '5')
  frame.dataset.focus = 'rolling-frame'

  const dates = el('div', 'rolling-dates')
  const plot = el('div', 'rolling-plot')
  plot.setAttribute('role', 'img')
  const reading = el('span', 'rolling-reading')
  const graph = svg('svg', {
    class:'rolling-graph', viewBox:'0 0 100 100', preserveAspectRatio:'none',
    'aria-hidden':'true'
  })
  const trend = svg('polyline', {'vector-effect':'non-scaling-stroke'})
  graph.append(trend)
  plot.append(graph, reading)

  let day = 3
  /** @type {Drag|null} */
  let drag = null

  const cells = days.map(n => {
    const price = el('strong', 'rolling-price')
    const date = button('第 ' + n + ' 天', () => onDay(n, 'commit'), 'rolling-day')
    date.dataset.day = String(n)
    date.dataset.focus = 'rolling-day-' + n
    const mark = el('span', 'rolling-mark')
    const meanTag = el('span', 'rolling-mean')
    mark.setAttribute('aria-hidden', 'true')
    mark.dataset.day = String(n)
    mark.style.insetInlineStart = (n - .5) * 20 + '%'
    mark.append(meanTag)
    tickets.append(price)
    dates.append(date)
    plot.append(mark)
    return {n, price, date, mark, meanTag}
  })

  tickets.append(frame)
  node.append(tickets, dates, plot)

  /** @param {number} n */
  const clampDay = n => Math.min(days.length, Math.max(1, n))

  /** @param {KeyboardEvent} event */
  function keyDay(event, focusedDay = day) {
    switch (event.key) {
      case 'ArrowLeft': return clampDay(focusedDay - 1)
      case 'ArrowRight': return clampDay(focusedDay + 1)
      case 'Home': return 1
      case 'End': return days.length
      default: return day
    }
  }

  frame.addEventListener('keydown', event => {
    if (drag || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    onDay(keyDay(event), 'commit')
  })
  dates.addEventListener('keydown', event => {
    if (drag || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const target = /** @type {HTMLElement} */ (event.target)
    const next = keyDay(event, Number(target.dataset.day) || day)
    cells[next - 1].date.focus({preventScroll:true})
    onDay(next, 'commit')
  })

  frame.addEventListener('pointerdown', event => {
    if (drag || !event.isPrimary || event.button !== 0) return
    const cellWidth = tickets.getBoundingClientRect().width / days.length
    if (!cellWidth) return
    drag = {id:event.pointerId, startX:event.clientX, startDay:day, lastDay:day,
      cellWidth, previewed:false}
    frame.focus({preventScroll:true})
    if (event.isTrusted) frame.setPointerCapture(event.pointerId)
  })

  /** @param {PointerEvent} event @param {Drag} gesture */
  function dayAt(event, gesture) {
    return clampDay(gesture.startDay + Math.round((event.clientX - gesture.startX) / gesture.cellWidth))
  }

  frame.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return
    const next = dayAt(event, drag)
    if (next === drag.lastDay) return
    drag.lastDay = next
    drag.previewed = true
    onDay(next, 'preview')
  })

  /** @param {PointerEvent} event */
  function finish(event) {
    if (!drag || drag.id !== event.pointerId) return
    const gesture = drag
    drag = null
    if (event.type !== 'pointerup') {
      if (gesture.previewed) onDay(gesture.startDay, 'cancel')
      return
    }
    const next = dayAt(event, gesture)
    if (next !== gesture.startDay || gesture.previewed) onDay(next, 'commit')
  }

  frame.addEventListener('pointerup', finish)
  frame.addEventListener('pointercancel', finish)
  frame.addEventListener('lostpointercapture', finish)

  /** @param {number[]} prices @param {number} next @param {(number|null)[]} means */
  function update(prices, next, means) {
    day = clampDay(next)
    const first = Math.max(1, day - 2)
    frame.style.insetInlineStart = (first - 1) * 20 + '%'
    frame.style.inlineSize = (day - first + 1) * 20 + '%'
    frame.toggleAttribute('data-incomplete', day < 3)
    frame.setAttribute('aria-valuenow', String(day))
    frame.setAttribute('aria-valuetext', '第 ' + day + ' 天，' +
      (day < 3 ? '还差 ' + (3 - day) + ' 天' : '第 ' + first + ' 天到第 ' + day + ' 天'))

    const calculated = means.filter(value => value !== null)
    const min = Math.min(...calculated)
    const max = Math.max(...calculated)
    const points = []
    const description = []
    for (const {n, price, date, mark, meanTag} of cells) {
      const value = prices[n - 1]
      price.textContent = value + ' 元'
      date.setAttribute('aria-label', '第 ' + n + ' 天，收盘价是 ' + value + ' 元')
      if (n === day) date.setAttribute('aria-current', 'date')
      else date.removeAttribute('aria-current')

      const mean = means[n - 1]
      mark.hidden = mean == null || n > day
      if (mark.hidden) {
        delete mark.dataset.value
        meanTag.textContent = ''
        continue
      }
      const y = 76 - (mean - min) / (max - min || 1) * 50
      const text = Number.isInteger(mean) ? String(mean) : mean.toFixed(2)
      mark.style.insetBlockStart = y + '%'
      mark.dataset.value = String(mean)
      mark.toggleAttribute('data-current', n === day)
      meanTag.textContent = text
      points.push((n - .5) * 20 + ',' + y)
      description.push('第 ' + n + ' 天 ' + text + ' 元')
    }

    trend.setAttribute('points', points.join(' '))
    const note = day < 3 ? '还差 ' + (3 - day) + ' 天' : '三日均价（元）'
    reading.textContent = note
    plot.setAttribute('aria-label', description.length
      ? '三日均价，' + description.join('，')
      : '三日均价，' + note)
  }

  return {node, update}
}
