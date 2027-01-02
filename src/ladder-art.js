import {el,link} from './dom.js'
import {action,experiment,row} from './experiment.js'
import {selectOne} from './chart-tools.js'
import {money,whole} from './numbers.js'
import {gridGaps} from './grid.js'
import {defaultGrid,drawGrid,gridNext,gridPaths,gridRun} from './grid-math.js'
import {gridBook,gridRuler} from './grid-visuals.js'

/** @typedef {{width:number,steps:number,quantity:number}} Settings */
/** @typedef {import('./experiment.js').Experiment & {settings?:Settings}} LadderState */
/** @typedef {ReturnType<typeof gridRun>} GridRun */
const yuan=n=>money(n,Number.isInteger(n)?0:2)+' 元'
const signed=n=>money(n,Number.isInteger(n)?0:2,true)+' 元'
const shares=n=>whole(n)+' 股'
const choices=[['18 元到 22 元','16 元到 24 元'],['两格','四格'],['每格一手','每格两手']]
const values=[[4,8],[2,4],[100,200]]
const fields=/** @type {const} */ (['width','steps','quantity'])
const prompts=['先选好股价最低到多少、最高到多少时，你还愿意按网格买卖。','这两个价之间，你想分成几格？','最后选一选，股价每走一格，你买卖几手？']
const editNames=['改最低价和最高价','改格数','改每格股数']
const pathNames=['在 20 元上下波动','一直涨到网格上方','一直跌到网格下方','一直停在 20 元']
const sourceNames=['我的网格','示范网格','只把示范网格改成两格']

/** @param {Settings} settings @param {GridRun} run */
function ruler(settings,run) {
  const levels=Array.from({length:settings.steps+1},(_,i)=>run.low+i*run.size)
  const next=gridNext(settings,run.anchor)
  const records=run.rows.map(receipt=>({day:receipt.day,price:receipt.price,
    action:receipt.filled?receipt.reason:receipt.short?'未成交':undefined}))
  return gridRuler({levels,current:records.at(-1)?.price??20,anchor:run.anchor,nextBuy:next.buy,nextSell:next.sell,
    cash:run.cash,shares:run.shares,records})
}

/** @param {GridRun} run */
function dayResult(run) {
  const last=run.rows.at(-1)
  if (!last) return '股价现在是 20 元。往下走一格就试着买，往上走一格就试着卖。'
  const now='第 '+last.day+' 天到 '+yuan(last.price)+'。'
  if (last.filled) return now+(last.filled>0?'买入 ':'卖出 ')+shares(Math.abs(last.filled))+'。下一次买卖，就从这笔的成交价往上或往下算一格。'
  if (last.reason==='钱不够') return now+'没买到。你要花 '+yuan(last.required)+'，手里只有 '+yuan(last.cash)+'。下一格还是从 '+yuan(last.anchor)+'往上或往下算。'
  if (last.reason==='可卖股数不够'||last.reason==='没股') return now+'没卖掉。今天能卖的股数不够，这笔就一股也不卖。下一格还是从 '+yuan(last.anchor)+'往上或往下算。'
  return now+(last.reason==='区间外'?'股价已经到了网格外面':last.reason)+'，下一格还是从 '+yuan(last.anchor)+'往上或往下算。'
}

/** 修改某一项时，读者仍持有改动前那把尺。首次还没选齐三项则没有本人的尺。
 * @param {LadderState} [state] @returns {Settings|undefined} */
export function activeLadder(state) {
  const sample=state?.sample
  if (sample?.stage==null) return state?.settings
  return sample.stage===3||sample.editing?sample.settings:undefined
}

