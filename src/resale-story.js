import {money,whole} from './numbers.js'
import {amount} from './tasks.js'
import {fridayToMonday} from './resale-math.js'

const price = cents=>money(cents/100)+' 元'

/** @type {import('./story-end.js').StoryModel} */
export const resaleStory = {
  title:'周五那张卖单',
  variants:['甲 · 旧股 100 股','乙 · 旧股 200 股'],
  steps:3,
  frame(index,path) {
    const day = fridayToMonday(index,path)
    const {old,bought,sold,friday,fridayCash,mondayPrice,rejected,mondaySold,cash,held,total} = day
    const log = []
    const onMonday = path.length>=2
    const now = !path.length ? day.startValue : onMonday?total:day.fridayValue
    const account = {start:day.startValue/100,now:now/100,note:'试算，现金加股票的价值'}
    if (!path.length) return {account,log,story:'周五日初有 '+old+' 股旧股，全部可卖。另有 3,000 元，股价 10 元。周六、周日休市，周一开市。两天都有足够的买卖双方，不计费。',
      prompt:'周五上午按 10 元再买多少？',choices:['不买','买 100 股']}
    const paid = bought*10
    log.push((bought?'买 100 股，付 '+whole(paid)+' 元。':'上午没买。')+'旧股 '+old+' 股仍可卖。')
    if (path.length===1) return {account,log,
      story:'现金 '+whole(3000-paid)+' 元。共持有 '+(old+bought)+' 股，其中今天买了 '+bought+' 股。今天能卖 '+old+' 股。',
      prompt:'下午跌到 9 元，先卖多少？',choices:['先不卖','把今天能卖的全卖']}
    const soldLine = sold?'周五卖出 '+sold+' 股，收 '+whole(9*sold)+' 元。':'周五一股没卖。'
    const fridayLine = '周五收盘时现金 '+whole(fridayCash/100)+' 元，剩 '+friday.held+' 股，其中当天新买 '+bought+' 股。'
    log.push(soldLine+fridayLine)
    if (path.length===2) return {account,log,story:soldLine+fridayLine+'周一可按每股 '+price(mondayPrice)+'成交。',
      prompt:'周一开市，卖 100 股还是先不动？',choices:['先不动','卖 100 股']}
    const receipt = rejected?'周五已经卖光。周一没有股票可卖，整张退回，现金不变。':mondaySold?
      '周一成交 100 股，每股 '+price(mondayPrice)+'，收 '+whole(mondaySold*mondayPrice/100)+' 元。':
      '周一没有报卖。现金和持有数量沿用周五，股票按每股 '+price(mondayPrice)+'计值。'
    log.push(receipt)
    const hint = '周五只看日初，周一看周五剩余。最后现金＝周五收盘现金 ＋ 周一卖出所得。填整数股、整数元。'
    const line = '周五可卖的是日初的 '+old+' 股，周一能报卖 '+friday.held+' 股。这一路最后现金 '+whole(cash/100)+' 元、股票 '+held+' 股，合计 '+whole(total/100)+' 元。'
    return {account,log,choices:[],story:receipt+'最终持有 '+held+' 股。',
      prompt:'核对两天各自开市时能卖的股数，再对现金。',readings:{count:3,hint},
      checks:[
        amount('周五可卖','股',old,hint,'周五刚买的不能加上去，先看日初的 '+old+' 股。'),
        amount('周一可卖','股',friday.held,hint,'周五还剩 '+friday.held+' 股，周一开市时这些股都能报卖。'),
        amount('最后现金','元',cash/100,hint,'只加卖到的钱。'+whole(fridayCash/100)+' ＋ '+whole(mondaySold*mondayPrice/100)+' ＝ '+whole(cash/100)+' 元，别再加股票价值。')
      ],
      findings:[line,'合计＝'+whole(cash/100)+' ＋ '+held+' × '+money(mondayPrice/100)+' ＝ '+whole(total/100)+' 元。'],
      passedText:'两天的可卖数和现金都对得上。下一章看看能报卖却没人接的情况。',
      help:[{id:'A3',part:2,label:'回看两排持股'},{id:'A3',part:1,label:'回看开市日'},{id:'A2',part:3,label:'回看成交与撤单'}]}
  }
}
