import {el} from './dom.js'
import {marketChart} from './market-chart.js'
import {money,whole} from './numbers.js'
import {tone} from './widgets.js'

/** @typedef {{label:string,value:string}} Reading */
/** @typedef {{time:string,price:number,decision?:string}} Print */
/** @typedef {{old:number,fresh:number,sellOnly?:boolean}} Holdings */

const price=n=>money(n)+' 元'
const yuan=n=>money(n,Number.isInteger(n)?0:2)+' 元'
const shares=n=>whole(n)+' 股'
const signed=n=>money(n,Number.isInteger(n)?0:2,true)+' 元'

function panel(label) {
  const node=el('section','screen-panel grid-panel')
  node.setAttribute('aria-label',label)
  return node
}

/** @param {Reading} fact */
function cell({label,value}) {
  const item=el('div','screen-cell grid-cell')
  item.append(el('span','screen-key',label),el('strong','',value))
  return item
}

/** @param {readonly Reading[]} fields */
function facts(fields) {
  const line=el('div','screen-facts grid-facts')
  line.append(...fields.map(cell))
  return line
}

/** @param {string} label @param {number} count @param {'old'|'fresh'} group */
function lotLine(label,count,group) {
  const row=el('div','grid-lot-line')
  row.dataset.batch=group
  row.append(el('span','screen-key',label),el('strong','',shares(count)))
  const pile=el('div','grid-lot-pile')
  pile.setAttribute('aria-hidden','true')
  for (let i=0;i<Math.min(6,Math.ceil(count/100));i++) pile.append(el('span','grid-lot'))
  if (count>600) pile.append(el('span','','另有 '+shares(count-600)))
  row.append(pile)
  return row
}

/** @param {Holdings} view */
export function gridHoldings({old,fresh,sellOnly=false}) {
  const node=el('div','grid-holdings')
  node.setAttribute('role','group')
  node.setAttribute('aria-label','股数按买入日期分开')
  const available=lotLine('昨天已有 · 今天可卖',old,'old')
  if (sellOnly) available.dataset.selling='true'
  node.append(available,lotLine('今天买入 · 下个交易日才可卖',fresh,'fresh'))
  return node
}

/** @param {{prints?:readonly Print[],readings?:readonly Reading[],previous?:number,holding?:Holdings,sellOnly?:boolean}} view */
export function gridTape({prints=[],readings=[],previous,holding,sellOnly=false}) {
  const node=panel('到现在为止，每次的成交价和你当时的选择')
  if (prints.length) {
    const bars=prints.map(({time,price})=>({label:time,open:price,high:price,low:price,close:price,previous}))
    const alt=prints.map(p=>p.time+' '+price(p.price)+(p.decision?'，'+p.decision:'')).join('；')
    const chart=marketChart({bars,title:'目前看到的成交价',alt,showBars:false,volume:false,reads:[],
      lines:[{label:'分时成交价',values:prints.map(p=>p.price)}],points:prints.map((_,i)=>i),
      pins:prints.flatMap((p,i)=>p.decision?[{index:i,price:p.price}]:[])})
    chart.classList.add('screen-chart','grid-tape')
    const log=el('ol','grid-prints')
    for (const print of prints) {
      const column=el('li')
      column.append(el('span','screen-key',print.time),el('strong','',price(print.price)))
      if (print.decision) column.append(el('span','grid-action-label',print.decision))
      log.append(column)
    }
    node.append(chart,log)
  }
  if (holding) node.append(gridHoldings({...holding,sellOnly:sellOnly||holding.sellOnly}))
  if (readings.length) node.append(facts(readings))
  return node
}

/** @param {string} title @param {readonly Reading[]} readings */
function ticket(title,readings) {
  const node=el('div','grid-ticket')
  node.append(el('strong','grid-ticket-title',title))
  for (const reading of readings) node.append(cell(reading))
  return node
}

/** @param {{buy?:readonly Reading[],sell?:readonly Reading[],readings?:readonly Reading[],sellFirst?:boolean}} view */
export function gridFees({buy,sell,readings=[],sellFirst=false}) {
  const node=panel('本次买卖的费用小票')
  const pair=el('div','grid-pair')
  if (buy) pair.append(ticket(sellFirst?'再买':'买单',buy))
  if (sell) {
    if (sellFirst) pair.prepend(ticket('先卖',sell))
    else pair.append(ticket('卖单',sell))
  }
  if (pair.childElementCount) node.append(pair)
  if (readings.length) node.append(facts(readings))
  return node
}

