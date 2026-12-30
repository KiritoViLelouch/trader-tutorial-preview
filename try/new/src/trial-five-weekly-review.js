import {el} from './dom.js'
import {amount, actions, dated, facts, fold, grid, heading} from './trial-five-weekly-controls.js'

/** @typedef {ReturnType<import('./trial-five-weekly-controls.js').fields>} Fields */
/** @typedef {ReturnType<import('./trial-five-ledger.js').schedule>} Schedule */
/** @typedef {ReturnType<import('./trial-five-ledger.js').preview>} Row */
/** @typedef {import('./trial-records.js').Ledger} Ledger */
/** @typedef {Record<string, any>} Draft */

export function freshReview() {
  return {own:{},base:{}, month:{},closed:false,verified:false,followed:false,actual:'',reason:'',major:''}
}

/** @param {Schedule} when */
export function previous(when, last, config, unit) {
  const top = el('div','s5w-stack')
  const order = when.order
  const count = config.kind==='fund'?'份':'股'
  top.append(heading('上周的单子结账','先核原单和留下来的钱，再查两边的公告。'))
  const title = el('div','s5w-ticket')
  title.append(el('small','','第 '+when.week+' 周 · '+when.date))
  if (order) {
    title.append(el('strong','',actions[order.action]+' '+order.qty+' '+count),
      el('span','', '已封存第 '+order.version+' 版 · 等两价'))
    top.append(title, fold('看原单条件', orderFacts(order,unit)))
  } else {
    title.append(el('span','',when.week===1?'还没有上周单':'这一周没有事前单，沿用原持仓。'))
    top.append(title)
  }
  if (last) {
    top.append(facts([
      ['本人现金（含待结）',amount(last.own.cashCents,unit)],
      ['本人持有',last.own.qty+' '+count],
      ['待结卖款',amount(last.own.unsettledCents,unit)],
      ['待收分配',amount(last.own.receivableCents,unit)],
      ['基准现金（含待结）',amount(last.base.cashCents,unit)],
      ['基准持有',last.base.qty+' 份'],
      ['基准待收分配',amount(last.base.receivableCents,unit)],
    ]))
    if (last.stopped) top.append(el('p','s5w-error','已触及从高点跌下来的停手线。先核风险条件。'))
  }
  return top
}

export function orderFacts(order,unit) {
  const price = (value) => value==null||value===''?'—':value+' '+unit
  return facts([
    ['签单动作',actions[order.action]],['数量',String(order.qty)],
    ['事前理由',order.reason||'—'],['依据日期',dated(order.evidenceDate)],
    ['每份或每股价格条件',order.action==='sell'&&Number(order.price)===0?'不限底价':price(order.price)],
    ['含费总支出上限',price(order.cap)],['计划损失',amount(order.lossCents,unit)],
    ['计划损失上限',price(order.lossLimit)],['整笔可失去上限',price(order.fullLimit)],
    ['退出或撤回条件',order.exit||'—'],['没成交怎么办',order.unfilled||'—'],
    ['复查日',dated(order.review)],['签署时刻',order.signedAt?new Date(order.signedAt).toLocaleString('zh-CN'):'尚未封存']
  ])
}

/** @param {Fields} ui @param {Draft} data */
export function calendarFields(ui,data) {
  return grid(
    ui.check(data,'closed','交易所整周休市'),
    ui.field(data,'notice','休市公告出处','text','周五提前休市或整周休市时填写。')
  )
}

/**
 * 原始价格与重输价格为两张单独的小票。
 * @param {Fields} ui @param {Draft} review @param {'own'|'base'} side
 * @param {Ledger} ledger @param {Schedule} when @param {string} unit
 */
