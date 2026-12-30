import {verdict} from './alert.js'
import {ask} from './dialog.js'
import {button,el} from './dom.js'
import {money} from './numbers.js'
import {artChoices,live} from './stock-art.js'
import {action,row,missingNumber,switches} from './experiment.js'
import {actions,emptyDiary,planIssue,orderIssue,diaryResult,finishEntry,appendNote} from './diary.js'
import {diaryGap} from './habits.js'

/** @typedef {import('./diary.js').Draft} Draft */
/** @typedef {import('./diary.js').Entry} Entry */
const faces = ['决定前','实际动作','事后复盘']
const time = at=>new Date(at).toLocaleString('zh-CN',{hour12:false})
const note = text=>el('p','note',text)
const signed = n=>money(n,0,true)+' 元'

/** @param {string} label @param {string} name @param {string} value
 * @param {(value:string)=>void} update @param {string[]|Record<string,string>} [choices] */
function field(label,name,value,update,choices) {
  const group = el('label','diary-field')
  let input
  if (choices) {
    const select = el('select')
    select.add(new Option('请选择',''))
    for (const [key,caption] of Object.entries(choices)) {
      select.add(new Option(caption,Array.isArray(choices)?caption:key))
    }
    select.onchange = ()=>update(select.value)
    input = select
  } else {
    const box = el('input')
    box.type = 'text'
    box.autocomplete = 'off'
    box.maxLength = 60
    if (['cap','quantity','fee'].includes(name)) box.inputMode = 'numeric'
    box.oninput = ()=>update(box.value)
    input = box
  }
  input.name = name
  input.value = value
  group.append(el('span','',label),input)
  return group
}

/** @param {Draft} d */
function before(d) {
  return '中午看到'+d.seen+'。我想，'+d.thought+'。'+d.condition+'，最多 '+d.cap+' 股。'
}

/** @param {Draft} d */
function actual(d) {
  const {requested,shares,short,exceeded,cash} = diaryResult(d)
  const intent = requested==null ? '旧记录没写想买几股' : '想买 '+requested+' 股'
  const gap = short ? '，缺 '+short+' 元' : ''
  const over = exceeded ? '，超计划 '+exceeded+' 股' : ''
  const fill = (short?'被拒，':'')+'成交 '+shares+' 股，费用 0 元，余现 '+cash+' 元。'
  return actions[d.kind]+'。'+(d.kind==='skip'?'':intent+gap+over+'。')+fill
}

/** @param {Draft} d */
function finalDay(d) {
  const {shares,cash,total,net,verified,followed} = diaryResult(d)
  const value = el('div','diary-total')
  const extra = shares ? '' : '这次没有成交，现金仍是 30 元。'
  value.append(el('p','bench-formula','次日每股 8 元。余现 '+cash+' ＋ '+shares+' 股 × 8 ＝ '+total+' 元。'),
    el('p','bench-result','当时'+(verified?'有':'没有')+'核实订单，实际买了 '+shares+' 股。'+
      (followed===null?'无法核实是否按计划下单':followed?'符合原计划':'偏离原计划')+
      '，按最后的价格算盈亏 '+signed(net)+'。'+extra))
  return value
}

/** 草稿每改一格就存，写好的三面只读。换页或退出后不把重播当成新决定。
 * @param {import('./experiment.js').Experiment & {diary?:import('./diary.js').Diary}} state
 * @param {()=>boolean} save */
