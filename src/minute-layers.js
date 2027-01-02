import {button, el} from './dom.js'
import {money, whole} from './numbers.js'
import {svg} from './widgets.js'
import {bodyEdges} from './candle-math.js'

/** @typedef {import('./market-chart.js').Bar} Bar */
/** @typedef {{time:string,last:number|null,average:number|null,volume:number|null,total:number|null}} Row */
/** @typedef {{rows:readonly Row[],selected:number,daily:Bar|null,compare?:Bar|null,label?:string}} MinuteView */
/** @typedef {{row:Row,index:number,slot:number,x:number}} Item */
/** @typedef {{low:number,high:number,ticks:number[]}} Axis */

const minuteCount = 4
const yTop = 9
const yBottom = 91

/** @param {string} time */
function minutes(time) {
  const [hour, minute] = time.split(':').map(Number)
  return hour * 60 + minute
}

/** @param {readonly Row[]} rows @returns {Item[]} */
function firstWindow(rows) {
  const start = rows[0] ? minutes(rows[0].time) : NaN
  return rows.flatMap((row,index) => {
    const clock = minutes(row.time)
    const slot = clock - start
    return clock < 900 && Number.isInteger(slot) && slot >= 0 && slot < minuteCount
      ? [{row,index,slot,x:(slot + .5) / minuteCount * 100}] : []
  }).sort((first,second)=>first.slot-second.slot)
}

/** @param {number[]} readings @returns {Axis} */
function scales(readings) {
  const low = Math.min(49, ...readings)
  const high = Math.max(53, ...readings)
  if (low === 49 && high === 53) return {low,high,ticks:[50,51,52]}
  const step = (high-low)/4
  return {low,high,ticks:[low+step,(low+high)/2,high-step]}
}

/** @param {Axis} axis */
function pricePosition(axis) {
  return (/** @type {number} */ price) => yBottom - (price-axis.low)/(axis.high-axis.low)*(yBottom-yTop)
}

/** @param {string} name */
function canvas(name) {
  return svg('svg',{class:'minute-layers-svg '+name,viewBox:'0 0 100 100',
    preserveAspectRatio:'none','aria-hidden':'true',focusable:'false'})
}

/** @param {SVGElement} layer @param {string} style @param {number} x1 @param {number} y1 @param {number} x2 @param {number} y2 */
function ruler(layer,style,x1,y1,x2,y2) {
  layer.append(svg('line',{class:style,x1,y1,x2,y2}))
}

/** @param {HTMLElement} frame @param {SVGSVGElement} layer @param {Axis} axis @param {(value:number)=>number} yOf */
function priceTicks(frame,layer,axis,yOf) {
  const labels = el('div','minute-layers-axis')
  labels.setAttribute('aria-hidden','true')
  for (const value of axis.ticks) {
    const y = yOf(value)
    ruler(layer,'minute-layers-grid',0,y,100,y)
    const label = el('span','minute-layers-tick',money(value,Number.isInteger(value)?0:2))
    label.style.insetBlockStart = y+'%'
    labels.append(label)
  }
  frame.append(labels)
}

/**
 * @param {SVGSVGElement} layer @param {Item[]} known @param {'last'|'average'} key
 * @param {(value:number)=>number} yOf
 */
function series(layer,known,key,yOf) {
  const path = []
  const dots = []
  let previous = -2
  for (const {row,slot,x} of known) {
    const value = row[key]
    if (value === null) continue
    const y = yOf(value)
    path.push((slot === previous+1?'L':'M')+x+' '+y)
    dots.push(svg('path',{class:'minute-layers-dot '+('minute-layers-'+key),d:'M'+x+' '+y+'h.001'}))
    previous = slot
  }
  if (path.length)
    layer.append(svg('path',{class:'minute-layers-trail '+('minute-layers-'+key),d:path.join(' ')}),...dots)
}

/** @param {number|null|undefined} value */
function shareText(value) {
  return value == null ? '没收到记录' : whole(value)+' 股'
}

