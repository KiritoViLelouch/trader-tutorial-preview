import {scenario} from './us-ledger.js'

const notes = [
  "赚的比大家想的多，还是跌了。大家看的是后面三个月。",
  "少掉的，正好是全部留着的一半。多出来的，也会是一半。",
  "今晚的消息和你没有关系。后来涨了跌了，也没有关系。",
  "你看完了业绩才买。可是下三个月会怎么样，还是要等。",
  "公司那天说得比较小心，后来做得更好。那天晚上，没有人看得出来。"
]
const next = [
  ["手里还有的：", "按 44 美元，全部卖掉", "继续拿着"],
  ["全部卖掉了的：", "按 44 美元，买回 30 股", "不买了"]
]

export const story = scenario({
  title:"公布业绩以前，留多少过夜？",
  intro:"你有 30 股溪石公司，现在每股 50 美元，一共 1,500 美元。今天收盘以后，它公布业绩，收盘以前都可以按 50 美元卖掉。不算税和费用。",
  first:["收盘以前怎么做？", "全部留着", "卖掉 15 股，留 15 股", "全部卖掉"],
  news:"晚上公布了：收入和赚的钱都比大家想的多，可是公司说，下三个月会比大家想的差。第二天一开盘，是 44 美元。",
  second:[next[0], next[0], next[1]],
  outcomes:["真的变差了，客人少了很多，跌到 38 美元。", "没有那么差，新产品卖得很好，涨到 58 美元。"],
  position(pick,action,group) {
    const start = 1500
    const kept = pick==null ? 30 : 30-pick*15
    const trade = action===0 ? (kept ? -kept : 30) : 0
    return {start,cash:(30-kept)*50-trade*44,shares:kept+trade,
      price:pick==null ? 50 : action==null ? 44 : group ? 58 : 38}
  },
  result(pick,action,group) {
    if (pick===2) return ['你按 50 美元全部卖掉，'+(action ? '没有再买。' : '按 44 美元买回了 30 股。'),notes[3-action]]
    const line = (pick ? '你按 50 美元卖掉了 15 股，剩下的 15 股' : '你把 30 股都留到第二天，')+
      (action ? '一直拿着。' : '按 44 美元卖掉了。')
    return [line,notes[pick]+(action && group ? notes[4] : '')]
  }
})
