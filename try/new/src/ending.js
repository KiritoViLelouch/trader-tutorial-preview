import {overnightStory} from './overnight-story.js'
import {delistingStory} from './delisting-story.js'
import {optionsStory} from './options-story.js'
import {graduationStory} from './graduation-story.js'
import {creditStory} from './credit-story.js'
import {conditionsStory} from './conditions-story.js'
import {gridStory} from './grid-story.js'
import {rulesStory} from './rules-story.js'
import {screenStory} from './screen-story.js'
import {leverageStory} from './leverage-story.js'
import {distributionsStory} from './distributions-story.js'
import {candidateStory} from './candidate-story.js'
import {phasesStory} from './phases-story.js'
import {tracesStory} from './traces-story.js'
import {payoutStory} from './payout-story.js'
import {rankingsStory} from './rankings-story.js'
import {queueingStory} from './queueing-story.js'
import {rotationStory} from './rotation-story.js'
import {leadersStory} from './leaders-story.js'
import {sentimentStory} from './sentiment-story.js'
import {climateStory} from './climate-story.js'
import {noticesStory} from './notices-story.js'
import {lockedStory} from './locked-story.js'
import {fundsStory} from './funds-story.js'
import {nightsStory} from './nights-story.js'
import {exitsStory} from './exits-story.js'
import {turnsStory} from './turns-story.js'
import {trendsStory} from './trends-story.js'
import {indicatorsStory} from './indicators-story.js'
import {averagesStory} from './averages-story.js'
import {tradesStory} from './trades-story.js'
import {patternsStory} from './patterns-story.js'
import {weekStory} from './week-story.js'
import {intradayStory} from './intraday-story.js'
import {quotesStory} from './quotes-story.js'
import {triggerStory} from './trigger-story.js'
import {settleStory} from './settle-story.js'
import {marketStory} from './market-story.js'
import {accessStory} from './access-story.js'
import {chargesStory} from './charges-story.js'
import {resaleStory} from './resale-story.js'
import {sessionStory} from './session-story.js'
import {entryStory} from './entry-story.js'
import {triggerAssumption} from './us.js'
import {reportStory} from './methods-story.js'
import {noonStory} from './habits-story.js'
import {linesStory} from './lines-story.js'
import {bulletinStory} from './bulletin.js'
import {operatingStory} from './economy-story.js'
import {quoteStory} from './pricing-story.js'
import {rivalStory,closingStory} from './business-stories.js'
import {priceBounds, tradeDelta} from './art-math.js'
import {repairStory,monthlyStory} from './investing-stories.js'
import {teaStory,weeklyStory,orderStory,monthlyFeesStory} from './foundation-stories.js'
import {startingStories} from './starting-stories.js'
import {tradingStories} from './trading-stories.js'
import {format} from './story.js'

/** @typedef {import('./story-end.js').StoryModel} StoryModel */
/** @typedef {import('./story-end.js').StoryFrame} Frame */

/** @returns {Frame} */
function sellInLine(index, choices) {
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
function night(index, choices) {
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
  F9:repairStory,
  F10:monthlyStory,
  'F11/1':rivalStory,
  'F11/2':closingStory,
  F12:quoteStory,
  F13:operatingStory,
  F14:bulletinStory,
  F15:linesStory,
  F16:noonStory,
  F17:reportStory,
  F2:teaStory,
  F4:weeklyStory,
  F5:orderStory,
  F6:monthlyFeesStory,
  A1:entryStory,
  A2:sessionStory,
  A3:resaleStory,
  A9:weekStory,
  A10:patternsStory,
  A11:tradesStory,
  A12:averagesStory,
  A13:indicatorsStory,
  A14:trendsStory,
  A15:turnsStory,
  A16:exitsStory,
  A17:lockedStory,
  A18:noticesStory,
  A19:climateStory,
  A20:sentimentStory,
  A21:leadersStory,
  A23:candidateStory,
  A24:phasesStory,
  A25:tracesStory,
  A26:payoutStory,
  A27:rankingsStory,
  A28:queueingStory,
  A29:screenStory,
  A30:rulesStory,
  A31:gridStory,
  A32:conditionsStory,
  A33:creditStory,
  A34:graduationStory,
  A22:rotationStory,
  A5:chargesStory,
  A6:quotesStory,
  A7:intradayStory,
  A4:{title:'哪天才轮到我？',variants:['每股 10 元','每股 20 元'],steps:3,frame:sellInLine},
  U1:accessStory,
  U2:marketStory,
  U4:settleStory,
  U5:triggerStory,
  U6:nightsStory,
  U7:fundsStory,
  U9:leverageStory,
  U10:optionsStory,
  U11:delistingStory,
  U12:overnightStory,
  U8:distributionsStory,
  U3:{title:'带多少股过夜？',variants:['第一晚','换一家公司'],steps:3,frame:night}
}
