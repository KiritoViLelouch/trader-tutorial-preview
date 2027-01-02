import {el} from './dom.js'
import {money,whole} from './numbers.js'
import {textInput} from './widgets.js'
import {action,experiment,judged,row,switches} from './experiment.js'
import {more,selectOne} from './chart-tools.js'
import {emptyEntry,labEntry} from './lab-entry.js'
import {amount} from './tasks.js'
import {layers,reports,category,confirmed,priorDelivery,status,firms,history,toBars,earliest,compareAmounts,turnover,amounts,increments,separate} from './leaders-math.js'
import {leadersZoom,leadersRobot,leadersTrack,leadersTurnover,leadersHighs} from './leaders-visuals.js'
import {leadersGaps} from './leaders.js'

/** @typedef {import('./leaders-math.js').Layer} Layer
 * @typedef {import('./leaders-math.js').Part} Part */
const item=(label,value)=>({label,value})
const note=line=>el('p','note',line)
const pct=n=>money(n,2,true)+'%'
const moves=n=>!n?'持平':n>0?'涨 '+money(n)+'%':'跌 '+money(-n)+'%'
const options=(name,labels,index,run)=>switches(name,labels.map((_,n)=>n),index,run,i=>labels[i])
const integer=(title,unit,value,why)=>amount(title,unit,value,why+'填整数。',why)
const valueLine=(label,value,previous=null,key=label)=>({key,label,value,previous})

const scenario={broad:false,other:-1,portion:25}
const layersFor=s=>layers(s.broad,s.other,s.portion)
/** @type {import('./story.js').Lab} */
const zoom=(state,save)=>experiment(state,save,
  {layer:/** @type {Layer} */ ('stock'),...scenario,previous:scenario,visited:false,done:false,...emptyEntry()},leadersGaps[1],(s,change)=>{
    const now=layersFor(s)
    const old=layersFor(s.previous)
    const trade=patch=>change({...patch,previous:{broad:s.broad,other:s.other,portion:s.portion}})
    const back=()=>change({layer:s.layer==='stock'?'group':'market'})
    const pick=key=>{
      if(s.layer==='stock')change({visited:true})
      else if(s.layer==='market'&&key==='team')change({layer:'group'})
      else if(s.layer==='group'&&key==='firm0')change({layer:'stock'})
    }
    if(s.layer==='stock')return {items:[leadersZoom({layer:'stock',label:'设备第一家',rows:[valueLine('第一家',6)],onPick:pick,onBack:s.visited?back:undefined})],
      result:s.visited?'现在只知道这家今天涨了 6%。点「返回上一层」，看看同组的另外两家。':'先点这根横条，看看这家公司今天涨了多少。'}
    if(s.layer==='group') {
      const rows=now.moves.map((v,i)=>valueLine('第'+['一','二','三'][i]+'家',v,old.moves[i],i?'':'firm0'))
      const chart=leadersZoom({layer:'group',label:'设备组里三家公司各占三分之一',rows,onBack:back,onPick:pick,
        readings:[item('平均',moves(now.average)),item('第一家领先',money(now.gap)+' 个百分点')]})
      return {items:[chart],formula:'三家涨跌幅相加再除以 3。',result:'设备组'+moves(now.average)+'。再点一次「返回上一层」，看看模拟指数。点第一家公司能回到原来的图。'}
    }
    const rows=[valueLine('设备',now.average,old.average,'team'),valueLine('其余',s.other,s.previous.other,'other'),valueLine('指数',now.market,old.market,'index')]
    const entry=labEntry(state,save,s,change,'portion',[integer('设备贡献','个百分点',1,'设备平均涨 4%，只取其中的四分之一。')])
    const graph=leadersZoom({layer:'market',label:'看整个市场，每组占多少按昨天收盘时算',rows,
      readings:[item('设备占',s.portion+'%'),item('其余占',100-s.portion+'%'),item('设备贡献',s.broad&&!entry.ok?'请算一算':now.contribution?money(now.contribution,2,true)+' 个百分点':'没有增减')]})
    /** @type {HTMLElement[]} */
    const items=[graph,action('return-group','回到设备组',()=>change({layer:'group'}))]
    if(!s.broad&&!entry.ok)items.push(action('broad','设备改成 +6%、+4%、+2%',()=>trade({broad:true}),true))
    if(s.broad&&!entry.ok) {
      items.push(entry.form)
      return {items,formula:'设备组给指数带来的变化＝设备组平均涨跌幅 × 设备组占的比例。用百分点表示，填整数。',result:entry.message||'只换了设备组的两家。其余仍然跌 1%。',judgment:entry.judgment}
    }
    if(entry.ok) {
      items.push(options('其余股票',['其他股票跌 1%','其他股票改成涨 3%'],s.other===3?1:0,i=>trade({other:i?3:-1,done:true})))
      if(s.done)items.push(switches('只改设备组占的比例',[25,50],s.portion,portion=>trade({portion}),n=>'设备占 '+n+'%'),
        action('members',s.broad?'换回设备组三家最初的涨跌幅':'设备三家都涨',()=>trade({broad:!s.broad})))
    }
    const line='大盘'+moves(now.market)+'，设备'+moves(now.average)+'，第一家领先组内平均 '+money(now.gap)+' 个百分点。'
    const explanation=now.aligned?'这家公司、设备组和大盘都涨了。':'这家公司、设备组和大盘并没有一起涨。'
    if(s.done)items.push(more('把四种情况放在一起比较','设备最初三家、其他股票跌 1%、设备占 25% 时，只有第一家涨。换成设备三家都涨后，分别试其他股票跌 1%、别处涨 3%、其他股票跌 1% 且设备占 50%。这三次都是三层同涨。'))
    return {items,formula:'（'+money(now.average)+' × '+s.portion+'%）＋（'+money(s.other)+' × '+(100-s.portion)+'%）＝ '+money(now.market)+'。单位是 %。',
      result:line+explanation+(s.done?'设备比大盘'+(now.lead>0?'高':'低')+' '+money(Math.abs(now.lead))+' 个百分点。':''),
      judgment:entry.ok&&!s.done?entry.judgment:undefined}
  },s=>s.done)

