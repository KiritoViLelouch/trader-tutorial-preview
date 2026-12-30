import {whole} from './numbers.js'
import {choice} from './tasks.js'
import {trialBalance,initialAccount} from './entry-math.js'
import {morning,afterClose} from './session-math.js'

/** 先把开盘剩余部分撤清。盘后即使同价，也是另一张委托。 */
export function settleDay(index,path) {
  const start = index ? 4000 : initialAccount.cash
  const opened = morning(9+index,path[0]===1,path[1]===0)
  const late = path[2]===1 ? afterClose({
    quantity:100,limit:opened.price*100,supply:100,cash:(start-opened.paid)*100
  }) : null
  const total = opened.paid + (late?.cost ?? 0)/100
  const shares = opened.filled + (late?.filled ?? 0)
  return {start,opened,late,total,shares,cash:start-total}
}

/** @type {import('./story-end.js').StoryModel} */
export const sessionStory = {
  title:'开盘前的最后一张买单',
  variants:['甲 · 9 和 10 元','乙 · 10 和 11 元'],
  steps:3,
  frame(index,path) {
    const low = 9+index
    const high = low+1
    const log = []
    const account = trialBalance({...initialAccount,cash:index?4000:initialAccount.cash})
    const start = '沪市主板昨收 10 元。试算现金 '+whole(account.start)+' 元，不计费。'
    if (!path.length) return {account,log,
      story:start+'其他买家出 '+high+' 元买 100 股、出 '+low+' 元买 200 股。卖家要 '+low+' 元和 '+high+' 元，各卖 200 股。你的单在同价买单里最早。',
      prompt:'你的 200 股买单，最高愿出哪个价？',choices:[low+' 元',high+' 元']}
    const preview = morning(low,path[0]===1,false)
    log.push('报买 200 股，限价 '+preview.limit+' 元。')
    if (path.length===1) return {account,log,story:'你的单还在，先按两个价各试一次。这里只试配，尚未成交。',
      table:{head:['试价','愿买','愿卖','可配'],rows:preview.trials.map(t=>
        [t.price+' 元',t.buy+' 股',t.sell+' 股',t.matched+' 股'])},
      prompt:'打算什么时候撤回这张单？',choices:['9:19 申请','9:22 申请']}
    const {opened,late,total,shares,cash} = settleDay(index,path)
    const {price,paid,filled,rest} = opened
    const receipt = path[1]===0?'9:19 已确认撤回 200 股。':'9:22 没受理，原单仍参加开盘配对。'
    const morningLine = '9:25 开在 '+price+' 元，你买到 '+filled+' 股，支付 '+whole(paid)+' 元。'
    const queue = filled===100?'出价更高的买家先买走 100 股，同价中你排第一。':''
    const left = rest?'余下 '+rest+' 股到 10:00 确认撤销，期间没再成交。':''
    log.push(receipt+morningLine+left)
    if (path.length===2) return {account,log,
      story:receipt+morningLine+queue+left+'今天收在 10 元，盘后有 100 股合适的卖单，钱够，报买排第一。',
      prompt:'收盘后再试一张 100 股的单吗？',choices:['不报','按开盘价作限价报盘后单']}
    const closeLine = !late?'没有另报，保留开盘结果。':!late.valid?
      '盘后买限 '+price+' 元低于收盘价 10 元，单子无效。':
      '盘后买限 '+price+' 元，按收盘价 10 元又付 1,000 元。'
    log.push(closeLine)
    return {account,log,
      story:'上午成交 '+filled+' 股，盘后又成交 '+(late?.filled ?? 0)+' 股，今天共付 '+whole(total)+' 元。',
      prompt:closeLine+'试算剩 '+whole(cash)+' 元，持股 '+shares+' 股。',
      choices:[],
      checks:[
        choice('如果 9:19 确认撤销，撤的是哪一张？',['开盘前自己的 200 股买单','盘后另报的 100 股买单'],0,
          '那时只有开盘前的买单，盘后要另外申报。'),
        choice('为什么成交价可能低于买入限价？',['买入限价就是实际付款价','限价只管最多肯付多少'],1,
          '开盘找共同价，盘后按收盘价，买入限价只划出自己愿付的上限。')
      ],passedText:'撤单要对准原单，买入限价和最后的成交价要分开看。',
      help:[{id:'A2',part:3,label:'回看撤单回执'},{id:'A2',part:4,label:'回看盘后买票'}]}
  }
}
