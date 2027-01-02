import {scenario} from './us-ledger.js'

const notes = [
  "晚上人少，你比第二天一早少卖了 4 美元一股。可是后面的涨跌，都和你没有关系了。",
  "一卖一买，每股先少了 4 美元。",
  "你多等了一个晚上，人多了，卖的价也好了一些。这一次是这样，下一次也可能更低。",
  "45 美元买的赚了一点，50 美元买的还是亏的。",
  "你手里有 40 股，涨跌都是原来的两倍。",
  "坏消息是真的，后来它还在往下走。",
  "它涨回来了。那天晚上，没有人知道会这样。"
]
const next = [
  ["卖掉了的：", "按 47 美元，买回 20 股", "不买了"],
  ["手里还有的：", "按 47 美元，全部卖掉", "继续拿着"]
]

export const story = scenario({
  title:"睡觉以前，来了一个坏消息",
  intro:"你有 20 股，每股 50 美元，还有 1,000 美元现金，一共 2,000 美元。今天收盘也是 50 美元。收盘以后，公司公布业绩，比大家想的差。现在买卖的人很少：买的人最高出 43 美元，卖的人最低要 45 美元。不算税和费用。",
  first:["睡觉以前怎么做？", "按 43 美元，20 股全部卖掉", "不动，明天白天再看", "按 45 美元，再买 20 股"],
  news:"第二天常规时段一开盘，是 47 美元。",
  second:[next[0], next[1], next[1]],
  outcomes:["公司越做越差，跌到 40 美元。", "下一次业绩好起来了，涨到 56 美元。"],
  position(pick,action,group) {
    const start = 2000
    let shares = pick==null ? 20 : pick*20
    let cash = 1000 + (pick===0 ? 20*43 : pick===2 ? -20*45 : 0)
    if (action===0) {
      const trade = shares ? -shares : 20
      cash -= trade*47
      shares += trade
    }
    const price = pick==null ? 50 : action==null ? 47 : group ? 56 : 40
    return {start,cash,shares,price}
  },
  result(pick,action,group) {
    const night = ['你按 43 美元卖掉了 20 股。','你晚上没有买卖。','你按 45 美元又买了 20 股。'][pick]
    const next = pick===0 ? (action ? '你没有再买。' : '你按 47 美元买回了 20 股。') :
      (action ? '你一直拿着。' : '你按 47 美元全部卖掉了。')
    return [night+next,notes[[1-action,action ? 5+group : 2,3+action][pick]]]
  }
})
