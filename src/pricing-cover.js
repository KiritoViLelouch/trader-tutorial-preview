import {el} from './dom.js'

const debt = 50
const scale = 150
const multipleText = new Intl.NumberFormat('zh-CN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
})

/**
 * @param {{assets:number, equity:number, multiple:number|null, checked:boolean}} data
 * @returns {HTMLElement}
 */
export function equipmentSheet({assets, equity, multiple, checked}) {
  const figure = el('figure', 'pricing-cover')
  figure.setAttribute('aria-label', '设备检查单，模拟数据')
  const header = el('div', 'pricing-cover-header')
  const quote = el('span', 'pricing-cover-quote')
  quote.append(el('span', '', '甲店的市值'), el('strong', '', '80 元'))
  const check = el('span', 'pricing-cover-check')
  check.append(el('span', '', '设备等一共值'), el('strong', '', assets + ' 元'))
  header.append(quote, check)

  const track = el('div', 'pricing-cover-track')
  track.setAttribute('aria-hidden', 'true')
  const total = el('span', 'pricing-cover-assets')
  total.style.inlineSize = (assets / scale * 100) + '%'
  track.append(total)
  figure.append(header, track)
  if (!checked) return figure

  const owed = el('span', 'pricing-cover-debt')
  owed.style.inlineSize = (debt / scale * 100) + '%'
  track.append(owed)
  if (equity < 0) {
    // 欠款超过资产的那一段留空。否则正好抵完和资不抵债会画成一样。
    const shortfall = el('span', 'pricing-cover-shortfall')
    shortfall.style.insetInlineStart = (assets / scale * 100) + '%'
    shortfall.style.inlineSize = (-equity / scale * 100) + '%'
    track.append(shortfall)
  }

  const facts = el('div', 'pricing-cover-facts')
  const balance = equity < 0 ? '净资产 −' + Math.abs(equity) : '净资产 ' + equity
  facts.append(el('span', '', '欠款 ' + debt + ' 元'), el('strong', '', balance + ' 元'))
  figure.append(facts)
  const compare = el('div', 'pricing-cover-compare')
  compare.append(el('span', '', '每 1 元净资产，要花多少钱买？'))
  if (multiple === null) compare.append(el('strong', '', '甲店暂时没法比'))
  else compare.append(el('strong', '', '甲店 ' + multipleText.format(multiple) + ' 元'))
  compare.append(el('strong', '', '乙店 1.20 元'))
  figure.append(compare)
  return figure
}
