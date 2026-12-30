import {el, button, link, jump} from './dom.js'
import {ask} from './dialog.js'
import {hush, plate, warn} from './alert.js'
import {findChapter} from './catalog.js'
import {revisit} from './revisit.js'
import {db, save} from './store.js'
import {trials} from './trial-catalog.js'

/** @typedef {import('./trial-frame.js').TrialContext} TrialContext */
/** @typedef {'correct'|'wrong'|'pending'|'blank'} Status */
/** @typedef {'yes'|'no'|'wait'} Mark */
/**
 * @typedef {{prompt:string,labels:string[],units:string[],options?:string[],expected:(string|number)[],
 * checks:string[],full:string,miss:string,reason:string,links:string[],star:boolean}} Question
 * @typedef {{n:number,q:Question,answers:string[],marks:string[],locked:boolean,status:Status,
 * initial:Status,retry:boolean,matches:(boolean|null)[],firstAnswers?:string[],firstPrompt?:string}} Row
 * @typedef {{rows:Row[],first:number[],latest:number[],stars:number[],pending:number[],blank:number[],
 * passed:boolean,corrected:boolean}} Report
 * @typedef {{mark:(n:number,i:number,value:Mark)=>void,lock:(n:number)=>void,
 * retry:(n:number)=>void,practice:(group:number)=>void,story:()=>void}} Actions
 */

const groups = ['消息与入口','公告与价格','整笔能否承担','退出与成交','检验成绩','账户与执行']
const statusText = {correct:'答对',wrong:'需订正',pending:'待核',blank:'未答'}
const markText = {yes:'原答有',no:'没写或写反',wait:'待核'}
const num = n => String(n).padStart(2,'0')
const groupOf = n => Math.floor((n-1)/4)
const total = scores => scores.reduce((sum,value)=>sum+value,0)
const numbers = items => items.map(num).join('、')

/** @param {HTMLElement} node */
function afterRedraw(node) {
  const section = node.closest('.six-map')
  queueMicrotask(()=>{
    const next = document.querySelector('.six-map [data-six-focus]')
    if (!section?.isConnected && next instanceof HTMLElement) jump(next)
  })
}

/** @param {string} target @param {TrialContext} ctx */
function reviewLink(target,ctx) {
  const [id,partText] = target.split(/[/.]/)
  const part = Number(partText?.match(/^\d+/)?.[0])
  if (!id || !part || (/^[AU]/.test(id) && id[0]!==ctx.market)) return null
  if (id.startsWith('S')) {
    const chapter = trials.find(trial=>trial.id===id)
    const title = chapter?.sections[part-1]
    if (!title) return null
    if (!chapter.open.includes(part)) return el('span','note',id+'.'+part+' '+title+'（还没开放）')
    const route = 'trial/'+id+'/'+part
    const anchor = link(route,'回看 '+id+'.'+part+' '+title+' →','text-link')
    anchor.addEventListener('click',event=>{
      if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
      const from = location.hash.slice(1)
      if (from===route) return
      db.reviewTrip = {from,target:route,label:'成绩地图',prior:db.reviewTrip,charts:false}
      save()
    })
    return anchor
  }
  const heading = findChapter(id)?.sections[part-1]
  return heading ? revisit({id,part,label:'回看 '+id+'.'+part+' '+heading},'成绩地图') : null
}

/** @param {HTMLElement} root @param {string} title */
function heading(root,title) {
  const node = el('h2','section-title',title)
  node.dataset.sixFocus = ''
  root.append(node)
  return node
}

/** @param {Question} q @param {string} raw @param {number} i */
function displayAnswer(q,raw,i) {
  if (raw == null || !String(raw).trim()) return '未答'
  if (i===0 && q.options) return raw+'．'+(q.options[raw.toUpperCase().charCodeAt(0)-65] ?? '')
  return String(raw)+(q.units[i] ? ' '+q.units[i] : '')
}

/** @param {Row} row @param {boolean} sealed */
function answerList(row,sealed) {
  const block = el('dl','six-map-answers')
  row.q.labels.forEach((label,i)=>{
    const verdict = row.matches[i]
    const value = el('dd','',displayAnswer(row.q,row.answers[i],i))
    if (sealed && verdict!=null) {
      const expected = displayAnswer(row.q,String(row.q.expected[i]),i)
      const note = verdict ? '这一格对了' : '应为 '+expected
      value.append(el('small','',note))
    }
    block.append(el('dt','',label),value)
  })
  return block
}

