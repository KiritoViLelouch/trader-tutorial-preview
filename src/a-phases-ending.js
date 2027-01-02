import {format} from './story.js'
import {balance,decide,difference,finish,order,variants} from './a-ledger.js'

const news = ['连着几天跌停，想卖也卖不掉，最后是 18 元。大家说：“那天就是退潮。”','又往上走，到了 33 元。大家说：“那天只是分歧。”']

/** @type {import('./story-end.js').StoryModel} */
export const story = {
  title:'龙头走到第八天',variants,steps:2,
  frame(group,path) {
    const [first,second] = path
    const amounts = [400,200,0]
    const shares = amounts[first]
    const options = [['400 股，花 8,000 元','200 股，花 4,000 元','不买'],shares ? ['全部卖掉','卖掉一半','都不卖'] : ['买 200 股','还是不买']]
    const start = 10000
    if (!path.length) return decide(path,options,balance(start,start,0,20),'你有 1 万元，几个月里用不到。一只股票已经带头涨了三天，现在 20 元。不算税和费用。','买多少？',
      pick=>order('buy',amounts[pick],20))

    const cash = start-shares*20
    const sales = [shares,shares/2,0]
    // 晚上决定时，还看不到第二天早上的成交价。
    if (path.length===1) return decide(path,options,balance(start,cash,shares,26),
      '五天以后，它到了 26 元。今天成交特别多，上上下下，看不清往哪边走。今天晚上，你怎么决定？',shares ? '买了的：' : '没有买的：',
      pick=>shares ? order('sell',sales[pick],undefined,{pending:true})
        : order('buy',pick ? 0 : 200,undefined,{pending:true}))

    const sold = sales[second]
    const bought = !shares && !second ? 200 : 0
    const account = balance(start,cash+25*(sold-bought),shares+bought-sold,group ? 33 : 18)
    const trade = shares ? '按 20 元买了 '+format(shares,'股')+
      (sold ? '，按 25 元卖掉 '+format(sold,'股')+'。' : '，没有卖掉。')
      : bought ? '按 25 元买了 200 股，没有卖掉。' : '没有买，也没有卖。'
    const note = !shares ? (bought ? '最看不清的时候，你买了进去。' : '你一分钱也没有动。')
      : !second ? '那天晚上看不清，你先把赚到的收好了。' : second===1 ? '看不清，你就两边都留了一点。'
      : group ? '这次又涨上去了。那天晚上，没有人分得出来。' : '等看清楚的时候，已经卖不掉了。'
    return finish(group,path,options,account,'第二天早上开在 25 元，要买要卖，都按 25 元成交。',
      news[group],trade+(account.profit ? '最后'+difference(account.profit)+'。' : '最后不赚不亏。'),note)
  }
}