/** @param {number|null} value */
function priceText(value) {
  return value === null ? '没收到记录' : money(value)+' 元'
}

/** @param {string} style @param {string} label */
function marker(style,label) {
  return el('span','minute-layers-key '+style,label)
}

/** @param {Item[]} known @param {number} selected @param {(index:number)=>void} [onPick] */
function volumes(known,selected,onPick) {
  const field = el('div','minute-layers-volume-field')
  const caption = el('div','minute-layers-volume-title')
  caption.append(el('strong','','本分钟新成交'),el('span','','股'))
  const chart = el('div','minute-layers-volumes')
  chart.setAttribute('role','group')
  chart.setAttribute('aria-label','这一分钟新成交了多少股，点柱子看当天累计成交股数')
  const maximum = Math.max(400,...known.map(item=>item.row.volume ?? 0))
  for (const {row,index,slot} of known) {
    const control = onPick
      ? button('',()=>onPick(index),'minute-layers-volume-pick')
      : el('div','minute-layers-volume-pick')
    if (control instanceof HTMLButtonElement) {
      control.dataset.focus = 'minute-pick-'+index
      control.setAttribute('aria-pressed',String(index===selected))
    }
    control.toggleAttribute('data-selected',index===selected)
    control.dataset.index = String(index)
    control.dataset.time = row.time
    control.style.gridColumn = String(slot+1)
    const meter = el('span','minute-layers-meter')
    meter.setAttribute('aria-hidden','true')
    const bar = el('span','minute-layers-minute-bar')
    if (row.volume === null) {
      bar.dataset.kind = 'missing'
      bar.textContent = '—'
    } else {
      bar.dataset.kind = row.volume === 0 ? 'zero' : 'shares'
      bar.dataset.shares = String(row.volume)
      if (row.volume === 0) bar.textContent = '0'
      else bar.style.blockSize = row.volume/maximum*100+'%'
    }
    meter.append(bar)
    const time = el('span','minute-layers-time',row.time)
    control.setAttribute('aria-label',row.time+'，本分钟新成交 '+shareText(row.volume))
    control.append(meter,time)
    chart.append(control)
  }
  field.append(caption,chart)
  return field
}

/** @param {SVGSVGElement} layer @param {Bar} bar @param {string} name
 * @param {(value:number)=>number} yOf */
function dailyPrice(layer,bar,name,yOf) {
  const {open,high,low,close} = bar
  const {top,bottom} = bodyEdges(bar)
  const shape = close>open?'hollow':close<open?'solid':'flat'
  const candle = svg('g',{class:'minute-layers-daily-price','data-layer':name,
    'data-open':open,'data-high':high,'data-low':low,'data-close':close,'data-shape':shape})
  ruler(candle,'minute-layers-daily-wick',50,yOf(high),50,yOf(low))
  if (shape==='flat') ruler(candle,'minute-layers-daily-body',44,yOf(close),56,yOf(close))
  else candle.append(svg('rect',{class:'minute-layers-daily-body',x:44,y:yOf(top),width:12,height:yOf(bottom)-yOf(top)}))
  layer.append(candle)
}

/** @param {SVGSVGElement} layer @param {Bar} bar @param {string} name @param {number} maximum */
function dailyVolume(layer,bar,name,maximum) {
  if (bar.volume == null) return
  const height = bar.volume/maximum*90
  const common = {class:'minute-layers-daily-volume','data-layer':name,'data-volume':bar.volume}
  const volume = height === 0
    ? svg('line',{...common,x1:44,x2:56,y1:97,y2:97})
    : svg('rect',{...common,x:44,y:97-height,width:12,height})
  layer.append(volume)
}

