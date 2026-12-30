import {el} from './dom.js'
import {money} from './numbers.js'
import {judged,experiment,action,row,switches,adjusters} from './experiment.js'
import {marketGaps} from './market.js'
import {earlyDay,arcaEnd,newYork,cityZones,deviceZone,zoneName,sampleDays,hm,schedule,localSession,awake,
  reminderMinutes,clockChanges} from './market-clock.js'
import {phaseAt,orderAccess,ticketOrder} from './market-math.js'
import {calendarPair,pinnedAlarm,venueStamp,wakingStrip,bedtimeSlider,askTickets} from './market-visuals.js'

const own = '我的时区'
const zoneOf = key=>key===own ? deviceZone() : cityZones[key]
const chooseCity = (city,select)=>switches('换到哪座钟',[own,'北京','悉尼','伦敦','纽约','洛杉矶'],city,select)
const january = sampleDays[0]
const july = sampleDays[3]
const short = page=>Number(page.iso.slice(-2))+'日 '+page.time

/** @type {import('./story.js').Lab} */
function calendars(state,save) {
  const start = {city:own,side:'开盘',revealed:false,answer:0,date:january}
  return experiment(state,save,start,marketGaps[1],({city,side,revealed,answer,date},change)=>{
    const zone = zoneOf(city)
    /** @type {HTMLElement[]} */
    const items = [chooseCity(city,c=>change({city:c,answer:0,revealed:false}))]
    if (!zone) return {items,result:'没有识别到设备时区。请手选一个地点，不猜所在地。'}
    const local = localSession(date,zone)
    const ny = localSession(date,newYork)
    const normal = action('normal','回到正常全日',()=>change({date:january,revealed:false,answer:0}))
    if (!local) {
      items.push(normal)
      return {items,result:date+' '+schedule(date).kind+'。这天没有开收盘，不生成提醒。'}
    }
    const early = date===earlyDay
    const closing = side==='收盘'
    const page = closing?local.close:local.open
    const eastern = closing?ny.close:ny.open
    const day = Number(date.slice(-2))
    items.push(calendarPair(eastern,page,revealed),
      switches('看哪一刻',['开盘','收盘'],side,v=>change({side:v,revealed:false,answer:0})))
    if (closing) {
      items.push(switches('先猜收盘是哪天',[day,day+1],answer,n=>change.answer({answer:n,revealed:true}),n=>n+' 日'))
    } else items.push(action('flip',revealed?'盖住本地日期':'翻到我这里',()=>change({revealed:!revealed}),true))
    items.push(row(action('holiday','试休市日',()=>change({date:'2026-04-03',revealed:false,answer:0},'normal')),
      early ? normal : action('short','试提前收盘日',()=>change({date:earlyDay,side:'收盘',revealed:false,answer:0},'normal'))))
    const judgment = closing && revealed ? judged(answer===Number(page.iso.slice(-2)),
      '日期对了。','再看本地日期。','先猜收盘是哪天'+(answer-day)) : undefined
    const intro = early ? '纽约提前收盘，旗下电子市场（Arca）盘后到美东 '+hm(arcaEnd)+'。' : ''
    const result = revealed ? '纽约 '+eastern.date+side+'，'+page.city+'是'+page.label+'。'+intro :
      '2026 年 '+ny.open.date+'。'+(early?intro:'纽约正常全日。')+(closing?'先猜'+page.city+'的收盘日期。':'先翻到'+page.city+'。')
    return {items,result,judgment}
  },s=>s.revealed)
}

/** 与闹钟用同一个一月样日。只标出最近一次换钟日，快慢取两次开盘时的净差。 */
function clockSinceJanuary(date,zone) {
  const first = localSession(january,zone).open
  const now = localSession(date,zone).open
  const delta = now.offset-first.offset
  const last = clockChanges(Number(date.slice(0,4)),zone)
    .filter(x=>first.iso<x.date && x.date<=now.iso).at(-1)
  const since = last ? ' '+last.date.slice(5)+' 起' : ''
  return zoneName(zone)+since+(delta===0?'相同':(delta>0?'快 ':'慢 ')+Math.abs(delta)+' 分钟')
}

const months = ['一月','三月中','四月初','七月','十月中','十月底','十二月']

