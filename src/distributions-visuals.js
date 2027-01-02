import {el} from './dom.js'
import {money,whole} from './numbers.js'

/** @typedef {{label:string,value?:string|null}} Reading */
/** @typedef {'price'|'pending'|'cash'} Position */
/** @typedef {{amount:number,position:Position,from?:Position,animate?:boolean}} Coin */
/** @typedef {{key:string,label:string,detail?:string}} Day */
/** @typedef {{segments?:number,shares?:number|null,price?:number|null,total?:number|null,label?:string}} SplitRow */
/** @typedef {{key?:string,name:string,shares?:number|null,price?:number|null,value?:number|null}} Company */
/** @typedef {{before?:number|null,after?:number|null,personal:number,profit?:number|null,eps?:number|null,
 * ownership?:number|null,readings?:readonly Reading[]}} ShareView */

const dollars=(/** @type {number} */ n)=>money(n,Number.isInteger(n)?0:2)+' 美元'
const shares=(/** @type {number} */ n)=>whole(n)+' 股'
const percentage=(/** @type {number} */ n)=>money(n,Number.isInteger(n)?0:2)+'%'
const positions=/** @type {const} */ (['price','pending','cash'])
const laneTitle={price:'每股价格',pending:'还在等到账',cash:'已经进账户'}
const laneIndex={price:0,pending:1,cash:2}

/** @param {string} name */
function panel(name) {
  return el('div','distributions-panel distributions-'+name)
}

/** @param {readonly Reading[]} rows @param {string} [className] */
function readings(rows,className='') {
  const node=el('dl','distributions-readings '+className)
  for (const {label,value} of rows) {
    const card=el('div','distributions-reading')
    card.append(el('dt','distributions-label',label))
    const amount=el('dd','distributions-value',value??'')
    if (value==null) {
      card.dataset.blank=''
      amount.append(el('span','sr-only','这里还没有可读的数字'))
    }
    card.append(amount)
    node.append(card)
  }
  return node
}

/** @param {Day} day @param {string|undefined} selected @param {((key:string)=>void)|undefined} onDay */
function date(day,selected,onDay) {
  const node=onDay?el('button','distributions-day distributions-button'):el('div','distributions-day')
  if (node instanceof HTMLButtonElement&&onDay) {
    node.type='button'
    node.dataset.focus='distributions-day-'+day.key
    node.setAttribute('aria-pressed',String(day.key===selected))
    node.addEventListener('click',()=>onDay(day.key))
  }
  node.dataset.day=day.key
  if (day.key===selected) node.dataset.current=''
  node.append(el('strong','',day.label))
  if (day.detail) node.append(el('span','distributions-label',day.detail))
  return node
}

/** @param {HTMLElement} group */
function keyboard(group) {
  group.setAttribute('role','group')
  group.setAttribute('aria-label','选要看的那一天')
  group.addEventListener('keydown',event=>{
    const keys=['ArrowRight','ArrowLeft','ArrowUp','ArrowDown','Home','End']
    const list=[...group.querySelectorAll('button')]
    const at=list.indexOf(/** @type {HTMLButtonElement} */ (event.target))
    if (at<0||!keys.includes(event.key)) return
    event.preventDefault()
    const next=event.key==='Home'?0:event.key==='End'?list.length-1:
      at+(['ArrowLeft','ArrowUp'].includes(event.key)?-1:1)
    list[next]?.focus()
  })
}

/** @param {Coin} view */
function dividendCoin({amount,position,from,animate}) {
  const node=el('span','distributions-coin',dollars(amount))
  node.dataset.position=position
  node.style.setProperty('--distributions-destination',(laneIndex[position]+.5)/3*100+'%')
  node.setAttribute('role','img')
  node.setAttribute('aria-label',laneTitle[position]+'的这笔分红是 '+dollars(amount))
  if (animate&&from&&from!==position) {
    node.dataset.moving=''
    node.style.setProperty('--distributions-source',(laneIndex[from]+.5)/3*100+'%')
  }
  return node
}

/** @param {{days?:readonly Day[],selected?:string,onDay?:(key:string)=>void,
 * price?:number|null,priceLabel?:string,coin?:Coin,readings?:readonly Reading[]}} view
 * price 为空就保留空格。仅建立一笔股息标记，animate 只供一次新的推进操作。 */
