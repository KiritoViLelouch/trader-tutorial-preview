import {choice,amount} from './tasks.js'
import {money,whole} from './numbers.js'
import {article,positions,leadersOf,leadersPending} from './leaders-math.js'
import {leadersTrack,leadersTurnover} from './leaders-visuals.js'

const link=part=>({id:'A21',part,label:part===4?'回看成交尺':part===5?'回看当天的名次':'回看两问'})
const gate=(correct,message,part=3)=>({correct,message,help:link(part)})
const percent=n=>money(n,2,true)+'%'
const companies=day=>positions.filter((_,i)=>day.meets[i]).join('、')||'没有'
const daily=(ledger,until,asking=false)=>()=>{
  const items=ledger.slice(0,until)
  const last=items.at(-1)
  return leadersTrack({days:items.map((r,i)=>asking&&i===until-1?{day:until}:
    {day:i+1,count:r.enough,streak:r.streak,confirmed:r.together}),selected:until,
    rows:last.moves.map((value,i)=>({label:positions[i],value})),market:last.market,
    readings:[{label:'第 '+until+' 天平均',value:percent(last.average)}]})
}
const amountCheck=(question,value,why)=>amount(question,'万元',value,'全场减本组，填整数。',why)
const line=(day,r)=>'第 '+day+' 天，平均 '+percent(r.average)+'，够 '+r.enough+' 家，连续 '+r.streak+' 天。'

/** @type {import('./story-end.js').StoryModel} */
export const leadersStory={
  title:'第三天晚上，这句话能发出去吗？',variants:['甲组','乙组'],steps:8,chooseAtStart:true,
  frame(group,path){
    const n=path.length
    const long=path[2]===1
    const cut=long?3:2
    const count=long?8:6
    const reference=long?path[3]??0:0
    const expanded=path[count-2]===1
    const {book,ledger,content,first,last,amounts}=article(group,cut,reference,expanded,n===count?path.at(-1):-1)
    const log=ledger.slice(0,Math.min(n,2)).map((r,i)=>line(i+1,r))
    if(n===2)return {log,count,story:book.name+'。'+log.join(''),figure:daily(ledger,2),
      prompt:'这份原稿截止到哪一天？',choices:['第 2 天收盘','第 3 天收盘']}
    if(n>=3)log.push('截到第 '+cut+' 天收盘')
    if(long&&n===3)return {log,count,story:book.name+'原来的前两天留着。'+line(2,ledger[1]),
      prompt:'第 3 天三家公司不变，只换大盘。',choices:['大盘持平','大盘涨 3%']}
    if(long&&n>3)log.push('第 3 天大盘'+(reference?'涨 3%':'持平'))
    if(n<2||long&&n===4) {
      const day=n<2?n+1:3
      const row=ledger[day-1]
      const correct=companies(row)
      const place=day===1?group:day===2?1-group:reference
      const other=correct==='左、中'?'左、中、右':'左、中'
      const lead=day===1?'试算 · 先固定三家。组平均和至少两家都要上涨、涨幅超过大盘，才续一天。两组和两个截止日都要走，遇一次两边成交都增加。':line(day-1,ledger[day-2])
      return {log,count,story:book.name+' · '+lead,figure:daily(ledger,day,true),
        prompt:'第 '+day+' 天，哪几家上涨且涨幅超过大盘？',choices:place?[other,correct]:[correct,other],
        gate:gate(place,'逐家核对两条线，等于任何一条都不算。')}
    }
    if(long&&n>=5)log.push(line(3,last))
    if(n===count-3)return {log,count,story:book.name+' · '+line(cut,last),figure:daily(ledger,cut),
      work:[choice('第 '+cut+' 天涨幅最高的是哪一家？',positions,positions.indexOf(first),'只比截止当天的三根横条。')],checkWork:true,
      prompt:'现在签下原稿，连续数够三天了吗？',choices:['已经够三天','还不够三天'],gate:gate(Number(last.streak<3),last.streak===2?'才连续两天，还差一天。':
        last.streak>=3?'三天都符合两条要求，已经连够三天。':'有一天不符合就从头数，不能把日历上的天数当作连续数。')}
    const pin={key:group+'-'+cut,line:content}
    log.push(content)
    if(n===count-2)return {log,pin,count,story:'原稿 · '+content+'独立对账。截止日前一天全场 '+whole(book.total)+' 万元，本组 '+book.team+
      ' 万元。截止日本组 '+book.today+' 万元。',
      prompt:'只改截止日全场成交额。',choices:['全场不变','全场多 300 万元']}
    const {prev,today,delta,points}=amounts
    log.push('截止日全场 '+whole(today.total)+' 万元，本组 '+whole(today.team)+' 万元')
    if(n===count-1)return {log,pin,count,story:content+'两天都用本组除以全场。另查其余有没有减少。',
      figure:()=>leadersTurnover({rows:[{label:'前一天',...prev},{label:'截止日',total:today.total,team:today.team}]}),
      work:[amountCheck('截止日其余成交额',today.other,'只扣当天的本组金额。'),
        choice('本组占比升高了吗？',['升高','没升高'],Number(points<=0),'分别算当天的比例，看分母也变了多少。'),
        choice('其余成交额减少了吗？',['减少','没减少'],Number(delta>=0),'比较两个余数，不比较它们占几成。')],
      checkWork:true,prompt:'原稿封存。只再翻一天，哪一种后来？',choices:long?['下一天这一组一起涨','下一天这一组一起跌']:['第 3 天大盘持平','第 3 天大盘涨 3%']}
    const later=ledger.at(-1)
    const winner=leadersOf(later.moves,positions)[0]
    const note='本组成交占 '+money(today.share)+'%，比前一天'+(points>0?'高':'低')+' '+money(Math.abs(points))+' 个百分点。其余成交 '+whole(today.other)+' 万元，比前一天'+(delta>0?'多':'少')+' '+whole(Math.abs(delta))+' 万元。'
    log.push(line(cut+1,later))
    const firstDay=ledger.findIndex(r=>r.streak>=3)
    return {log,count,step:n,pin,story:'原稿 · '+content+note,figure:daily(ledger,cut+1),
      choices:[],prompt:'后来只核到第 '+(cut+1)+' 天。把“今天的龙头，以后还是它”改成可核对的一句。',checks:[
        choice('哪句能写在当时的原稿里？',['这家公司以后还排第一','第 '+cut+' 天，'+book.name+'涨幅第一是'+first],1,'锁定日期和名单，后一天另查。'),
        choice('后来第 '+(cut+1)+' 天，按涨跌幅排第一的是谁？',positions,positions.indexOf(winner),'只看后来那一天，跌得最少也可能在第一位。'),
        choice('从成交额变化可知什么？',['能找出哪一批人转了钱','只能确认各部分的成交变化'],1,'每笔都同时有买家和卖家，成交额无法识别是谁转了钱。')],
      findings:[firstDay<0?'仍未够三天。逐日看，没过两问的地方要断开。':'第 '+(firstDay+1)+' 天才第一次连够三天。','第 '+(cut+1)+' 天涨幅第一是'+winner+'，这条后来不改原稿。'],
      help:[link(3),link(5),link(4)],passedText(routes){
        const pending=leadersPending(routes)
        return pending.length?'这份已核过。还差'+pending.join('、')+'。':'甲乙两组和两个截止日都核过了，也见过两边成交都增加。'
      }}
  }
}
