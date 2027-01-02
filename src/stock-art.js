import {plate,tint,verdict} from './alert.js'
import {whole} from './numbers.js'
import {confirmTrade} from './dialog.js'
import {button, el, keepInView} from './dom.js'
import {chart, largeNumber, ledger, money, setNumber, svg} from './widgets.js'
import {closingClaims, closingPayout, financing, offers, ownedLots, shareCost, shopLedger} from './art-math.js'

/** @typedef {{own?:number[], how?:number, yr?:number, paid?:boolean, sold?:number|null, can?:Record<number,number>, sale?:number, step?:number}} StockState */

export {whole}
export const signedWhole = value => money(value, 0, true)
export const yuan = value => whole(value) + ' 元'

export function bounded(value, start, min, max) {
  return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : start
}

/** @param {string} [title] @param {string} [unit] */
export function artFrame(title = '', unit = '') {
  const node = el('div', 'widget-split art-split')
  const main = el('div', 'art-main')
  const card = el('div', 'widget-card art-card')
  const side = ledger(title, unit)
  main.append(card)
  node.append(main)
  if (title) node.append(side.node)
  return {node, main, card, side}
}

/** @param {string} label @param {string[]} labels @param {(choice:number)=>void} select @param {boolean} [tabs] */
export function artChoices(label, labels, select, tabs = false) {
  const node = el('div', tabs ? 'art-choices art-tabs' : 'art-choices')
  node.setAttribute('role', 'group')
  node.setAttribute('aria-label', label)
  const controls = labels.map((text, index) => button(text, () => select(index), 'art-choice'))
  node.append(...controls)
  return {node, sync(choice) {
    for (const [index, control] of controls.entries()) control.setAttribute('aria-pressed', String(index === choice))
  }}
}

/** @param {string} label @param {(direction:number)=>void} change */
export function artStepper(label, change) {
  const node = el('div', 'art-stepper')
  node.setAttribute('role','group')
  node.setAttribute('aria-label','调整'+label)
  const name = el('strong', '', label)
  const reading = el('span', 'art-stepper-reading')
  const minus = button('−', () => {
    if (minus.getAttribute('aria-disabled') !== 'true') change(-1)
  }, 'widget-step')
  const plus = button('+', () => {
    if (plus.getAttribute('aria-disabled') !== 'true') change(1)
  }, 'widget-step')
  minus.setAttribute('aria-label', '减少' + label)
  plus.setAttribute('aria-label', '增加' + label)
  const controls = el('div', 'art-stepper-controls')
  controls.append(minus, reading, plus)
  node.append(name, controls)
  return {node, sync(text, atMin = false, atMax = false) {
    reading.textContent = text
    minus.setAttribute('aria-disabled', String(atMin))
    plus.setAttribute('aria-disabled', String(atMax))
  }}
}

/** @param {string} label @param {()=>void} run @param {'main'|'secondary'|'text'} [kind] */
export function artAction(label, run, kind = 'main') {
  const control = button(label, () => {
    if (control.getAttribute('aria-disabled') !== 'true') run()
  }, 'art-action art-action-' + kind)
  return control
}

export function live(node) {
  node.setAttribute('aria-live', 'polite')
  node.setAttribute('aria-atomic', 'true')
  return node
}

/** @param {number} count @param {10|20|26} [columns] @param {boolean} [interactive] */
export function artSquares(count, columns = 10, interactive = false) {
  const node = el('div', 'art-squares art-squares-' + columns)
  const cells = Array.from({length: count}, () => {
    if (!interactive) return el('span', 'art-square')
    const cell = el('button', 'art-square')
    cell.type = 'button'
    return cell
  })
  node.append(...cells)
  return {node, cells}
}

function stripedAwning() {
  const graphic = chart('奶茶店门口的遮雨棚', 'art-awning')
  graphic.setAttribute('aria-hidden', 'true')
  graphic.setAttribute('viewBox', '0 0 320 43')
  for (let index = 0; index < 8; index++) {
    const x = index * 39 + 4
    graphic.append(svg('path', {
      class: index % 2 ? 'art-awning-light' : 'art-awning-dark',
      d: 'M' + x + ' 3h39v23c0 21-39 21-39 0z'
    }))
  }
  return graphic
}

