import {withPrevious} from './chart-data.js'

/** 所有涨跌幅都以百分数传入，先用原值比较，最后交给页面取整。
 * @typedef {{moves:number[],market:number,average:number,meets:boolean[],enough:number,together:boolean,streak:number}} Report
 * @typedef {'stock'|'group'|'market'} Layer
 * @typedef {'body'|'act'|'sense'} Part */
const sum=numbers=>numbers.reduce((a,b)=>a+b,0)
const mean=values=>sum(values)/values.length
const valid=xs=>xs.length>0&&xs.every(Number.isFinite)
export const closeChange=(a,b)=>a>0&&Number.isFinite(b)?(b-a)*100/a:null
export const weight=(p,w,q)=>(p*w+q*(100-w))/100
export function layers(broad,other,portion) {
  const moves=broad?[6,4,2]:[6,-3,-3]
  const average=mean(moves)
  const contribution=average*portion/100
  const market=weight(average,portion,other)
  return {moves,average,contribution,market,gap:moves[0]-average,lead:average-market,aligned:Math.min(market,average,moves[0])>0}
}

export const reports=[
  {name:'晴虎机器',short:'晴虎',part:'整机',delivered:6,unit:'台',amount:120},
  {name:'桥臂',short:'桥臂',part:'执行器',delivered:40,unit:'组',amount:null},
  {name:'远瞳',short:'远瞳',part:'传感器',delivered:100,unit:'件',amount:30},
  {name:'蓝岩',short:'蓝岩',part:null,delivered:null,unit:'',amount:null}
]
export const firms=reports.slice(0,3).map(row=>row.short)
export const status=['已有相关交付','还在准备','只提了名字']
export const category=(i,sample=false)=>reports[i].delivered>0?0:sample?1:2
export function confirmed(revenue) {
  const list=reports.filter(item=>revenue?item.amount!=null:item.delivered>0)
  return {list,amount:revenue?sum(list.map(r=>r.amount)):null}
}
export const priorDelivery=4

export const prices=[
  [50,50,50],[54,49,49],[56,51,50],[55,54,51],[58,55,50]
]
const following=[[60,57,52],[56,53,48]]
const markets=[1,1,0,1,0]
export const positions=['左','中','右']
export const leadersOf=(values,names=firms)=>valid(values)?names.filter((_,i)=>values[i]===Math.max(...values)):[]
/** @returns {Report|null} */
export function track(moves,market,prior=0) {
  if(!valid(moves)||!Number.isFinite(market)||prior==null)return null
  const level=Math.max(market,0)
  const average=mean(moves)
  const meets=moves.map(n=>n>level)
  const enough=meets.filter(Boolean).length
  const together=average>level&&enough>=2
  return {moves,market,average,meets,enough,together,streak:together?prior+1:0}
}
export function trace(rows,reference) {
  /** @type {(Report|null)[]} */
  const ledger=[]
  rows.forEach((moves,i)=>ledger.push(track(moves,reference[i],i?ledger.at(-1)?.streak??null:0)))
  return ledger
}
export const earliest=(ledger,days=3)=>ledger.findIndex(r=>r&&r.streak>=days)+1||null
export function newHigh(prices) {
  const history=prices.slice(0,-1)
  if(!valid(history)||!Number.isFinite(prices.at(-1)))return {prior:null,high:null}
  const prior=Math.max(...history)
  return {prior,high:prices.at(-1)>prior}
}
export function toBars(series) {
  return withPrevious(series.map((close,i)=>{
    const open=series[Math.max(i-1,0)]
    return {label:'第 '+i+' 天',open,high:Math.max(open,close),low:Math.min(open,close),close,volume:1000}
  }))
}
/** 只交出当前日期及以前的价格。第 5 天只能接在未改过的第 4 天后。 */
export function history(day=4,revision=0,ending=-1) {
  const later=ending===0||ending===1
  const records=later?[...prices,following[ending]]:prices.slice(0,Math.min(day,4)+1)
  const reference=markets.slice(0,records.length-1)
  if(!later&&day>=3&&revision)reference[2]=revision===1?3:null
  const groups=records.slice(1).map((p,i)=>p.map((close,j)=>closeChange(records[i][j],close)))
  const ledger=trace(groups,reference)
  const rows=groups.map((moves,i)=>{
    const checks=moves.map((_,j)=>newHigh(records.slice(0,i+2).map(r=>r[j])))
    return {day:i+1,moves,first:leadersOf(moves).join('、'),checks,highs:checks.filter(r=>r.high).length,report:ledger[i]}
  })
  return {records,rows,ledger,first:earliest(ledger)}
}

