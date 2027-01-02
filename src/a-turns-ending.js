import {chartStory} from './a-chart-model.js'

export const story = chartStory({
  title:'第二次跌到 10 元',
  opening:'你有 1 万元，几个月里用不到。一只股票从 14 元跌到 10 元，反弹到 11 元，今天又回到了 10 元。群里说：“双底！”不算税和费用。',
  prompt:'你怎么做？',
  first:['按 10 元买 900 股','等它高过 11 元再说'],price:10,sizes:[900,0],
  change:'两个星期以后，收盘到了 11.20 元，真的高过了 11 元。',
  sellPrompt:'已经买了的：',sell:['全部卖掉','继续拿着'],
  waitPrompt:'在等的：',wait:['按 11.20 元买 800 股','不买'],
  quote:11.20,later:800,
  when:'三个月以后，',news:['跌到了 9 元。','涨到了 13 元。'],close:[9,13],
  note(a,b,group) {
    const line = !a ? '你买的时候，还没有人知道那是不是底。' :
      b ? '样子走完了，你还是可以不买。' : '你多等了两个星期，看得清楚了一点，每股多付了 1.20 元。'
    return line+(group ? '' : '\n\n它真的走出了双底，后来还是跌了。')
  }
})
