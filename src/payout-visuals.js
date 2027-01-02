import {el} from './dom.js'
import {marketChart} from './market-chart.js'
import {money,whole} from './numbers.js'
import {entitlement,evidenceBars,fillBars,reboundBars,taxSlip} from './payout-math.js'

/** @typedef {import('./market-chart.js').Bar} Bar */
/** @typedef {Pick<import('./market-chart.js').ChartView,'part'|'reads'|'measure'|'pins'>} ChartDetails */
/** @typedef {{price:number,label:string}} Reference */
/** @typedef {ReturnType<typeof entitlement>} Allocation */
/** @typedef {ReturnType<typeof taxSlip>} TaxSlip */
/** @typedef {ReturnType<typeof import('./payout-math.js').fillValue>} FillValue */
/** @typedef {ReturnType<typeof import('./payout-math.js').testClaim>} Claims */
/** @typedef {ReturnType<typeof import('./payout-math.js').reboundTicket>} Ticket */

const simulation='模拟数据 · 走势和公司是编的 · 仅作教学'
const yuan=value=>money(value)+' 元'
const shares=value=>whole(value)+' 股'

/** @param {string} kind @param {string} label */
function pane(kind,label) {
  const node=el('section','payout-paper payout-'+kind)
  node.setAttribute('aria-label',label)
  node.append(el('p','payout-source',simulation))
  return node
}

/** @param {string} label @param {string} value */
function cell(label,value) {
  const item=el('div','payout-cell')
  item.append(el('span','payout-key',label),el('strong','',value))
  return item
}

/** @param {readonly [string,string][]} rows */
function line(rows) {
  const group=el('div','payout-line')
  for (const [label,value] of rows) group.append(cell(label,value))
  return group
}

/** @param {{data:Allocation,lab?:boolean,stage?:'prices'|'notice'|'draft'|'complete',late?:boolean}} view */
export function payoutLedger({data,lab=false,stage='complete',late=false}) {
  const node=pane('ledger',stage==='prices'?'比较昨天的收盘价和公告里的参考价':(lab?'按参考价算算，分红后你有多少股票和现金':'按参考价核这笔分配的账'))
  if (stage==='notice') {
    node.append(line([['登记日股数',shares(100)],['登记日收盘',yuan(21)]]))
    return node
  }
  if (stage==='prices') {
    node.append(line([['登记日收盘',yuan(21)],['公告里的参考价',yuan(data.ref)]]))
    return node
  }
  const list=el('div','payout-ledger-rows')
  const showShares=stage!=='draft'
  const showRef=stage==='complete'
  list.append(cell(late?'除权日买入':'分配后总股数',showShares?shares(data.shares):'请在下面填写'),
    cell(late?'这次应得现金':(lab?'这次能分到的钱':'现金或应收'),yuan(data.cash)),
    cell('每股参考价',showRef?yuan(data.ref):'请在下面填写'))
  if (showRef) {
    const total=cell('税前合计',yuan(data.total))
    total.dataset.total=''
    list.append(total)
  }
  node.append(list)
  return node
}

/** 同年只标月日，取得股票后的第二年再补出年。 */
export function dividendDate(value) {
  const [year,month,day]=value.split('-').map(Number)
  return (year===2025?'':year+' 年 ')+month+' 月 '+day+' 日'
}

const boundaries=[['2025-04-09','2025-04-10'],['2026-03-09','2026-03-10']]
const tiers=[['含一个月','已经超过一个月'],['含一年','已经超过一年']]

/** @param {{slip:TaxSlip,index?:number,net?:boolean}} view */
export function payoutCalendar({slip,index,net=false}) {
  const node=pane('calendar','持有日历与本次分红税')
  if (!slip.last||!slip.settled||index===4) {
    node.append(line([['按股票面额算出的红利',yuan(slip.base)],['这些股票要交的税',yuan(slip.tax)]]))
    return node
  }
  const range=slip.last.startsWith('2025')?0:1
  const dates=el('div','payout-date-edge')
  for (const [i,day] of boundaries[range].entries()) {
    const edge=cell(tiers[range][i],dividendDate(day))
    if (day===slip.last) {
      edge.dataset.selected=''
      edge.append(el('span','payout-active-date','最后持有日'))
    }
    dates.append(edge)
  }
  node.append(dates,line([['转让交割日',dividendDate(slip.settled)],['本次分红税',yuan(slip.tax)]]))
  if (net&&slip.net!=null) node.append(cell('扣完税你拿到的钱',yuan(slip.net)))
  return node
}

