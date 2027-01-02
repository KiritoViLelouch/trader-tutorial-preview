import {el} from './dom.js'
import {marketChart} from './market-chart.js'
import {money,whole} from './numbers.js'
import {svg,tone} from './widgets.js'
import {evidence,floatOf,standings,firstVolumeRank} from './candidate-math.js'

/** @typedef {ReturnType<typeof standings>[number]} Standing */
/** @typedef {'tried'|'signed'|'delivered'} OrderStep */
/** @typedef {'close'|'volume'|'rsi'} EvidenceStep */

const simulation='模拟数据 · 走势是编的 · 仅作教学'
const numberOf=id=>id+' 号'
const dateOf=day=>'第 '+day+' 天'
const priceOf=price=>money(price)+' 元'
const sharesOf=shares=>whole(shares)+' 股'
const percent=n=>money(Math.abs(n))+'%'
const movement=n=>n>0?'涨了':n<0?'跌了':'一样'
const compared=n=>n?'累计'+(n>0?'涨':'跌')+' '+percent(n):'和第 0 天一样'

/** @param {string} name @param {string} [label] @param {string} [source] */
function paper(name,label='',source=simulation) {
  const node=el('section','candidate-paper candidate-'+name)
  if (label) node.setAttribute('aria-label',label)
  if (source) node.append(el('p','candidate-source',source))
  return node
}

/** @param {string} label @param {string} value */
function reading(label,value) {
  const item=el('div','candidate-reading')
  item.append(el('span','',label),el('strong','',value))
  return item
}

/** @param {readonly [string,string][]} entries */
function readings(entries) {
  const node=el('div','candidate-readings')
  for (const [label,value] of entries) node.append(reading(label,value))
  return node
}

/** @param {{rows:readonly Standing[],selected?:number|null,onPick?:(id:number)=>void,
 * by?:'rate'|'volume',day:number,chart?:boolean}} view */
export function candidateBoard({rows,selected,onPick,by='rate',day,chart=true}) {
  const node=paper('board',dateOf(day)+'候选名单')
  const board=el('div','candidate-roster')
  const chosen=rows.find(row=>row.id===selected)??(rows.length===1?rows[0]:undefined)
  const byShares=by==='volume'
  if (byShares) board.classList.add('candidate-by-shares')
  const columns=Math.max(1,Math.min(rows.length,byShares?2:5))
  board.style.setProperty('--candidate-columns',String(columns))
  if (onPick) {
    board.setAttribute('role','group')
    board.setAttribute('aria-label','选择编号')
  }
  const axis=by==='volume'?'数字是当天成交的股数。':'百分数是累计涨跌幅。'
  node.append(el('p','candidate-axis','用'+dateOf(day)+'的收盘价和第 0 天的收盘价比。'+axis))
  for (const row of rows) {
    const {id,rate,volume,top}=row
    const cell=onPick?el('button','candidate-name'):el('div','candidate-name')
    cell.dataset.id=String(id)
    if (by==='volume'?firstVolumeRank(volume)===1:top) cell.dataset.leading=''
    if (chosen?.id===id) cell.dataset.selected=''
    const direction=rate===0?'股价没变':'股价'+movement(rate)
    const sign=el('span','candidate-sign',byShares?direction:movement(rate))
    const value=el('span','candidate-total',byShares?'成交 '+sharesOf(volume):percent(rate))
    sign.dataset.tone=tone(rate)
    if (by==='rate') value.dataset.tone=tone(rate)
    cell.append(el('span','candidate-id',numberOf(id)),sign,value)
    if (cell instanceof HTMLButtonElement) {
      cell.type='button'
      cell.dataset.focus='candidate-'+id
      cell.setAttribute('aria-pressed',String(chosen?.id===id))
      const change=byShares?'股价'+compared(rate):compared(rate)
      cell.setAttribute('aria-label',numberOf(id)+'，'+change+'，成交 '+sharesOf(volume))
      cell.onclick=()=>onPick(id)
    }
    board.append(cell)
  }
  node.append(board)
  if (onPick) board.addEventListener('keydown',event=>{
    const buttons=Array.from(board.querySelectorAll('button'))
    const current=buttons.indexOf(/** @type {HTMLButtonElement} */ (event.target))
    if (current<0) return
    const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-columns,ArrowDown:columns}[event.key]
    if (delta==null&&event.key!=='Home'&&event.key!=='End') return
    event.preventDefault()
    const next=event.key==='Home'?0:event.key==='End'?buttons.length-1:current+delta
    buttons[Math.min(buttons.length-1,Math.max(0,next))].focus()
  })
  if (chosen&&chart) {
    const bars=chosen.bars.slice(0,day+1)
    if (bars.length) node.append(marketChart({bars,title:numberOf(chosen.id),
      alt:dateOf(day)+'为止，'+numberOf(chosen.id)+'模拟收盘记录',selected:bars.length-1,
      reads:['close','volume'],volume:false}))
    const spot=el('p','candidate-axis',numberOf(chosen.id)+'，'+(by==='volume'?
      '成交 '+sharesOf(chosen.volume)+'，按成交股数排第 '+firstVolumeRank(chosen.volume):compared(chosen.rate)+'，涨幅第 '+chosen.rank)+'。')
    if (by==='rate') spot.dataset.tone=tone(chosen.rate)
    node.append(spot)
  }
  return node
}

