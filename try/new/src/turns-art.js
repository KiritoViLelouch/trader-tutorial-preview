import {el} from './dom.js'
import {money,whole} from './numbers.js'
import {judged,action,experiment,row,switches} from './experiment.js'
import {oneLater} from './chart-data.js'
import {turnPaper} from './turn-visuals.js'
import {twins,shoulders,timer,island,horizon,zoomPage} from './turn-math.js'
import {turnsGaps} from './turns.js'

const price=n=>money(n)+' 元'
const day=n=>'第 '+whole(n)+' 天'
const line=(price,label)=>({price,label})
const axis={min:40,max:60,ticks:[42,46,50,54,58]}
const flipText='高低翻面时，每个收盘用 100 元减去原价。'
const status=text=>el('strong','turn-now','当时能知道什么 · '+text)
const initial={index:-1,candle:false,sign:0}
const reset={index:-1,sign:0}

/** 只向图交付已揭开的收盘。再看一天是单独的两条模拟路，原来的判断不随它改写。
 * @param {import('./chart-data.js').Day[]} bars @param {number} sign */
function plusDay(bars,sign) {
  return sign?[...bars,oneLater(bars.at(-1).close,sign,300,day(bars.length+1))]:bars
}
function changeDay(sign,choose) {
  return switches('另看一天',[1,-1,0],sign,choose,n=>n===1?'再高收 1 元':n===-1?'再低收 1 元':'重新盖住')
}
function lastText(bars,sign) {
  return sign?'另接一天收 '+price(bars.at(-1).close+sign)+'，不改原来的日期。':''
}

/** @param {import('./chart-data.js').Day[]} visible @param {number} slots
 * @param {typeof initial} s @param {(patch:Partial<typeof initial>)=>void} change
 * @param {Partial<Parameters<typeof turnPaper>[0]>} view */
function plot(visible,slots,s,change,view) {
  const bars=plusDay(visible,s.sign)
  const selected=s.index>=0&&s.index<bars.length?s.index:bars.length-1
  const paper=turnPaper({bars,selected,axis,slots,cover:Math.max(0,slots-1-bars.length),candle:s.candle?selected:undefined,
    onPick:index=>change({index}),...view})
  return [paper,action('candle',s.candle?'收起当天四个价':'看当天四个价',()=>change({candle:!s.candle}))]
}

/** @type {import('./story.js').Lab} */
function twoPeaks(state,save) {
  const start={...initial,bottom:false,count:5,route:0,asked:false,guess:0,choice:0}
  return experiment(state,save,start,turnsGaps[1],(s,change)=>{
    const {bars,extreme,level,stamp,hit,past,toLine}=twins(s.bottom,s.route,s.count)
    const locked=s.choice===level
    const name=s.bottom?'低':'高',cross=s.bottom?'涨过':'跌过'
    const marks=[2,4].map(index=>({index,label:day(index+1)+' '+price(extreme)}))
    if (s.asked) marks.push({index:3,label:'中间 '+price(level)})
    const items=[status(stamp+(s.guess?'。原来选 '+s.guess+' 元。':'')),
      ...plot(bars,9,s,change,{marks,lines:locked?[line(level,'中间价')]:[]})]
    items.push(action('flip','把高低翻过来',()=>change({...start,bottom:!s.bottom})))
    if (!s.asked) {
      items.push(action('ask','我还要看'+cross+'哪儿',()=>change({asked:true}),true))
      return {items,result:'两个'+name+'处像字母 '+(s.bottom?'W':'M')+'，还缺后面的收盘。'+(s.bottom?flipText:'')}
    }
    if (!locked) {
      items.push(switches('选中间价',[level,extreme],s.choice,n=>change.answer({choice:n,guess:s.guess||n}),n=>n+' 元'))
      return {items,judgment:s.choice?judged(false,'','没选到中间的价。','选中间价1'):undefined,result:s.choice?'那是两个'+name+'处的价格。看它们中间折回的第 4 天。':'先锁住中间一次折回的收盘，作为检验线。'}
    }
    if (s.count===5) {
      items.push(action('six',s.bottom?'先回升 2 元':'先退 2 元',()=>change({...reset,count:6}),true))
      return {items,judgment:judged(true,'中间价找对了。',''),result:'线在 '+price(level)+'。往后只看收盘有没有'+cross+'这条线，碰到不算。'}
    }
    const names=['后来转向',s.bottom?'接着往下':'接着往上','先碰线']
    items.push(switches('从第 6 天分开',[0,1,2],s.count<7?null:s.route,route=>change({...reset,route,count:7}),i=>names[i]))
    if (s.count===6) return {items,result:'第 6 天收 '+price(bars[5].close)+'，离碰到线还差 '+price(toLine)+'。两条路到这里都一样。'}
    if (s.count===7) items.push(action('eight','揭第 8 天',()=>change({...reset,count:8})))
    else items.push(changeDay(s.sign,sign=>change({sign,index:-1})))
    const answer=hit?day(hit.day)+'才符合。收 '+price(hit.close)+'，已比'+name+'处'+(s.bottom?'高 ':'低 ')+price(hit.away)+'。':
      past?'第 7 天收 '+price(bars[6].close)+'，比原'+name+'点'+(s.bottom?'低 ':'高 ')+price(past)+'。刚才只是歇一下，又接着往原方向走，这叫中继。':
        '第 7 天只碰到 '+price(level)+'，还缺一天。'
    return {items,formula:s.count===8?'第 8 天收 '+price(bars[7].close)+'。':'',result:answer+lastText(bars,s.sign)}
  },s=>s.count>=6)
}

