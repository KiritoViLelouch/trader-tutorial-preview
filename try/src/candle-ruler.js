import {el,button} from './dom.js'
import {makeCandleChart} from './candle-chart.js'
import {levels,measureSpan,segmentEnds,lengths} from './candle-math.js'

/** @typedef {import('./candle-math.js').Candle} Candle */
/** @typedef {import('./candle-math.js').Endpoint} End */
/** @typedef {import('./candle-math.js').Segment} Segment */
/** @typedef {import('./candle-math.js').Pair} Pair */
/** @typedef {import('./candle-math.js').Interval} Interval */
/** @typedef {{target:Pair|null,picked:End[],done:Segment[]}} RulerOptions */

/** @type {End[]} */
export const ends = ['high', 'top', 'bottom', 'low']
export const captions = {high:'最高', top:'实体上沿', bottom:'实体下沿', low:'最低'}
export const summaries = {upper:'上影', body:'实体', lower:'下影'}

/** @param {(key:End)=>void} onPick */
export function makeCandleRuler(onPick) {
  const node = el('div', 'candle-ruler')
  const chart = makeCandleChart({min:6,max:16,ticks:[6, 8, 10, 12, 14, 16]})
  const points = el('div', 'candle-ruler-points')
  points.setAttribute('role', 'group')
  points.setAttribute('aria-label', '尺子的四个价位')
  const drawing = el('div', 'candle-ruler-drawing')
  drawing.setAttribute('aria-hidden', 'true')
  const complete = el('p', 'candle-ruler-complete')
  chart.plot.append(drawing, points)
  chart.node.append(complete)
  node.append(chart.node)

  const handles = ends.map(key => {
    const level = el('div', 'candle-ruler-level')
    level.dataset.end = key
    const line = el('span', 'candle-ruler-guide')
    line.setAttribute('aria-hidden', 'true')
    const tag = button('', () => onPick(key), 'candle-ruler-tag')
    tag.dataset.focus = 'ruler-' + key
    const label = el('span', 'candle-ruler-label', captions[key].replace('实体',''))
    const price = el('strong', 'candle-ruler-price')
    tag.append(label, price)
    level.append(line, tag)
    points.append(level)
    return {key, level, tag, price}
  })

  /** @param {string} kind @param {Interval} interval @param {Segment} [segment] */
  function range(kind, [top,bottom], segment) {
    const band = el('span', 'candle-ruler-range')
    const y = chart.position(top)
    band.style.insetBlockStart = y + '%'
    band.style.blockSize = (chart.position(bottom) - y) + '%'
    band.dataset.kind = kind
    if (segment) {
      band.dataset.segment = segment
      band.append(el('span', 'candle-ruler-marker'),
        el('span', 'candle-ruler-length', (top - bottom) + ' 元'))
    }
    band.toggleAttribute('data-zero', top === bottom)
    drawing.append(band)
  }

  /** @param {Candle} bar @param {RulerOptions} options */
  function update(bar, {target, picked, done}) {
    const prices = levels(bar)
    const sizes = lengths(bar)
    chart.update(bar)

    for (const {key,level,tag,price} of handles) {
      const value = prices[key]
      const edge = key === 'top' || key === 'bottom'
      const side = !edge ? '' : bar.open === bar.close ? '开收' : value === bar.open ? '开' : '收'
      const sideLabel = side === '开收' ? '开盘价和收盘价' : side === '开' ? '开盘价' : '收盘价'
      level.style.insetBlockStart = chart.position(value) + '%'
      price.textContent = value + (side ? ' ' + side : '')
      tag.setAttribute('aria-label', captions[key] + ' ' + value + ' 元' + (edge ? '，' + sideLabel : ''))
      tag.setAttribute('aria-pressed', String(picked.includes(key)))
      tag.disabled = !target
    }

    drawing.replaceChildren()
    complete.textContent = done.map(segment => {
      const [a,b] = segmentEnds[segment]
      range('done', [prices[a],prices[b]], segment)
      return summaries[segment] + ' ' + sizes[segment] + ' 元'
    }).join(' · ')
    complete.hidden = !done.length
    node.dataset.state = target ? 'ready' : 'idle'
    if (!target || !picked.length) return

    if (picked.length === 1) {
      const price = prices[picked[0]]
      range('picked', [price,price])
      node.dataset.state = 'one'
      return
    }

    const [first,second] = picked
    const span = measureSpan(bar,target,first,second)
    range('picked',span.measured)
    node.dataset.state = span.ok ? 'correct' : 'wrong'
    if (span.ok) return
    range('expected',span.expected)
    span.extra.forEach(piece => range('extra', piece))
    span.missing.forEach(piece => range('missing', piece))
  }

  return {node,update}
}
