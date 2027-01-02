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
const chooseCity = (city,select)=>switches('在哪个地方看？',[own,'北京','悉尼','伦敦','纽约','洛杉矶'],city,select,c=>c===own?'用这台设备的时区':'换到'+c)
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
    if (!zone) return {items,result:'没能读到你设备的时区。请选择一座城市。'}
    const local = localSession(date,zone)
    const ny = localSession(date,newYork)
    const normal = action('normal','回到正常开盘和收盘的那天',()=>change({date:january,revealed:false,answer:0}))
    if (!local) {
      items.push(normal)
      return {items,result:date+' 这天休市。没有开盘和收盘时间，也不会设提醒。'}
    }
    const early = date===earlyDay
    const closing = side==='收盘'
    const closingQuestion = '你所在的城市是哪一天收盘？'
    const page = closing?local.close:local.open
    const eastern = closing?ny.close:ny.open
    const day = Number(date.slice(-2))
    items.push(calendarPair(eastern,page,revealed),
      switches('你要看开盘还是收盘？',['开盘','收盘'],side,v=>change({side:v,revealed:false,answer:0}),v=>'看'+v+'时间'))
    if (closing) {
      items.push(switches(closingQuestion,[day,day+1],answer,n=>change.answer({answer:n,revealed:true}),n=>n+' 日'))
    } else items.push(action('flip',revealed?'收起当地的日期和时间':'翻开当地的日历',()=>change({revealed:!revealed}),true))
    items.push(row(action('holiday','看看休市的那天',()=>change({date:'2026-04-03',revealed:false,answer:0},'normal')),
      early ? normal : action('short','看看提前收盘的那天',()=>change({date:earlyDay,side:'收盘',revealed:false,answer:0},'normal'))))
    const judgment = closing && revealed ? judged(answer===Number(page.iso.slice(-2)),
      '你选对了收盘日期。','你选的日期不对，看看当地日历上是几号。',closingQuestion+(answer-day)) : undefined
    const intro = early ? '纽约提前收盘。它旗下的电子市场 Arca，收盘以后可以交易到纽约时间 '+hm(arcaEnd)+'。' : ''
    const result = revealed ? '纽约在 '+eastern.date+side+'。换到'+page.city+'，就是'+page.label+'。'+intro :
      '2026 年 '+ny.open.date+'。'+(early?intro:'纽约照平常的时间开盘和收盘。')+(closing?'先猜'+page.city+'是哪一天收盘。':'先翻开'+page.city+'的日历。')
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
  const since = last ? '，从 '+last.date.slice(5)+' 起，' : '，'
  return zoneName(zone)+'的钟'+since+(delta===0?'和一月一样':(delta>0?'比一月拨快了 ':'比一月拨慢了 ')+Math.abs(delta)+' 分钟')
}

const months = ['一月','三月中','四月初','七月','十月中','十月底','十二月','二月','五月','六月','八月','九月','十一月']
const alarmDays = [...sampleDays,'2026-02-11','2026-05-13','2026-06-17','2026-08-12','2026-09-16','2026-11-18']
const alarmOrder = [0,7,1,2,8,9,3,10,11,4,5,12,6]

/** @type {import('./story.js').Lab} */
function alarms(state,save) {
  return experiment(state,save,{city:own,month:0},marketGaps[2],({city,month},change)=>{
    const zone = zoneOf(city)
    /** @type {HTMLElement[]} */
    const items = [chooseCity(city,c=>change({city:c}))]
    if (!zone) return {items,result:'请选择一座城市来看闹钟。'}
    const date = alarmDays[month]
    const first = localSession(january,zone).open
    const {open,close} = localSession(date,zone)
    const changed = month ? [...new Set([newYork,zone])]
      .map(z=>clockSinceJanuary(date,z)).join('。')+'。' : ''
    const late = reminderMinutes(date,zone,first.minute)
    const next = alarmOrder[alarmOrder.indexOf(month)+1]
    items.push(pinnedAlarm(open.city,first.time,open.time,open.date.split(' ')[0],changed),
      action('next-month',next===undefined?'回到一月':'接着看'+months[next],()=>change({month:next ?? 0}),true),
      switches('直接跳到几个有代表性的日子',[0,1,2,3,4,5,6],month,m=>change({month:m}),m=>'看'+months[m]))
    const formula = '纽约的交易日是 '+date+'。在'+open.city+'，从 '+short(open)+' 开到 '+short(close)+'。'
    const shift = late==null?'今天没有这个钟点，要重新设闹钟':!late?'刚好赶上开盘':(late>0?'到开盘后 ':'在开盘前 ')+Math.abs(late)+' 分钟才响'
    const result = open.city+'在'+open.label+'开盘。如果每天还用一月设的时间，闹钟'+shift+'。'
    return {items,formula,result}
  },s=>s.month!==0)
}