const links={body:'整机把各部分装到一起。',sense:'传感器感知外力。',act:'执行器让关节动起来。'}
function material(i,sample) {
  const r=reports[i]
  if(i===3)return sample?'计划下个月送样品。':'正在关注人形机器人。'
  return r.part+'已交付 '+r.delivered+' '+r.unit+'。'+(r.amount!=null?r.name+'本期报告写明，这项收入是 '+r.amount+' 万元。':'这家公司的报告没有单独写这项收入。')+
    (i===2?'也给汽车供货。':'')
}
/** @type {import('./story.js').Lab} */
const robot=(state,save)=>experiment(state,save,
  {part:/** @type {Part|undefined} */(undefined),step:0,answer:-1,sample:false,income:false,detail:false,prior:false},
  leadersGaps[2],(s,change)=>{
    const onPart=part=>change({part})
    const part=s.part
    const graph=leadersRobot({selected:part,onPart})
    /** @type {HTMLElement[]} */
    const items=[graph]
    if(!s.step) {
      if(part)items.push(action('open-reports','翻开四家公司的模拟报告',()=>change({step:1}),true))
      return {items,result:part?links[part]+'再看四家公司的材料。':'点「整机」「感知」和「执行」，看看各部分做什么。'}
    }
    const i=s.step-1
    if(i<4) {
      const correct=category(i,s.sample)
      const records=[{name:'模拟报告 · '+reports[i].name,detail:material(i,s.sample)}]
      items[0]=leadersRobot({selected:part,onPart,records})
      if(i===3)items.push(action('sample',s.sample?'换回只说正在关注的报告':'换成计划下个月送样品的报告',()=>change({sample:!s.sample,answer:-1})))
      items.push(options('交货进度',status,s.answer,answer=>change.answer({answer})))
      if(s.answer===correct)items.push(action('next-record',i<3?'下一份':'看看哪些公司真的交过货',()=>change({step:s.step+1,answer:-1}),true))
      return {items,result:i===3?'蓝岩这两版都没说已经交货。':'先看公司有没有把货送到。下一步查这项收入。收入还要扣掉成本和费用，才知道有没有赚到钱。',
        judgment:s.answer<0?undefined:judged(s.answer===correct,'归到“'+status[correct]+'”。',i===3?'只说关注，还不等于准备送样品。再读一遍蓝岩的原话，重新选一次。':'再看报告里有没有写交了多少货。写了数量就选「已有相关交付」。','交货进度'+s.answer)}
    }
    const list=confirmed(s.income)
    const records=reports.map((r,j)=>({name:r.name,mark:list.list.includes(r),group:list.list.includes(r)?'计入':'不计',
      detail:s.income?r.amount==null?'这项收入还不知道':r.amount+' 万元':j===3?status[category(3,s.sample)]:r.delivered+' '+r.unit}))
    items[0]=leadersRobot({records,readings:[item(s.income?'本期报告单独列了收入':'已有交付',list.list.length+' 家')]})
    items.push(switches('按哪一栏',[false,true],s.income,income=>change({income}),n=>n?'只看单独写了收入的公司':'已交付'),
      action('why-missing','还要看哪一页',()=>change({detail:!s.detail})))
    if(s.detail)items.push(note('还要查桥臂有没有单独写出这笔收入，蓝岩有没有已经交货的记录。远瞳同时给汽车供货，不能把它的全部生意都算进机器人。'))
    items.push(more('为什么放在一起','整机厂接到新订单，可能多买部件。部件还要过测试、交货和结算。这段关系叫产业逻辑。样品试用、客户下单、交货、报告入账各有记录，不代替公司判断在哪一期确认收入。'),
      action('compare-delivery','只比晴虎前后两次交了多少台整机',()=>change({prior:true})))
    return {items,formula:s.prior?'晴虎交付从 '+priorDelivery+' 台到 '+reports[0].delivered+' 台，多 '+(reports[0].delivered-priorDelivery)+' 台。':'',
      result:(s.income?'单独列出这项收入的有 '+list.list.length+' 家，共 '+list.amount+' 万元。桥臂这项收入还不知道，不能填零。报告没说成本和费用，光看收入还不知道哪家公司赚了钱。':'确实交过货的有 '+list.list.length+' 家。台、组、件的单位不同，不能加在一起。')+
        (s.prior?'前后两期同一种产品的订单和交付才提供需求变化的线索。':'')}
  },s=>s.step===5&&s.income)

