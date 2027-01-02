import {el} from './dom.js'
import {marketChart} from './market-chart.js'
import {money,whole} from './numbers.js'
import {tone} from './widgets.js'

/** @typedef {{label:string,value:string}} Field */
/** @typedef {{name:string,symbol:string,date:string,offer:number,open:number,high:number,low:number,close:number,volume:number}} Ipo */
/** @typedef {{nasdaq:boolean,nyse:boolean,days:number,seen:number,total:number,average:number|null}} Count */
/** @typedef {{time:string,text?:string,price?:number,shares?:number,identity?:string,kind?:'message'|'trade'|'quote'}} TapeEntry */

const usd=n=>money(n,Number.isInteger(n)?0:2)+' 美元'
const price=n=>money(n)+' 美元'
const signed=n=>money(n,Number.isInteger(n)?0:2,true)+' 美元'
const shares=n=>whole(n)+' 股'
const read=(label,value)=>({label,value})

function panel(kind,label) {
  const node=el('section','screen-panel delist-panel delist-'+kind)
  node.setAttribute('aria-label',label)
  return node
}

/** @param {Field} field */
function cell({label,value}) {
  const node=el('div','screen-cell delist-cell')
  const sign=/^([+−-])\s*\d/.exec(value.trim())?.[1]
  if (sign) node.dataset.tone=tone(sign==='+'?1:-1)
  node.append(el('span','screen-key',label),el('strong','',value))
  return node
}

/** @param {readonly Field[]} fields */
function facts(fields) {
  const node=el('div','screen-facts delist-facts')
  node.append(...fields.map(cell))
  return node
}

/** @param {{title:string,fields:readonly Field[],note?:string}} view */
export function delistingSlip({title,fields,note}) {
  const node=panel('slip',title)
  node.append(el('strong','delist-title',title))
  if (fields.length) node.append(facts(fields))
  if (note) node.append(el('p','screen-key',note))
  return node
}

/** @param {string} date */
function listed(date) {
  const parts=/^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  return parts?parts[1]+' 年 '+Number(parts[2])+' 月 '+Number(parts[3])+' 日':date
}

/** @param {{ipo:Ipo,timing?:0|1|2,result?:{price:number,diff:number,pct:number,close:number},percent?:boolean}} view */
export function delistingIPO({ipo,timing,result,percent=false}) {
  const {name,symbol,date,offer,open,high,low,close,volume}=ipo
  const day=listed(date)
  const node=panel('ipo',name+' 上市第一天的模拟记录')
  node.append(el('p','screen-key','模拟数据。美国东部日期： '+day))
  const issue=cell(read('分到新股的人每股付多少钱',price(offer)))
  issue.classList.add('delist-offer')
  node.append(issue)
  const graph=marketChart({bars:[{label:'上市第一天',open,high,low,close,volume}],reads:[],volume:true,
    title:name+'（'+symbol+'）上市当天',alt:'开盘价是 '+price(open)+'，当天最高价是 '+price(high)+'，最低价是 '+price(low)+'，收盘价是 '+price(close)+'，一共成交 '+shares(volume)+'。'})
  graph.querySelector('.market-units').textContent='价格用美元表示，成交量用股数表示'
  graph.classList.add('screen-chart','delist-ipo-chart')
  node.append(graph,facts([read('开盘时每股多少钱',price(open)),read('当天最高价',price(high)),read('当天最低价',price(low)),read('收盘时每股多少钱',price(close)),read('当天一共成交多少股',shares(volume))]))
  if (result) {
    const line=facts([read(timing===0?'假设你分到新股，每股付了多少钱':'你实际买进的每股价格',price(result.price)),read('当天收盘时每股多少钱',price(result.close)),
      read(percent?'比实际买进时涨跌多少':'每股赚了或亏了多少',percent?money(result.pct,2,true)+'%':signed(result.diff))])
    line.classList.add('delist-ipo-result')
    node.append(line)
    if (timing===2) node.append(el('p','screen-key','你在收盘时才买到，之后的涨跌还没发生。'))
  }
  return node
}

