import {el} from './dom.js'
import {money,whole} from './numbers.js'
import {tone} from './widgets.js'
import {cover,fundPage,longRow,newOrder,openShort,shortPer} from './leverage-math.js'

/** @typedef {'own'|'debt'|'requirement'} Kind */
/** @typedef {{multiple:number,shares:number,debt:number,equity:number,market?:number,
 * required?:number,shortfall?:number,sale?:number|null,cash?:number}} Position */

const simulation='这里用美元演示模拟数据。'
const usd=n=>money(n)+' 美元'
const signed=n=>money(n,2,true)+' 美元'
const sharesOf=n=>whole(n)+' 股'
const percent=n=>money(n,2,true)+'%'

/** @param {string} kind @param {string} label */
function panel(kind,label) {
  const node=el('section','leverage-paper leverage-'+kind)
  node.setAttribute('aria-label',label)
  node.append(el('p','leverage-source',simulation))
  return node
}

/** @param {string} label @param {string} value @param {Kind} [kind] */
function cell(label,value,kind) {
  const item=el('div','leverage-cell')
  if (kind) item.dataset.kind=kind
  item.append(el('span','leverage-key',label),el('strong','',value))
  return item
}

/** @param {readonly [string,string,Kind?][]} cells */
function row(cells) {
  const node=el('div','leverage-values')
  for (const [label,value,kind] of cells) node.append(cell(label,value,kind))
  return node
}

/** @param {number} equity @returns {[string,string,Kind?]} */
function own(equity) {
  if (equity<0) return ['还欠券商',usd(-equity),'debt']
  return ['自己的钱还剩',usd(equity),'own']
}

/** @param {number} equity @param {number} debt @param {number} [value] */
function split(equity,debt,value) {
  const strip=el('div','leverage-split')
  strip.setAttribute('aria-hidden','true')
  const gross=Math.max(1,debt,Math.abs(equity),value??0)
  for (const [kind,size] of /** @type {const} */ ([['own',Math.max(0,equity)],['debt',Math.max(0,debt)]])) {
    if (!size) continue
    const part=el('span','leverage-segment')
    part.dataset.kind=kind
    part.style.inlineSize=100*size/gross+'%'
    strip.append(part)
  }
  return strip
}

/** @param {{price:number,shares:number,debt:number,cash:number,equity:number,outside:number,sale:number|null}} view */
export function leverageBook({price,shares,debt,cash,equity,outside,sale}) {
  const node=panel('book','结清欠款后看自己还剩多少')
  const rows=/** @type {[string,string,Kind?][]} */ ([['股票现价',usd(price)],['账户持股',sharesOf(shares)],
    ['账户现金',usd(cash),'own'],['欠券商',usd(debt),'debt']])
  if (sale!=null) rows.push(['已卖出回单价',usd(sale)])
  node.append(row(rows),row([['账户净值',usd(equity),equity<0?'debt':'own'],
    ['账户外现金',usd(outside),'own'],['自己的钱合计',usd(equity+outside),equity+outside<0?'debt':'own']]))
  return node
}

/** @param {number} multiple */
const multiplier=multiple=>multiple===3?'买了三倍的股票（只试风险）':multiple===2?'买了两倍的股票':'没借钱'

/** @param {readonly Position[]} positions @param {number|undefined} selected
 * @param {readonly number[]} pending @param {(multiple:number)=>void} [onPick] */