/** @type {import('./story.js').Lab} */
function shouldersLab(state,save) {
  const start={...initial,top:false,even:false,failed:false,count:7,pick:-1,firstPick:-1,firstDay:-1,originalDay:-1}
  return experiment(state,save,start,turnsGaps[2],(s,change)=>{
    const {bars,bends,depths,hit,name,fromShoulder}=shoulders(s.top,s.even,s.failed,s.count)
    const enough=bends.length===3
    const ranked=enough&&s.pick===(s.even?1:0)
    const who=s.top?'最高':'最深'
    const over=s.top?'低于':'高于'
    const measures=ranked?bends.map((n,i)=>({index:2*i+2,from:50,to:n})):[]
    const items=[status(!enough?'只有两次':!ranked?'哪一次'+who+'？':(hit&&s.firstDay===9?'符合':'像')+name),
      ...plot(bars,11,s,change,{measures,lines:[line(50,'两次折回的横线')],
        marks:bends.map((n,i)=>({index:2*i+2,label:day(3+i*2)+' '+price(n)}))})]
    const samples=['中间低到 46','三次都在 48','翻成头肩顶','只有两次']
    items.push(switches('三次折回',[0,1,2,3],!enough?3:s.top?2:s.even?1:0,
      n=>change({...start,top:n===2,even:n===1,count:n===3?5:7}),n=>samples[n]))
    if (!enough) return {items,result:'还没有第三处折回，不能比较三次的深浅。'}
    const picks=['正中'+who,'三次相同','第一次'+who]
    if (!ranked) {
      items.push(switches('比较三处',[0,1,2],s.pick,pick=>change.answer({pick,firstPick:s.firstPick<0?pick:s.firstPick}),n=>picks[n]))
      return {items,judgment:s.pick<0?undefined:judged(false,'','深浅没排对。','比较三处'+s.pick),result:s.pick<0?'只比第 3、5、7 天各自离 50 元有多远。':'再把三个收盘对齐，看有没有一个特别突出。'}
    }
    const formula='原来选“'+picks[s.firstPick]+'”。三次离横线 '+depths.join('、')+' 元。'
    if (s.count===7) {
      items.push(action('touch','只回到 50',()=>change({...reset,count:8}),true))
      return {items,judgment:judged(true,'三次折回比对了。',''),formula,result:'看起来像'+name+'。还要有一天收盘'+over+' 50 元。'}
    }
    items.push(switches('接第 9 天',[false,true],s.count>8?s.failed:null,
      failed=>change({...reset,failed,count:9,firstDay:-1,originalDay:-1}),n=>n?'第三次后掉头':s.top?'再低 1 元':'再多 1 元'))
    if (s.count===8) return {items,formula,result:'第 8 天只回到线上。相等还差一步。'}
    const chosen=hit?9:0
    if (s.firstDay!==chosen) {
      items.push(switches('第一次够条件',[8,9,0],s.firstDay,firstDay=>change.answer({firstDay,originalDay:s.originalDay<0?firstDay:s.originalDay}),n=>n?day(n):'还没有'))
      return {items,judgment:s.firstDay<0?undefined:judged(false,'','再查第一次够条件的日期。','第一次够条件'+[8,9,0].indexOf(s.firstDay)),formula,result:'第 9 天收 '+price(bars[8].close)+'。'+(s.firstDay<0?'选最早越过横线的一天。':'第 8 天只碰到，查下一天收盘是否'+over+' 50 元。')}
    }
    if (s.count===9) items.push(action('ten','揭第 10 天',()=>change({...reset,count:10})))
    else items.push(changeDay(s.sign,sign=>change({sign,index:-1})))
    const detail=hit?'第 9 天收 '+price(hit.close)+'，离'+(s.even?'最低处':'头')+' '+price(hit.away)+
      (s.even?'。':'，离右肩 '+price(fromShoulder)+'。'):'还没越过横线，日期留空。'
    const guess=s.originalDay===chosen?'':'最早那天，你先选了“'+(s.originalDay?day(s.originalDay):'还没有')+'”。'
    return {items,judgment:s.count===9?judged(true,'判断和这条线对上了。',''):undefined,formula:formula+guess,result:detail+(s.count===10?'最后一天收盘 '+price(bars[9].close)+'。':'')+lastText(bars,s.sign)}
  },s=>s.count>7)
}

