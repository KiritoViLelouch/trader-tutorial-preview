import {amount,choice} from './tasks.js'
import {money} from './numbers.js'
import {marketChart} from './market-chart.js'
import {mergeDays} from './chart-data.js'
import {gapNote,upGap} from './patterns-math.js'

const help={id:'A10',part:3,label:'回看全天两端'}
const moreTime={id:'A10',part:4,label:'回看余宽和改签'}

/** 先选合图的人多一步拆图。过了这一步，两个分支使用相同的题和相同的比较起点。
 * @type {import('./story-end.js').StoryModel} */
export const patternsStory={
  title:'替两份记录写收盘便签',variants:['甲组','乙组'],steps:5,
  frame(group,path) {
    const folded=path[0]===0
    const restoring=folded && path.length===1
    const [measure,chosen,horizon]=path.slice(folded?2:1)
    const day=horizon==null?0:horizon?3:1
    const {bars,left,diff,filled}=gapNote(group+1,group,day)
    const intro=group?'乙组，前面从 44 元涨来。':'甲组，以前最高到过 51 元。'
    const log=[]
    const figure=checked=>marketChart({
      title:restoring?'只剩一根':day?'多看 '+day+' 天'+(checked?' · 余宽 '+money(left)+' 元':''):'昨天和今天',
      bars:restoring?[mergeDays(upGap,'两天')]:bars,
      cover:3-day,selected:restoring?0:day?bars.length-1:4,
      reads:restoring?['open','close','volume']:day?['low','close']:['open','low','close'],
      gap:!restoring && !day && (checked || measure!=null)?{left:3,right:4,lower:51,upper:52,label:'最近两端相距 1 元'}:undefined,
      baselines:day?[{price:51,label:'原下边 51 元'},{price:52,label:'原上边 52 元'}]:undefined,
      measure:checked&&!restoring&&measure==null?{index:4,from:50,to:53,label:'开盘差多量两截'}:undefined
    })
    if (!path.length) return {log,figure,story:intro+'先整理昨天和今天两天的记录。',prompt:'先怎样存图？',choices:['两天并一根','保留两根']}
    log.push(folded?'合成一根。':'保留两根，直接量。')
    if (restoring) return {log,figure,story:'合图从 49 收到 53 元，高 54、低 48 元，成交 1,000 股。',
      prompt:'还看得见两天中间的边界吗？',choices:['拆回来','直接写没缺口'],
      gate:{correct:0,message:'合图没留下昨高和今低，先拆开。',help}}
    if (folded) log.push('拆回两根，找回中间的边界。')
    if (measure==null) return {log,figure,count:folded?5:4,story:'昨收 50 元，昨高 51 元。今开 53 元，今低 52 元。',
      prompt:'这道缝量哪一段？',choices:['开盘差 3 元','两天最近两端的距离'],
      gate:{correct:1,message:'50 到 51 元和 52 到 53 元都多算了。52 − 51 ＝ 1 元。',help}}
    log.push('按影线量出 1 元。')
    if (chosen==null) return {log,figure,count:folded?5:4,story:intro+'原缝在 51 到 52 元之间。',
      prompt:'今天先贴哪一张？早期的猜测不计分。',choices:['突破候选','持续候选']}
    const initial=(chosen?'持续':'突破')+'候选，'+(chosen===group?'和左边相符。':'先检查左边。')
    log.push('当天写了'+initial)
    if (!day) return {log,figure,count:folded?5:4,story:intro+'你写了'+initial,prompt:'后面只跟踪第一道缝。要多看几天？',
      choices:['只多看一天','多看三天']}
    log.push('多看 '+day+' 天。')
    const final=day===3
    const note=group?final?'像竭尽':'已回一半，暂不定':final?'偏突破':'仍是突破候选'
    const checks=[
      amount('还空多少？','元',left,'从留缝当天到这里的最低减 51，最低为零，精确到分。',
        '用已经走过的全部低点，余 '+money(left)+' 元。'),
      amount('最后一天收盘比缺口日收盘变了多少？','元',diff,'最后一天收盘减 53 元，跌填负数，整数元。','最后一天收盘 '+bars.at(-1).close+' 元，变动 '+money(diff,2,true)+' 元。'),
      choice('现在怎样写？',final?['偏突破','像竭尽']:['仍是突破候选','已回一半，暂不定'],group,'按今天看到的记录，写“'+note+'”。')
    ]
    if (group && final) checks.push(amount('留缝后的第几个交易日补完？','天',filled,'留缝当天不算，填整数。','第 '+filled+' 个交易日最低到 51 元。'))
    return {log,figure,step:5,story:'当天写的是“'+(chosen?'持续':'突破')+'候选”。后来最低'+(day>1?'依次 ':' ')+
      bars.slice(5).map(b=>money(b.low)).join('、')+' 元。',prompt:'在今天的便签上补一行，保留初签。',choices:[],
      checks,help:checks.map(()=>moreTime),findings:['今天才有这句判断，不能写回留缝那一天。'],
      swap:final?undefined:{label:'补看第三天',choices:[...path.slice(0,-1),1],note:'一天只能核当天。'},
      conclusion:'过关要做一次合并后拆图，并在乙组核到第三天。事后能解释，不代表下一次能提前猜中。'}
  }
}
