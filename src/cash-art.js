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
  const {node,card,side} = artFrame('每笔钱只留一次')
  node.classList.add('envelopes-art')
  const safe = live(el('div','envelopes-reading'))
  const amount = el('strong','art-subnumber')
  safe.append(el('span','widget-label','还没分配的钱'),amount)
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
  const timing = artChoices('看病备用金怎么放',['随时可取','到期才可取'],index=>{
    state.medicalLocked = index === 1
    render()
    keepInView(access)
    save()
  })
  const comparison = el('span','widget-label','试算同一笔 ' + yuan(envelopes[medicalIndex].value) + ' 的放法')
  card.append(safe,...controls,report,comparison,timing.node,access)
  function render() {
    const {remaining,kept:total,unreserved,free} = reserveBills([...kept])
    amount.textContent = yuan(remaining)
    controls.forEach((button,i)=>{
      const bill = envelopes[i]
      button.textContent = (kept.has(i) ? '已留 · ' : '留出 · ') + bill.label + '　' + yuan(bill.value)
      button.setAttribute('aria-pressed',String(kept.has(i)))
    })
    report.textContent = unreserved
      ? '还有 ' + yuan(unreserved) + '已经有了用途，暂时不能动。'
      : '三笔都留好了。余下 ' + yuan(free) + '，可以再决定怎么用，也可以先留着。'
    const {today,extraAtMaturity} = emergencyAccess(state.medicalLocked)
    timing.sync(state.medicalLocked ? 1 : 0)
    const whenKept = kept.has(medicalIndex) ? '这样放，' : '假如留出这笔钱，'
    access.textContent = whenKept + '今天能取 ' + yuan(today) + '。' + (state.medicalLocked
      ? '两个月后才能取，到时能多拿 ' + yuan(extraAtMaturity) + '。'
      : '这个放法随时能用，放两个月也不会多拿钱。')
    side.update([
      {label:'一共存了',value:'12,000 元'},
      {label:'已经单独留好',value:yuan(total)},
      {label:'还没分配',value:yuan(remaining),total:true}
    ])
  }
  render()
  return node
}

/** @param {CashState} state @param {()=>void} save */
export function runwayArt(state,save) {
  const {node,card,side} = artFrame('如果收入暂停')
  const monthly = numericInput('每月必要开销','元','monthly')
  const cash = numericInput('留作应急的钱','元','cash')
  const outcome = live(el('div','art-result-band'))
  const sum = el('strong','art-subnumber')
  const detail = el('p','widget-note')
  const sale = live(el('p','practice-detail'))
  const {shares:held, buyPrice} = emergencyHolding
  const prices = artChoices('股票价格情景',['股价不变','股价跌三成'],index=>{
    state.priceFalls = index === 1
    render()
    keepInView(sale)
    save()
  })
  const duration = range({
    label:'几个月没有收入',min:0,max:12,step:1,value:state.months ?? 3,
    stepper:true,format:value=>value+' 个月',onInput:value=>{
      state.months = value
      render()
      save()
    }
  })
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
    el('p','widget-note','手上另有 ' + whole(held) + ' 股，每股买入价 ' + yuan(buyPrice) + '。假设可按整股卖出，忽略费用。'),
    prices.node,sale)
  duration.node.addEventListener('change',()=>keepInView(outcome))
  function render() {
    const m = wholeAmount(monthly.input.value,false)
    const c = wholeAmount(cash.input.value)
    prices.sync(state.priceFalls ? 1 : 0)
    if (m === null || c === null) {
      sum.textContent = ''
      detail.textContent = '请填不超过 8 位的整元数。开销要大于 0，应急的钱可以填 0。'
      sale.textContent = ''
      side.node.hidden = true
      return
    }
    side.node.hidden = false
    const months = duration.input.valueAsNumber
    const {left,missing,need,fullMonths,remainder} = runway(c,m,months)
    sum.textContent = missing ? '还缺 ' + yuan(missing) : left ? '还剩 ' + yuan(left) : '刚好用完'
    detail.textContent = '最多够用 ' + fullMonths + ' 个整月。' + (remainder
      ? '到第 ' + (fullMonths+1) + ' 个月只剩 ' + yuan(remainder) + '，不够用一整月。'
      : fullMonths ? '第 ' + fullMonths + ' 个月结束时用完。' : '第一个月就没有备用的钱。')
    const {price,shares,proceeds,loss,uncovered} = sellForEmergency(missing,state.priceFalls)
    const saleLoss = loss ? '亏 ' + yuan(loss) : '不亏'
    sale.textContent = '现在每股 ' + yuan(price) + '。' + (missing
      ? '卖 ' + whole(shares) + ' 股收 ' + yuan(proceeds) + '，卖出的部分' + saleLoss + '。' +
        (uncovered ? '全部卖完还缺 ' + yuan(uncovered) + '。' : '')
      : '现金够付这段开销，可以不卖股票。')
    side.update([
      {label:'每月开销 × ' + months + ' 个月',value:yuan(need)},
      {label:'应急的钱',value:yuan(c)},
      {label:missing ? '缺口' : '剩下',value:yuan(missing || left),total:true}
    ])
  }
  render()
  return node
}

