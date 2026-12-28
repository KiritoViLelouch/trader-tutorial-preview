/**
 * @typedef {{open:number, high:number, low:number, close:number}} Candle
 * @typedef {keyof Candle} PriceKey
 */

/** 题目给出一天按时间排好的成交价。缺记录时不拿零元或前一天的价代替。
 * @param {readonly number[]} tape @returns {Candle|null} */
export function fromTrades(tape) {
  if (!tape.length) return null
  const open = tape[0]
  let high = open
  let low = open
  for (const price of tape) {
    if (!Number.isFinite(price) || price <= 0) throw RangeError('成交价必须是正数')
    high = Math.max(high,price)
    low = Math.min(low,price)
  }
  return {open,high,low,close:tape[tape.length-1]}
}

/** @param {Candle} bar */
export function bodyEdges({open,close}) {
  return {top:Math.max(open,close),bottom:Math.min(open,close)}
}

// 只限制捏图练习的范围，不限制其他图表的价格。
export const priceRange = {min:1,max:20,step:1}

/** 一次只改一个价签。开、收能推开边界，最高和最低不能把已成交的价挤出去。
 * @param {Candle} previous @param {PriceKey} key @param {number} requested */
export function editPrice(previous,key,requested) {
  const {min,max,step} = priceRange
  if (!Number.isFinite(requested)) return {bar:previous,note:'请在 1 到 20 元之间选一个价。'}
  const price = Math.max(min,Math.min(max,Math.round(requested/step)*step))
  const bar = {...previous}
  const {top,bottom} = bodyEdges(previous)
  let note = requested < min || requested > max ? '练习范围是 1 到 20 元。' : ''
  if (key === 'high') {
    bar.high = Math.max(top,price)
    if (price <= top) note = '已经有 '+top+' 元的成交，最高价不能更低。'
  } else if (key === 'low') {
    bar.low = Math.min(bottom,price)
    if (price >= bottom) note = '已经有 '+bottom+' 元的成交，最低价不能更高。'
  } else {
    bar[key] = price
    if (price > bar.high) {
      bar.high = price
      note = '这笔成交更高，最高价也升到 '+price+' 元。'
    }
    if (price < bar.low) {
      bar.low = price
      note = '这笔成交更低，最低价也降到 '+price+' 元。'
    }
  }
  return {bar,note}
}

/** @typedef {'high'|'top'|'bottom'|'low'} Endpoint */
/** @typedef {'upper'|'body'|'lower'} Segment */
/** @typedef {[Endpoint,Endpoint]} Pair */
/** @typedef {[number,number]} Interval */
/** @type {Record<Segment,Pair>} */
export const segmentEnds = {
  upper:['high','top'],
  body:['top','bottom'],
  lower:['bottom','low']
}

/** @param {Candle} bar */
export function levels(bar) {
  return {high:bar.high,...bodyEdges(bar),low:bar.low}
}

/** @param {Candle} bar */
export function lengths(bar) {
  const {high,top,bottom,low} = levels(bar)
  const upper = high - top
  const body = top - bottom
  const lower = bottom - low
  return {upper,body,lower,total:upper+body+lower}
}

/** @param {Interval} first @param {Interval} other @returns {Interval[]} */
function difference([top,bottom],[limitTop,limitBottom]) {
  /** @type {Interval[]} */
  const pieces = [[top,Math.max(bottom,limitTop)],[Math.min(top,limitBottom),bottom]]
  return pieces.filter(([hi,lo]) => hi>lo)
}

/** 尺子按价位吸附，先点哪端都可以。两个不同的价签可以同价。
 * 区间也要对，不能只比较总长度。图上的斜纹和文字从同一组区间生成。
 * @param {Candle} bar @param {Pair} target @param {Endpoint} a @param {Endpoint} b */
export function measureSpan(bar,target,a,b) {
  const points = levels(bar)
  /** @param {Endpoint} x @param {Endpoint} y @returns {Interval} */
  const interval = (x,y) => [Math.max(points[x],points[y]),Math.min(points[x],points[y])]
  const measured = interval(a,b)
  const expected = interval(...target)
  const extra = difference(measured,expected)
  const missing = difference(expected,measured)
  const [high,low] = measured
  return {high,low,size:high-low,measured,expected,extra,missing,
    ok:a!==b && high===expected[0] && low===expected[1]}
}

/** 收盘是共同终点。没有有效昨收时仍能判断开收关系，不拿开盘价补昨收。
 * @param {Pick<Candle,'open'|'close'>} bar @param {number|null} [previous] */
export function compareCloses({open,close},previous) {
  const intraday = close-open
  const kind = intraday>0 ? '阳线' : intraday<0 ? '阴线' : '开收相同'
  if (!Number.isFinite(previous) || previous<=0) {
    return {kind,intraday,previous:null,change:null,rate:null}
  }
  const change = close-previous
  return {kind,intraday,previous,change,rate:change/previous}
}
