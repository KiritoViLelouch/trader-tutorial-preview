import {el} from './dom.js'
import {keyed} from './legend.js'
import {marketSketch} from './market-chart.js'
import {money,whole} from './numbers.js'
import {svg} from './widgets.js'

/** @typedef {import('./market-chart.js').Bar} Bar */
/** @typedef {'stock'|'group'|'market'} Layer */
/** @typedef {'body'|'sense'|'act'} Part */
/** @typedef {{label:string,value?:string|null}} Reading */
/** @typedef {{key?:string,label:string,value?:number|null,previous?:number|null}} ChangeRow */
/** @typedef {{day:number,count?:number|null,streak?:number|null,confirmed?:boolean|null}} TrackDay */
/** @typedef {{label:string,total?:number|null,team?:number|null,other?:number|null,share?:number|null}} TurnoverRow */
/** @typedef {{day:number,first?:string|null,firstLabel?:string,highs?:number|null}} HighDay */
/** @typedef {{key:string,label:string}} Company */

const layerNames={stock:'一家',group:'一组',market:'大盘'}
const parts={body:'整机',sense:'感知',act:'执行'}
const valueText=(/** @type {number} */ n)=>money(n,Number.isInteger(n)?0:2)
const percent=(/** @type {number} */ n)=>valueText(n)+'%'
const cash=(/** @type {number} */ n)=>valueText(n)+' 万元'
const price=(/** @type {number} */ n)=>money(n)+' 元'
const trend=(/** @type {number} */ n)=>n>0?'+'+percent(n)+' 涨':n<0?'−'+percent(-n)+' 跌':'持平'
const tone=(/** @type {number} */ n)=>n>0?'gain':n<0?'loss':''

/** @param {string} name */
function panel(name) {
  return el('div','leaders-panel leaders-'+name)
}

/** @param {readonly Reading[]} rows @param {string} [name] */
function readings(rows,name='') {
  const node=el('dl','leaders-readings '+name)
  for (const {label,value} of rows) {
    const card=el('div','leaders-reading')
    const content=el('dd','leaders-value',value??'')
    if (value==null) {
      card.dataset.blank=''
      content.append(el('span','sr-only','尚无资料'))
    }
    card.append(el('dt','leaders-label',label),content)
    node.append(card)
  }
  return node
}

/** @param {string} text @param {string} key @param {()=>void} pick @param {boolean} [active] */
function action(text,key,pick,active) {
  const button=el('button','leaders-action',text)
  button.type='button'
  button.dataset.focus='leaders-'+key
  if (active!=null) button.setAttribute('aria-pressed',String(active))
  button.addEventListener('click',pick)
  return button
}

/** @param {HTMLElement} node @param {string} label */
function shortcuts(node,label) {
  node.setAttribute('role','group')
  node.setAttribute('aria-label',label)
  node.addEventListener('keydown',event=>{
    const buttons=[...node.querySelectorAll('button')]
    const at=buttons.indexOf(/** @type {HTMLButtonElement} */ (event.target))
    if (at<0||!['ArrowUp','ArrowDown','ArrowRight','ArrowLeft','Home','End'].includes(event.key)) return
    event.preventDefault()
    const target=event.key==='Home'?0:event.key==='End'?buttons.length-1:
      at+(['ArrowLeft','ArrowUp'].includes(event.key)?-1:1)
    buttons[target]?.focus()
  })
}

/** @param {number} n */
const horizontal=n=>50+Math.min(10,Math.max(-10,n))*4.45

