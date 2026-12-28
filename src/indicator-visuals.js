import {keyed} from './legend.js'
import {action, row} from './experiment.js'
import {el} from './dom.js'
import {money} from './numbers.js'
import {svg, tone} from './widgets.js'

/** @typedef {import('./market-chart.js').Bar} Bar */
/** @typedef {{min:number,max:number,ticks?:readonly number[]}} Axis */
/** @typedef {{label:string,values:readonly (number|null)[],style?:number,min?:number,max?:number}} Series */
/** @typedef {{index:number,from:number,to:number,label?:string}} Measure */
/** @typedef {{index:number,min:number,max:number,onChange:(value:number)=>void,
 * onPreview?:(value:number|null)=>void}} Wick */
/** @typedef {{bars:readonly Bar[],selected?:number,priceAxis:Axis,lines?:readonly Series[],
 * rows?:readonly Series[],onPick?:(index:number,row?:string)=>void,wick?:Wick,
 * priceMeasure?:Measure,cover?:number,compare?:readonly number[]}} IndicatorView */
/** @typedef {{x:(index:number)=>number,y:(value:number)=>number,art:SVGSVGElement,
 * node:HTMLDivElement,area:HTMLDivElement}} Plot */

const read = value => value == null ? '暂不算' : money(value)
const yuan = value => value == null ? '暂不算' : read(value) + ' 元'
const axisLabel = value => money(value, Number.isInteger(value) ? 0 : 2)
const day = index => '第 ' + (index + 1) + ' 天'
const prefix = 'indicator-'

/** @param {string} title @param {...string} values */
function heading(title, ...values) {
  const header = el('div','indicator-heading')
  header.append(el('strong','',title))
  for (const value of values.filter(Boolean)) header.append(el('span','indicator-reading',value))
  return header
}

/** @param {string} title @param {...string} values */
function lineHeading(title,...values) {
  const node=heading(title,...values)
  const entries=Array.from(node.querySelectorAll('.indicator-reading'))
  entries.slice(0,2).forEach((entry,i)=>{
    if (entry instanceof HTMLElement) keyed(entry,i?'dashed':'solid')
  })
  return node
}

/** @param {number|null|undefined} movement */
function arrow(movement) {
  return movement == null ? '' : movement > 0 ? '↑' : movement < 0 ? '↓' : '＝'
}

/** @param {number|null|undefined} movement */
function direction(movement) {
  return movement == null ? '' : movement > 0 ? '上升' : movement < 0 ? '下降' : '相等'
}

/** @param {SVGSVGElement} art @param {string} name @param {number} x1 @param {number} y1
 * @param {number} x2 @param {number} y2 */
function line(art, name, x1, y1, x2, y2) {
  art.append(svg('line',{class:prefix + name,x1,y1,x2,y2}))
}

/** @param {Plot} plot @param {number} index @param {number} value @param {string} name */
function dot(plot,index,value,name) {
  const point = el('span',prefix + name)
  point.style.left = plot.x(index) + '%'
  point.style.top = plot.y(value) + '%'
  plot.area.append(point)
  return point
}

/** @param {Axis} axis @param {number} count @param {number} [selected] @param {number} [cover]
 * @param {string} [kind] @returns {Plot} */
function plotFrame(axis,count,selected,cover=0,kind='price') {
  const node = el('div','indicator-frame')
  const ruler = el('div','indicator-ruler')
  const area = el('div','indicator-plot')
  area.dataset.kind = kind
  const art = svg('svg',{class:'indicator-layer',viewBox:'0 0 100 100',
    preserveAspectRatio:'none','aria-hidden':'true',focusable:'false'})
  const slots = Math.max(1,count + cover)
  const x = index => 100 * (index + .5) / slots
  const y = value => 11 + (axis.max - value) * 78 / (axis.max - axis.min)
  area.append(art)
  node.append(ruler,area)
  for (const value of axis.ticks ?? [axis.max,(axis.min + axis.max) / 2,axis.min]) {
    const label = el('span','indicator-tick',axisLabel(value))
    label.style.top = y(value) + '%'
    ruler.append(label)
    line(art,value === 0 ? 'zero' : 'rule',0,y(value),100,y(value))
  }
  if (selected != null && selected >= 0 && selected < count) {
    const guide = el('span','indicator-selected')
    guide.setAttribute('aria-hidden','true')
    guide.style.left = x(selected) + '%'
    guide.style.width = 100 / slots + '%'
    area.prepend(guide)
  }
  if (cover > 0) {
    const sheet = el('span','indicator-cover')
    sheet.setAttribute('aria-hidden','true')
    sheet.style.width = (100 * cover / slots) + '%'
    area.append(sheet)
  }
  return {x,y,art,node,area}
}

