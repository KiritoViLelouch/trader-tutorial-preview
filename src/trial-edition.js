import {previousWork} from './trial-archive.js'
import {references} from './trial-lesson.js'
import {el,button,link,disclosure,keepInView} from './dom.js'
import {answerField} from './assessment.js'
import {tint,verdict} from './alert.js'
import {trials} from './trial-catalog.js'
import {submittedDecision} from './trial-records.js'
import {revisitPath} from './revisit.js'

// 每次打开只取当前市场的文字，原稿不随切换路线改变。
export function localText(ctx,manuscript) {
  const copy = JSON.parse(JSON.stringify(manuscript).replaceAll('{元}',ctx.unit))
  for (const part of copy.parts) {
    for (const key of ['scene','extra']) if (part[key]?.[ctx.market]) part[key]=part[key][ctx.market]
    if (part.items) part.items=part.items.filter(q=>!q.market || q.market===ctx.market)
  }
  return copy
}

export function refresh(ctx) {
  ctx.save()
  ctx.redraw()
}

export function pick(name,task,record,key,changed) {
  const box = el('div','predict short-options '+name)
  const result = el('div','reply')
  const message = el('p')
  result.setAttribute('role','status')
  result.append(message)
  const show = fresh=>{
    const value = Number(record[key])
    const ok = value===task.answer
    message.textContent = task.feedback[value]
    verdict(message,ok,fresh)
    tint(box,ok)
    if (fresh) {
      changed(ok)
      keepInView(result)
    }
  }
  const field = answerField(task,name,record[key],value=>{
    record[key]=value
    show(true)
  })
  box.append(field,result)
  if (record[key]!=null) show(false)
  return box
}

export function opening(ctx,text) {
  const box = el('details','recall s-intro')
  box.open = ctx.book.opening==null
  box.append(el('summary','','开章题'),el('p','lead',text.intro),
    pick('opening',text.opening,ctx.book,'opening',()=>ctx.save()))
  return box
}

export function reflection(ctx,text,sheet) {
  const box = el('section','stack')
  const label = el('label','stack',text.reflection)
  const input = el('textarea')
  input.rows=3
  input.value=sheet.text ?? ''
  input.oninput=()=>{sheet.text=input.value;ctx.save()}
  label.append(input)
  box.append(el('h3','','开放题（选填）'),label,disclosure('参考想法',text.example))
  return box
}

function progress(ctx,requirement) {
  const {id,papers,book} = ctx
  const missing = trials.find(c=>c.id===id).open.filter(k=>!book.sections[k]?.done)
  const submitted = id==='S1' ? papers.notes.length>0 : id==='S2' ? submittedDecision(book,papers) :
    id==='S3' ? papers.allocations.length>0 : requirement?.() ?? true
  book.passed = !missing.length && submitted
  return {missing,submitted}
}

