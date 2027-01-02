import {twoTrades} from './a-two-trade.js'

export const story = twoTrades({
  title:'第一次照着战法做',
  intro:'你有 1 万元，几个月里用不到。你写好了规矩：“10 点在涨停价，就按涨停价买。第二天一开盘就卖。”今天早上 10 点，它正好在涨停价 11 元。不算税和费用。',
  prompt:'怎么做？',first:['买 800 股，花 8,800 元','买 300 股，花 3,300 元','先不买，记在纸上'],
  offers:[
    {price:11,shares:800,next:10.40,last:[8,12.50],pending:true},
    {price:11,shares:300,next:10.40,last:[8,12.50],pending:true}
  ],
  update:'两种都买到了。第二天一开盘是 10.40 元。',
  holding:'买了的：',held:['照规矩全部卖掉','再等等，看能不能回到 11 元'],
  waiting:'记在纸上的：',waited:['便宜了，花 8,320 元买 800 股','接着记在纸上'],
  late:{stock:0,shares:800},
  news:['它不再是龙头了，跌到 8 元。','它又涨了上去，到了 12.50 元。'],
  comment(group,first,second) {
    if (first===2) return second ? '一分钱没有花，你也记下了第一次。' : '便宜了 6 角。可是规矩里，没有写过可以这样买。'
    if (!second) return '这一次亏了，可是你知道了照着做是什么样。再记二十多次，才说得出它行不行。'
    return group ? '没有照着做，这次反而赚了。下次你会更不想照做。' : '规矩说开盘就卖，你在等 11 元。后来它没有回来。'
  }
})
