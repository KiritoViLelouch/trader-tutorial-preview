import {el} from './dom.js'
import {marketChart} from './market-chart.js'
import {money,whole} from './numbers.js'

/** @typedef {import('./market-chart.js').Bar} Bar */
/** @typedef {'market'|'group'|'stock'} Layer */
/** @typedef {{label:string,value?:string|null}} Reading */
/** @typedef {{time:string,label:string}} TimeLabel */
/** @typedef {{key?:string,label:string,value?:number|null}} Row */
/** @typedef {{day:number,count?:number|null,average?:number|null,streak?:number|null,term?:string}} HeatDay */
/** @typedef {{label:string,days:readonly HeatDay[]}} Track */
/** @typedef {{label:string,state?:'filled'|'missed'|'waiting',value?:string,detail?:string}} Ticket */
/** @typedef {{day:number,label?:string}} DateRow */
/** @typedef {{day:number,label:string,value?:string}} PileRow */

const scopes={market:'大盘',group:'一组',stock:'一家'}
const num=(/** @type {number} */ n)=>money(n,Number.isInteger(n)?0:2)
const yuan=(/** @type {number} */ n)=>money(n)+' 元'
const dayText=(/** @type {number|string} */ day)=>typeof day==='number'?'第 '+whole(day)+' 天':day
const movement=(/** @type {number} */ n)=>n===0?'持平':(n>0?'+':'−')+num(Math.abs(n))+'%（'+(n>0?'涨':'跌')+'）'

/** @param {string} name */
function panel(name) {
  return el('div','rotation-panel rotation-'+name)
}

/** @param {readonly Reading[]} values @param {string} [name] */
function readings(values,name='') {
  const node=el('dl','rotation-readings '+name)
  for (const {label,value} of values) {
    const item=el('div','rotation-reading')
    const data=el('dd','rotation-value',value??'')
    if (value==null) {
      data.append(el('span','sr-only','还没有资料'))
      item.dataset.blank=''
    }
    item.append(el('dt','rotation-label',label),data)
    node.append(item)
  }
  return node
}

/** @param {string} text @param {string} key @param {()=>void} fn @param {boolean} [picked] */
function action(text,key,fn,picked) {
  const button=el('button','rotation-button',text)
  button.type='button'
  button.dataset.focus='rotation-'+key
  if (picked!=null) button.setAttribute('aria-pressed',String(picked))
  button.addEventListener('click',fn)
  return button
}

/** @param {HTMLElement} group @param {string} label */
function keyboard(group,label) {
  group.setAttribute('role','group')
  group.setAttribute('aria-label',label)
  group.addEventListener('keydown',event=>{
    const buttons=Array.from(group.querySelectorAll('button'))
    const at=buttons.indexOf(/** @type {HTMLButtonElement} */ (event.target))
    if (at<0||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(event.key)) return
    event.preventDefault()
    const next=event.key==='Home'?0:event.key==='End'?buttons.length-1:
      at+(['ArrowLeft','ArrowUp'].includes(event.key)?-1:1)
    buttons[next]?.focus()
  })
}

/** @param {Layer} layer @param {string} time @param {(()=>void)} [onBack] */
function scope(layer,time,onBack) {
  const header=el('div','rotation-scope')
  const title=el('div','rotation-scope-title')
  title.append(el('strong','','当前层 · '+scopes[layer]),el('span','rotation-time',time))
  header.append(title)
  if (onBack) {
    const back=action('返回上一层','back',onBack)
    back.dataset.action='back'
    header.append(back)
  }
  return header
}

/** @param {TimeLabel} item @param {string} name */
function stamp({time,label},name) {
  const node=el('div','rotation-stamp rotation-stamp-'+name)
  node.append(el('strong','rotation-time',time),el('span','',label))
  return node
}

/** @param {readonly Row[]} rows @param {(key:string)=>void} [onPick] */
function zero(rows,onPick,lab=false) {
  const stage=el('div','rotation-zero')
  const head=el('div','rotation-zero-head')
  const hints=el('div','rotation-zero-hints')
  hints.append(el('span','','跌'),el('strong','','0%'),el('span','','涨'))
  head.append(hints)
  stage.append(head)
  const largest=Math.max(10,...rows.map(row=>Math.abs(row.value??0)))
  for (const {key,label,value} of rows) {
    const item=onPick&&key?action('','zero-'+key,()=>onPick(key)):el('div')
    item.classList.add('rotation-zero-row')
    if (key) item.dataset.row=key
    const rail=el('span','rotation-zero-rail')
    rail.setAttribute('aria-hidden','true')
    const text=el('span','rotation-zero-value',value==null?(lab?'还没查到':'待补'):movement(value))
    if (value!=null) {
      const bar=el('span','rotation-zero-bar')
      const size=Math.abs(value)/largest*45
      bar.dataset.tone=value>0?'gain':value<0?'loss':'flat'
      text.dataset.tone=bar.dataset.tone
      bar.style.insetInlineStart=(value<0?50-size:50)+'%'
      if (value!==0) bar.style.inlineSize=size+'%'
      rail.append(bar)
    }
    item.append(el('strong','',label),rail,text)
    stage.append(item)
  }
  if (onPick) keyboard(stage,'选一行，看看这一组或这一家的排名')
  return stage
}

