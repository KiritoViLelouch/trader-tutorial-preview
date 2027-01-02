import {another,balance,value,variants} from './a-chart-model.js'
import {format} from './story.js'

/** @type {import('./story-end.js').StoryModel} */
export const story = {
  title:'突然成交了很多',variants,steps:2,
  frame(group,path) {
    const original = 1000
    const half = original/2
    const start = value(10,original)
    const first = ['卖掉 500 股','都拿着']
    if (!path.length) return {
      story:'三个月前，你按 10 元买了 1,000 股。今天它涨到了 10.70 元，成交量是平常的四倍，没有看到公司的消息。不算税和费用。',
      prompt:'你怎么做？',choices:first,log:[],account:balance(start,0,original,10.70),
      order:i=>i ? null : {side:'sell',quantity:half,price:10.70,plainLanguage:true}
    }
    const [held,second] = path
    const log = [first[held]]
    const choices = held ? ['全部卖掉','继续拿着'] : ['按 10.40 元买回 500 股','不买回']
    const sold = held ? 0 : half
    const proceeds = value(10.70,sold)
    if (path.length===1) return {
      story:'一个星期以后，股价 10.40 元，成交量又变回了平常的样子。',
      prompt:held ? '都拿着的：' : '卖掉过 500 股的：',
      choices,log,account:balance(start,proceeds,original-sold,10.40),
      order:i=>i ? null : {side:held ? 'sell' : 'buy',quantity:held ? original : half,price:10.40,plainLanguage:true}
    }
    log.push(choices[second])
    // 负数代表卖出，正数代表买回。用同一次变动同时更新现金和持股。
    const change = second ? 0 : held ? -original : half
    const account = balance(start,proceeds-value(10.40,change),original-sold+change,group ? 11.60 : 9.60)
    const news = group ? '涨到了 11.60 元。' : '跌到了 9.60 元。'
    const action = held ?
      (second ? '你一直拿着' : '你按 10.40 元全部卖掉') :
      '你按 10.70 元卖掉了 500 股，'+(second ? '没有买回' : '又按 10.40 元买回 500 股')
    const summary = action+'，还剩 '+format(account.shares,'股')+'。最后比 1 万元'+
      (account.profit>0 ? '多了 ' : '少了 ')+format(Math.abs(account.profit))+'。'
    const note = held ?
      (second ? '成交突然变多，你没有动。当时没有人知道是为什么。' : '你赚到了 400 元，后面怎么走都和你没有关系了。') :
      (second ? '后面的涨和跌，只有一半算在你头上。' : '一来一回多了 150 元，股数没有变。')
    return {story:['一个月以后，'+news,summary,note].join('\n\n'),prompt:another(group),choices:[],log,account}
  }
}
