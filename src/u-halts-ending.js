import {scenario} from './us-ledger.js'

const notes = [
  "一个早上少了 640 美元。没有跌停价，也没有人先问过你。",
  "同样的消息，你只少了 160 美元。买得少，晚上睡得着。",
  "结果和你想的不一样，你就走了。",
  "这一次等到了。第一组里，同样一直拿着，40 美元只剩下 12 美元。",
  "便宜了四成，可是还要再赌一次试验。",
  "你看完了结果，一分钱也没有动。"
]
const next = [
  ["买了的：", "按 24 美元全部卖掉", "继续拿着"],
  ["没有买的：", "花 960 美元买 40 股", "还是不买"]
]

export const story = scenario({
  title:"新药公布结果的前一天",
  intro:"你有 2,000 美元，几个月里用不到。一家公司只做一种新药，现在 40 美元一股，明天一早公布结果。不算税和费用。",
  first:["今天怎么做？", "买 40 股，花 1,600 美元", "买 10 股，花 400 美元", "不买，等结果出来再看"],
  news:"第二天一早公布：药只对一部分病人有用，还要再试。一开盘就是 24 美元，中间停了两次，收盘还是 24 美元。",
  second:[next[0], next[0], next[1]],
  outcomes:["第二次试验也没有通过，只有 12 美元。", "第二次试验通过了，涨到 45 美元。"],
  position(pick,action,group) {
    const start = 2000
    const early = [40,10,0][pick] ?? 0
    const trade = action===0 ? (early ? -early : 40) : 0
    return {start,cash:start-early*40-trade*24,shares:early+trade,
      price:action==null ? 24 : group ? 45 : 12}
  },
  result(pick,action,group) {
    if (pick===2) return [action ? '你没有买。' : '你按 24 美元买了 40 股。',notes[4+action]]
    const line = '你按 40 美元买了 '+(pick ? 10 : 40)+' 股，'+(action ? '一直拿着。' : '按 24 美元卖掉了。')
    return [line,notes[pick]+(action ? (group ? notes[3] : '') : notes[2])]
  }
})