/** @param {Plot} plot @param {readonly (number|null)[]} values @param {number} count
 * @param {number} style */
function trace(plot,values,count,style) {
  let drawing = ''
  let hasPrevious = false
  for (let index=0; index<count; index++) {
    const value = values[index]
    if (value == null) {
      hasPrevious = false
      continue
    }
    drawing += (hasPrevious ? ' L ' : ' M ') + plot.x(index) + ' ' + plot.y(value)
    const point = dot(plot,index,value,'point')
    point.dataset.series = String(style)
    point.setAttribute('aria-hidden','true')
    hasPrevious = true
  }
  if (drawing) plot.art.append(svg('path',{class:'indicator-trace',d:drawing,'data-series':style}))
}

/** @param {Plot} plot @param {readonly Bar[]} bars */
function candles(plot,bars) {
  bars.forEach((bar,index)=>{
    const x = plot.x(index)
    const {open,close,high,low} = bar
    const top = plot.y(Math.max(open,close))
    const bottom = plot.y(Math.min(open,close))
    const mark = el('span','indicator-candle')
    const previous = bar.previous ?? bars[index-1]?.close
    const shade = previous==null?'':tone(close-previous)
    mark.dataset.tone = shade
    mark.dataset.shape = close === open ? 'flat' : close > open ? 'hollow' : 'solid'
    mark.style.left = x + '%'
    mark.style.width = Math.min(5,56 / bars.length) + '%'
    mark.style.top = top + '%'
    mark.style.height = (bottom - top) + '%'
    mark.setAttribute('aria-hidden','true')
    const wick = svg('line',{class:'indicator-wick',x1:x,x2:x,y1:plot.y(high),y2:plot.y(low),
      'data-tone':shade})
    plot.art.append(wick)
    plot.area.append(mark)
  })
}

/** @param {readonly string[]} labels @param {number} [cover] */
function calendar(labels,cover=0) {
  const frame = el('div','indicator-frame indicator-calendar')
  const list = el('div','indicator-dates')
  list.style.gridTemplateColumns = 'repeat(' + Math.max(1,labels.length + cover) + ', minmax(0,1fr))'
  frame.append(el('span','','日'),list)
  for (const label of labels) list.append(el('span','',label))
  for (let index=0; index<cover; index++) list.append(el('span','indicator-unseen','待揭'))
  return frame
}

/** @param {readonly Bar[]} bars @param {number} selected @param {(index:number)=>void} onPick */
function dayControls(bars,selected,onPick) {
  const controls = row(...bars.map((bar,index)=>{
    const key = action('indicator-day-'+index,bar.label,()=>onPick(index))
    key.setAttribute('aria-pressed',String(selected === index))
    return key
  }))
  controls.classList.add('indicator-day-controls')
  controls.setAttribute('role','group')
  controls.setAttribute('aria-label','选择日期')
  return controls
}

/** @param {Series} series @param {readonly Bar[]} bars */
function rowAxis(series,bars) {
  const visible = series.values.slice(0,bars.length).filter(value=>value != null)
  const min = Math.min(series.min ?? 0,...visible)
  const max = Math.max(series.max ?? 100,...visible)
  if (max > 100 && min === 0) {
    return {min,max:Math.ceil(max / 20) * 20,ticks:[0,50,100]}
  }
  return {min,max:max > min ? max : min + 1}
}

