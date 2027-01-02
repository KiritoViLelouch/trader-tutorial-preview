import {confirmTrade} from './dialog.js'
import {sessions} from './art-math.js'
import {buyQueueState, rungs} from './china-queue.js'
import {el,keepInView} from './dom.js'
import {chart, largeNumber, money, priceTag, setNumber, svg, tone} from './widgets.js'
import {priceBounds, queueFront, recoveryPercent, tradeDelta} from './art-math.js'
import {artAction, artChoices, artFrame, artSquares, artStepper, bounded, live, signedWhole, whole} from './stock-art.js'

/** @typedef {{board?:number, prev?:number, px?:number|null, explored?:boolean, buys?:number, served?:number, mine?:number|null, day?:number, entry?:number, placed?:number|null, slot?:number, listing?:number}} ChinaState */

const percent = (value, digits = 1) => money(value, digits, true) + '%'

/** @param {HTMLElement} tag @param {HTMLElement} chartBox @param {()=>number} present @param {(value:number)=>void} change @param {(value:number, offset:number)=>number} shift */
export function verticalDrag(tag, chartBox, present, change, shift) {
  let startY = 0
  let startPrice = 0
  tag.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return
    startY = event.clientY
    startPrice = present()
    tag.setPointerCapture(event.pointerId)
    event.preventDefault()
  })
  tag.addEventListener('pointermove', event => {
    if (!tag.hasPointerCapture(event.pointerId)) return
    const height = chartBox.getBoundingClientRect().height
    if (height > 0) change(shift(startPrice, (event.clientY - startY) / height))
  })
}

/** @param {ChinaState} state @param {()=>void} save */
function ruler(state, save) {
  const {node, card, main, side} = artFrame('怎么计算', '价格四舍五入到分')
  const references = [9.97, 10, 20, 36.5]
  const caps = [10, 20, 30]
  const switches = artChoices('选择普通股票的板块',
    ['沪深主板', '创业板、科创板', '北交所'], index => {
      state.board = index
      state.px = null
      state.explored = true
      render()
      save()
    }, true)
  const growth = switches.node.children[1]
  growth.replaceChildren(el('span','','创业板、'),el('span','','科创板'))
  growth.classList.add('board-names')
  const instructions = live(el('div', 'art-measure-row art-ruler-reading'))
  const hint = el('strong')
  const movement = el('strong', 'art-subnumber')
  instructions.append(hint, movement)
  const plot = el('div', 'art-ruler')
  const topBand = el('div', 'art-ruler-band art-ruler-upper')
  const lowerBand = el('div', 'art-ruler-band art-ruler-lower')
  const highLabel = el('strong')
  const lowLabel = el('strong')
  topBand.append(highLabel)
  lowerBand.append(lowLabel)
  const previous = el('div', 'art-ruler-reference widget-note')
  const marker = el('div', 'art-ruler-change')
  const flag = el('div', 'art-price-flag')
  const tag = priceTag(10)
  flag.append(tag)
  plot.append(topBand, lowerBand, previous, marker, flag)
  plot.setAttribute('role', 'img')
  const prior = artStepper('昨天的收盘价', direction => {
    state.prev = referenceIndex() + direction
    state.px = null
    state.explored = true
    render()
    save()
  })
  const price = artStepper('今天的股价', direction => choose(current() + direction * base() / 100))
  const pos = value => (50 - (value / base() - 1) * (100 / 0.75)) + '%'
  card.append(switches.node, plot, instructions, prior.node, price.node)
  card.addEventListener('click',()=>keepInView(instructions))
  main.append(el('p', 'widget-note', '模拟数据。这里只看这些板块里正常有涨跌幅限制的股票和日子。'))

  function referenceIndex() {
    return bounded(state.prev, 1, 0, references.length - 1)
  }
  function boardIndex() {
    return bounded(state.board, 0, 0, caps.length - 1)
  }
  function base() {
    return references[referenceIndex()]
  }
  function bounds() {
    return priceBounds(base(), caps[boardIndex()])
  }
  function current() {
    const {low, high} = bounds()
    return bounded(state.px, base(), low, high)
  }
  function choose(wanted) {
    const {low, high} = bounds()
    const next = bounded(Math.round(wanted * 100) / 100, base(), low, high)
    if (state.explored && next === current()) return
    state.px = next
    state.explored = true
    render()
    save()
  }

  function render() {
    const {low, high} = bounds()
    const spot = current()
    const delta = recoveryPercent(base(), spot)
    const atHigh = spot === high
    const atLow = spot === low
    const shown = state.explored === true
    switches.sync(boardIndex())
    highLabel.textContent = shown ? '涨停价 ' + money(high) + ' 元' : '涨停价是多少？'
    lowLabel.textContent = shown ? '跌停价 ' + money(low) + ' 元' : '跌停价是多少？'
    topBand.style.height = pos(high)
    lowerBand.style.insetBlockStart = pos(low)
    previous.textContent = '昨天收盘价 ' + money(base()) + ' 元'
    marker.style.insetBlockStart = pos(Math.max(base(), spot))
    marker.style.height = Math.abs(delta / 0.75) + '%'
    marker.dataset.tone = tone(delta)
    flag.style.insetBlockStart = pos(spot)
    tag.textContent = money(spot)
    movement.textContent = percent(delta)
    movement.dataset.tone = tone(delta)
    hint.textContent = atHigh ? '到顶了，今天不能更高' : atLow ? '到底了，今天不能更低' : '上下拖动价格牌试试'
    plot.setAttribute('aria-label', '昨天收盘价 ' + money(base()) + ' 元，今天的股价是 ' + money(spot) + ' 元。' +
      (shown ? highLabel.textContent + '，' + lowLabel.textContent + '。' : '按加减按钮，看看今天最高和最低能到多少元。'))
    prior.sync(money(base()), referenceIndex() === 0, referenceIndex() === references.length - 1)
    price.sync(money(spot), atLow, atHigh)
    const cap = caps[boardIndex()]
    side.update([
      {label: '涨停价', value: shown ? money(high) + ' 元' : '？',
        detail: shown ? money(base()) + ' × (1 + ' + cap + '%)' : '拖动价格牌或用加减按钮'},
      {label: '跌停价', value: shown ? money(low) + ' 元' : '？',
        detail: shown ? money(base()) + ' × (1 − ' + cap + '%)' : ''}
    ])
  }
  verticalDrag(tag, plot, current, choose, (start, offset) => start - offset * base() * 0.75)
  render()
  return node
}

