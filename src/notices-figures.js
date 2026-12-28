/** 沪市普通主板、只发行 A 股，均为本章指定场景。分隔公布与生效，未成交不补价格。 */
export function saleOn(day,path) {
  const known=day>=2
  const open=known&&path!==2
  const price=day===3&&open?[9.6,10.4][path]:null
  const sold=price==null?0:100
  return {notice:known?open?'周三开市起复牌':'周三继续停牌':null,
    price,sold,held:100-sold,cash:price==null?0:Math.round(price*100)*sold/100}
}

/** 只核对大纲指定的财务组合条件。材料不足不标为未触及。
 * @param {number[]} profits @param {number} revenue @param {number} removed @param {boolean} [audited] */
export function revenueTest(profits,revenue,removed,audited=true) {
  if (!audited) return {lowest:null,net:null,meets:null}
  const lowest=Math.min(...profits)
  const net=revenue-removed
  return {lowest,net,meets:lowest<0&&net<30000}
}
export const prefixFor=(other,delist)=>delist?'*ST':other?'ST':''

/** 收盘价用分。股数用亿股，市值用亿元。全天停牌不是一笔 0 元的收盘。
 * @param {(number|null)[]} closes @param {number} shares */
export function consecutive(closes,shares) {
  let priceCount=0,valueCount=0
  for (const close of closes) {
    if (close==null) continue
    const price=Math.round(close*100)
    priceCount=price<100?priceCount+1:0
    valueCount=price*shares<500?valueCount+1:0
  }
  const last=closes.at(-1)
  return {priceCount,valueCount,value:last==null?null:Math.round(last*100)*shares/100}
}
export const prior=Array(19).fill(.99)
export const outcomes=[
  {label:'收 0.99 元',quotes:[.99]},
  {label:'收 1.00 元',quotes:[1]},
  {label:'收 1.01 元',quotes:[1.01]},
  {label:'全天停牌',quotes:[null]},
  {label:'下个交易日收盘 0.98 元',quotes:[null,.98]}
]

/** 模拟表用万股，真实表用股，同一张表内保持同一单位。
 * @param {number} limited @param {number} free @param {number} moved
 * @param {'unlock'|'issue'} kind */
export function sharesAfter(limited,free,moved,kind) {
  const before={limited,free,total:limited+free}
  if (kind==='issue') return {before,after:{limited:limited+moved,free,total:limited+free+moved}}
  return {before,after:{limited:limited-moved,free:free+moved,total:limited+free}}
}
export const releasedShares=375000000
export const recordShares=sharesAfter(378631680,149386744,releasedShares,'unlock')
export const fraction=(held,totalWan)=>held/(totalWan*10000)

/** 单独看题给大股东三个月内的比例上限。来源或结果未知时不能代零。
 * @param {number} total @param {number} owned @param {boolean} block
 * @param {boolean} confirmed @param {number|null} sold */
export function reduction(total,owned,block,confirmed,sold) {
  return {total,limit:confirmed?total*(block?2:1)/100:null,
    left:sold==null?null:owned-sold}
}

export const goodwill=(paid,net)=>paid-net
export function writtenDown(before,amount,old) {
  return {profit:before-amount,balance:old-amount,newPayment:0}
}
export function profitRange(before,least,most) {
  return {low:before-most,high:before-least}
}
