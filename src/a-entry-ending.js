import {balance,decide,finish,total,variants} from './a-ledger.js'

const options = [
  ['找人借钱凑够数，付他 2,000 元，剩下的 3.8 万元全买这一只','用 4 万元买一家主板的同行','先不买'],
  ['全部卖掉','继续拿着']
]
const notes = [
  '还没有开始买，就先花掉了 2,000 元。这里涨跌更大，门槛就是在提醒这件事。',
  '同一个行业，在主板也能找到公司。',
  '你手里还是 4 万元。不买，也是一种选择。'
]

/** @type {import('./story-end.js').StoryModel} */
export const story = {
  title:'没有权限的那一只',variants,steps:2,
  frame(group,path) {
    const start = 40000
    const initial = balance(start,start,0,0)
    if (!path.length) return decide(path,options,initial,
      '小满买卖股票两年多了，手里有 4 万元，一年里用不到。他看中一只创业板的股票，可是他的平均资产不够 10 万元，还没有权限。你来替他决定。不算税和别的费用。','怎么办？',null)
    const [company,hold] = path
    const news = group ? '创业板那只一共涨了 25%，主板那只一共涨了 10%。' : '创业板那只一共跌了 40%，主板那只一共跌了 15%。'
    if (company===2) return finish(group,path,options,initial,news,notes[company])
    // 稿中只给投入额和累计涨跌幅，按整笔市值记账，不虚构股价和股数。
    const spent = start - (company===0 ? 2000 : 0)
    const rate = hold ? (group ? [25,10] : [-40,-15]) : [-18,-6]
    const now = spent*(100+rate[company])/100
    const account = {start,now,cash:hold===0 ? now : 0,value:hold===0 ? 0 : now,profit:now-start}
    if (path.length===1) return decide(path,options,account,
      '两个月后，创业板那只跌了 18%，主板那只跌了 6%。','手里有股票的：',null)
    const name = company ? '主板的同行' : '创业板那只股票'
    return finish(group,path,options,account,news,
      '你买了'+name+'，'+(hold ? '一直拿着。' : '两个月后全部卖掉了。')+total(account,' 4 万元'),notes[company])
  }
}