/** @param {{total?:number,institution?:number,channel?:number,requested?:number,got?:number,need?:number,fields?:readonly Field[]}} view */
export function delistingAlloc({total,institution,channel,requested,got,need,fields=[]}) {
  const node=panel('allocation','看新股分给了哪些人，再看你分到多少')
  /** @type {Field[]} */
  const book=[]
  if (total!==undefined) book.push(read('这次总共分了多少股',shares(total)))
  if (institution!==undefined) book.push(read('机构合起来分了多少股',shares(institution)))
  if (channel!==undefined) book.push(read('经这家券商申请的人一共拿到',shares(channel)))
  if (book.length) node.append(facts(book))
  if (total>0&&institution!==undefined&&channel!==undefined) {
    const strip=el('div','delist-allocation-track')
    strip.setAttribute('aria-hidden','true')
    for (const [name,count] of /** @type {const} */ ([['institution',institution],['channel',channel]])) {
      const part=el('span')
      part.dataset.group=name
      part.style.inlineSize=(100*count/total)+'%'
      strip.append(part)
    }
    node.append(strip)
  }
  /** @type {Field[]} */
  const personal=[]
  if (requested!==undefined) personal.push(read('我一共申请了多少股',shares(requested)))
  if (got!==undefined) personal.push(read('我实际分到多少股',shares(got)))
  if (need!==undefined) personal.push(read('和我申请的相比还差多少股',shares(need)))
  if (personal.length||fields.length) node.append(facts([...personal,...fields]))
  return node
}

/** @param {{held?:number,eligible?:number,sold?:number,remaining?:number,quote?:number,fields?:readonly Field[]}} view */
export function delistingLock({held,eligible,sold,remaining,quote,fields=[]}) {
  /** @type {Field[]} */
  const readings=[]
  if (held!==undefined) readings.push(read('原来的股东一共有多少股',shares(held)))
  if (eligible!==undefined) readings.push(read('到期以后可以卖多少股',shares(eligible)))
  if (sold!==undefined) readings.push(read('原来的股东实际卖了多少股',shares(sold)))
  if (remaining!==undefined) readings.push(read('原来的股东手里还剩多少股',shares(remaining)))
  if (quote!==undefined) readings.push(read('后来每股多少钱',price(quote)))
  return delistingSlip({title:'原来的股东什么时候可以卖股票',fields:[...readings,...fields]})
}

/** @param {readonly number[]} series @param {'nasdaq'|'nyse'} market */
function counterCells(series,market) {
  const node=el('ol','delist-count-cells')
  node.setAttribute('aria-label',market==='nasdaq'?'按天查看纳斯达克用的收盘买价':'按天查看纽交所用的收盘成交价')
  const shown=series.slice(-30)
  for (let i=0;i<30;i++) {
    const entry=shown[i]
    const cell=el('li')
    const kind=market==='nasdaq'?'收盘时买家报的价是每股 ':'收盘成交价是每股 '
    cell.setAttribute('aria-label','第 '+(i+1)+' 天，'+(entry===undefined?'还没有打开这天的价格':kind+price(entry)))
    if (entry!==undefined) cell.dataset.revealed='true'
    if (market==='nasdaq'&&entry!==undefined&&entry>=1) cell.dataset.reset='true'
    if (i===shown.length-1) cell.dataset.last='true'
    node.append(cell)
  }
  return node
}

/** @param {{result:Count,bids?:readonly number[],closes?:readonly number[],market?:'both'|'nasdaq'|'nyse'}} view */
export function delistingCounters({result,bids=[],closes=[],market='both'}) {
  const node=panel('counters','两家交易所用不同的价格判断要不要发通知')
  for (const m of /** @type {const} */ (['nasdaq','nyse'])) {
    if (market!=='both'&&market!==m) continue
    const nasdaq=m==='nasdaq'
    const name=nasdaq?'Nasdaq 纳斯达克':'NYSE 纽交所'
    const seen=nasdaq?bids:closes
    const last=seen.at(-1)
    const title=el('div','delist-counter-title')
    const card=el('section','delist-counter')
    card.dataset.market=m
    card.setAttribute('aria-label',nasdaq?'纳斯达克怎样数收盘买价连续低于 1 美元的天数':
      '纽交所怎样算最近 30 天的平均收盘成交价')
    title.append(el('strong','',name),el('span','screen-key',nasdaq?'收盘买价':'收盘成交价'))
    card.append(title,counterCells(seen,m))
    /** @type {Field[]} */
    const figures=[]
    if (last!==undefined) figures.push(read('最后一天的价格',price(last)))
    if (nasdaq) figures.push(read('连着多少天低于 1 美元',whole(result.days)+' 天'))
    else {
      if (result.seen>0) figures.push(read(result.seen>=30?'最近 30 天的价格加起来':'已看到的这些天，价格加起来',price(result.total)))
      if (result.average!=null) figures.push(read('最近 30 天的平均价格',price(result.average)))
    }
    card.append(facts(figures),el('p','screen-key',result.seen<30?'还没有看到 30 天的记录':
      result[m]?'按这家交易所的算法，这次会收到价格低于 1 美元的通知。':'按这家交易所的算法，这次不会收到价格低于 1 美元的通知。'))
    node.append(card)
  }
  return node
}

