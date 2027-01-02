import {revisit} from './revisit.js'
import {textInput} from './widgets.js'
import {answerField} from './assessment.js'
import {feedback} from './tasks.js'
import {currentFrame} from './story.js'
import {confirmTrade} from './dialog.js'
import {money} from './numbers.js'
import {plate,tint,verdict} from './alert.js'
import {el,keepInView} from './dom.js'
import {artAction, artChoices, artFrame, live} from './stock-art.js'

/** @typedef {{story:string, pin?:{key:string,line:string}, reviewKey?:string, step?:number, count?:number, prompt:string, choices:string[], log:string[], replayOnly?:number[],
 * choiceGroup?:{label:string,count:number}, response?:{ok:boolean,text:string}, notePrompt?:string, alternative?:{label:string,text:string},
 * gate?:{correct:number,also?:number[],message:string,rejected?:Record<number,string>,help:import('./story.js').ReviewLink}, checkWork?:boolean, routePassed?:boolean,
 * figure?:(compared:boolean,choose?:(index:number)=>void)=>HTMLElement, plot?:(draft:string[])=>HTMLElement, findings?:string[], materials?:()=>HTMLElement, readings?:{count:number,hint:string},
 * comparison?:{left:number,right:number,unit:string,leftLabel:string,rightLabel:string},
 * swap?:{label:string,choices:number[],note:string,both?:boolean}, work?:import('./tasks.js').Task[], highlight?:string,
 * table?:{head:string[],rows:string[][]}, passedText?:string|((passedRoutes:string[])=>string), checks?:import('./tasks.js').Task[], conclusion?:string,
 * related?:{id:string,part:number,label:string}, help?:{id:string,part:number,label:string}[], order?:(picked:number)=>import('./dialog.js').Order | null, account?:import('./accounts.js').Balance}} StoryFrame */
/** @typedef {{title:string, variants:string[], chooseAtStart?:boolean, steps:number, frame:(variantIndex:number, choices:number[], initial?:string[], originals?:Readonly<Record<string,string>>)=>StoryFrame}} StoryModel */
/** @typedef {{answers:string[],submitted?:boolean,passed?:boolean,expanded?:boolean,note?:string}} Review */
/** @typedef {{variantIndex?:number, originals?:Record<string,string>, choices?:number[], correction?:{key:string,choice:number}, workings?:Record<string,string[]>, reviews?:Record<string,Review>, plan?:import('./decision.js').Decision}} StoryState */

/** @param {NonNullable<StoryFrame['table']>} data */
export function storyTable(data) {
  const table = el('table','grade')
  const head = table.createTHead().insertRow()
  for (const label of data.head) head.append(el('th','',label))
  const body = table.createTBody()
  for (const values of data.rows) {
    const row = body.insertRow()
    values.forEach((value,i)=>row.append(el(i===0?'th':'td','',value)))
  }
  return table
}

/** @param {NonNullable<StoryFrame['comparison']>} pair */
function comparePrices(pair) {
  const chart = el('div','price-gap')
  const maximum = Math.max(pair.left,pair.right,1)
  for (const [label,n] of [[pair.leftLabel,pair.left],[pair.rightLabel,pair.right]]) {
    const track = el('div','price-gap-track')
    const bar = el('i')
    bar.style.inlineSize = Number(n)/maximum*100+'%'
    track.append(bar)
    track.setAttribute('aria-hidden','true')
    chart.append(el('span','',label+' '+money(Number(n),Number.isInteger(n)?0:2)+' '+pair.unit),track)
  }
  return chart
}

/** 同一条路线的验算单独保存。改动上一步后，不拿原来的金额批改新路线。
 * @param {StoryFrame} frame @param {Review} review @param {()=>void} save
 * @param {(compared:boolean)=>void} showFigure
 * @param {Record<string,Review>} reviews */
