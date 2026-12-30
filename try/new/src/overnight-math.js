import {money} from './numbers.js'
import {realMoneyGate,realMoneyZero} from './real-money.js'
import {sealSheet,drawdown,rateOf,conclude,limitIssue,reservePurpose,sparePurposeHint} from './docket.js'

/** 对课文、回单、图表用美元和股，记账用整数美分和百分之一股。
 * @typedef {import('./docket.js').Sheet} Sheet
 * @typedef {import('./docket.js').Closing} Closing
 * @typedef {import('./docket.js').Certificate} Certificate
 * @typedef {'pre'|'regular'|'after'} Session
 * @typedef {{kind:'wait'|'amount'|'buy'|'sell'|'open'|'stop'|'floor'|'keep'|'cancel',item?:number,budget?:number,shares?:number,session?:Session,limit?:number,trigger?:number,days?:number}} Order
 * @typedef {{deadline:string,tolerance:number,item:number,basis:string,entry:Order,exit:string,reserve:string,stress:number,
 *   review:string,stop:number,stopNote:string,report:Order,target:number,worst:number,next?:Order,nextDay?:number}} Plan
 * @typedef {{order:Order,expires:number,triggered:boolean}} LiveOrder
 * @typedef {{cash:number,pending:number,held:number[],live:LiveOrder|null}} Account
 * @typedef {{before:number,regular:number[],after:number|null,close:number,previous:number}} Tape
 * @typedef {{status:string,reason:string,filled:boolean,rejected:boolean,triggered:boolean,triggerAt:string,triggerPrice:number|null,
 *   time:string,price:number|null,shares:number,fee:number,amount:number,net:number,short:number,expires:number}} Receipt
 * @typedef {{day:number,version:number,signedAt:string,order:Order,expected:Order,actual:Order,followed:boolean,
 *   reason:string,fact:string,fallback:string,condition:string,receipt:Receipt,prices:number[],index:number,
 *   account:Account,value:number,unresolved:string,report?:{current:number,next:number}}} Move
 * @typedef {{number:number,versions:{plan:Plan,sheet:Sheet,from:number,pendingReport?:boolean}[],moves:Move[],audited?:boolean,certificate?:Certificate}} Run
 * @typedef {{run:Run,prior?:Sheet,demo:boolean,save:()=>void}} NightContext
 * @typedef {(state:import('./experiment.js').Experiment,save:()=>void,ctx:NightContext)=>HTMLElement} NightLab
 */

export const names=['71 号','72 号','73 号','宽基','现金']
export const startPrices=[40,16,25,20]

/** @returns {Run} */
export function newNight(number=1) {
  return {number,versions:[],moves:[]}
}


// 每组第一格为起始昨收。对外的日线、回单都只截到签过单的那天。
const paths=[
  [
    [40,40,42,42,40,40,31,29,27,26,25],
    [16,16,17,17,16,16,15,14,15,16,17],
    [25,26,25,25,24,25,24,23,22,23,22],
    [20,20,20,20,19,20,19,18,19,19,18],
    [2000,2000,2000,2000,1880,1990,1930,1880,1900,1860,1810]
  ],[
    [40,40,42,42,40,40,42,45,46,50,52],
    [16,16,17,17,16,16,17,18,18,17,16],
    [25,26,25,25,24,25,26,27,28,29,30],
    [20,20,20,20,19,20,21,21,20,21,22],
    [2000,2000,2000,2000,1880,1990,2050,2100,2070,2120,2160]
  ]
]
const route=run=>(run.number-1)%2
const assets=[0,1,2,3]
const ticks=['09:30','14:00','15:59']
const sessions={pre:'盘前',regular:'常规盘',after:'盘后'}
const cents=n=>Math.round(n*100)
const asDollars=n=>n/100
const valid=n=>Number.isFinite(n)&&n>=0&&Number.isSafeInteger(cents(n))&&Math.abs(n*100-cents(n))<1e-6
const positive=n=>Number.isSafeInteger(n)&&n>0
const usd=n=>money(n,Number.isInteger(n)?0:2)+' 美元'
const shares=n=>money(n,Number.isInteger(n)?0:2)+' 股'
const buying=order=>order.kind==='amount'||order.kind==='buy'
const conditional=order=>order.kind==='stop'||order.kind==='floor'
const totalCost=order=>order.kind==='amount'?order.budget+1:order.kind==='buy'?order.shares*order.limit+1:0
const marketCents=(held,prices)=>held.reduce((sum,q,i)=>sum+cents(q)*prices[i],0)

