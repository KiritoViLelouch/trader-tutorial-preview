import {button, el, keepInView} from './dom.js'
import {averagingOrders, config, position} from './simulation.js'
import {chart, largeNumber, ledger, money, range, setNumber, svg, tone} from './widgets.js'

/** @typedef {{spot?:number, firstLots?:number, secondLots?:number, firstPrice?:number, secondPrice?:number, future?:number, useExample?:boolean}} PortfolioState */

const account = config('base')
const priceText = value => money(value) + ' 元'
const sharesText = value => value + ' 股'
const signed = value => money(value, 2, true)
const pct = value => value + '%'

function stat(label) {
  const node = el('div', 'widget-stat')
  const title = el('dt', 'widget-label', label)
  const value = el('dd')
  const note = el('small', 'widget-note')
  node.append(title, value, note)
  return {node, title, value, note}
}

function resultFrame() {
  const node = el('div')
  const heading = el('div', 'widget-result-label')
  const label = el('span', 'widget-label')
  const judgment = el('strong')
  const line = el('div', 'widget-result-line')
  const number = largeNumber(0)
  const percent = el('span', 'widget-percent')
  heading.append(label, judgment)
  line.append(number, percent)
  node.append(heading, line)
  node.setAttribute('aria-live', 'polite')
  node.setAttribute('aria-atomic', 'true')
  return {node, label, judgment, number, percent}
}

/** @param {ReturnType<typeof resultFrame>} frame @param {ReturnType<typeof position>} sample @param {number} price */
function report(frame, sample, price) {
  frame.label.textContent = '股价 ' + money(price) + ' 元时，卖掉 ' + sample.qty + ' 股'
  frame.judgment.textContent = sample.net > 0 ? '赚了' : sample.net < 0 ? '亏了' : '回本'
  frame.judgment.dataset.tone = tone(sample.net)
  setNumber(frame.number, sample.net, {unit: '元', signed: true})
  frame.percent.textContent = signed(sample.percent) + '%'
  frame.percent.dataset.tone = tone(sample.net)
}

/** @param {number} min @param {number} max */
function profitPlot(min, max) {
  const node = el('div', 'portfolio-plot')
  const axes = chart('', 'portfolio-axes')
  const curve = chart('', 'portfolio-curve')
  node.append(axes, curve)
  axes.setAttribute('aria-hidden', 'true')
  const left = position('base', min).net
  const right = position('base', max).net
  const zero = position('base', min).breakeven
  const x = value => pct((value - min) / (max - min) * 100)
  const y = value => pct(5 + (right - value) / (right - left) * 88)

  for (const mark of [600, 300, 0, -300]) {
    const target = mark < 0 ? '100%' : 0
    axes.append(
      svg('line', {x1: 0, x2: '100%', y1: y(mark), y2: y(mark), class: mark ? 'chart-grid' : 'chart-zero'}),
      svg('text', {
        x: target, y: y(mark), dy: -6, 'text-anchor': mark < 0 ? 'end' : 'start',
        class: 'chart-tick'
      }, money(mark, 0, true))
    )
  }

  const permanent = [
    svg('line', {x1: 0, x2: x(zero), y1: y(left), y2: y(0), class: 'chart-curve', 'data-tone': 'loss'}),
    svg('line', {x1: x(zero), x2: '100%', y1: y(0), y2: y(right), class: 'chart-curve', 'data-tone': 'gain'}),
    svg('circle', {cx: x(zero), cy: y(0), r: 4, class: 'chart-hollow'}),
    svg('text', {x: x(zero), y: y(0), dx: -9, dy: -9, 'text-anchor': 'end', class: 'chart-label'}, '回本 ' + money(zero))
  ]

  /** @param {number} price @param {number} net */
  function update(price, net) {
    const selected = x(price)
    const current = y(net)
    const zeroY = y(0)
    curve.replaceChildren(
      svg('line', {x1: selected, x2: selected, y1: current, y2: '100%', class: 'chart-guide'}),
      ...permanent,
      svg('line', {
        x1: selected, x2: selected, y1: current, y2: zeroY,
        class: 'chart-curve', 'data-tone': tone(net)
      }),
      svg('circle', {cx: selected, cy: current, r: 7, class: 'chart-dot', 'data-tone': tone(net)})
    )
    curve.setAttribute('aria-label', '每股卖到多少钱才能回本？回本价是 ' + priceText(zero) + '。你选的卖价是 ' +
      priceText(price) + '。扣完佣金，' +
      (net === 0 ? '你正好回本。' : (net > 0 ? '你赚了 ' : '你亏了 ') + priceText(Math.abs(net)) + '。'))
  }

  return {node, update}
}

