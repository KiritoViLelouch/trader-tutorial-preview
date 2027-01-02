import {el} from './dom.js'
import {exchange,format} from './trial-three-math.js'
import {control,flow,group,live,press} from './trial-three-envelope.js'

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
  const plans = group('这份账买了什么？')
  const allFund = control('长期的钱全买多行业基金',()=>{state.fund = 6000; update(true)})
  const mixed = control('同时买多行业基金和股票',()=>{state.fund = 4000; update(true)})
  plans.append(allFund,mixed)
  const dates = group('能看到基金的完整名单吗？')
  const known = control('看完整的基金名单',()=>{state.known = true; update(true)})
  const missing = control('看缺一页的基金名单',()=>{state.known = false; update(true)})
  dates.append(known,missing)
  const shares = group('基金里有多少是外国公司？')
  const amountsOffshore = [25,50,75]
  const shareOptions = amountsOffshore.map(value=>control(value + '% 是外国公司',()=>{
    state.share = value
    state.lastForeignShare = value
    state.invalid.share = false
    update(true)
  }))
  const local = control('试试全是本地公司',()=>{
    if (!state.invalid.share && state.share > 0) state.lastForeignShare = state.share
    state.share = state.share === 0 ? state.lastForeignShare : 0
    state.invalid.share = false
    update(true)
  })
  shares.append(...shareOptions,local)
  const ratePresets = group('一块外国的钱现在能换多少？')
  const levels = [
    {label:'照原来换 2.00 ' + ctx.unit,value:2},
    {label:'现在只能换 1.80 ' + ctx.unit,value:1.8},
    {label:'现在能换 2.20 ' + ctx.unit,value:2.2}
  ]
  const presetButtons = levels.map(({label,value})=>control(label,()=>{
    state.rate = value
    state.invalid.rate = false
    update(true)
  }))
  ratePresets.append(...presetButtons)

  const ticket = el('div','t3-fx-ticket')
  const faces = group('看原来的价，还是换回来的钱？')
  const foreign = control('看外国的钱有多少',()=>{state.face = 'foreign'; update(true)})
  const domestic = control('看换回来有多少',()=>{state.face = 'domestic'; update(true)})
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
  ticket.append(el('p','t3-small','试试换钱。这里用的是模拟数据。'),faces,face)
  const output = live()
  const headline = el('p','t3-upshot')
  const explanation = el('p','t3-small')
  output.append(headline,explanation)
  const next = el('p','t3-small')

  root.append(
    el('p','','原账有 ' + money(10000) + '。外国公司的股价保持原样，只有换钱的价会变。多行业基金里有四分之一是本地汽车公司。'),
    plans,dates,shares,ratePresets,ticket,output,next
  )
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
    local.textContent = state.share === 0 ? '恢复刚才选的外国公司占比' : '试试全是本地公司'
    press(foreign,viewForeign)
    press(domestic,state.face === 'domestic')
    presetButtons.forEach((button,index)=>press(button,!state.invalid.rate && state.rate === levels[index].value))
    shareOptions.forEach((button,index)=>press(button,!state.invalid.share && state.share === amountsOffshore[index]))
    face.hidden = !viewed || !result
    output.dataset.warning = String(Boolean(state.invalid.share || state.invalid.rate))
    if (viewed && result) {
      particular.textContent = viewForeign ? '外国的公司占这只基金的 ' + format(state.share) + '%。两次都用同样多的外国钱。' : '把外国公司那一份换成' + currency + '。'
      amountRows[0].name.textContent = viewForeign ? '换钱的价变动前' : '照原来的价换回来'
      amountRows[1].name.textContent = viewForeign ? '换钱的价变动后' : '照现在的价换回来'
      amountRows[0].value.textContent = viewForeign ? format(result.units) + ' 块外国的钱' : money(base)
      amountRows[1].value.textContent = viewForeign ? format(result.units) + ' 块外国的钱' : money(result.value)
      formula.textContent = viewForeign ? money(base) + ' 除以原来每块能换的 ' + format(old) + '，就能算出有多少外国的钱。'
        : format(result.units) + ' 块外国的钱，乘上现在每块能换的 ' + format(state.rate) + '。'
      flow(figure,[viewForeign ? 0 : 10000-base, viewForeign ? result.units : result.value,0])
      headline.textContent = '换回来一共 ' + money(result.total)
      explanation.dataset.move = result.change < 0 ? 'down' : result.change > 0 ? 'up' : 'flat'
      explanation.textContent = result.change === 0
        ? '和原账一样多。' + (base === 0 ? '现在全是本地公司，这次不用换钱。' : '现在还能照原来的价换。')
        : '比原账 ' + (result.change < 0 ? '少 ' : '多 ') + money(Math.abs(result.change)) + '。别的部分还是 ' + money(10000-base) + '。'
      if (changed) {
        state.seen[state.face] = true
        if (base === 0) state.seen.local = true
        else if (state.rate < old) state.seen.low = true
        else if (state.rate > old) state.seen.high = true
        else state.seen.equal = true
      }
    } else {
      delete explanation.dataset.move
      headline.textContent = !state.known ? '还没有查到外国公司那一份' : !result ? '请先选一组数字' : '先看看外国公司那一份'
      explanation.textContent = !state.known ? '名单缺了一页。点「看完整的基金名单」，才能继续算。'
        : state.invalid.rate ? '刚才的换钱价格用不了。请点上面任意一个价格继续。'
          : state.invalid.share ? '刚才的占比用不了。请点上面任意一个占比继续。'
            : '翻看外国的钱有多少和折回金额，找出哪一边变了。'
    }
    const ready = Boolean(result && state.seen.foreign && state.seen.domestic && state.seen.low && state.seen.high && state.seen.equal && state.seen.local)
    next.textContent = ready ? '三个换钱价格和全买本地公司都试过了。'
      : '两面都看过以后，再试换钱的价变低和变高。最后试试全是本地公司。'
    complete(ready)
    if (changed) ctx.save()
  }
  update(false)
  return root
}
