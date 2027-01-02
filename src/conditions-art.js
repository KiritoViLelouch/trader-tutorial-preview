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

/** @typedef {{days:number,limit:number,inclusive:boolean,paused:boolean,end?:number,person?:string,rangeWords?:number}} RangeRule */
/** @typedef {import('./experiment.js').Experiment & {firstRange?:RangeRule}} RangeState */

/** 旧档里五天只有一种日期范围，三天却可能在第 3、4、5 天量过。
 * @param {string} name @param {RangeRule} rule */
export function rangeRecord(name,rule) {
  const end=rule.end??(rule.days===5?5:null)
  const dates=end==null?'旧档 '+rule.days+' 天，日期未记':'第 '+(end-rule.days+1)+' 至 '+end+' 天'
  return name+' · '+dates+'，'+boundary(rule.limit,rule.inclusive)+'，'+(rule.rangeWords===2?rule.paused?'算横盘，先不买也不卖':'不算横盘，还得查别的条件':decision(rule.paused))+'。'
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
    const focus=s.own?'按同桌的规则，':'按我的规则，'
    const revise=patch=>change({...patch,shown:false,tomorrow:-1})
    const next=s.tomorrow>=0?nextCloses[s.tomorrow]:undefined
    const snapshot={days,limit,inclusive,rangeWords:2,paused:verdict.pause,end:s.seen,person:s.own?'同桌':'我'}
    const original=s.own?rangeRecord('我',s.own):''
    const current=rangeRecord(snapshot.person,snapshot)
    const items=/** @type {HTMLElement[]} */ ([conditionsRange({prices:series,start:windowStart,
      summary:verdict.missing?undefined:verdict,next})])
    if (next!==undefined) {
      if (original) items.push(el('p','note',original))
      items.push(el('p','note',current))
      const first=state.firstRange
      const prior=first?rangeRecord(first.person??'旧档',first):''
      if (prior&&prior!==current) items.push(more('看看第一次看到明天的价格前，你是怎么判断的',prior))
      items.push(row(action('range-next-branch','换一个第 6 天的收盘价',()=>change({tomorrow:1-s.tomorrow})),
        action('range-return','回看昨天的判断',()=>change({tomorrow:-1},'range-tomorrow'))))
      return {items,result:'第 6 天收在 '+price(next)+'。判断前几天算不算横盘，不能用第 6 天的价格。'}
    }
    if (s.shown) {
      if (original) items.push(el('p','note',original))
      items.push(action('range-edit','调整条件',()=>revise({})),
        action('range-reset','从头再选一组收盘价',()=>change({own:null,before:null,seen:1,shown:false},'换一组收盘价')))
      if (!s.own) items.push(action('range-share','让同桌也来判断这几天算不算横盘',()=>change({own:snapshot,shown:false},'看最近几天'),true))
      if (s.set===0&&s.seen===5) items.push(action('range-tomorrow',state.firstRange?'再看明天':'看明天',()=>{
        state.firstRange??=snapshot
        change({tomorrow:0,before:s.before??snapshot},'range-next-branch')
      }))
    } else {
      items.push(selectOne('看最近几天',[5,3],days,days=>revise({days}),n=>'最近 '+n+' 天'),
        selectOne('最高和最低收盘价能差多少',thresholds,limit,limit=>revise({limit}),n=>'最多差 '+price(n)),
        selectOne('正好差这么多，算不算',[true,false],inclusive,inclusive=>revise({inclusive}),same=>same?'刚好相等也算':'相等不算'))
      if (!s.own&&s.seen===1) items.push(selectOne('换一组收盘价',[0,1,2,3],s.set,set=>revise({set,seen:1}),i=>changeNames[i]))
      if (!verdict.missing) items.push(action('range-check','看看算不算横盘',()=>change({shown:true,done:true},'range-edit'),true))
    }
    if (s.seen<rangeSets[s.set].length) {
      items.push(action('range-reveal','看第 '+(s.seen+1)+' 天的收盘价',()=>change({seen:s.seen+1,shown:false},
        s.seen+1===rangeSets[s.set].length?'range-check':'range-reveal'),true))
    }
    const result=verdict.missing?'还要看 '+verdict.missing+' 天的收盘价。点按钮看下一天的收盘价。':
      !s.shown?'这几天最高和最低的收盘价相差 '+price(verdict.span)+'。再看看股价有没有来回走，差这么多算不算横盘。':
        (verdict.turns?'收盘价有涨有跌，或者每天都一样。':'收盘价只朝一个方向走。')+(verdict.fits?'收盘价相差的金额符合条件。':'这两个价的差额不符合你定的条件。')+
          focus+(verdict.pause?'这几天算横盘，先不买也不卖':'这几天不算横盘')+'。'+(!verdict.pause?'还得看别的条件，才能决定要不要买卖。':'')
    return {items,formula:s.shown?current:original||undefined,result}
  },s=>s.done)
}

