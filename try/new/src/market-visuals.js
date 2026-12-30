import {button, el} from './dom.js'
import {money} from './numbers.js'
import {range} from './widgets.js'

/** @typedef {{city:string,date:string,time:string,next:boolean}} ClockCard */
/** @typedef {{from:number,to:number}} WakeSegment */

let stampCount = 0

/**
 * @param {ClockCard} clock
 * @param {boolean} visible
 */
function calendarPage(clock, visible) {
  const page = el('div', 'market-calendar-page')
  page.append(el('strong', 'market-calendar-city', clock.city || '本地'))
  if (!visible) {
    page.append(el('span', 'market-calendar-cover', '日期和时间已盖住'))
    return page
  }
  page.append(el('span', 'market-calendar-date', clock.date || '待选日期'),
    el('strong', 'market-clock', clock.time || '—'))
  if (clock.next) page.append(el('span', 'market-calendar-next', '次日'))
  return page
}

/**
 * @param {ClockCard} ny
 * @param {ClockCard} local
 * @param {boolean} flipped
 * @returns {HTMLElement}
 */
export function calendarPair(ny, local, flipped) {
  const figure = el('figure', 'market-calendar')
  figure.setAttribute('aria-label', '纽约与本地日历')
  figure.append(calendarPage(ny, true), calendarPage(local, flipped))
  return figure
}

/**
 * @param {string} label
 * @param {string} clock
 */
function alarmNote(label, clock) {
  const note = el('div', 'market-alarm-note')
  note.append(el('span', '', label), el('strong', 'market-clock', clock || '—'))
  return note
}

/**
 * @param {string} city
 * @param {string} alarm
 * @param {string} current
 * @param {string} date
 * @param {string} changed
 * @returns {HTMLElement}
 */
export function pinnedAlarm(city, alarm, current, date, changed) {
  const figure = el('figure', 'market-alarm')
  const head = el('figcaption', 'market-alarm-head')
  head.append(el('strong', '', city), el('span', 'market-alarm-change', changed ? '与一月比，'+changed : '一月的钟点是比较起点'))
  if (changed) head.dataset.changed = ''
  const notes = el('div', 'market-alarm-notes')
  notes.append(alarmNote('一月旧提醒', alarm), alarmNote(date ? date + ' 开盘' : '这次开盘', current))
  figure.append(head, notes)
  return figure
}

/**
 * @param {string} clock
 * @param {string} venue
 * @param {string} phase
 * @param {string} allowed
 * @param {()=>void} reveal
 * @returns {HTMLElement}
 */
export function venueStamp(clock, venue, phase, allowed, reveal) {
  const card = el('div', 'market-stamp')
  const reading = el('div', 'market-stamp-reading')
  reading.id = 'market-stamp-reading-' + ++stampCount

  const stamp = button('', reveal, 'market-stamp-key')
  stamp.dataset.focus = 'stamp'
  stamp.setAttribute('aria-expanded', String(Boolean(venue)))
  stamp.setAttribute('aria-controls', reading.id)
  stamp.append(el('strong', '', '美东 ' + clock), el('span', '', venue ? '收起核对结果' : '核对行情时间和场所'))
  if (venue) {
    reading.append(el('strong', 'market-stamp-venue', venue))
    const labels = el('div', 'market-stamp-details')
    labels.append(el('span', '', '场所时段 ' + (phase || '待核对')),
      el('span', '', '账户权限 ' + (allowed || '信息不足')))
    reading.append(labels)
    stamp.setAttribute('aria-describedby', reading.id)
  } else {
    reading.append(el('span', 'market-stamp-covered', '场所、时段和权限已盖住'))
  }
  card.append(stamp, reading)
  return card
}

/**
 * @param {number} from
 * @param {number} to
 * @param {boolean} awake
 */
function wakeBand(from, to, awake) {
  const band = el('span', awake ? 'market-wake-band market-wake-band-awake' : 'market-wake-band')
  band.style.inlineSize = (to - from) * 100 + '%'
  if (to - from >= .2) band.textContent = awake ? '醒着' : '睡觉'
  return band
}

