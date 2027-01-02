import {bodyEdges} from './candle-math.js'
import {difference,mergeDays,withPrevious} from './chart-data.js'

/** @typedef {import('./chart-data.js').Day} Day */
export const rising=[
  {label:'一',open:44,high:47,low:43,close:46,volume:300},
  {label:'二',open:46,high:49,low:45,close:48,volume:300},
  {label:'三',open:48,high:51,low:47,close:50,volume:400}
]
export const falling=[
  {label:'一',open:56,high:57,low:53,close:54,volume:300},
  {label:'二',open:54,high:55,low:51,close:52,volume:300},
  {label:'三',open:52,high:53,low:49,close:50,volume:400}
]

export const cloud=[
  {label:'昨天',open:50,high:54,low:49,close:54,volume:400},
  {label:'今天',open:55,high:56,low:50,close:51,volume:600}
]
export const downInside=[
  {label:'昨天',open:50,high:54,low:49.5,close:54,volume:400},
  {label:'今天',open:52,high:53,low:49,close:49,volume:600}
]
export const upInside=[
  {label:'昨天',open:50,high:51,low:47,close:48,volume:400},
  {label:'今天',open:49,high:52,low:47,close:52,volume:600}
]

/** @param {readonly Day[]} pair */
export function foldPair(pair) {
  const [a,b]=pair
  const bar=mergeDays(pair,'两天')
  const mid=(a.open+a.close)/2
  const inside=(a.open-b.open)*(a.close-b.open)<0
  const penetrate=a.close>a.open && b.open>a.close && b.close<mid && b.close>a.open
  const out=inside && (a.close>a.open?b.close<a.low:b.close>a.high)
  const kind=bar.close>bar.open?'阳线':bar.close<bar.open?'阴线':'开收相等'
  return {bar,mid,inside,penetrate,out,kind}
}

export const returnPair=[
  {label:'昨天',open:54,high:55,low:50,close:50,volume:700},
  {label:'今天',open:49,high:51,low:48,close:50,volume:300}
]
export const star=[
  {label:'昨天',open:50,high:54,low:49,close:53,volume:400},
  {label:'今天',open:55,high:56,low:53,close:55.2,volume:200}
]
export const sameHigh=[
  {label:'昨天',open:50,high:54,low:49,close:53,volume:400},
  {label:'今天',open:53,high:54,low:50,close:51,volume:400}
]
export const flatThenDown=[
  {label:'平一',open:50,high:52,low:49,close:51,volume:300},
  {label:'平二',open:51,high:52,low:50,close:51,volume:200},
  {label:'昨天',open:51,high:52,low:50,close:51,volume:300},
  {label:'今天',open:51,high:51,low:46,close:46,volume:700}
]

export const examples=['收盘 49.50 元，差一点到 50 元','收盘 50 元，刚好到线','收盘 51 元，回到实体里面','实体跳到上面','两天同高','横着走后落下一大截','跌了一段后的回升','上涨中间歇一下']
/** 只替换题目指定的一项，合图总是最后两天。 */
export function inspect(example,down=false,changed=false) {
  const left=down?falling:rising
  const pair=example<=2?[returnPair[0],{...returnPair[1],close:[49.5,50,51][example]}]:
    example===3?star:example===4?[sameHigh[0],{...sameHigh[1],high:changed?53:54}]:
    example===5?flatThenDown:upInside
  const lead=example<=2?[...left,{label:'四',open:50,high:54,low:50,close:54,volume:400}]:left
  const bars=withPrevious([...lead,...pair])
  const [a,b]=bars.slice(-2)
  const {top,bottom}=bodyEdges(a)
  const place=b.close<bottom||b.close>top?'外':b.close===bottom||b.close===top?'边上':'内'
  return {bars,a,b,bar:mergeDays([a,b],'合图'),place,delta:difference(b.close,a.close),
    distance:Math.max(0,difference(bodyEdges(b).bottom,top)),tops:Math.abs(difference(a.high,b.high))}
}

export const upGap=[
  {label:'昨天',open:49,high:51,low:48,close:50,volume:400},
  {label:'今天',open:53,high:54,low:52,close:53,volume:600}
]
export const downGap=[
  {label:'昨天',open:53,high:54,low:52,close:53,volume:400},
  {label:'今天',open:50,high:51,low:49,close:50,volume:600}
]

/** @param {Day} a @param {Day} b */
export function space(a,b) {
  const up=difference(b.low,a.high)
  const down=difference(a.low,b.high)
  const ascending=up>=down
  const lower=ascending?a.high:b.high
  const upper=ascending?b.low:a.low
  const width=Math.max(0,up,down)
  return {width,lower,upper,openDiff:difference(b.open,a.close),ascending,touch:upper===lower}
}

