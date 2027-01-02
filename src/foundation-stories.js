import {answerNumber} from './numbers.js'
import {format} from './story.js'
import {teaAccount,profitAccount,weeklyAccount,orderAccount,monthlyAccount} from './foundation-math.js'

/** @typedef {import('./story-end.js').StoryModel} StoryModel */
const variants = ['第一组','第二组']

function result(n) {
  return n===0 ? '不赚不亏' : (n>0 ? '赚了 ' : '亏了 ')+format(Math.abs(n))
}

function another(group) {
  return '换几个选择，再走一遍'+variants[1-group]+'。'
}

/** @type {StoryModel} */
export const teaStory = {
  title:'茶铺的两年',variants,steps:3,
  frame(group,choices) {
    const log = []
    const {start,total,profit,spent,quantity,dividend,sold,returned,value,offer} = teaAccount(group,choices)
    const buy = ['2 股，花 2,000 元','5 股，花 5,000 元']
    const vote = ['全部分掉，每股 200 元','留着开分店']
    const sell = ['全部卖掉','继续拿着']
    if (!choices.length) return {
      story:'你有 5,000 元闲钱，全亏光也不影响生活。晴天茶铺分成 100 股，每股 1,000 元，正在找人入股。不算税和费用。',
      prompt:'你买几股？',choices:buy,log,account:{start,now:total},
      order:picked=>({side:'buy',plainLanguage:true,quantity:[2,5][picked],price:1000,name:'晴天茶铺'})
    }
    log.push(buy[choices[0]])
    if (choices.length===1) return {
      story:'第一年，茶铺赚了 2 万元。',prompt:'股东投票，两边票数一样，就差你这一票。',
      choices:vote,log,account:{start,now:total,note:'分红前'}
    }
    log.push(vote[choices[1]])
    if (choices.length===2) return {
      story:dividend ? '年底，有人想买走你全部的股票，每股出 1,100 元。' : '年底，有人想买走你全部的股票，每股出 1,300 元。',
      prompt:dividend ? '要是没有分红，他会出 1,300 元。分掉的 2 万元已经不在茶铺里了，所以价低了 200 元。' : '要是分了红，他只会出 1,100 元，因为茶铺里会少 2 万元。',
      choices:sell,log,account:{start,now:total,note:'现金和股票，按年底出价算'},
      order:picked=>picked ? null : {side:'sell',plainLanguage:true,quantity,price:offer,name:'晴天茶铺'}
    }
    log.push(sell[choices[2]])
    const news = group
      ? dividend ? '第二年生意很好，现在每股有人出 1,400 元。' : '第二年生意很好，现在每股有人出 1,900 元。'
      : sold ? '第二年生意很差，茶铺关门了。'
      : dividend ? '第二年生意很差，茶铺关门。还完债，每股分回 300 元。' : '第二年生意很差，茶铺关门。还完债，每股分回 350 元，分店的设备只卖回一点钱。'
    const income = sold ? '卖出收回 '+format(sold) : returned
      ? '关门分回 '+format(returned) : '按现在的出价算，手里的股票值 '+format(value)
    const outcome = '你花了 '+format(spent)+'，'+(dividend ? '分红拿到 '+format(dividend) : '没拿分红')+'。'+income+'，一共'+result(profit)+'。'
    const notes = []
    if (!group && sold) notes.push('躲过了关门。可是卖的时候，你并不知道茶铺会关门。')
    if (!group && !sold && quantity===5) notes.push(
      (dividend ? '亏掉了一半。' : '亏掉了六成多。')+'还好这笔钱本来就亏得起。')
    if (!group && !sold && !dividend) notes.push('分红没拿到，分店也没做成。要是当初分掉，每股能少亏 150 元。')
    if (group && !sold && !dividend) notes.push('钱留在公司里，做成了事。要是当初分掉，每股会少赚 300 元。')
    if (group && sold) notes.push('赚到了，但后来涨的那一段和你没关系了。')
    return {
      story:[news,outcome,...notes].join('\n\n'),prompt:another(group),choices:[],log,
      account:{start,now:total,note:value ? '按现在的出价算' : '手里的现金'}
    }
  }
}

