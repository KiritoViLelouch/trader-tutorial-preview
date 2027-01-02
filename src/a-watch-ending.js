import {another,balance,result,value,variants} from './a-chart-model.js'
import {format} from './story.js'

/** @type {import('./story-end.js').StoryModel} */
export const story = {
  title:'只买到一部分',variants,steps:2,
  frame(group,path) {
    const start = 11000
    const original = 400
    const rest = 1000-original
    const paid = value(10,original)
    const first = ['撤掉，改成 10.10 元马上买到','不动，接着按 10 元等']
    if (!path.length) return {
      story:'你有 1.1 万元，几个星期里用不到。今天你要上班，早上挂了一张单：最高 10 元，买 1,000 股。不算税和费用。',
      prompt:'11:30，你看了一眼：买到了 400 股，股价已经到了 10.10 元。剩下的 600 股怎么办？',
      choices:first,log:[],account:balance(start,start-paid,original,10.10),
      order:i=>i ? null : {side:'buy',quantity:rest,price:10.10,plainLanguage:true}
    }
    const [wait,second] = path
    const log = [first[wait]]
    const choices = wait ? ['撤掉，只留 400 股','撤掉，按 10.25 元再买 600 股'] : ['全部卖掉','继续拿着']
    const noonShares = wait ? original : original+rest
    const noonCost = wait ? paid : paid+value(10.10,rest)
    if (path.length===1) return {
      story:'14:50，股价到了 10.25 元。',
      prompt:wait ? '接着等的，600 股还是没有买到：' : '已经买够的，明天才能卖。第二天早上还是 10.25 元：',
      choices,log,account:balance(start,start-noonCost,noonShares,10.25),
      order:i=>{
        if (!wait && !i) return {side:'sell',quantity:noonShares,price:10.25,plainLanguage:true}
        if (wait && i) return {side:'buy',quantity:rest,price:10.25,plainLanguage:true}
        return null
      }
    }
    log.push(choices[second])
    const added = wait && second ? rest : 0
    const sold = !wait && !second ? noonShares : 0
    const cost = noonCost+value(10.25,added)
    const quantity = noonShares+added
    const account = balance(start,start-cost+value(10.25,sold),quantity-sold,group ? 10.90 : 9.60)
    const news = group ? '涨到了 10.90 元。' : '跌到了 9.60 元。'
    const summary = '你一共买了 '+format(quantity,'股')+'，花了 '+format(cost)+'。'+
      (sold ? '按 10.25 元全部卖掉，' : '')+'最后'+result(account.profit)+'。'
    const note = !wait ? '多付了 60 元，换来了一定买到。' : second ?
      '等了半天，最后那 600 股，比中午还贵。' : '买得少，跌的时候亏得少，涨的时候也赚得少。'
    return {story:['两个星期以后，'+news,summary,note].join('\n\n'),prompt:another(group),choices:[],log,account}
  }
}
