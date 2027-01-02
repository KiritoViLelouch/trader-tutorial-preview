import {el} from './dom.js'
import {money} from './numbers.js'
import {svg} from './widgets.js'
import {selectOne} from './chart-tools.js'
import {points as monthPoints,year} from './climate-math.js'

/** @typedef {{month:number,value:number|null}} Point */
/** @typedef {{min:number,max:number}} Axis */
/** @typedef {{high:number,low:number,dashed?:boolean}} Bracket */
/** @typedef {{key:string,label:string,points:readonly Point[],high?:number|null,low?:number|null,bracket?:Bracket}} Series */
/** @typedef {{label:string,total?:number|null,days?:number|null,average?:number|null,detail?:string}} VolumeRow */

const pointText=(/** @type {number} */ n)=>money(n,Number.isInteger(n)?0:2)+' 点'
const sharesText=(/** @type {number} */ n)=>money(n,Number.isInteger(n)?0:2)+' 万股'
const monthText=(/** @type {number} */ n)=>'第 '+n+' 月'
const board={width:360,height:104,top:12,bottom:92}

/** @param {string} name */
function panel(name) {
  return el('div','climate-panel climate-'+name)
}

/** @param {string} label @param {string} value */
function reading(label,value) {
  const node=el('div','climate-reading')
  node.append(el('span','climate-note',label),el('strong','',value))
  return node
}

/** @param {string} kind @param {string} label @param {number|null|undefined} value */
function pointReading(kind,label,value) {
  const node=reading(label,value==null?'尚无点位':pointText(value))
  node.dataset.kind=kind
  return node
}

/** @param {readonly Point[]} points */
function chooseAxis(points) {
  const values=points.flatMap(point=>point.value==null?[]:[point.value])
  if (!values.length) return {min:0,max:1}
  const floor=Math.min(...values)
  const ceiling=Math.max(...values)
  const pad=Math.max(1,(ceiling-floor)*.12)
  return {min:floor-pad,max:ceiling+pad}
}

/** @param {readonly Point[]} points */
function monthAxis(points) {
  const {min,max}=chooseAxis(points)
  const step=max-min>=12?5:1
  return {min:Math.floor(min/step)*step,max:Math.ceil(max/step)*step}
}

/** @param {readonly Point[]} points @param {number} right */
function spacing(points,right) {
  const left=28
  const first=points[0]?.month??0
  const span=(points.at(-1)?.month??first)-first
  return (/** @type {number} */ i)=>span>0
    ?left+(points[i].month-first)*(right-left)/span:(left+right)/2
}

/** @param {readonly Point[]} points @param {(i:number)=>number} x
 * @param {(value:number)=>number} y @param {(month:number)=>boolean} shown */
function trace(points,x,y,shown) {
  let writing=false
  let previous=null
  const path=[]
  for (const [i,point] of points.entries()) {
    if (point.value==null||!shown(point.month)) {
      writing=false
      previous=null
      continue
    }
    const adjacent=previous!=null&&point.month===previous+1
    path.push((writing&&adjacent?'L':'M')+x(i)+' '+y(point.value))
    writing=true
    previous=point.month
  }
  return path.join(' ')
}

/** @param {SVGSVGElement} graphic @param {string} className @param {number} x1
 * @param {number} y1 @param {number} x2 @param {number} y2 */
function line(graphic,className,x1,y1,x2,y2) {
  graphic.append(svg('line',{class:className,x1,y1,x2,y2}))
}

/** @param {readonly Point[]} points @param {{axis:Axis,title:string,start?:number|null,end?:number|null,
 * selected?:readonly number[],bracket?:Bracket,axisLabels?:boolean,showMissing?:boolean,splitAt?:number,
 * months?:boolean,landmarks?:readonly number[]}} options */
