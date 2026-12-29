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
const choices=[['18 到 22','16 到 24'],['两格','四格'],['每格一手','每格两手']]
const values=[[4,8],[2,4],[100,200]]
const fields=/** @type {const} */ (['width','steps','quantity'])
const prompts=['先挑一对上下沿。','再选上下沿之间要分几格。','最后定每碰一格买卖多少股。']
const editNames=['改上下沿','改格数','改每格股数']
const pathNames=['来回穿过二十','涨出上沿','跌穿下沿','一直横在二十']
const sourceNames=['我的价尺','默认价尺','只把默认改成两格']

/** @param {Settings} settings @param {GridRun} run */
function ruler(settings,run) {
  const levels=Array.from({length:settings.steps+1},(_,i)=>run.low+i*run.size)
  const next=gridNext(settings,run.anchor)
  const records=run.rows.map(receipt=>({day:receipt.day,price:receipt.price,
    action:receipt.filled?receipt.reason:undefined}))
  return gridRuler({levels,current:records.at(-1)?.price??20,anchor:run.anchor,nextBuy:next.buy,nextSell:next.sell,
    cash:run.cash,shares:run.shares,records})
}

/** @param {GridRun} run */
function dayResult(run) {
  const last=run.rows.at(-1)
  if (!last) return '从 20 元开始，等价格走到相邻一格。'
  const now='第 '+last.day+' 天到 '+yuan(last.price)+'。'
  if (last.filled) return now+(last.filled>0?'买入 ':'卖出 ')+shares(Math.abs(last.filled))+'，从这笔成交价继续量。'
  if (last.reason==='钱不够') return now+'这一单需 '+yuan(last.required)+'，手里只有 '+yuan(last.cash)+'。仍从 '+yuan(last.anchor)+'量。'
  if (last.reason==='可卖股数不够'||last.reason==='没股') return now+'可卖股数不够，整单不动。仍从 '+yuan(last.anchor)+'量。'
  return now+last.reason+'，仍从 '+yuan(last.anchor)+'量。'
}

/** @param {LadderState} state @param {()=>void} save */
function setLadder(state,save) {
  const initial={settings:{...defaultGrid},stage:0,day:0,editing:false,seen:false}
  return experiment(state,save,initial,gridGaps[4],(s,change)=>{
    const {settings,stage,day,editing}=s
    if (stage<3) {
      const options=choices[stage].map((label,i)=>action('ladder-setting-'+i,label,()=>{
        const next={...settings,[fields[stage]]:values[stage][i]}
        const done=stage===2||editing
        change({settings:next,stage:done?3:stage+1,day:0,editing:false},done?'reveal-ladder-day':'ladder-setting-0')
      }))
      /** @type {HTMLElement[]} */
      const items=[row(...options)]
      if (editing) items.push(action('ladder-no-edit','用原来的价尺',()=>change({stage:3,editing:false},'改一项价尺设置')))
      const context=stage===1?'当前上下沿 '+yuan(20-settings.width/2)+' 和 '+yuan(20+settings.width/2)+'。':
        stage===2?'已经划成 '+settings.steps+' 格。':''
      return {items,result:context+prompts[stage]}
    }
    // 只有一把完整价尺才交给下一节。回退到一把已确认的价尺时，同步恢复设置。
    state.settings={...settings}
    const run=gridRun(settings,drawGrid.slice(0,day))
    const items=[ruler(settings,run),selectOne('改一项价尺设置',[-1,0,1,2],-1,stage=>{
      if (stage>=0) change({stage,editing:true},'ladder-setting-0')
    },i=>i<0?'改一项价尺设置':editNames[i])]
    if (day<drawGrid.length) {
      items.push(action('reveal-ladder-day','揭第 '+(day+1)+' 天',()=>change({day:day+1,seen:true},
        day===drawGrid.length-1?'改一项价尺设置':'reveal-ladder-day'),true))
    }
    if (day>0) items.push(action('replay-ladder','回到起点 20 元',()=>change({day:0},'reveal-ladder-day')))
    return {items,formula:'一格的距离：'+settings.width+' 元 ÷ '+settings.steps+' 格 ＝ '+yuan(run.size)+'。每格 '+shares(settings.quantity)+'。',result:dayResult(run)}
  },s=>s.seen)
}