const orderMessage = {'这里此刻不撮合':'这家市场现在没有交易，单子送不出去。','允许参加':'这家券商收这个时段的单，单子可以送出去。','不接此时段的单':'你关了常规时段以外的买卖，单子送不出去。','信息不足':'现在还不能判断单子能不能送出去。'}
const scopeLabels = {'四段都接':'打开收盘以后的买卖','只接常规单':'关掉收盘以后的买卖','没写明':'看看券商没写清楚时怎么办'}
const stamps = [239,240,570,960,961,1170,1230,1260]
const exceptions = [
  {label:'看周五晚上',date:'2026-12-18',minute:1290}, {label:'看周日晚上',date:'2026-12-20',minute:1290},
  {label:'看 24 日提前收盘',date:earlyDay,minute:arcaEnd}, {label:'看 27 日夜盘',date:'2026-12-27',minute:1260}
]
/** @type {Record<string,string>} */
const phaseInfo = {
  夜盘:'这是收盘后的更晚一段交易。平时从周日到周四，每晚 21:00 开始，到第二天 04:00 结束。',
  盘前:'从 04:00 到 09:30 是盘前，平常的交易还没开始。',
  常规:'平常从早上 09:30 开盘，到下午 16:00 收盘。',
  盘后:'下午 16:00 一到，就进入盘后。正常交易日，这一段到 20:00 结束。',
  空档:'从 20:00 到 21:00，这里没有成交，其他地方可能有。',
  周末休市:'平常周五 20:00 以后，这里没有夜盘。',
  假日休市:'12 月 24 日盘后只到 17:00。下一次能在这里做夜盘交易，是 27 日周日 21:00。',
  信息不足:'请查这家交易所当天什么时候可以买卖。',
  常规时段以外:'纽约证券交易所主市场和它旗下的电子市场，用的是不同的时刻表。'
}

