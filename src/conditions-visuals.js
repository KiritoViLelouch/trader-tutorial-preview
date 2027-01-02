import {el} from './dom.js'
import {marketChart} from './market-chart.js'
import {money,whole} from './numbers.js'
import {tone} from './widgets.js'

/** @typedef {{label:string,value:string}} Reading */
/** @typedef {{open:number,close:number,high?:number,low?:number,label?:string}} Day */
/** @typedef {{index:number,label:string,person?:'mine'|'friend'}} TapeMark */
/** @typedef {{price:number,label:string}} Threshold */

const price=n=>money(n)+' 元'
const shares=n=>whole(n)+' 股'
const signed=n=>money(n,Number.isInteger(n)?0:2,true)+' 元'
const dayName=index=>'第 '+whole(index+1)+' 天'

function panel(label) {
  const node=el('section','screen-panel conditions-panel')
  node.setAttribute('aria-label',label)
  return node
}

/** @param {Reading} point */
function field({label,value}) {
  const node=el('div','screen-cell conditions-cell')
  node.append(el('span','screen-key',label),el('strong','',value))
  return node
}

/** @param {readonly Reading[]} list */
function facts(list) {
  const node=el('div','screen-facts conditions-facts')
  node.append(...list.map(field))
  return node
}

/** @param {readonly Day[]} days */
function candles(days) {
  return days.map(({open,close,high,low,label},index)=>({open,close,high:high??Math.max(open,close),low:low??Math.min(open,close),
    previous:days[index-1]?.close??open,label:label??dayName(index)}))
}

/** @param {{original?:string,readings?:readonly Reading[]}} view */
export function conditionsRule({original,readings=[]}) {
  const node=panel('先写好的条件和已核对的记录')
  if (original) node.append(el('p','conditions-original','原先写下 · '+original))
  if (readings.length) node.append(facts(readings))
  return node
}

/** @param {{days:readonly Day[],selected?:number,range?:{from:number,to:number,low:number,high:number},thresholds?:readonly Threshold[],marks?:readonly {index:number,price:number,label:string}[],original?:string}} view */
export function conditionsChart({days,selected=days.length-1,range,thresholds=[],marks=[],original}) {
  const node=panel('目前看到的日线和保留的条件')
  if (original) node.append(el('p','conditions-original','原先写下 · '+original))
  if (days.length) {
    const pins=marks.filter(mark=>mark.index>=0&&mark.index<days.length)
    const chart=marketChart({bars:candles(days),selected,title:'到今天为止的日线',volume:false,reads:['open','close'],
      band:range,baselines:thresholds.map(({price,label})=>({price,label:label+' '+money(price)+' 元'})),pins})
    chart.classList.add('screen-chart','conditions-chart')
    node.append(chart)
    if (pins.length) node.append(facts(pins.map(mark=>({label:dayName(mark.index)+' · '+mark.label,value:price(mark.price)}))))
  }
  return node
}

/** @param {{prices:readonly number[],start?:number,summary?:{high:number,low:number,span:number},next?:number}} view */
export function conditionsRange({prices,start=0,summary,next}) {
  const node=panel('看选中的这几天，最高和最低收盘价差多少')
  if (!prices.length) return node
  const shown=next===undefined?prices:[...prices,next]
  const bars=shown.map((close,index)=>({label:dayName(index),open:close,close,low:close,high:close}))
  const span=summary?{
    high:prices.findIndex((value,i)=>i>=start&&value===summary.high),
    low:prices.findIndex((value,i)=>i>=start&&value===summary.low)
  }:null
  const measured=span&&span.high>=0&&span.low>=0
  const range=measured?{from:start,to:prices.length-1,low:summary.low,high:summary.high}:undefined
  const pins=measured?[{index:span.high,price:summary.high},{index:span.low,price:summary.low}]:[]
  const chart=marketChart({bars,volume:false,title:'每一天的收盘价',reads:['close'],showBars:false,
    lines:[{label:'收盘价',values:shown}],points:bars.map((_,i)=>i),pins,band:range,
    divider:next===undefined?undefined:{after:prices.length-1,label:'原先的范围到这里'}})
  chart.classList.add('screen-chart','conditions-range')
  node.append(chart)
  if (measured) {
    const ruler=facts([{label:'最低 · '+dayName(span.low),value:price(summary.low)},
      {label:'两个价相差',value:price(summary.span)},{label:'最高 · '+dayName(span.high),value:price(summary.high)}])
    ruler.classList.add('conditions-range-ruler')
    node.append(ruler)
  }
  return node
}

