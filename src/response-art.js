import {el} from './dom.js'
import {hush,plate,warn} from './alert.js'

/** @typedef {{label: string, value: string}} Reading */
/** @typedef {Reading & {amount: number}} Share */
/** @typedef {{kind: 'notice', title: string, headline: string, detail: string}} NoticeScene */
/** @typedef {{kind: 'trail' | 'steps', title: string, items: string[], mark?: number}} SequenceScene */
/** @typedef {{kind: 'pair' | 'ledger', title: string, items: Reading[], mark?: number}} ReadingsScene */
/** @typedef {{kind: 'split', title: string, items: Share[], mark?: number}} SplitScene */
/** @typedef {{kind: 'plot', title: string, points: number[], unit: string}} PlotScene */
/** @typedef {{kind: 'custom', title: string, render: () => HTMLElement}} CustomScene */
/** @typedef {NoticeScene | SequenceScene | ReadingsScene | SplitScene | PlotScene | CustomScene} Scene */
/** @typedef {{scene: Scene, say: string, because: string}} Reply */

const number = new Intl.NumberFormat('zh-CN', {maximumSignificantDigits: 21})

/**
 * @param {'trail' | 'steps'} kind
 * @param {string[]} items
 * @param {number} [mark]
 */
function sequence(kind, items, mark) {
  const sequence = el('ol', `reply-sequence reply-${kind}`)
  sequence.setAttribute('role', 'list')
  items.forEach((text, i) => {
    const item = el('li', 'reply-step')
    if (kind === 'steps') {
      const position = el('span', 'reply-position', String(i + 1))
      position.setAttribute('aria-hidden', 'true')
      item.append(position)
    } else if (i > 0) {
      const arrow = el('span', 'reply-arrow', '→')
      arrow.setAttribute('aria-hidden', 'true')
      item.append(arrow)
    }
    item.append(el(i === mark ? 'strong' : 'span', 'reply-step-text', text))
    sequence.append(item)
  })
  return sequence
}

/**
 * @param {'pair' | 'ledger' | 'split'} kind
 * @param {Reading[]} items
 * @param {number} [mark]
 */
function readings(kind, items, mark) {
  const list = el('dl', `reply-readings reply-${kind}`)
  items.forEach(({label, value}, i) => {
    const item = el('div', 'reply-reading')
    const name = el('dt', 'reply-label', label)
    const measure = el('dd', 'reply-value')
    measure.append(el(i === mark ? 'strong' : 'span', '', value))
    item.append(name, measure)
    list.append(item)
  })
  return list
}

/**
 * @param {Share[]} items
 * @param {number} [mark]
 */
function split(items, mark) {
  const group = el('div', 'reply-allocation')
  const bar = el('div', 'reply-share')
  const total = items.reduce((sum, {amount}) => sum + amount, 0)
  bar.setAttribute('aria-hidden', 'true')
  items.forEach(({amount}, i) => {
    const part = el('span', i === mark ? 'reply-share-mark' : '')
    part.hidden = amount === 0
    part.style.flexBasis = `${total === 0 ? 0 : (amount / total) * 100}%`
    bar.append(part)
  })
  group.append(bar, readings('split', items, mark))
  return group
}

/** @param {number[]} points */
function plot(points) {
  const plot = el('div', 'reply-plot')
  const labels = el('ol', 'reply-plot-labels')
  labels.setAttribute('role', 'list')
  const graphic = el('div', 'reply-plot-body')
  graphic.setAttribute('aria-hidden', 'true')
  const svgNS = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(svgNS, 'svg')
  svg.setAttribute('viewBox', '0 0 100 100')
  svg.setAttribute('preserveAspectRatio', 'none')

  const bottom = Math.min(...points)
  const range = Math.max(...points) - bottom
  const line = document.createElementNS(svgNS, 'polyline')
  const coordinates = points.map((point, i) => {
    const x = ((i + 0.5) / points.length) * 100
    const y = range === 0 ? 50 : 88 - ((point - bottom) / range) * 76
    labels.append(el('li', '', number.format(point)))
    const dot = el('span', 'reply-dot')
    dot.style.insetInlineStart = `${x}%`
    dot.style.insetBlockStart = `${y}%`
    graphic.append(dot)
    return `${x},${y}`
  })
  line.setAttribute('points', coordinates.join(' '))
  svg.append(line)
  graphic.prepend(svg)
  plot.append(labels, graphic)
  return plot
}

/**
 * @param {HTMLElement} host Container with role="status" and aria-live="polite".
 * @param {Reply} reply
 * @param {boolean} good
 * @param {boolean} [fresh] Use motion for a newly selected answer.
 */
export function drawReply(host, reply, good, fresh = false) {
  const data = reply.scene
  const scene = el('div', `reply-scene reply-scene--${data.kind}`)
  const title = el('p', 'reply-title', data.title)
  if (data.kind === 'plot' && data.unit) title.append(`（${data.unit}）`)
  scene.append(title)
  switch (data.kind) {
    case 'notice': {
      const content = el('p', 'reply-notice')
      content.append(el('strong', '', data.headline), el('span', '', data.detail))
      scene.append(content)
      break
    }
    case 'trail':
    case 'steps':
      scene.append(sequence(data.kind, data.items, data.mark))
      break
    case 'pair':
    case 'ledger':
      scene.append(readings(data.kind, data.items, data.mark))
      break
    case 'split':
      scene.append(split(data.items, data.mark))
      break
    case 'plot':
      scene.append(plot(data.points))
      break
    case 'custom':
      scene.append(data.render())
      break
  }

  const say = el('p', 'reply-say')
  const mark = el('span', good ? 'reply-verdict reply-verdict--yes' : 'reply-verdict', good ? '✓' : '✗')
  mark.setAttribute('aria-hidden', 'true')
  const text = el('span', 'reply-say-text')
  text.append(el('span', 'sr-only', good ? '答对，' : '答错，'))
  text.append(el('strong', '', reply.say), ' ', reply.because)
  say.append(mark, text)
  plate(say, good)

  if (fresh) {
    scene.classList.add('reply-fresh')
    say.classList.add('reply-fresh')
    if (good) hush()
    else warn()
  }
  host.replaceChildren(scene, say)
}
