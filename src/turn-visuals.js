import {labReading} from './lab-readings.js'
import {keyed} from './legend.js'
import {action} from './experiment.js'
import {el} from './dom.js'
import {money, whole} from './numbers.js'
import {svg, tone} from './widgets.js'

/** @typedef {import('./market-chart.js').Bar} Bar */
/** @typedef {{min:number,max:number,ticks?:readonly number[]}} Axis */
/** @typedef {'close'|'high'|'low'} Field */
/** @typedef {{price:number,label?:string,from?:number,to?:number}} Rule */
/** @typedef {{index:number,part?:Field,label?:string,status?:'chosen'|'check'|'seen'}} Mark */
/** @typedef {{index:number,from:number,to:number,label?:string}} Measure */
/** @typedef {{index:number,part:'high'|'low'}} Touch */
/** @typedef {{lower:number,upper:number,from:number,to:number,touches?:readonly Touch[],label?:string}} Band */
/** @typedef {{
 * bars:readonly Bar[],axis?:Axis,cover?:number,slots?:number,positions?:readonly number[],
 * mode?:'line'|'candles'|'overview',selected?:number,candle?:number,onPick?:(index:number)=>void,
 * picks?:readonly number[],pinned?:readonly number[],lines?:readonly Rule[],marks?:readonly Mark[],band?:Band|null,
 * measures?:readonly Measure[],volume?:boolean,scale?:string,note?:string,
 * shortLabels?:readonly string[],wicksOnly?:boolean,shore?:boolean
 * }} TurnView
 */
/** @typedef {{index:number,slot:number,bar:Bar}} Visible */
/** @typedef {{root:HTMLElement,track:HTMLElement,art:SVGSVGElement,readings:HTMLElement,
 * x:(slot:number)=>number,y:(price:number)=>number,count:number}} Paper */

const names = {close:'收',high:'最高',low:'最低'}
const yuan = value => money(value) + ' 元'
const axisNumber = value => money(value,Number.isInteger(value) ? 0 : 2)

/** @param {TurnView} view @returns {Visible[]} */
function available({bars,positions}) {
  return bars.slice(0,12).flatMap((bar,index)=>{
    const slot = positions?.[index] ?? index
    return Number.isInteger(slot) && slot >= 0 && slot < 12 ? [{index,slot,bar}] : []
  }).sort((a,b)=>a.slot - b.slot)
}

/** @param {TurnView} view @param {readonly Visible[]} shown */
function chartAxis({axis,mode,candle,lines=[],band,measures=[]},shown) {
  if (axis && axis.min < axis.max) return axis
  const values = shown.flatMap(({bar,index})=>mode === 'candles' || candle === index
    ? [bar.low,bar.high] : [bar.close])
  for (const line of lines) values.push(line.price)
  for (const item of measures) {
    if (shown.some(point=>point.index === item.index)) values.push(item.from,item.to)
  }
  if (band && band.upper > band.lower) values.push(band.lower,band.upper)
  if (!values.length) return {min:0,max:1,ticks:[0,1]}
  const low = Math.min(...values)
  const high = Math.max(...values)
  const raw = Math.max(.5,(high-low) / 4)
  const step = [0.5,1,2,2.5,5,10,20].find(candidate=>candidate >= raw) ?? raw
  const min = Math.floor(low/step)*step
  const max = Math.max(min+step,Math.ceil(high/step)*step)
  return {min,max,ticks:Array.from({length:Math.round((max-min)/step)+1},(_,i)=>min+i*step)}
}

/** @param {Axis} axis @param {number} count @returns {Paper} */
function start(axis,count) {
  const root = el('section','turn-paper')
  const frame = el('div','turn-frame')
  const ruler = el('div','turn-ruler')
  const track = el('div','turn-track')
  const readings = el('div','turn-readings')
  const art = svg('svg',{class:'turn-drawing',viewBox:'0 0 100 100',preserveAspectRatio:'none',
    'aria-hidden':'true',focusable:'false'})
  const x = slot => (slot + .5) * 100 / count
  const y = price => 13 + (axis.max - price) * 74 / (axis.max - axis.min)
  const paper = {root,track,art,readings,x,y,count}
  ruler.append(el('span','turn-unit','元'))
  const ticks = [...(axis.ticks ?? [axis.min,(axis.min+axis.max)/2,axis.max])].sort((a,b)=>b-a)
  let last = -Infinity
  for (const value of ticks) {
    const position = y(value)
    if (position < 8 || position > 92) continue
    segment(paper,'gridline',0,position,100,position)
    if (position < 21 || position - last < 16) continue
    last = position
    const tick = el('span','turn-tick',axisNumber(value))
    tick.style.top = position + '%'
    ruler.append(tick)
  }
  for (let i=1;i<count;i++) {
    const divider = i * 100 / count
    segment(paper,'slotline',divider,0,divider,100)
  }
  track.append(art)
  frame.append(ruler,track)
  root.append(frame)
  return paper
}

