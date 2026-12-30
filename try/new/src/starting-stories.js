import {fiveMonths,stockBudget} from './cash-math.js'
import {format} from './story.js'
import {totalValue} from './price-math.js'

/** @typedef {import('./story-end.js').StoryFrame} Frame */
/** @typedef {import('./story-end.js').StoryModel} StoryModel */

const decisions = [
  {story:'小周有 6 万元存款，每月必要开销 6,000 元。她想开始买股票。公司最近在传裁员。',
    prompt:'应急金留几个月？',choices:['三个月，1.8 万元','六个月，3.6 万元']},
  {story:'',prompt:'信用卡还欠 8,000 元，年利率 15%。先还吗？',choices:['先还清','先不还，都留着投资']},
  {story:'群里的老师让她试转 1,000 元，三天后取回了 1,100 元。现在请她转 1 万元进“内部通道”。',
    prompt:'这 1 万元转不转？',choices:['转 1 万元','不转，退出这个群']},
  {story:'',prompt:'拿多少去买股票？',choices:['全部放进去','只放一半，另一半留着']}
]

/** @returns {Frame} */
function savings(index,choices) {
  const log = choices.map((pick,i)=>decisions[i].choices[pick])
  const step = decisions[choices.length]
  if (choices.length===3) {
    const {remaining} = stockBudget(choices)
    return {...step,story:'留好应急金以后，还剩 '+format(remaining)+'可以用。',log}
  }
  if (step) return {...step,story:step.story || '上一步选了“'+log.at(-1)+'”。',log}

  const result = fiveMonths(index,choices)
  const {gap,sale,cost,loss,interest,frozen,invested,spare,change} = result
  const story = index
    ? '她一直在上班，股票涨了 20%。这次放得多的人赚得多，因为没丢工作，股票也涨了。她做决定的时候并不知道会这样。结果好，不等于当初的安排就好。'
    : '小周丢了工作，五个月后才找到新的，这段时间股票跌了 40%。生活费要 3 万元，先用应急金和没投的钱，不够就按跌后的价钱卖股票补上。'
  if (!index) log[0] += gap ? '。五个月还差 '+format(gap)+'。' : '。够用五个月。'
  if (interest) log[1] += '。五个月多付约 '+format(interest)+'利息（8,000 × 15% × 5 ÷ 12）。'
  if (frozen) log[2] += '。这 1 万元取不出来。取回 1,100 元那一次，是为了让她放心转这 1 万元。'
  log[3] = '买了 '+format(invested)+'股票。'+(index
    ? '股票涨了 '+format(change)+'。'
    : sale ? '卖出 '+format(sale)+'补生活费。这部分当初花了 '+format(cost)+'，亏了 '+format(loss)+'。'
    : (gap ? '没投的 '+format(spare)+'够补差额，' : '')+'不用卖股票。')
  return {story,prompt:'换几个选择，再走一遍'+(index?'第一组':'第二组')+'。',choices:[],log}
}

const stalls = [
  {last:9, first:10, second:12, previous:4, guess:9, actual:6, count:1000},
  {last:14, first:15, second:18, previous:5, guess:7, actual:9, count:2000}
]

/** @returns {Frame} */
function town(index, choices) {
  const {last,first,second,previous,guess,actual,count} = stalls[index]
  const log = []
  if (!choices.length) return {
    story:'另看一家茶铺。最近一笔成交价是 ' + format(last) + '。两人各卖 1 股，一人要 ' + format(first) +
      '，另一人要 ' + format(second) + '。你来扮演第一位买家。',
    prompt:'先问要价低的那个人。你愿出多少？', choices:[format(last),format(first)],log
  }
  const bought = choices[0]===1
  const price = bought ? first : last
  const ask = bought ? second : first
  log.push((bought ? '按要价拿到 1 股。' : '卖家没答应。') + '屏幕显示 ' + format(price) + '。')
  if (choices.length === 1) return {
    story:'现在换你扮演新来的买家。最低的要价是 ' + format(ask) + '。茶铺去年赚了 ' + previous +
      ' 万元，大家原先以为今年能赚 ' + guess + ' 万元。',
    order:picked => picked ? {side:'buy',plainLanguage:true,quantity:1,price:ask} : null,
    prompt:'在公布消息前，你打算怎么办？', choices:['等一等','按 ' + format(ask) + '买 1 股'],log
  }
  const latest = choices[1] ? ask : price
  log.push((choices[1] ? '又成交了 1 股。' : '这一次没有成交。') + '最近一笔是 ' + format(latest) + '。')
  const gap = actual - guess
  const comparison = '比大家原先想的' + (gap < 0 ? '少' : '多') + '赚了 ' + Math.abs(gap) + ' 万元'
  if (choices.length === 2) return {
    story:'茶铺实际赚了 ' + actual + ' 万元，比去年多赚了 ' + (actual-previous) + ' 万元，' + comparison +
      '。还没有新成交，屏幕上仍是 ' + format(latest) + '。',
    prompt:'选一位卖家单独谈，谈成就按你的出价买一股。小周最低只肯按上次成交价卖，小林急用钱，少 1 元也肯卖。你怎么出价？',
    choices:['向小周出 ' + format(latest-1),'向小周出 ' + format(latest+1),'向小林出 ' + format(latest-1)],log
  }
  // 保留旧记录中 0（没成交）和 1（加价成交）的含义。
  const change = [0,1,-1][choices[2]]
  const final = latest + change
  const value = totalValue(final,count)
  const result = ['你少出 1 元，小周没同意。','你多出 1 元，小周接受了。','你少出 1 元，小林也愿意卖。'][choices[2]]
  log.push(result + '最近成交价 ' + format(final) + '。')
  if (choices.length === 3) return {
    story:'茶铺一共 ' + format(count,'股') + '。最近一笔成交价是 ' + format(final) + '。',
    prompt:'每股价钱乘总股数。现在的总市值是多少？', choices:[format(totalValue(final-1,count)),format(value)],log
  }
  log.push((choices[3] ? '算对了。' : '重新核对最后一笔。') + final + ' × ' + format(count,'股') + '，总市值 ' + format(value) + '。')
  return {
    story:'茶铺' + comparison + '。' + result + '消息可能让人改价，只有双方谈成了，屏幕才会显示新的成交价。',
    prompt:'回到第三步，都比当时的最近成交价 ' + format(latest) + '少出 1 元，分别问小周和小林。哪次会让股价下降？',choices:[],log
  }
}

/** @type {Record<string,StoryModel>} */
export const startingStories = {
  F1:{title:'同一个人，两种结局',variants:['第一组','第二组'],steps:4,frame:savings},
  F3:{title:'茶铺公布消息的下午',variants:['第一家茶铺','换一家茶铺'],steps:4,frame:town}
}
