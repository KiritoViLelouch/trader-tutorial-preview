import { el } from './dom.js'
import { config, position } from './simulation.js'

/** @typedef {'us'|'cn'} Market */
/** @typedef {{spot?: number, firstPrice?: number, firstLots?: number,
 * secondPrice?: number, secondLots?: number, future?: number}} PositionState */
/** @typedef {{min:number, max:number, step:number, value:number, format:(v:number)=>string,
 * ticks?:number[], prominent?:boolean, change:(v:number)=>void}} RangeOptions */

const fixed = new Intl.NumberFormat('zh-CN', {minimumFractionDigits: 2, maximumFractionDigits: 2})
const compact = new Intl.NumberFormat('zh-CN', {maximumFractionDigits: 2})
const svgNamespace = 'http://www.w3.org/2000/svg'

export function money(symbol, value, precise = true) {
  return symbol + (precise ? fixed : compact).format(value)
}

function sign(value) {
  return value > 0 ? '+' : value < 0 ? '−' : ''
}

function profit(symbol, value) {
  return sign(value) + money(symbol, Math.abs(value))
}

function rate(value) {
  return sign(value) + fixed.format(Math.abs(value)) + '%'
}

function shareCount(value) {
  return compact.format(value) + ' 股'
}

function tone(value) {
  return value > 0 ? 'gain' : value < 0 ? 'loss' : 'flat'
}

/**
 * @template {keyof SVGElementTagNameMap} K
 * @param {K} tag
 * @param {Record<string, string|number>} attributes
 * @param {string} [text]
 * @returns {SVGElementTagNameMap[K]}
 */
export function svgNode(tag, attributes, text = '') {
  const node = document.createElementNS(svgNamespace, tag)
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, String(value))
  if (text) node.textContent = text
  return node
}

export function svgCoords(graph, event) {
  const point = graph.createSVGPoint()
  point.x = event.clientX
  point.y = event.clientY
  const matrix = graph.getScreenCTM()
  return matrix ? point.matrixTransform(matrix.inverse()) : point
}

export function bounded(value, min, max, step, fallback) {
  const safe = Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback
  const snapped = min + Math.round((safe - min) / step) * step
  return Math.round(snapped * 100) / 100
}

/** @param {string} title @param {RangeOptions} options */
export function experimentRange(title, {min, max, step, value, format, ticks = [], prominent = false, change}) {
  const label = el('label', prominent ? 'experiment-range experiment-range-main' : 'experiment-range')
  const heading = el('span', 'experiment-range-heading')
  const amount = el('strong', 'experiment-range-value')
  const track = el('span', 'experiment-range-track')
  const input = el('input')
  input.type = 'range'
  input.min = String(min)
  input.max = String(max)
  input.step = String(step)
  input.setAttribute('aria-label', title)
  heading.append(el('span', 'experiment-range-label', title), amount)
  track.append(input)
  label.append(heading, track)
  if (ticks.length) {
    const strip = el('span', 'experiment-ticks')
    strip.setAttribute('aria-hidden', 'true')
    for (const tick of ticks) strip.append(el('span', '', format(tick).replace(/\.00$/, '')))
    label.append(strip)
  }

  function set(next) {
    const valid = bounded(next, min, max, step, value)
    input.value = String(valid)
    input.setAttribute('aria-valuetext', format(valid))
    amount.textContent = format(valid)
    track.style.setProperty('--range-fill', 100 * (valid - min) / (max - min) + '%')
    return valid
  }

  input.addEventListener('input', () => change(set(input.valueAsNumber)))
  set(value)
  return {label, input, set}
}

function statistic(label, prominent = false) {
  const entry = el('div', prominent ? 'experiment-stat experiment-stat-main' : 'experiment-stat')
  const value = el('dd')
  entry.append(el('dt', '', label), value)
  return {
    entry,
    set(text, state = 'flat') {
      value.textContent = text
      entry.dataset.tone = state
    }
  }
}

function sectionIntro(title, description) {
  const section = el('section', 'experiment-section')
  section.append(el('h2', '', title), el('p', '', description))
  return section
}

function accessibleStatus() {
  const status = el('p', 'sr-only')
  status.setAttribute('role', 'status')
  return status
}