/** @returns {Account} */
function initialAccount() {
  return {cash:300,pending:0,held:[0,0,0,0],live:null}
}

/** @param {Account} account */
function freeShares(account) {
  const order=account.live?.order
  return account.held.map((n,i)=>asDollars(cents(n)-(order?.item===i?cents(order.shares):0)))
}

/** @returns {Tape} */
function tapeAt(path,day,item) {
  const row=paths[path][item]
  const previous=row[day-1],close=row[day]
  const regular=day===6&&item===0?(path?[48,34,42]:[30,28,31]):[previous,close,close]
  const before=day===2&&item===1?15:day===6&&item===0?(path?47:29):regular[0]
  const after=day===2&&item===1?18:day===3&&item===2?null:day===5&&item===0?(path?47:29):close
  return {before,regular,after,close,previous}
}

/** @param {Run} run */
export function nightTape(run,day,item) {
  if(!positive(day)||day>run.moves.length||!assets.includes(item)) throw RangeError('只能看已签过的那天和指定的股票。')
  return tapeAt(route(run),day,item)
}

function bar(day,tape,volume) {
  const {regular,close,previous}=tape
  return {label:'第 '+day+' 天',open:regular[0],high:Math.max(...regular),low:Math.min(...regular),close,previous,volume}
}

/** @param {Run} run @returns {import('./market-chart.js').Bar[]} */
export function nightBars(run,item,upto=run.moves.length) {
  return run.moves.slice(0,Math.max(0,upto)).map(({day})=>bar(day,nightTape(run,day,item),200+day))
}

/** 本题开盘价和预算为正整美元。股数向下取到百分之一，不能四舍五入超支。 */
export function amountLot(budget,price) {
  if(!positive(budget)||!positive(price)||!Number.isSafeInteger(100*budget))
    throw RangeError('请填正整美元。')
  const units=Math.floor((budget*100)/price)
  return {shares:units/100,amount:units*price/100,left:(budget*100-units*price)/100}
}

const emptyReceipt=()=>/** @type {Receipt} */ ({status:'未发单',reason:'',filled:false,rejected:false,
  triggered:false,triggerAt:'',triggerPrice:null,time:'',price:null,shares:0,fee:0,amount:0,net:0,short:0,expires:0})

/** 一份模拟委托只看这晚选中的时段。进入本函数时就先交收上晚卖款。
 * @param {Account} last @param {Order} instruction @param {number} day
 * @param {(item:number)=>Tape} quote */
