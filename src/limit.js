import {el, keepInView} from './dom.js'
import {quote} from './simulation.js'
import {chart, largeNumber, ledger, money, priceTag, range, setNumber, svg} from './widgets.js'

const minLimit = 110
const maxLimit = 130
const top = 14
const bottom = 84
const y = price => top + (maxLimit - price) / (maxLimit - minLimit) * (bottom - top)
const pct = value => value + '%'
const displayPrice = value => money(value) + ' 元'

/** @param {ReturnType<typeof quote>} book */
function quoteTable(book) {
  const details = el('details', 'limit-quote-details')
  const table = el('table', 'widget-ledger-table')
  table.setAttribute('aria-label', '模拟报价。看看每次卖家要多少钱，愿意卖多少股')
  const head = table.createTHead().insertRow()
  for (const name of ['第几次报价', '卖家要价（元）', '愿意卖几股']) {
    const cell = el('th', '', name)
    cell.scope = 'col'
    head.append(cell)
  }
  const body = table.createTBody()
  book.prices.forEach((price, index) => {
    const row = body.insertRow()
    const number = el('th', '', String(index + 1))
    number.scope = 'row'
    row.append(number, el('td', '', money(price)), el('td', '', String(book.sizes[index])))
  })
  details.append(el('summary', '', '逐个看这 10 次报价，每次能买几股？'), table)
  return details
}

