import {button, el} from './dom.js'
import {compareLetters} from './trial-two-math.js'
import {footer, format, group, heading, hint, labView, live, numbers, respond, result, signed, toggle} from './trial-lab.js'

/** @param {import('./trial-frame.js').TrialContext} ctx */
export function story(ctx) {
  const model = labView(ctx,({body,state,change,save,paint})=>{
    const step = state.step ?? 1
    const reset = values => {
      ctx.state.done = false
      if (values.step<step) {
        delete state.judgments
        delete state.correct
        delete state.readings
        delete state.errors
      }
      change(values)
    }
    body.append(el('p','tl-meta','模拟数据'),heading([
      '给两封信贴哪一条依据？','按 20 买，还是等？','到了复查日，按什么标准核？',
      '先核账面净变化','分别报出两个判断','两封信的回执'
    ][step-1]))
    if (step === 1) {
      body.append(el('p','',`其余栏已填。两家公司报价都为 20 ${ctx.unit}，含费上限为 2,006 ${ctx.unit}，模拟买费 6 ${ctx.unit}。`),
        group('证据',[
          toggle('同范围的经营净现金是 4 亿，下一期低于 6 亿就撤回',false,
            ()=>reset({step:2,verified:true,buy:null,byPrice:null})),
          toggle('三个人都说会好起来',false,()=>reset({step:2,verified:false,buy:null,byPrice:null}))
        ]))
      return
    }
    if (step === 2) {
      body.append(el('p','',state.verified ? '两封信都能按下一期经营净现金复核，低于 6 亿就撤回。' : '目前只有别人的看法，没有可检验的条件。'),
        el('p','',`上限 2,006 ${ctx.unit}，含 6 ${ctx.unit}费用。买按题设成交 100 股，等则保留现金。`),
        group('这次行动',[
          toggle('买入 100 股',false,()=>reset({step:3,buy:true,byPrice:null})),
          toggle('等待',false,()=>reset({step:3,buy:false,byPrice:null}))
        ]),
        footer(button('改第一句依据',()=>reset({step:1,verified:null,buy:null,byPrice:null}))))
      return
    }
    const back = () => reset({step:2,buy:null,byPrice:null})
    if (step === 3) {
      const remaining = compareLetters(state.verified,state.buy,false)[0].remaining
      body.append(el('p','note',state.buy?'含费支出 20 × 100 ＋ 6 ＝ 2,006 '+ctx.unit+'，剩余 '+remaining+'。':
        '等，没有发生买费。剩余 '+format(remaining)+' '+ctx.unit+'。'))
      body.append(el('p','',`甲的后价是 18 ${ctx.unit}，下一期经营净现金 7 亿。乙的后价是 23 ${ctx.unit}，经营净现金 5 亿。`),
        group('复查标准',[
          toggle('按原条件核',false,()=>reset({step:4,byPrice:false})),
          toggle('涨了就算原先猜对',false,()=>reset({step:4,byPrice:true}))
        ]),
        footer(button('改这次行动',back),button('改第一句依据',()=>reset({step:1,verified:null,buy:null,byPrice:null}))))
      return
    }
    const letters = compareLetters(state.verified,state.buy,state.byPrice)
    const attempt=Number(state.verified)+'-'+Number(state.buy)+'-'+Number(state.byPrice)
    const reviseStandard=()=>reset({step:3,byPrice:null})
    if (step===4) {
      body.append(el('p','',state.buy ? '假设买到 100 股，买价 20。甲后来报 18，乙报 23。' : '这次没有买入，按实际持股股数核。'))
      const specs=letters.map(item=>({key:'net-'+attempt+item.name,label:item.name+'净变化（'+ctx.unit+'）',value:item.net,signed:true,
        why:state.buy?'用后价减买价，乘 100 股，再扣买费 6。':'等待没买到股票，没有持仓价差和买费。'}))
      if (specs.every(({key})=>state.correct?.[key])) body.append(footer(button('分别核原话',()=>reset({step:5}),'button-primary')))
      else body.append(numbers(model,hint('公式和取整','已买的净变化＝（后价 − 20）× 100 − 6。等的人净变化为零。金额到分，少了填负号。'),specs,()=>reset({step:5})))
      body.append(footer(button('改这次行动',back),button('换复查标准',reviseStandard)))
      return
    }
    if (step===5) {
      const judgments=state.judgments ??= {}
      const status=live()
      const canRead=letters.every(item=>judgments[attempt+item.name]===item.claim)
      body.append(el('p','tl-note','账面净变化核对过了。甲 '+signed(letters[0].net)+'、乙 '+signed(letters[1].net)+' '+ctx.unit+'。'))
      body.append(el('p','',state.verified?'原来约好下一期经营净现金低于 6 亿就撤回。':'原话只有「三人都说会好」，没有留下能核的经营条件。'))
      for (const item of letters) {
        const key=attempt+item.name
        body.append(el('p','',item.name+'的经营净现金 '+item.cash+' 亿。'),group(item.name+'的判断',['达到','撤回','无法检验'].map(label=>
          toggle(label,judgments[key]===label,()=>{
            judgments[key]=label
            save()
            paint()
            const line=model.body.querySelector('.tl-feedback')
            if (line instanceof HTMLElement) respond(line,label===item.claim?'这一封按原条件判对了。':state.verified?
              '用 '+item.cash+' 亿和原来的 6 亿比较。报价在另一栏。':'这封没写经营界线，眼下无法检验。',label===item.claim)
          }))))
      }
      body.append(status)
      if(canRead) body.append(footer(button('看看两封回执',()=>{
        if (state.verified&&!state.byPrice) {
          ctx.state.done=true
          change({step:6})
          ctx.redraw()
        } else reset({step:6})
      },'button-primary')))
      body.append(footer(button('换复查标准',reviseStandard)))
      return
    }
    const cards = el('div','tl-pair')
    for (const item of letters) {
      const card = el('section','tl-story-side')
      const evidenceText = state.verified ? '最初约定下一期低于 6 亿就撤回。' : '这封信没有留下可回查的经营条件。'
      card.append(el('h4','',item.name + '的回执'),el('p','',evidenceText),
        result('含买费的账面变化',signed(item.net) + ' ' + ctx.unit,
          '后价 ' + format(item.price) + '，持股 ' + item.quantity + ' 股，剩余现金 ' + format(item.remaining) + ' ' + ctx.unit + '。'),
        el('p','','经营净现金 ' + item.cash + ' 亿，按原话记为「' + item.claim + '」。' +
          (state.byPrice && item.judgment !== item.claim ? '只按涨跌会误判为「' + item.judgment + '」。' : '')))
      cards.append(card)
    }
    body.append(cards)
    const line = live()
    body.append(line)
    if (ctx.state.done) respond(line,state.buy?'甲的报价跌了，经营目标却达到了。乙的报价涨了，经营预测却要撤回。':'等待也照原条件复查。没买就没有持股损益。',true,false)
    else if (!state.verified) respond(line,'原先只有「大家说」。亏赚出来了，仍无法检验那个理由。改一条能查的依据再试。',false,false)
    else respond(line,'甲的生意达到原条件，乙的没达到。用股价代替经营数字，两个判断都反了。',false,false)
    body.append(footer(button('换复查标准',()=>reset({step:3,byPrice:null})),
      button('改第一句依据',()=>reset({step:1,verified:null,buy:null,byPrice:null}))))
  })
  model.node.classList.add('trial-two-story')
  model.paint()
  return model.node
}
