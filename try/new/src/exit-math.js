import {difference,withPrevious} from './chart-data.js'

/** 本章买价固定为 50 元。除了第一节，每张成交单收 6 元模拟费。
 * @typedef {import('./chart-data.js').Day} Day
 * @typedef {{day:number,price:number,shares:number}} Fill
 * @typedef {Fill & {fee:number,amount:number}} Receipt */
const cents=n=>Math.round(n*100)
const yuan=n=>n/100
export const buyPrice=50
export const fee=6

/** 可核对的交易日。盘中依次开、低、高、收是题设，不从图倒推。
 * @returns {Day} */
export function session(label,open,high,low,close,volume=600) {
  return {label,open,high,low,close,volume,previous:null}
}
export const date=n=>'第 '+n+' 天'
const history=[
  session('前一天',48,50,47,49,500),
  session('买入日',49,50,48,50)
]
export const basis=withPrevious(history)
const long=withPrevious([
  session(date(1),50,50,49,49),session(date(2),49.5,51,49.5,51),
  session(date(3),51,51,48,48),session(date(4),48,49,47,49),
  session(date(5),49,49,46,46),session(date(6),46,48,46,48),
  session(date(7),48,48,45,45),session(date(8),45,47,45,47)
],buyPrice)

/** 短、中、长都从同一笔买入重开。 */
export const paths=[long.slice(0,2),withPrevious([...long.slice(0,4),session(date(5),49,51,49,51)],buyPrice),long]

/** @param {number} shares @param {readonly Fill[]} fills @param {number} [charge] */
export function account(shares,fills,charge=fee) {
  const cost=cents(buyPrice)*shares+cents(charge)
  let left=shares,received=0
  const slips=fills.map(fill=>{
    if (fill.shares<=0||fill.shares>left) throw RangeError('只能卖出手里剩下的股数')
    left-=fill.shares
    const cash=cents(fill.price)*fill.shares-cents(charge)
    received+=cash
    return {...fill,fee:charge,amount:yuan(cash)}
  })
  return {cost:yuan(cost),slips,received:yuan(received),left,fees:yuan(cents(charge)*(1+slips.length)),
    net:left===0?yuan(received-cost):null}
}

/** 下行穿线。开盘已经更低时用开盘价，没到线就没有成交价。
 * @param {Day} bar @param {number} line */
export function downFill(bar,line) {
  return cents(bar.low)<=cents(line)?Math.min(bar.open,line):null
}

/** 只记第一次。卖后一天单列，不把那一天的价格记进回单。
 * @param {readonly Day[]} bars @param {number} line @param {number} [charge] @param {boolean} [byDate] */
export function stop(bars,line,charge=0,byDate=false) {
  const index=byDate?(bars.length>=4&&bars[2].close<buyPrice?3:-1):bars.findIndex(b=>downFill(b,line)!=null)
  const price=index<0?null:byDate?bars[index].open:downFill(bars[index],line)
  const next=price!=null?bars[index+1]?.close??null:null
  const book=account(100,price==null?[]:[{day:index+1,price,shares:100}],charge)
  return {...book,price,day:price==null?null:index+1,next,change:next==null?null:difference(next,price),
    market:book.left?yuan(cents(bars.at(-1).close)*book.left):null}
}

/**
 * 写纸条时假定正好按线成交。价差和费用都按分算，实际跳过线仍以回单为准。
 * @param {number} line
 */
export function lossAtLine(line,shares=100) {
  const gap=(cents(buyPrice)-cents(line))*shares
  const fees=2*cents(fee)
  return {gap:yuan(gap),fees:yuan(fees),loss:yuan(gap+fees)}
}

/** 按线成交才适用。把每股可用的价差向下取整到分，等同于止损价向上进位。 */
export function budgetLine(limit,shares=100) {
  const allowance=cents(limit)-2*cents(fee)
  if (allowance<=0||!Number.isSafeInteger(shares)||shares<=0) return null
  const line=cents(buyPrice)-Math.floor(allowance/shares)
  return line>0?yuan(line):null
}

/** 只能用买入时已知的两天。第六张留的是日号，不将日号当价格。
 * @param {number} rule @param {number} limit @param {readonly Day[]} [prior] */
export function writeSlip(rule,limit,prior=basis) {
  switch (rule) {
    case 0: return difference(buyPrice,1)
    case 1: return yuan(Math.round(cents(buyPrice)*96/100))
    case 2: return budgetLine(limit)
    case 3: return prior.length===2?difference(Math.min(...prior.map(b=>b.low)),1):null
    case 4: return prior.length===2?yuan(cents(buyPrice)-prior.reduce((sum,b)=>sum+cents(b.high)-cents(b.low),0)):null
    case 5: return 4
    default: throw RangeError('先选一张纸条')
  }
}