/** @param {StockState} state @param {()=>void} save */
function ownership(state, save) {
  const {node, card, main, side} = artFrame('你买下了多少股份？', '每股 1,000 元')
  const grid = artSquares(100, 10, true)
  grid.node.setAttribute('role', 'group')
  grid.node.setAttribute('aria-label', '晴天茶铺共有 100 股。按方向键换一格，按空格键选中或取消这一股。')
  const active = ownedLots(state.own)
  let focusIndex = 0
  let pointer = null
  let paint = false
  const status = live(el('strong'))
  const totals = el('div', 'art-measure-row')
  const paid = el('strong')
  totals.append(el('span', '', '一共要付多少钱'), paid)
  const step = artStepper('股数', direction => {
    const index = direction > 0 ? grid.cells.findIndex((_, i) => !active.has(i)) : [...active].at(-1)
    if (index != null && index >= 0) toggle(index, direction > 0)
  })
  card.append(status, stripedAwning(), grid.node, step.node, totals)
  main.append(el('p', 'widget-note', '点一格买 1 股，再点就取消。也可以按住划过几格，或者用加减按钮改股数。'))

  function render() {
    const count = active.size
    status.textContent = count ? '你买下了整家店的 ' + count + '%' : '每格是 1 股'
    step.sync(count + ' 股', count === 0, count === 100)
    paid.textContent = yuan(count * shareCost)
    for (const [index, cell] of grid.cells.entries()) {
      cell.classList.toggle('art-square-dark', active.has(index))
      cell.setAttribute('aria-pressed', String(active.has(index)))
      cell.tabIndex = index === focusIndex ? 0 : -1
    }
    side.update([
      {label: '买下的股数', value: count + ' 股'},
      {label: '你占整家店的多少', value: count + ' ÷ 100 = ' + count + '%'},
      {label: '一共要付多少钱', value: yuan(count * shareCost), total: true}
    ])
  }

  function toggle(index, selected) {
    if (active.has(index) === selected) return
    if (selected) active.add(index)
    else active.delete(index)
    state.own = [...active]
    render()
    save()
  }

  function hit(x, y) {
    const item = document.elementFromPoint(x, y)
    return grid.cells.findIndex(cell => cell === item)
  }

  grid.node.addEventListener('pointerdown', event => {
    const index = hit(event.clientX, event.clientY)
    if (index < 0 || pointer !== null || event.button !== 0) return
    pointer = event.pointerId
    paint = !active.has(index)
    focusIndex = index
    if (event.pointerType === 'mouse') grid.cells[index].focus({preventScroll: true})
    grid.node.setPointerCapture(event.pointerId)
    toggle(index, paint)
    event.preventDefault()
  })
  grid.node.addEventListener('pointermove', event => {
    if (pointer !== event.pointerId) return
    const index = hit(event.clientX, event.clientY)
    if (index >= 0) toggle(index, paint)
  })
  grid.node.addEventListener('lostpointercapture', () => { pointer = null })
  grid.cells.forEach((cell, index) => {
    cell.setAttribute('aria-label', '第 ' + (index + 1) + ' 股')
    cell.addEventListener('click', event => {
      if (event.detail === 0) toggle(index, !active.has(index))
    })
    cell.addEventListener('keydown', event => {
      const shifts = {ArrowLeft: -1, ArrowRight: 1, ArrowUp: -10, ArrowDown: 10}
      if (!(event.key in shifts)) return
      event.preventDefault()
      focusIndex = Math.min(99, Math.max(0, index + shifts[event.key]))
      cell.tabIndex = -1
      grid.cells[focusIndex].tabIndex = 0
      grid.cells[focusIndex].focus()
    })
  })
  render()
  return node
}

