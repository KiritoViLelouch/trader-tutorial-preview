import {bill} from './charges-math.js'
import {realMoneyGate,realMoneyZero} from './real-money.js'
import {money,whole} from './numbers.js'
import {sealSheet,blankSheet,drawdown,rateOf,conclude,limitIssue,reservePurpose,sparePurposeHint} from './docket.js'

/** 公开接口一律元、股、份、整手、百分数。内部结算用整数分。
 * @typedef {import('./docket.js').Sheet} Sheet
 * @typedef {import('./docket.js').Closing} Closing
 * @typedef {import('./docket.js').Certificate} Certificate
 * @typedef {{cash:number,held:number[],available:number[]}} Account
 * @typedef {{kind:'wait'|'buy'|'sell'|'swap',item?:number,lots?:number,to?:number,buyLots?:number,limit?:number}} Order
 * @typedef {{deadline:string,limit:number,item:number,basis:string}} AimFacts
 * @typedef {{buy?:string,sell?:string,stop?:string}} AimIntent
 * @typedef {AimFacts & {intent?:AimIntent}} Aim
 * @typedef {AimFacts & {day:number,phase:'open'|'pm',lots:number,cap:number,retry:boolean,exit:'cancel'|'loss'|'hold'|'date',exitDay?:number,exitPhase?:'open'|'pm',stop:number,stopOnCancel:boolean,review:string,reserve:string,risk:number,noMoreBuys?:boolean}} Plan
 * @typedef {{item:number,kind:'buy'|'sell',filled:boolean,reason:string,lots:number,limit:number,price:number|null,amount:number,commission:number,transfer:number,tax:number,fees:number,net:number,short:number}} Receipt
 * @typedef {{cost:number,total:number,limit:number,excess:number}} LossQuote
 * @typedef {{time:number,day:number,phase:'open'|'pm',account:Account,receipts:Receipt[],order:Order,expected:Order,reason:string,fact:string,version:number,condition:string,followed:boolean,counted:boolean,value:number|null,status:string,announcement:string,riskQuote?:LossQuote,limitUnknown?:boolean}} Move
 * @typedef {{number:number,aim?:Aim,versions:{plan:Plan,sheet:Sheet,from:number}[],moves:Move[],reviews?:Record<number,string>,audited?:boolean,certificate?:Certificate}} Run
 * @typedef {{run:Run,prior?:Sheet,demo:boolean,save:()=>void}} GradContext
 * @typedef {(state:import('./experiment.js').Experiment,save:()=>void,ctx:GradContext)=>HTMLElement} GraduateLab
 */

export const names=['34 号','35 号','36 号','宽基','现金']
export const startPrices=[10,8,12,2]
export const perHand=(item,lots=1)=>startPrices[item]*lots*100

const cents=n=>Math.round(100*n)
const validCash=n=>Number.isFinite(n)&&n>=0&&Number.isSafeInteger(cents(n))&&Math.abs(n*100-cents(n))<1e-6
const assets=[0,1,2,3]
const routes=[
  [
    [10,10,10.2,10,9.5,10,9,8.9,9,8.8,8],
    [8,8.1,8,8.2,7.6,7.5,7.4,7.6,7.5,7.3,7.2],
    [12,12,12.3,12,11,11.4,11,11.3,11.5,12,12.4],
    [2,2,2.02,2,1.88,1.9,1.85,1.87,1.86,1.84,1.8],
    [1000,1000,1010,1000,940,950,925,935,930,920,900]
  ],[
    [10,10,10.2,10,9.6,10,9,9.5,10,10.5,11],
    [8,8.1,8,8.2,7.8,8,8.1,8,8.4,8.5,8.3],
    [12,12,12.3,12,11.5,11,11.2,11,10.8,10.3,10],
    [2,2,2.02,2,1.88,1.92,1.95,2,2.02,2.05,2.1],
    [1000,1000,1010,1000,940,960,975,1000,1010,1025,1050]
  ]
]
const dataFor=run=>routes[(run.number-1)%2]
const locked=(item,day)=>item===0&&day===6
const phaseWord=phase=>phase==='open'?'开盘前':'14:00'
const at=(day,phase)=>'第 '+day+' 天'+phaseWord(phase)
const stamp=(day,phase)=>2*(day-1)+(phase==='pm'?1:0)
const maximum=1000000

