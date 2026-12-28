/** 普通可融资股票、独立空户。教学条件只覆盖本章给的报价、整数股和比例。
 * 先用原数比较要求，不拿显示到两位的比例作判断。 */
const principal=3000
const startPrice=30
const lots=[1,2,3]
const dollars=n=>Math.sign(n)*Math.round((Math.abs(n)+Number.EPSILON)*100)/100

/** @param {number} value @param {number} debt @param {number} rate */
export function maintenance(value,debt,rate) {
  const equity=value-debt
  const required=value*rate/100
  return {equity,required,gap:Math.max(0,required-equity)}
}

/** 三倍是压力试算，只在纸面上固定股数，不用这里的结果放行新买单。
 * @param {number} m @param {number} price @param {number} rate @param {number} interest */
export function longRow(m,price,rate=25,interest=0) {
  const shares=m*principal/startPrice
  const value=price*shares
  const debt=shares*startPrice-principal+interest
  const account=maintenance(value,debt,rate)
  return {m,shares,price,value,debt,...account,change:account.equity-principal,
    current:account.equity>0?value/account.equity:null}
}

/** @param {number} value @param {number} cash
 * @param {'loan'|'cash'|'old'} mode @param {number} house */
export function newOrder(value,cash,mode='loan',house=50) {
  const borrowMinimum=Math.max(2000,value*Math.max(50,house)/100)
  // minimum 是可在两种付款方式里选时最少自备多少。指定借款时另核净值。
  const minimum=Math.min(value,borrowMinimum)
  const required=mode==='old'?0:mode==='cash'?value:borrowMinimum
  const gap=Math.max(0,required-cash)
  const paid=mode==='cash'&&!gap
  return {minimum,required,gap,allowed:gap===0,rest:paid?cash-value:mode==='old'?cash:null,debt:paid?0:null}
}

export const interestCost=()=>principal*6*10/(100*360)
const falling=[30,27,26,21,20,19,24,33]
const paths=[falling,falling,[30,27,30,33]]

/** 收到回单才停止该行。其他行继续按各自的持股数走。未处理的缺口会阻止跳到后面的报价。
 * @param {number} branch @param {number} day @param {number[]} sold */
export function marginPath(branch,day,sold=[]) {
  const path=paths[branch]
  if(!path||!Number.isInteger(day)||day<0) throw RangeError('请选择一段报价和观察日')
  const rate=branch===1?30:25
  const prices=[]
  const receipts=new Map()
  const pending=[]
  for (const price of path.slice(0,day+1)) {
    prices.push(price)
    for(const m of lots) {
      if(receipts.has(m)) continue
      const row=longRow(m,price,rate)
      if(row.gap<=0) continue
      if(sold.includes(m)) receipts.set(m,{...row,stopped:prices.length-1})
      else pending.push(m)
    }
    if(pending.length) break
  }
  const price=prices.at(-1)
  const rows=lots.map(m=>{
    const receipt=receipts.get(m)
    if(!receipt) return {...longRow(m,price,rate),sold:false,cash:0,sale:null,stopped:null}
    const cash=receipt.equity
    return {m,shares:0,price,value:0,debt:0,equity:cash,change:cash-principal,current:null,
      required:0,gap:0,sold:true,cash,sale:receipt.price,stopped:receipt.stopped}
  })
  return {price,prices,rows,rate,pending,last:prices.length===path.length&&!pending.length}
}

/** 只抽出借股那笔的净变化。卖款只收一次，回补后不再随价格重新记账。
 * @param {number} price @param {number} fee @param {number} shares @param {number} start */
export function cover(price,fee=0,shares=10,start=40) {
  const cost=dollars(shares*price)
  const proceeds=dollars(shares*start)
  const gross=dollars(proceeds-cost)
  return {price,shares,cost,proceeds,gross,fee,net:dollars(gross-fee)}
}