/** @type {import('./story.js').Lab} */
function turningTime(state,save) {
  const start={...initial,mode:'quick',failed:false,count:3,summary:false,ninth:0,branch:0}
  return experiment(state,save,start,turnsGaps[3],(s,change)=>{
    const spec=/** @type {Parameters<typeof timer>[0]} */ (s.mode)
    const data=timer(spec,s.failed,s.count)
    const {bars,extreme,fixed,hit,elapsed,name,length}=data
    const quiet=spec==='flat',top=spec==='flip'
    const complete=s.count===length
    const chooseMode=mode=>change({...start,mode,count:timer(mode,false,3).fixed})
    const modeNames={quick:'急转',slow:'慢弯',flip:'急转翻面',flat:'贴着 46 走六天'}
    const modes=switches('换走法',['quick','slow','flip','flat'],spec,chooseMode,v=>modeNames[v])
    const advance=()=>change({...reset,count:s.count+1})
    const step=action('pass','又过一天',advance,true)
    if (s.summary) {
      const full=timer(spec,s.failed,12)
      const positions=[0,data.start,length-1]
      const sparse=positions.map(i=>full.bars[i])
      // 略去中间日时只给收盘，不能从最后一天的开盘倒推出昨天。
      const onlyCloses=sparse.map(b=>({...b,previous:null,open:b.close,high:b.close,low:b.close}))
      return {items:[status('只摘三个收盘'),turnPaper({bars:onlyCloses,positions,slots:12,axis,mode:'overview',
        marks:onlyCloses.map((b,index)=>({index,label:price(b.close)}))}),modes,
        action('spread','每天占一格',()=>change({...reset,summary:false,count:fixed}),true)],
        result:'三个点没有交代中间怎么走。摊开以后，从第一次到 '+price(extreme)+' 算起。'}
    }
    const early=s.count===fixed
    const caption=quiet?'低处横着走了六天':(s.failed?(top?'原高点':'原低点'):(top?'第一次最高':'第一次最低'))+'在'+day(data.start+1)
    const items=[status(caption),...plot(bars,12,s,change,{volume:true,cover:length-s.count,
      lines:[line(quiet?46.5:bars[0].close,quiet?'六天里最高收盘':'起点')],
      marks:bars.slice(0,fixed).flatMap((b,i)=>b.close===extreme&&(!quiet||i===2)?[{index:i,label:day(i+1)+' '+price(extreme)}]:[])}),modes]
    const today=day(s.count)+'收 '+price(bars.at(-1).close)+'。'
    if (quiet) {
      const formula='第 3 到 8 天，最高只收 46.50 元。'
      if (!s.ninth) {
        items.push(switches('先猜第 9 天',[1,-1],0,ninth=>change({ninth}),n=>n>0?'我猜往上':'我猜往下'))
        return {items,formula,result:'成交很少。还没走出来，先猜第 9 天往哪边。'}
      }
      const guess='你猜往'+(s.ninth>0?'上':'下')+'。'
      items.push(switches('再揭第 9 天',[1,-1],s.branch,branch=>change({...reset,branch,failed:branch<0,count:9}),
        n=>n>0?'成交变多，收得更高':'成交变多，收得更低'))
      if (!s.branch) return {items,formula,result:guess+'选一种后来，猜测会留下。'}
      if (!complete) items.push(step)
      else items.push(changeDay(s.sign,sign=>change({sign,index:-1})))
      const ninth=bars[8]
      const diff=ninth.close-extreme
      const gap=diff===0?'和 '+whole(extreme)+' 元持平':'比 '+whole(extreme)+' 元'+(diff>0?'高 ':'低 ')+price(Math.abs(diff))
      const close='第 9 天收 '+price(ninth.close)+'，'+gap+'。'
      return {items,formula:guess+'第 8 天 '+whole(bars[7].volume)+' 股，第 9 天 '+whole(ninth.volume)+' 股。',
        result:close+(hit?'成交变多，符合这张潜伏底的约定。':'成交也变多了，那六天还没形成底。')+
          (s.count>9?today:'')+lastText(bars,s.sign)}
    }
    items.push(row(action('three',s.failed?'只看起点、原转折处和最后一天收盘':top?'只看起点、最高和最后一天收盘':'只看起点、最低和最后一天收盘',()=>change({summary:true})),
      action('switch',s.failed?'换回原来那段':'只回一半就又掉头',()=>change({...reset,failed:!s.failed,count:fixed}))))
    if (!complete) items.push(step)
    else items.push(changeDay(s.sign,sign=>change({sign,index:-1})))
    const until='还要等收盘回到或越过 '+price(bars[0].close)+'。'
    const result=hit?'符合'+name+'。从第一次到 '+price(extreme)+' 算起，过了 '+elapsed+' 天，已'+
      (top?'低':'高')+' '+price(hit.away)+'。':complete?'没回到起点，又越过原'+(top?'高':'低')+' 1 元。完成天数留空。':
        early?'像'+name+'的左半边。'+until:until
    return {items,formula:today+'已等 '+(s.count-1-data.start)+' 天。',result:result+lastText(bars,s.sign)}
  },s=>!s.summary&&s.count>(s.mode==='flat'?8:s.mode==='slow'?5:3))
}

