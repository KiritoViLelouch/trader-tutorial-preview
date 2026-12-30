import {button, el, jump, keepInView, link} from './dom.js'
import {schedule,activeLedger} from './trial-five-ledger.js'
import {audit, budget, drawdown} from './trial-five-math.js'
import {savedReport} from './trial-six-state.js'

// Node 校验课程目录时没有浏览器。只复核本路线的卷面，不改动原答。
const store = typeof document==='undefined' ? null : await import('./store.js')
const currency = new Intl.NumberFormat('zh-CN',{maximumFractionDigits:2})
/** @param {number} value */
const format = value => currency.format(value)
const outcomes = [
  ['继续模拟','下一次周检照常签单、核两账。'],
  ['只用指数','可以结束主动交易练习，按自己的分散配置和复查日期执行。'],
  ['暂不投资','先把钱留给生活。以后能承受风险时，再重新核对条件。']
]

/** @param {import('./trial-frame.js').TrialContext} ctx */
function personalAudit(ctx) {
  const detail = el('details','s5q-check-personal')
  const ledger = activeLedger(ctx.papers,ctx.market)
  detail.append(el('summary','','查看本人账本的自查'))
  if (!ledger) {
    detail.append(el('p','s5q-meta','目前没有本人周账，尚不能判断。'))
    const start = link('trial/S5/1','开始记本人账 →','text-link')
    start.addEventListener('click',()=>{ctx.book.weeklyOpen=true;ctx.save()})
    detail.append(start)
    return detail
  }

  const review = audit(ledger)
  const checks = el('ul','s5q-check-list')
  checks.append(el('li','',review.months + ' 张月结。' + (review.months>=3?'下面只算最近三个整月的应练周。':'先看目前的记录。')))
  checks.append(el('li','','按时到场 ' + review.attended + '／' + review.weeks + ' 周' +
    (review.weeks ? ' · ' + format(review.attendance) + '%' : '')))
  checks.append(el('li','','按事前单照做 ' + review.kept + '／' + review.weeks + ' 周' +
    (review.weeks ? ' · ' + format(review.rate) + '%' : '')))
  if (ledger.paused && ledger.paused!=='已结束') checks.append(el('li','s5q-alert','暂停中 · '+ledger.paused))
  if (!ledger.paused && schedule(ledger).due) checks.append(el('li','s5q-alert','还有到期的周账未核，新增先按零。'))
  checks.append(el('li','',ctx.book.recovered ? '已标记练过恢复。' : '恢复副本还没有练过。'))
  checks.append(el('li','',review.ok ? '周账达到自查条件。还要逐项核对下面的条件。' :
    '周账还有条件未满足，继续模拟。'))
  checks.append(el('li','','核实 S4 的安全异常均已处理、S6 已通过，以及闲钱、费用和资格。'))
  detail.append(checks)
  if (review.ok) detail.append(link('trial/S5/exam','回到小考，复核本期月账 →','text-link'))
  /** @type {[string,number[]][]} */
  const problems = [['重大破例',review.major],['触及停手线',review.stopped],['未按时照做',review.missed],['资料待核',review.pending]]
  for (const [title,weeks] of problems) {
    if (!weeks.length) continue
    const group = el('div','s5q-check-problems')
    group.append(el('span','s5q-alert',title))
    for (const week of weeks) {
      const recover = link('trial/S5/1','查看第 ' + week + ' 周 →','text-link')
      recover.addEventListener('click',()=>{
        ctx.book.reviewWeek = week
        ctx.save()
      })
      group.append(recover)
    }
    detail.append(group)
  }
  return detail
}

/** @param {import('./trial-records.js').Ledger | undefined} ledger */
function currentDrawdown(ledger) {
  if (!ledger || !Array.isArray(ledger.details?.rows)) return null
  const capital = Number(ledger.details.config?.capital)
  const stop = Number(ledger.details.config?.stop)
  const latest = ledger.balanceCents / 100
  if (!Number.isFinite(capital) || !Number.isFinite(stop) || !Number.isFinite(latest) ||
      capital <= 0 || stop <= 0 || stop > 100 || latest < 0) return null
  const high = ledger.details.rows.reduce((max,row)=>{
    const total = row?.own?.totalCents
    return Number.isFinite(total) ? Math.max(max,total / 100) : max
  },Math.max(capital,latest))
  return {high,latest,...drawdown(high,latest,stop)}
}