/** @param {StockState} state @param {()=>void} save */
function raiseMoney(state, save) {
  const {node, card, side} = artFrame('开店的钱从哪里来？赚的钱又归谁？', '单位为元')
  const top = artChoices('开店的钱从哪里来', ['借 4 万元', '卖 40% 的股份'], index => {
    state.how = index
    update()
    save()
  }, true)
  const years = artChoices('这一年店里赚到钱了吗？', ['生意好', '一分没赚'], index => {
    state.yr = index
    update()
    save()
  }, true)
  const two = el('div', 'art-finance')
  const sharePicture = el('div')
  const grid = artSquares(100)
  grid.node.setAttribute('role', 'img')
  const caption = el('div', 'widget-note')
  sharePicture.append(grid.node, caption)
  const figures = live(el('div'))
  const kept = largeNumber(0, {digits: 0})
  kept.classList.add('art-medium-number')
  const outstanding = el('strong', 'art-subnumber')
  figures.append(el('div', 'widget-label', '店主这一年赚了还是亏了'), kept,
    el('div', 'widget-label art-owe-label', '店主还欠多少本金'), outstanding)
  two.append(sharePicture, figures)
  const outcome = el('p', 'art-explain')
  card.append(top.node, two, years.node, outcome)

  function update() {
    const sold = state.how === 1
    const year = state.yr === 1 ? 1 : 0
    const profit = year ? 0 : 20000
    const result = financing(sold, profit)
    top.sync(Number(sold))
    years.sync(year)
    for (const [index, cell] of grid.cells.entries()) {
      cell.classList.toggle('art-square-dark', index % 10 < result.shares / 10)
      cell.classList.toggle('art-square-hollow', index % 10 >= result.shares / 10)
    }
    caption.textContent = '店主有 ' + result.shares + '% 的股份'
    grid.node.setAttribute('aria-label', caption.textContent + '，全店一共 100 股')
    setNumber(kept, result.kept, {digits: 0, unit: '元', signed: true})
    outstanding.textContent = yuan(result.outstanding)
    const annualProfit = year ? '这一年没赚到钱。' : '这一年赚了 2 万元。'
    const expense = sold
      ? year ? '店主不用给新股东分红。' : '店主要把赚到的钱拿出四成，分给新股东。'
      : '店主照样得付 4,000 元利息。'
    outcome.textContent = annualProfit + expense
    side.update([
      {label: '店今年赚了', value: whole(profit)},
      {label: sold ? '分给新股东' : '这一年付的利息', value: signedWhole(-result.cost)},
      {label: '店主这一年赚了还是亏了', value: signedWhole(result.kept), total: true},
      {label: '店主还欠多少本金', value: whole(result.outstanding)}
    ])
  }
  update()
  return node
}

/** @param {StockState} state @param {()=>void} save */
function payouts(state, save) {
  const {node, card, side} = artFrame('分红领了多少？卖掉一股又赚了还是亏了？', '单位为元')
  const group = artSquares(100, 20)
  const dividend = artAction('领分红', () => {
    state.paid = true
    update()
    save()
  })
  const divided = el('div', 'art-measure-row')
  divided.append(el('span', '', '每股分 100 元'), el('strong', 'art-subnumber', '5 股共领 500 元'))
  const hold = live(el('div', 'art-measure-row'))
  const offerGroup = el('div', 'art-offers')
  const controls = offers.map((offer, index) => {
    const row = el('div', 'art-measure-row')
    const label = el('div')
    label.append(el('span', 'widget-label', ['第一个人', '第二个人', '第三个人'][index] + ' '),
      el('strong', '', '出 ' + yuan(offer)))
    const accept = artAction('卖给他 1 股', () => {
      if (!state.paid) return
      function select(sold) {
        state.sold = sold
        update()
        keepInView(hold)
        save()
      }
      if (state.sold === index) select(null)
      else confirmTrade({side:'sell',plainLanguage:true,quantity:1,price:offer,piece:'股',
        description:'卖出 1 股后，还剩 4 股。'},() => select(index))
    }, 'secondary')
    row.append(label, accept)
    offerGroup.append(row)
    return accept
  })
  group.node.setAttribute('aria-hidden', 'true')
  card.append(group.node, dividend, divided, el('h4', 'art-small-heading', '只试卖 1 股。换个买家，看看同一股能卖多少钱。'), offerGroup, hold)

  function update() {
    const {paid, sold, remaining, proceeds, dividend:received, start} = shopLedger(state)
    group.cells.forEach((cell, index) => {
      cell.classList.toggle('art-square-dark', index < remaining)
      cell.classList.toggle('art-square-paid', paid)
    })
    dividend.hidden = paid
    divided.hidden = !paid
    controls.forEach((control, index) => {
      control.textContent = sold === index ? '回到卖出前重选' : '卖给他 1 股'
      const action = sold === index ? '回到卖出前重选，买家是第 ' : '把 1 股卖给第 '
      control.setAttribute('aria-label', action + (index + 1) + ' 个人，他出 ' + yuan(offers[index]))
      control.setAttribute('aria-pressed', String(sold === index))
      control.setAttribute('aria-disabled', String(!paid))
    })
    const difference = proceeds - shareCost
    const sale = difference < 0 ? '亏了 ' + yuan(-difference) : '赚了 ' + yuan(difference)
    hold.textContent = !paid ? '先点“领分红”，再选你想卖给谁。' : sold === null ? '选一个出价，点旁边的“卖给他 1 股”。' :
      '只算买卖差价，这 1 股' + sale + '。手里还剩 ' + remaining + ' 股。'
    side.update([
      {label: '买 5 股花的钱', value: signedWhole(-start)},
      {label: '领到的分红', value: paid ? signedWhole(received) : '–', detail: paid ? '5 股 × 100 元' : ''},
      {label: '卖掉 1 股收到的钱', value: sold === null ? '–' : signedWhole(proceeds)},
      {label: '手里还有', value: remaining + ' 股', total: true,
        detail: sold === null ? '' : '这 1 股的买卖差价 ' + signedWhole(difference) + ' 元'}
    ])
  }
  update()
  return node
}

