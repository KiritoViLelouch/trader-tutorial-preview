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
const triggerLabels={now:'十点最新成交在涨停价才报',later:'等今天收涨停再十点报',vague:'越早越好'}
const unfilledLabels={skip:'当天没买到就算了',repeat:'没成就再报一张'}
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
    const back=action('order-back','回上一行',()=>edit({step:step-1}))
    const firstField=target=>['何时发单0','price','未成怎么处理0','第二天何时卖0','budget'][target]
    const controlKey=field=>({trigger:'何时发单0',unfilled:'未成怎么处理0',close:'第二天何时卖0'})[field]??field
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
    let line='只试一次。买卖费用先忽略。'
    if (step===0) {
      fields.push({label:'什么时候报',state:s.trigger==null?'missing':'active',value:s.trigger==null?undefined:triggerLabels[s.trigger]})
      items.push(switches('何时发单',/** @type {Trigger[]} */ (['now','later','vague']),s.trigger,trigger=>edit({trigger}),i=>triggerLabels[i]))
      line='现金 '+yuan(cash)+'，昨收 10 元。先写同桌几点看哪笔成交。'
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
        fields.push({label:'报单时点',value:'10:00 · 最新成交在涨停价',state:'checked'})
        line='按 11 元限价报一手。一手是 100 股。'
      } else {
        fields.push({label:'你的退出时间',value:exitName(s.close),state:'checked'})
        line='最多能花的钱也是这笔可能亏掉的钱。填 0 到 5,000 的整数，再交给同桌。'
      }
    } else if (step===2) {
      fields.push({label:'买入委托',value:priceText(cap)+' · 100 股',state:'checked'},
        {label:'当天没买到',state:s.unfilled==null?'missing':'active',value:s.unfilled==null?undefined:unfilledLabels[s.unfilled]})
      items.push(switches('未成怎么处理',/** @type {Unfilled[]} */ (['skip','repeat']),s.unfilled,unfilled=>edit({unfilled}),i=>unfilledLabels[i]))
    } else if (step===3) {
      fields.push({label:'当天没买到',value:unfilledLabels.skip,state:'checked'},
        {label:'如果买到了',state:s.close==null?'missing':'active',value:s.close==null?undefined:exitName(s.close)})
      items.push(switches('第二天何时卖',[false,true],s.close,close=>edit({close}),exitName))
      line='提前参加选定时点的集合竞价。卖出没成交就记待卖。'
    } else {
      const budget=readAmount(s.budget)
      const target=!s.close
      fields.push({label:'退出时间',value:exitName(s.close),state:'checked'})
      items.push(switches('十点的最新一笔',[10.99,cap],s.latest,latest=>change.answer({latest,checked:true}),priceText),
        action('order-exit','改为'+exitName(target),()=>change({close:target})),
        action('order-edit','改最多能花的钱',()=>edit({step:4})))
      const result=outcome.ok?'已报／等回单。排在涨停价的买单队尾。':
        outcome.field==='latest'?'未报。十点最新成交还没到 11 元。':'未报。买 100 股要 '+yuan(outcome.required)+'，还差 '+yuan(outcome.short)+'。'
      return {items:[rulesSheet({time:'10:00',quote:s.latest,limit:cap,fields,budget,need:outcome.required}),...items],
        formula:'股款＝11 元 × 100 股＝'+yuan(outcome.required)+'。',result,
        judgment:s.checked?judged(outcome.ok,'条件齐备。',outcome.field==='latest'?'只看十点当时的成交。':'这笔钱不够付整张买单。'):undefined}
    }
    const nav=action('order-next',step===4?'交给同桌':'下一行',submit,true)
    items.push(step?row(back,nav):nav)
    const problem=s.checked&&slots[step].includes(outcome.field)
    const entry=s[outcome.field]
    const blank=entry==null||entry===''
    return {items:[rulesSheet({limit:cap,fields}),...items],result:problem?outcome.reason:line,
      judgment:!problem?undefined:blank?unanswered('这一格还空着。',controlKey(outcome.field)):
        judged(false,'','这一格还要改。',controlKey(outcome.field))}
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
    const switchThird=action('switch-third',soft?'换回收低于开盘':'低开却收高',()=>
      move({third:soft?'D':'Y',fourth:soft?'H':'up',thirdClose:null,step:3,test:0,relay:false},'核对这一项0'))
    if (step<3) return {items:[rulesCandles({bars}),openNext('揭第 '+(step+1)+' 天',step+1,step===2?'核对这一项0':'rules-uncover')],
      result:step===0?'从昨收 10 元开始。每天收盘后打开一根日线。':step===1?'第一天收在涨停价。':'连着两天收在涨停价。'}
    const thirdOption=soft?null:selectOne('只换第 3 天收盘',[11.80,12.25],s.thirdClose??11.80,
      close=>move({thirdClose:close,step:3,test:0,relay:false},'只换第 3 天收盘'),
      close=>close===11.80?'原收盘 11.80 元':'改收盘为 12.25 元')
    if (step===4) return {items:[rulesCandles({bars,intraday:{label:'第 4 天盘中',price:12.40}}),
      openNext('揭第 4 天收盘',5,'核对这一项0'),switchThird,...(thirdOption?[thirdOption]:[])],result:'第 4 天已到过 12.40 元。要等收盘，才能查是否盖全实体或收过旧高。'}

    const date=step===3?3:4
    const bar=bars[date-1]
    const previous=bars[2]
    const earlierHigh=Math.max(bars[0].close,bars[1].close)
    const fourthLabel=soft?'换第 4 天走法':'只换第 4 天收盘'
    const options=step===5?selectOne(fourthLabel,soft?yFinishes:dFinishes,fourth,
      fourth=>move({fourth,test:soft?0:2,relay:false},fourthLabel),i=>finishNames[i]):null
    if (relay) {
      const yes=answer===true
      return {items:[rulesCandles({bars,selected:date-1,checks:[{label:'后来有没有买单',value:'没有回单'}]}),
        switches('核对这一项',[true,false],answer,answer=>change.answer({answer}),choice=>choice?'图上能看出谁买':'还得看后来有没有买入回单'),
        action('relay-back','回到收盘判断',()=>move({relay:false},'rules-relay'))],
        result:'前面已经涨过，后来有人再买入，叫接力。只有日线，看不出谁买。',
        judgment:answer==null?undefined:judged(!yes,'还缺买入回单。','价格走法看不出谁买。','核对这一项'+(yes?0:1))}
    }
    const relayButton=action('rules-relay','接力要查什么',()=>move({relay:true},'核对这一项0'))
    if (step===5&&soft) return {items:[rulesCandles({bars,selected:3}),options,switchThird,relayButton],
      result:'第 4 天收在 '+priceText(bar.close)+'。第三天没有收涨停，断板已在第三天发生。'}

    const kind=step===3?test:test===3||!info.firstDown?3:2
    const expected=[!info.broken,info.firstDown,info.covered,info.started][kind]
    const questions=['第 3 天收在涨停价了吗？','第 3 天收盘低于开盘吗？','第 4 天收盘后，阳线实体盖全前一根了吗？','第 4 天收盘高过前两天的最高收盘价吗？']
    const labels=[['收在涨停价','没收在涨停价'],['收盘低于开盘','收盘不低于开盘'],['盖全了','没有盖全'],['收盘高过旧高','收盘没有高过旧高']]
    const correct=answer!=null&&answer===expected
    const correctNotes=[
      '第 3 天没有收在 '+priceText(info.cap)+' 的涨停价。连续收涨停中断，叫断板。',
      info.firstDown?'第 3 天第一次收盘低于开盘，这根叫首阴。同一天也断板。':
        '第 3 天收盘没有低过开盘。只有断板，没有首阴。',
      info.covered?'第 4 天盖全了上一根实体，这里叫反包。':'第 4 天没盖全，收盘还差 '+priceText(info.short)+'。',
      info.started?'第 4 天收过 12.10 元。课堂把歇一天后第一次收过这个旧高叫二次启动。':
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
      if (kind===1) items.push(openNext(soft?'揭第 4 天收盘':'先看第 4 天盘中',soft?5:4))
      if (kind===2) items.push(action('next-term','再查有没有收过旧高',()=>move({test:3},'核对这一项0'),true))
      if (kind===3) items.push(relayButton)
    }
    return {items,result:correct?correctNotes[kind]:questions[kind],
      judgment:answer==null?undefined:judged(correct,'判断对了。',
        ['比收盘和涨停价。','拿同一天的开盘和收盘比。','收盘和开盘两端都要盖住。','比两天的旧高与今天收盘。相等不算。'][kind],
        '核对这一项'+(answer?0:1))}
  },s=>s.done)
}

/** @satisfies {Record<number,import('./story.js').Lab>} */
export const rulesLab={1:draftOrder,2:termCheck,...rulesRunLab}
