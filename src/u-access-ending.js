import {scenario} from './us-ledger.js'

const notes = [
  "里面的股票没有跌。你亏掉的，全是当初买贵的钱。",
  "股票跌了，当初买贵的钱也没有了，两样加在一起亏。",
  "里面的股票涨了两成，你只赚了一成。差的那一成，是当初买贵的。",
  "等了一个月，每份少付了 8 分钱。",
  "你没有赚，也没有亏。什么时候买，没有人在催你。"
]
const next = [
  ["买了的：", "全部卖掉", "继续拿着"],
  ["还没有买的：", "花 9,180 元买 9,000 份", "还是不买"]
]

export const story = scenario({
  title:"比净值贵，要不要赶着买？",
  unit:'元',
  intro:"你有 1 万元，几年里用不到，想让它跟着美国股票走。一只国内的美国股票基金，净值是 1 元，现在卖 1.10 元。不算费用。",
  first:["怎么做？", "买 9,000 份，花 9,900 元", "买 4,000 份，花 4,400 元", "先不买，等它没有那么贵"],
  news:"一个月以后，里面的股票没有怎么动，净值还是 1 元。基金公司又开始按净值卖新的份额，抢的人少了，价钱掉到 1.02 元。",
  second:[next[0], next[0], next[1]],
  outcomes:["美国股票跌了，净值和价钱都是 0.85 元。", "美国股票涨了，净值 1.20 元，价钱 1.21 元。"],
  position(pick,action,group) {
    const start = 10000
    const early = [9000,4000,0][pick] ?? 0
    const late = pick===2 && action===0 ? 9000 : 0
    const sold = action===0 ? early : 0
    const cash = start - early*110/100 + (sold-late)*102/100
    const price = action==null ? 1.02 : group ? 1.21 : 0.85
    return {start,cash,shares:early-sold+late,price}
  },
  result(pick,action,group) {
    const bought = pick===2 ? (action ? '你一直没买。' : '你按 1.02 元买了 9,000 份。') :
      '你按 1.10 元买了 '+(pick ? '4,000' : '9,000')+' 份，'+(action ? '一直拿着。' : '按 1.02 元卖掉了。')
    return [bought,notes[pick===2 ? 3+action : action ? 1+group : 0]]
  }
})
