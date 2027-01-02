import {plate} from './alert.js'
import {el,button,keepInView} from './dom.js'
import {action,adjusters,switches} from './experiment.js'
import {marketSketch} from './market-chart.js'
import {reply} from './response-scenes.js'

/** @param {string} title @param {import('./market-chart.js').ChartView} view
 * @param {string} say @param {string} why */
export function showChoice(title,view,say,why) {
  return reply({kind:'custom',title,render:()=>marketSketch({...view,alt:view.alt??title+'。'+say})},say,why)
}

/** @template T
 * @param {string} name @param {T[]} options @param {T} selected
 * @param {(option:T)=>void} change @param {(item:T)=>string} [describe] */
export function selectOne(name,options,selected,change,describe=String) {
  const list=el('select','chart-select')
  list.dataset.focus=name
  list.setAttribute('aria-label',name)
  for (const item of options) {
    const option=el('option','',describe(item))
    option.selected=item===selected
    list.append(option)
  }
  list.onchange=()=>change(options[list.selectedIndex])
  return list
}

/** @template T
 * @param {string} name @param {T[]} options @param {T} selected
 * @param {(option:T)=>void} change @param {(item:T)=>string} [describe] */
export function wrappingSelect(name,options,selected,change,describe=String) {
  const menu=selectOne(name,options,selected,change,describe)
  menu.classList.add('wrapping-select')
  if (CSS.supports('appearance','base-select')) return menu

  // 有些手机上的原生菜单只能显示一行。仍由它负责选取，另把选中的整句话排出来。
  const holder=el('div','wrapping-select-field')
  const line=el('span','chart-select',describe(selected))
  line.setAttribute('aria-hidden','true')
  holder.append(line,menu)
  return holder
}

/** @param {string} title @param {string|HTMLElement} text */
export function more(title,text) {
  const panel=el('details','chart-more')
  panel.setAttribute('name','lesson-note')
  panel.append(el('summary','',title),typeof text==='string'?el('p','note',text):text)
  return panel
}

/** 不预报结局。一次只开一条，换路时从同一处重新分开。
 * @param {number} sign @param {(value:number)=>void} pick */
export function branches(sign,pick,period='下一天') {
  return sign ? switches('换一种走势',[1,-1,0],sign,pick,n=>n===1?'看收盘价更高的例子':n===-1?'看收盘价更低的例子':'盖回去') :
    adjusters('选'+period+'的收盘方向',action('higher',period+'收盘价更高',()=>pick(1)),action('lower',period+'收盘价更低',()=>pick(-1)))
}

/** 第一次点猜题时保留全部选项和演示。开始动手后让出画图的位置，随时可原地改选。
 * @param {HTMLElement} intro @param {HTMLElement} guess @param {HTMLElement} lab
 * @param {import('./progress.js').SectionProgress} record
 * @param {import('./tasks.js').Task} task @param {()=>void} save
 * @param {boolean} [restoreToggle] */
export function foldAnswered(intro,guess,lab,record,task,save,restoreToggle=record.tried) {
  const scene=intro.querySelector('p.scene')
  const toggle=button('再看开头猜题',()=>{
    const show=guess.hidden
    record.guessOpen=show
    update(show)
    save()
    if (show) keepInView(guess)
  },'guess-toggle')
  toggle.hidden=true
  guess.before(toggle)
  function update(show) {
    toggle.hidden=false
    toggle.setAttribute('aria-expanded',String(show))
    const i=Number(record.guess)
    plate(toggle,show?null:i===task.answer)
    toggle.textContent=show?'收起开头猜题':'你选了“'+task.options[i]+'” · 展开改选'
    guess.hidden=!show
    if (scene instanceof HTMLElement) scene.hidden=!show
    const lead=intro.querySelector('p.lead')
    if (lead instanceof HTMLElement) lead.hidden=!show
  }
  if (restoreToggle && record.guess!=null) update(!!record.guessOpen)
  return () => {
    if (guess.hidden || record.guess==null) return
    const pane=lab.closest('#page')
    const top=lab.getBoundingClientRect().top
    record.guessOpen=false
    update(false)
    // 保持手指下的按钮在同一个地方。
    if (pane) pane.scrollTop+=lab.getBoundingClientRect().top-top
    save()
  }
}

/** 移到独立练习核对时，窄屏给批语留出位置。保留原节点和当前结论，
 * 再展开仍是刚才的图、已选条件和算到的那一格。
 * @param {HTMLElement} lab @param {HTMLElement} exercise */
export function foldWorkedExample(lab,exercise) {
  const surface=lab.querySelector('.bench-surface')
  if (!(surface instanceof HTMLElement)) return
  const toggle=button('',()=>setFolded(!surface.hidden),'guess-toggle')
  toggle.hidden=true
  surface.before(toggle)
  const setFolded=folded=>{
    surface.hidden=folded
    toggle.hidden=false
    toggle.setAttribute('aria-expanded',String(!folded))
    toggle.textContent=folded?'展开刚才的试算':'收起试算，留下结果'
    if (!folded) keepInView(toggle)
  }
  // 在批改前先让出空间，由答题卡照常把反馈滚入视野。
  exercise.addEventListener('submit',()=>{
    const pane=lab.closest('#page')
    if (toggle.hidden&&pane&&pane.clientWidth<600&&pane.scrollHeight>2*pane.clientHeight) {
      setFolded(true)
    }
  },true)
}