/** @param {{beforeShares?:number,beforePrice?:number,ratio?:number,afterShares?:number,afterPrice?:number,total?:number,fields?:readonly Field[]}} view */
export function delistingSplit({beforeShares,beforePrice,ratio,afterShares,afterPrice,total,fields=[]}) {
  const node=panel('split','并股前后，看看股数和每股价格怎么变')
  /** @type {Field[]} */
  const before=[]
  if (beforeShares!==undefined) before.push(read('并股以前一共有几股',shares(beforeShares)))
  if (beforePrice!==undefined) before.push(read('并股以前一股多少钱',price(beforePrice)))
  const pair=el('div','grid-pair delist-split-pair')
  if (before.length) {
    const side=delistingSlip({title:'并股前',fields:before})
    if (beforeShares!==undefined&&ratio) side.append(splitPieces(beforeShares,ratio,'old'))
    pair.append(side)
  }
  /** @type {Field[]} */
  const after=[]
  if (afterShares!==undefined) after.push(read('并股以后一共有几股',shares(afterShares)))
  if (afterPrice!==undefined) after.push(read('并股以后一股多少钱',price(afterPrice)))
  if (after.length) {
    const side=delistingSlip({title:'并股后',fields:after})
    if (afterShares!==undefined&&ratio) side.append(splitPieces(afterShares,1,'new'))
    pair.append(side)
  }
  if (pair.childElementCount) node.append(pair)
  if (ratio!==undefined) node.append(el('p','delist-split-ratio',whole(ratio)+' 股原来的股票并成 1 股新股票'))
  if (total!==undefined||fields.length) node.append(facts([...(total===undefined?[]:[read('手里的股票一共值多少钱',usd(total))]),...fields]))
  return node
}

/** @param {number} count @param {number} lot @param {'old'|'new'} side */
function splitPieces(count,lot,side) {
  const pile=el('div','delist-split-pieces')
  pile.dataset.side=side
  const groups=Math.floor(count/lot)
  if (groups<=10) pile.setAttribute('aria-label','图里有 '+groups+' 组，每组画了 '+shares(lot))
  else pile.setAttribute('aria-label','图里画出前 10 组，每组 '+shares(lot))
  for (let i=0;i<Math.min(10,groups);i++) pile.append(el('span'))
  return pile
}

/** @param {{bid?:number|null,ask?:number|null,capacity?:number,held?:number,net?:number,spread?:number,support?:boolean,beforeExit?:boolean,fields?:readonly Field[]}} view */
export function delistingQuote({bid,ask,capacity,held,net,spread,support,beforeExit=false,fields=[]}) {
  const node=panel('quote','看有没有买家出价，以及他愿意买几股')
  if (support!==undefined) node.append(el('p','delist-status',beforeExit?'下市以前，券商让你在原来的市场卖':support?'这家券商肯让你在场外卖':'这家券商不能做这笔卖单'))
  /** @type {Field[]} */
  const quote=[]
  if (bid!==undefined) quote.push(read('买家愿意出的每股价格',bid===null?'没人出价买':price(bid)))
  if (ask!==undefined) quote.push(read('卖家愿意接受的每股价格',ask===null?'没人出价卖':price(ask)))
  if (capacity!==undefined) quote.push(read('买家愿意买几股',shares(capacity)))
  if (spread!==undefined) quote.push(read('买方和卖方的每股报价差多少',price(spread)))
  if (quote.length) node.append(facts(quote))
  /** @type {Field[]} */
  const receipt=[]
  if (net!==undefined) receipt.push(read('扣掉费用以后到账多少钱',usd(net)))
  if (held!==undefined) receipt.push(read('你现在还剩多少股',shares(held)))
  if (receipt.length||fields.length) node.append(facts([...receipt,...fields]))
  return node
}

