import {el} from './dom.js'

/** @typedef {{tries:number, days:number, received:boolean}} LimitStepsView */

const limit = 90

/** @param {LimitStepsView} view */
export function limitSteps({tries, days, received}) {
  const node = el('div', 'limit-steps')
  node.setAttribute('role', 'group')
  node.setAttribute('aria-label', '比较写明次数上限和没有约定日期的两种情况')
  const rows = el('div', 'limit-steps-rows')

  const promise = el('div', 'limit-steps-promised')
  promise.dataset.tries = String(tries)
  promise.dataset.received = String(received)
  const remaining = Math.max(0, limit - tries)
  const result = el('strong', 'limit-steps-result',
    received ? '卡已经拿到' : '最迟再试 ' + remaining + ' 次')
  if (!received) result.dataset.remaining = String(remaining)
  const count = el('span', 'limit-steps-count', '已试 ' + tries + ' 次 · 上限 ' + limit + ' 次')
  const track = el('span', 'limit-steps-track')
  track.setAttribute('aria-hidden', 'true')
  const used = el('span', 'limit-steps-used')
  used.style.inlineSize = Math.min(100, Math.max(0, tries / limit * 100)) + '%'
  track.append(used)
  promise.append(el('span', 'limit-steps-label', '假想抽卡'), result, count, track)

  const market = el('div', 'limit-steps-market')
  market.dataset.days = String(days)
  market.append(el('span', 'limit-steps-label', '股票回到 10 元'),
    el('strong', 'limit-steps-result', '没有约定日期'),
    el('span', 'limit-steps-count', '已过 ' + days + ' 天'))
  rows.append(promise, market)
  node.append(rows)
  return node
}
