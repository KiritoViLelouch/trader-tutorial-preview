import {el} from './dom.js'
import {marketChart} from './market-chart.js'
import {money,whole} from './numbers.js'
import {tone} from './widgets.js'

/** @typedef {import('./market-chart.js').Bar} Bar */
/** @typedef {{time:string,price:number|null,volume:number}} Print */
/** @typedef {{day:number,mine:number|null,friend:number|null}} TrialDay */

const yuan=value=>money(value,Number.isInteger(value)?0:2)+' 元'
const price=value=>money(value)+' 元'
const shares=value=>whole(value)+' 股'
const net=value=>value==null?'暂时算不了':money(value,Number.isInteger(value)?0:2,true)+' 元'

function strip(label,value) {
  const cell=el('div','screen-cell')
  cell.append(el('span','screen-key',label),el('strong','',value))
  return cell
}

function panel(label,caption) {
  const node=el('section','screen-panel')
  node.setAttribute('aria-label',label)
  if (caption) node.append(el('p','screen-key',caption))
  return node
}

/** @param {readonly (readonly [string,string])[]} cells */
function facts(cells) {
  const line=el('div','screen-facts')
  line.append(...cells.map(([label,value])=>strip(label,value)))
  return line
}

/** @param {readonly Print[]} prints */
function tape(prints) {
  const row=el('div','screen-prints')
  const max=Math.max(...prints.map(p=>p.volume),1)
  for (const p of prints) {
    const cell=strip(p.time,p.price==null?'没查到当时的价格':price(p.price))
    const amount=el('span','screen-key',shares(p.volume))
    const bar=el('span','screen-volume')
    bar.style.inlineSize=p.volume/max*100+'%'
    bar.setAttribute('aria-hidden','true')
    cell.append(amount,bar)
    row.append(cell)
  }
  return row
}

/** @param {{stock:number,previous?:number,prints?:readonly Print[],rules?:readonly {label:string,status:'yes'|'no'|'unknown'|'pending',checked?:boolean}[],matches?:number[],pending?:number[]}} view */
export function screenScanner({stock,previous,prints=[],rules=[],matches,pending=[]}) {
  const node=panel('这只股票的成交价和成交股数','模拟数据 · '+stock+' 号'+(previous==null?'':' · 昨天收盘价 '+price(previous)))
  if (prints.length) node.append(tape(prints))
  if (rules.length) {
    const signals=el('ul','screen-signals')
    for (const rule of rules) {
      const state=rule.status==='yes'?'符合':rule.status==='no'?'不符合':rule.status==='pending'?'还没到这个时间':'没查到记录'
      const item=el('li','',rule.label+' · '+state)
      if (rule.checked) item.dataset.selected='true'
      signals.append(item)
    }
    node.append(signals)
  }
  if (matches) node.append(el('p','',matches.length?'符合条件的是 '+matches.map(n=>n+' 号').join('、'):'这次没有一只股票符合所有条件。'))
  if (pending.length) node.append(el('p','screen-key','待查 '+pending.map(n=>n+' 号').join('、')))
  return node
}

/** @param {number} first @param {readonly TrialDay[]} days @param {number} selected */
function dayBand(first,days,selected,revealedThrough=0) {
  const band=el('ol','screen-day-band')
  band.setAttribute('aria-label',first===1?'前十天':'后十天')
  for (let day=first;day<first+10;day++) {
    const entry=days.find(row=>row.day===day)
    const mark=el('li','',String(day))
    const seen=day<=revealedThrough
    const text=entry?(entry.mine==null||entry.friend==null?'暂时算不了':'已经看过'):seen?'已经看过':'还没看'
    mark.setAttribute('aria-label','第 '+day+' 天，'+text)
    if (entry||seen) mark.dataset.revealed='true'
    if (day===selected) mark.setAttribute('aria-current','step')
    band.append(mark)
  }
  return band
}

/** @param {TrialDay} day @param {boolean} fees */
function dayProfit({day,mine,friend},fees) {
  const block=el('div','screen-profit')
  const max=Math.max(Math.abs(mine??0),Math.abs(friend??0),1)
  block.append(el('strong','','第 '+day+' 天'+(fees?'扣费后赚或亏了多少':'赚或亏了多少（不扣费）')))
  for (const [label,value] of /** @type {const} */ ([['我的筛选',mine],['朋友随便挑',friend]])) {
    const row=el('div','screen-profit-row')
    const track=el('span','screen-profit-track')
    track.setAttribute('aria-hidden','true')
    if (value!=null&&value!==0) {
      const bar=el('span','screen-profit-bar')
      bar.dataset.tone=tone(value)
      bar.style.inlineSize=Math.abs(value)/max*48+'%'
      track.append(bar)
    }
    row.append(el('span','',label),track,el('strong','',net(value)))
    block.append(row)
  }
  return block
}

