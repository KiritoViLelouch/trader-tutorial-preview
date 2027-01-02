// 只重放模拟画面。价格边界用整数分，排位比较原数，格式化留在组件里。
import {answerNumber} from './numbers.js'

const cents = price=>Math.round(price*100)
const valid = n=>Number.isFinite(n) && n>0
export const indexQuote = {prev:1000,price:1020}
export const companyPrices = [9.8,10,10.5]

/** @typedef {{prev:number|null,price:number|null}} Quote */
/** @param {Quote} quote */
export function rateOf({prev,price}) {
  if (!valid(prev) || !valid(price) || !cents(prev)) return null
  return (cents(price)-cents(prev))*100/cents(prev)
}

/** @param {Quote} stock @param {Quote} reference @param {boolean} [sameTime] */
export function comparison(stock,reference,sameTime=true) {
  const stockRate=rateOf(stock)
  const indexRate=rateOf(reference)
  const missing = [stock.prev,reference.prev].some(n=>n==null) ? '缺少昨收' :
    !valid(stock.prev) || !valid(reference.prev) ? '昨收必须大于 0' :
    stockRate==null || indexRate==null ? '缺少有效的现值' : !sameTime ? '两个时刻没有对齐' : ''
  return {stockRate,indexRate,missing,gap:missing ? null : stockRate-indexRate}
}

/** 先比较再读作多或少，零不带负号。 */
export function differenceText(gap) {
  if (gap==null) return '暂时不能比'
  return !gap ? '一样' : (gap>0?'多':'少')+' '+answerNumber(Math.abs(gap))+' 个百分点'
}

export const bids=[500,200,300,100,400,600].map((qty,i)=>({qty,price:(1000-i)/100}))
export const asks=Array.from({length:5},(_,i)=>({qty:100,price:(1002+i)/100}))

/** 只数能看见的行，整页没报价不能报成零股。
 * @param {{price:number,qty:number}[]} levels @param {number} through */
export function depth(levels,through) {
  if (!levels?.length || !Number.isInteger(through) || through<1) return null
  const rows=levels.slice(0,through)
  if (rows.some(l=>!valid(l.price) || !Number.isSafeInteger(l.qty) || l.qty<=0)) return null
  return rows.reduce((sum,l)=>sum+l.qty,0)
}

/** 一张回执只对应一个原状。部分撤单另用两张单的底单。
 * @typedef {'原状'|'全撤'|'成交'|'部分'} BookEvent
 * @param {BookEvent} event @param {boolean} [known] */
export function replayBook(event,known=true) {
  const split=event==='部分'
  const traded=event==='成交'
  const orders=split ? [300,200] : [500]
  const removed=event==='原状'?0:orders[0]
  const next=applyReceipt(orders,0,removed)
  const rows=bids.slice(1,known?6:5)
  if (next) rows.unshift({price:10,qty:next})
  const visible=rows.slice(0,5)
  const unknown=visible.length<5
  return {event,bids:visible,orders,removed,unknown,total:unknown?null:depth(visible,5),
    latest:traded?10:10.01,volume:2000+(traded?removed:0)}
}

/** @param {number[]} orders @param {number} index @param {number} qty */
export function applyReceipt(orders,index,qty) {
  if (!Number.isSafeInteger(qty) || qty<0 || !Number.isSafeInteger(orders[index]) || qty>orders[index]) {
    throw RangeError('变动不能超过这一张单的股数。')
  }
  return orders.reduce((sum,n)=>sum+n,0)-qty
}

// 成交量只存模拟预设的相对顺序，单位不是股。
export const companies=[
  {name:'晴禾',prev:10,price:10.5,amount:4,volume:3},
  {name:'青松',prev:20,price:20.6,amount:3,volume:1},
  {name:'河桥',prev:5,price:5.4,amount:2,volume:2}
]
export const rankColumns={rise:'每股多了几元',percent:'涨幅',amount:'累计成交金额',volume:'成交量'}

/** 缺少本列数据的行不参与比较，同值共用名次。移出范围后仍能重新勾选。
 * @typedef {keyof typeof rankColumns} RankColumn
 * @typedef {{name:string,prev:number,price:number,amount:number|null,volume?:number|null}} Company
 * @param {RankColumn} column @param {string[]} included @param {Company[]} [list] */
export function ranked(column,included,list=companies) {
  const rows=list.map(company=>{
    const {price,prev,amount,volume}=company
    const rise=valid(price)&&valid(prev)?(cents(price)-cents(prev))/100:null
    return {...company,amount:Number.isFinite(amount)&&amount>=0?amount:null,
      volume:[1,2,3].includes(volume)?volume:null,rise,percent:rateOf(company),included:included.includes(company.name),rank:/** @type {number|null} */ (null)}
  })
  const qualifies=row=>row.included && row[column]!=null
  const ordered=rows.filter(qualifies).sort((a,b)=>b[column]-a[column])
  ordered.forEach((row,i)=>{
    row.rank=i && row[column]===ordered[i-1][column] ? ordered[i-1].rank : i+1
  })
  return [...ordered,...rows.filter(row=>!qualifies(row))]
}

const examples=[
  {name:'晴禾',prev:10,price:10.5,first:10.4,second:10.39,other:4,index:2},
  {name:'青松',prev:20,price:19.6,first:19.4,second:19.39,other:-3,index:-1}
]
/** 两份记录的参照不动。只有成交回执更新最新价和成交量。 */
export function caption(index,path) {
  const start=examples[index]
  const relative=path[0]===1?start.other:start.index
  const reference=path[0]===1?'另一家':'指数'
  const changed=path.length>=2
  const traded=changed && path[1]===1
  const quote=changed?start.second:start.first
  const price=traded?start.first:start.price
  const rate=rateOf({price,prev:start.prev})
  return {start,relative,reference,traded,quote,price,rate,volume:traded?1200:1000,gap:rate-relative}
}
