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
    const reason = result.followed ? '照做' : result.exceeded ? '超过股数' : '未核实就买'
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

/** @param {{count:string,followed:string,why:string,drop:string}} fields */
export function countIssue(fields,expected) {
  const count = readCount(fields.count)
  const followed = readCount(fields.followed)
  if (count==null || followed==null) return '两项次数都要填非负整数。空白不算 0 次。'
  if (followed>count) return '照做次数不能超过全部决定次数。'
  if (count!==expected.count || followed!==expected.followed) {
    return (count===0?'还没有记录。':'')+'请对照选中的记录，按计划不买也算照做。'
  }
  if (!fields.why.trim()) return '请写明破例原因。没有破例可以写“无”，不清楚写“待查”。'
  const drop = fields.drop.normalize('NFKC').trim()
  if (drop!=='未记录' && (!/^\d+(\.\d{1,2})?$/.test(drop) || Number(drop)>100)) {
    return '本题不借钱，回撤填 0 至 100 的百分数，最多两位小数。没有连续余额可填“未记录”。'
  }
  return ''
}
