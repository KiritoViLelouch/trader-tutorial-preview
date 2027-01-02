import {scenario} from './us-ledger.js'

const notes = [
  "卖得比 45 美元低，可是卖掉了。后来怎么走，和你没有关系了。",
  "你又回到了原来的地方，每股还多花了 1 美元。",
  "单子没有卖掉，你看到了，自己改了主意。",
  "没有人肯出 44 美元，你就一路拿到了 30 美元。",
  "它涨回 44 美元，终于有人肯出你要的价，就卖掉了。后面涨到 55 美元，已经没有你的份。",
  "没有单子替你卖，是你看到消息，自己拿的主意。后面怎么走，和你没有关系了。",
  "没有人替你喊停。",
  "这一次等到了。那天在机场，没有人能告诉你会等到。"
]
const next = [
  ["已经卖掉的：", "按 42 美元，买回 10 股", "不买了"],
  ["没有卖掉的：", "撤掉单子，按 42 美元卖掉", "不动，让单子接着等"],
  ["没有挂单的：", "按 42 美元卖掉", "继续拿着"]
]

export const story = scenario({
  title:"出门三个星期，卖单怎么写？",
  intro:"你有 10 股，每股 50 美元，一共 500 美元。明天你要出门三个星期，很少能看手机。你另外还有一点零钱。单子会一直留着，直到卖掉，或者你自己撤掉。不算税和费用。",
  first:["出门以前怎么写？", "跌到 45 美元就卖，不写最低价", "跌到 45 美元开始卖，最低 44 美元", "不挂单，回来再看"],
  news:"第四天夜里出了坏消息，一开盘是 41 美元，买的人也出 41 美元。没写最低价的，10 股都卖在 41 美元。写了最低 44 美元的，没有卖掉，单子还在等。你在机场看到消息的时候，是 42 美元。",
  second:[next[0], next[1], next[2]],
  outcomes:["再也没有回到 44 美元，一直跌到 30 美元。", "慢慢涨回来，先到 44 美元，后来到了 55 美元。还挂着最低 44 美元那张单子的，涨到 44 美元的时候就卖掉了。"],
  position(pick,action,group) {
    const start = 500
    const price = pick==null ? 50 : action==null ? 42 : group ? 55 : 30
    if (pick===0) {
      const proceeds = 10*41
      const shares = action===0 ? 10 : 0
      const added = Math.max(0,shares*42-proceeds)
      return {start,cash:proceeds+added-shares*42,shares,price,added}
    }
    const sale = action===0 ? 42 : pick===1 && action===1 && group ? 44 : 0
    return {start,cash:10*sale,shares:sale ? 0 : 10,price}
  },
  result(pick,action,group) {
    if (pick===0) return ['你按 41 美元卖掉了 10 股，'+(action ? '没有再买。' : '按 42 美元买回了 10 股。'),notes[1-action]]
    const line = !action ? '你按 42 美元卖掉了 10 股。' :
      pick===1 && group ? '你按 44 美元卖掉了 10 股。' : '你一直拿着 10 股。'
    return [line,notes[(pick===1 ? 2 : 5)+(action ? 1+group : 0)]]
  }
})