/** @type {import('./story.js').Lab} */
function stampsLab(state,save) {
  const start = {minute:1170,venue:'电子市场',scope:'四段都接',visible:false,exception:-1}
  return experiment(state,save,start,marketGaps[3],({minute,venue,scope,visible,exception},change)=>{
    const special = exceptions[exception]
    const date = special?.date ?? '2026-12-16'
    const time = special?.minute ?? minute
    const phase = phaseAt(date,time,venue==='主市场')
    const allowed = orderAccess(phase,scope)
    const stamp = '12月'+date.slice(-2)+'日 '+hm(time)
    const items = [venueStamp(stamp,visible?'纽交所'+venue:'',phase,orderMessage[allowed],()=>change({visible:!visible}))]
    if (!visible) return {items,result:'先点这笔记录，看看成交时是几点、在哪里成交。'}
    items.push(switches('查 16 日不同时刻能不能成交',stamps,special?-1:minute,m=>change({minute:m,exception:-1}),hm),
      switches('选成交的地方',['电子市场','主市场'],venue,v=>change({venue:v,exception:-1}),v=>v==='电子市场'?'看纽交所的电子市场':'看纽交所的主市场'),
      switches('模拟券商收不收这张单？',['四段都接','只接常规单','没写明'],scope,s=>change({scope:s}),s=>scopeLabels[s]))
    if (venue==='电子市场') items.push(switches('试试周末和假日的时间',[0,1,2,3],exception,e=>change({exception:e}),e=>exceptions[e].label))
    const result = '你看到的是纽交所'+venue+'。'+phaseInfo[phase]+orderMessage[allowed]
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
    if (!zone) return {items,result:'没能读到你设备的时区。请选择一座城市。'}
    const {open,close} = localSession(date,zone)
    const view = awake(date,zone,up,bed,skip)
    slider ??= bedtimeSlider(bed,v=>preview({bed:v,skip:false}),v=>change({bed:v,skip:false}))
    slider.sync(bed)
    const adjust = (step,when)=>change(when==='睡觉'?{bed:shiftHalfHour(bed,step),skip:false}:{up:shiftHalfHour(up,step),skip:false})
    items.push(switches('选纽约哪一天的开盘时间',[january,july],date,d=>change({date:d}),d=>d===january?'看 1 月 14 日':'看 7 月 15 日'),
      slider.node,
      adjusters('你要几点睡觉？',action('bed-earlier','把睡觉时间提前半小时',()=>adjust(-30,'睡觉')),action('bed-later','把睡觉时间推迟半小时',()=>adjust(30,'睡觉'))),
      adjusters('你要几点起床？',action('rise-earlier','把起床时间提前半小时',()=>adjust(-30,'起床')),el('span','market-wake-time',hm(up)+' 起床'),
        action('rise-later','把起床时间推迟半小时',()=>adjust(30,'起床'))),
      action('skip',skip?'按起床和睡觉时间重新算':'试试一天都不看',()=>change({skip:!skip})))
    if (skip) return {items,result:'你选了一整天都不看，能看到 0 分钟。睡觉和起床时间还在，随时可以按原时间再算。'}
    if (!view) return {items,result:'睡觉和起床设在了同一个时间。改掉其中一个，再看看能看到多久。'}
    items.push(wakingStrip(short(open),short(close),view.spans))
    const intervals = view.spans.map(s=>short(s.start)+' 至 '+short(s.end)).join('、')
    const result = open.city+'，'+(view.minutes?
      '你从 '+intervals+' 醒着，能看到 '+view.minutes+' 分钟。'+(view.atOpen?'能':'不能')+'看到开盘。':
      '你在交易时段都在睡觉，能看到 0 分钟。醒来以后可以看记录。')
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
      switches('这次要买几股？',[0,1,2,3],qty,n=>change({qty:n}),n=>n?'试买 '+n+' 股':'先不买'),
      switches('什么时候买？',['常规','夜里','没有卖方'],depth,d=>change({depth:d}),d=>d==='没有卖方'?'试试没有人卖':d==='常规'?'换成白天买':'换成晚上买'),
      row(action('bid',bid===990?'让其他买家只出 9.50 美元':'让其他买家改回 9.90 美元',()=>change({bid:bid===990?950:990})),
        action('limit','把每股最高买价改成 '+(limit===1100?10:11)+' 美元',()=>change({limit:limit===1100?1000:1100}))),
      switches('下单前准备多少钱？',[3300,3000],cash,n=>change({cash:n}),n=>'只准备 '+n/100+' 美元')]
    const formula = order.quantity ? order.prices.map(n=>n/100).join(' ＋ ')+' ＝ '+money(order.paid/100)+' 美元。' :
      '按每股最高买价乘股数，你要先准备 '+order.need/100+' 美元。'
    if (!qty) return {items,formula,result:'你还没下单。先试着买 1 股。'}
    if (order.shortage) return {items,formula,result:'按你写的最高买价准备钱，还差 '+order.shortage/100+' 美元。这张单没有送出，也没有扣钱。'}
    const compare = depth==='夜里' && order.quantity===qty ?
      (order.paid===qty*1000?'和白天买同样多的股数，花的钱一样。':'和白天买同样多的股数比，你多付了 '+(order.paid/100-10*qty)+' 美元。'):''
    const result = '你花 '+order.paid/100+' 美元，买到 '+order.quantity+' 股，还有 '+order.unfilled+' 股没买到。'+
      (order.unfilled?'这次模拟里，没买到的部分已经撤掉。':compare)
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
