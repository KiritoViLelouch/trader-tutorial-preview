import {keyed} from './legend.js'
import {changeText} from './market-chart.js'
import {action} from './experiment.js'
import {el} from './dom.js'
import {money} from './numbers.js'
import {svg, tone} from './widgets.js'

/** @typedef {import('./market-chart.js').Bar} Bar */
/** @typedef {{min:number,max:number,ticks?:readonly number[]}} Axis */
/** @typedef {{index:number,price:number}} Position */
/** @typedef {'high'|'low'} Side */
/** @typedef {{label:string,from:Position,to:Position,dashed?:boolean,tone?:'upper'|'lower',
 * direction?:string,reading?:number|string}} Edge */
/** @typedef {{index:number,part:Side,label?:string}} Point */
/** @typedef {{points:readonly Point[],onPick:(index:number,part:Side)=>void,
 * selected?:readonly Point[]}} Touch */
/** @typedef {{index:number,part:Side|'close',state:'chosen'|'check'|'neighbor'|'wait',label?:string}} Mark */
/** @typedef {{index:number,from:number,to:number,label:string}} Measure */
/** @typedef {{index:number,label:string,high?:number,low?:number}} PartialDay */
/** @typedef {{index:number,text:'外'|'边'|'内'}} Stamp */
/** @typedef {{side:'upper'|'lower',index:number,price:number,step:number,label?:string,
 * onChange:(step:number)=>void,onPreview?:(step:number|null)=>void}} Drag */
/** @typedef {{bars:readonly (Bar|null)[],axis?:Axis,lines?:readonly Edge[],touch?:Touch,
 * marks?:readonly Mark[],measures?:readonly Measure[],cover?:number,partial?:PartialDay,
 * stamps?:readonly Stamp[],flagStart?:number,drag?:readonly Drag[]}} TrendView */
/** @typedef {{x:(index:number)=>number,y:(price:number)=>number,axis:Axis,
 * track:HTMLElement,svg:SVGSVGElement,count:number}} Paper */

const CH = {high:'高点',low:'低点',close:'收盘'}
const labelOf = index => '第 ' + (index + 1) + ' 天'
const price = value => money(value) + ' 元'
const tick = value => Number.isInteger(value) ? money(value,0) : money(value,2)
const arrow = value => value > 0 ? '↑' : value < 0 ? '↓' : '＝'
const direction = value => value > 0 ? '上升' : value < 0 ? '下降' : '走平'
const offset = (value,min,max) => Math.max(min,Math.min(max,value))

/** 图只用已经出现的价，以及明确传入的推断线端。 @param {TrendView} view */
function autoAxis({bars,lines=[],partial}) {
  const values = bars.flatMap(bar=>bar ? [bar.low,bar.high] : [])
  if (partial?.high != null) values.push(partial.high)
  if (partial?.low != null) values.push(partial.low)
  for (const edge of lines) values.push(edge.from.price,edge.to.price)
  if (!values.length) return {min:0,max:1,ticks:[0,1]}
  const first = Math.min(...values)
  const last = Math.max(...values)
  const step = last - first > 14 ? 5 : last - first > 5 ? 2 : 1
  const min = Math.floor(first / step) * step
  const max = Math.max(min + step,Math.ceil(last / step) * step)
  return {min,max,ticks:Array.from({length:(max - min) / step + 1},(_,i)=>min + i * step)}
}

/** @param {Paper} paper @param {string} cls @param {number} x1 @param {number} y1
 * @param {number} x2 @param {number} y2 */
function segment(paper,cls,x1,y1,x2,y2) {
  const node = svg('line',{class:'trend-' + cls,x1,y1,x2,y2})
  paper.svg.append(node)
  return node
}

/** @param {HTMLElement} node @param {number} x @param {number} [y] */
function at(node,x,y) {
  node.style.left = x + '%'
  if (y != null) node.style.top = y + '%'
}

