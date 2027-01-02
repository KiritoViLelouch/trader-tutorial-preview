// A8 三天试算。课内账户与演练隔离。账上的价格、现金、费用都用整数分。
import {bill,lotSize} from './charges-math.js'
import {initialAccount} from './entry-math.js'
import {money,whole} from './numbers.js'

/** @typedef {'甲'|'乙'} Group */
/** @typedef {'开盘'|'可卖'|'上午'|'尾盘'|'收盘'} Goal */
/** @typedef {'买'|'卖'|'不'} Decision */
/** @typedef {{cash:number,shares:number,available:number}} Balance */
/** @typedef {{choice:Decision,price:number,after:Balance,charge:ReturnType<typeof bill>,
 *   shortage:number,reason:''|'钱不够'|'无可卖'}} Receipt */
/** @typedef {{time:string,before:Balance,receipt?:Receipt}} Look */
/** @typedef {{number:number,goal:Goal|null,opening:Balance,looks:Look[],closed:boolean}} Day */
/** @typedef {'today'|'looks'|'total'|'sale'|'funds'|'done'} Stage */
/** @typedef {{group:Group,days:Day[],stage:Stage,answers:{sale?:number,funds?:Group}}} Run */
/** @typedef {{group:Group,runs:Partial<Record<Group,Run>>,saved?:Run,prior?:Partial<Record<Group,Run>>}} Archive */
/** @typedef {{label:string,value:string,change?:number}} Reading */

export const maxLooks=5
export const times=['9:18','9:31','10:00','11:30','13:30','14:50','14:58','15:01']
export const questions={
  开盘:'今天的开盘价是多少？',
  可卖:'在标有“可决定”的时刻，下单前能卖几股？',
  上午:'上午最后一笔是多少钱？',
  尾盘:'快收盘时，屏幕上显示的是什么价？',
  收盘:'今天的收盘价是多少？'
}
const answers={
  开盘:['9:31'],上午:['11:30','13:30'],尾盘:['14:50','14:58'],收盘:['15:01']
}
const prices={
  甲:[
    {morning:1000,afternoon:950,close:950},
    {morning:940,afternoon:900,close:900},
    {morning:980,afternoon:960,close:960}
  ],
  乙:[
    {morning:1000,afternoon:1050,close:1050},
    {morning:1060,afternoon:1080,close:1080},
    {morning:980,afternoon:1000,close:1000}
  ]
}

export const yuan=cents=>money(cents/100)+' 元'
export const changeText=cents=>!cents?'和昨收一样':(cents>0?'涨 ':'跌 ')+money(Math.abs(cents)/100)+' 元'

/** @returns {Balance} 只取起始快照，不读读者当前的账户。 */
export function startBalance() {
  return {cash:initialAccount.cash*100,shares:initialAccount.shares,available:initialAccount.shares}
}

/** @param {Group} group @returns {Run} */
export function startRun(group) {
  if (!Object.hasOwn(prices,group)) throw RangeError('请选择甲组或乙组')
  return {group,days:[{number:1,goal:'收盘',opening:startBalance(),looks:[],closed:false}],stage:'today',answers:{}}
}

/** @param {Archive} archive @param {Group} group */
export function selectRun(archive,group) {
  const run=archive.runs[group] ??= startRun(group)
  archive.group=group
  return run
}

/** 另开一份，不修改已留存的流水，也不覆盖另一组。
 * @param {Archive} archive */
export function retryRun(archive) {
  const {group}=archive
  archive.prior ??= {}
  const old=archive.runs[group]
  if (old && (completeRun(old) || !completeRun(archive.prior[group]))) archive.prior[group]=old
  return archive.runs[group]=startRun(group)
}

/** @param {number} day @param {string} time */
export function isOpportunity(day,time) {
  return [1,2,3].includes(day) && (time==='10:00' || day<3 && time==='14:50')
}

/** 只有这次点到的时刻能读到这些字段。收盘价不从最新成交猜。
 * @param {Group} group @param {number} day @param {string} time @returns {Reading[]} */
export function screen(group,day,time) {
  const {morning,afternoon,close}=prices[group][day-1]
  const prev=day===1?1000:prices[group][day-2].close
  const field=(label,n)=>({label,value:yuan(n)})
  const previous=field('昨收',prev)
  const delta=n=>({label:'较昨收',value:changeText(n-prev),change:n-prev})
  switch (time) {
    case '9:18':return [field('试配参考价',prev),{label:'试配',value:'300 股'}]
    case '9:31':return [previous,field('开盘价',morning)]
    case '10:00':return [field('最新成交',morning),delta(morning)]
    case '11:30':return [field('上午末笔',morning),previous]
    case '13:30':return [field('上午末笔',morning),{label:'午后新增成交',value:'0 股'}]
    case '14:50':return [field('最新成交',afternoon),delta(afternoon)]
    case '14:58':return [field('试配参考价',afternoon),{label:'试配',value:'500 股'}]
    case '15:01':return [field('正式收盘价',close),delta(close)]
    default:throw RangeError('请选择时间条上的时刻')
  }
}

