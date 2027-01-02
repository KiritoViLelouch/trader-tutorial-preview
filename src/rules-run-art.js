import {el,link} from './dom.js'
import {action,experiment,judged,row} from './experiment.js'
import {selectOne} from './chart-tools.js'
import {money,whole} from './numbers.js'
import {readAmount} from './tasks.js'
import {numericInput,signedEntry} from './widgets.js'
import {rulesGaps} from './rules.js'
import {ruleRun,switchOrder} from './rules-math.js'
import {rulesLedger,rulesReceipt,rulesSwitch} from './rules-visuals.js'

/** @typedef {{close:boolean,budget:number}} Order */
/** @typedef {import('./experiment.js').Experiment} Experiment */
const demoBudget=1120
const yuan=n=>money(n,Number.isInteger(n)?0:2)+' 元'
const signed=n=>money(n,Number.isInteger(n)?0:2,true)+' 元'
const shares=n=>whole(n)+' 股'
const exitText=close=>close?'第二天收盘':'第二天开盘'
const field=(label,value)=>({label,value})
const nth=n=>'第 '+n+' 次'

/** @param {number} picked @param {Order|undefined} personal @param {(option:number)=>void} onPick */
function sourceButton(picked,personal,onPick) {
  return selectOne('用哪张委托单',personal?[0,1,2]:[1,2],picked,onPick,i=>i===0?'本人委托单':'示范 · '+exitText(i===2)+'卖')
}

/** @param {number|null} picked @param {Order|undefined} personal @param {(option:number)=>void} onPick */
function orderSource(picked,personal,onPick) {
  const option=picked??(personal?0:-1)
  if (option<0||option===0&&!personal) return null
  const order=option===0?personal:{close:option===2,budget:demoBudget}
  return {order,key:[option,order.close,order.budget].join('/'),
    button:sourceButton(option,personal,onPick),label:option===0?'本人委托单':'示范单'}
}

/** @param {()=>void} start */
function prepared(start) {
  return {items:[action('prepared','用准备好的单往下看',start,true),link('learn/A30/1','回第 1 节做委托单','text-link')],
    result:'还没有本人的委托单。可先用示范单试，后来也能换回自己的单。'}
}

const newReceipt=()=>({index:0,phase:'buy',draft:'',submitted:false,choice:'',seen:false})

