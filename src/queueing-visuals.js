import {el} from './dom.js'
import {marketChart} from './market-chart.js'
import {money,whole} from './numbers.js'
import {tone} from './widgets.js'
import {indexDiff,oppositeBars,queueDetail,settleQueue,tapeDay} from './queueing-math.js'

/** @typedef {import('./market-chart.js').Bar} Bar */
/** @typedef {ReturnType<typeof tapeDay>} Tape */
/** @typedef {ReturnType<typeof import('./queueing-math.js').queuePool>} Pool */
/** @typedef {ReturnType<typeof import('./queueing-math.js').oppositeTrade>} Trade */
/** @typedef {{ahead:number,mine:number,behind:number,filled?:number|null,paid?:number,cash?:number,
 * done?:boolean,event?:string,volume?:number,total?:number}} Queue */

const sample='模拟数据 · 走势和队列是编的 · 仅作教学'
const groups=['甲','乙','丙','丁','戊']
const price=n=>money(n)+' 元'
const shares=n=>whole(n)+' 股'
const pct=n=>money(n,2,true)+'%'

/** @param {string} kind @param {string} label @param {boolean} [foot] */
function paper(kind,label,foot=true) {
  const node=el('section','queueing-paper queueing-'+kind)
  node.setAttribute('aria-label',label)
  if (foot) node.append(el('p','queueing-source',sample))
  return node
}

/** @param {string} label @param {string} value */
function cell(label,value) {
  const item=el('div','queueing-cell')
  item.append(el('span','queueing-key',label),el('strong','',value))
  return item
}

/** @param {readonly [string,string][]} rows */
function row(rows) {
  const node=el('div','queueing-values')
  for (const [label,value] of rows) node.append(cell(label,value))
  return node
}

/** @param {{data:Tape,folded?:boolean,showBook?:boolean,step?:number,part?:'low'|'open'|'close'}} view */
export function queueTape({data,folded=false,showBook=true,step,part}) {
  const {bar,prints,sealed,shape}=data
  const complete=step===undefined?sealed!=null:step===4
  const chart=marketChart({bars:bar?[bar]:[],selected:0,part,volume:false,reads:complete?['close','change']:['close'],
    title:complete?'收盘后的日线':'只画到当前这一笔',alt:'只包含已经出现的模拟成交，价格单位元。',
    baseline:{price:22,label:'涨停价 22.00 元'},note:sample})
  chart.classList.add('queueing-chart','queueing-tape')
  if (!folded) {
    const strip=el('div','queueing-tape-strip')
    for (const [i,print] of prints.entries()) {
      const tile=cell(print.time,price(print.price))
      tile.append(el('span','queueing-key',shares(print.volume)))
      if (i===prints.length-1) tile.dataset.current=''
      strip.append(tile)
    }
    chart.append(strip)
  }
  if (complete) {
    const close=row([['日线形状',shape||'无成交，不命名'],
      ['收盘盘口',showBook&&sealed!=null?(sealed?'仍有买队':'没有买队'):'未查看']])
    chart.append(close)
  }
  return chart
}

/** 同一排尺上每百股一格，50 股的半格也保留。
 * @param {{state:Queue|null,label?:string,scale?:number,showCash?:boolean,showReceipt?:boolean,
 * embedded?:boolean}} view */
export function queueLine({state,label='只看这张同价队列',scale=1100,showCash=false,showReceipt=true,embedded=false}) {
  const node=paper('line',label,!embedded)
  node.append(el('strong','queueing-title',label))
  if (!state) {
    node.append(el('p','queueing-key','资料不全，队列和回单都留空。'))
    return node
  }
  const {ahead,mine,behind,filled}=state
  const length=Math.max(scale,ahead+mine+behind,100)
  const lane=el('div','queueing-lane')
  lane.setAttribute('role','img')
  lane.setAttribute('aria-label','前面 '+shares(ahead)+'，'+(mine?'我还排 '+shares(mine)+'，':'我的委托已不在队中，')+
    '后面 '+shares(behind)+'。每格 100 股。')
  const rail=el('div','queueing-rail')
  rail.setAttribute('aria-hidden','true')
  for (const [side,count] of /** @type {const} */ ([['ahead',ahead],['mine',mine],['behind',behind]])) {
    for (let pending=count;pending>0;pending-=100) {
      const size=Math.min(100,pending)
      const block=el('span','queueing-block')
      block.dataset.side=side
      if (size<100) block.dataset.partial=''
      block.style.inlineSize=(100*size/length)+'%'
      rail.append(block)
    }
  }
  if (mine>0) {
    const tag=el('span','queueing-me','我')
    tag.style.insetInlineStart=(100*(ahead+mine/2)/length)+'%'
    tag.setAttribute('aria-hidden','true')
    lane.append(tag)
  }
  lane.append(rail)
  node.append(lane)
  const cells=/** @type {[string,string][]} */ ([[embedded?'前面':'前面还排',shares(ahead)],[embedded?'我在排':'我还排',shares(mine)]])
  if (showReceipt&&filled!=null) cells.push([embedded?'已成交':'我已成交',shares(filled)])
  if (showCash&&state.cash!=null) cells.push(['现金',price(state.cash)])
  node.append(row(cells))
  return node
}

