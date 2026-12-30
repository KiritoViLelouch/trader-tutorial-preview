import {button, el} from './dom.js'
import {money} from './numbers.js'
export {money}

/** @typedef {'gain' | 'loss' | ''} Tone */
/** @typedef {{unit?:string, signed?:boolean, digits?:number}} NumberOptions */
/** @typedef {{label:string, value:string, detail?:string, total?:boolean, tone?:Tone}} LedgerRow */
/** @typedef {{label:string, min:number, max:number, step:number, value:number, ticks?:number[], format?:(value:number)=>string, stepper?:boolean, showValue?:boolean, onInput?:(value:number)=>void}} RangeOptions */
/** @typedef {{value?:string, label?:string, letters?:boolean, onChange?:(value:string)=>void}} RadioOptions */

/** @returns {Tone} */
export function tone(value) {
  return value > 0 ? 'gain' : value < 0 ? 'loss' : ''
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
  if (stepper) {
    row.setAttribute('role','group')
    row.setAttribute('aria-label','调整'+label)
  }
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

let signId = 0

/** 手机小数键盘可能没有减号。只改符号，不把编辑中的小数转成数值。
 * @param {HTMLElement} node @param {HTMLInputElement} input */
export function signedEntry(node, input) {
  const group = el('div','signed-entry')
  const status = el('span','sr-only')
  status.id = 'sign-state-' + ++signId
  status.setAttribute('role','status')
  input.setAttribute('aria-describedby',status.id)
  const negative = () => /^\s*[-−－]/.test(input.value)
  const sign = button('', () => {
    const {value, selectionStart, selectionEnd, selectionDirection} = input
    const offset = value.length - value.trimStart().length
    const prefix = negative() ? '' : '−'
    input.value = value.slice(0,offset) + prefix + value.slice(offset).replace(/^[-−－+＋]/,'')
    const delta = input.value.length - value.length
    const move = pos => pos < offset ? pos : Math.max(offset,pos + delta)
    input.focus()
    input.setSelectionRange(move(selectionStart),move(selectionEnd),selectionDirection)
    input.dispatchEvent(new Event('input',{bubbles:true}))
  },'change-sign')
  // 触控或鼠标操作时让软键盘保持打开，键盘仍可 Tab 到原生按钮。
  sign.addEventListener('pointerdown',event => {
    if (document.activeElement === input) event.preventDefault()
  })
  function sync() {
    const minus = negative()
    sign.textContent = minus ? '去负号' : '加负号'
    sign.classList.toggle('has-minus',minus)
    const state = minus ? '已加负号' : '无负号'
    if (status.textContent !== state) status.textContent = state
  }
  input.addEventListener('input',sync)
  sync()
  group.append(node,sign,status)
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