export function distributionsDividend({days,selected,onDay,price,priceLabel='当时股价',coin,readings:values}) {
  const node=panel('dividend')
  if (days?.length) {
    const dates=el('div','distributions-dates')
    dates.append(...days.map(item=>date(item,selected,onDay)))
    if (onDay) keyboard(dates)
    node.append(dates)
  }
  const lanes=el('div','distributions-lanes')
  for (const slot of positions) {
    const box=el('div','distributions-lane')
    box.dataset.lane=slot
    box.toggleAttribute('data-active',coin?.position===slot)
    box.append(el('strong','',laneTitle[slot]))
    if (slot==='price') {
      box.append(el('span','distributions-price-label',priceLabel))
      if (price!=null) box.append(el('strong','distributions-value',dollars(price)))
      else box.append(el('span','distributions-price-blank','先算算这里值多少'))
    }
    lanes.append(box)
  }
  if (coin) lanes.append(dividendCoin(coin))
  node.append(lanes)
  if (values?.length) node.append(readings(values))
  return node
}

/** @param {{gross?:number|null,tax?:number|null,net?:number|null,rateKnown?:boolean,readings?:readonly Reading[]}} view
 * 无税率且无扣款凭据时只画已经知道的税前行。rateKnown:false 显式封住两个扣缴栏。 */
export function distributionsTax({gross,tax,net,rateKnown,readings:values}) {
  const node=panel('tax')
  const showWithholding=rateKnown!==false&&(rateKnown===true||tax!=null)
  const fields=[
    {key:'gross',label:'扣税以前分到的钱',value:gross},
    {key:'tax',label:'先扣掉的税',value:showWithholding?tax:null},
    {key:'net',label:'最后到账的钱',value:showWithholding?net:null}
  ]
  const sheet=el('div','distributions-tax-sheet')
  for (const item of fields) {
    if (item.value==null) continue
    const line=readings([{label:item.label,value:dollars(item.value)}])
    line.dataset.tax=item.key
    sheet.append(line)
  }
  if (sheet.childElementCount) node.append(sheet)
  if (rateKnown===false) node.append(el('p','distributions-label','账单没有写先扣多少税。'))
  if (values?.length) node.append(readings(values))
  return node
}

/** @param {SplitRow} row @param {'before'|'after'|'actual'} key @param {number} width
 * @param {readonly ('shares'|'price'|'total')[]} fields */
function splitLine(row,key,width,fields) {
  const node=el('div','distributions-split-row')
  node.dataset.row=key
  const labels={before:'拆股以前',after:'只按拆股来算',actual:'按拆股后的实际成交价来算'}
  node.append(el('strong','',row.label??labels[key]))
  const track=el('div','distributions-split-track')
  track.setAttribute('aria-hidden','true')
  const bar=el('span','distributions-split-bar')
  bar.style.inlineSize=Math.min(100,Math.max(0,width))+'%'
  const segments=row.segments??row.shares
  if (segments>0) bar.style.setProperty('--distributions-share-step',100/segments+'%')
  else bar.dataset.unsegmented=''
  track.append(bar)
  node.append(track)
  const values=fields.filter(field=>row[field]!=null).map(field=>({
    label:field==='shares'?'手里有几股':field==='price'?'每股值多少':'手里的股票总值',
    value:field==='shares'?shares(row.shares):dollars(row[field])
  }))
  if (values.length) node.append(readings(values))
  return node
}

/** @param {{before:SplitRow,after?:SplitRow,actual?:SplitRow,readings?:readonly Reading[]}} view
 * 对照前后的宽度共用同一尺度。只有实际总值给出后才改变最后一条的长度。 */
export function distributionsSplit({before,after,actual,readings:values}) {
  const node=panel('split')
  const base=before.total??after?.total
  const extent=Math.max(1,(base??0)*1.14,actual?.total??0)
  const width=base==null?86:base/extent*100
  node.append(splitLine(before,'before',width,!after&&!actual?['shares','price','total']:['total']))
  if (after) node.append(splitLine(after,'after',width,actual?[]:before.total!=null?['shares','price']:['shares','price','total']))
  if (actual) {
    const quoteWidth=actual.total==null||base==null?width:actual.total/extent*100
    node.append(splitLine(actual,'actual',quoteWidth,['price','total']))
    if (actual.total!=null&&base!=null) {
      node.dataset.move=actual.total>base?'gain':actual.total<base?'loss':''
    }
  }
  if (values?.length) node.append(readings(values))
  return node
}

