import {isUsTrial} from './us-trial.js'
import {trialBalance,isTrial,isObservation} from './entry-math.js'
import {calendar,feeTimeline,paydays,splitMoney} from './timing-math.js'
import {shopLoss,demandLoss,settleBill} from './basket-math.js'
import {ownedLots, shareCost, shopLedger, dayPrices, sessions, overnightPrices, intradayPrices} from './art-math.js'
import {exposure, roundTrips} from './fee-math.js'
import {planOutcome, reaction} from './discipline.js'
import {averagingOrders, config, position, stopSale} from './simulation.js'
import {additionalRisk} from './risk.js'
import {catalog, findChapter, readingOrder, volumeByKey, stages, studyPath} from './catalog.js'
import {storyPath, completed} from './progress.js'
import {endings} from './ending.js'
import {currentFrame} from './story.js'

/** @typedef {{start:number, now:number, day?:number, floor?:number, note?:string, unit?:string}} Balance */

// 只读视图。不另存一份金额，退回上一步、刷新或读旧档都按原选择重新计算。
/** @returns {Balance | null} */
function holding(key, state) {
  const base = config('base')
  const start = base.price*base.shares + base.fee + base.cash
  if (key === 'F6/2') return {start, now:position('base',state.spot ?? 170).assets, note:'卖出前，含现金'}
  const {buys,earlier} = averagingOrders(state)
  if (key === 'F8/5') {
    const result = position('base',state.future ?? 150,buys)
    return {start, now:start + result.net, note:'补后卖完，含现金'}
  }
  const price = earlier.filter(b => b.qty > 0).at(-1)?.price ?? base.price
  const sample = position('base',price,earlier)
  if (sample.shortfall) {
    return {start,now:position('base',price).assets,note:'方案买不成，按原有 6 股和现金估算'}
  }
  return {start, now:sample.assets, note:'按最近买价 ' + price + ' 元估值，含现金'}
}

/** @returns {Balance | null} */
function allocation(part, value) {
  if (part === 1) {
    const {part:now} = exposure([80,100,120][value ?? 1])
    return {start:1000,now,note:'小陈，含现金'}
  }
  if (part === 2) return {start:1000,now:1000,note:'股票和现金合计'}
  if (part === 3) return null // 本题只给损失预算，没给账户本金。
  const held = part === 4 ? value ?? 0 : 6
  const extra = part === 4 ? 0 : [0,2,3,6][value ?? 0]
  const start = held*120+650
  const risk = additionalRisk(held,extra)
  const failed = risk.remaining < 0
  return {start,now:start - (failed ? risk.original : risk.loss), floor:start-180,
    note:failed ? '钱不够，按原有股数估算' : '假设跌到 100 元'}
}

/** @returns {Balance | null} */
function falling(part, art, db) {
  if (part === 1) {
    const end = art.later == null ? 8 : art.later ? 12 : 6
    const result = reaction(art.thought,end)
    return {start:result.paid, now:result.paid+result.net, day:art.later == null ? 1 : 2,
      note:result.held ? '按持股市值算' : '已卖出'}
  }
  if (part === 2 || part === 5) return holding('F8/' + part,db['position-base'] ?? {})
  if (part === 3) {
    const result = stopSale('base',db['stop-base'] ?? 'gap')
    const start = result.price*result.qty
    return {start, now:result.filled ? result.received : start,
      note:result.filled ? '相对触发价，已扣卖出费' : '未成交，仍按触发价估值'}
  }
  const trigger = art.plan?.trigger
  if (!Number.isInteger(trigger) || trigger < 70 || trigger > 99) return null
  const index = [0,1,2,3].includes(art.route) ? art.route : 0
  const outcome = planOutcome(trigger,index)
  const choice = art.decisions?.[index]
  const change = choice === 'wait' ? outcome.wait : outcome.follow
  return {start:500, now:500+change, floor:trigger*5, note:choice ? '已卖出' : '按触发后的报价估值'}
}

// 「补一格」的账户只显示本题已知的钱，不带入上一张图的答案。
const gapAmounts = {
  'F9/1':100, 'F9/3':30, 'F9/4':100, 'F9/5':100,
  'F10/1':121, 'F10/2':105, 'F10/3':132, 'F10/4':60, 'F10/5':80
}

