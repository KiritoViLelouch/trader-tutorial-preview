import {overnightPrices, intradayPrices} from './art-math.js'
import {el, keepInView} from './dom.js'
import {chart, largeNumber, money, priceTag, setNumber, svg, tone} from './widgets.js'
import {circuitEvent, sellQueue, indexAt, luldBand, recoveryPercent, tradeDelta} from './art-math.js'
import {artAction, artChoices, artFrame, artStepper, bounded, live, signedWhole, whole} from './stock-art.js'
import {verticalDrag} from './china-art.js'

/** @typedef {{scenario?:number, hour?:number, band?:number, sec?:number, filled?:number, cancelled?:number, minutes?:number, extended?:boolean, drop?:number, late?:boolean, resumed?:boolean, trigger?:number, slept?:boolean}} UsState */

function chartOf(height) {
  const node = chart('', 'art-fixed-chart art-market-chart')
  node.setAttribute('viewBox', '0 0 320 ' + height)
  return node
}

const pathOf = (points, x, y) => points.map(([time, price], index) =>
  (index ? 'L' : 'M') + x(time) + ' ' + y(price)).join('')
const dropText = value => money(value, value % 1 === 0 ? 0 : 1, true) + '%'

const historical = [
  {name:'英伟达', date:'2025-01-27', drop:17},
  {name:'英特尔', date:'2024-08-02', drop:26}
]

function historicMarks() {
  const node = el('details', 'art-historical')
  node.append(el('summary', '', '看看真实股票一天跌了多少'))
  const rows = el('div', 'art-historical-marks')
  const sample = el('div')
  const number = el('strong')
  const fill = el('span','art-meter-bar')
  const meter = el('span','art-meter')
  const header = el('div','art-measure-row')
  header.append(el('span','','上图的模拟股票到现在跌了多少？'),number)
  meter.append(fill)
  sample.append(header,meter)
  rows.append(sample)
  for (const {name, date, drop} of historical) {
    const row = el('div')
    const head = el('div', 'art-measure-row')
    const value = el('strong', '', dropText(-drop))
    value.dataset.tone = 'loss'
    const label = el('span', '', name + ' ')
    label.append(el('small', 'widget-note', date))
    head.append(label, value)
    const track = el('span', 'art-meter')
    const bar = el('span', 'art-meter-bar')
    bar.dataset.tone = 'loss'
    bar.style.width = drop / 65 * 100 + '%'
    track.setAttribute('aria-hidden', 'true')
    track.append(bar)
    row.append(head, track)
    rows.append(row)
  }
  node.append(rows,el('p','widget-note','下面两家公司的跌幅是新闻报道给的约数。本课还没查到计算用的原始收盘价。上图的消息是编的，跟这两家公司无关。'))
  return {node,update(change) {
    node.hidden = change === 0
    number.textContent = dropText(change)
    fill.dataset.tone = number.dataset.tone = tone(change)
    fill.style.width = Math.abs(change) / 65 * 100 + '%'
  }}
}