/** @param {PortfolioState} state @param {()=>void} save */
export function portfolio(state, save) {
  const outer = el('div', 'widget-split')
  const main = el('div')
  const card = el('div', 'widget-card')
  const result = resultFrame()
  const plot = profitPlot(50, 250)
  const stats = el('dl', 'widget-stats portfolio-stats')
  const worth = stat('这些股票现在值多少')
  const balance = stat('卖出前，股票和现金加起来')
  const breakEven = stat('每股卖多少钱能回本')
  const side = ledger('卖掉这 6 股，到底赚了还是亏了？', '单位为元')
  const slider = range({
    label: '每股卖价', min: 50, max: 250, step: 0.5, ticks: [50, 100, 150, 200, 250],
    value: state.spot ?? 170, format: priceText, showValue: false,
    onInput: value => {
      state.spot = value
      update(value)
      save()
    }
  })
  stats.append(worth.node, balance.node, breakEven.node)
  const afterSale = el('div','widget-note')
  afterSale.setAttribute('aria-live','polite')
  card.append(plot.node, result.node, slider.node, stats, afterSale)
  slider.input.addEventListener('change',()=>keepInView(result.node))
  main.append(card, el('p', 'widget-note', '模拟数据，买卖各收 3 元佣金，不计其他税费。'))
  const singleColumn = matchMedia('(width < 960px)')
  const receipt = receiptDetails('看看买卖两次的佣金是怎么扣的', side.node)
  receipt.classList.add('portfolio-receipt')
  receipt.setAttribute('name', 'f6-portfolio-review')
  receipt.dataset.saveLast = 'true'
  receipt.open = false
  // 查账不算调过股价。保留原生的展开和收起操作。
  receipt.querySelector('summary')?.addEventListener('click', event => event.stopPropagation())
  outer.append(main)

  function syncReceipt() {
    if (singleColumn.matches) {
      if (receipt.parentNode === outer) return
      receipt.append(side.node)
      outer.append(receipt)
      return
    }
    if (side.node.parentNode === outer) return
    const hadFocus = receipt.contains(document.activeElement)
    outer.append(side.node)
    receipt.remove()
    if (hadFocus) slider.input.focus({preventScroll:true})
  }

  syncReceipt()
  const layout = new ResizeObserver(() => {
    if (outer.isConnected) syncReceipt()
    else layout.disconnect()
  })
  layout.observe(outer)

  /** @param {number} price */
  function update(price) {
    const sample = position('base', price)
    const gross = account.price * account.shares
    report(result, sample, price)
    plot.update(price, sample.net)
    worth.value.textContent = money(sample.value)
    worth.note.textContent = sharesText(sample.qty) + ' × ' + money(price)
    balance.value.textContent = money(sample.assets)
    balance.note.textContent = '起初有 ' + money(gross+account.fee+sample.cash,0) +
      ' 元，买入共花 ' + money(gross+account.fee,0) + ' 元，还剩现金 ' + money(sample.cash,0) + ' 元。'
    afterSale.textContent = '卖掉时还要付 ' + money(account.fee,0) + ' 元佣金，最后手里有 ' +
      priceText(sample.assets-account.fee) + '。'
    breakEven.value.textContent = money(sample.breakeven)
    breakEven.note.textContent = '(' + money(gross, 0) + ' + 3 + 3) ÷ ' + sample.qty
    side.update([
      {label: '卖出 ' + sharesText(sample.qty) + ' × ' + money(price), value: money(sample.value)},
      {label: '卖出时付的佣金', value: signed(-account.fee)},
      {label: '当初买入 ' + sharesText(account.shares) + ' × ' + money(account.price), value: signed(-gross)},
      {label: '买入时付的佣金', value: signed(-account.fee)},
      {label: '扣完佣金，实际赚或亏了多少', value: signed(sample.net), total: true, tone: tone(sample.net)}
    ])
  }

  update(slider.input.valueAsNumber)
  return outer
}

