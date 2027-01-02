// 单价和余额对外按元，比较两道合同线时用分的整数乘积。
const fen=n=>Math.round(n*100)

export function ownFunds(borrow,price,initial=4000) {
  const shares=(initial+borrow)/10
  const value=fen(price)*shares/100
  const net=(fen(value)-fen(borrow))/100
  return {shares,value,debt:borrow,net,rate:initial>0?100*(net-initial)/initial:null}
}

export const creditMean=last=>(19*49+last)/20
export const marginRequired=(value,percent)=>Math.ceil(fen(value)*percent/100)/100
export const loanInterest=(principal,days)=>Math.round(fen(principal)*days/10000)/100

/** 通知后只补现金，原债务没变。按目标差额向上取到整分。 */
export function topUp(assets,debt,target) {
  return Math.max(0,Math.ceil((fen(debt)*target-fen(assets)*100)/100))/100
}

/** @param {number} assets @param {number} debt @param {number|null} line */
export function cover(assets,debt,line) {
  const ratio=debt>0?fen(assets)*100/fen(debt):null
  if (ratio===null||line==null) return {ratio,triggered:null,target:null,required:null}
  const triggered=fen(assets)*100<line*fen(debt)
  const target=triggered?line+10:null
  return {ratio,triggered,target,required:triggered?topUp(assets,debt,target):0}
}

/** 沪市通常主板的模拟合同。只把截至当日的价格送去绘图。 */
const firstWeek=[10,9,8.2,7.5,7,6.5,6]
const rebound=[6.6,7.2,7.9,8.6,9.4,10.2]
const falling=[5.5,5,4.8,4.6,4.4,4.2]
const limitPrices=[8,7.2,6.48,5.83,5.25]

/** 两段行情共用一份回单生成过程。没有成交时债和股票都留下。 */
function liquidation(prices,volumes,principal,quantity,line,disposeDay=null) {
  const rows=[]
  let noticeDay=null,soldDay=null
  let shares=quantity,cash=0
  for(const [day,price] of prices.entries()){
    const before=soldDay===null?principal+loanInterest(principal,day):0
    const market=fen(price)*shares/100
    const balance=cover(market,before,line)
    const notice=noticeDay===null&&balance.triggered===true
    if (notice) noticeDay=day
    const due=noticeDay!==null&&day===noticeDay+1
    const required=notice||due?topUp(market,before,line+10):0
    if (due&&required>0) disposeDay=day+1
    const sold=day===disposeDay
    const proceeds=sold?market:0
    const paid=Math.min(proceeds,before)
    if (sold) {
      soldDay=day
      shares=0
      cash=(fen(proceeds)-fen(paid))/100
    }
    const debt=(fen(before)-fen(paid))/100
    const value=fen(price)*shares/100
    const net=(fen(cash)+fen(value)-fen(debt))/100
    rows.push({day,price,volume:volumes?.[day]??50,shares,cash,debt,before,value,net,ratio:sold?null:balance.ratio,
      required,notice,due,sold,paid,proceeds})
  }
  return {rows,noticeDay,soldDay}
}

export function creditTrack(borrow,line,down,day) {
  const prices=firstWeek.concat(down?falling:rebound).slice(0,day+1)
  return liquidation(prices,null,borrow,(4000+borrow)/10,line)
}

export function limitSale(early,day) {
  const saleDay=early?1:4
  return liquidation(limitPrices.slice(0,Math.min(saleDay,day)+1),[0,early?18:2,3,1,18],5000,900,null,saleDay)
}

export function shortReturn(price) {
  if(price==null) return {cost:null,diff:null,owed:100}
  const cost=fen(price)
  return {cost,diff:1000-cost-2,owed:0}
}

export const etfAssets=borrowed=>32+20-borrowed
export function indexAssets(third) {
  const days=[52,51,third,51,52]
  const minimum=Math.min(...days)
  return {days,minimum,mean:days.reduce((sum,n)=>sum+n,0)/days.length,met:minimum>=50}
}

export const deposits=[0,250,500,650]
/** 账户外的钱同样属于自己，补进去不产生收入。
 * 第一日只通知一次，第二日仍按目标复核。 */
export function creditCase(group,line,depositIndex) {
  const closes=group?[7.60,6.90,7.20,7]:[7.60,6.90,7.50,8.20]
  const open=group?7.50:7.60
  const shares=800
  const estimate=group?7.21:7.51
  const debt=day=>4000+loanInterest(4000,day)
  const alert=cover(shares*closes[1],debt(1),line)
  const estimatedAssets=fen(estimate)*shares/100
  const estimated=topUp(estimatedAssets,debt(2),line+10)
  const deposited=depositIndex===deposits.length?estimated:deposits[depositIndex]
  const assets=fen(closes[2])*shares/100
  const required=topUp(assets,debt(2),line+10)
  const gap=Math.max(0,fen(required)-fen(deposited))/100
  const sold=gap>0
  const price=sold?open:closes[3]
  const net=(fen(price)*shares+fen(deposited)-fen(debt(3)))/100
  const outside=(65000-fen(deposited))/100
  return {closes,open,alert,estimate,estimatedAssets,estimated,assets,gap,principal:4000,dueDebt:debt(2),lastDebt:debt(3),required,deposited,
    sold,price,shares:sold?0:shares,net,outside,total:(fen(net)+fen(outside))/100}
}

/** 两组各核对一条路。核对题还要分辨保不住的仓位和保住后反而更少的例子。 */
export function creditPassed(routes) {
  // 旧版直接给收盘价。新版第三步的 0 表示已揭收盘，第五档是按估价补足。
  const keys=routes.filter(key=>/^[01]\/[01]\/[0-3]\/[01]\/1$/.test(key)||
    (/^[01]\/[01]\/[0-4]\/0\/[01]\/1$/.test(key)&&!key.startsWith('0/0/4/')))
  return [0,1].every(group=>keys.some(key=>key.startsWith(group+'/')))
}