/** @param {CashState} state @param {()=>void} save */
export function debtArt(state,save) {
  const {node,card,side} = artFrame('一年后，两边都算清')
  const amounts = [-200,0,100,200]
  const choices = artChoices('假设这一年投资的结果',['亏 200','持平','赚 100','赚 200'],i=>{
    state.change=i
    render()
    keepInView(takeaway)
    save()
  })
  const both = live(el('div','art-two-readings'))
  const takeaway = el('p','art-explain')
  card.append(el('div','widget-label','这一年投资赚亏多少元？'),choices.node,both,takeaway)
  function render() {
    const chosen = state.change ?? 1
    const {paidNow,proceeds,due,after} = repayOrInvest(amounts[chosen])
    choices.sync(chosen)
    both.replaceChildren()
    for(const result of [{title:'现在还清',value:paidNow},{title:'先投再还',value:after}]) {
      const box = el('div')
      box.append(el('span','widget-label',result.title),
        el('strong','art-subnumber',result.value < 0 ? '缺 '+yuan(-result.value) : '余 '+yuan(result.value)))
      both.append(box)
    }
    takeaway.textContent = after === 0 ? '这一年赚的 100 元正好够付利息。'
      : '先投资拿回 ' + yuan(proceeds) + '，一年后要还 ' + yuan(due) + '。' +
        (after < 0 ? '还要从别处找钱补。' : '这次还清后有钱剩下。')
    side.update([{label:'投资收回',value:yuan(proceeds)},{label:'欠款加利息',value:yuan(due)},
      {label:after < 0 ? '还缺' : '剩下',value:yuan(Math.abs(after)),total:true}])
  }
  render()
  return node
}

/** @param {CashState} state @param {()=>void} save */
export function carArt(state,save) {
  const {node,card,side} = artFrame('这辆车一个月的收支')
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
  work.append(el('span','widget-label','送货款减车费'),workResult)
  cash.append(el('span','widget-label','本月口袋里'),cashResult)
  results.append(work,cash)
  card.append(adjust.node,timing.node,results,note)
  function render() {
    const count = state.jobs ?? 0
    const {spent,workNet,cashReceived,pending,cashNet} = carCashMonth(count,state.paidNextMonth)
    adjust.sync(count+' 次',count===0,count===10)
    timing.sync(state.paidNextMonth ? 1 : 0)
    workResult.textContent = workNet ? signedWhole(workNet)+' 元' : '刚好抵消'
    cashResult.textContent = cashNet ? signedWhole(cashNet)+' 元' : '刚好抵消'
    note.textContent = '本月收到 ' + yuan(cashReceived) + '，花掉 ' + yuan(spent) + '。' +
      (pending ? yuan(pending) + '的送货款下月才到账。' : '')
    side.update([
      {label:state.paidNextMonth ? '本月实收' : '本月实收　300 × ' + count,value:yuan(cashReceived)},
      {label:'本月开销　500 ＋ 50 × ' + count,value:yuan(spent)},
      {label:'本月收支之差',value:signedWhole(cashNet)+' 元',total:true}
    ])
  }
  render()
  return node
}

/** @param {CashState} state @param {()=>void} save */
export function sleepArt(state,save) {
  const card = el('div','measure widget-card art-card')
  const examples = [50,200,500,1000]
  const next = artChoices('想象今天少掉一笔钱',examples.map(yuan),i=>{
    state.example = i
    show()
    keepInView(reflect)
    save()
  })
  const reflect = live(el('p','art-explain'))
  const form = el('form')
  const {node,input} = numericInput('我还能平静接受的损失','元','tolerable')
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
      note.textContent='请填整元数，最多 8 位。也可以填 0。'
      input.focus()
      return
    }
    state.limit = limit
    note.textContent = '已记在本机。第 7 章可以拿它做一次演算。'
    show()
    keepInView(status)
    save()
  }
  card.append(el('span','widget-label','如果今天少了这么多钱'),next.node,reflect,form)
  function show() {
    next.sync(state.example)
    const amount = examples[state.example]
    reflect.textContent = amount ? '少了 ' + yuan(amount) + '，你今晚会反复想它吗？换个数再想一次。' : '选一个金额，想想今晚会怎样。'
    status.textContent = state.limit == null ? '还没记录。填模拟金额也可以。' :
      '本机记下的金额是 ' + yuan(state.limit) + '。' + (state.limit === 0 ? '完全可以暂不投入。' : '')
  }
  show()
  return card
}

/** 在原来的三个跌价假设下试算。保留例题和原来的选项键。
 * @param {import('./progress.js').SectionProgress} record
 * @param {number} limit @param {()=>void} save */
export function personalRisk(record,limit,save) {
  const {node,card,side} = artFrame('按你留下的金额验算')
  const choice = artChoices('假设每股跌到',['110 元','100 元','90 元'],index=>{
    record.value=index
    render()
    save()
  })
  const art = record.art ??= {}
  const budgets = artChoices('最多承受的损失',['例题的 50 元','我记下的 '+yuan(limit)],i=>{
    art.personal = i === 1
    render()
    save()
  })
  const result = live(el('strong','art-subnumber'))
  const info = el('p','practice-detail')
  card.addEventListener('click',()=>keepInView(info))
  card.append(budgets.node,el('p','art-explain','120 元买入，假设每股跌到'),choice.node,
    el('p','widget-label','按这次的假设，最多买'),result,info,
    link('learn/F1/6','回第 1 章改金额 →','text-link'))
  function render() {
    const selected = record.value ?? 0
    const budget = art.personal ? limit : 50
    const drop = (selected+1)*10
    const {shares,loss,oneMore} = lossRoom(budget,drop)
    budgets.sync(art.personal ? 1 : 0)
    choice.sync(selected)
    result.textContent = whole(shares)+' 股'
    info.textContent = '用 ' + yuan(budget) + '除以 ' + yuan(drop) + '，只取整股。' +
      (shares ? '如果跌得更多，仍可能超出这个数。' : '连 1 股也会超过这个数，先不买也可以。')
    side.update([{label:'你选的金额',value:yuan(budget)},
      {label:'买入要备',value:yuan(120*shares)},
      {label:whole(shares) + ' 股会少',value:yuan(loss)},
      {label:'再多 1 股会少',value:yuan(oneMore),total:true}])
  }
  render()
  return node
}
