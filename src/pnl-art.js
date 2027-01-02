import {confirmTrade} from './dialog.js'
import {dayPrices} from './art-math.js'
import {el, keepInView} from './dom.js'
import {chart, largeNumber, money, setNumber, svg} from './widgets.js'
import {recoveryPercent, returnPercent, tradeDelta} from './art-math.js'
import {artAction, artChoices, artFrame, artSquares, artStepper, bounded, live, signedWhole, whole, yuan} from './stock-art.js'

/** @typedef {{price?:number, qty?:number, day?:number, sold?:number|null, base?:number, fall?:number, recovered?:number, open?:number[]}} PnlState */

const buyPrice = 10

function profitText(value) {
  return value > 0 ? '赚 ' + yuan(value) : value < 0 ? '亏 ' + yuan(-value) : '不赚不亏'
}

/** @param {string} label @param {number} height */
function figure(label, height) {
  const graphic = chart(label, 'art-fixed-chart')
  graphic.setAttribute('viewBox', '0 0 320 ' + height)
  return graphic
}

/** @param {PnlState} state @param {()=>void} save */
function oneShare(state, save) {
  const {node, card, main, side} = artFrame('这 1 股赚了还是亏了？', '单位为元')
  const reading = live(el('strong', 'art-large-text'))
  const graphic = figure('', 246)
  const row = artStepper('卖出价', direction => set((state.price ?? 10) + direction))
  card.append(graphic, reading, row.node)
  main.append(el('p', 'widget-note', '每一条代表 1 元。点右边那一摞，或者按加减按钮，就能改卖出价。'))

  graphic.addEventListener('click', event => {
    const box = graphic.getScreenCTM()
    if (!box) return
    const point = graphic.createSVGPoint()
    point.x = event.clientX
    point.y = event.clientY
    const {x, y} = point.matrixTransform(box.inverse())
    if (x >= 165 && y >= 10 && y <= 214) set(Math.ceil((214 - y) / 14.5))
  })

  function set(price) {
    const value = bounded(Math.round(price), 10, 1, 14)
    if (value === (state.price ?? 10)) return
    state.price = value
    render()
    save()
    keepInView(reading)
  }

  function render() {
    const price = bounded(state.price, 10, 1, 14)
    const difference = tradeDelta(buyPrice, price)
    const baseline = 214
    const height = 14.5
    const equal = baseline - buyPrice * height
    const blocks = (count, x, received) => Array.from({length: count}, (_, index) => svg('rect', {
      x, y: baseline - (index + 1) * height, width: 93, height: height - 2,
      class: received && index >= price ? 'art-block-missing' :
        received && index >= buyPrice ? 'art-block-solid' : 'art-block-base'
    }))
    reading.textContent = profitText(difference)
    row.sync(yuan(price), price === 1, price === 14)
    graphic.replaceChildren(
      ...blocks(buyPrice, 20, false),
      ...blocks(Math.max(buyPrice, price), 192, true),
      svg('line', {x1: 0, x2: 320, y1: equal, y2: equal, class: 'chart-zero'}),
      svg('line', {x1: 0, x2: 320, y1: baseline + 1, y2: baseline + 1, class: 'chart-zero'}),
      svg('text', {x: 66, y: 237, 'text-anchor': 'middle'}, '买的时候付 10 元'),
      svg('text', {x: 238, y: 237, 'text-anchor': 'middle'}, '卖的时候拿 ' + price + ' 元'),
      svg('text', {x: 290, y: equal + 5 - difference * height / 2, class: 'art-chart-value'}, signedWhole(difference))
    )
    graphic.setAttribute('aria-label', '买这一股花了 10 元，卖出时拿到 ' + yuan(price) + '。' + profitText(difference) + '。')
    side.update([
      {label: '卖出时拿到的钱', value: whole(price)},
      {label: '买时花的钱', value: '−10'},
      {label: '这一股赚了或亏了多少', value: signedWhole(difference), detail: price + ' − 10', total: true}
    ])
  }
  render()
  return node
}

