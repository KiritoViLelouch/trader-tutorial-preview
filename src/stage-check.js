import {button,el,jump,keepInView,link} from './dom.js'
import {tint,verdict} from './alert.js'
import {answerField} from './assessment.js'
import {feedback,variant,displayAnswer} from './tasks.js'

/** @typedef {{route:string,label:string}} StageLink */
/** @typedef {{path:string,label:string,title:string,tasks:import('./tasks.js').Variants[],story:StageLink,next:StageLink,fork?:StageLink,edition?:number,vertical?:boolean,instruction?:string,previous?:StageCheckSpec}} StageCheckSpec */
/** @typedef {{draft:string,turn:number,ok:boolean}} StageAttempt */
/** @typedef {{draft:string,turn:number,attempts:StageAttempt[]}} StageMark */
/** @typedef {{index?:number,marks?:StageMark[],passed?:boolean,edition?:number,previousMarks?:StageMark[],previousPassed?:boolean}} StageCheckState */

/** @param {StageCheckSpec} spec @param {StageCheckState} state @param {()=>void} save */
export function stageCheck(spec,state,save) {
  const page = el('article','lesson stage-check')
  const sheet = el('div')
  page.append(el('h1','',spec.label),sheet)
  // 旧任务的完成标记仍有效，旧题的选项序号和草稿不能带入新卷。
  if (spec.edition && state.edition!==spec.edition) {
    if (state.marks?.length) {
      state.previousMarks = state.marks
      if (spec.previous) {
        state.previousPassed = !!state.passed
        if (!state.passed) page.prepend(el('p','note','这一章的题目换过了，请重新做一次。'))
      }
    }
    state.edition = spec.edition
    state.index = 0
    state.marks = []
    if (spec.previous) save()
  }
  if (spec.previous && state.previousMarks?.length) {
    const previous = el('details','terms')
    const old = spec.previous
    previous.append(el('summary','','旧版作答 · '+old.title+(state.previousPassed?' · 已过关':'')))
    for (const [i,mark] of state.previousMarks.entries()) {
      if (!mark || !old.tasks[i]) continue
      for (const attempt of mark.attempts) {
        const task = variant(old.tasks[i],attempt.turn)
        previous.append(el('h3','','第 '+(i+1)+' 题 · '+(attempt.turn%2?'补考':'首考')),
          el('p','',task.prompt))
        task.options?.forEach((text,index)=>previous.append(el('p','note',String.fromCharCode(65+index)+'　'+text)))
        if (task.hint) previous.append(el('p','note',task.hint))
        previous.append(el('p','','你的答案　'+displayAnswer(task,attempt.draft)+'　正确答案　'+displayAnswer(task,String(task.answer))),
          el('p','',feedback(task,attempt.draft).text))
      }
    }
    page.insertBefore(previous,sheet)
  }
  const marks = state.marks ??= []
  const total = spec.tasks.length
  let index = state.index ?? 0
  if (!Number.isInteger(index) || index<0 || index>total) index = 0

  const correct = question=>marks[question]?.attempts.at(-1)?.ok===true
  function go(question) {
    index = state.index = question
    render(true)
    save()
  }

  function retry(question) {
    const mark = marks[question]
    mark.turn++
    mark.draft = ''
    go(question)
  }

  function questionForm(question) {
    const mark = marks[question] ??= {draft:'',turn:0,attempts:[]}
    const task = variant(spec.tasks[question],mark.turn)
    const latest = mark.attempts.at(-1)
    let checked = latest?.turn===mark.turn ? latest : undefined
    const form = el('form',spec.vertical ? 'story-check' : 'story-check short-options')
    const result = el('p','feedback')
    result.setAttribute('role','status')
    result.setAttribute('aria-atomic','true')
    const field = answerField(task,'stage-check-answer',mark.draft,draft=>{
      mark.draft = draft
      result.textContent = ''
      save()
    },!spec.vertical)
    const submit = el('button','button-primary full','核对答案')
    submit.type = 'submit'
    const skip = button(question+1===total?'先看结果':'先做下一题',()=>go(question+1),'text-link')
    const controls = el('div','shortcuts')
    if (question>0) controls.append(button('上一题',()=>go(question-1),'text-link'))
    controls.append(skip)

    function sync(fresh=false) {
      if (!checked) return
      const grade = feedback(task,checked.draft)
      result.textContent = grade.text
      verdict(result,grade.ok,fresh)
      tint(field,grade.ok)
      for (const control of field.querySelectorAll('input,button')) {
        if (control instanceof HTMLInputElement || control instanceof HTMLButtonElement) control.disabled = true
      }
      submit.textContent = !checked.ok?'换题重做':question+1===total?'查看结果':'下一题'
      skip.hidden = checked.ok
    }

    form.onsubmit = event=>{
      event.preventDefault()
      if (checked) {
        if (checked.ok) go(question+1)
        else retry(question)
        return
      }
      const grade = feedback(task,mark.draft)
      if (grade.missing) {
        result.textContent = grade.text
        field.querySelector('input')?.focus({preventScroll:true})
      } else {
        checked = {draft:mark.draft,turn:mark.turn,ok:grade.ok}
        mark.attempts.push(checked)
        if (spec.tasks.every((_,i)=>correct(i))) state.passed = true
        if (field.contains(document.activeElement)) submit.focus({preventScroll:true})
        sync(true)
        save()
      }
      keepInView(result)
    }
    const heading = spec.tasks[question].heading
    if (heading) form.append(el('h3','',heading))
    form.append(field,result,submit,controls)
    sync()
    return form
  }

  function summary() {
    const section = el('section','story-check')
    const count = spec.tasks.filter((_,i)=>correct(i)).length
    const pending = spec.tasks.findIndex((_,i)=>!correct(i))
    section.append(el('h2','',state.passed?'已过关':'答题结果'),
      el('p','','已答对 '+count+' 题，共 '+total+' 题。'))
    if (pending>=0) {
      const mark = marks[pending]
      const last = mark?.attempts.at(-1)
      const replace = last?.ok===false && last.turn===mark.turn
      section.append(button(replace?'换题补做':'继续答题',()=>replace?retry(pending):go(pending),'button-primary'))
    }
    section.append(button('回看上一题',()=>go(total-1),'text-link'))
    return section
  }

  function render(moveFocus=false) {
    const heading = el('h2','section-title',spec.title)
    const progress = el('p','note',(index===total?'':'第 '+(index+1)+' 题 · ')+total+' 题全对通过，可跳过 · 模拟数据')
    progress.id = 'stage-check-progress'
    heading.setAttribute('aria-describedby',progress.id)
    const routes = el('nav','shortcuts')
    routes.setAttribute('aria-label','学习路径')
    routes.append(link(spec.story.route,spec.story.label,'text-link'),link(spec.next.route,spec.next.label,'text-link'))
    if (spec.fork) routes.append(link(spec.fork.route,spec.fork.label,'text-link'))
    sheet.replaceChildren(heading,progress)
    if (spec.instruction) sheet.append(el('p','',spec.instruction))
    sheet.append(index===total?summary():questionForm(index),routes)
    if (moveFocus) jump(heading)
  }
  render()
  return page
}
