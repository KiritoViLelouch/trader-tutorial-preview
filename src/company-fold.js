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
  figure.setAttribute('aria-label', '每家店年初和年底的净资产，模拟数据')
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
    } else if (view === 3) {
      item.classList.add('company-fold-assets')
      const assets = closing + debt
      const debtShare = assets > 0 ? debt / assets * 100 : 0
      const rounded = Math.round(debtShare * 10) / 10
      const shareLabel = assets <= 0 ? '算不出欠款占年底资产的百分之几' :
        (debtShare === rounded ? '占' : '约占') + '年末资产 ' + format(rounded) + '%'
      const header = el('div', 'company-fold-assets-header')
      header.append(name, el('span', '', '欠 ' + format(debt) + ' 元 · ' + shareLabel))

      const art = el('div', 'company-fold-track')
      art.setAttribute('aria-hidden', 'true')
      art.style.inlineSize = Math.max(0, assets / assetScale) * 100 + '%'
      const owed = el('span', 'company-fold-debt')
      owed.style.inlineSize = Math.max(0, Math.min(100, debtShare)) + '%'
      art.append(owed)

      const equity = el('div', 'company-fold-assets-equity')
      equity.append(
        el('span', '', '净资产从年初的 ' + format(opening) + ' 元到年底的 ' + format(closing) + ' 元'),
        el('span', '', '平均净资产 ' + format(average) + ' 元'),
        el('strong', '', rate === null || average <= 0 ? '算不出净资产收益率' : 'ROE ' + format(rate) + '%')
      )
      item.append(header, art, equity)
    } else {
      item.classList.add('company-fold-chart')
      const details = el('div', 'company-fold-details')
      const number = rate === null || average <= 0 ? null : format(rate)
      const reading = number === null ? '平均净资产是 0，先不比较' : '每 100 元赚 ' + number + ' 元'
      details.append(el('span', '', reading))
      if (number !== null) {
        const art = el('div', 'company-fold-track')
        art.setAttribute('aria-hidden', 'true')
        const profit = el('span', 'company-fold-profit')
        profit.style.inlineSize = Math.min(Math.abs(rate), 100) + '%'
        art.append(profit)
        details.append(art)
      }
      item.append(name, details)
    }
    list.append(item)
  }
  figure.append(list)
  return figure
}