// 主结果一直可见，手机上需要核算时再展开明细。
function receiptDetails(label, content) {
  const details = el('details','limit-quote-details')
  details.append(el('summary','',label),content)
  details.open = matchMedia('(min-width: 1120px)').matches
  return details
}

function purchaseTable() {
  const node = el('section', 'widget-ledger')
  const title = el('strong')
  const head = el('header', 'widget-ledger-head')
  head.append(title, el('span', 'widget-note', '每买一次，付 3 元佣金'))
  const table = el('table', 'widget-ledger-table')
  const columns = table.createTHead().insertRow()
  for (const title of ['买入', '每股几元', '股数', '花了几元']) {
    const cell = el('th', '', title)
    cell.scope = 'col'
    columns.append(cell)
  }
  const body = table.createTBody()
  const total = table.createTFoot()
  node.append(head, table)
  const risk = el('p')
  node.append(risk)
  /** @param {import('./simulation.js').Purchase[]} buys @param {ReturnType<typeof position>} sample */
  function update(buys, sample) {
    const pending = sample.shortfall > 0
    title.textContent = pending ? '如果钱够，你打算这样买' : '你买了这些股票'
    node.setAttribute('aria-label',title.textContent)
    const orders = [{qty: account.shares, price: account.price}, ...buys]
    body.replaceChildren(...orders.map(({qty, price}, index) =>
      row(['原来买的', '第一次补买', '第二次补买'][index], [
        qty ? money(price) : '–', String(qty), qty ? money(price * qty + account.fee) : '0.00'
      ])))
    total.replaceChildren(row(pending ? '全买的话' : '合计', ['–', String(sample.qty), money(sample.invested)]))
    risk.textContent = pending
      ? '你只买到了最初的 ' + sharesText(account.shares) + '。后来想买的都没买到，也就不用再付佣金。'
      : '一次卖完还要付 3 元佣金。把这笔钱也算进去，每股回本价约为（' + money(sample.invested) + ' ＋ 3）÷ ' + sample.qty + '。'
  }

  /** @param {string} title @param {string[]} values */
  function row(title, values) {
    const result = el('tr')
    const cell = el('th', '', title)
    cell.scope = 'row'
    result.append(cell, ...values.map(value => el('td', '', value)))
    return result
  }
  return {node, update}
}

