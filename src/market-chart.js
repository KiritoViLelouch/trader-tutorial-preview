import {labReading} from './lab-readings.js'
import {keyed} from './legend.js'
import {button, el} from './dom.js'
import {money, whole} from './numbers.js'
import {svg, tone} from './widgets.js'
import {bodyEdges} from './candle-math.js'

/** @typedef {'元'|'点'} Unit */
/** @typedef {{open:number,high:number,low:number,close:number,volume?:number|null,label:string,previous?:number|null,previousIsReference?:boolean}} Bar */
/** @typedef {'upper'|'body'|'lower'|'volume'|'open'|'close'|'high'|'low'} Part */
/** @typedef {'open'|'high'|'low'|'close'|'volume'|'change'} Reading */
/** @typedef {{price:number,label?:string,from?:number,to?:number}} Baseline */
/** @typedef {{label:string,values:readonly (number|null)[],style?:number}} Line */
/** @typedef {{
 * bars:readonly (Bar|null)[], selected?:number|null, unit?:Unit,title?:string,note?:string,
 * alt?:string, part?:Part, reads?:readonly Reading[], volume?:boolean, compareTo?:'previous'|'open',
 * merged?:Bar|null, cover?:number, empty?:string, priceRange?:{min:number,max:number,ticks?:readonly number[]},
 * baseline?:Baseline, baselines?:readonly Baseline[], divider?:{after:number,label?:string},
 * connector?:{from:number,to?:number,price:number,label?:string},
 * fold?:{from:number,to:number,label?:string},
 * band?:{from:number,to:number,low:number,high:number},
 * pins?:readonly {index:number,price:number}[],
 * emphasis?:readonly number[], volumeThreshold?:{amount:number,label:string,ceiling?:number},
 * gap?:{left:number,right:number,lower:number,upper:number,label?:string,reverse?:boolean},
 * measure?:{index?:number,from:number,to:number,label?:string},
 * hideWicks?:readonly number[], showBars?:boolean, lines?:readonly Line[], points?:readonly number[]
 * }} ChartView */
/** @typedef {{bar:Bar|null,index:number,x:number,width:number,merged:boolean}} Column */
/** @typedef {{columns:Column[],width:number,coverStart:number,coverWidth:number,main:number}} Layout */
/** @typedef {{min:number,max:number,ticks:readonly number[]}} PriceAxis */

const fields = {open:'开',high:'高',low:'低',close:'收',volume:'成交',change:'较昨收'}
const prices = {open:'开盘价',high:'最高价',low:'最低价',close:'收盘价',volume:'成交量'}
const points = {open:'开盘点位',high:'最高点位',low:'最低点位',close:'收盘点位',volume:'成交量'}
const pricePad = {top:8,bottom:92}

/** @param {ChartView} view @param {boolean} sketch @returns {Layout} */
function geometry(view, sketch) {
  const total = sketch ? (view.merged ? 6 : 5) : 12
  const max = total - (view.merged ? 1 : 0)
  const bars = view.bars.slice(0, max)
  const cover = Math.max(0, Math.min(max - bars.length, Math.trunc(view.cover ?? 0)))
  const main = bars.length + cover
  const width = 100 / Math.max(1, main + (view.merged ? 1.55 : 0))
  const columns = bars.map((bar, index) => ({bar,index,x:width * (index + .5),width,merged:false}))
  if (view.merged) columns.push({bar:view.merged,index:view.bars.length,
    x:width * (main + 1.05),width,merged:true})
  return {columns,width,coverStart:bars.length * width,coverWidth:cover * width,main}
}