/** @param {HTMLElement} frame @param {Bar} first @param {Bar|null|undefined} compare */
function dailyFrame(frame,first,compare) {
  const bars = compare ? [first,compare] : [first]
  const axis = scales(bars.flatMap(bar=>[bar.high,bar.low]))
  const yOf = pricePosition(axis)
  const plot = el('div','minute-layers-paper')
  const candles = canvas('minute-layers-day-candles')
  priceTicks(plot,candles,axis,yOf)
  for (const [index,bar] of bars.entries()) dailyPrice(candles,bar,index?'compare':'base',yOf)
  plot.append(candles)

  const volume = el('div','minute-layers-day-quantity')
  const layer = canvas('minute-layers-day-bars')
  const maximum = Math.max(1,...bars.map(bar=>bar.volume ?? 0))
  ruler(layer,'minute-layers-grid',0,97,100,97)
  for (const [index,bar] of bars.entries()) dailyVolume(layer,bar,index?'compare':'base',maximum)
  volume.append(layer)
  const readout = el('div','minute-layers-readout')
  readout.setAttribute('role','status')
  if (!compare || (compare.close===first.close && compare.volume===first.volume)) {
    readout.append(el('strong','','收盘 '+priceText(first.close)),
      el('strong','','全天成交 '+shareText(first.volume)))
  } else {
    for (const [index,bar] of bars.entries())
      readout.append(el('span','',(index?'乙':'甲')+' · 收盘 '+priceText(bar.close)+' · 全天成交 '+shareText(bar.volume)))
  }
  frame.append(plot,volume,readout)
}

/**
 * @param {MinuteView} view @param {(index:number)=>void} [onPick] @returns {HTMLElement}
 */
export function minuteLayers(view,onPick) {
  const node = el('figure','minute-layers')
  const header = el('figcaption','minute-layers-caption')
  header.append(el('strong','',view.label ?? (view.daily?'把甲乙两份日线放在一起看':'逐分钟看成交')),
    el('span','minute-layers-unit','价格 · 元'))
  node.append(header)
  if (view.daily) {
    node.dataset.mode = 'daily'
    if (view.compare) {
      const legend = el('div','minute-layers-legend')
      legend.append(marker('','甲 · 实线'),marker('minute-layers-key-dashed','乙 · 虚线'))
      node.append(legend)
    }
    dailyFrame(node,view.daily,view.compare)
    return node
  }

  node.dataset.mode = 'minute'
  const known = firstWindow(view.rows)
  const selected = known.find(item=>item.index===view.selected)
  const legend = el('div','minute-layers-legend')
  const end = known.at(-1)?.row
  legend.append(marker('','最近成交'+(end ? ' '+priceText(end.last) : '')),
    marker('minute-layers-key-dashed','当日均价'+(end ? ' '+priceText(end.average) : '')))
  node.append(legend)

  const axis = scales(known.flatMap(item=>[item.row.last,item.row.average].filter(value=>value!==null)))
  const yOf = pricePosition(axis)
  const plot = el('div','minute-layers-paper')
  const graphic = canvas('minute-layers-intraday')
  priceTicks(plot,graphic,axis,yOf)
  for (let i=0;i<minuteCount;i++) {
    const x = (i+.5)/minuteCount*100
    ruler(graphic,'minute-layers-grid',x,yTop,x,100)
  }
  const cursor = known.at(-1)
  if (cursor) ruler(graphic,'minute-layers-cursor',cursor.x,yTop,cursor.x,100)
  series(graphic,known,'last',yOf)
  series(graphic,known,'average',yOf)
  plot.append(graphic)
  node.append(plot,volumes(known,view.selected,onPick))
  if (selected) {
    const row = selected.row
    const status = el('div','minute-layers-readout')
    status.setAttribute('role','status')
    status.append(el('span','',row.time),
      el('strong','','新成交 '+shareText(row.volume)),
      el('strong','','累计 '+shareText(row.total)))
    node.append(status)
  }
  if (known.length) {
    const readable = el('ul','minute-layers-reader')
    readable.setAttribute('aria-label','已收到的分时价格')
    for (const {row} of known)
      readable.append(el('li','',row.time+'，最近成交 '+priceText(row.last)+'，当日均价 '+priceText(row.average)))
    node.append(readable)
  }
  return node
}