/** @param {Company} company @param {number} index */
function companyLine({key,name,shares:quantity,price,value},index) {
  const node=el('div','distributions-company-line')
  node.dataset.company=key??String(index)
  node.append(el('strong','',name))
  const items=[]
  if (quantity!=null) items.push({label:'手里有',value:shares(quantity)})
  if (price!=null) items.push({label:'每股值',value:dollars(price)})
  if (value!=null) items.push({label:'这些股票值',value:dollars(value)})
  else if (quantity!=null&&price==null) items.push({label:'每股价格',value:'还没填价格'})
  if (items.length) node.append(readings(items))
  return node
}

/** @param {{mode:'spin'|'split',rows:readonly Company[],before?:Company,total?:number|null,
 * groups?:{size:number,count:number},readings?:readonly Reading[]}} view
 * 拆股保留一行，分拆可有两行。原有记录另放在摘要，不计为变动后的一行。 */
export function distributionsSpin({mode,rows,before,total,groups,readings:values}) {
  const node=panel('spin')
  node.dataset.mode=mode
  if (before) {
    const old=el('div','distributions-spin-before')
    old.append(el('strong','','分出小溪食品以前： '+before.name))
    if (before.value!=null) old.append(el('span','distributions-value',dollars(before.value)))
    node.append(old)
  }
  if (groups&&mode==='spin') {
    const brackets=el('div','distributions-registration')
    for (let index=0;index<groups.count;index++)
      brackets.append(el('span','',shares(groups.size)+'为一组'))
    node.append(brackets)
  }
  node.append(...rows.slice(0,mode==='spin'?2:1).map(companyLine))
  if (total!=null) node.append(readings([{label:mode==='spin'?'两家股票加起来值':'股票总共值',value:dollars(total)}]))
  if (values?.length) node.append(readings(values))
  return node
}

/** @param {string} key @param {string} title @param {number} count
 * @param {number} personal @param {number} axis */
function sharesRail(key,title,count,personal,axis) {
  const node=el('div','distributions-outstanding')
  node.dataset.count=key
  const line=el('div','distributions-outstanding-title')
  line.append(el('strong','',title),el('span','distributions-value',shares(count)))
  const track=el('div','distributions-count-track')
  track.setAttribute('aria-hidden','true')
  const own=el('span','distributions-count-own')
  own.style.inlineSize=Math.max(0,Math.min(personal,count))/axis*100+'%'
  const others=el('span','distributions-count-others')
  others.style.inlineSize=Math.max(0,count-personal)/axis*100+'%'
  track.append(own,others)
  node.append(line,track)
  return node
}

/** @param {ShareView} view @param {'buyback'|'issue'} name @param {Reading[]} ledger */
function outstanding(view,name,ledger) {
  const {before,after,personal,profit,eps,ownership,readings:values}=view
  const node=panel(name)
  const fixed=el('div','distributions-personal')
  fixed.append(el('strong','','你个人持有的股数'),el('span','distributions-value',shares(personal)))
  node.append(fixed)
  if (ledger.length) node.append(readings(ledger,'distributions-company-cash'))
  const denominator=Math.max(120,before==null?0:before*1.5,after??0)
  if (before!=null) node.append(sharesRail('before','公司原来一共有多少股',before,personal,denominator))
  if (after!=null) node.append(sharesRail('after','股数变动后，公司一共有多少股',after,personal,denominator))
  const results=[]
  if (ownership!=null) results.push({label:'你占全部股数的比例',value:percentage(ownership)})
  if (profit!=null) results.push({label:'公司一年赚了多少钱',value:dollars(profit)})
  if (eps!=null) results.push({label:'每股分到多少利润',value:dollars(eps)})
  if (results.length) node.append(readings(results))
  if (values?.length) node.append(readings(values))
  return node
}

/** @param {ShareView & {paid?:number|null,cash?:number|null}} view
 * 公司付的钱不进入个人持仓栏。只按调用方给出的在外股数画变化。 */