export function revisedLesson(ctx,text,lab,references,requirement=undefined) {
  const {state,id,part} = ctx
  const path='trial/'+id+'/'
  const lesson=text.parts[part-1]
  const root=el('section','trial-lesson stack s-course')
  const header=el('div','trial-heading')
  header.append(el('small','note',id+' · 第 '+part+' 节 / '+text.parts.length+(state.done?' · 已完成':'')),
    link(path+'exam','直接做小考','text-link'))
  root.append(header)
  if (state.edition!==2) {
    // 旧动手和本人作品仍在原处。旧题号不能用来点亮新选项。
    state.previousAnswers={guess:state.guess,practice:state.practice}
    delete state.guess
    state.edition=2
    state.stage=state.stage==='lab'||state.screen==='lab'||state.page===1 ? 'lab':'guess'
    ctx.save()
  }
  function go(stage) {
    state.stage=stage
    refresh(ctx)
  }
  if (!state.stage || state.stage==='guess') {
    if (part===1) root.append(opening(ctx,text))
    const action=button('动手试一次',()=>go('lab'),'button-primary')
    action.hidden=state.guess==null
    root.append(el('p','scene',lesson.scene),el('h3','','先猜'),
      pick('maybe',lesson.guess,state,'guess',()=>{action.hidden=false;ctx.save()}),action)
  } else if (state.stage==='lab') {
    const next=button('记住这一点，做练习',()=>go('practice'),'button-primary s-continue')
    next.hidden=!(state.labDone || state.ready || state.practiced)
    const work=lab(ctx,ok=>{
      state.ready=ok
      next.hidden=!ok
      if (ok && state.done && !ctx.book.passed) progress(ctx,requirement)
      if (!ok && state.done) {
        state.done=false
        progress(ctx,requirement)
      }
      ctx.save()
    })
    root.append(el('p','instruction',lesson.action),work,next,button('回到先猜',()=>go('guess'),'text-link'))
  } else {
    root.append(el('h3','','记住这一点'),el('p','takeaway',lesson.takeaway))
    if (lesson.extra) root.append(disclosure('展开看「'+lesson.extra[0]+'」',lesson.extra[1]))
    const last=part===text.parts.length
    const next=link(path+(last?'story':part+1),(last?text.story.title:text.parts[part].title)+' →','button-primary')
    next.hidden=Number(state.exercise)!==lesson.practice.answer
    root.append(el('h3','','练习'),pick('exercise',lesson.practice,state,'exercise',ok=>{
      next.hidden=!ok
      if (ok) state.done=true
      progress(ctx,requirement)
      ctx.save()
    }),next,button('回去动手',()=>go('lab'),'text-link'))
  }
  const archive=previousWork(ctx)
  if (archive) root.append(archive)
  if (references) root.append(references())
  return root
}

export function revisedStory(ctx,text,calculate,requirement=undefined) {
  const {state,id,unit} = ctx
  const story=text.story
  const root=el('section','stack s-course s-story')
  const path=state.path ??= {group:0}
  const {first,second,group}=path
  const groupName=group?'第二组':'第一组'
  root.append(el('p','note','模拟数据 · '+groupName),el('h2','',story.title),el('p','scene',story.scene))
  function choices(options,key) {
    for (const [i,label] of options.entries()) root.append(button(label,()=>{
      path[key]=i
      if (key==='second') {
        state.done=true
        if (id!=='S6') progress(ctx,requirement)
      }
      refresh(ctx)
    },'button-secondary s-'+key))
  }
  root.append(el('h3','',story.question))
  if (first==null) choices(story.choices,'first')
  else {
    const options=story.actions[first===2 && story.actions.length>1?1:0]
    root.append(el('p','note',story.choices[first]),el('p','',story.next))
    if (second==null) choices(options,'second')
    else {
      const {summary,notes}=calculate(first,second,group,unit,story.notes)
      const ending=el('section','stack s-result')
      ending.append(el('p','note',options[second]))
      if (story.reveal) ending.append(el('p','',story.reveal))
      ending.append(el('h3','',story.groups[group]),el('p','',summary))
      for (const note of notes) ending.append(el('p','',note))
      root.append(ending,button('换一组再走一遍',()=>{state.path={group:1-group};refresh(ctx)}),
        id==='S6' ? button('回到成绩地图',()=>{delete ctx.book.view.activity;refresh(ctx)}) :
          link('trial/'+id+'/exam','做小考 →','button-primary'))
    }
    root.append(button('重新选一次',()=>{state.path={group};refresh(ctx)},'text-link'))
  }
  return root
}

export function reviewChoice(task,value) {
  const item=el('section','stack')
  item.append(el('p','',task.prompt))
  task.options.forEach((option,index)=>{
    item.append(el('p','note',String.fromCharCode(65+index)+'　'+option+
      (index===Number(value)?'（你的选择）':'')+(index===task.answer?'（正确答案）':'')))
  })
  if (task.feedback?.[value]) item.append(el('p','',task.feedback[value]))
  return item
}

