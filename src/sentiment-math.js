import {boundary} from './patterns-math.js'
import {difference} from './chart-data.js'
import {stocks,stock} from './sentiment-data.js'

/** @typedef {import('./sentiment-data.js').Stock} Stock
 * @typedef {import('./market-chart.js').Bar} Bar
 * @typedef {'up'|'down'|'flat'|'missing'|'halt'} Direction
 * @typedef {{name:string,key:string,state:Direction,previous?:number|null,close?:number|null}} RecordLine */
const cents=n=>Math.round(100*n)
const sum=values=>values.reduce((a,b)=>a+b,0)
export const percent=(a,b)=>Number.isFinite(a)&&a>0&&Number.isFinite(b)?(b-a)*100/a:null
export const change=(before,after)=>before>0&&Number.isFinite(after)?percent(cents(before),cents(after)):null
export const move=row=>change(row.bars.at(-1).previous,row.bars.at(-1).close)
export const share=(up,n)=>n>0?100*up/n:null
export const kind={up:'涨',down:'跌',flat:'平盘',halt:'停牌',missing:'没查到',compared:'能比较的股票'}

/** @param {Stock} row @returns {RecordLine} */
function line(row) {
  const {name,key}=row
  const {previous,close}=row.bars.at(-1)
  const state=close>previous?'up':close<previous?'down':'flat'
  return {name,key,state,previous,close}
}
/** @returns {RecordLine[]} */
export function closingList(complete=false) {
  const records=stocks.map(line)
  if(!complete)records[6]={key:'sand',name:'白沙',state:'missing',previous:10,close:null}
  return [...records,{key:'pool',name:'青池',state:'halt'}]
}
export const inGroup=(state,key)=>key==='compared'?['up','flat','down'].includes(state):state===key
/** @param {RecordLine[]} rows */
export function countRows(rows) {
  const totals={up:0,down:0,flat:0,halt:0,missing:0,compared:0}
  for(const {state} of rows) {
    totals[state]++
    if(inGroup(state,'compared'))totals.compared++
  }
  return totals
}

/** @param {Stock[]} rows */
export function volumePair(rows) {
  const total=offset=>{
    const quantities=rows.map(r=>r.bars.at(offset)?.volume)
    return quantities.every(Number.isFinite)?sum(quantities):null
  }
  const prior=total(-2),today=total(-1)
  return {prior,today,pct:percent(prior,today)}
}

export function weighted(moves,weights) {
  if(moves.length!==weights.length||!moves.length||!moves.every(Number.isFinite)||!weights.every(x=>x>=0)||Math.abs(sum(weights)-100)>1e-8)return null
  return sum(moves.map((n,i)=>n*weights[i]))/100
}

/** @param {Stock[]} rows */
export function mean(rows) {
  const changes=rows.map(move)
  return changes.length&&changes.every(Number.isFinite)?sum(changes)/changes.length:null
}
export function indexPage(equal) {
  const moves=stocks.map(move)
  const weights=moves.map((_,i)=>equal?100/moves.length:i?10:40)
  const value=equal?mean(stocks):weighted(moves,weights)
  const lead=moves[0]*weights[0]/100
  return {moves,weights,sum:sum(moves),lead,rest:equal?sum(moves.slice(1))/moves.length:sum(moves.slice(1))/10,value,close:100+value}
}

// 模拟正常复牌，没有除权除息或限幅变化。原第 4 天的价格不能沿用。
export function resumedExample() {
  const [first,second,trade] = stock('grain').bars
  return [first,second,null,{...trade,label:'第 4 天',previous:second.close}]
}

/** 本题跳过全天停牌，不跳过缺行情。停牌当天不虚构成交。
 * @param {ReturnType<typeof limitResult>[]} records */
export function boardStreak(records) {
  return streak(records.filter(r=>!r.suspended).map(r=>r.closed))
}

/** 停牌没有当日成交，复牌时由行情中的前收确定上限。
 * @param {Bar|null} bar @param {'regular'|'unlimited'|'halt'} [type] */
