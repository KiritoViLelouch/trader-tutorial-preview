import {amount} from './tasks.js'
import {money,whole} from './numbers.js'
import {marketChart} from './market-chart.js'
import {moveText} from './chart-data.js'
import {newspaper} from './week-math.js'

/** @type {import('./story-end.js').StoryModel} */
export const weekStory={
  title:'只剩半张周报',variants:['甲组','乙组'],steps:4,
  frame(group,path) {
    const [span,heading,left,guess]=path
    const range=span===0?'本周':'月末周一'
    const prior=left===0
    const {bar,days,next,name,positive,diff,left:earlier}=newspaper(group,span)
    const title=positive?'长下影阳线':'阴线'
    const log=[]
    if (!path.length) return {log,story:(group?'乙组周一、周二交易，随后休市。':'甲组只有周一交易。')+
      '月末在周一。请把选定的日期和形状写在便签上。',
      prompt:'先看本周，还是只看本月最后一个交易日？',choices:['看本周','只看周一']}
    log.push(range+'，合计 '+whole(bar.volume)+' 股。')
    const ended=path.length===4
    const position=prior?name:'前情待查'
    const figure=correcting=>marketChart({
      bars:[...prior?earlier:[],bar,...ended?[next]:[]],selected:prior?earlier.length:0,
      divider:prior?{after:earlier.length-1}:undefined,cover:ended?0:1,
      title:range+' · '+days.length+' 个交易日',reads:correcting?['open','close']:['high','low','volume'],
      measure:correcting?{from:bar.open,to:bar.close,label:'第一天开盘到最后一天收盘'}:undefined
    })
    const ticket=range+'，开 '+bar.open+' 元，收 '+bar.close+' 元。'
    if (heading===undefined) return {log,figure,story:ticket,prompt:'便签用哪个标题？',choices:['长下影阳线','阴线'],
      gate:{correct:positive?0:1,message:'第一天开盘 '+bar.open+' 元，最后一天收盘 '+bar.close+' 元。'+(positive?'收得更高，下影有 3 元。':'收得更低，实体向下。'),
        help:{id:'A9',part:4,label:'回看三段'}}}
    log.push('标题写“'+title+'”。')
    if (left===undefined) return {log,figure,story:ticket+'标题已盖章。',prompt:'要补上之前的路吗？',
      choices:['展开前一周','只拿这张图']}
    log.push(position+'。')
    const lead=prior?(group?'从 59 跌到 50 元，':'从 41 涨到 50 元，')+name+'。':'前情待查，不硬起位置名。'
    if (!ended) return {log,figure,story:ticket+lead,prompt:'下个交易日会比所选最后一天收得高，还是低？',
      choices:['猜高收','猜低收']}
    const hit=guess===(diff>0?0:1)
    log.push((guess?'猜低收，':'猜高收，')+(hit?'猜中。':'没猜中。'))
    return {log,figure,story:lead+'下个交易日收 '+money(next.close)+' 元，'+moveText(diff)+'。'+(hit?'猜中了。':'这次猜反了。'),
      prompt:'算清是跟哪一天比，猜错也能完成。',choices:[],
      checks:[amount('这次从多少元起算？','元',bar.close,'填所选范围的最后一天收盘，整数元。',range+'最后收在 '+bar.close+' 元。')],
      findings:[money(next.close)+' − '+money(bar.close)+' ＝ '+money(diff,2,true)+' 元。揭开前，便签上还没有右边这一天。'],
      swap:{label:span?'改看本周':'改看周一',choices:[1-span],
        note:'过关要在乙组各做一次周和日，标题都写对。前情至少展开一次，也试一次遮住。'},
      conclusion:'范围能改变标题，前情能改变名字。它们都不能预告下一次收盘。'}
  }
}
