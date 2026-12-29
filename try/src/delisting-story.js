import {amount,choice} from './tasks.js'
import {delistingCase} from './delisting-math.js'
import {delistingSlip} from './delisting-visuals.js'
import {money} from './numbers.js'

const usd=value=>money(value,Number.isInteger(value)?0:2)+' 美元'
const field=(label,value)=>({label,value})
const help=(part,label)=>({id:'U11',part,label})
const signals=['已触发普通条件','没触发']
const slip=(title,cash,shares)=>delistingSlip({title,fields:[field('现金',usd(cash)),field('持股',shares+' 股')]})
const receipt=(request,sale)=>!request?'没报卖单。':sale.reason?sale.reason+'没有成交，不收费。':
  '卖掉 '+sale.filled+' 股，扣费 '+usd(sale.fee)+'，到账 '+usd(sale.net)+'。'

/** 交易所和日期决定要查哪一栏，报价另给。没有成交的余股始终单列。
 * @type {import('./story-end.js').StoryModel} */
export const delistingStory={
  title:'三十天后，手里的股能换回多少钱？',steps:4,chooseAtStart:true,variants:['甲组','乙组'],
  frame(group,path) {
    const [buy,signal,early,late]=path
    const {nyse,account,first,after,bid,volume,last,cash,held}=delistingCase(group,buy,early,late)
    const market=nyse?'纽交所':'纳斯达克'
    const log=[]
    if(!path.length) return {log,story:'公司已在'+market+'挂牌。你有 100 美元，每笔实际成交另收 1 美元。',
      figure:()=>delistingSlip({title:'现在可以按这个价买入',fields:[field('每股','0.80 美元'),field('可买','100 股')]}),
      prompt:'今天怎么做？',choices:['留下现金','买 100 股']}
    log.push(buy?'买入 100 股，含费付了 81 美元。':'没有买入。')
    const ruling=nyse?'收盘成交价合计 29.42 美元，除以 30 不到 1 美元。':'最后买价正好 1 美元，连续低于 1 美元的天数回到 0 天。'
    if(path.length===1) return {log,story:market+'，最近 30 个营业日。前 29 天收盘买价和收盘成交价都是 0.98 美元，最后一天两栏都是 1 美元。',
      figure:()=>slip('这段时间没有新交易',account.cash,account.shares),
      prompt:'只看普通一美元条件，'+market+'这边呢？',choices:signals,
      gate:{correct:group,message:ruling,help:help(3,'回看两种计数')}}
    log.push(market+'，'+signals[signal]+'。')
    if(path.length===2) return {log,story:ruling+(nyse?'收到通知，股数没变。':'股票还在挂牌。'),
      figure:()=>delistingSlip({title:'今天可以卖的数量还得看持股',fields:[field('每股买价','1 美元'),field('买家愿接','100 股'),field('手里有',account.shares+' 股')]}),
      prompt:'实际成交收费 1 美元。',choices:['再等一等','现在卖']}
    const before=receipt(early,first)
    log.push(before)
    const quote=money(bid)+' 美元'
    if(path.length===3) return {log,story:before+(nyse?'后来公司未能按期恢复，正式退出原市场。券商支持场外交易。':'后来公司仍在挂牌。'),
      figure:()=>slip('下一笔报价来了',after.cash,after.shares),
      prompt:'新买家每股出 '+quote+'，能接 '+volume+' 股。成交收费 1 美元。',choices:['先留着','按可接数量卖']}
    const ending=receipt(late,last)
    log.push(ending)
    const result='现金 '+usd(cash)+'，余股 '+held+' 股。'
    const reason=late&&!last.filled?'手里已经没股，卖单没有成交。':late&&held?'买家只接了 '+volume+' 股。':
      late?'买家接下了全部余股。':'最后没有报卖单。'
    return {log,story:ending+'上一笔买价不再有效。',prompt:'没有卖掉的股票不要折成钱。',choices:[],
      figure:()=>slip('最后一次选择之前',after.cash,after.shares),
      checks:[amount('最后有多少现金？','美元',cash,'用上一次的现金，加这次实际到账。没有成交就不收钱也不付费。',result),
        amount('还持有多少？','股',held,'原有股数减掉这次卖成的股数。',reason+result),
        choice('这笔能照以前每股 1 美元，把原有的股都换成钱吗？',['可以，旧价一直有效','不能，须有持股和当下的买盘'],1,
          reason+'旧价没有人承诺一直买。')],
      help:[help(5,'回看到账'),help(5,'回看余股'),help(5,'回看报价')],
      findings:[result,reason+'成交要看眼前的买家和实际能卖的数量。'],
      passedText:'这组的现金和股票核清了。两组都要查对交易所、到账和余股。'}
  }
}