export function paperLimit(reserved,limit,item) {
  const free=Math.max(0,500000-cents(reserved))/100
  const usable=Math.min(free,limit)
  const cost=perHand(item)
  const hands=item===4?0:Math.floor(cents(usable)/cents(cost))
  return {free,usable,hands,short:item===4?0:Math.max(0,cents(cost)-cents(usable))/100}
}

/** @returns {Run} */
export function newRun(number=1) {
  return {number,versions:[],moves:[]}
}

export const aimPrompts=/** @type {const} */ ([
  ['buy','什么时候买'],['sell','什么时候卖'],['stop','什么时候停下来']
])

/** @param {Aim|undefined} aim */
export function aimLines(aim) {
  return aimPrompts.flatMap(([key,label])=>{
    const value=aim?.intent?.[key]
    return typeof value==='string'&&value.trim()?[{label,value}]:[]
  })
}

/** @param {Run} run @param {Aim} aim */
export function saveAim(run,aim) {
  if(run.aim||run.versions.length||run.moves.length) return '这三句已经签好。要换一套，从新的一遍开始。'
  if(!aim.deadline?.trim()||!aim.basis?.trim()) return '先选用钱期限和这次选择的理由。'
  if(!validCash(aim.limit)) return '能承受的金额请用非负数，最多到分。'
  if(![...assets,4].includes(aim.item)) return '先选一项，也可以选现金。'
  run.aim=structuredClone(aim)
  return ''
}

export function feeA(item,price,lots,sell=false) {
  const gross=cents(price)*100*lots
  const parts=bill(gross,sell)
  const {commission}=parts
  const tax=item===3?0:parts.tax
  const transfer=item===3?0:parts.transfer
  const fees=commission+tax+transfer
  return {amount:gross/100,commission:commission/100,transfer:transfer/100,tax:tax/100,
    fees:fees/100,net:(gross+(sell?-fees:fees))/100}
}

/** 按下单那一眼看得见的报价算。余仓若全失，已经少掉的本金也在上限内。
 * 现金超过起点的部分不抵新买额。按分比较，成交后不拿更低的价格改判。
 * @returns {LossQuote|undefined} */
function fullLoss(item,price,lots,limit,cash=5000) {
  if(!assets.includes(item)||!validCash(price)||!price||!validCash(limit)||
    !Number.isSafeInteger(lots)||lots<1||lots>maximum||!Number.isSafeInteger(cents(price)*100*lots)) return undefined
  const cost=feeA(item,price,lots).net
  const total=cents(cost)+Math.max(0,500000-cents(cash))
  return {cost,total:total/100,limit,excess:Math.max(0,total-cents(limit))/100}
}

/** 旧单可能只在开头或某版计划留了金额。两处有冲突时按较小值核对，不改原单。
 * @param {Run} run @param {number} [version] @returns {number|undefined} */
export function lossLimit(run,version=run.versions.length) {
  const aim=run.aim?.limit
  const plan=run.versions[version-1]?.plan.limit
  if(!validCash(aim)) return validCash(plan)?plan:undefined
  return validCash(plan)?Math.min(aim,plan):aim
}

const missingLimit='旧单未记承受额，无法核对新买。可先留现金，另开一遍再填。'

/** @param {Plan} plan */
export const planRisk=plan=>fullLoss(plan.item,plan.cap,plan.lots,plan.limit)

/** 换股只在下午，按卖得掉的假设先扣卖费。今天不够卖的股不能拿来筹钱。
 * @param {Run} run @param {Order} order */
export function orderRisk(run,order) {
  const {account,prices,phase}=aNow(run)
  const limit=lossLimit(run)
  if(order.kind==='buy') return fullLoss(order.item,prices[order.item],order.lots,limit,account.cash)
  if(order.kind!=='swap'||phase!=='pm'||!Number.isSafeInteger(order.lots)||order.lots<1||
    account.available[order.item]<100*order.lots||!assets.includes(order.item)||order.item===order.to) return undefined
  const proceeds=feeA(order.item,prices[order.item],order.lots,true).net
  return fullLoss(order.to,prices[order.to],order.buyLots,limit,(cents(account.cash)+cents(proceeds))/100)
}