/** @param {Series} series @param {readonly Bar[]} bars @param {number} index */
function rowText(series,bars,index) {
  const value = series.values[index]
  const previous = series.values[index - 1]
  const movement = value == null || previous == null ? null : value - previous
  const label = bars[index]?.label ?? day(index)
  const delta = arrow(movement)
  return {label,value,movement,text:label + ' · ' + (delta ? delta + ' ' : '') + read(value)}
}

/** @param {HTMLElement} root @param {Series} series @param {IndicatorView} view
 * @param {number} selected */
function seriesRow(root,series,view,selected) {
  const {bars,onPick,cover} = view
  const current = rowText(series,bars,selected)
  const plot = plotFrame(rowAxis(series,bars),bars.length,selected,cover,'reading')
  trace(plot,series.values,bars.length,series.style ?? 0)
  root.append(heading(series.label + ' · 指标刻度'),plot.node)
  const values = el('div','indicator-values')
  const compared = view.compare ?? (selected > 0 ? [selected - 1,selected] : [selected])
  // 跨日比较只看两个指定日期。两端各自相对前一天的方向在这里没有意义。
  const [from,to] = compared
  const first=series.values[from],last=series.values[to]
  const pair=compared.length===2 && to>from+1 && first!=null && last!=null
  if (pair) {
    const difference=last-first
    const dates=bars[from].label+' 到 '+bars[to].label
    const label=el('span','indicator-pair',read(first)+' → '+read(last)+' '+arrow(difference))
    label.dataset.tone=tone(difference)
    label.setAttribute('role','img')
    label.setAttribute('aria-label',series.label+' 从 '+read(first)+' 到 '+read(last)+'，'+direction(difference))
    values.append(el('span','',dates),label)
  }
  for (const index of pair?[]:compared) {
    if (!bars[index]) continue
    const entry = rowText(series,bars,index)
    const label = entry.label + ' ' + series.label + ' ' + direction(entry.movement) + ' ' + read(entry.value)
    const mark = onPick && bars[index]
      ? action('indicator-reading-' + series.label + '-' + index,entry.text,()=>onPick(index,series.label))
      : el('span','',entry.text)
    mark.setAttribute('aria-label',label)
    if (entry.movement != null) mark.dataset.tone = tone(entry.movement)
    if (index === selected) mark.dataset.current = ''
    values.append(mark)
  }
  if (series.values.slice(0,bars.length).some(value=>value != null && value > 100)) {
    values.append(el('strong','indicator-past-100','超过 100'))
  }
  values.setAttribute('aria-label',series.label + ' ' + current.label + '读数')
  values.setAttribute('role','group')
  root.append(values)
}

/** @param {Plot} plot @param {Measure} measure */
function drawMeasure(plot,measure) {
  const {index,from,to} = measure
  const x = plot.x(index)
  const y1 = plot.y(from)
  const y2 = plot.y(to)
  line(plot.art,'measure',x,y1,x,y2)
  line(plot.art,'measure',x-2.5,y1,x+2.5,y1)
  line(plot.art,'measure',x-2.5,y2,x+2.5,y2)
}

