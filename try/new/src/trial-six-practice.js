import {el,button,jump,keepInView} from './dom.js'
import {revisit} from './revisit.js'
import {verdict,tint} from './alert.js'
import {unfilled,signedPercent,exposure,batches,holding,record,passes,overnight} from './trial-six-math.js'

/** @typedef {import('./trial-frame.js').TrialContext} Context */
/** @typedef {Record<string,any>} State */
const format = new Intl.NumberFormat('zh-CN',{maximumFractionDigits:2})
const shown = n => format.format(n).replace(/^-/, '−')
const signed = n => n>0 ? '+'+shown(n) : shown(n)
function integer(raw) {
  const value = String(raw??'').normalize('NFKC').trim().replace('−','-')
  return /^[+-]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.0+)?$/u.test(value)
    ? Number(value.replaceAll(',','')) : NaN
}

/** @param {string} text */
function live(text='') {
  const result = el('p','six-readout',text)
  result.setAttribute('role','status')
  return result
}

/** @param {HTMLElement} result @param {string} message @param {boolean} ok @param {boolean} fresh */
function reply(result,message,ok,fresh) {
  result.textContent = (ok?'对。':'再核对。')+message
  result.classList.add('feedback')
  verdict(result,ok,fresh)
  if (fresh) keepInView(result)
}

/** @param {string} label @param {string[]} names @param {number} initial @param {(index:number)=>void} apply */
function chooser(label,names,initial,apply) {
  const list = el('div','six-choices')
  list.setAttribute('role','group')
  list.setAttribute('aria-label',label)
  function mark(index) {
    Array.from(list.children).forEach((node,i)=>node.setAttribute('aria-pressed',String(i===index)))
  }
  names.forEach((name,index)=>list.append(button(name,()=>{
    mark(index)
    apply(index)
  })))
  mark(initial)
  return {list,mark}
}

/** @param {string} title @param {string} prompt */
function section(title,prompt) {
  const root = el('section','six-step')
  root.append(el('h4','',title),el('p','',prompt))
  return root
}

const guesses = [
  ['已报 6 股，成了 2 股。还剩多少要查？','A · 只查 2 股','B · 还有 4 股要查','2 股放到了未成栏。回执里 2 股已经成交。','已成 2 股和未成 4 股合起来正好是已报的 6 股。'],
  ['原文只说 5 家有意向。签了几单？','A · 成了 5 单','B · 签约数未知','签约栏空着，5 家意向未证实成单。','签约栏先留未知，等签约清单。'],
  ['一个限制准买 3 批，另一个只准 1 批。最多买几批？','A · 取 1 批','B · 取平均','2 批超过了较紧的限制。两项限制各自都要满足。','1 批同时符合两个限制。'],
  ['成交栏是空白。你会怎么记？','A · 记成交 0 股','B · 等核实','空白表示缺一笔记录。填成 0 就把未知当成了已确认。','留下查询任务，等正式回执才填成交数。'],
  ['连续三次赚钱，第四笔没显示。能算全期吗？','A · 可以算全期','B · 先要末行','截掉的末行也是全期的一部分，金额仍未知。','补回末行，再把四笔一起算。'],
  ['24 题对 23，有一道危险题出错。可以放真钱吗？','A · 可以','B · 先回去做对','还有一道危险题没过，总分再高也过不了这一关。','先查危险题漏在哪一步，再用另一组材料重做。']
]

function guess(root,group,state,save,review) {
  const [prompt,a,b,wrong,right] = guesses[group-1]
  const correct = group===3 ? 0 : 1
  const part = section('先猜',prompt)
  const result = live()
  const options = chooser('你的判断',[a,b],state.guess,choice=>{
    state.guess = choice
    review.hidden = false
    save()
    paint(true)
  })
  function paint(fresh) {
    if (state.guess!==0 && state.guess!==1) return
    const ok = state.guess===correct
    Array.from(options.list.children).forEach((node,index)=>tint(/** @type {HTMLElement} */(node),
      state.guess===index ? ok : null))
    reply(result,ok?right:wrong,ok,fresh)
  }
  part.append(options.list,result)
  root.append(part)
  paint(false)
}

function field(label,unit,raw,canBeNegative=false) {
  const row = el('label','six-field')
  const input = el('input')
  input.type = 'text'
  input.inputMode = canBeNegative ? 'text' : 'numeric'
  input.spellcheck = false
  input.autocomplete = 'off'
  input.maxLength = 20
  input.value = raw ?? ''
  row.append(el('span','',label),input)
  if (unit) row.append(el('span','',unit))
  return {row,input}
}