function plot(points,{axis,title,start,end,selected=[],bracket,axisLabels=false,showMissing=false,splitAt,
  months=false,landmarks=[]}) {
  const frame=el('div','climate-frame')
  const graph=el('div','climate-graph')
  const graphic=svg('svg',{class:'climate-lines',viewBox:`0 0 ${board.width} ${board.height}`,
    preserveAspectRatio:'none','aria-hidden':'true',focusable:'false'})
  const x=spacing(points,axisLabels?298:332)
  const y=(/** @type {number} */ value)=>{
    const level=Math.max(0,Math.min(1,(value-axis.min)/(axis.max-axis.min||1)))
    return board.bottom-level*(board.bottom-(months?24:board.top))
  }
  const values=points.filter(point=>point.value!=null)
    .map(point=>monthText(point.month)+' '+pointText(point.value))
  const held=bracket?'。已量最高 '+pointText(bracket.high)+'，最低 '+pointText(bracket.low):''
  const alternative=el('span','sr-only',title+'。'+(values.join('，')||'点位尚未揭开')+held)
  const middle=(axis.min+axis.max)/2
  const ticks=[axis.max,months?Math.round(middle):middle,axis.min]
  for (const tick of ticks) line(graphic,'climate-gridline',0,y(tick),board.width,y(tick))
  if (axisLabels) {
    const axisRow=el('div','climate-axis')
    axisRow.setAttribute('aria-hidden','true')
    for (const tick of ticks) axisRow.append(el('span','',pointText(tick)))
    frame.append(axisRow)
  }
  if (months) {
    frame.classList.add('climate-month-frame')
    const axisRow=el('div','climate-month-axis')
    axisRow.setAttribute('aria-hidden','true')
    axisRow.append(el('span','','点位'))
    for (const tick of ticks) {
      const tag=el('span','climate-axis-tick',String(tick))
      tag.style.insetBlockStart=y(tick)/board.height*100+'%'
      axisRow.append(tag)
    }
    frame.append(axisRow)
  }
  const anchor=points.findIndex(point=>point.month===splitAt&&point.value!=null)
  if (anchor>=0&&points.some(point=>point.month>splitAt&&point.value!=null)) {
    const boundary=(x(anchor)+x(Math.min(anchor+1,points.length-1)))/2
    graphic.append(svg('rect',{class:'climate-later-zone',x:boundary,y:0,width:board.width-boundary,height:board.height}))
    line(graphic,'climate-time-line',boundary,0,boundary,board.height)
  }
  const range=start!=null&&end!=null
  graphic.append(svg('path',{class:range?'climate-series climate-context':'climate-series',
    d:trace(points,x,y,month=>splitAt==null||month<=splitAt)}))
  if (splitAt!=null) graphic.append(svg('path',{class:'climate-series climate-later',d:trace(points,x,y,month=>month>=splitAt)}))
  if (start!=null&&end!=null) graphic.append(svg('path',{class:'climate-series climate-selected',
    d:trace(points,x,y,month=>month>=start&&month<=end)}))
  if (bracket) {
    const hi=y(bracket.high)
    const lo=y(bracket.low)
    const className=bracket.dashed?'climate-bracket climate-dashed':'climate-bracket'
    graphic.append(svg('path',{class:className,d:`M309 ${hi} H324 V${lo} H309`}))
  }
  graph.append(graphic)
  for (const [i,point] of points.entries()) {
    if (point.value==null&&!showMissing) continue
    const dot=el('span','climate-dot')
    const state=point.value==null?'unseen':point.month===end?'end':point.month===start?'start':
      selected.includes(point.month)?'selected':splitAt!=null&&point.month>splitAt?'later':'plain'
    dot.dataset.kind=state
    dot.dataset.month=String(point.month)
    if (range&&(point.month<start||point.month>end)&&!selected.includes(point.month)) dot.dataset.context=''
    dot.setAttribute('aria-hidden','true')
    dot.style.insetInlineStart=x(i)/board.width*100+'%'
    dot.style.insetBlockStart=(point.value==null?50:y(point.value)/board.height*100)+'%'
    graph.append(dot)
    if (point.value!=null&&landmarks.includes(point.month)) {
      const tag=el('strong','climate-point-label',String(point.value))
      tag.dataset.placement=point.month===10?'above':'below'
      tag.style.insetInlineStart=dot.style.insetInlineStart
      tag.style.insetBlockStart=dot.style.insetBlockStart
      tag.setAttribute('aria-hidden','true')
      graph.append(tag)
    }
  }
  frame.append(graph)
  if (months) {
    const unit=el('span','climate-month-unit','月份')
    const calendar=el('div','climate-month-axis-calendar')
    unit.setAttribute('aria-hidden','true')
    calendar.setAttribute('aria-hidden','true')
    for (const [i,point] of points.entries()) {
      if (points.length>7&&i%3!==0&&i!==points.length-1) continue
      const date=el('span','',String(point.month))
      date.style.insetInlineStart=x(i)/board.width*100+'%'
      calendar.append(date)
    }
    frame.append(unit,calendar)
  }
  frame.append(alternative)
  return {frame,graph,x}
}