/** @param {HTMLElement} root @param {Plot} plot @param {IndicatorView} view */
function wickControl(root,plot,view) {
  const {wick,bars,priceAxis} = view
  if (!wick) return
  const bar = bars[wick.index]
  if (!bar) return
  const handle = dot(plot,wick.index,bar.high,'wick-handle')
  handle.tabIndex = 0
  handle.dataset.focus = 'indicator-wick'
  handle.setAttribute('role','slider')
  handle.setAttribute('aria-label',bar.label+'最高价')
  handle.setAttribute('aria-orientation','vertical')
  handle.setAttribute('aria-valuemin',String(wick.min))
  handle.setAttribute('aria-valuemax',String(wick.max))
  handle.setAttribute('aria-valuenow',String(bar.high))
  handle.setAttribute('aria-valuetext',yuan(bar.high))
  const clamp = value => Math.max(wick.min,Math.min(wick.max,Math.round(value)))
  handle.onkeydown = event=>{
    const offsets = {ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1,PageUp:2,PageDown:-2}
    const offset = offsets[event.key]
    if (offset === undefined && event.key !== 'Home' && event.key !== 'End') return
    event.preventDefault()
    wick.onChange(event.key === 'Home' ? wick.min : event.key === 'End' ? wick.max : clamp(bar.high+offset))
  }
  handle.onpointerdown = event=>{
    if (!event.isPrimary || event.button !== 0 || !wick.onPreview) return
    event.preventDefault()
    handle.focus({preventScroll:true})
    const height = plot.area.getBoundingClientRect().height * .78
    if (!height) return
    const startY = event.clientY
    const id = event.pointerId
    let high = bar.high
    if (event.isTrusted) root.setPointerCapture(id)
    /** @param {PointerEvent} move */
    function drag(move) {
      if (move.pointerId !== id) return
      const next = clamp(bar.high + (startY - move.clientY) * (priceAxis.max - priceAxis.min) / height)
      if (next === high) return
      high = next
      wick.onPreview(high)
    }
    /** @param {PointerEvent} end */
    function stop(end) {
      if (end.pointerId !== id) return
      if (end.type === 'pointerup') drag(end)
      root.removeEventListener('pointermove',drag)
      root.removeEventListener('pointerup',stop)
      root.removeEventListener('pointercancel',stop)
      root.removeEventListener('lostpointercapture',stop)
      if (end.type === 'pointerup' && high !== bar.high) wick.onChange(high)
      else wick.onPreview(null)
    }
    root.addEventListener('pointermove',drag)
    root.addEventListener('pointerup',stop)
    root.addEventListener('pointercancel',stop)
    root.addEventListener('lostpointercapture',stop)
  }
  const select = el('select','chart-select indicator-high-select')
  select.setAttribute('aria-label',bar.label + '最高价')
  select.dataset.focus = 'indicator-wick-select'
  for (let value=wick.min; value<=wick.max; value++) {
    const option = el('option','',value + ' 元')
    option.value = String(value)
    option.selected = value === bar.high
    select.append(option)
  }
  select.onchange = ()=>wick.onChange(Number(select.value))
  const alternative = el('div','indicator-high-control')
  const label=el('label','')
  label.append('最高价',select)
  alternative.append(label,action('short','最高只到 '+wick.min,()=>wick.onChange(wick.min)),
    action('long','最高回到 '+wick.max,()=>wick.onChange(wick.max)))
  root.append(alternative)
}

/** 只把揭开的日线传进来。固定价轴时，试算不会改变旧价的位置。
 * 传回上一帧的节点，可以在同步重画时保持拖动。
 * @param {IndicatorView} view @param {HTMLElement} [previous] */
export function indicatorChart(view,previous) {
  const {bars,priceAxis,onPick,cover,lines=[],rows=[],priceMeasure} = view
  const selected = view.selected ?? bars.length - 1
  const bar = bars[selected]
  const root = previous ?? el('section','indicator-panel indicator-chart')
  root.setAttribute('aria-label','模拟数据走势图')
  root.replaceChildren()
  const plot = plotFrame(priceAxis,bars.length,selected,cover)
  candles(plot,bars)
  lines.slice(0,2).forEach((series,index)=>trace(plot,series.values,bars.length,series.style ?? index))
  const quotes = bar ? [
    bar.label + ' 收 ' + yuan(bar.close),
    ...lines.slice(0,2).map(series=>series.label + ' ' +
      (series.values[selected] == null ? '暂不算' : yuan(series.values[selected])))
  ] : []
  const before = bars[selected - 1]
  if (bar && before) {
    const delta = bar.close - before.close
    quotes.push(delta === 0 ? '和昨收一样' :
      (delta > 0 ? '↑ 涨 ' : '↓ 跌 ') + yuan(Math.abs(delta)))
  }
  root.append(heading('股价 · 元',...quotes),plot.node)
  if (priceMeasure && bars[priceMeasure.index]) {
    drawMeasure(plot,priceMeasure)
    root.append(el('p','indicator-measure-note',priceMeasure.label ??
      '从 ' + yuan(priceMeasure.from) + ' 量到 ' + yuan(priceMeasure.to)))
  }
  for (const series of rows.slice(0,2)) seriesRow(root,series,view,selected)
  if (onPick&&!cover) root.append(dayControls(bars,selected,onPick))
  else {
    root.append(calendar(bars.map(item=>item.label),cover))
    if (onPick) root.append(dayControls(bars,selected,onPick))
  }
  wickControl(root,plot,view)
  return root
}

