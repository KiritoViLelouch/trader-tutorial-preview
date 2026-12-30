import {format} from './story.js'
import {sharedFee, roundTrips} from './fee-math.js'

/** @typedef {import('./story-end.js').StoryFrame} Frame */
/** @typedef {import('./story-end.js').StoryModel} StoryModel */

const counters = [
  {low:10, quantity:2, high:11, second:3},
  {low:18, quantity:3, high:20, second:2}
]

/** @returns {Frame} */
function order(index, choices) {
  const {low,quantity,high,second} = counters[index]
  const log = []
  if (!choices.length) return {
    story:'买家最高出 ' + format(low-1) + '。两位卖家分别要 ' + format(low) + '和 ' + format(high) +
      '。前一位卖 ' + quantity + ' 股，后一位卖 ' + second + ' 股。你想现在买。',
    prompt:'要买几股？只按眼前的卖价买这一次，未成交的部分取消，不计费用。',choices:['4 股','6 股'],log
  }
  const wanted = choices[0] ? 6 : 4
  log.push('想买 ' + wanted + ' 股，卖一只有 ' + quantity + ' 股，买卖价差 1 元。')
  if (choices.length === 1) return {
    story:'第一位只卖 ' + quantity + ' 股，每股 ' + format(low) + '。你还想要 ' + (wanted-quantity) +
      ' 股。第二位要 ' + format(high) + '。假设两人都不改价。',
    order:picked => ({side:'buy',quantity:wanted,pending:true,limit:picked ? undefined : low,
      description:(picked ? '市价单，尽快买。' : '限价单，超过上限不买。') + '能买到多少，等成交后看。'}),
    prompt:'你让系统怎么买？',choices:['下限价单，每股最多付 ' + format(low),'下市价单，尽快买'],log
  }
  const expensive = choices[1] ? Math.min(wanted-quantity,second) : 0
  const bought = quantity+expensive
  const total = quantity*low+expensive*high
  const missing = wanted-bought
  const report = '委托 ' + wanted + ' 股，已成 ' + bought + ' 股，未成 ' + missing + ' 股'
  log.push('按 ' + format(low) + '买到 ' + quantity + ' 股。' +
    (expensive ? '再按 ' + format(high) + '买到 ' + expensive + ' 股。' : '') +
    (missing ? '还有 ' + missing + ' 股没买到。' : '全部买齐。'))
  if (choices.length === 2) return {
    story:report + '。只算买到的股票：' + quantity + ' × ' + low + ' 元' +
      (expensive ? ' ＋ ' + expensive + ' × ' + high + ' 元。' : '。'),
    prompt:'实际花了多少？',choices:[format(total),format(wanted*high)],log
  }
  log.push((choices[2] ? '你把想买的每股都按高价算了。' : '只算成交的股数，对了。') +
    '实际付款 ' + format(total) + '。')
  return {
    story:report + '，实付 ' + format(total) + '。' + (missing
      ? expensive ? '两人一共只卖 ' + (quantity+second) + ' 股。' : '限价挡住了更高的卖价。'
      : '你买齐了，比全按最低价买多付了 ' + format(total-wanted*low) + '。'),
    prompt:(missing ? '本例未成交的部分已取消。' : '') + '回去只改下单方式，比较实际股数和花掉的钱。',choices:[],log
  }
}

