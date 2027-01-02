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
  const start={group:0,year:false,period:null,news:null,selected:'',foreign:false,look:false,other:false,document:''}
  return experiment(state,save,start,nightsGaps[1],(s,change)=>{
    const switchForm=action('identity',s.foreign?'回到美国本土公司的报告':'看看用 20-F 的外国公司',()=>change({foreign:!s.foreign}))
    if (s.foreign) {
      /** @type {HTMLElement[]} */
      const items=[note('有些在美国挂牌的外国公司，按另一套规定交报告。本例看用 20-F 交年报的公司。'),
        action('find','找找这家公司有没有定期交 10-Q',()=>change({look:true})),switchForm]
      if (!s.look) return {items,result:'先看看这家公司有没有定期交三个月的报告。'}
      if (!s.other) {
        items.push(action('back','看看这家公司用什么表',()=>change({other:true}),true))
        return {items,result:'这里找不到定期交的 10-Q。要知道公司用哪一套表，先看它按哪种身份申报，注册地只是其中一项。'}
      }
      items.unshift(nightClocks({stamps:[
        {id:'year',label:'20-F 年报',date:'它的财年到 12 月 31 日结束',detail:'最晚在第二年 4 月底以前交'},
        {id:'local',label:'用 6-K 交其他需要公开的材料',date:'在当地或交易所等地方公开以后',detail:'要及时把材料交上去'}]}))
      return {items,formula:'财年结束后，最晚 4 个月内要交 20-F。',result:'这类公司没有固定的 10-Q。需要交 6-K 时，要及时提供。8-K 的四个工作日，不能用在这张表上。'}
    }
    const {period,event}=filings(s.group,s.year,s.period,s.news)
    const pick=id=>change(id==='period'?{period:s.period??0,selected:id}:{news:s.news??0,selected:id})
    const first=s.year?'财年结束':'季度结束'
    const stamps=nightClocks({selected:s.selected,onPick:pick,stamps:[
      {id:'period',label:'从'+first+'那天开始数',date:period?(s.year?'这一财年的最后一天':'第三季度的最后一天'):undefined,
        elapsed:period?.elapsed,remaining:period?.remaining,detail:period?period.form+' 最晚在 '+period.limit+' 个日历天内交':'点这里看看还剩多少天',
        progress:period?period.elapsed/period.limit:undefined},
      {id:'news',label:'从公布业绩那天开始数',date:event?'公司在星期一公布业绩':undefined,elapsed:event?event.elapsed+' 个工作日':undefined,
        remaining:event?event.remaining+' 个工作日':undefined,progress:event?event.elapsed/4:undefined,
        detail:event?'算 8-K 的期限，现在数到了'+event.now:'先点这里确认哪一天公布'}
    ]})
    const documents = {
      新闻稿:'这篇新闻稿只说这次业绩的重点。没找到公司欠多少钱。',
      '8-K':'这份 8-K 说公司刚公布了业绩。这份模拟文件也没有完整列出欠多少钱。',
      '10-Q':'这份 10-Q 管最近三个月。打开资产负债表，可以看到公司欠多少钱。',
      '10-K':'这份 10-K 管全年。它的资产负债表也列着公司欠多少钱。'
    }
    /** @type {HTMLElement[]} */
    const items=[switches('打开桌上的新闻稿或报告',Object.keys(documents),s.document,
      document=>change({document}),document=>'打开'+document)]
    if (s.document) items.push(note(documents[s.document]))
    items.push(stamps)
    if (s.selected==='period') {
      items.push(switches('看哪一段时间的报告？',[false,true],s.year,year=>change({year,period:0}),b=>b?'看全年的报告':'看第三季度的报告'),
        switches('按报告封面选公司的申报类别',[0,1,2],s.group,group=>change({group,period:0}),i=>filers[i].name),
        adjusters('看看交季度报告或年报的期限',action('pday','把日期往后拨一天',()=>change({period:Math.min(period.limit,period.elapsed+1)})),
          action('p38',s.year?'拨到通常最晚要交的那天':'把日期拨到第 38 天',()=>change({period:s.year?period.limit:38})),
          action('pstart','回到这一段时间刚结束那天',()=>change({period:0}))))
    } else if (s.selected==='news') {
      items.push(adjusters('看看 8-K 最晚哪一天要交',action('nday','跳到下一个工作日',()=>change({news:Math.min(4,s.news+1)})),
        action('nstart','回到公布业绩那天',()=>change({news:0})),
        action('nnone','试试不知道哪天公布',()=>change({news:null,selected:period?'period':''}))))
    }
    const help = el('div','night-filing-help')
    help.setAttribute('role','group')
    help.setAttribute('aria-label','查看其他申报规则')
    help.append(switchForm,more('这两种报告从哪一天开始数？','先看封面勾了哪一类公司，再算期限。年报和季报按日历上的天数算。最后一天遇到周末或美国法定假日，要查实际哪天截止。这里没有假日，也没有延长或免交的情况。8-K 用公布业绩这一项举例，其他事要查对应的规定。'))
    items.push(help)
    if (!s.selected) return {items,result:'这两种报告开始数的日子不一样。点其中一个，看它从哪天开始。'}
    if (s.selected==='news') return {items,formula:'公司在星期一公布业绩，从星期二开始数第一个工作日。',
      result:'这份 8-K 从公布这件事算起，通常在 4 个工作日内交，最晚到'+event.due+'。这个日期不能用来判断季报或年报交迟了没有。'}
    return {items,formula:filers[s.group].name+'是这家公司的报告封面上勾的那一类。'+period.form+' 从'+first+'后算。',
      result:period.form+' 通常最晚要在 '+period.limit+' 个日历天内交。现在还剩 '+period.remaining+' 天。'+(event?'8-K 还是从星期一公布消息的那天算。':'还不知道哪天公布消息，先不能算 8-K 的期限。')}
  },s=>s.period!=null&&s.news!=null||s.other)
}

