import {judged,action,experiment,row,switches} from './experiment.js'
import {money,whole} from './numbers.js'
import {intradayGaps} from './intraday.js'
import {snapshot,snapshots,sampled,pieces,retreat,pace,stretch,peaks,interval,sessionPoints,priceBand} from './intraday-math.js'
import {intradayChart,sharePieces} from './intraday-visuals.js'

const price=n=>money(n)+' 元'

/** 价签从小到大，键盘上下移动焦点，回车才落点。 */
function priceTags(prices,choose) {
  const keys=switches('选这个时间点上的价格',prices,null,choose,price)
  const buttons=Array.from(keys.querySelectorAll('button'))
  keys.onkeydown=event=>{
    if (!['ArrowUp','ArrowDown'].includes(event.key)) return
    const i=buttons.findIndex(b=>b===event.target)
    if (i<0) return
    event.preventDefault()
    buttons[Math.min(buttons.length-1,Math.max(0,i+(event.key==='ArrowUp'?1:-1)))].focus()
  }
  return keys
}

/** @type {import('./story.js').Lab} */
function placePoints(state,save) {
  const initial={count:0,day:false,index:false,placing:false,miss:false,view:0,gap:false}
  return experiment(state,save,initial,intradayGaps[1],(s,change)=>{
    const {count,day,index,placing,miss,view,gap}=s
    const {points,prev,rate}=snapshot(count,index)
    const next=snapshots[count]
    const cursor=placing?next.time:null
    const chart=intradayChart({mode:'sample',points:gap?sampled([snapshots[0],{time:'09:35',missing:true}]):points,
      day:gap?false:day,index,cursor})
    const items=[chart]
    if (gap) {
      items.push(action('gap','把这笔记录放回来',()=>change({gap:false})))
      return {items,result:'9:35 的记录没收到，这里先留空。没收到记录，不等于这时没有成交。'}
    }
    if (placing) {
      const last=snapshot(count+1).last
      const record=next.trade==null?'有人想卖 '+price(next.ask)+'，没成交。':'刚成交 '+price(next.trade)+'。'
      const hint=last.from===cursor?'请点刚才成交的价钱。':'卖家报的价没有成交。请点上一次的成交价，也就是 '+last.from+' 成交时的 '+price(last.price)+'。'
      const tags=count<3?[10,10.2,10.3]:[10,10.2,next.trade].sort((a,b)=>a-b)
      items.push(priceTags(tags,n=>{
        if (n!==last.price) return change({miss:true})
        change({placing:false,count:count+1,view:count,miss:false},count===2?'later':count===5?'index':'next')
      }))
      return {items,result:cursor+' '+record+(miss?hint:'点一个价钱，把这个点画上去。')}
    }
    const controls=row()
    if (!index && count===3 && !day) {
      controls.append(action('later','接着看这一天的成交',()=>change({day:true},'next'),true))
    } else if (!index && count<6) {
      controls.append(action('next','点 '+next.time,()=>change({placing:true},'选这个时间点上的价格0'),true))
    }
    if (count>=3) controls.append(action('index',index?'看个股':'看大盘',()=>change({index:!index,view:count-1})))
    if (!index && count>=2) controls.append(action('gap','要是少了一笔记录，会怎样？',()=>change({gap:true})))
    items.push(controls)
    if (!count) return {items,result:'今天还没成交。点第一个时间，看看第一笔成交的价钱。'}
    if (index || count===6) items.push(switches('选一个时间，查看当时的记录',points.map(p=>p.time),points[view].time,
      time=>change({view:points.findIndex(p=>p.time===time)})))
    const p=points[view]
    const line=index?p.time+' 街区指数是 '+whole(p.price)+' 点。':
      p.time+' 这一个点是 '+price(p.price)+'，取自 '+p.from+' 那笔成交。'
    const delta=view===5?'比昨天收盘的 '+whole(prev)+(index?' 点':' 元')+'涨 '+money(Math.abs(rate),index?1:0)+'%。':''
    return {items,result:line+delta+(view===4?'午休时没有交易，所以中间的线断开了。':'')}
  },s=>s.count>=3)
}

