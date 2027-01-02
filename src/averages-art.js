import {el} from './dom.js'
import {money} from './numbers.js'
import {judged,action,experiment,row,switches} from './experiment.js'
import {branches,more,selectOne} from './chart-tools.js'
import {averagesGaps} from './averages.js'
import {clips} from './average-pieces.js'
import {pricePath,turningPath,readingsAt,windowAt,apart,arrangement,screen} from './averages-math.js'
import {averageFigure} from './average-figure.js'
import {patternLab} from './average-rules.js'
import {receiptsLab} from './average-ledger.js'

const note=text=>el('p','note',text)
const changed=value=>value>0?'向上':value<0?'向下':'走平'
const info=()=>more('图怎么读？','单位是元。开盘取前收，第一天开收相同，最高最低取开收两端。每天成交 400 股。横线经过当天高低之间就叫碰到，收盘高过线才叫站上。')
const addDay=(prices,sign)=>sign?[...prices,prices.at(-1)+sign]:prices
const after=(prices,sign)=>sign?'另一路收 '+money(prices.at(-1))+' 元。':''

/** @type {import('./story.js').Lab} */
function speed(state,save) {
  const initial={long:false,stage:0,day:5,sign:0}
  return experiment(state,save,initial,averagesGaps[1],(s,change)=>{
    const {day,stage,sign}=s
    const before=pricePath.slice(0,4)
    const main=stage===0?[...before,50]:stage===4?[...before,46]:pricePath.slice(0,stage===1?5:stage===2?7:8)
    const prices=addDay(main,sign)
    const periods=s.long?[2,4]:[2]
    // 只改第五天时，第四天的点在屏幕上也要留在原位。
    const priceRange={min:45,max:55,ticks:[46,48,50,52,54]}
    const items=[averageFigure(prices,periods,{title:'第 '+day+' 日',selected:day-1,points:[3,day-1],priceRange},
      day=>change({day}))]
    const jump=(stage,day)=>change({stage,day,sign:0})
    if (!s.long) items.push(action('add','同段加上 4 日线',()=>change({long:true,day:5}),true))
    else if (!stage) items.push(action('replace','只换今天的 50 为 54',()=>jump(1,5),true))
    else {
      items.push(selectOne('同一段收盘',[1,2,3,4],stage,n=>jump(n,n===2?7:n===3?8:5),
        n=>['','只改第五天','看连续三天','再看回落日','第五天改收 46'][n]))
      if (stage===1 || stage===2) items.push(action('ahead',stage===1?'看连续三天':'再看回落日',()=>jump(stage+1,stage===1?7:8),true))
      items.push(branches(sign,n=>change({sign:n,day:main.length+(n?1:0)})))
    }
    items.push(info())
    if (day<4) return {items,result:'第 '+day+' 日。'+(day===1?'还没有 2 日线。':'已经有 2 日线。')+'4 日线还差 '+(4-day)+' 个收盘。'}
    if (!s.long || !stage) return {items,result:s.long?'今天仍收 50 元，两条线现在一样高。':'先看 2 日线，每个点都是两次收盘的平均。'}
    const differences=periods.map(n=>apart(windowAt(prices,n,day),windowAt(prices,n,day-1)))
    const formula=differences.map((d,i)=>periods[i]+' 日线'+(d==null?'还不能比昨天':changed(d))).join('，')+'。'
    const result=day===5?'第五天股价改 '+money(prices[4]-50,0,true)+' 元，2 日线改 '+money(differences[0],0,true)+
      ' 元，4 日线改 '+money(differences[1],0,true)+' 元。':
      day===8&&stage===3?'股价已经收回 50 元，4 日线还在 53 元。':'每条线只看最近那几次收盘。'
    return {items,formula,result:result+after(prices,sign)}
  },s=>s.stage!==0)
}

const periods=[2,3,4]
const stops=[4,5,6,7,8,9,10,11,12]
function crossText(data) {
  if (data.cross===null) return '昨天还没有长线，不能判断换位。'
  if (data.delta===0) return '短长今天只相等，不算穿过。'
  if (data.cross==='金叉') return '短线刚上穿长线，叫金叉。'
  if (data.cross==='死叉') return '短线刚下穿长线，叫死叉。'
  return '短线和长线没换边。'
}

