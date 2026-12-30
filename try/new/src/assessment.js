import {lastDecision} from './final-account.js'
import {isUsTrial,chapterNote} from './us-trial.js'
import {trialNote,isTrial,isObservation} from './entry-math.js'
import {revisit} from './revisit.js'
import {el, link, button, jump, keepInView} from './dom.js'
import {drawReply} from './response-art.js'
import {settlement} from './dialog.js'
import {plate,tint,verdict,warn} from './alert.js'
import {db, save} from './store.js'
import {radioOptions, numericInput, signedEntry, textInput} from './widgets.js'
import {feedback, extendPaper, submit, retry, variant, gradeQuestion, questionAnswer} from './tasks.js'
import {findChapter,studyPath,volumeByKey} from './catalog.js'
import {rememberPlace,resume,readingPath,stageChecks,stageReview,storyPath} from './progress.js'
import {partsOf, bookUnit, paperQuestions} from './units.js'
import {openPaper,paperEdition,paperTopic,writtenQuestion} from './foundation-history.js'

/** @param {HTMLElement} container @param {import('./tasks.js').Task} task */
function practicePrompt(container, task) {
  container.append(el('p','',task.prompt))
  if (task.hint) container.append(el('p','note',task.hint))
  if (!task.method) return
  const hint = el('details','practice-method')
  hint.append(el('summary','','看解题提示'),el('p','note',task.method))
  container.append(hint)
}

/** @param {import('./tasks.js').Task} task */
function taskKind(task) {
  const fields=[task,...task.also??[]]
  const choices=fields.filter(item=>item.options||item.words).length
  return choices===0?'填空':choices===fields.length?'单选':'填空和点选'
}

/** @param {import('./tasks.js').Task} task @param {string} name
 * @param {string} value @param {(answer:string)=>void} change */
export function answerField(task, name, value, change, compact = false, column = '') {
  if (task.words) {
    // 单选按钮仍以词语本身作值，旧版手填答案可直接选中。
    const choices=radioOptions(name,task.words,{
      value:value?.normalize('NFKC').trim(),label:column||task.prompt,letters:false,onChange:change
    })
    choices.classList.add('word-choices')
    if (!column&&task.hint) choices.querySelector('legend').after(el('p','note',task.hint))
    return choices
  }
  if (task.options) {
    return radioOptions(name, task.options.map((label,i) => ({label, value:String(i)})), {
      value, label:task.prompt, onChange:change, letters:!compact
    })
  }
  const field = el('div', 'number-task')
  const {node, input} = numericInput(column || '你的答案', task.unit, name)
  input.value = value ?? ''
  input.setAttribute('aria-label',(column || task.prompt) + ' 单位' + task.unit)
  input.oninput = () => change(input.value)
  if (column) return task.signed ? signedEntry(node,input) : node
  if (name === 'independent') practicePrompt(field,task)
  else field.append(el('p','',task.prompt),el('p','note',task.hint))
  // 新题显式声明正负号。未标明的旧版单格题沿用原来的输入方式。
  if (task.signed ?? task.hint?.includes('负数')) {
    field.classList.add('signed-task')
    field.append(signedEntry(node,input))
  } else {
    field.append(node)
  }
  return field
}

/** 数字要填完才知道读者的答案。暂存到一半和按下核对是两件事。
 * @param {import('./tasks.js').Task} task
 * @param {import('./progress.js').SectionProgress} record */
