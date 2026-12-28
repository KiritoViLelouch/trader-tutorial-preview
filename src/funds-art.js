import {plate} from './alert.js'
import {el} from './dom.js'
import {money,whole} from './numbers.js'
import {readAmount} from './tasks.js'
import {numericInput,signedEntry} from './widgets.js'
import {judged,action,experiment,row,switches,adjusters} from './experiment.js'
import {selectOne,more} from './chart-tools.js'
import {sourceList} from './references.js'
import {fundRoster,fundNotice,fundReceipt,fundContributions,fundPriceRuler,fundExposure,fundTracking} from './fund-visuals.js'
import {rosters,examples,screen,changeDates,methods,closingSlip,contributions,priceMove,
  mixes,holdings,combinedAmount,exposure,annual} from './fund-math.js'
import {fundsGaps} from './funds.js'

const note=t=>el('p','note',t)
const usd=n=>money(n)+' 美元'
const signed=n=>money(n,2,true)
const pct=n=>signed(n)+'%'
const move=n=>!n?'和昨天一样':(n>0?'上涨 ':'下跌 ')+money(Math.abs(n))+'%'
const guide=()=>more('三份标准版怎样分？','标普 500 按公众可交易部分调整后的市值算。纳斯达克 100 从市值出发再调整大权重。道指按每股价格算。这三份标准版都不默认等权。这里只比算法，不算官方点位。')

/** @type {import('./story.js').Lab} */
function membership(state,save) {
  const start={company:0,index:1,choice:null,notice:-1,answers:{}}
  return experiment(state,save,start,fundsGaps[1],(s,change)=>{
    const real=action('notice',s.notice<0?'收起模拟，看真实换人通知':'回到模拟便签',()=>change({notice:s.notice<0?0:-1}))
    if (s.notice>=0) {
      const dates=['公告日','换入前','换入后']
      const url=sourceList('U7',1).at(-1).url
      return {items:[fundNotice({...changeDates[s.notice],url}),
        switches('真实记录 · 道指的一席',[0,1,2],s.notice,notice=>change({notice}),i=>dates[i]),real],
        formula:'2024 年 11 月 1 日宣布，11 月 8 日开盘前生效。',
        result:['公告出来了，这一席还没换。','调整生效以前，这一席是英特尔。','调整生效以后，这一席是英伟达。'][s.notice]}
    }
    const company=examples[s.company]
    const current=rosters[s.index]
    const data=screen(company)
    const key=s.company+'/'+s.index
    const picked=s.answers[key]
    const reason=data?.reasons[s.index]
    const correct=reason?0:1
    const companyMenu=selectOne('换一家美国大公司',[0,1,2,3,4],s.company,n=>change({company:n}),i=>examples[i].name)
    const tabs=switches('翻页眉',[0,1,2],s.index,index=>change({index}),i=>rosters[i].name)
    /** @type {HTMLElement[]} */
    const items=[companyMenu,tabs,fundRoster({...current,company:'美国大公司 · '+company.name,
      verdict:!data?'insufficient':picked==null?undefined:reason?'excluded':'check'})]
    if (!data) return {items:[...items,real],result:'资料不足。还要查'+(!company.industry?'行业':'上市地')+'，不能据此写进入选名单。'}
    items.push(switches('只按这条范围判断',[0,1],picked,i=>change.answer({answers:{...s.answers,[key]:i},choice:i}),
      i=>i?'还要查正式名单':'被这条排除'),real)
    const matched=rosters.filter((_,i)=>s.answers[s.company+'/'+i]===(data.reasons[i]?0:1)).length
    const sum=matched===3?'还有 '+data.remaining+' 份要查当天名单。':'已对上 '+matched+' 份。再翻一份页眉。'
    if (matched===3) items.push(guide())
    if (picked==null) return {items,result:'先看'+current.name+'的范围。只判断这条条件能否排除它。'}
    const outcome=reason?current.name+(/\d$/.test(current.name)?' ':'')+'排除了它。'+reason:'没有被这条排除，还不能说已入选。'
    const judgment=judged(picked===correct,'对。','再看条件。','只按这条范围判断'+picked)
    return {items,judgment,result:outcome+(picked===correct?sum:'请再选一次。')}
  },s=>s.notice>=0||s.choice!=null)
}

