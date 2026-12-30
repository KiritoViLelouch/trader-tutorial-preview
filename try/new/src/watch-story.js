import {el,keepInView} from './dom.js'
import {drillDesk} from './watch-visuals.js'
import {pick,shelf,review} from './watch-record.js'
import {
  maxLooks,times,questions,today,selectRun,retryRun,retainRun,currentBalance,isOpportunity,canLook,
  setGoal,pending,look,screen,decide,receiptText,finishDay,nextReview
} from './watch-drill.js'

/** @typedef {import('./watch-drill.js').Archive} Archive */
/** @typedef {import('./watch-drill.js').Day} Day */
/** @typedef {import('./watch-visuals.js').DrillAction} Act */
/** @typedef {'tools'|'retry'|'goals'|''} Panel */

/** @param {Day} day @param {string} at */
function hint(day,at) {
  if (!day.goal) return '先点“今天想查什么”。'
  if (pending(day)) {
    const last=day.looks.at(-1).time
    return at===last?'选买、卖或不动。':'回到 '+last+' 做决定。'
  }
  if (day.closed) return '今天已收工。'
  if (!day.looks.length) return '点时间条上的一个时刻。'
  const next=times[times.indexOf(day.looks.at(-1).time)+1]
  return '从 '+next+' 起再挑一眼，或收工。'
}

/** @param {Day} day @param {string} at */
function slots(day,at) {
  if (!day.goal) return []
  const last=times.indexOf(day.looks.at(-1)?.time)
  return times.map((time,i)=>{
    const item=day.looks.find(v=>v.time===time)
    return {
      time,current:time===at,disabled:!canLook(day,time),decision:isOpportunity(day.number,time),
      seen:!!item,settled:!!item?.receipt,missed:!item && (i<last || day.closed)
    }
  })
}

/** @param {Archive} archive @param {Panel} panel @param {Act} act */
function replacement(archive,panel,act) {
  if (!panel) return undefined
  if (panel==='tools') return shelf(archive,act)
  const box=el('div','watch-shelf')
  if (panel==='retry') {
    box.append(el('p','','重新从 3,000 元开始？这会重开'+archive.group+'组，另一组和已留作起点的流水不变。'),
      pick('reset','从第一天重来',()=>act('reset'),true),
      pick('cancel','保留这次进度',()=>act('back')))
  } else {
    const choices=el('div','watch-choices')
    const current=today(archive.runs[archive.group]).goal
    for (const [key,prompt] of Object.entries(questions)) {
      const button=pick('goal-'+key,prompt,()=>act('choose',key))
      button.setAttribute('aria-pressed',String(key===current))
      choices.append(button)
    }
    box.append(el('strong','','今天想查什么？'),choices)
  }
  return box
}

/** 一次只有一个活动组。回看只更换读数，不把旧账户复制回时间线。
 * @param {{watchDrill?:Archive}} db @param {()=>void} save */
export function watchStory(db,save) {
  const node=el('article','vignette watch-story')
  /** @type {Archive} */
  const archive=db.watchDrill ??= {group:'甲',runs:{}}
  let run=selectRun(archive,archive.group)
  /** @type {Panel} */
  let panel=''
  let reread=''

  /** @type {Act} */
  function act(key,value) {
    const day=today(run)
    let focus=''
    switch (key) {
      case 'look': {
        const seen=day.looks.some(row=>row.time===value)
        if (!look(run,value)) return
        reread=seen?value:''
        focus='look-'+value
        break
      }
      case 'tools':panel='tools';break
      case 'goal':panel='goals';break
      case 'back':focus=panel==='goals'?'goal':'tools';panel='';break
      case 'choose':
        if (!Object.hasOwn(questions,value) || !setGoal(run,/** @type {import('./watch-drill.js').Goal} */ (value))) return
        panel=''
        focus='goal'
        break
      case 'decide':
        if (value!=='买' && value!=='卖' && value!=='不') return
        if (!decide(run,reread||day.looks.at(-1)?.time,value)) return
        reread=''
        focus='reading'
        break
      case 'finish':
        if (!finishDay(run)) return
        reread=''
        focus='goal'
        break
      case 'switch':
        if (value!=='甲'&&value!=='乙') return
        run=selectRun(archive,value)
        panel=''
        reread=''
        break
      case 'retry':panel='retry';break
      case 'reset':
        run=retryRun(archive)
        panel=''
        reread=''
        break
      case 'sale':
        if (run.stage!=='sale'||!['0','100'].includes(value)) return
        run.answers.sale=Number(value)
        focus='sale-'+value
        break
      case 'funds':
        if (run.stage!=='funds'||(value!=='甲'&&value!=='乙')) return
        run.answers.funds=value
        focus='funds-'+value
        break
      case 'advance':if (!nextReview(run)) return;break
      case 'retain':if (!retainRun(archive)) return;break
      default:return
    }
    draw(focus,key)
    save()
  }

  function desk() {
    const day=today(run)
    const last=day.looks.at(-1)
    const row=reread?day.looks.find(v=>v.time===reread):last
    const at=row?.time??''
    const showReceipt=!reread && row?.receipt
    const canTrade=pending(day) && row===last
    const balance=currentBalance(day)
    const finish=day.closed?(day.number===3?'回顾三天':'进入第 '+(day.number+1)+' 天'):'今天看到这里'
    return drillDesk({
      group:run.group,day:day.number,remaining:maxLooks-day.looks.length,
      question:day.number===1?'今天只想弄清楚，收盘价是多少。':day.goal?questions[day.goal]:'今天想查什么？',
      editable:day.number>1 && !day.looks.length,
      guide:hint(day,at),slots:slots(day,at),finish:day.goal && !pending(day)?finish:'',
      canFinish:!!day.goal && !pending(day),canTrade,
      readings:row && !showReceipt?screen(run.group,day.number,at):[],
      receipt:showReceipt?receiptText(row.receipt):'',
      cash:balance.cash/100,shares:balance.shares,available:balance.available,
      replace:replacement(archive,panel,act)
    },act)
  }

  function draw(focus='',fresh='') {
    const view=run.stage==='today'?desk():panel?replacement(archive,panel,act):review(archive,act,fresh)
    node.replaceChildren(view)
    if (!node.isConnected) return
    const control=focus?node.querySelector('[data-focus="watch-'+focus+'"]'):null
    const target=control instanceof HTMLElement?control:node.querySelector('.watch-shelf, .watch-review')??view
    if (target instanceof HTMLElement) {
      if (target!==control) target.tabIndex=-1
      target.focus({preventScroll:true})
      const page=node.closest('#page')
      if (page && (!control || run.stage==='today')) page.scrollTop=0
      if (panel || !control) return
      const response=node.querySelector('.watch-check')
      if (response instanceof HTMLElement) keepInView(response)
      else keepInView(node.querySelector('.watch-drill-trades')??target)
    }
  }
  draw()
  save()
  return node
}
