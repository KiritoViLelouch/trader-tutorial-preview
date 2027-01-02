import {el} from './dom.js'
import {svg} from './widgets.js'

const stocks = [
  {
    open: 10, close: 11, low: null, yesterday: null,
    closeName: '收盘、最高', note: '最低价未给出。成交量是平常的 3 倍。'
  },
  {
    open: 10, close: 10.1, low: 8.5, yesterday: null,
    closeName: '收盘', note: '最高价未给出。'
  },
  {
    open: 11.5, close: 10.6, low: null, yesterday: 10,
    closeName: '收盘', note: '最高价和最低价未给出。'
  }
]

/**
 * 画出情景当前一步已知的日 K 线。影线只画稿子给出的部分。
 * @param {number} index
 * @returns {HTMLElement}
 */
export function storyCandle(index) {
  const {open, close, low, yesterday, closeName, note} = stocks[index]
  const prices = [open, close, low ?? open, yesterday ?? open]
  const minimum = Math.min(...prices)
  const maximum = Math.max(...prices)
  /** @param {number} price */
  const position = price => 32 + 72 * (maximum - price) / (maximum - minimum)
  /** @param {number} price */
  const yuan = price => new Intl.NumberFormat('zh-CN', {
    minimumFractionDigits: Number.isInteger(price) ? 0 : 2,
    maximumFractionDigits: 2
  }).format(price) + ' 元'
  const rises = close > open
  const description = [
    rises ? '阳线（空心）' : '阴线（实心）', '开盘 ' + yuan(open), closeName + ' ' + yuan(close)
  ]
  if (low !== null) description.push('最低 ' + yuan(low))
  if (yesterday !== null) description.push('昨收 ' + yuan(yesterday))
  const plot = svg('svg',{class:'story-candle-chart',viewBox:'0 0 284 130',
    role:'img',focusable:'false','aria-label':description.join('，') + '。'})
  const center = 132
  const halfBody = 11
  const upper = position(Math.max(open, close))
  const lower = position(Math.min(open, close))
  if (low !== null) {
    plot.append(svg('line', {x1:center, y1:lower, x2:center, y2:position(low),
      stroke:'currentColor','stroke-width':2}))
  }
  plot.append(svg('rect', {x:center-halfBody, y:upper, width:halfBody*2,
    height:lower-upper, fill:rises?'none':'currentColor', stroke:'currentColor','stroke-width':2}))

  /**
   * 文字错开到实体两侧，同侧相邻标签需要时用折线接回其价位。
   * @param {number} price @param {string} name @param {boolean} left
   * @param {number} [labelY] @param {boolean} [reference]
   */
  function label(price, name, left, labelY = position(price), reference = false) {
    const actualY = position(price)
    const edge = left ? center-halfBody : center+halfBody
    const elbow = left ? 109 : 155
    const end = left ? 103 : 161
    plot.append(
      svg('polyline', {points:(reference?center:edge)+','+actualY+' '+elbow+','+labelY+' '+end+','+labelY,
        fill:'none',stroke:'currentColor','stroke-dasharray':reference?'3 3':'none'}),
      svg('text', {x:left?98:166,y:labelY+4,'text-anchor':left?'end':'start',
        fill:'currentColor','font-size':13}, name + ' ' + yuan(price))
    )
  }
  label(open, '开盘', true, low === null ? undefined : position(open) + 14)
  label(close, closeName, false)
  if (low !== null) label(low, '最低', false)
  if (yesterday !== null) label(yesterday, '昨收', true, undefined, true)
  const figure = el('figure','story-candle')
  figure.append(plot, el('figcaption','note',note))
  return figure
}
