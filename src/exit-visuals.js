import {el} from './dom.js'
import {marketChart} from './market-chart.js'
import {money, whole} from './numbers.js'
import {svg, tone} from './widgets.js'

/** @typedef {import('./market-chart.js').Bar} Bar */
/** @typedef {{min:number,max:number,ticks?:readonly number[]}} Axis */
/** @typedef {{label:string,price:number,from?:number,to?:number,kind?:'today'|'tomorrow'|'guide'}} StopLine */
/** @typedef {{index:number,price:number,kind:'sale'|'past'|'close'|'trigger',label?:string}} Mark */
/** @typedef {{from:number,to:number,upper:readonly [number,number],lower:readonly [number,number]}} Channel */
/** @typedef {{bars:readonly Bar[],axis?:Axis,cover?:number,mutedAfter?:number,selected?:number|null,
 * onPick?:(index:number)=>void,lines?:readonly StopLine[],markers?:readonly Mark[],channel?:Channel,note?:string,rules?:string}} ExitView
 */
/** @typedef {{label:string,stop?:number,price?:number,through?:number,note?:string}} ScheduleTrack */
/** @typedef {{held:number,sellable?:number,ahead?:number,cleared?:number,bought?:number,sold?:number|null,
 * status?:string}} QueueView */
/** @typedef {{shares:number,state:'held'|'sold',label?:string,price?:number,proceeds?:number}} Lot */
/** @typedef {{label:string,followed?:boolean|null,net?:number|null,detail?:string}} Receipt */
/** @typedef {'plan'|'money'|'both'} ReceiptFace */

const yuan = value => money(value) + ' 元'
const sharesText = value => whole(value) + ' 股'

/** @param {string} label @param {string} cls */
function panel(label,cls) {
  const box = el('section','exit-panel ' + cls)
  box.setAttribute('aria-label',label)
  return box
}

/** @param {ExitView} view @param {readonly Bar[]} bars @param {readonly Mark[]} markers */
function paperAxis({axis,lines=[],channel},bars,markers) {
  if (axis && axis.min < axis.max) return axis
  const levels = bars.flatMap(bar=>[bar.low,bar.high])
  for (const line of lines) levels.push(line.price)
  for (const mark of markers) levels.push(mark.price)
  if (channel) levels.push(...channel.upper,...channel.lower)
  if (!levels.length) return {min:0,max:1,ticks:[]}
  const low = Math.min(...levels)
  const high = Math.max(...levels)
  const raw = Math.max(.5,(high-low)/4)
  const step = [.5,1,2,2.5,5,10,20].find(item=>item>=raw) ?? raw
  const min = Math.floor(low/step)*step
  const max = Math.max(min+step,Math.ceil(high/step)*step)
  const ticks = Array.from({length:Math.round((max-min)/step)+1},(_,i)=>min+i*step)
  return {min,max,ticks}
}

/** @param {SVGSVGElement} layer @param {string} cls @param {number} x1 @param {number} y1
 * @param {number} x2 @param {number} y2 */
function stroke(layer,cls,x1,y1,x2,y2) {
  const path = svg('line',{class:'exit-' + cls,x1,y1,x2,y2})
  layer.append(path)
  return path
}

/** @param {string} text @param {string} cls @param {number} [value] */
function note(text,cls,value) {
  const item = el('span',cls)
  item.append(el('span','',text))
  if (value != null) item.append(el('strong','',yuan(value)))
  return item
}

/** K 线、键盘换日和读数使用同一行情组件。这里叠加计划失效与成交记号。
 * @param {ExitView} view */
