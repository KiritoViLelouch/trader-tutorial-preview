import {balance,decide,finish,order,variants} from './a-ledger.js'
import {format} from './story.js'

const options = [['买 1,000 股','买 300 股'],['接着排队卖','不卖了，先拿着']]
const sizes = [1000,300]

/** @type {import('./story-end.js').StoryModel} */
export const story = {
  title:'连着两天跌停',variants,steps:2,
  frame(group,path) {
    const start = 10000
    if (!path.length) return decide(path,options,balance(start,start,0,0),
      '你看好一只主板股票，现在 10 元，手里有 1 万元，半年里用不到。不算税和费用。','买多少？',i=>order('buy',sizes[i],10))
    const [size,hold] = path
    const shares = sizes[size]
    const cash = start-10*shares
    const low = price=>Math.round(price*90)/100
    const third = low(low(10))
    if (path.length===1) return decide(path,options,balance(start,cash,shares,third),
      '一个星期后，晚上出了坏消息。第二天一开盘就跌停，收在 9 元，你报了单，没有卖掉。第三天早上，又是跌停。','怎么办？',
      i=>i ? null : order('sell',shares,third,{pending:true}))
    const news = group ? '第三天下午，跌停打开了一会儿，排队的人按 8.10 元卖掉了。没有卖的人，三个月后股价是 9.50 元。' :
      '第三天还是没有卖掉。排队的人，到第四天才按 7.29 元卖掉。没有卖的人，三个月后股价是 6 元。'
    const price = hold ? (group ? 9.50 : 6) : (group ? third : low(third))
    const account = balance(start,hold ? cash : cash+shares*price,hold ? shares : 0,price)
    const result = '你买了 '+format(shares,'股')+'，'+(hold ? '一直拿着，按三个月以后的价算' :
      '按 '+price.toFixed(2)+' 元卖掉')+'，最后亏了 '+format(-account.profit)+'。'
    return finish(group,path,options,account,news,result,
      size ? '同一件坏事，你手里还有 7,000 元没有受影响。' : '一家公司出事，你全部的钱都在里面。',
      hold ? (group ? '后来它涨回来了一些，你亏得少了。当时没有人知道。' : '后来它又跌了很多。') :
        (group ? '后来它涨回来了一些。排队的时候，没有人知道。' : '连着三天跌停，你想卖也卖不掉。'))
  }
}
