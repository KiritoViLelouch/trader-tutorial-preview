import {readAmount} from './tasks.js'

const cents=n=>Math.round(n*100)
const dollars=n=>n/100
const diff=(a,b)=>dollars(cents(a)-cents(b))

/** 美国本土普通申报人。这里的日数从相应期间结束后起算。 */
export const filers=[
  {name:'大型公司，按加速期限交',annual:60,quarter:40},
  {name:'按加速期限交',annual:75,quarter:40},
  {name:'按其他公司的期限交',annual:90,quarter:45}
]
export const week=['周一','周二','周三','周四','周五','周六','周日']
/** 课堂日期没有假日。起点不计，隔天开始，跨周末跳过两格。 */
export function businessDays(start,count) {
  if (start==null) return null
  const days=[]
  let work=0
  for (let offset=1;work<count;offset++) {
    const day=start+offset
    const skip=day%7>=5
    if (!skip) work++
    days.push({date:(day>=7?'下':'')+week[day%7],skip,work,offset})
  }
  return days
}

export function filings(group,yearEnd,periodElapsed,newsElapsed) {
  const category=filers[group]
  const limit=yearEnd?category.annual:category.quarter
  const period=periodElapsed==null?null:{form:yearEnd?'10-K':'10-Q',limit,
    elapsed:periodElapsed,remaining:Math.max(0,limit-periodElapsed)}
  const news=businessDays(0,4)
  const event=newsElapsed==null?null:{form:'8-K',due:news.at(-1).date,
    now:newsElapsed?news[newsElapsed-1].date:week[0],elapsed:newsElapsed,remaining:Math.max(0,4-newsElapsed)}
  return {period,event}
}

export const lines=[
  {label:'这三个月的收入',unit:'百万美元'},
  {label:'这三个月每股赚多少',unit:'美元'},
  {label:'公司估的下季收入，取中间数',unit:'百万美元'}
]
export const scenes=['看大家原先估得较低的情况','看大家原先估得较高的情况','只把公司对下季的估计调低','三个数不变，换一笔盘后成交']
const base=[95,1,110]
const expectations=[base,[105,3,130],base,base]
const later=[54,46,47,49]
export function expected(scene) {
  return expectations[scene].slice()
}

/** 允许 0 和负每股收益。收入非负。位数和精度在封存时一起核对。 */
export function inputNumber(raw,minimum=-Infinity,maximum=Infinity,digits=2) {
  const value=raw.normalize('NFKC').trim()
  const n=readAmount(value)
  if (!Number.isFinite(n)||n<minimum||n>maximum||!Number.isSafeInteger(cents(n))) return null
  if (digits===0&&value.includes('.')||(value.split('.')[1]?.length??0)>digits) return null
  return n
}
export function forecast(raw) {
  const picks=[]
  for (const [i,{label}] of lines.entries()) {
    const n=inputNumber(raw[i]??'',i===1?-Infinity:0)
    if (n==null) return {error:'请补好“'+label+'”。'+(i===1?'可填负数。':'收入不能是负数。')+'最多两位小数。',index:i,values:null}
    picks.push(n)
  }
  return {values:picks,index:-1,error:''}
}
export const midpoint=(a,b)=>(a+b)/2
/** 只交付当前已经打开的那一行。最后一张小票不由差额推演。 */
export function compareLine(scene,row,personal,market,noGuide=false) {
  const estimates=expected(scene)
  const ref=market?estimates[row]:personal[row]
  const range=row!==2||noGuide?null:scene===2?[90,110]:[110,130]
  const actual=row===0?100:row===1?2:range?midpoint(range[0],range[1]):null
  const referenceLabel=market?'公布前大家估的平均数':'你在公布前估的数'
  return {...lines[row],referenceLabel,reference:ref,actual,range,difference:actual==null?null:diff(actual,ref)}
}
export function afterHours(scene) {
  return {reference:50,price:later[scene],difference:diff(later[scene],50)}
}

