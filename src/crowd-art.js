import {el} from './dom.js'
import {judged,action,experiment,row,switches} from './experiment.js'
import {sourceThreads} from './source-threads.js'
import {inferences,messageSource,traceBatch} from './habit-math.js'
import {evidence} from './habits.js'

/** @typedef {{batch:number,opened:number[],expanded:boolean,source:number,read:number[],
 *   answer:string,unavailable:boolean,folded:boolean}} Traces */
function describeEvidence(value) {
  if (value===inferences[0]) return '只确认谈过，还不知道客户有没有签收'
  if (value===inferences[2]) return '连双方有没有谈过都不知道'
  return value
}
const titles = ['旧截图','公司公告','签收记录']

/** @type {import('./story.js').Lab} */
export function traceMessages(state,save) {
  /** @type {Traces} */
  const start = {batch:0,opened:[],expanded:false,source:-1,read:[],answer:'',unavailable:false,folded:false}
  return experiment(state,save,start,null,(s,change)=>{
    const {batch,source,opened,expanded,read,unavailable,folded} = s
    // 早期版本按按钮上的字存选择。只换显示，撤回的每一页也按当时的选项还原。
    const answer = s.answer==='打听中' ? inferences[0] : s.answer==='仍无法判断' ? inferences[2] : s.answer
    const {count,weights,lines,receipts,conclusion} = traceBatch(batch,unavailable)
    function select(id,visited=opened) {
      change({source:id,read:read.includes(id)?read:[...read,id],opened:visited})
    }
    function trace(i) {
      select(messageSource(batch,i),opened.includes(i)?opened:[...opened,i])
    }
    const items = [el('p','note','第 '+(batch+1)+' 批 · '+count+' 条消息')]
    if (folded) {
      const group = row(...titles.slice(0,lines).map((label,i)=>{
        const item = action('origin-'+i,label+' '+weights[i]+' 条',()=>select(i))
        item.setAttribute('aria-pressed',String(source===i))
        return item
      }))
      items.push(group)
    } else items.push(sourceThreads(s,trace,select))
    if (source>=0) {
      const content = source===2 && unavailable?'签收记录打不开。客户有没有收到货，还要再查。'+evidence[1]:evidence[source]
      items.push(el('p','source-note',content+(source===0?'这一条追到旧截图就查完了。日期被裁掉了，没法知道哪条消息最早，不用再找。接着查别的消息，看还有什么证据。':'')))
    }
    if (!expanded) {
      const expand = action('expand','打开剩下的消息',()=>change({expanded:true}),true)
      expand.disabled = opened.length<2
      items.push(row(expand))
      return {items,result:opened.length>=2?'你点开的消息都来自同一张截图。点「打开剩下的消息」，看看还有几个来源。':
        '请再点 '+(2-opened.length)+' 条没点过的消息，看看消息从哪来。'}
    }
    const fold = action('collect',folded?'再看每条消息来自哪里':'把来源相同的消息放在一起',()=>change({folded:!folded}))
    const controls = row(fold)
    if (batch===2 && read.includes(2)) controls.append(action('unavailable',unavailable?'重新打开签收记录':'试试签收记录打不开',
      ()=>change({unavailable:!unavailable,source:2,answer:''})))
    items.push(controls)
    if (!read.includes(batch)) return {items,result:'打开「'+titles[batch]+'」，看看谁在什么时候写了什么。'}
    items.push(switches('这些材料能证实什么？',inferences,answer,v=>change.answer({answer:v}),describeEvidence))
    if (!answer) return {items,result:'只看现在能查到的材料，这笔订单到了哪一步？'}
    const reason = receipts?'客户签收记录的日期、签名和订单号都能核对。':
      weights[1]?'上午公告只说当时在商谈，下午是否签收还要查。':'只有同一张没日期的图，不能确认谈过。'
    const judgment = judged(answer===conclusion,'你选的说法有依据。','你选的说法和材料对不上。请再看一遍下面的依据。','这些材料能证实什么？'+inferences.indexOf(answer))
    const formula = (answer===conclusion?'':'应选「'+describeEvidence(conclusion)+'」。')+reason
    if (batch<2) items.push(row(action('batch','换一批消息再查',()=>change({...start,batch:batch+1,expanded:true}),true)))
    return {items,judgment,formula,result:'看到 '+count+' 条消息，查到 '+lines+' 个来源。能证明客户收到了货的记录有 '+receipts+' 份。'}
  },s=>s.batch===2 && !!s.answer)
}
