import {scenario} from './us-ledger.js'

const notes = [
  "多付了 2 美元一股，到账只有 1.40 美元。赶着买，每股先少了 0.60 美元。",
  "没有分红，可是买得便宜。算下来，比赶着买的人还多了 12 美元。",
  "等了一个星期，比除息那天多付了 1 美元一股。",
  "没有分红，也没有涨跌。你没有少掉什么。",
  "以前年年分红，不能保证以后也分。"
]
const next = [
  ["买了的：", "按 49 美元，全部卖掉", "继续拿着"],
  ["没有买的：", "按 49 美元，买 20 股", "还是不买"]
]

export const story = scenario({
  title:"明天除息，今天要不要赶着买？",
  intro:"你有 1,000 美元。有一家公司，今天每股 50 美元，明天除息，每股分 2 美元，你的分红要先扣 30%。不算别的费用，也只买整股。",
  first:["怎么做？", "今天按 50 美元，买 20 股", "明天除息以后，按 48 美元买 20 股", "先不买"],
  news:"一个星期以后，分红发了。今天就买的，到账 28 美元。股价是 49 美元。",
  second:[next[0], next[0], next[1]],
  outcomes:["公司的生意差了，宣布以后不分红了，跌到 40 美元。", "生意很好，涨到 57 美元。"],
  position(pick,action,group) {
    const start = 1000
    const early = pick===0 || pick===1 ? 20 : 0
    const dividend = pick===0 ? early*2*70/100 : 0
    const trade = action===0 ? (early ? -early : 20) : 0
    const cash = start-early*(pick===0 ? 50 : 48)+dividend-trade*49
    return {start,cash,shares:early+trade,price:action==null ? 49 : group ? 57 : 40}
  },
  result(pick,action,group) {
    if (pick===2) return [action ? '你没有买，也没有分红。' : '你按 49 美元买了 20 股，没有分红。',notes[2+action]]
    const line = (pick ? '你按 48 美元买了 20 股，没有分红。' : '你按 50 美元买了 20 股，分红到账 28 美元。')+
      (action ? '你一直拿着。' : '你按 49 美元全卖了。')
    return [line,notes[pick]+(action && !group ? notes[4] : '')]
  }
})
