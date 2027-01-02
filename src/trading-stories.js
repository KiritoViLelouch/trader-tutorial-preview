import {format} from './story.js'

/** @typedef {import('./story-end.js').StoryFrame} Frame */
/** @typedef {import('./story-end.js').StoryModel} StoryModel */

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
  F7:{title:'再买几股之前',variants:['第一份账户','换一份账户'],steps:3,frame:account},
  F8:{title:'那天我写了一条计划',variants:['第一段走势','换一段走势'],steps:3,frame:resolve}
}
