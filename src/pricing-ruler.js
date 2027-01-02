import {el} from './dom.js'

const assumptions = new Map([
  [6, {profit: 1, multiple: 6, high: true}],
  [9, {profit: 1, multiple: 9, high: false}],
  [12, {profit: 2, multiple: 6, high: true}],
  [18, {profit: 2, multiple: 9, high: false}]
])

/**
 * @param {{points:number[], selected:number|null, quote:boolean}} data
 * @returns {HTMLElement}
 */
export function priceRuler({points, selected, quote}) {
  const figure = el('figure', 'pricing-ruler')
  figure.append(el('figcaption', 'pricing-ruler-caption', '假设不同，每股值几元？'))
  if (!points.length && !quote) {
    figure.append(el('p', 'pricing-ruler-empty', '先选一个倍数，再看价格'))
    return figure
  }

  const plot = el('div', 'pricing-ruler-plot')
  const max = Math.max(20, ...points)
  const list = el('ul', 'pricing-ruler-list')
  list.setAttribute('role', 'list')
  const ordered = [...new Set(points)].sort((first, second) => first - second)
  for (const [index, price] of ordered.entries()) {
    const sample = assumptions.get(price)
    const mark = el('li', 'pricing-ruler-mark')
    mark.classList.toggle('pricing-ruler-high', sample?.high ?? index % 2 === 0)
    mark.style.insetInlineStart = price / max * 100 + '%'
    if (price === selected) {
      mark.classList.add('pricing-ruler-selected')
      mark.setAttribute('aria-current', 'true')
    }
    const tag = el('div', 'pricing-ruler-tag')
    tag.append(el('strong', '', price + ' 元'))
    if (sample) tag.append(el('span', '', sample.profit + '元 × ' + sample.multiple + '倍'))
    mark.append(tag)
    list.append(mark)
  }
  plot.append(list)
  if (quote) {
    figure.classList.add('pricing-ruler-has-quote')
    const tag = el('strong', 'pricing-ruler-quote', '每股卖 10 元')
    tag.style.insetInlineStart = 10 / max * 100 + '%'
    plot.append(tag)
  }
  figure.append(plot)
  return figure
}