/** @returns {Frame} */
function receipts(index, choices) {
  const log = []
  const sale = index ? 12 : 11
  if (!choices.length) return {
    account:{start:1000, now:1000, day:1},
    story:'手头 1,000 元。每股 10 元，一次买入收 3 元，一次卖完再收 3 元。只算这两笔费用。',
    order:picked => ({side:'buy',quantity:picked ? 6 : 2,price:10,fee:3}),
    prompt:'第一轮买几股？',choices:['2 股','6 股'],log
  }
  const qty = choices[0] ? 6 : 2
  const {expense,each,breakEven} = sharedFee(qty)
  const paid = 10*qty+3
  log.push('买入花了 ' + format(paid) + '。买卖两笔费用共 ' + format(expense) + '，每股摊 ' + format(each) + '。')
  if (choices.length === 1) return {
    account:{start:1000, now:1000-paid+sale*qty, day:1, note:'卖出前'},
    story:'每股买价 10 元，加上分到的 ' + format(each) + '，回本价是 ' + format(breakEven) +
      '。现在能以每股 ' + format(sale) + '卖出。假设等到明天又会回到 10 元。',
    order:picked => ({side:'sell',quantity:qty,price:picked ? 10 : sale,fee:3,
      description:picked ? '按题中假设的明日价格卖完。' : '今天卖完。'}),
    prompt:'这一轮何时卖完？',choices:['今天卖','等到明天再卖'],log
  }
  const price = choices[1] ? 10 : sale
  const received = price*qty-3
  const change = received-paid
  log.push('卖出实收 ' + format(received) + '，' + outcome(change) + '。')
  if (choices.length === 2) return {
    account:{start:1000, now:1000+change, day:choices[1] ? 2 : 1},
    story:'现在有 ' + format(1000+change) + '。接下来每轮都按 10 元买入，又按 10 元卖完。每轮共付 6 元费用。',
    prompt:'你打算再做几轮？',choices:['就此停下','再做 3 轮','再做 5 轮'],log
  }
  const extra = [0,3,5][choices[2]]
  const {cost} = roundTrips(extra)
  const balance = 1000+change-cost
  log.push('后来又做了 ' + extra + ' 轮，再付 ' + format(cost) + '。总费用 ' + format(cost+expense) + '。')
  return {
    account:{start:1000, now:balance, note:'周五'},
    story:'从 1,000 元到 ' + format(balance) + '，合计' + outcome(balance-1000) + '。第一轮已经扣了两笔费用，不能再扣一次。',
    prompt:'只改最后一步，看看相同的第一笔买卖能留下多少钱。',choices:[],log
  }
}

function outcome(change) {
  return change === 0 ? '不赚不亏' : (change>0?'赚了 ':'亏了 ') + format(Math.abs(change))
}

const accounts = [
  {limit:100,drop:20,cash:350},
  {limit:90,drop:15,cash:250}
]

/** @returns {Frame} */
function account(index, choices) {
  const {limit,drop,cash} = accounts[index]
  const log = []
  if (!choices.length) return {
    story:'股价 100 元。你另有现金 ' + format(cash) + '，希望从现在到股价跌到 ' + format(100-drop) +
      '时，合计少掉的钱不超过 ' + format(limit) + '。只算这段下跌和新买一笔的 3 元费用。',
    prompt:'先选现在手里已经有多少。',choices:['已有 1 股','已有 3 股'],log
  }
  const held = choices[0] ? 3 : 1
  const start = cash + held*100
  const risk = held*drop
  const unchanged = '原来的 ' + held + ' 股会少 ' + format(risk) + '，账户还剩 ' + format(start-risk) + '。'
  log.push('每股再跌 ' + format(drop) + '，如果没加买，' + unchanged)
  const room = limit-risk
  const byLoss = Math.floor((room-3)/drop)
  const byCash = Math.floor((cash-3)/100)
  const max = Math.min(byLoss,byCash)
  if (choices.length === 1) return {
    account:{start, now:start, floor:start-limit, note:'买入前'},
    story:'还能承受少 ' + format(room) + '，现金有 ' + format(cash) + '。新买每股 100 元，每股可能再跌 ' +
      format(drop) + '。只要新买，就要把 3 元也算进去。',
    prompt:'试加几股？',choices:['不加','加 2 股','加 3 股'],log
  }
  const add = [0,2,3][choices[1]]
  const fee = add ? 3 : 0
  const needed = add*100+fee
  const loss = (held+add)*drop+fee
  const fits = needed<=cash && loss<=limit
  // 买不起时不能假装已经买进，仍按原持股量估算。
  const balance = {start, now:start - (needed <= cash ? loss : risk), floor:start-limit,
    note:needed <= cash ? '假设跌到 ' + (100-drop) + ' 元' : '钱不够，按原股数估算'}
  log.push(add ? '试算加 ' + add + ' 股，要花 ' + format(needed) + '。假如买成，连费用共少 ' + format(loss) + '。'
    : '不加，不收买入费。' + unchanged)
  if (choices.length === 2) return {
    account:balance,
    story:(add ? '加 ' + add + ' 股要花 ' + format(needed) + '，假如买成，跌后共少 ' + format(loss) + '。'
      : '不加，不收买入费。' + unchanged) +
      '手里有 ' + format(cash) + '，能接受少 ' + format(limit) + '。',
    prompt:'刚才的股数同时满足这两个条件吗？',choices:['满足','至少一项不满足'],log
  }
  const ok = (choices[2]===0) === fits
  const result = needed > cash ? '差 ' + format(needed-cash) + '，没买成。' + unchanged +
    (loss > limit ? '就算买成也会超出上限 ' + format(loss-limit) + '。' : '')
    : loss > limit ? '钱够，但损失超出 ' + format(loss-limit) + '。' : '现金够，损失也没超过上限。'
  log.push((ok ? '判断对了。' : '再看两个条件。') + result)
  return {
    account:balance, response:{ok,text:result},
    story:'留出 3 元费用，按现金最多加 ' + byCash + ' 股，按损失最多加 ' + byLoss + ' 股。取小的数，最多加 ' + max +
      ' 股。如果再多 1 股，要花 ' + format((max+1)*100+3) + '，合计可能少 ' + format((held+max+1)*drop+3) + '。',
    prompt:'点「从头再试」，只把已有 ' + held + ' 股改成 ' + (held===1 ? 3 : 1) +
      ' 股。换账户时，现金、跌幅和上限都会变。',choices:[],log
  }
}

