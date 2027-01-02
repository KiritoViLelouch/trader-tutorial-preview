import {el,link} from './dom.js'
import {money,whole} from './numbers.js'
import {action,adjusters,experiment,row,switches} from './experiment.js'
import {more,selectOne} from './chart-tools.js'
import {emptyEntry,labEntry} from './lab-entry.js'
import {amount} from './tasks.js'
import {screenStock,screenList,screenDay,screenTotal,quota} from './screen-math.js'
import {screenScanner,screenReplay,screenQuota} from './screen-visuals.js'
import {screenGaps} from './screen.js'
import {issueLab} from './issue-art.js'

const checks=['开盘高过昨收','十点高过九点四十','半小时至少 1,000 股']
const combinations=['高开和回升','高开和量够','回升和量够','三条全要']
const masks=[3,5,6,7]
const moments=['昨收','9:30','9:40','10:00']
const moneyText=n=>whole(n)+' 元'
const signedText=n=>money(n,0,true)+' 元'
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
    if (s.step<3) items.push(action('uncover','揭开 '+moments[s.step+1],()=>change({step:s.step+1},s.step===2?'换一只股票':'uncover'),true))
    else {
      const others=['开盘等于昨收','一路走低','一直横在昨收','缺 9:40 报价']
      items.push(selectOne('换一只股票',Array.from({length:12},(_,i)=>i+1),s.stock,stock=>change({stock,list:false}),
        n=>n>8?'另试 · '+others[n-9]:n+' 号'))
      if (matches) items.push(action('screen-list',s.list?'收起入选编号':'看入选编号',()=>change({list:!s.list})))
    }
    const known=stock.flags.filter(value=>value!=null).length
    const extra=s.stock>8
    const passed=checked.every(entry=>!entry.checked||entry.status==='yes')
    const verdict=checked.some(entry=>entry.checked&&entry.status==='unknown')?'待查，缺报价。':
      extra?(passed?'符合所选条件。':'不符合所选条件。'):(passed?'留下。':'没选上。')
    const waiting=s.step<3?'只用这一刻已经成交的资料。':rule<0?'至少选两条再筛。':
      s.stock+' 号'+verdict+(extra?'另试的股票不计入名单。':'')+
      (s.list&&matches?'八只里入选 '+matches.length+' 只。':'')
    return {items,result:(s.step?'到 '+moments[s.step]:'只看到昨收')+'，已知 '+known+' 项。'+waiting,
      formula:s.step===3?'半小时共 '+shareText(stock.volume)+'。名单只算 1 至 8 号。':undefined}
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
      const task=amount('1 号一笔的毛差','元',item.gross,'（次日开盘 − 20.10）× 100 股。填整数元。','先算每股差价，再乘 100 股。')
      const entry=labEntry(state,save,s,change,'screen-gross',[task],'核对毛差')
      const items=/** @type {HTMLElement[]} */ ([screenReplay({detail:{stock:item.id,entry:20.1,exit:item.price}}),entry.form])
      if (entry.ok) {
        items.pop()
        items.push(action('first-day','翻甲组第 1 天',()=>edit({phase:'front',day:1,highest:1},'screen-next'),true))
      }
      return {items,formula:task.hint,judgment:entry.judgment,
        result:entry.message||((seen[0]??10)>10?'甲组的后十天已看过。':'')+
          (entry.ok?'1 号毛差 '+signedText(item.gross)+'。接着把同一天的两份账并排。':'按回单算甲组第一天的 1 号，先不扣费用。')}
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
      return {items:[screenReplay({segment:late?1:0,locked:late,reviewed,revealedThrough:highest,detail:{stock:item.id,entry:20.10,
        exit:run.missing?undefined:item.price,gross:run.missing?undefined:item.gross,net:run.missing?undefined:item.net}}),
        selectOne('逐笔看当天回单',tickets.map((_,i)=>i),number,ticket=>edit({ticket,missing:false}),label),
        action('screen-missing',run.missing?'放回次日开盘报价':'盖住次日开盘报价',()=>edit({missing:!run.missing})),
        action('screen-summary','回到两份日账',()=>edit({detail:false,missing:false,ticket:0},'screen-detail'),true)],
        formula:'（次日开盘 − 买入价）× 100 股。买卖费用 '+moneyText(fees?8:0)+'。',
        result:run.missing?'次日开盘报价缺失，这只待结算，仍留在这一批。':'第 '+day+' 天，'+label(number)+'，净额 '+signedText(item.net)+'。'}
    }
    const items=/** @type {HTMLElement[]} */ ([screenReplay({segment:late?1:0,days,locked:late,reviewed,revealedThrough:highest,
      totals:total?{mine:total.net,friend:total.other,wins:total.wins}:undefined}),
      selectOne('换哪一组',[0,1],group,group=>change({group}),groupName)])
    if (highest>=start+1) items.push(selectOne('回看本段哪一天',Array.from({length:highest-start+1},(_,i)=>start+i),day,
      day=>edit({day}),dayText))
    if (highest<end) items.push(action('screen-next','揭开'+dayText(highest+1),()=>{
      const next=highest+1
      if (late) {
        seen[group]=Math.max(seen[group]??10,next)
        if (next===20) finished[group]=true
      }
      edit({highest:next,day:next,reviewed},next===end?(late?'screen-replay':'screen-seal'):'screen-next')
    },true))
    if (late) items.push(action('screen-replay','重放前十天',()=>edit({phase:'front',day:0,highest:0,reviewed:false},'screen-next')))
    else if (highest===end) {
      items.push(selectOne('用哪套条件',[0,1,2,3],rule,rule=>edit({rule,day:0,highest:0},'screen-next'),i=>combinations[i]),
        action('screen-fees',fees?'关掉示意费用':'每笔扣 4 元',()=>edit({fees:!fees})),
        action('screen-seal','封存条件',()=>{
          if (sealed[group]==null) {
            sealed[group]=rule
            sealedFees[group]=fees
          }
          edit({phase:'back',day:10,highest:10,reviewed:reviewed||Boolean(finished[group])},'screen-next')
        },true))
    }
    if (current) {
      const item=current.mine.rows[0]
      items.push(action('screen-detail','查这一天的 '+item.id+' 号回单',()=>edit({detail:true},'screen-missing')))
    }
    const feeLabel=firstFees==null?'':firstFees?'，每笔扣 4 元':'，不扣费'
    const recap=firstRule!=null&&(reviewed||changed)?
      (reviewed?'后十天已看过。':'')+'首次封存的是'+combinations[firstRule]+feeLabel+'。':''
    const name=(recap?'本次重放 ':'')+groupName(group)+' · '+combinations[rule]+'。'
    const gap=total?.diff??0
    const result=total?(late?'后十天':'前十天')+' '+total.wins+' 天赚，合计 '+signedText(total.net)+'。朋友 '+signedText(total.other)+'，'+
      (gap===0?'一样多。':(gap>0?'比朋友多 ':'比朋友少 ')+moneyText(Math.abs(gap))+'。'):
      current?dayText(day)+'你 '+signedText(current.mine.net)+'，朋友 '+signedText(current.friend.net)+'。':
        late?'条件已封存。逐天打开回单。':'先揭一日，对照同样只数的朋友。'
    const close=!late&&highest===10?'第十批在第 11 天开盘结账。':day===20?'最后一批在第 21 天开盘结账。':''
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
  {label:'有一天缺收盘价',first:10000,last:null},
  {label:'开户只有后十天',first:0,last:24000}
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
      items.push(action('quota-date','拨到 8 月 10 日',()=>change({step:1},'在哪个板块'+s.market),true))
      return {items,result:'8 月 12 日申购，先往前数两个交易日。'}
    }
    if (s.step===1) {
      items.push(switches('在哪个板块',[0,1,2,3],s.market,market=>change({market}),i=>markets[i]),
        action('quota-next','查看这 20 天',()=>change({step:2},'换二十天市值'),true))
      return {items,result:'从 7 月 14 日到 8 月 10 日，两端都算。沪深市值分开。'}
    }
    if (s.step<5) {
      items.push(selectOne('换二十天市值',available,scenario,value=>change({values:copy(s.values,value)}),i=>quotaCases[i].label),
        row(action('quota-back','回到选市场',()=>change({step:1},'在哪个板块'+s.market)),
          action('quota-next',['把 20 天平均','按 5,000 元数份','再查权限与上限'][s.step-2],
            ()=>change({step:s.step+1,checked:s.step===4||s.checked},s.step===4?'换板块':'quota-next'),true)))
    } else {
      items.push(selectOne('换板块',[0,1,2,3],s.market,market=>change({market}),i=>markets[i]),
        selectOne('换二十天市值',available,scenario,value=>change({values:copy(s.values,value)}),i=>quotaCases[i].label),
        selectOne('公告上限',limits,s.limit,limit=>change({limit}),shareText))
      if (special) {
        items.push(action('permission',allowed?'抽掉权限回执':'放回权限回执',()=>change({permissions:copy(s.permissions,!allowed)})))
        const terms=el('p','note','普通个人新开'+market+'，开通前 20 个交易日日均资产至少 '+(s.market===1?'50 万':'10 万')+
          '元，参与证券交易至少 24 个月。按规则扣除借入部分，还要查风险评估、签署和权限回执。')
        terms.append(link('learn/A1/3','回看板块权限','review-link'))
        items.push(more('查开通权限',terms))
      }
      items.push(action('quota-back','回到二十天市值',()=>change({step:2},'换二十天市值')))
    }
    if (s.step===2) return {items,result:last==null?'有一天缺价，不能用剩下天数替它。':
      '前十天每天 '+moneyText(first)+'，后十天每天 '+moneyText(last)+'。'}
    if (out.average==null) return {items,result:'有一天缺价，日均与可报股数都待查。请查券商额度。'}
    const average=market+'日均 '+moneyText(out.average)+'。'
    if (s.step===3) return {items,formula:'（'+moneyText(first)+' × 10 ＋ '+moneyText(last)+' × 10）÷ 20。',result:average}
    if (s.step===4) return {items,result:average+(out.byValue===0?'不到 10,000 元，暂不能申购。':
      '每满 5,000 元给 500 股，市值给 '+shareText(out.byValue)+'。')}
    const reason=out.average<10000?'日均未满 10,000 元。':!allowed?'还缺板块权限。':'限制来自'+out.reason+'。'
    return {items,formula:'网上初始 '+shareText(initialShares)+' ÷ 1,000 ＝ '+shareText(initialShares/1000)+'。各项取最小值，不足 500 股的部分舍去。',
      result:average+'市值给 '+shareText(out.byValue)+'，本次至多申请 '+shareText(out.max)+'。'+reason}
  },s=>s.checked)
}

/** @satisfies {Record<number,import('./story.js').Lab>} */
export const screenLab={1:scanner,2:replay,3:subscription,...issueLab}