/** @param {Experiment} state @param {()=>void} save @param {Order} [personal] */
function threeReceipts(state,save,personal) {
  const initial={source:/** @type {number|null} */ (null),runs:/** @type {Record<string,ReturnType<typeof newReceipt>>} */ ({})}
  return experiment(state,save,initial,rulesGaps[3],(s,change)=>{
    const picked=orderSource(s.source,personal,source=>change({source},'用哪张委托单'))
    if (!picked) return prepared(()=>change({source:1},'用哪张委托单'))
    const run=s.runs[picked.key]??newReceipt()
    const {index,phase}=run
    const {close,budget}=picked.order
    const edit=(patch,focus='',answer=false)=>(answer?change.answer:change)({runs:{...s.runs,[picked.key]:{...run,...patch}}},focus)
    const simulate=ruleRun(2,close,false,budget,index+1)
    const receipt=simulate.rows[index]
    const before=simulate.rows[index-1]?.balance??5000
    const label=picked.label+' · '+exitText(close)+'卖'
    const title=label+' · '+nth(index+1)
    const done=phase==='settled'
    const holding=receipt.shares>0
    const status=holding?'买入已成':receipt.kind==='blocked'?'预算不足，未报':'已报未成'
    /** @type {HTMLElement[]} */
    const controls=[picked.button]

    if (phase==='cash') {
      return {items:[rulesReceipt({title:label+' · 对现金',before:5000,after:simulate.balance,change:simulate.net}),...controls],
        result:'三次都记入账。未成 '+simulate.misses+' 次，未报 '+simulate.blocked+' 次。'}
    }

    const fields=[field('买入回单',status),field('实际买到',shares(receipt.shares))]
    if (phase==='eligible') fields.push(field('当日可卖','0 股'))
    if ((phase==='calculate'||done)&&holding) fields.push(field(exitText(close)+'卖价',yuan(receipt.price)))
    const display=rulesReceipt({title,fields,before,after:done?receipt.balance:undefined,
      change:done&&holding?receipt.net:undefined,status:phase==='pending'?'待卖，缺卖出回执':undefined})
    const items=[display,...controls]

    if (phase==='buy') {
      items.push(action('check-sellable','我能卖几股',()=>edit({phase:'eligible'},holding?'show-sale':'no-sale'),true))
      return {items,result:holding?'这笔今天才买到。先查可卖股数。':status+'。交易结果只按回单记。'}
    }
    if (phase==='eligible') {
      if (holding) {
        items.push(row(action('show-sale','翻到'+exitText(close),()=>edit({phase:index===1?'calculate':'settled'},index===1?'rules-difference':'next-receipt'),true),
          action('try-missing','试卖出没回执',()=>edit({phase:'pending'},'get-receipt'))))
        return {items,result:'今天买到的这批当日可卖 0 股。按单子等到'+exitText(close)+'再核。'}
      }
      if (receipt.kind==='blocked') {
        items.push(action('no-sale','记为未报',()=>edit({phase:'settled'},'next-receipt'),true))
      } else {
        items.push(row(action('yes-sale','生成卖单',()=>edit({choice:'yes'},'yes-sale',true)),
          action('no-sale','不生成卖单',()=>edit({phase:'settled',choice:'no'},'next-receipt',true),true)))
      }
      const judgment=run.choice==='yes'?judged(false,'','买入成交 0 股，手里没有这一批。先把未成记下来。','yes-sale'):undefined
      return {items,result:'这次没有买到，卖出栏还空着。',judgment}
    }
    if (phase==='pending') {
      items.push(action('get-receipt','核到卖出回执',()=>edit({phase:index===1?'calculate':'settled'},index===1?'rules-difference':'next-receipt'),true))
      return {items,result:'这笔先记待卖。没有回执，现金不能接到下一次。'}
    }
    if (phase==='calculate') {
      const form=el('form','lab-entry')
      const {node,input}=numericInput('这笔净变化','元','rules-difference')
      input.dataset.focus='rules-difference'
      input.value=run.draft
      input.oninput=()=>{
        state.sample={...s,runs:{...s.runs,[picked.key]:{...run,draft:input.value,submitted:false}}}
        save()
      }
      const submit=el('button','button-secondary','核对这笔')
      submit.type='submit'
      form.append(signedEntry(node,input),submit)
      form.onsubmit=e=>{
        e.preventDefault()
        const correct=readAmount(input.value)===receipt.net
        edit({draft:input.value,submitted:true,phase:correct?'settled':'calculate',choice:correct?'right':''},
          correct?'next-receipt':'rules-difference',true)
      }
      items.push(form)
      const judgment=run.submitted&&Number.isFinite(readAmount(run.draft))?judged(false,'','先用卖价减 11 元，再乘实际买到的股数。','rules-difference'):undefined
      return {items,formula:'（卖价 − 11 元）× 100 股。填整数元，亏损用负号。',result:'按卖出回执算这笔变化。',judgment}
    }

    const last=index===2
    items.push(action('next-receipt',last?'对现金':'看第 '+(index+2)+' 张回单',()=>edit(last?{phase:'cash',seen:true}:
      {index:index+1,phase:'buy',draft:'',submitted:false,choice:''},last?'用哪张委托单':'check-sellable'),true))
    const judgment=run.choice==='no'?judged(true,'没有持股，这张不用生成卖单。',''):run.choice==='right'?judged(true,'这笔净变化填对了。',''):undefined
    const result=holding?'卖出 '+shares(receipt.shares)+'，这笔变化 '+signed(receipt.net)+'。':status+'，没有卖单，现金不变。'
    const reminder=receipt.kind==='N'?'第二天开盘和收盘都是 12 元，你没有这批股。':''
    return {items,result:result+reminder,judgment}
  },s=>Object.values(s.runs).some(run=>run.seen))
}

const metrics=['十次一页的账本','赢、输和未成','毛额、费用和净额','每次与每笔成交的平均','最大一段落差']
const displays=['甲段','乙段','另存一份改退出时间','试缺一张卖出回执']
const newLedger=()=>({phase:'start',page:0,view:0,segment:0,fees:false,locked:false,filledAverage:false,
  original:false,checkedA:false,checkedB:false})

/** @typedef {Experiment & {first?:(Order & {fees:boolean,legacy?:boolean})|null}} LedgerState */

