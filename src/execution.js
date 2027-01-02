import {confirmTrade} from './dialog.js'
import {el, button, keepInView} from './dom.js'
import {replay, stopSale} from './simulation.js'
import {db, snapshot} from './store.js'

const format = n => n.toLocaleString('zh-CN',{minimumFractionDigits:2, maximumFractionDigits:2}) + ' 元'


export function depth(lesson = false) {
  const key = 'replay-base'
  const base = 120
  const step = 1
  let order = db[key] || {index:0, limit:base}
  const box = el('section', 'widget-card depth')
  const caption = el('p')
  const table = el('table')
  const header = table.createTHead().insertRow()
  for (const text of [lesson ? '档位' : '原档位','单价','剩余股数']) header.append(el('th','', text))
  const body = table.createTBody()
  const log = el('ol')
  const status = el('output')
  status.setAttribute('aria-live','polite')
  const actions = el('div', 'actions')
  const selector = el('select')
  for (const value of [base - step, base, base + step]) {
    const option = el('option', '', format(value))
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
    const fill = replay('base',order.limit).fills[order.index]
    if (!fill) return
    confirmTrade({side:'buy',price:fill.price,quantity:fill.size,
      description:'只买这一档，不计费用。'},() => {
      order.index++
      update()
    })
  }, 'button-primary')
  const back = button('上一步', () => {
    order.index--
    update()
  })
  const reset = button(lesson ? '恢复 120 元' : '重置', () => {
    selector.value = String(base)
    order = {index:0, limit:base}
    update()
  })
  actions.append(next, back, reset)
  box.append(caption, label, table, actions, status, log)

  function update() {
    const {buy, sell, fills, requested} = replay('base', order.limit)
    order.index = Math.max(0, Math.min(order.index, fills.length))
    caption.textContent = lesson ? '试买 100 股。改了最高买价，就从头重来。'
      : '按第 6 次报价，试买 ' + requested + ' 股。改最高买价会从原盘口重来。'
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
        el('td','',format(level.price)), cell)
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
      log.append(el('li','',fill.size + ' 股 × ' + format(fill.price) + ' ＝ ' + format(fill.amount)))
    }
    const remaining = requested - qty
    const message = !remaining ? '已经全部成交。'
      : fills.length === order.index ? '下一档超过限价，剩余 ' + remaining + ' 股未成交，本例已取消。'
      : '还需 ' + remaining + ' 股，箭头指向下一档。'
    const best = done[0]?.size === buy[0].size ? '原卖一已买完，现在最低卖价是 ' + format(buy[1].price) + '。' : ''
    status.textContent = '已买 ' + qty + ' 股，共花 ' + format(sum) + '。' + best + message
    next.disabled = fills.length === order.index
    back.disabled = !order.index
    snapshot(key, order)
    keepInView(status)
  }
  update()
  return box
}


export function stopDemo() {
  const key = 'stop-base'
  const panel = el('section','widget-card stop')
  const label = el('label','','跌到或跌破 120 元后　')
  const scenario = el('select')
  const options = {normal:'买家正好出 120 元',gap:'买家只出 114 元',empty:'一时没有买家'}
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
    const r = stopSale('base',scenario.value)
    output.replaceChildren()
    for (const [name, value] of [
      ['触发价',format(r.price)],
      ['模拟成交价',r.filled ? format(r.bid) : '未成交'],
      ['卖出股数',r.filled + ' 股'],
      ['卖出到手',format(r.received)]
    ]) {
      const cell = el('div')
      cell.append(el('small','',name),el('strong','',value))
      output.append(cell)
    }
    text.textContent = r.filled ? '卖出额 ' + format(r.gross) + ' − 手续费 3 元。' +
        (r.bid < r.price ? '价格直接跨过触发线，这叫跳空。' : '这次恰好在触发价成交。')
      : '没人出钱买，触发后也卖不出去。未卖出不产生本例的卖出费用。'
    summary.textContent = '打算卖出 ' + r.qty + ' 股。假设有人出价时，第一位买家就能全买下。'
    snapshot(key, scenario.value)
  }
  scenario.onchange = () => { show(); keepInView(text) }
  show()
  return panel
}