export function overnightTrade(last,instruction,day,quote) {
  const account=structuredClone(last)
  account.cash=(cents(account.cash)+cents(account.pending))/100
  account.pending=0
  const receipt=emptyReceipt()
  const previous=account.live
  const keeping=instruction.kind==='keep'
  const actual=structuredClone(keeping&&previous?previous.order:instruction)
  const result={account,receipt,actual}
  const reject=(reason,short=0)=>{
    Object.assign(receipt,{rejected:true,status:'拒单',reason,short})
    return result
  }
  // 续留时沿用原单、原到期日和触发状态。撤单或换单时先解除预留。
  if(instruction.kind==='wait'&&previous) return reject('还有一张跨日单，请明确选继续、撤回或换单。')
  account.live=null
  if(keeping&&!previous) return reject('没有仍有效的单。')
  if(actual.kind==='cancel') {
    if(!previous) return reject('没有待撤的单。')
    receipt.status='已撤回'
    return result
  }
  if(actual.kind==='wait') return result
  const {kind,item,limit,trigger,budget,days}=actual
  if(!assets.includes(item)) return reject('请选择一种股票或宽基。')
  const {regular,before,after,previous:prior}=quote(item)
  const isBuy=buying(actual)
  const isStop=conditional(actual)
  const isLimit=kind==='buy'||kind==='sell'
  const session=isLimit?actual.session??'regular':'regular'
  if(!['regular','pre','after'].includes(session)) return reject('请核对有效时段。')
  if(!isLimit&&actual.session&&actual.session!=='regular') return reject('这类单只用常规时段。')
  let quantity=actual.shares
  if(kind==='amount') {
    if(!positive(budget)||!Number.isSafeInteger(budget*100)) return reject('预算要填正整美元。')
    quantity=amountLot(budget,regular[0]).shares
    if(!quantity) return reject('这笔预算买不到百分之一股。')
  } else {
    if(!quantity||!valid(quantity)) return reject('股数要大于零，最多两位小数。')
    if(kind!=='open'&&!positive(quantity)) return reject('这种单只能按整股报。')
  }
  if(isLimit&&(!positive(limit)||limit>100)) return reject('限价要填 1 至 100 的整数。')
  if(isStop) {
    if(!positive(trigger)||(!keeping&&trigger>=prior)) return reject('触发价要低于昨收，填正整数。')
    if(kind==='floor'&&(!positive(limit)||limit>trigger)) return reject('卖出底价不能高过触发价，请填正整数。')
    const expires=keeping?previous.expires:day+days-1
    if(![1,2].includes(days)||expires>10||expires<day) return reject('请核有效期，最晚到第 10 天。')
    receipt.expires=expires
    receipt.triggered=keeping&&previous.triggered
  } else if(!isLimit&&kind!=='amount'&&kind!=='open') return reject('请检查单型。')
  else receipt.expires=day
  const required=totalCost(actual)
  if(isBuy&&(!valid(required)||required>account.cash)) {
    const short=valid(required)?(cents(required)-cents(account.cash))/100:0
    return reject('已交收钱不够。'+(short?'连费用还差 '+usd(short)+'。':'请核对金额。'),short)
  }
  if(!isBuy&&quantity>account.held[item])
    return reject('这笔要卖的股数超过持股，还差 '+shares((cents(quantity)-cents(account.held[item]))/100)+'。')
  const quotes=session==='regular'?regular:session==='pre'?[before]:[after]
  for(const [i,p] of quotes.entries()) {
    const time=session==='regular'?ticks[i]:session==='pre'?'08:00':'17:00'
    if(p==null) {
      receipt.reason=isBuy?'没有卖家。':'没有买家。'
      break
    }
    if(isLimit&&(isBuy?p>limit:p<limit)) continue
    if(isStop) {
      if(!receipt.triggered&&p<=trigger) {
        receipt.triggered=true
        receipt.triggerAt=time
        receipt.triggerPrice=p
      }
      if(!receipt.triggered||kind==='floor'&&p<limit) continue
    }
    const units=cents(quantity)
    const gross=units*p
    const net=isBuy?gross+100:gross-100
    if(!isBuy&&net<0&&cents(account.cash)+net<0)
      return reject('这笔卖款不够付费，手里的已交收钱也不够。',(-net-cents(account.cash))/100)
    account.held[item]=(cents(account.held[item])+(isBuy?units:-units))/100
    if(isBuy||net<0) account.cash=(cents(account.cash)+(isBuy?-net:net))/100
    else account.pending=net/100
    Object.assign(receipt,{filled:true,status:'已成交',time,price:p,shares:quantity,amount:gross/100,net:net/100,fee:1})
    return result
  }
  const carries=isStop&&receipt.expires>day
  if(carries) account.live={order:structuredClone(actual),expires:receipt.expires,triggered:receipt.triggered}
  receipt.status=(isStop?(receipt.triggered?'已触发未卖出':'未触发'):'未成交')+(carries?'，留到明天':'，到期')
  receipt.reason ||= isStop?(receipt.triggered?'触发后还没有够到底价的买家。':'常规盘没有触发。'):
    '有效时段内没有合适的对手价。'
  return result
}

export function paperSession(day,session,limit,cash=300) {
  if(![2,3].includes(day)) throw RangeError('请选择第二天或第三天。')
  const item=day-1
  const tape=tapeAt(0,day,item)
  const {receipt,account}=overnightTrade({...initialAccount(),cash},{kind:'buy',item,shares:1,session,limit},day,()=>tape)
  return {tape,receipt,account,paid:receipt.net}
}

