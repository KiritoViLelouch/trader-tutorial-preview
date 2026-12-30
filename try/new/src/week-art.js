import {judged,action,experiment,row,switches,adjusters} from './experiment.js'
import {el} from './dom.js'
import {money,whole} from './numbers.js'
import {revisit} from './revisit.js'
import {marketChart} from './market-chart.js'
import {mergeDays,segments,difference,oneLater,moveText} from './chart-data.js'
import {branches,more,selectOne} from './chart-tools.js'
import {bookPage,bookStart} from './candle-book.js'
import {weekGaps} from './week.js'
import {asOf,weekDays,months,highDays,nextPeriod,company,basket,fromLow,fromHigh,pin,endings,actualDays} from './week-math.js'

/** @type {import('./story.js').Lab} */
function weekCover(state,save) {
  const initial={until:1,breaks:0,missing:false,volume:false,picked:0,later:0}
  return experiment(state,save,initial,weekGaps[1],(s,change)=>{
    const {days,bar,status,done}=asOf(s.until,s.breaks,s.missing)
    const calendar=switches('走到周几',[1,3,4,5],s.breaks||s.missing?0:s.until,
      until=>change({until,picked:until-1,later:0,breaks:0,missing:false}),n=>['','周一','','只走到周三','周四','再走到周五'][n])
    const closed=selectOne('交易日历',[0,2,5,-1],s.missing?-1:s.breaks,n=>
      change({until:n<0?4:5,breaks:n<0?0:n,missing:n<0,picked:n===2?2:n<0?3:4,later:0}),
      n=>n===2?'周四、周五休市':n===5?'整周休市':n<0?'周五记录没收到':'本周五天都开市')
    const rule=el('p','note','交易所休市那天不添一根。')
    rule.append(revisit({id:'A2',part:1,label:'回看交易日'},'本周日历'))
    const info=more('休市那天怎么算？',rule)
    /** @type {HTMLElement[]} */
    const items=[calendar,closed]
    if (!bar) return {items:[...items,marketChart({bars:days,empty:status,title:status}),info],
      result:s.missing?'资料不全。周五应有记录，不能当休市，也不能定周收。':'这一周没有交易日，没有周线。'}
    const top=days.findIndex(day=>day.high===bar.high)
    const future=s.later?nextPeriod(bar.close,s.later,5):null
    const current=s.picked<days.length?s.picked:days.length-1
    items.push(future?marketChart({bars:[bar,future],title:'两周分开看',reads:['open','close','volume']}):
      marketChart({bars:days,cover:!done?5-days.length:0,merged:bar,selected:current,
        title:status,reads:s.volume?['open','close','volume']:['open','high','close'],
        connector:s.volume?undefined:{from:top,price:bar.high,label:days[top].label+'最高 '+money(bar.high)+' 元'}},
      picked=>change({picked})))
    if (done) items.push(branches(s.later,later=>change({later}),'下一周'))
    if (!future) items.push(action('volume',s.volume?'看最高价':'看成交股数',()=>change({volume:!s.volume})))
    items.push(info)
    return {items,formula:future?'次周首日变 1 元，接下来四天都在新收盘价成交。':
      s.volume?days.map(day=>whole(day.volume)).join(' ＋ ')+' ＝ '+whole(bar.volume)+' 股':
      '最低 '+money(bar.low)+' 元在'+days.find(day=>day.low===bar.low).label+'，最后一天是'+days.at(-1).label+'。',
      result:'从周一的 '+money(bar.open)+' 元到'+(done?'收盘':'暂收')+' '+money(bar.close)+' 元。'+
        (future?'这条路次周收 '+money(future.close)+' 元。':s.volume?'合计 '+whole(bar.volume)+' 股。':'这周最高到过 '+money(bar.high)+' 元。')}
  },s=>s.until>=3)
}

