import {button, el} from './dom.js'
import {money} from './numbers.js'

/** @typedef {{closes:(number|null)[], selected:number|null, locked:boolean}} CalendarView */

/**
 * @param {CalendarView} view
 * @param {(day:number)=>void} [onPick]
 */
export function returnCalendar({closes, selected, locked}, onPick) {
  const node = el('div', 'return-calendar')
  node.dataset.locked = String(locked)
  if (selected != null) node.dataset.selected = String(selected)
  node.setAttribute('role', 'group')
  node.setAttribute('aria-label', selected === 0
    ? '模拟数据。这次你跳过了买卖。下面是三天的开盘价和收盘价。'
    : '模拟数据。这是三天的开盘价和收盘价。')

  for (const day of [1, 2, 3]) {
    const title = '第 ' + day + ' 天'
    const close = closes[day - 1]
    const price = close == null ? '待揭晓' : money(close, Number.isInteger(close) ? 0 : 2) + ' 元'
    const card = !locked && onPick
      ? button('', () => onPick(day), 'return-day return-day-pick')
      : el('div', 'return-day')
    card.dataset.day = String(day)
    card.dataset.open = '10'
    if (close != null) card.dataset.close = String(close)

    const chosen = selected === day
    if (chosen) card.toggleAttribute('data-selected', true)
    if (!locked && onPick) {
      card.dataset.focus = 'return-day-' + day
      card.setAttribute('aria-pressed', String(chosen))
      card.setAttribute('aria-label', '选择' + title + '，开盘 10 元，收盘' + price)
    }

    const label = el('strong', 'return-day-label', title)
    const open = el('span', 'return-day-price', '开盘 10 元')
    const ending = el('span', 'return-day-price return-day-close', close == null
      ? '还没看到收盘价'
      : '收盘 ' + price)
    const status = el('span', 'return-day-status', chosen ? locked ? '已选好，不能改' : '已选' : '')
    card.append(label, open, ending, status)
    node.append(card)
  }

  return node
}
