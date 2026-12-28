import {turnPaper} from './turn-visuals.js'
import {photograph,recordToday} from './turn-math.js'
import {money} from './numbers.js'
import {amount,choice} from './tasks.js'

const help={id:'A15',part:1,label:'回看越过才算'}
const timing={id:'A15',part:5,label:'回看证据到来那天'}
const rules=['碰到中间价就记下','越过才记下']
const deadlines=['只到第 7 天','再看第 8 天']
const later=['后来转向','只是歇一下']
const decisions=['今天第一次记下','今天不记','前面已经记过']
const date=n=>'第 '+n+' 天'
const price=n=>money(n)+' 元'
const description=t=>t?date(t.day)+'收 '+price(t.close)+'，已离开 '+price(t.away):'还没有，日期和差额都留空'

/** @type {import('./story-end.js').StoryModel} */
export const turnsStory={
  title:'一张只有左半边的照片',variants:['涨到两次 56','跌到两次 47'],chooseAtStart:true,steps:8,
  frame(group,path) {
    const [middle,basis,long,continued]=path
    const until=long?8:7
    // 选路之后才揭第六天，每次决定只多给一个收盘。
    const count=continued==null?5:Math.min(until,6+path.length-4)
    const {level,extreme,bars,early,strict}=photograph(group,continued,count)
    const current=basis?strict:early
    const log=[]
    const changed=early?.day!==strict?.day?early?.day:null
    /** @type {import('./story-end.js').StoryFrame['figure']} */
    const figure=(compared,choose)=>{
      const marked=compared?(middle==null?3:(changed??count)-1):null
      return turnPaper({bars,axis:{min:44,max:59,ticks:[45,48,51,54,57]},slots:8,cover:(long==null?8:until)-bars.length,
        selected:marked??(middle==null?undefined:count-1),
        marks:marked==null?[]:[{index:marked,label:date(marked+1)+' '+price(bars[marked].close)}],
        lines:middle==null?[]:[{price:level,label:'中间价'}],
        picks:middle==null?[2,3,4]:undefined,onPick:middle==null&&choose?i=>choose(i===3?0:1):undefined})
    }
    if (middle==null) return {log,figure,story:'试算 · 只看前五收。两次都到 '+price(extreme)+'，右边先盖住。',
      prompt:'点两次之间折回的地方。锁住哪一个价？',choices:['第 4 天的 '+price(level),'两次都到的 '+price(extreme)],
      gate:{correct:0,message:'两次同价的中间，只有第 4 天折回到 '+price(level)+'。重新锁一次。',help}}
    log.push('锁住 '+price(level)+'。')
    if (basis==null) return {log,figure,story:'碰到也记，可以早一点留意。给图形盖章要等收盘越过线，相等不算。',
      prompt:'你自己的那一列，怎么记？',choices:rules}
    log.push(rules[basis]+'。')
    if (long==null) return {log,figure,story:'只记第一次。没发生之前，日期和距离都空着。',
      prompt:'约好查到哪天。',choices:deadlines}
    log.push(deadlines[long]+'。')
    if (continued==null) return {log,figure,count:until,story:rules[basis]+'，查到'+date(until)+'。',prompt:'给照片接上哪段后来？',choices:later}
    log.push(later[continued]+'。')
    const recorded=path.slice(4,until-1)
    for (const [i,pick] of recorded.entries()) log.push(date(i+6)+'收 '+price(bars[5+i].close)+'。'+decisions[pick]+'。')
    const gateReason=changed?'第一次分开在'+date(changed)+'。正好碰到，只能按提前观察记。':
      '当天要和 '+price(level)+' 比。还没到线，日期先空着。'
    const deadline='按“'+rules[basis]+'”，只查到'+date(until)+'。'
    if (recorded.length<until-5) {
      const pick=recordToday(current,count)
      return {log,figure,count:until,story:deadline+date(count)+'收 '+price(bars[count-1].close)+'。',
        prompt:'你的记录写哪一句？',choices:decisions,
        gate:{correct:pick,message:gateReason+(pick===2?'只记第一次，不能往后挪。':''),help}}
    }
    const strictChoices=Array.from({length:until-5},(_,i)=>date(6+i)).concat('还没有')
    const correct=strict?strict.day-6:strictChoices.length-1
    if (path.length===until-1) return {log,figure,count:until,
      story:deadline+'你的记录是'+(current?date(current.day):'空白')+'。',
      prompt:'现在改成越过才算。最早哪天收盘'+(group?'高过 ':'低过 ')+price(level)+'？',choices:strictChoices,
      gate:{correct,message:gateReason+'只碰到还不算越过。',help:timing}}
    log.push('按越过算，'+strictChoices[correct]+'。')
    const question=current?amount('按你选的办法，记下当天离原'+(group?'低':'高')+'处几元？','元',current.away,
      '取第一次登记的收盘与 '+price(extreme)+' 的差，取正数，填整数元。记录日收 '+price(current.close)+'。',
      price(current.close)+' 和 '+price(extreme)+' 相差 '+price(current.away)+'。'):
      choice('这一列的距离怎么填？',['留空','填 0 元'],0,'没发生就没有距离，不能记作零。')
    const stamp=strict?'符合'+(group?'双底':'双顶'):'还不能给图形盖章'
    return {log,figure,step:until,count:until,choices:[],story:deadline+stamp+'。',prompt:'核对第一次记下时的距离。',
      checks:[question],help:[help],findings:['碰到也记 · '+description(early)+'。','越过才记 · '+description(strict)+'。'],
      conclusion:'用碰到的办法找一次碰线却没转向，再用越过才记的办法找一次多看一天才过线。两次都核对当时的距离。'}
  }
}