/** @param {ChartView} view @param {Layout} layout @returns {PriceAxis} */
function chartAxis(view, layout) {
  if (view.priceRange && view.priceRange.max > view.priceRange.min) {
    const {min,max,ticks} = view.priceRange
    return {min,max,ticks:ticks ?? Array.from({length:5}, (_, i) => min + (max - min) * i / 4)}
  }
  const prices = layout.columns.flatMap(({bar}) => bar ? [bar.low,bar.high] : [])
  for (const line of view.lines ?? []) {
    for (const {bar,index,merged} of layout.columns) {
      const value = line.values[index]
      if (bar && !merged && value != null) prices.push(value)
    }
  }
  if (view.baseline) prices.push(view.baseline.price)
  for (const rule of view.baselines ?? []) prices.push(rule.price)
  const shown = coordinates(layout)
  if (view.measure && (view.measure.index === undefined || shown(view.measure.index) !== undefined))
    prices.push(view.measure.from, view.measure.to)
  if (view.gap && shown(view.gap.left) !== undefined && shown(view.gap.right) !== undefined)
    prices.push(view.gap.lower, view.gap.upper)
  if (view.connector && shown(view.connector.from) !== undefined &&
      shown(view.connector.to ?? view.bars.length) !== undefined) prices.push(view.connector.price)
  if (!prices.length) return {min:0,max:1,ticks:[]}

  const low = Math.min(...prices)
  const high = Math.max(...prices)
  const raw = Math.max(.01, (high - low || Math.max(.2, Math.abs(high) * .014)) / 3)
  const magnitude = 10 ** Math.floor(Math.log10(raw))
  const step = ( [1,2,2.5,5,10].find(next => next * magnitude >= raw) ?? 10) * magnitude
  const first = Math.floor(low / step)
  const last = Math.max(first + 1, Math.ceil(high / step))
  const ticks = Array.from({length:last - first + 1}, (_, i) => (first + i) * step)
  return {min: first * step - step * .33,max:last * step + step * .33,ticks}
}

/** @param {HTMLElement} node @param {number} top @param {number} [height] */
function atHeight(node, top, height) {
  node.style.insetBlockStart = top + '%'
  if (height !== undefined) node.style.blockSize = Math.max(0, height) + '%'
}

/** @param {HTMLElement} node @param {number} x */
function atX(node, x) {
  node.style.insetInlineStart = x + '%'
}

/** @param {number} value @param {Unit} unit */
function priceText(value, unit) {
  return money(value) + ' ' + unit
}

/** @param {number} value */
function tickText(value) {
  const digits = Number.isInteger(value) ? 0 : Number.isInteger(value * 10) ? 1 : 2
  return money(value,digits)
}

/**
 * @param {Column} column
 * @param {ChartView} view
 */
function dailyMovement(column, view) {
  if (!column.bar) return null
  const before = column.bar.previous === undefined && !column.merged
    ? view.bars[column.index - 1]?.close : column.bar.previous
  return before == null ? null : column.bar.close - before
}

/** @param {Column} column @param {ChartView} view */
function compared(column, view) {
  if (view.compareTo === 'open' && column.bar) return column.bar.close-column.bar.open
  return dailyMovement(column,view)
}

/** @param {number|null} change @param {Unit} unit */
export function changeText(change, unit, open=false) {
  if (change == null) return ''
  const absolute = money(Math.abs(change))
  if (absolute==='0.00') return open?'和今开一样':'和昨收一样'
  return (change>0?'涨 ':'跌 ')+absolute+' '+unit
}

/**
 * @param {Column} column @param {ChartView} view @param {boolean} selected
 * @param {(price:number)=>number} yOf
 */
function candleMark(column, view, selected, yOf) {
  const node = el('div','market-column')
  atX(node,column.x)
  node.style.inlineSize = column.width + '%'
  node.toggleAttribute('data-selected',selected)
  node.toggleAttribute('data-merged',column.merged)
  node.toggleAttribute('data-match',!!view.emphasis?.includes(column.index))
  const bar = column.bar
  if (!bar || view.showBars === false) return node
  const comparison = dailyMovement(column, view)
  node.dataset.tone = comparison === null ? '' : tone(comparison)
  node.dataset.index = String(column.index)
  const {top,bottom} = bodyEdges(bar)
  const parts = [
    {name:'upper',top:bar.high,bottom:top},
    {name:'body',top,bottom},
    {name:'lower',top:bottom,bottom:bar.low}
  ]
  const hiddenWicks = view.hideWicks?.includes(column.index)
  for (const part of parts) {
    const isBody = part.name === 'body'
    if (!isBody && hiddenWicks) continue
    const mark = el('span', isBody ? 'market-body' : 'market-wick')
    mark.dataset.part = part.name
    mark.toggleAttribute('data-lit', selected && view.part === part.name && (isBody || part.top!==part.bottom))
    if (isBody) mark.dataset.shape = bar.close > bar.open ? 'hollow' : bar.close < bar.open ? 'solid' : 'flat'
    atHeight(mark,yOf(part.top),yOf(part.bottom)-yOf(part.top))
    node.append(mark)
  }
  if (selected && view.part && (view.part === 'open' || view.part === 'close' ||
      view.part === 'high' || view.part === 'low')) {
    const point = el('span','market-candle-pin')
    atHeight(point,yOf(bar[view.part]))
    node.append(point)
  }
  return node
}

