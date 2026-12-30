import {el} from './dom.js'
import {amountText,format,split,unallocated} from './trial-three-math.js'

/** @typedef {import('./trial-frame.js').TrialContext} TrialContext */
/** @typedef {{total:number,reserve:number,cash:number,fund:number,stocks:number,earliest:number,valid:boolean,horizon?:number}} Draft */

/** @param {TrialContext} ctx @returns {Draft} */
export function allocationDraft(ctx) {
  return ctx.book.allocationDraft ?? {total:10000,reserve:4000,cash:4000,fund:4000,stocks:2000,earliest:2,valid:true}
}

/** @param {string} label @param {()=>void} onClick */
export function control(label,onClick) {
  const node = el('button','t3-control',label)
  node.type = 'button'
  node.addEventListener('click',onClick)
  return node
}

/** @param {HTMLButtonElement} node @param {boolean} selected */
export function press(node,selected) {
  node.setAttribute('aria-pressed',String(selected))
}

/** @param {string} name @param {string} [type] */
export function field(name,type='number') {
  const label = el('label','t3-field')
  const input = el('input')
  input.type = type
  if (type === 'number') {
    input.min = '0'
    input.step = '.01'
    input.inputMode = 'decimal'
  }
  label.append(el('span','',name),input)
  return {label,input}
}

/** @param {string} name @param {string} [className] */
export function group(name,className='t3-controls') {
  const node = el('div',className)
  node.setAttribute('role','group')
  node.setAttribute('aria-label',name)
  return node
}

export function live() {
  const node = el('div','t3-live')
  node.setAttribute('role','status')
  node.setAttribute('aria-atomic','true')
  return node
}

/** @param {HTMLElement} bar @param {number[]} values */
export function flow(bar,values) {
  bar.setAttribute('aria-hidden','true')
  for (let index = 0; index < values.length; index += 1) {
    const segment = /** @type {HTMLElement} */ (bar.children[index] ?? bar.appendChild(el('span')))
    segment.style.setProperty('--t3-width',String(Math.max(0,values[index])))
    segment.dataset.zero = String(values[index] <= 0)
  }
}

