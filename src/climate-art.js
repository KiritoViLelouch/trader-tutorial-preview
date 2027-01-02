import {el} from './dom.js'
import {money,whole} from './numbers.js'
import {textInput} from './widgets.js'
import {action,experiment,judged,row,switches} from './experiment.js'
import {more,selectOne} from './chart-tools.js'
import {emptyEntry,labEntry} from './lab-entry.js'
import {amount} from './tasks.js'
import {caption,year,points,interval,measure,paths,daily,rate,released,side,describe,labels} from './climate-math.js'
import {climateAnonymous,climatePmi,climateStart,climateVolume,climateWidth} from './climate-visuals.js'
import {climateGaps} from './climate.js'

const note=t=>el('p','note',t)
const pct=(n,signed=false)=>money(n,2,signed)+'%'
const split=()=>({hi:0,lo:0,attempt:'',right:false,...emptyEntry()})
const blank=(name,unit,value,hint)=>amount(name,unit,value,hint+'填整数。',hint)

/** 原话单独放，不随试算里的退一步或重新试清除。读者只在这台设备上看见。
 * @typedef {{first?:Record<string,string>,writing?:Record<string,string>}} Notebook
 * @param {import('./experiment.js').Experiment & Notebook} record
 * @param {()=>void} save */
function notebook(record,save) {
  const first=record.first??={}
  const writing=record.writing??={}
  return {
    draft(key) {
      const {node,input}=textInput('我想补一句（可不填）','caption-note')
      input.value=writing[key]??''
      input.rows=key==='interval'?2:1
      input.maxLength=70
      if(key==='interval')input.classList.add('climate-caption-input')
      const autoSize=key==='interval'&&!CSS.supports('field-sizing','content')
      const size=()=>{
        input.style.height='auto'
        input.style.height=input.scrollHeight+input.offsetHeight-input.clientHeight+'px'
      }
      if(autoSize)requestAnimationFrame(size)
      input.oninput=()=>{
        if(autoSize)size()
        writing[key]=input.value
        save()
      }
      return node
    },
    pin(key,line,draftKey=key) {
      first[key]??=line+(writing[draftKey]?.trim()?' 我写下“'+writing[draftKey].trim()+'”':'')
    },
    old(key) {return first[key]?note('第一次记下的 · '+first[key]):null}
  }
}

/** @type {import('./story.js').Lab} */
const start=(state,save)=>{
  const book=notebook(state,save)
  return experiment(state,save,{begin:1,page:0,pinned:false,...emptyEntry()},climateGaps[1],(s,change)=>{
    const focus=s.page===2||s.page===3?s.page:0
    const choose=(begin,page=0)=>change({begin,page,pinned:false,...emptyEntry()})
    const yearPoints=points(year)
    const series=focus===3?yearPoints.filter(p=>p.month===s.begin||p.month===13):
      focus===2?yearPoints.slice(7):yearPoints
    const ends=interval(s.begin,13)
    const graph=climateStart({points:series,start:s.begin,end:13,onPick:month=>choose(month,focus)})
    /** @type {HTMLElement[]} */
    const items=[graph,switches('起点',[1,10,12],s.begin,begin=>choose(begin),i=>i===1?'一年前':i===10?'三个月前':'一个月前')]
    const earlier=book.old('interval')
    if(earlier)items.unshift(earlier)
    items.push(action('edges',focus===0?'缩到两端':'还原 13 个月',()=>change({page:focus===0?3:0})))
    if(!ends)return {items,result:'没有给起点就先不算。'}
    const field=labEntry(state,save,s,change,'base',[blank('该除以哪个点位','点',ends.a,'除以起点的收盘，和谁比就除以谁。')])
    if(!field.ok) {
      items.push(field.form)
      return {items,judgment:field.judgment,formula:ends.b+' − '+ends.a+' ＝ '+money(ends.delta,0,true)+' 点。',
        result:field.message||'从第 '+s.begin+' 月到第 13 月，先用第 13 月的收盘点位减第 '+s.begin+' 月的收盘点位。把这段变化跟起点比。'}
    }
    const line=caption(s.begin,13)
    if(focus!==2)items.push(action('six','只留最近六个月',()=>change({begin:8,page:2,pinned:false,...emptyEntry()})))
    if(!earlier)items.push(book.draft('interval'))
    if(!s.pinned)items.push(action('pin','写进图注',()=>{book.pin('interval',line);change({pinned:true})},true))
    return {items,result:line+(s.pinned?' 这份图注已记下。':''),judgment:!s.pinned?field.judgment:undefined,
      formula:money(ends.delta,0)+' ÷ '+ends.a+' × 100% ≈ '+pct(ends.pct,true)+'。'}
  },s=>s.pinned)
}