/**
 * @param {HTMLElement} band @param {Layout} layout @param {ChartView} view @param {Column|undefined} selected
 */
function volumeMarks(band, layout, view, selected) {
  const threshold=view.volumeThreshold
  const maximum = Math.max(1, threshold?.amount ?? 0, threshold?.ceiling ?? 0,
    ...layout.columns.map(column => column.bar?.volume ?? 0))
  if (threshold) {
    const line=el('span','market-threshold')
    line.style.insetBlockEnd=threshold.amount/maximum*90+'%'
    band.append(line)
  }
  for (const column of layout.columns) {
    const count = column.bar?.volume
    if (count == null) continue
    const holder = el('div','market-column')
    atX(holder,column.x)
    holder.style.inlineSize = column.width + '%'
    holder.toggleAttribute('data-selected',column === selected)
    holder.toggleAttribute('data-merged',column.merged)
    holder.toggleAttribute('data-match',!!view.emphasis?.includes(column.index))
    const movement = dailyMovement(column,view)
    holder.dataset.tone = movement == null ? '' : tone(movement)
    const mark = el('span','market-volume-bar')
    mark.toggleAttribute('data-lit',column === selected && view.part === 'volume')
    mark.style.blockSize = count / maximum * 90 + '%'
    if (count === 0) mark.classList.add('market-volume-zero')
    holder.append(mark)
    band.append(holder)
  }
}

/** @param {HTMLElement} body @param {Layout} layout */
function shadeCover(body, layout) {
  if (!layout.coverWidth) return
  const cover = el('span','market-cover')
  atX(cover,layout.coverStart)
  cover.style.inlineSize = layout.coverWidth + '%'
  body.append(cover)
}

/** @param {SVGSVGElement} layer @param {string} style @param {number} x1 @param {number} y1 @param {number} x2 @param {number} y2 */
function ruleLine(layer, style, x1,y1,x2,y2) {
  layer.append(svg('line',{class:style,x1,y1,x2,y2}))
}

/** @param {Layout} layout */
function coordinates(layout) {
  /** @param {number} index */
  return index => layout.columns.find(column => column.index === index && column.bar)?.x
}

/** @param {ChartView} view @param {Layout} layout @param {Column|undefined} selected
 * @param {SVGSVGElement} bottom @param {SVGSVGElement} top @param {(value:number)=>number} yOf */