/** @typedef {{index:number,label:string,status:'kept'|'rejected'|'pending'}} SieveDay */
/** @param {{label:string,days:readonly SieveDay[],selected:number,onPick:(index:number)=>void}} view */
export function indicatorSieve({label,days,selected,onPick}) {
  const root = el('section','indicator-panel indicator-sieve')
  root.setAttribute('aria-label','条件筛选')
  root.append(heading(label))
  const source = el('div','indicator-sieve-days')
  for (const item of days) {
    const choice = action('indicator-sieve-'+item.index,item.label,()=>onPick(item.index))
    choice.setAttribute('aria-pressed',String(item.index === selected))
    source.append(choice)
  }
  root.append(source)
  const slots = el('div','indicator-sieve-slots')
  const current = days.find(item=>item.index === selected)
  for (const [status,title] of /** @type {const} */ ([['kept','留下'],['rejected','退回']])) {
    const slot = el('div','indicator-bin')
    slot.dataset.result = status
    slot.append(el('strong','',title))
    for (const item of days) {
      if (item.status !== status) continue
      const mark = el('span','indicator-ticket',item.label)
      mark.toggleAttribute('data-current',item.index === current?.index)
      slot.append(mark)
    }
    slots.append(slot)
  }
  root.append(slots)
  if (current) root.append(el('p','indicator-measure-note',current.label +
    (current.status === 'kept' ? '留下' : current.status === 'rejected' ? '退回' : '待核对')))
  return root
}

/** @param {{closes:readonly number[],averages:readonly (number|null)[],opened:number,
 * onOpen:(index:number)=>void}} view */
export function indicatorWindows({closes,averages,opened,onOpen}) {
  const root = el('section','indicator-panel indicator-windows')
  root.setAttribute('aria-label','四种天数的均价')
  const cells = el('div','indicator-window-grid')
  for (let index=0; index<4; index++) {
    const size = index + 1
    const open = index < opened && closes.length >= size
    const cell = el('div','indicator-window')
    cell.dataset.open = String(open)
    cell.append(el('strong','',size + ' 日均价'))
    if (open) {
      const chips = el('div','indicator-chips')
      for (const [offset,price] of closes.slice(-size).entries()) {
        const chip = el('span','',axisLabel(price))
        if (offset === size - 1) {
          chip.dataset.latest = ''
          chip.setAttribute('aria-label','今天收 ' + yuan(price))
        }
        chips.append(chip)
      }
      cell.append(chips,el('span','indicator-reading',yuan(averages[index])))
    } else {
      cell.append(el('span','indicator-secondary',closes.length < size ? '天数未到' : '未翻开'))
    }
    cells.append(cell)
  }
  root.append(cells)
  if (opened < Math.min(4,closes.length)) {
    root.append(action('indicator-window-next','翻开 ' + (opened + 1) + ' 日均价',()=>onOpen(opened),true))
  }
  return root
}

/** @typedef {{closes:readonly number[],middle:number,lower:number,upper:number,
 * original:{lower:number,upper:number},cci:number|null,face:'boll'|'cci',axis?:Axis}} BandView */

/** 相同的价轴横贯所有试算，虚线是原带两边。CCI 单独使用指标刻度。
 * @param {BandView} view */
