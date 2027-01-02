import {el} from './dom.js'
import {money,numericInput} from './widgets.js'
import {judged,action,adjusters,experiment,row,switches} from './experiment.js'
import {selectOne} from './chart-tools.js'
import {oneLater} from './chart-data.js'
import {trendsGaps} from './trends.js'
import {foldedDays,trough,togglePoint,ruler,channel,steps,motion,outline,changeSlope,flagSample,stamp,boundary} from './trend-math.js'
import {trendPaper} from './trend-visuals.js'

const note=text=>el('p','note',text)
const day=i=>'第 '+(i+1)+' 天'
const signed=n=>money(n,2,true)
const axis={min:43,max:59,ticks:[44,48,52,56]}
const price=n=>money(n)+' 元'
const point=(index,price)=>({index,price})
/** @param {number} index @param {import('./trend-visuals.js').Side} part
 * @param {import('./trend-visuals.js').Mark['state']} [state] */
const mark=(index,part,state='chosen')=>({index,part,state,label:day(index)+(part==='high'?'高':'低')})
const direction=n=>n===0?'平':(n>0?'升':'降')+(Math.abs(n)===.5?'半元':' '+Math.abs(n)+' 元')
const segment=(label,at,start,end,dashed=false)=>({
  label,from:point(start,at(start)),to:point(end,at(end)),dashed,
  direction:motion(at(end)-at(start))
})
const shapeLines=shape=>[segment('上边',shape.upper,0,4),segment('下边',shape.lower,0,4)]
const fit=gap=>gap===0?'正好落在线上':(gap>0?'高出 ':'低了 ')+price(Math.abs(gap))

function projection(points,bars) {
  if (points.length!==2) return null
  const [i,j]=points
  return ruler(i,bars[i].low,j,bars[j].low)
}

function lowHint(bars,index,high) {
  const low=i=>day(i)+'的最低价是 '+price(bars[i].low)
  const neighbors=[index-1,index+1].filter(i=>bars[i]).map(low).join('，')
  if (high) return '你点到最高价了。请点这一天最下面的点。'+low(index)+'，'+neighbors+'。'
  if (trough(bars,index)==null) return low(index)+'。旁边少了一天，没法比较。选一个左右两天都看得见的低点。'
  if (!trough(bars,index)) return low(index)+'。'+neighbors+'。你选的这一天没有比两旁都低，再选一个低点试试。'
  return low(index)+'，比左右两天都低。'
}

function report(when,submit) {
  const form=el('form','trend-projection')
  const {node,input}=numericInput('算一算，第 '+when+' 天这条线会到多少元','元','forecast')
  input.dataset.focus='forecast'
  input.required=true
  const send=el('button','button-primary','看看第 '+when+' 天的走势')
  send.type='submit'
  input.oninput=()=>input.setCustomValidity('')
  form.onsubmit=event=>{
    event.preventDefault()
    const value=Number(input.value)
    if (!input.value.trim()||!Number.isFinite(value)||value<=0) {
      input.setCustomValidity('请先填一个大于零的价格。')
      input.reportValidity()
      return
    }
    submit(value)
  }
  form.append(node,send)
  return form
}