/** @param {{events:readonly TapeEntry[],investigated?:boolean,stop?:string,selected?:string,status?:string}} view */
export function delistingTape({events,investigated=false,stop,selected,status}) {
  const node=panel('tape',investigated?'事后模拟调查确认了谁在买、谁在卖':'看看当时能看到哪些消息和成交')
  const rail=el('ol','delist-timeline')
  for (const event of events) {
    const row=el('li','delist-tape-row')
    row.dataset.time=event.time
    if (event.kind) row.dataset.kind=event.kind
    if (event.time===selected) row.setAttribute('aria-current','step')
    const time=el('span','delist-time',event.time)
    const reading=el('div','delist-tape-reading')
    if (event.text) reading.append(el('span','',event.text))
    if (event.price!==undefined) reading.append(el('strong','',price(event.price)+(event.shares===undefined?'':' · '+shares(event.shares))))
    if (event.time===stop) reading.append(el('strong','delist-stop','你选了在这里停下来'))
    if (investigated&&event.identity) reading.append(el('span','delist-identity','调查记录： '+event.identity))
    row.append(time,reading)
    rail.append(row)
  }
  node.append(rail)
  if (status) node.append(el('p','screen-key',status))
  return node
}

function guessIPO(option) {
  if (option===0) return facts([read('发行拿到的人付','20 美元'),read('开盘买的人付','28 美元'),read('收盘','25 美元')])
  if (option===1) return facts([read('开盘付','28 美元'),read('收盘估值','25 美元')])
  return facts([read('开盘买入','28 美元'),read('收盘估值','25 美元'),read('相差','−3 美元')])
}

function guessAllocation(option) {
  if (option===0) return delistingSlip({title:'配售清单',fields:[read('我的回单','分到几股还不知道'),read('能确定的最低数','0 股')]})
  if (option===1) return delistingSlip({title:'这十股还要分',fields:[read('整个渠道','10 股'),read('渠道里','还有其他申请人')]})
  return delistingSlip({title:'先退回需求栏',fields:[read('填的是想买','20 股'),read('实际获配','还要看回单')]})
}

function guessCounter(option) {
  if (option===0) return facts([read('第 30 天买价','1.00 美元'),read('纳斯达克连续天数','回到 0 天')])
  if (option===1) return facts([read('纳斯达克 · 最后买价','1.00 美元'),read('纽交所 · 30 天均价','约 0.98 美元')])
  return facts([read('只拿最后一天','1.00 美元'),read('要把前 29 天补进去','小计 28.42 美元')])
}

function guessSplit(option) {
  if (option===0) return delistingSplit({beforeShares:100,beforePrice:.50,ratio:10,afterShares:10,afterPrice:5})
  if (option===1) return delistingSlip({title:'只数一股会漏掉',fields:[read('每股','5 美元'),read('合完共持有','10 股')]})
  return delistingSplit({beforeShares:100,beforePrice:.50,ratio:10,afterShares:10,afterPrice:5,total:50})
}

function guessQuote(option) {
  if (option===0) return delistingQuote({bid:null,fields:[read('过去最后成交','1.00 美元')]})
  if (option===1) return facts([read('退出原交易所前','曾有 1.00 美元成交'),read('今天','还得问谁愿意买')])
  return delistingQuote({held:100,fields:[read('能不能卖','另外查今天报价')]})
}

function guessTape(option) {
  if (option===0) return delistingTape({events:[{time:'这笔成交',text:'同时有买方，也有卖方',price:1,kind:'trade'}]})
  if (option===1) return delistingTape({events:[{time:'公开记录',text:'只能看到成交，卖方身份没公布',price:1,kind:'trade'}]})
  return delistingTape({events:[{time:'需要再查',text:'成交价上涨，并没有告诉你是谁在卖',kind:'trade'}]})
}

const guesses=[guessIPO,guessAllocation,guessCounter,guessSplit,guessQuote,guessTape]

/** @param {number} part @param {number} option 大纲原顺序 A、B、C。 */
export function delistingGuess(part,option) {
  const node=el('div','screen-panel delist-guess')
  node.append(guesses[part-1](option))
  return node
}