export function quoteSheet(ui,review,side,ledger,when,unit) {
  const node = el('div','s5w-stack')
  const config = ledger.details.config
  const name = side==='own' ? '跟踪品种 '+config.symbol : '基准 '+config.base
  const quote = review[side]
  const shares = side==='own'&&config.kind==='stock'?'股':'份'
  const hours = ledger.market==='A'?'当地交易日日线「收盘」。':'美东常规盘 Close 或 Close/Last。'
  node.append(heading(name+'的收盘',hours+'　本人抄录，未由网站验证。'),
    grid(
      ui.field(quote,'date','交易日','date','通常是 '+when.date+'。遇交易所休市，看公告。'),
      ui.field(quote,'price','收盘价（'+unit+'／'+shares+'）','number'),
      ui.choose(quote,'kind','我抄的那一栏',[
        ['close','普通收盘，未调整过'],['adjusted','调整过的收盘价'],['other','其他价格或指数点数']
      ]),
      ui.field(quote,'source','来源机构与栏目','text','写能再找到这行的位置。'),
      ui.choose(quote,'status','当时的交易情况',[
        ['normal','正常可交易'],['halt','停牌'],['none','没有对手或排不到'],['pending','资料待核']
      ])
    )
  )
  if (config.symbol===config.base && side==='base') node.append(el('p','note','两本用同一品种时，照同一来源的同一收盘核，两本各记各的。'))
  const events = el('div','s5w-stack')
  const before = ledger.details.rows[when.week-2]?.[side]
  events.append(grid(
    ui.field(quote,'split','拆股后每旧'+shares+'换到的新'+shares+'数','number','没有拆股可留空。'),
    ui.field(quote,'earned','新确认的净分配（'+unit+'）','number','已确认该收、还没进账的也记。没有可留空。'),
    ui.field(quote,'paid','本周已到账的净分配（'+unit+'）','number','没有可留空。'),
    ui.field(quote,'event','公告出处或入账依据','text','有拆股或分配时填写。')
  ))
  if (before?.unsettledCents) events.append(ui.check(quote,'cleared','已核实上次卖款完成交收'))
  node.append(fold('拆股、分配和卖款交收',events))
  return node
}

/** @param {Fields} ui @param {Draft} review @param {'own'|'base'} side */
export function compareSheet(ui,review,side,label,unit) {
  const quote = review[side]
  const node = el('div','s5w-stack')
  node.append(heading('对照原行 · '+label,'再打开同一原始行，把日期、价格和口径重新录一遍。'),
    grid(
      ui.field(quote,'checkDate','原行的交易日','date'),
      ui.field(quote,'checkPrice','原行的收盘价（'+unit+'）','number'),
      ui.choose(quote,'checkKind','原行的口径',[
        ['close','普通收盘，未调整过'],['adjusted','调整过的收盘价'],['other','其他价格或指数点数']
      ])
    )
  )
  return node
}

/** @param {Row} row @param {Ledger} ledger @param {string} unit */
export function pair(row,ledger,unit) {
  const bands = el('div','s5w-two')
  const config = ledger.details.config
  const title = ['本人 · '+config.symbol,'基准 · '+config.base]
  for (const [index,account] of [row.own,row.base].entries()) {
    const card = el('div','s5w-ticket')
    const total = el('strong')
    if (account.totalCents==null) total.textContent = '待核'
    else total.append(el('span','s5w-value',amount(account.totalCents,unit).replace(' '+unit,'')),' '+unit)
    card.append(el('small','',title[index]),total,
      el('span','', '收盘 '+(account.price || '待核')+(account.price?' '+unit:'')),
      el('small','',account.priceDate||''))
    if (row.month) {
      const capital = Number(config.capital)*100
      const change = capital ? (account.totalCents-capital)/capital : 0
      const rate = change.toLocaleString('zh-CN',{style:'percent',minimumFractionDigits:2,signDisplay:'exceptZero'})
      card.append(el('small','',capital?'相对起点 '+rate:'本金为零，只观察'))
    }
    bands.append(card)
  }
  return bands
}

/** @param {Row} row @param {Ledger} ledger @param {string} unit */
export function receipt(row,ledger,unit) {
  const node = el('div','s5w-stack')
  const count = ledger.details.config.kind==='fund'?'份':'股'
  const difference = el('div','s5w-total')
  const value = el('strong','',amount(row.diffCents,unit,true))
  if (row.diffCents) value.dataset.tone = row.diffCents>0?'up':'down'
  difference.append(el('span','','本人总值减基准总值'),value)
  const balances = facts([
    ['本人模拟成交',tradeText(row.own.trade,count)],['本人现金（含待结）',amount(row.own.cashCents,unit)],
    ['本人持有',row.own.qty+' '+count],['本人待收净分配',amount(row.own.receivableCents,unit)],
    ['本人本周交易费',amount(row.own.feeCents,unit)],['本人待结卖款',amount(row.own.unsettledCents,unit)],
    ['基准模拟成交',tradeText(row.base.trade,'份')],['基准现金（含待结）',amount(row.base.cashCents,unit)],
    ['基准持有',row.base.qty+' 份'],['基准待收净分配',amount(row.base.receivableCents,unit)],
    ['基准本周交易费',amount(row.base.feeCents,unit)],['基准待结卖款',amount(row.base.unsettledCents,unit)]
  ])
  node.append(pair(row,ledger,unit),difference,
    el('p','note',row.review?.closed?'整周休市，保留可核的最近价格和原日期。':'本人抄录，未由网站验证。按收盘推算的成交只用于模拟。'),
    fold('看两账现金、股数与费用',balances))
  if (row.own.reason) node.append(el('p','','本人回单 · '+row.own.reason))
  if (row.base.reason) node.append(el('p','','基准回单 · '+row.base.reason))
  if (row.stopped) node.append(el('p','s5w-error','已触及停止新增的风险线。'))
  return node
}