/** @type {import('./story.js').Lab} */
function twoLines(state,save) {
  const initial={count:5,cursor:1,points:[],recent:false,other:false,extend:false,
    firstGuess:0,lastGuess:0,error:'',nearby:false}
  return experiment(state,save,initial,trendsGaps[1],(s,change)=>{
    const bars=foldedDays(s.count,s.other)
    const picked=projection(s.points,bars)
    const old=projection([1,3],bars)
    const target=s.recent?7:5
    const selecting=bars.length<=target
    const pick=(index,part)=>{
      const nearby=part==='high'||!trough(bars,index)
      const error=nearby?lowHint(bars,index,part==='high'):''
      const points=nearby?s.points:togglePoint(s.points,index)
      const apply=s.points.includes(index)&&!nearby?change:change.answer
      apply({points,cursor:index,error,nearby,extend:false})
    }
    const canExtend=picked&&(!s.recent||picked.first===3&&picked.last===5)
    const lines=[]
    if (s.recent) lines.push(segment('第一条线',old.at,1,7,true))
    if (picked) lines.push(segment(s.recent?'第二条线':'第一条线',picked.at,picked.first,s.extend?target:picked.last))
    const marks=s.points.map(i=>mark(i,'low'))
    if (s.nearby) for (const i of [s.cursor-1,s.cursor,s.cursor+1]) {
      if (bars[i]&&!s.points.includes(i)) marks.push(mark(i,'low',i!==s.cursor?'neighbor':trough(bars,i)==null?'wait':'check'))
    }
    const measures=[]
    if (!selecting) {
      marks.push(mark(target,'low',bars[target+1]?'check':'wait'))
      for (const {at} of s.recent?[old,picked]:[picked]) {
        const from=at(target),to=bars[target].low
        if (from!==to) measures.push({index:target,from,to,label:signed(to-from)})
      }
    }
    /** @type {import('./trend-visuals.js').Touch|undefined} */
    const touch=selecting?{
      points:bars.flatMap((_,index)=>/** @type {const} */ (['high','low']).map(part=>({index,part}))),
      selected:s.points.map(index=>({index,part:'low'})),onPick:pick
    }:undefined
    const paper=trendPaper({bars,lines,touch,marks,measures,cover:9-s.count,axis:{min:46,max:58,ticks:[48,52,56]}})
    const items=[paper]
    let formula='',result=''
    if (selecting) {
      const cursor=offset=>change({cursor:(bars.length+s.cursor+offset)%bars.length,nearby:false,error:''})
      items.push(adjusters('选哪一个低点',action('prev','前一个低点',()=>cursor(-1)),action('here','选这里',()=>pick(s.cursor,'low'),true),
        action('next','后一个低点',()=>cursor(1))))
      items.push(note('指到'+day(s.cursor)+'的最低价是 '+price(bars[s.cursor].low)+'。再点一次选中的点，就能取消。'))
      if (s.extend) {
        const submit=value=>change.answer(s.recent?{count:8,lastGuess:value}:{count:6,firstGuess:value},'reveal')
        items.push(note('先填这条线的价格。揭开那一天以后，再看当天的最低价落在线的哪一边。'),report(target+1,submit))
        result='每天抬高 '+price(picked.step)+'，从后一个低点再走两天。'
      } else if (canExtend) {
        items.push(action('extend','把线往右接',()=>change({extend:true},'forecast'),true))
        result='用'+day(picked.first)+'、'+day(picked.last)+'。用后一个低点的价格减去前一个，再除以相隔的天数，算出这条线每天抬高多少。'
      } else result=(s.recent?'第一条线留在图上。再点第 4 天和第 6 天的低点，连起最近两个低点。':'要选比左右两天都低的点。试着点第 2 天和第 4 天最下面的点。')+
        (s.points.length?'已选第 '+s.points.map(i=>i+1).join('、')+' 天。':'')
      if (s.error) result=s.error
    } else {
      const actual=bars[target].low
      const delta=actual-picked.at(target)
      const guess=s.recent?s.lastGuess:s.firstGuess
      formula='你填的是 '+price(guess)+'。'+price(bars[picked.last].low)+' ＋ '+money(picked.step)+' × 2 ＝ '+price(picked.at(target))+'。'
      result=day(target)+'的最低价是 '+price(actual)+'。'+(s.recent?'第一条线（第 2、4 天）在 '+price(old.at(target))+'，低点'+fit(actual-old.at(target))+'。第二条线（第 4、6 天），低点':'和第一条线相比，低点')+fit(delta)+'。'
      if (s.count===target+1) {
        items.push(action('reveal','看看第 '+(target+2)+' 天的走势',()=>change({count:s.count+1}),true))
        result+='还没看到下一天。再揭开一天，才知道这里是不是低点。'
      } else if (!s.recent) {
        items.push(action('recent','再用最近两个低点画一条线',()=>change({points:[],recent:true,cursor:3,extend:false,nearby:false,error:''}),true))
        result+='看到第 7 天，才能确认第 6 天比两旁都低。'
      } else {
        items.push(switches('试试最后两天的两种走势',[false,true],s.other,other=>change({other}),n=>n?'换掉最后两天':'换回原来的两天'))
        result+='这一次的最低价也比左右两天都低。'
      }
    }
    const judgment=selecting ? s.error?judged(false,'','这里还不能连线。'):
      !s.extend && s.points.includes(s.cursor)?judged(true,'这里比两旁都低。',''):undefined :
      judged((s.recent?s.lastGuess:s.firstGuess)===picked.at(target),'你算对了这条线的位置。','从第二个低点的价格开始，加上两天抬高的总数，再比一比。')
    return {items,judgment,formula,result}
  },s=>s.count>=6)
}

