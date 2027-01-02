import {el, link, keepInView} from './dom.js'
import {numericInput,range} from './widgets.js'
import {artFrame,artChoices,artAction,artStepper,live,yuan,whole,signedWhole} from './stock-art.js'
import {
  envelopes,reserveBills,emergencyAccess,wholeAmount,runway,emergencyHolding,
  sellForEmergency,carCashMonth,repayOrInvest,lossRoom
} from './cash-math.js'

/** @typedef {{kept?:number[], cash?:string, monthly?:string, months?:number,
 * medicalLocked?:boolean, priceFalls?:boolean, paidNextMonth?:boolean,
 * change?:number, jobs?:number, example?:number, tolerable?:string, limit?:number}} CashState */

/** @param {CashState} state @param {()=>void} save */
export function envelopesArt(state,save) {
  const {node,card,side} = artFrame('这笔存款里，哪些钱已经留好了？')
  node.classList.add('envelopes-art')
  const safe = live(el('div','envelopes-reading'))
  const amount = el('strong','art-subnumber')
  safe.append(el('span','widget-label','还没分出来的钱'),amount)
  const report = live(el('p','practice-detail'))
  const kept = new Set(state.kept ?? [])
  const medicalIndex = 2
  const controls = envelopes.map(({label,value},index) => artAction(label + '　' + yuan(value),()=>{
    if (kept.has(index)) kept.delete(index)
    else kept.add(index)
    state.kept = [...kept]
    render()
    keepInView(report)
    save()
  },'secondary'))
  const access = live(el('p','practice-detail'))
  const timing = artChoices('看病的钱放在哪里？',['存进去，随时能取','两个月后才能取'],index=>{
    state.medicalLocked = index === 1
    render()
    keepInView(access)
    save()
  })
  const comparison = el('span','widget-label','看病要用的这 ' + yuan(envelopes[medicalIndex].value) + ' 怎么存？')
  card.append(safe,...controls,report,comparison,timing.node,access)
  function render() {
    const {remaining,kept:total,unreserved,free} = reserveBills([...kept])
    amount.textContent = yuan(remaining)
    controls.forEach((button,i)=>{
      const bill = envelopes[i]
      const item = bill.label + ' ' + yuan(bill.value)
      button.textContent = kept.has(i) ? item + '已留好，点此放回' : '留出' + item
      button.setAttribute('aria-pressed',String(kept.has(i)))
    })
    report.textContent = unreserved
      ? '还有 ' + yuan(unreserved) + '已经有了用处。点上面的按钮，把这笔钱留好。'
      : '三笔钱都留好了。还剩 ' + yuan(free) + '，你可以用，也可以接着存。'
    const {today,extraAtMaturity} = emergencyAccess(state.medicalLocked)
    timing.sync(state.medicalLocked ? 1 : 0)
    const whenKept = kept.has(medicalIndex) ? '看病的钱这样存，' : '假如你先留好看病的钱，'
    access.textContent = whenKept + '今天能取 ' + yuan(today) + '。' + (state.medicalLocked
      ? '两个月后才能取，到时能多拿 ' + yuan(extraAtMaturity) + '。'
      : '你随时能取这笔钱，存两个月也不会多拿钱。')
    side.update([
      {label:'一共存了',value:'12,000 元'},
      {label:'已经留出的钱',value:yuan(total)},
      {label:'还没分出来的钱',value:yuan(remaining),total:true}
    ])
  }
  render()
  return node
}

