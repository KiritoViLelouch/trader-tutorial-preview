import {chartStory} from './a-chart-model.js'

export const story = chartStory({
  title:'三个指标，三句话',
  opening:'你有 1 万元，几个星期里用不到。一只股票现在 10 元。RSI 是 75，有人说“超买，该卖”。MACD 刚刚金叉，有人说“该买”。股价正贴着布林线的上边。不算税和费用。',
  prompt:'你怎么做？',
  first:['买 900 股','买 300 股','不买'],price:10,sizes:[900,300,0],
  change:'三天以后，股价 10.40 元，RSI 到了 80。',
  sellPrompt:'手里有股票的：',sell:['全部卖掉','继续拿着'],
  waitPrompt:'手里没有的：',wait:['按 10.40 元买 300 股','还是不买'],
  quote:10.40,later:300,
  when:'一个月以后，',news:['跌到了 9.20 元。','涨到了 12 元。'],close:[9.20,12],
  note(a,b) {
    const line = a===0 ? '三个指标说的不一样，你听了说买的那一个。' :
      a===1 ? '拿不准的时候，你买得少，涨跌也都小一点。' :
      b ? '说法不一样的时候，你可以不选。' : 'RSI 更高了，你反而买了。你看的已经不是指标，是它涨了。'
    return line+'\n\n两组开头的指标一模一样，后来却一涨一跌。'
  }
})
