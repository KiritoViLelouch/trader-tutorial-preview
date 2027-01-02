import {chartStory} from './a-chart-model.js'

export const story = chartStory({
  title:'跌了一个月，来了一根锤头线',
  opening:'你有 1 万元，几个星期里用不到。一只股票从 13 元跌了一个月。今天最低到过 9.50 元，快收盘的时候又回到 10 元，下面留了一条长长的细线。不算税和费用。',
  prompt:'你怎么做？',
  first:['收盘前按 10 元买 900 股','再等三天看看'],price:10,sizes:[900,0],
  change:'三天以后，股价是 10.30 元。',
  sellPrompt:'已经买了的：',sell:['全部卖掉','继续拿着'],
  waitPrompt:'还在等的：',wait:['按 10.30 元买 900 股','不买'],
  quote:10.30,later:900,
  when:'一个月以后，',news:['跌到了 8.90 元。','涨到了 11.50 元。'],close:[8.90,11.50],
  note(a,b) {
    if (!a) return '你买的时候，只有一根 K 线。它说得出今天，说不出后面。'
    if (!b) return '多等三天，每股贵了 3 角，你看到的也只多了三天。'
    return '没有别的理由，你没有为了一根线去买。'
  }
})
