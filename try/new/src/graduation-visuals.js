import {el} from './dom.js'
import {marketChart} from './market-chart.js'
import {answerNumber,money} from './numbers.js'

/** @typedef {{label:string,value:string}} Field */
/** @typedef {'元'|'美元'|'点'} Currency */
/** @typedef {import('./market-chart.js').Bar} Bar */
/** @typedef {{label:string,held:number,sellable:number,unit?:string}} Holding */

const amount=(n,currency='元')=>money(n,Number.isInteger(n)?0:2)+' '+currency
const quote=(n,currency='元')=>money(n)+' '+currency

function panel(kind,label) {
  const node=el('section','screen-panel grad-paper grad-'+kind)
  node.setAttribute('aria-label',label)
  return node
}

/** @param {Field} field */
function cell({label,value}) {
  const row=el('div','screen-cell grad-cell')
  row.append(el('span','screen-key',label),el('strong','',value))
  return row
}

/** @param {readonly Field[]} fields */
function facts(fields) {
  const row=el('div','screen-facts grad-facts')
  row.append(...fields.map(cell))
  return row
}

/** @param {{bars:readonly Bar[],currency?:Currency,title?:string,current?:{label:string,price:number}}} view */
export function graduationChart({bars,currency='元',title='到今天为止的日线',current}) {
  const node=panel('chart-panel','只画已收盘的交易日')
  const seen=bars.slice(-10)
  if (seen.length) {
    const last=seen.at(-1)
    const chart=marketChart({bars:seen,unit:currency==='点'?'点':'元',title,volume:false,reads:[],
      alt:seen.map(bar=>bar.label+'收盘 '+quote(bar.close,currency)).join('；')})
    chart.classList.add('screen-chart','grad-chart')
    chart.querySelector('.market-units').textContent='价格 · '+currency
    node.append(chart,el('p','screen-key',last.label+'收盘 · '+quote(last.close,currency)))
  }
  if (current) node.append(el('p','grad-note',current.label+' · '+quote(current.price,currency)))
  return node
}

/** @param {{rows:readonly Holding[],cash?:number,pending?:number,currency?:'元'|'美元'}} view */
export function graduationHoldings({rows,cash,pending,currency='元'}) {
  const node=panel('holdings','持有和今日可卖并排核对')
  if (rows.length) {
    const table=el('table','grad-holding-table')
    const thead=el('thead')
    const header=el('tr')
    for (const label of ['对象','持有','今日可卖']) {
      const head=el('th','',label)
      head.scope='col'
      header.append(head)
    }
    thead.append(header)
    const tbody=el('tbody')
    for (const {label,held,sellable,unit='股'} of rows) {
      const row=el('tr')
      const head=el('th','',label)
      head.scope='row'
      row.append(head,el('td','',answerNumber(held)+' '+unit),el('td','',answerNumber(sellable)+' '+unit))
      tbody.append(row)
    }
    table.append(thead,tbody)
    node.append(table)
  }
  /** @type {Field[]} */
  const money=[]
  if (cash!==undefined) money.push({label:pending===undefined?'账户现金':'已交收可用现金',value:amount(cash,currency)})
  if (pending!==undefined) money.push({label:'尚待交收',value:amount(pending,currency)})
  if (money.length) node.append(facts(money))
  return node
}

/** @param {{title?:string,signed?:boolean,stamp?:string,fields?:readonly Field[],note?:string}} view */
export function graduationSheet({title='决策单',signed=false,stamp,fields=[],note}) {
  const node=panel('sheet',title)
  if (signed) node.dataset.signed='true'
  const heading=el('div','grad-title')
  heading.append(el('strong','',title))
  if (signed||stamp) heading.append(el('span','grad-stamp',stamp??'已签署'))
  node.append(heading)
  if (fields.length) {
    const lines=el('dl','grad-sheet-lines')
    for (const {label,value} of fields) {
      const line=el('div')
      line.append(el('dt','screen-key',label),el('dd','',value))
      lines.append(line)
    }
    node.append(lines)
  }
  if (note) node.append(el('p','screen-key',note))
  return node
}

/** @param {{title?:string,status?:string,fields?:readonly Field[],note?:string}} view */
export function graduationReceipt({title='本次回单',status,fields=[],note}) {
  const node=panel('receipt',title)
  const heading=el('div','grad-title')
  heading.append(el('strong','',title))
  if (status) heading.append(el('span','grad-stamp',status))
  node.append(heading)
  if (fields.length) node.append(facts(fields))
  if (note) node.append(el('p','screen-key',note))
  return node
}

