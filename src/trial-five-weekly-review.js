import {el} from './dom.js'
import {amount, actions, dated, facts, fold, grid, heading} from './trial-five-weekly-controls.js'

/** @typedef {ReturnType<import('./trial-five-weekly-controls.js').fields>} Fields */
/** @typedef {ReturnType<import('./trial-five-ledger.js').schedule>} Schedule */
/** @typedef {ReturnType<import('./trial-five-ledger.js').preview>} Row */
/** @typedef {import('./trial-records.js').Ledger} Ledger */
/** @typedef {Record<string, any>} Draft */

const receiptNotes = {
  '没有事前单，不能补签。':'这一周没有提前写好的单。今天只给原来手里的股票或基金记价格。',
  '同日起点，扣费后买最大整批。':'和你的账同一天开始。先算上买入费用，再用剩下的钱尽量买到整批的基金。',
  '基准继续持有。':'只买基金的账继续留着已经买到的基金。',
  '收盘不符合原价格条件。':'收盘价不在提前写好的买价或卖价范围内，这周记为没有成交。',
  '拆股后不够整批，重查单位。':'拆股后的数量不够一整批，这次先不买。请查清每批是多少股。',
  '含费现金或上限不足，不缩量。':'照原数量买入并算上费用，会超过现金或你写的上限。这张单先不买。',
  '可卖数量不足。':'手里能卖的数量不够，这次没有卖掉。',
  '按签单条件模拟成交。':'收盘价和数量都符合提前写好的条件，这周记一笔模拟成交。'
}

export function freshReview() {
  return {own:{},base:{}, month:{},closed:false,verified:false,followed:false,actual:'',reason:'',major:''}
}

/** @param {Schedule} when */
export function previous(when, last, config, unit) {
  const top = el('div','s5w-stack')
  const order = when.order
  const count = config.kind==='fund'?'份':'股'
  top.append(heading('先看看上周留下的单和账','先看上周的单子和剩下的钱，再查股票和基金这周各有什么公告。'))
  const title = el('div','s5w-ticket')
  title.append(el('small','','第 '+when.week+' 周 · '+when.date))
  if (order) {
    title.append(el('strong','',actions[order.action]+' '+order.qty+' '+count),
      el('span','', '第 '+order.version+' 版已经存好。等两个收盘价出来再看。'))
    top.append(title, fold('看上周单子写了哪些条件', orderFacts(order,unit)))
  } else {
    title.append(el('span','',when.week===1?'还没有写过上一周的单。':'这一周没有提前写好的单。手里原来的股票或基金继续留着。'))
    top.append(title)
  }
  if (last) {
    top.append(facts([
      ['你的现金，含还没到账的卖款',amount(last.own.cashCents,unit)],
      ['你手里还有多少股或份',last.own.qty+' '+count],
      ['卖掉后还没有到账的钱',amount(last.own.unsettledCents,unit)],
      ['说好要分、还没有到的钱',amount(last.own.receivableCents,unit)],
      ['只买基金的现金，含还没到账的卖款',amount(last.base.cashCents,unit)],
      ['只买基金的账持有多少份',last.base.qty+' 份'],
      ['基金说好要分、还没有到的钱',amount(last.base.receivableCents,unit)],
    ]))
    if (last.stopped) top.append(el('p','s5w-error','已经亏到你写好的那条线了。先不要再买，回去看原来的风险条件。'))
  }
  return top
}

export function orderFacts(order,unit) {
  const price = (value) => value==null||value===''?'—':value+' '+unit
  return facts([
    ['上周打算怎么做',actions[order.action]],['数量',String(order.qty)],
    ['当时为什么这样做',order.reason||'—'],['用来判断的消息是哪天的',dated(order.evidenceDate)],
    ['每股或每份最多付多少或最少卖多少',order.action==='sell'&&Number(order.price)===0?'没写最低卖价':price(order.price)],
    ['连费用一共最多花多少',price(order.cap)],['按原计划卖出会亏多少',amount(order.lossCents,unit)],
    ['按原计划卖出，最多能亏多少',price(order.lossLimit)],['这笔钱全没了，最多受得了多少',price(order.fullLimit)],
    ['什么情况要卖掉或撤回这张单',order.exit||'—'],['没有买到或卖掉，怎么办？',order.unfilled||'—'],
    ['下次哪天再看',dated(order.review)],['什么时候存好的',order.signedAt?new Date(order.signedAt).toLocaleString('zh-CN'):'还没有存好']
  ])
}