/** @param {UsState} state @param {()=>void} save */
function intraday(state, save) {
  const {node, card, main, side} = artFrame('你手里的 20 股现在值多少？', '模拟数据：你买了 20 股')
  const holdings = el('details', 'art-holdings')
  side.node.replaceWith(holdings)
  holdings.append(el('summary', '', '看看这 20 股是怎么算的'), side.node)
  const clock = ['9:30', '10:30', '11:30', '12:30', '13:30', '14:30', '16:00']
  const choices = artChoices('换一条模拟消息再看', ['看看产品卖得不好时怎么跌', '看看新药没通过时怎么跌'], index => {
    state.scenario = index
    state.hour = 0
    update()
    save()
  }, true)
  const top = live(el('div', 'art-measure-row art-result-band'))
  const result = largeNumber(0)
  const detail = el('div', 'art-chart-snapshot')
  const time = el('div', 'widget-note')
  const quote = el('strong')
  detail.append(time, quote)
  top.append(result, detail)
  const graphic = chartOf(320)
  const next = artAction('', () => {
    const hour = bounded(state.hour, 0, 0, clock.length - 1)
    state.hour = hour >= clock.length - 1 ? 0 : hour + 1
    update()
    save()
  })
  const totals = el('div', 'art-measure-row art-explain')
  const now = el('strong', 'art-subnumber')
  totals.append(el('span', '', '开盘时，这 20 股值 1,000 美元。'), now)
  const history = historicMarks()
  card.append(choices.node, graphic, top, next, totals)
  choices.node.addEventListener('click',()=>keepInView(top))
  next.addEventListener('click',()=>keepInView(totals))
  main.append(el('p', 'widget-note', '这是模拟数据，只给出几个时点的报价。股票跌得太快，会不会暂停买卖？下一节可以试。'), history.node)

  function update() {
    const scene = bounded(state.scenario, 1, 0, 1)
    const hour = bounded(state.hour, 0, 0, clock.length - 1)
    const prices = intradayPrices[scene]
    const price = prices[hour]
    const change = Math.round(recoveryPercent(prices[0], price) * 10) / 10
    const x = index => 8 + index * (240 / 6)
    const y = value => 18 - value * 4.6
    const marks = Array.from({length: 7}, (_, index) => {
      const p = -10 * index
      return [
        svg('line', {x1: 0, x2: 254, y1: y(p), y2: y(p), class: index ? 'chart-grid' : 'chart-zero'}),
        svg('text', {x: 320, y: y(p) + 4, 'text-anchor': 'end', class: 'chart-tick'}, index ? '跌 ' + -p + '%' : '昨天收在 50 美元')
      ]
    }).flat()
    graphic.replaceChildren(...marks, svg('path', {
      d: pathOf(prices.slice(0, hour + 1).map((v, index) => [index, recoveryPercent(prices[0], v)]), x, y),
      class: 'chart-curve', 'data-tone': tone(change)
    }), svg('circle', {cx: x(hour), cy: y(change), r: 7, class: 'chart-dot', 'data-tone': tone(change)}))
    graphic.setAttribute('aria-label', '用纽约时间看这组模拟报价：' + clock[hour] + ' 价格 ' + money(price) +
      ' 美元。和昨天收盘相比，变动了 ' + dropText(change))
    choices.sync(scene)
    setNumber(result, change, {digits: change % 1 === 0 ? 0 : 1, signed: true, unit: '%'})
    time.textContent = clock[hour] + '（纽约时间）'
    quote.textContent = money(price) + ' 美元'
    now.textContent = '现在，这 20 股值 ' + whole(price * 20) + ' 美元。'
    next.textContent = hour === clock.length - 1 ? '收盘了，回到今天开盘' :
      hour === clock.length - 2 ? '走到今天收盘' : '往后看一小时'
    history.update(change)
    side.update([
      {label: '昨天收盘时一股值多少？', value: '50.00 美元'},
      {label: '现在一股值多少？', value: money(price) + ' 美元'},
      {label: '现在 20 股一共值多少？', value: whole(price * 20) + ' 美元', total: true,
        detail: money(price) + ' × 20 股'},
      {label: '手里还没卖，账上多了或少了多少？', value: signedWhole(tradeDelta(50, price, 20)) + ' 美元', tone: tone(change)}
    ])
  }
  update()
  return node
}