/** 当天新买的股数不能加进可卖。拒单和明确不动都不计费，保留各自的原因。
 * @param {Balance} before @param {number} price @param {Decision} choice @returns {Receipt} */
export function deal(before,price,choice) {
  if (!Number.isSafeInteger(price) || price<=0 || !['买','卖','不'].includes(choice)) throw RangeError('请核对单价和决定')
  const sell=choice==='卖'
  const required=bill(choice==='不'?0:price*lotSize,sell)
  const shortage=choice==='买'?Math.max(0,required.net-before.cash):0
  const reason=shortage?'钱不够':sell && before.available<lotSize?'无可卖':''
  const charge=reason?bill(0):required
  const after={...before}
  if (charge.amount) {
    after.cash+=sell?charge.net:-charge.net
    after.shares+=sell?-lotSize:lotSize
    if (sell) after.available-=lotSize
  }
  return {choice,price,after,charge,shortage,reason}
}

/** @param {Receipt} receipt */
export function receiptText({choice,after,charge,shortage,reason}) {
  if (reason==='钱不够') return '钱不够，差 '+yuan(shortage)+'。'
  if (reason==='无可卖') {
    if (!after.shares) return '手里没有股票可卖。'
    const why=after.shares>after.available?'今天买的，下个交易日才能卖。':''
    return '今天只剩 '+whole(after.available)+' 股可卖。'+why
  }
  if (choice==='不') return '这次没有下单。'
  return (choice==='买'?'买入 100 股，实付 ':'卖出 100 股，实收 ')+yuan(charge.net)+'。'
}

/** @param {Run} run */
export const today=run=>run.days.at(-1)
/** @param {Day} day */
export function currentBalance(day) {
  const latest=day.looks.at(-1)
  return latest?.receipt?.after ?? latest?.before ?? day.opening
}

/** @param {Day} day */
export function pending(day) {
  const latest=day.looks.at(-1)
  return !!latest && !day.closed && !latest.receipt && isOpportunity(day.number,latest.time)
}

/** @param {Run} run @param {Goal} goal */
export function setGoal(run,goal) {
  const day=today(run)
  if (run.stage!=='today' || day.number===1 || day.looks.length || day.closed || !Object.hasOwn(questions,goal)) return false
  day.goal=goal
  return true
}

/** @param {Day} day @param {string} time */
export function canLook(day,time) {
  if (!day.goal || !times.includes(time)) return false
  if (day.looks.some(item=>item.time===time)) return true
  const last=day.looks.at(-1)
  return !day.closed && !pending(day) && day.looks.length<maxLooks && (!last || times.indexOf(time)>times.indexOf(last.time))
}

/** 封账只改状态，读者仍能在原处看第五眼的记录或回执。
 * @param {Day} day */
function closeIfFull(day) {
  if (!pending(day) && (day.looks.length===maxLooks || day.looks.at(-1)?.time==='15:01')) day.closed=true
}

/** @param {Run} run @param {string} time @returns {Look|null} */
export function look(run,time) {
  const day=today(run)
  if (run.stage!=='today' || !canLook(day,time)) return null
  const old=day.looks.find(item=>item.time===time)
  if (old) return old
  const item={time,before:{...currentBalance(day)}}
  day.looks.push(item)
  closeIfFull(day)
  return item
}

/** 同一时刻最多生成一张回执。即使重读过去的记录也不能借另一个待决定的时刻记账。
 * @param {Run} run @param {string} time @param {Decision} choice */
export function decide(run,time,choice) {
  const day=today(run)
  const latest=day.looks.at(-1)
  if (run.stage!=='today' || !pending(day) || latest.time!==time || !['买','卖','不'].includes(choice)) return null
  const row=prices[run.group][day.number-1]
  latest.receipt=deal(latest.before,time==='10:00'?row.morning:row.afternoon,choice)
  closeIfFull(day)
  return latest.receipt
}

/** @param {Run} run */
export function finishDay(run) {
  const day=today(run)
  if (run.stage!=='today' || !day.goal || pending(day)) return false
  day.closed=true
  if (day.number===3) run.stage='looks'
  else {
    const {cash,shares}=currentBalance(day)
    run.days.push({number:day.number+1,goal:null,opening:{cash,shares,available:shares},looks:[],closed:false})
  }
  return true
}

