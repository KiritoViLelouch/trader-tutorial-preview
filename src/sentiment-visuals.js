import {el} from './dom.js'
import {keyed} from './legend.js'
import {marketSketch} from './market-chart.js'
import {money,whole} from './numbers.js'
import {svg} from './widgets.js'

/** @typedef {import('./market-chart.js').Bar} Bar */
/** @typedef {'up'|'down'|'flat'|'halt'|'missing'} State */
/** @typedef {State|'compared'} Group */
/** @typedef {{label:string,value?:string|null}} Reading */
/** @typedef {{key:string,name:string,state?:State,previous?:number|null,close?:number|null,detail?:string}} Stock */
/** @typedef {{key:string,name:string,weight:number,move?:number|null}} Weight */
/** @typedef {{label:string,amount:number|null}} Contribution */
/** @typedef {{key:string,name:string,move?:number|null,position?:string}} Rank */
/** @typedef {{label:string,value:number|null}} Price */
/** @typedef {'upper'|'lower'} Edge */

const groupLabels={up:'涨',down:'跌',flat:'平盘',halt:'停牌',missing:'没查到',compared:'能比较的股票'}
const priceText=(/** @type {number} */ n)=>money(n)+' 元'
const decimal=(/** @type {number} */ n)=>money(n,Number.isInteger(n)?0:2)
const tone=(/** @type {number} */ n)=>n>0?'gain':n<0?'loss':''
const moveText=(/** @type {number} */ n)=>n>0?'涨 '+decimal(n)+'%':n<0?'跌 '+decimal(-n)+'%':'平盘'

/** @param {string} name */
function panel(name) {
  return el('div','sentiment-panel sentiment-'+name)
}

/** @param {readonly Reading[]} items @param {string} [name] */
function readings(items,name='') {
  const node=el('dl','sentiment-readings '+name)
  for (const {label,value} of items) {
    const pair=el('div','sentiment-reading')
    pair.append(el('dt','sentiment-label',label))
    const number=el('dd','sentiment-value',value??'')
    if (value==null) {
      number.append(el('span','sr-only','尚未公布'))
      pair.dataset.blank=''
    }
    pair.append(number)
    node.append(pair)
  }
  return node
}

/** @param {string} label @param {string} kind @param {string} key @param {boolean} selected @param {()=>void} run */
function choice(label,kind,key,selected,run) {
  const item=el('button','sentiment-pick',label)
  item.type='button'
  item.dataset.focus='sentiment-'+kind+'-'+key
  item.setAttribute('aria-pressed',String(selected))
  item.addEventListener('click',run)
  return item
}

/** @param {HTMLElement} node @param {string} label */
function keyboard(node,label) {
  node.setAttribute('role','group')
  node.setAttribute('aria-label',label)
  node.addEventListener('keydown',event=>{
    const controls=Array.from(node.querySelectorAll('button'))
    const index=controls.indexOf(/** @type {HTMLButtonElement} */ (event.target))
    if (index<0) return
    if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(event.key)) return
    event.preventDefault()
    const next=event.key==='Home'?0:event.key==='End'?controls.length-1:
      index+(['ArrowLeft','ArrowUp'].includes(event.key)?-1:1)
    controls[next]?.focus()
  })
}

/** @param {State|undefined} state @param {Group|undefined} group */
function belongs(state,group) {
  if (!group) return true
  if (group==='compared') return state==='up'||state==='down'||state==='flat'
  return state===group
}

/** @param {Stock} stock @param {string|undefined} selected @param {Group} [group]
 * @param {(key:string)=>void} [onRow] */
function stockRow(stock,selected,group,onRow) {
  const row=onRow?choice('','breadth',stock.key,selected===stock.key,()=>onRow(stock.key)):
    el('div','sentiment-stock')
  row.classList.add('sentiment-stock')
  row.dataset.stock=stock.key
  if (belongs(stock.state,group)) row.dataset.member=''
  row.append(el('strong','sentiment-name',stock.name))
  if (stock.state) {
    const badge=el('span','sentiment-status',groupLabels[stock.state])
    badge.dataset.state=stock.state
    row.append(badge)
  }
  return row
}