/** @param {Paper} paper @param {string} cls @param {number} x1 @param {number} y1
 * @param {number} x2 @param {number} y2 */
function segment(paper,cls,x1,y1,x2,y2) {
  const mark = svg('line',{class:'turn-' + cls,x1,y1,x2,y2})
  paper.art.append(mark)
  return mark
}

/** @param {Paper} paper @param {number} slot @param {number} price @param {string} name */
function point(paper,slot,price,name) {
  const item = el('span','turn-' + name)
  item.style.left = paper.x(slot) + '%'
  item.style.top = paper.y(price) + '%'
  item.setAttribute('aria-hidden','true')
  paper.track.append(item)
  return item
}

/** 已知日期若隔过一天或多天，优先使用另给的前收。
 * @param {Visible} current @param {Visible} [previous] */
function dailyMove(current,previous) {
  const before = current.bar.previous ?? (previous?.slot === current.slot - 1 ? previous.bar.close : null)
  return before == null ? null : current.bar.close - before
}

/** @param {Paper} paper @param {Visible} current @param {number|null} move @param {boolean} [wicksOnly] */
function candleOn(paper,{bar,slot},move,wicksOnly=false) {
  const x = paper.x(slot)
  const wick = segment(paper,'wick',x,paper.y(bar.high),x,paper.y(bar.low))
  const fill = tone(move ?? 0)
  wick.setAttribute('data-tone',fill)
  if (wicksOnly) return
  const body = el('span','turn-body')
  const y1 = paper.y(Math.max(bar.close,bar.open))
  const y2 = paper.y(Math.min(bar.close,bar.open))
  body.style.left = x + '%'
  body.style.top = y1 + '%'
  body.style.height = (y2-y1) + '%'
  body.style.width = Math.min(8,62/paper.count) + '%'
  body.dataset.tone = fill
  body.dataset.kind = bar.close === bar.open ? 'flat' : bar.close > bar.open ? 'hollow' : 'solid'
  body.setAttribute('aria-hidden','true')
  paper.track.append(body)
}

/** @param {Paper} paper @param {readonly Visible[]} shown @param {TurnView} view */
function drawPrices(paper,shown,{mode,candle,wicksOnly,selected}) {
  for (let i=0;i<shown.length;i++) {
    const current = shown[i]
    const {bar,slot,index} = current
    const previous = shown[i-1]
    if (mode === 'candles') {
      candleOn(paper,current,dailyMove(current,previous),wicksOnly)
      continue
    }
    if (previous) {
      const change = bar.close - previous.bar.close
      const line = segment(paper,'trace',paper.x(previous.slot),paper.y(previous.bar.close),
        paper.x(slot),paper.y(bar.close))
      line.setAttribute('data-tone',tone(change))
    }
    point(paper,slot,bar.close,'close-dot')
    if (index === candle && mode !== 'overview') candleOn(paper,current,dailyMove(current,previous),wicksOnly)
  }
  const active = shown.find(item=>item.index === selected)
  if (active) {
    const focus = el('span','turn-active-slot')
    focus.style.left = paper.x(active.slot) + '%'
    focus.style.width = (100/paper.count) + '%'
    focus.setAttribute('aria-hidden','true')
    paper.track.prepend(focus)
  }
}

/** @param {Paper} paper @param {number} slot @param {number} length */
function mask(paper,slot,length) {
  if (length <= 0) return
  const block = el('span','turn-mask')
  block.style.left = (slot * 100 / paper.count) + '%'
  block.style.width = (length * 100 / paper.count) + '%'
  block.setAttribute('aria-hidden','true')
  paper.track.prepend(block)
  if (length >= 3) {
    const text = el('span','turn-mask-text','待揭')
    text.style.left = ((slot + length / 2) * 100 / paper.count) + '%'
    text.setAttribute('aria-hidden','true')
    paper.track.append(text)
  }
}