const details=[
  '开头每家各放一份，叫等权。涨跌以后，占比会变。三份标准版都不默认等权。',
  '计入的市值＝昨价 × 计入股数。标普 500 按公众可交易部分调整。纳斯达克 100 还调整大权重，不能照搬这行。',
  '只用昨价，不乘股数。道指这样分，同样涨跌幅下高价股影响大。'
]

/** @type {import('./story.js').Lab} */
function weightLab(state,save) {
  const start={method:null,pick:0,joined:false,previous:null,reversed:false,problem:0}
  /** @type {HTMLElement|undefined} */
  let ticket
  return experiment(state,save,start,fundsGaps[2],(s,change)=>{
    const slip=closingSlip(s.reversed,s.problem===1,s.problem===2)
    const list=contributions(slip,s.method??0)
    ticket=fundReceipt({rows:slip},ticket)
    /** @type {HTMLElement[]} */
    const items=[ticket]
    const method=s.method
    if (method==null) return {items:[ticket,action('equal','每家一样多',()=>change({method:0}),true)],
      formula:'涨跌幅＝（今价 ÷ 昨价 − 1）× 100%。',result:'普通一天，没有换股、分配或股数调整。先给三家一样的份量。'}
    if (!list) return {items:[ticket,action('restore','补回数据',()=>change({problem:0}),true)],
      result:s.problem===1?'缺了昨价，先补数据。不能把缺数的公司当成没动。':'计入市值合计为零，不能拿它作分母。先补数据。'}
    const previous=s.joined?list.total:s.previous
    const select=next=>{if (next!==method) change({method:next,joined:false,previous})}
    const menu=selectOne('分份量的办法',[0,1,2],method,select,i=>methods[i])
    const current=list.rows[s.pick]
    const slice=slip[s.pick]
    const numerator=method===0?'1 份':method===1?slice.prior+' 美元 × '+slice.shares+' 股':'每股 '+slice.prior+' 美元'
    const rows=list.rows.map(r=>({...r,detail:r.id+' · '+money(r.weight)+'% ×（'+pct(r.rate)+'）'}))
    const chart=fundContributions({method:methods[method],rows,selected:s.joined?undefined:s.pick,onPick:pick=>change({pick,joined:false,previous}),
      joined:s.joined,total:s.joined?list.total:null,previous:s.previous,limit:7})
    const controls=row(menu,action('join',s.joined?'分开看':'合起来',()=>change({joined:!s.joined,previous}),true))
    controls.classList.add('fund-controls')
    const changeSlip=row(action('flip',s.reversed?'换回原回单':'涨跌对调',()=>change({reversed:!s.reversed,joined:false,previous:null})))
    if (method===1 && s.joined) changeSlip.append(adjusters('改成哪种缺数据的回单',
      action('missing','缺一项昨价',()=>change({problem:1})),
      action('empty','计入股数全为零',()=>change({problem:2}))))
    items.push(controls,chart,changeSlip,more('和真的指数一样吗？',details[method]+' 课堂不算官方点位。'))
    if (!s.joined) return {items,formula:current.id+'的分子取 '+numerator+'。占 '+current.numerator+' ÷ '+current.denominator+' ＝ '+money(current.weight)+'%。',
      result:'把份量乘这家的涨跌幅。它给合计带来 '+signed(current.amount)+' 个百分点，这段叫贡献。'}
    const who=list.heaviest.length===3?'三家并列。1 号和 3 号正好抵消。':
      list.heaviest[0].id+'最重，贡献 '+signed(list.heaviest[0].amount)+' 个百分点。'
    return {items,formula:'三段贡献相加，中间不取整。',result:who+'整组'+move(list.total)+'。',movement:list.total}
  },s=>s.joined)
}

