import {action} from './experiment.js'
import {el} from './dom.js'
import {money, whole} from './numbers.js'
import {tone} from './widgets.js'

/** @typedef {{name:string,count?:number,rule?:string,company?:string,
 * verdict?:'excluded'|'check'|'insufficient',note?:string}} Roster */
/** @typedef {{date:string,effective?:string,before?:string,after?:string,
 * stage?:'announcement'|'before'|'after',url?:string}} Notice */
/** @typedef {{id:string,prior:number|null,close:number|null,shares?:number|null,change?:number|null}} Quote */
/** @typedef {{id:string,amount:number|null,numerator?:number,denominator?:number,weight?:number,detail?:string}} Contribution */
/** @typedef {{method:string,rows:readonly Contribution[],selected?:number,basis?:string,onPick?:(index:number)=>void,
 * joined?:boolean,total?:number|null,previous?:number|null,limit?:number,note?:string}} Contributions */
/** @typedef {{start:number,end:number,previous?:number|null,delta?:number|null,percent?:number|null,
 * min?:number,max?:number,label?:string,note?:string}} PriceRuler */
/** @typedef {{id:string,weight:number,selected?:boolean}} Holding */
/** @typedef {{fund:number,direct:number,inside?:number|null,total:number,combined?:number|null,percent?:number|null,
 * extracted?:boolean,impact?:number|null,holdings?:readonly Holding[],onPick?:()=>void,note?:string}} Exposure */
/** @typedef {{index?:number|null,fund?:number|null,difference?:number|null,costRate?:number|null,
 * checks?:readonly string[],missing?:string,reverse?:boolean,note?:string,second?:number}} Tracking */

const dollars = value => money(value) + ' 美元'
const percent = (value,signed=false) => money(value,2,signed) + '%'
const points = value => money(value,2,true) + ' 个百分点'
const ratio = (value,min,max) => (Math.max(min,Math.min(max,value))-min)*100/(max-min)
const receiptVersions = new WeakMap()

/** @param {string} cls @param {string} label */
function paper(cls,label) {
  const root = el('section','fund-paper ' + cls)
  root.setAttribute('aria-label',label)
  return root
}

/** @param {string} key @param {string} value @param {string} [cls] */
function item(key,value,cls='fund-reading') {
  const node = el('span',cls)
  node.append(el('span','',key),el('strong','',value))
  return node
}

/** @param {HTMLElement} root @param {string} title @param {string} [badge] */
function heading(root,title,badge) {
  const header = el('div','fund-heading')
  header.append(el('strong','',title))
  if (badge) header.append(el('span','',badge))
  root.append(header)
}

/** @param {HTMLElement} root @param {string} [content] */
function note(root,content) {
  if (content) root.append(el('p','fund-note',content))
}

/** @param {Roster} view */
export function fundRoster({name,count,rule,company,verdict,note:result}) {
  const root = paper('fund-roster','模拟指数名单')
  heading(root,name,'模拟指数名单')
  const contents = el('div','fund-values')
  if (count != null) contents.append(item('计划选多少家',whole(count)+' 家'))
  if (rule) contents.append(el('span','fund-rule',rule))
  if (company || verdict) {
    const chip = el('div','fund-company')
    if (company) chip.append(el('strong','',company))
    if (verdict) {
      chip.dataset.verdict = verdict
      const meanings = {excluded:'× 这条条件排除了它',check:'还要查当天的名单',insufficient:'还缺一项资料'}
      chip.append(el('span','',meanings[verdict]))
    }
    contents.append(chip)
  }
  if (contents.childElementCount) root.append(contents)
  note(root,result)
  return root
}

/** 一次只核这一席。公告阶段与生效前后的席位分别呈现。
 * @param {Notice} view */
export function fundNotice({date,effective,before,after,stage='announcement',url}) {
  const root = paper('fund-notice','道指调整名单的真实公告')
  heading(root,'道指换进一家公司','真实公告')
  const contents = el('div','fund-values')
  if (stage === 'announcement') contents.append(item('公告发布日期',date))
  else {
    if (effective) contents.append(item('名单从什么时候改',effective))
    const company = stage === 'before' ? before : after
    if (company) contents.append(item(stage === 'before' ? '调整前是哪家' : '调整后是哪家',company))
  }
  if (stage === 'announcement' && effective) contents.append(item('公告写的生效时间',effective))
  root.append(contents)
  if (url?.startsWith('https://')) {
    const source = el('a','fund-source','打开指数公司的原公告')
    source.href = url
    source.target = '_blank'
    source.rel = 'noopener noreferrer'
    root.append(source)
  }
  return root
}