const times=['9:30','10:00','11:00','收盘']
const nextNames=['看 10:00 的成交价','看 11:00 的成交价','看今天的收盘价','看第二天的开盘价']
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
    const comparison=step===4?[{label:'我和一直没动的账户比',value:net(my.diff)},{label:'同桌和一直没动的账户比',value:net(other.diff)}]:[]
    const items=/** @type {HTMLElement[]} */ ([conditionsTape({prints,marks,compare:comparison,next:my?.next??undefined})])
    if (step<0) {
      const field=s.person==='own'?'own':'friend'
      const rule=s[field]
      const title=field==='own'?'我的条件':'同桌的条件'
      const edit=patch=>change({[field]:{...rule,...patch}})
      items.push(selectOne('和昨天收盘价差几元',[1,2],rule.threshold,threshold=>edit({threshold}),n=>'和昨天收盘价差 '+n+' 元'),
        selectOne('正好差这么多算不算',[true,false],rule.inclusive,inclusive=>edit({inclusive}),n=>n?'正好差这么多也算':'必须超过'),
        selectOne('符合后怎么做',[true,false],rule.act,act=>edit({act}),n=>n?'第一次符合就买卖一手':'只记下来，不买卖'))
      if (field==='own') {
        items.push(row(action('tick-direction',up?'换成跌了再买':'换成涨了再卖',()=>change({up:!up})),
          action('tick-person','写同桌的条件',()=>change({person:'friend'},'和昨天收盘价差几元'),true)))
      } else {
        items.push(row(action('tick-person','回到我的条件',()=>change({person:'own'},'和昨天收盘价差几元')),
          action('tick-lock','条件写好了，开始看价格',()=>{
            state.firstTick??={up,own:{...own},friend:{...friend},ending}
            change({step:0,repeat:!!viewed[pathKey(up,ending)]},'tick-next')
          },true)))
      }
      return {items,formula:(up?'原来有 100 股。现在卖，和留到第二天开盘再卖，看看差多少钱。':'你有 4,000 元现金，没有股票。要是今天买到，明天开盘就全卖掉。')+'昨天收盘和今天 9:30 都是 30 元。只在 10 点和 11 点看价格。',result:proverb+'。'+title+'：'+direction(up)+'。'}
    }
    if (step>0) items.push(action('tick-back','回去看上一笔成交',()=>change({step:step-1},'tick-next')))
    if (step<4) items.push(action('tick-next',nextNames[step],()=>{
      const repeat=s.repeat||!!viewed[pathKey(up,ending)]
      if (step===3) {
        viewed[pathKey(up,ending)]=true
        state.firstTick??={up,own:{...own},friend:{...friend},ending}
      }
      change({step:step+1,repeat},step===3?'tick-replay':'tick-next')
    },true))
    else {
      items.push(row(action('tick-replay','重新写条件再试一次',()=>change({step:-1,person:'own'},'和昨天收盘价差几元'),true),
        action('tick-ending','换一个结局',()=>change({step:3,ending:1-ending,repeat:!!viewed[pathKey(up,1-ending)]},'tick-next'))))
      if (state.firstTick) {
        const old=state.firstTick
        const oldDiff=rule=>tickRule(old.up,rule.threshold,rule.inclusive,rule.act,4,old.ending).diff
        const text=rule=>(rule.inclusive?'达到 ':'超过 ')+rule.threshold+' 元'+(rule.act?'就买卖一手':'只记')
        items.push(more('看第一次的记录',direction(old.up)+'。我'+text(old.own)+'，和一直没动的账户比相差 '+net(oldDiff(old.own))+
          '；同桌'+text(old.friend)+'，和一直没动的账户比相差 '+net(oldDiff(old.friend))+'。'))
      }
    }
    const details=(result,rule)=>result.index>=0?times[result.index]+' '+price(result.price)+(up?'卖一手':'买一手'):
      !rule.act&&result.trigger>=0?'达到了，只记下来，不买卖':step<2?'等下一笔':'价格没到约好的数'
    const note=s.repeat||step<4&&viewed[pathKey(up,ending)]?'这段走势你已经看过了。这次用同样的价格再试一次。':''
    const result=step===4?'第二天开盘 '+price(my.next)+'。我和一直没动的账户比 '+net(my.diff)+'，同桌和一直没动的账户比 '+net(other.diff)+'。'+
      (my.index<0?'我'+details(my,own)+'。':'')+(other.index<0?'同桌'+details(other,friend)+'。':''):
      step===0?'刚开盘，两个人都不能再改条件了。点「看 10:00 的成交价」。':'我：'+details(my,own)+'。同桌：'+details(other,friend)+'。'
    return {items,formula:step===4?(up?'（卖价 − 第二天开盘价）':'（第二天开盘价 − 买价）')+' × 100 股。如果没买也没卖，两个账户就相差 0 元。':undefined,
      result:note+result}
  },s=>s.step===4,{locked:true})
}

/** @satisfies {Record<number,import('./story.js').Lab>} */
export const conditionsLab={1:range,2:intraday,...reactionLab}
