import {balance,decide,finish,order,total,variants} from './a-ledger.js'

const news = ['跌到了 36 元。','涨到了 49 元。']

/** @type {import('./story-end.js').StoryModel} */
export const story = {
  title:'被套住以后',variants,steps:2,
  frame(group,path) {
    const [first,second] = path
    const options = [['都拿着','卖掉 100 股','全部卖掉'],[['全部卖掉','继续拿着'],['按 42 元买回 100 股','不买回'],['按 42 元买回 200 股','不买回']][first]]
    const start = 200 + 200*45
    if (!path.length) return decide(path,options,balance(start,200,200,45),'你有 200 股，当初按 50 元买的，现在每股 45 元，手里还有 200 元现金。今天一共是 9,200 元。不算税和费用。','你怎么做？',
      pick=>order('sell',pick*100,45))

    const sold = first*100
    const cash = 200 + sold*45
    const shares = 200 - sold
    if (path.length===1) return decide(path,options,balance(start,cash,shares,42),
      '一个月以后，股价是 42 元。',['都拿着的：','卖了 100 股的：','全部卖掉的：'][first],
      pick=>pick ? null : sold ? order('buy',sold,42) : order('sell',shares,42))

    const change = second ? 0 : sold || -shares
    const account = balance(start,cash-change*42,shares+change,group ? 49 : 36)
    const note = !sold ? (second ? '你没有动，股价走多少，你就跟着走多少。' : '你多等了一个月，少卖了 600 元。')
      : !second ? '卖和买之间跌了 3 元，这一段你躲过去了。后面的涨跌，还是要跟着走。'
      : sold===100 ? '涨跌都只剩一半。' : '这 9,200 元，后来和这只股票没有关系了。'
    return finish(group,path,options,account,news[group],total(account,'今天的 9,200 元'),note)
  }
}