/** @param {{layer:Layer,time:string,rows:readonly Row[],leader?:string,saved?:TimeLabel,
 * onBack?:()=>void,onPick?:(key:string)=>void}} view
 * 一次只展示当前层。榜首文字与时间一起呈现，存档只画一枚原话。 */
export function rotationSnapshot({layer,time,rows,leader,saved,onBack,onPick}) {
  const node=panel('snapshot')
  node.dataset.layer=layer
  node.append(scope(layer,time,onBack),zero(rows,onPick))
  if (leader) node.append(stamp({time,label:'领涨 · '+leader},'current'))
  if (saved) node.append(stamp(saved,'saved'))
  return node
}

/**
 * @param {{time:string,rows:readonly Row[]}[]} times
 * 两个时刻各按自己的涨幅排序。并列保持同一名次。
 */
export function rotationSnapshotPair(times) {
  const node=panel('snapshot-pair')
  for (const {time,rows} of times) {
    const section=el('section','rotation-pair-column')
    section.append(el('strong','rotation-time',time))
    const order=[...rows].sort((a,b)=>b.value-a.value)
    const list=el('ul','rotation-pair-list')
    for (const {label,value} of order) {
      const rank=1+rows.filter(other=>other.value>value).length
      list.append(el('li','','第 '+rank+' · '+label+'，'+movement(value)))
    }
    section.append(list)
    node.append(section)
  }
  return node
}

/** @param {{lab?:boolean,tracks:readonly Track[],selected?:number,rows?:readonly Row[],readings?:readonly Reading[],
 * onDay?:(day:number)=>void}} view
 * 每一带只显示它自身已经给出的天数、家数和观察词。 */
export function rotationHeat({lab=false,tracks,selected,rows,readings:values,onDay}) {
  const node=panel('heat')
  for (const [index,track] of tracks.entries()) {
    const section=el('div','rotation-heat-track')
    section.dataset.track=String(index)
    section.append(el('strong','rotation-title',track.label))
    const dates=el('div','rotation-dates')
    for (const day of track.days) {
      const card=onDay?action('','heat-'+index+'-'+day.day,()=>onDay(day.day),day.day===selected):el('div')
      card.classList.add('rotation-date')
      card.dataset.day=String(day.day)
      card.append(el('strong','',dayText(day.day)))
      if (day.count!=null) card.append(el('span','rotation-label',lab?(day.count?'上涨 '+whole(day.count)+' 家':'都没涨'):'过线 '+whole(day.count)+' 家'))
      if (day.average!=null) {
        const mean=el('span','rotation-mean',movement(day.average))
        mean.dataset.tone=day.average>0?'gain':day.average<0?'loss':'flat'
        card.append(mean)
      }
      if (day.streak!=null) card.append(el('span','rotation-label',lab&&!day.streak?'没达标':'连续 '+whole(day.streak)+' 天'))
      if (day.term) card.append(el('strong','rotation-heat-term',day.term))
      dates.append(card)
    }
    if (onDay) keyboard(dates,track.label+' · 查看哪天')
    if (track.days.length) section.append(dates)
    node.append(section)
  }
  if (rows?.length) node.append(zero(rows,undefined,lab))
  if (values?.length) node.append(readings(values))
  return node
}

/** @param {{layer:Layer,time:string,rows:readonly Row[],previous?:TimeLabel,current?:TimeLabel,
 * volume?:readonly Reading[],onBack?:()=>void,onPick?:(key:string)=>void}} view
 * 时间签属于当前层。个股成交额用单独字段，不和排序值共用刻度。 */
export function rotationShift({layer,time,rows,previous,current,volume,onBack,onPick}) {
  const node=panel('shift')
  node.dataset.layer=layer
  node.append(scope(layer,time,onBack))
  const compare=el('div','rotation-stamp-pair')
  if (previous) compare.append(stamp(previous,'saved'))
  if (current) compare.append(stamp(current,'current'))
  if (compare.childElementCount) node.append(compare)
  if (rows.length) node.append(zero(rows,onPick))
  if (volume?.length) node.append(readings(volume,'rotation-volume'))
  return node
}

const ticketText={filled:'已成交',missed:'未成交',waiting:'待查'}

