import {cents,closeBars,patterns,missing,inYuan,windowAt} from './averages-math.js'

export const fee=6
export const lot=100
/** @typedef {{cash:number,shares:number}} Balance */
/** @typedef {'buy'|'sell'} Side */

/** 一次按当日开盘价成交。现金不够一整份或持股不足就不收钱。
 * @param {Balance} account @param {Side} side @param {number} price @param {number} cost */
export function fillLot(account,side,price,cost) {
  const value=cents(price)*lot
  const paid=cents(cost)
  const buy=side==='buy'
  const shortage=buy?Math.max(0,value+paid-cents(account.cash))/100:Math.max(0,lot-account.shares)
  if (shortage) return {filled:false,side,shortage,price,charge:0,account:{...account}}
  const cash=(cents(account.cash)+(buy?-value:value)-paid)/100
  const shares=account.shares+(buy?lot:-lot)
  return {filled:true,side,shortage:0,price,charge:cost,account:{cash,shares}}
}

const initialFor=buy=>({cash:10000,shares:buy?0:lot})

/** 每份样本都从独立的余额开始。第二张没成，保留第一张之后的现金和持股。
 * @param {{buy:boolean,first:number,second?:number|null,initial?:Balance,cost?:number,act?:boolean}} setup */
export function twoOpens({buy,first,second=null,initial=initialFor(buy),cost=0,act=true}) {
  const open=act?fillLot(initial,buy?'buy':'sell',first,cost):null
  const day1=open?.account??initial
  const close=open?.filled&&second!=null?fillLot(day1,buy?'sell':'buy',second,cost):null
  const day2=close?.account??day1
  const charges=(open?.charge??0)+(close?.charge??0)
  const finished=!!close?.filled
  const status=!act?'不动':!open.filled?'未执行':!close?'等第二张':!finished?'只成交一边':'两张齐了'
  const net=finished?(cents(day2.cash)-cents(initial.cash))/100:null
  const gross=finished?(cents(net)+cents(charges))/100:null
  return {initial,day1,day2,open,close,status,charges,rounds:finished?1:0,gross,net,
    grade:net==null?'未计输赢':net>0?'赢':net<0?'输':'打平'}
}

/** @param {number} number @param {number} route @param {number} cost */
export function ruleSlip(number,route,cost) {
  const example=patterns[number-1]
  const first=example.closes.at(-1)
  const second=route?example.other:example.after
  const ticket=twoOpens({buy:number<=4,first,second,cost})
  return {id:number,amount:ticket.net,first,second,name:example.name,ticket}
}

export function summarize(amounts) {
  const entries=amounts.filter(a=>a!=null)
  const wins=entries.filter(n=>n>0).length
  const losses=entries.filter(n=>n<0).length
  const ties=entries.length-wins-losses
  const total=entries.reduce((sum,n)=>sum+cents(n),0)/100
  return {wins,losses,ties,total}
}

export function bookOfEight(route,charged) {
  const rows=patterns.map(p=>ruleSlip(p.number,route,charged?fee:0))
  return {rows,...summarize(rows.map(r=>r.amount)),charges:rows.reduce((sum,row)=>sum+row.ticket.charges,0)}
}

export const spinning=[51,50,49,48,51,48,51,48,51,48,50]

/** 同一个账户逐日重放，先照昨天的记录成交，再看今天收盘。
 * @param {number} count @param {{charged?:boolean,hold?:boolean,changed?:boolean}} [options] */
export function walk(count,{charged=true,hold=false,changed=false}={}) {
  const prices=(changed?[...spinning.slice(0,9),55,55]:spinning).slice(0,count)
  let account=initialFor(true)
  /** @type {Side|null} */
  let pending=null
  let entry=null
  let charges=0
  const days=closeBars(prices).map((bar,i)=>{
    const day=i+1
    const slip=pending?fillLot(account,pending,bar.open,charged?fee:0):null
    let gross=null
    let net=null
    if (slip?.filled) {
      account=slip.account
      charges+=slip.charge
      if (slip.side==='buy') entry=slip
      else {
        gross=(cents(slip.price)-cents(entry.price))*lot/100
        net=(cents(gross)-cents(slip.charge)-cents(entry.charge))/100
        entry=null
      }
    }
    const number=account.shares?5:1
    const found=missing(prices,day,number)===''
    pending=hold||!found?null:account.shares?'sell':'buy'
    return {day,bar,mean:inYuan(windowAt(prices,3,day)),account,slip,charges,pending,
      number:found?number:null,gross,net}
  })
  const amounts=days.filter(d=>d.net!==null).map(d=>d.net)
  return {days,prices,account,charges,pending:days.at(-1)?.pending??null,rounds:amounts.length,
    ...summarize(amounts)}
}

export function openingBalance(group,limited) {
  if (!limited) return {cash:6000,shares:100}
  return group?{cash:5405,shares:100}:{cash:5406,shares:0}
}

/** 情景只在到达第二天时给出第二个成交价。
 * @param {number} group @param {number} number @param {boolean} limited
 * @param {boolean} act @param {boolean} complete */
export function replay(group,number,limited,act,complete) {
  const buy=number===2
  const example=patterns[number-1]
  const first=example.closes.at(-1)
  const second=complete?(group?(buy?55:49):example.after):null
  const initial=openingBalance(group,limited)
  return twoOpens({buy,first,second,initial,cost:fee,act})
}
