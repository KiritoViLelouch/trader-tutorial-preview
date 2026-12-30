import {el} from './dom.js'
import {exchange,format,movement} from './trial-three-math.js'
import {control,field,flow,group,live,press} from './trial-three-envelope.js'

/** @param {import('./trial-frame.js').TrialContext} ctx @param {(ready:boolean)=>void} complete */
export function lab(ctx,complete) {
  const state = ctx.state.lab ??= {}
  state.fund ??= 6000
  state.share ??= 25
  if (state.share > 75) state.invalid = {...state.invalid,share:true}
  if (!(state.lastForeignShare > 0 && state.lastForeignShare <= 75)) {
    state.lastForeignShare = state.share > 0 && state.share <= 75 ? state.share : 25
  }
  state.rate ??= 2
  state.face ??= ''
  state.known ??= true
  state.seen ??= {}
  state.invalid ??= {}

  const root = el('section','t3 t3-exchange')
  const money = (/** @type {number} */ value) => format(value) + ' ' + ctx.unit
  const currency = ctx.market === 'A' ? '人民币' : '美元'
  const plans = group('这份账持有什么？')
  const allFund = control('长期全宽基',()=>{state.fund = 6000; update(true)})
  const mixed = control('宽基加自选',()=>{state.fund = 4000; update(true)})
  plans.append(allFund,mixed)
  const dates = group('是否能核对成分？')
  const known = control('有成分清单',()=>{state.known = true; update(true)})
  const missing = control('成分缺页',()=>{state.known = false; update(true)})
  dates.append(known,missing)
  const share = field('宽基里海外资产占（%）')
  share.input.max = '75'
  share.input.value = state.invalid.share ? '' : String(state.share)
  const local = control('试试全本地',()=>{
    if (!state.invalid.share && state.share > 0) state.lastForeignShare = state.share
    state.share = state.share === 0 ? state.lastForeignShare : 0
    state.invalid.share = false
    share.input.value = String(state.share)
    update(true)
  })
  const mix = el('div','t3-controls')
  mix.append(share.label,local)
  const rate = field('新汇率，每外币单位折' + currency)
  rate.input.min = '.01'
  rate.input.value = state.invalid.rate ? '' : String(state.rate)
  const ratePresets = group('换个汇率')
  const levels = [{label:'原汇率 2.00',value:2},{label:'下降到 1.80',value:1.8},{label:'上升到 2.20',value:2.2}]
  const presetButtons = levels.map(({label,value})=>control(label,()=>{
    state.rate = value
    state.invalid.rate = false
    rate.input.value = String(value)
    update(true)
  }))
  ratePresets.append(...presetButtons)

  const ticket = el('div','t3-fx-ticket')
  const faces = group('小票的两面')
  const foreign = control('看外币原价',()=>{state.face = 'foreign'; update(true)})
  const domestic = control('看折回金额',()=>{state.face = 'domestic'; update(true)})
  faces.append(foreign,domestic)
  const face = el('div','t3-fx-face')
  const particular = el('p','t3-small')
  const amounts = el('div')
  const amountRows = ['按旧汇率折回','按新汇率折回'].map(label=>{
    const line = el('div','t3-fx-amount')
    const name = el('span','t3-small',label)
    const value = el('strong')
    line.append(name,value)
    amounts.append(line)
    return {name,value}
  })
  const formula = el('p','t3-small t3-fx-units')
  const figure = el('div','t3-flow')
  face.append(particular,amounts,formula,figure)
  ticket.append(el('p','t3-small','换算小票 · 模拟数据'),faces,face)
  const output = live()
  const headline = el('p','t3-upshot')
  const explanation = el('p','t3-small')
  output.append(headline,explanation)
  const next = el('p','t3-small')

  root.append(
    el('p','','原账有 ' + money(10000) + '。外币原价不变。宽基里汽车行业占 25%，海外资产从其余 75% 中选。'),
    plans,dates,mix,rate.label,ratePresets,ticket,output,next
  )
  share.input.addEventListener('input',()=>{
    const value = share.input.valueAsNumber
    state.invalid.share = !Number.isFinite(value) || value < 0 || value > 75 || share.input.validity.stepMismatch
    if (!state.invalid.share) {
      state.share = value
      if (value > 0) state.lastForeignShare = value
    }
    update(true)
  })
  rate.input.addEventListener('input',()=>{
    const value = rate.input.valueAsNumber
    state.invalid.rate = !Number.isFinite(value) || value <= 0 || value > 1000000 || rate.input.validity.stepMismatch
    if (!state.invalid.rate) state.rate = value
    update(true)
  })

  /** @param {boolean} changed */
  function update(changed) {
    const old = 2
    const base = state.fund * state.share / 100
    const hasValue = state.known && !state.invalid.share && !state.invalid.rate
    const result = hasValue ? exchange(10000,base,state.rate,old) : null
    const viewed = state.face !== ''
    const viewForeign = state.face === 'foreign'
    press(allFund,state.fund === 6000)
    press(mixed,state.fund === 4000)
    press(known,state.known)
    press(missing,!state.known)
    press(local,state.share === 0)
    local.textContent = state.share === 0 ? '恢复之前比例' : '试试全本地'
    press(foreign,viewForeign)
    press(domestic,state.face === 'domestic')
    presetButtons.forEach((button,index)=>press(button,!state.invalid.rate && state.rate === levels[index].value))
    share.input.setAttribute('aria-invalid',String(Boolean(state.invalid.share)))
    rate.input.setAttribute('aria-invalid',String(Boolean(state.invalid.rate)))
    face.hidden = !viewed || !result
    output.dataset.warning = String(Boolean(state.invalid.share || state.invalid.rate))
    if (viewed && result) {
      particular.textContent = viewForeign ? '海外资产以外币计价' : '记账单位是' + currency
      amountRows[0].name.textContent = viewForeign ? '换算前的外币数' : '按原汇率折回'
      amountRows[1].name.textContent = viewForeign ? '换算后的外币数' : '按新汇率折回'
      amountRows[0].value.textContent = viewForeign ? format(result.units) + ' 外币单位' : money(base)
      amountRows[1].value.textContent = viewForeign ? format(result.units) + ' 外币单位' : money(result.value)
      formula.textContent = viewForeign ? money(base) + ' ÷ 原汇率 ' + format(old) + '，两边的外币数量相同。'
        : format(result.units) + ' 外币单位 × 新汇率 ' + format(state.rate) + '。'
      flow(figure,[viewForeign ? 0 : 10000-base, viewForeign ? result.units : result.value,0])
      headline.textContent = '折回后共 ' + money(result.total)
      explanation.dataset.move = result.change < 0 ? 'down' : result.change > 0 ? 'up' : 'flat'
      explanation.textContent = result.change === 0
        ? '和原账相同。' + (base === 0 ? '没有直接按外币折回的部分。' : '汇率仍是原值。')
        : '相对原账 ' + movement(result.change,ctx.unit) + '。其余 ' + money(10000-base) + ' 保持原值。'
      if (changed) {
        state.seen[state.face] = true
        if (base === 0) state.seen.local = true
        else if (state.rate < old) state.seen.low = true
        else if (state.rate > old) state.seen.high = true
        else state.seen.equal = true
      }
    } else {
      delete explanation.dataset.move
      headline.textContent = !state.known ? '海外部分待核' : !result ? '先核对输入' : '小票待翻开'
      explanation.textContent = !state.known ? '这份成分清单缺页，外币部分留空。'
        : state.invalid.rate ? '一单位外币能换多少本币？用大于零的数填，最多两位小数，不超过一百万。'
          : state.invalid.share ? '海外比例填 0 到 75，最多两位小数。'
            : '翻看外币原价和折回金额，找出哪一边变了。'
    }
    const ready = Boolean(result && state.seen.foreign && state.seen.domestic && state.seen.low && state.seen.high && state.seen.equal && state.seen.local)
    next.textContent = ready ? '汇率的三档和全本地都已核对。'
      : '翻开小票两面，再试原汇率、下降、上升和全本地。'
    complete(ready)
    if (changed) ctx.save()
  }
  update(false)
  return root
}
