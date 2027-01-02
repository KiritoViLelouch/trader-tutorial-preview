import {withPrevious} from './chart-data.js'

/** @typedef {ReturnType<typeof queueStep>} Queue */
/** @typedef {{filled:number,paid:number,cash:number}} QueueReceipt */
const ceiling=22
const cents=n=>Math.round(n*100)
const printed=(time,price,volume)=>({time,price,volume})
const opening=printed('10:00 前',22,500)
const flat=[opening,printed('到 10:30',22,200),printed('11:00',22,100)]
const again=close=>[opening,printed('到 10:30',22,600),printed('11:00',21,200),printed('收盘',close,200)]
const raised=[printed('开盘',20,400),printed('随后',21,300),printed('11:00',21,100),printed('收盘',22,400)]
const days=[flat,again(22),again(20.5),flat,raised]
const names=['甲','乙','丙','丁','戊']

/** 只描述题给经过。买队是否仍在另查盘口，不从一根日线推断。 */
export function queueShape({open,high,low,close,volume},limit=ceiling) {
  if (!(volume>0)||high!==limit) return ''
  if (low===limit) return '一字'
  if (close<limit) return '打开未回封'
  return open===limit?'T 字':'从低处拉到涨停'
}

/** 把已经揭开的分段成交折成一根日线。甲、丁的末笔之后不补成交。 */
export function tapeDay(group,step=4) {
  if (!Number.isInteger(step)||step<1||step>4) throw RangeError('仅使用已经发生的成交')
  const prints=days[group].slice(0,step).map(p=>({...p}))
  const prices=prints.map(p=>p.price)
  const bar={label:names[group],previous:20,open:prices[0],high:Math.max(...prices),low:Math.min(...prices),
    close:prices.at(-1),volume:prints.reduce((n,p)=>n+p.volume,0)}
  // 甲乙丙丁另给 10 点的委托队列，成交价和数量本身说明不了这一点。
  return {bar,prints,earlyQueue:days[group][0]===opening,sealed:step<4?null:group!==2,shape:step<4?'':queueShape(bar)}
}

/** 独立练习固定一手。价量在进入本次排队以前先核对。 */
export function queueError(price,qty) {
  if (!Number.isFinite(price)||price<=0||!Number.isFinite(qty)||qty<=0) return '价格和股数都得大于零。请填每股 22 元，买 100 股，再提交。'
  if (price>ceiling) return '你出的价超过了 22 元的涨停价。改成 22 元再提交。'
  if (!Number.isInteger(qty)||qty%100!==0) return '买入的股数要是 100 股的整数倍。这次请填 100 股，再提交。'
  if (price*qty>3000) return '要花的钱超过了你手里的 3,000 元。把股数改成 100 股再试。'
  if (price!==ceiling||qty!==100) return '这里只能模拟按 22 元买 100 股的排队过程。改好价格和股数，再提交。'
  return ''
}

/** 撤掉的股数不算成交，先消耗前方挂单，再轮到自己，最后才是后方。
 * @param {{ahead:number,mine?:number,behind?:number,front?:number,back?:number,volume:number}} start */
export function settleQueue({ahead,mine=100,behind=0,front=0,back=0,volume}) {
  if (![ahead,mine,behind,front,back,volume].every(n=>Number.isSafeInteger(n)&&n>=0)) return null
  if (front>ahead||back>behind) return null
  const before=ahead-front
  const total=before+mine+behind-back-volume
  if (total<0) return null
  const filled=Math.min(mine,Math.max(0,volume-before))
  const remaining=Math.max(0,before-volume)
  const paid=ceiling*filled
  return {ahead:remaining,mine:mine-filled,behind:total-remaining-(mine-filled),filled,
    total,volume,paid,cash:3000-paid,done:true,event:''}
}

/** 排队开始时已经成交的 500 股不参与这次分配。 */
export function queueStep(group,step) {
  const short=group===0||group===3
  const path=short?[0,0,0,200,300]:[0,0,0,400,500,600]
  const i=Math.min(step,path.length-1)
  const volume=path[i]
  const update=settleQueue({ahead:600,behind:i>=1?100:0,front:i>=2?200:0,volume})
  const event=['上午 10 点，你挂了 100 股的买单','你的后面又排了 100 股','你前面的人撤了 200 股'][i]??
    '又有 '+(volume-path[i-1])+' 股按 22 元成交'
  return {...update,event,done:i===path.length-1}
}
export function queueDetail(side,volume,step=2) {
  const front=side===0&&step>=1?200:0
  const back=side===1&&step>=1?200:0
  const record=settleQueue({ahead:600,behind:300,front,back,volume:step>=2?volume:0})
  if (!record) return null
  const event=step===0?'撤单前':step===1?(side?'后面':'前面')+'撤 200 股':'再成交 '+volume+' 股'
  return {...record,event,done:step===2}
}

