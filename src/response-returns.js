import {chapterReplies,pair,trail} from './response-scenes.js'
import {returns} from './returns.js'

export const returnsReplies = chapterReplies(returns,[
  trail('这笔买卖',['买入 10 元','最高 15 元','卖出 11 元']),
  pair('每股跌了 1 元',{朋友的建议:'100 股',实际买了:'1,000 股'}),
  pair('还没卖',{买入时:'6,000 元',现在值:'9,000 元'}),
  pair('同一段时间',{小林:'1,000 元赚 200 元',小陈:'10 万元赚 2,000 元'}),
  pair('都从 100 元开始',{甲:'跌 50% 再涨 60%',乙:'涨 2% 再涨 3%'})
])
