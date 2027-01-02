import {scenario} from './us-ledger.js'
import {format} from './story.js'

function holdings(pick,action,group) {
  const cash = (pick===2 ? 2000 : 0)+(action===0 ? 700 : 0)
  const company = action===0 ? 0 : action==null ? 700 : 700*(group ? 150 : 80)/100
  const rate = action==null ? 100 : pick===0 ? (group ? 125 : 90) : (group ? 110 : 105)
  const fund = [1760,1940,0][pick]*rate/100
  return {cash,company,fund}
}

const notes = [
  "看起来是两样东西，其实你有 1,500 美元压在甲一家身上，正好一半。",
  "甲跌了三成，基金只跌了一点点。钱散开了，这一下就没有那么疼。",
  "现金没有跌，也没有涨。",
  "甲后来涨到 1,050 美元，比你当初买的还高，你没有赶上。那天，没有人知道会这样。",
  "甲还在往下走，你一直拿着。"
]
const next = [
  ["三种放法都一样选：", "把甲全部卖掉，留着现金", "都不动"]
]

export const story = scenario({
  title:"已经有芯片股了，剩下的钱放哪里？",
  intro:"你有 3,000 美元。1,000 美元已经买了一家芯片公司，叫它甲。还有 2,000 美元没有用，几年里都用不到。不算税和费用。",
  first:["2,000 美元怎么放？", "买芯片基金，里面甲占四分之一", "买五百家大公司的基金，里面甲占得很少", "先留着现金"],
  news:"一个月以后，甲丢了最大的客人，跌了 30%，只剩 700 美元。芯片基金跌了 12%，剩 1,760 美元。五百家的基金跌了 3%，剩 1,940 美元。",
  second:[next[0], next[0], next[0]],
  outcomes:["芯片卖不出去。甲又跌了 20%，芯片基金跌了 10%，五百家的基金涨了 5%。", "芯片又好起来了。甲涨了 50%，芯片基金涨了 25%，五百家的基金涨了 10%。"],
  position(pick,action,group) {
    const start = 3000
    const shares = 0, price = 0
    if (pick==null) return {start,cash:2000,shares,price,value:1000}
    const {cash,company,fund} = holdings(pick,action,group)
    return {start,cash,shares,price,value:company+fund}
  },
  result(pick,action,group) {
    const {company,fund} = holdings(pick,action,group)
    const line = (action ? '手里的甲还值 '+format(company,'美元') : '你把甲卖了 700 美元')+
      (pick===2 ? '，没有买基金。' : '，基金值 '+format(fund,'美元')+'。')
    return [line,notes[pick]+(action===group ? '' : notes[action ? 4 : 3])]
  }
})
