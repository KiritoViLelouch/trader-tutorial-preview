import {el} from './dom.js'

/** @typedef {{low:number, high:number, gap:number}} FeeYear */

const maxYear = 20
const plotHeight = 120
const plotBottom = 104
const plotWidth = 200
const feeFormat = new Intl.NumberFormat('zh-CN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  useGrouping: false
})
const amountFormat = new Intl.NumberFormat('zh-CN', {
  maximumFractionDigits: 2,
  useGrouping: false
})

/** @param {number} value */
function feeMoney(value) {
  return feeFormat.format(Number(value.toFixed(12))) + ' 元'
}

/** @param {number} amount */
function feeHeight(amount) {
  return plotBottom - (amount - 100) / 160 * (plotBottom - 15)
}

/** @param {string} tag @param {string} name */
function graphicPart(tag, name) {
  const part = document.createElementNS('http://www.w3.org/2000/svg', tag)
  part.setAttribute('class', name)
  return part
}

/** @param {FeeYear[]} series @param {'low'|'high'} key @param {number} year */
function feePath(series, key, year) {
  return series.slice(0, year + 1).map((data, index) => {
    const x = index * plotWidth / maxYear
    const y = feeHeight(data[key])
    return (index ? 'L' : 'M') + x + ' ' + y
  }).join(' ')
}

/** @param {string} variant */
function feeReading(variant) {
  const dot = el('span', 'time-fee-dot time-fee-dot-' + variant)
  const label = el('span', 'time-fee-label time-fee-label-' + variant)
  return {dot, label}
}

/**
 * @param {(year:number)=>void} onYear
 * @returns {{node:HTMLElement, update:(series:FeeYear[],year:number)=>void}}
 */
export function feeChart(onYear) {
  const node = el('div', 'time-fee')
  const header = el('div', 'time-fee-header')
  const yearLabel = el('strong')
  const gapLabel = el('span', 'time-fee-gap')
  header.append(yearLabel, gapLabel)

  const plot = el('div', 'time-fee-plot')
  const art = el('div', 'time-fee-art')
  art.setAttribute('aria-hidden', 'true')
  const lines = graphicPart('svg', 'time-fee-lines')
  lines.setAttribute('viewBox', '0 0 ' + plotWidth + ' ' + plotHeight)
  lines.setAttribute('preserveAspectRatio', 'none')
  const lowPath = graphicPart('path', 'time-fee-low')
  const highPath = graphicPart('path', 'time-fee-high')
  lines.append(lowPath, highPath)

  const cursor = el('span', 'time-fee-cursor')
  const bracket = el('span', 'time-fee-bracket')
  const low = feeReading('low')
  const high = feeReading('high')
  const handle = el('span', 'time-fee-handle')
  art.append(lines, cursor, bracket, low.dot, high.dot, low.label, high.label, handle)

  const input = el('input', 'time-fee-input')
  input.type = 'range'
  input.min = '0'
  input.max = String(maxYear)
  input.step = '1'
  input.value = '0'
  input.dataset.focus = 'time-fee-year'
  input.setAttribute('aria-label', '选一年，比较两个账户还剩多少钱')
  input.addEventListener('input', () => onYear(Number(input.value)))

  const scale = el('div', 'time-fee-scale')
  scale.setAttribute('aria-hidden', 'true')
  scale.append(el('span', '', '0 年'), el('span', '', maxYear + ' 年'))
  plot.append(art, input)
  node.append(header, plot, scale)

  return {node, update(series, year) {
    const point = series[year]
    const single = point.low === point.high
    const cursorX = year / maxYear * 100 + '%'
    const lowY = feeHeight(point.low)
    const highY = feeHeight(point.high)
    const labelCenter = Math.max(28, Math.min(92, (lowY + highY) / 2))
    const split = Math.max(12, Math.abs(highY - lowY) / 2)
    const gapText = feeMoney(point.gap)
    const lowText = feeMoney(point.low)
    const highText = feeMoney(point.high)
    const yearText = '第 ' + year + ' 年'
    const labelText = single ? '各有 ' + lowText : '收 0.2% ' + lowText

    yearLabel.textContent = yearText
    gapLabel.textContent = '相差 ' + gapText
    lowPath.setAttribute('d', feePath(series, 'low', year))
    highPath.setAttribute('d', feePath(series, 'high', year))
    art.style.setProperty('--time-cursor', cursorX)
    art.classList.toggle('time-fee-labels-before', year > maxYear / 2)

    low.dot.style.insetBlockStart = lowY + 'px'
    low.label.style.insetBlockStart = (single ? lowY : Math.min(lowY, labelCenter - split)) + 'px'
    low.label.textContent = labelText
    high.dot.style.insetBlockStart = highY + 'px'
    high.label.style.insetBlockStart = (Math.min(plotHeight - 12, Math.max(highY, labelCenter + split))) + 'px'
    high.label.textContent = single ? '' : '收 1.5% ' + highText
    high.dot.hidden = single
    high.label.hidden = single

    bracket.hidden = single
    bracket.style.insetBlockStart = lowY + 'px'
    bracket.style.blockSize = highY - lowY + 'px'
    input.value = String(year)
    input.setAttribute('aria-valuetext', yearText + '，' + labelText +
      (single ? '' : '，收 1.5% ' + highText) + '，相差 ' + gapText)
  }}
}

