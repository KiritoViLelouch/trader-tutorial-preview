import {button, el, jump} from './dom.js'
import {opening} from './trial-edition.js'
import {manuscript} from './trial-six-text.js'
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
  const heading = el('h2','six-paper-heading',single?'换一道差不多的':scene)
  const status = el('p','six-paper-status')
  status.setAttribute('role','status')
  const download = button('下载这一场的草稿',()=>exportDraft(ctx,run),'text-link')
  download.hidden = true
  const backup = el('div','six-paper-backup')
  backup.append(status,download)
  const rules = el('div','six-paper-rules')
  const currency = ctx.market==='A'
    ? '这份卷子用人民币。题里没有特别写的，都当成上海、深圳主板的普通股票。'
    : '这份卷子用美元，日子按美国东部的时间算。'
  rules.append(
    el('p','',currency+'数字都是编的。每道题各算各的，前一题的钱不会带到后一题。'),
    el('p','','题里没有写到费用、税、利息、分红和拆股，就当作没有。'),
    el('p','','每道题选一个。做到一半可以先存下来，回来接着做。')
  )
  /** @param {string} [message] */
  function persist(message) {
    const saved = ctx.save()
    download.hidden = saved
    const next = saved ? (message ?? '') : '这台设备没存上。走以前，先把这一场的草稿下载下来。'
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
      root.replaceChildren(heading,first===1 ? opening(ctx,manuscript) : el('p','',manuscript.messages[0]),rules,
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
    {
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
    }
    const tools = el('div','six-paper-tools')
    const details = el('details','six-paper-details')
    details.append(el('summary','','做题以前先看'),rules)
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
