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
    items.push(action('edges',focus===0?'只看起点和终点':'把 13 个月都放回来',()=>change({page:focus===0?3:0})))
    if(!ends)return {items,result:'还没选从哪个月开始算。点图上的一个月，或选下面的起点。'}
    const field=labEntry(state,save,s,change,'base',[blank('该除以哪个点位','点',ends.a,'看你从哪个月开始比，就用那个月月底的收盘点数作除数。')])
    if(!field.ok) {
      items.push(field.form)
      return {items,judgment:field.judgment,formula:ends.b+' − '+ends.a+' ＝ '+money(ends.delta,0,true)+' 点。',
        result:field.message||'从第 '+s.begin+' 月到第 13 月，先用第 13 月的收盘点位减第 '+s.begin+' 月的收盘点位。再用这个差除以起点的收盘点数。'}
    }
    const line=caption(s.begin,13)
    if(focus!==2)items.push(action('six','只留最近六个月',()=>change({begin:8,page:2,pinned:false,...emptyEntry()})))
    if(!earlier)items.push(book.draft('interval'))
    if(!s.pinned)items.push(action('pin','把这段时间和涨跌幅写在图旁',()=>{book.pin('interval',line);change({pinned:true})},true))
    return {items,result:line+(s.pinned?' 你选的时间和这段涨跌幅已经记下了。':''),judgment:!s.pinned?field.judgment:undefined,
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
    const field=labEntry(state,save,s,change,'distance',[blank('最高和最低相差几点','点',info.width,'用刚才圈出的最高收盘点数减去最低收盘点数。')])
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
      items.push(action('uncover','看看第 '+(s.reveal+2)+' 个月底的点数',()=>change({reveal:s.reveal+1}),true))
      return {items,result:'开头说的是半年。图上少了第 1 个月开始时的点数，算不出整半年的涨幅。从第 1 个月底的 100 点到第 6 个月底的 101 点，五个月涨了 1.00%。点开中间几个月，看看两张图走法一样吗？'}
    }
    const picked=s.attempt?judged(s.right,'找到了。','再比一比。'):undefined
    if(canPick) {
      items.push(note('在'+name+'图点'+(s.hi?'最低':'最高')+'的月末收盘。有两个月一样高或一样低，任选一个就好。'))
      return {items,judgment:picked,result:s.attempt&&!s.right?'只在'+name+'的六个点里找'+s.attempt+'。':
        s.hi?'第 '+s.hi+' 月，'+info.high+' 点。再找最低。':'两张图从下到上都是 90 到 110 点。先在甲图上找。'}
    }
    if(!field.ok) {
      items.push(field.form)
      return {items,judgment:s.submitted?field.judgment:picked,result:field.message||name+'最高 '+info.high+' 点，最低 '+info.low+' 点。'}
    }
    if(!done)items.push(action('next','再量一量乙图',()=>change({which:1,...split()}),true))
    else {
      items.push(row(action('cover',s.masked?'把中间几个月放回来':'只看第一个月和最后一个月',()=>change({masked:!s.masked})),
        action('fix',s.edited?'把甲图第 5 个月的点数改回去':'只把甲图第 5 个月改成 100 点',()=>change({edited:!s.edited,masked:false}))))
    }
    const a=stats[0],b=stats[1]
    const explanation=s.edited?'甲图的收盘跨度原来是 8.00%。改完后，第 3 个月的收盘点数最低。':''
    return {items,judgment:s.edited||s.masked?undefined:field.judgment,
      formula:'跨度＝相隔点数 ÷ 第一个月的收盘点位 × 100%。甲 '+a.width+' ÷ 100 ＝ '+pct(a.span)+(done?'，乙 '+pct(b.span):'')+'。',
      result:explanation+'同样收在 101 点，甲最高和最低的月末收盘隔了 '+a.width+' 点'+(done?'，乙只隔了 '+b.width+' 点。':'。')+
        (s.masked?'虚线标的是改动以前量出的跨度。':done?'给走势起名字，还要看中间怎么走，不能只看最高和最低差多少。':'')}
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
      {label:'上个月',total:1800,days:18,average:s.split?100:null},
      {label:expanded?'本月'+(different?' · 全部':' · 原组'):'本月',total,days,average,
        detail:missing?'还不知道开了几天市':zero?'交易天数写成了 0':amountOnly?'只知道成交了多少钱，不知道有多少股':''}
    ],index:{from:100,to:104},note:s.split?undefined:'表里的股数用万股表示。'})
    /** @type {HTMLElement[]} */
    const items=[graph]
    if(!s.split) {
      items.push(action('split','算算平均每天成交多少股',()=>change({split:true}),true))
      return {items,result:'两根柱子是整月成交量。先把上个月的 1,800 万股分成 18 份。'}
    }
    if(!field.ok) {
      items.push(field.form)
      return {items,judgment:field.judgment,formula:'上个月 1,800 ÷ 18 ＝ 100 万股。',result:field.message||'把本月成交的总股数除以 20。每一份都代表平均一天的成交量。'}
    }
    if(!s.case)items.push(switches('本月总量',[2000,2400,1600],s.total,total=>change({total}),n=>whole(n)+' 万股'))
    items.push(selectOne('换一份月报',[0,1,2,3,4],s.case,k=>change({case:k,which:-1}),
      k=>['同一组股票','这个月多算了一组股票','不知道开了几天市','天数写成 0','只给成交金额'][k]))
    if(expanded){
      items.push(note('全部 2,600 万股，含新加的 600 万股。拿哪一行和上个月比？'),
        switches('用哪一行',[0,1],s.which,which=>change.answer({which}),i=>i?'只比原来那组股票':'全部股票'))
    }
    const judgment=expanded&&s.which>=0?judged(s.which===1,'现在两个月比的是同一组股票。','上个月还没算进这批新股票。点「只比原来那组股票」再看。','用哪一行'+s.which):
      !s.case&&s.total===2000?field.judgment:undefined
    if(different)return {items,judgment,result:'要比较两个月的成交量，就得两边都只算上个月那组股票。'}
    if(average==null)return {items,result:amountOnly?'算不出成交了多少股。成交金额说的是多少钱，不能把它当成股数。':'算不出平均每天的成交量。先查这月实际开了几天市，不能除以 0。'}
    const relative=rate(100,average)
    return {items,judgment,formula:(expanded?'2,600 − 600 ＝ 2,000。':'')+whole(total)+' ÷ 20 ＝ '+average+' 万股。',
      result:'同一组股票，平均每天 '+average+' 万股，'+(relative?'比上个月'+(relative>0?'多 ':'少 ')+pct(Math.abs(relative)):'和上个月一样')+'。从上个月到本月，指数都涨了 4.00%。'}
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
    if(s.when<0)return {items,result:'上一次公布的数是 47%。先选这次什么时候公布，再看看交稿时你能写哪个数。'}
    if(early)items.push(switches('这次公布的数',[0,1,2],s.sample,sample=>change({sample,tag:-1,...emptyEntry()}),i=>[49,50,51][i]+'%'))
    const summary='截至交稿当天 15:00，最新公布 '+latest+'%，'+(latest===50?'正好在 50% 分界上':(latest<50?'低于':'高于')+' 50%')+'，处在'+side(latest)+(latest===50?'点。':'一侧。')
    if(answer&&!answer.ok) {
      items.push(answer.form)
      return {items,judgment:answer.judgment,formula:'比上次高多少个百分点＝这次的百分数 − 上次的百分数。',result:answer.message||summary}
    }
    items.push(note('把“下月股市会涨”放到哪儿？'),
      switches('给这句话归类',[0,1],s.tag,tag=>change.answer({tag}),i=>i?'还不能确定':'已经确认'))
    return {items,judgment:s.tag<0?answer?.judgment:judged(s.tag===1,'对，这份调查不能告诉你下个月股市怎么走。','调查问的是工厂的生意，不能证明股市会涨。请选「还不能确定」。','给这句话归类'+s.tag),
      result:(early?'':'这次的结果还没有公布。')+summary+'下个月股市会涨还是跌，还不知道。',
      formula:early?current+' − 47 ＝ '+difference+' 个百分点。':'交稿时这次的调查还没公布，只能用上一次的数字。'}
  },s=>s.tag===1)