/** @param {{tried:number,signed:number,delivered:number|null,active?:OrderStep,revealed?:number,
 * rates?:{contract:number|null,delivery:number|null}}} view */
export function candidateOrders({tried,signed,delivered,active,rates,revealed=3}) {
  const node=paper('orders','试用、签单和交付')
  const tracks=el('div','candidate-lanes')
  const steps=/** @type {const} */ ([['tried','试用',tried],['signed','已签单',signed],['delivered','已交付',delivered]])
  for (const [i,[key,label,count]] of steps.entries()) {
    const row=el('div','candidate-lane')
    if (key===active) row.dataset.active=''
    const available=i<revealed?count:null
    row.append(reading(label,i>=revealed?'还没选到这一行':available==null?'还不知道后来又有几家收货':whole(available)+' 家'))
    const track=el('span','candidate-track')
    const fill=el('span','candidate-fill')
    fill.style.inlineSize=Math.min(100,100*(available??0)/Math.max(1,tried))+'%'
    track.setAttribute('aria-hidden','true')
    track.append(fill)
    row.append(track)
    tracks.append(row)
  }
  node.append(tracks)
  if (rates&&revealed===3) node.append(readings([
    ['试用以后签了单的比例',rates.contract==null?'无法计算':money(rates.contract)+'%'],
    ['签单以后收到货的比例',rates.delivery==null?'无法计算':money(rates.delivery)+'%']]))
  return node
}

/** @param {{stage:'shares'|'value'|'order',total:number,locked:number,price:number,
 * bids?:number|null,filled?:number|null,left?:number|null}} view */
export function candidateFloat({stage,total,locked,price,bids,filled,left}) {
  const node=paper('float',stage==='order'?'限价卖单':stage==='value'?'流通市值':'流通股数')
  node.dataset.stage=stage
  if (stage==='order') {
    node.append(readings([['卖出限价',priceOf(10)],['本单可卖',sharesOf(300)]]))
    if (bids!=null) node.append(readings([['10.00 元买单',sharesOf(bids)],['9.99 元买单',sharesOf(500)]]))
    if (filled!=null&&left!=null) node.append(readings([['本次成交',sharesOf(filled)],['未成交',sharesOf(left)]]))
    return node
  }
  const capital=floatOf(total,locked,price)
  const slots=el('div','candidate-slots')
  slots.setAttribute('aria-hidden','true')
  const pieces=Math.min(8,Math.max(1,Math.round(total/10000)))
  const lockedPieces=Math.round(pieces*locked/Math.max(1,total))
  slots.style.setProperty('--candidate-columns',String(pieces))
  for (let i=0;i<pieces;i++) {
    const slot=el('span','candidate-slot',i<lockedPieces?'受限':'可交易')
    if (i<lockedPieces) slot.dataset.locked=''
    slots.append(slot)
  }
  if (stage==='shares') {
    node.append(slots,readings([['总股数',sharesOf(total)],['受限',sharesOf(locked)],
      ['能交易',capital.shares==null?'还没看到数据':sharesOf(capital.shares)]]))
  } else {
    node.append(slots,readings([['每股价格',priceOf(price)],['流通市值',capital.value==null?'暂不能算':priceOf(capital.value)]]))
  }
  return node
}

