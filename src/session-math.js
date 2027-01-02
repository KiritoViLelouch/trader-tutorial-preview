// 只处理大纲里的正常主板交易日。时段按交易所时钟，盘后单另算。
export const times = ['9:18','9:27','9:31','12:15','14:58']
function minutes(clock) {
  const [h,m] = clock.split(':').map(Number)
  return 60*h+m
}

export const continuousMinutes = minutes('11:30')-minutes('9:30') + minutes('14:57')-minutes('13:00')

const segments = [
  {until:'9:15',name:'未开市'}, {until:'9:25',name:'开盘集合'}, {until:'9:30',name:'竞价空档'},
  {until:'11:30',name:'连续'}, {until:'13:00',name:'午休'}, {until:'14:57',name:'连续'},
  {until:'15:00',name:'收盘集合'}
]

/** @param {string} clock */
export function sessionAt(clock,holiday=false) {
  const t = minutes(clock)
  const name = holiday ? '休市' : segments.find(s=>t<minutes(s.until))?.name ?? '已收盘'
  const continuous = name==='连续'
  const accepts = continuous || name==='开盘集合' || name==='收盘集合'
  const cancel = continuous || name==='开盘集合' && t<minutes('9:20')
  return {name,continuous,accepts,cancel}
}

/** @typedef {{price:number,shares:number}} Order 这几道集合竞价题只用整数元。 */
export const buyers = [{price:11,shares:100},{price:10,shares:200}]
export const sellers = [{price:9,shares:100},{price:10,shares:200}]

/** @param {Order[]} orders @param {(price:number)=>boolean} accepts */
function volume(orders,accepts) {
  return orders.reduce((sum,order)=>accepts(order.price)?sum+order.shares:sum,0)
}

/** 同一个价分别问两边，再把一买一卖算作一份。 */
export function matchAt(price,bids=buyers,asks=sellers) {
  const buy = volume(bids,p=>p>=price)
  const sell = volume(asks,p=>p<=price)
  const matched = Math.min(buy,sell)
  const betterBids = volume(bids,p=>p>price)
  const betterAsks = volume(asks,p=>p<price)
  const eligible = matched>0 && betterBids<=matched && betterAsks<=matched && (matched===buy || matched===sell)
  return {price,buy,sell,matched,betterBids,eligible}
}

/** 题目只给唯一满足条件的价，或根本配不成。不推断沪深两市并列时的取价。 */
export function opening(bids=buyers,asks=sellers) {
  const prices = [...new Set([...bids,...asks].map(order=>order.price))].sort((a,b)=>a-b)
  const trials = prices.map(price=>matchAt(price,bids,asks))
  const most = Math.max(0,...trials.map(t=>t.matched))
  const candidates = trials.filter(t=>t.eligible && t.matched===most)
  if (candidates.length>1) throw RangeError('本练习只处理唯一的开盘价')
  return {trials,winner:candidates[0] ?? null}
}

export const receipts = [
  {time:'9:19',filled:0},{time:'9:20',filled:0},{time:'14:56',filled:100},
  {time:'14:57',filled:100},{time:'10:00',filled:300}
]

/** 等回复时确认撤掉的数量是未知，不能当作 0，也不能算成功。 */
export function cancellation(time,filled,pending=false,quantity=300) {
  const left = quantity-filled
  if (!left) return {cancelled:0,reply:'全都成交了，一股也撤不回来'}
  if (!sessionAt(time).cancel) return {cancelled:0,reply:'交易所此时不接撤单'}
  if (pending) return {cancelled:null,reply:'还在等确认，撤掉几股还不知道'}
  return {cancelled:left,reply:'确认撤掉 '+left+' 股'}
}

/** 盘后买方排第一。所有价格和现金用分，只按已知收盘价检查整张委托的资金。
 * @param {{limit:number, supply:number, quantity?:number, close?:number, cash?:number}} order */
export function afterClose({limit,supply,quantity=200,close=1000,cash=300000}) {
  const valid = limit>=close
  const shortage = Math.max(0,quantity*close-cash)
  const filled = valid && !shortage ? Math.min(supply,quantity) : 0
  return {valid,shortage,filled,cost:filled*close}
}

/** 章末两档，自己的单在同价最前。先算不撤时的试配，再按实际回执重算。 */
export function morning(low,highBid,early) {
  const high = low+1
  const limit = highBid?high:low
  const bids = [{price:high,shares:100},{price:low,shares:200}]
  const asks = [{price:low,shares:200},{price:high,shares:200}]
  const {cancelled} = cancellation(early?'9:19':'9:22',0,false,200)
  const remaining = 200-cancelled
  if (remaining) bids.push({price:limit,shares:remaining})
  const {trials,winner} = opening(bids,asks)
  const {price,matched,betterBids} = winner
  const filled = limit<price ? 0 : Math.min(remaining,limit>price ? matched : matched-betterBids)
  return {trials,price,filled,paid:price*filled,rest:remaining-filled,limit}
}
