// 同一只股票。成交记录按时间排列，没人接的卖单单独放。
const morning = [10,20]
const afternoon = [30]
const tickets = [...morning,...afternoon]
export const previousDays = [100,100,40]

/** @param {readonly (number|null)[]} values */
export function averageVolume(values) {
  if (!values.length || values.some(value=>!Number.isFinite(value) || value<0)) return null
  return values.reduce((sum,value)=>sum+value,0)/values.length
}

/** 参照为零仍可相减。缺记录时连差额也不知道。
 * @param {number} shares @param {number|null} reference */
export function compareVolume(shares,reference) {
  if (!Number.isFinite(shares) || shares<0 || !Number.isFinite(reference) || reference<0) {
    return {difference:null,multiple:null}
  }
  return {difference:shares-reference,multiple:reference===0 ? null : shares/reference}
}

export const wholeDays = {
  yesterday:{label:'昨天全天',shares:previousDays.at(-1)},
  average:{label:'前三天平均',shares:averageVolume(previousDays)},
  equal:{label:'同样多的一天',shares:60}
}
const yesterdayAtNoon = {label:'昨天到中午',shares:20}

/** @typedef {keyof typeof wholeDays} Reference */
/** @typedef {{collected:number, day:Reference, noon:boolean}} Selection */

/** 存档只记收了几张、选哪种比较。中午视图不改全天的收票进度和标尺。
 * @param {Selection} selection */
export function volumeView({collected,day,noon}) {
  const complete = collected===tickets.length
  const atNoon = complete && noon
  const count = atNoon ? morning.length : collected
  const total = tickets.slice(0,count).reduce((sum,shares)=>sum+shares,0)
  const reference = !complete ? null : atNoon ? yesterdayAtNoon : wholeDays[day]
  return {tickets,count,pending:50,total,noon:atNoon,reference}
}
