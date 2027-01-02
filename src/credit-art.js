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
const assetLabels=['回普通账户','股票全卖了还不够还债','开始时自己的钱是 0 元']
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
      items.push(selectOne('这个账户借了多少钱',[0,2000,4000,5000],s.debt,debt=>change({debt,step:s.price===10?0:1}),n=>borrowed[n]),
        switches('股价从 10 元改到',[9,11],s.price,price=>change({price,step:1},'credit-pay'),n=>n===9?'每股少一元':'每股多一元'))
    }
    if (step===1) items.push(action('credit-pay','先扣掉欠的钱',()=>change({step:2},'credit-equity'),true))
    if (step===2) items.push(action('credit-equity','看看自己还剩多少钱',()=>change({step:3,done:true},'credit-edge'),true))
    if (step===3||edge) items.push(selectOne('再试一种特殊情况',[0,1,2],edge,edge=>change({edge,step:edge?1:0},edge?'credit-pay':'这个账户借了多少钱'),i=>assetLabels[i]))
    const result=step<2?'持有 '+shares(sheet.shares)+'，市值 '+yuan(sheet.value)+'。':
      step===2?'要先还 '+yuan(sheet.debt)+'。股价变了，欠的钱没变。':
        '扣掉 '+yuan(sheet.debt)+'，'+(sheet.net<0?'还欠 '+yuan(-sheet.net)+'。':'自己还剩 '+yuan(sheet.net)+'。')+
        (sheet.rate==null?'开始时自己的钱是 0 元，不能拿 0 作除数，算不了百分比。':'和开始时比，自己的钱变了 '+signedPct(sheet.rate)+'。')
    return {items,result,formula:step===3?'自己的钱＝现在的股价 × 股数 − 欠的钱。':
      step===1&&edge===1?'换个例子。以前买的股票，现在每股只值 4 元。':undefined}
  },s=>s.done)
}

const applicationOptions=['材料齐了，风险评估也通过了','缺开户资料','承担不了这么大的风险','有重大违约记录','是券商股东或关联人','合同和风险揭示书没签']
const stopReasons=['','开户资料不全。补齐后再申请，或换成通过的例子。','你能承担的风险不够，不能往下办。可以换成通过的例子。','你有重大违约记录，不能往下办。可以换成通过的例子。','券商的股东或关联人有额外限制。要先查你是不是符合例外条件。',
  '还要签合同和风险揭示书。']