/** @param {HTMLElement} graph @param {(i:number)=>number} x
 * @param {readonly Point[]} points @param {ReadonlyMap<number,HTMLElement>} controls
 * @param {(month:number)=>void} onPick @param {number|null} [start] */
function graphPick(graph,x,points,controls,onPick,start) {
  if (!controls.size) return
  graph.dataset.pickable=''
  const marker=el('span','climate-drag-reading')
  marker.hidden=true
  marker.setAttribute('aria-hidden','true')
  graph.append(marker)
  let pointer=null
  let dragged=false
  let firstX=0
  let origin=-1
  let previous=-1
  let nearestOnDown=-1
  let moved=false
  /** @param {PointerEvent} event */
  function nearest(event) {
    const bounds=graph.getBoundingClientRect()
    const position=(event.clientX-bounds.left)/Math.max(1,bounds.width)*board.width
    let index=0
    for (let i=1;i<points.length;i++) if (Math.abs(x(i)-position)<Math.abs(x(index)-position)) index=i
    return index
  }
  /** @param {number} from @param {number} to */
  function walk(from,to) {
    const direction=Math.sign(to-from)
    let cursor=from
    while (cursor!==to) {
      const next=cursor+direction
      if (!controls.has(points[next]?.month)||points[next].month!==points[cursor].month+direction) break
      cursor=next
    }
    return cursor
  }
  /** @param {number} index */
  function preview(index) {
    const point=points[index]
    if (!point||point.value==null||index===previous) return
    previous=index
    marker.style.setProperty('--climate-cursor',x(index)/board.width*100+'%')
    marker.textContent=monthText(point.month)+' · '+pointText(point.value)
    marker.hidden=false
  }
  /** @param {number} index */
  function commit(index) {
    const point=points[index]
    const target=controls.get(point?.month)
    if (!target) return
    target.focus({preventScroll:true})
    onPick(point.month)
  }
  graph.addEventListener('pointerdown',event=>{
    if (!event.isPrimary||event.button!==0) return
    nearestOnDown=nearest(event)
    origin=points.findIndex(point=>point.month===start)
    dragged=origin>=0&&Math.abs(x(nearestOnDown)-x(origin))<.01
    if (!dragged&&!controls.has(points[nearestOnDown]?.month)) return
    pointer=event.pointerId
    previous=-1
    moved=false
    firstX=event.clientX
    graph.setPointerCapture(pointer)
  })
  graph.addEventListener('pointermove',event=>{
    if (event.pointerId!==pointer||!dragged) return
    if (Math.abs(event.clientX-firstX)>5) moved=true
    if (moved) preview(walk(origin,nearest(event)))
  })
  graph.addEventListener('pointerup',event=>{
    if (event.pointerId!==pointer) return
    const near=nearest(event)
    const index=dragged&&moved?walk(origin,near):near===nearestOnDown?near:-1
    pointer=null
    marker.hidden=true
    commit(index)
  })
  const cancel=()=>{
    pointer=null
    marker.hidden=true
  }
  graph.addEventListener('pointercancel',cancel)
  graph.addEventListener('lostpointercapture',cancel)
}