/** 只取这一天及上一天的收盘，不能从显示过的两位百分数倒算。 */
function originalPrices(records) {
  const previous=records.at(-2),current=records.at(-1)
  const body=el('div')
  body.append(note('用收盘价（元）算各家涨跌幅，三家平均后才保留两位小数。'))
  firms.forEach((name,i)=>body.append(note(name+'（'+current[i]+' − '+previous[i]+'）÷ '+previous[i]+' × 100%')))
  return more('展开每天的收盘价',body)
}

/** @type {import('./story.js').Lab} */
const track=(state,save)=>experiment(state,save,
  {together:false,day:1,revision:0,need:3,...emptyEntry()},leadersGaps[3],(s,change)=>{
    const {rows,ledger,records}=history(s.day,s.revision)
    const day=rows.at(-1)
    const stats=day.report
    const field=labEntry(state,save,s,change,'continuous',[integer('到今天连续了几天','天',2,'第 1 天只有一家跑赢大盘。从第 2 天开始，一天一天查这组股票是否满足条件。')])
    const waiting=s.day===3&&!s.revision&&!field.ok
    const days=rows.map(({day,report})=>{
      if(!report||!s.together)return !report?{day,confirmed:null}:{day}
      const entered=day<s.day||!waiting
      return {day,count:report.enough,streak:entered?report.streak:undefined,confirmed:entered?report.together:undefined}
    })
    const bars=day.moves.slice(0,s.together?3:1).map((value,i)=>valueLine(firms[i],value))
    const chart=leadersTrack({lab:true,days,selected:s.day,market:stats?.market,rows:bars,
      readings:s.together?[item('组平均',pct(day.moves.reduce((sum,n)=>sum+n,0)/3)),item('上涨又跑赢大盘的公司',stats?stats.enough+' 家':'还不知道')]:[]})
    /** @type {HTMLElement[]} */
    const items=[chart]
    if(!s.together)return {items:[chart,action('together','看看另外两家涨了多少',()=>change({together:true}),true)],
      result:'第 1 天晴虎涨 8%，大盘涨 1%。要查的还有另外两家。'}
    items.push(originalPrices(records))
    const rule='这组股票平均要上涨，涨幅还要超过大盘。同时，至少两家自己也上涨，涨幅也超过大盘。一样高不算超过。'
    if(waiting)return {items:[...items,field.form],judgment:field.judgment,formula:rule,result:field.message||'图上有第 3 天的平均涨幅和跑赢大盘的家数。从这一天往前数，看看连续几天都符合条件。'}
    if(s.day<4)items.push(action('next-day','再看一天',()=>change({day:s.day+1}),true))
    else {
      const views=['原图','第 3 天大盘涨 3%','拿走第 3 天的大盘数据']
      items.push(selectOne('换一组大盘数据',views,views[s.revision],key=>change({revision:views.indexOf(key),need:3})))
      if(s.revision===0)items.push(switches('最低连续天数',[3,2],s.need,need=>change({need}),n=>'连续 '+n+' 天'))
      items.push(action('repeat','从第一天再查',()=>change({day:1,together:false,revision:0,need:3,...emptyEntry()})))
    }
    if(!stats)return {items,result:'第 3 天的大盘涨跌幅没查到，所以不能判断这一天是否算数。三家公司都还在，不能跳过这一天接着数。'}
    const first=earliest(ledger,s.need)
    const reached=first?'按连续 '+s.need+' 天的约定，第 '+first+' 天才能列为主线。':'还没有连够 '+s.need+' 天。'
    const flags='这组平均上涨又跑赢大盘吗？'+(stats.average>Math.max(0,stats.market)?'是':'否')+'。至少两家也上涨并跑赢大盘吗？'+(stats.enough>=2?'是':'否')+'。'
    return {items,judgment:s.day===3?field.judgment:undefined,formula:s.day===1?rule:flags,
      result:'第 '+s.day+' 天，'+stats.enough+' 家既上涨又超过大盘。'+
        (stats.streak?'这些条件已经连续满足了 '+stats.streak+' 天。':'这组股票今天没达到上面的条件。')+(s.day===4?reached:'')}
  },s=>s.day===4)

