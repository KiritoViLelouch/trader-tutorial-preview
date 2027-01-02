import {plate} from './alert.js'
import {el} from './dom.js'
import {money,whole} from './numbers.js'
import {readAmount} from './tasks.js'
import {numericInput,signedEntry} from './widgets.js'
import {judged,action,experiment,row,switches,adjusters} from './experiment.js'
import {selectOne,more} from './chart-tools.js'
import {sourceList} from './references.js'
import {fundRoster,fundNotice,fundReceipt,fundContributions,fundPriceRuler,fundExposure,fundTracking} from './fund-visuals.js'
import {rosters,examples,screen,changeDates,methods,closingSlip,contributions,priceMove,pairedPriceMove,
  mixes,holdings,combinedAmount,exposure,annual,tracking} from './fund-math.js'
import {fundsGaps} from './funds.js'

const note=t=>el('p','note',t)
const usd=n=>money(n)+' 美元'
const signed=n=>money(n,2,true)
const pct=n=>signed(n)+'%'
const move=n=>!n?'和昨天一样':(n>0?'上涨 ':'下跌 ')+money(Math.abs(n))+'%'
const scenarioControls = group=>{
  group.classList.add('fund-scenario-controls')
  return group
}
const guide=()=>more('这三个指数怎么算涨跌？','标普 500 按公众能买卖的那些股票值多少钱来算。纳斯达克 100 也从公司值多少钱算起，但会调整占得太多的公司。道指按每股价格来算。这三个指数都不给每家一样的分量。这里用模拟数据演示算法。')

/** @type {import('./story.js').Lab} */
function membership(state,save) {
  const start={company:0,index:1,choice:null,notice:-1,answers:{}}
  return experiment(state,save,start,fundsGaps[1],(s,change)=>{
    const real=action('notice',s.notice<0?'打开道指换公司的真实公告':'回到模拟名单',()=>change({notice:s.notice<0?0:-1}))
    if (s.notice>=0) {
      const dates=['看到公告当天','看调整前的名单','看调整后的名单']
      const url=sourceList('U7',1).at(-1).url
      return {items:[fundNotice({...changeDates[s.notice],url}),
        switches('选择要看的日期',[0,1,2],s.notice,notice=>change({notice}),i=>dates[i]),real],
        formula:'道指在 2024 年 11 月 1 日发布公告，11 月 8 日开盘前调整名单。',
        result:['道指发了公告，名单还没换。','调整以前，名单上是英特尔。','调整以后，名单上是英伟达。'][s.notice]}
    }
    const company=examples[s.company]
    const current=rosters[s.index]
    const data=screen(company)
    const key=s.company+'/'+s.index
    const picked=s.answers[key]
    const reason=data?.reasons[s.index]
    const correct=reason?0:1
    const companyMenu=selectOne('选一家美国大公司来试',examples.map((_,i)=>i),s.company,n=>change({company:n}),i=>examples[i].name)
    const tabs=switches('选择要看的指数',[0,1,2],s.index,index=>change({index}),i=>rosters[i].name)
    /** @type {HTMLElement[]} */
    const items=[companyMenu,tabs,fundRoster({...current,company:'现在看 '+company.name,
      verdict:!data?'insufficient':picked==null?undefined:reason?'excluded':'check'})]
    if (!data) return {items:[...items,real],result:'还缺一项资料。请先查这家公司的'+(!company.industry?'行业':'上市的交易所')+'。'}
    items.push(switches('看这条条件会不会排除这家公司',[0,1],picked,i=>change.answer({answers:{...s.answers,[key]:i},choice:i}),
      i=>i?'这条条件不排除它':'这条条件排除它'),real)
    const matched=rosters.filter((_,i)=>s.answers[s.company+'/'+i]===(data.reasons[i]?0:1)).length
    const sum=matched===3?'有 '+data.remaining+' 个指数没有用这些条件排除它。要知道收没收，还得查当天的名单。':'你已经判断对了 '+matched+' 个指数。再选一个来看。'
    if (matched===3) items.push(guide())
    if (picked==null) return {items,result:'先看'+current.name+'的条件，看看这条条件会不会把它排除。'}
    const outcome=reason?current.name+(/\d$/.test(current.name)?' ':'')+'的条件排除了这家公司。'+reason:'这条条件没有排除这家公司。要知道收没收，还得查当天的名单。'
    const judgment=judged(picked===correct,'你判断对了。','这次选反了。','看这条条件会不会排除这家公司'+picked)
    return {items,judgment,result:outcome+(picked===correct?sum:'再读一遍条件，然后重新选。')}
  },s=>s.notice>=0||s.choice!=null)
}