/** @param {readonly Point[]} points @param {string} key @param {string} title
 * @param {(month:number)=>void} onPick @param {readonly number[]} [pressed]
 * @param {number|null} [excluded] */
function picker(points,key,title,onPick,pressed=[],excluded) {
  const node=el('div','climate-months')
  node.setAttribute('role','group')
  node.setAttribute('aria-label',title)
  /** @type {Map<number,HTMLButtonElement>} */
  const controls=new Map()
  for (const {month,value} of points) {
    if (value==null||month===excluded) continue
    const button=el('button','climate-month',month+' 月')
    button.type='button'
    button.dataset.month=String(month)
    button.dataset.focus='climate-'+key+'-'+month
    button.setAttribute('aria-label',monthText(month)+'，'+pointText(value))
    button.setAttribute('aria-pressed',String(pressed.includes(month)))
    button.addEventListener('click',()=>onPick(month))
    controls.set(month,button)
    node.append(button)
  }
  const ordered=[...controls.values()]
  node.addEventListener('keydown',event=>{
    const at=ordered.indexOf(/** @type {HTMLButtonElement} */ (event.target))
    if (at<0||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(event.key)) return
    event.preventDefault()
    const target=event.key==='Home'?0:event.key==='End'?ordered.length-1:
      at+(['ArrowLeft','ArrowUp'].includes(event.key)?-1:1)
    const next=ordered[target]
    if (!next) return
    next.focus()
  })
  return {node,controls}
}

/** @param {{points:readonly Point[],start?:number|null,end?:number|null,onPick?:(month:number)=>void}} view */
export function climateStart({points,start,end,onPick}) {
  const node=panel('start')
  const graph=plot(points,{axis:monthAxis(points),title:'月末收盘点位',start,end,months:true,landmarks:[1,10,13]})
  node.append(graph.frame)
  const readingRow=el('div','climate-readings')
  const origin=points.find(point=>point.month===start)
  const terminal=points.find(point=>point.month===end)
  if (origin) readingRow.append(pointReading('start','起点 · '+monthText(origin.month),origin.value))
  if (terminal) readingRow.append(pointReading('end','终点 · '+monthText(terminal.month),terminal.value))
  if (readingRow.childElementCount) node.append(readingRow)
  if (onPick) {
    const choices=points.filter(point=>point.month!==end&&point.value!=null)
    if (choices.length>1) {
      const control=selectOne('从哪个月算起',choices,origin,point=>onPick(point.month),
        point=>monthText(point.month)+' · '+pointText(point.value))
      node.append(control)
      graphPick(graph.graph,graph.x,points,new Map(choices.map(point=>[point.month,control])),onPick,start)
    }
  }
  return node
}

/** @param {{rows:readonly Series[],onPick?:(key:string,month:number)=>void,axis?:Axis}} view
 * 共轴。括号只由调用方已保存的高低值产生；关闭中间月份后仅保留已量的虚线。 */
export function climateWidth({rows,onPick,axis={min:90,max:110}}) {
  const node=panel('width')
  for (const row of rows) {
    const item=el('div','climate-width-row')
    item.dataset.series=row.key
    item.append(el('strong','climate-title',row.label))
    const selected=[row.high,row.low].filter(value=>value!=null)
    const graph=plot(row.points,{axis,title:row.label,selected,bracket:row.bracket,
      axisLabels:true,showMissing:true})
    item.append(graph.frame)
    const text=el('div','climate-readings')
    for (const [kind,label,picked] of [['high','最高收盘',row.high],['low','最低收盘',row.low]]) {
      const value=row.points.find(point=>point.month===picked)?.value ??
        (kind==='high'?row.bracket?.high:row.bracket?.low)
      if (value!=null) text.append(pointReading(String(kind),String(label),value))
    }
    if (text.childElementCount) item.append(text)
    if (onPick) {
      const pick=(/** @type {number} */ month)=>onPick(row.key,month)
      const control=picker(row.points,row.key,row.label+' · 选月末点位',pick,selected)
      if (control.controls.size) item.append(control.node)
      graphPick(graph.graph,graph.x,row.points,control.controls,pick)
    }
    node.append(item)
  }
  return node
}