const claims = [
  {label:'店里赚了钱，你有可能分到钱吗？', answer:1, explanation:'店可能分钱，也可能留着经营。'},
  {label:'你能像退货那样，让店主退你 1,000 元吗？', answer:0, explanation:'店主不用按你当初买股票的价钱退钱。'},
  {label:'你能去股东会上投票吗？', answer:1, explanation:'可以投票。一般是 1 股算 1 票。'},
  {label:'你能进后厨指挥店员吗？', answer:0, explanation:'买下这一股，不会让你成为店员的上司。'}
]

/** @param {StockState} state @param {()=>void} save */
function rights(state, save) {
  const {node, main, card, side} = artFrame('急着用钱时，怎么把股票换成钱？')
  const items = el('div', 'art-claims')
  const total = live(el('strong', 'art-claims-total'))
  card.remove()
  main.append(items, total)
  side.update([{label: '要把这股卖出去', value: '得有人愿意买', detail: '你能拿回多少钱，要看对方肯出多少。可能比你买时花的钱少。'}])
  const controls = claims.map(({label, answer, explanation}, offset) => {
    const index = offset + 1 // 保留旧编号，0 行属于旧版开头的奶茶题。
    const block = el('div', 'art-claim')
    const row = el('div', 'art-claim-row')
    const group = artChoices(String(label), ['能', '不能'], choice => {
      state.can = {...state.can, [index]: 1 - choice}
      render(index)
      keepInView(feedback)
      save()
    })
    const feedback = live(el('p', 'widget-note'))
    row.append(el('span', '', String(label)), group.node)
    block.append(row, feedback)
    items.append(block)
    return {group, feedback, answer, explanation, index}
  })

  function render(fresh = -1) {
    const responses = state.can ?? {}
    let right = 0
    let answered = 0
    for (const {group, feedback, answer, explanation, index} of controls) {
      const value = responses[index]
      group.sync(value === 0 || value === 1 ? 1 - value : -1)
      feedback.textContent = ''
      for (const item of group.node.querySelectorAll('button')) tint(item,null)
      plate(feedback,null)
      if (value !== 0 && value !== 1) continue
      answered++
      if (value === answer) right++
      feedback.textContent = explanation + (value === answer ? '' : answer ? '改点“能”试试。' : '改点“不能”试试。')
      const picked = group.node.children[1-value]
      if (picked instanceof HTMLElement) tint(picked,value===answer)
      verdict(feedback,value===answer,fresh===index)
    }
    side.node.hidden = answered < claims.length
    total.textContent = answered ? '一共 4 件事，你已经判断了 ' + answered + ' 件，答对 ' + right + ' 件。' : ''
  }
  render()
  return node
}