/** @type {import('./story.js').Lab} */
function eligibility(state,save) {
  const initial={step:0,months:3,last:50,documents:0,simulation:false,stock:1,rate:80,done:false}
  return experiment(state,save,initial,creditGaps[2],(s,change)=>{
    const {step}=s
    const items=/** @type {HTMLElement[]} */ ([])
    const nav=(text,next,focus)=>action('credit-forward',text,()=>change({step:next},focus),true)
    const back=action('credit-back','回开户资料',()=>change({step:0,simulation:false},'交易了多久0'))
    const example=action('credit-example','换成通过的例子',()=>{
      if (step<=2) change({step:3,simulation:true},'查哪只股票0')
      else change({step:5,stock:2,simulation:true,done:true},'券商要求0')
    })
    const pick=s.stock===1?'1 号':'2 号'
    const mark=s.simulation?'已通过前面几项 · ':''
    if (step===0) {
      items.push(creditFacts({title:'开户资料',fields:[{label:'证券交易时间',value:s.months===6?'正好半年':'才三个月'}]}),
        switches('交易了多久',[3,6],s.months,months=>change({months}),n=>n===6?'刚好半年':'还没满半年'))
      if (s.months===6) items.push(nav('继续查平均资产',1,'最后一天的资产0'))
      else items.push(example)
      return {items,result:s.months===6?'交易时间够了。还要看最近 20 个交易日，平均每天有多少资产。':'你交易的时间还不够。普通个人至少要有半年的交易经历。'}
    }
    if (step===1) {
      const average=creditMean(s.last)
      items.push(creditDays({values:[...Array(19).fill(49),s.last],label:'最近 20 个交易日的证券类资产',unit:'万元'}),
        switches('最后一天的资产',[50,69],s.last,last=>change({last}),n=>'最后一天 '+n+' 万元'))
      if (average>=50) items.push(nav('继续查开户材料',2,'哪份申请资料'))
      else items.push(example)
      items.push(action('credit-back','回看交易时间',()=>change({step:0},'交易了多久0')))
      return {items,result:'平均每天有 '+money(average,Number.isInteger(average)?0:2)+' 万元。'+(average>=50?'达到 50 万元，继续查材料。':'不到 50 万元，还达不到要求。')}
    }
    if (step===2) {
      items.push(creditFacts({title:'开户资料',fields:[{label:'资料和风险核对',value:applicationOptions[s.documents]}]}),
        selectOne('哪份申请资料',[0,1,2,3,4,5],s.documents,documents=>change({documents}),n=>applicationOptions[n]),
        action('credit-back','回看平均资产',()=>change({step:1},'最后一天的资产0')))
      if (s.documents===0) items.push(nav('先查交易所名单',3,'查哪只股票0'))
      else items.push(example)
      return {items,result:s.documents?stopReasons[s.documents]:'现在可以申请了。先签合同和风险揭示书，再办信用账户。'}
    }
    if (step===3||step===4) {
      const exchange=step===3
      items.push(creditFacts({title:mark+(exchange?'今天的交易所名单':'今天的券商名单'),fields:[
        {label:'可以借钱买的股票',value:exchange?'1 号、2 号':'只有 2 号'},{label:'正在查',value:pick}]}),
        switches('查哪只股票',[1,2],s.stock,stock=>change({stock}),n=>n+' 号'),
        exchange?back:action('credit-back','回交易所名单',()=>change({step:3},'查哪只股票0')))
      if (exchange) items.push(nav('再查券商名单',4,'查哪只股票'+(s.stock-1)))
      else if (s.stock===2) items.push(action('credit-forward','继续查可用保证金',()=>change({step:5,done:true},'券商要求0'),true))
      else items.push(example)
      return {items,result:exchange?pick+'在交易所的名单里。再看看券商的名单里有没有它。':s.stock===2?
        '2 号也在券商的名单里，现在也没有暂停融资。再看看能借多少钱。':'1 号不在这家券商的名单里。你不能在这里借钱买它，可以换 2 号试试。'}
    }
    const needed=marginRequired(5000,s.rate)
    const miss=needed-4000
    items.push(creditFacts({title:mark+'可用保证金',fields:[{label:'要准备的保证金',value:yuan(needed)},{label:'现在能用的',value:'4,000 元'},
      {label:'还差',value:yuan(Math.max(0,miss))}]}),
      switches('券商要求',[80,100],s.rate,rate=>change({rate}),n=>'要求 '+n+'%'),
      action('credit-back','回券商名单',()=>change({step:4},'查哪只股票'+(s.stock-1))),
      more('哪些股票会加进名单，哪些会被移出去','注册制下首次公开发行的股票，上市第一天就可以列进名单。股票一旦被实施风险警示，当天就移出。原来借的钱怎么办，要看合同。能拿来抵押的股票和能借钱买的股票，要分开查两张名单。'))
    return {items,result:miss>0?'这笔要准备 '+yuan(needed)+'。你能用的有 4,000 元，还差 '+yuan(miss)+'。':
      '这笔要准备 '+yuan(needed)+'。你能用的有 4,000 元，保证金正好够。还要查能借多少钱、买同一只股票最多能用多少。',
    formula:'融资买入 500 股 × 10 元＝5,000 元；要准备的保证金＝5,000 元 × '+s.rate+'%。'}
  },s=>s.done)
}

