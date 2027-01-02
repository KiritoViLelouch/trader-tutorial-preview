import {twoTrades} from './a-two-trade.js'

export const story = twoTrades({
  title:'排队买涨停',
  intro:'你有 1 万元，几个月里用不到。昨天收在 20 元，今天一早就封在 22 元，买单排得很长，群里都在排队。不算税和费用。',
  prompt:'挂不挂单？',first:['挂 22 元买 400 股，8,800 元','挂 22 元买 200 股，4,400 元','不挂'],
  offers:[
    {price:22,shares:400,next:20,last:[17,24],pending:true},
    {price:22,shares:200,next:20,last:[17,24],pending:true}
  ],
  update:'下午它突然打开，挂着的单都按 22 元成交了，收在 20.80 元。第二天一开盘是 20 元。',
  holding:'买到的：',held:['全部卖掉','继续拿着'],
  waiting:'没有挂的：',waited:['花 8,000 元买 400 股','还是不买'],
  late:{stock:0,shares:400},
  news:['没有人再提它，跌到了 17 元。','公司接到了大订单，涨到了 24 元。'],
  comment(group,first,second) {
    if (first===2) return second ? '你看着别人排队，钱一分也没有少。' : group ? '你每股比排队的人便宜了 2 元，后来又碰上了大订单。' : '你每股比排队的人便宜了 2 元。便宜了，也还会再跌。'
    return '它封得死死的时候，你买不到。它打开往下掉的时候，你买到了。'+(!second ? '第二天一早你就认亏卖掉了，没有再等。' : group ? '后来它涨上去了，是因为订单。排队那天，没有人知道会有订单。' : '')
  }
})