/**
 * @param {number|null} count
 * @returns {HTMLElement}
 */
export function mealBoxes(count) {
  const original = 12
  const figure = el('figure', 'time-meals')
  const grid = el('div', 'time-meals-grid')
  grid.classList.toggle('time-meals-extra', count === original + 1)
  grid.setAttribute('aria-hidden', 'true')
  for (let index = 0; index < Math.max(original, count ?? 0); index++) {
    const box = el('span', 'time-meal-box')
    if (count === null) box.classList.add('time-meal-undecided')
    else if (index >= count) box.classList.add('time-meal-missing')
    else box.append(el('span', 'time-meal-lid'), el('span', 'time-meal-lunch'))
    grid.append(box)
  }

  const caption = el('figcaption', 'time-meals-caption')
  caption.append(el('strong', '', '原来能买 12 份'))
  if (count === null) caption.append(el('span', '', '还不知道一份多少钱，算不出能买几份'))
  else if (count < original) caption.append(el('span', '', '现在能买 ' + count + ' 份，比原来少 ' + (original - count) + ' 份'))
  else caption.append(el('span', '', '现在能买 ' + count + ' 份'))
  figure.append(caption, grid)
  return figure
}

/**
 * @param {number} fund
 * @param {number} cash
 * @returns {HTMLElement}
 */
export function balanceRows(fund, cash) {
  const total = fund + cash
  const figure = el('figure', 'time-balance')
  const target = el('figcaption', 'time-balance-caption', total
    ? '两边各要有 ' + amountFormat.format(total / 2) + ' 元'
    : '两边加起来是 0 元，算不出比例')

  const panel = el('div', 'time-balance-panel')
  /** @type {[string, number][]} */
  const entries = [['股票基金', fund], ['现金', cash]]
  for (const [name, amount] of entries) {
    const row = el('div', 'time-balance-row')
    const track = el('span', 'time-balance-track')
    track.setAttribute('aria-hidden', 'true')
    const fill = el('span', 'time-balance-fill')
    fill.style.inlineSize = (total ? amount / total * 100 : 0) + '%'
    track.append(fill)
    row.append(el('span', '', name), track, el('strong', 'time-balance-reading', amountFormat.format(amount) + ' 元'))
    panel.append(row)
  }

  if (total) {
    const midline = el('span', 'time-balance-midline')
    midline.setAttribute('aria-hidden', 'true')
    panel.append(midline)
  }
  figure.append(target, panel)
  return figure
}