const yuan=n=>whole(n)+' 万元'
const rise=(n,unit)=>n?(n>0?'比昨天多 ':'比昨天少 ')+money(Math.abs(n),unit==='万元'?0:2)+' '+unit:'和昨天一样'
const branches=['整机','执行器','传感器']
/** @type {import('./story.js').Lab} */
const ruler=(state,save)=>experiment(state,save,
  {active:false,team:200,total:1000,share:false,listed:false,pick:-1,overlap:-1,...emptyEntry()},leadersGaps[4],(s,change)=>{
    const {prev,today,delta,points}=compareAmounts(1000,200,s.total,s.team)
    const entry=labEntry(state,save,s,change,'remainder',[integer('其他股票今天成交了多少钱','万元',600,'全场 1,000 万元减去本组 400 万元。')])
    const filled=s.team===400&&entry.ok
    const pending=s.team===400&&!entry.ok
    /** @type {{label:string,team:number,total:number,other:number|null,share:number|null}[]} */
    const rows=[{label:'昨天',...prev}]
    if(s.active)rows.push({label:'今天',...today,other:pending?null:today.other,share:pending?null:today.share})
    const chart=leadersTurnover({rows,mode:s.share?'share':'amount',maxAmount:2000,tick:100})
    /** @type {HTMLElement[]} */
    const items=[chart]
    if(!s.active)return {items:[chart,action('fixed','全场仍是 1,000 万元',()=>change({active:true}),true)],
      result:'昨天机器人组占两成，其他股票成交了 800 万元。先让今天整个市场的成交金额和昨天一样。'}
    if(!filled) {
      const step=by=>change({team:s.team+by,...emptyEntry()})
      const buttons=[]
      if(s.team>200)buttons.push(action('minus','给机器人组减少 100 万元',()=>step(-100)))
      if(s.team<400)buttons.push(action('plus','给机器人组增加 100 万元',()=>step(100)))
      items.push(row(...buttons))
      if(pending)items.push(entry.form)
      return {items,formula:'每格是 100 万元。用全市场的成交金额减去机器人组的成交金额。按万元填整数。',judgment:entry.judgment,
        result:entry.message||(pending?'机器人组成交了 400 万元，其他股票成交了多少钱？':'本组 '+yuan(s.team)+'，再挪一格给它。')}
    }
    if(!s.listed) {
      items.push(switches('今天全市场成交了多少钱',turnover,s.total,total=>change({total}),n=>yuan(n)),
        action('share',s.share?'换回成交金额':'改看各占几成',()=>change({share:!s.share})))
      if(s.share)items.push(action('parts','展开名单，回到 1,000 万元',()=>change({listed:true,total:1000,share:false})))
      return {items,formula:'机器人组占 '+money(today.share)+'%，'+rise(points,'个百分点')+'。',
        result:'其他股票成交了 '+yuan(today.other)+'，'+rise(delta,'万元')+'。'+(s.total===1500?'机器人组和其他股票的成交金额都增加了。':'再切换一下，比较成交金额和占比。'),
        judgment:s.total===1000&&!s.share?entry.judgment:undefined}
    }
    items[0]=leadersTurnover({rows,details:branches.map((name,i)=>item(name,whole(amounts[0][i])+' → '+whole(amounts[1][i])+' 万元'))})
    items.push(note('今天增加最多的是哪一段？'),options('找增量',branches,s.pick,pick=>change.answer({pick,overlap:-1})))
    if(s.pick!==1)return {items,result:'分别用今天减昨天。整机多 40 万元，另两段呢？',
      judgment:s.pick<0?undefined:judged(false,'','你要找的是比昨天多得最多的那一项。每一项都用今天减昨天，再比一次。','找增量'+s.pick)}
    if(s.overlap<0){
      items.push(more('为什么有人说是分支','有人把反复受关注的主要方向叫核心主线，把延伸到零部件的叫分支。今天增加最多，说明不了以后哪一段会成为核心。'),
        action('add-cars','把远瞳也放进汽车组',()=>change({overlap:0}),true))
      return {items,result:branches.map((name,i)=>name+'多 '+yuan(increments[i])).join('，')+'。',judgment:judged(true,'执行器这一组成交金额增加得最多。','')}
    }
    const union=separate(1000,400,250,80)
    items.splice(1)
    items[0]=leadersTurnover({rows:[rows[1]],details:[item('机器人组','400 万元'),item('汽车组','250 万元'),item('都含远瞳','80 万元')]})
    items.push(note('两份名单里都有远瞳。把两组金额加在一起时，要扣掉多少钱？'),options('排重',['一截也不扣','去掉重复的 80 万元','两份都扣掉'],s.overlap-1,i=>change.answer({overlap:i+1})))
    if(s.overlap===2)items.push(action('scale','回去看成交金额',()=>change({listed:false,pick:-1,overlap:-1})))
    return {items,formula:s.overlap===2?'400 ＋ 250 − 80 ＝ '+yuan(union.union)+'。两组以外 '+yuan(union.other)+'。':'',
      result:s.overlap===2?'两个组都有同一家公司，要先查清楚重复算了多少。全市场成交金额是零时，不能算占比。如果一组比整个市场还多，先检查两边各算了哪些股票。':'合起来让远瞳出现一次。缺重叠那一栏先别相加。',
      judgment:s.overlap?judged(s.overlap===2,'远瞳只计了一次。','重复的一份要扣掉，原来的一份要保留。','排重'+(s.overlap-1)):undefined}
  },s=>s.share)

