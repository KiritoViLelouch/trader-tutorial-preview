import {el,link,keepInView} from './dom.js'
import {responses} from './responses.js'
import {db,save} from './store.js'
import {independent,predict} from './assessment.js'
import {money,ledger,range,tone} from './widgets.js'
import {studyPath} from './catalog.js'
import {available,partsOf} from './units.js'
import {compare} from './compare.js'
import {raceArt} from './race-art.js'
import {raceFrame,receipt} from './race.js'
import {references} from './references.js'

const same = [
  {lesson:'F2', text:'一股都是公司的一小份，买股的钱可能全亏掉'},
  {lesson:'F4', text:'用卖价减买价，再乘股数，算差价赚亏'},
  {lesson:'F5', text:'都得有人愿意成交。第 5 章练习按同价先到先得，实际怎么分要看交易场所'},
  {lesson:'F6', text:'买卖会有费用，次数多了，费用会积累'},
  {lesson:'F9', text:'都能把钱分给多家公司，少受一家出事的影响'},
  {lesson:'F11',text:'上市公司都要定期公布经营和财务情况'},
  {lesson:'F14',text:'每天的价格和成交股数都能画成图'},
  {lesson:'F7',text:'同一只股票，每股跌得一样，股数越多亏得越多'}
]

const differences = [
  {name:'一次买多少',a:'100 股或其整数倍',u:'1 股起',aId:'A5',uId:'U4'},
  {name:'当天买，当天卖',a:'不能',u:'用到账款付清后可试卖，先看账户规则',aId:'A3',uId:'U4',uPart:2},
  {name:'一天最多跌多少',a:'通常 10%',u:'没有固定的每日上限',aId:'A4',uId:'U3'},
  {name:'涨跌太快时',a:'到了涨停价或跌停价，还能排队',u:'白天涨跌太快，这只股票先停 5 分钟左右',aId:'A4',uId:'U3',uPart:2},
  {name:'卖出时的税费',a:'印花税 0.05%，另有过户费和佣金。佣金查券商收费表',u:'本例不计印花税，监管费看回单',aId:'A5',aPart:4,uId:'U4',uPart:4,uLabel:'U4 查卖款交付'},
  {name:'正常交易',a:'9:30–11:30、13:00–15:00',u:'美东时间 9:30–16:00',aId:'A2',uId:'U2'},
  {name:'常见颜色',a:'红涨绿跌',u:'绿涨红跌'}
]

function destination(id, label = id, part = 1) {
  const ready = available(id)
  const target = link(ready ? studyPath(id,part) : 'map/' + id, label, ready ? 'ready' : 'preparing')
  if (!ready) target.setAttribute('aria-label',label + ' 准备中，在地图查看目录')
  return target
}

// 同屏只展开一段长内容。保留内部节点，返回时仍是刚才的报价、费用和答案。
function panel(kind,title,body) {
  const box=el('details','fork-'+kind)
  box.name='markets'
  box.append(el('summary','',title),body)
  return box
}

function tables() {
  const group = el('div','fork-tables')
  const common = el('section')
  common.append(el('h2','','一样的'),el('p','','学一次，两边都能用。'))
  for (const {lesson,text} of same) {
    const line = el('div','common-topic')
    line.append(el('span','',text),destination(lesson,'第 ' + lesson.slice(1) + ' 章'))
    common.append(line)
  }
  const loan = el('div','common-topic')
  loan.append(el('span','','用借来的钱多买，跌时会多亏'),
    destination('A33','A 股 A33.1'),destination('U9','美股 U9.1'))
  common.append(loan)
  const different = el('section')
  different.append(el('h2','','不一样的'),el('p','','点表里的章号，去看那条规则。'))
  const table = el('table','fork-table')
  table.setAttribute('aria-label','沪深主板普通股票与美股的差异')
  const header = table.createTHead().insertRow()
  for (const label of ['比较项目','A 股','美股']) {
    const head = el('th','',label)
    head.scope = 'col'
    header.append(head)
  }
  const body = table.createTBody()
  for (const {name,a,u,aId,uId,aPart,uPart,uLabel} of differences) {
    const row = body.insertRow()
    const subject = el('th','',name)
    subject.scope = 'row'
    row.append(subject)
    for (const item of [{copy:a,id:aId,part:aPart},{copy:u,id:uId,part:uPart,label:uLabel}]) {
      const cell = row.insertCell()
      cell.append(el('div','',item.copy))
      if (item.id) cell.append(destination(item.id,item.label ?? item.id,item.part))
    }
  }
  different.append(table,el('p','note','A 股以沪深主板为例，新股刚上市的前 5 个交易日另算。表中列常规交易时间。美股能否只买一股的一部分，要看你的券商。券商可能转收小额监管费，这次模拟不计。沪深普通竞价同价看先后，纽约证券交易所还会在同价订单间分配余量。'))
  different.append(destination('U5','隔夜跳过了卖价？去美股第 5 章比较两张单'))
  group.append(panel('common','两地都用得上的知识',common),
    panel('different','对照两地的交易规则',different))
  return group
}

