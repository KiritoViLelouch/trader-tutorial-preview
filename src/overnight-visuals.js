import {el} from './dom.js'
import {money,whole} from './numbers.js'
import {graduationBook,graduationChart,graduationReceipt,graduationSheet} from './graduation-visuals.js'
import {tone} from './widgets.js'

/** @typedef {{label:string,value:string}} Field */
/** @typedef {'pre'|'regular'|'after'} Session */
/** @typedef {import('./market-chart.js').Bar} Bar */

const usd=n=>money(n,Number.isInteger(n)?0:2)+' 美元'
const quote=n=>money(n)+' 美元'
const share=n=>money(n)+' 股'
const field=(label,value)=>({label,value})

function panel(kind,label) {
  const node=el('section','screen-panel overnight-panel overnight-'+kind)
  node.setAttribute('aria-label',label)
  return node
}

/** @param {Field} reading */
function cell({label,value}) {
  const item=el('div','screen-cell overnight-cell')
  const sign=/^([+−-])\s*\d/.exec(value.trim())?.[1]
  if (sign) item.dataset.tone=tone(sign==='+'?1:-1)
  item.append(el('span','screen-key',label),el('strong','',value))
  return item
}

/** @param {readonly Field[]} fields */
function facts(fields) {
  const row=el('div','screen-facts overnight-facts')
  row.append(...fields.map(cell))
  return row
}

/** @param {{title:string,fields:readonly Field[],note?:string}} view */
export function overnightSlip({title,fields,note}) {
  const node=panel('slip',title)
  node.append(el('strong','overnight-title',title))
  if (fields.length) node.append(facts(fields))
  if (note) node.append(el('p','screen-key',note))
  return node
}

/** @param {{bars:readonly Bar[],title?:string,current?:{label:string,price:number}}} view */
export function overnightChart({bars,title='已经收盘的白天交易日线',current}) {
  return graduationChart({bars,currency:'美元',title,current})
}

/** @param {HTMLElement} node */
function colorChanges(node) {
  node.classList.add('overnight-signed-fields')
  for (const text of node.querySelectorAll('.grad-cell > strong')) {
    const sign=/^([+−-])\s*\d/.exec(text.textContent.trim())?.[1]
    if (sign) text.parentElement.dataset.tone=tone(sign==='+'?1:-1)
  }
  return node
}

const statuses={
  '未发单':'没有下单',
  '拒单':'这张单子没发出去',
  '已触发未卖出，留到明天':'开始找买家了，还没有卖出。单子留到下一个交易日。',
  '已触发未卖出，到期':'开始找买家了，还没有卖出。单子到期了。',
  '未触发，留到明天':'还没开始找买家。单子留到下一个交易日。',
  '未触发，到期':'还没开始找买家。单子到期了。',
  '未成交，到期':'单子到期了，没有成交。'
}

/** 保留存档里的成交状态，只给课内读数换成完整句子。
 * @param {string} status */
export function overnightStatus(status) {
  return statuses[status]??status
}

/** @param {Parameters<typeof graduationReceipt>[0]} view */
export function overnightReceipt(view) {
  return colorChanges(graduationReceipt({...view,status:view.status?overnightStatus(view.status):undefined}))
}

/** @param {Parameters<typeof graduationBook>[0]} view */
export function overnightBook(view) {
  return colorChanges(graduationBook(view))
}

/** @param {{active:Session,fields?:readonly Field[],note?:string}} view */
export function overnightSessions({active,fields=[],note}) {
  const node=panel('sessions','这张单子只在选择的时段有效')
  const rail=el('ol','overnight-session-rail')
  for (const [key,label] of /** @type {const} */ ([['pre','盘前'],['regular','常规盘'],['after','盘后']])) {
    const item=el('li','',label)
    item.dataset.session=key
    if (key===active) {
      item.dataset.active='true'
      item.setAttribute('aria-current','step')
      item.append(el('span','','这张单子在这个时段有效'))
    } else item.append(el('span','','这张单子在这个时段无效'))
    rail.append(item)
  }
  node.append(rail)
  if (fields.length) node.append(facts(fields))
  if (note) node.append(el('p','screen-key',note))
  return node
}

/** @param {{day:string,available:number,pending:number,settles?:string,note?:string}} view */
export function overnightSettlement({day,available,pending,settles,note}) {
  const node=panel('settlement','查看卖股票的钱何时到账、可以使用')
  node.append(el('strong','overnight-title',day))
  const lanes=facts([field('已经到账，可以用',usd(available)),field('还在路上，不能用',usd(pending))])
  lanes.classList.add('overnight-settlement-lanes')
  node.append(lanes)
  if (settles) node.append(el('p','overnight-marker','预计到账时间： '+settles))
  if (note) node.append(el('p','screen-key',note))
  return node
}