function tradeText(qty,unit) {
  return qty===0 ? '0 '+unit : (qty>0?'买入 ':'卖出 ')+Math.abs(qty)+' '+unit
}

/** @param {Fields} ui @param {Draft} data @param {string} page */
export function execution(ui,data,page) {
  const node = el('div','s5w-stack')
  if (page==='report') {
    node.append(heading('拿实际做法对照原单'),
      ui.choose(data,'followChoice','这周有没有照原单做？',[
        ['yes','照做'],['no','破例']
      ]),
      ui.sentence(data,'actual','实际做法',[
        '按签好的条件处理，保留回单。','保持原持仓，本周没有新增。','没有完成约定的核对，先暂停。'
      ]))
  } else {
    node.append(heading('写下当时的原因'),
      ui.sentence(data,'reason','原因',[
        '复核了两个来源，按事前约定处理。','当时资料不全，暂停并补查。','漏了约定的检查日，今天补记。'
      ]),
      ui.choose(data,'major','重大破例（如有）',[
        ['none','没有重大破例'],['missed-exit','漏处理退出'],['over-risk','超出风险上限'],
        ['changed-condition','事后换条件、换价格或改签'],['borrowed','借钱或借股'],
        ['no-exit','没有退出预案'],['ignored-stop','已到停手线仍新增'],
        ['false-fill','把未成的单记成成交'],['other','还有重大破例，见上面的原因']
      ]))
  }
  return node
}

/** @param {Fields} ui @param {Draft} data @param {Row} row @param {Ledger} ledger @param {string} unit @param {boolean} base */
export function monthSheet(ui,data,row,ledger,unit,base) {
  const own = row.own
  const compare = row.base
  const node = el('div','s5w-stack')
  const label = base?'基准':'本人'
  node.append(heading('第 '+row.month+' 张月结 · 核'+label,'从前账和本月流水独立填三格。金额四舍五入到分。'))
  node.append(grid(
    ui.field(data,base?'baseCash':'cash','现金（含待结卖款，'+unit+'）','number'),
    ui.field(data,base?'baseQty':'qty','期末持有数量','integer')
  ),ui.field(data,base?'benchmark':'total','总值（'+unit+'）','number',
    '总值 = 现金 + 已确认未到账的净分配 + 持有数量 × 同日收盘。'))
  const account = base?compare:own
  const priorRows = ledger.details.rows.slice(0,row.week-1)
  const from = priorRows.findLast(item=>item.month>0)
  const side = base?'base':'own'
  const start = from?amount(from[side].totalCents,unit):ledger.details.config.capital+' '+unit
  const lines = el('ol')
  for (const item of [...priorRows.slice(from?.week||0),row]) {
    const current = item[side]
    const parts = ['第 '+item.week+' 周','收盘 '+current.price+'（'+current.priceDate+'）','手中 '+current.qty+(base||ledger.details.config.kind==='fund'?' 份':' 股'),
      '现金 '+amount(current.cashCents,unit)]
    if (current.feeCents) parts.push('费用 '+amount(current.feeCents,unit))
    if (item.review[side]?.earned) parts.push('新确认净分配 '+item.review[side].earned+' '+unit)
    if (item.review[side]?.paid) parts.push('已到账 '+item.review[side].paid+' '+unit)
    lines.append(el('li','',parts.join(' · ')))
  }
  const trace = el('div','s5w-stack')
  trace.append(el('p','','上期总值 '+start),lines,
    el('p','note','从上期加持有数量乘收盘价差、新确认的净分配，再减交易费。拆股时先把前后的数量和价格换成同一种单位。'))
  node.append(fold('查从上期到本月的流水',trace),
    fold('从当周回单核这三格',facts([
    ['本周现金',amount(account.cashCents,unit)],['本周数量',String(account.qty)],
    ['本周总值',amount(account.totalCents,unit)],['所用报价日',dated(account.priceDate)],
    ['尚未收到的净分配',amount(account.receivableCents,unit)]
  ])))
  return node
}
