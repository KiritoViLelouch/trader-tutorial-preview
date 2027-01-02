import {showLabReadings} from './lab-readings.js'
import {el,button,keepInView} from './dom.js'
import {feedback} from './tasks.js'
import {tint,verdict} from './alert.js'
import {numericInput,signedEntry,tone} from './widgets.js'
import {artAction,artChoices,live} from './stock-art.js'

/** @typedef {import('./tasks.js').Task} Task */
/** @typedef {{ok:boolean|null,text:string,field?:string}} Judgment */
/** @typedef {{items:HTMLElement[], result:string, formula?:string, movement?:number, judgment?:Judgment}} Drawing */
/** @template T
 * @typedef {(patch:Partial<T>,focus?:string)=>void} Apply */
/** @template T
 * @typedef {Apply<T> & {answer:Apply<T>}} Change */

/** 把批改和说明分开。保存的只有操作，重看时重新算，绝不根据文案或颜色猜对错。
 * @param {boolean} ok @param {string} yes @param {string} no @param {string} [field]
 * @returns {Judgment} */
export function judged(ok,yes,no,field) {
  return {ok,text:ok?yes:no,field}
}
/** 没填、没选或写法不对，都还不能判。只在旁边提示，不铺屏，也不变红。
 * @param {string} text @param {string} [field] @returns {Judgment} */
export const unanswered = (text,field) => ({ok:null,text,field})
/** @typedef {{sample?:Record<string,any>, past?:Record<string,any>[], filling?:boolean, choiceOnly?:boolean,
 *    draft?:string, reply?:string, tried?:boolean}} Experiment */

/** 价格、日历和格子用稳定的按键名，重画后键盘焦点留在同一项。 */
export function action(name, label, perform, main = false) {
  const item = artAction(label,perform,main ? 'main' : 'secondary')
  item.dataset.focus = name
  return item
}

export function row(...items) {
  const group = el('div','bench-actions')
  group.append(...items)
  return group
}

/** 同一选择的几个快捷键，例如同一个时间的前调和后调。 */
export function adjusters(label,...keys) {
  const group=row(...keys)
  group.setAttribute('role','group')
  group.setAttribute('aria-label',label)
  return group
}

/** @template T
 * @param {string} label @param {T[]} values @param {T} selected
 * @param {(value:T)=>void} change @param {(value:T)=>string} [display] */
export function switches(label,values,selected,change,display=String) {
  const group = row(...values.map((value,i)=>{
    const item = action(label+i,display(value),()=>change(value))
    item.setAttribute('aria-pressed',String(value === selected))
    return item
  }))
  group.setAttribute('role','group')
  group.setAttribute('aria-label',label)
  return group
}

/** 在动手区切到第二个例子，草稿与第一例的操作分别保留。 */
export function missingNumber(task, state, save) {
  const form = el('form','fill-one')
  const {node,input} = numericInput('补上这格',task.unit,'gap')
  input.value = state.draft ?? ''
  input.setAttribute('aria-label',task.prompt + ' 单位' + task.unit)
  const send = el('button','button-secondary','核对')
  send.type = 'submit'
  const reply = live(el('p','feedback',state.reply ?? ''))
  input.oninput = () => {
    state.draft = input.value
    state.reply = reply.textContent = ''
    judge(null)
    save()
  }
  function judge(mark,fresh=false) {
    const ok = !mark || mark.missing ? null : mark.ok
    verdict(reply,ok,fresh)
    tint(form,ok)
  }
  if (state.reply) judge(feedback(task,state.draft ?? ''))
  form.onsubmit = event => {
    event.preventDefault()
    const mark = feedback(task,input.value)
    state.reply = reply.textContent = mark.text
    judge(mark,true)
    if (mark.missing) input.focus()
    keepInView(reply)
    save()
  }
  form.append(el('strong','',task.prompt),el('p','note',task.hint),
    task.hint?.includes('负数') ? signedEntry(node,input) : node,send,reply)
  return form
}

/** 存操作前的选择，不把推导值写进档案。两种例子共用一块课文窗。
 * @template {Record<string,any>} T
 * @param {Experiment} state @param {()=>void} save @param {T} initial @param {Task|null} gap
 * @param {(sample:T,change:Change<T>,
 *    preview:(patch:Partial<T>)=>void)=>Drawing} draw
 * @param {(sample:T)=>boolean} [ready] 看到关键结果，再开放讲解和练习。
 * @param {{resultOnChart?:boolean,locked?:boolean}} [options] 图中已直接呈现结果时，保持图在原位。 */
