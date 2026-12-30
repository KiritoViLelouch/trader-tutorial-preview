import {plate,verdict} from './alert.js'
import {el,button,keepInView} from './dom.js'
import {money} from './numbers.js'
import {artChoices,live} from './stock-art.js'
import {currentFrame} from './story.js'
import {answerField,foundationChoices} from './assessment.js'
import {feedback} from './tasks.js'
import {balancePath} from './balance-path.js'
import {checkField} from './self-art.js'
import {chooseReason,deepest,journalReport,meanTask,netTask,reportStory,numberIssue,rightPeak,sheetIssue,textIssue} from './methods-story.js'

/** @typedef {import('./methods-story.js').Report} Report */
/** @typedef {import('./methods-story.js').Worksheet} Worksheet */
/** @typedef {{draft:string,correct:boolean,peak?:number,low?:number}} Reading */
/** @typedef {import('./story-end.js').StoryState & {
 *   readings?:Record<string,Reading>,sheets?:Record<string,Worksheet>}} SheetState */
const note = text=>el('p','note',text)
const signed = n=>money(n,0,true)

function worksheetForm(label) {
  const form = el('form','story-check check-step')
  const submit = el('button','button-primary',label)
  submit.type = 'submit'
  const message = live(el('p','feedback'))
  form.append(submit,message)
  form.oninput = ()=>{
    message.textContent=''
    plate(message,null)
  }
  return {form,message}
}

/** 先只给选中的一行，平均数算对才显示两行。
 * @param {Report} report @param {number} column @param {boolean} show */
function figures(report,column,show) {
  const table = el('table','report-original')
  table.append(el('caption','',report.label+' · 每笔盈亏（元）'))
  const head = table.createTHead().insertRow()
  for (const title of ['费用','一','二','三','四',...(show?['平均']:[])]) head.append(el('th','',title))
  const body = table.createTBody()
  function line(label,values,mean) {
    const row = body.insertRow()
    const title = el('th','',label)
    title.scope = 'row'
    row.append(title)
    for (const n of values) row.append(el('td','',signed(n)))
    if (show) row.append(el('td','',signed(mean)))
  }
  if (show || column===0) line('未扣',report.raw,report.before.average)
  if (show || column===1) line('已扣',report.net,report.after.average)
  return table
}

/** @param {HTMLElement} area @param {Report} report @param {number} column
 * @param {Reading} reading @param {()=>void} save @param {(key?:string)=>void} render @param {boolean} [fresh] */
function readFigures(area,report,column,reading,save,render,fresh=false) {
  const task = meanTask(report,column)
  const shown = reading.correct && feedback(task,reading.draft).ok
  area.append(figures(report,column,shown))
  if (!shown) {
    const {form,message} = worksheetForm('核对这一行')
    form.prepend(answerField(task,'firstMean',reading.draft,value=>{
      reading.draft = value
      save()
    }))
    form.onsubmit = event=>{
      event.preventDefault()
      const mark = feedback(task,reading.draft)
      if (!mark.ok) {
        message.textContent = mark.text
        verdict(message,mark.missing ? null : false)
        keepInView(message)
        return
      }
      reading.correct = true
      save()
      render('drawdown-prompt')
    }
    area.append(form)
    return false
  }
  const {path} = report
  const peak = reading.peak
  const findingLow = peak!=null && rightPeak(report,peak)
  const low = findingLow && reading.low>peak && reading.low<path.balances.length ? reading.low : null
  const noDropPicked = reading.low===0
  const correct = noDropPicked ? deepest(report,0)
    : low!=null && path.peaks[low]===path.balances[peak] && deepest(report,low)

  function update() {
    save()
    render('drawdown-prompt')
  }
  function pick(index) {
    if (findingLow) reading.low = index
    else {
      delete reading.low
      reading.peak = index
    }
    update()
  }

  let message = '最大一段跌幅从哪里开始？先点下跌前的高点，起点也能选。'
  let mark = null
  if (noDropPicked) {
    mark = correct
    message = correct ? '找对了。余额从没跌到此前最高额以下。'
      : '有一笔结束时低于此前最高额。从左往右找，看下跌前余额到过哪里。'
  } else if (findingLow) {
    const high = path.balances[peak]
    if (low==null) {
      message = '高点找到了，是 '+high+' 元。再点它后面跌到的低点。'
    } else {
      mark = correct
      const end = path.balances[low]
      message = correct ? '找对了。从 '+high+' 元跌到 '+end+' 元。下一步用少掉的钱除以高点的余额。'
        : end>=high ? '这里的余额没有低过你选的高点。再找一找。'
        : '这个点还不是这段跌幅最大的低点。比较高点之后的余额，再点一次。'
    }
  } else if (peak!=null) {
    mark = false
    message = peak===path.balances.length-1
      ? '这个点后面没有记录了。往前找，看哪一段先到高处、再往下跌。'
      : '再比较每次下跌。少掉的钱占下跌前最高余额的比例，哪一次最大？'
  }
  const prompt = live(el('p','feedback',message))
  prompt.tabIndex = -1
  prompt.dataset.focus = 'drawdown-prompt'
  verdict(prompt,mark,fresh)
  area.append(note('四笔共扣 '+4*report.fee+' 元。用扣费后的连续余额量回撤。'),
    prompt,balancePath({...path,steps:4,selected:findingLow ? low : peak ?? null},pick,
      {peak:findingLow ? peak : null}))
  if (findingLow) {
    area.append(button('改选高点',()=>{
      delete reading.peak
      delete reading.low
      update()
    }))
  } else {
    const noDrop = button('没有回撤',()=>{
      delete reading.peak
      reading.low = 0
      update()
    })
    noDrop.dataset.focus = 'no-drop'
    noDrop.setAttribute('aria-pressed',String(noDropPicked))
    area.append(noDrop)
  }
  if (fresh) keepInView(prompt)
  return correct
}

