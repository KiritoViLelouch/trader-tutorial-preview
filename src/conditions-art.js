import {el} from './dom.js'
import {money} from './numbers.js'
import {action,experiment,row} from './experiment.js'
import {more,selectOne} from './chart-tools.js'
import {rangeSets,pauseRule,tickRule} from './conditions-math.js'
import {conditionsRange,conditionsTape} from './conditions-visuals.js'
import {conditionsGaps} from './conditions.js'
import {reactionLab} from './reaction-art.js'

const price=n=>money(n)+' 元'
const net=n=>money(n,0,true)+' 元'
const direction=up=>up?'冲高卖出':'下探买入'
const changeNames=['原来的一段','每天涨一角','每天跌一角','每天都一样']
const thresholds=[0.2,0.4,0.6]
const nextCloses=[31,29]
const decision=paused=>paused?'暂停':'再查下一条'
const boundary=(limit,inclusive)=>(inclusive?'差不超过 ':'差要小于 ')+price(limit)

/** @typedef {{days:number,limit:number,inclusive:boolean,paused:boolean,end?:number,person?:string}} RangeRule */
/** @typedef {import('./experiment.js').Experiment & {firstRange?:RangeRule}} RangeState */

/** 旧档里五天只有一种日期范围，三天却可能在第 3、4、5 天量过。
 * @param {string} name @param {RangeRule} rule */
export function rangeRecord(name,rule) {
  const end=rule.end??(rule.days===5?5:null)
  const dates=end==null?'旧档 '+rule.days+' 天，日期未记':'第 '+(end-rule.days+1)+' 至 '+end+' 天'
  return name+' · '+dates+'，'+boundary(rule.limit,rule.inclusive)+'，'+decision(rule.paused)+'。'
}

/** @param {RangeState} state @param {()=>void} save */
function range(state,save) {
  // 旧版 before 只在五日揭完之后保存。没记是谁时，不替它认人。
  const old=state.sample?.before??state.past?.find(entry=>entry.before)?.before
  if (old) state.firstRange??={...old,end:5}
  const initial={set:0,seen:1,days:5,limit:0.4,inclusive:true,shown:false,done:false,
    own:/** @type {RangeRule|null} */ (null),before:/** @type {RangeRule|null} */ (null),tomorrow:-1}
  return experiment(state,save,initial,conditionsGaps[1],(s,change)=>{
    const series=rangeSets[s.set].slice(0,s.seen)
    const {days,limit,inclusive}=s
    const verdict=pauseRule(series,days,limit,inclusive)
    const windowStart=Math.max(0,s.seen-days)
    const focus=s.own?'另一人的规则':'我的规则'
    const revise=patch=>change({...patch,shown:false,tomorrow:-1})
    const next=s.tomorrow>=0?nextCloses[s.tomorrow]:undefined
    const snapshot={days,limit,inclusive,paused:verdict.pause,end:s.seen,person:s.own?'同桌':'我'}
    const original=s.own?rangeRecord('我',s.own):''
    const current=rangeRecord(snapshot.person,snapshot)
    const items=/** @type {HTMLElement[]} */ ([conditionsRange({prices:series,start:windowStart,
      summary:verdict.missing?undefined:verdict,next})])
    if (next!==undefined) {
      if (original) items.push(el('p','note',original))
      items.push(el('p','note',current))
      const first=state.firstRange
      const prior=first?rangeRecord(first.person??'旧档',first):''
      if (prior&&prior!==current) items.push(more('看首次揭开前的记录',prior))
      items.push(row(action('range-next-branch','换另一种明天',()=>change({tomorrow:1-s.tomorrow})),
        action('range-return','回看昨天的判断',()=>change({tomorrow:-1},'range-tomorrow'))))
      return {items,result:'第 6 天收在 '+price(next)+'。这一天不计入上面的判断。'}
    }
    if (s.shown) {
      if (original) items.push(el('p','note',original))
      items.push(action('range-edit','调整条件',()=>revise({})),
        action('range-reset','换一段重新量',()=>change({own:null,before:null,seen:1,shown:false},'换一段收盘')))
      if (!s.own) items.push(action('range-share','把同一段交给另一人',()=>change({own:snapshot,shown:false},'看最近几天'),true))
      if (s.set===0&&s.seen===5) items.push(action('range-tomorrow',state.firstRange?'再看明天':'看明天',()=>{
        state.firstRange??=snapshot
        change({tomorrow:0,before:s.before??snapshot},'range-next-branch')
      }))
    } else {
      items.push(selectOne('看最近几天',[5,3],days,days=>revise({days}),n=>'最近 '+n+' 天'),
        selectOne('允许的收盘价差',thresholds,limit,limit=>revise({limit}),n=>'最多差 '+price(n)),
        selectOne('刚好等于边界',[true,false],inclusive,inclusive=>revise({inclusive}),same=>same?'刚好相等也算':'相等不算'))
      if (!s.own&&s.seen===1) items.push(selectOne('换一段收盘',[0,1,2,3],s.set,set=>revise({set,seen:1}),i=>changeNames[i]))
      if (!verdict.missing) items.push(action('range-check','核对两项条件',()=>change({shown:true,done:true},'range-edit'),true))
    }
    if (s.seen<rangeSets[s.set].length) {
      items.push(action('range-reveal','揭第 '+(s.seen+1)+' 天收盘',()=>change({seen:s.seen+1,shown:false},
        s.seen+1===rangeSets[s.set].length?'range-check':'range-reveal'),true))
    }
    const result=verdict.missing?'还缺 '+verdict.missing+' 天。先把这几天的收盘写全。':
      !s.shown?'跨度 '+price(verdict.span)+'。再查是否有来回，以及价差是否合格。':
        (verdict.turns?'有来回或全平。':'只朝一个方向走。')+(verdict.fits?'价差合格。':'价差没过条件。')+
          focus+decision(verdict.pause)+'。'+(!verdict.pause?'这不表示要下单。':'')
    return {items,formula:s.shown?current:original||undefined,result}
  },s=>s.done)
}