/** @param {PnlState} state @param {()=>void} save */
function severalShares(state, save) {
  const {node, card, main, side} = artFrame('每股赚或亏的钱，乘以你买的股数', '单位为元')
  const result = live(el('div', 'art-measure-row art-result-band'))
  const reading = largeNumber(0)
  const equation = el('span')
  const graphic = figure('', 294)
  result.append(reading, equation)
  const quantity = artStepper('股数', direction => set('qty', (state.qty ?? 1) + direction))
  const priceStep = artStepper('卖出价', direction => set('price', (state.price ?? 12) + direction))
  card.append(graphic, result, quantity.node, priceStep.node)
  main.append(el('p', 'widget-note', '每一列代表 1 股，每格是 1 元。横线是买入价 10 元。线上方的实心格是赚的钱，线下方的空心格是亏的钱。'))

  /** @param {'qty'|'price'} key @param {number} value */
  function set(key, value) {
    state[key] = value
    render()
    save()
    keepInView(result)
  }

  function render() {
    const qty = bounded(state.qty, 1, 1, 8)
    const sell = bounded(state.price, 12, 6, 15)
    const per = tradeDelta(buyPrice, sell)
    const total = tradeDelta(buyPrice, sell, qty)
    const baseline = 145
    const size = 25
    const boxes = []
    for (let col = 0; col < qty; col++) {
      for (let row = 0; row < Math.abs(per); row++) {
        boxes.push(svg('rect', {
          x: 29 + col * size, y: per > 0 ? baseline - (row + 1) * size : baseline + row * size + 1,
          width: size, height: size, class: per > 0 ? 'art-block-positive' : 'art-block-negative'
        }))
      }
    }
    setNumber(reading, total, {digits: 0, unit: '元', signed: true})
    reading.dataset.tone = ''
    equation.textContent = '(' + sell + ' − 10) × ' + qty + ' 股'
    quantity.sync(qty + ' 股', qty === 1, qty === 8)
    priceStep.sync(yuan(sell), sell === 6, sell === 15)
    graphic.replaceChildren(
      ...boxes,
      svg('line', {x1: 0, x2: 320, y1: baseline, y2: baseline, class: 'chart-zero'}),
      svg('text', {x: 0, y: baseline - 8, class: 'chart-tick'}, '10'),
      svg('text', {x: 29 + qty * size / 2, y: baseline + (per < 0 ? -8 : 20), 'text-anchor': 'middle'}, qty + ' 股'),
      svg('text', {x: 36 + qty * size, y: baseline - per * size / 2 + 4}, '每股 ' + signedWhole(per))
    )
    graphic.setAttribute('aria-label', '每股' + profitText(per) + '，' + qty + ' 股一共' + profitText(total))
    side.update([
      {label: '卖出 1 股拿到的钱', value: whole(sell)},
      {label: '买入 1 股花的钱', value: '−10'},
      {label: '卖出价减去买入价', value: signedWhole(per)},
      {label: '再乘以你买的股数', value: qty + ' 股'},
      {label: '一共赚了或亏了多少', value: signedWhole(total), total: true}
    ])
  }
  render()
  return node
}

/** @param {PnlState} state @param {()=>void} save */
function dailyHolding(state, save) {
  const {node, card, side} = artFrame('这笔买卖的盈亏，到哪天才算定下来？', '6 股，10 元一股买入')
  const figure = live(el('div'))
  const meaning = el('div', 'widget-label')
  const reading = largeNumber(0)
  const table = el('table', 'widget-ledger-table art-holding-table')
  table.setAttribute('aria-label', '每天看看股价变了多少，手里这 6 股赚了还是亏了')
  const head = table.createTHead().insertRow()
  for (const name of ['第几天', '股价（元）', '6 股盈亏（元）', '卖了吗']) {
    const cell = el('th', '', name)
    cell.scope = 'col'
    head.append(cell)
  }
  const tape = table.createTBody()
  const controls = el('div', 'art-actions')
  const next = artAction('往后看一天', () => {
    state.day = bounded(state.day, 0, 0, dayPrices.length - 1) + 1
    render()
    save()
    keepInView(figure)
  })
  const sell = artAction('今天卖掉这 6 股', () => {
    if (state.sold == null) {
      const day = state.day ?? 0
      confirmTrade({side:'sell',plainLanguage:true,price:dayPrices[day],quantity:6},() => {
        state.sold = day
        render()
        save()
        keepInView(figure)
      })
      return
    }
    state.sold = null
    state.day = 0
    render()
    save()
    keepInView(figure)
  }, 'secondary')
  const replayNote = el('p', 'widget-note')
  controls.append(next, sell)
  figure.append(meaning, reading, replayNote)
  card.append(table, figure, controls)

  function render() {
    const day = bounded(state.day, 0, 0, dayPrices.length - 1)
    const sold = Number.isInteger(state.sold) && state.sold >= 0 && state.sold <= day ? state.sold : null
    const price = dayPrices[sold ?? day]
    const value = tradeDelta(buyPrice, price, 6)
    reading.classList.toggle('art-outlined-number', value < 0)
    setNumber(reading, value, {digits: 0, unit: '元', signed: true})
    reading.dataset.tone = ''
    meaning.textContent = sold === null ? '还没卖。按今天的股价算，你的盈亏是' : '你已卖掉这 6 股，后来的涨跌不影响这笔盈亏'
    replayNote.hidden = sold === null || sold + 2 < dayPrices.length
    replayNote.textContent = replayNote.hidden ? '' : '卖出后，图里剩下的日子不够两天。点「回到买入那天」，试试在第 4 天或更早卖掉。'
    tape.replaceChildren(...dayPrices.map((quotation, index) => {
      const entry = el('tr')
      const date = el('th', '', '第 ' + (index + 1) + ' 天')
      date.scope = 'row'
      if (index === day) entry.classList.add('art-current-row')
      const hasSold = sold !== null && index >= sold
      const status = hasSold ? (index === sold ? '卖掉了' : '盈亏不再变') : index ? '还没卖' : '买入'
      const change = tradeDelta(buyPrice, hasSold ? price : quotation, 6)
      entry.append(date, el('td', '', index <= day ? money(quotation) : '–'),
        el('td', '', index <= day ? signedWhole(change) : '–'),
        el('td', '', index <= day ? status : '–'))
      return entry
    }))
    next.textContent = day + 1 >= dayPrices.length ? '已经看到最后一天了' : '往后看一天'
    next.setAttribute('aria-disabled', String(day + 1 >= dayPrices.length))
    sell.textContent = sold === null ? '今天卖掉这 6 股' : '回到买入那天'
    side.update([
      {label: '买 6 股花了多少钱', value: '60 元'},
      {label: sold === null ? '这 6 股现在值' : '卖掉 6 股拿回的钱', value: yuan(price * 6), detail: yuan(price) + ' × 6 股'},
      {label: sold === null ? '按今天的价钱算，赚或亏了多少' : '卖掉以后，实际赚或亏了多少', value: signedWhole(value) + ' 元', total: true}
    ])
  }
  render()
  return node
}

