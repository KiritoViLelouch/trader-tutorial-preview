import {el,link,button} from './dom.js'
import {trials} from './trial-catalog.js'
// 回看模块依赖浏览器里的本机存档。
const {revisit} = typeof document === 'undefined' ? {} : await import('./revisit.js')
import {question,exam} from './trial-three-quiz.js'

export const field = (label,unit,value,error) => ({label,unit,value,error})
export const fill = (part,prompt,hint,fields,why) => ({part,prompt,hint,fields,why})
export const pick = (part,prompt,options,answer,feedback) =>
  ({part,prompt,options,answer,feedback,why:feedback[answer]})

export function fold(title,...children) {
  const details = el('details')
  details.append(el('summary','',title))
  for (const child of children) details.append(typeof child==='string' ? el('p','',child) : child)
  return details
}

export function source(label,url) {
  const a = el('a','text-link',label+' ↗')
  a.href = url
  a.target = '_blank'
  a.rel = 'noopener noreferrer'
  return a
}

const order = [1,2,3,4,5,'story','exam']
const label = step => step==='story' ? '章末小情景' : step==='exam' ? '小考' : '第 '+step+' 节'

/** @param {import('./trial-frame.js').TrialContext} ctx */
export function lesson(ctx,content) {
  const {id,book,state,part,step,unit} = ctx
  const chapter = trials.find(c=>c.id===id)
  const root = el('section','lesson trial-reader')
  const status = el('p','note')
  const onward = el('div','actions')
  const next = order[order.indexOf(part||step)+1]
  const path = 'trial/'+id+'/'
  const progress = el('div','trial-progress')
  progress.setAttribute('role','status')
  root.append(status)
  const go = (screen) => {
    state.screen = screen
    ctx.save()
    ctx.redraw()
  }
  function report() {
    book.passed = order.every(key=>book.sections[key]?.done)
    status.textContent = id+' · '+label(part||step)+' · 模拟数据（'+unit+'）'+(state.done?' · 已完成':'')
    progress.replaceChildren()
    if (book.passed) progress.append(el('strong','','本章过关。五节练习、情景和小考都已完成。'))
    else if (step==='exam' && state.done) {
      progress.append(el('p','','小考已过。再完成以下部分就能过关。'))
      for (const key of chapter.open) if (!book.sections[key]?.done)
        progress.append(link(path+key,label(key)+' →','text-link'))
    }
  }
  function finish(ok) {
    state.done = ok
    report()
    ctx.save()
  }
  if (step==='exam') {
    root.append(el('p','','五节的动手和练习、章末情景、小考六题都通过，本章就过关。自评请先在纸上作答。'),
      exam(ctx,content.questions,finish))
  } else if (step==='story') {
    root.append(el('h2','section-title',content.title),el('p','scene',content.scene),content.lab(ctx,finish))
  } else {
    const screen = state.screen ?? (content.recall ? 'recall' : 'guess')
    const back = (name,to) => button('← '+name,()=>go(to),'text-link')
    const proceed = (name,to) => button(name+' →',()=>go(to),'button-primary')
    if (screen==='recall') {
      root.append(el('h2','section-title','还记得上一章吗？'),
        question(ctx,'recall',content.recall,()=>{}),proceed('进入这一节','guess'))
    } else if (screen==='guess') {
      const enter = proceed('动手试一试','lab')
      enter.hidden = !state.guess?.ok
      root.append(el('p','scene',content.scene),el('h2','section-title','先猜一下'),
        question(ctx,'guess',content.guess,ok=>{
          enter.hidden = !ok
          if (!ok) finish(false)
        }),enter)
      if (content.recall) root.append(back('回忆题','recall'))
    } else if (screen==='lab') {
      const practice = proceed('换一组数练习','practice')
      practice.hidden = !state.ready
      const lab = content.lab(ctx,ok=>{
        state.ready = ok
        practice.hidden = !ok
        if (!ok && state.done) finish(false)
      })
      root.append(back('再看猜题','guess'),el('p','scene',content.intro),lab)
      if (content.rules) root.append(content.rules)
      root.append(practice)
    } else {
      root.append(back('回去动手','lab'),el('p','scene',content.takeaway),
        el('h2','section-title','自己算一次'),question(ctx,'practice',content.practice,finish))
      if (state.practice?.ok && state.ready && state.guess?.ok && !state.done) finish(true)
    }
    const notes = fold('这些话从哪里来',content.note)
    for (const [chapterId,n,name] of content.reviews ?? []) {
      notes.append(revisit({id:chapterId,part:n,label:name},id+' 第 '+part+' 节'))
    }
    if (content.sources) notes.append(...content.sources)
    root.append(notes)
  }
  report()
  if (next && chapter.open.some(key=>key===next)) onward.append(link(path+next,label(next)+' →','text-link'))
  else {
    const following = trials[trials.indexOf(chapter)+1]
    if (step==='exam' && following?.open.some(key=>key===1)) {
      onward.append(link('trial/'+following.id+'/1',following.id+' · '+following.title+' →','text-link'))
    }
    onward.append(link('map/trial-'+id,'回到本章目录 →','text-link'))
  }
  root.append(progress,onward,el('p','note','仅供教学，不构成投资建议。'+
    (id==='S4'?'只用虚构材料，别填任何个人资料。':'比例可改，金额保留到分，百分比保留两位小数。')))
  return root
}