/** 回单不读算法参数。传入上帧节点时，只在原始报价更改后重写内容。
 * @param {{rows:readonly Quote[]}} view @param {HTMLElement} [previous] */
export function fundReceipt({rows},previous) {
  const root = previous ?? paper('fund-receipt','用同一张模拟收盘单比较三种算法')
  const current = rows.slice(0,4)
  const signature = JSON.stringify(current)
  if (receiptVersions.get(root) === signature) return root
  receiptVersions.set(root,signature)
  root.replaceChildren()
  heading(root,'模拟收盘单','股价以美元计')
  const table = el('table','fund-receipt-table')
  const header = el('thead')
  const fields = el('tr')
  const showShares = current.some(row=>row.shares != null)
  const showChange = current.some(row=>row.change != null)
  for (const label of ['公司','昨收盘','今收盘',...(showShares ? ['算入股数'] : []),...(showChange ? ['涨跌幅'] : [])]) {
    const cell = el('th','',label)
    cell.scope = 'col'
    fields.append(cell)
  }
  header.append(fields)
  const body = el('tbody')
  for (const row of current) {
    const record = el('tr')
    const id = el('th','',row.id)
    id.scope = 'row'
    const former = row.prior == null ? '未给价格' : money(row.prior)
    const latest = row.close == null ? '尚未公布' : money(row.close)
    record.append(id,el('td','',former),el('td','',latest))
    if (showShares) record.append(el('td','',row.shares == null ? '—' : whole(row.shares)))
    if (showChange) {
      const text = row.change == null || row.close == null ? '—' : percent(row.change,true)
      const arrow = row.change > 0 ? '↑ ' : row.change < 0 ? '↓ ' : '＝ '
      const delta = el('td','',text === '—' ? text : row.change ? arrow+text : '持平')
      if (text !== '—') {
        const name = row.change > 0 ? '上涨' : row.change < 0 ? '下跌' : '持平'
        delta.setAttribute('aria-label',row.change ? name + ' ' + percent(Math.abs(row.change)) : name)
        delta.dataset.tone = tone(row.change)
      }
      record.append(delta)
    }
    body.append(record)
  }
  table.append(header,body)
  root.append(table)
  return root
}

/** @param {string} cls @param {number} at */
function marker(cls,at) {
  const mark = el('span',cls)
  mark.style.left = at+'%'
  mark.setAttribute('aria-hidden','true')
  return mark
}

/** @param {string} cls @param {number} start @param {number} end */
function strip(cls,start,end) {
  const bar = marker(cls,Math.min(start,end))
  bar.style.width = Math.abs(start-end)+'%'
  bar.dataset.direction = end > start ? 'up' : end < start ? 'down' : 'flat'
  return bar
}

/** @param {number} min @param {number} middle @param {number} max @param {(n:number)=>string} display */
function rulerLabels(min,middle,max,display) {
  const labels = el('div','fund-ruler-labels')
  for (const value of [min,middle,max]) {
    const point = el('span','',display(value))
    point.style.left = ratio(value,min,max)+'%'
    labels.append(point)
  }
  return labels
}

/** 分开看时从零画。接起来时，每段从前一段的终点起步。
 * @param {Contributions} view */
