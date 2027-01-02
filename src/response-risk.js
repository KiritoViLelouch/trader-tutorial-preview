import {chapterReplies,pair,trail,ledger} from './response-scenes.js'
import {risk} from './risk.js'

export const riskReplies = chapterReplies(risk,[
  pair('股价跌到 80 元',{小林:'10 股，少了 200 元',小陈:'4 股，少了 80 元'}),
  trail('一股也没有再买',['600 元','股价翻了一倍','仓位 75%']),
  pair('最多能亏 1,000 元',{甲:'每股跌 5 元',乙:'每股跌 8 元'}),
  trail('手里的 6 股',['每股跌 20 元','少 120 元','还剩 60 元']),
  ledger('再买 3 股',{连手续费:'363 元',现金:'650 元',上限:'180 元'})
])
