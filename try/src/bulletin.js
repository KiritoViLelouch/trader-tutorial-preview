import {amount,choice} from './tasks.js'
import {money} from './numbers.js'
import {fromTrades,bodyEdges,compareCloses,lengths} from './candle-math.js'
import {averageVolume,compareVolume} from './volume-math.js'
import {bulletinChart} from './bulletin-chart.js'

const days = [
  {name:'甲',previous:12,open:10,high:14,low:8,closes:[11,13],history:[80,80,50]},
  {name:'乙',previous:10,open:13,high:15,low:9,closes:[10,12],history:[40,40,70]}
]
const orders = ['先高后低','先低后高']
const references = ['昨天全天','前三天平均']
const directions = ['多','少','一样多']
const closingShares = [10,30]

/** 未选的成交不写进小票，也不当成当日收盘。
 * @param {number} index @param {number} [order] @param {number} [closing] */
export function receipts(index,order,closing) {
  const day = days[index]
  const trades = [{price:day.open,shares:10}]
  if (order===undefined) return trades
  const prices = order===0 ? [day.high,day.low] : [day.low,day.high]
  for (const price of prices) trades.push({price,shares:order===0 ? 10 : 20})
  if (closing!==undefined) trades.push({price:day.closes[closing],shares:closingShares[closing]})
  return trades
}

/** @param {number} index @param {number} order @param {number} closing */
export function closingReport(index,order,closing) {
  const day = days[index]
  const trades = receipts(index,order,closing)
  const bar = fromTrades(trades.map(trade=>trade.price))
  const volume = trades.reduce((sum,trade)=>sum+trade.shares,0)
  const comparisons = [day.history.at(-1),averageVolume(day.history)].map((shares,i)=>{
    const {difference} = compareVolume(volume,shares)
    const answer = difference>0 ? 0 : difference<0 ? 1 : 2
    const change = difference===0 ? directions[answer] : directions[answer]+' '+Math.abs(difference)+' 股'
    return {shares,difference,answer,text:'和'+references[i]+'的 '+shares+' 股比，'+change+'。'}
  })
  return {trades,bar,volume,comparisons,...lengths(bar),...compareCloses(bar,day.previous)}
}

/** @param {ReturnType<typeof closingReport>} report @param {number} reference */
function questions(report,reference) {
  const {bar,upper,body,lower,previous,change,comparisons} = report
  const {top,bottom} = bodyEdges(bar)
  const selected = comparisons[reference]
  return [
    amount('上影','元',upper,'最高减实体上沿。',
      '从实体上沿量到最高，'+bar.high+' − '+top+' ＝ '+upper+' 元。'),
    amount('实体','元',body,'上沿减下沿。',
      '只量开盘与收盘之间的距离，'+top+' − '+bottom+' ＝ '+body+' 元。'),
    amount('下影','元',lower,'实体下沿减最低。',
      '从最低量到实体下沿，'+bottom+' − '+bar.low+' ＝ '+lower+' 元。'),
    amount('比昨收每股变了多少？','元',change,
      '今收减昨收，填整数。跌填负数，没变填 0。',
      '从昨收 '+previous+' 元起算，'+bar.close+' − '+previous+' ＝ '+money(change,0,true)+' 元。'),
    choice('今天的成交量比'+references[reference]+'呢？',directions,selected.answer,
      '把四张小票的股数各加一次，共 '+report.volume+' 股。'+selected.text)
  ]
}

/** @type {import('./story-end.js').StoryModel} */
export const bulletinStory = {
  title:'给收盘小报配图',steps:3,variants:days.map(day=>day.name),
  frame(index,choices) {
    const day = days[index]
    const [order,closing,reference] = choices
    const trades = receipts(index,order,closing)
    const figure = () => bulletinChart(trades)
    const log = []
    const yesterday = day.name+'昨收 '+day.previous+' 元。'
    if (order===undefined) return {
      story:yesterday+'今天开盘 '+day.open+' 元，成交 10 股。你给小报配图，来一笔就记一笔。',
      figure,prompt:'先收到哪两笔成交？',
      choices:['先高后低，每笔 10 股','先低后高，每笔 20 股'],log
    }
    const first = trades[1]
    const next = trades[2]
    const partial = trades[0].shares+first.shares+next.shares
    log.push(orders[order]+'。开盘 '+day.open+' 元成交 10 股，接着 '+first.price+' 元、'+next.price+
      ' 元各成交 '+first.shares+' 股，累计 '+partial+' 股。')
    if (closing===undefined) return {
      story:yesterday+'已收到三张小票。还差收盘那一笔，先别画实体。',
      figure,prompt:'哪张是最后一笔小票？',
      choices:day.closes.map((price,i)=>price+' 元成交 '+closingShares[i]+' 股'),log
    }
    const report = closingReport(index,order,closing)
    const {bar,kind,change,volume,upper,body,lower,comparisons} = report
    log.push('收盘 '+bar.close+' 元成交 '+trades[3].shares+' 股。全天 '+partial+' ＋ '+trades[3].shares+' ＝ '+volume+' 股。')
    const history = '前三天依次成交 '+day.history.join('、')+' 股。平均每天（'+day.history.join(' ＋ ')+'）÷ 3 ＝ '+comparisons[1].shares+' 股。'
    if (reference===undefined) return {
      story:yesterday+'今天开在 '+day.open+' 元，收在 '+bar.close+' 元。'+history,
      figure,prompt:'小报想和哪一天比？',choices:references,log
    }
    log.push('选了「'+references[reference]+'」作参照，共 '+comparisons[reference].shares+' 股。')
    const other = receipts(index,1-order,closing)
    const gap = Math.abs(volume-other.reduce((total,trade)=>total+trade.shares,0))
    const help = {id:'F14',part:2,label:'回看三段'}
    return {
      story:yesterday+'昨天全天成交 '+comparisons[0].shares+' 股，前三天平均 '+comparisons[1].shares+' 股。',
      figure:compared=>bulletinChart(trades,compared ? other : undefined),
      prompt:'补齐三段，再用「'+references[reference]+'」比股数。',choices:[],log,
      readings:{count:3,hint:'上影从上沿量到最高，实体量开收之间，下影从最低量到下沿。填整数。'},
      checks:questions(report,reference),
      help:[help,help,help,{id:'F14',part:3,label:'回看两个起点'},{id:'F14',part:4,label:'回看成交量'}],
      passedText:'上影 '+upper+' 元，实体 '+body+' 元，下影 '+lower+' 元。'+
        (kind==='阳线'?'收高于开，是阳线。':'收低于开，是阴线。')+
        (change===0?'和昨收一样。':'比昨收每股变化 '+money(change,0,true)+' 元。'),
      findings:['全天成交 '+volume+' 股。'+comparisons[0].text+comparisons[1].text,
        '对照图只换中间两笔的先后和股数。两根日 K 线一样，成交量却差了 '+gap+' 股。'],
      swap:{label:'换成'+orders[1-order],choices:[1-order,closing,reference],
        note:'保留收盘小票和参照，换中间两笔试试。'}
    }
  }
}
