import {el} from './dom.js'
import {action,experiment,judged,unanswered} from './experiment.js'
import {selectOne} from './chart-tools.js'
import {numericInput,textInput} from './widgets.js'
import {readAmount} from './tasks.js'
import {money,whole} from './numbers.js'
import {graduationGaps} from './graduation.js'
import {aimLines,aimPrompts,names,paperLimit,saveAim,startPrices,lossLimit} from './graduation-math.js'
import {graduationSheet} from './graduation-visuals.js'

const deadlines=['明年六月底前','下个月需要一部分','这笔钱近期都要用','短期没有这笔支出']
const brief=['做纸盒；现有订单够做两个月。','修车；门店从 4 家开到 5 家。','做送货；收入持平。',
  '模拟境内股票指数基金，跟随一篮子股票。','资金留在账户里，不计息。']
const detail=['股东计划：有股东拟减持，实际卖多少还不知道。','下周可卖：一批旧股将解禁。',
  '回款：有客户晚付一个月。','分开持有许多股票，仍可能一起下跌。','股价不影响这笔现金；按写下的日子再查。']
const reasons=[['现有订单够做两个月','先查股东实际卖了多少'],['门店从四家增到五家','先查解禁后的成交'],
  ['收入持平','等客户的款实际到账'],['跟随一篮子股票','愿意承受一篮子股票一起下跌'],
  ['钱可能要用，先留现金','资料还没看明白，到复查日再决定']]
const yuan=n=>money(n,Number.isInteger(n)?0:2)+' 元'
const pair=(label,value)=>({label,value})

