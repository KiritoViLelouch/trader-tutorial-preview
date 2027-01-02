import {el} from './dom.js'
import {marketChart,marketSketch} from './market-chart.js'
import {money,whole} from './numbers.js'
import {selectOne} from './chart-tools.js'
import {bursts as burstCase,phaseBars,reviewBars} from './phases-math.js'

/** @typedef {import('./market-chart.js').Bar} Bar */
/** @typedef {{day:number,action:'买'|'卖',filled:boolean}} Mark */
/** @typedef {{from:number,to:number,label:string}} Range */
/** @typedef {{shares:number,cash:number,total?:number}} Balance */

const simulation='模拟数据 · 走势是编的 · 仅作教学'
const date=n=>'第 '+n+' 天'
const yuan=n=>money(n)+' 元'
const shares=n=>whole(n)+' 股'
const markText=mark=>date(mark.day)+' · '+(mark.filled?'成交':'决定')+mark.action

/** @param {string} kind @param {string} title */
function panel(kind,title) {
  const root=el('section','phase-panel phase-'+kind)
  root.setAttribute('aria-label',title)
  root.append(el('p','phase-source',simulation))
  return root
}

/** @param {string} label @param {string} value */
function metric(label,value) {
  const node=el('div','phase-metric')
  node.append(el('span','phase-key',label),el('strong','',value))
  return node
}

/** @param {string} label @param {number} count */
function gridRail(label,count) {
  const frame=el('div','phase-rail')
  const track=el('div','phase-rail-track')
  track.style.setProperty('--phase-count',String(count))
  frame.append(el('span','phase-key',label),track)
  return {frame,track}
}

/** @param {HTMLElement} chart @param {readonly Mark[]} marks @param {number} day @param {number} count
 * @param {(mark:Mark)=>void} [onMark] */
function drawMarks(chart,marks,day,count,onMark) {
  const shown=marks.filter(mark=>mark.day<=day&&mark.day>day-count)
  if (!shown.length) return
  const group=el('div','phase-marks')
  if (onMark) {
    group.setAttribute('role','group')
    group.setAttribute('aria-label','查决定和成交的日期')
  }
  const start=count-day
  for (const filled of [false,true]) {
    const matching=shown.filter(mark=>mark.filled===filled)
    if (!matching.length) continue
    const {frame,track}=gridRail(filled?'成交':'决定',count)
    for (const mark of matching) {
      const cell=onMark?el('button','phase-mark'):el('span','phase-mark')
      cell.dataset.day=String(mark.day)
      cell.dataset.filled=String(filled)
      cell.style.gridColumn=String(start+mark.day)
      const dot=el('span','phase-mark-dot',mark.action)
      dot.setAttribute('aria-hidden','true')
      cell.append(dot,el('span','sr-only',markText(mark)))
      if (cell instanceof HTMLButtonElement) {
        cell.type='button'
        cell.dataset.focus='phase-mark-'+mark.day+'-'+mark.action+'-'+Number(filled)
        cell.onclick=()=>onMark(mark)
      }
      track.append(cell)
    }
    group.append(frame)
  }
  if (onMark) {
    group.append(selectOne('按日期查一个标记',[null,...shown],null,mark=>{
      if (mark) onMark(mark)
    },mark=>mark?markText(mark):'按日期查一个标记'))
  }
  chart.append(group)
}

/** @param {HTMLElement} chart @param {readonly Range[]} ranges @param {number} day @param {number} count */
function drawRanges(chart,ranges,day,count) {
  if (!ranges.length||ranges.some(range=>range.to>day||range.from<=day-count)) return
  const root=el('div','phase-ranges')
  const {frame,track}=gridRail('回看',count)
  frame.setAttribute('aria-hidden','true')
  const labels=el('div','phase-range-labels')
  const start=count-day
  for (const {from,to,label} of ranges) {
    const band=el('span','phase-range-band')
    band.style.gridColumn=(start+from)+' / '+(start+to+1)
    track.append(band)
    labels.append(el('span','phase-range-label',(from===to?date(from):'第 '+from+' 至 '+to+' 天')+' '+label))
  }
  root.append(frame,labels)
  chart.append(root)
}

/** 只收已揭开的日线。交易日期从 1 起，左边可以有三根背景日。
 * @param {{bars:readonly Bar[],day:number,marks?:readonly Mark[],selected?:number,
 *  ranges?:readonly Range[],bursts?:{threshold:number,marked?:readonly boolean[]},
 *  onMark?:(mark:Mark)=>void,onDay?:(day:number)=>void}} view */
