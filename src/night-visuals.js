import {keyed} from './legend.js'
import {action} from './experiment.js'
import {el} from './dom.js'
import {money, whole} from './numbers.js'
import {tone} from './widgets.js'

/** @typedef {{id:string,label:string,date?:string,elapsed?:string|number,remaining?:string|number,
 * detail?:string,progress?:number}} Clock */
/** @typedef {{label:string,actual?:number|null,reference?:number|null,referenceLabel?:string,
 * actualLabel?:string,unit:string,difference?:number|null,range?:readonly [number,number],note?:string}} Compare */
/** @typedef {{label?:string,price?:number|null,reference?:number|null,difference?:number|null,note?:string}} Quote */
/** @typedef {{locator:string,heading?:string,value?:string|number,unit?:string,period?:string,
 * basis?:string,date?:string,url?:string,source?:string,note?:string}} Excerpt */
/** @typedef {{label:string,date?:string,detail?:string,
 * state?:'record'|'filed'|'read'|'trade'|'workday'|'weekend'|'deadline'|'pending'}} CalendarDay */
/** @typedef {{cash:number,shares:number,price?:number|null,position?:number|null,baseline:number,
 * total?:number|null,difference?:number|null,cap?:number,note?:string}} Balance */

const dollars = value => money(value) + ' 美元'
const valueText = (value,unit) => money(value) + (unit ? ' ' + unit : '')
const daysText = value => typeof value === 'number' ? whole(value) + ' 天' : value
const accessibleShareCount = value => whole(value) + ' 股'
const bound = (value,max) => Math.min(max,Math.max(0,value))

/** @param {string} cls @param {string} label */
function paper(cls,label) {
  const root = el('section','night-paper ' + cls)
  root.setAttribute('aria-label',label)
  return root
}

/** @param {string} title @param {string} value @param {string} [cls] */
function valueItem(title,value,cls='night-value') {
  const item = el('span',cls)
  item.append(el('span','',title),el('strong','',value))
  return item
}

/** @param {HTMLElement} item @param {'actual'|'reference'|'cash'|'stocks'} source */
function showSource(item,source) {
  item.dataset.source=source
  const label=item.firstElementChild
  if (label instanceof HTMLElement) keyed(label,source==='cash'?'stripe':source==='reference'?'outline':'block')
}

/**
 * @param {number} value
 * @param {string} unit
 * @param {string} reference
 * @param {readonly [string,string]} [directions]
 */
function shift(value,unit,reference,directions=['高了','低了']) {
  const label = value===0 ? '和'+reference+'一样，相差' : '比'+reference+directions[value>0?0:1]
  const amount = valueText(Math.abs(value),unit)
  const item = valueItem(label,amount,'night-shift')
  item.setAttribute('role','group')
  item.setAttribute('aria-label',label+' '+amount)
  for (const child of item.children) child.setAttribute('aria-hidden','true')
  item.dataset.tone = tone(value)
  return item
}

/** 每枚日期章只显示自己的起点和读数。换算和是否揭开由课程决定。
 * @param {{stamps:readonly Clock[],selected?:string,onPick?:(id:string)=>void}} view */
export function nightClocks({stamps,selected,onPick}) {
  const root = paper('night-clocks','分别看公司交报告的两个期限')
  if (onPick) root.setAttribute('role','group')
  for (const stamp of stamps.slice(0,2)) {
    const started = stamp.elapsed != null || stamp.remaining != null || stamp.date != null
    const tile = onPick ? action('night-clock-'+stamp.id,stamp.label,()=>onPick(stamp.id)) :
      el('div','',stamp.label)
    tile.classList.add('night-clock')
    if (onPick) tile.setAttribute('aria-pressed',String(selected === stamp.id))
    const head = el('span','night-clock-title')
    head.append(el('strong','',stamp.label))
    if (stamp.date) head.append(el('span','',stamp.date))
    tile.replaceChildren(head)
    if (stamp.elapsed != null || stamp.remaining != null) {
      const counters = el('span','night-counters')
      if (stamp.elapsed != null) counters.append(valueItem('已经过了多久？',daysText(stamp.elapsed)))
      if (stamp.remaining != null) counters.append(valueItem('还剩多久要交？',daysText(stamp.remaining)))
      tile.append(counters)
    } else if (!started) tile.append(el('span','night-quiet','还没选开始数的日子'))
    if (started && stamp.progress != null) {
      const scale = el('span','night-clock-rail')
      scale.setAttribute('aria-hidden','true')
      const fill = el('span','')
      fill.style.width = (bound(stamp.progress,1)*100) + '%'
      scale.append(fill)
      tile.append(scale)
    }
    if (stamp.detail) tile.append(el('span','night-clock-detail',stamp.detail))
    root.append(tile)
  }
  return root
}

