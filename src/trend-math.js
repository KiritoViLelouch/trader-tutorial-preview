import {withPrevious} from './chart-data.js'
import {closeBars} from './averages-math.js'

/** @typedef {import('./chart-data.js').Day} Day */
const original=withPrevious([
  {label:'1',open:51,high:52,low:50,close:51,volume:400},
  {label:'2',open:51,high:51,low:48,close:49,volume:500},
  {label:'3',open:50,high:52,low:50,close:51,volume:400},
  {label:'4',open:51,high:52,low:49,close:50,volume:300},
  {label:'5',open:52,high:54,low:52,close:53,volume:500},
  {label:'6',open:53,high:54,low:51,close:52,volume:400},
  {label:'7',open:54,high:56,low:54,close:55,volume:400},
  {label:'8',open:55,high:56,low:53,close:54,volume:300},
  {label:'9',open:54,high:57,low:54,close:56,volume:500}
])
const alternate=withPrevious([...original.slice(0,7),
  {label:'8',open:55,high:56,low:51,close:52,volume:300},
  {label:'9',open:52,high:55,low:52,close:54,volume:500}
])
export const foldedDays=(count,other=false)=>(other?alternate:original).slice(0,count)

/** 只拿已揭开的相邻两根，不从完整底稿偷看明天。
 * @param {readonly Day[]} bars @param {number} index */
export function trough(bars,index) {
  if (!bars[index-1] || !bars[index+1]) return null
  return bars[index].low<bars[index-1].low && bars[index].low<bars[index+1].low
}

/** @param {number[]} selected @param {number} index */
export function togglePoint(selected,index) {
  if (selected.includes(index)) return selected.filter(i=>i!==index)
  return [...selected.slice(-1),index].sort((a,b)=>a-b)
}

/** 用同一日期的差做分母。两点按时间先后存，平移只改截距。 */
export function ruler(first,p,last,q) {
  if (last<=first) throw RangeError('需要两个不同日期')
  const step=(q-p)/(last-first)
  const at=index=>p+(index-first)*step
  return {first,last,step,at}
}

export function channel(step,highPlus=false,tail=0) {
  const bars=Array.from({length:tail?11:7},(_,index)=>{
    const middle=50+Math.min(index,6)*step+Math.max(index-6,0)*tail
    const close=middle+(index%2?-1:1)
    const extra=step===.5&&index===4&&highPlus?1:0
    return {label:String(index+1),open:close,close,high:close+1+extra,low:close-1,volume:400}
  })
  const shift=step<0?0:1
  const key=step<0?'high':'low'
  const base=ruler(shift,bars[shift][key],shift+2,bars[shift+2][key])
  const offset=step<0?bars[1].low-base.at(1):bars[0].high-base.at(0)
  const upper=index=>base.at(index)+Math.max(0,offset)
  const lower=index=>base.at(index)+Math.min(0,offset)
  const overshoot=bars.map((b,i)=>Math.max(0,b.high-upper(i),lower(i)-b.low))
  return {bars:withPrevious(bars),upper,lower,step:base.step,width:Math.abs(offset),overshoot}
}

export const steps=[-1,-.5,0,.5,1]
export const motion=step=>step===0?'走平':step>0?'上移':'下移'
export function identify(u,v) {
  if (u===v) return u===0?'矩形':u>0?'上升通道':'下降通道'
  if (u>v) return '开口变宽'
  if (u===0) return '上升三角形'
  if (v===0) return '下降三角形'
  if (u*v<0) return '对称三角形'
  return u>0?'上升楔形':'下降楔形'
}

/** @param {number} u @param {number} v */
export function outline(u,v,flag=false) {
  const upper=i=>(flag?52:53)+u*i
  const lower=i=>(flag?48:47)+v*i
  const widths=Array.from({length:5},(_,i)=>upper(i)-lower(i))
  if (widths.some(n=>n<2||n>8)) return null
  const bars=widths.map((_,i)=>{
    const top=upper(i),bottom=lower(i)
    const mid=(top+bottom)/2
    const close=u>v?mid:mid+(i%2?-.5:.5)
    return {label:String(i+1),open:close,close,high:i%2?mid+.5:top,low:i%2?bottom:mid-.5,
      volume:flag?[500,400,300,300,200][i]:400}
  })
  return {bars:withPrevious(bars),upper,lower,widths,u,v,shape:identify(u,v)}
}