/** @param {ChangeRow} row @param {number|null} [market] @param {(key:string)=>void} [onPick] */
function zeroRow(row,market,onPick,lab=false) {
  const node=onPick&&row.key?action('','row-'+row.key,()=>onPick(row.key)):el('div')
  node.classList.add('leaders-zero-row')
  if (row.key) node.dataset.row=row.key
  node.append(el('strong','leaders-row-name',row.label))
  const ruler=el('span','leaders-zero-rail')
  ruler.setAttribute('aria-hidden','true')
  if (market!=null) {
    const guide=el('span','leaders-zero-market')
    guide.style.insetInlineStart=horizontal(market)+'%'
    ruler.append(guide)
  }
  if (row.previous!=null) {
    const prior=el('span','leaders-zero-prior')
    prior.style.insetInlineStart=horizontal(row.previous)+'%'
    ruler.append(prior)
  }
  if (row.value!=null) {
    const marker=el('span','leaders-zero-mark')
    const point=horizontal(row.value)
    marker.style.insetInlineStart=Math.min(50,point)+'%'
    if (row.value!==0) marker.style.inlineSize=Math.abs(50-point)+'%'
    marker.dataset.tone=tone(row.value)
    if (row.value===0) marker.dataset.flat=''
    ruler.append(marker)
  }
  const percent=el('span','leaders-zero-read',row.value==null?(lab?'没查到':'待补'):trend(row.value))
  if (row.value!=null) percent.dataset.tone=tone(row.value)
  if (row.previous!=null) {
    node.append(el('span','sr-only','原位置 '+trend(row.previous)+'。'))
  }
  node.append(ruler,percent)
  return node
}

/** @param {readonly ChangeRow[]} rows @param {number|null} [market] @param {(key:string)=>void} [onPick] */
function zeroPlot(rows,market,onPick,lab=false) {
  const node=el('div','leaders-zero-plot')
  const hint=el('div','leaders-zero-hint')
  const direction=el('div','leaders-zero-directions')
  direction.append(el('span','','下跌'),el('strong','','0%'),el('span','','上涨'))
  hint.append(direction)
  node.append(hint,...rows.map(row=>zeroRow(row,market,onPick,lab)))
  const line=el('div','leaders-zero-key')
  if (market!=null) line.append(keyed(el('span','',(lab?'大盘今天的涨跌幅 ':'大盘参照 · ')+trend(market)),'dashed'))
  if (rows.some(row=>row.previous!=null)) line.append(keyed(el('span','','原位置'),'dotted'))
  if (line.childElementCount) node.append(line)
  if (onPick) shortcuts(node,'选择当前层的一行')
  return node
}

/** @param {{layer:Layer,rows:readonly ChangeRow[],market?:number|null,label?:string,
 * readings?:readonly Reading[],onBack?:()=>void,onPick?:(key:string)=>void}} view
 * 一次只接收并画出当前一层。切换由调用方执行，返回按钮的键在各层固定。 */
export function leadersZoom({layer,rows,market,label,readings:values,onBack,onPick}) {
  const node=panel('zoom')
  node.dataset.layer=layer
  const head=el('div','leaders-layer')
  const title=el('span','leaders-layer-copy')
  title.append(el('strong','','当前层 · '+layerNames[layer]))
  if (label) title.append(el('span','leaders-label',label))
  head.append(title)
  if (onBack) {
    const back=action('返回上一层','zoom-back',onBack)
    back.dataset.action='back'
    head.append(back)
  }
  node.append(head,zeroPlot(rows,market,onPick))
  if (values?.length) node.append(readings(values))
  return node
}

/** @param {Part} [selected] */
function robotDiagram(selected) {
  const graphic=svg('svg',{class:'leaders-hand',viewBox:'0 0 280 112','aria-hidden':'true',focusable:'false'})
  const body=svg('g',{'data-part':'body',class:'leaders-hand-part'})
  body.append(svg('path',{d:'M34 73 H91 L107 56 L130 25 L168 31 L199 35 L198 52 L172 49 L145 55 L132 75 L119 99 H34 Z'}),
    svg('path',{d:'M33 84 H113 M48 74 V98 M82 74 V98'}))
  const drive=svg('g',{'data-part':'act',class:'leaders-hand-part'})
  drive.append(svg('circle',{cx:119,cy:72,r:11}),svg('circle',{cx:147,cy:44,r:9}),
    svg('path',{d:'M125 64 L141 51 M136 60 L150 51'}))
  const sensor=svg('g',{'data-part':'sense',class:'leaders-hand-part'})
  sensor.append(svg('path',{d:'M163 31 L187 19 L221 22 L232 27 L226 35 L210 35 L188 30 L177 37'}),
    svg('path',{d:'M198 38 L230 42 L245 48 L241 56 L225 55 L199 51'}),
    svg('circle',{cx:229,cy:30,r:3}),svg('circle',{cx:242,cy:51,r:3}))
  const items=[body,sensor,drive]
  for (const item of items) if (item.getAttribute('data-part')===selected) item.setAttribute('data-highlight','')
  graphic.append(...items)
  return graphic
}

