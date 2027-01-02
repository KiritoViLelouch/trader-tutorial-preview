import {button, el} from './dom.js'
import {money} from './numbers.js'
import {svg, tone} from './widgets.js'

/** @typedef {{period:number,value:number|null}} Clip */
/** @typedef {{day:number,values:readonly Clip[],selected:readonly number[],mode:'rank'|'cross'|'spread',previous?:readonly Clip[]}} ClipView */
/** @typedef {{period:number,value:number}} KnownClip */
/** @typedef {{id:number,amount:number}} Receipt */
/** @typedef {{rows:readonly Receipt[],selected:number}} ReceiptView */
/** @typedef {'positive'|'zero'|'negative'} Bin */
/** @typedef {{bin:string|undefined,x:number,y:number}} TicketPosition */

const names = ['一','二','三','四','五','六','七','八']

/** @param {readonly Clip[]} values @returns {KnownClip[]} */
function known(values) {
  return values.flatMap(({period,value})=>value === null ? [] : [{period,value}])
}

/** @param {KnownClip[]} values */
function heightScale(values) {
  const low = Math.min(...values.map(item=>item.value))
  const high = Math.max(...values.map(item=>item.value))
  return (/** @type {number} */ value) => high===low ? 50 : 16+(high-value)/(high-low)*68
}

/** @param {HTMLElement} node @param {number} x @param {number} y */
function place(node,x,y) {
  node.style.insetInlineStart = x+'%'
  node.style.insetBlockStart = y+'%'
}

/** @param {string} mode */
function paper(mode) {
  const stage = el('div','average-clip-stage')
  const graph = svg('svg',{class:'average-clip-graph',viewBox:'0 0 100 100',
    preserveAspectRatio:'none','aria-hidden':'true',focusable:'false'})
  stage.dataset.mode = mode
  stage.append(graph)
  return {stage,graph}
}

/** @param {SVGSVGElement} graph @param {string} style
 * @param {number} x1 @param {number} y1 @param {number} x2 @param {number} y2 */
function line(graph,style,x1,y1,x2,y2) {
  graph.append(svg('line',{class:style,x1,y1,x2,y2}))
}

/** @param {SVGSVGElement} graph @param {number} x @param {number} y */
function anchor(graph,x,y) {
  graph.append(svg('path',{class:'average-clip-anchor',d:'M'+x+' '+y+'h.01'}))
}

/** @param {KnownClip} clip */
function clipName(clip) {
  return clip.period+' 日线'
}

/** @param {HTMLElement} item @param {KnownClip} clip */
function describe(item,clip) {
  item.dataset.period = String(clip.period)
  item.dataset.value = String(clip.value)
  item.append(el('span','average-clip-label',clipName(clip)),
    el('strong','average-clip-value',money(clip.value)+' 元'))
}

/** @param {SVGSVGElement} graph @param {number} rope @param {number} x @param {number} y */
function attach(graph,rope,x,y) {
  if (rope!==x) line(graph,'average-clip-leader',rope,y,x,y)
  anchor(graph,rope,y)
}

/**
 * @param {KnownClip[]} values @param {readonly number[]} selected
 * @param {(period:number)=>void} onPick
 */
function rankClips(values,selected,onPick) {
  const {stage,graph} = paper('rank')
  if (!values.length) return stage
  const yOf = heightScale(values)
  const ordered = [...values].sort((a,b)=>b.value-a.value || a.period-b.period)
  line(graph,'average-clip-rope',50,0,50,100)

  /** @type {KnownClip[][]} */
  const clusters = []
  for (const value of ordered) {
    const last = clusters.at(-1)
    const item = last?.at(-1)
    // 同高或太靠近的夹子分到相邻的位置，留足手指点按空间。
    if (last && item && yOf(value.value)-yOf(item.value)<35) last.push(value)
    else clusters.push([value])
  }
  for (const group of clusters) {
    const spaced = [...group].sort((a,b)=>a.period-b.period)
    for (const clip of group) {
      const at = spaced.indexOf(clip)
      const x = spaced.length===1 ? 50 : spaced.length===2 ? 30+40*at : 17+33*at
      const y = yOf(clip.value)
      const pick = button('',()=>onPick(clip.period),'average-clip average-clip-pick')
      pick.dataset.focus = 'clip-'+clip.period
      pick.setAttribute('aria-pressed',String(selected.includes(clip.period)))
      pick.setAttribute('aria-label',clipName(clip)+'，'+money(clip.value)+' 元')
      describe(pick,clip)
      attach(graph,50,x,y)
      place(pick,x,y)
      stage.append(pick)
    }
  }
  return stage
}