function purchaseStacks() {
  const node = el('div', 'averaging-stack')
  const axis = chart('', 'portfolio-stack-axis')
  const figure = chart('', 'averaging-stack-plot')
  axis.setAttribute('aria-hidden', 'true')
  axis.append(
    svg('line', {x1: 0, x2: '100%', y1: 121, y2: 121, class: 'chart-zero'}),
    svg('text', {x: 0, y: 141, class: 'chart-tick'}, '70'),
    svg('text', {x: '100%', y: 141, class: 'chart-tick', 'text-anchor': 'end'}, '160')
  )
  node.append(axis, figure)
  const oldBreakEven = position('base', 100).breakeven
  const x = price => pct((price - 70) / 90 * 100)

  /** @param {import('./simulation.js').Purchase[]} buys @param {number} breakEven */
  function update(buys, breakEven) {
    const quantities = new Map([[account.price, account.shares]])
    for (const {qty, price} of buys) {
      if (qty) quantities.set(price, qty + (quantities.get(price) ?? 0))
    }
    const stacks = [...quantities].sort(([first], [second]) => first - second)
    const pitch = Math.min(9, 52 / Math.max(...quantities.values()))
    const fields = stacks.flatMap(([price, qty], index) => {
      const lastNear = stacks[index - 1] && price - stacks[index - 1][0] < 18
      const nextNear = stacks[index + 1] && stacks[index + 1][0] - price < 18
      const minimumDistance = Math.min(
        price - (stacks[index - 1]?.[0] ?? (price - 5)),
        (stacks[index + 1]?.[0] ?? (price + 5)) - price
      )
      const width = pct(Math.min(5, 0.84 * minimumDistance / 90 * 100))
      const top = 120 - qty * pitch
      const anchor = price < 76 ? 'start' : price > 154 ? 'end' : 'middle'
      // 买价接近时三摞股数各占一行，避免后画的一摞压住前面的数字。
      const labelOffset = lastNear || nextNear ? 63 - 22 * index - top : -6
      const leader = svg('line', {x1: x(price), x2: x(price), y1: top - 1, y2: top + labelOffset + 2, class: 'chart-reference'})
      const label = svg('text', {
        x: x(price), y: top, dy: labelOffset, 'text-anchor': anchor, class: 'chart-tick chart-label'
      }, sharesText(qty))
      const bars = Array.from({length: qty}, (_, bar) => svg('rect', {
        x: x(price), y: 119 - (bar + 1) * pitch, width, height: pitch - 2,
        class: 'averaging-share'
      }))
      return [...bars, leader, label]
    })
    // 两个回本价可能只差几分钱，保留各自在价格轴上的位置，分行标值。
    if (Math.abs(breakEven - oldBreakEven) >= 0.005) {
      fields.push(
        svg('text', {x: x(oldBreakEven), y: 141, 'text-anchor': 'middle', class: 'chart-tick'}, '△'),
        svg('text', {x: x(oldBreakEven), y: 141, dx: -10, 'text-anchor': 'end', class: 'chart-tick chart-label'}, '原来 ' + money(oldBreakEven))
      )
    }
    const left = breakEven >= 115
    fields.push(
      svg('text', {x: x(breakEven), y: 165, 'text-anchor': 'middle'}, '▲'),
      svg('text', {x: x(breakEven), y: 165, dx: left ? -10 : 10, 'text-anchor': left ? 'end' : 'start', class: 'chart-label'}, '回本约 ' + money(breakEven))
    )
    figure.replaceChildren(...fields)
    figure.setAttribute('aria-label',
      stacks.map(([price, qty]) => money(price) + ' 元买入 ' + sharesText(qty)).join('，') +
      '。回本价约 ' + priceText(breakEven) + '，原来是 ' + priceText(oldBreakEven) + '。')
  }
  return {node, update}
}

const scenarios = [100, 110, 120, 125, 130.5, 150, 180, 200, 240]

/** @param {(price:number)=>void} choose */
function scenarioChart(choose) {
  const node = el('div', 'scenario-chart')
  const heading = el('div', 'scenario-row scenario-heading')
  const scale = el('span', 'scenario-track')
  scale.append(el('span', 'scenario-loss-label', '亏'), el('span', 'scenario-gain-label', '赚'))
  heading.append(el('span', '', '卖价'), scale, el('span', '', '赚或亏（元）'))
  const split = el('div', 'scenario-row scenario-break')
  const marker = el('span', 'scenario-break-label')
  split.append(marker, el('span', 'scenario-track'))
  const rows = scenarios.map(price => {
    const row = button('', () => choose(price), 'scenario-row')
    const track = el('span', 'scenario-track')
    const bar = el('span', 'scenario-bar')
    const amount = el('span')
    track.setAttribute('aria-hidden', 'true')
    track.append(bar)
    row.append(el('span', '', money(price, Number.isInteger(price) ? 0 : 2)), track, amount)
    return {row, bar, amount, price}
  })
  node.append(heading, ...rows.map(({row}) => row))

  /** @param {import('./simulation.js').Purchase[]} buys @param {ReturnType<typeof position>} sample @param {number} current */
  function update(buys, sample, current) {
    const values = scenarios.map(price => position('base', price, buys).net)
    // 两侧用同一比例尺，让零点固定在中间。
    const scale = Math.max(1, ...values.map(Math.abs))
    rows.forEach(({row, bar, amount, price}, index) => {
      const value = values[index]
      const length = Math.abs(value) / (2 * scale)
      bar.style.setProperty('--scenario-start', pct((value < 0 ? 0.5 - length : 0.5) * 100))
      bar.style.setProperty('--scenario-length', pct(length * 100))
      amount.textContent = signed(value)
      bar.dataset.tone = amount.dataset.tone = tone(value)
      row.setAttribute('aria-label', '股价 ' + priceText(price) + '卖出，扣完佣金后是 ' + signed(value) + ' 元')
      row.setAttribute('aria-pressed', String(price === current))
    })
    const upper = rows.find(({price}) => price >= sample.breakeven)
    marker.textContent = '回本约 ' + money(sample.breakeven)
    node.insertBefore(split, upper?.row ?? null)
  }
  return {node, update}
}