const readiness = [
  '钱能长期闲置，眼下没有急要还的债或生活缺口。',
  '资格、交易单位和实际费用已经核过。',
  '练过买入、退出和未成交，能解释指数差和最坏损失。',
  '安全异常已经处理，S6 已通过。',
  '没有触到停手线，我能接受整笔损失。',
  '我现在仍愿意考虑一笔。'
]

const maxAmount = Math.floor(Number.MAX_SAFE_INTEGER / 100)

// 从 S2 换版后可以直接来试算，不能等读者再打开 S3 才发现旧分配已过期。
/** @param {import('./trial-records.js').Papers} papers @param {import('./trial-records.js').Market} market */
export function budgetSource(papers,market) {
  const plan = papers.decisions.at(-1)
  const ticket = papers.allocations.at(-1)
  const current = ticket?.market===market && Number.isSafeInteger(ticket.version) && ticket.version>0 &&
    Number.isFinite(ticket.remaining) && ticket.decisionVersion===plan?.version &&
    (!papers.decisions.length || (plan?.market===market && Number.isSafeInteger(plan.version) &&
      plan.version>0 && Number.isFinite(plan.companyLimit)))
  const cap = current ? Math.max(0,Math.min(maxAmount,ticket.remaining,plan?.companyLimit??maxAmount)) : 0
  return {cap,stale:!!ticket && !current,revision:[plan?.version,ticket?.version].join('/')}
}