/** @param {{prompt:string,label:string,unit:string,answer:number,hint:string,decision?:{question:string,options:string[],correct:number}}} exercise */
function drill(root,state,save,exercise) {
  const part = section('练习',exercise.prompt)
  const form = el('form','six-check')
  const {row,input} = field(exercise.label,exercise.unit,state.drill,exercise.answer<0)
  const check = el('button','button-secondary','核对')
  check.type = 'submit'
  const result = live()
  const decision = exercise.decision
  const pick = decision && chooser(decision.question,decision.options,state.drillDecision,index=>{
    state.drillDecision = index
    state.drillChecked = false
    save()
    paint(false)
  })
  function paint(fresh) {
    const num = integer(state.drill)
    if (pick) Array.from(pick.list.children).forEach((node,index)=>tint(/** @type {HTMLElement} */(node),
      state.drillChecked && state.drillDecision===index ? index===decision.correct : null))
    if (!state.drillChecked) {
      result.textContent = ''
      tint(input,null)
      verdict(result,null,false)
    } else if (!Number.isSafeInteger(num) || (decision && state.drillDecision===undefined)) {
      result.textContent = '请先完整作答，数字要填整数。'
    } else {
      const numberOK = num===exercise.answer
      const ok = numberOK && (!decision || state.drillDecision===decision.correct)
      tint(input,numberOK)
      reply(result,exercise.hint,ok,fresh)
    }
  }
  input.addEventListener('input',()=>{
    state.drill = input.value
    state.drillChecked = false
    save()
    paint(false)
  })
  form.addEventListener('submit',event=>{
    event.preventDefault()
    state.drillChecked = true
    save()
    paint(true)
  })
  form.append(row)
  if (pick) form.append(el('p','six-drill-prompt',decision.question),pick.list)
  form.append(check)
  part.append(form,result)
  root.append(part)
  paint(false)
}

function reading(root,text) {
  const part = section('看完',text)
  root.append(part)
}

function line(parent,text,size,kind) {
  const row = el('div','six-ledger-line')
  row.append(el('span','',text))
  if (size!==undefined) {
    const track = el('span','six-track')
    const bar = el('span','six-fill'+(kind?' '+kind:''))
    bar.style.inlineSize = Math.max(0,Math.min(size,100))+'%'
    bar.setAttribute('aria-hidden','true')
    track.append(bar)
    row.append(track)
  }
  parent.append(row)
}

function partitions(parent,parts,total) {
  const figure = el('div','six-partitions')
  const rail = el('div','six-partition-rail')
  rail.setAttribute('aria-hidden','true')
  const legend = el('div','six-partition-labels')
  for (const [label,value,pattern] of parts) {
    const fill = el('span',pattern?'six-pattern':'')
    fill.style.flexBasis = (total && value!=null ? value/total*100 : 0)+'%'
    rail.append(fill)
    legend.append(el('strong',pattern?'six-stripe-label':'six-solid-label',label))
  }
  figure.append(rail,legend)
  parent.append(figure)
}

function receipt(root,state,save,unit) {
  const part = section('动手','盖住两条干扰消息，只凭自己的正式回执填数量。')
  const messages = el('div','six-messages')
  const names = ['群消息：现在有人出价 10 '+unit,'行情提示：10 '+unit+'刚成交一笔']
  const controls = names.map((_,index)=>button('',()=>{
    state['cover'+index] = !state['cover'+index]
    save()
    paint(false)
  }))
  messages.append(...controls)
  const board = el('div','six-board')
  const slip = el('p','note')
  const figure = el('div','six-figure')
  const answer = live()
  const form = el('form','six-check')
  const selected = ()=>state.receipt??0
  state.receiptDrafts ??= {}
  state.receiptChecks ??= {}
  const {row,input} = field('未成股数','股',state.receiptDrafts[selected()])
  const submit = el('button','button-secondary','核对未成股数')
  submit.type = 'submit'
  form.append(row,submit)
  input.addEventListener('input',()=>{
    state.receiptDrafts[selected()] = input.value
    delete state.receiptChecks[selected()]
    save()
    paint(false)
  })
  form.addEventListener('submit',event=>{
    event.preventDefault()
    const count = integer(input.value)
    if (!Number.isSafeInteger(count) || count<0) {
      answer.textContent = '填一个大于或等于 0 的整数。'
      input.focus()
      return
    }
    state.receiptChecks[selected()] = true
    save()
    paint(true)
  })
  const markUnknown = button('标为未知',()=>{
    state.receiptChecks[3] = true
    save()
    paint(true)
  })
  const options = chooser('正式回执',['已报','部分成交','全部成交','回执缺失'],selected(),index=>{
    state.receipt = index
    input.value = state.receiptDrafts[index]??''
    save()
    paint(false)
  })
  function paint(fresh) {
    controls.forEach((control,index)=>{
      const covered = Boolean(state['cover'+index])
      control.textContent = covered ? '已盖住 · '+(index===0?'群消息':'行情提示') : names[index]+' · 盖住'
      control.setAttribute('aria-pressed',String(covered))
    })
    const filled = [0,2,6,null][selected()]
    const checked = Boolean(state.receiptChecks[selected()])
    figure.replaceChildren()
    answer.textContent = ''
    verdict(answer,null,false)
    tint(input,null)
    tint(markUnknown,null)
    form.hidden = filled===null
    markUnknown.hidden = filled!==null
    if (filled===null) {
      slip.textContent = '这次查不到正式回执。'
      if (checked) {
        tint(markUnknown,true)
        reply(answer,'成交和未成股数均未知。先查到回执，再填数量。',true,fresh)
      }
      return
    }
    slip.textContent = '正式回执 · 已报 6 股，已成 '+filled+' 股。'
    if (!checked) return
    const rest = unfilled(filled)
    const ok = integer(state.receiptDrafts[selected()])===rest
    tint(input,ok)
    partitions(figure,[['已成 '+filled+' 股',filled,false],['未成 '+rest+' 股',rest,true]],6)
    reply(answer,'已报 6 股 − 已成 '+filled+' 股 = 未成 '+rest+' 股。未成部分是否还有效，要查原单状态。',ok,fresh)
  }
  board.append(options.list,slip,form,markUnknown,figure,answer)
  part.append(messages,board)
  root.append(part)
  paint(false)
  reading(root,'一张单能不能再报，要看原单还有多少在外面。行情上有成交，自己的成交仍要查回执。')
  drill(root,state,save,{prompt:'模拟按股计。报 8 股，成了 3 股，余量已确认撤成。新得多少股？',label:'新得股数',unit:'股',answer:3,decision:{question:'还有多少股排队？',options:['0 股','3 股','5 股'],correct:0},hint:'已成的 3 股已入持仓。撤成的是余下的 5 股，仍排 0 股。'})
}