/** @param {number} value @param {number} min @param {number} max */
const scaleX = (value,min,max)=>100*(value-min)/(max-min)

/** 两者同一把尺。读数写在带外，贴得很近也不会叠字。
 * @param {number} actual @param {number} reference @param {number|null|undefined} difference */
function comparisonRuler(actual,reference,difference) {
  const track = el('div','night-comparison-ruler')
  const minimum = Math.min(0,actual,reference)
  const maximum = Math.max(minimum+1,actual,reference)
  const from = scaleX(0,minimum,maximum)
  const baseline = el('span','night-comparison-zero')
  baseline.style.left = from + '%'
  track.append(baseline)
  for (const [index,value] of [actual,reference].entries()) {
    const to = scaleX(value,minimum,maximum)
    const strip = el('span','night-comparison-strip')
    strip.dataset.row = String(index)
    strip.style.left = Math.min(from,to)+'%'
    strip.style.width = Math.abs(to-from)+'%'
    track.append(strip)
  }
  if (difference != null && actual !== reference) {
    const a = scaleX(actual,minimum,maximum)
    const b = scaleX(reference,minimum,maximum)
    const notch = el('span','night-comparison-gap')
    notch.dataset.tone = tone(difference)
    notch.style.left = Math.min(a,b)+'%'
    notch.style.width = Math.abs(a-b)+'%'
    track.append(notch)
  }
  track.setAttribute('aria-hidden','true')
  return track
}

/** 只比这一行同期间、同单位的两个数。缺项不补零。
 * @param {Compare} view */
export function nightCompare({label,actual,reference,referenceLabel='公布前估的数',actualLabel='公司公布的数',
  unit,difference,range,note}) {
  const root = paper('night-compare',label)
  const head = el('div','night-heading')
  head.append(el('strong','',label))
  if (unit) head.append(el('span','',unit))
  root.append(head)
  const values = el('div','night-values')
  if (actual != null) {
    const item = valueItem(actualLabel,money(actual))
    showSource(item,'actual')
    values.append(item)
  }
  if (reference != null) {
    const item = valueItem(referenceLabel,money(reference))
    showSource(item,'reference')
    values.append(item)
  }
  if (actual != null && reference != null && difference != null) values.append(shift(difference,unit,'估计'))
  if (values.childElementCount) root.append(values)
  if (actual != null && reference != null) root.append(comparisonRuler(actual,reference,difference))
  if (range) root.append(el('p','night-note','公司估计在 '+money(range[0])+' 至 '+valueText(range[1],unit)))
  if (note) root.append(el('p','night-note',note))
  return root
}

/** 盘后单独提供一张小票。
 * @param {Quote} view */
export function nightTicket({label='收盘以后成交的价',price,reference,difference,note}) {
  const root = paper('night-ticket',label)
  const ticket = el('div','night-values')
  ticket.append(valueItem(label,price == null ? '还没打开看' : dollars(price)))
  if (price != null && reference != null) ticket.append(valueItem('正常交易的收盘价',dollars(reference)))
  if (price != null && difference != null) ticket.append(shift(difference,'美元','收盘价'))
  root.append(ticket)
  if (note) root.append(el('p','night-note',note))
  return root
}

/** 一次只转写一行真实公告，链接和公司行情分离。
 * @param {Excerpt} view */