/** @param {Axis} axis @param {number} count @returns {{frame:HTMLElement,paper:Paper}} */
function graph(axis,count) {
  const frame = el('div','trend-frame')
  const ruler = el('div','trend-ruler')
  const track = el('div','trend-track')
  const art = svg('svg',{class:'trend-layer',viewBox:'0 0 100 100',preserveAspectRatio:'none',
    'aria-hidden':'true',focusable:'false'})
  const x = index => (index + .5) * 100 / count
  // 两端保留同样的余量，最上、最下的价格还能标出点。
  const y = value => 13 + (axis.max - value) * 74 / Math.max(.01,axis.max - axis.min)
  const paper = {x,y,track,svg:art,axis,count}
  const ticks = axis.ticks ?? [axis.min, (axis.max + axis.min) / 2, axis.max]
  const step = Math.max(1,Math.ceil(ticks.length / 6))
  const unit = el('span','trend-unit','元')
  ruler.append(unit)
  for (let index=0;index<ticks.length;index+=step) {
    const value = ticks[index]
    const guide = el('span','trend-tick',tick(value))
    guide.style.top = y(value) + '%'
    ruler.append(guide)
    segment(paper,'rule',0,y(value),100,y(value))
  }
  track.append(art)
  frame.append(ruler,track)
  return {frame,paper}
}

/** @param {Paper} paper @param {number} start @param {number} end */
function maskedDays(paper,start,end) {
  const screen = el('span','trend-mask')
  screen.setAttribute('aria-hidden','true')
  at(screen,start * 100 / paper.count)
  screen.style.width = (end - start) * 100 / paper.count + '%'
  paper.track.prepend(screen)
}

/** @param {Paper} paper @param {TrendView} view */
function drawBars(paper,view) {
  const {bars,partial,flagStart} = view
  if (flagStart != null && flagStart > 0 && flagStart < paper.count) {
    const seam = flagStart * 100 / paper.count
    segment(paper,'flag-seam',seam,0,seam,100)
  }
  const measureByClose = bars.some(bar=>bar && bar.previous != null)
  for (let index=0; index<paper.count; index++) {
    if (index === partial?.index) {
      if (partial.high != null) dot(paper,index,partial.high,'partial-point')
      if (partial.low != null) dot(paper,index,partial.low,'partial-point')
      continue
    }
    const bar = bars[index]
    if (!bar) {
      maskedDays(paper,index,index+1)
      continue
    }
    const change = measureByClose
      ? bar.close - (bar.previous ?? bars[index - 1]?.close ?? bar.open)
      : bar.close - bar.open
    const wick = segment(paper,'wick',paper.x(index),paper.y(bar.high),paper.x(index),paper.y(bar.low))
    wick.setAttribute('data-tone',tone(change))
    const mark = el('span','trend-candle')
    mark.dataset.tone = tone(change)
    mark.dataset.kind = bar.close === bar.open ? 'flat' : bar.close > bar.open ? 'hollow' : 'solid'
    mark.setAttribute('aria-hidden','true')
    at(mark,paper.x(index),paper.y(Math.max(bar.open,bar.close)))
    mark.style.height = Math.abs(paper.y(bar.open)-paper.y(bar.close)) + '%'
    mark.style.width = Math.min(7,59 / paper.count) + '%'
    paper.track.append(mark)
  }
}

/** @param {Paper} paper @param {number} index @param {number} value @param {string} cls */
function dot(paper,index,value,cls) {
  const mark = el('span','trend-' + cls)
  at(mark,paper.x(index),paper.y(value))
  mark.setAttribute('aria-hidden','true')
  paper.track.append(mark)
  return mark
}

