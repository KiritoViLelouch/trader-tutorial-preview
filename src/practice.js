import {button, el, keepInView} from './dom.js'
import {largeNumber, ledger, money, radioOptions, range, setNumber} from './widgets.js'

/** @typedef {{label:string, value:number, text:string, tone?:string}} Bar */
/** @typedef {{kind:'shares'|'bars'|'compare', total?:number, count?:number, bars?:Bar[]}} Visual */
/** @typedef {{label:string,value:string,detail?:string,total?:boolean,tone?:string}} ResultRow */
/** @typedef {{heading:string, value:number, unit:string, digits?:number, signed?:boolean, detail:string, rows:ResultRow[], visual?:Visual}} Result */
/** @typedef {{label:string, unit:string, min:number, max:number, step:number, start:number, choices?:string[], ticks?:number[], evaluate:(value:number)=>Result}} PracticeSpec */

let nextGroup = 0

/** @param {string} [value] @returns {import('./widgets.js').Tone} */
function direction(value) {
  return value === 'gain' || value === 'loss' ? value : ''
}

/** @param {Visual} visual */
function picture({kind, total = 100, count = 0, bars = []}) {
  if (kind === 'shares') {
    const sheet = el('div', 'practice-share-sheet')
    sheet.setAttribute('role', 'img')
    sheet.setAttribute('aria-label', '每格 100 元，共 ' + total + ' 格。其中 ' + count + ' 格买了股票，剩下的是现金。')
    for (let index = 0; index < total; index++) {
      sheet.append(el('span', index < count ? 'practice-share-owned' : ''))
    }
    return sheet
  }
  if (kind === 'compare') {
    const comparison = el('dl', 'practice-compare')
    for (const item of bars) {
      const column = el('div')
      const reading = el('dd', '', item.text)
      reading.dataset.tone = direction(item.tone)
      column.append(el('dt', '', item.label), reading)
      comparison.append(column)
    }
    return comparison
  }
  const chartNode = el('div', 'practice-bars')
  const max = Math.max(1, ...bars.map(item => Math.abs(item.value)))
  for (const item of bars) {
    const row = el('div')
    const labels = el('div', 'widget-result-label')
    const reading = el('strong', '', item.text)
    reading.dataset.tone = direction(item.tone)
    const track = el('span', 'practice-bar-track')
    const fill = el('span', 'practice-bar-value')
    fill.dataset.tone = direction(item.tone)
    fill.style.setProperty('--practice-bar-width', Math.abs(item.value) / max * 100 + '%')
    track.setAttribute('aria-hidden', 'true')
    labels.append(el('span', 'widget-label', item.label), reading)
    track.append(fill)
    row.append(labels, track)
    chartNode.append(row)
  }
  return chartNode
}

/**
 * @param {PracticeSpec} spec
 * @param {{value?:number}} state
 * @param {()=>void} save
 */
export function practice(spec, state, save) {
  const outer = el('div', 'widget-split')
  const card = el('div', 'widget-card')
  const figure = el('div', 'widget-result-line')
  const heading = el('div', 'widget-label')
  const number = largeNumber(0)
  const visualization = el('div')
  const detail = el('p', 'practice-detail')
  const result = el('div')
  const side = ledger('这些数是怎么算出来的？')
  result.setAttribute('aria-live', 'polite')
  result.setAttribute('aria-atomic', 'true')
  figure.append(number)
  result.append(heading, figure)
  const {label, unit, min, max, step, start, choices, ticks} = spec
  const choiceValues = choices?.map((choice, index) => ({value: String(min + index * step), label: choice}))
  const controls = choiceValues
    ? radioOptions('practice-' + ++nextGroup, choiceValues, {
        label, letters: false, onChange: value => select(Number(value))
      })
    : null
  const slider = controls ? null : range({
    label, min, max, step, value: start, ticks, stepper: true,
    format: value => money(value, Number.isInteger(value) ? 0 : 2) + (unit ? ' ' + unit : ''),
    onInput: select
  })
  if (slider && unit === '股') {
    const [minus, plus] = slider.node.querySelectorAll('button')
    minus.setAttribute('aria-label','少算 1 股')
    plus.setAttribute('aria-label','多算 1 股')
  }
  const reset = button('换回一开始的数', () => select(start), 'practice-reset')
  card.append(visualization, result, controls ?? slider.node, detail, reset)
  // 拖动中不滚动课文。选定后把数值和紧邻控件的说明放进同一屏。
  function reveal() {
    keepInView(result)
    keepInView(detail)
  }
  card.addEventListener('change',reveal)
  card.addEventListener('click',event=>{
    if (event.target instanceof Element && event.target.closest('button')) reveal()
  })
  outer.append(card, side.node)

  function normalize(value) {
    if (slider) return slider.set(value)
    return choiceValues.some(item => Number(item.value) === value) ? value : start
  }

  function render(value) {
    const output = spec.evaluate(value)
    heading.textContent = output.heading
    setNumber(number, output.value, {unit: output.unit, digits: output.digits ?? 0, signed: output.signed})
    detail.textContent = output.detail
    visualization.replaceChildren(...(output.visual ? [picture(output.visual)] : []))
    side.update(output.rows.map(row => ({...row, tone: direction(row.tone)})))
    controls?.querySelectorAll('input').forEach(input => {
      input.checked = Number(input.value) === value
    })
    reset.setAttribute('aria-disabled', String(value === start))
  }

  function select(value) {
    const next = normalize(value)
    render(next)
    if (state.value !== next) {
      state.value = next
      save()
    }
  }

  render(normalize(Number.isFinite(state.value) ? state.value : start))
  return outer
}
