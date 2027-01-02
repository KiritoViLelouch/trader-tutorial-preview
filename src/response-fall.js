import {chapterReplies,pair,trail,ledger} from './response-scenes.js'
import {falling} from './holdings.js'

// 原来的节号 5 现在排在阅读顺序第三。
export const fallReplies = chapterReplies(falling,[
  ledger('都亏了钱',{小齐:'跌得心慌',小周:'说好跌到 8 元就卖',老吴:'早点赚回来'}),
  pair('每跌 1 元',{原来:'亏 6 元',又买了两股:'亏 8 元'}),
  trail('触发价 120 元',['122 元','跳到 114 元']),
  pair('跌到哪里就卖',{买以前:'还没有花钱',真跌到那里:'再等等'}),
  pair('跌到 100 元',{'只留 6 股':'亏 189 元','补到 11 股':'亏 265 元'})
])
