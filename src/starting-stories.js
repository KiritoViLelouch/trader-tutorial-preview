import {format} from './story.js'
import {totalValue} from './price-math.js'

/** @typedef {import('./story-end.js').StoryFrame} Frame */
/** @typedef {import('./story-end.js').StoryModel} StoryModel */

const budgets = [
  {savings:10000, rent:2500, monthly:2000, demand:300, loss:500},
  {savings:8000, rent:2000, monthly:1500, demand:600, loss:800}
]

/** @returns {Frame} */
function moving(index, choices) {
  const {savings,rent,monthly,demand,loss} = budgets[index]
  const log = []
  if (!choices.length) return {
    story:'快搬家了。你手里有 ' + format(savings) + '，先交这次房租 ' + format(rent) +
      '。从下个月算，没收入时每月连房租要花 ' + format(monthly) + '。',
    prompt:'想另留多少钱应急？这只是两种打算。', choices:['留两个月','留三个月'],log
  }
  const months = choices[0]+2
  const reserve = months*monthly
  const spare = savings-rent-reserve
  log.push('留出 ' + format(reserve) + ' 应急，扣掉这次房租，还剩 ' + format(spare) + '。')
  if (choices.length === 1) return {
    story:'你还有一笔借款，今天还只要 1,000 元，下个月还要 1,100 元。余下的 ' + format(spare) + ' 里得先扣出这笔钱。',
    prompt:'按哪一天还来安排？', choices:['今天还清','留好钱，下月还'],log
  }
  const bill = choices[1] ? 1100 : 1000
  const left = spare-bill
  log.push((choices[1] ? '多留 100 元付利息' : '今天还清，省了 100 元利息') + '，剩 ' + format(left) + '。')
  if (choices.length === 2) return {
    story:'群里发来的软件上有一笔“赠金”。想取钱得另交 ' + format(demand) + '。手边没安排用途的只剩 ' + format(left) + '。',
    prompt:'模拟一次你的处理，页面不会真的转钱。', choices:['停下来，另外查证','按对方的话再付一笔'],log
  }
  const paid = choices[2] ? demand : 0
  const remaining = left-paid
  log.push((paid ? '对方收了 ' + format(paid) + ' 就失联了。' : '没再付钱。') +
    (remaining<0 ? '原先留的钱也少了 ' + format(-remaining) + '。' : '还剩 ' + format(remaining) + '。'))
  if (choices.length === 3) return {
    story:'查明那是假软件。另一件事是，朋友想合开小店。你估计开店可能亏 ' + format(loss) + '，自己最多能平静接受少 400 元。',
    prompt:'不碰已经留好的钱，这次怎么答复？',choices:['先不参加','照原计划参加'],log
  }
  const over = Math.max(0,loss-Math.max(0,remaining))
  log.push(choices[3] ? '如果亏了 ' + format(loss) + '，会超过能承受的钱 ' + format(loss-400) + '。' :
    '暂时没投，避开了这次可能的损失。')
  return {
    story:(over ? '真亏这么多，手边没安排用途的钱还差 ' + format(over) + '。' : '手边即使有这么多钱，也要再想自己能不能承受。') +
      '你给自己写的是 400 元。实际亏掉的钱还可能比估计的多。',
    prompt:'回到第一步，把应急月数换一换。手边能动的钱变了多少？',choices:[],log
  }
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
    story:'茶铺最近一笔成交价是 ' + format(last) + '。两人各卖 1 股，一人要 ' + format(first) +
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
    order:picked => picked ? {side:'buy',quantity:1,price:ask} : null,
    prompt:'在公布消息前，你打算怎么办？', choices:['等一等','按 ' + format(ask) + ' 买 1 股'],log
  }
  const latest = choices[1] ? ask : price
  log.push((choices[1] ? '又成交了 1 股。' : '这一次没有成交。') + '最近一笔是 ' + format(latest) + '。')
  if (choices.length === 2) return {
    story:'茶铺实际赚了 ' + actual + ' 万元。和去年比多赚了 ' + (actual-previous) +
      ' 万元。消息出来后还没人成交。手里有 1 股的人问你愿付多少。',
    prompt:'你可以改变出价。卖家只接受 ' + format(latest) + ' 或更高的价格，接受就按你的出价成交。',
    choices:[format(latest-1),format(latest+1)],log
  }
  const final = choices[2] ? latest+1 : latest
  const value = totalValue(final,count)
  log.push((choices[2] ? '你多出 1 元，双方成交。' : '你少出 1 元，卖家没同意。') + '最近成交价 ' + format(final) + '。')
  if (choices.length === 3) return {
    story:'茶铺一共 ' + format(count,'股') + '。最近一笔成交价是 ' + format(final) + '。',
    prompt:'每股价钱乘总股数。现在的总市值是多少？', choices:[format(totalValue(final-1,count)),format(value)],log
  }
  log.push((choices[3] ? '算对了。' : '重新核对最后一笔。') + final + ' × ' + format(count,'股') + '，总市值 ' + format(value) + '。')
  return {
    story:'公司比大家原先想的' + (actual<guess?'少':'多') + '赚了 ' + Math.abs(actual-guess) +
      ' 万元。你的出价可以反映你对消息的看法，但得有人成交才改得了屏幕上的价格。',
    prompt:'回去只改第三步。如果你少出一元，屏幕上的数字也会少一元吗？',choices:[],log
  }
}

/** @type {Record<string,StoryModel>} */
export const startingStories = {
  F1:{title:'搬家前的一笔钱',variants:['第一份账单','换一份账单'],steps:4,frame:moving},
  F3:{title:'茶铺公布消息的下午',variants:['第一家茶铺','换一家茶铺'],steps:4,frame:town}
}
