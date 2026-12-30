import {choice} from './tasks.js'
import {money} from './numbers.js'
import {message,stamp} from './trend-math.js'
import {trendPaper} from './trend-visuals.js'

const claims=['仍在外','已退回','当天未过']
const deadlines=['跟到第 7 天','跟到第 8 天']
const bases=['盘中越过就记','收盘越过才记']
const help={id:'A14',part:5,label:'回看截止日和收盘'}
const joinLine={id:'A14',part:3,label:'回看两条边的方向'}
const day=i=>'第 '+(i+1)+' 天'
const gap=d=>money(d,2,true)+' 元'

/** 把起点和后面的收盘分开写。退回后又出去，前面的退回也要保留。
 * @param {ReturnType<typeof message>} record
 */
function revision(record,down,byClose) {
  const {bars,level,gaps,verdict}=record
  const later=gaps.slice(1)
  if (down) {
    const start=byClose?'第 6 天收 '+bars[5].close+' 元，没跌破 '+level+' 元。':
      '第 6 天盘中跌破 '+level+' 元，收盘已退回。'
    const follow=later.every(n=>n>0)?(later.length===2?'第 7、8 天':'第 7 天')+'收在线外':
      later.map((n,i)=>day(i+6)+(n>0?'收在线外':'收在线内')).join('，')
    return start+follow+(verdict==='当天未过'?'，不能补记在第 6 天。':'。')
  }
  const start='第 6 天'+(byClose?'收盘':'盘中')+'突破 '+level+' 元。'
  return start+later.map((n,i)=>day(i+6)+(n<0?'已退回':later[i-1]<0?'又收在线外':'仍在外')).join('，')+'。'
}

/** @type {import('./story-end.js').StoryModel} */
export const trendsStory={
  title:'把一条过早发出的消息改准',variants:['上边平，查往上','下边平，查往下'],chooseAtStart:true,steps:7,
  frame(group,path) {
    const [first,second,byClose,later,tail]=path
    const answer=path[later?6:5]
    const count=later==null?0:tail==null?1:later&&path.length>=6?3:2
    const recordAtCutoff=message(group,byClose,tail,count)
    const {bars,level,intraday,gaps,verdict,shape}=recordAtCutoff
    const log=[]
    const side=group?'下边':'上边'
    const selected=group?'low':'high'
    const start=group?1:0
    const target=start+2*path.length
    const picking=path.length<2
    const basis=group?'47 元减当天价':'当天价减 53 元'
    /** @type {import('./story-end.js').StoryFrame['figure']} */
    const figure=(compared,choose)=>{
      /** @type {import('./trend-visuals.js').Mark[]} */
      const marks=[]
      if (first!=null) marks.push({index:start,part:selected,state:'chosen'})
      if (second!=null) marks.push({index:start+2,part:selected,state:'chosen'})
      const measures=[]
      if (compared&&picking) {
        const {high,low}=bars[target]
        measures.push({index:target,from:low,to:high,label:'高低差 '+money(high-low)+' 元'})
      }
      if (compared&&count) marks.push({index:count+4,part:'close',state:'check',label:day(count+4)+'收'})
      const end=Math.max(4,bars.length-1)
      const lines=second==null?[]:[{label:side,from:{index:0,price:level},to:{index:end,price:level},reading:level},
        {label:group?'上边':'下边',from:{index:0,price:group?shape.upper(0):shape.lower(0)},
          to:{index:4,price:group?shape.upper(4):shape.lower(4)}}]
      return trendPaper({bars,marks,lines,measures,cover:8-bars.length,axis:{min:44,max:57,ticks:[45,47,50,53,55]},
        stamps:gaps.map((d,i)=>({index:i+5,text:stamp(d)})),
        touch:picking&&choose?{points:[{index:target,part:'high'},{index:target,part:'low'}],
          onPick:(_,part)=>choose(part==='high'?0:1)}:undefined})
    }
    const record=i=>'选了'+day(i)+(group?'低':'高')+' '+level+' 元。'
    if (first!=null) log.push(record(start))
    if (picking) return {log,figure,story:'试算 · 只在这里改写消息。你查的是水平的'+side+'，先连两个点。',
      prompt:'点'+day(target)+'上接触这条边的点。',choices:[day(target)+'高点',day(target)+'低点'],
      gate:{correct:group,message:'点到了另一边。'+day(target)+'高低相差 '+money(bars[target].high-bars[target].low)+' 元，再选一次。',help:joinLine}}
    log.push(record(start+2))
    if (byClose==null) return {log,figure,story:side+'连在 '+level+' 元，右边还没揭开。',
      prompt:'第 6 天怎么才算越过？等于线价不算。',choices:bases}
    log.push(bases[byClose]+'。')
    if (later==null) return {log,figure,story:'只看第 6 天有没有越过。没过就旁观，后面不补记。',
      prompt:'往后查几次收盘？',choices:deadlines}
    log.push(deadlines[later]+'。')
    const report='第 6 天盘中最远 '+gap(intraday)+'，收盘 '+gap(gaps[0])+'。'
    if (tail==null) return {log,figure,count:later?7:6,story:report+'向外距离用'+basis+'，正数在外。',
      prompt:verdict==='当天未过'?'第 6 天收盘没跌破。后面只旁观，不补记。':'按“'+bases[byClose]+'”，另选一段后来。',choices:['下一天收盘在外','下一天收盘在内']}
    const readings=gaps.map((n,i)=>day(5+i)+'收 '+money(bars[5+i].close)+' 元（向外 '+gap(n)+'）')
    log.push(readings[1])
    if (later&&path.length===5) return {log,figure,story:report+readings[1]+'。',
      prompt:'约好跟到第 8 天。现在呢？',choices:['还差一天，继续','现在就定稿'],
      gate:{correct:0,message:'现在只到第 7 天。再揭一天。',help}}
    if (later) log.push(readings[2])
    const deadline=deadlines[later]
    const story=bases[byClose]+'，'+deadline+'。'+report+readings.slice(1).join('，')+'。'
    if (answer==null) return {log,figure,story,count:later?7:6,prompt:'先判第 6 天有没有越过。'+deadline+'，退回过就要记。',
      choices:claims,gate:{correct:claims.indexOf(verdict),message:group?
        (byClose?'先核第 6 天的收盘，没跌破就不补记。':'第 6 天盘中跌破，收盘已经回到里面。'):
        '看第 6 天到截止日的收盘。只要有一次退回就要记下。',help}}
    log.push(verdict==='当天未过'?'第 6 天收盘没跌破。':'从第 6 天'+deadline+'，'+verdict+'。')
    const check=group?choice('为什么不能用后来的收盘改写第 6 天？',
      ['后一天可以重选起点','只在第 6 天按约定判断是否越过'],1,
      byClose?'只看第 6 天的收盘，盘中低点不算。':'按盘中记，收盘退回也要记。后来再跌破，不能擦掉这次退回。'):
      choice('这次消息说到哪天为止？',['第 7 天','第 8 天'],later,'截止日要在看到后面价格之前定好。')
    // 核对后仍要在图上圈出截止日。下图的解释已经在题里。
    return {log,figure,story,step:later?7:6,count:later?7:6,choices:[],prompt:'改好的消息 · '+revision(recordAtCutoff,group,byClose),
      checks:[check],help:[help],findings:group?[]:['从第 6 天起查到约定日。只要收回 '+level+' 元以下一次，就算退回过。'],
      conclusion:'上图选同一种记法和同一段走势，找出多等一天就改口的一路，两个期限分别核对。下图再按收盘记一次，解释为什么不能补记。'}
  }
}
