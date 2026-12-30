/** 以每笔结束后的余额为观测点，按时间更新峰值。跌幅保留原值，只在展示时取整。
 * @param {number[]} balances */
export function measureDrops(balances) {
  let peak = -Infinity
  let maxDrop = null
  let high = null
  let low = null
  const peaks = []
  const drops = []
  for (const balance of balances) {
    peak = Math.max(peak,balance)
    peaks.push(peak)
    const drop = peak>0 ? (peak-balance)/peak : null
    drops.push(drop)
    if (drop!=null && (maxDrop==null || drop>maxDrop)) {
      maxDrop = drop
      high = peak
      low = balance
    }
  }
  return {balances,peaks,drops,maxDrop,high,low}
}

/** 只接入已扣费用的收据。第一格是起点，不是一笔交易。
 * @param {number} start @param {number[]} net */
export function accountPath(start,net) {
  const balances = [start]
  for (const result of net) balances.push(balances.at(-1)+result)
  return measureDrops(balances)
}

export function tenReceipts(loss,apart) {
  return apart ? [1,1,1,1,-loss,1,1,1,1,-loss] : [1,1,1,1,1,1,1,1,-loss,-loss]
}

/** 平手也算一笔。没有某一组时不捏造该组平均，没有亏损样本时不做除法。
 * @param {number[]} values */
export function netSummary(values) {
  const gains = values.filter(n=>n>0)
  const losses = values.filter(n=>n<0)
  const sum = numbers=>numbers.reduce((a,b)=>a+b,0)
  const count = values.length
  const net = sum(values)
  const meanWin = gains.length ? sum(gains)/gains.length : null
  const meanLoss = losses.length ? -sum(losses)/losses.length : null
  return {count,net,wins:gains.length,losses:losses.length,flat:count-gains.length-losses.length,
    meanWin,meanLoss,rate:count?gains.length/count:null,average:count?net/count:null,
    ratio:meanWin==null || meanLoss==null ? null : meanWin/meanLoss}
}

/** 只有明确增加一项费用时再扣它。 */
export function slipsFor(mode) {
  const base = [6,2,-3,-1]
  switch (mode) {
    case 'flat': return [...base,0]
    case 'charge': return base.map(n=>n-1)
    case 'wins': return base.filter(n=>n>0)
    case 'empty': return []
    case 'bag': return [6,-2,-2,-2]
    default: return base
  }
}

/** 只返回已经能看到的收盘价。0 表示主动跳过，空值表示还没决定。
 * @param {number} round @param {number|null} day @param {number} shown */
export function replayDays(round,day,shown) {
  const closes = (round===2 ? [13,7,11] : [9,14,8]).map((n,i)=>i<shown?n:null)
  const close = day>0 ? closes[day-1] : null
  return {closes,close,net:close==null ? null : close-10,skipped:day===0}
}

/** 涨排在跌前。先放开末位，再逐次放开它左边的一位。 */
export function possibilities(length) {
  let guesses = ['']
  for (let i=0;i<length;i++) guesses = guesses.flatMap(prefix=>[prefix+'涨',prefix+'跌'])
  return guesses
}

export function correctMoves(guess,actual) {
  if (guess.length!==actual.length || !/^[涨跌]+$/.test(actual)) return null
  return [...guess].filter((move,i)=>move===actual[i]).length
}

export function scoreSlips(count,show,transferred) {
  const slips = possibilities(3).slice(0,count).map(guess=>({
    guess,hits:show?correctMoves(guess,'跌涨跌'):null
  }))
  const winner = slips.findIndex(s=>s.hits===3)
  const champion = winner<0 ? null : winner
  const best = show ? Math.max(...slips.map(s=>s.hits)) : null
  const nextScore = transferred && champion!=null ? correctMoves(slips[champion].guess,'涨跌涨') : null
  return {slips,champion,best,nextScore}
}

/** 缺失的数据、零和打不开的原文是三种不同的状态。
 * @param {number|null} priorProfit @param {boolean} [available] */
export function reportNumbers(priorProfit,available=true) {
  if (!available) return null
  const sales = 120*1000, previousSales = 100*1000, profit = 6*1000
  const previousProfit = priorProfit==null ? null : priorProfit*1000
  return {sales,previousSales,profit,previousProfit,
    salesGrowth:(sales-previousSales)/previousSales,margin:profit/sales,
    profitGrowth:previousProfit==null || previousProfit===0 ? null : (profit-previousProfit)/previousProfit}
}