/** @param {Paper} paper @param {Edge} edge @param {number} i @param {boolean} [inline] */
function drawEdge(paper,edge,i,inline=false) {
  const x1 = paper.x(edge.from.index)
  const y1 = paper.y(edge.from.price)
  const x2 = paper.x(edge.to.index)
  const y2 = paper.y(edge.to.price)
  const mark = segment(paper,'edge',x1,y1,x2,y2)
  const placement = edge.tone ?? (i ? 'lower' : 'upper')
  mark.setAttribute('data-side',placement)
  if (edge.dashed) mark.setAttribute('data-dashed','')
  const tag = el('span','trend-edge-tag')
  tag.dataset.side = placement
  tag.toggleAttribute('data-dashed',!!edge.dashed)
  const slope = edge.to.price - edge.from.price
  const move = edge.direction ?? arrow(slope) + ' ' + direction(slope)
  const reading = typeof edge.reading === 'number' ? price(edge.reading) : edge.reading
  if (inline) {
    const label = el('strong','trend-inline-label',edge.label)
    const end=!!paper.track.dataset.outside
    const t = end ? 1 : i===0 ? .64 : .74
    const upper=edge.label==='上边'||edge.label==='第二条线'
    label.dataset.placement = upper ? 'above' : 'below'
    label.dataset.side = placement
    label.style.setProperty('--trend-anchor',x1 + (x2 - x1) * t + '%')
    if (end) label.dataset.placement='outside'
    label.style.top = y1 + (y2 - y1) * t + '%'
    if (paper.track.dataset.labels==='left') {
      label.dataset.placement='left'
      label.style.setProperty('--trend-anchor',x1+'%')
      label.style.top=y1+'%'
    }
    label.setAttribute('aria-hidden','true')
    paper.track.append(label)
  }
  tag.append(keyed(el('strong','',edge.label),edge.dashed?'dashed':'solid'),el('span','',move))
  if (reading) tag.append(el('span','',reading))
  return tag
}

/** @param {Paper} paper @param {TrendView} view */
function calendar(paper,{bars,partial,stamps=[],flagStart}) {
  const frame = el('div','trend-frame trend-calendar')
  const list = el('div','trend-days')
  list.style.gridTemplateColumns = 'repeat(' + paper.count + ', minmax(0,1fr))'
  frame.append(el('span','trend-day-unit','日'),list)
  for (let index=0;index<paper.count;index++) {
    const cell = el('span','trend-day')
    const label = bars[index]?.label ?? (partial?.index === index ? partial.label : '')
    if (label) {
      // “日”已经在本行标过。日期完整读出，窄屏只留自然数。
      const match = label.match(/^第\s*(\d+)\s*[天日]$/u)
      if (match) {
        const number = el('span','',match[1])
        number.setAttribute('aria-hidden','true')
        cell.append(number,el('span','sr-only',label))
      } else cell.textContent = label
    } else {
      cell.textContent = '—'
      cell.dataset.masked = ''
      cell.setAttribute('aria-label',labelOf(index) + '还没揭开')
    }
    const bar = bars[index]
    if (bar) {
      const previous = bar.previous
      const movement = previous == null ? '没有昨天的收盘价' : bar.close === previous ? '和昨天的收盘价一样' :
        (bar.close > previous ? '涨 ' : '跌 ') + price(Math.abs(bar.close - previous))
      cell.append(el('span','sr-only','，开盘价 '+price(bar.open)+'，最高价 '+price(bar.high)+
        '，最低价 '+price(bar.low)+'，收盘价 '+price(bar.close)+'，'+movement+'。'))
    }
    if (index === flagStart) cell.dataset.seam = ''
    const stamp = stamps.find(item=>item.index === index)
    if (stamp && bars[index]) {
      const mark = el('strong','trend-stamp',stamp.text)
      const words = {外:'收在外',边:'收在边上',内:'收在内'}
      mark.setAttribute('aria-label',words[stamp.text])
      cell.append(mark)
    }
    list.append(cell)
  }
  return frame
}

/** @param {Paper} paper @param {TrendView} view */
function markReadings(paper,{bars,marks=[],measures=[],partial}) {
  const readings = el('div','trend-notes')
  for (const mark of marks) {
    const bar = bars[mark.index]
    if (!bar) continue
    const symbol = dot(paper,mark.index,bar[mark.part],'read-point')
    symbol.dataset.state = mark.state
    const title = mark.label ?? labelOf(mark.index) + CH[mark.part]
    const trailing = mark.state === 'wait' ? ' · 还得等' : ''
    const label = el('span','',title + ' ' + price(bar[mark.part]) + trailing)
    label.dataset.state = mark.state
    readings.append(label)
  }
  if (partial) {
    if (partial.high != null) readings.append(el('span','',partial.label+' 盘中最高 '+price(partial.high)))
    if (partial.low != null) readings.append(el('span','',partial.label+' 盘中最低 '+price(partial.low)))
  }
  let i = 0
  for (const {index,from,to,label} of measures) {
    if (!bars[index] && partial?.index !== index) continue
    const x = paper.x(index) + (i++ % 2 ? -3 : 3)
    const top = paper.y(from)
    const bottom = paper.y(to)
    segment(paper,'measure',x,top,x,bottom)
    segment(paper,'measure',x-1.25,top,x+1.25,top)
    segment(paper,'measure',x-1.25,bottom,x+1.25,bottom)
    readings.append(el('strong','trend-measure-label',label))
  }
  return readings
}

