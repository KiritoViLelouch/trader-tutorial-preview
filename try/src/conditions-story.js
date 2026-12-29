import {amount,choice} from './tasks.js'
import {whole,money} from './numbers.js'
import {conditionCase} from './conditions-math.js'
import {conditionsChart,conditionsCompare,conditionsRule} from './conditions-visuals.js'

const entryPlans=['连着两次收高，明早买一手','先等到看完','明晚收盘后再决定明早买']
const lines=['收盘低于 30 元','收盘低于 31 元']
const actions=['第 5 天开盘卖','留到第 6 天收盘']
const judgments=['多','少','一样']
const help={id:'A32',part:3,label:'回看认错时点'}
const yuan=n=>whole(n)+' 元'
const compare=cash=>({label:'末款',value:yuan(cash)})

/** 先判断执行与否，再跟现金比。偏离也是有效回单，过关要另外核对守约的两条路。
 * @type {import('./story-end.js').StoryModel} */
export const conditionsStory={
  title:'昨天那句话，今天还作数吗？',steps:4,variants:['甲组','乙组'],chooseAtStart:true,
  frame(group,path,initial,originals={}) {
    const log=[]
    const [entry,limit,decision]=path
    const {bars,line,entered,trigger,adhered,sale,diff,cash}=conditionCase(group,entry,limit,decision)
    if(!path.length) return {log,story:'模拟数据。现金 3,500 元，没有股。前三天收在 29、30、31 元。每笔成交扣 5 元。',
      figure:()=>conditionsChart({days:bars.slice(0,3)}),prompt:'现在为第 4 天开盘做决定。',choices:entryPlans,
      gate:{correct:0,also:[1],message:'明晚还没到，不能拿那时的消息补买明早的股票。没有买单，现金还是 3,500 元。',help},
      highlight:'甲、乙各按约定走一回，再找出一次没照做却多赚的例子。'}
    log.push(entryPlans[entry]+'。')
    if(path.length===1) return {log,story:entered?'明早按开盘价买 100 股。只查第 4 天收盘，认错就第 5 天开盘卖，否则第 6 天收盘卖。':
      '不下单，3,500 元留着。也写下假如买了，要在什么情况下认错。',
      prompt:'第 4 天收在哪里就认错？',choices:lines}
    const plan=entryPlans[entry]+'。第 4 天'+lines[limit]+'就认错。'
    const pin={key:'conditions'+group,line:plan}
    const again=originals[pin.key]&&originals[pin.key]!==plan?'重试。':''
    log.push(lines[limit]+'就认错。')
    if(path.length===2) return {log,pin,story:again+(entered?'开盘 31 元，买 100 股，扣 5 元，余 395 元。':'没买入。')+'第 4 天收在 '+bars[3].close+' 元。',
      figure:()=>conditionsChart({days:bars.slice(0,4),thresholds:[{price:line,label:'认错线'}],original:plan}),
      prompt:'现在实际怎么做？',choices:entered?actions:['第 5 天开盘卖','留现金到第 6 天'],
      gate:entered?undefined:{correct:1,message:'你没买过。可卖 0 股，这张卖单没有发出，也不扣费。',help}}
    const actual=entered?actions[decision]:'一直留现金'
    const required=entered?actions[trigger?0:1]:'不报单'
    const status=adhered?'照做':'偏离了原约定'
    const after=entered?actual+'，按 '+yuan(sale)+'卖出。':'一直留现金。'
    log.push(after+status+'。')
    const answer=diff>0?0:diff<0?1:2
    const summary='末款 '+yuan(cash)+'，比一直留现金 '+money(diff,0,true)+' 元。'
    if (path.length===3) return {log,pin,story:again+after,figure:()=>conditionsRule({original:plan,readings:[
      {label:'照约定应当',value:required},{label:'实际',value:actual},{label:'核对',value:status}]}),
      prompt:'跟一直留 3,500 元比，扣费以后呢？',choices:judgments,
      gate:{correct:answer,message:summary,help}}
    log.push(summary)
    const checks=[
      amount('这次实际剩下的钱','元',cash,'原款加上买卖价差乘 100，再扣每次 5 元。没动就不扣。填整元。',summary),
      choice('哪一种说法对？',['我按约定做了','我偏离了原约定'],adhered?0:1,'原本该'+required+'，实际是'+actual+'。')
    ]
    if (!group) checks.push(choice('甲组若已买，约定收低于 31 元就认错，实际收 30 元。哪条路偏离却多赚？',
      ['开盘 29 元卖','留到 32 元卖'],1,'本该第 5 天开盘卖，剩 3,290 元。拖到第 6 天收盘卖，碰巧剩 3,590 元。'))
    checks.push(choice('为什么仍要留下原来的决定？',['结果好就改掉原话','才能核对当时知道什么、做了什么'],1,'抹去原话，就分不清是执行了计划还是碰巧多赚。'))
    return {log,pin,choices:[],story:again+after+status+'。',prompt:'按实际动作记账，按事前的约定检查。',
      figure:()=>conditionsCompare({left:{label:'这次的决定',rows:[compare(cash)]},right:{label:'一直留现金',rows:[compare(3500)]},delta:diff}),
      checks,help:[help],findings:[summary,'当时应当'+required+'，实际是'+actual+'。'],
      passedText:adhered?'这组按约定走完。两组都要照做一次。':'这条记为偏离，保留回单。再按原条件走一遍。'}
  }
}
