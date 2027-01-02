import {el} from './dom.js'

/** @typedef {{side:'buy'|'sell', feeling:string, action:string, end:number|null, cash:number}} PlanSlipView */

/** @param {PlanSlipView} view */
export function planSlip({side, feeling, action, end, cash}) {
  const node = el('div', 'plan-slip')
  node.dataset.side = side
  node.setAttribute('role', 'group')
  node.setAttribute('aria-label', '模拟数据。把你原来定的价格和现在的报价比一比。')

  const buy = side === 'buy'
  const prices = el('dl', 'plan-slip-prices')
  const target = el('div', 'plan-slip-target')
  const limitValue = buy ? 10 : 8
  const limit = el('dd', 'plan-slip-amount')
  limit.dataset.value = String(limitValue)
  limit.append(el('span', 'plan-slip-relation', buy ? '最多' : '跌到或低于'),
    el('strong', '', String(limitValue)), el('span', 'plan-slip-unit', '元'))
  target.append(el('dt', '', buy ? '你打算买一股' : '你打算卖一股'), limit)
  const present = el('div', 'plan-slip-present')
  const marketValue = buy ? 12 : 9
  const quote = el('dd', 'plan-slip-amount')
  quote.dataset.value = String(marketValue)
  quote.append(el('strong', '', String(marketValue)), el('span', 'plan-slip-unit', '元'))
  present.append(el('dt', '', '现在的报价'), quote)
  prices.append(target, present)

  const notes = el('dl', 'plan-slip-notes')
  if (feeling) notes.append(detail('feeling', '你当时的感受', feeling))
  if (action) notes.append(detail('action', '你决定怎么做', action))
  if (buy) notes.append(detail('cash', '开始时的现金', cash + ' 元'))
  notes.append(detail('end', '最后一次报价', end == null ? '还没看到' : end + ' 元'))
  node.append(prices, notes)
  return node
}

/** @param {string} key @param {string} label @param {string} value */
function detail(key, label, value) {
  const row = el('div', 'plan-slip-detail')
  row.dataset.detail = key
  row.append(el('dt', '', label), el('dd', '', value))
  return row
}
