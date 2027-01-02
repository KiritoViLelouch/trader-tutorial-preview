import {el} from './dom.js'
import {marketChart} from './market-chart.js'
import {money,whole} from './numbers.js'
import {tone} from './widgets.js'

/** @typedef {import('./market-chart.js').Bar} Bar */
/** @typedef {{label:string,value?:string,state?:'missing'|'active'|'checked'}} Field */
/** @typedef {{index:number,balance:number,change?:number|null,label?:string}} LedgerRow */
/** @typedef {{from:number,to:number,peak:number,trough:number,amount:number}} Drawdown */

const yuan=n=>money(n,Number.isInteger(n)?0:2)+' 元'
const price=n=>money(n)+' 元'
const changeText=n=>money(n,Number.isInteger(n)?0:2,true)+' 元'

function panel(label) {
  const node=el('section','screen-panel rules-panel')
  node.setAttribute('aria-label',label)
  return node
}

/** @param {Field} field */
function cell({label,value,state}) {
  const item=el('div','screen-cell rules-cell')
  if (state) item.dataset.state=state
  item.append(el('span','screen-key',label),el('strong','',value??'待填'))
  return item
}

/** @param {readonly Field[]} fields */
function facts(fields) {
  const group=el('div','screen-facts rules-facts')
  group.append(...fields.map(cell))
  return group
}

/** @param {{time?:string,quote?:number,limit?:number,fields?:readonly Field[],status?:string,budget?:number,need?:number}} view */
export function rulesSheet({time,quote,limit,fields=[],status,budget,need}) {
  const node=panel('交给同桌的委托单')
  if (time||quote!==undefined||limit!==undefined) {
    const watch=el('div','rules-watch')
    if (time) watch.append(el('span','',time))
    if (quote!==undefined) watch.append(el('strong','','最近一笔成交价 '+price(quote)))
    if (limit!==undefined) watch.append(el('span','screen-key','涨停价 '+price(limit)))
    node.append(watch)
  }
  if (fields.length) node.append(facts(fields))
  /** @type {Field[]} */
  const budgetFields=[]
  if (budget!==undefined) budgetFields.push({label:'最多能花的钱',value:yuan(budget)})
  if (need!==undefined) budgetFields.push({label:'买 100 股要付',value:yuan(need)})
  if (budgetFields.length) node.append(facts(budgetFields))
  if (status) node.append(el('strong','rules-status',status))
  return node
}

/** @param {{bars?:readonly Bar[],selected?:number,checks?:readonly {label:string,value:string,active?:boolean}[],intraday?:{label:string,price:number},top?:number,open?:number,body?:{low:number,high:number}}} view */
export function rulesCandles({bars=[],selected=bars.length-1,checks=[],intraday,top,open,body}) {
  const node=panel('看已经收盘的那几天，判断日线的形状叫什么')
  if (bars.length) {
    /** @type {import('./market-chart.js').Baseline[]} */
    const baselines=[]
    if (top!==undefined) baselines.push({price:top,label:'涨停价 '+price(top),from:selected})
    if (open!==undefined) baselines.push({price:open,label:'开盘 '+price(open),from:selected})
    if (body) {
      const previous=Math.max(0,selected-1)
      baselines.push({price:body.low,label:'前一根实体的下边是 '+price(body.low),from:previous},
        {price:body.high,label:'前一根实体的上边是'+price(body.high),from:previous})
    }
    const chart=marketChart({bars,selected,title:intraday?'只画已经收盘的交易日':'到今天为止的收盘记录',volume:false,reads:['open','close'],baselines})
    chart.classList.add('screen-chart','rules-candles')
    node.append(chart)
  }
  if (intraday) node.append(facts([{label:intraday.label,value:price(intraday.price),state:'active'},{label:'当天收盘',value:'还没到时间'}]))
  if (checks.length) node.append(facts(checks.map(check=>({label:check.label,value:check.value,state:check.active?'active':undefined}))))
  return node
}