/** @type {import('./story.js').Lab} */
function twoShores(state,save) {
  const start={top:false,marked:[],shore:null,tail:0,sign:0}
  return experiment(state,save,start,turnsGaps[4],(s,change)=>{
    const {bars,space,extreme,away}=island(s.top,s.shore,s.tail)
    const ready=s.marked.length===2
    const visible=s.shore!=null
    const bank=s.top?'high':'low',center=s.top?'low':'high'
    const pick=index=>{
      if (index!==3&&index!==4) return
      const marked=s.marked.includes(index)?s.marked.filter(i=>i!==index):[...s.marked,index].sort()
      change({marked,shore:null,tail:0,sign:0})
    }
    /** @type {import('./turn-visuals.js').Touch[]} */
    const touches=[{index:2,part:bank},{index:3,part:center},{index:4,part:center},{index:5,part:bank}]
    const band=space.band?{...space.band,from:2,to:5,touches,label:'共同空 '+price(space.gap)}:null
    const marks=touches.filter(m=>m.index===2?ready:m.index===5?visible:s.marked.includes(m.index)).map(m=>({...m,
      label:day(m.index+1)+' '+price(bars[m.index][m.part])}))
    const days=plusDay(bars,s.sign)
    // 上下翻面都只占 10 元。刻度不随右岸出现而改变。
    const range=s.top?{min:44,max:54,ticks:[44,47,50,53]}:{min:46,max:56,ticks:[46,49,52,55]}
    const items=[status(!visible?'还缺右岸':space.band?'符合岛形反转':'中间没有隔开'),
      turnPaper({bars:days,axis:range,shore:true,slots:8,mode:'candles',cover:Math.max(0,7-days.length),
        band,marks,pinned:s.marked,picks:[3,4],onPick:pick}),
      action('flip',s.top?'翻回下方':'翻到上方',()=>change({...start,top:!s.top}))]
    if (!ready) return {items,result:'请在图上点第 4、5 天。'+(s.marked.length?'已经选了'+day(s.marked[0]+1)+'。':'把这两天当一整块。')}
    const labels=['右岸留空','影线碰到','影线伸进去']
    items.push(switches('只改右岸的影线',[0,1,2],s.shore,shore=>change({shore,tail:0,sign:0}),i=>labels[i]))
    if (!visible) return {items,result:'左边空 '+price(space.leftGap)+'。还缺右边，先只能说像一座岛。'}
    items.push(switches('再接一天',[1,-1],s.tail,tail=>change({tail,sign:0}),n=>n===1?'接着回去':'又回到岛上'))
    if (s.tail) items.push(changeDay(s.sign,sign=>change({sign})))
    const formula='右岸'+(s.top?'最高 ':'最低 ')+price(bars[5][bank])+'，中间'+
      (s.top?'最低 ':'最高 ')+price(space.edge)+'，相隔 '+money(space.rightGap,2,true)+' 元。'
    const statusLine=space.gap>0?'共同空 '+price(space.gap)+'。第 6 天收 '+price(bars[5].close)+
      '，离'+(s.top?'最高':'最低')+' '+price(extreme)+'已有 '+price(away)+'。':
      space.gap===0?'右边碰到，空白带消失。':'右边重叠 '+price(-space.gap)+'，没有共同空隙。'
    return {items,formula,result:statusLine+(s.tail?'第 7 天收 '+price(bars[6].close)+'。':'')+lastText(bars,s.sign)}
  },s=>s.shore!=null)
}

