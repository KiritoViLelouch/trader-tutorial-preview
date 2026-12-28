import {money} from './numbers.js'
import {amount,choice} from './tasks.js'
import {averageFigure} from './average-figure.js'
import {patterns,firstMatch,distance} from './averages-math.js'
import {openingBalance,replay} from './average-receipts.js'

const checkFees={id:'A12',part:5,label:'核对两张收费票'}
const full=balance=>money(balance.cash)+' 元、'+balance.shares+' 股'
const cash=value=>money(value,2,true)+' 元'

/** 第一天收盘只露第一张回单，第二张要等第二天开盘。没有执行就不产生净差。
 * @type {import('./story-end.js').StoryModel} */
export const averagesStory={
  title:'圈对了，能给这笔画勾吗？',variants:['甲组','乙组'],steps:5,
  frame(group,path) {
    const [direction,circle,limited,order,when]=path
    const log=[]
    const count=4
    if (direction==null) return {log,count,
      story:'两笔分开试算。每次 100 股，每边 6 元。不借钱、不借股，假设下两个交易日都可以按开盘价成交。',
      prompt:'先查哪种位置？',choices:['法则二','法则七']}
    const number=direction?7:2
    const {closes,name,description}=patterns[number-1]
    const day=firstMatch(closes,number)
    const help={id:'A12',part:direction?4:3,label:'回看'+name}
    const figure=early=>averageFigure(closes,[3],{title:name+' · 圈收盘',selected:day-(early?2:1),
      cover:2,points:[day-2,day-1],pins:early?[{index:day-2,price:closes[day-2]}]:[]})
    log.push('查'+name+'。')
    if (circle==null) return {log,figure,count,step:1,story:description,
      prompt:'哪一根才看全了？',choices:['圈第 '+(day-1)+' 根','圈第 '+day+' 根'],
      gate:{correct:1,message:'早了一天。当时收减线 '+cash(distance(closes,day-1)/300)+'，还没走完最后一步。',help}}
    log.push('圈第 '+day+' 根。')
    const purse=openingBalance(group,true)
    const price=closes.at(-1)
    if (limited==null) return {log,count,step:2,figure:()=>figure(false),
      story:'给足户有 6,000 元、100 股旧股。余额单有 '+full(purse)+'。两户分开重放。',
      prompt:'用哪个起点？',choices:['给足的试算户','只用余额单']}
    const account=openingBalance(group,limited)
    log.push('起点 '+full(account)+'。')
    const swap={label:limited?'换给足户重放':'换余额单重放',choices:[direction,1,1-limited,...path.slice(3)],
      note:'只换起点，每次都从原余额重算。'}
    if (order==null) return {log,count,step:3,swap,
      story:'起点 '+full(account)+'。第 1 天开盘 '+money(price)+' 元。'+
        (direction?'要卖 100 股，隔天开盘买回。':'要拿出 5,406 元，原有的股不动，隔天开盘只卖新买的。'),
      prompt:'第 1 天开盘怎么做？',choices:['按计划先做','这次不动']}
    const trade=replay(group,number,Boolean(limited),order===0,when===1)
    const {open,day1,day2,charges,gross,net,grade}=trade
    const first=order?'这次不动。':open.filled?'按 '+money(open.price)+' 元'+(direction?'卖出':'买入')+' 100 股，收 6 元。':
      '未执行，缺 '+(direction?open.shortage+' 股旧股。':money(open.shortage)+' 元。')
    log.push(first)
    const result='第 1 天开盘后 '+full(day1)+'。'
    const second=group?(direction?49:55):patterns[number-1].after
    const trace=early=>{
      const more=when===1?[second,second]:early?[second]:[]
      return averageFigure([...closes,...more],[3],{title:more.length?'第 '+more.length+' 天':'圈日已封存',
        divider:{after:day-1},cover:2-more.length,points:[day-1]})
    }
    if (when==null) return {log,count,step:4,figure:trace,story:first+result,
      prompt:'现在能给结果画勾吗？',choices:['第 1 天收盘就结算','等第 2 天开盘再核'],
      gate:{correct:1,message:!open?.filled?'没有这笔，没有收费，也没有输赢。':direction?
        '只有卖出回单，还要等约好的第 2 天开盘买回。':
        '只有买入回单。新买的当天不能卖，等第 2 天开盘。',help}}
    log.push('等到第 2 天开盘。')
    const finished=trade.rounds===1
    const table={head:['时刻','现金（元）','持股（股）'],rows:[
      ['起点',money(account.cash),String(account.shares)],['第 1 天',money(day1.cash),String(day1.shares)],
      ['第 2 天',money(day2.cash),String(day2.shares)]]}
    const choices=['赢','输','打平','未执行或不动']
    const checks=[choice('扣费后应归哪一栏？',choices,finished?net>0?0:net<0?1:2:3,finished?
      '未计费 '+cash(gross)+'，扣 '+money(charges)+' 元，净差 '+cash(net)+'。':'没有做完一轮，不进输赢。')]
    if (finished) checks.push(amount('这一轮扣完费的现金变化？','元',net,
      '第 2 天开盘后的现金减起点现金。少了填负数，精确到分。','前后持股相同。'+money(day2.cash)+' − '+money(account.cash)+' ＝ '+cash(net)+'。'))
    return {log,figure:trace,table,swap,story:first+(finished?'第 2 天按 '+money(second)+' 元'+
      (direction?'买回':'卖出')+' 100 股，再收 6 元。':'没有这笔。余额不变，收费 0 元。'),
      prompt:'先核两天的现金和股数，再判断。',choices:[],checks,help:checks.map(()=>checkFees),
      findings:[finished?'未计费 '+cash(gross)+'。扣费后 '+cash(net)+'，'+grade+'。':'完成 0 轮。没有做和打平要分开。'],
      conclusion:'过关要核甲组给足户的法则二和七，再看甲组余额单的法则七、乙组余额单的法则二为什么被拦。'}
  }
}
