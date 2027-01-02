import {story as U12} from './u-overnight-ending.js'
import {story as U11} from './u-delisting-ending.js'
import {story as U10} from './u-options-ending.js'
import {story as U9} from './u-leverage-ending.js'
import {story as U8} from './u-distributions-ending.js'
import {story as U7} from './u-funds-ending.js'
import {story as U6} from './u-nights-ending.js'
import {story as U5} from './u-trigger-ending.js'
import {story as U4} from './u-settle-ending.js'
import {story as U3} from './u-halts-ending.js'
import {story as U2} from './u-market-ending.js'
import {story as U1} from './u-access-ending.js'
import {story as A1} from './a-entry-ending.js'
import {story as A2} from './a-session-ending.js'
import {story as A3} from './a-resale-ending.js'
import {story as A4} from './a-china-ending.js'
import {story as A5} from './a-charges-ending.js'
import {story as A6} from './a-quotes-ending.js'
import {story as A7} from './a-intraday-ending.js'
import {story as A8} from './a-watch-ending.js'
import {story as A9} from './a-week-ending.js'
import {story as A10} from './a-patterns-ending.js'
import {story as A11} from './a-trades-ending.js'
import {story as A12} from './a-averages-ending.js'
import {story as A13} from './a-indicators-ending.js'
import {story as A14} from './a-trends-ending.js'
import {story as A15} from './a-turns-ending.js'
import {story as A16} from './a-exits-ending.js'
import {story as A17} from './a-locked-ending.js'
import {story as A18} from './a-notices-ending.js'
import {story as A19} from './a-climate-ending.js'
import {story as A20} from './a-sentiment-ending.js'
import {story as A21} from './a-leaders-ending.js'
import {story as A22} from './a-rotation-ending.js'
import {story as A23} from './a-candidate-ending.js'
import {story as A24} from './a-phases-ending.js'
import {story as A25} from './a-traces-ending.js'
import {story as A26} from './a-payout-ending.js'
import {story as A27} from './a-rankings-ending.js'
import {story as A28} from './a-queueing-ending.js'
import {story as A29} from './a-screen-ending.js'
import {story as A30} from './a-rules-ending.js'
import {story as A31} from './a-grid-ending.js'
import {story as A32} from './a-conditions-ending.js'
import {story as A33} from './a-credit-ending.js'
import {story as A34} from './a-graduation-ending.js'
import {riskStory,fallStory,basketStory,quarterStory} from './investment-endings.js'
import {triggerAssumption} from './us.js'
import {tomorrowStory,supportStory,planStory,methodStory} from './trading-endings.js'
import {companyStory,offerStory,newsStory} from './business-endings.js'
import {priceBounds, tradeDelta} from './art-math.js'
import {teaStory,weeklyStory,orderStory,monthlyFeesStory} from './foundation-stories.js'
import {startingStories} from './starting-stories.js'
import {tradingStories} from './trading-stories.js'
import {format} from './story.js'

/** @typedef {import('./story-end.js').StoryModel} StoryModel */
/** @typedef {import('./story-end.js').StoryFrame} Frame */

/** @returns {Frame} */
export function sellInLine(index, choices) {
  const paid = index ? 20 : 10
  const start = paid * 100
  const first = priceBounds(paid,10).low
  const second = priceBounds(first,10).low
  const log = []
  if (!choices.length) return {
    account:{start,now:start,note:'昨收计值，持股 100 股'},
    story:'这笔另算。上周以每股 ' + format(paid) + '买了沪深主板股票 100 股，起始 ' + format(start) +
      '。昨收 ' + format(paid) + '。今天开盘跌停，限制 10%。不计税费。',
    prompt:'今天的最低卖价是多少？',choices:[format(first),format(second)],log
  }
  log.push((choices[0] ? '要从昨天收盘算。' : '算对了。') + format(paid) + ' × 0.9 ＝ ' + format(first) + '。')
  if (choices.length === 1) return {
    account:{start,now:first*100,day:1,note:'持股 100 股，按跌停价估算'},
    story:'已有 200 股等着卖。上午没有买家，又有 400 股加入。下午才有人来买，一共只接下 400 股。按加入顺序成交，没人退出。',
    order:picked => ({side:'sell',quantity:100,price:first,pending:true,
      description:picked ? '中午前挂单，排到 600 股后面。' : '开盘挂单，排到 200 股后面。'}),
    prompt:'回到早上，选一个挂单时间。',choices:['紧跟开盘的 200 股','中午前排到 600 股后面'],log
  }
  const filled = choices[1] === 0
  log.push(filled ? '前面 200 股卖完，轮到你的 100 股，成交。' : '还剩 200 股排在你前面，今天没卖掉。')
  const exit = filled ? first : second
  const balance = {start,now:exit*100,day:2,note:'现金 '+format(exit*100)+'，持股 0 股'}
  const loss = -tradeDelta(paid,exit,100)
  if (choices.length === 2) return {
    account:balance,
    story:'当天收在 ' + format(first) + '。第二天又跌停，价钱是 ' + format(second) + '。' +
      (filled ? '你的股票昨天已经卖掉了。' : '你重新挂单，这次有人买走了全部 100 股。') +
      '现有现金 ' + format(balance.now) + '，持股 0 股。',
    prompt:'按真正卖掉的价格，你一共亏了多少？',
    choices:[format(-tradeDelta(paid,first,100)),format(-tradeDelta(paid,second,100))],log
  }
  log.push('按 ' + format(exit) + '卖掉，收回 ' + format(exit * 100) + '。')
  return {
    account:balance,
    story:(choices[2] === choices[1] ? '算对了。' : '先找成交的那一天。') +
      '原来花了 ' + format(100 * paid) + '，收回 ' + format(exit * 100) + '，实际亏了 ' + format(loss) + '。',
    prompt:'回去换一次挂单时间。两天的价格都没变，为什么亏的钱变了？',choices:[],log
  }
}

