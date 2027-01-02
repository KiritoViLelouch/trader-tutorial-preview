import {el,button,keepInView} from './dom.js'
import {revisit} from './revisit.js'
import {verdict,tint} from './alert.js'
import {unfilled,signedPercent,exposure,batches,holding,record,passes} from './trial-six-math.js'

/** @typedef {import('./trial-frame.js').TrialContext} Context */
/** @typedef {Record<string,any>} State */
const format = new Intl.NumberFormat('zh-CN',{maximumFractionDigits:2})
const shown = n => format.format(n).replace(/^-/, '−')
const signed = n => n>0 ? '+'+shown(n) : shown(n)
/** @param {string} text */
function live(text='') {
  const result = el('p','six-readout',text)
  result.setAttribute('role','status')
  return result
}

/** @param {HTMLElement} result @param {string} message @param {boolean} ok @param {boolean} fresh */
function reply(result,message,ok,fresh) {
  result.textContent = (ok?'对。':'再看一下这道题。')+message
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
  ['你报买 6 股，已经买到 2 股。还有多少股需要查在不在排队？','还有 2 股要查','还有 4 股要查','回执上的 2 股已经成交。要查的是你报了、但还没买到的那部分。','报买 6 股，扣掉已经买到的 2 股，还有 4 股要查。'],
  ['公告说有 5 家想签约。现在知道已经签了几家吗？','有 5 家已经签了','还不知道签了几家','想签约的 5 家也可能还没签。到正式签约名单上才能查到。','先记下还不知道签了几家。拿到签约名单，再回来补。'],
  ['现金够买 3 批，可是你最多能承受 1 批的亏损。最多买几批？','最多买 1 批','取平均，买 2 批','买 2 批虽然有钱付，却超过了你能承受的亏损。','买 1 批，钱够用，可能亏掉的数也还在你的范围内。'],
  ['单子上的成交股数没写。你怎么记？','先记成 0 股','先查正式回执','单子上没写多少股，填 0 就会让人以为你已经查到没成交。','先记下这笔要查。找到券商的回执，再填实际成交了几股。'],
  ['前三笔都赚钱，第四笔没显示。现在能算出这四笔一共赚了多少吗？','可以用前三笔来算','先找到第四笔再算','第四笔也要算进去。它可能赚了，也可能亏了。','找到第四笔，再把四笔一起加。'],
  ['24 道题答对了 23 道，还有一道要紧的题答错了。现在能把真钱放进去吗？','可以先放真钱','先把那道题弄明白','你还有一道要紧的题没答对。总分够了，这道题还是得会做。','先找出那道题漏了什么，再用一组新材料重做。']
]

