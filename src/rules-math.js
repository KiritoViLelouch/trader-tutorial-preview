/** @typedef {{close:boolean,budget:number}} SavedOrder */
/** @typedef {{trigger?:string,price?:number,shares?:number,unfilled?:string,
 * close?:boolean,budget?:number,latest?:number}} WorkOrder */

/** 先核对同桌能否照做，再看十点成交和股款。未到十点不用收盘补价。
 * @param {WorkOrder} values */
export function ruleOrder(values) {
  const {trigger,price,shares,unfilled,close,budget,latest}=values
  const required=1100
  const fail=(field,reason,short=0)=>({ok:false,field,reason,required,short})
  if (trigger!=='now') return fail('trigger',trigger==='later'?'上午 10 点还不知道今天的收盘价。选那一刻就能查到的价格。':'还没说几点下单、什么情况下才下单。选一条写清时间和成交价的规则。')
  if (price==null||!Number.isFinite(price)) return fail('price','还没写每股最多肯出多少。把约好的 11 元填进限价那一格。')
  if (price!==11) return fail('price','约好的是按涨停价下单。把限价改回 11 元。')
  if (shares!==100) return fail('shares',shares==null?'你还没填股数。约好只买一手，填 100 股。':'按约定只买一手，也就是 100 股。')
  if (unfilled!=='skip') return fail('unfilled','你们约好只下一次单。选「当天没买到就算了」。')
  if (typeof close!=='boolean') return fail('close','还没说什么时候卖。选第二天开盘卖，或者第二天收盘卖。')
  if (budget==null||!Number.isFinite(budget)) return fail('budget','还没填最多能花的钱。试试 1,099 元和 1,100 元。')
  if (!Number.isInteger(budget)||budget<0||budget>5000) return fail('budget','只能花自己的现金，请填 0 到 5,000 之间的整元数。')
  if (latest==null||!Number.isFinite(latest)) return fail('latest','还没查到上午 10 点的成交价。先查价格再决定要不要下单。')
  if (latest!==price) return fail('latest','上午 10 点的成交价还没到 11 元，所以没下单。')
  if (budget<required) return fail('budget','你定的钱不够买 100 股，所以没下单。',required-budget)
  return {field:'',ok:true,reason:'单子已经交上去了，还得等成交消息。',required,short:0}
}

/** @typedef {import('./market-chart.js').Bar} Day */
const bar=(n,open,high,low,close,volume)=>({label:'第 '+n+' 天',open,high,low,close,volume})
const first=bar(1,10,11,10,11,9)
const second=bar(2,11,12.10,11,12.10,12)
const thirdBars={D:bar(3,12.20,12.30,11.70,11.80,8),Y:bar(3,11.70,12.20,11.60,12.10,9)}
const fourthBars={
  H:bar(4,11.80,12.40,11.70,12.30,11),F:bar(4,11.80,12.40,11.70,11.90,11),
  tie:bar(4,11.80,12.40,11.70,12.10,11),up:bar(4,12.10,12.60,12.10,12.60,8),
  down:bar(4,12.10,12.10,11.60,11.60,8)
}

/** 第四步仅到盘中。不给没收盘的日线、极值、成交量或结论。 */
export function dayTerms(third,fourth,step,thirdClose=null) {
  const bars=/** @type {Day[]} */ ([first,second].slice(0,step))
  const cap=Math.round(second.close*110)/100
  const sample=thirdBars[third]
  const changesClose=third==='D'&&thirdClose!=null&&thirdClose>=sample.low&&thirdClose<=sample.high
  const previous=step<3?null:changesClose?{...sample,close:thirdClose}:sample
  const firstDown=previous?previous.close<previous.open:null
  const current=step>=5?fourthBars[fourth]:null
  if (previous) bars.push(previous)
  if (current) bars.push(current)
  const lastHigh=Math.max(first.close,second.close)
  return {bars,cap,broken:previous?previous.close<cap:null,firstDown,
    peak:step>=4&&third==='D'?12.40:null,
    started:current?current.close>lastHigh:null,
    covered:current&&third==='D'&&firstDown?current.open<=previous.close&&current.close>=previous.open:null,
    short:current&&third==='D'&&firstDown?Math.max(0,Math.round((previous.open-current.close)*100)/100):null}
}