/** 量的是原来那条缝。补过的部分不复活，直接越过也不能推定逐价有成交。
 * @param {readonly Day[]} pair @param {readonly Day[]} after */
export function coverage(pair,after) {
  const {width,lower,upper,ascending}=space(pair[0],pair[1])
  let remaining=width
  let crossed=false
  return after.map(day=>{
    if (remaining>0 && (ascending?day.high<lower:day.low>upper)) crossed=true
    const now=ascending?difference(day.low,lower):difference(upper,day.high)
    remaining=Math.max(0,Math.min(remaining,now))
    return {remaining,crossed}
  })
}

export const surroundings=[
  [{label:'一',open:52,high:55,low:48,close:50,volume:300},
    {label:'二',open:50,high:54,low:48,close:52,volume:400},
    {label:'三',open:52,high:53,low:49,close:50,volume:300}],
  [{label:'一',open:49,high:51,low:48,close:50,volume:300},
    {label:'二',open:50,high:51,low:48,close:49,volume:400},
    {label:'三',open:49,high:51,low:48,close:50,volume:300}],
  rising
]
export const paths=[
  [{label:'后1',open:53,high:55,low:52.5,close:54,volume:500},
    {label:'后2',open:54,high:57,low:53,close:56,volume:400},
    {label:'后3',open:56,high:58,low:55,close:57,volume:400}],
  [{label:'后1',open:53,high:54,low:51.5,close:52,volume:500},
    {label:'后2',open:52,high:53,low:51,close:51,volume:600},
    {label:'后3',open:51,high:52,low:48,close:49,volume:500}]
]

/** 只根据已揭的天数返回线和讲解。下面是对这六份记录的描述，不拿天数做通用规则。 */
export function gapNote(background,branch,day) {
  const prefix=surroundings[background]
  const before=mergeDays(prefix,'以前')
  const extra=paths[branch].slice(0,day)
  const bars=withPrevious([...prefix,...upGap,...extra])
  const record=coverage(upGap,extra)
  const left=record.at(-1)?.remaining??space(upGap[0],upGap[1]).width
  const filled=record.findIndex(item=>item.remaining===0)+1
  const last=bars.at(-1).close
  const diff=difference(last,upGap[1].close)
  let note='先记下你的猜测。点「多看一天」，看看后来怎么样。'
  if (day && left===.5) note='缺口已经补了一半，还不能确定叫什么。'
  const when='留缝后的第 '+filled+' 个交易日补完'
  if (filled) note=when+'，先看下一笔。'
  if (day===3) {
    if (background===0) note=last<=before.high?'偏普通，仍在原来 48 到 55 元之间。':'后来才走出老范围，还难分。'
    if (background===1) note=extra.every(d=>d.close>before.high)?'偏突破，后面三天都收在旧高 51 元之外。':'出了老范围又退回，还难分。'
    if (background===2) note=filled?'事后像竭尽。'+when+'，最后一天收盘 '+last+' 元。':'偏持续，从 44 元一路走到 '+last+' 元。'
  }
  return {bars,before,record,left,filled,last,diff,note}
}

/** 正常限幅的沪市主板普通股，昨收先换成分，按分四舍五入。 */
export function boundary(previous,direction) {
  const cents=Math.round(previous*100)
  if (cents<=0 || !Number.isSafeInteger(cents) || Math.abs(direction)!==1) throw RangeError('请核对昨收和方向')
  return Math.floor((cents*(10+direction)+5)/10)/100
}

export function ceilingDays(mode) {
  const direction=mode==='down'?-1:1
  const first={...upGap[0],label:'前日',close:mode==='cent'?50.05:50}
  const rows=[first]
  if (mode==='open') rows.push(
    {label:'第1天',open:55,high:55,low:51,close:54,volume:800},
    {label:'第2天',open:54,high:55,low:53,close:54,volume:400})
  else if (mode!=='empty' && mode!=='cent') {
    for (let day=1;day<=2;day++) {
      const price=boundary(rows.at(-1).close,direction)
      const volume=(direction===1?day:3-day)*100
      rows.push({label:'第'+day+'天',open:price,high:price,low:price,close:price,volume})
    }
  }
  return withPrevious(rows)
}

export function limitSpace(previous,direction) {
  const price=boundary(previous.close,direction)
  const maximum=Math.max(0,direction>0?difference(price,previous.high):difference(previous.low,price))
  return {price,maximum}
}
