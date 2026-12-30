import {button, el} from './dom.js'
import {compareCompany} from './trial-one-math.js'
import {footer, group, heading, hint, labView, live, numbers, respond, result, signed, toggle} from './trial-lab.js'

/** @param {import('./trial-frame.js').TrialContext} ctx */
export function story(ctx) {
  const model = labView(ctx,({body,state,change,save})=>{
    const step = state.step ?? 1
    const bill = state.bill
    const multiple = state.multiple
    const bn = '亿' + ctx.unit
    const reset = values => {
      ctx.state.done = false
      if (values.step<step) {
        for (const group of [state.correct,state.readings,state.errors]) {
          if (group) for (const key of Object.keys(group)) {
            if (values.step===1 || key.startsWith('eps-')) delete group[key]
          }
        }
      }
      change(values)
    }
    body.append(el('p','tl-meta','模拟数据'),heading([
      '要比哪一张账？','用期末现金减你圈的账','你给多少倍？','核需要的每股盈利','把证据和猜测分开'
    ][step-1]))
    if (step === 1) {
      body.append(el('p','',`甲、乙每股都报 24 ${ctx.unit}，过去每股赚 1.5。两家公司短借都是 6 ${bn}。`),
        group('所选账单',[
          toggle('只查短期借款',bill==='短借',()=>reset({step:2,bill:'短借',multiple:null,claim:null})),
          toggle('查全部流动负债',bill==='全部',()=>reset({step:2,bill:'全部',multiple:null,claim:null}))
        ]))
      return
    }
    const companies = el('div','tl-pair')
    for (const [index,name] of ['甲','乙'].entries()) {
      const outcome = compareCompany(name,bill,multiple ?? 12)
      const card = el('section','tl-story-side')
      const [cash,total] = index===0 ? [8,12] : [5,9]
      card.append(el('h4','',name+'公司'),
        el('p','',`现金 ${cash} ${bn}，${bill==='全部'?'流动负债合计 '+total:'短借 6'} ${bn}。`))
      if (step>2) card.append(el('p','',`现金减${bill}＝ ${signed(outcome.gap)} ${bn}。`))
      if (step===5) {
        const checks = [outcome.gap >= 0 ? '所选账单能盖住' : '所选账单还差钱',
          outcome.required > 1.5 ? '所需盈利高于过去' : '所需盈利不高于过去']
        card.append(el('p','',`24 ÷ ${multiple} ＝ ${outcome.required} ${ctx.unit}／股，过去为 1.5。`),
          result('两条条件满足几条',outcome.count + '／2',checks.join('，') + '。'))
      }
      companies.append(card)
    }
    body.append(companies)
    const rewind = ()=>reset({step:1,bill:null,multiple:null,claim:null})
    const chooseMultiple = ()=>reset({step:3,multiple:null,claim:null})
    if (step===2) {
      const specs=['甲','乙'].map(name=>({
        key:'gap-'+bill+'-'+name,label:name+'的金额差（'+bn+'）',value:compareCompany(name,bill,12).gap,
        signed:true,why:'用这家自己的现金减所选范围的账单。'
      }))
      if (specs.every(({key})=>state.correct?.[key])) body.append(footer(button('用这两个差额',()=>reset({step:3}),'button-primary')))
      else body.append(numbers(model,hint('计算规则','两家公司各做一次。期末现金减你选的账单，钱不够就填负号。'),specs,()=>reset({step:3})))
      body.append(footer(button('重选账单',rewind)))
      return
    }
    if (step===3) {
      body.append(el('p','','假设给 12 或 16 倍，再核所需盈利是否超过过去。'),
        group('假设倍数',[12,16].map(value=>toggle(value+' 倍',false,()=>reset({step:4,multiple:value,claim:null})))),
        footer(button('重选账单',rewind)))
      return
    }
    if (step===4) {
      body.append(el('p','', '两家每股都报 24 '+ctx.unit+'。你选了 '+multiple+' 倍，过去每股赚 1.50 '+ctx.unit+'。'))
      const key='eps-'+multiple
      if (state.correct?.[key]) body.append(footer(button('用这两个条件核对',()=>reset({step:5}),'button-primary')))
      else body.append(numbers(model,hint('计算规则','两家报价和倍数一样。报价除以假设倍数，最后四舍五入到分。'),[{
        key,label:'每股需要赚（'+ctx.unit+'）',value:compareCompany('甲',bill,multiple).required,why:'报价除以倍数。把你的数字乘回倍数应接近 24。'
      }],()=>reset({step:5})))
      body.append(footer(button('重选倍数',chooseMultiple),button('重选账单',rewind)))
      return
    }
    body.append(el('p','','两家公司费用占比都从 5% 升到 6%。你愿把哪句写在末尾？'))
    const status = live()
    body.append(group('末句的证据',[
      toggle('客户已经流失',state.claim==='wrong',()=>{
        state.claim='wrong'
        for (const item of body.querySelectorAll('.tl-choice')) item.setAttribute('aria-pressed',String(item.textContent==='客户已经流失'))
        ctx.state.done = false
        save()
        respond(status,'费用占比只说支出和收入的关系。现在缺订单记录，看不出少了几个客户。',false)
      }),
      toggle('还缺订单记录',state.claim==='right',()=>{
        state.claim='right'
        ctx.state.done = true
        save()
        ctx.redraw()
      })
    ]),status)
    if (state.claim) respond(status,state.claim==='right' ? '对。保留所选账单和所用倍数，下一次再查订单记录。' :
      '费用占比上升无法证明客户已经流失。',state.claim==='right',false)
    body.append(footer(button('重选倍数',chooseMultiple),
      button('重选账单',()=>reset({step:1,bill:null,multiple:null,claim:null}))))
  })
  model.node.classList.add('trial-one-story')
  model.paint()
  return model.node
}
