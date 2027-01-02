import {button, el} from './dom.js'
import {money, whole} from './numbers.js'
import {svg, tone} from './widgets.js'

/** @typedef {{time:string, price:number|null, average?:number|null}} Point */
/** @typedef {{
 *   points:readonly Point[]
 * } & (
 *   {mode:'sample', index:boolean, day:boolean, cursor:string|null} |
 *   {mode:'mean', day?:boolean} |
 *   {mode:'retreat', clipped:boolean, previous:number} |
 *   {mode:'pace', scale:'原宽'|'半宽'|'压低纵轴'} |
 *   {mode:'peaks', selected:readonly number[]} |
 *   {mode:'range', low:number|null, high:number|null}
 * )} View */
/** @typedef {{index:number,time:string,minute:number,price:number|null,average:number|null,x:number}} Located */
/** @typedef {{x:number,y:number}} Location */
/** @typedef {{entry:Located, selected?:boolean, label:string}} PointTarget */
/** @typedef {{min:number,max:number,ticks:number[]}} PriceAxis */

const plotLeft = 16
const plotRight = 73
const plotTop = 12
const plotBottom = 87
const opening = 570
const lunchStart = 690
const lunchEnd = 780
const last = 895

/** @param {string} time */
function minuteOf(time) {
  const [hours, minutes] = time.split(':').map(Number)
  return 60 * hours + minutes
}

/** @param {number} minute */
function timeOf(minute) {
  return String(Math.floor(minute / 60)).padStart(2, '0') + ':' + String(minute % 60).padStart(2, '0')
}

/** @param {View} view @param {Located[]} [points] */
function timeline(view, points = []) {
  if (view.mode === 'sample') return view.day ? [opening, lunchStart, lunchEnd, last] : [opening, 575, 580]
  if (view.mode === 'range' || view.mode === 'mean' && (view.day || points.some(point => point.minute >= lunchEnd)))
    return [opening, lunchStart, lunchEnd, last]
  if (view.mode === 'mean') return [opening, 600, 630]
  if (view.mode === 'retreat') return [600, 605, 610]
  if (view.mode === 'pace') return [600, 605, 610, 615, 620]
  return [600, 610, 620, 630, 640]
}

/** @param {View} view @returns {PriceAxis} */
function priceAxis(view) {
  return view.mode === 'sample' && view.index
    ? {min: 996, max: 1006, ticks: [997, 1000, 1003, 1006]}
    : {min: 9.2, max: 11.2, ticks: [9.5, 10, 10.5, 11]}
}

/** @param {number} value @param {boolean} index */
function priceText(value, index) {
  return (index ? whole(value) : money(value)) + (index ? ' 点' : ' 元')
}

/** @param {HTMLElement} node @param {number} x @param {number} y */
function position(node, x, y) {
  node.style.insetInlineStart = x + '%'
  node.style.insetBlockStart = y + '%'
}

/** @param {SVGSVGElement} plot @param {string} className @param {number} x1 @param {number} y1 @param {number} x2 @param {number} y2 */
function line(plot, className, x1, y1, x2, y2) {
  plot.append(svg('line', {class: className, x1, y1, x2, y2}))
}

/** @param {string} id @param {string} label @param {()=>void} run @param {string} [kind] */
function control(id, label, run, kind = '') {
  const node = button(label, run, ('intraday-control ' + kind).trim())
  node.dataset.focus = id
  return node
}

/** @param {number} start @param {number} end */
function crossesLunch(start, end) {
  return start <= lunchStart && end >= lunchEnd
}

/**
 * @param {SVGSVGElement} plot
 * @param {Located[]} points
 * @param {'price'|'average'} key
 * @param {(price:number)=>number} yOf
 */
function plotSeries(plot, points, key, yOf) {
  const path = []
  const marks = []
  let previous = null
  const kind = key === 'price' ? 'trade' : 'mean'
  for (const entry of points) {
    const value = entry[key]
    if (value === null) {
      previous = null
      continue
    }
    const {x, minute} = entry
    const y = yOf(value)
    const join = previous !== null && !crossesLunch(previous.minute, minute)
    path.push((join ? 'L' : 'M') + x + ' ' + y)
    marks.push(svg('path', {
      class: 'intraday-point intraday-point-' + kind,
      d: 'M' + x + ' ' + y + 'h0.001'
    }))
    previous = entry
  }
  if (path.length) plot.append(svg('path', {class: 'intraday-line intraday-line-' + kind, d: path.join(' ')}), ...marks)
}