function positionsList(positions,selected,pending,onPick) {
  const list=el('div','leverage-positions')
  if (onPick) {
    list.setAttribute('role','group')
    list.setAttribute('aria-label','选择要展开的账户')
  }
  for (const position of positions) {
    const m=position.multiple
    const item=onPick?el('button','leverage-position'):el('div','leverage-position')
    const title=(m===1?'不借钱':'一开始'+multiplier(m))+(position.sale==null?' · '+sharesOf(position.shares):'')
    let amount=own(position.equity)
    if (position.sale!=null) amount=['卖完股票并还款后，现金还剩',usd(position.cash??position.equity),'own']
    if (position.equity===0&&position.debt>0) amount=['自己的钱刚好全用来还债',usd(0),'debt']
    const balance=cell(...amount)
    item.append(el('strong','',title),balance)
    if (pending.includes(m)) {
      item.dataset.pending=''
      item.append(el('span','leverage-status','钱低于券商的要求，还没查到成交记录'))
    }
    if (position.sale!=null) {
      item.dataset.sold=''
      item.append(el('span','leverage-status','股票已经卖光，成交价是每股 '+usd(position.sale)))
    }
    if (item instanceof HTMLButtonElement) {
      item.type='button'
      item.dataset.focus='leverage-row-'+m
      item.setAttribute('aria-pressed',String(selected===m))
      item.onclick=()=>onPick(m)
    }
    list.append(item)
  }
  if (onPick) list.addEventListener('keydown',event=>{
    if (!['ArrowUp','ArrowDown'].includes(event.key)) return
    const buttons=Array.from(list.querySelectorAll('button'))
    const current=buttons.indexOf(/** @type {HTMLButtonElement} */ (event.target))
    if (current<0) return
    event.preventDefault()
    buttons[current+(event.key==='ArrowUp'?-1:1)]?.focus()
  })
  return list
}

/** @param {Position} position */
function openPosition(position) {
  const details=el('div','leverage-position-details')
  if (position.sale!=null) {
    details.append(row([['卖出成交的每股价格',usd(position.sale)],['手里还有多少股','0 股'],
      ['还钱以后剩下的现金',usd(position.cash??position.equity),'own']]))
    return details
  }
  const base=position.market??position.debt+position.equity
  details.append(split(position.equity,position.debt,base),
    row([['手里的股票值多少钱，共 '+sharesOf(position.shares),usd(base)],['欠券商',usd(position.debt),'debt'],own(position.equity)]))
  return details
}

/** @param {{price:number,rows:readonly Position[],selected?:number,onPick?:(multiple:number)=>void}} view */
export function leverageCompare({price,rows,selected,onPick}) {
  const node=panel('compare','在同一个股价下，三个账户各剩多少钱？')
  node.append(el('strong','leverage-title','现在每股是 '+usd(price)),positionsList(rows,selected,[],onPick))
  const active=rows.find(position=>position.multiple===selected)
  if (active) node.append(openPosition(active))
  return node
}

/** @param {{mode:'cash'|'borrow'|'old'|'notice',cash:number,cost?:number,required?:number,
 * shortfall?:number,remaining?:number,note?:string,heading?:string}} view */
export function leverageGate({mode,cash,cost,required,shortfall,remaining,note,heading}) {
  const node=panel('gate','看这张买股票的单子要满足什么条件')
  const modeText={cash:'全用自己的钱买',borrow:'向券商借一部分',old:'已经买的股票跌了',notice:'券商关于更换规则的通知'}[mode]
  node.append(el('strong','leverage-title',heading??modeText))
  if (mode==='notice') {
    if (note) node.append(el('p','leverage-note',note))
    return node
  }
  const cells=/** @type {[string,string,Kind?][]} */ ([[mode==='old'?'现在还剩多少自己的钱':'自己已经到账的现金',usd(cash),'own']])
  if (mode!=='old'&&cost!=null) cells.push(['买这笔股票要付的钱',usd(cost)])
  if (mode==='borrow'&&required!=null) cells.push(['借钱时自己至少要有多少钱',usd(required),'requirement'])
  if (shortfall>0) cells.push([mode==='borrow'?'自己的钱还差':'还差',usd(shortfall),'requirement'])
  if (mode!=='old'&&remaining!=null&&!(shortfall>0)) cells.push(['付完还剩多少现金',usd(remaining),'own'])
  node.append(row(cells))
  if (note) node.append(el('p','leverage-note',note))
  return node
}

/** @param {{price:number,rows:readonly Position[],selected?:number,onPick?:(multiple:number)=>void,
 * pending?:readonly number[],rate?:number,timeline?:readonly number[]}} view */
