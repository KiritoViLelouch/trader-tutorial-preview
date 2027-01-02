import {el,link} from './dom.js'
import {money,whole} from './numbers.js'
import {action,adjusters,experiment,row,switches} from './experiment.js'
import {more,selectOne,wrappingSelect} from './chart-tools.js'
import {emptyEntry,labEntry} from './lab-entry.js'
import {amount} from './tasks.js'
import {screenStock,screenList,screenDay,screenTotal,quota} from './screen-math.js'
import {screenScanner,screenReplay,screenQuota} from './screen-visuals.js'
import {screenGaps} from './screen.js'
import {issueLab} from './issue-art.js'

const checks=['今天开盘价比昨天收盘价高','10 点的股价比 9 点 40 分高','开盘半小时至少成交了 1,000 股']
const combinations=['开盘价高于昨天收盘价，10 点又比 9 点 40 分高','开盘价高于昨天收盘价，半小时成交至少 1,000 股','10 点比 9 点 40 分高，半小时成交至少 1,000 股','三个条件都要符合']
const masks=[3,5,6,7]
const moments=['昨收','9:30','9:40','10:00']
const moneyText=n=>whole(n)+' 元'
const signedText=n=>money(n,0,true)+' 元'
const gainText=n=>n===0?'没赚也没亏':(n>0?'赚了 ':'亏了 ')+moneyText(Math.abs(n))
const shareText=n=>whole(n)+' 股'
const groupName=g=>g?'乙组':'甲组'
const dayText=n=>'第 '+n+' 天'

/** @type {import('./story.js').Lab} */
function scanner(state,save) {
  const initial={stock:1,step:0,mask:0,list:false}
  return experiment(state,save,initial,screenGaps[1],(s,change)=>{
    const stock=screenStock(s.stock,s.step)
    const rule=masks.indexOf(s.mask)
    const checked=checks.map((label,i)=>({label,checked:Boolean(s.mask&(1<<i)),
      status:/** @type {'yes'|'no'|'unknown'|'pending'} */ (stock.flags[i]==null?
        s.step<(i===0?1:3)?'pending':'unknown':stock.flags[i]?'yes':'no')}))
    const seen=[stock.open,stock.early,stock.ten].slice(0,s.step).map((price,i)=>({
      time:moments[i+1],price,volume:i===0?300:i===1?200:stock.volume-500}))
    const matches=s.step===3&&rule>=0?screenList(rule):null
    const options=adjusters('选哪些条件',...checked.map((entry,i)=>{
      const button=action('screen-rule-'+i,entry.label,()=>change({mask:s.mask^(1<<i),list:false}))
      button.setAttribute('aria-pressed',String(entry.checked))
      return button
    }))
    const items=/** @type {HTMLElement[]} */ ([screenScanner({stock:s.stock,previous:stock.previous,prints:seen,rules:checked,
      matches:s.list?matches??[]:undefined}),options])
    if (s.step<3) items.push(action('uncover','看 '+moments[s.step+1]+' 的记录',()=>change({step:s.step+1},s.step===2?'换一只股票':'uncover'),true))
    else {
      const others=['开盘价和昨天收盘价相同','一路走低','一直停在昨天的收盘价','查不到 9 点 40 分的价格']
      items.push(selectOne('换一只股票',Array.from({length:12},(_,i)=>i+1),s.stock,stock=>change({stock,list:false}),
        n=>n>8?'再试试 · '+others[n-9]:n+' 号'))
      if (matches) items.push(action('screen-list',s.list?'收起选中的股票':'看看选中了哪几只股票',()=>change({list:!s.list})))
    }
    const known=stock.flags.filter(value=>value!=null).length
    const extra=s.stock>8
    const passed=checked.every(entry=>!entry.checked||entry.status==='yes')
    const verdict=checked.some(entry=>entry.checked&&entry.status==='unknown')?'有个价格查不到，没法判断是否符合条件。':
      extra?(passed?'符合所选条件。':'不符合所选条件。'):(passed?'留下。':'没选上。')
    const waiting=s.step<3?'只能用到这一刻为止已经成交的价格和股数。':rule<0?'还没选够。点至少两个条件，再看选中了谁。':
      s.stock+' 号'+verdict+(extra?'这个例子单独算，不加进名单。':'')+
      (s.list&&matches?'八只里入选 '+matches.length+' 只。':'')
    return {items,result:(s.step?'到 '+moments[s.step]:'现在只知道昨天的收盘价')+'，可以判断的条件有 '+known+' 项。'+waiting,
      formula:s.step===3?'开盘半小时一共成交了 '+shareText(stock.volume)+'。名单只算 1 至 8 号。':undefined}
  },s=>s.step===3&&masks.includes(s.mask))
}

