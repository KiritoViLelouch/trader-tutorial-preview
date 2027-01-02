import {el,link} from './dom.js'
import {money,whole} from './numbers.js'
import {action,experiment,switches} from './experiment.js'
import {more,selectOne} from './chart-tools.js'
import {phasesGaps} from './phases.js'
import {bursts,crossed,diariesReady,highDays,phaseBars,phaseName,phaseRanges,phaseRun,preset,reviewBars,statement} from './phases-math.js'
import {phaseBalance,phaseBursts,phaseChart,phaseComparison,phaseReceipts,phaseReview} from './phases-visuals.js'
import {currentMarks,diaryLab,exampleDiaries,ledgers,receiptLine} from './phases-diary.js'

/** @typedef {import('./experiment.js').Experiment} Experiment */
/** @typedef {import('./phases-diary.js').PhaseDiary} PhaseDiary */
/** @typedef {ReturnType<typeof currentMarks>[number]} Mark */

const note=text=>el('p','note',text)
const yuan=n=>money(n,Number.isInteger(n)?0:2)+' 元'
const shares=n=>whole(n)+' 股'
const yesNo=['让两天的大成交量挨在一起','隔一天再让成交量变高','把中间一天改成 3,000 股','中间一天离三倍还差 100 股','前三天都改成每天成交 1,200 股']

/** @type {import('./story.js').Lab} */
function volumeBursts(state,save) {
  const initial={sample:0,picked:/** @type {number[]} */ ([]),lock:false,counted:false,grouped:false}
  return experiment(state,save,initial,phasesGaps[1],(s,change)=>{
    const data=bursts(s.sample)
    const pick=index=>change({picked:s.picked.includes(index)?s.picked.filter(n=>n!==index):s.picked.concat(index)})
    const panel=phaseBursts({...data,bars:s.lock?data.bars:data.bars.slice(0,3),
      marked:s.counted?data.marked:[],picked:s.picked,locked:s.lock,grouped:s.grouped,onPick:s.lock?undefined:pick})
    const items=[panel]
    if (!s.lock) {
      if (s.picked.length===3) items.push(action('lock','用前三天的平均成交量作比较',()=>change({lock:true},'count'),true))
      return {items,result:s.picked.length===3?'前三天分别成交了 800 股、1,000 股和 1,200 股。用这三天的平均成交量乘 3，画一条线。':'先点前三根表示成交量的柱子，把前三天都选上。'}
    }
    items.push(switches('后面三天的量',s.grouped?[0,1,2,3,4]:[0,1,2],s.sample,sample=>change({sample}),i=>yesNo[i]))
    if (!s.counted) items.push(action('count','先数达到三倍的日子',()=>change({counted:true},'runs'),true))
    else if (!s.grouped) items.push(action('runs','把连在一起的日子算成一阵',()=>change({grouped:true}),true))
    const last=data.bars.at(-1)
    const level='前三天平均每天成交 '+shares(data.base)+'，达到 '+shares(data.threshold)+'就圈起来。正好达到也算。'
    const tally='一共 '+data.days+' 天的成交量到了三倍'+(s.grouped?'，分 '+data.runs+' 阵。':'。')
    return {items,formula:level,result:s.counted?'最后一天成交 '+shares(last.volume)+'，是前三天平均成交量的 '+money(last.volume/data.base)+' 倍。'+tally:
      '先数有几天的成交量到了线。中间隔了没到线的一天，下一次再到线才算新的一阵。'}
  },s=>s.grouped)
}

const ideas=['我觉得暂时停住','我觉得已经转弱','还分不清']
const nextBars=['看明天的第一种走势','看明天的第二种走势','看明天的第三种走势','试试收盘价正好落在线上']