/** @param {import('./trial-frame.js').TrialContext} ctx @param {number} lot */
function personalBudget(ctx,lot) {
  const root = el('details','s5q-check-personal s5q-budget-self')
  const data = ctx.state.demo.personalBudget ??= {at:0,open:false,values:{},checked:[]}
  const {cap,stale,revision} = budgetSource(ctx.papers,ctx.market)
  const ledger = activeLedger(ctx.papers,ctx.market)
  const draw = currentDrawdown(ledger)
  const exam = store?.db['trial/S6']?.[ctx.market]?.v1
  const examPassed = exam?.passed===true && savedReport(exam,ctx.market)?.passed===true
  const verified = Boolean(ctx.book.passed && examPassed && draw && !draw.stopped && ledger && audit(ledger).ok && ctx.book.recovered)
  const confirmedFor = [ledger?.id,ledger?.weeks,revision,cap,!!ctx.book.passed,examPassed].join('/')
  if (data.confirmedFor!==confirmedFor) {
    data.confirmedFor = confirmedFor
    data.checked = []
    ctx.save()
  }
  const pane = el('div','s5q-budget-pane')
  root.open = data.open
  root.addEventListener('toggle',()=>{
    if (data.open === root.open) return
    data.open = root.open
    ctx.save()
  })
  root.append(el('summary','','用自己的数字试算'),pane)

  const panels = [
    [['L','实际可长期放的钱'],['r','自己愿意试的小比例（%）'],['B','整笔损失可承受额'],
      ['C','这次占用的分配额度'],['D','扣除近期用途后的可用现金']],
    [['price','最高愿付的每股价'],['fee','买入总费'],['wanted','本来想买的股数'],
      ['lossPerShare','按退出计划估计每股会损失多少'],['exitFee','卖出总费'],['lossLimit','这单最多允许的计划损失']]
  ]
  /** @param {string} name */
  function amount(name) {
    const value = Number(data.values[name])
    return Number.isFinite(value) && value >= 0 && value <= maxAmount ? value : 0
  }

  function paint() {
    const titles = ['自己选预算上限','填买入与退出条件','逐项确认']
    const heading = el('h4','',titles[data.at])
    const result = el('p','s5q-check-result')
    const verdict = el('p','s5q-meta')
    result.setAttribute('role','status')
    function update() {
      const C = Math.min(cap,amount('C'))
      const L = amount('L')
      const r = Math.min(100,amount('r'))
      const B = amount('B')
      const D = amount('D')
      const price = amount('price')
      const fee = amount('fee')
      const lossPerShare = amount('lossPerShare')
      const lossLimit = amount('lossLimit')
      const exitFee = amount('exitFee')

      const fieldsSet = panels.every(panel=>panel.every(([key])=>{
        const raw = data.values[key]
        const value = Number(raw)
        return raw !== '' && raw !== undefined && Number.isFinite(value) && value >= 0 && value <= maxAmount
      })) && amount('r') <= 100 && Number.isInteger(amount('wanted')) && price > 0
      const hasEvidence = verified && ledger && !schedule(ledger).due && !ledger.paused
      const eligible = fieldsSet && hasEvidence && readiness.every((_,index)=>data.checked[index] === true)
      const model = budget({L,r,B,C,D,price,fee,lot,wanted:amount('wanted'),lossPerShare,
        lossLimit,exitFee,stopped:!eligible})
      const qty = model.qty
      result.textContent = '试算含费预算 ' + format(model.amount) + ' ' + ctx.unit + ' · ' + qty + ' 股'
      verdict.textContent = eligible
        ? qty?'按已填条件，含费支出 '+format(model.cost)+' '+ctx.unit+'，计划损失 '+format(model.loss)+' '+ctx.unit+'。也可以选零。':
            '在预算、数量和计划损失上限内，买不了最小一批。保持零，别往上凑。'
        : '本次新增为 0 股。' + (draw?.stopped ? '最近周账已经触及停手线。' :
          hasEvidence ? '填好有效金额并逐项确认。' : '请核对本人周账是否到期、S5 月账复核和本路线 S6 的过关记录。继续模拟。')
    }

    pane.replaceChildren(heading,el('p','s5q-meta','第 ' + (data.at + 1) + ' 步／3 · 金额用' + ctx.unit))
    if (stale) pane.append(el('p','s5q-alert','请回 S3 按本路线当前的计划复核分配并保存。复核前，新增按 0 股算。'))
    if (draw) pane.append(el('p',draw.stopped?'s5q-alert':'s5q-meta',
      '周账高点 ' + format(draw.high) + ' · 最近总值 ' + format(draw.latest) + ' · 停手线 ' +
      format(draw.line) + ' ' + ctx.unit + (draw.stopped?' · 到线，停止新增。':' · 截至周检尚未到线。')))
    else pane.append(el('p','s5q-meta','没有可核对的本人周账停手线。'))
    if (data.at < 2) {
      if (data.at === 0) pane.append(el('p','s5q-meta',cap ?
        '本机最近的 S3 分配还剩 ' + format(cap) + ' ' + ctx.unit + '。输入高过它就按 ' + format(cap) + ' 计算。' :
        '本机没有剩余的 S3 分配额度，按 0 计算。'))
      else pane.append(el('p','s5q-meta','每笔最小单位 ' + lot + ' 股。计划损失包含买卖总费，另要能承受整笔损失。'))
      const fields = el('div','s5q-budget-fields')
      for (const [key,text] of panels[data.at]) {
        const label = el('label','s5q-input',text)
        const input = el('input')
        input.type = 'number'
        input.inputMode = key === 'wanted' ? 'numeric' : 'decimal'
        input.min = '0'
        input.max = String(maxAmount)
        input.step = key === 'wanted' ? '1' : 'any'
        if (key === 'r') input.max = '100'
        if (key === 'C') input.max = String(cap)
        input.name = 's5-budget-' + key
        input.value = data.values[key] ?? ''
        input.placeholder = '0'
        input.addEventListener('input',()=>{
          input.setAttribute('aria-invalid',String(input.value !== '' && !input.validity.valid))
          data.values[key] = input.value
          data.checked = []
          ctx.save()
          update()
        })
        label.append(input)
        fields.append(label)
      }
      pane.append(fields)
    } else {
      const list = el('div','s5q-budget-fields')
      readiness.forEach((text,index)=>{
        const label = el('label','s5q-budget-consent')
        const check = el('input')
        check.type = 'checkbox'
        check.checked = data.checked[index] === true
        check.dataset.check = String(index)
        check.addEventListener('change',()=>{
          data.checked[index] = check.checked
          ctx.save()
          update()
        })
        label.append(check,el('span','',text))
        list.append(label)
      })
      pane.append(list)
    }

    const moves = el('div','s5q-actions')
    /** @param {number} at */
    function go(at) {
      data.at = at
      ctx.save()
      paint()
      const active = pane.querySelector('h4')
      if (active) jump(active)
    }
    if (data.at > 0) moves.append(button('上一步',()=>go(data.at - 1)))
    if (data.at < 2) moves.append(button('下一步',()=>go(data.at + 1),'button-primary s5q-primary'))
    const reset = button('把数字和勾选归零',()=>{
      data.values = {}
      data.checked = []
      go(0)
    })
    reset.dataset.action = 'reset-personal'
    moves.append(reset)
    pane.append(result,verdict,moves)
    update()
  }
  paint()
  return root
}

