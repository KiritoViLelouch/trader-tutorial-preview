import {el} from './dom.js'

/** @typedef {{label:string,shares:number|null}} VolumeReference */
/** @typedef {{tickets:readonly number[],count:number,pending:number,total:number,noon:boolean,reference:VolumeReference|null}} VolumeView */

const scaleEnd = 80

/** @param {number} shares */
function position(shares) {
  return shares / scaleEnd * 100 + '%'
}

export function makeVolumeChart() {
  const node = el('div', 'volume-chart')
  const desk = el('div', 'volume-desk')
  const tickets = el('ol', 'volume-tickets')
  tickets.setAttribute('role', 'list')
  tickets.setAttribute('aria-label', '每一笔成交')

  const pending = el('div', 'volume-pending')
  const pendingShares = el('strong', 'volume-pending-shares')
  pending.append(el('span', 'volume-ticket-label', '挂出来还没卖掉'), pendingShares)
  desk.append(tickets, pending)

  const plot = el('div', 'volume-plot')
  const today = el('div', 'volume-reading volume-today')
  const todayLabel = el('span', 'volume-today-label')
  const todayTotal = el('strong', 'volume-today-total')
  today.append(todayLabel, todayTotal)
  const todayTrack = el('div', 'volume-track volume-today-track')
  const todayBar = el('span', 'volume-today-bar')
  todayTrack.append(todayBar)

  const comparison = el('div', 'volume-reading volume-comparison')
  const referenceLabel = el('span', 'volume-reference-label')
  const referenceTotal = el('strong', 'volume-reference-total')
  comparison.append(referenceLabel, referenceTotal)
  const referenceTrack = el('div', 'volume-track volume-reference-track')
  const referenceBar = el('span', 'volume-reference-bar')
  const referenceMark = el('span', 'volume-reference-mark')
  referenceTrack.append(referenceBar, referenceMark)

  const axis = el('div', 'volume-axis')
  for (const shares of [0, 20, 40, 60, scaleEnd]) {
    const tick = el('span', 'volume-tick', shares === scaleEnd ? shares + ' 股' : String(shares))
    tick.dataset.value = String(shares)
    tick.style.insetInlineStart = position(shares)
    axis.append(tick)
  }

  for (const decoration of [axis, todayTrack, referenceTrack]) {
    decoration.setAttribute('aria-hidden', 'true')
  }
  plot.append(today, todayTrack, comparison, referenceTrack, axis)
  node.append(desk, plot)

  /** @param {VolumeView} view */
  function update({tickets:amounts, count, pending:unsold, total, noon, reference}) {
    node.dataset.period = noon ? 'noon' : reference === null ? 'collection' : 'full'
    tickets.replaceChildren(...amounts.map((shares, i) => {
      const ticket = el('li', 'volume-ticket')
      const order = '第 ' + (i + 1) + ' 笔'
      const received = i < count
      const later = noon && !received
      ticket.dataset.state = later ? 'later' : received ? 'received' : 'waiting'
      const name = later ? '下午' : received ? '已成交' : order
      const value = later ? '未到' : received ? shares + ' 股' : '还没成交'
      ticket.append(el('span', 'volume-ticket-label', name), el('strong', 'volume-ticket-value', value))
      ticket.setAttribute('aria-label', order + '，' + (later ? '这笔要到下午才成交' : received ? '已成交 ' + value : value))
      return ticket
    }))
    pendingShares.textContent = unsold + ' 股'
    todayLabel.textContent = noon ? '今天到中午' : reference === null ? '今天已成交' : '今天全天'
    todayTotal.textContent = total + ' 股'
    todayBar.style.inlineSize = position(total)

    const compared = reference?.shares ?? null
    comparison.dataset.state = reference === null ? 'waiting' : compared === null ? 'missing' : 'shown'
    referenceLabel.textContent = reference?.label ?? '记完三笔再比'
    referenceTotal.textContent = compared !== null ? compared + ' 股' : reference ? '缺少记录' : ''
    referenceBar.hidden = referenceMark.hidden = compared === null
    if (compared !== null) {
      referenceBar.style.inlineSize = position(compared)
      referenceMark.style.insetInlineStart = position(compared)
    }
  }

  return {node, update}
}