/** @type {StoryModel} */
export const profitStory = {
  title:'公布利润的前一天',variants,steps:3,
  frame(group,choices) {
    const {start,total,cash,shares,price,published,profit,added} = profitAccount(group,choices)
    const actions = [
      ['先卖掉一半，每股 14 元','全部留着'],
      ['再买 50 股，每股 14 元','不买'],
      ['全部卖掉','继续拿着']
    ]
    const log = choices.map((pick,i)=>actions[i][pick])
    const account = {start,now:total,note:'现金和股票，按当前股价算'}
    if (!choices.length) return {
      story:'你有 100 股茶铺的股票，每股 10 元买的。这个月，大家都在传它今年能赚 10 万元，股价已经从 10 元涨到 14 元。去年它赚了 6 万元。明天公布今年的利润。你另外还有 700 元现金。不算税和费用。',
      prompt:'明天公布以前，手里的 100 股怎么办？',choices:actions[0],log,account,
      order:picked=>picked ? null : {side:'sell',quantity:50,price:14,plainLanguage:true}
    }
    if (choices.length===1) return {
      story:'你手里有 '+format(shares,'股')+'，还有 '+format(cash)+'现金。',
      prompt:'朋友说：“利润肯定比去年高，再买点。”',choices:actions[1],log,account,
      order:picked=>picked ? null : {side:'buy',quantity:50,price:14,plainLanguage:true}
    }
    if (choices.length===2) return {
      story:group ? '茶铺赚了 13 万元，比大家想的还多。股价涨到 16 元。' : '茶铺赚了 8 万元，比去年多，却比大家想的少。股价掉到 11 元。',
      prompt:'利润公布了，股价也变了，手里的股票怎么办？',choices:actions[2],log,account,
      order:picked=>picked ? null : {side:'sell',quantity:shares,price:published,plainLanguage:true}
    }
    const outcome = '一周后是 '+format(price)+'。一开始的股票花了 1,000 元，另外有 700 元现金。现在现金和股票一共 '+format(total)+'，比开始时'+
      (profit>0 ? '多了 ' : '少了 ')+format(Math.abs(profit))+'。'
    const why = group ? '13 万元比 10 万元还多，所以股价又涨了一截。' : '利润明明比去年高，股价还是跌了，因为大家原来想的是 10 万元。'
    const advice = added ? '朋友只跟去年比，没说大家已经估计到了多少。' : ''
    const reminder = '公布的前一天，你知道的事情完全一样。结果好，不等于当时的决定就好。'
    return {
      story:[outcome,why+advice,reminder].join('\n\n'),prompt:another(group),choices:[],log,
      account:shares ? account : {start,now:total,note:'已全部卖掉'}
    }
  }
}

/** @type {StoryModel} */
export const weeklyStory = {
  title:'涨到 12 元的时候',variants,steps:3,
  frame(group,choices) {
    const {start,total,profit,price,quantity,shares,realized,unrealized,rate} = weeklyAccount(group,choices)
    const actions = [
      ['200 股，花 2,000 元','800 股，花 8,000 元'],
      ['全部卖掉','卖掉一半','全部留着'],
      ['全部卖掉','继续拿着']
    ]
    const log = choices.map((pick,i)=>actions[i][pick])
    const account = {start,now:total,note:'现金和股票，按当前股价算'}
    if (!choices.length) return {
      story:'你有 1 万元闲钱，最多能接受亏 2,000 元。晴天茶铺每股 10 元。不算税和费用。',
      prompt:'你买多少？',choices:actions[0],log,account,
      order:picked=>({side:'buy',quantity:[200,800][picked],price:10,plainLanguage:true})
    }
    if (choices.length===1) return {
      story:log[0],prompt:'第二周，股价涨到 12 元。',choices:actions[1],log,account,
      order:picked=>picked===2 ? null : {side:'sell',quantity:picked ? quantity/2 : quantity,price,plainLanguage:true}
    }
    const third = group ? '第三周涨到 15 元' : '第三周跌到 6 元'
    if (choices.length===2 && choices[1]!==0) return {
      story:third+'。',prompt:'第三周，股价又变了。手里还有的股票怎么办？',choices:actions[2],log,account,
      order:picked=>picked ? null : {side:'sell',quantity:shares,price,plainLanguage:true}
    }
    const news = third+'，第四周是 '+format(price)+'。'
    const sales = quantity===shares ? '你一股也没卖' : '卖掉的 '+format(quantity-shares,'股')+result(realized)
    const held = shares ? '手里的 '+format(shares,'股')+'账面'+result(unrealized) : '手里没有股票了'
    const outcome = sales+'，'+held+'。合计'+result(profit)+'，收益率是 '+answerNumber(rate)+'%。'
    const notes = []
    if (!group && choices[1]===2) notes.push(quantity===800
      ? '第三周跌到 6 元时，账面上亏了 3,200 元，超过了能接受的 2,000 元。问题出在第一步买得太多。'
      : '同样的股价，跌到 6 元时只亏 800 元。')
    if (choices[1]===1) notes.push('卖掉一半，先定下一部分，剩下的还会变。和全卖、全留比，它在两组里都不是最好，也都不是最差。')
    notes.push('股价在 12 元的时候，没有人告诉你下一周是 6 元还是 15 元。')
    return {
      story:[news,outcome,...notes].join('\n\n'),prompt:another(group),choices:[],log,
      step:choices.length,count:choices.length,account:shares ? account : {start,now:total,note:'已全部卖掉'}
    }
  }
}