/** @param {LadderState} state @param {()=>void} save */
function setLadder(state,save) {
  const initial={settings:{...defaultGrid},stage:0,day:0,editing:false,seen:false}
  if (state.settings&&state.sample?.stage==null) state.sample={...initial,stage:3,settings:{...state.settings}}
  return experiment(state,save,initial,gridGaps[4],(s,change)=>{
    const {settings,stage,day,editing}=s
    const active=activeLadder(state)
    if (active) state.settings={...active}
    else delete state.settings
    if (stage<3) {
      const options=choices[stage].map((label,i)=>action('ladder-setting-'+i,label,()=>{
        const next={...settings,[fields[stage]]:values[stage][i]}
        const done=stage===2||editing
        change({settings:next,stage:done?3:stage+1,day:0,editing:false},done?'reveal-ladder-day':'ladder-setting-0')
      }))
      /** @type {HTMLElement[]} */
      const items=[row(...options)]
      if (editing) items.push(action('ladder-no-edit','保留原来的网格',()=>change({stage:3,editing:false},'改一改网格')))
      const context=stage===1?'现在最低价和最高价是 '+yuan(20-settings.width/2)+' 和 '+yuan(20+settings.width/2)+'。':
        stage===2?'已经划成 '+settings.steps+' 格。':''
      return {items,result:context+prompts[stage]}
    }
    const run=gridRun(settings,drawGrid.slice(0,day))
    const items=[ruler(settings,run),selectOne('改一改网格',[-1,0,1,2],-1,stage=>{
      if (stage>=0) change({stage,editing:true},'ladder-setting-0')
    },i=>i<0?'改一改网格':editNames[i])]
    if (day<drawGrid.length) {
      items.push(action('reveal-ladder-day','看看第 '+(day+1)+' 天',()=>change({day:day+1,seen:true},
        day===drawGrid.length-1?'改一改网格':'reveal-ladder-day'),true))
    }
    if (day>0) items.push(action('replay-ladder','回到起点 20 元',()=>change({day:0},'reveal-ladder-day')))
    return {items,formula:'一格的距离：'+settings.width+' 元 ÷ '+settings.steps+' 格 ＝ '+yuan(run.size)+'。每格 '+shares(settings.quantity)+'。',result:dayResult(run)}
  },s=>s.seen)
}

/** @param {GridRun} run @param {boolean} finished */
function sideBySide(run,finished) {
  const trips=run.trips.map((trip,i)=>({label:'第 '+(i+1)+' 趟 · '+yuan(trip.buy)+'买，'+yuan(trip.sell)+'卖',
    value:'扣费前的差价 '+signed(trip.gross)+'，费用 '+yuan(trip.fees)+'，扣费后的盈亏是 '+signed(trip.net)}))
  return gridBook({trips,tripTotal:run.paired,cash:run.cash,shares:run.shares,
    quote:run.rows.at(-1)?.price??20,gridTotal:finished?run.value:undefined,holdTotal:finished?run.hold:undefined,
    delta:finished?run.diff:undefined,status:'只买没卖、只卖没买的那几笔，也要算进账户总值。'})
}

const mainPaths=[0,1,2]
const shortPaths=['上下波动','一直涨','一直跌']
/** @typedef {{day:number,book:boolean,why:boolean,finished?:boolean,receipt?:boolean}} LadderReplay */

