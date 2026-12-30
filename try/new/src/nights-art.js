import {el} from './dom.js'
import {money,whole} from './numbers.js'
import {numericInput,signedEntry} from './widgets.js'
import {judged,action,adjusters,experiment,row,switches} from './experiment.js'
import {selectOne,more} from './chart-tools.js'
import {revisit} from './revisit.js'
import {sourceList} from './references.js'
import {nightClocks,nightCompare,nightTicket,nightExcerpt,nightCalendar,nightBalance} from './night-visuals.js'
import {filers,filings,scenes,lines,forecast,inputNumber,expected,compareLine,afterHours,sourceRecord,billions,outlook,
  filing13F,ownership,changeNotice,week,overnight} from './night-math.js'
import {nightsGaps} from './nights.js'

const note=t=>el('p','note',t)
const usd=n=>money(n)+' 美元'
const signed=n=>money(n,2,true)
const shift=n=>n===0?'相同':n>0?'高':'低'

/** @type {import('./story.js').Lab} */
function clocks(state,save) {
  const start={group:0,year:false,period:null,news:null,selected:'',foreign:false,look:false,other:false}
  return experiment(state,save,start,nightsGaps[1],(s,change)=>{
    const switchForm=action('identity',s.foreign?'回本土申报封面':'按外国私人发行人规则申报',()=>change({foreign:!s.foreign}))
    if (s.foreign) {
      /** @type {HTMLElement[]} */
      const items=[note('外国私人发行人是符合这套美国申报条件的外国公司。这里看用 20-F 交年报的一类。'),
        action('find','在原格找 10-Q',()=>change({look:true})),switchForm]
      if (!s.look) return {items,result:'把本土公司的格子放回去，试着找固定季报。'}
      if (!s.other) {
        items.push(action('back','翻到另一面',()=>change({other:true}),true))
        return {items,result:'找不到固定的 10-Q。只看注册地也不能选表，要先看实际申报身份。'}
      }
      items.unshift(nightClocks({stamps:[
        {id:'year',label:'20-F 年报',date:'12 月 31 日结年',detail:'次年 4 月底前'},
        {id:'local',label:'6-K 应报材料',date:'已在当地或交易所等公布',detail:'及时提供'}]}))
      return {items,formula:'财年结束后 4 个月内交 20-F。',result:'这类公司没有固定的 10-Q。6-K 要及时提供，不能套用四个工作日。'}
    }
    const {period,event}=filings(s.group,s.year,s.period,s.news)
    const pick=id=>change(id==='period'?{period:s.period??0,selected:id}:{news:s.news??0,selected:id})
    const first=s.year?'财年结束':'季度结束'
    const stamps=nightClocks({selected:s.selected,onPick:pick,stamps:[
      {id:'period',label:first,date:period?(s.year?'财年末':'第三季末'):undefined,
        elapsed:period?.elapsed,remaining:period?.remaining,detail:period?period.form+' · '+period.limit+' 个日历天':'点这里盖章',
        progress:period?period.elapsed/period.limit:undefined},
      {id:'news',label:'公布重要新业绩',date:event?'周一公布':undefined,elapsed:event?event.elapsed+' 个工作日':undefined,
        remaining:event?event.remaining+' 个工作日':undefined,progress:event?event.elapsed/4:undefined,
        detail:event?'8-K · 现在是'+event.now:'还没给事件日'}
    ]})
    /** @type {HTMLElement[]} */
    const items=[stamps]
    if (s.selected==='period') {
      items.push(switches('期间',[false,true],s.year,year=>change({year,period:0}),b=>b?'全年':'第三季'),
        switches('按封面选类别',[0,1,2],s.group,group=>change({group,period:0}),i=>filers[i].name),
        adjusters('推进定期报告日期',action('pday','过一个日历天',()=>change({period:Math.min(period.limit,period.elapsed+1)})),
          action('p38',s.year?'走到通常期限':'走到第 38 天',()=>change({period:s.year?period.limit:38})),
          action('pstart','回到期末',()=>change({period:0}))))
    } else if (s.selected==='news') {
      items.push(adjusters('推进 8-K 事件日期',action('nday','过一个工作日',()=>change({news:Math.min(4,s.news+1)})),
        action('nstart','回到公布日',()=>change({news:0})),
        action('nnone','没给事件日',()=>change({news:null,selected:period?'period':''}))))
    }
    items.push(switchForm,more('这些天数怎么数？','点封面上的申报类别，不靠公司名猜。定期表按日历天算，遇周末或美国法定假日按适用规则查申报日历。本例没有节假日、延期或豁免。8-K 这里按第 2.02 项举例，其他事件须查相应条目。'))
    if (!s.selected) return {items,result:'两枚章各走各的。没给哪一天，就不能替它倒计时。'}
    if (s.selected==='news') return {items,formula:'周一公开这次业绩。周二才算第 1 个工作日。',
      result:'这份 8-K 从事件日起算，通常 4 个工作日内，到'+event.due+'。不能据此说定期报告交迟了。'}
    return {items,formula:filers[s.group].name+'是封面勾选的申报类别。'+period.form+' 从'+first+'后算。',
      result:'通常有 '+period.limit+' 个日历天，还剩 '+period.remaining+' 天。'+(event?'另一枚仍从周一算。':'没给事件日，先不算 8-K。')}
  },s=>s.period!=null&&s.news!=null||s.other)
}

