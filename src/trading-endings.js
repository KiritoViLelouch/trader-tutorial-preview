import {format} from './story.js'
import {storyCandle} from './story-candle.js'
import {tomorrowAccount,supportAccount,planAccount,methodAccount} from './trading-scenarios.js'

/** @typedef {import('./story-end.js').StoryModel} StoryModel */
const variants = ['第一组','第二组']
const another = group => '换几个选择，再走一遍'+variants[1-group]+'。'
const change = value => value===0 ? '不赚不亏' : (value>0?'赚了 ':'亏了 ')+format(Math.abs(value))
const difference = value => (value>0?'多了 ':'少了 ')+format(Math.abs(value))

/** @type {StoryModel} */
export const tomorrowStory = {
  title:'看图猜明天',variants,steps:3,
  frame(group,path) {
    const names = ['第一只','第二只','第三只']
    const prompts = [
      '第一只：开盘 10 元，收盘 11 元，收盘就是最高价，成交量是平常的 3 倍。',
      '第二只：开盘 10 元，最低跌到 8.50 元，收盘又回到 10.10 元，下影线很长。',
      '第三只：昨天收盘 10 元，今天开盘 11.50 元，收盘 10.60 元，是阴线，可是今天涨了 6%。'
    ]
    const choices = ['买 5,000 元','不买']
    const log = path.map((pick,i)=>names[i]+'　'+choices[pick])
    const {start,total,trades,fees,profit} = tomorrowAccount(group,path)
    const account = {start,now:total}
    if (path.length<3) return {
      story:'你有 1 万元闲钱，想试试“看今天的图，猜明天”。你在三个不同的日子，看到了三只股票。每次可以在当天收盘时买 5,000 元，第二天收盘时卖掉，也可以不买。每买一次，来回的费用一共是 10 元。',
      prompt:prompts[path.length],choices,log,account,figure:()=>storyCandle(path.length)
    }
    const later = group ? '第一只跌 5%，第二只涨 4%，第三只涨 2%。' : '第一只涨 3%，第二只跌 2%，第三只跌 4%。'
    const result = trades.length ? '你买了 '+trades.length+' 次。扣掉费用后，'+
      trades.map(({i,profit})=>names[i]+change(profit)).join('，')+'。费用一共 '+format(fees)+'，最后'+difference(profit)+'。' :
      '你手里还是 1 万元。'
    const note = trades.length ? '今天的图是一样的，换一组，明天就完全不同了。' : '你一次也没有买，没有付费用，也没有赚亏。'
    return {story:[later,result,note].join('\n\n'),prompt:another(group),choices:[],log,account}
  }
}

/** @type {StoryModel} */
export const supportStory = {
  title:'第四次跌到这条线',variants,steps:2,
  frame(group,path) {
    const {start,total,bought,boughtLater,sold,price,profit} = supportAccount(group,path)
    const account = {start,now:total}
    const options = [
      ['买 1,000 股','买 500 股','不买'],
      bought ? ['全部卖掉','继续拿着'] : ['买 500 股','还是不买']
    ]
    const log = path.map((pick,i)=>options[i][pick])
    if (!path.length) return {
      story:'一只股票三次跌到 10 元，三次都涨了回去，很多人说 10 元有支撑。现在它第四次跌到 10 元。你有 1 万元，几个月里用不到。不算税和费用。',
      prompt:'现在 10 元，你怎么做？',choices:options[0],log,account,
      order:pick=>pick===2 ? null : {side:'buy',price,quantity:[1000,500][pick],plainLanguage:true}
    }
    if (path.length===1) return {
      story:log[0],prompt:'三天以后，它跌破了那条线，现在 9.50 元。'+(bought?'手里有股票的：':'手里没有的：'),
      choices:options[1],log,account,
      order:pick=>pick ? null : {side:bought?'sell':'buy',price,quantity:bought || 500,plainLanguage:true}
    }
    const later = group ? '它很快又涨了回来，到了 11.50 元。' : '它一直跌到了 7 元。'
    const result = bought || boughtLater ? '你在 '+format(bought?10:9.5)+'买了 '+format(bought || boughtLater,'股')+'，'+
      (sold?'在 9.50 元全部卖掉。':'一直拿着。')+'最后'+change(profit)+'。' : '你手里还是 1 万元。'
    const note = sold ? (group?'跌破以后你就卖了，后来它又涨了回来。这种叫假跌破，当时没有人分得出来。':'跌破以后你就卖了，后来它跌到了 7 元。') :
      bought ? (group?'线破了，你没有动，这次它涨回来了。可是 9.50 元的时候，你并不知道。':'线破了，你没有动，亏得越来越多。') :
      boughtLater ? (group?'你在跌破的时候买，这次赚了。':'你等它更便宜才买，后来它又便宜了很多。') :
        '你没有买。10 元这条线最后挡不挡得住，当时没有人知道。'
    return {story:[later,result,note].join('\n\n'),prompt:another(group),choices:[],log,account,routePassed:true}
  }
}