export function fundContributions({method,rows,selected,basis,onPick,joined=false,total,previous,limit=10,note:result}) {
  const root = paper('fund-contributions','每家公司带来的变化和指数的涨跌')
  heading(root,method,'每家的变化以百分点计')
  root.dataset.joined = String(joined)
  const maximum = Math.max(1,limit)
  const x = n=>ratio(n,-maximum,maximum)
  const lanes = el('div','fund-contribution-lanes')
  let running = 0
  for (const [index,row] of rows.slice(0,4).entries()) {
    const line = onPick ? action('fund-piece-'+index,row.id,()=>onPick(index)) : el('div')
    line.classList.add('fund-contribution-row')
    if (onPick) line.setAttribute('aria-pressed',String(index === selected))
    const axis = el('span','fund-contribution-track')
    axis.setAttribute('aria-hidden','true')
    axis.append(marker('fund-zero',x(0)))
    const labels = el('span','fund-contribution-label')
    labels.append(el('strong','',row.id))
    const amount = row.amount
    if (amount != null) {
      const from = joined ? running : 0
      const to = from+amount
      const bar = strip('fund-contribution-piece',x(from),x(to))
      bar.dataset.tone = tone(amount)
      axis.append(bar)
      if (joined) {
        axis.append(marker('fund-joint',x(from)),marker('fund-joint',x(to)))
        running = to
      }
      const value = el('span','',points(amount))
      value.dataset.tone = tone(amount)
      labels.append(value)
    }
    line.replaceChildren(labels,axis)
    lanes.append(line)
  }
  root.append(lanes,rulerLabels(-maximum,0,maximum,n=>money(n,0,true)))
  const current = selected == null ? null : rows[selected]
  if (current && (current.numerator != null || current.denominator != null ||
    current.weight != null || current.detail)) {
    const expanded = el('div','fund-values fund-piece-detail')
    if (current.numerator != null) {
      const source = basis ? basis+' ＝ ' : ''
      expanded.append(item(current.id+' 算进去的份量',source+money(current.numerator)))
    }
    if (current.denominator != null) expanded.append(item('所有公司的总份量',money(current.denominator)))
    if (current.weight != null) expanded.append(item('权重',percent(current.weight)))
    if (current.detail) expanded.append(el('span','fund-wide',current.detail))
    root.append(expanded)
  }
  if (joined && total != null) {
    const track = el('div','fund-total-track')
    track.append(marker('fund-zero',x(0)),marker('fund-final',x(total)))
    const values = el('div','fund-values fund-contribution-result')
    const outcome = item('指数的总涨跌幅',total ? percent(total,true) : '和昨天一样')
    outcome.dataset.tone = tone(total)
    values.append(outcome)
    if (previous != null) {
      track.append(marker('fund-previous',x(previous)))
      values.append(item('上一种算法的结果',percent(previous,true)))
    }
    root.append(track,values)
  }
  note(root,result)
  return root
}

/** 用相同的美元刻度放两次终点，旧终点保留。
 * @param {PriceRuler} view */
export function fundPriceRuler({start,end,previous,delta,percent:change,min=start-6,max=start+6,
  label,note:result}) {
  const root = paper('fund-price-ruler','比较两家股价加起来的变化')
  heading(root,label ?? '两家股价合计','美元')
  const low = Math.min(min,max-.01)
  const x = n=>ratio(n,low,max)
  const track = el('div','fund-dollar-track')
  track.setAttribute('aria-hidden','true')
  track.append(marker('fund-start',x(start)),marker('fund-final',x(end)))
  const bar = strip('fund-dollar-piece',x(start),x(end))
  bar.dataset.tone = tone(end-start)
  track.prepend(bar)
  if (previous != null) track.append(marker('fund-previous',x(previous)))
  root.append(track,rulerLabels(low,start,max,n=>money(n,Number.isInteger(n)?0:2)))
  const values = el('div','fund-values')
  values.append(item('昨天的股价合计',dollars(start)))
  if (delta != null) {
    const moved = item('股价合计多了或少了多少',delta ? money(delta,2,true)+' 美元' : '和昨天收盘一样')
    moved.dataset.tone = tone(delta)
    values.append(moved)
  }
  if (change != null) values.append(item('指数的涨跌幅',change ? percent(change,true) : '和昨天一样'))
  if (previous != null) {
    const older = previous === end ? '两次的股价合计一样' : '上一次的股价合计'
    values.append(item(older,dollars(previous)))
  }
  root.append(values)
  note(root,result)
  return root
}

