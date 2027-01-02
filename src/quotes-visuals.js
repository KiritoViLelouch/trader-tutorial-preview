import {button, el} from './dom.js'
import {money, whole} from './numbers.js'
import {svg, tone} from './widgets.js'

/** @typedef {{price:number, qty:number}} Level 价格单位为元。数量默认按股，切成手时跟随表头。 */
/** @typedef {'买'|'卖'} BookSide */
/** @typedef {{aligned:boolean, percent:boolean, scope:boolean, rebased?:boolean, price:number, indexRate:number, stockRate:number}} PairView 涨跌幅以百分数传入。 */
/** @typedef {{side:'总览'|BookSide, bids:Level[], asks:Level[], count:number, total:number|null, slip:boolean, unit?:string}} BookView */
/** @typedef {{bids:Level[], total:number|null, latest:number, volume:number, unknown:boolean, event:'原状'|'全撤'|'成交'|'部分', open:boolean}} ChangedView */
/** @typedef {import('./quotes-math.js').RankColumn} Column */
/** @typedef {{name:string, prev:number, price:number, rise:number|null, percent:number|null, amount:number|null, volume:number|null, rank:number|null, included:boolean}} Rank */
/** @typedef {{rows:Rank[], column:Column, selected:string, previous:number|null}} RankView */

const tierNames = ['一', '二', '三', '四', '五', '六']
/** @type {{key:Column, label:string, unit:string}[]} */
const columns = [
  {key: 'rise', label: '每股涨额', unit: '元'},
  {key: 'percent', label: '涨幅', unit: '%'},
  {key: 'amount', label: '累计成交金额', unit: '万元'},
  {key: 'volume', label: '成交量', unit: '比股数'}
]
let disclosureSequence = 0

/** @param {string} label @param {string} style */
function panel(label, style) {
  const figure = el('figure', 'quotes-panel ' + style)
  figure.append(el('figcaption', 'quotes-caption', label))
  return figure
}

/** @param {string} name @param {string} label @param {()=>void} click @param {string} [style] */
function control(name, label, click, style = '') {
  const node = button(label, click, ('quotes-control ' + style).trim())
  node.dataset.focus = name
  return node
}

/** @param {HTMLButtonElement} toggle @param {HTMLElement} detail @param {boolean} open */
function disclosure(toggle, detail, open) {
  detail.id = 'quotes-detail-' + ++disclosureSequence
  detail.hidden = !open
  toggle.setAttribute('aria-controls', detail.id)
  toggle.setAttribute('aria-expanded', String(open))
}

/** @param {number} value */
function rateText(value,withSign=true) {
  return money(withSign?value:Math.abs(value), Number.isInteger(value) ? 0 : 2, withSign) + '%'
}

/** @param {number} value */
function direction(value) {
  return value > 0 ? '涨' : value < 0 ? '跌' : '持平'
}

/**
 * @param {PairView} view
 * @param {()=>void} onScope
 * @param {()=>void} onAlign
 * @returns {HTMLElement}
 */
