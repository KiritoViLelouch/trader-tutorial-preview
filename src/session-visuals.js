import {el, button} from './dom.js'

/**
 * @param {string[]} times 五个观察点的交易所时刻。
 * @param {number} index 当前观察点。
 * @param {string[]} labels 与时刻一一对应的时段。
 * @param {boolean} holiday 是否休市。
 * @param {(index: number) => void} select 选择观察点。
 * @returns {HTMLElement}
 */
export function timetable(times, index, labels, holiday, select) {
  const figure = el('figure', 'session-timetable')
  figure.toggleAttribute('data-holiday', holiday)
  const periods = [
    {name: '上午', start: 0, end: 3},
    {name: '下午', start: 3, end: 5}
  ]
  for (const {name, start, end} of periods) {
    const line = el('div', 'session-time-row')
    line.setAttribute('role', 'group')
    line.setAttribute('aria-label', name)
    const label = el('span', 'session-time-period', name)
    label.setAttribute('aria-hidden', 'true')
    line.append(label)
    for (let i = start; i < end; i++) {
      const clock = button(times[i], () => select(i), 'session-clock')
      clock.dataset.focus = 'clock' + i
      clock.disabled = holiday
      clock.setAttribute('aria-pressed', String(!holiday && index === i))
      line.append(clock)
    }
    figure.append(line)
  }

  const caption = el('figcaption', 'session-time-caption')
  if (holiday) {
    caption.append(el('strong', '', '休市'), ' · 看交易所日历')
  } else {
    caption.append(el('strong', '', times[index] + ' ' + labels[index]))
    if (index + 1 < times.length) {
      caption.append(el('span', '', '接下来看 ' + times[index + 1] + ' ' + labels[index + 1]))
    }
  }
  figure.append(caption)
  return figure
}

/**
 * @param {number} buy 愿买股数。
 * @param {number} sell 愿卖股数。
 * @param {number|null} matched 已配对的股数。还没配对时用 null。
 * @returns {HTMLElement}
 */
export function matchTiles(buy, sell, matched) {
  const figure = el('figure', 'session-match')
  const tiles = el('div', 'session-match-grid')
  const rows = [
    {name: '愿买', count: buy, mark: '↓'},
    {name: '配成', count: matched, mark: '✓'},
    {name: '愿卖', count: sell, mark: '↑'}
  ]

  for (const {name, count, mark} of rows) {
    const line = el('div', 'session-match-row')
    line.append(el('span', 'session-match-label', count === null ? '待配对' : name + ' ' + count + ' 股'))
    for (let slot = 1; slot <= 3; slot++) {
      const available = count !== null && count >= slot * 100
      const paired = matched !== null && matched >= slot * 100
      const tile = el('span', 'session-match-tile', available ? (paired ? mark : '•') : '')
      tile.toggleAttribute('data-available', available)
      tile.setAttribute('aria-hidden', 'true')
      line.append(tile)
    }
    tiles.append(line)
  }
  figure.append(tiles, el('figcaption', 'session-match-caption', '每格 100 股，一对只算一次'))
  return figure
}

/**
 * @param {string} time 收到请求的时刻。
 * @param {number} filled 已成交股数。
 * @param {boolean} flipped 是否显示回执背面。
 * @param {string} reply 背面的回执文字。
 * @returns {HTMLElement}
 */
export function cancelStub(time, filled, flipped, reply) {
  const stub = el('figure', 'session-cancel-stub')
  stub.toggleAttribute('data-flipped', flipped)
  if (flipped) {
    stub.append(el('figcaption', 'session-stub-caption', '交易所对撤单的答复'),
      el('p', 'session-stub-reply', reply))
  } else {
    const details = el('div', 'session-stub-details')
    details.append(el('strong', '', '原买单 300 股'),
      el('span', 'session-stub-filled', '已成交 ' + filled + ' 股'))
    stub.append(details, el('span', 'session-stub-time', time))
  }
  return stub
}

/**
 * @param {number} limit 买入限价，单位分。
 * @param {number} supply 能接的卖单股数。
 * @param {number} quantity 报买股数。
 * @param {number} filled 已成交股数。
 * @returns {HTMLElement}
 */
export function closeTicket(limit, supply, quantity, filled) {
  const figure = el('figure', 'session-close-ticket')
  const tickets = el('div', 'session-close-grid')
  const buy = el('div', 'session-close-side')
  buy.append(el('span', '', '买入限价'),
    el('strong', '', (limit / 100).toFixed(2) + ' 元'),
    el('span', '', '报买 ' + quantity + ' 股'))
  const close = el('div', 'session-close-pin')
  close.append(el('span', '', '收盘价'), el('strong', '', '10 元'))
  const sell = el('div', 'session-close-side')
  sell.append(el('span', '', '愿意卖'), el('strong', '', supply + ' 股'))
  tickets.append(buy, close, sell)
  figure.append(tickets, el('figcaption', 'session-close-result', '成交 ' + filled + ' 股'))
  return figure
}