export const settlement=index=>index===2?{cash:40,pending:0}:{cash:0,pending:40}

/** @param {Run} run @returns {Plan} */
export function planOf(run) {
  const latest=run.versions.at(-1)
  if(latest) return structuredClone(latest.plan)
  return {deadline:'明年六月之后',tolerance:90,item:0,basis:'等今年的维修合同续约',
    entry:{kind:'amount',item:0,budget:80},exit:'合同不续或退出单触发，没卖掉下晚再查。',
    reserve:'',stress:0,review:'第六天醒来，另在第十天收盘核总账。',
    stop:280,stopNote:'付款日提前也停止新买，旧股照原来的退出条件查。',
    report:{kind:'stop',item:0,shares:2,trigger:38,days:2},target:2,worst:80}
}

/** @param {Order} order */
export function orderText(order) {
  const {kind,item,budget,limit,trigger,days,session}=order
  if(kind==='wait') return '今晚不发'
  if(kind==='keep') return '继续等原单'
  if(kind==='cancel') return '撤回原单'
  const name=names[item]??'待选'
  if(kind==='amount') return '常规开盘用 '+usd(budget)+'买 '+name+'，另留费用'
  const lot=name+' '+shares(order.shares)
  if(kind==='open') return '常规开盘卖 '+lot
  if(conditional(order)) return '常规盘到 '+usd(trigger)+'或更低就卖 '+lot+
    (kind==='floor'?'，最低 '+usd(limit):'，按买家出价')+(days===2?'，再留一个常规日':'，当天收盘止')
  return '只在'+sessions[session??'regular']+(kind==='buy'?'买 ':'卖 ')+lot+
    (kind==='buy'?'，最高 ':'，最低 ')+usd(limit)
}

/** @param {Plan} draft */
function signedLines(draft,from) {
  const {entry,item,exit,reserve,stress,review,stop,stopNote,report,target,worst,next,nextDay}=draft
  const waiting=item===4
  const action=waiting?'这笔钱先留在账户，复查前不下单。':'首日'+orderText(entry)+'。未成不补。'
  const event=from>=5?'第五晚'+orderText(report)+'。愿留 '+shares(target)+'，最坏可能少 '+usd(worst)+'。':''
  const change=next&&nextDay?'第 '+nextDay+' 晚'+orderText(next)+'。':''
  return [draft.deadline,usd(draft.tolerance),names[item]+'，'+draft.basis,
    action+event+change+'其他夜晚照旧。',exit,
    from<5?'':'第 4 天收盘一起少五分之一，会少 '+usd(stress)+'。',
    reserve,from>=5?review:'',from>=5?'第 4 天起，日终净值低于或等于 '+usd(stop)+' 就停止新买。'+stopNote:'']
}

/** 只能追加版本，不回写前一晚。签好的一版有独立副本，任务单和回单均留版本号。
 * @param {Run} run @param {Plan} draft @param {string} reason */
export function signPlan(run,draft,reason,pendingReport=false) {
  const from=run.moves.length+1
  if(from>10||run.certificate) return '十晚都签完了，留下原来的记录。'
  if(![reason,draft.deadline,draft.basis,draft.exit].every(line=>line?.trim())) return '请补齐当时的依据和退出安排。'
  if(!valid(draft.tolerance)||!names[draft.item]) return '请核对承受额和对象。'
  if(draft.item===4&&draft.entry.kind!=='wait') return '选了留现金，第一晚先不发单。'
  if(draft.entry.kind!=='wait'&&(!buying(draft.entry)||draft.item!==draft.entry.item)) return '首笔买入请对好资料上的对象。'
  if(from>1&&!draft.reserve.trim()) return '先写下没买的钱放哪儿。'
  if(pendingReport&&from!==5) return '只有第四晚能先写财报前的打算。'
  if(from>=5&&!pendingReport) {
    if(!draft.review.trim()||!draft.stopNote.trim()) return '请写明复查时间和停止新买的条件。'
    if(![draft.stop,draft.stress,draft.target,draft.worst].every(valid)) return '请核对持股和能承受的金额，最多两位小数。'
  }
  if(draft.next&&draft.nextDay>from) return '新约定要从下一次还没有签的晚上开始。'
  const plan=structuredClone(draft)
  // 第四晚改明晚的单，只签下追加的打算。第五晚过完压力试算才把财报决定签进九句话。
  const sheet=sealSheet('U',run.versions.length+1,signedLines(plan,pendingReport?4:from),reason)
  run.versions.push({sheet,from,plan,pendingReport})
  return ''
}

