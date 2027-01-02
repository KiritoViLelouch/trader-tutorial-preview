/** 课堂固定一份计划。重看和补记只引用原编号，不创建一次新决定。
 * @typedef {'skip'|'miss'|'early'|'verified'} OrderKind
 * @typedef {{seen:string,thought:string,condition:string,cap:string,kind:string,
 *    quantity:string,fee:string,judgment:string,next:string}} Draft
 * @typedef {{at:number,text:string}} Addition
 * @typedef {{id:number,planned:number,acted:number,finished:number,fields:Draft,notes:Addition[],words?:2}} Entry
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
  if (!d.thought.trim()) return '你还没写当时的想法。填一句就行，感受没有对错。'
  if (d.condition!=='核实订单后，最高 10 元') return '只看转发还不够。请选「核实订单后，最高 10 元」。'
  if (whole(d.cap)!==2) return '计划是最多买 2 股。请在股数这一栏填 2。'
  return ''
}

/** 旧版未成交的单子自动填 0，没有记录想买的股数。只在读回时兼容。
 * @param {Draft} d @param {boolean} [saved] */
export function orderIssue(d,saved=false) {
  if (!Object.hasOwn(actions,d.kind)) return '请选实际做的事。没下单就选「没买，没下单」。'
  const requested = whole(d.quantity)
  if (d.kind==='skip') {
    if (requested!==0) return '没下单，股数记 0。'
  } else if (!(saved && d.kind==='miss' && requested===0)) {
    if (!Number.isInteger(requested) || requested<1 || requested>4) return '想买的股数只能填 1、2、3 或 4。没下单就选「没买，没下单」。空白不能当 0。'
  }
  if (whole(d.fee)!==0) return '这次不收手续费。请在费用这一栏填 0。'
  return ''
}

/** 资金不够则整笔拒绝。执行看作决定时的证据和尝试股数，盈亏只看实际成交。
 * @param {Draft} d */
export function diaryResult(d) {
  if (planIssue(d) || orderIssue(d,true)) return null
  const verified = d.kind==='verified' || d.kind==='miss'
  const price = d.kind==='early' ? 10 : d.kind==='verified' ? 9 : null
  const quantity = whole(d.quantity)
  const requested = d.kind==='miss' && quantity===0 ? null : quantity
  const short = Math.max(0,quantity*(price ?? 0)-30)
  const shares = short || price==null ? 0 : quantity
  const cash = 30-(price ?? 0)*shares
  const total = cash+shares*8
  // 旧回单只能确认没成交，不能据此推断当时有没有超量下单。
  const exceeded = requested===null ? null : Math.max(0,requested-whole(d.cap))
  const followed = requested===null ? null : d.kind==='skip' || (verified && !exceeded)
  return {verified,requested,price,short,exceeded,shares,cash,total,net:total-30,followed}
}

/** @param {Diary} diary @param {number} at */
export function finishEntry(diary,at) {
  const fields = diary.draft
  if (diary.selected || !diary.planned || !diary.acted || !diaryResult(fields) ||
      !fields.judgment || !fields.next.trim()) return false
  const id = (diary.entries.at(-1)?.id ?? 0)+1
  diary.entries.push({id,planned:diary.planned,acted:diary.acted,finished:at,fields:{...fields},notes:[],words:2})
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