const newRun=g=>({rule:g,fees:false,phase:g===0?'demo':'front',day:0,highest:0,reviewed:false,detail:false,missing:false,ticket:0})
/** @typedef {import('./experiment.js').Experiment & {
 *   sealed?:Partial<Record<number,number>>,sealedFees?:Partial<Record<number,boolean>>,
 *   seen?:Partial<Record<number,number>>,finished?:Partial<Record<number,true>>,
 *   lossGap?:boolean,oldGap?:{draft:string,reply?:string}
 * }} ReplayArchive */

/** 原题是首日 1 号，答过的数字和批改单独保留，不能贴在 7 号这张新回单上。
 * @param {ReplayArchive} state */
export function prepareScreenGap(state) {
  if (state.lossGap) return
  if (state.draft!=null) {
    state.oldGap={draft:state.draft,reply:state.reply}
    delete state.draft
    delete state.reply
  }
  state.lossGap=true
}

/** @param {ReplayArchive} state @param {()=>void} save */
function replay(state,save) {
  const initial={group:0,runs:[newRun(0),newRun(1)],...emptyEntry()}
  prepareScreenGap(state)
  const sealed=state.sealed??={}
  const sealedFees=state.sealedFees??={}
  const seen=state.seen??={}
  const finished=state.finished??={}
  const lab=experiment(state,save,initial,screenGaps[2],(s,change)=>{
    const {group}=s
    const run=s.runs[group]
    const {phase,day,highest,rule,fees}=run
    const late=phase==='back'
    const reviewed=run.reviewed||(seen[group]??10)>(late?highest:10)
    const firstRule=sealed[group]
    const firstFees=sealedFees[group]
    const changed=firstRule!=null&&(firstRule!==rule||firstFees!=null&&firstFees!==fees)
    const edit=(patch,focus='')=>change({runs:s.runs.map((item,i)=>i===group?{...run,...patch}:item)},focus)
    if (phase==='demo') {
      const item=screenDay(0,0,1,false).mine.rows[0]
      const task=amount('1 号这笔不扣费赚了多少','元',item.gross,'（次日开盘 − 20.10）× 100 股。填整数元。','先算每股差价，再乘 100 股。')
      const entry=labEntry(state,save,s,change,'screen-gross',[task],'核对没扣费时赚了多少钱')
      const items=/** @type {HTMLElement[]} */ ([screenReplay({detail:{stock:item.id,entry:20.1,exit:item.price}}),entry.form])
      if (entry.ok) {
        items.pop()
        items.push(action('first-day','看甲组第一天的买卖',()=>edit({phase:'front',day:1,highest:1},'screen-next'),true))
      }
      return {items,formula:task.hint,judgment:entry.judgment,
        result:entry.message||((seen[0]??10)>10?'甲组的后十天已看过。':'')+
          (entry.ok?'1 号这笔不扣费赚了 '+signedText(item.gross)+'。接着把你和朋友这一天的账放在一起看。':'前面说的 300 元是另一个例子。这次换一组数据。先算甲组第 1 天，1 号不扣费赚了多少。')}
    }
    const start=late?11:1
    const end=late?20:10
    const days=Array.from({length:Math.max(0,day-start+1)},(_,i)=>{
      const n=start+i
      const sums=screenDay(group,rule,n,fees)
      return {day:n,mine:sums.mine.net,friend:sums.friend.net}
    })
    const current=day>=start?screenDay(group,rule,day,fees):null
    const total=day===end?screenTotal(group,rule,day,fees):null
    if (current&&run.detail) {
      const tickets=[...current.mine.rows,...current.friend.rows]
      const number=run.ticket??0
      const item=tickets[number]
      const label=i=>(i<current.mine.rows.length?'我':'朋友')+'的 '+tickets[i].id+' 号'
      return {items:[screenReplay({fees,segment:late?1:0,locked:late,reviewed,revealedThrough:highest,detail:{stock:item.id,entry:20.10,
        exit:run.missing?undefined:item.price,gross:run.missing?undefined:item.gross,net:run.missing?undefined:item.net}}),
        selectOne('逐笔看当天的成交记录',tickets.map((_,i)=>i),number,ticket=>edit({ticket,missing:false}),label),
        action('screen-missing',run.missing?'放回第二天的开盘价':'盖住第二天的开盘价',()=>edit({missing:!run.missing})),
        action('screen-summary','回去看你和朋友当天的账',()=>edit({detail:false,missing:false,ticket:0},'screen-detail'),true)],
        formula:'（次日开盘 − 买入价）× 100 股。买卖费用 '+moneyText(fees?8:0)+'。',
        result:run.missing?'查不到第二天的开盘价，算不了这只股票的盈亏。不能因为少了价格就把它删掉。':'第 '+day+' 天，'+label(number)+(fees?'，扣掉费用后的盈亏是 ':'，这次不扣费，盈亏是 ')+signedText(item.net)+'。'}
    }
    const items=/** @type {HTMLElement[]} */ ([screenReplay({fees,segment:late?1:0,days,locked:late,reviewed,revealedThrough:highest,
      totals:total?{mine:total.net,friend:total.other,wins:total.wins}:undefined}),
      selectOne('换哪一组',[0,1],group,group=>change({group}),groupName)])
    if (highest>=start+1) items.push(selectOne('想回去看这十天里的哪一天',Array.from({length:highest-start+1},(_,i)=>start+i),day,
      day=>edit({day}),dayText))
    if (highest<end) items.push(action('screen-next','看'+dayText(highest+1)+'的买卖',()=>{
      const next=highest+1
      if (late) {
        seen[group]=Math.max(seen[group]??10,next)
        if (next===20) finished[group]=true
      }
      edit({highest:next,day:next,reviewed},next===end?(late?'screen-replay':'screen-seal'):'screen-next')
    },true))
    if (late) items.push(action('screen-replay','再用前十天的股价试一次',()=>edit({phase:'front',day:0,highest:0,reviewed:false},'screen-next')))
    else if (highest===end) {
      items.push(wrappingSelect('用哪套条件',[0,1,2,3],rule,rule=>edit({rule,day:0,highest:0},'screen-next'),i=>combinations[i]),
        action('screen-fees',fees?'这次先不扣费用':'每笔扣 4 元',()=>edit({fees:!fees})),
        action('screen-seal','定好条件，看后十天',()=>{
          if (sealed[group]==null) {
            sealed[group]=rule
            sealedFees[group]=fees
          }
          edit({phase:'back',day:10,highest:10,reviewed:reviewed||Boolean(finished[group])},'screen-next')
        },true))
    }
    if (current) {
      const item=current.mine.rows[0]
      items.push(action('screen-detail','看这天 '+item.id+' 号的成交记录',()=>edit({detail:true},'screen-missing')))
    }
    if (highest===10&&!late) items.push(el('p','note','要对比扣费前后，先换一次费用，再点「定好条件，看后十天」。之后十天就按你选好的费用算。'))
    if (late&&day===20) items.push(el('p','note','想改费用，点「再用前十天的股价试一次」。后十天你已经看过了，重算时别把它们当成没见过的新数据。'))
    const feeLabel=firstFees==null?'':firstFees?'，每笔扣 4 元':'，不扣费'
    const recap=firstRule!=null&&(reviewed||changed)?
      (reviewed?'后十天已看过。':'')+'你第一次定下的条件是'+combinations[firstRule]+feeLabel+'。':''
    const name=(recap?'这次重新试的是 ':'')+groupName(group)+' · '+combinations[rule]+'。'
    const gap=total?.diff??0
    const bothLost=total&&total.net<0&&total.other<0
    const comparison=bothLost?(gap>0?'少亏了 ':'多亏了 '):(gap>0?'多了 ':'少了 ')
    const result=total?(late?'后十天':'前十天')+'里，'+
      (total.wins?'有 '+total.wins+' 天赚了钱。':'一天也没赚到钱。')+
      '这十天合起来，你'+gainText(total.net)+'，朋友'+gainText(total.other)+'。'+
      (gap===0?'你们的结果一样。':'你比朋友'+comparison+moneyText(Math.abs(gap))+'。'):
      current?dayText(day)+'，你'+gainText(current.mine.net)+'，朋友'+gainText(current.friend.net)+'。':
        late?'条件已经定好。一天一天看看后来买了什么、赚了还是亏了。':'先看一天。朋友随便挑，买的股票和你一样多。比比你们各赚了多少。'
    const close=!late&&highest===10?'第 10 天买的股票，到第 11 天开盘时卖出。':day===20?'最后一批股票，到第 21 天开盘时卖出。':''
    return {items,result:recap+name+result,
      formula:current?close+'两边各买 '+current.mine.ids.length+' 只。'+(fees?'买卖各扣 4 元。':'这次不扣费用。'):undefined}
  },()=>Boolean(finished[0]||finished[1]))
  const legacyForm=lab.querySelector('.fill-one')
  if (state.oldGap&&legacyForm) {
    const {draft,reply}=state.oldGap
    legacyForm.append(more('上次的 1 号毛差题',
      '20.10 元买，20.55 元卖，100 股。上次填了“'+draft+'”。'+(reply??'')))
  }
  return lab
}

