import {balance,decide,finish,variants} from './a-ledger.js'
import {format} from './story.js'

const options = [
  ['一次买完','分成 5 次，每次 2,000 元（假设 5 次的价钱都一样）'],
  ['忍住不动','每次都来回一遍']
]
const tax = amount=>amount*5/10000
const commission = amount=>Math.max(5,tax(amount))

/** @type {import('./story-end.js').StoryModel} */
export const story = {
  title:'同样的 1 万元',variants,steps:2,
  frame(group,path) {
    const start = 10000
    if (!path.length) return decide(path,options,balance(start,start,0,0),
      '你有 1 万元，打算全部买一只股票，拿一年。付费用的钱另外放着，不算在这 1 万元里。佣金是万分之 5，每笔最少 5 元，卖的时候再交万分之五的税。过户费很少，这里不算。中间每来回一遍，都按 1 万元来算费用。','怎么买？',null)
    const [split,repeat] = path
    const batches = split ? 5 : 1
    const buy = batches*commission(start/batches)
    // 按稿中固定成交额单列累计费用，卖出时一并从所得中扣除。
    if (path.length===1) return decide(path,options,{start,now:start-buy,cash:0,value:start,fees:buy},
      '这一年里，有 10 次你都想先卖掉，','再马上按同样的价钱买回来。',null)
    const change = start*(group ? -5 : 5)/100
    const sale = start+change
    const fees = buy + repeat*10*(2*commission(start)+tax(start)) + commission(sale)+tax(sale)
    const account = balance(start,sale-fees,0,0)
    const outcome = '股价让你'+(group ? '亏了 ' : '赚了 ')+format(Math.abs(change))+'，费用一共付了 '+fees.toFixed(2)+
      ' 元，最后'+(account.profit>0 ? '赚了 ' : '亏了 ')+Math.abs(account.profit).toFixed(2)+' 元。'
    return finish(group,path,options,account,group ? '股价比买的时候跌了 5%。' : '股价比买的时候涨了 5%。',outcome,
      split ? '分开买，多付了 20 元佣金。' : '',
      repeat ? '10 次来回，一共多付了 150 元，股票一股也没有多。' : '',
      !split && !repeat ? '你只付了一次买、一次卖的费用。' : '')
  }
}