/** @param {ChinaState} state @param {()=>void} save */
function buyQueue(state, save) {
  const {node, card, side} = artFrame('模拟账户', '现金里包括排队买股票时暂时不能用的钱，这里不计费用')
  const heading = live(el('div'))
  const current = largeNumber(0)
  const label = el('div', 'art-measure-row')
  const sealed = el('strong')
  label.append(current, sealed)
  heading.append(el('div', 'widget-label', '刚成交的价格'), label)
  const offers = el('div', 'art-rungs')
  const rows = rungs.map(level => {
    const line = el('div', 'art-rung')
    const text = el('span')
    const box = el('span', 'art-rung-square')
    box.setAttribute('aria-hidden', 'true')
    line.append(el('strong', '', money(level)), box, text)
    offers.append(line)
    return {text, box}
  })
  const tape = el('div', 'art-buy-wait')
  const meta = el('div', 'art-buy-tiles')
  meta.setAttribute('aria-hidden', 'true')
  const info = live(el('p', 'art-explain'))
  const controls = el('div', 'art-actions art-actions-three')
  const next = artAction('来一个买家', () => {
    state.buys = buyQueueState(state).buys + 1
    update()
    save()
  })
  const mine = artAction('我也排队', () => {
    const {buys, price, quantity, canJoin} = buyQueueState(state)
    if (!canJoin) return
    confirmTrade({side:'buy',price,quantity,pending:true,
      description:'确认后，账户会先冻结 '+whole(price * quantity)+' 元。这笔钱暂时不能用，等轮到你才会扣掉。'},() => {
      state.mine = buys - rungs.length
      state.buys = buys + 1
      update()
      save()
      keepInView(info)
    })
  }, 'secondary')
  const seller = artAction('来个卖家', () => {
    state.served = (state.served ?? 0) + 1
    update()
    save()
  }, 'secondary')
  const reset = artAction('从头再来', () => {
    state.buys = 0
    state.served = 0
    state.mine = null
    update(true)
    save()
  }, 'text')
  controls.append(next, mine, seller)
  card.append(heading, offers, tape, meta, info, controls, reset)
  card.addEventListener('click',()=>keepInView(info))

  function update(restarted = false) {
    const {eaten, queued, soldOut, here, last, cash, reserved, available, shares, price, canJoin} = buyQueueState(state)
    const isSealed = soldOut && queued > 0
    setNumber(current, last, {unit: '元'})
    current.dataset.tone = 'gain'
    sealed.textContent = isSealed ? '封住了' : ''
    rows.forEach(({text, box}, index) => {
      const offered = index < rungs.length - eaten
      text.textContent = offered ? '有人卖' : '卖完了'
      box.classList.toggle('art-rung-empty', !offered)
    })
    tape.textContent = queued ? '有 '+queued+' 人出 '+money(price)+' 元排队等着买' : '现在还没有人出 '+money(price)+' 元排队买'
    meta.replaceChildren(...Array.from({length: queued}, (_, index) =>
      el('span', index === here ? 'art-buy-tile art-buy-mine' : 'art-buy-tile', index === here ? '你' : '')))
    info.textContent = restarted ? '重新开始。你有 '+whole(available)+' 元可以用，手里有 '+shares+' 股。'
      : !soldOut ? '点「来一个买家」。买家会先买最便宜的股票。'
      : here === null && !canJoin ? '队伍满了。点「来个卖家」，让前面的人先买。'
      : here === null && state.buys===rungs.length ? '第 4 个买家刚买走最后一笔。再点一次「来一个买家」，让第 5 个人先排队。'
      : here === null ? '连涨停价的股票也卖完了。现在点「我也排队」，看看前面还有几个人。'
      : here < 0 ? '轮到你了，买到 '+shares+' 股。账户扣了 '+whole(price * shares)+' 元，还剩 '+whole(cash)+' 元。'
      : (here ? '你前面还有 '+here+' 人，还没轮到你。' : '你排在第一个。还得等下一个人来卖。')+
        '账户冻结 '+whole(reserved)+' 元，你还能用 '+whole(available)+' 元。'
    next.setAttribute('aria-disabled', String(queued >= 25))
    mine.setAttribute('aria-disabled', String(!canJoin))
    seller.setAttribute('aria-disabled', String(queued === 0))
    side.update([
      {label: '现金余额', value: whole(cash)+' 元'},
      {label: '冻结资金', value: whole(reserved)+' 元'},
      {label: '可用现金', value: whole(available)+' 元'},
      {label: '持股', value: shares ? shares+' 股 · 市值 '+whole(shares * last)+' 元' : '0 股', total: true}
    ])
  }
  update()
  return node
}