/** 基金未披露持仓时，留下面积而不替它分配。 @param {Exposure} view */
export function fundExposure({fund,direct,inside,total,combined,percent:share,extracted=false,impact,
  holdings=[],onPick,note:result}) {
  const root = paper('fund-exposure','把直接买的和基金里买的同一家公司合起来')
  const scale = Math.max(1,total)
  const x = value=>ratio(value,0,scale)
  const original = el('div','fund-exposure-track')
  original.setAttribute('aria-hidden','true')
  if (direct > 0) original.append(strip('fund-direct-piece',0,x(direct)))
  const basket = strip('fund-basket-piece',x(direct),x(direct+fund))
  original.append(basket)
  const target = holdings.find(holding=>holding.selected)
    ?? holdings.find(holding=>holding.id.replace(/\s/g,'')==='1号') ?? holdings[0]
  let used = 0
  for (const holding of holdings) {
    const fraction = Math.max(0,Math.min(holding.weight,100-used))
    const left = x(direct+fund*used/100)
    const right = x(direct+fund*(used+fraction)/100)
    const piece = strip('fund-holding-piece',left,right)
    if (holding === target) piece.dataset.target = extracted ? 'moved' : 'waiting'
    original.append(piece)
    used += fraction
  }
  const labels = el('div','fund-values')
  labels.append(item('单独买的股票',dollars(direct),'fund-direct-label'),item('买到的芯片基金',dollars(fund),'fund-basket-label'))
  root.append(labels,original)
  if (target && fund > 0) {
    const listing = el('div','fund-holdings')
    for (const holding of holdings) {
      const text = holding.id+' 占基金的 '+percent(holding.weight)
      const key = holding === target && onPick
        ? action('fund-first',(extracted?'收起':'打开')+text+'的那笔钱',onPick)
        : el('span','',text)
      key.classList.add('fund-holding')
      if (holding === target) key.dataset.target = ''
      if (holding === target && onPick) key.setAttribute('aria-pressed',String(extracted))
      listing.append(key)
    }
    root.append(listing)
  }
  if (extracted) {
    const joined = el('div','fund-exposure-track fund-exposure-joined')
    joined.setAttribute('aria-hidden','true')
    if (direct > 0) joined.append(strip('fund-direct-piece',0,x(direct)))
    if (inside > 0) joined.append(strip('fund-extracted-piece',x(direct),x(direct+inside)))
    if (combined != null) joined.append(marker('fund-final',x(combined)))
    root.append(joined)
    const readout = el('div','fund-values fund-exposure-result')
    if (inside != null) readout.append(item('基金里还买了它',dollars(inside),'fund-indirect-label'))
    if (combined != null) readout.append(item('两笔加起来',dollars(combined)))
    if (share != null) readout.append(item('占账户里的钱',percent(share)))
    if (impact != null) {
      const effect = item('账户多了或少了多少',money(impact,2,true)+' 美元')
      effect.dataset.tone = tone(impact)
      readout.append(effect)
    }
    if (readout.childElementCount) root.append(readout)
  }
  note(root,result)
  return root
}

/** 对账从指数的终点量到基金的终点。缺同口径数据时撤下比较。
 * @param {Tracking} view */
export function fundTracking({index,fund,difference,costRate,checks=[],missing,reverse=false,note:result,second}) {
  const root = paper('fund-tracking','把指数和基金的涨跌幅放在一条线上')
  if (checks.length) {
    const checking = el('ul','fund-checks')
    for (const check of checks) checking.append(el('li','',check))
    root.append(checking)
  }
  if (missing) {
    note(root,missing)
    return root
  }
  const values = el('div','fund-values fund-tracking-readings')
  if (index != null) values.append(item('指数涨跌幅',percent(index,true),'fund-index-read'))
  if (fund != null) values.append(item(second==null?'基金扣掉费用后的涨跌幅':'甲基金扣掉费用后的涨跌幅',percent(fund,true),'fund-nav-read'))
  if (second != null) values.append(item('乙基金扣掉费用后的涨跌幅',percent(second,true),'fund-nav-read'))
  if (costRate != null) values.append(item('基金一年收多少费',percent(costRate)))
  if (values.childElementCount) root.append(values)
  if (index != null && fund != null) {
    const low = Math.floor(Math.min(-6,index,fund))
    const high = Math.ceil(Math.max(8,index,fund))
    const x = n=>ratio(n,low,high)
    const track = el('div','fund-tracking-track')
    track.setAttribute('aria-hidden','true')
    track.append(marker('fund-zero',x(0)),marker('fund-index-mark',x(index)),
      marker('fund-nav-mark',x(fund)))
    if (second != null) track.append(marker('fund-nav-mark',x(second)))
    if (difference != null) {
      const arrow = strip('fund-tracking-arrow',x(reverse ? fund : index),x(reverse ? index : fund))
      arrow.dataset.tone = tone(reverse ? -difference : difference)
      track.append(arrow)
    }
    root.append(track,rulerLabels(low,0,high,n=>money(n,0,true)+'%'))
    if (difference != null) {
      const result = el('div','fund-values')
      const readout = item('基金比指数多或少了多少',points(difference))
      readout.dataset.tone = tone(difference)
      result.append(readout)
      root.append(result)
    }
  }
  note(root,result)
  return root
}

