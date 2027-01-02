import {el} from './dom.js'

const numbers = new Intl.NumberFormat('zh-CN', {maximumFractionDigits: 2})

/** @param {string} date @param {number|null} amount @param {boolean} destination */
function endpoint(date, amount, destination) {
  const card = el('div', 'pricing-year-point')
  card.classList.toggle('pricing-year-destination', destination)
  card.classList.toggle('pricing-year-pending', amount === null)
  card.append(el('span', '', date))
  card.append(el('strong', '', amount === null ? '还没算' : numbers.format(amount) + ' 元'))
  return card
}

/**
 * @param {{future:number, today:number|null, rate:number, forward:boolean}} data
 * @returns {HTMLElement}
 */
export function discountYear({future, today, rate, forward}) {
  const figure = el('figure', 'pricing-year')
  figure.setAttribute('aria-label', '把今天和一年后的钱换算一下，模拟数据')
  figure.classList.toggle('pricing-year-forward', forward)
  const passage = el('div', 'pricing-year-passage')
  const arrow = el('span', 'pricing-year-arrow')
  arrow.setAttribute('aria-hidden', 'true')
  passage.append(el('strong', '', '每年 ' + numbers.format(rate) + '%'), arrow)
  passage.append(el('span', '', forward ? '算到明年' : '算回今天'))
  figure.append(endpoint('今天', today, !forward), passage, endpoint('一年后', future, forward))
  return figure
}