function annotations(view,layout,selected,bottom,top,yOf) {
  const center = coordinates(layout)
  if (view.band) {
    const {from,to,low,high}=view.band
    const x1=center(from)
    const x2=center(to)
    if (x1!==undefined && x2!==undefined) {
      bottom.append(svg('rect',{class:'market-fold',x:x1-layout.width*.36,y:yOf(high),
        width:x2-x1+layout.width*.72,height:Math.max(1,yOf(low)-yOf(high))}))
    }
  }
  for (const point of view.pins??[]) {
    const x=center(point.index)
    if (x===undefined) continue
    const y=yOf(point.price)
    ruleLine(top,'market-gap-mark',x-2.5,y,x+2.5,y)
  }
  if (view.fold) {
    const {from,to} = view.fold
    const x1 = center(from)
    const x2 = center(to)
    if (x1 !== undefined && x2 !== undefined)
      bottom.append(svg('rect',{class:'market-fold',x:Math.max(0,x1-layout.width*.43),y:pricePad.top,
        width:Math.abs(x2-x1)+layout.width*.86,height:pricePad.bottom-pricePad.top}))
  }

  if (layout.columns.some(column=>column.merged) && layout.main)
    ruleLine(bottom,'market-divider',layout.width*(layout.main+.28),0,layout.width*(layout.main+.28),100)
  if (view.divider && view.divider.after >= 0 && view.divider.after < layout.main) {
    const x = layout.width * (view.divider.after + 1)
    ruleLine(bottom,'market-divider',x,0,x,100)
  }
  const horizontal = [...(view.baselines ?? []),...(view.baseline ? [view.baseline] : [])]
  for (const {price,from,to} of horizontal) {
    const start = from === undefined ? 0 : center(from)
    const end = to === undefined ? 100 : center(to)
    const y = yOf(price)
    if (start !== undefined && end !== undefined) ruleLine(bottom,'market-baseline',start,y,end,y)
  }

  if (view.connector) {
    const {from,to,price} = view.connector
    const start = center(from)
    const end = center(to ?? view.bars.length)
    const y = yOf(price)
    if (start !== undefined && end !== undefined) {
      ruleLine(bottom,'market-connector',start,y,end,y)
      ruleLine(top,'market-connector',start-.8,y,start+.8,y)
      ruleLine(top,'market-connector',end-.8,y,end+.8,y)
    }
  }

  if (view.gap) {
    const {left,right,lower,upper} = view.gap
    const x1 = center(left)
    const x2 = center(right)
    if (x1 !== undefined && x2 !== undefined) {
      const edge = Math.min(layout.width*.19,2.4)
      const start = x1 + edge
      const end = x2 - edge
      const mid = (start+end)/2
      const floor = yOf(lower)
      const ceiling = yOf(upper)
      ruleLine(bottom,'market-gap-leader',view.gap.reverse?x2:x1,floor,mid,floor)
      ruleLine(bottom,'market-gap-leader',view.gap.reverse?x1:x2,ceiling,mid,ceiling)
      ruleLine(top,'market-gap-mark',mid,floor,mid,ceiling)
      ruleLine(top,'market-gap-mark',mid-edge,floor,mid+edge,floor)
      if (floor !== ceiling) ruleLine(top,'market-gap-mark',mid-edge,ceiling,mid+edge,ceiling)
    }
  }

  if (view.measure) {
    const {from,to,index} = view.measure
    const at = index === undefined ? selected?.x : center(index)
    if (at !== undefined) {
      const x = at + layout.width*.29
      const a=yOf(from)
      const b=yOf(to)
      ruleLine(top,'market-gap-mark',x,a,x,b)
      ruleLine(top,'market-gap-mark',x-1,a,x+1,a)
      if (a !== b) ruleLine(top,'market-gap-mark',x-1,b,x+1,b)
    }
  }
}

/** @param {ChartView} view @param {Layout} layout @param {SVGSVGElement} layer @param {(price:number)=>number} yOf */
function drawLines(view,layout,layer,yOf) {
  for (const [level,line] of (view.lines ?? []).entries()) {
    const segments = []
    const points=[]
    let ink = false
    for (const column of layout.columns) {
      if (column.merged) continue
      const value = line.values[column.index]
      if (value == null || !column.bar) {
        ink = false
        continue
      }
      segments.push((ink ? 'L' : 'M')+column.x+' '+yOf(value))
      if (view.points?.includes(column.index)) points.push('M'+column.x+' '+yOf(value)+'h.01')
      if (!ink) segments.push('l0.01 0')
      ink = true
    }
    if (segments.length)
      layer.append(svg('path',{class:'market-average','data-series':line.style??level,d:segments.join(' ')}))
    if (points.length) {
      layer.append(svg('path',{class:'market-average-halo',d:points.join(' ')}),
        svg('path',{class:'market-average-point','data-series':line.style??level,d:points.join(' ')}))
    }
  }
}

/** @param {string} style */
function overlay(style) {
  return svg('svg',{class:'market-layer '+style,viewBox:'0 0 100 100',
    preserveAspectRatio:'none','aria-hidden':'true',focusable:'false'})
}

/** @param {Layout} layout @param {Column|undefined} selected */
function dates(layout, selected) {
  const band = el('div','market-dates')
  band.setAttribute('aria-hidden','true')
  const full = layout.columns.filter(column=>column.bar)
  const merged = full.find(column=>column.merged)
  const regular = full.filter(column=>!column.merged)
  const candidates = [...new Set([selected,regular[0],regular.at(-1),merged])]
    .filter(column=>column?.bar)
  const placed = []
  for (const column of candidates) {
    if (!column?.bar) continue
    const center=Math.max(8,Math.min(92,column.x))
    if (placed.some(x=>Math.abs(x-center)<17)) continue
    const label = el('span','market-date',column.bar.label)
    label.toggleAttribute('data-selected',column===selected)
    atX(label,center)
    band.append(label)
    placed.push(center)
  }
  return band
}

