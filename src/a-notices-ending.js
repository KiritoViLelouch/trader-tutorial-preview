import {format} from './story.js'
import {balance,decide,finish,order,total,variants} from './a-ledger.js'

const news = ['查出来账是假的，名字变成了 *ST，连着很多天跌停卖不掉，最后只有 0.80 元。','问题说清楚了，ST 去掉了，涨到了 3.30 元。']

/** @type {import('./story-end.js').StoryModel} */
export const story = {
  title:'名字前面多了两个字',variants,steps:2,
  frame(group,path) {
    const [first,second] = path
    const options = [['全部卖掉','卖掉 1,500 股','都拿着'],['全部卖掉','继续拿着']]
    const start = 3000*3
    const lots = [3000,1500,0]
    if (!path.length) return decide(path,options,balance(start,0,3000,2.90),'你有 3,000 股，当初按 3 元买的，花了 9,000 元。昨天晚上公司公告，账上有一些问题，正在查。不算税和费用。','今天早上，股价是 2.90 元。你怎么做？',
      pick=>order('sell',lots[pick],2.90))

    const sold = lots[first]
    const left = 3000-sold
    const cash = sold*2.90
    if (path.length===1 && left) return decide(path,options,balance(start,cash,left,2.60),
      '一个星期以后，名字前面加上了 ST，股价是 2.60 元。','手里还有的怎么办？',
      pick=>pick ? null : order('sell',left,2.60))

    const later = second===0 ? left : 0
    const account = balance(start,cash+later*2.60,left-later,group ? 3.30 : 0.80)
    const trades = [
      sold && '按 2.90 元卖掉 '+format(sold,'股'),
      later && '按 2.60 元卖掉 '+format(later,'股')
    ].filter(Boolean).join('，') || '没有卖掉'
    const note = first===0 ? '账有没有问题，你看不出来，所以你先走了。' : first===1 ? '拿不准，你先减掉了一半。'
      : later ? '' : group ? '这次没有大事。可是那天早上，公告里没有说会是哪一种。' : '等查清楚的时候，已经卖不掉了。'
    return finish(group,path,options,account,news[group],
      trades+'，还剩 '+format(account.shares,'股')+'。'+total(account,' 9,000 元'),note)
  }
}