/** @type {import('./story.js').Lab} */
function crossMonth(state,save) {
  const initial={split:2,mode:'日历',picked:2,month:-1,later:0}
  return experiment(state,save,initial,weekGaps[2],(s,change)=>{
    const {last,now,first,old,full,start,few}=months(s.split)
    const week=mergeDays(weekDays,'本周')
    const target=now.includes(highDays(weekDays)[0])?1:0
    const month=s.month>=0?s.month:target
    const chosen=s.mode==='按周看最高'?week:s.mode==='只到本月首日'?start:s.mode==='只到周五'?few:
      s.mode==='按月找 55'?(month?full:old):weekDays[s.picked]
    const source=s.mode==='按周看最高'||s.mode==='日历'?weekDays:month?now:last
    const high=highDays(source)
    const daily=s.mode==='日历'||s.mode==='哪天到过'
    const complete=chosen===week||chosen===old||chosen===full
    const options=switches('划开月末',[2,3],s.split,split=>change({split,mode:'日历',picked:split,month:-1,later:0}),
      n=>weekDays[n-1].label+'是月末')
    const mode=switches('查看周期',['按周看最高','按月找 55','哪天到过'],s.mode,
      mode=>change({mode,picked:weekDays.indexOf(high[0]),month:mode==='按月找 55'||chosen===week?-1:month,later:0}))
    const progress=switches('走到哪里',['只到本月首日','只到周五'],s.mode,mode=>change({mode,month:1,later:0}))
    const next=s.later?nextPeriod(chosen.close,s.later,chosen===week?5:20):null
    const chart=next?marketChart({bars:[chosen,next],title:'另试一期',reads:['open','close','volume']}):
      daily?marketChart({bars:weekDays,selected:s.picked,divider:{after:s.split-1,label:'左边上月，右边本月'},
        title:'日线',reads:['open','high','close']},picked=>change({picked})):
      chosen===week?marketChart({bars:weekDays,merged:week,selected:2,title:'一周',reads:['high','close','volume'],
        connector:{from:2,price:week.high,label:'全周最高'}}):
      marketChart({bars:[old,chosen===start?start:chosen===few?few:full],selected:chosen===old?0:1,
        title:complete?'两个自然月':'本月未完',reads:['high','close','volume']},
        complete?month=>change({month}):undefined)
    const items=[options,chart,mode,progress]
    if (daily && high.length>1) items.push(adjusters('选日期',...high.map(day=>action('day'+day.label,day.label,()=>change({picked:weekDays.indexOf(day)})))))
    if (complete) items.push(branches(s.later,later=>change({later}),chosen===week?'下一周':'下个月'))
    const total=chosen===week?5:chosen===old?last.length:chosen===full?now.length:chosen===few?first.length:1
    const label=chosen===start?'本月首日':chosen===few?'本月前 '+total+' 天':chosen.label
    const result=next?'首日变 1 元，余下 '+(chosen===week?4:19)+' 天收平。'+next.label+'收 '+money(next.close)+' 元。':
      label+'最高 '+money(chosen.high)+' 元。'+(daily?(s.picked<s.split?'这一天归上月。':'这一天归本月。'):
        complete?'要找哪天碰到它，点回日线。':'现在只记暂收。')
    return {items,result,formula:daily?'本周之前上月另有 18 天，之后本月另有 17 天。':
      total+' 天，开 '+money(chosen.open)+' 元，低 '+money(chosen.low)+' 元，合计 '+whole(chosen.volume)+' 股。'}
  },s=>s.mode!=='日历')
}