function notice(root,state,save) {
  const part = section('动手','下面三句话分别能放在哪一栏？先选一句，再点它该去的栏。')
  const phrases = ['已收到 5 家意向','最多接受 5 家签约','肯定会签 5 家']
  const headings = ['已发生','上限','猜测']
  const result = live()
  const current = chooser('选一句核对',phrases,state.phrase??0,index=>{
    state.phrase = index
    save()
    paint()
  })
  const bins = chooser('把原句归类',headings,-1,index=>{
    const at = state.phrase??0
    state.categorized[at] = index
    save()
    paint(true)
  })
  const sorted = el('dl','six-bins')
  const crossing = button('划掉「肯定会签」',()=>{
    state.crossed = !state.crossed
    save()
    paint()
  })
  const claim = el('p','six-claim')
  const reveal = button('揭开签约清单',()=>{
    state.listShown = true
    save()
    paint()
    keepInView(board)
  })
  const board = el('div','six-board')
  const show = chooser('换一份签约清单',['未披露','确认 0 家','确认 2 家','确认 5 家'],state.notice??0,index=>{
    state.notice = index
    save()
    paint()
  })
  const figure = el('div','six-figure')
  const readout = live()
  state.categorized ??= {}
  function paint(fresh=false) {
    const at = state.phrase??0
    bins.mark(state.categorized[at]??-1)
    const hasPick = Number.isInteger(state.categorized[at])
    if (hasPick) {
      const ok = state.categorized[at]===at
      reply(result,ok?'这句放在「'+headings[at]+'」栏。':
        '「'+phrases[at]+'」只说明'+headings[at]+'，回到原话再放一次。',ok,fresh)
    } else {
      result.textContent = ''
      verdict(result,null,false)
    }
    Array.from(bins.list.children).forEach((node,index)=>tint(/** @type {HTMLElement} */(node),
      hasPick && index===state.categorized[at] ? index===at : null))
    sorted.replaceChildren()
    headings.forEach((heading,index)=>{
      const group = el('div')
      const entries = phrases.filter((_,i)=>state.categorized[i]===index)
      group.append(el('dt','',heading),el('dd','',entries.join('、')||'待归类'))
      sorted.append(group)
    })
    claim.replaceChildren(document.createTextNode('有 5 家意向，我猜'),
      el(state.crossed?'del':'span','','肯定会签'),document.createTextNode('。'))
    crossing.textContent = state.crossed ? '恢复划线' : '划掉「肯定会签」'
    crossing.setAttribute('aria-pressed',String(Boolean(state.crossed)))
    reveal.hidden = Boolean(state.listShown)
    board.hidden = !state.listShown
    if (!state.listShown) return
    const count = [null,0,2,5][state.notice??0]
    const ratio = signedPercent(count)
    figure.replaceChildren()
    if (ratio!==null) line(figure,'确认签约 '+count+' 家，占 '+ratio+'%',ratio)
    else figure.append(el('p','note','签约数未披露，暂时留空。'))
    readout.textContent = ratio===null ? '未披露时没有可用的签约数。' : count+' ÷ 5 × 100% = '+ratio+'%。'
  }
  board.append(show.list,figure,readout)
  part.append(current.list,bins.list,result,sorted,claim,crossing,reveal,board)
  root.append(part)
  paint()
  reading(root,'原文说的是哪一步，能写下来的就到哪一步。没找到不等于零。')
  drill(root,state,save,{prompt:'8 家有意向，其中 2 家已签。签约占百分之几？',label:'签约占比',unit:'%',answer:25,decision:{question:'能确认已收到款吗？',options:['能确认','暂不能确认'],correct:1},hint:'2 ÷ 8 × 100% = 25%。回款还要查收款记录。'})
}