/** 总量是独立截图，无需知道撤单在前还是在后。
 * @param {{price?:number,start?:number,after?:number}} [view] */
export function queueSummary({price:limit=22,start=1000,after=800}={}) {
  const node=paper('summary','同一份盘口汇总截图')
  node.append(el('strong','queueing-title',price(limit)+' · 档位汇总'),
    row([['撤前队列',shares(start)],['撤后队列',shares(after)]]))
  return node
}

/** @param {{left:Queue|null,right:Queue|null,side?:number,hidden?:boolean,volume?:number,summary?:boolean}} view */
export function queueCompare({left,right,side,hidden=false,volume,summary=true}) {
  const node=paper('compare','同一汇总背后的两种明细',false)
  if (summary) node.append(queueSummary())
  const columns=el('div','queueing-compare-pair')
  for (const [i,state] of [left,right].entries()) {
    const label=i?'后面撤':'前面撤'
    const column=hidden?cell(label+' · 我已成交',state?.filled==null?'缺回执':shares(state.filled)):
      queueLine({state,label,scale:1000,embedded:true})
    column.dataset.side=String(i)
    if (side===i) column.dataset.active=''
    columns.append(column)
  }
  if (volume!=null&&left?.done&&right?.done&&!hidden)
    node.append(el('strong','queueing-title','撤后同价实际成交 '+shares(volume)))
  node.append(columns)
  return node
}

/** @param {{left:Pool,right:Pool,leftLabel?:string,rightLabel?:string,open?:'left'|'right'|null,
 * onPick?:(side:'left'|'right')=>void,account?:boolean}} view */
export function queueAverages({left,right,leftLabel='全部碰过的',rightLabel='我买到的',open,onPick,account=false}) {
  const node=paper('averages','两群股票分别算开盘变化')
  const pair=el('div','queueing-averages-pair')
  if (onPick) {
    pair.setAttribute('role','group')
    pair.setAttribute('aria-label','选择哪组均值看分子')
  }
  for (const [side,label,group] of /** @type {const} */ ([['left',leftLabel,left],['right',rightLabel,right]])) {
    const item=onPick?el('button','queueing-average'):el('div','queueing-average')
    item.dataset.side=side
    const value=el('strong','queueing-average-number',group.mean==null?'没有样本':pct(group.mean))
    if (group.mean!=null) value.dataset.tone=tone(group.mean)
    item.append(el('span','',label),value,el('span','queueing-key',(account?'按昨收算 · ':'分母 ')+whole(group.rows.length)+' 只'))
    if (item instanceof HTMLButtonElement) {
      item.type='button'
      item.dataset.focus='queue-average-'+side
      item.setAttribute('aria-pressed',String(open===side))
      if (group.mean!=null) item.setAttribute('aria-label',label+'，平均 '+pct(group.mean)+'，分母 '+group.rows.length+' 只')
      item.onclick=()=>onPick(side)
    }
    pair.append(item)
  }
  node.append(pair)
  if (onPick) pair.addEventListener('keydown',event=>{
    if (event.key!=='ArrowLeft'&&event.key!=='ArrowRight') return
    event.preventDefault()
    const buttons=pair.querySelectorAll('button')
    buttons[event.key==='ArrowLeft'?0:1]?.focus()
  })
  if (!open) return node
  const chosen=open==='left'?left:right
  const list=el('div','queueing-members')
  list.setAttribute('aria-label',(open==='left'?leftLabel:rightLabel)+'的分子')
  if (!chosen.rows.length) list.append(el('p','queueing-key','没有样本'))
  else {
    const head=el('div','queueing-member queueing-key')
    for (const name of ['记录',account?'实际买价':'昨收','次日开盘',account?'实际盈亏':'开盘变化']) head.append(el('span','',name))
    list.append(head)
    for (const member of chosen.rows) {
      const item=el('div','queueing-member')
      item.dataset.group=String(member.group)
      const result=account?member.filled?money(member.net,2,true)+' 元':'未成交':pct(member.percent)
      const value=el('strong','',result)
      if (!account||member.filled) value.dataset.tone=tone(account?member.net:member.percent)
      const basis=account?(member.filled?price(22):'未成交'):price(member.close)
      item.append(el('strong','',groups[member.group]),el('span','',basis),
        el('span','',price(member.open)),value)
      list.append(item)
    }
  }
  node.append(list)
  if (account) node.append(row([['买成',chosen.filled+' 笔'],['按实际买价合计',money(chosen.total,2,true)+' 元']]))
  return node
}

