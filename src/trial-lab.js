import {button, el, keepInView} from './dom.js'
import {verdict, tint} from './alert.js'

/** @typedef {import('./trial-frame.js').TrialContext} Context */

export const format = (value, precision = 2) => value == null ? '缺证' : new Intl.NumberFormat('zh-CN',{
  maximumFractionDigits: precision
}).format(value)
export const signed = (value, precision = 2) => value > 0 ? '+' + format(value, precision) : format(value, precision).replace('-', '−')
export const numeric = (value) => {
  const text = String(value ?? '').trim().replace(/[＋]/g, '+').replace(/[−－]/g, '-').replace(/，/g, ',')
  if (!/^[+-]?(?:(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d*)?|\.\d+)$/.test(text)) return NaN
  const parsed = Number(text.replaceAll(',', ''))
  return Number.isFinite(parsed) ? parsed : NaN
}

export function heading(text) {
  const title = el('h3','tl-heading',text)
  title.tabIndex = -1
  return title
}

export function toggle(label, selected, run) {
  const control = button(label, run, 'button-secondary tl-choice')
  control.setAttribute('aria-pressed', String(selected))
  return control
}

export function group(label, controls) {
  const line = el('div','tl-actions')
  line.setAttribute('role','group')
  line.setAttribute('aria-label',label)
  line.append(...controls)
  return line
}

export function hint(title, ...contents) {
  const note = el('details','tl-detail')
  note.append(el('summary','',title),...contents.map(content => typeof content === 'string' ? el('p','',content) : content))
  return note
}

export function external(url, title) {
  const link = el('a','text-link',title)
  link.href = url
  link.target = '_blank'
  link.rel = 'noopener noreferrer'
  return link
}

export function live(text = '') {
  const line = el('p','tl-feedback',text)
  line.setAttribute('role','status')
  return line
}

export function respond(line, text, ok = null, fresh = true) {
  line.textContent = text
  verdict(line, ok, fresh)
  if (fresh) keepInView(line)
}

/** @param {Context} ctx @param {(model:ReturnType<typeof labView>)=>void} render */
export function labView(ctx, render) {
  const state = ctx.state.lab ??= {}
  const node = el('div','trial-lab')
  const body = el('div','tl-body')
  const notice = live()
  notice.classList.add('tl-storage')
  node.append(body,notice)

  function save() {
    const failed = ctx.save() === false
    notice.textContent = failed ? '浏览器暂时存不了，这次打开仍可继续。离开前可复制你写下的文字。' : ''
    return !failed
  }

  function paint(focus = false) {
    body.replaceChildren()
    render(model)
    if (focus) {
      const title = body.querySelector('.tl-heading')
      if (title instanceof HTMLElement) {
        title.focus({preventScroll:true})
        keepInView(title)
      }
    }
  }

  function change(values, focus = true) {
    Object.assign(state, values)
    save()
    paint(focus)
  }

  function done() {
    const already = ctx.state.labDone
    ctx.state.labDone = true
    if (ctx.id==='S2') {
      ctx.state.inspect = false
      ctx.state.stage = ctx.state.done ? 'summary' : 'lab'
    }
    save()
    if (!already || ctx.id==='S2') ctx.redraw()
    else paint(true)
  }

  const model = {node,body,state,save,paint,change,done}
  return model
}

/** @param {{multiline?:boolean,type?:string,number?:boolean,placeholder?:string,maxLength?:number}} [options] */
export function field(label, value, onInput, options = {}) {
  const frame = el('label','tl-field')
  const caption = el('span','',label)
  const input = options.multiline ? el('textarea') : el('input')
  if (input instanceof HTMLInputElement) {
    input.type = options.type ?? 'text'
    if (options.number) input.inputMode = 'decimal'
  } else input.rows = 3
  input.value = value ?? ''
  if (options.placeholder) input.placeholder = options.placeholder
  if (options.maxLength) input.maxLength = options.maxLength
  input.addEventListener('input',() => {
    onInput(input.value)
    tint(input, null)
    input.removeAttribute('aria-invalid')
  })
  frame.append(caption,input)
  return {frame,input}
}

/** @param {{key:string,label:string,value:number,why?:string,signed?:boolean}[]} specs */
export function numbers(model, description, specs, onPass) {
  const form = el('form','tl-number-form')
  const inputs = el('div','tl-fields')
  const line = live()
  const readings = model.state.readings ??= {}
  const errors = model.state.errors ??= {}
  const correct = model.state.correct ??= {}
  const fields = specs.map(({key,label,signed}) => {
    const {frame,input} = field(label,readings[key],value => {
      readings[key] = value
      delete errors[key]
      if (!specs.some(item=>errors[item.key])) respond(line, '', null, false)
      model.save()
    }, {number:true})
    input.readOnly = Boolean(correct[key])
    input.dataset.field = key
    if (errors[key]) input.setAttribute('aria-invalid','true')
    tint(input, correct[key] ? true : errors[key] ? false : null)
    if (signed && !correct[key]) {
      const row = el('div','tl-signed-row')
      const flip = button('＋/−',() => {
        const value = input.value.trim()
        input.value = /^[−－-]/.test(value) ? value.slice(1) : '−' + value.replace(/^[＋+]/,'')
        input.dispatchEvent(new Event('input',{bubbles:true}))
      },'button-secondary')
      flip.setAttribute('aria-label','切换「'+label+'」的正负号')
      // 正负号在标签旁，避免一个 label 里嵌两个可点控件。
      row.append(frame,flip)
      inputs.append(row)
    } else inputs.append(frame)
    return input
  })
  form.append(description,inputs)
  const complete = specs.every(({key}) => correct[key])
  if (!complete) {
    const submit = el('button','button-primary','核对')
    submit.type = 'submit'
    form.append(submit)
  }
  form.append(line)
  const issues = ()=>specs.map(({key})=>errors[key]).filter(Boolean).join(' ')
  if (!complete && issues()) respond(line, issues(), false, false)

  form.addEventListener('submit', event => {
    event.preventDefault()
    for (const [index,{key,value,why}] of specs.entries()) {
      if (correct[key]) continue
      const last = numeric(readings[key])
      if (Number.isFinite(last) && Math.abs(last-value) < 1e-7) {
        correct[key] = true
        fields[index].readOnly = true
        fields[index].closest('.tl-signed-row')?.querySelector('button')?.remove()
        tint(fields[index], true)
      } else {
        errors[key] = why ?? '数值对不上。检查题边的单位和取整方式。'
        fields[index].setAttribute('aria-invalid','true')
        tint(fields[index], false)
      }
    }
    model.save()
    if (specs.every(({key}) => correct[key])) onPass()
    else respond(line,issues(),false)
  })
  return form
}

export function result(label, value, explanation = '') {
  const box = el('div','tl-result')
  if (/^\+\d/.test(value)) box.classList.add('tl-gain')
  if (/^[−-]\d/.test(value)) box.classList.add('tl-loss')
  box.append(el('span','tl-label',label),el('strong','tl-value u',value))
  if (explanation) box.append(el('p','',explanation))
  return box
}

export function footer(...controls) {
  const line = el('div','tl-footer')
  line.append(...controls)
  return line
}