function numberRecall(task,record) {
  const form=el('form','predict recall-number')
  const result=el('div','feedback')
  result.setAttribute('role','status')
  result.setAttribute('aria-atomic','true')
  const field=answerField(task,'recall',record.recallDraft??record.recall,value=>{
    record.recallDraft=value
    delete record.recall
    tint(field,null)
    result.replaceChildren()
    save()
  })
  const submit=el('button','button-secondary','核对')
  submit.type='submit'
  field.append(submit)
  function show(value,fresh) {
    const mark=feedback(task,value)
    const ok=mark.missing?null:mark.ok
    tint(field,ok)
    result.replaceChildren()
    if (mark.missing) result.textContent=mark.text
    else {
      const judgment=el('span','answer-mark',mark.text.slice(0,mark.text.indexOf('。')+1))
      verdict(judgment,ok,fresh)
      result.append(judgment,task.why)
    }
  }
  form.onsubmit=event=>{
    event.preventDefault()
    record.recall=record.recallDraft??record.recall??''
    delete record.recallDraft
    show(record.recall,true)
    keepInView(result)
    save()
  }
  form.append(field,result)
  if (record.recall!=null) show(record.recall,false)
  return form
}

/** @param {import('./tasks.js').Task} task @param {string} name
 * @param {import('./progress.js').SectionProgress} record @param {'guess'|'recall'} key
 * @param {Record<string,import('./response-art.js').Reply>} [replies]
 * @param {()=>boolean} [pending] */
export function predict(task, name, record, key = 'guess', replies, pending) {
  if (key==='recall'&&!task.options) return numberRecall(task,record)
  const box = el('div',key==='guess' ? 'predict short-options' : 'predict')
  const message = el('div',key==='guess'?'reply':'feedback')
  message.setAttribute('role','status')
  message.setAttribute('aria-live','polite')
  message.setAttribute('aria-atomic','true')
  function answer(value,fresh) {
    const label = task.options?.[Number(value)]
    const response = replies?.[label]
    const held = !!pending?.()
    const good = Number(value)===task.answer
    message.classList.toggle('hexa',held)
    message.classList.toggle('hexa-hold',held)
    tint(box,held ? null : good)
    if (held) {
      message.textContent = '先押着，做完再看'
    } else if (response) {
      drawReply(message,response,good,fresh && !matchMedia('(prefers-reduced-motion: reduce)').matches)
    } else {
      message.textContent = feedback(task,value).text
      verdict(message,good,fresh)
    }
  }
  const field = answerField(task,name,record[key],value=>{
    record[key] = value
    save()
    answer(value,true)
  },true)
  box.append(field,message)
  if (record[key]!=null) answer(record[key],false)
  return box
}

/** 手里先留一张未判的签。图表首次打开后在图边判，回看和改选则直接在选项下给结果。
 * @param {import('./tasks.js').Task} task
 * @param {import('./progress.js').SectionProgress} answers
 * @param {Record<string,import('./response-art.js').Reply>} replies
 * @param {boolean} opened */
export function delayedPrediction(task,answers,replies,opened) {
  const options = task.options ?? []
  const badge = el('p','prediction-badge')
  const anchor = el('div','prediction-anchor')
  anchor.append(badge)
  const box = predict(task,'guess',answers,'guess',replies,()=>!opened)
  const message = /** @type {HTMLElement} */ (box.querySelector('.reply'))

  function label() {
    const i = Number(answers.guess)
    const value = options[i]
    anchor.hidden = !value
    plate(badge,opened && value ? i===task.answer : null)
    badge.textContent = value ? '你猜：'+value : ''
  }
  box.addEventListener('change',()=>{
    if (!box.contains(message)) box.append(message)
    label()
  })
  label()
  function reveal() {
    if (opened) return
    opened = true
    label()
    const i = Number(answers.guess)
    const reply = replies[options[i]]
    if (!reply) return
    anchor.append(message)
    message.classList.remove('hexa','hexa-hold')
    tint(box,i===task.answer)
    drawReply(message,reply,i===task.answer,!matchMedia('(prefers-reduced-motion: reduce)').matches)
    keepInView(anchor)
  }
  return {box,anchor,reveal}
}

/** @param {import('./tasks.js').Task} task
 * @param {import('./progress.js').SectionProgress} record */