/** 共用 F14 图，不接收未来价格，selected 和 onPick 都按传入图的零起下标。
 * @param {ChartDetails & {bars:readonly Bar[],selected?:number|null,references?:readonly Reference[],
 * volume?:boolean,onPick?:(index:number)=>void,title?:string}} view */
export function payoutChart({bars,selected,part,measure,pins,references,volume=false,reads,onPick,title='到今天为止的日线'}) {
  const baselines=references?.map(({price,label})=>({price,label:/\d\s*元/u.test(label)?label:label+' '+yuan(price)}))
  const node=marketChart({bars,selected: selected===undefined?bars.length-1:selected,part,measure,pins,
    baselines,volume,reads:reads??(volume?['close','volume','change']:['close','change']),title,
    alt:'已揭开的模拟价格记录，单位元'+(volume?'。成交量单位股。':'。'),note:simulation},onPick)
  node.classList.add('payout-chart')
  return node
}

/** @param {{bars:readonly Bar[],selected?:number,mode?:'reference'|'original'|'account',value?:FillValue,
 * sold?:boolean,onPick?:(index:number)=>void}} view */
export function payoutFill({bars,selected=bars.length-1,mode='reference',value,sold=false,onPick}) {
  const seen=bars[selected]
  const former=seen?.previous??16
  const reference=mode==='original'?21:former
  const references=[{price:former,label:(selected===0?'参考价 ':'前一日收盘 ')+yuan(former)},
    {price:21,label:'原收盘 21.00 元'}]
  const current=payoutChart({bars,selected,part:'close',references,onPick,
    measure:mode!=='account'&&seen?{index:selected,from:reference,to:seen.close}:undefined})
  current.dataset.comparison=mode
  if (mode!=='account') current.querySelectorAll('.market-baseline')[mode==='original'?1:0]?.setAttribute('data-active','')
  if (!value||mode!=='account') return current
  const gross=money(value.gross,2,true)+' 元'
  const summary=sold?line([['分红税',yuan(value.tax)],['卖出费用',yuan(value.fee)],
    ['扣完税费，比登记日多或少多少钱',money(value.net,2,true)+' 元']]):line([['扣税前，比登记日多或少多少钱',gross]])
  current.append(summary)
  return current
}

/** @param {Pick<ChartDetails,'part'> & {bars:readonly Bar[],checks?:Claims,selected?:number,note?:string,
 * onPick?:(index:number)=>void}} view */
export function payoutEvidence({bars,checks,part,selected,note,onPick}) {
  const node=el('div','payout-evidence')
  /** @type {readonly import('./market-chart.js').Reading[]} */
  const reads=part==='high'?['high','close','change']:part==='low'?['low','close','change']:['close','volume','change']
  node.append(payoutChart({bars,selected,part,reads,volume:true,onPick}))
  if (note) node.append(el('p','payout-evidence-note',note))
  if (checks) {
    const claims=line([['甲说指定股东卖了 500 股',checks.a?'还有这种可能':'这个说法和记录对不上'],
      ['乙说公司收到取消通知，其他人至少卖了 100 股',checks.b?'还有这种可能':'这个说法和记录对不上']])
    claims.classList.add('payout-claims')
    if (!checks.a) claims.children[0].setAttribute('data-excluded','')
    if (!checks.b) claims.children[1].setAttribute('data-excluded','')
    node.append(claims)
  }
  return node
}

/** @param {0|1|2} option */
function distributionGuess(option) {
  const actual=entitlement(2)
  if (option===2) return payoutLedger({data:actual})
  const node=pane('ledger','按同一笔分配核账')
  const rows=el('div','payout-ledger-rows')
  if (option===0) {
    rows.append(cell('只算原来的 100 股',yuan(1600)),cell('另送',shares(actual.shares-100)),
      cell('另有应收',yuan(actual.cash)))
  } else {
    rows.append(cell('分配后总股数',shares(actual.shares)),cell('按参考价的股票价值',yuan(actual.stock)),
      cell('另有应收','还没算'))
  }
  node.append(rows)
  return node
}

