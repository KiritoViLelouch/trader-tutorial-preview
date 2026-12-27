import {el} from './dom.js'
import {chart, largeNumber, money, priceTag, setNumber, svg, tone} from './widgets.js'
import {circuitEvent, quoteClock, indexAt, luldBand, recoveryPercent, tradeDelta} from './art-math.js'
import {artAction, artChoices, artFrame, artStepper, bounded, live, signedWhole, whole} from './stock-art.js'
import {verticalDrag} from './china-art.js'

/** @typedef {{scenario?:number, hour?:number, band?:number, sec?:number, status?:'stop'|'back'|null, minutes?:number, drop?:number, late?:boolean, resumed?:boolean, trigger?:number, slept?:boolean}} UsState */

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
  const node = el('section', 'art-historical')
  node.append(el('strong', '', '一天跌了多少？'))
  const rows = el('div', 'art-historical-marks')
  const sample = el('div')
  const number = el('strong')
  const fill = el('span','art-meter-bar')
  const meter = el('span','art-meter')
  const header = el('div','art-measure-row')
  header.append(el('span','','上图模拟，走到现在'),number)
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
  node.append(rows,el('p','widget-note','下面两行是历史单日跌幅的约数。只为比较幅度，两家公司与上图的虚构消息无关。'))
  return {node,update(change) {
    node.hidden = change === 0
    number.textContent = dropText(change)
    fill.dataset.tone = number.dataset.tone = tone(change)
    fill.style.width = Math.abs(change) / 65 * 100 + '%'
  }}
}