function order(root,state,save,raw,version,unit) {
  const part = section('动手','把第 10 题填的新增股数放回旧仓。改一批，看看先碰到哪条上限。')
  const seed = integer(raw)
  const found = Number.isSafeInteger(seed) && seed>=0
  const original = found ? shown(seed)+' 股' :
    String(raw ?? '').trim() ? '未填写可计算的股数' : '留空'
  const start = found ? seed : 0
  part.append(el('p','note','原答 '+original+'。'+(found?'按每批 100 股核对。':'先用 0 股试算，每批 100 股。')))
  const board = el('div','six-board')
  const chart = el('div','six-figure')
  const commentary = live()
  const detail = el('details','six-decisions')
  detail.append(el('summary','','展开全部限制'))
  detail.open = Boolean(state.orderDetail)
  detail.addEventListener('toggle',()=>{
    if (Boolean(state.orderDetail)===detail.open) return
    state.orderDetail = detail.open
    save()
  })
  const checks = el('ul','six-list')
  detail.append(checks)
  const running = ()=>state.added??start
  const controls = el('div','six-choices')
  controls.setAttribute('role','group')
  controls.setAttribute('aria-label','调整新增股数')
  const change = delta=>{
    state.added = Math.max(0,Math.min(Number.MAX_SAFE_INTEGER-(Number.MAX_SAFE_INTEGER%100),running()+delta))
    save()
    paint()
  }
  controls.append(button('减 1 批',()=>change(-100)),button('加 1 批',()=>change(100)),button('减到 0 股',()=>{
    state.added = 0
    save()
    paint()
  }))
  const trial = chooser('试一张候选单',['0 批','1 批','2 批','3 批','4 批'],-1,index=>{
    state.added = index*100
    save()
    paint()
  })
  function paint() {
    const added = running()
    const {old,extra,fee,total,limit} = exposure(added,version)
    const money = x=>shown(x)+' '+unit
    const scale = Math.max(total,limit)
    chart.replaceChildren()
    const limitbar = el('div','six-limit-figure')
    const marker = el('span','six-limit-mark')
    marker.style.insetInlineStart = limit/scale*100+'%'
    marker.setAttribute('aria-hidden','true')
    partitions(limitbar,[['旧仓少 '+money(old),old,false],['新增少 '+money(extra),extra,true],['费用 '+money(fee),fee,false]],scale)
    limitbar.prepend(marker)
    chart.append(el('p','six-limit-title','总损失上限 '+money(limit)),limitbar)
    trial.mark(added<=400 ? added/100 : -1)
    const batchOK = added%100===0
    const cashOK = added<=300
    const riskOK = total<=limit
    const outcome = !batchOK ? '先被整批要求拦下。' : !cashOK ? '先被现金上限拦下。' : !riskOK ? '先被总损失上限拦下。' :
      added===0 ? '不添新仓。' : total===limit ? '正好到风险上限。' : '两项均放得下。'
    commentary.textContent = '新增 '+shown(added)+' 股。'+money(old)+' + '+money(extra)+' + '+money(fee)+' = '+money(total)+'。'+outcome
    checks.replaceChildren(el('li','',(batchOK?'符合':'不符合')+' 每批 100 股，候选 '+shown(added)+' 股。'),
      el('li','',(cashOK?'符合':'不符合')+' 现金够 300 股，候选 '+shown(added)+' 股。'),
      el('li','',(riskOK?'符合':'不符合')+' 风险最多 '+money(limit)+'，候选合计 '+money(total)+'。'))
  }
  board.append(controls,trial.list,chart,commentary,detail)
  part.append(board)
  root.append(part)
  const numbers = section('数字','现金最多 3 批。换一下风险给的上限，检查实际最多做几批。')
  const allowance = live()
  const cases = chooser('风险上限',['风险 0 批','风险 2 批','风险 5 批'],state.allowance??0,index=>{
    state.allowance = index
    save()
    paintAllowance()
  })
  function paintAllowance() {
    const risk = [0,2,5][state.allowance??0]
    allowance.textContent = '取现金 3 批与风险 '+risk+' 批中较小的值：'+batches(3,risk)+' 批。'
  }
  numbers.append(cases.list,allowance)
  root.append(numbers)
  paint()
  paintAllowance()
  reading(root,'账户能点确认，也要先算自己能承担多少。有一项放不下就要减量。')
  drill(root,state,save,{prompt:'现金够 8 批，风险够 4 批，单家上限 3 批。最多可买多少？',label:'新增上限',unit:'批',answer:batches(8,4,3),hint:'三个上限取最小。单家上限先拦住了第 4 批。'})
}