/** @param {Fields} ui @param {Draft} data */
export function calendarFields(ui,data) {
  return grid(
    ui.check(data,'closed','交易所这周一天都没开市'),
    ui.field(data,'notice','从哪里查到的休市公告','text','周五提前休市，或者整周都没开市，才填这格。')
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
  const name = side==='own' ? '你跟踪的 '+config.symbol : '用来比较的基金'+config.base
  const quote = review[side]
  const shares = side==='own'&&config.kind==='stock'?'股':'份'
  const hours = ledger.market==='A'?'找当地日线里的“收盘”。':'找美东常规交易时段的 Close 或 Close/Last。'
  node.append(heading(name+'的收盘',hours+'　 价格由你抄写，网站会核对两次填写是否相同。'),
    grid(
      ui.field(quote,'date','交易日','date','通常是 '+when.date+'。遇到休市，先看交易所的公告。'),
      ui.field(quote,'price','收盘价（'+unit+'／'+shares+'）','number'),
      ui.choose(quote,'kind','我抄的那一栏',[
        ['close','普通收盘，未调整过'],['adjusted','调整过的收盘价'],['other','其他价格或指数点数']
      ]),
      ui.field(quote,'source','你在哪家机构的哪个栏目查到的？','text','写清下次去哪里找这一行。'),
      ui.choose(quote,'status','当时的交易情况',[
        ['normal','正常可交易'],['halt','停牌'],['none','没人接单，或是我排不到'],['pending','还没有查到']
      ])
    )
  )
  if (config.symbol===config.base && side==='base') node.append(el('p','note','如果两本账跟踪的是同一只基金，就用同一个来源、同一天的收盘价。两本账的买卖仍各自记录。'))
  const events = el('div','s5w-stack')
  const before = ledger.details.rows[when.week-2]?.[side]
  events.append(grid(
    ui.field(quote,'split','拆股后，原来 1 '+shares+'换到几'+shares+'？','number','没有拆股可留空。'),
    ui.field(quote,'earned','新确认会收到的分红，扣税后（'+unit+'）','number','说好会分、还没到账的也记在这里。没有就留空。'),
    ui.field(quote,'paid','这周已经收到的分红，扣税后（'+unit+'）','number','没有可留空。'),
    ui.field(quote,'event','从哪里看到公告或到账记录？','text','这周有拆股或分红时才填。')
  ))
  if (before?.unsettledCents) events.append(ui.check(quote,'cleared','我查过上次卖掉的钱已经到账'))
  node.append(fold('这周有拆股、分红或卖款到账吗？',events))
  return node
}

/** @param {Fields} ui @param {Draft} review @param {'own'|'base'} side */
export function compareSheet(ui,review,side,label,unit) {
  const quote = review[side]
  const node = el('div','s5w-stack')
  node.append(heading('第二次抄'+label,'回到同一个报价栏目，再填一次日期和价格，并选是哪一栏。'),
    grid(
      ui.field(quote,'checkDate','第二次填的交易日','date'),
      ui.field(quote,'checkPrice','第二次填的收盘价（'+unit+'）','number'),
      ui.choose(quote,'checkKind','第二次抄的是哪一栏？',[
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
  const title = ['你的账，'+config.symbol,'只买基金的账，'+config.base]
  for (const [index,account] of [row.own,row.base].entries()) {
    const card = el('div','s5w-ticket')
    const total = el('strong')
    if (account.totalCents==null) total.textContent = '还没有查到'
    else total.append(el('span','s5w-value',amount(account.totalCents,unit).replace(' '+unit,'')),' '+unit)
    card.append(el('small','',title[index]),total,
      el('span','', '收盘 '+(account.price || '还没有查到')+(account.price?' '+unit:'')),
      el('small','',account.priceDate||''))
    if (row.month) {
      const capital = Number(config.capital)*100
      const change = capital ? (account.totalCents-capital)/capital : 0
      const rate = change.toLocaleString('zh-CN',{style:'percent',minimumFractionDigits:2,signDisplay:'exceptZero'})
      card.append(el('small','',capital?'和开始时比'+rate:'从 0 开始，只观察变化'))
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
  difference.append(el('span','','你的账比只买基金的多或少多少'),value)
  const balances = facts([
    ['你的账模拟买到或卖出多少',tradeText(row.own.trade,count)],['你的现金，含还没到账的卖款',amount(row.own.cashCents,unit)],
    ['你手里还有多少股或份',row.own.qty+' '+count],['你的账还有多少分红没到账',amount(row.own.receivableCents,unit)],
    ['你的账这周花了多少费用',amount(row.own.feeCents,unit)],['你的账还有多少卖款没到账',amount(row.own.unsettledCents,unit)],
    ['只买基金的账模拟买到了多少份',tradeText(row.base.trade,'份')],['只买基金的现金，含还没到账的卖款',amount(row.base.cashCents,unit)],
    ['只买基金的账持有多少份',row.base.qty+' 份'],['基金账还有多少分红没到账',amount(row.base.receivableCents,unit)],
    ['基金账这周花了多少费用',amount(row.base.feeCents,unit)],['基金账还有多少卖款没到账',amount(row.base.unsettledCents,unit)]
  ])
  node.append(pair(row,ledger,unit),difference,
    el('p','note',row.review?.closed?'这周没开市。账上保留上次查到的价格，也带着当时的日期。':'这两个收盘价是你自己抄的。页面用它们算模拟买卖。'),
    fold('看两本账各剩多少钱、买了多少、付了多少费用',balances))
  if (row.own.reason) node.append(el('p','','你的回单：'+(receiptNotes[row.own.reason]??row.own.reason)))
  if (row.base.reason) node.append(el('p','','只买基金的回单：'+(receiptNotes[row.base.reason]??row.base.reason)))
  if (row.stopped) node.append(el('p','s5w-error','已经亏到你写好的那条线了，先不要再买。'))
  return node
}

function tradeText(qty,unit) {
  return qty===0 ? '0 '+unit : (qty>0?'买入 ':'卖出 ')+Math.abs(qty)+' '+unit
}

/** @param {Fields} ui @param {Draft} data @param {string} page */
export function execution(ui,data,page) {
  const node = el('div','s5w-stack')
  if (page==='report') {
    node.append(heading('看看你有没有照提前写好的单子做'),
      ui.choose(data,'followChoice','这周有没有照那张单子做？',[
        ['yes','照做'],['no','破例']
      ]),
      ui.sentence(data,'actual','你实际是怎么做的？',[
        '我按写好的条件做了，把回单留了下来。','我继续留着原来的股票或基金，这周没有再买。','我没有按约定把那些内容查完，先暂停。'
      ]))
  } else {
    node.append(heading('写下当时的原因'),
      ui.sentence(data,'reason','原因',[
        '我对过两处来源，照提前写好的条件做了。','当期资料没查齐，我先暂停，再去补查。','漏了约定的检查日，今天补记。'
      ]),
      ui.choose(data,'major','有哪一次大的破例吗？',[
        ['none','没有大的破例'],['missed-exit','该卖的时候没有卖'],['over-risk','实际花的钱或冒的风险超过写好的上限'],
        ['changed-condition','事后换条件、换价格或改签'],['borrowed','借钱或借股'],
        ['no-exit','没提前写什么时候要卖'],['ignored-stop','已经亏到该停手的时候，还继续买'],
        ['false-fill','没买到或没卖掉，却记成买到了或卖掉了'],['other','还有别的大的破例，我写在上面的原因里']
      ]))
  }
  return node
}

/** @param {Draft} data @param {Row} row @param {boolean} base */
export function confirmMonth(data,row,base) {
  const account = base?row.base:row.own
  const fields = base?['baseCash','baseQty','benchmark']:['cash','qty','total']
  const asAmount = cents => {
    const value = BigInt(cents)
    return String(value / 100n)+'.'+String(value % 100n).padStart(2,'0')
  }
  const values = [asAmount(account.cashCents),String(account.qty),asAmount(account.totalCents)]
  fields.forEach((field,index)=>{data[field] = values[index]})
}

/** @param {Row} row @param {Ledger} ledger @param {string} unit @param {boolean} base */
export function monthSheet(row,ledger,unit,base) {
  const node = el('div','s5w-stack')
  const label = base?'只买基金的账':'你的账'
  const account = base?row.base:row.own
  const count = base||ledger.details.config.kind==='fund'?'份':'股'
  node.append(heading('第 '+row.month+' 个月，看看'+label,'下面的数是按本月记录算出来的。可以展开记录，看看钱在哪一周有变化。'),
    facts([
      ['剩下的现金，含还没到账的卖款',amount(account.cashCents,unit)],
      ['月底还持有多少',account.qty+' '+count],
      ['月底一共值多少',amount(account.totalCents,unit)]
    ]),el('p','note','把现金、已经说好还没到账的分红，以及剩下的股票或基金按收盘价算出的金额加起来，就是总值。'))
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
    if (item.review[side]?.earned) parts.push('新确认会收到的分红'+item.review[side].earned+' '+unit)
    if (item.review[side]?.paid) parts.push('已到账 '+item.review[side].paid+' '+unit)
    lines.append(el('li','',parts.join(' · ')))
  }
  const trace = el('div','s5w-stack')
  trace.append(el('p','','从 '+start+' 开始算。'),lines,
    el('p','note','先算你手里的股票或基金因为价格变化值多少钱，再加上新确认会到账的分红，最后减去交易费。有拆股时，要先把前后的数量和价格换成同一种单位。'))
  node.append(fold('查看这个月每周的钱从哪里来、到哪里去',trace),
    fold('看月底那张回单',facts([
    ['本周现金',amount(account.cashCents,unit)],['本周还持有多少',String(account.qty)],
    ['本周一共值多少',amount(account.totalCents,unit)],['用了哪天的收盘价',dated(account.priceDate)],
    ['说好要分、还没有到的钱',amount(account.receivableCents,unit)]
  ])))
  return node
}
