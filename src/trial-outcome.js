const money=(amount,unit)=>amount.toLocaleString('en-US')+' '+unit
export function difference(value,unit) {
  return value ? (value>0?'多了 ':'少了 ')+money(Math.abs(value),unit)+'。':'没有多，也没有少。'
}

// 前两章都是 100 股。第三种选择在第二步才可能买入。
export function trade(first,second,group,unit,notes,chapter) {
  const wait=first===2
  const sold=!wait && !second
  const company=chapter===1 ? (first===0?'甲':'乙') : ''
  const entry=chapter===1 ? 24:20
  const middle=chapter===1 ? (first===0?30:23):24
  const end=chapter===1 ? (first===0?[15,38]:[27,21])[group]:[12,30][group]
  const cost=wait?middle:entry
  const shares=wait && second ? 0:100
  const value=shares ? shares*((sold?middle:end)-cost) : 0
  const index=chapter===1 ? first*2+second : [0,1,2,2,3,4][first*2+second]
  const summary=shares ? '你按每股 '+money(cost,unit)+' 买了 '+shares+' 股'+company+'，'+
    (sold?'按每股 '+money(middle,unit)+' 卖掉':'还拿着，最后每股值 '+money(end,unit))+'。最后'+difference(value,unit) :
    '你一直没有买，手里的钱没有变。'
  return {value,summary,notes:[notes[index][group] ?? notes[index][0]]}
}
