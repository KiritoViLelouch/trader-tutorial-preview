import {choice,amount} from './tasks.js'
import {money} from './numbers.js'
import {marketChart} from './market-chart.js'
import {positions,side,threeCandidates,firstFact,comparePick,candidatePending} from './candidate-math.js'

const report=['当初就选中','只在第二天改中','两次都没中']
const help=(part,label)=>({id:'A23',part,label})
const prices=rows=>rows.map(r=>r.name+' '+money(r.close)).join('、')+' 元。'
const chart=row=>()=>marketChart({bars:row.bars,selected:row.bars.length-1,
  title:side(row.name)+' · 每天成交 1,000 股',reads:['close']})

/** 先选一只，再用当日收盘作凭据。首次核对过的原条按组封存，重放不覆盖。
 * @type {import('./story-end.js').StoryModel} */
export const candidateStory={
  title:'把原先写的那句话留下',steps:5,variants:['甲组','乙组'],chooseAtStart:true,
  frame(group,path,initial,originals={}) {
    const n=path.length
    const [pick,,revise,view]=path
    const first=threeCandidates(group,1)
    const key='day1-'+group
    const saved=originals[key]
    const log=[]
    const subject=(group?'乙组':'甲组')+' · 试算。三只起点都是 10 元，每天各成交 1,000 股。'
    if (!n) return {log,story:subject+'第一天收盘，'+prices(first),
      prompt:'你想先记下哪只？',choices:positions,
      highlight:saved?'原稿仍在。改选是重放，核对原稿请选回原来的那只。':'两组都交，至少一次把名单藏起再还原。选没选中都能过关。'}
    const fact=firstFact(pick)
    const replay=saved&&saved!==fact
    const pin={key,line:fact}
    log.push('第一天选了'+side(positions[pick])+'。')
    if (n===1) return {log,story:'第一天收盘，'+prices(first),figure:chart(first[pick]),
      work:[amount(side(positions[pick])+'今天收盘多少？','元',first[pick].close,'照当天记录填，保留到分。',fact)],
      checkWork:true,prompt:replay?'这是重放。第一次写下的那条仍保留。':'先写一条今天的事实。',
      choices:[replay?'保留原稿，继续重放':'存下，再看第二天','看完第五天再填'],
      gate:{correct:0,message:'后来的价格会影响选择，先把今天的事实留下。',help:help(1,'回看原条')}}
    log.push((replay?'重放 · ':'封存 · ')+fact)
    const today=threeCandidates(group,2)
    if (n===2) return {log,pin,story:fact+'第二天收盘，'+prices(today),
      figure:chart(today[pick]),prompt:'另写一条第二天的记录。怎么记？',choices:['保留','改记今天累计第一']}
    const {winner,final,rate,result}=comparePick(group,pick,revise)
    const change='第二天中间累计第一。'+(final===pick?'仍记'+positions[pick]+'，没换。':'从'+positions[pick]+'改记中。')
    log.push(change)
    if (n===3) return {log,pin,story:change+'原稿还在。第五天收盘了。',prompt:'先翻哪一页？',choices:['先看赢家','先看三只']}
    const end=threeCandidates(group,5)
    log.push(view?'先看三只。':'先把其余两只藏起来。')
    if (view===0&&n===4) return {log,story:'只剩'+side(positions[winner])+'，第五天收 '+money(end[winner].close)+' 元。',
      figure:chart(end[winner]),prompt:'只剩一只，怎样查当时有没有选中？',choices:['还原三只','直接算选中'],
      gate:{correct:0,message:'你抹掉了当时的另外两个选择。先还原名单。',help:help(6,'回看完整名单')}}
    if (!view) log.push('还原了另外两只，再核对。')
    const omitted=winner===0?1:0
    const hidden=firstFact(omitted)
    const summary=side(positions[winner])+'最终第一。第二天记下的'+side(positions[final])+(rate?'累计涨 '+money(rate)+'%。':'回到起点 10 元。')
    const valid=saved===fact
    return {log,step:n,count:n,
      story:(valid?'原稿 · ':'重放 · ')+fact+change+'第五天，'+prices(end),
      figure:chart(end[final]),choices:[],
      prompt:'第一天，'+prices(first)+'按当时和第二天的两张记录核对。',
      checks:[choice('对照最终第一名，应该怎样记？',report,result,'先看原选，再看第二天。'+report[result]+'。'),
        choice('如果只展示最后第一名，哪条第一天的事实会被藏掉？',
          [firstFact(0),firstFact(1),'右边第一天收盘 11.20 元。'],omitted,'第一名以外的两只都被藏掉了。其中一条是'+hidden)],
      findings:[summary,'这段涨幅含选之前的变化，不是买入后的收益。'],
      help:[help(1,'回看第一天'),help(6,'回看隐藏的九只')],
      passedText(routes){
        const pending=candidatePending(routes,originals)
        const note=valid?'':'这次是重放，仍按原选核对。'
        return note+(pending.length?'还差'+pending.join('、')+'。':'两组原稿都核过了，也试过先藏再还原。')
      },
      reviewKey:valid?undefined:'重放'}
  }
}