/** @param {Experiment & {firstCondition?:string,conditionRevisions?:string[]}} state @param {()=>void} save */
function writeCondition(state,save) {
  const initial={view:-1,condition:-1,locked:false,branch:-1,part:/** @type {'high'|'low'|'close'} */ ('close')}
  return experiment(state,save,initial,phasesGaps[2],(s,change)=>{
    const bars=reviewBars(s.branch)
    const first=bars[0]
    const today=bars.at(-1)
    const lower=s.condition!==1&&s.condition>=0?first.low:undefined
    const upper=s.condition!==0&&s.condition>=0?first.high:undefined
    const items=[phaseReview({bars,part:s.branch<0?undefined:s.part,lower,upper})]
    if (!s.locked) {
      items.push(switches('你怎么看',[0,1,2],s.view,view=>change({view,condition:-1}),i=>ideas[i]))
      if (s.view>=0) items.push(switches('明天收盘的复查条件',[s.view],s.condition,condition=>change({condition}),
        n=>n===0?'明天收盘价低于今天的最低价':n===1?'明天收盘价高于今天的最高价':'高过最高价或低过最低价都要重看'))
      if (s.condition<0) return {items,result:s.view<0?'先选一句话，说说你现在怎么看。再选一个价格条件，图里会自动画线，不用自己填价格。':'点刚出现的价格条件，图里就会按今天的最高价或最低价画线。'}
    }
    const threshold=s.condition===0?'明天收盘低于 '+yuan(lower)+'才重看。':
      s.condition===1?'明天收盘高于 '+yuan(upper)+'才重看。':
        '明天收盘低于 '+yuan(lower)+' 或高于 '+yuan(upper)+' 就重看。'
    const written=ideas[s.view]+'。'+threshold
    if (!s.locked) {
      items.push(action('seal','存下这句话',()=>{
        if (!state.firstCondition) state.firstCondition=written
        else if (written!==state.firstCondition) {
          const revisions=state.conditionRevisions??=[]
          if (!revisions.includes(written)) revisions.push(written)
        }
        change({locked:true},'想看明天哪种走势0')
      },true))
      return {items,formula:written,result:'你已经选好了条件。点「存下这句话」，再看明天怎么走。'}
    }
    items.push(switches('想看明天哪种走势',[0,1,2,3],s.branch,branch=>change({branch}),i=>nextBars[i]))
    if (s.branch<0) return {items,formula:written,result:'你的判断已经存好了。选一种明天的走势，再看看有没有到要重新判断的时候。'}
    items.push(switches('核对哪个价',/** @type {('high'|'low'|'close')[]} */ (['high','low','close']),s.part,part=>change({part}),
      v=>v==='high'?'看盘中最高':v==='low'?'看盘中最低':'看收盘'))
    if (state.firstCondition&&written!==state.firstCondition) items.push(more('看看第一次存下的话',state.firstCondition))
    const gap=price=>money(today.close-price,2,true)+' 元'
    if (s.part==='close') items.push(el('p','note','收盘减 11 元得 '+gap(first.low)+'，减 13 元得 '+gap(first.high)+'。'))
    const direction=crossed(first,today.close)
    const due=s.condition===2?direction!=='都没':s.condition===0?direction==='下':direction==='上'
    const read=s.part!=='close'?'盘中'+(s.part==='high'?'最高 '+yuan(today.high):'最低 '+yuan(today.low))+'。你约好的是收盘以后再看。点「看收盘」，用收盘价和线比。':
      '收盘 '+yuan(today.close)+'，'+(direction==='都没'?'没有越过两端。':'越过'+direction+'端。')
    return {items,formula:written,result:read+(due?'你定的条件到了，该重新判断了。':'还没到你说的要重新判断的时候。')}
  },s=>s.branch>=0)
}

/** @type {import('./story.js').Lab} */
const diary=(state,save)=>diaryLab(state,save,phasesGaps[3])

function unfinished(state,save,part) {
  return experiment(state,save,{},phasesGaps[part],()=>({
    items:[link('learn/A24/3','回第 3 节写完三份记录','review-link')],
    result:'三份原稿写完后，再回来复查。'
  }),()=>false)
}