/** @param {UsState} state @param {()=>void} save */
function intraday(state, save) {
  const {node, card, main, side} = artFrame('同一批股票值多少', '模拟持有 20 股')
  const markets = [[50, 49, 47.5, 45.8, 43.6, 42, 41], [50, 38, 27, 22, 20, 19.4, 19]]
  const clock = ['9:30', '10:30', '11:30', '12:30', '13:30', '14:30', '16:00']
  const choices = artChoices('选择模拟公司的消息', ['东西卖得不好', '新药没通过'], index => {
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
  totals.append(el('span', '', '20 股，开盘时值 1,000 美元'), now)
  const history = historicMarks()
  card.append(choices.node, top, graphic, next, totals)
  main.append(el('p', 'widget-note', '模拟数据。只展示几个报价，快跌时可能出现的盘中暂停在下一节演示。'), history.node)

  function update() {
    const scene = bounded(state.scenario, 1, 0, 1)
    const hour = bounded(state.hour, 0, 0, clock.length - 1)
    const prices = markets[scene]
    const price = prices[hour]
    const change = Math.round(recoveryPercent(prices[0], price) * 10) / 10
    const x = index => 8 + index * (240 / 6)
    const y = value => 18 - value * 4.6
    const marks = Array.from({length: 7}, (_, index) => {
      const p = -10 * index
      return [
        svg('line', {x1: 0, x2: 254, y1: y(p), y2: y(p), class: index ? 'chart-grid' : 'chart-zero'}),
        svg('text', {x: 320, y: y(p) + 4, 'text-anchor': 'end', class: 'chart-tick'}, index ? '跌 ' + -p + '%' : '昨收 50')
      ]
    }).flat()
    graphic.replaceChildren(...marks, svg('path', {
      d: pathOf(prices.slice(0, hour + 1).map((v, index) => [index, recoveryPercent(prices[0], v)]), x, y),
      class: 'chart-curve', 'data-tone': tone(change)
    }), svg('circle', {cx: x(hour), cy: y(change), r: 7, class: 'chart-dot', 'data-tone': tone(change)}))
    graphic.setAttribute('aria-label', '模拟行情，美东时间 ' + clock[hour] + ' 价格 ' + money(price) +
      ' 美元，较昨收变动 ' + dropText(change))
    choices.sync(scene)
    setNumber(result, change, {digits: change % 1 === 0 ? 0 : 1, signed: true, unit: '%'})
    time.textContent = clock[hour] + '（美东）'
    quote.textContent = money(price) + ' 美元'
    now.textContent = '现在 ' + whole(price * 20) + ' 美元'
    next.textContent = hour === clock.length - 1 ? '收盘了，从头再来' :
      hour === clock.length - 2 ? '看看收盘价' : '再过一小时'
    history.update(change)
    side.update([
      {label: '昨天收盘', value: '50.00 美元'},
      {label: '现在一股', value: money(price) + ' 美元'},
      {label: '现在共值', value: whole(price * 20) + ' 美元', total: true,
        detail: money(price) + ' × 20 股'},
      {label: '账面盈亏', value: signedWhole(tradeDelta(50, price, 20)) + ' 美元', tone: tone(change)}
    ])
  }
  update()
  return node
}

/** @param {UsState} state @param {()=>void} save */
function stockPause(state, save) {
  const {node, card, main, side} = artFrame('暂停的是这只股票', '教学模拟')
  const choices = artChoices('选择价格范围', ['示例一，上下 5%', '示例二，上下 10%'], index => {
    state.band = index
    clear()
    render()
    save()
  }, true)
  const header = live(el('div', 'art-measure-row art-result-band'))
  const countdown = el('strong', 'art-large-text')
  const value = el('strong', 'art-subnumber')
  header.append(countdown, value)
  const graphic = chartOf(190)
  const timer = el('div', 'art-timer')
  timer.setAttribute('aria-hidden', 'true')
  const message = el('p', 'art-explain')
  const controls = el('div', 'art-actions')
  const advance = artAction('', () => {
    const pause = state.status === 'stop'
    if (state.status === 'back' || (pause && (state.minutes ?? 0) >= 5)) clear()
    else if (pause) state.minutes = (state.minutes ?? 0) + 1
    else {
      state.sec = Math.min(15, (state.sec ?? 0) + 5)
      if (state.sec === 15) state.status = 'stop'
    }
    render()
    save()
  })
  const inject = artAction('有买家提高报价', () => {
    state.status = 'back'
    render()
    save()
  }, 'secondary')
  controls.append(advance, inject)
  card.append(choices.node, header, graphic, timer, message, controls)
  main.append(el('p', 'widget-note', '美国市场有两份常用的股票名单，叫标普 500 和罗素 1000。这里只看股价高于 3 美元的股票。在其中任一份名单里的，上下各 5%。其余上下各 10%。图里前 5 分钟的平均价固定为 50 美元。'))

  function clear() {
    state.sec = 0
    state.minutes = 0
    state.status = null
  }

  function render() {
    const band = state.band === 1 ? 1 : 0
    const width = band ? 10 : 5
    const {high, low} = luldBand(50, width)
    const paused = state.status === 'stop'
    const back = state.status === 'back'
    const seconds = bounded(state.sec, 0, 0, 15)
    const minutes = bounded(state.minutes, 0, 0, 5)
    const reopened = paused && minutes === 5
    const point = back ? low + 1.4 : low
    const screenY = price => 78 - (price - 50) * 10.5
    const chartPoints = [[0, 50], [26, 50.7], [49, 49.6], [73, 50.3], [120, low], [120 + seconds * 8, low]]
    if (back) chartPoints.push([146 + seconds * 8, point])
    choices.sync(band)
    countdown.textContent = quoteClock(seconds,back,minutes)
    value.textContent = money(point) + ' 美元'
    graphic.replaceChildren(
      svg('rect', {x: 0, width: 320, y: screenY(high), height: screenY(low) - screenY(high), class: 'art-chart-band'}),
      svg('line', {x1: 0, x2: 320, y1: screenY(high), y2: screenY(high), class: 'art-emphasis-line'}),
      svg('line', {x1: 0, x2: 320, y1: screenY(low), y2: screenY(low), class: 'art-emphasis-line'}),
      svg('text', {x: 0, y: screenY(high) - 8}, '上边 ' + money(high)),
      svg('text', {x: 0, y: screenY(low) + 18}, '下边 ' + money(low)),
      svg('path', {d: pathOf(chartPoints, x => x, screenY), class: 'chart-curve', 'data-tone': 'loss'}),
      svg('circle', {cx: chartPoints.at(-1)[0], cy: screenY(point), r: 7, class: 'chart-dot', 'data-tone': 'loss'})
    )
    graphic.setAttribute('aria-label', '模拟价格范围 ' + money(low) + ' 到 ' + money(high) +
      ' 美元。当前 ' + money(point) + ' 美元。' + countdown.textContent)
    const cells = paused ? 5 : 15
    timer.style.setProperty('--art-timer-cells', String(cells))
    timer.replaceChildren(...Array.from({length: cells}, (_, index) =>
      el('span', index < (paused ? minutes : seconds) ? 'art-timer-used' : '')))
    message.textContent = reopened ? '过了 5 分钟，模拟进入重新报价。'
      : paused ? '过了 ' + minutes + ' 分钟。暂停期间，这只股票暂时买卖不了。'
      : back ? '报价在 15 秒内回到范围里，这次没有触发暂停。'
      : '报价到了下边。还有 ' + (15 - seconds) + ' 秒可以回到范围里。'
    advance.textContent = back || reopened ? '从头再来' : paused ? '过 1 分钟' : '过 5 秒'
    inject.hidden = paused || back
    side.update([
      {label: '参考价', value: '50.00 美元', detail: '前 5 分钟的平均价'},
      {label: '允许的价格区间', value: money(low) + ' 至 ' + money(high), detail: '50 ×（1 ± ' + width + '%）'},
      {label: '现在怎样', value: countdown.textContent, total: true}
    ])
  }
  render()
  return node
}

/** @param {UsState} state @param {()=>void} save */
function marketPause(state, save) {
  const {node, card, main, side} = artFrame('三档暂停规则', '模拟指数昨收 5,000 点')
  const levels = [7, 13, 20]
  const times = artChoices('选择触及跌幅的美东时间', ['上午', '15:25 起'], index => {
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
  const increment = artAction('再跌 50 点', () => change(bounded(state.drop, 0, 0, 20) + 1), 'secondary')
  actions.append(toward, increment)
  card.append(times.node, band, graphic, actions)
  main.append(el('p', 'widget-note', '这里只演示美国市场在常规交易日的全市场规则。7% 和 13% 看美东 15:25 这个分界，20% 在当天任何时候都会触发当天停市。'))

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
    times.sync(Number(late))
    setNumber(reading, -drop, {digits: 0, signed: true, unit: '%'})
    points.textContent = whole(indexAt(drop)) + ' 点'
    treatment.textContent = event === 'close' ? '当天收市，股票市场停止交易'
      : isPaused ? '全市场暂停 15 分钟'
      : event === 'pause' ? '15 分钟过去了，恢复交易'
      : event === 'continue' ? '触及 ' + drop + '%，这一档不停'
      : drop ? '仍在交易' : '开盘，5,000 点'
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
        const rule = level === 20 ? '当天收市' : late ? '不停' : '停 15 分钟'
        return [
          svg('line', {x1: 0, x2: 320, y1: y(level), y2: y(level), class: drop >= level ? 'chart-guide' : 'chart-reference'}),
          svg('text', {x: 0, y: y(level) - 7, class: 'chart-tick'}, level + '%'),
          svg('text', {x: 320, y: y(level) - 7, 'text-anchor': 'end', class: 'chart-tick'}, rule)
        ]
      }),
      svg('path', {d: pathOf(coordinates, x => x, y => y), class: 'chart-curve', 'data-tone': drop ? 'loss' : ''}),
      svg('circle', {cx: coordinates.at(-1)[0], cy: y(drop), r: 7, class: 'chart-dot', 'data-tone': drop ? 'loss' : ''})
    )
    graphic.setAttribute('aria-label', '模拟指数较昨收跌 ' + drop + '%。' + treatment.textContent)
    toward.textContent = drop === 20 ? '从头再来' : isPaused ? '过 15 分钟' : '跌到下一档'
    increment.hidden = drop === 20
    increment.setAttribute('aria-disabled', String(isPaused))
    side.update([
      {label: '7%（4,650 点）', value: late ? '照常交易' : '停 15 分钟'},
      {label: '13%（4,350 点）', value: late ? '照常交易' : '停 15 分钟'},
      {label: '20%（4,000 点）', value: '当天收市', total: true}
    ])
  }
  update()
  return node
}