/** @param {number} price */
export function shortPer(price) {
  const base=price>=5?5:2.5
  const percent=price>=5?30:100
  const proportional=price*percent/100
  return {base,percent,proportional,per:Math.max(base,proportional)}
}

/** @param {number} price @param {number} shares */
export function openShort(price=50,shares=100) {
  const proceeds=price*shares
  const total=proceeds*1.5
  const extra=Math.max(total-proceeds,2000,shortPer(price).per*shares)
  return {proceeds,total,extra,cash:proceeds+extra}
}

/** @param {number} price @param {number} shares @param {number} cash */
export function shortBalance(price,shares=100,cash=7500) {
  const value=shares*price
  const equity=cash-value
  const rule=shortPer(price)
  const required=shares*rule.per
  return {price,shares,cash,value,equity,required,gap:Math.max(0,required-equity),...rule}
}

const fundPaths=[[100,80,100],[100,110,121],[100,100,100]]
/** 从一个结算日的末额出发，不拿两日合并的涨跌幅替代任一天。
 * @param {number[]} path @param {number} m @param {number} day */
export function resetPage(path,m,day) {
  if (![1,2].includes(day)||day>=path.length||![2,-1].includes(m)) throw RangeError('只用题给的当日点位和倍数')
  const from=path[day-1],to=path[day]
  const start=day===1?100:resetPage(path,m,1).end
  const indexRate=(to-from)*100/from
  const rate=indexRate*m
  if(!(rate>-100)) throw RangeError('这道演算只用结算因子为正的路径')
  const end=dollars(start*(100+rate)/100)
  const wrong=day===2?dollars(100*(1+m*(to-path[0])/path[0])):null
  return {start,end,from,to,indexRate,rate,wrong}
}

/** @param {number} branch @param {number} m @param {number} day */
export const fundPage=(branch,m,day)=>resetPage(fundPaths[branch],m,day)

const cases=[[30,22,24,34],[30,22,18,26]]

/** 第一格只给成交与否。第二格给检查前的余额和要求，读者选择后再转款、查缺口、按题设卖出。
 * @param {number} group @param {number} order @param {number} contract
 * @param {number|null} payment 还没选时传 null @param {number} day */
export function leverageCase(group,order,contract,payment=null,day=3) {
  const rate=contract?35:25
  const requested=100*(order+1)
  const cost=requested*startPrice
  const approved=newOrder(cost,principal).minimum<=principal
  let shares=approved?requested:0
  let cash=approved?0:principal
  let debt=approved?cost-principal:0
  let outside=200
  /** @type {number|null} */
  let sale=null
  const prices=cases[group].slice(0,Math.min(payment===null?1:3,day)+1)
  const ledger=prices.map((price,index)=>{
    const transfer=index===1&&payment===1&&debt>0?outside:0
    debt-=transfer
    outside-=transfer
    const value=shares*price
    const before=maintenance(value+cash,debt,shares?rate:0)
    const sold=payment!==null&&before.gap>0
    if (sold) {
      sale=price
      cash=before.equity
      shares=0
      debt=0
    }
    const equity=shares*price+cash-debt
    return {price,shares,debt,cash,equity,outside,sale,total:equity+outside,transfer,sold,
      required:before.required,gap:before.gap}
  })
  const current=ledger.at(-1)
  return {...current,ledger,rate,approved,direction:current.total>3200?0:current.total<3200?1:2}
}

/** 每条已核路线的最后一题还要判断补钱的作用。两组都要独立核过，按总额方向验票。
 * @param {string[]} routes */
export function leveragePassed(routes) {
  const groups=new Set()
  for(const route of routes) {
    if(!/^[01]\/[012]\/[01]\/[01]\/[012]$/.test(route)) continue
    const [group,order,contract,payment,direction]=route.split('/').map(Number)
    if(leverageCase(group,order,contract,payment).direction===direction) groups.add(group)
  }
  return groups.size===2
}
