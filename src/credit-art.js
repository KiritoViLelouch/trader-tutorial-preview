import {money,whole} from './numbers.js'
import {action,experiment,judged,row,switches,unanswered} from './experiment.js'
import {more,selectOne} from './chart-tools.js'
import {numericInput} from './widgets.js'
import {readAmount} from './tasks.js'
import {ownFunds,creditMean,marginRequired,loanInterest,cover} from './credit-math.js'
import {creditBalance,creditFacts,creditDays,creditCollateral} from './credit-visuals.js'
import {creditGaps} from './credit.js'
import {liquidationLab} from './liquidation-art.js'

const yuan=n=>money(n,Number.isInteger(n)?0:2)+' 元'
const fixedYuan=n=>money(n)+' 元'
const pct=n=>money(n,Number.isInteger(n)?0:2)+'%'
const signedPct=n=>money(n,Number.isInteger(n)?0:2,true)+'%'
const shares=n=>whole(n)+' 股'
const assetLabels=['回普通账户','净资产为负的试算','起始自有资金为零']
const borrowed={0:'没借钱',2000:'借 2,000 元',4000:'借 4,000 元',5000:'借 5,000 元'}

/** @type {import('./story.js').Lab} */
function leverage(state,save) {
  const initial={debt:0,price:10,step:0,edge:0,done:false}
  return experiment(state,save,initial,creditGaps[1],(s,change)=>{
    const {step,edge}=s
    const initialCash=edge===2?0:4000
    const loan=edge===1?5000:edge===2?4000:s.debt
    const price=edge===1?4:edge===2?9:s.price
    const sheet=ownFunds(loan,price,initialCash)
    const figure=step===0?creditBalance({own:initialCash,debt:sheet.debt,shares:sheet.shares}):step===1?
      creditBalance({price,shares:sheet.shares,market:sheet.value}):step===2?creditBalance({debt:sheet.debt}):
        creditBalance({debt:sheet.debt,equity:sheet.net,change:sheet.rate??undefined})
    const items=/** @type {HTMLElement[]} */ ([figure])
    if (!edge) {
      items.push(selectOne('这张账欠多少',[0,2000,4000,5000],s.debt,debt=>change({debt,step:s.price===10?0:1}),n=>borrowed[n]),
        switches('股价从 10 元改到',[9,11],s.price,price=>change({price,step:1},'credit-pay'),n=>n===9?'每股少一元':'每股多一元'))
    }
    if (step===1) items.push(action('credit-pay','拿走欠款',()=>change({step:2},'credit-equity'),true))
    if (step===2) items.push(action('credit-equity','翻开归自己的钱',()=>change({step:3,done:true},'credit-edge'),true))
    if (step===3||edge) items.push(selectOne('另看一个边界',[0,1,2],edge,edge=>change({edge,step:edge?1:0},edge?'credit-pay':'这张账欠多少'),i=>assetLabels[i]))
    const result=step<2?'持有 '+shares(sheet.shares)+'，市值 '+yuan(sheet.value)+'。':
      step===2?'先扣这笔欠款 '+yuan(sheet.debt)+'。股价变动时，这笔债没变。':
        '扣掉 '+yuan(sheet.debt)+'，'+(sheet.net<0?'还欠 '+yuan(-sheet.net)+'。':'净资产 '+yuan(sheet.net)+'。')+
        (sheet.rate==null?'起始自有资金为零，不能算变化率。':'自有资金变化 '+signedPct(sheet.rate)+'。')
    return {items,result,formula:step===3?'净额＝现价 × 股数 − 欠款。':
      step===1&&edge===1?'另一个时点的旧仓，按每股 4 元对账。':undefined}
  },s=>s.done)
}

const applicationOptions=['所需材料齐全，风险核对通过','缺开户资料','风险承担能力不足','有重大违约记录','是券商股东或关联人','合同和风险揭示书没签']
const stopReasons=['','还要查开户资料。','风险承担能力这一项没过。','重大违约记录这一项没过。','股东或关联人限制还要另核，符合例外的另查。',
  '还要签合同和风险揭示书。']