/** @param {Experiment} state @param {()=>void} save @param {PhaseDiary} [source] @param {boolean} [showDemo] */
function reviewDiary(state,save,source,showDemo=false) {
  const personal=diariesReady(source?.diaries)
  if (!personal&&!showDemo) return unfinished(state,save,4)
  const diaries=personal?source.diaries:exampleDiaries()
  const origin=note(personal?'你的三份原稿':'示范记录 · 三份课堂日记')
  const initial={group:0,short:false,day:5,volumes:false,mark:/** @type {Mark|null} */ (null)}
  const lab=experiment(state,save,initial,phasesGaps[4],(s,change)=>{
    const cutoff=s.short?5:8
    const day=Math.min(s.day,cutoff)
    const entries=diaries[s.group].slice(0,cutoff)
    const rows=phaseRun(s.group,entries.slice(0,-1).map(e=>e.action))
    const marks=currentMarks(rows,entries.at(-1))
    const bars=phaseBars(s.group,cutoff)
    const selected=rows[day-1]
    const acted=entries[day-1]
    const changeGroup=group=>change({group,mark:null})
    const high=s.volumes?highDays(s.group,cutoff):[]
    const items=[origin,phaseChart({bars,day:cutoff,selected:day,marks,ranges:s.short?undefined:phaseRanges(s.group),
      bursts:s.volumes?{threshold:3000,marked:Array.from({length:cutoff},(_,i)=>high.includes(i+1))}:undefined,
      onMark:mark=>change({mark,day:mark.day}),onDay:day=>change({day,mark:null})}),
      switches('对照哪份原稿',[0,1,2],s.group,changeGroup,i=>ledgers[i]),
      action('cover',s.short?'打开完整记录':'只看到第 5 天',()=>change({short:!s.short,day:5,mark:null})),
      action('volume',s.volumes?'先不看成交量的三倍线':'画出成交量的三倍线',()=>change({volumes:!s.volumes}))]
    if (s.short&&s.group!==1) {
      const other=s.group===0?2:0
      items.push(action('other','整份换到'+ledgers[other],()=>changeGroup(other)))
    }
    const decision=day===8?'':acted.action==='卖'?'决定卖掉手里的股票。':acted.action==='买'?'决定买 100 股。':'决定不动。'
    const written=ledgers[s.group]+'第 '+day+' 天原话 · '+statement(acted,selected.bar)+decision
    const volumeText=s.volumes?'第 '+high.join('、')+' 天的成交量到了前三天平均数的三倍。':''
    if (s.short) {
      const checked=s.mark?'第 '+s.mark.day+' 天'+(s.mark.filled?'实际成交。':'留下决定。'):''
      const comparison=s.group===1?'只看记录二前五天。':'记录一和记录三前五天的行情相同，原话和决定各自保留。'
      return {items,formula:written,result:checked+volumeText+comparison+'点“打开完整记录”看后三天。'}
    }
    if (!s.mark) {
      const name=phaseName(s.group,day)
      const meanings={启动:'刚走出原来的范围',拉升:'接着往上走',分歧:'来回走，方向不明',退潮:'先前的强势消退，往回落',再拉升:'来回后又往上走'}
      const label='第 '+day+' 天回看叫「'+name+'」'+(meanings[name]?'，'+meanings[name]:'')+'。'
      const prior=rows[4].bar
      const side=crossed(prior,selected.bar.close)
      const boundary=day===6&&s.group!==1?'第 5 天的最低价 '+yuan(prior.low)+'，最高价 '+yuan(prior.high)+'。第 6 天收 '+money(selected.bar.close)+' 元，'+
        (side==='都没'?'两端都没越过。':'越过'+side+'端。'):''
      return {items,formula:written,result:volumeText+label+(boundary||'点图上的标记，看看哪天做的决定，哪天真的买到或卖掉。')}
    }
    const mark=s.mark
    const decided=mark.filled?mark.day-1:mark.day
    const filled=rows[decided]
    const start='第 '+decided+' 天在「'+phaseName(s.group,decided)+'」决定'+mark.action+'。'
    const end=filled?.status==='成交'?'第 '+filled.day+' 天在「'+phaseName(s.group,filled.day)+'」成交，'+money(filled.price)+' 元。':
      '没有'+(mark.action==='买'?'买到':'卖掉')+'。'
    return {items,formula:written,result:start+end}
  },s=>s.short||s.mark!==null)
  lab.dataset.recordSource=personal?'personal':'demo'
  return lab
}

const exits=['第 5 天决定卖，没卖掉再下单','第 6 天才决定卖','一直拿到最后一天']

