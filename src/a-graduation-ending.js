import {format} from './story.js'
import {balance,decide,difference,finish,order,variants} from './a-ledger.js'

const news = ['它跌到了 8 元。','它涨到了 18 元。']

/** @type {import('./story-end.js').StoryModel} */
export const story = {
  title:'第一次填那一栏',variants,steps:2,
  frame(group,path) {
    const [first,second] = path
    const amounts = [200,500,0]
    const shares = amounts[first]
    const options = [['填 3,000 元，买 200 股','填 7,500 元，买 500 股','填 0 元，接着用假的钱练'],shares ? ['照着写的，全部卖掉','再等等，等它回到 15 元'] : ['跳过这一步，直接看半年以后']]
    const start = 8000
    const budget = 3000
    if (!path.length) return decide(path,options,balance(start,start,0,15),'你练满了三个月，也都通过了。你有 8,000 元用不到的钱，写好了最多亏 3,000 元，按全部亏光来算。一只你看了很久的股票，现在 15 元，写好的条件也到了。不算税和费用。','你填多少？',
      pick=>order('buy',amounts[pick],15))

    const spent = shares*15
    const cash = start-spent
    const mark = balance(start,cash,shares,12)
    if (path.length===1) return decide(path,options,mark,
      '一个月以后，它跌到了 12 元。你的决策单写着：“跌到 12 元，就全部卖掉。”'+'现在亏了 '+format(-mark.profit)+'，离 3,000 元还差 '+format(budget+mark.profit)+'。',
      shares ? '买了的：' : '填 0 元的：',pick=>pick ? null : order('sell',shares,12))

    const sold = second ? 0 : shares
    const account = balance(start,cash+sold*12,shares-sold,group ? 18 : 8)
    const summary = '填了 '+format(spent)+'，'+(shares ? '买了 '+format(shares,'股')+
      (sold ? '，按 12 元卖掉。' : '，没有卖掉。')+'最后'+difference(account.profit) : '没有买卖，最后不赚不亏')+
      (account.profit < -budget ? '，亏损超过了 3,000 元。' : '，亏损没有超过 3,000 元。')
    const note = !shares ? '一分钱没有少，也没有赚。什么时候开始，你说了算。' : shares===500 ? '500 股要是全亏光，就是 7,500 元。不管这一次是赚是亏，填的时候，就已经超过你亏得起的了。'
      : sold ? '第一次用真钱，你亏了 600 元，也照着做了。后面不管涨还是跌，这一次都没有做错。' : group ? '这次赚了。可是写好的没有做，下一次会更难照着做。' : '写好的没有做，比照着卖多亏了 800 元。好在买得少，没有超过 3,000 元。'
    return finish(group,path,options,account,news[group],summary,note)
  }
}
