import {chartStory} from './a-chart-model.js'

export const story = chartStory({
  title:'好消息的第二天',
  opening:'你有 1 万元，几个星期里用不到。一只股票昨天收在 10 元，最高到过 10.10 元。晚上公司公布了好消息。今天一开盘就是 10.60 元。不算税和费用。',
  prompt:'你怎么做？',
  first:['一开盘就按 10.60 元买 900 股','今天先看着'],price:10.60,sizes:[900,0],
  change:'今天最低 10.40 元，收在 10.80 元，留下了一个缺口。第二天早上还是 10.80 元。',
  sellPrompt:'已经买了的：',sell:['全部卖掉','继续拿着'],
  waitPrompt:'先看着的：',wait:['每天早上挂一张 10.10 元的单，等缺口补上再买 900 股','不买了'],
  quote:10.80,later:900,limit:10.10,filled:[true,false],
  when:'两个星期以后的事　',news:['第四天它跌回了 10 元，缺口补上了，后来又跌到了 9.30 元。','缺口一直没有补，它涨到了 12 元。'],
  close:[9.30,12],
  note(a,b,group) {
    if (!a) return '你买的时候，好消息已经涨了 6%。'
    if (b) return '你没有为了一个缺口去买，也没有为了它去等。'
    return group ? '你等的缺口没有补，每天挂的单子都没有成交。' : '缺口真的补上了，你也买到了，可是它没有在那里停下来。'
  }
})