/** @param {{rows:readonly Stock[],counts?:Partial<Record<Group,number>>,group?:Group,
 * selected?:string,onGroup?:(group:Group)=>void,onRow?:(key:string)=>void}} view
 * 名单始终保留调用方顺序。只画调用方传入的计数和分类。 */
export function sentimentBreadth({rows,counts,group,selected,onGroup,onRow}) {
  const node=panel('breadth')
  if (counts) {
    const summary=el('div','sentiment-groups')
    for (const tag of /** @type {Group[]} */ (Object.keys(groupLabels))) {
      const value=counts[tag]
      if (value==null) continue
      const title=tag==='missing' && value===0?'收盘价都查到了':
        tag==='compared' && value===0?'今天没有能比较的股票':
          groupLabels[tag]+' '+whole(value)+' 家'
      const item=onGroup?choice(title,'group',tag,tag===group,()=>onGroup(tag)):
        el('span','sentiment-count',title)
      item.dataset.group=tag
      summary.append(item)
    }
    if (onGroup) keyboard(summary,'点一格，看里面有哪些股票')
    node.append(summary)
  }
  const list=el('div','sentiment-stocks')
  list.toggleAttribute('data-filtered',!!group)
  for (const stock of rows) list.append(stockRow(stock,selected,group,onRow))
  if (onRow) keyboard(list,'点一只股票，核对收盘价')
  node.append(list)
  const focus=rows.find(stock=>stock.key===selected)
  if (focus) {
    const detail=[]
    if (focus.previous!=null) detail.push({label:focus.name+'昨天的收盘价',value:priceText(focus.previous)})
    if (focus.close!=null) detail.push({label:'今天的收盘价',value:priceText(focus.close)})
    if (focus.detail) detail.push({label:'今天的成交情况',value:focus.detail})
    if (detail.length) node.append(readings(detail))
  }
  return node
}

/** @param {readonly Weight[]} rows @param {string|undefined} selected */
function weightsRail(rows,selected) {
  const rail=el('div','sentiment-weight-rail')
  rail.setAttribute('aria-hidden','true')
  const width=Math.max(100,...rows.map(row=>row.weight),rows.reduce((total,row)=>total+row.weight,0))
  for (const row of rows) {
    const part=el('span','sentiment-weight-piece')
    part.dataset.stock=row.key
    if (row.key===selected) part.dataset.selected=''
    if (row.move!=null) part.dataset.tone=tone(row.move)
    part.style.inlineSize=row.weight/width*100+'%'
    rail.append(part)
  }
  return rail
}

/** @param {Contribution} view @param {number} scale */
function contribution({label,amount},scale) {
  const row=el('div','sentiment-contribution')
  row.append(el('strong','',label))
  const bar=el('div','sentiment-contribution-rail')
  if (amount!=null) {
    const mark=el('span','sentiment-contribution-mark')
    mark.dataset.tone=tone(amount)
    mark.style.inlineSize=Math.abs(amount)/scale*50+'%'
    mark.setAttribute('aria-hidden','true')
    bar.append(mark)
  }
  row.append(bar,el('span','sentiment-value',
    amount==null?'待算':amount===0?'落在零点':(amount>0?'＋':'−')+decimal(Math.abs(amount))+' 个百分点'))
  return row
}

/** @param {{rows:readonly Weight[],contributions?:readonly Contribution[],result?:readonly Reading[],
 * volume?:readonly Reading[],onPick?:(key:string)=>void,selected?:string}} view
 * 权重和百分点均由调用方提供。切权重不改变原始涨跌或成交。 */