/** 首次揭乙不能靠退一步抹掉。旧档只认还留着的锁单，没有参数就不猜。
 * @param {LedgerState} state */
export function restoreLedger(state) {
  if (state.first!==undefined) return
  for (const sample of [...(state.past??[]),state.sample]) {
    for (const [key,run] of Object.entries(sample?.runs??{})) {
      if (!run.locked) continue
      const [,exit,amount]=key.split('/')
      if (!['true','false'].includes(exit)||!Number.isInteger(Number(amount))) continue
      state.first={close:exit==='true',budget:Number(amount),fees:run.fees,legacy:true}
      return
    }
  }
  if (state.tried) state.first=null
}

/** @param {LedgerState} state @param {()=>void} save @param {Order} [personal] */
function thirtyReceipts(state,save,personal) {
  restoreLedger(state)
  const initial={source:/** @type {number|null} */ (null),runs:/** @type {Record<string,ReturnType<typeof newLedger>>} */ ({})}
  return experiment(state,save,initial,rulesGaps[4],(s,change)=>{
    const picked=orderSource(s.source,personal,source=>change({source},'用哪张委托单'))
    if (!picked) return prepared(()=>change({source:1},'用哪张委托单'))
    const run=s.runs[picked.key]??newLedger()
    const edit=(patch,focus='')=>change({runs:{...s.runs,[picked.key]:{...run,...patch}}},focus)
    const {phase,segment,fees,locked,view,page,filledAverage}=run
    const close=segment===2?!picked.order.close:picked.order.close
    const first=state.first
    const reviewed=first!==undefined&&(!run.original||segment===2)
    const recap=!reviewed?'':first==null?'乙段已看过。旧档未留原单。':
      (first.legacy?'旧档留单':'首次锁定')+' · '+exitText(first.close)+'卖，预算 '+yuan(first.budget)+'，'+(first.fees?'每边扣 5 元。':'不扣费。')
    const label=picked.label+' · '+exitText(close)+'卖'
    if (phase==='start') return {items:[rulesReceipt({title:label,fields:[field('损失预算',yuan(picked.order.budget))]}),picked.button,
      action('warmup','重走三笔',()=>edit({phase:'warmup'},'long-run'),true)],result:recap+'练手后，甲乙两段各从 5,000 元开始。'}
    if (phase==='warmup') {
      const warm=ruleRun(2,close,false,picked.order.budget,3)
      return {items:[rulesReceipt({title:label+' · 三笔练手',before:5000,after:warm.balance,change:warm.net}),picked.button,
        action('long-run','跑满三十次',()=>edit({phase:'ledger'},'账本第几页'),true)],
        result:recap+'练手未成 '+warm.misses+' 次，未报 '+warm.blocked+' 次。练手账不并进三十次。'}
    }

    const missing=segment===3
    const group=segment===1||segment===2?1:0
    const data=ruleRun(group,close,fees,picked.order.budget,30,missing?2:0)
    const entries=data.rows.filter(item=>item.balance!=null).map(item=>({index:item.n,balance:item.balance,change:item.net,
      label:item.kind==='N'?'未成':item.kind==='blocked'?'未报':item.kind==='pending'?'待查卖出回执':undefined}))
    /** @type {HTMLElement[]} */
    const items=[picked.button]
    const blocked=data.blocked===30
    const maxDrop={from:data.from,to:data.to,peak:data.peak,trough:data.trough,amount:data.drop}
    const section=segment===2?'改稿 · 这段已经看过':missing?'甲段 · 另试缺回执':
      displays[segment]+(reviewed?' · 复查':locked?' · 原单已锁定':'')
    const fromPage=page*10
    const prior=entries[fromPage-1]?.balance??5000
    const summary=view===1?[field('赢 / 输',data.wins+' / '+data.losses),field('未成',data.misses+' 次'),field('未报',data.blocked+' 次')]:
      view===2?[field('毛额',signed(data.gross)),field('费用',yuan(data.fees)),field('净额',signed(data.net))]:
      view===3?[filledAverage?field('每笔成交净额',data.perFill==null?'无成交平均':signed(data.perFill)):field('每次净额',signed(data.average)),
        field('成交胜率',data.rate==null?'无成交':money(data.rate,Number.isInteger(data.rate)?0:1)+'%')]:
      view===0&&page>0?[field('此前最高余额',yuan(Math.max(5000,...entries.slice(0,fromPage).map(item=>item.balance))))]:undefined
    const draw=()=>data.pending?rulesReceipt({title:nth(data.pending)+' · 待核回执',before:entries.at(-1)?.balance??5000,
      status:'卖出回执缺失，后续余额待核。'}):rulesLedger({rows:view===0||view===4?entries.slice(fromPage,fromPage+10):[],page,prior,
      selected:view===4?data.to:undefined,summary:data.pending?undefined:summary,drawdown:view===4?maxDrop:undefined})
    const head=el('p','note',label+' · '+section+(reviewed?' · 预算 '+yuan(picked.order.budget):''))
    items.unshift(head,draw())

    if (locked) items.push(selectOne('换记录段',[0,1,2,3],segment,segment=>edit({segment,page:0,view:0}),n=>displays[n]))
    if (!data.pending) items.push(selectOne('看账本哪一项',[0,1,2,3,4],view,view=>edit({view,
      page:view===4?Math.max(0,Math.floor((data.to-1)/10)):page,
      checkedA:run.checkedA||view===4&&fees&&!blocked&&segment===0,
      checkedB:run.checkedB||view===4&&fees&&!blocked&&segment===1}),n=>metrics[n]))
    if ((view===0||view===4)&&!data.pending) {
      items.push(selectOne('账本第几页',[0,1,2],page,page=>edit({page}),i=>'第 '+(i*10+1)+' 至 '+(i*10+10)+' 次'))
    }
    if (view===3&&!blocked) items.push(action('denominator',filledAverage?'把三十次都算上':'只算成的',()=>edit({filledAverage:!filledAverage})))
    if (!locked) {
      items.push(action('fees',fees?'关掉示意费用':'每边扣五元',()=>edit({fees:!fees,view:0,page:0,checkedA:false,checkedB:false})),
        action('lock',reviewed?'复查乙段':'锁定原单，揭开乙段',()=>{
          const original=state.first===undefined
          if (original) state.first={...picked.order,fees}
          edit({locked:true,original,segment:1,view:0,page:0},'换记录段')
        },true))
    } else if (!fees&&!missing&&!blocked) {
      items.push(action('fees','每边扣五元，复查甲段',()=>edit({original:false,fees:true,segment:0,view:0,page:0},'看账本哪一项')))
    }
    if (data.pending) return {items,result:'缺第 '+data.pending+' 次卖出回执。停在这一行，后面不能结账。'}
    if (blocked) return {items,result:'未报 30 次，变化 0 元，无成交平均。预算低于 '+yuan(fees?1110:1100)+'。换示范单，扣费后查两段落差。'}
    const position=n=>n===0?'起点':nth(n)+'后'
    const result=view===4?'从'+position(data.from)+'到'+position(data.to)+'，余额最多落下 '+yuan(data.drop)+'。':
      view===0?(fees?'每边扣 5 元，预算至少留 1,110 元。':'暂不算费用。')+'空过另占一格，余额照前一格。':
      view===3?filledAverage?'只把 '+data.filled+' 笔成交放进分母。':'把三十次都放进分母，未成也算一次。':''
    // 乙段打开以后才给同一卖点、同一费用的两段净额。
    const totals=locked&&(view===2||view===4)?'按'+exitText(close)+'卖，甲段 '+signed(ruleRun(0,close,fees,picked.order.budget,30).net)+
      '，乙段 '+signed(ruleRun(1,close,fees,picked.order.budget,30).net)+'。':''
    const next=!fees?'每边扣五元后查落差。':run.checkedA&&run.checkedB?'':!locked&&run.checkedA?
      (reviewed?'接着复查乙段。':'锁单后再查乙段。'):
      '在'+(!run.checkedA?'甲':'乙')+'段选“最大一段落差”。'
    return {items,formula:recap||undefined,result:result+totals+next||'按本段全部三十次的回单核对。'}
  },s=>Object.values(s.runs).some(run=>run.locked&&run.checkedA&&run.checkedB))
}