/** @param {{left:readonly Reading[],right?:readonly Reading[],leftLabel?:string,rightLabel?:string,delta?:number,quote?:number}} view */
export function gridValues({left,right,leftLabel='这次动过',rightLabel='原样拿着',delta,quote}) {
  const node=panel('同一个价格下的两份账')
  if (quote!==undefined) node.append(el('p','screen-key','两边都按 '+price(quote)+' 估值'))
  const pair=el('div','grid-pair')
  pair.append(ticket(leftLabel,left))
  if (right) pair.append(ticket(rightLabel,right))
  node.append(pair)
  if (delta!==undefined) {
    const difference=cell({label:'相对原样拿着',value:signed(delta)})
    if (delta) difference.dataset.tone=tone(delta)
    node.append(difference)
  }
  return node
}

/** @param {readonly number[]} levels @param {number} [anchor] @param {number} [current] */
function priceRuler(levels,anchor,current) {
  const ruler=el('div','grid-ruler')
  ruler.style.setProperty('--grid-levels',String(levels.length))
  const rail=el('ol','grid-levels')
  const min=levels[0]
  const max=levels.at(-1)
  for (const level of levels) {
    const tick=el('li','',money(level,Number.isInteger(level)?0:2))
    tick.setAttribute('aria-label',price(level)+(level===anchor?'，上次成交价':'')+(level===current?'，今天的价格':''))
    if (level===anchor) tick.dataset.anchor='true'
    if (level===current) tick.dataset.at='true'
    rail.append(tick)
  }
  if (current!==undefined&&max>min) {
    const pointer=el('span','grid-ruler-pointer')
    const range=Math.min(1,Math.max(0,(current-min)/(max-min)))
    pointer.style.insetInlineStart=((.5+range*(levels.length-1))/levels.length*100)+'%'
    pointer.setAttribute('aria-hidden','true')
    if (current<min||current>max) pointer.dataset.outside=current<min?'low':'high'
    ruler.append(pointer)
  }
  ruler.append(rail)
  return ruler
}

/** @param {{levels:readonly number[],current?:number,anchor?:number,nextBuy?:number|null,nextSell?:number|null,cash?:number,shares?:number,status?:string,records?:readonly {day:number,price:number,action?:string}[]}} view */
export function gridRuler({levels,current,anchor,nextBuy,nextSell,cash,shares:held,status,records=[]}) {
  const node=panel('网格上每一格的价钱和下一次买卖的价格')
  if (levels.length) node.append(priceRuler(levels,anchor,current))
  /** @type {Reading[]} */
  const dates=[]
  if (current!==undefined) dates.push({label:'当前价格',value:price(current)})
  if (anchor!==undefined) dates.push({label:'从这个价格往两边数',value:price(anchor)})
  if (nextBuy!==undefined) dates.push({label:'跌到这里就试着买',value:nextBuy===null?'再走一格就出了网格':price(nextBuy)})
  if (nextSell!==undefined) dates.push({label:'涨到这里就试着卖',value:nextSell===null?'再走一格就出了网格':price(nextSell)})
  if (dates.length) node.append(facts(dates))
  if (records.length) {
    const log=el('ol','grid-prints grid-day-prints')
    for (const record of records.slice(-5)) {
      const item=el('li')
      item.append(el('span','screen-key','第 '+whole(record.day)+' 天'),el('strong','',price(record.price)))
      if (record.action) item.append(el('span','grid-action-label',record.action))
      log.append(item)
    }
    node.append(log)
  }
  /** @type {Reading[]} */
  const pocket=[]
  if (cash!==undefined) pocket.push({label:'现金',value:yuan(cash)})
  if (held!==undefined) pocket.push({label:'持股',value:shares(held)})
  if (pocket.length) node.append(facts(pocket))
  if (status) node.append(el('p','',status))
  return node
}

/** @param {number} gridTotal @param {number} holdTotal */
function worthBars(gridTotal,holdTotal,lab=false) {
  const graph=el('div','grid-worth')
  graph.setAttribute('aria-label',lab?'比较两个账户值多少钱，图上都从零元开始画':'两份总值都从零元算')
  const limit=Math.max(gridTotal,holdTotal,1)
  for (const [label,value] of /** @type {const} */ ([['按网格买卖',gridTotal],['一直拿着',holdTotal]])) {
    const item=cell({label,value:yuan(value)})
    const track=el('span','grid-worth-track')
    const bar=el('span','grid-worth-bar')
    bar.style.inlineSize=value/limit*100+'%'
    track.setAttribute('aria-hidden','true')
    track.append(bar)
    item.append(track)
    graph.append(item)
  }
  return graph
}

