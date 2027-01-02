import {difference} from './trial-outcome.js'

export function outcome(first,second,group,unit,notes) {
  const cash=first===2?6000:4000
  const auto=first===1?2000:0
  const fund=10000-cash-auto
  // 正数是卖出基金，负数是把多余的钱换成基金。
  const sold=second?0:5000-cash
  const invested=fund*0.9+auto*0.6-sold
  const value=cash+sold-5000+Math.round(invested*(group?1.1:0.8))
  const summary='交完学费以后，还剩 '+value.toLocaleString('en-US')+' '+unit+'。和没有跌时的 5,000 '+unit+' 比，'+difference(value-5000,unit)
  const remarks=[first===2?notes[3][0]:second?notes[1][group]:notes[0][0]]
  if (first===1) remarks.push(notes[2][0])
  if (first===2 && !second) remarks.push(notes[4][0])
  return {value,summary,notes:remarks}
}
