import {difference,withPrevious} from './chart-data.js'

const cents=n=>Math.round(n*100)
const yuan=n=>cents(n)/100
const percent=(price,base)=>base>0?Math.round((cents(price)-cents(base))*10000/cents(base))/100:null

/** 课堂公告均为整股、参考价整到分。零碎股及特殊调整不替读者套算。 */
export function splitValue(count,previous,cashPerTen,sharesPerTen,late=false) {
  if (!Number.isSafeInteger(count)||count<=0||![previous,cashPerTen,sharesPerTen].every(n=>Number.isFinite(n)&&n>=0)) return null
  const per=cashPerTen/10,ratio=sharesPerTen/10
  const shares=late?count:count+count*sharesPerTen/10
  const ref=(previous-per)/(1+ratio)
  if (!Number.isInteger(shares)||ref<=0||Math.abs(ref-yuan(ref))>1e-8) return null
  const cash=late?0:yuan(count*per)
  const stock=yuan(shares*ref)
  return {per,ratio,shares,ref:yuan(ref),cash,stock,total:yuan(stock+cash)}
}
export function entitlement(plan,late=false) {
  return splitValue(100,21,plan===1?0:10,plan===0?0:2.5,late)
}

/** 题设取得日固定。按自然月和年，与交割日前一天比较，不数交易日。 */
const purchase='2025-03-10'
const dates=['2025-04-10','2025-04-11','2026-03-10','2026-03-11']
export const dividendTax=(base,portion)=>Math.round(cents(base)*portion/5)/100
export function cashTax(base,settled,acquired=purchase) {
  if (acquired!==purchase||!Number.isFinite(base)||base<0||!/^\d{4}-\d{2}-\d{2}$/.test(settled)||settled<=acquired) return null
  const day=Date.parse(settled+'T00:00:00Z')
  if (!Number.isFinite(day)||new Date(day).toISOString().slice(0,10)!==settled) return null
  const last=new Date(day-86400000).toISOString().slice(0,10)
  const portion=last<'2025-04-10'?1:last<'2026-03-10'?.5:0
  const tax=dividendTax(base,portion)
  return {settled,last,base,portion,tax,net:difference(base,tax)}
}
export function taxSlip(i) {
  // 红股按面额计入红利，不把它换算成手里的现金。
  if(i===4) return {settled:'',last:'',base:20,portion:.5,tax:dividendTax(20,.5),net:null}
  return cashTax(100,dates[i])
}

const bar=(open,high,low,close,lots)=>({open,high,low,close,volume:lots*100})
function tape(start,rows) {
  return withPrevious(rows.map((row,i)=>({...row,label:'第 '+(i+1)+' 天'})),start)
}
// 仅除权息首日的前收栏用参考价，往后仍用各自前一日的收盘。
function exDateTape(ref,rows) {
  const bars=tape(ref,rows)
  bars[0].previousIsReference=true
  return bars
}
const first=bar(16,17.5,16,17,12)
const continuations=[
  [bar(17,18.5,17,18.5,13),bar(18.5,20,18,20,14),bar(20,21,20,21,15)],
  [bar(17,17,16,16,13),bar(16,16,15,15,14),bar(15,16,15,15,15)]]
export function fillBars(tail=-1) {
  return exDateTape(16,[first,...continuations[tail]??[]])
}
/** @param {import('./chart-data.js').Day} day */
export function fillValue(day,sold=false) {
  const {shares,cash}=entitlement(2)
  const gross=yuan(day.close*shares+cash-2100)
  const tax=sold?dividendTax(cash+(shares-100)*1,.5):0
  const fee=sold?5:0
  return {percent:percent(day.close,day.previous),gap:difference(21,day.close),gross,tax,fee,
    net:yuan(gross-tax-fee),full:day.close>=21}
}

export function evidenceBars(shape,small=false,tail=-1) {
  const lots=small?4:20
  const today=shape?bar(24,24.6,22,24.5,lots):bar(24,26,23.9,24.5,lots)
  const next=[bar(24.5,25.5,24,25,10),bar(24.5,25,23,23.5,10)][tail]
  return tape(24,next?[today,next]:[today])
}
export function testClaim(volume,doc) {
  const a=volume>=500&&doc!==0
  const b=volume>=100&&doc!==1
  return {a,b,count:Number(a)+Number(b)}
}

const plunges=[bar(19,19,18,18,16),bar(16.2,16.2,16.2,16.2,2)]
const bounce=bar(17,17.82,17,17.82,15)
const closing=[
  [bar(18,19.5,18,19,12),bar(19,20,19,20,15)],
  [bar(17,17,16.1,16.5,12),bar(16,16,15,15,15)]]
export function reboundBars(tail=-1) {
  return tape(20,tail===-1?plunges:[...plunges,bounce,...closing[tail]??[]])
}
export function reboundTicket(reorder,tail=-2,receipt=true) {
  if(!receipt) return {shares:null,cash:null,total:null}
  const sold=reorder&&tail!==-1
  const shares=sold?0:100,cash=sold?100*bounce.open:0
  return {shares,cash,total:yuan(cash+shares*reboundBars(tail).at(-1).close)}
}

/** 章末独立试算。先选择一栏，才看另一栏。结算有且只有一张卖出回单。 */
const sets=[
  [bar(20,21,19,20,4),bar(20,22,20,22,8)],
  [bar(21,22,20,20,9),bar(20,20,18,18,8)]]
export function payoutCase(group,source) {
  const per=group?1:2,volume=sets[group][0].volume
  return {per,ref:22-per,volume,excluded:source===1&&volume<500}
}
export function payoutSale(group,day) {
  const {ref,per}=payoutCase(group,0)
  const bars=exDateTape(ref,sets[group].slice(0,day+1))
  const price=bars.at(-1).close,delta=difference(price,ref)
  const dividend=100*per,tax=dividendTax(dividend,.5)
  const fee=4,balance=yuan(price*100+dividend-tax-fee)
  return {price,bars,delta,comparison:1-Math.sign(delta),dividend,tax,fee,balance}
}
/** @param {string[]} routes */
export function payoutPending(routes) {
  const groups=new Set()
  for(const key of routes) {
    if (!/^[01](?:\/[01]){3}\/[012]\/0$/.test(key)) continue
    const [group,source,verdict,day,answer]=key.split('/').map(Number)
    if (payoutCase(group,source).excluded===(verdict===0)&&payoutSale(group,day).comparison===answer) groups.add(group)
  }
  return ['甲组','乙组'].filter((_,i)=>!groups.has(i))
}
export const payoutPassed=routes=>payoutPending(routes).length===0
