import {el, button} from './dom.js'
import {answerNumber} from './numbers.js'
import {minimum} from './entry-math.js'

const accountNames = ['证券账户', '资金账户', '委托协议']
const assetGoal = minimum.创业板

/**
 * @param {boolean[]} done 已办的基本手续。
 * @param {number} [focus] 当前查看的行，-1 表示不标出任何一行。
 * @returns {HTMLElement}
 */
export function accountLines(done, focus = -1) {
  const list = el('ul', 'entry-accounts')
  list.setAttribute('role', 'list')
  list.setAttribute('aria-label', '开户要办的三样手续')
  accountNames.forEach((name, i) => {
    const line = el('li', 'entry-account')
    if (i === focus) line.setAttribute('aria-current', 'true')
    const status = el('span', done[i] ? 'entry-account-done' : 'entry-account-missing')
    if (done[i]) {
      const check = el('span', '', '✓')
      check.setAttribute('aria-hidden', 'true')
      status.append(check, ' 已办')
    } else {
      status.textContent = '未办'
    }
    line.append(el('strong', '', name), status)
    list.append(line)
  })
  return list
}

/**
 * @param {string} prefix 已揭开的三位或四位。
 * @param {boolean} lit 是否突出已揭开的号段。
 * @param {(() => void) | null} onInspect 查看前三位的操作，空值表示只读。
 * @returns {HTMLElement}
 */
export function codeTicket(prefix, lit, onInspect) {
  const visible = Array.from(prefix.slice(0, 4).padEnd(3, '□'))
  const leading = visible.slice(0, 3)
  const area = el('div', 'entry-code-area')
  const ticket = el('div', 'entry-code')
  const group = onInspect
    ? button('', onInspect, 'entry-code-prefix')
    : el('span', 'entry-code-prefix')
  if (onInspect) {
    group.dataset.focus = 'inspect'
    group.setAttribute('aria-label', '查看前三位，' + leading.join('、'))
  }
  for (const digit of leading) {
    const cell = el('span', 'entry-code-cell', digit)
    if (onInspect) cell.setAttribute('aria-hidden', 'true')
    group.append(cell)
  }
  if (lit) ticket.setAttribute('data-lit', '')
  ticket.append(group)
  if (visible.length === 4) ticket.append(el('span', 'entry-code-cell entry-code-revealed', visible[3]))
  for (const cover of visible.length === 4 ? '乙丙' : '甲乙丙') {
    const cell = el('span', 'entry-code-cell entry-code-cover', cover)
    cell.setAttribute('aria-hidden', 'true')
    ticket.append(cell)
  }
  area.append(el('p', 'entry-code-caption', '股票代码的后几位已经遮住了'), ticket)
  return area
}

/**
 * @param {number[]} values 可计资产实录，单位万元。
 * @param {boolean} even 是否显示摊匀后的金额。
 * @param {(() => void) | null} onLast 点击最后一天的操作，空值表示只读。
 * @param {number | null} mean 已算好的均值，还没有这一天的记录时为 null。
 * @param {boolean} [distributed] 是否在演示逐格分配。
 * @returns {HTMLElement}
 */
export function assetDays(values, even, onLast, mean, distributed=false) {
  const figure = el('figure', 'entry-days')
  const grid = el('ol', 'entry-days-grid')
  grid.setAttribute('role', 'list')
  const last = values[19]
  const average = even && last !== undefined ? mean : null
  const max = Math.max(30, ...values, average ?? 0)
  grid.setAttribute('aria-label', average === null
    ? (distributed?'二十个交易日分配后的资产，单位万元':'这 20 个交易日每天有多少钱能算进去，单位是万元')
    : '把钱平均分到 20 个交易日，每天有多少万元')

  for (let i = 0; i < 20; i++) {
    const row = el('li', 'entry-day')
    const value = values[i]
    const amount = average ?? value
    const label = '第 ' + (i + 1) + ' 个交易日，' + (amount === undefined
      ? '还没有这一天的记录' : (average === null ? (distributed?'分配后 ':'原来有 ') : '摊匀后 ') + answerNumber(amount) + ' 万元')
    const control = i === 19 && onLast
      ? button('', onLast, 'entry-day-cell')
      : el('span', 'entry-day-cell')
    if (i === 19 && onLast) {
      control.dataset.focus = 'last-day'
      control.setAttribute('aria-label', label + '，切换最后一天的金额')
    } else {
      row.setAttribute('aria-label', label)
    }
    if (amount === undefined) {
      control.classList.add('entry-day-missing')
      const missing = el('span', '', '缺')
      missing.setAttribute('aria-hidden', 'true')
      control.append(missing)
    } else {
      const readout = el('span', 'entry-day-value', average === null
        ? answerNumber(amount)
        : amount < assetGoal ? '−' : '✓')
      const meter = el('span', 'entry-day-meter')
      const bar = el('span', amount < assetGoal ? 'entry-day-below' : 'entry-day-met')
      // 10 万元在每一格的同一高度，超过和未到用两种线型。
      const size = amount < assetGoal
        ? (assetGoal - amount) / assetGoal
        : (amount - assetGoal) / (max - assetGoal)
      bar.style.setProperty('--entry-day-height', (size * 50) + '%')
      meter.append(bar)
      meter.setAttribute('aria-hidden', 'true')
      readout.setAttribute('aria-hidden', 'true')
      control.append(readout, meter)
    }
    row.append(control)
    grid.append(row)
  }

  const caption = el('figcaption', 'entry-days-caption')
  if (last === undefined) {
    caption.append(el('p', '', '还缺第 20 天的记录，算不出平均每天有多少钱。'))
  } else {
    const actual = values.some(value => value < assetGoal) ? '有些天不足 10 万元' : '每天都达到 10 万元'
    caption.append(el('p', '', '第 20 天能算进去的有 ' + answerNumber(last) + ' 万元，' + actual + '。'))
    if (average !== null) {
      const result = average < assetGoal ? '未到 10 万元' : '达到 10 万元'
      caption.append(el('p', '', '摊匀后每天 ' + answerNumber(average) + ' 万元，' + result + '。'))
    }
  }
  figure.append(grid, caption)
  return figure
}

/**
 * @param {number} assets 已核实的日均资产，单位万元。
 * @param {number} months 已核实的交易经验，单位月。
 * @param {number} requiredAssets 日均资产要求，单位万元。
 * @param {number} requiredMonths 交易经验要求，单位月。
 * @param {number} assetGap 日均资产差额，单位万元。
 * @param {number} monthGap 交易经验差额，单位月。
 * @returns {HTMLElement}
 */
export function eligibilityWindows(assets, months, requiredAssets, requiredMonths, assetGap, monthGap) {
  const windows = el('div', 'entry-windows')
  const checks = [
    {title: '日均资产', actual: assets, required: requiredAssets, gap: assetGap, unit: '万元'},
    {title: '交易经验', actual: months, required: requiredMonths, gap: monthGap, unit: '个月'}
  ]
  for (const {title, actual, required, gap, unit} of checks) {
    const card = el('section', 'entry-window')
    card.setAttribute('aria-label', title)
    const entries = el('dl', 'entry-window-values')
    entries.append(el('dt', '', '要求'), el('dd', '', answerNumber(required) + ' ' + unit),
      el('dt', '', '你有'), el('dd', '', answerNumber(actual) + ' ' + unit))
    const status = el('p', 'entry-window-status', gap > 0
      ? '还差 ' + answerNumber(gap) + ' ' + unit : '已达到')
    card.append(el('strong', 'entry-window-title', title), entries, status)
    windows.append(card)
  }
  return windows
}