function checkRoute(frame,review,save,showFigure,reviews) {
  const form = el('form','story-check short-options')
  const result = live(el('p','feedback'))
  const submit = el('button','button-primary full','核对这条路')
  submit.type = 'submit'
  const readings = el('div','number-columns')
  if (frame.readings) {
    readings.setAttribute('role','group')
    readings.setAttribute('aria-label',frame.readings.hint)
    form.append(el('p','note',frame.readings.hint),readings)
  }
  const findings = live(el('div','story-findings'))
  /** @type {HTMLElement|undefined} */
  let materials
  function reveal(show, passed = false) {
    // 补看材料只在答对后展开。重复核对时保留读者打开的文件。
    if (frame.materials) {
      if (passed && !materials) {
        materials = frame.materials()
        form.append(materials)
      }
      if (materials) materials.hidden = !passed
    }
    if (!frame.findings) {
      if (frame.materials) showFigure(show)
      return
    }
    findings.replaceChildren()
    if (show) {
      for (const line of frame.findings) findings.append(el('p','',line))
      if (frame.alternative) {
        const note = el('p','story-alternative',frame.alternative.text)
        const toggle = artAction(frame.alternative.label,()=>{
          review.expanded = !review.expanded
          sync()
          save()
          if (review.expanded) keepInView(note)
        },'secondary')
        function sync() {
          note.hidden = !review.expanded
          toggle.setAttribute('aria-expanded',String(!!review.expanded))
        }
        sync()
        findings.append(toggle,note)
      }
      if (frame.notePrompt) {
        const field=textInput(frame.notePrompt,'route-note')
        field.input.value=review.note??''
        field.input.oninput=()=>{
          review.note=field.input.value
          save()
        }
        findings.append(field.node)
      }
    }
    findings.hidden = !show
    showFigure(show)
  }
  for (const [i,task] of frame.checks.entries()) {
    const compact = frame.readings && i<frame.readings.count
    const group = compact ? readings : form
    group.append(answerField(task,'route-'+i,review.answers[i],value=>{
      review.answers[i] = value
      if (review.submitted) reveal(false)
      review.submitted = false
      result.textContent = ''
      plate(result,null)
      save()
    },true,compact ? task.prompt : ''))
  }
  function grade(fresh=false) {
    const scores = frame.checks.map((task,i)=>feedback(task,review.answers[i] ?? ''))
    const miss = scores.findIndex(s=>s.missing)
    const wrong = scores.findIndex(s=>!s.ok)
    const i = miss>=0 ? miss : wrong
    reveal(miss<0, i<0)
    verdict(result,miss>=0 ? null : wrong<0,fresh)
    if (i>=0) {
      result.textContent = '第 '+(i+1)+' 问，'+scores[i].text
      if (!scores[i].missing && frame.help?.[i]) result.append(' ',revisit(frame.help[i],'章末情景'))
      const input = form.querySelector('input[name=route-'+i+']')
      if (input instanceof HTMLInputElement && form.isConnected) input.focus()
    } else {
      review.passed = true
      // 本次也已通过，按更新后的路线提示还缺哪些练习。旧章仍可直接给一句话。
      const text = typeof frame.passedText==='function'
        ? frame.passedText(Object.keys(reviews).filter(key=>reviews[key]?.passed===true)) : frame.passedText
      result.textContent = '核对通过。'+(text ?? scores.map(s=>s.text.replace('答对了。','')).join(''))
    }
  }
  form.onsubmit = event=>{
    event.preventDefault()
    review.submitted = true
    grade(true)
    save()
  }
  form.append(submit,result)
  if (frame.findings) {
    findings.hidden = true
    form.append(findings)
  }
  if (review.submitted) grade()
  return form
}

/** 先留下自己的计算，选完方向才批改。一份草稿只属于同一家店、同一组假设。
 * @param {HTMLElement} area @param {import('./tasks.js').Task[]} tasks
 * @param {string[]} answers @param {()=>void} save */
