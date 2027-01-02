import {el} from './dom.js'
import {marketChart} from './market-chart.js'
import {money,whole} from './numbers.js'
import {tone} from './widgets.js'
import {boards,seatRows} from './rankings-math.js'

/** @typedef {import('./market-chart.js').Bar} Bar */
/** @typedef {ReturnType<typeof seatRows>[number]} Seat */
/** @typedef {ReturnType<typeof import('./rankings-math.js').flowLedger>} Flow */
/** @typedef {ReturnType<typeof import('./rankings-math.js').rankTrade>} Trade */
/** @typedef {ReturnType<typeof import('./rankings-math.js').rankTotal>} Totals */
/** @typedef {{day:number,when:string,label:string,price?:number,invalid?:boolean}} Event */
/** @typedef {{label:string,value:string|number}} Field */

const simulation='模拟数据 · 股票和营业部是编的 · 仅作教学'
const yuan=n=>money(n,2)+' 元'
const signed=n=>money(n,2,true)+' 元'
const wan=n=>money(n,Number.isInteger(n)?0:2)+' 万元'
const dayName=day=>day===0?'榜单日':'第 '+day+' 天'
const boardNames=['甲榜','乙榜','丙榜']

/** @param {string} kind @param {string} name */
function paper(kind,name) {
  const node=el('section','ranking-paper ranking-'+kind)
  node.setAttribute('aria-label',name)
  node.append(el('p','ranking-source',simulation))
  return node
}

/** @param {string} label @param {string|number} value */
function cell(label,value) {
  const item=el('div','ranking-cell')
  item.append(el('span','ranking-key',label),el('strong','',String(value)))
  return item
}

/** @param {readonly [string,string|number][]} values */
function metricLine(values) {
  const group=el('div','ranking-line')
  for (const [label,value] of values) group.append(cell(label,value))
  return group
}

/** @param {{board:number|string,metric:number|string,rank:number|null,threshold:number,value:number|null,
 * qualified?:boolean|null,selected?:boolean|null,fields?:readonly Field[]}} view */
export function rankingGate({board,metric,rank,threshold,value,qualified,selected,fields=[]}) {
  const boardText=typeof board==='number'?boards[board]:board
  const metricText=typeof metric==='number'?['收盘','振幅','换手'][metric]:metric
  const node=paper('gate',boardText+' · '+metricText+'日榜')
  node.append(el('strong','ranking-title',boardText+' · '+metricText+(fields.length?'排名':'一路')))
  if (fields.length) {
    const facts=el('div','ranking-line')
    for (const {label,value} of fields) facts.append(cell(label,value))
    node.append(facts)
  }
  const main=board===0||board===1||board==='沪主板'||board==='深主板'
  const closing=metric===0||metricText==='收盘'
  const unit=closing&&main?' 个百分点':'%'
  const amount=n=>money(n,2,closing)+unit
  const gate=metricLine([['计算值',value==null?'资料待查':amount(value)],
    [closing?'幅度门槛':'门槛',money(threshold,2)+unit],
    ['这一项',qualified==null?'待查':qualified?'已达到':'还没到']])
  if (closing&&value!=null) gate.children[0].setAttribute('data-tone',tone(value))
  gate.classList.add('ranking-gate-values')
  node.append(gate)
  const places=el('div','ranking-places')
  places.setAttribute('aria-label','前五名的边界')
  for (const number of [1,2,3,4,5,Math.max(6,rank??6)]) {
    const ticket=el('span','ranking-place','第 '+number+' 名')
    if (number===5) ticket.dataset.cutoff=''
    if (number===rank) ticket.dataset.selected=''
    places.append(ticket)
  }
  node.append(places)
  const status=fields.length?
    (selected==null?'少了一个数字，还不知道能不能上榜':selected?'按这一项能上榜':'按这一项上不了榜'):
    selected==null?'资料不齐，这一路待查':selected?'这一路入选':'这一路未入选'
  node.append(el('strong','ranking-title',status))
  return node
}

/** A27.2 的榜单把旧样本的每个金额放大 1,000 倍，再按万元展示。
 * @param {number} original @param {boolean} [sign] */