const clocks = ['9:30', '10:30', '11:30', '14:00', '15:00']
const openingSlots = [0, 1, 3]

/** @param {ChinaState} state @param {()=>void} save */
function sellQueue(state, save) {
  const {node, card, side} = artFrame('你的 500 股', '你买的时候每股 10 元，这里不算交易费用')
  const entryNote = el('div', 'widget-label', '第 1 天，你几点挂单？')
  const arrivals = artChoices('第 1 天的挂单时间', ['一开盘', '10:30', '14:00'], entry => {
    state.entry = entry
    reset()
    update()
    save()
  }, true)
  const status = live(el('div'))
  const meta = el('div', 'art-measure-row')
  const label = el('strong')
  const time = el('span', 'widget-label')
  const big = largeNumber(0)
  meta.append(label, time)
  status.append(meta, big)
  const squares = el('div', 'art-sell-queue')
  squares.setAttribute('aria-hidden', 'true')
  const note = el('p', 'widget-note art-explain')
  const action = artAction('', () => {
    const snapshot = stateOfQueue()
    if (snapshot.filled) reset()
    else if (snapshot.closed) {
      state.day = snapshot.day + 1
      state.placed = null
      state.slot = 0
    } else if (snapshot.placed !== null) state.slot = snapshot.slot + 1
    else {
      confirmTrade({side:'sell',price:snapshot.session.price,quantity:500,pending:snapshot.day < 3,
        description:'本例只在当天挂单，按报出的价格算，不计费用。'},() => {
        state.placed = snapshot.slot
        state.slot = snapshot.slot
        update()
        save()
      })
      return
    }
    update()
    save()
  })
  card.append(entryNote, arrivals.node, status, squares, note, action)
  card.addEventListener('click',()=>keepInView(status))
  card.addEventListener('tradeconfirmed',()=>keepInView(status))

  function reset() {
    state.day = 1
    state.placed = null
    state.slot = openingSlots[state.entry ?? 0]
  }

  function stateOfQueue() {
    const day = bounded(state.day, 1, 1, sessions.length)
    const session = sessions[day - 1]
    const entry = bounded(state.entry, 0, 0, 2)
    const opening = day === 1 ? openingSlots[entry] : 0
    const placed = state.placed == null ? null : bounded(state.placed, opening, opening, 4)
    const slot = placed === null ? opening : bounded(state.slot, placed, placed, 4)
    const start = placed ?? opening
    const ahead = queueFront(session.backlog[start] ?? 0, session.completed[start], session.completed[slot])
    return {day, session, entry, slot, placed, ahead, closed: day < 3 && slot === 4 && placed !== null,
      filled: day === 3 && placed !== null}
  }

  function update() {
    const {day, session, entry, slot, placed, ahead, closed, filled} = stateOfQueue()
    arrivals.sync(entry)
    time.textContent = '第 ' + day + ' 天 ' + clocks[slot]
    label.textContent = filled ? '卖掉了' : closed ? '收盘了，没卖掉'
      : day === 3 ? '今天开盘价是 '+money(session.price)+' 元，有人肯买'
      : placed !== null ? '你的卖单还在排队' : '跌停价 ' + money(session.price) + ' 元，已经有人排队卖了'
    setNumber(big, filled ? session.price : ahead, {digits: filled ? 2 : 0,
      unit: filled ? '元 / 股' : placed === null ? '万股在排队' : '万股在你前面'})
    const count = Math.ceil(ahead / 2)
    const group = artSquares(count, 26)
    for (const cell of group.cells) cell.classList.add('art-square-queued')
    if (placed !== null && !filled) {
      const self = el('span', 'art-square art-square-dark art-queue-person')
      self.append(el('span', '', '你'))
      group.node.append(self)
    }
    squares.replaceChildren(group.node)
    note.textContent = filled ? '500 股都卖掉了，收回 '+whole(session.price * 500)+' 元。'+
        '实际亏了（10 − '+money(session.price)+'）× 500 ＝ '+whole(-tradeDelta(10,session.price,500))+' 元。'
      : closed ? '这次挂单只在当天有效。第二天想卖，要重新挂单。'
      : day === 3 ? '有人愿意按每股 '+money(session.price)+' 元买下这 500 股。' : '每个小方块约是 2 万股，先挂单的人排在你前面。'
    action.textContent = filled ? '从头再来' : closed ? '再等一天'
      : placed !== null ? '再等一会儿' : '挂单试着卖 500 股'
    side.update(sessions.map(({price}, index) => {
      const visible = index + 1 < day || (index + 1 === day && (closed || filled))
      const sold = index === 2 && visible
      return {label: '第 ' + (index + 1) + ' 天', value: visible ? signedWhole(tradeDelta(10, price, 500)) + ' 元' : '–',
        tone: tone(visible ? -1 : 0), detail: visible ? (sold ? '实际卖出' : '没卖掉，按收盘价估算') + ' ' + money(price) + ' 元' : ''}
    }))
  }
  update()
  return node
}