/** @type {import('./story.js').Lab} */
function alarms(state,save) {
  return experiment(state,save,{city:own,month:0},marketGaps[2],({city,month},change)=>{
    const zone = zoneOf(city)
    /** @type {HTMLElement[]} */
    const items = [chooseCity(city,c=>change({city:c}))]
    if (!zone) return {items,result:'请手选一个地点。'}
    const date = sampleDays[month]
    const first = localSession(january,zone).open
    const {open,close} = localSession(date,zone)
    const changed = month ? [...new Set([newYork,zone])]
      .map(z=>clockSinceJanuary(date,z)).join('，') : ''
    const late = reminderMinutes(date,zone,first.minute)
    items.push(pinnedAlarm(open.city,first.time,open.time,open.date.split(' ')[0],changed),
      switches('纽约交易日',[0,1,2,3,4,5,6],month,m=>change({month:m}),m=>months[m]))
    const formula = '纽约 '+date+'。'+open.city+' '+short(open)+' 至 '+short(close)+'。'
    const shift = late==null?'该钟点不存在，重选提醒':!late?'刚好赶上':(late>0?'晚 ':'早 ')+Math.abs(late)+' 分钟'
    const result = open.city+'在'+open.label+'开盘。沿用一月的每日提醒，'+shift+'。'
    return {items,formula,result}
  },s=>s.month!==0)
}

const stamps = [239,240,570,961,1230,1260]
const exceptions = [
  {label:'周五',date:'2026-12-18',minute:1290}, {label:'周日',date:'2026-12-20',minute:1290},
  {label:'24 日',date:earlyDay,minute:arcaEnd}, {label:'27 日',date:'2026-12-27',minute:1260}
]
/** @type {Record<string,string>} */
const phaseInfo = {
  夜盘:'盘后更晚的交易。正常周，周日至周四晚 21:00 至次日 04:00。',
  盘前:'04:00 至 09:30，常规交易还没开始。',
  常规:'正常全日 09:30 至 16:00。',
  盘后:'正常全日 16:00 至 20:00。',
  空档:'20:00 至 21:00 这里不撮合，别处可能有成交。',
  周末休市:'正常周五 20:00 后不接周五夜盘。',
  假日休市:'12 月 24 日盘后只到 17:00。下一场夜盘从 27 日周日 21:00 开始。',
  信息不足:'请查当天该市场的时刻表。',
  常规时段以外:'主市场不照搬旗下电子市场的时刻表。'
}

/** @type {import('./story.js').Lab} */
function stampsLab(state,save) {
  const start = {minute:1230,venue:'电子市场',scope:'四段都接',visible:false,exception:-1}
  return experiment(state,save,start,marketGaps[3],({minute,venue,scope,visible,exception},change)=>{
    const special = exceptions[exception]
    const date = special?.date ?? '2026-12-16'
    const time = special?.minute ?? minute
    const phase = phaseAt(date,time,venue==='主市场')
    const allowed = orderAccess(phase,scope)
    const stamp = '12月'+date.slice(-2)+'日 '+hm(time)
    const items = [venueStamp(stamp,visible?'纽交所'+venue:'',phase,allowed,()=>change({visible:!visible}))]
    if (!visible) return {items,result:'这时能在这里成交吗？先核对场所。'}
    items.push(switches('16 日的六个时刻',stamps,special?-1:minute,m=>change({minute:m,exception:-1}),hm),
      switches('场所',['电子市场','主市场'],venue,v=>change({venue:v,exception:-1})),
      switches('模拟券商',['四段都接','只接常规单','没写明'],scope,s=>change({scope:s})))
    if (venue==='电子市场') items.push(switches('周末和假日',[0,1,2,3],exception,e=>change({exception:e}),e=>exceptions[e].label))
    const result = venue+'，'+phase+'。'+phaseInfo[phase]+(allowed==='这里此刻不撮合'?'':'你的账户'+allowed+'。')
    return {items,result}
  },s=>s.visible)
}

const shiftHalfHour = (minute,step)=>(minute+step+1440)%1440

/** 保留同一个滑杆，拖过午夜或起睡同刻时都不替换触点。
 * @type {import('./story.js').Lab} */