/** @param {import('./trial-frame.js').TrialContext} ctx */
export function demo(ctx) {
  const root = el('section','s5q s5q-check')
  const data = ctx.state.demo ??= {phase:0,scenario:0,masked:false,evidence:false,ratio:'1',value:9201,choice:-1}
  const lot = ctx.market === 'A' ? 100 : 1
  /** @param {string} label @param {string} action @param {()=>void} onClick @param {boolean} [primary] */
  function action(label,action,onClick,primary=false) {
    const control = button(label,onClick,primary ? 'button-primary s5q-primary' : undefined)
    control.dataset.action = action
    return control
  }
  /** @param {number} phase */
  function go(phase) {
    data.phase = phase
    if (phase===1) data.triedBudget = true
    if (phase===2) data.triedStop = true
    ctx.save()
    paint()
    if (root.firstElementChild instanceof HTMLElement) jump(root.firstElementChild)
  }

  /** @param {string} selector */
  function focus(selector) {
    const node = root.querySelector(selector)
    if (node instanceof HTMLElement) node.focus({preventScroll:true})
  }

  function recordStep() {
    const group = el('div','s5q-actions')
    const good = data.scenario === 1
    for (const [index,label] of ['甲的账本','乙的账本'].entries()) {
      const show = action(label,'case-'+index,()=>{
        data.scenario = index
        data.evidence = false
        ctx.save()
        paint()
        focus('[data-action="case-'+index+'"]')
      })
      show.setAttribute('aria-pressed',String(data.scenario === index))
      group.append(show)
    }
    const mask = action(data.masked?'显示盈亏':'遮住盈亏','mask',()=>{
      data.masked = !data.masked
      ctx.save()
      paint()
      focus('[data-action="mask"]')
    })
    mask.setAttribute('aria-pressed',String(data.masked))
    group.append(mask)
    root.append(group)

    const lines = el('ul','s5q-check-list')
    if (!data.masked) lines.append(el('li','',good ? '落后时仍照计划。期末净亏 100 ' + ctx.unit + '。' :
      '期末净赚 300 ' + ctx.unit + '。'))
    lines.append(el('li','','已满三个月 · 3 张月结均对清 · 12／13 周照做（92.31%）。'))
    lines.append(el('li',good?'':'s5q-alert',good ? '有一周迟核，无重大破例。' :
      '有一周越过了签单时写的上限。先暂停，查原因。'))

    const evidence = action(data.evidence ? '收起周账' : '核第 ' + (good ? '7':'8') + ' 周','evidence',()=>{
      data.evidence = !data.evidence
      if (data.evidence) {
        const checked = data.checkedWeeks ??= []
        checked[data.scenario] = true
      }
      ctx.save()
      paint()
      focus('[data-action="evidence"]')
      const opened = root.querySelector('.s5q-check-week')
      if (opened instanceof HTMLElement) keepInView(opened)
    })
    evidence.setAttribute('aria-expanded',String(data.evidence))
    root.append(lines,evidence)
    if (data.evidence) root.append(el('p','s5q-check-week',good
      ? '第 7 周 · 原单签了等，回来晚了一天，没有待办交易。这周记迟核。'
      : '第 8 周 · 原单含费上限 180 ' + ctx.unit + '，回单实际支出 204 ' + ctx.unit + '。这周记越限。查明原因后，重新练满三个月。'))
    const result = el('p',good?'s5q-check-result':'s5q-check-result s5q-alert',good ?
      '这份模拟账可以接着做预算练习。' : '重大破例优先处理，新增 0 股。')
    result.setAttribute('role','status')
    root.append(result)
    const next = el('div','s5q-actions')
    if (good) next.append(action('检查第一笔预算','budget',()=>go(1),true))
    else next.append(action('选接下来怎么做','plan',()=>go(3)))
    root.append(next,personalAudit(ctx))
  }

  function budgetStep() {
    const ratio = el('input')
    ratio.type = 'number'
    ratio.inputMode = 'decimal'
    ratio.min = '0'
    ratio.max = '100'
    ratio.step = 'any'
    ratio.value = data.ratio
    const label = el('label','s5q-input','示例比例（%）')
    label.append(ratio)
    const numbers = el('p','s5q-meta','可长期放 20,000 · 全损可承受 180 · 剩余额度 300 · 可用现金 500 ' + ctx.unit)
    const formula = el('p','s5q-check-formula')
    const result = el('p','s5q-check-result')
    const meaning = el('p','s5q-meta')
    result.setAttribute('role','status')
    const minimum = lot * 2 + 4
    function display() {
      const raw = ratio.valueAsNumber
      const valid = Number.isFinite(raw) && raw >= 0 && raw <= 100
      const r = valid ? raw : 0
      const calculated = budget({L:20000,r,B:180,C:300,D:500,price:2,fee:4,lot,wanted:100,
        lossPerShare:2,lossLimit:180,exitFee:0,stopped:false})
      ratio.setAttribute('aria-invalid',String(!valid))
      formula.textContent = '从 ' + format(20000*r/100) + '、180、300、500 里取最小值。'
      result.textContent = '含费预算 ' + format(calculated.amount) + ' ' + ctx.unit + ' · 最多 ' + calculated.qty + ' 股'
      meaning.textContent = !valid ? '比例填 0 到 100，未核清时按 0 计算。' :
        calculated.qty ? '这笔合计 ' + format(calculated.cost) + ' ' + ctx.unit + '。仍可选零股。' :
          '预算低于最小一笔的含费金额 ' + minimum + ' ' + ctx.unit + '，本次为零股。'
    }
    ratio.addEventListener('input',()=>{
      data.ratio = ratio.value
      ctx.save()
      display()
    })
    display()
    const controls = el('div','s5q-actions')
    controls.append(action('回执行记录','record',()=>go(0)),
      action('试一试停手线','drawdown',()=>go(2),true))
    root.append(numbers,label,formula,result,meaning,
      el('p','s5q-meta','模拟每股 2 ' + ctx.unit + '，买入总费 4 ' + ctx.unit + '，最小单位 ' + lot + ' 股。'),
      controls,personalBudget(ctx,lot))
  }

  function limitStep() {
    const choices = el('div','s5q-actions')
    const result = drawdown(10000,data.value,8)
    const line = el('p','s5q-meta','账户高点 10,000 ' + ctx.unit + ' ×（1 − 8%）＝ ' +
      format(result.line) + ' ' + ctx.unit + '。到这条线就停止新增。')
    const read = el('p','s5q-check-result' + (result.stopped ? ' s5q-alert' : ''), format(data.value) + ' ' +
      ctx.unit + (result.stopped ? ' · 停止新增，核查原退出计划。' : ' · 尚未到停手线。'))
    read.setAttribute('role','status')
    for (const value of [9201,9200,9000]) {
      const pick = action(format(value) + ' ' + ctx.unit,'value-'+value,()=>{
        data.value = value
        ctx.save()
        paint()
        focus('[data-action="value-'+value+'"]')
      })
      pick.setAttribute('aria-pressed',String(data.value === value))
      choices.append(pick)
    }
    const next = el('div','s5q-actions')
    next.append(action('回预算','budget',()=>go(1)),action('选接下来怎么做','plan',()=>go(3),true))
    root.append(line,choices,read,el('p','s5q-meta','周记录可能漏掉周中的低点。紧急通知要及时处理。'),next)
  }

  function planStep() {
    const group = el('div','s5q-options')
    outcomes.forEach(([label],index)=>{
      const pick = action(label,'plan-'+index,()=>{
        data.choice = index
        const reviewed = data.checkedWeeks?.[0] && data.checkedWeeks?.[1] && data.triedBudget && data.triedStop
        const completed = !ctx.state.practiced && reviewed
        if (reviewed) ctx.state.practiced = true
        ctx.save()
        if (completed) {
          ctx.redraw()
          queueMicrotask(()=>{
            const active = document.querySelector('.s5q-check .s5q-check-result')
            if (active instanceof HTMLElement) jump(active)
          })
        } else {
          paint()
          focus('[data-action="plan-'+index+'"]')
        }
      })
      pick.setAttribute('aria-pressed',String(data.choice === index))
      group.append(pick)
    })
    root.append(group)
    if (data.choice >= 0) {
      const choice = el('p','s5q-check-result',outcomes[data.choice][1])
      choice.setAttribute('role','status')
      root.append(choice)
      if (!ctx.state.practiced) {
        const step = !data.checkedWeeks?.[0]?'核甲的第 8 周':!data.checkedWeeks?.[1]?'核乙的第 7 周':'用乙的账本试算预算和停手线'
        root.append(el('p','s5q-meta','你的选择已留下。还需回执行记录，'+step+'。'))
      }
    }
    root.append(action('回执行记录','record',()=>go(0)))
  }

  function paint() {
    const labels = ['先看有没有照做','再算含费预算','到停手线时怎么办','选一个接下来的做法']
    const head = el('h3','',labels[data.phase])
    root.dataset.phase = String(data.phase)
    root.replaceChildren(head,el('p','s5q-meta','模拟数据 · ' + (data.phase + 1) + '／4'))
    if (data.phase === 0) recordStep()
    if (data.phase === 1) budgetStep()
    if (data.phase === 2) limitStep()
    if (data.phase === 3) planStep()
  }

  paint()
  return root
}