/** @param {Paper} paper @param {TrendView} view @param {Side} side */
function pointRail(paper,{touch,bars},side) {
  if (!touch) return null
  const points = touch.points.filter(point=>point.part === side && bars[point.index])
  if (!points.length) return null
  const frame = el('div','trend-frame trend-touch-frame')
  frame.dataset.side = side
  frame.dataset.count = paper.count > 8 ? 'many' : paper.count > 5 ? 'some' : 'few'
  const rail = el('div','trend-touch-rail')
  rail.setAttribute('role','group')
  rail.setAttribute('aria-label','点选'+CH[side])
  frame.append(el('span','trend-rail-label',side === 'high' ? '高点' : '低点'),rail)
  for (const point of points) {
    const {index} = point
    const bar = bars[index]
    const chosen = touch.selected?.some(item=>item.index === index && item.part === side)
    const mark = dot(paper,index,bar[side],'touch-point')
    mark.toggleAttribute('data-chosen',!!chosen)
    mark.dataset.side = side
    const axisX = paper.x(index)
    const tip = paper.y(bar[side])
    const guide = segment(paper,'touch-guide',axisX,tip,axisX,side === 'high' ? 0 : 100)
    if (chosen) guide.setAttribute('data-highlight','')
    const button = el('button','trend-point-button')
    button.type = 'button'
    button.dataset.focus = 'trend-point-' + side + '-' + index
    button.setAttribute('aria-label',point.label ?? labelOf(index) + CH[side] + ' ' + price(bar[side]))
    button.setAttribute('aria-pressed',String(!!chosen))
    at(button,axisX)
    button.style.setProperty('--trend-pair',String(index % 2))
    button.style.setProperty('--trend-triplet',String(index % 3))
    const label = el('span','',String(index+1))
    label.setAttribute('aria-hidden','true')
    button.append(label)
    button.onclick = ()=>touch.onPick(index,side)
    const highlight = () => guide.setAttribute('data-highlight','')
    const calm = () => { if (!chosen && document.activeElement !== button) guide.removeAttribute('data-highlight') }
    button.onfocus = highlight
    button.onpointerenter = highlight
    button.onblur = calm
    button.onpointerleave = calm
    rail.append(button)
  }
  return frame
}

/** 点击图中的点和点上、下缘的日期按钮是同一个动作。
 * @param {Paper} paper @param {TrendView} view */
function directPick(paper,{touch,bars}) {
  if (!touch) return
  paper.track.dataset.clickable = ''
  paper.track.onclick = event=>{
    if (event.target instanceof Element && event.target.closest('button,[role="slider"]')) return
    const bounds = paper.track.getBoundingClientRect()
    let chosen = null
    let nearest = 15
    for (const {index,part} of touch.points) {
      const bar = bars[index]
      if (!bar) continue
      const x = bounds.left + bounds.width * paper.x(index) / 100
      const y = bounds.top + bounds.height * paper.y(bar[part]) / 100
      const distance = Math.hypot(x-event.clientX,y-event.clientY)
      if (distance > nearest) continue
      nearest = distance
      chosen = {index,part}
    }
    if (chosen) touch.onPick(chosen.index,chosen.part)
  }
}

/** @param {number} step */
function stepText(step) {
  if (step === 0) return '走平'
  return '每天' + (step > 0 ? '升 ' : '降 ') + price(Math.abs(step))
}

