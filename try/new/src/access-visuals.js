import {button, el} from './dom.js'
import {money, whole} from './numbers.js'

let panelSequence = 0

/**
 * @param {string} prefix
 * @param {string} label
 * @param {string[]} options
 * @param {number} field
 * @param {string} detail
 * @param {(field:number)=>void} pick
 */
function documentFields(prefix, label, options, field, detail, pick) {
  const sheet = el('div', 'access-fields')
  const controls = el('div', 'access-fields-controls')
  controls.style.setProperty('--access-column-count', String(options.length))
  controls.setAttribute('role', 'group')
  controls.setAttribute('aria-label', label)

  const reading = el('div', 'access-fields-reading', detail || '点一栏查看')
  reading.id = prefix + '-reading-' + ++panelSequence
  controls.append(...options.map((name, index) => {
    const key = button(name, () => pick(index), 'access-field')
    key.dataset.focus = prefix + '-' + index
    key.setAttribute('aria-pressed', String(index === field))
    key.setAttribute('aria-controls', reading.id)
    if (index === field) key.setAttribute('aria-describedby', reading.id)
    return key
  }))
  sheet.append(controls, reading)
  return sheet
}

/** @param {string} title @param {string} reading */
function envelope(title, reading) {
  const item = el('div', 'access-envelope')
  const flap = el('span', 'access-envelope-flap')
  flap.setAttribute('aria-hidden', 'true')
  const heading = el('div', 'access-envelope-heading')
  heading.append(flap, el('span', '', title))
  item.append(heading, el('strong', 'access-envelope-reading', reading))
  return item
}

/**
 * @param {string} source
 * @param {string} detail
 * @param {string} verdict
 * @param {string} [detailLabel]
 * @param {string} [sourceLabel]
 * @returns {HTMLElement}
 */
export function mailRoutes(source, detail, verdict, detailLabel = '住处', sourceLabel = '资金来源') {
  const figure = el('figure', 'access-routes')
  const mail = el('div', 'access-route-mail')
  mail.append(envelope(sourceLabel, source), envelope(detailLabel, detail))

  const next = el('figcaption', 'access-route-next')
  next.toggleAttribute('data-routed', Boolean(verdict))
  next.append(el('span', '', '下一步'), el('strong', '', verdict || '查当地规定'))
  figure.append(mail, next)
  return figure
}

/** @typedef {{name:string,id:string,address:string,phone:string,active:boolean}} Firm */

/**
 * @param {Firm} firm
 * @param {number} field
 * @param {(field:number)=>void} pick
 * @returns {HTMLElement}
 */
export function reportCard(firm, field, pick) {
  const report = el('section', 'access-report')
  report.setAttribute('aria-label', '模拟机构报告')
  const heading = el('div', 'access-document-head')
  heading.append(el('strong', '', firm.name), el('span', 'access-document-badge', '模拟报告'))

  const details = [
    firm.address,
    firm.phone ? '仅示尾号 ' + firm.phone.slice(-4) : '样例未提供',
    firm.active ? '登记有效 · 未暂停 · 业务范围相符' : '已不在册',
    firm.active ? '披露样例 · 一项争议待处理' : '样例未提供'
  ]
  report.append(heading, el('div', 'access-report-id', '登记号 ' + firm.id),
    documentFields('access-report', '报告栏目',
      ['主办公地址', '业务电话', '公司业务', '披露事件'], field, details[field], pick))
  return report
}

/** @param {number} cents */
function yuan(cents) {
  return money(cents / 100) + ' 元'
}

/**
 * @param {string} label
 * @param {number|null} cents
 * @param {number} scale
 * @param {number} [markFrom]
 */
function tapeRow(label, cents, scale, markFrom) {
  const row = el('div', 'access-tape-row')
  const name = el('div', 'access-tape-label')
  name.append(el('span', '', label),
    el('strong', 'access-tape-price', cents === null ? '已遮住' : yuan(cents)))

  const track = el('div', 'access-tape-track')
  track.setAttribute('aria-hidden', 'true')
  if (cents === null) {
    track.classList.add('access-tape-covered')
  } else {
    const band = el('div', 'access-tape-band')
    band.style.inlineSize = (cents / scale * 100) + '%'
    if (markFrom !== undefined && cents > markFrom) {
      const edge = el('span', 'access-tape-difference')
      edge.style.insetInlineStart = (markFrom / cents * 100) + '%'
      band.append(edge)
    }
    track.append(band)
  }
  row.append(name, track)
  return row
}

/**
 * @param {number} price 买入成交价，单位分。
 * @param {number|null} nav 同一时点的每份净值，单位分。
 * @param {boolean} sold
 * @returns {HTMLElement}
 */
export function navTape(price, nav, sold) {
  const figure = el('figure', 'access-tape')
  const current = nav !== null && nav > 0 ? nav : null
  const scale = Math.max(120, price, current ?? 0)
  const verdict = el('figcaption', 'access-tape-summary')
  if (current === null) {
    verdict.append(el('span', '', '当下净值未核实，差额待算'))
  } else {
    const difference = price - current
    const reading = difference === 0 ? '两价相同' :
      (difference > 0 ? '多付 · ' : '少付 · ') + money(difference / 100, 2, true) + ' 元'
    verdict.append(el('strong', '', reading))
    if (sold) verdict.append(el('span', 'access-tape-sold', '已卖出 · ' + yuan(current)))
  }
  figure.append(tapeRow('买入成交价', price, scale, current ?? undefined),
    tapeRow('同一时点净值', current, scale, price), verdict)
  return figure
}

/**
 * @param {string} title
 * @param {string} formula
 * @param {number|null} value
 */
function receipt(title, formula, value) {
  const slip = el('div', 'access-receipt')
  slip.append(el('span', 'access-receipt-title', title),
    el('span', 'access-receipt-formula', formula),
    el('strong', 'access-receipt-amount', value === null ? '待折算' : whole(value)))
  return slip
}

/**
 * @param {number} usd
 * @param {number|null} rate 一美元兑换的本币单位。
 * @param {number} fee 本次兑换费，单位为本币。
 * @param {number|null} net 已算出的本币实收。
 * @returns {HTMLElement}
 */
export function exchangeReceipts(usd, rate, fee, net) {
  const figure = el('figure', 'access-exchange')
  const slips = el('div', 'access-receipts')
  let formula = whole(usd) + ' 美元'
  if (usd === 0) {
    formula += ' · 未兑换'
  } else if (rate !== null && rate > 0) {
    formula += ' × ' + whole(rate)
    if (fee) formula += ' − ' + whole(fee)
  }
  slips.append(receipt('买入时', '100 美元 × 7', 700), receipt('换回时', formula, net))
  figure.append(slips, el('figcaption', 'access-receipt-unit', '收据结果 · 本币单位'))
  return figure
}

/**
 * @param {number} amount 股息美元数。
 * @param {number} field
 * @param {string} detail
 * @param {(field:number)=>void} pick
 * @returns {HTMLElement}
 */
export function taxLetter(amount, field, detail, pick) {
  const letter = el('section', 'access-tax')
  letter.setAttribute('aria-label', '模拟税表来信')
  const heading = el('div', 'access-document-head')
  heading.append(el('strong', '', '身份声明来信'), el('span', 'access-document-badge', '模拟来信'))
  letter.append(heading, el('div', 'access-tax-income', '股息收入 ' + whole(amount) + ' 美元'),
    documentFields('access-tax', '来信栏目', ['谁收钱', '谁索表', '资料还对吗'], field, detail, pick))
  return letter
}