export function amountRow(total,team) {
  if(!Number.isFinite(total)||!Number.isFinite(team)||total<0||team<0||team>total)return null
  return {total,team,other:total-team,share:total>0?team*100/total:null}
}
export function compareAmounts(before,old,now,current) {
  const prev=amountRow(before,old),today=amountRow(now,current)
  if(!prev||!today)return null
  return {prev,today,delta:today.other-prev.other,
    points:prev.share==null||today.share==null?null:today.share-prev.share}
}
export const amounts=[[120,50,30],[160,160,80]]
export const increments=amounts[1].map((n,i)=>n-amounts[0][i])
export const turnover=[1000,1200,1500,2000]
export function separate(total,a,b,shared) {
  if(![total,a,b,shared].every(n=>Number.isFinite(n)&&n>=0)||shared>Math.min(a,b))return null
  const union=a+b-shared
  return union<=total?{union,other:total-union}:null
}

export const books=[
  {name:'甲组',days:[[3,2,1],[2,5,-1],[4,2,0]],total:1000,team:200,today:350},
  {name:'乙组',days:[[6,-1,-2],[4,3,2],[5,4,3]],total:800,team:240,today:320}
]
export function article(group,cut,reference=0,expanded=false,ending=-1) {
  const book=books[group]
  const days=book.days.slice(0,cut)
  if(ending!==-1)days.push(cut===2?book.days[2]:ending?[ -1,-2,-3 ]:[2,3,4])
  const third=cut===2?ending:reference
  const ledger=trace(days,[1,1,third===1?3:0,0])
  const last=ledger[cut-1]
  const first=leadersOf(last.moves,positions).join('、')
  const content=book.name+'，截至第 '+cut+' 天收盘，连续 '+last.streak+' 天，'+(last.streak>=3?'够三天':'还不够三天')+'。第 '+cut+' 天涨幅第一是'+first+'。'
  const amounts=compareAmounts(book.total,book.team,book.total+(expanded?300:0),book.today)
  return {book,days,ledger,last,first,content,amounts}
}
/** 第三日的参照只在三日稿里提前设定。两日稿在签字后才选这一项。 */
export function leadersPending(routes) {
  const dates=new Set(),groups=new Set()
  let both=false
  for(const route of routes){
    if(!/^[01](?:\/[01]){6}(?:\/[01]\/[01])?$/.test(route))continue
    const [group,a,b,long,...tail]=route.split('/').map(Number)
    if(a!==group||b!==1-group||tail.length!==(long?5:3))continue
    if(long&&tail[1]!==tail[0])continue
    const [short,expanded]=tail.slice(-3)
    const draft=article(group,long?3:2,tail[0],!!expanded)
    if(short!==Number(draft.last.streak<3))continue
    groups.add(group)
    dates.add(long)
    both||=draft.amounts.delta>0
  }
  const pending=[]
  for(const [i,label] of ['甲组','乙组'].entries())if(!groups.has(i))pending.push(label)
  for(const i of [0,1])if(!dates.has(i))pending.push('截至第 '+(i+2)+' 天')
  if(!both)pending.push('两边成交都增加（选“全场多 300 万元”）')
  return pending
}
export const leadersPassed=routes=>leadersPending(routes).length===0
