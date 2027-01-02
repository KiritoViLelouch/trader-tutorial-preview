import {el,link,button,jump,keepInView} from './dom.js'
import {answerField,predict} from './assessment.js'
import {feedback,gradeQuestion,choice} from './tasks.js'
import {tint,verdict} from './alert.js'
import {trials} from './trial-catalog.js'
import {submittedDecision} from './trial-records.js'
import {revisit,revisitPath} from './revisit.js'
import {ask} from './dialog.js'

/** @typedef {import('./trial-frame.js').TrialContext} Context
 * @typedef {import('./tasks.js').Task} Task
 * @typedef {{goal:string,scene:string,recall:Task,guess:Task,visuals:string[][],explain:string,
 *   takeaway:string,practice:Task[],reviews:Array<[string,number,string]>,source?:()=>HTMLElement,summary?:()=>HTMLElement}} Lesson
 */

export function question(prompt,options,answer) {
  return choice(prompt,options,answer,'')
}

/** @param {Context} ctx */
export function updatePass(ctx) {
  const {book} = ctx
  const passed = ['1','2','3','4','5','story','exam'].every(step=>book.sections[step]?.done)
  const submitted = ctx.id==='S1' ? ctx.papers.notes.length>0 : submittedDecision(book,ctx.papers)
  book.passed = Boolean(passed && submitted)
  return book.passed
}

function nextLink(ctx) {
  const chapter = trials.find(item=>item.id===ctx.id)
  const next = chapter.open[chapter.open.findIndex(k=>String(k)===ctx.step)+1]
  if (next==null) return link('map/trial','回到自己试一次','text-link')
  const title = next==='story'?'章末小情景':next==='exam'?'小考':chapter.sections[Number(next)-1]
  return link('trial/'+ctx.id+'/'+next,title+' →','text-link')
}

/** @param {Context} ctx */
export function trialReview(ctx,id,step,text) {
  const label = ctx.id+(ctx.step==='exam'?' 小考':' 第 '+ctx.part+' 节')
  return revisitPath('trial/'+id+'/'+step,text,label)
}

export function references(ctx,lesson) {
  const details = el('details','trial-references')
  details.append(el('summary','','这些话从哪里来'))
  if (lesson.source) details.append(lesson.source())
  for (const [id,part,label] of lesson.reviews) {
    const go = id.startsWith('S') ? trialReview(ctx,id,part,label+' →') :
      revisit({id,part,label},ctx.id+' 第 '+ctx.part+' 节')
    details.append(go)
  }
  details.append(el('p','note','只用于教学，不构成投资建议。只做指数投资或保留现金也可以。'))
  return details
}

/** 一次只问一项。已批的原答保留，错题换材料，复查时不再次触发警告。 */
export function exercise(ctx,items,record,onDone,exam=false) {
  const box = el('div','trial-question short-options')
  const marks = record.marks ??= items.map(()=>({turn:0,draft:'',history:[]}))
  const index = record.index ?? 0
  const mark = marks[index]
  const task = items[index][mark.turn%items[index].length]
  const form = el('form','stack')
  const status = el('p','feedback')
  status.setAttribute('role','status')
  const submit = el('button','button-primary','核对答案')
  submit.type = 'submit'
  const actions = el('div','actions')
  const label = (exam?'小考':'换数练习')+' · '+(index+1)+' / '+items.length
  box.append(el('h3','',label+(mark.turn?' · 再试一次':'')),el('p','note','模拟数据 · '+ctx.unit))
  const parts = [task,...task.also ?? []]
  const fields = parts.map((part,i)=>answerField(part,'trial-answer-'+i,
    i ? mark.otherDrafts?.[i-1] : mark.draft,value=>{
      if (i) (mark.otherDrafts ??= [])[i-1] = value
      else mark.draft = value
      delete mark.checked
      status.textContent = ''
      verdict(status,null,false)
      fields.forEach(field=>tint(field,null))
      actions.replaceChildren(submit)
      ctx.save()
    },true))
  form.append(...fields,status,actions)
  box.append(form)
  function show(fresh) {
    const result = gradeQuestion(task,mark)
    const grade = result.missing ? null : result.ok
    verdict(status,grade,fresh)
    fields.forEach((field,i)=>{
      const score = feedback(parts[i],i ? mark.otherDrafts?.[i-1] ?? '' : mark.draft)
      tint(field,result.missing ? null : score.ok)
    })
    status.textContent = (parts.length>1 && !result.ok ? '第 '+(result.index+1)+' 空，' : '')+result.text
    if (result.missing) return
    if (fresh) {
      mark.checked = true
      mark.history.push({answer:mark.draft,otherDrafts:mark.otherDrafts?.slice(),turn:mark.turn,ok:result.ok,at:Date.now()})
      ctx.save()
    }
    for (const input of form.querySelectorAll('input')) {
      if (input.type==='radio') input.disabled = true
      else input.readOnly = true
    }
    if (result.ok) {
      actions.replaceChildren(button(index+1<items.length?'下一题':exam?'写一句复核':'看小结',()=>{
        mark.done = true
        if (index+1===items.length) {
          onDone()
          return
        }
        record.index = index+1
        ctx.save()
        ctx.redraw()
      },'button-primary'))
    } else {
      actions.replaceChildren(button(items[index].length>1?'换一道再试':'改一改',()=>{
        mark.turn++
        mark.checked = false
        if (items[index].length>1) {
          mark.draft = ''
          delete mark.otherDrafts
        }
        ctx.save()
        ctx.redraw()
      }))
      if (exam) actions.append(trialReview(ctx,ctx.id,task.section,'回看这一节'))
    }
  }
  actions.append(submit)
  form.addEventListener('submit',event=>{
    event.preventDefault()
    if (mark.checked) return
    show(true)
    keepInView(status)
    keepInView(actions)
  })
  if (mark.checked) show(false)
  return box
}

