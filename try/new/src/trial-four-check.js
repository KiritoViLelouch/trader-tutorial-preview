import {button, el, keepInView} from './dom.js'
import {compare} from './trial-four-math.js'

/** @typedef {import('./trial-frame.js').TrialContext} TrialContext */

const whole = new Intl.NumberFormat('zh-CN')
const money = new Intl.NumberFormat('zh-CN', {minimumFractionDigits: 2, maximumFractionDigits: 2})

/** @param {number} n @param {string} unit */
export function amount(n, unit) {
  return money.format(n) + ' ' + unit
}

/** @param {string} title @param {string} instructions */
export function panel(title, instructions) {
  const root = el('section', 't4')
  const head = el('header', 't4-head')
  head.append(el('h3', '', title), el('span', 't4-stamp', '模拟数据'))
  root.append(head, el('p', 't4-intro', instructions))
  return root
}

/** @param {string} name */
export function group(name) {
  const node = el('div', 't4-picks')
  node.setAttribute('role', 'group')
  node.setAttribute('aria-label', name)
  return node
}

export function output() {
  const node = el('div', 't4-result')
  node.setAttribute('role', 'status')
  node.setAttribute('aria-atomic', 'true')
  return node
}

/** @param {string} label @param {() => void} select */
export function pick(label, select) {
  return button(label, select, 't4-pick')
}

/** @param {HTMLButtonElement} control @param {boolean} selected */
export function pressed(control, selected) {
  control.setAttribute('aria-pressed', String(selected))
}

const requiredSlips = [0, 1, 2]
const slips = [
  {label: '回单甲', shares: 300, cash: 800},
  {label: '回单乙', shares: 250, cash: 800},
  {label: '回单丙', shares: 300, cash: 650},
  {label: '多记一笔', shares: 310, cash: 820}
]

/** @param {number|null} gap @param {string} unit */
export function gapText(gap, unit) {
  if (gap === null) return '未知'
  const format = unit === '股' ? whole : money
  return gap === 0 ? '无差额 · ' + format.format(0) + ' ' + unit :
    (gap > 0 ? '少 ' : '多 ') + format.format(Math.abs(gap)) + ' ' + unit
}

/** @param {string} title @param {string} value @param {string} detail @param {boolean} warn */
function cell(title, value, detail, warn) {
  const node = el('div', 't4-cell')
  node.toggleAttribute('data-warn', warn)
  node.append(el('div', 't4-caption', title), el('strong', 't4-reading', value), el('small', '', detail))
  return node
}

