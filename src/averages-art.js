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
const info=()=>more('图怎么读？','价格用元表示。每天按前一天的收盘价开盘，第一天的开盘价和收盘价一样。开盘和收盘两个价里，高的是最高价，低的是最低价。每天成交 400 股。横线在当天最低价和最高价之间，就叫碰到。收盘价比线高，才叫站上。')
const addDay=(prices,sign)=>sign?[...prices,prices.at(-1)+sign]:prices
const after=(prices,sign)=>sign?'换一种走势，收盘价是'+money(prices.at(-1))+' 元。':''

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
    if (!s.long) items.push(action('add','在图上加一条 4 日线',()=>change({long:true,day:5}),true))
    else if (!stage) items.push(action('replace','只把今天的收盘价从 50 元改成 54 元',()=>jump(1,5),true))
    else {
      items.push(selectOne('这几天的收盘价',[1,2,3,4],stage,n=>jump(n,n===2?7:n===3?8:5),
        n=>['','只改第五天','看连续三天都收在 54 元','再看跌回来的那天','把第五天的收盘价改成 46 元'][n]))
      if (stage===1 || stage===2) items.push(action('ahead',stage===1?'看连续三天都收在 54 元':'再看跌回来的那天',()=>jump(stage+1,stage===1?7:8),true))
      items.push(branches(sign,n=>change({sign:n,day:main.length+(n?1:0)})))
    }
    items.push(info())
    if (day<4) return {items,result:'第 '+day+' 日。'+(day===1?'还没有 2 日线。':'已经有 2 日线。')+'4 日线还差 '+(4-day)+' 天的收盘价。'}
    if (!s.long || !stage) return {items,result:s.long?'今天仍收 50 元，两条线现在一样高。':'先看 2 日线，每个点都是两次收盘的平均。'}
    const differences=periods.map(n=>apart(windowAt(prices,n,day),windowAt(prices,n,day-1)))
    const formula=differences.map((d,i)=>periods[i]+' 日线'+(d==null?'还不能比昨天':changed(d))).join('，')+'。'
    const result=day===5?'第五天的收盘价改了 '+money(prices[4]-50,0,true)+' 元，2 日线变了 '+money(differences[0],0,true)+
      ' 元，4 日线变了 '+money(differences[1],0,true)+' 元。':
      day===7&&stage===2?'看这张图的 4 日线，它连着涨了三天。从第 4 天的 50 元开始，每天都涨 1 元，依次是 51 元、52 元、53 元。股价却只涨了一天，第 5、6、7 天都收在 54 元。':
      day===8&&stage===3?'股价已经收回 50 元，4 日线还在 53 元。':'每条线只看最近那几次收盘。'
    return {items,formula,result:result+after(prices,sign)}
  },s=>s.stage!==0)
}