/** @param {UsState} state @param {()=>void} save */
function stockPause(state, save) {
  const {node, card, main, side} = artFrame('这只股票会不会先停一停？', '模拟数据，价钱用美元算')
  const choices = artChoices('试试把两条线画近一点或远一点', ['试试两条线各离平均价 5%', '试试两条线各离平均价 10%'], index => {
    state.band = index
    clear()
  }, true)
  const header = el('div', 'art-measure-row')
  const countdown = el('strong', 'art-large-text')
  const value = el('strong')
  header.append(value,countdown)
  const orders = el('ol','sell-queue')
  orders.setAttribute('aria-label','这三张卖单的要价都正好压在下面那条线上')
  const timer = el('div', 'art-timer')
  timer.setAttribute('aria-hidden', 'true')
  const message = live(el('p', 'art-explain'))
  const controls = el('div', 'art-actions')
  const advance = artAction('', () => {
    if (result().cleared || result().reopened) return clear()
    if (result().paused) state.minutes = (state.minutes ?? 0) + 1
    else state.sec = (state.sec ?? 0) + 5
    update()
  })
  const more = artAction('试试再停 5 分钟', () => {
    state.extended = true
    update()
    advance.focus({preventScroll:true})
  }, 'secondary')
  const reset = artAction('重新排上三张卖单',clear,'secondary')
  const remove = el('div','art-actions')
  function take(kind) {
    const {waiting,paused} = result()
    if (!waiting || paused) return
    if (kind === 'cancel') state.cancelled = waiting
    else state.filled = (state.filled ?? 0) + (kind === 'one' ? 1 : waiting)
    update()
    if (result().cleared) advance.focus({preventScroll:true})
  }
  remove.append(artAction('让买家买走一张卖单',() => take('one'),'secondary'),
    artAction('让买家买走全部卖单',() => take('all'),'secondary'),artAction('让卖家撤掉全部卖单',() => take('cancel'),'secondary'))
  controls.append(advance,more,reset)
  card.append(choices.node,header,orders,timer,message,remove,controls)
  card.addEventListener('click',()=>keepInView(message))
  main.append(el('p','widget-note','这是昨天收盘高于 3 美元的普通股，现在是白天正常买卖的时段。假设前 5 分钟的平均价一直是 50 美元。股票只要在标普 500 或罗素 1000 的名单上，两条线就各离平均价 5%。其他股票各离 10%。'))
  function clear() {
    Object.assign(state,{sec:0,minutes:0,filled:0,cancelled:0,extended:false})
    update()
  }
  function result() {
    return sellQueue(state.filled,state.cancelled,state.sec,state.minutes,state.extended)
  }
  function update() {
    render()
    save()
  }
  function render() {
    const band = state.band === 1 ? 1 : 0
    const width = band ? 10 : 5
    const {high,low} = luldBand(50,width)
    const {waiting,cleared,paused,reopened} = result()
    const {sec = 0,minutes = 0,filled = 0,cancelled = 0,extended = false} = state
    choices.sync(band)
    value.textContent = '下面那条线是 ' + money(low) + ' 美元'
    countdown.textContent = paused ? '已停 '+minutes+' 分钟' : '已等 '+sec+' 秒'
    orders.replaceChildren(...Array.from({length:3},(_,i) => {
      const status = i < filled ? '有人买走了' : cleared ? '卖家撤掉了' : paused ? '时间到了，还没卖掉' : '还在等人买'
      const slip = el('li', i < filled + cancelled ? 'removed' : '')
      slip.append(el('span','','卖单 ' + (i+1)),el('strong','',status))
      return slip
    }))
    const cells = paused ? (extended ? 10 : 5) : 15
    timer.style.setProperty('--art-timer-cells',String(cells))
    timer.replaceChildren(...Array.from({length:cells},(_,i) =>
      el('span',i < (paused ? minutes : sec) ? 'art-timer-used' : '')))
    const clearedOrders = [
      filled && '有人买走了 ' + filled + ' 张',
      cancelled && '卖家撤掉了 ' + cancelled + ' 张'
    ].filter(Boolean).join('，')
    message.textContent = reopened ? '这只股票停了 ' + minutes + ' 分钟，现在又能买卖了。'
      : paused ? '第 15 秒还有 ' + waiting + ' 张卖单。这只股票暂停买卖，已经停了 ' + minutes +
        ' 分钟，' + (extended ? '这次一共会停 10 分钟。' : '这次先停 5 分钟，也可能再停 5 分钟。')
      : cleared ? '第 ' + sec + ' 秒，' + clearedOrders + '。线上已经没有卖单了，这只股票可以接着买卖。'
      : '第 ' + sec + ' 秒，市场上最便宜的卖家要价是 ' + money(low) + ' 美元。线上还有 ' + waiting +
        ' 张卖单，再等 ' + (15-sec) + ' 秒。'
    advance.textContent = cleared || reopened ? '重新排上三张卖单' : paused ? '等 1 分钟再看' : '等 5 秒再看'
    remove.hidden = paused || cleared
    more.hidden = !paused || reopened || extended
    reset.hidden = cleared || reopened || !more.hidden
    side.update([
      {label:'前 5 分钟的平均价',value:'50.00 美元'},
      {label:'上面那条线，买家最多出多少？',value:money(high),detail:'50 ×（1 ＋ ' + width + '%）'},
      {label:'下面那条线，卖家最低要多少？',value:money(low),detail:'50 ×（1 − ' + width + '%）'},
      {label:paused ? '第 15 秒时，还排着几张卖单？' : '还有几张卖单压在线上？',value:waiting + ' 张',total:true}
    ])
  }
  render()
  return node
}

