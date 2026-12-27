import {compound, costs, limit, loss, nav} from './math.js'
import {mountBook} from './labs.js'
import {button, el, link} from './dom.js'
import {db, snapshot} from './store.js'

const money = value => value.toLocaleString('zh-CN', {
  minimumFractionDigits: 2, maximumFractionDigits: 2
}) + ' 元'

function comparison(label, value, scale) {
  const row = el('div', 'comparison')
  row.append(el('span', '', label), el('strong', '', money(value)))
  const track = el('div', 'track')
  const fill = el('span', value < 0 ? 'negative' : '')
  fill.style.width = (scale ? Math.abs(value) / scale * 100 : 0) + '%'
  track.append(fill)
  row.append(track)
  return row
}

/** @param {HTMLElement} out @param {number[]} values */
function growth(out, [principal, rate, years, deposit]) {
  const totals = Array.from({length: years + 1}, (_, i) => compound(principal, rate, i, deposit))
  const end = totals[years]
  const paid = principal + deposit * years
  const scale = Math.max(...totals, paid)
  const chart = el('div', 'growth-bars')
  chart.setAttribute('aria-hidden', 'true')
  for (const balance of totals) {
    const bar = el('i')
    bar.style.height = (scale ? balance / scale * 100 : 0) + '%'
    chart.append(bar)
  }
  const detail = el('details')
  detail.append(el('summary', '', '展开每年末的余额'))
  totals.slice(1).forEach((value, i) => detail.append(el('p', '', '第 ' + (i + 1) + ' 年　' + money(value))))
  out.append(el('p', 'eyebrow', '从起点到第 ' + years + ' 年末'),
    el('h2', '', money(end)), chart, comparison('累计投入', paid, scale),
    comparison('期末余额', end, scale), el('p', '', '净变化 ' + money(end - paid)), detail)
}

/** @param {HTMLElement} out @param {number[]} values */
function feeChart(out, [buy, sell, qty, rate, minimum, tax, other]) {
  const result = costs({buy, sell, qty, rate, minimum, tax, other})
  const scale = Math.max(Math.abs(result.gross), result.total, Math.abs(result.net))
  out.append(el('p', 'eyebrow', '扣费后净盈亏'), el('h2', '', money(result.net)),
    comparison('毛盈亏', result.gross, scale),
    comparison('全部成本', result.total, scale),
    comparison('净盈亏', result.net, scale),
    el('p', '', '柱长按绝对值比较。买费 ' + money(result.entry) + ' ＋ 卖费 ' +
      money(result.exit) + ' ＋ 税 ' + money(result.duty) + ' ＋ 其他 ' + money(other)),
    el('strong', '', result.gross > 0 && result.net < 0
      ? '成交价有利，费用却超过了差价收入。'
      : '毛盈亏 − 全部成本 ＝ ' + money(result.net)))
}

function field(label, start, min = 0, max = 100000, step = 0.01) {
  return {label, start, min, max, step}
}

const tools = {
  growth: {
    title: '复利计算器', key: 'tool0', draw: growth,
    hint: '每年末追加，下一年才参与增长。不计税费，固定年增长率只用于演算。',
    fields: [
      field('初始本金（元）', 1000, 0, 1e8), field('年增长率（%）', 10, -100, 100, 0.01),
      field('年数', 2, 1, 60, 1), field('每年末追加（元）', 0, 0, 1e8)
    ]
  },
  fees: {
    title: '交易成本计算器', key: 'tool2', draw: feeChart,
    hint: '同币种往返各一单，分项四舍五入到分。费率为假设值，以你的券商为准。',
    fields: [
      field('买价（元）', 10, 0.01), field('卖价（元）', 10.05, 0.01),
      field('份数', 100, 1, 1e6, 1), field('佣金率（%）', 0.1, 0, 100, 0.001),
      field('每单最低费（元）', 3), field('卖出税率（%）', 0, 0, 100, 0.001),
      field('其他合计（元）', 0)
    ]
  }
}

export function orderLab(root) {
  const prior = db.tool1
  const order = Array.isArray(prior) ? {
    side: prior[0] ? 'sell' : 'buy', type: prior[1] ? 'market' : 'limit',
    price: prior[2], qty: prior[3]
  } : {}
  mountBook(root, db.book ?? {order}, state => snapshot('book', state))
}

