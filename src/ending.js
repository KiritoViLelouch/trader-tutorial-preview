import {closingPayout, tradeDelta, returnPercent, recoveryPercent} from './art-math.js'
import {format} from './story.js'

/** @typedef {import('./story-end.js').StoryModel} StoryModel */
/** @typedef {import('./story-end.js').StoryFrame} Frame */

const teaYears = [
  {perShare:100, offer:900, proceeds:80000},
  {perShare:50, offer:850, proceeds:150000}
]

/** @returns {Frame} */
function shop(index, choices) {
  const log = []
  const {perShare,offer,proceeds} = teaYears[index]
  const cost = 1000
  if (!choices.length) return {
    story:'一家新茶铺想凑齐开店的钱。它把公司分成 100 股，每股 1,000 元。这笔钱可以全部亏掉。这里先不算税和买卖费用。',
    prompt:'你拿多少份？',choices:['买 2 股','买 5 股'],log
  }
  const count = choices[0] ? 5 : 2
  const invested = count * cost
  const dividend = count * perShare
  log.push('付出 ' + format(invested) + '，拥有茶铺的 ' + count + '%。')
  if (choices.length === 1) return {
    story:'第一年结束。店里决定拿 ' + format(perShare * 100) + ' 分给全部 100 股。你有 ' + count + ' 股。',
    prompt:'你能分到多少钱？',choices:[format(perShare),format(dividend)],log
  }
  log.push((choices[1] ? '算对了。' : '别只算一股。') + '每股 ' + format(perShare) + '，你共领到 ' + format(dividend) + '。')
  if (choices.length === 2) return {
    story:'分完钱后，有人愿意每股出 ' + format(offer) + ' 买走你的股票。茶铺接下来可能赚，也可能赔。',
    prompt:'现在怎么做？',choices:['全部卖掉','只卖 1 股','都留着'],log
  }
  const sold = choices[2] === 0 ? count : choices[2] === 1 ? 1 : 0
  const held = count - sold
  const difference = tradeDelta(cost,offer,sold)
  log.push('转卖 ' + sold + ' 股，收回 ' + format(sold*offer) + '，这部分差价 ' + format(difference) + '。还持有 ' + held + ' 股。')
  const pool = closingPayout(proceeds,4).owners
  const behind = pool / 100 * held
  const net = behind + sold*offer + dividend - invested
  log.push('关店分回 ' + format(behind) + '。合计收到 ' + format(behind+sold*offer+dividend) + '，减去买时花的 ' + format(invested) + '。')
  return {
    story:'第二年店主决定关店。卖掉东西一共得到 ' + format(proceeds) +
      '，付完 5 万元欠款，每股还能分回 ' + format(pool/100) + '。你余下的 ' + held + ' 股分到 ' + format(behind) + '。',
    prompt:'算上分红和转卖，你' + (net > 0 ? '赚了 ' : net < 0 ? '亏了 ' : '不赚不亏') +
      (net ? format(Math.abs(net)) : '') + '。换一次选择，结果会怎么变？', choices:[],log
  }
}

/** @returns {Frame} */
function priceWalk(index, choices) {
  const dayTwo = index ? 8 : 12
  const dayThree = index ? 15 : 5
  const qty = choices[0] ? 6 : 1
  const units = qty + ' 股'
  const log = []
  if (!choices.length) return {
    story:'晴天茶铺每股 10 元。这一次，先定股数再决定哪天卖。没有额外收支。',
    prompt:'第一天买多少？',choices:['买 1 股','买 6 股'],log
  }
  log.push('买入 ' + units + '，花了 ' + format(10*qty) + '。')
  const today = tradeDelta(10,dayTwo,qty)
  if (choices.length === 1) return {
    story:'第二天，有人想出每股 ' + format(dayTwo) + '。你手里的 ' + units + ' 现在值 ' + format(dayTwo*qty) + '。',
    prompt:'你接受这个价格，还是留到明天再卖？', choices:['今天全卖','明天全卖'], log
  }
  const late = choices[1] === 1
  const exit = late ? dayThree : dayTwo
  const profit = tradeDelta(10,exit,qty)
  const rate = returnPercent(profit,10*qty)
  const answer = rate + '%'
  const distraction = (late ? returnPercent(today,10*qty) : returnPercent(tradeDelta(10,dayThree,qty),10*qty)) + '%'
  const options = late ? [distraction,answer] : [answer,distraction]
  log.push('第二天' + (late ? '没卖，当天的账面盈亏是 ' : '卖完，盈亏确定为 ') + format(today) + '。')
  if (choices.length === 2) return {
    story:'第三天，股价到了 ' + format(dayThree) + '。' +
      (late ? '你按这个价格卖完了。' : '你昨天已经卖完。'),
    prompt:'按自己卖出的价钱算，收益率是多少？',choices:options,log
  }
  log.push('你选了 ' + options[choices[2]] + '。卖价 ' + format(exit) + '，每股盈亏 ' + format(exit-10) + '。')
  return {
    story:(options[choices[2]] === answer ? '算对了。' : '用卖掉那天的价格来算。') + '收到 ' + format(exit*qty) +
      '，减去 ' + format(10*qty) + '，盈亏是 ' + format(profit) + '。除以买入时花的钱，收益率是 ' + answer + '。',
    prompt:profit < 0 ? '把收回的钱变回原来的金额，还得涨 ' + recoveryPercent(exit,10) + '%。' :
      '收益率相同，股数不同，赚的钱也不同。换个股数试试。',choices:[],log
  }
}

/** @type {Record<string, StoryModel>} */
export const endings = {
  F2:{title:'再开一次店',variants:['第一家店','换一家店'],steps:3,frame:shop},
  F4:{title:'哪一天卖？',variants:['第一段行情','换一段行情'],steps:3,frame:priceWalk}
}