export function exitPaper(view) {
  const {selected,onPick,mutedAfter,lines=[],channel} = view
  const bars = view.bars.slice(0,12)
  const cover = Math.max(0,Math.min(12-bars.length,view.cover ?? 0))
  // 旧卖点来自读者前次已经看到的成交，可留在遮板上。新行情仍然只画已揭日期。
  const markers = (view.markers ?? []).filter(mark=>bars[mark.index] ||
    (mark.kind==='past' && mark.label && mark.index>=0 && mark.index<bars.length+cover))
  const validChannel = channel && bars[channel.from] && bars[channel.to] ? channel : null
  const axis = paperAxis({...view,channel:validChannel},bars,markers)
  const root = marketChart({bars,cover,selected,priceRange:axis,volume:false,reads:['close','change'],
    alt:'模拟数据。K 线和卖出的位置。'},onPick)
  root.classList.add('exit-paper')
  root.querySelector('.market-caption')?.remove()
  const plot = /** @type {HTMLElement} */ (root.querySelector('.market-price-plot'))
  const upper = /** @type {SVGSVGElement} */ (root.querySelector('.market-over'))
  const lower = /** @type {SVGSVGElement} */ (root.querySelector('.market-under'))
  const count = Math.max(1,bars.length+cover)
  const x = index => (index+.5)*100/count
  // 与行情组件的固定价格轴留白一致。
  const y = price => 92 - (price-axis.min)*84/(axis.max-axis.min)
  const readings = el('div','exit-chart-readings')
  if (validChannel) {
    const {from,to,upper:high,lower:low} = validChannel
    const x1 = x(from)
    const x2 = x(to)
    const y1 = y(high[0])
    const y2 = y(high[1])
    const y3 = y(low[1])
    const y4 = y(low[0])
    lower.prepend(svg('polygon',{class:'exit-channel-fill',points:[
      x1+','+y1,x2+','+y2,x2+','+y3,x1+','+y4
    ].join(' ')}))
    stroke(lower,'channel-edge',x1,y1,x2,y2)
    stroke(lower,'channel-edge',x1,y4,x2,y3)
    readings.append(el('span','exit-channel-label','旧上升通道 ↑'))
  }
  if (mutedAfter != null) {
    for (const mark of root.querySelectorAll('.market-column[data-index]')) {
      if (Number(mark.getAttribute('data-index')) > mutedAfter) mark.setAttribute('data-exit-muted','')
    }
  }
  for (const line of lines) {
    const from = line.from == null ? 0 : x(line.from)
    const to = line.to == null ? 100 : x(line.to)
    const height = y(line.price)
    if (height < 0 || height > 100) continue
    const style = line.kind ?? 'guide'
    const path = stroke(upper,'plan-line',from,height,to,height)
    path.setAttribute('data-kind',style)
    const tag = note(line.label,'exit-plan-label',line.price)
    tag.dataset.kind = style
    readings.append(tag)
  }
  for (const marker of markers) {
    const mark = el('span','exit-mark')
    mark.dataset.kind = marker.kind
    mark.style.left = x(marker.index) + '%'
    mark.style.top = y(marker.price) + '%'
    mark.setAttribute('aria-hidden','true')
    plot.append(mark)
    const labels = {sale:'成交',past:'旧卖点',close:'收盘',trigger:'碰线'}
    const tag = note(marker.label ?? bars[marker.index].label + ' ' + labels[marker.kind],'exit-price-label',marker.price)
    tag.dataset.kind = marker.kind
    readings.append(tag)
  }
  if (onPick && selected != null && bars[selected]) {
    const b=bars[selected]
    const details=el('details','chart-more')
    details.append(el('summary','',b.label+(view.rules?'的开盘价、最高价、最低价、收盘价、成交量和计算规则':'的开盘价、最高价、最低价、收盘价和成交量')),
      el('p','note','开 '+yuan(b.open)+'，高 '+yuan(b.high)+'，低 '+yuan(b.low)+'，收 '+yuan(b.close)+
        (b.volume==null?'。':'，成交 '+sharesText(b.volume)+'。')))
    if (view.rules) details.append(el('p','note',view.rules))
    root.append(details)
  }
  if (view.note) readings.append(el('span','exit-chart-note',view.note))
  if (readings.childElementCount) root.append(readings)
  return root
}

