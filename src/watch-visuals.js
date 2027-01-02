import {button, el} from './dom.js'
import {money, whole} from './numbers.js'
import {tone} from './widgets.js'

/** @typedef {'9:18'|'9:23'|'9:25'} MatchTime */
/** @typedef {{time:MatchTime,reference:number|null,qty:number|null,open:number|null,bought:number|null}} MatchView */
/** @typedef {{time:string,ref:string,detail:string,matched:boolean}} Ticket */
/** @typedef {'order'|'close'} Reminder */

const matchTimes = /** @type {MatchTime[]} */ (['9:18', '9:23', '9:25'])
const reminderTimes = ['14:50', '14:58', '15:01']

/** @param {string} key @param {string} title @param {()=>void} run @param {string} [kind] */
function control(key, title, run, kind = '') {
  const node = button(title, run, ('watch-control ' + kind).trim())
  node.dataset.focus = key
  return node
}

/** @param {string} style @param {string} [label] */
function figureOf(style, label) {
  const figure = el('figure', 'watch-panel ' + style)
  if (label) figure.append(el('figcaption', 'watch-caption', label))
  return figure
}

/** @param {number|null} value @param {'元'|'股'} unit @param {string} [empty] */
function reading(value, unit, empty = '暂无数据') {
  return value === null ? empty : (unit === '元' ? money(value) : whole(value)) + ' ' + unit
}

/** @param {string} label @param {string} value */
function paperField(label, value) {
  const field = el('div', 'watch-paper-field')
  field.append(el('dt', '', label), el('dd', '', value))
  return field
}

/**
 * @template {string} T
 * @param {string} key @param {string} label @param {readonly T[]} times
 * @param {(time:T)=>boolean} pressed @param {(time:T)=>void} onTime
 */
function timeStrip(key, label, times, pressed, onTime) {
  const group = el('div', 'watch-time-strip')
  group.setAttribute('role', 'group')
  group.setAttribute('aria-label', label)
  for (const time of times) {
    const pick = control(key + '-' + time, time, () => onTime(time), 'watch-time-button')
    pick.setAttribute('aria-pressed', String(pressed(time)))
    group.append(pick)
  }
  return group
}

/** @param {MatchView} view @param {(time:MatchTime)=>void} onTime @returns {HTMLElement} */
export function matchSlips(view, onTime) {
  const figure = figureOf('watch-match')
  const before = view.time !== '9:25'
  figure.append(timeStrip('watch-match', '切换集合竞价时刻', matchTimes, time => time === view.time, onTime))
  const papers = el('div', 'watch-match-papers')
  papers.toggleAttribute('data-provisional', before)

  const market = el('section', 'watch-paper watch-market-paper')
  market.setAttribute('aria-label', before ? '开盘前试着算出的价格和股数' : '开盘行情')
  const marketFields = el('dl', 'watch-paper-fields')
  if (before) {
    marketFields.append(paperField('参考价', reading(view.reference, '元')), paperField('能配成', reading(view.qty, '股')))
  } else {
    marketFields.append(paperField('开盘价', reading(view.open, '元', '还没有开盘价')))
  }
  market.append(el('strong', 'watch-paper-title', before ? '开盘前试算' : '市场开盘'), marketFields)
  const receipt = el('section', 'watch-paper watch-my-paper')
  receipt.setAttribute('aria-label', '我的买单')
  const myFields = el('dl', 'watch-paper-fields')
  myFields.append(paperField('开盘成交', before ? '还没开盘' : reading(view.bought, '股', '还没收到消息')))
  receipt.append(el('strong', 'watch-paper-title', '我的买单'), myFields)
  papers.append(market, receipt)
  figure.append(papers)
  return figure
}