export function indicatorBand({closes,middle,lower,upper,original,cci,face,axis}) {
  const root = el('section','indicator-panel indicator-band')
  root.setAttribute('aria-label','模拟数据偏离图')
  const end = closes.length - 1
  const last = closes[end]
  if (face === 'cci') {
    const plot = plotFrame({min:-125,max:125,ticks:[-100,0,100]},closes.length,end,0,'reading')
    if (cci != null) {
      const mark = dot(plot,end,cci,'point')
      mark.setAttribute('aria-hidden','true')
      drawMeasure(plot,{index:end,from:0,to:cci})
    }
    root.append(heading('CCI · 指标刻度',cci == null ? '无分母 · 暂不算' : 'CCI ' + money(cci,2,true)),plot.node)
  } else {
    const plot = plotFrame(axis ?? {min:46,max:54,ticks:[46,48,50,52,54]},closes.length,end)
    const y = plot.y
    plot.art.prepend(svg('rect',{class:'indicator-boll-fill',x:0,y:y(upper),width:100,
      height:y(lower)-y(upper)}))
    for (const value of [lower,upper]) line(plot.art,'band-edge',0,y(value),100,y(value))
    for (const value of [original.lower,original.upper]) line(plot.art,'band-original',0,y(value),100,y(value))
    line(plot.art,'average',0,y(middle),100,y(middle))
    trace(plot,closes,closes.length,0)
    if (last != null) {
      const mark = dot(plot,end,last,'close-anchor')
      mark.setAttribute('aria-hidden','true')
      drawMeasure(plot,{index:end,from:middle,to:last})
    }
    root.append(heading('BOLL · 元',last == null ? '' : '今天收 ' + yuan(last),
      '中线 ' + yuan(middle)),plot.node)
    const labels = el('div','indicator-values indicator-band-labels')
    labels.append(el('span','','带下边 ' + read(lower) + ' / 上边 ' + yuan(upper)),
      el('span','indicator-original-label','原带虚边 ' + read(original.lower) + ' / ' + yuan(original.upper)))
    root.append(labels)
  }
  root.append(calendar(closes.map((_,index)=>day(index))))
  return root
}

/** @typedef {{bars:readonly Bar[],fast:readonly (number|null)[],slow:readonly (number|null)[],
 * dif:readonly (number|null)[],dea:readonly (number|null)[],histogram:readonly (number|null)[],
 * selected:number,stage:0|1|2,onPick?:(index:number)=>void,priceAxis?:Axis,differenceAxis?:Axis}} DifferenceView */

/** @param {Plot} plot @param {readonly (number|null)[]} histogram @param {number} count */
function differenceColumns(plot,histogram,count) {
  const width = Math.min(8,53 / count)
  for (let index=0; index<count; index++) {
    const value = histogram[index]
    if (value == null) continue
    if (value === 0) {
      const zero = dot(plot,index,0,'zero-column')
      zero.setAttribute('aria-hidden','true')
      continue
    }
    const y = plot.y(Math.max(0,value))
    const height = Math.abs(plot.y(value)-plot.y(0))
    const rect = svg('rect',{class:'indicator-histogram',x:plot.x(index)-width/2,y,width,height,
      'data-tone':tone(value),'data-negative':value < 0 ? 'true' : 'false'})
    plot.art.prepend(rect)
  }
}

/** @param {Plot} plot @param {number} index @param {number} average @param {number} difference */
function measureFromAverage(plot,index,average,difference) {
  const amountX = plot.x(index) + (plot.x(index) > 84 ? -5 : 5)
  const markerX = plot.x(index)
  const start = plot.y(average)
  const end = plot.y(difference)
  line(plot.art,'measure-connector',markerX,start,amountX,start)
  line(plot.art,'measure-connector',markerX,end,amountX,end)
  line(plot.art,'measure',amountX,start,amountX,end)
}

/** 先一起读价格，再用另一个零点读差和差的平均。
 * @param {DifferenceView} view */
