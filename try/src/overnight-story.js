import {amount,choice} from './tasks.js'
import {overnightCase} from './overnight-math.js'
import {overnightChart,overnightSlip} from './overnight-visuals.js'
import {money} from './numbers.js'

const methods=['不发单','触发后照买价卖','触发后至少卖 26 美元']
const periods=['当天收盘止','再留一个常规日']
const exitChoices=['留着','第三天开盘卖清']
const usd=n=>money(n,0)+' 美元'
const help=(part,label)=>({id:'U12',part,label})
const field=(label,value)=>({label,value})

/** 不发单时直接跳到第二天醒来，不为一张不存在的委托选择期限。
 * @type {import('./story-end.js').StoryModel} */
export const overnightStory={
  title:'只能留一张过夜单',steps:3,chooseAtStart:true,variants:['甲组','乙组'],
  frame(group,path) {
    const [type]=path
    const log=[]
    if(!path.length) return {log,story:'两股已付清，现金 10 美元。每笔成交收 1 美元。只在常规盘，成交价到 27 美元或更低才触发。',
      figure:()=>overnightSlip({title:'第一晚 · 手上有两股',fields:[field('昨收','30 美元'),field('若设卖出底价','26 美元')]}),
      prompt:'睡前只能选一种。',choices:methods}
    log.push(methods[type]+'。')
    if(type&&path.length===1) return {log,story:'今晚还没有开始交易。常规盘以外的报价不会启动这张单。',
      figure:()=>overnightSlip({title:methods[type],fields:[field('触发价','27 美元'),field('卖出数量','2 股')]}),
      prompt:'这张单留多久？',choices:periods}
    const life=type?path[1]+1:1
    if(type) log.push(periods[life-1]+'。')
    const exit=path[type?2:1]
    const [first,next,end]=overnightCase(group,type,life,exit)
    const sold=next.receipt.filled
    const when=!type?'没有发单。':life===1?'首日没触发，已经过期。':sold?
      '第二天 '+next.receipt.triggerAt+' 触发，'+next.receipt.time+' 按 '+usd(next.receipt.price)+'卖掉两股。':
      '第二天触发后，没人出到 26 美元。收盘过期。'
    if(exit==null) return {log,count:type?3:2,story:'第一天三笔都是 30 美元。盘外 '+usd(first.tape.after)+'，不算常规盘成交。'+when,
      figure:()=>overnightChart({bars:[first.bar,next.bar],title:'第二天醒来 · 只画常规盘'}),
      prompt:'还剩 '+next.held+' 股，待收 '+usd(next.pending)+'。第三天怎么选？',choices:exitChoices}
    log.push(exitChoices[exit]+'。')
    const third=exit?(end.receipt.filled?'第三天开盘卖掉两股，收费 1 美元。':'手里已经没有股票，拒单，不收费。'):'第三天没有新单。'
    const snapshot='可用 '+usd(end.cash)+'，待收 '+usd(end.pending)+'，余股 '+end.held+' 股，净值 '+usd(end.value)+'。'
    const firstCheck=!type?0:life===1?1:2
    return {log,step:path.length,count:path.length,story:when+third+'起初现金 10 美元。净卖款下一个营业日盘前交收。',
      figure:()=>overnightSlip({title:'第三天收盘 · 每笔成交收 1 美元',fields:[
        field('昨晚待收',usd(next.pending)),field('今天开盘',usd(end.bar.open)),field('今天收盘',usd(end.bar.close))]}),
      choices:[],prompt:'只把实际成交的那笔记进账。',
      readings:{count:4,hint:'昨晚待收转入可用，今天卖成才有新待收。净值加上余股按收盘价估的钱。'},
      checks:[amount('可用','美元',end.cash,'原有现金加已交收的卖款。',snapshot),
        amount('待收','美元',end.pending,'只记今天按开盘价实际卖出的净款。',snapshot),
        amount('余股','股',end.held,'两股减去卖掉的股数。',third),
        amount('净值','美元',end.value,'可用加待收加余股数乘收盘价。',snapshot),
        choice('第一晚的退出单有效到哪天？',['没发单','只管第一天','第二天仍有效'],firstCheck,when)],
      help:[help(3,'回看交收'),help(3,'回看待收'),help(5,'回看成交'),help(6,'回看净值'),help(5,'回看期限')],
      findings:[snapshot,when+third],passedText:'这一组已核清。两组都要把待收、余股、有效期和收盘账对上。'}
  }
}
