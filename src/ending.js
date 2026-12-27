import {closingPayout, tradeDelta} from './art-math.js'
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

/** @type {Record<string, StoryModel>} */
export const endings = {
  F2:{title:'再开一次店',variants:['第一家店','换一家店'],steps:3,frame:shop}
}
