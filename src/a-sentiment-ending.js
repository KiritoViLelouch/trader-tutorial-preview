import {twoTrades} from './a-two-trade.js'

export const story = twoTrades({
  title:'群里最热闹的那一天',
  intro:'你有 1 万元，几个月里用不到。有一只股票连着涨停了三天，群里都在说它。今天又快要涨停，现在是 10 元。不算税和费用。',
  prompt:'买不买？',first:['买 800 股，花 8,000 元','买 300 股，花 3,000 元','不买'],
  offers:[
    {price:10,shares:800,next:9,last:[6.80,11.50]},
    {price:10,shares:300,next:9,last:[6.80,11.50]}
  ],
  update:'下午它没有收住，收在 9.20 元。今天买的不能卖。第二天早上开在 9 元，群里安静了很多。',
  holding:'买了的：',held:['全部卖掉','继续拿着'],
  waiting:'没有买的：',waited:['花 2,700 元买 300 股','还是不买'],
  late:{stock:0,shares:300},
  news:['没有人再说它，跌到了 6.80 元。','又热了起来，涨到了 11.50 元。'],
  comment(group,first,second) {
    if (first===2) return second ? '你看着别人热闹，钱一分也没有少。' : '你比昨天便宜了一成。便宜了，不等于跌完了。'
    if (!second) return '你一个早上就亏了一成，可是停下来了。'
    return group ? '这次又热起来了。那天早上，没有一点看得出来。' : '热的时候人人都说它，冷下来就没有人提了。'
  }
})