/** @type {StoryModel} */
export const planStory = {
  title:'写好的三件事',variants,steps:3,
  frame(group,path) {
    const {start,total,price,bought,paid,sold,finished,followed,profit} = planAccount(group,path)
    const account = {start,now:total}
    const options = [
      ['先不买','买 250 股','买 400 股'],
      path[0]===0 ? ['买 250 股','不买了'] : ['先留着','全部卖掉'],
      ['全部卖掉','再等等']
    ]
    const log = path.map((pick,i)=>options[i][pick])
    if (!path.length) return {
      story:'你有 1 万元，一个月里用不到。昨天晚上，你给小店科技写好了三件事：最多 20 元买，只买 250 股，跌到 18 元就全部卖掉。不算税和费用。',
      prompt:'早上一开盘就是 21.50 元，群里都说马上要大涨。',choices:options[0],log,account,
      order:pick=>pick ? {side:'buy',price,quantity:pick===1?250:400,plainLanguage:true} : null
    }
    if (path.length===1) return {
      story:log[0],prompt:'下午，它跌到了 19.50 元。'+(bought?'已经买了的：':'还没有买的：'),
      choices:options[1],log,account,
      order:pick=>bought ? (pick ? {side:'sell',price,quantity:bought,plainLanguage:true} : null) :
        (pick ? null : {side:'buy',price,quantity:250,plainLanguage:true})
    }
    if (!finished) return {
      story:log[1],prompt:'三天以后，到了 18 元。手里还有的：',choices:options[2],log,account,
      order:pick=>pick ? null : {side:'sell',price,quantity:bought,plainLanguage:true}
    }
    const notes = [group?'涨到了 22 元。':'跌到了 15 元。']
    if (bought) {
      notes.push('你在 '+format(paid)+'买了 '+bought+' 股，'+(sold?'在 '+format(sold)+'全部卖掉':'一直拿着')+
        '，最后'+change(profit)+'。写好的三件事，你照做了 '+followed.filter(Boolean).length+' 件。')
      if (!followed[0]) notes.push('你说好最多 20 元，早上多付了 1.50 元一股。'+(!followed[1]?'也比说好的多买了 150 股。':''))
      if (sold===19.5) notes.push('还没有到 18 元，你就卖了。这一件也没有照着做。')
      else if (sold===18) notes.push(group ? '你照着写好的卖了，后来它涨到了 22 元。这次卖早了，可是当时没有人知道。' :
        '你照着写好的卖了，后来它跌到了 15 元。')
      else notes.push(group ? '说好 18 元就卖，你没有卖，这次赚了。下次还敢这样等吗？' :
        '说好 18 元就卖，你没有卖，亏得更多了。')
    } else notes.push('你手里还是 1 万元。')
    return {story:notes.join('\n\n'),prompt:another(group),choices:[],log,account,step:path.length,count:path.length}
  }
}

/** @type {StoryModel} */
export const methodStory = {
  title:'两个方法，选哪个？',variants,steps:3,
  frame(group,path) {
    const {start,total,profit,loss,remaining,excess} = methodAccount(group,path)
    const account = {start,now:total}
    const options = [['甲','乙'],['2 万元','5,000 元'],['停下来','接着做']]
    const log = path.map((pick,i)=>options[i][pick])
    const [method,amount,keep] = path
    if (!path.length) return {
      story:'你有 2 万元，一年里用不到，最多能亏 2,000 元。有两个方法，都有过去三年的记录，费用都扣过了。\n\n甲：平均一年赚 20%，中间最多跌过 45%。\n乙：平均一年赚 8%，中间最多跌过 12%。',
      prompt:'你用哪一个？',choices:options[0],log,account
    }
    if (path.length===1) return {story:log[0],prompt:'你放多少钱？',choices:options[1],log,account}
    const summary = '你用的是'+log[0]+'，放了 '+log[1]
    if (path.length===2) return {
      story:summary+'。现在亏了 '+format(loss)+'，'+(remaining<0?'已经超过 2,000 元，超了 ':'离 2,000 元还差 ')+format(Math.abs(remaining))+'。',
      prompt:'半年以后，甲亏了 30%，乙亏了 8%。你怎么办？',choices:options[2],log,account
    }
    const limit = profit>0 ? '。半年时的亏损'+(remaining<0?'超过了':'没有超过') : '，亏损'+(excess?'超过了':'没有超过')
    const notes = [
      group?'甲一共赚了 10%，乙一共赚了 6%。':'甲一共亏了 50%，乙一共亏了 10%。',
      summary+'，选了“'+log[2]+'”。最后'+change(profit)+limit+' 2,000 元。',
      [
        '它以前跌过 45%，照 2 万元算就是 9,000 元，早就比你能亏的多了。',
        '它以前跌过 45%，照 5,000 元算是 2,250 元，也比 2,000 元多了一点。',
        '它以前跌过 12%，照 2 万元算是 2,400 元，比你能亏的多了一点。',
        '它以前跌过 12%，照 5,000 元算是 600 元，你受得了。'
      ][method*2+amount]
    ]
    if (!keep && group) notes.push('你停下来以后，它又涨了回来。停的时候，没有人知道。')
    notes.push('先看它最多跌过多少，再决定放多少钱。')
    return {story:notes.join('\n\n'),prompt:another(group),log,choices:[],account,routePassed:true}
  }
}