/** @param {{id:number,volume?:number,hide?:''|'price'|'volume',active?:EvidenceStep,
 * data:ReturnType<typeof evidence>}} view */
export function candidateEvidence({id,volume,hide='',active,data}) {
  const node=paper('evidence',numberOf(id)+'的价格和成交股数')
  const quote=standings(0,1).find(row=>row.id===id)
  if (!quote) return node
  const yesterday=quote.bars[0]
  const today=volume??quote.volume
  const material=el('div','candidate-evidence-rows')
  const prices=hide==='price'?readings([['收盘价格','已盖住']]):readings([
    ['前天收盘',priceOf(yesterday.previous)],['昨天收盘',priceOf(yesterday.close)],
    ['今天收盘',today?priceOf(quote.close):'无成交']])
  if (active==='close'||active==='rsi') {
    for (const [i,mark] of Array.from(prices.children).entries()) {
      if (active==='rsi'||hide==='price'||i>0) mark.setAttribute('data-active','')
    }
  }
  material.append(prices)
  if (hide==='volume') {
    const blank=readings([['成交股数','已盖住']])
    if (active==='volume') blank.dataset.active=''
    material.append(blank)
  } else {
    const sizes=el('div','candidate-volume-columns')
    if (active==='volume') sizes.dataset.active=''
    const max=Math.max(1,yesterday.volume,today)
    for (const [label,amount] of /** @type {const} */ ([['昨天成交',yesterday.volume],['今天成交',today]])) {
      const entry=reading(label,sharesOf(amount))
      const stick=el('span','candidate-volume-track')
      const size=el('span','candidate-fill')
      size.style.blockSize=100*amount/max+'%'
      stick.setAttribute('aria-hidden','true')
      stick.append(size)
      entry.prepend(stick)
      sizes.append(entry)
    }
    material.append(sizes)
  }
  node.append(material,readings([
    ['涨停价',data.limit==null?'暂不能算':priceOf(data.limit)],
    ['收在涨停价',data.closed==null?'还没看到数据':data.closed?'是':'否'],
    ['今天成交了昨天的几倍',data.multiple==null?'暂不能算':money(data.multiple)+' 倍'],
    ['两日 RSI',data.rsi==null?'暂不能算':money(data.rsi)]
  ]))
  return node
}

/** @param {{count:number,people?:number|null,inference?:boolean|string}} view */
export function candidateAccounts({count,people,inference}) {
  const node=paper('accounts','模拟报名表','模拟报名表 · 与股票无关')
  const slips=el('div','candidate-account-slips')
  slips.setAttribute('aria-hidden','true')
  const size=people?count/people:1
  for (let i=0;i<count;i++) {
    const slip=el('span','candidate-account',String(i+1))
    if (size>1) slip.dataset.pair=String(Math.floor(i/size)%2)
    slips.append(slip)
  }
  node.append(slips,readings([['报名账号',whole(count)+' 个'],['人数',people==null?'还不知道账号归谁':whole(people)+' 人']]))
  if (typeof inference==='string') node.append(el('p','candidate-account-question',inference))
  if (inference===true) node.append(el('p','candidate-account-question','群里的推断（未核实）：十个账号各代表一个人的意见。'))
  return node
}