/** @param {PortfolioState} state @param {()=>void} save */
export function averaging(state, save) {
  const outer = el('div')
  const planRow = el('div', 'widget-split')
  const planMain = el('div')
  const plan = el('div', 'widget-card averaging-plan')
  const fields = el('div', 'averaging-controls')
  const summary = el('div', 'averaging-summary')
  const breakLine = el('div', 'widget-result-line')
  const headline = el('div','widget-label')
  const breakNumber = largeNumber(0)
  const change = el('span', 'averaging-change')
  const bars = purchaseStacks()
  const stats = el('dl', 'widget-stats')
  const invested = stat('一共花了多少元')
  const cash = stat('还剩多少元现金')
  const warning = el('p', 'averaging-warning')
  const purchases = purchaseTable()
  const original = position('base', 100).breakeven

  /** @param {'firstPrice'|'secondPrice'|'firstLots'|'secondLots'} key @param {string} label @param {number} initial */
  function purchaseInput(key, label, initial) {
    const isPrice = key.endsWith('Price')
    return range({
      label, min: isPrice ? 70 : 0, max: isPrice ? 160 : 8, step: 1,
      value: state[key] ?? initial, format: isPrice ? priceText : sharesText,
      onInput: next => {
        state[key] = next
        state.useExample = false
        update()
        save()
      }
    })
  }

  const firstPrice = purchaseInput('firstPrice', '第一次补买时每股几元', 120)
  const firstLots = purchaseInput('firstLots', '第一次再买几股？', 2)
  const secondPrice = purchaseInput('secondPrice', '第二次补买时每股几元', 110)
  const secondLots = purchaseInput('secondLots', '第二次再买几股？', 3)
  function addPurchase(price, lots, label) {
    const group = el('div', 'averaging-purchase')
    const edit = el('details','widget-note')
    const title = el('summary')
    const refresh = () => { title.textContent = label + '按 ' + priceText(price.input.valueAsNumber) + '买，点这里改价格' }
    edit.append(title,price.node)
    group.append(edit,lots.node)
    fields.append(group)
    price.input.addEventListener('input',refresh)
    refresh()
  }
  addPurchase(firstPrice,firstLots,'第一次')
  addPurchase(secondPrice,secondLots,'第二次')
  fields.append(warning)
  warning.setAttribute('aria-live', 'polite')
  summary.setAttribute('aria-label', '补买后，每股卖到多少钱能回本？')
  breakLine.append(breakNumber, change)
  stats.append(invested.node, cash.node)
  summary.append(headline, breakLine, bars.node, stats)
  plan.append(fields, summary)
  breakLine.setAttribute('aria-live','polite')
  fields.addEventListener('change',()=>keepInView(warning.textContent ? warning : breakLine))
  planMain.append(plan, el('p', 'widget-note', '一个方格代表一股，方格的位置表示买入价。看三角形指在哪儿，就知道卖到多少钱能回本。'))
  const receipt = receiptDetails('', purchases.node)
  const receiptLabel = receipt.querySelector('summary')
  planRow.append(planMain, receipt)

  outer.append(planRow)

  function update() {
    const buys = [
      {price: firstPrice.input.valueAsNumber, qty: firstLots.input.valueAsNumber},
      {price: secondPrice.input.valueAsNumber, qty: secondLots.input.valueAsNumber}
    ]
    const sample = position('base', 100, buys)
    const difference = original - sample.breakeven
    const affordable = sample.shortfall === 0
    headline.textContent = affordable ? '每股大约卖到这个价就能回本' : '补买结果'
    receiptLabel.textContent = affordable ? '看看一共花了多少钱，回本价怎么算' : '看看这笔钱为什么不够'
    warning.textContent = affordable ? '' : '现金不够，还差 ' + priceText(sample.shortfall) + '。你手里还有 ' +
      sharesText(account.shares) + ' 和现金 ' + priceText(account.cash) + '。往左调一调股数，试试少买几股。'
    warning.classList.toggle('averaging-warning-active', !affordable)
    setNumber(breakNumber, sample.breakeven, {unit: '元'})
    change.textContent = Math.abs(difference) < 0.005 ? '和补买前一样' :
      '比补买前' + (difference > 0 ? '低 ' : '高 ') + priceText(Math.abs(difference))
    bars.update(buys, sample.breakeven)
    invested.title.textContent = affordable ? '一共花了多少元' : '全部买下要花多少元'
    invested.value.textContent = money(sample.invested)
    invested.note.textContent = (affordable ? '' : '都买下来共 ') + sharesText(sample.qty) + '，已算上买入佣金'
    cash.title.textContent = affordable ? '还剩多少元现金' : '还差多少元'
    cash.value.textContent = money(Math.abs(sample.cash))
    cash.note.textContent = '原来有 ' + priceText(account.cash)
    purchases.update(buys, sample)
    if (!affordable) {
      breakNumber.textContent = '这次没买到'
      change.textContent = ''
    }
    bars.node.hidden = !affordable
  }

  update()
  return outer
}

