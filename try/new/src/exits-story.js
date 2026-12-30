import {money} from './numbers.js'
import {amount} from './tasks.js'
import {exitPaper,exitQueue} from './exit-visuals.js'
import {finalExit} from './exit-math.js'

const fees={id:'A16',part:2,label:'回看含费预算'}
const queue={id:'A16',part:3,label:'回看排队'}
const price=n=>money(n)+' 元'
const rules=['到 48 元就尝试','到 46 元才尝试']
const scenes=['次日要排队','次日开盘有人接']
const events=['今天到线，已经卖完','今天到线，可卖为零','今天还没到线']
const byPrice=['按计划价算','按实际回单算']
const status=(held,sellable,text)=>()=>exitQueue({held,sellable,status:text})

/** @type {import('./story-end.js').StoryModel} */
export const exitsStory={
  title:'同一个 48，能填进哪张回单？',variants:['早就持有 100 股','当天开盘才买 100 股'],chooseAtStart:true,steps:8,
  frame(group,path) {
    const [rule,route,low,decision,bids,advance,method,actual]=path
    const fresh=group===1
    const available=fresh?0:100
    const line=rule?46:48
    const log=[]
    const start=(fresh?'今天开盘才买':'早就持有')+' 100 股。'
    const position=status(100,available,'第 0 天 · '+start)
    if (rule==null) return {log,figure:position,story:'试算 · 每股 50 元，每单费 6 元，买入已付 5,006 元。碰线就设法卖。没卖完，下一可卖日再报。',
      prompt:'先约好看哪条线。模拟最迟算到第 2 天开盘。实际买卖时，如果那时还没人接你的卖单，股票仍在手里，账面亏损还得接着算。假设你选了 48 元这条线，原计划亏 212 元。要是连着四天跌停，股价依次是 45.00、40.50、36.45、32.81 元。第四天才按 32.81 元卖掉这 100 股，加上两笔费用共 12 元，就亏了 1,731 元。止损线管不住连续跌停。能事先管住的，只有一开始买多少。',choices:rules}
    log.push(start+rules[rule]+'。')
    if (route==null) return {log,figure:position,story:'你的线在 '+price(line)+'。有两份从第 0 天开始的记录，先挑一份。',prompt:'这次接哪一段？',choices:scenes}
    log.push(scenes[route]+'。')
    const out=finalExit(fresh,line,route===1?2:bids??0)
    const first=out.bars[0]
    const today=out.day===0?0:out.blocked?1:2
    const day0=()=>exitPaper({bars:[first],selected:0,lines:[{price:line,label:'计划'}],cover:2})
    if (low==null) return {log,figure:day0,story:'第 0 天。开 '+price(first.open)+'，最高 '+price(first.high)+'，最低 '+price(first.low)+'，收 '+price(first.close)+'。',
      prompt:'点出今天最低的价。',choices:[price(first.low),price(first.open)],
      gate:{correct:0,message:'今天开在 50 元，最远到过 '+price(first.low)+'。用最低价查有没有到线。',help:queue}}
    log.push('第 0 天最低 '+price(first.low)+'。')
    if (decision==null) return {log,figure:position,story:'最低 '+price(first.low)+'，你写的是 '+price(line)+'。有可卖股且到线，今天就有足够买家按线接走。',
      prompt:'今天从哪一步停下？',choices:events,gate:{correct:today,message:[
        '既已到线，又有 100 股可卖，按约成交。','到过这条线，今天新买却还卖不了。持有 100 股，卖费 0 元。','最低只到 47 元，还没到 46 元。'][today],help:queue}}
    log.push(events[today]+'。')
    const msg=today===0?'第 0 天已按线卖完。':today===1?'当天可卖 0 股，卖费 0 元，仍有 100 股。':'第 0 天未到线，仍有 100 股。'
    if (bids==null) {
      if (!out.queue) return {log,figure:today===0?()=>exitQueue({held:0,sold:100,status:'第 0 天已卖完'}):status(100,100,'次日开盘前可以报卖'),
        story:msg+(today===0?'卖完就停，后面的涨跌不再入账。':'第 1 天开在 47 元，有人足量接走。'),
        prompt:'还要核对前面的排队股数吗？',choices:['这一步用不上','再排一次队'],
        gate:{correct:0,message:today===0?'第 0 天已经卖完，不能重复卖。':'开盘就有足够买量，直接成交。',help:queue}}
      return {log,figure:()=>exitQueue({held:100,sellable:100,ahead:100,status:'本单排在 100 股后面'}),
        story:msg+'第 1 天只在 45 元成交。开头的 100 股已经成交，你才报上，前面另有 100 股。',
        prompt:'从排上以后算，后来有多少买量？',choices:['后来买 100 股','后来买 200 股']}
    }
    log.push(out.queue?'前面有 100 股，后来买 '+(bids+1)*100+' 股。':'排队这一步用不上。')
    const receipt='第 '+out.day+' 天，100 股每股 '+price(out.price)+'。'
    const sold=()=>exitPaper({bars:out.bars.slice(0,out.day+1),selected:out.day,lines:[{price:line,label:'计划'}],
      markers:[{index:out.day,price:out.price,kind:'sale',label:'卖出'}]})
    if (advance==null) {
      if (out.interim) return {log,figure:()=>exitQueue({held:100,ahead:100,cleared:100,bought:100,status:'收盘没卖成，旧单到期'}),
        story:'100 股买量刚够前面的人。自己仍有 100 股，卖款 0 元，卖费 0 元。没有成交价。',
        prompt:'第 1 天到这里结束。',choices:['第 2 天开盘重新报','等旧单继续成交'],
        gate:{correct:0,message:'第 1 天的申报已经到期。下一次还要主动重新报。',help:queue}}
      return {log,figure:sold,story:receipt,prompt:'这笔只卖一次。',choices:['拿回单','再卖这 100 股'],
        gate:{correct:0,message:'余股已经是 0 股。多卖一次会把到账金额算重。',help:queue}}
    }
    log.push(out.interim?'第 2 天重新报，有足量买家。':'已拿到回单。')
    if (method==null) return {log,figure:sold,story:'线写的是 '+price(line)+'。实际卖出在'+receipt,
      prompt:'要拿哪个价结账？',choices:byPrice}
    log.push(byPrice[method]+'。')
    const estimate='按 '+price(line)+'预估净额 '+price(out.estimate)+'，只供对照。'
    if (!method&&actual==null) return {log,figure:sold,story:estimate,prompt:'只有实际成交能进账。',choices:['改用实际回单','拿预估填进账'],
      gate:{correct:0,message:'估计和实际有时恰好相同，入账也得用回单。',help:fees}}
    if (!method) log.push('改用实际回单。')
    return {log,step:8,figure:sold,story:receipt+'买入已付 5,006 元，卖出另付 6 元。',choices:[],prompt:'按这张回单核对两格。',
      checks:[amount('成交日','天',out.day,'从第 0 天起，填 0、1 或 2。','只取真的卖完的那天。'+receipt),
        amount('实际净盈亏','元',out.net,'卖价 × 100 − 6 − 5,006，亏填负数。',price(out.price)+'卖完，实际净额 '+price(out.net)+'。')],
      findings:[estimate,'到手 '+price(out.received)+'，净额 '+price(out.net)+'。'+
        (out.price>line?'实际成交比线高。':out.price<line?'实际成交比线低。':'这一次正好按线成交。')],
      help:[queue,fees],conclusion:'试出三条路并分别核对。一次当天新买被拦住，一次旧股到线还没排到，一次实际卖得比计划高。'}
  }
}