/** @param {KnownClip[]} previous @param {KnownClip[]} current */
function crossClips(previous,current) {
  const {stage,graph} = paper('cross')
  const before = previous.filter(clip=>clip.period===2 || clip.period===4)
  const after = current.filter(clip=>clip.period===2 || clip.period===4)
  const union = [...before,...after]
  if (!union.length) return stage
  const yOf = heightScale(union)
  for (const period of [2,4]) {
    const left = before.find(clip=>clip.period===period)
    const right = after.find(clip=>clip.period===period)
    if (left && right) line(graph,'average-clip-strand-'+period,25,yOf(left.value),75,yOf(right.value))
  }

  for (const [index,set] of [before,after].entries()) {
    const rope = index ? 75 : 25
    line(graph,'average-clip-rope',rope,0,rope,100)
    for (const clip of set) {
      const at = yOf(clip.value)
      const neighbor = set.find(other=>other!==clip)
      // 两行文字的牌在手机上接近 44 像素。第 6 日恰好相距 34%，也要分道。
      const crowded = neighbor && Math.abs(at-yOf(neighbor.value))<=44
      const x = crowded ? rope+(clip.period===2?-12:12) : rope
      const pin = el('div','average-clip average-clip-static')
      pin.dataset.date = index ? 'today' : 'yesterday'
      describe(pin,clip)
      attach(graph,rope,x,at)
      place(pin,x,at)
      stage.append(pin)
    }
  }
  return stage
}

/** @param {KnownClip[]} current */
function spreadClips(current) {
  const {stage,graph} = paper('spread')
  if (!current.length) return stage
  const sorted = [...current].sort((a,b)=>a.value-b.value || a.period-b.period)
  const low = sorted[0]
  const high = sorted.at(-1) ?? low
  const yOf = heightScale([low,high])
  const lowAt = yOf(low.value)
  const highAt = yOf(high.value)
  const same = lowAt===highAt
  line(graph,'average-clip-rope',43,0,43,100)
  const markers = high===low ? [low] : [high,low]
  for (const [index,clip] of markers.entries()) {
    const x = same ? 20+index*29 : 43
    const y = yOf(clip.value)
    const pin = el('div','average-clip average-clip-static')
    describe(pin,clip)
    attach(graph,43,x,y)
    place(pin,x,y)
    stage.append(pin)
  }
  if (markers.length===2) {
    const start = same ? 66 : 59
    line(graph,'average-clip-measure',start,highAt,82,highAt)
    if (!same) {
      line(graph,'average-clip-measure',82,highAt,82,lowAt)
      line(graph,'average-clip-measure',start,lowAt,82,lowAt)
    }
    stage.dataset.ruler = same ? 'zero' : 'range'
  }
  return stage
}

/**
 * @param {ClipView} view @param {(period:number)=>void} onPick @returns {HTMLElement}
 */
export function clips(view,onPick) {
  const root = el('figure','average-clips')
  root.dataset.mode = view.mode
  const caption = el('figcaption','average-clips-caption')
  if (view.mode==='cross') {
    caption.append(el('span','','昨日 · 第 '+(view.day-1)+' 日'),el('span','','今日 · 第 '+view.day+' 日'))
  } else {
    caption.append(el('span','','第 '+view.day+' 日'),el('span','',view.mode==='spread'?'最远的两条线':'从上到下依次点均线的名字'))
  }
  const current = known(view.values)
  const past = known(view.previous ?? [])
  const stage = view.mode==='cross' ? crossClips(past,current) :
    view.mode==='spread' ? spreadClips(current) : rankClips(current,view.selected,onPick)
  root.append(caption,stage)
  const missing = view.mode==='rank' ? view.values.filter(clip=>clip.value===null).map(clip=>clip.period+' 日线') : []
  if (missing.length)
    root.append(el('p','average-clips-note',missing.join('、')+' 暂无'))
  if (!current.length && !missing.length)
    root.append(el('p','average-clips-note','今天还画不出均线'))
  return root
}