/** @type {import('./story.js').Lab} */
const widths=(state,save)=>experiment(state,save,
  {reveal:0,which:0,masked:false,edited:false,...split()},climateGaps[2],(s,change)=>{
    const values=[paths[2].map((v,i)=>s.edited&&i===4?100:v),paths[3]]
    const stats=values.map(measure)
    const data=values[s.which],info=stats[s.which]
    const full=s.reveal===4
    const field=labEntry(state,save,s,change,'distance',[blank('最高减最低','点',info.width,'用刚才圈出的最高收盘减最低收盘。')])
    const done=field.ok&&s.which===1
    const rows=values.map((numbers,i)=>{
      const measured=i<s.which||i===s.which&&field.ok
      const extrema=stats[i]
      const current=i===s.which
      const show=numbers.map((value,j)=>!j||j===5||!s.masked&&j<=s.reveal?value:null)
      return {key:i?'b':'a',label:i?'乙':'甲',points:points(show),
        high:s.masked?null:current?s.hi||null:measured?numbers.indexOf(extrema.high)+1:null,
        low:s.masked?null:current?s.lo||null:measured?numbers.indexOf(extrema.low)+1:null,
        bracket:measured?{high:extrema.high,low:extrema.low,dashed:s.masked}:undefined}
    })
    const name=s.which?'乙':'甲'
    const choose=(key,m)=>{
      const right=key===rows[s.which].key&&data[m-1]===(s.hi?info.low:info.high)
      const attempt=(s.hi?'最低':'最高')+'收盘'
      const progress=!right?{}:s.hi?{lo:m}:{hi:m}
      change.answer({...progress,attempt,right})
    }
    const canPick=full&&!s.lo
    const graph=climateWidth({rows,onPick:canPick?choose:undefined})
    /** @type {HTMLElement[]} */
    const items=[graph]
    if(!full) {
      items.push(action('uncover','揭第 '+(s.reveal+2)+' 月',()=>change({reveal:s.reveal+1}),true))
      return {items,result:'第 1 至 6 月，两段都从 100 到 101，涨幅都是 1.00%。继续看中间。'}
    }
    const picked=s.attempt?judged(s.right,'找到了。','再比一比。'):undefined
    if(canPick) {
      items.push(note('在'+name+'图点'+(s.hi?'最低':'最高')+'的月末收盘。并列时任选一个。'))
      return {items,judgment:picked,result:s.attempt&&!s.right?'只在'+name+'的六个点里找'+s.attempt+'。':
        s.hi?'第 '+s.hi+' 月，'+info.high+' 点。再找最低。':'共用 90 至 110 点的纵尺。从甲开始。'}
    }
    if(!field.ok) {
      items.push(field.form)
      return {items,judgment:s.submitted?field.judgment:picked,result:field.message||name+'最高 '+info.high+' 点，最低 '+info.low+' 点。'}
    }
    if(!done)items.push(action('next','再量乙',()=>change({which:1,...split()}),true))
    else {
      items.push(row(action('cover',s.masked?'揭回中间':'只露首尾',()=>change({masked:!s.masked})),
        action('fix',s.edited?'还原甲第 5 月':'只把甲第 5 月改成 100',()=>change({edited:!s.edited,masked:false}))))
    }
    const a=stats[0],b=stats[1]
    const explanation=s.edited?'原先跨度 8.00%，甲的最低换到第 3 月。':''
    return {items,judgment:s.edited||s.masked?undefined:field.judgment,
      formula:'跨度＝相隔点数 ÷ 第一个月的收盘点位 × 100%。甲 '+a.width+' ÷ 100 ＝ '+pct(a.span)+(done?'，乙 '+pct(b.span):'')+'。',
      result:explanation+'同样收在 101 点，甲最高和最低的月末收盘隔了 '+a.width+' 点'+(done?'，乙只隔了 '+b.width+' 点。':'。')+
        (s.masked?'虚线保留刚才量过的宽度。':done?'叫法也要看走法，不能只看宽度。':'')}
  },s=>s.which===1&&s.submitted&&Number(s.values[0])===2)

