import {choice,amount} from './tasks.js'
import {money,whole} from './numbers.js'
import {storyPage,tomorrow} from './sentiment-data.js'
import {fillState,snapshot,ranking,sentimentPassed} from './sentiment-math.js'
import {sentimentMood,sentimentLimits} from './sentiment-visuals.js'

const link=(part,label)=>({id:'A20',part,label})
const gate=(correct,message,part)=>({correct,message,help:link(part,'回看这一格')})
const places=['前两家','全部六家']
const rate=info=>amount('上涨占比','%',Number(info.pct.toFixed(2)),
  '涨家数 ÷ 这次可比家数 × 100%，保留两位小数。','只数本次范围。收平也在分母里。')
function record(place,info) {
  return place+'有 '+info.up+' 家涨、'+info.down+' 家跌，上涨占 '+money(info.pct)+'%。成交从 '+whole(info.prior)+' 股到 '+
    whole(info.today)+' 股，至少两连板 '+info.chains+' 家。亮 '+info.score+' 格，'+info.word+'。'
}
const changes=rows=>ranking(rows).map(({key,name,move})=>({key,name,move}))
function grades(info) {
  return [
    {label:'涨家数过半',state:info.marks[0],value:info.up+' / '+info.compared+' 家'},
    {label:'成交增加',state:info.marks[1],value:info.prior==null?'':whole(info.prior)+' → '+whole(info.today)+' 股'},
    {label:'至少两连板',state:info.marks[2],value:info.chains==null?'':info.chains+' 家'}
  ]
}

/** @type {import('./story-end.js').StoryModel} */
export const sentimentStory={
  title:'给那张只截前两行的图回一句话',variants:['甲日','乙日'],chooseAtStart:true,steps:7,
  frame(day,path){
    const all=storyPage(day)
    const n=path.length
    const [which,checkVolume,checkClose]=path
    const date=day?'乙日':'甲日'
    const log=[]
    if(!n)return {log,count:5,story:'试算 · '+date+'。今天六家都从 10 元开盘，昨收也全是 10 元。按今日涨跌幅排。甲、乙两天各核对一次才过关。',
      prompt:'先写明这句话说的是谁。',choices:['取前两家','六家全看']}
    const place=places[which]
    const rows=which?all:all.slice(0,2)
    const {quantity,settled,missing}=fillState(path)
    const info=snapshot(rows,quantity,settled)
    const count=n===1?5:n===2?5+Number(!checkVolume):5+missing
    const heading=date+' · '+place
    const figure=()=>sentimentMood({scope:heading,rows:changes(rows)})
    log.push(heading)
    if(n===1)return {log,count,story:'对齐昨收 10 元。平盘也留在分母，上涨占比只按这次选的名单算。',figure,work:[rate(info)],checkWork:true,
      prompt:'算完这一列，再看哪一栏？',choices:['只看红绿','补看成交股数']}
    log.push('上涨占 '+money(info.pct)+'%，'+(checkVolume?'看过成交量':'还差量'))
    const headline=heading+'，上涨占 '+money(info.pct)+'%。'
    if(n===2)return {log,count,story:headline+(quantity?'同一批昨天 '+whole(info.prior)+' 股，今天 '+whole(info.today)+' 股。':'还差量，暂不能打总数。'),
      figure,prompt:'今天上限都是 11 元。接下来，把价格查到哪里？',choices:['看最高价','对到收盘']}
    log.push('碰过 '+info.touched+' 家，'+(checkClose?'核过收盘':'还差收盘'))
    for(let i=3;i<Math.min(n,3+missing);i++) {
      const prev=fillState(path.slice(0,i))
      log.push(prev.quantity||!prev.settled&&path[i]===1?'补回收盘记录':'补回两天成交量')
    }
    const table=()=>sentimentMood({scope:heading,checks:grades(info)})
    const evidence='最高到过 11 元的有 '+info.touched+' 家。'+(settled?(day?'今天最高的那家也只收在 10.60 元。':'第一家最近三天收 9.09、10.00、11.00 元，末两天都收在上限。第二家只收 10.80 元。'):'连板还得查收盘。')
    if(!quantity||!settled) {
      const both=!quantity&&!settled
      const volume='补看两天成交股数'
      const close='补查收盘记录'
      return {log,count,story:headline+evidence,figure:table,prompt:'总数待补。'+(both?'先补哪一项？':'还缺哪一项？'),
        choices:both?[volume,close]:[quantity?close:volume,quantity?'把碰过的都算收住':'把量当作没变'],
        gate:both?undefined:gate(0,quantity?'最高到过上限，还要查收盘。':'没看成交股数，不能填成持平。',quantity?3:2)}
    }
    if(n===count-2)return {log,count,story:headline+evidence,figure:table,
      work:[amount('今天亮几格','格',info.score,'涨家数过半、成交增多、有人至少两连板，每个“是”加一格。填整数。','看三格里的“是”，不是把家数相加。')],checkWork:true,
      prompt:'还要确认一件事。今天收在涨停的有几家？',choices:['一家收住','没有收住的'],
      gate:gate(day,'查收盘是否等于 11 元，不能只查今天最高。',3)}
    const original=record(place,info)
    log.push(original)
    const other=1-which
    const rest=other?all:all.slice(0,2)
    const info2=snapshot(rest)
    if(n===count-1)return {log,count,story:'原句 · '+original,figure:()=>sentimentMood({scope:'现在换到'+places[other],rows:changes(rest),checks:grades(info2)}),
      work:[rate(info2)],checkWork:true,prompt:'再算一次上涨占比。两份记录写好后，选一种后来试算。',choices:['第一名明天涨','第一名明天跌']}
    const today=all[0].bars.at(-1)
    const later=tomorrow(today.close,path.at(-1)?-1:1)
    log.push('换到'+places[other]+'，上涨占 '+money(info2.pct)+'%。第一名明天收 '+money(later.close)+' 元。')
    const source=day?'其余四家昨天共 4,000 股，今天共 6,000 股。前两家成交减少，六家反而增多。':'补齐六家，才看见有三家跌。'
    return {log,count,step:n,story:'原句 · '+original+'另一个范围 · '+record(places[other],info2),
      figure:()=>sentimentLimits({title:'今日第一名 · 试算',bars:[{...today,label:'今天'},later],selected:1,part:'close'}),
      choices:[],prompt:'前两行藏住了什么？再检查一句关于明天的话。',checks:[
        choice('只截前两家，看漏了哪件事？',['另外还有三家下跌','其余四家合计成交增多'],day,source),
        choice('朋友想再加一句“明天也会涨”，能加吗？',['能，三格能预报明天','不能，明天另记'],1,
          '两份记录只描述今天。第一名试收 '+money(later.close)+' 元，另一路也能接上。')],
      findings:[source,'这条试算只改第一名明天的收盘，今天两份记录都保留。'],
      help:[link(1,'回看分母'),link(6,'回看三问')],passedText(routes){
        return sentimentPassed(routes)?'甲日和乙日都核过了。':'已核对'+date+'。还差'+(day?'甲日':'乙日')+'。'
      }}
  }
}
