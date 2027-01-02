import {el,button,link,keepInView} from './dom.js'
import {tint,verdict} from './alert.js'
import {radioOptions,numericInput} from './widgets.js'

/**
 * @typedef {import('./trial-frame.js').TrialContext} TrialContext
 * @typedef {{label:string,unit:string,value:number,error:string}} NumberField
 * @typedef {{part:number,prompt:string,hint?:string,options?:string[],answer?:number,
 * feedback?:string[],fields?:NumberField[],why:string,checks?:string[]}} Question
 * @typedef {{ok?:boolean,choice?:number,draftChoice?:number,marks?:boolean[],draft?:(number|null)[],revealed?:boolean,checks?:boolean[]}} Attempt
 * @typedef {{original?:Attempt,retry?:Attempt}} ExamItem
 * @typedef {{current:number,items:ExamItem[]}} ExamState
 * @typedef {(ok:boolean)=>void} Grade
 */

let formNumber = 0

/**
 * @param {Question} q
 * @param {Attempt} record
 * @param {{guess?:boolean,saveDraft?:boolean,lockWrong?:boolean,save:()=>void,onGrade:Grade}} setup
 */
function renderQuestion(q,record,{guess=false,saveDraft=false,lockWrong=false,save,onGrade}) {
  const form = el('form','trial-question')
  const status = el('div','trial-question-feedback')
  status.setAttribute('role','status')
  status.setAttribute('aria-atomic','true')
  status.tabIndex = -1
  const actions = el('div','actions')
  const submit = el('button','button-secondary',q.checks ? '确认自评' : '核对答案')
  submit.type = 'submit'
  const name = 'trial-question-'+ ++formNumber
  const locked = () => (!guess && record.ok === true) || (lockWrong && record.ok === false)
  const options = q.options ? radioOptions(name,
    q.options.map((label,index)=>({label,value:String(index)})),{
      label:q.prompt,
      value:record.draftChoice === undefined && record.choice === undefined ? undefined : String(record.draftChoice ?? record.choice),
      onChange(value) {
        if (guess) gradeChoice(Number(value))
        else if (!locked()) {
          record.draftChoice = Number(value)
          if (record.ok === false) {
            status.replaceChildren()
            tint(options,null)
          }
          save()
        }
      }
    }) : null
  if (!options) form.append(el('p','trial-question-prompt',q.prompt))
  if (q.hint) form.append(el('p','note',q.hint))
  if (options) form.append(options)

  const fields = (q.fields ?? []).map(({label,unit,value},index)=>{
    const field = numericInput(label,unit,name+'-'+index)
    const {input,node} = field
    input.type = 'number'
    input.min = '-100000000'
    input.max = '100000000'
    input.step = '0.01'
    input.setAttribute('aria-label',unit ? label+'（'+unit+'）' : label)
    const draft = saveDraft ? record.draft?.[index] : null
    input.value = String((record.marks?.[index] ? value : draft) ?? '')
    input.addEventListener('input',()=>{
      tint(node,null)
      input.removeAttribute('aria-invalid')
      if (saveDraft) {
        const draft = record.draft ??= []
        draft[index] = input.value && input.validity.valid ? input.valueAsNumber : null
        save()
      }
    })
    form.append(node)
    return field
  })

  const checkRows = el('fieldset','widget-options trial-question-checks')
  /** @type {HTMLInputElement[]} */
  const checked = []
  if (q.checks) {
    checkRows.append(el('legend','widget-options-legend','对照自己的纸上答案'))
    q.checks.forEach((criterion,index)=>{
      const row = el('label','widget-option')
      const input = el('input','widget-option-input')
      input.type = 'checkbox'
      input.checked = record.checks?.[index] === true
      input.addEventListener('change',()=>{
        const checks = record.checks ??= []
        checks[index] = input.checked
        save()
      })
      row.append(input,el('span','widget-option-text',criterion))
      checkRows.append(row)
      checked.push(input)
    })
    const reveal = button('看自评标准',()=>{
      record.revealed = true
      form.replaceChild(checkRows,reveal)
      submit.hidden = false
      checked[0]?.focus()
      save()
    })
    form.append(record.revealed ? checkRows : reveal)
  }

  form.onsubmit = event=>{
    event.preventDefault()
    if (locked()) return
    if (options) {
      const pick = new FormData(form).get(name)
      if (pick === null) return missing('请先选一个答案。')
      gradeChoice(Number(pick))
      return
    }
    if (q.checks) {
      if (!record.revealed) return
      finish(checked.every(input=>input.checked))
      return
    }
    if (fields.some(({input},index)=>!record.marks?.[index] && !Number.isFinite(input.valueAsNumber))) {
      return missing('请先把还没核对的格填完整。')
    }
    record.marks = q.fields.map((field,index)=>
      record.marks?.[index] === true || Math.abs(fields[index].input.valueAsNumber - field.value) < 1e-8
    )
    finish(record.marks.every(Boolean))
  }

  if (!guess) {
    actions.append(submit)
    form.append(actions)
  }
  form.append(status)
  show(false)
  return form

  /** @param {string} message */
  function missing(message) {
    status.textContent = message
    keepInView(status)
  }

  /** @param {number} index */
  function gradeChoice(index) {
    record.choice = index
    delete record.draftChoice
    finish(index === q.answer)
  }

  /** @param {boolean} ok */
  function finish(ok) {
    record.ok = ok
    show(true)
    if (locked()) status.focus({preventScroll:true})
    onGrade(ok)
    save()
    keepInView(status)
  }

  /** @param {boolean} fresh */
  function show(fresh) {
    const done = locked()
    submit.hidden = done || (q.checks != null && !record.revealed)
    if (options) {
      options.disabled = done
      tint(options,record.draftChoice === undefined ? record.ok ?? null : null)
    }
    fields.forEach(({node,input},index)=>{
      const mark = record.marks?.[index]
      input.readOnly = done || mark === true
      if (input.readOnly && !input.value) input.placeholder = mark ? '已答对' : '待补考'
      if (mark === false) input.setAttribute('aria-invalid','true')
      else input.removeAttribute('aria-invalid')
      tint(node,mark ?? null)
    })
    checked.forEach(input=>{
      input.disabled = done
      if (record.ok === true) input.checked = true
    })
    if (record.ok === undefined || record.draftChoice !== undefined) return
    const message = el('span','answer-mark',record.ok ? '答对了' : q.checks ? '还有要求未满足' : '再核对一下')
    verdict(message,record.ok,fresh)
    status.replaceChildren(message)

    if (record.ok) {
      status.append(el('p','',q.why))
    } else if (q.fields) {
      const errors = el('ul')
      q.fields.forEach(({label,error},index)=>{
        if (!record.marks?.[index]) errors.append(el('li','',label+' · '+error))
      })
      status.append(errors)
    } else {
      const explanation = (record.choice === undefined ? undefined : q.feedback?.[record.choice]) ??
        (q.checks ? '回看没勾上的要求，补到纸上再作答。' : '对照题给的条件，再做一次判断。')
      status.append(el('p','',explanation))
    }
  }
}