/** @param {ChartView} view @param {Column|undefined} column @param {Unit} unit */
function readout(view,column,unit) {
  const result = el('dl','market-readout')
  if (!column?.bar) return result
  const {bar} = column
  /** @type {readonly Reading[]} */
  const picks = view.reads ?? (bar.volume == null ? ['close','change'] : ['close','change','volume'])
  for (const key of picks.slice(0,3)) {
    const delta = compared(column,view)
    if (key==='change' && delta==null) continue
    const field = el('div','market-readout-field')
    const reference = key==='change' && view.compareTo!=='open' && bar.previousIsReference && bar.previous!=null
    const label = reference ? '较参考价 '+priceText(bar.previous,unit) :
      key === 'change' && view.compareTo === 'open' ? '较今开' : fields[key]
    const reading = key !== 'change' ? (unit==='点' ? points : prices)[key] :
      reference ? '和参考价 '+priceText(bar.previous,unit)+'比' :
      view.compareTo==='open' ? '和今天开盘时比' : '和前一天收盘时比'
    field.append(labReading(el('dt','',label),reading))
    const value = reference && delta===0 ? '持平' :
      key === 'change' ? changeText(delta,unit,view.compareTo==='open') :
      key === 'volume' ? bar.volume == null ? '缺成交量' : whole(bar.volume)+' 股' :
      priceText(bar[key],unit)
    const amount = el('dd','',value)
    if (key === 'change' && delta != null) {
      amount.dataset.tone=tone(delta)
      if (money(Math.abs(delta))==='0.00') labReading(amount,'没有变化')
    }
    if (key === 'volume' && bar.volume == null) labReading(amount,'还没查到成交量')
    field.append(amount)
    result.append(field)
  }
  return result
}

/** @param {string} key @param {string} label @param {()=>void} run @param {string} style */
function control(key,label,run,style) {
  const item = button(label,run,'market-control '+style)
  item.dataset.focus = key
  return item
}

/** @param {HTMLElement} target @param {Column[]} columns @param {Column|undefined} selected
 * @param {(index:number)=>void} onPick */
function picking(target,columns,selected,onPick) {
  const chosen = Math.max(0,columns.findIndex(column=>column===selected))
  const plotPick = el('button','market-control market-plot-pick')
  plotPick.type = 'button'
  plotPick.dataset.focus = 'market-plot'
  const label = selected?.bar?.label ?? columns[0].bar?.label ?? ''
  const when = /^\d+$/.test(label) ? '第 '+label+' 天' : label.replace(/^前段 (\d+)$/, '前一段的第 $1 天')
  plotPick.setAttribute('aria-label', '现在选中的是'+when+'的 K 线。按左右方向键，可以换一根看。')
  plotPick.onclick = event => {
    if (!event.detail) {
      onPick(columns[chosen].index)
      return
    }
    const {left,width} = target.getBoundingClientRect()
    const x = (event.clientX-left)/width*100
    const nearest = columns.reduce((a,b)=>Math.abs(a.x-x)<=Math.abs(b.x-x)?a:b)
    if (Math.abs(nearest.x-x) <= nearest.width/2) onPick(nearest.index)
  }
  plotPick.onkeydown = event => {
    const keys = ['ArrowLeft','ArrowRight','Home','End']
    if (!keys.includes(event.key)) return
    event.preventDefault()
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? columns.length-1 :
      chosen+(event.key === 'ArrowLeft' ? -1 : 1)
    onPick(columns[Math.max(0,Math.min(columns.length-1,next))].index)
  }
  target.append(plotPick)
  const ends = ['看前一根 K 线','看后一根 K 线'].map((label,index)=>{
    const next = chosen+(index ? 1 : -1)
    const valid = next >= 0 && next < columns.length
    const item = control(index?'market-next':'market-prev',index?'›':'‹',()=>{
      if (valid) onPick(columns[next].index)
    },'market-step')
    item.setAttribute('aria-label',label)
    item.setAttribute('aria-disabled',String(!valid))
    return item
  })
  return ends
}