const steps = [
  {title:'第 1 天，试买 1 股',a:'数量不够',aNote:'要从 100 股起',u:'可以买 1 股',uNote:'试单不记账'},
  {title:'第 1 天，各买 100 股',a:'买到 100 股',aNote:'股票本身 2,000 元',u:'买到 100 股',uNote:'股票本身 2,000 美元',same:true},
  {title:'第 1 天上午，涨到 21',a:'能卖 0 股',aNote:'今天新买的还不能卖',u:'能卖 100 股',uNote:'模拟中有人愿意买'},
  {title:'第 1 天下午，坏消息传来',a:'跌到 18.00',aNote:'跌了 10%，收在跌停价',u:'跌到 15.00',uNote:'跌了 25%'},
  {title:'第 2 天，过了一夜',a:'又跌到 16.20',aNote:'昨收 18 元，又跌停。能报卖价，没人接',u:'还是 15.00',uNote:'模拟中有人愿意买'},
  {title:'第 3 天，两边都有人买',a:'跌到 15.00',aNote:'可以卖出',u:'还是 15.00',uNote:'可以卖出',same:true}
]

/** @param {ReturnType<typeof raceFrame>} frame */
function logBook(frame) {
  const log = el('aside','race-log')
  log.append(el('h2','','每一步，两边怎么样了？'))
  if (frame.step === 0) log.append(el('p','', '点报价上面的按钮推进时间。这里会一行一行记下来。'))
  const rows = steps.slice(0,frame.step)
  rows.forEach((step,index) => {
    const line = el('section','race-record')
    const heading = el('h3')
    const usGone = frame.U.soldStep !== null && frame.U.soldStep < index+1
    const soldTogether = (frame.A.soldStep === index+1) === (frame.U.soldStep === index+1)
    const aligned = step.same && !usGone && soldTogether
    heading.append(step.title,el('span',aligned ? '' : 'different',aligned ? '一样' : '不一样'))
    const pair = el('div','race-comparison')
    function column(title,main,detail,quote) {
      const col = el('div')
      const sold = index+1 === quote.soldStep
      col.append(el('span','sr-only',title),el('strong','',sold ? '卖在 ' + money(quote.soldAt) : main),
        el('small','',sold ? '100 股全卖完' : detail))
      pair.append(col)
    }
    column('A 股',step.a,step.aNote,frame.A)
    column('美股',usGone ? '已经卖了' : step.u,usGone ? '之后价格不影响盈亏' : step.uNote,frame.U)
    line.append(heading,pair)
    log.append(line)
  })
  return log
}

/** @param {import('./race.js').Side} market
 * @param {ReturnType<typeof raceFrame>['A']} quote @param {number} fee */
function ticket(market,quote,fee) {
  const china = market === 'A'
  const account = receipt(market,quote.soldAt ?? quote.price,fee)
  const ticket = ledger(china ? 'A 股' : '美股',china ? '人民币' : '美元')
  ticket.node.dataset.market = china ? 'cn' : 'us'
  ticket.node.dataset.palette = db.palette || ticket.node.dataset.market
  ticket.update([
    {label:quote.soldAt == null ? '假设卖出' : '卖出',value:money(account.gross)},
    {label:'卖出费',value:money(-fee)},
    {label:'印花税',value:china ? money(-account.tax) : '本例不计'},
    {label:'买入含费',value:money(-account.spent)},
    {label:'盈亏',value:money(account.net,2,true),tone:tone(account.net),total:true}
  ])
  ticket.node.append(el('p','note',(quote.soldAt == null ? '试算后剩 ' : '卖完后剩 ') + money(account.balance)))
  return ticket.node
}

