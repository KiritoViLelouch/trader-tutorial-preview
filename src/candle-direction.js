import {el} from './dom.js'
import {makeCandleChart} from './candle-chart.js'
import {compareCloses} from './candle-math.js'

/** @typedef {import('./candle-math.js').Candle} Candle */
/** @typedef {'open'|'previous'} Basis */

export function makeDirectionChart() {
  const node = el('div', 'candle-direction')
  const chart = makeCandleChart({min:7, max:13, ticks:[8, 9, 10, 11, 12]})
  const layer = el('div', 'candle-direction-layer')
  const arrow = el('span', 'candle-direction-arrow')
  const start = el('span', 'candle-direction-start')
  const end = el('span', 'candle-direction-end')
  const unavailable = el('span', 'candle-direction-unavailable', '没查到昨天的收盘价')
  node.setAttribute('role', 'img')
  chart.node.append(unavailable)
  chart.plot.append(layer)
  node.append(chart.node)

  /** @param {'open'|'close'|'previous'} key */
  function makeLevel(key) {
    const level = el('div', 'candle-direction-level')
    level.dataset.price = key
    const line = el('span', 'candle-direction-guide')
    const label = el('span', 'candle-direction-label')
    level.append(line, label)
    layer.append(level)
    return {level, label}
  }

  const open = makeLevel('open')
  const close = makeLevel('close')
  const prior = makeLevel('previous')
  const unchanged = el('span', 'candle-direction-unchanged', '没变')
  prior.level.append(unchanged)
  layer.append(arrow, start, end)

  /** @param {ReturnType<typeof makeLevel>} mark @param {string} title @param {number} price */
  function show({level, label}, title, price) {
    level.style.insetBlockStart = chart.position(price) + '%'
    label.textContent = title + ' ' + price
  }

  /** @param {Candle} bar @param {number|null} previous @param {Basis} basis */
  function update(bar, previous, basis) {
    chart.update(bar)
    const {previous:past} = compareCloses(bar, previous)
    show(open, '今开', bar.open)
    show(close, '今收', bar.close)
    if (past !== null) show(prior, '昨收', past)
    prior.level.hidden = past === null
    unavailable.hidden = past !== null
    unchanged.hidden = basis !== 'previous' || past !== bar.close

    const from = basis === 'open' ? bar.open : past
    const toY = chart.position(bar.close)
    const fromY = from === null ? toY : chart.position(from)
    const direction = from === null ? 'unavailable' : bar.close > from ? 'up' : bar.close < from ? 'down' : 'flat'
    node.dataset.basis = basis
    node.dataset.direction = direction
    start.hidden = arrow.hidden = from === null || from === bar.close
    end.hidden = from === null
    start.style.insetBlockStart = fromY + '%'
    end.style.insetBlockStart = toY + '%'
    arrow.style.insetBlockStart = Math.min(fromY, toY) + '%'
    arrow.style.blockSize = Math.abs(toY - fromY) + '%'

    const source = basis === 'open' ? '今开' : '昨收'
    const reference = from === null ? ''
      : '从' + source + '看，' + {up:'上涨', down:'下跌', flat:'没变', unavailable:''}[direction] + '。'
    node.setAttribute('aria-label', '模拟日 K 线。今天开盘价 ' + bar.open + ' 元，最高价 ' + bar.high
      + ' 元，最低价 ' + bar.low + ' 元，收盘价 ' + bar.close + ' 元。'
      + (past === null ? '没查到昨天的收盘价。' : '昨天收盘价 ' + past + ' 元。') + reference)
  }

  return {node, update}
}
