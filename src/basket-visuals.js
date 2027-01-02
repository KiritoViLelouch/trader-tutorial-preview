import {streetGroups,streetShops,hitByNews} from './basket-math.js'
import {button, el} from './dom.js'

/**
 * @param {number} shops
 * @param {boolean} closed
 * @returns {HTMLElement}
 */
export function shopTiles(shops, closed) {
  const tea = shops ? 100 / shops : 0
  const remaining = 100 - tea
  const figure = el('figure', 'basket-tiles')
  const caption = el('figcaption', 'basket-tiles-caption')
  caption.append(el('strong', '', '一格代表 1 元'))

  const key = el('span', 'basket-tiles-key')
  if (tea) {
    key.append(el('span', 'basket-key-chip ' + (closed ? 'basket-tile-missing' : 'basket-tile-tea')))
    key.lastElementChild?.setAttribute('aria-hidden', 'true')
    key.append(document.createTextNode(closed ? '茶铺关门，少了 ' + tea + ' 格' : '茶铺占 ' + tea + ' 格'))
  } else {
    key.textContent = '手里留着 100 元'
  }
  caption.append(key)
  if (tea && remaining) caption.append(el('span', '', '其他店占 ' + remaining + ' 格'))

  const tiles = el('div', 'basket-tiles-grid')
  tiles.setAttribute('aria-hidden', 'true')
  for (let index = 0; index < 100; index++) {
    const teaTile = index < tea
    const className = teaTile ? (closed ? 'basket-tile-missing' : 'basket-tile-tea') : ''
    tiles.append(el('span', 'basket-tile ' + className))
  }
  figure.append(tiles, caption)
  return figure
}

/** @typedef {import('./basket-math.js').StreetGroup} StreetGroup */

/** @param {number} value */
function signed(value) {
  return (value > 0 ? '+' : value < 0 ? '−' : '') + Math.abs(Number(value.toFixed(2)))
}

/**
 * @param {StreetGroup|null} group
 * @param {boolean} combined
 * @param {(group:StreetGroup)=>void} choose
 * @returns {HTMLElement}
 */
export function streetMap(group, combined, choose) {
  const node = el('div', 'basket-street')
  const choices = el('div', 'art-choices basket-street-choices')
  choices.setAttribute('role', 'group')
  choices.setAttribute('aria-label', '选一张名单，看看哪些店算在里面')
  for (const {id, label} of streetGroups) {
    const choice = button(label, () => choose(id), 'art-choice')
    choice.dataset.focus = 'basket-street-' + id
    choice.setAttribute('aria-pressed', String(group === id))
    choices.append(choice)
  }

  const members = streetGroups.find(list => list.id === group)?.members ?? []
  const map = el('div', 'basket-street-map')
  map.classList.add('basket-street-' + (group ?? 'idle'))
  const east = el('div', 'basket-street-track basket-street-track-east', '东街')
  const bread = el('div', 'basket-street-track basket-street-track-bread', '面包店')
  const outline = el('div', 'basket-street-outline')
  for (const guide of [east, bread, outline]) guide.setAttribute('aria-hidden', 'true')
  map.append(east, outline)

  for (const [index, {name, change}] of streetShops.entries()) {
    const member = members.includes(index)
    const shop = el('div', 'basket-street-shop')
    const label = el('strong', '', name)
    const place = index === 0 ? '东街' : index === 1 ? '东街，面包店' : '面包店'
    const arrow = change > 0 ? '↑' : change < 0 ? '↓' : '＝'
    const changeLabel = change > 0 ? '涨' : change < 0 ? '跌' : '持平'
    const quote = el('span', 'basket-street-quote', arrow + ' ' + signed(change) + '%')
    quote.setAttribute('aria-hidden', 'true')
    if (change) quote.dataset.tone = change > 0 ? 'gain' : 'loss'

    const accessible = '，' + place + '，' + (member ? '这次算这家店' : '这次不算这家店') + '，今天' + changeLabel +
      (change ? Math.abs(change) + '%' : '')
    label.append(el('span', 'basket-sr-only', accessible))
    shop.append(label, quote)
    if (combined && members.length) {
      const impact = member ? signed(change / members.length) + ' 点' : '不算这家'
      shop.append(el('span', 'basket-street-impact', impact))
    }
    map.append(shop)
  }
  map.append(bread)
  node.append(choices, map)
  if (!members.length) node.append(el('p', 'basket-street-empty', '你还没选名单'))
  return node
}

/**
 * @param {string[]} slots
 * @param {number} selected
 * @param {'none'|'orders'|'all'} shock
 * @param {(index:number)=>void} select
 * @returns {HTMLElement}
 */
export function demandGrid(slots, selected, shock, select) {
  const figure = el('div', 'basket-demand')
  figure.setAttribute('role', 'group')
  figure.setAttribute('aria-label', '点一格，就能换个地方放这 25 元')
  const board = el('div', 'basket-demand-board')
  const affected = []

  for (let index = 0; index < 4; index++) {
    const slot = slots[index] || '现金'
    const hit = hitByNews(slot, shock)
    if (hit) affected.push(index)

    const column = el('div', 'basket-demand-column')
    const control = button(slot, () => select(index), 'art-choice basket-demand-slot')
    control.setAttribute('aria-pressed', String(selected === index))
    control.dataset.focus = 'basket-demand-' + index
    control.append(el('span', '', '25 元'))
    const note = shock === 'none' ? '' : hit ? '，少 5 元' : '，没有损失'
    control.setAttribute('aria-label', '第 ' + (index + 1) + ' 格，' + slot + '，25 元' + note)
    column.append(control)

    if (shock !== 'none') {
      const result = el('span', 'basket-demand-result', hit ? '−5 元' : '0 元')
      if (hit) result.dataset.tone = 'loss'
      result.setAttribute('aria-hidden', 'true')
      column.append(result)
    }
    if (hit) {
      const stem = el('span', 'basket-demand-stem')
      stem.setAttribute('aria-hidden', 'true')
      column.classList.add('basket-demand-hit')
      column.append(stem)
    }
    board.append(column)
  }

  if (affected.length > 1) {
    const first = affected[0]
    const last = affected[affected.length - 1]
    const rail = el('span', 'basket-demand-rail')
    rail.style.insetInlineStart = (first + 0.5) * 25 + '%'
    rail.style.inlineSize = (last - first) * 25 + '%'
    rail.setAttribute('aria-hidden', 'true')
    board.append(rail)
  }
  figure.append(board)

  if (shock !== 'none') {
    const news = shock === 'orders' ? '电脑订单少' : '大家都跌'
    const note = affected.length ? '圈起来的这些股票跌了' : '你这四格里的钱都没少'
    figure.append(el('p', 'basket-demand-note', news + ' · ' + note))
  }
  return figure
}
