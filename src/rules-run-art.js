import {el,link} from './dom.js'
import {action,experiment,judged,row} from './experiment.js'
import {selectOne,wrappingSelect} from './chart-tools.js'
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
  return {items:[action('prepared','先用示范单往下看',start,true),link('learn/A30/1','回第 1 节填自己的委托单','text-link')],
    result:'你还没填自己的委托单。可以先用示范单，等自己填好再换回来。'}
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
    const status=holding?'已经买到了':receipt.kind==='blocked'?'钱不够，没有下单':'下了单，没有买到'
    /** @type {HTMLElement[]} */
    const controls=[picked.button]

    if (phase==='cash') {
      return {items:[rulesReceipt({title:label+' · 核对现金还剩多少',before:5000,after:simulate.balance,change:simulate.net}),...controls],
        result:'三次都记下来了。下了单但没买到 '+simulate.misses+' 次，没有下单 '+simulate.blocked+' 次。'}
    }

    const fields=[field('买单的结果',status),field('实际买到',shares(receipt.shares))]
    if (phase==='eligible') fields.push(field('今天能卖几股','0 股'))
    if ((phase==='calculate'||done)&&holding) fields.push(field(exitText(close)+'卖价',yuan(receipt.price)))
    const display=rulesReceipt({title,fields,before,after:done?receipt.balance:undefined,
      change:done&&holding?receipt.net:undefined,status:phase==='pending'?'还没收到卖出的成交消息':undefined})
    const items=[display,...controls]

    if (phase==='buy') {
      items.push(action('check-sellable','查查今天能卖几股',()=>edit({phase:'eligible'},holding?'show-sale':'no-sale'),true))
      return {items,result:holding?'这批股票是今天才买到的。先查今天有多少股能卖。':status+'。先看实际买到了多少股，再决定能不能卖。'}
    }
    if (phase==='eligible') {
      if (holding) {
        items.push(row(action('show-sale','翻到'+exitText(close),()=>edit({phase:index===1?'calculate':'settled'},index===1?'rules-difference':'next-receipt'),true),
          action('try-missing','要是收不到卖出的成交消息呢',()=>edit({phase:'pending'},'get-receipt'))))
        return {items,result:'今天买到的这一批，今天还不能卖。按你写的规则，等到'+exitText(close)+'再看有没有卖掉。'}
      }
      if (receipt.kind==='blocked') {
        items.push(action('no-sale','记下这次没有下单',()=>edit({phase:'settled'},'next-receipt'),true))
      } else {
        items.push(row(action('yes-sale','下一张卖单',()=>edit({choice:'yes'},'yes-sale',true)),
          action('no-sale','不下卖单',()=>edit({phase:'settled',choice:'no'},'next-receipt',true),true)))
      }
      const judgment=run.choice==='yes'?judged(false,'','你一股也没买到，手里没有股票可以卖。点「不下卖单」。','yes-sale'):undefined
      return {items,result:'这次没有买到，卖出栏还空着。',judgment}
    }
    if (phase==='pending') {
      items.push(action('get-receipt','找回卖出的成交记录',()=>edit({phase:index===1?'calculate':'settled'},index===1?'rules-difference':'next-receipt'),true))
      return {items,result:'还不知道股票有没有卖掉，下一次就不知道有多少钱能用。先找回卖出的成交记录。'}
    }
    if (phase==='calculate') {
      const form=el('form','lab-entry')
      const {node,input}=numericInput('这笔买卖赚了或亏了多少钱','元','rules-difference')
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
      return {items,formula:'（卖价 − 11 元）× 100 股。填整数元，亏损用负号。',result:'看卖出的成交价，算算这笔赚了或亏了多少钱。',judgment}
    }

    const last=index===2
    items.push(action('next-receipt',last?'核对现金还剩多少':'看第 '+(index+2)+' 次的成交记录',()=>edit(last?{phase:'cash',seen:true}:
      {index:index+1,phase:'buy',draft:'',submitted:false,choice:''},last?'用哪张委托单':'check-sellable'),true))
    const judgment=run.choice==='no'?judged(true,'你没买到股票，确实不用下卖单。',''):run.choice==='right'?judged(true,'这笔买卖的盈亏算对了。',''):undefined
    const result=holding?'卖出 '+shares(receipt.shares)+'，这笔买卖的盈亏是 '+signed(receipt.net)+'。':status+'，没有卖单，现金不变。'
    const reminder=receipt.kind==='N'?'第二天开盘和收盘都是 12 元，你没有这批股。':''
    return {items,result:result+reminder,judgment}
  },s=>Object.values(s.runs).some(run=>run.seen))
}