/** @param {LossQuote} quote */
export const excessText=quote=>'按报单价含费，超过自己定的上限 '+money(quote.excess)+' 元。'

/** 股票按分、模拟宽基按厘取边界。演练给出的实际报价都到整分。 */
export function limitBand(item,previous) {
  const scale=item===3?1000:100
  const tick=Math.round(previous*scale)
  const edge=n=>Math.floor((n*tick+5)/10)/scale
  return {low:edge(9),high:edge(11)}
}

/** 每笔单独核验。拒单、未成、取消都不改变持仓及可卖栏。
 * @param {Account} account @param {number} item @param {number} lots
 * @param {boolean} sell @param {number} price @param {number} previous
 * @param {number} limit @param {boolean} [noBuyer] @returns {Receipt} */
export function postLeg(account,item,lots,sell,price,previous,limit,noBuyer=false) {
  /** @type {Receipt} */
  const blank={item,lots,kind:sell?'sell':'buy',limit,filled:false,price:null,reason:'',
    amount:0,commission:0,tax:0,transfer:0,fees:0,net:0,short:0}
  if(!assets.includes(item)) return {...blank,reason:'请选择一家公司或宽基。'}
  if(!Number.isSafeInteger(lots)||lots<1||lots>maximum) return {...blank,reason:'手数要填正整数。'}
  const {low,high}=limitBand(item,previous)
  const valid=n=>validCash(n)&&n>0&&n>=low&&n<=high
  if(!valid(limit)||!valid(price)) return {...blank,reason:'报价不在当日范围内，或价格单位不对。'}
  const shares=100*lots
  if(sell&&account.available[item]<shares) return {...blank,reason:'可卖数量不够。',short:shares-account.available[item]}
  const cost=feeA(item,price,lots,sell)
  if(!sell&&cents(cost.net)>cents(account.cash)) return {...blank,reason:'现金不够支付价款和费用。',short:(cents(cost.net)-cents(account.cash))/100}
  if(sell?limit>price:limit<price) return {...blank,reason:sell?'卖出限价高过开盘价，未成的部分撤掉。':'买入限价低于开盘价，没有成交。'}
  if(sell&&noBuyer) return {...blank,reason:'跌停价没有买家接这张卖单。'}
  account.cash=(cents(account.cash)+(sell?1:-1)*cents(cost.net))/100
  account.held[item]+=(sell?-1:1)*shares
  if(sell) account.available[item]-=shares
  return {...blank,...cost,reason:sell?'卖出成交':'买入成交',filled:true,price}
}

/** @param {Run} run @returns {Plan} */
export function planOf(run) {
  const limit=lossLimit(run)
  if(run.versions.length) return {...run.versions.at(-1).plan,limit}
  const {deadline,item,basis}=run.aim??{deadline:'',item:0,basis:''}
  return {deadline,item,basis,limit,day:1,phase:'open',lots:item===4?0:1,cap:startPrices[item]??0,
    retry:false,exit:item===0?'cancel':'hold',stop:300,stopOnCancel:item===0,
    reserve:'留在账户里，不计利息',risk:0,review:'第 10 天收盘'}
}

/** @param {Plan} plan */
function lineText(plan) {
  const {item,day,phase,lots,cap,retry,exit,exitDay,exitPhase,limit,stop,stopOnCancel}=plan
  const cash=item===4
  const lines=blankSheet()
  lines[0]=plan.deadline
  lines[1]=limit==null?'旧单未记承受额':money(limit)+' 元'
  lines[2]=names[item]+'，'+plan.basis
  lines[3]=cash?'这十天保持现金，持有 0 股，不追价。':
    plan.noMoreBuys?'从本版起停止新增，已有持仓沿用退出安排。':
    at(day,phase)+'，报价不超过 '+money(cap)+' 元就按当时的报价试买 '+names[item]+' '+whole(lots)+' 手。未成'+(retry?'下次重报。':'不追。')
  const condition=exit==='date'?at(exitDay,exitPhase):exit==='loss'?'收盘亏损达到 '+money(stop)+' 元':'34 号的这批订单取消'
  lines[4]=cash?'复查时条件还没到就继续等。':exit==='hold'?'暂不卖，按约复查。':
    condition+'，'+(exit==='date'?'当时':'下次能报单时')+'卖清，没卖掉下次再报。'
  lines[5]='一起跌一成，按当时持有的估算会少 '+money(plan.risk)+' 元。'
  lines[6]=plan.reserve
  lines[7]=plan.review
  lines[8]=cash?'复查前不下单。':(stopOnCancel?'34 号订单取消，或':'')+'收盘累计亏损达到 '+money(stop)+' 元，停止新买。'
  return lines
}

