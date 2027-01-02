import {money} from './numbers.js'
import {format} from './story.js'
import {riskAccount,fallAccount,basketAccount,quarterAccount} from './investment-math.js'

/** @typedef {import('./story-end.js').StoryModel} StoryModel */

const variants = ['第一组','第二组']
const another = group => '换几个选择，再走一遍'+variants[1-group]+'。'

function difference(amount) {
  return amount===0 ? '一样多' : (amount>0 ? '多了 ' : '少了 ')+format(Math.abs(amount))
}

/** @type {StoryModel} */
export const riskStory = {
  title:'同一次下跌',variants,steps:3,
  frame(group,path) {
    const {start,shares,total,profit,price} = riskAccount(group,path)
    const options = [
      ['1,000 股，花 5 万元','500 股，花 2.5 万元'],
      ['全部留着','卖掉一半'],
      ['全部卖掉','继续拿着']
    ]
    const log = path.map((pick,i)=>options[i][pick])
    const account = {start,now:total}
    if (!path.length) return {
      story:'你有 5 万元闲钱，最多能亏 5,000 元。你看好一只股票，每股 50 元，估计最坏会跌到 40 元。不算税和费用。',
      prompt:'你买多少？',choices:options[0],log,account,
      order:picked=>({side:'buy',price,quantity:[1000,500][picked],plainLanguage:true})
    }
    if (path.length===1) return {
      story:log[0],prompt:'一个月后，股价涨到 60 元。',choices:options[1],log,account,
      order:picked=>picked ? {side:'sell',price,quantity:shares/2,plainLanguage:true} : null
    }
    if (path.length===2) return {
      story:'又过了一个月，股价跌到 42 元。现在比 5 万元'+difference(profit)+'。',
      prompt:'手里还有的股票怎么办？',choices:options[2],log,account,
      order:picked=>picked ? null : {side:'sell',price,quantity:shares,plainLanguage:true}
    }
    const [smaller,half,held] = path
    const notes = [
      '又过了一个月，股价是 '+format(price)+'。',
      '最后一共有 '+format(total)+'，比 5 万元'+difference(profit)+'。',
      half ? '涨到 60 元时卖掉一半，先收回了一部分钱。卖的时候，你并不知道后面会跌。' :
        smaller ? '跌到 42 元的时候，你亏了 4,000 元，还没有超过能亏的 5,000 元。' :
          '跌到 42 元的时候，你已经亏了 8,000 元，超过了能亏的 5,000 元。问题出在第一步买得太多。'
    ]
    if (!group && smaller && !half && held) notes.push('股价跌得比你估计的 40 元还低，最后亏的就超过了 5,000 元。估计会错，所以买的时候要留一点余地。')
    if (group && !smaller && !half && held) notes.push('这次涨回来了，赚得也多。可是中间亏过 8,000 元，那时候你未必忍得住不卖。')
    if (!held) notes.push(group ? '卖掉以后，它涨回了 58 元。卖的时候，你并不知道。' : '卖掉以后，它又跌到了 35 元。')
    return {story:notes.join('\n\n'),prompt:another(group),choices:[],log,account}
  }
}

/** @type {StoryModel} */
export const fallStory = {
  title:'跌了以后的三个月',variants,steps:3,
  frame(group,path) {
    const {start,shares,total,price,profit} = fallAccount(group,path)
    const options = [
      ['写下来：跌到 17 元就卖','先不写，到时候再看'],
      ['全部卖掉','继续拿着','再买 500 股'],
      ['全部卖掉','继续拿着']
    ]
    const log = path.map((pick,i)=>options[i][pick])
    const account = {start,now:total}
    if (!path.length) return {
      story:'你有 2 万元闲钱，最多能亏 3,000 元。你按每股 20 元买了 500 股，花了 1 万元，手里还有 1 万元现金。不算税和费用。',
      prompt:'买完以后，你怎么打算？',choices:options[0],log,account
    }
    if (path.length===1) return {
      story:log[0],prompt:'一个月后，跌到了 17 元，亏了 1,500 元。',choices:options[1],log,account,
      order:picked=>picked===1 ? null : {side:picked ? 'buy' : 'sell',quantity:500,price,plainLanguage:true}
    }
    const [noPlan,decision,held] = path
    const added = decision===2
    if (decision!==0 && path.length===2) return {
      story:'又过了一个月，跌到了 15 元。现在一共亏了 '+format(-profit)+(added ? '，已经超过了能亏的 3,000 元。' : '。'),
      prompt:'手里还有的股票怎么办？',choices:options[2],log,account,
      order:picked=>picked ? null : {side:'sell',quantity:shares,price,plainLanguage:true}
    }
    const notes = [
      '第三个月，股价是 '+format(price)+'。',
      '最后一共有 '+format(total)+'，比 2 万元'+difference(profit)+'。'
    ]
    if (decision===0) {
      notes.push((noPlan ? '你没有写下来，也在 17 元停住了。下次先写好，到时候会更容易做到。' : '你照着计划停在了 17 元，')+
        (group ? '后来它涨回了 21 元。卖的时候，你并不知道。' : '后来它跌到了 11 元。'))
    } else {
      notes.push(noPlan ? '跌到 17 元的时候，你没有一个现成的答案，只能当场决定。' :
        group && held ? '你没有照计划做，这次结果反而更好。可是跌到 15 元的时候，你也不知道它会涨回来。' :
          '你写了 17 元就卖，可是没有照做。照做的话，只会亏 1,500 元。')
      if (added) notes.push('补完以后，回本价降到了 18.50 元，可是每跌 1 元要亏 1,000 元。')
      if (group && !held) notes.push('卖掉以后，它涨回了 21 元。跌得最深的时候，往往也是最想卖的时候。')
    }
    return {story:notes.join('\n\n'),prompt:another(group),choices:[],log,account,step:path.length,count:path.length}
  }
}