/** @param {{bars:readonly Bar[],comparison?:ReturnType<typeof indexDiff>,indexLevel?:number,ledger?:Trade,note?:string}} view */
export function queueOpposite({bars,comparison,indexLevel,ledger,note}) {
  const node=paper('opposite','股票和指数分别从各自昨收算',false)
  const bought=ledger?.fees>0?bars[1]?.open:null
  const sold=bought!=null&&ledger?.shares===0?bars[2]?.close:null
  const marks=[]
  if (bought!=null) marks.push({index:1,price:bought})
  if (sold!=null) marks.push({index:2,price:sold})
  const chart=marketChart({bars,selected:bars.length-1,volume:false,reads:['close','change'],
    title:'只看已出现的戊记录',note:sample,pins:marks,alt:'已揭开的模拟个股日线，价格单位元。'})
  chart.classList.add('queueing-chart')
  node.append(chart)
  if (comparison) {
    const moves=row([['戊涨停那天',pct(comparison.stock)],
      ['指数同一天',pct(comparison.index)],['两者相差',money(comparison.difference,2,true)+' 个百分点']])
    moves.children[0].setAttribute('data-tone',tone(comparison.stock))
    moves.children[1].setAttribute('data-tone',tone(comparison.index))
    node.append(moves)
    if (indexLevel!=null) node.append(el('p','queueing-key','指数昨收 1,000 点，今收 '+whole(indexLevel)+' 点。'))
  }
  if (ledger) {
    if (bought!=null) node.append(row(sold!=null?[
      ['第 1 天开盘买成',price(bought)],['第 2 天收盘卖清',price(sold)]]:[['第 1 天开盘买成',price(bought)]]))
    node.append(row([['账上持股',shares(ledger.shares)],['现金',price(ledger.cash)],['合计',price(ledger.total)]]))
  }
  if (note) node.append(el('p','queueing-note',note))
  return node
}

/** @param {0|1|2} option */
function tapeGuess(option) {
  const part=/** @type {const} */ (['low','open','close'])[option]
  const node=queueTape({data:tapeDay(1,4),step:4,part,folded:true})
  if (option===0) node.append(row([['最低价',price(21)],['离顶价','低 1.00 元']]))
  else if (option===1) node.append(row([['开盘标记',price(22)],['最后一笔',price(22)]]))
  else node.append(row([['开盘与收盘重合',price(22)],['下方最低成交',price(21)]]))
  return node
}

/** @param {0|1|2} option */
function lineGuess(option) {
  const state=settleQueue({ahead:600,mine:100,behind:0,front:200,back:0,volume:400})
  const node=queueLine({state,label:'前面已清完，我的单还在'})
  node.dataset.guess=['boundary','unfilled','cancel'][option]
  if (option===0) node.append(row([['成交边界','刚到我的单之前']]))
  if (option===1) node.append(row([['轮到我排队第一','还没有成交']]))
  if (option===2) node.append(row([['撤掉的单','200 股 · 没有成交']]))
  return node
}

/** @param {0|1|2} option */
function compareGuess(option) {
  if (option===2) {
    const node=queueSummary()
    node.append(row([['我的成交回执','未提供']]))
    return node
  }
  return queueCompare({left:queueDetail(0,500,1),right:queueDetail(1,500,1),side:option===0?1:undefined})
}

/** @param {0|1|2} option */
function poolGuess(option) {
  const node=paper('guess-pool','只数有买入回单的那一组')
  const counts=el('div','queueing-guess-pool-list')
  for (const [i,label] of groups.slice(0,4).entries()) {
    const filled=i===1||i===2
    const stamp=cell(label,filled?'已成':'未成')
    if (filled) stamp.dataset.filled=''
    else if (option===0) stamp.dataset.excluded=''
    counts.append(stamp)
  }
  const hint=option===0?'看到一共四次，只有两张买入回单。':
    option===1?'丙的成交印还在。是否封住不能替代回单。':'两个实心标记，分母是 2 只。'
  node.append(counts,el('strong','queueing-title',hint))
  return node
}

/** @param {0|1|2} option */
function oppositeGuess(option) {
  const node=queueOpposite({bars:oppositeBars(),comparison:option===0?indexDiff(980):undefined,
    indexLevel:980})
  if (option===1) node.append(row([['后天记录','还盖着']]))
  if (option===2) node.append(row([['委托回单','未报']]))
  return node
}

/** 大纲选项按 A、B、C 原序，每次只显示对应演示。
 * @param {1|2|3|4|5} part @param {0|1|2} option */
export function queueingGuess(part,option) {
  if (part===1) return tapeGuess(option)
  if (part===2) return lineGuess(option)
  if (part===3) return compareGuess(option)
  if (part===4) return poolGuess(option)
  return oppositeGuess(option)
}