const details=[
  '开始时每家算一票，叫等权。股价涨跌后，每家占的钱会变。前面三个指数都不默认用等权。',
  '把昨天的股价乘以算进去的股数，就能知道这些股票值多少钱。标普 500 按公众能买卖的股票来算。纳斯达克 100 还会调低占得太多的公司。',
  '道指用昨天每股多少钱来分。两家涨跌幅一样时，股价高的那家影响更大。'
]

/** @type {import('./story.js').Lab} */
function weightLab(state,save) {
  const start={method:null,pick:0,joined:false,previous:null,reversed:false,problem:0,opening:false}
  /** @type {HTMLElement|undefined} */
  let ticket
  return experiment(state,save,start,fundsGaps[2],(s,change)=>{
    const slip=closingSlip(s.reversed,s.problem===1,s.problem===2,s.opening)
    const list=contributions(slip,s.method??0)
    ticket=fundReceipt({rows:slip},ticket)
    const preset=action('preset',s.opening?'换回三家公司的模拟收盘单':'看引子里两家公司的收盘单',
      ()=>change({opening:!s.opening,pick:0,joined:false,previous:null,reversed:false,problem:0}))
    /** @type {HTMLElement[]} */
    const items=[ticket]
    const manageSlip=(...buttons)=>scenarioControls(adjusters('选择或修改模拟收盘单',preset,...buttons))
    const method=s.method
    if (method==null) return {items:[...items,manageSlip(),action('equal','一家算一票',()=>change({method:0}),true)],
      formula:'涨跌幅＝（今价 ÷ 昨价 − 1）× 100%。',result:'今天没换公司、分钱或改股数。先试试一家算一票。'}
    if (!list) return {items:[...items,manageSlip(action('restore','把原来的收盘单放回来',()=>change({problem:0}),true))],
      result:s.problem===1?'有一家公司没写昨天的价格，还不能算。请放回原来的收盘单。':'算进去的股票一股也没有，总市值是零，还不能算。请放回原来的收盘单。'}
    const previous=s.joined?list.total:s.previous
    const select=next=>{if (next!==method) change({method:next,joined:false,previous})}
    const menu=selectOne('选择每家算多重',[0,1,2],method,select,i=>methods[i])
    const current=list.rows[s.pick]
    const slice=slip[s.pick]
    const numerator=method===0?'1 份':method===1?slice.prior+' 美元 × '+slice.shares+' 股':'每股 '+slice.prior+' 美元'
    const rows=list.rows.map(r=>({...r,detail:r.id+' · '+money(r.weight)+'% ×（'+pct(r.rate)+'）'}))
    const chart=fundContributions({method:methods[method],rows,basis:numerator,selected:s.joined?undefined:s.pick,onPick:pick=>change({pick,joined:false,previous}),
      joined:s.joined,total:s.joined?list.total:null,previous:s.previous,limit:7})
    const controls=row(menu,action('join',s.joined?'分开看每家公司':'加起来看总涨跌',()=>change({joined:!s.joined,previous}),true))
    controls.classList.add('fund-controls')
    const flip=action('flip',s.reversed?'换回原来的收盘单':'让涨的跌、让跌的涨',()=>change({reversed:!s.reversed,joined:false,previous:null}))
    const changes=[flip]
    if (method===1 && s.joined) changes.push(
      action('missing','去掉一家昨天的价格',()=>change({problem:1})),
      action('empty','把算进去的股数都设为零',()=>change({problem:2})))
    items.push(controls,chart,manageSlip(...changes),more('真实指数也这样算吗？',details[method]+' 这张图只用模拟数据。'))
    if (!s.joined) return {items,formula:current.id+'的权重为 '+current.numerator+' ÷ '+current.denominator+' ＝ '+money(current.weight)+'%。',
      result:'拿这家的涨跌幅乘它占的份量。它让总涨跌幅变了 '+signed(current.amount)+' 个百分点。这就是这家公司带来的变化。'}
    const who=list.heaviest.length===list.rows.length?'每家一样重。涨的和跌的正好抵消。':
      list.heaviest[0].id+'占得最重，让总涨跌幅变了 '+signed(list.heaviest[0].amount)+' 个百分点。'
    return {items,formula:'把每家公司带来的变化加起来，最后再取整。',result:who+'按这个算法，指数'+move(list.total)+'。',movement:list.total}
  },s=>s.joined)
}

