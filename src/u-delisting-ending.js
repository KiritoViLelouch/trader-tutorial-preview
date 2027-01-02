import {scenario} from './us-ledger.js'

const notes = [
  "那天收在 28 美元，新闻会说它涨了四成。你是 32 美元买的，那天就少了 4 美元一股。",
  "同一天，晚几个小时，每股少付了 4 美元。有时候也会反过来。",
  "你多知道了两件事：收入多了，还在亏钱。知道了，也不能保证会涨。",
  "喜欢一家公司，不一定要买它的股票。",
  "后来它真的赚钱了，你没有等到。你卖的时候，还看不出来。"
]
const next = [
  ["买了的：", "按 26 美元，全部卖掉", "继续拿着"],
  ["没有买的：", "按 26 美元，买 30 股", "还是不买"]
]

export const story = scenario({
  title:"很热的新股，第一天要不要抢？",
  intro:"你有 1,000 美元，一年里用不到。一家你很喜欢的公司今天上市，发行价是 20 美元，你没有分到。一开盘，已经 32 美元。最多买 30 股。只买整股，不算税和费用。",
  first:["今天怎么做？", "一开盘，按 32 美元买 30 股", "先等等，快收盘的时候再买 30 股", "先不买，看几次业绩再说"],
  news:"快收盘的时候是 28 美元，那天也收在 28 美元。五个月以后，公司公布了两次业绩，收入多了，可是还在亏钱。股价是 26 美元。下个月，锁定期就满了，很多原来的股东可以卖。",
  second:[next[0], next[0], next[1]],
  outcomes:["很多人卖，公司也越亏越多，跌到 14 美元。", "卖的人没有那么多，公司第一次赚了钱，涨到 36 美元。"],
  position(pick,action,group) {
    const start = 1000
    if (pick==null) return {start,cash:start,shares:0,price:32}
    const early = pick===2 ? 0 : 30
    const trade = action===0 ? (early ? -early : 30) : 0
    return {start,cash:start-early*(pick===0 ? 32 : 28)-trade*26,
      shares:early+trade,price:action==null ? 26 : group ? 36 : 14}
  },
  result(pick,action,group) {
    if (pick===2) return [action ? '你一直没有买。' : '你按 26 美元买了 30 股。',notes[2+action]]
    const line = '你按 '+(pick ? 28 : 32)+' 美元买了 30 股，'+(action ? '一直拿着。' : '按 26 美元卖掉了。')
    return [line,notes[pick]+(!action && group ? notes[4] : '')]
  }
})