function exit(root,state,save,unit) {
  const part = section('动手','有 9 股，每股按 10 '+unit+'试算。沿着同一张卖单走，看看持有在哪一刻才变。')
  const pathNames = ['成交 4 股','无人接','全部成交','缺回执']
  const scenarios = chooser('同一卖单的结局',pathNames,state.exit??0,index=>{
    state.exit = index
    save()
    paint()
  })
  const stages = el('ol','six-stages')
  const previous = button('上一步',()=>move(-1))
  const next = button('下一步',()=>move(1))
  const controls = el('div','six-choices')
  controls.append(previous,next)
  const figure = el('div','six-figure')
  const result = live()
  state.exitSteps ??= {}
  const path = ()=>state.exit??0
  const step = ()=>state.exitSteps[path()]??0
  const titles = ()=>['触发','报出', ['部分成','无人接','全成','缺回执'][path()],
    ['其余撤成','撤成','核对成交','仍待核'][path()]]
  function setStep(index) {
    state.exitSteps[path()] = index
    save()
    paint()
  }
  function move(delta) {
    setStep(Math.max(0,Math.min(3,step()+delta)))
  }
  /** @type {HTMLButtonElement[]} */
  const moments = []
  for (let index=0;index<4;index++) {
    const entry = el('li')
    const control = button('',()=>setStep(index))
    moments.push(control)
    entry.append(control)
    stages.append(entry)
  }
  function paint() {
    const at = step()
    const outcome = path()
    moments.forEach((control,index)=>{
      control.textContent = titles()[index]
      if (index===at) control.setAttribute('aria-current','step')
      else control.removeAttribute('aria-current')
    })
    previous.disabled = at===0
    next.disabled = at===3
    const filled = at<2 ? 0 : [4,0,9,null][outcome]
    const posted = at===0 ? 0 : 9
    const canceled = at===3 && filled!=null ? 9-filled : 0
    figure.replaceChildren()
    if (filled===null) {
      figure.append(el('p','note','正式回执缺失。持有、累计成交和余单均待核。'))
      result.textContent = '先查回执，不能把估值写进到账款。'
      return
    }
    const owned = holding(filled)
    partitions(figure,[['仍持有 '+owned+' 股',owned,true],['已卖成 '+filled+' 股',filled,false]],9)
    line(figure,'仍挂 '+(posted-filled-canceled)+' 股，已撤成 '+canceled+' 股。')
    const last = at===3 && outcome===0 ? ' 其余撤成后，仍持有这 5 股。' : ''
    result.textContent = '持有 '+owned+' 股，按 10 '+unit+'计约 '+shown(owned*10)+' '+unit+'。成交款 '+shown(filled*10)+' '+unit+'。'+last
  }
  part.append(scenarios.list,stages,controls,figure,result)
  root.append(part)
  paint()
  reading(root,'撤掉的是尚未成交的部分，已经成交的股票不会自动回来。')
  drill(root,state,save,{prompt:'原有 12 股，卖成 5 股，余单已确认撤成。现在持有多少股？',label:'仍持有',unit:'股',answer:7,hint:'12 − 5 = 7。撤单后这 7 股仍在持仓里。'})
}

function records(root,state,save,unit) {
  const part = section('动手','前三次净额留在原位，只换第四笔。先算四笔合计，再看平均。')
  const lastValues = [null,2,-6,-10]
  const end = ()=>state.recordEnd??0
  state.recordDrafts ??= {}
  state.recordChecks ??= {}
  const switches = chooser('第四次净额',['末行没显示','+2','−6','−10'],end(),index=>{
    state.recordEnd = index
    save()
    input.value = state.recordDrafts[index]??''
    paint()
  })
  const list = el('ol','six-record-lines')
  const {row,input} = field('四笔合计',unit,state.recordDrafts[end()],true)
  const form = el('form','six-check')
  const check = el('button','button-secondary','核对合计并看平均')
  check.type = 'submit'
  const result = live()
  input.addEventListener('input',()=>{
    state.recordDrafts[end()] = input.value
    state.recordChecks[end()] = false
    save()
    paintResult(false)
  })
  form.addEventListener('submit',event=>{
    event.preventDefault()
    state.recordChecks[end()] = true
    save()
    paintResult(true)
  })
  function paintResult(fresh) {
    result.textContent = ''
    tint(input,null)
    verdict(result,null,false)
    const last = lastValues[end()]
    const totals = record(last)
    if (!totals) {
      result.textContent = '先补末行。当前只能确认前三次各 +2 '+unit+'。'
    } else if (state.recordChecks[end()]) {
      const num = integer(state.recordDrafts[end()])
      if (!Number.isSafeInteger(num)) {
        result.textContent = '先填合计，记得写正负。'
        return
      }
      const ok = num===totals.sum
      tint(input,ok)
      reply(result,ok ? '合计 '+signed(totals.sum)+' '+unit+'，除以 4 次，平均 '+signed(totals.mean)+' '+unit+'。' :
        '把四笔都加上：2 + 2 + 2 '+(last<0?'− '+shown(-last):'+ '+shown(last))+'。',ok,fresh)
    }
  }
  function paint() {
    list.replaceChildren()
    const entries = [2,2,2,lastValues[end()]]
    entries.forEach((money,index)=>{
      const li = el('li','six-record-line')
      li.append(el('span','','第 '+(index+1)+' 次'),el('strong','',money===null?'未知':signed(money)+' '+unit))
      const scale = el('span','six-zero-track')
      scale.setAttribute('aria-hidden','true')
      if (money!==null) {
        const bar = el('span',money<0?'six-loss':'six-gain')
        bar.style.inlineSize = Math.abs(money)*5+'%'
        scale.append(bar)
      }
      li.append(scale)
      list.append(li)
    })
    form.hidden = end()===0
    paintResult(false)
  }
  form.append(row,check)
  part.append(switches.list,list,form,result)
  root.append(part)
  paint()
  reading(root,'漏一笔就可能把盈亏方向算反。记录齐了，还要看一共试过多少次。')
  drill(root,state,save,{prompt:'四笔净额为 +3、+3、+3、−13 '+unit+'。四笔平均是多少？',label:'每笔平均',unit,answer:-1,hint:'合计 −4，除以 4 次，平均每笔 −1 '+unit+'。'})
}

