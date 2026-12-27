import {choice} from './tasks.js'
import {earningsPerShare,scenarioPrice} from './pricing-math.js'

const cases = [
  {quote:10,profit:30,special:20,note:'卖设备多赚了 20 元'},
  {quote:12,profit:10,special:-10,note:'一次修理多花了 10 元'}
]

/** 去掉一次性费用时加回，去掉一次性收益时扣除。其它条件不变。 */
export function quoteCase(index,remove,tier) {
  const {quote,profit,special} = cases[index]
  const adjusted = remove ? profit-special : profit
  const {each} = earningsPerShare(adjusted,10)
  const times = tier ? 8 : 5
  return {adjusted,each,times,...scenarioPrice(each,times,quote)}
}

/** @type {import('./story-end.js').StoryModel} */
export const quoteStory = {
  title:'这份报价漏看了哪一年？',steps:3,variants:['甲店','乙店'],
  frame(index,choices) {
    const {quote,profit,note} = cases[index]
    const log = []
    if (!choices.length) return {
      story:'报价每股 '+quote+' 元，全年 10 股，去年利润 '+profit+' 元。其中有一笔只发生了一次，'+note+'。金额都按扣税后算，假设其他不变。',
      prompt:'照去年报出的利润算，还是先去掉只发生这一次的事？',choices:['照去年','去掉一次项'],log
    }
    const [remove,tier,answer] = choices
    const {adjusted,each,times,price,gap,covered} = quoteCase(index,remove,tier)
    const math = remove ? (index?'10 ＋ 10':'30 − 20')+' ＝ '+adjusted : String(profit)
    log.push((remove?'去掉一次项':'照去年')+'，利润 '+math+' 元。'+adjusted+' ÷ 10 ＝ 每股 '+each+' 元。')
    if (choices.length===1) return {
      story:'用每股 '+each+' 元乘一个假设倍数，试算出一个价格，下面叫它条件价。两档倍数仅供练习。',
      prompt:'你想按哪一档同行倍数试？',choices:['5 倍','8 倍'],log
    }
    log.push('选了 '+times+' 倍，条件价 '+each+' × '+times+' ＝ '+price+' 元。')
    if (choices.length===2) return {
      story:'每股条件价 '+price+' 元，报价 '+quote+' 元。按这个假设算，条件价达到报价就选「够」。',
      prompt:'按刚才的假设，条件价够不够现在的报价？',choices:['够','不够'],log
    }
    const ok = (answer===0) === covered
    const diff = '照报价付钱，比条件价'+(gap>0?'少':'多')+'付 '+Math.abs(gap)+' 元。'
    log.push('你选了「'+(answer===0?'够':'不够')+'」。'+diff)
    const alternate = quoteCase(index,!remove,tier)
    return {
      story:(ok?'方向对了。':'方向看反了。')+'条件价 '+price+' 元，报价 '+quote+' 元。'+diff,
      prompt:ok?'你挑的那一年里，有哪笔钱明年未必还在？':'先回到上一步改对方向。也可以只换第一步，再看报价与条件价。',
      choices:[],log,
      comparison:{left:price,right:quote,unit:'元',leftLabel:'条件价',rightLabel:'报价'},
      swap:{label:remove?'只换第一步，照去年':'只换第一步，去掉一次项',choices:[1-remove,tier],
        note:'仍按 '+times+' 倍，换个利润假设，条件价从 '+price+' 元变为 '+alternate.price+' 元。'},
      checks:ok?[choice('哪一笔只在去年发生了一次？',['卖设备的收益','临时修理的费用','一整年的利润'],index,
        '去年'+note+'。去掉这笔钱只是试一种假设，不能直接当成明年利润。')]:undefined,
      help:[{id:'F12',part:2,label:'回看换年份'}]
    }
  }
}