/** @param {VolumeRow} row @param {boolean} split @param {number} scale */
function volumeRow(row,split,scale) {
  const node=el('div','climate-volume-row')
  node.append(el('strong','climate-title',row.label))
  const readings=el('div','climate-readings')
  if (row.total!=null) readings.append(reading('全月',sharesText(row.total)))
  if (row.days!=null) readings.append(reading('交易日',money(row.days,0)+' 天'))
  else if (split) readings.append(reading('交易日','还不知道'))
  if (split&&row.days>0&&row.average!=null) readings.append(reading('日均',sharesText(row.average)))
  if (readings.childElementCount) node.append(readings)
  if (split&&row.days>0&&row.average!=null) {
    const days=el('div','climate-volume-days')
    days.setAttribute('aria-hidden','true')
    days.style.setProperty('--climate-days',String(row.days))
    days.style.setProperty('--climate-volume',row.average/scale*100+'%')
    for (let day=0;day<row.days;day++) days.append(el('span','climate-piece'))
    node.append(days)
  } else if (!split&&row.total!=null) {
    const whole=el('div','climate-volume-total')
    whole.setAttribute('aria-hidden','true')
    whole.style.setProperty('--climate-volume',row.total/scale*100+'%')
    whole.append(el('span','climate-piece'))
    node.append(whole)
  }
  if (row.detail) node.append(el('p','climate-note',row.detail))
  return node
}

/** @param {{rows:readonly VolumeRow[],split?:boolean,index?:{from:number,to:number,fromLabel?:string,toLabel?:string},note?:string}} view
 * 分到每天的高度取外层传入的日均；没有天数或日均时不画等高格。 */
export function climateVolume({rows,split=false,index,note}) {
  const node=panel('volume')
  if (index) {
    const values=[{month:1,value:index.from},{month:2,value:index.to}]
    const strip=el('div','climate-index')
    strip.append(reading(index.fromLabel??'上个月的指数',pointText(index.from)),
      plot(values,{axis:chooseAxis(values),title:'对照指数'}).frame,
      reading(index.toLabel??'本月指数',pointText(index.to)))
    node.append(strip)
  }
  const scale=Math.max(1,...rows.map(row=>split?(row.days>0?row.average??0:0):row.total??0))
  const stack=el('div','climate-volume-rows')
  stack.append(...rows.map(row=>volumeRow(row,split,scale)))
  node.append(stack)
  if (split&&rows.some(row=>row.days>0&&row.average!=null))
    node.append(el('p','climate-note','每一份都是平均数，每天实际成交的股数可能不同'))
  if (note) node.append(el('p','climate-note',note))
  return node
}

/** @param {number} value */
function pmiText(value) {
  return money(value,Number.isInteger(value)?0:2)+'%'
}

/** @param {{previous?:number|null,current?:number|null,release?:string,cutoff?:string,change?:string,note?:string}} view
 * 只有 current 提供时才画本次数值与变化。无新数时，尺上只保留已知上次和 50% 分界。 */
