import {button, el, link} from './dom.js'
import {decide} from './dialog.js'
import {create, today, schedule, sign, preview, settle, pause, correct, archive, inspect, localProblem, activeLedger} from './trial-five-ledger.js'
import {dateNumber,plusDays,audit} from './trial-five-math.js'
import {actions, amount, dated, download, errorText, facts, fields, focusSheet, fold, go, heading, message} from './trial-five-weekly-controls.js'
import {calendarFields, compareSheet, confirmMonth, execution, freshReview, monthSheet, orderFacts, previous, quoteSheet, receipt} from './trial-five-weekly-review.js'
import {orderInput, planSheet, setupPages, setupSheet, signPages} from './trial-five-weekly-plan.js'

/** @typedef {import('./trial-frame.js').TrialContext} TrialContext */
/** @typedef {import('./trial-records.js').Ledger} Ledger */
/** @typedef {ReturnType<typeof schedule>} Schedule */
/** @typedef {ReturnType<typeof preview>} Row */
/** @typedef {Record<string, any>} Draft */

const majorNames = {
  'missed-exit':'漏处理退出',
  'over-risk':'超出风险上限',
  'changed-condition':'事后换条件、换价格或改签',
  borrowed:'借钱或借股',
  'no-exit':'没有退出预案',
  'ignored-stop':'已到停手线仍新增',
  'false-fill':'把未成的单记成成交',
  other:'有其他重大破例，见执行原因'
}

const quotePages = ['own','checkOwn','base','checkBase','report','reason','monthOwn','monthBase']

function prepareReview(review) {
  const draft = {...review}
  draft.followed = review.followChoice==='yes'
  draft.major = majorNames[review.major] ?? (review.major==='none'?'':review.major)
  if (!draft.month?.total && !draft.month?.benchmark) delete draft.month
  delete draft.followChoice
  return draft
}

/** @param {Row} row */
function editReview(row) {
  /** @type {Draft} */
  const draft = structuredClone(row.review)
  draft.followChoice = draft.followed?'yes':'no'
  draft.major = Object.keys(majorNames).find(key=>majorNames[key]===draft.major) ?? (draft.major?'other':'none')
  draft.month ??= {}
  return draft
}

/** @param {Schedule} when */
function firstOrderLabel(when) {
  return when.canSign?'填写第 1 周的单子':'先写第 1 周的草稿'
}

function firstLine(when,ledger,failed) {
  if (failed) return '这台设备存不下这份记录。先把它下载下来。'
  if (!ledger) return '先选你想跟踪的一样东西，再选一只用来比较的指数基金。'
  if (when.late && when.gaps>0) {
    const end = when.week+when.gaps-1
    const lost = end===when.week?'第 '+when.week+' 周':'第 '+when.week+'、'+end+' 周'
    const range = end>when.week+1?'第 '+when.week+' 至 '+end+' 周':lost
    return '上次对到第 '+ledger.weeks+' 周，'+range+'空着，先从第 '+when.week+' 周查起。'
  }
  if (when.due && when.finished && ledger.months<3) return '今天先把第三张月账对清，再看哪些周做到了。'
  if (!when.due && when.week===1) {
    const date = '第一次查收盘价是 '+when.date+'，等当天收盘后再来。'
    if (when.order) return '第 1 周的单子已经存好了。'+date
    if (when.canSign) return '现在可以填写第 1 周的单子。'+date
    if (today(ledger.market)>plusDays(ledger.start,2)) return '第 1 周已经过了正式保存单子的时间。现在写的只能留作草稿。'+date
    return '现在可以先写草稿。从开始那天收盘后到周日，可以把单子正式存好。'+date
  }
  if (!when.due) return '下次对账是 '+when.date+'。'
  if (when.order) return '上周写的是这张单，今天先看看该不该记成交。'
  return '这周没有提前写好的单。先查收盘价和手里原来有多少。'
}

