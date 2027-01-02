import {format} from './story.js'
import {balance,decide,difference,finish,order,variants} from './a-ledger.js'

const news = ['它往下走了，跌到 16 元。','它又涨了上去，到了 25 元。']

/** @type {import('./story-end.js').StoryModel} */
export const story = {
  title:'横着走了很久，它动了',variants,steps:3,
  frame(group,path) {
    const [wait,second,third] = path
    const options = [['先买 400 股，花 8,000 元','先等着，收盘高过 21 元才买'],wait ? ['条件到了，花 8,600 元买 400 股','贵了，不买了'] : ['赚 600 元，卖掉','它开始涨了，拿着'],['不涨了，卖掉','等它再涨上去']]
    const start = 10000
    if (!path.length) return decide(path,options,balance(start,start,0,20),'它在 20 元旁边，横着走了两个星期。你有 1 万元，几个月里用不到。你觉得它快要涨了，可是还没有涨。不算税和费用。','怎么做？',
      pick=>pick ? null : order('buy',400,20))

    const held = wait ? 0 : 400
    const cash = start-held*20
    if (path.length===1) return decide(path,options,balance(start,cash,held,21.50),
      '一个星期以后，它收在 21.20 元。第二天一开盘是 21.50 元。',wait ? '等着的：' : '买了的：',
      pick=>pick ? null : order(wait ? 'buy' : 'sell',400,21.50))

    const change = second ? 0 : wait ? 400 : -400
    const remaining = held+change
    const after = cash-change*21.50
    if (remaining && path.length===2) return decide(path,options,balance(start,after,remaining,19.80),
      '又过了一个星期，它跌回来了。第二天一开盘是 19.80 元。','还拿着的：',pick=>pick ? null : order('sell',remaining,19.80))

    const sold = third===0 ? remaining : 0
    const account = balance(start,after+sold*19.80,remaining-sold,group ? 25 : 16)
    const bought = wait ? remaining : held
    const summary = bought ? '按 '+format(wait ? 21.50 : 20)+'买了 400 股'+
      (account.shares ? '，没有卖掉。' : '，按 '+format(sold ? 19.80 : 21.50)+'卖掉。')+
      '最后'+difference(account.profit)+'。' : '没有买，也没有卖，最后不赚不亏。'
    const note = !bought ? '一分钱没有少。第二组涨了，是少赚，不是亏。' : !remaining ? '它刚动，你就走了。赚到的是你的，后面涨跌都和你没有关系。'
      : sold ? (wait ? '你等它涨了才买，它又跌了回来。这是跟着涨势买最常碰到的事。' : '它没有接着涨，你就走了。亏得不多。')
      : group ? '中间跌回来过，你拿住了。要是碰上第一组，同样的做法会亏很多。' : '它不涨了，你还在等。买的时候写好什么时候走，就不用等这么久。'
    return finish(group,path,options,account,news[group],summary,note)
  }
}
