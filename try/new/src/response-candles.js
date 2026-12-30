import {bodyEdges, compareCloses} from './candle-math.js'
import {el} from './dom.js'
import {answerNumber} from './numbers.js'
import {svg} from './widgets.js'

/** @typedef {import('./candle-math.js').Candle} Candle */
/** @typedef {{price: number, label: string}} Reference */
/** @typedef {Reference & {benchmark?: boolean}} Level */

const height = 44
const padding = 7
const separation = 14

/**
 * 在两侧按从高到低的顺序排价签。同价时引线仍指向同一高度。
 * @param {Level[]} levels
 * @param {(price: number) => number} position
 * @param {boolean} left
 */
function drawLabels(levels, position, left) {
  const labels = el('div', left ? 'reply-candle-left' : 'reply-candle-right')
  /** @type {SVGPolylineElement[]} */
  const guides = []
  const sorted = [...levels].sort((a, b) => b.price - a.price)
  let last = padding - separation
  for (const [i, {price, label, benchmark}] of sorted.entries()) {
    const exact = position(price)
    const ceiling = height - padding - (sorted.length - 1 - i) * separation
    const y = Math.max(last + separation, Math.min(ceiling, exact))
    last = y

    const tag = el('span', benchmark ? 'reply-candle-tag reply-candle-ref' : 'reply-candle-tag',
      label + ' ' + answerNumber(price) + ' 元')
    tag.style.insetBlockStart = y + 'px'
    labels.append(tag)

    const points = benchmark ? `0,${y} 14,${exact} 100,${exact}`
      : left ? `0,${y} 12,${y} 50,${exact}` : `62,${exact} 88,${y} 100,${y}`
    guides.push(svg('polyline', {
      class: benchmark ? 'reply-candle-guide reply-candle-benchmark' : 'reply-candle-guide',
      points, 'vector-effect': 'non-scaling-stroke'
    }))
  }
  return {labels, guides}
}

/**
 * @param {Candle} quote
 * @param {string} note
 * @param {Reference} [reference]
 */
function renderCandle(quote, note, reference) {
  const {open, high, low, close} = quote
  const {top, bottom} = bodyEdges(quote)
  const max = Math.max(high, reference?.price ?? high)
  const min = Math.min(low, reference?.price ?? low)
  /** @param {number} price */
  const position = price => max === min ? height / 2
    : padding + (height - 2 * padding) * (max - price) / (max - min)

  /** @type {Level[]} */
  const limits = [{price: high, label: '最高'}, {price: low, label: '最低'}]
  if (reference) limits.push({...reference, benchmark: true})
  const left = drawLabels(limits, position, true)
  const right = drawLabels([{price: open, label: '开头'}, {price: close, label: '结尾'}], position, false)
  const chart = svg('svg', {
    viewBox: `0 0 100 ${height}`, preserveAspectRatio: 'none', 'aria-hidden': 'true'
  })
  chart.append(...left.guides, ...right.guides, svg('line', {
    class: 'reply-candle-wick', x1: 50, x2: 50, y1: position(high), y2: position(low),
    'vector-effect': 'non-scaling-stroke'
  }))

  const {kind} = compareCloses(quote)
  if (top === bottom) {
    chart.append(svg('line', {
      class: 'reply-candle-flat', x1: 38, x2: 62, y1: position(top), y2: position(top),
      'vector-effect': 'non-scaling-stroke'
    }))
  } else {
    chart.append(svg('rect', {
      class: kind === '阳线' ? 'reply-candle-hollow' : 'reply-candle-solid',
      x: 38, width: 24, y: position(top), height: position(bottom) - position(top),
      'vector-effect': 'non-scaling-stroke'
    }))
  }

  const row = el('div', 'reply-candle-plot')
  row.append(left.labels, chart, right.labels)
  const caption = el('figcaption', 'reply-candle-caption')
  caption.textContent = note
  const figure = el('figure', 'reply-candle')
  figure.setAttribute('aria-label', '模拟日 K 线')
  figure.append(row)
  if (note) figure.append(caption)
  return figure
}

/**
 * @param {string} title
 * @param {Candle} quote
 * @param {string} note
 * @param {Reference} [reference]
 * @returns {import('./response-art.js').Scene}
 */
export function candleScene(title, quote, note, reference) {
  return {kind: 'custom', title, render: () => renderCandle(quote, note, reference)}
}
