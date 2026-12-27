import {el,link} from './dom.js'
import {textInput} from './widgets.js'

/** @typedef {{draft:Record<string,string>,saved?:Record<string,string>}} Decision */

const prompts = [
  {key:'when',label:'这笔钱要做什么，什么时候会用到？'},
  {key:'loss',label:'同一条坏消息来时，手里所有投资合起来可能少多少钱？'},
  {key:'instead',label:'这次先不买，钱还能怎么安排？'},
  {key:'pause',label:'出现什么情况就先停手？'},
  {key:'review',label:'哪一天再检查这份计划？'}
]

/** 自评单独存，不把文字长短当成绩。只在学习档案显示主动存下的版本。
 * @param {Decision} decision @param {()=>void} save */
export function decisionSheet(decision,save) {
  const box = el('details','decision-sheet')
  box.append(el('summary','','写一份分散投资计划（选填）'),
    el('p','note','用模拟数字练习。草稿保存在本机，填好五项后可放进学习档案。这份计划不计分。'))
  const form = el('form')
  const note = el('p','feedback')
  note.setAttribute('role','status')
  const fields = prompts.map(({key,label})=>{
    const {node,input} = textInput(label,'plan-'+key)
    input.value = decision.draft[key] ?? ''
    input.oninput = ()=>{
      decision.draft[key] = input.value
      note.textContent = ''
      save()
    }
    form.append(node)
    return input
  })
  const button = el('button','button-secondary full','存到学习档案')
  button.type = 'submit'
  form.onsubmit = event=>{
    event.preventDefault()
    const missing = fields.find(field=>!field.value.trim())
    if (missing) {
      missing.focus()
      note.textContent = '这项还空着。可以先留作草稿，下次接着写。'
      return
    }
    decision.saved = {...decision.draft}
    save()
    note.textContent = '计划已放入本机学习档案。复查时，再看用钱日和能承担的损失有没有变。'
    note.append(' ',link('desk','查看学习档案 →','text-link'))
  }
  form.append(button,note)
  box.append(form)
  return box
}

export function recordedDecision(saved) {
  const sheet = el('details','decision-sheet')
  sheet.append(el('summary','','第 3 阶段 · 我的分散投资计划'))
  for (const {key,label} of prompts) {
    sheet.append(el('p','note',label),el('blockquote','',saved[key]))
  }
  sheet.append(link('story/F10','回去复查计划 →','text-link'))
  return sheet
}