/** @param {UsState} state @param {()=>void} save */
function marketPause(state, save) {
  const {node, card, main, side} = artFrame('跌到哪里，整个市场会停？', '模拟数据：指数昨天收在 5,000 点')
  const levels = [7, 13, 20]
  const times = artChoices('选指数在纽约什么时候跌到这些线', ['看上午下跌', '看 15:25 以后下跌'], index => {
    state.late = index === 1
    state.drop = 0
    state.resumed = false
    update()
    save()
  }, true)
  const band = live(el('div'))
  const meta = el('div', 'art-measure-row art-result-band')
  const reading = largeNumber(0)
  const points = el('strong', 'art-subnumber')
  const treatment = el('strong')
  meta.append(reading, points)
  band.append(meta, treatment)
  const graphic = chartOf(238)
  const actions = el('div', 'art-actions')
  const toward = artAction('', () => {
    const current = bounded(state.drop, 0, 0, 20)
    if (current === 20) change(0)
    else if (waiting()) {
      state.resumed = true
      update()
      save()
    } else change(levels.find(level => level > current) ?? 20)
  })
  const increment = artAction('让指数再跌 50 点', () => change(bounded(state.drop, 0, 0, 20) + 1), 'secondary')
  actions.append(toward, increment)
  card.append(times.node, graphic, band, actions)
  card.addEventListener('click',()=>keepInView(band))
  main.append(el('p', 'widget-note', '普通交易日，指数第一次跌到 7% 或 13%，市场各停一次。纽约 15:25 以后，跌到这两个位置都不会停。指数一旦跌到 20%，当天就不再买卖。'))

  function waiting() {
    return circuitEvent(state.drop ?? 0, state.late === true) === 'pause' && !state.resumed
  }
  function change(drop) {
    state.drop = drop
    state.resumed = false
    update()
    save()
  }
  function update() {
    const drop = bounded(state.drop, 0, 0, 20)
    const late = state.late === true
    const event = circuitEvent(drop, late)
    const isPaused = waiting()
    const ruleFor = level => {
      if (level === 20) return '今天不再买卖'
      if (late) return '市场接着买卖'
      if (drop > level || (drop === level && state.resumed)) return '今天已经在这里停过'
      return drop === level ? '现在停 15 分钟' : '第一次到这里时停 15 分钟'
    }
    times.sync(Number(late))
    setNumber(reading, -drop, {digits: 0, signed: true, unit: '%'})
    points.textContent = whole(indexAt(drop)) + ' 点'
    treatment.textContent = event === 'close' ? '今天交易结束，所有股票都不能再买卖。'
      : isPaused ? '所有股票都要停 15 分钟。'
      : event === 'pause' ? '现在又能买卖了。今天要是涨回去又跌到 ' + drop + '%，也不会再停。'
      : event === 'continue' ? '指数跌到了 ' + drop + '%。时间已经过了 15:25，市场还在买卖。'
      : drop ? '市场还在买卖。' : '先从 5,000 点开始看。'
    const chartX = percent => 6 + percent * 8 + (late ? 0 : (percent > 7 ? 34 : 0) + (percent > 13 ? 34 : 0))
    const y = percent => 21 + percent * 10
    const coordinates = [[chartX(0), y(0)]]
    for (let step = 1; step <= drop; step++) {
      coordinates.push([chartX(step), y(step)])
      if (!late && (step === 7 || step === 13) && (step < drop || state.resumed)) {
        coordinates.push([chartX(step) + 34, y(step)])
      }
    }
    graphic.replaceChildren(
      svg('line', {x1: 0, x2: 320, y1: y(0), y2: y(0), class: 'chart-zero'}),
      ...levels.flatMap(level => {
        const rule = ruleFor(level)
        return [
          svg('line', {x1: 0, x2: 320, y1: y(level), y2: y(level), class: drop >= level ? 'chart-guide' : 'chart-reference'}),
          svg('text', {x: 0, y: y(level) - 7, class: 'chart-tick'}, level + '%'),
          svg('text', {x: 320, y: y(level) - 7, 'text-anchor': 'end', class: 'chart-tick'}, rule)
        ]
      }),
      svg('path', {d: pathOf(coordinates, x => x, y => y), class: 'chart-curve', 'data-tone': drop ? 'loss' : ''}),
      svg('circle', {cx: coordinates.at(-1)[0], cy: y(drop), r: 7, class: 'chart-dot', 'data-tone': drop ? 'loss' : ''})
    )
    graphic.setAttribute('aria-label', '模拟指数比昨天的收盘点数跌了 ' + drop + '%。' + treatment.textContent)
    toward.textContent = drop === 20 ? '回到模拟开始' : isPaused ? '等 15 分钟，让市场恢复买卖' : '让指数跌到 '+levels.find(level=>level>drop)+'%'
    increment.hidden = drop === 20
    increment.setAttribute('aria-disabled', String(isPaused))
    side.update([
      {label: '7%（4,650 点）', value: late ? '市场接着买卖' : ruleFor(7)},
      {label: '13%（4,350 点）', value: late ? '市场接着买卖' : ruleFor(13)},
      {label: '20%（4,000 点）', value: '今天不再买卖', total: true}
    ])
  }
  update()
  return node
}

