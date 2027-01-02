import {button, el, jump, keepInView, link} from './dom.js'

/**
 * @typedef {{prompt:string,hint?:string,options?:string[],answer:number,why:string,wrong:string[],part?:number,retry?:Question,self?:string[],selfPrompt?:string}} Question
 * @typedef {{draft:string,pick?:number,correct?:boolean,alternate?:boolean,errors?:number,selfRevealed?:boolean,selfChecks?:boolean[]}} Attempt
 * @typedef {{at:number,answers:Attempt[]}} QuizState
 * @typedef {import('./trial-frame.js').TrialContext} Context
 */

/** @param {string} input */
function number(input) {
  const text = input.trim().replaceAll('−','-').replaceAll('＋','+').replaceAll('－','-')
  if (!/^[+-]?(?:\d+|\d{1,3}(?:[,，]\d{3})+)(?:\.\d+)?$/.test(text)) return NaN
  return Number(text.replace(/[,，]/g,''))
}

/** @param {Context} ctx @param {'guess'|'practice'|'exam'|'recall'|'closing'} key @param {Question[]} questions */
export function quiz(ctx,key,questions) {
  const root = el('section','s5q s5q-quiz')
  root.id = 's5q-' + key
  root.dataset.quiz = key
  const titles = {guess:'先猜',practice:'自己算一次',exam:'小考',recall:'先回想一下',closing:'本人月账复核'}
  const isGuess = key === 'guess' || key === 'recall'
  const mark = key + 'Passed'
  /** @type {QuizState} */
  const record = ctx.state[key] ??= {at:0,answers:[]}
  if (!questions.length) return root

  /** @param {number} at */
  const entry = at => record.answers[at] ??= {draft:''}

  function paint() {
    const at = record.at
    const saved = entry(at)
    const original = questions[at]
    const question = saved.alternate ? original.retry ?? original : original
    const ready = questions.every((_,index)=>record.answers[index]?.correct)
    const checked = saved.correct !== undefined
    const state = saved.correct ? 'correct' : checked ? 'wrong' : 'pending'
    root.dataset.question = String(at + 1)
    root.dataset.state = state

    const title = el('h3','',titles[key])
    const heading = el('div','s5q-quiz-head')
    heading.append(title)
    const count = record.answers.filter(item=>item?.correct).length
    if (questions.length > 1) {
      const progress = el('p','s5q-meta',
        '第 ' + (at + 1) + ' 题／' + questions.length + ' · 已答对 ' + count + ' 题')
      heading.append(progress)
    }
    const form = el('form','s5q-form')
    const prompt = el('p','s5q-prompt',question.prompt)
    prompt.id = root.id + '-prompt'
    prompt.tabIndex = -1
    form.setAttribute('aria-labelledby',prompt.id)
    if (saved.alternate) form.append(el('p','s5q-meta','换一道题再试'))
    form.append(prompt)
    if (question.hint) form.append(el('p','s5q-meta',question.hint))

    const feedback = el('p','quiz-feedback s5q-feedback')
    feedback.setAttribute('role','status')
    feedback.setAttribute('aria-atomic','true')
    function grade(state='') {
      feedback.className='quiz-feedback s5q-feedback'
      if (state) {
        feedback.dataset.state=state
        feedback.classList.add('feedback','hexa',state==='wrong'?'hexa-no':'hexa-yes')
      } else delete feedback.dataset.state
    }
    if (checked) {
      grade(state)
      feedback.textContent = saved.correct
        ? '答对了。' + question.why
        : (question.wrong[question.options ? saved.pick : 0] ?? question.wrong[0] ?? '请重新核对题目条件。')
      if (!saved.correct) feedback.textContent = '再核对一下。' + feedback.textContent
    }
    /** @param {number} value @param {boolean} [correct] */
    function answer(value,correct=value === question.answer) {
      saved.pick = value
      saved.correct = correct
      if (!saved.correct) saved.errors = (saved.errors ?? 0) + 1
      if (questions.every((_,index)=>record.answers[index]?.correct)) ctx.state[mark] = true
      ctx.save()
      if (ctx.state[mark] && !ready) {
        ctx.redraw()
        queueMicrotask(()=>{
          const updated = document.getElementById(root.id)
          if (updated && updated !== root) {
            const result = updated.querySelector('.s5q-feedback')
            if (result instanceof HTMLElement) jump(result)
          } else if (key==='recall') {
            const notice = document.querySelector('.s5-safety')
            if (notice instanceof HTMLElement) jump(notice)
          } else if (root.isConnected) {
            paint()
            jump(/** @type {HTMLElement} */ (root.querySelector('.s5q-feedback')))
          }
        })
      } else {
        paint()
        const result = /** @type {HTMLElement} */ (root.querySelector('.s5q-feedback'))
        result.tabIndex = -1
        result.focus({preventScroll:true})
        keepInView(result)
      }
    }

    if (question.self?.length) {
      if (saved.selfRevealed) {
        form.append(el('p','s5q-response','你的答复　' + saved.draft))
        const selfCheck = el('fieldset','s5q-self-check')
        const heading = el('legend','','对照自己的原答')
        selfCheck.append(heading)
        question.self.forEach((item,index)=>{
          if (checked) {
            selfCheck.append(el('p','',(saved.selfChecks?.[index] ? '已写到 · ' : '待补上 · ') + item))
            return
          }
          const label = el('label','s5q-self-criterion')
          const check = el('input')
          check.type = 'checkbox'
          check.checked = saved.selfChecks?.[index] === true
          check.dataset.criterion = String(index)
          check.addEventListener('change',()=>{
            const checks = saved.selfChecks ??= []
            checks[index] = check.checked
            ctx.save()
          })
          label.append(check,el('span','',item))
          selfCheck.append(label)
        })
        form.append(selfCheck)
        if (!checked) form.append(button('提交自评',()=>{
          const complete = question.self.every((_,index)=>saved.selfChecks?.[index] === true)
          answer(0,complete)
        },'button-primary s5q-primary'))
      } else {
        const label = el('label','s5q-self-answer',question.selfPrompt ?? '先写做法和理由')
        const input = el('textarea')
        input.rows = 3
        input.maxLength = 800
        input.value = saved.draft
        input.addEventListener('input',()=>{
          saved.draft = input.value
          feedback.textContent = ''
          grade()
          ctx.save()
        })
        label.append(input)
        form.append(label,button('展开自查标准',()=>{
          if (!saved.draft.trim()) {
            grade('wrong')
            feedback.textContent = '先写下你会怎么处理，再展开核对。'
            input.focus({preventScroll:true})
            keepInView(feedback)
            return
          }
          saved.selfRevealed = true
          ctx.save()
          paint()
          const check = root.querySelector('.s5q-self-check')
          if (check instanceof HTMLElement) jump(check)
        },'button-primary s5q-primary'))
      }
    } else if (checked && (saved.correct || !isGuess)) {
      form.append(el('p','s5q-response','你的答案　' +
        (question.options ? question.options[saved.pick] : saved.draft)))
    } else if (question.options) {
      const choices = el('div','s5q-options')
      question.options.forEach((option,index)=>{
        const choice = button(option,()=>answer(index))
        choice.dataset.choice = String(index)
        if (checked && saved.pick===index && !saved.correct) {
          choice.classList.add('guess-toggle')
          choice.dataset.verdict='no'
          choice.prepend(el('span','','刚选 · '))
        }
        choice.setAttribute('aria-pressed',String(checked && saved.pick === index))
        choices.append(choice)
      })
      form.append(choices)
    } else if (!checked || isGuess) {
      const label = el('label','s5q-input','填入数值')
      const input = el('input')
      input.type = 'text'
      input.inputMode = question.answer<0 ? 'text' : 'decimal'
      input.autocomplete = 'off'
      input.value = saved.draft
      input.addEventListener('input',()=>{
        saved.draft = input.value
        feedback.textContent = ''
        grade()
        ctx.save()
      })
      label.append(input)
      const submit = el('button','button-primary s5q-primary','核对')
      submit.type = 'submit'
      form.append(label,submit)
      form.addEventListener('submit',event=>{
        event.preventDefault()
        const value = number(input.value)
        if (Number.isFinite(value)) {
          answer(value)
          return
        }
        grade('wrong')
        feedback.textContent = '请填一个数字，可以在前面加正负号。'
        keepInView(feedback)
      })
    }
    form.append(feedback)
    if (checked && !saved.correct && (question.part ?? original.part)) {
      form.append(link('trial/S5/' + (question.part ?? original.part),'回看这一节 →','text-link'))
    }

    const actions = el('div','s5q-actions')
    /** @param {number} next @param {boolean} [retry] */
    function go(next,retry=false) {
      if (retry) {
        const before = entry(next)
        const attempts = ctx.state[key+'History'] ??= []
        attempts.push({number:next+1,...structuredClone(before)})
        record.answers[next] = {
          draft:'',
          alternate: Boolean(questions[next].retry),
          errors:before.errors
        }
      }
      record.at = next
      ctx.save()
      paint()
      jump(/** @type {HTMLElement} */ (root.querySelector('.s5q-prompt')))
    }
    if (ready) {
      if (questions.length > 1) {
        actions.append(el('p','s5q-meta','全部答对。可回看每一题。'))
        if (at > 0) actions.append(button('上一题',()=>go(at - 1)))
        if (at + 1 < questions.length) actions.append(button('下一题',()=>go(at + 1)))
      }
    } else if (checked && (!isGuess || saved.correct)) {
      const next = questions.findIndex((_,index)=>record.answers[index]?.correct === undefined)
      const retry = questions.findIndex((_,index)=>record.answers[index]?.correct === false)
      if (next >= 0) actions.append(button('下一题',()=>go(next),'button-primary s5q-primary'))
      else if (retry >= 0) actions.append(button(
        questions[retry].retry ? '补考第 ' + (retry + 1) + ' 题' : '重试第 ' + (retry + 1) + ' 题',
        ()=>go(retry,true),'button-primary s5q-primary'))
    }

    root.replaceChildren(heading,form,actions)
  }

  paint()
  return root
}
