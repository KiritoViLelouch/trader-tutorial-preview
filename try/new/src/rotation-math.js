/** @typedef {'market'|'group'|'stock'} Layer */
export const times=['10 点','14 点','收盘','另一个收盘']
export const teams=['设备','食品']
export const scenes=[
  [[6,0,0],[3,3,3]],[[3,6,3],[2,2,2]],[[1,2,0],[3,0,3]],[[6,3,3],[0,0,0]]
]
const valid=values=>values.length>0&&values.every(Number.isFinite)
export const average=values=>valid(values)?values.reduce((a,b)=>a+b,0)/values.length:null
export const winners=values=>valid(values)?values.flatMap((v,i)=>v===Math.max(...values)?[i+1]:[]):[]
export const rank=(moves,index)=>valid(moves)&&Number.isFinite(moves[index])?1+moves.filter(n=>n>moves[index]).length:null

/** 同刻比较。先把六家对齐，平手时保留整档，第一名不一定达到热点条件。 */
export function table(groups) {
  const moves=groups.map(list=>list.length===3?average(list):null)
  const ready=valid(moves)
  const top=ready?winners(moves).map(n=>n-1):[]
  const hot=top.filter(i=>moves[i]>0)
  return {groups,moves,ready,top,hot,leaders:groups.map(list=>list.length===3?winners(list):[]),place:rank(groups[0],0)}
}

export const sample=[[6,0,0],[4,2,0],[4,3,2],[2,2,2],[3,0,0],[-1,-2,0]]
export function phase(values,yesterday) {
  if(!valid(values))return '记录待补'
  const count=values.filter(v=>v>0).length
  if(average(values)<=0||!count)return '冷下来'
  if(yesterday==null)return '缺昨天资料'
  if(yesterday>=2&&count<yesterday)return '缩小'
  if(count===1)return '冒头'
  return yesterday<2||count>yesterday?'扩开':'维持'
}
/** 本节大盘固定为零。大组的三天来自前面三张六家都齐的收盘记录。 */
export function scopeHistory(days,prior=0,priorCount=0) {
  let streak=prior
  let previous=priorCount
  return days.map((moves,i)=>{
    const count=valid(moves)?moves.filter(n=>n>0).length:null
    const mean=average(moves)
    const term=phase(moves,previous)
    streak=count==null?null:count>=2&&mean>0?streak==null?null:streak+1:0
    previous=count
    return {day:i+1,moves,average:mean,count,term,streak}
  })
}
export function timeline(day,alternate=false) {
  const days=(alternate?[...sample.slice(0,4),[1,1,1]]:sample).slice(0,day)
  const small=scopeHistory(days)
  const earlier=Array.from({length:3},()=>[0,0,0,2,2,2])
  const past=scopeHistory(earlier).at(-1)
  const big=scopeHistory(days.map(moves=>[...moves,2,2,2]),past.streak,past.count)
  return {small,big,past}
}
export function multiple(now,old) {
  return old>0&&Number.isFinite(now)&&now>=0?now/old:null
}
const changes=[
  {equipment:[6,2,1],food:1,amount:100},
  {equipment:[-1,6,1],food:1,amount:300},
  {equipment:[2,4,3],food:0,amount:150},
  {equipment:[0,-1,-2],food:3,amount:150}
]
export function rotationPage(i) {
  const {equipment,food,amount}=changes[i]
  const prior=i?changes[i===1?0:1]:null
  return {...table([equipment,[food,food,food]]),amount,
    prior:prior?.amount??null,times:multiple(amount,prior?.amount),delta:prior?equipment[0]-prior.equipment[0]:null}
}

/** 第一、二组各换到新股一次，另外要看过排不到，亲自试过当日卖新股。 */
export function rotationPending(routes) {
  const filled=new Set()
  let blocked=false,frozen=false
  for(const route of routes) {
    if(!/^[01]\/1(?:\/[01]){3}$/.test(route))continue
    const [group,,miss,afternoon]=route.split('/').map(Number)
    if(miss)blocked=true
    else {filled.add(group);frozen||=!afternoon}
  }
  const pending=[]
  if(!filled.has(0))pending.push('甲组换成新股')
  if(!filled.has(1))pending.push('乙组换成新股')
  if(!blocked)pending.push('排不到新股')
  if(!frozen)pending.push('买到当天试卖')
  return pending
}
export const rotationPassed=routes=>rotationPending(routes).length===0