function dailyWindow(s,change,series) {
  const {bars,offset,pages}=zoomPage(series,s.k,s.page)
  const actual=series.actual
  const revealed=actual&&actual.day<=offset+bars.length
  const jump=page=>change({...reset,page})
  const items=[status('逐日还原第 7 到第 8 点'),...plot(bars,12,s,change,{
    axis:{min:45,max:55,ticks:[46,48,50,52,54]},cover:0,
    note:'两点的价差均摊到每一天。先算到当天，再四舍五入到分。',
    marks:revealed&&actual.day>offset?[{index:actual.day-1-offset,label:'首次走过 '+price(actual.close)}]:[],
    lines:[line(series.level,'第 6 点')],scale:'第 '+(s.page+1)+' / '+pages+' 页 · 一格一天'
  })]
  const buttons=[]
  if (s.page>0) buttons.push(action('prev','上一页',()=>jump(s.page-1)))
  if (s.page<pages-1) buttons.push(action('next','下一页',()=>jump(s.page+1)))
  if (pages>2) buttons.push(action('middle','去中间一页',()=>jump(Math.floor(pages/2))))
  const candle=items.pop()
  const navigation=row(action('overview','回总览',()=>change({...reset,zoom:false},'zoom')),...buttons)
  if (candle) navigation.prepend(candle)
  navigation.classList.add('turn-navigation')
  items.push(navigation)
  const formula='第 5 点在'+day(series.pointDays[4])+'。本页从'+day(offset+1)+'到'+day(offset+bars.length)+'。'
  const result=revealed?day(actual.day)+'才有证据，收 '+price(actual.close)+'。已离开 '+price(actual.away)+
    '，中间过了 '+whole(series.lag)+' 个交易日。':s.page<pages-1?'本页还没走过线，往后找。':'这一段没有走过线。'
  return {items,formula,result}
}