/** @param {{fees?:boolean,segment?:0|1,days?:readonly TrialDay[],reviewed?:boolean,locked?:boolean,revealedThrough?:number,detail?:{stock:number,entry?:number,exit?:number,gross?:number,net?:number,bars?:readonly Bar[]},totals?:{mine:number,friend:number,wins:number}}} view */
export function screenReplay({fees=false,segment=0,days=[],reviewed=false,locked=false,revealedThrough=0,detail,totals}) {
  const caption=reviewed?'模拟数据 · 这些日子已经看过':locked?'模拟数据 · 条件已经定好':'模拟数据 · 先用前十天试条件'
  const node=panel('前十天试条件，后十天检查结果',caption)
  const active=days.at(-1)
  const track=el('div','screen-day-track')
  const first=el('div')
  const second=el('div')
  first.append(el('span','screen-key','前十天 · 试用'),dayBand(1,segment?[]:days,active?.day,segment?10:revealedThrough))
  second.append(el('span','screen-key','后十天 · 复查'),dayBand(11,segment?days:[],active?.day,segment?revealedThrough:0))
  track.append(first,second)
  node.append(track)
  if (active) node.append(dayProfit(active,fees))
  if (totals) node.append(facts([['赚了钱的天数',whole(totals.wins)+' 天'],['我的合计',net(totals.mine)],['朋友合计',net(totals.friend)]]))
  if (detail) {
    if (detail.bars?.length) {
      node.append(marketChart({bars:detail.bars,title:detail.stock+' 号买入和卖出的价格',volume:false,reads:['open']}))
    }
    /** @type {[string,string][]} */
    const readings=[[detail.stock+' 号',detail.entry==null?'还没查到买入价':price(detail.entry)]]
    if (detail.exit!=null) readings.push(['次日开盘',price(detail.exit)])
    if (detail.gross!=null) readings.push(['没扣费用的盈亏',net(detail.gross)])
    if (detail.net!=null) readings.push([fees?'扣完费用赚或亏了多少':'这次不扣费，结果不变',net(detail.net)])
    node.append(facts(readings))
  }
  return node
}

/** @param {(number|null)[]} values @param {number} unitMax @param {string} label */
function valueBand(values,unitMax,label) {
  const row=el('div','screen-value-band')
  const unique=Array.from(new Set(values))
  const missing=values.filter(value=>value==null).length
  const summary=missing?'缺 '+whole(missing)+' 天市值':unique.length===1?'每天 '+yuan(unique[0]):
    values.length?(values.length+' 天合计 '+yuan(values.reduce((sum,value)=>sum+value,0))):'暂无记录'
  row.append(el('span','screen-key',label),el('strong','',summary))
  const bars=el('div','screen-value-bars')
  bars.setAttribute('aria-hidden','true')
  for (const value of values) {
    const bar=el('span')
    if (value==null) bar.dataset.missing='true'
    else bar.style.blockSize=Math.max(1,value/unitMax*100)+'%'
    bars.append(bar)
  }
  row.append(bars)
  return row
}

/** @param {{market:string,span?:{from:string,to:string},values?:(number|null)[],mean?:number|null,units?:number,maximum?:number,limit?:string}} view */
export function screenQuota({market,span,values,mean,units,maximum,limit}) {
  const node=panel('新股申购额度','模拟数据 · '+market)
  if (span) node.append(el('strong','','计入 '+span.from+' 至 '+span.to))
  if (values?.length) {
    const days=el('div','screen-day-track')
    const max=Math.max(...values.filter(value=>value!=null),1)
    days.append(valueBand(values.slice(0,10),max,'前十个交易日'),valueBand(values.slice(10,20),max,'后十个交易日'))
    node.append(days)
  }
  if (mean!==undefined) node.append(facts([['这 20 天平均每天的市值',mean==null?'待查':yuan(mean)]]))
  if (units!==undefined) {
    const rack=el('div','screen-units')
    const visible=Math.min(8,Math.max(0,units))
    for (let i=0;i<visible;i++) rack.append(el('span','','500'))
    if (units>visible) rack.append(el('span','','另 '+whole(units-visible)+' 份'))
    node.append(el('p','screen-key','按市值可以申请 '+whole(units)+' 份 · 每份 500 股'),rack)
  }
  if (maximum!==undefined) {
    /** @type {[string,string][]} */
    const readings=[['这次最多能申请',shares(maximum)]]
    if (limit) readings.push(['哪一项限制了股数',limit])
    node.append(facts(readings))
  }
  return node
}