/**
 * @param {string} start
 * @param {string} end
 * @param {WakeSegment[]} segments 已算出的清醒区间，0 表示开盘，1 表示收盘。
 * @returns {HTMLElement}
 */
export function wakingStrip(start, end, segments) {
  const figure = el('figure', 'market-wake')
  const labels = el('div', 'market-wake-labels')
  const open = el('div', 'market-wake-endpoint')
  open.append(el('span', '', '开盘'), el('strong', '', start))
  const close = el('div', 'market-wake-endpoint')
  close.append(el('span', '', '收盘'), el('strong', '', end))
  labels.append(open, close)

  const bar = el('div', 'market-wake-bar')
  bar.setAttribute('aria-hidden', 'true')
  let cursor = 0
  for (const {from, to} of segments) {
    if (from > cursor) bar.append(wakeBand(cursor, from, false))
    bar.append(wakeBand(from, to, true))
    cursor = to
  }
  if (cursor < 1) bar.append(wakeBand(cursor, 1, false))

  const caption = el('figcaption', 'market-wake-caption')
  if (!segments.length) {
    caption.textContent = '开市时段没有清醒交集'
  } else if (segments.length === 1 && segments[0].from === 0 && segments[0].to === 1) {
    caption.textContent = '开市全程醒着'
  } else {
    const awake = el('span', 'market-wake-caption-awake', '醒着')
    const asleep = el('span', 'market-wake-caption-asleep', '睡觉')
    caption.append(awake, asleep)
    if (segments.length > 1) caption.append(el('span', '', '醒着的时间有两段'))
  }
  figure.append(labels, bar, caption)
  return figure
}

/** @param {number} minute */
function wallTime(minute) {
  return String(Math.floor(minute / 60)).padStart(2, '0') + ':' + String(minute % 60).padStart(2, '0')
}

/**
 * @param {number} minute
 * @param {(minute:number)=>void} preview
 * @param {(minute:number)=>void} commit
 * @returns {{node:HTMLElement,sync:(minute:number)=>void}}
 */
export function bedtimeSlider(minute, preview, commit) {
  const {node, input, set} = range({
    label: '睡觉时间', min: 0, max: 1410, step: 30, value: minute,
    format: wallTime, onInput: preview
  })
  node.classList.add('market-bedtime')
  input.dataset.focus = 'bedtime'
  input.addEventListener('change', () => commit(input.valueAsNumber))
  // 休眠点随外部按钮及退一步同步，不会触发 input/change。
  return {node, sync(time) { set(time) }}
}

/** @param {number} cents */
function dollars(cents) {
  return money(cents / 100)
}

/**
 * @param {string} label
 * @param {number|null} cents
 */
function quoteField(label, cents) {
  const item = el('div', 'market-quote-field')
  const value = el('dd', '', cents === null ? '—' : dollars(cents))
  if (cents === null) value.setAttribute('aria-label', '无卖单，留空')
  item.append(el('dt', '', label), value)
  return item
}

/**
 * @param {number[]} asks 按原卖价从低到高，一张一股，单位分。
 * @param {number} filled 已买到的股数。
 * @param {number} bid 成交前买家报价，单位分。
 * @returns {HTMLElement}
 */
export function askTickets(asks, filled, bid) {
  const figure = el('figure', 'market-asks')
  figure.append(el('figcaption', 'market-asks-head', '卖单票根 · 每张 1 股 · 美元'))

  const slips = el('ul', 'market-tickets')
  slips.setAttribute('role', 'list')
  slips.setAttribute('aria-label', '卖单票根')
  if (!asks.length) {
    slips.append(el('li', 'market-ticket-empty', '无人报价'))
  } else {
    asks.forEach((ask, index) => {
      slips.append(index < filled ? el('li', 'market-ticket-gone', '已成交') :
        el('li', 'market-ticket', dollars(ask)))
    })
  }

  const quote = el('dl', 'market-quote')
  const best = asks[0] ?? null
  quote.append(quoteField('成交前买一', bid), quoteField('成交前卖一', best),
    quoteField('成交前价差', best === null ? null : best - bid))
  figure.append(slips, quote)
  return figure
}