export function sentimentWeights({rows,contributions,result,volume,onPick,selected}) {
  const node=panel('weights')
  if (rows.length) {
    node.append(weightsRail(rows,selected))
    const list=el('div','sentiment-stocks')
    for (const stock of rows) {
      const row=onPick?choice('','weight',stock.key,selected===stock.key,()=>onPick(stock.key)):
        el('div','sentiment-stock')
      row.classList.add('sentiment-stock')
      row.dataset.stock=stock.key
      row.append(el('strong','sentiment-name',stock.name),el('span','sentiment-weight-value',decimal(stock.weight)+'%'))
      if (stock.move!=null) {
        const movement=el('span','sentiment-status',moveText(stock.move))
        movement.dataset.tone=tone(stock.move)
        row.append(movement)
      }
      list.append(row)
    }
    if (onPick) keyboard(list,'选一家看权重贡献')
    node.append(list)
  }
  if (contributions?.length) {
    const scale=Math.max(.1,...contributions.map(row=>Math.abs(row.amount??0)))
    const graph=el('div','sentiment-contributions')
    graph.append(...contributions.map(item=>contribution(item,scale)))
    node.append(graph)
  }
  if (result?.length) node.append(readings(result,'sentiment-weight-result'))
  if (volume?.length) node.append(readings(volume,'sentiment-volume'))
  return node
}

/** @param {readonly (Bar|null)[]} bars */
function chartAlt(bars) {
  return bars.map(bar=>bar?`${bar.label}开 ${priceText(bar.open)}、高 ${priceText(bar.high)}、低 ${priceText(bar.low)}、收 ${priceText(bar.close)}`:null)
    .filter(Boolean).join('。')
}

/** @param {{bars:readonly (Bar|null)[],selected?:number|null,part?:'high'|'close',level?:number|null,
 * days?:readonly Reading[],title?:string}} view
 * 使用已有 K 线。只画调用方传来的当日上限和逐日状态。 */
export function sentimentLimits({bars,selected,part,level,days,title}) {
  const node=panel('limits')
  if (title) node.append(el('strong','sentiment-title',title))
  const active=selected==null?null:bars[selected]
  const baseline=level==null?undefined:{price:level}
  node.append(marketSketch({bars,selected,part,baseline,volume:bars.some(bar=>bar?.volume!=null),
    alt:[title,chartAlt(bars)].filter(Boolean).join('。')}))
  if (level!=null||active&&part) {
    const row=el('div','sentiment-level')
    if (level!=null) row.append(keyed(el('span','sentiment-limit-line','当天的涨停价 '+priceText(level)),'dashed'))
    if (active&&part) row.append(el('strong','',`${active.label}${part==='high'?'最高':'收盘'} ${priceText(active[part])}`))
    node.append(row)
  }
  if (days?.length) node.append(readings(days,'sentiment-days'))
  return node
}

/** @param {readonly Rank[]} rows @param {string} key @param {string|undefined} selected
 * @param {(key:string)=>void} [onPick] */
function ranking(rows,key,selected,onPick) {
  const list=el('div','sentiment-ranking')
  for (const row of rows) {
    const item=onPick?choice('',key,row.key,row.key===selected,()=>onPick(row.key)):
      el('div','sentiment-rank-row')
    item.classList.add('sentiment-rank-row')
    item.dataset.stock=row.key
    item.append(el('strong','sentiment-name',row.name))
    if (row.move!=null) {
      const amount=el('span','sentiment-status',moveText(row.move))
      amount.dataset.tone=tone(row.move)
      item.append(amount)
    }
    if (row.position) item.append(el('span','sentiment-position',row.position))
    list.append(item)
  }
  if (onPick) keyboard(list,'按名单选一只')
  return list
}

/** @param {readonly Price[]} prices */
function priceTrail(prices) {
  const card=el('div','sentiment-price-trail')
  const actual=prices.flatMap(row=>row.value==null?[]:[row.value])
  if (!actual.length) return card
  const min=Math.min(...actual)
  const max=Math.max(...actual)
  const graph=svg('svg',{viewBox:'0 0 200 52',class:'sentiment-price-svg',preserveAspectRatio:'none','aria-hidden':'true'})
  const dots=[]
  let adjacent=false
  const path=[]
  for (const [index,point] of prices.entries()) {
    if (point.value==null) {
      adjacent=false
      continue
    }
    const x=100/prices.length*(index+.5)*2
    const y=max===min?26:43-(point.value-min)/(max-min)*34
    path.push((adjacent?'L':'M')+x+' '+y)
    adjacent=true
    dots.push(svg('circle',{cx:x,cy:y,r:index===prices.length-1?3.6:2.6}))
  }
  graph.append(svg('path',{d:path.join(' ')}),...dots)
  const text=el('div','sentiment-price-labels')
  text.style.setProperty('--sentiment-price-count',String(prices.length))
  for (const row of prices) {
    const label=el('span','',row.label)
    if (row.value!=null) label.append(el('span','sr-only','收盘 '),el('strong','sentiment-quote',money(row.value)),el('span','sr-only',' 元'))
    text.append(label)
  }
  card.append(graph,text)
  return card
}

