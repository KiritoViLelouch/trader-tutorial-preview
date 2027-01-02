import {confirmTrade} from './dialog.js'
import {button, el, keepInView} from './dom.js'
import {chart, money, svg, tone} from './widgets.js'
import {db} from './store.js'
import {move, raceFrame, receipt, sell} from './race.js'

/** @typedef {ReturnType<typeof raceFrame>['A']} RaceQuote */

const positions = [4, 26.5, 49, 71.5, 94]
const percent = value => value + '%'
const level = price => percent(19 + (21 - price) * 10.8)
const direction = change => money(change, Number.isInteger(change) ? 0 : 1, true) + '%'

function marketLine(plot, market, quote, step) {
  const {path, change, soldAt, soldStep} = quote
  /** @type {SVGElement[]} */
  const graph = [
    svg('line', {x1: 0, x2: '100%', y1: level(20), y2: level(20), class: 'chart-reference'}),
    svg('text', {x: '100%', dx: -6, y: level(20), dy: -7, class: 'chart-tick chart-label', 'text-anchor': 'end'}, '买入价 20')
  ]
  if (market === 'A' && step >= 4) {
    graph.push(
      svg('line', {x1: 0, x2: '70%', y1: level(18), y2: level(18), class: 'race-limit-line'}),
      svg('text', {x: 6, y: level(18), dy: 22, class: 'chart-label'}, '首日跌停 18')
    )
  }
  for (let index = 1; index < path.length; index++) {
    graph.push(svg('line', {
      x1: percent(positions[index - 1]), x2: percent(positions[index]),
      y1: level(path[index - 1]), y2: level(path[index]), class: 'chart-curve', 'data-tone': tone(change)
    }))
  }
  if (path.length) {
    graph.push(svg('circle', {
      cx: percent(positions[path.length - 1]), cy: level(path.at(-1)), r: 6,
      class: 'chart-dot', 'data-tone': tone(change)
    }))
  }
  if (soldAt !== null) {
    const key = soldStep - 2
    graph.push(svg('rect', {
      x: percent(positions[key]), y: level(soldAt), width: 10, height: 10, class: 'race-sale-mark'
    }))
  }
  plot.replaceChildren(...graph)
  const chartName = market === 'A' ? 'A 股' : '美股'
  const marketPath = path.length ? '报价依次为 ' + path.map(price => money(price)).join('、') + '。' : '还没有展开报价。'
  const receipt = soldAt === null ? '' : '本次模拟在 ' + money(soldAt) + ' 卖出。'
  const limit = market==='A' && step>=4 ? '首日跌停价 18 元。' : ''
  plot.setAttribute('aria-label', chartName + '模拟走势。' + marketPath + limit + receipt)
}

/**
 * @param {Parameters<typeof raceFrame>[0]} state
 * @param {()=>void} save
 * @param {()=>void} update
 */
export function raceArt(state, save, update) {
  const card = el('div', 'widget-card race-card')
  const progress = el('div', 'race-progress')
  progress.setAttribute('role', 'group')
  progress.setAttribute('aria-label', '模拟进度')
  const markers = Array.from({length: 7}, (_, index) => {
    const marker = button('', () => {
      move(state, index)
      changed()
    }, 'race-marker')
    marker.setAttribute('aria-label', '到第 ' + (index + 1) + ' 步')
    return marker
  })
  progress.append(...markers)
  const timeframe = el('div', 'race-toolbar')
  const stamp = el('strong')
  stamp.setAttribute('aria-live', 'polite')
  const next = button('', () => {
    const {step} = raceFrame(state)
    function advance() {
      move(state, step >= 6 ? 0 : step + 1)
      changed()
    }
    if (step !== 1) return advance()
    confirmTrade({side:'buy',quantity:100,price:raceFrame(state).A.price,name:'A 股和美股',
      fee:state.fee ?? 5,both:true,description:'两边各买 100 股。A 股用元，美股用美元。'},advance)
  }, 'race-advance')
  timeframe.append(stamp, next)
  const comparison = el('div', 'race-comparison')

  /** @param {'A'|'U'} market @param {string} title @param {string} unit */
  function panel(market, title, unit) {
    const node = el('section', 'race-panel')
    node.dataset.market = market === 'A' ? 'cn' : 'us'
    node.dataset.palette = db.palette === 'cn' || db.palette === 'us'
      ? db.palette : market === 'A' ? 'cn' : 'us'
    node.setAttribute('aria-label', title)
    const heading = el('div', 'race-panel-title')
    heading.append(el('h3', '', title), el('span', 'widget-note', unit))
    const price = el('div', 'race-price')
    const change = el('strong', 'race-change')
    const plot = chart('', 'race-plot')
    const sellLabel = market === 'A' ? '卖掉 A 股' : '卖掉美股'
    const sellButton = button(sellLabel, () => {
      if (sellButton.getAttribute('aria-disabled') === 'true') return
      function attempt() {
        sell(state, market)
        changed()
        keepInView(feedback)
      }
      const moment = raceFrame(state)
      if (moment.step < (market === 'A' ? 5 : 2)) {
        attempt()
        return
      }
      const {price} = moment[market]
      const costs = receipt(market,price,state.fee)
      const pending = market === 'A' && moment.step < 6
      confirmTrade({side:'sell',quantity:100,price,name:title,unit:market === 'A' ? '元' : '美元',
        fee:costs.fee+costs.tax,pending,description:pending ? '按成交估算。未成交不收费用。' :
          costs.tax ? '本次费用含印花税 ' + money(costs.tax) + ' 元。' : '本次费用为卖出手续费。'},attempt)
    }, 'race-sell')
    const feedback = el('p', 'widget-note race-feedback')
    feedback.setAttribute('aria-live', 'polite')
    feedback.setAttribute('aria-atomic', 'true')
    node.append(heading, price, change, plot, sellButton, feedback)
    comparison.append(node)

    /** @param {RaceQuote} quote @param {number} step */
    function sync(quote, step) {
      price.textContent = money(quote.price)
      change.textContent = '比起点 ' + direction(quote.change)
      price.dataset.tone = change.dataset.tone = tone(quote.change)
      sellButton.textContent = quote.soldAt === null ? sellLabel : '卖在 ' + money(quote.soldAt)
      sellButton.setAttribute('aria-disabled', String(quote.soldAt !== null))
      sellButton.setAttribute('aria-label', quote.soldAt === null ? sellLabel : title + '卖在 ' + money(quote.soldAt))
      feedback.textContent = quote.message
      marketLine(plot, market, quote, step)
    }
    return sync
  }
  const syncA = panel('A', 'A 股', '人民币')
  const syncU = panel('U', '美股', '美元')
  card.append(progress, timeframe, comparison)

  function render() {
    const {step, when, action, A, U} = raceFrame(state)
    stamp.textContent = when
    next.textContent = action
    markers.forEach((marker, index) => {
      marker.classList.toggle('race-marker-reached', index <= step)
      if (index === step) marker.setAttribute('aria-current', 'step')
      else marker.removeAttribute('aria-current')
    })
    syncA(A, step)
    syncU(U, step)
  }

  function changed() {
    render()
    save()
    update()
  }

  render()
  return card
}