/** @param {{selected?:Part,onPart?:(part:Part)=>void,
 * records?:readonly {name:string,detail?:string,group?:string,mark?:boolean}[],readings?:readonly Reading[]}} view
 * 机械手分成三个可记住的位置。名单只呈现调用方传入的披露依据。 */
export function leadersRobot({selected,onPart,records,readings:values}) {
  const node=panel('robot')
  const model=el('div','leaders-hand-model')
  model.append(robotDiagram(selected))
  const menu=el('div','leaders-hand-menu')
  for (const [key,label] of /** @type {[Part,string][]} */ (Object.entries(parts))) {
    const part=onPart?action(label,'part-'+key,()=>onPart(key),selected===key):
      el('span','leaders-hand-label',label)
    part.dataset.part=key
    if (key===selected) part.dataset.mark=''
    menu.append(part)
  }
  if (onPart) shortcuts(menu,'看机械手的三个部分')
  model.append(menu)
  node.append(model)
  if (records?.length) {
    const board=el('div','leaders-records')
    for (const record of records) {
      const item=el('div','leaders-record')
      if (record.mark) item.dataset.mark=''
      item.append(el('strong','',record.name))
      if (record.group) item.append(el('span','leaders-category',record.group))
      if (record.detail) item.append(el('span','leaders-label',record.detail))
      board.append(item)
    }
    node.append(board)
  }
  if (values?.length) node.append(readings(values))
  return node
}

/** @param {number} day */
function dayText(day) {
  return '第 '+whole(day)+' 天'
}

/** @param {{lab?:boolean,days:readonly TrackDay[],selected?:number,rows?:readonly ChangeRow[],market?:number|null,
 * readings?:readonly Reading[],onDay?:(day:number)=>void}} view
 * 历史只画已给日期，两问已成立才用连接段，不推算下一天。 */
export function leadersTrack({lab=false,days,selected,rows,market,readings:values,onDay}) {
  const node=panel('track')
  const tape=el('div','leaders-day-tape')
  let before
  for (const view of days) {
    const {day,count,streak,confirmed}=view
    const cell=onDay?action('','track-day-'+day,()=>onDay(day),selected===day):el('div')
    cell.classList.add('leaders-day')
    cell.dataset.day=String(day)
    if (confirmed===true) {
      cell.dataset.sequence='on'
      if (before?.day===day-1&&before.confirmed===true) cell.dataset.joined=''
    } else if (confirmed===false) cell.dataset.sequence='off'
    else if (confirmed===null) cell.dataset.sequence='pending'
    if (selected===day) cell.dataset.current=''
    cell.append(el('strong','',dayText(day)))
    if (count!=null) cell.append(el('span','leaders-label',lab?
      whole(count)+' 家涨幅超过大盘':'够 '+whole(count)+' 家'))
    if (streak!=null) cell.append(el('span','leaders-streak',lab&&!streak?'没达标':'连续 '+whole(streak)+' 天'))
    if (confirmed===null) cell.append(el('span','leaders-label',lab?'还不知道':'待补'))
    before=view
    tape.append(cell)
  }
  if (onDay) shortcuts(tape,'看看已经翻到的几个交易日')
  if (days.length) node.append(tape)
  if (selected!=null&&rows?.length) node.append(el('strong','leaders-day-title',dayText(selected)+(lab?'，看看每家涨跌多少':' · 当日对照')))
  if (rows?.length) node.append(zeroPlot(rows,market,undefined,lab))
  if (values?.length) node.append(readings(values))
  return node
}

/** @param {HTMLElement} rail @param {string} kind @param {number} width */
function amountPiece(rail,kind,width) {
  if (width<=0) return
  const piece=el('span','leaders-amount-piece')
  piece.dataset.kind=kind
  piece.style.inlineSize=Math.min(100,width)+'%'
  rail.append(piece)
}