const times=['9:30','10:00','11:00','收盘']
const nextNames=['揭开 10:00','揭开 11:00','揭开收盘','揭开第二天开盘']
const initialRule=(threshold)=>({threshold,inclusive:true,act:true})
const pathKey=(up,ending)=>(up?'sell':'buy')+ending
/** @typedef {{threshold:number,inclusive:boolean,act:boolean}} TickRule */
/** @typedef {{up:boolean, own:TickRule, friend:TickRule, ending:number}} FirstTick */
/** @typedef {import('./experiment.js').Experiment & {firstTick?:FirstTick, viewed?:Record<string,boolean>}} TickState */

/** @param {TickState} state @param {()=>void} save */
function intraday(state,save) {
  const initial={up:false,own:initialRule(1),friend:initialRule(2),person:'own',step:-1,ending:0,repeat:false}
  const viewed=state.viewed??={}
  return experiment(state,save,initial,conditionsGaps[2],(s,change)=>{
    const {up,own,friend,step,ending}=s
    const proverb=up?'不冲高不卖':'不跳水不买'
    const make=(rule,at)=>tickRule(up,rule.threshold,rule.inclusive,rule.act,at,ending)
    const my=step>=0?make(own,step):null
    const other=step>=0?make(friend,step):null
    const prints=(my?.prices??[]).map((price,i)=>({time:times[i],price}))
    const marks=[my,other].flatMap((value,i)=>value?.index>=0?[{index:value.index,
      label:up?'卖一手':'买一手',person:/** @type {'mine'|'friend'} */ (i?'friend':'mine')}]:[])
    const comparison=step===4?[{label:'我比不动',value:net(my.diff)},{label:'同桌比不动',value:net(other.diff)}]:[]
    const items=/** @type {HTMLElement[]} */ ([conditionsTape({prints,marks,compare:comparison,next:my?.next??undefined})])
    if (step<0) {
      const field=s.person==='own'?'own':'friend'
      const rule=s[field]
      const title=field==='own'?'我的条件':'同桌的条件'
      const edit=patch=>change({[field]:{...rule,...patch}})
      items.push(selectOne('和昨收差几元',[1,2],rule.threshold,threshold=>edit({threshold}),n=>'和昨收差 '+n+' 元'),
        selectOne('边界怎么算',[true,false],rule.inclusive,inclusive=>edit({inclusive}),n=>n?'刚好到也算':'必须超过'),
        selectOne('符合后怎么做',[true,false],rule.act,act=>edit({act}),n=>n?'第一次符合就做一手':'只记不做'))
      if (field==='own') {
        items.push(row(action('tick-direction',up?'看下探买入':'看冲高卖出',()=>change({up:!up})),
          action('tick-person','写同桌的条件',()=>change({person:'friend'},'和昨收差几元'),true)))
      } else {
        items.push(row(action('tick-person','回到我的条件',()=>change({person:'own'},'和昨收差几元')),
          action('tick-lock','锁住两份条件',()=>{
            state.firstTick??={up,own:{...own},friend:{...friend},ending}
            change({step:0,repeat:!!viewed[pathKey(up,ending)]},'tick-next')
          },true)))
      }
      return {items,formula:(up?'旧股 100 股，卖后与留到次日开盘比。':'现金 4,000 元，没有股。买到就次日开盘卖清。')+'昨收和 9:30 都是 30 元。只查 10:00 和 11:00。',result:proverb+'。'+title+'：'+direction(up)+'。'}
    }
    if (step>0) items.push(action('tick-back','退回上一笔',()=>change({step:step-1},'tick-next')))
    if (step<4) items.push(action('tick-next',nextNames[step],()=>{
      const repeat=s.repeat||!!viewed[pathKey(up,ending)]
      if (step===3) {
        viewed[pathKey(up,ending)]=true
        state.firstTick??={up,own:{...own},friend:{...friend},ending}
      }
      change({step:step+1,repeat},step===3?'tick-replay':'tick-next')
    },true))
    else {
      items.push(row(action('tick-replay','另写一份条件重走',()=>change({step:-1,person:'own'},'和昨收差几元'),true),
        action('tick-ending','换一个结局',()=>change({step:3,ending:1-ending,repeat:!!viewed[pathKey(up,1-ending)]},'tick-next'))))
      if (state.firstTick) {
        const old=state.firstTick
        const oldDiff=rule=>tickRule(old.up,rule.threshold,rule.inclusive,rule.act,4,old.ending).diff
        const text=rule=>(rule.inclusive?'达到 ':'超过 ')+rule.threshold+' 元'+(rule.act?'就动一手':'只记')
        items.push(more('看第一次的记录',direction(old.up)+'。我'+text(old.own)+'，相对 '+net(oldDiff(old.own))+
          '；同桌'+text(old.friend)+'，相对 '+net(oldDiff(old.friend))+'。'))
      }
    }
    const details=(result,rule)=>result.index>=0?times[result.index]+' '+price(result.price)+(up?'卖一手':'买一手'):
      !rule.act&&result.trigger>=0?'达到了，只记不做':step<2?'等下一笔':'没到门槛'
    const note=s.repeat||step<4&&viewed[pathKey(up,ending)]?'这段已经看过，本轮是重走。':''
    const result=step===4?'第二天开盘 '+price(my.next)+'。我比不动 '+net(my.diff)+'，同桌比不动 '+net(other.diff)+'。'+
      (my.index<0?'我'+details(my,own)+'。':'')+(other.index<0?'同桌'+details(other,friend)+'。':''):
      step===0?'两份条件已经锁住。刚开盘，等下一笔成交。':'我：'+details(my,own)+'。同桌：'+details(other,friend)+'。'
    return {items,formula:step===4?(up?'（卖价 − 第二天开盘价）':'（第二天开盘价 − 买价）')+' × 100 股。没交易相对 0 元。':undefined,
      result:note+result}
  },s=>s.step===4,{locked:true})
}

/** @satisfies {Record<number,import('./story.js').Lab>} */
export const conditionsLab={1:range,2:intraday,...reactionLab}