/** @type {import('./story.js').Lab} */
function priceLab(state,save) {
  const start={which:0,dollar:false,step:1,previous:null,paired:null}
  return experiment(state,save,start,fundsGaps[3],(s,change)=>{
    const pair=scenarioControls(switches('选择哪一种股价变化',[null,false,true],s.paired??null,paired=>change({paired}),
      mode=>mode==null?'只改一家股价':mode?'两家各涨 1 美元':'两家各涨 5%'))
    if (s.paired!=null) {
      const data=pairedPriceMove(s.paired)
      const result='原来每股 600 美元的那家，每股多了 '+usd(data.highDelta)+'。原来每股 60 美元的那家，每股多了 '+usd(data.lowDelta)+'。'+
        (s.paired?'两家给指数带来的变化一样大。':'每股 600 美元的那家给指数带来的变化更大。')
      return {items:[pair,fundPriceRuler({...data,min:620,max:700})],
        formula:'指数涨跌幅＝（'+usd(data.highDelta)+' ＋ '+usd(data.lowDelta)+'）÷ '+usd(data.start)+' × 100%。',
        result,movement:data.percent}
    }
    const data=priceMove(s.which,s.dollar,s.step)
    const swap=patch=>change({...patch,previous:data.end})
    const direction=s.step===1?'上涨 ':s.step===-1?'下跌 ':'改动 '
    const n=s.dollar?1:10
    const unit=s.dollar?' 美元':'%'
    const less=action('less','把涨跌调低一格',()=>swap({step:s.step-1}))
    const plus=action('more','把涨跌调高一格',()=>swap({step:s.step+1}))
    less.disabled=s.step<=-1
    plus.disabled=s.step>=1
    const items=[pair,fundPriceRuler({...data,min:64,max:76,previous:s.previous,label:'把两家的每股价格加起来'}),
      switches('只改一家公司时，选哪一家？',[0,1],s.which,which=>swap({which}),i=>i?'只改每股 10 美元的那家':'只改每股 60 美元的那家'),
      switches('选择按百分比还是按美元改',[false,true],s.dollar,dollar=>swap({dollar}),d=>direction+(d?'1 美元':'10%')),
      adjusters('调整一家公司的股价涨跌',less,note(money(s.step*n,0,true)+unit),plus),
      more('为什么要除以 70 美元？','两家公司昨天的股价加起来是 70 美元。指数用一个数把这笔钱换成点数，叫除数。今天除数没变，算涨跌幅时就可以约掉。名单换了公司时，除数可能变动。')]
    if (!data.delta) return {items,formula:'昨天每股价格加起来是 70 美元，今天也是 70 美元。',
      result:'两家的股价都没动。按价格加权，指数和昨天一样。'}
    return {items,formula:'先算两家股价合起来变了多少：'+signed(data.delta)+' 美元。再除以昨天合起来的 70 美元，乘以 100%。',
      result:(s.which?'3':'1')+' 号每股变 '+signed(data.delta)+' 美元，另一家的股价没动。按价格加权，指数'+move(data.percent)+'。',movement:data.percent}
  })
}