/** @param {{title?:string,left?:{label:string,fields:readonly Field[]},right?:{label:string,fields:readonly Field[]},fields?:readonly Field[],note?:string}} view */
export function graduationBook({title,left,right,fields=[],note}) {
  const node=panel('book',title??'翻看账页')
  if (title) node.append(el('strong','',title))
  const sides=el('div','grid-pair grad-book-pair')
  for (const side of [left,right]) {
    if (!side) continue
    const column=el('div','grid-ticket')
    column.append(el('strong','grid-ticket-title',side.label),...side.fields.map(cell))
    sides.append(column)
  }
  if (sides.childElementCount) node.append(sides)
  if (fields.length) node.append(facts(fields))
  if (note) node.append(el('p','screen-key',note))
  return node
}

/** @param {{day:number,eye:string,label?:string,quotes?:readonly Field[],positions?:readonly Holding[],cash?:number,plan?:string,notice?:string}} view */
export function graduationDesk({day,eye,label,quotes=[],positions=[],cash,plan,notice}) {
  const node=panel('desk',label??'十天账户 · 当前时点')
  node.append(el('strong','','第 '+day+' 天 · '+eye))
  if (quotes.length) node.append(facts(quotes))
  if (positions.length||cash!==undefined) node.append(graduationHoldings({rows:positions,cash}))
  if (plan) node.append(el('p','grad-note',plan))
  if (notice) node.append(el('p','grad-note',notice))
  return node
}

const value=(label,value)=>({label,value})

function guessPreflight(option) {
  if (option===0) return facts([value('扣下要用的钱','剩 1,000 元'),value('若这一手全失','少 1,000 元')])
  if (option===1) return facts([value('一手股款','1,000 元'),value('最多能少','800 元'),value('超过承受额','200 元')])
  return graduationReceipt({title:'股数核对',status:'退回',fields:[value('想报','80 股'),value('至少一手','100 股')]})
}

function guessSell(option) {
  if (option===0) return graduationReceipt({title:'上午的买入回单',fields:[value('当天买入','100 股'),value('最早查可卖','下个交易日')]})
  if (option===1) return graduationReceipt({title:'下午的卖出栏',fields:[value('即使拆半手','今天仍可卖 0 股')]})
  return graduationHoldings({rows:[{label:'上午刚买',held:100,sellable:0}]})
}

function guessPressure(option) {
  const fields=[value('第一笔少','100 元'),value('第二笔少','80 元')]
  if (option===0) return facts([...fields,value('一起少','180 元')])
  if (option===1) return facts([fields[0],value('漏掉的一笔','还要少 80 元')])
  return facts([...fields,value('两笔都在','要合计')])
}

function guessPractice(option) {
  if (option===0) return graduationSheet({title:'签过的原句',signed:true,fields:[value('条件','没等到回款就不加')]})
  if (option===1) return graduationBook({left:{label:'签单时',fields:[value('约定','等回款才加')]},
    right:{label:'提交时',fields:[value('实际','还没回款就买')]}})
  return graduationReceipt({title:'新增一笔记录',fields:[value('实际提交','还没回款就加一手')]})
}

function guessValue(option) {
  if (option===0) return facts([value('现金','4,000 元'),value('还漏了持有','800 元')])
  if (option===1) return facts([value('估值要换成','收盘每股 8 元'),value('余股价值','800 元')])
  return facts([value('现金','4,000 元'),value('持股现值','800 元'),value('净值','4,800 元')])
}

function guessLast(option) {
  if (option===0) return facts([value('股款','1,000 元'),value('费用','5.01 元'),value('现金缺口','0.01 元')])
  if (option===1) return facts([value('承受额','1,100 元'),value('手头闲钱','1,005 元')])
  return graduationReceipt({title:'用钱方式',fields:[value('账户能用','自有现金'),value('借款栏','不开放')]})
}

const guesses=[guessPreflight,guessSell,guessPressure,guessPractice,guessValue,guessLast]

/** @param {number} part @param {number} option 大纲原顺序 A、B、C。 */
export function graduationGuess(part,option) {
  const node=el('div','screen-panel grad-guess')
  node.append(guesses[part-1](option))
  return node
}
