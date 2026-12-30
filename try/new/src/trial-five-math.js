// 日期只表示市场当地的年月日。用 UTC 算相隔的日数，避开夏令时。
const day = 86400000
const iso = ms => new Date(ms).toISOString().slice(0,10)

export function dateNumber(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(date) ||
      !Number.isFinite(Date.parse(date)) || iso(Date.parse(date)) !== date) throw Error('请核对日期。')
  return Date.parse(date)
}

export function plusDays(date,n) {
  return iso(dateNumber(date)+n*day)
}

export function anniversary(start,months) {
  const date = new Date(dateNumber(start))
  const y = date.getUTCFullYear(), m = date.getUTCMonth()+months
  const last = new Date(Date.UTC(y,m+1,0)).getUTCDate()
  return iso(Date.UTC(y,m,Math.min(date.getUTCDate(),last)))
}

export function calendar(start) {
  return [1,2,3].map(n=>{
    const date = anniversary(start,n)
    const days = (dateNumber(date)-dateNumber(start))/day
    const week = Math.ceil(days/7)
    return {date,days,week,review:plusDays(start,week*7)}
  })
}

// 小数按原字符串读，先相乘，最后一次舍入。账本持久化只用安全整数分。
export function decimal(value,places=8) {
  if (typeof value !== 'string' && typeof value !== 'number') throw Error('请输入非负数。')
  const s = String(value).trim()
  if (!/^\d{1,12}(?:\.\d+)?$/.test(s) || (s.split('.')[1]?.length || 0)>places)
    throw Error('请填非负数，最多 '+places+' 位小数。')
  const [whole,fraction=''] = s.split('.')
  return {n:BigInt(whole+fraction),d:10n**BigInt(fraction.length)}
}

export function safe(n) {
  const x = Number(n)
  if (!Number.isSafeInteger(x) || x<0) throw Error('金额或数量超出可记录范围，请核对。')
  return x
}

export function valueCents(price,qty=1) {
  const {n,d} = decimal(price)
  return safe((n*100n*BigInt(safe(qty))+d/2n)/d)
}

export function lots(cashCents,feeCents,price,lot) {
  const {n,d} = decimal(price)
  if (n===0n || !safe(lot)) throw Error('价格和每批数量须大于零。')
  const available = BigInt(Math.max(0,cashCents-feeCents))
  return safe(available*d/(100n*n*BigInt(lot))*BigInt(lot))
}

export function demoBuy(price,tradable=true,cap=4006,cash=10002) {
  const qty = tradable && price>0 && price<=20 && valueCents(price,200)+600<=valueCents(Math.min(cap,cash)) ? 200 : 0
  const cost = qty ? (valueCents(price,qty)+600)/100 : 0
  return {qty,cash:(valueCents(cash)-valueCents(cost))/100,cost,loss:4006-(200*18-6)}
}

export function fund(cash,price,fee,lot=100) {
  const qty = lots(valueCents(cash),valueCents(fee),price,lot)
  return {qty,cash:(valueCents(cash)-valueCents(price,qty)-(qty?valueCents(fee):0))/100}
}

const pct = (n,d)=>d?Math.round(n*10000/d)/100:0

export function replay(same=false) {
  const stock = [20,20,20.5,20,21,20,19.5,19,18,19,18,20,21]
  const prices = [10,10.1,10,10.2,10.1,10,9.9,9.7,9.6,9.8,10,10.2,10.3]
  const initial = 10002
  const base = fund(initial,prices[0],2)
  let cash=initial, qty=0, exit=false, last=initial
  return prices.map((basePrice,i)=>{
    const price = same?basePrice:stock[i]
    const previous = same?prices[i-1]:stock[i-1]
    const dividend = !same && i===5 ? qty*.1 : 0
    const trade = !i ? (same?base.qty:demoBuy(price).qty) : exit ? -qty : 0
    const fee = trade ? (same?2:6) : 0
    const change = i ? valueCents(price,qty)-valueCents(previous,qty) : 0
    const rebuilt = last+(change/100)+dividend-fee
    const unsettled = trade<0 ? -trade*price-fee : 0
    cash += dividend-trade*price-fee
    qty += trade
    exit = !same && qty>0 && price<=18
    const total = cash+valueCents(price,qty)/100
    if (total!==rebuilt) throw Error('示范前后账不一致。')
    last = total
    const benchmark = base.cash+valueCents(basePrice,base.qty)/100
    return {week:i+1,price,basePrice,cash,qty,total,benchmark,diff:total-benchmark,
      rate:pct(total-initial,initial),baseRate:pct(benchmark-initial,initial),fee,dividend,
      action:trade>0?'买入':trade<0?'卖出':qty?'持有':'等待',unsettled}
  })
}

export function demoFile() {
  return JSON.stringify({kind:'demo',version:1,rows:replay().slice(0,5)})
}