function simulatorChart(low, high, display, change) {
  const start = 22
  const end = 341
  const top = 18
  const bottom = 159
  const graph = svgNode('svg', {
    viewBox: '0 0 360 185',
    class: 'experiment-svg experiment-pnl-svg',
    role: 'img',
    'aria-label': '净盈亏随股价变化的直线'
  })
  const description = svgNode('desc', {})
  const zero = svgNode('line', {class: 'experiment-zero'})
  const guide = svgNode('line', {class: 'experiment-guide'})
  const loss = svgNode('line', {class: 'experiment-loss-line'})
  const gain = svgNode('line', {class: 'experiment-gain-line'})
  const zeroLabel = svgNode('text', {class: 'experiment-svg-label experiment-halo', 'text-anchor': 'middle'})
  const dot = svgNode('circle', {class: 'experiment-pnl-dot', r: 5.5})
  const grip = svgNode('circle', {class: 'experiment-svg-drag experiment-horizontal-drag', r: 17})
  const lower = svgNode('text', {x: start, y: 181, class: 'experiment-svg-label'}, display(low))
  const upper = svgNode('text', {x: end, y: 181, class: 'experiment-svg-label', 'text-anchor': 'end'}, display(high))
  graph.append(description, zero, guide, loss, gain, zeroLabel, lower, upper, dot, grip)

  const x = (price) => start + (end - start) * (price - low) / (high - low)

  function fromPointer(event) {
    const point = svgCoords(graph, event)
    const fraction = (point.x - start) / (end - start)
    change(low + (high - low) * fraction)
  }

  grip.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return
    grip.setPointerCapture(event.pointerId)
    fromPointer(event)
  })
  grip.addEventListener('pointermove', (event) => {
    if (grip.hasPointerCapture(event.pointerId)) fromPointer(event)
  })

  function update(currentPrice, current, lowNet, highNet) {
    const y = (amount) => bottom - (bottom - top) * (amount - lowNet) / (highNet - lowNet)
    const zeroY = y(0)
    const breakX = x(current.breakeven)
    const currentX = x(currentPrice)
    const currentY = y(current.net)
    const setLine = (line, x1, y1, x2, y2) => {
      line.setAttribute('x1', String(x1))
      line.setAttribute('y1', String(y1))
      line.setAttribute('x2', String(x2))
      line.setAttribute('y2', String(y2))
    }
    setLine(zero, start, zeroY, end, zeroY)
    setLine(guide, currentX, top, currentX, bottom + 5)
    setLine(loss, start, bottom, breakX, zeroY)
    setLine(gain, breakX, zeroY, end, top)
    for (const circle of [dot, grip]) {
      circle.setAttribute('cx', String(currentX))
      circle.setAttribute('cy', String(currentY))
    }
    dot.setAttribute('data-tone', tone(current.net))
    zeroLabel.setAttribute('x', String(breakX + 8))
    zeroLabel.setAttribute('text-anchor', 'start')
    zeroLabel.setAttribute('y', String(zeroY + 19))
    zeroLabel.textContent = '回本 ' + display(current.breakeven, true)
    description.textContent = '假设股价 ' + display(currentPrice, true) + '，回本价 ' +
      display(current.breakeven, true) + '。图上的圆点可拖动，也可用上面的滑块。'
  }

  return {graph, update}
}

/**
 * @param {HTMLElement} root
 * @param {Market} market
 * @param {PositionState} initial
 * @param {(state:PositionState)=>void} save
 */
