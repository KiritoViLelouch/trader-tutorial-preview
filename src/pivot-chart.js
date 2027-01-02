import {button, el} from './dom.js'
import {svg} from './widgets.js'

/** @typedef {'support'|'resistance'} Line */
/** @typedef {{prices:number[], selected:number[], support:number|null, resistance:number|null, editing:Line, future:number[]}} PivotView */

const historyCount = 8
const futureCount = 2
const min = 6
const max = 14
const names = {support:'支撑', resistance:'压力'}
const plotX = index => (index + .5) * 10
const plotY = price => (max - price) / (max - min) * 100
const clampLevel = price => Math.max(min, Math.min(max, price))

/** @param {(index:number)=>void} onPick @param {(price:number)=>void} onLevel */
export function makePivotChart(onPick, onLevel) {
  const node = el('div', 'pivot-chart')
  node.setAttribute('role', 'group')
  node.setAttribute('aria-label', '模拟数据。在图上找高点和低点，画出压力线和支撑线。')
  const unit = el('span', 'pivot-unit', '价格（元）')
  const plot = el('div', 'pivot-plot')
  const picks = el('div', 'pivot-picks')
  picks.setAttribute('role', 'group')
  picks.setAttribute('aria-label', '前面每一笔的价格')

  const canvas = el('div', 'pivot-canvas')
  canvas.setAttribute('role', 'slider')
  canvas.setAttribute('aria-orientation', 'vertical')
  canvas.setAttribute('aria-valuemin', String(min))
  canvas.setAttribute('aria-valuemax', String(max))
  canvas.tabIndex = 0
  canvas.dataset.focus = 'pivot-canvas'
  const follow = el('span', 'pivot-follow')
  const backdrop = el('span', 'pivot-backdrop')
  backdrop.setAttribute('aria-hidden', 'true')
  const graph = svg('svg', {
    class:'pivot-graph', viewBox:'0 0 100 100', preserveAspectRatio:'none',
    'aria-hidden':'true'
  })
  const oldPath = svg('polyline', {class:'pivot-history', 'vector-effect':'non-scaling-stroke'})
  const newPath = svg('polyline', {class:'pivot-future', 'vector-effect':'non-scaling-stroke'})
  graph.append(oldPath, newPath)

  /** @param {Line} kind */
  function makeLine(kind) {
    const line = el('span', 'pivot-line')
    line.dataset.line = kind
    line.setAttribute('aria-hidden', 'true')
    const tag = el('span', 'pivot-level')
    tag.dataset.line = kind
    tag.setAttribute('role', 'img')
    return {kind, line, tag}
  }

  const support = makeLine('support')
  const resistance = makeLine('resistance')

  /** @param {HTMLElement} point @param {number} index */
  function positionPoint(point, index) {
    point.style.insetInlineStart = plotX(index) + '%'
    const price = el('span', 'pivot-price')
    const mark = el('span', 'pivot-dot')
    mark.setAttribute('aria-hidden', 'true')
    point.append(price, mark)
    return {point, price}
  }

  const oldPoints = Array.from({length:historyCount}, (_, index) => {
    const point = button('', () => onPick(index), 'pivot-point')
    point.dataset.index = String(index)
    point.dataset.focus = 'pivot-point-' + index
    point.addEventListener('keydown', event => {
      const direction = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
      if (!direction) return
      event.preventDefault()
      oldPoints[index + direction]?.point.focus({preventScroll:true})
    })
    picks.append(point)
    return {...positionPoint(point, index), point}
  })
  const newPoints = Array.from({length:futureCount}, (_, index) => {
    const point = el('span', 'pivot-point pivot-point-future')
    point.dataset.future = String(index)
    plot.append(point)
    return positionPoint(point, historyCount + index)
  })

  plot.prepend(backdrop, canvas, support.line, resistance.line, graph)
  plot.append(picks, support.tag, resistance.tag)
  node.append(unit, plot, follow)

  let current = 10
  canvas.addEventListener('click', event => {
    if (canvas.tabIndex<0) return
    const rect = canvas.getBoundingClientRect()
    if (!rect.height) return
    const price = max - (event.clientY - rect.top) / rect.height * (max - min)
    onLevel(clampLevel(Math.round(price)))
  })
  canvas.addEventListener('keydown', event => {
    if (canvas.tabIndex<0) return
    let price = current
    switch (event.key) {
      case 'ArrowUp': price++; break
      case 'ArrowDown': price--; break
      case 'Home': price = min; break
      case 'End': price = max; break
      default: return
    }
    event.preventDefault()
    onLevel(clampLevel(price))
  })

  /** @param {HTMLElement} point @param {HTMLSpanElement} tag @param {number} price */
  function drawPoint(point, tag, price) {
    point.dataset.value = String(price)
    point.style.insetBlockStart = plotY(price) + '%'
    point.toggleAttribute('data-label-above', price >= 10)
    tag.textContent = String(price)
  }

  /** @param {PivotView} view */
  function update({prices, selected, support:low, resistance:high, editing, future}) {
    node.dataset.editing = editing
    const locked = future.length>0
    canvas.tabIndex = locked ? -1 : 0
    canvas.setAttribute('aria-disabled',String(locked))
    for (const {point} of oldPoints) point.disabled = locked
    current = (editing === 'support' ? low : high) ?? 10
    canvas.setAttribute('aria-label', '调' + names[editing] + '价位')
    canvas.setAttribute('aria-valuenow', String(current))
    canvas.setAttribute('aria-valuetext', (editing === 'support' ? low : high) == null
      ? '还没画线，可以从 ' + current + ' 元开始调' : current + ' 元')

    for (const [index, {point, price}] of oldPoints.entries()) {
      const value = prices[index]
      drawPoint(point, price, value)
      point.setAttribute('aria-label', '第 ' + (index + 1) + ' 笔，' + value + ' 元')
      point.setAttribute('aria-pressed', String(selected.includes(index)))
    }
    for (const [index, {point, price}] of newPoints.entries()) {
      const value = future[index]
      point.hidden = value == null
      if (point.hidden) {
        delete point.dataset.value
        point.removeAttribute('aria-label')
        point.removeAttribute('data-label-above')
        point.style.removeProperty('inset-block-start')
        price.textContent = ''
      } else {
        drawPoint(point, price, value)
        point.setAttribute('role', 'img')
        point.setAttribute('aria-label', '后续第 ' + (index + 1) + ' 笔，' + value + ' 元')
      }
    }

    oldPath.setAttribute('points', prices.map((price, index) => plotX(index) + ',' + plotY(price)).join(' '))
    const next = future.length ? [prices[historyCount - 1], ...future] : []
    newPath.setAttribute('points', next.map((price, index) =>
      plotX(index + historyCount - 1) + ',' + plotY(price)).join(' '))
    follow.textContent = future.length ? '后续' : '后面的价格还没揭开'

    const levels = [{...support, value:low}, {...resistance, value:high}]
    const drawn = levels.filter(level => level.value != null).sort((a, b) => b.value - a.value)
    const firstY = drawn.length ? Math.min(plotY(drawn[0].value), 84) : 0
    for (const {kind, line, tag, value} of levels) {
      line.hidden = tag.hidden = value == null
      if (value == null) {
        delete line.dataset.value
        tag.removeAttribute('aria-label')
        tag.textContent = ''
        continue
      }
      const y = plotY(value)
      let tagY = y
      if (drawn.length === 2 && Math.abs(high - low) < 1.3) {
        tagY = drawn[0].kind === kind ? firstY : Math.max(firstY + 16, y)
      }
      line.dataset.value = String(value)
      line.style.insetBlockStart = y + '%'
      line.toggleAttribute('data-coincident', low === high)
      tag.style.insetBlockStart = tagY + '%'
      tag.toggleAttribute('data-editing', editing === kind)
      tag.textContent = names[kind] + ' ' + value
      tag.setAttribute('aria-label', names[kind] + '线，' + value + ' 元')
    }
  }

  return {node, update}
}