/** @param {Ticket} ticket */
function order(ticket) {
  const node=el('div','rotation-ticket')
  if (ticket.state) node.dataset.state=ticket.state
  const title=el('div','rotation-ticket-title')
  title.append(el('strong','',ticket.label))
  if (ticket.state) title.append(el('span','rotation-label',ticketText[ticket.state]))
  node.append(title)
  if (ticket.value) node.append(el('strong','rotation-ticket-value',ticket.value))
  if (ticket.detail) node.append(el('span','rotation-label',ticket.detail))
  return node
}

/** @param {readonly (Bar|null)[]} bars @param {number|null} [selected] @param {string} [stock] */
function priceWindow(bars,selected,stock) {
  const pane=el('div','rotation-price-window rotation-chart-tape')
  const visible=bars.filter(Boolean)
  pane.append(marketChart({bars,selected,part:'close',title:stock??'收盘记录',
    reads:['close','volume'],volume:visible.some(bar=>bar.volume!=null),
    alt:visible.map(bar=>`${bar.label}，开盘价 ${yuan(bar.open)}，最高价 ${yuan(bar.high)}，最低价 ${yuan(bar.low)}，收盘价 ${yuan(bar.close)}`).join('。')}))
  if (visible.length>1) {
    const ends=el('div','rotation-price-ends')
    ends.append(el('span','',visible[0].label),el('span','',visible.at(-1).label))
    pane.append(ends)
  }
  return pane
}

/** @param {{day:number|string,previousRank?:TimeLabel,currentRank?:TimeLabel,tickets?:readonly Ticket[],noOrder?:string,
 * holdings?:readonly Reading[],bars?:readonly (Bar|null)[],selectedBar?:number|null,stock?:string}} view
 * 昨日榜和今日回单用两个相邻时格。本日的收盘榜只有 currentRank 给出时才出现。 */
export function rotationTrade({day,previousRank,currentRank,tickets,noOrder,holdings,bars,selectedBar,stock}) {
  const node=panel('trade')
  const desk=el('div','rotation-decision-desk')
  if (previousRank) {
    const yesterday=el('div','rotation-slot')
    yesterday.dataset.slot='prior'
    yesterday.append(el('strong','rotation-slot-title','昨天收盘时的排名'),stamp(previousRank,'saved'))
    desk.append(yesterday)
  }
  const today=el('div','rotation-slot')
  today.dataset.slot='session'
  today.append(el('strong','rotation-slot-title',dayText(day)+' · 成交记录'))
  if (tickets?.length) for (const ticket of tickets) today.append(order(ticket))
  else today.append(el('span','rotation-label',tickets?(noOrder??'未下单'):'还没看到成交记录'))
  desk.append(today)
  if (currentRank) {
    const close=stamp(currentRank,'current')
    close.dataset.slot='close'
    desk.append(close)
  }
  node.append(desk)
  if (holdings?.length) node.append(readings(holdings,'rotation-account'))
  if (bars?.some(Boolean)) node.append(priceWindow(bars,selectedBar,stock))
  return node
}

/** @param {string} name @param {'filled'|'missed'} key @param {readonly PileRow[]} rows
 * @param {number|undefined} selected @param {(day:number)=>void} [onDay] */
function pile(name,key,rows,selected,onDay) {
  const deck=el('div','rotation-pile')
  deck.dataset.stack=key
  deck.append(el('strong','',name))
  const list=el('div','rotation-pile-list')
  for (const [index,{day,label,value}] of rows.entries()) {
    const item=onDay?action('','pile-'+key+'-'+day+'-'+index,()=>onDay(day),selected===day):
      el('div')
    item.classList.add('rotation-pile-ticket')
    item.dataset.day=String(day)
    item.dataset.pile=key
    item.append(el('strong','',dayText(day)),el('span','rotation-label',label))
    if (value) item.append(el('span','rotation-value',value))
    list.append(item)
  }
  if (rows.length) {
    if (onDay) keyboard(list,name+' · 按日期查成交记录')
    deck.append(list)
  } else deck.append(el('span','rotation-label','这十天里没有这种记录'))
  return deck
}

/** @param {{days:readonly DateRow[],selected?:number,onDay?:(day:number)=>void,page?:1|2,
 * filled?:readonly PileRow[],missed?:readonly PileRow[],detail?:readonly Reading[],
 * bars?:readonly (Bar|null)[],selectedBar?:number|null,stock?:string}} view
 * days 与 bars 只从当前十日段取值。成交和没成按回单分堆，同一天可出现在两叠。 */
