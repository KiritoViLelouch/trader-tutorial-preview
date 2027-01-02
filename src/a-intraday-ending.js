import {chartStory} from './a-chart-model.js'

export const story = chartStory({
  title:'早上冲得很快',
  opening:'你有 1 万元，几个星期里用不到。一只主板的股票，昨天收在 10 元。今天开盘二十分钟，就冲到了 10.60 元，线很陡。不算税和费用。',
  prompt:'你怎么做？',
  first:['马上按 10.60 元买 900 股','先看着'],price:10.60,sizes:[900,0],
  change:'快收盘了，股价回到 10.20 元，今天的均价是 10.35 元。',
  sellPrompt:'已经买了的，今天卖不掉。第二天早上是 10.25 元：',sell:['全部卖掉','继续拿着'],
  waitPrompt:'先看着的：',wait:['按 10.20 元买 900 股','不买'],
  quote:10.25,later:900,latePrice:10.20,
  when:'一个星期以后，',news:['跌到了 9.70 元。','涨到了 11 元。'],close:[9.70,11],
  note(a,b) {
    if (!a) return '软件上写着今天涨 2%，可是你买得比今天的平均价还贵。'
    if (!b) return '你等线平下来才买，比早上便宜了 4 角。'
    return '线冲得很陡的时候，你没有跟着跑。后来是涨是跌，当时谁也不知道。'
  }
})