/** @type {import('./story.js').Lab} */
function overlapLab(state,save) {
  const start={mix:2,list:0,extracted:false,direction:0,scope:0,opening:false}
  return experiment(state,save,start,fundsGaps[4],(s,change)=>{
    const example=action('example',s.opening?'换回 250 美元的模拟账户':'看引子的 1,500 美元账户',
      ()=>change({opening:!s.opening,direction:0}))
    const chooseView=(...buttons)=>scenarioControls(adjusters('换一个账户或查看基金名单',example,...buttons))
    if (s.opening) {
      const combined=combinedAmount(500,1000,20)
      const impact=combined*8*s.direction/100
      const chart=fundExposure({direct:500,fund:1000,total:1500,inside:combined-500,combined,
        percent:combined*100/1500,extracted:s.extracted,impact:s.direction?impact:null,
        holdings:[{id:'溪石芯片',weight:20,selected:true},{id:'其他公司',weight:80}],
        onPick:()=>change({extracted:!s.extracted,direction:0})})
      return {items:s.extracted?[chart,action('fall','让溪石芯片跌 8%',()=>change({direction:-1})),chooseView()]:[chart,chooseView()],
        formula:s.extracted?'500 美元 ＋ 1,000 美元 × 20% ＝ '+usd(combined)+'。':undefined,
        result:!s.extracted?'点溪石芯片，看看买基金的钱里有多少投在这家公司。':
          s.direction?'溪石芯片跌了 8%，单独买的股票和基金里的那份合起来少了 '+usd(-impact)+'。':
            '两笔加起来，有 '+usd(combined)+' 投在溪石芯片身上。',movement:impact}
    }
    const back=action('back','回到单独买的股票和基金',()=>change({scope:0}))
    const list=switches('改溪石芯片在基金里占多少',[0,1],s.list,list=>change({list}),i=>i?'让溪石芯片占一半':'让溪石芯片占四分之一')
    if (s.scope===2) {
      return {items:[fundExposure({direct:50,fund:200,total:250,note:'这份名单只列出前几家公司，里面没看到溪石芯片。'}),back],
        result:'还不知道基金里买了多少溪石芯片。只看前几家，不能确定基金有没有买。'}
    }
    if (s.scope===1) {
      const weight=holdings[s.list][0]
      const amount=combinedAmount(0,200,weight)
      return {items:[fundExposure({fund:200,direct:0,total:200,inside:amount,combined:amount,extracted:true,
        holdings:[{id:'溪石芯片',weight}],note:'这里只看买基金的那 200 美元。'}),list,back],
        formula:'200 美元 × '+weight+'%。',result:'这只基金买的溪石芯片价值 '+usd(amount)+'。账户里的两笔钱没有改动。'}
    }
    const data=exposure(s.mix,s.list,s.direction)
    const extracted=!data.fund||s.extracted
    const positions=holdings[s.list].map((weight,i)=>({id:i===0?'溪石芯片':'公司 '+(i+1),weight}))
    const chart=fundExposure({...data,holdings:data.fund?positions:[],extracted,
      onPick:()=>change({extracted:!s.extracted,direction:0}),impact:s.direction?data.impact:null})
    /** @type {HTMLElement[]} */
    const items=[chart]
    if (!extracted) return {items:[...items,chooseView()],result:'这次用另一组模拟数字，两笔钱加起来是 250 美元。点溪石芯片，看看基金里有多少也投在它身上。'}
    items.push(selectOne('选择把这 250 美元投在哪里',[0,1,2],s.mix,mix=>change({mix,extracted:true}),i=>mixes[i]))
    if (data.fund) items.push(list)
    items.push(switches('只改溪石芯片的股价',[-1,0,1],s.direction,direction=>change({direction}),v=>v<0?'让溪石芯片跌 8%':v?'让溪石芯片涨 8%':'股价不变'))
    const scope=s.mix===2?[action('basket','只看买基金的 200 美元',()=>change({scope:1})),
      action('hidden','看只列出前几家的名单',()=>change({scope:2}))]:[]
    items.push(chooseView(...scope))
    const shift=s.direction?'溪石芯片'+(s.direction<0?'跌':'涨')+' 8%，你的账户跟着变了 '+signed(data.impact)+' 美元。':'其余公司的股价都不变。'
    return {items,formula:data.fund?usd(data.direct)+' ＋ '+usd(data.fund)+' × '+data.weight+'% ＝ '+usd(data.combined)+'。':'这次所有钱都单独买了溪石芯片。',
      result:'溪石芯片合起来占账户 '+money(data.percent)+'%。'+shift,movement:data.impact}
  },s=>s.extracted)
}

const comparisonChecks=['比的是同一年，钱都用美元算。','基金和指数都把分到的钱继续投进去。','基金的涨跌幅已经扣了费用。']
const invalid=[
  '年份、币种和算法都一致的年报','换成只有买卖价格的文件','换成不同年份的年报','换成用另一种钱算的年报','换成分到的钱没有再投进去的年报'
]
const whyStop=[
  '','这份资料只有买卖价格，没写基金这一年涨了多少。','基金和指数写的不是同一年。','基金和指数用的币种不同，要换成同一种钱再比。','一边把分到的钱继续投进去，另一边没有。'
]