/** @param {HTMLElement} annotations @param {string} text @param {number} x @param {number} y @param {string} style */
function annotation(annotations, text, x, y, style) {
  const note = el('span', 'intraday-annotation ' + style, text)
  position(note, x, y)
  annotations.append(note)
  return note
}

/** @param {number} value @param {number} min @param {number} max */
function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

/**
 * @param {SVGSVGElement} plot
 * @param {HTMLElement} notes
 * @param {Located[]} entries
 * @param {(price:number)=>number} yOf
 */
function meanEnds(plot, notes, entries, yOf) {
  const end = entries.filter(entry => entry.price !== null).at(-1)
  if (!end || end.price === null) return
  const tradeAt = yOf(end.price)
  const avgAt = end.average === null ? null : yOf(end.average)
  let tradeLabel = clamp(tradeAt, 14, 81)
  let meanLabel = avgAt === null ? null : clamp(avgAt, 14, 81)
  if (meanLabel !== null && Math.abs(tradeLabel - meanLabel) < 23) {
    const center = clamp((tradeLabel + meanLabel) / 2, 26, 69)
    const direction = tradeLabel <= meanLabel ? 1 : -1
    tradeLabel = center - direction * 11.5
    meanLabel = center + direction * 11.5
  }

  const trade = annotation(notes, '最近成交', 76, tradeLabel, 'intraday-end')
  trade.append(el('strong', '', priceText(end.price, false)))
  line(plot, 'intraday-leader', end.x, tradeAt, 75, tradeLabel)
  if (avgAt !== null && meanLabel !== null && end.average !== null) {
    const mean = annotation(notes, '当日均价', 76, meanLabel, 'intraday-end')
    mean.append(el('strong', '', priceText(end.average, false)))
    line(plot, 'intraday-leader intraday-leader-mean', end.x, avgAt, 75, meanLabel)
  }
}

/**
 * @param {SVGSVGElement} plot
 * @param {number} at
 * @param {number} first
 * @param {number} second
 * @param {string} style
 */
function verticalRuler(plot, at, first, second, style) {
  line(plot, style, at, first, at, second)
  line(plot, style, at - 1.6, first, at + 1.6, first)
  if (first !== second) line(plot, style, at - 1.6, second, at + 1.6, second)
}

/**
 * @param {HTMLElement} stage
 * @param {PointTarget[]} targets
 * @param {(price:number)=>number} yOf
 * @param {(index:number)=>void} change
 */
function pointControls(stage, targets, yOf, change) {
  const layer = el('div', 'intraday-point-controls')
  const locators = targets.flatMap(({entry, selected, label}) => {
    if (entry.price === null) return []
    const {x, index} = entry
    const y = yOf(entry.price)
    const pick = el('button', 'intraday-control intraday-pick')
    pick.type = 'button'
    pick.dataset.focus = 'intraday-pick-' + index
    pick.dataset.point = String(index)
    pick.setAttribute('aria-label', label)
    if (selected !== undefined) pick.setAttribute('aria-pressed', String(selected))
    position(pick, x, y)
    layer.append(pick)
    return [{x, y, index}]
  })
  // 挨得近的点可能共用触控范围。按手指到中心的距离判定。
  layer.addEventListener('click', event => {
    if (!locators.length) return
    if (!event.detail && event.target instanceof HTMLButtonElement) {
      change(Number(event.target.dataset.point))
      return
    }
    const {left, top, width, height} = stage.getBoundingClientRect()
    const distance = (/** @type {Location} */ where) =>
      Math.hypot(left + width * where.x / 100 - event.clientX, top + height * where.y / 100 - event.clientY)
    const nearest = locators.reduce((a, b) => distance(a) <= distance(b) ? a : b)
    change(nearest.index)
  })
  stage.append(layer)
}

/**
 * @param {HTMLElement} feedback
 * @param {number} now
 * @param {number} previous
 * @param {number} high
 */
function retreatReadings(feedback, now, previous, high) {
  const dailyChange = now - previous
  const fromPeak = now - high
  const today = el('strong', '', money(dailyChange) === '0.00' ? '和昨天的收盘价一样' :
    '比昨天收盘时' + (dailyChange > 0 ? '高 ' : '低 ') + money(Math.abs(dailyChange)) + ' 元')
  today.dataset.tone = tone(dailyChange)
  const againstPeak = el('strong', '', fromPeak > 0 ? '比刚才的高点高 ' + money(fromPeak) + ' 元' :
    fromPeak === 0 ? '和刚才的高点一样' : '从高点回落 ' + money(Math.abs(fromPeak)) + ' 元')
  feedback.append(today, againstPeak)
}