export function quotePair(view, onScope, onAlign) {
  const figure = el('figure','quotes-panel quotes-pair')
  figure.setAttribute('aria-label','同一时刻的行情')
  const header = el('div', 'quotes-pair-grid quotes-pair-head')
  const align = control('quote-align', view.aligned ? '已对齐昨天的收盘价' : '对齐昨天的收盘价', onAlign, 'quotes-align')
  align.setAttribute('aria-pressed', String(view.aligned))
  if (view.aligned) align.setAttribute('aria-label', '已对齐昨天的收盘价，再点一次取消对齐')
  header.append(align, el('span', '', '同一时刻'))
  if (!view.percent) figure.append(header)

  const scope = control('quote-scope', '街区指数', onScope, 'quotes-scope')
  const marker = el('span', 'quotes-disclosure-mark', view.scope ? '−' : '+')
  marker.setAttribute('aria-hidden', 'true')
  scope.append(marker)
  const scopeDetail = el('p', 'quotes-scope-detail', '晴禾纸品就在里面。街区指数看的是整个模拟街区里一组股票的涨跌。图里只写了晴禾一家公司的名字。')
  disclosure(scope, scopeDetail, view.scope)
  const names = [scope, el('strong', 'quotes-stock-name', '晴禾纸品')]
  const pairs = [
    {prev: '1,000 点', now: '1,020 点', rate: view.indexRate},
    {prev: '10.00 元', now: money(view.price) + ' 元', rate: view.stockRate}
  ]

  if (view.aligned && view.percent) {
    const comparison = el('div', 'quotes-comparison')
    const scale = el('div', 'quotes-rate-scale')
    const ticks=view.rebased?['95','100','105']:['−5%','0%','+5%']
    scale.append(...ticks.map(label=>el('span','',label)))
    scale.setAttribute('aria-hidden', 'true')
    const plot = el('div', 'quotes-rate-plot')
    for (const [index, pair] of pairs.entries()) {
      const row = el('div', 'quotes-rate-row')
      const reading = el('strong', 'quotes-rate-reading', direction(pair.rate) + ' ' + rateText(pair.rate,false))
      if (view.rebased) reading.textContent='100 → '+money(100+pair.rate,0)+' · '+rateText(pair.rate,true)
      reading.dataset.tone = tone(pair.rate)
      const track = el('div', 'quotes-rate-track')
      const bar = el('span', 'quotes-rate-bar')
      bar.dataset.tone = tone(pair.rate)
      bar.style.setProperty('--quotes-rate-size', Math.min(100, Math.abs(pair.rate) / 5 * 100) + '%')
      track.setAttribute('aria-hidden', 'true')
      track.append(bar)
      row.append(names[index], reading, track)
      plot.append(row)
    }
    comparison.append(scale, plot)
    figure.append(comparison, scopeDetail)
    return figure
  }

  const values = el('div', 'quotes-pair-values')
  for (const [index, pair] of pairs.entries()) {
    const row = el('div', 'quotes-pair-grid')
    const baseline = el('span', 'quotes-baseline', view.aligned ? pair.prev : '未对齐')
    const reading = el('strong', 'quotes-pair-current', pair.now)
    row.append(names[index], baseline, reading)
    if (index === 0) row.append(scopeDetail)
    values.append(row)
  }
  figure.append(values)
  return figure
}

/** @param {string} name @param {Level | undefined} level @param {string} [note] */
function bookCells(name, level, note = '') {
  return [
    el('span', 'quotes-tier', name),
    el('span', 'quotes-book-value', level ? money(level.price) : '—'),
    el('strong', 'quotes-book-value', level ? whole(level.qty) : '—'),
    el('span', 'quotes-book-note', note)
  ]
}

function bookHead(unit='股') {
  const head = el('div', 'quotes-book-row quotes-book-head')
  head.append(el('span', '', '档位'), el('span', '', '价格 · 元'), el('span', '', '数量 · '+unit))
  return head
}

/** @param {BookSide} side @param {Level[]} levels @param {boolean} [reverse] */
function overviewSide(side, levels, reverse = false) {
  const block = el('div', 'quotes-book-overview-side')
  block.dataset.side = side
  if (!levels.length) {
    block.append(el('p', 'quotes-book-empty', side + '方暂无行情'))
    return block
  }
  const tiers = levels.slice(0, 5).map((level, index) => ({level, index}))
  if (reverse) tiers.reverse()
  for (const {level, index} of tiers) {
    const row = el('div', 'quotes-book-row')
    row.append(...bookCells(side + tierNames[index], level).slice(0, 3))
    block.append(row)
  }
  return block
}

/**
 * @param {BookView} view
 * @param {(side:BookSide)=>void} onSide
 * @param {(count:number)=>void} onCount
 * @returns {HTMLElement}
 */
export function quoteBook(view, onSide, onCount) {
  const overview = view.side === '总览'
  const figure = panel(overview ? '晴禾纸品 · 五档报价' : '晴禾纸品 · ' + view.side + '方', 'quotes-book')
  figure.classList.toggle('quotes-book-zoom',!overview)
  const unit=view.unit??'股'
  figure.append(bookHead(unit))
  if (view.side === '总览') {
    const options = el('div', 'quotes-book-options')
    for (const side of /** @type {BookSide[]} */ (['卖', '买'])) {
      options.append(control('quote-side-' + side, '放大' + side + '方', () => onSide(side)))
    }
    figure.append(overviewSide('卖', view.asks, true), overviewSide('买', view.bids), options)
    return figure
  }

  const side = view.side
  const levels = side === '买' ? view.bids : view.asks
  if (!levels.length) {
    figure.append(el('p', 'quotes-book-empty', '没收到行情，股数先不填'))
    return figure
  }

  const stack = el('div', 'quotes-book-stack')
  for (const [index, level] of levels.entries()) {
    const name = side + tierNames[index]
    const rank = index + 1
    const row = control('quote-count-' + rank, '', () => onCount(rank), 'quotes-book-row')
    row.setAttribute('aria-pressed', String(rank === view.count))
    row.setAttribute('aria-label', name + '，' + money(level.price) + ' 元，' + whole(level.qty) + ' '+unit+'。数到这里')
    row.toggleAttribute('data-in-range', rank <= view.count)
    row.toggleAttribute('data-slip', view.slip && rank === 6)
    row.append(...bookCells(name, level, rank === 6 ? '第六档' : rank === view.count ? '数到这里' : ''))
    stack.append(row)
  }
  if (view.count > 0) {
    const bracket = el('span', 'quotes-book-bracket')
    bracket.setAttribute('aria-hidden', 'true')
    bracket.style.gridRowEnd = String(1 + Math.min(view.count, levels.length))
    stack.append(bracket)
  }
  const summary = view.count === 0 ? '点哪一行，就从第一行加到哪一行' :
    view.total === null ? '合计未知' : '合计 ' + whole(view.total) + ' '+unit
  const total = el('strong', 'quotes-book-total', summary)
  if (levels.length === 2) total.prepend(el('span', '', '只见两档 · '))
  figure.append(stack, total)
  return figure
}