/** @param {number} amount @returns {Bin} */
function binFor(amount) {
  return amount>0 ? 'positive' : amount<0 ? 'negative' : 'zero'
}

function captureTickets() {
  /** @type {Map<HTMLElement, Map<string, TicketPosition>>} */
  const parents = new Map()
  for (const board of document.querySelectorAll('.average-receipts')) {
    const parent = board.parentElement
    if (!parent || !board.getClientRects().length) continue
    /** @type {Map<string, TicketPosition>} */
    const tickets = new Map()
    for (const ticket of board.querySelectorAll('button.average-receipt-card')) {
      if (!(ticket instanceof HTMLButtonElement)) continue
      const {left,top} = ticket.getBoundingClientRect()
      tickets.set(ticket.dataset.focus ?? '',{bin:ticket.dataset.bin,x:left,y:top})
    }
    parents.set(parent,tickets)
  }
  return parents
}

/** @param {HTMLElement} board @param {Map<HTMLElement, Map<string, TicketPosition>>} before */
function animateChangedTickets(board,before) {
  requestAnimationFrame(()=>{
    if (!board.parentElement || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const prior = before.get(board.parentElement)
    if (!prior) return
    for (const ticket of board.querySelectorAll('button.average-receipt-card')) {
      if (!(ticket instanceof HTMLButtonElement)) continue
      const start = prior.get(ticket.dataset.focus ?? '')
      if (!start || start.bin===ticket.dataset.bin) continue
      const {left,top} = ticket.getBoundingClientRect()
      ticket.animate([{transform:'translate('+(start.x-left)+'px,'+(start.y-top)+'px)',zIndex:1},
        {transform:'translate(0,0)',zIndex:1}],
        {duration:180,easing:'ease-out'})
    }
  })
}

/** @param {ReceiptView} view @param {(id:number)=>void} onPick @returns {HTMLElement} */
export function receiptBins(view,onPick) {
  const before = matchMedia('(prefers-reduced-motion: reduce)').matches ? null : captureTickets()
  const root = el('figure','average-receipts')
  root.setAttribute('aria-label','把买卖记录按赚钱、持平、亏钱分开列')
  /** @type {{bin:Bin,label:string}[]} */
  const bins = [
    {bin:'positive',label:'正数'},
    {bin:'zero',label:'零'},
    {bin:'negative',label:'负数'}
  ]
  for (const {bin,label} of bins) {
    const group = el('section','average-receipt-bin')
    group.setAttribute('aria-label',label)
    group.dataset.bin = bin
    const heading = el('strong','average-receipt-heading',label)
    const pile = el('div','average-receipt-pile')
    const notes = view.rows.filter(receipt=>binFor(receipt.amount)===bin)
    for (const {id,amount} of notes) {
      const name = '法则'+(names[id-1] ?? id)
      const value = money(amount,2,true)+' 元'
      const ticket = button('',()=>onPick(id),'average-receipt-card')
      ticket.dataset.focus = 'receipt-'+id
      ticket.dataset.id = String(id)
      ticket.dataset.bin = bin
      ticket.setAttribute('aria-pressed',String(view.selected===id))
      ticket.setAttribute('aria-label',name+'，'+value)
      const number = el('strong','average-receipt-amount',value)
      number.dataset.tone = tone(amount)
      ticket.append(el('span','average-receipt-name',name),number)
      pile.append(ticket)
    }
    if (!notes.length) pile.append(el('span','average-receipt-empty','无'))
    group.append(heading,pile)
    root.append(group)
  }
  if (before?.size) animateChangedTickets(root,before)
  return root
}
