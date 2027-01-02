/** 现金变为零时，没买成不能算作主动守价。
 * @param {number} cash @param {boolean} chase @param {number} end */
export function buyDecision(cash,chase,end) {
  const enough = cash >= (chase?12:10)
  const fill = !enough ? null : chase ? 12 : end<=10 ? end : null
  const left = cash-(fill ?? 0)
  const shares = Number(fill!=null)
  return {fill,shares,left,total:left+shares*end,decision:!enough?'钱不够，没买成':chase?'多付了 2 元':'守住了上限'}
}

/** 卖方原有一股，只有 9 元和末价两个可成交的时点。
 * @param {boolean} early @param {number} end */
export function sellDecision(early,end) {
  const fill = early?9:end<=8?end:null
  return {fill,held:fill==null,net:(fill ?? end)-10}
}

/** 两条记录各自往前走。拿到指定卡后不再增加次数，股票仍能往后看。
 * @param {{tries:number,days:number,received:boolean}} now */
export function advanceLimits(now,times,days,early=false) {
  const tries = now.received ? now.tries : Math.min(90,now.tries+times)
  return {tries,days:now.days+days,received:now.received || early || tries===90}
}

/** 旧买价和旧费在两个选择里各出现一次，差额只取决于明天和今天的卖价。 */
export function waitDifference(original,paid,now,later) {
  return {sell:now-original-paid,wait:later-original-paid,extra:later-now}
}

/** @param {number} batch @param {number} index */
export function messageSource(batch,index) {
  if (batch===0 || index<6) return 0
  return index<10 ? 1 : 2
}

export const inferences = ['只确认谈过，签收待核','已签收','连商谈也无法确认']

/** 同一出处只算一次。签收材料打不开时不把它计作凭据。 */
export function traceBatch(batch,unavailable=false) {
  const count = batch===2 ? 11 : 10
  const weights = [0,0,0]
  for (let i=0;i<count;i++) weights[messageSource(batch,i)]++
  const lines = weights.filter(Boolean).length
  const receipts = Number(weights[2]>0 && !unavailable)
  const conclusion = inferences[receipts ? 1 : weights[1] ? 0 : 2]
  return {count,weights,lines,receipts,conclusion}
}
