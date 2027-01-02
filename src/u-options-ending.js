import {scenario} from './us-ledger.js'

const notes = [
  "你猜对了，业绩很好，股票也涨了。可是期权还是亏了四成多。",
  "248 美元，七天就全部没有了。",
  "这一次涨得够多，赚了。要是只涨到 52 美元，还是亏的。",
  "猜对了，赚了一点点。",
  "少了 5 美元。股票没有到期的日子，你还可以再等。",
  "赚了 20 美元，没有期权那么多，可是也没有担那么大的险。"
]
const next = [
  ["买了期权的：", "按 138 美元卖掉", "留到到期那天再卖"],
  ["买了股票的：", "按 51 美元，全部卖掉", "继续拿着"],
  ["没有买的：", "按 51 美元，买 5 股股票", "还是不买"]
]

export const story = scenario({
  title:"明天公布业绩，你看好它",
  intro:"你有 1,000 美元，几个月里用不到。一只股票今天 50 美元，明天公布业绩，你觉得会涨。有一张看涨期权，说好的价是 50 美元，七天以后到期，一张要 248 美元。不算税和费用。",
  first:["今天怎么做？", "花 248 美元，买 1 张期权", "花 250 美元，买 5 股股票", "先不买，等公布了再看"],
  news:"业绩很好，股票涨到 51 美元。期权却掉到 138 美元一张。",
  second:[next[0], next[1], next[2]],
  outcomes:["股票掉回 49 美元，期权什么都不值了。", "股票涨到 54 美元，期权卖了 400 美元。"],
  position(pick,action,group) {
    const start = 1000
    const price = action==null ? 51 : group ? 54 : 49
    if (pick===0) {
      const proceeds = action===1 ? Math.max(0,price-50)*100 : 138
      const value = action==null ? proceeds : 0
      return {start,cash:start-248+proceeds-value,value,shares:0,price}
    }
    const early = pick===1 ? 5 : 0
    const trade = action===0 ? (early ? -early : 5) : 0
    return {start,cash:start-early*50-trade*51,shares:early+trade,price}
  },
  result(pick,action,group) {
    if (pick===0) {
      const got = action ? Math.max(0,(group ? 54 : 49)-50)*100 : 138
      return ['你买期权花了 248 美元，最后拿回 '+got+' 美元。',notes[action ? 1+group : 0]]
    }
    if (pick===2 && action) return ['你没有花钱。','']
    const amount = (pick===2 ? 51 : 50)*5
    const got = (pick===2 || action ? (group ? 54 : 49) : 51)*5
    return ['你买股票花了 '+amount+' 美元，'+(action || pick===2 ? '手里的股票值 ' : '卖掉拿回 ')+got+' 美元。',
      pick===2 ? '' : notes[action ? 4+group : 3]]
  }
})