export function independent(task, record, section = record) {
  const form = el('form', 'independent short-options')
  const result = el('p','feedback')
  result.setAttribute('role','status')
  const check = el('button','button-secondary',record.done ? '再核对一次' : '核对答案')
  check.type = 'submit'
  /** @type {HTMLElement[]} */
  const answers = []
  const field = answerField(task,'independent',record.draft,value => {
    record.draft = value
    result.textContent = record.message = ''
    clear()
    save()
  },true,task.columns?.[0])
  // 一道题的份数、余款和判断可以分开填。一次提交，少一项也不算完成。
  const more = task.also ?? []
  if (more.length) {
    form.classList.add('linked-exercise')
    // 连续读数共用一条题干和提示，按题目顺序并排填写。
    const fields = task.columns ? el('div','number-columns') : form
    if (task.columns) {
      fields.setAttribute('role','group')
      fields.setAttribute('aria-label',[task.prompt,task.hint].filter(Boolean).join(' '))
      practicePrompt(form,task)
      form.append(fields)
    }
    fields.append(field)
    const drafts = record.otherDrafts ??= []
    more.forEach((extra,i) => {
      answers.push(answerField(extra,'independent-'+i,drafts[i],value=>{
        drafts[i] = value
        result.textContent = record.message = ''
        clear()
        save()
      },true,task.columns?.[i+1]))
      fields.append(answers[i])
    })
  }
  function clear() {
    plate(result,null)
    for (const item of answers) tint(item,null)
  }
  const grade = () => [feedback(task,record.draft ?? ''), ...more.map((extra,i)=>
    feedback(extra,record.otherDrafts?.[i] ?? ''))]
  /** 只标出正在讲解的那一格，其余的留给读者自己再查。 */
  function show(marks,fresh) {
    const wrong = marks.findIndex(m=>!m.ok)
    const judged = marks.every(m=>!m.missing)
    verdict(result,judged ? wrong<0 : null,fresh)
    answers.forEach((item,i)=>tint(item,!judged ? null : wrong<0 ? true : i===wrong ? false : null))
  }
  form.onsubmit = event => {
    event.preventDefault()
    const marks = grade()
    const missing = marks.findIndex(m=>m.missing)
    const mark = missing>=0 ? marks[missing] : marks.find(m=>!m.ok) ?? marks[0]
    if (missing>=0 && more.length) {
      const name = missing ? 'independent-'+(missing-1) : 'independent'
      const incomplete = form.querySelector('input[name="'+name+'"]')
      if (incomplete instanceof HTMLInputElement) incomplete.focus()
    }
    if (mark.ok) {
      section.done = record.done = true
      for (const label of document.querySelectorAll('.contents a[aria-current="step"] small')) {
        label.textContent = '已完成'
      }
    }
    record.message = mark.text.trimEnd() + (mark.ok && !task.verbatim ? '本节已完成。' : '')
    result.textContent = record.message
    show(marks,true)
    if (missing<0 || !more.length) keepInView(result)
    save()
  }
  // 旧存档里也有带空格的完成语，只修复显示。
  result.textContent = (record.message ?? '').replace(/\s+本节已完成。$/, '本节已完成。')
  answers.unshift(field)
  if (result.textContent) {
    const marks = grade()
    // 已保存的错答仍按当前题目的顺序显示批语。
    if (task.directMiss && marks.every(mark=>!mark.missing)) {
      const wrong = marks.find(mark=>!mark.ok)
      if (wrong) result.textContent = wrong.text
    }
    show(marks,false)
  }
  form.setAttribute('aria-label','换个数字，自己试试')
  if (more.length) {
    form.append(check,result)
  } else if (task.options) {
    field.addEventListener('change', () => form.requestSubmit())
    form.append(field, result)
  } else {
    check.textContent = '对一下'
    form.append(field,check,result)
  }
  return form
}

/**
 * @param {import('./tasks.js').Task} task @param {import('./tasks.js').Mark} mark */