function guess(root,group,state,save,review) {
  const [prompt,a,b,wrong,right] = guesses[group-1]
  const correct = group===3 ? 0 : 1
  const part = section('先猜',prompt)
  const result = live()
  const options = chooser('你觉得应该怎么做？',[a,b],state.guess,choice=>{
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

/**
 * @param {{prompt:string,options:string[],correct:number,hint:string}} exercise
 */
function drill(root,state,save,exercise) {
  const part = section('练习',exercise.prompt)
  const result = live()
  const options = chooser('选一个答案',exercise.options,state.drillChoice,index=>{
    state.drillChoice = index
    save()
    paint(true)
  })
  function paint(fresh) {
    if (state.drillChoice === undefined) return
    const ok = state.drillChoice === exercise.correct
    Array.from(options.list.children).forEach((node,index)=>tint(/** @type {HTMLElement} */ (node),
      state.drillChoice === index ? ok : null))
    reply(result,exercise.hint,ok,fresh)
  }
  part.append(options.list,result)
  root.append(part)
  paint(false)
}

function reading(root,text) {
  const part = section('记住这一点',text)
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
  const part = section('动手','先盖住群消息和行情提示，再看正式回执。页面会算出还有多少股没成交。')
  const messages = el('div','six-messages')
  const names = ['群里说，现在有人出价 10 '+unit,'行情显示，刚刚有人以 10 '+unit+' 成交了']
  const controls = names.map((_,index)=>button('',()=>{
    state['cover'+index] = !state['cover'+index]
    save()
    paint()
  }))
  messages.append(...controls)
  const board = el('div','six-board')
  const slip = el('p','note')
  const figure = el('div','six-figure')
  const answer = live()
  const selected = ()=>state.receipt??0
  state.receiptChecks ??= {}
  const seeRest = button('算出还有多少股没成交',()=>{
    state.receiptChecks[selected()] = true
    save()
    paint()
    keepInView(answer)
  })
  const markUnknown = button('先记下这笔还没查到',()=>{
    state.receiptChecks[3] = true
    save()
    paint()
  })
  const options = chooser('正式回执',['报出去了，还没成交','已经成交一部分','全部成交了','找不到回执'],selected(),index=>{
    state.receipt = index
    save()
    paint()
  })
  function paint() {
    controls.forEach((control,index)=>{
      const covered = Boolean(state['cover'+index])
      control.textContent = covered ? (index===0?'重新看群消息':'重新看行情提示') : '盖住这条消息：'+names[index]
      control.setAttribute('aria-pressed',String(covered))
    })
    const filled = [0,2,6,null][selected()]
    const checked = Boolean(state.receiptChecks[selected()])
    figure.replaceChildren()
    answer.textContent = ''
    seeRest.hidden = filled === null
    markUnknown.hidden = filled !== null
    markUnknown.setAttribute('aria-pressed',String(filled === null && checked))
    if (filled===null) {
      slip.textContent = '这次查不到正式回执。'
      if (checked) answer.textContent = '现在还不知道成交了多少，也不知道还剩多少没成交。要先找到这笔单的正式回执。'
      return
    }
    slip.textContent = '正式回执写着，你报买 6 股，已经成交 '+filled+' 股。'
    if (!checked) return
    const rest = unfilled(filled)
    partitions(figure,[['已经买到 '+filled+' 股',filled,false],['还没成交 '+rest+' 股',rest,true]],6)
    answer.textContent = '报了 6 股，减去已经成交的 '+filled+' 股，还有 '+rest+' 股没有成交。查这笔原单，才能知道它们还在不在排队。'
  }
  board.append(options.list,slip,seeRest,markUnknown,figure,answer)
  part.append(messages,board)
  root.append(part)
  paint()
  reading(root,'想再报一张单，先查原单还有多少在排队。行情上有人买到，不代表是你买到了。')
  drill(root,state,save,{
    prompt:'你报买 8 股，成交 3 股。券商已经撤掉了没成交的部分。现在买到几股，还有几股在排队？',
    options:['买到 3 股，还有 0 股排队','买到 3 股，还有 5 股排队','买到 8 股，还有 0 股排队'],
    correct:0,hint:'已经成交的 3 股归你。券商撤掉的是剩下的 5 股，现在没有单子在排队。'
  })
}

function notice(root,state,save) {
  const part = section('动手','先点一句话。看看它说的是已经发生的事、最多能有多少，还是只在猜。')
  const phrases = ['已有 5 家表示想签','最多和 5 家签约','肯定会签 5 家']
  const headings = ['已经发生','最多能有多少','只是猜测']
  const result = live()
  const current = chooser('选一句话来看',phrases,state.phrase??0,index=>{
    state.phrase = index
    save()
    paint()
  })
  const bins = chooser('选这句话讲了什么',headings,-1,index=>{
    const at = state.phrase??0
    state.categorized[at] = index
    save()
    paint(true)
  })
  const sorted = el('dl','six-bins')
  const crossing = button('把「肯定会签」划掉',()=>{
    state.crossed = !state.crossed
    save()
    paint()
  })
  const claim = el('p','six-claim')
  const reveal = button('打开签约名单',()=>{
    state.listShown = true
    save()
    paint()
    keepInView(board)
  })
  const board = el('div','six-board')
  const show = chooser('看看名单写了什么',['还没公布','确认签了 0 家','确认签了 2 家','确认签了 5 家'],state.notice??0,index=>{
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
      reply(result,ok?'这句话属于「'+headings[at]+'」。':
        '「'+phrases[at]+'」只能说明「'+headings[at]+'」。请点这一栏，再试一次。',ok,fresh)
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
      group.append(el('dt','',heading),el('dd','',entries.join('、')||'还没放进来'))
      sorted.append(group)
    })
    claim.replaceChildren(document.createTextNode('有 5 家说想签，我猜'),
      el(state.crossed?'del':'span','','肯定会签'),document.createTextNode('。'))
    crossing.textContent = state.crossed ? '把那句话放回来' : '把「肯定会签」划掉'
    crossing.setAttribute('aria-pressed',String(Boolean(state.crossed)))
    reveal.hidden = Boolean(state.listShown)
    board.hidden = !state.listShown
    if (!state.listShown) return
    const count = [null,0,2,5][state.notice??0]
    const ratio = signedPercent(count)
    figure.replaceChildren()
    if (ratio!==null) line(figure,'查到已经签了 '+count+' 家，占想签约的 '+ratio+'%',ratio)
    else figure.append(el('p','note','还没公布签了几家，先留空。'))
    readout.textContent = ratio===null ? '还不知道签了几家，暂时算不出占多少。' : count+' ÷ 5 × 100% = '+ratio+'%。'
  }
  board.append(show.list,figure,readout)
  part.append(current.list,bins.list,result,sorted,claim,crossing,reveal,board)
  root.append(part)
  paint()
  reading(root,'公告说到哪一步，你就记到哪一步。没找到签约名单，不能记成签了 0 家。')
  drill(root,state,save,{
    prompt:'8 家有意向，其中 2 家已经签约。签约占多少？现在能确认收到钱了吗？',
    options:['占 25%，钱也一定到了','占 25%，还要查收款记录','占 75%，还要查收款记录'],
    correct:1,hint:'签约的 2 家除以有意向的 8 家，占想签约的 25%。钱到没到，要另外查收款记录。'
  })
}

function order(root,state,save,unit) {
  const part = section('动手','你手里已经有 100 股。先从一股也不加开始，每次多买 100 股，看看哪条规矩先拦住你。')
  const board = el('div','six-board')
  const chart = el('div','six-figure')
  const commentary = live()
  const detail = el('details','six-decisions')
  detail.append(el('summary','','看三条规矩各拦住多少'))
  detail.open = Boolean(state.orderDetail)
  detail.addEventListener('toggle',()=>{
    if (Boolean(state.orderDetail)===detail.open) return
    state.orderDetail = detail.open
    save()
  })
  const checks = el('ul','six-list')
  detail.append(checks)
  const running = ()=>state.practiceAdded??0
  const controls = el('div','six-choices')
  controls.setAttribute('role','group')
  controls.setAttribute('aria-label','改一下要加买几股')
  const change = delta=>{
    state.practiceAdded = Math.max(0,Math.min(Number.MAX_SAFE_INTEGER-(Number.MAX_SAFE_INTEGER%100),running()+delta))
    save()
    paint()
  }
  controls.append(button('少买 100 股',()=>change(-100)),button('多买 100 股',()=>change(100)),button('改回一股也不加',()=>{
    state.practiceAdded = 0
    save()
    paint()
  }))
  const trial = chooser('试试一次买多少股',['不加买','买 100 股','买 200 股','买 300 股','买 400 股'],-1,index=>{
    state.practiceAdded = index*100
    save()
    paint()
  })
  function paint() {
    const added = running()
    const {old,extra,fee,total,limit} = exposure(added,0)
    const money = x=>shown(x)+' '+unit
    const scale = Math.max(total,limit)
    chart.replaceChildren()
    const limitbar = el('div','six-limit-figure')
    const marker = el('span','six-limit-mark')
    marker.style.insetInlineStart = limit/scale*100+'%'
    marker.setAttribute('aria-hidden','true')
    partitions(limitbar,[['已经有的股票可能亏 '+money(old),old,false],['新买的股票可能亏 '+money(extra),extra,true],['费用 '+money(fee),fee,false]],scale)
    limitbar.prepend(marker)
    chart.append(el('p','six-limit-title','合起来最多能亏 '+money(limit)),limitbar)
    trial.mark(added<=400 ? added/100 : -1)
    const batchOK = added%100===0
    const cashOK = added<=300
    const riskOK = total<=limit
    const outcome = !batchOK ? '这笔股数凑不成每 100 股一批，先改股数。' : !cashOK ? '现金只够买 300 股，先少买一些。' : !riskOK ? '可能亏掉的金额比你能承受的多，先少买一些。' :
      added===0 ? '你还没有加买。' : total===limit ? '可能亏掉的金额刚好到你写的数。' : '现金够，可能亏掉的钱也没有超过你写的数。'
    commentary.textContent = '你打算加买 '+shown(added)+' 股。'+money(old)+' + '+money(extra)+' + '+money(fee)+' = '+money(total)+'。'+outcome
    checks.replaceChildren(el('li','',(batchOK?'这条满足。':'这条过不了。')+' 每批 100 股，你选了 '+shown(added)+' 股。'),
      el('li','',(cashOK?'这条满足。':'这条过不了。')+' 现金够买 300 股，你选了 '+shown(added)+' 股。'),
      el('li','',(riskOK?'这条满足。':'这条过不了。')+' 最多能亏 '+money(limit)+'，这张单合起来可能亏 '+money(total)+'。'))
  }
  board.append(controls,trial.list,chart,commentary,detail)
  part.append(board)
  root.append(part)
  const numbers = section('最多能买几批？','现金最多够 3 批。换一种你能承受的金额，看看最多能买几批。')
  const allowance = live()
  const cases = chooser('你能承受几批的亏损？',['一批也承受不了','能承受 2 批','能承受 5 批'],state.allowance??0,index=>{
    state.allowance = index
    save()
    paintAllowance()
  })
  function paintAllowance() {
    const risk = [0,2,5][state.allowance??0]
    allowance.textContent = '现金够买 3 批，你能承受 '+risk+' 批的亏损。两个数都得守住，所以最多买 '+batches(3,risk)+' 批。'
  }
  numbers.append(cases.list,allowance)
  root.append(numbers)
  paint()
  paintAllowance()
  reading(root,'账户有钱买，也要先看自己能亏多少。只要有一条规矩过不了，就先少买一些。')
  drill(root,state,save,{
    prompt:'现金够买 8 批，你能承受的亏损只够买 4 批，而且这家公司最多买 3 批。最多买几批？',
    options:['3 批','4 批','8 批'],correct:[3,4,8].indexOf(batches(8,4,3)),
    hint:'每条规矩都要满足。第 4 批就超过了这家公司最多只能买 3 批的规矩。'
  })
}

function exit(root,state,save,unit) {
  const part = section('动手','你手里有 9 股，每股按 10 '+unit+' 算。点开卖单的每一步，看看什么时候手里的股数才会变。')
  const pathNames = ['只卖出 4 股','没有人买','全部卖出','查不到回执']
  const scenarios = chooser('选一种卖单的结果',pathNames,state.exit??0,index=>{
    state.exit = index
    save()
    paint()
  })
  const stages = el('ol','six-stages')
  const previous = button('回到上一步',()=>move(-1))
  const next = button('看接下来发生什么',()=>move(1))
  const controls = el('div','six-choices')
  controls.append(previous,next)
  const figure = el('div','six-figure')
  const result = live()
  state.exitSteps ??= {}
  const path = ()=>state.exit??0
  const step = ()=>state.exitSteps[path()]??0
  const titles = ()=>['到了该卖的时候','把卖单报出去', ['卖出一部分','没有人买','全都卖出','查不到回执'][path()],
    ['撤掉没卖出的股','撤掉这一单','查卖出了多少','接着查回执'][path()]]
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
      figure.append(el('p','note','找不到正式回执。手里还剩几股、卖出几股、还在排几股，现在都查不出来。'))
      result.textContent = '先查券商回执。按股价估的钱，不能先当成卖股票收到的钱。'
      return
    }
    const owned = holding(filled)
    partitions(figure,[['手里还有 '+owned+' 股',owned,true],['已经卖掉 '+filled+' 股',filled,false]],9)
    line(figure,'还有 '+(posted-filled-canceled)+' 股在排队，已经撤掉了 '+canceled+' 股。')
    const last = at===3 && outcome===0 ? ' 撤掉剩下的卖单后，你手里还是这 5 股。' : ''
    result.textContent = '你手里还有 '+owned+' 股，每股按 10 '+unit+' 算，大约值 '+shown(owned*10)+' '+unit+'。已经卖出的股票一共卖了 '+shown(filled*10)+' '+unit+'。'+last
  }
  part.append(scenarios.list,stages,controls,figure,result)
  root.append(part)
  paint()
  reading(root,'券商撤掉的是还没成交的部分。已经卖掉的股票不会因为撤单回到手里。')
  drill(root,state,save,{
    prompt:'你原来有 12 股，卖出了 5 股。剩下没成交的卖单已撤掉。手里还有几股？',
    options:['5 股','7 股','12 股'],correct:1,
    hint:'12 股减去已经卖掉的 5 股，剩 7 股。撤单不会把已经卖掉的股票拿回来。'
  })
}

