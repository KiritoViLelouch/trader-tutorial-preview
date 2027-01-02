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
  const label = el('label', '', lesson ? '每股最高买价　' : '最高买价　')
  label.append(selector)
  const next = button('成交下一档', () => {
    const fill = replay('base',order.limit).fills[order.index]
    if (!fill) return
    confirmTrade({side:'buy',price:fill.price,quantity:fill.size,
      description:lesson ? '这次只按箭头指的价钱买，先不算费用。' : '只买这一档，不计费用。'},() => {
      order.index++
      update()
    })
  }, 'button-primary')
  const back = button(lesson ? '回到刚才这笔成交前' : '上一步', () => {
    order.index--
    update()
  })
  const reset = button(lesson ? '重新按 120 元试买' : '重置', () => {
    selector.value = String(base)
    order = {index:0, limit:base}
    update()
  })
  actions.append(next, back, reset)
  box.append(caption, label, table, actions, status, log)

  function update() {
    const {buy, sell, fills, requested} = replay('base', order.limit)
    order.index = Math.max(0, Math.min(order.index, fills.length))
    caption.textContent = lesson ? '你想买 100 股。卖一是最低卖价，卖二是第二低的卖价。改了最高买价，这 100 股就从头试买。'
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
    const message = lesson ? (!remaining ? '这 100 股已经全部成交。'
      : fills.length === order.index ? '下一档卖家要的价钱太高。还有 ' + remaining + ' 股没买到，这部分买单已经取消。买到的股票不能撤单。「回到刚才这笔成交前」只用来重做练习。'
      : '还要买 ' + remaining + ' 股。点「成交下一档」，按箭头指的价钱买。')
      : !remaining ? '已经全部成交。'
      : fills.length === order.index ? '下一档超过限价，剩余 ' + remaining + ' 股未成交，本例已取消。'
      : '还需 ' + remaining + ' 股，箭头指向下一档。'
    const best = done[0]?.size === buy[0].size ? (lesson ? '卖一的股票已经买完了，接下来每股至少要付 ' : '原卖一已买完，现在最低卖价是 ') + format(buy[1].price) + '。' : ''
    status.textContent = (lesson ? '你买了 ' : '已买 ') + qty + (lesson ? ' 股，一共花了 ' : ' 股，共花 ') + format(sum) + '。' + best + message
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
  const label = el('label','','股价跌到或跌破 120 元时，买家出多少钱？')
  const scenario = el('select')
  const options = {normal:'买家正好出 120 元',gap:'买家只出 114 元',empty:'这时没人肯买'}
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
      ['实际成交价',r.filled ? format(r.bid) : '未成交'],
      ['卖掉了多少股',r.filled + ' 股'],
      ['扣完费用拿回了多少钱',format(r.received)]
    ]) {
      const cell = el('div')
      cell.append(el('small','',name),el('strong','',value))
      output.append(cell)
    }
    text.textContent = r.filled ? '扣完费用，你能拿回 ' + format(r.gross) + ' − 3 元手续费。' +
        (r.bid < r.price ? '股价直接从 120 元上方跌到 114 元，中间没有成交，这叫跳空。买家只肯出 114 元，你就按 114 元卖了。' : '这次有人正好肯出 120 元，所以你能按触发价卖掉。')
      : '你一股也没卖掉。股价已经跌到 120 元或更低，可没人肯买。这次也不用付卖出手续费。'
    summary.textContent = '你想卖掉 ' + r.qty + ' 股。这里假设只要有人出价，他就能把这几股全买下。'
    snapshot(key, scenario.value)
  }
  scenario.onchange = () => { show(); keepInView(text) }
  show()
  return panel
}