/** @param {HTMLElement} root @param {Paper} paper @param {Drag} drag */
function endpoint(root,paper,drag) {
  if (drag.index < 1 || drag.index >= paper.count) return
  const handle = el('span','trend-endpoint')
  const anchor = dot(paper,drag.index,drag.price,'end-point')
  const x = paper.x(drag.index)
  const y = paper.y(drag.price)
  at(handle,x,y)
  anchor.dataset.side = handle.dataset.side = drag.side
  handle.dataset.focus = 'trend-drag-' + drag.side
  const double=svg('svg',{viewBox:'0 0 18 20',width:18,height:20,'aria-hidden':'true'})
  double.append(svg('path',{d:'M4 7 L9 2 L14 7 M9 2 V18 M4 13 L9 18 L14 13',
    fill:'none',stroke:'currentColor','stroke-width':1.8,'stroke-linecap':'round','stroke-linejoin':'round'}))
  handle.append(double)
  handle.tabIndex = 0
  handle.setAttribute('role','slider')
  handle.setAttribute('aria-orientation','vertical')
  handle.setAttribute('aria-label',drag.label ?? (drag.side === 'upper' ? '上边每天的变化' : '下边每天的变化'))
  handle.setAttribute('aria-valuemin','-1')
  handle.setAttribute('aria-valuemax','1')
  handle.setAttribute('aria-valuenow',String(drag.step))
  handle.setAttribute('aria-valuetext',stepText(drag.step))
  paper.track.append(handle)
  const clampStep = value => offset(Math.round(value * 2) / 2,-1,1) || 0
  handle.onkeydown = event=>{
    const increments = {ArrowUp:.5,ArrowRight:.5,ArrowDown:-.5,ArrowLeft:-.5,PageUp:1,PageDown:-1}
    const delta = increments[event.key]
    if (delta == null && event.key !== 'Home' && event.key !== 'End') return
    event.preventDefault()
    drag.onChange(event.key === 'Home' ? -1 : event.key === 'End' ? 1 : clampStep(drag.step+delta))
  }
  handle.onpointerdown = event=>{
    if ((event.isTrusted && !event.isPrimary) || event.button !== 0 || !drag.onPreview) return
    event.preventDefault()
    handle.focus({preventScroll:true})
    const height = paper.track.getBoundingClientRect().height * .74
    if (!height) return
    const {clientY:startY,pointerId} = event
    const pricePerPixel = (paper.axis.max - paper.axis.min) / height
    let step = drag.step
    if (event.isTrusted) root.setPointerCapture(pointerId)
    /** @param {PointerEvent} move */
    function update(move) {
      if (move.pointerId !== pointerId) return
      const next = clampStep(drag.step + (startY - move.clientY) * pricePerPixel / drag.index)
      if (next === step) return
      step = next
      drag.onPreview(next)
    }
    /** @param {PointerEvent} end */
    function finish(end) {
      if (end.pointerId !== pointerId) return
      if (end.type === 'pointerup') update(end)
      root.removeEventListener('pointermove',update)
      root.removeEventListener('pointerup',finish)
      root.removeEventListener('pointercancel',finish)
      root.removeEventListener('lostpointercapture',finish)
      if (end.type !== 'pointerup') drag.onPreview(null)
      else if (step !== drag.step) drag.onChange(step)
    }
    root.addEventListener('pointermove',update)
    root.addEventListener('pointerup',finish)
    root.addEventListener('pointercancel',finish)
    root.addEventListener('lostpointercapture',finish)
  }
}

/** 标尺旁只念已经出现的交易日。未收盘的那一格不能进日期框。
 * @param {Paper} paper @param {TrendView} view */
function dayReading(paper,{bars}) {
  const group=el('div','trend-quote')
  const dates=el('select','chart-select')
  const value=el('output','')
  const known=bars.flatMap((bar,i)=>bar?[i]:[])
  dates.setAttribute('aria-label','逐日查收盘和涨跌')
  value.setAttribute('aria-live','polite')
  for (const index of known) {
    const option=el('option','',labelOf(index))
    option.value=String(index)
    option.selected=index===known.at(-1)
    dates.append(option)
  }
  const cursor=el('span','trend-cursor')
  cursor.setAttribute('aria-hidden','true')
  paper.track.prepend(cursor)
  const show=index=>{
    const bar=bars[index]
    if (!bar) return
    const delta=bar.previous==null?null:bar.close-bar.previous
    const change=changeText(delta,'元')
    const tag=el('strong','',change)
    if (delta!=null) tag.dataset.tone=tone(delta)
    value.replaceChildren('收 '+price(bar.close)+'　',tag)
    at(cursor,paper.x(index))
    cursor.style.width=100/paper.count+'%'
  }
  dates.onchange=()=>show(Number(dates.value))
  show(known.at(-1))
  group.append(dates,value)
  return group
}

