import {balance,decide,finish,variants,order} from './a-ledger.js'
import {format} from './story.js'

const options = [['买 1,000 股，钱全用上','买 500 股，学费留着','不买'],['全部卖掉','继续拿着']]
const sizes = [1000,500,0]

/** @type {import('./story-end.js').StoryModel} */
export const story = {
  title:'下周一要用的钱',variants,steps:2,
  frame(group,path) {
    const start = 10000
    if (!path.length) return decide(path,options,balance(start,start,0,0),
      '今天是周四。你有 1 万元，其中 5,000 元下周一下午要交学费。一只股票 10 元，你很看好它。卖掉以后，钱要到下一个交易日才能转回银行。不算税和费用。',
      '今天买多少？',i=>order('buy',sizes[i],10))
    const [size,hold] = path
    const shares = sizes[size]
    const cash = start-10*shares
    if (shares && path.length===1) return decide(path,options,balance(start,cash,shares,9.20),
      '今天下午跌到了 9.50 元，今天买的卖不掉。周五早上是 9.20 元。','怎么办？',i=>i ? null : order('sell',shares,9.20))
    const news = group ? '周一早上涨到了 10.40 元。' : '周一早上跌到了 8.50 元。'
    const exit = hold ? (group ? 10.40 : 8.50) : 9.20
    const account = balance(start,cash+exit*shares,0,0)
    if (!shares) return finish(group,path,options,account,news,'你手里还是 1 万元，学费能按时交。')
    const note = size ? '学费那 5,000 元一直没有动，怎么涨跌都不会耽误。' :
      !hold ? '周五卖的钱，周一刚好能转出来，学费赶上了。' :
      '周一才卖，钱要周二才能转出来，学费赶不上了。'+(group ? '这次是赚了，可是学费还是晚了。' : '')
    return finish(group,path,options,account,news,'你按 10 元买了 '+format(shares,'股')+'，'+(hold?'周一':'周五')+
      '按 '+exit.toFixed(2)+' 元全部卖掉，'+(account.profit>0?'赚了 ':'亏了 ')+format(Math.abs(account.profit))+'。',note)
  }
}
