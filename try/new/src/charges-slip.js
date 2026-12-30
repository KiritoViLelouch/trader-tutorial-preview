import {el,keepInView} from './dom.js'
import {numericInput} from './widgets.js'
import {money} from './numbers.js'
import {readAmount} from './tasks.js'
import {judged,experiment,action,row,switches} from './experiment.js'
import {chargesGaps} from './charges.js'
import {bill,buyTicket,roundTrip} from './charges-math.js'
import {foldedSlip} from './charges-visuals.js'

const prices = [1000,1010,1011]
const yuan = n=>money(n/100)+' 元'

function startSlip() {
  /** @type {Record<string,string>} */
  const drafts = {}
  /** @type {Record<string,boolean>} */
  const done = {}
  return {drafts,done,limit:'10.20',sell:false,price:1010,short:false,error:''}
}

/** 一张买入面和三张卖出面各留最后一格。已经核对的数字不随换价丢失。
 * @type {import('./story.js').Lab} */
export function fillSlip(state,save) {
  const panel = experiment(state,save,startSlip(),chargesGaps[5],(s,change)=>{
    const {short,sell,price,drafts,done,error} = s
    const {bought,sold,profit} = roundTrip(100,price)
    const key = sell?String(price):'buy'
    const ticket = sell?sold:bought
    const limited = action('little',short?'换回原单':'我只有 1,000 元',()=>change({short:!short,sell:false,error:''}))
    if (short) {
      const blocked = buyTicket(100000,100)
      return {items:[foldedSlip(blocked.actual,false,null),limited],
        formula:'现金 1,000 元。买入要付 '+yuan(bought.net)+'，还差 '+yuan(blocked.shortage)+'。',
        result:'整张不发出，成交 0 股。佣金、过户费和印花税都是 0 元。'}
    }
    /** @type {HTMLElement[]} */
    const items = []
    if (sell) items.push(switches('每股卖价',prices,price,p=>change({price:p,error:''}),p=>p===1000?'10 元':yuan(p)))
    items.push(foldedSlip(ticket,sell,sell?bought.net:null))
    const hint = sell?'实收＝股款 − 佣金 − 过户费 − 印花税。':'实付＝股款 ＋ 佣金 ＋ 过户费。'
    const rounding = sell && price===1010 ? '税 1,010 ÷ 2,000 ＝ 0.505 元，半分进一分。' : ''
    const initial = '用小票上已到分的数字，填'+(sell?'实收':'实付')+'金额。'
    if (!done[key]) {
      const form = el('form','charges-last')
      const {node,input} = numericInput(sell?'卖出实收':'买入实付','元','slip-last')
      input.dataset.focus = 'answer'
      input.value = drafts[key] ?? ''
      const submit = el('button','button-secondary','核对')
      submit.type = 'submit'
      submit.dataset.focus = 'check'
      form.append(node,submit)
      input.oninput = ()=>{
        // 只记草稿，不在输入中重画整张单，也不因空白把已知金额清零。
        state.sample = {...s,drafts:{...drafts,[key]:input.value},error:''}
        if (error) panel.querySelector('.bench-result').textContent = initial
        save()
      }
      form.onsubmit = event=>{
        event.preventDefault()
        const value = readAmount(input.value)
        let message = ''
        if (!Number.isFinite(value)) message = '请填有效的金额，单位是元。'
        else if (value<0) message = '这一格填实际收付的正数，盈亏在两面核完后算。'
        else if (value!==ticket.net/100) {
          message = sell ? '再核一遍三项扣款，用本张卖单的印花税。' : '把佣金和过户费都加到股款上。'
        }
        if (message) change.answer({error:message},'answer')
        else change.answer({done:{...done,[key]:true},error:''},sell?'return':'switch')
        keepInView(/** @type {HTMLElement} */ (panel.querySelector('.bench-result')))
      }
      items.push(form)
    }
    if (!sell && done.buy) {
      const {node,input}=numericInput('再试买 100 股的每股限价','元','slip-buy-limit')
      input.value=s.limit??'10.20'
      const comparison=el('div','charges-compare')
      comparison.setAttribute('aria-live','polite')
      const update=()=>{
        const price=readAmount(input.value)
        const cents=Math.round(price*100)
        if (!Number.isSafeInteger(cents)||cents<1||cents>99999||Math.abs(price*100-cents)>1e-6) {
          comparison.textContent='练习限价填 0.01 到 999.99 元，最多两位小数。'
          return
        }
        comparison.replaceChildren(
          el('span','','按限价备款 '+yuan(bill(cents*100).net)),
          el('span','',cents<1000?'买不到 10 元的报价，实付 0 元':'按 10 元成交，实付 '+yuan(bought.net)))
      }
      input.oninput=()=>{
        state.sample={...s,limit:input.value}
        save()
        update()
      }
      update()
      items.push(node,comparison)
    }
    const controls = [limited]
    if (sell) controls.unshift(action('return','看买入面',()=>change({sell:false,error:''})))
    else if (done.buy) controls.unshift(action('switch','换到卖出面',()=>change({sell:true,error:''}),true))
    items.push(row(...controls))
    if (!done[key]) {
      const judgment=error && Number.isFinite(readAmount(drafts[key]??'')) ?
        judged(false,'',sell?'实收还没对上。':'实付还没对上。','answer') : undefined
      return {items,judgment,formula:hint+rounding,result:error||initial}
    }
    if (!sell) return {items,judgment:judged(true,'实付核对通过。',''),formula:'1,000 ＋ 5 ＋ 0.01 ＝ '+yuan(bought.net),
      result:'翻面后沿用同一档佣金。'}
    const outcome = profit===0?'这次刚好打平':(profit<0?'亏':'赚')+' '+yuan(Math.abs(profit))
    return {items,judgment:judged(true,'实收核对通过。',''),formula:rounding+money(sold.net/100)+' − '+money(bought.net/100)+' ＝ '+money(profit/100,2,true)+' 元。',
      result:'买入实际花了 '+yuan(bought.net)+'，卖出实际拿到 '+yuan(sold.net)+'。算完这两张单，'+outcome+'。'}
  },s=>s.sell && !!s.done[String(s.price)])
  return panel
}
