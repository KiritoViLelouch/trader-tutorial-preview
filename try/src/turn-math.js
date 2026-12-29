import {withPrevious} from './chart-data.js'

/** 一律在分上作判断。显示或交给图时才换回元。 */
const cents=value=>Math.round(value*100)
const yuan=amount=>amount/100
const invert=value=>yuan(10000-cents(value))
const price=(value,flip)=>flip?invert(value):value
const difference=(a,b)=>yuan(cents(a)-cents(b))
const distance=(a,b)=>Math.abs(difference(a,b))

/** @param {number[]} closes @param {boolean} [flip] @param {number[]} [hundreds] */
export function closeDays(closes,flip=false,hundreds=[]) {
  const values=closes.map(n=>price(n,flip))
  return withPrevious(values.map((close,i)=>{
    const open=values[i-1]??close
    return {label:'第 '+(i+1).toLocaleString('en-US')+' 天',open,close,high:Math.max(open,close),low:Math.min(open,close),volume:(hundreds[i]??4)*100}
  }))
}

/** 只有收到了这一天，才可能找到首次日期。碰到和严格越过从同一处起找。
 * @param {readonly import('./chart-data.js').Day[]} bars @param {number} start
 * @param {number} level @param {number} extreme @param {boolean} up @param {boolean} [allowTouch] */
export function firstCross(bars,start,level,extreme,up,allowTouch=false) {
  const day=bars.findIndex((bar,index)=>{
    const diff=(cents(bar.close)-cents(level))*(up?1:-1)
    return index>=start&&(allowTouch?diff>=0:diff>0)
  })
  if (day<0) return null
  const close=bars[day].close
  return {day:day+1,close,away:distance(close,extreme)}
}

/** 两次同价，接转向、继续、先碰边三条路。 */
export function twins(bottom,route,count) {
  const endings=[[52,50,48],[52,56,58],[52,51,48]]
  const bars=closeDays([46,50,54,51,54,...endings[route]].slice(0,count),bottom)
  const extreme=price(54,bottom),level=price(51,bottom)
  const hit=firstCross(bars,5,level,extreme,bottom)
  const past=bars.slice(5).find(d=>bottom?d.close<extreme:d.close>extreme)
  const name=bottom?'双底':'双顶'
  const stamp=hit?'符合'+name:past?(bottom?'下跌':'上涨')+'中继':'像'+name
  return {bars,extreme,level,hit,stamp,past:past?distance(past.close,extreme):null,
    toLine:distance(bars.at(-1).close,level)}
}

export function shoulders(top,even,failed,count) {
  const values=[54,51,48,50,even&&!top?48:46,50,48,...(failed?[50,47,45]:[50,51,53])]
  const bars=closeDays(values.slice(0,count),top,[6,5,5,4,3,4,3,4,7,6])
  const bends=[2,4,6].filter(i=>i<bars.length).map(i=>bars[i].close)
  const depths=bends.map(n=>distance(n,50))
  const head=top?Math.max(...bends):Math.min(...bends)
  const hit=firstCross(bars,7,50,head,!top)
  const name=bends.length<3?'':top?'头肩顶':depths[0]===depths[1]?'三重底':'头肩底'
  return {bars,bends,depths,head,hit,name,fromShoulder:hit?distance(hit.close,bends[2]):null}
}

const fast=[52,48,46,48,52]
const round=[52,49,47,46,46,47,49,52]
const flat=[52,48,46,46.5,46,46.5,46,46.5]

/** 计时从第一次触到原折返点开始。走到另一条尾巴的更低点也不回改起算日。
 * @param {'quick'|'slow'|'flip'|'flat'} mode @param {boolean} failed @param {number} count */
export function timer(mode,failed,count) {
  const slow=mode==='slow',top=mode==='flip',quiet=mode==='flat'
  const base=quiet?flat:slow?round:fast
  const start=base.indexOf(46)
  const fixed=quiet?8:slow?5:3
  const values=quiet?[...base,...(failed?[45,43,42]:[48,51,53])]:
    failed?[...base.slice(0,fixed),...(slow?[47,49,45]:[49,45])]:base
  const volumes=quiet?[8,7,2,1,1,1,1,1,...(failed?[4,6,5]:[6,9,8])]:
    slow?[7,5,3,2,2,3,5,7]:[7,6,8,7,8]
  const bars=closeDays(values.slice(0,count),top,volumes)
  const extreme=price(46,top)
  const hit=firstCross(bars,fixed,quiet?46.5:bars[0].close,extreme,!top,!quiet)
  const elapsed=hit?hit.day-1-start:null
  const name=quiet?'潜伏底':top?'倒置 V 形':slow?'圆底':'V 形底'
  return {bars,start,fixed,extreme,hit,elapsed,name,length:values.length}
}