/** @type {StoryModel} */
export const orderStory = {
  title:'你要买 500 股',variants,steps:2,
  frame(group,choices) {
    const {start,total,profit,shares,wanted,finished,market,average,spent} = orderAccount(group,choices)
    const actions = [
      ['市价单','限价 20.00 元','限价 19.90 元，去排队'],
      ['继续按原来的价等','改成市价单，马上买齐']
    ]
    const log = choices.map((pick,i)=>actions[i][pick])
    if (!choices.length) return {
      story:'你想买 500 股，手里有 1.1 万元。盘口上，买一 19.90 元。卖一 20.00 元，有 200 股。卖二 20.30 元，有 1,000 股。不算手续费。',
      prompt:'你怎么下单？',choices:actions[0],log,account:{start,now:total},
      order:picked=>({side:'buy',pending:true,quantity:wanted,limit:[undefined,20,19.90][picked],description:actions[0][picked]})
    }
    if (!finished) {
      const assumption = '假设改成市价单时，盘口还和刚才剩下的一样。'
      return {
        story:(shares ? '买到 200 股。' : '一股也没买到，前面还排着很多人。')+'\n\n'+assumption,
        prompt:'没买齐的部分怎么办？',choices:actions[1],log,account:{start,now:total,note:'现金和已买到的股票'},
        order:picked=>picked ? {side:'buy',pending:true,quantity:wanted-shares,description:assumption} : null
      }
    }
    const news = !group ? '股价很快涨走，再也没有回到 20.00 元。一周后是 23.00 元。'
      : market ? '股价往下跌，一周后是 18.00 元。'
      : choices[0]===1 ? '股价往下跌，剩下的 300 股也按 20.00 元买到了。一周后是 18.00 元。'
      : '股价往下跌，500 股都按 19.90 元买到了。一周后是 18.00 元。'
    const outcome = average===null ? '一分钱也没花，不赚不亏。'
      : '买到 '+format(shares,'股')+'，一共花了 '+format(spent)+'，平均每股 '+average.toFixed(2)+' 元。账面上'+result(profit)+'。'
    const note = market ? '多付的那一点，换来的是马上买齐。' :
      group ? '等到了更便宜的价，可是股价后来还在跌，买到了照样亏。'
      : shares ? '剩下的 300 股没有买到。省下了几毛钱，却错过了这 300 股的上涨。'
      : '一股也没有买到。省下了几毛钱，却错过了上涨。'
    const lesson = '下单的时候，你并不知道后面是涨还是跌。能提前想好的只有一件事：买不到和买贵了，哪个更难接受。'
    return {
      story:[news,outcome,note,lesson].join('\n\n'),prompt:another(group),choices:[],log,
      step:choices.length,count:choices.length,account:{start,now:total,note:'现金和股票，按一周后的股价算'}
    }
  }
}

/** @type {StoryModel} */
export const monthlyFeesStory = {
  title:'1 万元，过一个月',variants,steps:3,
  frame(group,choices) {
    const {start,total,quantity,shares,gross,fees,extraFees,monthEnd} = monthlyAccount(group,choices)
    const actions = [
      ['100 股','500 股'],
      ['全部卖掉','继续拿着'],
      ['跟着做，一个月 20 轮','不做']
    ]
    const log = choices.map((pick,i)=>actions[i][pick])
    const account = {start,now:total,note:shares ? '现金和股票，按当前股价算' : '手里的现金'}
    if (!choices.length) return {
      story:'你有 1 万元，看中一只 10 元的股票。券商每笔收 5 元。不算别的税费。',
      prompt:'先买多少？',choices:actions[0],log,account,
      order:picked=>({side:'buy',quantity:[100,500][picked],price:10,fee:5})
    }
    if (choices.length===1) return {
      story:log[0]+'，每笔 5 元。',prompt:'过了几天，涨到 10.20 元。你怎么做？',choices:actions[1],log,account,
      order:picked=>picked ? null : {side:'sell',quantity,price:10.20,fee:5}
    }
    if (monthEnd===null) return {
      story:'每笔 5 元。假设每轮买卖的价格正好不赚不亏，每轮付 10 元费用。',
      prompt:'手里还有一些现金。朋友说可以每天买卖一轮，赚点零花钱。',choices:actions[2],log,account
    }
    const news = (group ? '月底，股价是 9.50 元。' : '月底，股价是 11.00 元。')+
      (choices[1] ? '你按这个价全部卖掉，又付了一笔 5 元。' : '')
    const outcome = '股价让你'+result(gross)+'，一共付了 '+format(fees)+'费用。最后手里有 '+format(total)+'。'
    const first = choices[1]
      ? extraFees ? '先买的那些股票，赚还是亏主要看股价。' : '你一直拿着，赚还是亏主要看股价，10 元费用只是小头。'
      : quantity===100 ? '100 股一共赚了 20 元，买和卖的费用拿走了一半。' : '500 股一共赚了 100 元，买和卖的费用只占一成。'
    const notes = first+(extraFees ? '那 20 轮的买卖价格不赚不亏，却多付了 200 元费用。' : '')
    const lesson = '月底涨还是跌，你事先不知道。要付多少费用，下单以前就能算出来。'
    return {story:[news,outcome,notes,lesson].join('\n\n'),prompt:another(group),choices:[],log,account}
  }
}
