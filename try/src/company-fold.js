import {el} from './dom.js'

const amounts = new Intl.NumberFormat('zh-CN', {maximumFractionDigits: 2})

/**
 * @typedef {{label:string, opening:number, closing:number, average:number, debt:number, rate:number|null}} EquityRow
 */

/** @param {number} amount */
function format(amount) {
  return (amount < 0 ? '−' : '') + amounts.format(Math.abs(amount))
}

/** @param {string} date @param {number} amount */
function snapshot(date, amount) {
  const card = el('span', 'company-fold-snapshot')
  card.append(el('span', '', date), el('strong', '', format(amount) + ' 元'))
  return card
}

/**
 * @param {{rows:EquityRow[], view:number}} data
 * @returns {HTMLElement}
 */
export function equityFold({rows, view}) {
  const figure = el('figure', 'company-fold')
  figure.setAttribute('aria-label', '各家店的家底，模拟数据')
  const list = el('ul', 'company-fold-list')
  list.setAttribute('role', 'list')
  const assetScale = Math.max(1, ...rows.map(row => row.closing + row.debt))
  for (const {label, opening, closing, average, debt, rate} of rows) {
    const item = el('li', 'company-fold-row')
    const name = el('strong', 'company-fold-name', label)
    if (view < 2) {
      const cards = el('div', 'company-fold-snapshots')
      const start = snapshot('年初', opening)
      const finish = snapshot('年末', closing)
      if (view === 0) cards.append(start, finish)
      else {
        cards.classList.add('company-fold-folded')
        const center = snapshot('平均', average)
        center.classList.add('company-fold-center')
        cards.append(start, center, finish)
      }
      item.append(name, cards)
    } else {
      item.classList.add('company-fold-chart')
      const details = el('div', 'company-fold-details')
      const number = rate === null || average <= 0 ? null : format(rate)
      let reading = number === null ? '平均不大于 0，不比较' : '每 100 元赚 ' + number + ' 元'
      const art = el('div', 'company-fold-track')
      art.setAttribute('aria-hidden', 'true')
      if (view === 3) {
        reading = '欠 ' + format(debt) + ' 元' + (number === null ? ' · 不比较' : ' · ' + number + '%')
        const width = (closing + debt) / assetScale
        art.style.inlineSize = Math.max(0, width) * 100 + '%'
        const owed = el('span', 'company-fold-debt')
        owed.style.inlineSize = width > 0 ? Math.min(100, debt / (closing + debt) * 100) + '%' : '0'
        art.append(owed)
      } else if (number !== null) {
        const profit = el('span', 'company-fold-profit')
        profit.style.inlineSize = Math.min(Math.abs(rate), 100) + '%'
        art.append(profit)
      }
      details.append(el('span', '', reading))
      if (view === 3 || number !== null) details.append(art)
      item.append(name, details)
    }
    list.append(item)
  }
  figure.append(list)
  return figure
}