export function reviewAnswers(task,mark) {
  if (!task.options) return [el('p','note','你的答案　'+questionAnswer(task,mark)+'　正确答案　'+questionAnswer(task))]
  return task.options.map((text,i)=>{
    const chosen = i===Number(mark.draft)
    const label = chosen ? (mark.ok ? '（你选对了）' : '（你的选择）') : i===task.answer ? '（正确答案）' : ''
    return el('p','note',String.fromCharCode(65+i)+'　'+text+label)
  })
}

// 直接指向能打开的第一节，未开放的章不生成入口。
/** @type {Record<string,string[]>} */
const onward = {
  F1:['F2'], F2:['F3'], F3:['F4'], F4:['F5'], F5:['F6'], F6:['F7'], F7:['F8'], F8:['F9','compare'], F9:['F10','compare'], F10:['F11','compare'], 'F11/2':['F12','compare'], F12:['F13','compare'], F13:['F14','compare'], F14:['F15','compare'], F15:['F16','compare'], F16:['F17','compare'],
  compare:['A1','U1'], A1:['A2','compare'], A2:['A3','compare'], A3:['A4','compare'], A4:['A5','compare'], A5:['A6','compare'], A6:['A7','compare'], A7:['A8','compare'], A8:['compare'], A9:['A10','compare'], A10:['A11','compare'], A11:['A12','compare'], A12:['A13','compare'], A13:['A14','compare'], A14:['A15','compare'], A15:['A16','compare'], A16:['A17','compare'], A17:['A18','compare'], A18:['A19','compare'], A19:['A20','compare'], A20:['A21','compare'], A21:['A22','compare'], A22:['A23','compare'], A23:['A24','compare'], A24:['A25','compare'], A25:['A26','compare'], A26:['A27','compare'], A27:['A28','compare'], A28:['A29','compare'], A29:['A30','compare'], A30:['A31','compare'], A31:['A32','compare'], A32:['A33','compare'], A33:['A34','compare'], A34:['compare'], U1:['U2','compare'], U2:['U3','compare'], U3:['U4','compare'], U4:['U5','compare'], U5:['U6','compare'], U6:['U7','compare'], U7:['U8','compare'], U8:['U9','compare'], U9:['U10','compare'], U10:['U11','compare'], U11:['U12','compare'], U12:['compare']
}

/** 共同基础到此可以结束。也可以回看分散方案，或只比较两边的规则。 */
export function foundationChoices() {
  const nav = el('nav','exam-next')
  nav.setAttribute('aria-label','共同基础之后')
  nav.append(link(studyPath('F9',1),'回第 9 章看分散方案','button-secondary'),
    link('compare','去分岔口','button-secondary'),link('0','就到这里','button-secondary'))
  return nav
}

function nextSteps(id) {
  if (id==='F17') {
    const choices = foundationChoices()
    if (!stageReview(db,id).passed) choices.prepend(link(storyPath(id),'核对第 6 阶段综合任务 →','text-link'))
    return choices
  }
  const nav = el('nav','exam-next')
  nav.setAttribute('aria-label','接着学')
  if (id==='F11/1') {
    const lower = volumeByKey('F11/2')
    const dest = readingPath(db,'F11',resume(db,'F11',lower))
    nav.append(link(dest,'接着学下篇 →','button-secondary'),link('0','今天先到这里','button-secondary'))
    return nav
  }
  const task = stageReview(db,id)
  if (id==='A8') {
    const example=el('p')
    example.append(el('strong','','示范日（模拟数据）'),
      '　今天没有挂单，只想查收盘价。白天先不看，15:01 看一眼正式记录，记下 10.10 元就收工。没下单，现金仍有 3,000 元，持有 0 股。')
    nav.append(el('p','','你有 3,000 元模拟资金，试着过三个交易日。每天最多看五眼，也可以不买不卖。'),
      el('p','note','模拟数据 · 试算 · 约 3 至 5 分钟。换组、重来都不影响练习账户。'),
      example,link(storyPath(id),task.passed?'回看三天演练 →':db.watchDrill?'继续三天演练 →':'开始三天演练 →','button-primary'))
  } else if (task && !task.passed) {
    nav.append(link(stageChecks[id]?.path ?? storyPath(id),'接着核对'+task.label+' →','text-link'))
  }
  for (const target of onward[id] ?? []) {
    const chapter = findChapter(target)
    const first = partsOf(target)[0]
    if (!chapter || !first) continue
    const label = target === 'compare'
      ? (id.startsWith('U') ? '回分岔口，对照 A 股' : id.startsWith('A') ? '回分岔口，对照美股' : '去分岔口，对照两个市场')
      : (target.startsWith('U') ? '美股第 '+target.slice(1)+' 章' : target.startsWith('A') ? 'A 股第 '+target.slice(1)+' 章' : '基础第 ' + target.slice(1) + ' 章') + '　' + chapter.title
    nav.append(link(studyPath(target,first),label + ' →','button-secondary'))
  }
  nav.append(link('map','回到课程地图','text-link'))
  return nav
}

