import {el} from './dom.js'
import {money} from './numbers.js'

/** @typedef {{label:string,value?:string|null,mark?:boolean}} Reading */
/** @typedef {'known'|'pending'|'skipped'|'break'|'current'} DayState */
/** @typedef {{label:string,value?:string|null,state?:DayState}} Day */
/** @typedef {{title:string,rows:readonly Reading[]}} DocumentView */
/** @typedef {{limited:number,free:number,total?:number}} ShareRow */
/** @typedef {{kind?:'unlock'|'issue',before:ShareRow,after?:ShareRow,moved?:number,
 * details?:readonly Reading[]}} ShareSimulation */
/** @typedef {{title?:string,fields?:readonly Reading[]}} ShareRecord */

const shareText = (/** @type {number} */ value) => money(value,Number.isInteger(value)?0:2)+' 万股'

/** @param {string} name */
function panel(name) {
  return el('div','notices-panel notices-'+name)
}

/** @param {Reading} view */
function field({label,value,mark=false}) {
  const node=el('div','notices-field')
  const name=el('dt','notices-label',label)
  const info=el('dd','notices-value')
  if (value!=null&&value!=='') info.textContent=value
  else {
    const blank=el('span','notices-blank')
    blank.setAttribute('aria-hidden','true')
    info.append(blank,el('span','sr-only','尚未填写'))
    node.dataset.blank=''
  }
  node.toggleAttribute('data-mark',mark)
  node.append(name,info)
  return node
}

/** @param {readonly Reading[]} rows @param {boolean} [inline] */
function readings(rows,inline=false) {
  const list=el('dl',inline?'notices-fields notices-fields-inline':'notices-fields')
  list.append(...rows.map(field))
  return list
}

/** @param {string} title @param {readonly Reading[]} rows @param {string} [className] */
function paper(title,rows,className='') {
  const node=el('div','notices-paper '+className)
  node.append(el('strong','notices-paper-title',title))
  if (rows.length) node.append(readings(rows))
  return node
}

const dayState={known:'',pending:'等收盘',skipped:'全天停牌 · 跳过',break:'连续记录在此断开',current:''}

/** @param {Day} view @param {boolean} [showStatus] */
function day({label,value,state='known'},showStatus=true) {
  const node=el('li','notices-day')
  node.dataset.state=state
  node.append(el('strong','notices-day-label',label))
  if (state!=='skipped'&&value!=null&&value!=='') node.append(el('span','notices-day-value',value))
  else if (state==='pending'||state==='skipped') {
    const blank=el('span','notices-day-gap')
    blank.setAttribute('aria-hidden','true')
    node.append(blank)
  }
  if (showStatus&&dayState[state]) node.append(el('span','notices-day-state',dayState[state]))
  return node
}

/** @param {readonly Day[]} days @param {string} className @param {boolean} [showStatus] */
function dayList(days,className,showStatus) {
  const list=el('ol','notices-days '+className)
  list.setAttribute('role','list')
  list.append(...days.map(item=>day(item,showStatus)))
  return list
}

/** @param {{days?:readonly Day[],notice?:DocumentView,receipt?:readonly Reading[]}} view
 * 仅显示传入的公告与回单。公告消失时不留其内容或占位。 */
export function noticesTrading({days=[],notice,receipt}) {
  const node=panel('trading')
  if (days.length) node.append(dayList(days,'notices-timeline',false))
  if (notice) node.append(paper(notice.title,notice.rows,'notices-paper-notice'))
  if (receipt?.length) node.append(paper('股票和卖款的记录',receipt,'notices-paper-receipt'))
  return node
}

/** @param {{document?:DocumentView,rows?:readonly Reading[],conditions?:readonly Reading[],
 * symbol?:{name:string,prefix?:string}}} view
 * rows、conditions 只传已经打开的行。mark 只表示外层选出的证据。 */
export function noticesWarning({document,rows,conditions,symbol}) {
  const node=panel('warning')
  if (document) node.append(paper(document.title,document.rows,'notices-paper-notice'))
  if (rows?.length) node.append(readings(rows))
  if (conditions?.length) {
    const checklist=readings(conditions)
    checklist.classList.add('notices-conditions')
    node.append(checklist)
  }
  if (symbol) {
    const band=el('div','notices-symbol')
    band.append(el('span','notices-label','生效后的简称'))
    if (symbol.prefix) band.append(el('strong','notices-prefix',symbol.prefix))
    band.append(el('strong','',symbol.name))
    node.append(band)
  }
  return node
}