function limits() {
  return more('这些例子能预报价格吗？','小票是另外给的模拟成交。Barinov 等研究了 1977 至 2010 年美国公司的季度记录，量的是公告后第 2 至 60 个交易日相对同类股票的累计表现。基准取自历史盈利，没用这里的分析师均值，也没扣个人费用。不能拿它猜第一笔盘后成交。')
}

/** @type {import('./story.js').Lab} */
function expectations(state,save) {
  const start={scene:0,picked:[],quote:false,draft:['','',''],sealed:null,line:0,market:false,noGuide:false,ticket:false,error:''}
  return experiment(state,save,start,nightsGaps[2],(s,change)=>{
    const choose=selectOne('换一组条件',[0,1,2,3],s.scene,scene=>change({scene,line:0,market:false,noGuide:false,ticket:false}),n=>scenes[n])
    /** @type {HTMLElement[]} */
    const items=[choose]
    if (!s.sealed) {
      const names=lines.map(line=>line.label).concat('昨收')
      const buttons=names.map((label,i)=>{
        const yes=s.picked.includes(i)
        const item=action('pick-'+i,label,()=>{
          if (i===3) return change.answer({quote:true})
          if (yes) return change({picked:s.picked.filter(j=>i!==j),quote:false})
          change.answer({picked:[...s.picked,i],quote:false})
        })
        item.setAttribute('aria-pressed',String(yes))
        return item
      })
      if (s.picked.length<3) {
        items.push(row(...buttons))
        if (s.quote) items.push(note('昨收移到报价栏。它是上个交易日的收盘价。'))
        const judgment=s.quote?judged(false,'','昨收属于价格，不能填进业绩。','pick-3'):
          s.picked.length?judged(true,'可以拿来比。','', 'pick-'+s.picked.at(-1)):undefined
        return {items,judgment,result:s.quote?'还缺 '+(3-s.picked.length)+' 行。':'选出三项可以和这次业绩逐一比较的数。已选 '+s.picked.length+' 项。'}
      }
      const values=expected(s.scene)
      const drafts=s.draft.slice()
      const intro=note('预期是事先估的。输入自己的数，或逐行用公布前均值。')
      intro.append(' ',revisit({id:'F12',part:1,label:'每股收益'},'第 6 章第 2 节'))
      items.push(intro)
      lines.forEach(({label,unit},i)=>{
        const {node,input}=numericInput(label,unit,'forecast-'+i)
        input.value=drafts[i]
        input.dataset.focus='forecast-'+i
        input.oninput=()=>{
          drafts[i]=input.value
          state.sample={...s,draft:drafts.slice()}
          save()
        }
        const use=action('mean-'+i,'用均值 '+money(values[i]),()=>{
          drafts[i]=String(values[i])
          change({draft:drafts.slice(),error:''})
        })
        use.setAttribute('aria-label',label+'采用公布前均值')
        const pair=row(i===1?signedEntry(node,input):node,use)
        pair.classList.add('night-forecast')
        items.push(pair)
      })
      items.push(action('seal','封好，先看收入',()=>{
        const checked=forecast(drafts)
        if (checked.error) change({error:checked.error,draft:drafts.slice()},'forecast-'+checked.index)
        else change({sealed:checked.values,draft:drafts.slice(),line:0,error:'',market:false})
      },true))
      return {items,judgment:s.error?undefined:judged(true,'三项都找到了。',''),result:s.error||'收入可填零，每股收益可填负数。最多两位小数，封好以后保留原稿。'}
    }
    const {line:i,market}=s
    const data=compareLine(s.scene,i,s.sealed,market,s.noGuide)
    items.push(nightCompare({...data,range:data.range?[data.range[0],data.range[1]]:null,
      actualLabel:i===2?'指引中点':'实际',note:data.actual==null?'无指引，不能算差额。':undefined}),
      switches('参照',[false,true],s.market,market=>change({market}),v=>v?'和大家比':'和自己比'))
    const nav=[]
    if (i>0) nav.push(action('prev','上一行',()=>change({line:i-1,ticket:false})))
    if (i<2) nav.push(action('next',i?'看下季指引':'看每股收益',()=>change({line:i+1}),true))
    items.push(adjusters('换一行看',...nav))
    if (i===2) {
      const views=[action('guide',s.noGuide?'放回指引':'公司没给下季数',
        ()=>change({noGuide:!s.noGuide,ticket:false}))]
      if (!s.noGuide) views.push(action('ticket',s.ticket?'收起小票':'看盘后成交',()=>change({ticket:!s.ticket}),true))
      items.push(adjusters('这一行看什么',...views))
    }
    if (s.ticket) items.push(nightTicket(afterHours(s.scene)))
    items.push(limits(),action('revise','另写一份估计',()=>change({...start,scene:s.scene,picked:[0,1,2]})))
    const formula='原稿 '+money(s.sealed[i])+' '+data.unit+'。'+(data.range?'指引中点＝两端相加 ÷ 2。':'')
    if (data.actual==null) return {items,formula,result:'公司无指引。这一行留空，不能替公司填零。'}
    const delta=data.difference
    const result='和'+(market?'事前均值':'你的估计')+'比，差 '+signed(delta)+' '+data.unit+'。'
    const after=afterHours(s.scene)
    return {items,formula,result:result+(s.ticket?'小票比常规收盘'+shift(after.difference)+' '+usd(Math.abs(after.difference))+'，不能从三行差额推出。':'')}
  },s=>!!s.sealed)
}

