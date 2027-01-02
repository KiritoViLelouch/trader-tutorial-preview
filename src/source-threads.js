import {button, el} from './dom.js'
import {messageSource} from './habit-math.js'
import {svg} from './widgets.js'

/** @typedef {{batch:number, opened:number[], expanded:boolean, source:number}} SourceView */

const titles = ['旧截图', '公司公告', '签收记录']
const codes = ['①', '②', '③']
const messageColumns = 4
const messageRow = 46
const sourceStart = 158

/** @param {number} index @param {number} source */
function threadPath(index, source) {
  const column = index % messageColumns
  const row = Math.floor(index / messageColumns)
  const x = column * 25 + 23
  const lane = x + .5 + row * .65
  const y = row * messageRow + 22
  const exit = 134 + row * 3
  const destination = (source + .5) * 100 / titles.length
  return 'M ' + x + ' ' + y + ' H ' + lane + ' V ' + exit +
    ' C ' + lane + ' 151 ' + destination + ' 149 ' + destination + ' ' + sourceStart
}

/**
 * @param {SourceView} view
 * @param {(index:number)=>void} onMessage
 * @param {(index:number)=>void} onSource
 */
export function sourceThreads({batch, opened, expanded, source}, onMessage, onSource) {
  const node = el('div', 'source-threads')
  node.dataset.batch = String(batch)
  node.dataset.expanded = String(expanded)
  node.setAttribute('role', 'group')
  node.setAttribute('aria-label', '模拟消息。顺着连线，看看每条消息最早来自哪里。')

  const map = el('div', 'source-threads-map')
  const scene = svg('svg', {
    class:'source-thread-lines', viewBox:'0 0 100 202', preserveAspectRatio:'none',
    'aria-hidden':'true'
  })
  const messages = el('div', 'source-thread-messages')
  messages.setAttribute('role', 'group')
  messages.setAttribute('aria-label', '这次看到的消息')
  const sources = el('div', 'source-thread-sources')
  sources.setAttribute('role', 'group')
  sources.setAttribute('aria-label', '已经找到的来源')
  const discovered = new Set()
  const count = batch === 2 ? 11 : 10

  for (let i = 0; i < count; i++) {
    const traced = expanded || opened.includes(i)
    const index = messageSource(batch, i)
    const title = '消息 ' + (i + 1)
    const message = button('', () => onMessage(i), 'source-thread-message')
    message.dataset.message = String(i)
    message.dataset.focus = 'source-message-' + i
    message.dataset.traced = String(traced)
    message.setAttribute('aria-label', title + (traced
      ? '，来自' + titles[index] + '，再查看出处'
      : '，从哪来'))
    message.append(el('strong', '', title), el('span', 'source-thread-detail',
      traced ? '来源 ' + codes[index] : '从哪来'))
    messages.append(message)
    if (!traced) continue

    discovered.add(index)
    message.dataset.source = String(index)
    const path = svg('path', {
      d:threadPath(i, index), class:'source-thread-path',
      'data-message':String(i), 'data-source':String(index),
      'vector-effect':'non-scaling-stroke'
    })
    path.toggleAttribute('data-active', source === index)
    path.setAttribute('pathLength', '100')
    scene.append(path)
  }

  if (!discovered.size) {
    sources.append(el('p', 'source-thread-empty', '点一条消息，看看最早是谁发的'))
  }
  for (const index of discovered) {
    const title = titles[index]
    const control = button('', () => onSource(index), 'source-thread-source')
    control.dataset.source = String(index)
    control.dataset.focus = 'source-evidence-' + index
    control.style.gridColumn = String(index + 1)
    control.setAttribute('aria-pressed', String(source === index))
    control.setAttribute('aria-label', '查看来源 ' + (index + 1) + '，' + title)
    control.append(el('span', 'source-thread-code', codes[index]), el('strong', '', title))
    sources.append(control)
  }

  map.append(scene, messages, sources)
  node.append(map)
  return node
}