/** @param {TrialContext} ctx @param {(ready:boolean)=>void} complete */
export function lab(ctx,complete) {
  const state = ctx.state.lab ??= {}
  state.total ??= 10000
  state.fund ??= 0
  state.stocks ??= 0
  state.year ??= 5
  state.horizon ??= 5
  state.locked ??= false
  state.seen ??= {}
  state.denominator ??= 'long'
  state.invalid ??= {}

  const root = el('section','t3 t3-envelope')
  const money = (/** @type {number} */ value) => amountText(value,ctx.unit)
  const timeline = group('另有一笔 2,000，哪一年要用？','t3-timeline')
  const years = [1,2,3,4,5].map(year => control('第 ' + year + ' 年',()=>{
    state.year = year
    if (state.locked && year <= 3) state.seen.early = true
    update(true)
  }))
  years.forEach((choice,index)=>{choice.dataset.soon = String(index < 3)})
  timeline.append(...years)
  const when = el('p','t3-small')
  const lock = control('不能，先锁住必需款',()=>{
    state.locked = true
    if (state.year <= 3) state.seen.early = true
    update(true)
  })
  const reserveLine = el('p','t3-small')
  const locker = el('div','t3-controls')
  locker.append(lock,reserveLine)
  const total = field('手上总额（' + ctx.unit + '）')
  const horizon = field('这笔长期钱最长能放几年？')
  horizon.input.step = '1'
  horizon.input.max = '100'
  horizon.input.inputMode = 'numeric'
  horizon.input.value = state.invalid.horizon ? '' : String(state.horizon)
  const planning = el('div','t3-fields')
  planning.append(total.label,horizon.label)
  const cash = field('不入市，含必需款（' + ctx.unit + '）')
  const cashHint = el('p','t3-small','改不入市的金额时，指数基金随之调整，自选金额保留。')
  const fund = field('指数基金（' + ctx.unit + '）')
  const stocks = field('自选（' + ctx.unit + '）')
  const envelopes = el('div','t3-fields')
  envelopes.append(cash.label,fund.label,stocks.label)
  const bar = el('div','t3-flow')
  const examples = group('试排几种分法')
  const picks = [
    {label:'只投指数',fund:6000,stocks:0},
    {label:'两种都投',fund:4000,stocks:2000},
    {label:'两种都投，多留现金',fund:4000,stocks:1000},
    {label:'全部不投',fund:0,stocks:0}
  ]
  examples.append(...picks.map(pick=>control(pick.label,()=>{
    state.fund = pick.fund
    state.stocks = pick.stocks
    delete state.invalid.fund
    delete state.invalid.stocks
    delete state.invalid.cash
    syncField(fund.input,'fund')
    syncField(stocks.input,'stocks')
    update(true)
  })))
  const all = control('用全部作分母',()=>{ state.denominator = 'all'; update(true) })
  const long = control('用长期钱作分母',()=>{ state.denominator = 'long'; update(true) })
  const denominators = group('自选占比的分母')
  denominators.append(all,long)
  const output = live()
  const headline = el('p','t3-upshot')
  const explain = el('p','t3-small')
  const next = el('p','t3-small')
  output.append(headline,explain)
  root.append(
    el('p','','两年后要付学费 ' + money(2500) + '，另外留 ' + money(1500) + ' 应急。'),
    el('p','','还有 ' + money(2000) + ' 原定五年后用。改一改日期。'),
    timeline,when,el('p','','到时能少拿一点或晚交吗？'),locker,planning,
    examples,envelopes,cashHint,bar,denominators,output,next
  )

  /** @param {HTMLInputElement} input @param {'total'|'fund'|'stocks'} key */
  function syncField(input,key) {
    input.value = state.invalid[key] ? '' : String(state[key])
    input.setAttribute('aria-invalid',String(Boolean(state.invalid[key])))
  }

  /** @param {HTMLInputElement} input @param {'total'|'fund'|'stocks'} key */
  function bind(input,key) {
    syncField(input,key)
    input.addEventListener('input',()=>{
      const value = input.valueAsNumber
      if (!Number.isFinite(value) || value < 0 || input.validity.stepMismatch || value > 1000000000) {
        state.invalid[key] = true
      } else {
        delete state.invalid[key]
        state[key] = value
      }
      input.setAttribute('aria-invalid',String(Boolean(state.invalid[key])))
      delete state.invalid.cash
      update(true)
    })
  }
  bind(total.input,'total')
  bind(fund.input,'fund')
  bind(stocks.input,'stocks')
  cash.input.value = state.invalid.cash ? '' : String(Math.max(0,unallocated(state.total,state.fund,state.stocks)))
  cash.input.addEventListener('input',()=>{
    const value = cash.input.valueAsNumber
    const reserve = 4000 + (state.year <= 3 ? 2000 : 0)
    if (!Number.isFinite(value) || value < reserve || value > unallocated(state.total,state.stocks,0) || cash.input.validity.stepMismatch) {
      state.invalid.cash = true
    } else {
      delete state.invalid.cash
      state.fund = unallocated(state.total,state.stocks,value)
      syncField(fund.input,'fund')
    }
    update(true)
  })
  horizon.input.addEventListener('input',()=>{
    const value = horizon.input.valueAsNumber
    if (!Number.isInteger(value) || value < 0 || value > 100) state.invalid.horizon = true
    else {
      delete state.invalid.horizon
      state.horizon = value
    }
    update(true)
  })

  /** @param {boolean} changed */
  function update(changed) {
    const reserve = 4000 + (state.year <= 3 ? 2000 : 0)
    const result = split(state.total,reserve,state.fund,state.stocks)
    const invalid = Object.keys(state.invalid).length > 0
    const shortHorizon = state.horizon <= 3 && (state.fund > 0 || state.stocks > 0)
    const valid = state.locked && result.valid && !invalid && !shortHorizon
    const kind = state.stocks > 0 && state.fund > 0 ? 'both'
      : state.fund > 0 && state.stocks === 0 ? 'fund'
      : state.fund === 0 && state.stocks === 0 ? 'none' : ''
    if (changed && state.locked && result.valid && !invalid && kind) state.seen[kind] = true
    const ready = Boolean(valid && state.seen.early && state.seen.both && state.seen.fund && state.seen.none)
    const previous = ctx.book.allocationDraft
    ctx.book.allocationDraft = {
      total:state.total,reserve,cash:result.cash,fund:state.fund,stocks:state.stocks,
      earliest:Math.min(2,state.year),valid,horizon:state.horizon
    }
    if (previous && JSON.stringify(previous) !== JSON.stringify(ctx.book.allocationDraft)) delete ctx.book.stressDraft
    years.forEach((choice,index)=>press(choice,index + 1 === state.year))
    when.textContent = '第 ' + state.year + ' 年用。' + (state.year <= 3 ? '三年内必用，加入留款。' : '超过三年，暂列长期钱。')
    press(lock,state.locked)
    examples.hidden = !state.locked
    envelopes.hidden = !state.locked
    cashHint.hidden = !state.locked
    bar.hidden = !state.locked
    denominators.hidden = !state.locked
    reserveLine.textContent = (state.locked ? '必需款已锁定 ' : '待锁必需款 ') + money(reserve)
    if (!state.invalid.cash) {
      const value = String(Math.max(0,result.cash))
      if (cash.input.value !== value && (document.activeElement !== cash.input || Number(cash.input.value) !== Number(value))) cash.input.value = value
    }
    cash.input.setAttribute('aria-invalid',String(Boolean(state.invalid.cash)))
    horizon.input.setAttribute('aria-invalid',String(Boolean(state.invalid.horizon)))
    flow(bar,invalid ? [0,0,0] : [result.cash,state.fund,state.stocks])
    const useLong = state.denominator === 'long'
    press(long,useLong)
    press(all,!useLong)
    const base = useLong ? result.long : state.total
    const pct = useLong ? result.longPct : result.allPct
    output.dataset.warning = String(invalid || result.gap > 0 || shortHorizon)
    if (invalid) {
      headline.textContent = '请核对金额'
      explain.textContent = state.invalid.horizon ? '能放多久请填零到一百之间的整年数。'
        : state.invalid.cash ? '不入市金额须留足必需款，且不能超过总额减自选，最多两位小数。'
          : '每张信封填零或正数，最多两位小数，金额不超过十亿。'
    } else if (result.gap > 0) {
      headline.textContent = '还缺 ' + money(result.gap)
      explain.textContent = '留够必需款后，股市最多放 ' + money(result.long) + '。请改分法，计划里的基金和自选保持原额。'
    } else if (!state.locked) {
      headline.textContent = '先锁住 ' + money(reserve)
      explain.textContent = '锁定后，余下 ' + money(result.long) + ' 才能作为长期钱分配。'
    } else if (shortHorizon) {
      headline.textContent = '能放的时间不超过三年'
      explain.textContent = '本题把三年以内的钱另留。试算可以继续看，最后先把指数和自选改成零，或重新核对能放多久。'
    } else {
      headline.textContent = base > 0 && pct != null ? '自选占 ' + format(pct) + '%' : '分母为零，比例留空'
      explain.textContent = (base > 0 ? money(state.stocks) + ' ÷ ' + money(base) + '。' : '')
        + '长期共 ' + money(result.long) + '，其中 ' + money(result.free) + ' 还留在现金。'
    }
    const remaining = [
      !state.seen.fund && '只投指数', !state.seen.both && '两种都投',
      !state.seen.none && '全部不投', !state.seen.early && '把另笔用款提前到三年内'
    ].filter(Boolean)
    next.textContent = ready ? '已试完。第 3 节可沿用当前分法。'
      : remaining.length ? '还可以试试' + remaining.join('、') + '。'
        : shortHorizon ? '完成前，先处理用钱期限。' : '把缺口补齐后再继续。'
    complete(ready)
    if (changed) ctx.save()
  }

  update(false)
  return root
}
