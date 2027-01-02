import {scoreMessage,itemFor} from './trial-six-edition.js'
import {manuscript} from './trial-six-text.js'
import {el, button, link, jump} from './dom.js'
import {hush, plate, warn} from './alert.js'
import {findChapter} from './catalog.js'
import {revisit} from './revisit.js'
import {db, save} from './store.js'
import {trials} from './trial-catalog.js'

/** @typedef {import('./trial-frame.js').TrialContext} TrialContext */
/** @typedef {'correct'|'wrong'|'pending'|'blank'} Status */
/**
 * @typedef {{prompt:string,labels:string[],units:string[],options?:string[],expected:(string|number)[],
 * checks:string[],full:string,miss:string,reason:string,links:string[],star:boolean}} Question
 * @typedef {{n:number,q:Question,answers:string[],marks:string[],locked:boolean,status:Status,
 * initial:Status,retry:boolean,matches:(boolean|null)[],firstAnswers?:string[],firstPrompt?:string}} Row
 * @typedef {{rows:Row[],first:number[],latest:number[],stars:number[],pending:number[],blank:number[],
 * passed:boolean,corrected:boolean}} Report
 * @typedef {{retry:(n:number)=>void,practice:(group:number)=>void,story:()=>void}} Actions
 */

const groups=manuscript.parts.map(p=>p.title)
const statusText = {correct:'答对',wrong:'需订正',pending:'待核',blank:'未答'}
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
    const title = chapter?.sections[part-1]?.replaceAll('{元}',ctx.unit)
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
    line.append(name,el('td','',report.first[i]+' / 8'),el('td','',value+' / 8'+(value<6?' · 还没到 6 道':'')))
  })

  const result=el('p','six-map-verdict',scoreMessage(report))
  plate(result,report.passed)
  root.append(score,result,rounds)

  const risky = el('section','six-map-gap')
  risky.append(el('h3','','先查容易造成大亏的题'))
  if (report.stars.length) {
    const warning = el('p','','要紧的题里，第 '+numbers(report.stars)+' 题还没通过。不建议放真钱。')
    plate(warning,false)
    risky.append(warning)
  } else {
    risky.append(el('p','','要紧的题都答对了。用真的钱以前，还要看三个月的账。'))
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


function detail(root,ctx,row,actions,show) {
  const back=button('← 回到这组题目',()=>show('group',row.n),'text-link')
  root.append(back)
  heading(root,'第 '+row.n+' 题'+(row.q.star?'（要紧）':'')+' · '+groups[groupOf(row.n)])
  const history=ctx.book.attempts[row.n]
  for (const [i,entry] of history.entries()) {
    const q=itemFor(row.n,ctx.market,entry.version)
    const chosen=entry.answers[0]
    const latest=i===history.length-1
    const box=latest?el('section','s-graded'):el('details')
    if (!latest) box.append(el('summary','',i?'回看第 '+i+' 次补考':'回看首考'))
    box.append(el('p','six-map-prompt',q.prompt))
    q.options.forEach((option,j)=>{
      const letter=String.fromCharCode(65+j)
      box.append(el('p','',letter+'　'+option+(letter===chosen?'（你的选择）':'')+(letter===q.expected?'（正确答案）':'')))
    })
    const result=el('p','feedback',chosen?q.feedback[chosen.charCodeAt(0)-65]:'这一题没有答。')
    plate(result,chosen===q.expected)
    box.append(result)
    root.append(box)
  }
  const controls=el('div','six-map-actions six-map-recovery')
  for (const target of row.q.links) {
    const anchor=reviewLink(target,ctx)
    if (anchor) controls.append(anchor)
  }
  if (row.status!=='correct') {
    controls.append(button('先做这一组的复习',()=>actions.practice(groupOf(row.n)+1),'text-link'),
      button('换一道差不多的',()=>actions.retry(row.n),'button-primary'))
  }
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
  const group = Number.isInteger(state.group) && groups[state.group-1] ? state.group-1 : 0
  const row = report.rows.find(item=>item.n===state.mapQuestion)
  if (state.mapView==='detail' && row) detail(root,ctx,row,actions,show)
  else if (state.mapView==='group') groupPage(root,group,report,show)
  else if (state.mapView==='bridge') bridge(root,state,ctx,show)
  else overview(root,report,show,actions)
  return root
}