/** 只附加下一次能用的版本，不修改已经执行的记录。
 * @param {Run} run @param {Plan} draft @param {string} reason @param {boolean} [allowExcess] */
export function signPlan(run,draft,reason,allowExcess=false) {
  if(!run.aim||run.moves.length>=20) return '请在十天账户开始后、最后一张回单前写计划。'
  if(!reason?.trim()) return '请说明这次为什么写下这条。'
  if(draft.noMoreBuys&&!run.versions.length) return '没有持仓计划时，可以先签留现金。'
  if(!validCash(draft.stop)||!validCash(draft.risk)) return '金额请填非负数，最多到分。'
  const limit=lossLimit(run)
  if(limit==null&&!run.versions.length) return missingLimit
  if(draft.limit!==limit) return '请按已签的承受额核对。'
  if(!draft.deadline?.trim()||!draft.basis?.trim()||!draft.review?.trim()||!draft.reserve?.trim()) return '请补上期限、理由、复查时间和余钱的去处。'
  if(![...assets,4].includes(draft.item)) return '还缺一个对象。'
  if(draft.item!==4) {
    if(!Number.isInteger(draft.day)||draft.day<1||draft.day>10||!['open','pm'].includes(draft.phase)) return '请在这十天内选下单时点。'
    if(!Number.isSafeInteger(draft.lots)||draft.lots<1||draft.lots>maximum) return '手数要填正整数。'
    if(!validCash(draft.cap)||!draft.cap) return '每股或每份的最高价请填正数，最多到分。'
    if(draft.exit==='date'&&(!Number.isInteger(draft.exitDay)||draft.exitDay<1||draft.exitDay>10||!['open','pm'].includes(draft.exitPhase))) return '再核对退出日期和时段。'
    if(draft.exit==='date'&&stamp(draft.exitDay,draft.exitPhase)<run.moves.length) return '这个卖出时点已经过去，请重新选。'
    const quote=planRisk(draft)
    if(limit!=null&&!quote) return '请核对手数和最高买价。'
    if(quote?.excess&&!draft.noMoreBuys&&(run.versions.length||!allowExcess)) return excessText(quote)
  }
  const plan=structuredClone(draft)
  if(plan.item===4) Object.assign(plan,{cap:0,lots:0,exit:'hold'})
  const from=run.moves.length
  const lines=lineText(plan)
  if(!plan.noMoreBuys&&planRisk(plan)?.excess) lines[3]+='含费超限先留现金。'
  if(from<6) lines.fill('等第 3 天收盘后再写。',5)
  const sheet=sealSheet('A',run.versions.length+1,lines,reason)
  run.versions.push({plan,sheet,from})
  return ''
}

/** @param {Order} order */
export function orderText(order) {
  if (order.kind==='wait') return '不动'
  const describe=(item,lots)=>names[item]+' '+whole(lots)+' 手'
  const value=describe(order.item,order.lots)
  if(order.kind==='swap') return '卖 '+value+'，到账再买 '+describe(order.to,order.buyLots)
  return (order.kind==='buy'?'买 ':'卖 ')+value
}

function marketValue(held,prices) {
  return held.reduce((sum,qty,i)=>sum+qty*cents(prices[i]),0)/100
}

/** 开盘时只传昨收，14:00 只传这一刻的报价。只有收盘后的点才有日线。
 * @param {Run} run @param {number} item */