/** 传进已经揭开的日线。null 和 cover 只留格子，partial 只接受被揭出的盘中价。
 * 发生拖动预览时把上次返回的节点传回来，整个手势都由它保持指针捕获。
 * @param {TrendView} view @param {HTMLElement} [previous] */
export function trendPaper(view,previous) {
  const root = previous ?? el('section','trend-paper')
  if (view.partial && view.bars[view.partial.index]) {
    const index = view.partial.index
    view = {...view,bars:view.bars.map((bar,i)=>i === index ? null : bar)}
  }
  root.setAttribute('aria-label','模拟数据走势图')
  root.replaceChildren()
  const count = Math.max(1,view.bars.length + Math.max(0,view.cover ?? 0),
    view.partial ? view.partial.index + 1 : 0)
  const {frame,paper} = graph(view.axis ?? autoAxis(view),count)
  drawBars(paper,view)
  const edges = el('div','trend-edge-tags')
  const lines = view.lines ?? []
  // 通道右端留独立的名字栏，价格点和日期轴仍在同一列。
  const outside=lines.some(edge=>edge.label==='上边' && edge.to.index===6 ||
    edge.label==='第二条线' && edge.to.index===7)
  root.classList.toggle('trend-channel',outside)
  if (outside) paper.track.dataset.outside='yes'
  root.classList.toggle('trend-drag-labels',!!view.drag?.length)
  if (view.drag?.length) paper.track.dataset.labels='left'
  lines.forEach((edge,index)=>edges.append(drawEdge(paper,edge,index,true)))
  const above = pointRail(paper,view,'high')
  const below = pointRail(paper,view,'low')
  const readings = markReadings(paper,view)
  directPick(paper,view)
  for (const drag of view.drag ?? []) endpoint(root,paper,drag)
  if (edges.childElementCount) root.append(edges)
  if (above) root.append(above)
  root.append(frame)
  if (below) root.append(below)
  root.append(calendar(paper,view))
  if (view.bars.some(Boolean)) root.append(dayReading(paper,view))
  if (readings.childElementCount) root.append(readings)
  return root
}

/** @typedef {{index:number,price:number,label?:string}} SketchMark */
/** @param {number} count @param {Axis} axis @param {readonly Edge[]} lines
 * @param {readonly SketchMark[]} marks @param {string} [note] @param {number} [maskedThrough] */
function sketch(count,axis,lines,marks,note,maskedThrough=0) {
  const shell = el('div','trend-paper trend-sketch')
  const {frame,paper} = graph(axis,count)
  if (maskedThrough) maskedDays(paper,0,maskedThrough)
  const tags = el('div','trend-edge-tags')
  for (const [index,line] of lines.entries()) tags.append(drawEdge(paper,line,index))
  const read = el('div','trend-notes')
  for (const mark of marks) {
    const point = dot(paper,mark.index,mark.price,'read-point')
    point.dataset.state = 'chosen'
    if (mark.label) read.append(el('span','',mark.label))
  }
  if (tags.childElementCount) shell.append(tags)
  shell.append(frame)
  if (note) read.append(el('strong','trend-measure-label',note))
  if (read.childElementCount) shell.append(read)
  return shell
}

/** @param {string} label @param {number} x1 @param {number} y1 @param {number} x2
 * @param {number} y2 @param {{dashed?:boolean,tone?:'upper'|'lower',direction?:string,
 * reading?:number|string}} [options] @returns {Edge} */
function edge(label,x1,y1,x2,y2,options={}) {
  return {label,from:{index:x1,price:y1},to:{index:x2,price:y2},...options}
}