export function nightExcerpt({locator,heading,value,unit,period,basis,date,url,source,note}) {
  const root = paper('night-excerpt','英伟达真实公告中的一行')
  const line = el('div','night-excerpt-locator')
  line.append(el('span','night-source-tag',date ? '来自公告，发布日期 '+date : '真实公告'),
    el('strong','night-locator',locator))
  root.append(line)
  if (heading || value != null || period || basis) {
    const reading = el('div','night-excerpt-row')
    if (heading) reading.append(el('strong','',heading))
    if (value != null) {
      const text = typeof value === 'number' ? money(value) : value
      reading.append(el('strong','night-excerpt-number',text + (unit ? ' '+unit : '')))
    }
    if (period || basis) {
      const context = el('span','night-excerpt-context',[period,basis].filter(Boolean).join(' · '))
      reading.append(context)
    }
    root.append(reading)
  }
  if (note) root.append(el('p','night-note',note))
  if (url?.startsWith('https://')) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      root.append(el('p','night-note','现在还不能打开公告'))
    } else {
      const link = el('a','night-source',source ?? '打开原公告，看看这一行怎么写')
      link.href = url
      link.target = '_blank'
      link.rel = 'noopener noreferrer'
      root.append(link)
    }
  }
  return root
}

/** 按给出的记录日和提交日排版。周末保留位置，但明确跳过。
 * @param {{days:readonly CalendarDay[],note?:string}} view */
export function nightCalendar({days,note}) {
  const root = paper('night-calendar','比较表上记的日期、交表日期和阅读日期')
  const row = el('ol','night-day-list')
  row.style.gridTemplateColumns = 'repeat(' + Math.max(1,Math.min(7,days.length)) + ',minmax(0,1fr))'
  for (const day of days.slice(0,7)) {
    const item = el('li','night-day')
    if (day.state) item.dataset.state = day.state
    item.append(el('strong','',day.label))
    if (day.date) item.append(el('span','',day.date))
    if (day.detail) item.append(el('span','',day.detail))
    else if (day.state === 'weekend') item.append(el('span','','周末不算'))
    row.append(item)
  }
  root.append(row)
  if (note) root.append(el('p','night-note',note))
  return root
}

/** @param {number} value @param {number} cap */
const fraction = (value,cap) => (bound(value,cap) / cap * 100) + '%'

/** 原来估值刻度一直保留。现金从左边固定，剩股估值只在右端伸缩。
 * @param {Balance} view */
export function nightBalance({cash,shares,price,position,baseline,total,difference,cap,note}) {
  const root = paper('night-balance','比较卖掉后留下的现金和过夜的股票')
  const initialShares = Math.max(0,baseline-cash)
  const displayedPosition = position ?? initialShares
  const width = Math.max(1,cap ?? baseline*1.25,cash)
  const strip = el('div','night-balance-track')
  strip.setAttribute('aria-hidden','true')
  const cashBlock = el('span','night-cash-block')
  const shareBlock = el('span','night-stock-block')
  const marker = el('span','night-balance-baseline')
  cashBlock.style.width = fraction(cash,width)
  shareBlock.style.left = fraction(cash,width)
  shareBlock.style.width = fraction(Math.min(displayedPosition,Math.max(0,width-cash)),width)
  if (price != null && difference != null) shareBlock.dataset.tone = tone(difference)
  marker.style.left = fraction(baseline,width)
  strip.append(cashBlock,shareBlock,marker)
  const values = el('div','night-values night-balance-values')
  const left = valueItem('卖出后手里的现金',dollars(cash))
  showSource(left,'cash')
  const right = valueItem('留过夜的股票',accessibleShareCount(shares))
  showSource(right,'stocks')
  values.append(left,right)
  if (price != null) values.append(valueItem('开盘时一股多少钱？',dollars(price)))
  root.append(values,strip)
  if (price != null && baseline > 0) {
    const origin = el('span','night-balance-origin','昨晚决定时一共值 ' + dollars(baseline))
    origin.style.width = fraction(baseline,width)
    root.append(origin)
  }
  const results = el('div','night-values night-balance-summary')
  if (price != null && total != null) results.append(valueItem('现金和股票加起来值多少？',dollars(total)))
  if (price != null && difference != null) results.append(difference ? shift(difference,'美元','昨晚',['多了','少了']) : valueItem('加起来的结果','和昨晚决定时值一样多'))
  if (results.childElementCount) root.append(results)
  if (note) root.append(el('p','night-note',note))
  return root
}

/** @param {HTMLElement} node */
function guess(node) {
  node.classList.add('night-guess')
  return node
}