export function aBars(run,item) {
  if(!assets.includes(item)) return []
  const row=dataFor(run)[item]
  return Array.from({length:Math.floor(run.moves.length/2)},(_,i)=>{
    const day=i+1, previous=row[i], close=row[day]
    const open=locked(item,day)?close:previous
    return {label:'第 '+day+' 天',open,high:Math.max(open,close),low:Math.min(open,close),close,
      previous,volume:100+day}
  })
}

const cancelled='34 号公告，原来这批订单取消。'

/** 触发判断只依赖已交的动作和当前能看见的信息。
 * @param {Run} run */
export function aNow(run) {
  const time=run.moves.length
  const day=Math.min(Math.floor(time/2)+1,10)
  /** @type {'open'|'pm'} */
  const phase=time%2||time===20?'pm':'open'
  const known=phase==='open'?day-1:day
  const table=dataFor(run)
  const prices=assets.map(i=>table[i][known])
  const index=table[4][known]
  const announcement=time>=10?cancelled:''
  const account=structuredClone(run.moves.at(-1)?.account??{cash:5000,held:[0,0,0,0],available:[0,0,0,0]})
  if(phase==='open') account.available=[...account.held]
  const plan=planOf(run)
  const {item,exit}=plan
  const previous=run.moves.filter(m=>m.phase==='pm')
  const loss=500000-cents(previous.at(-1)?.value??5000)
  const remaining=Math.max(0,cents(plan.stop)-loss)/100
  const enabled=run.versions.at(-1)?.from>=6
  const stopped=enabled&&(!!announcement&&plan.stopOnCancel||previous.some(m=>500000-cents(m.value)>=cents(plan.stop)))
  /** @type {Order} */
  let expected={kind:'wait'}
  let condition='还没到约好的时点。'
  const entry=stamp(plan.day,plan.phase)
  const soldOrBought=run.moves.some(m=>m.receipts.some(r=>r.kind==='buy'&&r.item===item&&r.filled))
  const exitTime=exit==='date'?stamp(plan.exitDay,plan.exitPhase):-1
  // 到时没报过，不能把下一眼说成重报。已经卖成也不再沿用那张失败单。
  const lastSell=exit==='date'&&time>exitTime?run.moves.slice(exitTime)
    .flatMap(m=>m.receipts).filter(r=>r.kind==='sell'&&r.item===item).at(-1):undefined
  const retrySell=lastSell?.filled===false
  const due=exit==='date'&&(time===exitTime||retrySell)||exit==='cancel'&&!!announcement||
    exit==='loss'&&enabled&&previous.some(m=>500000-cents(m.value)>=cents(plan.stop))
  if(time>=20) condition='十天已经结束。'
  else if(item===4) condition='按约保留现金。'
  else if(due&&account.held[item]) {
    condition=exit==='date'?(retrySell?'上一次报卖没成，按约再报。':'到了约好的退出时间。'):exit==='cancel'?'订单已经取消。':'收盘亏损已到原定数额。'
    expected={kind:'sell',item,lots:account.held[item]/100}
  } else if(stopped||due) condition='原定理由变了，停止新买。'
  else if(plan.noMoreBuys) condition='按新计划暂停新增，已有持仓继续按约退出。'
  else if(soldOrBought) condition='原来的买单已成，等退出条件。'
  else if(time===entry||time>entry&&plan.retry&&run.moves.slice(entry).some(m=>
    m.order.kind==='buy'&&m.order.item===item&&m.receipts[0]?.filled===false)) {
    if(prices[item]<=plan.cap) {
      const quote=fullLoss(item,prices[item],plan.lots,plan.limit,account.cash)
      if(plan.limit==null) condition=missingLimit
      else if(quote?.excess) condition=excessText(quote)+'按约先留现金。'
      else {
        condition='时间到了，当前报价没超过上限。'
        expected={kind:'buy',item,lots:plan.lots}
      }
    } else condition='当前报价高过了上限。'
  } else if(time>entry) condition='已过原定时点，不追。'
  return {day,phase,time,prices,index,announcement,account,stopped,remaining,expected,condition}
}

/** @param {Run} run */
export function riskA(run) {
  const {account,prices}=aNow(run)
  return Math.round(cents(marketValue(account.held,prices))/10)/100
}

