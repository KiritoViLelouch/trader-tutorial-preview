import {scenario} from './us-ledger.js'

const notes = [
  "赚到了，也犯规了。买乙的钱还没有到，券商记了你一次。赚了钱，不能抵掉这一次。",
  "没有犯规。钱星期二到了，乙就付清了，后来是赚是亏，看乙自己。",
  "多等一天，少买了 2 股，还剩 14 美元。换来的是，买到就能随时卖。",
  "价钱变了，你也跟着改了主意。没有规定说，等了就一定要买。",
  "你没有跟着乙跑，甲涨了一点就卖了。后面谁涨谁跌，都和你没有关系。",
  "你没有跟着乙跑。后来怎么样，看甲。"
]
const next = [
  ["马上买了乙的：", "星期一下午，按 23 美元全部卖掉", "先不卖"],
  ["等钱到了的：", "星期二按 22 美元，买 13 股乙", "太贵了，不买"],
  ["留着甲的：", "星期二按 31 美元，全部卖掉", "继续留着"]
]

export const story = scenario({
  title:"想换一只，要不要等一天？",
  intro:"星期一早上，你的现金账户里有 10 股甲，早就付清了，每股 30 美元，一共 300 美元，没有别的钱。你想换成乙，乙现在 20 美元一股。卖甲的钱，要星期二才到。券商让你先用着。只买整股，不算税和费用。",
  first:["怎么做？", "马上卖甲，买 15 股乙", "卖掉甲，等钱到了再买乙", "不换，留着甲"],
  news:"接下来，乙涨得很快。星期一下午 23 美元，星期二 22 美元。甲星期二是 31 美元。",
  second:[next[0], next[1], next[2]],
  outcomes:["乙 16 美元，甲 28 美元。", "乙 26 美元，甲 33 美元。"],
  position(pick,action,group) {
    const start = 300
    if (pick==null) return {start,cash:0,shares:10,price:30}
    const sold = action===0
    if (pick===2) return {start,cash:sold ? 10*31 : 0,shares:sold ? 0 : 10,
      price:action==null ? 31 : group ? 33 : 28}
    const shares = pick===0 ? (sold ? 0 : 15) : (action===0 ? 13 : 0)
    const cash = pick===0 ? (sold ? 15*23 : 0) : start-shares*22
    return {start,cash,shares,price:action==null ? 23 : group ? 26 : 16}
  },
  result(pick,action,group) {
    const line = ['你按 30 美元卖了甲，按 20 美元买了乙，'+(action ? '一直拿着。' : '按 23 美元卖了乙。'),
      '你按 30 美元卖了甲，'+(action ? '没有买乙。' : '按 22 美元买了乙。'),
      action ? '你一直留着甲。' : '你按 31 美元卖了甲。'][pick]
    return [line,notes[pick*2+action]]
  }
})
