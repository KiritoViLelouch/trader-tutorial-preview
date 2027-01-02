import {el} from './dom.js'

const scale = 125

/**
 * @param {string} label
 * @param {number|null} amount
 * @param {number|null} other
 * @param {boolean} chosen
 * @param {boolean} revealed
 */
function paymentWindow(label, amount, other, chosen, revealed) {
  const entry = el('div', 'economy-windows-entry')
  const title = el('strong', 'economy-windows-label', label)
  entry.append(title)
  if (!revealed) return entry

  const reading = el('div', 'economy-windows-reading')
  const option = chosen ? '你选了这边' : '如果选这边'
  reading.append(el('span', 'economy-windows-choice', option))
  if (amount === null) {
    reading.append(el('strong', '', '合同没写能收回多少'))
    entry.append(reading)
    return entry
  }

  const excess = other === null ? 0 : Math.max(0, amount - other)
  const numbers = el('span', 'economy-windows-numbers')
  numbers.append(el('strong', '', amount + ' 元'))
  if (excess > 0) {
    const difference = el('span', 'economy-windows-extra', '+' + excess + ' 元')
    difference.setAttribute('aria-label', '比另一边多 ' + excess + ' 元')
    numbers.append(difference)
  }
  reading.append(numbers)

  const track = el('div', 'economy-windows-track')
  track.setAttribute('aria-hidden', 'true')
  const money = el('span', 'economy-windows-money')
  money.style.inlineSize = ((amount - excess) / scale * 100) + '%'
  track.append(money)
  if (excess > 0) {
    const gain = el('span', 'economy-windows-gain')
    gain.style.inlineSize = (excess / scale * 100) + '%'
    track.append(gain)
  }
  entry.append(reading, track)
  return entry
}

/**
 * @param {{side:number, rate:number, deposit:number, contract:number|null}} data
 * @returns {HTMLElement}
 */
export function twoWindows({side, rate, deposit, contract}) {
  const figure = el('figure', 'economy-windows')
  figure.classList.toggle('economy-windows-before', side === -1)
  figure.append(el('figcaption', side===-1?'economy-windows-caption':'sr-only', '同样的 100 元，两种用法（模拟数据）'))
  figure.append(
    paymentWindow('存银行，年利率 ' + rate + '%', deposit, contract, side === 0, side !== -1),
    paymentWindow('买合同', contract, deposit, side === 1, side !== -1)
  )
  return figure
}
