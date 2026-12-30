import {el} from './dom.js'
import {action,experiment,unanswered} from './experiment.js'
import {selectOne} from './chart-tools.js'
import {graduationSheet} from './graduation-visuals.js'
import {numericInput} from './widgets.js'
import {readAmount} from './tasks.js'
import {money} from './numbers.js'
import {overnightGaps} from './overnight.js'
import {amountLot,names,orderText,planOf,signPlan} from './overnight-math.js'
import {overnightFraction} from './overnight-visuals.js'
import {overnightLab} from './night-art.js'

const deadlines=['明年六月之后','下个月需要一部分','近期都要用','短期没有这笔支出']
const brief=['做设备维修，原合同年底到期。','卖文具，门店从 6 家变 7 家。','做冷藏运输，运单持平。',
  '模拟宽基跟着许多家公司走。','现金留在这次账户里，不计息。']
const details=['一位大客户贡献一半收入。','门店的租金上涨。','燃油开支上涨。','不同公司也可能一起跌。','还没看懂怎么交清时，可以先等。']
const bases=[['等今年的维修合同续约','先查这个大客户是否还会续约'],['门店从六家变七家','等确认新店能不能覆盖更高租金'],
  ['运单数量还没变','等查清燃油开支增加多少'],['跟着许多家公司走','愿意承受一篮子股票一起下跌'],
  ['还没看懂钱怎么交清，先放现金','钱近期可能要用，先不交单']]
const exitStock=['合同不续或约好的退出单触发。没卖掉，下一晚再查。','已有的依据变了就重看。没卖掉，下一晚再查。']
const exitCash=['到复查日仍看不懂，就继续等。','钱还有近期用途，就继续停。']
const usd=n=>money(n,Number.isInteger(n)?0:2)+' 美元'
const info=(label,value)=>({label,value})

function budgetOver(budget,loss) {
  return Math.max(0,budget*100+100-Math.round(readAmount(loss)*100))/100
}

function budgetResult(raw,loss) {
  const budget=readAmount(raw)
  if (!Number.isSafeInteger(budget)||budget<=0||!Number.isSafeInteger(budget*100+100)) {
    return '股款预算请填正整数美元。'
  }
  const over=budgetOver(budget,loss)
  return '预算加费用最多占 '+usd(budget+1)+'。'+(over?'超出承受额 '+usd(over)+'。':'')+'实际股数等醒来核对。'
}

