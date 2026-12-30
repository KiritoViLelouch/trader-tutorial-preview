import {amount,choice} from './tasks.js'
import {candleRecall,oneDay,threeParts,twoStarts,tradedShares} from './candles.js'

const priceOrder = {
  first:choice('成交价依次 6、9、5、8 元。本题用首尾两笔作开盘价和收盘价。按开高低收排，是哪一组？',
    ['6、9、5、8','6、8、5、9','5、9、6、8'],0,
    '第一笔 6 元，最后一笔 8 元。9 元最高，5 元最低。B 交换了最高价和收盘价，C 把最低价当成了第一笔。'),
  again:choice('成交价依次 8、6、10、7 元。本题用首尾两笔作开盘价和收盘价。按开高低收排，是哪一组？',
    ['8、7、6、10','8、10、6、7','6、10、8、7'],1,
    '先认出第一笔 8 元和最后一笔 7 元。最高 10 元，最低 6 元。A 把最后一笔放到了最高价的位置，C 换了开盘价和最低价。')
}

const upperHint = '上影＝最高价减去开盘价和收盘价中较高的一个。填整数。'
const upperShadow = {
  first:amount('开 12、收 8、最高 14、最低 6。上影几元？','元',2,upperHint,
    '实体上沿是开盘价 12 元，上影长 14 − 12 ＝ 2 元。从收盘价 8 元量出 6 元，连实体也量进去了。'),
  again:amount('开 9、收 13、最高 16、最低 7。上影几元？','元',3,upperHint,
    '这次收盘价更高。从 13 元量到 16 元，上影长 16 − 13 ＝ 3 元。从 9 元起量会多算 4 元。')
}

const lengthsHint = '开收之间的距离是实体。从开收中较低的价量到最低价是下影。都填整数。'
const flat = {
  first:{
    ...amount('开 10、收 10、高 12、低 7。实体和下影各几元？','元',0,lengthsHint,
      '开收同为 10 元，实体长 0 元。下影长 10 − 7 ＝ 3 元。12 − 7 得到的 5 元是整根的长度。'),
    columns:['实体','下影'],
    also:[amount('下影','元',3,'实体下沿减最低价。','开收重合也能有下影。从 10 元量到 7 元是 3 元，不能把上影也算进去。')]
  },
  again:{
    ...amount('开 8、收 8、高 11、低 6。实体和下影各几元？','元',0,lengthsHint,
      '开盘和收盘都在 8 元，实体长 0 元。下影长 8 − 6 ＝ 2 元。11 − 6 量的是整根。'),
    columns:['实体','下影'],
    also:[amount('下影','元',2,'实体下沿减最低价。','下影从 8 元量到 6 元，长 2 元。最高价 11 元在上方，用不上。')]
  }
}

const directions = {
  first:choice('昨收 20，今开 16 收 18。线形和一天的涨跌怎么写？',
    ['阳线且日跌','阳线且日涨','阴线且日跌'],0,
    '18 − 16 ＝ +2 元，收高于开，是阳线。18 − 20 ＝ −2 元，比昨收低，日跌。B 只看今开，C 只看昨收。'),
  again:choice('昨收 10，今开 14 收 12。线形和一天的涨跌怎么写？',
    ['阴线且日跌','阳线且日涨','阴线且日涨'],2,
    '12 − 14 ＝ −2 元，收低于开，是阴线。12 − 10 ＝ +2 元，和昨天收盘比却是涨的。')
}

const multipleHint = '先把今天实际成交的股数相加。倍数＝今天的成交量 ÷ 昨天的成交量。最多保留两位小数。'
const multiples = {
  first:amount('今日两笔成交 30、50 股，昨天全天 40 股。今天是昨天几倍？','倍',2,multipleHint,
    '（30 ＋ 50）÷ 40 ＝ 2 倍。算成 4 倍，把买方和卖方手里的同一张小票算了两次。'),
  again:amount('今日两笔成交 20、40 股，昨天全天 50 股。今天是昨天几倍？','倍',1.2,multipleHint,
    '今天共 60 股，60 ÷ 50 ＝ 1.2 倍。多出的 10 股是差额，求倍数时用全部 60 股去除。')
}

/** @type {import('./story.js').Unit} */
export const candleUnit = {
  intro:'看完小票，试着画出一天的价格。',
  recall:candleRecall,
  parts:{
    1:{...oneDay,activity:'candles',quiz:priceOrder},
    2:{...threeParts,activity:'candles',quiz:upperShadow},
    3:{...twoStarts,activity:'candles',quiz:directions},
    4:{...tradedShares,activity:'candles',quiz:multiples}
  },
  extraQuiz:[{topic:'开收相同时量两段',part:2,position:3,quiz:flat}],
  reflection:'只见开 10、高 13、低 8、收 11 元，能知道先到 8 还是先到 13 吗？请写出两种走法。',
  check:'不能。10→8→13→11 和 10→13→8→11 的四个价一样。阳线只能说明收盘高于开盘，无法说明当天先跌后涨。',
  secondReflection:{
    prompt:'只见开 8、高 12、低 6、收 9 元，先到 6 还是先到 12？请写出两种走法。',
    check:'仅凭这根图分不出先后。8→6→12→9 和 8→12→6→9 互换中间两笔，得到同一根日 K 线。'
  }
}
