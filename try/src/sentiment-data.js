import {withPrevious,difference} from './chart-data.js'

/** @typedef {import('./chart-data.js').Day} Day
 * @typedef {{key:string,name:string,group:string,bars:Day[]}} Stock
 * @typedef {{open:number,high:number,low:number,close:number,volume:number}} RecordDay */

/** 第 4 天就是今天。成交量在输入处已经从百股换成了股。
 * @param {RecordDay[]} prices @returns {Day[]} */
function history(prices) {
  return withPrevious(prices.map((day,i)=>({...day,label:'第 '+(i+1)+' 天'})),prices[0].open)
}

/** @type {Stock[]} */
export const stocks=[
  {key:'grain',name:'青禾',group:'设备',bars:history([
    {open:8.26,high:8.30,low:8.20,close:8.26,volume:500},
    {open:8.50,high:9.09,low:8.50,close:9.09,volume:600},
    {open:9.20,high:10,low:9.20,close:10,volume:1000},
    {open:10.10,high:11,low:10.10,close:11,volume:2000}
  ])},
  {key:'bridge',name:'春桥',group:'设备',bars:history([
    {open:10,high:10.60,low:10,close:10.50,volume:600},
    {open:10.50,high:10.80,low:10.30,close:10.60,volume:800},
    {open:10.50,high:10.60,low:9.90,close:10,volume:1000},
    {open:9.90,high:10.90,low:9.80,close:10.80,volume:1500}
  ])},
  {key:'cloud',name:'云石',group:'食品',bars:history([
    {open:10,high:10.20,low:9.90,close:10.10,volume:500},
    {open:10.10,high:10.20,low:9.80,close:10,volume:500},
    {open:10,high:10.20,low:9.80,close:10,volume:1000},
    {open:10,high:11,low:9.90,close:10,volume:1000}
  ])},
  {key:'snow',name:'雪川',group:'设备',bars:history([
    {open:10,high:10.10,low:9.80,close:10,volume:600},
    {open:10,high:10.10,low:9.80,close:9.90,volume:600},
    {open:9.90,high:10.10,low:9.80,close:10,volume:1000},
    {open:10,high:10.10,low:9.70,close:9.80,volume:1000}
  ])},
  {key:'field',name:'夏田',group:'食品',bars:history([
    {open:11,high:11.20,low:10.90,close:11,volume:500},
    {open:11,high:11.10,low:10.40,close:10.50,volume:600},
    {open:10.50,high:10.60,low:9.90,close:10,volume:1000},
    {open:10,high:10.10,low:9.50,close:9.60,volume:1000}
  ])},
  {key:'river',name:'河西',group:'食品',bars:history([
    {open:10,high:10.20,low:9.90,close:10,volume:600},
    {open:10,high:10.40,low:10,close:10.20,volume:600},
    {open:10.20,high:10.30,low:9.80,close:10,volume:1000},
    {open:10,high:10,low:9.30,close:9.40,volume:1000}
  ])},
  {key:'sand',name:'白沙',group:'食品',bars:history([
    {open:10,high:10.10,low:9.90,close:10,volume:500},
    {open:10,high:10.20,low:9.80,close:10,volume:600},
    {open:10,high:10.10,low:9.80,close:10,volume:1000},
    {open:10,high:10,low:9.10,close:9.20,volume:900}
  ])}
]
export const stock=key=>stocks.find(row=>row.key===key)
export const groups=['七家','设备','食品']
export const members=group=>group==='七家'?stocks:stocks.filter(row=>row.group===group)
export const changedClose=history([
  ...stock('grain').bars.slice(0,2),
  {open:9.20,high:10,low:9.20,close:9.90,volume:1000},
  {open:10,high:10.89,low:10,close:10.89,volume:2000}
])

/** @returns {RecordDay} */
function endpoint(open,close,volume=1000,high=Math.max(open,close)) {
  return {open,high,low:Math.min(open,close),close,volume}
}

/** @returns {Day} */
export function tomorrow(close,sign) {
  if(Math.abs(sign)!==1)throw RangeError('请先选一种后来')
  return {label:'明天',previous:close,...endpoint(close,difference(close,-sign*.20))}
}

/** @param {number} variant @returns {Stock[]} */
export function storyPage(variant) {
  const close=variant?[10.60,10.40,10.20,10.10,10,9.80]:[11,10.80,10,9.80,9.60,9.40]
  const volume=variant?[800,800,1500,1500,1500,1500]:[1500,1500,600,600,600,600]
  return close.map((p,i)=>{
    const early=!variant&&!i?[endpoint(9.10,9.10),endpoint(9.10,9.09),endpoint(9.09,10)]:
      [endpoint(10,10),endpoint(10,10),endpoint(10,10)]
    const high=(variant?i===0:i===1)?11:Math.max(10,p)
    return {key:'row'+i,name:'第 '+(i+1)+' 名',group:variant?'乙':'甲',bars:history([...early,endpoint(10,p,volume[i],high)])}
  })
}