export const seatAmount=(original,sign=false)=>money(original/10,0,sign)+' 万元'

/** @param {{row?:Seat,face?:'buy'|'sell',missing?:boolean,split?:boolean,total?:number,wide?:boolean}} view */
export function rankingSeat({row,face='buy',missing=false,split=false,total,wide=false}) {
  const amount=wide?seatAmount:yuan
  const difference=wide?n=>seatAmount(n,true):signed
  const node=paper('seat','同一行的买卖金额')
  if (!row) {
    if(total!=null)node.append(metricLine([['全场买入合计',amount(total)],['全场卖出合计',amount(total)]]))
    return node
  }
  const rank=face==='buy'?row.buyRank:row.sellRank
  const facing=face==='buy'?'买入榜':'卖出榜'
  const label=missing||rank>5?facing+(wide?'没有这一行，还显示着上一张榜的记录':'未列 · 保留原行'):facing+'第 '+rank+' 名'
  node.append(el('strong','ranking-title',row.label+' · '+label),
    metricLine([['买入',amount(row.buy)],['卖出',amount(row.sell)],['买卖差额',difference(row.net)]]))
  if (split&&row.buy===27000) {
    const slips=metricLine([['一张客户小票',amount(16200)],['另一张客户小票',amount(10800)]])
    slips.classList.add('ranking-seat-split')
    node.append(slips)
  }
  if (total!=null) node.append(metricLine([['全场买入合计',amount(total)],['全场卖出合计',amount(total)]]))
  return node
}

/** @param {{result:Flow,lab?:boolean,min?:number,other?:number}} view */
export function rankingFlows({result,lab=false,min=2,other=0}) {
  const node=paper('flows','每一笔成交同时有买和卖')
  const book=el('div','ranking-flow-book')
  const heads=el('div','ranking-flow-head')
  for (const label of ['成交','买方','卖方','主动方','筛选']) heads.append(el('span','',label))
  book.append(heads)
  for (const [i,row] of result.rows.entries()) {
    const slip=el('div','ranking-flow-row')
    slip.setAttribute('role','group')
    const label=row.quantity==null?'另一只':'第 '+(i+1)+' 笔'
    slip.dataset.included=String(row.included)
    const title=el('span','',label)
    if (row.quantity!=null) title.append(el('br'),whole(row.quantity)+' 股')
    slip.append(title,el('strong','ranking-buy',wan(row.amount)),
      el('strong','ranking-sell',wan(row.amount)),el('span','',row.buy?'买方':'卖方'),
      el('span','ranking-filter',row.included?'计入':'未计'))
    const quantity=row.quantity==null?'':('成交 '+whole(row.quantity)+' 股，')
    slip.setAttribute('aria-label',label+'，'+quantity+'买方 '+wan(row.amount)+
      '，卖方 '+wan(row.amount)+'，主动'+(row.buy?'买':'卖')+'，'+(row.included?'计入':(lab?'没达到选定的金额，这次不算':'这档未计')))
    book.append(slip)
  }
  node.append(el('strong','ranking-title',(other?(lab?'两只股票一起算 · ':'合看同组两只 · '):'')+(min?'只计至少 '+wan(min):'所有单都计入')),
    book,metricLine([[(lab?'买方和卖方各自合计':'全场每边'),wan(result.both)],[(lab?'算进去的主动买入':'计入主动买'),wan(result.bought)],
      [(lab?'算进去的主动卖出':'计入主动卖'),wan(result.sold)],['差额',money(result.net,2,true)+' 万元']]))
  return node
}

const clocks=['14:50','15:00','16:30']

/** 先显示读者到达的时间，只把已经完成的回单记在当日。
 * @param {{time:string,day:number,events?:readonly Event[]}} view */