function describeOrder(order,values) {
  if (order==='多头') return '短、中、长从上到下，叫多头排列。'
  if (order==='空头') return '长、中、短从上到下，叫空头排列。'
  const [short,middle,long]=values.map(item=>item.value)
  const why=short===middle&&middle===long?'三线同高':short===middle?'短线和中线同高':
    middle===long?'中线和长线同高':short===long?'短线和长线同高':
      middle>short?'中线在最上面':'中线在最下面'
  return why+'，既非多头也非空头。'
}

/** @type {import('./story.js').Lab} */
function sorting(state,save) {
  const initial={limit:4,day:4,mode:0,sign:0,picked:[],wrong:0}
  return experiment(state,save,initial,averagesGaps[2],(s,change)=>{
    const main=turningPath.slice(0,s.limit)
    const prices=addDay(main,s.sign)
    const {day,mode,picked}=s
    const data=arrangement(prices,day)
    const values=readingsAt(prices,day)
    const previous=readingsAt(prices,day-1)
    const reset={picked:[],wrong:0}
    const view=averageFigure(prices,mode===1?[2,4]:periods,{title:'到第 '+prices.length+' 日',selected:day-1,
      points:mode===1?[day-2,day-1]:[day-1]},day=>change({...reset,day}))
    const items=[view]
    items.push(switches('读哪一种',[0,1,2],mode,mode=>change({...reset,mode}),
      i=>['按高低排','只比短长','看最宽间隔'][i]))
    if (day>=4) items.push(clips({day,values,previous,selected:picked,mode:mode===1?'cross':mode===2?'spread':'rank'},n=>{
      const kept=picked.length===3?[]:picked
      if (kept.includes(n)) return change(reset)
      const rest=periods.filter(i=>!kept.includes(i))
      const correct=rest.every(i=>apart(windowAt(prices,n,day),windowAt(prices,i,day))>=0)
      change.answer({picked:correct?[...kept,n]:kept,wrong:correct?0:n},'clip-'+n)
    }))
    items.push(selectOne('原串停在第几日',stops,s.limit,limit=>change({...reset,limit,day:limit,sign:0}),n=>'第 '+n+' 日'))
    if (s.limit<12) items.push(branches(s.sign,sign=>change({...reset,sign,day:s.limit+(sign?1:0)})))
    items.push(more('相等时怎样记？','今天相等，既不算穿过也不算排齐。昨天相等，今天短线高过或低过长线，分别算上穿或下穿。'))
    if (day<4) return {items,result:'凑齐四天，才能一起查三条线。'}
    const order=mode===1?'':describeOrder(data.order,values)
    const cross=mode===0&&data.last!==null&&data.delta===0?'短长没有穿过。':crossText(data)
    if (mode===2) return {items,formula:'最大值减最小值，不超过 0.50 元，本题叫粘合。比昨天宽，叫发散。',
      result:'最远隔 '+money(data.spread)+' 元。'+(data.closeTogether?'粘合。':'')+
        (data.wider==null?'昨天还不够三条。':data.wider>0?'比昨天宽，正在发散。':data.wider<0?'比昨天窄。':'和昨天一样宽。')+after(prices,s.sign)}
    const formula=mode===1?(data.last===null?'昨天缺线':'昨天短减长 '+money(data.last,2,true)+' 元')+
      '，今天 '+money(data.delta,2,true)+' 元。':
      s.wrong?'第 '+day+' 日，'+s.wrong+' 日线的上面还有没点的夹子。':
        picked.length?'已点 '+picked.join('、')+' 日线。'+(picked.length===3?'':'同高的先点哪条都行。'):'先点最高的一条，再点下一条。'
    const judgment=mode===0 && (s.wrong||picked.length) ? judged(!s.wrong,picked.length===3?'你点的顺序对了。':'这条排对了。','上面还有一条。') : undefined
    return {items,judgment,formula,result:order+cross+after(prices,s.sign)}
  },s=>s.limit>4)
}

