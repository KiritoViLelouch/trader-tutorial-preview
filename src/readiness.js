import {diaryResult} from './diary.js'

/** 仅读取写完的原决定，不读取草稿、补记、重播和日记作者的自评。
 * @param {import('./diary.js').Diary} [diary] */
export function localDecisions(diary) {
  const seen = new Set()
  const records = []
  for (const entry of diary?.entries ?? []) {
    if (!entry?.finished || !entry.fields || seen.has(entry.id)) continue
    const result = diaryResult(entry.fields)
    if (!result) continue
    seen.add(entry.id)
    const reason = result.followed===null ? '未记申报股数，无法核实' :
      result.followed ? '照做' : result.exceeded ? '超过股数' : '未核实就买'
    records.push({id:entry.id,at:entry.finished,followed:result.followed,reason})
  }
  return {records,count:records.length,followed:records.filter(r=>r.followed).length,
    version:records.map(r=>r.id+'-'+r.at).join('/')}
}

/** 空白与 0 次都不能写成 0%。 */
export function compliance(count,followed) {
  if (!Number.isSafeInteger(count) || count<=0 ||
      !Number.isSafeInteger(followed) || followed<0 || followed>count) return null
  return followed/count
}

export function readCount(raw) {
  const value = raw.normalize('NFKC').trim()
  return /^\d+$/.test(value) && Number.isSafeInteger(Number(value)) ? Number(value) : null
}

/** 只算买一次。持股跌至零，没有卖出费，不借钱，不动预留款。
 * @param {number} shares @param {number} cash @param {number} reserved
 * @param {number} tolerance @param {number} [price] */
export function worstCase(shares,cash,reserved,tolerance,price=10) {
  const fee = shares>0 ? 1 : 0
  const cost = shares*price+fee
  const available = cash-reserved
  const missing = Math.max(0,cost-cash)
  const short = Math.max(0,cost-available)
  const excess = Math.max(0,cost-tolerance)
  return {shares,cost,fee,available,missing,short,excess,within:short===0 && excess===0}
}

/** 两种来源都只有独立的决定，没有按时间连续记账的余额。 */
export function recordFacts({count,followed,records=[]},words=1) {
  const unknown = records.filter(r=>r.followed===null).length
  const broken = count-followed-unknown
  const reasons = records.filter(r=>r.followed===false).map(r=>r.reason)
  const why = broken ? [...new Set(reasons)].join('、') || '待查' : unknown ? '申报股数不详' : '无'
  if (words===2) {
    const reason = why==='待查' ? '，例子里没写原因' : '（'+why+'）'
    const detail = count===unknown ? '' : '破例 '+broken+' 次'+(broken?reason:'')+'。'
    const pending = unknown ? '还有 '+unknown+' 次无法核实。' : ''
    return {why,drop:'未记录',summary:detail+pending+'没有每次买卖后的余额，算不出最大回撤。'}
  }
  const reason = why==='待查' ? '，原因待查' : '（'+why+'）'
  const detail = count===unknown ? '' : '破例 '+broken+' 次'+(broken?reason:'')+'。'
  const pending = unknown ? '有 '+unknown+' 次无法核实。' : ''
  return {why,drop:'未记录',summary:detail+pending+'最深回撤未记录。'}
}

/** @param {{count:string,followed:string,drop?:string}} fields */
export function countIssue(fields,expected) {
  const count = readCount(fields.count)
  const followed = readCount(fields.followed)
  if (count==null || followed==null) return '两格都要填整数，不能填负数。一次都没有就填 0，不能空着。'
  if (followed>count) return '按计划做的次数不能超过做决定的总次数。请重新数一次。'
  if (count!==expected.count || followed!==expected.followed) {
    return (count===0?'还没有记录。':'')+'请对照选中的记录，按计划不买也算照做。'
  }
  if (fields.drop!=null && fields.drop!=='未记录') return '没有连续余额，最深回撤只能写“未记录”。'
  return ''
}
