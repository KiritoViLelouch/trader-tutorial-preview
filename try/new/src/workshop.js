import {signedEntry} from './widgets.js'
import {readAmount} from './tasks.js'
import {money as formatMoney, answerNumber} from './numbers.js'
import {compound, costs} from './math.js'
import {depth} from './execution.js'
import {button, el, link} from './dom.js'
import {db, snapshot} from './store.js'

const money = value => formatMoney(value) + ' 元'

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

export function toolbox(selected = 'book') {
  const view = el('section', 'narrow stack')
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
    panel.append(depth())
    view.append(link('learn/F5/5', '回到第 5 章，看为什么只买到一部分 →'))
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
    // 浏览器的 number 输入框会丢弃带分组符的粘贴内容。金额和份数保留原稿。
    const grouped = label.endsWith('（元）') || label==='份数'
    const touchSign = min < 0 && matchMedia('(pointer: coarse)').matches
    if (grouped || touchSign) input.inputMode = step===1 ? 'numeric' : 'decimal'
    else {
      input.type = 'number'
      input.min = String(min)
      input.max = String(max)
      input.step = String(step)
    }
    input.required = true
    const value = db[spec.key]?.[i] ?? start
    // 原生数字框只接受 ASCII 减号，不能写入排版用的数学负号。
    input.value = min < 0 && !touchSign ? String(value) : answerNumber(value)
    wrap.append(input)
    controls.append(touchSign ? signedEntry(wrap,input) : wrap)
    return input
  })

  function update() {
    const values = inputs.map(input => input.type==='number' ? input.valueAsNumber : readAmount(input.value))
    const bad = inputs.findIndex((input,i) => {
      const {min,max,step} = spec.fields[i]
      const value = values[i]
      // 金额和份数的步长分别是一分和一份，不舍入不合格的输入。
      if (input.type==='number') return !input.validity.valid
      return !Number.isFinite(value) || value<min || value>max || value !== Number(value.toFixed(step===1 ? 0 : 2))
    })
    result.replaceChildren()
    if (bad >= 0) {
      const {label, min, max, step} = spec.fields[bad]
      result.textContent = label + '须在 ' + answerNumber(min) + ' 至 ' + answerNumber(max) + ' 之间，步长 ' + step + '。'
      return
    }
    spec.draw(result, values)
    snapshot(spec.key, values)
  }

  controls.oninput = update
  controls.append(button('还原示范', () => {
    inputs.forEach((input, i) => {
      input.value = answerNumber(spec.fields[i].start)
      if (input.closest('.signed-entry')) input.dispatchEvent(new Event('input'))
    })
    update()
  }))
  update()
  layout.append(controls, result)
  view.append(el('h2', '', spec.title), el('p', '', spec.hint), layout)
  return view
}