/** @type {StoryModel} */
export const basketStory = {
  title:'一只，还是一篮子',variants,steps:3,
  frame(group,path) {
    const {start,total,profit} = basketAccount(group,path)
    const [all,fund,held] = path
    const options = [
      ['留成现金，只投 3 万元','一起投，投 4 万元'],
      ['一家你最看好的公司','一只跟着大指数走的基金'],
      ['全部卖掉','继续拿着']
    ]
    const log = path.map((pick,i)=>options[i][pick])
    const account = {start,now:total}
    if (!path.length) return {
      story:'你有 4 万元。其中 1 万元，半年后要交房租。另外 3 万元，一年里用不到。不算税和费用。',
      prompt:'房租的 1 万元怎么办？',choices:options[0],log,account
    }
    if (path.length===1) return {story:log[0],prompt:'投的钱买什么？',choices:options[1],log,account}
    if (path.length===2) return {
      story:'半年后，股市大跌。那家公司的股票跌了 50%，基金跌了 25%。今天正好要交房租。'+
        (all ? '先按跌了以后的价，卖掉 1 万元的'+(fund?'基金':'股票')+'去交房租。' : ''),
      prompt:'剩下的怎么办？',choices:options[2],log,account
    }
    const notes = [
      group ? '那家公司的股价比买的时候高 40%，基金高 8%。' : '那家公司出了大事，股价只剩买的时候的一成。基金比买的时候低 10%。',
      '交完房租以后，还剩 '+format(total)+'，比 3 万元'+difference(profit)+'。'
    ]
    if (all) notes.push('交房租那天，价格正低，你只好亏着卖掉一部分。')
    if (all && group && held) notes.push('后来涨回来了，可是已经卖掉的那部分没有赶上。')
    if (!held) notes.push('你在跌得很深的时候卖掉了，结果就停在这里。')
    else if (fund) notes.push(group ? '基金涨得不算多，可是中间跌得也没有那么深。' : '一篮子也会跌。不过里面有一家公司出事，伤不到你太多。')
    else notes.push(group ? '这次你看对了，涨得比基金多。可是中间跌掉过一半，那时候你不知道它能涨回来。' : '这家公司出了大事。买的时候，没有人能告诉你。')
    return {story:notes.join('\n\n'),prompt:another(group),choices:[],log,account}
  }
}

/** @type {StoryModel} */
export const quarterStory = {
  title:'三次发钱',variants,steps:3,
  frame(group,path) {
    const {start,total,profit,shares,price,spent,average} = quarterAccount(group,path)
    const options = ['买 3,000 元','这次不买，留成现金']
    const log = path.map(pick=>options[pick])
    const account = {start,now:total}
    if (path.length<3) return {
      story:!path.length ? '你每个季度能拿出 3,000 元，打算买同一只基金，一共三次。五年里用不到这笔钱。不算税和费用。' :
        '手里有 '+format(shares,'份')+'，现在值 '+format(shares*price)+'，一共花了 '+format(spent)+'。',
      prompt:['第一季度，每份 10 元。','第二季度，每份跌到 6 元。','第三季度，每份跌到 5 元。'][path.length],
      choices:options,log,account
    }
    const notes = [
      '年底，每份 '+format(price)+'。',
      shares ? '一共花了 '+format(spent)+'，买到 '+format(shares,'份')+'，平均每份花了 '+money(average,2)+' 元。基金和现金加起来比 9,000 元'+difference(profit)+'。' :
        '你手里还是 9,000 元现金。'
    ]
    if (!shares) notes.push(group ? '你一直在等更低的价格，最后一份也没有买到。' : '你一直没有买，没有亏钱。')
    else if (path[0]) notes.push(group ? '你躲过了最贵的那一次，这次赚了。当时你并不知道它会跌。' : '你躲过了最贵的那一次，后面买的还是亏了。')
    else if (spent===9000) notes.push(group ? '9 元比你第一次买的 10 元还低，你却赚了，因为便宜的时候买到的份数多。' : '三次都买了，后来还在跌，还是亏。定投不保证赚钱。')
    else if (spent===3000) notes.push(group ? '跌了以后你就停了，便宜的时候一份也没有买到。' : '跌了以后你就停了，少亏了一些。')
    else notes.push('有一次你停住了。停的时候，没有人知道后面会涨还是会跌。')
    return {story:notes.join('\n\n'),prompt:another(group),choices:[],log,account,routePassed:true}
  }
}
