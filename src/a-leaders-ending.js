import {twoTrades} from './a-two-trade.js'

export const story = twoTrades({
  title:'最热的那一组',
  intro:'你有 1 万元，几个月里用不到。机器人这一组已经涨了三天。带头的晴虎是 20 元，同一组的石桥没有怎么涨，是 10 元。不算税和费用。',
  prompt:'买哪一只？',first:['晴虎 400 股，花 8,000 元','石桥 800 股，花 8,000 元','先不买'],
  offers:[
    {name:'晴虎',price:20,shares:400,next:23,last:[15,28]},
    {name:'石桥',price:10,shares:800,next:10.20,last:[8,11]}
  ],
  update:'一个星期以后，晴虎涨到了 23 元，石桥是 10.20 元。',
  holding:'买了的：',held:['全部卖掉','继续拿着'],
  waiting:'没有买的：',waited:['花 6,900 元买 300 股晴虎','还是不买'],
  late:{stock:0,shares:300},
  news:['大家不再谈机器人了。晴虎跌到了 15 元，石桥跌到了 8 元。','机器人还是很热。晴虎涨到了 28 元，石桥涨到了 11 元。'],
  comment(group,first,second) {
    if (first===2) return second ? '这一段和你没有关系，钱还在。' : '你看清楚了一些，每股也多付了 15%。'
    if (first===1) return !second ? '别人都在说晴虎，你赚到了 160 元。' : group ? '它跟上来了一点，可是慢得多。' : '它涨的时候跟得慢，跌的时候却没有躲开。'
    return !second ? '你赚到了一段。后来会怎样，卖的时候看不出来。' : group ? '它一直带头。一个月以前，你也不知道会是它。' : '热的时候涨得最快，冷的时候也跌得最快。'
  }
})
