import {balance,decide,finish,order,total,variants} from './a-ledger.js'

const news = ['公司少赚了很多，股价只有 9 元。群已经没有了。','公司找到了新的客户，股价回到 15 元。群里说：“看，我早就说是洗盘。”']

/** @type {import('./story-end.js').StoryModel} */
export const story = {
  title:'群里说“主力在洗盘”',variants,steps:2,
  frame(group,path) {
    const [first,second] = path
    const options = [['全部卖掉','继续拿着','再花 1,400 元买 100 股'],['全部卖掉','继续拿着']]
    const start = 10000
    if (!path.length) return decide(path,options,balance(start,2000,500,14),'你有 1 万元。你按 16 元买了 500 股，花了 8,000 元，还有 2,000 元现金。不算税和费用。','一个星期以后，跌到了 14 元。群里说：“主力在洗盘，别被吓走。”',
      pick=>pick===0 ? order('sell',500,14) : pick===2 ? order('buy',100,14) : null)

    const change = [-500,0,100][first]
    const shares = 500+change
    const cash = 2000-change*14
    if (shares && path.length===1) return decide(path,options,balance(start,cash,shares,12.50),
      '又过了一个星期，公司公告丢了最大的客户。今天早上是 12.50 元，群里说：“这是最后一洗。”',
      '手里还有的怎么办？',pick=>pick ? null : order('sell',shares,12.50))

    const sold = second===0 ? shares : 0
    const account = balance(start,cash+sold*12.50,shares-sold,group ? 15 : 9)
    const note = !shares ? '群里怎么说都有道理，你没有等。' : sold ? '丢了客户是查得到的事，你看到它，就走了。'
      : group ? '这次它回来了一些。是因为有了新客户，不是因为谁洗了什么。' : '从 14 元到 9 元，每一步都有人说是洗盘。'
    return finish(group,path,options,account,news[group],total(account),note,change>0 ? '跌的时候加钱，是因为群里的一句话。' : '')
  }
}