export function climatePmi({previous,current,release,cutoff,change,note}) {
  const node=panel('pmi')
  const dates=el('div','climate-readings')
  if (cutoff) dates.append(reading('记录截止',cutoff))
  if (release) dates.append(reading('公布时间',release))
  if (dates.childElementCount) node.append(dates)
  const seen=[50,...[previous,current].filter(value=>value!=null)]
  const min=Math.min(45,...seen)-.5
  const max=Math.max(55,...seen)+.5
  const at=(/** @type {number} */ value)=>8+(value-min)/(max-min)*84
  const ruler=el('div','climate-ruler')
  const track=el('div','climate-ruler-track')
  const divider=el('div','climate-divider','50%')
  divider.style.insetInlineStart=at(50)+'%'
  track.append(divider)
  if (current!=null&&previous!=null) {
    const arrow=el('span','climate-pmi-arrow')
    arrow.setAttribute('aria-hidden','true')
    arrow.style.insetInlineStart=at(Math.min(previous,current))+'%'
    arrow.style.inlineSize=Math.abs(at(current)-at(previous))+'%'
    arrow.dataset.direction=current>previous?'up':current<previous?'down':''
    track.append(arrow)
  }
  for (const [kind,label,value] of /** @type {const} */ ([['previous','上次',previous],['current','本次',current]])) {
    if (value==null) continue
    const mark=el('span','climate-pmi-mark')
    mark.dataset.kind=kind
    mark.style.insetInlineStart=at(value)+'%'
    mark.setAttribute('aria-hidden','true')
    const tag=el('span','climate-pmi-tag',label+' '+pmiText(value))
    tag.dataset.kind=kind
    tag.style.insetInlineStart=at(value)+'%'
    track.append(mark,tag)
  }
  ruler.append(track)
  if (current!=null&&change) ruler.append(el('p','climate-note',change))
  node.append(ruler)
  if (note) node.append(el('p','climate-note',note))
  return node
}

/** @param {{points:readonly Point[],selection?:number|null,onPick?:(month:number)=>void,
 * boundary?:number,threshold?:string,caption?:string}} view
 * 可复用在章末。仅以第几个月区分各点，不补日期，不把未揭数据用于画轴。 */
export function climateAnonymous({points,selection,onPick,boundary,threshold,caption}) {
  const node=panel('anonymous')
  const selected=selection==null?[]:[selection]
  const graph=plot(points,{axis:monthAxis(points),title:'未标日期的月末点位',selected,splitAt:boundary,months:true})
  node.append(graph.frame)
  const visible=points.filter(point=>point.value!=null)
  const stats=el('div','climate-readings')
  const first=visible[0]
  const last=visible.filter(point=>boundary==null||point.month<=boundary).at(-1)
  const final=visible.at(-1)
  if (first) stats.append(pointReading('start','起点 · '+monthText(first.month),first.value))
  if (last&&last!==first) stats.append(pointReading('end','原段末点 · '+monthText(last.month),last.value))
  if (final&&final!==last) stats.append(pointReading('later','后来 · '+monthText(final.month),final.value))
  else if (selection!=null&&selection!==first?.month&&selection!==last?.month) {
    const row=visible.find(point=>point.month===selection)
    if (row) stats.append(pointReading('selected',monthText(row.month),row.value))
  }
  if (stats.childElementCount) node.append(stats)
  if (threshold||caption) {
    const saved=el('div','climate-saved')
    if (threshold) saved.append(el('strong','','分界线 '+threshold))
    if (caption) saved.append(el('span','',caption))
    node.append(saved)
  }
  if (onPick) {
    const control=picker(points,'anonymous','选择图中的月份',onPick,selected)
    if (control.controls.size) node.append(control.node)
    graphPick(graph.graph,graph.x,points,control.controls,onPick)
  }
  return node
}

const endpoints=[{month:1,value:100},{month:2,value:null},{month:3,value:null},
  {month:4,value:null},{month:5,value:null},{month:6,value:101}]
const guessTrend=monthPoints(year)
const guessVolume=/** @type {const} */ ([
  {label:'前月',total:1800,days:18,average:100},
  {label:'本月',total:2000,days:20,average:100}
])

/** @param {string} title @param {string} detail */
function guessProof(title,detail) {
  const node=el('div','climate-proof')
  node.append(el('strong','',title),el('span','climate-note',detail))
  return node
}

