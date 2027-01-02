import {el} from './dom.js'
import {svg} from './widgets.js'
import {bodyEdges,priceRange} from './candle-math.js'

/** @typedef {import('./candle-math.js').Candle} Candle */
/** @typedef {keyof Candle} PriceKey */
/** @typedef {'tape'|'folded'|'edit'} CandleMode */
/** @typedef {'preview'|'commit'|'cancel'} EditPhase */
/** @typedef {{key:PriceKey, id:number, startY:number, startPrice:number, lastPrice:number, step:number, previewed:boolean}} Drag */

/** @type {PriceKey[]} */
const keys = ['open', 'high', 'low', 'close']
const short = {open:'开', high:'高', low:'低', close:'收'}
export const priceNames = {open:'开盘价', high:'最高价', low:'最低价', close:'收盘价'}

/** @param {{min?:number,max?:number,ticks?:number[]}} [range] */
export function makeCandleChart({min = priceRange.min, max = priceRange.max, ticks} = {}) {
  const node = el('div', 'candle-chart')
  const plot = el('div', 'candle-plot')
  const unit = el('span','candle-unit','元')
  const axis = el('div', 'candle-axis')
  axis.setAttribute('aria-hidden', 'true')
  const marks = el('div', 'candle-marks')
  const wick = el('span', 'candle-wick')
  const body = el('span', 'candle-body')
  marks.setAttribute('role', 'img')
  marks.append(wick, body)
  plot.append(axis, marks)
  node.append(plot,unit)

  /** @param {number} price */
  const position = price => (max - price) / (max - min) * 100
  const step = () => plot.getBoundingClientRect().height / (max - min)

  const prices = ticks ?? Array.from({length:5}, (_, i) => min + (max - min) * i / 4)
  if (ticks) node.classList.add('candle-chart-labelled')
  for (const price of new Set(prices)) {
    if (!Number.isFinite(price) || price < min || price > max) continue
    const tick = el('span', 'candle-tick')
    tick.dataset.value = String(price)
    tick.style.insetBlockStart = position(price) + '%'
    if (ticks) tick.append(el('span', 'candle-tick-label', String(price)))
    axis.append(tick)
  }

  /** @param {HTMLElement} mark @param {number} top @param {number} bottom */
  function draw(mark, top, bottom) {
    mark.style.insetBlockStart = position(top) + '%'
    mark.style.blockSize = (position(bottom) - position(top)) + '%'
  }

  /** @param {Candle|null} bar */
  function update(bar) {
    marks.hidden = !bar
    if (!bar) marks.removeAttribute('aria-label')
    if (!bar) return
    const {open, high, low, close} = bar
    body.dataset.shape = close > open ? 'hollow' : close < open ? 'solid' : 'flat'
    draw(wick, high, low)
    const {top,bottom} = bodyEdges(bar)
    draw(body, top, bottom)
    marks.setAttribute('aria-label', '模拟日 K 线，'
      + keys.map(key => priceNames[key] + ' ' + bar[key] + ' 元').join('，'))
  }
  update(null)
  return {node, plot, update, position, step}
}

/**
 * @param {(key:PriceKey,price:number,phase:EditPhase)=>void} onEdit
 * @param {(key:PriceKey)=>void} onPick
 */