/** @param {HTMLElement} area @param {Report} report @param {SheetState} state
 * @param {number[]} choices @param {string} key @param {()=>void} save @param {(key?:string)=>void} render */
function writePlan(area,report,state,choices,key,save,render) {
  const trial = choices[3]===2
  const fields = (state.sheets ??= {})[key] ??= {
    mean:'',drop:'',followed:'',rate:'',budget:trial?'':'0',reason:'',stop:''
  }
  const {label,after,path,actions} = report
  const summary = label+'，净合计 '+signed(after.net)+' 元。'
  area.append(el('strong','',summary+'这四笔只说明本段结果。'))
  const passed = state.reviews?.[key]?.passed
  if (passed && fields.confirmed && !sheetIssue(report,choices,fields)) {
    const pass = live(el('p','answer-mark','数字已核对，文字已由你自查。'))
    pass.tabIndex = -1
    pass.dataset.focus = 'plan-result'
    plate(pass,true)
    area.append(pass,note('净平均每笔 '+signed(after.average)+' 元，最大回撤 '+
      money(report.drop,report.drop?2:0)+'%。照做 '+report.followed+' 次，执行率 '+report.rate+'%。'),
      el('p','bench-formula','模拟一股的试算金额为 '+fields.budget+' 元。'),
      note('你写的理由 · '+fields.reason),
      note('你写的停下条件 · '+fields.stop),
      note('共同基础到这里结束。你可以继续模拟，也可以暂不交易。'),foundationChoices())
    return
  }
  if (passed) area.append(note('此前的完成记录已保留。可以在下面补做文字自查。'))
  const {form,message} = worksheetForm('核对这条路')
  const confirm = el('input')
  confirm.type = 'checkbox'
  confirm.checked = fields.selfChecked===true
  confirm.onchange = ()=>{
    fields.selfChecked = confirm.checked
    save()
  }
  const agreement = el('label','note')
  agreement.append(confirm,' 我已核对依据，也能在下单前判断该不该停。')
  const update = key=>value=>{
    if (fields[key]===value) return
    fields[key] = value
    if (key==='reason' || key==='stop') {
      fields.selfChecked = false
      confirm.checked = false
    }
    save()
  }
  const numbers = el('div','audit-counts')
  numbers.append(checkField('最大回撤（%）','drop',fields.drop,update('drop'),true),
    checkField('照做几次','followed',fields.followed,update('followed'),true),
    checkField('执行率（%）','rate',fields.rate,update('rate'),true))
  if (trial) numbers.append(checkField('模拟试算含费金额（0 或 11 元）','budget',fields.budget,update('budget'),true))
  form.prepend(answerField(netTask(report),'mean',fields.mean,update('mean')),
    note('余额（元）'+path.balances.join(' → ')+'。最大回撤用少掉的金额除以此前最高额，填百分数，四舍五入到两位小数。'),
    note('四次决定依次为'+actions.join('、')+'。执行率用照做次数除以 4，填整数百分数。'),numbers,
    el('strong','','文字自查'),
    note('有具体依据吗？例如准备核对新段实际扣费回单。'),
    checkField(chooseReason[choices[3]],'reason',fields.reason,update('reason')),
    note('下单前就能判断吗？例如没写退出条件就先不下单。'),
    checkField('下一笔若没有事先记录哪一项，就只记观察？','stop',fields.stop,update('stop')),agreement)
  form.onsubmit = event=>{
    event.preventDefault()
    const issue = numberIssue(report,choices,fields)
    if (issue) {
      message.textContent = issue
      const complete=[fields.mean,fields.drop,fields.followed,fields.rate,fields.budget].every(n=>n.trim())
      verdict(message,complete?false:null)
      keepInView(message)
      return
    }
    const review = textIssue(fields,choices)
    if (review) {
      message.textContent = '数字已核对，文字待自查。'+review
      verdict(message,null)
      keepInView(message)
      return
    }
    fields.confirmed = true
    const reviews = state.reviews ??= {}
    reviews[key] = {answers:[fields.mean,fields.drop,fields.followed,fields.rate,fields.budget],submitted:true,passed:true}
    save()
    render('plan-result')
    const result = area.querySelector('[data-focus="plan-result"]')
    if (result instanceof HTMLElement) keepInView(result)
  }
  area.append(form)
  if (passed) area.append(foundationChoices())
}