/** @param {{lines:readonly {label:string,text:string}[]}} view */
export function candidateRecord({lines}) {
  const node=paper('record','真实监管记录','真实记录')
  for (const {label,text} of lines) node.append(reading(label,text))
  return node
}

/** @param {string} title @param {readonly [string,string][]} entries */
function show(title,entries) {
  const node=paper('guess',title)
  node.append(el('strong','candidate-guess-name',title),readings(entries))
  return node
}

function dayStrip() {
  const node=paper('guess','只揭开第一天')
  const strip=el('div','candidate-dates')
  for (let day=1;day<=5;day++) {
    const stamp=reading(dateOf(day),day===1?'已收盘':'未揭开')
    stamp.dataset[day===1?'today':'covered']=''
    strip.append(stamp)
  }
  node.append(strip)
  return node
}

/** @param {OrderStep} active */
function guessOrders(active) {
  const node=paper('guess','试用、签单、交付')
  const milestones=el('div','candidate-milestones')
  for (const [key,label,count] of /** @type {const} */ ([['tried','试用',100],['signed','已签单',8],['delivered','已交付',3]])) {
    const step=reading(label,count+' 家')
    if (key===active) step.dataset.active=''
    milestones.append(step)
  }
  node.append(milestones)
  return node
}

/** @param {boolean} enlarged */
function winnerSketch(enlarged) {
  const node=paper('winner','事后只剩一张赢家图')
  const figure=svg('svg',{viewBox:'0 0 240 56',preserveAspectRatio:'none','aria-hidden':'true'})
  if (enlarged) figure.setAttribute('data-enlarged','')
  figure.append(svg('polyline',{points:'15,45 60,32 106,35 153,24 217,12'}))
  node.append(el('strong','candidate-guess-name','只剩 1 张走势图 · 示意'),figure)
  return node
}

/** 大纲选项采用 A、B、C 的原顺序。图里只用题面和已经揭开的数据。
 * @param {1|2|3|4|5|6} part @param {0|1|2} option */
export function candidateGuess(part,option) {
  if (part===1) {
    if (option===0) return dayStrip()
    const rows=standings(0,1)
    const chart=candidateBoard({rows,selected:option===1?1:undefined,day:1,chart:false})
    if (option===1) chart.append(readings([['1 号收盘',priceOf(rows[0].close)],['今天涨停价',priceOf(evidence(1).limit)]]))
    else chart.append(el('p','candidate-axis','8、9、10 号都跌了。'))
    return chart
  }
  if (part===2) {
    const active=/** @type {const} */ (['delivered','tried','signed'])[option]
    return guessOrders(active)
  }
  if (part===3) {
    const board=candidateFloat({stage:'shares',total:50000,locked:30000,price:10})
    board.dataset.guess=['available','total','order'][option]
    if (option===2) board.append(readings([['股本之外 · 买方此刻肯接','100 股']]))
    return board
  }
  if (part===4) {
    const active=/** @type {const} */ (['close','volume','rsi'])[option]
    const board=candidateEvidence({id:1,hide:'price',active,data:evidence(1,undefined,'price')})
    if (option!==1) board.append(el('p','candidate-axis',option===0?'昨天收盘：未给':'两日涨跌额：未给'))
    return board
  }
  if (part===5) {
    if (option===0) return candidateAccounts({count:10,inference:'这些账号分别属于谁？'})
    if (option===1) return show('还缺能核对的出处',[['账号','10 个'],['处罚文书','未提供']])
    return show('账号数先留在原处',[['账号','10 个'],['独立决策人数','未知'],['购买动机','未知']])
  }
  if (option===0) {
    const board=candidateBoard({rows:standings(0,1),day:1,chart:false})
    board.classList.add('candidate-restore')
    return board
  }
  const node=winnerSketch(option===1)
  if (option===2) {
    const calendar=el('div','candidate-dates')
    for (let day=6;day<=10;day++) calendar.append(reading(dateOf(day),'后来'))
    node.append(calendar)
  }
  return node
}