/** @param {Located[]} entries @param {'low'|'high'} bound */
function boundPoint(entries, bound) {
  return entries.reduce((found, entry) => {
    if (entry.price === null) return found
    if (!found || found.price === null) return entry
    const closer = bound === 'low' ? entry.price < found.price : entry.price > found.price
    return closer ? entry : found
  }, /** @type {Located|null} */ (null))
}

/**
 * @param {HTMLElement} stage
 * @param {SVGSVGElement} plot
 * @param {Located[]} entries
 * @param {(price:number)=>number} yOf
 * @param {Extract<View,{mode:'range'}>} view
 * @param {(index:number)=>void} [onPick]
 */
function rangeMarks(stage, plot, entries, yOf, view, onPick) {
  const min = boundPoint(entries, 'low')
  const max = boundPoint(entries, 'high')
  if (min?.price == null || max?.price == null) return
  const bottom = yOf(min.price)
  const top = yOf(max.price)

  if (view.high !== null && view.low !== null) {
    const start = entries[0].x
    const end = entries.at(-1)?.x ?? start
    const floor = yOf(view.low)
    const ceiling = yOf(view.high)
    plot.append(svg('rect', {
      class: 'intraday-range-box', x: start, y: ceiling,
      width: Math.max(1.5, end - start), height: floor - ceiling
    }))
  }
  if (!onPick) return

  let upperButton = clamp(top, 15, 84)
  let lowerButton = clamp(bottom, 15, 84)
  if (lowerButton - upperButton < 28) {
    const center = clamp((upperButton + lowerButton) / 2, 29, 70)
    upperButton = center - 14
    lowerButton = center + 14
  }

  const picks = [
    {name:'high', entry:max, label:'最高价', y:top, at:upperButton, selected:view.high !== null},
    {name:'low', entry:min, label:'最低价', y:bottom, at:lowerButton, selected:view.low !== null}
  ]
  for (const {name, entry, label, y, at, selected} of picks) {
    const value = entry.price
    if (value === null) continue
    const pick = control('intraday-range-' + name, selected ? '✓ ' + label : label,
      () => onPick(entry.index), 'intraday-range-pick')
    pick.setAttribute('aria-label', '标出' + label + '，' + priceText(value, false))
    pick.setAttribute('aria-pressed', String(selected))
    const caption = el('span', 'intraday-range-price', priceText(value, false))
    pick.append(caption)
    pick.style.insetBlockStart = at + '%'
    line(plot, 'intraday-leader', entry.x, y, 75, at)
    stage.append(pick)
  }
}

/** @param {HTMLElement} stage @param {number[]} times @param {(minute:number)=>number} xOf */
function timeLabels(stage, times, xOf) {
  const axis = el('div', 'intraday-time-axis')
  axis.setAttribute('aria-hidden', 'true')
  const half = xOf(times.at(-1)) < 50
  const labels = half ? [times[0],times.at(-1)] :
    times.length === 5 ? times.filter((_, index) => index % 2 === 0) : times
  for (const value of labels) {
    const tick = el('span', '', timeOf(value))
    tick.style.insetInlineStart = xOf(value) + '%'
    axis.append(tick)
  }
  stage.append(axis)
}

/**
 * @param {View} view
 * @param {(index:number)=>void} [onPick]
 * @returns {HTMLElement}
 */
