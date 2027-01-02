import {balance,decide,finish,order,variants} from './a-ledger.js'
import {format} from './story.js'

/** @type {import('./story-end.js').StoryModel} */
export const story = {
  title:'那张大单',variants,steps:2,
  frame(group,path) {
    const start = 20000
    const [wait,second] = path
    const options = [
      ['马上按 10 元买 1,000 股','先看着'],
      wait ? ['按 9.90 元买 1,000 股','不买'] : ['全部卖掉','继续拿着']
    ]
    if (!path.length) return decide(path,options,balance(start,start,0,0),
      '你有 2 万元，几个星期里用不到。一只股票现在 10 元，买一上突然出现了一张 8,000 手的大单。不算税和费用。',
      '你怎么做？',i=>i ? null : order('buy',1000,10))
    const held = wait ? 0 : 1000
    if (path.length===1) return decide(path,options,balance(start,start-10*held,held,9.90),
      '半小时以后，大单不见了，成交量几乎没有变，股价掉到 9.90 元。',wait ? '先看着的：' : '已经买了的，今天卖不掉。明天早上还是 9.90 元：',
      i=>i ? null : order(wait ? 'buy' : 'sell',1000,9.90))
    const news = group ? '涨到了 10.60 元。' : '跌到了 9.30 元。'
    if (wait && second) return finish(group,path,options,balance(start,start,0,0),news,
      '你手里还是 2 万元。','一张随时会撤的单子，没有让你急着动手。')
    const sold = !wait && !second
    const price = wait ? 9.90 : 10
    const account = balance(start,start-price*1000+(sold ? 9900 : 0),sold ? 0 : 1000,group ? 10.60 : 9.30)
    return finish(group,path,options,account,news,
      '你按 '+format(price)+'买了 1,000 股，'+(sold ? '按 9.90 元全部卖掉' : '一直拿着')+
      '，最后'+(account.profit>0?'赚了 ':'亏了 ')+format(Math.abs(account.profit))+'。',
      wait ? '大单撤了，你才看到，没有它撑着，价钱是多少。' : '你是看到大单才买的。大单一撤，你买的理由就没有了。')
  }
}