/** 平移只有一项变化，沿用已画直尺的斜率。 @type {import('./story.js').Lab} */
function corridor(state,save) {
  const initial={step:.5,translated:false,high:false,onlyFirst:false,sign:0}
  return experiment(state,save,initial,trendsGaps[2],(s,change)=>{
    const {step,translated,high,onlyFirst,sign}=s
    const chart=channel(step,high)
    const bars=chart.bars.slice(0,onlyFirst?2:7)
    if (sign) bars.push(oneLater(bars.at(-1).close,sign,300,'8'))
    const up=step>=0
    const base=[segment(up?'下边':'上边',up?chart.lower:chart.upper,0,6)]
    const lines=onlyFirst?[]:base
    const marks=onlyFirst?[mark(0,'high'),mark(1,'low')]:up?[mark(1,'low'),mark(3,'low')]:[mark(0,'high'),mark(2,'high')]
    if (translated) {
      lines.push(segment(up?'上边':'下边',up?chart.upper:chart.lower,0,6))
      marks.splice(0,marks.length,mark(up?0:1,up?'high':'low'),
        mark(up?2:3,up?'high':'low','check'),mark(up?4:5,up?'high':'low','check'))
    }
    const extra=chart.overshoot[4]
    const measures=extra?[{index:4,from:chart.upper(4),to:bars[4].high,label:'多 '+price(extra)}]:[]
    const items=[trendPaper({bars,axis,lines,marks,measures,cover:8-bars.length}),
      switches('每一天',[.5,-.5,0],onlyFirst?null:step,next=>change({...initial,step:next}),
        n=>n===0?'上下两条线都走平':n===.5?'每天升高半元':'每天降半元')]
    if (onlyFirst) return {items,result:'只看到一个高点和一个低点，还看不出方向。选一种走势，多看几天。'}
    if (!translated) {
      items.push(row(action('translate',up?'把整条线往上挪到第 1 天的高点':'把整条线往下挪到第 2 天的低点',()=>change({translated:true}),true),
        action('only','只看第一个高点和低点',()=>change({onlyFirst:true}))))
      return {items,result:up?'连第 2、4 天的低点。整条线向上挪，别转动。':'连第 1、3 天的高点，平移后查第 4、6 天的低点。'}
    }
    if (step===.5) items.push(action('add',high?'还原第 5 天最高价':'只把第 5 天的最高价抬高 1 元',()=>change({high:!high})))
    items.push(tomorrow(sign,next=>change({sign:next})))
    const i=up?4:5
    const formula=day(i)+'两条线相隔 '+money(chart.upper(i))+' − '+money(chart.lower(i))+' ＝ '+price(chart.width)+'。'
    const trend=step>0?'上升趋势':step<0?'下降趋势':'横盘整理'
    const pair=step?motion(step):'不动'
    return {items,formula,result:'高处'+pair+'，低处'+pair+'，是'+trend+'。'+(extra?
      '上边那条线没动，第 5 天的最高价比这条线高了 '+price(extra)+'。':'每天的价格都在两条线之间。')+after(bars,sign)}
  },s=>s.translated)
}

function tomorrow(sign,pick) {
  return switches('换一种明天的走势',[1,-1,0],sign,pick,n=>n===1?'明天的收盘价涨 1 元':n===-1?'明天的收盘价跌 1 元':'先不看明天')
}

const after=(bars,sign)=>sign?'后来收盘价是 '+price(bars.at(-1).close)+'。前面那段走势的名字没变。':''