/** @type {import('./overnight-math.js').NightLab} */
export function bedtimeLab(state,save,ctx) {
  if (ctx.run.versions.length) return overnightLab(1)(state,save,ctx)
  const root=el('div','bedtime-lab')
  const lessonState=/** @type {import('./experiment.js').Experiment & {bedtime?:import('./experiment.js').Experiment}} */ (state)
  const paperState=lessonState.bedtime??={}
  const previousDeadline=ctx.prior?.lines[0]?.trim()??''
  const previousAmount=ctx.prior?.market==='U'?ctx.prior.lines[1]?.match(/([\d,.]+)\s*美元\s*$/)?.[1]:undefined
  const sameCurrency=previousAmount?readAmount(previousAmount):NaN
  const uses=[...new Set(['',...deadlines,previousDeadline])]
  const initial={step:0,trial:'10',calculated:/** @type {number|null} */ (null),deadline:'',loss:'',item:0,
    seen:/** @type {number[]} */ ([]),basis:'',entry:true,budget:'80',exit:'',error:'',where:''}
  root.append(experiment(paperState,save,initial,overnightGaps[1],(s,change)=>{
    const ok=(patch,focus='')=>change({...patch,error:'',where:''},focus)
    const reject=(error,where)=>change({error,where},where)
    const judgment=s.error?unanswered(s.error,s.where):undefined
    const {step,item}=s

    const enter=(key,label,name,sendText,use)=>{
      const {node,input}=numericInput(label,'美元',name)
      input.dataset.focus=name
      input.value=s[key]
      input.oninput=()=>{
        paperState.sample={...s,...paperState.sample,[key]:input.value,error:'',where:'',...(key==='trial'?{calculated:null}:{})}
        if (key==='budget') {
          const status=root.querySelector('.bench-example > .bench-result')
          const text=budgetResult(input.value,s.loss)
          if (status&&status.textContent!==text) status.textContent=text
        }
        if (key==='trial') root.querySelector('[data-focus=bedtime-next]')?.setAttribute('aria-disabled','true')
        save()
      }
      const form=el('form','lab-entry')
      const button=el('button','button-primary',sendText)
      button.type='submit'
      form.append(node,button)
      form.onsubmit=event=>{
        event.preventDefault()
        const number=readAmount(input.value)
        const cents=Math.round(number*100)
        if (number<0||!Number.isSafeInteger(cents)||Math.abs(number*100-cents)>=1e-6) {
          return reject('填非负的美元金额，最多两位小数。',name)
        }
        return use(number,input.value)
      }
      return form
    }

    if (step===0) {
      const value=s.calculated==null?null:amountLot(s.calculated,40)
      const items=/** @type {HTMLElement[]} */ ([graduationSheet({title:'碎股试纸',note:'试纸免费，只算每股 40 美元。不会动十天账户。'}),
        overnightFraction({budget:s.calculated??undefined,shares:value?.shares,spent:value?.amount,left:value?.left}),
        enter('trial','试着按金额买','bedtime-trial','算试纸回单',(number,raw)=>{
          if (!Number.isSafeInteger(number)||number<=0) return reject('试纸的买入预算要填正整数美元。','bedtime-trial')
          return ok({trial:raw,calculated:number})
        })])
      if (value) items.push(action('bedtime-next','写首夜的前五句',()=>ok({step:1},'这笔钱哪天要用'),true))
      return {items,judgment,result:value?'股数向下舍到百分之一股，没用掉的钱还留着。可换 1、7、10 或 40 美元。':
        '只用试纸查金额能换多少股。正式成交价得等醒来核对。'}
    }

    if (step===1) {
      const items=/** @type {HTMLElement[]} */ ([graduationSheet({title:'第一句 · 用钱期限',fields:previousDeadline?
        [info('上次写的期限',previousDeadline)]:[]}),selectOne('这笔钱哪天要用',uses,s.deadline,deadline=>ok({deadline}),
        text=>text||'选一条用钱期限')])
      if (previousDeadline) items.push(action('bedtime-reuse-date','沿用上次的期限',()=>ok({deadline:previousDeadline})))
      items.push(action('bedtime-next','记下这句期限',()=>s.deadline?ok({step:2},'bedtime-loss'):
        reject('先选这笔钱哪天要用。','这笔钱哪天要用'),true))
      return {items,judgment,result:'先写这笔钱什么时候要用。'}
    }

    if (step===2) {
      const items=/** @type {HTMLElement[]} */ ([graduationSheet({title:'第二句 · 能承受的损失'}),
        enter('loss','最多能承受全部失去','bedtime-loss','记下美元上限',(_,raw)=>ok({loss:raw,step:3},'想先查哪份资料')),
        action('bedtime-zero','先填零美元',()=>ok({loss:'0'},'bedtime-loss'))])
      if (Number.isFinite(sameCurrency)&&sameCurrency>=0) items.push(action('bedtime-reuse-loss','沿用 '+usd(sameCurrency),
        ()=>ok({loss:String(sameCurrency)},'bedtime-loss')))
      return {items,judgment,result:ctx.prior?.market==='A'?'期限可以沿用。这份是美元账户，承受额需重新填，也可填零。':
        '可试 90 美元，也可以写零。这个数不是已经下的单。'}
    }

    if (step===3) {
      const items=/** @type {HTMLElement[]} */ ([graduationSheet({title:'第三句 · 对象和当时依据',fields:[info(names[item],brief[item])]}),
        selectOne('想先查哪份资料',[0,1,2,3,4],item,item=>ok({item,basis:''}),i=>names[i])])
      if (!s.seen.includes(item)) items.push(action('bedtime-info','翻开这份资料',()=>ok({seen:[...s.seen,item]},'为什么这样选'),true))
      else {
        items.push(el('p','note',details[item]),selectOne('为什么这样选',['',...bases[item]],s.basis,basis=>ok({basis}),
          phrase=>phrase||'选一条刚才看过的依据'))
        if (s.basis) items.push(action('bedtime-next','记下对象和理由',()=>ok({step:4,entry:item!==4},'首夜的计划'),true))
      }
      return {items,judgment,result:item===4?'只留现金也可以给自己留一句理由。':'只看当前这份模拟资料。选当时能查到的依据。'}
    }

    if (step===4) {
      const items=/** @type {HTMLElement[]} */ ([graduationSheet({title:'第四句 · 今晚的计划'}),
        selectOne('首夜的计划',item===4?[false]:[true,false],s.entry,entry=>ok({entry}),
          value=>value?'首日常规开盘按金额买':'今晚不发')])
      if (s.entry) items.push(enter('budget','股款预算，手续费另算','bedtime-budget','记下这笔计划',(number,raw)=>{
        if (!Number.isSafeInteger(number)||number<=0||!Number.isSafeInteger(number*100+100)) return reject('按金额买需填正整数美元。','bedtime-budget')
        return ok({budget:raw,step:5},'什么时候重看理由')
      }))
      else items.push(action('bedtime-next','记下今晚不发',()=>ok({step:5},'什么时候重看理由'),true))
      return {items,judgment,result:s.entry?budgetResult(s.budget,s.loss):'先记下计划，今晚还没有发单。'}
    }

    const draft=planOf(ctx.run)
    /** @type {import('./overnight-math.js').Order} */
    const entry=s.entry?{kind:'amount',item,budget:readAmount(s.budget)}:{kind:'wait'}
    const over=entry.kind==='amount'?budgetOver(entry.budget,s.loss):0
    const items=/** @type {HTMLElement[]} */ ([graduationSheet({title:'第五句 · 什么时候认错',fields:[
      info('前一行计划',orderText(entry)),...(over?[info('含费拟用',usd(entry.budget+1)),info('超出承受额',usd(over))]:[])]}),
      selectOne('什么时候重看理由',['',...(s.entry?exitStock:exitCash)],s.exit,exit=>ok({exit}),phrase=>phrase||'选一条认错或停手条件')])
    items.push(action('bedtime-sign','签这五句，去看首夜',()=>{
      if (!s.exit) return reject('先选什么时候重看。','什么时候重看理由')
      const plan={...draft,deadline:s.deadline,tolerance:readAmount(s.loss),item,basis:s.basis,entry,exit:s.exit,
        report:item===0&&s.entry?draft.report:/** @type {const} */ ({kind:'wait'})}
      const error=signPlan(ctx.run,plan,'首夜开盘前写下')
      if (error) return reject(error,'bedtime-sign')
      save()
      root.replaceChildren(overnightLab(1)(state,save,ctx))
      const next=root.querySelector('button:not([disabled]),select')
      if (next instanceof HTMLElement) next.focus({preventScroll:true})
    },true))
    return {items,judgment,result:'签下的是原来的打算。要不要交单，下一步再确认。'}
  },()=>ctx.run.versions.length>0,{locked:true}))
  return root
}