/** @type {import('./story.js').Lab} */
function eligibility(state,save) {
  const initial={step:0,months:3,last:50,documents:0,simulation:false,stock:1,rate:80,done:false}
  return experiment(state,save,initial,creditGaps[2],(s,change)=>{
    const {step}=s
    const items=/** @type {HTMLElement[]} */ ([])
    const nav=(text,next,focus)=>action('credit-forward',text,()=>change({step:next},focus),true)
    const back=action('credit-back','回开户资料',()=>change({step:0,simulation:false},'交易了多久0'))
    const example=action('credit-example','换已通过例',()=>{
      if (step<=2) change({step:3,simulation:true},'查哪只股票0')
      else change({step:5,stock:2,simulation:true,done:true},'券商要求0')
    })
    const pick=s.stock===1?'1 号':'2 号'
    const mark=s.simulation?'已通过例 · ':''
    if (step===0) {
      items.push(creditFacts({title:'开户资料',fields:[{label:'证券交易时间',value:s.months===6?'正好半年':'才三个月'}]}),
        switches('交易了多久',[3,6],s.months,months=>change({months}),n=>n===6?'恰满半年':'还没满半年'))
      if (s.months===6) items.push(nav('继续查平均资产',1,'最后一天的资产0'))
      else items.push(example)
      return {items,result:s.months===6?'时间这一项通过。还要查 20 个交易日的平均资产。':'交易时间不够。普通个人要至少半年。'}
    }
    if (step===1) {
      const average=creditMean(s.last)
      items.push(creditDays({values:[...Array(19).fill(49),s.last],label:'最近 20 个交易日的证券类资产',unit:'万元'}),
        switches('最后一天的资产',[50,69],s.last,last=>change({last}),n=>'最后一天 '+n+' 万元'))
      if (average>=50) items.push(nav('继续查开户材料',2,'哪份申请资料'))
      else items.push(example)
      items.push(action('credit-back','回看交易时间',()=>change({step:0},'交易了多久0')))
      return {items,result:'日均 '+money(average,Number.isInteger(average)?0:2)+' 万元。'+(average>=50?'达到 50 万元，继续查材料。':'不到 50 万元，资产项没过。')}
    }
    if (step===2) {
      items.push(creditFacts({title:'开户资料',fields:[{label:'资料和风险核对',value:applicationOptions[s.documents]}]}),
        selectOne('哪份申请资料',[0,1,2,3,4,5],s.documents,documents=>change({documents}),n=>applicationOptions[n]),
        action('credit-back','回看平均资产',()=>change({step:1},'最后一天的资产0')))
      if (s.documents===0) items.push(nav('先查交易所名单',3,'查哪只股票0'))
      else items.push(example)
      return {items,result:s.documents?stopReasons[s.documents]:'本例可申请。签合同和风险揭示书后，再办信用账户。'}
    }
    if (step===3||step===4) {
      const exchange=step===3
      items.push(creditFacts({title:mark+(exchange?'今天的交易所名单':'今天的券商名单'),fields:[
        {label:'融资买入标的',value:exchange?'1 号、2 号':'只有 2 号'},{label:'正在查',value:pick}]}),
        switches('查哪只股票',[1,2],s.stock,stock=>change({stock}),n=>n+' 号'),
        exchange?back:action('credit-back','回交易所名单',()=>change({step:3},'查哪只股票0')))
      if (exchange) items.push(nav('再查券商名单',4,'查哪只股票'+(s.stock-1)))
      else if (s.stock===2) items.push(action('credit-forward','继续查可用保证金',()=>change({step:5,done:true},'券商要求0'),true))
      else items.push(example)
      return {items,result:exchange?pick+'在交易所名单上。还要对券商名单。':s.stock===2?
        '2 号也在券商名单，且本例未暂停。再查额度。':'1 号不在券商名单，这里不能融资买。'}
    }
    const needed=marginRequired(5000,s.rate)
    const miss=needed-4000
    items.push(creditFacts({title:mark+'可用保证金',fields:[{label:'所需',value:yuan(needed)},{label:'可用',value:'4,000 元'},
      {label:'还差',value:yuan(Math.max(0,miss))}]}),
      switches('券商要求',[80,100],s.rate,rate=>change({rate}),n=>'要求 '+n+'%'),
      action('credit-back','回券商名单',()=>change({step:4},'查哪只股票'+(s.stock-1))),
      more('怎么查标的变化','注册制首发股从上市首日起可以列入。股票被实施风险警示，当日起调出。原来借的另查合同。担保品名单和融资标的名单分开看。'))
    return {items,result:miss>0?'所需 '+yuan(needed)+'，可用 4,000 元，还差 '+yuan(miss)+'。':
      '所需 '+yuan(needed)+'，可用 4,000 元。这笔保证金正好够，额度和集中度另查。',
    formula:'融资买入 500 股 × 10 元＝5,000 元；所需＝5,000 元 × '+s.rate+'%。'}
  },s=>s.done)
}