export function leverageMaintain({price,rows,selected,onPick,pending=[],rate,timeline=[]}) {
  const node=panel('maintain','每到一个股价，查一次账户的钱够不够')
  node.append(el('strong','leverage-title','现在每股是 '+usd(price)+(rate==null?'':' 。券商要求至少留 '+money(rate,0)+'%')))
  if (timeline.length>1) {
    const seen=el('div','leverage-timeline')
    seen.setAttribute('aria-label','已经看到的每日股价，用美元表示。')
    for (const [i,p] of timeline.entries()) {
      const move=i?p-timeline[i-1]:0
      const tick=el('span','',(move>0?'涨':move<0?'跌':'')+money(p,Number.isInteger(p)?0:2))
      tick.dataset.tone=tone(move)
      tick.setAttribute('aria-label','第 '+(i+1)+' 天，'+(move>0?'涨到':move<0?'跌到':'')+usd(p))
      if (i===timeline.length-1) tick.dataset.current=''
      seen.append(tick)
    }
    node.append(seen)
  }
  node.append(positionsList(rows,selected,pending,onPick))
  const active=rows.find(position=>position.multiple===(selected??pending[0]))
  if (active&&(active.multiple===1||active.sale!=null)) node.append(openPosition(active))
  else if (active&&active.required!=null&&active.shortfall!=null) {
    const bars=el('div','leverage-limit-check')
    const max=Math.max(1,active.equity,active.required)
    bars.setAttribute('aria-hidden','true')
    for (const [kind,label,value] of /** @type {const} */ ([['own','自己的钱',active.equity],
      ['requirement','券商要求留的钱',active.required]])) {
      const lane=el('div','leverage-limit-lane')
      const fill=el('span','leverage-segment')
      fill.dataset.kind=kind
      fill.style.inlineSize=100*Math.max(0,value)/max+'%'
      lane.append(el('span','leverage-key',label),fill)
      bars.append(lane)
    }
    node.append(bars)
    node.append(row([['欠券商',usd(active.debt),'debt'],own(active.equity),['券商要求至少留多少',usd(active.required),'requirement'],
      ['还差',usd(active.shortfall),'requirement']]))
  }
  return node
}

/** @param {{price:number,shares?:number,proceeds?:number,cost?:number,gross?:number,
 * fee?:number,net?:number,returned?:boolean,missing?:boolean}} view */
export function leverageShort({price,shares=10,proceeds,cost,gross,fee,net,returned=false,missing=false}) {
  const node=panel('short','看借来的股票还要还几股，买回来要花多少钱')
  node.append(el('strong','leverage-title',price===0?'假设价格是 0 美元，算最多能赚多少':'目前每股 '+usd(price)))
  if (!returned||missing) {
    const slots=el('div','leverage-owed-shares')
    slots.setAttribute('role','img')
    slots.setAttribute('aria-label','你还欠 '+sharesOf(shares))
    for (let i=0;i<Math.min(10,shares);i++) slots.append(el('span','leverage-owed-slot'))
    node.append(slots,row([['还要还给出借人',sharesOf(shares),'debt'],
      [price===0?'实际买回来花多少钱':'按现在的价格买回来要花多少钱',cost==null?'还没有买回的记录':usd(cost),'requirement']]))
    if (cost!=null) {
      const scale=Math.max(2400,cost*1.15)
      const track=el('div','leverage-open-cost')
      const bill=el('span','leverage-open-bill')
      bill.style.inlineSize=100*cost/scale+'%'
      const continuation=el('span','leverage-cost-continue','要还的股数没变。股价越高，买回来就越贵。')
      track.setAttribute('aria-hidden','true')
      track.append(bill)
      node.append(track,continuation)
    }
    if (missing) node.append(el('p','leverage-note','还没收到买回成交的记录，账上先留着还欠的股数。'))
    return node
  }
  node.append(el('strong','leverage-title','买回的记录已经确认，股票还清了'))
  const receipt=/** @type {[string,string,Kind?][]} */ ([])
  if (proceeds!=null) receipt.push(['当初卖股票收到的钱',usd(proceeds)])
  if (cost!=null) receipt.push(['买回来花的钱',usd(cost),'debt'])
  if (gross!=null) receipt.push(['扣借股费以前赚了或亏了多少',signed(gross)])
  if (fee!=null) receipt.push(['借股费用',usd(fee)])
  if (net!=null) receipt.push(['算上借股费，自己的钱多了或少了多少',signed(net),'own'])
  node.append(row(receipt))
  return node
}