/** @param {Order} order @param {Order} expected */
function matches(order,expected) {
  return order.kind===expected.kind&&(order.kind==='wait'||
    order.item===expected.item&&order.lots===expected.lots&&
    (order.kind!=='swap'||order.to===expected.to&&order.buyLots===expected.buyLots))
}

// 全程留现金也有一次主动决定。其余按约等待可跳过，额外出手仍要核对。
export const optionalWait=(expected,time,item)=>expected.kind==='wait'&&(time>0||item!==4)

/** @param {Run} run @param {Move} move */
export function countsForExecution(run,move) {
  if (!move.counted) return false
  // 旧签字按留了理由的次数计。逐笔复看也要和已封存的总数对得上。
  if (run.certificate&&run.certificate.stats.total===run.moves.filter(m=>m.counted).length) return true
  const plan=run.versions[move.version-1]?.plan
  return !plan||move.order.kind!=='wait'||!optionalWait(move.expected,move.time,plan.item)
}

/** 每次只交一眼。卖成后，另一腿即使失败也不能还原原股。
 * @param {Run} run @param {Order} order @param {string} reason @param {string} fact
 * @param {number} time @param {boolean} [skip] @param {boolean} [allowExcess] */
export function submitA(run,order,reason,fact,time,skip=false,allowExcess=false) {
  if(time!==run.moves.length||time>=20) return '这一眼已经结束。'
  const version=run.versions.at(-1)
  if(!version||time>=6&&version.from<6) return '先把这一段要用的计划签好。'
  if(!['wait','sell','buy','swap'].includes(order.kind)) return '请选择一个动作。'
  const now=aNow(run)
  const {expected,account,day,phase,condition,prices}=now
  if(skip&&(order.kind!=='wait'||!optionalWait(expected,time,version.plan.item))) return '有原定动作时请签自己的决定。'
  if(order.kind==='swap'&&(phase!=='pm'||order.to===order.item||!assets.includes(order.to))) return '盘中才能换，前后选不同的对象。'
  const buying=order.kind==='buy'||order.kind==='swap'
  if(buying&&lossLimit(run)==null) return missingLimit
  const quote=buying?orderRisk(run,order):undefined
  if(quote?.excess&&!allowExcess) return excessText(quote)
  /** @type {Receipt[]} */
  const receipts=[]
  const table=dataFor(run)
  const place=(item,lots,sell)=>{
    const previous=table[item][day-1]
    const noBuyer=locked(item,day)
    const price=noBuyer?table[item][day]:prices[item]
    const leg=postLeg(account,item,lots,sell,price,previous,prices[item],noBuyer)
    receipts.push(leg)
    return leg
  }
  if(order.kind!=='wait') {
    if(!assets.includes(order.item)) return '先选一项可以买卖的对象。'
    if(order.limit!=null&&order.limit!==prices[order.item]) return '本题用这一眼看到的报价。'
    const first=place(order.item,order.lots,order.kind!=='buy')
    if(order.kind==='swap') {
      if(first.filled) place(order.to,order.buyLots,false)
      else receipts.push({kind:'buy',item:order.to,lots:order.buyLots,limit:prices[order.to],
        price:null,filled:false,reason:'前一笔没卖成，取消买入。',fees:0,amount:0,tax:0,transfer:0,commission:0,net:0,short:0})
    }
  }
  const value=phase==='pm'?(cents(account.cash)+cents(marketValue(account.held,prices)))/100:null
  const riskQuote=order.kind==='swap'&&!receipts[0].filled?undefined:quote
  const followed=!riskQuote?.excess&&matches(order,expected)
  const status=skip?'只查看':followed?'照做':'破例'
  run.moves.push({time,day,phase,account,receipts,order:structuredClone(order),expected,
    reason:skip?'':reason.trim(),fact:skip?'':fact.trim(),version:version.sheet.version,condition,
    ...(riskQuote?{riskQuote}:{}),followed,counted:!skip,value,status,announcement:time===9?cancelled:''})
  return ''
}

/** @param {Move} m */
export const pendingA=m=>m.counted&&(!m.reason||!m.fact)