const codes=['甲','乙','丙','丁','戊']
const resetGraph={stage:0,direction:-1,mark:-1,later:0,seen:0,month:0}
const rules='少了一个月，就写“缺资料”。六个月都有记录，先比第一个月和最后一个月。涨幅到了分界线，就写“偏牛”。跌幅到了分界线，就写“偏熊”。两边都没到，再看最高和最低之间的跨度。跨度不超过 3%，像牛皮市。跨度至少 8%，中间改变方向至少两次，而且首尾相差不超过 3%，才像猴市。其他情况写“分不清”。'

/** @type {import('./story.js').Lab} */
const identify=(state,save)=>{
  const book=notebook(state,save)
  return experiment(state,save,{graph:-1,line:6,...resetGraph},climateGaps[5],(s,change)=>{
    /** @type {HTMLElement[]} */
    const items=[more('看看这几种走势怎么分',rules)]
    if(s.graph<0) {
      items.push(action('start','先用 6% 作分界线，看看第一张图',()=>change({graph:0}),true))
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
      items.push(action('ends','先比第一个月和最后一个月',()=>change({stage:1}),true))
      return {items,result:sample+'只看第 1 至 6 月。涨跌幅达到 '+s.line+'% 就不用往下算了。上涨写偏牛，下跌写偏熊。'}
    }
    const edge=caption(1,6,values)
    const direction=over?(info.delta>0?0:1):2
    if(s.stage===1&&!checked&&s.direction!==direction) {
      items.push(switches('先比起点和终点',[0,1,2],s.direction??-1,direction=>change.answer({direction}),
        i=>['涨幅到了分界线','跌幅到了分界线','都没到'][i]))
      const why=s.direction===2?'正好等于分界线也算达到。看清涨跌方向，再选一次。':'先看最后一个月比第一个月高还是低。再把涨跌幅和分界线比，重新选一次。'
      return {items,result:sample+edge+'分界线是 '+s.line+'%。',
        judgment:s.direction>=0?judged(false,'',why,'先比起点和终点'+s.direction):undefined}
    }
    if(!ready) {
      if(s.stage===1)items.push(action('span','再量跨度',()=>change({stage:2}),true))
      else items.push(action('turns','数一数中间换了几次方向',()=>change({stage:3}),true))
      return {items,result:sample+edge+(s.stage===1?'还没到分界线。':'跨度 '+pct(info.span)+'。从涨变跌或从跌变涨，都算换一次方向。不涨不跌的月份先跳过。'),
        formula:s.stage===2?'（'+info.high+' − '+info.low+'）÷ '+values[0]+' × 100% ＝ '+pct(info.span)+'。':undefined}
    }
    const evidence=edge+(s.stage>=2?'跨度 '+pct(info.span)+'。':'')+(s.stage>=3?'方向为'+info.moves.join('、')+'，折返 '+info.turns+' 次。':'')
    if(!ok) {
      items.push(note(evidence),note(over?'涨跌幅已经到了分界线。看它是涨还是跌，别拿跨度来选。':'涨跌幅还没到分界线。点「看看这几种走势怎么分」，先比跨度。'))
      if(!pinned)items.push(book.draft(name))
      items.push(switches('给这六个月的走势起名字',[0,1,2,3,4],s.mark,mark=>{
        book.pin('graph'+s.graph,period+'，'+rule+'写“'+labels[mark]+'”。'+(s.line===6?'':'（复测）'),name)
        change.answer({mark})
      },i=>labels[i]))
      return {items,judgment:checked?judged(false,'','顺序不对。先看涨跌幅到没到分界线，两边都没到才看跨度。','给这六个月的走势起名字'+s.mark):undefined,
        result:sample+(checked?'本次写了“'+labels[s.mark]+'”。第一次的说法会留在原处。':'名字只说这六个月怎么走，不能预报下个月会怎样。')}
    }
    items.push(switches('看看第 7 个月怎么走',[4,-4],s.later,later=>change({later,seen:s.seen|(later>0?1:2),month:0}),n=>n>0?'比刚才高 4 点':'比刚才低 4 点'))
    if(s.seen===3&&s.line===6)items.push(action('recheck','保留这次的结果，换成 10% 再试',()=>change({line:10,...resetGraph}),true))
    return {items,judgment:!s.later?judged(true,'你选的名字符合刚才定的规则。',''):undefined,formula:evidence,
      result:sample+'按 '+s.line+'% 写“'+answer+'”。'+last+(s.line===10?'原判断仍保留。':'')}
  },s=>s.seen===3)
}

/** @type {Record<number,import('./story.js').Lab>} */
export const climateLab={1:start,2:widths,3:volume,4:news,5:identify}