/** @param {import('./catalog.js').Chapter} chapter */
export function exam(chapter,book) {
  const {id} = chapter
  const title = chapter.title + (book.label ? ' · '+book.label : '')
  const unit = bookUnit(book)
  if (book.label || (isTrial(id) && !isObservation(id))) rememberPlace(db,{id,part:book.parts.at(-1),exam:true})
  const existing=db.papers?.[book.key]
  let questions = paperQuestions(chapter,book,existing)
  const currentTasks = questions.map(item => item.quiz)
  db.papers ??= {}
  /** @type {import('./tasks.js').Paper} */
  const paper = db.papers[book.key] = openPaper(id,existing,currentTasks.length)
  const scripted = !!unit.recall.verbatim
  if (id==='U6'&&!existing) paper.filingVersion=2
  extendPaper(paper,currentTasks.length)
  let tasks = paperEdition(id,paper,currentTasks)
  const page = el('article', 'narrow exam')
  const taskAt = i => variant(tasks[i], paper.marks[i].turn)
  const topic = i => paperTopic(id,i,paper.marks[i],questions[i].topic)
  const alternate = () => unit.secondReflection && paper.marks.every(mark=>mark.turn>0)

  function repeat() {
    retry(paper)
    // 在同一页换题时，题头和回看入口也要跟随本次题目。
    questions = paperQuestions(chapter,book,paper)
    tasks = paperEdition(id,paper,questions.map(item => item.quiz))
    refresh()
  }

  function showForm() {
    const opened = performance.now()
    const form = el('form','exam-form')
    const left = paper.marks.filter(mark => !mark.ok).length
    const outline = left < tasks.length ? '答对的题已保留，只重做 ' + left + ' 题。' :
      '共 ' + tasks.length + ' 题，分值相同。开放题用于自评，不计分。'
    page.append(el('p','lead','小考 · ' + outline))
    if (paper.showChange) {
      page.append(el('p','note','这一章的题目换过了，请重新做一次。'))
      delete paper.showChange
      save()
    }
    const fields = new Map()
    paper.marks.forEach((mark, i) => {
      if (mark.ok) return
      const task = taskAt(i)
      const section = el('section','exam-item')
      const head = el('div','line-heading')
      head.append(el('h2','',String(i + 1).padStart(2,'0') + '　' + (tasks[i].heading ?? topic(i))),
        el('small','',taskKind(task)))
      const error = el('p','feedback')
      error.setAttribute('role','alert')
      section.append(head)
      const inputs = [task,...(task.also ?? [])].map((part,j)=>{
        const name = 'question-'+i+(j ? '-'+(j-1) : '')
        const draft = j ? mark.otherDrafts?.[j-1] : mark.draft
        return answerField(part,name,draft,value=>{
          if (j) (mark.otherDrafts ??= [])[j-1] = value
          else mark.draft = value
          error.textContent = ''
          save()
        },false,task.columns?.[j])
      })
      if (task.columns) {
        const group = el('div','number-columns')
        group.setAttribute('role','group')
        group.setAttribute('aria-label',task.prompt+' '+task.hint)
        group.append(...inputs)
        section.append(el('p','',task.prompt),el('p','note',task.hint),group)
      } else section.append(...inputs)
      fields.set(i,{inputs,error})
      section.append(error)
      form.append(section)
    })
    if (left === tasks.length) {
      const written = el('section','exam-item')
      const {node,input} = textInput('写下想法（选填）','reflection')
      const key = alternate() ? 'secondNote' : 'reflection'
      input.value = paper[key] ?? ''
      input.oninput = () => {
        paper[key] = input.value
        save()
      }
      written.append(el('h2','','开放题'),el('p','',alternate() ? unit.secondReflection.prompt : unit.reflection),node)
      form.append(written)
    }
    const send = el('button','button-primary full','提交并查看批改')
    send.type = 'submit'
    form.append(send)
    form.onsubmit = event => {
      event.preventDefault()
      for (const [i, {inputs,error}] of fields) {
        const task = taskAt(i)
        const result = gradeQuestion(task,paper.marks[i])
        if (result.missing) {
          const label = task.columns?.[result.index]
          error.textContent = (label ? '「'+label+'」' : '')+result.text
          inputs[result.index].querySelector('input').focus()
          return
        }
      }
      submit(paper,tasks)
      const missed = questions.filter((_,i) => !paper.marks[i].ok).map(q => q.topic)
      const seconds = Math.floor((performance.now()-opened)/1000)
      refresh()
      if (missed.length) warn()
      settlement({total:tasks.length,missed,seconds,chapter:id,scripted},repeat)
    }
    page.append(form)
  }

  function showReport() {
    const attempt = paper.attempts.at(-1)
    const fails = paper.marks.filter(mark => !mark.ok).length
    const score = el('div','score',String(attempt.score))
    score.append(el('small','',' / 100'))
    const table = el('table','grade')
    table.setAttribute('aria-label','逐题批改')
    const first = table.createTHead().insertRow()
    for (const label of ['题号','你的答案','正确答案','结果']) first.append(el('th','',label))
    const body = table.createTBody()
    const notes = el('div','corrections')
    paper.marks.forEach((mark,i) => {
      const task = taskAt(i)
      const tr = body.insertRow()
      const icon = el('td','',mark.ok ? '✓' : '×')
      icon.setAttribute('aria-label',mark.ok ? '正确' : '错误')
      tr.append(el('th','',String(i+1)),el('td','',questionAnswer(task,mark)),
        el('td','',questionAnswer(task)),icon)
      const review = el('details','correction')
      review.open = !mark.ok
      review.append(el('summary','',(i + 1) + '　' + topic(i)),
        el('p','',task.prompt))
      if (scripted) review.append(...reviewAnswers(task,mark))
      else if (task.options) {
        review.append(el('p','note','你选了「' + task.options[Number(mark.draft)] +
          '」。正确答案是「' + task.options[task.answer] + '」。'))
      }
      const reason = el('p','',gradeQuestion(task,mark).text)
      plate(reason,mark.ok)
      review.append(reason,
        (/^F(?:9|1[0-7])$/.test(id) || isTrial(id) || isUsTrial(id)) ?
          revisit({id,part:questions[i].part,label:'回看这一节'},'第 '+id.slice(1)+' 章小考') :
          link(studyPath(id,questions[i].part),'回看这一节 →','text-link'))
      notes.append(review)
    })
    // 另设自查项的补考，先展示这次回答的题。前一题和笔记仍可展开。
    const written = writtenQuestion(id,paper,unit)
    const original={prompt:written.reflection,check:written.check,note:paper.reflection,points:unit.reflectionPoints}
    const second=unit.secondReflection && {...unit.secondReflection,note:paper.secondNote}
    const switched=!!(alternate() && second?.points)
    const current=switched?second:original
    const other=switched?original:second
    page.append(el('p','eyebrow',title + ' · 第 ' + paper.attempts.length + ' 次小考'),score,
      el('p','lead',fails ? '答对 ' + (tasks.length - fails) + (id==='F1' || scripted ? ' 题。看看错在哪里。' : ' 题。看看哪里算错了。') : '全部答对了。'),
      table,el('h2','',fails ? '错题讲解' : '逐题回顾'),notes,
      el('h2','','开放题自评'),el('p','',current.prompt))
    if (current.note?.trim()) page.append(el('blockquote','',current.note))
    const answer = el('p','',current.check)
    if (!switched && unit.checkSummary) {
      const explanation = el('details','terms')
      explanation.append(el('summary','',unit.checkSummary),answer)
      page.append(explanation)
    } else {
      page.append(answer)
    }
    if (unit.reflectionPart) {
      const link=el('p','reflection-return')
      link.append(revisit({id,part:unit.reflectionPart,label:'回看这一节'},'第 '+id.slice(1)+' 章小考'))
      page.append(link)
    }
    if (other) {
      const extra = el('details','terms')
      extra.open = !switched && !!alternate()
      extra.append(el('summary','',switched?'回看原题':'换一种情况再想想'),el('p','',other.prompt))
      if (other.note?.trim()) extra.append(el('blockquote','',other.note))
      const reveal = el('details')
      reveal.append(el('summary','','对照自己的想法'),el('p','',other.check))
      extra.append(reveal)
      page.append(extra)
    }
    if (current.points) {
      const points = current.points
      const group = el('div','self-check')
      group.setAttribute('role','group')
      group.setAttribute('aria-label','逐项核对开放题')
      const outcome = el('p','feedback')
      outcome.setAttribute('role','status')
      const saved = attempt.selfCheck ??= points.map(()=>false)
      // A8 旧补考有两项撤单、一项收盘。保留已通过的记录，单勾撤单不能代答无挂单题。
      const checks = switched && saved.length===3 && points.length===2 ?
        [saved.every(Boolean),saved[2]] : saved
      const finalRecord=id==='U12'?db.graduation?.U?.runs?.at(-1)?.certificate:null
      const closing=el('section')
      function report() {
        const left = points.filter((_,i)=>!checks[i]).length
        if(finalRecord) {
          closing.replaceChildren()
          if(!left) closing.append(lastDecision(finalRecord))
        }
        outcome.textContent = left ? '还有 '+left+' 项，请对照自己的回答。' :
          fails ? '已经自查，接着重做错题。' : stageReview(db,id)?.passed ?
            '本章过关。客观题全对，已自查，也核对过章末情景。' : '已自查，去核对章末情景。'
      }
      points.forEach((label,i)=>{
        const item = button('',()=>{
          checks[i] = !checks[i]
          attempt.selfCheck = checks
          sync()
          report()
          save()
        },'button-secondary')
        function sync() {
          item.textContent = (checks[i]?'✓ ':'○ ')+label
          item.setAttribute('aria-pressed',String(checks[i]))
        }
        sync()
        group.append(item)
      })
      report()
      page.append(el('h3','','我已逐项核对'),group,outcome)
      if(finalRecord) page.append(closing)
      else if(id==='U12') page.append(link('learn/U12/6','回第 6 节，核账后写下次复查日','text-link'))
    }
    const retryLabel = scripted ? '错题换一题再做' : '只重做错题（' + fails + '）'
    page.append(button(fails ? retryLabel : '换一组题再试', repeat,'button-primary full'),nextSteps(book.key))
  }

  function refresh() {
    save()
    page.replaceChildren()
    if (isUsTrial(id)) page.append(el('p','note',chapterNote(id)+'。只写题中人物的情况，不填真实资料。'))
    if (isTrial(id)) page.append(el('p','note',trialNote(id)+' · 只写题中人物的情况，不填真实资料。'))
    if (paper.submitted) showReport()
    else showForm()
    if (page.isConnected) jump(page)
  }

  refresh()
  return page
}