/** @returns {Frame} */
export function night(index, choices) {
  const open = index ? 27 : 41
  const close = index ? 30 : 50
  const count = choices[0] ? 20 : 5
  const planned = close - (choices[1] ? 2 : 1)
  const log = []
  if (!choices.length) return {
    story:'收盘前，你按每股 ' + format(close,'美元') + '买入，股价没再变。这次先不算税费。',
    order:picked => ({side:'buy',quantity:picked ? 20 : 5,price:close,unit:'美元'}),
    prompt:'带多少股过夜？',choices:['5 股','20 股'],log
  }
  log.push('买了 ' + count + ' 股，付出 ' + format(count*close,'美元') + '。')
  if (choices.length === 1) return {
    account:{start:count*close,now:count*close,day:1,unit:'美元'},
    story:'你设好一个条件，明天只要到达或跌破指定价格，就开始卖出全部股票。'+triggerAssumption,
    prompt:'哪一个价格启动卖出？',choices:[format(close-1,'美元'),format(close-2,'美元')],log
  }
  const balance = {start:count*close,now:count*open,day:2,unit:'美元'}
  const estimate = -tradeDelta(close,planned,count)
  const actual = -tradeDelta(close,open,count)
  log.push('你写了 ' + format(planned,'美元') + '。按这个价估算，会亏 ' + format(estimate,'美元') + '。')
  const answers = [format(estimate,'美元'),format(actual,'美元')]
  if (choices.length === 2) return {
    account:balance,
    story:'天亮了。第一笔直接到了 ' + format(open,'美元') + '，你的 ' + count + ' 股也全按这个价卖掉。',
    prompt:'这次实际亏了多少？',choices:answers,log
  }
  log.push('实际每股亏了 ' + format(close-open,'美元') + '，共亏 ' + format(actual,'美元') + '。')
  return {
    account:balance,
    story:(choices[2] ? '算对了。' : '别用启动时写的价格来算。') + '实际比原来估计的多亏 ' + format(actual-estimate,'美元') + '。',
    prompt:'先只换启动价格，再只换股数。哪一种能改变这次实际亏掉的钱？',choices:[],log
  }
}

/** @type {Record<string, StoryModel>} */
export const endings = {
  ...startingStories, ...tradingStories,
  F7:riskStory,
  F8:fallStory,
  F9:basketStory,
  F10:quarterStory,
  F11:companyStory,
  F12:offerStory,
  F13:newsStory,
  F14:tomorrowStory,
  F15:supportStory,
  F16:planStory,
  F17:methodStory,
  F2:teaStory,
  F4:weeklyStory,
  F5:orderStory,
  F6:monthlyFeesStory,
  A1,
  A2,
  A3,
  A4,
  A5,
  A6,
  A7,
  A8,
  A9,
  A10,
  A11,
  A12,
  A13,
  A14,
  A15,
  A16,
  A17,
  A18,
  A19,
  A20,
  A21,
  A22,
  A23,
  A24,
  A25,
  A26,
  A27,
  A28,
  A29,
  A30,
  A31,
  A32,
  A33,
  A34,
  U1,
  U2,
  U4,
  U5,
  U6,
  U7,
  U9,
  U10,
  U11,
  U12,
  U8,
  U3,
}
