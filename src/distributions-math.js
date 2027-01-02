/** 报价以美元传入，价款、股息、扣款全部先换成美分。
 * 比例和每股收益到最终显示时才取两位。没有扣缴说明时不猜税率。 */
const cents=price=>Math.round(price*100)
const dollars=n=>n/100
const known=x=>Number.isFinite(x)&&x>=0
const count=n=>Number.isSafeInteger(n)&&n>=0
export function dividend(shares,each,rate) {
  if(!count(shares)||!known(each))return null
  const gross=shares*cents(each)
  if(!gross)return {gross:0,tax:0,net:0}
  if(!known(rate)||rate>100)return {gross:dollars(gross),tax:null,net:null}
  const tax=Math.round(gross*rate/100)
  return {gross:dollars(gross),tax:dollars(tax),net:dollars(gross-tax)}
}
export const reference=(price,each)=>known(price)&&known(each)&&price>=each?dollars(cents(price)-cents(each)):null
/** 周二买的账户先有股，除息后才记待收，发放后只留现金。周三才买只判断归属。 */
export function calendar(day,quote=null,early=true) {
  const entitled=early&&day>=1
  const pending=entitled&&day===1?1:0
  const cash=entitled&&day===2?1:0
  const price=early?day===0?20:quote:null
  const total=price==null?null:dollars(cents(price)+cents(pending)+cents(cash))
  return {pending,cash,price,total,change:total==null?null:dollars(cents(total)-2000)}
}
export function marketValue(q,price) {
  return count(q)&&known(price)?dollars(q*cents(price)):null
}
export function split(shares,price,factor,quote=null) {
  if(!count(shares)||!known(price)||!count(factor)||factor<1)return null
  const after=shares*factor
  const value=marketValue(shares,price)
  const actual=marketValue(after,quote)
  const delta=actual==null?null:dollars(cents(actual)-cents(value))
  return {shares:after,reference:dollars(cents(price)/factor),value,actual,delta}
}
/** 只接整股例。新公司的报价为空时，原公司的一行仍可核对。 */
export function spin(shares,before,retained,per,quote=null) {
  if(!count(per)||!per||!count(shares)||shares%per||!known(before)||!known(retained))return null
  const newShares=shares/per
  const oldValue=marketValue(shares,retained)
  const newValue=marketValue(newShares,quote)
  const total=newValue==null?null:dollars(cents(oldValue)+cents(newValue))
  return {shares,newShares,oldValue,newValue,total,delta:total==null?null:dollars(cents(total)-shares*cents(before))}
}

/** 买回的股份须已退出在外股数，新发须已交付。期中变动不能用这一份年末股数算全年基本每股收益。 */
export function report(open,bought,issued,profit,personal=4,wholeYear=true) {
  if(![open,bought,issued,personal].every(count)||bought>open-personal)return null
  const outside=open-bought+issued
  if(outside<=0)return null
  return {outside,change:issued-bought,personal,ownership:personal*100/outside,
    eps:wholeYear&&known(profit)?dollars(cents(profit)/outside):null}
}
export function buyback(bought,profit=360,midYear=false) {
  if(!count(bought)||bought>20)return null
  const paid=bought*500
  return {...report(100,bought,0,profit,4,!midYear),cash:dollars(15000-paid),paid:dollars(paid),profit,personalCashChange:0}
}
export const issues=[
  {label:'公司答应以后给 20 股，今天没发',pending:20,issued:0},
  {label:'公司发了 20 股给员工',pending:0,issued:20},
  {label:'公司卖了 40 股新股给投资人',pending:0,issued:40}
]
export function issue(path,profit=360) {
  const {issued,pending}=issues[path]
  return {...report(100,20,issued,profit),issued,pending,profit}
}

export const accounts=[
  {name:'甲',cash:100,q:4,tue:25,wed:24,each:1,factor:2,out:100,bought:20,profit:400},
  {name:'乙',cash:180,q:6,tue:30,wed:28,each:2,factor:4,out:200,bought:50,profit:600}
]
export const rates=[30,10]
/** 只算手边这一步。不传后来选择时，不生成新报价或公司报告。 */
export function receipt(which,early,rate=null,side=null,reissue=null) {
  const a=accounts[which]
  const remaining=a.cash*100-a.q*cents(early?a.tue:a.wed)
  const payment=dividend(early?a.q:0,a.each,early?rate:null)
  const stock=split(a.q,a.wed,a.factor)
  const quote=side===1||side===-1?dollars(cents(stock.reference)+side*100):null
  const value=marketValue(stock.shares,quote)
  const total=value==null||payment.net==null?null:dollars(remaining+cents(payment.net)+cents(value))
  const company=reissue==null?null:report(a.out,a.bought,reissue?a.bought:0,a.profit,stock.shares)
  return {remaining:dollars(remaining),...payment,shares:stock.shares,reference:stock.reference,quote,value,total,company}
}

export function distributionsPassed(routes) {
  const accounts=new Set(),dates=new Set()
  let issued=false
  for(const route of routes) {
    // 周二选税率，周五划掉重复的待收。周三没有这笔股息，跳过两步。
    if(!/^[01]\/(?:0\/[01]\/0|1)\/[01]\/[01]$/.test(route))continue
    const path=route.split('/').map(Number)
    accounts.add(path[0])
    dates.add(path[1])
    issued||=path.at(-1)===1
  }
  return accounts.size===2&&dates.size===2&&issued
}
