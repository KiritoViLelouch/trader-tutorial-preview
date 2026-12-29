import {difference,mergeDays,oneLater,withPrevious} from './chart-data.js'

/** @typedef {import('./chart-data.js').Day} Day */
export const weekDays=withPrevious([
  {label:'周一',open:50,high:53,low:49,close:52,volume:200},
  {label:'周二',open:52,high:54,low:51,close:53,volume:300},
  {label:'周三',open:53,high:55,low:51,close:54,volume:400},
  {label:'周四',open:54,high:54,low:49,close:50,volume:500},
  {label:'周五',open:50,high:51,low:47,close:48,volume:600}
])

/** 休市天不补线，缺记录时不生成一根不完整的周线。 */
export function asOf(until=1,closed=0,missing=false) {
  const count=Math.min(until,5-closed)
  const days=weekDays.slice(0,count)
  const done=count===5-closed
  const status=missing?'资料不全':!count?'没有周线':done?'本周已完':'本周未完'
  const bar=missing?null:mergeDays(days,done?'周线':'暂收')
  return {days,bar,status,done}
}

export function months(split=2) {
  const early={label:'上月',open:50,high:51,low:49,close:50,volume:200}
  const late={label:'本月',open:48,high:49,low:47,close:48,volume:200}
  const prev=Array.from({length:18},(_,i)=>({...early,label:'第'+(i+1)+'日'}))
  const rest=Array.from({length:17},(_,i)=>({...late,label:'第'+(6-split+i)+'日'}))
  const last=[...prev,...weekDays.slice(0,split)]
  const first=weekDays.slice(split)
  const now=[...first,...rest]
  return {last,now,first,old:mergeDays(last,'上月'),start:mergeDays(first.slice(0,1),'首日'),
    few:mergeDays(first,'暂收'),full:mergeDays(now,'本月')}
}

/** @param {readonly Day[]} rows */
export function highDays(rows) {
  const highest=Math.max(...rows.map(day=>day.high))
  return rows.filter(day=>day.high===highest)
}

/** 课堂假定的下一周或下一个月。首日有变化，随后都停在新收盘价。 */
export function nextPeriod(p,sign,days) {
  const head=oneLater(p,sign)
  const flat=head.close
  const tail=Array.from({length:days-1},(_,i)=>({label:'第'+(i+2)+'日',
    open:flat,high:flat,low:flat,close:flat,volume:200}))
  return {...mergeDays([head,...tail],days===5?'次周':'次月'),previous:p}
}

export const basket=withPrevious([
  {label:'第1天',open:99,high:101,low:98,close:100,volume:3000},
  {label:'第2天',open:100,high:104,low:99,close:103,volume:4000}
],99)
export const company=withPrevious([
  {label:'第1天',open:50,high:53,low:49,close:52,volume:300},
  {label:'第2天',open:49,high:52,low:48,close:51,volume:500}
],50)

export const fromLow=withPrevious([
  {label:'周一',open:41,high:44,low:40,close:43,volume:200},
  {label:'周二',open:43,high:46,low:42,close:45,volume:300},
  {label:'周三',open:45,high:49,low:44,close:48,volume:400},
  {label:'周四',open:48,high:51,low:47,close:50,volume:500}
])
export const fromHigh=withPrevious([
  {label:'周一',open:59,high:60,low:56,close:57,volume:200},
  {label:'周二',open:57,high:58,low:53,close:54,volume:300},
  {label:'周三',open:54,high:55,low:51,close:52,volume:400},
  {label:'周四',open:52,high:53,low:49,close:50,volume:500}
])
export const pin={label:'今天',open:50,high:51,low:47,close:51,volume:400,previous:50}
export const endings=[
  {label:'次日',open:51,high:55,low:50,close:54,volume:300,previous:51},
  {label:'次日',open:51,high:52,low:47,close:48,volume:500,previous:51},
  {label:'次日',open:51,high:52,low:50,close:51,volume:200,previous:51}
]

// 上证综指。课堂特意各选一对方向相反的结果，不把四天当作估计概率的样本。
export const actualDays=[
  {date:'2022-05-30',early:3070.93,previous:3130.24,open:3141.96,high:3150.89,low:3123.15,close:3149.06,next:3186.43},
  {date:'2023-02-14',early:3232.11,previous:3284.16,open:3288.97,high:3293.73,low:3279.19,close:3293.28,next:3280.49},
  {date:'2022-08-04',early:3253.24,previous:3163.67,open:3179.43,high:3191,low:3155.70,close:3189.04,next:3227.03},
  {date:'2024-01-18',early:2881.98,previous:2833.62,open:2822.67,high:2849.26,low:2760.98,close:2845.78,next:2832.28}
]

/** 乙组若只选周一，周二即为待揭的次日。不能先把它画进周报。 */
export function newspaper(group,span) {
  const daily=span===1
  const days=[{...pin,label:'周一'}]
  if (group && !daily) days.push({...endings[1],label:'周二'})
  const bar=mergeDays(days,daily?'周一':'本周')
  const next=!group?endings[0]:daily?endings[1]:
    {label:'次日',open:48,high:51,low:47,close:50,volume:400,previous:48}
  const left=group?fromHigh:fromLow
  const positive=bar.close>bar.open
  const name=positive?(group?'锤头线':'上吊线'):'跌后阴线'
  return {bar,days,left,name,next,positive,diff:difference(next.close,bar.close)}
}
