import {el} from './dom.js'
import {judged,action,experiment,row,switches} from './experiment.js'
import {sourceThreads} from './source-threads.js'
import {messageSource,traceBatch} from './habit-math.js'
import {sourceGap,evidence} from './habits.js'

/** @typedef {{batch:number,opened:number[],expanded:boolean,source:number,read:number[],
 *   answer:string,unavailable:boolean,folded:boolean}} Traces */
const inferences = ['打听中','已签收','仍无法判断']
const titles = ['旧截图','公司公告','签收记录']

/** @type {import('./story.js').Lab} */
export function traceMessages(state,save) {
  /** @type {Traces} */
  const start = {batch:0,opened:[],expanded:false,source:-1,read:[],answer:'',unavailable:false,folded:false}
  return experiment(state,save,start,sourceGap,(s,change)=>{
    const {batch,source,opened,expanded,read,answer,unavailable,folded} = s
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
      const content = source===2 && unavailable?'签收记录打不开，标为待查。这一条暂时不能当作凭据。':evidence[source]
      items.push(el('p','source-note',content))
    }
    if (!expanded) {
      const expand = action('expand','展开其余',()=>change({expanded:true}),true)
      expand.disabled = opened.length<2
      items.push(row(expand))
      return {items,result:opened.length>=2?'这几条线到了同一个地方。再看其余的。':
        '再选 '+(2-opened.length)+' 条不同的消息，看看从哪来。'}
    }
    const fold = action('collect',folded?'看连线':'折成出处',()=>change({folded:!folded}))
    const controls = row(fold)
    if (batch===2 && read.includes(2)) controls.append(action('unavailable',unavailable?'恢复记录':'假设打不开',
      ()=>change({unavailable:!unavailable,source:2,answer:''})))
    items.push(controls)
    if (!read.includes(batch)) return {items,result:'打开「'+titles[batch]+'」，看看谁在什么时候写了什么。'}
    items.push(switches('哪一步有依据',inferences,answer,v=>change.answer({answer:v})))
    if (!answer) return {items,result:'按当前能核对的材料，这笔订单进展到哪一步？'}
    const reason = conclusion==='已签收'?'客户签收记录的日期、签名和订单号都能核对。':
      conclusion==='打听中'?'公告只说仍在商谈。没有可核实的签收记录。':'只有同一张没日期的图。'
    const judgment = judged(answer===conclusion,'有依据。','再查出处。','哪一步有依据'+inferences.indexOf(answer))
    const formula = (answer===conclusion?'':'应选「'+conclusion+'」。')+reason
    if (batch<2) items.push(row(action('batch','换一批',()=>change({...start,batch:batch+1,expanded:true}),true)))
    return {items,judgment,formula,result:'看到 '+count+' 条消息，追到 '+lines+' 处。能确认这笔货已签收的记录有 '+receipts+' 份。'}
  },s=>s.batch===2 && !!s.answer)
}
