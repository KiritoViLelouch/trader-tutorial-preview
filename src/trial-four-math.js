const cents = amount => Math.round(amount * 100)

// 用同一截止时点的应有数减正式清单。多列用负差额，缺页保留未知。
export function compare(oldShares,oldCash,newShares,newCash,oldPrice=10,newPrice=8,sold=0,net=0) {
  const shares = oldShares - sold
  const cash = (cents(oldCash)+cents(net))/100
  return {
    shares,cash,
    shareGap:Number.isInteger(newShares) ? shares-newShares : null,
    cashGap:Number.isFinite(newCash) ? (cents(cash)-cents(newCash))/100 : null,
    priceLoss:shares*(cents(oldPrice)-cents(newPrice))/100
  }
}

// 单位为万美元。同一会员、同一身份、扣去返还部分之后，才比较两道上限。
export function ceiling(securities,cash,eligible=true) {
  if (!eligible || ![securities,cash].every(n=>Number.isFinite(n) && n>=0)) return null
  return Math.min(50,securities+Math.min(25,cash))
}

// 四项各挡一种风险，缺项数不能解释为概率。
export const missing = count => 4-count

export const unique = ids => new Set(ids).size

// 余额和秘密都不能代替线索。四项齐全也要先划掉秘密。
export function clues(labels=[]) {
  const count = ['firm','folder','statement','date'].filter(id=>labels.includes(id)).length
  return {count,usable:count===4 && !labels.includes('secret')}
}

// 只测试这条申报条件，不计算应缴税。身份、适用条约和资产归类先核实。
export function estate(first,second,gift=0,known=true) {
  if (!known || ![first,second,gift].every(n=>Number.isFinite(n) && n>=0)) return null
  const sum = cents(first) + cents(second) + cents(gift)
  return {total:sum/100,file:sum>6000000}
}

// 甲组没有陌生记录，乙组有陌生转出。授权过就保留暴露事实。
export function emergency(group,exposed) {
  return group==='乙' || exposed
}