/** @param {HTMLElement} root @param {Report} report @param {(view:string,n?:number)=>void} show @param {Actions} actions */
function overview(root,report,show,actions) {
  heading(root,'成绩地图')
  const score = el('div','six-map-score')
  const main = el('p','')
  main.append(el('span','','最近总分'),el('strong','',total(report.latest)+' / 24'))
  const first = el('p','')
  first.append(el('span','','初次总分'),el('strong','',total(report.first)+' / 24'))
  score.append(main,first)

  const rounds = el('table','six-map-rounds')
  const title = rounds.createCaption()
  title.textContent = '每场答对题数'
  const head = rounds.createTHead().insertRow()
  for (const label of ['场次','初次','最近']) head.append(el('th','',label))
  const body = rounds.createTBody()
  report.latest.forEach((value,i)=>{
    const line = body.insertRow()
    const name = el('th','','第 '+(i+1)+' 场')
    name.scope = 'row'
    line.append(name,el('td','',report.first[i]+' / 8'),el('td','',value+' / 8'+(value<6?' · 未达线':'')))
  })

  const label = report.passed ? '卷面达线' : '卷面未达线'
  const result = el('p','six-map-verdict',
    label+' · '+(report.corrected?'全部订正':'仍有题目需要核对或订正'))
  plate(result,report.passed)
  const threshold = el('p','note','每题 1 分，待核暂不计分。每场至少 6/8，总分至少 20/24，★ 题全对，无待核题。')
  root.append(score,result,threshold,rounds)

  const risky = el('section','six-map-gap')
  risky.append(el('h3','','先查容易造成大亏的题'))
  if (report.stars.length) {
    const warning = el('p','','★ 第 '+numbers(report.stars)+' 题还没通过。不建议放真钱。')
    plate(warning,false)
    risky.append(warning)
  } else {
    risky.append(el('p','','本卷所有 ★ 题已通过。用真钱前还须另过 S5，也可以不投资。'))
  }
  if (report.pending.length) risky.append(el('p','note','待核 · 第 '+numbers(report.pending)+' 题'))
  if (report.blank.length) risky.append(el('p','note','未答 · 第 '+numbers(report.blank)+' 题'))
  const next = report.stars[0] ?? report.pending[0] ??
    report.rows.find(row=>row.status!=='correct')?.n
  const controls = el('div','six-map-actions')
  if (next) controls.append(button('查看第 '+num(next)+' 题',()=>show('detail',next),'button-primary'))
  controls.append(button('按主题翻阅',()=>show('group')))
  const ending = el('div','six-map-actions')
  ending.append(button('回想上一章的账本',()=>show('bridge'),'text-link'),
    button('去章末小情景',actions.story,'text-link'))
  root.append(risky,controls,ending,
    el('p','note','模拟数据。规则按 2026 年 12 月 28 至 29 日核对的课内资料。分数只供自查，不能保证盈利。'))
}

/** @param {HTMLElement} root @param {number} group @param {Report} report @param {(view:string,n?:number)=>void} show */
function groupPage(root,group,report,show) {
  heading(root,'按主题看批改')
  const select = el('select','six-map-select')
  select.id = 'six-map-group'
  groups.forEach((name,i)=>{
    const option = el('option','',num(i*4+1)+'–'+num(i*4+4)+' · '+name)
    option.value = String(i)
    select.append(option)
  })
  select.value = String(group)
  select.addEventListener('change',()=>show('group',Number(select.value)*4+1))
  const label = el('label','note','选择主题')
  label.htmlFor = select.id
  root.append(label,select)

  const rows = report.rows.filter(row=>groupOf(row.n)===group)
  const count = rows.filter(row=>row.status==='correct').length
  const summary = count<4 ? '回看哪一步' :
    rows.every(row=>row.initial==='correct') ? '本次稳' : '换题已过'
  root.append(el('p','six-map-group-score',groups[group]+' '+count+'/4 · '+summary))

  const list = el('ul','six-map-list')
  for (const row of rows) {
    const item = el('li')
    const choose = button('',()=>show('detail',row.n),'six-map-row')
    const mark = row.q.star ? '★ ' : ''
    const status = row.status==='correct' && row.retry ? '换题已过' : statusText[row.status]
    choose.append(el('span','six-map-number',mark+num(row.n)),el('span','six-map-question',row.q.prompt),
      el('span','six-map-status',status))
    choose.dataset.status = row.status
    item.append(choose)
    list.append(item)
  }
  root.append(list,button('返回总览',()=>show('overview'),'text-link'))
}

/** @param {HTMLElement} root @param {Row} row @param {Record<string,any>} state @param {Actions} actions
 * @param {(i:number)=>void} selectCheck */