/** @param {0|1|2} index */
function guessExtension(index) {
  const answer = [49,50,51][index]
  const labels = ['接成水平','再走两天升 1 元','每天升 1 元']
  return sketch(5,{min:47,max:52,ticks:[48,50,52]},
    [edge('原来两点',0,48,2,49),edge('接到第 6 天',2,49,4,answer,
      {dashed:index !== 1,tone:'lower',direction:labels[index],reading:answer})],
    [{index:0,price:48,label:'第 2 天低 48 元'},{index:2,price:49,label:'第 4 天低 49 元'},
      {index:4,price:answer}])
}

/** @param {0|1|2} index */
function guessParallel(index) {
  const axis = {min:47,max:54,ticks:[48,50,52,54]}
  const low = edge('下边',0,48,2,49,{tone:'lower'})
  if (index === 0) {
    return sketch(3,axis,
      [edge('照搬下边',0,52,2,53,{tone:'upper',dashed:true}),low],
      [{index:0,price:52,label:'前高 52 元'},{index:2,price:52,label:'后高 52 元'}],
      '照搬会画到 53 元')
  }
  if (index === 1) return sketch(3,axis,[edge('上边',0,52,2,52),low],
    [{index:0,price:52},{index:2,price:52}],'两次高点都在 52 元')
  return sketch(3,axis,[low],[
    {index:0,price:48,label:'前低 48 元'},{index:2,price:49,label:'后低 49 元'}
  ],'下边升了 1 元')
}

/** @param {0|1|2} index */
function guessShape(index) {
  const axis = {min:46,max:54,ticks:[47,49,51,53]}
  const lower = edge('下边',0,47,4,49,{tone:'lower'})
  const upper = edge('上边',0,53,4,53)
  if (index === 0) return sketch(5,axis,[edge('假设上边下降',0,53,4,51,{dashed:true}),lower],
    [{index:4,price:53,label:'上边其实还在 53 元'}])
  if (index === 1) return sketch(5,axis,[upper,edge('假设下边走平',0,47,4,47,{tone:'lower',dashed:true})],
    [{index:4,price:49,label:'后低已经抬到 49 元'}])
  return sketch(5,axis,[upper,lower],
    [{index:0,price:47,label:'前低 47 元'},{index:4,price:49,label:'后低 49 元'}],
    '下边抬高，两边靠近')
}

/** @param {0|1|2} index */
function guessFlag(index) {
  const axis = {min:40,max:54,ticks:[42,46,50,54]}
  const face = [edge('小框上边',3,52,7,50),edge('小框下边',3,48,7,46,{tone:'lower'})]
  if (index === 1) {
    const pair = el('div','trend-guess-pair')
    for (const [label,first] of /** @type {[string,number][]} */ ([['前面连涨',42],['前面持平',50]])) {
      pair.append(sketch(8,axis,[edge(label,0,first,2,50),...face],
        [{index:0,price:first,label:tick(first)+' → 50 元'}]))
    }
    return pair
  }
  if (index === 0) return sketch(8,axis,[edge('假设前面连涨',0,42,2,50,{dashed:true}),...face],
    [],'左边这段还没给')
  return sketch(8,axis,face,[],'左边三天还盖着',3)
}

/** @param {0|1|2} index */
function guessBreak(index) {
  const axis = {min:48,max:55,ticks:[49,51,53,55]}
  const boundary = edge('上边',0,53,2,53,{reading:53})
  const lines = index === 2
    ? [boundary,edge('下边',0,49,2,49.5,{tone:'lower'})] : [boundary]
  if (index === 0) return sketch(3,axis,lines,[{index:1,price:54,label:'盘中最高 54 元'}],
    '最高越过 1 元')
  return sketch(3,axis,lines,[{index:1,price:53,label:'当天收 53 元'}],
    index === 1 ? '收盘刚好在线上' : '收盘仍在下边上方')
}

/** 开头选项只呈现当前猜法和核对它的价格。
 * @param {1|2|3|4|5} part @param {0|1|2} index */
export function trendGuess(part,index) {
  switch (part) {
    case 1: return guessExtension(index)
    case 2: return guessParallel(index)
    case 3: return guessShape(index)
    case 4: return guessFlag(index)
    case 5: return guessBreak(index)
  }
}