/** 选行和指高低点的草稿以日记和费用口径为键。不同安排的复查依据互不覆盖。
 * @param {SheetState} state @param {()=>void} save */
export function scoreSheet(state,save) {
  const card = el('section','widget-card art-card score-sheet')
  const area = el('div','sheet-content')
  area.tabIndex = -1
  const change = (choices,index=currentFrame(reportStory,state).index)=>{
    state.variantIndex = index
    state.choices = choices
    save()
    render()
  }
  const groups = artChoices('选择另一组情况',reportStory.variants,index=>change([],index))
  const back = button('回到上一步',()=>change(currentFrame(reportStory,state).choices.slice(0,-1)),'text-link')
  const restart = button('从头再试',()=>{
    state.readings = {}
    state.sheets = {}
    change([])
  })
  const controls = el('div','bench-actions')
  controls.append(back,restart)
  card.append(el('h3','',reportStory.title),groups.node,area,controls)

  function render(focus='step') {
    const {index,choices,frame} = currentFrame(reportStory,state)
    const count = choices.length
    const key = [index,...choices].join('/')
    const report = journalReport(index,choices[0])
    back.disabled = !count
    groups.sync(index)
    const step = count===4?'第 4 步 · 核对安排':'第 '+(count+1)+' 步，共 4 步'
    area.replaceChildren(el('p','widget-note',step),el('p','art-vignette-story',frame.story))
    let ready = true
    if (count===2) {
      const reading = (state.readings ??= {})[key] ??= {draft:'',correct:false}
      ready = readFigures(area,report,choices[1],reading,save,render,focus!=='step')
    }
    if (!ready) area.firstElementChild.textContent = '第 2 步 · 先算平均，再找高低点'
    if (count===3 && choices[2]===0) {
      const warning=note('这次判断只用了旧记录。')
      verdict(warning,false,focus==='judgment')
      area.append(warning,button('改写日记',()=>change(choices.slice(0,2))))
    } else if (count===4) {
      writePlan(area,report,state,choices,key,save,render)
    } else if (ready) {
      const actions = el('div','art-vignette-actions')
      frame.choices.forEach((text,i)=>actions.append(button(text,()=>{
        if (count===2 && i===0) {
          state.choices=[...choices,i]
          save()
          render('judgment')
        } else change([...choices,i])
      })))
      area.append(el('strong','art-vignette-prompt',frame.prompt),actions)
    }
    if (focus) {
      const target = area.querySelector('[data-focus="'+focus+'"]')
      if (target instanceof HTMLElement) target.focus({preventScroll:true})
      else area.focus()
    }
  }
  render('')
  return card
}
