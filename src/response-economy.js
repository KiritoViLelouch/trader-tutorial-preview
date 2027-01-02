import {chapterReplies,pair} from './response-scenes.js'
import {economy} from './economy.js'

export const economyReplies = chapterReplies(economy,[
  pair('一年以后',{存银行:'113.30 元',合同:'110 元'}),
  pair('赚的钱',{以前:'10 个赚 20 元',现在:'9 个赚 18 元'}),
  pair('省着花',{水管漏了:'今天就得修',旧沙发:'还能再坐一年'})
])
