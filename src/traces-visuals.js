import {el} from './dom.js'
import {marketChart} from './market-chart.js'
import {money,whole} from './numbers.js'
import {chipModel,traceBars} from './traces-math.js'

/** @typedef {ReturnType<typeof import('./traces-math.js').accountDays>[number]} AccountDay */
/** @typedef {{label:string,value:string,featured?:boolean}} Field */
/** @typedef {import('./market-chart.js').Bar} Bar */
/** @typedef {'match'|'different'|'missing'} Match */

const simulation='模拟数据 · 走势和公司是编的 · 仅作教学'
const yuan=value=>money(value)+' 元'
const shares=value=>whole(value)+' 股'
const date=day=>'第 '+day+' 天'

/** @param {string} kind @param {string} label @param {string} [source] */
function panel(kind,label,source=simulation) {
  const node=el('section','trace-paper trace-'+kind)
  node.setAttribute('aria-label',label)
  if (source) node.append(el('p','trace-source',source))
  return node
}

/** @param {Field} field */
function entry({label,value,featured}) {
  const node=el('div','trace-field')
  node.append(el('span','trace-key',label),el('strong','',value))
  if (featured) node.dataset.featured=''
  return node
}

/** @param {{label:string,fields:readonly Field[],real?:boolean,source?:string}} view */
export function traceFacts({label,fields,real=false,source}) {
  const node=panel('facts',label,source??(real?'真实记录':simulation))
  const title=el('strong','trace-label',label)
  const values=el('div','trace-fields')
  for (const field of fields) values.append(entry(field))
  node.append(title,values)
  return node
}

/** 经过只出现在图外。图、读数与轴仅取已经揭开的流水。
 * @param {{bars:readonly Bar[],selected?:number,part?:'low'|'high'|'volume'|'open'|'close',onPick?:(index:number)=>void}} view */
export function traceChart({bars,selected,part,onPick}) {
  const node=marketChart({bars,selected:selected??bars.length-1,part,volume:true,title:'行情原记录',
    alt:onPick?'图上是已经看到的几天。上图是每股价格，单位是元。下图是成交量，单位是股。':'已揭开的模拟日线。上图价格单位元，下图成交量单位股。',note:simulation,
    reads:part==='low'?['low','close']:part==='volume'?['volume','close']:['open','close','volume']},onPick)
  node.classList.add('trace-chart')
  return node
}

/** @param {{rows:readonly AccountDay[],day?:number,hide?:'sell'|'balance'|'all',selected?:number}} view */
export function traceAccounts({rows,day,hide,selected}) {
  if (hide==='all') return traceFacts({label:'全场成交记录',fields:[
    {label:'每日成交',value:'1,000 股'},{label:'三日合计',value:'3,000 股'},
    {label:'这个账户最后还有几股',value:'没有这个账户的成交记录，查不到'}]})
  const current=rows.find(row=>row.day===(day??selected??rows.at(-1)?.day))
  const node=panel('accounts','这个账户的成交记录')
  if (!current) return node
  node.append(el('strong','trace-label',date(current.day)+' · 这个账户的成交记录'))
  const slip=el('div','trace-account-slip')
  const left=el('div','trace-slip-half')
  const right=el('div','trace-slip-half')
  left.append(entry({label:'开盘前有几股',value:shares(current.start)}),
    entry({label:'买入',value:shares(current.buy)}))
  if (hide==='sell') {
    right.dataset.covered=''
    right.append(entry({label:'卖出和最后持股',value:'点「展开卖出一栏」查看'}))
  } else {
    right.append(entry({label:current.valid?'卖出':'没有卖掉',value:shares(current.sell)}),entry({
      label:'最后持股',value:current.end==null?'查不到':hide==='balance'?'请填还剩几股':shares(current.end)
    }))
  }
  slip.append(left,right)
  node.append(slip)
  return node
}

const prices=[10,11,12]
const oldLots=[600,0,400]
const scale=1000

/** @param {number} count @param {'old'|'remainder'|'new'|'uncertain'} kind */
function chipBar(count,kind) {
  const strip=el('span','trace-chip-bar')
  strip.dataset.kind=kind
  if (!count) strip.dataset.empty=''
  strip.style.inlineSize=100*count/scale+'%'
  strip.setAttribute('aria-hidden','true')
  return strip
}

/** @param {{model?:ReturnType<typeof chipModel>,showNew?:boolean,estimate?:boolean,
 * original?:boolean,lab?:boolean,uncertain?:boolean,reason?:string}} view */
