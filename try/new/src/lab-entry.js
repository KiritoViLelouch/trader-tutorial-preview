import {el} from './dom.js'
import {numericInput,signedEntry} from './widgets.js'
import {feedback} from './tasks.js'
import {judged} from './experiment.js'

/** 一次只核对手边这一行。已填内容随试算一起存；换题时由调用处清空。
 * @typedef {import('./tasks.js').Task} Task
 * @typedef {{values:string[],submitted:boolean}} Entry
 */
export function emptyEntry() {
  return {values:/** @type {string[]} */ ([]),submitted:false}
}

/** @template {Entry} T
 * @param {import('./experiment.js').Experiment} state @param {()=>void} save
 * @param {T} s @param {import('./experiment.js').Change<T>} change
 * @param {string} name @param {Task[]} fields @param {string} [label] */
export function labEntry(state,save,s,change,name,fields,label='核对') {
  const form=el('form','lab-entry')
  const values=s.values.slice()
  const names=fields.map((_,i)=>name+'-'+i)
  const controls=fields.map((task,i)=>{
    const {node,input}=numericInput(task.prompt,task.unit,names[i])
    input.dataset.focus=names[i]
    input.value=values[i]??''
    input.oninput=()=>{
      values[i]=input.value
      state.sample={...s,values:[...values],submitted:false}
      save()
    }
    form.append(task.signed?signedEntry(node,input):node)
    return input
  })
  const send=el('button','button-secondary',label)
  send.type='submit'
  form.append(send)
  const check=()=>fields.map((task,i)=>feedback(task,values[i]??''))
  const incorrect=marks=>{
    const first=marks.findIndex(mark=>mark.missing)
    return first>=0?first:marks.findIndex(mark=>!mark.ok)
  }
  form.onsubmit=e=>{
    e.preventDefault()
    controls.forEach((input,i)=>values[i]=input.value)
    const error=incorrect(check())
    change.answer({...s,values:[...values],submitted:true},names[error])
  }
  const marks=check()
  const error=incorrect(marks)
  const ok=s.submitted&&error<0
  const miss=error>=0&&marks[error].missing
  const message=!s.submitted||ok?'':miss?'先填「'+fields[error].prompt+'」，用右侧的单位。':fields[error].why
  const judgment=!s.submitted||miss?undefined:judged(ok,fields.length>1?'这几格都对了。':'这一格对了。','再核一下「'+fields[error]?.prompt+'」。',names[error])
  return {form,ok,message,judgment}
}
