import {labReading} from './lab-readings.js'
import {el} from './dom.js'
import {keyed} from './legend.js'
import {changeText,marketSketch} from './market-chart.js'
import {money,whole} from './numbers.js'

/** @typedef {import('./market-chart.js').Bar} Bar */
/** @typedef {{label:string,price:number}} Quote */
/** @typedef {{label:string,amount?:number,amountLabel?:string,fee?:number,detail?:string}} Receipt */
/** @typedef {{label:string,shares?:number,cash?:number,total?:number,detail?:string}} Reference */
/** @typedef {{cash:number,shares:number,asset?:string,total?:number|null}} Account */

const yuan = (/** @type {number} */ value) => money(value,Number.isInteger(value)?0:2)+' 元'
const priceText = (/** @type {number} */ value) => money(value)+' 元'
const units = (/** @type {number} */ value) => whole(value)+' 股'

/** @param {string} name */
function panel(name) {
  return el('div','locked-panel locked-'+name)
}

/** @param {(HTMLElement|string)[]} items */
function strip(...items) {
  const node=el('div','locked-strip')
  node.append(...items.map(item=>typeof item==='string'?el('span','locked-operator',item):item))
  return node
}

/** @param {string} label @param {string} value @param {string} [style] */
function cell(label,value,style='') {
  const node=el('div','locked-cell')
  if (style) node.dataset.style=style
  node.append(el('span','locked-label',label),el('strong','locked-value',value))
  return node
}

/** @param {Receipt} view */
function receipt({label,amount,amountLabel='成交额',fee,detail}) {
  const node=el('div','locked-slip')
  node.append(el('strong','locked-slip-title',label))
  if (amount!=null) node.append(el('span','locked-slip-value',amountLabel+' '+yuan(amount)))
  if (fee!=null) node.append(el('span','locked-slip-fee','费用 '+yuan(fee)))
  if (detail) node.append(el('span','locked-slip-detail',detail))
  if (amount==null&&fee==null&&!detail) node.dataset.waiting=''
  return node
}

/** @param {Quote} basis */
function priceRule(basis) {
  const title=keyed(el('span','locked-label',basis.label),'dashed')
  const node=el('div','locked-basis')
  node.append(title,el('strong','locked-value',priceText(basis.price)))
  return node
}

/** @param {Account} account */
function balance({cash,shares,asset,total}) {
  const items=[cell('能直接用的现金',yuan(cash),'cash'),
    cell(shares===0?'持股':asset??'手里原来的股票',units(shares),'shares')]
  if (total!=null) items.push(cell('账户总值',yuan(total),'total'))
  return strip(...items)
}

/** @param {Reference} view @param {boolean} [aligned] */
function reference({label,shares,cash,total,detail},aligned=true) {
  const node=el('div','locked-reference')
  node.append(el('strong','',label))
  if (shares!=null) node.append(el('span','',units(shares)))
  if (aligned&&cash!=null) node.append(el('span','','现金 '+yuan(cash)))
  if (total!=null) node.append(el('span','','总值 '+yuan(total)))
  if (detail) node.append(el('span','locked-reference-note',detail))
  return node
}

/** @param {readonly (Bar|null)[]} bars @param {number|null} [selected] @param {Quote} [basis] */
function chart(bars,selected,basis) {
  const readout=bars.map((bar,index)=>{
    if (!bar) return ''
    const previous=bar.previous===undefined?bars[index-1]?.close:bar.previous
    const move=previous==null?'':changeText(bar.close-previous,'元')
    const volume=bar.volume==null?'':'，成交 '+whole(bar.volume)+' 股'
    return `${bar.label}，开盘价 ${priceText(bar.open)}，最高价 ${priceText(bar.high)}，最低价 ${priceText(bar.low)}，收盘价 ${priceText(bar.close)}${volume}${move?'，'+move:''}`
  }).filter(Boolean)
  const alt=readout.join('。')
  const figure=marketSketch({bars,selected,
    baseline:basis&&{price:basis.price},volume:bars.some(bar=>bar?.volume!=null),alt})
  return alt.includes('和昨收一样') ? labReading(figure,alt.replaceAll('和昨收一样','和前一天的收盘价一样')) : figure
}

/** @param {Account & {price?:number|null,priceLabel?:string,marketValue?:number|null,basis?:Quote,
 * bars?:readonly (Bar|null)[],selected?:number|null}} view
 * 仅传已经揭开的完整 K 线。只有开盘报价时，通过 price 和 priceLabel 给单独的读数。 */