/** 岛的共同空隙由两岸更近的一端决定，保留负号表示已经交叠。
 * @param {readonly import('./chart-data.js').Day[]} bars @param {boolean} top */
export function islandSpace(bars,top) {
  const left=bars[2],right=bars[5]
  const middle=bars.slice(3,5)
  const edge=top?Math.min(...middle.map(b=>b.low)):Math.max(...middle.map(b=>b.high))
  const a=top?left.high:left.low
  const b=right?(top?right.high:right.low):null
  const leftGap=top?difference(edge,a):difference(a,edge)
  if (b==null) return {edge,leftGap,rightGap:null,gap:null,band:null}
  const rightGap=top?difference(edge,b):difference(b,edge)
  const gap=Math.min(leftGap,rightGap)
  const near=top?Math.max(a,b):Math.min(a,b)
  const band=gap>0?{lower:Math.min(near,edge),upper:Math.max(near,edge)}:null
  return {edge,leftGap,rightGap,gap,band}
}

/** @param {boolean} top @param {number|null} shore 0、1、2 分别为原图、碰到、穿过
 * @param {number} [tail] */
export function island(top,shore,tail=0) {
  const rows=[
    {open:55,high:56,low:54,close:55,volume:400},
    {open:55,high:55,low:52,close:53,volume:400},
    {open:53,high:54,low:51,close:52,volume:500},
    {open:48,high:49,low:48,close:48,volume:600},
    {open:48,high:49,low:46,close:47,volume:400}
  ]
  if (shore!=null) {
    rows.push({open:51,high:51,low:50-shore,close:51,volume:700})
    if (tail) {
      const close=tail>0?53:48
      rows.push({open:51,close,high:Math.max(51,close),low:Math.min(51,close),volume:500})
    }
  }
  const bars=withPrevious(rows.map(({open,high,low,close,volume},i)=>({
    label:'第 '+(i+1).toLocaleString('en-US')+' 天',open:price(open,top),high:top?invert(low):high,low:top?invert(high):low,close:price(close,top),volume
  })))
  const space=islandSpace(bars,top)
  const extreme=top?bars[4].high:bars[4].low
  return {bars,space,extreme,away:space.gap>0?distance(bars[5].close,extreme):null}
}

/** 由两个相邻收盘点逐日还原。整数分加权后只做一次四舍五入，端点只收一次。 */
export function interpolate(points,k) {
  if (!Number.isSafeInteger(k)||k<=0) throw RangeError('间隔必须是正整数')
  const values=[points[0]]
  for (let i=1;i<points.length;i++) {
    const a=cents(points[i-1]),b=cents(points[i])
    for (let j=1;j<=k;j++) values.push(yuan(Math.round((a*(k-j)+b*j)/k)))
  }
  return values
}

export function horizon(bottom,continued,k,count) {
  const points=[44,48,52,50,54,51,53,...(continued?[55,54,57,55]:[49,51,47,49])]
    .slice(0,count).map(n=>price(n,bottom))
  const pointDays=points.map((_,index)=>index*k+1)
  const days=closeDays(interpolate(points,k))
  const extreme=points[4],level=points[5]
  const valid=bottom?points[6]>extreme:points[6]<extreme
  const overview=closeDays(points)
  const hit=valid?firstCross(overview,7,level,extreme,bottom):null
  const actual=valid?firstCross(days,6*k+1,level,extreme,bottom):null
  return {points,overview,days,pointDays,extreme,level,hit,actual,lag:actual?actual.day-pointDays[4]:null}
}

/** 一页最多十二日，保留上一页的最后一天。只还原第 7 到第 8 点这一段。 */
export function zoomPage(series,k,page) {
  const start=6*k
  const pages=Math.ceil(k/11)
  const offset=start+Math.min(Math.max(0,page),pages-1)*11
  return {bars:series.days.slice(offset,Math.min(offset+12,start+k+1)),offset,pages}
}

/** 章末照片。记录条件固定，严格结果另存一列。 */
export function photograph(group,continued,count) {
  const series=group?[55,51,47,50,47,...(continued?[49,48,45]:[49,50,52])]:
    [48,52,56,53,56,...(continued?[53,55,58]:[53,52,49])]
  const bars=closeDays(series.slice(0,count))
  const level=bars[3].close,extreme=bars[2].close
  const early=firstCross(bars,5,level,extreme,!!group,true)
  const strict=firstCross(bars,5,level,extreme,!!group)
  return {bars,level,extreme,early,strict}
}

export function recordToday(hit,today) {
  return !hit?1:hit.day===today?0:2
}

/** “碰到却没转向”须亲自用碰到口径记下 3 元。下图用严格口径等到第 8 天，报 5 元。 */
export function photosPassed(routes) {
  return ['0/0/0/0/1/0/2/2','0/0/0/1/1/0/2/2/3'].some(k=>routes.includes(k))&&
    routes.includes('1/0/1/1/0/1/1/0/2')
}