/** @param {TrialContext} ctx @returns {HTMLElement} */
export function weekly(ctx) {
  const {book,papers,market,unit} = ctx
  /** @type {Draft} */
  const draft = book.s5Weekly ??= {mode:'main', stage:1, sub:0, historyPage:0, config:{}, entries:{}}
  const root = el('section','s5w')
  root.setAttribute('aria-label','你的每周练习账')
  const progress = el('div','s5w-top')
  const sheet = el('div','s5w-sheet')
  const fault = el('p','s5w-error')
  fault.setAttribute('role','alert')
  const rescue = button('马上下载还没存好的草稿',downloadDraft)
  rescue.hidden = true
  root.append(progress,fault,rescue,sheet)

  const inline = message()
  const storageText = '本机没能保存，离开后可能丢失。请立即下载。草稿只供核对，不能代替已封的账本副本。'
  const write = () => {
    const ok = ctx.save()
    fault.textContent = ok?'':storageText
    rescue.hidden = ok
    return ok
  }
  const ui = fields(write)
  /** @type {ReturnType<typeof inspect>|null} */
  let incoming = null
  /** @type {Ledger|null} */
  let unsaved = null
  let importFile = ''
  let reading = 0
  let reviewView = ''

  /** @returns {Ledger|undefined} */
  const active = () => activeLedger(papers,market)

  const fileName = (ledger) => '每周练习-'+ledger.market+'-'+ledger.start+'.json'
  const copy = (ledger) => download(archive(ledger),fileName(ledger))
  function downloadDraft() {
    download(JSON.stringify({kind:'本机未封存草稿',market,draft},null,2),'每周练习-'+market+'-未封存草稿.json')
  }

  /** @param {Ledger} ledger @param {boolean} [add] */
  function setActive(ledger,add=false) {
    // 换本、改账或补记后，原来的风险确认不能继续沿用。
    const personal = book.sections[6]?.demo?.personalBudget
    if (personal) personal.checked = []
    // 本期已复核后正常多记一周，保留原标记。换期、换本、更正和风险例外都须重查。
    const prior = active()
    if (book.passed) book.passed = Boolean(!add && prior && prior.id===ledger.id &&
      ledger.months===prior.months && ledger.details.corrections.length===prior.details.corrections.length &&
      audit(ledger).ok)
    if (add || !active()) papers.ledgers.push(ledger)
    else papers.ledgers[papers.ledgers.length-1] = ledger
  }
  /** @param {Ledger} ledger */
  function saveCopyOnFailure(ledger) {
    if (write()) {
      unsaved = null
      return true
    }
    unsaved = ledger
    copy(ledger)
    return false
  }

  function exit() {
    book.weeklyOpen = false
    delete book.reviewWeek
    write()
    ctx.redraw()
  }

  function setScreen(mode,stage=draft.stage,sub=0) {
    if (['main','saved'].includes(draft.mode) && ['archive','history'].includes(mode)) {
      draft.returnMode = draft.mode
      draft.returnStage = draft.stage
      draft.returnSub = draft.sub
    }
    draft.mode = mode
    draft.stage = stage
    draft.sub = sub
    write()
    paint(true)
  }

  function banner(when) {
    progress.replaceChildren()
    if (draft.mode!=='main' || !when) return
    const beforeFirstQuote = when.week===1 && !when.due
    const total = beforeFirstQuote ? 3 : 4
    const stage = beforeFirstQuote ? Math.max(1,draft.stage-1) : draft.stage
    const meta = el('div','s5w-meta')
    meta.append(el('strong','','第 '+when.week+' 周'),el('span','','第 '+stage+' 步／'+total))
    const marks = el('div','s5w-progress')
    marks.setAttribute('aria-hidden','true')
    for (let i=1;i<=total;i++) {
      const mark = el('span',i===stage?'s5w-now':i<stage?'s5w-done':'')
      marks.append(mark)
    }
    progress.append(meta,marks)
  }

  function bar(primary,back,extra) {
    const node = el('div','s5w-actions')
    if (back) node.append(button(back[0],back[1]))
    if (primary) node.append(go(primary[0],primary[1]))
    if (extra) node.append(...extra)
    return node
  }

  function run(fn) {
    try {
      inline.set('')
      fn()
    } catch(error) {
      inline.set(errorText(error))
    }
  }

  function lessonTools(ledger) {
    const node = el('div','s5w-actions')
    if (ledger) node.append(button('看已经存下来的周账',()=>setScreen('history',draft.stage,draft.sub)))
    node.append(button('下载账本或打开另一份账本',()=>setScreen('archive',draft.stage,draft.sub)),button('回到课程',exit,'text-link'))
    return node
  }

  function paint(focus=false) {
    const ledger = active()
    const when = ledger ? schedule(ledger) : null
    banner(when)
    sheet.replaceChildren()
    inline.node.textContent = ''
    if (!ledger && papers.ledgers.length && draft.mode!=='setup') {
      const original = papers.ledgers.at(-1)
      draft.mode = 'archive'
      sheet.append(el('p','s5w-error feedback hexa hexa-no',localProblem(original,market)),
        el('p','','原账还在，先下载留底，再用核过的副本恢复。也可以另开一本，旧账不算入新记录。'),
        button('下载待查的本机原账',()=>download(archive(original),'待查原账-'+market+'.json')))
      archiveScreen(undefined)
    }
    else if (draft.mode==='archive') archiveScreen(ledger)
    else if (draft.mode==='history' && ledger) historyScreen(ledger)
    else if (draft.mode==='entry' && ledger) entryScreen(ledger)
    else if (draft.mode==='correct' && ledger) correctScreen(ledger)
    else if (draft.mode==='setup') setupScreen()
    else if (draft.mode==='saved' && ledger) savedScreen(ledger)
    else if (ledger && when) {
      if (ledger.paused==='已结束') {
        sheet.append(heading('这本练习已结束'),
          bar(['另开一本账继续练习',()=>openSetup()],null),lessonTools(ledger))
      } else mainScreen(ledger,when)
    }
    else {
      sheet.append(heading('你的每周练习账',firstLine(when,ledger,false)),
        el('p','note','只记练习。不要填写账号、密码或身份资料。'),
        bar(['建两本账',()=>openSetup()],null),lessonTools(null))
    }
    if (focus) focusSheet(sheet)
  }

  function openSetup(useLast=false) {
    draft.config = useLast&&active()?{...active().details.config,start:''}:{}
    setScreen('setup',1)
  }

  function checkStart() {
    const start = draft.config.start
    if (!start) throw Error('请先选一个开始练习的周五。')
    if (new Date(dateNumber(start)).getUTCDay()!==5) throw Error('你选的日期不是周五。请改选交易市场当地的周五。')
    if (start<plusDays(today(market),-2)) throw Error('你选的周五已经过了写单时间。请改选一个还没到的周五。')
  }

  function setupScreen() {
    const index = draft.sub
    sheet.append(setupSheet(ui,draft.config,index,unit,market), inline.node)
    const back = index
      ? ['上一步',()=>setScreen('setup',1,index-1)]
      : [active()?'回到原账':'返回',()=>setScreen('main',1)]
    const next = index<setupPages.length-1
      ? [setupPages[index+1],()=>run(()=>{
        if (index===1) checkStart()
        setScreen('setup',1,index+1)
      })]
      : ['建两本账',()=>run(()=>{
        try {
          checkStart()
        } catch (error) {
          setScreen('setup',1,1)
          throw error
        }
        const ledger = create(market,draft.config)
        setActive(ledger,true)
        draft.mode = 'main'
        draft.stage = 1
        draft.sub = 0
        delete draft.prepared
        delete draft.last
        saveCopyOnFailure(ledger)
        paint(true)
      })]
    sheet.append(bar(next,back))
    if (!index) sheet.append(lessonTools(active()))
  }

  function entryFor(ledger,when) {
    const key = ledger.id+'/'+when.week
    const entry = draft.entries[key] ??= {review:freshReview(), order:{review:when.nextDate}, due:when.due}
    // 上次只写了未来单草稿就离开。到了抄价日，它既不能补签，也不应变成下周的默认决定。
    if (when.due && !entry.due) {
      if (entry.order.action) {
        const old = draft.restoreDrafts ??= {}
        const versions = old[key] ??= []
        versions.push(structuredClone(entry))
      }
      entry.order = {review:when.nextDate}
      entry.due = true
      delete entry.intent
      if (draft.mode==='main' && draft.stage>2 && !entry.reviewReady && !entry.pauseOnly) {
        draft.stage = 1
        draft.sub = 0
      }
      write()
    }
    return entry
  }

  function mainScreen(ledger,when) {
    const pending = ledger.details.pending?.[0]
    if (pending) {
      const notice = el('div','s5w-stack')
      notice.append(el('p','s5w-error','第 '+pending+' 周的月账因更正需要重核。'),
        button('去重核这张月账',()=>openEntry(pending)))
      sheet.append(notice)
    }
    const entry = entryFor(ledger,when)
    banner(when)
    if (draft.stage===1) oldScreen(ledger,when,entry)
    else if (draft.stage===2) quoteFlow(ledger,when,entry,false)
    else if (draft.stage===3) signFlow(ledger,when,entry)
    else saveScreen(ledger,when,entry)
  }

  function oldScreen(ledger,when,entry) {
    const prior = ledger.details.rows.at(-1)
    if (reviewView) {
      const notice = el('p','note',reviewView)
      notice.setAttribute('role','status')
      sheet.append(notice)
      reviewView = ''
    }
    sheet.append(el('p','',firstLine(when,ledger,!!unsaved)),previous(when,prior,ledger.details.config,unit))
    const priorVersions = ledger.details.orders.filter(o=>o.week===when.week && o!==when.order)
    if (priorVersions.length) {
      const list = el('div','s5w-stack')
      for (const version of priorVersions) list.append(fold('第 '+version.version+' 版',orderFacts(version,unit)))
      sheet.append(fold('核对这一周之前签下的版本',list))
    }
    if (!when.due && when.week===1) {
      sheet.append(bar([firstOrderLabel(when),()=>setScreen('main',3)],null),lessonTools(ledger))
      return
    }
    if (when.late) sheet.append(el('p','note','先补第 '+when.week+' 周。照当时写好的单子重算，另外记下今天补账的时间。'))
    if (when.due) {
      const checkable = ui.check(entry,'checked','我核过手里剩的钱、股票或基金、还没到账的钱，以及这周的公告')
      sheet.append(checkable)
    } else {
      sheet.append(el('p','note','这一周还没到抄收盘价的日子。'))
    }
    sheet.append(inline.node,bar(['去抄收盘价',()=>run(()=>{
      if (when.due && !entry.checked) throw Error('你还没确认上周的账。对完之后勾上上面的确认，再去抄收盘价。')
      setScreen('main',2)
    })],null),lessonTools(ledger))
  }

  function quoteFlow(ledger,when,entry,editing) {
    const review = entry.review
    const mode = editing?'correct':'main'
    const move = (index) => setScreen(mode,2,index)
    const at = quotePages[draft.sub] ?? 'own'
    if (!editing && !when.due) {
      sheet.append(heading('把两个收盘价抄下来',when.week===1?'还没到第一次抄收盘价的日子。':'还没到抄收盘价的日子。'),
        el('p','note','约好的日期是 '+when.date+'。到那天收盘后再来抄价格。'),
        bar([when.week===1?firstOrderLabel(when):'写下周的单',()=>setScreen('main',3)],
          ['回去看写好的单子',()=>setScreen('main',1)]),lessonTools(ledger))
      return
    }
    if (editing) sheet.append(el('p','note','你在更正第 '+when.week+' 周。之前写的单子和回单还可以回看。'))
    if (when.late && !editing) sheet.append(el('p','note','第 '+when.week+' 周 · '+when.date+' ，今天补算这周的账'))
    let content
    let next
    let back
    if (at==='own') {
      const closures = calendarFields(ui,review)
      const recall = () => {
        calendar.replaceChildren()
        if (review.closed) calendar.append(el('p','note','这周没开市，买卖记 0。如果两本账还没开始，就另约同一天开始。'))
        else calendar.append(quoteSheet(ui,review,'own',ledger,when,unit))
      }
      closures.querySelector('input[type=checkbox]')?.addEventListener('change',recall)
      const calendar = el('div','s5w-stack')
      recall()
      content = el('div','s5w-stack')
      content.append(heading('把两个收盘价抄下来','这周如果正常开市，就抄同一个交易日的原收盘价。'),fold('交易所这周休市吗？',closures),calendar)
      next = [review.closed?'按休市记这周的账':'再抄一次自己的收盘价',()=>{
        if (review.closed) compute(ledger,when,entry,editing)
        else {
          if (!review.own.copiedAt) {
            review.own.copiedAt = new Date().toISOString()
            write()
          }
          move(1)
        }
      }]
      back = editing ? ['回去看原来那张回单',()=>setScreen('entry')] : ['回去看写好的单子',()=>setScreen('main',1)]
    } else if (at==='checkOwn' || at==='checkBase') {
      const side = at==='checkOwn'?'own':'base'
      content = compareSheet(ui,review,side,side==='own'?'跟踪品种':'基准',unit)
      next = side==='own'?['接着抄基金的收盘价',()=>move(2)]:['对两次填写，再算模拟买卖',()=>compute(ledger,when,entry,editing)]
      back = ['改第一次抄的内容',()=>move(draft.sub-1)]
    } else if (at==='base') {
      content = quoteSheet(ui,review,'base',ledger,when,unit)
      next = ['再抄一次基金的收盘价',()=>{
        if (!review.base.copiedAt) {
          review.base.copiedAt = new Date().toISOString()
          write()
        }
        move(3)
      }]
      back = ['回去核对你跟踪的股票或基金',()=>move(1)]
    } else {
      const row = sample(ledger,when,review,editing)
      if (!row) {
        sheet.append(heading('两张回单还有内容没对上','回去看看第一次抄的内容。核对日期、来源、原来的收盘价，以及当时是否能交易。'),inline.node,
          bar(['回去看第一次抄的内容',()=>move(0)],null))
        return
      }
      if (at==='report') {
        content = el('div','s5w-stack')
        content.append(heading('看两本账各模拟买到或卖掉了多少'),receipt(row,ledger,unit),execution(ui,review,'report'))
        next = ['接着写当时为什么这样做',()=>run(()=>{
          if (!review.followChoice || !review.actual?.trim()) throw Error('你还没写清这周怎么做。先选有没有照原单做，再写实际发生的事。')
          move(5)
        })]
        back = ['回去抄收盘价',()=>move(review.closed?0:3)]
      } else if (at==='reason') {
        content = execution(ui,review,'reason')
        next = [row.month?'查看这个月底的账':editing?'先看更正后的数字':'去写下周的单',()=>run(()=>{
          if (!review.reason?.trim() || !review.major) throw Error('还有内容没填。先写下当时为什么这样做，再选有没有大的破例。')
          if (row.month) move(6)
          else finishReview(ledger,when,entry,editing)
        })]
        back = ['回两张回单',()=>move(4)]
      } else {
        const base = at==='monthBase'
        content = monthSheet(row,ledger,unit,base)
        next = [base?'确认基金这本账':'接着看只买基金的账',()=>{
          confirmMonth(review.month,row,base)
          if (base) finishReview(ledger,when,entry,editing)
          else move(7)
        }]
        back = ['上一步',()=>move(draft.sub-1)]
      }
    }
    sheet.append(content,inline.node,bar(next,back))
    if ((at==='own'||at==='checkBase') && !editing) {
      sheet.append(fold('找不到报价时，可以先停下来',bar(
        ['保存草稿，暂停这周的练习',()=>pauseReview(ledger,when,entry)],
        when.week===1?['为两本账另约同一天开始',()=>openSetup(true)]:null)))
    }
  }

  function sample(ledger,when,review,editing) {
    try {
      return preview(ledger,prepareReview(review),editing?when.week:undefined)
    } catch {
      return null
    }
  }

  function compute(ledger,when,entry,editing) {
    const review = entry.review
    run(()=>{
      review.verified = true
      try {
        preview(ledger,prepareReview(review),editing?when.week:undefined)
      } catch(error) {
        review.verified = false
        write()
        throw error
      }
      setScreen(editing?'correct':'main',2,4)
    })
  }

  function finishReview(ledger,when,entry,editing) {
    run(()=>{
      if (editing) {
        setScreen('correct',4)
        return
      }
      settle(ledger,prepareReview(entry.review))
      entry.reviewReady = true
      setScreen('main',3)
    })
  }

  function pauseReview(ledger,when,entry) {
    entry.pauseOnly = true
    entry.choice = 'pause'
    if (!entry.pauseReason) entry.pauseReason = '第 '+when.week+' 周的收盘价或有关资料还没查到。'
    setScreen('main',3)
  }

  /** @returns {Ledger} */
  function pendingLedger(ledger,when,entry) {
    if (!when.due || entry.pauseOnly) return ledger
    if (!entry.reviewReady) throw Error('这周还有账没对完。先查两张回单，写下实际怎么做，到月底的话还要对月账。')
    return settle(ledger,prepareReview(entry.review))
  }

  function signFlow(ledger,when,entry) {
    const index = draft.sub
    const canSettle = entry.reviewReady && !entry.pauseOnly
    if (when.due && !canSettle && !entry.pauseOnly) {
      sheet.append(heading('两张回单还没核清','可以先写下还有哪些资料没找到。查完这周，再写给下一周的单子。'),
        bar(['回去看这周有没有买到或卖掉',()=>setScreen('main',2)],['写下要查的事，先暂停',()=>pauseReview(ledger,when,entry)]))
      return
    }
    if (entry.pauseOnly || (when.late && canSettle)) {
      const title = entry.pauseOnly?'这周先暂停':'先存补记的这一周'
      const text = entry.pauseOnly?'写下没查到的内容。把两张回单弄清楚以后，再写一张给下周的单。':'原来写过的单子会留下。存好这周补的账，再去补下一周，或记本周。'
      sheet.append(heading(title,text))
      if (entry.pauseOnly) sheet.append(ui.field(entry,'pauseReason','为什么先暂停？还有什么没查到？','textarea'))
      sheet.append(inline.node,bar(['去保存',()=>run(()=>{
        if (entry.pauseOnly && !entry.pauseReason?.trim()) throw Error('写下暂停原因，回来才知道先核哪一项。')
        entry.intent = entry.pauseOnly?'pause':'skip'
        setScreen('main',4)
      })],['回到抄价',()=>{
        entry.pauseOnly = false
        setScreen('main',2)
      }]))
      return
    }

    let current
    try {
      current = pendingLedger(ledger,when,entry)
    } catch(error) {
      sheet.append(heading('还有一处要核',errorText(error)),
        bar(['回到两张回单',()=>setScreen('main',2,0)],null))
      return
    }
    const future = schedule(current.paused?{...current,paused:''}:current)
    const statedFinish = current.months>=3 && current.months>ledger.months
    if (statedFinish && !entry.choice) {
      sheet.append(heading('第 '+current.months+' 张月结核清了','现在选继续、暂停或结束。收益不决定这一步。'),
        ui.choose(entry,'choice','接下来怎么做',[
          ['continue','继续模拟'],['pause','暂停，留待查项'],['end','结束本账']
        ]),
        inline.node,bar(['按这项决定接着做',()=>run(()=>{
          if (!entry.choice) throw Error('先选继续、暂停或结束。')
          setScreen('main',3)
        })],['回到抄价',()=>setScreen('main',2)]))
      return
    }
    if (entry.choice==='pause' || entry.choice==='end') {
      const isPause = entry.choice==='pause'
      sheet.append(heading(isPause?'暂停并留待查项':'结束本账'))
      if (isPause) sheet.append(ui.field(entry,'pauseReason','为什么先暂停？还有什么没查到？','textarea'))
      sheet.append(inline.node,bar(['去保存',()=>run(()=>{
        if (isPause&&!entry.pauseReason?.trim()) throw Error('请写下暂停原因。')
        entry.intent = entry.choice
        setScreen('main',4)
      })],['返回选择',()=>{
        entry.choice = ''
        setScreen('main',3)
      }]))
      return
    }
    if (!index && entry.order.review!==future.nextDate && !entry.order.action) {
      entry.order.review = future.nextDate
      write()
    }
    sheet.append(planSheet(ui,entry.order,index,future,current,unit),inline.node)
    const next = index<signPages.length-1
      ? ['接着'+signPages[index+1],()=>run(()=>{
        if (!index && !entry.order.action) throw Error('还没选下周怎么做。请先选买、卖、持有或等待。')
        setScreen('main',3,index+1)
      })]
      : [future.canSign?'检查下一单':'把下周的单子先存为草稿',()=>run(()=>{
        if (future.canSign) sign(current.paused?pause(current,''):current,orderInput(entry.order))
        entry.intent = future.canSign?'sign':'draft'
        setScreen('main',4)
      })]
    const back = index ? ['上一步',()=>setScreen('main',3,index-1)]
      : statedFinish ? ['返回选择',()=>{
        entry.choice = ''
        setScreen('main',3)
      }] : !when.due && when.week===1 ? ['回去看第一次查账的安排',()=>setScreen('main',1)]
        : ['回到抄价',()=>setScreen('main',2)]
    const extra = []
    if (!future.canSign) sheet.append(el('p','note','周五收盘后到周日，才可以把下周的单子正式存好。现在可以先保存草稿。'))
    if (future.canSign && current.paused) sheet.append(el('p','note','存好下周的单子之后，账本就会继续记。'))
    if (!index) {
      if (when.order && !when.due) sheet.append(fold('查看已经存好的这一版单子',orderFacts(when.order,unit)))
      if (canSettle) extra.push(button('本周不签下一单',()=>{
        entry.intent = 'skip'
        setScreen('main',4)
      }))
    }
    if (future.canSign && index===signPages.length-1) extra.push(button('只把这张单子存成草稿',()=>{
      entry.intent = 'draft'
      setScreen('main',4)
    }))
    sheet.append(bar(next,back,extra))
  }

  function candidate(ledger,when,entry) {
    let next = pendingLedger(ledger,when,entry)
    if (entry.intent==='sign') next = sign(next.paused?pause(next,''):next,orderInput(entry.order))
    else if (entry.intent==='pause') next = pause(next,entry.pauseReason)
    else if (entry.intent==='end') next = pause(next,'已结束')
    return next
  }

  function saveScreen(ledger,when,entry) {
    let next
    try {
      next = candidate(ledger,when,entry)
    } catch(error) {
      sheet.append(heading('这次还不能存好这张单',errorText(error)),
        bar(['回去检查',()=>setScreen('main',3)],null))
      return
    }
    const signed = entry.intent==='sign'
    const row = next.weeks>ledger.weeks?next.details.rows.at(-1):null
    const lastOrder = signed?next.details.orders.at(-1):null
    sheet.append(heading('保存前再看一眼',row?'看一遍本周的回单和下次看账的日期。':'看看下次的日期和这次要存的内容。'))
    if (row) sheet.append(receipt(row,next,unit))
    if (lastOrder) sheet.append(facts([
      ['下周打算怎么做',actions[lastOrder.action]],
      ['下一次检查',lastOrder.review],
      ['计划损失',amount(lastOrder.lossCents,unit)],
      ['连费用一共最多花多少',lastOrder.cap+' '+unit]
    ]),fold('检查下一单的全部条件',orderFacts(lastOrder,unit)))
    else sheet.append(facts([
      ['下次周检',schedule(next).date],
      ['这次保存',entry.intent==='draft'?'下一单草稿':entry.intent==='pause'?'为什么先暂停？还有什么没查到？':entry.intent==='end'?'本账结束记录':'本周回单']
    ]))
    if (next.paused) sheet.append(el('p','note',next.paused))
    const label = signed?(row?'保存本周并封好下一单':'保存并封好下一单'):
      row?'保存本周':entry.intent==='draft'?'保存草稿':'保存这次记录'
    sheet.append(inline.node,decide(label,()=>run(()=>{
      const result = candidate(ledger,when,entry)
      setActive(result)
      if (row || signed) {
        const key = ledger.id+'/'+when.week
        if (row && entry.intent==='draft') {
          const future = entryFor(result,schedule(result))
          future.order = structuredClone(entry.order)
        }
        delete draft.entries[key]
      }
      draft.last = {week:result.weeks,month:row?.month,intent:entry.intent,date:schedule(result).date,
        id:result.id,signed}
      draft.mode = 'saved'
      draft.last.ok = true
      if (!saveCopyOnFailure(result)) draft.last.ok = false
      paint(true)
    }),'回到上一步',()=>setScreen('main',3)))
  }

  function savedScreen(ledger) {
    const when = schedule(ledger)
    const success = draft.last?.ok && draft.last.id===ledger.id
    let text
    if (!success) text = '这台设备没能保存记录。页面已经开始下载一份，请看看文件有没有存下。'
    else if (draft.last.intent==='draft' && !draft.last.week) text = '下一单草稿已留在本机。'
    else if (draft.last.week) text = '已存到第 '+draft.last.week+' 周。'
    else if (draft.last?.signed) text = '下一单已保存在本机。'
    else text = '已保存在本机。'
    sheet.append(heading('你的每周练习账',text))
    if (success && draft.last?.signed) sheet.append(el('p','','单子已经存好了。下次查账是 '+when.date+'。'))
    if (success && draft.last?.signed && !ledger.weeks) sheet.append(el('p','note',
      '从第一张单存好的 '+when.signed+' 起数月份。每周还是周五对账。'))
    if (success && draft.last?.month) sheet.append(el('p','note','第 '+draft.last.month+' 张月结已核。换机前也留一份副本。'))
    if (ledger.paused) sheet.append(el('p','note',ledger.paused))
    if (success && draft.last?.intent==='draft') sheet.append(el('p','note','草稿可以另外下载。导入账本时，草稿不会算作提前写好的单子。'))
    sheet.append(el('p','note','副本含你写的理由，请在自己的设备保管。'),
      bar(['导出副本',()=>copy(ledger)],null,
        [button('下载还没存好的草稿',downloadDraft)].filter(()=>draft.last?.intent==='draft'||!success)))
    if (ledger.months>=3) sheet.append(link('trial/S5/6','去 S5.6 做自查 →','text-link'))
    if (ledger.paused==='已结束') sheet.append(button('另开一本账继续练习',()=>openSetup()))
    else {
      sheet.append(button(nextLabel(when,draft.last),()=>continueWork(when,draft.last)))
      if (ledger.paused && !when.due) sheet.append(button('解除暂停，继续模拟',()=>run(()=>{
        const next = pause(ledger,'')
        setActive(next)
        draft.mode = 'main'
        draft.stage = 1
        draft.sub = 0
        saveCopyOnFailure(next)
        paint(true)
      })))
    }
    sheet.append(lessonTools(ledger))
  }

  function nextLabel(when,saved) {
    if (when.late) return '补第 '+when.week+' 周'
    if (when.due) return '打开第 '+when.week+' 周'
    if (saved?.intent==='draft') return '回下一单草稿'
    return '看下次安排'
  }

  function continueWork(when,saved) {
    if (saved?.intent==='pause') {
      const ledger = active()
      if (!ledger) return
      const entry = entryFor(ledger,when)
      entry.pauseOnly = false
      entry.choice = ''
      setScreen('main',when.due?2:1)
    } else if (saved?.intent==='draft' && !when.due) setScreen('main',3)
    else setScreen('main',1)
  }

  function returnMain() {
    delete book.reviewWeek
    setScreen(draft.returnMode||'main',draft.returnStage||1,draft.returnSub||0)
  }

  function openEntry(week) {
    if (['main','saved'].includes(draft.mode)) {
      draft.returnMode = draft.mode
      draft.returnStage = draft.stage
      draft.returnSub = draft.sub
    }
    book.reviewWeek = week
    draft.reviewOpened = week
    setScreen('entry')
  }

  function historyScreen(ledger) {
    const rows = ledger.details.rows.slice().reverse()
    const index = draft.historyPage||0
    sheet.append(heading('已存的周账','这里的价格来自你自己抄的记录。'))
    const pendingOrders = ledger.details.orders.filter(order=>order.week>ledger.weeks)
    if (pendingOrders.length) {
      const list=el('div','s5w-stack')
      for (const order of pendingOrders) list.append(fold('第 '+order.version+' 版 · '+actions[order.action],orderFacts(order,unit)))
      sheet.append(fold('看还没到查账日的单子和以前写的版本',list))
    }
    if (!rows.length) sheet.append(el('p','','这本账还没有保存过任何一周。'))
    else {
      const list = el('ul','s5w-history-list')
      for (const row of rows.slice(index,index+3)) {
        const item = el('li')
        const pending = ledger.details.pending?.includes(row.week)
        const tag = pending?' · 月账待重核':row.month?' · 第 '+row.month+' 张月结':''
        item.append(button('第 '+row.week+' 周 · '+row.date+' · '+row.status+tag,()=>openEntry(row.week)))
        list.append(item)
      }
      sheet.append(list)
    }
    const nav = []
    if (index) nav.push(button('较新的周',()=>{
      draft.historyPage = Math.max(0,index-3)
      write()
      paint(true)
    }))
    if (index+3<rows.length) nav.push(button('较早的周',()=>{
      draft.historyPage = index+3
      write()
      paint(true)
    }))
    sheet.append(bar(null,['回到当前周',returnMain],nav))
  }

  function entryScreen(ledger) {
    const row = ledger.details.rows.find(row=>row.week===Number(book.reviewWeek))
    if (!row) {
      sheet.append(heading('找不到这周的回单'),
        bar(['看已经存下来的周账',()=>setScreen('history')],['回到当前周',returnMain]))
      return
    }
    const details = ledger.details
    sheet.append(heading('第 '+row.week+' 周回单',row.date+' · '+row.status),receipt(row,ledger,unit))
    if (details.pending?.includes(row.week)) sheet.append(el('p','s5w-error','这张月账需要重核。点「追加更正」，用当周流水复算。'))
    const read = el('div','s5w-stack')
    const notes = row.review
    const follow = row.status==='休市'?'交易所公告休市。这周不用算作该练的一周。':
      row.major?'这周有大的破例，不能算照计划做了。':!row.order?'没有提前写好的单，不能算照计划做了。':
      row.status==='补记'?'这周是后来补算的，不能算按时照做。':row.kept?'按时照做':'本周有破例'
    read.append(facts([
      ['你的收盘价从哪里抄的',notes.own?.source||'无报价'],
      ['基金的收盘价从哪里抄的',notes.base?.source||'无报价'],
      ['什么时候抄了自己的收盘价',notes.own?.copiedAt?new Date(notes.own.copiedAt).toLocaleString('zh-CN'):'—'],
      ['什么时候抄了基金的收盘价',notes.base?.copiedAt?new Date(notes.base.copiedAt).toLocaleString('zh-CN'):'—'],
      ['这一周什么时候保存的',row.recordedAt?new Date(row.recordedAt).toLocaleString('zh-CN'):'—'],
      ['照做或破例',follow],
      ['实际做法',notes.actual||'—'],['原因',notes.reason||'—'],['大的破例',row.major==='漏处理退出'?'该卖的时候没有卖':row.major||'—']
    ]))
    if (notes.notice) read.append(facts([['休市依据',notes.notice]]))
    if (!notes.closed) {
      for (const [name,q] of [['本人',notes.own],['基准',notes.base]]) {
        if (!q?.event) continue
        read.append(fold(name+'的拆分和分配依据',facts([
          ['拆分后每个旧单位换得',q.split||'1'],['新确认会收到的分红',(q.earned||'0')+' '+unit],
          ['这周实际到账',(q.paid||'0')+' '+unit],['核对依据',q.event]
        ])))
      }
    }
    if (row.month) read.append(facts([
      ['第 '+row.month+' 张月结',amount(row.own.totalCents,unit)],
      ['只买基金的账月底一共值多少',amount(row.base.totalCents,unit)],
      ['你的账比只买基金的多或少多少',amount(row.diffCents,unit,true)]
    ]))
    sheet.append(fold('看报价从哪来、你怎么做、月底怎么对账',read))
    if (row.order) sheet.append(fold('提前写好的单子，第'+row.order.version+' 版',orderFacts(row.order,unit)))
    const versions = details.orders.filter(order=>order.week===row.week)
    if (versions.length>1) {
      const orders = el('div','s5w-stack')
      for (const order of versions) orders.append(fold('第 '+order.version+' 版',orderFacts(order,unit)))
      sheet.append(fold('找这周签过的旧版',orders))
    }
    const fixes = details.corrections.filter(change=>change.week===row.week)
    if (fixes.length) {
      const prior = el('div','s5w-stack')
      for (const fix of fixes) prior.append(facts([
        ['更正时点',fix.at?new Date(fix.at).toLocaleString('zh-CN'):'—'],['更正原因',fix.reason],
        ['你的账里，哪一个价格改成了哪一个',(fix.before?.own?.price||'待核')+' → '+(fix.after?.own?.price||'待核')],
        ['基金账里，哪一个价格改成了哪一个',(fix.before?.base?.price||'待核')+' → '+(fix.after?.base?.price||'待核')]
      ]))
      sheet.append(fold('看追加的更正记录',prior))
    }
    sheet.append(bar(['追加更正',()=>{
      const key = ledger.id+'/'+row.week
      draft.edits ??= {}
      draft.edits[key] ??= {review:editReview(row),reason:''}
      setScreen('correct',2)
    }],['回周账列表',()=>setScreen('history')],[button('回到当前周',returnMain)]))
  }

  function correctScreen(ledger) {
    const week = Number(book.reviewWeek)
    const entry = draft.edits?.[ledger.id+'/'+week]
    if (!entry) {
      entryScreen(ledger)
      return
    }
    const when = schedule(ledger,week)
    if (draft.stage!==4) {
      quoteFlow(ledger,when,entry,true)
      return
    }
    const row = sample(ledger,when,entry.review,true)
    sheet.append(heading('预览第 '+week+' 周的更正','之前的回单还可以回看。页面会重新算更正后的账。请写明抄错的是哪一行。'))
    if (row) sheet.append(receipt(row,ledger,unit))
    sheet.append(ui.field(entry,'reason','更正原因','textarea'),inline.node,
      bar(null,['回到核价',()=>setScreen('correct',2,0)]),
      decide('追加更正',()=>run(()=>{
        const next = correct(ledger,week,prepareReview(entry.review),entry.reason)
        setActive(next)
        delete draft.edits[ledger.id+'/'+week]
        draft.mode = 'entry'
        saveCopyOnFailure(next)
        paint(true)
      }),'取消更正',()=>{
        delete draft.edits[ledger.id+'/'+week]
        setScreen('entry')
      }))
  }

  function archiveScreen(ledger) {
    sheet.append(heading('下载账本或打开另一份账本','下载的账里有你写的私人理由和练习记录，请存在自己的设备上。'))
    if (incoming) {
      const result = incoming
      const found = result.ledger
      sheet.append(heading('打开前先看看文件里的账',importFile),
        facts([
          ['市场和币种',(found.market==='A'?'A 股':'美股')+' · '+unit],
          ['开始日',dated(found.start)],['最后记录',dated(found.asOf)],['已记周数',String(found.weeks)],
          ['已核月账',String(found.months)],['你的账最后值多少钱',amount(found.balanceCents,unit)],
          ['只买基金的账最后值多少钱',amount(found.benchmarkCents,unit)],['还差什么',!result.missing||result.missing==='无缺项'?'什么都不差':result.missing],
          ['冲突',result.conflict?'这一本在当前设备已有不同记录。':'未发现冲突']
        ]))
      if (result.duplicate && found.id!==ledger?.id) {
        sheet.append(el('p','','这份副本已在本机以前的账本里。原来正在记的账本会留存。'),
          decide('切回这本账',()=>useImport(false),'取消，保留原账',cancelImport))
      } else if (result.duplicate) {
        sheet.append(el('p','','这份副本的记录都在本机，保留本机的进度。'),
          bar(['完成查看',cancelImport],null))
      } else if (result.conflict) {
        const old = papers.ledgers.find(item=>item?.id===found.id)
        if (old) sheet.append(facts([
          ['这台设备原来记到哪一天',dated(old.asOf)],['这台设备原来记了几周',String(old.weeks)],
          ['这台设备原来的账最后值多少钱',amount(old.balanceCents,unit)]
        ]))
        sheet.append(el('p','','选一份接着记，另一份留在备份里。'),
          bar(null,null,old?[button('先导出本机原账',()=>copy(old))]:[]),
          decide('采用导入副本',()=>useImport(true),'沿用本机版本',()=>useImport(false)),
          bar(null,['先取消，保留原账',cancelImport]))
      } else {
        if (result.extension) sheet.append(el('p','','旧记录完全一样。确认后会加进新记录，这台设备原来的账也会另存。'))
        sheet.append(decide('导入并接着记',()=>useImport(true),'取消，保留原账',cancelImport))
      }
      sheet.append(inline.node)
      return
    }
    const label = el('label','s5w-field')
    const file = el('input')
    file.type = 'file'
    file.accept = '.json,application/json'
    label.append(el('span','','选一份练习账文件，先看看里面的记录'),file)
    file.addEventListener('change',async()=>{
      const selected = file.files?.[0]
      if (!selected) return
      const token = ++reading
      inline.set('')
      try {
        const contents = await selected.text()
        if (token!==reading || draft.mode!=='archive' || !root.isConnected) return
        incoming = inspect(contents,market,papers.ledgers)
        importFile = selected.name
        paint(true)
      } catch(error) {
        if (token===reading && draft.mode==='archive' && root.isConnected) inline.set(errorText(error))
      } finally {
        file.value = ''
      }
    })
    const actionsRow = el('div','s5w-actions')
    if (ledger) actionsRow.append(go('导出当前账本',()=>copy(ledger)))
    if (unsaved || draft.restoreDrafts || Object.keys(draft.entries).length || draft.mode==='setup') {
      actionsRow.append(button('下载还没存好的草稿',downloadDraft))
      sheet.append(el('p','note','没正式存好的决定和过期草稿可以回看，不能算提前写好的单子。'))
    }
    sheet.append(actionsRow,label,inline.node)
    const books = papers.ledgers.slice(0,-1).concat(book.backups||[]).filter(Boolean)
    if (books.length) {
      const backups = el('div','s5w-stack')
      const list = books.slice().reverse()
      const selection = {}
      /** @type {import('./trial-five-weekly-controls.js').Option[]} */
      const items = list.map((item,i)=>[
        String(i),'起始 '+item.start+' · 已记 '+item.weeks+' 周 · '+amount(item.balanceCents,unit)
      ])
      const backupControls = fields(()=>{})
      backups.append(backupControls.choose(selection,'backup','留存的账本',items),
        bar(['导出选中的账本',()=>run(()=>{
          if (selection.backup==null || selection.backup==='') throw Error('先选要导出的账本。')
          copy(list[Number(selection.backup)])
        })],null))
      sheet.append(fold('找以前的账本和内容不一样的副本',backups))
    }
    sheet.append(bar(null,[(ledger||!papers.ledgers.length)?'返回':'回到课程',()=>{
      if (!ledger && papers.ledgers.length) return exit()
      ++reading
      returnMain()
    }],[button('另开一本',()=>openSetup())]))
  }

  function cancelImport() {
    ++reading
    incoming = null
    importFile = ''
    paint(true)
  }

  function useImport(accept) {
    run(()=>{
      const result = incoming
      if (!result) return
      const found = result.ledger
      const oldIndex = papers.ledgers.findIndex(ledger=>ledger?.id===found.id)
      const old = papers.ledgers[oldIndex]
      if ((result.conflict || result.extension) && old) {
        book.backups ??= []
        const backup = accept?old:found
        const same = (other) => JSON.stringify(other)===JSON.stringify(backup)
        if (!book.backups.some(same)) book.backups.push(backup)
        if (accept) papers.ledgers.splice(oldIndex,1)
      }
      if (!accept && old && old!==active()) {
        papers.ledgers.splice(oldIndex,1)
        setActive(old,true)
      } else if (accept) {
        setActive(found,true)
        if (result.conflict && book.sections.exam) {
          // 两本末值相同也可能来自不同的操作，不沿用另一份账的自评。
          delete book.sections.exam.period
          delete book.sections.exam.closingPassed
        }
      }
      if (accept) {
        for (const key of Object.keys(draft.entries)) {
          if (!key.startsWith(found.id+'/')) continue
          const revisions = draft.restoreDrafts ??= {}
          const entries = revisions[key] ??= []
          entries.push(draft.entries[key])
          delete draft.entries[key]
        }
      }
      incoming = null
      importFile = ''
      delete book.reviewWeek
      draft.mode = 'main'
      draft.stage = 1
      draft.sub = 0
      draft.historyPage = 0
      const picked = active()
      if (picked) {
        saveCopyOnFailure(picked)
        reviewView = '已经打开 '+picked.weeks+' 周的账。它最后值 '+amount(picked.balanceCents,unit)+'，先对照旧手机，再从最早漏的一周补。'
      }
      paint(true)
    })
  }

  if (book.reviewWeek && (!['entry','correct'].includes(draft.mode) || draft.reviewOpened!==book.reviewWeek)) {
    draft.reviewOpened = book.reviewWeek
    draft.mode = 'entry'
    book.weeklyOpen = true
  }
  const opened = active()
  if (opened && draft.mode==='saved' && opened.paused!=='已结束' && schedule(opened).due && draft.last?.intent!=='pause') {
    draft.mode = 'main'
    draft.stage = 1
    draft.sub = 0
  }
  paint()
  return root
}
