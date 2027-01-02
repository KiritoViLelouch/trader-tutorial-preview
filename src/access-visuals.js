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

  const reading = el('div', 'access-fields-reading', detail || '请选择一栏，查看里面写了什么。')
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
export function mailRoutes(source, detail, verdict, detailLabel = '人住在哪里', sourceLabel = '钱从哪里来') {
  const figure = el('figure', 'access-routes')
  const mail = el('div', 'access-route-mail')
  mail.append(envelope(sourceLabel, source), envelope(detailLabel, detail))

  const next = el('figcaption', 'access-route-next')
  next.toggleAttribute('data-routed', Boolean(verdict))
  next.append(el('span', '', '接下来怎么做'), el('strong', '', verdict || '先查当地怎么规定'))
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
  report.setAttribute('aria-label', '模拟的公司登记记录')
  const heading = el('div', 'access-document-head')
  heading.append(el('strong', '', firm.name), el('span', 'access-document-badge', '模拟登记记录'))

  const details = [
    firm.address,
    firm.phone ? '电话最后四位是 ' + firm.phone.slice(-4) : '这份模拟记录没有提供这个信息。',
    firm.active ? '登记有效，业务没有暂停，也能做题里说的业务。' : '这家公司的登记已经失效。',
    firm.active ? '这家公司的记录里有一项争议还没解决。' : '这份模拟记录没有提供这个信息。'
  ]
  report.append(heading, el('div', 'access-report-id', '登记号码 ' + firm.id),
    documentFields('access-report', '查看公司登记记录的不同部分',
      ['看办公地址', '看登记电话', '看登记和业务', '看公开的争议记录'], field, details[field], pick))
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
    el('strong', 'access-tape-price', cents === null ? '还不知道' : yuan(cents)))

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
 * @param {number} price 买入一份花了多少钱，单位分。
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
    verdict.append(el('span', '', '还不知道买入时的净值，先不能算差了多少。'))
  } else {
    const difference = price - current
    const reading = difference === 0 ? '你付的价钱和净值一样。' :
      (difference > 0 ? '你多付了 ' : '你少付了 ') + money(difference / 100, 2, true) + ' 元'
    verdict.append(el('strong', '', reading))
    if (sold) verdict.append(el('span', 'access-tape-sold', '后来卖出，每份收到 ' + yuan(current)))
  }
  figure.append(tapeRow('买入成交价', price, scale, current ?? undefined),
    tapeRow('买入时一份真正值多少', current, scale, price), verdict)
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
    el('strong', 'access-receipt-amount', value === null ? '还不能算' : whole(value)))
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
    formula += '，不用换钱'
  } else if (rate !== null && rate > 0) {
    formula += ' × ' + whole(rate)
    if (fee) formula += ' − ' + whole(fee)
  }
  slips.append(receipt('买股票时花了多少元？', '100 美元 × 7 元', 700), receipt('现在换回来有多少元？', formula, net))
  figure.append(slips, el('figcaption', 'access-receipt-unit', '两张收据的结果都用人民币元来比。'))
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
  letter.setAttribute('aria-label', '请你填 W-8BEN 的模拟来信')
  const heading = el('div', 'access-document-head')
  heading.append(el('strong', '', '请填写 W-8BEN'), el('span', 'access-document-badge', '模拟来信'))
  letter.append(heading, el('div', 'access-tax-income', '这次分红有 ' + whole(amount) + ' 美元'),
    documentFields('access-tax', '查看这封信写了什么', ['看谁收分红', '看谁要表、要填什么', '看资料还对不对'], field, detail, pick))
  return letter
}
