import {withPrevious} from './chart-data.js'

// 股数一律为整数。价格和费用先换成分，日线与账户对外按元显示。
const cents=n=>Math.round(n*100)
const yuan=n=>n/100
export const fee=6
const feeCents=cents(fee)
export const plans=['持有','卖 100 等低价接回','卖 100 留现金','全卖换 200 股备选股','全卖留现金']
export const instructions=['能买','未低于卖价','钱不够','前一单没卖成','本来不买']
export const accounts=[
  {price:45,oldPrice:50,cash:206,shares:200},
  {price:48,oldPrice:52,cash:0,shares:200}
]
/** @typedef {typeof accounts[number]} Holding
 * @typedef {import('./chart-data.js').Day} Day */

/** @returns {Day} */
function day(label,open,high,low,close) {
  return {label,open,high,low,close,volume:800}
}
const firstDay=price=>day('今天',price,price+1,price-1,price)
const quote=(open,high,low,close)=>day('明天',open,high,low,close)
const end=(open,high,low,close)=>day('最后一天',open,high,low,close)

// 只给图传已走到的日期；选开盘时不交出这一天的日线。
const original=[
  [withPrevious([firstDay(45),quote(48,49,46,48),end(48,52,47,51)]),
   withPrevious([firstDay(45),quote(42,44,41,42),end(42,43,38,39)])],
  [withPrevious([firstDay(48),quote(51,52,49,51),end(51,53,50,52)]),
   withPrevious([firstDay(48),quote(47.95,48,47,47.95),end(47.95,48,45,46)])]
]
const candidate=[
  [withPrevious([firstDay(40),quote(40,41,39,40),end(40,41,36,37)]),
   withPrevious([firstDay(40),quote(40,41,39,40),end(40,44,39,43)])],
  [withPrevious([firstDay(48),quote(48,49,47,48),end(48,50,47,49)]),
   withPrevious([firstDay(48),quote(48,49,47,48),end(48,49,46,47)])]
]
/** 两股分别有自己的记录。第一张账默认一涨一跌，第二张账的两只同向。
 * @param {number} group @param {number} path @param {number} [other] */
export function quotes(group,path,other=path) {
  return {stock:original[group][path].map(bar=>({...bar})),alternative:candidate[group][other].map(bar=>({...bar}))}
}

/** @param {number} cash @param {number} shares @param {number|null} price */
export function atPrice(cash,shares,price) {
  if (shares && price==null) return {marketValue:null,total:null}
  const market=cents(price??0)*shares
  return {marketValue:yuan(market),total:yuan(cents(cash)+market)}
}

/** @param {Holding} account @param {number} plan @param {boolean} [fresh] */
export function sellToday(account,plan,fresh=false) {
  const {shares,cash,price,oldPrice}=account
  const wanted=plan===0?0:plan===1||plan===2?100:shares
  const sold=fresh?0:wanted
  const received=sold?cents(price)*sold-feeCents:0
  const start=cents(cash)+shares*cents(price)
  const cost=cents(cash)+shares*cents(fresh?price:oldPrice)+feeCents
  return {plan,wanted,sold,available:fresh?0:shares,blocked:wanted-sold,price,
    cash:yuan(cents(cash)+received),received:yuan(received),shares:shares-sold,
    start:yuan(start),principal:yuan(cost),total:yuan(start-(sold?feeCents:0)),tickets:sold?1:0}
}

/**
 * 两种卖法各走一张回单，再按同一天的收盘给余股计价。
 * @param {Holding} account @param {number} close
 */
export function halfVsAll(account,close) {
  const total=plan=>{
    const {cash,shares}=sellToday(account,plan)
    return atPrice(cash,shares,close).total
  }
  return yuan(cents(total(2))-cents(total(4)))
}

/** 明早只试一次。没有旧股时整组停下；换股失败不撤销已成交的卖单。
 * @param {ReturnType<typeof sellToday>} slip @param {number} opening */
export function buyOnce(slip,opening) {
  const {plan,sold,price}=slip
  const wanted=plan===1?100:plan===3?200:0
  const needs=wanted && sold && (plan!==1 || cents(opening)<cents(price)) ?
    cents(opening)*wanted+feeCents : 0
  const cash=cents(slip.cash)
  const shortage=Math.max(0,needs-cash)
  const reason=!wanted?4:!sold?3:!needs?1:shortage?2:0
  const bought=reason===0?wanted:0
  const spent=bought?needs:0
  const stock=slip.shares+(plan===1?bought:0)
  const alternative=plan===3?bought:0
  const tickets=slip.tickets+Number(bought>0)
  return {reason,bought,stock,alternative,shares:stock+alternative,opening,
    cash:yuan(cash-spent),required:yuan(needs),shortage:yuan(shortage),spent:yuan(spent),tickets,fees:tickets*fee}
}

/** 只有两份持股对齐，才单独比较现金。 */
export function cashDifference(position,base=accounts[0]) {
  return position.stock===base.shares && !position.alternative ?
    yuan(cents(position.cash)-cents(base.cash)):null
}
export const cashGap=(cash,need)=>need==null?null:yuan(Math.max(0,cents(need)-cents(cash)))

/** @param {ReturnType<typeof sellToday>} slip @param {ReturnType<typeof buyOnce>} order
 * @param {number} close @param {number} alternateClose */
export function settle(slip,order,close,alternateClose) {
  const value=cents(order.cash)+order.stock*cents(close)+order.alternative*cents(alternateClose)
  const reference=cents(slip.start)+(cents(close)-cents(slip.price))*(slip.shares+slip.sold)
  return {total:yuan(value),reference:yuan(reference),fromToday:yuan(value-cents(slip.start)),
    fromPurchase:yuan(value-cents(slip.principal)),againstHolding:yuan(value-reference)}
}

/** @param {number} group @param {number} plan @param {number} path
 * @param {{fresh?:boolean,other?:number,oldPrice?:number}} [options] */
export function journey(group,plan,path,{fresh=false,other=path,oldPrice=accounts[group].oldPrice}={}) {
  const {stock,alternative}=quotes(group,path,other)
  const slip=sellToday({...accounts[group],oldPrice},plan,fresh)
  const order=buyOnce(slip,plan===3?alternative[1].open:stock[1].open)
  const final=settle(slip,order,stock[2].close,alternative[2].close)
  return {slip,order,final,stock,alternative}
}

/** 看过缺旧股、钱不够、低价接回后仍亏三种情况。只认实际可走的路径。
 * @param {string[]} routes */
export function lockedPassed(routes) {
  let blocked=false,short=false,lower=false
  for (const key of routes) {
    if (!/^[01]\/[01]\/[0-4]\/[01]\/[0-4]\/0$/.test(key)) continue
    const [group,fresh,plan,path,decision]=key.split('/').map(Number)
    const {slip,order,final}=journey(group,plan,path,{fresh:!!fresh})
    if (decision!==order.reason) continue
    if (slip.blocked) blocked=true
    if (slip.sold && order.shortage) short=true
    if (plan===1 && order.bought && final.fromToday<0) lower=true
  }
  return blocked&&short&&lower
}