function bedtime(state,save) {
  const start = {city:own,date:january,up:420,bed:1380,skip:false}
  /** @type {ReturnType<typeof bedtimeSlider>} */
  let slider
  return experiment(state,save,start,marketGaps[4],({city,date,up,bed,skip},change,preview)=>{
    const zone = zoneOf(city)
    /** @type {HTMLElement[]} */
    const items = [chooseCity(city,c=>change({city:c}))]
    if (!zone) return {items,result:'没有识别到时区，请手选一个地点。'}
    const {open,close} = localSession(date,zone)
    const view = awake(date,zone,up,bed,skip)
    slider ??= bedtimeSlider(bed,v=>preview({bed:v,skip:false}),v=>change({bed:v,skip:false}))
    slider.sync(bed)
    const adjust = (step,when)=>change(when==='睡觉'?{bed:shiftHalfHour(bed,step),skip:false}:{up:shiftHalfHour(up,step),skip:false})
    items.push(switches('纽约样日',[january,july],date,d=>change({date:d}),d=>d===january?'1 月 14 日':'7 月 15 日'),
      slider.node,
      adjusters('调整睡觉时间',action('bed-earlier','早睡半小时',()=>adjust(-30,'睡觉')),action('bed-later','晚睡半小时',()=>adjust(30,'睡觉'))),
      adjusters('调整起床时间',action('rise-earlier','早起半小时',()=>adjust(-30,'起床')),el('span','market-wake-time',hm(up)+' 起'),
        action('rise-later','晚起半小时',()=>adjust(30,'起床'))),
      action('skip',skip?'按作息看':'全天不看',()=>change({skip:!skip})))
    if (skip) return {items,result:'主动选了全天不看，0 分钟。作息保留，随时可以再试。'}
    if (!view) return {items,result:'睡觉和起床不能同刻，换一个时间再算。'}
    items.push(wakingStrip(short(open),short(close),view.spans))
    const intervals = view.spans.map(s=>short(s.start)+' 至 '+short(s.end)).join('、')
    const result = open.city+'，'+(view.minutes?
      '能看到 '+intervals+'，共 '+view.minutes+' 分钟。'+(view.atOpen?'能':'不能')+'看到开盘。':
      '0 分钟。这段时间你在睡觉，可以等醒来再看记录。')
    return {items,result}
  },s=>s.skip || s.bed!==s.up && !!zoneOf(s.city))
}

/** @type {import('./story.js').Lab} */
function tickets(state,save) {
  const start = {qty:0,depth:'常规',bid:990,limit:1100,cash:3300}
  return experiment(state,save,start,marketGaps[5],({qty,depth,bid,limit,cash},change)=>{
    const asks = depth==='常规'?[1000,1000,1000]:depth==='夜里'?[1000,1100,1100]:[]
    const order = ticketOrder(asks,qty,limit,cash,bid)
    const items = [askTickets(asks,order.quantity,bid),
      switches('买几股',[0,1,2,3],qty,n=>change({qty:n}),n=>'买 '+n+' 股'),
      switches('卖方报价',['常规','夜里','没有卖方'],depth,d=>change({depth:d}),d=>d==='没有卖方'?d:d==='常规'?'常规 · 3 股':'夜里 · 1 股'),
      row(action('bid',bid===990?'买家退一步':'买家回到原价',()=>change({bid:bid===990?950:990})),
        action('limit','上限 '+limit/100+' 美元，改为 '+(limit===1100?10:11),()=>change({limit:limit===1100?1000:1100}))),
      switches('备款',[3300,3000],cash,n=>change({cash:n}),n=>'有 '+n/100+' 美元')]
    const formula = order.quantity ? order.prices.map(n=>n/100).join(' ＋ ')+' ＝ '+money(order.paid/100)+' 美元。' :
      '备款＝上限 × 股数＝'+order.need/100+' 美元。'
    if (!qty) return {items,formula,result:'0 股不发单。先试买 1 股。'}
    if (order.shortage) return {items,formula,result:'按上限备钱，还差 '+order.shortage/100+' 美元。整单不发，扣款 0 美元。'}
    const compare = depth==='夜里' && order.quantity===qty ?
      (order.paid===qty*1000?'和常规花得一样多。':'比常规买齐多付 '+(order.paid/100-10*qty)+' 美元。'):''
    const result = '你花 '+order.paid/100+' 美元，买到 '+order.quantity+' 股，还有 '+order.unfilled+' 股没买到。'+
      (order.unfilled?'本次试算的余单已撤。':compare)
    return {items,formula,result}
  },s=>s.qty>0)
}

/** @type {Record<number,import('./story.js').Lab>} */
const experiments = {1:calendars,2:alarms,3:stampsLab,4:bedtime,5:tickets}
export function marketLab(part,state,save) {
  const card = experiments[part](state,save)
  card.classList.add('market-controls')
  return card
}