/** @param {{stage:'before'|'reported'|'after',expected?:number,earned?:number,outlook?:number,quote?:number,fields?:readonly Field[]}} view */
export function overnightReport({stage,expected,earned,outlook,quote:after,fields=[]}) {
  const headings={before:'睡前只能看到大家原先的预期',reported:'白天收盘以后公布业绩',after:'业绩公布以后，有了另一笔报价'}
  const node=panel('report','按时间顺序看业绩和收盘后的股价')
  const label=headings[stage]
  node.append(el('strong','overnight-title',label))
  /** @type {Field[]} */
  const known=[]
  if (expected!==undefined) known.push(field('公布以前预计每股赚多少','赚 '+quote(expected)))
  if (stage!=='before'&&earned!==undefined) known.push(field('这个季度每股实际赚多少','赚 '+quote(earned)))
  if (stage!=='before'&&outlook!==undefined) known.push(field('公司预计下个季度每股赚多少','赚 '+quote(outlook)))
  if (known.length) node.append(facts(known))
  if (stage==='after'&&after!==undefined) node.append(el('p','overnight-marker','收盘后的报价是 '+quote(after)))
  if (fields.length) node.append(facts(fields))
  return node
}

/** @param {{budget?:number,shares?:number,spent?:number,left?:number,price?:number}} view */
export function overnightFraction({budget,shares:held,spent,left,price=40}) {
  const node=panel('fraction','算一笔钱可以买到几股，包括不满一股的部分')
  /** @type {Field[]} */
  const due=[field('这个模拟例子里，每股多少钱',quote(price))]
  if (budget!==undefined) due.push(field('准备花多少钱',usd(budget)))
  node.append(facts(due))
  if (held!==undefined) {
    const blocks=el('div','overnight-fraction-lots')
    blocks.setAttribute('aria-hidden','true')
    for (let i=0;i<4;i++) {
      const block=el('span','overnight-quarter')
      const fill=el('span')
      fill.style.inlineSize=Math.min(100,Math.max(0,(held*4-i)*100))+'%'
      block.append(fill)
      blocks.append(block)
    }
    node.append(blocks)
  }
  /** @type {Field[]} */
  const receipt=[]
  if (held!==undefined) receipt.push(field('实际能买到几股',share(held)))
  if (spent!==undefined) receipt.push(field('买这些股票要花多少钱',quote(spent)))
  if (left!==undefined) receipt.push(field('这笔钱还剩多少',quote(left)))
  if (receipt.length) node.append(facts(receipt))
  return node
}

function guessFraction(option) {
  if (option===0) return overnightFraction({budget:10,shares:.25})
  if (option===1) return facts([field('打算花','10 美元'),field('一股要','40 美元'),field('用什么除什么','金额 ÷ 每股价')])
  return overnightSlip({title:'题设有按金额买入的入口',fields:[field('给的预算','10 美元'),field('最小股数单位','0.01 股')]})
}

function guessSession(option) {
  if (option===0) return overnightSessions({active:'regular',fields:[field('15 美元报价来自','盘前')]})
  if (option===1) return overnightSessions({active:'regular',fields:[field('最多愿意付','15 美元'),field('常规盘最低','16 美元')]})
  return overnightSessions({active:'regular',fields:[field('收盘后剩下的单','到期未成')]})
}

function guessSettlement(option) {
  if (option===0) return facts([field('周五卖得','41 美元'),field('成交费','1 美元'),field('扣完费用','40 美元待收')])
  if (option===1) return overnightSettlement({day:'周末',available:0,pending:40,settles:'周一盘前'})
  return overnightSettlement({day:'周六、周日',available:0,pending:40,note:'这两天没有交收。'})
}

function guessEarnings(option) {
  if (option===0) return facts([field('第一股少','8 美元'),field('第二股也少','8 美元')])
  if (option===1) return facts([field('手里有','2 股'),field('每股变化','−8 美元')])
  return facts([field('两股各少','8 美元'),field('合起来少','16 美元')])
}

function guessTrigger(option) {
  if (option===0) return overnightReceipt({title:'已触发，尚未成交',fields:[field('最低愿卖','37 美元'),field('买家只出','32 美元')]})
  if (option===1) return overnightSlip({title:'把这两行分开',fields:[field('触发线','38 美元'),field('眼下买家报价','32 美元')]})
  return facts([field('实际常规成交','32 美元'),field('经过的触发线','38 美元')])
}

function guessBook(option) {
  if (option===0) return facts([field('已交收可用','219 美元'),field('还有待收','59 美元')])
  if (option===1) return facts([field('能用','219 美元'),field('待收','59 美元'),field('日终净值','278 美元')])
  return overnightSlip({title:'一笔卖款只记一次',fields:[field('交收前','记为待收'),field('交收后','搬到可用，不另加同一笔')]})
}

const guesses=[guessFraction,guessSession,guessSettlement,guessEarnings,guessTrigger,guessBook]

/** @param {number} part @param {number} option 大纲原顺序 A、B、C。 */
export function overnightGuess(part,option) {
  const node=el('div','screen-panel overnight-guess')
  node.append(guesses[part-1](option))
  return node
}