export function intradayChart(view, onPick) {
  const index = view.mode === 'sample' && view.index
  const modeName = index ? '街区指数' : '晴禾纸品'
  const figure = el('figure', 'intraday-chart')
  figure.dataset.mode = view.mode
  if (view.mode === 'pace') figure.dataset.scale = view.scale
  const header = el('figcaption', 'intraday-caption')
  header.append(el('strong', '', modeName + ' · 分时图'),
    el('span', '', index ? '指数 · 点' : '每股 · 元'))
  figure.append(header)

  /** @type {Located[]} */
  const located = view.points.map(({time, price, average}, index) => ({
    index, time, minute: minuteOf(time), price, average: price === null ? null : average ?? null, x: 0
  })).sort((first, second) => first.minute - second.minute)
  const times = timeline(view, located.filter(entry => entry.price !== null))
  const from = times[0]
  const until = times[times.length - 1]
  const entries = located.filter(entry => entry.minute >= from && entry.minute <= until &&
    (entry.minute <= lunchStart || entry.minute >= lunchEnd))
  const known = entries.filter(entry => entry.price !== null)
  const acrossLunch = from <= lunchStart && until >= lunchEnd
  const rightEdge = view.mode === 'pace' && view.scale === '半宽' ? (plotLeft + plotRight) / 2 : plotRight
  const lowY = view.mode === 'pace' && view.scale === '压低纵轴' ? (plotBottom + plotTop) / 2 : plotTop
  const {min, max, ticks} = priceAxis(view)
  const xOf = (/** @type {number} */ minute) => plotLeft + (rightEdge - plotLeft) * (minute - from) / (until - from)
  const yOf = (/** @type {number} */ value) => plotBottom - (plotBottom - lowY) * (value - min) / (max - min)
  for (const entry of entries) entry.x = xOf(entry.minute)

  const frame = el('div', 'intraday-frame')
  const stage = el('div', 'intraday-stage')
  const plot = svg('svg', {
    class: 'intraday-paper', viewBox: '0 0 100 100', preserveAspectRatio: 'none',
    'aria-hidden': 'true', focusable: 'false'
  })
  const notes = el('div', 'intraday-notes')
  notes.setAttribute('aria-hidden', 'true')
  stage.append(plot, notes)
  frame.append(stage)
  timeLabels(frame, times, xOf)
  figure.append(frame)

  if (acrossLunch) {
    const start = xOf(lunchStart)
    const end = xOf(lunchEnd)
    plot.append(svg('rect', {
      class: 'intraday-lunch', x: start, y: lowY, width: end - start, height: plotBottom - lowY
    }))
    annotation(notes, '午休', (start + end) / 2, (plotBottom + lowY) / 2, 'intraday-lunch-label')
  }

  for (const value of ticks) {
    const y = yOf(value)
    line(plot, 'intraday-grid-line', plotLeft, y, rightEdge, y)
    annotation(notes, index ? whole(value) : money(value, 2), plotLeft - 1.5, y, 'intraday-y-tick')
  }
  const gridTimes = view.mode === 'peaks'
    ? Array.from({length: 9}, (_, step) => from + step * 5) : times
  for (const minute of gridTimes) line(plot, 'intraday-grid-line', xOf(minute), lowY, xOf(minute), plotBottom)
  line(plot, 'intraday-axis-line', plotLeft, plotBottom, rightEdge, plotBottom)

  const feedback = el('div', 'intraday-feedback')
  const baseline = view.mode === 'retreat' ? view.previous : null
  if (baseline !== null) {
    line(plot, 'intraday-baseline', plotLeft, yOf(baseline), rightEdge, yOf(baseline))
    annotation(notes, '昨天', rightEdge + 10, yOf(baseline), 'intraday-inline-label')
      .append(el('strong', '', '收盘'))
  }

  if (view.mode === 'range') rangeMarks(stage, plot, known, yOf, view, onPick)
  if (view.mode === 'mean') plotSeries(plot, entries, 'average', yOf)
  plotSeries(plot, entries, 'price', yOf)

  if (!known.length) {
    const message = view.mode === 'sample' && !index ? '今天还没成交' : '还没收到记录'
    annotation(notes, message, (plotLeft + rightEdge) / 2, 46, 'intraday-empty')
    feedback.append(el('span', '', message))
  }

  if (view.mode === 'sample' && view.cursor !== null) {
    const time = view.cursor
    const x = xOf(minuteOf(time))
    if (x >= plotLeft && x <= rightEdge)
      line(plot, 'intraday-cursor', x, lowY, x, plotBottom)
    feedback.append(el('strong', '', '请选出这个时间的价格 ' + time))
  }

  if (view.mode === 'mean') meanEnds(plot, notes, known, yOf)

  if (view.mode === 'retreat') {
    const peak = known[1]
    const end = known[2]
    if (peak?.price != null && onPick) {
      const target = {
        entry: peak, selected: view.clipped,
        label: (view.clipped ? '已经标出高点，' : '点一下标出高点，') + peak.time + '，' + priceText(peak.price, false)
      }
      pointControls(stage, [target], yOf, onPick)
      annotation(notes, view.clipped ? '这是高点' : '标出高点', peak.x,
        yOf(peak.price) - 11, 'intraday-clip-label')
    }
    if (peak?.price != null && end?.price != null && view.clipped) {
      const tip = yOf(end.price)
      verticalRuler(plot, 20, yOf(view.previous), tip, 'intraday-ruler intraday-ruler-prior')
      verticalRuler(plot, 80, yOf(peak.price), tip, 'intraday-ruler')
      retreatReadings(feedback, end.price, view.previous, peak.price)
    }
  }

  if (view.mode === 'pace') {
    const first = known[0]
    const end = known.at(-1)
    if (first?.price != null) {
      const note = annotation(notes, first.time, first.x + 1, yOf(first.price) + 13, 'intraday-inline-label')
      note.append(el('strong', '', priceText(first.price, false)))
    }
    if (end?.price != null && end !== first) {
      const note = annotation(notes, end.time, end.x + 2, yOf(end.price) - 16, 'intraday-inline-label')
      note.append(el('strong', '', priceText(end.price, false)))
    }
  }

  if (view.mode === 'peaks') {
    if (onPick) pointControls(stage, known.map(entry => ({
      entry, selected: view.selected.includes(entry.index),
      label: entry.time + '，' + (entry.price === null ? '' : priceText(entry.price, false))
    })), yOf, onPick)
    const hits = known.filter(entry => view.selected.includes(entry.index))
    if (hits.length === 2) {
      const [first, second] = hits
      const rulerY = 94
      for (const point of hits) line(plot, 'intraday-ruler', point.x, plotBottom, point.x, rulerY + 2)
      line(plot, 'intraday-ruler', first.x, rulerY, second.x, rulerY)
      feedback.append(el('strong', '', first.time + ' → ' + second.time + ' · 相隔 ' +
        whole(second.minute - first.minute) + ' 分钟'))
    } else if (hits.length === 1) {
      feedback.append(el('span', '', '已标出 ' + hits[0].time))
    }
  }
  if (feedback.childElementCount) figure.append(feedback)

  const spoken = el('ul', 'intraday-a11y')
  spoken.setAttribute('aria-label', acrossLunch ? '按时间排列的已知记录，11:30 到 13:00 午休' : '按时间排列的已知记录')
  for (const entry of known) {
    if (entry.price === null) continue
    const name = index ? '街区指数' : '最近成交'
    const average = view.mode === 'mean' && entry.average !== null
      ? '，当日均价 ' + priceText(entry.average, false) : ''
    spoken.append(el('li', '', entry.time + '，' + name + ' ' + priceText(entry.price, index) + average))
  }
  if (spoken.childElementCount) figure.append(spoken)
  return figure
}