/** @param {StockState} state @param {()=>void} save */
function closing(state, save) {
  const {node, card, side} = artFrame('茶铺关门了，卖东西的钱先给谁？', '单位为元')
  const scale = 80000
  const sale = artStepper('卖东西收到的钱', direction => {
    state.sale = bounded(state.sale, 5, 1, 8) + direction
    update()
    save()
  })
  const left = live(el('div', 'art-measure-row widget-note'))
  const meter = el('span', 'art-meter')
  const meterBar = el('span', 'art-meter-bar')
  meter.append(meterBar)
  meter.setAttribute('aria-hidden', 'true')
  const list = el('div', 'art-closing-list')
  const names = ['员工的工资', '欠的税', '欠银行和供货商的钱']
  const rows = names.map((name, index) => {
    const line = el('div', 'art-closing-row')
    const meta = el('div', 'art-measure-row')
    const label = el('span', '', name)
    label.append(el('small', 'widget-note', '，该付 ' + whole(closingClaims[index])))
    const amount = el('strong')
    const track = el('div', 'art-meter art-claim-balance')
    const bar = el('span', 'art-meter-bar')
    track.append(bar)
    track.style.width = closingClaims[index] / scale * 100 + '%'
    track.setAttribute('aria-hidden', 'true')
    meta.append(label, amount)
    line.append(meta, track)
    list.append(line)
    return {amount, bar}
  })
  const owners = live(el('div', 'art-measure-row art-final-payout'))
  const next = artAction('', () => {
    const current = bounded(state.step, 0, 0, 4)
    state.step = current === 4 ? 0 : current + 1
    update()
    keepInView(list)
    save()
  })
  const debt = live(el('p', 'art-explain'))
  card.append(sale.node, left, meter, list, debt, owners, next)

  function update() {
    const lot = bounded(state.sale, 5, 1, 8)
    const current = bounded(state.step, 0, 0, 4)
    const proceeds = lot * 10000
    const result = closingPayout(proceeds, current)
    sale.sync(yuan(proceeds), lot <= 1, lot >= 8)
    left.replaceChildren(el('span', '', current < 3 ? '手里还剩多少钱' : '这三笔付完后还剩'),
      el('strong', '', yuan(result.remaining)))
    meterBar.style.width = result.remaining / scale * 100 + '%'
    rows.forEach(({amount, bar}, index) => {
      const paid = result.paid[index]
      amount.textContent = paid === null ? '–' : whole(paid)
      bar.style.width = (paid ?? 0) / closingClaims[index] * 100 + '%'
    })
    const paidLast = result.paid[2]
    debt.hidden = paidLast === null || paidLast >= closingClaims[2]
    debt.textContent = debt.hidden ? '' : '银行和供货商只收到 ' + yuan(paidLast) +
      '，还差 ' + yuan(closingClaims[2]-paidLast) + '。钱已经用完了，股东分不到钱。'
    owners.replaceChildren(el('strong', '', '股东一共分到'), el('span', '', result.owners === null ? '–' : yuan(result.owners)))
    next.textContent = ['先付工资', '再交欠的税', '再还欠银行和供货商的钱', '看股东分到多少', '再从付工资开始'][current]
    side.update([
      {label: '卖东西一共收到', value: whole(proceeds)},
      ...names.map((label, index) => ({label, value: result.paid[index] === null ? '–' : signedWhole(-result.paid[index])})),
      {label: '每股分到', value: result.owners === null ? '–' : money(result.owners / 100, 2), total: true,
        detail: result.owners === null ? '点上面的按钮，按顺序把三笔钱付完' : whole(result.owners) + ' ÷ 100 股'}
    ])
  }

  update()
  return node
}

/** @param {number} part @param {StockState} state @param {()=>void} save */
export function stockArt(part, state, save) {
  const render = [ownership, raiseMoney, payouts, rights, closing][part - 1]
  return render ? render(state, save) : el('div')
}
