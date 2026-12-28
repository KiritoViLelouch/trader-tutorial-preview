import {plate,verdict} from './alert.js'
import {el,button,keepInView} from './dom.js'
import {money} from './numbers.js'
import {artChoices,live} from './stock-art.js'
import {currentFrame} from './story.js'
import {answerField,foundationChoices} from './assessment.js'
import {feedback} from './tasks.js'
import {balancePath} from './balance-path.js'
import {checkField} from './self-art.js'
import {chooseReason,deepest,journalReport,meanTask,netTask,reportStory,sheetIssue} from './methods-story.js'

/** @typedef {import('./methods-story.js').Report} Report */
/** @typedef {import('./methods-story.js').Worksheet} Worksheet */
/** @typedef {{draft:string,correct:boolean,low?:number}} Reading */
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
    const {form,message} = worksheetForm('核对这一列')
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
      render()
    }
    area.append(form)
    return false
  }
  const picked = reading.low
  const correct = deepest(report,picked)
  const pick = value=>{
    reading.low = value
    save()
    render(value?'balance-point-'+value:'no-drop')
  }
  const noDrop = button('没有回撤',()=>pick(0))
  noDrop.dataset.focus='no-drop'
  noDrop.setAttribute('aria-pressed',String(picked===0))
  const result = correct ? (picked===0?'每一步都创了新高。':'找到了。从 '+report.path.high+' 元跌到 '+report.path.low+' 元。') :
    '用每一笔的余额和当时的最高额比一比。没有低于最高线时，选“没有回撤”。'
  area.append(note('四笔共扣 '+4*report.fee+' 元。按已扣费一行，从 100 元出发，点出回撤最深的低处。'),
    balancePath({...report.path,steps:4,selected:picked || null},pick),noDrop)
  if (picked!=null) {
    const reply = live(el('p','feedback',result))
    verdict(reply,correct,fresh)
    area.append(reply)
    if (fresh) keepInView(reply)
  } else {
    const mean=note('平均数对了。')
    plate(mean,true)
    area.append(mean)
  }
  return correct
}

/** @param {HTMLElement} area @param {Report} report @param {SheetState} state
 * @param {number[]} choices @param {string} key @param {()=>void} save @param {()=>void} render */
function writePlan(area,report,state,choices,key,save,render) {
  const trial = choices[3]===2
  const fields = (state.sheets ??= {})[key] ??= {
    mean:'',drop:'',followed:'',rate:'',budget:trial?'':'0',reason:'',stop:''
  }
  const {label,after,path,actions} = report
  const summary = label+'，净合计 '+signed(after.net)+' 元。'
  area.append(el('strong','',summary+'这四笔只说明本段结果。'))
  if (state.reviews?.[key]?.passed && !sheetIssue(report,choices,fields)) {
    const pass=live(el('p','answer-mark','核对通过。'))
    plate(pass,true)
    area.append(pass,note('净平均每笔 '+signed(after.average)+' 元，最大回撤 '+
      money(report.drop,report.drop?2:0)+'%。照做 '+report.followed+' 次，执行率 '+report.rate+'%。'),
      el('p','bench-formula','第一笔设为 '+fields.budget+' 元。'+fields.reason+'。下一笔若没有事先记录'+fields.stop+'，就只记观察。'),
      note('共同基础到这里结束。你可以继续模拟，也可以暂不交易。'),foundationChoices())
    return
  }
  const {form,message} = worksheetForm('核对这条路')
  const update = key=>value=>{
    fields[key] = value
    save()
  }
  const numbers = el('div','audit-counts')
  numbers.append(checkField('最大回撤（%）','drop',fields.drop,update('drop'),true),
    checkField('照做几次','followed',fields.followed,update('followed'),true),
    checkField('执行率（%）','rate',fields.rate,update('rate'),true))
  if (trial) numbers.append(checkField('含费金额（0 或 11 元）','budget',fields.budget,update('budget'),true))
  form.prepend(answerField(netTask(report),'mean',fields.mean,update('mean')),
    note('余额（元）'+path.balances.join(' → ')+'。最大回撤用少掉的金额除以此前最高额，填百分数，四舍五入到两位小数。'),
    note('四次决定依次为'+actions.join('、')+'。执行率用照做次数除以 4，填整数百分数。'),numbers,
    checkField(chooseReason[choices[3]],'reason',fields.reason,update('reason')),
    checkField('下一笔若没有事先记录哪一项，就只记观察？','stop',fields.stop,update('stop')))
  form.onsubmit = event=>{
    event.preventDefault()
    const issue = sheetIssue(report,choices,fields)
    if (issue) {
      message.textContent = issue
      const complete=[fields.mean,fields.drop,fields.followed,fields.rate,fields.budget].every(n=>n.trim())
      verdict(message,complete && fields.reason.trim() && fields.stop.trim()?false:null)
      keepInView(message)
      return
    }
    const reviews = state.reviews ??= {}
    reviews[key] = {answers:[fields.mean,fields.drop,fields.followed,fields.rate,fields.budget],submitted:true,passed:true}
    save()
    render()
  }
  area.append(form)
}

/** 选列和指低点的草稿以日记和列为键。不同安排的复查依据互不覆盖。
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
    if (!ready) area.firstElementChild.textContent = '第 2 步 · 先算平均，再找低点'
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