/** @type {import('./story.js').Lab} */
function replaceHolding(state,save) {
  const initial={phase:'rule',oldPrice:11,choice:0,filled:false,group:0,peers:false,seen:false}
  return experiment(state,save,initial,rulesGaps[5],(s,change)=>{
    const {phase,oldPrice,choice,filled,group,peers}=s
    const data=switchOrder(choice,filled,group,oldPrice)
    const original={label:'旧股',fields:[field('十点成交价',yuan(oldPrice)),field('持有','100 股')]}
    if (phase==='rule') return {items:[rulesSwitch({old:original,balance:0}),
      action('define-switch','定为 11 元或更低',()=>change({phase:'choose'},'keep'),true)],result:'先写清楚什么情况才卖。十点旧股成交价为 11 元或更低。'}

    if (phase==='choose') {
      const next=(choice,focus)=>change({choice,phase:choice===0||!data.triggered?'peek':'sale',peers:false},focus)
      return {items:[rulesSwitch({old:original,balance:0}),
        action('edge',oldPrice===11?'试 11.01 元':'换回 11 元',()=>change({oldPrice:oldPrice===11?11.01:11})),
        row(action('keep','保留旧股',()=>next(0,'old-recovers')),action('sell','按条件卖',()=>next(1,data.triggered?'sale-continue':'old-recovers')),
          action('swap','卖成才换',()=>next(2,data.triggered?'buy-new':'old-recovers'),true))],
        result:data.triggered?'旧股到了你的卖出条件。新股十点也到了顶价 11 元。':'11.01 元超过 11 元，旧股卖出条件没到。'}
    }

    const old=data.sold?{label:'旧股卖出回执',fields:[field('到账现金',yuan(data.cash+(data.bought?1100:0))),
      field('已实现',signed(data.realized))]}:original
    if (phase==='sale') {
      const actions=choice===2?[action('buy-new','新股买成',()=>change({filled:true,phase:'peek'},'old-recovers'),true),
        action('miss-new','新股没排上',()=>change({filled:false,phase:'peek'},'old-recovers'))]:
        [action('sale-continue','保留卖款',()=>change({phase:'peek'},'old-recovers'),true)]
      return {items:[rulesSwitch({old,balance:data.cash}),...actions],result:'旧股先卖成，收到 '+yuan(data.cash)+'。有这笔钱才谈新委托。'}
    }
    const next=data.sold&&choice===2?{label:'新股买入回执',fields:[field('成交',shares(data.newShares))]}:undefined
    const current=rulesSwitch({old,next,balance:data.cash})
    if (phase==='peek') return {items:[current,row(action('old-recovers','揭开旧股回升那天',()=>change({phase:'end',group:0,seen:true},'peers')),
      action('new-continues','揭开新股继续那天',()=>change({phase:'end',group:1,seen:true},'peers'))),
      action('revisit','回十点改选择',()=>change({phase:'choose',filled:false},'keep'))],
      result:!data.sold?'还持有旧股 100 股。':data.bought?'这笔钱换成新股 100 股。':'账户空仓，剩 '+yuan(data.cash)+' 现金。'}

    const marked=data.newShares?{label:'新股后来收盘',fields:[field('收盘价',yuan(data.newClose)),field('持有',shares(data.newShares))]}:
      data.oldShares?{label:'旧股后来收盘',fields:[field('收盘价',yuan(data.oldClose)),field('持有',shares(data.oldShares))]}:undefined
    const display=peers?rulesSwitch({old:{label:'同组四只',fields:[field('旧股和新股',yuan(data.oldClose)+'、'+yuan(data.newClose)),field('另两只收盘', '11 元、10 元'),field('四只昨收','都是 11 元'),
      field('比前一日收得高',data.risers+' 只')]}}):rulesSwitch({old:marked,balance:data.cash,status:'按第二天收盘估值 '+yuan(data.value)})
    return {items:[display,action('peers',peers?'回自己的账户':'看同组',()=>change({peers:!peers})),
      action('other-day',group===0?'换新股继续那天':'换旧股回升那天',()=>change({group:1-group})),
      action('revisit','回十点改选择',()=>change({phase:'choose',filled:false,peers:false},'keep'))],
      result:peers?'同组四只只有 '+data.risers+' 只收得更高。':data.oldShares||data.newShares?
        '第二天收盘，账户合计 '+yuan(data.value)+'。':'没有持股，现金仍是 '+yuan(data.cash)+'。'}
  },s=>s.seen)
}

export const rulesRunLab={3:threeReceipts,4:thirtyReceipts,5:replaceHolding}