/** @param {PnlState} state @param {()=>void} save */
function percentReturn(state, save) {
  const {node, card, side} = artFrame('同样赚 20 元，占本钱的百分之几？')
  const principals = [50, 100, 200, 500, 1000]
  const choices = artChoices('选一选，买入时花了多少钱', principals.map(whole), index => {
    state.base = principals[index]
    render()
    save()
    keepInView(sum)
  })
  const square = artSquares(100, 20)
  const note = el('p', 'art-explain')
  const sum = live(el('div', 'art-measure-row'))
  const reading = largeNumber(0)
  sum.append(el('span', '', '赚的 20 元占本钱的'), reading)
  card.append(el('div', 'widget-label', '当初你花了多少元？'), choices.node, sum, square.node, note)
  square.node.classList.add('art-return-grid')
  square.node.setAttribute('aria-hidden', 'true')

  function render() {
    const principal = principals.includes(state.base) ? state.base : 100
    const result = returnPercent(20, principal)
    choices.sync(principals.indexOf(principal))
    square.cells.forEach((cell, index) => cell.classList.toggle('art-square-dark', index < result))
    note.textContent = yuan(principal) + '是你的本钱。把它分成 100 格，每格 ' + money(principal / 100, principal === 50 ? 1 : 0) + ' 元。'
    setNumber(reading, result, {digits: 0, unit: '%'})
    side.update([
      {label: '赚的钱', value: '20 元'},
      {label: '买时花的钱', value: yuan(principal)},
      {label: '赚的钱占本钱的百分之几', value: result + '%', detail: '20 ÷ ' + whole(principal) + ' × 100%', total: true}
    ])
  }
  render()
  return node
}