export function readDemo(raw) {
  let data
  try { data=JSON.parse(raw) }
  catch { throw Error('副本损坏，保留原账。') }
  if (data?.kind!=='demo'||data.version!==1||!Array.isArray(data.rows)||data.rows.length!==5)
    throw Error('请选择这一版五周示范档。')
  const rows = replay().slice(0,5)
  rows.forEach((row,i)=>{
    if (JSON.stringify(row)!==JSON.stringify(data.rows[i])) throw Error('第 '+(i+1)+' 行重算不符。')
  })
  return rows
}

export function coins(round=1,reverse=false) {
  const series = round===1 ? ['+++++++++----','+-+-+-+-+-+-+','--------+++++'] :
    round===2 ? ['-+-+-+-+----+','++--++--++---','+++--++++--++'] :
    Array.from({length:3},()=>Array.from({length:13},()=>Math.random()<.5?'+':'-').join(''))
  return series.map((path,i)=>{
    const signs = [...path].map(s=>s==='+'?1:-1)
    if (reverse && !i) signs.reverse()
    const values=[1000]
    for (const sign of signs) values.push(values.at(-1)+sign*20)
    return {signs,values,heads:signs.filter(s=>s>0).length,end:values.at(-1),
      high:Math.max(...values),low:Math.min(...values)}
  })
}

export function drawdown(high,value,percent) {
  const h=valueCents(high), v=valueCents(value)
  const r=decimal(percent)
  const limit=BigInt(h)*(100n*r.d-r.n)
  return {line:Number(limit/(100n*r.d))/100,stopped:BigInt(v)*100n*r.d<=limit}
}

/** 把月账复核绑定到本人账本、结算周和更正版本。
 * @param {import('./trial-records.js').Ledger} [ledger] */
export function monthReview(ledger) {
  const end = ledger?.details.rows.findLast(row=>row.month)
  const period = end ?
    [ledger.id,end.week,ledger.details.corrections.length,end.own.totalCents,end.base.totalCents].join('/') : ''
  return {end,period}
}

/** @param {import('./trial-records.js').Ledger | undefined} ledger */
export function audit(ledger) {
  const rows = ledger?.details?.rows ?? []
  const months = ledger?.months ?? 0
  const start = months>3 ? rows.findIndex(r=>r.month===months-3)+1 : 0
  const end = months ? rows.findIndex(r=>r.month===months)+1 : rows.length
  const practice = rows.slice(start,months>=3?end:rows.length).filter(r=>r.status!=='休市')
  const weeks = practice.length
  const missed = practice.filter(r=>!r.kept).map(r=>r.week)
  const kept = weeks-missed.length
  const attended = practice.filter(r=>r.status==='按时').length
  const stopped = rows.filter(r=>r.stopped).map(r=>r.week)
  const major = rows.filter(r=>r.major).map(r=>r.week)
  const pending = ledger?.details?.pending ?? []
  const enoughMonths = months>=3
  const enoughWeeks = weeks>=12
  const enoughExecution = kept*10>=weeks*9
  const ok = enoughMonths && enoughWeeks && enoughExecution && !pending.length &&
    !major.length && (!ledger?.paused || ledger.paused==='已结束') && !stopped.length
  return {weeks,months,attended,attendance:pct(attended,weeks),kept,missed,major,stopped,pending,rate:pct(kept,weeks),enoughMonths,enoughWeeks,enoughExecution,ok}
}

// 在整批数量上用二分查找最大可行档位，费用固定，只对非零数量收取。
export function budget({L,r,B,C,D,price,fee,lot,wanted,lossPerShare,lossLimit,exitFee,stopped}) {
  const none = {amount:0,qty:0,cost:0,loss:0}
  try {
    const portion = decimal(r), capital = decimal(L)
    if (portion.n>100n*portion.d) return none
    const floor = x=>{const {n,d}=decimal(x);return safe(n*100n/d)}
    const amount = Math.min(safe(capital.n*portion.n/(capital.d*portion.d)),floor(B),floor(C),floor(D))
    const empty = {...none,amount:amount/100}
    if (stopped || !amount || !price || !safe(lot) || !safe(wanted)) return empty
    if (!decimal(price).n || !valueCents(price,lot)) return empty
    const costs = qty=>valueCents(price,qty)+valueCents(fee)
    const losses = qty=>valueCents(lossPerShare,qty)+valueCents(fee)+valueCents(exitFee)
    const maxLoss = floor(lossLimit)
    let low=0,high=Math.floor(wanted/lot)
    while (low<high) {
      const mid = low+Math.ceil((high-low)/2)
      if (costs(mid*lot)<=amount && losses(mid*lot)<=maxLoss) low=mid
      else high=mid-1
    }
    const qty=low*lot
    return qty ? {amount:amount/100,qty,cost:costs(qty)/100,loss:losses(qty)/100} : empty
  } catch { return none }
}

export function story(person,forged,hidden) {
  const price = person==='甲'?10:11
  const qty = price<=10 ? 100 : 0
  const cash = 2002-qty*price-(qty?2:0)
  const total = cash+qty*price
  const count = (person==='甲'?11:10)+Number(!forged&&!hidden)
  return {cash,qty,total,diff:total-2050,count,eligible:!forged&&!hidden&&count*10>=13*9}
}