/** @param {boolean} diverge */
function sketch(diverge) {
  const node=el('div','climate-sketch')
  const picture=svg('svg',{viewBox:'0 0 240 66',preserveAspectRatio:'none','aria-hidden':'true'})
  const bends=diverge?['M20 39 L65 17 L103 49 L151 15 L179 55 L220 35',
    'M20 39 L65 38 L103 42 L151 46 L179 38 L220 35']:['M20 39 h1 M220 35 h1']
  picture.append(...bends.map((d,i)=>svg('path',{d,class:i?'climate-series climate-later':'climate-series'})),
    svg('circle',{cx:20,cy:39,r:3}),svg('circle',{cx:220,cy:35,r:3}))
  const text=el('div','climate-readings')
  text.append(pointReading('start','两段的起点',100),pointReading('end','两段的末点',101))
  node.append(picture,text)
  return node
}

/** @param {string} title @param {boolean} [later] */
function guessDeadline(title,later=false) {
  const node=el('div','climate-deadline')
  const past=guessProof('第 6 月 · 留在原稿',title)
  const future=guessProof('第 7 月',later?'后来下跌':'当时尚未揭开')
  if (later) {
    future.dataset.later=''
    const sketch=svg('svg',{class:'climate-deadline-line',viewBox:'0 0 100 34','aria-hidden':'true',
      preserveAspectRatio:'none'})
    sketch.append(svg('path',{class:'climate-series climate-later',d:'M6 7 L91 27'}))
    future.append(sketch)
  }
  node.append(past,future)
  return node
}

const guessScenes=[
  [
    ()=>climateStart({points:guessTrend,start:10,end:13}),
    ()=>climateStart({points:guessTrend,start:1,end:13}),
    ()=>{
      const node=panel('guess-pair')
      const graph=plot(guessTrend,{axis:monthAxis(guessTrend),title:'同一个终点',start:1,end:13,selected:[10],
        months:true,landmarks:[1,10,13]})
      const values=el('div','climate-readings')
      values.append(pointReading('start','第 1 月起点',100),pointReading('start','第 10 月起点',120),
        pointReading('end','同一终点',108))
      node.append(graph.frame,values)
      return node
    }
  ],
  [
    ()=>{
      const node=el('div','climate-flip')
      node.append(climateWidth({rows:[{key:'b',label:'乙段',points:endpoints},{key:'a',label:'甲段',points:endpoints}]}))
      return node
    },
    ()=>climateWidth({rows:[{key:'covered',label:'中间四个月还未展开',points:endpoints}]}),
    ()=>sketch(true)
  ],
  [
    ()=>climateVolume({rows:guessVolume,split:true}),
    ()=>{
      const node=climateVolume({rows:guessVolume,split:true,note:'18 天 → 20 天，多了两天'})
      node.classList.add('climate-volume-extra')
      return node
    },
    ()=>{
      const root=el('div','climate-readings')
      root.append(reading('前月 · 抽一天','日均 100 万股'),reading('本月 · 抽一天','日均 100 万股'))
      return root
    }
  ],
  [
    ()=>climatePmi({current:49,note:'49% 仍在 50% 之下'}),
    ()=>climatePmi({previous:47,current:49,change:'上升 2 个百分点'}),
    ()=>climatePmi({previous:47,current:49,note:'读数来自制造业调查'})
  ],
  [
    ()=>guessDeadline('旧点位还在'),
    ()=>guessDeadline('当时的分法还在'),
    ()=>{
      const root=panel('guess-reveal')
      root.append(guessDeadline('当时的判断保留',true),el('del','climate-crossed','下月肯定涨'))
      return root
    }
  ]
]

/** @param {number} part 小节 1–5。 @param {number|null} choice 对应原稿 0/1/2。 */
export function climateGuess(part,choice) {
  const node=panel('guess')
  const draw=choice==null?undefined:guessScenes[part-1]?.[choice]
  if (draw) node.append(draw())
  return node
}