/** @param {readonly {time:string,price:number}[]} prints @param {readonly TapeMark[]} marks */
function actorRows(prints,marks) {
  const list=el('div','conditions-trade-marks')
  const personName={mine:'我',friend:'同桌'}
  for (const {index,label,person} of marks) {
    const point=prints[index]
    const row=el('div','conditions-trade')
    row.dataset.person=person
    const marker=el('span','conditions-trade-shape')
    marker.setAttribute('aria-hidden','true')
    row.append(marker,el('strong','',personName[person]+' · '+point.time),el('span','',label+' · '+price(point.price)))
    list.append(row)
  }
  return list
}

/** @param {{prints:readonly {time:string,price:number}[],marks?:readonly TapeMark[],compare?:readonly Reading[],next?:number}} view */
export function conditionsTape({prints,marks=[],compare=[],next}) {
  const node=panel('两个人看同一条分时线')
  if (prints.length) {
    const bars=prints.map(({time,price})=>({label:time,open:price,high:price,low:price,close:price}))
    const values=prints.map(print=>print.price)
    const lo=Math.min(...values)
    const hi=Math.max(...values)
    const room=Math.max(.25,(hi-lo)/8)
    const min=lo-room
    const max=hi+room
    const known=marks.flatMap((mark,i)=>mark.index>=0&&mark.index<prints.length?
      [{...mark,person:mark.person??(i===0?'mine':'friend')}]:[])
    const chart=marketChart({bars,title:'目前看到的成交价',showBars:false,volume:false,reads:[],
      priceRange:{min,max,ticks:[...new Set(values)].sort((a,b)=>a-b)},
      alt:prints.map(print=>print.time+' '+price(print.price)).join('；'),
      lines:[{label:'分时成交价',values}],points:bars.map((_,i)=>i)})
    chart.classList.add('screen-chart','conditions-tape')
    const plot=chart.querySelector('.market-price-plot')
    for (const {index,person} of known) {
      const marker=el('span','conditions-tape-marker conditions-trade-shape')
      marker.dataset.person=person
      marker.style.insetInlineStart=((index+.5)/prints.length*100)+'%'
      marker.style.insetBlockStart=(92-84*(values[index]-min)/(max-min))+'%'
      if (known.filter(mark=>mark.index===index).length>1) marker.dataset.paired='true'
      marker.setAttribute('aria-hidden','true')
      plot?.append(marker)
    }
    const times=el('div','conditions-times')
    for (const print of prints) times.append(field({label:print.time,value:price(print.price)}))
    node.append(chart,times)
    if (known.length) node.append(actorRows(prints,known))
  }
  if (next!==undefined) node.append(el('p','conditions-original','第二天的开盘价是 '+price(next)))
  if (compare.length) node.append(facts(compare))
  return node
}

/** @param {{label:string,rows:readonly Reading[]}} account */
function accountColumn({label,rows}) {
  const node=el('div','grid-ticket conditions-account')
  node.append(el('strong','grid-ticket-title',label),...rows.map(field))
  return node
}

/** @param {{left:{label:string,rows:readonly Reading[]},right?:{label:string,rows:readonly Reading[]},delta?:number}} view */
export function conditionsCompare({left,right,delta}) {
  const node=panel('两份账户用同一个时点来比')
  const pair=el('div','grid-pair conditions-compare')
  pair.append(accountColumn(left))
  if (right) pair.append(accountColumn(right))
  node.append(pair)
  if (delta!==undefined) {
    const difference=field({label:'左边比右边',value:signed(delta)})
    if (delta) difference.dataset.tone=tone(delta)
    node.append(difference)
  }
  return node
}

