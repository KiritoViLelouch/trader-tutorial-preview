import {dateNumber,plusDays,anniversary,decimal,valueCents,lots,safe} from './trial-five-math.js'

/**
 * @typedef {import('./trial-records.js').Ledger} Ledger
 * @typedef {import('./trial-records.js').Market} Market
 * @typedef {{start:string,symbol:string,kind:string,base:string,capital:string,lot:string,baseLot:string,
 *   buyFee:string,sellFee:string,baseFee:string,tax:string,stop:string}} Config
 * @typedef {{action:string,reason:string,evidenceDate:string,qty:string,price:string,cap:string,exitPrice:string,
 *   lossLimit:string,fullLimit:string,exit:string,unfilled:string,review:string,borrowed:boolean}} Order
 * @typedef {{date:string,price:string,source:string,kind:string,checkDate:string,checkPrice:string,checkKind:string,
 *   status:string,copiedAt?:string,split?:string,earned?:string,paid?:string,event?:string,cleared?:boolean}} Quote
 * @typedef {{closed:boolean,notice?:string,own:Quote,base:Quote,verified:boolean,followed:boolean,actual:string,
 *   reason:string,major?:string,month?:Record<string,string>}} Review
 * @typedef {{cashCents:number,unsettledCents:number,receivableCents:number,qty:number,price:string,priceDate:string,
 *   feeCents:number,trade:number,totalCents:number,reason:string}} Receipt
 */

