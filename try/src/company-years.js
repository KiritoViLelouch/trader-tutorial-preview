import {el} from './dom.js'

const amounts = new Intl.NumberFormat('zh-CN', {maximumFractionDigits: 2})
const top = 62
const scale = 44 / 50

/** @param {number} value */
function profitText(value) {
  const sign = value > 0 ? '+' : value < 0 ? '−' : ''
  return sign + amounts.format(Math.abs(value)) + ' 元'
}

/**
 * @param {{prices:(number|null)[], profits:(number|null)[]}} data
 * @returns {HTMLElement}
 */
export function yearBars({prices, profits}) {
  const figure = el('figure', 'company-years')
  figure.setAttribute('aria-label', '纸厂全年利润，模拟数据')
  const list = el('ol', 'company-years-list')
  list.setAttribute('role', 'list')
  for (const [index, price] of prices.entries()) {
    const profit = profits[index]
    const year = el('li', 'company-years-item')
    const heading = index === 3 ? '下一年' : '第 ' + (index + 1) + ' 年'
    const stamp = el('div', 'company-years-heading')
    const priceLabel = el('span', '', price === null ? '箱价 ？' : amounts.format(price) + ' 元/箱')
    if (price === null) priceLabel.setAttribute('aria-label', '每箱售价未知')
    stamp.append(el('strong', '', heading), priceLabel)

    const chart = el('div', 'company-years-chart')
    if (profit === null) {
      const unknown = el('strong', 'company-years-unknown', '？')
      unknown.setAttribute('aria-label', '全年利润未知')
      chart.append(unknown)
    } else {
      const change = Math.min(Math.abs(profit) * scale, profit < 0 ? 13 : 44)
      const bar = el('span', 'company-years-bar')
      bar.setAttribute('aria-hidden', 'true')
      const kind = profit > 0 ? 'gain' : profit < 0 ? 'loss' : 'zero'
      bar.classList.add('company-years-' + kind)
      bar.style.insetBlockStart = (profit > 0 ? top - change : top) + 'px'
      bar.style.blockSize = Math.max(change, 2) + 'px'
      const reading = el('strong', 'company-years-reading', profitText(profit))
      reading.setAttribute('aria-label', '全年利润 ' + profitText(profit))
      reading.style.insetBlockStart = (profit < 0 ? top + change + 2 : top - change - 17) + 'px'
      chart.append(bar, reading)
    }
    year.append(stamp, chart)
    list.append(year)
  }
  figure.append(list)
  return figure
}