/** @param {readonly string[]} items */
function timelineDays(items) {
  const axis = el('div','exit-timeline-days')
  axis.style.gridTemplateColumns = 'repeat(' + items.length + ',minmax(0,1fr))'
  for (const label of items) {
    const cell = el('span','exit-calendar-cell')
    const short = label.match(/^第\s*(\d+)\s*[天日]$/u)?.[1]
    if (short) {
      const numeral = el('span','',short)
      numeral.setAttribute('aria-hidden','true')
      cell.append(numeral,el('span','sr-only',label))
    } else {
      cell.textContent = label
    }
    axis.append(cell)
  }
  return axis
}

/** 两张计划压到相同的日期格，已经成交的那行停在成交日。
 * @param {{days:readonly string[],tracks:readonly ScheduleTrack[]}} view */
export function exitSchedule({days,tracks}) {
  const box = panel('两张计划用同一张日历','exit-schedule')
  const dates = days.slice(0,12)
  if (!dates.length) return box
  box.append(timelineDays(dates))
  for (const track of tracks.slice(0,2)) {
    const row = el('div','exit-schedule-row')
    const stop = track.stop != null && dates[track.stop] && track.price != null ? track.stop : null
    const title = el('div','exit-schedule-title')
    title.append(el('strong','',track.label))
    if (stop != null) {
      title.append(el('span','',dates[stop]+' 卖 '+yuan(track.price)))
    } else if (track.note) title.append(el('span','',track.note))
    else title.append(el('span','','尚未成交'))
    const trail = el('div','exit-trail')
    trail.style.gridTemplateColumns = 'repeat(' + dates.length + ',minmax(0,1fr))'
    trail.setAttribute('aria-hidden','true')
    for (let i=0;i<dates.length;i++) {
      const cell = el('span','exit-trail-cell')
      if (i <= (stop ?? track.through ?? dates.length-1)) cell.dataset.seen = ''
      if (i === stop) cell.dataset.stop = ''
      trail.append(cell)
    }
    row.append(title,trail)
    box.append(row)
  }
  return box
}

/** @param {string} title @param {string} value @param {string} state */
function queueStep(title,value,state) {
  const step = el('div','exit-queue-step')
  step.dataset.state = state
  step.append(el('span','',title),el('strong','',value))
  return step
}

/** @param {number} total @param {number} cleared */
function queueBlocks(total,cleared) {
  const track = el('div','exit-queue-blocks')
  track.setAttribute('aria-hidden','true')
  const size = Math.max(100, Math.ceil(total/400)*100)
  for (let drawn=0;drawn<total;drawn+=size) {
    const amount = Math.min(size,total-drawn)
    const used = Math.max(0,Math.min(amount,cleared-drawn))
    const chunk = el('span','exit-queue-block',whole(amount))
    chunk.dataset.cleared = used === amount ? 'yes' : used > 0 ? 'part' : 'no'
    track.append(chunk)
  }
  return track
}

/** 没有成交回单时，“已成交”一格留作未成交。
 * @param {QueueView} view */
export function exitQueue({held,sellable,ahead,cleared=0,bought,sold,status}) {
  const root = panel('持股、排队和成交','exit-queue')
  const flow = el('div','exit-queue-flow')
  const owned = queueStep('手里',sharesText(held),'held')
  if (sellable != null) owned.append(el('span','exit-queue-detail','可卖 '+sharesText(sellable)))
  const used = ahead == null ? 0 : Math.max(0,Math.min(ahead,cleared))
  const remainingAhead = ahead == null ? null : ahead-used
  const waiting = queueStep('前面还有',remainingAhead == null ? '还没开始排队' : sharesText(remainingAhead),'ahead')
  if (ahead != null && ahead > 0) {
    waiting.append(queueBlocks(ahead,used))
    if (used > 0) waiting.append(el('span','exit-queue-detail','排在前面的人已经卖了 '+sharesText(used)))
  }
  const filled = queueStep('已成交',sold > 0 ? sharesText(sold) : '未成交',sold > 0 ? 'sold' : 'pending')
  if (sold > 0) filled.append(queueBlocks(sold,0))
  flow.append(owned,waiting,filled)
  root.append(flow)
  if (bought != null || status) {
    const line = el('div','exit-strip')
    if (bought != null) line.append(el('strong','','后来有人要买 '+sharesText(bought)))
    if (status) line.append(el('span','',status))
    root.append(line)
  }
  return root
}