/** @param {TurnoverRow} row @param {'amount'|'share'} mode @param {number} max @param {number} tick */
function amountRow({label,total,team,other,share},mode,max,tick) {
  const row=el('div','leaders-amount-row')
  const title=el('div','leaders-amount-head')
  title.append(el('strong','',label))
  if (total!=null) title.append(el('span','leaders-amount-total','全场 '+cash(total)))
  row.append(title)
  const scale=el('div','leaders-amount-scale')
  scale.setAttribute('aria-hidden','true')
  scale.style.setProperty('--leaders-amount-step',mode==='amount'?tick/max*100+'%':'10%')
  const rail=el('div','leaders-amount-rail')
  if (mode==='amount') {
    if (team!=null) amountPiece(rail,'team',team*100/max)
    if (other!=null) amountPiece(rail,'other',other*100/max)
  } else if (share!=null&&total!==0) {
    amountPiece(rail,'team',share)
    amountPiece(rail,'other',100-share)
  }
  scale.append(rail)
  row.append(scale)
  const labels=el('div','leaders-amount-labels')
  if (team!=null) {
    const value=mode==='amount'?cash(team):share==null||total===0?'还算不出占比':percent(share)
    labels.append(keyed(el('span','leaders-amount-team','本组 '+value),'block'))
  }
  if (other!=null) labels.append(keyed(el('span','leaders-amount-other','其余 '+cash(other)),'stripe'))
  if (labels.childElementCount) row.append(labels)
  return row
}

/** @param {{rows:readonly TurnoverRow[],mode?:'amount'|'share',maxAmount?:number,tick?:number,
 * readings?:readonly Reading[],details?:readonly Reading[]}} view
 * 金额模式固定传入的 maxAmount 和 tick。只有占比模式才让完整的两根条都到 100%。 */
export function leadersTurnover({rows,mode='amount',maxAmount=2000,tick=100,readings:values,details}) {
  const node=panel('turnover')
  node.dataset.mode=mode
  const ruler=el('div','leaders-tape')
  const max=Math.max(1,maxAmount)
  const note=mode==='amount'?'金额 · 每格 '+cash(tick):'占比 · 每格 10%'
  const marks=el('div','leaders-amount-axis')
  marks.append(el('span','',mode==='amount'?'0 万元':'0%'),el('span','',mode==='amount'?cash(max):'100%'))
  ruler.append(el('strong','leaders-amount-unit',note),marks,...rows.map(row=>amountRow(row,mode,max,tick)))
  node.append(ruler)
  if (values?.length) node.append(readings(values))
  if (details?.length) node.append(readings(details,'leaders-overlap-record'))
  return node
}

/** @param {readonly (Bar|null)[]} bars */
function marketAlt(bars) {
  return bars.flatMap(bar=>bar?[bar.label+'收盘 '+price(bar.close)]:[]).join('。')
}

/** @param {{days:readonly HighDay[],selectedDay?:number,onDay?:(day:number)=>void,companies?:readonly Company[],
 * selectedCompany?:string,onCompany?:(key:string)=>void,bars?:readonly (Bar|null)[],priorHigh?:number|null,
 * selectedBar?:number|null,readings?:readonly Reading[]}} view
 * 每个名次保留明确日期。“此前最高”与今天的收盘分别直标；不下新高结论。 */
export function leadersHighs({days,selectedDay,onDay,companies,selectedCompany,onCompany,bars,
  priorHigh,selectedBar,readings:values}) {
  const node=panel('highs')
  const interval=el('div','leaders-high-interval')
  for (const {day,first,firstLabel='涨跌幅第一',highs} of days) {
    const slot=onDay?action('','high-day-'+day,()=>onDay(day),selectedDay===day):el('div')
    slot.classList.add('leaders-high-day')
    slot.dataset.day=String(day)
    slot.append(el('strong','',dayText(day)))
    if (first!=null) slot.append(el('span','leaders-label',firstLabel),el('strong','leaders-first',first))
    if (highs!=null) slot.append(el('span','leaders-label','创新高 '+whole(highs)+' 家'))
    interval.append(slot)
  }
  if (onDay) shortcuts(interval,'查看每日涨跌幅第一和新高')
  if (days.length) node.append(interval)
  if (companies?.length) {
    const list=el('div','leaders-companies')
    for (const company of companies) {
      const item=onCompany?action(company.label,'company-'+company.key,()=>onCompany(company.key),
        company.key===selectedCompany):el('span','leaders-company',company.label)
      item.dataset.company=company.key
      list.append(item)
    }
    if (onCompany) shortcuts(list,'选择自己的历史收盘')
    node.append(list)
  }
  if (bars?.some(Boolean)) {
    const selected=selectedBar===undefined?bars.filter(Boolean).at(-1):selectedBar===null?null:bars[selectedBar]
    node.append(marketSketch({bars,selected:selectedBar,part:'close',volume:false,
      baseline:priorHigh==null?undefined:{price:priorHigh},alt:marketAlt(bars)}))
    const tags=el('div','leaders-high-guide')
    if (priorHigh!=null) tags.append(keyed(el('span','','此前最高收盘 '+price(priorHigh)),'dashed'))
    if (selected) tags.append(el('strong','',selected.label+'收盘 '+price(selected.close)))
    if (tags.childElementCount) node.append(tags)
  }
  if (values?.length) node.append(readings(values))
  return node
}

