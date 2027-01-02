import {el} from './dom.js'
import {action,experiment,unanswered} from './experiment.js'
import {selectOne} from './chart-tools.js'
import {graduationSheet} from './graduation-visuals.js'
import {numericInput} from './widgets.js'
import {readAmount} from './tasks.js'
import {money} from './numbers.js'
import {overnightGaps} from './overnight.js'
import {amountLot,names,orderText,planOf,signPlan,localReviewDay} from './overnight-math.js'
import {overnightFraction} from './overnight-visuals.js'
import {overnightLab} from './night-art.js'

const deadlines=['明年六月之后','下个月需要一部分','近期都要用','短期没有这笔支出']
const brief=['这家公司做设备维修，原来的合同年底到期。','这家公司卖文具，门店从 6 家开到了 7 家。','这家公司做冷藏运输，运单数量和原来一样。',
  '这个模拟基金的价格会随着许多公司的股票价格变化。','把现金留在这个账户里，不会有利息。']
const details=['一位大客户贡献一半收入。','门店的租金上涨。','燃油开支上涨。','不同公司也可能一起跌。','还不知道卖掉股票的钱什么时候能用，可以先不下单。']
const bases=[['等今年的维修合同续约','先查这个大客户是否还会续约'],['门店从六家变七家','等确认新店能不能覆盖更高租金'],
  ['运单数量还没变','等查清燃油开支增加多少'],['跟着许多家公司走','愿意承受一篮子股票一起下跌'],
  ['还没看懂钱怎么交清，先放现金','钱近期可能要用，先不交单']]
const basisLabels={
  '等确认新店能不能覆盖更高租金':'先看新开的店赚的钱够不够付更高的租金',
  '跟着许多家公司走':'基金跟着许多家公司的股票价格变化',
  '愿意承受一篮子股票一起下跌':'我能接受基金里的许多股票一起跌',
  '还没看懂钱怎么交清，先放现金':'还不清楚卖款什么时候能用，我先留着现金',
  '钱近期可能要用，先不交单':'近期可能要用钱，我先不下单'
}
const exitStock=['如果合同不续约，或者到了计划里约定要卖的时候，就试着卖。没卖掉，下一晚再查。','如果当初买入的理由有了变化，就重新判断要不要卖。没卖掉，下一晚再查。']
const exitCash={
  '到复查日仍看不懂，就继续等。':'到了计划里写的日期，如果还没看懂，我就继续等。',
  '钱还有近期用途，就继续停。':'如果这笔钱近期还要用，我就继续等。'
}
const usd=n=>money(n,Number.isInteger(n)?0:2)+' 美元'
const info=(label,value)=>({label,value})

function budgetOver(budget,loss) {
  return Math.max(0,budget*100+100-Math.round(readAmount(loss)*100))/100
}

function budgetResult(raw,loss) {
  const budget=readAmount(raw)
  if (!Number.isSafeInteger(budget)||budget<=0||!Number.isSafeInteger(budget*100+100)) {
    return '买股票的钱请填正整数美元。'
  }
  const over=budgetOver(budget,loss)
  return '把手续费也加上，最多要花 '+usd(budget+1)+'。'+(over?'比能承受的损失多了 '+usd(over)+'。':'')+'醒来再看实际买到了几股。'
}

