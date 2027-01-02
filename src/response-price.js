import {chapterReplies,pair} from './response-scenes.js'
import {price} from './price.js'

export const priceReplies = chapterReplies(price,[
  pair('三天没人买',{你只肯出:'8 元',小岚要:'10 元'}),
  pair('茶铺一共 100 万股',{昨天最后一笔:'10 元',今天这笔:'12 元 × 100 股'}),
  pair('五个买家',{每人最多出:'9 元',最低卖价:'10 元'}),
  pair('茶铺股价从 12 元跌到 9 元',{去年利润:'6 万元',今年利润:'10 万元'}),
  pair('股价翻倍',{'5 元':'涨到 10 元','500 元':'涨到 1,000 元'})
])
