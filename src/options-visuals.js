import {el} from './dom.js'
import {money,whole} from './numbers.js'
import {tone} from './widgets.js'

/** @typedef {'call'|'put'} Side */
/** @typedef {{label:string,value:string,delta?:number}} Field */
/** @typedef {{title:string,fields:readonly Field[],note?:string}} Slip */

const usd=n=>money(n,Number.isInteger(n)?0:2)+' 美元'
const quote=n=>money(n)+' 美元'
const signed=n=>money(n,Number.isInteger(n)?0:2,true)+' 美元'
const shares=n=>whole(n)+' 股'
/** @param {string} label @param {string} value @param {number} [delta] @returns {Field} */
const read=(label,value,delta)=>({label,value,delta})

function panel(kind,label) {
  const node=el('section','screen-panel opt-panel opt-'+kind)
  node.setAttribute('aria-label',label)
  return node
}

/** @param {Field} field */
function cell({label,value,delta}) {
  const node=el('div','screen-cell opt-cell')
  const shownSign=/^([+−-])\s*\d/.exec(value.trim())?.[1]
  const movement=delta??(shownSign==='+'?1:shownSign?-1:0)
  if (movement) node.dataset.tone=tone(movement)
  node.append(el('span','screen-key',label),el('strong','',value))
  return node
}

/** @param {readonly Field[]} fields */
function facts(fields) {
  const row=el('div','screen-facts opt-facts')
  row.append(...fields.map(cell))
  return row
}

/** @param {Slip} view */
export function optionsSlip({title,fields,note}) {
  const node=panel('slip',title)
  node.append(el('strong','opt-slip-title',title))
  if (fields.length) node.append(facts(fields))
  if (note) node.append(el('p','screen-key',note))
  return node
}

/** @param {{left:Slip,right?:Slip,delta?:number,note?:string}} view */
export function optionsCompare({left,right,delta,note}) {
  const node=panel('compare','把两笔记录放在一起比')
  const pair=el('div','grid-pair opt-pair')
  pair.append(optionsSlip(left))
  if (right) pair.append(optionsSlip(right))
  node.append(pair)
  if (delta!==undefined) node.append(facts([read('两笔钱抵掉以后还剩多少',signed(delta),delta)]))
  if (note) node.append(el('p','screen-key',note))
  return node
}

/** @param {{quote?:number,expanded?:boolean,shares?:number,total?:number,right?:Side,strike?:number,spot?:number,animate?:boolean}} view */
export function optionsContract({quote:price,expanded=false,shares:unit=100,total,right,strike,spot,animate=false}) {
  const node=panel('contract','比较每股的报价和买一整张要付的钱')
  /** @type {Field[]} */
  const fields=[]
  if (price!==undefined) fields.push(read('期权每股收多少钱',quote(price)))
  if (strike!==undefined) fields.push(read(right==='put'?'你可以用这个每股价格卖':'你可以用这个每股价格买',quote(strike)))
  if (spot!==undefined) fields.push(read('股票目前每股多少钱',quote(spot)))
  if (fields.length) node.append(facts(fields))
  if (expanded) {
    const grid=el('div','opt-share-grid')
    grid.setAttribute('aria-hidden','true')
    if (animate) grid.dataset.animate='true'
    for (let i=0;i<Math.min(100,unit);i++) {
      const tile=el('span','opt-share-cell')
      tile.style.setProperty('--opt-tile',String(i))
      grid.append(tile)
    }
    node.append(el('p','screen-key','每格是 1 股，一张期权管 '+shares(unit)),grid)
    if (total!==undefined) node.append(facts([read('买一整张期权先付多少钱',usd(total))]))
  }
  return node
}

/** @param {{give:string,receive:string,label?:string,note?:string}} view */
export function optionsDelivery({give,receive,label='按说好的价格买卖股票',note}) {
  const node=panel('delivery',label)
  node.append(el('strong','',label))
  const lane=el('div','opt-delivery-lanes')
  for (const [direction,name,text] of /** @type {const} */ ([['out','我要拿出',give],['in','我会收到',receive]])) {
    const item=cell(read(name,text))
    item.dataset.direction=direction
    const arrow=el('span','opt-direction')
    arrow.setAttribute('aria-hidden','true')
    item.append(arrow)
    lane.append(item)
  }
  node.append(lane)
  if (note) node.append(el('p','screen-key',note))
  return node
}