/** @type {import('./story.js').Lab} */
const volume=(state,save)=>experiment(state,save,
  {split:false,total:2000,case:0,which:-1,...emptyEntry()},climateGaps[3],(s,change)=>{
    const field=labEntry(state,save,s,change,'average',[blank('本月平均每天','万股',100,'整月 2,000 万股，分到 20 个交易日。')])
    const expanded=s.case===1
    const missing=s.case===2,zero=s.case===3,amountOnly=s.case===4
    const different=expanded&&s.which!==1
    const total=amountOnly?null:expanded?2600-(different?0:600):s.total
    const days=missing?null:zero?0:20
    const average=field.ok&&!different?daily(total,days):null
    const graph=climateVolume({split:s.split,rows:[
      {label:'前月',total:1800,days:18,average:s.split?100:null},
      {label:expanded?'本月'+(different?' · 全部':' · 原组'):'本月',total,days,average,
        detail:missing?'缺交易天数':zero?'天数记成了 0':amountOnly?'只有成交金额，股数未知':''}
    ],index:{from:100,to:104},note:s.split?undefined:'股数按万股。'})
    /** @type {HTMLElement[]} */
    const items=[graph]
    if(!s.split) {
      items.push(action('split','分到每天',()=>change({split:true}),true))
      return {items,result:'两根柱子是整月成交量。先把前月的 1,800 万股分成 18 份。'}
    }
    if(!field.ok) {
      items.push(field.form)
      return {items,judgment:field.judgment,formula:'前月 1,800 ÷ 18 ＝ 100 万股。',result:field.message||'本月总量除以 20。每份画的是平均数。'}
    }
    if(!s.case)items.push(switches('本月总量',[2000,2400,1600],s.total,total=>change({total}),n=>whole(n)+' 万股'))
    items.push(selectOne('换一份月报',[0,1,2,3,4],s.case,k=>change({case:k,which:-1}),
      k=>['同一组股票','本月多收了一组股票','天数缺失','天数写成 0','只给成交金额'][k]))
    if(expanded){
      items.push(note('全部 2,600 万股，含新加的 600 万股。拿哪一行和前月比？'),
        switches('用哪一行',[0,1],s.which,which=>change.answer({which}),i=>i?'只取原组':'全部股票'))
    }
    const judgment=expanded&&s.which>=0?judged(s.which===1,'范围对齐了。','前月没有新加的股票。','用哪一行'+s.which):
      !s.case&&s.total===2000?field.judgment:undefined
    if(different)return {items,judgment,result:'两边都要用前月那一组股票。'}
    if(average==null)return {items,result:amountOnly?'不能算。成交金额按元，不能填到股数栏。':'日均不能算。先找实际交易天数，不拿 0 当除数。'}
    const relative=rate(100,average)
    return {items,judgment,formula:(expanded?'2,600 − 600 ＝ 2,000。':'')+whole(total)+' ÷ 20 ＝ '+average+' 万股。',
      result:'同一组股票，平均每天 '+average+' 万股，'+(relative?'比前月'+(relative>0?'多 ':'少 ')+pct(Math.abs(relative)):'和前月一样')+'。从前月到本月，指数都涨了 4.00%。'}
  },s=>s.submitted&&Number(s.values[0])===100)