const sales={W:{open:11.60,close:11.30},L:{open:10.60,close:10.40}}
const sequences=['WWNLWWNLWL'.repeat(3),'LLNWLLNWLW'.repeat(3),'WLN']
/** @typedef {{n:number,kind:string,shares:number,price:number|null,gross:number|null,
 * fees:number,net:number|null,balance:number|null}} Receipt */

/** 只结已知的回单。待卖时不能确认收益，不能从后面的行反推卖价。
 * @param {string} sequence @param {boolean} close @param {number} fee
 * @param {number} budget @param {number} missing @param {number} initial */
function tally(sequence,close,fee,budget,missing,initial) {
  /** @type {Receipt[]} */
  const rows=[]
  let balance=initial,high=balance,highAt=0,peak=balance,trough=balance,drop=0,from=0,to=0
  let wins=0,losses=0,misses=0,blocked=0,gross=0,fees=0,pending=0
  for (const code of sequence) {
    const n=rows.length+1
    if (budget<1100+2*fee || balance<1100+fee) {
      blocked++
      rows.push({n,kind:'blocked',shares:0,price:null,gross:0,fees:0,net:0,balance})
    } else if (code==='N') {
      misses++
      rows.push({n,kind:'N',shares:0,price:null,gross:0,fees:0,net:0,balance})
    } else if (n===missing) {
      pending=n
      rows.push({n,kind:'pending',shares:100,price:null,gross:null,fees:fee,net:null,balance:null})
      break
    } else {
      const price=sales[code][close?'close':'open']
      const gain=Math.round(price*100)-1100
      const change=gain-2*fee
      gross+=gain
      fees+=2*fee
      wins+=Number(change>0)
      losses+=Number(change<0)
      balance+=change
      rows.push({n,kind:code,shares:100,price,gross:gain,fees:2*fee,net:change,balance})
    }
    // 只在更高、落差更大时更新。相同数值保留最早的一对行号，未成也占一行。
    if (balance>high) {high=balance;highAt=n}
    if (high-balance>drop) {
      peak=high
      trough=balance
      drop=high-balance
      from=highAt
      to=n
    }
  }
  const settled=rows.length-Number(!!pending)
  const filled=settled-misses-blocked
  const net=balance-initial
  const ratio=(v,n)=>n?Math.round(v*100/n)/100:null
  return {rows,balance,net,gross,fees,wins,losses,misses,blocked,filled,pending,
    rate:ratio(wins*100,filled),average:ratio(net,settled),perFill:ratio(net,filled),
    peak,trough,drop,from,to}
}

export function ruleRun(group,close,fees,budget,count,missing=0) {
  return tally(sequences[group].slice(0,count),close,fees?5:0,budget,missing,5000)
}

/** 旧单先成交，才看新单所需的现金。组内另两只下一天分别收 11 和 10。 */
export function switchOrder(choice,filled,group,oldPrice=11) {
  const triggered=oldPrice<=11
  const sold=choice!==0&&triggered
  const bought=sold&&choice===2&&oldPrice>=11&&filled
  const cash=(sold?Math.round(oldPrice*100):0)-(bought?1100:0)
  const realized=sold?Math.round(oldPrice*100)-1000:0
  const oldShares=sold?0:100,newShares=bought?100:0
  const oldClose=group===0?12:10,newClose=group===0?10:12
  const value=cash+oldShares*oldClose+newShares*newClose
  const risers=[oldClose,newClose,11,10].filter(p=>p>11).length
  return {triggered,sold,bought,cash,realized,oldShares,newShares,oldClose,newClose,value,risers}
}

export function storyRun(group,budget,late,close) {
  return tally(group?'LW':'WN',!!close,5,late?0:budget,0,2000)
}
export function rulesPassed(routes) {
  const records=routes.filter(key=>/^[01]\/[01]\/0\/[01]\/0$/.test(key))
  return [0,1].every(g=>records.some(key=>key.startsWith(g+'/')))
}
