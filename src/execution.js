import {el, button} from './dom.js'
import {replay, stopSale, config} from './simulation.js'
import {db, snapshot} from './store.js'

const format = n => n.toLocaleString('zh-CN',{minimumFractionDigits:2, maximumFractionDigits:2})

/** @param {import('./simulation.js').Market} market */
export function depth(market) {
  const cn = market === 'cn'
  const key = 'replay-' + market
  const {symbol} = config(market)
  const base = cn ? 12 : 120
  const step = cn ? 0.1 : 1
  let order = db[key] || {index:0, limit:base}
  const box = el('section', 'panel depth')
  const caption = el('p')
  const table = el('table')
  const header = table.createTHead().insertRow()
  for (const text of ['档位','单价','剩余股数']) header.append(el('th','', text))
  const body = table.createTBody()
  const log = el('ol')
  const status = el('output')
  status.setAttribute('aria-live','polite')
  const actions = el('div', 'actions')
  const selector = el('select')
  for (const value of [base - step, base, base + step]) {
    const option = el('option', '', symbol + format(value))
    option.value = String(value)
    selector.append(option)
  }
  selector.value = String(order.limit)
  selector.onchange = () => {
    order = {index:0, limit: Number(selector.value)}
    update()
  }
  const label = el('label', '', '最高买价　')
  label.append(selector)
  const next = button('成交下一档', () => {
    order.index++
    update()
  }, 'button-primary')
  const back = button('上一步', () => {
    order.index--
    update()
  })
  const reset = button('重置', () => {
    selector.value = String(base)
    order = {index:0, limit:base}
    update()
  })
  actions.append(next, back, reset)
  box.append(caption, label, table, actions, log, status)

  function update() {
    const {buy, sell, fills, requested} = replay(market, order.limit)
    order.index = Math.max(0, Math.min(order.index, fills.length))
    caption.textContent = '第 6 个报价时，试买 ' + requested + ' 股。先找卖一，再决定是否继续。'
    body.replaceChildren()
    log.replaceChildren()
    const done = fills.slice(0,order.index)
    const max = Math.max(...buy.concat(sell).map(level => level.size))
    function row(name, level, filled = 0, upcoming = false) {
      const tr = body.insertRow()
      const left = level.size - filled
      if (upcoming) tr.className = 'current-level'
      const cell = el('td')
      const bar = el('span','depth-bar')
      bar.style.width = left / max * 100 + '%'
      cell.append(bar, el('span','depth-value',String(left)))
      tr.append(el('th','',name + (upcoming ? ' ←' : filled ? ' ✓' : '')),
        el('td','',symbol + format(level.price)), cell)
    }
    row('卖二',buy[1], done[1]?.size, fills.length > 1 && order.index === 1)
    row('卖一',buy[0], done[0]?.size, fills.length > 0 && order.index === 0)
    row('买一',sell[0])
    row('买二',sell[1])
    let qty = 0
    let sum = 0
    for (const fill of done) {
      qty += fill.size
      sum += fill.amount
      log.append(el('li','',fill.size + ' 股 × ' + symbol + format(fill.price) + ' ＝ ' + symbol + format(fill.amount)))
    }
    const remaining = requested - qty
    const message = !remaining ? '已经全部成交。'
      : fills.length === order.index ? '下一档超过限价，剩余 ' + remaining + ' 股未成交。'
      : '还需 ' + remaining + ' 股，箭头指向下一档。'
    status.textContent = '已买 ' + qty + ' 股，成交额 ' + symbol + format(sum) + '。' + message
    next.disabled = fills.length === order.index
    back.disabled = !order.index
    snapshot(key, order)
  }
  update()
  return box
}

/** @param {import('./simulation.js').Market} market */
export function stopDemo(market) {
  const key = 'stop-' + market
  const cn = market === 'cn'
  const {symbol,fee} = config(market)
  const panel = el('section','panel stop')
  const label = el('label','','触发后的情景　')
  const scenario = el('select')
  const options = {normal:'买价就在触发线',gap:'跳空，买价低于触发线',empty:cn ? '跌停且没有买家' : '一时没有买家'}
  if (cn) Object.assign(options,{today:'只有今天刚买的股票'})
  for (const [value, title] of Object.entries(options)) {
    const option = el('option','',title)
    option.value = value
    scenario.append(option)
  }
  scenario.value = db[key] ?? 'gap'
  label.append(scenario)
  const output = el('output','pair')
  const text = el('p')
  const summary = el('p','note')
  panel.append(label, output, text, summary)
  function show() {
    const r = stopSale(market,scenario.value)
    output.replaceChildren()
    for (const [name, value] of [
      ['触发价',symbol + format(r.price)],
      ['模拟成交价',r.filled ? symbol + format(r.bid) : '未成交'],
      ['卖出股数',r.filled + ' 股'],
      ['卖出到手',symbol + format(r.received)]
    ]) {
      const cell = el('div')
      cell.append(el('small','',name),el('strong','',value))
      output.append(cell)
    }
    text.textContent = r.blocked ? '当天买入的普通 A 股当天不能卖出，即使出现买价也不行。'
      : r.filled ? '卖出额 ' + symbol + format(r.gross) + ' − 佣金 ' + symbol + fee +
        (cn ? ' − 卖方印花税 ¥' + format(r.tax) : '') + '。' +
        (r.bid < r.price ? '价格直接跨过触发线，这叫跳空。' : '这次恰好在触发价成交。')
      : '没有对手买单，触发也未成交。未卖出不产生本例的卖出费用。'
    summary.textContent = '模拟卖出 ' + r.qty + ' 股。只看触发后的第一笔可用报价，假设它能覆盖全部股数。'
    snapshot(key, scenario.value)
  }
  scenario.onchange = show
  show()
  return panel
}