const interest=loanInterest(4000,10)
const groups=['只有融资和股票','现金、担保物和借股合在一张','没有欠款']
const books=[
  [{label:'10 天利息',value:interest,debt:true},{label:'信用账户股票市值',value:6000,debt:false},{label:'未还融资',value:4000,debt:true}],
  [{label:'账户现金',value:800,debt:false},{label:'信用账户股票市值',value:6000,debt:false},{label:'认可的其他担保物',value:200,debt:false},
    {label:'未还融资',value:4000,debt:true},{label:'借来的 100 股按每股 10 元计',value:1000,debt:true},{label:'应计利息和费用',value:0,debt:true}],
  [{label:'信用账户股票市值',value:6000,debt:false},{label:'未还债务',value:0,debt:true}]
]

/** @type {import('./story.js').Lab} */
function maintenance(state,save) {
  const initial={step:0,group:0,index:0,answer:/** @type {boolean|null} */ (null),withInterest:false,
    floor:/** @type {number|null} */ (150),draft:'',funding:0,funded:false,bad:false,done:false}
  return experiment(state,save,initial,creditGaps[3],(s,change)=>{
    const {step,group,floor,withInterest}=s
    const mixed=group===1
    const currentInterest=group===0&&withInterest?interest:0
    const assets=mixed?7000:6000
    const debt=(group===2?0:mixed?5000:4000)+currentInterest
    const base=cover(assets,debt,step===2?floor:null)
    const notified=base.triggered===true
    // 旧草稿可能同时留有上次补款，只有本次核过的金额才能加进分子。
    const funding=s.funded?s.funding:0
    const live=cover(assets+funding,debt,step===2?floor:null)
    const missing=notified?Math.max(0,Math.round(base.required*100)-Math.round(funding*100))/100:undefined
    const comparison=group===0&&!withInterest?'去掉利息作对照。':''
    const pctText=live.ratio==null?'无债，不算比例':pct(live.ratio)
    const choose=selectOne('换哪张账',[0,1,2],group,group=>change({group,step:0,index:0,answer:null,draft:'',funding:0,funded:false,bad:false,withInterest:false}),n=>groups[n])
    if (step===0) {
      const book=books[group]
      const line=book[s.index]
      const correct=s.answer===line.debt
      const items=/** @type {HTMLElement[]} */ ([creditFacts({title:'把这项放进哪一边',fields:[{label:line.label,value:yuan(line.value)}]}),
        switches('这一项归哪里',[false,true],s.answer,answer=>change.answer({answer}),n=>n?'要还的':'能抵的'),choose])
      if (correct) items.push(action('credit-sort',s.index===book.length-1?'看这张账的比例':'再分下一项',()=>{
        if (s.index===book.length-1) change({step:1,withInterest:group===0},'credit-contract')
        else change({index:s.index+1,answer:null},'这一项归哪里0')
      },true))
      return {items,result:correct?(line.debt?'这项放在债务一边。':'这项放在担保物一边。'):'每一项只放一边。',
        judgment:s.answer==null?undefined:judged(correct,'归对了。',line.debt?'这是需要归还或结清的款。':'担保物是分子里拿来抵的价值。','这一项归哪里'+(s.answer?1:0))}
    }
    const deadline=notified?'模拟合同：下一交易日收盘前补足':undefined
    const draw=(amount,ratio,shortfall)=>creditCollateral({ratio,assets:assets+amount,debt,interest:currentInterest,
      floor:step===2&&debt>0?floor??undefined:undefined,target:base.target??undefined,notified,funding:amount||undefined,
      shortfall,deadline})
    const chart=draw(funding,live.ratio,missing)
    const items=/** @type {HTMLElement[]} */ ([chart,choose])
    const clear={draft:'',funding:0,funded:false,bad:false}
    if (group===0) items.push(action('credit-interest',withInterest?'去掉 10 天利息':'加上 10 天利息',()=>change({withInterest:!withInterest,...clear})))
    if (step===1) {
      items.push(action('credit-contract','翻合同',()=>change({step:2,done:true},'合同写的最低线'),true))
      if (group===0) items.push(more('看计息和展期','课堂按年利率 3.6% 和一年 360 天算单利。借款期限和单次展期各不超过 6 个月，展期还要申请并经评估。实际利率看合同。'))
      return {items,result:live.ratio==null?'没有债务，不算比例。':comparison+'维持担保比例 '+pctText+'。先翻合同，才能判断要不要补。',
        formula:withInterest&&!mixed?'利息＝4,000 元 × 3.6% × 10 ÷ 360＝4 元。':undefined}
    }
    items.push(selectOne('合同写的最低线',[150,140,130,null],floor,floor=>change({floor,...clear}),
      n=>n==null?'缺合同':n+'%'))
    if (notified) {
      const {node,input}=numericInput('这次补入现金','元','credit-deposit')
      input.value=s.draft
      input.dataset.focus='credit-deposit'
      input.oninput=()=>{
        state.sample={...s,...state.sample,...clear,draft:input.value}
        if (s.funded&&chart.isConnected) {
          const formula=chart.parentElement.parentElement.querySelector('.bench-formula')
          if (formula) formula.textContent='补款前 '+pct(base.ratio)+'。新金额待核对。'
          chart.replaceWith(draw(0,base.ratio,base.required))
        }
        save()
      }
      items.push(node,action('credit-fund','核对补款',()=>{
        const draft=state.sample?.draft??s.draft
        const amount=readAmount(draft)
        const bad=!Number.isFinite(amount)||amount<0||Math.abs(amount*100-Math.round(amount*100))>1e-7
        if (bad) change.answer({bad:true,funded:false,funding:0,draft},'credit-deposit')
        else change.answer({funding:amount,draft,funded:true,bad:false},'credit-deposit')
      },true))
    }
    if (debt===0) return {items,result:'没有欠款，不算担保比例。'}
    if (floor==null) return {items,result:comparison+'维持担保比例 '+pctText+'。缺合同，无法判断什么时候要补。'}
    if (!notified) return {items,result:comparison+'维持担保比例 '+pctText+'，最低线 '+pct(floor)+'。本次不用补。'}
    const checked=live.triggered?'目前仍低于最低线。':'目前已回到最低线或以上。'
    const targetStatus=missing?'还差 '+fixedYuan(missing)+' 才到补足目标。':'已补到 '+pct(base.target)+' 的目标。'
    return {items,judgment:s.bad?unanswered('填非负金额，最多保留两位小数。','credit-deposit'):
        s.funded?judged(!missing,'补到了目标。','补入的现金还不够。','credit-deposit'):undefined,
      result:'已收到通知，原需补 '+fixedYuan(base.required)+'。'+
      (s.funded?checked+targetStatus:'补到 '+pct(base.target)+'，最低线 '+pct(floor)+'。'),
      formula:'现在 '+pctText+'。'+(missing&&Number(money(live.ratio,2))>=base.target?
        '比例只显示两位，合同按未取整的数比较。':'现金补进担保物，债务仍是 '+yuan(debt)+'。')}
  },s=>s.done)
}

/** @satisfies {Record<number,import('./story.js').Lab>} */
export const creditLab={1:leverage,2:eligibility,3:maintenance,...liquidationLab}