export function limitResult(bar,type='regular') {
  const reason=type==='halt'?'停牌':type==='unlimited'?'不设上限':!bar?'缺行情':!(bar.previous>0)?'缺昨收':''
  if(reason)return {level:null,touch:null,closed:null,reason,suspended:type==='halt'}
  const level=boundary(bar.previous,1)
  return {level,touch:bar.high===level,closed:bar.close===level,reason:'',suspended:false}
}
/** @param {(boolean|null)[]} flags */
export function streak(flags) {
  let days=0
  for(let i=flags.length-1;i>=0;i--) {
    if(flags[i]==null)return {days,complete:false}
    if(!flags[i])return {days,complete:true}
    days++
  }
  return {days,complete:false}
}
export function heat(up,total,prior,today,chains) {
  const marks=[total>0?up*2>total:null,prior==null||today==null?null:today>prior,chains==null?null:chains>0]
  const score=marks.includes(null)?null:marks.filter(Boolean).length
  const word=score==null?'没查到':score===0?'偏冷':score===3?'偏热':'有冷有热'
  return {marks,score,word}
}

/** @param {Stock[]} rows */
export function snapshot(rows,quantity=true,settled=true) {
  const {up,down,flat,compared}=countRows(rows.map(line))
  const {prior,today}=volumePair(rows)
  const record=rows.map(r=>r.bars.map(bar=>limitResult(bar)))
  const touched=record.filter(days=>days.at(-1).touch).length
  const closed=settled?record.filter(days=>days.at(-1).closed).length:null
  const chains=settled?record.filter(days=>boardStreak(days).days>=2).length:null
  return {up,down,flat,compared,pct:share(up,compared),touched,closed,chains,
    prior:quantity?prior:null,today:quantity?today:null,...heat(up,compared,quantity?prior:null,today,chains)}
}

/** @param {Stock[]} group */
export function ranking(group) {
  const ordered=group.map(row=>({key:row.key,name:row.name,move:move(row)})).sort((a,b)=>b.move-a.move)
  const first=ordered[0]?.move,last=ordered.at(-1)?.move
  return ordered.map(row=>({...row,position:first===last?'不分档':row.move===first?'前排':row.move===last?'后排':'中间'}))
}
export function nearHigh(closes) {
  const high=Math.max(...closes),current=closes.at(-1)
  const gap=cents(high)-cents(current)
  return {high,current,gap:gap/100,distance:gap*100/cents(high),near:gap*100<=cents(high)*2}
}
export function covered(yesterday,today) {
  const upper=difference(today.close,yesterday.open)
  const lower=difference(yesterday.close,today.open)
  return {upper,lower,ok:yesterday.open>yesterday.close&&today.close>today.open&&upper>=0&&lower>=0}
}
export function comparison(mode=0) {
  const [yesterday,original]=stock('bridge').bars.slice(-2)
  const today=mode===1?{...original,close:10.40}:mode===2?{...original,open:10.10}:original
  return {yesterday,today,...covered(yesterday,today),pct:change(yesterday.close,today.close)}
}
/** 三日内未除权、未重新起算。只核对沪市主板给定的一项。 */
export function deviation(last) {
  const stockMove=change(10,12)
  const market=percent(100,last)
  return {stockMove,market,diff:stockMove-market,meets:Math.abs(stockMove-market)>=20}
}

/** 一条路径的前三步依次选择范围、成交量、收盘。缺项只补空白，已查过的列不重置。 */
export function fillState(path) {
  let quantity=!!path[1],settled=!!path[2]
  const missing=Number(!quantity)+Number(!settled)
  let valid=true
  for(const pick of path.slice(3,3+missing)) {
    if(!quantity&&!settled) {
      quantity=pick===0
      settled=pick===1
    } else {
      valid&&=pick===0
      quantity=settled=true
    }
  }
  return {quantity,settled,missing,valid}
}
export function sentimentPassed(routes) {
  const seen=new Set()
  for(const route of routes){
    if(!/^[01](?:\/[01]){5,7}$/.test(route))continue
    const [day,...path]=route.split('/').map(Number)
    const {missing,valid}=fillState(path)
    if(valid&&path.length===5+missing&&path[3+missing]===day)seen.add(day)
  }
  return seen.size===2
}