export function makeCandleEditor(onEdit, onPick) {
  const node = el('div', 'candle-editor')
  const chart = makeCandleChart({ticks:[5, 10, 15, 20]})
  const layer = el('div', 'candle-layer')
  const tickets = el('ol', 'candle-tape')
  tickets.setAttribute('aria-label', '模拟数据。每一笔都按成交的先后顺序排列。')
  const trail = svg('svg', {
    class:'candle-trail', viewBox:'0 0 100 100', preserveAspectRatio:'none', 'aria-hidden':'true'
  })
  const path = svg('polyline', {'vector-effect':'non-scaling-stroke'})
  trail.append(path)
  chart.plot.append(trail, tickets, layer)
  node.append(chart.node)

  /** @type {Candle|null} */
  let current = null
  /** @type {Drag|null} */
  let drag = null
  let tapeKey = ''

  /** @param {PriceKey} key @param {PointerEvent} event */
  function finish(key, event) {
    if (drag?.key !== key || drag.id !== event.pointerId) return
    const {startY, startPrice, step, previewed} = drag
    drag = null
    if (event.type !== 'pointerup') {
      if (previewed) onEdit(key, startPrice, 'cancel')
      return
    }
    const price = startPrice + Math.round((startY - event.clientY) / step)
    if (price !== startPrice || previewed) onEdit(key, price, 'commit')
  }

  const handles = keys.map(key => {
    const row = el('div', 'candle-level')
    row.dataset.price = key
    const guide = el('span', 'candle-guide')
    guide.setAttribute('aria-hidden', 'true')
    const tag = el('span', 'candle-price')
    tag.dataset.focus = 'candle-' + key
    row.append(guide, tag)
    layer.append(row)

    tag.addEventListener('pointerdown', event => {
      if (!current || tag.tabIndex !== 0 || drag || !event.isPrimary || event.button !== 0) return
      drag = {key, id:event.pointerId, startY:event.clientY,
        startPrice:current[key], lastPrice:current[key], step:chart.step(), previewed:false}
      if (event.isTrusted) tag.setPointerCapture(event.pointerId)
      tag.focus({preventScroll:true})
      onPick(key)
    })
    tag.addEventListener('pointermove', event => {
      if (drag?.key !== key || drag.id !== event.pointerId) return
      const price = drag.startPrice + Math.round((drag.startY - event.clientY) / drag.step)
      if (price === drag.lastPrice) return
      drag.lastPrice = price
      drag.previewed = true
      onEdit(key, price, 'preview')
    })
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      tag.addEventListener(type, event => finish(key, /** @type {PointerEvent} */ (event)))
    }
    tag.addEventListener('focus', () => { if (current) onPick(key) })
    tag.addEventListener('click', () => { if (current) onPick(key) })
    tag.addEventListener('keydown', event => {
      if (!current || tag.tabIndex !== 0 || drag) return
      const price = current[key]
      switch (event.key) {
        case 'ArrowUp':
        case 'ArrowRight':
        case '+':
          event.preventDefault()
          onEdit(key, price + priceRange.step, 'commit')
          break
        case 'ArrowDown':
        case 'ArrowLeft':
        case '-':
          event.preventDefault()
          onEdit(key, price - priceRange.step, 'commit')
          break
        case 'Home':
        case 'End':
          event.preventDefault()
          onEdit(key, Number(tag.getAttribute(event.key === 'Home' ? 'aria-valuemin' : 'aria-valuemax')), 'commit')
          break
        case 'Enter':
        case ' ':
          event.preventDefault()
          onPick(key)
          break
      }
    })
    return {key, row, tag}
  })

  /** @param {Candle|null} bar @param {number[]} tape */
  function drawTape(bar, tape) {
    const signature = tape.join(',') + '|' + (bar ? keys.map(key => bar[key]).join(',') : '')
    if (signature === tapeKey) return
    tapeKey = signature
    const places = {open:0, high:tape.indexOf(bar?.high), low:tape.indexOf(bar?.low), close:tape.length - 1}
    const points = tape.map((price, i) => {
      const x = (i + .5) / tape.length * 100
      const y = chart.position(price)
      const roles = bar ? keys.filter(key => places[key] === i) : []
      const name = roles.map(key => short[key]).join('/')
      const ticket = el('li', 'candle-ticket')
      ticket.style.insetInlineStart = x + '%'
      ticket.style.insetBlockStart = y + '%'
      ticket.append(el('span', 'candle-ticket-price', (name ? name + ' ' : '') + price),
        el('span', 'candle-ticket-order', '第 ' + (i + 1) + ' 笔'))
      ticket.setAttribute('aria-label', '第 ' + (i + 1) + ' 笔，' + price + ' 元'
        + (name ? '，' + roles.map(key => priceNames[key]).join('、') : ''))
      return {ticket, point:x + ',' + y}
    })
    tickets.replaceChildren(...points.map(item => item.ticket))
    path.setAttribute('points', points.map(item => item.point).join(' '))
  }

  /** @param {Candle|null} bar @param {CandleMode} mode @param {PriceKey} selected @param {number[]} tape */
  function update(bar, mode, selected, tape) {
    node.hidden = !bar
    current = mode === 'edit' ? bar : null
    node.dataset.mode = mode
    const showTape = mode === 'tape' && tape.length > 0
    tickets.hidden = !showTape
    trail.toggleAttribute('hidden', !showTape)
    if (showTape) drawTape(bar, tape)
    layer.hidden = mode === 'tape' || !bar
    layer.setAttribute('aria-hidden', String(!current))
    chart.update(mode === 'tape' ? null : bar)
    if (!bar || mode === 'tape') return

    for (const {key, row, tag} of handles) {
      const price = bar[key]
      const active = !!current && selected === key
      row.style.insetBlockStart = chart.position(price) + '%'
      row.toggleAttribute('data-selected', active)
      if (tag.textContent !== short[key] + ' ' + price) tag.textContent = short[key] + ' ' + price
      tag.title = current ? priceNames[key]+'，每次调 '+priceRange.step+' 元' : priceNames[key]
      tag.tabIndex = current ? 0 : -1
      if (!current) {
        tag.removeAttribute('role')
        continue
      }
      tag.setAttribute('role', 'slider')
      tag.setAttribute('aria-label', priceNames[key])
      tag.setAttribute('aria-orientation', 'vertical')
      tag.setAttribute('aria-valuenow', String(price))
      tag.setAttribute('aria-valuetext', price + ' 元' + (active ? '，当前选中' : ''))
      tag.setAttribute('aria-valuemin', String(key === 'high' ? bodyEdges(bar).top : priceRange.min))
      tag.setAttribute('aria-valuemax', String(key === 'low' ? bodyEdges(bar).bottom : priceRange.max))
    }
  }

  return {node, update}
}