export function mountPosition(root, market, initial, save) {
  const spec = config(market)
  const scalePrice = (value) => Math.round(value * spec.scale * 100) / 100
  const display = (price, precise = false) => money(spec.symbol, price, precise)
  const profitText = (amount) => profit(spec.symbol, amount)
  const isCn = market === 'cn'
  const state = {
    spot: initial?.spot ?? scalePrice(170),
    firstPrice: initial?.firstPrice ?? scalePrice(120),
    firstLots: initial?.firstLots ?? 2,
    secondPrice: initial?.secondPrice ?? scalePrice(110),
    secondLots: initial?.secondLots ?? 3,
    future: initial?.future ?? scalePrice(150),
  }
  const costText = isCn
    ? '虚构股票。每笔佣金 ¥5，卖出收取成交额的 0.05% 印花税。卖出都假设在买入的次日或之后，股价均为不同日期的假设价。'
    : '模拟数据。买卖每笔佣金 $3，未计其他费用及税费。'

  const first = sectionIntro('股价变了，钱是怎么变的？',
    '拖一下股价，看看持仓市值、卖出后净盈亏和总资产会怎样变化。')
  const starting = el('dl', 'experiment-stats experiment-starting')
  const original = statistic('买入本金（未含佣金）')
  original.set(display(spec.price * spec.shares))
  const cash = statistic('备用资金')
  cash.set(display(spec.cash))
  starting.append(original.entry, cash.entry)
  const simCard = el('div', 'experiment-card')
  const low = scalePrice(50)
  const high = scalePrice(250)
  const step = isCn ? 0.01 : 0.5
  const currentRange = experimentRange('假设当前股价', {
    min: low, max: high, step, value: state.spot, format: (value) => display(value, true),
    ticks: [50, 100, 150, 200, 250].map(scalePrice), prominent: true,
    change(value) {
      state.spot = value
      renderSpot()
      save({...state})
    }
  })
  state.spot = currentRange.set(state.spot)
  const chart = simulatorChart(low, high, display, (price) => {
    state.spot = currentRange.set(price)
    renderSpot()
    save({...state})
  })
  const positionStats = el('dl', 'experiment-stats experiment-divider')
  const value = statistic('持仓市值')
  const net = statistic('卖出后净盈亏', true)
  const percent = statistic('投资收益率')
  const assets = statistic('含现金的总资产（卖出前）')
  positionStats.append(value.entry, net.entry, percent.entry, assets.entry)
  const simStatus = accessibleStatus()
  simCard.append(currentRange.label, chart.graph, positionStats, el('p', 'note', costText), simStatus)
  first.append(starting, simCard,
    el('p', '', '持仓市值还没扣卖出费用。算净盈亏时，成本和卖出费用都要扣。'))

  const second = sectionIntro('补仓后，回本价真的降了吗？',
    '补仓就是买入更多已经持有的股票。试着只动一笔的股数，看看回本价和剩余现金怎样变。')
  const averageCard = el('div', 'experiment-card')
  const firstBuy = el('div', 'experiment-ranges')
  const secondBuy = el('div', 'experiment-ranges experiment-divider')
  const chosen = el('dl', 'experiment-stats experiment-divider')
  const breakEven = statistic('整体回本价格', true)
  const remaining = statistic('剩余补仓资金')
  const totalShares = statistic('总持股数量')
  const investment = statistic('累计投入（含买入佣金）')
  chosen.append(breakEven.entry, remaining.entry, totalShares.entry, investment.entry)
  const risk = el('p', 'experiment-warning')
  risk.hidden = true
  const futureBlock = el('div', 'experiment-ranges experiment-divider')
  const result = el('dl', 'experiment-stats experiment-single')
  const futureNet = statistic('全部卖出后的净盈亏', true)
  result.append(futureNet.entry)
  const averageStatus = accessibleStatus()

  /** @param {'firstPrice'|'secondPrice'|'future'} key */
  function purchasePrice(key, caption, minimum, maximum, ticks = []) {
    const control = experimentRange(caption, {
      min: scalePrice(minimum), max: scalePrice(maximum), step: scalePrice(1),
      value: state[key], format: display, ticks: ticks.map(scalePrice),
      change(value) { changePlan(key, value) }
    })
    state[key] = control.set(state[key])
    return control.label
  }

  /** @param {'firstLots'|'secondLots'} key */
  function purchaseQuantity(key) {
    const control = experimentRange(key === 'firstLots' ? '第一笔买入股数' : '第二笔买入股数', {
      min: 0, max: 8, step: 1, value: state[key],
      format: (value) => shareCount(value * spec.lot),
      change(value) { changePlan(key, value) }
    })
    state[key] = control.set(state[key])
    return control.label
  }

  firstBuy.append(purchasePrice('firstPrice', '第一笔买入价格', 70, 160), purchaseQuantity('firstLots'))
  secondBuy.append(purchasePrice('secondPrice', '第二笔买入价格', 70, 160), purchaseQuantity('secondLots'))
  futureBlock.append(purchasePrice('future', '假设未来股价', 80, 240, [80, 120, 180, 240]), result)
  averageCard.append(firstBuy, secondBuy, chosen, risk, futureBlock, el('p', 'note', costText), averageStatus)
  second.append(averageCard,
    el('p', '', '回本价降低后，同样的跌幅可能让你亏掉更多钱，因为手里的股数增加了。'))

  const third = sectionIntro('这个补仓方案，遇到不同股价会怎样？',
    '沿用上面的补仓方案。中间是零，亏损往左画，盈利往右画，左右使用同一个刻度。')
  const scenarios = el('div', 'experiment-card')
  const scenarioTable = el('ul', 'experiment-scenarios')
  const scenarioNote = el('p', 'note')
  const rows = [100, 110, 120, 125, 130.5, 150, 180, 200, 240].map((example) => {
    const price = scalePrice(example)
    const item = el('li', 'experiment-scenario')
    const chart = el('span', 'experiment-scenario-axis')
    chart.setAttribute('aria-hidden', 'true')
    const bar = el('span', 'experiment-scenario-bar')
    chart.append(bar)
    const amount = el('strong', 'experiment-scenario-value')
    item.append(el('span', 'experiment-scenario-price', display(price)), chart, amount)
    scenarioTable.append(item)
    return {price, item, bar, amount}
  })
  scenarios.append(scenarioTable, scenarioNote)
  third.append(scenarios)
  root.replaceChildren(first, second, third)
  renderSpot()
  renderPlan()

  function renderSpot() {
    const current = position(market, state.spot)
    const lower = position(market, low).net
    const upper = position(market, high).net
    chart.update(state.spot, current, lower, upper)
    value.set(display(current.value, true))
    net.set(profitText(current.net), tone(current.net))
    percent.set(rate(current.percent), tone(current.percent))
    assets.set(display(current.assets, true))
    simStatus.textContent = '持仓市值 ' + display(current.value, true) + '，净盈亏 ' +
      profitText(current.net) + '，收益率 ' + rate(current.percent) + '，总资产 ' + display(current.assets, true) + '。'
  }

  /** @param {'firstPrice'|'secondPrice'|'firstLots'|'secondLots'|'future'} key */
  function changePlan(key, value) {
    state[key] = value
    renderPlan()
    save({...state})
  }

  function renderPlan() {
    const trades = [
      {price: state.firstPrice, qty: state.firstLots * spec.lot},
      {price: state.secondPrice, qty: state.secondLots * spec.lot}
    ].filter((trade) => trade.qty > 0)
    const current = position(market, state.future, trades)
    const valid = current.shortfall <= 0
    risk.hidden = valid
    risk.textContent = valid ? '' : '资金不够，还差 ' + display(current.shortfall, true) + '。请减少股数或调低买价。'
    breakEven.set(valid ? display(current.breakeven, true) : '—')
    remaining.set(valid ? display(current.cash, true) : '—')
    totalShares.set(valid ? shareCount(current.qty) : '—')
    investment.set(display(current.invested, true))
    futureNet.set(valid ? profitText(current.net) + '（' + rate(current.percent) + '）' : '—', valid ? tone(current.net) : 'flat')
    scenarioTable.hidden = !valid
    averageStatus.textContent = valid
      ? '整体回本价 ' + display(current.breakeven, true) + '，剩余现金 ' + display(current.cash, true) +
        '，假设卖出后的净盈亏 ' + profitText(current.net) + '。'
      : risk.textContent
    if (!valid) {
      scenarioNote.textContent = '调整上面的补仓计划，使支出在备用资金以内，就能比较不同股价下的盈亏。'
      return
    }
    const results = rows.map(({price}) => position(market, price, trades).net)
    const maximum = Math.max(1, ...results.map(Math.abs))
    for (const [index, row] of rows.entries()) {
      const amount = results[index]
      row.item.dataset.tone = tone(amount)
      row.bar.style.setProperty('--scenario-share', Math.abs(amount) * 50 / maximum + '%')
      row.amount.textContent = profitText(amount)
    }
    scenarioNote.textContent = '整体 ' + shareCount(current.qty) + ' 持仓的净盈亏，已计入上述交易费用。'
  }
}
