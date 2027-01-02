import {el} from './dom.js'
import {numeric} from './trial-lab.js'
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
  input.type = type === 'number' ? 'text' : type
  if (type === 'number') {
    input.dataset.amount = 'true'
    input.inputMode = 'decimal'
  }
  label.append(el('span','',name),input)
  return {label,input}
}

/** @param {string} raw */
export function readMoney(raw) {
  const text = raw.normalize('NFKC').trim()
  const fraction = text.split('.')[1] ?? ''
  return /^\d{0,2}0*$/.test(fraction) ? numeric(text) : NaN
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
  state.tuitionYear ??= 2
  state.locked ??= false
  state.seen ??= {}
  state.denominator ??= 'long'
  state.invalid ??= {}

  const root = el('section','t3 t3-envelope')
  const money = (/** @type {number} */ value) => amountText(value,ctx.unit)
  const timeline = group('哪一年要用另一笔钱？','t3-timeline')
  const years = [1,2,3,4,5].map(year => control('第 ' + year + ' 年',()=>{
    state.year = year
    if (state.locked && year <= 3) state.seen.early = true
    update(true)
  }))
  years.forEach((choice,index)=>{choice.dataset.soon = String(index < 3)})
  timeline.append(...years)
  const extra = el('details','t3-extra')
  const when = el('p','t3-small')
  extra.append(el('summary','','试试另一笔钱也得提前用'),el('p','t3-small','另有 ' + money(2000) + ' 原定第五年用。试试换到别的年份。'),timeline,when)
  const tuition = control('把学费提前到第一年',()=>{
    state.tuitionYear = state.tuitionYear === 2 ? 1 : 2
    if (state.locked && state.tuitionYear === 1) state.seen.early = true
    update(true)
  })
  const lock = control('先把学费和应急的钱留出来',()=>{
    state.locked = true
    if (state.year <= 3 || state.tuitionYear === 1) state.seen.early = true
    update(true)
  })
  const reserveLine = el('p','t3-small')
  const locker = el('div','t3-controls')
  locker.append(lock,reserveLine)
  const total = field('你手上一共有多少（' + ctx.unit + '）')
  const horizon = field('这笔钱最长几年不用？')
  horizon.input.inputMode = 'numeric'
  horizon.input.value = state.invalid.horizon ? '' : String(state.horizon)
  const planning = el('div','t3-fields')
  planning.append(total.label,horizon.label)
  const cash = field('一共留多少现金（' + ctx.unit + '）')
  const cashHint = el('p','t3-small','你改留多少现金时，页面会重算基金的金额。自己挑的股票金额照旧。')
  const fund = field('给指数基金多少（' + ctx.unit + '）')
  const stocks = field('给自己挑的股票多少（' + ctx.unit + '）')
  const envelopes = el('div','t3-fields')
  envelopes.append(cash.label,fund.label,stocks.label)
  const bar = el('div','t3-flow')
  const examples = group('试三种分钱的方法')
  const picks = [
    {label:'长期的钱全买基金',fund:6000,stocks:0},
    {label:'长期的钱分给基金和股票',fund:4000,stocks:2000},
    {label:'把钱全留在现金里',fund:0,stocks:0},
    {label:'两种都买，再多留一些现金',fund:4000,stocks:1000}
  ]
  const pickButtons = picks.map(pick=>control(pick.label,()=>{
    state.samplePlan = true
    state.fund = pick.fund
    state.stocks = pick.stocks
    delete state.invalid.fund
    delete state.invalid.stocks
    delete state.invalid.cash
    syncField(fund.input,'fund')
    syncField(stocks.input,'stocks')
    update(true)
  }))
  examples.append(...pickButtons.slice(0,3))
  const personal = el('details','t3-extra')
  const more = group('另一种分钱的方法')
  more.append(pickButtons[3])
  personal.append(el('summary','','试着填你自己的分法'),planning,envelopes,cashHint,more)
  const all = control('跟手上全部的钱比',()=>{ state.denominator = 'all'; update(true) })
  const long = control('只跟长期的钱比',()=>{ state.denominator = 'long'; update(true) })
  const denominators = group('把自己挑股票的钱和哪一笔比？')
  denominators.append(all,long)
  const output = live()
  const headline = el('p','t3-upshot')
  const explain = el('p','t3-small')
  const next = el('p','t3-small')
  const due = el('p','t3-small')
  const accounting = el('div','t3-fields t3-envelopes-readout')
  const buckets = ['近期要用的钱','留着应急','可以长期不用'].map(name=>{
    const row = el('p')
    const value = el('strong')
    row.append(el('span','t3-small',name),value)
    accounting.append(row)
    return value
  })
  output.append(headline,explain,due)
  root.append(
    el('p','t3-small','模拟数据。学费到日子就得交，应急的钱也要随时拿得出来。'),
    locker,accounting,examples,tuition,bar,output,denominators,next,personal,extra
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
      const value = readMoney(input.value)
      if (!Number.isFinite(value) || value < 0 || value > 1000000000) {
        state.invalid[key] = true
      } else {
        delete state.invalid[key]
        state[key] = value
        state.samplePlan = false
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
    const value = readMoney(cash.input.value)
    const reserve = 4000 + (state.year <= 3 ? 2000 : 0)
    if (!Number.isFinite(value) || value < reserve || value > unallocated(state.total,state.stocks,0)) {
      state.invalid.cash = true
    } else {
      delete state.invalid.cash
      state.fund = unallocated(state.total,state.stocks,value)
      state.samplePlan = false
      syncField(fund.input,'fund')
    }
    update(true)
  })
  horizon.input.addEventListener('input',()=>{
    const value = readMoney(horizon.input.value)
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
      earliest:Math.min(state.tuitionYear,state.year),valid,horizon:state.horizon
    }
    if (previous && JSON.stringify(previous) !== JSON.stringify(ctx.book.allocationDraft)) delete ctx.book.stressDraft
    years.forEach((choice,index)=>press(choice,index + 1 === state.year))
    when.textContent = state.year <= 3
      ? '第 ' + state.year + ' 年就要用这笔钱。现在要再多留 ' + money(2000) + ' 现金。'
      : '第 ' + state.year + ' 年才用这笔钱。这次先把它放在长期不用的钱里。'
    press(lock,state.locked)
    lock.textContent = state.locked ? '已留出要用的钱' : '先把学费和应急的钱留出来'
    examples.hidden = !state.locked
    tuition.hidden = !state.locked
    press(tuition,state.tuitionYear === 1)
    tuition.textContent = state.tuitionYear === 1 ? '把学费改回第二年交' : '把学费提前到第一年'
    denominators.hidden = !state.locked
    personal.hidden = !state.locked
    extra.hidden = !state.locked
    bar.hidden = !state.locked
    reserveLine.textContent = '学费和应急的钱' + (state.year <= 3 ? '加上另一笔要用的钱，' : '，') + '一共要留 ' + money(reserve) + '。'
    buckets[0].textContent = money(reserve-1500)
    buckets[1].textContent = money(1500)
    buckets[2].textContent = money(result.long)
    pickButtons.forEach((button,index)=>press(button,picks[index].fund === state.fund && picks[index].stocks === state.stocks))
    due.textContent = '学费在第 ' + state.tuitionYear + ' 年交。' + (invalid ? '先改好刚才填的数，再看还够不够。' : result.gap
      ? '现在留的钱不够所有用处，还差 ' + money(result.gap) + '。'
      : state.locked ? '这份分法把 ' + money(2500) + ' 学费留在了现金里，到时够交。' : '先把学费和应急的钱留出来。')
    if (!state.invalid.cash) {
      const value = String(Math.max(0,result.cash))
      if (cash.input.value !== value && (document.activeElement !== cash.input || readMoney(cash.input.value) !== Number(value))) cash.input.value = value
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
      headline.textContent = '先改一下刚才填的数'
      explain.textContent = state.invalid.horizon ? '在能放几年那一栏，填 0 到 100 之间的整数。'
        : state.invalid.cash ? '现金至少要留 ' + money(reserve) + '。请改现金那一栏，最多填两位小数。'
          : '在标出来的那一栏填 0 或正数，最多两位小数，别超过十亿。'
    } else if (result.gap > 0) {
      headline.textContent = '还缺 ' + money(result.gap)
      explain.textContent = '先留够要用的钱，最多还能投 ' + money(result.long) + '。点上面另一种分法，或者少填一点基金或股票。'
    } else if (!state.locked) {
      headline.textContent = '先留出 ' + money(reserve)
      explain.textContent = '留好这笔钱，再分剩下的 ' + money(result.long) + '。'
    } else if (shortHorizon) {
      headline.textContent = '能放的时间不超过三年'
      explain.textContent = '三年内就要用的钱先留现金。点「把钱全留在现金里」，也可以回上面改能放几年的数。'
    } else {
      headline.textContent = base > 0 && pct != null ? '自己挑的股票占 ' + format(pct) + '%' : '这笔钱是 0，算不出占多少'
      explain.textContent = '基金放了 ' + money(state.fund) + '，自己挑的股票放了 ' + money(state.stocks) + '。长期不用的钱还有 ' + money(result.free) + ' 留在现金里。'
        + (base > 0 ? '这个占比用股票金额除以 ' + money(base) + '。' : '')
    }
    const remaining = [
      !state.seen.fund && '把长期的钱全买基金', !state.seen.both && '把长期的钱分给基金和股票',
      !state.seen.none && '把钱全留在现金里', !state.seen.early && '把学费提前到第一年'
    ].filter(Boolean)
    next.textContent = ready ? '三种分法和提前交学费都试过了。第 3 节可以继续用现在这份分法。'
      : remaining.length ? '接着试：' + remaining.join('、') + '。'
        : shortHorizon ? '先按提示处理三年内要用的钱。' : '照上面的提示改好金额，就可以继续。'
    complete(ready)
    if (changed) ctx.save()
  }

  update(false)
  return root
}