/** @type {import('./story.js').Lab} */
function sameDate(state,save) {
  const initial={index:false,day:1,fromOpen:false,part:'',absent:false,later:0}
  return experiment(state,save,initial,weekGaps[3],(s,change)=>{
    const unit=s.index?'点':'元'
    const name=s.index?'市场一篮子':'纸品店'
    const views=switches('比较对象',[true,false],s.index,index=>change({index,later:0,part:''}),n=>n?'市场一篮子':'单看纸品店')
    const dates=switches('同一天',[0,1,-1],s.absent?-1:s.day,n=>change({day:n<0?1:n,absent:n<0,later:0,part:''}),
      n=>n<0?'个股缺记录':'第 '+(n+1)+' 天')
    if (s.absent) return {items:[views,dates],result:'这天没法对照。纸品店的记录缺失，不能拿前一天来补。'}
    const data=s.index?basket:company
    const days=data.slice(0,s.day+1)
    const d=days.at(-1)
    const start=s.fromOpen?d.open:d.previous
    const label=s.fromOpen?'今开':'昨收'
    const diff=difference(d.close,start)
    const comparison=diff?'比'+label+(diff>0?'高 ':'低 ')+money(Math.abs(diff))+' '+unit:'和'+label+'相同'
    const later=s.later?oneLater(d.close,s.later,s.index?4000:300):null
    const parts=/** @type {const} */ (['body','upper','lower','volume'])
    const part=parts.find(p=>p===s.part)
    const sizes=segments(d)
    const text={body:'实体',upper:'上影',lower:'下影',volume:'量柱'}
    const chart=marketChart({bars:later?[...days,later]:days,title:name,unit,selected:s.day,part,
      reads:['open','close','change'],compareTo:s.fromOpen?'open':'previous',
      measure:{index:s.day,from:start,to:d.close,label:label+' '+money(start)+' '+unit}})
    const items=[views,chart,dates,switches('比较起点',[false,true],s.fromOpen,
      fromOpen=>change({fromOpen,part:''}),v=>v?'跟今开比':'跟昨收比'),
      switches('看哪一段',[...parts],part,part=>change({part}),value=>text[value])]
    if (s.day===1) items.push(branches(s.later,later=>change({later})))
    return {items,formula:later?'另一天收 '+money(later.close)+' '+unit+'。':
      part==='volume'?(s.index?'这篮子合计 ':'个股成交 ')+whole(d.volume)+' 股。两种量不互相比倍数。':
      part?text[part]+' '+money(sizes[part])+' '+unit:'点数和元分开读。',
      result:name+'今天收 '+money(d.close)+' '+unit+'，'+comparison+'。'}
  })
}

const directions=['高收','低收','收平']
const paths=['遮住左边','从 41 涨来','从 59 跌来']
/** 一次猜测只对应一次揭晓，重换前情或日期时保留各自看到的记录。
 * @typedef {{guess:number,shown:number,history:{guess:number,shown:number}[]}} Ticket */
/** @type {Ticket} */
const empty={guess:-1,shown:-1,history:[]}

/** 真实日子只供对照，提示和练习入口都只查两段模拟记录。
 * @param {Record<string,Ticket>} tickets */
function missingReveals(tickets) {
  return [1,2].flatMap(path=>{
    const history=tickets['sample'+path]?.history??[]
    const todo=[0,1].filter(n=>!history.some(h=>h.shown===n))
    return todo.length?[paths[path]+'（'+todo.map(n=>directions[n]).join('、')+'）']:[]
  })
}