export function distributionsBuyback(view) {
  const ledger=[]
  if (view.paid!=null) ledger.push({label:'公司买回股票花了多少钱',value:dollars(view.paid)})
  if (view.cash!=null) ledger.push({label:'公司手里还剩多少钱',value:dollars(view.cash)})
  return outstanding(view,'buyback',ledger)
}

/** @param {ShareView & {issued?:number|null,pending?:number|null}} view
 * 承诺尚未发行的股放在独立凭据，不进在外股数条。 */
export function distributionsIssue(view) {
  const ledger=[]
  if (view.pending!=null) ledger.push({label:'公司答应以后发，现在还没给',value:shares(view.pending)})
  if (view.issued!=null) ledger.push({label:'公司已经发了多少新股',value:shares(view.issued)})
  return outstanding(view,'issue',ledger)
}

/** @param {string} title @param {readonly Reading[]} items */
function proof(title,items) {
  const node=el('div','distributions-proof')
  node.append(el('strong','',title),readings(items))
  return node
}

const guessed=[
  [
    ()=>{
      const node=panel('guess-calendar')
      node.append(readings([{label:'周二',value:'除息前'},{label:'周三',value:'从这天起赶不上'},
        {label:'周五',value:'发放'}]))
      node.append(el('span','distributions-eligibility','倒查时停在周三这条分界'))
      return node
    },
    ()=>proof('周二买入回单',[{label:'股息归属',value:'这张回单能领'},{label:'待收凭据',value:'1 美元'}]),
    ()=>proof('周三 · 除息日',[{label:'今天才买',value:'赶不上这笔股息'}])
  ],
  [
    ()=>{
      const node=proof('沿收入线对到要用的钱',[{label:'到账',value:'7 美元'},{label:'打算用',value:'8 美元'},{label:'空出',value:'1 美元'}])
      const gap=el('div','distributions-budget-gap')
      gap.setAttribute('aria-hidden','true')
      gap.append(el('span',''))
      node.append(gap)
      return node
    },
    ()=>distributionsTax({gross:10,tax:3,rateKnown:true}),
    ()=>distributionsTax({gross:10,tax:3,net:7,rateKnown:true})
  ],
  [
    ()=>distributionsSplit({before:{shares:1,price:100,total:100},after:{shares:10,price:10,total:100}}),
    ()=>proof('用旧单位会算出这条假账',[{label:'拆后',value:'20 股'},{label:'误用旧价',value:'每股 100 美元'},
      {label:'算出来的数',value:'2,000 美元'}]),
    ()=>distributionsSplit({before:{shares:1,total:100},after:{shares:10,price:10},readings:[{label:'换单位',value:'只除一次 10'}]})
  ],
  [
    ()=>distributionsSpin({mode:'spin',rows:[{name:'原公司',value:150},{name:'新公司',shares:2}]}),
    ()=>distributionsSpin({mode:'spin',rows:[{name:'原公司',value:150},{name:'新公司',shares:2}],
      readings:[{label:'两项合起来',value:'？'}]}),
    ()=>proof('两行各自看报价',[{label:'原公司',value:'每股 25 美元'},{label:'新公司',value:'等它自己的报价'}])
  ],
  [
    ()=>proof('先把 20 股放回授权栏',[{label:'董事会准许',value:'最多 20 股'},{label:'回购成交数量'}]),
    ()=>proof('执行回单还没看到',[{label:'原在外股数',value:'100 股'},{label:'实际执行'}]),
    ()=>distributionsBuyback({before:100,personal:4,readings:[{label:'已买回的数量'}]})
  ],
  [
    ()=>distributionsIssue({before:80,after:100,personal:4,ownership:4}),
    ()=>distributionsIssue({before:80,personal:4,readings:[{label:'这是新发以前的总数',value:'还要把已发股放进去'}]}),
    ()=>proof('先看新股给了谁',[{label:'员工实际收到',value:'20 股'},{label:'你自己的份数',value:'4 股'}])
  ]
]

/** @param {number} part 小节 1–6。 @param {number|null} choice 对应底稿 A、B、C 的 0、1、2。 */
export function distributionsGuess(part,choice) {
  const node=panel('guess')
  const draw=choice==null?undefined:guessed[part-1]?.[choice]
  if (draw) node.append(draw())
  return node
}
