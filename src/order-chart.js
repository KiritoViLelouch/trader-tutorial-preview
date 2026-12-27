import { el } from './dom.js'
import { config, quote } from './simulation.js'
import { experimentRange, money, svgCoords, svgNode } from './position.js'

/** @typedef {'us'|'cn'} Market */
/** @typedef {{limit?:number}} ChartState */

const left = 52
const right = 346
const top = 23
const bottom = 176

function orderGraph(prices, min, max, display, onDrag, axisLabel) {
  const chart = svgNode('svg', {
    viewBox: '0 0 360 208',
    class: 'experiment-svg experiment-orders-svg',
    role: 'img',
    'aria-label': '十笔报价中的市价单和限价单'
  })
  const description = svgNode('desc', {})
  chart.append(description)
  const x = (index) => left + (right - left) * index / (prices.length - 1)
  const y = (price) => bottom - (bottom - top) * (price - min) / (max - min)
  for (const price of axisLabel) {
    const at = y(price)
    chart.append(
      svgNode('line', {x1: left, x2: right, y1: at, y2: at, class: 'experiment-gridline'}),
      svgNode('text', {
        x: left - 6, y: at + 4, class: 'experiment-svg-label', 'text-anchor': 'end'
      }, display(price))
    )
  }
  const path = svgNode('polyline', {
    points: prices.map((price, index) => x(index) + ',' + y(price)).join(' '),
    class: 'experiment-quote-line'
  })
  const guide = svgNode('line', {x1: left, x2: right, class: 'experiment-limit'})
  const limitLabel = svgNode('text', {
    x: right - 3, class: 'experiment-svg-label experiment-limit-label experiment-halo', 'text-anchor': 'end'
  })
  const dot = svgNode('circle', {r: 5, class: 'experiment-order-dot'})
  const orderLabel = svgNode('text', {
    x: left + 12, y: y(prices[0]) - 13, class: 'experiment-svg-label experiment-market-label experiment-halo'
  }, '市价买入 ' + display(prices[0]))
  const initialDot = svgNode('circle', {cx: left, cy: y(prices[0]), r: 5, class: 'experiment-market-dot'})
  const hitTarget = svgNode('line', {x1: left, x2: right, class: 'experiment-svg-drag experiment-vertical-drag'})
  chart.append(path, guide, initialDot, orderLabel, dot, limitLabel,
    svgNode('text', {x: (left + right) / 2, y: 199, class: 'experiment-svg-label', 'text-anchor': 'middle'}, '报价先后 →'),
    hitTarget)

  function update(limit, result) {
    const limitY = y(limit)
    for (const line of [guide, hitTarget]) {
      line.setAttribute('y1', String(limitY))
      line.setAttribute('y2', String(limitY))
    }
    limitLabel.setAttribute('y', String(limitY < top + 18 ? limitY + 14 : limitY - 8))
    limitLabel.textContent = '限价 ' + display(limit)
    if (result.index >= 0) {
      dot.removeAttribute('visibility')
      dot.setAttribute('cx', String(x(result.index)))
      dot.setAttribute('cy', String(y(result.price)))
      description.textContent = '市价单从第 1 笔报价开始。限价单等到第 ' + (result.index + 1) +
        ' 笔报价，首次看到不超过 ' + display(limit) + ' 的价格，成交 ' + result.qty + ' 股。'
    } else {
      dot.setAttribute('visibility', 'hidden')
      description.textContent = '市价单从第 1 笔报价开始。十笔报价里没有不超过 ' + display(limit) + ' 的价格。'
    }
  }

  function change(event) {
    const at = svgCoords(chart, event)
    onDrag(max - (max - min) * (at.y - top) / (bottom - top))
  }

  hitTarget.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return
    hitTarget.setPointerCapture(event.pointerId)
    change(event)
  })
  hitTarget.addEventListener('pointermove', (event) => {
    if (hitTarget.hasPointerCapture(event.pointerId)) change(event)
  })
  return {chart, update}
}

