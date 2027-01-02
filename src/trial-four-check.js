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
  {label: '新单甲', shares: 300, cash: 800},
  {label: '新单乙', shares: 250, cash: 800},
  {label: '新单丙', shares: 300, cash: 650},
  {label: '看看多记了一笔', shares: 310, cash: 820}
]

/** @param {number|null} gap @param {string} unit */
export function gapText(gap, unit) {
  if (gap === null) return '没有看到这一栏'
  const format = unit === '股' ? whole : money
  return gap === 0 ? '两张单一样' :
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
  const root = panel('把旧单和新单放在一起', '先打开旧单。核对时用同一个账户、同一个截止时间的两张单。')
  const controls = group('先打开手头的记录')
  const ledger = el('div', 't4-ledger')
  const documents = group('选择一张接手方的新单')
  const comparison = el('div', 't4-compare')
  const outcome = output()

  const old = pick('打开旧单', () => change(() => { s.old = true }, ledger))
  const records = pick('把成交和转账记录也加进来', () => change(() => { s.records = true }, documents))
  const cases = slips.map(({label}, index) =>
    pick(label, () => change(() => {
      if (s.slip === index) return
      s.slip = index
      s.stage = s.doneSlips?.includes(index) ? 2 : 0
      s.cover = false
    }, checkShares)))
  documents.append(...cases)
  const checkShares = pick('看看股数一样吗', () => change(() => {
    s.stage = Math.max(1, s.stage ?? 0)
  }, checkCash))
  const checkCash = pick('看看现金一样吗', () => change(() => {
    s.stage = 2
    s.doneSlips = [...new Set([...(s.doneSlips ?? []), s.slip])]
  }, outcome))
  const cover = pick('盖住新单的现金栏', () => change(() => {
    s.cover = !s.cover
    if (s.cover) s.triedCover = true
  }, outcome))
  const reconcile = group('先看股票，再看现金')
  reconcile.append(checkShares, checkCash, cover)
  controls.append(old, records)
  root.append(controls, ledger, documents, reconcile, comparison, outcome)

  function remainingSlips() {
    return requiredSlips.filter(index => !s.doneSlips?.includes(index))
  }

  function nextTask() {
    if (!s.old) return '先打开旧单。'
    if (!s.records) return '再把已经成交的买卖和转账记录也加进去。'
    if (slips[s.slip] && s.stage < 2) return '当前是' + slips[s.slip].label + '。' +
      (s.stage === 1 ? '看看现金一样吗。' : '看看股数一样吗，看看现金一样吗。')
    const remaining = remainingSlips()
    if (remaining.length) return '接下来把 ' + remaining.map(index => slips[index].label).join('、') + ' 和旧单对一遍。'
    if (!s.triedCover) return '三张新单都对过了。盖住新单的现金栏，看只看股数能不能知道钱少没少。'
    return '三张新单都对过了，也试过只看股数。'
  }

  function updateReady() {
    complete(Boolean(slips[s.slip] && s.stage >= 2 && s.triedCover && remainingSlips().length === 0))
  }

  function paint() {
    pressed(old, Boolean(s.old))
    pressed(records, Boolean(s.records))
    pressed(cover, Boolean(s.cover))
    cover.textContent = s.cover ? '把现金栏打开' : '盖住新单的现金栏'
    records.hidden = !s.old
    documents.hidden = !s.records
    ledger.hidden = !s.old
    ledger.replaceChildren()
    if (s.old) {
      ledger.append(el('p', '', '旧单有 300 股，每股 ' + amount(10, unit) + '，还有现金 ' + amount(800, unit)))
      if (s.records) {
        ledger.append(el('p', '', '后来买了 20 股，又卖了 20 股，两笔金额刚好抵掉。转进的 ' +
          amount(4, unit) + '正好补上了两笔费用。新单应有 300 股和 ' + amount(800, unit) + '。'))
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
      cell('股票有多少股', s.stage >= 1 ? gapText(row.shareGap, '股') : '等你核对',
        s.stage >= 1 ? '应该有 300 股，新单写着 ' + whole.format(selected.shares) + ' 股' : '点「看看股数一样吗」',
        s.stage >= 1 && row.shareGap !== 0),
      cell('现金有多少', s.stage >= 2 ? gapText(row.cashGap, unit) : '等你核对',
        s.stage >= 2 ? '应该有 ' + amount(800, unit) + '，' +
          (s.cover ? '新单上这一栏被盖住了' : '新单写着 ' + amount(selected.cash, unit)) : '点「看看现金一样吗」',
        s.stage >= 2 && row.cashGap !== 0))
    if (s.stage < 2) {
      outcome.textContent = nextTask()
      return
    }
    const finding = s.cover ? '盖住现金栏以后，只知道股数。把现金栏打开，或者找正式记录，才能知道钱少没少。' :
      row.shareGap || row.cashGap ? '把少了多少股、少了多少钱分开记，再请接手的机构查清楚。多出来的也要查。' :
        '300 股仍在。每股从 ' + amount(10, unit) + ' 降到 ' + amount(8, unit) +
          '，股票现在少值 ' + amount(row.priceLoss, unit) + '。新单和旧单的股数、现金都对得上。'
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