export function phaseChart({bars,day,marks=[],selected=day,ranges=[],bursts,onMark,onDay}) {
  const count=Math.min(bars.length,12)
  const offset=count-day
  const active=Math.max(0,Math.min(count-1,offset+selected-1))
  const shown=bars.slice(0,count)
  const emphasis=bursts?shown.flatMap((bar,i)=>{
    const date=i-offset+1
    const high=date>0&&(bursts.marked?.[date-1]??(bar.volume??0)>=bursts.threshold)
    return high?[i]:[]
  }):[]
  const node=marketChart({bars:shown,selected:active,title:day>0?date(day):'开局',
    alt:day>0?'截至'+date(day)+'的模拟日线':'开局的模拟记录',note:simulation,
    volume:!!bursts,reads:bursts?['close','volume']:['close','change'],emphasis,
    volumeThreshold:bursts?{amount:bursts.threshold,label:'固定三倍线 '+shares(bursts.threshold)}:undefined},
    onDay?index=>{const at=index-offset+1;if (at>0) onDay(at)}:undefined)
  node.classList.add('phase-chart')
  node.dataset.day=String(day)
  drawRanges(node,ranges,day,count)
  if (count) drawMarks(node,marks,day,count,onMark)
  return node
}

/** @param {{bars:readonly Bar[],base:number,threshold:number,marked:readonly boolean[],
 * picked?:readonly number[],locked?:boolean,grouped?:boolean,onPick?:(index:number)=>void}} view */
export function phaseBursts({bars,base,threshold,marked,picked=[],locked=true,grouped=false,onPick}) {
  const node=panel('volume','以前三天的平均数为准，数一数成交量达到三倍的日子')
  const shown=locked?bars:bars.slice(0,3)
  const maximum=Math.max(1,base,threshold,...shown.map(bar=>bar.volume??0))
  node.append(el('p','phase-guide',locked?'前三天平均每天成交 '+shares(base)+' · 三倍线 '+shares(threshold):'成交股数 · 股'))
  const grid=el('div','phase-volume-grid')
  grid.style.setProperty('--phase-count',String(shown.length))
  if (onPick&&!locked) {
    grid.setAttribute('role','group')
    grid.setAttribute('aria-label','选择用来计算平均成交量的日期')
  }
  for (const [i,bar] of shown.entries()) {
    const count=bar.volume
    const high=locked&&marked[i-3]
    const cell=onPick&&!locked?el('button','phase-volume-cell'):el('div','phase-volume-cell')
    if (high) cell.dataset.marked=''
    if (picked.includes(i)) cell.dataset.picked=''
    cell.dataset.day=String(i+1)
    const band=el('span','phase-volume-track')
    band.setAttribute('aria-hidden','true')
    if (locked) {
      const line=el('span','phase-threshold')
      line.style.insetBlockEnd=100*threshold/maximum+'%'
      band.append(line)
    }
    if (count!=null) {
      const bar=el('span','phase-volume-bar')
      bar.style.blockSize=100*count/maximum+'%'
      band.append(bar)
    }
    cell.append(el('span','',count==null?'缺':whole(count)),band,el('span','phase-volume-day',String(i+1)+' 日'))
    if (high) cell.append(el('span','phase-high','够线'))
    if (cell instanceof HTMLButtonElement) {
      cell.type='button'
      cell.dataset.focus='phase-volume-'+i
      cell.setAttribute('aria-label',date(i+1)+'，'+(count==null?'还不知道成交了多少股':shares(count)))
      cell.setAttribute('aria-pressed',String(picked.includes(i)))
      cell.onclick=()=>onPick(i)
    }
    grid.append(cell)
  }
  node.append(grid)
  if (locked&&grouped) {
    const bracket=el('div','phase-burst-brackets')
    bracket.style.setProperty('--phase-count',String(shown.length))
    let start=-1
    let runs=0
    for (let i=0;i<=marked.length;i++) {
      if (i+3<shown.length&&marked[i]) {
        if (start<0) start=i
      } else if (start>=0) {
        const range=el('strong','phase-burst-range','第 '+(++runs)+' 阵')
        range.style.gridColumn=(start+4)+' / '+(i+4)
        bracket.append(range)
        start=-1
      }
    }
    if (runs) node.append(bracket)
  }
  return node
}

/** @param {{bars:readonly Bar[],part?:'high'|'close'|'low',lower?:number,upper?:number}} view */
export function phaseReview({bars,part,lower,upper}) {
  const thresholds=[{price:lower,label:'下界'},{price:upper,label:'上界'}].filter(line=>line.price!=null)
  const lows=[...bars.map(bar=>bar.low),...thresholds.map(line=>line.price)]
  const highs=[...bars.map(bar=>bar.high),...thresholds.map(line=>line.price)]
  const min=Math.floor(Math.min(...lows))-.25
  const max=Math.ceil(Math.max(...highs))+.25
  const chart=marketChart({bars,part,selected:Math.max(0,bars.length-1),title:'目前看到的报价',
    alt:'把收盘价和约好的价格比一比。还没翻开的地方不显示价格',note:simulation,volume:false,
    baselines:thresholds.map(line=>({price:line.price,label:line.label+' '+yuan(line.price)})),
    reads:part==='high'?['high','close']:part==='low'?['low','close']:['close'],
    priceRange:{min,max,ticks:Array.from({length:Math.floor(max)-Math.ceil(min)+1},(_,i)=>Math.ceil(min)+i)}})
  chart.classList.add('phase-chart','phase-review')
  const plot=chart.querySelector('.market-price-plot')
  for (const {price} of thresholds) {
    const dot=el('span','phase-rule-dot')
    dot.style.insetBlockStart=92-(price-min)*84/(max-min)+'%'
    dot.setAttribute('aria-hidden','true')
    plot?.append(dot)
  }
  return chart
}