function selfReview(root,row,state,actions,selectCheck) {
  const {checks} = row.q
  const firstOpen = checks.findIndex((_,j)=>!row.marks[j] || row.marks[j]==='wait')
  const i = Math.max(0,Math.min(checks.length-1,state.mapCheck ?? Math.max(0,firstOpen)))
  const ready = checks.every((_,j)=>['yes','no','wait'].includes(row.marks[j]))
  const unresolved = firstOpen!==-1
  const panel = el('section','six-map-check')
  panel.append(el('p','hexa hexa-hold','本人对照原话。每项都要写全，有矛盾就选「没写或写反」。'))
  const caption = el('h3','','核对第 '+(i+1)+' 项，共 '+checks.length+' 项')
  const oldFocus = root.querySelector('[data-six-focus]')
  oldFocus?.removeAttribute('data-six-focus')
  caption.dataset.sixFocus = ''
  panel.append(caption,el('p','',checks[i]))
  const choices = el('div','six-map-actions six-map-marks')
  choices.setAttribute('role','group')
  choices.setAttribute('aria-label','原答是否包含这一项')
  /** @type {Mark[]} */
  const marks = ['yes','no','wait']
  for (const value of marks) {
    const mark = button(markText[value],()=>{
      afterRedraw(root)
      state.mapCheck = Math.min(i+1,checks.length-1)
      actions.mark(row.n,i,value)
    })
    mark.setAttribute('aria-pressed',String(row.marks[i]===value))
    choices.append(mark)
  }
  panel.append(choices)
  const footer = el('div','six-map-actions')
  if (i>0) footer.append(button('上一项',()=>selectCheck(i-1),'text-link'))
  if (ready && i===checks.length-1) footer.append(button('封存自核并看样例',()=>ask({
    title:'封存这一题的自核？',
    text:unresolved ? '这一题还有待核项，暂不得分。展开样例后可换题再做。' :
      '确认后会展开本套样例。自核结果会保留，答错时可以换题再做。',
    accept:'封存'
  },()=>{
    afterRedraw(root)
    if (row.marks.includes('no') || row.matches.includes(false)) warn()
    else hush()
    actions.lock(row.n)
  }),'button-primary'))
  if (i<checks.length-1) footer.append(button('下一项',()=>selectCheck(i+1),'text-link'))
  if (!ready && i===checks.length-1 && firstOpen!==i) {
    footer.append(button('回到待核项',()=>selectCheck(firstOpen),'text-link'))
  }
  panel.append(footer)
  if (unresolved && i===checks.length-1) panel.append(el('p','note','还有待核项。你可以稍后回来继续。'))
  root.append(panel)
}

/** @param {HTMLElement} root @param {TrialContext} ctx @param {Row} row @param {Record<string,any>} state
 * @param {Actions} actions @param {(view:string,n?:number)=>void} show @param {(i:number)=>void} selectCheck
 * @param {Report} report */