/** @param {string} name @param {number} latest @param {number} volume */
function recordRow(name, latest, volume) {
  const row = el('tr')
  const label = el('th', '', name)
  label.scope = 'row'
  row.append(label, el('td', 'quotes-book-value', money(latest)), el('td', 'quotes-book-value', whole(volume)))
  return row
}

/**
 * @param {ChangedView} view
 * @param {()=>void} onRecords
 * @returns {HTMLElement}
 */
export function changedBook(view, onRecords) {
  const figure = el('figure','quotes-panel quotes-book quotes-changed')
  figure.setAttribute('aria-label','晴禾纸品 · 五档报价')
  figure.append(bookHead())
  const sell = el('div', 'quotes-book-row quotes-changed-sell')
  sell.append(...bookCells('卖一', {price: 10.02, qty: 100}).slice(0, 3))
  const buy = el('div', 'quotes-changed-buy')
  const reorders = view.event === '全撤' || view.event === '成交'
  const rows = view.unknown ? 5 : view.bids.length
  for (let index = 0; index < rows; index++) {
    const level = view.bids[index]
    const note = !level ? '看不到' :
      reorders && index === 0 ? '原来的买二' :
      reorders && index === 4 ? '原来的买六' :
      view.event === '部分' && index === 0 ? '还在等' : ''
    const row = el('div', 'quotes-book-row')
    row.toggleAttribute('data-changed', !!note)
    row.append(...bookCells('买' + tierNames[index], level, note))
    buy.append(row)
  }

  const total = el('strong', 'quotes-book-total', '买方五档合计 ' +
    (view.total === null ? '未知' : whole(view.total) + ' 股'))
  const records = el('div', 'quotes-records')
  const compare = control('quote-records', view.open ? '收起成交记录' : '查看成交记录', onRecords, 'quotes-record-toggle')
  disclosure(compare, records, view.open)

  const table = el('table', 'quotes-record-table')
  const head = el('thead')
  const row = el('tr')
  for (const title of ['成交记录', '最新价 · 元', '累计 · 股']) {
    const cell = el('th', '', title)
    cell.scope = 'col'
    row.append(cell)
  }
  const body = el('tbody')
  body.append(recordRow('原状', 10.01, 2000), recordRow('当前', view.latest, view.volume))
  head.append(row)
  table.append(head, body)
  records.append(table)
  const summary=el('div','quotes-book-summary')
  summary.append(total,compare)
  figure.append(sell, buy, summary, records)
  return figure
}

/** @param {Column} key @param {number|null} value */
function rankValue(key, value) {
  if (value === null) return el('span', 'quotes-rank-value', '—')
  if (key === 'volume') return el('span', 'quotes-rank-value quotes-rank-volume', ['', '最少', '其次', '最多'][value])
  const numeric = el('span', 'quotes-rank-value', key === 'percent' ? rateText(value) :
    money(value, key === 'rise' ? 2 : Number.isInteger(value) ? 0 : 2, key === 'rise'))
  if (key !== 'amount') numeric.dataset.tone = tone(value)
  return numeric
}

/** @param {number} previous @param {number} currentIndex @param {number} size */
function rankTrail(previous, currentIndex, size) {
  const track = svg('svg', {
    class: 'quotes-rank-trail', viewBox: '0 0 15 ' + (size * 44), preserveAspectRatio: 'none',
    'aria-hidden': 'true', focusable: 'false'
  })
  const start = (Math.min(previous, size) - 0.5) * 44
  const end = (currentIndex + 0.5) * 44
  track.append(svg('path', {d: 'M3 ' + start + ' C13 ' + start + ' 3 ' + end + ' 12 ' + end}),
    svg('circle', {cx: 3, cy: start, r: 2}), svg('circle', {cx: 12, cy: end, r: 2, class: 'quotes-rank-end'}))
  return track
}

