import {el} from './dom.js'

/** @typedef {{guess:string, hits:number|null}} ForecastSlip */
/** @typedef {{slips:ForecastSlip[], champion:number|null, transferred:boolean}} ForecastView */

/** @param {ForecastView} view */
export function forecastSlips({slips, champion, transferred}) {
  const node = el('div', 'forecast-slips')
  node.dataset.transferred = String(transferred)
  if (champion != null) node.dataset.champion = String(champion)
  const list = el('ul', 'forecast-slip-list')
  list.setAttribute('role', 'list')
  list.setAttribute('aria-label', '你写下了这些猜法')

  for (const [index, {guess, hits}] of slips.entries()) {
    const slip = el('li', 'forecast-slip')
    slip.dataset.index = String(index)
    const isChampion = champion === index
    if (champion != null) slip.toggleAttribute(isChampion ? 'data-champion' : 'data-dimmed', true)
    if (hits != null) slip.dataset.hits = String(hits)
    const heading = el('div', 'forecast-slip-heading')
    const prediction = el('strong', 'forecast-slip-guess', guess)
    heading.append(prediction)
    if (isChampion) heading.append(el('span', 'forecast-slip-best', transferred ? '再猜三次' : '前三次猜得最准'))
    const result = el('span', 'forecast-slip-result', hits == null
      ? '还没看结果'
      : '前三次对了 ' + hits + ' 次')
    slip.append(heading, result)
    list.append(slip)
  }

  node.append(list)
  return node
}
