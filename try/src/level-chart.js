import {makeCandleChart, priceNames} from './candle-chart.js'
import {el} from './dom.js'
import {svg} from './widgets.js'

/** @typedef {import('./candle-math.js').Candle} Candle */
/** @typedef {keyof Candle} PriceKey */

const short = {open:'开', high:'高', low:'低', close:'收'}

/**
 * @param {Candle} bar
 * @param {number} average
 * @param {string} label
 */
export function levelChart(bar, average, label) {
  const min = Math.min(6, Math.floor(Math.min(bar.low, average)) - 1)
  const max = Math.max(14, Math.ceil(Math.max(bar.high, average)) + 1)
  const chart = makeCandleChart({min, max})
  chart.node.classList.add('level-chart')
  chart.update(bar)

  const benchmark = el('div', 'level-benchmark')
  benchmark.dataset.value = String(average)
  const line = el('span', 'level-benchmark-line')
  line.setAttribute('aria-hidden', 'true')
  const name = el('span', 'level-benchmark-name', label)
  const value = el('strong', 'level-benchmark-value', average.toFixed(2))
  const tag = el('span', 'level-benchmark-tag')
  tag.setAttribute('role', 'img')
  tag.setAttribute('aria-label', label + ' ' + average.toFixed(2) + ' 元')
  tag.append(name, value)
  benchmark.append(line, tag)
  benchmark.style.insetBlockStart = chart.position(average) + '%'
  chart.plot.append(benchmark)

  const guides = svg('svg', {
    class:'level-guides', viewBox:'0 0 100 100', preserveAspectRatio:'none',
    'aria-hidden':'true'
  })
  chart.plot.append(guides)

  /** @param {PriceKey} first @param {PriceKey} second @param {'left'|'right'} side */
  function drawPair(first, second, side) {
    const marks = [first, second].map(key => ({key, y:chart.position(bar[key])}))
      .sort((a, b) => a.y - b.y)
    const upper = Math.min(81, Math.max(0, Math.min(marks[0].y, (marks[0].y + marks[1].y - 19) / 2)))
    const lower = Math.min(100, Math.max(marks[1].y, upper + 19))

    for (const [i, mark] of marks.entries()) {
      const y = i ? lower : upper
      const {key} = mark
      const price = el('span', 'level-price', short[key] + ' ' + bar[key])
      price.dataset.price = key
      price.dataset.value = String(bar[key])
      price.dataset.side = side
      price.style.insetBlockStart = y + '%'
      price.title = priceNames[key] + ' ' + bar[key] + ' 元'
      price.setAttribute('aria-hidden', 'true')
      chart.plot.append(price)
      guides.append(svg('line', {
        x1:'30', y1:String(mark.y), x2:side === 'left' ? '20' : '40', y2:String(y),
        'vector-effect':'non-scaling-stroke'
      }))
    }
  }

  drawPair('high', 'low', 'left')
  drawPair('open', 'close', 'right')
  return chart.node
}