/** @type {import('./overnight-math.js').NightLab} */
export function bedtimeLab(state,save,ctx) {
  if (ctx.run.versions.length) return overnightLab(1)(state,save,ctx)
  const root=el('div','bedtime-lab')
  const lessonState=/** @type {import('./experiment.js').Experiment & {bedtime?:import('./experiment.js').Experiment}} */ (state)
  const paperState=lessonState.bedtime??={}
  paperState.choiceOnly=lessonState.choiceOnly
  const previousDeadline=ctx.prior?.lines[0]?.trim()??''
  const previousAmount=ctx.prior?.market==='U'?ctx.prior.lines[1]?.match(/([\d,.]+)\s*美元\s*$/)?.[1]:undefined
  const sameCurrency=previousAmount?readAmount(previousAmount):NaN
  const uses=[...new Set(['',...deadlines,previousDeadline])]
  const initial={step:0,trial:'10',calculated:/** @type {number|null} */ (null),deadline:'',loss:'',item:0,
    seen:/** @type {number[]} */ ([]),basis:'',entry:true,budget:'80',firstPriceCap:'40',firstReview:localReviewDay(),exit:'',error:'',where:''}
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
          return reject('请填 0 或更大的美元金额，最多两位小数。',name)
        }
        return use(number,input.value)
      }
      return form
    }

    if (step===0) {
      const value=s.calculated==null?null:amountLot(s.calculated,40)
      const items=/** @type {HTMLElement[]} */ ([graduationSheet({title:'试试不满一股怎么买',note:'这里用每股 40 美元试算。十晚账户的钱不会动。'}),
        overnightFraction({budget:s.calculated??undefined,shares:value?.shares,spent:value?.amount,left:value?.left}),
        enter('trial','试填要花多少美元买股票','bedtime-trial','算这笔钱能买几股',(number,raw)=>{
          if (!Number.isSafeInteger(number)||number<=0) return reject('请用正整数美元来试算。','bedtime-trial')
          return ok({trial:raw,calculated:number})
        })])
      if (value) items.push(action('bedtime-next','开始写第一晚的计划',()=>ok({step:1},'这笔钱哪天要用'),true))
      return {items,judgment,result:value?'股数往下取到 0.01 股，没花的钱还留在账户里。你可以试 1、7、10 或 40 美元。':
        '先算这笔钱能买几股。下单以后得等醒来才知道实际成交价。'}
    }

    if (step===1) {
      const items=/** @type {HTMLElement[]} */ ([graduationSheet({title:'先写什么时候要用这笔钱',fields:previousDeadline?
        [info('上次写的用钱日期',previousDeadline)]:[]}),selectOne('这笔钱哪天要用',uses,s.deadline,deadline=>ok({deadline}),
        text=>text||'选什么时候要用钱')])
      if (previousDeadline) items.push(action('bedtime-reuse-date','用上次写的日期',()=>ok({deadline:previousDeadline})))
      items.push(action('bedtime-next','保存什么时候要用钱',()=>s.deadline?ok({step:2},'bedtime-loss'):
        reject('先选这笔钱哪天要用。','这笔钱哪天要用'),true))
      return {items,judgment,result:'先写这笔钱什么时候要用。'}
    }

    if (step===2) {
      const items=/** @type {HTMLElement[]} */ ([graduationSheet({title:'写最多能亏掉多少钱'}),
        enter('loss','这笔钱全没了，最多能受得了多少？','bedtime-loss','保存最多能亏的美元金额',(_,raw)=>ok({loss:raw,step:3},'选择要看的公司或账户')),
        action('bedtime-zero','填最多亏 0 美元',()=>ok({loss:'0'},'bedtime-loss'))])
      if (Number.isFinite(sameCurrency)&&sameCurrency>=0) items.push(action('bedtime-reuse-loss','用上次填的 '+usd(sameCurrency),
        ()=>ok({loss:String(sameCurrency)},'bedtime-loss')))
      return {items,judgment,result:ctx.prior?.market==='A'?'用钱的日期可以和以前一样。这个账户用美元，请重新填最多能亏多少，也可以填零。':
        '可以试填 90 美元，也可以填零。这是最多能亏的钱，接下来才写怎么买。'}
    }

    if (step===3) {
      const items=/** @type {HTMLElement[]} */ ([graduationSheet({title:'选择想买的公司，再写为什么',fields:[info(names[item],brief[item])]}),
        selectOne('选择要看的公司或账户',[0,1,2,3,4],item,item=>ok({item,basis:''}),i=>names[i])])
      if (!s.seen.includes(item)) items.push(action('bedtime-info','打开这家公司的模拟资料',()=>ok({seen:[...s.seen,item]},'为什么这样选'),true))
      else {
        items.push(el('p','note',details[item]),selectOne('为什么这样选',['',...bases[item]],s.basis,basis=>ok({basis}),
          phrase=>basisLabels[phrase]??(phrase||'选你为什么想这样做')))
        if (s.basis) items.push(action('bedtime-next','保存选择的公司和理由',()=>ok({step:4,entry:item!==4},'选择第一晚准备怎么做'),true))
      }
      return {items,judgment,result:item===4?'如果你只留现金，也写一句为什么。':'看这份模拟资料，选当时能查到的一条理由。'}
    }

    if (step===4) {
      const items=/** @type {HTMLElement[]} */ ([graduationSheet({title:'写第一晚打算花多少钱'}),
        selectOne('选择第一晚准备怎么做',item===4?[false]:[true,false],s.entry,entry=>ok({entry}),
          value=>value?'第一天开盘时按金额买':'今晚先不下单')])
      if (s.entry) items.push(enter('budget','计划花多少钱买股？手续费另算。','bedtime-budget','保存这笔买股票的计划',(number,raw)=>{
        if (!Number.isSafeInteger(number)||number<=0||!Number.isSafeInteger(number*100+100)) return reject('请把买股金额写成正整数美元。','bedtime-budget')
        return ok({budget:raw,step:5},'什么时候卖或停下来？')
      }))
      else items.push(action('bedtime-next','保存今晚先不下单的决定',()=>ok({step:5},'什么时候卖或停下来？'),true))
      return {items,judgment,result:s.entry?budgetResult(s.budget,s.loss):'这一步只保存计划。下一步才决定要不要下单。'}
    }

    const draft=planOf(ctx.run)
    /** @type {import('./overnight-math.js').Order} */
    const entry=s.entry?{kind:'amount',item,budget:readAmount(s.budget)}:{kind:'wait'}
    const over=entry.kind==='amount'?budgetOver(entry.budget,s.loss):0
    const items=/** @type {HTMLElement[]} */ ([graduationSheet({title:'写在什么条件下卖，以及哪天回来再看',fields:[
      info('刚才写下的买法',orderText(entry)),...(over?[info('加上手续费准备花多少钱',usd(entry.budget+1)),info('比最多能亏的钱多多少',usd(over))]:[])]}),
      selectOne('什么时候卖或停下来？',['',...(s.entry?exitStock:Object.keys(exitCash))],s.exit,exit=>ok({exit}),phrase=>exitCash[phrase]??(phrase||'选什么时候卖或停下来'))])
    const cap=numericInput('最高愿意出多少钱买一股？','美元','bedtime-first-cap').node
    const capInput=cap.querySelector('input')
    const day=el('input','widget-text-input')
    day.type='date'
    day.setAttribute('aria-label','哪一天再看第一晚的计划？')
    day.dataset.focus='bedtime-first-review'
    day.value=s.firstReview??localReviewDay()
    capInput.value=s.firstPriceCap??'40'
    capInput.dataset.focus='bedtime-first-cap'
    for (const [input,key] of /** @type {const} */ ([[capInput,'firstPriceCap'],[day,'firstReview']])) {
      input.oninput=()=>{
        paperState.sample={...s,...paperState.sample,[key]:input.value}
        save()
      }
    }
    const calendar=el('label','note','哪一天再看第一晚的计划？')
    calendar.append(day)
    if (s.entry) items.push(cap,el('p','note','这里把每股上限写进计划。下单时如果想限制买价，要选限价买。'))
    items.push(calendar)
    items.push(action('bedtime-sign','保存这些想法，去写第一晚的单子',()=>{
      if (!s.exit) return reject('请先选在什么情况下卖或停下来。','什么时候卖或停下来？')
      const firstPriceCap=s.entry?readAmount(capInput.value):undefined
      if (s.entry&&(!Number.isFinite(firstPriceCap)||firstPriceCap<=0))
        return reject('最高买价还没填好，请填一个大于零的美元金额。','bedtime-first-cap')
      if (!day.value||day.value<localReviewDay())
        return reject('请选今天或以后的日期。','bedtime-first-review')
      const plan={...draft,firstPriceCap,firstReview:day.value,deadline:s.deadline,tolerance:readAmount(s.loss),item,
        basis:basisLabels[s.basis]??s.basis,entry,exit:exitCash[s.exit]??s.exit,
        report:item===0&&s.entry?draft.report:/** @type {const} */ ({kind:'wait'})}
      const error=signPlan(ctx.run,plan,'在第一晚开盘前写下的计划')
      if (error) return reject(error,'bedtime-sign')
      save()
      root.replaceChildren(overnightLab(1)(state,save,ctx))
      const next=root.querySelector('button:not([disabled]),select')
      if (next instanceof HTMLElement) next.focus({preventScroll:true})
    },true))
    return {items,judgment,result:'这些是你先写下的打算。下一步再确认要不要下单。'}
  },()=>ctx.run.versions.length>0,{locked:true}))
  return root
}
