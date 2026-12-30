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
  const types = group('指数基金类型')
  const broad = control('宽基',()=>{state.sector = false; update(true)})
  const sector = control('汽车行业指数',()=>{state.sector = true; update(true)})
  types.append(broad,sector)
  const direct = group('自选这五家公司')
  const mixed = control('保留五家自选',()=>{state.mixed = true; update(true)})
  const indexOnly = control('把自选移回基金',()=>{state.mixed = false; update(true)})
  direct.append(mixed,indexOnly)
  const dates = group('成分清单日期')
  const dateChoices = [
    {key:'current',label:'同一天'},
    {key:'stale',label:'旧清单'},
    {key:'missing',label:'缺一页'}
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
  const views = group('把有共同影响的钱合在一起')
  const industry = control('都靠汽车订单',()=>{state.view = 'industry'; update(true)})
  const tyre = control('只看轮胎厂',()=>{state.view = 'tyre'; update(true)})
  const separate = control('回到清单',()=>{state.view = ''; update(true)})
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
    el('p','','长期钱共 ' + money(6000) + '。点每一行，翻开这笔钱买到了什么。'),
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
    const fundName = state.sector ? '汽车行业指数' : ctx.market === 'A' ? '本地多行业宽基' : '美元多行业宽基'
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
        detail.textContent = '同一天的模拟清单显示，汽车行业占 ' + sectorPct + '%，其中轮胎厂占整只基金的 ' + tyrePct + '%。'
      } else if (isFund) {
        detail.textContent = state.dates === 'stale' ? '清单日期过旧，今天的成分待核。' : '清单缺页，基金部分的金额待核。'
      } else {
        detail.textContent = '题设只给这批整车厂供货，整笔 ' + money(stocks / companies.length) + ' 跟汽车订单相连。'
      }
    })
    output.hidden = !state.view
    if (state.view) {
      headline.textContent = name + (known ? '合计 ' : '至少已知 ') + money(related)
      components.replaceChildren(
        el('span','','来自基金 ' + (known ? money(viaFund) : '待核')),
        el('span','','来自自选 ' + money(directRelated))
      )
      flow(bar,[6000-related,viaFund,directRelated])
      explain.textContent = (known ? '占长期钱 ' : '已知部分占长期钱 ') + format(related / 6000 * 100) + '%。'
        + (isTyre ? '轮胎厂已经算在汽车行业里。' : '每笔钱只算一次。')
      if (changed && known && !isTyre) state.seen[(state.sector ? 'sector' : 'broad') + (state.mixed ? 'Mixed' : 'Only')] = true
    }
    const ready = Boolean(state.seen.broadMixed && state.seen.sectorMixed && state.seen.broadOnly)
    next.textContent = ready ? '三种分法已对照，试试只看轮胎厂，或换一张过旧的清单。'
      : '并排核对三份：宽基加自选、行业指数加自选、全宽基。'
    complete(ready)
    if (changed) ctx.save()
  }

  update(false)
  return root
}