const zones = {A:'Asia/Shanghai',U:'America/New_York'}
const now = ()=>new Date().toISOString()
function requireThat(ok,why) {
  if (!ok) throw Error(why)
}
function text(value,name) {
  requireThat(typeof value==='string' && value.trim().length && value.length<=2000,'请核对'+name+'，不能为空或过长。')
}
function money(value) {
  decimal(value,2)
  return valueCents(value)
}
function quantity(s) {
  requireThat(/^\d{1,12}$/.test(String(s)),'数量须为非负整数。')
  return safe(Number(s))
}
function clock(market,at) {
  requireThat(market==='A'||market==='U','市场不符。')
  const time = new Date(at)
  requireThat(Number.isFinite(+time) && time.toISOString()===at,'记录时间无效。')
  const parts = new Intl.DateTimeFormat('en-CA',{timeZone:zones[market],year:'numeric',
    month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'}).formatToParts(time)
  const get = key=>parts.find(p=>p.type===key).value
  return {date:[get('year'),get('month'),get('day')].join('-'),closed:Number(get('hour'))>=(market==='A'?15:16)}
}

export function today(market) {
  return clock(market,now()).date
}

/** @param {Market} market @param {Config} config @returns {Ledger} */
export function create(market,config) {
  const {start,symbol,kind,base,capital,lot,baseLot,buyFee,sellFee,baseFee,tax,stop} = config
  requireThat(market==='A'||market==='U','市场不符。')
  requireThat(new Date(dateNumber(start)).getUTCDay()===5,'起始日请选择当地的周五。')
  text(symbol,'跟踪代码')
  text(base,'基准代码')
  text(tax,'费用和税的假设')
  requireThat(['stock','fund'].includes(kind),'先选普通股票或宽基。')
  requireThat(quantity(lot)>0 && quantity(baseLot)>0,'每批数量须大于零。')
  requireThat(market!=='A'||kind!=='stock'||Number(lot)%100===0,'本练习的主板股票按百股买入。')
  ;[buyFee,sellFee,baseFee].forEach(money)
  if (sameSymbol(config)) {
    requireThat(kind==='fund' && Number(lot)===Number(baseLot) && money(buyFee)===money(baseFee),
      '同一只宽基请核对品种、每批份数和买费。')
  }
  decimal(stop,4)
  requireThat(Number(stop)>0 && Number(stop)<=100,'停新增的回撤比例须大于 0 且不超过 100%。')
  const balance = money(capital)
  return {version:1,id:crypto.randomUUID(),market,currency:market==='A'?'CNY':'USD',
    zone:market==='A'?'Asia/Shanghai':'America/New_York',start,asOf:start,weeks:0,months:0,exceptions:[],
    paused:'',balanceCents:balance,benchmarkCents:balance,
    details:{config:structuredClone(config),orders:[],rows:[],corrections:[],pauses:[]}}
}

function sameSymbol(config) {
  return config.symbol.trim().toUpperCase()===config.base.trim().toUpperCase()
}

/** @param {Ledger} ledger */
export function schedule(ledger,week=ledger.weeks+1,at=now()) {
  const {date:local,closed} = clock(ledger.market,at)
  const date = plusDays(ledger.start,week*7)
  const prior = plusDays(date,-7)
  const due = local>date || local===date && closed
  const late = local>date
  const gaps = late ? Math.ceil((dateNumber(local)-dateNumber(date))/604800000) : 0
  const order = ledger.details.orders.findLast(o=>o.week===week) ?? null
  // 周检锚定周五。首单若周末才签，三个日历月从真正签字的当地日期算。
  const first = ledger.details.orders[0]
  const signed = first?.week===1 ? clock(ledger.market,first.signedAt).date : ledger.start
  let months = 0
  while (anniversary(signed,months+1)<=date) months++
  const canSign = !ledger.paused && (local===prior && closed || local>prior && local<=plusDays(prior,2))
  return {week,date,due,late,gaps,months,signed,order,canSign,nextDate:due?plusDays(date,7):date,finished:months>=3}
}

function priceOf(value) {
  const {n} = decimal(value)
  requireThat(n>0n,'价格须大于零，请回原行核对。')
  return String(value).trim()
}

/** @param {Ledger} ledger @param {Order} order */
export function sign(ledger,order,at=now()) {
  const {week,date,canSign} = schedule(ledger,ledger.weeks+1,at)
  requireThat(canSign,'在当地周五收盘后至周日签下周单。先补齐前账并解除暂停。')
  requireThat(!ledger.details.pending?.length,'更正影响了后续月结，先回到待核的周账重核。')
  requireThat(order.review===date,'只能签下周五 '+date+' 的单。')
  dateNumber(order.evidenceDate)
  requireThat(order.evidenceDate<=clock(ledger.market,at).date,'依据日期不能在签字之后。')
  text(order.reason,'理由')
  text(order.exit,'退出或再看条件')
  text(order.unfilled,'未成的处理')
  requireThat(!order.borrowed,'不能借款。')
  const {action,qty,cap,fullLimit,lossLimit,price,exitPrice} = order
  requireThat(['buy','sell','hold','wait'].includes(action),'请选择买、卖、持有或等。')
  const {config,rows,orders} = ledger.details
  const last = rows.at(-1)
  const q = quantity(qty)
  const costLimit = money(cap), full = money(fullLimit), loss = money(lossLimit)
  let lossCents = 0
  if (action==='buy') {
    requireThat(!rows.some(r=>r.stopped||r.major),'已触停手线或有重大破例。先停新增，查明原因后另开一本重练。')
    requireThat(q>0 && q%Number(config.lot)===0,'请按整批填买入数量。')
    const cost = safe(valueCents(priceOf(price),q)+money(config.buyFee))
    const available = ledger.weeks ? last.own.cashCents-last.own.unsettledCents : money(config.capital)
    requireThat(cost>0 && valueCents(price,q)>0,'买入价款须至少有一分。')
    requireThat(cost<=available,'已交收的现金不够，不能借钱或动用待收款。')
    requireThat(cost<=costLimit && cost<=full,'最高价含费支出超过预算或全损上限。')
    const sale = valueCents(exitPrice,q)-money(config.sellFee)
    lossCents = safe(Math.max(0,cost-sale))
    requireThat(lossCents<=loss,'按预案退出会超过计划损失上限。')
  } else if (action==='sell') {
    decimal(price)
    requireThat(q>0 && q<=(last?.own.qty??0),'卖出量须为正且不能超过可卖数量。')
  } else {
    requireThat(!q && !costLimit && !full && !loss,'持有或等待时，数量和本次新增的上限都填零。')
  }
  requireThat(!orders.length || orders.at(-1).signedAt<=at,'签署时间倒序。')
  const result = structuredClone(ledger)
  result.details.orders.push({...structuredClone(order),week,version:orders.length+1,signedAt:at,lossCents})
  return result
}

function equalPrice(a,b) {
  const x = decimal(a), y = decimal(b)
  return x.n*y.d===y.n*x.d
}

/** @param {Quote} quote */
function checkQuote(quote,date,name) {
  requireThat(quote && ['normal','halt','none'].includes(quote.status),name+'交易状态待核。')
  text(quote.source,name+'来源机构和栏目')
  requireThat(quote.kind==='close' && quote.checkKind==='close',name+'要抄普通未调价收盘，不用指数点数、调整价或盘后价。')
  dateNumber(quote.date)
  requireThat(quote.date===quote.checkDate && quote.date>=plusDays(date,-4) && quote.date<=date,
    name+'两次日期须一致，并在本周一至周五。')
  requireThat(equalPrice(priceOf(quote.price),priceOf(quote.checkPrice)),name+'两次价格不一致。')
  if (quote.event) text(quote.event,'公告来源')
  if (quote.earned || quote.paid || quote.split) {
    if (money(quote.earned||'0') || money(quote.paid||'0') || !equalPrice(quote.split||'1','1'))
      text(quote.event,'分配或拆股公告来源')
  }
}

function checkCopied(market,review,at) {
  if (review.closed) return
  for (const quote of [review.own,review.base]) {
    if (quote.copiedAt===undefined) continue
    const copy = clock(market,quote.copiedAt)
    requireThat(quote.copiedAt<=at && copy.date>=quote.date && (copy.date>quote.date || copy.closed),
      '抄录时点应在当地收盘后，且不晚于这次记录。')
  }
}

function adjusted(qty,ratio) {
  const n = BigInt(qty)*ratio.n
  requireThat(ratio.n>0n && n%ratio.d===0n,'拆股比例或零头待核，暂停结算。')
  return safe(n/ratio.d)
}

/** @param {Receipt|undefined} previous @param {Quote} quote @returns {Receipt} */
function receipt(previous,quote,config,order,base,closed,bothNormal) {
  const capital = money(config.capital)
  if (closed) return {...previous,trade:0,feeCents:0,reason:'整周休市，沿用标明日期的旧价暂列。'}
  const price = quote.price.trim()
  const ratio = decimal(quote.split || '1')
  const held = adjusted(previous?.qty??0,ratio)
  const earned = money(quote.earned||'0'), paid = money(quote.paid||'0')
  const receivableCents = safe((previous?.receivableCents??0)+earned-paid)
  const cash = safe((previous?.cashCents??capital)+paid)
  const frozen = quote.cleared===true ? 0 : previous?.unsettledCents??0
  const isBuy = order?.action==='buy'
  let trade = 0, feeCents = 0
  let reason = '没有事前单，不能补签。'
  if (base) {
    if (!previous) {
      const fee = money(config.baseFee)
      trade = lots(capital,fee,price,Number(config.baseLot))
      if (trade) feeCents = fee
      reason = trade?'同日起点，扣费后买最大整批。':'买不起一批，保留现金。'
    } else reason = '基准继续持有。'
  } else if (!bothNormal) reason = '停牌或无人接单，本次不记成交。'
  else if (order && (isBuy || order.action==='sell')) {
    const qty = adjusted(Number(order.qty),ratio)
    const limit = decimal(order.price), p = decimal(price)
    const delta = p.n*ratio.n*limit.d - limit.n*ratio.d*p.d
    const fee = money(isBuy?config.buyFee:config.sellFee)
    const amount = valueCents(price,qty)
    if (isBuy?delta>0n:delta<0n) reason = '收盘不符合原价格条件。'
    else if (isBuy && qty%Number(config.lot)) reason = '拆股后不够整批，重查单位。'
    else if (isBuy && amount+fee>Math.min(cash-frozen,money(order.cap),money(order.fullLimit)))
      reason = '含费现金或上限不足，不缩量。'
    else if (!isBuy && qty>held) reason = '可卖数量不足。'
    else {
      trade = isBuy?qty:-qty
      feeCents = fee
      reason = '按签单条件模拟成交。'
    }
  } else if (order) reason = order.action==='wait'?'按计划等待。':'按计划持有。'
  const qty = safe(held+trade)
  const proceeds = -Math.sign(trade)*valueCents(price,Math.abs(trade))-feeCents
  const cashCents = safe(cash+proceeds)
  const unsettledCents = safe(frozen+Math.max(0,proceeds))
  requireThat(cashCents>=unsettledCents,'已交收现金不足以付费。')
  const totalCents = safe(cashCents+receivableCents+valueCents(price,qty))
  // 复算从上周总值出发。持股市值与成交额分别取分，单列两者的舍入尾差。
  const oldValue = previous ? valueCents(previous.price,previous.qty) : 0
  const change = valueCents(price,held)-oldValue
  const rounding = valueCents(price,qty)-valueCents(price,held)-Math.sign(trade)*valueCents(price,Math.abs(trade))
  const rebuilt = (previous?.totalCents??capital)+change+earned-feeCents+rounding
  requireThat(rebuilt===totalCents,'从上周总值推算有差异，请核对流水。')
  return {cashCents,unsettledCents,receivableCents,qty,price,priceDate:quote.date,feeCents,trade,totalCents,reason}
}

/** @param {Ledger} ledger @param {Review} review */
export function preview(ledger,review,week=ledger.weeks+1,at=now()) {
  const {config,rows} = ledger.details
  const {date,due,late,order,months,signed} = schedule(ledger,week,at)
  requireThat(due,'尚未到当地周五收盘。')
  requireThat(week>=1 && week<=rows.length+1,'请从最早的缺周开始。')
  const first = week===1
  const closed = review.closed===true
  const previous = rows[week-2]
  if (closed) {
    text(review.notice,'整周休市公告')
    requireThat(!first,'两本尚未开始。请保留原单，另约未来的共同起点。')
  } else {
    checkQuote(review.own,date,'本人')
    checkQuote(review.base,date,'基准')
    requireThat(review.verified===true && review.own.date===review.base.date,'请核对两张是否同日收盘。')
    if (review.own.date!==date) text(review.notice,'周五休市公告')
    if (sameSymbol(config)) {
      const a=review.own, b=review.base
      requireThat(equalPrice(a.price,b.price) && a.source.trim()===b.source.trim() && a.status===b.status &&
        equalPrice(a.split||'1',b.split||'1'),'同一只基金请用相同来源、价格、状态和拆分比例。')
    }
  }
  const bothNormal = !closed && review.own.status==='normal' && review.base.status==='normal'
  requireThat(!first || bothNormal,'起点须能共同核价并正常交易，请另约起点。')
  const own = receipt(previous?.own,review.own,config,order,false,closed,bothNormal)
  const base = receipt(previous?.base,review.base,config,null,true,closed,bothNormal)
  const peak = Math.max(money(config.capital),...rows.slice(0,week-1).map(r=>r.own.totalCents),own.totalCents)
  const threshold = decimal(config.stop)
  const stopped = peak>0 && BigInt(peak-own.totalCents)*100n*threshold.d>=BigInt(peak)*threshold.n
  const month = months && anniversary(signed,months)>plusDays(date,-7) ? months : 0
  const major = review.major || (late && order?.action==='sell' && !closed?'漏处理退出':'')
  const kept = !!order && !closed && !late && review.followed===true && !major
  return {week,date,recordedAt:at,status:closed?'休市':late?'补记':'按时',order,review:structuredClone(review),
    own,base,diffCents:own.totalCents-base.totalCents,month,kept,major,stopped}
}

function checkMonth(row) {
  if (!row.month) return
  const m = row.review.month
  requireThat(m,'请补第 '+row.month+' 张月结。')
  for (const [field,name,value,count] of [
    ['cash','本人现金',row.own.cashCents,false],['qty','本人数量',row.own.qty,true],
    ['baseCash','基准现金',row.base.cashCents,false],['baseQty','基准数量',row.base.qty,true],
    ['total','本人总值',row.own.totalCents,false],['benchmark','基准总值',row.base.totalCents,false]
  ]) {
    const delta = (count?quantity(m[field]):money(m[field]))-value
    requireThat(!delta,'第 '+row.week+' 周，'+name+(delta>0?'多':'少')+Math.abs(delta)+(count?' 个单位':' 分')+'。请从上周查起。')
  }
}

/** @param {Ledger} ledger @param {Review} review */
export function settle(ledger,review,at=now()) {
  const row = preview(ledger,review,ledger.weeks+1,at)
  checkCopied(ledger.market,review,at)
  if (!review.closed) {
    requireThat(typeof review.followed==='boolean','请选照做或破例。')
    text(review.actual,'实际做法')
    text(review.reason,'原因')
  }
  if (review.major) text(review.major,'重大破例')
  checkMonth(row)
  const result = structuredClone(ledger)
  result.details.rows.push(row)
  result.asOf = row.date
  result.weeks = row.week
  if (row.month) result.months = row.month
  if (row.major) result.exceptions.push('第 '+row.week+' 周 · '+row.major)
  result.balanceCents = row.own.totalCents
  result.benchmarkCents = row.base.totalCents
  return result
}

/** @param {Ledger} ledger */
export function pause(ledger,reason,at=now()) {
  if (reason) text(reason,'暂停原因')
  const result = structuredClone(ledger)
  result.paused = reason
  result.details.pauses.push({at,reason,throughWeek:ledger.weeks,throughOrder:ledger.details.orders.length})
  return result
}

// 纠正抄录不改变签单、到场时间或原来已经出现的破例。后续月结须本人重新核对。
/** @param {Ledger} ledger @param {number} week @param {Review} review */
export function correct(ledger,week,review,reason,at=now()) {
  text(reason,'更正原因')
  const old = ledger.details.rows[week-1]
  requireThat(old && old.recordedAt<=at,'更正周次或时间不符。')
  const result = structuredClone(ledger)
  checkCopied(ledger.market,review,at)
  result.details.corrections.push({week,reason,at,throughWeek:ledger.weeks,
    throughOrder:ledger.details.orders.length,before:structuredClone(old.review),after:structuredClone(review)})
  for (let i=week-1;i<ledger.weeks;i++) {
    const prior = ledger.details.rows[i]
    const draft = i===week-1 ? review : prior.review
    if (!draft.closed) {
      requireThat(typeof draft.followed==='boolean','请保留实际做法。')
      text(draft.actual,'实际做法')
      text(draft.reason,'原因')
    }
    const row = preview(result,draft,i+1,prior.recordedAt)
    row.major = prior.major || row.major
    row.kept = prior.kept && row.kept && !row.major
    if (i===week-1) checkMonth(row)
    else if (row.month) {
      try { checkMonth(row) }
      catch { result.details.pending ??= []; if (!result.details.pending.includes(i+1)) result.details.pending.push(i+1) }
    }
    result.details.rows[i] = row
  }
  if (result.details.pending) result.details.pending = result.details.pending.filter(w=>w!==week)
  const last = result.details.rows.at(-1)
  result.balanceCents = last.own.totalCents
  result.benchmarkCents = last.base.totalCents
  result.exceptions = result.details.rows.filter(r=>r.major).map(r=>'第 '+r.week+' 周 · '+r.major)
  return result
}

export function archive(ledger) {
  return JSON.stringify({version:1,kind:'personal',ledger},null,2)
}

function identical(a,b) {
  if (a===b) return true
  if (!a || !b || typeof a!=='object' || typeof b!=='object' || Array.isArray(a)!==Array.isArray(b)) return false
  const keys = Object.keys(a)
  return keys.length===Object.keys(b).length && keys.every(k=>Object.hasOwn(b,k) && identical(a[k],b[k]))
}

function errorLine(line,fn) {
  try { return fn() }
  catch (error) { throw Error('第 '+line+' 行 · '+error.message) }
}

function checkTime(market,at,until) {
  clock(market,at)
  requireThat(at<=until,'时间在未来。')
}

// 只信原始输入。先按首次登记的时间重放，再依次应用更正，最后比较两套全部回执。
function rebuild(incoming,market,until) {
  const {details,id} = incoming
  const {config,orders,rows,corrections,pauses} = details
  requireThat(typeof id==='string' && /^[a-f\d-]{36}$/.test(id),'账本标识有误。')
  requireThat([orders,rows,corrections,pauses].every(Array.isArray),'流水不完整。')
  let ledger = create(market,config)
  ledger.id = id
  requireThat(ledger.currency===incoming.currency && ledger.zone===incoming.zone,'币种或时区不符。')
  // 更正可能先于下一张签单。按当时已结的周数和已签的版本数插回，
  // 同一毫秒内发生的动作也不能把新持仓推到签字之后。
  let pos = 0, past = '', amendment = 0, pauseIndex = 0
  function applyChanges() {
    const ready = event=>event && event.throughWeek===ledger.weeks && event.throughOrder===pos
    while (ready(corrections[amendment]) || ready(pauses[pauseIndex])) {
      const c = corrections[amendment], p = pauses[pauseIndex]
      const edit = ready(c) && (!ready(p) || c.at<=p.at)
      const event = edit ? c : p
      checkTime(market,event.at,until)
      requireThat(event.at>=past,'更正或暂停时间倒序。')
      if (edit) {
        ledger = errorLine(c.week,()=>correct(ledger,c.week,c.after,c.reason,c.at))
        amendment++
      } else {
        ledger = pause(ledger,p.reason,p.at)
        pauseIndex++
      }
      past = event.at
    }
  }
  for (let week=1;week<=rows.length+1;week++) {
    errorLine(week,()=>{
      applyChanges()
      while (orders[pos]?.week===week) {
        const {signedAt,week:target,version,lossCents,...order} = orders[pos++]
        checkTime(market,signedAt,until)
        requireThat(signedAt>=past,'签单时间倒序。')
        ledger = sign(ledger,order,signedAt)
        requireThat(identical(ledger.details.orders.at(-1),orders[pos-1]),'签单版本或计划损失重算不符。')
        past = signedAt
        applyChanges()
      }
      const row = rows[week-1]
      if (week>rows.length) return
      checkTime(market,row.recordedAt,until)
      requireThat(row.recordedAt>=past && row.week===week,'周次或时间倒序。')
      const original = corrections.find(c=>c.week===week)?.before ?? row.review
      ledger = settle(ledger,original,row.recordedAt)
      past = row.recordedAt
    })
  }
  requireThat(pos===orders.length,'签单顺序或周次不符。')
  requireThat(amendment===corrections.length && pauseIndex===pauses.length,'更正或暂停顺序不符。')
  rows.forEach((r,i)=>requireThat(identical(r,ledger.details.rows[i]),'第 '+(i+1)+' 行重算不符。'))
  requireThat(identical(ledger,incoming),'余额、版本、签单或流水重算不符。')
  return ledger
}

/** @param {string} raw @param {Market} market @param {Ledger[]} ledgers */
export function inspect(raw,market,ledgers,until=now()) {
  let data
  try { data = JSON.parse(raw) }
  catch { throw Error('第 1 行 · 文件损坏，不能读成练习副本。') }
  requireThat(data?.version===1 && data.ledger?.version===1,'第 1 行 · 未知版本。')
  requireThat(data.kind==='personal' && data.ledger.market===market,'第 1 行 · 请选同一市场的本人账本，不能导入示范。')
  let ledger
  try { ledger = rebuild(data.ledger,market,until) }
  catch (error) {
    if (/^第 \d+ 行/.test(error.message)) throw error
    const why = error instanceof TypeError ? '缺少必要字段。' : error.message
    throw Error('第 1 行 · '+why)
  }
  const current = ledgers.find(l=>l?.id===ledger.id)
  const usable = current && !localProblem(current,market)
  // 每周只允许一条连续主记录。相同前缀可直接去重，任一原始字段不同就请本人选。
  const prefix = (a,b)=>identical(a.details.config,b.details.config) &&
    ['orders','rows','corrections','pauses'].every(key=>a.details[key].every((item,i)=>identical(item,b.details[key][i])))
  const duplicate = !!usable && prefix(ledger,current)
  const extension = !!usable && !duplicate && prefix(current,ledger)
  const conflict = !!current && !duplicate && !extension
  const missing = ledger.details.rows.filter(r=>!r.order && r.status!=='休市').map(r=>r.week)
  const gaps = schedule(ledger,ledger.weeks+1,until).gaps
  const notes = [missing.length?'缺事前单的周次 '+missing.join('、'):'',
    gaps?'还要补 '+gaps+' 周':'',ledger.paused,
    ledger.details.pending?.length?'月结待核 '+ledger.details.pending.join('、'):''].filter(Boolean)
  return {ledger,duplicate,extension,conflict,missing:notes.join('。')||'无缺项'}
}

// 打开本机旧账也要从流水复算。封单、结账和更正都返回新对象，
// 同一份只读快照仅在首次使用时核验，输入表单时不重复重放。
const checked = new WeakSet()

/** @param {Ledger} ledger @param {Market} market */
export function localProblem(ledger,market) {
  if (!ledger || ledger.market!==market) return '本机账本不完整或市场不符。'
  if (checked.has(ledger)) return ''
  try {
    inspect(archive(ledger),market,[])
    checked.add(ledger)
    return ''
  } catch (error) {
    return '本机周账待恢复。'+error.message
  }
}

/** @param {import('./trial-records.js').Papers} papers @param {Market} market */
export function activeLedger(papers,market) {
  const last = papers.ledgers.at(-1)
  return last && !localProblem(last,market) ? last : undefined
}
