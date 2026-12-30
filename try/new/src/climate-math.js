import {money} from './numbers.js'

export const year=[100,102,101,105,108,110,112,115,118,120,116,111,108]
export const paths=[
  [100,103,102,106,105,108],
  [100,97,98,94,95,92],
  [100,104,98,105,97,101],
  [100,101,100,99,100,101],
  [100,102,100,104,103,105]
]
export const labels=['偏牛','偏熊','像牛皮市','像猴市','分不清']
export const books=[
  {label:'甲',prices:[100,102,101,105,104,107],volume:2400,last:49,now:51,ends:[111,103]},
  {label:'乙',prices:[200,210,196,208,192,202],volume:1600,last:52,now:48,ends:[210,194]}
]

const known=n=>Number.isFinite(n)&&n>0
export const points=(numbers,offset=0)=>numbers.map((value,i)=>({month:i+1+offset,value}))
export const rate=(a,b)=>known(a)&&Number.isFinite(b)?(b-a)*100/a:null
export const daily=(total,days)=>Number.isFinite(total)&&total>=0&&known(days)?total/days:null
export const released=(previous,next,before)=>before?next:previous
export const side=n=>n===50?'临界':n<50?'收缩':'扩张'

/** 单独保留起月、末月。相隔五个月的六个月末只算五次方向。 */
export function interval(start,end,data=year) {
  const a=data[start-1],b=data[end-1]
  if(!known(a)||!known(b)||end<=start) return null
  return {a,b,delta:b-a,pct:rate(a,b)}
}
export function caption(start,end,data=year) {
  const result=interval(start,end,data)
  if(!result)return '缺少两端的点位，先不算。'
  const {delta,pct}=result
  const period='从第 '+start+' 月到第 '+end+' 月，'
  if(!delta)return period+'两端的点位相同。'
  return period+(delta>0?'涨':'跌')+'了 '+Math.abs(delta)+' 点，变化为 '+money(pct,2,true)+'%。'
}

/** 数方向改变，忽略中途的平段。分类直接交叉相乘，不比较四舍五入后的百分数。 */
export function measure(values) {
  if(values.length!==6||!values.every(known))return null
  const high=Math.max(...values),low=Math.min(...values)
  const delta=values[5]-values[0]
  let prior=0,turns=0
  const moves=[]
  for (let i=1;i<values.length;i++) {
    const sign=Math.sign(values[i]-values[i-1])
    moves.push(sign>0?'上':sign<0?'下':'平')
    if (!sign) continue
    if (prior&&prior!==sign) turns++
    prior=sign
  }
  return {high,low,width:high-low,span:(high-low)*100/values[0],delta,pct:delta*100/values[0],moves,turns}
}

export function describe(values,line) {
  const info=measure(values)
  if(!info)return '缺资料'
  const base=values[0],move=info.delta*100,spread=info.width*100
  if(move>=base*line)return labels[0]
  if(move<=-base*line)return labels[1]
  if(spread<=base*3)return labels[2]
  if(spread>=base*8&&info.turns>=2&&Math.abs(move)<=base*3)return labels[3]
  return labels[4]
}

/** 给定图注编号，复原交稿时能写的三句话。后来不参与分类、调查和日均的计算。 */
export function article(graph,line,missing,late) {
  const {prices,volume,last,now}=books[graph]
  const info=measure(prices)
  const average=daily(volume,missing?null:20)
  const recent=released(last,now,!late)
  const name=describe(prices,line)
  const averageLine=average==null?'本月天数漏印，只记共 '+money(volume,0)+' 万股。':
    '日均 '+average+' 万股，比前月变化 '+money(rate(100,average),2,true)+'%。'
  return {info,average,recent,name,text:caption(1,6,prices)+'按 '+line+'% 这条线，'+name+'。'+averageLine+'交稿前最近一次调查为 '+recent+'%。'}
}
export const forecasts=['先猜下月涨','先猜下月跌','只写这六个月']
export function follow(graph,guess,ending) {
  const book=books[graph]
  const price=book.ends[ending]
  const delta=price-book.prices[5]
  const result=guess===2?'未猜':guess===ending?'猜中':'没中'
  return {price,delta,result}
}

export function climatePending(routes) {
  const valid=[]
  for(const route of routes) {
    if (!/^[01]\/[01]\/[0-4]\/[01]\/[0-2]\/[01]\/[0-2]\/[01]$/.test(route))continue
    const [threshold,graph,name,missing,busy,late]=route.split('/').map(Number)
    const report=article(graph,threshold?10:6,missing,late)
    if(labels[name]===report.name&&busy===(missing?2:graph))valid.push({graph,missing,late})
  }
  const pending=[]
  for (const [i,book] of books.entries()) if (!valid.some(row=>row.graph===i)) pending.push(book.label+'图')
  if (!valid.some(row=>row.missing)) pending.push('天数漏印')
  if (!valid.some(row=>row.late)) pending.push('交稿后发布')
  return pending
}
export const climatePassed=routes=>climatePending(routes).length===0
