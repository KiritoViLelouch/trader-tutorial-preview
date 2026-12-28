// 真实瞬间与当地钟面分开。统一用分钟，只有交给 Date 和 Intl 时才换成毫秒。
export const newYork = 'America/New_York'
export const beijing = 'Asia/Shanghai'
export const sydney = 'Australia/Sydney'
export const london = 'Europe/London'
export const losAngeles = 'America/Los_Angeles'
export const cityZones = {北京:beijing,悉尼:sydney,伦敦:london,纽约:newYork,洛杉矶:losAngeles}
export const sampleDays = ['2026-01-14','2026-03-18','2026-04-01','2026-07-15','2026-10-14','2026-10-28','2026-12-16']
// 仅示范这一个已核实的提前收盘日，不把它当作每年的固定规则。
export const earlyDay = '2026-12-24'
export const earlyClose = 13*60
export const arcaEnd = 17*60
const day = 1440
const ms = 60000
const two = n=>String(n).padStart(2,'0')
export const hm = m=>two(Math.floor(m/60))+':'+two(m%60)
const midnight = date=>Date.parse(date+'T00:00:00Z')/ms
const dateOf = m=>new Date(m*ms).toISOString().slice(0,10)
const weekday = m=>'周'+'日一二三四五六'[new Date(m*ms).getUTCDay()]
const formats = new Map()

function clock(zone) {
  if (!zone) throw RangeError('请手选一个时区。')
  if (!formats.has(zone)) formats.set(zone,new Intl.DateTimeFormat('en-GB',{
    timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'
  }))
  return formats.get(zone)
}

/** 设备时区只用来显示本机钟点，不用它判断居住地或账户资格。 */
export function deviceZone(detect=()=>Intl.DateTimeFormat().resolvedOptions().timeZone) {
  try {
    const zone = detect()
    clock(zone)
    return zone
  } catch { return '' }
}

export function zoneName(zone) {
  const city = Object.keys(cityZones).find(city=>cityZones[city]===zone)
  if (city) return city
  if (zone==='UTC') return '协调世界时'
  if (zone==='Asia/Tokyo') return '东京'
  if (!zone) return '你这里'
  try {
    const parts = new Intl.DateTimeFormat('zh-CN',{timeZone:zone,timeZoneName:'longGeneric'}).formatToParts()
    const name = parts.find(p=>p.type==='timeZoneName')?.value
    if (name && /[\u3400-\u9fff]/.test(name) && !/[a-z/]/i.test(name)) return name
  } catch { /* 不支持的时区或语言保留中文称呼。 */ }
  return '你这里'
}

/** 在给定瞬间读当地年月日和时分。钟面值只用于比较，不能直接当成真实瞬间。 */
function wall(instant,zone) {
  const values = Object.fromEntries(clock(zone).formatToParts(instant*ms).map(p=>[p.type,p.value]))
  return Date.UTC(+values.year,+values.month-1,+values.day,+values.hour,+values.minute)/ms
}

export function offset(instant,zone) {
  return wall(instant,zone)-instant
}

/** 当地钟面可能不存在，或对应两个瞬间。用前后两天的偏移反查并逐个验算。
 * @param {string} date @param {number} minute @param {string} zone */
export function possibleTimes(date,minute,zone) {
  const target = midnight(date)+minute
  if (!zone || !Number.isFinite(target) || dateOf(target)!==date || !Number.isInteger(minute) || minute<0 || minute>=day) return []
  const offsets = new Set([-day,0,day].map(diff=>offset(target+diff,zone)))
  return Array.from(offsets,diff=>target-diff).filter(t=>wall(t,zone)===target).sort((a,b)=>a-b)
}

export function offsetLabel(diff) {
  return 'UTC'+(diff<0?'−':'+')+hm(Math.abs(diff))
}