function activeFile() {
  const box=el('div','fund-study')
  const {url}=sourceList('U7',5).at(-1)
  const source=el('a','text-link','打开 SPIVA 美国 2025 年末报告的表 1a、表 2 和费用说明')
  source.href=url
  source.target='_blank'
  source.rel='noopener noreferrer'
  box.append(note('这是真实资料。2011 至 2025 年的 15 年里，最初有 1,082 只美国基金自己挑大公司股票。约九成的回报低于标普 500。这些基金和刚才跟着指数走的基金是两类。'),
    note('后来消失或合并的基金也算在里面。结果扣了基金运作费，没有扣买基金时的销售费。这是指数公司做的比较。它用了指数当参照，指数本身没有买基金的成本。这份结果只说明这段时间里这类基金的表现。'),source)
  return box
}

/** @type {import('./story.js').Lab} */
function compareLab(state,save) {
  const start={year:0,which:0,guess:null,step:0,problem:0,drafts:{},checked:{},error:'',other:false,study:false,opening:false}
  return experiment(state,save,start,fundsGaps[5],(s,change)=>{
    const examples=scenarioControls(switches('选择要比较的两只基金',[false,true],s.opening??false,
      opening=>change({opening,other:false}),opening=>opening?'看引子的甲、乙两只基金':'看原来的模拟年报'))
    if (s.opening) {
      const other=action('compare-other',s.other?'收起费用以外的原因':'看费用以外还有什么影响',
        ()=>change({other:!s.other}))
      return {items:[examples,fundTracking({index:6,fund:5.9,second:5.7}),other],
        formula:'用基金的涨跌幅减去指数的涨跌幅。甲：5.9% − 6%。乙：5.7% − 6%。',
        result:s.other?'基金买卖股票也会花钱，手里留的现金也会影响回报。甲每年收 0.03%，乙每年收 0.20%。':
          '甲比指数少 '+money(Math.abs(tracking(6,5.9)))+' 个百分点。乙比指数少 '+money(Math.abs(tracking(6,5.7)))+' 个百分点。'}
    }
    const year=s.year
    const data=annual(year,s.which)
    const key=year+'/'+s.which
    const study=action('study',s.study?'回到两只跟指数走的基金':'看看由基金经理挑股的真实记录',()=>change({study:!s.study}))
    if (s.study) return {items:[activeFile(),study],result:'这份报告看的是基金经理自己挑股的基金。前面的两只模拟基金跟着指数走，要用前面的数字来比。'}
    const reset={error:'',other:false,problem:0}
    const costs=note('这是另外一组模拟数字。两只基金这一年平均各管了 '+whole(data.assets)+' 美元。第一只花了 20 美元，第二只花了 40 美元。分别除以平均管的钱，年费率是 0.20% 和 0.40%。')
    const pick=switches('只看收费，你猜哪只的涨跌幅更接近指数？',[0,1],s.guess,guess=>change({guess,which:guess}),
      i=>i?'第二只每年收 0.40%':'第一只每年收 0.20%')
    if (s.guess==null) return {items:[examples,costs,pick],result:'先只看两只基金各收多少钱，选出你猜会更接近指数的那只。'}
    const steps=comparisonChecks.slice(0,s.step)
    if (s.step<3) {
      const cues=[
        '先看年报是不是同一年，钱是不是都用美元算。',
        '看两只基金是不是跟着同一个指数，以及三边有没有把分到的钱都继续投进去。',
        '基金的钱减去欠的钱，再分到每一份，就是每份净值。这里看的是每份净值涨跌了多少，费用已经扣过了。'
      ]
      const ask=['确认年份和币种相同','确认跟的是同一指数，分到的钱都继续投','确认用的是扣费后的涨跌幅']
      return {items:[costs,pick,fundTracking({checks:steps,costRate:data.costRate}),action('match',ask[s.step],()=>change({step:s.step+1}),true)],
        result:cues[s.step]}
    }
    const faults=selectOne('选择要拿来比较的资料',[0,1,2,3,4],s.problem,problem=>change({...reset,problem}),i=>invalid[i])
    if (s.problem) return {items:[faults,fundTracking({missing:whyStop[s.problem]}),
      action('fix','放回数据能直接比较的年报',()=>change(reset))],result:'这次先不算。'+whyStop[s.problem]+'请先换回能放在一起比较的年报。'}
    const pass=!!s.checked[key]
    const done=s.checked[year+'/0']&&s.checked[year+'/1']
    const which=switches('选择要算哪只基金',[0,1],s.which,which=>change({...reset,which}),i=>i?'第二只':'第一只')
    const chart=fundTracking({index:data.index,fund:data.fund,difference:pass?data.difference:null,costRate:data.costRate,checks:steps})
    /** @type {HTMLElement[]} */
    const items=[note('你一开始猜的是第'+(s.guess?'二':'一')+'只。'+(year?'另一年':'第一年')+' 。这只基金全年花了 '+data.expense+' 美元。'),which,chart]
    const rule='用基金扣过费的涨跌幅减去指数涨跌幅，结果用百分点表示。这叫跟踪差异。'
    if (!pass) {
      const {node,input}=numericInput('填基金比指数多或少了多少','个百分点','spread')
      input.dataset.focus='spread'
      input.value=s.drafts[key]??''
      const draft=()=>({...s.drafts,[key]:input.value})
      input.oninput=()=>{state.sample={...s,drafts:draft(),error:''};save()}
      const check=()=>{
        const answer=readAmount(input.value)
        if (answer===data.difference) change.answer({drafts:draft(),checked:{...s.checked,[key]:true},error:''})
        else change.answer({drafts:draft(),error:!Number.isFinite(answer)?'还没读到数字，请在空格里填一个。':answer*data.difference<0?
          '减的顺序反了。请先写基金的涨跌幅，再减去指数的涨跌幅。':'这个数不对。看看线上两个标记。基金的涨跌幅里已经扣过费用，请直接用它。'},'spread')
      }
      input.onkeydown=e=>{if (e.key==='Enter') {e.preventDefault();check()}}
      items.push(row(signedEntry(node,input),action('check','检查填的差了多少',check,true)),faults)
      const answer=readAmount(s.drafts[key]??'')
      const judgment=s.error && Number.isFinite(answer) ?
        judged(false,'',answer*data.difference<0?'减的顺序反了。':'这个数还没算对。','spread') : undefined
      return {items,judgment,formula:rule,result:s.error?.replace(/^减的顺序反了。/,'')||'在这条线上看看基金比指数多还是少。少了就填负数，答案保留两位小数。'}
    }
    items.push(row(action('other',s.other?'收起费用以外的原因':'看费用以外还有什么影响',()=>change({other:!s.other})),
      action('year',year?'回到第一年的比较':'看指数下跌的一年',()=>change({...reset,year:1-year}))),faults,study)
    if (s.other) {
      items.push(more('这份资料能说明什么？','Fidelity 自己也经营基金。它的资料解释了费用和手里留现金为什么会影响回报。要说某只基金为什么和指数走得不一样，还得看那只基金的报告。'))
      const why=data.cash==null?'这一年没有更多资料，所以还不知道两者为什么差开。':data.cash===0?'这只模拟基金的资料只列出费用这一项。':
        '这只基金留了一些现金，回报因此少了 0.80 个百分点。加上费用，一共少了 1.00 个百分点。'
      return {items,formula:'年费率＝'+data.expense+' ÷ 10,000 × 100% ＝ '+money(data.costRate)+'%。',result:why}
    }
    const nearer=Math.abs(annual(year,0).difference)<Math.abs(annual(year,1).difference)?0:1
    const compare=done?(nearer?'第二只':'第一只')+'和指数差得更少。':'再算算另一只基金和指数差多少。'
    if (done) {
      const prediction=note(s.guess===nearer?'结果和你一开始猜的一样。':'结果和你一开始猜的不一样。')
      prediction.classList.add('answer-mark')
      plate(prediction,s.guess===nearer)
      items.push(prediction)
    }
    return {items,judgment:judged(true,'你算对了。',''),formula:pct(data.fund)+' −（'+pct(data.index)+'）＝ '+signed(data.difference)+' 个百分点。',
      result:'基金比指数'+(data.difference>0?'多':'少')+' '+money(Math.abs(data.difference))+' 个百分点。年初放 100 美元，两边到了年底相差 '+usd(Math.abs(data.difference))+'。'+compare}
  },s=>Object.keys(s.checked).length>0||s.opening&&s.other)
}

/** @type {Record<number,import('./story.js').Lab>} */
export const fundsLab={1:membership,2:weightLab,3:priceLab,4:overlapLab,5:compareLab}