/** @param {Context} ctx @param {Lesson} lesson @param {(ctx:Context)=>HTMLElement} lab */
export function teach(ctx,lesson,lab) {
  const {state,book,part,id} = ctx
  const body = el('section','trial-lesson stack')
  const readOnly = id==='S2' && part===4 && state.lab?.finished
  const stage = state.stage==='lab' && state.labDone && !state.inspect && !readOnly ? 'practice' : state.stage ?? 'guess'
  const path = 'trial/'+id+'/'
  const go = (name,inspect=false)=>{
    state.stage = name
    state.inspect = inspect
    ctx.save()
    ctx.redraw()
  }
  const info = el('small','note',id+' · 第 '+part+' 节 / 5'+(state.done?' · 已完成':''))
  const top = el('div','trial-heading')
  top.append(info)
  if (trials.find(c=>c.id===id).open.includes('exam')) top.append(link(path+'exam','直接做小考','text-link'))
  body.append(top)
  if (stage==='guess') {
    body.append(el('p','scene',lesson.scene),el('p','note','这一节练习'+lesson.goal+'。'))
    const recall = el('details','recall')
    recall.append(el('summary','','先回想一下'),predict(lesson.recall,'recall',state,'recall'))
    const replies = Object.fromEntries(lesson.guess.options.map((option,i)=>{
      const [say,because,...items] = lesson.visuals[i]
      return [option,{say,because,scene:{kind:/** @type {const} */ ('trail'),title:'你选了「'+option+'」',items,mark:items.length-1}}]
    }))
    const guess = predict(lesson.guess,'guess',state,'guess',replies)
    const onward = button('动手试一次',()=>go('lab',!!state.labDone),'button-primary')
    onward.hidden = state.guess==null
    guess.addEventListener('change',()=>{
      onward.hidden = false
      keepInView(guess.querySelector('.reply'))
    })
    body.append(recall,el('h3','','先猜一猜 · 模拟数据'),guess,onward)
  } else if (stage==='lab') {
    if (!state.lab?.phase && lesson.explain) body.append(el('p','trial-explain',lesson.explain))
    const controls = el('div','actions')
    controls.append(button('回到先猜',()=>go('guess'),'text-link'))
    if (state.labDone) controls.append(button(state.done?'看小结':'继续换数练习',()=>go(state.done?'summary':'practice'),'button-primary'))
    body.append(lab(ctx),controls)
  } else if (stage==='practice') {
    const record = state.practice ??= {}
    body.append(exercise(ctx,lesson.practice.map(task=>[task]),record,()=>{
      state.done = !!state.labDone
      updatePass(ctx)
      go('summary')
    }),button('回看动手过程',()=>go('lab',true),'text-link'))
  } else if (readOnly) {
    body.append(lab(ctx),el('p','note',lesson.takeaway),nextLink(ctx))
  } else {
    body.append(el('h3','','动手后，记住这一点'),el('p','',lesson.takeaway))
    if (lesson.summary) body.append(lesson.summary())
    const row = id==='S1' && book.rows?.[part-1]
    if (row) {
      body.append(el('p','trial-saved',row.fact+'。'+row.calculation))
      if (part===5) {
        const paper = ctx.papers.notes.at(-1)
        if (paper) body.append(el('p','','已交出第 '+paper.version+' 版，截止 '+paper.cutoff+'。你还想查「'+paper.missing+'」。'))
      }
    }
    body.append(button('回到动手这一步',()=>go('lab',true),'text-link'),nextLink(ctx))
  }
  body.append(references(ctx,lesson))
  return body
}

export function ending(ctx,story) {
  const box = el('section','trial-lesson stack')
  const reset = button('重新走一遍',()=>ask({title:'重新走这段情景？',text:'清除本次情景的选择，纸条和小考会保留。',accept:'重来'},()=>{
    for (const key of Object.keys(ctx.state)) delete ctx.state[key]
    updatePass(ctx)
    ctx.save()
    ctx.redraw()
  }))
  const scene = story({...ctx,save:()=>{updatePass(ctx);return ctx.save()}})
  box.append(scene,reset,nextLink(ctx))
  return box
}
