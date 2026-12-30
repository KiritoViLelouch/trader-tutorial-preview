import {bill} from './charges-math.js'

/** @typedef {{cash:number,shares:number,sellable:number}} TAccount */
/** @typedef {{width:number,steps:number,quantity:number}} GridSettings */
const fen=n=>Math.round(n*100)
export const startT=(old=200,cash=4000)=>({cash,shares:old,sellable:old})

/** 沿用 A5 算法。内部每一项取整到分，界面和回单按元展示。负数为卖。 */
export function tBill(price,quantity) {
  const b=bill(fen(price)*Math.abs(quantity),quantity<0)
  return {amount:b.amount/100,proportional:b.proportional/100,commission:b.commission/100,
    transfer:b.transfer/100,tax:b.tax/100,fees:b.fees/100,net:b.net/100}
}

/** 一次只试一张整单。不能卖今天才买的股票。没有对手时不扣款也不移锚点。
 * @param {TAccount} account @param {number} price @param {number} quantity */
export function tOrder({cash,shares,sellable},price,quantity,fees=true,opponent=true) {
  const buying=quantity>0
  const costs=fees?fen(tBill(price,quantity).fees):0
  const out=fen(price)*quantity+costs
  const required=buying?out/100:0
  const short=buying?Math.max(0,out-fen(cash))/100:Math.max(0,-quantity-sellable)
  const reason=!quantity?'不动':short?(buying?'钱不够':sellable?'可卖股数不够':'没股'):!opponent?'没成交':''
  if (reason) return {cash,shares,sellable,filled:0,reason,required,short,fee:0,change:0}
  return {cash:(fen(cash)-out)/100,shares:shares+quantity,sellable:sellable+Math.min(quantity,0),
    filled:quantity,reason:buying?'已买入':'已卖出',required,short:0,fee:costs/100,change:-out/100}
}

/** 估值不假定按最后一价卖出，也不额外扣一笔卖出费用。@param {TAccount} account */
export function tValue(account,price) {
  const cents=fen(price)
  const value=fen(account.cash)+cents*account.shares
  const hold=400000+cents*200
  return {value:value/100,hold:hold/100,diff:(value-hold)/100}
}

/** 先查做一趟要用的旧股。第二张单只用第一张成交后的可用余额。
 * 本题假设已成交的卖款扣费后立即可用于买入。
 * @param {number} buy @param {number} sell @param {boolean} [opponent]
 * @param {TAccount} [initial] @param {boolean} [sellFirst] */
export function tRound(buy,sell,opponent=true,initial=startT(),sellFirst=false) {
  const oldShort=Math.max(0,100-initial.sellable)
  const first=oldShort?null:sellFirst?tOrder(initial,sell,-100,true,opponent):tOrder(initial,buy,100)
  const second=!first?.filled?null:sellFirst?tOrder(first,buy,100):tOrder(first,sell,-100,true,opponent)
  const purchase=sellFirst?second:first
  const sale=sellFirst?first:second
  const gross=fen(sell)-fen(buy)
  const fees=fen(first?.fee??0)+fen(second?.fee??0)
  const completed=!!first?.filled&&!!second?.filled
  return {buy:tBill(buy,purchase?.filled??0),sell:tBill(sell,sale?.filled??0),purchase,sale,oldShort,
    gross:completed?gross:null,fees:fees/100,net:completed?(100*gross-fees)/100:null,account:second??first??initial}
}

export const defaultGrid=Object.freeze({width:4,steps:4,quantity:100})
export const drawGrid=[19,18,19,20]
export const gridPaths=[[19,20,21,20,20],[21,22,23,24,25],[19,18,17,16,15],[20,20,20,20,20]]

/** @param {GridSettings} settings */
export function gridNext({width,steps},anchor) {
  const size=width/steps
  const buy=anchor-size,sell=anchor+size
  return {buy:buy<20-width/2?null:buy,sell:sell>20+width/2?null:sell}
}

/** 只接收已经揭开的一段。相反的两张相邻成交组成一趟。未配对的股与款仍在总值中。
 * @param {GridSettings} settings @param {number[]} prices */
export function gridRun(settings,prices) {
  const {width,steps,quantity}=settings
  const size=width/steps,low=20-width/2,high=20+width/2
  const open=[]
  const trips=[]
  const rows=[]
  let account=startT(),anchor=20,paired=0
  for (const [i,price] of prices.entries()) {
    // 跨了一个正常交易日。昨天买到的股今天才能从这里卖出。
    account={...account,sellable:account.shares}
    const next=gridNext(settings,anchor)
    const order=price===next.buy?quantity:price===next.sell?-quantity:0
    const result=tOrder(account,price,order)
    const {cash,shares,sellable,filled,fee,required,short}=result
    const reason=price<low||price>high?'区间外':!order?'没到下一格':result.reason
    account={cash,shares,sellable}
    if (filled) {
      anchor=price
      if (open.at(-1)?.filled===-filled) {
        const previous=open.pop()
        const buy=filled>0?price:previous.price
        const sell=filled<0?price:previous.price
        const gross=(fen(sell)-fen(buy))*quantity
        const costs=fen(fee)+fen(previous.fee)
        trips.push({buy,sell,gross:gross/100,fees:costs/100,net:(gross-costs)/100})
        paired+=gross-costs
      } else open.push({price,filled,fee})
    }
    rows.push({day:i+1,price,anchor,...account,filled,fee,required,short,reason,...tValue(account,price)})
  }
  return {rows,low,high,size,anchor,...account,...tValue(account,prices.at(-1)??20),trips,paired:paired/100}
}

export function gridCase(group,first,second) {
  const price=group?19:21
  const quantity=[-100,100,0][first]
  const ten=tOrder(startT(),price,quantity)
  const eleven=tOrder(ten,20,second?0:-quantity)
  const last=group?22:19
  return {price,ten,eleven,last,...tValue(eleven,last)}
}

/** 题末保留第一次的决定。重试不抹掉已核对的回单。 */
export function gridPassed(routes) {
  const passed=routes.filter(key=>{
    if(!/^[01]\/[012]\/[01]\/1\/[012]$/.test(key)) return false
    const [group,first,second,,answer]=key.split('/').map(Number)
    return answer===1-Math.sign(gridCase(group,first,second).diff)
  })
  return [0,1].every(group=>passed.some(key=>key.startsWith(group+'/')))
}
