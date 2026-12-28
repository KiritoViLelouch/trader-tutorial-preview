/** 课堂固定一份计划。重看和补记只引用原编号，不创建一次新决定。
 * @typedef {'skip'|'miss'|'early'|'verified'} OrderKind
 * @typedef {{seen:string,thought:string,condition:string,cap:string,kind:string,
 *    quantity:string,fee:string,judgment:string,next:string}} Draft
 * @typedef {{at:number,text:string}} Addition
 * @typedef {{id:number,planned:number,acted:number,finished:number,fields:Draft,notes:Addition[]}} Entry
 * @typedef {{entries:Entry[],draft:Draft,planned:number,acted:number,selected:number,
 *    addition:string}} Diary
 */

export const actions = {
  skip:'没买，没下单',
  miss:'核实后下单，没成交',
  early:'破例买，未核实，10 元一股',
  verified:'等证据再买，已核实，9 元一股'
}

/** @returns {Draft} */
export function blankFields() {
  return {seen:'',thought:'',condition:'',cap:'',kind:'',quantity:'',fee:'',judgment:'',next:''}
}

/** @returns {Diary} */
export function emptyDiary() {
  return {entries:[],draft:blankFields(),planned:0,acted:0,selected:0,addition:''}
}

/** @param {string} value */
function whole(value) {
  const clean = value.normalize('NFKC').trim()
  return /^\d+$/.test(clean) ? Number(clean) : NaN
}

/** @param {Draft} d */
export function planIssue(d) {
  if (d.seen!=='一张没日期的图') return '中午还没看到晚上那份公告。请选当时看见的事。'
  if (!d.thought.trim()) return '请留下当时的想法，感受不分对错。'
  if (d.condition!=='核实订单后，最高 10 元') return '按题设，核实订单后才能买，最高 10 元。'
  if (whole(d.cap)!==2) return '计划最多 2 股。请按题设填整数。'
  return ''
}

/** @param {Draft} d */
export function orderIssue(d) {
  if (!Object.hasOwn(actions,d.kind)) return '请选实际做的事。没下单也要明确选「没买」。'
  if (d.kind==='early' || d.kind==='verified') {
    const shares = whole(d.quantity)
    if (!Number.isInteger(shares) || shares<1 || shares>4) return '买入请填 1 至 4 的整数股数。没买要单独选，空白不能当 0。'
  } else if (whole(d.quantity)!==0) return '没有成交时不记买入股数。'
  if (whole(d.fee)!==0) return '题里不计费，请明确填 0 元。'
  return ''
}

/** 资金不够则整笔拒绝。执行看作决定时的证据和尝试股数，盈亏只看实际成交。
 * @param {Draft} d */
export function diaryResult(d) {
  if (planIssue(d) || orderIssue(d)) return null
  const verified = d.kind==='verified' || d.kind==='miss'
  const price = d.kind==='early' ? 10 : d.kind==='verified' ? 9 : null
  const requested = whole(d.quantity)
  const short = Math.max(0,requested*(price ?? 0)-30)
  const shares = short ? 0 : requested
  const cash = 30-(price ?? 0)*shares
  const total = cash+shares*8
  const exceeded = Math.max(0,requested-whole(d.cap))
  const followed = d.kind==='skip' || (verified && !exceeded)
  return {verified,requested,price,short,exceeded,shares,cash,total,net:total-30,followed}
}

/** @param {Diary} diary @param {number} at */
export function finishEntry(diary,at) {
  const fields = diary.draft
  if (diary.selected || !diary.planned || !diary.acted || !diaryResult(fields) ||
      !fields.judgment || !fields.next.trim()) return false
  const id = (diary.entries.at(-1)?.id ?? 0)+1
  diary.entries.push({id,planned:diary.planned,acted:diary.acted,finished:at,fields:{...fields},notes:[]})
  diary.selected = id
  diary.draft = blankFields()
  diary.planned = diary.acted = 0
  diary.addition = ''
  return true
}

/** @param {Diary} diary @param {number} at */
export function appendNote(diary,at) {
  const entry = diary.entries.find(e=>e.id===diary.selected)
  if (!entry || !diary.addition.trim()) return false
  entry.notes.push({at,text:diary.addition.trim()})
  diary.addition = ''
  return true
}
