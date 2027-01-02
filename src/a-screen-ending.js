import {twoTrades} from './a-two-trade.js'

export const story = twoTrades({
  title:'新股上市那天',
  intro:'你有 1 万元，几个月里用不到。一只新股发行价 12 元，你没有抽中。今天上市，一开盘就是 20 元，新闻都在说它。不算税和费用。',
  prompt:'买不买？',first:['买 400 股，花 8,000 元','买 200 股，花 4,000 元','不买'],
  offers:[
    {price:20,shares:400,next:16,last:[11,24]},
    {price:20,shares:200,next:16,last:[11,24]}
  ],
  update:'收盘是 17 元。今天买的不能卖。第二天一开盘是 16 元。',
  holding:'买了的：',held:['全部卖掉','继续拿着'],
  waiting:'没有买的：',waited:['花 8,000 元买 500 股','还是不买'],
  late:{stock:0,shares:500},
  news:['没有新的消息，跌到了 11 元，比发行价还低。','公司的新产品卖得很好，涨到了 24 元。'],
  comment(group,first,second) {
    if (first===2) return second ? '新闻说得再热闹，你的钱也没有动。' : '你每股比第一天的人便宜了 4 元，可是比抽中的人还贵 4 元。'
    return '抽中的人付了 12 元，你付了 20 元。同一只股票，你们的账不一样。'+(second ? '' : '头五天没有跌停价挡着，你没有再等。')
  }
})
