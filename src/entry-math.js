import {answerNumber,whole} from './numbers.js'
// A 股第 1 章，规则及适用范围见 docs/plan/A01.md。这里只收纸面题给的数。
export const checked = '模拟数据 · 人民币 · 规则核实于 2026-12-28'
export const trial = checked+' · 试算'
export const ruleNotice='模拟数据 · 输赢由课堂编排，只演示规则，不能证明方法有效 · 人民币 · 规则核实于 2026-12-29 · 试算'
export const graduationNote='模拟数据 · 公司和走势是编的 · 人民币 · 规则核实于 2026-12-29 · 试算'
export const trialNote=id=>id==='A34'?graduationNote:id==='A30'?ruleNotice:
  id==='A29'?'模拟数据 · 人民币 · 沪市规则核实于 2026-12-29 · 深市按题设试算':
  id==='A33'?'模拟数据 · 人民币 · 沪市规则核实于 2026-12-29 · 期权准入按题设试算':
  ['A25','A26','A27','A28','A31','A32'].includes(id)?'模拟数据 · 人民币 · 规则核实于 2026-12-29 · 试算':trial

// 沿用 A1 的模拟账户。旧的 A4、U3 有各自的情景账本。
// 看盘章只读课文书签和练习账户。重播、试算和批改都有各自的进度。
export const observationChapters = ['A6','A7','A8','A9','A10','A11','A12','A13','A14','A15','A16','A17','A18','A19','A20','A21','A22','A23','A24','A25','A26','A27','A28','A29','A30','A31','A32','A33','A34']
export const isObservation = id=>observationChapters.includes(id)
export const trialChapters = ['A1','A2','A3','A5',...observationChapters]
export const isTrial = id=>trialChapters.includes(id)

/** 共用账户只在本机。各题取副本，不把题里两位申请人的资产写回账户。
 * @typedef {{cash:number, shares:number, orders:number}} PracticeAccount */
/** @type {Readonly<PracticeAccount>} */
export const initialAccount = Object.freeze({cash:3000,shares:0,orders:0})

/** @param {PracticeAccount} [account] @returns {import('./accounts.js').Balance} */
export function trialBalance(account=initialAccount) {
  const {cash,shares,orders} = account
  return {start:cash,now:cash,note:'试算，现金 '+answerNumber(cash)+' 元，持股 '+whole(shares)+' 股，委托 '+orders+' 笔'}
}

// 依次是证券账户、资金账户、已生效的委托协议。专门权限另查，不参加这三项计数。
export const records = [
  {title:'只有资金账户',done:[false,true,false]},
  {title:'两个账户',done:[true,true,false]},
  {title:'协议也生效',done:[true,true,true]}
]
export function paperwork(index,opened) {
  const {done} = records[index]
  const missing = done.filter(item=>!item).length
  const receipt = missing ? '没有记录，需核实' : opened ? '已开通' : '尚未开通'
  return {done,missing,receipt}
}

// 键保留前导零。此表只覆盖题中指定的股票示例，不根据任意一串六位数字猜证券类别。
const groups = [
  {name:'沪主板',heads:['600','601','603','605']},
  {name:'深主板',heads:['000','002','003','004','0012']},
  {name:'科创板',heads:['688']},
  {name:'创业板',heads:['300','301']},
  {name:'北交所',heads:['920']}
]
export const needMore = '还要查'
export const destinations = [...groups.map(group=>group.name),needMore]
/** @param {string} prefix */
export function board(prefix) {
  return groups.find(group=>group.heads.includes(prefix))?.name ?? needMore
}

/** 只识别题里的遮罩票。缺一格或抄成英文字母，必须先补齐，不能先按前三位分类。
 * @param {string} text */
export function readTicket(text) {
  if (typeof text!=='string' || !/^(?:[0-9]{3}甲|0012)乙丙$/.test(text)) return null
  const prefix = text.slice(0,text.includes('甲') ? 3 : 4)
  return {prefix,group:board(prefix)}
}

// 只用于分组答错的票。缺位和抄错字符在读票时单独提示。
export function ticketHint(prefix,pick) {
  if (prefix==='001') return '001 是深圳主板常见的开头。这张还要核对一位。第四位还遮着，先点「还要查」。'
  if (prefix==='0012') return '第四位已经露出 2。0012 开头就在 001200 到 001999 这段里，选「深主板」。'
  const heads=groups.find(group=>group.name===pick)?.heads
  if (!heads) return '这张票看 '+prefix+' 就能分组。本题只有 001 还要再看一位。'
  const sameFirst=heads.some(head=>head[0]===prefix[0])
  return '这张是 '+prefix+'，本题'+pick+'的开头是 '+heads.join('、')+'。'+
    (sameFirst?'别只看第一位，再比后两位。':'')
}

// 两轮同一叠票，第二轮固定打乱，回看时一张不少。001 看过第四位才算读完。
const ordered = ['600','000','688','300','920','601','002','301','603','003','605','004','001']
const shuffled = ['003','920','605','301','002','600','004','688','601','300','000','603','001']
export const rounds = [ordered,shuffled]

export const days = 20
/** 金额单位万元，只计题目核过的金额。少记录、带空格的数组都不能偷换分母。
 * @param {number[]} values */
export function dailyMean(values) {
  if (values.length!==days) return null
  let total = 0
  for (const n of values) {
    if (!Number.isFinite(n) || n<0) return null
    total += n
  }
  return total/days
}

/** @param {number} count @param {number} first @param {number} last */
export function twoRates(count,first,last) {
  return Array.from({length:days},(_,i)=>i<count?first:last)
}

/** 这里的一万是明确标出的融入款，不能推成所有负债一概扣除。 */
export function applicantDays(last,borrowed,uniform,missing) {
  if (uniform) return twoRates(days,10,10)
  const usable = last===29 && borrowed ? last-1 : last
  return twoRates(19,9,usable).slice(0,missing?19:20)
}

/** 从最后一天逐格移出相同金额。金额单位万元，精确到元。
 * @param {number[]} values @param {number} count */
export function spreadLastDay(values,count) {
  const last=values.at(-1)
  const mean=dailyMean(values)
  if (mean===null || last<=values[0] || !Number.isInteger(count) || count<1 || count>=days) return values
  const portion=Math.round((mean-values[0])*10000)
  return values.map((value,i)=>(Math.round(value*10000)+(i===days-1?-portion*count:i<count?portion:0))/10000)
}

export const minimum = {创业板:10,科创板:50,北交所:50}
export const monthsNeeded = 24
export const mainBoard = '沪深主板'
export const targets = [...Object.keys(minimum),mainBoard]

/** 本题的日均都是 20 个整数万元的平均。只在写出差额时消除浮点尾差。
 * @param {string} target @param {number} assets @param {number} months */
export function eligibility(target,assets,months) {
  if (!Object.hasOwn(minimum,target)) return null
  const required = minimum[target]
  const assetGap = Math.max(0,Number((required-assets).toFixed(2)))
  const timeGap = Math.max(0,monthsNeeded-months)
  return {required,assetGap,timeGap,met:assets>=required && months>=monthsNeeded}
}