const commonThree=[{label:'第一家',value:6},{label:'第二家',value:-3},{label:'第三家',value:-3}]
const mainline=[{label:'晴虎',value:8},{label:'桥臂',value:-2},{label:'远瞳',value:-2}]

/** @param {string} title @param {Reading[]} values */
function evidence(title,values) {
  const node=el('div','leaders-proof')
  node.append(el('strong','',title),readings(values))
  return node
}

/** @param {boolean} opening @param {boolean} [other] */
function compareHigh(opening,other=false) {
  const node=el('div','leaders-compare')
  const label=opening?'起点':'晴虎前一日收盘'
  const value=opening?50:56
  const guide=svg('svg',{viewBox:'0 0 220 55',class:'leaders-compare-guide','aria-hidden':'true',preserveAspectRatio:'none'})
  const base=opening?44:11
  guide.append(svg('line',{class:'leaders-compare-rule',x1:10,y1:base,x2:208,y2:base}),
    svg('circle',{cx:170,cy:19,r:3}))
  if (other) node.append(el('strong','','对晴虎自己的记录'))
  node.append(readings([{label,value:price(value)},{label:'晴虎第 3 天收盘',value:'55.00 元'}]),guide)
  return node
}

const scenes=[
  [
    ()=>leadersZoom({layer:'group',label:'设备组三家',rows:commonThree}),
    ()=>leadersZoom({layer:'group',rows:commonThree,readings:[{label:'三家平均',value:'持平'}]}),
    ()=>leadersZoom({layer:'group',label:'两家下跌、一家上涨',rows:commonThree})
  ],
  [
    ()=>evidence('日历推到以后',[{label:'现在看到的',value:'送样计划'},{label:'目前收入'}]),
    ()=>evidence('订单留在收入栏外',[{label:'订单',value:'已收到'},{label:'本期确认收入'}]),
    ()=>evidence('收入落到报告覆盖的期间',[{label:'文件',value:'本期报告'},{label:'相关收入',value:'已单列确认'}])
  ],
  [
    ()=>leadersTrack({days:[],rows:mainline,market:1}),
    ()=>leadersTrack({days:[],rows:mainline,market:1,
      readings:[{label:'三家平均',value:'+1.33% 上涨'},{label:'实际要逐家核对',value:'只看平均会漏掉两家下跌'}]}),
    ()=>leadersTrack({days:[],rows:[{label:'晴虎',value:8}],market:1})
  ],
  [
    ()=>evidence('把第一名的价签留在个股栏',[{label:'股价',value:'单位是元'},{label:'今天全场成交额'}]),
    ()=>leadersTurnover({rows:[{label:'今天',team:400}],
      readings:[{label:'全场成交额'},{label:'其余成交额'}]}),
    ()=>evidence('名单先放在旁边',[{label:'昨天是谁卖的',value:'这一步先不用查'},{label:'需要的记录',value:'今天的全场成交额'}])
  ],
  [
    ()=>compareHigh(true),
    ()=>compareHigh(false,true),
    ()=>compareHigh(false)
  ]
]

/** @param {number} part 小节 1 至 5。 @param {number|null} choice 对应大纲原序 0、1、2。 */
export function leadersGuess(part,choice) {
  const node=panel('guess')
  const picture=choice==null?undefined:scenes[part-1]?.[choice]
  if (picture) node.append(picture())
  return node
}