/** @param {Run} run */
export function supplement(run,time,reason,fact) {
  const move=run.moves[time]
  if(!move||!pendingA(move)) return '这一眼的记录已经写全。'
  if(!reason.trim()&&!move.reason||!fact.trim()&&!move.fact) return '请补齐当时的理由和事实。'
  move.reason ||= reason.trim()
  move.fact ||= fact.trim()
  return ''
}

// 旧版只比动作。用原版计划和当时报价复核，原回单和已签的结论一字不改。
/** @param {Run} run @param {Move} move @returns {Move} */
export function reviewedMove(run,move) {
  if(!move.counted) return move
  const buy=move.receipts.find(r=>r.kind==='buy')
  if(!buy) return move
  const sale=move.receipts.find(r=>r.kind==='sell')
  if(sale&&!sale.filled) return move
  const before=run.moves[move.time-1]?.account.cash??5000
  const cash=(cents(before)+cents(sale?.net??0))/100
  const limit=lossLimit(run,move.version)
  if(limit==null) return move.riskQuote?move:{...move,limitUnknown:true}
  const quote=fullLoss(buy.item,buy.limit,buy.lots,limit,cash)
  return quote?.excess?{...move,riskQuote:quote,followed:false,status:'破例'}:move
}

export const fundShares=2400

/** 两份宽基都按首日 2 元试算，只改变买入份数。首笔预算只取已经看到的成交。 */
function sameBudget(moves,price) {
  const budget=moves.flatMap(m=>m.receipts).find(r=>r.filled&&r.kind==='buy')?.net??0
  const lots=Math.floor(Math.max(0,cents(budget)-500)/20000)
  const cost=feeA(3,2,lots).net
  const cash=500000-cents(cost)
  return {budget,cost,cash:cash/100,shares:lots*100,value:(cash+lots*100*cents(price))/100}
}

/** 独立模拟。第 3 天收盘才触线，第 4 天按同价全成，不读写正式账户。 */
export function lossPaperA() {
  const account={cash:5000,held:[0,0,0,0],available:[0,0,0,0]}
  postLeg(account,0,4,false,10,10,10)
  const values=[10,9.6,9.2].map(price=>(cents(account.cash)+account.held[0]*cents(price))/100)
  const loss=(500000-cents(values.at(-1)))/100
  account.available=[...account.held]
  const sale=postLeg(account,0,4,true,9.2,9.2,9.2)
  return {values,loss,sale,cash:account.cash,held:account.held[0]}
}

/** @param {Run} run */
export function auditA(run,day) {
  if(!Number.isInteger(day)||day<1||day*2>run.moves.length) throw RangeError('只能回看已经收盘的日子。')
  const entries=run.moves.slice((day-1)*2,day*2).map(move=>reviewedMove(run,move))
  const {account,value}=entries[1]
  const prices=assets.map(i=>dataFor(run)[i][day])
  const fund=(500000-cents(feeA(3,2,fundShares/100).net)+fundShares*cents(prices[3]))/100
  const matched=sameBudget(run.moves.slice(0,day*2),prices[3])
  return {...structuredClone(account),matched,entries:structuredClone(entries),prices,value,fund,difference:(cents(value)-cents(fund))/100}
}

/** 回看复查日的版本，不带入后来的消息或持仓。
 * @param {Run} run @param {number} day */
export function reviewAt(run,day) {
  const close=run.moves[day*2-1]
  if(!close||close.phase!=='pm') return undefined
  const plan=run.versions[close.version-1]?.plan
  if(plan?.review!=='第 '+day+' 天收盘') return undefined
  const facts=auditA(run,day)
  const item=plan.item
  const position=item===4?'账户现金 '+money(facts.cash)+' 元。':
    names[item]+' 收 '+money(facts.prices[item])+' 元，持有 '+whole(facts.held[item])+(item===3?' 份。':' 股。')
  const news=item===0&&run.moves.slice(0,2*day).some(m=>m.announcement)?cancelled:''
  return {basis:plan.basis,known:news+position+'净值 '+money(facts.value)+' 元。',note:run.reviews?.[day]??''}
}

/** 收盘时核对理由，不另造一眼交易或改签原计划。
 * @param {Run} run @param {number} day @param {string} note */
