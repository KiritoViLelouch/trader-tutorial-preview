import {twoTrades} from './a-two-trade.js'

export const story = twoTrades({
  title:'上榜的第二天',
  intro:'你有 1 万元，几个月里用不到。昨天一只股票涨停，收在 20 元。龙虎榜上，一家有名的营业部买得最多。今天早上一开盘就是 21.50 元。不算税和费用。',
  prompt:'怎么做？',first:['马上买 400 股，花 8,600 元','挂 20.50 元买 400 股，等它便宜一点','不买'],
  offers:[
    {price:21.50,shares:400,next:20,last:[16.50,24]},
    {price:20.50,shares:400,next:20,last:[16.50,24],pending:true}
  ],
  update:'今天它掉了下来，20.50 元的也买到了，收在 20.40 元。晚上新的榜公布：那家营业部今天卖掉的，和昨天买的差不多一样多。第二天早上开在 20 元。',
  holding:'买了的：',held:['按 20 元全部卖掉','继续拿着'],
  waiting:'没有买的：',waited:['花 8,000 元买 400 股','还是不买'],
  late:{stock:0,shares:400},
  news:['没有人再说它了，跌到了 16.50 元。','又有别的人来买，涨到了 24 元。'],
  comment(group,first,second) {
    if (first===2) return second ? '你看完了两张榜，一分钱也没有动。' : '它卖得差不多了，你才买。后来怎么走，和它已经没有关系了。'
    return first ? '你没有抢，每股便宜了 1 元。可是它卖掉的消息，你也要等到晚上才知道。' : '你看到榜才来买。同一天，它就卖掉了。'
  }
})
