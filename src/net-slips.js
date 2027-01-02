import {button, el} from './dom.js'
import {money} from './numbers.js'

const groups = [
  {kind:'gain', title:'赚'},
  {kind:'loss', title:'亏'},
  {kind:'flat', title:'平'}
]

/**
 * @param {number[]} values
 * @param {number[]} placed
 * @param {(index:number)=>void} [onPlace]
 */
export function netSlips(values, placed, onPlace) {
  const node = el('div', 'net-slips')
  node.setAttribute('role', 'group')
  node.setAttribute('aria-label', '模拟数据。每张小票上写着一笔买卖最后赚了或亏了多少钱。')
  node.dataset.readonly = String(!onPlace)

  const pending = el('div', 'net-slips-pending')
  pending.setAttribute('role', 'group')
  pending.setAttribute('aria-label', onPlace ? '点一张小票，看看它应该放在哪一列' : '还没分好的小票')
  const columns = el('div', 'net-slips-columns')
  const lists = groups.map(({kind, title}) => {
    const column = el('div', 'net-slips-column')
    column.dataset.kind = kind
    column.setAttribute('role', 'group')
    column.setAttribute('aria-label', title)
    const heading = el('span', 'net-slips-heading', title)
    heading.setAttribute('aria-hidden', 'true')
    const entries = el('div', 'net-slips-list')
    column.append(heading, entries)
    columns.append(column)
    return entries
  })

  let placedCount = 0
  for (const [i, value] of values.entries()) {
    const text = money(value, Number.isInteger(value) ? 0 : 2, true) + ' 元'
    const landed = placed.includes(i)
    const slip = !landed && onPlace
      ? button(text, () => onPlace(i), 'net-slip net-slip-button')
      : el('span', 'net-slip', text)
    slip.dataset.index = String(i)
    slip.dataset.value = String(value)
    if (!landed && onPlace) {
      slip.dataset.focus = 'net-slip-' + i
      slip.setAttribute('aria-label', '把第 ' + (i + 1) + ' 笔 ' + text + ' 放进对应的那一列')
    }
    if (landed) {
      const index = value > 0 ? 0 : value < 0 ? 1 : 2
      lists[index].append(slip)
      placedCount++
    } else {
      pending.append(slip)
    }
  }

  node.dataset.placed = String(placedCount)
  if (pending.childElementCount) node.append(pending)
  node.append(columns)
  return node
}