/** @param {{mode:'open'|'maintain'|'perShare',price?:number,proceeds?:number,deposit?:number,extra?:number,
 * required?:number,equity?:number,shortfall?:number,fixed?:number,rate?:number,shares?:number,
 * returned?:boolean,missing?:boolean}} view */
export function leverageMargin({mode,price,proceeds,deposit,extra,required,equity,shortfall,fixed,rate,shares,
  returned=false,missing=false}) {
  const node=panel('margin','看卖空以后还欠几股，自己的钱还有多少')
  if (price!=null) node.append(el('strong','leverage-title','目前每股 '+usd(price)))
  if (missing) node.append(el('p','leverage-note','还没收到买回成交的记录，账户先按原来欠的股数算。'))
  else if (returned) node.append(el('strong','leverage-title','买回的记录已经确认，股票还清了'))
  const cells=/** @type {[string,string,Kind?][]} */ ([])
  if (mode==='open') {
    cells.push(['账户里一共要放多少钱',required==null?'先填这个数':usd(required),'requirement'],
      ['已留在账户里的卖款',proceeds==null?'先往下算':usd(proceeds),'debt'],
      ['自己还要放多少钱',extra==null&&deposit==null?'先填这个数':usd(extra??deposit),'own'])
  } else if (mode==='maintain') {
    if (shares!=null) cells.push(['还欠几股',sharesOf(returned&&!missing?0:shares),'debt'])
    if (equity!=null) cells.push(own(equity))
    if (required!=null) cells.push(['券商要求留的钱',usd(required),'requirement'])
    if (shortfall!=null) cells.push(['还差',usd(shortfall),'requirement'])
  } else {
    const choices=el('div','leverage-per-share')
    if (fixed!=null) {
      const block=cell('每股至少要留的固定金额',usd(fixed),'requirement')
      if (required!=null&&fixed>=(rate??0)) block.dataset.selected=''
      choices.append(block)
    }
    if (rate!=null) {
      const label=price==null?'按股价的比例算出的金额':'按 '+shortPer(price).percent+'% 算出来每股要留的钱'
      const block=cell(label,usd(rate),'requirement')
      if (required!=null&&rate>(fixed??0)) block.dataset.selected=''
      choices.append(block)
    }
    node.append(choices)
    if (required!=null) cells.push(['两个金额里较大的，就是每股要留的钱',usd(required),'requirement'])
  }
  if (cells.length) node.append(row(cells))
  return node
}

/** @param {{page:1|2,start?:number,rate?:number,end?:number,indexFrom?:number,indexTo?:number,
 * wrong?:number,multiplier?:number}} view */