export function rotationLedger({days,selected,onDay,page,filled,missed,detail,bars,selectedBar,stock}) {
  const node=panel('ledger')
  if (page) {
    node.dataset.page=String(page)
    node.append(el('strong','rotation-title',page===1?'第 1 至 10 天':'第 11 至 20 天'))
  }
  if (days.length) {
    const dates=el('div','rotation-dates rotation-ledger-dates')
    for (const {day,label} of days) {
      const item=onDay?action(dayText(day),'ledger-day-'+day,()=>onDay(day),selected===day):
        el('div','',dayText(day))
      item.classList.add('rotation-date')
      item.dataset.day=String(day)
      if (label) item.append(el('span','rotation-label',label))
      dates.append(item)
    }
    if (onDay) keyboard(dates,'逐日翻账')
    node.append(dates)
  }
  if (filled||missed) {
    const deck=el('div','rotation-deck')
    // 日期条已经选中这一天时，明细只供阅读，点同一张回单不会再翻一次账。
    const turn=days.length?undefined:onDay
    if (filled) deck.append(pile('成交','filled',filled,selected,turn))
    if (missed) deck.append(pile('没成','missed',missed,selected,turn))
    node.append(deck)
  }
  if (detail?.length) node.append(readings(detail,'rotation-ledger-detail'))
  if (bars?.some(Boolean)) node.append(priceWindow(bars,selectedBar,stock))
  return node
}

const groupGuess=[{label:'设备组',value:2},{label:'食品组',value:3}]

/** @param {string} label @param {number} count */
function boxes(label,count) {
  const node=el('div','rotation-proof')
  node.append(el('strong','',label))
  const marks=el('div','rotation-boxes')
  for (let index=1;index<=3;index++) {
    const slot=el('span','',index<=count?'有过线记录':'尚无过线记录')
    if (index<=count) slot.dataset.filled=''
    marks.append(slot)
  }
  node.append(marks)
  return node
}

/** @param {string} title @param {Reading[]} items */
function proof(title,items) {
  const node=el('div','rotation-proof')
  node.append(el('strong','',title),readings(items))
  return node
}

const priorFood={time:'昨天收盘',label:'食品第一'}
const priorSell={label:'卖出旧股',state:/** @type {const} */ ('filled')}
const missedFood={label:'买入食品代表股',state:/** @type {const} */ ('missed'),value:'成交 0 股'}
const guessed=[
  [
    ()=>{
      const node=rotationSnapshot({time:'10 点',layer:'market',rows:groupGuess})
      node.classList.add('rotation-guess-shrink')
      return node
    },
    ()=>rotationSnapshot({time:'10 点',layer:'group',
      rows:[{label:'食品 1 号',value:3},{label:'食品 2 号',value:3},{label:'食品 3 号',value:3}],leader:'食品组 · 均值 +3%'}),
    ()=>rotationSnapshot({time:'10 点',layer:'market',rows:groupGuess,
      saved:{time:'同一时刻',label:'两组平均相差 1 个百分点'}})
  ],
  [
    ()=>rotationHeat({tracks:[{label:'设备大组',days:[{day:1,streak:1},{day:2,streak:2},{day:3,streak:3}]},
      {label:'检测小组 · 单独数',days:[{day:1,count:1}]}]}),
    ()=>boxes('小组今天只有第一家过线',1),
    ()=>boxes('至少两家过线，当前还空一个位置',1)
  ],
  [
    ()=>rotationShift({layer:'group',time:'今天',rows:[],previous:{time:'昨天',label:'设备 1 号领先'},
      current:{time:'今天',label:'设备 2 号领先'}}),
    ()=>rotationShift({layer:'market',time:'今天',rows:[],previous:{time:'昨天',label:'设备组第一'},
      current:{time:'今天',label:'仍是设备组第一'}}),
    ()=>proof('先把明天盖回去',[{label:'今天榜首',value:'设备组'},{label:'明天榜首'}])
  ],
  [
    ()=>rotationTrade({day:'今天',previousRank:priorFood,tickets:[missedFood]}),
    ()=>rotationTrade({day:'今天',previousRank:priorFood,tickets:[priorSell,missedFood],
      holdings:[{label:'目前拿着的是',value:'现金'}]}),
    ()=>rotationTrade({day:'今天',previousRank:priorFood,tickets:[priorSell],
      holdings:[{label:'旧股',value:'已经卖出'}]})
  ],
  [
    ()=>proof('先从委托里划掉空单',[{label:'卖单',value:'已成交'},{label:'没有成交的买单',value:'这一张不计费'}]),
    ()=>proof('卖成那一笔仍有费用',[{label:'卖出回单',value:'5 元'}]),
    ()=>proof('只有卖成的一张回单扣费',[{label:'卖出成交',value:'5 元'},{label:'买单排不到',value:'未成交'}])
  ]
]

/** @param {number} part 小节 1 至 5。 @param {number|null} choice 原题 A、B、C，即 0、1、2。 */
export function rotationGuess(part,choice) {
  const node=panel('guess')
  const picture=choice==null?undefined:guessed[part-1]?.[choice]
  if (picture) node.append(picture())
  return node
}