/** 触发价和底价只用昨晚已知的数。换股或改触发价时再算一次。
 * @param {number} trigger */
export function floorPrice(trigger) {
  return Math.max(1,trigger-1)
}

/** @param {Order['kind']} kind @param {number} held @param {number} previous */
export function orderInputs(kind,held,previous) {
  const trigger=Math.max(1,Math.floor(previous)-2)
  const whole=Math.floor(held)
  const stop=kind==='stop'||kind==='floor'
  const shares=kind==='open'?String(held||1):whole?String(whole):stop?'':'1'
  return {shares,trigger:String(trigger),limit:String(kind==='floor'?floorPrice(trigger):Math.floor(previous))}
}

/** 填单时先纠正止损单。成交引擎仍独立核验，保留既有的拒单回单。
 * @param {Order} order @param {number} previous @param {number} held */
export function stopIssue(order,previous,held,checkFloor=true) {
  if (!conditional(order)) return ''
  if (!positive(order.trigger)||order.trigger>=previous) return '触发价要低于昨收，填正整数。'
  if (held<1) return '没有可卖的整股。碎股可改用常规开盘卖。'
  if (!positive(order.shares)||order.shares>Math.floor(held)) return '止损数量填正整数，最多 '+Math.floor(held)+' 股。'
  if (checkFloor&&order.kind==='floor'&&(!positive(order.limit)||order.limit>order.trigger))
    return '最低卖价不能高过触发价，请填正整数。'
  return ''
}

/** @param {Order} a @param {Order} b */
export function sameNightOrder(a,b) {
  if(a.kind!==b.kind) return false
  if(['keep','cancel','wait'].includes(a.kind)) return true
  if(a.item!==b.item) return false
  if(a.kind==='amount') return a.budget===b.budget
  if(a.shares!==b.shares) return false
  if(a.kind==='open') return true
  if(conditional(a)) return a.trigger===b.trigger&&a.days===b.days&&(a.kind!=='floor'||a.limit===b.limit)
  return a.limit===b.limit&&(a.session??'regular')===(b.session??'regular')
}

/** @param {Run} run */
export function nightNow(run) {
  const day=run.moves.length+1
  const prev=run.moves.at(-1)
  const prices=[...(prev?.prices??startPrices)]
  const index=prev?.index??2000
  const account=structuredClone(prev?.account??initialAccount())
  const available=freeShares(account)
  const plan=planOf(run)
  const latest=run.versions.at(-1)
  const hasReport=latest?.from>=5&&!latest.pendingReport
  const stopped=hasReport&&run.moves.slice(3).some(move=>move.value<=plan.stop)
  /** @type {Order} */
  let expected={kind:'wait'}
  let condition='没有另约，今晚保持现状。'
  if(day===1) {
    expected=plan.entry
    condition=plan.basis+'。'+orderText(expected)+'。'
  } else if(account.live) {
    expected={kind:'keep'}
    condition='原单还在有效期。'+orderText(account.live.order)+'。'
  } else if(day===5&&!hasReport) {
    condition='财报还没出，今晚的委托等你确认。'
  } else if(day===5) {
    expected=plan.report
    condition='第五晚按财报前的约定，'+orderText(expected)+'。'
  }
  if(plan.next&&plan.nextDay===day&&(!account.live||!buying(plan.next))) {
    expected=plan.next
    condition='按追加的约定，'+orderText(expected)+'。'
  }
  if(stopped&&buying(expected)) {
    expected={kind:'wait'}
    condition='已到停止新买的条件，这晚不再买。'
  }
  return {day,plan,account,available,prices,index,expected,condition,stopped}
}

/** 签第五晚前只用现价、自己的上限与假设价格，绝不查询第五天的成交。
 * @param {Run} run @param {Order} order */
