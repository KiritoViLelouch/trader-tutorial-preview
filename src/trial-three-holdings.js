import {el} from './dom.js'
import {amountText,exposure,format} from './trial-three-math.js'
import {control,flow,group,live,press} from './trial-three-envelope.js'

const companies = ['轮胎厂','座椅厂','车灯厂','玻璃厂','线束厂']

/** @param {import('./trial-frame.js').TrialContext} ctx @param {(ready:boolean)=>void} complete */
export function lab(ctx,complete) {
  const state = ctx.state.lab ??= {}
  state.sector ??= false
  state.mixed ??= true
  state.view ??= ''
  state.dates ??= 'current'
  state.open ??= []
  state.seen ??= {}

  const root = el('section','t3 t3-holdings')
  const money = (/** @type {number} */ value) => amountText(value,ctx.unit)
  const types = group('基金跟着哪些公司走？')
  const broad = control('换成多行业基金',()=>{state.sector = false; update(true)})
  const sector = control('换成汽车行业基金',()=>{state.sector = true; update(true)})
  types.append(broad,sector)
  const direct = group('手上自己买的五家零件厂')
  const mixed = control('保留五家零件厂',()=>{state.mixed = true; update(true)})
  const indexOnly = control('把零件厂的钱移回基金',()=>{state.mixed = false; update(true)})
  direct.append(mixed,indexOnly)
  const dates = group('换一份基金的名单')
  const dateChoices = [
    {key:'current',label:'看今天的名单'},
    {key:'stale',label:'看旧名单'},
    {key:'missing',label:'看缺页的名单'}
  ]
  const dateButtons = dateChoices.map(({key,label})=>control(label,()=>{state.dates = key; update(true)}))
  dates.append(...dateButtons)
  const ledger = el('div','t3-ledger')
  const rows = ['基金',...companies].map((name,index)=>{
    const line = el('div','t3-ledger-row')
    const detail = el('p','t3-component t3-small')
    detail.id = 't3-holding-detail-' + index
    const toggle = control(name,()=>{
      state.open = state.open.includes(index)
        ? state.open.filter((/** @type {number} */ item)=>item !== index) : [...state.open,index]
      update(true)
    })
    toggle.setAttribute('aria-controls',detail.id)
    const amount = el('span','t3-amount')
    line.append(toggle,amount,detail)
    ledger.append(line)
    return {line,toggle,detail,amount}
  })
  const views = group('看看哪些钱会受同一件事影响')
  const industry = control('合起来看靠汽车订单的钱',()=>{state.view = 'industry'; update(true)})
  const tyre = control('只合计轮胎厂的钱',()=>{state.view = 'tyre'; update(true)})
  const separate = control('分开看每一笔',()=>{state.view = ''; update(true)})
  views.append(industry,tyre,separate)
  const output = live()
  output.classList.add('t3-holding-sum')
  const headline = el('p','t3-upshot')
  const components = el('div','t3-components')
  const bar = el('div','t3-flow')
  const explain = el('p','t3-small')
  const next = el('p','t3-small')
  output.append(headline,components,bar,explain)

  root.append(
    el('p','','长期钱共 ' + money(6000) + '。点基金那一行，看里面买了什么。'),
    types,direct,ledger,dates,views,output,next
  )

  /** @param {boolean} changed */
  function update(changed) {
    const fund = state.mixed ? 4000 : 6000
    const stocks = state.mixed ? 2000 : 0
    const known = state.dates === 'current'
    const result = exposure(fund,stocks,state.sector,known)
    const isTyre = state.view === 'tyre'
    const name = isTyre ? '轮胎厂' : '汽车行业'
    const related = isTyre ? result.tyre : result.industry
    const directRelated = isTyre ? stocks / companies.length : stocks
    const viaFund = related - directRelated
    const fundName = state.sector ? '汽车行业基金' : '多行业基金'
    press(broad,!state.sector)
    press(sector,state.sector)
    press(mixed,state.mixed)
    press(indexOnly,!state.mixed)
    press(industry,state.view === 'industry')
    press(tyre,isTyre)
    press(separate,!state.view)
    dateButtons.forEach((button,index)=>press(button,state.dates === dateChoices[index].key))
    rows.forEach(({line,toggle,detail,amount},index)=>{
      const isFund = index === 0
      const expanded = state.open.includes(index)
      const matched = Boolean(state.view) && (isFund ? known : state.mixed && (!isTyre || index === 1))
      line.hidden = !isFund && !state.mixed
      line.dataset.match = String(matched)
      toggle.setAttribute('aria-expanded',String(expanded))
      toggle.textContent = (expanded ? '− ' : '+ ') + (isFund ? fundName : companies[index-1])
      amount.textContent = money(isFund ? fund : stocks / companies.length)
      detail.hidden = !expanded
      if (isFund && known) {
        const sectorPct = state.sector ? 100 : 25
        const tyrePct = state.sector ? 20 : 5
        detail.textContent = '今天的模拟名单上，汽车公司占基金的 ' + sectorPct + '%。轮胎厂占整只基金的 ' + tyrePct + '%。'
      } else if (isFund) {
        detail.textContent = state.dates === 'stale' ? '这是旧名单。先换一份今天的名单，才能确定基金现在买了什么。' : '名单少了一页。换一份完整的名单，再把基金里的金额加起来。'
      } else {
        detail.textContent = '这家厂只给这些汽车公司供货。你放在这里的 ' + money(stocks / companies.length) + ' 都靠汽车订单。'
      }
    })
    output.hidden = !state.view
    if (state.view) {
      headline.textContent = name + (known ? '一共 ' : '目前能确认至少有 ') + money(related)
      components.replaceChildren(
        el('span','','基金里买了 ' + (known ? money(viaFund) : '还没有查到')),
        el('span','','你自己买了 ' + money(directRelated))
      )
      flow(bar,[6000-related,viaFund,directRelated])
      explain.textContent = (known ? '这些钱占长期的钱的 ' : '目前能确认的部分占长期的钱的 ') + format(related / 6000 * 100) + '%。'
        + (isTyre ? '前面算汽车行业时，已经把轮胎厂算进去了。' : '每笔钱只算一次。')
      if (changed && known && !isTyre) state.seen[(state.sector ? 'sector' : 'broad') + (state.mixed ? 'Mixed' : 'Only')] = true
    }
    const ready = Boolean(state.seen.broadMixed && state.seen.sectorMixed && state.seen.broadOnly)
    next.textContent = ready ? '你看过三种分法了。还可以只合计轮胎厂，或者换旧名单看看。'
      : '先点「合起来看靠汽车订单的钱」。再比三种分法：多行业基金和零件厂、汽车行业基金和零件厂、全买多行业基金。'
    complete(ready)
    if (changed) ctx.save()
  }

  update(false)
  return root
}