/** @param {{rows?:readonly Rank[],stock?:string,prices?:readonly Price[],high?:number|null,
 * current?:number|null,onPick?:(key:string)=>void,selected?:string}} view
 * 排名直接沿用输入名单；个股尺只读这一只已经给出的收盘点。 */
export function sentimentRank({rows,stock,prices,high,current,onPick,selected}) {
  const node=panel('rank')
  if (rows?.length) node.append(ranking(rows,'rank',selected,onPick))
  if (prices?.length) {
    const paper=el('div','sentiment-own-prices')
    if (stock) paper.append(el('strong','',stock+' · 每天的收盘价'))
    paper.append(priceTrail(prices))
    const values=[]
    if (high!=null) values.push({label:'这段最高收盘',value:priceText(high)})
    if (current!=null) values.push({label:'今日收盘',value:priceText(current)})
    if (values.length) paper.append(readings(values))
    node.append(paper)
  }
  return node
}

/** @param {HTMLElement} sketch @param {number} yesterday @param {number} today
 * @param {'shift'|'upper'|'lower'} phase */
function carriedBody(sketch,yesterday,today,phase) {
  const plot=sketch.querySelector('.market-price-plot')
  const origin=sketch.querySelector('.market-candles [data-index="'+yesterday+'"]')
  const target=sketch.querySelector('.market-candles [data-index="'+today+'"]')
  if (!(plot instanceof HTMLElement&&origin instanceof HTMLElement&&target instanceof HTMLElement)) return
  const shape=origin.querySelector('.market-body')
  const todayBody=target.querySelector('.market-body')
  if (!(shape instanceof HTMLElement&&todayBody instanceof HTMLElement)) return
  const from=parseFloat(origin.style.insetInlineStart)
  const there=parseFloat(target.style.insetInlineStart)
  const top=parseFloat(shape.style.insetBlockStart)
  const height=parseFloat(shape.style.blockSize)
  const otherTop=parseFloat(todayBody.style.insetBlockStart)
  const otherHeight=parseFloat(todayBody.style.blockSize)
  if (![from,there,top,height,otherTop,otherHeight].every(Number.isFinite)) return
  const finish=there-Math.min(10,Math.abs(there-from)*.28)
  const rail=el('span','sentiment-carried')
  rail.dataset.phase=phase
  rail.setAttribute('aria-hidden','true')
  rail.style.insetInlineStart=finish+'%'
  rail.style.insetBlockStart=top+'%'
  rail.style.blockSize=height+'%'
  rail.style.inlineSize='min('+parseFloat(origin.style.inlineSize)*.72+'%, var(--market-body-limit))'
  rail.style.setProperty('--sentiment-carry-from',from+'%')
  plot.append(rail)
  if (phase==='shift') return
  const oldEnd=phase==='upper'?top:top+height
  const newEnd=phase==='upper'?otherTop:otherTop+otherHeight
  const guide=svg('svg',{viewBox:'0 0 100 100',class:'sentiment-wrap-guides',preserveAspectRatio:'none','aria-hidden':'true'})
  guide.append(svg('path',{d:`M${finish-2} ${oldEnd} H${there-2} M${there-2} ${newEnd} H${there+3}`}))
  plot.append(guide)
}

