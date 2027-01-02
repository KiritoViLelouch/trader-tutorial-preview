import {scenario} from './us-ledger.js'

const notes = [
  "消息是假的。你没有去追，只付了自己算好的价。",
  "一觉醒来，每股多付了 4 美元，为的是一个没有人证实的消息。",
  "晚了一天，消息弄清楚了，还少付了 1 美元一股。有时候等一天，会买得更贵。",
  "你没有赚，也没有亏。要是你照着自己写的理由没有买，就做对了。",
  "你原来是看懂了公司才想买。消息是假的，公司有没有变？先问这一句，再卖。"
]
const next = [
  ["买到了的：", "明天按 39 美元，全部卖掉", "继续拿着"],
  ["没有写的：", "明天按 39 美元，买 25 股", "还是不买"]
]

export const story = scenario({
  title:"睡觉以前，听到一个好消息",
  intro:"你有 1,500 美元，一年里用不到。一家你看懂了的公司，今天收在 40 美元，你算过，最多肯付 40 美元。晚上，网上说它要被大公司用高价买走，消息还没有人证实。你要去睡了。只买整股，不算税和费用。",
  first:["今晚怎么写？", "最高 40 美元，买 25 股，明天白天有效", "不写最高价，明天一开盘就买 25 股", "今晚不写，明天看清楚再说"],
  news:"第二天一开盘是 44 美元。到了中午，公司说：“没有这回事。”股价掉下来，收盘 39 美元。写了最高 40 美元的，中途在 40 美元买到了。不写最高价的，一开盘就买在 44 美元。第二天晚上：（第三天一开盘，正好也是 39 美元。）",
  second:[next[0], next[0], next[1]],
  outcomes:["公司丢了一个大客人，跌到 30 美元。", "公司的生意越来越好，涨到 50 美元。"],
  position(pick,action,group) {
    const start = 1500
    const early = pick===0 || pick===1 ? 25 : 0
    const trade = action===0 ? (early ? -early : 25) : 0
    return {start,cash:start-early*(pick===0 ? 40 : 44)-trade*39,
      shares:early+trade,price:action==null ? 39 : group ? 50 : 30}
  },
  result(pick,action,group) {
    if (pick===2) return [action ? '你一直没有买。' : '你按 39 美元买了 25 股。',notes[2+action]]
    const line = '你按 '+(pick ? 44 : 40)+' 美元买了 25 股，'+(action ? '一直拿着。' : '按 39 美元卖掉了。')
    return [line,notes[pick]+(action ? '' : notes[4])]
  }
})
