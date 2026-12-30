import {button, el, jump} from './dom.js'
import {ask} from './dialog.js'

/** @typedef {{prompt:string,labels:string[],units:string[],options?:string[]}} ExamQuestion */
/** @typedef {{start:number,end:number,n:number,field?:number,drafts:Record<number,string[]>,started?:boolean,version?:number|string}} ExamRun */

/** @param {import('./trial-frame.js').TrialContext} ctx @param {ExamRun} run */
function exportDraft(ctx, run) {
  const {start,end,n,field,drafts,version:paperVersion} = run
  const data = {format:'S6-本场草稿',version:1,market:ctx.market,paperVersion,start,end,n,field,drafts}
  const file = new Blob([JSON.stringify(data,null,2)],{type:'application/json'})
  const url = URL.createObjectURL(file)
  const link = el('a')
  link.href = url
  link.download = 'S6-'+ctx.market+'-'+start+'-'+end+'-草稿.json'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
}

/**
 * @param {import('./trial-frame.js').TrialContext} ctx
 * @param {ExamRun} run
 * @param {Record<number,ExamQuestion>} questions
 * @param {()=>void} submit
 */
export function exam(ctx, run, questions, submit) {
  const root = el('section','lesson six-paper')
  const first = run.start
  const last = run.end
  const single = first===last
  const scene = '第 '+Math.ceil(first/8)+' 场'
  const heading = el('h2','six-paper-heading',single?'换题重做':scene)
  const status = el('p','six-paper-status')
  status.setAttribute('role','status')
  const download = button('导出本场草稿',()=>exportDraft(ctx,run),'text-link')
  download.hidden = true
  const backup = el('div','six-paper-backup')
  backup.append(status,download)
  const rules = el('div','six-paper-rules')
  const currency = ctx.market==='A'
    ? 'A 股卷用人民币。除非题目另有说明，按沪深普通主板。'
    : '美股卷用美元和美东交易日。'
  rules.append(
    el('p','',currency+' 所有题均为模拟数据，各题相互独立。'),
    el('p','','除题中给出的条件外，没有其他费用、税、利息、交易、分红或拆股。'),
    el('p','','金额四舍五入到分，百分数保留到 0.01%，股数填整数。请保留正负号，零请填 0。')
  )
  /** @param {string} [message] */
  function persist(message) {
    const saved = ctx.save()
    download.hidden = saved
    const next = saved ? (message ?? '') : '本机保存失败。离开前可导出本场草稿。'
    if (status.textContent !== next) status.textContent = next
  }

  function emptyQuestions() {
    const missing = []
    for (let n=first; n<=last; n++) {
      const values = run.drafts[n] ?? []
      const count = questions[n].options ? 1 : questions[n].labels.length
      for (let i=0; i<count; i++) {
        if (values[i]?.trim()) continue
        missing.push(n)
        break
      }
    }
    return missing
  }

  function confirm() {
    const missing = emptyQuestions()
    const notice = missing.length ? '第 '+missing.join('、')+' 题还有空白。' : ''
    ask({
      title:single?'提交本题？':'提交'+scene+'？',
      text:notice+(single?'提交后锁定本题的作答。':'交卷后锁定本场作答。三场交齐后一起批改。'),
      accept:single?'确认提交':'确认交卷',
      refuse:'继续作答'
    },submit)
  }

  /** @param {number} n */
  function move(n) {
    run.n = n
    delete run.field
    draw(true)
  }

  /** @param {boolean} [focusHeading] */
  function draw(focusHeading) {
    if (!run.started && !single) {
      root.replaceChildren(heading,el('p','note','选学过的市场。可以分天做，下次从原题继续。'),rules,
        button('开始'+scene,()=>{
          run.started = true
          draw(true)
        },'button-primary'),backup)
      persist()
      return
    }
    const n = run.n
    const question = questions[n]
    const values = run.drafts[n] ??= []
    const title = el('h3','six-paper-number','第 '+n+' 题')
    const prompt = el('p','six-paper-prompt',question.prompt)
    const form = el('div','six-paper-fields')
    /** @type {HTMLElement[]} */
    const fields = []
    /** @param {number} i @param {string} value */
    function record(i,value) {
      values[i] = value
      run.field = question.options ? value.charCodeAt(0)-65 : i
      persist()
    }
    if (question.options) {
      const options = el('fieldset','six-paper-options')
      options.append(el('legend','','选择一项'))
      question.options.forEach((text,index)=>{
        const label = el('label','six-paper-option')
        const radio = el('input')
        const letter = String.fromCharCode(65+index)
        radio.type = 'radio'
        radio.name = 'six-question-'+n
        radio.value = letter
        radio.checked = values[0]===letter
        radio.addEventListener('change',()=>record(0,letter))
        label.append(radio,el('span','',letter+'　'+text))
        options.append(label)
        fields.push(radio)
      })
      form.append(options)
    } else {
      question.labels.forEach((text,i)=>{
        const label = el('label','six-paper-field')
        const unit = question.units[i]
        label.append(el('span','six-paper-label',unit ? text+'（'+unit+'）' : text))
        const field = unit ? el('input') : el('textarea')
        if (field instanceof HTMLInputElement) {
          field.type = 'text'
          field.spellcheck = false
        } else {
          field.rows = 3
        }
        field.autocomplete = 'off'
        field.value = values[i] ?? ''
        field.addEventListener('input',()=>record(i,field.value))
        label.append(field)
        fields.push(field)
        form.append(label)
      })
    }
    fields.forEach((field,i)=>field.addEventListener('focus',()=>{
      if (run.field===i) return
      run.field = i
      persist()
    }))

    const tools = el('div','six-paper-tools')
    const details = el('details','six-paper-details')
    details.append(el('summary','','本卷约定'),rules)
    tools.append(details)
    if (!single) {
      const label = el('label','six-paper-picker')
      const picker = el('select')
      picker.setAttribute('aria-label','跳到本场其他题目')
      for (let q=first; q<=last; q++) {
        const option = el('option','','第 '+q+' 题')
        option.value = String(q)
        option.selected = q===n
        picker.append(option)
      }
      picker.addEventListener('change',()=>move(Number(picker.value)))
      label.append(picker)
      tools.append(label)
    }
    const actions = el('div','six-paper-actions')
    if (n>first) actions.append(button('上一题',()=>move(n-1)))
    if (n<last) actions.append(button('下一题',()=>move(n+1),'button-primary'))
    actions.append(button('暂存',()=>persist('已暂存。下次回到第 '+n+' 题。')))
    actions.append(button(single?'提交本题':'交卷',confirm,n===last?'button-primary':'button-secondary'))
    const hasField = typeof run.field==='number' && fields[run.field]
    root.replaceChildren(heading,tools,title,prompt,form,actions)
    root.append(backup)
    persist()
    if (focusHeading) jump(title)
    else if (hasField) {
      queueMicrotask(()=>{
        if (hasField.isConnected && !document.querySelector('dialog[open]')) hasField.focus({preventScroll:true})
      })
    }
  }

  draw()
  return root
}