/** @param {{bars:readonly (Bar|null)[],yesterday?:number,today?:number,
 * phase?:'chart'|'shift'|'upper'|'lower',onEnd?:(edge:Edge)=>void,readings?:readonly Reading[]}} view
 * 昨日实体是共用 marketSketch 的原长片段。横移只改位置，不改上下端的纵坐标。
 * 图中不据影线或未来 K 线判断是否反包。 */
export function sentimentWrap({bars,yesterday=0,today=1,phase='chart',onEnd,readings:readout}) {
  const node=panel('wrap')
  node.dataset.phase=phase
  const before=bars[yesterday]
  const now=bars[today]
  const part=phase==='upper'?'close':phase==='lower'?'open':undefined
  const measure=part&&before&&now?{index:today,from:before[part==='close'?'open':'close'],to:now[part]}:undefined
  const chart=marketSketch({bars,selected:today,part,measure,volume:false,alt:chartAlt(bars)})
  if (phase!=='chart') carriedBody(chart,yesterday,today,phase)
  node.append(chart)
  if (phase!=='chart'&&bars[yesterday]&&bars[today]) {
    node.append(keyed(el('span','sentiment-wrap-key','横移的昨日实体'),'outline'))
  }
  if (onEnd) {
    const nav=el('div','sentiment-edges')
    for (const edge of /** @type {const} */ (['upper','lower'])) {
      const item=choice(edge==='upper'?'比较上端':'比较下端','edge',edge,phase===edge,()=>onEnd(edge))
      item.dataset.edge=edge
      nav.append(item)
    }
    keyboard(nav,'比较两根实体')
    node.append(nav)
  }
  if (readout?.length) node.append(readings(readout))
  return node
}

/** @param {{scope?:string,rows?:readonly Rank[],checks?:readonly {label:string,state:boolean|null,value?:string}[],
 * score?:number|null,summary?:string,onPick?:(key:string)=>void,selected?:string}} view
 * 温度尺只呈现已确认的三项证据，缺项时不画合计。可复用在章末情景。 */
export function sentimentMood({scope,rows,checks,score,summary,onPick,selected}) {
  const node=panel('mood')
  if (scope) node.append(el('strong','sentiment-title',scope))
  if (rows?.length) node.append(ranking(rows,'mood',selected,onPick))
  if (checks?.length) {
    const ruler=el('div','sentiment-thermometer')
    const cells=el('div','sentiment-mood-cells')
    for (const {label,state,value} of checks) {
      const item=el('div','sentiment-mood-cell')
      item.dataset.state=state==null?'pending':state?'on':'off'
      item.append(el('strong','',label),el('span','sentiment-label',state==null?'没查到':state?'是':'否'))
      if (value) item.append(el('span','sentiment-value',value))
      cells.append(item)
    }
    ruler.append(cells)
    if (score!=null&&checks.every(check=>check.state!=null)) ruler.append(el('strong','sentiment-score','亮 '+whole(score)+' 格'))
    if (summary) ruler.append(el('p','sentiment-note',summary))
    node.append(ruler)
  }
  return node
}

const guessStock=/** @type {const} */ ([
  {key:'cloud',name:'云石',previous:10,close:10,state:'flat'},
  {key:'pond',name:'青池',state:'halt'}
])
const guessRank=/** @type {const} */ ([
  {key:'q',name:'青禾',move:10},{key:'c',name:'春桥',move:8},{key:'y',name:'云石',move:0},
  {key:'x',name:'雪川',move:-2},{key:'t',name:'夏田',move:-4},{key:'h',name:'河西',move:-6},
  {key:'b',name:'白沙',move:-8}
])

/** @param {string} label @param {Reading[]} items */
function proof(label,items) {
  const node=el('div','sentiment-proof')
  node.append(el('strong','',label),readings(items))
  return node
}

/** @param {string} label @param {number} lit */
function fraction(label,lit) {
  const node=el('div','sentiment-fraction')
  const rail=el('div','sentiment-fraction-rail')
  rail.setAttribute('aria-hidden','true')
  for (let i=0;i<10;i++) rail.append(el('span',i<lit?'sentiment-lit':''))
  node.append(el('strong','',label),rail)
  return node
}