/** @param {readonly string[]} numbers @param {readonly string[]} [winning] */
function ticketLine(numbers,winning) {
  const line=el('ul','screen-tickets')
  for (const number of numbers) {
    const ticket=el('li','',number)
    if (winning?.includes(number)) {
      ticket.dataset.won='true'
      ticket.append(el('span','','中签'))
    }
    line.append(ticket)
  }
  return line
}

/** @param {{date:string,stage:0|1|2|3,requested?:number,numbers?:string[],winning?:string[],cash?:number,due?:number,paid?:number,abandoned?:number,prior?:number,restriction?:string}} view */
export function screenTickets({date,stage,requested,numbers,winning,cash,due,paid,abandoned,prior,restriction}) {
  const node=panel('新股申购与缴款','模拟数据 · '+date)
  if (stage>0) node.append(el('p','screen-key','上一张 · '+['8 月 12 日','8 月 13 日','8 月 14 日'][stage-1]))
  /** @type {[string,string][]} */
  const readings=[]
  if (stage===0&&requested!==undefined) readings.push(['申请数量',shares(requested)],['今天要先交多少钱',yuan(0)])
  if (stage===1&&numbers?.length) node.append(ticketLine(numbers))
  if (stage>=2&&winning?.length) node.append(ticketLine(winning,winning))
  if (stage>=2&&winning&&!winning.length) readings.push(['中签号码','无'])
  if (stage>=2&&due!==undefined) readings.push(['要备多少钱',yuan(due)])
  if (stage===2&&cash!==undefined) readings.push(['可用资金',yuan(cash)])
  if (stage>=2&&paid!==undefined) readings.push(['这些钱够买几股',shares(paid)])
  if (stage>=2&&abandoned!==undefined) readings.push(['放弃认购的股数',shares(abandoned)])
  if (stage===3&&prior!==undefined) readings.push(['12 个月里放弃了几次',whole(prior)+' 次'])
  if (readings.length) node.append(facts(readings))
  if (stage===3&&restriction) node.append(el('p','',restriction))
  return node
}

/** @param {{bars?:readonly Bar[],cost?:number,quote?:number,available?:number,held?:number,source?:string,change?:number,date?:string,basis?:string,reference?:{issue?:number,opening?:number},cash?:number}} view */
export function screenListing({bars=[],cost,quote,available,held,source,change,date,basis,reference,cash}) {
  const node=panel('上市前后各批股票的成本与可卖数','模拟数据'+(date?' · '+date:''))
  const rules=[{price:reference?.issue,label:'发行价'},{price:reference?.opening,label:'开盘买价'}].filter(rule=>rule.price!=null)
  if (bars.length) {
    const reads=bars.length>1?/** @type {const} */ (['open']):/** @type {const} */ (['close'])
    const chart=marketChart({bars,title:bars.length>1?'看到次日开盘':'上市日的价格',volume:false,reads,
      baselines:rules.filter((rule,i)=>!i||rule.price!==rules[0].price).map(rule=>({...rule,label:rule.label+' '+price(rule.price)}))})
    chart.classList.add('screen-chart')
    node.append(chart)
  }
  if (source) node.append(el('strong','',source))
  /** @type {[string,string][]} */
  const readings=[]
  if (cost!==undefined) readings.push(['这批的每股成本',price(cost)])
  if (quote!==undefined) readings.push([basis??'当前报价',price(quote)])
  if (held!==undefined) readings.push(['持股',shares(held)])
  if (available!==undefined) readings.push(['今日可卖',shares(available)])
  if (change!==undefined) readings.push(['这批盈亏',net(change)])
  if (cash!==undefined) readings.push(['现金',yuan(cash)])
  if (readings.length) node.append(facts(readings))
  return node
}

/** @param {{year:number,below:number,total:number,percent:number,basis:string}} view */
export function screenStats({year,below,total,percent,basis}) {
  const node=panel('过去上市的新股，第一天收盘时有多少只跌了',year+' 年在沪深两市上市的新股，数字还要核实')
  const meter=el('div','screen-market-meter')
  meter.setAttribute('aria-hidden','true')
  const fill=el('span')
  fill.style.inlineSize=percent+'%'
  meter.append(fill)
  node.append(facts([[basis,whole(below)+' / '+whole(total)+' 只'],['占比',money(percent,Number.isInteger(percent)?0:2)+'%']]),meter)
  return node
}