/** @returns {Frame} */
function resolve(index, choices) {
  const log = []
  const final = index ? 108 : 65
  if (!choices.length) return {
    account:{start:400,now:400},
    story:'每股 100 元，准备买 2 股。另留 200 元现金。先不计费用。你决定跌到某个价钱或更低时，尝试把手里的全部卖掉。',
    prompt:'先把触发价写进计划。',choices:['90 元','80 元'],log
  }
  const trigger = choices[0] ? 80 : 90
  log.push('定在 ' + format(trigger) + '尝试卖完。原来的 2 股共花 200 元。')
  if (choices.length === 1) return {
    account:{start:400,now:390,floor:200+2*trigger},
    story:'刚买完，价钱就跌到 95 元。你想尽快回本。还没到写好的 ' + format(trigger) + '。',
    order:picked => picked ? {side:'buy',quantity:2,price:95} : null,
    prompt:'你会再拿出钱吗？',choices:['保留现金','按 95 元再买 2 股'],log
  }
  const added = choices[1] ? 2 : 0
  const shares = 2+added
  const spent = 200+added*95
  const actual = trigger-2
  const floor = 400-spent+trigger*shares
  log.push('现有 ' + shares + ' 股，回本价 ' + format(spent/shares) + '，还剩现金 ' + format(400-spent) + '。')
  if (choices.length === 2) return {
    account:{start:400,now:400-spent+actual*shares,floor},
    story:'价格继续下跌，直接越过 ' + format(trigger) + '，跳到了 ' + format(actual) +
      '。现在只找到愿按 ' + format(actual) + '买走你全部 ' + shares + ' 股的人。',
    order:picked => picked ? {side:'sell',quantity:shares,pending:true,description:'等到最后一笔再卖，价格还不知道。'} :
      {side:'sell',quantity:shares,price:actual},
    prompt:'计划写的是到 ' + format(trigger) + '或更低时尝试卖完。你会怎么做？',choices:['照计划卖','再等等，最后再卖'],log
  }
  const follow = actual*shares-spent
  const wait = final*shares-spent
  const result = choices[2] ? wait : follow
  log.push('你按 ' + format(choices[2]?final:actual) + '卖完，' + outcome(result) + '。连同现金共有 ' + format(400+result) + '。')
  return {
    account:{start:400,now:400+result,floor,note:'已卖出'},
    story:'最后每股值 ' + format(final) + '。按计划卖' + outcome(follow) + '，等到最后卖' + outcome(wait) +
      '。同样的决定，换一段走势结果就可能反过来。',
    prompt:'保持卖出时机不变，回去只改补仓那一步。回本价、剩余现金和最后的结果分别怎么变？',choices:[],log
  }
}

/** @type {Record<string,StoryModel>} */
export const tradingStories = {
  F5:{title:'两位卖家的报价',variants:['第一组报价','换一组报价'],steps:3,frame:order},
  F6:{title:'周五还剩多少钱',variants:['第一组卖价','换一组卖价'],steps:3,frame:receipts},
  F7:{title:'再买几股之前',variants:['第一份账户','换一份账户'],steps:3,frame:account},
  F8:{title:'那天我写了一条计划',variants:['第一段走势','换一段走势'],steps:3,frame:resolve}
}
