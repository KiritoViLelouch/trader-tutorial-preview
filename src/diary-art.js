import {verdict} from './alert.js'
import {ask} from './dialog.js'
import {button,el} from './dom.js'
import {money} from './numbers.js'
import {live} from './stock-art.js'
import {action,row,switches} from './experiment.js'
import {actions,emptyDiary,planIssue,orderIssue,diaryResult,finishEntry,appendNote} from './diary.js'

/** @typedef {import('./diary.js').Draft} Draft */
/** @typedef {import('./diary.js').Entry} Entry */
// 旧日记里的动作和结果按保存时的写法回看。
const descriptions = {
  skip:actions.skip,
  miss:'核实了订单，也下了单，但没买到',
  early:'没核实订单就买，每股出 10 元',
  verified:'核实了订单才买，每股出 9 元'
}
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
function actual(d,old=false) {
  const {requested,shares,short,exceeded,cash} = diaryResult(d)
  const intent = requested==null ? '旧记录没写想买几股' : '想买 '+requested+' 股'
  if (!old) {
    const gap = short ? '，钱还差 '+short+' 元' : ''
    const over = exceeded ? '，比计划多了 '+exceeded+' 股' : ''
    const count = d.kind==='skip' ? '' : intent+gap+over+'。'
    const rejected = short ? '钱不够，这一单没有通过。' : ''
    return descriptions[d.kind]+'。'+count+rejected+'成交 '+shares+' 股，费用 0 元，还剩现金 '+cash+' 元。'
  }
  const gap = short ? '，缺 '+short+' 元' : ''
  const over = exceeded ? '，超计划 '+exceeded+' 股' : ''
  const fill = (short?'被拒，':'')+'成交 '+shares+' 股，费用 0 元，余现 '+cash+' 元。'
  return actions[d.kind]+'。'+(d.kind==='skip'?'':intent+gap+over+'。')+fill
}

/** @param {Draft} d */
function finalDay(d,old=false) {
  const {shares,cash,total,net,verified,followed} = diaryResult(d)
  const value = el('div','diary-total')
  const extra = shares ? '' : '这次没有成交，现金仍是 30 元。'
  value.append(el('p','bench-formula',(old?'次日每股 8 元。余现 ':'第二天每股 8 元。现金加上股票，一共是 ')+cash+' ＋ '+shares+' 股 × 8 ＝ '+total+' 元。'),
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
  const storage = live(el('p','note diary-storage'))
  const page = el('div','diary-sheet')
  const heading = el('strong','diary-heading')
  heading.tabIndex = -1
  const error = live(el('p','feedback'))
  const body = el('div','diary-body')
  const footer = el('div','diary-footer')
  page.append(heading,body,error,footer)
  shell.append(el('p','note','下面换一个人的例子，和刚才的不是同一次买卖。'),storage,page)
  let adding = false
  let face = book.selected || book.acted ? 2 : book.planned ? 1 : 0
  function status(saved) {
    const message = saved ? '模拟日记只存在这台设备上。' : '无法保存，日记仅本次有效。旧记录可能仍在这台设备上。'
    if (storage.textContent!==message) storage.textContent = message
  }
  function persist() {
    status(save())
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
    body.append(note('你有 30 元模拟资金。计划是先核实订单，再买股票。每股最多出 10 元，最多买 2 股。这里不收手续费。'))
    const form = formWith('记下计划，接着填实际做法',()=>{
      const problem = planIssue(book.draft)
      if (problem) return problem
      book.planned = Date.now()
      face = 1
      return ''
    })
    form.prepend(input('seen','中午你看到了什么？',['一张没日期的图','晚上才有的公告']),
      input('thought','你当时怎么想？'),input('condition','什么情况下你才买？',['核实订单后，最高 10 元','只看转发，最高 10 元']),
      input('cap','按计划最多买几股？'))
  }
  function second() {
    const d = book.draft
    body.append(note('你有 30 元。下了单就填想买的股数，从 1 到 4 里选一个整数。费用填 0。点下面的按钮，再看实际买到了几股。'))
    const form = formWith('记下这次决定，看看第二天的价格',()=>{
      const problem = orderIssue(d)
      if (problem) return problem
      book.acted = Date.now()
      face = 2
      return ''
    })
    const quantity = input('quantity',d.kind==='skip'?'你没有下单，股数是 0':'你下单时想买几股？')
    const fee = input('fee','费用（元）')
    if (d.kind==='skip') quantity.querySelector('input').readOnly = true
    if (d.kind==='miss' || d.kind==='skip') fee.querySelector('input').readOnly = true
    form.prepend(input('kind','你实际怎么做的？',descriptions),quantity,fee)
  }
  function third() {
    const d = book.draft
    body.append(note(actual(d)),el('p','bench-formula','第二天，每股值 8 元。回想一下原计划。你要先核实订单，每股最多出 10 元，最多买 2 股。'))
    const form = formWith('保存这次决定',()=>{
      if (!finishEntry(book,Date.now())) return '还有一栏没填好。请选「是」或「否」，再写下次要查什么。'
      state.tried = true
      return ''
    })
    form.prepend(input('judgment','你照原计划做了吗？',['是','否']),input('next','下次你会先查什么？'))
  }

  /** @param {Entry} entry */
  function readEntry(entry,fresh=false) {
    const old = entry.words!==2
    const d = entry.fields
    if (adding) {
      body.append(note('你可以补写当时没记下来的事。日记会记下补写的时间，原文照旧保留。'))
      const form = formWith('保存这条补记',()=>{
        if (!appendNote(book,Date.now())) return '补记还是空的。写好后再点「保存这条补记」。'
        adding = false
        return ''
      })
      form.prepend(field('补记','addition',book.addition,value=>{book.addition=value; persist()}))
      body.append(button('取消补记',()=>{adding=false; redraw()},'practice-reset'))
      return
    }
    if (face===0) body.append(note(before(d)))
    if (face===1) body.append(note(actual(d,old)))
    if (face===2) {
      const {followed} = diaryResult(d)
      const ok=followed===null ? null : (d.judgment==='是')===followed
      const check=note(old
        ? (ok===null?'保留自评，申报股数不详。':ok?'和原计划核对一致。':'再对照核实条件和股数上限。')
        : (ok?'你判断对了。':'再看你有没有核实订单，想买的股数有没有超过 2 股。'))
      check.classList.add('answer-mark')
      verdict(check,ok,fresh)
      body.append(note('你记的是「'+d.judgment+'」。'),check,note(actual(d,old)),finalDay(d,old),note('下次查什么 · '+d.next))
    }
    body.append(note(time([entry.planned,entry.acted,entry.finished][face])))
    if (entry.notes.length) {
      const notes = el('div','diary-notes')
      for (const change of entry.notes) notes.append(note('补记 · '+time(change.at)+'　'+change.text))
      body.append(notes)
    }
    body.append(note('再写一篇，做的还是同一道题。这篇日记不算进三个月的模拟练习。'))
    body.append(row(action('append','补记一行',()=>{adding=true;redraw()}),
      action('new','用同一个例子再写一篇',()=>{book.selected=0;book.addition='';face=currentStep();redraw()},true)))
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
      button('回到刚才那一栏接着写',()=>{face=step;redraw()}))
    else [first,second,third][step]()
    if (book.entries.length && !adding) {
      const options = {'0':'继续草稿'}
      for (const e of book.entries) options[e.id]='第 '+e.id+' 条 · '+time(e.finished)
      footer.append(field('选一篇日记回看','entry',String(book.selected),id=>{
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
  render()
  return shell
}