const companies=firms.map((label,i)=>({key:String(i),label}))
const dayLabel=r=>({day:r.day,first:r.first,firstLabel:'涨幅第一'})
const results=r=>({...dayLabel(r),highs:r.highs})
/** @type {import('./story.js').Lab} */
const highs=(state,save)=>{
  const book=/** @type {import('./experiment.js').Experiment & {sentence?:string,pinned?:string}} */(state)
  return experiment(state,save,{step:0,firm:0,known:[0,0,0],verdict:-1,ending:-1,missing:false},leadersGaps[5],(s,change)=>{
    const {rows,records}=history(4,0,s.ending)
    const days=rows.map(dayLabel)
    if(!s.step) {
      const endpoints=days.map(d=>d.day===1||d.day===4?d:{day:d.day})
      return {items:[leadersHighs({days:endpoints}),action('middle','把中间两天补回来',()=>change({step:1}),true)],
        result:'晴虎在第 1 天、第 4 天都排第一。只看这两天，能说每天都是它吗？'}
    }
    const pick=key=>change({firm:Number(key),missing:false,verdict:-1})
    const done=s.known.every(n=>n===4)
    const firm=s.firm
    const name=firms[firm]
    const day=done?(s.ending<0?4:5):Math.min(s.known[firm]+1,4)
    const close=records[day][firm]
    const checked=rows[day-1].checks[firm]
    const series=records.slice(0,day+1).map(list=>list[firm])
    const bars=toBars(series).map((bar,i)=>s.missing&&i===day-1?null:
      s.missing&&i===day?{...bar,previous:null}:bar)
    const graph=leadersHighs({days:done?rows.map(results):days,selectedDay:day,
      companies,selectedCompany:String(firm),onCompany:pick,
      bars:s.missing?undefined:bars,selectedBar:day,priorHigh:s.missing?undefined:checked.prior,
      readings:s.missing?[item('昨天','还没查到收盘价'),item('今天',money(close)+' 元')]:[]})
    /** @type {HTMLElement[]} */
    const items=[graph]
    if(!done){
      const prompt='第 '+day+' 天，'+name+'收 '+money(close)+' 元。'
      if(s.known[firm]===4)return {items:[graph,action('remaining','查下一家',()=>pick(String(s.known.findIndex(n=>n<4))),true)],
        result:name+'这家公司的四天都看完了。点「查下一家」，再看看别的公司。'}
      const correct=s.missing?2:Number(!checked.high)
      const answered=s.verdict===correct
      if(day===3&&firm===0)items.push(action('missing',s.missing?'补上昨天的记录':'拿走昨天的记录试试',()=>change({missing:!s.missing,verdict:-1})))
      items.push(options('要超过，持平不算',['创了新高','没有新高','缺资料'],s.verdict,verdict=>change.answer({verdict})))
      if(answered&&!s.missing)items.push(action('record-high',day===4?'记下第 4 天':'记下，再看一天',()=>{
        const known=s.known.slice()
        known[firm]=day
        const next=day===4?known.findIndex(n=>n<4):firm
        change({known,firm:next<0?0:next,verdict:-1})
      },true))
      return {items,result:prompt+(s.missing?'不知道昨天的收盘价，就没法确认以前最高是多少。':'今天的收盘价要比以前每一天都高，正好一样高也不算。'),
        judgment:s.verdict<0?undefined:judged(answered,s.missing?'先补齐昨天。':checked.high?'超过了自己的旧高。':'没有超过旧高。',
          s.missing?'昨天可能收得更高。':'别和别人比，等于自己旧高也不算。','要超过，持平不算'+s.verdict)}
    }
    const totals=firms.map((key,i)=>key+' '+rows.slice(0,4).filter(r=>r.checks[i].high).length+' 次').join('，')
    const original='第 4 天涨幅第一是晴虎，晴虎和桥臂都创收盘新高。'
    if(s.step===1){
      const {node,input}=textInput('我能确认的是（可补一句）','day-four')
      input.value=book.sentence??''
      input.rows=1
      input.maxLength=80
      input.oninput=()=>{book.sentence=input.value;save()}
      if(!book.pinned)items.push(note(original),node)
      else items.push(note('第一次记下的 · '+book.pinned))
      items.push(action('pin-four','记下我对第 4 天的判断',()=>{
        book.pinned??=original+(input.value.trim()?' 我写下“'+input.value.trim()+'”':'')
        change({step:2})
      },true))
      return {items,result:'前四天新高次数，'+totals+'。第 3 天有桥臂、远瞳两家创新高，涨幅第一只有桥臂。'}
    }
    items.push(note('第一次记下的 · '+book.pinned),
      options('用第 3 节原来的图，再看第 5 天',['第 5 天一起涨','第 5 天一起跌'],s.ending,ending=>change({ending})))
    if(s.ending<0)return {items,result:'原图里，到第 4 天刚好连续三天符合条件。明天还能接上吗？涨幅第一名会换吗？还有谁的收盘价创新高？'}
    items.push(originalPrices(records))
    const last=rows.at(-1),info=last.report
    return {items,formula:'第 5 天，大盘没涨没跌。这一组平均'+pct(info.average)+'，有 '+info.enough+' 家上涨并跑赢了大盘。整组已经连续符合条件'+info.streak+' 天。',
      result:'第 5 天涨跌幅第一是'+last.first+'，新高 '+last.highs+' 家。'+(s.ending?
        '第一名没换。晴虎自己跌了 '+money(Math.abs(last.moves[0]))+'%，这组股票连续走强的日子断了。':'这组股票又走强了一天，涨幅第一名却换了。')+'你对第 4 天的判断还留在原处。'}
  },s=>s.ending>=0)
}

/** @type {Record<number,import('./story.js').Lab>} */
export const leadersLab={1:zoom,2:robot,3:track,4:ruler,5:highs}