const bar=(open,high,low,close,lots)=>({open,high,low,close,volume:lots*100})
const mornings=[bar(24.2,24.2,23,23,14),bar(23.1,23.5,22,22.5,16),
  bar(19.68,20,19,20,14),bar(21.78,22,21,21,12)]
export function queueNext(group) {
  return {...mornings[group],label:names[group]+'次日',previous:tapeDay(group).bar.close}
}
/** @param {number[]} groups @param {number} [fee] @param {Record<number,QueueReceipt>} [receipts] */
export function queuePool(groups,fee=0,receipts) {
  const rows=groups.map(group=>{
    const {open,previous:close}=queueNext(group)
    const {filled,paid}=receipts?receipts[group]:queueStep(group,5)
    const percent=(cents(open)-cents(close))*100/cents(close)
    const net=filled?(cents(open)*filled-cents(paid)-2*cents(fee))/100:0
    return {group,close,open,percent,filled,net}
  })
  const average=rows.length?rows.reduce((sum,r)=>sum+r.percent,0)/rows.length:0
  return {rows,mean:rows.length?Math.sign(average)*Math.round(Math.abs(average)*100)/100:null,
    total:rows.reduce((sum,r)=>sum+cents(r.net),0)/100,filled:rows.filter(r=>r.filled>0).length}
}

/** 本题只标个股上涨而参照指数下跌这一种逆势。 */
export function indexDiff(level,stock=10) {
  const index=(level-1000)/10
  return {stock,index,difference:stock-index,opposite:stock>0&&index<0}
}
const later=[
  [bar(23,24,22,24,10),bar(24,25,23,25,12)],
  [bar(23,23,21,21,10),bar(21,21,20,20,12)]]
export function oppositeBars(tail=-1,day=0) {
  const rows=later[tail]?.slice(0,day)??[]
  return withPrevious([tapeDay(4).bar,...rows.map((r,i)=>({...r,label:i?'后天':'明天'}))],20)
}
export function oppositeTrade(buy,tail,day) {
  const bars=oppositeBars(tail,day)
  const entered=buy&&bars.length>1
  const sold=entered&&bars.length===3
  const shares=entered&&!sold?100:0
  const fees=entered?(sold?10:5):0
  const cash=3000-(entered?bars[1].open*100:0)+(sold?bars[2].close*100:0)-fees
  const total=cash+shares*bars.at(-1).close
  return {shares,cash,total,delta:total-3000,fees}
}

/** 章末替换历史队列里同样大的一个位置，撤回时恢复原单。
 * 当天只给当天的回单。成交带与成交总股数不随试算改变。 */
export function queueCase(group,late,cancel) {
  const ahead=late?700:400
  const volume=group?1100:500
  const state=settleQueue({ahead,mine:cancel?0:100,behind:1100-ahead-(cancel?0:100),volume})
  const cash=state.cash-(state.filled?5:0)
  const status=cancel?'已撤回':state.filled?'已成交':'没排到'
  const day=group?bar(22,22,20,20,20):bar(22,22,22,22,10)
  return {state:{...state,cash},day:{...day,previous:20,label:'当天'},status,available:0}
}

const nextDay=[bar(23,24,21,21,12),bar(19,21,19,21,12)]
export function queueSale(group,late,cancel,close) {
  const {state}=queueCase(group,late,cancel)
  const quote=close?nextDay[group].close:nextDay[group].open
  const balance=state.cash+(state.filled?state.filled*quote-5:0)
  return {quote,price:state.filled?quote:null,fees:state.filled?10:0,balance,delta:balance-3000}
}

/** @param {string[]} routes */
export function queueingPassed(routes) {
  const lateOrders=new Set(),seen=new Set()
  for (const key of routes) {
    if(!/^[01]\/[01]\/[01]\/1\/[01]\/1$/.test(key)) continue
    const [group,late,cancel]=key.split('/').map(Number)
    if(late&&!cancel) lateOrders.add(group)
    seen.add(key)
  }
  return lateOrders.size===2&&seen.size>=3
}