function resultReading(label) {
  const group = el('div', 'experiment-stat')
  const value = el('dd')
  const note = el('p', 'note')
  value.append(el('strong'), note)
  group.append(el('dt', '', label), value)
  return {
    group,
    set(text, detail) {
      value.firstElementChild.textContent = text
      note.textContent = detail
    }
  }
}

/**
 * @param {HTMLElement} root
 * @param {Market} market
 * @param {ChartState} initial
 * @param {(state:ChartState)=>void} save
 */
export function mountChart(root, market, initial, save) {
  const spec = config(market)
  const cn = market === 'cn'
  const min = cn ? 11.25 : 110
  const max = cn ? 13.75 : 130
  const start = cn ? 12 : 120
  const display = (value) => money(spec.symbol, value, false)
  const initialQuote = quote(market, start)
  const axis = cn ? [11.25, 12, 12.5, 13, 13.75] : [110, 115, 120, 125, 130]
  const marketPrice = initialQuote.prices[0]
  const marketSize = Math.min(initialQuote.requested, initialQuote.sizes[0])
  const section = el('section', 'experiment-section')
  const intro = cn
    ? '虚构股票的第一笔报价是 ¥12.50。如果你只愿出 ¥12，结果会怎样？'
    : '第一笔报价是 $125。如果你只愿出 $120，结果会怎样？'
  section.append(el('h2', '', '什么价才会成交？'), el('p', '', intro))
  const card = el('div', 'experiment-card')
  const choose = experimentRange('最高愿出价（限价）', {
    min, max, step: cn ? 0.01 : 1, value: initial?.limit ?? start, format: display,
    change: (price) => setLimit(price),
  })
  let limit = choose.set(initial?.limit ?? start)
  const plot = orderGraph(quote(market, limit).prices, min, max, display, (price) => setLimit(choose.set(price)), axis)
  const readings = el('dl', 'experiment-stats experiment-divider')
  const marketResult = resultReading('市价买入｜第 1 笔')
  const limitResult = resultReading('限价买入｜首次符合')
  readings.append(marketResult.group, limitResult.group)
  const status = el('p', 'experiment-order-status')
  status.setAttribute('role', 'status')
  const orderSize = el('p', 'note', '模拟买入 ' + initialQuote.requested + ' 股。拖动图上的虚线，或用滑块调整价格。')
  const note = el('p', 'note', cn
    ? '模拟主板普通股票，前收 ¥12.50，假设涨跌幅为 ±10%。市价委托在实际规则中另有保护限价。'
    : '报价和数量均为模拟数据。这里只比较第一笔符合条件的报价，下一节再看剩余订单。')
  card.append(plot.chart, choose.label, orderSize, readings, status, note)
  section.append(card,
    el('p', '', '接下来，用盘口看看报价旁边的数量怎样限制一笔订单的成交。'))
  root.replaceChildren(section)
  render()

  function setLimit(price) {
    limit = price
    render()
    save({limit})
  }

  function render() {
    const result = quote(market, limit)
    plot.update(limit, result)
    marketResult.set(display(marketPrice), '成交 ' + marketSize + ' 股')
    if (result.index < 0) {
      limitResult.set('未成交', '这十笔报价里没有符合的价格')
      status.textContent = '最高出 ' + display(limit) + '，没有报价在这个价位或以下，成交 0 股。'
      return
    }
    limitResult.set(display(result.price), '第 ' + (result.index + 1) + ' 笔成交 ' + result.qty + ' 股')
    const left = result.requested - result.qty
    status.textContent = '限价 ' + display(limit) + '，实际成交价 ' + display(result.price) + '。成交 ' +
      result.qty + ' 股' + (left ? '，这一档还差 ' + left + ' 股才买够。' : '，这一档已经买够。')
  }
}