/** @param {0|1|2} option */
function taxGuess(option) {
  if (option!==2) {
    const node=payoutCalendar({slip:taxSlip(0),index:0})
    node.dataset.guess=option===0?'includes':'after'
    return node
  }
  const node=pane('calendar','到账和转让分开记')
  node.append(line([['派发时到账',yuan(100)],['转让交割时','按持有期查补扣']]))
  return node
}

/** @param {0|1|2} option */
function compareGuess(option) {
  const bars=fillBars()
  const node=option===2?payoutChart({bars,selected:0,part:'close'}):payoutFill({bars,mode:option===0?'original':'reference'})
  if (option===0) node.append(line([['这次分到的新股','25 股']]))
  if (option===2) node.append(line([['比较的起点','不能用 0 元来除']]))
  return node
}

/** @param {0|1|2} option */
function evidenceGuess(option) {
  if (option===0) return payoutEvidence({bars:evidenceBars(0),part:'high',note:'最高价记录没有卖方姓名。'})
  const node=pane('proof','先核对日期和对象')
  if (option===1) node.append(line([['第 1 天','核对这天谁卖'],['第 2 天','后一天的收盘是另一份记录']]))
  else node.append(line([['当日减持结果 · 第 1 天','指定股东实卖 0 股']]))
  return node
}

/** @param {0|1|2} option */
function reboundGuess(option) {
  const node=payoutRebound({bars:reboundBars(-2),compare:option===1?'previous':option===2?'receipt':'original'})
  if (option===0) node.append(line([['离急跌前收盘','还差 2.18 元']]))
  if (option===1) node.append(line([['前一日收盘',yuan(16.2)]]))
  if (option===2) node.append(line([['第 2 天卖出回单','成交 0 股']]))
  return node
}

/** 依大纲 A、B、C 原顺序逐项演示。
 * @param {1|2|3|4|5} part @param {0|1|2} option */
export function payoutGuess(part,option) {
  if (part===1) return distributionGuess(option)
  if (part===2) return taxGuess(option)
  if (part===3) return compareGuess(option)
  if (part===4) return evidenceGuess(option)
  return reboundGuess(option)
}

/** @param {{bars:readonly Bar[],ticket?:Ticket,selected?:number,compare?:'original'|'previous'|'receipt',
 * onPick?:(index:number)=>void,sold?:boolean}} view */
export function payoutRebound({bars,ticket,selected=bars.length-1,compare='original',onPick,sold=ticket?.shares===0}) {
  const bar=bars[selected]
  const reference=compare==='previous'?(bar?.previous??20):20
  const label=(compare==='previous'?'前一日收盘 ':'急跌前收盘 ')+yuan(reference)
  const fill=sold&&ticket?.shares===0&&ticket.cash!=null&&ticket.total!=null?bars[2]?.open:null
  const node=payoutChart({bars,selected,part:'close',references:compare==='receipt'?[]:[{price:reference,label}],onPick,
    measure:compare!=='receipt'&&bar?{index:selected,from:reference,to:bar.close}:undefined,
    pins:fill!=null?[{index:2,price:fill}]:undefined})
  node.dataset.comparison=compare
  if (!ticket) return node
  if (ticket.shares==null||ticket.cash==null||ticket.total==null) {
    node.append(line([['卖单有没有成交','还没查到记录']]))
    return node
  }
  const summary=line([['手里还剩多少股',shares(ticket.shares)],['卖出金额，还没扣税费',yuan(ticket.cash)],['股票和现金加起来值多少',yuan(ticket.total)]])
  if (fill!=null) {
    node.dataset.sold=''
    const receipt=el('strong','payout-sale','第 3 天开盘时卖掉了，每股卖了 '+yuan(fill)+'。')
    summary.prepend(receipt)
  }
  node.append(summary)
  return node
}
