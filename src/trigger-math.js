// 本章按题给美元报价，无税费。没有报价、卖出或估价时保留空值。
const validPrice = price=>Number.isFinite(price) && price>0
const validQty = qty=>Number.isSafeInteger(qty) && qty>0

/** 只给已启动、仍有效的卖单配买家。按时间顺序，先看价格，再取两边股数里较小的那个。
 * @typedef {{price:number, size:number}} Buyer
 * @param {number} held @param {number} cost @param {number|null} minimum
 * @param {Buyer[]} buyers @param {number|null} [mark] */
export function sellTo(held,cost,minimum,buyers,mark=null) {
  if (!validQty(held) || !validPrice(cost) || minimum!==null && !validPrice(minimum))
    throw RangeError('持股与价格必须有效')
  let left=held
  const fills=[]
  for (const {price,size} of buyers) {
    if (!left) break
    if (!validPrice(price) || !validQty(size) || minimum!=null && price<minimum) continue
    const count=Math.min(size,left)
    for (let i=0;i<count;i++) fills.push(price)
    left-=count
  }
  const received=fills.reduce((sum,price)=>sum+price,0)
  const realized=fills.length ? received-cost*fills.length : null
  const net=left ? validPrice(mark) ? received+left*mark-cost*held : null : realized
  return {fills,left,received,realized,net}
}

/** 交易与报价分开输入。这份行情只有一笔可触发的成交。 */
export function fixedStop({held=2,qty=2,cost=52,stop=48,minimum=null,last,bid}) {
  const submitted=validQty(qty) && qty<=held && validPrice(stop) && (minimum===null || validPrice(minimum))
  const hit=submitted && validPrice(last) && last<=stop
  const filled=hit && validPrice(bid) && (minimum==null || bid>=minimum)
  const price=filled?bid:null
  const sold=filled?qty:0
  const status=!submitted?'不发单':!hit?'未触发':!filled?'已触发未成交':sold===held?'已卖完':'已成交'
  return {submitted,hit,status,price,sold,left:held-sold,net:filled?(price-cost)*sold:null}
}

export const openings=[
  {label:'跳空',last:41,bid:40},{label:'刚碰线，有人出 48',last:48,bid:48},
  {label:'刚碰线，有人出 47',last:48,bid:47},{label:'刚碰线，有人出 46',last:48,bid:46},
  {label:'没碰线',last:49,bid:48},{label:'无买家',last:41,bid:null}
]

/** 第二节先让买家出 40。只换最低价时重播，不接在已经发生的成交后面。 */
export function followBids(minimum,offers,marked=true) {
  const bids=[{price:40,size:2},...offers.map(price=>({price,size:price===47?1:2}))]
  const mark=marked?bids.at(-1).price:null
  return {...sellTo(2,52,minimum,bids,mark),mark}
}

/** 卖出移动线只跟随设单以后的合资格成交。跳空时从新一笔重新判断，不补画中间报价。
 * @param {number[]} prices @param {number} distance @param {boolean} [percent] */
export function trail(prices,distance,percent=false) {
  if (!prices.length || !prices.every(validPrice) || !(distance>0 && distance<(percent?100:prices[0])))
    throw RangeError('跟随距离要为正，起点的线要高于零')
  let high=prices[0]
  const lines=[]
  let hit=null
  for (const price of prices) {
    high=Math.max(high,price)
    const line=percent?high*(100-distance)/100:high-distance
    lines.push(line)
    if (price<=line) {
      hit=price
      break
    }
  }
  return {high,lines,line:lines.at(-1),hit}
}

export const follows=[
  {label:'从最高价跌 2 美元就卖',distance:2,percent:false,prices:[20,24,23,22],bid:21},
  {label:'从最高价跌 1 美元就卖',distance:1,percent:false,prices:[20,24,23,22],bid:23},
  {label:'从最高价跌 10% 就卖',distance:10,percent:true,prices:[20,24,23,22],bid:null},
  {label:'试试跌 2 美元就卖，但遇到隔夜跳空',distance:2,percent:false,prices:[20,24,17],bid:16},
  {label:'从最高价跌 5 美元就卖',distance:5,percent:false,prices:[20,24,23,22],bid:null}
]

