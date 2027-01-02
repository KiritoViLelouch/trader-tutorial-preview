import {chartStory} from './a-chart-model.js'

export const story = chartStory({
  title:'碰到线的那个早上',
  opening:'你有 1 万元，几个星期里用不到。你看中一只 20 元的股票，想好跌到 18 元就卖。不算税和费用。',
  prompt:'买多少？',
  first:['400 股，花 8,000 元','200 股，花 4,000 元'],price:20,sizes:[400,200],
  change:'三天以后的早上，公司出了坏消息，一开盘就是 17.20 元，18 元被跳过去了。',
  sellPrompt:'',sell:['马上全部卖掉','先不卖，再等一个月看看'],
  quote:17.20,stop:18,
  when:'一个月以后，',news:['跌到了 14.50 元。','涨回到了 21 元。'],close:[14.50,21],
  note(a,b,group) {
    if (!b) return '比算好的多亏了一点，可是你停下来了。'
    return group ? '这次等到了，可是那天早上，没有人知道会这样。' : '你想等它回来，它没有回来。'
  }
})
