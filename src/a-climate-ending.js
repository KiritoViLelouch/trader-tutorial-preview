import {balance,decide,finish,order,total,variants} from './a-ledger.js'

const news = ['每份只有 0.75 元，新闻改口说“熊市来了”。','每份涨到了 1.20 元。']

/** @type {import('./story-end.js').StoryModel} */
export const story = {
  title:'都说牛市来了',variants,steps:2,
  frame(group,path) {
    const [first,second] = path
    const options = [['一次买 1 万元','先买 5,000 元','先不买'],[['全部卖掉','继续拿着'],['再花 4,500 元买 5,000 份','不再买，拿着'],['花 9,000 元买 1 万份','还是不买']][first]]
    const start = 10000
    const amounts = [10000,5000,0]
    const fund = {name:'基金',piece:'份'}
    if (!path.length) return decide(path,options,balance(start,start,0,1),'你有 1 万元，一年里用不到。大盘已经涨了三个月，天天有人说牛市来了。有一只跟着大盘走的基金，每份 1 元。不算税和费用。','怎么买？',
      pick=>order('buy',amounts[pick],1,fund))

    const units = amounts[first]
    const cash = start-units
    if (path.length===1) return decide(path,options,balance(start,cash,units,0.90),
      '一个月以后，每份跌到了 0.90 元。',['买了 1 万元的：','买了 5,000 元的：','还没买的：'][first],
      pick=>pick ? null : first ? order('buy',10000-units,0.90,fund) : order('sell',units,0.90,fund))

    const change = second ? 0 : first ? 10000-units : -units
    const account = balance(start,cash-change*0.90,units+change,group ? 1.20 : 0.75)
    const note = first===0 ? (second ? '你听到牛市的时候，它已经涨了三个月。' : group ? '卖掉以后，它又涨了。' : '你少亏了 1,500 元。')
      : first===1 ? (second ? '你先试了一半，后来没有再加。涨了赚得少，跌了亏得也少。' : '第二次买的时候更便宜。可是，那时候你也不知道它还会不会跌。')
      : !second ? '你等到了便宜一成。再等下去会怎样，当时看不出来。' : group ? '你没有赚到这一段，也没有亏。' : '你没有亏。'
    return finish(group,path,options,account,news[group],total(account),note)
  }
}
