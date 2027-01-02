import {twoTrades} from './a-two-trade.js'

export const story = twoTrades({
  title:'第一天，选哪一只',
  intro:'你有 1 万元，几个月里用不到。昨天，1 号涨停，5 号涨了 6%，成交最多。今天一开盘，1 号是 11 元，5 号是 20 元。不算税和费用。',
  prompt:'选哪一只？',first:['1 号，700 股，花 7,700 元','5 号，400 股，花 8,000 元','先不买，写下来再看'],
  offers:[
    {name:'1 号',price:11,shares:700,next:10.20,last:[8.50,13]},
    {name:'5 号',price:20,shares:400,next:23,last:[18,27]}
  ],
  update:'第五天，1 号跌到了 10.20 元，5 号涨到了 23 元，大家开始叫 5 号“龙头”。',
  holding:'买了的：',held:['全部卖掉','继续拿着'],
  waiting:'没有买的：',waited:['花 6,900 元买 300 股 5 号','还是不买'],
  late:{stock:1,shares:300},
  news:['这一组都冷了下来。1 号 8.50 元，5 号 18 元。','这一组又热了起来。1 号 13 元，5 号 27 元。'],
  comment(group,first,second) {
    if (first===2) return second ? '写下来的那一行还在，可以回去看看你当时猜的是谁。' : '等大家都叫它龙头，它每股已经贵了 3 元。'
    if (!first) return '第一天它最显眼。第五天，大家说的已经不是它了。'
    return '第一天你选它的时候，还没有人叫它龙头。'+(!group && second ? '龙头也会跌，它从 23 元跌到了 18 元。' : '')
  }
})