export function rankingCalendar({time,day,events=[]}) {
  const node=el('div','ranking-calendar')
  node.setAttribute('aria-label','看榜与成交的同一条日历')
  const list=el('ol','ranking-timeline')
  const shown=clocks.filter(clock=>clock<=time)
  const visible=events.filter(event=>event.day<=day&&event.day>=0)
  for (const clock of shown) {
    const step=el('li','ranking-date')
    step.dataset.time=clock
    if (clock===time&&day===0) step.dataset.current=''
    if (clock==='16:30') step.dataset.seen=''
    step.append(el('strong','',clock),el('span','ranking-key',clock==='16:30'?'看到榜单':clock==='15:00'?'收盘':'还在交易'))
    for (const item of visible.filter(event=>event.day===0&&(event.when===clock||clock==='15:00'&&event.when==='收盘')))
      step.append(eventMark(item))
    list.append(step)
  }
  for (let i=1;i<=day;i++) {
    const step=el('li','ranking-date')
    step.dataset.day=String(i)
    if (i===day) step.dataset.current=''
    step.append(el('strong','',dayName(i)))
    for (const item of visible.filter(event=>event.day===i)) step.append(eventMark(item))
    list.append(step)
  }
  if (time<'16:30') node.append(el('strong','ranking-title','还看不到完整的榜单'))
  list.style.setProperty('--ranking-dates',String(Math.max(1,shown.length+day)))
  node.append(list)
  return node
}

/** @param {Event} item */
function eventMark(item) {
  const mark=el('span','ranking-event',item.day===0?item.label:item.when+' · '+item.label)
  if (item.price!=null) mark.append(el('strong','ranking-event-price',yuan(item.price)))
  if (item.invalid) mark.dataset.invalid=''
  return mark
}

/** @param {{bars:readonly Bar[],time:string,day:number,receipt?:Trade,board?:number|string,
 * bid?:number,events?:readonly Event[]}} view */
export function rankingTrade({bars,time,day,receipt,board,bid,events=[]}) {
  const node=paper('trade','等榜单公布后再决定要不要下单')
  /** @type {Event[]} */
  const marks=[...events]
  if (receipt&&day>0&&receipt.buy!=null) marks.push({day:1,when:'开盘',label:'买成',price:receipt.buy})
  if (receipt&&day>=3&&receipt.sell!=null) marks.push({day:3,when:'收盘',label:'卖清',price:receipt.sell})
  node.append(rankingCalendar({time,day,events:marks}))
  if (time<'16:30') return node
  const name=typeof board==='number'?boardNames[board]:board
  const limit=bid===1?27:bid===2?29.7:undefined
  if (bars.length) {
    const chart=marketChart({bars,selected:bars.length-1,title:name?name+' · 到今天为止的价格':'到今天为止的价格',
      volume:false,reads:['close','change'],alt:'只画到你现在看到的这一天。每股价格的单位是元。',
      baselines:limit!=null&&day>0?[{price:limit,label:'委托上限 '+yuan(limit),from:1}]:undefined})
    chart.classList.add('ranking-chart')
    node.append(chart)
  }
  const own=receipt?yuan(receipt.total):yuan(4000)
  const account=metricLine([['你的总值',own],['朋友一直没买股票',yuan(4000)]])
  account.classList.add('ranking-accounts')
  node.append(account)
  if (receipt&&day>0) node.append(metricLine([['你的单子怎么样了',receipt.state],
    ['持股',whole(receipt.shares)+' 股'],['现金',yuan(receipt.cash)]]))
  return node
}