/** @param {{stack?:string,history?:readonly Day[],latest:readonly Day[],count?:string,caption?:string}} view
 * history 只接收当前展开的一页。停牌格画空，报读是否跳过；不把停牌当作零价。 */
export function noticesCalendar({stack,history,latest,count,caption}) {
  const node=panel('calendar')
  if (stack||count) {
    const header=el('div','notices-calendar-head')
    if (stack) header.append(el('span','notices-stack',stack))
    if (count) header.append(el('strong','notices-count',count))
    node.append(header)
  }
  if (history?.length) node.append(dayList(history,'notices-history',false))
  if (latest.length) node.append(dayList(latest,'notices-latest'))
  if (caption) node.append(el('p','notices-note',caption))
  return node
}

/** @param {ShareRow} row */
function shareWidth(row) {
  // 数值比例只用于画图，展示的总数来自外层核算。
  return row.free+row.limited
}

/** @param {HTMLElement} parent @param {string} kind @param {number} amount @param {number} scale */
function sharePiece(parent,kind,amount,scale) {
  if (amount<=0) return
  const part=el('span','notices-share-piece')
  part.dataset.kind=kind
  part.style.inlineSize=100*amount/scale+'%'
  parent.append(part)
}

/** @param {string} name @param {ShareRow} row @param {number} scale
 * @param {number} [issued] @param {number} [released] */
function shareLine(name,row,scale,issued=0,released=0) {
  const group=el('div','notices-share-row')
  const caption=el('div','notices-share-head')
  caption.append(el('strong','',name))
  if (row.total!=null) caption.append(el('span','notices-share-total','共 '+shareText(row.total)))
  const rail=el('div','notices-share-rail')
  rail.setAttribute('aria-hidden','true')
  sharePiece(rail,'free',row.free-released,scale)
  sharePiece(rail,'released',released,scale)
  sharePiece(rail,'limited',row.limited-issued,scale)
  sharePiece(rail,'issued',issued,scale)
  group.append(caption,rail,readings([
    {label:'无限售条件',value:shareText(row.free)},
    {label:'受限',value:shareText(row.limited)}
  ],true))
  return group
}

/** @param {ShareSimulation} view */
function simulatedShares({kind,before,after,moved=0,details}) {
  const sheet=el('div','notices-share-simulation')
  const baseSize=shareWidth(before)
  const scale=Math.max(1,baseSize*1.14,after?shareWidth(after):0)
  sheet.append(el('strong','notices-source','模拟'))
  sheet.append(shareLine('变动前',before,scale))
  if (after) sheet.append(shareLine(kind==='unlock'?'解禁后':kind==='issue'?'增发后':'变动后',after,
    scale,kind==='issue'?moved:0,kind==='unlock'?moved:0))
  if (moved>0&&after&&kind) {
    const label=kind==='unlock'?'解除这项限制':'新增且受限'
    sheet.append(el('p','notices-share-mark',label+' '+shareText(moved)))
  }
  if (details?.length) sheet.append(readings(details,true))
  return sheet
}

/** @param {{mode:'simulation'|'record',simulation?:ShareSimulation,record?:ShareRecord}} view
 * 两个来源互斥。真实页只显示传来的字段，省略字段时不猜测日期、股数或结论。 */
export function noticesShares({mode,simulation,record}) {
  const node=panel('shares')
  if (mode==='simulation'&&simulation) node.append(simulatedShares(simulation))
  if (mode==='record') {
    const sheet=el('div','notices-share-record')
    sheet.append(el('strong','notices-source','真实记录'))
    if (record?.title) sheet.append(el('strong','notices-record-title',record.title))
    if (record?.fields?.length) sheet.append(readings(record.fields))
    node.append(sheet)
  }
  return node
}

/** @param {{steps?:readonly Day[],holdings?:readonly Reading[],source?:string,plan?:readonly Reading[],
 * actual?:readonly Reading[],limit?:readonly Reading[]}} view
 * 没有结果文件时不假定为零。plan 与 actual 分栏，省略整个栏目也不留下旧内容。 */