/** 余股用股数显示，实际到账单列。
 * @param {{lots:readonly Lot[],cash?:number,remaining?:number,note?:string}} view */
export function exitSplit({lots,cash,remaining,note:message}) {
  const root = panel('分批卖出的持股和到账','exit-split')
  const grid = el('div','exit-lots')
  for (const [index,lot] of lots.entries()) {
    const side = el('div','exit-lot')
    side.dataset.state = lot.state
    side.append(el('span','',lot.label ?? '第 '+(index+1)+' 份'),
      el('strong','',sharesText(lot.shares)),el('span','exit-lot-state',lot.state === 'sold' ? '已卖出' : '还在手里'))
    if (lot.price != null) side.append(el('span','', (lot.state === 'sold' ? '每股 ' : '目标 ') + yuan(lot.price)))
    if (lot.state === 'sold' && lot.proceeds != null) side.append(el('span','exit-lot-cash','到账 '+yuan(lot.proceeds)))
    grid.append(side)
  }
  root.append(grid)
  if (cash != null || remaining != null || message) {
    const line = el('div','exit-strip')
    if (remaining != null) line.append(el('span','','手里还剩 '+sharesText(remaining)))
    if (cash != null) line.append(el('strong','','已到账 '+yuan(cash)))
    if (message) line.append(el('span','exit-wide',message))
    root.append(line)
  }
  return root
}

/** @param {Receipt} receipt @param {ReceiptFace} face */
function receiptSides(receipt,face) {
  const list = el('span','exit-receipt-sides')
  if (face !== 'money') {
    const plan = receipt.followed == null ? '还没看是否照做' : receipt.followed ? '✓ 照做' : '× 未照做'
    const item = el('span','exit-receipt-mark',plan)
    if (receipt.followed != null) item.dataset.checked = String(receipt.followed)
    list.append(item)
  }
  if (face !== 'plan') {
    const {net} = receipt
    const label = net == null ? '还没看赚了还是亏了' :
      net === 0 ? '持平' : (net > 0 ? '赚 ' : '亏 ') + yuan(Math.abs(net))
    const item = el('span','exit-receipt-mark',label)
    if (net != null) item.dataset.tone = tone(net)
    list.append(item)
  }
  return list
}

/** 做法和净额是两面。任一面没翻开时，只把当前面写进节点。
 * @param {{cards:readonly Receipt[],face:ReceiptFace,selected?:number,onPick?:(index:number)=>void}} view */
export function exitReceipts({cards,face,selected,onPick}) {
  const root = panel('四笔买卖有没有照做，各赚了还是亏了','exit-receipts')
  const grid = el('div','exit-receipt-grid')
  if (onPick) {
    grid.setAttribute('role','group')
    grid.setAttribute('aria-label','选一笔买卖记录')
  }
  for (const [index,receipt] of cards.slice(0,4).entries()) {
    const item = onPick ? el('button','exit-receipt') : el('div','exit-receipt')
    if (onPick && item instanceof HTMLButtonElement) {
      item.type = 'button'
      item.dataset.focus = 'exit-receipt-'+index
      item.setAttribute('aria-pressed',String(index === selected))
      item.onclick = ()=>onPick(index)
    }
    item.append(el('strong','',receipt.label),receiptSides(receipt,face))
    grid.append(item)
  }
  root.append(grid)
  const active = selected == null ? null : cards[selected]
  if (face !== 'money' && active?.detail) root.append(el('p','exit-receipt-detail',active.detail))
  return root
}

/** @param {readonly {label:string,value:string,accent?:boolean}[]} entries @param {string} result */
function guessChips(entries,result) {
  const root = panel('计划和回单的对照','exit-guess')
  const stack = el('div','exit-guess-chips')
  for (const {label,value,accent} of entries) {
    const item = el('span','exit-guess-chip')
    if (accent) item.dataset.accent = ''
    item.append(el('span','',label),el('strong','',value))
    stack.append(item)
  }
  root.append(stack,el('p','exit-guess-result',result))
  return root
}