export function writeReview(run,day,note) {
  const review=reviewAt(run,day)
  if(!review||review.note||run.certificate) return '这次复查已经结束。'
  if(!note?.trim()) return '请记一句还要等什么，或下次改什么。'
  const saved=run.reviews??={}
  saved[day]=note.trim()
  return ''
}

/** @param {Run} run @returns {import('./docket.js').Stats} */
export function statsA(run) {
  if(run.certificate) return structuredClone(run.certificate.stats)
  const counted=run.moves.filter(m=>countsForExecution(run,m)).map(m=>reviewedMove(run,m))
  const followed=counted.filter(m=>m.followed).length
  const total=counted.length
  const values=run.moves.filter(m=>m.value!=null).map(m=>m.value)
  const exceptions=counted.filter(m=>!m.followed).map(m=>
    at(m.day,m.phase)+'，'+(m.riskQuote?.excess?excessText(m.riskQuote):'约好'+orderText(m.expected)+'，')+
      '实际'+orderText(m.order)+'。'+(m.reason||'待补')+'，'+(m.fact||'待补'))
  return {total,followed,rate:rateOf(followed,total),drawdown:drawdown([5000,...values]),exceptions}
}

/** @param {Run} run */
export function markAudit(run) {
  if(run.moves.length!==20||run.moves.some(pendingA)) return false
  return run.audited=true
}

/** @param {Run} run @param {Closing} closing @param {any} [db] */
export function signClosing(run,closing,db) {
  if(run.certificate) return '已经签过，原记录保留。'
  if(run.moves.length!==20||run.moves.some(pendingA)) return '请查完所有回单，补齐当时的理由和事实。'
  const error=limitIssue(closing,true)
  if(error) return error
  if (reservePurpose(closing.usage)&&closing.usage.startsWith('近期不用'))
    return '请回到用途核对，生活费或应急款要预留。'+sparePurposeHint
  if ((reservePurpose(closing.usage)||closing.usage.startsWith('近期要用'))&&closing.budget>0)
    return '这笔钱近期要用，含费拟用金额必须是 0 元。'+(reservePurpose(closing.usage)?sparePurposeHint:'')
  if (closing.budget>0&&!realMoneyGate(db,'A').ok) return realMoneyZero
  run.certificate=conclude(run.versions.at(-1).sheet,statsA(run),closing,run.number)
  return ''
}

/** 只创建供试算的副本。后续标价按步产生，不在它的状态里预装未到日的价格。 */
export function demoA(path,breach=false,upto=20) {
  const run=newRun(path+1)
  saveAim(run,{deadline:'明年六月底前不用',limit:1200,item:0,basis:'现有订单够做两个月'})
  for(let time=0;time<upto;time++) {
    if(time===0||time===6) signPlan(run,{...planOf(run),risk:riskA(run)},time?'核过持有数，一起少一成':'按开盘前写的条件')
    const {expected,condition}=aNow(run)
    const wait=breach&&expected.kind==='sell'
    submitA(run,wait?{kind:'wait'}:expected,wait?'临时改意':expected.kind==='wait'?'还没到':'原条件到了',condition,time)
  }
  return run
}

/** 章末为另一份独立账户。两张股票的报价互不替代。 */
export function aSwapCase(group,buy,sell,another) {
  const account={cash:2000,held:[0,0,0,0],available:[0,0,0,0]}
  const first=buy?postLeg(account,0,1,false,10,10,10):null
  const initial=account.cash
  account.available=[...account.held]
  const original=group?11:9
  const other=group?9.5:10.5
  const exit=sell?postLeg(account,0,1,true,original,10,original,!group):null
  const after=account.cash
  const entry=another?postLeg(account,1,1,false,10,10,10):null
  const value=(cents(account.cash)+cents(marketValue(account.held,[original,other,0,0])))/100
  return {first,exit,entry,original,other,initial,after,value,account}
}

/** 同一遍须有决策、复盘和自查。账户可以一直留现金，报单没成不扣执行分。 */
export function graduationPassed(routes,book) {
  return !!book?.runs?.some(run=>run.moves.length===20&&run.certificate&&run.audited&&!run.moves.some(pendingA))&&
    [0,1].every(group=>routes.some(key=>key.startsWith(group+'/')&&/^[01](?:\/[01]){6}$/.test(key)))
}