const samples = [
  {scores:[8,8,7],star:true,title:'23 分，错一星',answer:'22 题「比指数多 200，可以先拿一点真钱试。」',gap:'漏掉一次必须退出，不能凭跑赢就放真钱。用换过的记录再写一次决定。'},
  {scores:[8,8,5],star:false,title:'21 分，第三场 5 分',answer:'「只保留赚钱的两笔算平均。」',gap:'第三场还差 1 分。补回亏损记录和每笔费用，换一组数重做。'},
  {scores:[7,7,6],star:false,title:'20 分，危险题全对',answer:'「已卖出的和还挂着的分别记，没卖掉的仍算持有。」',gap:'卷面达线，普通错题仍可以逐题订正。放真钱还要单独过 S5。'},
  {scores:[6,6,7],star:false,title:'19 分，各场都到 6 分',answer:'05 题「交货确认的收入也当成了当期收到的钱。」',gap:'总分还差 1 分。分开算利润和真正收进来的钱，再换材料试。'}
]

function mapStudy(root,state,save) {
  const part = section('动手','点一条成绩记录，再点亮着的缺口。看它要你补做哪一步。')
  const options = chooser('成绩记录',samples.map(sample=>sample.title),state.mapCase??0,index=>{
    state.mapCase = index
    save()
    paint()
  })
  const summary = live()
  const flags = el('ul','six-list')
  const closeup = el('div','six-closeup')
  const target = button('检查缺口',()=>{
    const sample = state.mapCase??0
    state.mapDetails ??= {}
    state.mapDetails[sample] = !state.mapDetails[sample]
    save()
    paint()
    if (state.mapDetails[sample]) keepInView(closeup)
  })
  function paint() {
    const current = state.mapCase??0
    const entry = samples[current]
    const total = entry.scores.reduce((a,b)=>a+b,0)
    const pass = passes(entry.scores,entry.star)
    summary.textContent = '三场 '+entry.scores.join('、')+' 分，共 '+total+'／24。'+(pass?'卷面达线。':'卷面未达线。')
    flags.replaceChildren(el('li','',(entry.scores.some(n=>n<6)?'不符合':'符合')+' 每场至少 6／8'),
      el('li','',(total<20?'不符合':'符合')+' 总分至少 20／24'),
      el('li','',(entry.star?'不符合':'符合')+' 危险题全对，无未核'))
    const open = Boolean(state.mapDetails?.[current])
    closeup.hidden = !open
    target.textContent = open ? '收起原答和错因' : current===2 ? '核对达线依据' : '检查缺口'
    target.setAttribute('aria-expanded',String(open))
    closeup.replaceChildren()
    if (!open) return
    closeup.append(el('p','','模拟原答 '+entry.answer),el('p','',entry.gap))
    if (current!==2) {
      const routes = [{id:'F16',part:4,label:'回看复盘执行'},{id:'F17',part:2,label:'回看检验记录'},null,
        {id:'F11',part:5,label:'回看利润和现金'}]
      closeup.append(revisit(routes[current],'回到 S6 成绩地图'),
        el('p','note','回到成绩地图，在对应错题下点「换题」可用另一组材料重做。'))
    }
  }
  part.append(options.list,summary,flags,target,closeup)
  root.append(part)
  paint()
  reading(root,'地图指出的是这次能独立完成的动作。分数高也不能保证下一笔不亏。开放题未核时，继续翻页不会把它变成正确。')
  drill(root,state,save,{prompt:'三场 7、6、8 分，有一道漏查是否成交。总分是多少？',label:'总分',unit:'分',answer:21,decision:{question:'是否建议投入真钱？',options:['建议按原计划投入','暂不建议，先重做回执题'],correct:1},hint:'7 + 6 + 8 = 21。总分够，漏核成交仍会拦住。'})
}