/** @param {Balance} view */
export function phaseBalance({shares:held,cash,total}) {
  const row=el('div','phase-balance')
  row.append(metric('持股',shares(held)),metric('现金',yuan(cash)))
  if (total!=null) row.append(metric('合计',yuan(total)))
  return row
}

/** @param {{rows:readonly {label:string,value:string,note?:string}[],selected?:number,
 * onPick?:(index:number)=>void}} view */
export function phaseReceipts({rows,selected,onPick}) {
  const node=panel('receipts','一张一张核对成交记录')
  const list=el('div','phase-receipt-list')
  if (onPick) {
    list.setAttribute('role','group')
    list.setAttribute('aria-label','选一张成交记录')
  }
  for (const [i,{label,value,note}] of rows.entries()) {
    const row=onPick?el('button','phase-receipt'):el('div','phase-receipt')
    row.append(metric(label,value))
    if (note) row.append(el('span','phase-key',note))
    if (row instanceof HTMLButtonElement) {
      row.type='button'
      row.dataset.focus='phase-receipt-'+i
      row.setAttribute('aria-pressed',String(i===selected))
      row.onclick=()=>onPick(i)
    }
    list.append(row)
  }
  node.append(list)
  return node
}

/** @typedef {Balance & {label?:string,day:number,fees:number,detail?:string}} Compared */
/** @param {{left:Compared,right:Compared}} view */
export function phaseComparison({left,right}) {
  const node=panel('compare','两份独立账单对照')
  const pair=el('div','phase-compare-pair')
  for (const [i,entry] of [left,right].entries()) {
    const column=el('div','phase-compare-column')
    column.append(el('strong','',entry.label??(i?'记录三':'记录一')),el('span','phase-key',date(entry.day)),
      phaseBalance(entry),metric('实际费用',yuan(entry.fees)))
    if (entry.detail) column.append(el('span','phase-key',entry.detail))
    pair.append(column)
  }
  node.append(pair)
  return node
}

/** @param {0|1|2} option */
function queueGuess(option) {
  const node=panel('queue','排队时先到的股数')
  const queue=el('div','phase-queue-grid')
  for (let i=0;i<3;i++) {
    const lot=metric(i===2?'前面还剩':'别人已成交','100 股')
    if (i<2) lot.dataset.filled='true'
    if (i===2&&option===1) lot.dataset.active=''
    queue.append(lot)
  }
  const ours=metric('我的委托 · 100 股','成交 0 股')
  ours.dataset.mine=''
  queue.append(ours)
  if (option===0) ours.dataset.active=''
  if (option===2) queue.dataset.front=''
  node.append(queue)
  return node
}

/** @param {0|1|2} option */
function branchesGuess(option) {
  const node=panel('paths','两份记录在同一天对齐')
  if (option===2) {
    const chart=phaseChart({bars:phaseBars(0,5),day:5})
    node.append(el('span','phase-key','两份图的前五天完全重合'),chart)
    return node
  }
  const pair=el('div','phase-path-pair')
  const groups=option===0?[0,2]:[0]
  for (const group of groups) {
    const bars=phaseBars(group,6).slice(-2)
    const name=group===0?'后来往下':'后来往上'
    const chart=marketSketch({bars,selected:1,title:name,note:'第 6 天收 '+yuan(bars[1].close),
      part:'close',alt:'第 5 天收 '+yuan(bars[0].close)+'，第 6 天收 '+yuan(bars[1].close)})
    pair.append(chart)
  }
  node.append(pair)
  return node
}

/** 按大纲选项原序调用，每次只放当前选择对应的画面。
 * @param {1|2|3|4|5} part @param {0|1|2} option */
export function phasesGuess(part,option) {
  if (part===1) {
    const data=burstCase(0)
    const node=phaseBursts({...data,bars:data.bars.slice(0,5),marked:data.marked.slice(0,2),grouped:true})
    node.dataset.guess=['grouped','touch','together'][option]
    return node
  }
  if (part===2) {
    const chart=phaseReview({bars:reviewBars(-1),lower:option===0?11:undefined})
    if (option===2) {
      const dates=el('div','phase-open-dates')
      dates.append(metric('今天','已知'),metric('后来','复查日未定'))
      chart.append(dates)
    }
    return chart
  }
  if (part===3) return queueGuess(option)
  if (part===4) return branchesGuess(option)
  const node=panel('guess-account','持股估值和现金分开')
  const account=el('div','phase-account-lines')
  const left=metric('现金增加','0.00 元')
  const right=metric('100 股按收盘估值',yuan(2070))
  const fee=metric('这笔卖出扣费','0.00 元')
  const highlighted=[left,right,fee][option]
  highlighted.dataset.active=''
  account.append(left,right,fee)
  node.append(account)
  return node
}