/** @param {HTMLElement} root */
function guess(root) {
  root.classList.add('fund-guess')
  return root
}

/** @param {0|1|2} index */
function rosterGuess(index) {
  if (index === 0) return guess(fundRoster({name:'纳斯达克 100',company:'纳斯达克上市的银行',count:100,
    rule:'只查非金融公司',verdict:'excluded'}))
  if (index === 1) {
    const root = guess(paper('fund-roster','检查三份名单'))
    heading(root,'三份名单的筛选条件')
    const rows = el('div','fund-guess-rows')
    rows.append(item('纳斯达克 100','这道门排除金融公司'),
      item('标普 500、道指','换各自条件继续核对'))
    root.append(rows)
    return root
  }
  const root = guess(fundRoster({name:'纳斯达克 100',company:'银行 → 金融一边',
    rule:'保留非金融公司',verdict:'excluded'}))
  root.dataset.guess = 'gate'
  return root
}

/** @param {0|1|2} index */
function contributionGuess(index) {
  const root = guess(paper('fund-guess-contribution','上涨和下跌贡献对照'))
  heading(root,'两家的份量不同')
  const lane = el('div','fund-guess-track')
  lane.setAttribute('aria-hidden','true')
  lane.append(marker('fund-zero',50))
  const down = strip('fund-contribution-piece',50,15)
  down.dataset.tone = 'loss'
  const up = strip('fund-contribution-piece',50,69)
  up.dataset.tone = 'gain'
  if (index === 1) lane.append(strip('fund-ghost-equal',32,68))
  lane.append(down,up)
  root.append(lane)
  const row = el('div','fund-values')
  row.append(item('3 号 ↓','份量更大'),item('1 号 ↑','份量较小'))
  root.append(row)
  note(root,index === 0 ? '左边多出一段' : index === 1 ?
    '涨跌幅一样大，乘的份量却不一样' : '右边上涨的一段更短')
  return root
}

/** @param {0|1|2} index */
function rulerGuess(index) {
  return guess(fundPriceRuler({start:70,end:71,previous:index === 1 ? 71 : null,delta:1,
    min:67,max:73,label:index === 0 ? '只动 60 美元的那股' :
      index === 2 ? '只动 10 美元的那股' : '在同一尺上叠两次终点',
    note:index === 0 ? '换成另一家，合计也加同样的一段' :
      index === 1 ? '两种都从 70 到 71 美元' : '10% 换回美元，也只加了 1 美元'}))
}

/** @param {0|1|2} index */
function exposureGuess(index) {
  return guess(fundExposure({fund:200,direct:50,inside:50,total:250,extracted:true,
    holdings:[{id:'这家公司',weight:25},{id:'基金里的其他公司',weight:75}],
    combined:index === 2 ? 100 : null,
    note:index === 0 ? '基金里还有这一段 50 美元' : index === 1 ?
      '基金另外四分之三仍留在原处' : '两段 50 美元属于同一家'}))
}

/** @param {0|1|2} index */
function trackingGuess(index) {
  const root = guess(fundTracking({index:6,fund:5,difference:index === 1 ? null : -1,
    costRate:index === 1 ? .2 : null,
    note:index === 0 ? '从 +6% 量到 +5%' :
      index === 2 ? '箭头转向基金，方向是少了 1 个百分点' : undefined}))
  if (index === 1) {
    const row = el('p','fund-note')
    row.append(el('s','','再扣 0.20%'),el('span','','　已经用的是扣费后回报'))
    root.append(row)
  }
  return root
}

/** @param {1|2|3|4|5} part @param {0|1|2} index */
export function fundGuess(part,index) {
  switch (part) {
    case 1: return rosterGuess(index)
    case 2: return contributionGuess(index)
    case 3: return rulerGuess(index)
    case 4: return exposureGuess(index)
    case 5: return trackingGuess(index)
  }
}
