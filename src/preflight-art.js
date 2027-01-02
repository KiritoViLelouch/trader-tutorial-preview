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
    const signed=Number.isFinite(aim?.limit)&&aim.limit>=0?yuan(aim.limit):'开头未记'
    if (aim) {
      const original=aimLines(aim)
      const sheet=graduationSheet({title:'十天账户 · 决策单开头',signed:true,
        fields:[pair('用钱期限',aim.deadline),pair('能承受的损失',signed),pair('对象与依据',names[aim.item]+' · '+aim.basis),...original]})
      if (original.length) sheet.classList.add('grad-aim-sheet')
      return {items:[sheet],result:limitUsed==null?'旧单未记承受额，无法核对新买。':
        limitUsed!==aim.limit?'按已有计划和开头能查到的较低金额核对，承受额为 '+yuan(limitUsed)+'。':
          (original.length?'事前原话已随这张单签好。':'这三句已经签好。')+'下一节再写什么条件到了才报单。'}
    }

    const judgment=s.error?s.wrong?judged(false,'',s.error,s.field):unanswered(s.error,s.field):undefined
    const advance=patch=>change({...patch,error:'',field:''})
    const reject=(error,field,wrong=false)=>change.answer({error,field,wrong},field)
    const stage=s.step
    if (stage<2) {
      const isReserve=stage===0
      const key=isReserve?'reserved':'loss'
      const name=isReserve?'paper-reserve':'paper-loss'
      const {node,input}=numericInput(isReserve?'5,000 元里先留多少':'这笔钱全失最多承受多少','元',name)
      input.dataset.focus=name
      input.value=s[key]
      input.oninput=()=>{
        state.sample={...s,...state.sample,[key]:input.value,error:'',field:''}
        save()
      }
      const form=el('form','lab-entry grad-preflight-form')
      const send=el('button','button-primary',isReserve?'记下期限和预留':'核对这张试纸')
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
          return reject('请填非负金额，最多两位小数。',name)
        }
        if (isReserve&&number>5000) return reject('试纸上只有 5,000 元，预留不能超过这个数。',name,true)
        change({[key]:input.value,step:stage+1,error:'',field:''},isReserve?'paper-loss':'试纸选什么')
      }
      const starting=isReserve?[pair('手里有','5,000 元')]:[pair('能动的钱',yuan(5000-readAmount(s.reserved)))]
      if (isReserve&&oldDeadline) starting.push(pair('上次写的期限',oldDeadline))
      const items=/** @type {HTMLElement[]} */ ([graduationSheet({title:'试纸 · 先算能动的钱',fields:starting}),form])
      if (isReserve&&oldDeadline) items.push(action('paper-reuse-date','沿用上次的期限',()=>advance({deadline:oldDeadline})))
      if (!isReserve&&Number.isFinite(priorAmount)&&priorAmount>=0) {
        items.push(action('paper-reuse','沿用 '+yuan(priorAmount),()=>advance({loss:String(priorAmount)})))
      }
      if (!isReserve) items.push(action('paper-zero','先填零元',()=>advance({loss:'0'})))
      return {items,judgment,result:isReserve?'先留下要用的钱。可试预留 4,000 元。':
        ctx.prior?.market==='U'?'可以沿用期限。请重新填人民币上限，也可以填零。':'可试最多承受 800 元，再和闲钱对照。'}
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
      const send=el('button','button-primary','把原话一起签入十天账户')
      send.dataset.focus='paper-sign'
      send.type='submit'
      form.append(send)
      form.onsubmit=event=>{
        event.preventDefault()
        sign()
      }
      const back=action('paper-back','回到资料和理由',()=>change({writing:false},'paper-intent'))
      return {items:[form,back],judgment,result:'写下此刻的想法。签下后可以回看，开盘计划在下一节另外签。'}
    }
    const cash=item===4
    const paper=paperLimit(reserve,limit,item)
    const fields=[pair('能动的钱',yuan(paper.free)),pair('自定承受额',yuan(limit))]
    if (cash) fields.push(pair('没有动用的试纸金额','5,000 元'))
    else fields.push(pair('先不计费，最多',whole(paper.hands)+' 手'))
    const items=[graduationSheet({title:'试纸 · '+name,fields,note:cash?brief[item]:'每股或每份 '+yuan(startPrices[item])+'。'+brief[item]}),
      selectOne('试纸选什么',[0,1,2,3,4],item,item=>advance({item}),i=>names[i])]
    if (!seen) items.push(action('paper-more','翻开资料',()=>change({seen:[...s.seen,item],error:'',field:''},'这次的理由'),true))
    else {
      items.push(el('p','note',detail[item]),selectOne('这次的理由',['',...reasons[item]],basis,basis=>advance({reasons:{...s.reasons,[item]:basis}}),
        text=>text||'选一条此刻的理由'))
      if (basis) items.push(action('paper-intent','写买、卖、停手三句话',()=>change({writing:true},'aim-buy')),
        action('paper-sign','把这三句签入十天账户',sign,true))
    }
    items.push(action('paper-revise','改试纸上的承受额',()=>change({step:1,error:'',field:''},'paper-loss')))
    return {items,judgment,result:cash?(basis?'选择先留现金。试纸不产生买单。':'留现金也可以写下一条理由。'):
      paper.hands===0?'一手还差 '+yuan(paper.short)+'。签单还要加费。':
        '取较小值，每手 100 '+(item===3?'份':'股')+'。报买另加费。'}
  },()=>!!ctx.run.aim,{locked:true})
}