const markets=['沪主板','科创板','深主板','创业板']
const quotaCases=[
  {label:'沪市前 10 天 1 万、后 10 天 2 万',first:10000,last:20000},
  {label:'沪市日均 25,000 元',first:25000,last:25000},
  {label:'深市日均 10,000 元',first:10000,last:10000},
  {label:'深市日均 9,999 元',first:9999,last:9999},
  {label:'深市日均 14,999 元',first:14999,last:14999},
  {label:'有一天没查到收盘价',first:10000,last:null},
  {label:'开户到现在只有十天',first:0,last:24000}
]
const limits=[1500,2000,3000]

/** @type {import('./story.js').Lab} */
function subscription(state,save) {
  const initial={step:0,market:0,values:[0,0,2,2],permissions:[true,true,true,true],limit:2000,checked:false}
  return experiment(state,save,initial,screenGaps[3],(s,change)=>{
    const market=markets[s.market]
    const sz=s.market>=2
    const special=s.market===1||s.market===3
    const available=sz?[2,3,4,5,6]:[0,1,5,6]
    const scenario=s.values[s.market]
    const {first,last}=quotaCases[scenario]
    const allowed=s.permissions[s.market]
    const initialShares=2000000
    const out=quota(first,last,allowed,s.limit,sz,initialShares)
    const copy=(values,value)=>values.map((other,i)=>i===s.market?value:other)
    const dates={from:'7 月 14 日',to:'8 月 10 日'}
    const backHalf=last==null?[...Array(9).fill(sz?10000:20000),null]:Array(10).fill(last)
    const items=/** @type {HTMLElement[]} */ ([screenQuota({market,span:s.step>=1?dates:undefined,
      values:s.step>=2?[...Array(10).fill(first),...backHalf]:undefined,
      mean:s.step>=3?out.average:undefined,units:s.step>=4&&out.byValue!=null?out.byValue/500:undefined,
      maximum:s.step>=5?out.max??undefined:undefined})])
    if (s.step===0) {
      items.push(action('quota-date','跳过前一个开市日，从 8 月 10 日往回数',()=>change({step:1},'在哪个板块'+s.market),true))
      return {items,result:'8 月 12 日申购。跳过前一个开市日，从再前一个开市日往回数。'}
    }
    if (s.step===1) {
      items.push(switches('在哪个板块',[0,1,2,3],s.market,market=>change({market}),i=>markets[i]),
        action('quota-next','查看这 20 天',()=>change({step:2},'换一组这 20 天的股票市值'),true))
      return {items,result:'从 7 月 14 日到 8 月 10 日，两端都算。沪深市值分开。'}
    }
    if (s.step<5) {
      items.push(selectOne('换一组这 20 天的股票市值',available,scenario,value=>change({values:copy(s.values,value)}),i=>quotaCases[i].label),
        row(action('quota-back','回去选市场',()=>change({step:1},'在哪个板块'+s.market)),
          action('quota-next',['算 20 天平均每天的市值','看看够几个 5,000 元','再查能不能买、最多能申请多少股'][s.step-2],
            ()=>change({step:s.step+1,checked:s.step===4||s.checked},s.step===4?'换板块':'quota-next'),true)))
    } else {
      items.push(selectOne('换板块',[0,1,2,3],s.market,market=>change({market}),i=>markets[i]),
        selectOne('换一组这 20 天的股票市值',available,scenario,value=>change({values:copy(s.values,value)}),i=>quotaCases[i].label),
        selectOne('公告上限',limits,s.limit,limit=>change({limit}),shareText))
      if (special) {
        items.push(action('permission',allowed?'假如我还没开通':'换回已经开通的情况',()=>change({permissions:copy(s.permissions,!allowed)})))
        const terms=el('p','note','个人投资者第一次申请开通'+market+'，开通前 20 个开市日，账户里的资产平均每天至少要有 '+(s.market===1?'50 万':'10 万')+
          '元，还要有至少 24 个月的证券交易经验。借来的部分要按规定扣掉。还得查有没有做风险评估、签完文件、收到开通通知。')
        terms.append(link('learn/A1/3','回去看开通这个板块的条件','review-link'))
        items.push(more('看看怎样才能开通',terms))
      }
      items.push(action('quota-back','回到二十天市值',()=>change({step:2},'换一组这 20 天的股票市值')))
    }
    if (s.step===2) return {items,result:last==null?'有一天没查到价格。不能只把另外 19 天拿来算平均数。':
      '前十天每天 '+moneyText(first)+'，后十天每天 '+moneyText(last)+'。'}
    if (out.average==null) return {items,result:'有一天没查到价格，算不出平均每天的市值。请到券商那里查你能申请多少股。'}
    const average=market+'日均 '+moneyText(out.average)+'。'
    if (s.step===3) return {items,formula:'（'+moneyText(first)+' × 10 ＋ '+moneyText(last)+' × 10）÷ 20。',result:average}
    if (s.step===4) return {items,result:average+(out.byValue===0?'不到 10,000 元，暂不能申购。':
      '市值每满 5,000 元就多 500 股。只看市值，你能申请 '+shareText(out.byValue)+'。')}
    const reason=out.average<10000?'平均每天的市值不到 10,000 元。':!allowed?'你还没有开通这个板块，不能申请。':'这次最多能申请多少股，取决于'+out.reason+'。'
    return {items,formula:'最初计划在网上发行的股数是 '+shareText(initialShares)+' ÷ 1,000 ＝ '+shareText(initialShares/1000)+'。几种限制里取最小的股数，不够 500 股的零头舍去。',
      result:average+'只看市值，你能申请 '+shareText(out.byValue)+'，本次至多申请 '+shareText(out.max)+'。'+reason}
  },s=>s.checked)
}

/** @satisfies {Record<number,import('./story.js').Lab>} */
export const screenLab={1:scanner,2:replay,3:subscription,...issueLab}
