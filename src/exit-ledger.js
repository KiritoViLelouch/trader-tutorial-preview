import {difference,withPrevious} from './chart-data.js'
import {account,buyPrice,date,downFill,session} from './exit-math.js'

/** 分批的每张回单各自扣费。没到两个目标时，最后一天对余股只报一张单。
 * @typedef {import('./exit-math.js').Fill} Fill
 * @typedef {import('./chart-data.js').Day} Day */
function sequence(closes,overrides={}) {
  const rows=closes.map((close,i)=>{
    const open=overrides[i+1]??closes[i-1]??close
    return session(date(i+1),open,Math.max(open,close),Math.min(open,close),close)
  })
  return withPrevious(rows)
}

const rallies=[
  sequence([54,57,59,57,56],{1:50,5:56}),
  sequence([54,51,50,49,48],{1:50,2:51,5:48}),
  sequence([52,50,49,48,48],{1:50,5:48})
]
export const profitDays=rallies.map(rows=>withPrevious(rows,buyPrice))

/** 触发向上目标按第一次碰到的价，若开盘已经跳过，就取开盘价。 */
export const upFill=(bar,target)=>bar.high>=target?Math.max(target,bar.open):null
export const lift=(old,close)=>Math.max(old,difference(close,2))

/** 截止日以前，每天先查昨天已写好的线，从不借今天收盘决定今天的卖点。
 * @param {number} route @param {number} method 0 到价，1 分两次，2 跟着最高收盘
 * @param {number} [through] */
export function takeProfit(route,method,through=5) {
  const bars=profitDays[route].slice(0,through)
  /** @type {Fill[]} */
  const fills=[]
  let left=200,stop=48,missed=0
  const diary=[]
  for (const [i,bar] of bars.entries()) {
    const day=i+1
    const today=method===2&&left&&day<5?stop:null
    function sell(price,shares) {
      fills.push({day,price,shares})
      left-=shares
    }
    if (left&&day===5) sell(bar.open,left)
    else if (left&&method===2) {
      const price=downFill(bar,today)
      if (price==null) stop=lift(stop,bar.close)
      else {
        missed=Math.round(difference(today,price)*100)*left/100
        sell(price,left)
      }
    } else if (left) {
      if (left===200) {
        const price=upFill(bar,54)
        if (price!=null) sell(price,method===1?100:200)
      }
      if (left===100) {
        const price=upFill(bar,58)
        if (price!=null) sell(price,100)
      }
    }
    const tomorrow=left&&method===2&&day<4?stop:null
    diary.push({day,today,tomorrow,...account(200,fills)})
  }
  return {...account(200,fills),bars,diary,missed}
}

/** 用一段收盘交代背景。两根斜线只标旧记录，绝不外推成交。 */
export const approach=sequence([45,49,47,51,49,53,50]).map((bar,i)=>({...bar,label:'前段 '+(i+1)}))

/** 第四份的“再等一天”另作反例，不回填到原记录。每份从同一笔 100 股旧股开始。 */
export function discipline(index,plus=false,wait=false) {
  const gap=index===3
  const bars=withPrevious(gap?[
    session(date(1),45,47,45,46),session(date(2),47,49,46,48)
  ]:[
    session(date(1),51,52,49,51),
    plus?session(date(2),52,53,51,52):session(date(2),51,52,50,51)
  ],buyPrice)
  const planned=downFill(bars[0],48)
  const day=gap&&!wait?1:2
  const price=bars[day-1].open
  const followed=planned==null?day===2:day===1&&price===planned
  return {bars,day,price,followed,...account(100,[{day,price,shares:100}])}
}

export function fourSlips(plus=false,wait=false,count=4) {
  const records=Array.from({length:count},(_,i)=>discipline(i,plus,wait))
  if (count!==4) return {records,summary:null}
  const wins=records.filter(row=>row.net>0).length
  const total=records.reduce((sum,row)=>sum+Math.round(row.net*100),0)/100
  const followed=records.filter(row=>row.followed).length
  return {records,summary:{total,average:total/count,rate:wins/count*100,followed}}
}