/** @param {UsState} state @param {()=>void} save */
function overnight(state, save) {
  const {node, card, main, side} = artFrame('写好的价和真正卖出的价差多少？', '模拟数据：你买了 10 股')
  const {bought, previous, open} = overnightPrices
  const before = [[0, 51.5], [24, 52.2], [50, 51.2], [78, 50.6], [104, 50.9], [130, previous]]
  const after = [[177, open], [200, 41.8], [226, 40.2], [256, 40.6]]
  const height = 260
  const y = price => 26 + (54 - price) * 12
  const diagram = el('div', 'art-gap-chart')
  const graphic = chartOf(height)
  const flag = el('div', 'art-price-flag art-price-flag-dashed')
  const tag = priceTag(48)
  flag.append(tag)
  diagram.append(graphic, flag)
  const trigger = artStepper('开始卖的价格', direction => select(current() + direction * 0.5))
  const show = artAction('', () => {
    state.slept = !state.slept
    update()
    save()
  })
  const figures = live(el('div', 'art-two-readings'))
  const estimate = largeNumber(0)
  const actual = largeNumber(0)
  const result = el('span', 'art-subnumber')
  const foot = el('span', 'widget-note')
  const expectation = el('div')
  expectation.append(el('div', 'widget-label', '假如按写好的价卖出'), estimate)
  const observed = el('div')
  observed.append(el('div', 'widget-label', '这一夜过后，实际卖了多少？'), actual, result, foot)
  figures.append(expectation, observed)
  const quickPrices = el('div', 'art-actions')
  for (const price of [48,49,38]) {
    quickPrices.append(artAction('改成 '+price+' 美元',()=>select(price),'secondary'))
  }
  card.append(diagram, trigger.node, quickPrices, show, figures)
  show.addEventListener('click',()=>keepInView(figures))
  main.append(el('p', 'widget-note', '正常交易时间以外也有人买卖，不过人可能更少，成交价也可能更差。这个例子里，如果开盘价碰到或低过你写的卖出价，就按开盘价卖。'))

  function current() { return bounded(state.trigger, 48, 38, 49.5) }
  function select(price) {
    const next = bounded(Math.round(price * 2) / 2, 48, 38, 49.5)
    if (next === current()) return
    state.trigger = next
    state.slept = false
    update()
    save()
  }
  verticalDrag(tag, diagram, current, select, (start, offset) => start - offset * height / 12)

  function update() {
    const spot = current()
    const seen = state.slept === true
    const triggered = open<=spot
    const sold = seen && triggered
    const plannedLoss = tradeDelta(bought, spot, 10)
    const realLoss = tradeDelta(bought, open, 10)
    const context = [
      svg('rect', {x: 130, width: 47, y: 0, height: 232, class: 'art-chart-band'}),
      svg('text', {x: 0, y: 18, class: 'chart-tick'}, '昨天'),
      svg('text', {x: 153.5, y: 18, class: 'chart-tick', 'text-anchor': 'middle'}, '夜里'),
      svg('text', {x: 227, y: 18, class: 'chart-tick'}, '今天'),
      svg('line', {x1: 0, x2: 320, y1: 232, y2: 232, class: 'chart-zero'}),
      svg('text', {x: 0, y: 252, class: 'chart-tick'}, '9:30'),
      svg('text', {x: 131, y: 252, class: 'chart-tick', 'text-anchor': 'end'}, '16:00'),
      svg('text', {x: 177, y: 252, class: 'chart-tick'}, '9:30'),
      svg('path', {d: pathOf(before, x => x, y), class: 'chart-curve'}),
      svg('circle', {cx: 130, cy: y(previous), r: 5, class: 'chart-hollow'})
    ]
    if (seen) context.push(
      svg('path', {d: pathOf(after, x => x, y), class: 'chart-curve', 'data-tone': 'loss'}),
      svg('line', {x1: 153.5, x2: 153.5, y1: y(previous), y2: y(open), class: 'art-gap-marker', 'data-tone': 'loss'}),
      svg('circle', {cx: 177, cy: y(open), r: 7, class: 'chart-dot', 'data-tone': 'loss'}),
      svg('text', {x: 184, y: y(open) + 23, class: 'chart-label', 'data-tone': 'loss'}, '开盘 41.00 美元')
    )
    graphic.replaceChildren(...context)
    graphic.setAttribute('aria-label', '昨天收在 50.00 美元，你写的是跌到 ' + money(spot) + ' 美元就卖。' +
      (seen ? '今天开盘是 41.00 美元。'+(triggered?'开盘时已经到了开始卖的价格。':'开盘时还没跌到开始卖的价格。') : '今天还没开盘。'))
    flag.style.insetBlockStart = y(spot) / height * 100 + '%'
    tag.textContent = money(spot)
    trigger.sync(money(spot)+' 美元', spot <= 38, spot >= 49.5)
    trigger.node.querySelector('.widget-step:first-child').setAttribute('aria-label','把开始卖的价格降低 0.50 美元')
    trigger.node.querySelector('.widget-step:last-child').setAttribute('aria-label','把开始卖的价格提高 0.50 美元')
    for (const [i,price] of [48,49,38].entries()) quickPrices.children[i].setAttribute('aria-pressed',String(price===spot))
    show.textContent = seen ? '回到昨晚改价格' : '过一夜，看看开盘有没有卖掉'
    setNumber(estimate, plannedLoss, {unit: '美元', digits: 0, signed: true})
    estimate.dataset.tone = ''
    setNumber(actual, realLoss, {unit: '美元', digits: 0, signed: true})
    actual.hidden = !sold
    result.textContent = sold ? '' : seen ? '开盘没有卖出' : '还不知道'
    foot.textContent = sold ? '你按 41.00 美元卖出了，因为开盘已经到了开始卖的价格。' : seen ? '开盘是 41.00 美元，还没跌到 '+money(spot)+' 美元。单子没有开始卖。' : '还要过一夜，等到开盘才知道。'
    side.update([
      {label: '你买的时候，一股多少钱？', value: '52.00 美元'},
      {label: '价钱跌到哪里就开始卖？', value: money(spot) + ' 美元'},
      {label: '模拟中卖出时，一股多少钱？', value: sold ? '41.00 美元' : seen ? '还没卖出' : '还没开盘'},
      {label: '卖出之后，多了或少了多少钱？', value: sold ? signedWhole(realLoss) + ' 美元' : seen ? '还没卖出' : '还没开盘', total: true, tone: sold ? 'loss' : '',
        detail: sold ? '(41 − 52) × 10 股' : seen ? '这 10 股还在你手里。' : '要等到第二天开盘再算。'}
    ])
  }
  update()
  return node
}

/** @param {number} part @param {UsState} state @param {()=>void} save */
export function usArt(part, state, save) {
  const render = [intraday, stockPause, marketPause, overnight][part - 1]
  return render ? render(state, save) : el('div')
}