export function leverageReset({page,start,rate,end,indexFrom,indexTo,wrong,multiplier:m}) {
  const node=panel('fund','第 '+page+' 天基金的计算结果')
  node.dataset.page=String(page)
  node.append(el('strong','leverage-title','第 '+page+' 天怎样算基金剩下的钱'+(m==null?'':m===2?' ，看每天涨跌幅是指数两倍的基金':' ，看每天涨跌幅和指数相反的基金')))
  if (indexFrom!=null&&indexTo!=null) node.append(el('p','leverage-key','指数 '+whole(indexFrom)+' 点 → '+whole(indexTo)+' 点'))
  const ledger=el('div','leverage-fund-rows')
  const opening=cell('这天开始时有多少钱',start==null?'填第一天结束时剩下的钱':usd(start),'own')
  opening.classList.add('leverage-fund-start')
  ledger.append(opening)
  if (rate!=null) {
    const daily=cell('这只基金今天涨跌多少',rate===0?'和今天开始时一样多':percent(rate))
    daily.dataset.tone=tone(rate)
    ledger.append(daily)
  }
  if (end!=null) ledger.append(cell('这天结束时还剩多少钱',usd(end),'own'))
  node.append(ledger)
  if (wrong!=null&&end!=null) node.append(row([['一天一天分别算出来的钱',usd(end),'own'],['把两天合起来乘倍数算出的钱',usd(wrong)],
    ['两种算法的比较',wrong===end?'两个结果碰巧一样':'两个结果不同']]))
  return node
}

/** @param {0|1|2} option */
function guessLong(option) {
  const data=longRow(2,27)
  const node=leverageCompare({price:27,selected:2,rows:[{multiple:2,shares:data.shares,debt:data.debt,
    equity:data.equity,market:data.value}]})
  if (option===0) node.append(row([['每股少 3.00 美元','200 股合计少 600.00 美元']]))
  if (option===1) node.append(row([['只数到','100 股'],['还漏掉',sharesOf(100)]]))
  if (option===2) node.append(row([['整笔市值里还含欠款',usd(data.debt),'debt']]))
  return node
}

/** @param {0|1|2} option */
function guessEntry(option) {
  const exact=newOrder(1800,1900,'cash')
  const cost=option===0?3000:1800
  const borrow=newOrder(cost,1900,'loan')
  const node=option===2?leverageGate({mode:'cash',cash:1900,cost:1800,remaining:exact.rest}):
    leverageGate({mode:'borrow',cash:1900,cost,required:borrow.required,shortfall:borrow.gap})
  if (option===0) node.append(row([['另一张想全额支付的单',usd(1800)]]))
  return node
}

/** @param {0|1|2} option */
function guessMaintain(option) {
  const data=longRow(2,20)
  if (option===1) return leverageMaintain({price:20,rate:25,selected:2,rows:[{multiple:2,shares:data.shares,
    debt:data.debt,equity:data.equity,required:data.required,shortfall:data.gap}]})
  const node=panel('guess-maintain',option===0?'用要求减去自己的净值':'本次只按现值查')
  if (option===0) {
    node.append(row([['要求额',usd(data.required),'requirement'],own(data.equity)]),
      el('strong','leverage-title',money(data.required)+' − '+money(data.equity)+' ＝ '+usd(data.gap)))
  } else {
    const prices=row([['原来买入时的市值',usd(6000)],['这次用的现值',usd(data.value)]])
    prices.classList.add('leverage-now')
    node.append(prices,row([['现值的 25%',usd(data.required),'requirement']]))
  }
  return node
}

/** @param {1|2|3|4|5|6} part @param {0|1|2} option */
export function leverageGuess(part,option) {
  if (part===1) return guessLong(option)
  if (part===2) return guessEntry(option)
  if (part===3) return guessMaintain(option)
  if (part===4) {
    const node=leverageShort({...cover(100),returned:option===2})
    if (option===1) node.append(row([['每股多付',usd(60)],['这一笔要还',sharesOf(10),'debt']]))
    return node
  }
  if (part===5) {
    const {proceeds,total,extra}=openShort()
    const node=leverageMargin({mode:'open',proceeds,required:total,extra,price:50})
    if (option===1) node.append(row([['卖款已经留在账内',usd(proceeds),'debt']]))
    if (option===2) node.append(row([['仍需归还',sharesOf(100),'debt']]))
    return node
  }
  const first=fundPage(0,2,1)
  return option===0?leverageReset({page:2,start:first.end,multiplier:2}):
    leverageReset({page:1,start:first.start,rate:first.rate,end:first.end,indexFrom:option===2?first.from:undefined,
      indexTo:option===2?first.to:undefined,multiplier:2})
}
