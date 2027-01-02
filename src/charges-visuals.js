import {plate} from './alert.js'
import {money,whole} from './numbers.js'
import {el, button} from './dom.js'

/** @param {number} cents */
function yuan(cents) {
  return money(cents / 100) + ' 元'
}

/**
 * @param {number} quantity 试报股数。
 * @param {string} mode 买入、卖零股或科创板。
 * @param {boolean} fits 数量是否符合。
 * @param {boolean} enough 只算股款时钱是否够。
 * @returns {HTMLElement}
 */
export function shareBundles(quantity, mode, fits, enough) {
  const figure = el('figure', 'charges-bundles')
  const stock = el('div', 'charges-stock')
  if (mode === '卖零股') {
    stock.append(el('span', 'charges-share-bundle charges-loose-shares', '试着填 ' + whole(quantity) + ' 股'),
      el('span', 'charges-share-note', '可卖零头 50 股'))
  } else if (mode === '科创板') {
    stock.append(el('span', 'charges-share-bundle', '试着填 ' + whole(quantity) + ' 股'),
      el('span', 'charges-share-note', '单笔最低 200 股'))
  } else {
    const bundles = Math.floor(quantity / 100)
    const loose = quantity % 100
    for (let i = 0; i < bundles; i++) {
      stock.append(el('span', 'charges-share-bundle', '100 股'))
    }
    if (loose) stock.append(el('span', 'charges-share-bundle charges-loose-shares', '零头 ' + loose + ' 股'))
  }
  const checks = el('figcaption', 'charges-bundle-checks')
  function condition(ok,yes,no) {
    const mark = el('span','answer-mark',ok ? yes : no)
    plate(mark,ok)
    checks.append(mark)
  }
  condition(fits,'数量合适','数量不合适')
  if (mode !== '卖零股') condition(enough,'钱够','钱不够')
  figure.append(stock, checks)
  return figure
}

/**
 * @param {number} proportional 按比例得出的佣金，单位分。
 * @param {number} charged 实收佣金，单位分。
 * @returns {HTMLElement}
 */
export function feeRulers(proportional, charged) {
  const figure = el('figure', 'charges-rulers')
  const rows = [
    {label: '按比例', value: proportional, actual: false},
    {label: '实收', value: charged, actual: true}
  ]
  for (const {label, value, actual} of rows) {
    const name = el('span', 'charges-ruler-label', label)
    const track = el('span', 'charges-ruler-track')
    const bar = el('span', 'charges-ruler-bar')
    bar.toggleAttribute('data-actual', actual)
    bar.style.inlineSize = (value / 20) + '%'
    track.setAttribute('aria-hidden', 'true')
    track.append(bar)
    figure.append(name, track, el('strong', 'charges-ruler-value', yuan(value)))
  }
  const scale = el('figcaption', 'charges-ruler-scale')
  scale.append(el('span', '', '0'), el('span', '', '20 元'))
  figure.append(scale)
  return figure
}

/**
 * @param {number} amount 成交额，单位分。
 * @param {number} fee 每方过户费，单位分。
 * @param {boolean} linked 是否已经对照两张联单的费用。
 * @param {boolean} buyerOnly 是否只看买方联单。
 * @param {() => void} toggle 切换联单对照。
 * @returns {HTMLElement}
 */
export function transferCopies(amount, fee, linked, buyerOnly, toggle) {
  const figure = el('figure', 'charges-copies')
  figure.toggleAttribute('data-buyer-only', buyerOnly)
  figure.toggleAttribute('data-linked', linked && !buyerOnly)
  const buy = el('div', 'charges-copy charges-copy-buy')
  const reveal = button('过户费', toggle, 'charges-copy-button')
  reveal.dataset.focus = 'link'
  reveal.disabled = buyerOnly
  reveal.setAttribute('aria-pressed', String(linked && !buyerOnly))
  const buyerFee = el('div', 'charges-copy-fee')
  buyerFee.append(reveal, el('strong', '', yuan(fee)))
  buy.append(el('strong', '', '买方'), el('span', '', '成交 ' + yuan(amount)), buyerFee)
  figure.append(buy)

  if (!buyerOnly) {
    const sell = el('div', 'charges-copy charges-copy-sell')
    const sellerFee = el('div', 'charges-copy-fee')
    sellerFee.append(el('span', '', '过户费'), el('strong', '', linked ? yuan(fee) : '点买方的按钮看'))
    sell.append(el('strong', '', '卖方'), el('span', '', '成交 ' + yuan(amount)), sellerFee)
    figure.append(sell)
  }
  return figure
}

/**
 * @param {number | null} sale 卖出成交额，单位分。未试卖为 null，拿走卖单为 0。
 * @param {number} tax 卖方印花税，单位分。
 * @param {boolean} hidden 买入金额是否已经遮住。
 * @returns {HTMLElement}
 */
export function taxStub(sale, tax, hidden) {
  const figure = el('figure', 'charges-tax-stubs')
  const buy = el('div', 'charges-tax-buy')
  buy.append(el('strong', '', '买入'),
    el('span', hidden ? 'charges-tax-covered' : '', hidden ? '买价已遮住' : yuan(100000)))
  figure.append(buy)
  if (sale === 0) {
    figure.append(el('figcaption', 'charges-tax-absent', '股票还没卖掉'))
  } else if (sale !== null) {
    const sell = el('div', 'charges-tax-sell')
    sell.append(el('strong', '', '卖出'), el('span', '', yuan(sale)),
      el('strong', 'charges-tax-stamp', '印花税 ' + yuan(tax)))
    figure.append(sell)
  }
  return figure
}

/**
 * @param {{amount: number, commission: number, transfer: number, tax: number, net: number}} bill 当前账单，各项单位分。
 * @param {boolean} sell 是否展示卖出面。
 * @param {number | null} paid 此前已核对的买入实付，单位分。
 * @returns {HTMLElement}
 */
export function foldedSlip(bill, sell, paid) {
  const figure = el('figure', 'charges-folded-slip')
  figure.toggleAttribute('data-sell', sell)
  const rows = el('dl', 'charges-slip-rows')
  rows.append(el('dt', '', '股款'), el('dd', '', yuan(bill.amount)),
    el('dt', '', '佣金'), el('dd', '', yuan(bill.commission)),
    el('dt', '', '过户费'), el('dd', '', yuan(bill.transfer)))
  if (sell) rows.append(el('dt', '', '印花税'), el('dd', '', yuan(bill.tax)))
  figure.append(el('figcaption', 'charges-slip-side', sell ? '卖出时的账单' : '买入时的账单'), rows)
  if (sell && paid !== null) figure.append(el('p', 'charges-slip-paid', '买入实付 ' + yuan(paid)))
  return figure
}
