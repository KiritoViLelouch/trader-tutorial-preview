import {el} from './dom.js'

/** @param {number} money */
function gain(money) {
  return (money > 0 ? '+' : money < 0 ? '−' : '') + Math.abs(money)
}

/** @param {string} name @param {number} price @param {number} count @param {number} each @param {number} total */
function shop(name, price, count, each, total) {
  const counter = el('div', 'economy-bakery-counter')
  const title = el('div', 'economy-bakery-title')
  title.append(el('strong', '', name), el('span', '', '售价 ' + price + ' 元/个'))
  const unit = el('div', 'economy-bakery-unit',
    (count === 0 ? '卖一个能剩 ' : '每个剩 ') + gain(each) + ' 元')
  counter.append(title, unit)

  if (count === 0) {
    counter.append(el('div', 'economy-bakery-empty', '没人买，没做面包'))
  } else {
    const trays = el('div', 'economy-bakery-trays')
    trays.setAttribute('aria-hidden', 'true')
    for (let i = 0; i < 10; i++) {
      const cell = el('div', 'economy-bakery-cell')
      if (i < count) {
        cell.append(el('span', 'economy-bakery-loaf'), el('span', 'economy-bakery-coin', gain(each)))
      } else cell.append(el('span', 'economy-bakery-gap'))
      trays.append(cell)
    }
    counter.append(trays)
  }

  const subtotal = el('div', 'economy-bakery-total')
  subtotal.append(el('span', '', count + ' 个'), el('strong', '', '共 ' + gain(total) + ' 元'))
  counter.append(subtotal)
  return counter
}

/**
 * @param {{cost:number, base:{each:number,total:number}, price:number, count:number, each:number, total:number}} data
 * @returns {HTMLElement}
 */
export function bakeryCounter({cost, base, price, count, each, total}) {
  const figure = el('figure', 'economy-bakery')
  figure.append(
    el('figcaption', 'economy-bakery-caption', (cost===3?'昨天':'今天') + '做一个花 ' + cost + ' 元 · 模拟数据'),
    shop('甲店', 5, 10, base.each, base.total),
    shop('乙店', price, count, each, total)
  )
  return figure
}