/** @type {import('./story.js').Lab} */
function priceLab(state,save) {
  const start={which:0,dollar:false,step:1,previous:null}
  return experiment(state,save,start,fundsGaps[3],(s,change)=>{
    const data=priceMove(s.which,s.dollar,s.step)
    const swap=patch=>change({...patch,previous:data.end})
    const direction=s.step===1?'同涨 ':s.step===-1?'同跌 ':'同改 '
    const n=s.dollar?1:10
    const unit=s.dollar?' 美元':'%'
    const less=action('less','减一档',()=>swap({step:s.step-1}))
    const plus=action('more','加一档',()=>swap({step:s.step+1}))
    less.disabled=s.step<=-1
    plus.disabled=s.step>=1
    const items=[fundPriceRuler({...data,min:64,max:76,previous:s.previous,label:'两股价格合计'}),
      switches('只动一家',[0,1],s.which,which=>swap({which}),i=>i?'只动 10 那股':'只动 60 那股'),
      switches('同样改多少',[false,true],s.dollar,dollar=>swap({dollar}),d=>direction+(d?'1 美元':'10%')),
      row(less,note(money(s.step*n,0,true)+unit),plus),
      more('为什么一直除以 70？','两股昨价合计 70 美元。算指数点数用的换算数叫除数。今天它不变，算涨跌幅时约掉了。换成分可能调整除数，不能这样跨日算。')]
    if (!data.delta) return {items,formula:'两股昨价合计 70 美元，今天仍是 70 美元。',
      result:'两家的股价都没动。按价格加权，指数和昨天一样。'}
    return {items,formula:'合计变化 '+signed(data.delta)+' 美元 ÷ 70 美元 × 100%。',
      result:(s.which?'3':'1')+' 号每股变 '+signed(data.delta)+' 美元，另一家没动。按价格加权，'+move(data.percent)+'。',movement:data.percent}
  })
}

/** @type {import('./story.js').Lab} */
function overlapLab(state,save) {
  const start={mix:2,list:0,extracted:false,direction:0,scope:0}
  return experiment(state,save,start,fundsGaps[4],(s,change)=>{
    const back=action('back','回到两张持仓单',()=>change({scope:0}))
    const list=switches('基金里 1 号的份量',[0,1],s.list,list=>change({list}),i=>i?'改成一半':'四分之一')
    if (s.scope===2) {
      return {items:[fundExposure({direct:50,fund:200,total:250,note:'只披露前几名，没看见 1 号。'}),back],
        result:'暂不能确定。没看见不等于没有，也不能把剩余份量平均分。'}
    }
    if (s.scope===1) {
      const weight=holdings[s.list][0]
      const amount=combinedAmount(0,200,weight)
      return {items:[fundExposure({fund:200,direct:0,total:200,inside:amount,combined:amount,extracted:true,
        holdings:[{id:'1 号',weight}],note:'这里只看这篮 200 美元，不带直接持股。'}),list,back],
        formula:'200 美元 × '+weight+'%。',result:'这只基金里属于 1 号的有 '+usd(amount)+'。原账户分法没改。'}
    }
    const data=exposure(s.mix,s.list,s.direction)
    const extracted=!data.fund||s.extracted
    const positions=holdings[s.list].map((weight,i)=>({id:(i+1)+' 号',weight}))
    const chart=fundExposure({...data,holdings:data.fund?positions:[],extracted,
      onPick:()=>change({extracted:!s.extracted,direction:0}),impact:s.direction?data.impact:null})
    /** @type {HTMLElement[]} */
    const items=[chart]
    if (!extracted) return {items,result:'这两笔加起来是 250 美元。点 1 号，把基金里的那份移下来。'}
    items.push(selectOne('怎么分这笔钱',[0,1,2],s.mix,mix=>change({mix,extracted:true}),i=>mixes[i]))
    if (data.fund) items.push(list)
    items.push(switches('只动 1 号',[-1,0,1],s.direction,direction=>change({direction}),v=>v<0?'跌 8%':v?'涨 8%':'不动'))
    if (s.mix===2) items.push(row(action('basket','只看这篮 200',()=>change({scope:1})),
      action('hidden','只披露前几名',()=>change({scope:2}))))
    const shift=s.direction?'只让它'+(s.direction<0?'跌':'涨')+' 8%，账户变化 '+signed(data.impact)+' 美元。':'其余公司不动。'
    return {items,formula:data.fund?usd(data.direct)+' ＋ '+usd(data.fund)+' × '+data.weight+'% ＝ '+usd(data.combined)+'。':'全是直接持股，没有基金。',
      result:'1 号共占账户 '+money(data.percent)+'%。'+shift,movement:data.impact}
  },s=>s.extracted)
}

