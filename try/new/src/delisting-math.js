// 仅用挂牌首日的历史记录。发行价独立于日内成交范围，成交量的单位是股。
export const ipos=[
  {name:'Anthropic',symbol:'ANT',date:'2026 年 11 月 19 日',offer:83,open:111.50,high:115.10,low:92.72,close:97.17,volume:857312300},
  {name:'SpaceX',symbol:'SPCX',date:'2026 年 6 月 12 日',offer:135,open:150,high:176.52,low:149.34,close:160.95,volume:522131800}
]
const cent=n=>Math.round(n*100)
export function ipoResult(index,timing) {
  const {offer,open,close}=ipos[index]
  const price=[offer,open,close][timing]
  const difference=cent(close)-cent(price)
  const pct=Math.sign(difference)*Math.round(Math.abs(difference)*10000/cent(price))/100
  return {price,diff:difference/100,pct,close}
}

/** 后续补买与原分配用不同价格。买入费用在本题只收一次。 */
export function allocation(shares,topUp) {
  const missing=20-shares
  const added=topUp?missing:0
  const cost=10*shares+12*added
  return {shares,missing,added,cost,paid:cost?cost+1:0}
}

export function unlock(expired,sold) {
  const available=expired?60:0
  const filled=Math.min(available,sold)
  return {available,filled,held:60-filled}
}

export function month(last,prior=.98) {
  return [...Array(29).fill(prior),last]
}

/** 分别数连续收盘买价、算最近 30 个收盘成交价。用美分合计直接比较，
 * 显示均价的四舍五入不参与触发判断。
 * @param {number[]} bids @param {number[]} [closes] */
export function counter(bids,closes=bids) {
  let days=0
  for(let i=bids.length-1;i>=0&&cent(bids[i])<100;i--) days++
  const cents=closes.slice(-30).reduce((sum,n)=>sum+cent(n),0)
  const complete=closes.length>=30
  const lowNasdaq=bids.length>=10&&bids.slice(-10).every(n=>cent(n)<=10)
  return {nasdaq:days>=30,nyse:complete&&cents<3000,days,seen:closes.length,
    total:cents/100,average:complete?cents/3000:null,lowNasdaq}
}

/** 改善状态不由某一次价格单独决定。例外另查。 */
export function recovery(bids,closes,reviewDay) {
  const tail=closes.slice(-30)
  const sum=tail.reduce((a,p)=>a+cent(p),0)
  return {nasdaq:bids.length>=10&&bids.slice(-10).every(p=>cent(p)>=100),
    nyse:!!reviewDay&&tail.length===30&&cent(tail.at(-1))>=100&&sum>=3000}
}

export function consolidate(shares,price,ratio) {
  if(!Number.isSafeInteger(ratio)||ratio<=0) throw RangeError('并股倍数须为正整数。')
  const whole=shares%ratio===0
  return {whole,shares:whole?shares/ratio:null,price:cent(price)*ratio/100,value:whole?cent(price)*shares/100:null}
}

/** @typedef {{months:number,ratio:number}} ReverseSplit */
/** @type {ReverseSplit[][]} */
export const histories=[[],[{months:6,ratio:2}],
  [{months:22,ratio:10},{months:16,ratio:20}],
  [{months:22,ratio:10},{months:16,ratio:25}]]

/** true 表示只看并股记录仍可按普通整改期处理。
 * @param {ReverseSplit[]} history */
export function splitRule(history) {
  const recent=history.some(row=>row.months<12)
  const product=history.filter(row=>row.months<24).reduce((p,row)=>p*row.ratio,1)
  return {recent,product,nasdaq:!recent&&product<250,nyse:!recent&&product<200}
}

/** 纽交所例子按 2026 年成交实务。市值只在明确试算解除暂停后才数日子。 */
export function otherLimits(days,bid,trade,market=5000000,afterStay=false) {
  return {nasdaq:days>=10&&cent(bid)<=10,nyse:days>0&&cent(trade)<10,size:afterStay&&days>=30&&market<5000000}
}

/** @param {number|null} bid @param {number|null} ask */
export function spread(bid,ask) {
  return bid==null||ask==null?null:(cent(ask)-cent(bid))/100
}

/** 一次请求最多卖掉手中和有效买盘较小的股数。有成交才收费。
 * @param {number} held @param {number} volume @param {number|null} bid */
export function sale(held,volume,bid,enabled=true,fee=1) {
  const reason=!held?'没有可卖的股票。':!enabled?'券商不支持这里的交易。':
    !volume||bid==null?'没有买家报价。':''
  const filled=reason?0:Math.min(held,volume)
  const charged=filled?fee:0
  const net=filled?(cent(bid)*filled-cent(charged))/100:0
  return {filled,remaining:held-filled,net,fee:charged,reason}
}

/** 事后调查记录才确认身份。没有买家时不把未卖掉的股票当作亏光。
 * @param {number|null} price */
export function warningCase(price) {
  const ending=sale(200,price==null?0:200,price,true,0)
  return {speaker:(100-50)*200/100,net:ending.filled?ending.net-200:null,received:ending.net,held:ending.remaining}
}

export function delistingCase(group,buy,early,late) {
  const nyse=group===0
  const account={cash:buy?19:100,shares:buy?100:0}
  const triggered=counter(month(1))[nyse?'nyse':'nasdaq']
  const first=sale(account.shares,100,1)
  const sold=early?first.filled:0
  const after={cash:account.cash+(early?first.net:0),shares:account.shares-sold}
  const bid=nyse ? .50 : 1.20
  const volume=nyse?40:100
  const last=sale(after.shares,volume,bid)
  const cash=after.cash+(late?last.net:0)
  const held=after.shares-(late?last.filled:0)
  return {nyse,account,triggered,first,after,bid,volume,last,cash,held}
}

export function delistingPassed(routes) {
  return [0,1].every(group=>routes.some(key=>{
    if(!/^[01](?:\/[01]){4}$/.test(key)) return false
    const [id,,signal]=key.split('/').map(Number)
    return id===group&&signal===group
  }))
}
