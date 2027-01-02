import {el} from './dom.js'

/** @param {string} name @param {number} profit @param {number|null} multiple */
function factoryStrip(name, profit, multiple) {
  const item = el('div', 'pricing-tiles-row')
  const reading = el('div', 'pricing-tiles-reading')
  const result = profit > 0 ? '每股赚了 ' + profit + ' 元' :
    profit < 0 ? '每股亏了 ' + Math.abs(profit) + ' 元' : '不赚不亏'
  reading.append(el('span', '', name + '这一年' + result))
  reading.append(el('strong', '', multiple === null ? '暂时没法比' : multiple + ' 倍'))
  item.append(reading)
  if (multiple === null) return item

  const strip = el('div', 'pricing-tiles-strip')
  strip.setAttribute('aria-hidden', 'true')
  strip.style.gridTemplateColumns = 'repeat(' + multiple + ', minmax(0, 1fr))'
  for (let i = 0; i < multiple; i++) strip.append(el('span', 'pricing-tiles-paper'))
  item.append(strip)
  return item
}

/**
 * @param {{profit:number, multiple:number|null}} data
 * @returns {HTMLElement}
 */
export function priceTiles({profit, multiple}) {
  const figure = el('figure', 'pricing-tiles')
  const price = el('figcaption', 'pricing-tiles-price')
  price.append(el('span', '', '两家纸厂的股价一样（模拟数据）'), el('strong', '', '每股 12 元'))
  figure.append(price, factoryStrip('甲厂', profit, multiple), factoryStrip('乙厂', 2, 6))
  return figure
}