/** @param {ChinaState} state @param {()=>void} save */
function newListing(state, save) {
  const {node, card, main, side} = artFrame('上市后的交易日', '模拟一只沪深主板新股上市')
  const closes = [10, 24, 20.4, 26.1, 19.8, 17.5, 19.25, 17.33, 17.9]
  const top = live(el('div'))
  const time = el('div', 'widget-label')
  const outcome = el('div', 'art-measure-row')
  const reading = largeNumber(0)
  const move = el('strong', 'art-subnumber')
  const rule = el('div')
  outcome.append(reading, move)
  top.append(time, outcome, rule)
  const graphic = chart('', 'art-fixed-chart art-market-chart')
  graphic.setAttribute('viewBox', '0 0 320 223')
  const next = artAction('', () => {
    const day = bounded(state.listing, 0, 0, closes.length - 1)
    state.listing = day >= closes.length - 1 ? 0 : day + 1
    render()
    save()
  })
  card.append(el('p','widget-note','这张图换了一组模拟价格，和刚才涨到 15 元的例子分开看。'),graphic,top,next)
  next.addEventListener('click',()=>keepInView(top))
  main.append(el('p', 'widget-note', '模拟数据。每根柱子从前一天的收盘价画到当天收盘价。首日以前的参考价为 10.00 元。'))

  function render() {
    const day = bounded(state.listing, 0, 0, closes.length - 1)
    const prior = closes[day - 1] ?? closes[0]
    const close = closes[day]
    const change = recoveryPercent(prior, close)
    const limits = day > 5 ? priceBounds(prior, 10) : null
    time.textContent = day ? '第 ' + day + ' 天收盘' : '上市前定的参考价'
    setNumber(reading, close, {unit: '元'})
    move.textContent = day ? percent(change) : ''
    move.dataset.tone = tone(change)
    rule.textContent = limits ? '今天每股能成交的价格是 ' + money(limits.low) + ' 至 ' + money(limits.high) + ' 元'
      : day ? '今天不设每日涨跌幅限制' : '明天开始交易'
    const x = index => 33 + (index - 1) * 36
    const y = value => 199 - (value - 6) * 7.5
    /** @type {SVGElement[]} */
    const base = [
      svg('line', {x1: 0, x2: 320, y1: 199, y2: 199, class: 'chart-zero'}),
      svg('line', {x1: x(5) + 18, x2: x(5) + 18, y1: 20, y2: 199, class: 'chart-reference'}),
      ...closes.slice(1).map((_, index) => svg('text', {x: x(index + 1), y: 219, class: 'chart-tick', 'text-anchor': 'middle'}, String(index + 1)))
    ]
    if (day > 0) {
      base.push(svg('text', {x: x(3), y: 17, 'text-anchor': 'middle', class: 'chart-tick'}, '前五天不限涨跌幅'),
        svg('text', {x: x(7), y: 17, 'text-anchor': 'middle', class: 'chart-tick'}, '第六天起有限制'))
    }
    for (let index = 1; index <= day; index++) {
      const from = closes[index - 1]
      const to = closes[index]
      const delta = recoveryPercent(from, to)
      const direction = tone(delta)
      const head = Math.min(y(from), y(to))
      const foot = Math.max(y(from), y(to))
      const bound = index > 5 ? priceBounds(from, 10) : null
      if (bound) {
        for (const edge of [bound.low, bound.high]) {
          base.push(svg('line', {x1: x(index) - 15, x2: x(index) + 15, y1: y(edge), y2: y(edge), class: 'art-emphasis-line'}))
        }
      }
      base.push(svg('rect', {
        x: x(index) - 15, y: head, width: 30, height: Math.max(2, foot - head),
        class: 'art-market-fill', 'data-tone': direction
      }))
      base.push(svg('text', {
        x: x(index), y: delta < 0 ? (bound ? y(bound.low) : foot) + 20 : (bound ? y(bound.high) : head) - 9,
        'text-anchor': 'middle', class: 'art-listing-note chart-label', 'data-tone': direction
      }, percent(delta, 0)))
    }
    graphic.replaceChildren(...base)
    graphic.setAttribute('aria-label', day ? time.textContent + ' ' + money(close) + ' 元，' + rule.textContent : '还没开始交易')
    next.textContent = day >= closes.length - 1 ? '从头再来' : '看第 ' + (day + 1) + ' 天'
    side.update([
      {label: '第几天', value: day ? '第 ' + day + ' 天' : '未上市'},
      {label: '当天价格', value: money(close) + ' 元'},
      {label: '涨跌幅', value: day ? percent(change) : '–', tone: tone(change)},
      {label: '涨停价', value: limits ? money(limits.high) + ' 元' : '–', detail: limits ? money(prior) + ' × 1.1' : ''},
      {label: '跌停价', value: limits ? money(limits.low) + ' 元' : '–', detail: limits ? money(prior) + ' × 0.9' : ''}
    ])
  }
  render()
  return node
}

/** @param {number} part @param {ChinaState} state @param {()=>void} save */
export function chinaArt(part, state, save) {
  const render = [ruler, buyQueue, sellQueue, newListing][part - 1]
  return render ? render(state, save) : el('div')
}