/** @param {UsState} state @param {()=>void} save */
function overnight(state, save) {
  const {node, card, main, side} = artFrame('计划价和实际卖价', '模拟持有 10 股')
  const bought = 52
  const previous = 50
  const open = 41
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
  const trigger = artStepper('跌到这里开始卖', direction => select(current() + direction * 0.5))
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
  expectation.append(el('div', 'widget-label', '按计划价估算'), estimate)
  const observed = el('div')
  observed.append(el('div', 'widget-label', '按模拟成交价'), actual, result, foot)
  figures.append(expectation, observed)
  card.append(diagram, trigger.node, show, figures)
  main.append(el('p', 'widget-note', '常规时段之外也有人买卖，但买卖的人可能较少，价格也可能更差。图里假设条件满足后按开盘价卖出。'))

  function current() { return bounded(state.trigger, 48, 44, 49.5) }
  function select(price) {
    const next = bounded(Math.round(price * 2) / 2, 48, 44, 49.5)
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
      svg('text', {x: 184, y: y(open) + 23, class: 'chart-label', 'data-tone': 'loss'}, '开盘 41.00')
    )
    graphic.replaceChildren(...context)
    graphic.setAttribute('aria-label', '昨天收在 50.00 美元，触发价 ' + money(spot) + ' 美元。' +
      (seen ? '今天开盘是 41.00 美元，低过触发价。' : '今天尚未开盘。'))
    flag.style.insetBlockStart = y(spot) / height * 100 + '%'
    tag.textContent = money(spot)
    trigger.sync(money(spot), spot <= 44, spot >= 49.5)
    show.textContent = seen ? '回到昨晚' : '过一夜，看开盘'
    setNumber(estimate, plannedLoss, {unit: '美元', digits: 0, signed: true})
    estimate.dataset.tone = ''
    setNumber(actual, realLoss, {unit: '美元', digits: 0, signed: true})
    actual.hidden = !seen
    result.textContent = seen ? '' : '？'
    foot.textContent = seen ? '模拟卖在 41.00 美元' : '明早开盘之后才知道'
    side.update([
      {label: '买入价', value: '52.00 美元'},
      {label: '计划开始卖的价', value: money(spot) + ' 美元'},
      {label: '模拟成交价', value: seen ? '41.00 美元' : '–'},
      {label: '卖出后盈亏', value: seen ? signedWhole(realLoss) + ' 美元' : '–', total: true, tone: seen ? 'loss' : '',
        detail: seen ? '(41 − 52) × 10 股' : '次日开盘后才计算'}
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