/** @param {boolean} drop */
function guessHigh(drop) {
  const node=el('div','sentiment-guess-limit')
  const rail=el('div','sentiment-level-track')
  rail.setAttribute('aria-hidden','true')
  rail.append(el('span','sentiment-limit-pin'))
  if (drop) {
    rail.dataset.drop=''
    rail.append(el('span','sentiment-close-pin'))
  }
  node.append(readings([{label:'当日上限',value:'11.00 元'},
    {label:drop?'云石收盘':'青禾收盘',value:drop?'10.00 元':'11.00 元'}]),rail)
  return node
}

/** @param {'wick'|'cover'|'ends'} mode */
function guessBody(mode) {
  const node=el('div','sentiment-guess-body')
  const chart=svg('svg',{class:'sentiment-anatomy',viewBox:'0 0 105 65','aria-hidden':'true'})
  chart.append(svg('line',{x1:30,y1:8,x2:30,y2:56}),svg('rect',{x:23,y:23,width:14,height:15}),
    svg('line',{x1:63,y1:8,x2:63,y2:56}),svg('rect',{x:56,y:20,width:14,height:26}))
  if (mode==='wick') chart.append(svg('circle',{cx:63,cy:8,r:4}))
  if (mode==='cover') chart.append(svg('rect',{class:'sentiment-ghost-candle',x:82,y:8,width:16,height:45}))
  if (mode==='ends') chart.append(svg('circle',{cx:63,cy:20,r:3}),svg('circle',{cx:63,cy:46,r:3}))
  node.append(chart,el('strong','',mode==='wick'?'最高价落在影线顶端':
    mode==='cover'?'今天和昨天已足够比较':'今开、今收决定实体两端'))
  return node
}

const guesses=[
  [
    ()=>sentimentBreadth({rows:guessStock,selected:'pond'}),
    ()=>readings([{label:'云石昨收',value:'10.00 元'},{label:'云石今收',value:'10.00 元'}]),
    ()=>proof('云石的今日成交',[{label:'今收',value:'10.00 元'},{label:'相对昨收',value:'平盘'}])
  ],
  [
    ()=>fraction('整条全给青禾？它只占四成。',10),
    ()=>{
      const node=fraction('40% 是青禾权重，还要乘自身涨幅。',4)
      node.classList.add('sentiment-fraction-return')
      return node
    },
    ()=>fraction('10% 的四成：贡献 4 个百分点。',4)
  ],
  [
    ()=>guessHigh(false),
    ()=>guessHigh(true),
    ()=>proof('青禾收盘贴着上限',[{label:'收盘',value:'11.00 元'},{label:'涨停价',value:'11.00 元'}])
  ],
  [
    ()=>proof('组内第三名',[{label:'用来排名',value:'今天涨跌幅'},{label:'离自己高处',value:'需查自己的收盘'}]),
    ()=>{
      const points=el('div','sentiment-guess-points')
      for (let n=1;n<=4;n++) points.append(el('span','','第 '+n+' 天'))
      const node=el('div','sentiment-proof')
      node.append(el('strong','','打开雪川自己的四个收盘'),points)
      return node
    },
    ()=>proof('先对名字再对价',[{label:'同行榜的第一只',value:'青禾'},{label:'这次要查的价格',value:'雪川自己的收盘'}])
  ],
  [
    ()=>guessBody('wick'),
    ()=>guessBody('cover'),
    ()=>guessBody('ends')
  ],
  [
    ()=>sentimentMood({scope:'截图没带上的五家',rows:guessRank.slice(2)}),
    ()=>proof('连板说的是同一只股票',[{label:'青禾',value:'连续 3 天收在上限'},{label:'名单上',value:'仍然只有 1 家'}]),
    ()=>sentimentMood({scope:'七家完整名单 · 两家上涨',rows:guessRank})
  ]
]

/** @param {number} part 小节 1–6。 @param {number|null} choice 原题 A、B、C 即 0、1、2。 */
export function sentimentGuess(part,choice) {
  const node=panel('guess')
  const draw=choice==null?undefined:guesses[part-1]?.[choice]
  if (draw) node.append(draw())
  return node
}
