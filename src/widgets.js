import {button, el} from './dom.js'

/** @typedef {'gain' | 'loss' | ''} Tone */
/** @typedef {{unit?:string, signed?:boolean, digits?:number}} NumberOptions */
/** @typedef {{label:string, value:string, detail?:string, total?:boolean, tone?:Tone}} LedgerRow */
/** @typedef {{label:string, min:number, max:number, step:number, value:number, ticks?:number[], format?:(value:number)=>string, stepper?:boolean, showValue?:boolean, onInput?:(value:number)=>void}} RangeOptions */
/** @typedef {{value?:string, label?:string, letters?:boolean, onChange?:(value:string)=>void}} RadioOptions */

const numberFormats = Array.from({length: 5}, (_, digits) =>
  new Intl.NumberFormat('en-US', {minimumFractionDigits: digits, maximumFractionDigits: digits}))

/** @returns {Tone} */
export function tone(value) {
  return value > 0 ? 'gain' : value < 0 ? 'loss' : ''
}

export function money(value, digits = 2, signed = false) {
  const format = numberFormats[digits] ?? new Intl.NumberFormat('en-US', {
    minimumFractionDigits: digits, maximumFractionDigits: digits
  })
  const magnitude = format.format(Math.abs(value))
  const sign = Number(magnitude.replaceAll(',', '')) === 0 ? '' :
    value < 0 ? '−' : signed ? '+' : ''
  return sign + magnitude
}

/** @param {HTMLSpanElement} node @param {number} value @param {NumberOptions} [options] */
export function setNumber(node, value, {unit = '', signed = false, digits = 2} = {}) {
  const [whole, decimal] = money(value, digits, signed).split('.')
  node.dataset.tone = signed ? tone(value) : ''
  node.replaceChildren(document.createTextNode(whole))
  if (decimal !== undefined) node.append(el('span', 'widget-large-fraction', '.' + decimal))
  if (unit) node.append(el('span', 'widget-large-unit', ' ' + unit))
}

/** @param {number} value @param {NumberOptions} [options] */
export function largeNumber(value, options = {}) {
  const node = el('span', 'widget-large')
  setNumber(node, value, options)
  return node
}

/** @param {RangeOptions} options */
export function range({
  label, min, max, step, value, ticks = [], format = String,
  stepper = false, showValue = true, onInput
}) {
  const node = el('div', 'widget-range')
  const row = el('div', 'widget-range-row')
  const field = el('div', 'widget-range-field')
  const track = el('span', 'widget-range-track')
  const input = el('input', 'widget-range-input')
  const reading = el('span', 'widget-range-reading')
  input.type = 'range'
  input.min = String(min)
  input.max = String(max)
  input.step = String(step)
  input.setAttribute('aria-label', label)
  track.setAttribute('aria-hidden', 'true')
  field.append(track, input)

  if (showValue) {
    const head = el('div', 'widget-range-head')
    head.append(el('span', 'widget-range-label', label), reading)
    node.append(head)
  }
  const minus = stepper ? stepButton('−', '降低' + label, -step) : null
  const plus = stepper ? stepButton('+', '提高' + label, step) : null
  if (minus) row.append(minus)
  row.append(field)
  if (plus) row.append(plus)
  node.append(row)

  if (ticks.length) {
    const axis = el('div', 'widget-range-ticks')
    if (stepper) axis.classList.add('widget-range-ticks-stepped')
    axis.setAttribute('aria-hidden', 'true')
    const inner = el('div', 'widget-range-ticks-inner')
    for (const tick of ticks) {
      const mark = el('span', '', money(tick, Number.isInteger(tick) ? 0 : 2))
      mark.style.insetInlineStart = fraction(tick) * 100 + '%'
      inner.append(mark)
    }
    axis.append(inner)
    node.append(axis)
  }

  function fraction(next) {
    return max > min ? (next - min) / (max - min) : 0
  }

  function set(next) {
    input.value = String(Number.isFinite(next) ? next : min)
    const current = input.valueAsNumber
    node.style.setProperty('--range-position', String(fraction(current)))
    reading.textContent = format(current)
    input.setAttribute('aria-valuetext', format(current))
    if (minus) minus.setAttribute('aria-disabled', String(current <= min))
    if (plus) plus.setAttribute('aria-disabled', String(current >= max))
    return current
  }

  function stepButton(text, name, change) {
    const control = button(text, () => {
      const prior = input.valueAsNumber
      const current = set(prior + change)
      if (current !== prior) onInput?.(current)
    }, 'widget-step')
    control.setAttribute('aria-label', name)
    return control
  }

  input.addEventListener('input', () => {
    const current = set(input.valueAsNumber)
    onInput?.(current)
  })
  set(value)
  return {node, input, set}
}