/** @param {number} instant @param {string} zone @param {string} marketDay */
export function localPage(instant,zone,marketDay) {
  const local = wall(instant,zone)
  const date = dateOf(local)
  const minute = local%day
  const next = date>marketDay
  const prior = date<marketDay
  const time = hm(minute)
  const dateLabel = Number(date.slice(5,7))+'月'+Number(date.slice(8))+'日 '+weekday(local)
  return {city:zoneName(zone),date:dateLabel,time,next,prior,minute,iso:date,offset:local-instant,
    label:(next?'第二天，':prior?'前一天，':'')+date.slice(0,4)+'年'+dateLabel+' '+time}
}

/** 只陈述资料覆盖的日期。其它工作日只能作为假设，不据此设置真实提醒。 */
export function schedule(date) {
  const dayOfWeek = new Date(midnight(date)*ms).getUTCDay()
  if (!dayOfWeek || dayOfWeek===6 || ['2026-04-03','2026-12-25'].includes(date)) return {kind:'休市'}
  const early = date===earlyDay
  return {kind:early?'提前收盘':sampleDays.includes(date)?'正常全日':'假设正常全日',
    open:possibleTimes(date,570,newYork)[0],close:possibleTimes(date,early?earlyClose:960,newYork)[0]}
}

export function localSession(date,zone) {
  const {open,close,kind} = schedule(date)
  if (!zone || open==null || close==null) return null
  return {open:localPage(open,zone,date),close:localPage(close,zone,date),duration:close-open,kind}
}

/** 一月提醒是每天响一次，选离本次开盘最近的真实瞬间，跨午夜也按分钟计。 */
export function reminderMinutes(date,zone,minute) {
  const {open} = schedule(date)
  if (open==null || !zone) return null
  const today = dateOf(wall(open,zone))
  const alarms = [-day,0,day].flatMap(d=>possibleTimes(dateOf(midnight(today)+d),minute,zone))
  const nearest = alarms.sort((a,b)=>Math.abs(a-open)-Math.abs(b-open))[0]
  return nearest==null || Math.abs(nearest-open)>day/2 ? null : nearest-open
}

/** 用当地正午的偏移找出换钟日。月份是样日，换钟日由当年时区库给出。 */
const changes = new Map()
export function clockChanges(year,zone) {
  const key = year+'/'+zone
  if (!changes.has(key)) {
    const list = []
    let previous
    for (let m=midnight(year+'-01-01')-day;m<midnight((year+1)+'-01-01');m+=day) {
      const date = dateOf(m)
      const noon = possibleTimes(date,720,zone)[0]
      if (noon==null) continue
      const current = offset(noon,zone)
      if (previous!=null && previous!==current) list.push({date,minutes:current-previous})
      previous = current
    }
    changes.set(key,list)
  }
  return changes.get(key)
}

/** 作息每次拖动会重算，预先把正常全日内每个真实分钟映到当地。
 * 不能拿当地收盘数字直接减开盘数字，跨日和换钟都可能使相减失真。 */
const timelines = new Map()
export function awake(date,zone,up,bed,skip=false) {
  const {open,close} = schedule(date)
  if (open==null || close==null || !zone ||
    ![up,bed].every(t=>Number.isInteger(t)&&t>=0&&t<day&&t%30===0) || (!skip && up===bed)) return null
  const key = date+'/'+zone
  if (!timelines.has(key)) {
    const local = Array.from({length:close-open},(_,i)=>wall(open+i,zone)%day)
    timelines.set(key,local)
  }
  /** @type {number[]} */
  const times = timelines.get(key)
  const spans = []
  let start = -1
  for (let i=0;i<=times.length;i++) {
    const t = times[i]
    const visible = i<times.length && !skip && (up<bed ? up<=t && t<bed : up<=t || t<bed)
    if (visible && start<0) start = i
    if (!visible && start>=0) {
      spans.push({from:start/times.length,to:i/times.length,minutes:i-start,
        start:localPage(open+start,zone,date),end:localPage(open+i,zone,date)})
      start = -1
    }
  }
  return {spans,minutes:spans.reduce((sum,s)=>sum+s.minutes,0),atOpen:spans[0]?.from===0}
}