export function indicatorDifference(view) {
  const {bars,fast,slow,dif,dea,histogram,selected,stage,onPick} = view
  const root = el('section','indicator-panel indicator-difference')
  root.setAttribute('aria-label','模拟数据的 MACD 两把尺')
  const prices = plotFrame(view.priceAxis ?? {min:44,max:54,ticks:[44,46,48,50,52,54]},
    bars.length,selected)
  candles(prices,bars)
  trace(prices,fast,bars.length,0)
  trace(prices,slow,bars.length,1)
  const bar = bars[selected]
  const fastPrice = fast[selected]
  const slowPrice = slow[selected]
  if (bar && fastPrice != null && slowPrice != null)
    measureFromAverage(prices,selected,slowPrice,fastPrice)
  root.append(lineHeading('股价尺 · 元','快线 ' + read(fastPrice),'慢线 ' + read(slowPrice)),prices.node)
  if (stage > 0) {
    const difference = plotFrame(view.differenceAxis ?? {min:-1,max:1,ticks:[-1,-.5,0,.5,1]},
      bars.length,selected,0,'difference')
    if (stage === 2) differenceColumns(difference,histogram,bars.length)
    trace(difference,dif,bars.length,0)
    const currentDif = dif[selected]
    const currentDea = dea[selected]
    const currentBar = histogram[selected]
    const quotes = ['DIF ' + read(currentDif)]
    if (stage === 2) {
      trace(difference,dea,bars.length,1)
      if (currentDea != null && currentDif != null) {
        measureFromAverage(difference,selected,currentDea,currentDif)
      }
      quotes.push('DEA ' + read(currentDea))
      if (currentBar != null) quotes.push('零线' + (currentBar > 0 ? '上' : currentBar < 0 ? '下' : '处') +
        ' · 柱 ' + money(currentBar,2,true))
    }
    root.append(lineHeading('差值尺 · 以 0 为中线',...quotes),difference.node)
    if (stage === 2 && currentDif != null && currentDea != null) {
      root.append(el('p','indicator-measure-note','从差的平均 ' + read(currentDea) +
        ' 量到今天的差 ' + read(currentDif)))
    }
  }
  if (onPick) root.append(dayControls(bars,selected,onPick))
  else root.append(calendar(bars.map(item=>item.label)))
  return root
}

/** @param {string} title @param {readonly number[]} values @param {Axis} axis
 * @param {readonly string[]} labels @param {string} [note] */
function guessTrace(title,values,axis,labels,note) {
  const root = el('div','indicator-panel indicator-guess')
  const plot = plotFrame(axis,values.length,values.length - 1,0,'guess')
  trace(plot,values,values.length,0)
  root.append(heading(title),plot.node,calendar(labels))
  if (note) root.append(el('p','indicator-measure-note',note))
  return root
}

/** @param {string} title @param {readonly [string,number][]} entries
 * @param {boolean} [signed] @param {string} [unit] */
function guessCompare(title,entries,signed=false,unit=' 元') {
  const root = el('div','indicator-panel indicator-guess')
  root.append(heading(title))
  const max = Math.max(1,...entries.map(entry=>Math.abs(entry[1])))
  for (const [label,value] of entries) {
    const item = el('div','indicator-compare')
    const track = el('span','indicator-mini-track')
    const fill = el('span','indicator-mini-fill')
    fill.style.width = 100 * Math.abs(value) / max + '%'
    if (signed) fill.dataset.tone = tone(value)
    if (value === 0) fill.dataset.zero = ''
    track.append(fill)
    track.setAttribute('aria-hidden','true')
    item.append(el('span','',label),track,el('strong','',money(value,Number.isInteger(value) ? 0 : 2,signed) + unit))
    root.append(item)
  }
  return root
}

/** @param {0|1|2} index */
function guessWindows(index) {
  const root = el('div','indicator-panel indicator-guess')
  root.append(heading('今天收 54 元'))
  const cells = el('div','indicator-window-grid')
  for (let days=1; days<=4; days++) {
    const chosen = index === 0 ? days === 4 : index === 1 ? true : days > 1
    const cell = el('div','indicator-window')
    cell.append(el('strong','',days + ' 日框'))
    const chip = el('span','indicator-guess-chip',chosen ? '54' : '未圈入')
    if (chosen) {
      chip.dataset.latest = ''
      chip.setAttribute('aria-label','圈入今天收盘 54 元')
    }
    cell.append(chip)
    cells.append(cell)
  }
  root.append(cells)
  return root
}

