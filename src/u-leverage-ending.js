import {scenario} from './us-ledger.js'

const notes = [
  "跌到 19 美元，200 股值 3,800 美元，欠 3,000 美元，你自己只剩 800 美元，不到 950 美元。券商把股票全部卖掉了。",
  "后来涨到 33 美元，你看对了，可是已经没有股票了。",
  "跌了不到三成，你自己的钱少了一半还多。好在还剩 1,400 美元。",
  "同一只股票，同一条路。没有欠钱，你就等得到。",
  "看错了，少了一半。可是没有人来催你，也没有欠谁。",
  "少了 800 美元，后面的事和你没有关系了。"
]
const next = [
  ["买了的：", "按 22 美元，全部卖掉，欠的先还清", "继续拿着"],
  ["没有买的：", "不借钱，按 22 美元买 100 股", "还是不买"]
]

export const story = scenario({
  title:"看好它，要不要借钱多买一点？",
  intro:"你有 3,000 美元，一年里用不到。有一只股票 30 美元，你很看好。券商肯再借你 3,000 美元，要你自己的钱一直占股票的 25% 或者更多，不够就把股票全部卖掉。不算利息和费用。",
  first:["怎么做？", "不借钱，买 100 股", "借 3,000 美元，买 200 股", "先不买"],
  news:"两个月以后，跌到 22 美元。",
  second:[next[0], next[0], next[1]],
  outcomes:["一开盘就跳到 19 美元。又跌到 15 美元，一直没有起来。", "一开盘就跳到 19 美元。后来涨到 33 美元，比你看好的那天还高。"],
  position(pick,action,group) {
    const start = 3000
    let debt = pick===1 ? 3000 : 0
    let shares = [100,200,0][pick] ?? 0
    let cash = start+debt-shares*30
    if (action===0 && !shares) {
      shares=100
      cash-=shares*22
    } else if (action===0 || (action===1 && shares*19-debt < shares*19*0.25)) {
      cash += shares*(action===0 ? 22 : 19)-debt
      shares=0
      debt=0
    }
    return {start,cash,shares,debt,price:action==null ? 22 : group ? 33 : 15}
  },
  result(pick,action,group) {
    if (pick===2) return [action ? '你没有买，也没有借钱。' : '你没有借钱，按 22 美元买了 100 股。','']
    if (pick) return ['你按 30 美元买了 200 股，按 '+(action ? 19 : 22)+' 美元卖掉，还了 3,000 美元。',
      action ? notes[0]+(group ? notes[1] : '') : notes[2]]
    return ['你没有借钱，按 30 美元买了 100 股，'+(action ? '一直拿着。' : '按 22 美元卖掉了。'),
      notes[action ? (group ? 3 : 4) : 5]]
  }
})