/** @param {TrialContext} ctx @param {string} key @param {Question} q @param {Grade} complete */
export function question(ctx,key,q,complete) {
  const record = ctx.state[key] ??= {}
  return renderQuestion(q,record,{
    guess:key.startsWith('guess'),
    saveDraft:ctx.id === 'S3',
    save:()=>{ctx.save()},
    onGrade:complete
  })
}

/** @param {TrialContext} ctx @param {Question[][]} questions @param {Grade} complete */
export function exam(ctx,questions,complete) {
  const existing = ctx.state.exam
  /** @type {ExamState} */
  const state = ctx.state.exam = Array.isArray(existing) ? {current:0,items:existing} : existing ?? {current:0,items:[]}
  let current = Number.isInteger(state.current) && state.current >= 0 && state.current < questions.length ? state.current : 0
  const root = el('div','trial-question-exam')
  const summary = el('p','note')
  summary.setAttribute('role','status')
  const nav = el('nav','trial-question-nav')
  nav.setAttribute('aria-label','小考题目')
  const selectors = questions.map((_,index)=>button(String(index+1),()=>open(index),'button-secondary'))
  nav.append(...selectors)
  const section = el('section','trial-question-item')
  const title = el('h3')
  title.tabIndex = -1
  const entry = el('div')
  const controls = el('div','actions')
  section.append(title,entry,controls)
  root.append(summary,nav,section)

  /** @param {number} index */
  function passed(index) {
    const item = state.items[index]
    return item?.original?.ok === true || item?.retry?.ok === true
  }

  /** @param {number} index */
  function open(index) {
    current = index
    state.current = current
    ctx.save()
    show()
    title.focus({preventScroll:true})
    keepInView(title)
  }

  function report(fresh = false) {
    const count = questions.filter((_,index)=>passed(index)).length
    summary.textContent = '已通过 '+count+' / '+questions.length+' 题。答对的保留，答错的可换题补考。'
    selectors.forEach((control,index)=>{
      const ok = passed(index)
      const missed = state.items[index]?.original?.ok === false
      control.textContent = String(index+1)+(ok ? ' 已过' : missed ? ' ·' : '')
      control.setAttribute('aria-label','第 '+(index+1)+' 题，'+(ok ? '已通过' : missed ? '待补考' : '未作答'))
      if (index === current) control.setAttribute('aria-current','step')
      else control.removeAttribute('aria-current')
      tint(control,ok ? true : missed ? false : null)
    })
    if (fresh) complete(count === questions.length)
  }

  function show() {
    if (!questions.length) return
    const [original,retry] = questions[current]
    const item = state.items[current] ??= {}
    const first = item.original ??= {}
    const isRetry = item.retry != null
    title.textContent = '第 '+(current+1)+' 题'+(isRetry ? ' · 补考' : '')
    const parts = ctx.id === 'S3' && current === 5 ? [...new Set([original.part,5])] : [original.part]
    const review = parts.map(part=>link('trial/'+ctx.id+'/'+part,'回看第 '+part+' 节','text-link'))
    const second = button('换一道题补考',()=>{
      item.retry = {}
      ctx.save()
      show()
      title.focus({preventScroll:true})
    })
    const next = button('下一题',()=>{
      const remaining = questions.map((_,index)=>index).filter(index=>index!==current && !passed(index))
      const index = remaining.find(index=>index>current) ?? remaining[0] ?? (current+1)%questions.length
      open(index)
    },'button-primary')
    const attempt = isRetry ? item.retry : first
    function updateActions() {
      second.hidden = isRetry || first.ok !== false
      review.forEach(control=>{control.hidden = attempt.ok === undefined})
      next.hidden = attempt.ok === undefined || !questions.some((_,index)=>index !== current && !passed(index))
    }
    controls.replaceChildren(...review,second,next)
    entry.replaceChildren(renderQuestion(isRetry ? retry : original,attempt,{
      lockWrong:!isRetry,
      saveDraft:ctx.id === 'S3',
      save:()=>{ctx.save()},
      onGrade() {
        updateActions()
        report(true)
      }
    }))
    updateActions()
    report()
  }

  show()
  return root
}