export function toolbox(selected = 'book') {
  const view = el('section', 'stack')
  const tabs = el('nav', 'actions')
  tabs.setAttribute('aria-label', '选择工具')
  for (const [id, title] of Object.entries({book:'盘口模拟', growth:'复利', fees:'交易成本'})) {
    const tab = link('tools/' + id, title, selected === id ? 'button-primary' : 'button-secondary')
    if (selected === id) tab.setAttribute('aria-current', 'page')
    tabs.append(tab)
  }
  view.append(el('h1', '', '工具箱'), tabs, el('p', 'lede', '模拟数据 · 本机演算，不会发送真实委托。'))
  if (selected !== 'growth' && selected !== 'fees') {
    const panel = el('div')
    view.append(panel)
    orderLab(panel)
    view.append(link(4, '回到第 5 课，读懂成交回报 →'))
    return view
  }

  const spec = tools[selected]
  const layout = el('div', 'lesson-grid')
  const controls = el('form', 'fields panel')
  controls.onsubmit = event => event.preventDefault()
  const result = el('div', 'panel stack readings')
  result.setAttribute('role', 'status')
  const inputs = spec.fields.map(({label, start, min, max, step}, i) => {
    const wrap = el('label', '', label)
    const input = el('input')
    input.type = 'number'
    input.min = String(min)
    input.max = String(max)
    input.step = String(step)
    input.required = true
    input.value = String(db[spec.key]?.[i] ?? start)
    wrap.append(input)
    controls.append(wrap)
    return input
  })

  function update() {
    const bad = inputs.findIndex(input => !input.validity.valid)
    result.replaceChildren()
    if (bad >= 0) {
      const {label, min, max, step} = spec.fields[bad]
      result.textContent = label + '须在 ' + min + ' 至 ' + max + ' 之间，步长 ' + step + '。'
      return
    }
    const values = inputs.map(input => input.valueAsNumber)
    spec.draw(result, values)
    snapshot(spec.key, values)
  }

  controls.oninput = update
  controls.append(button('还原示范', () => {
    inputs.forEach((input, i) => input.value = String(spec.fields[i].start))
    update()
  }))
  update()
  layout.append(controls, result)
  view.append(el('h2', '', spec.title), el('p', '', spec.hint), layout)
  return view
}

// 其他旧课保留原来的一维演算。
const scenarios = {
  limit: x => ['限额', limit(x), 8000, '能亏 1,000 元 ÷ ' + x + '%，再和闲钱 8,000 元取小值。'],
  compound: x => ['期末', compound(1000,10,x), 2600, '1,000 元连续乘 ' + x + ' 次 1.1。'],
  nav: x => ['每份净值', nav(x), 7, '（' + x + ' ＋ 3,000 − 1,000）÷ 2,000。'],
  cost: x => ['净盈亏', 5 - 2*x, 15, '毛利 5 元 − 两笔费用 ' + 2*x + ' 元。'],
  loss: x => ['情景损失', loss(x), 3000, '股票 ' + 100*x + ' 元 × 30%。' +
    (loss(x) > 1200 ? '超过预算。' : '没有超过 1,200 元。')]
}

export function scenario(root, lesson, row, save) {
  const lab = lesson.lab
  const label = el('label', 'stack', lab.label)
  const range = el('input')
  range.type = 'range'
  range.min = lab.min
  range.max = lab.max
  range.step = lab.step
  range.value = row.x ?? lab.start
  const out = el('output', 'stack')
  function update() {
    const x = range.valueAsNumber
    row.x = x
    save()
    const [title, value, scale, explanation] = scenarios[lab.kind](x)
    out.replaceChildren(el('b', '', x + ' ' + lab.unit), comparison(title, value, scale),
      el('p', '', explanation + ' 满格为 ' + scale + ' 元。'))
  }
  label.append(range)
  range.oninput = update
  root.className = 'stack panel'
  root.append(el('h2', '', lesson.predict), label, out, button('还原示范', () => {
    range.value = lab.start
    update()
  }))
  update()
}