/** @param {ReturnType<typeof screen>} data */
function screenedRows(data,keptOnly,focus,select,waiting=false) {
  const table=el('div','average-roster')
  const group=(name,rows)=>{
    if (!rows.length) return
    table.append(el('strong','',name+' · '+rows.length+' 只'))
    for (const record of rows) {
      const item=action('name-'+record.name,record.name,()=>select(record.name))
      item.setAttribute('aria-pressed',String(focus===record.name))
      const values=record.test.values.map(r=>r.value==null?'缺':money(r.value))
      item.append(el('span','',record.known.join('、')),el('small','','短中长 '+values.join(' / ')))
      if (record.after!=null) item.append(el('strong','','第二天收盘 '+money(record.after,0)+' 元，'+(record.change>0?'涨 ':'跌 ')+Math.abs(record.change)+' 元'))
      table.append(item)
    }
  }
  if (waiting) {
    group('全部记录',data.rows)
    return table
  }
  group('留下',data.rows.filter(r=>r.pass))
  if (!keptOnly) group('没留下',data.rows.filter(r=>r.pass===false))
  else if (data.skipped) table.append(note('还有 '+data.skipped.length+' 只没有留下。'))
  group('资料不够',data.rows.filter(r=>r.pass==null))
  return table
}

/** @type {import('./story.js').Lab} */
function filterStocks(state,save) {
  const initial={method:-1,gap:false,all:false,outcome:-1,focus:''}
  return experiment(state,save,initial,averagesGaps[6],(s,change)=>{
    const method=s.method<=0?'single':s.method===1?'ordered':'both'
    const data=screen(method,s.gap,s.outcome)
    const locked=s.outcome>=0
    const items=[]
    if (!locked) items.push(switches('名单条件',[0,1,2],s.method,method=>change({method,focus:'',all:false}),
      i=>['收高过 3 日线','2 日高过 3 日，3 日高过 4 日','两边都有的'][i]))
    items.push(note('按时间读收盘，短、中、长取 2、3、4 天。单位是元。点名字查方向。'))
    items.push(screenedRows(data,!s.all,s.focus,focus=>change({focus}),s.method<0))
    const record=data.rows.find(r=>r.name===s.focus)
    if (record) {
      const {tilt,prior,values}=record.test
      items.push(note(record.name+'的 3 日线'+(tilt==null?'还差一天，没法与昨天比。':
        '从 '+money(prior)+' 元到 '+money(values[1].value)+' 元，'+changed(tilt)+'。'+
        (record.name==='乙'?'虽然收在线上，平均价仍在降。':''))))
    }
    if (s.method<0) return {items,result:'先看四只各自的收盘和线值。选一道条件，看看谁会留下。'}
    if (!locked) {
      items.push(row(action('show',s.all?'折起没留下的':'把漏掉的也放回来',()=>change({all:!s.all,focus:''})),
        action('gap',s.gap?'补回甲的第一天':'盖住甲最早一天',()=>change({gap:!s.gap,focus:'甲'}))))
      if (s.all) items.push(action('lock','锁好名单，翻明天',()=>change({outcome:0}),true))
    } else {
      items.push(row(action('change',s.outcome?'换回原版':'只换明天的结果',()=>change({outcome:1-s.outcome})),
        action('before','盖回明天，重新筛',()=>change({outcome:-1,focus:''}))))
    }
    const name=['单线','组合','两边都有'][s.method]
    const formula=s.gap?'甲的 3 日线还在，4 日线少一天，无法判断组合。':''
    return {items,formula,result:name+'留下'+(data.kept||'零只')+'。'+
      (locked?'留下的有 '+data.gains+' 只收高。'+(data.missed?'没入选的里面，后来收高的有'+data.missed+'。':'其余资料齐的都没收高。'):'还没看明天。')}
  },s=>s.outcome>=0)
}

/** @type {Record<number,import('./story.js').Lab>} */
export const averagesLab={1:speed,2:sorting,3:patternLab(false),4:patternLab(true),5:receiptsLab,6:filterStocks}
