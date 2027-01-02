import {el} from './dom.js'
import {marketChart} from './market-chart.js'
import {money,whole} from './numbers.js'

/** @typedef {{label:string,value:string,kind?:'own'|'debt'|'requirement'}} Field */
/** @typedef {{label:string,shares?:number,equity?:number,debt?:number,cash?:number,sale?:number,status?:string}} Position */

const yuan=n=>money(n,Number.isInteger(n)?0:2)+' 元'
const shares=n=>whole(n)+' 股'
const pct=n=>money(n,Number.isInteger(n)?0:2)+'%'
const signed=n=>money(n,Number.isInteger(n)?0:2,true)+' 元'

function panel(label) {
  const node=el('section','leverage-paper credit-panel')
  node.setAttribute('aria-label',label)
  return node
}

/** @param {Field} field */
function cell({label,value,kind}) {
  const node=el('div','leverage-cell credit-cell')
  if (kind) node.dataset.kind=kind
  node.append(el('span','leverage-key',label),el('strong','',value))
  return node
}

/** @param {readonly Field[]} fields */
function facts(fields) {
  const line=el('div','leverage-values credit-facts')
  line.append(...fields.map(cell))
  return line
}

/** @param {number} amount @param {string} [label] @returns {Field} */
function equityField(amount,label) {
  return {label:label??(amount<0?'还欠券商':'自己的钱还剩'),value:yuan(label?amount:Math.abs(amount)),kind:amount<0?'debt':'own'}
}

/** 使用 U9 的实心、虚线和点线。比例只决定每段长度。 */
function split(own,debt,scale,market) {
  const node=el('div','leverage-split credit-split')
  node.setAttribute('aria-hidden','true')
  if (market!==undefined) {
    node.dataset.market='true'
    node.style.setProperty('--credit-market',market/scale*100+'%')
  }
  for (const [kind,amount] of /** @type {const} */ ([['own',own],['debt',debt]])) {
    if (!(amount>0)) continue
    const part=el('span','leverage-segment')
    part.dataset.kind=kind
    part.style.inlineSize=amount/scale*100+'%'
    node.append(part)
  }
  return node
}

/** @param {{title?:string,fields?:readonly Field[],note?:string}} view */
export function creditFacts({title,fields=[],note}) {
  const node=panel(title??'目前已核对的资料')
  if (title) node.append(el('strong','leverage-title',title))
  if (fields.length) node.append(facts(fields))
  if (note) node.append(el('p','leverage-note',note))
  return node
}

/** @param {{price?:number,shares?:number,market?:number,debt?:number,equity?:number,cash?:number,outside?:number,change?:number,own?:number,scale?:number}} view */
export function creditBalance({price,shares:held,market,debt,equity,cash,outside,change,own,scale}) {
  const node=panel('从账户价值里扣掉欠款')
  const ownAmount=Math.max(0,equity??own??0)
  if (market!==undefined||own!==undefined||debt!==undefined||equity!==undefined) {
    const fixed=scale??Math.max(10000,ownAmount+(debt??0),market??0)
    node.append(split(ownAmount,debt??0,fixed,market))
  }
  /** @type {Field[]} */
  const readings=[]
  if (price!==undefined) readings.push({label:'每股现价',value:yuan(price)})
  if (held!==undefined) readings.push({label:'账户持股',value:shares(held)})
  if (market!==undefined) readings.push({label:'持股市值',value:yuan(market)})
  if (cash!==undefined) readings.push({label:'账户现金',value:yuan(cash),kind:'own'})
  if (debt!==undefined) readings.push({label:'欠券商',value:yuan(debt),kind:'debt'})
  if (own!==undefined&&equity===undefined) readings.push({label:'起初自己的钱',value:yuan(own),kind:'own'})
  if (equity!==undefined) readings.push(equityField(equity))
  if (outside!==undefined) readings.push({label:'账户外现金',value:yuan(outside),kind:'own'})
  if (change!==undefined) readings.push({label:'自己的钱跟最初比',value:money(change,Number.isInteger(change)?0:2,true)+'%'})
  if (readings.length) node.append(facts(readings))
  return node
}

/** @param {{values:readonly (number|null)[],label?:string,unit?:string,floor?:number}} view */
export function creditDays({values,label='逐日看证券类资产',unit='万元',floor}) {
  const node=panel(label)
  node.append(el('strong','leverage-title',label))
  for (let i=0;i<values.length;i+=10) {
    const strip=el('ol','credit-days')
    for (const [offset,value] of values.slice(i,i+10).entries()) {
      const row=el('li','',value==null?'—':money(value,Number.isInteger(value)?0:2))
      row.setAttribute('aria-label','第 '+whole(i+offset+1)+' 天，'+(value==null?'待查':money(value,Number.isInteger(value)?0:2)+' '+unit))
      if (value!=null&&floor!==undefined&&value<floor) row.dataset.below='true'
      strip.append(row)
    }
    node.append(strip)
  }
  node.append(el('p','leverage-key','单位 '+unit+(values.some(value=>value==null)?' · 横线表示待查':'')))
  return node
}

