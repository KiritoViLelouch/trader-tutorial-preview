import {el} from './dom.js'

const cash = 70
const owedToStore = 40
const assets = cash + owedToStore
const amounts = new Intl.NumberFormat('zh-CN', {maximumFractionDigits: 2})

/** @param {number} amount */
function money(amount) {
  return (amount < 0 ? '−' : '') + amounts.format(Math.abs(amount)) + ' 元'
}

/**
 * @param {{debt:number, equity:number, showDirection:boolean}} data
 * @returns {HTMLElement}
 */
export function debtPhoto({debt, equity, showDirection}) {
  const figure = el('figure', 'company-photo')
  figure.setAttribute('aria-label', '这家店月底有多少钱，谁欠谁多少钱，模拟数据')
  const notes = el('div', 'company-photo-notes')

  /** @param {string} label @param {number} amount @param {string} [meaning] */
  function entry(label, amount, meaning) {
    const note = el('div', 'company-photo-note')
    const title = el('span', '', label)
    if (meaning) title.setAttribute('aria-label', meaning)
    note.append(title, el('strong', '', money(amount)))
    notes.append(note)
  }

  entry('手里的现金', cash)
  entry(showDirection ? '顾客 → 店' : '顾客欠款', owedToStore, showDirection ? '顾客欠店' : '')
  entry(showDirection ? '店 → 别人' : '还没还的借款', debt, showDirection ? '店欠别人' : '')
  figure.append(notes)
  if (!showDirection) return figure

  const layers = el('div', 'company-photo-layers')
  layers.setAttribute('aria-hidden', 'true')
  const scale = Math.max(assets + 15, debt)
  const boundary = (1 - assets / scale) * 100
  const cut = (1 - debt / scale) * 100
  const assetTrack = el('div', 'company-photo-asset')
  assetTrack.style.insetInlineStart = boundary + '%'
  const cashPart = el('span', 'company-photo-cash')
  cashPart.style.inlineSize = cash / assets * 100 + '%'
  assetTrack.append(cashPart)

  const debtBand = el('div', 'company-photo-debt')
  debtBand.style.insetInlineStart = cut + '%'
  const debtEnd = el('span', 'company-photo-cut')
  debtBand.append(debtEnd)
  const assetEnd = el('div', 'company-photo-zero')
  assetEnd.style.insetInlineStart = boundary + '%'
  layers.append(assetTrack, debtBand, assetEnd)

  const result = el('figcaption', 'company-photo-result')
  const balance = equity < 0 ? '还差 ' : '还剩 '
  result.append(el('span', '', '资产 ' + money(assets)), el('strong', '', balance + money(Math.abs(equity))))
  figure.append(layers, result)
  return figure
}