/** 边长越界时不让上、下边换位。 */
export function changeSlope(u,v,upper,next) {
  const trial=upper?{u:next,v}:{u,v:next}
  return steps.includes(next)&&outline(trial.u,trial.v)?{...trial,refused:false}:{u,v,refused:true}
}

/** @param {Day[]} bars @param {number[]} values @param {number[]} volumes */
function append(bars,values,volumes) {
  const tail=closeBars([bars.at(-1).close,...values]).slice(1)
  return withPrevious([...bars,...tail.map((b,i)=>({...b,label:String(bars.length+1+i),volume:volumes[i]}))])
}

/** 前段方向与旗面方向分开。没有前段只给五天图，不带猜出来的昨收。 */
export function flagSample(lead,style,direction=0) {
  const u=style==='level'?0:style==='narrow'?-.25:lead<0?.5:-.5
  const shape=outline(u,style==='narrow'?.25:u,true)
  const closes=lead>0?[42,46,50]:lead<0?[59,54,50]:[50,50,50]
  const earlier=lead==null?[]:closeBars(closes).map((day,i)=>({...day,volume:lead?[600,800,1000][i]:400}))
  const base=withPrevious([...earlier,...shape.bars].map((b,i)=>({...b,label:String(i+1)})))
  const last=base.at(-1).close
  const bars=direction&&lead!=null?append(base,[last+direction*2,last+direction*4],[600,800]):base
  const name=lead==null?'':!lead?shape.shape:style==='narrow'?'像尖旗形':style==='level'?
    (lead>0?'上涨':'下跌')+'中的矩形':lead>0?'像上升旗形':'像下降旗形'
  return {shape,bars,change:lead==null?null:closes[2]-closes[0],name}
}

const endings=[[52,52,51],[54,55,56],[54,52,51],[54,55,52],[54,53,55]]
export const stamp=diff=>diff>0?'外':diff<0?'内':'边'
function afterSix(bars,down,closes,count) {
  if (!count) return bars
  const sixth=down?{open:49.5,high:50,low:46}:{open:51.5,high:54,low:51}
  const first=withPrevious([...bars,{label:'6',...sixth,close:closes[0],volume:600}])
  return append(first,closes.slice(1,count),[500,400])
}

/** 截止后才出现的收盘不参加判断。退回内侧和恰好碰边分开。 */
export function boundary(sample,count,horizon) {
  const shape=outline(0,.5)
  const bars=afterSix(shape.bars,false,endings[sample],count)
  const gaps=bars.slice(5).map(bar=>bar.close-53)
  const record=gaps.slice(0,horizon)
  const back=record.findIndex(n=>n<0)
  const waiting=count<horizon
  const note=waiting?'还在等':record[0]<=0?'只在盘中越过':
    back===1?(horizon===2?'次日退回':'次日已退回'):back===2?'第三天退回':
      record.includes(0)?horizon===2?'碰边':'碰边后又在外':horizon===2?'两天都在外':'三天都在外'
  return {bars,gaps,waiting,note,shape}
}

/** 章末从第 6 天开始。向下查时把减法反过来，正号始终表示在外。 */
export function message(group,byClose,tail,count) {
  const shape=group?outline(-.5,0):outline(0,.5)
  const level=group?47:53
  const closes=group?(tail?[48,49,46]:[48,46,45]):(tail?[54,52,55]:[54,55,52])
  const bars=afterSix(shape.bars,!!group,closes,count)
  const distance=p=>group?level-p:p-level
  const intraday=count?distance(group?bars[5].low:bars[5].high):null
  const gaps=bars.slice(5).map(b=>distance(b.close))
  const initial=byClose?gaps[0]:intraday
  const verdict=count===0?'还在等':initial<=0?'当天未过':gaps.some(n=>n<0)?'已退回':'仍在外'
  return {bars,level,shape,intraday,gaps,verdict}
}

export function messagePassed(routes) {
  const both=[0,1].some(basis=>routes.includes('0/0/0/'+basis+'/0/0/0')&&routes.includes('0/0/0/'+basis+'/1/0/0/1'))
  const below=routes.some(key=>key==='1/1/1/1/0/0/2'||key==='1/1/1/1/1/0/0/2')
  return both&&below
}