export function riskU(run,order) {
  const {account,prices}=nightNow(run)
  const inventory=marketCents(account.held,prices)
  const held=account.held[0]
  const intent=order.kind==='keep'?account.live?.order??order:order
  const selling=intent.kind==='open'||intent.kind==='sell'
  const size=selling&&valid(intent.shares)?Math.min(intent.shares,account.held[intent.item]??0):0
  const remain=(cents(held)-(intent.item===0?cents(size):0))/100
  const added=buying(intent)&&valid(totalCost(intent))?totalCost(intent):0
  const failed=inventory/100
  const removed=size?cents(size)*(intent.kind==='sell'?intent.limit:prices[intent.item])-100:0
  const zero=Math.max(0,inventory-removed+cents(added))/100
  return {stress:Math.round(inventory/5)/100,held,remain,fail:held,zero,failed,worst:Math.max(zero,failed),
    fall:Math.max(0,prices[0]-32)*cents(remain)/100,added}
}

// 只算 71 号。条件单按触发且全成试算，未成的风险仍由 riskU 单列。
/** @param {Run} run @param {Order} order @param {number} target */
export function reportTarget(run,order,target) {
  const {account}=nightNow(run)
  const intent=order.kind==='keep'?account.live?.order??order:order
  let remain=account.held[0]
  if(intent.item===0) {
    if(intent.kind==='amount') remain=null
    else if(valid(intent.shares)) {
      const delta=cents(intent.shares)*(buying(intent)?1:-1)
      remain=(cents(remain)+delta)/100
      if(remain<0) remain=null
    }
  }
  const matches=remain!=null&&cents(remain)===cents(target)
  const detail=remain==null?'这张单无法确认目标余股':('委托全成后留 '+shares(remain))
  return {remain,matches,issue:matches?'':'71 号目标留 '+shares(target)+'，'+detail+'。'}
}

/** 用签字前的持仓、收盘价和当时的那版约定。动作相同也可能超过上限。
 * @param {Run} run @param {Order} order @param {Order} expected */
export function nightDiscipline(run,order,expected) {
  const matched=sameNightOrder(order,expected)
  const {tolerance,target}=planOf(run)
  const issue=run.moves.length===4?reportTarget(run,order,target).issue:''
  const purchase=buying(order)
  const risk=run.moves.length===4||purchase?riskU(run,order):null
  const over=risk?Math.max(0,cents(risk.worst)-cents(tolerance))/100:0
  // 签前比较委托上限。现金不足时会拒单，不能把拟买金额说成账户实际能亏的钱。
  const label=purchase?'持仓加含费拟买上限':'当时最坏损失'
  const failedSale=risk&&['open','sell','stop','floor','keep'].includes(order.kind)&&risk.failed===risk.worst
  const basis=purchase?label+'共 ':failedSale?'若没卖成，持股归零时最多损失 ':'按委托试算，最坏损失 '
  const warning=over?basis+usd(risk.worst)+'，比承受额 '+usd(tolerance)+'多 '+usd(over):''
  return {matched,tolerance,risk,over,label,warning,issue,followed:matched&&!over&&!issue}
}

/** 对已签的旧回单也能还原。当夜之后的仓位、报价和新版本不能参与。
 * @param {Run} run @param {Move} move */
export function disciplineAt(run,move) {
  const before={...run,moves:run.moves.slice(0,move.day-1),
    versions:run.versions.filter(row=>row.sheet.version<=move.version)}
  const check=nightDiscipline(before,move.order,move.expected)
  const excess=check.warning?(check.matched?'动作和原约相同。':'动作和原约不同。')+check.warning+'，记破例。':''
  // 已签回单依照当时的判定。新版在签署时把余股差异写进当晚条件。
  const mismatch=check.issue&&move.condition.includes(check.issue)?check.issue:''
  return {...check,followed:move.followed,excess:mismatch+excess}
}

/** 只有在读者签下当时的事实、依据、未成安排以后，才取这晚的新报价。
 * @param {Run} run @param {Order} order */