/** @param {CashState} state @param {()=>void} save */
export function runwayArt(state,save) {
  const {node,card,side} = artFrame('要是没了收入，手里的钱能用多久？')
  const monthly = numericInput('每月必要开销','元','monthly')
  const cash = numericInput('留作应急的钱','元','cash')
  const outcome = live(el('div','art-result-band'))
  const sum = el('strong','art-subnumber')
  const detail = el('p','widget-note')
  const sale = live(el('p','practice-detail'))
  const {shares:held, buyPrice} = emergencyHolding
  const prices = artChoices('要卖股票时，股价变了吗？',['股价不变','股价跌三成'],index=>{
    state.priceFalls = index === 1
    render()
    keepInView(sale)
    save()
  })
  const duration = range({
    label:'没有收入的月数',min:0,max:12,step:1,value:state.months ?? 3,
    stepper:true,format:value=>value+' 个月',onInput:value=>{
      state.months = value
      render()
      save()
    }
  })
  const [minus,plus] = duration.node.querySelectorAll('button')
  minus.setAttribute('aria-label','少算一个月没有收入')
  plus.setAttribute('aria-label','多算一个月没有收入')
  function bind(field,key,initial) {
    field.value = state[key] ?? initial
    field.inputMode = 'numeric'
    field.oninput = ()=>{
      state[key] = field.value
      render()
      save()
    }
  }
  bind(monthly.input,'monthly','3,000')
  bind(cash.input,'cash','12,000')
  outcome.append(sum,detail)
  card.append(monthly.node,cash.node,outcome,duration.node,
    el('p','widget-note','你还有 ' + whole(held) + ' 股，当初每股花了 ' + yuan(buyPrice) + '。这里假设你可以一股一股地卖，先不算费用。'),
    prices.node,sale)
  duration.node.addEventListener('change',()=>keepInView(outcome))
  function render() {
    const m = wholeAmount(monthly.input.value,false)
    const c = wholeAmount(cash.input.value)
    prices.sync(state.priceFalls ? 1 : 0)
    if (m === null || c === null) {
      sum.textContent = ''
      detail.textContent = '请按元填整数，最多填 8 位。每月开销要大于 0，应急的钱可以填 0。改好后就能看到结果。'
      sale.textContent = ''
      side.node.hidden = true
      return
    }
    side.node.hidden = false
    const months = duration.input.valueAsNumber
    const {left,missing,need,fullMonths,remainder} = runway(c,m,months)
    sum.textContent = missing ? '还缺 ' + yuan(missing) : left ? '还剩 ' + yuan(left) : '刚好用完'
    detail.textContent = '应急的钱最多够用 ' + fullMonths + ' 个整月。' + (remainder
      ? '到第 ' + (fullMonths+1) + ' 个月只剩 ' + yuan(remainder) + '，不够用一整月。'
      : fullMonths ? '第 ' + fullMonths + ' 个月结束时用完。' : '你还没留钱应急。')
    const {price,shares,proceeds,loss,uncovered} = sellForEmergency(missing,state.priceFalls)
    const saleLoss = loss ? '亏 ' + yuan(loss) : '不亏'
    sale.textContent = '现在每股能卖 ' + yuan(price) + '。' + (missing
      ? '卖 ' + whole(shares) + ' 股能拿到 ' + yuan(proceeds) + '。单算卖掉的这些股票，你' + saleLoss + '。' +
        (uncovered ? '股票全卖完了，生活费还缺 ' + yuan(uncovered) + '。' : '')
      : '你留的钱够付这几个月的开销，不用卖股票。')
    side.update([
      {label:'每月开销 × ' + months + ' 个月',value:yuan(need)},
      {label:'应急的钱',value:yuan(c)},
      {label:missing ? '生活费还缺多少' : '剩下',value:yuan(missing || left),total:true}
    ])
  }
  render()
  return node
}

/** @param {CashState} state @param {()=>void} save */
export function debtArt(state,save) {
  const {node,card,side} = artFrame('现在还钱，还是先投资，一年后再还？')
  const amounts = [-200,0,100,200]
  const choices = artChoices('选一个结果，看看一年后还钱会怎样',['亏 200 元','不赚也不亏','赚 100 元','赚 200 元'],i=>{
    state.change=i
    render()
    keepInView(takeaway)
    save()
  })
  const both = live(el('div','art-two-readings'))
  const takeaway = el('p','art-explain')
  card.append(el('div','widget-label','假设你拿这笔钱投资一年，结果怎样？'),choices.node,both,takeaway)
  function render() {
    const chosen = state.change ?? 1
    const {paidNow,proceeds,due,after} = repayOrInvest(amounts[chosen])
    choices.sync(chosen)
    both.replaceChildren()
    for(const result of [{title:'今天就还清',value:paidNow},{title:'一年后再还',value:after}]) {
      const box = el('div')
      box.append(el('span','widget-label',result.title),
        el('strong','art-subnumber',result.value < 0 ? '还缺 '+yuan(-result.value) : '还剩 '+yuan(result.value)))
      both.append(box)
    }
    takeaway.textContent = after === 0 ? '这一年赚的 100 元正好够付利息。'
      : '你投了一年，拿回 ' + yuan(proceeds) + '。这时你要还 ' + yuan(due) + '。' +
        (after < 0 ? '拿回来的钱不够，你还得另外找钱补上。' : '这次还清后有钱剩下。')
    side.update([{label:'投资拿回的钱',value:yuan(proceeds)},{label:'连本带利要还的钱',value:yuan(due)},
      {label:after < 0 ? '还缺' : '剩下',value:yuan(Math.abs(after)),total:true}])
  }
  render()
  return node
}

/** @param {CashState} state @param {()=>void} save */
export function carArt(state,save) {
  const {node,card,side} = artFrame('这个月用车送货，你手里的钱多了还是少了？')
  const adjust = artStepper('本月送货次数',d=>{
    state.jobs = (state.jobs ?? 0)+d
    render()
    keepInView(note)
    save()
  })
  const note = live(el('p','practice-detail'))
  const timing = artChoices('本月送的货什么时候收款',['本月收款','下月收款'],index=>{
    state.paidNextMonth = index === 1
    render()
    keepInView(note)
    save()
  })
  const results = live(el('div','art-two-readings'))
  const work = el('div')
  const cash = el('div')
  const workResult = el('strong','art-subnumber')
  const cashResult = el('strong','art-subnumber')
  work.append(el('span','widget-label','扣掉用车的开销，送货赚了多少？'),workResult)
  cash.append(el('span','widget-label','这个月手里的钱多了还是少了？'),cashResult)
  results.append(work,cash)
  card.append(adjust.node,timing.node,results,note)
  function render() {
    const count = state.jobs ?? 0
    const {spent,workNet,cashReceived,pending,cashNet} = carCashMonth(count,state.paidNextMonth)
    adjust.sync(count+' 次',count===0,count===10)
    timing.sync(state.paidNextMonth ? 1 : 0)
    workResult.textContent = workNet ? signedWhole(workNet)+' 元' : '收支正好相抵'
    cashResult.textContent = cashNet ? signedWhole(cashNet)+' 元' : '收支正好相抵'
    note.textContent = '本月收到 ' + yuan(cashReceived) + '，花掉 ' + yuan(spent) + '。' +
      (pending ? yuan(pending) + '的送货款下月才到账。' : '')
    side.update([
      {label:state.paidNextMonth ? '本月收到的送货款' : '本月收到的送货款　300 × ' + count,value:yuan(cashReceived)},
      {label:'本月开销　500 ＋ 50 × ' + count,value:yuan(spent)},
      {label:'收到的钱减去开销',value:signedWhole(cashNet)+' 元',total:true}
    ])
  }
  render()
  return node
}