/** @type {import('./story.js').Lab} */
function excerpt(state,save) {
  const start={line:0,unit:false,draft:'',checked:false,copy:false,basis:0,error:'',scope:false,edges:false,offline:false}
  return experiment(state,save,start,nightsGaps[3],(s,change)=>{
    const {quarterMillions,gaap,adjusted,year,released,ended,next,percent}=sourceRecord
    const item=sourceList('U6',3)[0]
    const location=s.line===0?'68,127':s.line===2?'Outlook':money([gaap,adjusted,year][s.basis])
    const url=s.offline?undefined:item.url+'#:~:text='+encodeURIComponent(location)
    const common={date:released,url,source:'在英伟达原公告里查这一行'}
    const quarter='第四财季 · 截至 '+ended
    /** @type {HTMLElement[]} */
    const items=[]
    const paper=view=>{
      items.push(nightExcerpt({...common,...view}))
      if (s.offline) items.push(note('暂不能跳转。可以继续用已摘出的原文数字。'))
      items.push(action('offline',s.offline?'恢复原文入口':'原页打不开',()=>change({offline:!s.offline})))
    }
    if (s.line===0) {
      paper({locator:'Revenue',heading:'收入',value:whole(quarterMillions),period:quarter,basis:'GAAP · 美国通用会计准则',
        unit:s.unit?'百万美元':'',note:'便签写的是“68,127 十亿美元”。先对表头。'})
      items.push(action('showUnit',s.unit?'遮住单位':'看单位',()=>change({unit:!s.unit})))
      if (!s.unit) return {items,result:'先看原文这一栏是用百万还是十亿。'}
      items.push(action('perShare','同列往下找每股',()=>change({line:1}),true))
      const n=billions(quarterMillions)
      return {items,formula:'68,127 ÷ 1,000 ＝ '+money(n,3)+' 十亿美元。',result:'便签把单位抄大了。原文取一位小数，约 '+money(n,1)+' 十亿美元。'}
    }
    if (s.line===1) {
      const amounts=[gaap,adjusted,year]
      const names=['本季 GAAP','本季调整后','全年 GAAP']
      paper({locator:'Diluted earnings per share',heading:'稀释每股收益',value:s.checked||s.copy?amounts[s.basis]:'待补',
        unit:'美元',period:s.basis===2?'2026 财年全年':quarter,basis:names[s.basis],
        note:'按美国通用会计准则列的数标成 GAAP。稀释每股收益还考虑了可能把每股收益摊薄的股份等。'})
      items.push(action('revenue','回到收入行',()=>change({line:0})))
      if (!s.checked) {
        const {node,input}=numericInput('本季 GAAP','美元','gaap')
        input.dataset.focus='gaap'
        input.value=s.draft
        input.oninput=()=>{state.sample={...s,draft:input.value,error:''};save()}
        const check=()=>{
          const actual=inputNumber(input.value,0)
          if (actual===gaap) change.answer({checked:true,draft:input.value,error:''})
          else change.answer({draft:input.value,error:actual===adjusted?'抄到调整后那行了。':actual===year?'抄到全年了。':'查第四季 GAAP 表，填到分。'},'gaap')
        }
        input.onkeydown=e=>{if(e.key==='Enter') {e.preventDefault();check()}}
        items.push(row(node,action('check','核对便签',check,true)),
          action('copy',s.copy?'盖住摘数':'看本地摘数',()=>change({copy:!s.copy})))
        const judgment=s.error && inputNumber(s.draft,0)!=null ? judged(false,'',s.error,'gaap') : undefined
        return {items,judgment,result:judgment?'先查本季，再沿着 GAAP 这一列读。':s.error||'请补本季这一行。可以查原文，也可先看本地摘数。'}
      }
      items.push(switches('换列或算法',[0,1,2],s.basis,basis=>change({basis}),i=>names[i]),
        action('outlook','找下一季的估计',()=>change({line:2}),true))
      return {items,judgment:s.basis===0?judged(true,'期间、单位和算法对上了。',''):undefined,formula:'你的便签 · 本季 GAAP 稀释每股 '+usd(gaap)+'。',
        result:['换一列看看数值为什么不同。','这是调整后的数，可能剔除了部分项目。','同为 GAAP，这一列却合了全年。'][s.basis]}
    }
    paper({locator:'Outlook',heading:'预计收入',period:s.scope?'2027 财年第一季':'下一季',basis:'公司预计',
      value:money(next,1),unit:'十亿美元',note:'这项估计没有计入来自中国的数据中心计算业务收入。'})
    items.push(action('eps','回到每股那行',()=>change({line:1})))
    if (!s.scope) {
      items.push(action('when','圈出是哪一季',()=>change({scope:true}),true))
      return {items,result:'先核对这个数说的是哪个期间。'}
    }
    if (!s.edges) {
      items.push(action('range','量上下 2% 的两端',()=>change({edges:true}),true))
      return {items,result:'这是 2027 财年第一季，估计上下浮动 2%。'}
    }
    const ends=outlook(next,percent)
    return {items,formula:'78 × 0.98 和 78 × 1.02。',result:money(ends.low)+' 到 '+money(ends.high)+' 十亿美元。还不能当作已实现收入。'}
  },s=>s.checked)
}