export function lockedHolding({cash,shares,price,priceLabel='当前价',marketValue,total,basis,bars=[],selected}) {
  const node=panel('holding')
  if (bars.some(Boolean)) node.append(chart(bars,selected,basis))
  if (basis) node.append(priceRule(basis))
  node.append(strip(cell('手里原来的股票',units(shares),'shares'),'×',
    cell(priceLabel,price==null?'还不知道':priceText(price),'price'),'＝',
    cell('持股市值',marketValue==null?'还不知道':yuan(marketValue),'total')))
  const totals=[cell('另有现金',yuan(cash),'cash')]
  if (total!=null) totals.push(cell('账户总值',yuan(total),'total'))
  node.append(strip(...totals))
  return node
}

/** @param {Account & {lab?:boolean,receipt?:Receipt,reference?:Reference}} view */
export function lockedAllocation({lab=false,cash,shares,total,receipt:slip,reference:comparison}) {
  const node=panel('allocation')
  const lots=strip(...[1,2].map((index)=>{
    const retained=shares>=100*index
    const label=lab?(retained?'还拿着原来的股票':'已经卖掉，换成现金'):(retained?'仍持原股':'已卖成现金')
    return cell(label,'100 股',retained?'shares':'sold')
  }))
  node.append(lots,balance({cash,shares,total}))
  if (slip) node.append(receipt(slip))
  if (comparison) node.append(reference(comparison))
  return node
}

/** @param {Account & {sell?:Receipt,buy?:Receipt,reference?:Reference,
 * bars?:readonly (Bar|null)[],selected?:number|null}} view
 * buy 省略时不画第二张单。reference.cash 只在持股数量相同时显示。 */
export function lockedReentry({cash,shares,total,sell,buy,reference:comparison,bars=[],selected}) {
  const node=panel('reentry')
  if (sell||buy) node.append(strip(...[sell,buy].filter(Boolean).map(receipt)))
  if (bars.some(Boolean)) node.append(chart(bars,selected))
  if (comparison?.shares!=null) {
    const aligned=shares===comparison.shares
    node.append(strip(cell('这次手里的股数',units(shares),'shares'),
      aligned?'＝':'≠',cell(comparison.label,units(comparison.shares),'match')))
    const row=strip(cell('这次的现金',yuan(cash),'cash'))
    if (aligned&&comparison.cash!=null) row.append(cell('一直没卖的现金',yuan(comparison.cash),'cash'))
    if (total!=null) row.append(cell('这次的账户总值',yuan(total),'total'))
    if (comparison.total!=null) row.append(cell('一直没卖的账户总值',yuan(comparison.total)))
    node.append(row)
    if (comparison.detail) node.append(el('p','locked-reference-note',comparison.detail))
  } else {
    node.append(balance({cash,shares,total}))
    if (comparison) node.append(reference(comparison,false))
  }
  return node
}

/** @param {string} name @param {readonly (Bar|null)[]} bars @param {Quote} [quote] */
function swapPrice(name,bars,quote) {
  const node=el('div','locked-stock')
  const last=bars.map(Boolean).lastIndexOf(true)
  const previous=last>0?bars[last-1]?.close:null
  const bar=bars[last]
  const date=quote?.label ?? (bar?bar.label:'还没看到这一天的股价')
  const value=quote?.price ?? bar?.close
  const head=el('div','locked-stock-title')
  head.append(el('strong','',name),el('span','locked-label',date))
  node.append(head)
  if (value!=null) {
    const read=el('div','locked-stock-read')
    read.append(el('strong','locked-value',priceText(value)))
    if (previous!=null&&bar&&!quote) {
      const difference=bar.close-previous
      const change=el('span','locked-change',changeText(difference,'元'))
      const daily=money(Math.abs(difference))==='0.00'?'没有变化':change.textContent
      labReading(change,'和前一天的 '+priceText(previous)+'比，'+daily)
      change.dataset.tone=difference>0?'gain':difference<0?'loss':''
      read.append(change)
    }
    node.append(read)
  }
  if (bar) node.append(chart(bars,last))
  else if (value==null) node.append(el('div','locked-unseen','还不知道'))
  return node
}

/** @param {Account & {receipt?:Receipt,reference?:Reference,original?:readonly (Bar|null)[],
 * candidate?:readonly (Bar|null)[],holding?:string,originalLabel?:string,originalQuote?:Quote,candidateQuote?:Quote}} view
 * 只传已揭报价。原股窗始终保留，两只股票独立定价。 */
export function lockedSwap({cash,shares,asset,holding,total,receipt:slip,reference:comparison,
  original=[],candidate=[],originalLabel='原股 · 没换',originalQuote,candidateQuote}) {
  const node=panel('swap')
  const pair=el('div','locked-pair')
  pair.append(swapPrice(originalLabel,original,originalQuote),
    swapPrice('备选股',candidate,candidateQuote))
  const label=holding??(asset?asset+'持股':undefined)
  node.append(pair,balance({cash,shares,asset:label,total}))
  if (slip) node.append(receipt(slip))
  if (comparison) node.append(reference(comparison))
  return node
}