export function submitNight(run,order,reason,fact,fallback,day) {
  if(day!==run.moves.length+1||!positive(day)||day>10) return '这一晚已经签过，回单只记一次。'
  if(!run.versions.length) return '请先签下自己的约定。'
  const {plan,sheet}=run.versions.at(-1)
  if(day===2&&!plan.reserve.trim()||day===5&&(run.versions.at(-1).from!==5||run.versions.at(-1).pendingReport)) return '先补好今晚的决策单。'
  if(![reason,fact,fallback].every(line=>line?.trim())) return '请留下看见的事实、依据和未成交安排。'
  const now=nightNow(run)
  if(now.account.live&&order.kind==='wait') return '请明确继续等、撤回或换单。'
  if(!now.account.live&&['keep','cancel'].includes(order.kind)) return '没有需要处理的旧单。'
  const path=route(run)
  const {expected,condition}=now
  const {followed,over,issue}=nightDiscipline(run,order,expected)
  const {account,receipt,actual}=overnightTrade(now.account,order,day,item=>tapeAt(path,day,item))
  const prices=assets.map(item=>paths[path][item][day])
  const index=paths[path][4][day]
  const value=(cents(account.cash)+cents(account.pending)+marketCents(account.held,prices))/100
  const unresolved=receipt.rejected?receipt.reason:account.live?'还有一张单在等。':
    conditional(actual)&&!receipt.filled?'股票还在，退出没有成交。':''
  /** @type {Move} */
  const move={day,version:sheet.version,signedAt:new Date().toISOString(),order:structuredClone(order),expected,actual,
    followed,reason,fact,fallback,condition:condition+issue+(over?'按委托试算，比承受额多 '+usd(over)+'。':''),receipt,prices,index,
    account,value,unresolved}
  if(day===5) move.report=path?{current:1,next:3}:{current:3,next:1}
  run.moves.push(move)
  return ''
}

/** 比较基准与本人的账户取同一天。买入宽基用 299 美元，另付手续费 1 美元。
 * @param {Run} run */
export function auditU(run,day) {
  if(!positive(day)||day>run.moves.length) throw RangeError('这天还没有晨间回单。')
  const move=structuredClone(run.moves[day-1])
  const {prices,value,account}=move
  const fund=amountLot(299,startPrices[3]).shares
  const mark=cents(fund)*prices[3]
  return {...account,move,prices,value,inventory:marketCents(account.held,prices)/100,
    fund:mark/100,difference:(cents(value)-mark)/100}
}

/** @param {Run} run @returns {import('./docket.js').Stats} */
export function statsU(run) {
  const total=run.moves.length
  const followed=run.moves.filter(move=>move.followed).length
  const exceptions=run.moves.filter(move=>!move.followed).map(move=>
    '第 '+move.day+' 晚，原约'+orderText(move.expected)+'，实际'+orderText(move.order)+'。'+(disciplineAt(run,move).excess||move.condition)+' '+move.reason+'，'+move.fact)
  return {total,followed,rate:rateOf(followed,total),drawdown:drawdown([300,...run.moves.map(m=>m.value)]),exceptions}
}

/** @param {Run} run */
function completeU(run) {
  return run.moves.length===10&&run.moves.every((m,i)=>m.day===i+1&&m.fact.trim()&&m.reason.trim()&&m.fallback.trim()&&
    run.versions.some(row=>row.sheet.version===m.version&&row.from<=m.day))&&!run.moves[9].account.live
}

/** @param {Run} run */
export function markAudit(run) {
  if(!completeU(run)) return false
  return run.audited=true
}

/** 新签单按读者本地日历检查，不用可能跨日的 UTC 日期。 */
export function localReviewDay(now=new Date()) {
  return [now.getFullYear(),now.getMonth()+1,now.getDate()].map(n=>String(n).padStart(2,'0')).join('-')
}

export {reservePurpose} from './docket.js'

/** @param {Run} run @param {Closing} closing @param {any} [db] */
export function signClosing(run,closing,db) {
  if(run.certificate) return '已经签过，请保留这份原话。'
  if(!run.audited||!completeU(run)) return '请先核对十份回单和执行记录。'
  const error=limitIssue(closing)
  if(error) return error
  if (closing.date<localReviewDay()) return '复查日已过，请选当地今天或以后的日期。'
  if ((reservePurpose(closing.usage)||closing.usage.startsWith('近期要用'))&&closing.budget>0)
    return '这笔钱近期要用，含费拟用金额必须是 0 美元。'+(reservePurpose(closing.usage)?sparePurposeHint:'')
  if (reservePurpose(closing.usage)&&closing.usage.startsWith('近期不用')) return '生活费或应急款请按近期要用预留。'+sparePurposeHint
  if (closing.budget>0&&closing.living!==false) return '请先确认全失是否影响生活。会影响就填零美元。'
  if (closing.budget>0&&!realMoneyGate(db,'U').ok) return realMoneyZero
  run.certificate=conclude(run.versions.at(-1).sheet,statsU(run),closing,run.number)
  return ''
}