/** 真实公告只做单位换算和指引上下限。 */
export function outlook(center,percent) {
  return {low:center*(100-percent)/100,high:center*(100+percent)/100}
}
export const sourceRecord={
  released:'2026-02-25',ended:'2026-01-25',quarterMillions:68127,
  gaap:1.76,adjusted:1.62,year:4.90,next:78,percent:2
}
export const billions=millions=>millions/1000

/** 使用没有时区偏移的日历日期，避免夏令时和设备时区改变相隔天数。 */
export function elapsed(from,to) {
  if (!from||!to) return null
  return (Date.parse(to+'T00:00:00Z')-Date.parse(from+'T00:00:00Z'))/86400000
}
export const filing13F={
  record:'2026-06-30',filed:'2026-08-14',read:'2026-08-17',shares:800
}
export function ownership(sold) {
  const {record,filed,read,shares}=filing13F
  return {shares,reportedNow:null,simulation:sold==null?null:sold?0:shares,
    filedAfter:elapsed(record,filed),readAfter:elapsed(record,read)}
}

/** 实际延迟要两枚日期。只给交易日可以算期限，不能替申报人填交表日。 */
export function changeNotice(traded,submitted,award=false) {
  const days=businessDays(traded,2)
  const lateBy=traded==null||submitted==null?null:submitted-traded
  return {days,due:days?.at(-1).date??null,delay:lateBy,shares:award?30+8:30-8}
}

/** 可卖、已卖、估值分开传。以分求和，零股时仓位始终为零。
 * @param {number} held @param {number} ordered @param {boolean} filled
 * @param {number} price @param {number|null} [open] */
export function overnight(held,ordered,filled,price,open=null) {
  if (!Number.isInteger(held)||held<0||held>100||!Number.isInteger(ordered)||ordered<0||ordered>held)
    throw RangeError('请填 0 到持有数量之间的整股')
  const sold=filled?ordered:0
  const shares=held-sold
  const cash=cents(price)*sold
  const original=cents(price)*held
  const position=shares*cents(open??price)
  const total=cash+position
  return {sold,shares,cash:dollars(cash),position:dollars(position),price:open,baseline:dollars(original),
    total:open==null?null:dollars(total),difference:open==null?null:dollars(total-original)}
}

export const cases=[
  {name:'甲',held:4,price:40,needed:145,estimate:80,low:80,high:90,opens:[32,44]},
  {name:'乙',held:6,price:30,needed:154,estimate:90,low:75,high:85,opens:[25,33]}
]
export function tomorrow(group,order,missed,side) {
  const {held,price,needed,opens,estimate,low,high}=cases[group]
  const ordered=[0,2,held][order]
  const report=overnight(held,ordered,!missed,price,side==null?null:opens[side])
  return {...report,ordered,needed,enough:report.total==null?null:report.total>=needed,
    middle:midpoint(low,high),surprise:diff(midpoint(low,high),estimate)}
}

/** 账面减少必须严格大于承受额。找出仍然满足的最高整分价，负数表示跌到零也不会超过。 */
export function lastUnsafe(price,shares,limit) {
  const room=cents(price)*shares-cents(limit)
  return !shares||room<=0?null:dollars(Math.ceil(room/shares)-1)
}

/** 每条通过的路已经各查两种开盘。意向是拿着时不算“卖单未成交”。 */
export function nightPassed(routes) {
  const complete=new Set()
  let unfilled=false
  for (const key of routes) {
    const [path,amount]=key.split('|')
    const parts=path.split('/').map(Number)
    const [group,order,missed,open,direction,side,ok,again]=parts
    if (parts.length!==8||![0,1].includes(group)||![0,1,2].includes(order)||![0,1].includes(missed)||
      open!==0||direction!==group||![0,1].includes(side)||again!==0) continue
    const checked=tomorrow(group,order,missed,side)
    if (!/^\d+$/.test(amount)||Number(amount)>checked.baseline*100||ok!==(checked.enough?0:1)) continue
    complete.add(group)
    if (missed&&order) unfilled=true
  }
  return complete.size===2&&unfilled
}