/** @type {import('./graduation-math.js').GraduateLab} */
export function preflightLab(state,save,ctx) {
  const oldDeadline=ctx.prior?.lines[0]?.trim()??''
  const carried=ctx.prior?.market==='A'?ctx.prior.lines[1]?.match(/([\d,.]+)\s*元\s*$/)?.[1]:undefined
  const priorAmount=carried?readAmount(carried):NaN
  const deadlineOptions=[...new Set(['',...deadlines,oldDeadline])]
  const initial={step:0,deadline:'',reserved:'',loss:'',item:0,seen:/** @type {number[]} */ ([]),
    reasons:/** @type {Record<number,string>} */ ({}),writing:false,
    intent:/** @type {import('./graduation-math.js').AimIntent} */ ({}),error:'',field:'',wrong:false}
  return experiment(state,save,initial,graduationGaps[1],(s,change)=>{
    const aim=ctx.run.aim
    const limitUsed=lossLimit(ctx.run)
    const signed=Number.isFinite(aim?.limit)&&aim.limit>=0?yuan(aim.limit):'当初没写'
    if (aim) {
      const original=aimLines(aim)
      const sheet=graduationSheet({title:'十天账户 · 开始前写下的决定',signed:true,
        fields:[pair('用钱期限',aim.deadline),pair('能承受的损失',signed),pair('你选了什么，为什么',names[aim.item]+' · '+aim.basis),...original]})
      if (original.length) sheet.classList.add('grad-aim-sheet')
      return {items:[sheet],result:limitUsed==null?'当时没写最多能亏多少钱，没法判断这次还能不能买。':
        limitUsed!==aim.limit?'你在计划里和开始时写过两个数。按小的那个算，最多能亏 '+yuan(limitUsed)+'。':
          (original.length?'你刚才写的三句话已经签好了。':'这三句已经签好。')+'刚才只做了试算。下一节用十天账户里另外的 5,000 元，账户外的钱不动。再写清楚什么情况下单。'}
    }

    const judgment=s.error?s.wrong?judged(false,'',s.error,s.field):unanswered(s.error,s.field):undefined
    const advance=patch=>change({...patch,error:'',field:''})
    const reject=(error,field,wrong=false)=>change.answer({error,field,wrong},field)
    const stage=s.step
    if (stage<2) {
      const isReserve=stage===0
      const key=isReserve?'reserved':'loss'
      const name=isReserve?'paper-reserve':'paper-loss'
      const {node,input}=numericInput(isReserve?'账户外的 5,000 元里先留多少':'十天账户里的 5,000 元，你最多能亏多少','元',name)
      input.dataset.focus=name
      input.value=s[key]
      input.oninput=()=>{
        state.sample={...s,...state.sample,[key]:input.value,error:'',field:''}
        save()
      }
      const form=el('form','lab-entry grad-preflight-form')
      const send=el('button','button-primary',isReserve?'记下用钱的日子和要留下的钱':'算算剩下的钱够买几手')
      send.type='submit'
      if (isReserve) form.append(selectOne('这笔钱哪天要用',deadlineOptions,s.deadline,deadline=>advance({deadline}),
        text=>text||'选一条用钱期限'))
      form.append(node,send)
      form.onsubmit=event=>{
        event.preventDefault()
        if (isReserve&&!s.deadline) return reject('先选这笔钱哪天要用。','这笔钱哪天要用')
        const number=readAmount(input.value)
        const cents=Math.round(number*100)
        if (number<0||!Number.isSafeInteger(cents)||Math.abs(number*100-cents)>=1e-6) {
          return reject('请填 0 或比 0 大的金额，最多写两位小数。',name)
        }
        if (isReserve&&number>5000) return reject('账户外一共有 5,000 元。请把预留的钱改成 5,000 元或更少。',name,true)
        change({[key]:input.value,step:stage+1,error:'',field:''},isReserve?'paper-loss':'想用什么来试算')
      }
      const starting=isReserve?[pair('账户外有','5,000 元')]:[pair('账户外还剩',yuan(5000-readAmount(s.reserved)))]
      if (isReserve&&oldDeadline) starting.push(pair('上次写的期限',oldDeadline))
      const items=/** @type {HTMLElement[]} */ ([graduationSheet({title:'先算算有多少钱可以用',fields:starting}),form])
      if (isReserve&&oldDeadline) items.push(action('paper-reuse-date','用上次写的日子',()=>advance({deadline:oldDeadline})))
      if (!isReserve&&Number.isFinite(priorAmount)&&priorAmount>=0) {
        items.push(action('paper-reuse','还按上次的金额算，'+yuan(priorAmount),()=>advance({loss:String(priorAmount)})))
      }
      if (!isReserve) items.push(action('paper-zero','先填零元',()=>advance({loss:'0'})))
      return {items,judgment,result:isReserve?'这 5,000 元在十天账户外。试试先留出下个月要用的 4,000 元。':
        readAmount(s.reserved)===5000?'账户外的钱全留好了。这次问的是十天账户里的 5,000 元，最多能亏多少？可以填 0。':
        ctx.prior?.market==='U'?'可以用上次写的日子。这次最多能亏多少元，要重新填。也可以填 0。':'试试填 800 元。先用账户外剩下的钱试算。十天账户另有 5,000 元。'}
    }

    const reserve=readAmount(s.reserved)
    const limit=readAmount(s.loss)
    const item=s.item
    const name=names[item]
    const seen=s.seen.includes(item)
    const basis=s.reasons[item]??''
    const sign=()=>{
      const intent=Object.fromEntries(aimPrompts.flatMap(([key])=>{
        const value=(state.sample??s).intent?.[key]
        return typeof value==='string'&&value.trim()?[[key,value]]:[]
      }))
      const error=saveAim(ctx.run,{deadline:s.deadline,limit,basis,item,...(Object.keys(intent).length?{intent}:{})})
      if (error) return reject(error,'paper-sign')
      advance({step:3})
    }
    if (s.writing) {
      const form=el('form','lab-entry grad-aim-write')
      for (const [key,label] of aimPrompts) {
        const {node,input}=textInput(label,'aim-'+key)
        input.dataset.focus=input.name
        input.rows=2
        input.value=s.intent?.[key]??''
        input.oninput=()=>{
          const previous=state.sample??s
          state.sample={...previous,intent:{...previous.intent,[key]:input.value},error:'',field:''}
          save()
        }
        form.append(node)
      }
      const send=el('button','button-primary','签字，把自己写的话存进十天账户')
      send.dataset.focus='paper-sign'
      send.type='submit'
      form.append(send)
      form.onsubmit=event=>{
        event.preventDefault()
        sign()
      }
      const back=action('paper-back','回到资料和理由',()=>change({writing:false},'paper-intent'))
      return {items:[form,back],judgment,result:'写下你现在的想法。签字后还能回来看。下一节再写开盘前的计划。'}
    }
    const cash=item===4
    const paper=paperLimit(reserve,limit,item)
    const fields=[pair('账户外还剩',yuan(paper.free)),pair('你最多能亏多少',yuan(limit))]
    if (cash) fields.push(pair('这次没花掉的钱','5,000 元'))
    else fields.push(pair('先不算费用，最多能买',whole(paper.hands)+' 手'))
    const note='这一步只用账户外的钱试算。签字后，十天账户里另有 5,000 元。'
    const items=[graduationSheet({title:'试算 · '+name,fields,
      note:note+(cash?'':'每股或每份 '+yuan(startPrices[item])+'。')+brief[item]}),
      selectOne('想用什么来试算',[0,1,2,3,4],item,item=>advance({item}),i=>names[i])]
    if (!seen) items.push(action('paper-more','看看这项选择的资料',()=>change({seen:[...s.seen,item],error:'',field:''},'这次的理由'),true))
    else {
      items.push(el('p','note',detail[item]),selectOne('这次的理由',['',...reasons[item]],basis,basis=>advance({reasons:{...s.reasons,[item]:basis}}),
        text=>text||'选一条你现在这样做的理由'))
      if (basis) items.push(action('paper-intent','写买、卖、停手三句话',()=>change({writing:true},'aim-buy')),
        action('paper-sign','签字，把这三句话存进十天账户',sign,true))
    }
    items.push(action('paper-revise','改一改最多能亏多少钱',()=>change({step:1,error:'',field:''},'paper-loss')))
    return {items,judgment,result:cash?(basis?'你选择先留现金。这次试算不会下买单。':'留现金也可以写下一条理由。'):
      paper.hands===0?'一手还差 '+yuan(paper.short)+'。真要下单，还得加上费用。':
        '用账户外剩下的钱试算时，和你最多能亏的钱比，按小的那个数算。每手 100 '+(item===3?'份':'股')+'。下买单时还要加上费用。'}
  },()=>!!ctx.run.aim,{locked:true})
}
