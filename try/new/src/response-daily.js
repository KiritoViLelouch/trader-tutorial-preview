import {reply,steps,trail,pair} from './response-scenes.js'
import {candleScene} from './response-candles.js'
import {fromTrades} from './candle-math.js'
import {samples,tickets,today} from './candles.js'

const first = fromTrades(tickets.甲)
if (!first) throw Error('甲串缺少成交记录')
const yesterday = {price:12,label:'昨收'}
const dayChange = (title,caption)=>candleScene(title,today.rising,
  caption+'。最高、最低另给，算日变化只用昨收和今收。',yesterday)

/** @type {import('./response-scenes.js').ChapterReplies} */
export const dailyReplies = {
  1:{
    '两根一样':reply(candleScene('两串的四个价完全重合',first,''),
      '两根图一样。','只换了高低点的先后。'),
    '甲的顶更高':reply(candleScene('甲和乙的顶都在 13 元',first,''),
      '甲只是先到 13 元。','先到高处不代表更高。'),
    '乙的底更低':reply(candleScene('甲和乙的底都在 8 元',first,''),
      '乙只是先到 8 元。','甲晚一点也到过 8 元，两串的最低价相同。')
  },
  2:{
    '3 元':reply(candleScene('只量粗块上方的细线',samples.original,'15 − 12 ＝ 3 元'),
      '上面这段长 3 元。','粗块上边在 12 元，量到最高的 15 元为止。'),
    '6 元':reply(candleScene('从 9 元量起，粗块也进来了',samples.original,'9 到 12 元是实体'),
      '你把实体也算进去了。','只量上方细线要从 12 元起，到 15 元长 3 元。'),
    '15 元':reply(candleScene('从哪儿量到 15 元？',samples.original,'起点在 12 元'),
      '15 元是最高价。','量长度还得减去起点的 12 元，余下才是 3 元。')
  },
  3:{
    '涨 1 元':reply(dayChange('看看你从哪里量起','今开 9 元到今收 10 元'),
      '从今开算才涨 1 元。','和昨收 12 元比，今收 10 元是跌 2 元。'),
    '跌 2 元':reply(dayChange('从昨收量到今收','10 − 12 ＝ −2 元'),
      '比昨天跌 2 元。','比较两个收盘价，今天的开盘价不参与。'),
    '跌 3 元':reply(dayChange('先从昨收走到今开','开盘后又从 9 元走到 10 元'),
      '你量到开盘就停了。','再走到今收 10 元，和昨收 12 元相比跌 2 元。')
  },
  4:{
    '3 股':reply(steps('把三张成交小票翻开',['10 股','20 股','30 股']),
      '3 是成交笔数。','每笔都不止一股，要把三张上面的股数相加。'),
    '60 股':reply(trail('逐笔累计成交股数',['先有 10 股','再加 20 股','再加 30 股'],2),
      '三张小票都算对了。','每笔只记一次，没人接的 50 股没成交。'),
    '110 股':reply(pair('按有没有成交来分',{成交小票:'10、20、30 股',没人接手:'50 股'},1),
      '多算了没卖掉的 50 股。','它们只有卖出的意愿，没有对应的成交小票。'),
    '120 股':reply(pair('把买卖两边的小票对上',{买家收到:'第一笔 10 股',卖家交出:'同一批 10 股'}),
      '同一笔数了两次。','第一笔成交 10 股，买卖双方各有记录，成交量只加 10 股。')
  }
}