const heldDisclosure='管理人对规定清单内的证券有投资决定权。某日历年任一月最后交易日，这类证券合计市值达到 1 亿美元，该年末和次年前三个季末后通常各在 45 天内交 13F。例中持续达标。清单看不出每日买卖或全部资产。'
/** @type {import('./story.js').Lab} */
function dates(state,save) {
  const start={person:false,count:0,sold:null,covered:false,guess:null,day:0,award:false,mask:'',walk:0}
  return experiment(state,save,start,nightsGaps[4],(s,change)=>{
    /** @type {HTMLElement[]} */
    const items=[switches('翻看推送',[false,true],s.person,person=>change({person}),b=>b?'董事卖了':'机构还拿着')]
    if (!s.person) {
      const {record,filed,read}=filing13F
      const {filedAfter,readAfter,simulation}=ownership(s.sold)
      /** @type {Parameters<typeof nightCalendar>[0]['days']} */
      const dates=[{label:'季末',date:record,detail:'800 股',state:'record'},
        {label:'交表',date:filed,detail:'过了 '+filedAfter+' 天',state:'filed'},
        {label:'读到',date:read,detail:'过了 '+readAfter+' 天',state:'read'}]
      if (s.count>0) items.push(nightCalendar({days:dates.slice(0,s.count)}))
      items.push(more('谁要交 13F？',heldDisclosure))
      if (s.count<3) {
        const labels=['记录哪天','哪天交','我哪天读']
        items.push(action('flip',labels[s.count],()=>change({count:s.count+1}),true))
        return {items,result:['先翻到清单背后，找日期。','季末有 800 股。还没看到提交日期。','7 月 31 天，加 8 月 14 天。相隔 45 天才交表。'][s.count]}
      }
      if (!s.covered) items.push(switches('季末以后',[true,false],s.sold,sold=>change({sold,covered:false,guess:null}),v=>v?'次日全卖':'一直留着'))
      if (simulation==null) return {items,result:'从 6 月 30 日算，读到时已经过去 48 天。选一种季末以后的做法。'}
      if (!s.covered) {
        items.push(action('cover','盖回同一张表',()=>change({covered:true}),true))
        return {items,result:'按刚才的模拟交易，今天真有 '+simulation+' 股。'}
      }
      items.push(switches('只看表能确认的今天持仓',[0,800,-1],s.guess,n=>change.answer({guess:n}),n=>n<0?'未知':whole(n)+' 股'),
        action('again','再换一种后来',()=>change({sold:null,covered:false,guess:null})))
      return {items,judgment:s.guess==null?undefined:judged(s.guess===-1,'对。','这只是一种可能。','只看表能确认的今天持仓'+[0,800,-1].indexOf(s.guess)),formula:'只凭这张表能确认今天持有几股？',
        result:s.guess==null?'已经盖住后来的记录。':s.guess===-1?'表上只有季末的 800 股，今天未知。':'表上没有写季末以后的事。'}
    }
    const given=changeNotice(s.day,null,s.award)
    const last=given.days.at(-1)
    const trade=changeNotice(s.mask==='trade'?null:s.day,s.mask==='file'?null:s.day+last.offset,s.award)
    items.push(note('美国本土公司的董事用 Form 4 报告持股变动。普通应报买卖通常最迟到交易后第二个工作日结束。此处假设这天交表，没有节假日。'),
      switches('交易日',[0,3],s.day,day=>change({day,walk:0,mask:''}),day=>week[day]+'交易'))
    if (s.mask) {
      items.push(action('restore','补回日期',()=>change({mask:''})))
      return {items,result:(s.mask==='trade'?'缺交易日。':'只知道交易日，缺交表日。')+'不能算实际延迟。'}
    }
    /** @type {Parameters<typeof nightCalendar>[0]['days'][number][]} */
    const days=[{label:week[s.day],detail:s.award?'授予':'卖出',state:'trade'}]
    for (const day of trade.days.slice(0,s.walk)) days.push({label:day.date,state:day.skip?'weekend':day.work===2?'deadline':'workday',
      detail:day.skip?'跳过':day.work===2?'第 2 天':'第 1 天'})
    items.push(nightCalendar({days}))
    if (s.walk<trade.days.length) {
      items.push(action('walk','再走一个日历天',()=>change({walk:s.walk+1}),true))
      return {items,result:s.walk&&trade.days[s.walk-1].skip?'周末跳过，不增加工作日。':'交易当天不计，从第二天开始数。'}
    }
    items.push(row(action('grant',s.award?'换回卖出 8 股':'换成公司授予 8 股',()=>change({award:!s.award})),
      action('trade','盖住交易日',()=>change({mask:'trade'})),action('file','盖住交表日',()=>change({mask:'file'}))))
    const formula='原有 30 股，'+(s.award?'公司授予':'卖出')+' 8 股，变为 '+trade.shares+' 股。'
    return {items,formula,result:s.award?'股数增加来自公司授予，不能据此说自己掏钱买了。特殊情形另查。':
      '最迟到'+trade.due+'。假设当天交表，相隔 '+trade.delay+' 个日历天，2 个工作日。'}
  },s=>s.count===3||s.person&&s.walk>=2)
}