/** @param {Context} ctx @param {number} group @param {State} state
 * @param {string} [added] @param {number} [version] */
export function practice(ctx,group,state,added='',version=0) {
  const root = el('section','lesson six-practice')
  root.append(el('h3','','错题复习'),el('p','note','模拟数据 · 这些操作不计入原卷。'))
  const save = ()=>ctx.save()
  const review = el('div','six-review-actions')
  review.hidden = state.guess!==0 && state.guess!==1
  guess(root,group,state,save,review)
  if (group===1) receipt(review,state,save,ctx.unit)
  if (group===2) notice(review,state,save)
  if (group===3) order(review,state,save,added,version,ctx.unit)
  if (group===4) exit(review,state,save,ctx.unit)
  if (group===5) records(review,state,save,ctx.unit)
  if (group===6) mapStudy(review,state,save)
  root.append(review)
  return root
}

/** @param {Context} ctx @param {State} state @param {()=>void} onBack */
export function story(ctx,state,onBack) {
  const root = el('section','lesson six-practice six-story')
  const unit = ctx.unit
  const cash = version=>version===0?1500:2500
  const title = el('h2','','明早要用钱，今晚要不要再试一次？')
  const balance = live()
  const version = ()=>state.overnightVersion??0
  state.overnightRoutes ??= [{},{}]
  const route = ()=>state.overnightRoutes[version()]
  const progress = live()
  function paintProgress() {
    const count = state.overnightRoutes.filter(item=>item.passed===true).length
    state.done = count===2
    progress.textContent = count===2?'甲、乙两组都已完成。':count===1?
      (state.overnightRoutes[0].passed?'甲组':'乙组')+'已完成。切换到账户选择中的另一组继续。':'核对完甲、乙两组即可完成。'
  }
  function switchTo(index) {
    state.overnightVersion = index
    versions.mark(index)
    refresh()
  }
  const versions = chooser('模拟账户版本',['甲组','乙组'],version(),switchTo)
  root.append(title,el('p','note','模拟数据 · 交卷后的复盘，不计分。'),versions.list,balance,progress)
  const orders = section('先查卖单','刚报卖 100 股，每股 10 '+unit+'。题设卖款即使成交，明早也不可取。')
  const reserve = section('再留明早的钱','明早要交 1,000 '+unit+'。这笔钱放在哪？')
  const choice = section('今晚怎么做？','把可核的持股和现金都查完，再决定是否做下一步预算检查。')
  const orderResult = live()
  const reserveResult = live()
  const choiceResult = live()
  function change(key,value) {
    const current = route()
    if (current[key]!==value) {
      if (key==='order') {
        delete current.reserve
        delete current.move
      }
      if (key==='reserve') delete current.move
      delete current.shares
      delete current.cash
      delete current.eligible
      current.checked = false
      current.passed = false
    }
    current[key] = value
    refresh(key)
  }
  const checkOrder = chooser('查看卖单',['独立查正式回单','只看已报'],route().order,index=>change('order',index))
  const setAside = chooser('处理明早用款',['圈出 1,000','把现金全算闲钱'],route().reserve,index=>change('reserve',index))
  const decide = chooser('今晚的决定',['继续模拟','拿 1,000 进预算检查'],route().move,index=>change('move',index))
  orders.append(checkOrder.list,orderResult)
  reserve.append(setAside.list,reserveResult)
  choice.append(decide.list,choiceResult)
  const close = section('说出三项结果','按目前的证据作答。每次改上一步，后面的决定需要重新选。')
  const form = el('form','six-story-check')
  const shareField = field('仍持有','股',route().shares)
  const cashField = field('留足明早用款后，余钱',unit,route().cash)
  const result = live()
  const eligibility = chooser('能否进预算检查',['能进入','暂不能进入'],route().eligible,index=>{
    route().eligible = index
    edit()
  })
  function edit() {
    route().checked = false
    route().passed = false
    paintQuiz(false)
    paintProgress()
    ctx.save()
  }
  shareField.input.addEventListener('input',()=>{
    route().shares = shareField.input.value
    edit()
  })
  cashField.input.addEventListener('input',()=>{
    route().cash = cashField.input.value
    edit()
  })
  const check = el('button','button-secondary','核对三项')
  check.type = 'submit'
  form.append(shareField.row,cashField.row,eligibility.list,check)
  const otherGroup = button('',()=>{
    switchTo(1-version())
    jump(title)
  })
  close.append(form,result,otherGroup)
  form.addEventListener('submit',event=>{
    event.preventDefault()
    route().checked = true
    paintQuiz(true)
    paintProgress()
    ctx.save()
  })
  const marketOrder = ctx.market==='A' ? {id:'A8',part:1,label:'回看怎么查原单'} :
    {id:'U12',part:2,label:'回看怎么查原单'}
  function showWarning(node,message,fresh,target) {
    reply(node,message,false,fresh)
    if (target) {
      node.append(document.createTextNode(' '),revisit(target,'回到章末小情景'))
      if (fresh) keepInView(node)
    }
  }
  function clear(node,text='') {
    node.textContent = text
    verdict(node,null,false)
  }
  function tintSelected(choice,index,ok) {
    Array.from(choice.list.children).forEach((node,i)=>tint(/** @type {HTMLElement} */(node),i===index?ok:null))
  }
  function paintQuiz(fresh) {
    const current = route()
    const info = overnight(version(),current.order===0,current.reserve===0)
    clear(result)
    otherGroup.hidden = true
    tint(shareField.input,null)
    tint(cashField.input,null)
    tintSelected(eligibility,current.eligible,null)
    if (!current.checked) return
    if (current.order!==0 || current.reserve!==0) {
      current.passed = false
      showWarning(result,'先完成两项核对，再填写。'+(current.order!==0?'要补查正式回单。':'')+
        (current.reserve!==0?'要先留出明早用款。':''),fresh,null)
      return
    }
    const shareOK = integer(current.shares)===info.held
    const cashOK = integer(current.cash)===info.free
    const choiceOK = current.eligible===(info.allowed?0:1)
    tint(shareField.input,shareOK)
    tint(cashField.input,cashOK)
    tintSelected(eligibility,current.eligible,choiceOK)
    const errors = []
    if (!shareOK) errors.push('用 100 股减回执里的成交数')
    if (!cashOK) errors.push('现金扣除明早的 1,000 '+unit)
    if (!choiceOK) errors.push('检查余钱能否覆盖 1,000 '+unit)
    current.passed = shareOK && cashOK && choiceOK
    const other = 1-version()
    if (current.passed && !state.overnightRoutes[other].passed) {
      otherGroup.hidden = false
      otherGroup.textContent = other===0?'去核对甲组':'去核对乙组'
    }
    reply(result,current.passed ?
      (otherGroup.hidden?'甲、乙两组都已完成。':'三项对齐。这个账户已核好。接着试另一组。') : '再核对：'+errors.join('，')+'。',
      current.passed,fresh)
  }
  function refresh(fresh='') {
    const current = route()
    const verified = current.order===0
    const reserved = current.reserve===0
    const info = overnight(version(),verified,reserved)
    balance.textContent = (version()===0?'甲组':'乙组')+'现金 '+shown(cash(version()))+' '+unit+
      '，原有 100 股，明早要交 1,000 '+unit+'。无费用。'
    reserve.hidden = current.order===undefined
    choice.hidden = current.reserve===undefined
    close.hidden = current.move===undefined
    checkOrder.mark(current.order??-1)
    setAside.mark(current.reserve??-1)
    decide.mark(current.move??-1)
    eligibility.mark(current.eligible??-1)
    tintSelected(checkOrder,current.order,verified)
    tintSelected(setAside,current.reserve,reserved)
    tintSelected(decide,current.move,current.move===1 ? info.allowed : null)
    clear(orderResult)
    if (verified) reply(orderResult,'回单成交 '+(version()===0?0:100)+' 股，仍持有 '+info.held+' 股。',true,fresh==='order')
    if (current.order===1) showWarning(orderResult,'只看到已报，当前持股未核。卖款先不计入可用。',fresh==='order',marketOrder)
    clear(reserveResult)
    if (reserved) reply(reserveResult,'圈出 1,000 '+unit+' 后，余 '+shown(info.free)+' '+unit+'。',true,fresh==='reserve')
    if (current.reserve===1) showWarning(reserveResult,'漏留明早的钱，会多算 1,000 '+unit+'。先改现金用途。',fresh==='reserve',
      {id:'F1',part:2,label:'回看怎么留用款'})
    clear(choiceResult)
    if (current.move===0) clear(choiceResult,'可继续模拟。上面标出的缺项仍待处理。')
    if (current.move===1 && info.allowed) reply(choiceResult,'可以进预算检查。还要单独核模拟和考试两道关。',true,fresh==='move')
    if (current.move===1 && !info.allowed) {
      const blockers = []
      if (!verified) blockers.push('回单未核')
      if (!reserved) blockers.push('明早用款未留')
      if (info.short>0) blockers.push('留足用款后还差 '+shown(info.short)+' '+unit)
      showWarning(choiceResult,'先纠正再检查：'+blockers.join('，')+'。',fresh==='move',null)
    }
    shareField.input.value = current.shares??''
    cashField.input.value = current.cash??''
    paintQuiz(false)
    paintProgress()
    if (fresh || root.isConnected) ctx.save()
  }
  root.append(orders,reserve,choice,close,button('回到成绩地图',onBack,'text-link'))
  refresh()
  return root
}