const metrics=['每十次看一页账','看看赚了几次、亏了几次、没买到几次','比较扣费前后赚了或亏了多少钱','比较每试一次和每成交一笔的平均盈亏','余额从最高点跌下来，最多少了多少钱']
const displays=['甲段','乙段','另试一次，只改卖出的时间','拿走一笔卖出的成交记录']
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
    const recap=!reviewed?'':first==null?'你看过乙段了。以前的进度里没有存下当时的委托单。':
      (first.legacy?'上次存下的委托单':'第一次定下的规则')+' · '+exitText(first.close)+'卖，预算 '+yuan(first.budget)+'，'+(first.fees?'每边扣 5 元。':'不扣费。')
    const label=picked.label+' · '+exitText(close)+'卖'
    if (phase==='start') return {items:[rulesReceipt({title:label,fields:[field('这次最多能承受的损失',yuan(picked.order.budget))]}),picked.button,
      action('warmup','先试三笔买卖',()=>edit({phase:'warmup'},'long-run'),true)],result:recap+'先试三笔。正式比较时，甲、乙两段各从 5,000 元开始。'}
    if (phase==='warmup') {
      const warm=ruleRun(2,close,false,picked.order.budget,3)
      return {items:[rulesReceipt({title:label+' · 先试的三笔',before:5000,after:warm.balance,change:warm.net}),picked.button,
        action('long-run','按这条规则试三十次',()=>edit({phase:'ledger'},'账本第几页'),true)],
        result:recap+'前三次里，下单没买到 '+warm.misses+' 次，没有下单 '+warm.blocked+' 次。这三次不算进后面的三十次。'}
    }

    const missing=segment===3
    const group=segment===1||segment===2?1:0
    const data=ruleRun(group,close,fees,picked.order.budget,30,missing?2:0)
    const entries=data.rows.filter(item=>item.balance!=null).map(item=>({index:item.n,balance:item.balance,change:item.net,
      label:item.kind==='N'?'未成':item.kind==='blocked'?'未报':item.kind==='pending'?'还要查卖出记录':undefined}))
    /** @type {HTMLElement[]} */
    const items=[picked.button]
    const blocked=data.blocked===30
    const maxDrop={from:data.from,to:data.to,peak:data.peak,trough:data.trough,amount:data.drop}
    const section=segment===2?'改过规则 · 你已经看过这段结果':missing?'甲段 · 少了一笔卖出记录':
      displays[segment]+(reviewed?' · 复查':locked?' · 第一次填的单子已经保存':'')
    const fromPage=page*10
    const prior=entries[fromPage-1]?.balance??5000
    const summary=view===1?[field('赢 / 输',data.wins+' / '+data.losses),field('下单没买到',data.misses+' 次'),field('没有下单',data.blocked+' 次')]:
      view===2?[field('扣费前的盈亏',signed(data.gross)),field('费用',yuan(data.fees)),field('扣费后的盈亏',signed(data.net))]:
      view===3?[filledAverage?field('每笔成交平均赚或亏',data.perFill==null?'没成交，算不了平均数':signed(data.perFill)):field('每试一次平均赚或亏',signed(data.average)),
        field('成交后赚钱的比例',data.rate==null?'无成交':money(data.rate,Number.isInteger(data.rate)?0:1)+'%')]:
      view===0&&page>0?[field('此前最高余额',yuan(Math.max(5000,...entries.slice(0,fromPage).map(item=>item.balance))))]:undefined
    const draw=()=>data.pending?rulesReceipt({title:nth(data.pending)+' · 等你核对卖出记录',before:entries.at(-1)?.balance??5000,
      status:'没查到卖出记录，算不出后来还剩多少钱。'}):rulesLedger({rows:view===0||view===4?entries.slice(fromPage,fromPage+10):[],page,prior,
      selected:view===4?data.to:undefined,summary:data.pending?undefined:summary,drawdown:view===4?maxDrop:undefined})
    const head=el('p','note',label+' · '+section+(reviewed?' · 预算 '+yuan(picked.order.budget):''))
    items.unshift(head,draw())

    if (locked) items.push(selectOne('想看哪一段记录',[0,1,2,3],segment,segment=>edit({segment,page:0,view:0}),n=>displays[n]))
    if (!data.pending) items.push(wrappingSelect('看账本哪一项',[0,1,2,3,4],view,view=>edit({view,
      page:view===4?Math.max(0,Math.floor((data.to-1)/10)):page,
      checkedA:run.checkedA||view===4&&fees&&!blocked&&segment===0,
      checkedB:run.checkedB||view===4&&fees&&!blocked&&segment===1}),n=>metrics[n]))
    if ((view===0||view===4)&&!data.pending) {
      items.push(selectOne('账本第几页',[0,1,2],page,page=>edit({page}),i=>'第 '+(i*10+1)+' 至 '+(i*10+10)+' 次'))
    }
    if (view===3&&!blocked) items.push(action('denominator',filledAverage?'把没买到的也算进去':'只算真的买到的',()=>edit({filledAverage:!filledAverage})))
    if (!locked) {
      items.push(action('fees',fees?'先不算费用':'买入和卖出各扣 5 元',()=>edit({fees:!fees,view:0,page:0,checkedA:false,checkedB:false})),
        action('lock',reviewed?'复查乙段':'按这张单子不再改，看看乙段的结果',()=>{
          const original=state.first===undefined
          if (original) state.first={...picked.order,fees}
          edit({locked:true,original,segment:1,view:0,page:0},'想看哪一段记录')
        },true))
    } else if (!fees&&!missing&&!blocked) {
      items.push(action('fees','买卖各扣 5 元，再看甲段',()=>edit({original:false,fees:true,segment:0,view:0,page:0},'看账本哪一项')))
    }
    if (data.pending) return {items,result:'缺第 '+data.pending+' 次的卖出记录。只能算到这里，后面的余额还不知道。'}
    if (blocked) return {items,result:'30 次都没下单，现金没变。没有成交，算不了每笔的平均盈亏。你定的钱不到 '+yuan(fees?1110:1100)+'。换成示范单，扣掉费用，再看两段余额各自最多跌了多少钱。'}
    const position=n=>n===0?'起点':nth(n)+'后'
    const result=view===4?'从'+position(data.from)+'到'+position(data.to)+'，余额从最高点往下，最多少了 '+yuan(data.drop)+'。':
      view===0?(fees?'买入和卖出各扣 5 元，所以至少要留出 1,110 元。':'暂不算费用。')+'没买到的那一次也占一格。钱没花出去，余额和上一格一样。':
      view===3?filledAverage?'只算买到的 '+data.filled+' 笔。把总盈亏除以这个笔数。':'把总盈亏除以 30。下了单没买到的，也算试过一次。':''
    // 乙段打开以后才给同一卖点、同一费用的两段净额。
    const totals=locked&&(view===2||view===4)?'按'+exitText(close)+'卖，甲段 '+signed(ruleRun(0,close,fees,picked.order.budget,30).net)+
      '，乙段 '+signed(ruleRun(1,close,fees,picked.order.budget,30).net)+'。':''
    const next=!fees?'先让买入和卖出各扣 5 元，再查余额最多跌了多少。':run.checkedA&&run.checkedB?'':!locked&&run.checkedA?
      (reviewed?'接着复查乙段。':'先定好这张单子，再看乙段的结果。'):
      '在'+(!run.checkedA?'甲':'乙')+'段选“余额从最高点跌下来，最多少了多少钱”。'
    return {items,formula:recap||undefined,result:result+totals+next||'对照这段的成交记录，把三十次都算进去。'}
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
      action('define-switch','定好跌到 11 元或更低就卖',()=>change({phase:'choose'},'keep'),true)],result:'先定下卖的条件。上午 10 点，原来那只股票的成交价到了 11 元或更低，就卖掉。'}

    if (phase==='choose') {
      const next=(choice,focus)=>change({choice,phase:choice===0||!data.triggered?'peek':'sale',peers:false},focus)
      return {items:[rulesSwitch({old:original,balance:0}),
        action('edge',oldPrice===11?'试 11.01 元':'换回 11 元',()=>change({oldPrice:oldPrice===11?11.01:11})),
        row(action('keep','先留着原来的股票',()=>next(0,'old-recovers')),action('sell','到了条件只卖旧的',()=>next(1,data.triggered?'sale-continue':'old-recovers')),
          action('swap','卖掉旧的才买新的',()=>next(2,data.triggered?'buy-new':'old-recovers'),true))],
        result:data.triggered?'原来的股票已经到了你定的卖价。上午 10 点，你想换的那只也涨到了 11 元的涨停价。':'11.01 元还高于 11 元，没到你定的卖价。'}
    }

    const old=data.sold?{label:'原来那只股票卖掉了',fields:[field('到账现金',yuan(data.cash+(data.bought?1100:0))),
      field('已实现',signed(data.realized))]}:original
    if (phase==='sale') {
      const actions=choice===2?[action('buy-new','假如新的买到了',()=>change({filled:true,phase:'peek'},'old-recovers'),true),
        action('miss-new','假如新的没排到',()=>change({filled:false,phase:'peek'},'old-recovers'))]:
        [action('sale-continue','把卖到的钱留在账户里',()=>change({phase:'peek'},'old-recovers'),true)]
      return {items:[rulesSwitch({old,balance:data.cash}),...actions],result:'原来的股票卖掉了，你收到 '+yuan(data.cash)+'。有了这笔钱，你才能换另一只。'}
    }
    const next=data.sold&&choice===2?{label:'新买单的结果',fields:[field('成交',shares(data.newShares))]}:undefined
    const current=rulesSwitch({old,next,balance:data.cash})
    if (phase==='peek') return {items:[current,row(action('old-recovers','看看原来那只后来涨回去的情况',()=>change({phase:'end',group:0,seen:true},'peers')),
      action('new-continues','看看想换的那只后来接着涨的情况',()=>change({phase:'end',group:1,seen:true},'peers'))),
      action('revisit','回到上午 10 点重新选',()=>change({phase:'choose',filled:false},'keep'))],
      result:!data.sold?'还持有旧股 100 股。':data.bought?'你用卖到的钱买了另一只股票 100 股。':'你手里没有股票，账户里还剩 '+yuan(data.cash)+' 现金。'}

    const marked=data.newShares?{label:'想换的那只后来收在多少',fields:[field('收盘价',yuan(data.newClose)),field('持有',shares(data.newShares))]}:
      data.oldShares?{label:'原来那只后来收在多少',fields:[field('收盘价',yuan(data.oldClose)),field('持有',shares(data.oldShares))]}:undefined
    const display=peers?rulesSwitch({old:{label:'同组四只',fields:[field('旧股和新股',yuan(data.oldClose)+'、'+yuan(data.newClose)),field('另两只收盘', '11 元、10 元'),field('四只昨收','都是 11 元'),
      field('比前一日收得高',data.risers+' 只')]}}):rulesSwitch({old:marked,balance:data.cash,status:'按第二天的收盘价算，账户一共值 '+yuan(data.value)})
    return {items:[display,action('peers',peers?'回去看自己的账户':'看同组',()=>change({peers:!peers})),
      action('other-day',group===0?'换成想买的那只接着涨':'换成原来那只涨回去',()=>change({group:1-group})),
      action('revisit','回到上午 10 点重新选',()=>change({phase:'choose',filled:false,peers:false},'keep'))],
      result:peers?'同组四只只有 '+data.risers+' 只收得更高。':data.oldShares||data.newShares?
        '第二天收盘，账户合计 '+yuan(data.value)+'。':'没有持股，现金仍是 '+yuan(data.cash)+'。'}
  },s=>s.seen)
}

export const rulesRunLab={3:threeReceipts,4:thirtyReceipts,5:replaceHolding}