/** @param {TrialContext} ctx @param {(passed:boolean)=>void} complete */
export function lab(ctx, complete) {
  const s = ctx.state.lab ??= {}
  const {unit} = ctx
  const root = panel('先对股票，再对钱', '从旧账开始。每次把同一账户、同一截止时点的两张单放到一起。')
  const controls = group('取得账单和交易回执')
  const ledger = el('div', 't4-ledger')
  const documents = group('正式核对单')
  const comparison = el('div', 't4-compare')
  const outcome = output()

  const old = pick('打开旧账单', () => change(() => { s.old = true }, ledger))
  const records = pick('补入成交和收付回执', () => change(() => { s.records = true }, documents))
  const cases = slips.map(({label}, index) =>
    pick(label, () => change(() => {
      if (s.slip === index) return
      s.slip = index
      s.stage = s.doneSlips?.includes(index) ? 2 : 0
      s.cover = false
    }, checkShares)))
  documents.append(...cases)
  const checkShares = pick('先核股数', () => change(() => {
    s.stage = Math.max(1, s.stage ?? 0)
  }, checkCash))
  const checkCash = pick('再核交易现金', () => change(() => {
    s.stage = 2
    s.doneSlips = [...new Set([...(s.doneSlips ?? []), s.slip])]
  }, outcome))
  const cover = pick('遮住核对单现金栏', () => change(() => {
    s.cover = !s.cover
    if (s.cover) s.triedCover = true
  }, outcome))
  const reconcile = group('核对两栏')
  reconcile.append(checkShares, checkCash, cover)
  controls.append(old, records)
  root.append(controls, ledger, documents, reconcile, comparison, outcome)

  function remainingSlips() {
    return requiredSlips.filter(index => !s.doneSlips?.includes(index))
  }

  function nextTask() {
    if (!s.old) return '先打开旧账单。'
    if (!s.records) return '再补入已完成的成交和收付回执。'
    if (slips[s.slip] && s.stage < 2) return '当前是' + slips[s.slip].label + '。' +
      (s.stage === 1 ? '再核交易现金。' : '先核股数，再核交易现金。')
    const remaining = remainingSlips()
    if (remaining.length) return '还要核对 ' + remaining.map(index => slips[index].label).join('、') + '。'
    if (!s.triedCover) return '三张回单已核对。点「遮住核对单现金栏」，看看少一栏时怎么记。'
    return '三张回单和现金栏缺失都已演练，可以换一组数练习。'
  }

  function updateReady() {
    complete(Boolean(slips[s.slip] && s.stage >= 2 && s.triedCover && remainingSlips().length === 0))
  }

  function paint() {
    pressed(old, Boolean(s.old))
    pressed(records, Boolean(s.records))
    pressed(cover, Boolean(s.cover))
    cover.textContent = s.cover ? '恢复现金栏' : '遮住核对单现金栏'
    records.hidden = !s.old
    documents.hidden = !s.records
    ledger.hidden = !s.old
    ledger.replaceChildren()
    if (s.old) {
      ledger.append(el('p', '', '旧账单 · 300 股 × ' + amount(10, unit) + '，交易现金 ' + amount(800, unit)))
      if (s.records) {
        ledger.append(el('p', '', '已完成买入和卖出各 20 股，成交额相抵。转入 ' +
          amount(4, unit) + '，恰好补回两笔费用。应有 300 股和 ' + amount(800, unit) + '。'))
      }
    }
    const selected = slips[s.slip]
    cases.forEach((key, index) => pressed(key, index === s.slip))
    reconcile.hidden = !selected
    checkShares.hidden = !selected
    checkCash.hidden = !(s.stage >= 1)
    cover.hidden = !(s.stage >= 2)
    comparison.hidden = !selected
    comparison.replaceChildren()
    if (!selected) {
      outcome.textContent = nextTask()
      return
    }

    const row = compare(300, 800, selected.shares, s.cover ? null : selected.cash)
    comparison.append(
      cell('股票股数', s.stage >= 1 ? gapText(row.shareGap, '股') : '等你核对',
        s.stage >= 1 ? '应有 300 股 · 核到 ' + whole.format(selected.shares) + ' 股' : '先打开股数栏',
        s.stage >= 1 && row.shareGap !== 0),
      cell('交易现金', s.stage >= 2 ? gapText(row.cashGap, unit) : '等你核对',
        s.stage >= 2 ? '应有 ' + amount(800, unit) + ' · 核到 ' +
          (s.cover ? '未知' : amount(selected.cash, unit)) : '再打开现金栏',
        s.stage >= 2 && row.cashGap !== 0))
    if (s.stage < 2) {
      outcome.textContent = nextTask()
      return
    }
    const finding = s.cover ? '现金栏未知。先找正式记录，股数对上也不能替代现金。' :
      row.shareGap || row.cashGap ? '按栏记下差额，请接手方核实。多出来的也要核，股数和钱不能互抵。' :
        '300 股仍在。每股从 ' + amount(10, unit) + ' 降到 ' + amount(8, unit) +
          '，市值少了 ' + amount(row.priceLoss, unit) + '，两栏仍都对得上。'
    outcome.replaceChildren(el('p', '', finding), el('p', 't4-caption', nextTask()))
  }

  /** @param {()=>void} action @param {HTMLElement} [reveal] */
  function change(action, reveal) {
    action()
    paint()
    updateReady()
    ctx.save()
    if (reveal) keepInView(reveal)
  }

  paint()
  updateReady()
  return root
}