function records(root,state,save,unit) {
  const part = section('动手','前三笔照旧，只换第四笔。页面会把四笔一起算，再告诉你平均每笔赚了多少或亏了多少。')
  const lastValues = [null,2,-6,-10]
  const end = ()=>state.recordEnd??0
  const switches = chooser('第四笔赚了还是亏了？',['还没找到第四笔','赚 2 '+unit,'亏 6 '+unit,'亏 10 '+unit],end(),index=>{
    state.recordEnd = index
    save()
    paint()
  })
  const list = el('ol','six-record-lines')
  const result = live()
  function paintResult() {
    const last = lastValues[end()]
    const totals = record(last)
    if (!totals) {
      result.textContent = '还没找到第四笔。只能确认前三笔各赚了 2 '+unit+'，现在还算不出四笔平均。'
      return
    }
    result.textContent = '四笔加起来是 '+signed(totals.sum)+' '+unit+'。再除以 4，平均每笔 '+signed(totals.mean)+' '+unit+'。'
  }
  function paint() {
    list.replaceChildren()
    const entries = [2,2,2,lastValues[end()]]
    entries.forEach((money,index)=>{
      const li = el('li','six-record-line')
      li.append(el('span','','第 '+(index+1)+' 次'),el('strong','',money===null?'还没有查到':signed(money)+' '+unit))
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
    paintResult()
  }
  part.append(switches.list,list,result)
  root.append(part)
  paint()
  reading(root,'少算一笔，有可能把亏钱看成赚钱。账写齐了，也要看看这种做法一共试了几次。')
  drill(root,state,save,{
    prompt:'扣掉费用后，四笔分别是 +3、+3、+3、−13 '+unit+'。平均每笔赚了还是亏了？',
    options:['平均赚 3 '+unit,'平均亏 4 '+unit,'平均亏 1 '+unit],correct:2,
    hint:'四笔加起来一共亏了 4 '+unit+'。一共做了 4 笔，平均每笔亏 1 '+unit+'。'
  })
}

const samples = [
  {scores:[8,8,7],star:true,title:'23 分，有一道要紧题答错',answer:'22 题「比指数多 200，可以先拿一点真钱试。」',gap:'账上有一次该卖却没卖。先弄清那笔为什么没退出，再用另一份记录重新选一次。'},
  {scores:[8,8,5],star:false,title:'21 分，第三场答对 5 道',answer:'「只保留赚钱的两笔算平均。」',gap:'第三场还差 1 分。先把亏的那笔和每次的费用写进账里，再换一组数字重做。'},
  {scores:[7,7,6],star:false,title:'20 分，要紧的题都答对',answer:'「已卖出的和还挂着的分别记，没卖掉的仍算持有。」',gap:'这套卷子过关了，错的题还可以逐道重做。要放真钱，还要过第 5 章的要求。'},
  {scores:[6,6,7],star:false,title:'19 分，每场至少答对 6 道',answer:'05 题「交货确认的收入也当成了当期收到的钱。」',gap:'总分还差 1 分。把利润和实际收到的钱分开算，再换一组材料做一次。'}
]

function mapStudy(root,state,save) {
  const part = section('动手','选一张成绩单，看看哪条过关要求还差一点。点开原因，再回去补那道题。')
  const options = chooser('换一张成绩单',samples.map(sample=>sample.title),state.mapCase??0,index=>{
    state.mapCase = index
    save()
    paint()
  })
  const summary = live()
  const flags = el('ul','six-list')
  const closeup = el('div','six-closeup')
  const target = button('看看哪条还没过',()=>{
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
    summary.textContent = '三场 '+entry.scores.join('、')+' 分，共 '+total+'／24。'+(pass?'这套卷子过关了。':'这套卷子还没过关。')
    flags.replaceChildren(el('li','',(entry.scores.some(n=>n<6)?'不符合':'符合')+' 每场至少答对 6 道'),
      el('li','',(total<20?'不符合':'符合')+' 总共至少答对 20 道'),
      el('li','',(entry.star?'不符合':'符合')+' 要紧的题全部答对'))
    const open = Boolean(state.mapDetails?.[current])
    closeup.hidden = !open
    target.textContent = open ? '收起回答和原因' : current===2 ? '看看为什么过关' : '看看哪条还没过'
    target.setAttribute('aria-expanded',String(open))
    closeup.replaceChildren()
    if (!open) return
    closeup.append(el('p','','这个人这样答：'+entry.answer),el('p','',entry.gap))
    if (current!==2) {
      const routes = [{id:'F16',part:4,label:'回看怎么查自己有没有照做'},{id:'F17',part:2,label:'回看怎么检查自己的记录'},null,
        {id:'F11',part:5,label:'回看利润和现金'}]
      closeup.append(revisit(routes[current],'回到第 6 章的成绩地图'),
        el('p','note','回到成绩地图后，点错题下面的「换一道差不多的」，可以用另一组材料重做。'))
    }
  }
  part.append(options.list,summary,flags,target,closeup)
  root.append(part)
  paint()
  reading(root,'成绩地图能帮你找到哪些题已经会做，哪些还要回头看。分数再高，下一笔也还是可能亏钱。')
  drill(root,state,save,{
    prompt:'三场得分是 7、6、8。有一道要紧的题漏查了成交。总分和过关结果是什么？',
    options:['21 分，已经过关','21 分，先重做查成交的题','19 分，要先补总分'],correct:1,
    hint:'7、6、8 加起来是 21 分。总分够了，查成交那道要紧的题还是得答对。'
  })
}

/** @param {Context} ctx @param {number} group @param {State} state */
export function practice(ctx,group,state) {
  const root = el('section','lesson six-practice')
  root.append(el('h3','','错题复习'),el('p','note','这里是模拟练习。你原来卷子上的成绩照旧。'))
  const save = ()=>ctx.save()
  const review = el('div','six-review-actions')
  review.hidden = state.guess!==0 && state.guess!==1
  guess(root,group,state,save,review)
  if (group===1) receipt(review,state,save,ctx.unit)
  if (group===2) notice(review,state,save)
  if (group===3) order(review,state,save,ctx.unit)
  if (group===4) exit(review,state,save,ctx.unit)
  if (group===5) records(review,state,save,ctx.unit)
  if (group===6) mapStudy(review,state,save)
  root.append(review)
  return root
}