/** @param {Paper} paper @param {readonly Rule[]} lines */
function rules(paper,lines) {
  for (const line of lines) {
    const from = line.from == null ? 0 : paper.x(line.from)
    const to = line.to == null ? 100 : paper.x(line.to)
    const height = paper.y(line.price)
    segment(paper,'level',from,height,to,height)
    if (line.label) {
      const tag = el('span','turn-level-label')
      tag.append(keyed(el('span','',line.label),'dashed'),el('strong','',yuan(line.price)))
      paper.readings.append(tag)
    }
  }
}

/** @param {Paper} paper @param {Band|null|undefined} band @param {readonly Visible[]} shown */
function drawBand(paper,band,shown) {
  if (!band || band.upper <= band.lower || band.to <= band.from) return
  if (!shown.some(item=>item.slot === band.from) || !shown.some(item=>item.slot === band.to)) return
  const touches = (band.touches ?? []).map(({index,part})=>{
    const item = shown.find(item=>item.index === index)
    return item && {slot:item.slot,price:item.bar[part],part}
  })
  if (touches.some(touch=>!touch || (touch.part === 'high'
    ? touch.price > band.lower : touch.price < band.upper))) return
  const left = Math.max(0,(band.from+.1)*100/paper.count)
  const right = Math.min(100,(band.to+.9)*100/paper.count)
  const top = paper.y(band.upper)
  const bottom = paper.y(band.lower)
  paper.art.prepend(svg('rect',{class:'turn-empty-fill',x:left,y:top,width:right-left,height:bottom-top}))
  segment(paper,'empty-edge',left,top,right,top)
  segment(paper,'empty-edge',left,bottom,right,bottom)
  // 端点只画一次，由标过的高低价签画短横。
  paper.readings.append(el('strong','turn-gap-label',band.label ?? '共同空白 ' + yuan(band.upper-band.lower)))
}

/** @param {Paper} paper @param {readonly Visible[]} shown @param {TurnView} view */
function annotate(paper,shown,{marks=[],measures=[],selected,mode,candle,volume,note,shore}) {
  for (const mark of marks) {
    const item = shown.find(item=>item.index === mark.index)
    if (!item) continue
    const field = mark.part ?? 'close'
    const value = item.bar[field]
    const dot = point(paper,item.slot,value,shore?'gap-touch':'mark')
    dot.dataset.status = mark.status ?? 'check'
    const read = el('span','turn-mark-label',mark.label ?? item.bar.label + ' ' + names[field] + ' ' + yuan(value))
    read.dataset.status = dot.dataset.status
    if (shore) read.classList.add('turn-tip-label')
    paper.readings.append(read)
  }
  for (const {index,from,to,label} of measures) {
    const item = shown.find(point=>point.index === index)
    if (!item) continue
    const x = paper.x(item.slot) + (item.slot + 1 === paper.count ? -3 : 3)
    const y1 = paper.y(from)
    const y2 = paper.y(to)
    segment(paper,'measure',x,y1,x,y2)
    segment(paper,'measure',x-1.4,y1,x+1.4,y1)
    segment(paper,'measure',x-1.4,y2,x+1.4,y2)
    if (label) paper.readings.append(el('strong','turn-distance',label))
  }
  const at = shown.findIndex(item=>item.index === selected)
  const active = shown[at]
  if (active) {
    const info = el('span','turn-selection-note')
    const move = mode === 'overview' && at > 0
      ? active.bar.close - shown[at-1].bar.close : dailyMove(active,shown[at-1])
    if (!marks.some(mark=>mark.index === selected && (mark.part ?? 'close') === 'close')
      && candle !== selected) {
      const price = yuan(active.bar.close)
      info.append(labReading(el('strong','',active.bar.label + ' 收 ' + price),
        active.bar.label + ' 收盘价 ' + price))
    }
    if (move !== null) {
      const what = mode === 'overview' ? '较前一点 ' : '较昨收 '
      const delta = move > 0 ? '↑ 涨 ' + yuan(move) :
        move < 0 ? '↓ 跌 ' + yuan(-move) : '＝ 走平'
      const change = el('span','turn-change',what+delta)
      const compare = mode==='overview' ? '和前一个点比，' : '和前一天收盘时比，'
      labReading(change,compare+(move===0 ? '＝ 没有变化' : delta))
      change.dataset.tone = tone(move)
      info.append(change)
    }
    if (volume && active.bar.volume != null) {
      const size = whole(active.bar.volume) + ' 股'
      info.append(labReading(el('span','','成交 ' + size),'成交量 ' + size))
    }
    if (info.childElementCount) paper.readings.append(info)
  }
  if (candle != null && mode !== 'overview') {
    const item = shown.find(point=>point.index === candle)
    if (item) {
      const {label,open,high,low,close} = item.bar
      const prices = el('span','turn-four',label + ' · 开 ' + money(open) + '　高 ' + money(high) +
        '　低 ' + money(low) + '　收 ' + yuan(close))
      paper.readings.append(labReading(prices,label + ' · 开盘价 ' + yuan(open) + '，最高价 ' + yuan(high) +
        '，最低价 ' + yuan(low) + '，收盘价 ' + yuan(close)))
    }
  }
  if (note) paper.readings.append(el('span','turn-note',note))
}