/** @param {HTMLElement} root */
function sketch(root) {
  root.classList.add('exit-guess')
  return root
}

/** @param {0|1|2} index */
function guessLine(index) {
  const bars = [{label:'今天',open:50,high:50,low:49,close:49}]
  const axis = {min:44,max:52,ticks:[45,47,49,51]}
  /** @type {StopLine[]} */
  const lines = [{label:'碰到就卖',price:49,kind:'today'}]
  if (index === 0) lines.push({label:'还没到',price:47},{label:'还没到',price:45})
  /** @type {Mark[]} */
  const markers = [{index:0,price:49,kind:index === 1?'sale':'trigger',
    label:index === 1 ? '100 股卖在' : '今天最低'}]
  return sketch(exitPaper({bars,axis,selected:null,lines,markers,cover:1,
    note:index === 0 ? '较远的两条还没碰到' : index === 2 ? '明天的价格先盖住' : undefined}))
}

/** @param {0|1|2} index */
function guessBudget(index) {
  if (index === 0) return guessChips([
    {label:'价差亏',value:'300 元'},{label:'买入费',value:'6 元'},{label:'卖出费',value:'6 元',accent:true}
  ],'三项合在一起，亏 312 元')
  if (index === 1) return guessChips([
    {label:'原线',value:'47.00 元'},{label:'↓ 再下移',value:'0.12 元'},{label:'新线',value:'46.88 元',accent:true}
  ],'线更低，给价差留下的损失反而更大')
  return guessChips([
    {label:'总额度',value:'300 元'},{label:'两笔费用',value:'12 元'},{label:'可给价差',value:'288 元',accent:true}
  ],'100 股，每股可差 2.88 元')
}

/** @param {0|1|2} index */
function guessSellable(index) {
  if (index === 2) return sketch(exitSplit({
    lots:[{shares:50,state:'held',label:'今天买的'},{shares:50,state:'held',label:'今天买的'}],
    remaining:100,note:'两份都是今天买的，可卖 0 股'
  }))
  const root = sketch(exitQueue({held:100,sellable:0,status:index === 0 ? '尝试卖出后被挡住' : '可卖股数是 0'}))
  root.dataset.guess = index === 0 ? 'blocked' : 'sellable'
  return root
}

/** @param {0|1|2} index */
function guessFees(index) {
  const buy = {label:'买入回单',value:'6 元',accent:true}
  const sales = [{label:'卖 54 元的回单',value:'6 元'},{label:'卖 58 元的回单',value:'6 元'}]
  if (index === 0) return guessChips([...sales,buy],'两张卖单之外，还有买入费')
  if (index === 2) return guessChips([
    {label:'合回一张买单',value:'买入 200 股',accent:true},...sales
  ],'当初一次买入，拆的是卖单')
  return guessChips([buy,...sales],'一买两卖，共 18 元')
}

/** @param {0|1|2} index */
function guessLedger(index) {
  /** @type {Receipt[]} */
  const cards = [1,2,3].map(day=>({label:'第 '+day+' 笔',net:88}))
  cards.push({label:index === 2 ? '第 4 笔 · 试填' : '第 4 笔 · ？',net:index === 2 ? -100 : null})
  const root = sketch(exitReceipts({cards,face:'money'}))
  const result = index === 0 ? '前三笔合计 +264 元' :
    index === 1 ? '第四笔若亏过 264 元，合计就会转负' : '只按这个试填的数，余额 +164 元'
  root.append(el('p','exit-guess-result',result))
  return root
}

/** @param {1|2|3|4|5} part @param {0|1|2} index */
export function exitGuess(part,index) {
  switch (part) {
    case 1: return guessLine(index)
    case 2: return guessBudget(index)
    case 3: return guessSellable(index)
    case 4: return guessFees(index)
    case 5: return guessLedger(index)
  }
}