/** @param {PnlState} state @param {()=>void} save */
function climbBack(state, save) {
  const {node, main, card, side} = artFrame('涨回 100 元', '原来是 100 元')
  const levels = [10, 20, 50, 80]
  const choices = artChoices('选一个跌幅', levels.map(value => value + '%'), index => {
    state.fall = levels[index]
    state.recovered = 100 - state.fall
    render()
    save()
    keepInView(summary)
  })
  const reading = largeNumber(0)
  const caption = live(el('div'))
  const span = el('span')
  const feedback = el('strong')
  feedback.classList.add('art-feedback')
  caption.append(span, feedback)
  const summary = el('div', 'art-measure-row art-recovery-summary')
  summary.append(caption, reading)
  const visual = el('div', 'art-recovery-track')
  const left = el('span', 'art-recovery-start')
  const gained = el('span', 'art-recovery-gain')
  const target = el('span', 'art-recovery-target')
  const accessible = el('input', 'art-recovery-input')
  accessible.type = 'range'
  accessible.max = '110'
  accessible.step = '0.5'
  accessible.setAttribute('aria-label', '调整股价，看看回到 100 元要涨百分之几')
  accessible.addEventListener('input', () => {
    state.recovered = accessible.valueAsNumber
    render()
    save()
  })
  accessible.addEventListener('change',()=>keepInView(summary))
  visual.append(left, gained, target, accessible)
  const ticks = el('div', 'art-recovery-ticks widget-note')
  ticks.append(el('span', '', '0'), el('span', '', '100 元'))
  const same = artAction('', () => {
    const fall = currentFall()
    state.recovered = (10000 - fall * fall) / 100
    render()
    save()
    keepInView(summary)
  }, 'secondary')
  const back = artAction('涨回 100 元', () => {
    state.recovered = 100
    render()
    save()
    keepInView(summary)
  }, 'secondary')
  const shortcuts = el('div','art-actions')
  shortcuts.append(same,back)
  card.append(el('div', 'widget-label', '选一个跌幅'), choices.node, summary, visual, ticks, shortcuts)
  const revealList = el('div', 'art-reveal-list')
  revealList.append(el('strong', '', '点开一行，看看跌了这么多以后，要涨多少才能回本。'))
  const headers = el('div', 'art-reveal-tabs widget-note')
  headers.append(el('span', '', '先跌了'), el('span', '', '再涨多少能回本'))
  revealList.append(headers)
  // 左右两列共用长度比例。最大的一条是跌去 90% 后要涨的 900%。
  const falls = [...levels,90]
  const longest = recoveryPercent(100 - Math.max(...falls),100)
  const length = percent => percent / longest * 43 + 'cqi'
  const rows = falls.map(fall => {
    const value = recoveryPercent(100 - fall, 100)
    const row = artAction('', () => {
      const open = new Set(state.open ?? [])
      if (open.has(fall)) open.delete(fall)
      else open.add(fall)
      state.open = [...open]
      render()
      save()
    }, 'secondary')
    row.className = 'art-reveal-row'
    const compare = el('span', 'art-reveal-loss')
    const leftLabel = el('strong', '', fall + '%')
    const lossBar = el('span', 'art-loss-bar')
    lossBar.style.width = length(fall)
    compare.append(leftLabel, lossBar)
    const rise = el('span', 'art-reveal-rise')
    const riseBar = el('span', 'art-rise-bar')
    riseBar.style.width = length(value)
    const reveal = el('strong')
    rise.append(reveal, riseBar)
    row.append(compare, rise)
    revealList.append(row)
    return {fall, value, row, reveal, riseBar}
  })
  main.append(revealList)

  function currentFall() {
    return levels.includes(state.fall) ? state.fall : 50
  }

  function render() {
    const fall = currentFall()
    const rest = 100 - fall
    const now = bounded(state.recovered, rest, rest, 110)
    const change = recoveryPercent(rest, now)
    choices.sync(levels.indexOf(fall))
    span.textContent = '从 ' + yuan(rest) + '涨到 ' + money(now, Number.isInteger(now) ? 0 : 1) + ' 元'
    feedback.textContent = now >= 100 ? (now === 100 ? '回到 100 元了' : '超过 100 元了') :
      '回到 100 元还差 ' + money(100 - now, Number.isInteger(now) ? 0 : 1) + ' 元'
    setNumber(reading, change, {unit: '%', digits: Number.isInteger(change) ? 0 : 1})
    left.style.width = rest / 110 * 100 + '%'
    gained.style.width = now / 110 * 100 + '%'
    visual.style.setProperty('--art-recovery-start', rest / 110 * 100 + '%')
    accessible.min = String(rest)
    accessible.value = String(now)
    accessible.setAttribute('aria-valuetext', now + ' 元')
    same.textContent = '只涨 ' + fall + '% 试试'
    for (const {fall: loss, value, row, reveal, riseBar} of rows) {
      const open = Array.isArray(state.open) && state.open.includes(loss)
      const result = money(value, Number.isInteger(value) ? 0 : 1) + '%'
      row.setAttribute('aria-expanded', String(open))
      row.setAttribute('aria-label', '跌 ' + loss + '%，' + (open ? '要涨 ' + result : '点开看涨回原价需要涨多少'))
      reveal.textContent = open ? result : '点开看'
      riseBar.hidden = !open
    }
    side.update([
      {label: '先跌 ' + fall + '% 后剩下', value: yuan(rest)},
      {label: '从跌完的价格算，离 100 元差多少', value: yuan(100 - rest)},
      {label: '股价要涨百分之几才能回到 100 元', value: state.recovered == null ? '–' : money(recoveryPercent(rest, 100), rest === 90 ? 1 : 0) + '%',
        detail: state.recovered == null ? '拖动滑块，或点“涨回 100 元”看看' : '(' + (100 - rest) + ' ÷ ' + rest + ') × 100%', total: true}
    ])
  }
  render()
  return node
}

/** @param {number} part @param {PnlState} state @param {()=>void} save */
export function pnlArt(part, state, save) {
  const render = [oneShare, severalShares, dailyHolding, percentReturn, climbBack][part - 1]
  return render ? render(state, save) : el('div')
}
