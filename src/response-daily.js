import {chapterReplies,trail,pair} from './response-scenes.js'
import {candleScene} from './response-candles.js'
import {fromTrades} from './candle-math.js'
import {samples,tickets} from './candles.js'
import {candleUnit} from './candle-unit.js'

const first = fromTrades(tickets.甲)
if (!first) throw Error('甲串缺少成交记录')
export const dailyReplies = chapterReplies(candleUnit,[
  candleScene('甲和乙',first,''),
  candleScene('上影线、实体和下影线',samples.original,''),
  pair('今天收盘 10 元',{今天开盘:'9 元',昨天收盘:'12 元'}),
  trail('今天成交了三笔',['10 股','20 股','30 股'])
])