export function noticesReduction({steps,holdings,source,plan,actual,limit}) {
  const node=panel('reduction')
  if (steps?.length) node.append(dayList(steps,'notices-timeline',false))
  if (holdings?.length) node.append(readings(holdings,true))
  if (source) node.append(el('p','notices-note',source))
  if (plan||actual) {
    const split=el('div','notices-pages')
    if (plan) split.append(paper('减持计划',plan,'notices-paper-plan'))
    if (actual) split.append(paper('实际结果',actual,'notices-paper-receipt'))
    node.append(split)
  }
  if (limit?.length) node.append(readings(limit,true))
  return node
}

/** @param {{previous:readonly Reading[],current?:readonly Reading[],lastTitle?:string,thisTitle?:string}} view
 * 现金凭据固定在 previous；current 仅传当步所见的利润或减值资料。 */
export function noticesGoodwill({previous,current,lastTitle='去年 · 收购账',thisTitle='今年 · 利润账'}) {
  const node=panel('goodwill')
  const spread=el('div','notices-pages')
  spread.append(paper(lastTitle,previous,'notices-paper-past'),paper(thisTitle,current??[]))
  node.append(spread)
  return node
}

/** @param {HTMLElement} host @param {string} label @param {string} motion */
function ghost(host,label,motion) {
  const node=el('span','notices-ghost',label)
  node.dataset.motion=motion
  node.setAttribute('aria-hidden','true')
  host.append(node)
  return host
}

/** @param {string} label @param {string} value @param {boolean} [mark] @returns {Reading} */
const read=(label,value,mark=false)=>({label,value,mark})

const scenes=[
  [
    ()=>paper('周一收盘',[read('旧报价','10.00 元',true)],'notices-turn'),
    ()=>noticesTrading({days:[{label:'周二，全天停牌',state:'skipped'}],
      receipt:[{label:'成交价'},read('收到卖款','没有卖款',true)]}),
    ()=>readings([read('周二成交','0 股'),read('持有栏','100 股',true)],true)
  ],
  [
    ()=>ghost(readings([read('本公告','其他风险警示',true),read('星号对应','退市风险警示')],true),'*','forward'),
    ()=>noticesWarning({document:{title:'已经生效',rows:[read('公告写明','实施其他风险警示',true)]},
      symbol:{name:'模拟公司'}}),
    ()=>noticesWarning({symbol:{name:'模拟公司',prefix:'ST'}})
  ],
  [
    ()=>dayList([{label:'盘中',value:'1.01 元',state:'current'},
      {label:'收盘',state:'pending'}],'notices-latest'),
    ()=>noticesCalendar({count:'已有 19 天',latest:[{label:'今天收盘',value:'？',state:'pending'}]}),
    ()=>noticesCalendar({count:'只确认 19 天',latest:[{label:'今天收盘',state:'pending'}]})
  ],
  [
    ()=>noticesShares({mode:'simulation',simulation:{kind:'unlock',moved:500,
      before:{limited:2000,free:8000,total:10000},after:{limited:1500,free:8500,total:10000}}}),
    ()=>{
      const pair=el('div','notices-overlap')
      pair.append(el('span','','同一批 500 万股'),el('span','','重复计入 500 万股'))
      return pair
    },
    ()=>ghost(readings([read('解除限制','500 万股'),read('公司总股数','仍包含这批股',true)],true),
      '500 万股','forward')
  ],
  [
    ()=>ghost(readings([read('计划最多','80 万股',true),{label:'实际已卖'}],true),'80 万股','return'),
    ()=>readings([read('计划最多','80 万股'),read('实际已卖','未知',true)],true),
    ()=>readings([read('计划 · 最多','80 万股',true),{label:'实际已卖'}],true)
  ],
  [
    ()=>ghost(noticesGoodwill({previous:[read('付款日期','去年',true)],
      current:[read('记下的减值','300 万元')]}),'付款凭证','return'),
    ()=>noticesGoodwill({previous:[read('收购付款','去年付清',true)],
      current:[read('商誉减值','300 万元'),read('这次新增付款','0 元',true)]}),
    ()=>noticesGoodwill({previous:[read('收购回单','已付款',true)],
      current:[read('销售记录','今年')]})
  ]
]

/** @param {number} part 小节 1 至 6。
 * @param {number|null} choice 大纲 A、B、C 对应 0、1、2。调用方承担对错牌、原因与输入。 */
export function noticesGuess(part,choice) {
  const node=panel('guess')
  const render=choice==null?undefined:scenes[part-1]?.[choice]
  if (render) node.append(render())
  return node
}