function limits() {
  return more('能拿这三个数猜股价吗？','盘后那笔是单独给的模拟成交。Barinov 等人用 1977 至 2010 年美国公司的季度记录，看公告后第 2 到第 60 个交易日里，股票累计比同类股票多涨或多跌了多少。他们用过去的盈利当比较起点，没有用这里的分析师平均估计，也没扣个人买卖的费用。这项研究不能告诉你第一笔盘后会卖在什么价。')
}

/** @type {import('./story.js').Lab} */
function expectations(state,save) {
  const start={scene:1,picked:[],quote:false,draft:['','',''],sealed:null,line:0,market:false,noGuide:false,ticket:false,error:''}
  return experiment(state,save,start,nightsGaps[2],(s,change)=>{
    const choose=selectOne('换一组公布前的估计或盘后成交',[0,1,2,3],s.scene,scene=>change({scene,line:0,market:false,noGuide:false,ticket:false}),n=>scenes[n])
    /** @type {HTMLElement[]} */
    const items=[choose]
    if (!s.sealed) {
      const names=lines.map(line=>line.label).concat('昨天的收盘价')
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
        if (s.quote) items.push(note('昨天的收盘价说的是股票卖多少钱，放在价格里看。'))
        const judgment=s.quote?judged(false,'','昨天的收盘价是价格，不能拿来和这次的业绩数字比。','pick-3'):
          s.picked.length?judged(true,'这个数可以和这次公布的业绩比较。','', 'pick-'+s.picked.at(-1)):undefined
        return {items,judgment,result:s.quote?'还有 '+(3-s.picked.length)+' 个数没有选好。':'从下面选出三个数，每个都能和公司这次公布的业绩配上。你已经选了 '+s.picked.length+' 项。'}
      }
      const values=expected(s.scene)
      const drafts=s.draft.slice()
      const intro=note('先填你自己的估计。也可以逐行填大家在公布前估出的平均数。')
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
        const use=action('mean-'+i,'填大家估的 '+money(values[i]),()=>{
          drafts[i]=String(values[i])
          change({draft:drafts.slice(),error:''})
        })
        use.setAttribute('aria-label',label+'：填大家在公布前估出的平均数')
        const pair=row(i===1?signedEntry(node,input):node,use)
        pair.classList.add('night-forecast')
        items.push(pair)
      })
      items.push(action('seal','锁定你的估计，先打开收入',()=>{
        const checked=forecast(drafts)
        if (checked.error) change({error:checked.error,draft:drafts.slice()},'forecast-'+checked.index)
        else change({sealed:checked.values,draft:drafts.slice(),line:0,error:'',market:false})
      },true))
      return {items,judgment:s.error?undefined:judged(true,'你找齐了要比较的三个数。',''),result:s.error||'收入可以写 0，每股赚的钱也可以写负数。每个数最多两位小数。锁定以后，这份估计就不能改了。'}
    }
    const {line:i,market}=s
    const data=compareLine(s.scene,i,s.sealed,market,s.noGuide)
    items.push(nightCompare({...data,range:data.range?[data.range[0],data.range[1]]:null,
      actualLabel:i===2?'公司估计的范围取中间':'公司公布的实际数字',note:data.actual==null?'公司没估下季度的收入，这里的差还不能算。':undefined}),
      switches('想跟哪一份估计比？',[false,true],s.market,market=>change({market}),v=>v?'跟大家先前的估计比':'跟自己先前的估计比'))
    const nav=[]
    if (i>0) nav.push(action('prev','打开前一个数字',()=>change({line:i-1,ticket:false})))
    if (i<2) nav.push(action('next',i?'打开公司对下季收入的估计':'打开每股赚了多少钱',()=>change({line:i+1}),true))
    items.push(adjusters('换一个公布的数字来看',...nav))
    if (i===2) {
      const views=[action('guide',s.noGuide?'再看公司已经给了估计的情况':'试试公司没有估下季度的收入',
        ()=>change({noGuide:!s.noGuide,ticket:false}))]
      if (!s.noGuide) views.push(action('ticket',s.ticket?'收起这笔盘后成交':'打开这笔盘后成交',()=>change({ticket:!s.ticket}),true))
      items.push(adjusters('对照公司的估计和盘后成交',...views))
    }
    if (s.ticket) items.push(nightTicket(afterHours(s.scene)))
    items.push(limits(),action('revise','重新写一份估计再试',()=>change({...start,scene:s.scene,picked:[0,1,2]})))
    const formula='你锁定的估计是 '+money(s.sealed[i])+' '+data.unit+'。'+(data.range?'把公司估计的最高值和最低值相加，再除以 2，就得到中间的数。':'')
    if (data.actual==null) return {items,formula,result:'公司没有估下季度收入。这一行空着，不能当成公司估了 0。'}
    const delta=data.difference
    const result='和'+(market?'大家先前估的数':'你先前估的数')+'比，公布的数'+(delta?(delta>0?'高了 ':'低了 ')+money(Math.abs(delta))+' '+data.unit+'（'+signed(delta)+' '+data.unit+'）':'一样')+'。'
    const after=afterHours(s.scene)
    return {items,formula,result:result+(s.ticket?'盘后这笔成交比正常收盘价'+shift(after.difference)+' '+usd(Math.abs(after.difference))+'。这笔价格不能从前面的三个差额算出来。':'')}
  },s=>!!s.sealed,{locked:true})
}