/** @param {Experiment} state @param {()=>void} save @param {PhaseDiary} [source] @param {boolean} [showDemo] */
function reconcile(state,save,source,showDemo=false) {
  const personal=diariesReady(source?.diaries)
  if (!personal&&!showDemo) return unfinished(state,save,5)
  const diaries=personal?source.diaries:exampleDiaries()
  const initial={plan:-2,day:3,fees:false,group:0,originalDay:1,originalGroup:0}
  const originalReceipt=(group,day,fees)=>phaseRun(group,diaries[group].slice(0,day-1).map(entry=>entry.action),fees?5:0).at(-1)
  const lab=experiment(state,save,initial,phasesGaps[5],(s,change)=>{
    const choosePlan=selectOne('怎么离场',[-2,-1,0,1,2],s.plan,plan=>change({plan,day:plan===-1?3:s.day}),
      plan=>plan===-2?(personal?'看我自己的成交记录':'看示范的成交记录'):plan===-1?'先固定第 3 天买入':exits[plan])
    const chooseFees=switches('这次每笔扣多少',[false,true],s.fees,fees=>change({fees}),on=>on?'每笔扣 5 元':'先不扣费')
    if (s.plan===-2) {
      const group=s.originalGroup??0
      const receipt=originalReceipt(group,s.originalDay??1,s.fees)
      const {day,status,shares,cash,total}=receipt
      /** @type {HTMLElement[]} */
      const items=[note(personal?'你第一次做的三份成交记录':'示范记录 · 三份模拟成交记录'),phaseBalance({shares,cash,total}),choosePlan,chooseFees,
        selectOne('想看哪份成交记录',[0,1,2],group,originalGroup=>change({originalGroup,originalDay:1}),i=>ledgers[i])]
      items.splice(1,0,note('要把记录一和记录三并排看，点第一个菜单，选「先固定第 3 天买入」。'))
      if (day<8&&status!=='不足') items.push(action('original-next','翻到第 '+(day+1)+' 天的成交记录',
        ()=>change({originalDay:day+1},day===7?'original-back':'original-next'),true))
      if (day>1) items.push(action('original-back','翻回上一张',()=>change({originalDay:day-1},day===2?'original-next':'original-back')))
      return {items,formula:receiptLine(receipt),result:status==='不足'?'加上费用后这笔钱不够，回放停在第 '+day+' 天。可以关掉费用重看原稿。':
        ledgers[group]+' · 第 '+day+' 天 · 累计费用 '+yuan(receipt.fees)+'。'}
    }
    const records=[0,2].map(group=>preset(group,s.plan<0?2:s.plan,s.fees?5:0).slice(0,s.day))
    const left=records[0].at(-1)
    const right=records[1].at(-1)
    const focused=records[s.group===0?0:1]
    const receipt=focused.at(-1)
    const items=[note(personal?'课堂对照 · 固定第 3 天买入':'示范记录 · 固定第 3 天买入'),
      phaseComparison({left,right}),choosePlan,chooseFees]
    if (s.plan<0) return {items,formula:receiptLine(receipt),
      result:'第 3 天按 23.10 元买入 100 股。两份记录买入日相同。'}
    items.push(selectOne('想看哪份成交记录',[0,2],s.group,group=>change({group}),i=>ledgers[i]))
    if (s.day<8) items.push(action('next','翻到第 '+(s.day+1)+' 天的成交记录',()=>change({day:s.day+1},s.day===7?'back':'next'),true))
    if (s.day>3) items.push(action('back',s.day===8?'回去看买入那一天':'翻回上一张',
      ()=>change({day:s.day===8?3:s.day-1},'next')))
    const chosen=s.plan===2?'一直拿到最后一天。':s.plan===1?'第 6 天才决定卖掉手里的股票。':'第 5 天决定卖掉股票，没卖掉就再下单。'
    const line=receiptLine(receipt)
    const sold=focused.find(row=>row.order==='卖'&&row.status==='成交')
    if (s.day===8) return {items,formula:chosen+line,result:ledgers[s.group]+(sold?'在第 '+sold.day+' 天按 '+money(sold.price)+' 元卖成。':'还拿着 100 股。')+
      '账上 '+yuan(receipt.total)+'，累计费用 '+yuan(receipt.fees)+'。'}
    items.push(phaseReceipts({rows:[{label:'第 '+s.day+' 天',value:line,note:receipt.status==='成交'?'本笔费用 '+yuan(receipt.fee)+'。':'没有成交就没有卖款或卖费。'}]}))
    return {items,result:chosen+'今天查 '+ledgers[s.group]+' 的成交记录。'}
  },s=>{
    if (s.plan!==-2) return s.day===8
    if (s.originalDay!==8) return false
    const receipt=originalReceipt(s.originalGroup,s.originalDay,s.fees)
    return receipt.day===8&&receipt.status!=='不足'
  })
  lab.dataset.recordSource=personal?'personal':'demo'
  return lab
}

/** @satisfies {Record<number,import('./story.js').Lab>} */
export const phasesLab={1:volumeBursts,2:writeCondition,3:diary,4:reviewDiary,5:reconcile}