/** @param {{strike:number,breakEven?:number,spot:number,value?:number,premium?:number,net?:number,right?:Side}} view */
export function optionsPayoff({strike,breakEven,spot,value,premium,net,right}) {
  const name=right==='put'?'看跌':right==='call'?'看涨':'到期合约'
  const node=panel('payoff',name+'到期时值多少，股价到哪儿正好回本')
  const thresholds=[strike,breakEven??strike,spot]
  const min=Math.min(...thresholds)-.5
  const max=Math.max(...thresholds)+.5
  const rail=el('div','opt-price-rail')
  rail.setAttribute('aria-hidden','true')
  const ticks=/** @type {const} */ ([['strike',strike,'说好的买卖价格'],['even',breakEven,'刚好回本时的股价'],['spot',spot,'股票收盘价']])
  const labels=el('div','screen-facts opt-price-labels')
  for (const [kind,price,label] of ticks) {
    if (price===undefined) continue
    const marker=el('span','opt-price-marker')
    marker.dataset.mark=kind
    marker.style.insetInlineStart=(7+(price-min)/(max-min)*86)+'%'
    rail.append(marker)
    const reading=cell(read(label,quote(price)))
    reading.dataset.mark=kind
    labels.append(reading)
  }
  node.append(rail,labels)
  /** @type {Field[]} */
  const account=[]
  if (value!==undefined) account.push(read('到期时整张期权值多少',usd(value)))
  if (premium!==undefined) account.push(read('买期权时先付的钱',usd(premium)))
  if (net!==undefined) account.push(read('这张期权一共赚了或亏了多少',signed(net),net))
  if (account.length) node.append(facts(account))
  return node
}

/** @param {{days?:number,intrinsic?:number,time?:number,total?:number,previous?:number,maximum?:number,unit?:'每股'|'整张'}} view */
export function optionsValue({days,intrinsic,time,total,previous,maximum,unit='整张'}) {
  const node=panel('value','看期权现在能省多少钱，以及还能等这件事值多少钱')
  /** @type {Field[]} */
  const summary=[]
  if (days!==undefined) summary.push(read('离到期还有多久',whole(days)+' 天'))
  if (previous!==undefined) summary.push(read('上一次的价格，按'+unit+'算',usd(previous)))
  if (total!==undefined) summary.push(read('现在的价格，按'+unit+'算',usd(total)))
  if (summary.length) node.append(facts(summary))
  if (intrinsic!==undefined&&time!==undefined) {
    const scale=Math.max(maximum??0,total??0,intrinsic+time,previous??0,1)
    const bar=el('div','opt-value-bar')
    bar.setAttribute('aria-hidden','true')
    const legend=el('div','screen-facts opt-value-labels')
    for (const [kind,value,label] of /** @type {const} */ ([['intrinsic',intrinsic,'现在就用能省的钱，叫内在价值'],['time',time,'为了还能等，你多付的这部分叫时间价值']])) {
      const part=el('span','opt-value-part')
      part.dataset.kind=kind
      part.style.inlineSize=(value/scale*100)+'%'
      if (value) bar.append(part)
      const reading=cell(read(label,usd(value)))
      reading.dataset.kind=kind
      legend.append(reading)
    }
    node.append(bar,legend)
  }
  return node
}

/** @param {{spot?:number,strike?:number,difference?:number,due?:number,cash?:number,shortfall?:number,shareDue?:number,owned?:number,shortShares?:number,status?:string,fields?:readonly Field[]}} view */
export function optionsExercise({spot,strike,difference,due,cash,shortfall,shareDue,owned,shortShares,status,fields=[]}) {
  const node=panel('exercise','先看每股差多少，再看整张要交多少')
  if (status) node.append(el('strong','opt-slip-title',status))
  /** @type {Field[]} */
  const core=[]
  if (difference!==undefined) core.push(read('按说好的价格买卖，每股划算多少',quote(difference)))
  if (due!==undefined) core.push(read('真用掉期权，要付多少钱买股票',usd(due)))
  if (shareDue!==undefined) core.push(read('真用掉期权，要交多少股',shares(shareDue)))
  if (core.length) {
    const row=facts(core)
    row.classList.add('opt-exercise-core')
    node.append(row)
  }
  /** @type {Field[]} */
  const account=[]
  if (spot!==undefined) account.push(read('股票收盘价',quote(spot)))
  if (strike!==undefined) account.push(read('说好买卖的每股价格',quote(strike)))
  if (cash!==undefined) account.push(read('手里能拿出来的钱',usd(cash)))
  if (shortfall!==undefined) account.push(read('账户里的钱还差多少',usd(shortfall)))
  if (owned!==undefined) account.push(read('手里现在能交的股数',shares(owned)))
  if (shortShares!==undefined) account.push(read('手里的股票还差几股',shares(shortShares)))
  if (account.length||fields.length) node.append(facts([...account,...fields]))
  return node
}

