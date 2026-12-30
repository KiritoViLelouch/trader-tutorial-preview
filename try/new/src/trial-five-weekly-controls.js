import {button, el, jump, keepInView} from './dom.js'
import {money} from './numbers.js'

/** @typedef {Record<string, any>} Draft */
/** @typedef {[string,string]} Option */

export const actions = {buy:'买', sell:'卖', hold:'持有', wait:'等'}

export function dated(date) {
  return date || '待确认'
}

export function errorText(error) {
  return error instanceof Error ? error.message : String(error)
}

export function amount(cents, unit, signed = false) {
  return typeof cents==='number' ? money(cents/100,2,signed)+' '+unit : '待核'
}

/** @param {string} label @param {()=>void} fn */
export function go(label, fn) {
  return button(label,fn,'button-primary')
}

/** @param {string} title @param {...Node} children */
export function fold(title, ...children) {
  const node = el('details','s5w-fold')
  node.append(el('summary','',title),...children)
  return node
}

/** @param {[string,string][]} rows */
export function facts(rows) {
  const node = el('dl','s5w-facts')
  for (const [label,value] of rows) {
    const row = el('div')
    row.append(el('dt','',label),el('dd','',value))
    node.append(row)
  }
  return node
}

/**
 * 每个字段就地更新本机草稿。重新切页由调用方决定。
 * @param {()=>void} write
 */
export function fields(write) {
  /**
   * @param {Draft} data @param {string} key @param {string} title
   * @param {'text'|'number'|'integer'|'date'|'textarea'} [kind]
   * @param {string} [hint]
   */
  function field(data,key,title,kind='text',hint='') {
    const label = el('label','s5w-field')
    const input = kind==='textarea' ? el('textarea') : el('input')
    label.append(el('span','',title),input)
    if (input instanceof HTMLInputElement) {
      input.type = kind==='date' ? 'date' : 'text'
      if (kind==='number' || kind==='integer') input.inputMode = kind==='number'?'decimal':'numeric'
    } else input.rows = 2
    input.autocomplete = 'off'
    input.name = key
    input.value = data[key] ?? ''
    if (hint) label.append(el('small','',hint))
    input.addEventListener('input',()=>{
      data[key] = input.value
      write()
    })
    return label
  }
  /**
   * @param {Draft} data @param {string} key @param {string} title
   * @param {Option[]} options @param {()=>void} [change]
   */
  function choose(data,key,title,options,change) {
    const label = el('label','s5w-field')
    const select = el('select')
    select.name = key
    select.append(el('option','','请选择'))
    select.options[0].value = ''
    for (const [value,name] of options) {
      const option = el('option','',name)
      option.value = value
      select.append(option)
    }
    select.value = data[key] ?? ''
    label.append(el('span','',title),select)
    select.addEventListener('change',()=>{
      data[key] = select.value
      write()
      change?.()
    })
    return label
  }
  /** @param {Draft} data @param {string} key @param {string} label @param {()=>void} [change] */
  function check(data,key,label,change) {
    const node = el('label','s5w-check')
    const input = el('input')
    input.type = 'checkbox'
    input.name = key
    input.checked = !!data[key]
    node.append(input,el('span','',label))
    input.addEventListener('change',()=>{
      data[key] = input.checked
      write()
      change?.()
    })
    return node
  }
  /** @param {Draft} data @param {string} key @param {string} label @param {string[]} options */
  function sentence(data,key,label,options) {
    const wrap = el('div','s5w-grid')
    const suggestions = choose({},key,label+'（选一句也可以）',options.map(value=>[value,value]))
    const writing = field(data,key,label,'textarea')
    const input = writing.querySelector('textarea')
    const select = suggestions.querySelector('select')
    select.options[0].textContent = '选一句，或在下面自己写'
    select.addEventListener('change',()=>{
      if (!select.value) return
      input.value = select.value
      data[key] = input.value
      write()
    })
    wrap.append(suggestions,writing)
    return wrap
  }
  return {field,choose,check,sentence}
}

export function grid(...children) {
  const node = el('div','s5w-grid s5w-pair')
  node.append(...children)
  return node
}

export function message() {
  const node = el('p','s5w-error feedback hexa hexa-no')
  node.setAttribute('role','alert')
  return {
    node,
    set(text) {
      node.textContent = text
      if (text) keepInView(node)
    }
  }
}

export function heading(title,body = '') {
  const node = el('div','s5w-heading')
  node.append(el('h3','',title))
  if (body) node.append(el('p','',body))
  return node
}

/** @param {HTMLElement} sheet */
export function focusSheet(sheet) {
  const title = sheet.querySelector('h3')
  if (title instanceof HTMLElement) jump(title)
}

export function download(content, name) {
  const url = URL.createObjectURL(new Blob([content],{type:'application/json;charset=utf-8'}))
  const anchor = el('a')
  anchor.href = url
  anchor.download = name
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(()=>URL.revokeObjectURL(url),1000)
}