/** @type {import('./story.js').Lab} */
function excerpt(state,save) {
  const start={line:0,unit:false,draft:'',checked:false,copy:false,basis:0,error:'',scope:false,edges:false,offline:false}
  return experiment(state,save,start,nightsGaps[3],(s,change)=>{
    const {quarterMillions,gaap,adjusted,year,released,ended,next,percent}=sourceRecord
    const item=sourceList('U6',3)[0]
    const location=s.line===0?'68,127':s.line===2?'Outlook':money([gaap,adjusted,year][s.basis])
    const url=s.offline?undefined:item.url+'#:~:text='+encodeURIComponent(location)
    const common={date:released,url,source:'打开英伟达的公告，核对这一行'}
    const quarter='第四财季，到 '+ended
    /** @type {HTMLElement[]} */
    const items=[]
    const paper=view=>{
      items.push(nightExcerpt({...common,...view}))
      if (s.offline) items.push(note('公告现在打不开也可以继续，图上已经抄出了公告里的数字。'))
      items.push(action('offline',s.offline?'恢复打开原公告的链接':'试试原公告打不开',()=>change({offline:!s.offline})))
    }
    if (s.line===0) {
      paper({locator:'Revenue',heading:'收入',value:whole(quarterMillions),period:quarter,basis:'这项收入按美国通用会计准则（GAAP）计算',
        unit:s.unit?'百万美元':'',note:'有人抄成了“68,127 十亿美元”。先看看表头写的是什么单位。'})
      items.push(action('showUnit',s.unit?'收起表上用的单位':'打开表头看单位',()=>change({unit:!s.unit})))
      if (!s.unit) return {items,result:'先看看英伟达这张表的这一栏，是用百万美元还是十亿美元。'}
      items.push(action('perShare','顺着这一列往下，找每股赚多少',()=>change({line:1}),true))
      const n=billions(quarterMillions)
      return {items,formula:'68,127 ÷ 1,000 ＝ '+money(n,3)+' 十亿美元。',result:'刚才把单位抄大了。换成十亿美元，保留一位小数，差不多是 '+money(n,1)+' 十亿美元。'}
    }
    if (s.line===1) {
      const amounts=[gaap,adjusted,year]
      const names=['这三个月，按统一会计规定算','这三个月，按公司调整后的算法算','全年，按统一会计规定算']
      paper({locator:'Diluted earnings per share',heading:'稀释每股收益',value:s.checked||s.copy?amounts[s.basis]:'还没有抄下来',
        unit:'美元',period:s.basis===2?'2026 财年全年':quarter,basis:names[s.basis],
        note:'写着 GAAP 的数按美国统一的会计规定算。“稀释每股收益”是假设有些工具也变成股票，再算每股赚多少钱。'})
      items.push(action('revenue','回去看收入那一行',()=>change({line:0})))
      if (!s.checked) {
        const {node,input}=numericInput('这三个月按 GAAP 算的每股收益','美元','gaap')
        input.dataset.focus='gaap'
        input.value=s.draft
        input.oninput=()=>{state.sample={...s,draft:input.value,error:''};save()}
        const check=()=>{
          const actual=inputNumber(input.value,0)
          if (actual===gaap) change.answer({checked:true,draft:input.value,error:''})
          else change.answer({draft:input.value,error:actual===adjusted?'你抄的是公司按自己的办法调整过的数。':actual===year?'你抄的是整年的数字。':'查第四财季按 GAAP 算的数，填到小数点后两位。'},'gaap')
        }
        input.onkeydown=e=>{if(e.key==='Enter') {e.preventDefault();check()}}
        items.push(row(node,action('check','看看这次抄的数对不对',check,true)),
          action('copy',s.copy?'收起本页抄出的数字':'看看本页抄出的公告数字',()=>change({copy:!s.copy})))
        const judgment=s.error && inputNumber(s.draft,0)!=null ? judged(false,'',s.error,'gaap') : undefined
        return {items,judgment,result:judgment?'先找最近三个月，再沿写着 GAAP 的那一行读。':s.error||'请抄最近三个月按 GAAP 算的数。可以查公告，也可以先看本页抄出的数字。'}
      }
      items.push(switches('换一列，或换一种算法比较',[0,1,2],s.basis,basis=>change({basis}),i=>names[i]),
        action('outlook','翻到 Outlook，看下一季的估计',()=>change({line:2}),true))
      return {items,judgment:s.basis===0?judged(true,'你把这三个月、用的单位和算法都对上了。',''):undefined,formula:'你抄的是最近三个月按 GAAP 算的稀释每股收益，'+usd(gaap)+'。',
        result:['可以换到另一列，看看抄出来的数为什么不同。','这个数是公司调整后算的，可能去掉了一些项目。','这个数也是按 GAAP 算的，不过它说的是一整年。'][s.basis]}
    }
    paper({locator:'Outlook',heading:'预计收入',period:s.scope?'2027 财年第一季':'下一季',basis:'公司预计',
      value:money(next,1),unit:'十亿美元',note:'这项估计没有计入来自中国的数据中心计算业务收入。'})
    items.push(action('eps','回去看每股赚了多少',()=>change({line:1})))
    if (!s.scope) {
      items.push(action('when','看看这句说的是哪个季度',()=>change({scope:true}),true))
      return {items,result:'先看这句估计说的是哪三个月。'}
    }
    if (!s.edges) {
      items.push(action('range','算出比估计高 2% 和低 2% 的两个数',()=>change({edges:true}),true))
      return {items,result:'这是 2027 财年第一季，公司说实际可能比这个估计高或低 2%。'}
    }
    const ends=outlook(next,percent)
    return {items,formula:'用 78 乘以 0.98，算出这个范围的最低值。用 78 乘以 1.02，算出最高值。',result:money(ends.low)+' 到 '+money(ends.high)+' 十亿美元。这只是公司的估计，收入还没有真的发生。'}
  },s=>s.checked)
}