export function traceChips({model,showNew=true,estimate=true,original=false,lab=false,uncertain=false,reason}) {
  const node=panel('chips',(lab?'按买入价看，原来有几股，现在估计还剩几股':'同一个单价下对照原股数与估计余数'))
  const oldOnly=original||!showNew&&!estimate
  if (model==null&&!oldOnly&&!uncertain) {
    node.append(el('p','trace-label',reason??(lab?'还能看到原来的股数，但算不出每批还剩多少。':'保留旧条，余数留空。')))
  }
  const board=el('div','trace-chip-board')
  for (const [i,price] of prices.entries()) {
    const previous=oldLots[i]
    const now=model?.counts[i]
    if (i===1&&(!showNew||oldOnly||now==null)) continue
    const row=el('div','trace-chip-row')
    row.dataset.price=String(price)
    const label=el('strong','trace-chip-price',price+' 元')
    const details=el('div','trace-chip-details')
    if (previous) {
      const old=el('div','trace-chip-line')
      old.append(el('span','trace-key','原有 '+shares(previous)),chipBar(previous,'old'))
      details.append(old)
    }
    if (uncertain&&i===0) {
      const blank=el('div','trace-chip-line')
      const edge=chipBar(200,'uncertain')
      edge.style.marginInlineStart=100*(previous-200)/scale+'%'
      blank.append(el('span','trace-key','余数待查'),edge)
      details.append(blank)
    } else if (!oldOnly&&now!=null) {
      const result=el('div','trace-chip-line')
      const words=i===1?(lab?'今天成交了 ':'今天新记 '):estimate?(lab?'估计还剩 ':'估计余下 '):'余下 '
      result.append(el('span','trace-key',words+shares(now)),chipBar(now,i===1?'new':'remainder'))
      details.append(result)
    }
    row.append(label,details)
    board.append(row)
  }
  node.append(board)
  return node
}

/** @param {{field:string,original?:string|null,screenshot?:string|null,status?:Match,
 * date?:string}} view */
export function traceCheck({field,original,screenshot,status,date:released}) {
  const node=panel('check','把群里转来的消息和官网原文逐项对照','真实记录'+(released?' · '+released:''))
  node.append(el('strong','trace-label',field))
  const pair=el('div','trace-match-pair')
  pair.append(entry({label:'官网原文',value:original??'还没打开'}),entry({label:'转发消息',value:screenshot??'缺失',featured:status==='different'}))
  node.append(pair)
  if (status) node.append(el('p','trace-match-result',status==='match'?'这一项能对上':status==='different'?'这一项对不上':'这一项还没查到'))
  return node
}

/** @param {0|1|2} option */
function holderGuess(option) {
  const elapsed=option===2
  const text=traceFacts({label:elapsed?'统计和公布各有日子':'两张月末披露',fields:[
    {label:'上月末统计',value:'1,000 户'},
    {label:'本月末统计',value:'800 户'}]})
  const takeaway=option===0?entry({label:'接手人',value:'？　表里没有名单',featured:true}):
    option===1?entry({label:'两次相隔一个月',value:'800 − 1,000 ＝ −200 户',featured:true}):
      entry({label:'今天',value:'发布日',featured:true})
  text.dataset.guess=elapsed?'release':'counts'
  text.append(takeaway)
  return text
}

/** @param {0|1|2} option */
function accountGuess(option) {
  const fields=[{label:'三天买入',value:'600 股'},
    {label:'同一份回单也记了卖出',value:'300 股',featured:option!==1}]
  if (option!==2) fields.push({label:'最后持股',value:'300 股',featured:option===1})
  return traceFacts({label:'从 0 股开始的回单',fields})
}

/** @param {0|1|2} option */
function sameTrace(option) {
  const node=panel('guess-chart','对齐同样的第 3 天','')
  const bars=traceBars()
  node.append(traceChart({bars,selected:2,part:option===1?'low':option===2?'volume':undefined}))
  if (option===0) node.append(el('p','trace-guess-identical','两份图在同一位置重合。'))
  else {
    const equal=option===1?yuan(bars[2].low):shares(bars[2].volume)
    const pair=el('div','trace-equal-pair')
    for (const name of ['记录一','记录二']) {
      const cell=entry({label:name+' · '+(option===1?'最低价':'成交量'),value:equal,featured:true})
      if (option===2) {
        const bar=el('span','trace-equal-bar')
        bar.setAttribute('aria-hidden','true')
        cell.prepend(bar)
      }
      pair.append(cell)
    }
    node.append(pair)
  }
  return node
}

/** @param {0|1|2} option */
function sourceGuess(option) {
  if (option===0) return traceFacts({label:'收款消息和监管文书分开',source:'核对示意',fields:[
    {label:'转发截图',value:'催你转钱',featured:true},
    {label:'官方文书',value:'没有收款授权'}]})
  if (option===1) return traceCheck({field:'行为期间',date:'2023 年 3 月 24 日',
    original:'2017 年 7 月至 2019 年 3 月',screenshot:'今天',status:'different'})
  return traceFacts({label:'先打开官网原件',real:true,fields:[
    {label:'官网发布日期',value:'2023 年 3 月 24 日'},
    {label:'处罚文号',value:'行政处罚决定书〔2022〕44 号',featured:true}]})
}

/** 选项按大纲 A、B、C 的原顺序交给画面。
 * @param {1|2|3|4|5} part @param {0|1|2} option */
export function tracesGuess(part,option) {
  if (part===1) return holderGuess(option)
  if (part===2) return accountGuess(option)
  if (part===3) return sameTrace(option)
  if (part===4) return option===1?traceChips({uncertain:true,showNew:false}):
    traceChips({model:chipModel(option===0?1:2),showNew:true})
  return sourceGuess(option)
}
