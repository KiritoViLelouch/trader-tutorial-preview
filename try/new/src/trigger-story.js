import {amount,choice} from './tasks.js'
import {money} from './numbers.js'
import {overnight} from './trigger-math.js'

const statusHelp={id:'U5',part:4,label:'回看订单确认书'}
const holdingHelp={id:'U5',part:2,label:'回看余股'}
const signed=value=>money(value,0,true)+' 美元'
const hint='实收只算卖掉的股数乘成交价。持股＝原来两股减已卖。填整数，不计费用。'
const states=['周一已到期','开盘后卖完','已撤余单','下午卖完']

/** 每组是一次独立委托。只比较结局中的执行情况，不按盈利高低评分。
 * @type {import('./story-end.js').StoryModel} */
export const triggerStory={
  title:'过完这一夜，手上还有几股？',variants:['甲 · 20 美元','乙 · 30 美元'],steps:4,
  frame(index,path) {
    const x=overnight(index,path)
    const {cost,top,distance,line,minimum,limit,open,cross,waiting,morning,late}=x
    const account={start:cost*2,now:cost*2,unit:'美元',note:'试算，卖款加余股估值'}
    const log=[]
    if (!path.length) return {account,log,
      story:'周一 15:00，有 2 股已付清，成本和现价都是每股 '+cost+' 美元。设一张移动止损卖单，只看常规成交，忽略费用。',
      prompt:'触发线跟在最高价下方多远？',choices:['差 2 美元','差 4 美元']}
    account.now=2*top
    const rise='周一涨到 '+top+' 美元，按这个价收盘。跟随距离 '+distance+' 美元。'
    log.push(rise)
    if (path.length===1) return {account,log,story:rise+'题中券商两种都接，先试填两格。',
      prompt:'如果启动，转成哪种卖单？',choices:['转市价','转限价'],
      work:[
        amount('周一收盘时的线','美元',line,'最高成交减去跟随距离，填整数美元。',top+' − '+distance+' ＝ '+line+' 美元。'),
        amount('若转限价，最低卖多少？','美元',minimum,'最低价＝启动时的线减 1。假设下笔直接跌过线，填整数美元。',
          '下跌不把线拉低。'+line+' − 1 ＝ '+minimum+' 美元。')
      ],checkWork:true}
    const setup='周一没启动。线在 '+line+' 美元，'+(limit?'转限价，最低卖 '+minimum+' 美元。':'启动就转市价。')
    log.push(setup)
    if (path.length===2) return {account,log,story:setup,
      prompt:'这张单要留多久？',choices:['只留周一','留到周二收盘']}
    account.now=2*open
    const opening='周二开盘第一笔 '+open+' 美元。'+(!cross?'单子昨晚已到期，没有启动。':
      '跌过 '+line+'，已启动。买家只出 '+open+' 美元，能接两股。'+
      (waiting?'低于最低价 '+minimum+'，余单仍有效。':'两股全卖完。'))
    log.push(opening)
    if (path.length===3) return waiting ? {account,log,story:opening,
      prompt:'午后买家来之前，怎么处理这张余单？',choices:['保留余单','确认撤掉']} :
      {account,log,story:opening,prompt:'当前没有余单。你还拿着几股？',choices:['0 股','2 股'],
        gate:{correct:morning?0:1,message:morning?'两股都已经卖掉，别重复卖。':'单子到期没有卖出股票，持股仍在。',help:statusHelp}}
    account.now=2*cost+x.net
    const closure=x.cancelled?'撤单已经确认。':waiting?'保留原来的限价单。':morning?'早上已卖完。':'没有新委托。'
    const finish=closure+'下午有人出 '+late+' 美元接 2 股，收盘也按 '+late+' 美元估。'
    log.push(finish)
    const alternate=overnight(index,path,false)
    const fall=overnight(index,path,'fall')
    const change=alternate.left?'仍持有 2 股，估计盈亏 ':'已卖完，实际盈亏 '
    const ignored=alternate.waiting && !alternate.cancelled?'最低要 '+minimum+'，单子一直没卖掉。':''
    return {account,log,story:finish,
      prompt:'前三问核对这一路的回单。'+(limit?'最低卖 '+minimum+' 美元。':'启动转市价。'),
      choices:[],readings:{count:2,hint},
      checks:[
        amount('实收','美元',x.received,hint,x.price==null?'没卖出，估值不能填进实收。':'按成交价 '+x.price+' 乘 2 股。'),
        amount('还持有','股',x.left,hint,x.left?'没成交，两股都还在。':'两股都已经卖掉，持股为零。'),
        choice('最后订单怎样了？',states,states.indexOf(x.status),'看期限、启动和买价，再核撤单结果。这条路是“'+x.status+'”。'),
        choice('另看一张限价单。买家出价始终低于底价，两股都没卖出。风险呢？',['损失已经封顶','股价还可能跌'],1,
          '这张限价单只约束卖价。两股都没卖掉，还要承担下跌风险。')
      ],
      passedText:(x.left?'你还持有 2 股。':'你的两股已卖完。')+'另例的两股没卖出，仍有下跌风险。',
      findings:[x.status+'。'+x.received+' ＋ '+x.left+' × '+late+' − '+cost*2+' ＝ '+signed(x.net)+'，'+
        (x.left?'含余股估值。':'已全部卖出。')],
      alternative:{label:'下午没有回升',text:'改成仍只出 '+open+' 美元。'+ignored+change+signed(alternate.net)+'。'+
        (alternate.left?'还有股票，仍承担后续涨跌。':'以后再涨跌也不影响这笔卖款。')+
          '如果下午继续跌到每股 '+fall.mark+' 美元，结果会怎样？还是算这两股，不计费用。'+
          (fall.left?'两股都没卖掉，按收盘价算，账面盈亏是 ':'两股都卖完了，实际盈亏是 ')+signed(fall.net)+'。'},
      help:[holdingHelp,holdingHelp,statusHelp,holdingHelp]}
  }
}