function draftNumbers(area,tasks,answers,save,checkWork=false) {
  const message = live(el('p','feedback'))
  tasks.forEach((task,i)=>area.append(answerField(task,'work-'+i,answers[i],value=>{
    answers[i]=value
    message.textContent=''
    plate(message,null)
    save()
  })))
  area.append(message)
  return () => {
    const results = tasks.map((task,i)=>feedback(task,answers[i] ?? ''))
    const missing = results.findIndex(result=>result.missing)
    const index = missing>=0 ? missing : checkWork ? results.findIndex(result=>!result.ok) : -1
    verdict(message,index===-1 || missing>=0 ? null : false)
    if (index===-1) return true
    const task = tasks[index]
    message.textContent = missing>=0 && !task.options ? '请先填「'+task.prompt+'」，单位是'+task.unit+'。' : results[index].text
    const input = area.querySelector('input[name=work-'+index+']')
    if (input instanceof HTMLInputElement) input.focus()
    if (checkWork) keepInView(message)
    return false
  }
}

/** @param {StoryState} state @param {()=>void} save @param {StoryModel} model */
export function vignette(state, save, model) {
  const {node, card, side} = artFrame('这一路发生了什么')
  const title = el('h3', '', model.title)
  const focus = el('div', 'art-vignette-content')
  focus.tabIndex = -1
  const status = live(el('p', 'widget-note'))
  const narrative = el('p', 'art-vignette-story')
  const prompt = el('strong', 'art-vignette-prompt')
  const steps = el('div', 'art-vignette-actions')
  const back = artAction('回到上一步', () => {
    state.choices = current().choices.slice(0, -1)
    render(true)
    save()
  }, 'text')
  const restart = artAction('从头再试', () => {
    state.choices = []
    render(true)
    save()
  }, 'secondary')
  const variants = artChoices('选择另一组情况', model.variants, index => {
    state.variantIndex = index
    state.choices = []
    render(true)
    save()
  })
  const verification = el('div','story-verification')
  const work = el('div','story-working')
  const figure = el('div','story-figure')
  focus.append(status, narrative, figure, work, prompt)
  card.append(title, focus, steps, verification, back, restart, variants.node)

  const current = () => currentFrame(model,state)

  function render(moveFocus = false) {
    const {index, choices, frame} = current()
    const ended = !frame.choices.length
    status.textContent = ended ? '已走完这个情境' : '第 ' + (frame.step ?? choices.length + 1) + ' 步，共 ' + (frame.count ?? model.steps) + ' 步'
    narrative.textContent = frame.story
    if (frame.related) narrative.append(' ',revisit(frame.related,'章末情景'))
    // 相同题组、相同截止日才带回第一次落笔的内容，免得较早的步骤读到后一天。
    if (frame.pin) {
      const originals=state.originals??={}
      const first=originals[frame.pin.key]??=frame.pin.line
      if (first!==frame.pin.line) narrative.append(el('span','note',' 第一次落笔 · '+first))
    }
    const path = [index,...choices]
    const key = path.join('/')+(frame.reviewKey==null?'':'|'+frame.reviewKey)
    const answers = frame.work ? ((state.workings ??= {})[key] ??= []) : []
    function showFigure(compared) {
      figure.replaceChildren()
      figure.hidden = !frame.figure && !frame.plot
      if (frame.plot) figure.append(frame.plot(answers))
      else if (frame.figure) figure.append(frame.figure(compared,i=>steps.querySelectorAll('button')[i]?.click()))
    }
    showFigure(false)
    prompt.textContent = frame.prompt
    work.replaceChildren()
    work.hidden = !frame.work
    const complete = frame.work ? draftNumbers(work,frame.work,answers,()=>{
      if (frame.plot) showFigure(false)
      save()
    },frame.checkWork) : null
    function correctTicket(move) {
      const previous = state.correction
      if (!frame.gate || previous?.key!==key) return
      showFigure(true)
      const tip = live(el('p','feedback'))
      verification.replaceChildren(tip)
      tip.append('你选了「'+frame.choices[previous.choice]+'」。'+(frame.gate.rejected?.[previous.choice]??frame.gate.message),' ',revisit(frame.gate.help,'章末情景'))
      verdict(tip,false,move)
      Array.from(steps.querySelectorAll('button'),(button,i)=>tint(button,i===previous.choice ? false : null))
      if (move) keepInView(tip)
    }
    const actions = frame.choices.map((text, picked) => artAction(text, () => {
      function advance() {
        if (frame.gate && frame.gate.correct!==picked && !frame.gate.also?.includes(picked)) {
          state.correction = {key,choice:picked}
          correctTicket(true)
          save()
          return
        }
        if (complete && !complete()) return
        state.choices = [...choices, picked]
        render(true)
        save()
      }
      const order = frame.order?.(picked)
      if (order) confirmTrade(order,advance,'story')
      else advance()
    }, 'secondary'))
    if (frame.choiceGroup) {
      const {label,count} = frame.choiceGroup
      const group = el('fieldset','art-vignette-choice-group')
      group.append(el('legend','widget-note',label),...actions.slice(0,count))
      steps.replaceChildren(group,...actions.slice(count))
    } else steps.replaceChildren(...actions)
    verification.replaceChildren()
    if (state.correction?.key===key) correctTicket(false)
    else if (state.correction) delete state.correction
    // 有的判断可以当场订正，保留原选后继续查下一份资料。
    if (frame.response && state.correction?.key!==key) {
      const response=live(el('p','feedback',frame.response.text))
      verdict(response,frame.response.ok,moveFocus)
      verification.append(response)
      if (moveFocus) keepInView(response)
    }
    if (frame.highlight) verification.append(el('mark','story-reminder',frame.highlight))
    if (frame.comparison) verification.append(comparePrices(frame.comparison))
    if (frame.swap) {
      const swap = frame.swap
      verification.append(el('p','note',swap.note),artAction(swap.label,()=>{
        state.choices = swap.choices.slice()
        render(true)
        save()
      },'secondary'))
    }
    if (frame.table) verification.append(storyTable(frame.table))
    if (ended && frame.routePassed) {
      const answers = state.workings?.[path.slice(0,-1).join('/')] ?? []
      state.reviews ??= {}
      state.reviews[key] = {answers:[...answers],submitted:true,passed:true}
    }
    if (ended && frame.checks?.length) {
      state.reviews ??= {}
      const review = state.reviews[key] ??= {answers:[]}
      // 已验过的落点属于上一步。换参照后独立判高低，不能沿用价签的选项号。
      const draft = frame.swap?.both ? undefined : state.workings?.[path.slice(0,-1).join('/')]
      if (frame.swap?.both && state.reviews[[index,...frame.swap.choices].join('/')]?.passed) {
        frame.passedText = '同一张图，两个参照都比对了。'
      }
      draft?.forEach((value,i)=>{
        if (value!==review.answers[i]) review.submitted = false
        review.answers[i] = value
      })
      verification.append(checkRoute(frame,review,()=>{
        // 回退一步时，带上刚才在验算区修正的两笔金额。
        draft?.forEach((_,i)=>{ draft[i]=review.answers[i] })
        save()
      },showFigure,state.reviews))
    }
    if (ended && frame.conclusion) verification.append(el('p','stage-end',frame.conclusion))
    // 这里记的是选择经过。各章真正带金额的账单仍用双栏账目。
    const history=frame.log.map((text,step)=>{
      const row=el('div','widget-ledger-row story-log')
      row.append(el('dt','','第 '+(step+1)+' 步'),el('dd','widget-note',text))
      return row
    })
    side.body.replaceChildren(...history)
    if (!history.length) side.body.append(el('dt','widget-note','还没做选择'))
    back.hidden = choices.length === 0
    restart.hidden = !ended
    variants.node.hidden = model.variants.length < 2 || (!ended && !(model.chooseAtStart && !choices.length))
    variants.sync(index)
    if (moveFocus) {
      focus.focus({preventScroll:true})
      if (frame.gate || frame.checkWork || frame.routePassed!=null) keepInView(focus)
    }
  }

  render()
  return node
}