const interest=loanInterest(4000,10)
const groups=['只借了钱，账户里有股票','有现金和担保物，还借了股票','没有欠款']
const books=[
  [{label:'10 天利息',value:interest,debt:true},{label:'信用账户股票市值',value:6000,debt:false},{label:'借来还没还的钱',value:4000,debt:true}],
  [{label:'账户现金',value:800,debt:false},{label:'信用账户股票市值',value:6000,debt:false},{label:'认可的其他担保物',value:200,debt:false},
    {label:'借来还没还的钱',value:4000,debt:true},{label:'借来的 100 股按每股 10 元计',value:1000,debt:true},{label:'还要付的利息和费用',value:0,debt:true}],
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
    const comparison=group===0&&!withInterest?'先不算利息，比一比结果。':''
    const pctText=live.ratio==null?'没欠钱，不算这个比例':pct(live.ratio)
    const choose=selectOne('换哪张账',[0,1,2],group,group=>change({group,step:0,index:0,answer:null,draft:'',funding:0,funded:false,bad:false,withInterest:false}),n=>groups[n])
    if (step===0) {
      const book=books[group]
      const line=book[s.index]
      const correct=s.answer===line.debt
      const items=/** @type {HTMLElement[]} */ ([creditFacts({title:'把这项放进哪一边',fields:[{label:line.label,value:yuan(line.value)}]}),
        switches('这一项归哪里',[false,true],s.answer,answer=>change.answer({answer}),n=>n?'要还的':'能抵的'),choose])
      if (correct) items.push(action('credit-sort',s.index===book.length-1?'看看维持担保比例是多少':'再分下一项',()=>{
        if (s.index===book.length-1) change({step:1,withInterest:group===0},'credit-contract')
        else change({index:s.index+1,answer:null},'这一项归哪里0')
      },true))
      return {items,result:correct?(line.debt?'这笔钱以后得还，算在债务里。':'这项可以拿来抵，算在担保物里。'):'想一想，这一项是能拿来抵的，还是要还的？',
        judgment:s.answer==null?undefined:judged(correct,'你分对了。',line.debt?'这笔钱还得还给别人或付给别人。选「要还的」。':'这项可以拿来抵。选「能抵的」。','这一项归哪里'+(s.answer?1:0))}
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
      items.push(action('credit-contract','看看合同怎么写',()=>change({step:2,done:true},'合同写的最低线'),true))
      if (group===0) items.push(more('利息怎么算，能不能延长借款时间','课堂按年利率 3.6% 和一年 360 天算单利。借款期限和单次展期各不超过 6 个月，展期还要申请并经评估。实际利率看合同。'))
      return {items,result:live.ratio==null?'没有债务，不算比例。':comparison+'维持担保比例 '+pctText+'。先看看合同，才知道要不要补钱。',
        formula:withInterest&&!mixed?'利息＝4,000 元 × 3.6% × 10 ÷ 360＝4 元。':undefined}
    }
    items.push(selectOne('合同写的最低线',[150,140,130,null],floor,floor=>change({floor,...clear}),
      n=>n==null?'找不到合同':'合同最低线 '+n+'%'))
    if (notified) {
      const {node,input}=numericInput('这次补入现金','元','credit-deposit')
      input.value=s.draft
      input.dataset.focus='credit-deposit'
      input.dataset.recheck='你改了金额。请再点一次「核对补款」。'
      input.oninput=()=>{
        state.sample={...s,...state.sample,...clear,draft:input.value}
        if (s.funded&&chart.isConnected) {
          const formula=chart.parentElement.parentElement.querySelector('.bench-formula')
          if (formula) formula.textContent='补款前 '+pct(base.ratio)+'。填好要补的钱，再点「核对补款」。'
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
    if (floor==null) return {items,result:comparison+'维持担保比例 '+pctText+'。找不到合同，就不知道什么时候得补钱。先选一份合同再看。'}
    if (!notified) return {items,result:comparison+'维持担保比例 '+pctText+'，最低线 '+pct(floor)+'。这次不用补钱。'}
    const checked=live.triggered?'补过钱了，比例还是低于合同写的最低线。':'补过钱了，比例已经不低于最低线。'
    const targetStatus=missing?'还差 '+fixedYuan(missing)+' 才到补足目标。':'已补到 '+pct(base.target)+' 的目标。'
    return {items,judgment:s.bad?unanswered('请填 0 或比 0 大的金额，最多写两位小数。','credit-deposit'):
        s.funded?judged(!missing,'补到了目标。','补的钱还不够。看看离目标还差多少，再改上面的金额。','credit-deposit'):undefined,
      result:'已经收到补钱的通知。按当时的比例，你要补 '+fixedYuan(base.required)+'。'+
      (s.funded?checked+targetStatus:'补到 '+pct(base.target)+'，最低线 '+pct(floor)+'。'),
      formula:'现在 '+pctText+'。'+(missing&&Number(money(live.ratio,2))>=base.target?
        '图上只显示两位小数。合同要用没四舍五入的数来比，所以差一分钱也不算够。':'补进来的钱算在担保物里。你还是欠 '+yuan(debt)+'。')}
  },s=>s.done)
}

/** @satisfies {Record<number,import('./story.js').Lab>} */
export const creditLab={1:leverage,2:eligibility,3:maintenance,...liquidationLab}
