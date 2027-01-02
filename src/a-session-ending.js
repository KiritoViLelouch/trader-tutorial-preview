import {balance,decide,finish,variants} from './a-ledger.js'
import {format} from './story.js'

/** @type {import('./story-end.js').StoryModel} */
export const story = {
  title:'开盘以前的十分钟',variants,steps:2,
  frame(group,path) {
    const start = 6000
    const initial = balance(start,start,0,0)
    const [first,next] = path
    const options = [
      ['报 10.80 元买 500 股','报 10.20 元买 500 股','先看着'],
      first===2 ? ['报 10.20 元买 500 股','今天不买'] : ['撤掉','留着']
    ]
    if (!path.length) return decide(path,options,initial,
      '你有 6,000 元，想买 500 股。昨天收盘 10 元。不算税和费用。','9:17，软件上显示 10.80 元，好像很多人在抢。你怎么做？',null)
    if (path.length===1) return decide(path,options,initial,
      '9:19，一张很大的买单不见了，显示的价钱掉到了 10.15 元。',first===2 ? '先看着的：' : '已经报了单的：',null)
    const news = group ? '9:20 以后又来了很多买单，开盘价 10.60 元，这一天最低 10.40 元，收盘价 10.90 元。' : '开盘价 10.10 元，收盘价 9.70 元。'
    const cancelled = first!==2 && next===0
    const limit = cancelled || (first===2 && next===1) ? 0 : first===0 ? 10.80 : 10.20
    const open = group ? 10.60 : 10.10
    const shares = limit>=open ? 500 : 0
    const account = balance(start,start-shares*open,shares,group ? 10.90 : 9.70)
    const note = cancelled ? '9:20 以前还能撤。再晚一分钟，就撤不掉了。' :
      limit===10.80 ? '你报的是 10.80 元，付的是开盘价。' :
      limit && group ? '这一天最低也只到 10.40 元，比你报的高，所以一直没有买到。' : ''
    const result = shares ? '你按 '+open.toFixed(2)+' 元买到了 500 股，收盘时账面上'+
      (account.profit>0 ? '赚了 ' : '亏了 ')+format(Math.abs(account.profit))+'。' : '你手里还是 6,000 元。'
    return finish(group,path,options,account,news,result,note)
  }
}