/** @param {ChartView} view @param {boolean} sketch @param {(index:number)=>void} [onPick] */
function render(view,sketch,onPick) {
  const node = el('figure',sketch?'market-chart market-sketch':'market-chart')
  if (view.alt) node.setAttribute('aria-label',view.alt)
  const unit = view.unit ?? '元'
  const layout = geometry(view,sketch)
  const known = layout.columns.filter(column=>column.bar)
  node.dataset.count = String(known.length)
  const selectable = known.filter(column=>!column.merged)
  const selected = view.selected === null ? undefined :
    known.find(column=>column.index===view.selected) ?? (view.selected === undefined ? selectable.at(-1) ?? known.at(-1) : undefined)
  const showVolume = view.volume ?? (!sketch && known.some(column=>column.bar?.volume!=null))
  const priceAxis = chartAxis(view,layout)
  const yOf = (/** @type {number} */ price) =>
    100 - pricePad.top - (price-priceAxis.min)/(priceAxis.max-priceAxis.min)*(pricePad.bottom-pricePad.top)

  if (!sketch || view.title || view.note) {
    const caption = el('figcaption','market-caption')
    caption.append(el('strong','',view.title ?? 'K 线'))
    const units = el('span','market-units','价格 · '+unit+(showVolume?'　成交量 · 股':''))
    caption.append(units)
    if (view.note) caption.append(el('p','market-note',view.note))
    node.append(caption)
  }

  const show = el('div','market-frame')
  const axis = el('div','market-axis')
  const area = el('div','market-area')
  const price = el('div','market-price-plot')
  const bottom = overlay('market-under')
  const top = overlay('market-over')
  const marks = el('div','market-candles')
  axis.setAttribute('aria-hidden','true')
  marks.setAttribute('aria-hidden','true')
  for (const tick of priceAxis.ticks) {
    const y = yOf(tick)
    if (y < 0 || y > 100) continue
    const label = el('span','market-tick',tickText(tick))
    atHeight(label,y)
    axis.append(label)
    ruleLine(bottom,'market-gridline',0,y,100,y)
  }
  for (const column of layout.columns)
    marks.append(candleMark(column,view,column===selected,yOf))
  annotations(view,layout,selected,bottom,top,yOf)
  drawLines(view,layout,top,yOf)
  price.append(bottom,marks,top)
  if (view.cover) shadeCover(price,layout)
  if (!known.length) price.append(el('p','market-empty',view.empty ?? '没有记录'))
  area.append(price)
  if (showVolume) {
    const volume = el('div','market-volume')
    volume.setAttribute('aria-hidden','true')
    volumeMarks(volume,layout,view,selected)
    shadeCover(volume,layout)
    area.append(volume)
  }
  area.append(dates(layout,selected))
  show.append(axis,area)
  node.append(show)

  let steps = []
  if (!sketch && onPick && selectable.length) steps = picking(area,selectable,selected,onPick)
  if (!sketch && (selected || steps.length)) {
    const info = el('div','market-controls')
    if (steps.length && selectable.length > 1) info.append(steps[0])
    const center = el('div','market-reading')
    if (selected?.bar) {
      center.append(el('span','market-current-label',selected.bar.label), readout(view,selected,unit))
    }
    info.append(center)
    if (steps.length && selectable.length > 1) info.append(steps[1])
    node.append(info)
  }

  const x = coordinates(layout)
  const gapLabel = view.gap && x(view.gap.left) !== undefined && x(view.gap.right) !== undefined ? view.gap.label : ''
  const foldLabel = view.fold && x(view.fold.from) !== undefined && x(view.fold.to) !== undefined ? view.fold.label : ''
  const linked = view.connector && x(view.connector.from) !== undefined &&
    x(view.connector.to ?? view.bars.length) !== undefined ? view.connector.label : ''
  const labels = [...new Set([
    foldLabel, view.divider?.label, linked, gapLabel, view.volumeThreshold?.label,
    view.measure?.label, view.baseline?.label, ...(view.baselines ?? []).map(rule=>rule.label)
  ].filter(Boolean))]
  const lines = view.lines ?? []
  if (labels.length || lines.length) {
    const labelsRow = el('div','market-annotations')
    for (const label of labels) labelsRow.append(el('span','market-annotation',label))
    for (const [index,line] of lines.entries()) {
      const legend = el('span','market-line-label',line.label)
      legend.dataset.series = String(line.style??index)
      labelsRow.append(keyed(legend,legend.dataset.series==='2'?'dotted':Number(legend.dataset.series)%2?'dashed':'solid'))
    }
    node.append(labelsRow)
  }
  return node
}

/** @param {ChartView} view @param {(index:number)=>void} [onPick] @returns {HTMLElement} */
export function marketChart(view,onPick) {
  return render(view,false,onPick)
}

/** @param {ChartView} view @returns {HTMLElement} */
export function marketSketch(view) {
  return render(view,true)
}