/** @param {Paper} paper @param {readonly Visible[]} shown @param {TurnView} view */
function calendar(paper,shown,{mode,scale,shortLabels,cover=0}) {
  const frame = el('div','turn-frame turn-calendar')
  const days = el('div','turn-days')
  days.style.gridTemplateColumns = 'repeat(' + paper.count + ',minmax(0,1fr))'
  frame.append(el('span','turn-day-unit',mode === 'overview' ? '点' : '日'),days)
  const last = shown.at(-1)?.slot ?? -1
  for (let slot=0;slot<paper.count;slot++) {
    const item = shown.find(point=>point.slot === slot)
    const day = el('span','turn-day')
    if (item) {
      const full = item.bar.label
      const short = shortLabels?.[item.index] ?? full.match(/^第\s*([\d,]+)\s*[天日点]$/u)?.[1] ?? full
      const long = short.length > 3 && paper.count > 7
      const wide = long && (slot === shown[0]?.slot || slot === last) ||
        short.length > 2 && paper.count > 5 && (slot === shown[0]?.slot || slot === last)
      day.dataset.wide = String(wide)
      const visible = el('span','',long && !wide ? '·' : short)
      visible.setAttribute('aria-hidden','true')
      day.append(visible,el('span','sr-only',full))
    } else if (slot > last && slot <= last+cover) {
      day.textContent = '—'
      day.setAttribute('aria-hidden','true')
    } else {
      day.setAttribute('aria-hidden','true')
    }
    days.append(day)
  }
  paper.root.append(frame)
  if (cover > 0 || scale) {
    const period = el('div','turn-period')
    if (scale) period.append(el('strong','',scale))
    if (cover > 0) period.append(labReading(el('span','','右边还有未揭记录'),'右边还有几天没有揭开'))
    paper.root.append(period)
  }
}

/** @param {Paper} paper @param {readonly Visible[]} shown */
function volumeRow(paper,shown) {
  if (!shown.some(item=>item.bar.volume != null)) return
  const frame = el('div','turn-frame turn-volume')
  const row = el('div','turn-volume-row')
  const top = Math.max(1,...shown.map(item=>item.bar.volume ?? 0))
  for (const [i,item] of shown.entries()) {
    if (item.bar.volume == null) continue
    const bar = el('span','turn-volume-bar')
    bar.style.left = paper.x(item.slot) + '%'
    bar.style.width = Math.min(7,58/paper.count) + '%'
    bar.style.height = item.bar.volume/top*100 + '%'
    bar.dataset.tone = tone(dailyMove(item,shown[i-1]) ?? 0)
    bar.setAttribute('aria-hidden','true')
    row.append(bar)
  }
  frame.append(el('span','turn-day-unit','成交'),row)
  paper.root.append(frame)
}

/** @param {Paper} paper @param {readonly Visible[]} shown @param {TurnView} view */
function datePicker(paper,shown,{onPick,picks,selected,mode,pinned}) {
  if (!onPick) return
  const eligible = shown.filter(item=>picks == null || picks.includes(item.index))
  if (!eligible.length) return
  const title = mode === 'overview' ? '选整张图上的一个点' : '选择日期'
  paper.track.dataset.pickable = ''
  paper.track.addEventListener('click',event=>{
    const frame = paper.track.getBoundingClientRect()
    if (!frame.width) return
    const position = (event.clientX-frame.left)/frame.width*100
    const match = eligible.find(item=>Math.abs(paper.x(item.slot)-position)<=50/paper.count)
    if (match) onPick(match.index)
  })
  const group = el('div','turn-date-picker')
  group.setAttribute('role','group')
  group.setAttribute('aria-label',title)
  if (picks && eligible.length <= 4) {
    for (const {index,bar} of eligible) {
      const button = action('turn-date-'+index,bar.label,()=>onPick(index))
      button.setAttribute('aria-pressed',String(pinned ? pinned.includes(index) : index === selected))
      group.append(button)
    }
  } else {
    const select = el('select','chart-select turn-date-select')
    select.dataset.focus = 'turn-date'
    select.setAttribute('aria-label',title)
    if (!eligible.some(item=>item.index === selected)) {
      const prompt = el('option','',title)
      prompt.value = ''
      prompt.disabled = true
      prompt.selected = true
      select.append(prompt)
    }
    for (const {index,bar} of eligible) {
      const option = el('option','',bar.label)
      option.value = String(index)
      option.selected = index === selected
      select.append(option)
    }
    select.onchange = ()=>{ if (select.value !== '') onPick(Number(select.value)) }
    group.append(select)
  }
  paper.root.append(group)
}