/** @param {CashState} state @param {()=>void} save */
export function sleepArt(state,save) {
  const card = el('div','measure widget-card art-card')
  const examples = [50,200,500,1000]
  const next = artChoices('选个数，想象一下今天亏了这笔钱',examples.map(yuan),i=>{
    state.example = i
    show()
    keepInView(reflect)
    save()
  })
  const reflect = live(el('p','art-explain'))
  const form = el('form')
  const {node,input} = numericInput('亏多少钱，我晚上还睡得着？','元','tolerable')
  input.inputMode = 'numeric'
  input.value = state.tolerable ?? ''
  const write = el('button','art-action art-action-main','记下这个金额')
  write.type='submit'
  const note = live(el('p','widget-note'))
  const status = el('p','widget-note')
  form.append(node,write,note,status)
  input.oninput=()=>{
    state.tolerable = input.value
    note.textContent = ''
    show()
    save()
  }
  form.onsubmit = event=>{
    event.preventDefault()
    const limit = wholeAmount(input.value)
    if (limit === null) {
      note.textContent='金额要按元填整数，最多 8 位，也可以填 0。改好再点“记下这个金额”。'
      input.focus()
      return
    }
    state.limit = limit
    note.textContent = '已经记在这个浏览器里。到第 7 章，你可以用这个数算算最多能买几股。'
    show()
    keepInView(status)
    save()
  }
  card.append(el('span','widget-label','如果今天少了这么多钱'),next.node,reflect,form)
  function show() {
    next.sync(state.example)
    const amount = examples[state.example]
    reflect.textContent = amount ? '少了 ' + yuan(amount) + '，你今晚会反复想它吗？换个数再想一次。' : '点一个金额，想想你今晚还能不能睡得着。'
    status.textContent = state.limit == null ? '还没记下金额。可以先填一个假设的数，再点“记下这个金额”。' :
      '你在这里记下的金额是 ' + yuan(state.limit) + '。' + (state.limit === 0 ? '你可以先不投资。' : '')
  }
  show()
  return card
}

/** 在原来的三个跌价假设下试算。保留例题和原来的选项键。
 * @param {import('./progress.js').SectionProgress} record
 * @param {number} limit @param {()=>void} save */
export function personalRisk(record,limit,save) {
  const {node,card,side} = artFrame('按你能承受的损失算一算')
  const choice = artChoices('假设每股跌到',['110 元','100 元','90 元'],index=>{
    record.value=index
    render()
    save()
  })
  const art = record.art ??= {}
  const budgets = artChoices('选一个你最多能亏的金额',['例题的 50 元','我记下的 '+yuan(limit)],i=>{
    art.personal = i === 1
    render()
    save()
  })
  const result = live(el('strong','art-subnumber'))
  const info = el('p','practice-detail')
  card.addEventListener('click',()=>keepInView(info))
  card.append(budgets.node,el('p','art-explain','每股花 120 元买入。假设后来每股跌到'),choice.node,
    el('p','widget-label','假如跌到这个价，你最多能买'),result,info,
    link('learn/F1/6','回第 1 章改掉记下的金额 →','text-link'))
  function render() {
    const selected = record.value ?? 0
    const budget = art.personal ? limit : 50
    const drop = (selected+1)*10
    const {shares,loss,oneMore} = lossRoom(budget,drop)
    budgets.sync(art.personal ? 1 : 0)
    choice.sync(selected)
    result.textContent = whole(shares)+' 股'
    info.textContent = '用 ' + yuan(budget) + '除以 ' + yuan(drop) + '，只取整股。' +
      (shares ? '如果跌得更多，亏的钱还是可能超过你选的金额。' : '连买 1 股都可能亏得比你选的金额多。你可以先不买。')
    side.update([{label:'你最多能亏多少钱',value:yuan(budget)},
      {label:'买这些股票要花多少钱',value:yuan(120*shares)},
      {label:whole(shares) + ' 股会亏',value:yuan(loss)},
      {label:'再多买 1 股会亏',value:yuan(oneMore),total:true}])
  }
  render()
  return node
}