/** 各个试纸与重放都是新副本。只演到指定的日期，没有执行后的未来数据。
 * @param {number} path @param {'stop'|'floor'|'hold'|'cash'|'day'|'fund'} [mode] */
export function demoU(path,mode='stop',upto=10) {
  const run=newNight(path+1)
  const cash=mode==='cash'
  const fund=mode==='fund'
  const plan=planOf(run)
  if(cash||fund) {
    plan.item=cash?4:3
    plan.basis=cash?'还没看懂钱怎么交清，先放现金。':'只用宽基作同日比较。'
    plan.entry=cash?{kind:'wait'}:{kind:'amount',item:3,budget:299}
    plan.exit=cash?'复查时还没看懂就继续停。':'到第十天再核对。'
    plan.tolerance=cash?0:300
    plan.report={kind:'wait'}
  } else if(mode==='floor') plan.report={...plan.report,kind:'floor',limit:37}
  else if(mode==='day') plan.report.days=1
  for(let day=1;day<=upto;day++) {
    if(day===2) plan.reserve='留在账户里，不计利息。'
    if(day===5) {
      const trial=riskU(run,plan.report)
      plan.stress=trial.stress
      plan.target=reportTarget(run,plan.report,0).remain
      plan.worst=trial.worst
    }
    if(day===1||day===2||day===5) {
      const error=signPlan(run,plan,day===1?'按首夜的约定':day===2?'留好未用的钱':'按现有持股核过风险')
      if(error) throw Error(error)
    }
    const {condition,expected}=nightNow(run)
    const cancel=mode==='hold'&&day===6
    const error=submitNight(run,cancel?{kind:'cancel'}:expected,cancel?'临时改意':'照原来的约定',
      condition,'没有成交，下晚再查。',day)
    if(error) throw Error(error)
  }
  return run
}

/** 章末独立的三天，只换后续和委托。已卖清仍报卖则拒绝，不从旧回单借股。 */
export function overnightCase(group,type,life,exit) {
  const prices=[[30,30,30],group?[35,24,29]:[21,20,22],group?[32,31,31]:[19,20,20]]
  const account={...initialAccount(),cash:10,held:[2,0,0,0]}
  const steps=[]
  for(let day=1;day<=3;day++) {
    const regular=prices[day-1]
    const close=regular[2]
    const previous=day===1?30:prices[day-2][2]
    const tape={regular,previous,close,before:regular[0],after:day===1?(group?35:20):close}
    /** @type {Order} */
    let order={kind:'wait'}
    if(day===1&&type) order={kind:type===2?'floor':'stop',item:0,shares:2,trigger:27,limit:26,days:life}
    if(day===2&&account.live) order={kind:'keep'}
    if(day===3&&exit) order={kind:'open',item:0,shares:2}
    const trade=overnightTrade(account,order,day,()=>tape)
    Object.assign(account,trade.account)
    const {cash,pending,held}=account
    steps.push({cash,pending,held:held[0],value:(cents(cash)+cents(pending)+cents(held[0])*close)/100,
      receipt:trade.receipt,bar:bar(day,tape,100),tape})
  }
  return steps
}

export function overnightPassed(routes,book) {
  return !!book?.runs?.some(run=>run.certificate&&run.audited&&completeU(run))&&
    [0,1].every(group=>routes.some(key=>key.startsWith(group+'/')&&/^[01]\/(?:0|[12]\/[01])\/[01]$/.test(key)))
}

/** 进入每一节前，只需走到前一节最后一个交易日。示范记录归本节所有。 */
export const priorDays=[0,0,1,3,4,5,10]

export function needsU(db,part) {
  return (db.graduation?.U?.runs?.at(-1)?.moves.length??0)<priorDays[part]
}