/** @param {import('./experiment.js').Experiment} state @param {()=>void} save @param {Settings} [personal] */
function testLadder(state,save,personal) {
  const initial={source:/** @type {number|null} */ (null),path:0,
    runs:/** @type {Record<string,LadderReplay>} */ ({})}
  const own=personal??defaultGrid
  const alternate={...own,steps:own.steps===2?4:2}
  const sources=[own,defaultGrid,{...defaultGrid,steps:2},alternate,{...defaultGrid,steps:8},{...own,steps:8}]
  const names=[...sourceNames,'只改我的格数（'+(alternate.steps===2?'两格':'四格')+'）',
    '只把示范网格改成八格','只改我的格数（八格）']
  const codeFor=(source,path)=>{
    const {width,steps,quantity}=sources[source]
    return [source,width,steps,quantity,path].join('/')
  }
  /** @param {Record<string,LadderReplay>} runs @param {number} source @param {number} path */
  const done=(runs,source,path)=>{
    const saved=runs[codeFor(source,path)]
    return saved?.finished===true||saved?.day===gridPaths[path].length
  }
  const nextPath=(runs,source)=>mainPaths.find(path=>!done(runs,source,path))
  const ready=runs=>{
    const compared=(base,variant)=>nextPath(runs,base)===undefined&&mainPaths.some(path=>done(runs,variant,path))
    return compared(1,2)||compared(1,4)||(!!personal&&(compared(0,3)||compared(0,5)))
  }
  return experiment(state,save,initial,gridGaps[5],(s,change)=>{
    const source=s.source??(personal?0:-1)
    if (source<0||(!personal&&(source===0||source===3||source===5))) return {items:[action('prepared-ladder','先用示范网格试一次',()=>change({source:1},'这次用哪个网格'),true),
      link('learn/A31/4','回第 4 节设置自己的网格','text-link')],result:'你还没设过网格。可以先用示范网格，也可以回第 4 节自己设一个。'}
    const settings=sources[source]
    const {path}=s
    const code=codeFor(source,path)
    /** @type {LadderReplay} */
    const saved=s.runs[code]??{day:0,book:false,why:false}
    const {day,book,why}=saved
    /** @param {Partial<LadderReplay>} patch */
    const edit=(patch,focus='')=>change({runs:{...s.runs,[code]:{...saved,...patch}}},focus)
    const moves=gridPaths[path]
    const lastDay=moves.length
    const final=day===lastDay
    const run=gridRun(settings,moves.slice(0,day))
    const blocked=final&&why?run.rows.find(order=>order.short>0):undefined
    const receipt=saved.receipt?blocked:undefined
    const figure=receipt?ruler(settings,gridRun(settings,moves.slice(0,receipt.day))):book?sideBySide(run,final):ruler(settings,run)
    if (receipt) figure.setAttribute('aria-label','第 '+receipt.day+' 天，你的单子为什么没成交')
    const note=el('p','note',names[source]+' · '+(20-settings.width/2)+' 到 '+(20+settings.width/2)+' 元 · '+settings.steps+' 格 · 每格 '+shares(settings.quantity))
    if (day===0&&source!==1) note.append('。要照上面的例子每格买卖 100 股，在第一个菜单里选「示范网格」。不用改自己设的网格。')
    const items=[note,figure,selectOne('这次用哪个网格',personal?[0,1,2,3,4,5]:[1,2,4],source,
      source=>change({source}),n=>names[n]),
    selectOne('换一条价格走势',[0,1,2,3],path,path=>change({path}),n=>pathNames[n])]
    if (!final) items.push(row(action('advance-day','看下一天',()=>edit({day:day+1,book:day+1===lastDay||book,why:false},
      day+1===lastDay?'why-stop':'advance-day'),true),action('finish-days','直接看到最后一天',()=>edit({day:lastDay,book:true,why:false},'why-stop'))))
    if (day>0) {
      const label=receipt?'返回最后一天':blocked?'看第 '+blocked.day+' 天为什么没成交':book?'回网格看这一天':'对比每次买卖的盈亏和账户总值'
      items.push(action('toggle-book',label,()=>edit(blocked?{receipt:!receipt,book:true}:{book:!book,why:false,receipt:false})))
    }
    if (final) items.push(row(action('why-stop',why?'收起停手原因':'看看为什么停下来',()=>edit({why:!why,receipt:false})),
      action('restart-path','按同一条走势从头再试',()=>edit({day:0,book:false,why:false,receipt:false,finished:true},'advance-day'))))

    const formula='用这个网格，最后账户值多少钱 · '+mainPaths.map(index=>{
      const prefix=shortPaths[index]+' '
      if (done(s.runs,source,index)) return prefix+yuan(index===path&&final?run.value:gridRun(settings,gridPaths[index]).value)
      return prefix+(s.runs[codeFor(source,index)]?.day?'还没看完':'还没试过')
    }).join(' · ')
    if (!final) return {items,formula,result:dayResult(run)}

    const totals='按网格买卖，最后账户值 '+yuan(run.value)+'。如果一直拿着，账户值 '+yuan(run.hold)+'，相差 '+signed(run.diff)+'。'
    if (blocked) {
      const rejection='第 '+blocked.day+' 天到 '+yuan(blocked.price)+'。'+(blocked.required?
        '买 '+shares(settings.quantity)+'需 '+yuan(blocked.required)+'，现金只有 '+yuan(blocked.cash)+'。':
        '要卖 '+shares(settings.quantity)+'，当时可卖 '+shares(blocked.sellable)+'。')+'所以这一单没成交。'
      if (receipt) return {items,formula,result:rejection+'下一格还是从 '+yuan(receipt.anchor)+'往上或往下算。点“返回最后一天”。'}
      const last=run.rows.at(-1)
      const end='第 '+last.day+' 天到 '+yuan(last.price)+(last.reason==='区间外'?'，已经到了网格外面。':'。')
      return {items,formula,result:rejection+end+totals+'点“看第 '+blocked.day+' 天为什么没成交”。'}
    }
    const variant=source>=2
    const base=source===2||source===4?1:variant?0:source
    const remaining=nextPath(s.runs,base)
    let next='可以做下面的练习。'
    if (!ready(s.runs)) {
      if (variant&&remaining!==undefined) next='切回“'+names[base]+'”，再走“'+pathNames[remaining]+'”。'
      else if (remaining!==undefined) next='接着换“'+pathNames[remaining]+'”。'
      else if (variant) next='再选一次上下波动、一直涨或一直跌的走势。'
      else next='切到“'+names[base===0?3:2]+'”，选刚才试过的一种走势再试一次。'
    }
    return {items,formula,result:(why?dayResult(run)+' ':'')+totals+next}
  },s=>ready(s.runs))
}

export const ladderLab={4:setLadder,5:testLadder}
