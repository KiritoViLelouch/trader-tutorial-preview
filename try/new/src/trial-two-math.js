import {evidence} from './trial-one-math.js'
import {shanghai} from './trial-one-index.js'
import {distribution,yiliNext,yiliRelease,amdNext,amdRelease,laterQuote} from './trial-two-index.js'

export const sourceCount = ids=>new Set(ids.filter(id=>typeof id==='string' && id.trim()).map(id=>id.trim())).size

export function checkClaim(value,threshold,inclusive=false) {
  if (![value,threshold].every(Number.isFinite)) return '未定'
  return value<threshold || (inclusive && value===threshold) ? '撤回' : '达到'
}

// 先乘十进制有效数再放回小数点。避免 1.1 × 3 把恰好 3.30 的报价划到区间外。
function product(x,y) {
  function parts(n) {
    const [base,exponent='0'] = String(n).split('e')
    const [whole,fraction=''] = base.split('.')
    return {digits:BigInt(whole+fraction),scale:Number(exponent)-fraction.length}
  }
  const a = parts(x)
  const b = parts(y)
  return Number(String(a.digits*b.digits)+'e'+(a.scale+b.scale))
}

export function priceBand(lowEps,lowMultiple,highEps,highMultiple) {
  if (![lowEps,lowMultiple,highEps,highMultiple].every(v=>Number.isFinite(v) && v>0)) return null
  const low = product(lowEps,lowMultiple)
  const high = product(highEps,highMultiple)
  return low>0 && low<=high && Number.isSafeInteger(Math.round(high*100)) ? {low,high} : null
}

// 端点是没取整的假设乘积。练习买价只能到分，所以取在原区间之内的第一分与最后一分。
export function centRange(band) {
  if (!band || ![band.low,band.high].every(n=>Number.isFinite(n) && n>0)) return null
  const first = Math.ceil(product(band.low,100))
  const last = Math.floor(product(band.high,100))
  if (first>last || !Number.isSafeInteger(last)) return null
  return {low:first/100,high:last/100}
}

export function priceAction(price,low,high) {
  if (![price,low,high].every(v=>Number.isFinite(v)&&v>0)||low>high) return null
  return price<low?'重查':price>high?'等待':'考虑'
}

// 用整数分核最小交易单位，不因浮点误差放行差一分的预算。
const cents = value=>Math.round(value*100)
function money(value) {
  return Number.isFinite(value) && value>=0 && Number.isSafeInteger(cents(value)) && cents(value)/100===value
}

/** @param {{market:'A'|'U',cash:number,company:number,loss:number,price:number,
 * fee?:number,exit?:number,sellFee?:number,plan?:number}} request */
export function capacity({market,cash,company,loss,price,fee=6,exit,sellFee=0,plan}) {
  if (!['A','U'].includes(market) || ![cash,company,loss,price,fee,sellFee].every(money) || price===0) return null
  const lot = market==='A'?100:1
  const limit = Math.min(cash,company,loss)
  const budget = Math.max(0,cents(limit)-cents(fee))
  const maximum = Math.floor(budget/(cents(price)*lot))*lot
  let planned = maximum
  if (exit!=null || plan!=null) {
    if (![exit,plan].every(money) || exit<=0 || exit>=price) return null
    const allowance = Math.max(0,cents(plan)-cents(fee)-cents(sellFee))
    planned = Math.min(maximum,Math.floor(allowance/((cents(price)-cents(exit))*lot))*lot)
  }
  return {limit,lot,maximum,planned}
}

export function trade(price,quantity,fee=6,exit=0,sellFee=0) {
  if (![price,fee,exit,sellFee].every(money) || !price || !Number.isSafeInteger(quantity) || quantity<0) return null
  if (!quantity) return {cost:0,loss:0}
  const cost = cents(price)*quantity+cents(fee)
  const loss = cost-cents(exit)*quantity+cents(sellFee)
  if (![cost,loss].every(Number.isSafeInteger)) return null
  return {cost:cost/100,loss:loss/100}
}

export function priceChange(before,after,quantity) {
  if (![before,after].every(money) || !before || !Number.isSafeInteger(quantity) || quantity<0) return null
  const change = (cents(after)-cents(before))*quantity
  return Number.isSafeInteger(change)?change/100:null
}

