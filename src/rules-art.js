import {money,whole} from './numbers.js'
import {action,experiment,judged,row,switches,unanswered} from './experiment.js'
import {selectOne} from './chart-tools.js'
import {numericInput} from './widgets.js'
import {readAmount} from './tasks.js'
import {ruleOrder,dayTerms} from './rules-math.js'
import {rulesSheet,rulesCandles} from './rules-visuals.js'
import {rulesGaps} from './rules.js'
import {rulesRunLab} from './rules-run-art.js'

/** @typedef {{close:boolean,budget:number}} Order */
/** @typedef {import('./experiment.js').Experiment & {order?:Order}} OrderState */
/** @typedef {'now'|'later'|'vague'} Trigger */
/** @typedef {'skip'|'repeat'} Unfilled */

const priceText=n=>money(n,2)+' 元'
const yuan=n=>whole(n)+' 元'
const exitName=close=>close?'第二天收盘卖':'第二天开盘卖'
const triggerLabels={now:'上午 10 点，刚成交的那一笔是涨停价才下单',later:'等今天收盘确认涨停，再在今天 10 点下单',vague:'越早越好'}
const unfilledLabels={skip:'当天没买到就算了',repeat:'没买到就再下一张单'}
const slots=[['trigger'],['price','shares'],['unfilled'],['close'],['budget']]
const inputNames={price:['限价','元'],shares:['买入股数','股'],budget:['最多能花的钱','元']}
const cash=5000
const cap=11

/** 交出的单跟着同一份可回退的草稿走。旧档可能只有 order，或 order 的卖点已经被撤销。
 * @param {OrderState} [state] @returns {Order|undefined} */
export function activeRuleOrder(state) {
  const draft=state?.sample
  if (draft?.step==null) return state?.order
  if (draft.step!==5||typeof draft.close!=='boolean') return undefined
  const budget=readAmount(String(draft.budget))
  return Number.isInteger(budget)&&budget>=0&&budget<=cash?{close:draft.close,budget}:undefined
}