/** @param {TurnView} view */
function drawPaper(view) {
  const shown = available(view)
  const last = shown.at(-1)?.slot ?? -1
  const count = Math.min(12,Math.max(1,view.slots ?? 0,last+1+(view.cover ?? 0)))
  const cover = Math.max(0,Math.min(view.cover ?? 0,count-last-1))
  const paper = start(chartAxis(view,shown),count)
  if (view.shore) paper.root.classList.add('turn-shore')
  paper.root.setAttribute('aria-label',view.mode === 'candles' ? '模拟数据 K 线图' :
    view.mode === 'overview' ? '模拟数据收盘总览' : '模拟数据收盘走势')
  mask(paper,last+1,cover)
  rules(paper,view.lines ?? [])
  drawBand(paper,view.band,shown)
  drawPrices(paper,shown,view)
  annotate(paper,shown,view)
  if (view.volume) volumeRow(paper,shown)
  calendar(paper,shown,{...view,cover})
  if (paper.readings.childElementCount) paper.root.append(paper.readings)
  datePicker(paper,shown,view)
  return paper
}

/** bars 只接收已经揭开的行情。positions 逐项给出实际槽位，points 的 index 始终指 bars。
 * 只画正的共同空带，贯穿两岸，触点可直接绑到影响带边的影线端。
 * @param {TurnView} view */
export function turnPaper(view) {
  const {root} = drawPaper(view)
  // 读屏逐日核对只能用已揭的记录。总览不把两点之间虚构为单根日线。
  const readings = el('ol','sr-only')
  const overview = view.mode === 'overview'
  readings.setAttribute('aria-label',overview ? '已给的收盘点' : '已揭的每日行情')
  labReading(readings,overview ? '图上各点的收盘价' : '已经看到的每天行情')
  for (const {bar} of available(view)) {
    const {label,open,high,low,close,volume} = bar
    const candle = view.mode === 'candles'
    const size = view.volume && volume != null ? whole(volume)+' 股' : ''
    const detail = candle ? '开 '+yuan(open)+'，高 '+yuan(high)+'，低 '+yuan(low)+'，' : ''
    const original = label+'，'+detail+'收 '+yuan(close)+(size ? '，成交 '+size : '')
    const prices = candle ? '开盘价 '+yuan(open)+'，最高价 '+yuan(high)+'，最低价 '+yuan(low)+'，' : ''
    const spoken = label+'，'+prices+'收盘价 '+yuan(close)+(size ? '，成交量 '+size : '')+'。'
    readings.append(labReading(el('li','',original),spoken))
  }
  root.append(readings)
  return root
}

/** @param {readonly number[]} values @param {'天'|'点'} [kind] @returns {Bar[]} */
function sketchBars(values,kind='天') {
  return values.map((close,index)=>{
    const open = values[index-1] ?? close
    return {close,open,high:Math.max(open,close),low:Math.min(open,close),label:'第 ' + (index+1) + ' ' + kind}
  })
}

/** @param {TurnView} view */
function picture(view) {
  const paper = drawPaper(view)
  paper.root.classList.add('turn-guess')
  return paper
}

/** @param {0|1|2} index */
function guessDouble(index) {
  const bars = sketchBars([46,50,54,51,54])
  /** @type {Mark[]} */
  const marks = index === 0 ? [{index:4,label:'已见第二次收 54 元'}] :
    [{index:2,label:'第一次收 54 元'},{index:4,label:'第二次收 54 元'}]
  if (index === 2) marks.push({index:3,label:'中间收 51 元'})
  const paper = picture({bars,marks,axis:{min:45,max:58,ticks:[46,50,54,58]},cover:3,
    note:index === 2 ? '右边仍有两种可能' : index === 0 ? '也能收 56 元 · 只是一种可能' : undefined})
  if (index === 0) {
    segment(paper,'possible',paper.x(4),paper.y(54),paper.x(5),paper.y(56))
    point(paper,5,56,'possible-dot')
  }
  return paper.root
}

