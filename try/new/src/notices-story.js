import {el} from './dom.js'
import {choice} from './tasks.js'
import {noticesWarning} from './notices-visuals.js'
import {names,reviewAt,dates,actions,statements,sequence,evidence,revision,fileAt} from './notices-math.js'

const help=i=>({id:'A18',part:reviewAt[i],label:'回看'+names[i]+'用的查法'})
const track='另一周只跟踪这一家'

/**
 * 只有首家做过截止日的判断，另外五家只核对过周一开市前的文件。
 * @param {number} week @param {number[]} order @param {number} when
 */
function closingMaterials(week,order,when) {
  const group=el('div','notices-materials')
  const [tracked,...others]=order
  function card(company) {
    const checked=company===tracked
    const {fact,known,reason}=fileAt(week,company,when)
    const details=el('details','terms')
    details.open=checked
    details.append(el('summary','',names[company]+(checked?' · 本题已核对':'')),el('p','',fact))
    // 首家的结论已经在上面的对照表里。
    details.append(el('p','note',reason))
    if (!checked) details.append(el('p','',known+'。'))
    return details
  }
  group.append(card(tracked))
  if (others.length) {
    group.append(el('h3','',when===2?'补看的周二材料':'补看的周一收市材料'),
      el('p','note','这五家只在周一开市前作答过。'),...others.map(card))
  }
  return group
}

/** @type {import('./story-end.js').StoryModel} */
export const noticesStory={
  title:'六个名字，哪条消息经得起核对？',variants:['周一的六家公司','另一周重新来'],steps:11,chooseAtStart:true,
  frame(week,choices) {
    const [first,second,...answers]=choices
    const briefing='模拟公告 · 试算 · 周一开市前。只依据已经公布的文件，缺材料要说清缺哪一页。'
    if (first==null) return {log:[],story:briefing,prompt:'先选一家，后面一直跟踪它。',choices:names}
    const name=names[first]
    const more=names.filter((_,i)=>i!==first)
    if (second==null) return {log:['先跟踪'+name],story:briefing,prompt:'首家是'+name+'。再挑一家，随后把余下四家也核对完。已经走完一整组，另一周可以只跟踪一家。',choices:[...more,track]}
    const order=sequence(first,second)
    const n=order.length
    const count=5+n
    const log=['跟踪'+name,second===5?'只跟踪首家':'再查'+more[second]]
    for (const company of order.slice(0,answers.length)) log.push(names[company]+' · '+fileAt(week,company,0).known)
    const initial=fileAt(week,first,0)
    if (answers.length<n) {
      const i=order[answers.length]
      const row=evidence(week,i,0)
      return {log,count,story:'周一开市前 · '+names[i]+'。'+row.fact,
        prompt:'只用现在看见的材料，可以写下哪一句？',choices:row.options,
        gate:{correct:row.right,message:row.reason,help:help(i)}}
    }
    const [cut,update,claim]=answers.slice(n)
    if (cut==null) return {log,count,story:'周一开市前已核对 '+n+' 家。留下'+name+'，“'+initial.known+'”。',
      prompt:'这次把日子停在哪里？两种截止日都能交卷。',choices:dates}
    log.push(dates[cut])
    const end=evidence(week,first,cut+1)
    const day=cut?'周二收市':'周一收市'
    const compare=()=>noticesWarning({rows:[
      {label:'周一开市前',value:initial.known},{label:day+'时能查到的材料',value:end.fact,mark:true}]})
    if (update==null) return {log,count,story:name+' · 截至'+day+'。以周一开市前的判断为起点。',
      figure:compare,prompt:'只看跟踪的这一项，原来的结论还能用吗？',choices:cut?actions:[...actions,'借用周二的文件'],
      gate:{correct:revision(week,first,cut+1),message:'把截止时间放回'+day+'，此后公布的材料不能用。'+end.reason,help:help(first)}}
    log.push(actions[update]??'借用周二的文件')
    if (claim==null) return {log,count,story:name+' · '+day+'。'+end.fact,
      prompt:'怎么起笔才没有把话说过头？',choices:statements,
      gate:{correct:1,message:'撤回对涨跌的保证。请给出一条这份文件能支持的结论。',help:help(first)}}
    log.push(statements[claim])
    return {log,step:count,count,story:name+' · 截至'+day+'。'+end.fact,prompt:'就这份材料能确定的是……',choices:[],
      checks:[choice('选出有依据的一句。',end.options,end.right,end.reason)],help:[help(first)],
      figure:show=>noticesWarning({rows:[{label:'周一开市前',value:initial.known},
        {label:day,value:show?end.known:'等你填',mark:show}]}),
      materials:()=>closingMaterials(week,order,cut+1),
      passedText:'这条记录和当时的材料对得上。',
      conclusion:'过关要核完一组六家公司，再换一周，跟踪另一家公司。选择读到哪一天不影响过关。'}
  }
}