export function diaryArt(state,save) {
  let book = state.diary ??= emptyDiary()
  const shell = el('section','widget-card art-card bench diary')
  const tabs = artChoices('选择例子',['动手试试','补一格'],index=>{
    state.filling = index===1
    show()
    persist()
  },true)
  const storage = live(el('p','note diary-storage'))
  const page = el('div','diary-sheet')
  const heading = el('strong','diary-heading')
  heading.tabIndex = -1
  const error = live(el('p','feedback'))
  const body = el('div','diary-body')
  const footer = el('div','diary-footer')
  const fill = missingNumber(diaryGap,state,persist)
  page.append(heading,body,error,footer)
  shell.append(tabs.node,storage,page,fill)
  let adding = false
  let face = book.selected || book.acted ? 2 : book.planned ? 1 : 0
  function status(saved) {
    const message = saved ? '模拟日记只存在这台设备上。' : '无法保存，日记仅本次有效。旧记录可能仍在这台设备上。'
    if (storage.textContent!==message) storage.textContent = message
  }
  function persist() {
    status(save())
  }
  function show() {
    page.hidden = !!state.filling
    fill.hidden = !state.filling
    tabs.sync(state.filling ? 1 : 0)
  }
  function redraw(fresh=false) {
    render(fresh)
    persist()
    heading.focus({preventScroll:true})
  }
  function currentStep() {
    return book.acted ? 2 : book.planned ? 1 : 0
  }
  function formWith(label,complete) {
    const form = el('form','diary-form')
    const submit = el('button','button-primary',label)
    submit.type = 'submit'
    form.onsubmit = event=>{
      event.preventDefault()
      const committing = !book.selected && book.acted && face===2
      const issue = complete()
      if (issue) error.textContent = issue
      else redraw(!!committing)
    }
    form.append(submit)
    body.append(form)
    return form
  }
  /** @param {keyof Draft} key @param {string} label @param {string[]|Record<string,string>} [choices] */
  function input(key,label,choices) {
    const d = book.draft
    return field(label,key,d[key],value=>{
      d[key] = value
      error.textContent = ''
      if (key==='kind') {
        d.quantity = value==='skip' ? '0' : ''
        d.fee = value==='skip' || value==='miss' ? '0' : ''
        render()
        body.querySelector('select')?.focus({preventScroll:true})
      }
      persist()
    },choices)
  }
  function first() {
    body.append(note('模拟现金 30 元。核实订单后才买，最高 10 元，最多 2 股。不计费。'))
    const form = formWith('写好',()=>{
      const problem = planIssue(book.draft)
      if (problem) return problem
      book.planned = Date.now()
      face = 1
      return ''
    })
    form.prepend(input('seen','看见什么',['一张没日期的图','晚上才有的公告']),
      input('thought','我怎么想'),input('condition','满足什么才动',['核实订单后，最高 10 元','只看转发，最高 10 元']),
      input('cap','最多动多少（股）'))
  }
  function second() {
    const d = book.draft
    body.append(note('现金 30 元。填想买的 1 至 4 股，费用填 0。成交几股看回单。'))
    const form = formWith('记下动作，看次日价格',()=>{
      const problem = orderIssue(d)
      if (problem) return problem
      book.acted = Date.now()
      face = 2
      return ''
    })
    const quantity = input('quantity',d.kind==='skip'?'没下单（股）':'想买多少（股）')
    const fee = input('fee','费用（元）')
    if (d.kind==='skip') quantity.querySelector('input').readOnly = true
    if (d.kind==='miss' || d.kind==='skip') fee.querySelector('input').readOnly = true
    form.prepend(input('kind','实际做了什么',actions),quantity,fee)
  }
  function third() {
    const d = book.draft
    body.append(note(actual(d)),el('p','bench-formula','次日每股值 8 元。计划是核实后才买，最高 10 元，最多 2 股。'))
    const form = formWith('保存这次决定',()=>{
      if (!finishEntry(book,Date.now())) return '选好是否照做，再写下次要核对的事。'
      state.tried = true
      return ''
    })
    form.prepend(input('judgment','是否照做',['是','否']),input('next','下次查什么'))
  }

  /** @param {Entry} entry */
  function readEntry(entry,fresh=false) {
    const d = entry.fields
    if (adding) {
      body.append(note('原文保留。补记自动注明时间，不改当时的决定。'))
      const form = formWith('追加一行',()=>{
        if (!appendNote(book,Date.now())) return '请先写一行补记。'
        adding = false
        return ''
      })
      form.prepend(field('补记','addition',book.addition,value=>{book.addition=value; persist()}))
      body.append(button('取消补记',()=>{adding=false; redraw()},'practice-reset'))
      return
    }
    if (face===0) body.append(note(before(d)))
    if (face===1) body.append(note(actual(d)))
    if (face===2) {
      const {followed} = diaryResult(d)
      const ok=followed===null ? null : (d.judgment==='是')===followed
      const check=note(ok===null?'保留自评，申报股数不详。':ok?'和原计划核对一致。':'再对照核实条件和股数上限。')
      check.classList.add('answer-mark')
      verdict(check,ok,fresh)
      body.append(note('你记的是「'+d.judgment+'」。'),check,note(actual(d)),finalDay(d),note('下次查什么 · '+d.next))
    }
    body.append(note(time([entry.planned,entry.acted,entry.finished][face])))
    if (entry.notes.length) {
      const notes = el('div','diary-notes')
      for (const change of entry.notes) notes.append(note('补记 · '+time(change.at)+'　'+change.text))
      body.append(notes)
    }
    body.append(note('另记一次会重做同一道题，不计入三个月练习的周账。'))
    body.append(row(action('append','补记一行',()=>{adding=true;redraw()}),
      action('new','另记一次',()=>{book.selected=0;book.addition='';face=currentStep();redraw()},true)))
  }
  function render(fresh=false) {
    error.textContent = ''
    body.replaceChildren()
    footer.replaceChildren()
    const entry = book.entries.find(e=>e.id===book.selected)
    const step = currentStep()
    const title = entry ? '第 '+entry.id+' 条' : '模拟日记'
    heading.textContent = title+' · '+(adding?'补记':faces[face])
    if (!adding && (entry || step>0)) {
      const pages = [0,1,2].slice(0,entry ? 3 : step+1)
      body.append(switches('翻看日记',pages,face,n=>{face=n;redraw()},n=>faces[n]))
    }
    if (entry) readEntry(entry,fresh)
    else if (face<step) body.append(note(face===0?before(book.draft):actual(book.draft)),
      button('接着写',()=>{face=step;redraw()}))
    else [first,second,third][step]()
    if (book.entries.length && !adding) {
      const options = {'0':'继续草稿'}
      for (const e of book.entries) options[e.id]='第 '+e.id+' 条 · '+time(e.finished)
      footer.append(field('翻旧记录','entry',String(book.selected),id=>{
        book.selected=Number(id)
        book.addition=''
        face=book.selected?2:currentStep()
        redraw()
      },options))
    }
    footer.append(button('清空日记',()=>ask({title:'清空这台设备上的模拟日记？',
      text:'已保存的决定、补记和草稿都会删除。课程进度和试卷保留。',accept:'确认清空'},()=>{
      state.diary = book = emptyDiary()
      adding = false
      face = 0
      redraw()
    }),'practice-reset'))
  }
  status(!!document.querySelector('#storage-warning[hidden]'))
  show()
  render()
  return shell
}