/** @param {0|1|2} index */
function guessShoulders(index) {
  const bars = sketchBars([48,50,46,50,48])
  const axis = {min:45,max:51,ticks:[46,48,50]}
  if (index === 0) return picture({bars,axis,marks:[
    {index:0,label:'第一处低 48 元'},{index:2,label:'中间低 46 元'}],
    measures:[{index:0,from:46,to:48,label:'第一处还浅 2 元'}]}).root
  if (index === 1) return picture({bars,axis,marks:[{index:2,label:'头在中间的 46 元'}],
    measures:[{index:2,from:46,to:50,label:'离横线 4 元'}],
    lines:[{price:50,from:1,to:3}]}).root
  return picture({bars,axis,lines:[{price:50,label:'颈线',from:1,to:3}],
    marks:[{index:1,label:'前一次反弹'},{index:3,label:'后一次反弹'}]}).root
}

/** @param {0|1|2} index */
function guessTiming(index) {
  const quick = sketchBars([52,48,46,48,52])
  const slow = sketchBars([52,49,47,46,46,47,49,52])
  const axis = {min:45,max:53,ticks:[46,49,52]}
  if (index === 0) return picture({bars:quick,axis,slots:12,
    marks:[{index:2,label:'前图一次收 46 元'}]}).root
  if (index === 1) {
    const pair = el('div','turn-guess-pair')
    pair.append(picture({bars:quick,axis,slots:12,marks:[{index:2,label:'前图只到 46 元一次'}]}).root,
      picture({bars:slow,axis,slots:12,marks:[{index:3,label:'后图连收两天 46 元'},
        {index:4,label:'两旁还都经过 47 元'}]}).root)
    return pair
  }
  return picture({bars:sketchBars([52,52]),axis,slots:12,positions:[0,7],
    marks:[{index:0,label:'一样从 52 元出发'},{index:1,label:'一样回到 52 元'}],
    note:'中间的天数还没摊开'}).root
}

/** @param {0|1|2} index */
function guessIsland(index) {
  const bars = [
    {label:'岛上',open:48,high:49,low:46,close:47},
    {label:'右岸',open:51,high:51,low:49,close:51}
  ]
  /** @type {Mark[]} */
  const marks = [{index:0,part:'high',label:'岛上最高 49 元'},{index:1,part:'low',label:'右岸最低 49 元'}]
  const paper = picture({bars,axis:{min:45,max:52,ticks:[46,49,51]},mode:'candles',marks,
    wicksOnly:index === 2,
    note:index === 2 ? '只看两根影线的端点' : index === 1 ? '碰到，空白宽 0 元' : '两个 49 元对齐'})
  segment(paper,index === 1 ? 'measure' : 'level',paper.x(0),paper.y(49),paper.x(1),paper.y(49))
  return paper.root
}

/** @param {0|1|2} index */
function guessCalendar(index) {
  const shell = el('div','turn-paper turn-guess turn-guess-calendar')
  const strap = el('div','turn-week')
  const before = el('span','turn-outside',index === 0 ? '年初' : '之前？')
  const after = el('span','turn-outside',index === 0 ? '年末' : '之后？')
  strap.append(before)
  for (const day of ['一','二','三','四','五']) {
    const cell = el('span','turn-weekday','周'+day)
    if (day === '三') {
      cell.dataset.peak = ''
      cell.append(el('strong','','本周高'))
    }
    strap.append(cell)
  }
  if (index === 2) strap.append(el('span','turn-extra-day','再看一天'))
  strap.append(after)
  shell.append(strap,el('p','turn-guess-context',index === 0
    ? '全年框内，只看过周一到周五' : index === 1
      ? '只核过这一周，左右还有交易日' : '加一天也还没看完全年'))
  return shell
}

/** 开头的图仅展示这一选项所需的对照。 @param {1|2|3|4|5} part @param {0|1|2} index */
export function turnGuess(part,index) {
  switch (part) {
    case 1: return guessDouble(index)
    case 2: return guessShoulders(index)
    case 3: return guessTiming(index)
    case 4: return guessIsland(index)
    case 5: return guessCalendar(index)
  }
}
