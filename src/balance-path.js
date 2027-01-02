import {button, el} from './dom.js'
import {svg} from './widgets.js'
import {money} from './numbers.js'

/** @typedef {{balances:number[], peaks:number[], steps:number, selected:number|null}} BalancePathView */

/** @param {number} value */
const amount = value => money(value, Number.isInteger(value) ? 0 : 2)

/**
 * @param {BalancePathView} view
 * @param {(index:number)=>void} [onPick]
 * @param {{peak:number|null}} [drawdown]
 */
export function balancePath({balances, peaks, steps, selected}, onPick, drawdown) {
  const node = el('div', 'balance-path')
  node.dataset.steps = String(steps)
  node.setAttribute('role', 'group')
  node.setAttribute('aria-label', '模拟数据。图上画的是每做完一笔买卖，账户里还剩多少钱。')
  if (!balances.length) return node

  const last = balances.length - 1
  const canPick = !!onPick && steps === 4
  const chosenPeak = drawdown?.peak
  const measured = drawdown && chosenPeak == null ? null : canPick ? selected : last
  const showMeasure = measured != null && measured >= 0 && measured <= last &&
    (chosenPeak == null || balances[measured] < balances[chosenPeak])
  const head = el('div', 'balance-path-head')
  const peak = el('span', 'balance-path-peak', '最高线 ' + amount(peaks[last]) + ' 元')
  peak.dataset.value = String(peaks[last])
  const current = el('strong', 'balance-path-current', '当前 ' + amount(balances[last]) + ' 元')
  current.dataset.value = String(balances[last])
  if (drawdown) head.append(el('strong','balance-path-current','扣费后余额（元，模拟数据）'))
  else head.append(peak, current)

  const plot = el('div', 'balance-path-plot')
  const graph = svg('svg', {
    class:'balance-path-graph', viewBox:'0 0 100 100', preserveAspectRatio:'none', 'aria-hidden':'true'
  })
  const min = Math.min(94, ...balances, ...peaks)
  const max = Math.max(110, ...balances, ...peaks)
  /** @param {number} index */
  const xAt = index => (index + .5) / (steps + 1) * 100
  /** @param {number} value */
  const yAt = value => (max - value) / (max - min) * 100
  /** @param {number} index @param {number} value */
  const pair = (index, value) => xAt(index) + ',' + yAt(value)
  const values = balances.map((value, index) => pair(index, value))
  if (!drawdown) {
    const tops = peaks.flatMap((value, index) => index === 0 ? ['0,' + yAt(value)] : [pair(index, peaks[index - 1]), pair(index, value)])
    tops.push(pair(last, peaks[last]))
    graph.append(svg('polyline', {class:'balance-path-topline', points:tops.join(' '), 'vector-effect':'non-scaling-stroke'}))
  }
  graph.append(svg('polyline', {class:'balance-path-line', points:values.join(' '), 'vector-effect':'non-scaling-stroke'}))

  const distance = el('p', 'balance-path-distance')
  if (showMeasure) {
    const top = chosenPeak == null ? peaks[measured] : balances[chosenPeak]
    const value = balances[measured]
    const x = xAt(measured)
    const y1 = yAt(top)
    const y2 = yAt(value)
    const gap = top - value
    const from = chosenPeak == null ? 'M ' + x + ' ' + y1
      : 'M ' + xAt(chosenPeak) + ' ' + y1 + ' H ' + x
    const guide = svg('path', {
      class:'balance-path-guide', 'vector-effect':'non-scaling-stroke',
      d:from + ' V ' + y2 +
        ' M ' + (x - 1) + ' ' + y1 + ' H ' + (x + 1) +
        ' M ' + (x - 1) + ' ' + y2 + ' H ' + (x + 1)
    })
    guide.setAttribute('data-index', String(measured))
    graph.append(guide)
    distance.dataset.value = String(gap)
    distance.textContent = drawdown ? '两点相差 ' + amount(gap) + ' 元'
      : (canPick ? '第 ' + measured + ' 笔 ' : '') + '比那时账户里最多的钱少 ' + amount(gap) + ' 元'
  } else {
    distance.textContent = drawdown ? '从左到右是起点和四笔结束时的余额。'
      : '点「再算一张小票」，看账户余额和到那时为止的最高金额。'
  }

  plot.append(graph)
  for (const [index, value] of balances.entries()) {
    const text = amount(value)
    const label = (index === 0 ? '起点' : '第 ' + index + ' 笔结束') + '余额 ' + text + ' 元'
    const pickable = canPick && (drawdown ? chosenPeak == null || index > chosenPeak : index > 0)
    const point = pickable
      ? button('', () => onPick(index), 'balance-path-point balance-path-pick')
      : el('span', 'balance-path-point')
    if (!pickable) {
      point.setAttribute('role', 'img')
    } else {
      point.setAttribute('aria-pressed', String(selected === index))
      point.dataset.focus = (drawdown && chosenPeak == null ? 'peak-point-' : 'balance-point-') + index
    }
    const role = drawdown && pickable ? (chosenPeak == null ? '，选作高点' : '，选作低点')
      : index === chosenPeak ? '，已选高点' : ''
    point.setAttribute('aria-label', label + role)
    point.dataset.index = String(index)
    point.dataset.value = String(value)
    point.style.insetInlineStart = xAt(index) + '%'
    point.style.insetBlockStart = yAt(value) + '%'
    if (index === last) point.toggleAttribute('data-current', true)
    const dot = el('span', 'balance-path-dot')
    dot.setAttribute('aria-hidden', 'true')
    point.append(dot)
    if (canPick || index === last || index === 0 && last > 1) {
      const tagText = index === chosenPeak ? '高 ' + text
        : chosenPeak != null && index === selected ? '低 ' + text : text
      const tag = el('span', 'balance-path-tag', tagText)
      tag.setAttribute('aria-hidden', 'true')
      point.append(tag)
    }
    plot.append(point)
  }

  node.append(head, plot, distance)
  return node
}
