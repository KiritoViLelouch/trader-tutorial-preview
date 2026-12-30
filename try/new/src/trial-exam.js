import {el,button,link,keepInView} from './dom.js'
import {ask} from './dialog.js'
import {verdict} from './alert.js'
import {exercise,updatePass,trialReview} from './trial-lesson.js'
import {trials} from './trial-catalog.js'

/** @typedef {import('./trial-frame.js').TrialContext} Context
 * @typedef {{prompt:string,example:string,criteria:string[]}} SelfQuestion
 * @typedef {import('./tasks.js').Task & {section:number}} ExamTask
 */

/** @param {Context} ctx @param {ExamTask[][]} questions @param {SelfQuestion[]} reflections */
export function paper(ctx,questions,reflections) {
  const {state,book} = ctx
  const node = el('section','trial-lesson stack')
  const sheet = state.sheet ??= {}
  const redraw = ()=>{
    updatePass(ctx)
    ctx.save()
    ctx.redraw()
  }
  const prefix = 'trial/'+ctx.id+'/'
  const title = el('h2','','小考 · '+(ctx.id==='S1'?'查证据':'查决定'))
  node.append(title)
  if (!sheet.objective) {
    node.append(el('p','note','先做五道客观题，再写一句自己核对。答对的保留，答错只换这一题。'),
      exercise(ctx,questions,sheet,()=>{sheet.objective=true;redraw()},true))
    return node
  }

  const turn = sheet.turn ?? 0
  const reflection = reflections[turn%reflections.length]
  const checked = sheet.checked ??= []
  const status = el('p','feedback')
  status.setAttribute('role','status')
  if (!state.done) {
    node.append(el('h3','','第 6 题 · 自己核对'),el('p','note','模拟数据 · '+ctx.unit),
      el('p','',reflection.prompt))
    if (!sheet.committed) {
      const writing = el('label','stack','写下原话，不填姓名或账号')
      const draft = el('textarea','trial-writing')
      draft.rows = 4
      draft.maxLength = 600
      draft.value = sheet.text ?? ''
      draft.oninput = ()=>{sheet.text=draft.value;ctx.save()}
      writing.append(draft)
      node.append(writing,status,button('写好了，逐项自查',()=>{
        if (!draft.value.trim()) {
          status.textContent = '先写一句，再看核对项。'
          draft.focus()
          return
        }
        sheet.committed = true
        redraw()
      },'button-primary'))
      return node
    }
    node.append(el('p','trial-saved','我写的是「'+sheet.text+'」'),el('p','','参考写法可以是「'+reflection.example+'」'))
    const list = el('fieldset','trial-self')
    list.append(el('legend','','只勾原话里已经写到的内容'))
    reflection.criteria.forEach((criterion,i)=>{
      const label = el('label')
      const input = el('input')
      input.type = 'checkbox'
      input.checked = !!checked[i]
      input.onchange = ()=>{
        checked[i] = input.checked
        status.textContent = ''
        verdict(status,null,false)
        ctx.save()
      }
      label.append(input,criterion)
      list.append(label)
    })
    node.append(list,status,button('记录自查',()=>{
      if (!reflection.criteria.every((_,i)=>checked[i])) {
        status.textContent = '原话还有缺项。看过参考写法后，换一组材料再写。'
        verdict(status,false)
        keepInView(status)
        return
      }
      state.done = true
      redraw()
    },'button-primary'),button('有遗漏，换题重写',()=>{
      const past = sheet.earlier ??= []
      past.push({text:sheet.text,turn,checked:[...checked]})
      Object.assign(sheet,{turn:turn+1,text:'',checked:[],committed:false})
      redraw()
    }),trialReview(ctx,ctx.id,5,'回看第 5 节'))
    return node
  }

  const attempts = sheet.marks.flatMap(mark=>mark.history)
  const misses = attempts.filter(a=>!a.ok).length
  node.append(el('h3','','客观题 5 / 5 · 已完成自查'),
    el('p','',misses?'保留了答对的题。另有 '+misses+' 次错答，已用新材料重做。':'五道题第一次都答对了。'),
    el('p','trial-saved',sheet.text))
  const history = el('details')
  history.append(el('summary','','查看作答与订正'))
  sheet.marks.forEach((mark,i)=>{
    for (const entry of mark.history) {
      const task = questions[i][entry.turn%questions[i].length]
      const first = task.options?.[Number(entry.answer)] ?? entry.answer
      const answer = [first,...entry.otherDrafts ?? []].join('、')
      history.append(el('p','',task.prompt),el('p','note','我答「'+answer+'」 · '+(entry.ok?'答对':'待纠正')+'。'+task.why))
    }
  })
  node.append(history)
  const missing = [1,2,3,4,5,'story'].filter(key=>!book.sections[key]?.done)
  if (missing.length) {
    node.append(el('p','','本章还差以下练习或情景。'))
    for (const key of missing) node.append(link(prefix+key,key==='story'?'章末小情景 →':'第 '+key+' 节 →','text-link'))
  } else if (!book.passed) {
    node.append(link(prefix+(ctx.id==='S1'?5:4),ctx.id==='S1'?'交出自己的五行纸条 →':'封存自己的六栏决定 →','text-link'))
  } else {
    node.append(el('p','','本章过关。练习、情景和小考都已核对。'))
  }
  const next = trials[ctx.id==='S1'?1:2]
  if (next.open.length) node.append(link('trial/'+next.id,'下一章 · '+next.title,'button-primary'))
  else node.append(link('map/trial','回到自己试一次','text-link'))
  node.append(button('重新做一份',()=>ask({
    title:'重新做小考？',text:'这份答卷会保留。新卷完成前，本章显示在读。',accept:'重新做'
  },()=>{
    const history = state.history ??= []
    history.push(sheet)
    state.sheet = {}
    state.done = false
    redraw()
  })))
  return node
}
