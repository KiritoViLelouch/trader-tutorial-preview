/** 天数从 1 起，左边缺少的日子不补零。
 * @param {number[]} prices @param {number} day */
export function threeDayMean(prices,day) {
  if (day < 3 || day > prices.length) return null
  return (prices[day-3] + prices[day-2] + prices[day-1]) / 3
}

/** 按日期比较两个窗口。同为 12 元的两笔也能分清哪笔进、哪笔出。
 * @param {number[]} prices @param {number} from @param {number} day */
export function rollWindow(prices,from,day) {
  const inside = (end,i) => i >= end-3 && i < end
  return {
    values:prices.filter((_,i)=>inside(day,i)),
    leaving:prices.filter((_,i)=>inside(from,i) && !inside(day,i)),
    entering:prices.filter((_,i)=>!inside(from,i) && inside(day,i)),
    mean:threeDayMean(prices,day)
  }
}

/** 用未取整的均价判断，只把最后展示的数字四舍五入。
 * @param {number[]} prices @param {number} day
 * @param {number} low @param {number} high */
export function linePosition(prices,day,low,high) {
  const mean = threeDayMean(prices,day)
  if (mean==null) return null
  const close = prices[day-1]
  let streak = 0
  for (let d = day; d>=3 && prices[d-1] > threeDayMean(prices,d); d--) streak++
  return {mean,touches:low<=mean && mean<=high,above:close>mean,streak}
}

/** 一个转折必须左右都有邻居，平台和两个端点都不算。
 * @param {number[]} prices @param {number} index */
export function turningPoint(prices,index) {
  if (index<=0 || index>=prices.length-1) return null
  const before = prices[index-1], here = prices[index], after = prices[index+1]
  if (here<before && here<after) return 'support'
  if (here>before && here>after) return 'resistance'
  return null
}

/** 只数旧图上的转折。后续的点不加入读者作判断时看到的样本。
 * @param {number[]} prices @param {number} level @param {number[]} future */
export function levelResult(prices,level,future) {
  const hits = prices.filter((value,i)=>value===level && turningPoint(prices,i)!=null).length
  const end = future.at(-1)
  return {hits,end,difference:end==null ? null : end-level}
}

/** 一股的一次完整买卖。缺少卖出价时，结果仍待定。
 * @param {number} buy @param {number|null} sell @param {number} fees */
export function ticketNet(buy,sell,fees) {
  return sell==null ? null : sell-buy-fees
}