/** @param {number} cash @param {number} need @param {number} [shortfall] */
function cashRuler(cash,need,shortfall) {
  const node=el('div','locked-ruler')
  const denominator=Math.max(cash,need,1)
  const track=el('div','locked-track')
  track.setAttribute('aria-hidden','true')
  track.style.setProperty('--locked-have',100*cash/denominator+'%')
  track.style.setProperty('--locked-need',100*need/denominator+'%')
  track.append(el('span','locked-track-have'),el('span','locked-track-need'))
  const outcome=shortfall==null?[]:[cell('现金缺口',shortfall>0?yuan(shortfall):'够用','total')]
  node.append(strip(cell('可用现金',yuan(cash),'cash'),cell('至少要留',yuan(need)),...outcome),track)
  return node
}

/** @param {{cash:number,need?:number|null,shortfall?:number,shares?:number,asset?:string,
 * total?:number|null,basis?:Quote,receipt?:Receipt}} view
 * need 缺失或为空时不画门槛。basis 只在展开旧账时传。 */
export function lockedReserve({cash,need,shortfall,shares,asset,total,basis,receipt:slip}) {
  const node=panel('reserve')
  if (need==null) node.append(cell('可用现金',yuan(cash),'cash'))
  else node.append(cashRuler(cash,need,shortfall))
  const positions=[]
  if (shares!=null) positions.push(cell(asset??'持股',units(shares),'shares'))
  if (total!=null) positions.push(cell('最后一天账户总值',yuan(total),'total'))
  if (positions.length) node.append(strip(...positions))
  if (basis) node.append(priceRule(basis))
  if (slip) node.append(receipt(slip))
  return node
}

const guessScenes=[
  [
    ()=>receipt({label:'旧买入回单',amount:10000,amountLabel:'当时股款',detail:'200 股 × 50.00 元'}),
    ()=>strip(cell('原股持股','200 股','shares'),'×',cell('今天股价','45.00 元','price'),
      '＝',cell('今天持股市值','9,000 元','total')),
    ()=>strip(cell('持股市值','单独算','shares'),cell('另放的现金','206 元','spot'))
  ],
  [
    ()=>strip(cell('这次卖到账','4,494 元','spot'),cell('原有现金','206 元','cash')),
    ()=>strip(cell('卖出股款','4,500 元'),'−',receipt({label:'卖出回单',fee:6})),
    ()=>strip(cell('到账','4,494 元','cash'),'＋',cell('原有现金','206 元','cash'),
      '＝',cell('手里现金','4,700 元','total'))
  ],
  [
    ()=>strip(receipt({label:'卖出回单',fee:6}),receipt({label:'买回回单',fee:6})),
    ()=>strip(cell('两次费用','12 元'),'−',cell('买回省下','5 元','spot'),
      '＝',cell('还多支出','7 元','total')),
    ()=>strip(cell('每股便宜','0.05 元','price'),'×',cell('两边的股数','100 股','shares'),
      '＝',cell('买回省下','5 元','total'))
  ],
  [
    ()=>strip(cell('原股收盘','跌到 39.00 元','fall'),cell('备选股收盘','还不知道','unseen')),
    ()=>strip(cell('备选股市值','待查','unseen'),'＋',cell('买完余钱','待查','unseen')),
    ()=>strip(cell('买完余钱','待查','spot'),receipt({label:'卖出回单',fee:6}),
      receipt({label:'买入回单',fee:6}))
  ],
  [
    ()=>{
      const board=strip(cell('股票市值','8,400 元','shares'),cell('可用现金','494 元','cash'))
      const motion=el('span','locked-return','8,400 元')
      motion.setAttribute('aria-hidden','true')
      board.classList.add('locked-return-board')
      board.append(motion)
      return board
    },
    ()=>cashRuler(494,1000,506),
    ()=>{
      const cover=cell('旧买入价','已经盖住','unseen')
      const old=el('span','locked-fold-old','50.00 元')
      old.setAttribute('aria-hidden','true')
      cover.classList.add('locked-fold')
      cover.append(old)
      return strip(cover,cell('已知可用现金','494 元','cash'))
    }
  ]
]

/** 猜题图只提供当题证据。对错、原因与警告由调用方的共用猜题框处理。
 * @param {number} part 小节 1 到 5。
 * @param {number|null} choice 大纲 A、B、C 依次为 0、1、2，未作答传 null。 */
export function lockedGuess(part,choice) {
  const node=panel('guess')
  const scene=choice==null?undefined:guessScenes[part-1]?.[choice]
  if (scene) node.append(scene())
  return node
}