/** @param {import('./progress.js').SectionProgress} record */
export function forkPage(record) {
  const lesson = compare.parts[1]
  /** @type {import('./race.js').RaceState} */
  const state = record.art ??= {}
  const page = el('article','lesson fork-page')
  const heading = el('div','measure fork-intro')
  const h1 = el('h1')
  h1.append('同一笔买卖，',el('span','','走两个市场'))
  heading.append(h1,el('p','lead',compare.intro),el('p','note','模拟数据 · ' + lesson.scene))
  if (db.reviewTrip?.from==='learn/A1/1') {
    const quantity = differences.find(row=>row.name==='一次买多少')
    heading.prepend(el('p','bench-formula quantity-review',
      '一次买多少？沪深主板 '+quantity.a+'，美股 '+quantity.u+'。'))
  }
  const race = el('div','fork-stage')
  const main = el('section','fork-setup')
  const recall = el('details','recall')
  recall.append(el('summary','','开始前，先回想一下'),predict(compare.recall,'recall',record,'recall'))
  const guess = predict(lesson.guess,'guess',record,'guess',responses.compare[1])
  const log = el('div','fork-history')
  const receiptBox = el('section','fork-receipt')
  const fee = range({
    label:'一次买入或卖出的模拟手续费',min:0,max:20,step:1,value:state.fee ?? 5,
    ticks:[0,5,10,15,20],stepper:true,format:n => String(n),
    onInput(n) { state.fee = n; update(); save() }
  })
  const settings = el('details','race-assumptions')
  settings.append(el('summary','','查看费用条件，调整手续费'),
    el('p','note','帮你买卖的机构叫券商，每笔收多少以它的收费表为准。这里先设每笔收 5 元或 5 美元。A 股卖出另扣一笔税，叫印花税，按卖出金额的 0.05% 算。其余费用暂时忽略。'),
    fee.node)
  const stage = el('div','lab')
  stage.append(raceArt(state,save,update))
  guess.addEventListener('change',update)
  heading.append(recall,guess)
  main.append(el('p','instruction',lesson.action),stage,
    el('p','note','第一步试买 1 股，不扣钱。第二步才各买 100 股。'),
    settings)
  function update() {
    const frame = raceFrame(state)
    log.replaceChildren(logBook(frame))
    receiptBox.hidden = frame.step < 6
    if (receiptBox.hidden) return
    const grid = el('div','race-comparison')
    grid.append(ticket('A',frame.A,state.fee ?? 5),ticket('U',frame.U,state.fee ?? 5))
    const sold = frame.A.soldAt != null && frame.U.soldAt != null
    receiptBox.replaceChildren(el('h2','',sold ? '都卖掉以后，算一算' : '没卖的按现在卖出试算'),grid,
      el('p','note',frame.U.soldStep===3
        ? '你在第一天上午卖了美股。重来一次，等到第三天再卖，看看少了多少。'
        : '重来一次，试试在第一天上午就卖掉美股。'))
  }
  update()
  race.append(main,receiptBox)
  const simulation=panel('simulation','试一笔买卖，看两边的回单',race)
  simulation.open=true
  const history=panel('records','逐步核对两边的成交记录',log)
  const after = el('section','measure outcome')
  const why = el('details','reason')
  why.append(el('summary','','为什么会这样？'),el('p','',lesson.why))
  const branches = el('nav','section-nav')
  for (const {id,title} of [{id:'A1',title:'先学 A 股'},{id:'U1',title:'先学美股'}]) {
    const ready = available(id)
    branches.append(link(ready ? studyPath(id,1) : 'map/' + id, ready ? title : title.slice(2) + '目录','button-primary'))
  }
  const sources=references('compare')
  why.name=sources.name=recall.name='markets'
  const exercise=panel('practice','自己试一次，算出跌停价',independent(lesson.exercise,record))
  after.append(why,sources,exercise,
    link('exam/compare','分岔口小考 →','text-link'),branches)
  const table = tables()
  fee.node.addEventListener('change',()=>keepInView(receiptBox))
  fee.node.addEventListener('click',()=>keepInView(receiptBox))
  function unlock() {
    const waiting = record.guess == null
    for (const child of [simulation,history,table,after]) {
      if (child instanceof HTMLElement) child.hidden = waiting
    }
    receiptBox.hidden = waiting || raceFrame(state).step < 6
  }
  guess.addEventListener('change',()=>{ unlock(); keepInView(guess) })
  unlock()
  page.append(heading,simulation,history,table,after)
  return page
}