/** @type {import('./story.js').Lab} */
const news=(state,save)=>experiment(state,save,
  {when:-1,sample:0,tag:-1,...emptyEntry()},climateGaps[4],(s,change)=>{
    const early=s.when===0
    const before=47
    const current=released(null,[49,50,51][s.sample],early)
    const latest=current??before
    const difference=current==null?null:current-before
    const answer=early?labEntry(state,save,s,change,'survey',[blank('比上次高','个百分点',difference,'用这次的百分数减上次的百分数。')]):null
    /** @type {HTMLElement[]} */
    const items=[switches('发布时间',[0,1],s.when,when=>change({when,sample:0,tag:-1,...emptyEntry()}),i=>i?'下一交易日 10:00':'当天 10:00'),
      climatePmi({previous:before,current,
        cutoff:'第 6 月最后一个交易日 15:00 交稿',release:['当天 10:00','下一交易日 10:00'][s.when],
        change:answer?.ok?'高 '+difference+' 个百分点':undefined})]
    if(s.when<0)return {items,result:'上次发布的是 47%。选一个公布时刻，再往稿子上填。'}
    if(early)items.push(switches('新读数',[0,1,2],s.sample,sample=>change({sample,tag:-1,...emptyEntry()}),i=>[49,50,51][i]+'%'))
    const summary='截至交稿当天 15:00，最新公布 '+latest+'%，'+(latest===50?'正好在 50% 分界上':(latest<50?'低于':'高于')+' 50%')+'，处在'+side(latest)+(latest===50?'点。':'一侧。')
    if(answer&&!answer.ok) {
      items.push(answer.form)
      return {items,judgment:answer.judgment,formula:'比上次高多少个百分点＝这次的百分数 − 上次的百分数。',result:answer.message||summary}
    }
    items.push(note('把“下月股市会涨”放到哪儿？'),
      switches('给这句话归类',[0,1],s.tag,tag=>change.answer({tag}),i=>i?'尚待核对':'已经确认'))
    return {items,judgment:s.tag<0?answer?.judgment:judged(s.tag===1,'单独放好了。','调查没有给出股价。','给这句话归类'+s.tag),
      result:(early?'':'新值未知。')+summary+'下个月股市还不知道。',
      formula:early?current+' − 47 ＝ '+difference+' 个百分点。':'公布时间在交稿之后，只保留上次发布的调查。'}
  },s=>s.tag===1)

const codes=['甲','乙','丙','丁','戊']
const resetGraph={stage:0,direction:-1,mark:-1,later:0,seen:0,month:0}
const rules='缺一个月就写“缺资料”。六点齐了，涨幅达到方向线就写“偏牛”，跌幅达到就写“偏熊”。都没到，再看跨度。跨度不超过 3%，像牛皮市。跨度至少 8%、折返至少两次、头尾相差不超过 3%，才像猴市。其余写“分不清”。'