export function revisedExam(ctx,text,archive,requirement=undefined) {
  const {id,state,book}=ctx
  const root=el('section','trial-lesson stack s-course s-exam')
  const prefix='trial/'+id+'/'
  const old=archive?.()
  if (old) root.append(el('p','note','这一章的题目换过了，请重新做一次。'),old)
  const sheet=state.current ??= {edition:2,items:[]}
  const count=text.parts.length
  const items=sheet.items
  const index=text.parts.findIndex((_,i)=>!items[i]?.at(-1)?.ok)
  if (index>=0) {
    const history=items[index] ??= []
    const task=text.parts[index][history.length?'retry':'first']
    const mark=sheet.mark ??= {}
    const submit=button('核对答案',()=>{
      if (mark.value==null) {
        status.textContent='请先选一个答案，再按“核对答案”。'
        return
      }
      mark.ok=Number(mark.value)===task.answer
      mark.edition=2
      mark.variant=history.length?'retry':'first'
      history.push(mark)
      delete sheet.mark
      if (mark.ok && index+1===count) {
        state.done=true
        progress(ctx,requirement)
      }
      sheet.checked=index
      refresh(ctx)
    },'button-primary s-submit')
    const status=el('p','feedback')
    status.setAttribute('role','status')
    if (sheet.checked==null) {
      root.append(el('h3','','小考 · '+(index+1)+' / '+count+(history.length?' · 补考':'')),
        answerField(task,'paper',mark.value,v=>{mark.value=v;ctx.save()}),status,submit)
    }
  }
  if (sheet.checked!=null) {
    const n=sheet.checked
    const mark=items[n].at(-1)
    const task=text.parts[n][mark.variant]
    const message=el('p','feedback',task.feedback[mark.value])
    verdict(message,mark.ok,false)
    root.append(el('h3','',mark.ok?'答对了':'再想一想'),el('p','',task.prompt),el('p','note',task.options[mark.value]),message,
      revisitPath(prefix+(n+1),'回看这一节',id+' 小考'),
      button(mark.ok?(index<0?'看成绩':'下一题'):'换一道差不多的',()=>{delete sheet.checked;refresh(ctx)},'button-primary s-next'))
  } else if (index<0) {
    const {missing,submitted}=progress(ctx,requirement)
    ctx.save()
    const score=items.filter(row=>row[0].ok).length
    root.append(el('h3','','首考答对 '+score+' / '+count+'，现在全部答对了。'),reflection(ctx,text,sheet))
    const history=el('details')
    history.append(el('summary','','查看作答与订正'))
    items.forEach((row,i)=>row.forEach(mark=>history.append(reviewChoice(text.parts[i][mark.variant],mark.value))))
    root.append(history)
    for (const k of missing) root.append(link(prefix+k,k==='story'?'去做章末情景':'去做第 '+k+' 节','text-link'))
    if (!submitted) {
      const [part,label]={S1:[5,'交出自己的五行纸条'],S2:[4,'封好自己的一页纸'],S3:[5,'存好自己的分钱单'],S5:[1,'接着记满三个月的账']}[id]
      root.append(link(prefix+part,label+' →','text-link'))
    }
    if (book.passed) root.append(el('p','','本章过关。'))
    const next=trials[Number(id.slice(1))]
    root.append(link('trial/'+next.id,'下一章 · '+next.title,'button-primary'))
  }
  return root
}

// S3 和 S4 沿用各自的资料折叠栏和动手步骤。
export function activity(ctx,text,content,fold) {
  return revisedLesson(ctx,text,content.lab,()=>{
    const box=references(ctx,{reviews:content.reviews ?? []})
    if (content.rules) box.append(content.rules)
    if (ctx.id==='S4') box.append(el('p','note','办以前，先看那一次最新的公告。'))
    box.append(fold('资料说明',content.note,...content.sources ?? []))
    return box
  })
}