/** @param {OrderState} state @param {()=>void} save */
function draftOrder(state,save) {
  const initial={step:0,trigger:/** @type {Trigger|null} */ (null),price:'',shares:'',
    unfilled:/** @type {Unfilled|null} */ (null),close:/** @type {boolean|null} */ (null),budget:'',latest:cap,checked:false}
  if (state.order&&state.sample?.step==null) {
    state.sample={...initial,step:5,trigger:'now',price:'11',shares:'100',unfilled:'skip',
      close:state.order.close,budget:String(state.order.budget)}
  }
  function saveOrder() {
    const order=activeRuleOrder(state)
    if (order) state.order=order
    else delete state.order
    save()
  }
  return experiment(state,saveOrder,initial,rulesGaps[1],(s,change)=>{
    /** @param {typeof initial} draft */
    function check(draft) {
      const number=text=>text.trim()?readAmount(text):null
      return ruleOrder({...draft,price:number(draft.price),shares:number(draft.shares),budget:number(draft.budget)})
    }
    const outcome=check(s)
    const step=s.step
    const fields=/** @type {{label:string,value?:string,state?:'missing'|'active'|'checked'}[]} */ ([])
    const edit=patch=>change({...patch,checked:false})
    const back=action('order-back','回去改上一项',()=>edit({step:step-1}))
    const firstField=target=>['什么时候把单子交上去0','price','今天没买到怎么办0','第二天何时卖0','budget'][target]
    const controlKey=field=>({trigger:'什么时候把单子交上去0',unfilled:'今天没买到怎么办0',close:'第二天何时卖0'})[field]??field
    const submit=()=>{
      const draft={...s,...state.sample}
      const result=check(draft)
      const failed=slots.findIndex(fields=>fields.includes(result.field))
      const budget=readAmount(draft.budget)
      const validBudget=Number.isInteger(budget)&&budget>=0&&budget<=cash
      if (failed>=0&&failed<=step&&!(result.field==='budget'&&validBudget)) {
        change.answer({step:failed,checked:true},controlKey(result.field))
      } else if (step===4) {
        change.answer({step:5,checked:true},'order-latest'+(draft.latest===cap?1:0))
      } else {
        change({step:step+1,checked:false},firstField(step+1))
      }
    }
    const items=/** @type {HTMLElement[]} */ ([])
    let line='只下这一次单。先不算买卖的费用。'
    if (step===0) {
      fields.push({label:'什么时候下单',state:s.trigger==null?'missing':'active',value:s.trigger==null?undefined:triggerLabels[s.trigger]})
      items.push(switches('什么时候把单子交上去',/** @type {Trigger[]} */ (['now','later','vague']),s.trigger,trigger=>edit({trigger}),i=>triggerLabels[i]))
      line='现金 '+yuan(cash)+'，昨天收在 10 元。先告诉同桌，几点看、看哪笔成交再下单。'
    } else if (step===1||step===4) {
      for (const key of step===1?['price','shares']:['budget']) {
        const [label,unit]=inputNames[key]
        const {node,input}=numericInput(label,unit,key)
        input.value=s[key]
        input.dataset.focus=key
        if (key==='price'||key==='shares') input.placeholder=key==='price'?'11':'100'
        input.oninput=()=>{
          state.sample={...s,...state.sample,[key]:input.value,checked:false}
          saveOrder()
        }
        items.push(node)
      }
      if (step===1) {
        fields.push({label:'下单的时间和条件',value:'10:00 · 最新成交在涨停价',state:'checked'})
        line='每股最多出 11 元，买一手。一手是 100 股。'
      } else {
        fields.push({label:'你准备什么时候卖',value:exitName(s.close),state:'checked'})
        line='想想这笔钱要是全亏了，你最多能承受多少。填 0 到 5,000 之间的整数，再交给同桌。'
      }
    } else if (step===2) {
      fields.push({label:'买入委托',value:priceText(cap)+' · 100 股',state:'checked'},
        {label:'当天没买到',state:s.unfilled==null?'missing':'active',value:s.unfilled==null?undefined:unfilledLabels[s.unfilled]})
      items.push(switches('今天没买到怎么办',/** @type {Unfilled[]} */ (['skip','repeat']),s.unfilled,unfilled=>edit({unfilled}),i=>unfilledLabels[i]))
    } else if (step===3) {
      fields.push({label:'当天没买到',value:unfilledLabels.skip,state:'checked'},
        {label:'如果买到了',state:s.close==null?'missing':'active',value:s.close==null?undefined:exitName(s.close)})
      items.push(switches('第二天何时卖',[false,true],s.close,close=>edit({close}),exitName))
      line='提前挂好卖单，参加你选的那一次集合竞价。要是没卖掉，就记下股票还在手里。'
    } else {
      const budget=readAmount(s.budget)
      const target=!s.close
      fields.push({label:'什么时候卖',value:exitName(s.close),state:'checked'})
      items.push(switches('上午 10 点最近一笔成交价',[10.99,cap],s.latest,latest=>change.answer({latest,checked:true}),priceText),
        action('order-exit','改为'+exitName(target),()=>change({close:target})),
        action('order-edit','改一改最多能花多少钱',()=>edit({step:4})))
      const result=outcome.ok?'你排在涨停价那一队的最后面，还没有买到。':
        outcome.field==='latest'?'还没有下单。上午 10 点最近一笔成交价还没到 11 元。':'这笔单子没交上去。买 100 股要 '+yuan(outcome.required)+'，还差 '+yuan(outcome.short)+'。'
      return {items:[rulesSheet({time:'10:00',quote:s.latest,limit:cap,fields,budget,need:outcome.required}),...items],
        formula:'股款＝11 元 × 100 股＝'+yuan(outcome.required)+'。',result,
        judgment:s.checked?judged(outcome.ok,'几个条件都到了，单子已经交上去。',outcome.field==='latest'?'只看上午 10 点当时的成交价。':'你定的钱不够买 100 股。'):undefined}
    }
    const nav=action('order-next',step===4?'交给同桌':'下一行',submit,true)
    items.push(step?row(back,nav):nav)
    const problem=s.checked&&slots[step].includes(outcome.field)
    const entry=s[outcome.field]
    const blank=entry==null||entry===''
    return {items:[rulesSheet({limit:cap,fields}),...items],result:problem?outcome.reason:line,
      judgment:!problem?undefined:blank?unanswered('这一项还没填。',controlKey(outcome.field)):
        judged(false,'','这一项还得改一改。',controlKey(outcome.field))}
  },s=>s.step===5)
}