/** @param {{trips?:readonly Reading[],tripTotal?:number,cash?:number,shares?:number,quote?:number,gridTotal?:number,holdTotal?:number,delta?:number,status?:string}} view */
export function gridBook({trips=[],tripTotal,cash,shares:held,quote,gridTotal,holdTotal,delta,status}) {
  const node=panel(cash!==undefined?'每次买卖的盈亏和整个账户的价值':'每趟收到的差价和整本账并排看')
  const pair=el('div','grid-pair grid-book')
  /** @type {Reading[]} */
  const paid=[...trips]
  if (tripTotal!==undefined) paid.push({label:cash!==undefined?'每次买卖的盈亏合计':'已经收下的差价',value:signed(tripTotal)})
  if (!paid.length) paid.push({label:cash!==undefined?'每次买卖的盈亏合计':'已经收下的差价',value:cash!==undefined?'还没凑成一买一卖':'还没有完成一趟'})
  const detail=ticket(cash!==undefined?'每次一买一卖的盈亏':'每趟收到的差价',paid)
  /** @type {Reading[]} */
  const position=[]
  if (cash!==undefined) position.push({label:'现金',value:yuan(cash)})
  if (held!==undefined) position.push({label:'手里还有',value:shares(held)})
  if (quote!==undefined) position.push({label:'两边都按这个股价算',value:price(quote)})
  if (!position.length&&gridTotal===undefined) position.push({label:'账户总值',value:cash!==undefined?'还要等最后一天的价格':'等揭开价格'})
  const ledger=ticket(cash!==undefined?'现金和股票合起来':'整本账',position)
  if (gridTotal!==undefined&&holdTotal!==undefined) ledger.append(worthBars(gridTotal,holdTotal,cash!==undefined))
  if (delta!==undefined) {
    const difference=cell({label:cash!==undefined?'和一直拿着比，差了多少':'比一直拿着',value:signed(delta)})
    if (delta) difference.dataset.tone=tone(delta)
    ledger.append(difference)
  }
  pair.append(detail,ledger)
  node.append(pair)
  if (status) node.append(el('p','',status))
  return node
}

function shareGuess(option) {
  const node=gridHoldings({old:200,fresh:100,sellOnly:option===2})
  if (option===0) node.querySelector('[data-batch=fresh]').setAttribute('data-cue','fresh')
  if (option===1) node.querySelector('[data-batch=old]').setAttribute('data-cue','old')
  return node
}

function feeGuess(option) {
  if (option===0) return gridFees({buy:[{label:'最低佣金',value:'5 元'}],sell:[{label:'另一张也扣',value:'5 元'}]})
  if (option===1) return gridFees({buy:[{label:'两边佣金合计',value:'10 元'}],sell:[{label:'扣完佣金还要看',value:'过户费和印花税'}]})
  return gridFees({buy:[{label:'毛差',value:'+10 元'}],sell:[{label:'只算佣金',value:'余额为零'},{label:'卖出这张还要扣',value:'印花税'}]})
}

function remainderGuess(option) {
  if (option===0) return gridValues({leftLabel:'卖掉那一手',left:[{label:'现在拿到',value:'2,100 元'}],
    rightLabel:'原来那一手',right:[{label:'按 22 元估值',value:'2,200 元'}],delta:-100})
  if (option===1) return gridValues({leftLabel:'卖了一手',left:[{label:'现金增加',value:'2,100 元'},{label:'手里剩',value:'100 股'}],
    rightLabel:'一直拿着',right:[{label:'手里还有',value:'200 股'}]})
  return gridValues({leftLabel:'卖过',left:[{label:'持股',value:'100 股'}],rightLabel:'没动',right:[{label:'持股',value:'200 股'}],quote:22})
}

function intervalGuess(option) {
  const node=panel('数相邻两个价格间的空档')
  const ladder=priceRuler([18,19,20,21,22],option===1?20:undefined)
  ladder.dataset.intervalGuess=String(option)
  const steps=el('div','grid-interval-steps')
  for (let i=0;i<4;i++) steps.append(el('span','',option===2?'第 '+(i+1)+' 步':option===1?(i<2?'左边':'右边'):'一段'))
  node.append(ladder,steps)
  return node
}

function bookGuess(option) {
  if (option===0) return gridBook({trips:[{label:'卖价只和 20 元比',value:'+300 元'}],gridTotal:4300,holdTotal:5000})
  if (option===1) return gridBook({trips:[{label:'21 元卖出的一手少拿',value:'400 元'},{label:'22 元卖出的一手少拿',value:'300 元'}],delta:-700})
  return gridValues({leftLabel:'网格卖完',left:[{label:'余股',value:'0 股'}],rightLabel:'对照没动',right:[{label:'余股',value:'200 股'}]})
}

const guesses=[shareGuess,feeGuess,remainderGuess,intervalGuess,bookGuess]

/** @param {number} part @param {number} option 大纲原顺序 A、B、C。 */
export function gridGuess(part,option) {
  const node=el('div','screen-panel grid-guess')
  node.append(guesses[part-1](option))
  return node
}