/** @type {import('./story.js').Lab} */
function twoEdges(state,save) {
  const initial={u:0,v:0,refused:false,sign:0}
  /** @type {HTMLElement|undefined} */
  let paper
  return experiment(state,save,initial,trendsGaps[3],(s,change,preview)=>{
    const shape=outline(s.u,s.v)
    const bars=shape.bars.slice()
    if (s.sign) bars.push(oneLater(bars[4].close,s.sign,300,'6'))
    const adjust=(upper,value)=>{
      const next=changeSlope(s.u,s.v,upper,value)
      return {...next,sign:next.refused?s.sign:0}
    }
    const pick=(upper,value)=>change(adjust(upper,value))
    /** @param {'upper'|'lower'} side */
    const handle=side=>{
      const upper=side==='upper'
      return {side,index:4,price:shape[side](4),step:upper?s.u:s.v,
        onChange:value=>{
          pick(upper,value)
          paper.dispatchEvent(new Event('change',{bubbles:true}))
        },onPreview:value=>preview(value==null?{}:adjust(upper,value))}
    }
    paper=trendPaper({bars,axis,cover:6-bars.length,drag:[handle('upper'),handle('lower')],
      lines:shapeLines(shape).map((line,i)=>({...line,reading:i?shape.lower(4):shape.upper(4)})),
      measures:[{index:4,from:shape.lower(4),to:shape.upper(4),label:'宽 '+price(shape.widths[4])}]},paper)
    const controls=upper=>{
      const side=upper?'上边':'下边'
      const value=upper?s.u:s.v
      const group=switches(side+'每天',steps,value,n=>pick(upper,n),direction)
      group.classList.add('trend-steer')
      group.prepend(el('strong','',side))
      return group
    }
    return {items:[paper,note('两端的双箭头能上下拖，也能点下面的按钮。'),controls(true),controls(false),tomorrow(s.sign,sign=>change({sign,refused:false}))],
      formula:s.refused?'这次两条边的距离超出了 2 到 8 元的范围，所以图没变。把每天变化的幅度调小一点再试。':'第 5 天，'+money(shape.upper(4))+' − '+money(shape.lower(4))+' ＝ '+price(shape.widths[4])+'。',
      result:'上边'+motion(s.u)+'，下边'+motion(s.v)+(shape.widths[4]===6?'。两条边一直相隔 6 元。':'。两条边的距离从 6 元变成 '+price(shape.widths[4])+'。')+shape.shape+'。'+after(bars,s.sign)}
  })
}

/** @type {import('./story.js').Lab} */
function flags(state,save) {
  const initial={lead:null,style:'parallel',sign:0}
  return experiment(state,save,initial,trendsGaps[4],(s,change)=>{
    const {lead,style,sign}=s
    const {shape,bars,change:delta,name}=flagSample(lead,style,sign)
    const lines=[segment('上边',i=>shape.upper(i-3),3,7),segment('下边',i=>shape.lower(i-3),3,7)]
    const days=lead==null?[null,null,null,...bars.map((bar,i)=>({...bar,label:String(i+4)}))]:bars
    const paper=trendPaper({bars:days,lines,cover:10-days.length,flagStart:3,axis:{min:40,max:61,ticks:[42,46,50,54,58]}})
    const items=[paper,switches('小框之前',[1,0,-1],lead,n=>change({lead:n,sign:0}),
      n=>n>0?'前三天连着涨':n<0?'前三天连着跌':'前三天不涨不跌')]
    if (lead==null) return {items,result:'上下两条边都在往下走。先选前三天怎么走，就能看到左边那段图。'}
    items.push(switches('小框的两边',['parallel','narrow','level'],style,style=>change({style,sign:0}),
      item=>item==='level'?'两条边都走平':item==='narrow'?'让小框越来越窄':'两条边保持平行'))
    const start=lead||1
    items.push(switches('接下来两天怎么走',[start,-start],sign,n=>change({sign:n}),
      n=>lead===0?n>0?'后来收盘价更高':'后来收盘价更低':n===lead?'接着前三天的方向走':'往前三天的反方向走'))
    return {items,formula:'前三天从头到尾相差 '+signed(delta)+' 元。小框最后宽 '+price(shape.widths[4])+'。',
      result:'前面'+(lead>0?'急涨':lead<0?'急跌':'走平')+'，这段'+(style==='narrow'?'收尖':style==='level'?'两边都平':'两边平行')+'。'+
        (lead?'':'只能认出')+name+'。'+(sign?'后来两天'+(sign>0?'往上':'往下')+'，收在 '+price(bars[9].close)+'。':'')}
  },s=>s.lead!=null)
}

const labels=['盘中冲过去，收盘没过','连续三天收盘都超过上边','第二天就跌回来','第三天才跌回来','碰到上边又涨上去']