const heldDisclosure='如果机构能决定买卖规定名单上的证券，并且在一年中至少有一个月，在该月最后一个交易日持有的这类证券合计值 1 亿美元或更多，通常要交 13F。它要在这一年结束和第二年前三个季度结束后的 45 天内分别交表。模拟里的机构一直达到条件。表只列规定范围内的持股，也没列每天的买卖。'
/** @type {import('./story.js').Lab} */
function dates(state,save) {
  const start={person:false,count:0,sold:null,covered:false,guess:null,day:0,award:false,mask:'',walk:0}
  return experiment(state,save,start,nightsGaps[4],(s,change)=>{
    /** @type {HTMLElement[]} */
    const items=[switches('打开一条消息，看看后面的表',[false,true],s.person,person=>change({person}),b=>b?'看看一位董事卖股票的 Form 4':'看看大机构持股的 13F')]
    if (!s.person) {
      const {record,filed,read}=filing13F
      const {filedAfter,readAfter,simulation}=ownership(s.sold)
      /** @type {Parameters<typeof nightCalendar>[0]['days']} */
      const dates=[{label:'表上记的是哪一天？',date:record,detail:'800 股',state:'record'},
        {label:'机构是哪天交表的？',date:filed,detail:'季度结束后 '+filedAfter+' 天',state:'filed'},
        {label:'你是哪天看到的？',date:read,detail:'季度结束后 '+readAfter+' 天',state:'read'}]
      if (s.count>0) items.push(nightCalendar({days:dates.slice(0,s.count)}))
      items.push(more('谁要交 13F？',heldDisclosure))
      if (s.count<3) {
        const labels=['翻开表上记录的日期','翻开机构交表的日期','翻开你看到这张表的日期']
        items.push(action('flip',labels[s.count],()=>change({count:s.count+1}),true))
        return {items,result:['先翻开消息后面的表，找它记录的是哪一天。','这个机构在季度最后一天有 800 股。接着看看它什么时候交了表。','从季度结束算起，过了 7 月的 31 天，再过 8 月的 14 天。一共 45 天，机构才交表。'][s.count]}
      }
      if (!s.covered) items.push(switches('季度结束以后，机构可能怎么做？',[true,false],s.sold,sold=>change({sold,covered:false,guess:null}),v=>v?'试试机构第二天把股票全卖了':'试试机构一直没有卖'))
      if (simulation==null) return {items,result:'你看到这张表时，离 6 月 30 日已经 48 天了。看看季度结束后，机构可能做了什么。'}
      if (!s.covered) {
        items.push(action('cover','盖住后来的交易，只看原先的表',()=>change({covered:true}),true))
        return {items,result:'照你刚才选的模拟走法，机构今天有 '+simulation+' 股。'}
      }
      items.push(switches('只看这份表，你能知道今天机构还有几股？',[0,800,-1],s.guess,n=>change.answer({guess:n}),n=>n<0?'看不出今天还有几股':whole(n)+' 股'),
        action('again','换一种机构后来可能做的事',()=>change({sold:null,covered:false,guess:null})))
      return {items,judgment:s.guess==null?undefined:judged(s.guess===-1,'你选对了。','这只是可能的情况，表上没有这么写。','只看这份表，你能知道今天机构还有几股？'+[0,800,-1].indexOf(s.guess)),formula:'不看后来的交易，只看这张表能知道机构还剩几股吗？',
        result:s.guess==null?'现在只看原来的表，后来的交易已经盖住了。':s.guess===-1?'表上只写着季度最后一天有 800 股，看不出今天还有多少。':'这张表没写季度结束以后机构干了什么。'}
    }
    const given=changeNotice(s.day,null,s.award)
    const last=given.days.at(-1)
    const trade=changeNotice(s.mask==='trade'?null:s.day,s.mask==='file'?null:s.day+last.offset,s.award)
    items.push(note('美国本土公司的董事用 Form 4 告诉监管部门，自己手里的股数变了。普通买卖通常要在卖出以后的第二个工作日结束前交。这个例子没有节假日，假设他在最后一天交表。'),
      switches('选董事是哪一天卖掉股票的',[0,3],s.day,day=>change({day,walk:0,mask:''}),day=>'看看'+week[day]+'卖掉的情况'))
    if (s.mask) {
      items.push(action('restore','恢复表上的日期',()=>change({mask:''})))
      return {items,result:(s.mask==='trade'?'还不知道是哪一天卖掉的。':'知道哪一天卖了，还不知道哪一天交表。')+'少了一个日期，就不能算卖出和交表隔了多久。'}
    }
    /** @type {Parameters<typeof nightCalendar>[0]['days'][number][]} */
    const days=[{label:week[s.day],detail:s.award?'公司给了董事股票':'董事卖掉了股票',state:'trade'}]
    for (const day of trade.days.slice(0,s.walk)) days.push({label:day.date,state:day.skip?'weekend':day.work===2?'deadline':'workday',
      detail:day.skip?'周末不算工作日':day.work===2?'第 2 个工作日':'第 1 个工作日'})
    items.push(nightCalendar({days}))
    if (s.walk<trade.days.length) {
      items.push(action('walk','往后翻一天',()=>change({walk:s.walk+1}),true))
      return {items,result:s.walk&&trade.days[s.walk-1].skip?'今天是周末，不算一个工作日。':'卖股票的当天不算，从第二天开始数。'}
    }
    items.push(row(action('grant',s.award?'改回董事卖掉 8 股':'试试公司给了董事 8 股',()=>change({award:!s.award})),
      action('trade','试试表上没写卖出的日期',()=>change({mask:'trade'})),action('file','试试表上没写交表的日期',()=>change({mask:'file'}))))
    const formula='董事原来有 30 股。'+(s.award?'公司给了他 8 股。':'他卖掉了 8 股。')+'现在他有 '+trade.shares+' 股。'
    return {items,formula,result:s.award?'股数涨了，是因为公司给了他股份。单凭这个，不能说他自己花钱买了。':
      '最晚要在'+trade.due+'交表。如果他那天才交，从卖出到交表隔了 '+trade.delay+' 个日历天，其中有 2 个工作日。'}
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
  less.setAttribute('aria-label','把'+label+'减少 1 股')
  plus.setAttribute('aria-label','把'+label+'增加 1 股')
  less.disabled=value<=min
  plus.disabled=value>=max
  const group=adjusters('调整：'+label,less,node,plus,action(name+'-accept','确认'+label,accept))
  group.classList.add('night-quantity')
  return group
}

/** @type {import('./story.js').Lab} */
function sleepOnIt(state,save) {
  const start={n:4,plan:0,ordered:0,locked:false,missed:false,open:null,error:''}
  return experiment(state,save,start,nightsGaps[5],(s,change)=>{
    const balance=overnight(s.n,s.ordered,!s.missed,50,s.open)
    /** @type {HTMLElement[]} */
    const items=[nightBalance({...balance,note:!s.locked?'先决定留多少股，再锁定。过了这一步，就能看开盘结果。':s.missed?'收盘前没卖掉，原来的股票都留过夜了。':'卖掉的股票换成了现金，开盘时现金不会跟着股价变。'})]
    if (!s.locked) {
      items.push(quantity('held','原来持有的股数',s.n,0,100,n=>n==null?change({error:'请用 0 到 100 的整数填股数。你原来选的股数还在。'},'held'):
        change({...start,n})))
      if (!s.n) return {items,result:s.error||'你选了 0 股，所以没有股票能卖，也没有股票会留过夜。'}
      const planLabel=['今天不卖，全留到明天','今天先卖一部分','今天把股票全卖掉']
      items.push(switches('睡觉前打算怎么做？',s.n>1?[0,1,2]:[0,2],s.plan,
        plan=>change({plan,error:'',ordered:plan===1?Math.floor(s.n/2):plan===2?s.n:0}),n=>planLabel[n]))
      if (s.plan===1) items.push(quantity('part','打算卖多少股',s.ordered,1,s.n-1,n=>n==null?
        change({error:'至少要卖 1 股，也要留 1 股。请填 1 到 '+(s.n-1)+' 股。你原来选的数量还在。'},'part'):change({ordered:n,error:''})))
      items.push(action('lock','锁定这次留多少股，去看开盘',()=>change({locked:true,error:''}),true))
      return {items,formula:'这次模拟按每股 50 美元卖，只买卖整股。不算税费、利息或分红。',result:s.error||
        (s.n===1?'手里只有 1 股，不能卖一部分。':'')+(s.ordered?'打算卖 '+s.ordered+' 股。如果这些都卖掉，':'你选择今天不卖，')+'留下 '+balance.shares+' 股过夜。'}
    }
    if (s.ordered) items.push(action('miss',s.missed?'回看收盘前全部卖掉的情况':'试试卖单在收盘前没卖掉',()=>change({missed:!s.missed})))
    items.push(switches('看看第二天两种开盘各会怎样',[42,56],s.open,open=>change({open}),p=>p===42?'打开跌到 42 美元的开盘':'打开涨到 56 美元的开盘'),
      action('return','从头做一轮，重新选过夜股数',()=>change(start)),limits())
    if (s.open==null) return {items,result:(s.ordered?'收盘前实际卖了 '+balance.sold+' 股':'你没有挂卖单')+'，留下 '+balance.shares+' 股过夜。打开一种开盘情况，看看一共还值多少。'}
    return {items,formula:usd(balance.cash)+' ＋ '+balance.shares+' 股 × '+usd(s.open)+' ＝ '+usd(balance.total)+'。',
      result:'你留了 '+balance.shares+' 股过夜。'+(balance.difference?'开盘时比昨晚决定时'+(balance.difference>0?'多了 ':'少了 ')+usd(Math.abs(balance.difference))+'（'+signed(balance.difference)+' 美元）':'和昨晚决定时值一样多')+'。这是这次模拟开盘时的结果。'}
  },s=>s.open!=null||s.n===0,{locked:true})
}

/** @type {Record<number,import('./story.js').Lab>} */
export const nightsLab={1:clocks,2:expectations,3:excerpt,4:dates,5:sleepOnIt}