/** @param {{result:Totals,chosen?:number,fees?:number|boolean,onPick?:(index:number)=>void}} view */
export function rankingTotals({result,chosen,fees,onPick}) {
  const node=paper('totals','按顺序看三次下单和成交的结果')
  const book=el('div','ranking-ticket-book')
  if (onPick) {
    book.setAttribute('role','group')
    book.setAttribute('aria-label','选一次买卖，看看有没有成交、收了多少费用')
  }
  for (const [i,receipt] of result.rows.entries()) {
    const item=onPick?el('button','ranking-ticket'):el('div','ranking-ticket')
    item.dataset.state=receipt.state
    if (chosen===i) item.dataset.selected=''
    const delta=el('strong','',signed(receipt.delta))
    delta.dataset.tone=tone(receipt.delta)
    item.append(el('strong','',boardNames[i]),el('span','',receipt.state),delta)
    if (chosen===i) {
      const notes=el('div','ranking-ticket-detail')
      if (receipt.buy==null) notes.append(el('span','','没有买到，所以没有成交编号'))
      else notes.append(el('span','','买价 '+yuan(receipt.buy)))
      if (receipt.sell!=null) notes.append(el('span','','卖价 '+yuan(receipt.sell)))
      if (fees||receipt.fees) notes.append(el('span','','实际扣了 '+yuan(receipt.fees)))
      item.append(notes)
    } else if (receipt.state==='未成交') item.append(el('span','ranking-ticket-detail','最低价高于限价'))
    if (item instanceof HTMLButtonElement) {
      item.type='button'
      item.dataset.focus='ranking-ticket-'+i
      item.setAttribute('aria-pressed',String(chosen===i))
      item.onclick=()=>onPick(i)
    }
    book.append(item)
  }
  if (onPick) book.addEventListener('keydown',event=>{
    if (!['ArrowUp','ArrowDown'].includes(event.key)) return
    const buttons=Array.from(book.querySelectorAll('button'))
    const i=buttons.indexOf(/** @type {HTMLButtonElement} */ (event.target))
    if (i<0) return
    event.preventDefault()
    buttons[i+(event.key==='ArrowUp'?-1:1)]?.focus()
  })
  node.append(book,metricLine([['下了几张买单，买到了几笔',result.sent+' 张／'+result.filled+' 笔'],
    ['账户合计',yuan(result.total)],['比朋友多或少多少钱',signed(result.delta)]]))
  return node
}

/** @param {0|1|2} option */
function gateGuess(option) {
  const node=rankingGate({board:0,metric:0,rank:6,threshold:7,value:7,qualified:true,selected:false})
  node.dataset.guess=['threshold','rank','scope'][option]
  if (option===2) node.append(metricLine([['振幅','待查'],['换手','待查']]))
  return node
}

/** @param {0|1|2} option */
function seatGuess(option) {
  const node=rankingSeat({row:seatRows(0)[0],split:option===1})
  node.dataset.guess=option===0?'difference':'seat'
  if (option===2) node.append(metricLine([['公开金额的日期','今天'],['明天的持股','没有记录']]))
  return node
}

/** @param {0|1|2} option */
function orderGuess(option) {
  const node=rankingFlows({result:{rows:[{quantity:1500,amount:3,buy:true,included:true}],
    both:3,bought:3,sold:0,net:3},min:0})
  node.dataset.guess=['other-side','count-once','two-sides'][option]
  if (option===1) node.append(el('strong','ranking-title','成交簿只记这一笔'))
  return node
}

/** @param {0|1|2} option */
function clockGuess(option) {
  const node=paper('clock-guess','看到榜的时间和可以买的价')
  if (option===0) {
    node.append(rankingCalendar({time:'16:30',day:1,events:[{day:0,when:'收盘',label:'回填买入',price:27,invalid:true}]}))
    return node
  }
  const prices=el('div','ranking-price-scale')
  for (const [label,price,chosen] of /** @type {const} */ ([
    ['明早开盘',28,option===2],['当天最低',27.5,option===1],['委托上限',27,true]
  ])) {
    const mark=cell(label,yuan(price))
    if (chosen) mark.dataset.selected=''
    prices.append(mark)
  }
  node.append(prices)
  if (option===2) node.append(el('strong','ranking-title','28.00 元超出愿付上限'))
  return node
}

/** @param {0|1|2} option */
function feesGuess(option) {
  const node=paper('fee-guess','未成的委托和收费分开')
  const tickets=metricLine(option===0?[['丙的委托','已申报'],['这笔买入回单','空着']]:
    option===1?[['买入回单','空着'],['卖出回单','空着']]:[['现金仍有',yuan(4000)],['这次实扣',yuan(0)]])
  tickets.dataset.guess=['no-buy','no-sell','no-fee'][option]
  node.append(tickets)
  return node
}

/** 按大纲 A、B、C 原顺序调用。
 * @param {1|2|3|4|5} part @param {0|1|2} option */
export function rankingsGuess(part,option) {
  if (part===1) return gateGuess(option)
  if (part===2) return seatGuess(option)
  if (part===3) return orderGuess(option)
  if (part===4) return clockGuess(option)
  return feesGuess(option)
}
