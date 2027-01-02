import {realMoneyComparison} from './real-money-comparison.js'
import {button, el, jump, keepInView, link} from './dom.js'
import {schedule,activeLedger} from './trial-five-ledger.js'
import {audit, budget, decimal, drawdown} from './trial-five-math.js'
import {numericText} from './trial-five-demo-common.js'
import {realMoneyGate} from './real-money.js'

// Node 校验课程目录时没有浏览器。只复核本路线的卷面，不改动原答。
const store = typeof document==='undefined' ? null : await import('./store.js')
const currency = new Intl.NumberFormat('zh-CN',{maximumFractionDigits:2})
/** @param {number} value */
const format = value => currency.format(value)
const outcomes = [
  ['继续模拟','到下周约好的那天，照常写单，再对两本账。'],
  ['只用指数','你可以停下主动买卖的练习。按自己分散投资的计划做，并在约好的日子回来看。'],
  ['暂不投资','先把钱留给生活。以后能受得了亏损时，再把条件对一遍。']
]

/** @param {import('./trial-frame.js').TrialContext} ctx */
function personalAudit(ctx) {
  const detail = el('details','s5q-check-personal')
  const ledger = activeLedger(ctx.papers,ctx.market)
  detail.append(el('summary','','看看你自己的账做到了哪几项'))
  if (!ledger) {
    detail.append(el('p','s5q-meta','你还没有记自己的每周账。先开两本账练习，再回来检查。'))
    const start = link('trial/S5/1','开始记自己的账 →','text-link')
    start.addEventListener('click',()=>{ctx.book.weeklyOpen=true;ctx.save()})
    detail.append(start)
    return detail
  }

  const review = audit(ledger)
  const comparison = realMoneyComparison(realMoneyGate(store?.db,ctx.market))
  if (comparison) detail.append(comparison)
  const checks = el('ul','s5q-check-list')
  checks.append(el('li','',review.months + ' 个月的账已经对过。' + (review.months>=3?'下面算最近三个整月里该练习的周。':'下面看你已经记下的周。')))
  checks.append(el('li','','按时记账 ' + review.attended + '／' + review.weeks + ' 周' +
    (review.weeks ? ' · ' + format(review.attendance) + '%' : '')))
  checks.append(el('li','','按提前写好的单子照做 ' + review.kept + '／' + review.weeks + ' 周' +
    (review.weeks ? ' · ' + format(review.rate) + '%' : '')))
  if (ledger.paused && ledger.paused!=='已结束') checks.append(el('li','s5q-alert','你已暂停。'+ledger.paused))
  if (!ledger.paused && schedule(ledger).due) checks.append(el('li','s5q-alert','有一周已经该查账了。先补账，这次先不放真的钱。'))
  checks.append(el('li','',ctx.book.recovered ? '你练过换手机后怎么把账本找回来。' : '你还没练过换手机后怎么找回账本。'))
  checks.append(el('li','',review.ok ? '你按时记账和照计划做的记录都够了。接着查下面几项。' :
    '还有几项没做到，先用模拟账继续练。'))
  checks.append(el('li','','查查第 4 章的账户安全问题有没有处理，第 6 章过没过关，钱能不能闲放。最后确认资格和费用。'))
  detail.append(checks)
  if (review.ok) detail.append(link('trial/S5/exam','到小考再核对这三个月的账 →','text-link'))
  /** @type {[string,number[]][]} */
  const problems = [['大的破例',review.major],['亏到要停手的那条线',review.stopped],['没有按时照写好的做',review.missed],['还没有查到的资料',review.pending]]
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

const readiness = [
  '这笔钱可以长时间不用。眼下没有急着要还的债，生活开支也够。',
  '我查过自己能不能交易、每笔最少买多少和实际的费用。',
  '我练过买到、卖出和没成交。我能说清这笔和只买指数基金差多少，最坏会亏多少。',
  '账户的安全问题已经处理。我通过了第 6 章。',
  '账户还没有亏到该停手的时候。就算这笔钱全没了，我也受得了。',
  '我现在还愿意考虑试一笔。'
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
  const gate = realMoneyGate(store?.db,ctx.market)
  const {ledger,draw} = gate
  const confirmedFor = [ledger?.id,ledger?.weeks,revision,cap,gate.reviewed,gate.examPassed].join('/')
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
    [['L','我有多少钱可以长期不用'],['r','我愿意从这笔钱里拿出百分之几'],['B','这笔钱全没了，我最多受得了多少'],
      ['C','这次打算用掉分钱单上的多少额度'],['D','留出近期要用的钱后，还有多少现金可用']],
    [['price','每股最多愿意花多少钱'],['fee','买入要付多少费用'],['wanted','我原本打算买几股'],
      ['lossPerShare','按计划卖掉时，每股大约亏多少'],['exitFee','卖出要付多少费用'],['lossLimit','按计划卖出时，这一单最多能亏多少']]
  ]
  /** @param {string} name */
  function amount(name) {
    const value = Number(numericText(data.values[name] ?? ''))
    return Number.isFinite(value) && value >= 0 && value <= maxAmount ? value : 0
  }

  function paint() {
    const titles = ['写下自己这次最多愿意花多少','写下买入和卖出的条件','一项一项确认能不能用真钱']
    const heading = el('h4','',titles[data.at])
    const result = el('p','s5q-check-result')
    const verdict = el('p','s5q-meta')
    const comparison = el('div')
    comparison.hidden = true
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
        const value = Number(numericText(raw ?? ''))
        return /^\d+(?:\.\d+)?$/.test(numericText(raw ?? '')) && Number.isFinite(value) && value >= 0 && value <= maxAmount
      })) && amount('r') <= 100 && Number.isInteger(amount('wanted')) && price > 0
      const evidence = realMoneyGate(store?.db,ctx.market)
      const hasEvidence = evidence.ok
      const totals = data.at === 2 ? realMoneyComparison(evidence) : null
      comparison.replaceChildren(...(totals?[totals]:[]))
      comparison.hidden = !totals
      const eligible = fieldsSet && hasEvidence && readiness.every((_,index)=>data.checked[index] === true)
      const model = budget({L,r,B,C,D,price,fee,lot,wanted:amount('wanted'),lossPerShare,
        lossLimit,exitFee,stopped:!eligible})
      const qty = model.qty
      result.textContent = '算上费用，最多能花 ' + format(model.amount) + ' ' + ctx.unit + '，最多买 ' + qty + ' 股。'
      const missing=evidence.checks.filter(item=>!item.ok).map(item=>item.text).join('')
      verdict.textContent = eligible
        ? qty?'按刚才填的数，这笔连费用花 '+format(model.cost)+' '+ctx.unit+'。按计划卖出会亏 '+format(model.loss)+' '+ctx.unit+'。你也可以先不放真钱。':
            '按这些条件，连最小的一批也买不了。这次先不买。'
        : '上面算的是预算。第一笔真的钱现在只能填 0 '+ctx.unit+'。'+
          (hasEvidence?'还有数字没填好，或下面的条件还没逐项确认。':missing)
    }

    pane.replaceChildren(heading,el('p','s5q-meta','第 ' + (data.at + 1) + ' 步／3 · 金额用' + ctx.unit))
    if (stale) pane.append(el('p','s5q-alert','请回第 3 章，按现在的计划重看分钱单，再保存一份。存好前先不放真的钱。'))
    if (draw) pane.append(el('p',draw.stopped?'s5q-alert':'s5q-meta',
      '周账高点 ' + format(draw.high) + ' · 最近总值 ' + format(draw.latest) + ' · 停手线 ' +
      format(draw.line) + ' ' + ctx.unit + (draw.stopped?'。已经亏到这条线了，先不要再买。':' · 本周账还没有亏到该停手的时候。')))
    else pane.append(el('p','s5q-meta','现在还没有你的周账，查不到你写的停手线。'))
    if (data.at < 2) {
      if (data.at === 0) pane.append(el('p','s5q-meta',cap ?
        '第 3 章最近存的分钱单上，还剩' + format(cap) + ' ' + ctx.unit + '。填得更多，最多也只能按 ' + format(cap) + ' 算。' :
        '第 3 章的分钱单没有可用额度，这次按 0 算。'))
      else pane.append(el('p','s5q-meta','最少要买 ' + lot + ' 股。算按计划卖出会亏多少时，要加上买和卖的费用。还要想想如果整笔都没了，自己能不能承受。'))
      const fields = el('div','s5q-budget-fields')
      for (const [key,text] of panels[data.at]) {
        const label = el('label','s5q-input',text)
        const input = el('input')
        input.inputMode = key === 'wanted' ? 'numeric' : 'decimal'
        input.name = 's5-budget-' + key
        input.value = data.values[key] ?? ''
        input.placeholder = '0'
        input.addEventListener('input',()=>{
          const raw = numericText(input.value)
          const number = Number(raw)
          const valid = /^\d+(?:\.\d+)?$/.test(raw) && number <= (key === 'r' ? 100 : maxAmount) &&
            (key !== 'wanted' || Number.isInteger(number))
          input.setAttribute('aria-invalid',String(raw !== '' && !valid))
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
    const reset = button('清掉这次填的数字和勾选',()=>{
      data.values = {}
      data.checked = []
      go(0)
    })
    reset.dataset.action = 'reset-personal'
    moves.append(reset)
    pane.append(result,verdict,comparison,moves)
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
    const mask = action(data.masked?'看最后赚亏多少':'先盖住最后的赚亏','mask',()=>{
      data.masked = !data.masked
      ctx.save()
      paint()
      focus('[data-action="mask"]')
    })
    mask.setAttribute('aria-pressed',String(data.masked))
    group.append(mask)
    root.append(group)

    const lines = el('ul','s5q-check-list')
    if (!data.masked) lines.append(el('li','',good ? '落后时仍然照计划做。三个月以后，一共亏了 100 ' + ctx.unit + '。' :
      '三个月以后，一共赚了 300 ' + ctx.unit + '。'))
    lines.append(el('li','','已练满三个月，每个月的账都对过。13 周里有 12 周照计划做，占 92.31%。'))
    lines.append(el('li',good?'':'s5q-alert',good ? '有一周晚了一天查账，没有大的破例。' :
      '有一周付的钱超过了提前写好的上限。先停手，看看为什么。'))

    const evidence = action(data.evidence ? '收起那一周的记录' : '查看第 ' + (good ? '7':'8') + ' 周','evidence',()=>{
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
      ? '第 7 周提前写的是继续等。晚了一天回来，也没有买卖要处理。那一周记为晚了一天查账。'
      : '第 8 周写的是连费用最多花 180 ' + ctx.unit + '，回单却花了 204 ' + ctx.unit + '。这次记为超了上限。查清原因后，再模拟练满三个月。'))
    const result = el('p',good?'s5q-check-result':'s5q-check-result s5q-alert',good ?
      '这份示范账可以接着算第一次最多花多少。' : '先处理大的破例，这次先不放真的钱。')
    result.setAttribute('role','status')
    root.append(result)
    const next = el('div','s5q-actions')
    if (good) next.append(action('算第一次最多能花多少','budget',()=>go(1),true))
    else next.append(action('选接下来怎么做','plan',()=>go(3)))
    root.append(next,personalAudit(ctx))
  }

  function budgetStep() {
    const ratio = el('select')
    const presets = ['0.5','0.9','1','2']
    if (/^\d+(?:\.\d{1,8})?$/.test(data.ratio) && Number(data.ratio) <= 100 && !presets.includes(data.ratio)) {
      presets.push(data.ratio)
    }
    for (const value of presets) {
      const option = el('option','',value+'%')
      option.value = value
      ratio.append(option)
    }
    ratio.value = presets.includes(data.ratio) ? data.ratio : '1'
    const label = el('label','s5q-input','从长期不用的钱里拿出多少来试？')
    label.append(ratio)
    const numbers = el('p','s5q-meta','能长期不用的钱有 20,000，整笔全亏最多能受 180，分钱单上还剩 300，可以拿来买的现金有 500 ' + ctx.unit)
    const formula = el('p','s5q-check-formula')
    const result = el('p','s5q-check-result')
    const meaning = el('p','s5q-meta')
    result.setAttribute('role','status')
    const minimum = lot * 2 + 4
    function display() {
      const r = Number(ratio.value)
      const calculated = budget({L:20000,r,B:180,C:300,D:500,price:2,fee:4,lot,wanted:100,
        lossPerShare:2,lossLimit:180,exitFee:0,stopped:false})
      const rate = decimal(ratio.value)
      const portion = Number(20000n*rate.n/rate.d)/100
      const names = ['按比例拿出的金额','你能承受的整笔损失','分钱单上还剩的额度','能拿来买的现金']
      const candidates = [portion,180,300,500]
      const limits = candidates.flatMap((value,index)=>value===calculated.amount?[names[index]]:[])
      formula.textContent = '按这个比例能拿 '+format(portion)+' '+ctx.unit+'。四个数里最小的是“'+limits.join('”和“')+'”。'
      result.textContent = '连费用最多花 ' + format(calculated.amount) + ' ' + ctx.unit + '，最多买 ' + calculated.qty + ' 股。'
      meaning.textContent = calculated.qty ? '连费用，这笔花 ' + format(calculated.cost) + ' ' + ctx.unit + '。你也可以先不买。' :
          '连费用最少也要 ' + minimum + ' ' + ctx.unit + ' 才能买一批。预算不够，这次买 0 股。'
    }
    ratio.addEventListener('change',()=>{
      data.ratio = ratio.value
      ctx.save()
      display()
    })
    display()
    const controls = el('div','s5q-actions')
    controls.append(action('回去查看两份示范账','record',()=>go(0)),
      action('看看跌到多少要停手','drawdown',()=>go(2),true))
    root.append(numbers,label,formula,result,meaning,
      el('p','s5q-meta','模拟股价是每股 2 ' + ctx.unit + '，买入一共收 4 ' + ctx.unit + ' 的费用。最少要买 ' + lot + ' 股。'),
      controls,personalBudget(ctx,lot))
  }

  function limitStep() {
    const choices = el('div','s5q-actions')
    const result = drawdown(10000,data.value,8)
    const line = el('p','s5q-meta','账户里最多有过 10,000 ' + ctx.unit + ' ×（1 − 8%）＝ ' +
      format(result.line) + ' ' + ctx.unit + '。一旦跌到这个数，就先不要再买。')
    const read = el('p','s5q-check-result' + (result.stopped ? ' s5q-alert' : ''), format(data.value) + ' ' +
      ctx.unit + (result.stopped ? '。已经亏到你写好的那条线了，先不要再买。' : '。还没亏到要停手的时候。'))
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
    next.append(action('回去算第一次最多花多少','budget',()=>go(1)),action('选接下来怎么做','plan',()=>go(3),true))
    root.append(line,choices,read,el('p','s5q-meta','每周看一次账，可能看不到一周中跌得最低的时候。收到紧急通知时就去查。'),next)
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
        const step = !data.checkedWeeks?.[0]?'核甲的第 8 周':!data.checkedWeeks?.[1]?'核乙的第 7 周':'用乙的账算一次预算，再试一次停手的价格'
        root.append(el('p','s5q-meta','你的选择已留下。请回去看示范账，'+step+'。'))
      }
    }
    root.append(action('回去查看两份示范账','record',()=>go(0)))
  }

  function paint() {
    const labels = ['先看三个月里有没有照做','算上费用，第一次最多花多少？','跌到写好的停手线时怎么办？','现在打算怎么做？']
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