/** @type {import('./story.js').Lab} */
function meanLine(state,save) {
  const initial={low:1,high:1,next:false}
  return experiment(state,save,initial,intradayGaps[2],({low,high,next},change)=>{
    const tally=pieces(low,high,next)
    const {points,shares,total,average,latest}=tally
    const items=[intradayChart({mode:'mean',points}),sharePieces(low,high,(side,delta)=>{
      const count=(side==='low'?low:high)+delta
      if (count>=0 && count<=3) change({[side]:count})
    })]
    const controls=row()
    if (high===3 && low===1) controls.append(action('move','把两张纸片移到 10 元那边',()=>change({low:3,high:1},'combine')))
    controls.append(action('combine',next?'拿走刚加的这一笔':'把下一笔也算进去',()=>change({next:!next}),!next),
      action('clear','拿走所有纸片',()=>change({low:0,high:0,next:false})))
    items.push(controls)
    if (!shares) return {items,result:'今天还没成交，没有均价。加一张纸片试试。'}
    const result=(next?'再加一张，每股 10 元，一共 100 股。':'')+'今天成交 '+whole(total)+' 元 ÷ '+whole(shares)+
      ' 股，平均每股'+(tally.totalCents%shares?'约 ':' ')+price(average)+'。最近一笔是 '+price(latest)+'。'
    return {items,result}
  })
}

/** @type {import('./story.js').Lab} */
function highPoint(state,save) {
  const initial={now:10.5,clipped:false}
  return experiment(state,save,initial,intradayGaps[3],({now,clipped},change)=>{
    const points=[{time:'10:00',price:10.1},{time:'10:05',price:10.8},{time:'10:10',price:now}]
    const clip=()=>change({clipped:true})
    const items=[intradayChart({mode:'retreat',points,clipped,previous:10},clip)]
    if (!clipped) {
      items.push(action('pin','标出高点 10.80 元',clip,true))
      return {items,result:'左边和昨天收盘的 10 元比。右边和刚才的最高价比。'}
    }
    items.push(switches('换一个后来的价格',[10.5,10,9.9,10.8,10.9],now,n=>change({now:n}),price))
    const {above,decline,daily}=retreat(now)
    const dailyText=daily===0?'持平':(daily>0?'还涨 ':'已经跌 ')+money(Math.abs(daily))+' 元'
    const result=(above?'比刚才的高点还高 '+price(above):decline?'从刚才的高点回落 '+price(decline):
      '现在正好回到刚才的高点，相差 0.00 元')+'。和昨天收盘相比，今天'+dailyText+'。'+
      '要看自己是赚是亏，得拿现在的股价和自己买入的价格比，还要算上费用。'
    return {items,result}
  },s=>s.clipped)
}

const scales=/** @type {const} */ (['原宽','半宽','压低纵轴'])

/** @type {import('./story.js').Lab} */
function slope(state,save) {
  const initial={duration:10,end:10.4,scale:/** @type {typeof scales[number]} */ ('原宽')}
  return experiment(state,save,initial,intradayGaps[4],({duration,end,scale},change)=>{
    const start={time:'10:00',price:10}
    const finish={time:'10:'+String(duration).padStart(2,'0'),price:end}
    const speed=pace(start,finish)
    const items=[intradayChart({mode:'pace',scale,points:duration?[start,finish]:[start]}),
      switches('换个画法，价格和时间都不变',[...scales],scale,value=>change({scale:value}),
        value=>value==='原宽'?'恢复原图':value==='半宽'?'宽度减半':'把图上下压扁'),
      switches('换一段时间，图就恢复原来的宽度',[5,10,20,0],duration,n=>change({duration:n,scale:'原宽'}),n=>n?n+' 分钟':'同一刻')]
    if (speed==null) return {items,result:'两个点相隔 0 分钟。不能除以 0，所以算不出每分钟涨跌多少。'}
    items.push(switches('换最后的价格，图就恢复原来的宽度',[10.4,10,9.8],end,n=>change({end:n,scale:'原宽'}),price))
    const direction=speed>0?'涨':'跌'
    const result=speed?'这段用时 '+duration+' 分钟，平均每分钟'+direction+' '+money(Math.abs(speed),0)+' 分。':'开头和最后的价格一样，平均每分钟变化 0 分。'
    return {items,result,movement:speed}
  })
}