/** @type {import('./story.js').Lab} */
function differentClocks(state,save) {
  const start={...initial,bottom:false,continued:false,count:7,k:1,marked:false,error:false,zoom:false,page:0,scope:false}
  return experiment(state,save,start,turnsGaps[5],(s,change)=>{
    const series=horizon(s.bottom,s.continued,s.k,s.count)
    if (s.zoom) return dailyWindow(s,change,series)
    const {overview,pointDays,extreme,level,hit}=series
    const points=overview.map((bar,i)=>({...bar,label:'第 '+(i+1)+' 点'}))
    const pin=i=>s.marked?change({index:i}):change.answer({marked:i===4,error:i!==4,index:i})
    const i5=s.scope?1:4
    const mark=s.marked?[{index:i5,label:'第 5 点 '+price(extreme)}]:[]
    const word=s.bottom?'低':'高'
    const markText=s.marked?'第 5 点在'+day(pointDays[4])+'。':''
    const times=switches('两点隔几个交易日',[1,20,250],s.k,k=>change({...start,k,bottom:s.bottom,marked:s.marked}),k=>'隔 '+k+' 天')
    const brief=s.scope?points.slice(3,6):points
    const selected=s.scope?1:s.index>=0?s.index:s.count-1
    const words=s.count===7?'还缺第 8 点':hit?'原来圈的点符合条件':'还没走过线'
    const items=[status(s.scope?'只查第 4 到 6 点':words),turnPaper({bars:brief,mode:'overview',axis,marks:mark,
      scale:'每格 '+s.k+' 个交易日',selected,slots:s.scope?3:11,cover:s.scope?0:11-s.count,
      lines:s.marked&&!s.scope?[line(level,'第 6 点')]:[],
      picks:s.marked?undefined:[3,4,5],onPick:s.scope?undefined:pin}),times]
    if (!s.marked) return {items,judgment:s.error?judged(false,'','这个点不合条件。'):undefined,result:s.error?'再看两旁。要圈出第 5 点。':'现在只看到七个收盘点。先点第 5 点，圈出这轮的'+word+'处。'}
    const view=[action('flip','把高低翻过来',()=>change({...start,k:s.k,bottom:!s.bottom,marked:true}))]
    if (s.scope||s.count===7) view.push(action('scope',s.scope?'看整段':'只看第 4 至 6 点',()=>change({scope:!s.scope,index:-1})))
    items.push(row(...view))
    if (s.scope) return {items,result:markText+'只能说它是三点里最'+word+'的一处，不能替整段下结论。'}
    if (s.count<11) items.push(switches('第 8 点两种后来',[false,true],s.count===7?null:s.continued,
      continued=>change({...reset,count:8,continued}),v=>v?'接着原方向':'换个方向'))
    if (s.count===7) return {items,judgment:s.index===4?judged(true,'位置对了。',''):undefined,result:markText+'第 7 点比它'+(s.bottom?'高':'低')+'，还只是可能。等收盘'+
      (s.bottom?'高于 ':'低于 ')+price(level)+'。'}
    items.push(row(action('zoom','还原其中一段',()=>change({...reset,zoom:true,page:0},'overview')),
      s.count<11?action('later','揭到第 11 点',()=>change({...reset,count:11},'cover')):
        action('cover','盖回第 7 点',()=>change({...reset,count:7},'第 8 点两种后来0'))))
    if (s.count===11) {
      items.push(changeDay(s.sign,sign=>change({sign})))
      if (s.sign) {
        const last=series.days.at(-1)
        const next=oneLater(last.close,s.sign,300,day(series.days.length+1))
        items.push(turnPaper({bars:[last,next],mode:'candles',selected:1,axis,scale:'另看最后一天和次日 · 一格一天',
          marks:[{index:0,label:last.label+' 收 '+price(last.close)}]}))
      }
    }
    const formula=markText+(s.count===11?'整段共 '+whole(pointDays[10])+' 个交易日。':'')+'总览看点，逐日要另查。'
    const answer=hit?'第 8 点收 '+price(hit.close)+'，比圈出的点'+(s.bottom?'高 ':'低 ')+price(hit.away)+'。':
      s.count===11?'第 10 点收 '+price(points[9].close)+'，'+(s.bottom?'低过原低':'高过原高')+'。先前只是中继。':
      '第 8 点收 '+price(points[7].close)+'。还没'+(s.bottom?'升过':'跌过')+'第 6 点。'
    return {items,formula,result:answer+lastText(points,s.sign)}
  },s=>s.count>7)
}

/** @type {Record<number,import('./story.js').Lab>} */
export const turnsLab={1:twoPeaks,2:shouldersLab,3:turningTime,4:twoShores,5:differentClocks}