/**
 * @param {number} low
 * @param {number} high
 * @param {(side:'low'|'high',delta:number)=>void} onDelta
 * @returns {HTMLElement}
 */
export function sharePieces(low, high, onDelta) {
  const figure = el('figure', 'intraday-pieces')
  figure.setAttribute('aria-label', '每张纸片代表 100 股')
  const groups = el('div', 'intraday-pieces-groups')
  const cases = /** @type {{side:'low'|'high', price:number,count:number}[]} */ ([
    {side:'low', price:10, count:low},
    {side:'high', price:11, count:high}
  ])
  for (const {side, price, count} of cases) {
    const group = el('div', 'intraday-piece-group')
    const label = price + ' 元一股'
    const title = el('strong', 'intraday-piece-reading', label + ' · ' + whole(count * 100) + ' 股')
    const papers = el('div', 'intraday-paper-strip')
    papers.setAttribute('aria-hidden', 'true')
    for (let index = 0; index < 3; index++) {
      const piece = el('span', 'intraday-piece', index < count ? '100' : '')
      piece.toggleAttribute('data-filled', index < count)
      papers.append(piece)
    }
    const buttons = el('div', 'intraday-piece-controls')
    buttons.setAttribute('role','group')
    buttons.setAttribute('aria-label','调整'+label+'的股数')
    for (const delta of [-1, 1]) {
      const enabled = delta < 0 ? count > 0 : count < 3
      const verb = delta < 0 ? '减' : '加'
      const step = control('intraday-piece-' + side + '-' + (delta < 0 ? 'minus' : 'plus'),
        delta < 0 ? '−' : '+', () => { if (enabled) onDelta(side, delta) })
      step.setAttribute('aria-label', label + '，' + verb + ' 100 股')
      step.setAttribute('aria-disabled', String(!enabled))
      buttons.append(step)
    }
    group.append(title, papers, buttons)
    groups.append(group)
  }
  figure.append(groups)
  return figure
}