/** @type {import('./story.js').Lab} */
function distances(state,save) {
  const initial={second:15,uncover:false,selected:/** @type {number[]} */ ([]),checked:-1}
  return experiment(state,save,initial,intradayGaps[5],({second,uncover,selected,checked},change)=>{
    const points=stretch(second,uncover)
    const possible=peaks(points)
    const choose=i=>{
      if (!points[i]) return
      change.answer({checked:i,selected:possible.includes(i) && !selected.includes(i)?[...selected,i]:selected})
    }
    const minutes=interval(points,selected)
    const items=[intradayChart({mode:'peaks',points,selected},choose)]
    const times=points.map(p=>p.time)
    const byTime=switches('点一个时间，标出小高点',times,'',value=>choose(times.indexOf(value)))
    byTime.querySelectorAll('button').forEach((key,i)=>key.setAttribute('aria-pressed',String(selected.includes(i))))
    items.push(byTime)
    if (!uncover) items.push(action('next','揭开下一格',()=>change({uncover:true,checked:-1},'点一个时间，标出小高点3'),true))
    else items.push(switches('换第二个高点的时刻',[15,25,35],second,n=>change({second:n,selected:selected.filter(i=>i===1),checked:-1}),n=>'换到 10:'+n))
    const judgment=checked<0 ? undefined : judged(possible.includes(checked),'这里是小高点。','这个点还不能算小高点。','点一个时间，标出小高点'+checked)
    if (checked>=0 && !possible.includes(checked)) {
      const side=checked===0?'左边没有点可以比。试试中间的点。':checked===points.length-1?'还看不到右边的价格，暂时不能确认。先点「揭开下一格」。':'它没有同时高过左右两边。换一个比两边都高的点。'
      return {items,judgment,result:times[checked]+' 是 '+price(points[checked].price)+'。'+side}
    }
    if (!uncover) return {items,judgment,result:(selected.length?'能确认 1 个小高点。':'')+'点「揭开下一格」，看看能不能找出第二个小高点。'}
    if (minutes==null) return {items,judgment,result:selected.length?'已经找到一个了。再点另一个比两边都高的点。':'点两个各自比左右两边都高的点。'}
    const [a,b]=possible
    return {items,judgment,result:'从 '+times[a]+' 到 '+times[b]+'，两次小高点相隔 '+minutes+' 分钟。'}
  },s=>s.selected.length===2)
}

/** @type {import('./story.js').Lab} */
function rangeBox(state,save) {
  const initial={low:false,high:false,extra:0,afternoon:false,hit:null}
  return experiment(state,save,initial,intradayGaps[6],({low,high,extra,afternoon,hit},change)=>{
    const points=sessionPoints(extra,afternoon)
    const range=priceBand(points)
    const fixed=low && high
    const graph=intradayChart({mode:'range',points,low:low&&range?range.low:null,high:high&&range?range.high:null},i=>{
      if (!points[i] || !range) return
      if (fixed) return
      const bottom=points[i].price===range.low
      const top=points[i].price===range.high
      change.answer({low:low || bottom,high:high || top,hit:bottom || top})
    })
    const items=[graph]
    const judgment=hit==null || afternoon || extra ? undefined : judged(hit,'找到了。','再看上午的最高和最低。')
    if (!fixed) {
      const controls=row()
      if (!low) controls.append(action('low','标出上午的最低价',()=>change({low:true,hit:null},high?'later':'high')))
      if (!high) controls.append(action('high','标出上午的最高价',()=>change({high:true,hit:null},low?'later':'low')))
      items.push(controls)
      return {items,judgment,result:low?'已经找到最低价了，再点最高价。':high?'已经找到最高价了，再点最低价。':'先找出上午最低和最高的两笔。'}
    }
    const buttons=row()
    if (extra<3) buttons.append(action('later','再来一笔',()=>change({extra:extra+1},extra===2?'scope':'later'),true))
    buttons.append(action('scope',afternoon?'从早上看':'只看下午',()=>change({afternoon:!afternoon})))
    items.push(buttons)
    if (!range) return {items,result:'下午还没有记录。点「再来一笔」，看看下午的第一笔成交。'}
    const last=points.at(-1)
    const name=afternoon?'下午':extra?'全天':'上午'
    const result='到 '+last.time+' 为止，'+name+'最低 '+price(range.low)+'，最高 '+price(range.high)+'，相差 '+price(range.width)+'。'
    return {items,judgment,result}
  },s=>s.low && s.high)
}

/** @type {Record<number,import('./story.js').Lab>} */
export const intradayLab={1:placePoints,2:meanLine,3:highPoint,4:slope,5:distances,6:rangeBox}
