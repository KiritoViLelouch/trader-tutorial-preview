import {money} from './numbers.js'
import {choice} from './tasks.js'
import {ticket} from './indicator-math.js'
import {indicatorChart} from './indicator-visuals.js'

const help={id:'A13',part:1,label:'回看位置和分量'}
const filter={id:'A13',part:2,label:'回看筛选条件'}

/** @type {import('./story-end.js').StoryModel} */
export const indicatorsStory={
  title:'明天的截图该不该留？',variants:['甲组','乙组'],chooseAtStart:true,steps:5,
  frame(group,path) {
    const [rule,reveal,pile,shorten,late]=path
    const name=rule?'K':'RSI'
    const log=[]
    const request=name+' 比昨天高'
    const sign=late==null?0:late?-1:1
    const original=ticket(group,rule,false)
    const {bars,rows,yesterday,current,kept,key}=ticket(group,rule,!!shorten,sign)
    const count=reveal==null?3:sign?5:4
    const figure=()=>indicatorChart({
      bars:bars.slice(0,count),selected:count-1,priceAxis:{min:43,max:59,ticks:[45,49,53,57]},
      cover:5-count,compare:count===3?[2]:[2,3],
      rows:rule==null?[]:[{label:name,values:rows.slice(0,Math.min(count,4)).map(row=>row[key])}]
    })
    const yesterdayText=group?'乙组第 3 天收在三天最低处。':'甲组第 3 天收在三天最高处。'
    if (rule==null) return {log,figure,story:yesterdayText+'右边两天先盖住。',
      prompt:'给第 4 天订一条入选条件，只选一条。',choices:['RSI 比昨天高','K 比昨天高']}
    log.push('只看“'+request+'”。')
    if (reveal==null) return {log,figure,story:'第 3 天的 '+name+' 为 '+money(yesterday)+'。先记住这一格。',
      prompt:'先定好边界。两格相等时怎么办？选好揭开第 4 天。',choices:['相等就不留','相等也留'],
      gate:{correct:0,message:'你选的是“比昨天高”。正好相等，不能留下。',help:filter}}
    const today='第 4 天收 '+money(bars[3].close)+' 元。'
    log.push(today+name+' 为 '+money(original.current)+'。')
    if (pile==null) return {log,figure,story:today+'按“'+request+'”归档。',
      prompt:'把这张截图放到哪边？',choices:['留下','移到没选中'],
      gate:{correct:original.kept?0:1,message:'还在待分。昨天 '+money(yesterday)+'，今天 '+money(original.current)+'，'+
        (original.kept?'今天更高。':'今天没有更高。'),help:filter}}
    const sorted=kept?'留下':'没选中'
    log.push('原图'+(pile?'没选中':'留下')+'。')
    if (shorten==null) return {log,figure,story:today+'已按原条件分好。现在只试改'+(group?'最低':'最高')+'价，收盘不动。',
      prompt:'保留影线，还是缩到收盘？',choices:['保留原来的长影','把外侧长影缩到收盘']}
    log.push((shorten?'缩短外侧影线，':'保留原样，')+name+' 为 '+money(current)+'，'+sorted+'。')
    const text='仍按“'+request+'”。昨天 '+money(yesterday)+'，今天 '+money(current)+'，自动归到“'+sorted+'”。'
    if (late==null) return {log,figure,story:text,prompt:'不改归处，再揭第 5 天。',choices:['高收 1 元','低收 1 元']}
    const ending='第 5 天收 '+money(bars[4].close)+' 元。'+(kept?(sign<0?'留下却跌了。':'留下后涨了。'):(sign>0?'没留却涨了。':'没留后跌了。'))
    log.push(ending)
    return {log,figure,story:text+ending,prompt:'最后，核对改影线和后一天各影响什么。',choices:[],
      checks:[choice('若只缩第 4 天的外侧影线，哪一行会动？',['只有 RSI','只有 K','都会动'],1,'高低改变了收盘所处的位置。涨跌金额没变。'),
        choice('只查第 5 天的收盘方向。',['比第 4 天高','比第 4 天低'],late,'只和第 4 天的收盘比，不能回改筛选条件。')],
      help:[help,filter],findings:[ending],
      conclusion:'两组各分对一次，再各找一次“留下却跌”和“没留却涨”。可回上一步换下一天的走势，已核对的记录会保留。'}
  }
}