/** @param {string} name @param {string} label @param {number} value @param {number} min @param {number} max
 * @param {(n:number|null)=>void} apply */
function quantity(name,label,value,min,max,apply) {
  const {node,input}=numericInput(label,'股',name)
  input.inputMode='numeric'
  input.value=String(value)
  input.dataset.focus=name
  const accept=()=>apply(inputNumber(input.value,min,max,0))
  input.onkeydown=e=>{if(e.key==='Enter') {e.preventDefault();accept()}}
  const less=action(name+'-less','−',()=>apply(value-1))
  const plus=action(name+'-more','＋',()=>apply(value+1))
  less.setAttribute('aria-label',label+'减一股')
  plus.setAttribute('aria-label',label+'加一股')
  less.disabled=value<=min
  plus.disabled=value>=max
  const group=adjusters('调整'+label,less,node,plus,action(name+'-accept','采用'+label,accept))
  group.classList.add('night-quantity')
  return group
}

/** @type {import('./story.js').Lab} */
function sleepOnIt(state,save) {
  const start={n:4,plan:0,ordered:0,locked:false,missed:false,open:null,error:''}
  return experiment(state,save,start,nightsGaps[5],(s,change)=>{
    const balance=overnight(s.n,s.ordered,!s.missed,50,s.open)
    /** @type {HTMLElement[]} */
    const items=[nightBalance({...balance,note:!s.locked?'先试放，等封好再看开盘。':s.missed?'收盘前没成交，原股数过夜。':'左端的现金不跟着变。'})]
    if (!s.locked) {
      items.push(quantity('held','股数',s.n,0,100,n=>n==null?change({error:'请填 0 到 100 的整股。保留原股数。'},'held'):
        change({...start,n})))
      if (!s.n) return {items,result:s.error||'0 股只能留现金，本题从 0 美元开始，没有股可卖。'}
      const planLabel=['拿着过夜','先卖一部分','先卖光']
      items.push(switches('收盘前怎么做',s.n>1?[0,1,2]:[0,2],s.plan,
        plan=>change({plan,error:'',ordered:plan===1?Math.floor(s.n/2):plan===2?s.n:0}),n=>planLabel[n]))
      if (s.plan===1) items.push(quantity('part','卖出量',s.ordered,1,s.n-1,n=>n==null?
        change({error:'部分卖出只能填 1 到 '+(s.n-1)+' 股，保留原数量。'},'part'):change({ordered:n,error:''})))
      items.push(action('lock','封好过夜股数',()=>change({locked:true,error:''}),true))
      return {items,formula:'模拟成交价 50 美元。按整股算，不计税费、利息和分配。',result:s.error||
        (s.n===1?'1 股不能部分卖。':'')+(s.ordered?'打算卖 '+s.ordered+' 股。按全部成交试放，':'不下卖单，')+'留下 '+balance.shares+' 股过夜。'}
    }
    if (s.ordered) items.push(action('miss',s.missed?'换成全数成交':'收盘前没成交',()=>change({missed:!s.missed})))
    items.push(switches('揭开盘',[42,56],s.open,open=>change({open}),p=>p===42?'低开这次':'高开这次'),
      action('return','换个做法',()=>change({locked:false,missed:false,open:null})),limits())
    if (s.open==null) return {items,result:(s.ordered?'实卖 '+balance.sold+' 股':'没下卖单')+'，过夜 '+balance.shares+' 股。选一种开盘再估值。'}
    return {items,formula:usd(balance.cash)+' ＋ '+balance.shares+' 股 × '+usd(s.open)+' ＝ '+usd(balance.total)+'。',
      result:'过夜 '+balance.shares+' 股。'+(balance.difference?'比做决定时变化 '+signed(balance.difference)+' 美元':'和做决定时一样')+'。只看这一次开盘。'}
  },s=>s.open!=null||s.n===0)
}

/** @type {Record<number,import('./story.js').Lab>} */
export const nightsLab={1:clocks,2:expectations,3:excerpt,4:dates,5:sleepOnIt}