/** 两组保持同一个中点，用叠放的两条带显示不同的宽度。 */
function guessBandOverlay() {
  const root = el('div','indicator-panel indicator-guess')
  root.append(heading('两组中线都在 50 元'))
  const ruler = el('div','indicator-guess-ruler')
  const middle = el('span','indicator-guess-mid')
  middle.setAttribute('aria-hidden','true')
  ruler.append(middle)
  for (const [width,label] of /** @type {[number,string][]} */ ([[54,'前组'],[72,'后组']])) {
    const stripe = el('div','indicator-guess-stripe')
    stripe.style.width = width + '%'
    stripe.textContent = label
    ruler.append(stripe)
  }
  root.append(ruler)
  return root
}

function guessWick() {
  const root = el('div','indicator-panel indicator-guess')
  const plot = plotFrame({min:51,max:58,ticks:[53,57]},1,0,0,'guess')
  candles(plot,[{label:'第 4 天',open:52,high:57,low:51,close:53}])
  measureFromAverage(plot,0,53,57)
  root.append(heading('收盘和最高处差 4 元'),plot.node,
    calendar(['第 4 天']),el('p','indicator-measure-note','收 53 元，最高到过 57 元'))
  return root
}

function guessDrop() {
  const root = el('div','indicator-panel indicator-guess')
  const plot = plotFrame({min:49,max:55,ticks:[50,54]},3,2,0,'guess')
  trace(plot,[53,50,54],3,0)
  line(plot.art,'guess-loss',plot.x(0),plot.y(53),plot.x(1),plot.y(50))
  const last = dot(plot,2,54,'close-anchor')
  last.setAttribute('aria-hidden','true')
  root.append(heading('末收 54 元，中间先跌 3 元'),plot.node,
    calendar(['第 4 天','第 5 天','第 6 天']),el('p','indicator-measure-note','53 → 50 → 54 元'))
  return root
}

/** @param {1|2|3|4|5} lesson @param {0|1|2} index */
export function indicatorGuess(lesson,index) {
  switch (lesson) {
    case 1:
      if (index === 0) return guessTrace('收盘多 1 元',[52,53],
        {min:51,max:54,ticks:[52,53]},['第 3 天','第 4 天'],'52 → 53 元')
      if (index === 1) return guessWick()
      return guessCompare('只看今天涨跌的分量',[['涨栏',1],['跌栏',0]],true)
    case 2:
      if (index === 0) return guessDrop()
      if (index === 1) return guessTrace('RSI 下降',[75,73.08],
        {min:72,max:76,ticks:[73.08,75]},['第 4 天','第 6 天'],'75.00 → 73.08')
      return guessCompare('两次涨了不同金额',[['第 4 天',1],['第 6 天',4]],true)
    case 3:
      return guessWindows(index)
    case 4:
      if (index === 0) return guessCompare('前组离 50 元最远的是',[['48 离中线',2],['52 离中线',2]])
      if (index === 1) return guessBandOverlay()
      return guessCompare('后组三个收盘离 50 元',[['47',3],['51',1],['52',2]])
    case 5:
      if (index === 0) return guessTrace('快线仍在慢线下',[47.50,47.85],
        {min:47.35,max:48,ticks:[47.5,47.85]},['快线','慢线'],'47.50 与 47.85 元')
      if (index === 1) return guessTrace('从差的平均向上量',[-.45,-.35],
        {min:-.52,max:-.28,ticks:[-.45,-.35]},['差的平均','今天的差'],'−0.45 ↑ −0.35')
      return guessTrace('两点没有重合',[-.45,-.35],
        {min:-.49,max:-.31,ticks:[-.45,-.35]},['差的平均','今天的差'],'两点之间还有 0.10 元')
  }
}
