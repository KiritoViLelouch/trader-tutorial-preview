/** 以分为单位四舍五入，仅用于显示。先算完分子再除，避免小数正好在半分时向下舍入。
 * @param {bigint} numerator 以元为单位的分子 @param {bigint} denominator */
function roundedMoney(numerator,denominator) {
  return Number((numerator*100n+denominator/2n)/denominator)/100
}

/** 翻年历。账上余额和抽屉现金分开，下一年只给前者计息。
 * @param {{year?:number, rate?:number, withdraw?:boolean|null}} [sample] */
export function calendar({year=0, rate=10, withdraw=false}={},start=100) {
  if (!Number.isInteger(year) || year<0 || year>3) throw RangeError('年历只能翻到第 0 至 3 年')
  const rows = []
  let balance = BigInt(start)
  let drawer = 0n
  let denominator = 1n
  const value = n => roundedMoney(n,denominator)
  for (let i=1;i<=year;i++) {
    const opening = value(balance)
    const interest = balance*BigInt(rate)
    denominator *= 100n
    balance = balance*100n+(withdraw ? 0n : interest)
    drawer = drawer*100n+(withdraw ? interest : 0n)
    rows.push({year:i,opening,interest:value(interest),ending:value(balance)})
  }
  return {rows,balance:value(balance),drawer:value(drawer),total:value(balance+drawer)}
}

/** 每年先乘 105/100，再乘扣费后保留的比例。分子共用分母，
 * 先相减再四舍五入，不能拿屏幕上两个已舍入的数倒算差额。 */
function feeSeries(equal) {
  const points = []
  let low = 100n
  let high = 100n
  let denominator = 1n
  for (let year=0;year<=20;year++) {
    points.push({
      low:roundedMoney(low,denominator),
      high:roundedMoney(high,denominator),
      gap:roundedMoney(low-high,denominator)
    })
    low *= 105n*998n
    high *= 105n*(equal ? 998n : 985n)
    denominator *= 100n*1000n
  }
  return points
}

const differentFees = feeSeries(false)
const equalFees = feeSeries(true)

export function feeTimeline(equal=false) {
  return equal ? equalFees : differentFees
}

export const monthlyPrices = [[10,5,10],[5,10,20],[10,5,4]]

/** 一笔到账对应一张收据。true 表示这笔留作现金，不在下月补买。
 * @param {{path?:number, held?:boolean[]}} [sample] */
export function paydays({path=0,held=[]}={}) {
  const prices = monthlyPrices[path]
  if (!prices || held.length>prices.length) throw RangeError('只看列出的三条路和三次发薪')
  let shares = 0
  let cash = 0
  const receipts = held.map((keep,i)=>{
    const price = prices[i]
    const bought = keep ? 0 : 20/price
    shares += bought
    cash += keep ? 20 : 0
    return {month:i+1,price,bought,shares,cash,total:shares*price+cash}
  })
  const income = held.length*20
  const total = receipts.at(-1)?.total ?? 0
  const upfront = held.length===3 ? {shares:income/prices[0],total:income/prices[0]*prices[2]} : null
  return {income,receipts,shares,cash,total,upfront}
}

/** 差额为正需卖、为负需买。没有钱时不存在占比。课堂只用能精确到分的目标。 */
export function targetPlan(fund,cash,percent=50) {
  if (fund<0 || cash<0 || percent<0 || percent>100) throw RangeError('金额和比例超出范围')
  const total = fund+cash
  if (!total) return null
  const target = total*percent/100
  return {total,target,sell:fund-target}
}

/** moved 是净卖出金额。加新钱时只增加现金，不把新钱当作上涨。 */
export function splitMoney({opening=70,moved=0,added=false}={}) {
  const start = opening ? 100+(added ? 20 : 0) : 0
  const fund = opening-moved
  const cash = (opening ? 50 : 0)+moved+(added ? 20 : 0)
  const plan = targetPlan(fund,cash)
  return {start,fund,cash,plan}
}

export function moveTen(sample,sell) {
  const {fund,cash} = splitMoney(sample)
  const source = sell ? fund : cash
  if (source<10) return {warning:(sell ? '基金' : '现金')+'只剩 '+source+' 元，凑不够 10 元。这次没有买卖。试试往另一边移 10 元。'}
  return {moved:(sample.moved ?? 0)+(sell ? 10 : -10),warning:''}
}
