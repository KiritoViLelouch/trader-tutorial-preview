import {makeCandleChart} from './candle-chart.js'
import {compareCloses, fromTrades} from './candle-math.js'
import {el} from './dom.js'
import {svg} from './widgets.js'

/** @typedef {{price:number,shares:number}} Trade */
/** @typedef {readonly Trade[]} Tape */

const tradeCount = 4
const priceNames = {开: '开盘价', 高: '当前最高价', 低: '当前最低价'}

/** @param {Tape} trades */
function volume(trades) {
  return trades.reduce((sum, trade) => sum + trade.shares, 0)
}

/** @param {Tape} trades */
function rangeOf(trades) {
  const prices = trades.map(trade => trade.price)
  return {min: Math.min(...prices) - .5, max: Math.max(...prices) + .5}
}

/** 未收盘时画已经发生的成交，横向留着还没收到的小票的位置。
 * @param {Tape} trades */
function drawOpenTape(trades) {
  const node = el('div', 'bulletin-open-tape')
  const plot = el('div', 'bulletin-open-plot')
  plot.setAttribute('aria-hidden', 'true')
  const trail = svg('svg', {
    class: 'bulletin-trail', viewBox: '0 0 100 100', preserveAspectRatio: 'none'
  })
  plot.append(trail)
  const receipts = el('ol', 'bulletin-receipts')
  receipts.setAttribute('role', 'list')
  receipts.setAttribute('aria-label', '已收到的小票，按成交先后排列')
  const {min, max} = rangeOf(trades)
  const high = Math.max(...trades.map(trade=>trade.price))
  const points = trades.map(({price, shares}, index) => {
    const x = (index + .5) / tradeCount * 100
    const y = (max - price) / (max - min) * 100
    const name = index === 0 ? '开' : price === high ? '高' : '低'
    const mark = el('span', 'bulletin-trade-mark')
    mark.style.insetInlineStart = x + '%'
    mark.style.insetBlockStart = y + '%'
    mark.append(el('span', 'bulletin-trade-price', name + ' ' + price + ' 元'))
    plot.append(mark)

    const receipt = el('li', 'bulletin-receipt')
    receipt.append(el('span', '', '第 ' + (index + 1) + ' 笔'),
      el('span', 'bulletin-reader-text', '，' + priceNames[name] + ' ' + price + ' 元，成交 '),
      el('strong', '', shares + ' 股'))
    receipts.append(receipt)
    return x + ',' + y
  })
  trail.append(svg('polyline', {points: points.join(' '), 'vector-effect': 'non-scaling-stroke'}))
  node.append(plot, receipts)
  return node
}

/**
 * @param {Tape} trades
 * @param {{min:number,max:number}} scale
 * @param {string} caption
 * @param {number} [volumeScale]
 */
function drawClosedTape(trades, scale, caption, volumeScale) {
  const node = el('figure', 'bulletin-route')
  const bar = fromTrades(trades.map(trade => trade.price))
  if (!bar) return node

  const order = trades[1].price > trades[2].price ? '先高后低' : '先低后高'
  const title = el('figcaption', 'bulletin-route-title', caption + order)
  const chart = makeCandleChart({...scale, ticks: []})
  chart.update(bar)
  chart.node.querySelector('.candle-marks')?.setAttribute('aria-hidden', 'true')
  const labels = el('div', 'bulletin-close-prices')
  const {kind, intraday} = compareCloses(bar)
  const shape = intraday > 0 ? '，实体空心' : intraday < 0 ? '，实体实心' : ''
  chart.plot.append(el('span', 'bulletin-reader-text', '日 K 线，' + kind + shape + '。'), labels)
  /** @type {[string,number][]} */
  const prices = [['开盘', bar.open], ['最高', bar.high], ['最低', bar.low], ['收盘', bar.close]]
  for (const [name, price] of prices) {
    const label = el('span', 'bulletin-close-price', name + ' ' + price + ' 元')
    label.style.insetBlockStart = chart.position(price) + '%'
    labels.append(label)
  }

  const total = volume(trades)
  const shares = el('p', 'bulletin-route-volume', '累计 ')
  shares.dataset.shares = String(total)
  shares.append(el('strong', '', String(total)), ' 股')
  const parts = el('p', 'bulletin-route-parts')
  parts.append(el('span', 'bulletin-reader-text', '按成交先后相加，'),
    trades.map(trade => trade.shares).join('＋') + ' 股')
  node.append(title, chart.node, shares, parts)
  if (volumeScale) {
    const track = el('div', 'bulletin-volume-track')
    track.setAttribute('aria-hidden', 'true')
    for (const trade of trades) {
      const part = el('span', 'bulletin-volume-part')
      part.style.inlineSize = trade.shares / volumeScale * 100 + '%'
      track.append(part)
    }
    node.append(track)
  }
  return node
}

/**
 * @param {Tape} trades 已收到的模拟成交，按成交先后排列
 * @param {Tape} [alternative] 情景完成后的对照路线
 * @returns {HTMLElement}
 */
export function bulletinChart(trades, alternative) {
  const node = el('div', 'bulletin-chart')
  const closed = trades.length === tradeCount
  const compared = closed && alternative?.length === tradeCount
  node.dataset.trades = String(trades.length)
  node.toggleAttribute('data-compare', compared)
  const heading = el('p', 'bulletin-heading', '模拟数据')
  if (!closed) {
    const shares = volume(trades)
    const total = el('strong', 'bulletin-live-volume', '已成交 ' + shares + ' 股')
    total.dataset.shares = String(shares)
    heading.append(total)
  }
  node.append(heading)
  if (!trades.length) return node
  if (!closed) {
    node.append(drawOpenTape(trades))
    return node
  }

  const routes = el('div', 'bulletin-routes')
  if (compared) {
    const scale = rangeOf([...trades, ...alternative])
    const volumeScale = Math.max(volume(trades), volume(alternative))
    routes.append(drawClosedTape(trades, scale, '本次 · ', volumeScale),
      drawClosedTape(alternative, scale, '对照 · ', volumeScale))
  } else {
    routes.append(drawClosedTape(trades, rangeOf(trades), ''))
  }
  node.append(routes)
  return node
}