/** @param {number|null} ratio @param {number} [floor] @param {number} [target] */
function collateralRuler(ratio,floor,target) {
  const node=el('div','credit-ruler')
  const values=[ratio,floor,target].filter(value=>value!=null)
  const min=Math.min(115,...values)-5
  const max=Math.max(175,...values)+5
  const rail=el('div','credit-ruler-track')
  rail.setAttribute('aria-hidden','true')
  /** @type {Field[]} */
  const fields=[]
  for (const [value,label,kind] of /** @type {const} */ ([
    [floor,'低于这条线才通知','floor'],[target,'收到通知后补到','target'],[ratio,'当前比例','ratio']
  ])) {
    if (value==null) continue
    const tag=el('span','credit-ruler-mark')
    tag.dataset.line=kind
    tag.style.insetInlineStart=((value-min)/(max-min)*100)+'%'
    rail.append(tag)
    fields.push({label,value:pct(value),kind:kind==='ratio'?undefined:'requirement'})
  }
  node.append(rail,facts(fields))
  return node
}

/** @param {{ratio?:number|null,floor?:number,target?:number,notified?:boolean,assets?:number,debt?:number,interest?:number,funding?:number,shortfall?:number,deadline?:string,fields?:readonly Field[]}} view */
export function creditCollateral({ratio,floor,target,notified=false,assets,debt,interest,funding,shortfall,deadline,fields=[]}) {
  const node=panel('先看低于多少会收到通知，再看收到通知后要补到多少')
  /** @type {Field[]} */
  const amounts=[]
  if (assets!==undefined) amounts.push({label:'能抵的总额',value:yuan(assets),'kind':'own'})
  if (debt!==undefined) amounts.push({label:'要还的总额',value:yuan(debt),'kind':'debt'})
  if (interest!==undefined) amounts.push({label:'其中利息',value:yuan(interest),'kind':'debt'})
  if (amounts.length) node.append(facts(amounts))
  const revealedTarget=notified?target:undefined
  if (ratio!=null||floor!==undefined||revealedTarget!==undefined) node.append(collateralRuler(ratio??null,floor,revealedTarget))
  if (ratio===null) node.append(el('p','leverage-key','没有欠款，不用算比例'))
  /** @type {Field[]} */
  const notice=[]
  if (notified&&funding!==undefined) notice.push({label:'已补现金',value:yuan(funding),kind:'own'})
  if (notified&&shortfall!==undefined) notice.push({label:'离目标还差',value:yuan(shortfall),kind:'requirement'})
  if (notified&&deadline) notice.push({label:'截止时间',value:deadline})
  if (notice.length) node.append(facts(notice))
  if (fields.length) node.append(facts(fields))
  return node
}

/** @param {Position} position */
function positionCard(position) {
  const node=el('div','leverage-position credit-position')
  node.append(el('strong','',position.label))
  if (position.equity!==undefined) {
    const label=position.sale===undefined?undefined:position.equity>=0?'卖完还款，现金剩':undefined
    node.append(cell(equityField(position.equity,label)))
  }
  if (position.sale!==undefined) node.dataset.sold='true'
  if (position.status) node.append(el('span','leverage-status',position.status))
  return node
}

/** @param {{prices?:readonly number[],start?:number,rows?:readonly Position[],selected?:number,price?:number}} view */
export function creditRun({prices=[],start=0,rows=[],selected,price}) {
  const node=panel('按到今天为止的股价，看看三个账户各剩多少钱')
  if (prices.length) {
    const offset=Math.max(0,prices.length-12)
    const shown=prices.slice(offset)
    const bars=shown.map((value,index)=>({label:'第 '+whole(start+offset+index)+' 天',open:value,high:value,low:value,close:value,
      previous:prices[offset+index-1]??value}))
    const graph=marketChart({bars,volume:false,title:'到今天为止的日线',reads:['close'],
      alt:bars.map(day=>day.label+' '+yuan(day.close)).join('；')})
    graph.classList.add('screen-chart','credit-chart')
    node.append(graph)
  } else if (price!==undefined) node.append(el('strong','leverage-title','目前每股 '+yuan(price)))
  if (rows.length) {
    const balances=el('div','leverage-positions credit-positions')
    for (const [index,row] of rows.entries()) {
      const account=positionCard(row)
      if (index===selected) account.dataset.selected='true'
      balances.append(account)
    }
    node.append(balances)
  }
  const active=rows[selected]
  if (active) {
    /** @type {Field[]} */
    const detail=[]
    if (active.shares!==undefined) detail.push({label:'还持有',value:shares(active.shares)})
    if (active.debt!==undefined) detail.push({label:'还欠券商',value:yuan(active.debt),kind:'debt'})
    if (active.sale!==undefined) detail.push({label:'每股实际卖了多少钱',value:yuan(active.sale)})
    if (active.cash!==undefined) detail.push({label:'账户现金',value:yuan(active.cash),kind:'own'})
    if (detail.length) node.append(facts(detail))
  }
  return node
}