/** @param {Ticket[]} tickets @param {(index:number)=>void} onPick @returns {HTMLElement} */
export function orderTrail(tickets, onPick) {
  const figure = figureOf('watch-trail')
  figure.setAttribute('aria-label', '按时间点开同一张买单的记录，先核对单号')
  const path = el('ol', 'watch-ticket-list')
  const confirmed = tickets.map((ticket, index) => ticket.matched ? index : -1).filter(index => index >= 0)
  const head = confirmed[0] ?? -1
  const tail = confirmed.at(-1) ?? -1
  for (const [index, ticket] of tickets.entries()) {
    const row = el('li', 'watch-ticket')
    row.toggleAttribute('data-matched', ticket.matched)
    row.toggleAttribute('data-path-in', index > head && index <= tail)
    row.toggleAttribute('data-path-out', index >= head && index < tail)
    const mark = el('span', 'watch-ticket-marker', ticket.matched ? '✓' : '')
    mark.setAttribute('aria-hidden', 'true')
    const select = control('watch-ticket-' + index, ticket.ref, () => onPick(index), 'watch-ticket-ref')
    select.setAttribute('aria-label', ticket.time + '，单号 ' + ticket.ref + '，' + ticket.detail)
    select.setAttribute('aria-pressed', String(ticket.matched))
    row.append(mark, el('span', 'watch-ticket-time', ticket.time), select,
      el('span', 'watch-ticket-detail', ticket.detail))
    path.append(row)
  }
  figure.append(path)
  return figure
}

/**
 * @param {readonly string[]} times @param {readonly string[]} selected
 * @param {(time:string)=>void} onToggle @returns {HTMLElement}
 */
export function visitStrip(times, selected, onToggle) {
  const figure = figureOf('watch-visits')
  figure.append(timeStrip('watch-visit', '点一下你今天想看行情的时间，再点一次就取消', times,
    time => selected.includes(time), onToggle))
  return figure
}

/**
 * @param {string|null} orderTime @param {string|null} closeTime @param {boolean} noOrder
 * @param {(reminder:Reminder,time:string)=>void} onPick @returns {HTMLElement}
 */
export function reminders(orderTime, closeTime, noOrder, onPick) {
  const figure = figureOf('watch-reminders')
  /** @type {{key:Reminder,title:string,time:string|null}[]} */
  const rows = [{key:'close', title:'记下收盘价', time:closeTime}]
  if (!noOrder) rows.unshift({key:'order', title:'查原来的单', time:orderTime})
  for (const {key, title, time} of rows) {
    const ticket = el('div', 'watch-reminder')
    const name = el('strong', 'watch-reminder-label', title)
    ticket.append(name, timeStrip('watch-reminder-' + key, title + '的时间', reminderTimes,
      pick => pick === time, pick => onPick(key, pick)))
    figure.append(ticket)
  }
  return figure
}

/** @typedef {{time:string, decision:boolean, seen:boolean, current:boolean, disabled:boolean, missed:boolean, settled:boolean}} DrillSlot */
/** @typedef {{label:string,value:string,change?:number}} DrillReading */
/** @typedef {{
 * group:'甲'|'乙', day:number, remaining:number, question:string, editable:boolean,
 * guide:string, slots:DrillSlot[], finish:string, canFinish:boolean, canTrade:boolean,
 * cash:number, shares:number, available:number, readings:DrillReading[],
 * receipt:string, replace?:HTMLElement
 * }} DrillView */
/** @typedef {(key:string,value?:string)=>void} DrillAction */

/** @param {DrillSlot[]} slots @param {DrillAction} act */
function drillTimes(slots, act) {
  const timebar = el('div', 'watch-drill-times')
  timebar.setAttribute('role', 'group')
  timebar.setAttribute('aria-label', '今天能查看的时刻')
  for (const slot of slots) {
    const pick = control('watch-look-' + slot.time, '', () => act('look', slot.time), 'watch-slot')
    pick.disabled = slot.disabled
    pick.toggleAttribute('data-seen', slot.seen)
    pick.toggleAttribute('data-decision', slot.decision)
    if (slot.current) pick.setAttribute('aria-current', 'time')
    const stamp = el('span', 'watch-slot-time', slot.time)
    pick.append(stamp)
    const label = slot.missed ? '已错过' : slot.settled ? '已决定' :
      slot.decision ? (slot.seen ? '待决定' : '可决定') : slot.seen ? '已看' : ''
    if (label) {
      const state = el('span', 'watch-slot-state', label)
      state.setAttribute('aria-hidden', 'true')
      pick.append(state)
    }
    pick.toggleAttribute('data-missed', slot.missed)
    pick.setAttribute('aria-label', [slot.time, label, slot.seen && (!slot.decision || slot.settled) ? '可重读' : '']
      .filter(Boolean).join('，'))
    timebar.append(pick)
  }
  return timebar
}