/** @param {{title:string,fields?:readonly Field[],before?:number,after?:number,change?:number,status?:string}} view */
export function rulesReceipt({title,fields=[],before,after,change,status}) {
  const node=panel(title)
  node.classList.add('rules-receipt')
  node.append(el('strong','',title))
  if (fields.length) node.append(facts(fields))
  /** @type {Field[]} */
  const cash=[]
  if (before!==undefined) cash.push({label:'起始现金',value:yuan(before)})
  if (after!==undefined) cash.push({label:'现在现金',value:yuan(after)})
  if (change!==undefined) cash.push({label:'现金增减了多少',value:changeText(change)})
  if (cash.length) node.append(facts(cash))
  if (status) node.append(el('p','rules-status',status))
  return node
}

/** @param {LedgerRow} row @param {number} low @param {number} span @param {number} selected @param {Drawdown} [drawdown] */
function ledgerDot({index,balance,change,label},low,span,selected,drawdown) {
  const item=el('li','rules-ledger-item')
  item.dataset.index=String(index)
  if (index===selected) item.setAttribute('aria-current','step')
  const empty=label==='未成'||label==='未报'
  const at=drawdown?.from===index?'最高处':drawdown?.to===index?'后来低点':''
  const detail=label==='未成'?'下了买单，没买到':label==='未报'?'没有下单':label
  const description='第 '+index+' 次'+(detail?'，'+detail:'')+'，账户里还剩 '+yuan(balance)+(at?'，'+at:'')
  item.append(el('span','sr-only',description))
  const column=el('span','rules-ledger-column')
  const dot=el('span','rules-ledger-dot')
  dot.style.insetBlockEnd=(span?8+(balance-low)/span*84:50)+'%'
  if (empty) dot.dataset.empty='true'
  if (at) dot.dataset.extreme=at
  if (change!=null&&change!==0) dot.dataset.tone=tone(change)
  column.append(dot)
  column.setAttribute('aria-hidden','true')
  const number=el('span','rules-ledger-number',String(index))
  number.setAttribute('aria-hidden','true')
  item.append(column,number)
  if (at) {
    const tag=el('span','rules-ledger-tag',at==='最高处'?'高':'低')
    tag.setAttribute('aria-hidden','true')
    item.append(tag)
  }
  return item
}

/** @param {number} index */
const stop=index=>index===0?'起点':'第 '+whole(index)+' 次后'

/** @param {{rows:readonly LedgerRow[],page?:number,prior?:number,drawdown?:Drawdown,selected?:number,summary?:readonly Field[]}} view */
export function rulesLedger({rows,page=0,prior,drawdown,selected,summary=[]}) {
  const node=panel('三十次买卖以后，账户里的钱怎样变')
  if (rows.length) {
    const first=page*10+1
    const last=first+9
    const shown=rows.filter(row=>row.index>=first&&row.index<=last)
    const points=shown.map(row=>row.balance)
    if (prior!==undefined) points.unshift(prior)
    const low=Math.min(...points)
    const high=Math.max(...points)
    const chart=el('ol','rules-ledger')
    chart.dataset.page=String(page)
    chart.setAttribute('aria-label','这页是账户余额，从第 '+first+' 至 '+last+' 次。空心点表示那次没有成交。')
    node.append(el('p','screen-key','第 '+first+' 至 '+last+' 次'+(prior===undefined?'':' · 本页开始 '+yuan(prior))))
    for (const row of shown) chart.append(ledgerDot(row,low,high-low,selected,drawdown))
    node.append(chart)
    const active=shown.find(row=>row.index===selected)??shown.at(-1)
    if (active) node.append(facts([{label:stop(active.index),value:yuan(active.balance)},
      {label:'这一次的成交记录',value:active.label??(active.change==null?'待查':changeText(active.change))}]))
  }
  if (summary.length) node.append(facts(summary))
  if (drawdown) {
    const endpoints=facts([{label:'最高 · '+stop(drawdown.from),value:yuan(drawdown.peak),state:'active'},
      {label:'后来低点 · '+stop(drawdown.to),value:yuan(drawdown.trough),state:'active'},
      {label:'这一段余额少了',value:yuan(drawdown.amount)}])
    endpoints.classList.add('rules-drawdown')
    node.append(endpoints)
  }
  return node
}