/** @type {import('./story.js').Lab} */
function leftSide(state,save) {
  const initial={path:0,date:0,real:false,picked:0,tickets:/** @type {Record<string,Ticket>} */ ({} )}
  return experiment(state,save,initial,weekGaps[5],(s,change)=>{
    const id=s.real?'real'+s.date:'sample'+s.path
    const t=s.tickets[id]??empty
    const reveal=t.shown>=0
    const missing=missingReveals(s.tickets)
    const guide=state.tried || !missing.length?'已看过两段的高收和低收。可以做下方练习了。':
      (s.real?'这四天供对照。回到“模拟走势”。':'')+'还差'+missing.join('、')+'。'
    function write(ticket) {change({tickets:{...s.tickets,[id]:ticket}})}
    const tabs=switches('记录种类',[false,true],s.real,real=>change({real}),v=>v?'真实日子':'模拟走势')
    /** @type {HTMLElement[]} */
    const items=[tabs]
    const record=actualDays[s.date]
    const prior=s.path===1?fromLow:s.path===2?fromHigh:[]
    const rise=s.real?record.previous>record.early:s.path===1
    const label=rise?'前面涨过一段，这里常叫上吊线。':'前面跌过一段，这里常叫锤头线。'
    if (s.real) {
      const dates=selectOne('上证综指日期',actualDays.map((_,i)=>i),s.date,date=>change({date}),
        i=>actualDays[i].date+' · 上证综指')
      items.push(dates,el('strong','chart-real','上证综指 · 原始点位待核 · 单位为点'),
        el('p','bench-formula','前第 4 个交易日到昨收　'+money(record.early)+' → '+money(record.previous)+
          '\n当日开 '+money(record.open)+'　高 '+money(record.high)+'\n低 '+money(record.low)+'　收 '+money(record.close)),
        el('small','note','腾讯行情 · 特选相反结果，不能用四天估概率。'),
        more('怎样挑这四天？','阳线，下影至少是实体两倍，上影至多半个实体。前情只比前第 4 个交易日收盘和昨收。'))
    } else {
      const bars=[...prior,pin,...reveal?[endings[t.shown]]:[]]
      items.push(switches('前面走过什么',[0,1,2],s.path,path=>change({path,picked:path?4:0}),
        n=>paths[n]),
        marketChart({bars,selected:Math.min(s.picked,bars.length-1),cover:reveal?0:1,title:'同一根下影阳线',
          part:s.picked===prior.length?'lower':undefined,reads:['low','close','volume']},picked=>change({picked})))
      if (!s.path) return {items,result:'左边还没展开，先不取位置名。'+guide}
    }
    if (!reveal && t.guess<0) {
      items.push(switches('先猜明天',[0,1,2],t.guess,guess=>write({...t,guess}),i=>'猜'+directions[i]))
    } else if (!reveal) {
      const delta=difference(record.next,record.close)
      function show(shown) {
        const history=[...t.history,{guess:t.guess,shown}]
        // 只淘汰重复记录，反复试同一条也不会挤掉另一条。
        if (history.length>12) {
          const duplicate=history.findIndex((a,i)=>history.some((b,j)=>j>i && a.shown===b.shown && a.guess===b.guess))
          history.splice(duplicate,1)
        }
        write({...t,shown,history})
      }
      items.push(s.real?row(action('next-day','揭开下个交易日',()=>show(delta>0?0:delta<0?1:2),true)):
        adjusters('选择下一天的走法',...directions.map((name,i)=>action('show'+i,'揭'+name+'那条',()=>show(i)))))
    } else {
      items.push(action('retry','盖回去再猜',()=>write({...t,guess:-1,shown:-1})))
    }
    const picked=t.guess<0?'':('你猜'+directions[t.guess]+'。')
    const outcome=reveal?(s.real?'这个交易日之后收 '+money(record.next)+' 点，'+moveText(difference(record.next,record.close),'点'):
      '这条编的路次日收 '+money(endings[t.shown].close)+' 元，'+moveText(endings[t.shown].close-pin.close))+
      '。':''
    // 揭不同的后来只是对照演示，切换路径不再警告。
    const judgment=reveal?judged(t.guess===t.shown,'这条路猜中了。','这条路没猜中。'):undefined
    return {items,judgment,result:label+picked+outcome+guide}
  },s=>missingReveals(s.tickets).length===0)
}

/** @type {Record<number,import('./story.js').Lab>} */
export const weekLab={
  1:weekCover,2:crossMonth,3:sameDate,
  4:(state,save)=>experiment(state,save,bookStart,weekGaps[4],bookPage),
  5:leftSide
}