/** @param {DrillView} view @param {boolean} showGuide */
function drillReadout(view, showGuide) {
  const readout = el('div', 'watch-drill-readout')
  if (view.replace) {
    readout.classList.add('watch-drill-replace')
    readout.append(view.replace)
    return readout
  }
  readout.tabIndex = -1
  readout.dataset.focus = 'watch-reading'
  readout.setAttribute('role', 'status')
  readout.setAttribute('aria-atomic', 'true')
  if (view.receipt) {
    readout.classList.add('watch-drill-receipt')
    readout.append(el('p', '', view.receipt))
  } else if (view.readings.length) {
    const readings = el('dl', 'watch-drill-readings')
    for (const item of view.readings) {
      const field = el('div', 'watch-drill-field')
      const value = el('dd', '', item.value)
      if (item.change !== undefined) value.dataset.tone = tone(item.change)
      field.append(el('dt', '', item.label), value)
      readings.append(field)
    }
    readout.append(readings)
  } else if (showGuide) {
    readout.classList.add('watch-drill-empty')
    readout.append(el('p', 'watch-drill-guide', view.guide))
  }
  return readout
}

/** @param {DrillView} view @param {DrillAction} act @returns {HTMLElement} */
export function drillDesk(view, act) {
  const desk = el('section', 'watch-panel watch-drill')
  desk.setAttribute('aria-label', '三天看盘演练')
  desk.dataset.group = view.group
  desk.dataset.day = String(view.day)
  const timeline = el('header', 'watch-drill-timeline')
  const toolbar = el('div', 'watch-drill-toolbar')
  const schedule = el('span', 'watch-drill-day', '试算 · ' + view.group + '组 · 第 ' + view.day + ' 天')
  const remaining = el('strong', 'watch-drill-remaining', '还剩 ' + view.remaining + ' 眼')
  remaining.dataset.remaining = String(view.remaining)
  toolbar.append(schedule, remaining, control(view.replace?'watch-back':'watch-tools', view.replace ? '返回演练' : '回看与换组',
    () => act(view.replace ? 'back' : 'tools'), 'watch-drill-tools'))
  timeline.append(toolbar)

  const question = view.editable && !view.replace
    ? control('watch-goal', view.question, () => act('goal'), 'watch-drill-question')
    : el('p', 'watch-drill-question', view.question)
  if (!view.replace) timeline.append(question)
  if (!view.replace && view.slots.length) timeline.append(drillTimes(view.slots, act))

  const guideInReadout = !view.replace && !view.receipt && !view.readings.length
  const showFinish = !view.replace && !!view.finish
  const actions = el('div', 'watch-drill-next')
  if (!view.replace && !guideInReadout && view.guide) actions.append(el('p', 'watch-drill-guide', view.guide))
  if (showFinish) {
    const finish = control('watch-finish', view.finish, () => act('finish'), 'watch-drill-finish')
    finish.disabled = !view.canFinish
    actions.append(finish)
  }
  if (actions.childElementCount) timeline.append(actions)
  desk.append(timeline, drillReadout(view, guideInReadout && !!view.guide))

  const account = el('div', 'watch-drill-account')
  account.setAttribute('role', 'group')
  account.setAttribute('aria-label', '当前账户')
  for (const [label, value] of [
    ['现金', money(view.cash) + ' 元'],
    ['持有', whole(view.shares) + ' 股'],
    ['今天能卖', whole(view.available) + ' 股']
  ]) {
    const line = el('span', 'watch-account-item', label)
    line.append(el('strong', '', value))
    account.append(line)
  }
  desk.append(account)

  if (view.canTrade && !view.replace) {
    const trades = el('div', 'watch-drill-trades')
    trades.setAttribute('role', 'group')
    trades.setAttribute('aria-label', '这次的决定')
    for (const [key, label, value] of [
      ['buy', '买 100 股', '买'],
      ['sell', '卖 100 股', '卖'],
      ['hold', '不动', '不']
    ]) trades.append(control('watch-decide-' + key, label, () => act('decide', value), 'watch-drill-trade'))
    desk.append(trades)
  }
  return desk
}