/** @param {{old?:{label:string,fields:readonly Field[]},next?:{label:string,fields:readonly Field[]},balance?:number,status?:string}} view */
export function rulesSwitch({old,next,balance,status}) {
  const node=panel('先看原来的股票卖掉了没有，再看新的股票有没有买到')
  const flow=el('div','rules-switch')
  for (const receipt of [old,next]) {
    if (!receipt) continue
    const step=el('div','rules-switch-step')
    step.append(el('strong','',receipt.label),facts(receipt.fields))
    flow.append(step)
  }
  if (flow.childElementCount) node.append(flow)
  if (balance!==undefined) node.append(facts([{label:'账户现金',value:yuan(balance)}]))
  if (status) node.append(el('p','rules-status',status))
  return node
}

function ruleClock(option) {
  if (option===0) return facts([{label:'早一点？',value:'几点几分'},{label:'报单时点',value:'还缺条件',state:'missing'},{label:'晚一点？',value:'几点几分'}])
  if (option===1) return facts([{label:'时钟停在',value:'10:00',state:'active'},{label:'最近成交',value:'11 元'},{label:'和涨停价比',value:'刚好相等'}])
  return facts([{label:'想在这时决定',value:'10:00'},{label:'今天收盘',value:'还没发生',state:'missing'}])
}

function ruleNames(option) {
  if (option<2) {
    const line=option===0?facts([{label:'涨停价',value:'13.31 元'},{label:'开盘',value:'12.20 元'},{label:'收盘都没到',value:'11.80 元',state:'active'}]):
      facts([{label:'开盘',value:'12.20 元'},{label:'收盘',value:'11.80 元'},{label:'收盘少',value:'0.40 元',state:'active'}])
    line.classList.add('rules-guess-levels')
    return line
  }
  return facts([{label:'第 3 天',value:'已收盘'},{label:'第 4 天收盘',value:'还空着',state:'missing'}])
}

function ruleFills(option) {
  if (option===0) return facts([{label:'每股差价',value:'+1 元'},{label:'要乘实成数量',value:'0 股',state:'active'}])
  if (option===1) return facts([{label:'付出股款',value:'0 元',state:'active'},{label:'现金',value:'还是原数'}])
  return facts([{label:'实际买入',value:'0 股'},{label:'这笔记下',value:'已报未成',state:'active'},{label:'卖出单',value:'收起来'}])
}

function ruleLoss(option) {
  if (option===0) return facts([{label:'第 2 次最高',value:'+120 元'},{label:'第 3 次未成',value:'+120 元'},{label:'第 4 次 · 下降',value:'+80 元',state:'active'}])
  if (option===1) return facts([{label:'改从起点算',value:'0 元',state:'missing'},{label:'到第 4 次',value:'+80 元'},{label:'算到的是',value:'累计盈亏'}])
  return facts([{label:'只留前两次',value:'各赚 60 元'},{label:'后来低点',value:'没有量到',state:'missing'}])
}

function ruleSwitchGuess(option) {
  if (option===0) return facts([{label:'旧股报价',value:'11 元'},{label:'到账卖款',value:'还空着',state:'missing'}])
  if (option===1) return facts([{label:'旧股卖单',value:'还没成'},{label:'当前可用现金',value:'0 元',state:'active'}])
  return facts([{label:'旧股卖单',value:'还没成'},{label:'新股回单',value:'还空着',state:'missing'}])
}

const guesses=[ruleClock,ruleNames,ruleFills,ruleLoss,ruleSwitchGuess]

/** @param {number} part @param {number} option 大纲原顺序 A、B、C。 */
export function rulesGuess(part,option) {
  const node=el('div','screen-panel rules-guess')
  node.append(guesses[part-1](option))
  return node
}
