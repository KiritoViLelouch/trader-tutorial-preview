import {format} from './story.js'
import {balance,decide,difference,finish,order,variants} from './a-ledger.js'

const news = ['它跌到了 19 元。','它涨到了 23 元。']

/** @type {import('./story-end.js').StoryModel} */
export const story = {
  title:'第一次做 T',variants,steps:2,
  frame(group,path) {
    const [first,second] = path
    const options = [['先卖 200 股','再买 200 股','不动，只看着'],[['贵了 9 角，也买回来','不买了，等它跌下来'],['卖掉旧的 200 股','先不卖，600 股都留着'],['没有要做的，直接看后来']][first]]
    const start = 5000+400*20
    const fee = 6
    if (!path.length) return decide(path,options,balance(start,5000,400,20.60),'你有 400 股和 5,000 元现金，昨天收在 20 元，一共 13,000 元。你打算长期拿着这 400 股。今天想试一次做 T。每成交一次付 6 元。','早上它涨到 20.60 元。怎么做？',
      pick=>pick===2 ? null : order(pick ? 'buy' : 'sell',200,20.60,{fee}))

    const morning = [-200,200,0][first]
    const cash = 5000-morning*20.60-(morning ? fee : 0)
    if (path.length===1) return decide(path,options,balance(start,cash,400+morning,21.50),
      '离收盘还有 5 分钟，它到了 21.50 元。',['先卖了的：','又买了的：','没有动的：'][first],
      pick=>pick || !morning ? null : order(morning>0 ? 'sell' : 'buy',200,21.50,{fee}))

    const closing = second ? 0 : -morning
    const price = group ? 23 : 19
    const account = balance(start,cash-closing*21.50-(closing ? fee : 0),400+morning+closing,price)
    const idle = 5000+400*price
    const trades = first===2 ? '今天没有买卖。' : options[0][first]+'，'+options[1][second]+'。'
    const summary = '现在有 '+format(account.shares,'股')+'，现金 '+format(account.cash)+
      '，比一开始'+difference(account.profit)+'。'+(morning ? '和一直不动的比，'+difference(account.now-idle)+'。' : '')
    const note = first===2 ? '一分费用也没有付。你和它一起涨，一起跌。'
      : !first ? (!second ? '做反了，少了 192 元。股票还是 400 股，和你本来想的一样。' : group ? '它没有跌下来。少拿的 200 股，就是少赚的那些钱。' : '这次少拿 200 股，反而少亏了。可是早上你说的是长期拿着。')
      : !second ? '这一次做成了，多了 168 元。两次买卖的方向都对，才有这一笔。' : group ? '涨了，多的 200 股也赚了。可是这不是做 T，是多买了。' : '本来想做 T，最后变成了多买。跌的时候，多的 200 股也在跌。'
    return finish(group,path,options,account,news[group],trades+summary,note)
  }
}