export function compareSlip(rule,limit=300,recovered=false,missing=false) {
  const line=writeSlip(rule,limit,missing?basis.slice(1):basis)
  if (line==null) return null
  const bars=recovered?withPrevious(long.map((b,i)=>i===2?{...b,close:50}:b),buyPrice):long
  return {line,bars,...stop(bars,line,fee,rule===5)}
}

/** 这里只算排队以后的新买量。先前已成交的 100 股不能算第二次。 */
export function queueBalance(mine,ahead,bids) {
  const sold=Math.min(mine,Math.max(0,bids-ahead))
  return {ahead:Math.max(0,ahead-bids),sold,left:mine-sold}
}

export const touch=session('碰线日',50,51,48,50)
const open47=session('次日',47,49,46,48)
const lower=d=>d===43?session('重报日',43,45,42,44):session('重报日',48,49,46,48)
export const limitDay=(label,later)=>session(label,45,45,45,45,100+later)

/** 未成交时，金额、成交价差和最终净额都没有回单。卖出股数仍可以记 0。
 * @param {boolean} fresh @param {'open'|'queue'|null} [mode]
 * @param {number} [bids] @param {number|null} [again] */
export function sellQueue(fresh,mode=null,bids=0,again=null) {
  const available=fresh?0:100
  const bars=[touch]
  const daily=[available,0,0]
  let price=fresh?null:48
  let ahead=null
  if (fresh&&mode==='open') {
    bars.push(open47)
    price=open47.open
    daily[1]=100
  }
  if (fresh&&mode==='queue') {
    if (![0,100,200,300].includes(bids)) throw RangeError('本题一次只走 100 股')
    bars.push(limitDay('排队日',bids))
    const queue=queueBalance(100,200,bids)
    ahead=queue.ahead
    daily[1]=queue.sold
    if (queue.sold===100) price=45
    else if (bids===200&&(again===43||again===48)) {
      bars.push(lower(again))
      daily[2]=100
      price=again
    }
  }
  const day=daily.findIndex(n=>n>0)
  const book=account(100,price==null?[]:[{day,price,shares:100}])
  const plan=account(100,[{day:0,price:48,shares:100}])
  return {...book,bars:withPrevious(bars,fresh?null:buyPrice),available,price,daily,ahead,
    market:book.left?yuan(cents(bars.at(-1).close)*book.left):null,
    gap:price==null?null:difference(48,price),extra:price==null?null:difference(plan.net,book.net)}
}

/** 两种记录只在揭开各自的第 0 天后分开。排队日的原始成交先发生，之后才轮到同价队列。 */
export function finalExit(fresh,line,path) {
  const direct=path===2
  const bids=path===0?100:200
  const bars=withPrevious(direct?[
    session(date(0),50,50,45,49),session(date(1),47,51,46,51),session(date(2),52,53,50,52)
  ]:[
    session(date(0),50,51,47,50),limitDay(date(1),bids),session(date(2),44,46,43,45)
  ],fresh?null:buyPrice)
  const due=downFill(bars[0],line)
  const blocked=fresh&&due!=null
  const soldToday=!fresh&&due!=null
  const queue=!soldToday&&!direct
  const queued=queue?queueBalance(100,100,bids):null
  const day=soldToday?0:queued?.left?2:1
  const price=day===0?due:bars[day].open
  const book=account(100,[{day,price,shares:100}])
  const plan=account(100,[{day:0,price:line,shares:100}])
  return {...book,bars,day,price,blocked,queue,queued,atLine:due!=null,estimate:plan.net,
    interim:day===2?account(100,[]):null}
}

/** 只统计已核对的回单。估算和直接核对同一份回单只算一条路。 */
export function exitsPassed(routes) {
  const passed=new Set()
  for (const key of routes) {
    const [fresh,rule,open,minimum,position,bids,advance,method,actual]=key.split('/').map(Number)
    if (![fresh,rule,open,bids,method].every(v=>v===0||v===1)||minimum!==0||advance!==0) continue
    if (method?actual!=null:actual!==0) continue
    const path=open?2:bids
    const out=finalExit(!!fresh,rule?46:48,path)
    if (!out.queue&&bids!==0||position!==(out.day===0?0:out.blocked?1:2)) continue
    if (!fresh&&out.queue&&out.day===2) passed.add('旧股没排到')
    if (out.price>(rule?46:48)) passed.add('回单比线高')
    else if (out.blocked) passed.add('新股当天不能卖')
  }
  return passed.size===3
}