/** @param {GridRun} run @param {boolean} finished */
function sideBySide(run,finished) {
  const trips=run.trips.map((trip,i)=>({label:'第 '+(i+1)+' 趟 · '+yuan(trip.buy)+'买，'+yuan(trip.sell)+'卖',
    value:'毛额 '+signed(trip.gross)+'，费用 '+yuan(trip.fees)+'，净差 '+signed(trip.net)}))
  return gridBook({trips,tripTotal:run.paired,cash:run.cash,shares:run.shares,
    quote:run.rows.at(-1)?.price??20,gridTotal:finished?run.value:undefined,holdTotal:finished?run.hold:undefined,
    delta:finished?run.diff:undefined,status:'没有配对的买卖仍在整本账里。'})
}

/** @param {import('./experiment.js').Experiment} state @param {()=>void} save @param {Settings} [personal] */
function testLadder(state,save,personal) {
  const initial={source:/** @type {number|null} */ (null),path:0,
    runs:/** @type {Record<string,{day:number,book:boolean,why:boolean}>} */ ({})}
  return experiment(state,save,initial,gridGaps[5],(s,change)=>{
    const source=s.source??(personal?0:-1)
    if (source<0||(source===0&&!personal)) return {items:[action('prepared-ladder','用准备好的价尺往下看',()=>change({source:1},'这次用哪把价尺'),true),
      link('learn/A31/4','回第 4 节定自己的价尺','text-link')],result:'还没定自己的价尺。先用准备好的试一遍，后来也能换自己的。'}
    const settings=source===0?personal:source===2?{...defaultGrid,steps:2}:defaultGrid
    const {path}=s
    const code=[source,settings.width,settings.steps,settings.quantity,path].join('/')
    const saved=s.runs[code]??{day:0,book:false,why:false}
    const {day,book,why}=saved
    const edit=(patch,focus='')=>change({runs:{...s.runs,[code]:{...saved,...patch}}},focus)
    const moves=gridPaths[path]
    const lastDay=moves.length
    const final=day===lastDay
    const run=gridRun(settings,moves.slice(0,day))
    const figure=book?sideBySide(run,final):ruler(settings,run)
    const note=el('p','note',sourceNames[source]+' · '+(20-settings.width/2)+' 到 '+(20+settings.width/2)+' 元 · '+settings.steps+' 格 · 每格 '+shares(settings.quantity))
    const items=[note,figure,selectOne('这次用哪把价尺',personal?[0,1,2]:[1,2],source,
      source=>change({source}),n=>sourceNames[n]),
    selectOne('换一条价格走势',[0,1,2,3],path,path=>change({path}),n=>pathNames[n])]
    if (!final) items.push(row(action('advance-day','逐日走',()=>edit({day:day+1,book:day+1===lastDay||book,why:false},
      day+1===lastDay?'why-stop':'advance-day'),true),action('finish-days','走完余下几天',()=>edit({day:lastDay,book:true,why:false},'why-stop'))))
    if (day>0) items.push(action('toggle-book',book?'回价尺看这一天':'对照每趟和整本账',()=>edit({book:!book,why:false})))
    if (final) items.push(row(action('why-stop',why?'收起停手原因':'为什么停',()=>edit({why:!why})),
      action('restart-path','从这条路的起点重走',()=>edit({day:0,book:false,why:false},'advance-day'))))

    if (!final) return {items,result:dayResult(run)}
    const result='网格总值 '+yuan(run.value)+'，一直拿着 '+yuan(run.hold)+'，相差 '+signed(run.diff)+'。'
    return {items,result:why?dayResult(run)+' '+result:result}
  },s=>Object.entries(s.runs).some(([code,run])=>run.day===gridPaths[Number(code.split('/').at(-1))]?.length))
}

export const ladderLab={4:setLadder,5:testLadder}