function guessLamp(option) {
  if (option===2) return optionsSlip({title:'已经付过的留价费',fields:[read('今天付了','3 美元'),read('约定','不能退')]})
  const offer=option===0?30:25
  return optionsCompare({left:{title:'先留价',fields:[read('已付','3 美元')]},right:{title:option===0?'按约定买':'按货架价买',
    fields:[read('这次再付',usd(offer)),read('共付',usd(offer+3))]}})
}

function guessContract(option) {
  if (option===0) return optionsContract({quote:1.50,expanded:true,animate:true})
  if (option===1) return optionsCompare({left:{title:'今天付的',fields:[read('权利金','150 美元')]},
    right:{title:'行权时的交接',fields:[read('交 100 股才收','5,000 美元')]}})
  return optionsContract({quote:1.50,expanded:true,total:150,animate:true})
}

function guessPayoff(option) {
  if (option===0) return optionsPayoff({strike:50,spot:51,value:100,premium:150,net:-50,right:'call'})
  if (option===1) return optionsSlip({title:'再看看已付的一张票',fields:[read('到期能省','100 美元'),read('还要减掉','150 美元')]})
  return optionsPayoff({strike:50,spot:51,value:100,right:'call'})
}

function guessTime(option) {
  if (option===0) return optionsCompare({left:{title:'原来',fields:[read('还能等','30 天')]},right:{title:'后来',fields:[read('还能等','29 天')]}})
  if (option===1) return optionsValue({days:29,intrinsic:0,time:169,total:169,previous:172,maximum:172})
  return optionsSlip({title:'还没到最后一天',fields:[read('仍能等','29 天'),read('整张报价','169 美元')]})
}

function guessNews(option) {
  if (option===0) return optionsCompare({left:{title:'股票',fields:[read('每股变化','+1 美元',1)]},
    right:{title:'手里的一张合约',fields:[read('并未买入','100 股股票')]}})
  if (option===1) return optionsSlip({title:'要比较两张票',fields:[read('原来已付','248 美元'),read('现在能卖','138 美元')]})
  return optionsCompare({left:{title:'公告前买入',fields:[read('付出','248 美元')]},
    right:{title:'公告后卖回',fields:[read('收到','138 美元')]},delta:-110})
}

function guessWriter(option) {
  if (option===0) return optionsCompare({left:{title:'没有股票，先补齐',fields:[read('付给市场','7,000 美元')]},
    right:{title:'再按约交股',fields:[read('交 100 股，收到','5,000 美元'),read('先收的权利金','150 美元')]},delta:-1850})
  if (option===1) return optionsSlip({title:'交货通知还在',fields:[read('先收到','150 美元'),read('仍要按约交','100 股')]})
  return optionsCompare({left:{title:'股价到 70',fields:[read('要付的补股钱','7,000 美元')]},
    right:{title:'股价到 80',fields:[read('要付的补股钱','8,000 美元')]}})
}

function guessExercise(option) {
  if (option===0) return optionsExercise({spot:50.01,strike:50,difference:.01,status:'收盘已经超过行权价'})
  if (option===1) return optionsExercise({difference:.01,due:5000,cash:600,shortfall:4400})
  return optionsDelivery({label:'股票合约的交付',give:'5,000 美元',receive:'100 股',note:'整张 1 美元是折算差价。'})
}

const guesses=[guessLamp,guessContract,guessPayoff,guessTime,guessNews,guessWriter,guessExercise]

/** @param {number} part @param {number} option 大纲原顺序 A、B、C。 */
export function optionsGuess(part,option) {
  const node=el('div','screen-panel opt-guess')
  node.append(guesses[part-1](option))
  return node
}