/** @param {'quarter'|'year'|'event'} kind */
function filingStrip(kind) {
  const root = guess(paper('night-filing','申报文件覆盖的期间'))
  if (kind === 'event') {
    root.append(valueItem('8-K','公告发生当天','night-event-stamp'))
    return root
  }
  const header = el('div','night-heading')
  header.append(el('strong','',kind === 'year' ? '10-K' : '10-Q'))
  root.append(header)
  const quarters = el('div','night-quarter-grid')
  quarters.dataset.full = String(kind === 'year')
  for (let i=1;i<=4;i++) {
    const block = el('span','night-quarter')
    if (kind === 'quarter' && i === 4) {
      block.dataset.blank = ''
      block.append(el('span','','第四季'),el('strong','','此格留空'))
    } else {
      block.append(el('span','','第 '+i+' 季'))
    }
    quarters.append(block)
  }
  root.append(quarters)
  if (kind === 'year') root.append(el('p','night-year-bracket','四季一起覆盖'))
  return root
}

/** @param {0|1|2} index */
function guessProfit(index) {
  if (index === 0) return guess(nightCompare({label:'本季每股收益',actual:2,actualLabel:'实际赚',
    reference:0,referenceLabel:'盈亏分界',unit:'美元',note:'实际收益仍在零以上'}))
  return guess(nightCompare({label:'本季每股收益',actual:2,actualLabel:'实际赚',
    reference:3,referenceLabel:'事前平均估',unit:'美元',difference:index === 2 ? -1 : null,
    note:index === 2 ? '从预期的 3 量到实际的 2' : '另一端是 3，比较从预期开始'}))
}

/** @param {0|1|2} index */
function guessFilingLine(index) {
  if (index === 0) return guess(nightExcerpt({locator:'Q4 FY26',heading:'Revenue',period:'第四财季',
    basis:'本季实际',date:'2026-02-25',note:'第四财季截至 2026-01-25'}))
  if (index === 1) {
    const root = filingStrip('year')
    const header = root.querySelector('.night-heading')
    if (header) header.replaceChildren(el('strong','','FY26'))
    return root
  }
  return guess(nightExcerpt({locator:'Outlook',heading:'Q1 FY27',period:'下一财季',basis:'公司预计',
    date:'2026-02-25'}))
}

/** @param {0|1|2} index */
function guessOldPosition(index) {
  /** @type {CalendarDay[]} */
  const days = [{label:'季末',detail:'800 股',state:'record'}]
  if (index === 1) days.push({label:'离开季末以后',detail:'封面没写',state:'pending'},
    {label:'今天读到',detail:'持股未知',state:'read'})
  else if (index === 2) days.push({label:'如果没卖',detail:'仍有 800 股',state:'filed'})
  return guess(nightCalendar({days,note:index === 0 ? '800 股只对应季末' :
    index === 1 ? '后两格不能从季末记录填出来' : '这是一个可能走法'}))
}

/** @param {0|1|2} index */
function guessOvernight(index) {
  const root = guess(paper('night-share-example','一股变现金，另外三股过夜'))
  const row = el('div','night-guess-shares')
  const cash = valueItem('卖出 1 股','固定 50 美元','night-guess-share')
  cash.dataset.kind = 'cash'
  cash.append(el('span','night-guess-share-meter'))
  row.append(cash)
  for (let i=0;i<3;i++) {
    const stock = valueItem('过夜 1 股','少 8 美元','night-guess-share')
    stock.dataset.kind = 'stock'
    stock.append(el('span','night-guess-share-meter'))
    if (index === 1 && i > 0) stock.dataset.other = ''
    row.append(stock)
  }
  root.append(row,el('p','night-note',index === 0 ? '卖掉的一股已变成现金' :
    index === 1 ? '另两股也各少 8 美元' : '三份各少 8 美元，一共少 24 美元'))
  return root
}

/** @param {1|2|3|4|5} part @param {0|1|2} index */
export function nightGuess(part,index) {
  switch (part) {
    case 1: return filingStrip(index === 0 ? 'quarter' : index === 1 ? 'year' : 'event')
    case 2: return guessProfit(index)
    case 3: return guessFilingLine(index)
    case 4: return guessOldPosition(index)
    case 5: return guessOvernight(index)
  }
}