function compareTails(s,change) {
  const {bars,upper,lower}=channel(.5,false,s.tail)
  const lines=[segment('上边',upper,0,6),segment('下边',lower,0,6)]
  const marks=s.tail?[mark(8,'high'),mark(10,'high'),mark(7,'low'),mark(9,'low')]:[]
  const items=[trendPaper({bars,lines,marks,cover:11-bars.length,axis:{min:47,max:59,ticks:[48,51,54,57]}}),
    switches('再看四天',[.5,-.5],s.tail,tail=>change({tail}),value=>value>0?'接着往上':'换成掉头往下走'),
    action('return','回到三角形',()=>change({compare:false}))]
  if (!s.tail) return {items,result:'原来高低点都在上移。再看两轮，方向还一样吗？'}
  const pair=(i,key)=>money(bars[i][key])+' 到 '+price(bars[i+2][key])
  return {items,formula:'第 9、11 天高点从 '+pair(8,'high')+'。第 8、10 天低点从 '+pair(7,'low')+'。',
    result:s.tail>0?'高点和低点一起抬高，趋势延续。':'高点和低点都开始下移，才说趋势反转。'}
}

/** @type {import('./story.js').Lab} */
function outside(state,save) {
  const initial={sample:0,count:0,horizon:3,compare:false,tail:0,stamped:0,
    choice:/** @type {boolean|null} */ (null)}
  return experiment(state,save,initial,trendsGaps[5],(s,change)=>{
    if (s.compare) return compareTails(s,change)
    const {bars,gaps,note:verdict,shape,waiting}=boundary(s.sample,s.count,s.horizon)
    const chartBars=s.count?bars:[...bars,null]
    const lines=[segment('上边',shape.upper,0,7),segment('下边',shape.lower,0,4)]
    // 旧存档中的已揭日期原本已经盖章。
    const stamped=s.stamped??s.count
    const waitingForStamp=stamped<s.count
    const stamps=gaps.slice(0,Math.min(s.horizon,stamped)).map((n,i)=>({index:i+5,text:stamp(n)}))
    const partial=s.count?undefined:{index:5,label:'第 6 天',high:54}
    const items=[trendPaper({bars:chartBars,axis:{min:46,max:57,ticks:[47,50,53,56]},
      partial,lines,stamps,cover:8-chartBars.length})]
    if (waitingForStamp) {
      const passed=gaps.at(-1)>0
      items.push(switches('给当天收盘盖章',[true,false],s.choice,choice=>
        change.answer({choice,stamped:choice===passed?s.count:stamped},choice===passed?'close':''),
        choice=>choice?'过了':'没过'))
    } else if (s.count<3) items.push(action('close','看看第 '+(6+s.count)+' 天的收盘价',()=>
      change({count:s.count+1,stamped,choice:null},'给当天收盘盖章0'),true))
    else items.push(switches('跟踪天数',[2,3],s.horizon,n=>change({horizon:n}),n=>n===2?'只看到第二天':'再多看一天'))
    items.push(selectOne('换一组收盘价',labels,labels[s.sample],name=>change({...initial,sample:labels.indexOf(name)})))
    if (s.count===3&&!waitingForStamp) items.push(action('trend','回到上升图，再看四天',()=>change({compare:true})))
    if (!s.count) return {items,result:'上边 53 元。第 6 天盘中最高 54 元，多了 1 元。还在等收盘。'}
    const cut=Math.min(s.horizon,s.count)
    const table=gaps.slice(0,cut).map((d,i)=>day(5+i)+'收 '+money(bars[5+i].close)+'（'+signed(d)+'）')
    const formula='收盘（比上边多几元）· '+table.join('，')+'。'
    const latest=bars.at(-1)
    if (waitingForStamp) return {items,formula,
      result:day(4+s.count)+'收盘 '+price(latest.close)+'。上边是 53 元。选「过了」或「没过」，给今天盖章。',
      judgment:s.choice==null?undefined:judged(false,'','只有收盘价高于 53 元才算过。再看看今天的收盘价，重新盖一次章。','给当天收盘盖章'+(s.choice?0:1))}
    const category=waiting||gaps[0]<=0?'':gaps.slice(0,cut).some(n=>n<0)?'。按刚才的规则，这次算假突破':
      gaps.slice(0,cut).includes(0)?'。收盘价正好碰到上边，这种情况单独算':'。按刚才的规则，暂时算真突破'
    const pastStamp=s.choice==null||s.count>s.horizon?'':day(4+s.count)+'盖「'+(s.choice?'过了':'没过')+'」。'
    return {items,formula,
      result:pastStamp+'第 6 天'+(gaps[0]>0?'收盘':'盘中')+'越过。查到第 '+(5+s.horizon)+' 天，'+verdict+category+'。'}
  },s=>(s.stamped??s.count)>0)
}

/** @type {Record<number,import('./story.js').Lab>} */
export const trendsLab={1:twoLines,2:corridor,3:twoEdges,4:flags,5:outside}