/** 在新节中改变卖出价，不改上一节的买入草稿。
 * @param {PortfolioState} state @param {()=>void} save */
export function compareAveraging(state, save) {
  const outer = el('div','widget-split averaging-future')
  const card = el('div','widget-card')
  const side = ledger('假如同一天把股票全卖了','两种买法都要扣 3 元卖出佣金')
  const result = resultFrame()
  const comparison = el('p','practice-detail')
  comparison.setAttribute('aria-live','polite')
  const description = el('p','widget-note')
  const slider = range({
    label:'你打算每股卖几元？', min:80, max:240, step:0.5, ticks:[80,120,160,200,240],
    value:state.future ?? 100, format:priceText, showValue:false, onInput:choose
  })
  const prices = scenarioChart(choose)
  slider.input.addEventListener('change',()=>keepInView(result.node))
  prices.node.addEventListener('click',()=>keepInView(result.node))
  const {custom} = averagingOrders(state)
  const toggle = button('',() => {
    state.useExample = !state.useExample
    update()
    keepInView(result.node)
    save()
  },'practice-reset')
  card.append(description,result.node,comparison,slider.node,prices.node)
  if (custom) card.append(toggle)
  outer.append(card,receiptDetails('看看补买和不补买，最后各赚了多少或亏了多少',side.node))

  function choose(value) {
    state.future = slider.set(value)
    update()
    save()
  }
  function update() {
    const future = slider.input.valueAsNumber
    const {buys,valid,earlier} = averagingOrders(state)
    const before = position('base',future)
    const after = position('base',future,buys)
    const delta = Math.round((after.net-before.net)*100)/100
    const source = !valid ? (earlier.some(b=>b.qty) ? '上一节你的现金不够，这里先用例题的股数和价格' : '上一节你没有补买，这里先用例题的股数和价格') :
      custom && !state.useExample ? '按你上一节选的股数和价格算' : '例题'
    description.textContent = source + ' · ' +
      buys.filter(b=>b.qty).map(b=>b.price+' 元买 '+b.qty+' 股').join('，') + '。'
    toggle.textContent = state.useExample ? '换回我上一节选的股数和价格' : '换成例题，先补买 2 股，再补买 3 股'
    report(result,after,future)
    comparison.textContent = '如果不补买，扣完佣金后是 ' + signed(before.net) + ' 元。把多花的本钱和佣金都算上，补买后' +
      (delta === 0 ? '和不补买一样多。' : (delta > 0 ? '多了 ' : '少了 ') + priceText(Math.abs(delta)) + '。')
    prices.update(buys,after,future)
    side.update([
      {label:'不补买，卖掉 ' + before.qty + ' 股',detail:money(before.value)+' − 3 − '+money(before.invested),value:signed(before.net)+' 元'},
      {label:'补买后，卖掉 ' + after.qty + ' 股',detail:money(after.value)+' − 3 − '+money(after.invested),value:signed(after.net)+' 元'},
      {label:'补买后比不补买多了多少钱（负数表示少了）',value:signed(delta)+' 元',total:true}
    ])
  }
  update()
  return outer
}