export function trailAt(example,count,showSale=false) {
  const {distance,percent,prices,bid}=follows[example]
  const step=trail(prices.slice(0,count),distance,percent)
  const points=prices.slice(0,step.lines.length)
  const sold=showSale && step.hit!=null && validPrice(bid)
  return {...step,points,sold,price:sold?bid:null,net:sold?bid-prices[0]:null}
}

/** 本例只看确认书列明的时间。周一成交量先扣，周二才可能申请撤余单。
 * @param {{day:number,minute:number,end:number,sold:number,cancel:string,qty?:number}} sample */
export function validity({day,minute,end,sold,cancel,qty=2}) {
  const before=day<14 || day===14 && minute<900
  if (!validQty(qty) || !Number.isInteger(sold) || sold<0 || sold>qty) throw RangeError('不能超过原有持股')
  if (before) return {held:qty,active:0,status:'未启用'}
  const held=qty-sold
  if (!held) return {held,active:0,status:'已卖完'}
  if (cancel==='已确认' && day>=15 && end>=15) return {held,active:0,status:'已撤余单'}
  if (day>end || day===end && minute>=960) return {held,active:0,status:'已到期'}
  if (cancel==='处理中' && day>=15) return {held,active:null,status:'撤单处理中'}
  return {held,active:held,status:sold?'部分成交':'仍有效'}
}

export const events=[
  {when:'周一 17:00',period:'盘后',last:47,bid:null,offer:46},
  {when:'周二 08:00',period:'盘前',last:46,bid:null,offer:45},
  {when:'周二 09:31',period:'常规',last:49,bid:47,offer:47},
  {when:'周二 09:35',period:'常规',last:48,bid:null,offer:46}
]

/** 甲与乙只差有效时段。丙只看常规买一，是独立的报价条件单。 */
export function eventStatus(rule,event,stop=48,minimum=45) {
  if (!['甲','乙','丙'].includes(rule)) return {status:'先查说明',hit:false,price:null}
  const session=event.period==='常规' || rule==='乙' && ['盘前','盘后'].includes(event.period)
  const seen=rule==='丙'?event.bid:event.last
  const hit=session && validPrice(seen) && seen<=stop
  const filled=hit && validPrice(event.offer) && event.offer>=minimum
  const status=!session?'时段不符':!validPrice(seen)?'缺少记录':!hit?'继续等':filled?'已成交':'已触发未成交'
  return {status,hit,price:filled?event.offer:null}
}

/** 只取启用以来第一次符合的时刻，启动或成交之后不再重新触发。 */
export function firstHit(rule,start,count) {
  const entries=events.slice(start,start+count)
  for (const event of entries) {
    const result=eventStatus(rule,event)
    if (result.hit || result.status==='先查说明') return {event,...result}
  }
  const event=entries.at(-1)
  return event?{event,...eventStatus(rule,event)}:null
}

export const nights=[{cost:20,top:24,open:19,late:21},{cost:30,top:33,open:28,late:30}]

/** 周二只核仍有效的单。有效限价单的底价在触发时定住，撤销后再高的买价也不参加。
 * @param {number} index @param {number[]} path @param {boolean|'fall'} [recovery] */
export function overnight(index,path,recovery=true) {
  const {cost,top,open,late}=nights[index]
  const distance=path[0]===1?4:2
  const limit=path[1]===1
  const cross=path[2]===1
  const line=trail([cost,top],distance).line
  const minimum=line-1
  const morning=cross && (!limit || open>=minimum)
  const waiting=cross && !morning
  const cancelled=waiting && path[3]===1
  const mark=recovery==='fall'?open-1:recovery?late:open
  const soldLate=waiting && !cancelled && mark>=minimum
  const price=morning?open:soldLate?mark:null
  const left=price==null?2:0
  const received=(price??0)*2
  const net=received+left*mark-cost*2
  const status=!cross?'周一已到期':morning?'开盘后卖完':cancelled?'已撤余单':soldLate?'下午卖完':'已触发未成交'
  return {cost,top,open,late,distance,limit,cross,line,minimum,morning,waiting,cancelled,
    mark,price,left,received,net,status}
}
