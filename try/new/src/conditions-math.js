const cents=n=>Math.round(100*n)
const lot=100
const cost=5

export const rangeSets=[
  [30,30.6,30.2,30,30.2],[30,30.1,30.2,30.3,30.4],[30,29.9,29.8,29.7,29.6],[30,30,30,30,30]
]

/** 只拿最后几天的收盘相互比较，不把窗口前一天的方向也算进去。
 * @param {readonly number[]} prices @param {number} days @param {number} limit @param {boolean} inclusive */
export function pauseRule(prices,days,limit,inclusive) {
  const recent=prices.slice(-days).map(cents)
  const missing=Math.max(0,days-recent.length)
  const high=recent.length?Math.max(...recent):0
  const low=recent.length?Math.min(...recent):0
  const up=recent.some((n,i)=>i>0&&n>recent[i-1])
  const down=recent.some((n,i)=>i>0&&n<recent[i-1])
  const turns=!missing&&(high===low||(up&&down))
  const fits=!missing&&(inclusive?high-low<=cents(limit):high-low<cents(limit))
  return {missing,high:high/100,low:low/100,span:(high-low)/100,turns,fits,pause:turns&&fits}
}

/** 昨收固定为 30 元。只检查十点和十一点，不能用后来的价倒填成交。 */
export function tickRule(up,threshold,inclusive,act,step,ending) {
  const sign=up?1:-1
  const prices=[30,30+sign,30+2*sign,30+2*sign].slice(0,step+1)
  const trigger=prices.findIndex((price,i)=>{
    if(i!==1&&i!==2) return false
    const movement=sign*(price-30)
    return inclusive?movement>=threshold:movement>threshold
  })
  const index=act?trigger:-1
  const price=index<0?null:prices[index]
  const next=step<4?null:(up?[31.5,33]:[28.5,30])[ending]
  const diff=next===null?null:price===null?0:sign*(cents(price)-cents(next))
  return {prices,index,price,trigger,next,diff}
}

/** @param {number[]} closes @param {number} day @param {Record<number,number>} [opens] */
function candles(closes,day,opens={}) {
  return closes.slice(0,day).map((close,index)=>({close,open:opens[index+1]??closes[index-1]??close}))
}

/** 条件在收盘查一次。未到应卖的那一天，不记一笔虚拟卖出。 */
export function trendRule(buy,line,path,day) {
  const later=[[23,24,25],[20,18,17],[21,21,23]][path]
  const bars=candles([20,21,22,...later],day,{5:[23,19,20][path]})
  const entered=buy&&day>=4
  const triggered=day>=4?entered&&bars[3].close<line:null
  const due=triggered?5:6
  const exitDay=entered&&day>=due?due:null
  const exit=exitDay===null?null:(triggered?bars[4].open:bars[5].close)
  const cash=3000-(entered?22*lot+cost:0)+(exit===null?0:exit*lot-cost)
  return {bars,triggered,exitDay,exit,cash,shares:entered&&exit===null?lot:0,
    diff:day<4||(entered&&exit===null)?null:cash-3000}
}

/** 只拿第二手试算，第一手从头到尾在两本账里。 */
export function defendRule(mode,path,day) {
  const later=[[21,20,19],[23,24,25],[23,22,21]][path]
  const bars=candles([24,23,22,...later],day,{5:[21,24,24][path]})
  const sold=mode!==0&&day>=4
  const triggered=day>=4?mode===2&&bars[3].close>=23:null
  const buyBack=triggered&&day>=5?bars[4].open:null
  const shares=sold&&buyBack===null?lot:2*lot
  const cash=1000+(sold?22*lot-cost:0)-(buyBack===null?0:buyBack*lot+cost)
  const diff=day<6?null:cash-1000+(shares-200)*bars[5].close
  return {bars,cash,shares,buyBack,diff,triggered}
}

export function outsideRange(close) {
  return cents(close)<3980||cents(close)>4020
}

export function waitRule(path,day) {
  const price=[40,42,38][path]
  const bars=candles([40,40.2,40,39.8,40,price,price],day)
  const triggered=day<6?null:outsideRange(bars[5].close)
  const gross=day<7?null:(bars[6].open-40)*lot
  const diff=gross===null?null:gross-2*cost
  const shares=day===6?lot:0
  const cash=day===6?5000-40*lot-cost:5000+(diff??0)
  return {bars,triggered,gross,diff,cash,shares}
}

/** 情景。按实际动作结账，另保留按约定会写下的动作。 */
export function conditionCase(group,entry,limit,decision) {
  const bars=group?candles([29,30,31,29,27,26],6,{5:28}):candles([29,30,31,30,30,32],6,{5:29})
  const line=30+limit
  const entered=entry===0
  const trigger=entered&&bars[3].close<line
  const adhered=trigger===(decision===0)
  const sale=!entered?null:decision===0?bars[4].open:bars[5].close
  const diff=sale===null?0:lot*(sale-31)-2*cost
  return {bars,line,entered,trigger,adhered,sale,diff,cash:3500+diff}
}

export function conditionsPassed(routes) {
  const groups=new Set()
  for (const key of routes) {
    if(!/^[01]\/[01]\/[01]\/[01]\/[012]$/.test(key)) continue
    const [group,entry,limit,decision,answer]=key.split('/').map(Number)
    const story=conditionCase(group,entry,limit,decision)
    const result=story.diff>0?0:story.diff<0?1:2
    if (story.adhered&&answer===result) groups.add(group)
  }
  return groups.size===2
}