/** @type {import('./story.js').Lab} */
const identify=(state,save)=>{
  const book=notebook(state,save)
  return experiment(state,save,{graph:-1,line:6,...resetGraph},climateGaps[5],(s,change)=>{
    /** @type {HTMLElement[]} */
    const items=[more('展开完整分法',rules)]
    if(s.graph<0) {
      items.push(action('start','固定 6%，取第一幅图',()=>change({graph:0}),true))
      return {items,result:'从第 1 至 6 月看头尾。涨幅达到 6% 就写偏牛，跌幅达到 6% 写偏熊。先固定分法，再看图。'}
    }
    const values=paths[s.graph]
    const info=measure(values)
    const answer=describe(values,s.line)
    const pinned=book.old('graph'+s.graph)
    const checked=s.mark>=0,ok=labels[s.mark]===answer
    const prices=s.later?[...values,values[5]+s.later]:values
    const last=s.later?'从第 6 月到第 7 月，'+(s.later>0?'涨':'跌')+'了 4 点，收在 '+prices[6]+' 点。':''
    const period='从第 1 月到第 6 月'
    const rule='按 '+s.line+'% 这条线'
    const over=Math.abs(info.delta)*100>=s.line*values[0]
    const name='graph'+s.graph+'-'+s.line
    const ready=s.stage>=1&&(over||s.stage>=2&&(info.span<=3||s.stage>=3))
    items.push(selectOne('无日期图',[0,1,2,3,4],s.graph,graph=>change({graph,line:6,...resetGraph}),i=>codes[i]+'图'),
      climateAnonymous({points:points(prices),threshold:s.line+'%',selection:s.month||null,onPick:month=>change({month}),
        boundary:s.later?6:undefined,caption:ok?period+'，'+rule+'写“'+answer+'”。':undefined}))
    if(pinned)items.push(pinned)
    const sample=s.month?'第 '+s.month+' 月收 '+prices[s.month-1]+' 点。':''
    if(!s.stage) {
      items.push(action('ends','先量头尾',()=>change({stage:1}),true))
      return {items,result:sample+'只看第 1 至 6 月。涨跌幅达到 '+s.line+'% 就停，按方向写偏牛或偏熊。'}
    }
    const edge=caption(1,6,values)
    const direction=over?(info.delta>0?0:1):2
    if(s.stage===1&&!checked&&s.direction!==direction) {
      items.push(switches('先看头尾',[0,1,2],s.direction??-1,direction=>change.answer({direction}),
        i=>['涨到方向线','跌到方向线','都没到'][i]))
      const why=s.direction===2?'涨跌幅等于门槛也算达到。':'先看末点比起点高还是低，再把涨跌幅和门槛比。'
      return {items,result:sample+edge+'方向线是 '+s.line+'%。',
        judgment:s.direction>=0?judged(false,'',why,'先看头尾'+s.direction):undefined}
    }
    if(!ready) {
      if(s.stage===1)items.push(action('span','再量跨度',()=>change({stage:2}),true))
      else items.push(action('turns','数折返',()=>change({stage:3}),true))
      return {items,result:sample+edge+(s.stage===1?'还没到方向线。':'跨度 '+pct(info.span)+'。相邻两步换方向记一次，平的先跳过。'),
        formula:s.stage===2?'（'+info.high+' − '+info.low+'）÷ '+values[0]+' × 100% ＝ '+pct(info.span)+'。':undefined}
    }
    const evidence=edge+(s.stage>=2?'跨度 '+pct(info.span)+'。':'')+(s.stage>=3?'方向为'+info.moves.join('、')+'，折返 '+info.turns+' 次。':'')
    if(!ok) {
      items.push(note(evidence),note(over?'达到方向线就停。看方向，别用跨度代替。':'没到方向线。对照完整分法，先查跨度。'))
      if(!pinned)items.push(book.draft(name))
      items.push(switches('给这六点起名',[0,1,2,3,4],s.mark,mark=>{
        book.pin('graph'+s.graph,period+'，'+rule+'写“'+labels[mark]+'”。'+(s.line===6?'':'（复测）'),name)
        change.answer({mark})
      },i=>labels[i]))
      return {items,judgment:checked?judged(false,'','再对照先后顺序。','给这六点起名'+s.mark):undefined,
        result:sample+(checked?'本次写了“'+labels[s.mark]+'”。第一次的说法会留在原处。':'只按已出现的点起名，别预报下月。')}
    }
    items.push(switches('揭开第七月',[4,-4],s.later,later=>change({later,seen:s.seen|(later>0?1:2),month:0}),n=>n>0?'比刚才高 4 点':'比刚才低 4 点'))
    if(s.seen===3&&s.line===6)items.push(action('recheck','另开一份，方向线改成 10%',()=>change({line:10,...resetGraph}),true))
    return {items,judgment:!s.later?judged(true,'和分法相符。',''):undefined,formula:evidence,
      result:sample+'按 '+s.line+'% 写“'+answer+'”。'+last+(s.line===10?'原判断仍保留。':'')}
  },s=>s.seen===3)
}

/** @type {Record<number,import('./story.js').Lab>} */
export const climateLab={1:start,2:widths,3:volume,4:news,5:identify}