const periods=[2,3,4]
const stops=[4,5,6,7,8,9,10,11,12]
function crossText(data) {
  if (data.cross===null) return '昨天还画不出长线，不能判断换位。再往后看一天。'
  if (data.delta===0) return '今天短线和长线一样高，还不算穿过去。'
  if (data.cross==='金叉') return '短线刚上穿长线，叫金叉。'
  if (data.cross==='死叉') return '短线刚下穿长线，叫死叉。'
  return '短线和长线的上下位置没变。'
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
    items.push(switches('你想比较什么？',[0,1,2],mode,mode=>change({...reset,mode}),
      i=>['按高低排','只比短线和长线','看最远的两条线相差多少'][i]))
    if (day>=4) items.push(clips({day,values,previous,selected:picked,mode:mode===1?'cross':mode===2?'spread':'rank'},n=>{
      const kept=picked.length===3?[]:picked
      if (kept.includes(n)) return change(reset)
      const rest=periods.filter(i=>!kept.includes(i))
      const correct=rest.every(i=>apart(windowAt(prices,n,day),windowAt(prices,i,day))>=0)
      change.answer({picked:correct?[...kept,n]:kept,wrong:correct?0:n},'clip-'+n)
    }))
    if (s.limit<12) items.push(el('p','widget-note','要往后看，点下面的「第 '+s.limit+' 日」，选下一个日子。「下一天」那两个按钮是另外试涨跌的。'))
    items.push(selectOne('看到第几天为止？',stops,s.limit,limit=>change({...reset,limit,day:limit,sign:0}),n=>'第 '+n+' 日'))
    if (s.limit<12) items.push(branches(s.sign,sign=>change({...reset,sign,day:s.limit+(sign?1:0)})))
    items.push(more('相等时怎样记？','今天相等，既不算穿过也不算排齐。昨天相等，今天短线高过或低过长线，分别算上穿或下穿。'))
    if (day<4) return {items,result:'等到第四天，三条线都有了才能一起比。'}
    const order=mode===1?'':describeOrder(data.order,values)
    const cross=mode===0&&data.last!==null&&data.delta===0?'短线没有穿过长线。':crossText(data)
    if (mode===2) return {items,formula:'最高的线和最低的线相差不超过 0.50 元，这里就叫粘合。两条线比昨天离得更远，叫发散。',
      result:'最远隔 '+money(data.spread)+' 元。'+(data.closeTogether?'粘合。':'')+
        (data.wider==null?'昨天还画不出三条线。':data.wider>0?'比昨天宽，正在发散。':data.wider<0?'比昨天窄。':'和昨天一样宽。')+after(prices,s.sign)}
    const formula=mode===1?(data.last===null?'昨天还画不出长线':'昨天短线减去长线是 '+money(data.last,2,true)+' 元')+
      '，今天 '+money(data.delta,2,true)+' 元。':
      s.wrong?'第 '+day+' 日，'+s.wrong+' 日线上面还有一条线没选。先点那条更高的线。':
        picked.length?'已点 '+picked.join('、')+' 日线。'+(picked.length===3?'':'同高的先点哪条都行。'):'先点最高的一条，再点下一条。'
    const judgment=mode===0 && (s.wrong||picked.length) ? judged(!s.wrong,picked.length===3?'你点的顺序对了。':'这条排对了。','你跳过了上面那条线。') : undefined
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
      i=>['收盘价高于 3 日线','2 日线高过 3 日线，3 日线高过 4 日线','两个条件都符合'][i]))
    items.push(note('数字按日期列出，单位是元。短线、中线和长线分别看 2、3、4 天。点名字看均线往哪边走。'))
    items.push(screenedRows(data,!s.all,s.focus,focus=>change({focus}),s.method<0))
    const record=data.rows.find(r=>r.name===s.focus)
    if (record) {
      const {tilt,prior,values}=record.test
      items.push(note(record.name+'的 3 日线'+(tilt==null?'还差一天，没法与昨天比。':
        '从 '+money(prior)+' 元到 '+money(values[1].value)+' 元，'+changed(tilt)+'。'+
        (record.name==='乙'?'虽然收盘价高于均线，平均价却还在降。':''))))
    }
    if (s.method<0) return {items,result:'先看四只股票的收盘价和均价。点一个条件，看看哪几只符合。'}
    if (!locked) {
      items.push(row(action('show',s.all?'藏起没选中的股票':'也看看没选中的股票',()=>change({all:!s.all,focus:''})),
        action('gap',s.gap?'补回甲的第一天':'盖住甲最早一天',()=>change({gap:!s.gap,focus:'甲'}))))
      if (s.all) items.push(action('lock','定好名单，再看第二天',()=>change({outcome:0}),true))
    } else {
      items.push(row(action('change',s.outcome?'换回原版':'只换明天的结果',()=>change({outcome:1-s.outcome})),
        action('before','盖住第二天，重新选',()=>change({outcome:-1,focus:''}))))
    }
    const name=['单线','组合','两边都有'][s.method]
    const formula=s.gap?'甲还算得出 3 日均价。要算 4 日均价还少一天，所以没法比较三条均线。':''
    return {items,formula,result:name+'留下'+(data.kept||'零只')+'。'+
      (locked?'留下的有 '+data.gains+' 只第二天涨了。'+(data.missed?'没选中的股票里，第二天涨了的有'+data.missed+'。':'其他有完整记录的股票第二天都没涨。'):'还没看明天。')}
  },s=>s.outcome>=0)
}

/** @type {Record<number,import('./story.js').Lab>} */
export const averagesLab={1:speed,2:sorting,3:patternLab(false),4:patternLab(true),5:receiptsLab,6:filterStocks}