const comparisonChecks=['同一年，都是美元','同一指数，分配都再投入','每份净值回报，已扣运作费']
const invalid=[
  '对齐的年报','只有买卖报价','不是同一年','币种不同','分配算法不同'
]
const whyStop=[
  '','只有买卖报价，缺每份净值回报。','日期对不上。','币种不同，不能直接相减。','一边把分配再投入，另一边没算进去。'
]

function activeFile() {
  const box=el('div','fund-study')
  const {url}=sourceList('U7',5).at(-1)
  const source=el('a','text-link','SPIVA 美国 2025 年末报告 · 表 1a、表 2 与费用说明')
  source.href=url
  source.target='_blank'
  source.rel='noopener noreferrer'
  box.append(note('真实资料 · 2011 至 2025 年这 15 年，期初 1,082 只美国主动管理的大盘股基金中，约九成跑输标普 500。这里由管理人主动挑大公司股票，和前面跟指数的基金分开看。'),
    note('也算后来消失或合并的基金。回报已扣基金费用，不计销售收费。指数公司自己做的比较，基准没有实际买基金的成本。不能推到每一年、每一类或未来某一只。'),source)
  return box
}

/** @type {import('./story.js').Lab} */
function compareLab(state,save) {
  const start={year:0,which:0,guess:null,step:0,problem:0,drafts:{},checked:{},error:'',other:false,study:false}
  return experiment(state,save,start,fundsGaps[5],(s,change)=>{
    const year=s.year
    const data=annual(year,s.which)
    const key=year+'/'+s.which
    const study=action('study',s.study?'回到跟指数的两只':'换人主动选会怎样',()=>change({study:!s.study}))
    if (s.study) return {items:[activeFile(),study],result:'这里只看这类基金的长期记录，不能替两只模拟 ETF 判输赢。'}
    const reset={error:'',other:false,problem:0}
    const costs=note('平均资产各 '+whole(data.assets)+' 美元，全年运作费各为 20、40 美元。费用除以平均资产，年费率就是 0.20%、0.40%。')
    const pick=switches('只按费率猜，哪只跟得更紧？',[0,1],s.guess,guess=>change({guess,which:guess}),
      i=>i?'第二只 · 0.40%':'第一只 · 0.20%')
    if (s.guess==null) return {items:[costs,pick],result:'只看费率，先猜哪只的回报离指数更近。'}
    const steps=comparisonChecks.slice(0,s.step)
    if (s.step<3) {
      const cues=[
        '先比年报上的起止日和币种。',
        '对照同一个指数，收到分配后都放回去继续持有。',
        '资产减去欠款，再分到每份，就是每份净值。要找已经扣过费的回报。'
      ]
      const ask=['对年份和币种','对指数和分配','对净值回报']
      return {items:[costs,pick,fundTracking({checks:steps,costRate:data.costRate}),action('match',ask[s.step],()=>change({step:s.step+1}),true)],
        result:cues[s.step]}
    }
    const faults=selectOne('换一份资料',[0,1,2,3,4],s.problem,problem=>change({...reset,problem}),i=>invalid[i])
    if (s.problem) return {items:[faults,fundTracking({missing:whyStop[s.problem]}),
      action('fix','放回对齐的年报',()=>change(reset))],result:'先停下。'+whyStop[s.problem]+'不能算跟踪差异。'}
    const pass=!!s.checked[key]
    const done=s.checked[year+'/0']&&s.checked[year+'/1']
    const which=switches('看哪只基金',[0,1],s.which,which=>change({...reset,which}),i=>i?'第二只':'第一只')
    const chart=fundTracking({index:data.index,fund:data.fund,difference:pass?data.difference:null,costRate:data.costRate,checks:steps})
    /** @type {HTMLElement[]} */
    const items=[note('你先猜了第'+(s.guess?'二':'一')+'只。'+(year?'另一年':'第一年')+' · 这只全年运作费 '+data.expense+' 美元。'),which,chart]
    const rule='跟踪差异＝基金已扣费回报减去指数回报。单位是百分点。'
    if (!pass) {
      const {node,input}=numericInput('补差值','个百分点','spread')
      input.dataset.focus='spread'
      input.value=s.drafts[key]??''
      const draft=()=>({...s.drafts,[key]:input.value})
      input.oninput=()=>{state.sample={...s,drafts:draft(),error:''};save()}
      const check=()=>{
        const answer=readAmount(input.value)
        if (answer===data.difference) change.answer({drafts:draft(),checked:{...s.checked,[key]:true},error:''})
        else change.answer({drafts:draft(),error:!Number.isFinite(answer)?'填一个数字。':answer*data.difference<0?
          '方向反了。先写基金回报，再减指数。':'看两个终点。费用已经扣过，别再减一次。'},'spread')
      }
      input.onkeydown=e=>{if (e.key==='Enter') {e.preventDefault();check()}}
      items.push(row(signedEntry(node,input),action('check','核对差值',check,true)),faults)
      const answer=readAmount(s.drafts[key]??'')
      const judgment=s.error && Number.isFinite(answer) ?
        judged(false,'',answer*data.difference<0?'方向反了。':'差值还没对上。','spread') : undefined
      return {items,judgment,formula:rule,result:s.error?.replace(/^方向反了。/,'')||'从指数终点量到基金，少了填负数，保留两位小数。'}
    }
    items.push(row(action('other',s.other?'收起其他影响':'翻看其他影响',()=>change({other:!s.other})),
      action('year',year?'回到第一年':'换到下跌的一年',()=>change({...reset,year:1-year}))),faults,study)
    if (s.other) {
      items.push(more('这条资料的用途','Fidelity 经营基金业务。这里仅用它解释跟踪差异、费用和现金等可能影响，不能据此替某只基金找原因。'))
      const why=data.cash==null?'这一年没给其他资料，不猜差异来自哪里。':data.cash===0?'这只只给了费用，没有其他影响。':
        '这只除费用外，另有持有现金拖累 0.80 个百分点。两项合计少了 1.00 个百分点。'
      return {items,formula:'年费率＝'+data.expense+' ÷ 10,000 × 100% ＝ '+money(data.costRate)+'%。',result:why}
    }
    const nearer=Math.abs(annual(year,0).difference)<Math.abs(annual(year,1).difference)?0:1
    const compare=done?(nearer?'第二只':'第一只')+'更接近零。':'再对另一只。'
    if (done) {
      const prediction=note(s.guess===nearer?'和你原先猜的一样。':'和你原先猜的不同。')
      prediction.classList.add('answer-mark')
      plate(prediction,s.guess===nearer)
      items.push(prediction)
    }
    return {items,judgment:judged(true,'差值对了。',''),formula:pct(data.fund)+' −（'+pct(data.index)+'）＝ '+signed(data.difference)+' 个百分点。',
      result:'基金比指数'+(data.difference>0?'多':'少')+' '+money(Math.abs(data.difference))+' 个百分点。期初每 100 美元相差 '+usd(Math.abs(data.difference))+'。'+compare}
  },s=>Object.keys(s.checked).length>0)
}

/** @type {Record<number,import('./story.js').Lab>} */
export const fundsLab={1:membership,2:weightLab,3:priceLab,4:overlapLab,5:compareLab}