const paths=['D','Y']
const dFinishes=['H','F','tie']
const yFinishes=['up','down']
const finishNames={H:'第 4 天收在 12.30 元',F:'第 4 天收在 11.90 元',tie:'第 4 天正好收在 12.10 元',
  up:'第 4 天收在 12.60 元',down:'第 4 天收在 11.60 元'}

/** @type {import('./story.js').Lab} */
function termCheck(state,save) {
  const initial={step:0,third:paths[0],fourth:dFinishes[0],test:0,answer:/** @type {boolean|null} */ (null),
    thirdClose:/** @type {number|null} */ (null),relay:false,done:false}
  return experiment(state,save,initial,rulesGaps[2],(s,change)=>{
    const {step,third,fourth,test,answer,relay}=s
    const info=dayTerms(third,fourth,step,s.thirdClose)
    const bars=info.bars
    const soft=third==='Y'
    const move=(patch,focus)=>change({answer:null,...patch},focus)
    const openNext=(label,next,target='rules-uncover')=>action('rules-uncover',label,()=>move({step:next},target),true)
    const switchThird=action('switch-third',soft?'换回收盘价比开盘价低的情况':'开盘价低，收盘时却涨上来了',()=>
      move({third:soft?'D':'Y',fourth:soft?'H':'up',thirdClose:null,step:3,test:0,relay:false},'核对这一项0'))
    if (step<3) return {items:[rulesCandles({bars}),openNext('看第 '+(step+1)+' 天',step+1,step===2?'核对这一项0':'rules-uncover')],
      result:step===0?'昨天收在 10 元。从这儿开始，每天收盘后看一根新的日线。':step===1?'第一天收在涨停价。':'连着两天收在涨停价。'}
    const thirdOption=soft?null:selectOne('只换第 3 天收盘',[11.80,12.25],s.thirdClose??11.80,
      close=>move({thirdClose:close,step:3,test:0,relay:false},'只换第 3 天收盘'),
      close=>close===11.80?'换回原来的收盘价 11.80 元':'把收盘价改成 12.25 元')
    if (step===4) return {items:[rulesCandles({bars,intraday:{label:'第 4 天盘中',price:12.40}}),
      openNext('看第 4 天收盘',5,'核对这一项0'),switchThird,...(thirdOption?[thirdOption]:[])],result:'第 4 天，股价一度到了 12.40 元。还要等收盘，才能判断今天的实体有没有盖住上一根，收盘价有没有超过之前的最高收盘价。'}

    const date=step===3?3:4
    const bar=bars[date-1]
    const previous=bars[2]
    const earlierHigh=Math.max(bars[0].close,bars[1].close)
    const fourthLabel=soft?'换第 4 天走法':'只换第 4 天收盘'
    const options=step===5?selectOne(fourthLabel,soft?yFinishes:dFinishes,fourth,
      fourth=>move({fourth,test:soft?0:2,relay:false},fourthLabel),i=>finishNames[i]):null
    if (relay) {
      const yes=answer===true
      return {items:[rulesCandles({bars,selected:date-1,checks:[{label:'后来有人买到了吗',value:'没看到成交记录'}]}),
        switches('核对这一项',[true,false],answer,answer=>change.answer({answer}),choice=>choice?'看图就知道是谁买的':'还要查后来有没有买入的成交记录'),
        action('relay-back','回到收盘判断',()=>move({relay:false},'rules-relay'))],
        result:'股价先涨了一段，后来又有人接着买，叫接力。只看日线，看不出是谁买的。',
        judgment:answer==null?undefined:judged(!yes,'还有一件事要查。后来有人买到股票吗？','只看价格，认不出是谁买的。选「还要查后来有没有买入的成交记录」。','核对这一项'+(yes?0:1))}
    }
    const relayButton=action('rules-relay','接力要查什么',()=>move({relay:true},'核对这一项0'))
    if (step===5&&soft) return {items:[rulesCandles({bars,selected:3}),options,switchThird,relayButton],
      result:'第 4 天收在 '+priceText(bar.close)+'。第 3 天没有收在涨停价。那一天就已经断板了。'}

    const kind=step===3?test:test===3||!info.firstDown?3:2
    const expected=[!info.broken,info.firstDown,info.covered,info.started][kind]
    const questions=['第 3 天收在涨停价了吗？','第 3 天收盘低于开盘吗？','第 4 天收盘后，阳线的实体有没有把前一根的实体全部盖住？','第 4 天收盘高过前两天的最高收盘价吗？']
    const labels=[['收在涨停价','没收在涨停价'],['收盘低于开盘','收盘不低于开盘'],['盖全了','没有盖全'],['超过了之前的最高收盘价','没有超过之前的最高收盘价']]
    const correct=answer!=null&&answer===expected
    const correctNotes=[
      '第 3 天没有收在 '+priceText(info.cap)+' 的涨停价。连续收涨停中断，叫断板。',
      info.firstDown?'第 3 天第一次收盘低于开盘，这根叫首阴。同一天也断板。':
        '第 3 天收盘没有低过开盘。只有断板，没有首阴。',
      info.covered?'第 4 天盖全了上一根实体，这里叫反包。':'第 4 天没盖全，收盘还差 '+priceText(info.short)+'。',
      info.started?'第 4 天的收盘价高过了 12.10 元。中间歇了一天，收盘价第一次超过之前的最高收盘价，这里叫二次启动。':
        '第 4 天'+(bar.close===earlierHigh?'正好收在 12.10 元，相等不算。':'收盘没到 12.10 元。')
    ]
    const lines=[{label:'收盘',value:priceText(bar.close),active:true}]
    if (kind===3) lines.push({label:'前两天最高收盘',value:priceText(earlierHigh),active:false})
    if (step===3&&!soft&&s.thirdClose===12.25) lines.push({label:'第 3 天原收盘',value:priceText(11.80),active:false})
    const items=/** @type {HTMLElement[]} */ ([rulesCandles({bars,selected:date-1,checks:lines,
      top:kind===0?info.cap:undefined,open:kind===1?bar.open:undefined,
      body:kind===2?{low:previous.close,high:previous.open}:undefined}),
      switches('核对这一项',[true,false],answer,answer=>change.answer({answer,done:s.done||kind===3&&answer===expected}),
        choice=>labels[kind][choice?0:1])])
    if (options) items.push(options)
    else if (thirdOption) items.push(thirdOption)
    items.push(switchThird)
    if (correct) {
      if (kind===0) items.push(action('next-term','再查第 3 天开盘和收盘',()=>move({test:1},'核对这一项0'),true))
      if (kind===1) items.push(openNext(soft?'看第 4 天收盘':'先看第 4 天盘中',soft?5:4))
      if (kind===2) items.push(action('next-term','再看收盘价有没有超过之前的最高收盘价',()=>move({test:3},'核对这一项0'),true))
      if (kind===3) items.push(relayButton)
    }
    return {items,result:correct?correctNotes[kind]:questions[kind],
      judgment:answer==null?undefined:judged(correct,'判断对了。',
        ['再比一下第 3 天的收盘价和涨停价，看是不是一样高。','拿同一天的开盘和收盘比。','只盖住一头还不够。再看看开盘价和收盘价这两头是不是都盖住了。','再把今天的收盘价和前两天最高的收盘价比一比。正好相等不算超过。'][kind],
        '核对这一项'+(answer?0:1))}
  },s=>s.done)
}

/** @satisfies {Record<number,import('./story.js').Lab>} */
export const rulesLab={1:draftOrder,2:termCheck,...rulesRunLab}