export function compareLetters(verified,buy,byPrice) {
  const quantity = buy?100:0
  const {cost} = trade(20,quantity)
  return [{name:'甲',price:18,cash:7},{name:'乙',price:23,cash:5}].map(row=>{
    const net = row.price*quantity-cost
    const claim = verified ? checkClaim(row.cash,6) : '无法检验'
    const judgment = verified && byPrice ? (row.price>20?'达到':'撤回') : claim
    return {...row,quantity,remaining:2006-cost,net,claim,judgment}
  })
}

function lines(market,values,pages) {
  return evidence[market].series.map(({label,values:prior},i)=>({
    label,before:prior[2],after:values[i],page:pages[i]
  }))
}

// 揭晓时才取新报告。对比始终沿用当年抄过的原数。
export const later = {
  A:{
    company:'伊利股份',period:'2024 年',published:'2025-04-29',report:yiliNext,release:yiliRelease,
    dividend:distribution,quoteReport:shanghai,divisor:1e8,rawUnit:'元',eps:1.33,epsPage:'3',
    quotes:[{date:'2024-08-30',price:22.63},{date:'2024-10-08',price:28.96}],
    series:lines('A',[115393310976.69,8452859993.18,21739740393.38],['3','3','3'])
  },
  U:{
    company:'AMD',period:'2024 财年',published:'2025-02-05',report:amdNext,release:amdRelease,
    quoteReport:laterQuote,divisor:100,rawUnit:'百万美元',eps:1.01,epsPage:'53、76',
    quotes:[{date:'2025-06-27',price:143.81}],
    series:lines('U',[25785,1641,3041],['53','53','57'])
  }
}

/** @param {string} text @param {string} cutoff */
export function validReviewDate(text,cutoff) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text) || text<=cutoff) return false
  const value = new Date(text+'T00:00:00Z')
  return Number.isFinite(value.valueOf()) && value.toISOString().slice(0,10)===text
}

// 等待、不纳入、无法估值和未核上限都锁在零。保留草稿里试算的旧数，封存时只带这次采用的条件。
export function activeFields(fields) {
  const saved = {...fields}
  if (saved.bandMode==='missing') {
    for (const key of ['loEps','loMultiple','loWhy','hiEps','hiMultiple','hiWhy']) delete saved[key]
  } else {
    delete saved.bandMissing
    delete saved.revalue
  }
  const cannotBuy = saved.choice!=='buy' || saved.bandMode!=='estimate' || (saved.band && !centRange(saved.band))
  if (cannotBuy || saved.funding==='pending') {
    for (const key of ['cash','company','loss','entry','fee','exit','sellFee','plan','noFill']) delete saved[key]
    if (cannotBuy) delete saved.funding
  }
  return saved
}

/** 章末封存只做一次深拷贝，后续草稿和证据原行都不再引用同一对象。
 * @param {import('./trial-records.js').Decision} page
 * @returns {import('./trial-records.js').Decision} */
export function sealDecision(page) {
  if (page.columns.length!==6 || !Array.from(page.columns).every(line=>typeof line==='string' && line.trim())) throw Error('六栏没有填完')
  if (!Number.isSafeInteger(page.quantity)||page.quantity<0||!['A','U'].includes(page.market)||
      !['wait','skip','buy'].includes(page.choice)) throw Error('决定或数量无效')
  const details = activeFields(page.details)
  // 试过预算后仍可选零股。把假设单列，不能把预留费用记成支出，也没有卖出余单。
  if (page.quantity===0) {
    delete details.noFill
    if (page.choice==='buy' && details.funding==='checked') {
      const {cash,company,loss,entry,fee,exit,sellFee,plan} = details
      const room = capacity({market:page.market,cash,company,loss,price:entry,fee,exit,sellFee,plan})
      if (room) {
        details.maximum = room.maximum
        details.planned = room.planned
        details.estimate = {entry,fee,exit,sellFee,plan}
      }
      details.fee = 0
      details.sellFee = 0
      delete details.exit
    }
  }
  if (page.quantity>0) {
    const {cash,company,loss,entry,fee,exit,sellFee,plan} = details
    const room = capacity({market:page.market,cash,company,loss,price:entry,fee,exit,sellFee,plan})
    if (!room || !money(fee) || !money(sellFee) || !details.band || page.choice!=='buy' || !money(details.plan) || !money(details.exit) ||
        priceAction(details.entry,details.band.low,details.band.high)!=='考虑' ||
        page.quantity>room.planned || page.quantity%room.lot!==0 || page.companyLimit!==details.company) throw Error('数量或价格越界')
  }
  return structuredClone({...page,details})
}