/** @param {string} title @param {string} [note] */
export function ledger(title, note = '') {
  const node = el('section', 'widget-ledger')
  const head = el('header', 'widget-ledger-head')
  const titleNode = el('strong', '', title)
  const noteNode = el('span', 'widget-note', note)
  const body = el('dl', 'widget-ledger-body')
  node.setAttribute('aria-label', title)
  head.append(titleNode, noteNode)
  node.append(head, body)
  /** @param {LedgerRow[]} rows */
  function update(rows) {
    body.replaceChildren(...rows.map(({label, value, detail, total, tone: direction}) => {
      const row = el('div', 'widget-ledger-row' + (total ? ' widget-ledger-total' : ''))
      const name = el('dt', '', label)
      const result = el('dd', '', value || '–')
      if (detail) name.append(el('small', 'widget-note', detail))
      if (direction) result.dataset.tone = direction
      row.append(name, result)
      return row
    }))
  }
  return {node, body, update}
}

/**
 * @param {string} name
 * @param {(string | {value:string, label:string})[]} choices
 * @param {RadioOptions} [options]
 */
export function radioOptions(name, choices, {value, label, letters = true, onChange} = {}) {
  const node = el('fieldset', 'widget-options')
  if (label) node.append(el('legend', 'widget-options-legend', label))
  choices.forEach((choice, index) => {
    const option = typeof choice === 'string' ? {value: choice, label: choice} : choice
    const row = el('label', 'widget-option')
    const input = el('input', 'widget-option-input')
    input.type = 'radio'
    input.name = name
    input.value = option.value
    input.checked = value === option.value
    input.addEventListener('change', () => {
      if (input.checked) onChange?.(input.value)
    })
    row.append(input)
    if (letters) row.append(el('span', 'widget-option-letter', String.fromCharCode(65 + index)))
    row.append(el('span', 'widget-option-text', option.label))
    node.append(row)
  })
  return node
}

/** 有些手机的数字键盘不带减号。输入和切换符号共用同一次保存。 */
export function signedEntry(node,input) {
  const sign = button('±', () => {
    const n = input.value.trim()
    input.value = /^[-−]/.test(n) ? n.slice(1) : '-' + n.replace(/^\+/,'')
    input.dispatchEvent(new Event('input',{bubbles:true}))
    input.focus()
  },'change-sign')
  sign.setAttribute('aria-label','切换正负号')
  const group = el('div','signed-entry')
  group.append(sign,node)
  return group
}

export function numericInput(label, unit = '', name = '') {
  const node = el('label', 'widget-number-field')
  const input = el('input', 'widget-number-input')
  input.type = 'text'
  input.inputMode = 'decimal'
  input.autocomplete = 'off'
  input.name = name
  node.append(el('span', 'widget-field-label', label), input)
  if (unit) node.append(el('span', 'widget-number-unit', unit))
  return {node, input}
}

export function textInput(label, name = '') {
  const node = el('label', 'widget-text-field')
  const input = el('textarea', 'widget-text-input')
  input.name = name
  node.append(el('span', 'widget-field-label', label), input)
  return {node, input}
}

/**
 * @template {keyof SVGElementTagNameMap} K
 * @param {K} tag
 * @param {Record<string,string|number>} [attrs]
 * @param {string} [label]
 * @returns {SVGElementTagNameMap[K]}
 */
export function svg(tag, attrs = {}, label = '') {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag)
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value))
  if (label) node.textContent = label
  return node
}

/** @param {string} label @param {string} [className] */
export function chart(label, className = '') {
  return svg('svg', {
    class: ('widget-chart ' + className).trim(), role: 'img',
    'aria-label': label, focusable: 'false'
  })
}

/** @param {number} value */
export function priceTag(value) {
  const node = el('span', 'widget-price-tag', money(value))
  node.setAttribute('aria-hidden', 'true')
  return node
}
