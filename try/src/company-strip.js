import {el} from './dom.js'

const amounts = new Intl.NumberFormat('zh-CN', {maximumFractionDigits: 2})

/** @param {number} amount */
function money(amount) {
  return amounts.format(amount) + ' 元'
}

/** @param {number} amount */
function deduction(amount) {
  return amount === 0 ? money(0) : '−' + money(amount)
}

/**
 * @param {{stage:number, revenue:number, cost:number, expense:number, gross:number, net:number}} data
 * @returns {HTMLElement}
 */
export function profitStrip({stage, revenue, cost, expense, gross, net}) {
  const figure = el('figure', 'company-strip')
  figure.setAttribute('aria-label', '面包店金额纸带，模拟数据')
  const scale = Math.max(revenue, stage >= 1 ? Math.abs(gross) : 0,
    stage >= 2 ? Math.abs(net) * 3 : 0, 100)
  /** @param {number} value */
  const position = value => 25 + value / scale * 75

  /** @param {number} start @param {number} finish @param {string} kind */
  function segment(start, finish, kind) {
    const band = el('span', 'company-strip-' + kind)
    band.style.insetInlineStart = position(Math.min(start, finish)) + '%'
    band.style.inlineSize = Math.abs(position(start) - position(finish)) + '%'
    return band
  }

  /** @param {string} label @param {string} reading @param {number} total @param {number} [prior] */
  function row(label, reading, total, prior) {
    const line = el('div', 'company-strip-row')
    const labels = el('div', 'company-strip-labels')
    labels.append(el('span', '', label))
    if (reading) labels.append(el('strong', '', reading))
    const track = el('div', 'company-strip-track')
    track.setAttribute('aria-hidden', 'true')
    if (total !== 0) track.append(segment(0, total, total < 0 ? 'loss' : 'kept'))
    if (prior !== undefined && prior !== total) {
      track.append(segment(Math.max(total, 0), Math.max(prior, 0), 'cut'))
    }
    track.append(el('span', 'company-strip-zero'))
    const edge = el('span', 'company-strip-edge')
    edge.style.insetInlineStart = position(total) + '%'
    track.append(edge)
    line.append(labels, track)
    if (prior === undefined) {
      const axis = el('div', 'company-strip-axis')
      axis.setAttribute('aria-hidden', 'true')
      axis.append(el('span', '', '亏'), el('span', '', '0'))
      line.append(axis)
    }
    return line
  }

  figure.append(row('面包卖了 ' + money(revenue), '', revenue))
  if (stage >= 1) figure.append(row('做面包 ' + deduction(cost), '剩 ' + money(gross), gross, revenue))
  if (stage >= 2) {
    const result = net < 0 ? '亏 ' + deduction(-net) : net === 0 ? '不赚不亏 · 0 元' : '赚 +' + money(net)
    figure.append(row('其他开销 ' + deduction(expense), result, net, gross))
  }
  return figure
}