/** @param {{held:number,original?:number,common?:number,quote?:number,cancelled?:boolean}} view */
export function conditionsOffset({held,original=200,common=Math.min(100,held,original),quote,cancelled=false}) {
  const node=panel('两个账户都有的股票先放一边，再比剩下的')
  const pair=el('div','grid-pair conditions-offset')
  for (const [name,total] of /** @type {const} */ ([['按选择处理',held],['一直拿着',original]])) {
    const account=el('div','conditions-offset-account')
    account.append(el('strong','',name))
    const repeated=field({label:'两个账户都有',value:shares(common)+(quote===undefined?'':' · '+price(common*quote))})
    repeated.classList.add('conditions-common')
    if (common) repeated.dataset.lot='true'
    if (cancelled) repeated.dataset.cancelled='true'
    account.append(repeated,field({label:'这个账户另外还有',value:shares(total-common)}))
    pair.append(account)
  }
  node.append(pair)
  if (cancelled) node.append(el('p','screen-key','两个账户都有这 100 股，值的钱也一样，所以先不算它们。'))
  return node
}

function guessRange(option) {
  const readings=option===1?['30 元','查收盘','查收盘','查收盘','30 元']:
    ['30 元','待查','32 元','待查','30 元']
  const drawRow=(values,mark)=>{
    const row=el('div','conditions-guess-range')
    for (const [i,value] of values.entries()) {
      const cell=field({label:dayName(i),value})
      if (option===1&&i>0&&i<4) cell.dataset.flip='true'
      if (mark&&i===2) cell.dataset.point='true'
      if (option===2) {
        const volume=el('span','conditions-equal-volume')
        volume.setAttribute('aria-hidden','true')
        cell.append(volume)
      }
      row.append(cell)
    }
    return row
  }
  const first=drawRow(readings,option!==1)
  if (option!==2) return first
  const second=drawRow(Array(5).fill('30 元'),false)
  const compare=el('div','screen-panel')
  compare.setAttribute('role','group')
  compare.setAttribute('aria-label','两组模拟行情，每天成交量相同')
  first.setAttribute('role','group')
  first.setAttribute('aria-label','上排，收盘价有变化')
  second.setAttribute('role','group')
  second.setAttribute('aria-label','下排，连续五天收盘 30 元')
  compare.append(el('p','screen-key','模拟数据 · 上下两排每天成交量相同'),first,second)
  return compare
}

function guessTape(option) {
  if (option===0) return facts([{label:'订单时间',value:'还没约定'},{label:'触发门槛',value:'还没约定'}])
  if (option===1) return facts([{label:'十点检查',value:'可以先约'},{label:'收盘检查',value:'也可以先约'}])
  return conditionsCompare({left:{label:'我的约定',rows:[{label:'昨收往下',value:'差 1 元再查'}]},
    right:{label:'同桌的约定',rows:[{label:'昨收往下',value:'差 2 元再查'}]}})
}

function guessStop(option) {
  if (option===0) {
    const aligned=facts([{label:'退出门槛',value:'21 元'},{label:'收盘落在线上',value:'21 元'}])
    aligned.classList.add('conditions-equal-close')
    return aligned
  }
  if (option===1) return facts([{label:'盘中最低',value:'20 元'},{label:'约好看收盘',value:'21 元'}])
  return facts([{label:'今天收盘',value:'21 元，已知'},{label:'明天的价格',value:'还盖着'}])
}

function guessOffset(option) {
  if (option===0) return facts([{label:'已经卖出的',value:'100 股'},{label:'还在手里的',value:'100 股'}])
  if (option===1) return facts([{label:'每股少',value:'1 元'},{label:'还在手里的',value:'100 股'},{label:'这些股少了',value:'100 元'}])
  return conditionsCompare({left:{label:'已经卖出的',rows:[{label:'本次不再跟跌',value:'100 股'}]},
    right:{label:'还在手里的',rows:[{label:'仍跟着跌',value:'100 股'}]}})
}

function guessWait(option) {
  if (option===0) return facts([{label:'卖清后股数',value:'0 股'},{label:'两边买卖价',value:'都是 40 元'}])
  if (option===1) return facts([{label:'买单费用',value:'5 元'},{label:'卖单费用',value:'5 元'},{label:'两张合计',value:'10 元'}])
  return conditionsCompare({left:{label:'买过',rows:[{label:'剩下现金',value:'4,990 元'}]},
    right:{label:'没动',rows:[{label:'剩下现金',value:'5,000 元'}]},delta:-10})
}

const guesses=[guessRange,guessTape,guessStop,guessOffset,guessWait]

/** @param {number} part @param {number} option 大纲原顺序 A、B、C。 */
export function conditionsGuess(part,option) {
  const node=el('div','screen-panel conditions-guess')
  node.append(guesses[part-1](option))
  return node
}