/** @returns {Balance | null} */
export function lessonBalance(db,id,part) {
  if (isTrial(id)) return trialBalance(db.aShare)
  if (isUsTrial(id)) return {start:1000,now:1000,unit:id==='U1' && part===3?'元':'美元',note:'试算另记，练习账户不变'}
  const record = db.study?.[id+'/'+part] ?? {}
  const a = record.art ?? {}
  const given = gapAmounts[id+'/'+part]
  if (a.filling && given!=null) return {start:given,now:given,note:'补一格，按这道题给出的钱算'}
  if (id === 'F10' && part === 1) {
    return {start:100,now:calendar(a.sample).total,note:'账上加抽屉里的钱'}
  }
  if (id === 'F10' && part === 2) {
    const {year=0,equal=false,watchHigh=false} = a.sample ?? {}
    const point = feeTimeline(equal)[year]
    return {start:100,now:watchHigh ? point.high : point.low,
      note:'第 '+year+' 年，年费率 '+(watchHigh && !equal ? '1.5%' : '0.2%')+' 的账户'}
  }
  if (id === 'F10' && part === 3) {
    return {start:120,now:a.sample?.wallet ?? 120,note:'买饭前钱包里的钱'}
  }
  if (id === 'F10' && part === 4) {
    const {income,total} = paydays(a.sample)
    return {start:income,now:total,note:'已领到的钱，按当月价算，含未花的现金'}
  }
  if (id === 'F10' && part === 5) {
    const {start,fund,cash} = splitMoney(a.sample)
    return {start,now:fund+cash,note:'基金和现金合计，另留的应急款不计入'}
  }
  if (id === 'F9' && part === 5) {
    const {total,paid} = settleBill(a.sample)
    return {start:100,now:total,note:paid ? '已付 40 元，余下三笔合计' : '含暂时卖不掉的借条和股票'}
  }
  if (id === 'F9' && part === 4) {
    const {slots = [],shock = 'none'} = a.sample ?? {}
    return {start:100,now:demandLoss(slots,shock).left,note:'四格合计，含现金'}
  }
  if (id === 'F9' && part === 3) {
    const {budget = 30} = a.sample ?? {}
    return {start:budget,now:budget,note:'基金按买入价计，加上余款'}
  }
  if (id === 'F9' && part === 1) {
    const {shops = 1,closed = false} = a.sample ?? {}
    return {start:100,now:shopLoss(shops,closed).left,note:'只计茶铺关门的影响'}
  }
  if (id === 'F2' && part === 1) {
    const paid = ownedLots(a.own).size * shareCost
    return paid ? {start:paid,now:paid,note:'按已选份数的买价算'} : null
  }
  if (id === 'F2' && part === 3) {
    const {start,now,remaining} = shopLedger(a)
    return {start,now,note:'收到的钱加上手里 ' + remaining + ' 份的买价'}
  }
  if (id === 'F4') {
    if (part === 1) return {start:10,now:a.price ?? 10}
    if (part === 2) return {start:10*(a.qty ?? 1),now:(a.price ?? 12)*(a.qty ?? 1)}
    if (part === 3) return {start:60,now:6*dayPrices[a.sold ?? a.day ?? 0],day:1+(a.day ?? 0)}
    if (part === 4) return {start:a.base ?? 100,now:(a.base ?? 100)+20}
    if (part === 5) return {start:100,now:a.recovered ?? 100-(a.fall ?? 50)}
  }
  if (id === 'F6' && part === 1) {
    const fee = record.value ?? 0
    return {start:60+fee,now:60-fee,note:'原价卖完，含两笔费用'}
  }
  if (id === 'F6' && part === 2) return holding('F6/2',db['position-base'] ?? {})
  if (id === 'F6' && part === 4) return {start:1000,now:roundTrips(a.rounds ?? 0).balance}
  if (id === 'F7') return allocation(part,record.value)
  if (id === 'F8') return falling(part,a,db)
  if (id === 'A4' && part === 3) {
    const day = a.day ?? 1
    return {start:5000, now:500*sessions[day-1].price, day}
  }
  if (id === 'U3' && part === 1) {
    const prices = intradayPrices[a.scenario] ?? intradayPrices[1]
    const price = prices[a.hour] ?? prices[0]
    return {start:20*prices[0], now:20*price, day:1, unit:'美元'}
  }
  if (id === 'U3' && part === 4) {
    const {bought, previous, open} = overnightPrices
    return {start:10*bought, now:10*(a.slept ? open : previous), day:a.slept ? 2 : 1, unit:'美元'}
  }
  return null
}

export function storyBalance(db,id) {
  if (id==='A1' || isObservation(id)) return trialBalance(db.aShare)
  const model = endings[id]
  if (!model) return null
  const book = volumeByKey(id)
  const state = db.study?.[book.id+'/'+book.parts.at(-1)]?.ending
  return currentFrame(model,state ?? {}).frame.account ?? null
}

export function accounts(db) {
  const list = []
  for (const id of ['F7','F8','F9','F10']) {
    const chapter = findChapter(id)
    for (const part of readingOrder(chapter)) {
      const record = db.study?.[id + '/' + part]
      if (!record?.tried && !record?.done && record?.value == null && !record?.art?.plan) continue
      const balance = lessonBalance(db,id,part)
      if (balance) list.push({path:studyPath(id,part), name:chapter.sections[part-1], id, balance})
    }
  }
  for (const [key,model] of Object.entries(endings)) {
    const {id,parts} = volumeByKey(key)
    const last = parts.at(-1)
    if (!db.study?.[id+'/'+last]?.ending?.choices?.length) continue
    const balance = storyBalance(db,key)
    if (balance) list.push({path:storyPath(key) || studyPath(id,last), name:model.title,
      id, balance, embedded:!storyPath(key)})
  }
  return list
}

/** @param {Balance} account */
export function barStyle({start, now, floor}) {
  const ratio = start > 0 ? Math.min(1,Math.max(0,now/start)) : 0
  const remaining = floor == null ? ratio : (now-floor)/(start-floor)
  const tone = floor == null
    ? ratio <= .25 ? 'red' : ratio <= .5 ? 'amber' : ratio < 1 ? 'blue' : 'green'
    : remaining <= 0 ? 'red' : remaining <= .5 ? 'amber' : 'green'
  return {tone,ratio}
}

export function summary(db) {
  const groups = stages.map(stage => {
    const chapters = catalog.filter(c => c.group === stage.id)
    const done = chapters.reduce((n,c) => n+completed(db,c),0)
    const count = chapters.reduce((n,c) => n+c.count,0)
    return {title:stage.title,done,count}
  })
  const full = catalog.filter(c => c.count > 0 && completed(db,c) === c.count).length
  let correct = 0
  let questions = 0
  // 每章只取上一次交卷的快照，重做不会重复算答对的题。
  for (const id of Object.keys(db.papers ?? {})) {
    const marks = db.papers[id].attempts?.at(-1)?.marks
    if (volumeByKey(id) && Array.isArray(marks)) {
      correct += marks.filter(mark => mark.ok).length
      questions += marks.length
    }
  }
  return {groups, full, correct, questions}
}