/** @param {{prints?:readonly {time:string,price:number}[],opening?:number,pausedUntil?:string,marks?:readonly {label:string,price:number,touched?:boolean}[],halted?:boolean,floor?:number,ceiling?:number}} view */
export function screenClock({prints=[],opening,pausedUntil,marks=[],halted,floor,ceiling}) {
  const node=panel('按时间看模拟成交','模拟数据 · 北京时间')
  if (floor!==undefined&&ceiling!==undefined) {
    node.append(facts([['今天最低能到',price(floor)],['今天最高能到',price(ceiling)]]))
    return node
  }
  if (prints.length) {
    const recent=prints.slice(-3)
    const clock=facts(recent.map(p=>[p.time,price(p.price)]))
    clock.classList.add('screen-clock')
    node.append(clock)
  }
  if (halted&&pausedUntil) node.append(el('p','screen-halt','暂停交易，到 '+pausedUntil+' 复牌'))
  if (opening!==undefined||marks.length) {
    const list=el('ul','screen-signals')
    if (opening!==undefined) list.append(el('li','','今天开盘 '+price(opening)))
    for (const mark of marks) {
      const item=el('li','',mark.label+' · '+price(mark.price)+(mark.touched?' · 今天已经到过':''))
      if (mark.touched) item.dataset.selected='true'
      list.append(item)
    }
    node.append(list)
  }
  return node
}

/** @param {readonly (readonly [string,string])[]} captions @param {number} mark @param {'cover'|'stamp'|'warn'} style */
function markedFacts(captions,mark,style) {
  const row=facts(captions)
  row.children[mark].setAttribute('data-mark',style)
  return row
}

function guessScanner(option) {
  if (option===0) return markedFacts([['存表时刻','10:00'],['今天收盘价','还没发生']],1,'cover')
  if (option===1) {
    const row=markedFacts([['9:30','累计 300 股'],['9:40','累计 500 股'],['10:00','累计 1,200 股']],2,'stamp')
    const line=el('span','screen-volume')
    line.setAttribute('aria-hidden','true')
    row.children[2].append(line)
    return row
  }
  return markedFacts([['日历停在','今天 10:00'],['明天的第一名','还不能填']],1,'cover')
}

function guessReplay(option) {
  if (option===0) return markedFacts([['第 10 天','原条件已封存'],['第 11 天','看过输赢才删条件']],1,'warn')
  if (option===1) {
    const days=el('ol','screen-day-band screen-nine')
    for (let i=11;i<=20;i++) {
      const day=el('li','',i===11?'×':String(i))
      day.setAttribute('aria-label',i===11?'第 11 天被删':'第 '+i+' 天仍保留')
      if (i===11) day.dataset.mark='warn'
      days.append(day)
    }
    return days
  }
  const node=el('div','screen-original')
  node.append(strip('原条件','照原样核后十天'),strip('改过的条件','另找没用过的日子'))
  return node
}

function guessQuota(option) {
  if (option===0) return markedFacts([['深市股票','20,000 元'],['账户现金','10,000 元'],['沪市合格市值','0 元']],2,'stamp')
  if (option===1) return markedFacts([['转入的现金','10,000 元'],['记入','可用款'],['申购市值','不变']],1,'stamp')
  return markedFacts([['深市股票','20,000 元'],['归到','深市市值'],['沪市市值','不变']],1,'stamp')
}

function guessTickets(option) {
  const node=el('div','screen-guess-tickets')
  if (option<2) {
    node.append(ticketLine(['031','032','033'],['032']))
    node.append(el('strong','',option===0?'三个配号里只中一个':'一个号对应 500 股'))
  } else node.append(markedFacts([['周三申购','没有预缴'],['周五缴款','中签才扣钱']],1,'stamp'))
  return node
}

function guessListing(option) {
  const ruler=el('div','screen-price-ruler')
  const levels=[['发行价','12 元'],['收盘','14 元'],['开盘买价','15 元']]
  const focus=['开盘那笔的成本是 15 元','中签那笔的成本仍是 12 元','14 元收在两笔成本中间'][option]
  for (const [i,[label,value]] of levels.entries()) {
    const mark=strip(label,value)
    if (i===(option===0?2:option===1?0:1)) mark.dataset.mark='stamp'
    ruler.append(mark)
  }
  ruler.append(el('span','sr-only',focus))
  return ruler
}

function guessClock(option) {
  if (option===0) return markedFacts([['今天开盘','20 元'],['往上 30%','加 6 元'],['第一次碰到','26 元']],2,'stamp')
  if (option===1) return markedFacts([['误用发行价','12 元'],['算出的价格','15.60 元'],['实际起点','今天开盘 20 元']],0,'warn')
  return markedFacts([['今天开盘','20 元'],['先经过 30%','26 元'],['这才是 60%','32 元']],1,'stamp')
}

const guesses=[guessScanner,guessReplay,guessQuota,guessTickets,guessListing,guessClock]

/** @param {number} part @param {number} option 大纲原顺序 A、B、C。 */
export function screenGuess(part,option) {
  const node=el('div','screen-panel screen-guess')
  node.append(guesses[part-1](option))
  return node
}