export function experiment(state,save,initial,gap,draw,ready = () => true,{resultOnChart=false,locked=false} = {}) {
  const shell = el('section','widget-card art-card bench')
  const example = el('div','bench-example')
  const surface = el('div','bench-surface')
  if (state.choiceOnly) gap = null
  const tabs = gap && artChoices('选择例子',['动手试试','补一格'],index=>{
    state.filling = index === 1
    show()
    save()
  },true)
  const formula = el('p','bench-formula')
  const sentence = live(el('p','bench-result'))
  const fill = gap && missingNumber(gap,state,save)
  const past = state.past ??= []
  const back = button('退一步',()=>{
    if (!past.length) return
    state.sample = past.pop()
    render()
    save()
  },'practice-reset')
  const reset = button('重新试',()=>change(initial),'practice-reset')
  const actions = el('div','bench-history')
  actions.append(back,reset)
  example.append(surface,formula,sentence)
  // 签名后的回单只读。模拟账户的草稿可以重填，不能用练习的历史键改签。
  if (!locked) example.append(actions)
  // 大多数操作只动一行。需要时只露出新的结果，不在拖动中抢走手势。
  if (!resultOnChart) {
    surface.addEventListener('click',event=>{
      if (event.target instanceof Element && event.target.closest('button')) keepInView(sentence)
    })
    surface.addEventListener('change',()=>keepInView(sentence))
    surface.addEventListener('lostpointercapture',event=>{
      // 触屏轻点也会隐式捕获。在 click 前滚动，会把手指下的按钮换成别的控件。
      if (event.pointerType==='touch' && event.target instanceof Element &&
          event.target.closest('button,select,label,input:not([type="range"]),textarea,a')) return
      keepInView(sentence)
    })
  }
  actions.addEventListener('click',()=>keepInView(sentence))
  surface.addEventListener('input',event=>{
    const field=event.target
    if (!(field instanceof HTMLInputElement) || !field.dataset.verdict) return
    tint(field,null)
    sentence.textContent=field.dataset.recheck??'新答案待核对。'
  })
  if (fill) shell.append(tabs.node,example,fill)
  else shell.append(example)

  function show() {
    if (!fill) return
    example.hidden = !!state.filling
    fill.hidden = !state.filling
    tabs.sync(state.filling ? 1 : 0)
  }
  // 只有题目的提交动作带这个标记。换例、拖动、退一步和刷新都只还原牌子。
  const updates = Object.assign(change,{answer:(patch,focus='')=>change(patch,focus,true)})
  function change(patch,focus = '',submitted = false) {
    const previous = state.sample ?? initial
    const next = {...previous,...patch}
    if (!locked && JSON.stringify(previous)!==JSON.stringify(next)) {
      past.push(structuredClone(previous))
      if (past.length>60) past.shift()
    }
    state.sample = next
    if (ready(/** @type {T} */ (next))) state.tried = true
    render(focus,next,submitted)
    save()
  }
  // 手指移动时只借用临时值重画。松手才存一笔，取消时用空补丁还原。
  function preview(patch) {
    render('',{...(state.sample ?? initial),...patch})
  }
  function render(target = '', sample = state.sample ?? initial, submitted = false) {
    const active = document.activeElement
    const key = target || (active instanceof HTMLElement && surface.contains(active) ? active.dataset.focus : '')
    const {items,result,formula:sum,movement,judgment} = draw(/** @type {T} */ (sample),updates,preview)
    // 只换发生变化的部分。拖动年份时保留滑块本身，避免浏览器中断手势。
    for (const [i,item] of items.entries()) {
      const current = surface.children[i]
      if (!current) surface.append(item)
      else if (current !== item) current.replaceWith(item)
    }
    while (surface.childElementCount > items.length) surface.lastElementChild.remove()
    showLabReadings(surface)
    formula.hidden = !sum
    formula.textContent = sum ?? ''
    sentence.textContent = result
    if (judgment) {
      const mark = el('span','answer-mark',judgment.text)
      verdict(mark,judgment.ok,submitted)
      sentence.prepend(mark)
      // 按钮下面先见批改，再看算式。操作已被下一步替换时不给新按钮上色。
      if (sentence.previousElementSibling!==surface) surface.after(sentence)
      if (judgment.field) {
        const picked = Array.from(surface.querySelectorAll('[data-focus]'))
          .find(n=>n.getAttribute('data-focus')===judgment.field)
        if (picked instanceof HTMLElement) tint(picked,judgment.ok)
      }
      if (submitted) keepInView(mark)
    } else if (sentence.previousElementSibling!==formula) formula.after(sentence)
    if (movement!=null) sentence.dataset.tone = tone(movement)
    else sentence.removeAttribute('data-tone')
    back.setAttribute('aria-disabled',String(!past.length))
    if (key && (target || !surface.contains(active))) {
      const all = Array.from(surface.querySelectorAll('button,input,textarea,select,[role=slider]'))
      const picked = all.find(n => n.getAttribute('data-focus')===key) ?? all[0]
      if (picked instanceof HTMLElement && picked!==active) picked.focus({preventScroll:true})
    }
  }
  show()
  render()
  return shell
}