function detail(root,ctx,row,state,actions,show,selectCheck,report) {
  const back = button('← 回到该组题目',()=>show('group',row.n),'text-link')
  root.append(back)
  heading(root,(row.q.star?'★ ':'')+'第 '+num(row.n)+' 题 · '+groups[groupOf(row.n)])
  root.append(el('p','six-map-prompt',row.q.prompt))
  if (row.retry) root.append(el('p','note','初次 '+statusText[row.initial]+' · 最近 '+statusText[row.status]))
  root.append(el('h3','',row.retry?'换题后的作答':'交卷时的作答'))
  const hasText = row.answers.some((value,i)=>row.matches[i]===null && String(value ?? '').trim())
  const checking = row.q.checks.length>0 && hasText && !row.locked && row.status!=='blank'
  root.append(answerList(row,!checking))
  if (checking) {
    selfReview(root,row,state,actions,selectCheck)
    return
  }

  const text = row.status==='correct' ? (row.retry?'换题已过':'答对了') :
    row.status==='blank' ? '这一题未答' : row.status==='pending' ? '这一题仍待核' :
    '需要订正。'+row.q.reason
  const result = el('p','six-map-verdict',text)
  if (row.status==='correct' || row.status==='wrong') plate(result,row.status==='correct')
  root.append(result)

  if (row.locked && row.q.checks.length) {
    const checks = el('ul','six-map-checked')
    row.q.checks.forEach((check,i)=>{
      checks.append(el('li','',(markText[row.marks[i]] ?? '待核')+' · '+check))
    })
    root.append(el('h3','','本人对照'),checks)
  }
  const compare = el('section','six-map-samples')
  const correct = row.q.checks.length ? row.q.full :
    row.q.expected.map((value,i)=>row.q.labels[i]+' '+displayAnswer(row.q,String(value),i)).join('，')
  compare.append(el('h3','','满分样例'),el('p','',correct))
  root.append(compare)
  if (row.retry && row.firstAnswers?.length) {
    const original = el('details','six-map-original')
    original.append(el('summary','','查看初次作答'))
    if (row.firstPrompt) original.append(el('p','six-map-prompt',row.firstPrompt))
    const first = el('ul')
    row.firstAnswers.forEach((value,i)=>first.append(el('li','',displayAnswer({...row.q,options:undefined},value,i))))
    original.append(first)
    root.append(original)
  }
  const links = row.q.links.map(target=>reviewLink(target,ctx)).filter(Boolean)
  const more = el('details','six-map-more')
  more.append(el('summary','',row.q.miss.startsWith('「')?'展开漏项样例与相关回看':'查看说明和相关回看'))
  if (row.q.miss.startsWith('「')) more.append(el('h3','','漏一步的样例'),el('p','',row.q.miss))
  if (row.status!=='wrong' && row.q.reason) more.append(el('p','note',row.q.reason))
  const extra = row.status==='correct' ? links : links.slice(1)
  if (extra.length) {
    const list = el('ul')
    extra.forEach(target=>{
      const item = el('li')
      item.append(target)
      list.append(item)
    })
    more.append(list)
  }
  if (more.childElementCount>1) root.append(more)
  const controls = el('div','six-map-actions six-map-recovery')
  if (row.status!=='correct') {
    if (links[0]) controls.append(links[0])
    controls.append(button('先做这一组的复习',()=>actions.practice(groupOf(row.n)+1),'text-link'))
    controls.append(button('换一组题再答',()=>actions.retry(row.n),'button-primary'))
  }
  const todo = report.pending.filter(n=>!report.rows[n-1].locked)
  const next = todo.find(n=>n>row.n) ?? todo.find(n=>n!==row.n)
  if (next) controls.append(button('继续核第 '+num(next)+' 题',()=>show('detail',next)))
  controls.append(button('返回总览',()=>show('overview'),'text-link'))
  root.append(controls)
}

/** @param {HTMLElement} root @param {Record<string,any>} state @param {TrialContext} ctx
 * @param {(view:string)=>void} show */
function bridge(root,state,ctx,show) {
  heading(root,'回想上一章的账本')
  root.append(el('p','','上一章的账本赚了钱，就算这里考过了吗？'))
  const response = el('p','','')
  response.setAttribute('aria-live','polite')
  const choices = el('div','six-map-actions')
  for (const [value,label] of [['counts','算'],['separate','不算']]) {
    const choice = button(label,()=>{
      state.mapBridge = value
      ctx.save()
      update(true)
    })
    choice.dataset.answer = value
    choices.append(choice)
  }
  function update(fresh) {
    const answer = state.mapBridge
    if (!answer) return
    const ok = answer==='separate'
    response.textContent = (ok?'对。':'再想想。')+
      '账本记的是你有没有照计划做。这里要核对你独立答题时能不能管住风险。'
    plate(response,ok)
    if (fresh && !ok) warn()
    if (fresh && ok) hush()
    choices.querySelectorAll('button').forEach(choice=>{
      choice.setAttribute('aria-pressed',String(choice.dataset.answer===answer))
    })
  }
  root.append(choices,response,button('返回成绩总览',()=>show('overview'),'text-link'))
  update(false)
}

/** @param {TrialContext} ctx @param {Record<string,any>} state @param {Report} report @param {Actions} actions */
export function results(ctx,state,report,actions) {
  const root = el('section','lesson six-map')
  /** @param {string} view @param {number} [n] */
  function show(view,n) {
    state.mapView = view
    if (view==='detail' && n!==undefined) {
      state.mapQuestion = n
      state.group = groupOf(n)+1
      delete state.mapCheck
    }
    if (view==='group' && n!==undefined) state.group = groupOf(n)+1
    ctx.save()
    afterRedraw(root)
    ctx.redraw()
  }
  /** @param {number} i */
  function selectCheck(i) {
    state.mapCheck = i
    ctx.save()
    afterRedraw(root)
    ctx.redraw()
  }

  const group = Number.isInteger(state.group) && groups[state.group-1] ? state.group-1 : 0
  const row = report.rows.find(item=>item.n===state.mapQuestion)
  if (state.mapView==='detail' && row) detail(root,ctx,row,state,actions,show,selectCheck,report)
  else if (state.mapView==='group') groupPage(root,group,report,show)
  else if (state.mapView==='bridge') bridge(root,state,ctx,show)
  else overview(root,report,show,actions)
  return root
}