/**
 * @param {RankView} view
 * @param {(column:Column)=>void} onColumn
 * @param {(name:string)=>void} onCompany
 * @param {(name:string)=>void} onToggle
 * @returns {HTMLElement}
 */
export function quoteRanks(view, onColumn, onCompany, onToggle) {
  const figure = panel('三家公司 · 同一时刻', 'quotes-ranks')
  const table = el('div', 'quotes-rank-table')
  table.setAttribute('role', 'table')
  table.setAttribute('aria-label', '勾选想比较的公司，点列名就能换一种排法')
  const header = el('div', 'quotes-rank-row quotes-rank-head')
  header.setAttribute('role', 'row')
  const range = el('span', '', '比较')
  const company = el('span', '', '名次 / 公司')
  range.setAttribute('role', 'columnheader')
  company.setAttribute('role', 'columnheader')
  header.append(range, company)
  for (const {key, label, unit} of columns) {
    const cell = el('div', 'quotes-rank-column')
    cell.setAttribute('role', 'columnheader')
    const current = key === view.column
    if (current) cell.setAttribute('aria-sort', 'descending')
    const title = control('quote-column-' + key, '', () => {
      if (!current) onColumn(key)
    }, 'quotes-rank-sort')
    if (current) title.setAttribute('aria-disabled', 'true')
    title.append(el('span', '', label), el('small', '', unit + (current ? ' ↓' : '')))
    title.setAttribute('aria-label', key === 'volume' ? '按成交量排序，成交股数最多的排在前面' :
      '按' + label + '从高到低排，单位' + (unit === '%' ? '百分比' : unit))
    cell.append(title)
    header.append(cell)
  }

  const body = el('div', 'quotes-rank-list')
  body.setAttribute('role', 'rowgroup')
  for (const entry of view.rows) {
    const row = el('div', 'quotes-rank-row')
    row.setAttribute('role', 'row')
    row.toggleAttribute('data-selected', entry.name === view.selected)
    row.toggleAttribute('data-excluded', !entry.included)
    const cell = el('div', 'quotes-rank-include')
    cell.setAttribute('role', 'cell')
    const target = el('label', 'quotes-rank-check')
    const check = el('input')
    check.type = 'checkbox'
    check.checked = entry.included
    check.dataset.focus = 'quote-include-' + entry.name
    check.setAttribute('aria-label', '选' + entry.name + '参加比较')
    check.onchange = () => onToggle(entry.name)
    target.append(check)
    cell.append(target)

    const who = el('div', 'quotes-rank-company')
    who.setAttribute('role', 'rowheader')
    const select = control('quote-company-' + entry.name, '', () => onCompany(entry.name), 'quotes-rank-name')
    select.setAttribute('aria-pressed', String(entry.name === view.selected))
    const rank = el('span', 'quotes-rank-position', entry.rank === null ? '—' : String(entry.rank))
    rank.setAttribute('aria-hidden', 'true')
    select.setAttribute('aria-label', entry.name + (entry.rank === null ? '，没有参加排名' : '，第 ' + entry.rank + ' 名') + '，查看昨天收盘价和现在的股价')
    select.append(rank, el('strong', '', entry.name))
    who.append(select)
    row.append(cell, who)

    for (const {key} of columns) {
      const value = rankValue(key, entry[key])
      value.setAttribute('role', 'cell')
      if (entry[key] === null) value.setAttribute('aria-label', '还没查到')
      row.append(value)
    }
    body.append(row)
  }

  const selected = view.rows.find(entry => entry.name === view.selected)
  if (selected && selected.rank !== null && view.previous !== null && view.previous !== selected.rank) {
    body.append(rankTrail(view.previous, view.rows.indexOf(selected), view.rows.length))
  }
  table.append(header, body)
  figure.append(table)

  if (selected) {
    const detail = el('div', 'quotes-rank-detail')
    const caption = el('strong', '', selected.name)
    if (selected.rank === null) caption.append(el('small', '', ' · 未排名'))
    else if (view.previous !== null && view.previous !== selected.rank)
      caption.append(el('small', '', ' · 第 ' + view.previous + ' 名 → 第 ' + selected.rank + ' 名'))
    const before = el('span', '', '昨天收盘价 ' + money(selected.prev) + ' 元')
    const current = el('span', '', '现在的股价 ' + money(selected.price) + ' 元')
    detail.append(caption, before, current)
    figure.append(detail)
  }
  if (view.rows.every(entry => !entry.included))
    figure.append(el('p', 'quotes-book-empty', '先勾选要比较的公司。'))
  return figure
}
