import {button,el,keepInView} from './dom.js'

/** @typedef {import('./trial-frame.js').TrialContext} TrialContext */
const numbers = new Intl.NumberFormat('zh-CN',{maximumFractionDigits:2})

/** @param {number} n */
export const fmt = n => numbers.format(n)

/** @param {number} n */
export const signed = n => n>0 ? '+'+fmt(n) : n<0 ? '−'+fmt(-n) : '0'

/** @param {string} value */
export const numericText = value => value.normalize('NFKC').trim().replace(/,/g,'').replace(/−/g,'-')

/** @param {string} label */
export function panel(label) {
  const root = el('section','s5d')
  root.setAttribute('aria-label',label)
  root.append(el('p','s5d-caption','模拟数据'))
  return root
}

/** @param {string} key @param {string} label @param {()=>void} run @param {boolean} [primary] */
export function action(key,label,run,primary=false) {
  const control = button(label,run,primary ? 'button-primary' : 'button-secondary')
  control.dataset.s5dAction = key
  return control
}

/** @param {...HTMLElement} children */
export function actions(...children) {
  const bar = el('div','s5d-actions')
  bar.append(...children)
  return bar
}

/** @param {string} heading @param {string} [note] */
export function view(heading,note='') {
  const body = el('div','s5d-view')
  body.append(el('h3','s5d-title',heading))
  if (note) body.append(el('p','s5d-lead',note))
  return body
}

/** @param {HTMLElement} host @param {HTMLElement} body */
export function swap(host,body) {
  host.replaceChildren(body)
  const heading = body.querySelector('h3')
  if (!heading) return
  heading.tabIndex = -1
  heading.focus({preventScroll:true})
  keepInView(heading)
}

/** @param {string} text @param {boolean} [bad] */
export function message(text,bad=false) {
  const line = el('p',bad ? 's5d-message s5d-error feedback hexa hexa-no' : 's5d-message',text)
  line.setAttribute('role',bad ? 'alert' : 'status')
  if (!text) line.hidden = true
  return line
}

/** @param {string} name @param {string} value @param {string} [style] */
export function fact(name,value,style='') {
  const line = el('div','s5d-fact')
  line.append(el('dt','',name),el('dd',style,value))
  return line
}

/** @param {...HTMLElement} rows */
export function facts(...rows) {
  const list = el('dl','s5d-facts')
  list.append(...rows)
  return list
}

/** @param {string} label @param {HTMLElement} control */
export function field(label,control) {
  const root = el('label','s5d-field')
  root.append(el('span','',label),control)
  return root
}

/** @param {string} key @param {string} value @param {(value:string)=>void} onInput @param {boolean} [numeric] */
export function input(key,value,onInput,numeric=false) {
  const control = el('input')
  control.dataset.s5dField = key
  control.value = value
  if (numeric) control.inputMode = 'decimal'
  control.addEventListener('input',()=>onInput(control.value))
  return control
}

/** @param {TrialContext} ctx */
export function finish(ctx) {
  ctx.state.practiced = true
  ctx.save()
  ctx.redraw()
  queueMicrotask(()=>{
    const next = document.querySelector('.s5-next .button-primary')
    if (next instanceof HTMLElement) {
      next.focus({preventScroll:true})
      keepInView(next)
    }
  })
}