/** @param {{limit?:number}} state @param {()=>void} save */
export function limitOrder(state, save) {
  const outer = el('div', 'widget-split')
  const main = el('div')
  const card = el('div', 'widget-card')
  const topLine = el('p', 'limit-summary')
  const result = el('div')
  const reading = el('div', 'widget-result-line')
  const amount = largeNumber(0)
  const diagram = el('div', 'limit-chart')
  const axes = chart('', 'limit-axes')
  const trend = chart('', 'limit-trend')
  const labels = chart('', 'limit-chart-axis')
  for (const layer of [axes, trend, labels]) layer.setAttribute('aria-hidden', 'true')
  diagram.setAttribute('role', 'img')
  const flag = el('div', 'limit-flag')
  const tag = priceTag(120)
  flag.append(tag)
  diagram.append(axes, trend, labels, flag)
  result.setAttribute('aria-live', 'polite')
  result.setAttribute('aria-atomic', 'true')
  reading.append(amount)
  result.append(topLine, reading)
  const firstBook = quote('base', maxLimit)
  const first = firstBook.prices[0]
  const lowest = Math.min(...firstBook.prices)
  const lowIndex = firstBook.prices.indexOf(lowest)
  const x = index => pct(index / (firstBook.prices.length - 1) * 100)
  const lineLabels = [130, 125, 120, 115, 110]
  const receipt = ledger('你买到了多少股，花了多少钱？', '单位为元')
  const limitControl = range({
    label: '最高买价', min: minLimit, max: maxLimit, step: 0.5,
    value: Number.isFinite(state.limit) ? state.limit : 120, format: displayPrice,
    stepper: true, showValue: false, onInput: update
  })
  const explanation = el('p', 'widget-note')
  card.append(diagram, result, limitControl.node)
  limitControl.node.addEventListener('change',()=>keepInView(result))
  limitControl.node.addEventListener('click',()=>keepInView(result))
  tag.addEventListener('lostpointercapture',()=>keepInView(result))
  main.append(card, el('p', 'widget-note', '拖动图上的价钱，或点加减号改最高买价。先试 120 元，再试 119.50 元。'), quoteTable(firstBook))
  receipt.node.append(explanation)
  outer.append(main, receipt.node)

  /** @param {number} limit */
  function render(limit) {
    const book = quote('base', limit)
    const filled = book.price !== null
    const status = !filled ? '未成交' : book.qty === book.requested ? '全部成交' : '部分成交'
    topLine.textContent = filled
      ? '第 ' + (book.index + 1) + ' 次报价时，你买到 ' + book.qty + ' 股'
      : '未成交。卖家要得最少的那一次，也比你肯出的价高'
    setNumber(amount, filled ? book.price : lowest - limit, {unit: filled ? '元 / 股' : '元'})
    tag.textContent = money(limit)
    flag.style.setProperty('--limit-y', pct(y(limit)))
    diagram.setAttribute('aria-label',
      '模拟报价。卖家第一次要价 ' + displayPrice(first) + '，最低 ' + displayPrice(lowest) +
      '。你每股最多肯付 ' + displayPrice(limit) + '，' + topLine.textContent)
    axes.replaceChildren(
      ...lineLabels.map(price => svg('line', {
        x1: 0, x2: '100%', y1: pct(y(price)), y2: pct(y(price)), class: 'chart-grid'
      }))
    )
    labels.replaceChildren(
      svg('text', {x: 0, y: 19, class: 'chart-tick'}, '首个报价 ' + money(first)),
      svg('text', {x: 0, y: '95%', class: 'chart-tick'}, '第 1 个报价'),
      svg('text', {x: '100%', dx: -70, y: '95%', 'text-anchor': 'end', class: 'chart-tick'}, '第 ' + book.prices.length + ' 个报价'),
      ...lineLabels.filter(price => Math.abs(price - limit) >= 4).map(price => svg('text', {
        x: '100%', dx: -2, y: pct(y(price)), dy: 4, 'text-anchor': 'end', class: 'chart-tick'
      }, String(price)))
    )
    trend.replaceChildren(
      svg('line', {x1: 0, x2: 0, y1: 24, y2: pct(y(first)), class: 'chart-reference'}),
      ...book.prices.slice(1).map((price, index) => svg('line', {
        x1: x(index), x2: x(index + 1), y1: pct(y(book.prices[index])), y2: pct(y(price)),
        class: filled && index >= book.index ? 'trend-after' : 'trend-before'
      })),
      svg('circle', {cx: 0, cy: pct(y(first)), r: 4, class: 'chart-hollow'})
    )
    const index = filled ? book.index : lowIndex
    const price = filled ? book.price : lowest
    const anchor = index < 4 ? 'start' : 'end'
    trend.append(
      svg('circle', {cx: x(index), cy: pct(y(price)), r: 7, class: filled ? 'chart-dot' : 'chart-hollow'}),
      svg('text', {
        x: x(index), y: pct(y(price)), dx: anchor === 'start' ? 9 : -9,
        dy: 23, 'text-anchor': anchor, class: 'chart-label'
      }, (filled ? '成交 ' : '最低 ') + money(price))
    )
    receipt.update([
      {label: '想买', value: '限价买入 ' + book.requested + ' 股'},
      {label: '最高买价', value: money(limit)},
      {label: '成交价', value: filled ? money(book.price) : '–'},
      {label: '到第几次报价才买到', value: filled ? '第 ' + (book.index + 1) + ' 个报价' : '–'},
      {label: '实际买到', value: book.qty + ' 股'},
      {label: '没有买到的股数', value: (book.requested - book.qty) + ' 股'},
      {label: '你一共付了多少钱（先不算费用）', value: money(book.amount), total: true}
    ])
    explanation.textContent = filled
      ? status + '。卖家这次愿意按这个价卖 ' + book.sizes[book.index] + ' 股。' +
        (book.qty < book.requested ? '剩下 ' + (book.requested-book.qty) + ' 股没买到，这部分买单已经取消。' : '已经买齐。')
      : status + '。这 10 个报价里，卖家要的价格都高于你的限价。'
  }

  /** @param {number} value */
  function update(value) {
    const next = limitControl.set(value)
    render(next)
    if (state.limit !== next) {
      state.limit = next
      save()
    }
  }

  let startY = 0
  let startValue = 0
  tag.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return
    startY = event.clientY
    startValue = limitControl.input.valueAsNumber
    tag.setPointerCapture(event.pointerId)
    event.preventDefault()
  })
  tag.addEventListener('pointermove', event => {
    if (!tag.hasPointerCapture(event.pointerId)) return
    const height = diagram.getBoundingClientRect().height * (bottom - top) / 100
    if (height > 0) update(startValue - (event.clientY - startY) / height * (maxLimit - minLimit))
  })

  render(limitControl.input.valueAsNumber)
  return outer
}