/** @param {{shares?:number,price?:number,proceeds?:number,cost?:number,fee?:number,net?:number,returned?:boolean,missing?:boolean,fields?:readonly Field[]}} view */
export function creditBorrow({shares:owed,price,proceeds,cost,fee,net,returned=false,missing=false,fields=[]}) {
  const node=panel('卖掉借来的股以后仍按股数归还')
  /** @type {Field[]} */
  const readings=[]
  if (owed!==undefined) {
    const count=returned?0:owed
    const pile=el('div','leverage-owed-shares')
    pile.setAttribute('aria-hidden','true')
    for (let i=0;i<Math.min(10,Math.ceil(count/10));i++) pile.append(el('span','leverage-owed-slot'))
    if (count>0) node.append(pile)
    readings.push({label:returned?'还完以后还欠':'仍欠出借方',value:shares(count),kind:'debt'})
  }
  if (price!==undefined) readings.push({label:'每股报价',value:yuan(price)})
  if (proceeds!==undefined) readings.push({label:'卖了这些钱，用途有限制',value:yuan(proceeds),kind:'debt'})
  if (cost!==undefined) readings.push({label:returned?'买回来花了多少钱':'按这个价买回所需',value:yuan(cost),kind:'requirement'})
  if (returned&&fee!==undefined) readings.push({label:'借股费用',value:yuan(fee)})
  if (returned&&net!==undefined) readings.push({label:'自己的钱最后变了多少',value:signed(net),kind:'own'})
  if (readings.length||fields.length) node.append(facts([...readings,...fields]))
  if (missing) node.append(el('p','leverage-note','还没买到股票还给对方，欠的股数就没变。'))
  return node
}

/** @param {{name:string,venue:string,account?:string,fields?:readonly Field[],note?:string}} view */
export function creditContract({name,venue,account,fields=[],note}) {
  const node=panel('分别核对品种和交易场所')
  node.append(facts([{label:'品种',value:name},{label:'交易场所',value:venue}]))
  if (account) node.append(el('p','leverage-note','这一步要查的是'+account))
  if (fields.length) node.append(facts(fields))
  if (note) node.append(el('p','leverage-key',note))
  return node
}

function guessBalance(option) {
  if (option===1) return creditFacts({fields:[{label:'自己的钱买入',value:'400 股',kind:'own'},
    {label:'借来的钱也买入',value:'400 股',kind:'debt'}]})
  if (option===0) return creditBalance({market:7200,debt:4000,scale:9000})
  return creditBalance({equity:3200,debt:4000,scale:9000})
}

function guessEligibility(option) {
  if (option===0) return creditDays({values:[...Array(19).fill(null),50],label:'要核最近二十个交易日'})
  if (option===1) return creditDays({values:[...Array(19).fill(49),50],label:'只看最后一天会漏掉前十九天',floor:50})
  return creditFacts({fields:[{label:'交易所名单',value:'①、②'},{label:'券商的当日名单',value:'只有 ②'}]})
}

function guessRatio(option) {
  if (option===0) return creditFacts({fields:[{label:'资产保持',value:'6,000 元',kind:'own'},{label:'4 元利息记在',value:'要还的总额',kind:'debt'}]})
  if (option===1) return creditFacts({fields:[{label:'能抵的金额',value:'6,000 元',kind:'own'},{label:'应还从 4,000 变成',value:'4,004 元',kind:'debt'}]})
  return creditFacts({fields:[{label:'算利息前',value:'150.00%'},{label:'把利息算在欠款后',value:'149.85%'}]})
}

function guessNotice(option) {
  if (option===0) return creditFacts({fields:[{label:'通知',value:'已收到'},{label:'成交回单',value:'还空着'}]})
  if (option===1) return creditFacts({fields:[{label:'看到通知后',value:'先核补足期限'},{label:'是否等得到回升',value:'还不知道'}]})
  return creditFacts({fields:[{label:'今天',value:'收到通知'},{label:'合同期限后',value:'再核卖单和成交回单'}]})
}

function guessBorrow(option) {
  if (option===0) return creditBorrow({shares:100,price:11,cost:1100})
  if (option===1) return creditFacts({fields:[{label:'原来卖出',value:'每股 10 元'},{label:'今天要还的',value:'仍是 100 股',kind:'debt'}]})
  return creditFacts({fields:[{label:'比原卖款多花',value:'100 元'},{label:'全部要付',value:'1,100 元',kind:'requirement'}]})
}

function guessContract(option) {
  if (option===0) return creditFacts({fields:[{label:'想查的品种末尾',value:'股指期权'},{label:'另一张的末尾',value:'ETF 期权'}]})
  if (option===1) return creditContract({name:'沪深 300 股指期权',venue:'中国金融期货交易所'})
  return creditFacts({fields:[{label:'融资业务',value:'另一个申请'},{label:'期权交易权限',value:'待查'}]})
}

const guesses=[guessBalance,guessEligibility,guessRatio,guessNotice,guessBorrow,guessContract]

/** @param {number} part @param {number} option 大纲原顺序 A、B、C。 */
export function creditGuess(part,option) {
  const node=el('div','credit-guess')
  node.append(guesses[part-1](option))
  return node
}
