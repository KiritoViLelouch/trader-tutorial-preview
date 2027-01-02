/** @typedef {'call'|'put'} Side */
/** @typedef {'hold'|'sell'|'waive'} Disposition */

export const contractSize=100
const cent=n=>Math.round(n*100)

/** 留价条只是一件商品的比喻。放弃购买没有可比的商品支出。
 * @param {number} stock @param {'deal'|'shop'|'skip'} method */
export function lamp(stock,method,strike=30,fee=3) {
  const due=method==='skip'?0:method==='deal'?strike:stock
  const total=(cent(due)+cent(fee))/100
  return {due,total,saving:method==='skip'?null:(cent(stock)-cent(total))/100,
    correct:method==='skip'||due===Math.min(strike,stock)}
}

/** 报价已经取到每股一美分。调整合约须另外查交付数量。 */
export function premium(price,contracts=1,unit=contractSize) {
  if(!Number.isInteger(contracts)||contracts<=0||!Number.isInteger(unit)||unit<=0||price<0||!Number.isFinite(price)) {
    throw RangeError('请核对报价、张数和交付股数。')
  }
  return cent(price)*contracts*unit/100
}

/** 到期的经济价值和整笔盈亏。先算美分，避免 50.01 减 50 漏掉边界。
 * @param {Side} side @param {number} stock */
export function expiry(side,stock,strike=50,quote=1.50) {
  const direction=side==='call'?1:-1
  const cents=Math.max(0,direction*(cent(stock)-cent(strike)))
  const perShare=cents/100
  const value=premium(perShare)
  return {perShare,value,used:cents>0,net:(cent(value)-cent(premium(quote)))/100,
    even:(cent(strike)+direction*cent(quote))/100}
}

/** 执行约定所需的两面交付，短缺时不虚构借到的股票或已经到账的款。
 * @param {Side} side @param {number} stock */
export function delivery(side,stock,shares=contractSize,strike=50) {
  const {value,used}=expiry(side,stock,strike)
  const call=side==='call'
  const giveCash=used&&call?premium(strike):0
  const giveShares=used&&!call?contractSize:0
  const missingShares=Math.max(0,giveShares-shares)
  return {used,value,advantage:value,giveCash,giveShares,missingShares,
    takeCash:missingShares?0:premium(strike)*Number(giveShares>0),takeShares:giveCash?contractSize:0}
}

// 只读课内约定的报价，不能用这张表给真实合约定价。零天直接按差额算。
const ordinary={30:1.72,29:1.69,15:1.21,7:.83,6:.77,1:.31}
const afterNews={49:.36,50:.77,51:1.38,52:2.16,53:3.06}
const highExpectation={7:2.48,6:2.30}

export function quoteAt(days,stock=50,high=false) {
  const {perShare,value:intrinsic}=expiry('call',stock)
  const price=days===0?perShare:high?(stock===50?highExpectation[days]:undefined):
    days===6?afterNews[stock]:stock===50?ordinary[days]:undefined
  if(price===undefined) throw RangeError('这组条件没有模拟报价。')
  const total=premium(price)
  return {price,total,intrinsic,time:(cent(total)-cent(intrinsic))/100}
}

/** 只核责任。已有股票的盈亏另列，不在合约的损益上重复加同一段涨幅。
 * @param {Side} side @param {number} stock */
export function writer(side,stock,owned=false,strike=50,paid=150,cost=45) {
  const {value,used:assigned}=expiry(side,stock,strike,0)
  const call=side==='call'
  const giveCash=assigned&&!call?premium(strike):0
  const giveShares=assigned&&call?contractSize:0
  const takeCash=giveShares?premium(strike):0
  const takeShares=giveCash?contractSize:0
  const cover=giveShares&&!owned?premium(stock):0
  const net=(cent(paid)-cent(value))/100
  const basis=owned?premium(cost):0
  const combined=owned?(cent(net)+cent(stock)*contractSize-cent(basis))/100:net
  const kept=(owned&&!giveShares?contractSize:0)+takeShares
  return {assigned,giveCash,giveShares,takeCash,takeShares,cover,net,combined,kept,paid,cost,basis}
}

/** 一分处理是本题的普通情形，另保留卖回、主动放弃以及未备足交付款的分支。
 * @param {Side} side @param {number} stock @param {number} cash
 * @param {number} [shares] @param {Disposition} [action] @param {number} [strike] */
export function autoExercise(side,stock,cash,shares=0,action='hold',strike=50) {
  const {perShare:gap,value}=expiry(side,stock,strike)
  const exercise=action==='hold'&&cent(gap)>=1
  const giveCash=exercise&&side==='call'?premium(strike):0
  const giveShares=exercise&&side==='put'?contractSize:0
  const shortCash=Math.max(0,cent(giveCash)-cent(cash))/100
  const shortShares=Math.max(0,giveShares-shares)
  const soldFor=action==='sell'?premium(.05):0
  const settled=exercise&&!shortCash&&!shortShares
  const transfer=settled?(giveCash?-giveCash:premium(strike)):0
  const afterCash=(cent(cash)+cent(soldFor)+cent(transfer))/100
  const afterShares=shares+(settled?(giveShares?-giveShares:contractSize):0)
  return {exercise,gap,value,giveCash,giveShares,shortCash,shortShares,afterCash,afterShares,soldFor}
}

/** @param {number} group @param {'none'|Side} kind @param {boolean} resell @param {boolean} [force] */
export function optionCase(group,kind,resell,force=false) {
  const quote=group?1.2:1.5
  const stock=group?49:51
  const close=group?48:53
  const none=kind==='none'
  const put=kind==='put'
  const paid=none?0:premium(quote)+1
  const cash=400-paid
  const shares=put?100:0
  const ask=quoteAt(6,stock).total+(put?(50-stock)*contractSize:0)
  const forced=force&&kind==='call'&&cash<premium(50)
  const sold=!none&&(forced||resell)
  const left=!none&&!sold
  const received=sold?ask-1:0
  const needed=left?(put?100:5000):0
  const gap=Math.max(0,needed-(put?shares:cash))
  const check=left?(put?2:1):0
  const value=left?expiry(put?'put':'call',close).value:0
  const net=received+value-paid
  return {stock,close,paid,quote,cash,shares,ask,forced,sold,left,received,needed,gap,check,value,net,balance:cash+received}
}

/** 各做一组。交付检查随持仓而变，提前处置的影响还要另核一行。 */
export function optionsPassed(routes) {
  return [0,1].every(group=>routes.some(key=>{
    if(!/^[01]\/[0123]\/[01]\/[012]$/.test(key)) return false
    const [variant,selected,resell,answer]=key.split('/').map(Number)
    if(group!==variant) return false
    if(selected===3&&resell!==0) return false
    const kind=selected===2?'none':selected===1?'put':'call'
    return optionCase(group,kind,!!resell,selected===3).check===answer
  }))
}
