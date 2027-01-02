import {format} from './story.js'
import {balance,decide,finish,order,total,variants} from './a-ledger.js'

const news = ['公司赚得少了，股价是 20 元。','公司赚得多了，股价是 28 元。']

/** @type {import('./story-end.js').StoryModel} */
export const story = {
  title:'分红以前，要不要赶着买？',variants,steps:2,
  frame(group,path) {
    const [first,second] = path
    const amounts = [400,200,0]
    const shares = amounts[first]
    const options = [['今天买 400 股，花 1 万元','今天买 200 股，花 5,000 元','分完红再买'],shares ? ['全部卖掉','继续拿着'] : ['花 9,400 元买 400 股','还是不买']]
    const start = 10000
    if (!path.length) return decide(path,options,balance(start,start,0,25),'你有 1 万元，一年多用不到。你看中的公司明天分红，每股发 1 元，今天收在 25 元。不算买卖的费用，只算分红的税。','怎么买？',
      pick=>order('buy',amounts[pick],25))

    const cash = start-shares*25
    const dividend = shares*1
    if (path.length===1) return decide(path,options,balance(start,cash+dividend,shares,23.50),
      '第二天减掉 1 元，应该从 24 元开始。一开盘却是 23.50 元，群里说：“主力在出货！”',shares ? '买了的：' : '还没有买的：',
      pick=>pick ? null : shares ? order('sell',shares,23.50) : order('buy',400,23.50))

    // 分红只算在除息前的持股上。翌日卖出才扣税，分完再买的不补发。
    const sold = !second ? shares : 0
    const bought = !shares && !second ? 400 : 0
    const tax = sold ? dividend*0.20 : 0
    const net = dividend-tax
    const principal = cash+(sold-bought)*23.50
    const account = balance(start,principal+net,shares+bought-sold,group ? 28 : 20)
    const summary = '股票值 '+format(account.shares*account.price)+'，现金 '+format(principal)+
      '，分到的钱'+(tax ? '扣掉 '+format(tax)+'税以后是 ' : '是 ')+format(net)+'。'+total(account)
    const note = sold ? '分红没有让你多赚。股价减了 1 元，开盘又低了 5 角，还多交了一点税。' : bought ? '你没有分到 1 元，可是每股少付了 1 元 5 角。' : shares ? '一年多以后，分红的 1 元已经不要紧了。要紧的是公司赚得多了还是少了。' : '这一段和你没有关系，钱还在。'
    const holdingTax = shares && !sold ? '（一直拿着的，拿了一年多，不用交。）' : ''
    return finish(group,path,options,account,news[group],summary,holdingTax,note)
  }
}