/** 未看的机会只在时刻已过或当天结束后列为“没看”，不补造行情。
 * @param {Day} day */
export function journal(day) {
  const latest=times.indexOf(day.looks.at(-1)?.time)
  return times.filter((time,i)=>isOpportunity(day.number,time) && (day.closed || i<=latest)).map(time=>{
    const item=day.looks.find(p=>p.time===time)
    const receipt=item?.receipt
    const state=!item?'没看':!receipt?'待决定':receipt.reason?'被拒':receipt.choice==='不'?'主动不动':'成交'
    return {day:day.number,time,state,receipt}
  })
}

/** 查可卖股数只认时间条上能做决定的时刻。第三天下午只能看行情。
 * @param {Day} day */
export function answerTimes(day) {
  if (!day.goal) return []
  return day.goal==='可卖'?times.filter(time=>isOpportunity(day.number,time)):answers[day.goal]
}

/** 每天只取能回答所选问题的第一眼。
 * @param {Run} run */
export function countLooks(run) {
  const first=run.days.map(day=>{
    const eligible=answerTimes(day)
    return day.looks.find(item=>eligible.includes(item.time))?.time??null
  })
  return {first,total:run.days.reduce((sum,day)=>sum+day.looks.length,0),useful:first.filter(Boolean).length}
}

/** @param {Run} run */
export function endingBalance(run) {
  if (run.days.length!==3 || !run.days.every(day=>day.closed)) return null
  const {cash,shares}=currentBalance(today(run))
  const close=prices[run.group][2].close
  const total=cash+shares*close
  return {cash,shares,close,total,gain:total-startBalance().cash}
}

/** 收工只核这两笔。有被拒的卖单就翻自己的那一张。
 * @param {Run} run */
export function saleRecord(run) {
  const denied=run.days.flatMap(journal).find(row=>row.receipt?.reason==='无可卖')
  if (denied) {
    const {day,time}=denied
    const before=run.days[day-1].looks.find(item=>item.time===time).before
    return {day,time,before,opening:run.days[day-1].opening.shares,own:true}
  }
  const before=deal(startBalance(),prices[run.group][0].morning,'买').after
  return {day:1,time:'14:50',before,opening:0,own:false}
}

/** 假设连买三次，从独立起点算，不改本次三天流水。
 * @param {Group} group */
export function thirdTicket(group) {
  const [first,second]=prices[group]
  const buy1=deal(startBalance(),first.morning,'买')
  const buy2=deal(buy1.after,first.afternoon,'买')
  const before={...buy2.after,available:buy2.after.shares}
  const buy3=deal(before,second.morning,'买')
  return {first:buy1.charge.net,second:buy2.charge.net,before,quote:bill(second.morning*lotSize),receipt:buy3}
}

/** 从原始决定重放，验证时刻、可卖股数、费用、最后一天总额。拒单、亏钱和不动都允许。
 * @param {Run} run */
export function reconciled(run) {
  if (!run || !Object.hasOwn(prices,run.group) || !Array.isArray(run.days) || run.days.length!==3) return false
  const replay=startRun(run.group)
  for (const [i,day] of run.days.entries()) {
    if (!day || !day.closed || !Array.isArray(day.looks) || day.looks.length>maxLooks) return false
    if (i && !setGoal(replay,day.goal)) return false
    for (const item of day.looks) {
      if (!item || !look(replay,item.time)) return false
      if (item.receipt && !decide(replay,item.time,item.receipt.choice)) return false
    }
    if (!finishDay(replay)) return false
  }
  return JSON.stringify(replay.days)===JSON.stringify(run.days) && endingBalance(run).total===endingBalance(replay).total
}

/** @param {Run} run */
export function completeRun(run) {
  return run?.stage==='done' && run.answers?.sale===0 && run.answers?.funds==='乙' && reconciled(run)
}

/** @param {Archive} archive */
export function drillPassed(archive) {
  return !!archive && [archive.saved,...Object.values(archive.runs??{}),...Object.values(archive.prior??{})].some(completeRun)
}

/** @param {Archive} archive */
export function retainRun(archive) {
  const run=archive.runs[archive.group]
  if (!completeRun(run)) return false
  archive.saved=structuredClone(run)
  return true
}

/** @param {Run} run */
export function nextReview(run) {
  if (run.stage==='looks') run.stage='total'
  else if (run.stage==='total') run.stage='sale'
  else if (run.stage==='sale' && run.answers.sale===0) run.stage='funds'
  else if (run.stage==='funds' && run.answers.sale===0 && run.answers.funds==='乙' && reconciled(run)) run.stage='done'
  else return false
  return true
}
